import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GameLogo } from '@/components/game-logo';
import { GameTop } from '@/components/game-ui';
import { MatchTable } from '@/components/match-table';
import { GameCall } from '@/components/game-call';
import { Icon } from '@/components/icon';
import { Button, PersonAvatar, Sheet, Txt } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import type { LudoState } from '@/lib/games/ludo';
import type { WhotState } from '@/lib/games/whot';
import { haptics } from '@/lib/haptics';
import { askRematch, askToPlay, MATCH_NAMES, RematchContext, shareMatch, useLiveTables, useMatch, type Match, type MatchPlayer } from '@/lib/match';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';

const palette = palettes.dark;

/** An online match: the waiting room until it's dealt, then the table. */
export default function MatchScreen() {
  return (
    <AlwaysDark>
      <MatchView />
    </AlwaysDark>
  );
}

function MatchView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const m = useMatch<LudoState | WhotState>(id);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const match = m.match;

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      haptics.error();
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const close = () => (router.canGoBack() ? router.back() : router.replace('/games'));
  // One tap: asks the same people to play again, or says yes when they already asked. Either way, on to the new game.
  const rematch = () =>
    void run(async () => {
      if (!match) return;
      const next = await askRematch(match.id);
      router.replace({ pathname: '/match/[id]', params: { id: next.id } });
    });
  const asker = match?.status === 'done' && match.rematch && !match.rematch.meIn ? (match.rematch.ready[0] ?? null) : null;

  if (!match) {
    return (
      <View style={styles.screen}>
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Match" onClose={close} />
          <View style={styles.center}>
            {m.isError ? (
              <>
                <Txt color={palette.white}>{errorMessage(m.error)}</Txt>
                <Button label="Back" variant="ghost" onPress={close} />
              </>
            ) : (
              <ActivityIndicator color={palette.white} />
            )}
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const seated = (match.status === 'playing' || match.status === 'done') && match.state && match.me !== 'left';
  if (seated) {
    const online = {
      state: match.state as never,
      seats: match.players.map((p) => ({ person: p.person, bot: p.bot })),
      deadline: match.deadline,
      send: m.move,
      onLeave: () => (match.status === 'done' ? close() : setLeaving(true)),
      rematch,
    };
    return (
      <>
        <View style={{ flex: 1 }}>
          <RematchContext.Provider value={asker}>
            <MatchTable game={match.game} online={online} />
          </RematchContext.Provider>
          {!match.liveId && match.me === 'joined' && (
            <GameCall matchId={match.id} done={match.status === 'done'} people={match.players.filter((p) => !p.bot && p.seat !== 0).map((p) => p.person)} />
          )}
        </View>
        <Sheet open={leaving} onClose={() => setLeaving(false)} title="Leave this match?">
          <Txt size={14} color={palette.muted} style={{ marginBottom: 12 }}>
            The computer plays your seat for the rest of the game, and it counts as a loss.
          </Txt>
          <View style={{ gap: 8 }}>
            <Button
              label="Leave"
              size="lg"
              block
              onPress={() =>
                void run(async () => {
                  await m.leave();
                  setLeaving(false);
                  close();
                })
              }
            />
            <Button label="Keep playing" variant="ghost" block onPress={() => setLeaving(false)} />
          </View>
        </Sheet>
      </>
    );
  }

  return <Lobby match={match} busy={busy} error={error} onClose={close} actions={m} run={run} />;
}

function Lobby({
  match,
  busy,
  error,
  onClose,
  actions,
  run,
}: {
  match: Match;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  actions: { accept: () => Promise<unknown>; join: () => Promise<unknown>; decline: () => Promise<unknown>; start: () => Promise<unknown>; leave: () => Promise<unknown> };
  run: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const name = MATCH_NAMES[match.game];
  const joined = match.players.filter((p) => p.status === 'joined').length;
  const invited = match.players.some((p) => p.status === 'invited');
  const host = match.players.find((p) => p.host);
  const ended = match.status === 'cancelled' || match.status === 'done' || match.me === 'declined' || match.me === 'left';
  /** Here from an invite link, not in it yet. */
  const visitor = !ended && match.me === null;
  /** Your quick match, still looking for someone. */
  const finding = !ended && match.isHost && !!match.open;
  const waited = useSecondsSince(finding ? match.createdAt : null);
  const slow = waited >= 45;
  const headline = ended
    ? match.status === 'cancelled'
      ? finding || match.open
        ? 'No one was free this time'
        : 'This match was called off'
      : match.me === 'declined'
        ? 'You said no to this one'
        : 'You left this match'
    : visitor || match.me === 'invited'
      ? `${host?.person.name ?? 'Someone'} wants to play ${name}`
      : finding
        ? slow
          ? 'Still looking…'
          : 'Finding a player…'
        : match.isHost
          ? joined > 1
            ? 'Ready when you are'
            : invited
              ? 'Waiting for people to say yes'
              : 'Invite people to play'
          : `Waiting for ${host?.person.name ?? 'the host'} to start`;
  const note = visitor
    ? 'Join to take a seat. They start it when everyone’s in.'
    : match.me === 'invited'
      ? 'Say yes to take a seat. It starts when everyone’s in, or when they start it.'
      : finding
        ? slow
          ? `No one’s free right now (${clock(waited)}). Keep waiting, or play the computer.`
          : `Matching you with someone who wants to play ${name} now · ${clock(waited)}`
        : match.isHost && !invited
          ? 'Share the link with anyone. Start when they’re in.'
          : 'It starts by itself once everyone says yes. Requests run out after 30 minutes.';

  return (
    <View style={styles.screen}>
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title={name} subtitle="Online match" onClose={onClose} />
        <View style={styles.lobby}>
          <GameLogo id={match.game} size={84} />
          <Txt size={24} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
            {headline}
          </Txt>
          {!ended && (
            <Txt size={13} color="rgba(255,255,255,0.7)" style={{ textAlign: 'center', maxWidth: 300 }}>
              {note}
            </Txt>
          )}
          {finding && <ActivityIndicator color="#FFD21F" style={{ marginTop: 4 }} />}
          <View style={styles.players}>
            {match.players.map((p) => (
              <PlayerRow key={p.person.id} p={p} />
            ))}
          </View>
          {finding && (
            <LiveTables
              match={match}
              busy={busy}
              onAsk={(t) =>
                void run(async () => {
                  // Out of the queue, ask the host, and watch their live while they decide.
                  await actions.leave();
                  await askToPlay(t.matchId);
                  router.replace({ pathname: '/live/[id]', params: { id: t.liveId } });
                })
              }
            />
          )}
          {!!error && (
            <Txt size={13} color="#FFB3B3" style={{ textAlign: 'center' }}>
              {error}
            </Txt>
          )}
        </View>
        <View style={styles.actions}>
          {ended ? (
            <Button label="Back to games" size="lg" block onPress={onClose} />
          ) : visitor ? (
            <>
              <Button label={busy ? 'Joining…' : 'Join game'} size="lg" block disabled={busy} onPress={() => void run(actions.join)} />
              <Button label="Not now" variant="ghost" block disabled={busy} onPress={onClose} />
            </>
          ) : finding ? (
            <>
              {slow && (
                <Button
                  label="Play the computer"
                  size="lg"
                  block
                  disabled={busy}
                  onPress={() =>
                    void run(async () => {
                      await actions.leave();
                      router.replace(`/play/${match.game}`);
                    })
                  }
                />
              )}
              <Button label="Stop looking" variant="ghost" block disabled={busy} onPress={() => void run(async () => {
                await actions.leave();
                onClose();
              })} />
            </>
          ) : match.me === 'invited' ? (
            <>
              <Button label={busy ? 'Joining…' : 'Play'} size="lg" block disabled={busy} onPress={() => void run(actions.accept)} />
              <Button label="Not now" variant="ghost" block disabled={busy} onPress={() => void run(async () => {
                await actions.decline();
                onClose();
              })} />
            </>
          ) : match.isHost ? (
            <>
              <Button label={busy ? 'Dealing…' : joined > 1 ? `Start with ${joined} players` : 'Start'} size="lg" block disabled={busy || joined < 2} onPress={() => void run(actions.start)} />
              <Button label="Share invite link" variant="light" block leading={<Icon name="link" size={18} color="#121212" />} disabled={busy} onPress={() => void shareMatch(match.id, match.game)} />
              <Button label="Call it off" variant="ghost" block disabled={busy} onPress={() => void run(async () => {
                await actions.leave();
                onClose();
              })} />
            </>
          ) : (
            <Button label="Leave" variant="ghost" block disabled={busy} onPress={() => void run(async () => {
              await actions.leave();
              onClose();
            })} />
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

/** Hosts playing the computer in their live, who'd take a real player: ask one while you wait. */
function LiveTables({ match, busy, onAsk }: { match: Match; busy: boolean; onAsk: (t: NonNullable<ReturnType<typeof useLiveTables>['data']>[number]) => void }) {
  const tables = useLiveTables(match.game).data ?? [];
  if (!tables.length) return null;
  return (
    <View style={styles.players}>
      <Txt size={12} weight="bold" color="rgba(255,255,255,0.6)" style={{ marginTop: 8 }}>
        OR PLAY SOMEONE WHO’S LIVE
      </Txt>
      {tables.slice(0, 3).map((t) => (
        <View key={t.matchId} style={styles.player}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Open ${t.host.name}'s profile`} onPress={() => router.push({ pathname: '/user/[id]', params: { id: t.host.id } })}>
            <PersonAvatar person={t.host} size={40} ring="#E5243F" />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Txt weight="bold" color={palette.white} numberOfLines={1}>
              {t.host.name}
            </Txt>
            <Txt size={12} color="rgba(255,255,255,0.65)" numberOfLines={1}>
              Live vs the computer{t.viewers ? ` · ${t.viewers} watching` : ''}
            </Txt>
          </View>
          <Button label="Ask to play" size="sm" disabled={busy} onPress={() => onAsk(t)} />
        </View>
      ))}
    </View>
  );
}

/** Seconds since a time, ticking; 0 without one. */
function useSecondsSince(iso: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!iso) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [iso]);
  return iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000)) : 0;
}

/** 0:07, 1:32 */
const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

function PlayerRow({ p }: { p: MatchPlayer }) {
  const note = p.host ? 'Host' : p.status === 'joined' ? 'In' : p.status === 'invited' ? 'Deciding…' : p.status === 'declined' ? 'Said no' : 'Left';
  const ok = p.status === 'joined';
  return (
    <View style={styles.player}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${p.person.name}'s profile`} disabled={p.bot} onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.person.id } })}>
        <PersonAvatar person={p.person} size={40} ring="transparent" />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Txt weight="bold" color={palette.white} numberOfLines={1}>
          {p.person.name}
        </Txt>
        <Txt size={12} color="rgba(255,255,255,0.65)">
          {note}
        </Txt>
      </View>
      {ok ? <Icon name="check" color="#7BE0A2" /> : p.status === 'invited' ? <ActivityIndicator size="small" color="rgba(255,255,255,0.6)" /> : <Icon name="x" color="rgba(255,255,255,0.4)" />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#101114' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  lobby: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 24 },
  players: { alignSelf: 'stretch', gap: 6, marginTop: 12, maxWidth: 420, width: '100%', marginHorizontal: 'auto' },
  player: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)' },
  actions: { gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
});
