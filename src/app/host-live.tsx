import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Share, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Entrance } from '@/components/entrance';
import { ViewersSheet } from '@/components/live-viewers';
import { openProfile, PersonCard } from '@/components/person-card';
import { FiltersSheet } from '@/components/filters-sheet';
import { GiftFX, type GiftShow } from '@/components/gift-fx';
import { Icon, type IconName } from '@/components/icon';
import { DICE_ROW, GAME_STRIP, LiveGameStage, StartGameSheet, useLiveGame } from '@/components/live-game';
import { LiveMedia, ParticipantVideo, useLocalControls, useSpeakingIds, WhenMicOff } from '@/components/live-media';
import { CountPill, EmptySeat, GiftBanners, GoalBar, HeartLayer, HostTag, LiveChips, SeatPoints, TopGifters, useGiftBanners, useHearts, useLikes } from '@/components/live-ui';
import { MAX_TILES, StageGrid, stageHeight } from '@/components/stage-grid';
import { PK_BLUE, PkStage, usePk } from '@/components/pk';
import { Button, Chips, Coin, Field, LiveBadge, Media, PersonAvatar, Sheet, Star, STAR_COLOR, Toggle, Txt, GOLD } from '@/components/ui';
import { filtersAvailable, filtersOn, useFilters } from '@/lib/filters';
import { usePrefetchGiftClips } from '@/lib/gift-clips';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { playSound } from '@/lib/sound';
import { miniLive } from '@/lib/mini-live';
import { joinLive, useSocketEvent } from '@/lib/realtime';
import { useSession } from '@/lib/session';
import { AlwaysDark, makeStyles, useColors } from '@/lib/theme';
import { BIG_GIFTS, compact, liveTitle, type Gift, type Gifter, type Live, type LiveDetail, type LiveGoal, type LiveMessage, type LiveSummary, type MediaGrant, type Person } from '@/lib/types';
import { gutter, radius } from '@/theme';

