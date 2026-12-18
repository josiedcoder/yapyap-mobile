import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from 'react-native';

import { GameLogo } from '@/components/game-logo';
import { Icon } from '@/components/icon';
import { ListSkeleton } from '@/components/skeleton';
import { AvatarStack, Button, Empty, Field, PersonAvatar, SectionHeader, Sheet, Txt } from '@/components/ui';
import { PullRefresh } from '@/components/pull-refresh';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { createMatch, MATCH_GAMES, MATCH_NAMES, maxOpponents, quickMatch, shareMatch, useGameRequests, type MatchGame, type MatchSummary } from '@/lib/match';
import { useSession } from '@/lib/session';
import type { Person } from '@/lib/types';
import { gutter, radius } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

const openMatch = (id: string) => router.push({ pathname: '/match/[id]', params: { id } });
/** A game's tile in the sheet's slider. */
const TILE = 84;

/** Names short enough to sit under a logo. */
const shortName = (g: MatchGame) => (g === 'basketball' ? 'Basketball' : MATCH_NAMES[g]);

/** You against someone new: your photo, a mystery player, and VS between you. */
function VersusArt() {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  return (
    <View style={styles.vs} accessible={false}>
      {me ? (
        <PersonAvatar person={me} size={42} ring={colors.surface} />
      ) : (
        <View style={[styles.vsFace, { left: 0 }]}>
          <Icon name="user" size={20} color={colors.muted} />
        </View>
      )}
      <View style={[styles.vsFace, { left: 34 }]}>
        <Txt size={18} weight="display" color={colors.yellow}>
          ?
        </Txt>
      </View>
      <View style={styles.vsBadge}>
        <Txt size={9} weight="bold" color="#121212" style={{ letterSpacing: 0.4, lineHeight: 11 }}>
          VS
        </Txt>
      </View>
      <View style={styles.vsOnline} />
    </View>
  );
}

/**
 * Play real people online: you against someone new, and a button. With games waiting for
 * you, it says so and opens them instead. Picking the game happens in the sheet.
 */
export function PlayOnlineCard({ waiting = 0, onOpen, style }: { waiting?: number; onOpen: () => void; style?: object }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.online, style, pressed && { opacity: 0.85 }]}>
      <VersusArt />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight="bold">{waiting ? `${waiting} game${waiting === 1 ? '' : 's'} waiting for you` : 'Play real people online'}</Txt>
        <Txt size={12} color={colors.muted}>
          {waiting ? 'Requests and your turns' : 'Ludo, Whot, Pool and more, with anyone or your friends'}
        </Txt>
      </View>
      <View style={[styles.onlineBtn, waiting ? { backgroundColor: colors.yellow } : null]}>
        <Txt size={13} weight="bold" color={waiting ? '#121212' : colors.text}>
          {waiting ? 'Open' : 'Play'}
        </Txt>
      </View>
    </Pressable>
  );
}

/** Online games: requests to you, matches you're in, and recent results. */
export function GameRequests({ bottom = 0 }: { bottom?: number }) {
  const colors = useColors();
  const styles = useStyles();
  const { signedIn, requireAuth } = useSession();
  const query = useGameRequests(signedIn);
  const [picking, setPicking] = useState(false);
  const incoming = query.data?.incoming ?? [];
  const mine = query.data?.mine ?? [];
  const recent = query.data?.recent ?? [];

  const newMatch = <PlayOnlineCard onOpen={() => requireAuth('play online') && setPicking(true)} style={{ marginTop: 8 }} />;

  return (
    <>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 + bottom }}
        refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}>
        {newMatch}
        {!signedIn ? (
          <Empty icon="games" title="Play with real people" note="Sign up to send and get game requests." />
        ) : query.isPending ? (
          <ListSkeleton rows={4} />
        ) : (
          <>
            <SectionHeader title="Requests to you" />
            {incoming.length ? (
              <View style={styles.list}>
                {incoming.map((m) => (
                  <IncomingRow key={m.id} m={m} />
                ))}
              </View>
            ) : (
              <Txt size={13} color={colors.muted} style={styles.none}>
                Nobody’s asked you to play yet.
              </Txt>
            )}
            {!!mine.length && <SectionHeader title="Your matches" />}
            <View style={styles.list}>
              {mine.map((m) => (
                <MatchRow key={m.id} m={m} />
              ))}
            </View>
            {!!recent.length && <SectionHeader title="Recent results" />}
            <View style={styles.list}>
              {recent.map((m) => (
                <MatchRow key={m.id} m={m} />
              ))}
            </View>
          </>
        )}
      </ScrollView>
      <NewMatchSheet open={picking} onClose={() => setPicking(false)} />
    </>
  );
}

