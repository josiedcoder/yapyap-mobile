import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GameLogo } from '@/components/game-logo';
import { GameTop } from '@/components/game-ui';
import { Icon } from '@/components/icon';
import { Button, PersonAvatar, Sheet, Txt } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import type { LudoState } from '@/lib/games/ludo';
import type { WhotState } from '@/lib/games/whot';
import { haptics } from '@/lib/haptics';
import { createMatch, MATCH_NAMES, useMatch, type Match, type MatchPlayer } from '@/lib/match';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';
import { Ludo } from '../play/ludo';
import { WhotTable } from '../play/whot';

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
  const rematch = () =>
    void run(async () => {
      if (!match) return;
      const others = match.players.filter((p, i) => i > 0 && !p.bot).map((p) => p.person.id);
      if (!others.length) return close();
      const next = await createMatch(match.game, others);
      router.replace({ pathname: '/match/[id]', params: { id: next.id } });
    });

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
        {match.game === 'ludo' ? <Ludo online={online} /> : <WhotTable online={online} />}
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
  actions: { accept: () => Promise<unknown>; decline: () => Promise<unknown>; start: () => Promise<unknown>; leave: () => Promise<unknown> };
  run: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const name = MATCH_NAMES[match.game];
  const joined = match.players.filter((p) => p.status === 'joined').length;
  const host = match.players.find((p) => p.host);
  const ended = match.status === 'cancelled' || match.status === 'done' || match.me === 'declined' || match.me === 'left';
  const headline = ended
    ? match.status === 'cancelled'
      ? 'This match was called off'
      : match.me === 'declined'
        ? 'You said no to this one'
        : 'You left this match'
    : match.me === 'invited'
      ? `${host?.person.name ?? 'Someone'} wants to play ${name}`
      : match.isHost
        ? joined > 1
          ? 'Ready when you are'
          : 'Waiting for people to say yes'
        : `Waiting for ${host?.person.name ?? 'the host'} to start`;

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
              {match.me === 'invited'
                ? 'Say yes to take a seat. It starts when everyone’s in, or when they start it.'
                : 'It starts by itself once everyone says yes. Requests run out after 30 minutes.'}
            </Txt>
          )}
          <View style={styles.players}>
            {match.players.map((p) => (
              <PlayerRow key={p.person.id} p={p} />
            ))}
          </View>
          {!!error && (
            <Txt size={13} color="#FFB3B3" style={{ textAlign: 'center' }}>
              {error}
            </Txt>
          )}
        </View>
        <View style={styles.actions}>
          {ended ? (
            <Button label="Back to games" size="lg" block onPress={onClose} />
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

function PlayerRow({ p }: { p: MatchPlayer }) {
  const note = p.host ? 'Asked you all' : p.status === 'joined' ? 'In' : p.status === 'invited' ? 'Deciding…' : p.status === 'declined' ? 'Said no' : 'Left';
  const ok = p.status === 'joined';
  return (
    <View style={styles.player}>
      <PersonAvatar person={p.person} size={40} ring="transparent" />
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
