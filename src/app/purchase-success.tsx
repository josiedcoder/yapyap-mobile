import { useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SupportTopicSheet } from '@/components/contact';
import { Icon, type IconName } from '@/components/icon';
import { Button, Coin, GOLD, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { playSound } from '@/lib/sound';
import { makeStyles, useColors } from '@/lib/theme';
import type { Me } from '@/lib/types';
import { gutter, radius } from '@/theme';

// Where a store purchase lands. The store has taken the payment by now; this waits for the API
// to credit it (it checks RevenueCat at once, and the webhook backs it up), then celebrates.
// If that takes long, it says the coins are on the way instead of leaving people guessing.

type Sync = { checked: boolean; coins: number; premium: boolean };
type Stage = 'adding' | 'done' | 'slow';

const PERKS: { icon: IconName; text: string }[] = [
  { icon: 'chat', text: 'Unlimited new chats' },
  { icon: 'crown', text: 'A crown by your name and a gold entrance in lives' },
  { icon: 'eye', text: 'See who visited your profile' },
];

export default function PurchaseSuccess() {
  const styles = useStyles();
  const colors = useColors();
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ kind?: string; coins?: string; before?: string }>();
  const premium = params.kind === 'premium';
  const amount = Number(params.coins ?? 0) || 0;
  const before = Number(params.before ?? 0) || 0;
  const [stage, setStage] = useState<Stage>('adding');
  const [balance, setBalance] = useState<number | null>(null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    let stop = false;
    void (async () => {
      for (let i = 0; i < 20 && !stop; i++) {
        try {
          const r = await api<Sync>('/wallet/purchases/sync', { method: 'POST' });
          qc.setQueryData<Me>(['me'], (old) => (old ? { ...old, coins: r.coins, premium: r.premium || old.premium } : old));
          if (premium ? r.premium : r.coins >= before + amount) {
            if (stop) return;
            setBalance(r.coins);
            setStage('done');
            haptics.success();
            playSound(premium ? 'gift-crown' : 'live-vip', 0.7);
            void qc.invalidateQueries({ queryKey: ['me'] });
            void qc.invalidateQueries({ queryKey: ['wallet'] });
            void qc.invalidateQueries({ queryKey: ['visitors'] });
            return;
          }
        } catch {
          // Keep trying: the payment went through, only the check failed.
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
      if (!stop) {
        setStage('slow');
        void qc.invalidateQueries({ queryKey: ['wallet'] });
      }
    })();
    return () => {
      stop = true;
    };
  }, [premium, amount, before, qc]);

  const done = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <SafeAreaView style={styles.screen}>
      <LinearGradient colors={[premium ? '#FFC83D33' : '#FFD21F26', 'transparent']} style={styles.glow} pointerEvents="none" />
      <View style={styles.body}>
        {stage === 'adding' ? (
          <Animated.View entering={FadeIn} style={styles.center}>
            <View style={styles.medalQuiet}>{premium ? <Icon name="crown" size={44} color={GOLD} /> : <Coin size={56} />}</View>
            <Txt size={24} weight="display" style={styles.title}>
              Payment received
            </Txt>
            <Txt color={colors.muted} style={styles.note}>
              {premium ? 'Switching on Premium…' : `Adding ${amount.toLocaleString()} coins to your wallet…`}
            </Txt>
            <ActivityIndicator color={colors.yellow} style={{ marginTop: 18 }} />
          </Animated.View>
        ) : stage === 'done' ? (
          <View style={styles.center}>
            <Burst premium={premium} />
            <Animated.View entering={FadeInDown.delay(250).springify().damping(14)} style={{ alignItems: 'center', gap: 8 }}>
              <Txt size={30} weight="display" style={styles.title}>
                {premium ? 'Welcome to Premium' : `+${amount.toLocaleString()} coins`}
              </Txt>
              <Txt color={colors.muted} style={styles.note}>
                {premium
                  ? 'Your monthly coins are in your wallet too.'
                  : balance !== null
                    ? `You now have ${balance.toLocaleString()} coins. Send gifts, join houses and more.`
                    : 'Your coins are in your wallet.'}
              </Txt>
            </Animated.View>
            {premium && (
              <Animated.View entering={FadeInDown.delay(450)} style={styles.perks}>
                {PERKS.map((p) => (
                  <View key={p.text} style={styles.perk}>
                    <View style={styles.perkIcon}>
                      <Icon name={p.icon} size={16} color="#1A1400" />
                    </View>
                    <Txt size={14} weight="semibold" style={{ flex: 1 }}>
                      {p.text}
                    </Txt>
                  </View>
                ))}
              </Animated.View>
            )}
          </View>
        ) : (
          <Animated.View entering={FadeIn} style={styles.center}>
            <View style={styles.medalQuiet}>
              <Icon name="clock" size={40} color={colors.yellow} />
            </View>
            <Txt size={24} weight="display" style={styles.title}>
              Payment received
            </Txt>
            <Txt color={colors.muted} style={styles.note}>
              {premium
                ? 'Premium is on its way and will switch on in a few minutes. You don’t need to buy again.'
                : 'Your coins are on their way and will show in your wallet in a few minutes. You don’t need to buy again.'}
            </Txt>
          </Animated.View>
        )}
      </View>
      <View style={styles.actions}>
        {stage === 'done' ? (
          premium ? (
            <Button label="Start exploring" block onPress={() => router.replace('/')} />
          ) : (
            <>
              <Button label="Send gifts in a live" icon="gift" block onPress={() => router.replace('/')} />
              <Button label="Back to wallet" variant="ghost" block onPress={done} />
            </>
          )
        ) : stage === 'slow' ? (
          <>
            <Button label="OK" block onPress={done} />
            <Button label="Chat with support" variant="ghost" block onPress={() => setHelp(true)} />
          </>
        ) : null}
        <SupportTopicSheet open={help} onClose={() => setHelp(false)} />
      </View>
    </SafeAreaView>
  );
}