function others(m: MatchSummary, myId: string | undefined) {
  return m.players.filter((p) => p.person.id !== myId).map((p) => p.person);
}

function IncomingRow({ m }: { m: MatchSummary }) {
  const colors = useColors();
  const styles = useStyles();
  const host = m.players.find((p) => p.host)?.person;
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null);
  const answer = async (yes: boolean) => {
    setBusy(yes ? 'yes' : 'no');
    try {
      await api(`/games/matches/${m.id}/${yes ? 'accept' : 'decline'}`, { method: 'POST' });
      if (yes) openMatch(m.id);
    } catch (e) {
      haptics.error();
      Alert.alert('Game request', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <View style={styles.card}>
      <View>
        {host && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Open ${host.name}'s profile`} onPress={() => router.push({ pathname: '/user/[id]', params: { id: host.id } })}>
            <PersonAvatar person={host} size={44} ring="transparent" />
          </Pressable>
        )}
        <View style={styles.badge}>
          <GameLogo id={m.game} size={22} />
        </View>
      </View>
      <View style={{ flex: 1 }}>
        <Txt size={14} weight="bold" numberOfLines={2}>
          {host?.name ?? 'Someone'} wants to play {MATCH_NAMES[m.game]}
        </Txt>
        <Txt size={12} color={colors.muted}>
          {m.players.length} {m.players.length === 1 ? 'player' : 'players'} asked
        </Txt>
      </View>
      <View style={{ gap: 6 }}>
        <Button label={busy === 'yes' ? '…' : 'Play'} size="sm" haptic="press" disabled={!!busy} onPress={() => void answer(true)} />
        <Button label={busy === 'no' ? '…' : 'No'} variant="ghost" size="sm" disabled={!!busy} onPress={() => void answer(false)} />
      </View>
    </View>
  );
}

function MatchRow({ m }: { m: MatchSummary }) {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  const people = others(m, me?.id);
  const done = m.status === 'done';
  const won = done && m.winner?.id === me?.id;
  const note = done
    ? won
      ? 'You won'
      : `${m.winner?.name ?? 'Someone'} won`
    : m.status === 'waiting'
      ? m.isHost
        ? m.open
          ? 'Finding a player…'
          : m.players.some((p) => p.status === 'invited')
            ? 'Waiting for people to say yes'
            : 'Waiting for people to join'
        : 'Waiting to start'
      : m.myTurn
        ? 'Your turn'
        : 'Playing now';
  return (
    <Pressable accessibilityRole="button" onPress={() => openMatch(m.id)} style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}>
      <GameLogo id={m.game} size={44} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt weight="bold" numberOfLines={1}>
          {MATCH_NAMES[m.game]}
          {people.length ? ` with ${people.map((p) => p.name).join(', ')}` : m.open ? ' · anyone' : ''}
        </Txt>
        <Txt size={12} weight={m.myTurn && !done ? 'bold' : 'regular'} color={m.myTurn && !done ? colors.yellow : colors.muted}>
          {note}
        </Txt>
      </View>
      {people.length > 0 && <AvatarStack people={people} size={24} ring={colors.surface} />}
    </Pressable>
  );
}

/**
 * Play online: get matched with anyone looking for a game, share a link, or pick up to three
 * people (anyone on YapLive; people you follow come first).
 */
