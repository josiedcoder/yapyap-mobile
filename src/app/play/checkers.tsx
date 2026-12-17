import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { GameTop, PlayerChip, ResultSheet } from '@/components/game-ui';
import { Button, Chips, Txt } from '@/components/ui';
import { bots, difficulties, type Difficulty } from '@/data/bots';
import { me } from '@/data/sample';
import { resultFor, useReportResult } from '@/lib/game-results';
import { computerMove, count, isKing, legalMoves, newCheckers, play, sideOf, type CheckersMove, type CheckersState } from '@/lib/games/checkers';
import { haptics } from '@/lib/haptics';
import { playSound } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';

const palette = palettes.dark;
const LIGHT = '#F1E3C6';
const DARK = '#3F6B4A';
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

function CheckersGame() {
  const { width, height } = useWindowDimensions();
  const [level, setLevel] = useState<Difficulty>('Medium');
  const [game, setGame] = useState<CheckersState | null>(null);
  /** The board on screen; trails `game` while a jump plays back hop by hop. */
  const [shown, setShown] = useState<number[] | null>(null);
  const [hops, setHops] = useState<{ board: number[]; wait: number }[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  useReportResult('checkers', resultFor(game?.winner));

  const start = () => {
    haptics.press();
    const g = newCheckers();
    setGame(g);
    setShown(g.board);
    setHops([]);
    setPicked(null);
  };

  /** Plays a move, and queues each hop of a multi-jump so you can follow it. */
  const move = (g: CheckersState, m: CheckersMove) => {
    const next = play(g, m);
    const frames: { board: number[]; wait: number }[] = [];
    let b = g.board.slice();
    for (let i = 1; i < m.path.length; i++) {
      b = b.slice();
      b[m.path[i]] = b[m.path[i - 1]];
      b[m.path[i - 1]] = 0;
      if (m.jumped[i - 1] !== undefined) b[m.jumped[i - 1]] = 0;
      frames.push({ board: i === m.path.length - 1 ? next.board : b, wait: i === 1 ? 0 : HOP_MS });
    }
    setHops((h) => [...h, ...frames]);
    setGame(next);
    setPicked(null);
  };

  const busy = hops.length > 0;

  useEffect(() => {
    const f = hops[0];
    if (!f) return;
    const t = setTimeout(() => {
      setShown(f.board);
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

  // The computer moves once your move has finished playing back.
  useEffect(() => {
    if (!game || busy || game.winner !== undefined || game.turn !== 1) return;
    const t = setTimeout(() => {
      const m = computerMove(game, level);
      if (m) move(game, m);
    }, 500);
    return () => clearTimeout(t);
  });

  if (!game || !shown) {
    return (
      <View style={styles.screen}>
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Checkers" subtitle="You vs the computer" />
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

  const size = Math.min(width - 16, height - 300, 560);
  const over = game.winner !== undefined && !busy;
  const myTurn = !over && !busy && game.turn === 0;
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
  const status = over
    ? game.winner === 0
      ? `${opponent.name} has no moves left`
      : game.winner === 'draw'
        ? 'No captures in 40 moves each'
        : 'You have no moves left'
    : myTurn
      ? mustJump
        ? 'You must jump'
        : 'Your move'
      : game.turn === 1 && !busy
        ? `${opponent.name} is thinking…`
        : ' ';

  return (
    <View style={styles.screen}>
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title="Checkers" subtitle={`You vs the computer · ${level}`} />
        <View style={styles.body}>
          <View style={styles.sideRow}>
            <PlayerChip person={opponent} cpu active={game.turn === 1 && !over} />
            <Count men={theirs.men} kings={theirs.kings} colour={THEIRS} />
          </View>
          <Board
            size={size}
            board={shown}
            picked={picked}
            movable={myTurn && picked === null ? movable : undefined}
            targets={targets.map((t) => t.path[t.path.length - 1])}
            last={busy ? undefined : game.last?.path}
            onTap={tap}
          />
          <View style={styles.sideRow}>
            <PlayerChip person={me} you active={myTurn} />
            <Count men={mine.men} kings={mine.kings} colour={MINE} />
          </View>
          <Txt size={16} weight="display" color={palette.white} style={{ textAlign: 'center', marginTop: 6 }}>
            {status}
          </Txt>
        </View>
      </SafeAreaView>
      <ResultSheet
        outcome={!over ? undefined : game.winner === 0 ? 'win' : game.winner === 'draw' ? 'draw' : 'lose'}
        open={over}
        title={game.winner === 0 ? 'You won!' : game.winner === 'draw' ? "It's a draw" : `${opponent.name} won`}
        coins={game.winner === 0 ? 20 : undefined}
        note={game.winner === 0 ? 'Practice games are free. Real matches pay out to the winner.' : status}
        onAgain={() => setGame(null)}
        againLabel="New game"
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
  onTap,
}: {
  size: number;
  board: number[];
  picked?: number | null;
  movable?: Set<number>;
  targets?: number[];
  last?: number[];
  onTap?: (sq: number) => void;
}) {
  // The frame sits outside the squares.
  const cell = (size - 6) / 8;
  const d = cell * 0.78;
  return (
    <View style={[styles.board, { width: size, height: size }]}>
      {board.map((p, sq) => {
        const r = Math.floor(sq / 8);
        const c = sq % 8;
        const dark = (r + c) % 2 === 1;
        const side = sideOf(p);
        const colour = side === 0 ? MINE : THEIRS;
        return (
          <Pressable
            key={sq}
            disabled={!onTap || !dark}
            onPress={() => onTap?.(sq)}
            accessibilityLabel={p ? `${side === 0 ? 'Your' : 'Computer'} ${isKing(p) ? 'king' : 'piece'}` : undefined}
            style={[styles.square, { left: c * cell, top: r * cell, width: cell, height: cell, backgroundColor: dark ? DARK : LIGHT }]}>
            {last?.includes(sq) && <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(246, 212, 70, 0.3)' }]} />}
            {picked === sq && <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(246, 212, 70, 0.6)' }]} />}
            {p > 0 && (
              <View
                style={[
                  styles.piece,
                  {
                    width: d,
                    height: d,
                    borderRadius: d / 2,
                    backgroundColor: colour,
                    borderColor: movable?.has(sq) ? '#F6D446' : side === 0 ? '#FF8A9A' : '#5A524C',
                  },
                ]}>
                <View style={{ width: d * 0.62, height: d * 0.62, borderRadius: d, borderWidth: 1.5, borderColor: side === 0 ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
                  {isKing(p) && (
                    <Svg width={d * 0.42} height={d * 0.42} viewBox="0 0 24 24">
                      <Path d="M3 8 L7.5 12 L12 5 L16.5 12 L21 8 L19 18 H5 Z" fill="#F6D446" />
                    </Svg>
                  )}
                </View>
              </View>
            )}
            {targets.includes(sq) && <View style={{ width: cell * 0.3, height: cell * 0.3, borderRadius: cell, backgroundColor: 'rgba(246, 212, 70, 0.8)' }} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0F1712' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  sideRow: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', paddingHorizontal: 10, minHeight: 44 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mini: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' },
  board: { borderRadius: 8, overflow: 'hidden', borderWidth: 3, borderColor: '#5B3B25' },
  square: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  piece: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});
