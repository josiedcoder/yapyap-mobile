import { Chess, type Move, type Square } from 'chess.js';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChessPiece, type PieceKind } from '@/components/chess-pieces';
import { BoardSheen, PieceShadow, SlideIn, TableBackdrop, WoodFrame } from '@/components/game-art';
import { GameTop, GoLiveButton, PlayerChip, ResultSheet, useTurnChime } from '@/components/game-ui';
import { Button, Chips, Sheet, Txt } from '@/components/ui';
import { bots, difficulties, type Difficulty } from '@/data/bots';
import { me } from '@/data/sample';
import { resultFor, useReportResult } from '@/lib/game-results';
import { computerMove } from '@/lib/games/chess-ai';
import type { ChessMatchState } from '@/lib/games/chess-match';
import { useSecondsLeft, type OnlineTable } from '@/lib/match';
import { haptics } from '@/lib/haptics';
import { playSound } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';

const palette = palettes.dark;
const LIGHT = '#EEDCBC';
const DARK = '#B07D55';
const sides = ['White', 'Black', 'Random'] as const;
const FILES = 'abcdefgh';
const START: Record<PieceKind, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
const WORTH: Record<PieceKind, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const opponent = bots[0];

export default function ChessScreen() {
  return (
    <AlwaysDark>
      <ChessGame />
    </AlwaysDark>
  );
}

type Over = { winner: 0 | 1 | 'draw'; why: string };

