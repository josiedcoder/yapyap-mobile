import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { GameLogo } from '@/components/game-logo';
import { Icon } from '@/components/icon';
import { ParticipantVideo, useSpeakingIds } from '@/components/live-media';
import { fillsLive, MatchTable, seatLine } from '@/components/match-table';
import { Button, Media, PersonAvatar, Sheet, Txt } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { type Color, type LudoState } from '@/lib/games/ludo';
import type { WhotState } from '@/lib/games/whot';
import { haptics } from '@/lib/haptics';
import { createMatch, MATCH_GAMES, MATCH_NAMES, maxOpponents, useMatch, useSecondsLeft, type Match, type MatchAction, type MatchGame, type MatchPlayer } from '@/lib/match';
import { useSocketEvent } from '@/lib/realtime';
import { useSession } from '@/lib/session';
import type { LiveDetail, Person } from '@/lib/types';

/*
 * A game played in a live, laid out the way the big social game apps do it (Yalla Ludo, WePlay,
 * streamers' facecam layouts): the board is the stage and gets most of the room, and every player
 * sits in a tile above it — their camera, or their photo when it's off — ringed in their colour
 * and lit up on their turn, so you can see the faces and the game at once.
 */

export type LiveGame = NonNullable<LiveDetail['game']>;

/** The space a player tile row and its header take above the board. */
export const GAME_STRIP = 128;
/** Ludo needs this much under the board for the dice. */
export const DICE_ROW = 80;

const tint: Record<Color, string> = { red: '#E2483D', green: '#2FA35B', yellow: '#EDB92E', blue: '#2F7FE0' };
const SPEAKING = '#25D366';
/** The host's "wants to play you" bar, which takes its room from the board. */
const REQUEST_H = 62;

/** The game in a live: from the live's details, then kept current as games start in the room. */
export function useLiveGame(liveId: string, initial: LiveGame | null | undefined) {
  const [game, setGame] = useState<LiveGame | null>(initial ?? null);
  const [from, setFrom] = useState(initial);
  const [closed, setClosed] = useState<string | null>(null);
  if (initial !== from) {
    setFrom(initial);
    if (initial !== undefined) setGame(initial);
  }
  useSocketEvent<LiveGame & { liveId: string }>('live:game', (g) => {
    if (g.liveId === liveId) setGame({ id: g.id, game: g.game, status: g.status });
  });
  const shown = game && game.id !== closed && game.status !== 'cancelled' ? game : null;
  return { game: shown, close: () => game && setClosed(game.id) };
}

type Props = {
  liveId: string;
  game: LiveGame;
  meId?: string;
  isHost: boolean;
  width: number;
  /** Room for the board (and its dice row) under the player tiles. */
  height: number;
  onClose: () => void;
};

