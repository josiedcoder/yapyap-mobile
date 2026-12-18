import { useEffect, useState } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { GameLogo } from '@/components/game-logo';
import { GameTop, GoLiveButton, PlayerChip, ResultSheet, useTurnChime } from '@/components/game-ui';
import { Button, Chips, Txt } from '@/components/ui';
import { bots, difficulties, type Difficulty } from '@/data/bots';
import { me, type Person } from '@/data/sample';
import {
  canPlace,
  createPool,
  groupOf,
  HEAD,
  isStripe,
  L,
  MAX_SPEED,
  POCKETS,
  poolBot,
  R,
  shootPool,
  simulate,
  targets,
  W,
  type PoolAction,
  type PoolShot,
  type PoolState,
  type Pt,
} from '@/lib/games/pool';
import { newSeed } from '@/lib/games/rng';
import { resultFor, useReportResult } from '@/lib/game-results';
import { haptics } from '@/lib/haptics';
import { useSecondsLeft, type OnlineTable } from '@/lib/match';
import { playLoop, playSound } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';

const palette = palettes.dark;
const SKILL: Record<Difficulty, number> = { Easy: 0, Medium: 0.55, Hard: 1 };
/** Ball colours, 1 to 8; 9 to 15 are the same colours striped. */
const COLORS = ['#FFFFFF', '#F5C518', '#1F4FD8', '#D92B2B', '#6B2FB3', '#F07A1A', '#1E8F4E', '#7A1F2B', '#111111'];
const colorOf = (b: number) => COLORS[b > 8 ? b - 8 : b];
const FELT = '#0E6E4E';

export default function PoolScreen() {
  return (
    <AlwaysDark>
      <Pool />
    </AlwaysDark>
  );
}

type Anim = { key: number; seat: number; start: (Pt | null)[]; shot: PoolShot; foul: string | null; note: string | null; potted: number[]; mine: boolean };
type Banner = { key: number; text: string; tone: 'big' | 'good' | 'miss' };

