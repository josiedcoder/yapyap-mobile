import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SlideIn, TableBackdrop } from '@/components/game-art';
import { GoLiveButton, OutcomeMoment, RematchAsk, useTurnChime } from '@/components/game-ui';
import { Icon } from '@/components/icon';
import { Avatar, Button, Chips, Coin, PersonAvatar, Sheet, Txt } from '@/components/ui';
import { CardBack, ShapeMark, WhotCard } from '@/components/whot-card';
import { me } from '@/data/sample';
import { haptics } from '@/lib/haptics';
import { playSound } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { botMove, canPlay, deal, goMarket, play, shapeName, shapes, top, type Card, type Event, type Shape, type WhotState } from '@/lib/games/whot';
import { palettes } from '@/theme';
import { resultFor, useReportResult } from '@/lib/game-results';
import { useSecondsLeft, type OnlineTable } from '@/lib/match';

const palette = palettes.dark;

const bots = [
  { name: 'Ada', initial: 'A' },
  { name: 'Tayo', initial: 'T' },
  { name: 'Kwesi', initial: 'K' },
];
const opponentOptions = ['1 player', '2 players', '3 players'] as const;
const BOT_DELAY = 1100;
const WIN_COINS = 50;

/** Felt table colours; the game sits on its own surface in both themes. */
const felt = ['#173A2A', '#0C2118'] as const;

export default function WhotScreen() {
  return (
    <AlwaysDark>
      <WhotTable />
    </AlwaysDark>
  );
}

