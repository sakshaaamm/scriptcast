import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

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
    <Card style={styles.card}>
      <View style={styles.header}>
        {/* The delete button is a sibling of the open area, so screen readers can reach both */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${project.title}`}
          onPress={onPress}
          style={({ pressed }) => [styles.open, pressed && styles.pressed]}>
          <View style={styles.titleRow}>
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
        </Pressable>
        <IconButton icon="trash-outline" label={`Delete ${project.title}`} onPress={onDelete} loading={deleting} color={colors.muted} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 8 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  open: { flex: 1, gap: 10, padding: 8, borderRadius: radius.md },
  pressed: { backgroundColor: colors.surfaceMuted },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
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