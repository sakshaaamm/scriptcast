import { useAuth, useUser } from '@clerk/expo';
import { useQueryClient } from '@tanstack/react-query';
import { Linking, StyleSheet, View } from 'react-native';
import { useState } from 'react';

import { AppText, Button, Card, Screen } from '@/components/ui';
import { VoiceAvatar } from '@/components/voice';
import { useUsageToday } from '@/hooks/data';
import { DAILY_LIMITS, GITHUB_URL } from '@/lib/env';
import { colors } from '@/lib/theme';

function Meter({ label, used, limit }: { label: string; used: number | undefined; limit: number }) {
  const fill = Math.min(1, (used ?? 0) / limit);
  return (
    <View style={styles.meter}>
      <View style={styles.meterLabels}>
        <AppText variant="strong">{label}</AppText>
        {/* No number until the count has loaded, so it never shows a false 0 */}
        <AppText variant="caption">{used === undefined ? '…' : `${used} of ${limit}`}</AppText>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.round(fill * 100)}%` }, fill >= 1 && styles.full]} />
      </View>
    </View>
  );
}

export default function AccountScreen() {
  const { user } = useUser();
  const { signOut } = useAuth();
  const { data: usage } = useUsageToday();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);

  const name = user?.fullName || user?.firstName || 'You';
  const email = user?.primaryEmailAddress?.emailAddress ?? '';

  const leave = async () => {
    setSigningOut(true);
    try {
      await signOut();
      // The next account on this device shouldn't see cached data
      queryClient.clear();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <Screen>
      <View style={styles.profile}>
        <VoiceAvatar name={name} color={colors.primary} size={56} />
        <View style={styles.flex}>
          <AppText variant="heading">{name}</AppText>
          <AppText variant="caption">{email}</AppText>
        </View>
      </View>

      <Card>
        <AppText variant="label">Today’s free AI requests</AppText>
        <Meter label="Writing" used={usage?.chat} limit={DAILY_LIMITS.chat} />
        <Meter label="Recording and previews" used={usage?.speech} limit={DAILY_LIMITS.speech} />
        <AppText variant="caption">
          ScriptCast runs on free models, so each account gets a daily allowance. It resets at midnight UTC.
        </AppText>
      </Card>

      <Card>
        <AppText variant="label">About</AppText>
        <AppText variant="body">
          A portfolio project built with Expo and React Native, Clerk sign-in, Supabase (Postgres, Storage and Edge
          Functions) and OpenRouter’s free chat and Fish Audio voice models.
        </AppText>
        <Button title="Source code on GitHub" icon="logo-github" variant="secondary" onPress={() => void Linking.openURL(GITHUB_URL)} />
      </Card>

      <Button title="Sign out" icon="log-out-outline" variant="danger" onPress={() => void leave()} loading={signingOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  meter: { gap: 6 },
  meterLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  full: { backgroundColor: colors.warn },
});