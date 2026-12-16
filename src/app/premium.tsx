import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Button, GOLD, Txt } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { Me, Wallet } from '@/lib/types';
import { gutter, radius } from '@/theme';

const premiumPerks: { icon: IconName; title: string; note: string }[] = [
  { icon: 'chat', title: 'Unlimited new chats', note: 'Message anyone, as often as you like' },
  { icon: 'crown', title: 'A Premium crown', note: 'By your name on your profile, in lives and in chat' },
  { icon: 'eye', title: 'See who viewed your profile', note: 'And where they found you' },
  { icon: 'wallet', title: '100 coins every month', note: 'For gifts, tickets or unlocking chats' },
  { icon: 'sparkle', title: 'A gold entrance', note: 'Everyone in a live sees you arrive, and your name is gold in chat' },
  { icon: 'bolt', title: 'A weekly Discover boost', note: '30 minutes at the top of Discover, plus Online now and Verified filters' },
  { icon: 'gift', title: 'Premium-only gifts', note: 'The Golden Heart and the Diamond' },
  { icon: 'mail', title: 'Your chat requests first', note: 'They sit at the top of the other person’s requests' },
];

function day(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function PremiumScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { me, signedIn, requireAuth } = useSession();
  const chats = me?.chats;
  const wallet = useQuery({ queryKey: ['wallet'], enabled: signedIn, queryFn: () => api<Wallet>('/wallet') });
  const [busy, setBusy] = useState(false);

  // Until the stores sell Premium, test builds can switch it on free, like the test top-up.
  const startTest = async () => {
    if (!requireAuth('get Premium')) return;
    setBusy(true);
    try {
      const updated = await api<Me>('/me/premium/test', { method: 'POST' });
      qc.setQueryData(['me'], updated);
      void qc.invalidateQueries({ queryKey: ['visitors'] });
      haptics.success();
      Alert.alert('Welcome to Premium', 'Your 100 monthly coins are in your wallet.');
    } catch (e) {
      Alert.alert('Premium', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={8} style={styles.close}>
          <Icon name="x" />
        </Pressable>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: gutter, gap: 18, paddingBottom: 24 }}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <View style={styles.badge}>
            <Icon name="crown" size={30} color="#1A1400" />
          </View>
          <Txt size={28} weight="display" style={{ textAlign: 'center', letterSpacing: -0.5 }}>
            YapLive Premium
          </Txt>
          <Txt size={14} color={colors.muted} style={{ textAlign: 'center', lineHeight: 20, maxWidth: 300 }}>
            $4.99 a month. Everyone gets {chats?.freePerMonth ?? 2} free new chats a month; Premium has no limit.
          </Txt>
          {me?.premium ? (
            <Txt size={12} weight="semibold" color={colors.success}>
              You’re on Premium{me.premiumUntil ? ` until ${day(me.premiumUntil)}` : ''}
            </Txt>
          ) : (
            me &&
            chats && (
              <Txt size={12} weight="semibold" color={colors.muted}>
                {chats.freeLeft} of {chats.freePerMonth} free chats left this month
              </Txt>
            )
          )}
        </View>

        <View style={styles.perks}>
          {premiumPerks.map((p) => (
            <View key={p.title} style={styles.perk}>
              <View style={styles.perkIcon}>
                <Icon name={p.icon} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="bold">{p.title}</Txt>
                <Txt size={12} color={colors.muted} style={{ lineHeight: 17 }}>
                  {p.note}
                </Txt>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        {me?.premium ? (
          <Button label="Boost me on Discover" icon="bolt" size="lg" block onPress={() => router.navigate('/discover')} />
        ) : wallet.data?.testTopup || !signedIn ? (
          <>
            <Button label={busy ? 'Starting…' : 'Start Premium'} icon="crown" size="lg" block disabled={busy} onPress={() => void startTest()} />
            <Txt size={11} color={colors.muted} style={{ textAlign: 'center', lineHeight: 16 }}>
              Free for 30 days in this test build. In the store version it’s $4.99 a month.
            </Txt>
          </>
        ) : (
          <>
            <Button label="Coming soon" size="lg" block disabled />
            <Txt size={11} color={colors.muted} style={{ textAlign: 'center', lineHeight: 16 }}>
              We’ll let you know in the app when Premium opens.
            </Txt>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 4 },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 64, height: 64, borderRadius: 20, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' },
  perks: { gap: 14, padding: 16, borderRadius: radius.lg, backgroundColor: colors.surface },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  perkIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  footer: { gap: 8, paddingHorizontal: gutter, paddingTop: 10, paddingBottom: 6 },
}));
