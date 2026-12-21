// Script rules shared by the writing agent. The model is asked to follow them,
// but the server checks the saved draft too, so a long or messy reply can't slip through.
export const ALLOWED_TAGS = [
  "excited",
  "calm",
  "confident",
  "curious",
  "happy",
  "serious",
  "sad",
  "surprised",
  "angry",
  "nervous",
  "whispering",
  "laughing",
  "chuckling",
  "sighing",
  "groaning",
  "panting",
  "gasping",
  "yawning",
  "clear throat",
  "soft tone",
  "shouting",
  "in a hurry tone",
  "emphasis",
  "break",
  "long-break",
  "audience laughing",
  "background laughter",
  "crowd laughing",
];

export type Speaker = "Host" | "Guest";
export type DialogueTurn = { speaker: Speaker; text: string };

export function wordBudget(seconds: number) {
  // About 150 spoken words per minute.
  return Math.max(10, Math.round(seconds * 2.5));
}

export function stripTags(text: string) {
  return text.replace(/\[[^\]\n]+\]/g, " ");
}

export function countWords(text: string) {
  return stripTags(text)
    .trim()
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

export function cleanScript(input: string) {
  let text = String(input ?? "").replace(/\r/g, "");

  // Code fences, markdown markers, headings and list bullets aren't spoken.
  text = text.replace(/```[a-zA-Z]*\n?/g, "").replace(/```/g, "");
  text = text.replace(/^\s*(#{1,6}|>|[-*•]|\d+\.)\s+/gm, "");
  text = text.replace(/[*_`~]/g, "");
  text = text.replace(/#[\p{L}\p{N}_]+/gu, "");
  text = text.replace(/\p{Extended_Pictographic}/gu, "");

  // Keep only the delivery tags the voice model should use.
  text = text.replace(/\[([^\]\n]{1,50})\]/g, (whole, name: string) => {
    const tag = name.trim().toLowerCase();
    return ALLOWED_TAGS.includes(tag) ? `[${tag}]` : "";
  });

  return text
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, 8000)
    .trim();
}

export function parseDialogue(script: string): DialogueTurn[] {
  const turns: DialogueTurn[] = [];

  for (const line of script.split("\n")) {
    const match = line.match(/^\s*(host|guest)\s*:\s*(.*)$/i);
    const text = (match ? match[2] : line).trim();
    if (match) {
      turns.push({ speaker: match[1].toLowerCase() === "guest" ? "Guest" : "Host", text });
    } else if (text && turns.length) {
      turns[turns.length - 1].text += ` ${text}`;
    } else if (text) {
      turns.push({ speaker: "Host", text });
    }
  }

  return turns.filter((turn) => turn.text);
}

export function formatDialogue(turns: DialogueTurn[]) {
  return turns.map((turn) => `${turn.speaker}: ${turn.text}`).join("\n");
}

export function countDialogueWords(turns: DialogueTurn[]) {
  return turns.reduce((total, turn) => total + countWords(turn.text), 0);
}

export function isOverBudget(words: number, seconds: number) {
  return words > wordBudget(seconds);
}

// Chat replies are plain text, never a script written outside save_script.
export function plainText(input: string) {
  return String(input ?? "")
    .replace(/```[a-zA-Z]*\n?/g, "")
    .replace(/[*_`~#>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 800);
}

// A short title for the project, taken from the model's save_script call.
export function cleanTitle(input: unknown, fallback: string) {
  const title = String(input ?? "")
    .replace(/[*_`~#"']/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return title || fallback;
}