const clock = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`;
};

type GiftEvent = { liveId: string; from: Person | null; to: { id: string; name: string }; gift: Gift; count: number; coins: number; liveStars: number; toPoints?: number };

/** What the host sees while live: their camera, the chat, gifts and Stars coming in, and stage requests. */
export default function HostLiveScreen() {
  // Going live: stop any live still playing in the floating window (camera, mic and sound).
  useEffect(() => miniLive.close(), []);
  return (
    <AlwaysDark>
      <HostLiveScreenBody />
    </AlwaysDark>
  );
}

function HostLiveScreenBody() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [grant, setGrant] = useState<MediaGrant | null>(null);
  const [summary, setSummary] = useState<LiveSummary | null>(null);
  const colors = useColors();
  useEffect(() => {
    void api<{ media?: MediaGrant }>(`/lives/${id}/token`, { method: 'POST' })
      .then((r) => setGrant(r.media ?? null))
      .catch((e) => Alert.alert('Live', errorMessage(e)));
  }, [id]);
  if (summary) return <Summary summary={summary} />;
  if (!grant) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <ActivityIndicator color={colors.white} />
        <Txt color={colors.muted}>Going live…</Txt>
      </View>
    );
  }
  return (
    <LiveMedia grant={grant} publish>
      <HostRoom id={id} onEnded={setSummary} />
    </LiveMedia>
  );
}

function HostRoom({ id, onEnded }: { id: string; onEnded: (s: LiveSummary) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { me } = useSession();
  const controls = useLocalControls();
  const [seconds, setSeconds] = useState(0);
  const [viewers, setViewers] = useState(0);
  const [stars, setStars] = useState(0);
  const [chat, setChat] = useState<LiveMessage[]>([{ id: 's', kind: 'system', text: 'You are live. Say hi to people as they join.', user: null }]);
  const [requests, setRequests] = useState<Person[]>([]);
  // Someone tapped in the chat, a request or a seat: their card.
  const [card, setCard] = useState<Person | null>(null);
  const [viewersOpen, setViewersOpen] = useState(false);
  const [guests, setGuests] = useState<Person[]>([]);
  /** Group lives have a stage; inviteAll asks everyone who comes in on it. */
  const [group, setGroup] = useState(false);
  const [inviteAll, setInviteAll] = useState(false);
  const gifts = useGiftBanners();
  usePrefetchGiftClips();
  const hearts = useHearts();
  useLikes(id, me?.id, hearts.burst);
  const [live, setLive] = useState<Live | null>(null);
  const [top, setTop] = useState<Gifter[]>([]);
  const [points, setPoints] = useState<Record<string, number>>({});
  const [goal, setGoal] = useState<LiveGoal | null>(null);
  const [seats, setSeats] = useState(MAX_TILES);
  const [hourlyRank, setHourlyRank] = useState<number | null>(null);
  const [guestsOpen, setGuestsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filters = useFilters();
  const [goalOpen, setGoalOpen] = useState(false);
  const [shows, setShows] = useState<GiftShow[]>([]);
  const [draft, setDraft] = useState('');
  const [ending, setEnding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pkOpen, setPkOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const { battle, mine, refetch: refetchPk } = usePk(id);
  const pkOn = !!battle && (battle.status === 'active' || battle.status === 'punishment');
  const invite = battle?.status === 'invited' ? battle : null;
  // Ludo or Whot with people on the stage: the board takes the middle, cameras sit above it.
  const [detailGame, setDetailGame] = useState<LiveDetail['game']>(undefined);
  const liveGame = useLiveGame(id, detailGame);
  const gameOn = !!liveGame.game && !pkOn;
  const [gameOpen, setGameOpen] = useState(false);
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const boardH = Math.max(240, Math.min(win.width - 24 + DICE_ROW, win.height - insets.top - insets.bottom - 52 - GAME_STRIP - 96 - 64));
  const seen = useRef(new Set<string>());
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const add = useCallback((m: LiveMessage) => {
    if (seen.current.has(m.id)) return;
    seen.current.add(m.id);
    setChat((c) => [...c.slice(-40), m]);
  }, []);

  useEffect(() => joinLive(id), [id]);
  const loadRoom = useCallback(() => api<LiveDetail>(`/lives/${id}`), [id]);
  useEffect(() => {
    void loadRoom().then((d) => {
      setLive(d.live);
      setTop(d.topGifters);
      setPoints(d.points ?? {});
      setGoal(d.live.goal ?? null);
      setSeats(d.live.seats ?? MAX_TILES);
      setHourlyRank(d.hourlyRank ?? null);
      setStars(d.live.starCount);
      setRequests(d.stage.requests);
      setGuests(d.stage.on);
      setGroup(d.live.kind === 'group');
      setInviteAll(!!d.live.inviteToStage);
      setDetailGame(d.game ?? null);
    });
  }, [loadRoom]);
  // Top gifters and the hourly rank change with gifts: look again a few seconds after the last one.
  const refresh = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (refresh.current) clearTimeout(refresh.current);
    },
    [],
  );
  useEffect(() => {
    const tick = setInterval(() => setSeconds((s) => s + 1), 1000);
    const beat = setInterval(() => void api(`/lives/${id}/heartbeat`, { method: 'POST' }).catch(() => {}), 30_000);
    return () => {
      clearInterval(tick);
      clearInterval(beat);
    };
  }, [id]);

  useSocketEvent<LiveMessage & { liveId: string }>('live:message', (m) => m.liveId === id && add(m));
  useSocketEvent<{ liveId: string; viewers: number }>('live:viewers', (v) => v.liveId === id && setViewers(v.viewers));
  useSocketEvent<{ liveId: string; on: Person[]; requests: Person[] }>('live:stage', (s) => {
    if (s.liveId !== id) return;
    if (s.requests.length > requests.length) {
      haptics.tap();
      playSound('live-request', 0.7);
    }
    setRequests(s.requests);
    setGuests(s.on);
  });
  useSocketEvent<GiftEvent>('live:gift', (g) => {
    if (g.liveId !== id) return;
    haptics.success();
    setStars(g.liveStars);
    setPoints((p) => ({ ...p, [g.to.id]: g.toPoints ?? (p[g.to.id] ?? 0) + g.coins }));
    const key = `${Date.now()}-${Math.random()}`;
    add({ id: key, kind: 'gift', text: `sent ${g.count > 1 ? `${g.count} ` : 'a '}${g.gift.name}${g.count > 1 ? 's' : ''}`, user: g.from });
    // Big gifts get the full-screen show instead of the small banner.
    if (!BIG_GIFTS.has(g.gift.id)) gifts.push(g);
    if (refresh.current) clearTimeout(refresh.current);
    refresh.current = setTimeout(() => {
      void loadRoom()
        .then((d) => {
          setTop(d.topGifters);
          setHourlyRank(d.hourlyRank ?? null);
        })
        .catch(() => {});
    }, 3000);
    if (BIG_GIFTS.has(g.gift.id)) setShows((q) => [...q, { key, gift: g.gift, from: g.from, count: g.count }].slice(0, 12));
  });

  useSocketEvent<{ liveId: string }>('pk:nomatch', (e) => {
    if (e.liveId !== id) return;
    setSearching(false);
    Alert.alert('PK', 'Nobody is free for a PK right now. Try again in a bit.');
  });
  // A match found while searching ends the search.
  if (searching && battle) setSearching(false);

  const pkCall = async (path: string, body?: object, method: 'POST' | 'DELETE' = 'POST') => {
    try {
      haptics.press();
      const r = await api<{ waiting?: boolean } | undefined>(path, { method, body });
      void refetchPk();
      return r;
    } catch (e) {
      Alert.alert('PK', errorMessage(e));
      return undefined;
    }
  };
  const randomMatch = async () => {
    setPkOpen(false);
    const r = await pkCall('/pk/random', { liveId: id });
    if (r?.waiting) setSearching(true);
  };
  const inviteHost = async (liveId: string) => {
    setPkOpen(false);
    await pkCall('/pk/invite', { liveId: id, opponent: liveId });
  };
  const stopSearching = async () => {
    setSearching(false);
    await pkCall('/pk/random', { liveId: id }, 'DELETE');
  };

  const send = async () => {
    const text = draft.trim();
    if (!text) return;
    haptics.tap();
    setDraft('');
    try {
      add(await api<LiveMessage>(`/lives/${id}/messages`, { method: 'POST', body: { text } }));
    } catch (e) {
      Alert.alert('Chat', errorMessage(e));
    }
  };

  const accept = async (p: Person) => {
    haptics.press();
    setRequests((r) => r.filter((x) => x.id !== p.id));
    await api(`/lives/${id}/stage/${p.id}/accept`, { method: 'POST' }).catch((e) => Alert.alert('Stage', errorMessage(e)));
  };
  const remove = async (p: Person) => {
    setRequests((r) => r.filter((x) => x.id !== p.id));
    setGuests((g) => g.filter((x) => x.id !== p.id));
    await api(`/lives/${id}/stage/${p.id}`, { method: 'DELETE' }).catch(() => {});
  };

  const toggleInviteAll = async () => {
    const next = !inviteAll;
    setInviteAll(next);
    add({
      id: `invite-${Date.now()}`,
      kind: 'system',
      text: next ? 'Everyone who comes in is asked on stage.' : 'Stopped asking everyone up. People can still ask to join.',
      user: null,
    });
    await api(`/lives/${id}`, { method: 'PATCH', body: { inviteToStage: next } }).catch((e) => {
      setInviteAll(!next);
      Alert.alert('Stage', errorMessage(e));
    });
  };

  /** Seats on the stage (4, 6 or 9), or the goal: saved straight away, everyone sees the change. */
  const changeLive = async (body: { seats?: number; goal?: LiveGoal | null }) => {
    try {
      const r = await api<{ seats: number; goal: LiveGoal | null }>(`/lives/${id}`, { method: 'PATCH', body });
      haptics.success();
      setSeats(r.seats);
      setGoal(r.goal);
      return true;
    } catch (e) {
      Alert.alert('Live', errorMessage(e));
      return false;
    }
  };

  const end = async () => {
    setBusy(true);
    try {
      const res = await api<{ summary: LiveSummary }>(`/lives/${id}/end`, { method: 'POST' });
      haptics.success();
      void qc.invalidateQueries({ queryKey: ['me'] });
      void qc.invalidateQueries({ queryKey: ['lives'] });
      onEnded(res.summary);
    } catch (e) {
      Alert.alert('End live', errorMessage(e));
      setBusy(false);
    }
  };

  const fallback = <Media source={me?.photo ?? me?.avatar} scrim style={StyleSheet.absoluteFill} iconSize={88} />;
  const full = !pkOn && !gameOn && guests.length === 0;
  const room = group && guests.length < seats - 1;
  const chatBlock = (
    <View style={full ? styles.chatOnVideo : { flex: 1 }}>
      <GiftBanners banners={gifts.banners} hostId={me?.id ?? ''} style={styles.banners} />
      <ScrollView showsVerticalScrollIndicator={false} ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ gap: 6, justifyContent: 'flex-end', flexGrow: 1, paddingHorizontal: 12, paddingTop: 10 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {chat.map((m) =>
          m.kind === 'system' || m.kind === 'join' ? (
            <Txt key={m.id} onPress={m.user ? () => setCard(m.user) : undefined} size={12} weight={m.kind === 'join' && m.user?.premium ? 'bold' : undefined} color={m.kind === 'join' && m.user?.premium ? GOLD : 'rgba(255,255,255,0.75)'}>
              {m.kind === 'join' ? (m.user?.premium ? `👑 ${m.user.name} has entered` : `${m.user?.name ?? 'Someone'} joined`) : m.text}
            </Txt>
          ) : (
            <Pressable key={m.id} disabled={!m.user} onPress={() => setCard(m.user)} style={[styles.msg, m.kind === 'gift' && { backgroundColor: 'rgba(255,159,28,0.35)' }]}>
              <Txt size={13} color={colors.white} style={{ lineHeight: 18 }}>
                <Txt size={13} weight="bold" color={m.kind === 'gift' ? '#FFD08A' : m.user?.premium ? GOLD : 'rgba(255,255,255,0.75)'}>
                  {m.user?.premium ? '👑 ' : ''}
                  {m.user?.name ?? 'Someone'}{' '}
                </Txt>
                {m.text}
              </Txt>
            </Pressable>
          ),
        )}
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.screen}>
      {/* Alone, your camera fills the screen; with guests on stage it's the first tile of the grid. */}
      {full && (
        <View style={StyleSheet.absoluteFill}>
          {me && <ParticipantVideo identity={me.id} mirror={controls.front} fallback={fallback} />}
          <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.5)', 'rgba(0,0,0,0)']} style={styles.shadeTop} />
          <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']} style={styles.shadeBottom} />
        </View>
      )}
      {!full && <LinearGradient pointerEvents="none" colors={['#2a1d3d', '#121016', '#0b0b0d']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />}

      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <View style={styles.top}>
            <View style={styles.hostChip}>
              {me && <PersonAvatar person={me} size={34} ring="transparent" />}
              <View style={{ flexShrink: 1, paddingRight: 6 }}>
                <Txt size={13} weight="bold" color={colors.white} numberOfLines={1}>
                  {me?.name ?? 'You'}
                </Txt>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <LiveBadge />
                  <Txt size={11} weight="semibold" color="rgba(255,255,255,0.8)">
                    {clock(seconds)}
                  </Txt>
                </View>
              </View>
            </View>
            <View style={styles.topRight}>
              <TopGifters gifters={top} onPress={() => setViewersOpen(true)} />
              <CountPill label="Viewers" value={compact(viewers)} onPress={() => setViewersOpen(true)} />
              <View style={[styles.status, { borderWidth: 1, borderColor: STAR_COLOR }]} accessibilityLabel={`${stars} Gold`}>
                <Star size={14} />
                <Txt size={12} weight="bold" color={colors.white}>
                  {compact(stars)}
                </Txt>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  haptics.warning();
                  setEnding(true);
                }}
                style={styles.end}>
                <Txt size={12.5} weight="extrabold" color={colors.white}>
                  End
                </Txt>
              </Pressable>
            </View>
          </View>

          {!gameOn && (
            <View style={{ paddingBottom: 8 }}>
              <LiveChips rank={hourlyRank} title={live ? (live.house ? liveTitle(live) : (live.title ?? live.category)) : 'Live'} />
              {!pkOn && (goal ? <GoalBar goal={goal} stars={stars} onPress={() => setGoalOpen(true)} /> : null)}
            </View>
          )}

          {!pkOn && !gameOn && guests.length > 0 && me && (
            <HostSeats
              me={me}
              front={controls.front}
              guests={guests}
              stars={stars}
              points={points}
              seats={seats}
              onInvite={room ? () => setViewersOpen(true) : undefined}
              onGuest={setCard}
              onRemove={(g) =>
                Alert.alert(`Remove ${g.name}?`, 'They go back to watching.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Remove', style: 'destructive', onPress: () => void remove(g) },
                ])
              }
              width={win.width - 8}
              height={stageHeight(win.height, Math.min(seats, guests.length + 1 + (room ? 1 : 0)), win.width - 8)}
            />
          )}

          {pkOn && battle && (
            <View>
              <PkStage
                battle={battle}
                mine={mine}
                height={280}
                own={me ? <ParticipantVideo identity={me.id} mirror={controls.front} fallback={<Media source={me.photo ?? me.avatar} style={StyleSheet.absoluteFill} iconSize={48} />} /> : null}
              />
              <View style={styles.pkActions}>
                {battle.status === 'punishment' && <Button label="Rematch" size="sm" onPress={() => void pkCall(`/pk/${battle.id}/rematch`)} />}
                <Button
                  label={battle.status === 'punishment' ? 'Done' : 'Leave PK'}
                  size="sm"
                  variant="ghost"
                  onPress={() =>
                    battle.status === 'punishment'
                      ? void pkCall(`/pk/${battle.id}/leave`)
                      : Alert.alert('Leave the PK?', `${battle[mine === 'a' ? 'b' : 'a'].live.host.name} wins if you leave now.`, [
                          { text: 'Stay', style: 'cancel' },
                          { text: 'Leave', style: 'destructive', onPress: () => void pkCall(`/pk/${battle.id}/leave`) },
                        ])
                  }
                />
              </View>
            </View>
          )}

          {invite && (
            <View style={styles.requests}>
              {mine === 'b' ? (
                <View style={styles.request}>
                  <PersonAvatar person={invite.a.live.host} size={32} ring={PK_BLUE} />
                  <Txt weight="semibold" style={{ flex: 1 }}>
                    {invite.a.live.host.name} wants a PK with you
                  </Txt>
                  <Pressable accessibilityRole="button" accessibilityLabel="Decline the PK" onPress={() => void pkCall(`/pk/${invite.id}/decline`)} style={styles.small}>
                    <Icon name="x" size={16} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Accept the PK" onPress={() => void pkCall(`/pk/${invite.id}/accept`)} style={[styles.small, { backgroundColor: colors.text }]}>
                    <Icon name="check" size={16} color={colors.bg} strokeWidth={2.6} />
                  </Pressable>
                </View>
              ) : (
                <View style={styles.request}>
                  <ActivityIndicator color={colors.white} />
                  <Txt weight="semibold" style={{ flex: 1 }}>
                    Waiting for {invite.b.live.host.name} to accept…
                  </Txt>
                  <Button label="Cancel" size="sm" variant="ghost" onPress={() => void pkCall(`/pk/${invite.id}/decline`)} />
                </View>
              )}
            </View>
          )}
          {searching && !battle && (
            <View style={styles.requests}>
              <View style={styles.request}>
                <ActivityIndicator color={colors.white} />
                <Txt weight="semibold" style={{ flex: 1 }}>
                  Finding someone to battle…
                </Txt>
                <Button label="Cancel" size="sm" variant="ghost" onPress={() => void stopSearching()} />
              </View>
            </View>
          )}

          {gameOn && liveGame.game && <LiveGameStage liveId={id} game={liveGame.game} meId={me?.id} isHost width={win.width - 24} height={boardH} onClose={liveGame.close} />}

          {guests.length > 0 && !gameOn && pkOn && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.guests}>
              {guests.map((g) => (
                <Pressable
                  key={g.id}
                  onPress={() => setCard(g)}
                  onLongPress={() =>
                    Alert.alert(`Remove ${g.name}?`, 'They go back to watching.', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Remove', style: 'destructive', onPress: () => void remove(g) },
                    ])
                  }
                  style={styles.guest}>
                  <ParticipantVideo identity={g.id} fallback={<Media source={g.photo ?? g.avatar} style={StyleSheet.absoluteFill} iconSize={20} />} />
                  <Txt size={11} weight="semibold" color={colors.white} style={styles.guestName}>
                    {g.name}
                  </Txt>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {full ? (
            <View style={{ flex: 1, justifyContent: 'flex-end' }}>{chatBlock}</View>
          ) : (
            chatBlock
          )}

          {requests.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel="See who wants to join" onPress={() => setGuestsOpen(true)} style={styles.joinAsk}>
              <View style={{ flexDirection: 'row' }}>
                {requests.slice(0, 3).map((p, i) => (
                  <PersonAvatar key={p.id} person={p} size={28} ring="#141417" style={i > 0 && { marginLeft: -9 }} />
                ))}
              </View>
              <Txt size={13} weight="semibold" color={colors.white} style={{ flex: 1 }} numberOfLines={1}>
                {requests.length === 1 ? `${requests[0]!.name} wants to join` : `${requests.length} want to join the stage`}
              </Txt>
              <Txt size={13} weight="bold" color={colors.yellow}>
                See
              </Txt>
            </Pressable>
          )}

          <View style={styles.bar}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={send}
              placeholder="Say something…"
              placeholderTextColor="rgba(255,255,255,0.6)"
              returnKeyType="send"
              style={styles.input}
            />
            <Round icon={controls.micOn ? 'mic' : 'mic-off'} label={controls.micOn ? 'Mute' : 'Unmute'} on={!controls.micOn} onPress={controls.toggleMic} />
            {group && <Round icon="users" label="Guests" badge={requests.length} onPress={() => setGuestsOpen(true)} />}
            {!battle && !searching && !gameOn && <Round icon="swords" label="PK" onPress={() => setPkOpen(true)} />}
            <Round icon="more" label="More" onPress={() => setMoreOpen(true)} />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <HeartLayer hearts={hearts.hearts} bottom={insets.bottom + 72} />
      <Entrance liveId={id} chime onEnter={(u) => add({ id: `enter-${u.id}-${Date.now()}`, kind: 'join', text: '', user: u })} />
      <ViewersSheet liveId={id} open={viewersOpen} onClose={() => setViewersOpen(false)} isHost group={group} total={viewers} />
      <PersonCard
        person={card}
        onClose={() => setCard(null)}
        actions={(p) =>
          group && p.id !== me?.id && !guests.some((g) => g.id === p.id) ? (
            <Button
              label={requests.some((r) => r.id === p.id) ? 'Accept on stage' : 'Invite on stage'}
              icon="mic"
              block
              onPress={() => {
                setCard(null);
                void accept(p);
              }}
            />
          ) : null
        }
      />
      <GiftFX show={shows[0] ?? null} onDone={() => setShows((q) => q.slice(1))} />

      <StartGameSheet open={gameOpen} onClose={() => setGameOpen(false)} liveId={id} guests={guests} />
      <PkSheet open={pkOpen} onClose={() => setPkOpen(false)} onRandom={() => void randomMatch()} onInvite={(l) => void inviteHost(l)} />
      <GuestsSheet
        open={guestsOpen}
        onClose={() => setGuestsOpen(false)}
        requests={requests}
        guests={guests}
        seats={seats}
        inviteAll={inviteAll}
        onSeats={(n) => void changeLive({ seats: n })}
        onInviteAll={() => void toggleInviteAll()}
        onAccept={(p) => void accept(p)}
        onRemove={(p) => void remove(p)}
        onInvite={() => {
          setGuestsOpen(false);
          setViewersOpen(true);
        }}
        onPerson={(p) => {
          setGuestsOpen(false);
          setCard(p);
        }}
      />
      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="More">
        <View style={styles.moreGrid}>
          <Tool icon="flip" label="Flip" onPress={() => (setMoreOpen(false), void controls.flip())} />
          <Tool icon="video" label={controls.camOn ? 'Camera on' : 'Camera off'} on={!controls.camOn} onPress={controls.toggleCamera} />
          {filtersAvailable && <Tool icon="wand" label="Filters" on={filtersOn(filters)} onPress={() => (setMoreOpen(false), setFiltersOpen(true))} />}
          {!battle && !searching && <Tool icon="games" label="Game" onPress={() => (setMoreOpen(false), setGameOpen(true))} />}
          <Tool icon="trophy" label={goal ? 'Goal' : 'Add a goal'} onPress={() => (setMoreOpen(false), setGoalOpen(true))} />
          <Tool icon="share" label="Share" onPress={() => (setMoreOpen(false), void Share.share({ message: `I'm live on YapLive! Come and watch.` }))} />
        </View>
      </Sheet>
      <FiltersSheet open={filtersOpen} onClose={() => setFiltersOpen(false)} />
      <GoalSheet open={goalOpen} goal={goal} onClose={() => setGoalOpen(false)} onSave={changeLive} />

      <Sheet open={ending} onClose={() => setEnding(false)} title="End your live?">
        <Txt color={colors.muted}>
          {viewers} {viewers === 1 ? 'person is' : 'people are'} watching, and you’ve earned {stars.toLocaleString()} Gold so far.
        </Txt>
        <Button label={busy ? 'Ending…' : 'End live'} size="lg" block disabled={busy} onPress={end} />
        <Button label="Keep going" variant="ghost" size="lg" block onPress={() => setEnding(false)} />
      </Sheet>
    </View>
  );
}

