import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { AppText, Card, Notice, Screen } from '@/components/ui';
import { VoiceRow } from '@/components/voice';
import { useClones, useDeleteClone } from '@/hooks/data';
import { useVoicePreview } from '@/hooks/use-voice-preview';
import { confirmAction } from '@/lib/confirm';
import { messageFor } from '@/lib/errors';
import { colors, radius } from '@/lib/theme';
import type { Clone } from '@/lib/types';
import { LIBRARY_VOICES } from '@/lib/voices';

export default function VoicesScreen() {
  const { data: clones = [], error, refetch, isRefetching } = useClones();
  const preview = useVoicePreview();
  const deleteClone = useDeleteClone();

  const remove = async (clone: Clone) => {
    const ok = await confirmAction(
      `Delete ${clone.name}?`,
      "Recordings made with this voice keep playing, but you won't be able to record new ones with it.",
    );
    if (!ok) return;
    preview.forget(clone.id);
    deleteClone.mutate(clone);
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}>
      <View style={styles.section}>
        <AppText variant="label">Your voices</AppText>
        {clones
          .filter((clone) => clone.sample_path)
          .map((clone) => (
            <VoiceRow
              key={clone.id}
              name={clone.name}
              description="Your cloned voice"
              color={clone.color}
              cloned
              previewTarget={{ cloneId: clone.id }}
              preview={preview}
              onDelete={() => void remove(clone)}
              deleting={deleteClone.isPending && deleteClone.variables?.id === clone.id}
            />
          ))}
        <Card onPress={() => router.push('/clone')} accessibilityLabel="Clone your voice">
          <View style={styles.cloneRow}>
            <View style={styles.cloneIcon}>
              <Ionicons name="mic" size={22} color="#FFFFFF" />
            </View>
            <View style={styles.flex}>
              <AppText variant="strong">Clone your voice</AppText>
              <AppText variant="caption">Read a short passage for about 20 seconds, or upload a clip.</AppText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </View>
        </Card>
      </View>

      {error ? <Notice tone="error" message={messageFor(error)} /> : null}
      {preview.error ? <Notice tone="error" message={preview.error} /> : null}
      {deleteClone.error ? <Notice tone="error" message={messageFor(deleteClone.error)} /> : null}

      <View style={styles.section}>
        <AppText variant="label">Voice library</AppText>
        <AppText variant="caption">AI-designed voices from Fish Audio. Press play to hear a sample.</AppText>
        {LIBRARY_VOICES.map((voice) => (
          <VoiceRow
            key={voice.id}
            name={voice.name}
            description={voice.description}
            color={voice.color}
            previewTarget={{ voice: voice.id }}
            preview={preview}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: 8 },
  cloneRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cloneIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});