import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { GameLogo } from '@/components/game-logo';
import { GameTop, GoLiveButton, PlayerChip, ResultSheet, useTurnChime } from '@/components/game-ui';
import { Button, Chips, Txt } from '@/components/ui';
import { bots, difficulties, type Difficulty } from '@/data/bots';
import { me } from '@/data/sample';
import {
  BALL_R,
  BALLS,
  basketballBot,
  BOARD,
  createBasketball,
  flight,
  isMoneyBall,
  nextBall,
  ptsLabel,
  RACK_DIST,
  RACKS,
  RELEASE_H,
  RIM,
  shoot,
  shooterX,
  total,
  type BasketballAction,
  type BasketballState,
  type Flight,
} from '@/lib/games/basketball';
import { newSeed } from '@/lib/games/rng';
import { resultFor, useReportResult } from '@/lib/game-results';
import { haptics } from '@/lib/haptics';
import { useSecondsLeft, type OnlineTable } from '@/lib/match';
import { playLoop, playSound } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { fonts, palettes } from '@/theme';

const palette = palettes.dark;
const SKILL: Record<Difficulty, number> = { Easy: 0, Medium: 0.55, Hard: 1 };
const KITS = [
  { shirt: '#F6D446', trim: '#121212', shorts: '#F6D446' },
  { shirt: '#E5243F', trim: '#FFFFFF', shorts: '#B81A30' },
  { shirt: '#2F7FE0', trim: '#FFFFFF', shorts: '#1F5DB0' },
  { shirt: '#2FA35B', trim: '#FFFFFF', shorts: '#1E7A42' },
];
const SKIN = '#8A5A3C';
const SKIN_DARK = '#6E452D';
const G_ = 9.81;

export default function BasketballScreen() {
  return (
    <AlwaysDark>
      <Basketball />
    </AlwaysDark>
  );
}

type Anim = { key: number; seat: number; rack: number; ball: number; flight: Flight; points: number; mine: boolean };

