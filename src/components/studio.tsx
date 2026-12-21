// Pieces of the Studio screen: chat bubbles, the writing indicator, the composer and the script panel
import Ionicons from '@expo/vector-icons/Ionicons';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { estimateSeconds, wordBudget } from '@/lib/formats';
import { colors, radius } from '@/lib/theme';
import type { AgentStep, Clone, Generation, Project } from '@/lib/types';

import { BusyBars } from './busy-bars';
import { RecordingRow } from './recording-row';
import { ScriptView } from './script-view';
import { AppText, Badge, Button, EmptyState, IconButton } from './ui';

function AgentAvatar() {
  return (
    <View style={styles.agentAvatar}>
      <Ionicons name="sparkles" size={14} color="#FFFFFF" />
    </View>
  );
}

export function MessageBubble({
  role,
  content,
  steps,
  onViewScript,
}: {
  role: 'user' | 'assistant';
  content: string;
  steps?: AgentStep[] | null;
  onViewScript?: () => void;
}) {
  const mine = role === 'user';
  const savedDraft = steps?.some((step) => step.label.startsWith('Saved draft'));

  return (
    <View style={[styles.messageRow, mine && styles.mineRow]}>
      {mine ? null : <AgentAvatar />}
      <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
        {steps?.length ? (
          <View style={styles.steps}>
            {steps.map((step, index) => (
              <View key={index} style={styles.step}>
                <Ionicons
                  name={step.state === 'warn' ? 'alert-circle' : 'checkmark-circle'}
                  size={15}
                  color={step.state === 'warn' ? colors.warn : colors.success}
                />
                <AppText variant="caption" style={styles.stepText}>
                  {step.label}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}
        <Text style={[styles.messageText, mine && styles.mineText]}>{content}</Text>
        {savedDraft && onViewScript ? (
          <Pressable accessibilityRole="button" onPress={onViewScript} hitSlop={6}>
            <Text style={styles.link}>View script</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function WritingIndicator({ seconds }: { seconds: number }) {
  return (
    <View style={styles.messageRow} accessibilityLiveRegion="polite" accessibilityLabel="The agent is writing">
      <AgentAvatar />
      <View style={[styles.bubble, styles.theirs, styles.writing]}>
        <View style={styles.writingRow}>
          <BusyBars height={16} count={4} />
          <AppText variant="strong">Writing · {seconds}s</AppText>
        </View>
        {seconds >= 15 ? <AppText variant="caption">Free models can take up to a minute.</AppText> : null}
      </View>
    </View>
  );
}

export function Composer({
  value,
  onChangeText,
  onSend,
  busy,
  placeholder,
}: {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  busy: boolean;
  placeholder: string;
}) {
  return (
    <View style={styles.composer}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        multiline
        maxLength={2000}
        style={styles.composerInput}
        testID="composer-input"
        accessibilityLabel="Message the writing agent"
        onKeyPress={(event) => {
          // On the web, Enter sends and Shift+Enter starts a new line
          if (Platform.OS !== 'web') return;
          const key = event.nativeEvent as unknown as { key: string; shiftKey?: boolean };
          if (key.key === 'Enter' && !key.shiftKey) {
            (event as unknown as { preventDefault?: () => void }).preventDefault?.();
            onSend();
          }
        }}
      />
      <IconButton
        icon="arrow-up"
        label="Send"
        onPress={onSend}
        disabled={busy || !value.trim()}
        color="#FFFFFF"
        background={colors.primary}
        size={20}
      />
    </View>
  );
}

export function ScriptPanel({
  project,
  recordings,
  clones,
  onRecord,
  onOpenRecording,
}: {
  project: Project;
  recordings: Generation[];
  clones: Clone[];
  onRecord: () => void;
  onOpenRecording: (id: string) => void;
}) {
  const budget = wordBudget(project.target_seconds);
  const fill = Math.min(1, project.word_count / budget);

  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <AppText variant="heading">Script</AppText>
        {project.revision ? <Badge label={`v${project.revision}`} tone="primary" /> : null}
      </View>

      {project.script ? (
        <>
          <View style={styles.meter}>
            <AppText variant="caption">
              {project.word_count} of {budget} words · about {estimateSeconds(project.word_count)}s
            </AppText>
            <View style={styles.meterTrack}>
              <View style={[styles.meterFill, { width: `${Math.round(fill * 100)}%` }]} />
            </View>
          </View>
          <ScriptView script={project.script} speakers={project.speakers} />
          <Button title="Record voice-over" icon="mic" variant="accent" size="lg" onPress={onRecord} />
        </>
      ) : (
        <EmptyState
          icon="document-text-outline"
          title="No script yet"
          message="Tell the agent what you need. Each draft it saves shows up here."
        />
      )}

      {recordings.length ? (
        <View style={styles.recordings}>
          <AppText variant="label">Recordings</AppText>
          {recordings.map((generation) => (
            <RecordingRow
              key={generation.id}
              generation={generation}
              clones={clones}
              showTitle={false}
              onPress={() => onOpenRecording(generation.id)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  messageRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, maxWidth: '100%' },
  mineRow: { justifyContent: 'flex-end' },
  agentAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: { maxWidth: '86%', borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  mine: { backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderBottomLeftRadius: 6 },
  writing: { gap: 4 },
  writingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  messageText: { fontSize: 15, lineHeight: 22, color: colors.ink },
  mineText: { color: '#FFFFFF' },
  steps: { gap: 4, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  step: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepText: { flex: 1 },
  link: { fontSize: 14, fontWeight: '700', color: colors.primary },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 8,
    paddingLeft: 16,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  composerInput: { flex: 1, minHeight: 38, maxHeight: 130, fontSize: 16, color: colors.ink, paddingTop: 9, paddingBottom: 9 },
  panel: { gap: 14 },
  panelHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  meter: { gap: 6 },
  meterTrack: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  meterFill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
  recordings: { gap: 8, marginTop: 8 },
});