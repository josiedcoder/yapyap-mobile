import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';

import { BoardSheen, Glide, GlossyToken, TableBackdrop, WoodFrame } from '@/components/game-art';
import { Die, GameTop, GoLiveButton, PlayerChip, ResultSheet, useTurnChime } from '@/components/game-ui';
import { Button, Chips, Txt } from '@/components/ui';
import { bots } from '@/data/bots';
import { me } from '@/data/sample';
import { newSeed } from '@/lib/games/rng';
import { createSnakes, FINISH, ladders, rollSnakes, snakes, squareCell, type SnakesEvent, type SnakesState } from '@/lib/games/snakes';
import { haptics } from '@/lib/haptics';
import { playSound } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';
import { resultFor, useReportResult } from '@/lib/game-results';
import { useSecondsLeft, type OnlineTable } from '@/lib/match';

const palette = palettes.dark;
const tokenColors = ['#2F7FE0', '#E2483D', '#2FA35B', '#EDB92E'];
const rowTints = ['#FCE7C8', '#D9EEDB', '#D9E7F7', '#F7DDE6', '#FFF2C6'];
const snakeColors = ['#3E9B4F', '#8E44AD', '#E67E22', '#16A085', '#C0392B', '#2E86C1', '#D35400', '#7D3C98'];
const opponentOptions = ['1 player', '2 players', '3 players'] as const;
const STEP_MS = 140;
const SLIDE_MS = 450;
const BOT_DELAY = 700;

type Frame = { seat: number; pos: number; wait: number; kind?: 'ladder' | 'snake' };

export default function SnakesScreen() {
  return (
    <AlwaysDark>
      <SnakesAndLadders />
    </AlwaysDark>
  );
}

/** Turn the events of one roll into hops the screen can play back. */
function framesFor(events: SnakesEvent[]): Frame[] {
  const frames: Frame[] = [];
  for (const e of events) {
    if (e.kind === 'move') for (let p = e.from + 1; p <= e.to; p++) frames.push({ seat: e.seat, pos: p, wait: STEP_MS });
    if (e.kind === 'ladder' || e.kind === 'snake') frames.push({ seat: e.seat, pos: e.to, wait: SLIDE_MS, kind: e.kind });
  }
  return frames;
}

/** The dice and status line under the board in a live. */
const DICE_ROW = 76;

