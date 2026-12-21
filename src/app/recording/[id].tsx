// One recording: the player, share or download, and the script it was recorded from
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { AudioPlayer } from '@/components/audio-player';
import { BusyBars } from '@/components/busy-bars';
import { voicesLabel } from '@/components/recording-row';
import { ScriptView } from '@/components/script-view';
import { AppText, Button, Card, CenteredState, EmptyState, Loading, Notice, Screen } from '@/components/ui';
import { useClones, useDeleteGeneration, useGeneration, useShareRecording, useSignedUrl } from '@/hooks/data';
import { confirmAction } from '@/lib/confirm';
import { messageFor } from '@/lib/errors';
import { timeAgo } from '@/lib/format-time';
import { colors } from '@/lib/theme';

export default function RecordingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: generation, isLoading, error } = useGeneration(id);
  const { data: clones = [] } = useClones();
  const audioUrl = useSignedUrl(generation?.status === 'DONE' ? generation.audio_path : null);
  const share = useShareRecording();
  const remove = useDeleteGeneration();

  if (isLoading) return <Loading />;
  if (!generation) {
    return (
      <CenteredState>
        <EmptyState
          icon="musical-notes-outline"
          title="Recording not found"
          message={error ? messageFor(error) : 'It may have been deleted.'}
          action={<Button title="Open Library" onPress={() => router.replace('/library')} />}
        />
      </CenteredState>
    );
  }

  const title = generation.projects?.title ?? 'Voice-over';
  const speed = Number(generation.speed);
  const web = Platform.OS === 'web';

  const onDelete = async () => {
    if (!(await confirmAction('Delete this recording?', 'The MP3 will be removed for good.'))) return;
    remove.mutate(generation, {
      onSuccess: () => (router.canGoBack() ? router.back() : router.replace('/library')),
    });
  };

  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      <View style={styles.header}>
        <AppText variant="title">{title}</AppText>
        <AppText variant="caption">
          {voicesLabel(generation, clones)}
          {speed !== 1 ? ` · ${speed}× speed` : ''} · {timeAgo(generation.created_at)}
        </AppText>
      </View>

      {generation.status === 'RUNNING' ? (
        <Card>
          <View style={styles.running}>
            <BusyBars color={colors.accent} />
            <AppText variant="body" style={styles.flex}>
              Still recording on the server. This page updates when it’s done.
            </AppText>
          </View>
        </Card>
      ) : null}

      {generation.status === 'FAILED' ? (
        <Notice
          tone="error"
          message={generation.error ?? 'The recording failed.'}
          action={{
            label: 'Try again',
            onPress: () => router.replace({ pathname: '/record/[id]', params: { id: generation.project_id } }),
          }}
        />
      ) : null}

      {generation.status === 'DONE' ? (
        audioUrl.data ? (
          <AudioPlayer uri={audioUrl.data} seed={generation.id} knownSeconds={generation.seconds} />
        ) : audioUrl.error ? (
          <Notice tone="error" message={messageFor(audioUrl.error)} />
        ) : (
          <ActivityIndicator color={colors.primary} />
        )
      ) : null}

      {generation.status === 'DONE' && generation.audio_path ? (
        <View style={styles.actions}>
          <Button
            title={web ? 'Download MP3' : 'Share'}
            icon={web ? 'download-outline' : 'share-outline'}
            variant="secondary"
            onPress={() => share.mutate({ path: generation.audio_path!, title })}
            loading={share.isPending}
            style={styles.flex}
          />
          <Button
            title="Open in Studio"
            icon="create-outline"
            variant="secondary"
            onPress={() => router.push({ pathname: '/project/[id]', params: { id: generation.project_id } })}
            style={styles.flex}
          />
        </View>
      ) : null}
      {share.error ? <Notice tone="error" message={messageFor(share.error)} /> : null}

      <Card>
        <AppText variant="label">Script</AppText>
        <ScriptView script={generation.script} speakers={generation.turns?.length ? 2 : 1} />
      </Card>

      {remove.error ? <Notice tone="error" message={messageFor(remove.error)} /> : null}
      <Button title="Delete recording" icon="trash-outline" variant="danger" onPress={() => void onDelete()} loading={remove.isPending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { gap: 4 },
  running: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  actions: { flexDirection: 'row', gap: 10 },
});