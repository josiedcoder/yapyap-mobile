import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Animated, BackHandler, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Icon } from '@/components/icon';
import { PersonCard } from '@/components/person-card';
import { Avatar, Button, Coin, PersonAvatar, Sheet, Txt } from '@/components/ui';
import type { Person } from '@/data/sample';
import { api } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { useRematchAsker, type MatchGame } from '@/lib/match';
import { playSound } from '@/lib/sound';
import { palettes } from '@/theme';

/** Game screens always sit inside AlwaysDark, so they use the dark palette directly. */
const palette = palettes.dark;

/** Close button, title and a line under it. Same on every game. */
export function GameTop({ title, subtitle, right, onClose, confirm = true }: { title: string; subtitle?: string; right?: ReactNode; onClose?: () => void; confirm?: boolean }) {
  // Games close only from the ×, and only after you say so (the swipe is off for game screens).
  const close = () => {
    if (onClose) return onClose();
    if (!confirm) return router.back();
    Alert.alert('Leave this game?', 'Your game so far won’t be saved.', [
      { text: 'Keep playing', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => router.back() },
    ]);
  };
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  // Android's back button asks the same way.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);
  return (
    <View style={styles.top}>
      <Pressable accessibilityRole="button" accessibilityLabel="Leave game" onPress={close} hitSlop={8} style={styles.round}>
        <Icon name="x" color={palette.white} />
      </Pressable>
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Txt weight="display" size={17} color={palette.white}>
          {title}
        </Txt>
        {subtitle && (
          <Txt size={11} color="rgba(255,255,255,0.65)">
            {subtitle}
          </Txt>
        )}
      </View>
      <View style={styles.side}>{right}</View>
    </View>
  );
}

/**
 * Playing the computer and not live: take the game live, where people watch and can ask to
 * play you. Hidden while you're already live.
 */
export function GoLiveButton({ game, computers }: { game: MatchGame; computers: number }) {
  const { me, requireAuth } = useSession();
  const myLive = useQuery({
    queryKey: ['my-live', me?.id],
    enabled: !!me,
    queryFn: () => api<{ liveId: string | null }>(`/users/${me!.id}`).then((p) => p.liveId),
    staleTime: 30_000,
  });
  if (me && (myLive.isPending || myLive.data)) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go live with this game"
      onPress={() => {
        if (!requireAuth('go live')) return;
        haptics.press();
        router.push({ pathname: '/go-live', params: { game, computers: String(computers) } });
      }}
      hitSlop={6}
      style={styles.goLive}>
      <View style={styles.goLiveDot} />
      <Txt size={13} weight="bold" color="#fff">
        Go live
      </Txt>
    </Pressable>
  );
}

/** A small "CPU" tag so computer players are never mistaken for people. */
export function CpuTag() {
  return (
    <View style={styles.cpu}>
      <Txt size={9} weight="bold" color="rgba(255,255,255,0.8)">
        CPU
      </Txt>
    </View>
  );
}

export function PlayerChip({ person, you, cpu, active, children }: { person: Person; you?: boolean; cpu?: boolean; active?: boolean; children?: ReactNode }) {
  // A real opponent opens their card; computer players and you don't.
  const [card, setCard] = useState(false);
  const tappable = !you && !cpu;
  return (
    <Pressable disabled={!tappable} onPress={() => setCard(true)} accessibilityRole={tappable ? 'button' : undefined} style={[styles.chip, active && styles.chipOn]}>
      {person.avatar ? <PersonAvatar person={person} size={28} ring="transparent" /> : <Avatar initial={person.initial} size={28} ring="transparent" />}
      <View style={{ flexShrink: 1 }}>
        <View style={styles.row}>
          <Txt size={12} weight="bold" color={palette.white} numberOfLines={1}>
            {you ? 'You' : person.name}
          </Txt>
          {cpu && <CpuTag />}
        </View>
        {children}
      </View>
      {tappable && <PersonCard person={card ? person : null} onClose={() => setCard(false)} />}
    </Pressable>
  );
}

/** On the result sheet when the other player already asked to play again: one tap and it starts. */
export function RematchAsk() {
  const asker = useRematchAsker();
  if (!asker) return null;
  return (
    <View style={styles.rematch}>
      <PersonAvatar person={asker} size={30} ring="transparent" />
      <Txt weight="bold" color={palette.white} style={{ flex: 1 }} numberOfLines={2}>
        {`${asker.name} wants a rematch`}
      </Txt>
      <Icon name="swords" size={18} color={palette.yellow} />
    </View>
  );
}