/** The host's grid: their own camera first, then guests, each with their gift tally; an open seat invites someone. */
function HostSeats({
  me,
  front,
  guests,
  stars,
  points,
  seats,
  onInvite,
  onGuest,
  onRemove,
  width,
  height,
}: {
  me: Person;
  front: boolean;
  guests: Person[];
  stars: number;
  points: Record<string, number>;
  seats: number;
  onInvite?: () => void;
  onGuest: (p: Person) => void;
  onRemove: (p: Person) => void;
  width: number;
  height: number;
}) {
  const styles = useStyles();
  const colors = useColors();
  const speaking = useSpeakingIds();
  const label = (p: Person, name: string) => (
    <View pointerEvents="none" style={styles.seatLabel}>
      <WhenMicOff identity={p.id}>
        <Icon name="mic-off" size={12} color="#FF3B5C" strokeWidth={2.4} />
      </WhenMicOff>
      <Txt size={11.5} weight="bold" color={colors.white} numberOfLines={1} style={[styles.guestShadow, { flexShrink: 1 }]}>
        {name}
      </Txt>
    </View>
  );
  const ring = (p: Person) => (speaking.includes(p.id) ? <View pointerEvents="none" style={styles.speaking} /> : null);
  const tiles: { key: string; node: React.ReactNode }[] = [
    {
      key: me.id,
      node: (
        <>
          <ParticipantVideo identity={me.id} mirror={front} fallback={<Media source={me.photo ?? me.avatar} style={StyleSheet.absoluteFill} iconSize={48} />} />
          {(points[me.id] ?? stars) > 0 && <SeatPoints amount={points[me.id] ?? stars} />}
          <HostTag />
          {label(me, 'You')}
          {ring(me)}
        </>
      ),
    },
    ...guests.slice(0, seats - 1).map((g) => ({
      key: g.id,
      node: (
        <Pressable onPress={() => onGuest(g)} onLongPress={() => onRemove(g)} style={StyleSheet.absoluteFill}>
          <ParticipantVideo identity={g.id} fallback={<Media source={g.photo ?? g.avatar} style={StyleSheet.absoluteFill} iconSize={32} />} />
          {(points[g.id] ?? 0) > 0 && <SeatPoints amount={points[g.id]!} />}
          {label(g, g.name)}
          {ring(g)}
        </Pressable>
      ),
    })),
  ];
  if (onInvite) tiles.push({ key: 'open', node: <EmptySeat number={tiles.length + 1} label="Invite" onPress={onInvite} /> });
  return <StageGrid tiles={tiles} width={width} height={height} />;
}

