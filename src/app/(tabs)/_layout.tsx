import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import { IconButton } from '@/components/ui';
import { useProfileSync } from '@/hooks/data';
import { colors } from '@/lib/theme';

export default function TabsLayout() {
  useProfileSync();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        tabBarLabelStyle: { fontWeight: '600' },
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '800', fontSize: 20, color: colors.ink },
        headerTitleAlign: 'left',
        sceneStyle: { backgroundColor: colors.background },
        headerRight: () => (
          <IconButton
            icon="person-circle-outline"
            label="Account"
            size={26}
            color={colors.ink}
            onPress={() => router.push('/account')}
            style={{ marginRight: 8 }}
          />
        ),
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Projects',
          tabBarIcon: ({ color, size }) => <Ionicons name="albums-outline" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="voices"
        options={{
          title: 'Voices',
          tabBarIcon: ({ color, size }) => <Ionicons name="mic-outline" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Library',
          tabBarIcon: ({ color, size }) => <Ionicons name="musical-notes-outline" size={size} color={color as string} />,
        }}
      />
    </Tabs>
  );
}