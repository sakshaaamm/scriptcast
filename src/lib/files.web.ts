// Browser version of files.ts
import { toWav } from './wav';

export type AudioUpload = { bytes: ArrayBuffer; extension: string; contentType: string };

const PASSTHROUGH: Record<string, string> = { mp3: 'audio/mpeg', wav: 'audio/wav' };
const CONVERTIBLE = ['m4a', 'mp4', 'aac', 'webm', 'ogg'];

function extensionOf(name: string) {
  return name.split('?')[0].split('.').pop()?.toLowerCase() ?? '';
}

// Browsers record WebM or MP4 depending on the browser. Converting to WAV means the
// voice model always gets a format it can read.
export async function readRecording(uri: string): Promise<AudioUpload> {
  const blob = await (await fetch(uri)).blob();
  return { bytes: await toWav(await blob.arrayBuffer()), extension: 'wav', contentType: 'audio/wav' };
}

export async function readPickedAudio(asset: { uri: string; name: string; file?: Blob }): Promise<AudioUpload> {
  const extension = extensionOf(asset.name);
  if (!PASSTHROUGH[extension] && !CONVERTIBLE.includes(extension)) throw new Error('Use an MP3, WAV or M4A file.');
  const bytes = asset.file ? await asset.file.arrayBuffer() : await (await fetch(asset.uri)).arrayBuffer();
  if (PASSTHROUGH[extension]) return { bytes, extension, contentType: PASSTHROUGH[extension] };
  return { bytes: await toWav(bytes), extension: 'wav', contentType: 'audio/wav' };
}

// The signed URL asks the browser to download the file instead of opening it
export async function shareAudio(url: string, _fileName: string) {
  window.location.assign(url);
}