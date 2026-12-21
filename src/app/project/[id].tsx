// The Studio: chat with the writing agent on one side, the current script on the other.
// On a phone the two are tabs; on a wide screen they sit side by side.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Composer, MessageBubble, ScriptPanel, WritingIndicator } from '@/components/studio';
import { AppText, Badge, Button, CenteredState, Chip, EmptyState, Loading, Notice, Segmented } from '@/components/ui';
import { useClones, useGenerations, useMessages, useProject, useSendMessage, useWritingState } from '@/hooks/data';
import { useElapsed } from '@/hooks/use-elapsed';
import { messageFor } from '@/lib/errors';
import { findFormat } from '@/lib/formats';
import { colors, MAX_CONTENT_WIDTH } from '@/lib/theme';

export default function StudioScreen() {
  const { id, start } = useLocalSearchParams<{ id: string; start?: string }>();
  const projectQuery = useProject(id);
  const messagesQuery = useMessages(id);
  const { data: generations = [] } = useGenerations();
  const { data: clones = [] } = useClones();
  const send = useSendMessage(id);
  const { isWriting, pendingText } = useWritingState(id);
  const elapsed = useElapsed(isWriting);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [input, setInput] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [view, setView] = useState<'chat' | 'script'>('chat');
  const scrollRef = useRef<ScrollViewInstance>(null);
  const autoStarted = useRef(false);

  const project = projectQuery.data;
  const messages = messagesQuery.data ?? [];
  const wide = width >= 960;

  const submit = (text: string) => {
    const message = text.trim();
    if (!message || isWriting) return;
    setFailure(null);
    setInput('');
    send.mutate(message, {
      onError: (error) => {
        setFailure(messageFor(error));
        setInput(message);
      },
    });
  };

  // A new project opens with ?start=1, and its brief goes to the agent straight away
  const startWriting = useEffectEvent(() => {
    if (!project || autoStarted.current) return;
    autoStarted.current = true;
    submit(project.brief);
  });
  const fresh = !!project && messagesQuery.isFetched && messages.length === 0 && !project.script;
  useEffect(() => {
    if (start === '1' && fresh && !isWriting) startWriting();
  }, [start, fresh, isWriting]);

  if (projectQuery.isLoading) return <Loading />;
  if (!project) {
    return (
      <CenteredState>
        <EmptyState
          icon="alert-circle-outline"
          title="Project not found"
          message={projectQuery.error ? messageFor(projectQuery.error) : 'It may have been deleted.'}
          action={<Button title="Back to projects" onPress={() => router.replace('/')} />}
        />
      </CenteredState>
    );
  }

  const format = findFormat(project.format);
  const recordings = generations.filter((generation) => generation.project_id === id);
  const last = messages.at(-1);
  // The request is saved on the server first, so don't show it twice once it's loaded
  const showPending = !!pendingText && !(last?.role === 'user' && last.content === pendingText);
  const suggestions = project.script
    ? [
        'Make it punchier',
        'Make it shorter',
        project.speakers === 2 ? 'Make it a single narrator' : 'Turn it into a dialogue',
        'Give it a stronger hook',
      ]
    : [];

  const openRecord = () => router.push({ pathname: '/record/[id]', params: { id } });
  const openRecording = (generationId: string) =>
    router.push({ pathname: '/recording/[id]', params: { id: generationId } });

  const chat = (
    <View style={styles.flex}>
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}>
        <View style={styles.meta}>
          <Badge label={format.label} tone="primary" />
          <Badge label={`${project.target_seconds}s`} />
          <Badge label={project.speakers === 2 ? 'Host and Guest' : 'One voice'} />
        </View>
        {messages.length === 0 && !showPending && !isWriting ? (
          <AppText variant="caption" style={styles.center}>
            Tell the agent what you need. It researches when facts matter and saves every draft as a new version.
          </AppText>
        ) : null}
        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            role={message.role}
            content={message.content}
            steps={message.steps}
            onViewScript={wide ? undefined : () => setView('script')}
          />
        ))}
        {showPending ? <MessageBubble role="user" content={pendingText} /> : null}
        {isWriting ? <WritingIndicator seconds={elapsed} /> : null}
        {failure ? (
          <Notice tone="error" message={failure} action={{ label: 'Try again', onPress: () => submit(input) }} />
        ) : null}
      </ScrollView>

      {suggestions.length && !isWriting ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.suggestionBar}
          contentContainerStyle={styles.suggestions}
          keyboardShouldPersistTaps="handled">
          {suggestions.map((suggestion) => (
            <Chip key={suggestion} label={suggestion} onPress={() => submit(suggestion)} />
          ))}
        </ScrollView>
      ) : null}

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Composer
          value={input}
          onChangeText={setInput}
          onSend={() => submit(input)}
          busy={isWriting}
          placeholder={project.script ? 'Ask for changes…' : 'Describe your voice-over…'}
        />
      </View>
    </View>
  );

  const scriptPanel = (
    <ScriptPanel
      project={project}
      recordings={recordings}
      clones={clones}
      onRecord={openRecord}
      onOpenRecording={openRecording}
    />
  );

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 44 : 0}>
      <Stack.Screen options={{ title: project.title }} />
      {wide ? (
        <View style={styles.columns}>
          <View style={styles.chatColumn}>{chat}</View>
          <ScrollView style={styles.side} contentContainerStyle={styles.sideContent}>
            {scriptPanel}
          </ScrollView>
        </View>
      ) : (
        <View style={styles.narrow}>
          <View style={styles.tabs}>
            <Segmented
              options={[
                { value: 'chat', label: 'Chat' },
                { value: 'script', label: project.revision ? `Script v${project.revision}` : 'Script' },
              ]}
              value={view}
              onChange={setView}
            />
          </View>
          {view === 'chat' ? (
            chat
          ) : (
            <ScrollView style={styles.flex} contentContainerStyle={styles.scriptContent}>
              {scriptPanel}
            </ScrollView>
          )}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center', paddingHorizontal: 12 },
  narrow: { flex: 1, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  tabs: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 },
  messages: { padding: 16, gap: 12 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  suggestionBar: { flexGrow: 0 },
  suggestions: { paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  composer: { paddingHorizontal: 12, paddingTop: 4 },
  columns: { flex: 1, flexDirection: 'row', width: '100%', maxWidth: 1280, alignSelf: 'center' },
  chatColumn: { flex: 1, borderRightWidth: 1, borderRightColor: colors.line },
  side: { width: 460, flexGrow: 0 },
  sideContent: { padding: 20, paddingBottom: 40 },
  scriptContent: { padding: 16, paddingBottom: 40 },
});