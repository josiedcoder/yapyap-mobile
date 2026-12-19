import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Share, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { FadeInLeft, FadeOutUp } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Entrance } from '@/components/entrance';
import { ViewersSheet } from '@/components/live-viewers';
import { openProfile, PersonCard } from '@/components/person-card';
import { GiftFX, type GiftShow } from '@/components/gift-fx';
import { Icon, type IconName } from '@/components/icon';
import { DICE_ROW, GAME_STRIP, LiveGameStage, StartGameSheet, useLiveGame } from '@/components/live-game';
import { LiveMedia, ParticipantVideo, useLocalControls } from '@/components/live-media';
import { StageGrid, stageHeight } from '@/components/stage-grid';
import { PK_BLUE, PkStage, usePk } from '@/components/pk';
import { Button, Coin, LiveBadge, Media, PersonAvatar, Sheet, Star, STAR_COLOR, Txt, GOLD } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { playSound } from '@/lib/sound';
import { miniLive } from '@/lib/mini-live';
import { joinLive, useSocketEvent } from '@/lib/realtime';
import { useSession } from '@/lib/session';
import { AlwaysDark, makeStyles, useColors } from '@/lib/theme';
import { BIG_GIFTS, compact, giftEmoji, type Gift, type LiveDetail, type LiveMessage, type LiveSummary, type MediaGrant, type Person } from '@/lib/types';
import { gutter, radius } from '@/theme';