const SEAT_CHOICES = ['4 seats', '6 seats', '9 seats'] as const;

/** Everything about the stage: who wants to join, who's on, how many seats, and asking everyone up. */
function GuestsSheet({
  open,
  onClose,
  requests,
  guests,
  seats,
  inviteAll,
  onSeats,
  onInviteAll,
  onAccept,
  onRemove,
  onInvite,
  onPerson,
}: {
  open: boolean;
  onClose: () => void;
  requests: Person[];
  guests: Person[];
  seats: number;
  inviteAll: boolean;
  onSeats: (n: number) => void;
  onInviteAll: () => void;
  onAccept: (p: Person) => void;
  onRemove: (p: Person) => void;
  onInvite: () => void;
  onPerson: (p: Person) => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const seatLabel = SEAT_CHOICES.find((c) => Number.parseInt(c, 10) === seats) ?? '9 seats';
  const row = (p: Person, actions: React.ReactNode) => (
    <View key={p.id} style={styles.request}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${p.name}'s card`} onPress={() => onPerson(p)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <PersonAvatar person={p} size={34} ring="transparent" />
        <Txt weight="semibold" style={{ flex: 1 }} numberOfLines={1}>
          {p.name}
        </Txt>
      </Pressable>
      {actions}
    </View>
  );
  return (
    <Sheet open={open} onClose={onClose} title="Guests">
      <View style={{ gap: 8 }}>
        <Txt size={12} weight="bold" color={colors.muted}>
          SEATS ON STAGE
        </Txt>
        <Chips options={SEAT_CHOICES} value={seatLabel} onChange={(c) => onSeats(Number.parseInt(c, 10))} style={{ paddingHorizontal: 0 }} height={34} />
      </View>
      <View style={[styles.request, { minHeight: 44 }]}>
        <View style={{ flex: 1 }}>
          <Txt weight="bold">Ask everyone up</Txt>
          <Txt size={12} color={colors.muted}>
            People who come in are asked to join, and a free seat is theirs when they say yes.
          </Txt>
        </View>
        <Toggle value={inviteAll} onChange={onInviteAll} label="Ask everyone up" />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 10 }}>
        {requests.length > 0 && (
          <Txt size={12} weight="bold" color={colors.muted}>
            {requests.length} WANT{requests.length === 1 ? 'S' : ''} TO JOIN
          </Txt>
        )}
        {requests.map((p) =>
          row(
            p,
            <>
              <Pressable accessibilityRole="button" accessibilityLabel={`Decline ${p.name}`} onPress={() => onRemove(p)} style={styles.small}>
                <Icon name="x" size={16} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Accept ${p.name}`} onPress={() => onAccept(p)} style={[styles.small, { backgroundColor: colors.text }]}>
                <Icon name="check" size={16} color={colors.bg} strokeWidth={2.6} />
              </Pressable>
            </>,
          ),
        )}
        {guests.length > 0 && (
          <Txt size={12} weight="bold" color={colors.muted}>
            ON STAGE · {guests.length + 1}/{seats}
          </Txt>
        )}
        {guests.map((p) => row(p, <Button label="Remove" size="sm" variant="ghost" onPress={() => onRemove(p)} />))}
      </ScrollView>
      <Button label="Invite viewers" icon="plus" variant="ghost" block onPress={onInvite} />
    </Sheet>
  );
}

/** The goal at the top of the live: what it's for and how much Gold reaches it. */
function GoalSheet({ open, goal, onClose, onSave }: { open: boolean; goal: LiveGoal | null; onClose: () => void; onSave: (b: { goal: LiveGoal | null }) => Promise<boolean> }) {
  const colors = useColors();
  const [text, setText] = useState('');
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setText(goal?.text ?? '');
      setTarget(goal ? String(goal.target) : '');
    }
  }
  const amount = Number.parseInt(target.replace(/[^0-9]/g, ''), 10);
  const ok = text.trim().length > 0 && amount >= 10;
  const save = async (next: LiveGoal | null) => {
    setBusy(true);
    const done = await onSave({ goal: next });
    setBusy(false);
    if (done) onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={goal ? 'Your goal' : 'Add a goal'}>
      <Txt color={colors.muted}>Shown at the top of your live. Gifts in this live fill it up.</Txt>
      <Field label="What it’s for" placeholder="New ring light" value={text} onChangeText={setText} maxLength={40} />
      <Field label="Gold to reach" placeholder="5000" value={target} onChangeText={setTarget} keyboardType="number-pad" maxLength={8} />
      <Button label={busy ? 'Saving…' : 'Save goal'} size="lg" block disabled={!ok || busy} onPress={() => void save({ text: text.trim(), target: amount })} />
      {goal && <Button label="Take the goal down" variant="ghost" size="lg" block disabled={busy} onPress={() => void save(null)} />}
    </Sheet>
  );
}

type PkCandidate = { id: string; title: string | null; host: Person; viewers: number; wins: number };

/** Start a PK: a random match, or a host who's live right now. */
function PkSheet({ open, onClose, onRandom, onInvite }: { open: boolean; onClose: () => void; onRandom: () => void; onInvite: (liveId: string) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const list = useQuery({ queryKey: ['pk-candidates'], queryFn: () => api<{ lives: PkCandidate[] }>('/pk/candidates'), enabled: open });
  return (
    <Sheet open={open} onClose={onClose} title="PK battle">
      <Txt color={colors.muted}>Five minutes, side by side. Gifts in either live count for that host. The loser takes a one-minute punishment.</Txt>
      <Button label="Random match" icon="swords" size="lg" block onPress={onRandom} />
      <Txt size={12} weight="bold" color={colors.muted}>
        OR INVITE SOMEONE WHO’S LIVE
      </Txt>
      <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 300 }} contentContainerStyle={{ gap: 10 }}>
        {list.isPending && <ActivityIndicator color={colors.muted} />}
        {list.data?.lives.length === 0 && <Txt color={colors.muted}>Nobody else is live right now.</Txt>}
        {list.data?.lives.map((l) => (
          <View key={l.id} style={styles.request}>
            <PersonAvatar person={l.host} size={40} ring="transparent" />
            <View style={{ flex: 1 }}>
              <Txt weight="semibold" numberOfLines={1}>
                {l.host.name}
              </Txt>
              <Txt size={12} color={colors.muted} numberOfLines={1}>
                {[l.title, `${compact(l.viewers)} watching`, l.wins ? `${l.wins} PK wins` : null].filter(Boolean).join(' · ')}
              </Txt>
            </View>
            <Button label="Invite" size="sm" variant="ghost" onPress={() => onInvite(l.id)} />
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
}

/** After the live: how it went, and what it earned. */
function Summary({ summary }: { summary: LiveSummary }) {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.summary}>
        {me && <PersonAvatar person={me} size={84} ring="transparent" />}
        <Txt size={26} weight="display">
          Live ended
        </Txt>
        <Txt color={colors.muted}>Nice one{me ? `, ${me.name.split(' ')[0]}` : ''}. Here’s how it went.</Txt>
        <View style={styles.earned}>
          <Star size={30} />
          <View>
            <Txt size={30} weight="displayHeavy">
              {summary.stars.toLocaleString()}
            </Txt>
            <Txt size={12} color={colors.muted}>
              Gold earned{summary.starsValue ? ` · about ₦${summary.starsValue.toLocaleString()}` : ''}
            </Txt>
          </View>
        </View>
        <View style={styles.statsGrid}>
          <Stat icon="clock" value={clock(summary.seconds)} label="Time live" />
          <Stat icon="eye" value={compact(summary.peakViewers)} label="Most viewers" />
          <Stat icon="gift" value={summary.gifts.toLocaleString()} label="Gifts" />
          <Stat icon="user" value={`+${summary.newFollowers}`} label="New followers" />
        </View>
        {summary.topGifters.length > 0 && (
          <View style={{ alignSelf: 'stretch', gap: 8 }}>
            <Txt weight="bold">Top gifters</Txt>
            {summary.topGifters.map((g, i) => (
              <Pressable key={g.person.id} accessibilityRole="button" accessibilityLabel={`Open ${g.person.name}'s profile`} onPress={() => openProfile(g.person)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Txt weight="displayHeavy" color={colors.yellow} style={{ width: 18 }}>
                  {i + 1}
                </Txt>
                <PersonAvatar person={g.person} size={32} ring="transparent" />
                <Txt weight="semibold" style={{ flex: 1 }}>
                  {g.person.name}
                </Txt>
                <Coin size={14} />
                <Txt weight="bold">{g.coins.toLocaleString()}</Txt>
              </Pressable>
            ))}
          </View>
        )}
        <Button label="See my earnings" variant="ghost" size="lg" block onPress={() => router.replace({ pathname: '/wallet', params: { tab: 'Earnings' } })} />
        <Button label="Done" size="lg" block onPress={() => (router.canDismiss() ? router.dismissAll() : router.replace('/'))} />
      </ScrollView>
    </SafeAreaView>
  );
}