/** Snakes & Ladders against the computer, or online when `online` is given (the server rolls). */
export function SnakesAndLadders({ online }: { online?: OnlineTable<SnakesState> }) {
  const { width } = useWindowDimensions();
  const [opponents, setOpponents] = useState<(typeof opponentOptions)[number]>('3 players');
  const [local, setGame] = useState<SnakesState | null>(null);
  const game = online ? online.state : local;
  // Online wins are recorded by the server.
  useReportResult('snakes', online ? null : resultFor(game?.winner));
  const [shown, setShown] = useState<number[]>(() => online?.state.positions ?? []);
  const [queue, setQueue] = useState<Frame[]>([]);
  const [rollingFace, setRollingFace] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  /** Online: the events already played back, so each new roll hops once. */
  const [seen, setSeen] = useState(() => online?.state.events.length ?? 0);
  const watching = !!online?.watching;
  const embedded = online?.embedded;
  const secondsLeft = useSecondsLeft(online?.deadline ?? null);
  const players = online ? online.seats.map((x) => ({ id: x.person.id, name: x.person.name, initial: x.person.initial, avatar: x.person.avatar ?? undefined })) : [me, ...bots];
  const isBot = (seat: number) => (online ? !!online.seats[seat]?.bot : seat > 0);

  // A new state from the server: play its hops back.
  if (online && game && game.events.length !== seen) {
    setSeen(game.events.length);
    if (game.events.length > seen) {
      const fresh = game.events.slice(seen);
      setQueue((q) => [...q, ...framesFor(fresh)]);
      if (!watching && fresh.some((e) => e.kind === 'roll' && e.seat !== 0)) playSound('g-dice', 0.6);
    } else setShown(game.positions);
  }

  const start = () => {
    haptics.press();
    const n = opponentOptions.indexOf(opponents) + 2;
    setGame(createSnakes(n, newSeed()));
    setShown(Array(n).fill(0));
    setQueue([]);
  };

  /** Dice tumble, then the real roll, then the hops. */
  const roll = (g: SnakesState, seat: number) => {
    playSound('g-dice', 0.7);
    if (online) {
      if (sending) return;
      setSending(true);
      let ticks = 0;
      let landed = false;
      const spin = setInterval(() => {
        setRollingFace(1 + Math.floor(Math.random() * 6));
        if (++ticks >= 6 && landed) {
          clearInterval(spin);
          setRollingFace(null);
        }
      }, 70);
      void online
        .send({ type: 'roll' })
        .catch(() => haptics.error())
        .finally(() => {
          landed = true;
          setSending(false);
          if (ticks >= 6) {
            clearInterval(spin);
            setRollingFace(null);
          }
        });
      return;
    }
    let ticks = 0;
    const spin = setInterval(() => {
      setRollingFace(1 + Math.floor(Math.random() * 6));
      if (++ticks >= 6) {
        clearInterval(spin);
        setRollingFace(null);
        const n = rollSnakes(g, seat);
        setQueue((q) => [...q, ...framesFor(n.events.slice(g.events.length))]);
        setGame(n);
      }
    }, 70);
  };

  const busy = queue.length > 0 || rollingFace !== null || sending;

  // Play the hops back one at a time.
  useEffect(() => {
    const f = queue[0];
    if (!f) return;
    // The climb or the slide sounds as it starts; plain hops sound as they land.
    if (f.kind) playSound(f.kind === 'ladder' ? 'g-ladder' : 'g-snake', 0.75);
    const t = setTimeout(() => {
      if (!f.kind) playSound('g-hop', 0.45);
      setShown((s) => s.map((p, i) => (i === f.seat ? f.pos : p)));
      setQueue((q) => q.slice(1));
      if (f.kind && f.seat === 0) {
        if (f.kind === 'ladder') haptics.success();
        else haptics.warning();
      } else if (f.seat === 0) haptics.select();
    }, f.wait);
    return () => clearTimeout(t);
  }, [queue]);

  // Computer turns (online, the server plays them).
  useEffect(() => {
    if (online || !game || busy || game.winner !== undefined || game.turn === 0) return;
    const t = setTimeout(() => roll(game, game.turn), BOT_DELAY);
    return () => clearTimeout(t);
  });

  useTurnChime(!!game && !watching && game.turn === 0 && game.winner === undefined, !!online);

  if (!game) {
    if (online) return <View style={styles.screen} />;
    return (
      <View style={styles.screen}>
        <TableBackdrop base="#0C1410" glow="#3F7A4E" />
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Snakes & Ladders" subtitle="You vs the computer" confirm={false} right={<GoLiveButton game="snakes" computers={opponentOptions.indexOf(opponents) + 1} />} />
          <View style={styles.setup}>
            <View style={{ marginBottom: 18 }}>
              <Board size={170} positions={[]} />
            </View>
            <Txt size={30} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
              Snakes & Ladders
            </Txt>
            <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 300 }}>
              Climb the ladders, dodge the snakes. Land on 100 exactly to win, and a 6 rolls again.
            </Txt>
            <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)" style={{ marginTop: 18 }}>
              How many computer players?
            </Txt>
            <Chips options={opponentOptions} value={opponents} onChange={setOpponents} />
          </View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Button label="Start game" size="lg" block haptic={false} onPress={start} />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const size = embedded ? Math.floor(Math.min(embedded.width, embedded.height - DICE_ROW)) : Math.min(width - 16, 520);
  const myTurn = !watching && game.turn === 0 && game.winner === undefined && !busy;
  const over = game.winner !== undefined && !busy;
  const names = players.map((p, i) => (i === 0 && !watching ? 'You' : p.name));
  const clock = online && secondsLeft !== null && game.winner === undefined && secondsLeft <= 20 ? ` · ${secondsLeft}s` : '';
  const last = [...game.events].reverse().find((e) => e.kind !== 'roll' && e.kind !== 'move') ?? game.events[game.events.length - 1];

  const status = over
    ? game.winner === 0 && !watching
      ? 'You reached 100!'
      : `${names[game.winner ?? 1]} reached 100`
    : busy
      ? game.turn === 0 && rollingFace !== null && !watching
        ? 'Rolling…'
        : ' '
      : myTurn
        ? `Your turn · roll the dice${clock}`
        : `${names[game.turn]} is rolling…${clock}`;

  const dice = (
    <View style={styles.bottom}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Roll the dice"
        disabled={!myTurn}
        onPress={() => {
          haptics.press();
          roll(game, 0);
        }}>
        <Die tumbling={rollingFace !== null} value={rollingFace ?? lastRoll(game.events)} color={tokenColors[game.turn]} glow={myTurn} />
      </Pressable>
      <View style={{ flex: 1, gap: 2 }}>
        {last && (
          <Txt size={12} color="rgba(255,255,255,0.7)" numberOfLines={2}>
            {describe(last, names)}
          </Txt>
        )}
        <Txt size={16} weight="display" color={palette.white}>
          {status}
        </Txt>
      </View>
    </View>
  );

  if (embedded) {
    return (
      <View style={{ width: embedded.width, alignItems: 'center' }}>
        <Board size={size} positions={shown} />
        {dice}
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <TableBackdrop base="#0C1410" glow="#3F7A4E" />
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop
          title="Snakes & Ladders"
          subtitle={online ? 'Online match' : 'You vs the computer'}
          onClose={online?.onLeave}
          right={online ? undefined : <GoLiveButton game="snakes" computers={game.positions.length - 1} />}
        />
        <View style={styles.chips}>
          {game.positions.map((_, seat) => (
            <PlayerChip key={seat} person={players[seat]} you={seat === 0 && !watching} cpu={isBot(seat)} active={game.turn === seat && game.winner === undefined}>
              <View style={styles.row}>
                <View style={[styles.dot, { backgroundColor: tokenColors[seat] }]} />
                <Txt size={10} color="rgba(255,255,255,0.7)">
                  {shown[seat] ? `Square ${shown[seat]}` : 'Not started'}
                </Txt>
              </View>
            </PlayerChip>
          ))}
        </View>

        <View style={{ alignSelf: 'center' }}>
          <Board size={size} positions={shown} />
        </View>

        {dice}
        {myTurn && (
          <View style={{ paddingHorizontal: 16 }}>
            <Button label="Roll" size="lg" block haptic="press" onPress={() => roll(game, 0)} />
          </View>
        )}
      </SafeAreaView>

      <ResultSheet
        open={over}
        outcome={watching ? undefined : game.winner === 0 ? 'win' : 'lose'}
        title={game.winner === 0 && !watching ? 'You won!' : `${players[game.winner ?? 1].name} won`}
        coins={game.winner === 0 && !online ? 20 : undefined}
        note={
          game.winner === 0
            ? online
              ? 'Your win counts in Rankings.'
              : 'Practice games are just for fun. Real matches count in Rankings.'
            : `You got to square ${game.positions[0]}.`
        }
        onAgain={online ? online.rematch : start}
        againLabel={online ? 'Rematch' : undefined}
      />
    </View>
  );
}

