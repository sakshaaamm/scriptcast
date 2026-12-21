// Voice avatars, rows with a preview button, and the picker used when recording
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { PreviewTarget, VoicePreview } from '@/hooks/use-voice-preview';
import { colors, radius } from '@/lib/theme';
import type { Clone } from '@/lib/types';
import { LIBRARY_VOICES } from '@/lib/voices';

import { AppText, IconButton } from './ui';

export function VoiceAvatar({
  name,
  color,
  size = 44,
  cloned = false,
}: {
  name: string;
  color: string;
  size?: number;
  cloned?: boolean;
}) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Text style={[styles.initial, { fontSize: size * 0.42 }]}>{name.charAt(0).toUpperCase()}</Text>
      {cloned ? (
        <View style={styles.cloneBadge}>
          <Ionicons name="mic" size={10} color={color} />
        </View>
      ) : null}
    </View>
  );
}

export function VoiceRow({
  name,
  description,
  color,
  cloned = false,
  previewTarget,
  preview,
  selected,
  onSelect,
  onDelete,
  deleting = false,
}: {
  name: string;
  description: string;
  color: string;
  cloned?: boolean;
  previewTarget: PreviewTarget;
  preview: VoicePreview;
  selected?: boolean;
  onSelect?: () => void;
  onDelete?: () => void;
  deleting?: boolean;
}) {
  const key = 'voice' in previewTarget ? previewTarget.voice : previewTarget.cloneId;
  const playing = preview.playingKey === key;

  const body = (
    <>
      <VoiceAvatar name={name} color={color} cloned={cloned} />
      <View style={styles.text}>
        <AppText variant="strong" numberOfLines={1}>
          {name}
        </AppText>
        <AppText variant="caption" numberOfLines={1}>
          {description}
        </AppText>
      </View>
      <IconButton
        icon={playing ? 'pause' : 'play'}
        label={playing ? `Pause ${name}` : `Play a sample of ${name}`}
        onPress={() => void preview.toggle(previewTarget)}
        loading={preview.loadingKey === key}
        color={colors.primary}
        background={colors.primarySoft}
        size={17}
      />
      {onDelete ? (
        <IconButton icon="trash-outline" label={`Delete ${name}`} onPress={onDelete} loading={deleting} color={colors.danger} />
      ) : null}
      {onSelect ? (
        <Ionicons
          name={selected ? 'checkmark-circle' : 'ellipse-outline'}
          size={24}
          color={selected ? colors.primary : colors.line}
        />
      ) : null}
    </>
  );

  if (!onSelect) return <View style={styles.row}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: !!selected }}
      accessibilityLabel={`${name}, ${description}`}
      onPress={onSelect}
      style={({ pressed }) => [styles.row, selected && styles.selected, pressed && !selected && styles.pressed]}>
      {body}
    </Pressable>
  );
}

export function VoicePicker({
  selected,
  onSelect,
  clones,
  preview,
}: {
  selected: string;
  onSelect: (voiceId: string) => void;
  clones: Clone[];
  preview: VoicePreview;
}) {
  const ready = clones.filter((clone) => clone.sample_path);
  return (
    <View style={styles.list}>
      {ready.length ? <AppText variant="label">Your voices</AppText> : null}
      {ready.map((clone) => (
        <VoiceRow
          key={clone.id}
          name={clone.name}
          description="Your cloned voice"
          color={clone.color}
          cloned
          previewTarget={{ cloneId: clone.id }}
          preview={preview}
          selected={selected === clone.id}
          onSelect={() => onSelect(clone.id)}
        />
      ))}
      <AppText variant="label" style={ready.length ? styles.sectionGap : undefined}>
        Voice library
      </AppText>
      {LIBRARY_VOICES.map((voice) => (
        <VoiceRow
          key={voice.id}
          name={voice.name}
          description={voice.description}
          color={voice.color}
          previewTarget={{ voice: voice.id }}
          preview={preview}
          selected={selected === voice.id}
          onSelect={() => onSelect(voice.id)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#FFFFFF', fontWeight: '800' },
  cloneBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  pressed: { backgroundColor: colors.surfaceMuted },
  text: { flex: 1, gap: 1 },
  list: { gap: 8 },
  sectionGap: { marginTop: 8 },
});