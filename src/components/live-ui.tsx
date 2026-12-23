import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInLeft, FadeOutLeft, useAnimatedProps, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { Icon } from '@/components/icon';
import { BonusCoin } from '@/components/level-badge';
import { Coin, PersonAvatar, PremiumBadge, SampleTag, Star, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSocketEvent } from '@/lib/realtime';
import { BIG_GIFTS, compact, giftEmoji, GIFTS, type Gift, type Gifter, type Live, type LiveGoal, type Person } from '@/lib/types';

// The pieces of the live screen that viewers and hosts share, laid out the way TikTok does:
// the host chip and top gifters along the top, gift banners with combo counts on the left,
// hearts floating up on the right, and the gift panel.

export const GLASS = 'rgba(0,0,0,0.38)';
const YELLOW = '#FFD21F';
const RANK_COLORS = ['#FFD21F', '#D6DBE3', '#E2A06A'];

/** A gift's picture. One place to swap in the real gift art. */
export function GiftIcon({ id, size = 32 }: { id: string; size?: number }) {
  return (
    <Txt size={size} style={{ lineHeight: size * 1.2 }}>
      {giftEmoji[id] ?? '🎁'}
    </Txt>
  );
}

/* ---------- top bar ---------- */

/** The host's photo, name and Gold, with Follow for viewers. */
export function HostChip({ live, stars, following, onFollow, onPress, sub }: { live: Live; stars: number; following?: boolean; onFollow?: () => void; onPress?: () => void; sub?: ReactNode }) {
  return (
    <View style={styles.hostChip}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${live.host.name}'s profile`} onPress={onPress} disabled={!onPress} style={styles.hostWho}>
        <PersonAvatar person={live.host} size={34} ring="transparent" />
        <View style={{ flexShrink: 1, paddingRight: 2 }}>
          <Txt size={13} weight="bold" color="#fff" numberOfLines={1}>
            {live.host.name}
          </Txt>
          {sub ?? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              {live.demo && <SampleTag size={9} />}
              <Star size={11} />
              <Txt size={11} weight="semibold" color="rgba(255,255,255,0.75)">
                {compact(stars)}
              </Txt>
            </View>
          )}
        </View>
      </Pressable>
      {onFollow && !following && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Follow ${live.host.name}`} onPress={onFollow} style={styles.follow}>
          <Icon name="plus" size={12} color="#121212" strokeWidth={2.8} />
          <Txt size={12.5} weight="extrabold" color="#121212">
            Follow
          </Txt>
        </Pressable>
      )}
    </View>
  );
}

/** The top three gifters, ranked gold, silver and bronze. */
export function TopGifters({ gifters, onPress }: { gifters: Gifter[]; onPress: () => void }) {
  if (!gifters.length) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Top gifters" onPress={onPress} style={{ flexDirection: 'row' }}>
      {gifters.slice(0, 3).map((g, i) => (
        <View key={g.person.id} style={{ marginLeft: i ? -7 : 0, zIndex: 3 - i }}>
          <PersonAvatar person={g.person} size={28} ring={RANK_COLORS[i]} />
          <View style={[styles.rankNum, { backgroundColor: RANK_COLORS[i] }]}>
            <Txt size={8.5} weight="extrabold" color="#111">
              {i + 1}
            </Txt>
          </View>
        </View>
      ))}
    </Pressable>
  );
}

export function CountPill({ icon = 'eye', value, onPress, label }: { icon?: 'eye' | 'heart'; value: string; onPress?: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={!onPress} style={styles.countPill}>
      <Icon name={icon} size={13} color="#fff" strokeWidth={2.2} />
      <Txt size={12} weight="bold" color="#fff">
        {value}
      </Txt>
    </Pressable>
  );
}

/** Under the top bar: the hourly rank (when the live has one) and the title. */
export function LiveChips({ rank, title, onRank }: { rank?: number | null; title: string; onRank?: () => void }) {
  return (
    <View style={styles.chips}>
      {!!rank && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Number ${rank} this hour`} onPress={onRank} style={styles.chip}>
          <Icon name="trophy" size={13} color={YELLOW} strokeWidth={2.2} />
          <Txt size={11.5} weight="semibold" color="#fff">
            #{rank} Hourly
          </Txt>
        </Pressable>
      )}
      <View style={[styles.chip, { flexShrink: 1 }]}>
        <Icon name="music" size={13} color="#fff" strokeWidth={2.2} />
        <Txt size={11.5} weight="semibold" color="#fff" numberOfLines={1} style={{ flexShrink: 1 }}>
          {title}
        </Txt>
      </View>
    </View>
  );
}