/** Basketball Shootout, against the computer or online (and inside a live when `online.embedded`). */
export function Basketball({ online }: { online?: OnlineTable<BasketballState> }) {
  const { width, height } = useWindowDimensions();
  const [level, setLevel] = useState<Difficulty>('Medium');
  const [local, setLocal] = useState<BasketballState | null>(null);
  const source = online?.state ?? local;
  /** What the screen shows: the state as of the last shot that finished flying. */
  const [settled, setSettled] = useState<BasketballState | null>(source);
  const [anim, setAnim] = useState<Anim | null>(null);
  const [banner, setBanner] = useState<{ key: number; text: string; tone: 'good' | 'big' | 'miss' } | null>(null);
  const [sending, setSending] = useState(false);
  /** A flight just finished: show the latest state. */
  const [catchUp, setCatchUp] = useState(false);
  /** Your own online shot, already flown: don't fly it again when the server confirms it. */
  const [pendingMine, setPendingMine] = useState<number | null>(null);
  const watching = !!online?.watching;
  const embedded = online?.embedded;
  const secondsLeft = useSecondsLeft(online?.deadline ?? null);

  const players = online ? online.seats.map((s) => ({ id: s.person.id, name: s.person.name, initial: s.person.initial, avatar: s.person.avatar ?? undefined })) : [me, bots[2]];
  const names = players.map((p, i) => (i === 0 && !watching ? 'You' : p.name));

  // A new shot arrived (yours, the computer's, or another player's online): fly it. Worked out
  // while rendering, so the screen never shows a score before its ball has landed.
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
        setAnim({ key: source.count, seat: last.seat, rack: last.rack, ball: last.ball, flight: flight(last.rack, last.vx, last.vy), points: last.points, mine: false });
      } else setSettled(source);
    }
  }
  const view = settled && source && settled.count <= source.count ? settled : source;

  // The crowd, under the whole game.
  const live = !!view && view.winner === undefined;
  useEffect(() => {
    if (!live || embedded) return;
    return playLoop('pen-crowd', 0.22);
  }, [live, embedded]);

  /** Called when a flight has finished playing. */
  const landed = () => {
    setAnim(null);
    setCatchUp(true);
  };

  // The computer's shots, one at a time, once the last ball has landed.
  useEffect(() => {
    if (online || !local || anim || !settled || settled.count !== local.count) return;
    if (local.winner !== undefined || local.turn === 0) return;
    const t = setTimeout(() => setLocal((g) => (g ? shoot(g, g.turn, basketballBot(g, g.turn, SKILL[level])) : g)), 850);
    return () => clearTimeout(t);
  }, [online, local, anim, settled, level]);

  const winner = view?.winner;
  useReportResult('basketball', online ? null : resultFor(winner === undefined ? undefined : winner === -1 ? 'draw' : winner));
  const myTurn = !!view && !watching && view.turn === 0 && view.winner === undefined && !anim && !sending && (!source || source.count === view.count);
  useTurnChime(myTurn, !!online);

  const take = (a: BasketballAction) => {
    if (!view || !myTurn) return;
    haptics.tap();
    if (!online) {
      setLocal((g) => (g ? shoot(g, 0, a) : g));
      return;
    }
    // Online: fly it straight away; the server's answer lands the same way.
    const { rack, ball } = nextBall(view, 0);
    const f = flight(rack, a.vx, a.vy);
    setAnim({ key: view.count + 1, seat: 0, rack, ball, flight: f, points: f.made ? (isMoneyBall(ball) ? 2 : 1) : 0, mine: true });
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
        <Arena width={width} height={height} />
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Basketball Shootout" subtitle="You vs the computer" right={<GoLiveButton game="basketball" computers={1} />} />
          <View style={styles.setup}>
            <GameLogo id="basketball" size={120} />
            <Txt size={30} weight="display" color={palette.white} style={{ textAlign: 'center', marginTop: 14 }}>
              Basketball Shootout
            </Txt>
            <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 310 }}>
              Five racks of five balls, each a step further out. The last ball of every rack is the money ball: it counts double. Pull back, aim the arc, let go.
            </Txt>
            <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)" style={{ marginTop: 18 }}>
              Computer
            </Txt>
            <Chips options={difficulties} value={level} onChange={setLevel} />
          </View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Button
              label="Start shootout"
              size="lg"
              block
              haptic={false}
              onPress={() => {
                haptics.press();
                playSound('b-buzzer', 0.5);
                const g = createBasketball(2, newSeed());
                setSettled(g);
                setLocal(g);
              }}
            />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const shooter = anim ? anim.seat : view.winner === undefined ? view.turn : 0;
  const at = anim ? { rack: anim.rack, ball: anim.ball } : nextBall(view, shooter);
  const rack = Math.min(at.rack, RACKS - 1);
  const totals = view.shots.map(total);
  const clock = online && secondsLeft !== null && view.winner === undefined && secondsLeft <= 20 ? ` · ${secondsLeft}s` : '';
  const status =
    view.winner !== undefined
      ? view.winner === -1
        ? 'All square'
        : `${names[view.winner]} ${view.winner === 0 && !watching ? 'win' : 'wins'}`
      : anim
        ? ' '
        : myTurn
          ? `Rack ${rack + 1} · ${RACK_DIST[rack]} m · pull back and let go`
          : `${names[view.turn]} is shooting…${clock}`;

  const sceneW = embedded ? embedded.width : width;
  const sceneH = embedded ? embedded.height - 54 : Math.min(height * 0.56, width * 1.05);

  const court = (
    <Court
      width={sceneW}
      height={sceneH}
      rack={rack}
      kit={KITS[shooter % KITS.length]}
      anim={anim}
      canShoot={myTurn}
      onShoot={take}
      onLanded={landed}
      onEvent={(kind, a) => {
        if (kind === 'made') {
          const money = isMoneyBall(a.ball);
          const big = a.flight.swish || money;
          setBanner({ key: a.key, text: money ? 'MONEY BALL +2' : a.flight.swish ? 'SWISH!' : 'BUCKET!', tone: big ? 'big' : 'good' });
          if (big && !embedded) playSound('pen-cheer', 0.45);
          if (a.seat === 0 && !watching) haptics.success();
        } else if (kind === 'miss') setBanner({ key: a.key, text: 'Miss', tone: 'miss' });
      }}
      banner={banner}
    />
  );

  const racks = <RackRow shots={view.shots[shooter]} live={view.winner === undefined} />;

  if (embedded) {
    return (
      <View style={{ width: embedded.width, height: embedded.height }}>
        {court}
        <View style={styles.embeddedBar}>
          {racks}
          <Txt size={12} weight="bold" color={palette.white} numberOfLines={1} style={{ flexShrink: 1 }}>
            {status}
          </Txt>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Arena width={width} height={height} />
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title="Basketball Shootout" subtitle={online ? 'Online match' : `You vs the computer · ${level}`} onClose={online?.onLeave} right={online ? undefined : <GoLiveButton game="basketball" computers={1} />} />
        <View style={styles.chips}>
          {players.map((p, seat) => (
            <PlayerChip key={p.id} person={p} you={seat === 0 && !watching} cpu={!online ? seat > 0 : online.seats[seat]?.bot} active={view.turn === seat && view.winner === undefined}>
              <Txt size={11} weight="bold" color={KITS[seat % KITS.length].shirt}>
                {ptsLabel(totals[seat])} · rack {Math.min(RACKS, Math.floor(view.shots[seat].length / BALLS) + 1)}
              </Txt>
            </PlayerChip>
          ))}
        </View>
        {court}
        <View style={styles.bottom}>
          {racks}
          <Txt size={16} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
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
        standings={players.map((p, i) => ({ person: p, you: i === 0 && !watching, label: ptsLabel(totals[i]) })).sort((a, b) => Number(b.label.split(' ')[0]) - Number(a.label.split(' ')[0]))}
        onAgain={online ? online.rematch : () => setLocal(null)}
        againLabel={online ? 'Rematch' : 'New shootout'}
      />
    </View>
  );
}

