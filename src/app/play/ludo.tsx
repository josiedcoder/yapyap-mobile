import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Polygon } from 'react-native-svg';

import { BoardSheen, Glide, GlossyToken, TableBackdrop, WoodFrame } from '@/components/game-art';
import { Die, GameTop, GoLiveButton, PlayerChip, ResultSheet, useTurnChime } from '@/components/game-ui';
import { Button, Chips, Txt } from '@/components/ui';
import { bots } from '@/data/bots';
import { me } from '@/data/sample';
import { applyLudo, baseCorner, createLudo, HOME, homeCells, ludoBot, movableTokens, safeSquares, startIndex, tokenCell, trackCells, type Color, type LudoAction, type LudoEvent, type LudoState } from '@/lib/games/ludo';
import { newSeed } from '@/lib/games/rng';
import { haptics } from '@/lib/haptics';
import { playSound } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';
import { resultFor, useReportResult } from '@/lib/game-results';
import { useSecondsLeft, type OnlineTable } from '@/lib/match';

const palette = palettes.dark;
const tint: Record<Color, string> = { red: '#E2483D', green: '#2FA35B', yellow: '#EDB92E', blue: '#2F7FE0' };
const paper = '#F7F3EA';
const seatColors: Record<number, Color[]> = { 2: ['blue', 'green'], 3: ['blue', 'red', 'green'], 4: ['blue', 'red', 'green', 'yellow'] };
const opponentOptions = ['1 player', '2 players', '3 players'] as const;
const BOT_DELAY = 750;
/** The dice and status line under the board. */
const DICE_ROW = 86;

export default function LudoScreen() {
  return (
    <AlwaysDark>
      <Ludo />
    </AlwaysDark>
  );
}