/** The host's goal and how close the live is to it. */
export function GoalBar({ goal, stars, onPress }: { goal: LiveGoal; stars: number; onPress?: () => void }) {
  const share = Math.min(1, stars / goal.target);
  const done = share >= 1;
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress} style={styles.goal}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Txt size={11} weight="semibold" color="#fff" numberOfLines={1} style={{ flexShrink: 1 }}>
          {done ? `Goal reached: ${goal.text} 🎉` : `Goal: ${goal.text}`}
        </Txt>
      </View>
      <View style={styles.goalTrack}>
        <View style={[styles.goalFill, { width: `${Math.round(share * 100)}%` }]} />
      </View>
      <Txt size={9.5} weight="semibold" color="rgba(255,255,255,0.7)">
        {compact(Math.min(stars, goal.target))} / {compact(goal.target)}
      </Txt>
    </Pressable>
  );
}

/* ---------- gift banners with combos ---------- */

export type GiftArrival = { from: Person | null; gift: Gift; to: { id: string; name: string }; count: number };
type Banner = GiftArrival & { id: string; bump: number };

/**
 * The small gifts as banners on the left, at most two at a time. The same person sending the
 * same gift again within a few seconds adds to its count instead of a new banner (a combo).
 */
export function useGiftBanners() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const push = useCallback((g: GiftArrival) => {
    const id = `${g.from?.id ?? '?'}:${g.gift.id}:${g.to.id}`;
    setBanners((list) => {
      const hit = list.find((b) => b.id === id);
      if (hit) return list.map((b) => (b.id === id ? { ...b, count: b.count + g.count, bump: b.bump + 1 } : b));
      return [...list.slice(-1), { ...g, id, bump: 0 }];
    });
    const old = timers.current.get(id);
    if (old) clearTimeout(old);
    timers.current.set(
      id,
      setTimeout(() => {
        timers.current.delete(id);
        setBanners((list) => list.filter((b) => b.id !== id));
      }, 3600),
    );
  }, []);
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);
  return { banners, push };
}

