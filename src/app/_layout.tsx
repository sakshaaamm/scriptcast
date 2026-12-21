import { ClerkProvider, useAuth } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { QueryClientProvider } from '@tanstack/react-query';
import { setAudioModeAsync } from 'expo-audio';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';

import { env } from '@/lib/env';
import { queryClient } from '@/lib/query-client';
import { colors } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
// Play voice-overs even when the phone's silent switch is on
setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});

export default function RootLayout() {
  return (
    // On native, Clerk keeps the session in the device keychain; the web uses cookies
    <ClerkProvider publishableKey={env.clerkPublishableKey} tokenCache={Platform.OS === 'web' ? undefined : tokenCache}>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <RootNavigator />
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function RootNavigator() {
  const { isLoaded, isSignedIn } = useAuth();

  useEffect(() => {
    if (isLoaded) SplashScreen.hideAsync().catch(() => {});
  }, [isLoaded]);

  // Wait for Clerk to read the saved session, so signed-in users don't see the sign-in screen flash
  if (!isLoaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.ink,
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '700' },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Protected guard={!!isSignedIn}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'ScriptCast' }} />
        <Stack.Screen name="project/[id]" options={{ title: 'Studio' }} />
        <Stack.Screen name="recording/[id]" options={{ title: 'Voice-over' }} />
        <Stack.Screen name="new" options={{ presentation: 'modal', title: 'New voice-over' }} />
        <Stack.Screen name="record/[id]" options={{ presentation: 'modal', title: 'Record' }} />
        <Stack.Screen name="clone" options={{ presentation: 'modal', title: 'Clone your voice' }} />
        <Stack.Screen name="account" options={{ presentation: 'modal', title: 'Account' }} />
      </Stack.Protected>

      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="sign-in" options={{ headerShown: false, title: 'Sign in' }} />
      </Stack.Protected>
    </Stack>
  );
}