/** Pool (8-ball), against the computer or online (and inside a live when `online.embedded`). */
export function Pool({ online }: { online?: OnlineTable<PoolState> }) {
  const { width, height } = useWindowDimensions();
  const [level, setLevel] = useState<Difficulty>('Medium');
  const [local, setLocal] = useState<PoolState | null>(null);
  const source = online?.state ?? local;
  const [settled, setSettled] = useState<PoolState | null>(source);
  const [anim, setAnim] = useState<Anim | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [sending, setSending] = useState(false);
  const [catchUp, setCatchUp] = useState(false);
  const [pendingMine, setPendingMine] = useState<number | null>(null);
  const watching = !!online?.watching;
  const embedded = online?.embedded;
  const secondsLeft = useSecondsLeft(online?.deadline ?? null);

  const players: Person[] = online ? online.seats.map((s) => ({ id: s.person.id, name: s.person.name, initial: s.person.initial, avatar: s.person.avatar ?? undefined })) : [me, bots[0]];
  const names = players.map((p, i) => (i === 0 && !watching ? 'You' : p.name));

  // A new shot arrived: play it. Worked out while rendering, so the balls never jump ahead.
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
        const balls = last.balls.slice();
        balls[0] = last.cue;
        setAnim({ key: source.count, seat: last.seat, start: balls, shot: simulate(balls, last.vx, last.vy), foul: last.foul, note: last.note, potted: last.potted, mine: false });
      } else setSettled(source);
    }
  }
  const view = settled && source && settled.count <= source.count ? settled : source;

  const live = !!view && view.winner === undefined;
  useEffect(() => {
    if (!live || embedded) return;
    return playLoop('pen-crowd', 0.07);
  }, [live, embedded]);

  const landed = () => {
    setAnim(null);
    setCatchUp(true);
  };

  useEffect(() => {
    if (online || !local || anim || !settled || settled.count !== local.count) return;
    if (local.winner !== undefined || local.turn === 0) return;
    const t = setTimeout(() => setLocal((g) => (g ? shootPool(g, g.turn, poolBot(g, g.turn, SKILL[level])) : g)), 1000);
    return () => clearTimeout(t);
  }, [online, local, anim, settled, level]);

  const winner = view?.winner;
  useReportResult('pool', online ? null : resultFor(winner === undefined ? undefined : winner === -1 ? 'draw' : winner));
  const myTurn = !!view && !watching && view.turn === 0 && view.winner === undefined && !anim && !sending && (!source || source.count === view.count);
  useTurnChime(myTurn, !!online);

  const take = (a: PoolAction) => {
    if (!view || !myTurn) return;
    if (!online) {
      setLocal((g) => (g ? shootPool(g, 0, a) : g));
      return;
    }
    const next = shootPool(view, 0, a);
    if (next === view || !next.last) return;
    const balls = next.last.balls.slice();
    balls[0] = next.last.cue;
    setAnim({ key: view.count + 1, seat: 0, start: balls, shot: simulate(balls, next.last.vx, next.last.vy), foul: next.last.foul, note: next.last.note, potted: next.last.potted, mine: true });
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
        <Room width={width} height={height} />
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Pool" subtitle="You vs the computer" right={<GoLiveButton game="pool" computers={1} />} />
          <View style={styles.setup}>
            <GameLogo id="pool" size={120} />
            <Txt size={30} weight="display" color={palette.white} style={{ textAlign: 'center', marginTop: 14 }}>
              8-Ball Pool
            </Txt>
            <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 320 }}>
              Break, claim solids or stripes, clear your group and sink the 8. Drag on the table to aim, pull the cue on the right to shoot. A foul hands your opponent the cue ball.
            </Txt>
            <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)" style={{ marginTop: 18 }}>
              Computer
            </Txt>
            <Chips options={difficulties} value={level} onChange={setLevel} />
          </View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Button
              label="Rack 'em"
              size="lg"
              block
              haptic={false}
              onPress={() => {
                haptics.press();
                playSound('p-clack', 0.6);
                const g = createPool(newSeed());
                setSettled(g);
                setLocal(g);
              }}
            />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const clock = online && secondsLeft !== null && view.winner === undefined && secondsLeft <= 20 ? ` · ${secondsLeft}s` : '';
  const status =
    view.winner !== undefined
      ? `${names[view.winner]} ${view.winner === 0 && !watching ? 'win' : 'wins'}`
      : anim
        ? ' '
        : myTurn
          ? view.inHand
            ? view.breakShot
              ? 'Your break · place the cue ball, aim, pull the cue'
              : 'Ball in hand · drag the cue ball, then shoot'
            : 'Drag to aim · pull the cue to shoot'
          : `${names[view.turn]} is shooting…${clock}`;

  const sceneW = embedded ? embedded.width : width;
  const sceneH = embedded ? embedded.height - 54 : Math.min(height * 0.64, width * 1.75);

  const table = (
    <Table
      width={sceneW}
      height={sceneH}
      state={view}
      anim={anim}
      canShoot={myTurn}
      onShoot={take}
      onLanded={landed}
      onDone={(a) => {
        let text = '';
        let tone: Banner['tone'] = 'good';
        const who = names[a.seat];
        if (a.note === '8-ball!') {
          text = '8-BALL!';
          tone = 'big';
        } else if (a.note === '8 too early' || a.note === '8 with a foul') {
          text = a.note === '8 too early' ? '8 too early!' : '8 on a foul!';
          tone = 'miss';
        } else if (a.foul) {
          text = `${a.foul} · ball in hand`;
          tone = 'miss';
        } else if (a.note === 'Solids' || a.note === 'Stripes') {
          text = `${who} ${who === 'You' ? 'take' : 'takes'} ${a.note.toLowerCase()}`;
          tone = 'big';
        } else if (a.note) text = a.note;
        else if (a.potted.some((b) => b !== 0)) text = a.potted.length > 1 ? 'Double!' : 'Pot!';
        if (text) setBanner({ key: a.key, text, tone });
        if (a.note === '8-ball!' && !embedded) playSound('pen-cheer', 0.45);
        if (a.seat === 0 && !watching && !a.foul && a.potted.some((b) => b !== 0)) haptics.success();
      }}
      banner={banner}
    />
  );

  if (embedded) {
    return (
      <View style={{ width: embedded.width, height: embedded.height }}>
        {table}
        <View style={styles.embeddedBar}>
          <Txt size={12} weight="bold" color={palette.white} numberOfLines={1} style={{ flexShrink: 1 }}>
            {status}
          </Txt>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Room width={width} height={height} />
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title="Pool" subtitle={online ? 'Online match' : `You vs the computer · ${level}`} onClose={online?.onLeave} right={online ? undefined : <GoLiveButton game="pool" computers={1} />} />
        <View style={styles.chips}>
          {players.map((p, seat) => {
            const g = groupOf(view, seat);
            const mine = g ? Array.from({ length: 7 }, (_, i) => (g === 'solids' ? i + 1 : i + 9)) : [];
            return (
              <PlayerChip key={p.id} person={p} you={seat === 0 && !watching} cpu={!online ? seat > 0 : online.seats[seat]?.bot} active={view.turn === seat && view.winner === undefined}>
                {g ? (
                  <View style={styles.rackRow}>
                    {mine.map((b) => (
                      <Svg key={b} width={13} height={13} viewBox="-7 -7 14 14" style={{ opacity: view.balls[b] ? 1 : 0.22 }}>
                        <BallArt b={b} r={6} />
                      </Svg>
                    ))}
                  </View>
                ) : (
                  <Txt size={11} weight="bold" color="rgba(255,255,255,0.6)">
                    {view.breakShot ? (view.turn === seat ? 'Breaking' : 'Waiting') : 'Open table'}
                  </Txt>
                )}
              </PlayerChip>
            );
          })}
        </View>
        {table}
        <View style={styles.bottom}>
          <Txt size={15} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
            {status}
          </Txt>
        </View>
      </SafeAreaView>
      <ResultSheet
        open={view.winner !== undefined && !anim}
        outcome={view.winner === undefined || watching ? undefined : view.winner === 0 ? 'win' : 'lose'}
        title={view.winner === 0 ? 'You won!' : `${names[view.winner ?? 1]} won`}
        coins={view.winner === 0 && !online ? 20 : undefined}
        note={online ? undefined : 'Practice games are just for fun. Real matches count in Rankings.'}
        standings={players.map((p, i) => ({ person: p, you: i === 0 && !watching, label: view.winner === i ? 'Winner' : '' }))}
        onAgain={online ? online.rematch : () => setLocal(null)}
        againLabel={online ? 'Rematch' : 'New game'}
      />
    </View>
  );
}