/** Ludo against the computer, or an online match when `online` is given (the server rolls and checks moves). */
export function Ludo({ online }: { online?: OnlineTable<LudoState> }) {
  const { width } = useWindowDimensions();
  const [opponents, setOpponents] = useState<(typeof opponentOptions)[number]>('3 players');
  const [local, setGame] = useState<LudoState | null>(null);
  const game = online ? online.state : local;
  // Online wins are recorded by the server.
  useReportResult('ludo', online ? null : resultFor(game?.winner));
  const [rollingFace, setRollingFace] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  /** Events already seen; null until an online table first arrives, so opening a game part-way doesn't replay its history. */
  const seen = useRef<number | null>(online ? null : 0);
  const players = online ? online.seats.map((s) => ({ id: s.person.id, name: s.person.name, initial: s.person.initial, avatar: s.person.avatar ?? undefined })) : [me, ...bots];
  const isBot = (seat: number) => (online ? !!online.seats[seat]?.bot : seat > 0);
  const secondsLeft = useSecondsLeft(online?.deadline ?? null);
  /** Watching a game in a live: seat 0 is the host, not you. */
  const watching = !!online?.watching;
  const embedded = online?.embedded;
  const names = players.map((p, i) => (i === 0 && !watching ? 'You' : p.name));

  const start = () => {
    haptics.press();
    seen.current = 0;
    setGame(createLudo(seatColors[opponentOptions.indexOf(opponents) + 2], newSeed()));
  };

  /** Dice tumble for a moment before the real roll lands. */
  const act = (seat: number, action: LudoAction) => {
    if (action.type === 'roll' && !watching) playSound('g-dice', 0.7);
    if (online) {
      if (sending) return;
      setSending(true);
      let ticks = 0;
      let landed = false;
      const spin = action.type === 'roll' ? setInterval(() => {
        setRollingFace(1 + Math.floor(Math.random() * 6));
        if (++ticks >= 6 && landed) {
          clearInterval(spin);
          setRollingFace(null);
        }
      }, 70) : undefined;
      void online
        .send(action)
        .catch(() => haptics.error())
        .finally(() => {
          landed = true;
          setSending(false);
          if (!spin) return;
          if (ticks >= 6) {
            clearInterval(spin);
            setRollingFace(null);
          }
        });
      return;
    }
    if (action.type !== 'roll') {
      setGame((g) => (g ? applyLudo(g, seat, action) : g));
      return;
    }
    let ticks = 0;
    const spin = setInterval(() => {
      setRollingFace(1 + Math.floor(Math.random() * 6));
      if (++ticks >= 6) {
        clearInterval(spin);
        setRollingFace(null);
        setGame((g) => (g ? applyLudo(g, seat, action) : g));
      }
    }, 70);
  };

  // Computer turns, and auto-move for you when only one token can go.
  useEffect(() => {
    if (!game || watching || game.winner !== undefined || rollingFace !== null || sending) return;
    if (game.turn !== 0) {
      if (online) return;
      // Let the last token finish its walk before the computer goes again.
      const t = setTimeout(() => act(game.turn, ludoBot(game, game.turn)), Math.max(BOT_DELAY, lastMoveSteps(game.events) * STEP_MS + 350));
      return () => clearTimeout(t);
    }
    const options = movableTokens(game, 0);
    if (game.dice !== undefined && options.length === 1) {
      const t = setTimeout(() => act(0, { type: 'move', token: options[0] }), 450);
      return () => clearTimeout(t);
    }
  });

  useEffect(() => {
    if (!game) return;
    // First sight of an online table, or a new game (a rematch) with a shorter history: nothing is new.
    if (seen.current === null || game.events.length < seen.current) {
      seen.current = game.events.length;
      return;
    }
    const fresh = game.events.slice(seen.current);
    seen.current = game.events.length;
    if (watching) return;
    if (online && fresh.some((e) => e.kind === 'roll' && e.seat !== 0)) playSound('g-dice', 0.6);
    if (fresh.some((e) => e.kind === 'capture')) playSound('g-capture', 0.8);
    else if (fresh.some((e) => e.kind === 'home')) playSound('g-home', 0.7);
    else if (fresh.some((e) => e.kind === 'move')) playSound('g-hop', 0.6);
    else if (fresh.some((e) => e.kind === 'three-sixes')) playSound('g-wrong', 0.5);
    if (game.winner !== undefined && fresh.length) {
      if (game.winner === 0) haptics.success();
      else haptics.warning();
    } else if (fresh.some((e) => e.kind === 'capture' && e.victim === 0)) haptics.warning();
    else if (fresh.some((e) => e.kind === 'capture' && e.seat === 0)) haptics.success();
  }, [game, watching, online]);

  useTurnChime(!!game && !watching && game.turn === 0 && game.winner === undefined, !!online);

  if (!game) {
    if (online) return <View style={styles.screen} />;
    return (
      <View style={styles.screen}>
        <TableBackdrop base="#0C0E16" glow="#3A4A8A" />
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Ludo" subtitle="You vs the computer" confirm={false} right={<GoLiveButton game="ludo" computers={opponentOptions.indexOf(opponents) + 1} />} />
          <View style={styles.setup}>
            <MiniBoard />
            <Txt size={30} weight="display" color={palette.white}>
              Ludo vs computer
            </Txt>
            <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 300 }}>
              Roll a 6 to come out, race your four tokens home, and send anyone you land on back to base.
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

  // In a live the board takes the space it's given, leaving room for the dice row under it.
  const size = embedded ? Math.floor(Math.min(embedded.width, embedded.height - DICE_ROW)) : Math.min(width - 16, 560);
  const frame = embedded ? 4 : Math.round(size * 0.025) + 4;
  const inner = size - frame * 2;
  const cell = inner / 15;
  const myTurn = !watching && game.turn === 0 && game.winner === undefined;
  const mine = myTurn ? movableTokens(game, 0) : [];
  const last = game.events[game.events.length - 1];
  const myColor = game.colors[0];

  const clock = online && secondsLeft !== null && game.winner === undefined && secondsLeft <= 20 ? ` · ${secondsLeft}s` : '';
  const status = watching
    ? (game.winner !== undefined ? `${players[game.winner]?.name} got all four home` : `${players[game.turn]?.name}’s turn`) + (game.winner === undefined ? clock : '')
    : (game.winner !== undefined
      ? game.winner === 0
        ? 'All four home. You won!'
        : `${players[game.winner]?.name} got all four home`
      : myTurn
        ? game.dice === undefined
          ? 'Your turn · roll the dice'
          : mine.length > 1
            ? `You rolled ${game.dice} · tap a token`
            : `You rolled ${game.dice}`
        : `${players[game.turn]?.name} is playing…`) + (game.winner === undefined ? clock : '');
  const subtitle = online ? 'Online match' : 'You vs the computer';

  const table = (
    <>
      <WoodFrame size={size} frame={frame}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: paper }]} />
        <BoardArt cell={cell} />
        {game.colors.flatMap((c, seat) =>
          game.tokens[seat].map((p, k) => {
            const [col, row] = tokenCell(c, p, k);
            const stacked = game.colors.flatMap((c2, s2) => game.tokens[s2].map((p2, k2) => ({ s2, k2, at: tokenCell(c2, p2, k2) }))).filter((o) => o.at[0] === col && o.at[1] === row);
            const idx = stacked.findIndex((o) => o.s2 === seat && o.k2 === k);
            const shift = stacked.length > 1 ? (idx - (stacked.length - 1) / 2) * cell * 0.22 : 0;
            const canMove = seat === 0 && mine.includes(k);
            const d = cell * (p === HOME ? 0.5 : 0.78);
            return (
              <TokenGlide
                key={`${c}-${k}`}
                color={c}
                token={k}
                progress={p}
                cell={cell}
                size={d}
                x={(col + 0.5) * cell - d / 2 + shift}
                y={(row + 0.5) * cell - d / 2 + shift * 0.4}
                capturedAfter={lastMoveSteps(game.events)}
                style={{ zIndex: canMove ? 3 : 2 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${seat === 0 && !watching ? 'Your' : players[seat].name + '’s'} ${c} token ${k + 1}`}
                  disabled={!canMove}
                  onPress={() => {
                    haptics.tap();
                    act(0, { type: 'move', token: k });
                  }}
                  hitSlop={6}
                  style={{ width: d, height: d, transform: [{ scale: canMove ? 1.15 : 1 }] }}>
                  <GlossyToken size={d} colour={tint[c]} ready={canMove} />
                </Pressable>
              </TokenGlide>
            );
          }),
        )}
        <BoardSheen size={inner} />
      </WoodFrame>

      <View style={[styles.bottom, embedded && styles.bottomEmbedded]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Roll the dice"
          disabled={!myTurn || game.dice !== undefined || rollingFace !== null || sending}
          onPress={() => {
            haptics.press();
            act(0, { type: 'roll' });
          }}>
          <Die tumbling={rollingFace !== null} value={rollingFace ?? game.dice ?? lastRoll(game.events)} color={game.winner === undefined ? tint[game.colors[game.turn]] : '#888'} glow={myTurn && game.dice === undefined && rollingFace === null} />
        </Pressable>
        <View style={{ flex: 1, gap: 2 }}>
          {last && (
            <Txt size={12} color="rgba(255,255,255,0.7)" numberOfLines={2}>
              {describe(last, names, watching ? undefined : myColor)}
            </Txt>
          )}
          <Txt size={16} weight="display" color={palette.white}>
            {status}
          </Txt>
        </View>
      </View>
    </>
  );

  if (embedded) return <View style={{ width: embedded.width, alignItems: 'center' }}>{table}</View>;

  return (
    <View style={styles.screen}>
      <TableBackdrop base="#0C0E16" glow="#3A4A8A" />
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title="Ludo" subtitle={subtitle} onClose={online?.onLeave} right={online ? undefined : <GoLiveButton game="ludo" computers={game.colors.length - 1} />} />
        <View style={styles.chips}>
          {game.colors.map((c, seat) => (
            <PlayerChip key={c} person={players[seat]!} you={seat === 0} cpu={isBot(seat)} active={game.turn === seat && game.winner === undefined}>
              <View style={styles.row}>
                <View style={[styles.dot, { backgroundColor: tint[c] }]} />
                <Txt size={10} color="rgba(255,255,255,0.7)">
                  {game.tokens[seat].filter((p) => p === HOME).length}/4 home
                </Txt>
              </View>
            </PlayerChip>
          ))}
        </View>

        {table}
        {myTurn && game.dice === undefined && rollingFace === null && !sending && (
          <View style={{ paddingHorizontal: 16 }}>
            <Button label="Roll" size="lg" block haptic="press" onPress={() => act(0, { type: 'roll' })} />
          </View>
        )}
      </SafeAreaView>

      <ResultSheet
        open={game.winner !== undefined}
        outcome={watching || game.winner === undefined ? undefined : game.winner === 0 ? 'win' : 'lose'}
        title={game.winner === 0 ? 'You won!' : `${players[game.winner ?? 1]?.name} won`}
        coins={game.winner === 0 && !online ? 40 : undefined}
        note={
          online
            ? game.winner === 0
              ? 'Your win counts in Rankings.'
              : `You got ${game.tokens[0].filter((p) => p === HOME).length} of 4 home.`
            : game.winner === 0
              ? 'Practice games are just for fun. Real matches count in Rankings.'
              : `You got ${game.tokens[0].filter((p) => p === HOME).length} of 4 home.`
        }
        onAgain={online ? online.rematch : start}
        againLabel={online ? 'Rematch' : undefined}
      />
    </View>
  );
}

/** Time for one square of a token's walk. */
const STEP_MS = 150;

/** Squares the last move walked, so a token it captured waits for it to land. */
function lastMoveSteps(events: LudoEvent[]) {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.kind === 'move') return e.from === -1 ? 1 : e.to - e.from;
    if (e.kind === 'roll') return 0;
  }
  return 0;
}

/**
 * A token that walks the track one square at a time when it moves forward, like a real
 * board, instead of sliding across the corners; sent back to base, it waits until the
 * token that captured it has landed, then slides home.
 */
function TokenGlide({ color, token, progress, cell, size, x, y, capturedAfter, style, children }: { color: Color; token: number; progress: number; cell: number; size: number; x: number; y: number; capturedAfter: number; style?: ViewStyle; children: ReactNode }) {
  const [prev, setPrev] = useState(progress);
  const [walk, setWalk] = useState<{ via?: { x: number; y: number }[]; delay: number }>({ delay: 0 });
  if (prev !== progress) {
    setPrev(progress);
    if (prev >= 0 && progress > prev) {
      // The squares in between, each centred like the token will be.
      const via = Array.from({ length: progress - prev - 1 }, (_, i) => {
        const [col, row] = tokenCell(color, prev + i + 1, token);
        return { x: (col + 0.5) * cell - size / 2, y: (row + 0.5) * cell - size / 2 };
      });
      setWalk({ via, delay: 0 });
    } else if (progress === -1 && prev >= 0) setWalk({ delay: capturedAfter * STEP_MS });
    else setWalk({ delay: 0 });
  }
  return (
    <Glide x={x} y={y} ms={walk.via?.length ? STEP_MS / 0.55 : 280} hop={0.25} via={walk.via} delay={walk.delay} style={style}>
      {children}
    </Glide>
  );
}

function lastRoll(events: LudoEvent[]) {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.kind === 'roll') return e.value;
  }
  return 6;
}

function describe(e: LudoEvent, names: string[], myColor?: Color) {
  const who = names[e.seat];
  switch (e.kind) {
    case 'roll':
      return `${who} rolled ${e.value}`;
    case 'move':
      return e.from === -1 ? `${who} brought a token out` : `${who} moved ${e.to - e.from}`;
    case 'capture':
      return e.victim === 0 && myColor ? `${who} sent your ${myColor} token back to base` : `${who} sent ${names[e.victim]}’s token back to base`;
    case 'home':
      return `${who} got a token home`;
    case 'no-move':
      return `${who} couldn’t move`;
    case 'three-sixes':
      return `Three 6s in a row · ${who} lose${who === 'You' ? '' : 's'} the turn`;
  }
}

/** The printed board: yards, track, home columns, safe stars and the centre. */
function BoardArt({ cell }: { cell: number }) {
  const startOf = Object.fromEntries(Object.entries(startIndex).map(([c, i]) => [i, c as Color]));
  return (
    <>
      {(Object.keys(baseCorner) as Color[]).map((c) => {
        const [x, y] = baseCorner[c];
        return (
          <View key={c} style={[styles.yard, { left: x * cell, top: y * cell, width: cell * 6, height: cell * 6, backgroundColor: tint[c] }]}>
            <LinearGradient colors={['rgba(255,255,255,0.3)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.22)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <View style={[styles.yardInner, { margin: cell, borderRadius: cell * 0.6 }]}>
              {[0, 1, 2, 3].map((k) => (
                <View
                  key={k}
                  style={{
                    position: 'absolute',
                    left: cell * (0.5 + (k % 2) * 2) + cell * 0.1,
                    top: cell * (0.5 + Math.floor(k / 2) * 2) + cell * 0.1,
                    width: cell * 0.8,
                    height: cell * 0.8,
                    borderRadius: cell,
                    backgroundColor: tint[c],
                    opacity: 0.22,
                    borderWidth: 2,
                    borderColor: 'rgba(0,0,0,0.35)',
                  }}
                />
              ))}
            </View>
          </View>
        );
      })}
      {trackCells.map(([x, y], i) => (
        <View key={i} style={[styles.cell, { left: x * cell, top: y * cell, width: cell, height: cell, backgroundColor: startOf[i] ? tint[startOf[i]] : '#fff' }]}>
          {safeSquares.has(i) && !startOf[i] && (
            <Svg width={cell * 0.7} height={cell * 0.7} viewBox="0 0 24 24">
              <Path d="m12 2 2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2l-6.1 3.4 1.4-6.8L2.2 9.1l6.9-.8z" fill="#C9C2B4" />
            </Svg>
          )}
        </View>
      ))}
      {(Object.keys(homeCells) as Color[]).flatMap((c) =>
        homeCells[c].map(([x, y]) => <View key={`${c}${x}${y}`} style={[styles.cell, { left: x * cell, top: y * cell, width: cell, height: cell, backgroundColor: tint[c] }]} />),
      )}
      <Svg width={cell * 3} height={cell * 3} viewBox="0 0 3 3" style={{ position: 'absolute', left: cell * 6, top: cell * 6 }}>
        <Polygon points="0,0 1.5,1.5 0,3" fill={tint.red} />
        <Polygon points="0,0 3,0 1.5,1.5" fill={tint.green} />
        <Polygon points="3,0 3,3 1.5,1.5" fill={tint.yellow} />
        <Polygon points="0,3 3,3 1.5,1.5" fill={tint.blue} />
      </Svg>
    </>
  );
}

function MiniBoard() {
  const cell = 9;
  return (
    <View style={[styles.board, { width: cell * 15, height: cell * 15, marginBottom: 18, borderRadius: 10 }]}>
      <BoardArt cell={cell} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#101114' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 8, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  board: { alignSelf: 'center', backgroundColor: paper, borderRadius: 14, overflow: 'hidden' },
  yard: { position: 'absolute' },
  yardInner: { flex: 1, backgroundColor: '#fff' },
  cell: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth, borderColor: '#CFC8BA', alignItems: 'center', justifyContent: 'center' },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
  bottomEmbedded: { alignSelf: 'stretch', paddingHorizontal: 4, paddingVertical: 12 },
});
