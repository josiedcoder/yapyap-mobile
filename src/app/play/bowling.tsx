import { useEffect, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { GameLogo } from '@/components/game-logo';
import { GameTop, GoLiveButton, ResultSheet, useTurnChime } from '@/components/game-ui';
import { Avatar, Button, Chips, PersonAvatar, Txt } from '@/components/ui';
import { bots, difficulties, type Difficulty } from '@/data/bots';
import { me, type Person } from '@/data/sample';
import {
  BALL_R,
  bowl,
  bowlingBot,
  clampRoll,
  createBowling,
  FPS,
  FRAMES,
  framesOf,
  HEAD_PIN_Y,
  HOOK_FROM,
  KICKBACK,
  LANE_HALF,
  markOf,
  marks,
  MAX_START,
  nextRoll,
  PIN_R,
  PINS,
  PIT_Y,
  roll,
  scoreFrames,
  scoreNow,
  STRIDE,
  type BowlingAction,
  type BowlingState,
  type Mark,
  type Roll,
} from '@/lib/games/bowling';
import { newSeed } from '@/lib/games/rng';
import { resultFor, useReportResult } from '@/lib/game-results';
import { haptics } from '@/lib/haptics';
import { useSecondsLeft, type OnlineTable } from '@/lib/match';
import { playLoop, playSound } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';

const palette = palettes.dark;
const SKILL: Record<Difficulty, number> = { Easy: 0, Medium: 0.55, Hard: 1 };
/** Each seat's ball: a glossy swirl in its colour. */
const BALLS = [
  { a: '#FFE36B', b: '#B8860B', ink: '#F6D446' },
  { a: '#FF7A8A', b: '#8E1023', ink: '#FF6B7D' },
  { a: '#7FB6FF', b: '#173E8C', ink: '#7FB6FF' },
  { a: '#7FE0A6', b: '#14663A', ink: '#7FE0A6' },
];
/** Camera height above the lane and how far behind the foul line it sits when you aim. */
const EYE = 0.9;
const BACK = 5;
const PIN_H = 0.38;

export default function BowlingScreen() {
  return (
    <AlwaysDark>
      <Bowling />
    </AlwaysDark>
  );
}

type Anim = { key: number; seat: number; before: boolean[]; roll: Roll; mark: Mark; mine: boolean };
type Banner = { key: number; text: string; tone: 'big' | 'good' | 'miss' };

/** Bowling, against the computer or online (and inside a live when `online.embedded`). */
export function Bowling({ online }: { online?: OnlineTable<BowlingState> }) {
  const { width, height } = useWindowDimensions();
  const [level, setLevel] = useState<Difficulty>('Medium');
  const [local, setLocal] = useState<BowlingState | null>(null);
  const source = online?.state ?? local;
  /** What the screen shows: the state as of the last ball that finished rolling. */
  const [settled, setSettled] = useState<BowlingState | null>(source);
  const [anim, setAnim] = useState<Anim | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [sending, setSending] = useState(false);
  const [catchUp, setCatchUp] = useState(false);
  const [pendingMine, setPendingMine] = useState<number | null>(null);
  const watching = !!online?.watching;
  const embedded = online?.embedded;
  const secondsLeft = useSecondsLeft(online?.deadline ?? null);

  const players = online ? online.seats.map((s) => ({ id: s.person.id, name: s.person.name, initial: s.person.initial, avatar: s.person.avatar ?? undefined })) : [me, bots[3] ?? bots[0]];
  const names = players.map((p, i) => (i === 0 && !watching ? 'You' : p.name));

  // A new ball arrived (yours, the computer's, or another player's online): roll it. Worked out
  // while rendering, so the score sheet never moves before the pins have fallen.
  if (source && !anim) {
    const mineDone = pendingMine !== null && source.count >= pendingMine;
    if (!settled || source.count < settled.count) setSettled(source);
    else if (catchUp || mineDone) {
      setCatchUp(false);
      if (mineDone) setPendingMine(null);
      setSettled(source);
    } else if (source.count > settled.count) {
      const last = source.last;
      if (source.count === settled.count + 1 && last) {
        const r = roll(last.standing, { type: 'bowl', x: last.x, vx: last.vx, vy: last.vy, spin: last.spin });
        setAnim({ key: source.count, seat: last.seat, before: last.standing, roll: r, mark: last.mark, mine: false });
      } else setSettled(source);
    }
  }
  const view = settled && source && settled.count <= source.count ? settled : source;

  // The alley hum under the whole game.
  const live = !!view && view.winner === undefined;
  useEffect(() => {
    if (!live || embedded) return;
    return playLoop('pen-crowd', 0.14);
  }, [live, embedded]);

  const landed = () => {
    setAnim(null);
    setCatchUp(true);
  };

  // The computer's balls, one at a time, once the last one has finished.
  useEffect(() => {
    if (online || !local || anim || !settled || settled.count !== local.count) return;
    if (local.winner !== undefined || local.turn === 0) return;
    const t = setTimeout(() => setLocal((g) => (g ? bowl(g, g.turn, bowlingBot(g, g.turn, SKILL[level])) : g)), 900);
    return () => clearTimeout(t);
  }, [online, local, anim, settled, level]);

  const winner = view?.winner;
  useReportResult('bowling', online ? null : resultFor(winner === undefined ? undefined : winner === -1 ? 'draw' : winner));
  const myTurn = !!view && !watching && view.turn === 0 && view.winner === undefined && !anim && !sending && (!source || source.count === view.count);
  useTurnChime(myTurn, !!online);

  const take = (a: BowlingAction) => {
    if (!view || !myTurn) return;
    haptics.tap();
    if (!online) {
      setLocal((g) => (g ? bowl(g, 0, a) : g));
      return;
    }
    // Online: roll it straight away; the server's answer lands the same way.
    const r = roll(view.standing, a);
    setAnim({ key: view.count + 1, seat: 0, before: view.standing, roll: r, mark: markOf(view.standing, r), mine: true });
    setPendingMine(view.count + 1);
    setSending(true);
    void online
      .send(a)
      .catch(() => {
        haptics.error();
        setPendingMine(null);
      })
      .finally(() => setSending(false));
  };

  if (!view) {
    if (online) return <View style={styles.screen} />;
    return (
      <View style={styles.screen}>
        <Alley width={width} height={height} />
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Bowling" subtitle="You vs the computer" right={<GoLiveButton game="bowling" computers={1} />} />
          <View style={styles.setup}>
            <GameLogo id="bowling" size={120} />
            <Txt size={30} weight="display" color={palette.white} style={{ textAlign: 'center', marginTop: 14 }}>
              Bowling
            </Txt>
            <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 320 }}>
              Ten frames, real scoring. Drag the ball to line up, swipe up to bowl, and curve your swipe to hook it into the pocket.
            </Txt>
            <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)" style={{ marginTop: 18 }}>
              Computer
            </Txt>
            <Chips options={difficulties} value={level} onChange={setLevel} />
          </View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Button
              label="Start game"
              size="lg"
              block
              haptic={false}
              onPress={() => {
                haptics.press();
                playSound('w-pins', 0.4);
                const g = createBowling(2, newSeed());
                setSettled(g);
                setLocal(g);
              }}
            />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const bowler = anim ? anim.seat : view.winner === undefined ? view.turn : 0;
  const at = nextRoll(view.rolls[bowler]);
  const clock = online && secondsLeft !== null && view.winner === undefined && secondsLeft <= 20 ? ` · ${secondsLeft}s` : '';
  const status =
    view.winner !== undefined
      ? view.winner === -1
        ? 'All square'
        : `${names[view.winner]} ${view.winner === 0 && !watching ? 'win' : 'wins'}`
      : anim
        ? ' '
        : myTurn
          ? `Frame ${at.frame + 1}${at.ball ? ` · ball ${at.ball + 1}` : ''} · swipe up to bowl`
          : `${names[view.turn]} is bowling…${clock}`;

  const sceneW = embedded ? embedded.width : width;
  const sceneH = embedded ? embedded.height - 54 : Math.min(height * 0.6, width * 1.25);
  const totals = view.rolls.map(scoreNow);

  const lane = (
    <Lane
      width={sceneW}
      height={sceneH}
      standing={view.standing}
      ball={BALLS[bowler % BALLS.length]}
      anim={anim}
      canBowl={myTurn}
      onBowl={take}
      onLanded={landed}
      onSettle={(a) => {
        const knocked = a.roll.down.filter(Boolean).length;
        const text = a.mark === 'strike' ? 'STRIKE!' : a.mark === 'spare' ? 'SPARE!' : a.mark === 'gutter' ? 'Gutter' : knocked ? `${knocked} ${knocked === 1 ? 'pin' : 'pins'}` : 'Miss';
        setBanner({ key: a.key, text, tone: a.mark === 'strike' || a.mark === 'spare' ? 'big' : knocked ? 'good' : 'miss' });
        if (a.mark === 'strike' || a.mark === 'spare') {
          if (!embedded) playSound('pen-cheer', 0.4);
          if (a.seat === 0 && !watching) haptics.success();
        }
      }}
      banner={banner}
    />
  );

  if (embedded) {
    return (
      <View style={{ width: embedded.width, height: embedded.height }}>
        {lane}
        <View style={styles.embeddedBar}>
          <Txt size={12} weight="bold" color={BALLS[bowler % BALLS.length].ink}>
            {names[bowler]} · {totals[bowler]}
          </Txt>
          <Txt size={12} weight="bold" color={palette.white} numberOfLines={1} style={{ flexShrink: 1 }}>
            {status}
          </Txt>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Alley width={width} height={height} />
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title="Bowling" subtitle={online ? 'Online match' : `You vs the computer · ${level}`} onClose={online?.onLeave} right={online ? undefined : <GoLiveButton game="bowling" computers={1} />} />
        {lane}
        <View style={styles.sheet}>
          {players.map((p, seat) => (
            <ScoreRow
              key={p.id}
              person={p}
              name={names[seat]}
              cpu={!online ? seat > 0 : !!online.seats[seat]?.bot}
              rolls={view.rolls[seat]}
              ink={BALLS[seat % BALLS.length].ink}
              active={view.turn === seat && view.winner === undefined}
            />
          ))}
          <Txt size={15} weight="display" color={palette.white} style={{ textAlign: 'center', marginTop: 4 }}>
            {status}
          </Txt>
        </View>
      </SafeAreaView>
      <ResultSheet
        open={view.winner !== undefined && !anim}
        outcome={view.winner === undefined || watching ? undefined : view.winner === -1 ? 'draw' : view.winner === 0 ? 'win' : 'lose'}
        title={view.winner === -1 ? "It's a tie" : view.winner === 0 ? 'You won!' : `${names[view.winner ?? 1]} won`}
        coins={view.winner === 0 && !online ? 20 : undefined}
        note={online ? undefined : 'Practice games are just for fun. Real matches count in Rankings.'}
        standings={players.map((p, i) => ({ person: p, you: i === 0 && !watching, label: String(totals[i]) })).sort((a, b) => Number(b.label) - Number(a.label))}
        onAgain={online ? online.rematch : () => setLocal(null)}
        againLabel={online ? 'Rematch' : 'New game'}
      />
    </View>
  );
}

/** One player's line on the score sheet: ten frames with their marks and running score. */
function ScoreRow({ person, name, cpu, rolls, ink, active }: { person: Person; name: string; cpu: boolean; rolls: number[]; ink: string; active: boolean }) {
  const frames = framesOf(rolls);
  const scores = scoreFrames(rolls);
  const now = nextRoll(rolls);
  return (
    <View style={[styles.row, active && { borderColor: ink, backgroundColor: 'rgba(255,255,255,0.06)' }]}>
      <View style={styles.who}>
        {person.avatar ? <PersonAvatar person={person} size={22} ring="transparent" /> : <Avatar initial={person.initial} size={22} ring="transparent" />}
        <Txt size={10} weight="bold" color={palette.white} numberOfLines={1} style={{ flexShrink: 1 }}>
          {name}
          {cpu ? ' · CPU' : ''}
        </Txt>
      </View>
      <View style={styles.frames}>
        {Array.from({ length: FRAMES }, (_, f) => {
          const m = frames[f] ? marks(frames[f], f) : [];
          const cells = f === FRAMES - 1 ? 3 : 2;
          const here = active && now.frame === f;
          return (
            <View key={f} style={[styles.frame, f === FRAMES - 1 && { flex: 1.45 }, here && { backgroundColor: 'rgba(246,212,70,0.16)' }]}>
              <View style={styles.marks}>
                {Array.from({ length: cells }, (_, b) => {
                  // A strike in frames 1–9 sits in the right-hand box, like a real sheet.
                  const shown = f < FRAMES - 1 && m[0] === 'X' ? (b === 1 ? 'X' : '') : (m[b] ?? '');
                  return (
                    <View key={b} style={[styles.mark, b > 0 && styles.markBox]}>
                      <Txt size={9} weight="bold" color={shown === 'X' || shown === '/' ? ink : 'rgba(255,255,255,0.85)'}>
                        {shown}
                      </Txt>
                    </View>
                  );
                })}
              </View>
              <Txt size={10} weight="bold" color={palette.white} style={{ textAlign: 'center' }}>
                {scores[f] ?? ''}
              </Txt>
            </View>
          );
        })}
      </View>
      <Txt size={14} weight="display" color={ink} style={{ width: 34, textAlign: 'right' }}>
        {scoreNow(rolls)}
      </Txt>
    </View>
  );
}

/** The alley around everything: dark, with neon over the lanes. */
function Alley({ width, height }: { width: number; height: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="alley" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#120A26" />
            <Stop offset="0.45" stopColor="#0B0D1C" />
            <Stop offset="1" stopColor="#06070C" />
          </LinearGradient>
          <RadialGradient id="neonA" cx="20%" cy="12%" r="55%">
            <Stop offset="0" stopColor="#B04CFF" stopOpacity="0.35" />
            <Stop offset="1" stopColor="#B04CFF" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="neonB" cx="85%" cy="18%" r="50%">
            <Stop offset="0" stopColor="#2EC5FF" stopOpacity="0.3" />
            <Stop offset="1" stopColor="#2EC5FF" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#alley)" />
        <Rect width={width} height={height} fill="url(#neonA)" />
        <Rect width={width} height={height} fill="url(#neonB)" />
      </Svg>
    </View>
  );
}

type View3 = { at: (x: number, y: number, z?: number) => [number, number, number] };

/** The camera: behind the foul line, low, looking down the lane; it follows the ball in. */
function camera(width: number, height: number, camZ: number): View3 & { horizon: number } {
  const F = Math.min(width * 5.45, ((height - 70) * BACK) / (EYE + 0.05));
  const horizon = height - (EYE * F) / BACK - 22;
  return {
    horizon,
    at: (x, y, z = 0) => {
      const d = Math.max(0.7, y - camZ + BACK);
      const s = F / d;
      return [width / 2 + x * s, horizon + (EYE - z) * s, s];
    },
  };
}

type LaneProps = {
  width: number;
  height: number;
  standing: boolean[];
  ball: (typeof BALLS)[number];
  anim: Anim | null;
  canBowl: boolean;
  onBowl: (a: BowlingAction) => void;
  onLanded: () => void;
  onSettle: (a: Anim) => void;
  banner: Banner | null;
};

type Swipe = { pts: { x: number; y: number; t: number }[]; mode: 'move' | 'throw' | null; x0: number };

/** The lane: pins at the far end, your ball at the foul line. Drag the ball sideways to line up; swipe up to bowl. */
function Lane({ width, height, standing, ball, anim, canBowl, onBowl, onLanded, onSettle, banner }: LaneProps) {
  const [startX, setStartX] = useState(0.18);
  const [swipe, setSwipe] = useState<Swipe | null>(null);
  const [tick, setTick] = useState<{ key: number; f: number }>({ key: -1, f: 0 });
  const [pop] = useState(() => new Animated.Value(0));
  const frame = anim && tick.key === anim.key ? tick.f : 0;

  // Play the roll back at its own pace; sounds at the moments they happen.
  useEffect(() => {
    if (!anim) return;
    const r = anim.roll;
    const key = anim.key;
    const start = Date.now();
    let raf = 0;
    let done = false;
    const step = () => {
      const f = Math.min(r.frames - 1, Math.floor(((Date.now() - start) / 1000) * FPS));
      setTick({ key, f });
      if (f >= r.frames - 1) {
        if (!done) {
          done = true;
          onSettle(anim);
          setTimeout(onLanded, 1100);
        }
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const timers = [setTimeout(() => playSound('w-roll', 0.55), 30)];
    if (r.hitMs !== null) timers.push(setTimeout(() => playSound(anim.mark === 'strike' ? 'w-strike' : 'w-pins', anim.mark === 'strike' ? 0.85 : 0.7), r.hitMs));
    if (r.gutterMs !== null) timers.push(setTimeout(() => playSound('w-gutter', 0.6), r.gutterMs));
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
    // Only a new ball restarts this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim?.key]);

  useEffect(() => {
    if (!banner) return;
    pop.setValue(0);
    Animated.sequence([Animated.spring(pop, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }), Animated.delay(800), Animated.timing(pop, { toValue: 0, duration: 250, useNativeDriver: true })]).start();
  }, [banner, pop]);

  // Where everything is this frame.
  const tr = anim?.roll.track;
  const base = tr ? frame * STRIDE : 0;
  const bx = tr ? tr[base] : startX;
  const by = tr ? tr[base + 1] : 0;
  const camZ = tr ? Math.max(0, Math.min(12.2, by - 3.2)) : 0;
  const cam = camera(width, height, camZ);
  const P = cam.at;

  /** The roll your swipe describes. */
  const throwOf = (s: Swipe): BowlingAction | null => {
    if (s.mode !== 'throw' || s.pts.length < 2) return null;
    const a = s.pts[0];
    const b = s.pts[s.pts.length - 1];
    const up = a.y - b.y;
    if (up < 40) return null;
    const side = (b.x - a.x) / up;
    // Curve: how far the middle of the swipe bowed from a straight line, to the right is a hook left.
    let bow = 0;
    for (const p of s.pts) {
      const f = (a.y - p.y) / up;
      const dev = p.x - (a.x + (b.x - a.x) * f);
      if (Math.abs(dev) > Math.abs(bow)) bow = dev;
    }
    const ms = Math.max(60, b.t - a.t);
    const pxPerSec = (up / ms) * 1000;
    const speed = 6.4 + Math.max(0, Math.min(1, (pxPerSec - 400) / 2200)) * 3.2;
    const spin = Math.max(-1, Math.min(1, (-bow / up) * 3));
    return { type: 'bowl', x: startX, vx: side * 0.11 * speed, vy: speed, spin };
  };
  const aim = swipe ? throwOf(swipe) : null;

  const pt = (e: GestureResponderEvent) => ({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, t: Date.now() });
  const footY = P(0, 0)[1];
  const laneScale = P(0, 0)[2];
  const toLaneX = (sx: number) => Math.max(-MAX_START, Math.min(MAX_START, (sx - width / 2) / laneScale));

  // The aim guide: where the ball heads over the first part of the lane, curving if you spin it.
  const guide: [number, number][] = [];
  if (aim) {
    const [x0, vx, vy, spin] = clampRoll(aim);
    for (let y = 0.6; y <= HOOK_FROM + 4.5; y += 0.6) {
      const tt = y / vy;
      const th = y > HOOK_FROM ? (y - HOOK_FROM) / vy : 0;
      const gx = x0 + vx * tt + 0.5 * spin * 1.15 * th * th;
      const [sx, sy] = P(gx, y, 0.01);
      guide.push([sx, sy]);
    }
  }

  // Pins: from the track while a ball is rolling, else on their spots.
  type Pin = { x: number; y: number; up: boolean; fall: number; ux: number; uy: number };
  const pins: Pin[] = [];
  for (let i = 0; i < 10; i++) {
    const before = anim ? anim.before[i] : standing[i];
    if (!before) continue;
    if (tr && anim) {
      const px = tr[base + 2 + i * 2];
      const py = tr[base + 3 + i * 2];
      if (py > PIT_Y + 0.05) continue;
      const fl = anim.roll.falls[i];
      const fall = fl.at < 0 || frame < fl.at ? 0 : Math.min(1, (frame - fl.at) / 7);
      pins.push({ x: px, y: py, up: fall === 0, fall, ux: fl.ux, uy: fl.uy });
    } else pins.push({ x: PINS[i][0], y: PINS[i][1], up: true, fall: 0, ux: 0, uy: 1 });
  }

  // Far things first.
  type Item = { y: number; node: ReactNode };
  const items: Item[] = pins.map((p, i) => ({ y: p.y, node: <PinArt key={`p${i}`} pin={p} P={P} /> }));
  const ballGone = tr && by > PIT_Y + 0.2;
  const inGutter = Math.abs(bx) > LANE_HALF;
  if (!ballGone) items.push({ y: by, node: <BallArt key="ball" x={bx} y={by} z={inGutter ? BALL_R - 0.05 : BALL_R} P={P} c={ball} roll={by} /> });
  items.sort((a, b) => b.y - a.y);

  return (
    <View
      style={{ width, height, userSelect: 'none' }}
      onStartShouldSetResponder={() => canBowl}
      onMoveShouldSetResponder={() => canBowl}
      onResponderGrant={(e) => {
        const p = pt(e);
        setSwipe({ pts: [p], mode: null, x0: startX });
      }}
      onResponderMove={(e) => {
        if (!swipe) return;
        const p = pt(e);
        const a = swipe.pts[0];
        const dx = p.x - a.x;
        const dy = a.y - p.y;
        let mode = swipe.mode;
        if (!mode && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) mode = dy > Math.abs(dx) * 0.8 ? 'throw' : 'move';
        if (mode === 'move') setStartX(toLaneX(width / 2 + swipe.x0 * laneScale + dx));
        setSwipe({ ...swipe, mode, pts: [...swipe.pts, p] });
      }}
      onResponderRelease={() => {
        const a = swipe && throwOf(swipe);
        if (a) onBowl(a);
        setSwipe(null);
      }}
      onResponderTerminate={() => setSwipe(null)}
      accessibilityLabel="Lane: drag the ball to line up, swipe up to bowl">
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#B98448" />
            <Stop offset="0.5" stopColor="#E2B878" />
            <Stop offset="1" stopColor="#F0CD92" />
          </LinearGradient>
          <LinearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.22" />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id="gutter" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#1A1D26" />
            <Stop offset="0.5" stopColor="#3A3F4D" />
            <Stop offset="1" stopColor="#1A1D26" />
          </LinearGradient>
          <LinearGradient id="mask" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1B1033" />
            <Stop offset="1" stopColor="#0B0716" />
          </LinearGradient>
          <LinearGradient id="neon" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#B04CFF" />
            <Stop offset="0.5" stopColor="#FF3B9A" />
            <Stop offset="1" stopColor="#2EC5FF" />
          </LinearGradient>
          <RadialGradient id="deckLight" cx="50%" cy="40%" r="60%">
            <Stop offset="0" stopColor="#FFF6DA" stopOpacity="0.45" />
            <Stop offset="1" stopColor="#FFF6DA" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <LaneSurface P={P} camZ={camZ} />
        {items.map((it) => it.node)}
        {/* The masking unit over the pit, lit in neon. */}
        <Masking P={P} />
        {guide.length > 1 && (
          <G>
            {guide.map(([gx, gy], i) => (
              <Circle key={i} cx={gx} cy={gy} r={Math.max(1.5, 4 - i * 0.12)} fill="#FFFFFF" opacity={0.85 - i * 0.03} />
            ))}
          </G>
        )}
        {canBowl && !anim && !swipe && (
          <G opacity={0.85}>
            <Path d={`M${P(startX, 0)[0] - 30} ${footY + 6} l-8 0 m0 0 l5 -4 m-5 4 l5 4`} stroke="#FFFFFF" strokeWidth={2} fill="none" strokeLinecap="round" />
            <Path d={`M${P(startX, 0)[0] + 30} ${footY + 6} l8 0 m0 0 l-5 -4 m5 4 l-5 4`} stroke="#FFFFFF" strokeWidth={2} fill="none" strokeLinecap="round" />
          </G>
        )}
      </Svg>
      {banner && (
        <Animated.View
          key={banner.key}
          pointerEvents="none"
          style={[styles.banner, { top: cam.horizon + (footY - cam.horizon) * 0.3, opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }]}>
          <Txt size={banner.tone === 'big' ? 34 : 24} weight="displayHeavy" color={banner.tone === 'miss' ? 'rgba(255,255,255,0.75)' : banner.tone === 'big' ? '#F6D446' : '#FFFFFF'} style={styles.bannerText}>
            {banner.text}
          </Txt>
        </Animated.View>
      )}
    </View>
  );
}

/** The lane, its gutters, the approach, the arrows and the pin deck, in perspective. */
function LaneSurface({ P, camZ }: { P: View3['at']; camZ: number }) {
  const near = Math.max(-2.5, camZ - BACK + 0.9);
  const far = PIT_Y;
  const quad = (x0: number, x1: number, y0: number, y1: number, z = 0) => {
    const a = P(x0, y0, z);
    const b = P(x1, y0, z);
    const c = P(x1, y1, z);
    const d = P(x0, y1, z);
    return `${a[0]},${a[1]} ${b[0]},${b[1]} ${c[0]},${c[1]} ${d[0]},${d[1]}`;
  };
  const W = LANE_HALF;
  // Lanes either side, in the dark, so it feels like a real alley.
  const side = [-1, 1].map((k) => k * (KICKBACK * 2 + 0.18));
  return (
    <G>
      {side.map((o) => (
        <G key={o} opacity={0.4}>
          <Polygon points={quad(o - W, o + W, Math.max(0, near), far)} fill="url(#wood)" />
          <Polygon points={quad(o - W, o + W, Math.max(0, near), far)} fill="#05060A" opacity={0.55} />
        </G>
      ))}
      {/* Gutters and the walls between lanes. */}
      <Polygon points={quad(-KICKBACK - 0.09, KICKBACK + 0.09, Math.max(0, near), far)} fill="#0D0F16" />
      <Polygon points={quad(-KICKBACK, -W, Math.max(0, near), far)} fill="url(#gutter)" />
      <Polygon points={quad(W, KICKBACK, Math.max(0, near), far)} fill="url(#gutter)" />
      {/* The approach behind the foul line. */}
      {near < 0 && <Polygon points={quad(-W - 0.25, W + 0.25, near, 0)} fill="#C79A60" />}
      <Polygon points={quad(-W, W, Math.max(0, near), far)} fill="url(#wood)" />
      <Polygon points={quad(-W * 0.6, W * 0.6, Math.max(0, near), far)} fill="url(#sheen)" />
      {/* Boards. */}
      {Array.from({ length: 13 }, (_, i) => {
        const x = -W + ((i + 1) * 2 * W) / 14;
        const a = P(x, Math.max(0, near));
        const b = P(x, HEAD_PIN_Y - 0.3);
        return <Line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#8A5A2B" strokeOpacity={0.22} strokeWidth={0.8} />;
      })}
      {/* Foul line, dots and arrows. */}
      {near < 0.05 && <Polygon points={quad(-W, W, 0, 0.03)} fill="#1A1A1A" />}
      {[-3, -2, -1, 0, 1, 2, 3].map((k) => {
        const x = k * 0.135;
        const y = 4.6 + Math.abs(k) * 0.3;
        if (y < near + 0.4) return null;
        const t = P(x, y + 0.22);
        const l = P(x - 0.03, y);
        const r = P(x + 0.03, y);
        const d = P(x, 2.1);
        return (
          <G key={k}>
            <Polygon points={`${t[0]},${t[1]} ${l[0]},${l[1]} ${r[0]},${r[1]}`} fill="#5A3010" opacity={0.75} />
            {near < 2 && <Ellipse cx={d[0]} cy={d[1]} rx={Math.max(1, 0.012 * d[2])} ry={Math.max(0.6, 0.006 * d[2])} fill="#5A3010" opacity={0.7} />}
          </G>
        );
      })}
      {/* Pin deck light. */}
      <Polygon points={quad(-KICKBACK, KICKBACK, HEAD_PIN_Y - 0.6, far)} fill="url(#deckLight)" />
      {/* The pit, black. */}
      <Polygon points={quad(-KICKBACK, KICKBACK, far, far + 1.2)} fill="#020204" />
    </G>
  );
}

/** The masking unit hanging over the pit: a lit panel with the alley's name. */
function Masking({ P }: { P: View3['at'] }) {
  const y = PIT_Y + 0.15;
  const [lx, top] = P(-KICKBACK - 0.1, y, 1.25);
  const [rx, bottom, s] = P(KICKBACK + 0.1, y, 0.62);
  const h = bottom - top;
  return (
    <G>
      <Rect x={lx} y={top} width={rx - lx} height={h} fill="url(#mask)" />
      <Rect x={lx} y={bottom - h * 0.08} width={rx - lx} height={h * 0.08} fill="url(#neon)" />
      <Rect x={lx} y={top} width={rx - lx} height={h * 0.05} fill="url(#neon)" opacity={0.7} />
      <SvgText x={(lx + rx) / 2} y={top + h * 0.6} fontSize={Math.max(8, 0.16 * s)} fontWeight="bold" fill="#F6D446" textAnchor="middle" letterSpacing={2}>
        YAPLIVE LANES
      </SvgText>
    </G>
  );
}

/** A bowling pin: white maple with two red neck stripes; it tips over along the way it was knocked. */
function PinArt({ pin, P }: { pin: { x: number; y: number; fall: number; ux: number; uy: number }; P: View3['at'] }) {
  const th = (pin.fall * Math.PI) / 2;
  const reach = PIN_H * Math.sin(th);
  const [bx, by, s] = P(pin.x, pin.y, 0);
  const [tx, ty] = P(pin.x + pin.ux * reach, pin.y + pin.uy * reach, PIN_H * Math.cos(th) + (pin.fall > 0 ? PIN_R * pin.fall * 0.8 : 0));
  const len = Math.sqrt((tx - bx) * (tx - bx) + (ty - by) * (ty - by));
  if (len < 0.5) return null;
  const ang = (Math.atan2(ty - by, tx - bx) * 180) / Math.PI;
  const w = PIN_R * 2 * s;
  // The pin's outline along its length (0 is the base) and its half-width as a share of the belly.
  const prof: [number, number][] = [
    [0, 0.5],
    [0.1, 0.86],
    [0.26, 1],
    [0.44, 0.74],
    [0.6, 0.42],
    [0.7, 0.36],
    [0.8, 0.5],
    [0.9, 0.48],
    [0.97, 0.3],
    [1, 0],
  ];
  const pts = [...prof.map(([f, h]) => [f * len, -h * w * 0.5]), ...prof.slice().reverse().map(([f, h]) => [f * len, h * w * 0.5])];
  const d = `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')} Z`;
  return (
    <G>
      <Ellipse cx={bx + (tx - bx) * 0.35 * pin.fall} cy={by + 1} rx={w * (0.7 + pin.fall * 0.9)} ry={w * 0.22} fill="#000" opacity={0.3} />
      <G transform={`translate(${bx} ${by}) rotate(${ang})`}>
        <Path d={d} fill="#F7F5F0" stroke="#B9B4AA" strokeWidth={0.6} />
        <Rect x={len * 0.62} y={-w * 0.2} width={len * 0.035} height={w * 0.4} fill="#D42234" />
        <Rect x={len * 0.68} y={-w * 0.19} width={len * 0.035} height={w * 0.38} fill="#D42234" />
        <Path d={`M${len * 0.08} ${-w * 0.12} L${len * 0.9} ${-w * 0.06}`} stroke="#FFFFFF" strokeWidth={Math.max(0.6, w * 0.12)} strokeLinecap="round" opacity={0.85} />
      </G>
    </G>
  );
}

/** The ball: a glossy swirl with finger holes that roll over the top as it goes. */
function BallArt({ x, y, z, P, c, roll: rolled }: { x: number; y: number; z: number; P: View3['at']; c: (typeof BALLS)[number]; roll: number }) {
  const [cx, cy, s] = P(x, y, z);
  const [, floorY] = P(x, y, 0);
  const r = BALL_R * s;
  const phase = rolled / BALL_R;
  const front = Math.cos(phase);
  const id = `ball-${c.ink.slice(1)}`;
  return (
    <G>
      <Ellipse cx={cx} cy={floorY} rx={r * 0.95} ry={r * 0.28} fill="#000" opacity={0.35} />
      <Defs>
        <RadialGradient id={id} cx="35%" cy="30%" r="80%">
          <Stop offset="0" stopColor={c.a} />
          <Stop offset="1" stopColor={c.b} />
        </RadialGradient>
      </Defs>
      <Circle cx={cx} cy={cy} r={r} fill={`url(#${id})`} />
      <Path d={`M${cx - r * 0.8} ${cy + r * 0.1} Q${cx - r * 0.1} ${cy - r * 0.6} ${cx + r * 0.75} ${cy - r * 0.15}`} stroke="#FFFFFF" strokeOpacity={0.22} strokeWidth={r * 0.16} fill="none" />
      <Path d={`M${cx - r * 0.6} ${cy + r * 0.55} Q${cx + r * 0.1} ${cy + r * 0.1} ${cx + r * 0.8} ${cy + r * 0.35}`} stroke="#000000" strokeOpacity={0.18} strokeWidth={r * 0.14} fill="none" />
      {front > -0.2 &&
        [
          [-0.22, 0],
          [0.22, 0],
          [0, 0.42],
        ].map(([hx, hy], i) => (
          <Ellipse key={i} cx={cx + hx * r} cy={cy + (Math.sin(phase) * 0.55 + hy * front) * r * 0.8} rx={r * 0.11} ry={r * 0.11 * Math.max(0.2, front)} fill="#0A0A0A" opacity={0.85} />
        ))}
      <Ellipse cx={cx - r * 0.35} cy={cy - r * 0.45} rx={r * 0.34} ry={r * 0.2} fill="#FFFFFF" opacity={0.45} />
    </G>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#06070C' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  sheet: { flex: 1, justifyContent: 'center', gap: 6, paddingHorizontal: 8, paddingBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 10, paddingVertical: 4, paddingHorizontal: 6 },
  who: { width: 58, flexDirection: 'row', alignItems: 'center', gap: 4 },
  frames: { flex: 1, flexDirection: 'row' },
  frame: { flex: 1, borderLeftWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.25)', paddingBottom: 2 },
  marks: { flexDirection: 'row', justifyContent: 'flex-end', height: 14 },
  mark: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  markBox: { borderLeftWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.25)' },
  banner: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bannerText: { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  embeddedBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, height: 54 },
});