/** The five balls of each rack: made, missed, still to shoot; the money ball in its colours. */
function RackRow({ shots, live }: { shots: number[]; live: boolean }) {
  const rack = Math.min(RACKS - 1, Math.floor(shots.length / BALLS));
  const inRack = shots.slice(rack * BALLS, rack * BALLS + BALLS);
  return (
    <View style={styles.rackRow}>
      {Array.from({ length: BALLS }, (_, b) => {
        const done = inRack[b];
        const money = isMoneyBall(b);
        return (
          <View key={b} style={[styles.rackBall, { opacity: done === undefined ? (live ? 1 : 0.4) : 1 }]}>
            <Svg width={22} height={22} viewBox="-12 -12 24 24">
              <BallArt r={10} money={money} dim={done === 0} />
              {done === 0 && <Path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" />}
              {done !== undefined && done > 0 && <Circle r={11} fill="none" stroke="#7CE3A6" strokeWidth={2} />}
            </Svg>
          </View>
        );
      })}
    </View>
  );
}

/** A basketball: orange leather with seams, lit from the top left. The money ball is red, white and blue. */
function BallArt({ r, money, dim, spin = 0 }: { r: number; money?: boolean; dim?: boolean; spin?: number }) {
  const id = money ? 'bb-money' : dim ? 'bb-dim' : 'bb';
  const base = dim ? ['#9A8F88', '#5E5752'] : money ? ['#FFFFFF', '#2F5FD0'] : ['#FFA45C', '#C9561A'];
  return (
    <G>
      <Defs>
        <RadialGradient id={id} cx="35%" cy="30%" r="80%">
          <Stop offset="0" stopColor={base[0]} />
          <Stop offset="1" stopColor={base[1]} />
        </RadialGradient>
      </Defs>
      <Circle r={r} fill={`url(#${id})`} />
      {money && <Path d={`M${-r} ${-r * 0.2} A${r} ${r} 0 0 1 ${r} ${-r * 0.2} Z`} fill="#E5243F" opacity={0.92} />}
      <G transform={`rotate(${spin})`}>
        <Line x1={-r} y1={0} x2={r} y2={0} stroke="#2A1408" strokeWidth={r * 0.09} />
        <Line x1={0} y1={-r} x2={0} y2={r} stroke="#2A1408" strokeWidth={r * 0.09} />
        <Path d={`M${-r * 0.7} ${-r * 0.72} Q${-r * 0.2} 0 ${-r * 0.7} ${r * 0.72}`} stroke="#2A1408" strokeWidth={r * 0.09} fill="none" />
        <Path d={`M${r * 0.7} ${-r * 0.72} Q${r * 0.2} 0 ${r * 0.7} ${r * 0.72}`} stroke="#2A1408" strokeWidth={r * 0.09} fill="none" />
      </G>
      <Ellipse cx={-r * 0.35} cy={-r * 0.42} rx={r * 0.38} ry={r * 0.22} fill="#FFFFFF" opacity={0.28} />
    </G>
  );
}

/** The arena around everything: dark stands, a lit crowd and spotlights. */
function Arena({ width, height }: { width: number; height: number }) {
  const [crowd] = useState(() =>
    Array.from({ length: 150 }, (_, i) => {
      const r = (n: number) => (((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1) + 1) % 1;
      return { x: r(1), y: r(2), s: 0.6 + r(3) * 0.6, c: ['#E5243F', '#F6D446', '#FFFFFF', '#2F7FE0', '#3B3F4A', '#5A4038'][Math.floor(r(4) * 6)] };
    }),
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="arena" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0A0D1A" />
            <Stop offset="0.55" stopColor="#141A30" />
            <Stop offset="1" stopColor="#07080D" />
          </LinearGradient>
          <LinearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.22" />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#arena)" />
        {crowd.map((p, i) => (
          <Circle key={i} cx={p.x * width} cy={height * (0.12 + p.y * 0.28)} r={2.6 * p.s} fill={p.c} opacity={0.18 + p.y * 0.25} />
        ))}
        {[0.18, 0.5, 0.82].map((x, i) => (
          <Polygon key={i} points={`${x * width - 6},0 ${x * width + 6},0 ${x * width + 90},${height * 0.75} ${x * width - 90},${height * 0.75}`} fill="url(#beam)" />
        ))}
      </Svg>
    </View>
  );
}

type Pose = 'set' | 'shoot' | 'follow';
type Joints = { hip: number[]; knee: number[]; foot: number[]; knee2: number[]; foot2: number[]; sh: number[]; elbow: number[]; hand: number[]; elbow2: number[]; hand2: number[]; jump: number };
/** Joint positions in metres from the shooter's feet, facing right. */
const POSES: Record<Pose, Joints> = {
  set: { hip: [0, 0.92], knee: [0.17, 0.5], foot: [0.04, 0.04], knee2: [0.08, 0.48], foot2: [-0.14, 0.04], sh: [0.04, 1.44], elbow: [0.24, 1.3], hand: [0.22, 1.62], elbow2: [0.16, 1.24], hand2: [0.3, 1.52], jump: 0 },
  shoot: { hip: [0, 0.98], knee: [0.07, 0.52], foot: [0.03, 0.06], knee2: [0.02, 0.5], foot2: [-0.06, 0.05], sh: [0.04, 1.48], elbow: [0.16, 1.78], hand: [0.25, 2.08], elbow2: [0.2, 1.7], hand2: [0.31, 1.94], jump: 0.26 },
  follow: { hip: [0, 0.98], knee: [0.07, 0.52], foot: [0.03, 0.06], knee2: [0.02, 0.5], foot2: [-0.06, 0.05], sh: [0.04, 1.48], elbow: [0.17, 1.8], hand: [0.31, 2.04], elbow2: [0.22, 1.72], hand2: [0.36, 1.86], jump: 0.18 },
};

type CourtProps = {
  width: number;
  height: number;
  rack: number;
  kit: (typeof KITS)[number];
  anim: Anim | null;
  canShoot: boolean;
  onShoot: (a: BasketballAction) => void;
  onLanded: () => void;
  onEvent: (kind: 'made' | 'miss', a: Anim) => void;
  banner: { key: number; text: string; tone: 'good' | 'big' | 'miss' } | null;
};

/** The court side-on: shooter, ball, hoop. Pull back anywhere on it to aim; let go to shoot. */
function Court({ width, height, rack, kit, anim, canShoot, onShoot, onLanded, onEvent, banner }: CourtProps) {
  const feetX = shooterX(rack);
  const left = feetX - 1.1;
  const right = 1.45;
  const k = Math.min(width / (right - left), (height - 34) / 4.7);
  const floorY = height - 30;
  const sx = (x: number) => (x - left) * k + (width - (right - left) * k) / 2;
  const sy = (y: number) => floorY - y * k;
  const [aim, setAim] = useState<{ x0: number; y0: number; x: number; y: number } | null>(null);
  const [poseAt, setPoseAt] = useState<{ key: number; pose: Pose }>({ key: -1, pose: 'set' });
  // A new shot starts in the shooting pose; timers move it on.
  const pose: Pose = anim && poseAt.key !== anim.key ? 'shoot' : poseAt.pose;
  const [t] = useState(() => new Animated.Value(0));
  const [net] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(0));

  // Fly the ball along its recorded path; sounds and the net at the moments they happen.
  useEffect(() => {
    if (!anim) return;
    const f = anim.flight;
    const key = anim.key;
    t.setValue(0);
    const timers: ReturnType<typeof setTimeout>[] = [setTimeout(() => setPoseAt({ key, pose: 'follow' }), 180), setTimeout(() => setPoseAt({ key, pose: 'set' }), 900)];
    for (const e of f.events) {
      timers.push(
        setTimeout(() => {
          if (e.kind === 'rim') playSound('b-rim', 0.7);
          else if (e.kind === 'board') playSound('b-board', 0.7);
          else if (e.kind === 'floor') playSound('b-bounce', 0.6);
          else if (e.kind === 'net') {
            playSound('b-swish', 0.8);
            net.setValue(0);
            Animated.sequence([Animated.timing(net, { toValue: 1, duration: 140, useNativeDriver: true }), Animated.spring(net, { toValue: 0, friction: 3, tension: 120, useNativeDriver: true })]).start();
            onEvent('made', anim);
          }
        }, e.t * 1000),
      );
    }
    if (!f.made) timers.push(setTimeout(() => onEvent('miss', anim), Math.min(f.ms - 300, 1500)));
    Animated.timing(t, { toValue: 1, duration: f.ms, easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setTimeout(onLanded, 350);
    });
    return () => timers.forEach(clearTimeout);
    // Only a new shot restarts this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim?.key]);

  useEffect(() => {
    if (!banner) return;
    pop.setValue(0);
    Animated.sequence([Animated.spring(pop, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }), Animated.delay(700), Animated.timing(pop, { toValue: 0, duration: 250, useNativeDriver: true })]).start();
  }, [banner, pop]);

  /** The shot your drag describes: pull back (down and left) to throw up and right. */
  const shotFrom = (a: { x0: number; y0: number; x: number; y: number }) => {
    const wx = a.x0 - a.x;
    const wy = a.y - a.y0;
    const len = Math.sqrt(wx * wx + wy * wy);
    if (len < 18 || wx <= 0 || wy <= 0) return null;
    const power = Math.min(1, len / (width * 0.42));
    const speed = 5 + power * 7.5;
    return { vx: (wx / len) * speed, vy: (wy / len) * speed, power };
  };
  const shot = aim && shotFrom(aim);

  const pt = (e: GestureResponderEvent) => ({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY });
  const [rx, ry] = [feetX + 0.28, RELEASE_H];

  // The aiming arc: only the first part of the flight, so it still takes a good eye.
  const arc: number[][] = [];
  if (shot) for (let i = 1; i <= 9; i++) {
    const tt = i * 0.05;
    arc.push([sx(rx + shot.vx * tt), sy(ry + shot.vy * tt - (G_ * tt * tt) / 2)]);
  }

  // The ball's path on screen, for the native animation.
  const path = anim?.flight.path ?? [];
  const n = path.length / 2;
  const input = n > 1 ? Array.from({ length: n }, (_, i) => i / (n - 1)) : [0, 1];
  const xs = n > 1 ? Array.from({ length: n }, (_, i) => sx(path[i * 2])) : [0, 0];
  const ys = n > 1 ? Array.from({ length: n }, (_, i) => sy(path[i * 2 + 1])) : [0, 0];
  const br = BALL_R * k;
  const j = POSES[pose];
  const W = (p: number[], jump = j.jump): [number, number] => [sx(feetX + p[0]), sy(p[1] + jump)];
  const holding = !anim && canShoot;
  const handBall = W([j.hand[0] + 0.07, j.hand[1] + 0.1]);

  return (
    <View
      // No text selection while dragging: on the web it would cancel the drag.
      style={{ width, height, userSelect: 'none' }}
      onStartShouldSetResponder={() => canShoot}
      onMoveShouldSetResponder={() => canShoot}
      onResponderGrant={(e) => {
        const p = pt(e);
        setAim({ x0: p.x, y0: p.y, x: p.x, y: p.y });
      }}
      onResponderMove={(e) => {
        const p = pt(e);
        setAim((a) => (a ? { ...a, x: p.x, y: p.y } : a));
      }}
      onResponderRelease={() => {
        if (shot) onShoot({ type: 'shoot', vx: shot.vx, vy: shot.vy });
        setAim(null);
      }}
      onResponderTerminate={() => setAim(null)}
      accessibilityLabel="Court: pull back and let go to shoot">
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#C98A4B" />
            <Stop offset="1" stopColor="#7A4A22" />
          </LinearGradient>
          <LinearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.38" />
            <Stop offset="1" stopColor="#BFD8FF" stopOpacity="0.12" />
          </LinearGradient>
          <LinearGradient id="pad" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#1B2A52" />
            <Stop offset="1" stopColor="#0E1630" />
          </LinearGradient>
        </Defs>
        {/* LED ribbon */}
        <Rect x={0} y={4} width={width} height={20} fill="#05070C" opacity={0.85} />
        <SvgText x={width / 2} y={19} fontSize={12} fontFamily={fonts.displayHeavy} fill="#F6D446" textAnchor="middle" letterSpacing={3}>
          YAPLIVE · SHOOTOUT · RACK {rack + 1}
        </SvgText>
        {/* floor with boards */}
        <Rect x={0} y={floorY} width={width} height={height - floorY} fill="url(#floor)" />
        {Array.from({ length: 14 }, (_, i) => (
          <Line key={i} x1={(i / 13) * width} y1={floorY} x2={(i / 13) * width * 1.2 - width * 0.1} y2={height} stroke="#5A3416" strokeOpacity={0.35} strokeWidth={1} />
        ))}
        <Line x1={0} y1={floorY + 0.5} x2={width} y2={floorY + 0.5} stroke="#FFE3B8" strokeOpacity={0.5} strokeWidth={1} />
        {/* the spot this rack is shot from */}
        <Ellipse cx={sx(feetX)} cy={floorY + 6} rx={k * 0.45} ry={4} fill="none" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={2} />
        {/* stanchion and its padding */}
        <Rect x={sx(BOARD.x + 0.55)} y={sy(3.4)} width={k * 0.14} height={floorY - sy(3.4)} fill="#2A2F3A" />
        <Path d={`M${sx(BOARD.x + 0.05)} ${sy(3.35)} H${sx(BOARD.x + 0.62)}`} stroke="#3A404C" strokeWidth={k * 0.09} />
        <Rect x={sx(BOARD.x + 0.35)} y={sy(1.1)} width={k * 0.6} height={floorY - sy(1.1)} rx={6} fill="url(#pad)" />
        {/* backboard, a little turned towards us */}
        <Polygon
          points={`${sx(BOARD.x)},${sy(BOARD.top)} ${sx(BOARD.x + 0.32)},${sy(BOARD.top + 0.08)} ${sx(BOARD.x + 0.32)},${sy(BOARD.bottom - 0.08)} ${sx(BOARD.x)},${sy(BOARD.bottom)}`}
          fill="url(#glass)"
          stroke="#FFFFFF"
          strokeWidth={2}
        />
        <Polygon
          points={`${sx(BOARD.x + 0.05)},${sy(3.5)} ${sx(BOARD.x + 0.17)},${sy(3.52)} ${sx(BOARD.x + 0.17)},${sy(3.04)} ${sx(BOARD.x + 0.05)},${sy(3.02)}`}
          fill="none"
          stroke="#E5243F"
          strokeWidth={1.6}
        />
        {/* back half of the rim */}
        <Path d={`M${sx(-RIM.r)} ${sy(RIM.y)} A${RIM.r * k} ${k * 0.05} 0 0 1 ${sx(RIM.r)} ${sy(RIM.y)}`} stroke="#B23A12" strokeWidth={2.4} fill="none" />
        <Line x1={sx(RIM.r)} y1={sy(RIM.y)} x2={sx(BOARD.x)} y2={sy(RIM.y + 0.02)} stroke="#B23A12" strokeWidth={2.6} />
        {/* shooter */}
        <Shooter W={W} j={j} kit={kit} k={k} />
        {holding && (
          <G transform={`translate(${handBall[0]} ${handBall[1]})`}>
            <BallArt r={br} />
          </G>
        )}
        {/* aim */}
        {shot &&
          arc.map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={3.2 - i * 0.2} fill="#FFFFFF" opacity={0.85 - i * 0.08} />)}
        {shot && (
          <G transform={`translate(${handBall[0]} ${handBall[1]})`}>
            <Circle r={br + 7} fill="none" stroke="#2A2F3A" strokeWidth={4} />
            <Path
              d={`M0 ${-(br + 7)} A${br + 7} ${br + 7} 0 ${shot.power > 0.5 ? 1 : 0} 1 ${(br + 7) * Math.sin(shot.power * Math.PI * 2 - 0.001)} ${-(br + 7) * Math.cos(shot.power * Math.PI * 2 - 0.001)}`}
              stroke={shot.power > 0.85 ? '#E5243F' : '#F6D446'}
              strokeWidth={4}
              fill="none"
              strokeLinecap="round"
            />
          </G>
        )}
      </Svg>

      {/* the ball in flight, its shadow on the floor, and the front of the rim and net over it */}
      {anim && n > 1 && (
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.abs,
              {
                left: 0,
                top: floorY - 4,
                width: br * 2.2,
                height: 8,
                marginLeft: -br * 1.1,
                borderRadius: 8,
                backgroundColor: 'rgba(0,0,0,0.4)',
                transform: [{ translateX: t.interpolate({ inputRange: input, outputRange: xs }) }],
              },
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.abs,
              {
                left: -br,
                top: -br,
                transform: [
                  { translateX: t.interpolate({ inputRange: input, outputRange: xs }) },
                  { translateY: t.interpolate({ inputRange: input, outputRange: ys }) },
                  { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-900deg'] }) },
                ],
              },
            ]}>
            <Svg width={br * 2} height={br * 2} viewBox={`${-br} ${-br} ${br * 2} ${br * 2}`}>
              <BallArt r={br} money={isMoneyBall(anim.ball)} />
            </Svg>
          </Animated.View>
        </>
      )}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill]}>
        <Svg width={width} height={height}>
          <Path d={`M${sx(-RIM.r)} ${sy(RIM.y)} A${RIM.r * k} ${k * 0.05} 0 0 0 ${sx(RIM.r)} ${sy(RIM.y)}`} stroke="#F05A1A" strokeWidth={3} fill="none" />
        </Svg>
      </View>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.abs,
          {
            left: sx(-RIM.r),
            top: sy(RIM.y),
            width: RIM.r * 2 * k,
            height: k * 0.48,
            transform: [{ translateY: -k * 0.24 }, { scaleY: net.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }, { translateY: k * 0.24 }],
          },
        ]}>
        <Svg width={RIM.r * 2 * k} height={k * 0.48} viewBox="0 0 100 100">
          {[0, 20, 40, 60, 80, 100].map((x, i) => (
            <Line key={`a${i}`} x1={x} y1={0} x2={22 + x * 0.56} y2={100} stroke="#FFFFFF" strokeOpacity={0.85} strokeWidth={2.2} />
          ))}
          {[0, 20, 40, 60, 80, 100].map((x, i) => (
            <Line key={`b${i}`} x1={x} y1={0} x2={22 + (100 - x) * 0.56} y2={100} stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={1.6} />
          ))}
          {[33, 66].map((y) => (
            <Line key={y} x1={y * 0.22} y1={y} x2={100 - y * 0.22} y2={y} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1.4} />
          ))}
        </Svg>
      </Animated.View>

      {banner && (
        <Animated.View
          key={banner.key}
          pointerEvents="none"
          style={[
            styles.banner,
            {
              top: sy(RIM.y + 1.1),
              opacity: pop,
              transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }],
            },
          ]}>
          <Txt size={banner.tone === 'big' ? 30 : 24} weight="displayHeavy" color={banner.tone === 'miss' ? 'rgba(255,255,255,0.75)' : banner.tone === 'big' ? '#F6D446' : '#FFFFFF'} style={styles.bannerText}>
            {banner.text}
          </Txt>
        </Animated.View>
      )}
    </View>
  );
}