/** A dark pool hall: wood panels in shadow, a warm lamp over the table. */
function Room({ width, height }: { width: number; height: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="hall" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1A120C" />
            <Stop offset="0.6" stopColor="#0E0A07" />
            <Stop offset="1" stopColor="#060504" />
          </LinearGradient>
          <RadialGradient id="lamp" cx="50%" cy="48%" r="60%">
            <Stop offset="0" stopColor="#FFD9A0" stopOpacity="0.22" />
            <Stop offset="1" stopColor="#FFD9A0" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#hall)" />
        {Array.from({ length: 9 }, (_, i) => (
          <Rect key={i} x={(i * width) / 8 - 1} y={0} width={2} height={height} fill="#000" opacity={0.25} />
        ))}
        <Rect width={width} height={height} fill="url(#lamp)" />
      </Svg>
    </View>
  );
}

type TableProps = {
  width: number;
  height: number;
  state: PoolState;
  anim: Anim | null;
  canShoot: boolean;
  onShoot: (a: PoolAction) => void;
  onLanded: () => void;
  onDone: (a: Anim) => void;
  banner: Banner | null;
};

/** Where the aim line first meets a ball (the ghost ball's centre) or a cushion. */
function castAim(balls: (Pt | null)[], from: Pt, dx: number, dy: number) {
  let best = Infinity;
  let hit = -1;
  for (let b = 1; b < balls.length; b++) {
    const p = balls[b];
    if (!p) continue;
    const fx = from[0] - p[0];
    const fy = from[1] - p[1];
    const bq = fx * dx + fy * dy;
    const c = fx * fx + fy * fy - 4 * R * R;
    const disc = bq * bq - c;
    if (disc < 0) continue;
    const t = -bq - Math.sqrt(disc);
    if (t > 0 && t < best) {
      best = t;
      hit = b;
    }
  }
  // The cushions.
  const tx = dx > 0 ? (W - R - from[0]) / dx : dx < 0 ? (R - from[0]) / dx : Infinity;
  const ty = dy > 0 ? (L - R - from[1]) / dy : dy < 0 ? (R - from[1]) / dy : Infinity;
  const wall = Math.min(tx, ty);
  if (wall < best) return { t: wall, hit: -1 };
  return { t: best, hit };
}