export function NewMatchSheet({ open, onClose, game: initial = 'ludo', inviteOnly }: { open: boolean; onClose: () => void; game?: MatchGame; inviteOnly?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  const [game, setGame] = useState<MatchGame>(initial);
  const slider = useRef<ComponentRef<typeof ScrollView>>(null);
  // Opened for another game (a logo tapped): start on that one.
  const [from, setFrom] = useState(initial);
  if (initial !== from) {
    setFrom(initial);
    setGame(initial);
  }
  const [picked, setPicked] = useState<Person[]>([]);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<'quick' | 'link' | 'send' | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Search everyone once they've typed a little, not on every key.
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const people = useQuery({
    queryKey: ['play-with', me?.id],
    enabled: open && !!me,
    queryFn: async () => {
      const [following, followers] = await Promise.all([
        api<{ people: { person: Person }[] }>(`/users/${me!.id}/following`).then((r) => r.people.map((x) => x.person)),
        api<{ people: { person: Person }[] }>(`/users/${me!.id}/followers`).then((r) => r.people.map((x) => x.person)),
      ]);
      const back = new Set(followers.map((p) => p.id));
      const all = [...following, ...followers.filter((p) => !following.some((f) => f.id === p.id))];
      // Friends (you follow each other) first.
      return all.sort((a, b) => Number(back.has(b.id)) - Number(back.has(a.id)));
    },
  });
  const everyone = useQuery({
    queryKey: ['play-search', q],
    enabled: open && q.length >= 2,
    queryFn: () => api<{ people: Person[] }>(`/search?q=${encodeURIComponent(q)}`).then((r) => r.people),
  });
  const lower = q.toLowerCase();
  const known = (people.data ?? []).filter((p) => !lower || p.name.toLowerCase().includes(lower) || p.handle?.toLowerCase().includes(lower));
  const found = q.length >= 2 ? (everyone.data ?? []).filter((p) => p.id !== me?.id && !known.some((k) => k.id === p.id)) : [];
  const list = [...known, ...found];
  const loading = people.isPending || (q.length >= 2 && everyone.isPending);
  const toggle = (p: Person) => {
    haptics.select();
    setPicked((ps) => (ps.some((x) => x.id === p.id) ? ps.filter((x) => x.id !== p.id) : ps.length >= maxOpponents(game) ? ps : [...ps, p]));
  };
  const go = async (kind: 'quick' | 'link' | 'send') => {
    setBusy(kind);
    setError(null);
    try {
      const m = kind === 'quick' ? await quickMatch(game) : await createMatch(game, kind === 'send' ? picked.map((p) => p.id) : []);
      haptics.success();
      setPicked([]);
      setSearch('');
      onClose();
      openMatch(m.id);
      if (kind === 'link') void shareMatch(m.id, game);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={inviteOnly ? 'Invite people' : 'Play online'}>
      {!inviteOnly && (
      <ScrollView
        ref={slider}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -gutter, flexGrow: 0 }}
        contentContainerStyle={styles.pickGames}
        // Start with the chosen game in view.
        onLayout={() => slider.current?.scrollTo({ x: Math.max(0, MATCH_GAMES.indexOf(game) * (TILE + 8) - TILE), animated: false })}>
        {MATCH_GAMES.map((g) => {
          const on = g === game;
          return (
            <Pressable
              key={g}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={MATCH_NAMES[g]}
              onPress={() => {
                haptics.select();
                setGame(g);
                // Pool is one on one: keep only who fits.
                setPicked((ps) => ps.slice(0, maxOpponents(g)));
              }}
              style={[styles.pickGame, on && styles.pickGameOn]}>
              <GameLogo id={g} size={50} />
              <Txt size={11} weight={on ? 'bold' : 'semibold'} color={on ? colors.text : colors.muted} numberOfLines={1}>
                {shortName(g)}
              </Txt>
            </Pressable>
          );
        })}
      </ScrollView>
      )}
      <View style={{ gap: 8 }}>
        {!inviteOnly && (
        <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => void go('quick')} style={({ pressed }) => [styles.way, pressed && { opacity: 0.8 }]}>
          <View style={[styles.wayIcon, { backgroundColor: colors.yellow }]}>
            <Icon name="bolt" size={20} color="#121212" strokeWidth={2.4} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt weight="bold">{busy === 'quick' ? 'Finding a player…' : 'Play anyone'}</Txt>
            <Txt size={12} color={colors.muted}>
              Get matched with someone who wants to play {MATCH_NAMES[game]} now
            </Txt>
          </View>
          <Icon name="chevron" size={16} color={colors.muted} />
        </Pressable>
        )}
        <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => void go('link')} style={({ pressed }) => [styles.way, pressed && { opacity: 0.8 }]}>
          <View style={styles.wayIcon}>
            <Icon name="link" size={20} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt weight="bold">{busy === 'link' ? 'Making your link…' : 'Invite with a link'}</Txt>
            <Txt size={12} color={colors.muted}>
              Share it on WhatsApp or anywhere; whoever taps it joins
            </Txt>
          </View>
          <Icon name="chevron" size={16} color={colors.muted} />
        </Pressable>
      </View>
      <Field label="Or pick people" value={search} onChangeText={setSearch} placeholder="Search anyone on YapLive" autoCorrect={false} autoCapitalize="none" />
      <ScrollView style={{ maxHeight: 240 }} keyboardShouldPersistTaps="handled">
        {list.map((p) => {
          const on = picked.some((x) => x.id === p.id);
          return (
            <Pressable key={p.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={p.name} onPress={() => toggle(p)} style={styles.person}>
              <PersonAvatar person={p} size={40} ring="transparent" />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt weight="semibold" numberOfLines={1}>
                  {p.name}
                </Txt>
                {!!p.handle && (
                  <Txt size={12} color={colors.muted} numberOfLines={1}>
                    @{p.handle}
                  </Txt>
                )}
              </View>
              <View style={[styles.check, on && { backgroundColor: colors.text, borderColor: colors.text }]}>{on && <Icon name="check" size={14} color={colors.bg} strokeWidth={3} />}</View>
            </Pressable>
          );
        })}
        {loading ? (
          <ActivityIndicator style={{ padding: 20 }} color={colors.muted} />
        ) : (
          !list.length && (
            <Txt size={13} color={colors.muted} style={{ padding: 12 }}>
              {q ? 'Nobody by that name.' : 'Search for anyone by name or @handle.'}
            </Txt>
          )
        )}
      </ScrollView>
      {!!error && (
        <Txt size={13} color={colors.alert}>
          {error}
        </Txt>
      )}
      <Button
        label={busy === 'send' ? 'Sending…' : picked.length ? `Ask ${picked.map((p) => p.name.split(' ')[0]).join(', ')} to play` : maxOpponents(game) === 1 ? 'Pick someone to play' : `Pick up to ${maxOpponents(game)} people`}
        size="lg"
        block
        disabled={!picked.length || !!busy}
        onPress={() => void go('send')}
      />
    </Sheet>
  );
}

const useStyles = makeStyles((colors) => ({
  online: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: gutter, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  onlineBtn: { height: 32, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surface2, justifyContent: 'center' },
  vs: { width: 76, height: 44, justifyContent: 'center' },
  vsFace: { position: 'absolute', top: 1, width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: colors.surface, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  vsBadge: { position: 'absolute', left: 27, bottom: -4, height: 16, paddingHorizontal: 5, borderRadius: 8, backgroundColor: colors.yellow, borderWidth: 2, borderColor: colors.surface, justifyContent: 'center' },
  vsOnline: { position: 'absolute', right: 0, top: 1, width: 11, height: 11, borderRadius: 6, backgroundColor: '#2ECC71', borderWidth: 2, borderColor: colors.surface },
  pickGames: { gap: 8, paddingHorizontal: gutter },
  pickGame: { width: TILE, alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.surface2 },
  pickGameOn: { borderColor: colors.yellow },
  list: { gap: 8, paddingHorizontal: gutter },
  none: { paddingHorizontal: gutter, paddingBottom: 4 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface },
  badge: { position: 'absolute', right: -4, bottom: -4, borderRadius: 7, borderWidth: 2, borderColor: colors.surface },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  way: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface2 },
  wayIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
}));
