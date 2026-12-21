import type { DialogueTurn } from './types';

// Splits "[excited] Ready? [break] Go!" into text and delivery-tag parts for display
export function splitTags(text: string) {
  return text
    .split(/(\[[^\]\n]+\])/g)
    .filter(Boolean)
    .map((part) => ({ text: part, tag: part.startsWith('[') && part.endsWith(']') }));
}

// Same rules as the server: lines start with "Host:" or "Guest:", unlabeled lines continue the last turn
export function parseDialogue(script: string): DialogueTurn[] {
  const turns: DialogueTurn[] = [];
  for (const line of script.split('\n')) {
    const match = line.match(/^\s*(host|guest)\s*:\s*(.*)$/i);
    const text = (match ? match[2] : line).trim();
    if (match) {
      turns.push({ speaker: match[1].toLowerCase() === 'guest' ? 'Guest' : 'Host', text });
    } else if (text && turns.length) {
      turns[turns.length - 1].text += ` ${text}`;
    } else if (text) {
      turns.push({ speaker: 'Host', text });
    }
  }
  return turns.filter((turn) => turn.text);
}

export function titleFromBrief(brief: string) {
  const words = brief
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6);
  if (!words.length) return 'Untitled';
  const title = words.join(' ');
  return title.charAt(0).toUpperCase() + title.slice(1);
}