/** The table from above. Drag on it to aim; pull the cue on the right to shoot; drag the cue ball when it's in hand. */
function Table({ width, height, state, anim, canShoot, onShoot, onLanded, onDone, banner }: TableProps) {
  const bar = 54;
  const frame = 18;
  const k = Math.min((width - bar - frame * 2 - 16) / W, (height - frame * 2 - 8) / L);
  const tw = W * k;
  const th = L * k;
  const ox = (width - bar - tw) / 2 + 4;
  const oy = (height - th) / 2;
  const sx = (x: number) => ox + x * k;
  const sy = (y: number) => oy + (L - y) * k;
  const wx = (X: number) => (X - ox) / k;
  const wy = (Y: number) => L - (Y - oy) / k;

  const [aimAt, setAimAt] = useState<{ key: number; dir: Pt } | null>(null);
  const [placed, setPlaced] = useState<{ key: number; at: Pt } | null>(null);
  const [power, setPower] = useState(0);
  const [mode, setMode] = useState<'aim' | 'place' | 'power' | null>(null);
  const [frameAt, setFrameAt] = useState<{ key: number; f: number }>({ key: -1, f: 0 });
  const [pop] = useState(() => new Animated.Value(0));
  const [origin, setOrigin] = useState<{ y: number; x: number; ox: number; oy: number } | null>(null);
  const turnKey = state.count;

  // Where the cue ball is this turn (placed by you when it's in hand).
  const defaultCue: Pt = state.balls[0] ?? [W / 2, HEAD * 0.55];
  const cue: Pt = placed && placed.key === turnKey ? placed.at : defaultCue;
  // Aim: yours, or at the first ball you should hit.
  let dir: Pt = [0, 1];
  if (aimAt && aimAt.key === turnKey) dir = aimAt.dir;
  else {
    const t = targets(state, state.turn)[0];
    const p = state.balls[t];
    if (p) {
      const dx = p[0] - cue[0];
      const dy = p[1] - cue[1];
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      dir = [dx / d, dy / d];
    }
  }
  const placeOk = canPlace({ ...state, balls: state.balls.map((p, i) => (i === 0 ? null : p)) }, cue[0], cue[1]);

  // Play the shot back; sounds as balls meet, hit cushions and drop.
  const frame0 = anim && frameAt.key === anim.key ? frameAt.f : 0;
  useEffect(() => {
    if (!anim) return;
    const s = anim.shot;
    const key = anim.key;
    const start = Date.now();
    let raf = 0;
    let done = false;
    const step = () => {
      const f = Math.min(s.frames - 1, Math.floor(((Date.now() - start) / 1000) * 60));
      setFrameAt({ key, f });
      if (f >= s.frames - 1) {
        if (!done) {
          done = true;
          onDone(anim);
          setTimeout(onLanded, 900);
        }
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    // How hard it was hit, from how far the cue ball went in the first frame.
    const sp = Math.sqrt((s.track[32] - s.track[0]) ** 2 + (s.track[33] - s.track[1]) ** 2) * 60;
    playSound('p-cue', Math.min(1, 0.35 + sp * 0.1));
    const timers: ReturnType<typeof setTimeout>[] = [];
    let lastClack = -1;
    for (const e of s.events) {
      if (e.kind === 'clack') {
        if (e.t - lastClack < 0.035 || e.power < 0.08) continue;
        lastClack = e.t;
        timers.push(setTimeout(() => playSound('p-clack', Math.min(1, 0.25 + e.power * 0.2)), e.t * 1000));
      } else if (e.kind === 'rail') timers.push(setTimeout(() => playSound('p-rail', Math.min(0.8, 0.2 + e.power * 0.15)), e.t * 1000));
      else timers.push(setTimeout(() => playSound('p-pocket', 0.8), e.t * 1000));
    }
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
    // Only a new shot restarts this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim?.key]);

  useEffect(() => {
    if (!banner) return;
    pop.setValue(0);
    Animated.sequence([Animated.spring(pop, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }), Animated.delay(900), Animated.timing(pop, { toValue: 0, duration: 250, useNativeDriver: true })]).start();
  }, [banner, pop]);

  // Positions this frame.
  const shown: { b: number; x: number; y: number; sink: number }[] = [];
  if (anim) {
    const s = anim.shot;
    const base = frame0 * 32;
    for (let b = 0; b < 16; b++) {
      const at = s.pottedAt[b];
      const px = s.track[base + b * 2];
      const py = s.track[base + b * 2 + 1];
      if (px === undefined || !anim.start[b]) continue;
      if (at >= 0 && frame0 > at + 6) continue;
      shown.push({ b, x: px, y: py, sink: at >= 0 && frame0 >= at ? Math.min(1, (frame0 - at) / 6) : 0 });
    }
  } else {
    state.balls.forEach((p, b) => {
      if (b === 0) return;
      if (p) shown.push({ b, x: p[0], y: p[1], sink: 0 });
    });
    if (state.winner === undefined) shown.push({ b: 0, x: cue[0], y: cue[1], sink: 0 });
  }

  const aiming = canShoot && !anim;
  const guide = aiming ? castAim(state.balls.map((p, i) => (i === 0 ? null : p)), cue, dir[0], dir[1]) : null;
  const ghost: Pt | null = guide ? [cue[0] + dir[0] * guide.t, cue[1] + dir[1] * guide.t] : null;
  const objDir: Pt | null = guide && ghost && guide.hit > 0 ? (() => {
    const p = state.balls[guide.hit]!;
    const dx = p[0] - ghost[0];
    const dy = p[1] - ghost[1];
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    return [dx / d, dy / d] as Pt;
  })() : null;

  const pt = (e: GestureResponderEvent) => ({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY });
  const ballPx = R * k;

  return (
    <View style={{ width, height, userSelect: 'none' }}>
      <View
        style={StyleSheet.absoluteFill}
        onStartShouldSetResponder={() => aiming}
        onMoveShouldSetResponder={() => aiming}
        onResponderGrant={(e) => {
          const p = pt(e);
          const local = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
          setOrigin({ x: p.x, y: p.y, ox: local.x, oy: local.y });
          // On the cue ball with it in hand: move it. Otherwise aim at the finger.
          const cx = sx(cue[0]);
          const cy = sy(cue[1]);
          const near = (local.x - cx) * (local.x - cx) + (local.y - cy) * (local.y - cy) < (ballPx + 18) * (ballPx + 18);
          if (state.inHand && near) setMode('place');
          else {
            setMode('aim');
            const dx = wx(local.x) - cue[0];
            const dy = wy(local.y) - cue[1];
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d > R) setAimAt({ key: turnKey, dir: [dx / d, dy / d] });
          }
        }}
        onResponderMove={(e) => {
          if (!origin) return;
          const p = pt(e);
          const X = origin.ox + (p.x - origin.x);
          const Y = origin.oy + (p.y - origin.y);
          if (mode === 'place') {
            const at: Pt = [Math.max(R, Math.min(W - R, wx(X))), Math.max(R, Math.min((state.breakShot ? HEAD : L) - R, wy(Y)))];
            setPlaced({ key: turnKey, at });
          } else if (mode === 'aim') {
            const dx = wx(X) - cue[0];
            const dy = wy(Y) - cue[1];
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d > R) setAimAt({ key: turnKey, dir: [dx / d, dy / d] });
          }
        }}
        onResponderRelease={() => {
          setMode(null);
          setOrigin(null);
        }}
        onResponderTerminate={() => {
          setMode(null);
          setOrigin(null);
        }}
        accessibilityLabel="Table: drag to aim"
      />
      <Svg width={width} height={height} pointerEvents="none">
        <Defs>
          <RadialGradient id="felt" cx="50%" cy="50%" r="65%">
            <Stop offset="0" stopColor="#17996C" />
            <Stop offset="0.7" stopColor={FELT} />
            <Stop offset="1" stopColor="#084A34" />
          </RadialGradient>
          <LinearGradient id="walnut" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#6B3A1E" />
            <Stop offset="0.5" stopColor="#4A2512" />
            <Stop offset="1" stopColor="#2E160A" />
          </LinearGradient>
          <LinearGradient id="cushion" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#0A5A3F" />
            <Stop offset="1" stopColor="#0C6B4A" />
          </LinearGradient>
          <RadialGradient id="pocket" cx="50%" cy="50%" r="50%">
            <Stop offset="0.55" stopColor="#000000" />
            <Stop offset="1" stopColor="#1A1A1A" />
          </RadialGradient>
          <LinearGradient id="shaft" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#F4E1B8" />
            <Stop offset="1" stopColor="#C99B5C" />
          </LinearGradient>
        </Defs>
        {/* Shadow, frame, rails, cloth. */}
        <Rect x={ox - frame + 6} y={oy - frame + 10} width={tw + frame * 2} height={th + frame * 2} rx={16} fill="#000" opacity={0.55} />
        <Rect x={ox - frame} y={oy - frame} width={tw + frame * 2} height={th + frame * 2} rx={14} fill="url(#walnut)" />
        <Rect x={ox - frame + 2} y={oy - frame + 2} width={tw + frame * 2 - 4} height={th + frame * 2 - 4} rx={12} fill="none" stroke="#C08A52" strokeOpacity={0.35} strokeWidth={1.2} />
        <Rect x={ox - 7} y={oy - 7} width={tw + 14} height={th + 14} rx={6} fill="url(#cushion)" />
        <Rect x={ox} y={oy} width={tw} height={th} fill="url(#felt)" />
        {/* Diamonds on the rails. */}
        {[1, 2, 3, 5, 6, 7].map((i) => (
          <G key={`d${i}`}>
            <Circle cx={ox - frame / 2 - 4} cy={oy + (th * i) / 8} r={2} fill="#F3E9D2" />
            <Circle cx={ox + tw + frame / 2 + 4} cy={oy + (th * i) / 8} r={2} fill="#F3E9D2" />
          </G>
        ))}
        {[1, 2, 3].map((i) => (
          <G key={`e${i}`}>
            <Circle cx={ox + (tw * i) / 4} cy={oy - frame / 2 - 4} r={2} fill="#F3E9D2" />
            <Circle cx={ox + (tw * i) / 4} cy={oy + th + frame / 2 + 4} r={2} fill="#F3E9D2" />
          </G>
        ))}
        {/* Head string and foot spot. */}
        <Line x1={sx(0)} y1={sy(HEAD)} x2={sx(W)} y2={sy(HEAD)} stroke="#FFFFFF" strokeOpacity={state.breakShot ? 0.25 : 0.08} strokeWidth={1} />
        <Circle cx={sx(W / 2)} cy={sy((L * 3) / 4)} r={2} fill="#FFFFFF" opacity={0.3} />
        {POCKETS.map((p, i) => (
          <G key={i}>
            <Circle cx={sx(p.at[0])} cy={sy(p.at[1])} r={p.r * k * 1.05} fill="#B9BEC6" />
            <Circle cx={sx(p.at[0])} cy={sy(p.at[1])} r={p.r * k * 0.86} fill="url(#pocket)" />
          </G>
        ))}
        {/* Aim guide: to the ghost ball, then where the object ball and the cue ball go. */}
        {guide && ghost && (
          <G>
            <Line x1={sx(cue[0])} y1={sy(cue[1])} x2={sx(ghost[0])} y2={sy(ghost[1])} stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1.4} />
            <Circle cx={sx(ghost[0])} cy={sy(ghost[1])} r={ballPx} fill="none" stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth={1.2} />
            {objDir && (
              <Line
                x1={sx(state.balls[guide.hit]![0])}
                y1={sy(state.balls[guide.hit]![1])}
                x2={sx(state.balls[guide.hit]![0] + objDir[0] * 0.22)}
                y2={sy(state.balls[guide.hit]![1] + objDir[1] * 0.22)}
                stroke="#F6D446"
                strokeWidth={2}
                strokeLinecap="round"
              />
            )}
            {objDir && (
              <Line
                x1={sx(ghost[0])}
                y1={sy(ghost[1])}
                x2={sx(ghost[0] + (dir[0] - objDir[0] * (dir[0] * objDir[0] + dir[1] * objDir[1])) * 0.25)}
                y2={sy(ghost[1] + (dir[1] - objDir[1] * (dir[0] * objDir[0] + dir[1] * objDir[1])) * 0.25)}
                stroke="#FFFFFF"
                strokeOpacity={0.45}
                strokeWidth={1.2}
                strokeDasharray="4 4"
              />
            )}
          </G>
        )}
        {shown
          .slice()
          .sort((a, b) => a.y - b.y)
          .map((s) => (
            <G key={s.b} transform={`translate(${sx(s.x)} ${sy(s.y)}) scale(${1 - s.sink * 0.55})`} opacity={1 - s.sink * 0.8}>
              <Ellipse cx={ballPx * 0.25} cy={ballPx * 0.35} rx={ballPx * 1.02} ry={ballPx * 0.9} fill="#000" opacity={0.35} />
              <BallArt b={s.b} r={ballPx} />
            </G>
          ))}
        {aiming && state.inHand && !placeOk && <Circle cx={sx(cue[0])} cy={sy(cue[1])} r={ballPx + 3} fill="none" stroke="#FF5A5A" strokeWidth={2} />}
        {aiming && state.inHand && placeOk && <Circle cx={sx(cue[0])} cy={sy(cue[1])} r={ballPx + 7} fill="none" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.2} strokeDasharray="3 3" />}
        {/* The cue: behind the ball along the aim, drawn back by the power you pull. */}
        {aiming && <Cue x={sx(cue[0])} y={sy(cue[1])} dx={dir[0]} dy={-dir[1]} gap={ballPx + 6 + power * 70} />}
      </Svg>
      {/* The power bar: pull the cue down, let go to shoot. */}
      <View
        style={[styles.power, { left: width - bar + 6, top: oy, height: th }]}
        onStartShouldSetResponder={() => aiming}
        onMoveShouldSetResponder={() => aiming}
        onResponderGrant={(e) => {
          setMode('power');
          setOrigin({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, ox: 0, oy: 0 });
          setPower(0);
        }}
        onResponderMove={(e) => {
          if (!origin) return;
          setPower(Math.max(0, Math.min(1, (e.nativeEvent.pageY - origin.y) / (th * 0.7))));
        }}
        onResponderRelease={() => {
          const p = power;
          setPower(0);
          setMode(null);
          setOrigin(null);
          if (p < 0.03) return;
          if (state.inHand && !placeOk) {
            haptics.error();
            return;
          }
          const sp = 0.3 + p * p * (MAX_SPEED - 0.3);
          haptics.tap();
          onShoot({ type: 'cue', vx: dir[0] * sp, vy: dir[1] * sp, ...(state.inHand ? { x: cue[0], y: cue[1] } : {}) });
        }}
        onResponderTerminate={() => {
          setPower(0);
          setMode(null);
        }}
        accessibilityLabel="Power: pull down and let go to shoot">
        <Svg width={bar - 12} height={th}>
          <Defs>
            <LinearGradient id="powerFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#7FE0A6" />
              <Stop offset="0.6" stopColor="#F6D446" />
              <Stop offset="1" stopColor="#FF5A5A" />
            </LinearGradient>
          </Defs>
          <Rect x={(bar - 12) / 2 - 9} y={0} width={18} height={th} rx={9} fill="#000" opacity={0.45} />
          <Rect x={(bar - 12) / 2 - 7} y={2} width={14} height={Math.max(0, (th - 4) * power)} rx={7} fill="url(#powerFill)" />
          <Rect x={(bar - 12) / 2 - 3} y={4 + (th - 60) * power} width={6} height={52} rx={3} fill="url(#shaft)" opacity={aiming ? 1 : 0.35} />
          <SvgText x={(bar - 12) / 2} y={th - 8} fontSize={9} fontWeight="bold" fill="#FFFFFF" opacity={0.6} textAnchor="middle">
            PULL
          </SvgText>
        </Svg>
      </View>
      {banner && (
        <Animated.View key={banner.key} pointerEvents="none" style={[styles.banner, { top: oy + th * 0.42, width: width - bar, opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }]}>
          <Txt size={banner.tone === 'big' ? 30 : 22} weight="displayHeavy" color={banner.tone === 'miss' ? '#FFB4B4' : banner.tone === 'big' ? '#F6D446' : '#FFFFFF'} style={styles.bannerText}>
            {banner.text}
          </Txt>
        </Animated.View>
      )}
    </View>
  );
}