export function GiftBanners({ banners, hostId, style }: { banners: Banner[]; hostId: string; style?: object }) {
  return (
    <View pointerEvents="none" style={[{ gap: 8 }, style]}>
      {banners.map((b) => {
        const rich = b.gift.coins >= 25;
        return (
          <Animated.View key={b.id} entering={FadeInLeft.springify().damping(15)} exiting={FadeOutLeft.duration(220)} style={styles.banner}>
            <LinearGradient
              colors={rich ? ['rgba(255,170,0,0.92)', 'rgba(255,170,0,0.14)', 'rgba(255,170,0,0)'] : ['rgba(255,59,92,0.88)', 'rgba(255,59,92,0.14)', 'rgba(255,59,92,0)']}
              locations={[0, 0.78, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[StyleSheet.absoluteFill, { borderTopRightRadius: 22, borderBottomRightRadius: 22 }]}
            />
            {b.from ? <PersonAvatar person={b.from} size={36} ring="transparent" /> : <View style={{ width: 36 }} />}
            <View style={{ marginLeft: 7, width: 96 }}>
              <Txt size={12.5} weight="bold" color="#fff" numberOfLines={1}>
                {b.from?.name ?? 'Someone'}
              </Txt>
              <Txt size={11} color="rgba(255,255,255,0.88)" numberOfLines={1}>
                {b.to.id === hostId ? `sent ${b.gift.name}` : `${b.gift.name} to ${b.to.name}`}
              </Txt>
            </View>
            <View style={{ marginTop: -14 }}>
              <GiftIcon id={b.gift.id} size={40} />
            </View>
            <Animated.View key={b.bump} entering={ZoomIn.springify().damping(9)} style={{ marginLeft: 4 }}>
              <Txt size={28} weight="displayHeavy" color={YELLOW} style={styles.comboText}>
                <Txt size={17} weight="displayHeavy" color={YELLOW}>
                  x
                </Txt>
                {b.count}
              </Txt>
            </Animated.View>
          </Animated.View>
        );
      })}
    </View>
  );
}

/* ---------- hearts ---------- */

const HEARTS = ['❤️', '💛', '💜', '🧡', '💖', '💗'];
type HeartSpec = { key: number; emoji: string; drift: number; size: number; delay: number };
let heartKey = 0;

/** Hearts floating up the right side. Call `burst(n)` for n more. */
export function useHearts() {
  const [hearts, setHearts] = useState<HeartSpec[]>([]);
  const burst = useCallback((n: number) => {
    const made: HeartSpec[] = Array.from({ length: Math.min(n, 8) }, (_, i) => ({
      key: ++heartKey,
      emoji: HEARTS[Math.floor(Math.random() * HEARTS.length)]!,
      drift: (Math.random() - 0.5) * 60,
      size: 22 + Math.random() * 10,
      delay: i * 90,
    }));
    setHearts((h) => [...h.slice(-30), ...made]);
    const keys = new Set(made.map((m) => m.key));
    setTimeout(() => setHearts((h) => h.filter((x) => !keys.has(x.key))), 2400);
  }, []);
  return { hearts, burst };
}

export function HeartLayer({ hearts, bottom }: { hearts: HeartSpec[]; bottom: number }) {
  return (
    <View pointerEvents="none" style={[styles.hearts, { bottom }]}>
      {hearts.map((h) => (
        <FloatingHeart key={h.key} spec={h} />
      ))}
    </View>
  );
}

function FloatingHeart({ spec }: { spec: HeartSpec }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withTiming(1, { duration: 1900 + spec.delay, easing: Easing.out(Easing.quad) });
  }, [t, spec.delay]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.1 ? t.value * 10 : 1 - (t.value - 0.1) / 0.9,
    transform: [
      { translateY: -t.value * 300 },
      { translateX: Math.sin(t.value * 6) * 10 + spec.drift * t.value },
      { scale: t.value < 0.12 ? 0.4 + t.value * 5 : 1 },
    ],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', right: 10, bottom: 0 }, style]}>
      <Txt size={spec.size}>{spec.emoji}</Txt>
    </Animated.View>
  );
}

/**
 * Likes: a tap shows a heart straight away; taps go to the API in small batches, and other
 * people's hearts arrive over the socket. Signed-out viewers only see their own.
 */
