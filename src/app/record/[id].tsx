// Pick the voice (or Host and Guest voices) and speed, then record on the server
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BusyBars } from '@/components/busy-bars';
import { AppText, Button, Card, CenteredState, Chip, EmptyState, Loading, Notice, Screen, Segmented } from '@/components/ui';
import { VoicePicker } from '@/components/voice';
import { useClones, useProject, useRecordingState, useRecordVoiceover } from '@/hooks/data';
import { useElapsed } from '@/hooks/use-elapsed';
import { useVoicePreview } from '@/hooks/use-voice-preview';
import { messageFor } from '@/lib/errors';
import { estimateSeconds } from '@/lib/formats';
import { parseDialogue } from '@/lib/script';
import { colors } from '@/lib/theme';
import { DEFAULT_GUEST, DEFAULT_HOST, voiceName } from '@/lib/voices';

const SPEEDS = [0.9, 1, 1.1, 1.25];
const MAX_CLONED_DIALOGUE_LINES = 12;

export default function RecordScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: project, isLoading } = useProject(id);
  const { data: clones = [] } = useClones();
  const preview = useVoicePreview();
  const record = useRecordVoiceover(id);
  const recordingElsewhere = useRecordingState(id);
  const elapsed = useElapsed(record.isPending || recordingElsewhere);

  const [host, setHost] = useState(DEFAULT_HOST);
  const [guest, setGuest] = useState(DEFAULT_GUEST);
  const [role, setRole] = useState<'Host' | 'Guest'>('Host');
  const [speed, setSpeed] = useState(1);

  if (isLoading) return <Loading />;
  if (!project?.script) {
    return (
      <CenteredState>
        <EmptyState
          icon="document-text-outline"
          title="Nothing to record yet"
          message="Write a script in the Studio first."
          action={<Button title="Go back" onPress={() => router.back()} />}
        />
      </CenteredState>
    );
  }

  const dialogue = project.speakers === 2;
  const lines = dialogue ? parseDialogue(project.script).length : 0;
  const chosen = dialogue ? [host, guest] : [host];
  const usesClone = chosen.some((voice) => clones.some((clone) => clone.id === voice));
  const tooManyLines = dialogue && usesClone && lines > MAX_CLONED_DIALOGUE_LINES;
  const speaking = dialogue ? `${voiceName(host, clones)} and ${voiceName(guest, clones)}` : voiceName(host, clones);

  if (record.isPending || recordingElsewhere) {
    return (
      <CenteredState>
        <BusyBars color={colors.accent} height={44} count={7} />
        <AppText variant="title">Recording…</AppText>
        <AppText variant="body" style={styles.center}>
          {speaking} {dialogue ? 'are' : 'is'} reading “{project.title}”. This usually takes 10 to 40 seconds.
        </AppText>
        <AppText variant="caption">{elapsed}s</AppText>
        {!record.isPending ? (
          <Button title="Open Library" variant="secondary" onPress={() => router.replace('/library')} />
        ) : null}
      </CenteredState>
    );
  }

  const selected = dialogue && role === 'Guest' ? guest : host;
  const select = (voice: string) => (dialogue && role === 'Guest' ? setGuest(voice) : setHost(voice));

  const start = () => {
    preview.stop();
    record.mutate(
      { voice: host, guestVoice: dialogue ? guest : undefined, speed },
      { onSuccess: ({ generation }) => router.replace({ pathname: '/recording/[id]', params: { id: generation.id } }) },
    );
  };

  return (
    <Screen>
      <Card>
        <AppText variant="heading">{project.title}</AppText>
        <AppText variant="caption">
          {project.word_count} words · about {estimateSeconds(project.word_count)}s ·{' '}
          {dialogue ? `${lines} lines for a Host and a Guest` : 'One voice'}
        </AppText>
      </Card>

      {dialogue ? (
        <View style={styles.section}>
          <AppText variant="label">Choose a voice for</AppText>
          <Segmented
            options={[
              { value: 'Host', label: `Host: ${voiceName(host, clones)}` },
              { value: 'Guest', label: `Guest: ${voiceName(guest, clones)}` },
            ]}
            value={role}
            onChange={setRole}
          />
        </View>
      ) : null}

      {/* Above the list, where it's visible without scrolling */}
      {preview.error ? <Notice tone="error" message={preview.error} /> : null}
      <VoicePicker selected={selected} onSelect={select} clones={clones} preview={preview} />

      <View style={styles.section}>
        <AppText variant="label">Speed</AppText>
        <View style={styles.row}>
          {SPEEDS.map((value) => (
            <Chip key={value} label={`${value}×`} selected={value === speed} onPress={() => setSpeed(value)} />
          ))}
        </View>
      </View>

      {dialogue && host === guest ? (
        <Notice tone="warn" message="The Host and Guest have the same voice. Pick a different Guest so listeners can tell them apart." />
      ) : null}
      {tooManyLines ? (
        <Notice
          tone="warn"
          message={`Cloned voices record one line at a time, so a dialogue with a clone can have up to ${MAX_CLONED_DIALOGUE_LINES} lines. This one has ${lines}. Ask the agent for a shorter one, or use two library voices.`}
        />
      ) : null}
      {record.error ? <Notice tone="error" message={messageFor(record.error)} /> : null}

      <Button title="Record voice-over" icon="mic" variant="accent" size="lg" onPress={start} disabled={tooManyLines} />
      <AppText variant="caption" style={styles.center}>
        Recorded on the server with Fish Audio’s free voice model, through OpenRouter.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  center: { textAlign: 'center', maxWidth: 460 },
});