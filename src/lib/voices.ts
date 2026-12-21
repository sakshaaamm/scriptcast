import type { Clone } from './types';

// Fish Audio's public "Fish Official" voices: AI-designed, not clones of real people.
// The server keeps the same list and rejects any other voice id.
export type LibraryVoice = { id: string; name: string; description: string; color: string };

export const LIBRARY_VOICES: LibraryVoice[] = [
  { id: 'bf322df2096a46f18c579d0baa36f41d', name: 'Adrian', description: 'Deep, steady narrator', color: '#3B4CCA' },
  { id: '9a9cf47702da476aa4629e2506d4a857', name: 'Hannah', description: 'Confident and professional', color: '#0F7B6C' },
  { id: '933563129e564b19a115bedd57b7406a', name: 'Sarah', description: 'Soft and conversational', color: '#7C3AED' },
  { id: '536d3a5e000945adb7038665781a4aca', name: 'Ethan', description: 'Clear, curious explainer', color: '#9D2D5A' },
  { id: 'e3cd384158934cc9a01029cd7d278634', name: 'Laura', description: 'Warm, confident narrator', color: '#1F6F9A' },
  { id: '79d0bd3e4e5444b18f7b6d89b5927bf1', name: 'Jordan', description: 'Motivational speaker', color: '#B5541C' },
  { id: 'b347db033a6549378b48d00acb0d06cd', name: 'Selene', description: 'Calm and gentle', color: '#7A6312' },
  { id: 'fa4c9eb3dccc4806b382b40d61c6b10a', name: 'Sawyer', description: 'Natural and relaxed', color: '#166534' },
  { id: 'f3a2b90078d54a65af4b95f63bc7798e', name: 'Sheila', description: 'Young and bright', color: '#C2410C' },
];

export const DEFAULT_HOST = LIBRARY_VOICES[0].id;
export const DEFAULT_GUEST = LIBRARY_VOICES[1].id;

export const CLONE_COLORS = ['#5B3DF5', '#0F7B6C', '#C2410C', '#1F6F9A', '#9D2D5A'];

export function findLibraryVoice(id: string | null | undefined) {
  return LIBRARY_VOICES.find((voice) => voice.id === id);
}

export function voiceName(id: string | null | undefined, clones: Clone[] = []) {
  return findLibraryVoice(id)?.name ?? clones.find((clone) => clone.id === id)?.name ?? 'Deleted voice';
}

export function voiceColor(id: string | null | undefined, clones: Clone[] = []) {
  return findLibraryVoice(id)?.color ?? clones.find((clone) => clone.id === id)?.color ?? '#77728A';
}

// About 25 seconds read aloud: long enough for a good clone
export const TELEPROMPTER =
  "Hi, this is my voice for ScriptCast. I'm reading this short passage at my natural pace, in a quiet room, " +
  'so the app can learn how I sound. I like clear explanations, good stories and a little humour. ' +
  'When this is done, every script I write can be read back in my own voice.';

export const MIN_SAMPLE_SECONDS = 8;
export const MAX_SAMPLE_SECONDS = 60;