/** End of game: who won, any coins, play again or leave. */
export function ResultSheet({
  open,
  title,
  note,
  coins,
  onAgain,
  againLabel = 'Play again',
  standings,
  outcome,
}: {
  open: boolean;
  title: string;
  /** How it went for you: a fanfare and confetti for a win, a softer sting for a loss. */
  outcome?: 'win' | 'lose' | 'draw';
  note?: string;
  coins?: number;
  onAgain: () => void;
  againLabel?: string;
  standings?: { person: Person; label: string; you?: boolean }[];
}) {
  return (
    <Sheet open={open} onClose={() => router.back()}>
      <View style={{ alignItems: 'center', gap: 6, paddingVertical: 10 }}>
        <OutcomeMoment open={open} outcome={outcome} />
        <Txt size={26} weight="display">
          {title}
        </Txt>
        {!!coins && (
          <View style={styles.row}>
            <Coin size={18} />
            <Txt weight="bold">+{coins} coins</Txt>
          </View>
        )}
        {note && (
          <Txt size={13} color={palette.muted} style={{ textAlign: 'center' }}>
            {note}
          </Txt>
        )}
      </View>
      {standings && (
        <View style={styles.standings}>
          {standings.map((s, i) => (
            <View key={s.person.id} style={[styles.standing, i < standings.length - 1 && styles.line]}>
              <Txt weight="display" color={palette.muted} style={{ width: 20 }}>
                {i + 1}
              </Txt>
              {s.person.avatar ? <PersonAvatar person={s.person} size={30} ring="transparent" /> : <Avatar initial={s.person.initial} size={30} ring="transparent" />}
              <Txt weight="bold" style={{ flex: 1 }}>
                {s.you ? 'You' : s.person.name}
              </Txt>
              <Txt weight="semibold" color={palette.muted}>
                {s.label}
              </Txt>
            </View>
          ))}
        </View>
      )}
      <View style={{ gap: 8 }}>
        <RematchAsk />
        <Button label={againLabel} size="lg" block onPress={onAgain} />
        <Button label="Back to games" variant="ghost" block onPress={() => router.back()} />
      </View>
    </Sheet>
  );
}

/**
 * The top of a result sheet: a gold cup with turning rays and falling paper for a win,
 * a silver one for a draw, a quiet one for a loss, each with its sound.
 */