/** Player tiles on top, the board under them. */
export function LiveGameStage({ liveId, game, meId, isHost, width, height, onClose }: Props) {
  const m = useMatch<LudoState | WhotState>(game.id);
  const match = m.match;
  const { requireAuth } = useSession();
  const [busy, setBusy] = useState(false);
  const status = match?.status;
  // A game called off before it started just goes away.
  useEffect(() => {
    if (status === 'cancelled') onClose();
  }, [status, onClose]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      haptics.error();
      Alert.alert(MATCH_NAMES[game.game], errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!match) {
    return (
      <View style={[styles.wrap, { height: GAME_STRIP + height, alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  const playing = match.status === 'playing' || match.status === 'done';
  const seated = match.me === 'joined' && !match.watching;
  // Ludo's board takes all the room; a Whot table and the waiting card need less, and the chat gets the rest.
  const full = playing && fillsLive(match.game) ? height : Math.min(height, playing && seated ? 420 : 300);
  const leave = () =>
    Alert.alert(match.solo ? 'End this game?' : 'Leave the game?', match.solo ? 'It’s practice against the computer, so nothing is lost.' : 'The computer plays your seat for the rest of it, and it counts as a loss.', [
      { text: 'Keep playing', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => void run(m.leave) },
    ]);
  const others = match.players.filter((p) => !p.host && !p.bot && p.status !== 'declined').map((p) => p.person.id);
  const computers = match.players.filter((p) => p.bot && p.person.id.startsWith('cpu:')).length;
  const again = () =>
    void run(async () => {
      if (match.solo) await createMatch(match.game, [], liveId, Math.max(1, computers));
      else if (others.length) await createMatch(match.game, others, liveId);
    });
  /** Watching a host play the computer: ask to take a seat against them for real. */
  const open = match.solo && match.status === 'playing' && !isHost;
  const ask = () => {
    if (!requireAuth('play games')) return;
    haptics.press();
    void run(m.ask);
  };
  const request = isHost && match.status === 'playing' ? match.requests?.[0] : undefined;
  // The host's request bar takes its room from the board.
  const area = request ? full - REQUEST_H : full;

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <GameLogo id={match.game} size={20} />
        <Txt size={12} weight="bold" color="#fff">
          {MATCH_NAMES[match.game]}
        </Txt>
        <View style={styles.livePill}>
          <Txt size={9} weight="bold" color="#fff">
            {match.status === 'waiting' ? 'STARTING' : match.status === 'done' ? 'FINISHED' : match.solo ? 'VS COMPUTER' : 'LIVE GAME'}
          </Txt>
        </View>
        <View style={{ flex: 1 }} />
        {open &&
          (match.me === 'requested' ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Cancel your ask to play" onPress={() => void run(m.leave)} hitSlop={8} style={styles.headBtn}>
              <Txt size={11} weight="semibold" color="rgba(255,255,255,0.8)">
                Asked · Cancel
              </Txt>
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" onPress={ask} disabled={busy} hitSlop={8} style={[styles.headBtn, styles.askBtn]}>
              <Icon name="games" size={13} color="#121212" />
              <Txt size={11} weight="bold" color="#121212">
                {match.me === 'declined' ? 'Ask again' : 'Ask to play'}
              </Txt>
            </Pressable>
          ))}
        {seated && match.status === 'playing' && (
          <Pressable accessibilityRole="button" onPress={leave} hitSlop={8} style={styles.headBtn}>
            <Txt size={11} weight="semibold" color="rgba(255,255,255,0.8)">
              {match.solo ? 'End game' : 'Leave game'}
            </Txt>
          </Pressable>
        )}
        {match.status === 'done' && (
          <Pressable accessibilityRole="button" accessibilityLabel="Close the game" onPress={onClose} hitSlop={8} style={styles.headBtn}>
            <Icon name="x" size={14} color="rgba(255,255,255,0.8)" />
          </Pressable>
        )}
      </View>

      <Strip match={match} meId={meId} />

      {request && (
        <View style={styles.request}>
          <PersonAvatar person={request} size={34} ring="#FFD21F" />
          <View style={{ flex: 1 }}>
            <Txt size={13} weight="bold" color="#fff" numberOfLines={1}>
              {request.name} wants to play you
            </Txt>
            <Txt size={11} color="rgba(255,255,255,0.7)" numberOfLines={1}>
              {(match.requests?.length ?? 0) > 1 ? `+${match.requests!.length - 1} more asking · ` : ''}Yes ends this game and brings them on stage
            </Txt>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Say no to ${request.name}`} disabled={busy} onPress={() => void run(() => m.answer(request.id, false))} style={styles.answer}>
            <Icon name="x" size={16} color="#fff" />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Play ${request.name}`} disabled={busy} onPress={() => void run(() => m.answer(request.id, true))} style={[styles.answer, { backgroundColor: '#FFD21F' }]}>
            <Icon name="check" size={16} color="#121212" strokeWidth={2.6} />
          </Pressable>
        </View>
      )}

      <View style={{ height: area, alignItems: 'center', justifyContent: 'center' }}>
        {playing && match.state ? (
          <>
            <MatchTable game={match.game} online={table(match, m.move, leave, again, width, match.game === 'ludo' ? height : area, !seated)} />
            {match.status === 'done' && (
              <Animated.View entering={FadeIn.duration(300)} style={styles.result}>
                <Icon name="trophy" size={34} color="#FFD21F" />
                <Txt size={22} weight="display" color="#fff" style={{ textAlign: 'center' }}>
                  {match.winner ? (match.winner.id === meId ? 'You won!' : `${match.winner.name} won`) : 'Game over'}
                </Txt>
                <Txt size={13} color="rgba(255,255,255,0.75)">
                  {match.solo ? 'Practice against the computer · not ranked' : `${MATCH_NAMES[match.game]} · the win counts in Rankings`}
                </Txt>
                <View style={styles.resultBtns}>
                  {isHost && (match.solo || others.length > 0) && <Button label="Play again" disabled={busy} onPress={again} />}
                  <Button label="Close" variant="ghost" onPress={onClose} />
                </View>
              </Animated.View>
            )}
          </>
        ) : (
          <Waiting match={match} isHost={isHost} busy={busy} run={run} actions={m} />
        )}
      </View>
    </View>
  );
}

function table<S>(match: Match<S>, send: (a: MatchAction) => Promise<void>, onLeave: () => void, rematch: () => void, width: number, height: number, watching: boolean) {
  return {
    state: match.state as S,
    seats: match.players.map((p) => ({ person: p.person, bot: p.bot })),
    deadline: match.deadline,
    send,
    onLeave,
    rematch,
    embedded: { width, height },
    watching,
  };
}

/** Everyone at the table: their camera or photo, their colour, how they're doing, and whose turn it is. */
function Strip({ match, meId }: { match: Match<LudoState | WhotState>; meId?: string }) {
  const speaking = useSpeakingIds();
  const secondsLeft = useSecondsLeft(match.deadline);
  const s = match.status === 'playing' || match.status === 'done' ? match.state : null;
  const ludo = match.game === 'ludo' ? (s as LudoState | null) : null;
  return (
    <View style={styles.strip}>
      {match.players.map((p, i) => {
        const color = ludo ? tint[ludo.colors[i]!] : undefined;
        const turn = !!s && s.winner === undefined && s.turn === i;
        const won = !!s && s.winner === i;
        const talking = speaking.includes(p.person.id);
        return (
          <View key={p.person.id} style={[styles.tile, { borderColor: turn ? (color ?? '#fff') : won ? '#FFD21F' : talking ? SPEAKING : 'rgba(255,255,255,0.12)' }, (turn || won) && styles.tileOn]}>
            <ParticipantVideo identity={p.person.id} mirror={p.person.id === meId} fallback={<Media source={p.person.photo ?? p.person.avatar} style={StyleSheet.absoluteFill} iconSize={22} />} />
            {color && <View style={[styles.colorBar, { backgroundColor: color }]} />}
            {turn && secondsLeft !== null && (
              <View style={[styles.turn, { backgroundColor: color ?? '#fff' }]}>
                <Txt size={10} weight="bold" color={color ? '#fff' : '#111'}>
                  {secondsLeft}s
                </Txt>
              </View>
            )}
            {won && (
              <View style={[styles.turn, { backgroundColor: '#FFD21F' }]}>
                <Icon name="trophy" size={11} color="#111" />
              </View>
            )}
            {talking && (
              <View style={styles.mic}>
                <Icon name="mic" size={10} color="#fff" strokeWidth={2.4} />
              </View>
            )}
            <View style={styles.label}>
              <Txt size={11} weight="bold" color="#fff" numberOfLines={1}>
                {p.person.id === meId ? 'You' : p.person.name.split(' ')[0]}
                {p.bot && !p.person.id.startsWith('cpu:') ? ' · CPU' : ''}
              </Txt>
              <Txt size={10} color="rgba(255,255,255,0.8)" numberOfLines={1}>
                {seatLine(match.game, s, i) ?? stateLabel(p)}
              </Txt>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function stateLabel(p: MatchPlayer) {
  if (p.host) return 'Host';
  return p.status === 'joined' ? 'Ready' : p.status === 'invited' ? 'Asked…' : 'Not playing';
}

/** Before the deal: who's in, and the buttons for the host and the people asked. */
function Waiting({ match, isHost, busy, run, actions }: { match: Match; isHost: boolean; busy: boolean; run: (fn: () => Promise<unknown>) => Promise<void>; actions: ReturnType<typeof useMatch> }) {
  const joined = match.players.filter((p) => p.status === 'joined').length;
  const invited = match.players.filter((p) => p.status === 'invited');
  const host = match.players.find((p) => p.host)?.person;
  return (
    <View style={styles.waiting}>
      <GameLogo id={match.game} size={56} />
      <Txt size={20} weight="display" color="#fff" style={{ textAlign: 'center' }}>
        {match.me === 'invited' ? `${host?.name ?? 'The host'} wants to play ${MATCH_NAMES[match.game]} with you` : `${MATCH_NAMES[match.game]} is about to start`}
      </Txt>
      <Txt size={13} color="rgba(255,255,255,0.75)" style={{ textAlign: 'center' }}>
        {match.me === 'invited'
          ? 'Everyone watching sees the board and your camera.'
          : invited.length
            ? `Waiting for ${invited.map((p) => p.person.name.split(' ')[0]).join(', ')}…`
            : 'Everyone is in.'}
      </Txt>
      {match.me === 'invited' ? (
        <View style={styles.resultBtns}>
          <Button label="Play" disabled={busy} onPress={() => void run(actions.accept)} />
          <Button label="Not now" variant="ghost" disabled={busy} onPress={() => void run(actions.decline)} />
        </View>
      ) : isHost ? (
        <View style={styles.resultBtns}>
          <Button label={invited.length ? 'Start now' : 'Start'} disabled={busy || joined < 2} onPress={() => void run(actions.start)} />
          <Button label="Cancel" variant="ghost" disabled={busy} onPress={() => void run(actions.leave)} />
        </View>
      ) : null}
    </View>
  );
}

/** The host picks a game and who from their stage plays it. */
export function StartGameSheet({ open, onClose, liveId, guests }: { open: boolean; onClose: () => void; liveId: string; guests: Person[] }) {
  const [game, setGame] = useState<MatchGame>('ludo');
  const [picked, setPicked] = useState<string[]>([]);
  const [computers, setComputers] = useState(1);
  const [busy, setBusy] = useState(false);
  const most = maxOpponents(game);
  // Switching to a 2-player game keeps only as many picks and computers as it seats.
  const chosen = picked.filter((id) => guests.some((g) => g.id === id)).slice(0, most);
  const cpus = Math.min(computers, most);
  const toggle = (id: string) => {
    haptics.select();
    setPicked((p) => {
      const kept = p.slice(0, most);
      if (kept.includes(id)) return kept.filter((x) => x !== id);
      // One seat: tapping someone else swaps them in.
      if (most === 1) return [id];
      return kept.length >= most ? kept : [...kept, id];
    });
  };
  const startGame = async () => {
    setBusy(true);
    try {
      await createMatch(game, chosen, liveId, chosen.length ? undefined : cpus);
      haptics.success();
      setPicked([]);
      onClose();
    } catch (e) {
      haptics.error();
      Alert.alert(MATCH_NAMES[game], errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title="Play a game">
      <Txt size={13} color="rgba(255,255,255,0.7)">
        Everyone watching sees the board, with your cameras above it.
      </Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={styles.games}>
        {MATCH_GAMES.map((g) => (
          <Pressable key={g} accessibilityRole="button" accessibilityState={{ selected: game === g }} onPress={() => setGame(g)} style={[styles.gameOpt, game === g && styles.gameOptOn]}>
            <GameLogo id={g} size={44} />
            <Txt size={12} weight="bold" color="#fff" numberOfLines={2} style={{ textAlign: 'center' }}>
              {MATCH_NAMES[g]}
            </Txt>
          </Pressable>
        ))}
      </ScrollView>
      <Txt size={13} weight="semibold" color="rgba(255,255,255,0.7)">
        {most === 1 ? 'Play with one person' : `Play with (up to ${most})`}
      </Txt>
      {guests.length ? (
        <View style={styles.people}>
          {guests.map((g) => {
            const on = chosen.includes(g.id);
            return (
              <Pressable key={g.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => toggle(g.id)} style={styles.person}>
                <PersonAvatar person={g} size={52} ring={on ? '#FFD21F' : 'transparent'} />
                {on && (
                  <View style={styles.tick}>
                    <Icon name="check" size={12} color="#111" strokeWidth={3} />
                  </View>
                )}
                <Txt size={12} weight="semibold" color="#fff" numberOfLines={1}>
                  {g.name.split(' ')[0]}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Txt size={13} color="rgba(255,255,255,0.7)" style={{ marginTop: 6, marginBottom: 4 }}>
          No one on your stage yet.
        </Txt>
      )}
      {!chosen.length && (
        <View style={styles.cpuBox}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt size={14} weight="bold" color="#fff">
              Play the computer
            </Txt>
            <Txt size={12} color="rgba(255,255,255,0.65)">
              Practice, not ranked. Anyone can ask to play you, and you choose.
            </Txt>
          </View>
          <View style={styles.counts}>
            {[1, 2, 3].slice(0, most).map((n) => (
              <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} computer player${n > 1 ? 's' : ''}`} accessibilityState={{ selected: cpus === n }} onPress={() => setComputers(n)} style={[styles.count, cpus === n && styles.countOn]}>
                <Txt size={13} weight="bold" color={cpus === n ? '#121212' : '#fff'}>
                  {n}
                </Txt>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      <Button
        label={chosen.length ? `Ask ${chosen.length === 1 ? guests.find((g) => g.id === chosen[0])?.name.split(' ')[0] : `${chosen.length} people`} to play` : `Play ${cpus === 1 ? 'the computer' : `${cpus} computers`}`}
        size="lg"
        block
        disabled={busy}
        onPress={() => void startGame()}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 12, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 22 },
  livePill: { paddingHorizontal: 6, height: 16, borderRadius: 4, justifyContent: 'center', backgroundColor: '#7C5CFF' },
  headBtn: { height: 22, paddingHorizontal: 8, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  strip: { flexDirection: 'row', gap: 6, height: 92 },
  tile: { flex: 1, maxWidth: 160, borderRadius: 12, borderWidth: 2, overflow: 'hidden', backgroundColor: '#1A1A1E' },
  tileOn: { borderWidth: 3 },
  colorBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  turn: { position: 'absolute', top: 7, right: 6, minWidth: 24, height: 18, paddingHorizontal: 5, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  mic: { position: 'absolute', top: 7, left: 6, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: SPEAKING },
  label: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 7, paddingTop: 10, paddingBottom: 5, backgroundColor: 'rgba(0,0,0,0.45)' },
  waiting: { alignItems: 'center', gap: 10, paddingHorizontal: 20 },
  result: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 18, backgroundColor: 'rgba(8,8,10,0.78)' },
  resultBtns: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cpuBox: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginBottom: 14, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.06)' },
  counts: { flexDirection: 'row', gap: 6 },
  count: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  countOn: { backgroundColor: '#FFD21F' },
  askBtn: { flexDirection: 'row', gap: 4, backgroundColor: '#FFD21F' },
  request: { height: REQUEST_H - 8, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, borderRadius: 16, backgroundColor: '#17171B', borderWidth: 1, borderColor: 'rgba(255,210,31,0.5)' },
  answer: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
  games: { flexDirection: 'row', gap: 10, marginVertical: 12, paddingHorizontal: 16 },
  gameOpt: { width: 96, alignItems: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 4, borderRadius: 16, borderWidth: 2, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(255,255,255,0.05)' },
  gameOptOn: { borderColor: '#FFD21F', backgroundColor: 'rgba(255,210,31,0.08)' },
  people: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 10, marginBottom: 16 },
  person: { width: 64, alignItems: 'center', gap: 4 },
  tick: { position: 'absolute', top: 34, right: 4, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFD21F' },
});
