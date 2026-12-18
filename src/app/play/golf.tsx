import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { GameLogo } from '@/components/game-logo';
import { GameTop, GoLiveButton, ResultSheet, useTurnChime } from '@/components/game-ui';
import { Avatar, Button, Chips, PersonAvatar, Txt } from '@/components/ui';
import { bots, difficulties, type Difficulty } from '@/data/bots';
import { me, type Person } from '@/data/sample';
import {
  BALL_R,
  ballAt,
  CUP_R,
  createGolf,
  golfBot,
  HOLE_COUNT,
  HOLES,
  MAX_SPEED,
  parLabel,
  putt,
  scoreName,
  stroke,
  totalStrokes,
  type Area,
  type GolfAction,
  type GolfState,
  type Hole,
  type Putt,
} from '@/lib/games/golf';
import { newSeed } from '@/lib/games/rng';
import { resultFor, useReportResult } from '@/lib/game-results';
import { haptics } from '@/lib/haptics';
import { useSecondsLeft, type OnlineTable } from '@/lib/match';
import { playLoop, playSound } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';

const palette = palettes.dark;
const SKILL: Record<Difficulty, number> = { Easy: 0, Medium: 0.55, Hard: 1 };
/** Each seat's ball colour. */
const INKS = ['#F6D446', '#FF6B7D', '#7FB6FF', '#7FE0A6'];

export default function GolfScreen() {
  return (
    <AlwaysDark>
      <Golf />
    </AlwaysDark>
  );
}

type Anim = { key: number; seat: number; hole: number; putt: Putt; strokes: number; picked: boolean; mine: boolean };
type Banner = { key: number; text: string; tone: 'big' | 'good' | 'miss' };

