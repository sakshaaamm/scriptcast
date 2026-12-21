// The writing agent. One request from the app runs the whole tool-calling loop:
// research -> save_script -> optional reminder -> short reply. It saves drafts
// directly to Postgres as the signed-in user, so RLS is enforced on every write.
import { handleCors, HttpError, json, messageFor, statusFor } from "../_shared/http.ts";
import { requireUser } from "../_shared/auth.ts";
import { createChatCompletion, type ChatMessage } from "../_shared/openrouter.ts";
import { AGENT_TOOLS, buildSystemPrompt } from "../_shared/prompt.ts";
import {
  cleanScript,
  cleanTitle,
  countDialogueWords,
  countWords,
  formatDialogue,
  isOverBudget,
  parseDialogue,
  plainText,
  wordBudget,
} from "../_shared/script.ts";
import { consumeUsage, updateUsage } from "../_shared/usage.ts";

const MAX_STEPS = 5;
// Supabase's request idle timeout is 150s. Leave time to save and answer.
const TIME_BUDGET_MS = 115_000;

type Step = { label: string; state: "done" | "warn" };

type Project = {
  id: string;
  title: string;
  brief: string;
  format: string;
  target_seconds: number;
  speakers: number;
  script: string;
  turns: { speaker: "Host" | "Guest"; text: string }[] | null;
  word_count: number;
  revision: number;
  [key: string]: unknown;
};

Deno.serve(async (request) => {
  const cors = handleCors(request);
  if (cors) return cors;

  try {
    if (request.method !== "POST") throw new HttpError(405, "Use POST.");
    const { userId, db } = await requireUser(request);

    const body = await request.json().catch(() => null);
    const projectId = String(body?.projectId ?? "");
    const message = String(body?.message ?? "").trim();
    if (!projectId) throw new HttpError(400, "Pick a project first.");
    if (!message || message.length > 2000) {
      throw new HttpError(400, "Write a message between 1 and 2,000 characters.");
    }

    // RLS means another user's project simply isn't found.
    const { data: project, error } = await db.from("projects").select("*").eq("id", projectId).single();
    if (error || !project) throw new HttpError(404, "That project doesn't exist.");
    let current = project as Project;

    const { data: recent } = await db
      .from("messages")
      .select("role, content")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(20);
    const history = (recent ?? []).reverse() as { role: "user" | "assistant"; content: string }[];

    const messages: ChatMessage[] = [
      { role: "system", content: buildSystemPrompt(current) },
      ...history.map((item) => ({ role: item.role, content: item.content })),
      { role: "user", content: message },
    ];

    const steps: Step[] = [];
    let saved = false;
    let reminded = false;
    let reply: string | null = null;
    let model = "";
    let cost = 0;
    const started = Date.now();

    for (let step = 0; step < MAX_STEPS && reply === null; step++) {
      const elapsed = Date.now() - started;
      if (elapsed > TIME_BUDGET_MS - 10_000) break;

      let response;
      let usageId: number;
      try {
        usageId = await consumeUsage(userId, "CHAT");
        response = await createChatCompletion({
          messages,
          tools: AGENT_TOOLS,
          timeoutMs: Math.max(5000, Math.min(45_000, TIME_BUDGET_MS - elapsed)),
        });
        // Once a draft is saved, a slow closing note shouldn't lose it.
      } catch (error) {
        if (saved) break;
        throw error;
      }

      model = response.model;
      cost += response.cost;
      await updateUsage(usageId, response.model, response.cost);
      messages.push(response.message);

      if (response.promptTokens > 15_000 && !steps.some((item) => item.label.startsWith("Researched"))) {
        steps.push({ label: "Researched sources on the web", state: "done" });
      }

      const calls = response.message.tool_calls ?? [];
      if (!calls.length) {
        const claimsChange = /\b(saved|updated|revised|rewr(ote|itten)|added|changed|tightened|made it)\b/i.test(
          response.message.content ?? "",
        );
        // Models sometimes say "saved" without calling the tool. Send them back once.
        if (!saved && !reminded && (!current.script || claimsChange)) {
          reminded = true;
          messages.push({
            role: "user",
            content: current.script
              ? "You haven't saved anything this turn. Call save_script with the full rewritten script; don't just describe the change."
              : "Save the script with the save_script tool. Don't write it in the chat.",
          });
          continue;
        }
        reply = plainText(response.message.content ?? "") || "Done.";
        break;
      }

      for (const call of calls) {
        let result: string;
        try {
          if (call.function.name !== "save_script") {
            throw new Error(`There's no tool called ${call.function.name}.`);
          }

          const args = JSON.parse(call.function.arguments || "{}");
          const speakers = args.voices === 1 || args.voices === 2 ? (args.voices as 1 | 2) : current.speakers;
          const dialogue = speakers === 2;
          const turns = dialogue ? parseDialogue(cleanScript(String(args.script ?? ""))) : undefined;
          const script = turns ? formatDialogue(turns) : cleanScript(String(args.script ?? ""));
          const words = turns ? countDialogueWords(turns) : countWords(script);

          if (!script) {
            result = "The script was empty. Write it and save again.";
          } else if (turns && new Set(turns.map((turn) => turn.speaker)).size < 2) {
            result = 'A dialogue needs both speakers. Start each line with "Host:" or "Guest:" and save again.';
          } else if (isOverBudget(words, current.target_seconds)) {
            const budget = wordBudget(current.target_seconds);
            steps.push({ label: `Draft too long (${words} words), sent back`, state: "warn" });
            result = `Too long: ${words} words. The limit is ${budget} words for ${current.target_seconds} seconds. Rewrite it shorter and save again.`;
          } else {
            const { data: updated, error: updateError } = await db
              .from("projects")
              .update({
                title: cleanTitle(args.title, current.title),
                script,
                speakers,
                turns: turns ?? null,
                word_count: words,
                revision: current.revision + 1,
                status: "DRAFT",
              })
              .eq("id", current.id)
              .select("*")
              .single();

            if (updateError || !updated) throw new Error(updateError?.message ?? "Couldn't save the draft.");
            current = updated as Project;
            saved = true;
            steps.push({
              label: `Saved draft v${current.revision}${dialogue ? " for two voices" : ""}`,
              state: "done",
            });
            result = `Saved as v${current.revision}: ${words} words, about ${Math.round(words / 2.5)} seconds.`;
          }
        } catch (error) {
          result = error instanceof SyntaxError ? "The tool arguments weren't valid JSON. Try again." : messageFor(error);
        }
        messages.push({ role: "tool", tool_call_id: call.id, content: result });
      }
    }

    if (!reply) {
      reply = saved
        ? "Here's the new draft. Want any changes, or should I help you get it ready to record?"
        : "I couldn't finish that one. Try asking again in a moment.";
    }

    // Keep the conversation so reopening the project shows what was asked and saved.
    const { error: messageError } = await db.from("messages").insert([
      { project_id: projectId, user_id: userId, role: "user", content: message },
      { project_id: projectId, user_id: userId, role: "assistant", content: reply, steps },
    ]);
    if (messageError) console.error("Couldn't save chat:", messageError.message);

    return json({ reply, steps, project: current, model, cost });
  } catch (error) {
    return json({ error: messageFor(error) }, statusFor(error));
  }
});