import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';

import { GameTop, PlayerChip, ResultSheet } from '@/components/game-ui';
import { Button, Chips, Txt } from '@/components/ui';
import { bots, difficulties, type Difficulty } from '@/data/bots';
import { me } from '@/data/sample';
import { resultFor, useReportResult } from '@/lib/game-results';
import { haptics } from '@/lib/haptics';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';

/*
 * Penalty shootout against the computer. You shoot first: tap where in the goal to aim, then
 * stop the power bar in the green. Then you keep: tap where to dive before the ball's struck.
 * Five kicks each, then sudden death.
 */

const palette = palettes.dark;
const opponent = bots[2];
const ROUNDS = 5;
const KEEP_MS = 1600;
const FLIGHT_MS = 520;
/** How far a diving keeper reaches, in goal widths. */
const REACH = 0.19;
const SWEET: [number, number] = [0.5, 0.85];
/** How the computer plays at each level: how often its keeper reads your shot, and how often it misses the target. */
const LEVELS: Record<Difficulty, { read: number; miss: number; corners: number }> = {
  Easy: { read: 0.2, miss: 0.22, corners: 0.25 },
  Medium: { read: 0.38, miss: 0.12, corners: 0.5 },
  Hard: { read: 0.55, miss: 0.06, corners: 0.75 },
};

type Kicks = { me: boolean[]; cpu: boolean[] };
type Phase = 'aim' | 'power' | 'flying' | 'keep' | 'banner';
type Point = { u: number; v: number };

