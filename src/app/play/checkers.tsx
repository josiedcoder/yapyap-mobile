import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BoardSheen, discShades, GlossyDisc, SlideIn, TableBackdrop, WoodFrame } from '@/components/game-art';
import { GameTop, GoLiveButton, PlayerChip, ResultSheet, useTurnChime } from '@/components/game-ui';
import { Button, Chips, Txt } from '@/components/ui';
import { bots, difficulties, type Difficulty } from '@/data/bots';
import { me } from '@/data/sample';
import { resultFor, useReportResult } from '@/lib/game-results';
import { computerMove, count, isKing, legalMoves, newCheckers, play, sideOf, type CheckersMove, type CheckersState } from '@/lib/games/checkers';
import { haptics } from '@/lib/haptics';
import { useSecondsLeft, type OnlineTable } from '@/lib/match';
import { playSound } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';

const palette = palettes.dark;
const LIGHT = '#EAD9B6';
const DARK = '#2F5B3C';
const MINE = '#E5243F';
const THEIRS = '#1E1B19';
const HOP_MS = 260;
const opponent = bots[1];

export default function CheckersScreen() {
  return (
    <AlwaysDark>
      <CheckersGame />
    </AlwaysDark>
  );
}

/** Checkers against the computer, or online when `online` is given (the server checks every move). */
export function CheckersGame({ online }: { online?: OnlineTable<CheckersState> }) {
  const { width, height } = useWindowDimensions();
  const [level, setLevel] = useState<Difficulty>('Medium');
  const [local, setGame] = useState<CheckersState | null>(null);
  const game = online ? online.state : local;
  /** The board on screen; trails `game` while a jump plays back hop by hop. */
  const [shown, setShown] = useState<number[] | null>(() => online?.state.board ?? null);
  const [sending, setSending] = useState(false);
  const watching = !!online?.watching;
  const embedded = online?.embedded;
  const secondsLeft = useSecondsLeft(online?.deadline ?? null);
  const seatPerson = (i: number) => {
    const p = online?.seats[i]?.person;
    return p ? { id: p.id, name: p.name, initial: p.initial, avatar: p.avatar ?? undefined } : null;
  };
  const rival = seatPerson(1) ?? opponent;
  const mePerson = seatPerson(0) ?? me;
  const [hops, setHops] = useState<{ board: number[]; wait: number; from: number; to: number }[]>([]);
  /** The last hop, so the piece can slide along it. */
  const [slide, setSlide] = useState<{ from: number; to: number; key: number } | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  // Online wins are recorded by the server.
  useReportResult('checkers', online ? null : resultFor(game?.winner));

  const start = () => {
    haptics.press();
    const g = newCheckers();
    setGame(g);
    setShown(g.board);
    setHops([]);
    setSlide(null);
    setPicked(null);
  };

  /** Each hop of a move as a board, so a multi-jump plays back one hop at a time. */
  const hopsOf = (before: number[], m: CheckersMove, after: number[]) => {
    const frames: { board: number[]; wait: number; from: number; to: number }[] = [];
    let b = before.slice();
    for (let i = 1; i < m.path.length; i++) {
      b = b.slice();
      b[m.path[i]] = b[m.path[i - 1]];
      b[m.path[i - 1]] = 0;
      if (m.jumped[i - 1] !== undefined) b[m.jumped[i - 1]] = 0;
      frames.push({ board: i === m.path.length - 1 ? after : b, wait: i === 1 ? 0 : HOP_MS, from: m.path[i - 1], to: m.path[i] });
    }
    return frames;
  };

  // Online: a new board from the server plays back the move that made it.
  const [seenBoard, setSeenBoard] = useState(() => online?.state.board);
  if (online && game && game.board.join('') !== seenBoard?.join('')) {
    setSeenBoard(game.board);
    // Hop from the board before this move (the one on screen may still be playing back the last).
    if (game.last && seenBoard) setHops((h) => [...h, ...hopsOf(seenBoard, game.last!, game.board)]);
    else setShown(game.board);
  }

  /** Plays a move, and queues each hop of a multi-jump so you can follow it. */
  const move = (g: CheckersState, m: CheckersMove) => {
    if (online) {
      if (sending) return;
      setSending(true);
      setPicked(null);
      void online
        .send({ type: 'jump', path: m.path })
        .catch(() => haptics.error())
        .finally(() => setSending(false));
      return;
    }
    const next = play(g, m);
    const frames: { board: number[]; wait: number; from: number; to: number }[] = [];
    let b = g.board.slice();
    for (let i = 1; i < m.path.length; i++) {
      b = b.slice();
      b[m.path[i]] = b[m.path[i - 1]];
      b[m.path[i - 1]] = 0;
      if (m.jumped[i - 1] !== undefined) b[m.jumped[i - 1]] = 0;
      frames.push({ board: i === m.path.length - 1 ? next.board : b, wait: i === 1 ? 0 : HOP_MS, from: m.path[i - 1], to: m.path[i] });
    }
    setHops((h) => [...h, ...frames]);
    setGame(next);
    setPicked(null);
  };

  const busy = hops.length > 0 || sending;

  useEffect(() => {
    const f = hops[0];
    if (!f) return;
    const t = setTimeout(() => {
      setShown(f.board);
      setSlide((s) => ({ from: f.from, to: f.to, key: (s?.key ?? 0) + 1 }));
      setHops((h) => h.slice(1));
      const before = shown ?? [];
      const crowned = f.board.filter((p) => isKing(p)).length > before.filter((p) => isKing(p)).length;
      const took = f.board.filter(Boolean).length < before.filter(Boolean).length;
      playSound(crowned ? 'g-crown' : took ? 'g-take' : 'g-move', 0.7);
      if (took) haptics.press();
      else haptics.select();
    }, f.wait);
    return () => clearTimeout(t);
  }, [hops, shown]);

  // The computer moves once your move has finished playing back (online, the server plays for anyone away).
  useEffect(() => {
    if (online || !game || busy || game.winner !== undefined || game.turn !== 1) return;
    const t = setTimeout(() => {
      const m = computerMove(game, level);
      if (m) move(game, m);
    }, 500);
    return () => clearTimeout(t);
  });

  useTurnChime(!!online && !watching && !!game && game.turn === 0 && game.winner === undefined, !!online);

  if (!game || !shown) {
    if (online) return <View style={styles.screen} />;
    return (
      <View style={styles.screen}>
        <TableBackdrop base="#0A120D" glow="#2F6B45" />
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Checkers" subtitle="You vs the computer" confirm={false} right={<GoLiveButton game="checkers" computers={1} />} />
          <View style={styles.setup}>
            <View style={{ marginBottom: 18 }}>
              <Board size={170} board={newCheckers().board} />
            </View>
            <Txt size={30} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
              Checkers
            </Txt>
            <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 310 }}>
              Jump over the computer&apos;s pieces to take them. If you can take, you must. Reach the far side to crown a king.
            </Txt>
            <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)" style={{ marginTop: 18 }}>
              Level
            </Txt>
            <Chips options={difficulties} value={level} onChange={setLevel} />
          </View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Button label="Start game" size="lg" block haptic={false} onPress={start} />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const size = embedded ? Math.floor(Math.min(embedded.width, embedded.height - 40)) : Math.min(width - 16, height - 300, 560);
  const over = game.winner !== undefined && !busy;
  const myTurn = !watching && !over && !busy && game.turn === 0;
  const moves = myTurn ? legalMoves(game) : [];
  const movable = new Set(moves.map((m) => m.path[0]));
  const targets = picked === null ? [] : moves.filter((m) => m.path[0] === picked);
  const mustJump = moves.some((m) => m.jumped.length);

  const tap = (sq: number) => {
    if (!myTurn) return;
    if (movable.has(sq)) {
      haptics.select();
      setPicked(picked === sq ? null : sq);
      return;
    }
    const m = targets.find((t) => t.path[t.path.length - 1] === sq);
    if (m) move(game, m);
    else setPicked(null);
  };

  const mine = count(shown, 0);
  const theirs = count(shown, 1);
  const clock = online && secondsLeft !== null && !over && secondsLeft <= 20 ? ` · ${secondsLeft}s` : '';
  const status = over
    ? game.winner === 'draw'
      ? 'No captures in 40 moves each'
      : watching
        ? `${(game.winner === 0 ? rival : mePerson).name} has no moves left`
        : game.winner === 0
          ? `${rival.name} has no moves left`
          : 'You have no moves left'
    : myTurn
      ? (mustJump ? 'You must jump' : 'Your move') + clock
      : watching && !busy
        ? `${(game.turn === 0 ? mePerson : rival).name}’s move${clock}`
        : game.turn === 1 && !busy
          ? `${rival.name} is thinking…${clock}`
          : ' ';

  const board = (
    <Board
      size={size}
      board={shown}
      picked={picked}
      movable={myTurn && picked === null ? movable : undefined}
      targets={targets.map((t) => t.path[t.path.length - 1])}
      last={busy ? undefined : game.last?.path}
      slide={slide ?? undefined}
      onTap={tap}
    />
  );

  if (embedded) {
    return (
      <View style={{ width: embedded.width, alignItems: 'center', gap: 8 }}>
        {board}
        <Txt size={14} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
          {status}
        </Txt>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <TableBackdrop base="#0A120D" glow="#2F6B45" />
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title="Checkers" subtitle={online ? 'Online match' : `You vs the computer · ${level}`} onClose={online?.onLeave} />
        <View style={styles.body}>
          <View style={styles.sideRow}>
            <PlayerChip person={rival} cpu={online ? !!online.seats[1]?.bot : true} active={game.turn === 1 && !over} />
            <Count men={theirs.men} kings={theirs.kings} colour={THEIRS} />
          </View>
          {board}
          <View style={styles.sideRow}>
            <PlayerChip person={mePerson} you={!watching} cpu={online ? !!online.seats[0]?.bot : false} active={game.turn === 0 && !over} />
            <Count men={mine.men} kings={mine.kings} colour={MINE} />
          </View>
          <Txt size={16} weight="display" color={palette.white} style={{ textAlign: 'center', marginTop: 6 }}>
            {status}
          </Txt>
        </View>
      </SafeAreaView>
      <ResultSheet
        outcome={!over || watching ? undefined : game.winner === 0 ? 'win' : game.winner === 'draw' ? 'draw' : 'lose'}
        open={over}
        title={game.winner === 'draw' ? "It's a draw" : watching ? `${(game.winner === 0 ? mePerson : rival).name} won` : game.winner === 0 ? 'You won!' : `${rival.name} won`}
        coins={game.winner === 0 && !online ? 20 : undefined}
        note={game.winner === 0 && !watching ? (online ? 'Your win counts in Rankings.' : 'Practice games are just for fun. Real matches count in Rankings.') : status}
        onAgain={online ? online.rematch : () => setGame(null)}
        againLabel={online ? 'Rematch' : 'New game'}
      />
    </View>
  );
}

