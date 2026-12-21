import { useUser } from '@clerk/expo';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ActivityIndicator, RefreshControl, StyleSheet, View } from 'react-native';

import { ProjectCard } from '@/components/project-card';
import { AppText, Button, Card, Notice, Screen } from '@/components/ui';
import { useDeleteProject, useProjects } from '@/hooks/data';
import { confirmAction } from '@/lib/confirm';
import { messageFor } from '@/lib/errors';
import { findFormat } from '@/lib/formats';
import { colors, radius } from '@/lib/theme';
import type { FormatKey } from '@/lib/types';

const IDEAS: { brief: string; format: FormatKey }[] = [
  { brief: 'A 30-second Short on why cats sleep so much', format: 'SHORT' },
  { brief: 'A podcast intro for a show about first-time founders, as a conversation between a host and a guest', format: 'PODCAST_INTRO' },
  { brief: 'A 30-second ad for a steel bottle that keeps drinks cold for 24 hours', format: 'AD' },
  { brief: 'A one-minute explainer on how vaccines train the immune system', format: 'EXPLAINER' },
];

export default function ProjectsScreen() {
  const { user } = useUser();
  const { data: projects, isLoading, error, refetch, isRefetching } = useProjects();
  const deleteProject = useDeleteProject();

  const remove = async (id: string, title: string) => {
    const ok = await confirmAction('Delete this project?', `"${title}", its chat and its recordings will be deleted.`);
    if (ok) deleteProject.mutate(id);
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}>
      <View style={styles.hero}>
        <AppText variant="title" color="#FFFFFF">
          {user?.firstName ? `Hi ${user.firstName}, what should we voice today?` : 'What should we voice today?'}
        </AppText>
        <AppText variant="body" color="rgba(255,255,255,0.88)">
          Describe a video, ad or podcast intro. The agent researches when facts matter, writes to your length, and you
          record it in any voice.
        </AppText>
        <Button title="New voice-over" icon="add" variant="light" onPress={() => router.push('/new')} style={styles.heroButton} />
      </View>

      {deleteProject.error ? <Notice tone="error" message={messageFor(deleteProject.error)} /> : null}

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={styles.loading} />
      ) : error ? (
        <Notice tone="error" message={messageFor(error)} action={{ label: 'Retry', onPress: () => void refetch() }} />
      ) : projects?.length ? (
        <View style={styles.list}>
          <AppText variant="label">Your projects</AppText>
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onPress={() => router.push({ pathname: '/project/[id]', params: { id: project.id } })}
              onDelete={() => void remove(project.id, project.title)}
              deleting={deleteProject.isPending && deleteProject.variables === project.id}
            />
          ))}
        </View>
      ) : (
        <View style={styles.list}>
          <AppText variant="label">Try one of these</AppText>
          {IDEAS.map((idea) => {
            const format = findFormat(idea.format);
            return (
              <Card
                key={idea.brief}
                onPress={() => router.push({ pathname: '/new', params: { brief: idea.brief, format: idea.format } })}
                accessibilityLabel={`Start with: ${idea.brief}`}>
                <View style={styles.idea}>
                  <View style={styles.ideaIcon}>
                    <Ionicons name={format.icon} size={18} color={colors.primary} />
                  </View>
                  <View style={styles.ideaText}>
                    <AppText variant="strong">{idea.brief}</AppText>
                    <AppText variant="caption">{format.label}</AppText>
                  </View>
                  <Ionicons name="arrow-forward" size={18} color={colors.muted} />
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: 22,
    gap: 12,
    backgroundImage: 'linear-gradient(135deg, #7C5CFF 0%, #4527D6 100%)',
  },
  heroButton: { alignSelf: 'flex-start', marginTop: 4 },
  loading: { marginTop: 24 },
  list: { gap: 10 },
  idea: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ideaIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ideaText: { flex: 1, gap: 2 },
});