/** The shooter, side-on and facing the hoop. */
function Shooter({ W, j, kit, k }: { W: (p: number[], jump?: number) => [number, number]; j: Joints; kit: (typeof KITS)[number]; k: number }) {
  const L = (a: number[], b: number[], c: string, w: number) => {
    const [x1, y1] = W(a);
    const [x2, y2] = W(b);
    return <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={w * k} strokeLinecap="round" />;
  };
  const [hx, hy] = W([j.sh[0] + 0.04, j.sh[1] + 0.25]);
  const [fx, fy] = W(j.foot);
  const [f2x, f2y] = W(j.foot2);
  const [gx] = W([0, 0], 0);
  return (
    <G>
      <Ellipse cx={gx} cy={W([0, 0], 0)[1] + 2} rx={0.42 * k} ry={0.05 * k} fill="#000" opacity={0.35} />
      {/* far side, in shade */}
      {L(j.hip, j.knee2, SKIN_DARK, 0.13)}
      {L(j.knee2, j.foot2, SKIN_DARK, 0.11)}
      <Ellipse cx={f2x + 0.05 * k} cy={f2y} rx={0.14 * k} ry={0.055 * k} fill="#1A1A1A" />
      {L(j.sh, j.elbow2, SKIN_DARK, 0.09)}
      {L(j.elbow2, j.hand2, SKIN_DARK, 0.08)}
      {/* body */}
      {L(j.hip, [j.hip[0] + 0.05, j.hip[1] - 0.26], kit.shorts, 0.26)}
      {L(j.hip, j.sh, kit.shirt, 0.27)}
      {L([j.hip[0], j.hip[1] + 0.14], [j.sh[0], j.sh[1] - 0.05], kit.trim, 0.02)}
      {/* near side */}
      {L(j.hip, j.knee, SKIN, 0.14)}
      {L(j.knee, j.foot, SKIN, 0.12)}
      {L([j.knee[0] + (j.foot[0] - j.knee[0]) * 0.65, j.knee[1] + (j.foot[1] - j.knee[1]) * 0.65], j.foot, '#FFFFFF', 0.12)}
      <Ellipse cx={fx + 0.05 * k} cy={fy} rx={0.15 * k} ry={0.06 * k} fill="#141414" />
      {L(j.sh, j.elbow, SKIN, 0.1)}
      {L(j.elbow, j.hand, SKIN, 0.09)}
      <Circle cx={hx} cy={hy} r={0.13 * k} fill={SKIN} />
      <Path d={`M${hx - 0.13 * k} ${hy - 0.01 * k} A${0.13 * k} ${0.13 * k} 0 0 1 ${hx + 0.13 * k} ${hy - 0.01 * k} Q${hx} ${hy - 0.08 * k} ${hx - 0.13 * k} ${hy - 0.01 * k} Z`} fill="#141010" />
      <Rect x={hx - 0.13 * k} y={hy - 0.05 * k} width={0.26 * k} height={0.03 * k} fill={kit.shirt} />
    </G>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#07080D' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 8, marginBottom: 6 },
  bottom: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 16 },
  rackRow: { flexDirection: 'row', gap: 6 },
  rackBall: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  abs: { position: 'absolute' },
  banner: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bannerText: { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  embeddedBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, height: 54 },
});
