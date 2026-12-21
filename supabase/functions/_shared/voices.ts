// Fish Audio's public, AI-designed "Fish Official" voices. These are not clones of real people.
// The ids are the same ones used by Fish's voice library and OpenRouter's TTS endpoint.
export const LIBRARY_VOICES = [
  { id: "bf322df2096a46f18c579d0baa36f41d", name: "Adrian" },
  { id: "9a9cf47702da476aa4629e2506d4a857", name: "Hannah" },
  { id: "79d0bd3e4e5444b18f7b6d89b5927bf1", name: "Jordan" },
  { id: "933563129e564b19a115bedd57b7406a", name: "Sarah" },
  { id: "536d3a5e000945adb7038665781a4aca", name: "Ethan" },
  { id: "e3cd384158934cc9a01029cd7d278634", name: "Laura" },
  { id: "b347db033a6549378b48d00acb0d06cd", name: "Selene" },
  { id: "f3a2b90078d54a65af4b95f63bc7798e", name: "Sheila" },
  { id: "fa4c9eb3dccc4806b382b40d61c6b10a", name: "Sawyer" },
] as const;

export const LIBRARY_VOICE_IDS = new Set<string>(LIBRARY_VOICES.map((voice) => voice.id));

// A fixed line means the preview endpoint can't be used as a free general-purpose TTS API.
export const PREVIEW_LINE =
  "[excited] Hey, I'm one of ScriptCast's voices. Write your idea, pick a voice, and I'll bring it to life.";