import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet, View } from 'react-native';

import { RecordingRow } from '@/components/recording-row';
import { AppText, Button, EmptyState, Notice, Screen, Segmented } from '@/components/ui';
import { useClones, useGenerations } from '@/hooks/data';
import { messageFor } from '@/lib/errors';
import { formatDuration } from '@/lib/format-time';
import { colors } from '@/lib/theme';

type Filter = 'all' | 'single' | 'dialogue';

export default function LibraryScreen() {
  const { data: generations = [], isLoading, error, refetch, isRefetching } = useGenerations();
  const { data: clones = [] } = useClones();
  const [filter, setFilter] = useState<Filter>('all');

  const shown = generations.filter((generation) =>
    filter === 'all' ? true : filter === 'dialogue' ? !!generation.guest_voice : !generation.guest_voice,
  );
  const totalSeconds = generations.reduce((total, generation) => total + (generation.seconds ?? 0), 0);

  return (
    <Screen refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}>
      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={styles.loading} />
      ) : error ? (
        <Notice tone="error" message={messageFor(error)} action={{ label: 'Retry', onPress: () => void refetch() }} />
      ) : generations.length === 0 ? (
        <EmptyState
          icon="musical-notes-outline"
          title="No recordings yet"
          message="Write a script in the Studio and record it. Every voice-over is saved here as an MP3."
          action={<Button title="New voice-over" icon="add" onPress={() => router.push('/new')} />}
        />
      ) : (
        <>
          <AppText variant="caption">
            {generations.length} {generations.length === 1 ? 'recording' : 'recordings'} · {formatDuration(totalSeconds)} in total
          </AppText>
          <Segmented
            options={[
              { value: 'all', label: 'All' },
              { value: 'single', label: 'One voice' },
              { value: 'dialogue', label: 'Dialogues' },
            ]}
            value={filter}
            onChange={setFilter}
          />
          <View style={styles.list}>
            {shown.map((generation) => (
              <RecordingRow
                key={generation.id}
                generation={generation}
                clones={clones}
                onPress={() => router.push({ pathname: '/recording/[id]', params: { id: generation.id } })}
              />
            ))}
            {shown.length === 0 ? <AppText variant="caption">Nothing here with this filter.</AppText> : null}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 24 },
  list: { gap: 10 },
});