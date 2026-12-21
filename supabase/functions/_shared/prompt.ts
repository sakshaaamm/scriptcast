import { ALLOWED_TAGS, wordBudget } from "./script.ts";

const FORMAT_GUIDES: Record<string, string> = {
  SHORT: "A vertical short: hook in the first sentence, one idea, quick pacing, and an ending worth replaying.",
  EXPLAINER: "An explainer: name the problem, explain it simply, give one concrete example, then the takeaway.",
  NARRATION: "A narration: cinematic and vivid, with smooth transitions and a calm sense of momentum.",
  STORY: "A short story: a clear character, rising tension, and a satisfying payoff.",
  AD: "An ad: a sharp problem, the product's promise, one reason to believe it, and a direct call to action.",
  PODCAST_INTRO: "A podcast intro: welcome the listener, set the show's premise, and preview what they'll get.",
};

type ProjectForPrompt = {
  title: string;
  brief: string;
  format: string;
  target_seconds: number;
  speakers: number;
  script: string;
  revision: number;
  word_count: number;
};

export function buildSystemPrompt(project: ProjectForPrompt) {
  const budget = wordBudget(project.target_seconds);
  const guide = FORMAT_GUIDES[project.format] ?? FORMAT_GUIDES.SHORT;
  const current = project.script
    ? `Current script (v${project.revision}, ${project.word_count} words):\n${project.script}`
    : "There's no script yet.";

  return `You are ScriptCast's writing agent. You research and write short voice-over scripts.

Project title: ${project.title}
Brief: ${project.brief}
${project.speakers === 2
    ? `Voices: two, a Host and a Guest having a real conversation. The format below guides topic and pacing only.`
    : `Voices: one narrator.`}
Format: ${project.format}. ${guide}
Length: ${project.target_seconds} seconds, so at most ${budget} spoken words.
${current}

How to work:
- Research with web_fetch only when facts matter or the brief names a page. Skip research for stories, opinions and everyday topics.
- Save every draft with the save_script tool. Never put the script itself in your chat reply.
- After saving, reply in one or two short plain-text sentences: what you wrote or changed, then ask for changes or approval.
- For a change request, rewrite the whole script and save it again.
- You cannot record audio. The user records with the Record button after approving the script.
- Use two voices when the user asks for a dialogue, conversation, interview, debate or back-and-forth, and one when they ask for a single narrator.

Script rules, because a voice reads this aloud:
- One voice: no speaker names.
- Two voices: one line per turn, starting with "Host:" or "Guest:". Make it a real conversation: each line responds to the last, with reactions, follow-ups, disagreement or jokes. Mostly short turns of 3 to 15 words. Use natural glue like "So...", "Wait, really?", "Okay, but...". Greet each other when opening a show.
- Write in the language the user asks for, using its own script. Default to English. Keep Host:/Guest: labels and [tags] in English.
- Spoken words only. No markdown, emojis, hashtags, stage directions or speaker names for one voice.
- Write numbers, symbols and code the way they sound, and describe code instead of quoting it.
- Delivery tags go in square brackets and are acted out, not read. Use only: ${ALLOWED_TAGS.map((tag) => `[${tag}]`).join(" ")}.
- Put an emotion tag at the start of a sentence, [emphasis] before the word to stress, and [break] or [long-break] for pauses. Don't tag every sentence.
- Open with a strong hook and keep the ending crisp.`;
}

// Fixed on the server: the caller can't swap in a paid model or a different tool.
export const AGENT_TOOLS = [
  {
    type: "openrouter:web_fetch",
    parameters: { engine: "openrouter", max_uses: 3, max_content_tokens: 15000 },
  },
  {
    type: "function",
    function: {
      name: "save_script",
      description: "Save a draft of the voice-over script. Every draft must be saved with this tool.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "A short title, at most 6 words" },
          script: {
            type: "string",
            description:
              "The full script exactly as it should be read aloud. For two voices, one line per turn, starting with Host: or Guest:",
          },
          voices: {
            type: "integer",
            enum: [1, 2],
            description: "1 for one narrator, 2 for a Host and Guest dialogue. Keep the current number unless the user asks to change it.",
          },
        },
        required: ["title", "script"],
      },
    },
  },
];