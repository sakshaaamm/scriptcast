import { router, Stack } from 'expo-router';

import { Button, CenteredState, EmptyState } from '@/components/ui';

export default function NotFoundScreen() {
  return (
    <CenteredState>
      <Stack.Screen options={{ title: 'Not found' }} />
      <EmptyState
        icon="compass-outline"
        title="This page doesn't exist"
        message="The link may be old, or the item was deleted."
        action={<Button title="Go to projects" onPress={() => router.replace('/')} />}
      />
    </CenteredState>
  );
}