/** The coin (or crown) popping in with a ring of sparks. */
function Burst({ premium }: { premium: boolean }) {
  const styles = useStyles();
  const spin = useSharedValue(0);
  const pulse = useSharedValue(1);
  useEffect(() => {
    spin.value = withSequence(withTiming(360, { duration: 700, easing: Easing.out(Easing.cubic) }), withDelay(200, withTiming(360)));
    pulse.value = withDelay(800, withRepeat(withSequence(withTiming(1.06, { duration: 900 }), withTiming(1, { duration: 900 })), -1));
  }, [spin, pulse]);
  const medal = useAnimatedStyle(() => ({ transform: [{ rotateY: `${spin.value}deg` }, { scale: pulse.value }] }));
  return (
    <View style={styles.burst}>
      {Array.from({ length: 10 }, (_, i) => (
        <Spark key={i} angle={(i / 10) * Math.PI * 2} delay={i * 25} />
      ))}
      <Animated.View entering={ZoomIn.springify().damping(9)} style={[styles.medal, medal]}>
        {premium ? <Icon name="crown" size={56} color="#1A1400" /> : <Coin size={84} />}
      </Animated.View>
    </View>
  );
}

function Spark({ angle, delay }: { angle: number; delay: number }) {
  const styles = useStyles();
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(150 + delay, withSpring(1, { damping: 12 }));
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - Math.max(0, t.value - 0.7) * 2,
    transform: [{ translateX: Math.cos(angle) * 90 * t.value }, { translateY: Math.sin(angle) * 90 * t.value }, { scale: 0.4 + t.value * 0.6 }],
  }));
  return <Animated.View style={[styles.spark, style]} />;
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 420 },
    body: { flex: 1, justifyContent: 'center', paddingHorizontal: gutter },
    center: { alignItems: 'center', gap: 10 },
    title: { textAlign: 'center', letterSpacing: -0.5 },
    note: { textAlign: 'center', lineHeight: 21, maxWidth: 320 },
    medalQuiet: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, marginBottom: 6 },
    burst: { width: 220, height: 200, alignItems: 'center', justifyContent: 'center' },
    medal: { width: 128, height: 128, borderRadius: 64, alignItems: 'center', justifyContent: 'center', backgroundColor: GOLD, shadowColor: GOLD, shadowOpacity: 0.6, shadowRadius: 24, shadowOffset: { width: 0, height: 0 } },
    spark: { position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: colors.yellow },
    perks: { alignSelf: 'stretch', gap: 10, marginTop: 18, padding: 14, borderRadius: radius.lg, backgroundColor: colors.surface },
    perk: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    perkIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: GOLD },
    actions: { gap: 10, padding: gutter, paddingBottom: 12 },
  }),
);
