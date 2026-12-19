import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { BONUS_COLOR, BonusCoin, LevelBadge, tierOf } from '@/components/level-badge';
import { PullRefresh } from '@/components/pull-refresh';
import { ListSkeleton } from '@/components/skeleton';
import { Button, Empty, GOLD, Header, Txt } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useClaim, useRewards } from '@/lib/rewards';
import { useSession } from '@/lib/session';
import { playSound } from '@/lib/sound';
import { makeStyles, useColors } from '@/lib/theme';
import type { RewardTask, Rewards } from '@/lib/types';
import { gutter, radius } from '@/theme';

// Daily rewards: the 7-day check-in, daily tasks for everyone and for creators, and the level.
// Rewards are bonus coins (for gifts) and XP.

const TASKS: Record<RewardTask['id'], { title: string; icon: IconName; to: Href }> = {
  watch: { title: 'Watch lives for 10 minutes', icon: 'eye', to: '/' },
  chat: { title: 'Say hi in a live’s chat', icon: 'chat', to: '/' },
  follow: { title: 'Follow someone new', icon: 'heart', to: '/discover' },
  game: { title: 'Play a game', icon: 'dice', to: '/games' },
  gift: { title: 'Send a gift', icon: 'gift', to: '/' },
  live30: { title: 'Go live for 30 minutes', icon: 'video', to: '/go-live' },
  pk: { title: 'Do a PK battle', icon: 'swords', to: '/go-live' },
  viewers20: { title: 'Reach 20 viewers in a live', icon: 'users', to: '/go-live' },
};

function progressText(t: RewardTask) {
  if (t.id === 'watch' || t.id === 'live30') return `${Math.floor(t.progress / 60)}/${Math.round(t.goal / 60)} min`;
  if (t.id === 'viewers20') return `${t.progress}/${t.goal} viewers`;
  return `${t.progress}/${t.goal}`;
}

export default function RewardsScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { signedIn, requireAuth } = useSession();
  const rewards = useRewards();
  const { checkIn, claim } = useClaim();
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ key: number; text: string } | null>(null);

  const celebrate = (bonus: number, xp: number, big = false) => {
    haptics.success();
    playSound(big ? 'gift-crown' : 'live-vip', 0.6);
    setToast((t) => ({ key: (t?.key ?? 0) + 1, text: `+${bonus} bonus coins · +${xp} XP` }));
  };

  const run = async (id: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(id);
    try {
      await fn();
    } catch (e) {
      haptics.error();
      Alert.alert('Daily rewards', errorMessage(e));
      void rewards.refetch();
    } finally {
      setBusy(null);
    }
  };

  const doCheckIn = () =>
    run('check-in', async () => {
      const r = await checkIn();
      celebrate(r.reward ?? 0, r.xp, r.rewards.checkIn.today === 7);
    });

  const doClaim = (t: RewardTask) =>
    run(t.id, async () => {
      const r = await claim(t.id);
      celebrate(r.bonus ?? t.bonus, r.xp);
      if (r.spotlight) {
        setTimeout(() => Alert.alert('Spotlight on', `Every creator task done. Your lives show first on Live for the next ${r.rewards.spotlightHours} hours.`), 600);
      }
    });

  if (!signedIn) {
    return (
      <SafeAreaView style={styles.screen}>
        <Header title="Daily rewards" />
        <Empty icon="gift" title="Check in every day" note="Sign up to collect bonus coins and XP for what you do on YapLive." />
        <View style={{ paddingHorizontal: gutter }}>
          <Button label="Sign up" block onPress={() => requireAuth('collect daily rewards')} />
        </View>
      </SafeAreaView>
    );
  }

  const r = rewards.data;
  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Daily rewards" subtitle="New tasks every day at midnight" />
      {!r ? (
        rewards.isError ? (
          <Empty icon="info" title="Couldn’t load your rewards" note="Pull down to try again." />
        ) : (
          <ListSkeleton />
        )
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: gutter, gap: 16, paddingBottom: 40 }}
          refreshControl={<PullRefresh onRefresh={() => rewards.refetch()} />}>
          <LevelCard r={r} />
          <CheckInCard r={r} busy={busy === 'check-in'} onCheckIn={doCheckIn} />

          <View style={{ gap: 4 }}>
            <Txt size={18} weight="display">
              Daily tasks
            </Txt>
            <Txt size={12} color={colors.muted}>
              Finish a task, then collect its reward.
            </Txt>
          </View>
          <View style={styles.list}>
            {r.viewer.map((t, i) => (
              <TaskRow key={t.id} t={t} last={i === r.viewer.length - 1} busy={busy === t.id} onClaim={() => doClaim(t)} />
            ))}
          </View>

          <View style={{ gap: 4 }}>
            <Txt size={18} weight="display">
              Creator tasks
            </Txt>
            <Txt size={12} color={colors.muted}>
              {`Finish all three for a ${r.spotlightHours}-hour Spotlight: your lives show first on Live.`}
            </Txt>
          </View>
          {!!r.spotlightUntil && <SpotlightBanner until={r.spotlightUntil} />}
          <View style={styles.list}>
            {r.creator.map((t, i) => (
              <TaskRow key={t.id} t={t} last={i === r.creator.length - 1} busy={busy === t.id} onClaim={() => doClaim(t)} />
            ))}
          </View>

          <View style={styles.note}>
            <BonusCoin size={16} />
            <Txt size={12} color={colors.muted} style={{ flex: 1, lineHeight: 17 }}>
              Bonus coins are for gifts and get used before your coins. Gifts paid with them count for the host’s charm and rankings, but not for Gold they can cash out.
            </Txt>
          </View>
        </ScrollView>
      )}
      {toast && <Toast key={toast.key} text={toast.text} onDone={() => setToast(null)} />}
    </SafeAreaView>
  );
}