/** A round button in the bottom bar, with an optional count badge. */
function Round({ icon, label, onPress, on, badge }: { icon: IconName; label: string; onPress: () => void; on?: boolean; badge?: number }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={({ pressed }) => [styles.round, on && { backgroundColor: colors.white }, pressed && { opacity: 0.8 }]}>
      <Icon name={icon} color={on ? colors.bg : colors.white} />
      {!!badge && (
        <View style={styles.badge}>
          <Txt size={9.5} weight="extrabold" color={colors.white}>
            {badge}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

function Tool({ icon, label, onPress, on }: { icon: IconName; label: string; onPress?: () => void; on?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptics.select();
        onPress?.();
      }}
      style={styles.tool}>
      <View style={[styles.toolIcon, on && { backgroundColor: colors.white }]}>
        <Icon name={icon} color={on ? colors.bg : colors.white} />
      </View>
      <Txt size={10} weight="semibold" color={colors.white}>
        {label}
      </Txt>
    </Pressable>
  );
}

function Stat({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.stat}>
      <Icon name={icon} size={18} color={colors.muted} />
      <Txt size={22} weight="display">
        {value}
      </Txt>
      <Txt size={12} color={colors.muted}>
        {label}
      </Txt>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: '#000' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingTop: 6, paddingBottom: 8 },
  hostChip: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 3, borderRadius: 99, backgroundColor: 'rgba(0,0,0,0.38)', flexShrink: 1 },
  topRight: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6 },
  shadeTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 200 },
  shadeBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 380 },
  chatOnVideo: { height: 250, width: '76%' },
  banners: { position: 'absolute', left: 0, bottom: '100%', marginBottom: 8 },
  seatLabel: { position: 'absolute', left: 6, right: 6, bottom: 5, flexDirection: 'row', alignItems: 'center', gap: 4 },
  guestShadow: { textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  speaking: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderWidth: 2, borderColor: colors.yellow, borderRadius: 10 },
  joinAsk: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, marginTop: 8, paddingVertical: 8, paddingHorizontal: 10, borderRadius: radius.md, backgroundColor: 'rgba(20,20,23,0.92)' },
  moreGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, paddingVertical: 6 },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, backgroundColor: '#FF3B5C', alignItems: 'center', justifyContent: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: 8, borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.38)' },
  end: { height: 30, paddingHorizontal: 13, borderRadius: radius.pill, backgroundColor: 'rgba(215,38,61,0.9)', justifyContent: 'center' },
  middle: { flex: 1, flexDirection: 'row', paddingHorizontal: 12, paddingTop: 12 },
  middleGame: { flex: 0, paddingTop: 0 },
  guests: { gap: 6, paddingHorizontal: 12, paddingTop: 8 },
  guest: { width: 84, height: 110, borderRadius: 12, borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)', overflow: 'hidden', backgroundColor: '#111' },
  guestName: { position: 'absolute', left: 6, bottom: 5, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4 },
  tools: { gap: 14 },
  tool: { alignItems: 'center', gap: 3 },
  toolIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  requests: { marginHorizontal: 12, padding: 12, gap: 8, borderRadius: radius.md, backgroundColor: 'rgba(13,13,15,0.88)' },
  request: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  small: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  chat: { maxHeight: 190, flexGrow: 0, paddingHorizontal: 12, marginTop: 10 },
  chatGame: { maxHeight: undefined, flexGrow: 1, flexShrink: 1 },
  msg: { alignSelf: 'flex-start', maxWidth: '85%', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.4)' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 8 },
  input: { outlineWidth: 0, flex: 1, minWidth: 0, height: 44, borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.45)', color: colors.white, paddingHorizontal: 16, fontSize: 14 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  summary: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: gutter },
  earned: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'stretch', padding: 16, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: STAR_COLOR },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4, paddingRight: 12, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,159,28,0.92)', alignSelf: 'flex-start', maxWidth: 260 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 12, alignSelf: 'stretch' },
  pkActions: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingTop: 2 },
  stat: { width: '48%', flexGrow: 1, padding: 14, gap: 4, borderRadius: radius.md, backgroundColor: colors.surface },
}));