/** The cue stick: tip, ferrule, maple shaft, dark butt with a gold ring. */
function Cue({ x, y, dx, dy, gap }: { x: number; y: number; dx: number; dy: number; gap: number }) {
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  return (
    <G transform={`translate(${x} ${y}) rotate(${ang + 180})`}>
      <Rect x={gap + 4} y={-1} width={290} height={9} fill="#000" opacity={0.25} />
      <Rect x={gap} y={-2} width={4} height={4} rx={1} fill="#3B6FD9" />
      <Rect x={gap + 4} y={-2.2} width={6} height={4.4} fill="#F2F2F2" />
      <Path d={`M${gap + 10} -2.4 L${gap + 170} -3.6 L${gap + 170} 3.6 L${gap + 10} 2.4 Z`} fill="url(#shaft)" />
      <Rect x={gap + 170} y={-3.8} width={3} height={7.6} fill="#E8C35A" />
      <Path d={`M${gap + 173} -3.8 L${gap + 290} -5.4 L${gap + 290} 5.4 L${gap + 173} 3.8 Z`} fill="#2A160B" />
      <Path d={`M${gap + 200} -4.2 L${gap + 230} -4.6 L${gap + 230} 4.6 L${gap + 200} 4.2 Z`} fill="#7A1F2B" opacity={0.8} />
    </G>
  );
}

