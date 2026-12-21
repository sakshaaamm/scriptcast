import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { AppText, Button, Chip, Field, Notice, Screen, Segmented } from '@/components/ui';
import { useCreateProject } from '@/hooks/data';
import { messageFor } from '@/lib/errors';
import { FORMATS, findFormat, isFormat, LENGTHS } from '@/lib/formats';
import type { FormatKey } from '@/lib/types';

const DIALOGUE_HINT = /\b(dialogue|conversation|interview|debate|host and (a )?guest|two voices)\b/i;

export default function NewProjectScreen() {
  const params = useLocalSearchParams<{ brief?: string; format?: string }>();
  const initialFormat: FormatKey = isFormat(params.format) ? params.format : 'SHORT';

  const [brief, setBrief] = useState(params.brief ?? '');
  const [format, setFormat] = useState<FormatKey>(initialFormat);
  const [seconds, setSeconds] = useState(findFormat(initialFormat).seconds);
  const [speakers, setSpeakers] = useState<'1' | '2'>(DIALOGUE_HINT.test(params.brief ?? '') ? '2' : '1');
  const [error, setError] = useState<string | null>(null);
  const create = useCreateProject();

  const pickFormat = (key: FormatKey) => {
    setFormat(key);
    setSeconds(findFormat(key).seconds);
  };

  const submit = () => {
    const text = brief.trim();
    if (text.length < 8) {
      setError('Describe the voice-over in a sentence or two.');
      return;
    }
    setError(null);
    create.mutate(
      { brief: text, format, target_seconds: seconds, speakers: speakers === '2' ? 2 : 1 },
      {
        // The Studio sends the brief to the agent as soon as it opens
        onSuccess: (project) => router.replace({ pathname: '/project/[id]', params: { id: project.id, start: '1' } }),
        onError: (e) => setError(messageFor(e)),
      },
    );
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Field
          label="What's it about?"
          testID="brief-input"
          value={brief}
          onChangeText={setBrief}
          multiline
          maxLength={2000}
          placeholder="A 30-second Short on why cats sleep so much. Fun facts, playful tone."
          hint="Mention facts or a page to cite if you want the agent to research."
          autoFocus={!params.brief}
        />

        <View style={styles.section}>
          <AppText variant="label">Format</AppText>
          <View style={styles.wrap}>
            {FORMATS.map((item) => (
              <Chip
                key={item.key}
                label={item.label}
                icon={item.icon}
                selected={item.key === format}
                onPress={() => pickFormat(item.key)}
              />
            ))}
          </View>
          <AppText variant="caption">{findFormat(format).hint}</AppText>
        </View>

        <View style={styles.section}>
          <AppText variant="label">Length</AppText>
          <View style={styles.wrap}>
            {LENGTHS.map((length) => (
              <Chip key={length} label={`${length}s`} selected={length === seconds} onPress={() => setSeconds(length)} />
            ))}
          </View>
          <AppText variant="caption">About {Math.round(seconds * 2.5)} spoken words.</AppText>
        </View>

        <View style={styles.section}>
          <AppText variant="label">Voices</AppText>
          <Segmented
            options={[
              { value: '1', label: 'One narrator' },
              { value: '2', label: 'Host and Guest' },
            ]}
            value={speakers}
            onChange={setSpeakers}
          />
        </View>

        {error ? <Notice tone="error" message={error} /> : null}
        <Button title="Start writing" icon="sparkles" size="lg" onPress={submit} loading={create.isPending} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});