function LevelCard({ r }: { r: Rewards }) {
  const styles = useStyles();
  const colors = useColors();
  const { level, score, from, to } = r.level;
  const maxed = level >= 99;
  const progress = maxed ? 1 : Math.min(1, (score - from) / Math.max(1, to - from));
  const tint = tierOf(level).colors[0];
  return (
    <View style={[styles.card, { borderColor: `${tint}55` }]}>
      <LinearGradient colors={[`${tint}2E`, `${tint}05`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.levelTop}>
        <View style={{ flex: 1, gap: 6 }}>
          <LevelBadge level={level} size="md" />
          <Txt size={24} weight="display">{`Level ${level}`}</Txt>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/wallet')} style={styles.bonusBox}>
          <Txt size={11} color={colors.muted}>
            Bonus coins
          </Txt>
          <View style={styles.row}>
            <BonusCoin size={20} />
            <Txt size={20} weight="display">
              {r.bonusCoins.toLocaleString()}
            </Txt>
          </View>
        </Pressable>
      </View>
      <View style={styles.track}>
        <LinearGradient colors={tierOf(level).colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.max(4, progress * 100)}%` }]} />
      </View>
      <Txt size={12} color={colors.muted}>
        {maxed ? 'Top level reached' : `${(to - score).toLocaleString()} XP to Lv ${level + 1} · tasks and gifts both count`}
      </Txt>
    </View>
  );
}

function CheckInCard({ r, busy, onCheckIn }: { r: Rewards; busy: boolean; onCheckIn: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const c = r.checkIn;
  // Days of this week's cycle already collected: up to today when checked in, else before today.
  const collected = c.done ? c.today : c.today - 1;
  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={{ gap: 2, flex: 1 }}>
          <Txt size={18} weight="display">
            7-day check-in
          </Txt>
          <Txt size={12} color={c.streak ? '#FF8A3D' : colors.muted} weight={c.streak ? 'bold' : 'regular'}>
            {c.streak ? `🔥 ${c.streak}-day streak` : 'Check in each day to build a streak'}
          </Txt>
        </View>
        {r.premium ? (
          <View style={styles.premiumPill}>
            <Icon name="crown" size={12} color="#1A1400" />
            <Txt size={11} weight="bold" color="#1A1400">
              Double
            </Txt>
          </View>
        ) : null}
      </View>
      <View style={styles.days}>
        {c.rewards.map((amount, i) => {
          const day = i + 1;
          const done = day <= collected;
          const isToday = day === c.today;
          const last = day === 7;
          return (
            <View key={day} style={[styles.day, last && styles.day7, isToday && !c.done && styles.dayToday, done && styles.dayDone]}>
              <Txt size={10} weight="semibold" color={isToday && !c.done ? colors.onYellow : colors.muted}>
                {isToday ? 'Today' : `Day ${day}`}
              </Txt>
              {done ? <Icon name="check" size={18} color={BONUS_COLOR} /> : last ? <Icon name="gift" size={18} color={isToday ? colors.onYellow : GOLD} /> : <BonusCoin size={18} />}
              <Txt size={11} weight="bold" color={isToday && !c.done ? colors.onYellow : colors.text}>
                {`+${amount}`}
              </Txt>
            </View>
          );
        })}
      </View>
      {c.done ? (
        <Button label="Checked in · come back tomorrow" variant="ghost" block disabled onPress={() => {}} />
      ) : (
        <Button label={busy ? 'Checking in…' : `Check in · +${c.rewards[c.today - 1]} bonus coins`} block onPress={onCheckIn} disabled={busy} />
      )}
      {!r.premium && (
        <Pressable accessibilityRole="button" onPress={() => router.push('/premium')}>
          <Txt size={12} color={colors.muted} style={{ textAlign: 'center' }}>
            Premium members get double check-in rewards
          </Txt>
        </Pressable>
      )}
    </View>
  );
}

function TaskRow({ t, last, busy, onClaim }: { t: RewardTask; last: boolean; busy: boolean; onClaim: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const info = TASKS[t.id];
  const ready = !t.claimed && t.progress >= t.goal;
  const pct = Math.min(1, t.progress / t.goal);
  return (
    <View style={[styles.task, !last && styles.taskLine]}>
      <View style={[styles.taskIcon, ready && { backgroundColor: colors.yellow }]}>
        <Icon name={t.claimed ? 'check' : info.icon} size={18} color={ready ? colors.onYellow : t.claimed ? BONUS_COLOR : colors.text} />
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <Txt size={14} weight="semibold" numberOfLines={2} color={t.claimed ? colors.muted : colors.text}>
          {info.title}
        </Txt>
        <View style={styles.row}>
          <View style={styles.rewardChip}>
            <BonusCoin size={12} />
            <Txt size={11} weight="bold">{`+${t.bonus}`}</Txt>
          </View>
          <View style={styles.rewardChip}>
            <Icon name="bolt" size={11} color={GOLD} />
            <Txt size={11} weight="bold">{`+${t.xp} XP`}</Txt>
          </View>
          {!t.claimed && !ready && (
            <Txt size={11} color={colors.muted}>
              {progressText(t)}
            </Txt>
          )}
        </View>
        {!t.claimed && !ready && (
          <View style={styles.miniTrack}>
            <View style={[styles.miniFill, { width: `${Math.max(3, pct * 100)}%` }]} />
          </View>
        )}
      </View>
      {t.claimed ? (
        <Txt size={12} weight="semibold" color={colors.muted}>
          Collected
        </Txt>
      ) : ready ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Collect: ${info.title}`} onPress={onClaim} disabled={busy} style={({ pressed }) => [styles.collect, pressed && { opacity: 0.85 }]}>
          {busy ? (
            <ActivityIndicator size="small" color={colors.onYellow} />
          ) : (
            <Txt size={13} weight="bold" color={colors.onYellow}>
              Collect
            </Txt>
          )}
        </Pressable>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={`Go: ${info.title}`} onPress={() => router.push(info.to)} style={({ pressed }) => [styles.go, pressed && { backgroundColor: colors.surface2 }]}>
          <Txt size={13} weight="semibold">
            Go
          </Txt>
        </Pressable>
      )}
    </View>
  );
}