/** Mini Golf, against the computer or online (and inside a live when `online.embedded`). */
export function Golf({ online }: { online?: OnlineTable<GolfState> }) {
  const { width, height } = useWindowDimensions();
  const [level, setLevel] = useState<Difficulty>('Medium');
  const [local, setLocal] = useState<GolfState | null>(null);
  const source = online?.state ?? local;
  /** What the screen shows: the state as of the last putt that finished rolling. */
  const [settled, setSettled] = useState<GolfState | null>(source);
  const [anim, setAnim] = useState<Anim | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [sending, setSending] = useState(false);
  const [catchUp, setCatchUp] = useState(false);
  const [pendingMine, setPendingMine] = useState<number | null>(null);
  const watching = !!online?.watching;
  const embedded = online?.embedded;
  const secondsLeft = useSecondsLeft(online?.deadline ?? null);

  const players: Person[] = online ? online.seats.map((s) => ({ id: s.person.id, name: s.person.name, initial: s.person.initial, avatar: s.person.avatar ?? undefined })) : [me, bots[1] ?? bots[0]];
  const names = players.map((p, i) => (i === 0 && !watching ? 'You' : p.name));

  // A new putt arrived: roll it. Worked out while rendering, so the card never moves before the ball stops.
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
        setAnim({ key: source.count, seat: last.seat, hole: last.hole, putt: putt(last.hole, last.from, last.vx, last.vy), strokes: last.strokes, picked: last.picked, mine: false });
      } else setSettled(source);
    }
  }
  const view = settled && source && settled.count <= source.count ? settled : source;

  // Crickets and a breeze under the whole game.
  const live = !!view && view.winner === undefined;
  useEffect(() => {
    if (!live || embedded) return;
    return playLoop('pen-crowd', 0.08);
  }, [live, embedded]);

  const landed = () => {
    setAnim(null);
    setCatchUp(true);
  };

  // The computer's putts, one at a time.
  useEffect(() => {
    if (online || !local || anim || !settled || settled.count !== local.count) return;
    if (local.winner !== undefined || local.turn === 0) return;
    const t = setTimeout(() => setLocal((g) => (g ? stroke(g, g.turn, golfBot(g, g.turn, SKILL[level])) : g)), 900);
    return () => clearTimeout(t);
  }, [online, local, anim, settled, level]);

  const winner = view?.winner;
  useReportResult('golf', online ? null : resultFor(winner === undefined ? undefined : winner === -1 ? 'draw' : winner));
  const myTurn = !!view && !watching && view.turn === 0 && view.winner === undefined && !anim && !sending && (!source || source.count === view.count);
  useTurnChime(myTurn, !!online);

  const take = (a: GolfAction) => {
    if (!view || !myTurn) return;
    haptics.tap();
    if (!online) {
      setLocal((g) => (g ? stroke(g, 0, a) : g));
      return;
    }
    // Online: roll it straight away; the server's answer lands the same way.
    const from = ballAt(view, 0);
    const p = putt(view.hole, from, a.vx, a.vy);
    const k = Math.min(6, view.strokes[0][view.hole] + 1 + (p.water ? 1 : 0));
    setAnim({ key: view.count + 1, seat: 0, hole: view.hole, putt: p, strokes: k, picked: !p.holed && k >= 6, mine: true });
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
        <Garden width={width} height={height} />
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Mini Golf" subtitle="You vs the computer" right={<GoLiveButton game="golf" computers={1} />} />
          <View style={styles.setup}>
            <GameLogo id="golf" size={120} />
            <Txt size={30} weight="display" color={palette.white} style={{ textAlign: 'center', marginTop: 14 }}>
              Mini Golf
            </Txt>
            <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 320 }}>
              Nine holes under the lights: bumpers, ramps, sand, water and a funnel. Pull back from the ball to aim, let go to putt. Fewest strokes wins.
            </Txt>
            <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)" style={{ marginTop: 18 }}>
              Computer
            </Txt>
            <Chips options={difficulties} value={level} onChange={setLevel} />
          </View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Button
              label="Tee off"
              size="lg"
              block
              haptic={false}
              onPress={() => {
                haptics.press();
                playSound('o-putt', 0.6);
                const g = createGolf(2, newSeed());
                setSettled(g);
                setLocal(g);
              }}
            />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const holeNo = anim ? anim.hole : view.hole;
  const hole = HOLES[holeNo];
  const putter = anim ? anim.seat : view.winner === undefined ? view.turn : 0;
  const clock = online && secondsLeft !== null && view.winner === undefined && secondsLeft <= 20 ? ` · ${secondsLeft}s` : '';
  const strokesNow = view.strokes[putter]?.[view.hole] ?? 0;
  const status =
    view.winner !== undefined
      ? view.winner === -1
        ? 'All square'
        : `${names[view.winner]} ${view.winner === 0 && !watching ? 'win' : 'wins'}`
      : anim
        ? ' '
        : myTurn
          ? `Stroke ${strokesNow + 1} · pull back from the ball and let go`
          : `${names[view.turn]} is putting…${clock}`;

  const sceneW = embedded ? embedded.width : width;
  const sceneH = embedded ? embedded.height - 54 : Math.min(height * 0.58, width * 1.4);
  const totals = view.strokes.map(totalStrokes);

  const course = (
    <Course
      width={sceneW}
      height={sceneH}
      holeNo={holeNo}
      ball={anim ? anim.putt.path.slice(0, 2) : ballAt(view, putter)}
      ink={INKS[putter % INKS.length]}
      anim={anim}
      canPutt={myTurn}
      onPutt={take}
      onLanded={landed}
      onDone={(a) => {
        const p = a.putt;
        let text = '';
        let tone: Banner['tone'] = 'good';
        if (p.holed) {
          text = scoreName(a.strokes, HOLES[a.hole].par);
          tone = a.strokes <= HOLES[a.hole].par ? 'big' : 'good';
          if (a.strokes < HOLES[a.hole].par && !embedded) playSound('pen-cheer', 0.4);
          if (a.seat === 0 && !watching) haptics.success();
        } else if (p.water) {
          text = 'Splash! +1';
          tone = 'miss';
        } else if (a.picked) {
          text = 'Picked up';
          tone = 'miss';
        }
        if (text) setBanner({ key: a.key, text, tone });
      }}
      banner={banner}
    />
  );

  if (embedded) {
    return (
      <View style={{ width: embedded.width, height: embedded.height }}>
        {course}
        <View style={styles.embeddedBar}>
          <Txt size={12} weight="bold" color={INKS[putter % INKS.length]}>
            Hole {holeNo + 1} · par {hole.par}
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
      <Garden width={width} height={height} />
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title="Mini Golf" subtitle={online ? 'Online match' : `You vs the computer · ${level}`} onClose={online?.onLeave} right={online ? undefined : <GoLiveButton game="golf" computers={1} />} />
        <View style={styles.holeBar}>
          <Txt size={12} weight="bold" color="#F6D446">
            HOLE {holeNo + 1}/{HOLE_COUNT}
          </Txt>
          <Txt size={12} weight="bold" color={palette.white}>
            {hole.name}
          </Txt>
          <Txt size={12} weight="bold" color="rgba(255,255,255,0.7)">
            PAR {hole.par}
          </Txt>
        </View>
        {course}
        <View style={styles.card}>
          <ParRow current={holeNo} />
          {players.map((p, seat) => (
            <CardRow key={p.id} person={p} name={names[seat]} cpu={!online ? seat > 0 : !!online.seats[seat]?.bot} strokes={view.strokes[seat]} current={view.hole} done={view.done[seat] || view.winner !== undefined} ink={INKS[seat % INKS.length]} active={view.turn === seat && view.winner === undefined} />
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
        standings={players
          .map((p, i) => ({ person: p, you: i === 0 && !watching, label: `${totals[i]} strokes`, n: totals[i] }))
          .sort((a, b) => a.n - b.n)
          .map(({ n: _n, ...s }) => s)}
        onAgain={online ? online.rematch : () => setLocal(null)}
        againLabel={online ? 'Rematch' : 'New round'}
      />
    </View>
  );
}

function ParRow({ current }: { current: number }) {
  return (
    <View style={[styles.cardRow, { borderColor: 'transparent', paddingVertical: 0 }]}>
      <Txt size={10} weight="bold" color="rgba(255,255,255,0.55)" style={styles.cardWho}>
        PAR
      </Txt>
      {HOLES.map((h, i) => (
        <Txt key={i} size={10} weight="bold" color={i === current ? '#F6D446' : 'rgba(255,255,255,0.55)'} style={styles.cell}>
          {h.par}
        </Txt>
      ))}
      <Txt size={10} weight="bold" color="rgba(255,255,255,0.55)" style={styles.cardTotal}>
        {HOLES.reduce((a, h) => a + h.par, 0)}
      </Txt>
    </View>
  );
}

/** One player's line on the scorecard: strokes per hole, coloured against par, and the total. */
function CardRow({ person, name, cpu, strokes, current, done, ink, active }: { person: Person; name: string; cpu: boolean; strokes: number[]; current: number; done: boolean; ink: string; active: boolean }) {
  let vsPar = 0;
  strokes.forEach((k, h) => {
    if (h < current || (h === current && done)) vsPar += k - HOLES[h].par;
  });
  return (
    <View style={[styles.cardRow, active && { borderColor: ink, backgroundColor: 'rgba(255,255,255,0.06)' }]}>
      <View style={[styles.cardWho, { flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
        {person.avatar ? <PersonAvatar person={person} size={20} ring="transparent" /> : <Avatar initial={person.initial} size={20} ring="transparent" />}
        <Txt size={10} weight="bold" color={palette.white} numberOfLines={1} style={{ flexShrink: 1 }}>
          {name}
          {cpu ? ' · CPU' : ''}
        </Txt>
      </View>
      {HOLES.map((h, i) => {
        const k = strokes[i];
        const shown = k !== undefined && (i < current || (i === current && (done || k > 0)));
        const final = i < current || (i === current && done);
        const d = k - h.par;
        return (
          <View key={i} style={[styles.cell, final && k === 1 && styles.ace, final && d < 0 && k !== 1 && styles.under]}>
            <Txt size={11} weight="bold" color={!shown ? 'rgba(255,255,255,0.25)' : !final ? 'rgba(255,255,255,0.6)' : d < 0 ? '#7FE0A6' : d > 0 ? '#FF8A8A' : palette.white}>
              {shown ? k : '·'}
            </Txt>
          </View>
        );
      })}
      <View style={styles.cardTotal}>
        <Txt size={13} weight="display" color={ink}>
          {totalStrokes(strokes)}
        </Txt>
        <Txt size={9} weight="bold" color="rgba(255,255,255,0.6)">
          {parLabel(vsPar)}
        </Txt>
      </View>
    </View>
  );
}

/** A garden at night: string lights overhead and dark leaves at the edges. */
function Garden({ width, height }: { width: number; height: number }) {
  const [bulbs] = useState(() =>
    Array.from({ length: 2 }, (_, row) =>
      Array.from({ length: 11 }, (_, i) => {
        const f = i / 10;
        return { f, y: row * 26 + 70 + Math.sin(f * Math.PI) * 34, c: ['#FFE38A', '#FFD08A', '#FFF1C2'][(i + row) % 3] };
      }),
    ),
  );
  const [leaves] = useState(() =>
    Array.from({ length: 16 }, (_, i) => {
      const r = (n: number) => (((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1) + 1) % 1;
      return { left: i % 2 === 0, y: r(1), s: 30 + r(2) * 50, o: 0.35 + r(3) * 0.4 };
    }),
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="night" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0B1A2E" />
            <Stop offset="0.5" stopColor="#0A1F1A" />
            <Stop offset="1" stopColor="#050A08" />
          </LinearGradient>
          <RadialGradient id="bulb" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFE9A8" stopOpacity="0.9" />
            <Stop offset="1" stopColor="#FFE9A8" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#night)" />
        {bulbs.map((row, r) => (
          <G key={r} opacity={r ? 0.55 : 0.9}>
            <Path d={`M0 ${row[0].y - 4} Q${width / 2} ${row[0].y + 74} ${width} ${row[0].y - 4}`} stroke="#2B2B2B" strokeWidth={1} fill="none" />
            {row.map((b, i) => (
              <G key={i}>
                <Circle cx={b.f * width} cy={b.y} r={12} fill="url(#bulb)" />
                <Circle cx={b.f * width} cy={b.y} r={2.6} fill={b.c} />
              </G>
            ))}
          </G>
        ))}
        {leaves.map((l, i) => (
          <Ellipse key={i} cx={l.left ? -6 : width + 6} cy={height * (0.2 + l.y * 0.75)} rx={l.s * 0.6} ry={l.s} fill="#0F2A1C" opacity={l.o} />
        ))}
      </Svg>
    </View>
  );
}

type CourseProps = {
  width: number;
  height: number;
  holeNo: number;
  ball: number[];
  ink: string;
  anim: Anim | null;
  canPutt: boolean;
  onPutt: (a: GolfAction) => void;
  onLanded: () => void;
  onDone: (a: Anim) => void;
  banner: Banner | null;
};

/** The hole from above. Pull back from the ball anywhere on it to aim; let go to putt. */
function Course({ width, height, holeNo, ball, ink, anim, canPutt, onPutt, onLanded, onDone, banner }: CourseProps) {
  const h = HOLES[holeNo];
  const xs = h.wall.map((p) => p[0]);
  const ys = h.wall.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = 18;
  const k = Math.min((width - pad * 2) / (maxX - minX), (height - pad * 2) / (maxY - minY));
  const ox = (width - (maxX - minX) * k) / 2;
  const oy = (height - (maxY - minY) * k) / 2;
  const sx = (x: number) => ox + (x - minX) * k;
  const sy = (y: number) => height - oy - (y - minY) * k;
  const [aim, setAim] = useState<{ x0: number; y0: number; x: number; y: number } | null>(null);
  const [t] = useState(() => new Animated.Value(0));
  const [sink] = useState(() => new Animated.Value(1));
  const [pop] = useState(() => new Animated.Value(0));

  // Roll the ball along its recorded path; sounds at the moments they happen.
  useEffect(() => {
    if (!anim) return;
    const p = anim.putt;
    t.setValue(0);
    sink.setValue(1);
    const timers: ReturnType<typeof setTimeout>[] = [];
    playSound('o-putt', 0.7);
    let lastWall = -1;
    for (const e of p.events) {
      timers.push(
        setTimeout(() => {
          if ((e.kind === 'wall' || e.kind === 'bumper') && e.t - lastWall > 0.08) {
            lastWall = e.t;
            playSound('o-wall', e.kind === 'bumper' ? 0.75 : 0.55);
          } else if (e.kind === 'cup') {
            playSound('o-cup', 0.85);
            Animated.timing(sink, { toValue: 0, duration: 160, delay: 60, useNativeDriver: true }).start();
          } else if (e.kind === 'water') {
            playSound('o-splash', 0.8);
            Animated.timing(sink, { toValue: 0, duration: 260, useNativeDriver: true }).start();
          } else if (e.kind === 'lip') playSound('o-wall', 0.35);
        }, e.t * 1000),
      );
    }
    Animated.timing(t, { toValue: 1, duration: Math.max(1, p.ms), easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => {
      if (!finished) return;
      onDone(anim);
      setTimeout(onLanded, p.holed || p.water || anim.picked ? 1300 : 350);
    });
    return () => timers.forEach(clearTimeout);
    // Only a new putt restarts this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim?.key]);

  useEffect(() => {
    if (!banner) return;
    pop.setValue(0);
    Animated.sequence([Animated.spring(pop, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }), Animated.delay(800), Animated.timing(pop, { toValue: 0, duration: 250, useNativeDriver: true })]).start();
  }, [banner, pop]);

  /** The putt your drag describes: pull back from the ball, the further the harder. */
  const shotFrom = (a: { x0: number; y0: number; x: number; y: number }) => {
    const dx = a.x0 - a.x;
    const dy = a.y - a.y0;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 12) return null;
    const power = Math.min(1, len / (Math.min(width, height) * 0.5));
    const speed = 0.15 + power * (MAX_SPEED - 0.15);
    return { vx: (dx / len) * speed, vy: (dy / len) * speed, power };
  };
  const shot = aim && shotFrom(aim);
  const pt = (e: GestureResponderEvent) => ({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY });

  const br = Math.max(4, BALL_R * k);
  const path = anim?.putt.path ?? [];
  const n = path.length / 2;
  const input = n > 1 ? Array.from({ length: n }, (_, i) => i / (n - 1)) : [0, 1];
  const xsA = n > 1 ? Array.from({ length: n }, (_, i) => sx(path[i * 2]) - br) : [0, 0];
  const ysA = n > 1 ? Array.from({ length: n }, (_, i) => sy(path[i * 2 + 1]) - br) : [0, 0];
  const [bx, by] = [sx(ball[0]), sy(ball[1])];

  // Aim: a dotted line the way the ball will start, as long as the putt is strong.
  const dots: [number, number][] = [];
  if (shot) {
    const len = 0.4 + shot.power * 2.6;
    const s = Math.sqrt(shot.vx * shot.vx + shot.vy * shot.vy);
    for (let i = 1; i <= 12; i++) {
      const f = (i / 12) * len;
      dots.push([sx(ball[0] + (shot.vx / s) * f), sy(ball[1] + (shot.vy / s) * f)]);
    }
  }
  const poly = (pts: number[][]) => pts.map(([x, y]) => `${sx(x)},${sy(y)}`).join(' ');
  const rail = Math.max(5, 0.08 * k);

  return (
    <View
      style={{ width, height, userSelect: 'none' }}
      onStartShouldSetResponder={() => canPutt}
      onMoveShouldSetResponder={() => canPutt}
      onResponderGrant={(e) => {
        const p = pt(e);
        setAim({ x0: p.x, y0: p.y, x: p.x, y: p.y });
      }}
      onResponderMove={(e) => {
        const p = pt(e);
        setAim((a) => (a ? { ...a, x: p.x, y: p.y } : a));
      }}
      onResponderRelease={() => {
        if (shot) onPutt({ type: 'putt', vx: shot.vx, vy: shot.vy });
        setAim(null);
      }}
      onResponderTerminate={() => setAim(null)}
      accessibilityLabel="Course: pull back from the ball and let go to putt">
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="turf" cx="50%" cy="45%" r="75%">
            <Stop offset="0" stopColor="#3FB86A" />
            <Stop offset="1" stopColor="#1E7A44" />
          </RadialGradient>
          <RadialGradient id="sandFill" cx="40%" cy="35%" r="75%">
            <Stop offset="0" stopColor="#F3DDA6" />
            <Stop offset="1" stopColor="#CFAE6A" />
          </RadialGradient>
          <LinearGradient id="waterFill" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#3FA9F5" />
            <Stop offset="1" stopColor="#1559A8" />
          </LinearGradient>
          <LinearGradient id="woodRail" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#B27A45" />
            <Stop offset="1" stopColor="#6E4321" />
          </LinearGradient>
          <RadialGradient id="bumperFill" cx="35%" cy="30%" r="75%">
            <Stop offset="0" stopColor="#FF8A9A" />
            <Stop offset="1" stopColor="#B3122C" />
          </RadialGradient>
          <RadialGradient id="cupFill" cx="50%" cy="40%" r="60%">
            <Stop offset="0" stopColor="#000000" />
            <Stop offset="1" stopColor="#1C2A20" />
          </RadialGradient>
          <ClipPath id="courseClip">
            <Polygon points={poly(h.wall)} />
          </ClipPath>
        </Defs>
        {/* Shadow under the course, then the turf with mowing stripes. */}
        <Polygon points={poly(h.wall)} fill="#000" opacity={0.45} transform="translate(4 6)" />
        <Polygon points={poly(h.wall)} fill="url(#turf)" />
        <G clipPath="url(#courseClip)">
          {Array.from({ length: Math.ceil((maxY - minY) / 0.5) }, (_, i) => (
            <Rect key={i} x={sx(minX)} y={sy(minY + (i + 1) * 0.5)} width={(maxX - minX) * k} height={0.25 * k} fill="#FFFFFF" opacity={0.05} />
          ))}
          {(h.slopes ?? []).map((s, i) => <SlopeArt key={i} s={s} sx={sx} sy={sy} k={k} />)}
          {(h.water ?? []).map((a, i) => (
            <AreaShape key={`w${i}`} a={a} sx={sx} sy={sy} k={k} fill="url(#waterFill)" />
          ))}
          {(h.water ?? []).map((a, i) => (
            <Ripples key={`r${i}`} a={a} sx={sx} sy={sy} k={k} />
          ))}
          {(h.dry ?? []).map((a, i) => (
            <G key={`d${i}`}>
              <AreaShape a={a} sx={sx} sy={sy} k={k} fill="#8A5A2E" />
              <AreaShape a={a} sx={sx} sy={sy} k={k} fill="url(#turf)" inset={0.025} />
            </G>
          ))}
          {(h.sand ?? []).map((a, i) => (
            <G key={`s${i}`}>
              <AreaShape a={a} sx={sx} sy={sy} k={k} fill="url(#sandFill)" />
              <Speckles a={a} sx={sx} sy={sy} k={k} seed={i} />
            </G>
          ))}
        </G>
        {/* Tee mat. */}
        <Rect x={sx(h.tee[0] - 0.22)} y={sy(h.tee[1] + 0.16)} width={0.44 * k} height={0.32 * k} rx={4} fill="#14532D" stroke="#0B3B1F" strokeWidth={1} />
        {/* Cup and flag. */}
        <Ellipse cx={sx(h.cup[0])} cy={sy(h.cup[1])} rx={CUP_R * k} ry={CUP_R * k} fill="url(#cupFill)" stroke="#E8F5EC" strokeOpacity={0.5} strokeWidth={1.2} />
        {/* Walls and blocks. */}
        <Polygon points={poly(h.wall)} fill="none" stroke="#3E2510" strokeWidth={rail + 2} strokeLinejoin="round" />
        <Polygon points={poly(h.wall)} fill="none" stroke="url(#woodRail)" strokeWidth={rail} strokeLinejoin="round" />
        <Polygon points={poly(h.wall)} fill="none" stroke="#E2B07A" strokeOpacity={0.45} strokeWidth={1} strokeLinejoin="round" />
        {(h.blocks ?? []).map((b, i) => (
          <G key={i}>
            <Polygon points={poly(b)} fill="#000" opacity={0.3} transform="translate(3 4)" />
            <Polygon points={poly(b)} fill="url(#woodRail)" stroke="#3E2510" strokeWidth={1.5} />
            <Polygon points={poly(b)} fill="none" stroke="#E2B07A" strokeOpacity={0.4} strokeWidth={1} transform="translate(-1 -1)" />
          </G>
        ))}
        {(h.bumpers ?? []).map(([x, y, r], i) => (
          <G key={i}>
            <Circle cx={sx(x) + 2} cy={sy(y) + 3} r={r * k} fill="#000" opacity={0.35} />
            <Circle cx={sx(x)} cy={sy(y)} r={r * k} fill="url(#bumperFill)" stroke="#5E0716" strokeWidth={1.2} />
            <Circle cx={sx(x)} cy={sy(y)} r={r * k * 0.55} fill="none" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1.2} />
            <Ellipse cx={sx(x) - r * k * 0.35} cy={sy(y) - r * k * 0.4} rx={r * k * 0.3} ry={r * k * 0.18} fill="#FFFFFF" opacity={0.6} />
          </G>
        ))}
        {dots.map(([x, y], i) => (
          <Circle key={i} cx={x} cy={y} r={Math.max(1.6, 3 - i * 0.12)} fill="#FFFFFF" opacity={0.9 - i * 0.05} />
        ))}
        {shot && (
          <Circle
            cx={bx}
            cy={by}
            r={br + 10}
            fill="none"
            stroke={shot.power > 0.8 ? '#FF6B6B' : shot.power > 0.5 ? '#F6D446' : '#7FE0A6'}
            strokeWidth={3}
            strokeDasharray={`${shot.power * 2 * Math.PI * (br + 10)} 999`}
            strokeLinecap="round"
            transform={`rotate(-90 ${bx} ${by})`}
          />
        )}
        {!anim && <BallArt cx={bx} cy={by} r={br} ink={ink} />}
        {/* The flag over everything: pole, and a pennant in the alley's yellow. */}
        <Ellipse cx={sx(h.cup[0]) + 10} cy={sy(h.cup[1]) + 2} rx={14} ry={3} fill="#000" opacity={0.25} />
        <Line x1={sx(h.cup[0])} y1={sy(h.cup[1])} x2={sx(h.cup[0])} y2={sy(h.cup[1]) - 46} stroke="#F2F2F2" strokeWidth={2.2} strokeLinecap="round" />
        <Path d={`M${sx(h.cup[0]) + 1} ${sy(h.cup[1]) - 46} L${sx(h.cup[0]) + 24} ${sy(h.cup[1]) - 39} L${sx(h.cup[0]) + 1} ${sy(h.cup[1]) - 31} Z`} fill="#F6D446" />
        <Circle cx={sx(h.cup[0]) + 9} cy={sy(h.cup[1]) - 39} r={2.4} fill="#FF3B4E" />
      </Svg>
      {anim && n > 1 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.abs,
            {
              width: br * 2,
              height: br * 2,
              opacity: sink,
              transform: [{ translateX: t.interpolate({ inputRange: input, outputRange: xsA }) }, { translateY: t.interpolate({ inputRange: input, outputRange: ysA }) }, { scale: sink.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
            },
          ]}>
          <Svg width={br * 2} height={br * 2}>
            <BallArt cx={br} cy={br} r={br} ink={ink} />
          </Svg>
        </Animated.View>
      )}
      {banner && (
        <Animated.View key={banner.key} pointerEvents="none" style={[styles.banner, { top: height * 0.38, opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }]}>
          <Txt size={banner.tone === 'big' ? 32 : 24} weight="displayHeavy" color={banner.tone === 'miss' ? 'rgba(255,255,255,0.8)' : banner.tone === 'big' ? '#F6D446' : '#FFFFFF'} style={styles.bannerText}>
            {banner.text}
          </Txt>
        </Animated.View>
      )}
    </View>
  );
}

/** A golf ball: white, dimpled, with a stripe in the player's colour. */
function BallArt({ cx, cy, r, ink }: { cx: number; cy: number; r: number; ink: string }) {
  return (
    <G>
      <Ellipse cx={cx + r * 0.35} cy={cy + r * 0.55} rx={r} ry={r * 0.6} fill="#000" opacity={0.35} />
      <Circle cx={cx} cy={cy} r={r} fill="#FAFAFA" stroke="#C9C9C9" strokeWidth={0.6} />
      <Path d={`M${cx - r * 0.95} ${cy + r * 0.1} Q${cx} ${cy + r * 0.45} ${cx + r * 0.95} ${cy + r * 0.1}`} stroke={ink} strokeWidth={Math.max(1, r * 0.35)} fill="none" />
      <Circle cx={cx - r * 0.3} cy={cy - r * 0.35} r={r * 0.28} fill="#FFFFFF" />
    </G>
  );
}

type Proj = { sx: (x: number) => number; sy: (y: number) => number; k: number };

function AreaShape({ a, sx, sy, k, fill, inset = 0 }: Proj & { a: Area; fill: string; inset?: number }) {
  if ('rect' in a) {
    const [x0, y0, x1, y1] = a.rect;
    return <Rect x={sx(x0 + inset)} y={sy(y1 - inset)} width={(x1 - x0 - inset * 2) * k} height={(y1 - y0 - inset * 2) * k} rx={inset ? 2 : 6} fill={fill} />;
  }
  if ('circle' in a) return <Circle cx={sx(a.circle[0])} cy={sy(a.circle[1])} r={(a.circle[2] - inset) * k} fill={fill} />;
  const [cx, cy, r0, r1] = a.ring;
  // A ring: the outer circle with the inner one cut out.
  const c = (r: number, sweep: number) => `M${sx(cx - r)} ${sy(cy)} A${r * k} ${r * k} 0 1 ${sweep} ${sx(cx + r)} ${sy(cy)} A${r * k} ${r * k} 0 1 ${sweep} ${sx(cx - r)} ${sy(cy)} Z`;
  return <Path d={`${c(r1, 1)} ${c(r0, 0)}`} fill={fill} fillRule="evenodd" />;
}

function Ripples({ a, sx, sy, k }: Proj & { a: Area }) {
  const lines: [number, number, number][] = [];
  if ('rect' in a) {
    const [x0, y0, x1, y1] = a.rect;
    for (let i = 0; i < 5; i++) lines.push([x0 + (x1 - x0) * (0.15 + ((i * 37) % 70) / 100), y0 + ((y1 - y0) * (i + 0.5)) / 5, 0.18]);
  } else if ('ring' in a) {
    const [cx, cy, r0, r1] = a.ring;
    const m = (r0 + r1) / 2;
    for (const [dx, dy] of [
      [-1, 0],
      [0.7, 0.7],
      [-0.6, -0.8],
      [0.2, 1],
      [-0.7, 0.7],
    ])
      lines.push([cx + dx * m, cy + dy * m, 0.14]);
  }
  return (
    <G>
      {lines.map(([x, y, w], i) => (
        <Path key={i} d={`M${sx(x - w)} ${sy(y)} q${(w * k) / 2} ${-4} ${w * k} 0 t${w * k} 0`} stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1.2} fill="none" />
      ))}
    </G>
  );
}

function Speckles({ a, sx, sy, k, seed }: Proj & { a: Area; seed: number }) {
  const pts: [number, number][] = [];
  for (let i = 0; i < 26; i++) {
    const r1 = (((Math.sin((i + seed * 31) * 12.9898) * 43758.5453) % 1) + 1) % 1;
    const r2 = (((Math.sin((i + seed * 31) * 78.233) * 12345.678) % 1) + 1) % 1;
    if ('rect' in a) pts.push([a.rect[0] + (a.rect[2] - a.rect[0]) * r1, a.rect[1] + (a.rect[3] - a.rect[1]) * r2]);
    else if ('circle' in a) {
      const rr = Math.sqrt(r1) * a.circle[2] * 0.9;
      pts.push([a.circle[0] + rr * Math.cos(r2 * 6.283), a.circle[1] + rr * Math.sin(r2 * 6.283)]);
    }
  }
  return (
    <G>
      {pts.map(([x, y], i) => (
        <Circle key={i} cx={sx(x)} cy={sy(y)} r={Math.max(0.8, 0.012 * k)} fill="#9C7A3C" opacity={0.6} />
      ))}
    </G>
  );
}

/** Slopes: chevrons pointing downhill; a bowl gets rings and chevrons pointing in. */
function SlopeArt({ s, sx, sy, k }: Proj & { s: NonNullable<Hole['slopes']>[number] }) {
  const chevron = (x: number, y: number, dx: number, dy: number, key: number) => {
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    const w = 0.09;
    const tipX = x + ux * w;
    const tipY = y + uy * w;
    const lx = x - uy * w;
    const ly = y + ux * w;
    const rx = x + uy * w;
    const ry = y - ux * w;
    return <Path key={key} d={`M${sx(lx)} ${sy(ly)} L${sx(tipX)} ${sy(tipY)} L${sx(rx)} ${sy(ry)}`} stroke="#FFFFFF" strokeOpacity={0.32} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
  };
  if ('rect' in s) {
    const [x0, y0, x1, y1] = s.rect;
    const out = [];
    let n = 0;
    for (let x = x0 + 0.3; x < x1; x += 0.45) for (let y = y0 + 0.3; y < y1; y += 0.45) out.push(chevron(x, y, s.ax, s.ay, n++));
    return (
      <G>
        <Rect x={sx(x0)} y={sy(y1)} width={(x1 - x0) * k} height={(y1 - y0) * k} fill={s.ay < 0 ? '#000' : '#FFF'} opacity={0.07} />
        {out}
      </G>
    );
  }
  const [cx, cy, r] = s.bowl;
  return (
    <G>
      {[1, 0.7, 0.42].map((f, i) => (
        <Circle key={i} cx={sx(cx)} cy={sy(cy)} r={r * f * k} fill="#000" opacity={0.07} />
      ))}
      {[
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [0.7, 0.7],
        [-0.7, 0.7],
        [0.7, -0.7],
        [-0.7, -0.7],
      ].map(([dx, dy], i) => chevron(cx + dx * r * 0.72, cy + dy * r * 0.72, -dx, -dy, i))}
    </G>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#050A08' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  holeBar: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, paddingVertical: 2 },
  card: { flex: 1, justifyContent: 'center', gap: 4, paddingHorizontal: 8, paddingBottom: 6 },
  cardRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 10, paddingVertical: 4, paddingHorizontal: 6 },
  cardWho: { width: 64 },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', textAlign: 'center', height: 20, borderRadius: 10 },
  ace: { backgroundColor: 'rgba(246,212,70,0.3)' },
  under: { backgroundColor: 'rgba(127,224,166,0.14)' },
  cardTotal: { width: 36, alignItems: 'flex-end', textAlign: 'right' },
  abs: { position: 'absolute', left: 0, top: 0 },
  banner: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bannerText: { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
  embeddedBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, height: 54 },
});