/** A pool ball: glossy colour, a white band for the stripes, its number on a white spot. */
function BallArt({ b, r }: { b: number; r: number }) {
  const c = colorOf(b);
  const stripe = isStripe(b);
  const id = `pb${b}`;
  return (
    <G>
      <Defs>
        <RadialGradient id={id} cx="35%" cy="30%" r="80%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={stripe || b === 0 ? 0.95 : 0.55} />
          <Stop offset="0.35" stopColor={stripe || b === 0 ? '#F4F1EA' : c} />
          <Stop offset="1" stopColor={stripe || b === 0 ? '#BDB6A8' : '#000000'} stopOpacity={stripe || b === 0 ? 1 : 0.9} />
        </RadialGradient>
      </Defs>
      {!stripe && b !== 0 && <Circle r={r} fill={c} />}
      <Circle r={r} fill={`url(#${id})`} />
      {stripe && (
        <Path d={`M${-r * 0.92} ${-r * 0.42} Q0 ${-r * 0.55} ${r * 0.92} ${-r * 0.42} L${r * 0.92} ${r * 0.42} Q0 ${r * 0.55} ${-r * 0.92} ${r * 0.42} Z`} fill={c} opacity={0.95} />
      )}
      {b !== 0 && (
        <>
          <Circle r={r * 0.46} fill="#FFFFFF" />
          {r >= 5 && (
            <SvgText y={r * 0.2} fontSize={r * (b > 9 ? 0.52 : 0.62)} fontWeight="bold" fill="#111" textAnchor="middle">
              {b}
            </SvgText>
          )}
        </>
      )}
      <Ellipse cx={-r * 0.35} cy={-r * 0.42} rx={r * 0.3} ry={r * 0.18} fill="#FFFFFF" opacity={0.7} />
    </G>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#060504' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 8, marginBottom: 2 },
  rackRow: { flexDirection: 'row', gap: 1, marginTop: 2 },
  bottom: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  power: { position: 'absolute', width: 42, alignItems: 'center' },
  banner: { position: 'absolute', left: 0, alignItems: 'center' },
  bannerText: { textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  embeddedBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, height: 54 },
});