function Count({ men, kings, colour }: { men: number; kings: number; colour: string }) {
  return (
    <View style={styles.count}>
      <View style={[styles.mini, { backgroundColor: colour }]} />
      <Txt size={12} weight="bold" color="rgba(255,255,255,0.8)">
        {men + kings} left{kings ? ` · ${kings} king${kings > 1 ? 's' : ''}` : ''}
      </Txt>
    </View>
  );
}

function Board({
  size,
  board,
  picked,
  movable,
  targets = [],
  last,
  slide,
  onTap,
}: {
  size: number;
  slide?: { from: number; to: number; key: number };
  board: number[];
  picked?: number | null;
  movable?: Set<number>;
  targets?: number[];
  last?: number[];
  onTap?: (sq: number) => void;
}) {
  // A wooden frame around the squares.
  const frame = Math.round(size * 0.03) + 4;
  const inner = size - frame * 2;
  const cell = inner / 8;
  const d = cell * 0.84;
  return (
    <WoodFrame size={size} frame={frame} wood="ebony">
      {board.map((p, sq) => {
        const r = Math.floor(sq / 8);
        const c = sq % 8;
        const dark = (r + c) % 2 === 1;
        const side = sideOf(p);
        const sliding = slide && slide.to === sq;
        const disc = p > 0 && <GlossyDisc size={d} shade={side === 0 ? discShades.red : discShades.black} king={isKing(p)} ready={movable?.has(sq)} />;
        return (
          <Pressable
            key={sq}
            disabled={!onTap || !dark}
            onPress={() => onTap?.(sq)}
            accessibilityLabel={p ? `${side === 0 ? 'Your' : 'Computer'} ${isKing(p) ? 'king' : 'piece'}` : undefined}
            style={[styles.square, { left: c * cell, top: r * cell, width: cell, height: cell, backgroundColor: dark ? DARK : LIGHT, zIndex: sliding ? 2 : 1 }]}>
            {last?.includes(sq) && <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(246, 212, 70, 0.3)' }]} />}
            {picked === sq && <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(246, 212, 70, 0.6)' }]} />}
            {disc &&
              (sliding ? (
                <SlideIn key={slide.key} dx={((slide.from % 8) - c) * cell} dy={(Math.floor(slide.from / 8) - r) * cell} ms={HOP_MS - 40}>
                  {disc}
                </SlideIn>
              ) : (
                disc
              ))}
            {targets.includes(sq) && <View style={{ position: 'absolute', width: cell * 0.3, height: cell * 0.3, borderRadius: cell, backgroundColor: 'rgba(246, 212, 70, 0.8)' }} />}
          </Pressable>
        );
      })}
      <BoardSheen size={inner} />
    </WoodFrame>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0F1712' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  sideRow: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', paddingHorizontal: 10, minHeight: 44 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mini: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' },
  square: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
