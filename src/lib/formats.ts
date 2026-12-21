import type { IconName } from './icons';
import type { FormatKey } from './types';

export const FORMATS: { key: FormatKey; label: string; hint: string; seconds: number; icon: IconName }[] = [
  { key: 'SHORT', label: 'Short', hint: 'A hook-first clip for Reels or Shorts', seconds: 30, icon: 'phone-portrait-outline' },
  { key: 'EXPLAINER', label: 'Explainer', hint: 'Make one idea easy to follow', seconds: 60, icon: 'bulb-outline' },
  { key: 'NARRATION', label: 'Narration', hint: 'A cinematic voice-over', seconds: 45, icon: 'film-outline' },
  { key: 'STORY', label: 'Story', hint: 'A short tale with a payoff', seconds: 60, icon: 'book-outline' },
  { key: 'AD', label: 'Ad', hint: 'Problem, promise and a call to action', seconds: 30, icon: 'megaphone-outline' },
  { key: 'PODCAST_INTRO', label: 'Podcast intro', hint: 'Open your show', seconds: 30, icon: 'mic-outline' },
];

export const LENGTHS = [15, 30, 45, 60, 90];

export function findFormat(key: string | null | undefined) {
  return FORMATS.find((format) => format.key === key) ?? FORMATS[0];
}

export function isFormat(key: unknown): key is FormatKey {
  return FORMATS.some((format) => format.key === key);
}

// About 150 spoken words a minute. The Edge Function enforces the same limit.
export function wordBudget(seconds: number) {
  return Math.max(10, Math.round(seconds * 2.5));
}

export function estimateSeconds(words: number) {
  return Math.max(1, Math.round(words / 2.5));
}