function lastRoll(events: SnakesEvent[]) {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.kind === 'roll') return e.value;
  }
  return 6;
}

function describe(e: SnakesEvent, names: string[]) {
  const who = names[e.seat];
  switch (e.kind) {
    case 'roll':
      return `${who} rolled ${e.value}`;
    case 'move':
      return `${who} moved to ${e.to}`;
    case 'ladder':
      return `${who} climbed a ladder · ${e.from} → ${e.to}`;
    case 'snake':
      return `${who} hit a snake · ${e.from} → ${e.to}`;
    case 'overshoot':
      return `${who} need${who === 'You' ? '' : 's'} exactly ${e.need} to finish`;
  }
}

/** The printed board with its snakes, ladders and tokens. */
function Board({ size: outer, positions }: { size: number; positions: number[] }) {
  const frame = Math.round(outer * 0.025) + 4;
  const size = outer - frame * 2;
  const cell = size / 10;
  const centre = (square: number) => {
    const [c, r] = squareCell(square);
    return [(c + 0.5) * cell, (r + 0.5) * cell] as const;
  };
  const small = size < 260;

  return (
    <WoodFrame size={outer} frame={frame}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFBF3' }]} />
      {Array.from({ length: FINISH }, (_, i) => {
        const sq = i + 1;
        const [c, r] = squareCell(sq);
        const tint = (c + r) % 2 === 0 ? '#FFFBF3' : rowTints[r % rowTints.length];
        return (
          <View key={sq} style={[styles.tile, { left: c * cell, top: r * cell, width: cell, height: cell, backgroundColor: sq === FINISH ? '#FFE38A' : tint }]}>
            {!small && (
              <Txt size={Math.max(8, cell * 0.24)} weight="bold" color="#8A7C66">
                {sq}
              </Txt>
            )}
          </View>
        );
      })}

      <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
        {Object.entries(ladders).map(([foot, top]) => {
          const [x1, y1] = centre(Number(foot));
          const [x2, y2] = centre(top);
          const len = Math.hypot(x2 - x1, y2 - y1);
          const nx = (-(y2 - y1) / len) * cell * 0.17;
          const ny = ((x2 - x1) / len) * cell * 0.17;
          const rungs = Math.max(2, Math.floor(len / (cell * 0.38)));
          return (
            <G key={`l${foot}`}>
              <G opacity={0.22} transform={`translate(${cell * 0.07} ${cell * 0.09})`}>
                <Line x1={x1 + nx} y1={y1 + ny} x2={x2 + nx} y2={y2 + ny} stroke="#000" strokeWidth={cell * 0.08} strokeLinecap="round" />
                <Line x1={x1 - nx} y1={y1 - ny} x2={x2 - nx} y2={y2 - ny} stroke="#000" strokeWidth={cell * 0.08} strokeLinecap="round" />
              </G>
              <Line x1={x1 + nx} y1={y1 + ny} x2={x2 + nx} y2={y2 + ny} stroke="#9A5F2A" strokeWidth={cell * 0.07} strokeLinecap="round" />
              <Line x1={x1 - nx} y1={y1 - ny} x2={x2 - nx} y2={y2 - ny} stroke="#9A5F2A" strokeWidth={cell * 0.07} strokeLinecap="round" />
              {Array.from({ length: rungs }, (_, i) => {
                const t = (i + 0.5) / rungs;
                const x = x1 + (x2 - x1) * t;
                const y = y1 + (y2 - y1) * t;
                return <Line key={i} x1={x + nx} y1={y + ny} x2={x - nx} y2={y - ny} stroke="#C58A4E" strokeWidth={cell * 0.055} strokeLinecap="round" />;
              })}
            </G>
          );
        })}
        {Object.entries(snakes).map(([head, tail], i) => {
          const [x1, y1] = centre(Number(head));
          const [x2, y2] = centre(tail);
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.hypot(dx, dy);
          const wave = Math.min(cell * 1.1, len * 0.35) * (i % 2 ? 1 : -1);
          const px = (-dy / len) * wave;
          const py = (dx / len) * wave;
          const d = `M${x1} ${y1} C${x1 + dx / 3 + px} ${y1 + dy / 3 + py} ${x1 + (2 * dx) / 3 - px} ${y1 + (2 * dy) / 3 - py} ${x2} ${y2}`;
          const color = snakeColors[i % snakeColors.length];
          const eye = cell * 0.06;
          return (
            <G key={`s${head}`}>
              <Path d={d} stroke="#000" strokeOpacity={0.22} strokeWidth={cell * 0.22} fill="none" strokeLinecap="round" transform={`translate(${cell * 0.07} ${cell * 0.1})`} />
              <Path d={d} stroke="#000" strokeOpacity={0.35} strokeWidth={cell * 0.25} fill="none" strokeLinecap="round" />
              <Path d={d} stroke={color} strokeWidth={cell * 0.22} fill="none" strokeLinecap="round" />
              <Path d={d} stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={cell * 0.05} fill="none" strokeLinecap="round" transform={`translate(${-cell * 0.04} ${-cell * 0.04})`} />
              <Path d={d} stroke="rgba(255,255,255,0.35)" strokeWidth={cell * 0.06} strokeDasharray={`${cell * 0.12} ${cell * 0.16}`} fill="none" strokeLinecap="round" />
              <Path d={`M${x1} ${y1 - cell * 0.16} l0 ${-cell * 0.16} m0 0 l${-cell * 0.06} ${-cell * 0.06} m${cell * 0.06} ${cell * 0.06} l${cell * 0.06} ${-cell * 0.06}`} stroke="#E5243F" strokeWidth={cell * 0.035} strokeLinecap="round" fill="none" />
              <Circle cx={x1} cy={y1} r={cell * 0.23} fill="#000" fillOpacity={0.3} />
              <Circle cx={x1} cy={y1} r={cell * 0.21} fill={color} />
              <Circle cx={x1 - cell * 0.06} cy={y1 - cell * 0.08} r={cell * 0.08} fill="#FFFFFF" fillOpacity={0.3} />
              <Circle cx={x1 - eye * 1.4} cy={y1 - eye} r={eye} fill="#fff" />
              <Circle cx={x1 + eye * 1.4} cy={y1 - eye} r={eye} fill="#fff" />
              <Circle cx={x1 - eye * 1.4} cy={y1 - eye} r={eye * 0.5} fill="#111" />
              <Circle cx={x1 + eye * 1.4} cy={y1 - eye} r={eye * 0.5} fill="#111" />
            </G>
          );
        })}
      </Svg>

      {positions.map((p, seat) => {
        const [x, y] = centre(Math.max(1, p));
        const d = cell * 0.5;
        const off = [
          [-0.2, -0.2],
          [0.2, -0.2],
          [-0.2, 0.2],
          [0.2, 0.2],
        ][seat];
        return (
          <Glide key={seat} x={x + off[0] * cell - d / 2} y={y + off[1] * cell - d / 2} ms={200} hop={0.35} style={{ opacity: p ? 1 : 0.6, zIndex: 3 }}>
            <View accessibilityLabel={`${seat === 0 ? 'You' : 'Player ' + (seat + 1)} on ${p || 'start'}`}>
              <GlossyToken size={d} colour={tokenColors[seat]} />
            </View>
          </Glide>
        );
      })}
      <BoardSheen size={size} />
    </WoodFrame>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#101114' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 8, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  tile: { position: 'absolute', padding: 3 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
});
