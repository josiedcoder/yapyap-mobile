import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';

import { Die, GameTop, PlayerChip, ResultSheet } from '@/components/game-ui';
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

function SnakesAndLadders() {
  const { width } = useWindowDimensions();
  const [opponents, setOpponents] = useState<(typeof opponentOptions)[number]>('3 players');
  const [game, setGame] = useState<SnakesState | null>(null);
  useReportResult('snakes', resultFor(game?.winner));
  const [shown, setShown] = useState<number[]>([]);
  const [queue, setQueue] = useState<Frame[]>([]);
  const [rollingFace, setRollingFace] = useState<number | null>(null);
  const players = [me, ...bots];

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

  const busy = queue.length > 0 || rollingFace !== null;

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

  // Computer turns.
  useEffect(() => {
    if (!game || busy || game.winner !== undefined || game.turn === 0) return;
    const t = setTimeout(() => roll(game, game.turn), BOT_DELAY);
    return () => clearTimeout(t);
  });

  if (!game) {
    return (
      <View style={styles.screen}>
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Snakes & Ladders" subtitle="You vs the computer" />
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

  const size = Math.min(width - 16, 520);
  const myTurn = game.turn === 0 && game.winner === undefined && !busy;
  const over = game.winner !== undefined && !busy;
  const names = players.map((p, i) => (i === 0 ? 'You' : p.name));
  const last = [...game.events].reverse().find((e) => e.kind !== 'roll' && e.kind !== 'move') ?? game.events[game.events.length - 1];

  const status = over
    ? game.winner === 0
      ? 'You reached 100!'
      : `${names[game.winner ?? 1]} reached 100`
    : busy
      ? game.turn === 0 && rollingFace !== null
        ? 'Rolling…'
        : ' '
      : myTurn
        ? 'Your turn · roll the dice'
        : `${names[game.turn]} is rolling…`;

  return (
    <View style={styles.screen}>
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title="Snakes & Ladders" subtitle="You vs the computer" />
        <View style={styles.chips}>
          {game.positions.map((_, seat) => (
            <PlayerChip key={seat} person={players[seat]} you={seat === 0} cpu={seat > 0} active={game.turn === seat && game.winner === undefined}>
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

        <View style={styles.bottom}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Roll the dice"
            disabled={!myTurn}
            onPress={() => {
              haptics.press();
              roll(game, 0);
            }}>
            <Die value={rollingFace ?? lastRoll(game.events)} color={tokenColors[game.turn]} glow={myTurn} />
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
        {myTurn && (
          <View style={{ paddingHorizontal: 16 }}>
            <Button label="Roll" size="lg" block haptic="press" onPress={() => roll(game, 0)} />
          </View>
        )}
      </SafeAreaView>

      <ResultSheet
        open={over}
        outcome={game.winner === 0 ? 'win' : 'lose'}
        title={game.winner === 0 ? 'You won!' : `${players[game.winner ?? 1].name} won`}
        coins={game.winner === 0 ? 20 : undefined}
        note={game.winner === 0 ? 'Practice games are free. Real matches pay out to the winner.' : `You got to square ${game.positions[0]}.`}
        onAgain={start}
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
function Board({ size, positions }: { size: number; positions: number[] }) {
  const cell = size / 10;
  const centre = (square: number) => {
    const [c, r] = squareCell(square);
    return [(c + 0.5) * cell, (r + 0.5) * cell] as const;
  };
  const small = size < 260;

  return (
    <View style={[styles.board, { width: size, height: size }]}>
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
            <G key={`s${head}`} opacity={0.92}>
              <Path d={d} stroke={color} strokeWidth={cell * 0.22} fill="none" strokeLinecap="round" />
              <Path d={d} stroke="rgba(255,255,255,0.35)" strokeWidth={cell * 0.06} strokeDasharray={`${cell * 0.12} ${cell * 0.16}`} fill="none" strokeLinecap="round" />
              <Circle cx={x1} cy={y1} r={cell * 0.2} fill={color} />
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
        const d = cell * 0.42;
        const off = [
          [-0.2, -0.2],
          [0.2, -0.2],
          [-0.2, 0.2],
          [0.2, 0.2],
        ][seat];
        return (
          <View
            key={seat}
            accessibilityLabel={`${seat === 0 ? 'You' : 'Player ' + (seat + 1)} on ${p || 'start'}`}
            style={[
              styles.token,
              { width: d, height: d, borderRadius: d / 2, left: x + off[0] * cell - d / 2, top: y + off[1] * cell - d / 2, backgroundColor: tokenColors[seat], opacity: p ? 1 : 0.55 },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#101114' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 8, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  board: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#FFFBF3' },
  tile: { position: 'absolute', padding: 3 },
  token: { position: 'absolute', borderWidth: 2, borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
});