/** Chess against the computer, or online when `online` is given (the server checks every move). */
export function ChessGame({ online }: { online?: OnlineTable<ChessMatchState> }) {
  const { width, height } = useWindowDimensions();
  const [level, setLevel] = useState<Difficulty>('Medium');
  const [side, setSide] = useState<(typeof sides)[number]>('White');
  /** Moves so far (from+to+promotion), or null before a game starts. A new Chess each move keeps renders honest. */
  const [localMoves, setMoves] = useState<string[] | null>(null);
  /** Online: your move, shown straight away while the server checks it. */
  const [sent, setSent] = useState<{ base: number; lan: string } | null>(null);
  // Once the server's move list moves on, it already holds the move we sent: drop ours.
  const waiting = online && sent && online.state.moves.length === sent.base ? sent : null;
  if (sent && !waiting) setSent(null);
  const serverMoves = online?.state.moves;
  const moves = useMemo(() => (serverMoves ? (waiting ? [...serverMoves, waiting.lan] : serverMoves) : localMoves), [serverMoves, waiting, localMoves]);
  const watching = !!online?.watching;
  const embedded = online?.embedded;
  const secondsLeft = useSecondsLeft(online?.deadline ?? null);
  const seatPerson = (i: number) => {
    const p = online?.seats[i]?.person;
    return p ? { id: p.id, name: p.name, initial: p.initial, avatar: p.avatar ?? undefined } : null;
  };
  const opponentPerson = seatPerson(1) ?? opponent;
  const mePerson = seatPerson(0) ?? me;
  const g = useMemo(() => {
    const c = new Chess();
    for (const m of moves ?? []) c.move(m);
    return c;
  }, [moves]);
  const fen = moves ? g.fen() : null;
  const [localMine, setMine] = useState<'w' | 'b'>('w');
  const mine = online ? (online.state.mine ?? 'w') : localMine;
  const [picked, setPicked] = useState<Square | null>(null);
  const [promo, setPromo] = useState<Move[] | null>(null);
  const [resigned, setResigned] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);

  const ended = online?.state.winner;
  const over: Over | null = !fen
    ? null
    : online
      ? ended === undefined
        ? null
        : { winner: ended === -1 ? 'draw' : ended === 0 ? 0 : 1, why: `${online.state.why ?? 'Game over'}.` }
      : resigned
      ? { winner: 1, why: 'You resigned.' }
      : g.isCheckmate()
        ? { winner: g.turn() === mine ? 1 : 0, why: 'Checkmate.' }
        : g.isStalemate()
          ? { winner: 'draw', why: 'Stalemate: no legal move, but no check.' }
          : g.isInsufficientMaterial()
            ? { winner: 'draw', why: 'Not enough pieces left to checkmate.' }
            : g.isThreefoldRepetition()
              ? { winner: 'draw', why: 'The same position came up three times.' }
              : g.isDraw()
                ? { winner: 'draw', why: '50 moves each without a capture or a pawn move.' }
                : null;
  // Online wins are recorded by the server.
  useReportResult('chess', online ? null : resultFor(over?.winner));

  // Every move is heard: a wooden tap, a heavier knock for a capture, a bell for check.
  useEffect(() => {
    if (!moves?.length) return;
    const h = g.history({ verbose: true });
    const m = h[h.length - 1];
    if (!m) return;
    if (g.inCheck()) playSound('g-check', 0.7);
    else if (m.promotion) playSound('g-crown', 0.7);
    else if (m.captured) playSound('g-take', 0.75);
    else playSound('g-move', 0.7);
  }, [moves, g]);

  const start = () => {
    haptics.press();
    const colour = side === 'Random' ? (Math.random() < 0.5 ? 'w' : 'b') : side === 'White' ? 'w' : 'b';
    setMine(colour);
    setPicked(null);
    setResigned(false);
    setMoves([]);
  };

  const computerTurn = !online && !!fen && !over && g.turn() !== mine;
  const theirTurn = !!fen && !over && g.turn() !== mine;
  useTurnChime(!!online && !watching && !over && !!fen && g.turn() === mine, !!online);

  // The computer thinks after the board has drawn your move.
  useEffect(() => {
    if (!computerTurn || !fen) return;
    const t = setTimeout(() => {
      const m = computerMove(fen, level);
      if (!m) return;
      haptics.select();
      setMoves((ms) => [...(ms ?? []), m.from + m.to + (m.promotion ?? '')]);
    }, 450);
    return () => clearTimeout(t);
  }, [computerTurn, fen, level]);

  if (!fen) {
    if (online) return <View style={styles.screen} />;
    return (
      <View style={styles.screen}>
        <TableBackdrop base="#120E0B" glow="#8A5C36" />
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Chess" subtitle="You vs the computer" confirm={false} right={<GoLiveButton game="chess" computers={1} />} />
          <View style={styles.setup}>
            <View style={{ marginBottom: 18 }}>
              <Board size={170} game={new Chess()} flipped={false} />
            </View>
            <Txt size={30} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
              Chess
            </Txt>
            <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 300 }}>
              Checkmate the computer&apos;s king. Tap a piece, then tap where it goes.
            </Txt>
            <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)" style={{ marginTop: 18 }}>
              Level
            </Txt>
            <Chips options={difficulties} value={level} onChange={setLevel} />
            <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)">
              Play as
            </Txt>
            <Chips options={sides} value={side} onChange={setSide} />
          </View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Button label="Start game" size="lg" block haptic={false} onPress={start} />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const size = embedded ? Math.floor(Math.min(embedded.width, embedded.height - 40)) : Math.min(width - 16, height - 330, 560);
  const targets = picked ? g.moves({ square: picked, verbose: true }) : [];
  const history = g.history({ verbose: true });
  const last = history[history.length - 1];
  const myTurn = !watching && !waiting && !over && g.turn() === mine;

  const tap = (sq: Square) => {
    if (!myTurn) return;
    const piece = g.get(sq);
    if (piece && piece.color === mine) {
      haptics.select();
      setPicked(picked === sq ? null : sq);
      return;
    }
    const moves = targets.filter((m) => m.to === sq);
    if (!moves.length) {
      setPicked(null);
      return;
    }
    if (moves.length > 1) {
      setPromo(moves);
      return;
    }
    play(moves[0]);
  };

  const play = (m: Move) => {
    if (m.captured) haptics.press();
    else haptics.select();
    setPicked(null);
    setPromo(null);
    if (online) {
      setSent({ base: online.state.moves.length, lan: m.lan });
      online.send({ type: 'chess', from: m.from, to: m.to, promotion: m.promotion as 'q' | 'r' | 'b' | 'n' | undefined }).catch(() => {
        haptics.error();
        setSent(null);
      });
      return;
    }
    setMoves((ms) => [...(ms ?? []), m.lan]);
  };

  const clock = online && secondsLeft !== null && !over && secondsLeft <= 30 ? ` · ${secondsLeft}s` : '';
  const status = over
    ? over.why
    : watching
      ? `${(g.turn() === 'w' ? mePerson : opponentPerson).name}’s move${clock}`
      : theirTurn
        ? `${opponentPerson.name} is thinking…${clock}`
        : g.inCheck()
          ? `Check! Get your king to safety${clock}`
          : `Your move${clock}`;

  const board = (
    <Board
      size={size}
      game={g}
      flipped={mine === 'b'}
      picked={picked}
      targets={targets}
      last={last ? [last.from, last.to] : undefined}
      lastKey={history.length}
      onTap={tap}
    />
  );

  if (embedded) {
    return (
      <View style={{ width: embedded.width, alignItems: 'center', gap: 8 }}>
        {board}
        <Txt size={14} weight="display" color={g.inCheck() && !over ? '#FFB4A8' : palette.white} style={{ textAlign: 'center' }}>
          {status}
        </Txt>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <TableBackdrop base="#120E0B" glow="#8A5C36" />
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop
          title="Chess"
          subtitle={online ? 'Online match' : `You vs the computer · ${level}`}
          onClose={online?.onLeave}
          right={
            !online && !over && history.length > 0 ? (
              <Pressable accessibilityRole="button" onPress={() => setConfirmResign(true)} hitSlop={8} style={styles.resign}>
                <Txt size={12} weight="bold" color={palette.white}>
                  Resign
                </Txt>
              </Pressable>
            ) : undefined
          }
        />
        <View style={styles.body}>
          <SideRow game={g} colour={mine === 'w' ? 'b' : 'w'} active={theirTurn}>
            <PlayerChip person={opponentPerson} cpu={online ? !!online.seats[1]?.bot : true} active={theirTurn} />
          </SideRow>
          {board}
          <SideRow game={g} colour={mine} active={!over && g.turn() === mine}>
            <PlayerChip person={mePerson} you={!watching} cpu={online ? !!online.seats[0]?.bot : false} active={!over && g.turn() === mine} />
          </SideRow>
          <Txt size={16} weight="display" color={g.inCheck() && !over ? '#FFB4A8' : palette.white} style={{ textAlign: 'center', marginTop: 6 }}>
            {status}
          </Txt>
        </View>
      </SafeAreaView>

      <Sheet open={!!promo} onClose={() => setPromo(null)} title="Turn your pawn into">
        <View style={styles.promoRow}>
          {(['q', 'r', 'b', 'n'] as const).map((k) => {
            const m = promo?.find((x) => x.promotion === k);
            return (
              <Pressable key={k} accessibilityRole="button" accessibilityLabel={{ q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[k]} onPress={() => m && play(m)} style={styles.promoPick}>
                <ChessPiece kind={k} white={mine === 'w'} size={56} />
              </Pressable>
            );
          })}
        </View>
      </Sheet>

      <Sheet open={confirmResign} onClose={() => setConfirmResign(false)} title="Resign this game?">
        <Txt color={palette.muted} style={{ marginBottom: 14 }}>
          It counts as a loss.
        </Txt>
        <View style={{ gap: 8 }}>
          <Button
            label="Resign"
            size="lg"
            block
            onPress={() => {
              setConfirmResign(false);
              setResigned(true);
            }}
          />
          <Button label="Keep playing" variant="ghost" block onPress={() => setConfirmResign(false)} />
        </View>
      </Sheet>

      <ResultSheet
        open={!!over}
        outcome={!over || watching ? undefined : over.winner === 0 ? 'win' : over.winner === 'draw' ? 'draw' : 'lose'}
        title={
          over?.winner === 'draw'
            ? "It's a draw"
            : watching
              ? `${(over?.winner === 0 ? mePerson : opponentPerson).name} won`
              : over?.winner === 0
                ? `${over.why.startsWith('Checkmate') ? 'Checkmate. ' : ''}You won!`
                : `${opponentPerson.name} won`
        }
        coins={over?.winner === 0 && !online ? 20 : undefined}
        note={over?.winner === 0 && !watching ? (online ? 'Your win counts in Rankings.' : 'Practice games are just for fun. Real matches count in Rankings.') : over?.why}
        onAgain={online ? online.rematch : () => setMoves(null)}
        againLabel={online ? 'Rematch' : 'New game'}
      />
    </View>
  );
}

/** A player's chip, the pieces they've taken and how far ahead that puts them. */
function SideRow({ game, colour, active, children }: { game: Chess; colour: 'w' | 'b'; active: boolean; children: React.ReactNode }) {
  const left: Record<string, number> = {};
  for (const row of game.board()) for (const sq of row) if (sq) left[sq.color + sq.type] = (left[sq.color + sq.type] ?? 0) + 1;
  const other = colour === 'w' ? 'b' : 'w';
  const taken: PieceKind[] = [];
  let ahead = 0;
  for (const k of ['q', 'r', 'b', 'n', 'p'] as const) {
    const gone = START[k] - (left[other + k] ?? 0);
    const lost = START[k] - (left[colour + k] ?? 0);
    for (let i = 0; i < gone; i++) taken.push(k);
    ahead += (gone - lost) * WORTH[k];
  }
  return (
    <View style={[styles.sideRow, { opacity: active ? 1 : 0.85 }]}>
      {children}
      <View style={styles.taken}>
        {taken.map((k, i) => (
          <View key={i} style={{ marginLeft: i && taken[i - 1] === k ? -9 : 0 }}>
            <ChessPiece kind={k} white={other === 'w'} size={20} />
          </View>
        ))}
        {ahead > 0 && (
          <Txt size={12} weight="bold" color="rgba(255,255,255,0.7)" style={{ marginLeft: 4 }}>
            +{ahead}
          </Txt>
        )}
      </View>
    </View>
  );
}

function Board({
  size,
  game,
  flipped,
  picked,
  targets = [],
  last,
  lastKey = 0,
  onTap,
}: {
  size: number;
  lastKey?: number;
  game: Chess;
  flipped: boolean;
  picked?: Square | null;
  targets?: Move[];
  last?: [Square, Square];
  onTap?: (sq: Square) => void;
}) {
  // A wooden frame around the squares.
  const frame = Math.round(size * 0.03) + 4;
  const inner = size - frame * 2;
  const cell = inner / 8;
  const board = game.board();
  const checked = game.inCheck() ? game.turn() : null;
  const labels = size > 240;
  /** Where a square sits on screen, in cells. */
  const at = (sq: Square): [number, number] => {
    const r = 8 - Number(sq[1]);
    const c = FILES.indexOf(sq[0]);
    return [flipped ? 7 - r : r, flipped ? 7 - c : c];
  };
  const from = last ? at(last[0]) : null;
  return (
    <WoodFrame size={size} frame={frame}>
      {Array.from({ length: 64 }, (_, i) => {
        const vr = Math.floor(i / 8);
        const vc = i % 8;
        const r = flipped ? 7 - vr : vr;
        const c = flipped ? 7 - vc : vc;
        const sq = `${FILES[c]}${8 - r}` as Square;
        const piece = board[r][c];
        const dark = (r + c) % 2 === 1;
        const target = targets.find((m) => m.to === sq);
        const lit = last?.includes(sq);
        const inCheck = piece?.type === 'k' && piece.color === checked;
        return (
          <Pressable
            key={sq}
            accessibilityLabel={piece ? `${piece.color === 'w' ? 'White' : 'Black'} ${NAMES[piece.type]} on ${sq}` : sq}
            disabled={!onTap}
            onPress={() => onTap?.(sq)}
            style={[styles.square, { left: vc * cell, top: vr * cell, width: cell, height: cell, backgroundColor: dark ? DARK : LIGHT, zIndex: last?.[1] === sq ? 2 : 1 }]}>
            {lit && <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(246, 212, 70, 0.45)' }]} />}
            {picked === sq && <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(246, 212, 70, 0.75)' }]} />}
            {inCheck && <View style={[styles.check, { borderRadius: cell / 2 }]} />}
            {piece && <PieceShadow size={cell} />}
            {piece &&
              (last?.[1] === sq && from ? (
                <SlideIn key={lastKey} dx={(from[1] - vc) * cell} dy={(from[0] - vr) * cell}>
                  <ChessPiece kind={piece.type} white={piece.color === 'w'} size={cell * 0.92} />
                </SlideIn>
              ) : (
                <ChessPiece kind={piece.type} white={piece.color === 'w'} size={cell * 0.92} />
              ))}
            {target &&
              (target.captured ? (
                <View style={[styles.ring, { borderRadius: cell / 2, borderWidth: cell * 0.08 }]} />
              ) : (
                <View style={{ position: 'absolute', width: cell * 0.3, height: cell * 0.3, borderRadius: cell, backgroundColor: 'rgba(30, 20, 10, 0.35)' }} />
              ))}
            {labels && vc === 0 && (
              <Txt size={9} weight="bold" color={dark ? LIGHT : DARK} style={styles.rank}>
                {8 - r}
              </Txt>
            )}
            {labels && vr === 7 && (
              <Txt size={9} weight="bold" color={dark ? LIGHT : DARK} style={styles.file}>
                {FILES[c]}
              </Txt>
            )}
          </Pressable>
        );
      })}
      <BoardSheen size={inner} />
    </WoodFrame>
  );
}

const NAMES: Record<PieceKind, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#15110E' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  sideRow: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', paddingHorizontal: 10, minHeight: 44 },
  taken: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', flex: 1 },
  square: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  check: { position: 'absolute', top: 2, left: 2, right: 2, bottom: 2, backgroundColor: 'rgba(229, 36, 63, 0.75)' },
  ring: { position: 'absolute', top: 1, left: 1, right: 1, bottom: 1, borderColor: 'rgba(30, 20, 10, 0.35)' },
  rank: { position: 'absolute', top: 1, left: 2 },
  file: { position: 'absolute', bottom: 0, right: 3 },
  resign: { height: 32, paddingHorizontal: 12, borderRadius: 16, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  promoRow: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 12 },
  promoPick: { width: 72, height: 72, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: LIGHT },
});
