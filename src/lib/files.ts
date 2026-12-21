// iOS and Android. The web version is files.web.ts, picked automatically by Metro.
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export type AudioUpload = { bytes: ArrayBuffer; extension: string; contentType: string };

const CONTENT_TYPES: Record<string, string> = {
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  aac: 'audio/aac',
};

function extensionOf(name: string) {
  return name.split('?')[0].split('.').pop()?.toLowerCase() ?? '';
}

// The phone's recorder writes an .m4a file, which the voice model reads directly
export async function readRecording(uri: string): Promise<AudioUpload> {
  const extension = extensionOf(uri) || 'm4a';
  return {
    bytes: await new File(uri).arrayBuffer(),
    extension,
    contentType: CONTENT_TYPES[extension] ?? 'audio/mp4',
  };
}

export async function readPickedAudio(asset: { uri: string; name: string; file?: Blob }): Promise<AudioUpload> {
  const extension = extensionOf(asset.name) || extensionOf(asset.uri);
  const contentType = CONTENT_TYPES[extension];
  if (!contentType) throw new Error('Use an MP3, WAV or M4A file.');
  return { bytes: await new File(asset.uri).arrayBuffer(), extension, contentType };
}

// Downloads the MP3 into the cache, then opens the share sheet
export async function shareAudio(url: string, fileName: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  const file = await File.downloadFileAsync(url, new File(Paths.cache, fileName), { idempotent: true });
  await Sharing.shareAsync(file.uri, { mimeType: 'audio/mpeg', dialogTitle: 'Share voice-over', UTI: 'public.mp3' });
}