import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { findFormat } from '@/lib/formats';
import { timeAgo } from '@/lib/format-time';
import { colors, radius } from '@/lib/theme';
import type { Project } from '@/lib/types';

import { plainScript } from './script-view';
import { AppText, Badge, Card, IconButton } from './ui';

export function ProjectCard({
  project,
  onPress,
  onDelete,
  deleting,
}: {
  project: Project;
  onPress: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  const format = findFormat(project.format);
  return (
    <Card onPress={onPress} accessibilityLabel={`Open ${project.title}`}>
      <View style={styles.header}>
        <View style={styles.icon}>
          <Ionicons name={format.icon} size={20} color={colors.primary} />
        </View>
        <View style={styles.titles}>
          <AppText variant="strong" numberOfLines={1}>
            {project.title}
          </AppText>
          <AppText variant="caption" numberOfLines={1}>
            {format.label} · {project.target_seconds}s · {project.speakers === 2 ? 'Host and Guest' : 'One voice'} ·{' '}
            {timeAgo(project.updated_at)}
          </AppText>
        </View>
        <IconButton icon="trash-outline" label={`Delete ${project.title}`} onPress={onDelete} loading={deleting} color={colors.muted} />
      </View>
      {project.script ? (
        <AppText variant="body" numberOfLines={2}>
          {plainScript(project.script)}
        </AppText>
      ) : (
        <AppText variant="caption" numberOfLines={2}>
          {project.brief}
        </AppText>
      )}
      <View style={styles.badges}>
        {project.status === 'APPROVED' ? (
          <Badge label="Recorded" tone="success" />
        ) : project.revision > 0 ? (
          <Badge label={`Draft v${project.revision}`} tone="primary" />
        ) : (
          <Badge label="No script yet" />
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titles: { flex: 1, gap: 2 },
  badges: { flexDirection: 'row', gap: 6 },
});