export function OutcomeMoment({ open, outcome, cup = true }: { open: boolean; outcome?: 'win' | 'lose' | 'draw'; cup?: boolean }) {
  const [pop] = useState(() => new Animated.Value(0));
  const [fall] = useState(() => new Animated.Value(0));
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!open || !outcome) return;
    if (outcome === 'win') playSound('g-win', 0.8);
    else if (outcome === 'lose') playSound('g-lose', 0.6);
    else playSound('g-turn', 0.6);
    pop.setValue(0);
    fall.setValue(0);
    turn.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 110, delay: 120, useNativeDriver: true }).start();
    Animated.timing(fall, { toValue: 1, duration: 2800, easing: Easing.linear, useNativeDriver: true }).start();
    const spin = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true }));
    spin.start();
    return () => spin.stop();
  }, [open, outcome, pop, fall, turn]);
  if (!outcome) return null;
  const metal = outcome === 'win' ? ['#FFF3B0', '#F6D446', '#C8961E'] : outcome === 'draw' ? ['#FFFFFF', '#C9CED6', '#8A929E'] : ['#8A8F98', '#5B6069', '#3A3E45'];
  return (
    <>
      {outcome === 'win' && (
        <View pointerEvents="none" style={{ position: 'absolute', left: -20, right: -20, top: -24, height: 380 }}>
          <Confetti width={400} height={380} progress={fall} seed={7} />
        </View>
      )}
      {cup && (
      <Animated.View style={{ width: 120, height: 96, alignItems: 'center', justifyContent: 'center', opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }}>
        {outcome !== 'lose' && (
          <Animated.View style={{ position: 'absolute', transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
            <Svg width={150} height={150} viewBox="-75 -75 150 150">
              <Defs>
                <RadialGradient id="rays" cx="0" cy="0" r="75" gradientUnits="userSpaceOnUse">
                  <Stop offset="0.2" stopColor={metal[1]} stopOpacity="0.55" />
                  <Stop offset="1" stopColor={metal[1]} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              {Array.from({ length: 12 }, (_, i) => {
                const a = (i / 12) * Math.PI * 2;
                const b = a + 0.13;
                return <Polygon key={i} points={`0,0 ${Math.cos(a) * 75},${Math.sin(a) * 75} ${Math.cos(b) * 75},${Math.sin(b) * 75}`} fill="url(#rays)" />;
              })}
            </Svg>
          </Animated.View>
        )}
        <Svg width={70} height={80} viewBox="0 0 70 80">
          <Defs>
            <LinearGradient id="cup" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={metal[2]} />
              <Stop offset="0.35" stopColor={metal[0]} />
              <Stop offset="0.6" stopColor={metal[1]} />
              <Stop offset="1" stopColor={metal[2]} />
            </LinearGradient>
          </Defs>
          <Path d="M14 10 C2 10 2 30 18 34" stroke={metal[2]} strokeWidth={4} fill="none" />
          <Path d="M56 10 C68 10 68 30 52 34" stroke={metal[2]} strokeWidth={4} fill="none" />
          <Path d="M12 4 H58 V18 C58 36 46 46 35 46 C24 46 12 36 12 18 Z" fill="url(#cup)" />
          <Path d="M20 9 C20 26 26 36 32 40" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" fill="none" />
          <Path d="M30 46 H40 V58 H30 Z" fill="url(#cup)" />
          <Path d="M20 58 H50 L54 70 H16 Z" fill="url(#cup)" />
          <Path d="M14 70 H56 V76 H14 Z" fill={metal[2]} />
          {outcome === 'win' && <Path d="M35 13 L37.6 19.6 L44.6 20 L39.2 24.4 L41 31.2 L35 27.4 L29 31.2 L30.8 24.4 L25.4 20 L32.4 19.6 Z" fill="#FFFFFF" fillOpacity={0.9} />}
        </Svg>
      </Animated.View>
      )}
    </>
  );
}

const CONFETTI_COLOURS = ['#F6D446', '#FFFFFF', '#E5243F', '#2FA35B', '#3B82F6'];

/** Paper falling, for wins and big moments. `progress` runs 0 to 1 over the fall. */
export function Confetti({ width, height, progress, seed, count = 42 }: { width: number; height: number; progress: Animated.Value; seed: number; count?: number }) {
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => {
      const r = (n: number) => (((Math.sin(seed + i * 12.9898 + n * 78.233) * 43758.5453) % 1) + 1) % 1;
      return { x: r(1) * width, drift: (r(2) - 0.5) * 80, speed: 0.7 + r(3) * 0.6, spin: (r(4) - 0.5) * 1400, colour: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length], w: 5 + r(5) * 5, delay: r(6) * 0.25 };
    }),
  );
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: p.x,
            top: -20,
            width: p.w,
            height: p.w * 1.6,
            backgroundColor: p.colour,
            borderRadius: 1.5,
            opacity: progress.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: progress.interpolate({ inputRange: [0, p.delay, 1], outputRange: [0, 0, (height + 40) * p.speed] }) },
              { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
              { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

/** A chime when it becomes your turn (not on the first look). For games against people. */
export function useTurnChime(myTurn: boolean, on = true) {
  const was = useRef(myTurn);
  useEffect(() => {
    if (myTurn && !was.current && on) playSound('g-turn', 0.6);
    was.current = myTurn;
  }, [myTurn, on]);
}

const pips: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

/** A six-sided die; the border takes the colour of whoever's turn it is. */
export function Die({ value, color, glow, tumbling }: { value: number; color: string; glow?: boolean; tumbling?: boolean }) {
  const size = 58;
  // While rolling, each face lands at its own slight angle, so the die looks thrown.
  const tilt = tumbling ? ((value * 47) % 34) - 17 : 0;
  const off = color === '#888';
  return (
    <View style={[styles.die, glow && { shadowColor: color, shadowOpacity: 0.9, shadowRadius: 12 }, { transform: [{ rotate: `${tilt}deg` }, { scale: tumbling ? 0.94 : 1 }] }]}>
      <Svg width={size} height={size} viewBox="0 0 58 58">
        <Defs>
          <LinearGradient id="die-face" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.6" stopColor="#F2EEE6" />
            <Stop offset="1" stopColor="#CFC8BB" />
          </LinearGradient>
          <RadialGradient id="die-pip" cx="62%" cy="62%" r="60%">
            <Stop offset="0" stopColor={off ? '#555' : '#3A3A3A'} />
            <Stop offset="1" stopColor={off ? '#222' : '#050505'} />
          </RadialGradient>
        </Defs>
        <Rect x={1.5} y={1.5} width={55} height={55} rx={13} fill="url(#die-face)" stroke={glow ? '#FFFFFF' : color} strokeWidth={3} />
        <Rect x={6} y={5} width={40} height={10} rx={5} fill="#FFFFFF" fillOpacity={0.6} />
        {pips[value].map(([x, y], i) => (
          <Circle key={i} cx={11 + x * 15} cy={11 + y * 15} r={5.2} fill="url(#die-pip)" />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  rematch: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1.5, borderColor: palette.yellow, backgroundColor: 'rgba(255,210,31,0.08)' },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 4, height: 52 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.25)' },
  side: { minWidth: 40, alignItems: 'flex-end' },
  goLive: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: '#E5243F' },
  goLiveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' },
  cpu: { paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 6, paddingRight: 10, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.25)', borderWidth: 1, borderColor: 'transparent' },
  chipOn: { borderColor: 'rgba(255,255,255,0.6)', backgroundColor: 'rgba(255,255,255,0.1)' },
  standings: { marginBottom: 12, borderRadius: 14, backgroundColor: palette.surface2, paddingHorizontal: 12 },
  standing: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.line },
  die: { borderRadius: 14, shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
});
