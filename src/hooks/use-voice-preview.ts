import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useState } from 'react';

import { messageFor } from '@/lib/errors';

import { useApi } from './use-backend';

export type PreviewTarget = { voice: string } | { cloneId: string };

// Library previews are public files that never change; clone previews are signed for an hour
const urlCache = new Map<string, { url: string; expires: number }>();

function keyOf(target: PreviewTarget) {
  return 'voice' in target ? target.voice : target.cloneId;
}

// One shared player per screen, so starting a preview stops the previous one
export function useVoicePreview() {
  const api = useApi();
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const playingKey = status.playing ? activeKey : null;

  const toggle = async (target: PreviewTarget) => {
    const key = keyOf(target);
    setError(null);
    if (playingKey === key) {
      player.pause();
      return;
    }

    setLoadingKey(key);
    try {
      let cached = urlCache.get(key);
      if (!cached || cached.expires < Date.now()) {
        const { url } = await api<{ url: string }>('voice-preview', target);
        const lifetime = 'voice' in target ? 12 * 60 * 60_000 : 50 * 60_000;
        cached = { url, expires: Date.now() + lifetime };
        urlCache.set(key, cached);
      }
      player.replace({ uri: cached.url });
      player.play();
      setActiveKey(key);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setLoadingKey(null);
    }
  };

  const forget = (key: string) => urlCache.delete(key);

  return { toggle, forget, playingKey, loadingKey, error, stop: () => player.pause() };
}

export type VoicePreview = ReturnType<typeof useVoicePreview>;