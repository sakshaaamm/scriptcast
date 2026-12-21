// Fish Audio's public "Fish Official" voices. They're AI-designed, not clones of real people.
// The ids are the ones in Fish's voice library, which OpenRouter passes straight to Fish.
export const LIBRARY_VOICE_IDS = new Set<string>([
  "bf322df2096a46f18c579d0baa36f41d", // Adrian
  "9a9cf47702da476aa4629e2506d4a857", // Hannah
  "79d0bd3e4e5444b18f7b6d89b5927bf1", // Jordan
  "933563129e564b19a115bedd57b7406a", // Sarah
  "536d3a5e000945adb7038665781a4aca", // Ethan
  "e3cd384158934cc9a01029cd7d278634", // Laura
  "b347db033a6549378b48d00acb0d06cd", // Selene
  "f3a2b90078d54a65af4b95f63bc7798e", // Sheila
  "fa4c9eb3dccc4806b382b40d61c6b10a", // Sawyer
]);

// Fixed lines, so the preview function can't be used as a free general-purpose voice API
export const LIBRARY_PREVIEW_LINE =
  "[excited] Hi, I'm one of the voices in ScriptCast. Write your idea, and I'll bring it to life.";
export const CLONE_PREVIEW_LINE =
  "This is my ScriptCast voice. [break] Write a script, and I'll read it just like this.";

// Cloned dialogue lines are recorded one request at a time, so cap them to protect the quota
export const MAX_CLONED_DIALOGUE_LINES = 12;