/** Whot against the computer, or an online match when `online` is given (the server deals and checks moves). */
export function WhotTable({ online }: { online?: OnlineTable<WhotState> }) {
  const [opponents, setOpponents] = useState<(typeof opponentOptions)[number]>('3 players');
  const [local, setGame] = useState<WhotState | null>(null);
  const game = online ? online.state : local;
  // Online wins are recorded by the server.
  useReportResult('whot', online ? null : resultFor(game?.winner));
  const [sending, setSending] = useState(false);
  const secondsLeft = useSecondsLeft(online?.deadline ?? null);
  const [asking, setAsking] = useState<Card | null>(null);
  const [nope, setNope] = useState(false);
  /** Events already seen; null until an online table first arrives, so opening a game part-way doesn't replay its history. */
  const seen = useRef<number | null>(online ? null : 0);
  const { width } = useWindowDimensions();
  /** Watching a game in a live: seat 0 is the host, and every hand is face down. */
  const watching = !!online?.watching;
  const embedded = online?.embedded;
  // Five cards fit across the screen; more scroll sideways.
  const cardWidth = Math.min(embedded ? 58 : 70, Math.floor((Math.min(embedded?.width ?? width, 600) - 32 - 6 * 4) / 5));

  const names = online ? online.seats.map((s, i) => (i === 0 && !watching ? 'You' : s.person.name)) : ['You', ...bots.map((b) => b.name)];
  /** Your move: sent to the server online, played straight away against the computer. */
  const send = (action: { type: 'play'; cardId: string; request?: Shape } | { type: 'market' }) => {
    if (!game) return;
    if (!online) {
      setGame(action.type === 'play' ? play(game, 0, action.cardId, action.request) : goMarket(game, 0));
      return;
    }
    if (sending) return;
    setSending(true);
    void online
      .send(action)
      .catch(() => haptics.error())
      .finally(() => setSending(false));
  };
  const start = () => {
    haptics.press();
    seen.current = 0;
    playSound('g-shuffle', 0.7);
    setGame(deal(1 + opponentOptions.indexOf(opponents) + 1));
  };

  // The computer takes its turn after a short pause so you can follow along.
  useEffect(() => {
    if (online || !game || game.winner !== undefined || game.turn === 0) return;
    const t = setTimeout(() => {
      setGame((g) => {
        if (!g || g.winner !== undefined || g.turn === 0) return g;
        const m = botMove(g, g.turn);
        return m.cardId ? play(g, g.turn, m.cardId, m.request) : goMarket(g, g.turn);
      });
    }, BOT_DELAY);
    return () => clearTimeout(t);
  }, [game, online]);

  // Feel it when something happens to you.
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
    if (fresh.some((e) => e.kind === 'reshuffle')) playSound('g-shuffle', 0.6);
    if (fresh.some((e) => e.kind === 'market' && e.seat === 0 && (e.reason === 'pick2' || e.reason === 'pick3'))) playSound('g-wrong', 0.6);
    else if (fresh.some((e) => e.kind === 'play' && (e.card.n === 2 || e.card.n === 8 || e.card.shape === 'whot'))) playSound('g-take', 0.6);
    else if (fresh.some((e) => e.kind === 'play')) playSound('g-card', 0.7);
    else if (fresh.some((e) => e.kind === 'market')) playSound('g-draw', 0.6);
    if (game.winner !== undefined && fresh.length) {
      if (game.winner === 0) haptics.success();
      else haptics.warning();
      return;
    }
    if (fresh.some((e) => e.kind === 'market' && e.seat === 0 && (e.reason === 'pick2' || e.reason === 'pick3'))) haptics.warning();
    else if (fresh.some((e) => e.kind === 'skip' && e.seat === 0)) haptics.warning();
  }, [game, watching]);

  useTurnChime(!!game && !watching && game.turn === 0 && game.winner === undefined, !!online);

  if (!game) return online ? <View style={styles.screen} /> : <Setup opponents={opponents} setOpponents={setOpponents} onStart={start} />;

  const myTurn = !watching && game.turn === 0 && game.winner === undefined && !sending;
  const hand = [...game.hands[0]].sort((a, b) => shapes.indexOf(a.shape as never) - shapes.indexOf(b.shape as never) || a.n - b.n);
  const anyPlayable = myTurn && hand.some((c) => canPlay(game, c));
  const last = game.events[game.events.length - 1];

  const tapCard = (c: Card) => {
    if (!myTurn) return;
    if (!canPlay(game, c)) {
      haptics.error();
      setNope(true);
      setTimeout(() => setNope(false), 1400);
      return;
    }
    if (c.shape === 'whot') {
      haptics.tap();
      setAsking(c);
      return;
    }
    haptics.tap();
    send({ type: 'play', cardId: c.id });
  };

  const ask = (shape: Shape) => {
    if (!asking) return;
    haptics.select();
    send({ type: 'play', cardId: asking.id, request: shape });
    setAsking(null);
  };

  const market = () => {
    if (!myTurn) return;
    haptics.tap();
    send({ type: 'market' });
  };

  const status = watching
    ? game.winner !== undefined
      ? `${names[game.winner]} checked up`
      : `${names[game.turn]}’s turn`
    : game.winner !== undefined
      ? game.winner === 0
        ? 'Check up! You won'
        : `${names[game.winner]} checked up`
      : nope
        ? 'That card doesn’t match'
        : myTurn
          ? anyPlayable
            ? game.request
              ? `Your turn · play a ${shapeName[game.request]} or a Whot`
              : `Your turn · match ${shapeName[top(game).shape]} or ${top(game).n}`
            : 'Nothing fits · go to market'
          : `${names[game.turn]} is playing…`;
  const clock = online && secondsLeft !== null && game.winner === undefined && secondsLeft <= 20 ? ` · ${secondsLeft}s` : '';

  const pileW = embedded ? 60 : 78;
  const topW = embedded ? 72 : 92;
  // The card on top flies in from whoever played it, onto a messy pile of the ones before.
  const lastPlay = [...game.events].reverse().find((e) => e.kind === 'play');
  const under = game.pile.slice(-3, -1);
  const tableEl = (
    <View style={[styles.table, embedded && styles.tableEmbedded]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Market, ${game.market.length} cards`}
        onPress={market}
        disabled={!myTurn}
        style={[styles.pileBox, myTurn && !anyPlayable && styles.marketHint]}>
        <View>
          <CardBack width={pileW} style={styles.stack2} />
          <CardBack width={pileW} style={styles.stack1} />
          <CardBack width={pileW} />
        </View>
        <Txt size={12} weight="semibold" color="rgba(255,255,255,0.8)">
          Market · {game.market.length}
        </Txt>
      </Pressable>
      <View style={styles.pileBox}>
        <View>
          {under.map((c, i) => (
            <View key={c.id} style={[styles.under, { transform: [{ rotate: `${i === 0 ? -9 : 7}deg` }] }]}>
              <WhotCard card={c} width={topW} />
            </View>
          ))}
          <View style={styles.cardShadow}>
            {lastPlay && game.pile.length > 1 ? (
              <SlideIn key={top(game).id + game.pile.length} dx={0} dy={lastPlay.seat === 0 && !watching ? 260 : -200} ms={260}>
                <WhotCard card={top(game)} width={topW} />
              </SlideIn>
            ) : (
              <WhotCard card={top(game)} width={topW} />
            )}
          </View>
        </View>
        {game.request ? (
          <View style={styles.request}>
            <Txt size={12} weight="semibold" color={palette.white}>
              Asked for
            </Txt>
            <View style={styles.requestMark}>
              <ShapeMark shape={game.request} size={14} />
            </View>
            <Txt size={12} weight="bold" color={palette.white}>
              {shapeName[game.request]}
            </Txt>
          </View>
        ) : (
          <Txt size={12} weight="semibold" color="rgba(255,255,255,0.8)">
            On the table
          </Txt>
        )}
      </View>
    </View>
  );
  const statusEl = (
    <View style={[styles.statusBox, embedded && styles.statusEmbedded]}>
      {last && (
        <Txt size={13} color="rgba(255,255,255,0.75)" style={{ textAlign: 'center' }}>
          {describe(last, names, watching)}
        </Txt>
      )}
      <Txt size={18} weight="display" color={nope ? '#FFB3B3' : palette.white} style={{ textAlign: 'center' }}>
        {status}
        {clock}
      </Txt>
    </View>
  );
  const handEl = (
    <View style={styles.mine}>
      <View style={styles.mineHead}>
        {online?.seats[0] ? <PersonAvatar person={online.seats[0].person} size={30} ring={myTurn ? palette.white : 'transparent'} /> : <Avatar initial={me.initial} source={me.avatar} size={30} ring={myTurn ? palette.white : 'transparent'} />}
        <Txt weight="bold" color={palette.white} style={{ flex: 1 }}>
          You · {hand.length === 1 ? 'Last card!' : `${hand.length} cards`}
        </Txt>
        {myTurn && (
          <Button label="Go to market" variant={anyPlayable ? 'ghost' : 'primary'} size="sm" haptic={false} onPress={market} />
        )}
      </View>
      <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hand}>
        {hand.map((c) => {
          const ok = myTurn && canPlay(game, c);
          return (
            <Pressable key={c.id} accessibilityRole="button" accessibilityState={{ disabled: !ok }} onPress={() => tapCard(c)} style={{ transform: [{ translateY: ok ? -12 : 0 }] }}>
              <WhotCard card={c} width={cardWidth} dim={myTurn && !ok} />
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
  const askSheet = (
    <Sheet open={!!asking} onClose={() => setAsking(null)} title="Ask for a shape">
      <Txt size={13} color={palette.muted} style={{ marginBottom: 12 }}>
        The next player must play this shape, or a Whot.
      </Txt>
      <View style={styles.shapeGrid}>
        {shapes.map((s) => (
          <Pressable key={s} accessibilityRole="button" accessibilityLabel={shapeName[s]} onPress={() => ask(s)} style={styles.shapeBtn}>
            <ShapeMark shape={s} size={30} />
            <Txt size={12} weight="semibold" color="#3A2A1E">
              {shapeName[s]}
            </Txt>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );

  if (embedded) {
    return (
      <View style={[styles.embedded, { width: embedded.width, height: embedded.height }]}>
        <TableBackdrop base={felt[1]} glow="#3FA56A" />
        {tableEl}
        {statusEl}
        {!watching && handEl}
        {askSheet}
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <TableBackdrop base={felt[1]} glow="#3FA56A" />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.top}>
          <Pressable accessibilityRole="button" accessibilityLabel="Leave game" onPress={online?.onLeave ?? (() => router.back())} hitSlop={8} style={styles.round}>
            <Icon name="x" color={palette.white} />
          </Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Txt weight="display" size={17} color={palette.white}>
              Whot
            </Txt>
            <Txt size={11} color="rgba(255,255,255,0.65)">
              {online ? 'Online match' : 'You vs the computer'}
            </Txt>
          </View>
          {online ? <View style={{ width: 40 }} /> : <GoLiveButton game="whot" computers={game.hands.length - 1} />}
        </View>

        <View style={styles.seats}>
          {game.hands.slice(1).map((h, i) => {
            const seat = i + 1;
            const on = game.turn === seat && game.winner === undefined;
            const person = online?.seats[seat]?.person;
            const cpu = online ? !!online.seats[seat]?.bot : true;
            return (
              <View key={seat} style={[styles.seat, on && styles.seatOn]}>
                {person ? <PersonAvatar person={person} size={40} ring={on ? palette.white : 'transparent'} /> : <Avatar initial={bots[i]!.initial} size={40} ring={on ? palette.white : 'transparent'} />}
                <View style={styles.nameRow}>
                  <Txt size={13} weight="bold" color={palette.white} numberOfLines={1} style={{ flexShrink: 1 }}>
                    {person?.name ?? bots[i]!.name}
                  </Txt>
                  {cpu && (
                    <View style={styles.cpu}>
                      <Txt size={9} weight="bold" color="rgba(255,255,255,0.8)">
                        CPU
                      </Txt>
                    </View>
                  )}
                </View>
                <View style={styles.backs}>
                  {h.slice(0, 6).map((c, k) => (
                    <CardBack key={c.id} width={18} style={k > 0 && { marginLeft: -11 }} />
                  ))}
                </View>
                <Txt size={11} color="rgba(255,255,255,0.7)">
                  {h.length === 1 ? 'Last card!' : `${h.length} cards`}
                </Txt>
              </View>
            );
          })}
        </View>

        {tableEl}
        {statusEl}
        {handEl}
      </SafeAreaView>

      {askSheet}

      <Sheet open={game.winner !== undefined} onClose={() => router.back()}>
        <View style={{ alignItems: 'center', gap: 8, paddingVertical: 12 }}>
          <OutcomeMoment open={game.winner !== undefined} outcome={watching || game.winner === undefined ? undefined : game.winner === 0 ? 'win' : 'lose'} />
          {game.winner === 0 ? (
            <>
              <Txt size={26} weight="display">
                You won!
              </Txt>
              {!online && (
                <View style={styles.nameRow}>
                  <Coin size={18} />
                  <Txt weight="bold">+{WIN_COINS} coins</Txt>
                </View>
              )}
              <Txt size={13} color={palette.muted}>
                {online ? 'Your win counts in Rankings.' : 'Practice games are just for fun. Real matches count in Rankings.'}
              </Txt>
            </>
          ) : (
            <>
              <Txt size={26} weight="display">
                {names[game.winner ?? 1]} won
              </Txt>
              <Txt size={13} color={palette.muted}>
                You had {game.hands[0].length} card{game.hands[0].length === 1 ? '' : 's'} left. Run it back?
              </Txt>
            </>
          )}
        </View>
        <View style={{ gap: 8 }}>
          {online && <RematchAsk />}
          <Button label={online ? 'Rematch' : 'Play again'} size="lg" block onPress={online ? online.rematch : start} />
          <Button label="Back to games" variant="ghost" block onPress={() => router.back()} />
        </View>
      </Sheet>
    </View>
  );
}

function describe(e: Event, names: string[], watching = false) {
  if (e.kind === 'reshuffle') return 'Market ran out · the table was shuffled back in';
  const who = names[e.seat] ?? '';
  const you = !watching && e.seat === 0;
  if (e.kind === 'skip') return you ? 'Suspension · you miss this turn' : `Suspension · ${who} misses a turn`;
  if (e.kind === 'market') {
    if (e.reason === 'pick2') return you ? 'Pick two · you picked 2' : `Pick two · ${who} picked 2`;
    if (e.reason === 'pick3') return you ? 'Pick three · you picked 3' : `Pick three · ${who} picked 3`;
    if (e.reason === 'general') return 'General market · everyone else picked 1';
    return you ? 'You went to market' : `${who} went to market`;
  }
  const verb = you ? 'You played' : `${who} played`;
  const c = e.card;
  if (c.shape === 'whot') return `${verb} Whot · asked for ${shapeName[e.request ?? 'circle']}`;
  const extra = c.n === 1 ? ' · hold on' : c.n === 14 ? ' · general market' : c.n === 8 ? ' · suspension' : '';
  return `${verb} ${shapeName[c.shape]} ${c.n}${extra}`;
}

function Setup({ opponents, setOpponents, onStart }: { opponents: (typeof opponentOptions)[number]; setOpponents: (v: (typeof opponentOptions)[number]) => void; onStart: () => void }) {
  return (
    <View style={styles.screen}>
      <TableBackdrop base={felt[1]} glow="#3FA56A" />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.top}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} hitSlop={8} style={styles.round}>
            <Icon name="x" color={palette.white} />
          </Pressable>
          <View style={{ flex: 1 }} />
          <GoLiveButton game="whot" computers={opponentOptions.indexOf(opponents) + 1} />
        </View>
        <View style={styles.setup}>
          <View style={styles.fan}>
            <WhotCard card={{ id: 'a', shape: 'star', n: 7 }} width={84} style={{ transform: [{ rotate: '-14deg' }, { translateX: 30 }] }} />
            <WhotCard card={{ id: 'b', shape: 'whot', n: 20 }} width={92} style={{ zIndex: 2, transform: [{ translateY: -10 }] }} />
            <WhotCard card={{ id: 'c', shape: 'triangle', n: 2 }} width={84} style={{ transform: [{ rotate: '14deg' }, { translateX: -30 }] }} />
          </View>
          <Txt size={30} weight="display" color={palette.white}>
            Whot vs computer
          </Txt>
          <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 300 }}>
            Match the shape or number. Pick two, hold on, suspension and general market all count.
          </Txt>
          <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)" style={{ marginTop: 18 }}>
            How many computer players?
          </Txt>
          <Chips options={opponentOptions} value={opponents} onChange={setOpponents} />
        </View>
        <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
          <Button label="Deal cards" size="lg" block haptic={false} onPress={onStart} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: felt[1] },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 4, height: 52 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.25)' },
  seats: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingHorizontal: 12, marginTop: 6 },
  seat: { flex: 1, maxWidth: 120, alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.18)', borderWidth: 1, borderColor: 'transparent' },
  seatOn: { borderColor: 'rgba(255,255,255,0.55)', backgroundColor: 'rgba(255,255,255,0.08)' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cpu: { paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)' },
  backs: { flexDirection: 'row', height: 26, alignItems: 'center' },
  table: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 34 },
  pileBox: { alignItems: 'center', gap: 10, padding: 8, borderRadius: 16 },
  under: { position: 'absolute', left: 0, top: 0, opacity: 0.9 },
  cardShadow: { shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  marketHint: { backgroundColor: 'rgba(255,210,31,0.14)', borderWidth: 1, borderColor: 'rgba(255,210,31,0.6)' },
  stack1: { position: 'absolute', top: -3, left: 2 },
  stack2: { position: 'absolute', top: -6, left: 4 },
  request: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.35)' },
  requestMark: { width: 20, height: 20, borderRadius: 4, backgroundColor: '#FFF8EC', alignItems: 'center', justifyContent: 'center' },
  statusBox: { gap: 4, paddingHorizontal: 20, minHeight: 64, justifyContent: 'center' },
  statusEmbedded: { minHeight: 0, paddingVertical: 6 },
  tableEmbedded: { gap: 24 },
  embedded: { borderRadius: 18, overflow: 'hidden', justifyContent: 'space-between' },
  mine: { paddingTop: 10, paddingBottom: 6, backgroundColor: 'rgba(0,0,0,0.22)', borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  mineHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, minHeight: 34 },
  hand: { gap: 6, paddingHorizontal: 16, paddingTop: 22, paddingBottom: 8 },
  shapeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  shapeBtn: { width: '31%', flexGrow: 1, alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: 14, backgroundColor: '#FFF8EC' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  fan: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 22 },
});
