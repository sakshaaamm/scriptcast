// Clone a voice from a ~20 second recording or an uploaded clip. The sample is stored in the
// user's private folder; every request in this voice sends it to Fish Audio as a reference.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueryClient } from '@tanstack/react-query';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AudioPlayer } from '@/components/audio-player';
import { AppText, Button, Card, Field, Notice, Screen, Segmented } from '@/components/ui';
import { useCreateClone } from '@/hooks/data';
import { useApi } from '@/hooks/use-backend';
import { messageFor } from '@/lib/errors';
import { readPickedAudio, readRecording } from '@/lib/files';
import { formatDuration } from '@/lib/format-time';
import { colors, radius } from '@/lib/theme';
import { MAX_SAMPLE_SECONDS, MIN_SAMPLE_SECONDS, TELEPROMPTER } from '@/lib/voices';

type Take = { uri: string; seconds: number; source: 'record' | 'upload'; name?: string; file?: Blob };

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export default function CloneScreen() {
  const [name, setName] = useState('My voice');
  const [mode, setMode] = useState<'record' | 'upload'>('record');
  const [take, setTake] = useState<Take | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<string | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 200);
  const createClone = useCreateClone();
  const api = useApi();
  const queryClient = useQueryClient();

  const recording = recorderState.isRecording;
  const seconds = Math.floor(recorderState.durationMillis / 1000);

  // Recording stops on its own at the maximum length
  const autoStop = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(autoStop.current ?? undefined), []);

  const startRecording = async () => {
    setError(null);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) throw new Error('Allow microphone access to record your voice.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      autoStop.current = setTimeout(() => void stopRecording(), MAX_SAMPLE_SECONDS * 1000);
      setTake(null);
    } catch (e) {
      setError(messageFor(e));
    }
  };

  const stopRecording = async () => {
    clearTimeout(autoStop.current ?? undefined);
    // Read from the recorder itself: this may run from the auto-stop timer, after renders
    const duration = recorder.getStatus().durationMillis / 1000;
    try {
      await recorder.stop();
      // Switch back to playback mode so the take plays through the speaker
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (!recorder.uri) throw new Error("The recording didn't save. Try again.");
      if (duration < MIN_SAMPLE_SECONDS) {
        throw new Error(`Record at least ${MIN_SAMPLE_SECONDS} seconds so the clone sounds like you.`);
      }
      setTake({ uri: recorder.uri, seconds: duration, source: 'record' });
    } catch (e) {
      setError(messageFor(e));
    }
  };

  const pickFile = async () => {
    setError(null);
    const result = await DocumentPicker.getDocumentAsync({ type: ['audio/*'], copyToCacheDirectory: true, multiple: false });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (asset.size && asset.size > MAX_UPLOAD_BYTES) {
      setError('Use a clip under 10 MB.');
      return;
    }
    setTake({ uri: asset.uri, seconds: 0, source: 'upload', name: asset.name, file: asset.file });
  };

  const switchMode = (next: 'record' | 'upload') => {
    if (recording) return;
    setMode(next);
    setTake(null);
    setError(null);
  };

  const save = async () => {
    if (!take) return;
    const voiceName = name.trim();
    if (!voiceName) return setError('Give your voice a name.');
    if (!consent) return setError('Confirm this is your voice, or that you have permission to clone it.');
    setError(null);

    try {
      setStage('Preparing your sample…');
      const sample =
        take.source === 'record'
          ? await readRecording(take.uri)
          : await readPickedAudio({ uri: take.uri, name: take.name ?? 'sample', file: take.file });

      setStage('Uploading…');
      const clone = await createClone.mutateAsync({ name: voiceName.slice(0, 40), sample });

      setStage('Making a preview in your voice…');
      try {
        await api('voice-preview', { cloneId: clone.id });
      } catch (previewError) {
        // The voice is saved; its preview is made the first time someone presses play
        console.warn("Couldn't make the preview yet:", messageFor(previewError));
      }
      await queryClient.invalidateQueries({ queryKey: ['clones'] });
      if (router.canGoBack()) router.back();
      else router.replace('/voices');
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setStage(null);
    }
  };

  return (
    <Screen>
      <Field label="Voice name" testID="voice-name-input" value={name} onChangeText={setName} maxLength={40} />

      <Segmented
        options={[
          { value: 'record', label: 'Record' },
          { value: 'upload', label: 'Upload a clip' },
        ]}
        value={mode}
        onChange={switchMode}
      />

      {mode === 'record' ? (
        <Card>
          <AppText variant="label">Read this aloud</AppText>
          <AppText variant="body" style={styles.teleprompter}>
            {TELEPROMPTER}
          </AppText>
          <View style={styles.recordRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={recording ? 'Stop recording' : 'Start recording'}
              onPress={() => void (recording ? stopRecording() : startRecording())}
              style={({ pressed }) => [styles.recordButton, recording && styles.recordButtonActive, pressed && styles.pressed]}>
              <Ionicons name={recording ? 'stop' : 'mic'} size={28} color="#FFFFFF" />
            </Pressable>
            <View style={styles.flex}>
              <AppText variant="strong">
                {recording
                  ? `Recording · ${formatDuration(seconds)}`
                  : take
                    ? `Recorded ${formatDuration(take.seconds)}`
                    : 'Tap to start recording'}
              </AppText>
              <AppText variant="caption">
                {recording
                  ? seconds < MIN_SAMPLE_SECONDS
                    ? `Keep going: at least ${MIN_SAMPLE_SECONDS} seconds`
                    : 'Tap stop when you finish the passage'
                  : 'A quiet room and your normal speaking voice work best.'}
              </AppText>
            </View>
          </View>
        </Card>
      ) : (
        <Card>
          <AppText variant="body">
            Upload 10 to 60 seconds of clear speech from one person: MP3, WAV or M4A, up to 10 MB.
          </AppText>
          <Button
            title={take ? 'Choose a different file' : 'Choose an audio file'}
            icon="cloud-upload-outline"
            variant="secondary"
            onPress={() => void pickFile()}
          />
          {take?.name ? <AppText variant="caption">{take.name}</AppText> : null}
        </Card>
      )}

      {take && !recording ? (
        <View style={styles.section}>
          <AppText variant="label">Your sample</AppText>
          <AudioPlayer key={take.uri} uri={take.uri} seed={take.uri} knownSeconds={take.seconds || null} />
        </View>
      ) : null}

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: consent }}
        onPress={() => setConsent(!consent)}
        style={styles.consent}>
        <Ionicons name={consent ? 'checkbox' : 'square-outline'} size={22} color={consent ? colors.primary : colors.muted} />
        <AppText variant="body" style={styles.flex}>
          This is my voice, or I have the speaker’s permission to clone it.
        </AppText>
      </Pressable>

      {error ? <Notice tone="error" message={error} /> : null}
      <Button
        title={stage ?? 'Save voice'}
        icon="checkmark"
        size="lg"
        onPress={() => void save()}
        loading={!!stage}
        disabled={!take || recording}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: 8 },
  teleprompter: { fontSize: 18, lineHeight: 28, color: colors.ink },
  recordRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 4 },
  recordButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordButtonActive: { backgroundColor: colors.danger },
  pressed: { opacity: 0.85 },
  consent: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 4, borderRadius: radius.md },
});