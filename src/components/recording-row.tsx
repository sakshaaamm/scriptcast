import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { formatDuration, timeAgo } from '@/lib/format-time';
import { colors, radius } from '@/lib/theme';
import type { Clone, Generation } from '@/lib/types';
import { voiceName } from '@/lib/voices';

import { AppText, Card } from './ui';

export function voicesLabel(generation: Pick<Generation, 'voice' | 'guest_voice'>, clones: Clone[]) {
  const host = voiceName(generation.voice, clones);
  return generation.guest_voice ? `${host} and ${voiceName(generation.guest_voice, clones)}` : host;
}

export function RecordingRow({
  generation,
  clones,
  onPress,
  showTitle = true,
}: {
  generation: Generation;
  clones: Clone[];
  onPress: () => void;
  showTitle?: boolean;
}) {
  const { status } = generation;
  const detail =
    status === 'DONE' ? formatDuration(generation.seconds) : status === 'RUNNING' ? 'Recording…' : 'Recording failed';

  return (
    <Card onPress={onPress} accessibilityLabel={`Open recording: ${generation.projects?.title ?? 'voice-over'}`}>
      <View style={styles.row}>
        <View style={[styles.icon, status === 'FAILED' && styles.iconFailed]}>
          {status === 'RUNNING' ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons
              name={status === 'FAILED' ? 'alert' : 'play'}
              size={18}
              color={status === 'FAILED' ? colors.danger : colors.primary}
              style={status === 'DONE' ? styles.playIcon : null}
            />
          )}
        </View>
        <View style={styles.text}>
          {showTitle ? (
            <AppText variant="strong" numberOfLines={1}>
              {generation.projects?.title ?? 'Voice-over'}
            </AppText>
          ) : null}
          <AppText variant="caption" numberOfLines={1}>
            {voicesLabel(generation, clones)} · {detail} · {timeAgo(generation.created_at)}
          </AppText>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconFailed: { backgroundColor: colors.dangerSoft },
  playIcon: { marginLeft: 2 },
  text: { flex: 1, gap: 2 },
});