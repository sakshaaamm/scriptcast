import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDuration } from '@/lib/format-time';
import { colors, radius } from '@/lib/theme';
import { waveformBars } from '@/lib/waveform';

import { AppText } from './ui';

const BAR_COUNT = 44;

// Play/pause with a tap-to-seek waveform. The bars are decorative but stable per recording.
export function AudioPlayer({ uri, seed, knownSeconds }: { uri: string; seed: string; knownSeconds?: number | null }) {
  const player = useAudioPlayer({ uri });
  const status = useAudioPlayerStatus(player);
  const [width, setWidth] = useState(0);
  const [bars] = useState(() => waveformBars(seed, BAR_COUNT));

  const duration = status.duration > 0 ? status.duration : (knownSeconds ?? 0);
  const progress = duration > 0 ? Math.min(1, status.currentTime / duration) : 0;
  const atEnd = duration > 0 && status.currentTime >= duration - 0.25;

  const toggle = () => {
    if (status.playing) {
      player.pause();
      return;
    }
    if (atEnd) player.seekTo(0);
    player.play();
  };

  const seekTo = (x: number) => {
    if (width > 0 && duration > 0) player.seekTo(Math.max(0, Math.min(duration, (x / width) * duration)));
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={status.playing ? 'Pause' : 'Play'}
        onPress={toggle}
        style={({ pressed }) => [styles.play, pressed && styles.playPressed]}>
        {status.isBuffering && !status.isLoaded ? null : (
          <Ionicons name={status.playing ? 'pause' : 'play'} size={26} color="#FFFFFF" style={status.playing ? null : styles.playIcon} />
        )}
      </Pressable>
      <View style={styles.track}>
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel="Seek"
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          onPress={(event) => seekTo(event.nativeEvent.locationX)}
          style={styles.wave}>
          <View style={styles.bars}>
            {bars.map((height, index) => (
              <View
                key={index}
                style={[
                  styles.bar,
                  {
                    height: 6 + height * 34,
                    backgroundColor: (index + 0.5) / BAR_COUNT <= progress ? colors.primary : colors.line,
                  },
                ]}
              />
            ))}
          </View>
        </Pressable>
        <View style={styles.times}>
          <AppText variant="caption">{formatDuration(status.currentTime)}</AppText>
          <AppText variant="caption">{formatDuration(duration)}</AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  play: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPressed: { backgroundColor: colors.primaryPressed },
  playIcon: { marginLeft: 3 },
  track: { flex: 1, gap: 4 },
  wave: { height: 44, justifyContent: 'center' },
  bars: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 44, pointerEvents: 'none' },
  bar: { width: 3, borderRadius: 2 },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
});