// The writing agent. One call from the app runs the whole tool-calling loop on the server:
// the model can research with web_fetch, must save drafts with save_script, and gets sent
// back when a draft is over the word budget. At most 5 model calls per message.
import { adminDb, requireUser } from "../_shared/auth.ts";
import { HttpError, json, readJson, serve } from "../_shared/http.ts";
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
import { reserveRequests } from "../_shared/usage.ts";

const MAX_STEPS = 5;
// Supabase ends a request after 150 seconds without a response; finish well before that
const TIME_BUDGET_MS = 120_000;
// A fetched web page adds thousands of prompt tokens, which is how research shows up
const RESEARCH_TOKENS = 12_000;

type Step = { label: string; state: "done" | "warn" };

type Project = {
  id: string;
  user_id: string;
  title: string;
  brief: string;
  format: string;
  target_seconds: number;
  speakers: number;
  script: string;
  word_count: number;
  revision: number;
};

serve(async (request) => {
  const userId = await requireUser(request);
  const body = await readJson(request);
  const projectId = String(body.projectId ?? "");
  const message = String(body.message ?? "").trim();
  if (!projectId) throw new HttpError(400, "Pick a project first.");
  if (!message || message.length > 2000) throw new HttpError(400, "Write a message between 1 and 2,000 characters.");

  const db = adminDb();
  const { data: found } = await db
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!found) throw new HttpError(404, "That project doesn't exist.");
  let project = found as Project;

  const { data: recent } = await db
    .from("messages")
    .select("role, content")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(16);
  const history = ((recent ?? []) as { role: "user" | "assistant"; content: string }[]).reverse();

  // Save the request first, so it shows if the user leaves and comes back mid-turn.
  // It's removed again below if the turn fails before anything is saved.
  const { data: userMessage } = await db
    .from("messages")
    .insert({ project_id: projectId, user_id: userId, role: "user", content: message })
    .select("id")
    .single();

  const messages: ChatMessage[] = [
    { role: "system", content: buildSystemPrompt(project) },
    ...history.map((item) => ({ role: item.role, content: item.content })),
    { role: "user", content: message },
  ];

  const steps: Step[] = [];
  const started = Date.now();
  let saved = false;
  let reminded = false;
  let reply: string | null = null;
  let model = "";
  let failure: unknown = null;

  for (let step = 0; step < MAX_STEPS && reply === null; step++) {
    const remaining = TIME_BUDGET_MS - (Date.now() - started);
    if (remaining < 8000) break;

    let response;
    try {
      await reserveRequests(userId, "CHAT");
      // After a save, only a short note is left, so don't wait long for it
      response = await createChatCompletion({
        messages,
        tools: AGENT_TOOLS,
        timeoutMs: saved ? Math.min(20_000, remaining) : remaining,
        onRetry: () => reserveRequests(userId, "CHAT"),
      });
    } catch (error) {
      failure = error;
      break;
    }

    model = response.model;
    messages.push(response.message);

    if (response.promptTokens > RESEARCH_TOKENS && !steps.some((item) => item.label.startsWith("Researched"))) {
      steps.push({ label: "Researched sources on the web", state: "done" });
    }

    const calls = response.message.tool_calls ?? [];
    if (!calls.length) {
      // Models sometimes write the script in the chat, or say "updated" without saving.
      // Send them back to the tool once.
      const claimsChange = /\b(saved|updated|revised|rewr(ote|itten)|added|changed|tightened|shortened|made it)\b/i.test(
        response.message.content ?? "",
      );
      if (!saved && !reminded && (!project.script || claimsChange)) {
        reminded = true;
        messages.push({
          role: "user",
          content: project.script
            ? "You haven't saved anything this turn. Call save_script with the full rewritten script."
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
        if (call.function.name !== "save_script") throw new Error(`There's no tool called ${call.function.name}.`);
        const args = JSON.parse(call.function.arguments || "{}");
        const speakers = args.voices === 1 || args.voices === 2 ? (args.voices as 1 | 2) : project.speakers;
        const turns = speakers === 2 ? parseDialogue(cleanScript(String(args.script ?? ""))) : null;
        const script = turns ? formatDialogue(turns) : cleanScript(String(args.script ?? ""));
        const words = turns ? countDialogueWords(turns) : countWords(script);

        if (!script) {
          result = "The script was empty. Write it and save again.";
        } else if (turns && new Set(turns.map((turn) => turn.speaker)).size < 2) {
          result = 'A dialogue needs both speakers. Start each line with "Host:" or "Guest:" and save again.';
        } else if (isOverBudget(words, project.target_seconds)) {
          // The length limit is enforced here, not trusted to the model
          steps.push({ label: `Draft too long (${words} words), asked for a shorter one`, state: "warn" });
          result = `Too long: ${words} words. The limit is ${wordBudget(project.target_seconds)} words for ${project.target_seconds} seconds. Rewrite it shorter and save again.`;
        } else {
          const { data: updated, error } = await db
            .from("projects")
            .update({
              title: cleanTitle(args.title, project.title),
              script,
              speakers,
              turns,
              word_count: words,
              revision: project.revision + 1,
              status: "DRAFT",
            })
            .eq("id", project.id)
            .eq("user_id", userId)
            .select("*")
            .single();
          if (error || !updated) throw new Error("Couldn't save the draft. Try again.");

          project = updated as Project;
          saved = true;
          steps.push({ label: `Saved draft v${project.revision}${speakers === 2 ? " for two voices" : ""}`, state: "done" });
          result = `Saved as v${project.revision}: ${words} words, about ${Math.round(words / 2.5)} seconds.`;
        }
      } catch (error) {
        result = error instanceof SyntaxError ? "The tool arguments weren't valid JSON. Try again." : String(error);
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: result });
    }
  }

  // Nothing saved and the models failed: report the real reason, and drop the request
  // from the chat so "Try again" doesn't show it twice
  if (!saved && reply === null && failure) {
    if (userMessage) await db.from("messages").delete().eq("id", userMessage.id).eq("user_id", userId);
    throw failure;
  }

  if (reply === null) {
    reply = saved
      ? "Here's the new draft. Want any changes, or is it ready to record?"
      : "I couldn't finish that one. Try asking again.";
  }

  await db.from("messages").insert({ project_id: projectId, user_id: userId, role: "assistant", content: reply, steps });

  return json({ reply, steps, project, model });
});