const clock = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`;
};

type GiftEvent = { liveId: string; from: Person | null; to: { id: string; name: string }; gift: Gift; count: number; coins: number; liveStars: number };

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
  const [banners, setBanners] = useState<(GiftEvent & { key: string })[]>([]);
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
  useEffect(() => {
    void api<LiveDetail>(`/lives/${id}`).then((d) => {
      setStars(d.live.starCount);
      setRequests(d.stage.requests);
      setGuests(d.stage.on);
      setGroup(d.live.kind === 'group');
      setInviteAll(!!d.live.inviteToStage);
      setDetailGame(d.game ?? null);
    });
  }, [id]);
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
    const key = `${Date.now()}-${Math.random()}`;
    add({ id: key, kind: 'gift', text: `sent ${g.count > 1 ? `${g.count} ` : 'a '}${g.gift.name}${g.count > 1 ? 's' : ''}`, user: g.from });
    // Big gifts get the full-screen show instead of the small bubble.
    if (!BIG_GIFTS.has(g.gift.id)) {
      setBanners((b) => [...b.slice(-2), { ...g, key }]);
      setTimeout(() => setBanners((b) => b.filter((x) => x.key !== key)), 3800);
    }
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

  return (
    <View style={styles.screen}>
      {/* Alone, your camera fills the screen; with guests on stage it's the first tile of the grid. */}
      {!pkOn && !gameOn && guests.length === 0 && <View style={StyleSheet.absoluteFill}>{me && <ParticipantVideo identity={me.id} mirror={controls.front} fallback={fallback} />}</View>}

      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <View style={styles.top}>
            <View style={styles.status}>
              <LiveBadge />
              <Txt size={13} weight="bold" color={colors.white}>
                {clock(seconds)}
              </Txt>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Viewers" onPress={() => setViewersOpen(true)} style={styles.status}>
              <Icon name="eye" size={14} color={colors.white} strokeWidth={2.2} />
              <Txt size={13} weight="bold" color={colors.white}>
                {compact(viewers)}
              </Txt>
            </Pressable>
            <View style={[styles.status, { borderWidth: 1, borderColor: STAR_COLOR }]}>
              <Star size={16} />
              <Txt size={13} weight="bold" color={colors.white}>
                {stars.toLocaleString()}
              </Txt>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                haptics.warning();
                setEnding(true);
              }}
              style={styles.end}>
              <Txt size={13} weight="bold" color={colors.white}>
                End
              </Txt>
            </Pressable>
          </View>

          {!pkOn && !gameOn && guests.length > 0 && me && (
            <View style={{ marginTop: 10 }}>
              <StageGrid
                width={win.width - 12}
                height={stageHeight(win.height, guests.length + 1)}
                tiles={[
                  {
                    key: me.id,
                    node: (
                      <>
                        <ParticipantVideo identity={me.id} mirror={controls.front} fallback={<Media source={me.photo ?? me.avatar} style={StyleSheet.absoluteFill} iconSize={48} />} />
                        <Txt size={12} weight="semibold" color={colors.white} style={styles.guestName}>
                          You · Host
                        </Txt>
                      </>
                    ),
                  },
                  ...guests.slice(0, 5).map((g) => ({
                    key: g.id,
                    node: (
                      <Pressable
                        onPress={() => setCard(g)}
                        onLongPress={() =>
                          Alert.alert(`Remove ${g.name}?`, 'They go back to watching.', [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Remove', style: 'destructive', onPress: () => void remove(g) },
                          ])
                        }
                        style={StyleSheet.absoluteFill}>
                        <ParticipantVideo identity={g.id} fallback={<Media source={g.photo ?? g.avatar} style={StyleSheet.absoluteFill} iconSize={32} />} />
                        <Txt size={12} weight="semibold" color={colors.white} style={styles.guestName}>
                          {g.name}
                        </Txt>
                      </Pressable>
                    ),
                  })),
                ]}
              />
            </View>
          )}

          {pkOn && battle && (
            <View style={{ marginTop: 10 }}>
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

          {gameOn && liveGame.game && (
            <View style={{ marginTop: 10 }}>
              <LiveGameStage liveId={id} game={liveGame.game} meId={me?.id} isHost width={win.width - 24} height={boardH} onClose={liveGame.close} />
            </View>
          )}

          <View style={[styles.middle, gameOn && styles.middleGame]}>
            <View style={{ flex: 1 }}>
              {guests.length > 0 && !gameOn && pkOn && (
                <View style={styles.guests}>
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
                </View>
              )}
              <View pointerEvents="none" style={{ gap: 6, marginTop: 8 }}>
                {banners.map((b) => (
                  <Animated.View key={b.key} entering={FadeInLeft.springify().damping(14)} exiting={FadeOutUp} style={styles.banner}>
                    {b.from && <PersonAvatar person={b.from} size={28} ring="transparent" />}
                    <View style={{ flexShrink: 1 }}>
                      <Txt size={12} weight="bold" color="#fff" numberOfLines={1}>
                        {b.from?.name ?? 'Someone'}
                      </Txt>
                      <Txt size={11} color="rgba(255,255,255,0.9)">+{b.coins.toLocaleString()} Gold</Txt>
                    </View>
                    <Txt size={24}>{giftEmoji[b.gift.id] ?? '🎁'}</Txt>
                  </Animated.View>
                ))}
              </View>
            </View>
            <View style={[styles.tools, gameOn && { display: 'none' }]}>
              <Tool icon={controls.micOn ? 'mic' : 'mic-off'} label={controls.micOn ? 'Mute' : 'Unmute'} onPress={controls.toggleMic} on={!controls.micOn} />
              <Tool icon="flip" label="Flip" onPress={() => void controls.flip()} />
              <Tool icon="video" label={controls.camOn ? 'Camera' : 'Camera off'} onPress={controls.toggleCamera} on={!controls.camOn} />
              {!battle && !searching && <Tool icon="swords" label="PK" onPress={() => setPkOpen(true)} />}
              {!battle && !searching && <Tool icon="games" label="Game" onPress={() => setGameOpen(true)} />}
              {group && <Tool icon="plus" label="Invite" onPress={() => setViewersOpen(true)} />}
              {group && <Tool icon="users" label={inviteAll ? 'Asking all' : 'Ask all up'} onPress={() => void toggleInviteAll()} on={inviteAll} />}
            </View>
          </View>

          {requests.length > 0 && (
            <View style={styles.requests}>
              <Txt size={12} weight="bold" color={colors.muted}>
                {requests.length} WANT{requests.length === 1 ? 'S' : ''} TO JOIN THE STAGE
              </Txt>
              {requests.slice(0, 3).map((p) => (
                <View key={p.id} style={styles.request}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${p.name}'s card`} onPress={() => setCard(p)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <PersonAvatar person={p} size={32} ring="transparent" />
                    <Txt weight="semibold" style={{ flex: 1 }}>
                      {p.name}
                    </Txt>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Decline ${p.name}`} onPress={() => void remove(p)} style={styles.small}>
                    <Icon name="x" size={16} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Accept ${p.name}`} onPress={() => void accept(p)} style={[styles.small, { backgroundColor: colors.text }]}>
                    <Icon name="check" size={16} color={colors.bg} strokeWidth={2.6} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          <ScrollView showsVerticalScrollIndicator={false} ref={scroll} style={[styles.chat, gameOn && styles.chatGame]} contentContainerStyle={{ gap: 6, justifyContent: 'flex-end', flexGrow: 1 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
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

          <View style={styles.bar}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={send}
              placeholder="Say something to your viewers…"
              placeholderTextColor="rgba(255,255,255,0.6)"
              returnKeyType="send"
              style={styles.input}
            />
            {gameOn && (
              <>
                <Pressable accessibilityRole="button" accessibilityLabel={controls.micOn ? 'Mute' : 'Unmute'} onPress={controls.toggleMic} style={[styles.round, !controls.micOn && { backgroundColor: colors.white }]}>
                  <Icon name={controls.micOn ? 'mic' : 'mic-off'} color={controls.micOn ? colors.white : colors.bg} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={controls.camOn ? 'Turn the camera off' : 'Turn the camera on'} onPress={controls.toggleCamera} style={[styles.round, !controls.camOn && { backgroundColor: colors.white }]}>
                  <Icon name="video" color={controls.camOn ? colors.white : colors.bg} />
                </Pressable>
              </>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share your live"
              onPress={() => void Share.share({ message: `I'm live on YapLive! Come and watch.` })}
              style={styles.round}>
              <Icon name="share" color={colors.white} />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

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
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingTop: 8 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 8, borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.5)' },
  end: { marginLeft: 'auto', height: 32, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.5)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', justifyContent: 'center' },
  middle: { flex: 1, flexDirection: 'row', paddingHorizontal: 12, paddingTop: 12 },
  middleGame: { flex: 0, paddingTop: 0 },
  guests: { gap: 6, alignSelf: 'flex-start' },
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