/** The winner once one side can't catch up, or null while it's still open. */
function decided({ me: a, cpu: b }: Kicks): 0 | 1 | null {
  const ga = a.filter(Boolean).length;
  const gb = b.filter(Boolean).length;
  if (a.length <= ROUNDS && b.length <= ROUNDS) {
    if (ga + (ROUNDS - a.length) < gb) return 1;
    if (gb + (ROUNDS - b.length) < ga) return 0;
    if (a.length < ROUNDS || b.length < ROUNDS) return null;
  }
  if (a.length === b.length && ga !== gb) return ga > gb ? 0 : 1;
  return null;
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const reached = (ball: Point, dive: Point, reach: number, aspect: number) => Math.hypot(ball.u - dive.u, (ball.v - dive.v) * aspect) < reach;
const onTarget = (p: Point) => p.u >= 0 && p.u <= 1 && p.v >= 0 && p.v <= 1;

export default function PenaltyScreen() {
  return (
    <AlwaysDark>
      <Shootout />
    </AlwaysDark>
  );
}

function Shootout() {
  const { width, height } = useWindowDimensions();
  const [level, setLevel] = useState<Difficulty>('Medium');
  const [kicks, setKicks] = useState<Kicks | null>(null);
  const [phase, setPhase] = useState<Phase>('aim');
  const [aim, setAim] = useState<Point | null>(null);
  const [banner, setBanner] = useState<{ text: string; good: boolean } | null>(null);
  const [diveAt, setDiveAt] = useState<Point | null>(null);

  const [ball] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [ballScale] = useState(() => new Animated.Value(1));
  const [keeper] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [keeperTurn] = useState(() => new Animated.Value(0));
  const [power] = useState(() => new Animated.Value(0));
  const [keepClock] = useState(() => new Animated.Value(0));
  const powerNow = useRef(0);
  const powerLoop = useRef<Animated.CompositeAnimation | null>(null);
  const dive = useRef<Point | null>(null);

  const winner = kicks ? decided(kicks) : null;
  const over = winner !== null && phase !== 'banner' && phase !== 'flying';
  useReportResult('penalty', resultFor(winner));

  // The scene: a goal near the top, the penalty spot near the bottom.
  const W = width;
  const H = clamp(height - 330, 320, 560);
  const GW = W - 40;
  const GH = GW * 0.42;
  const gx = 20;
  const gy = 36;
  const aspect = GH / GW;
  const spot = { x: W / 2, y: H - 64 };
  const BALL = 46;
  const KH = GH * 0.86;
  const KW = KH * 0.66;
  const toScreen = (p: Point) => ({ x: gx + p.u * GW, y: gy + p.v * GH });

  const myTurn = !!kicks && kicks.me.length === kicks.cpu.length;

  const reset = () => {
    ball.setValue({ x: 0, y: 0 });
    ballScale.setValue(1);
    keeper.setValue({ x: 0, y: 0 });
    keeperTurn.setValue(0);
    keepClock.setValue(0);
    dive.current = null;
    setDiveAt(null);
    setAim(null);
  };

  const start = () => {
    haptics.press();
    reset();
    setKicks({ me: [], cpu: [] });
    setBanner(null);
    setPhase('aim');
  };

  /** Ball to `to`, keeper to `diveTo`, then the verdict. */
  const fly = (to: Point, diveTo: Point, scored: boolean, text: string, mine: boolean) => {
    setPhase('flying');
    const end = toScreen(to);
    const k = toScreen(diveTo);
    Animated.parallel([
      Animated.timing(ball, { toValue: { x: end.x - spot.x, y: end.y - spot.y }, duration: FLIGHT_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(ballScale, { toValue: 0.5, duration: FLIGHT_MS, useNativeDriver: true }),
      Animated.timing(keeper, {
        toValue: { x: k.x - (gx + GW / 2), y: Math.min(0, k.y - (gy + GH - KH / 2)) },
        duration: FLIGHT_MS * 0.85,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(keeperTurn, { toValue: clamp((diveTo.u - 0.5) * 2.4, -1, 1), duration: FLIGHT_MS * 0.85, useNativeDriver: true }),
    ]).start(() => {
      if (scored === mine) haptics.success();
      else haptics.warning();
      setBanner({ text, good: scored === mine });
      setPhase('banner');
      setTimeout(() => {
        setKicks((ks) => (ks ? (mine ? { ...ks, me: [...ks.me, scored] } : { ...ks, cpu: [...ks.cpu, scored] }) : ks));
        setBanner(null);
        reset();
        setPhase(mine ? 'keep' : 'aim');
      }, 1300);
    });
  };

  // The power bar swings while you choose when to strike.
  useEffect(() => {
    if (phase !== 'power') return;
    const id = power.addListener(({ value }) => (powerNow.current = value));
    power.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(power, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
        Animated.timing(power, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      ]),
    );
    powerLoop.current = loop;
    loop.start();
    return () => {
      loop.stop();
      power.removeListener(id);
    };
  }, [phase, power]);

  const shoot = () => {
    if (phase !== 'power' || !aim) return;
    powerLoop.current?.stop();
    haptics.press();
    const p = powerNow.current;
    const off = p < SWEET[0] ? SWEET[0] - p : p > SWEET[1] ? p - SWEET[1] : 0;
    const angle = Math.random() * Math.PI * 2;
    const to = { u: aim.u + Math.cos(angle) * off * 0.7, v: aim.v + Math.sin(angle) * off * 0.7 - (p > SWEET[1] ? (p - SWEET[1]) * 3 : 0) };
    const weak = p < 0.3;
    const { read } = LEVELS[level];
    // The computer keeper either reads the shot or guesses a zone.
    const guess = Math.random() < read ? { u: clamp(aim.u + (Math.random() - 0.5) * 0.15, 0.1, 0.9), v: clamp(aim.v, 0.25, 0.8) } : { u: [0.18, 0.5, 0.82][Math.floor(Math.random() * 3)], v: Math.random() < 0.5 ? 0.35 : 0.72 };
    const saved = onTarget(to) && reached(to, guess, weak ? REACH * 1.6 : REACH, aspect);
    const scored = onTarget(to) && !saved;
    fly(to, guess, scored, scored ? 'GOAL!' : saved ? 'Saved!' : p > SWEET[1] ? 'Over the bar!' : 'Wide!', true);
  };

  // Your turn in goal: the computer strikes when the clock runs out, or just after you dive.
  useEffect(() => {
    if (phase !== 'keep' || winner !== null) return;
    keepClock.setValue(0);
    const clock = Animated.timing(keepClock, { toValue: 1, duration: KEEP_MS, easing: Easing.linear, useNativeDriver: false });
    clock.start();
    const t = setTimeout(() => {
      clock.stop();
      const { miss, corners } = LEVELS[level];
      const corner = Math.random() < corners;
      let to: Point = corner
        ? { u: Math.random() < 0.5 ? 0.06 + Math.random() * 0.14 : 0.8 + Math.random() * 0.14, v: 0.12 + Math.random() * 0.75 }
        : { u: 0.25 + Math.random() * 0.5, v: 0.3 + Math.random() * 0.6 };
      if (Math.random() < miss) to = Math.random() < 0.5 ? { u: to.u, v: -0.25 } : { u: to.u < 0.5 ? -0.12 : 1.12, v: to.v };
      const d = dive.current ?? { u: 0.5, v: 0.62 };
      const saved = onTarget(to) && reached(to, d, REACH, aspect);
      const scored = onTarget(to) && !saved;
      fly(to, d, scored, saved ? 'What a save!' : scored ? `${opponent.name} scores` : `${opponent.name} missed!`, false);
    }, KEEP_MS);
    return () => {
      clearTimeout(t);
      clock.stop();
    };
    // fly reads the latest layout; the kick is set up once per keep phase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, winner]);

  const tapGoal = (e: GestureResponderEvent) => {
    // The web gives offsetX/Y where native gives locationX/Y.
    const ne = e.nativeEvent as typeof e.nativeEvent & { offsetX?: number; offsetY?: number };
    const u = clamp((ne.locationX ?? ne.offsetX ?? GW / 2) / GW, 0, 1);
    const v = clamp((ne.locationY ?? ne.offsetY ?? GH / 2) / GH, 0, 1);
    if (phase === 'aim' && myTurn && winner === null) {
      haptics.select();
      setAim({ u: clamp(u, 0.02, 0.98), v: clamp(v, 0.04, 0.96) });
      setPhase('power');
    } else if (phase === 'power') {
      haptics.select();
      setAim({ u: clamp(u, 0.02, 0.98), v: clamp(v, 0.04, 0.96) });
    } else if (phase === 'keep' && !dive.current) {
      haptics.press();
      dive.current = { u, v };
      setDiveAt({ u, v });
    }
  };

  if (!kicks) {
    return (
      <View style={styles.screen}>
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Penalty Shootout" subtitle="You vs the computer" />
          <View style={styles.setup}>
            <View style={{ marginBottom: 14 }}>
              <PenaltyArt size={150} />
            </View>
            <Txt size={30} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
              Penalty Shootout
            </Txt>
            <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 310 }}>
              Five kicks each. Shoot: tap where to aim and stop the power bar in the green. Keep: tap where to dive before the ball&apos;s struck.
            </Txt>
            <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)" style={{ marginTop: 18 }}>
              Level
            </Txt>
            <Chips options={difficulties} value={level} onChange={setLevel} />
          </View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Button label="Start shootout" size="lg" block haptic={false} onPress={start} />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const goals = (k: boolean[]) => k.filter(Boolean).length;
  const suddenDeath = kicks.me.length >= ROUNDS && kicks.cpu.length >= ROUNDS;
  const hint =
    phase === 'aim'
      ? 'Your kick · tap the goal to aim'
      : phase === 'power'
        ? 'Stop the bar in the green'
        : phase === 'keep'
          ? diveAt
            ? 'Diving…'
            : `You're in goal · tap where to dive`
          : ' ';
  const aimAt = aim && toScreen(aim);
  const diveMark = diveAt && toScreen(diveAt);
  const turn = keeperTurn.interpolate({ inputRange: [-1, 1], outputRange: ['-75deg', '75deg'] });

  return (
    <View style={styles.screen}>
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title="Penalty Shootout" subtitle={suddenDeath ? 'Sudden death' : `You vs the computer · ${level}`} />
        <View style={styles.board}>
          <ScoreRow you kicks={kicks.me} goals={goals(kicks.me)} active={myTurn && !over} />
          <ScoreRow kicks={kicks.cpu} goals={goals(kicks.cpu)} active={!myTurn && !over} />
        </View>

        <View style={[styles.scene, { height: H }]}>
          <Pitch width={W} height={H} gx={gx} gy={gy} GW={GW} GH={GH} spot={spot} />
          <Pressable accessibilityLabel={phase === 'keep' ? 'Dive' : 'Aim'} onPress={tapGoal} style={{ position: 'absolute', left: gx, top: gy, width: GW, height: GH }} />

          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: gx + GW / 2 - KW / 2,
              top: gy + GH - KH,
              width: KW,
              height: KH,
              transform: [{ translateX: keeper.x }, { translateY: keeper.y }, { rotate: turn }],
            }}>
            <Keeper width={KW} height={KH} you={!myTurn} />
          </Animated.View>

          {aimAt && phase === 'power' && <View pointerEvents="none" style={[styles.aim, { left: aimAt.x - 16, top: aimAt.y - 16 }]} />}
          {diveMark && <View pointerEvents="none" style={[styles.dive, { left: diveMark.x - 8, top: diveMark.y - 8 }]} />}

          <Animated.View
            pointerEvents="none"
            style={{ position: 'absolute', left: spot.x - BALL / 2, top: spot.y - BALL / 2, transform: [{ translateX: ball.x }, { translateY: ball.y }, { scale: ballScale }] }}>
            <Ball size={BALL} />
          </Animated.View>

          {phase === 'power' && (
            <View pointerEvents="none" style={[styles.meter, { top: gy + GH + 24, height: H - gy - GH - 48 }]}>
              <View style={[styles.sweet, { bottom: `${SWEET[0] * 100}%`, height: `${(SWEET[1] - SWEET[0]) * 100}%` }]} />
              <Animated.View
                style={[styles.needle, { bottom: power.interpolate({ inputRange: [0, 1], outputRange: ['0%', '97%'] }) }]}
              />
            </View>
          )}
          {phase === 'keep' && !diveAt && (
            <View pointerEvents="none" style={[styles.clock, { top: gy + GH + 18, left: gx + GW * 0.2, width: GW * 0.6 }]}>
              <Animated.View style={[styles.clockFill, { width: keepClock.interpolate({ inputRange: [0, 1], outputRange: ['100%', '0%'] }) }]} />
            </View>
          )}
          {banner && (
            <View pointerEvents="none" style={styles.bannerWrap}>
              <View style={[styles.banner, { backgroundColor: banner.good ? '#F6D446' : 'rgba(0,0,0,0.75)' }]}>
                <Txt size={28} weight="display" color={banner.good ? '#141414' : '#fff'}>
                  {banner.text}
                </Txt>
              </View>
            </View>
          )}
        </View>

        <View style={styles.bottom}>
          <Txt size={16} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
            {hint}
          </Txt>
          {phase === 'power' && <Button label="Shoot" size="lg" block haptic={false} onPress={shoot} />}
        </View>
      </SafeAreaView>

      <ResultSheet
        open={over}
        title={winner === 0 ? 'You won the shootout!' : `${opponent.name} won the shootout`}
        coins={winner === 0 ? 20 : undefined}
        note={`${goals(kicks.me)} – ${goals(kicks.cpu)}${suddenDeath ? ' after sudden death' : ''}.${winner === 0 ? ' Practice games are free. Real matches pay out to the winner.' : ''}`}
        onAgain={() => setKicks(null)}
        againLabel="New shootout"
      />
    </View>
  );
}

function ScoreRow({ you, kicks, goals, active }: { you?: boolean; kicks: boolean[]; goals: number; active: boolean }) {
  const shown = Math.max(ROUNDS, kicks.length);
  return (
    <View style={styles.scoreRow}>
      <View style={{ width: 150 }}>
        <PlayerChip person={you ? me : opponent} you={you} cpu={!you} active={active} />
      </View>
      <View style={styles.dots}>
        {Array.from({ length: shown }, (_, i) => {
          const k = kicks[i];
          return (
            <View key={i} style={[styles.dot, k === true && styles.dotGoal, k === false && styles.dotMiss]}>
              {k !== undefined && (
                <Txt size={10} weight="bold" color="#fff">
                  {k ? '✓' : '✕'}
                </Txt>
              )}
            </View>
          );
        })}
      </View>
      <Txt size={22} weight="display" color={palette.white}>
        {goals}
      </Txt>
    </View>
  );
}

/** Night pitch, the goal with its net, the box lines and the spot. */
function Pitch({ width, height, gx, gy, GW, GH, spot }: { width: number; height: number; gx: number; gy: number; GW: number; GH: number; spot: { x: number; y: number } }) {
  const post = 6;
  const mesh = 13;
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Rect width={width} height={gy + GH} fill="#0B1610" />
      {Array.from({ length: 7 }, (_, i) => (
        <Rect key={i} y={gy + GH + (i * (height - gy - GH)) / 7} width={width} height={(height - gy - GH) / 7 + 1} fill={i % 2 ? '#2E7D3F' : '#348A46'} />
      ))}
      <Rect x={gx - 8} y={gy - 8} width={GW + 16} height={GH + 8} fill="rgba(255,255,255,0.04)" />
      <G>
        {Array.from({ length: Math.ceil(GW / mesh) }, (_, i) => (
          <Line key={`v${i}`} x1={gx + i * mesh} y1={gy} x2={gx + i * mesh} y2={gy + GH} stroke="rgba(255,255,255,0.2)" strokeWidth={1} />
        ))}
        {Array.from({ length: Math.ceil(GH / mesh) }, (_, i) => (
          <Line key={`h${i}`} x1={gx} y1={gy + i * mesh} x2={gx + GW} y2={gy + i * mesh} stroke="rgba(255,255,255,0.2)" strokeWidth={1} />
        ))}
      </G>
      <Line x1={0} y1={gy + GH} x2={width} y2={gy + GH} stroke="rgba(255,255,255,0.75)" strokeWidth={2} />
      <Path d={`M${gx - 12} ${gy + GH} L${gx - 30} ${gy + GH + 46} L${gx + GW + 30} ${gy + GH + 46} L${gx + GW + 12} ${gy + GH}`} stroke="rgba(255,255,255,0.55)" strokeWidth={2} fill="none" />
      <Rect x={gx - post} y={gy - post} width={post} height={GH + post} fill="#fff" />
      <Rect x={gx + GW} y={gy - post} width={post} height={GH + post} fill="#fff" />
      <Rect x={gx - post} y={gy - post} width={GW + post * 2} height={post} fill="#fff" />
      <Circle cx={spot.x} cy={spot.y + 18} r={4} fill="rgba(255,255,255,0.8)" />
    </Svg>
  );
}

function Keeper({ width, height, you }: { width: number; height: number; you: boolean }) {
  const shirt = you ? '#F6D446' : '#3B82F6';
  return (
    <Svg width={width} height={height} viewBox="0 0 60 90">
      <Path d="M17 26 L6 12 M43 26 L54 12" stroke={shirt} strokeWidth={7} strokeLinecap="round" />
      <Circle cx={6} cy={11} r={5} fill="#fff" stroke="#222" strokeWidth={1.2} />
      <Circle cx={54} cy={11} r={5} fill="#fff" stroke="#222" strokeWidth={1.2} />
      <Path d="M23 66 L20 86 M37 66 L40 86" stroke="#7A4B2E" strokeWidth={6} strokeLinecap="round" />
      <Path d="M20 80 L20 86 M40 80 L40 86" stroke={shirt} strokeWidth={6.5} strokeLinecap="round" />
      <Rect x={17} y={22} width={26} height={34} rx={7} fill={shirt} />
      <Rect x={18} y={54} width={24} height={13} rx={3} fill="#1E1E1E" />
      <Circle cx={30} cy={14} r={8.5} fill="#7A4B2E" />
      <Path d="M22 12 C23 5 37 5 38 12" fill="#1E1E1E" />
    </Svg>
  );
}

function Ball({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Circle cx={20} cy={20} r={18} fill="#fff" stroke="#1E1E1E" strokeWidth={1.5} />
      <Polygon points="20,13 26.5,17.7 24,25.3 16,25.3 13.5,17.7" fill="#1E1E1E" />
      <Path d="M20 13 L20 3.5 M26.5 17.7 L35 14 M24 25.3 L29.5 33 M16 25.3 L10.5 33 M13.5 17.7 L5 14" stroke="#1E1E1E" strokeWidth={1.4} />
    </Svg>
  );
}

/** The picture on the setup screen. */
function PenaltyArt({ size }: { size: number }) {
  return (
    <View style={{ width: size, height: size * 0.8 }}>
      <Svg width={size} height={size * 0.8} viewBox="0 0 100 80">
        <Rect width={100} height={80} rx={14} fill="#2E7D3F" />
        <Rect x={14} y={12} width={72} height={34} fill="rgba(255,255,255,0.08)" />
        <Path d="M14 46 V12 H86 V46" stroke="#fff" strokeWidth={3} fill="none" />
        <Circle cx={66} cy={22} r={6} fill="#fff" stroke="#1E1E1E" strokeWidth={1} />
        <Path d="M50 66 Q58 40 66 22" stroke="rgba(255,255,255,0.6)" strokeWidth={1.5} strokeDasharray="3 3" fill="none" />
        <Circle cx={50} cy={68} r={3} fill="#fff" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0B1610' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  board: { gap: 6, paddingHorizontal: 12, paddingBottom: 8 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dots: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
  dotGoal: { backgroundColor: '#2FA35B', borderColor: '#2FA35B' },
  dotMiss: { backgroundColor: '#E5243F', borderColor: '#E5243F' },
  scene: { width: '100%', overflow: 'hidden' },
  aim: { position: 'absolute', width: 32, height: 32, borderRadius: 16, borderWidth: 3, borderColor: '#F6D446' },
  dive: { position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: 'rgba(246, 212, 70, 0.8)' },
  meter: { position: 'absolute', right: 18, width: 18, borderRadius: 9, backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.5)', overflow: 'hidden' },
  sweet: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(47, 163, 91, 0.9)' },
  needle: { position: 'absolute', left: -2, right: -2, height: 4, backgroundColor: '#fff' },
  clock: { position: 'absolute', height: 6, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.4)', overflow: 'hidden' },
  clockFill: { height: 6, borderRadius: 3, backgroundColor: '#F6D446' },
  bannerWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  banner: { paddingHorizontal: 22, paddingVertical: 10, borderRadius: 16 },
  bottom: { flex: 1, justifyContent: 'center', gap: 12, paddingHorizontal: 16 },
});