export function useLikes(liveId: string, meId: string | undefined, burst: (n: number) => void) {
  const pending = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(() => {
    timer.current = null;
    const count = Math.min(30, pending.current);
    pending.current = 0;
    if (count) void api(`/lives/${liveId}/likes`, { method: 'POST', body: { count } }).catch(() => {});
  }, [liveId]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  useSocketEvent<{ liveId: string; from: string; count: number }>('live:likes', (e) => {
    if (e.liveId !== liveId || e.from === meId) return;
    burst(Math.min(e.count, 5));
  });
  return useCallback(() => {
    burst(1);
    haptics.select();
    if (!meId) return;
    pending.current += 1;
    timer.current ??= setTimeout(flush, 1200);
  }, [burst, flush, meId]);
}

/** Two taps in quick succession anywhere on the video send a heart. */
export function useDoubleTap(onDouble: () => void) {
  const last = useRef(0);
  return useCallback(() => {
    const now = Date.now();
    if (now - last.current < 320) {
      last.current = 0;
      onDouble();
    } else last.current = now;
  }, [onDouble]);
}

/* ---------- combo button ---------- */

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const COMBO_MS = 4000;
const RING = 2 * Math.PI * 39;

export type Combo = { gift: Gift; to: string; count: number; key: number };

/**
 * After sending a gift: tap to send it again. The ring counts down and starts over on each
 * tap; when it runs out the button goes.
 */
export function ComboButton({ combo, onPress, onDone, bottom }: { combo: Combo; onPress: () => void; onDone: () => void; bottom: number }) {
  const left = useSharedValue(1);
  const pop = useSharedValue(1);
  useEffect(() => {
    left.value = 1;
    left.value = withTiming(0, { duration: COMBO_MS, easing: Easing.linear });
    pop.value = withSequence(withTiming(1.12, { duration: 90 }), withSpring(1, { damping: 8 }));
    const t = setTimeout(onDone, COMBO_MS);
    return () => clearTimeout(t);
  }, [combo.key, left, pop, onDone]);
  const ring = useAnimatedProps(() => ({ strokeDashoffset: RING * (1 - left.value) }));
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Animated.View entering={ZoomIn.springify().damping(12)} style={[styles.combo, { bottom }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Send ${combo.gift.name} again`} onPress={onPress} style={StyleSheet.absoluteFill}>
        <Svg width={84} height={84} style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
          <Circle cx={42} cy={42} r={39} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={4} />
          <AnimatedCircle cx={42} cy={42} r={39} fill="none" stroke={YELLOW} strokeWidth={4} strokeLinecap="round" strokeDasharray={`${RING}`} animatedProps={ring} />
        </Svg>
        <Animated.View style={[styles.comboCore, scale]}>
          <View style={{ position: 'absolute', top: -18 }}>
            <GiftIcon id={combo.gift.id} size={24} />
          </View>
          <Txt size={20} weight="displayHeavy" color="#121212">
            x{combo.count}
          </Txt>
          <Txt size={9.5} weight="extrabold" color="#121212" style={{ letterSpacing: 0.3 }}>
            COMBO
          </Txt>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

/* ---------- seats ---------- */

/** On a seat: the Gold that person was gifted in this live. */
export function SeatPoints({ amount }: { amount: number }) {
  return (
    <View style={styles.seatPoints}>
      <Star size={12} />
      <Txt size={10.5} weight="extrabold" color="#fff">
        {compact(amount)}
      </Txt>
    </View>
  );
}

export function HostTag() {
  return (
    <View style={styles.hostTag}>
      <Txt size={9.5} weight="extrabold" color="#121212">
        HOST
      </Txt>
    </View>
  );
}

/** An open seat: viewers ask to join from it, the host invites someone. */
export function EmptySeat({ number, label, onPress }: { number: number; label: string; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={!onPress} style={styles.emptySeat}>
      <Txt size={10} color="rgba(255,255,255,0.5)" style={{ position: 'absolute', top: 6, left: 8 }}>
        {number}
      </Txt>
      <View style={styles.emptyPlus}>
        <Icon name="plus" size={16} color="#fff" strokeWidth={2.4} />
      </View>
      <Txt size={11.5} weight="semibold" color="rgba(255,255,255,0.6)">
        {label}
      </Txt>
    </Pressable>
  );
}

/* ---------- gift panel ---------- */

const PER_PAGE = 8;
type GiftTab = 'Gifts' | 'Premium';

/**
 * Sending a gift, TikTok-style: pick who it's for, swipe through pages of gifts, tap one to
 * pick it and tap Send on it. Big gifts are tagged FX (they play full screen).
 */
export function GiftPanel({
  open,
  coins,
  bonus = 0,
  host,
  stage,
  opponent,
  preset,
  premium,
  onClose,
  onSend,
  onTopUp,
  onPremium,
}: {
  open: boolean;
  coins: number;
  /** Bonus coins from daily rewards: spent first. */
  bonus?: number;
  host: Person;
  stage: Person[];
  /** The other host in a PK battle. */
  opponent?: Person | null;
  /** Who's picked when the panel opens. */
  preset?: string;
  /** The viewer has Premium (Premium gifts are theirs to send). */
  premium: boolean;
  onClose: () => void;
  onSend: (gift: Gift, to: string) => Promise<boolean>;
  onTopUp: () => void;
  onPremium: (gift: Gift) => void;
}) {
  const win = useWindowDimensions();
  const [tab, setTab] = useState<GiftTab>('Gifts');
  const [chosen, setChosen] = useState<string>('rose');
  const [to, setTo] = useState(host.id);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setTo(preset ?? host.id);
  }
  const recipients = [host, ...stage.filter((p) => p.id !== host.id), ...(opponent ? [opponent] : [])];
  const list = GIFTS.filter((g) => (tab === 'Premium' ? g.premium : !g.premium));
  const pages = Array.from({ length: Math.ceil(list.length / PER_PAGE) }, (_, i) => list.slice(i * PER_PAGE, (i + 1) * PER_PAGE));
  const pageW = win.width - 28;
  const tileW = pageW / 4;

  const send = async (gift: Gift) => {
    if (gift.premium && !premium) return onPremium(gift);
    setBusy(true);
    await onSend(gift, to);
    setBusy(false);
  };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close gifts" />
      <SafeAreaView edges={['bottom']} style={styles.panel}>
        {recipients.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sendTo}>
            <Txt size={12} weight="semibold" color="rgba(255,255,255,0.6)" style={{ marginRight: 2 }}>
              Send to
            </Txt>
            {recipients.map((p) => {
              const on = p.id === to;
              const isHost = p.id === host.id;
              return (
                <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Send to ${p.name}`} accessibilityState={{ selected: on }} onPress={() => (haptics.select(), setTo(p.id))} style={styles.recipient}>
                  <PersonAvatar person={p} size={38} ring={on ? YELLOW : 'transparent'} />
                  {(isHost || p.id === opponent?.id) && (
                    <View style={[styles.recipientTag, p.id === opponent?.id && { backgroundColor: '#2F7BFF' }]}>
                      <Txt size={8} weight="extrabold" color={isHost ? '#111' : '#fff'}>
                        {isHost ? 'HOST' : 'PK'}
                      </Txt>
                    </View>
                  )}
                  <Txt size={10} weight="semibold" color={on ? '#fff' : 'rgba(255,255,255,0.6)'} numberOfLines={1}>
                    {p.name.split(' ')[0]}
                  </Txt>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
        <View style={styles.tabs}>
          {(['Gifts', 'Premium'] as const).map((t) => (
            <Pressable key={t} accessibilityRole="tab" accessibilityState={{ selected: tab === t }} onPress={() => (haptics.select(), setTab(t), setPage(0))} style={{ paddingVertical: 4 }}>
              <Txt size={14} weight="bold" color={tab === t ? '#fff' : 'rgba(255,255,255,0.5)'}>
                {t}
              </Txt>
              {tab === t && <View style={styles.tabLine} />}
            </Pressable>
          ))}
        </View>
        <ScrollView
          key={tab}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / pageW))}
          style={{ width: pageW }}>
          {pages.map((items, i) => (
            <View key={i} style={{ width: pageW, flexDirection: 'row', flexWrap: 'wrap' }}>
              {items.map((g) => {
                const on = g.id === chosen;
                return (
                  <Pressable
                    key={g.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${g.name}, ${g.coins} coins`}
                    accessibilityState={{ selected: on }}
                    disabled={busy}
                    onPress={() => {
                      haptics.select();
                      // Tapping the picked gift again (its Send bar) sends it.
                      if (on) return void send(g);
                      setChosen(g.id);
                    }}
                    style={[styles.giftTile, { width: tileW }, on && styles.giftOn]}>
                    {BIG_GIFTS.has(g.id) && (
                      <View style={styles.fx}>
                        <Txt size={8.5} weight="extrabold" color="#fff">
                          FX
                        </Txt>
                      </View>
                    )}
                    {g.premium && (
                      <View style={{ position: 'absolute', top: 6, left: 6 }}>
                        <PremiumBadge size={12} />
                      </View>
                    )}
                    <GiftIcon id={g.id} size={on ? 34 : 36} />
                    <Txt size={11.5} weight="semibold" color="#fff" numberOfLines={1}>
                      {g.name}
                    </Txt>
                    {on ? (
                      <View style={styles.sendBar}>
                        <Txt size={13} weight="extrabold" color="#121212">
                          {busy ? '…' : 'Send'}
                        </Txt>
                      </View>
                    ) : (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Coin size={12} />
                        <Txt size={11} weight="semibold" color="rgba(255,255,255,0.6)">
                          {g.coins.toLocaleString()}
                        </Txt>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </ScrollView>
        <View style={styles.dots}>
          {pages.length > 1 && pages.map((_, i) => <View key={i} style={[styles.dot, i === page && styles.dotOn]} />)}
        </View>
        <View style={styles.panelFoot}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Coin size={16} />
            <Txt size={14} weight="bold" color="#fff">
              {coins.toLocaleString()}
            </Txt>
            {bonus > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 8 }} accessibilityLabel={`${bonus} bonus coins`}>
                <BonusCoin size={16} />
                <Txt size={13} weight="semibold" color="#fff">
                  {bonus.toLocaleString()}
                </Txt>
              </View>
            )}
          </View>
          <Pressable accessibilityRole="button" onPress={onTopUp} style={styles.topUp}>
            <Txt size={13} weight="bold" color="#fff">
              Top up
            </Txt>
            <Icon name="chevron" size={13} color="#fff" strokeWidth={2.4} />
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  hostChip: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 3, borderRadius: 99, backgroundColor: GLASS, flexShrink: 1 },
  hostWho: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  follow: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: YELLOW },
  rankNum: { position: 'absolute', bottom: -4, alignSelf: 'center', paddingHorizontal: 4, borderRadius: 6, minWidth: 13, alignItems: 'center' },
  countPill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: 9, borderRadius: 14, backgroundColor: GLASS },
  chips: { flexDirection: 'row', gap: 6, paddingHorizontal: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, paddingHorizontal: 9, borderRadius: 12, backgroundColor: GLASS },
  goal: { alignSelf: 'flex-start', width: 180, marginLeft: 10, marginTop: 6, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 10, backgroundColor: GLASS, gap: 4 },
  goalTrack: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  goalFill: { height: '100%', borderRadius: 3, backgroundColor: YELLOW },
  banner: { flexDirection: 'row', alignItems: 'center', height: 44, paddingLeft: 4, width: 250 },
  comboText: { fontStyle: 'italic', textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } },
  hearts: { position: 'absolute', right: 8, width: 70, height: 320 },
  combo: { position: 'absolute', right: 12, width: 84, height: 84, zIndex: 20 },
  comboCore: { position: 'absolute', top: 7, left: 7, width: 70, height: 70, borderRadius: 35, backgroundColor: YELLOW, alignItems: 'center', justifyContent: 'center' },
  seatPoints: { position: 'absolute', top: 5, left: 5, flexDirection: 'row', alignItems: 'center', gap: 3, height: 20, paddingLeft: 3, paddingRight: 7, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.45)' },
  hostTag: { position: 'absolute', top: 5, right: 5, height: 17, paddingHorizontal: 6, borderRadius: 5, backgroundColor: YELLOW, justifyContent: 'center' },
  emptySeat: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.16)', borderRadius: 10 },
  emptyPlus: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  panel: { backgroundColor: '#141417', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 14, paddingTop: 12 },
  sendTo: { alignItems: 'center', gap: 10, paddingBottom: 10, paddingHorizontal: 2 },
  recipient: { alignItems: 'center', width: 48, gap: 3 },
  recipientTag: { position: 'absolute', top: 28, paddingHorizontal: 4, borderRadius: 5, backgroundColor: YELLOW },
  tabs: { flexDirection: 'row', gap: 18, paddingHorizontal: 4, paddingTop: 6, paddingBottom: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.12)' },
  tabLine: { height: 3, borderRadius: 2, backgroundColor: YELLOW, marginTop: 4 },
  giftTile: { height: 104, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 12, borderWidth: 1.5, borderColor: 'transparent', overflow: 'hidden' },
  giftOn: { borderColor: YELLOW, backgroundColor: 'rgba(255,210,31,0.07)', justifyContent: 'flex-start', paddingTop: 8 },
  sendBar: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 28, backgroundColor: YELLOW, alignItems: 'center', justifyContent: 'center' },
  fx: { position: 'absolute', top: 5, right: 6, paddingHorizontal: 4, borderRadius: 4, backgroundColor: 'rgba(255,59,92,0.9)' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5, height: 26, alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)' },
  dotOn: { width: 16, backgroundColor: '#fff' },
  panelFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10 },
  topUp: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: '#222228' },
});