function SpotlightBanner({ until }: { until: string }) {
  const styles = useStyles();
  const [now] = useState(() => Date.now());
  const hours = Math.max(1, Math.round((new Date(until).getTime() - now) / 3_600_000));
  return (
    <View style={styles.spotlight}>
      <Icon name="sparkle" size={18} color="#1A1400" />
      <Txt size={13} weight="bold" color="#1A1400" style={{ flex: 1 }}>
        {`Spotlight on · your lives show first for ${hours} more ${hours === 1 ? 'hour' : 'hours'}`}
      </Txt>
    </View>
  );
}

/** "+3 bonus coins · +15 XP", rising and fading at the top. */
function Toast({ text, onDone }: { text: string; onDone: () => void }) {
  const styles = useStyles();
  const opacity = useSharedValue(0);
  const y = useSharedValue(16);
  const scale = useSharedValue(0.9);
  useEffect(() => {
    scale.value = withSpring(1, { damping: 12 });
    y.value = withSequence(withTiming(0, { duration: 260, easing: Easing.out(Easing.back(1.6)) }), withDelay(1500, withTiming(-12, { duration: 300 })));
    opacity.value = withSequence(withTiming(1, { duration: 200 }), withDelay(1560, withTiming(0, { duration: 300 }, (ok) => ok && runOnJS(onDone)())));
  }, [opacity, y, scale, onDone]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: y.value }, { scale: scale.value }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.toast, style]}>
      <BonusCoin size={18} />
      <Txt size={14} weight="bold" color="#06281A">
        {text}
      </Txt>
    </Animated.View>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    card: { gap: 12, padding: 16, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' },
    levelTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    bonusBox: { gap: 4, alignItems: 'flex-end' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    rowBetween: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
    fill: { height: 8, borderRadius: 4 },
    premiumPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 24, borderRadius: 12, backgroundColor: GOLD },
    days: { flexDirection: 'row', gap: 6 },
    day: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.surface2 },
    day7: { flex: 1.25, borderWidth: 1, borderColor: `${GOLD}66` },
    dayToday: { backgroundColor: colors.yellow },
    dayDone: { opacity: 0.75 },
    list: { borderRadius: radius.lg, backgroundColor: colors.surface, overflow: 'hidden' },
    task: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
    taskLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
    taskIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2 },
    rewardChip: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, height: 20, borderRadius: 10, backgroundColor: colors.surface2 },
    miniTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
    miniFill: { height: 4, borderRadius: 2, backgroundColor: colors.yellow },
    collect: { minWidth: 78, height: 34, paddingHorizontal: 14, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.yellow },
    go: { minWidth: 56, height: 34, paddingHorizontal: 14, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
    spotlight: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: GOLD },
    note: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface },
    toast: { position: 'absolute', top: 110, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, height: 42, borderRadius: 21, backgroundColor: BONUS_COLOR },
  }),
);
