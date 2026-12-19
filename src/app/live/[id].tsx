import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Share, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { FadeInDown, FadeInLeft, FadeOutDown, FadeOutUp } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Entrance } from '@/components/entrance';
import { GiftFX, type GiftShow } from '@/components/gift-fx';
import { Icon, type IconName } from '@/components/icon';
import { BonusCoin, LevelBadge } from '@/components/level-badge';
import { LiveMedia, ParticipantVideo, RemoteSound, useInMediaRoom, useLocalControls } from '@/components/live-media';
import { ViewersSheet } from '@/components/live-viewers';
import { PersonCard } from '@/components/person-card';
import { DICE_ROW, GAME_STRIP, LiveGameStage, useLiveGame } from '@/components/live-game';
import { PkStage, usePk } from '@/components/pk';
import { AvatarStack, Button, Coin, CoinBalance, Media, PersonAvatar, Star, StarCount, Txt, GOLD, PremiumBadge } from '@/components/ui';
import { api, ApiError, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { playSound } from '@/lib/sound';
import { report } from '@/lib/report';
import { askPremium } from '@/lib/premium';
import { joinLive, useSocketEvent } from '@/lib/realtime';
import { useSession } from '@/lib/session';
import { AlwaysDark, makeStyles, useColors } from '@/lib/theme';
import { BIG_GIFTS, clipOf, compact, giftEmoji, GIFTS, liveTitle, type Gift, type Gifter, type Live, type LiveDetail, type LiveMessage, type MediaGrant, type Person } from '@/lib/types';
import { radius } from '@/theme';
import { setViewing } from '@/lib/push';
import { liveScreen, miniLive } from '@/lib/mini-live';
import { goodMoment } from '@/lib/store-review';
import { usePictureInPicture } from '@/lib/pip';

const FILL = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;
/** Pills and buttons: see-through over a full-screen video, near the surface colour on the dark background. */
const GLASS = 'rgba(28,28,32,0.6)';

/**
 * Somewhere else in the app (a profile, the wallet): the live closes and keeps playing in the
 * floating window over the new screen. (A screen pushed inside this full-screen modal would
 * cover the floating window, so close it first.)
 */
function leaveLiveTo(href: Parameters<typeof router.push>[0]) {
  // Opened from a link (a notification), there's nothing behind the live to go back to.
  if (!router.canGoBack()) return router.replace(href);
  router.back();
  router.push(href);
}


type GiftEvent = { liveId: string; from: Person | null; to: { id: string; name: string }; gift: Gift; count: number; coins: number; liveStars: number };

/** Sits on video and photos, so it stays dark in light mode too. */
export default function LiveRoomScreen() {
  return (
    <AlwaysDark>
      <LiveRoomScreenBody />
    </AlwaysDark>
  );
}

function LiveRoomScreenBody() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  // Pushes for this live don't show a banner while it's open.
  useEffect(() => {
    setViewing({ live: id });
    return () => setViewing(null);
  }, [id]);
  const { me, requireAuth } = useSession();
  const detail = useQuery({ queryKey: ['live', id], queryFn: () => api<LiveDetail>(`/lives/${id}`) });
  const d = detail.data;
  const [chat, setChat] = useState<LiveMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [following, setFollowing] = useState(false);
  const [giftsOpen, setGiftsOpen] = useState(false);
  // Viewer choices from More, kept while the app is open: a clear screen, gift effects, the live's sound.
  const [clean, setClean] = useState(false);
  const [effects, setEffects] = useState(viewerPrefs.effects);
  const [muted, setMuted] = useState(viewerPrefs.muted);
  const [rankOpen, setRankOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [viewers, setViewers] = useState<number | null>(null);
  const [stage, setStage] = useState<Person[]>([]);
  const [myStage, setMyStage] = useState<LiveDetail['myStage']>(null);
  /** The host asks everyone up (a setting), and whether we're showing that ask: 'open' for that, 'invite' for a personal invitation. */
  const [inviteAll, setInviteAll] = useState(false);
  const [stageAsk, setStageAsk] = useState<'open' | 'invite' | null>(null);
  const [ended, setEnded] = useState(false);
  const [grant, setGrant] = useState<MediaGrant | null>(null);
  const [banners, setBanners] = useState<(GiftEvent & { key: string })[]>([]);
  // Big gifts play one at a time, full screen, in the order they arrive.
  const [shows, setShows] = useState<GiftShow[]>([]);
  const [loaded, setLoaded] = useState<LiveDetail | null>(null);
  // In a PK the gift sheet opens on whichever host was tapped.
  const [giftTo, setGiftTo] = useState<string | undefined>(undefined);
  // Someone tapped in the chat or on a seat: their card.
  const [card, setCard] = useState<Person | null>(null);
  const { battle, mine } = usePk(id);
  const pkOn = !!battle && (battle.status === 'active' || battle.status === 'punishment');
  // Ludo or Whot on the stage: the board leads, with the players' cameras above it.
  const liveGame = useLiveGame(id, d?.game);
  const gameOn = !!liveGame.game && !pkOn;
  const insets = useSafeAreaInsets();
  // Android: the app shrinks into a small window when it's left during a live; show just the video then.
  // Leaving keeps the live going in the floating window, unless it was closed (×) or ended.
  const closing = useRef(false);
  const close = useCallback(() => {
    closing.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);
  const lastLive = useRef<Live | null>(null);
  useEffect(() => {
    if (d) lastLive.current = d.live;
  }, [d]);
  useEffect(() => {
    if (ended) closing.current = true;
  }, [ended]);
  useEffect(() => {
    miniLive.close();
    liveScreen.opened(id);
    const openedAt = Date.now();
    return () => {
      liveScreen.closed(id);
      // A live watched for three minutes or more is a good moment to ask for a rating.
      if (Date.now() - openedAt >= 180_000) void goodMoment();
      const drop = liveScreen.takeDrop();
      if (!closing.current && !drop && lastLive.current) miniLive.show(lastLive.current);
    };
  }, [id]);
  // Picture in picture only while the live is the screen on top: with sign-up or a photo picker
  // over it, leaving the app mustn't shrink it, and closing the small window mustn't go back
  // from whatever screen is open (that threw people out of profile setup).
  const onTop = useIsFocused();
  const pip = usePictureInPicture(onTop, () => {
    if (onTop) close();
  });
  const win = useWindowDimensions();
  const opponent = pkOn && battle ? battle[mine === 'a' ? 'b' : 'a'] : null;
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Each fresh load of the room resets local state; the socket keeps it current after.
  if (d && d !== loaded) {
    setLoaded(d);
    setChat(d.messages);
    setStars(d.live.starCount);
    setStage(d.stage.on);
    setMyStage(d.myStage);
    setInviteAll(!!d.live.inviteToStage);
    setFollowing(d.live.following);
    setEnded(d.live.status === 'ended');
  }

  useEffect(() => joinLive(id), [id]);

  // A media token: watch, or publish when on stage. Seeded lives have none.
  const getGrant = useCallback(async () => {
    try {
      const res = await api<{ media?: MediaGrant; demo?: boolean }>(`/lives/${id}/token`, { method: 'POST' });
      setGrant(res.media ?? null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 410) setEnded(true);
    }
  }, [id]);
  // Ask again when going on or off stage, which changes what the token allows.
  useEffect(() => {
    const t = setTimeout(() => void getGrant(), 0);
    return () => clearTimeout(t);
  }, [getGrant, myStage]);

  const addMessage = (m: LiveMessage) => {
    setChat((c) => (c.some((x) => x.id === m.id) ? c : [...c.slice(-60), m]));
  };

  useSocketEvent<LiveMessage & { liveId: string }>('live:message', (m) => m.liveId === id && addMessage(m));
  useSocketEvent<GiftEvent>('live:gift', (g) => {
    if (g.liveId !== id) return;
    setStars(g.liveStars);
    const key = `${Date.now()}-${Math.random()}`;
    addMessage({ id: key, kind: 'gift', text: `sent ${g.count > 1 ? `${g.count} ` : 'a '}${g.gift.name}${g.count > 1 ? 's' : ''}`, user: g.from });
    // Big gifts get the full-screen show instead of the small bubble.
    if (!viewerPrefs.effects) return void qc.invalidateQueries({ queryKey: ['live', id] });
    if (!BIG_GIFTS.has(g.gift.id)) {
      setBanners((b) => [...b.slice(-2), { ...g, key }]);
      setTimeout(() => setBanners((b) => b.filter((x) => x.key !== key)), 3800);
    }
    if (BIG_GIFTS.has(g.gift.id)) setShows((q) => [...q, { key, gift: g.gift, from: g.from, count: g.count }].slice(0, 12));
    void qc.invalidateQueries({ queryKey: ['live', id] });
  });
  useSocketEvent<{ liveId: string; viewers: number }>('live:viewers', (v) => v.liveId === id && setViewers(v.viewers));
  useSocketEvent<{ liveId: string; on: Person[] }>('live:stage', (s) => {
    if (s.liveId !== id) return;
    setStage(s.on);
    if (me && myStage === 'on' && !s.on.some((p) => p.id === me.id)) setMyStage(null);
  });
  useSocketEvent<{ liveId: string }>('live:ended', (e) => e.liveId === id && setEnded(true));
  useSocketEvent<{ liveId: string }>('stage:accepted', (e) => {
    if (e.liveId !== id) return;
    haptics.success();
    if (!viewerPrefs.muted) playSound('live-onstage', 0.7);
    setMyStage('on');
  });
  useSocketEvent<{ liveId: string; host: string }>('stage:invited', (e) => {
    if (e.liveId !== id) return;
    haptics.tap();
    if (!viewerPrefs.muted) playSound('live-request', 0.6);
    setMyStage('invited');
    setStageAsk('invite');
  });
  useSocketEvent<{ liveId: string; inviteToStage: boolean }>('live:settings', (e) => e.liveId === id && setInviteAll(e.inviteToStage));

  // When the host asks everyone up, people who come in (and are signed in) get asked once, after a moment.
  const askable = !!d && !d.isHost && !d.live.demo && !!me && inviteAll && d.live.kind === 'group' && myStage === null && !ended && !pkOn && !stageAsked.has(id);
  useEffect(() => {
    if (!askable) return;
    const t = setTimeout(() => {
      stageAsked.add(id);
      setStageAsk('open');
    }, 2500);
    return () => clearTimeout(t);
  }, [askable, id]);
  useSocketEvent<{ liveId: string }>('stage:removed', (e) => e.liveId === id && setMyStage(null));

  // As on Bigo: after watching a group live for a while, with a seat free, you're nudged to
  // join the stage (once per live). Hosts asking everyone up already get the full ask instead.
  const seatFree = stage.filter((p) => p.id !== d?.live.host.id).length < 5;
  const nudgeable = !!d && !d.isHost && !d.live.demo && d.live.kind === 'group' && !inviteAll && myStage === null && seatFree && !ended && !pkOn && !stageAsked.has(id);
  const [nudge, setNudge] = useState(false);
  useEffect(() => {
    if (!nudgeable) return;
    const t = setTimeout(() => {
      stageAsked.add(id);
      setNudge(true);
    }, 40_000);
    return () => clearTimeout(t);
  }, [nudgeable, id]);
  const [viewersOpen, setViewersOpen] = useState(false);

  const send = async () => {
    const text = draft.trim();
    if (!text || !requireAuth('chat in lives')) return;
    haptics.tap();
    setDraft('');
    try {
      addMessage(await api<LiveMessage>(`/lives/${id}/messages`, { method: 'POST', body: { text } }));
    } catch (e) {
      Alert.alert('Chat', errorMessage(e));
    }
  };

  const toggleFollow = async () => {
    if (!d || !requireAuth('follow people')) return;
    const next = !following;
    setFollowing(next);
    haptics.select();
    try {
      await api(`/users/${d.live.host.id}/follow`, { method: next ? 'POST' : 'DELETE' });
    } catch {
      setFollowing(!next);
    }
  };

  async function askStage() {
    if (!requireAuth('join the stage')) return;
    if (myStage === 'on') {
      await api(`/lives/${id}/stage/me`, { method: 'DELETE' }).catch(() => {});
      setMyStage(null);
      return;
    }
    try {
      haptics.press();
      const res = await api<{ status: 'requested' | 'on' }>(`/lives/${id}/stage/request`, { method: 'POST' });
      if (res.status === 'on' && !viewerPrefs.muted) playSound('live-onstage', 0.7);
      setMyStage(res.status);
    } catch (e) {
      Alert.alert('Stage', errorMessage(e));
    }
  }

  const sendGift = async (gift: Gift, count: number, to: string) => {
    // The PK opponent's gifts go to their own live, where they count for their side.
    const toOpponent = opponent && to === opponent.live.host.id ? opponent : null;
    try {
      if (toOpponent) await api(`/lives/${toOpponent.live.id}/gifts`, { method: 'POST', body: { giftId: gift.id, count } });
      else await api(`/lives/${id}/gifts`, { method: 'POST', body: { giftId: gift.id, count, to } });
      haptics.success();
      setGiftsOpen(false);
      if (toOpponent) {
        const key = `${Date.now()}-${Math.random()}`;
        addMessage({ id: key, kind: 'system', text: `You sent ${count > 1 ? `${count} ` : 'a '}${gift.name}${count > 1 ? 's' : ''} to ${toOpponent.live.host.name}`, user: null });
        if (BIG_GIFTS.has(gift.id)) setShows((q) => [...q, { key, gift, from: null, count }].slice(0, 12));
      }
    } catch (e) {
      haptics.error();
      if (e instanceof ApiError && e.code === 'not_enough_coins') {
        Alert.alert('Not enough coins', 'Top up your coins to send this gift.', [
          { text: 'Later', style: 'cancel' },
          { text: 'Top up', onPress: () => (setGiftsOpen(false), leaveLiveTo('/wallet')) },
        ]);
      } else Alert.alert('Gift', errorMessage(e));
    }
  };

  if (!d) {
    return (
      <SafeAreaView style={[styles.screen, { alignItems: 'center', justifyContent: 'center', gap: 12 }]}>
        {detail.isError ? (
          <>
            <Txt color={colors.muted}>Couldn’t open this live.</Txt>
            <Button label="Go back" variant="ghost" onPress={() => router.back()} />
          </>
        ) : (
          <ActivityIndicator color={colors.muted} />
        )}
      </SafeAreaView>
    );
  }

  const live = d.live;
  const isGroup = live.kind === 'group';
  const top = d.topGifters;
  const publish = myStage === 'on';
  // A solo live fills the screen; PK battles, games and group lives keep their split layouts.
  const full = !isGroup && !pkOn && !gameOn;
  // The board gets what's left after the top bar, the player tiles, a few lines of chat and the message bar.
  const boardH = Math.max(240, Math.min(win.width - 24 + DICE_ROW, win.height - insets.top - insets.bottom - 64 - GAME_STRIP - 96 - 64));

  if (pip) {
    return (
      <LiveMedia grant={grant} publish={publish}>
        <View style={[styles.screen, { justifyContent: 'center' }]}>
          {pkOn && battle ? (
            <PkStage battle={battle} mine={mine} height={win.height} own={<HostVideo live={live} style={StyleSheet.absoluteFill} iconSize={32} />} />
          ) : (
            <HostVideo live={live} style={StyleSheet.absoluteFill} iconSize={48} />
          )}
        </View>
      </LiveMedia>
    );
  }

  return (
    <LiveMedia grant={grant} publish={publish}>
      <View style={styles.screen}>
      {full && (
        <View style={StyleSheet.absoluteFill}>
          <HostVideo live={live} style={StyleSheet.absoluteFill} iconSize={72} pip />
          <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']} style={styles.shadeTop} />
          <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.72)']} style={styles.shadeBottom} />
        </View>
      )}
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <View style={styles.top}>
            <View style={styles.hostChip}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${live.host.name}'s profile`}
                onPress={() => leaveLiveTo({ pathname: '/user/[id]', params: { id: live.host.id } })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
                <PersonAvatar person={live.host} size={34} ring="transparent" />
                <View style={{ flexShrink: 1 }}>
                  <Txt size={13} weight="bold" numberOfLines={1}>
                    {live.host.name}
                  </Txt>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                    <Star size={11} />
                    <Txt size={11} weight="semibold" color={colors.muted}>
                      {compact(stars)}
                    </Txt>
                  </View>
                </View>
              </Pressable>
              {!d.isHost && (
                <Button label={following ? 'Following' : 'Follow'} variant={following ? 'ghost' : 'primary'} size="sm" onPress={toggleFollow} style={{ height: 30, paddingHorizontal: 12 }} />
              )}
            </View>
            <View style={styles.viewers}>
              <Pressable accessibilityRole="button" accessibilityLabel="Top gifters" onPress={() => setRankOpen(true)}>
                <AvatarStack people={top.slice(0, 3).map((t) => t.person)} size={26} ring="#050506" />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Viewers" onPress={() => requireAuth('see who’s watching') && setViewersOpen(true)} style={styles.countPill}>
                <Icon name="eye" size={13} strokeWidth={2.2} />
                <Txt size={12} weight="bold">
                  {viewers === null ? live.viewers : compact(viewers)}
                </Txt>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Leave live" onPress={close} hitSlop={8} style={styles.close}>
                <Icon name="x" color={colors.muted} />
              </Pressable>
            </View>
          </View>

          <View style={[styles.meta, (gameOn || clean) && { display: 'none' }]}>
            <MetaPill icon="music" label={live.house ? liveTitle(live) : (live.title ?? live.category)} />
            {top[0] && <MetaPill icon="trophy" label={`Top gifter: ${top[0].person.name}`} onPress={() => setRankOpen(true)} />}
          </View>

          {pkOn && battle ? (
            <PkStage
              battle={battle}
              mine={mine}
              height={300}
              own={<HostVideo live={live} style={StyleSheet.absoluteFill} iconSize={48} pip />}
              onTapSide={(_, host) => {
                if (!requireAuth('send gifts')) return;
                haptics.tap();
                setGiftTo(host.id);
                setGiftsOpen(true);
              }}
            />
          ) : gameOn && liveGame.game ? (
            <LiveGameStage liveId={id} game={liveGame.game} meId={me?.id} isHost={d.isHost} width={win.width - 24} height={boardH} onClose={liveGame.close} />
          ) : isGroup ? (
            <Seats live={live} stage={stage} meId={me?.id} myStage={myStage} onJoin={askStage} stars={stars} onPerson={setCard} />
          ) : null}

          <View style={[{ flex: 1 }, full && { justifyContent: 'flex-end' }]}>
            <ScrollView showsVerticalScrollIndicator={false} ref={scroll} style={[full ? styles.chatOnVideo : { flex: 1 }, clean && { opacity: 0 }]} pointerEvents={clean ? 'none' : 'auto'} contentContainerStyle={styles.chat} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
              {chat.map((m) => (
                <Message key={m.id} m={m} onPerson={setCard} />
              ))}
            </ScrollView>
            <View pointerEvents="none" style={[styles.banners, clean && { display: 'none' }]}>
              {banners.map((b) => (
                <Animated.View key={b.key} entering={FadeInLeft.springify().damping(14)} exiting={FadeOutUp} style={styles.banner}>
                  {b.from && <PersonAvatar person={b.from} size={30} ring="transparent" />}
                  <View style={{ flexShrink: 1 }}>
                    <Txt size={13} weight="bold" color="#fff" numberOfLines={1}>
                      {b.from?.name ?? 'Someone'}
                    </Txt>
                    <Txt size={11} color="rgba(255,255,255,0.85)" numberOfLines={1}>
                      sent {b.gift.name}
                      {b.to.id !== live.host.id ? ` to ${b.to.name}` : ''}
                    </Txt>
                  </View>
                  <Txt size={28}>{giftEmoji[b.gift.id] ?? '🎁'}</Txt>
                  {b.count > 1 && (
                    <Txt size={20} weight="displayHeavy" color="#FFD21F">
                      ×{b.count}
                    </Txt>
                  )}
                </Animated.View>
              ))}
            </View>
          </View>

          {myStage === 'on' && !d.isHost && (
            <StageControls
              onLeave={() =>
                Alert.alert('Leave the stage?', 'You’ll keep watching the live.', [
                  { text: 'Stay', style: 'cancel' },
                  { text: 'Leave', style: 'destructive', onPress: () => void askStage() },
                ])
              }
            />
          )}
          {nudge && myStage === null && !clean && (
            <Animated.View entering={FadeInDown.springify().damping(15)} exiting={FadeOutDown} style={styles.nudge}>
              <PersonAvatar person={live.host} size={30} ring="transparent" />
              <Txt size={13} weight="semibold" style={{ flex: 1 }} numberOfLines={2}>
                Join the stage and chat with {live.host.name}
              </Txt>
              <Button
                size="sm"
                label="Ask to join"
                onPress={() => {
                  setNudge(false);
                  void askStage();
                }}
              />
              <Pressable accessibilityRole="button" accessibilityLabel="Not now" hitSlop={8} onPress={() => setNudge(false)}>
                <Icon name="x" size={16} color={colors.muted} />
              </Pressable>
            </Animated.View>
          )}
          <View style={styles.bar}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onFocus={() => requireAuth('chat in lives')}
              onSubmitEditing={send}
              placeholder="Say something…"
              placeholderTextColor={colors.muted}
              returnKeyType="send"
              style={styles.say}
            />
            {clean && <RoundButton icon="eye" label="Show chat and gifts" active onPress={() => setClean(false)} />}
            {isGroup && !d.isHost && !live.demo && myStage !== 'on' && (
              <RoundButton
                icon="mic"
                label={myStage === 'requested' ? 'Asked to join' : 'Ask to join the stage'}
                active={myStage === 'requested'}
                onPress={askStage}
              />
            )}
            <RoundButton icon="more" label="More" onPress={() => setMoreOpen(true)} />
            <RoundButton
              icon="gift"
              label="Send a gift"
              primary
              onPress={() => {
                if (!requireAuth('send gifts')) return;
                haptics.tap();
                setGiftTo(undefined);
                setGiftsOpen(true);
              }}
            />
          </View>
        </KeyboardAvoidingView>

        <Entrance liveId={id} chime={myStage === 'on'} sound={!muted} onEnter={(u) => addMessage({ id: `enter-${u.id}-${Date.now()}`, kind: 'join', text: '', user: u })} />
        <ViewersSheet liveId={id} open={viewersOpen} onClose={() => setViewersOpen(false)} isHost={false} group={isGroup} total={viewers ?? live.viewers} onProfile={(p) => leaveLiveTo({ pathname: '/user/[id]', params: { id: p.id } })} />
        <PersonCard person={card} onClose={() => setCard(null)} onProfile={(p) => leaveLiveTo({ pathname: '/user/[id]', params: { id: p.id } })} />
        <GiftFX show={effects ? (shows[0] ?? null) : null} onDone={() => setShows((q) => q.slice(1))} />
        <RemoteSound muted={muted} />

        {ended && <EndedOverlay live={live} following={following} onFollow={toggleFollow} isHost={d.isHost} gameId={liveGame.game?.status === 'playing' ? liveGame.game.id : undefined} />}

        <GiftSheet
          open={giftsOpen}
          coins={me?.coins ?? 0}
          bonus={me?.bonusCoins ?? 0}
          host={live.host}
          stage={stage}
          opponent={opponent?.live.host ?? null}
          preset={giftTo}
          onClose={() => setGiftsOpen(false)}
          onSend={sendGift}
        />
        <RankSheet open={rankOpen} onClose={() => setRankOpen(false)} gifters={top} stars={stars} />
        <MoreSheet
          open={moreOpen}
          onClose={() => setMoreOpen(false)}
          live={live}
          requireAuth={requireAuth}
          clean={clean}
          onClean={() => setClean((c) => !c)}
          effects={effects}
          onEffects={() => {
            viewerPrefs.effects = !effects;
            setEffects(!effects);
            if (effects) setShows([]);
          }}
          muted={muted}
          onMute={() => {
            viewerPrefs.muted = !muted;
            setMuted(!muted);
          }}
        />
        <StageAskSheet
          open={!!stageAsk && myStage !== 'on'}
          host={live.host}
          personal={stageAsk === 'invite'}
          onJoin={() => {
            setStageAsk(null);
            void askStage();
          }}
          onClose={() => {
            if (stageAsk === 'invite') void api(`/lives/${id}/stage/me`, { method: 'DELETE' }).catch(() => {});
            if (myStage === 'invited') setMyStage(null);
            setStageAsk(null);
          }}
        />
      </SafeAreaView>
      </View>
    </LiveMedia>
  );
}

function EndedOverlay({ live, following, onFollow, isHost, gameId }: { live: Live; following: boolean; onFollow: () => void; isHost: boolean; gameId?: string }) {
  const styles = useStyles();
  const colors = useColors();
  const qc = useQueryClient();
  // Playing in the live's game: it carries on after the live, in the game screen.
  const playing = gameId && qc.getQueryData<{ me: string | null }>(['match', gameId])?.me === 'joined';
  return (
    <View style={styles.ended}>
      <PersonAvatar person={live.host} size={84} ring={colors.yellow} />
      <Txt size={22} weight="display" style={{ textAlign: 'center' }}>
        This live has ended
      </Txt>
      <Txt color={colors.muted} style={{ textAlign: 'center' }}>
        {following || isHost ? `You'll hear when ${live.host.name} goes live again.` : `Follow ${live.host.name} to hear when they're back.`}
      </Txt>
      {playing && <Button label="Finish the game" onPress={() => router.replace({ pathname: '/match/[id]', params: { id: gameId } })} />}
      {!following && !isHost && <Button label={`Follow ${live.host.name}`} variant={playing ? 'ghost' : 'primary'} onPress={onFollow} />}
      <Button label="Back to lives" variant="ghost" onPress={() => router.back()} />
    </View>
  );
}

function GiftSheet({
  open,
  coins,
  bonus = 0,
  host,
  stage,
  opponent,
  preset,
  onClose,
  onSend,
}: {
  open: boolean;
  coins: number;
  /** Bonus coins from daily rewards: spent first. */
  bonus?: number;
  host: Person;
  stage: Person[];
  /** The other host in a PK battle. */
  opponent?: Person | null;
  /** Who's picked when the sheet opens. */
  preset?: string;
  onClose: () => void;
  onSend: (gift: Gift, count: number, to: string) => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const { me: viewer } = useSession();
  const [chosen, setChosen] = useState<Gift>(GIFTS[2]!);
  const [count, setCount] = useState(1);
  const [to, setTo] = useState(host.id);
  const [busy, setBusy] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setTo(preset ?? host.id);
  }
  const recipients = [host, ...stage.filter((p) => p.id !== host.id), ...(opponent ? [opponent] : [])];
  const total = chosen.coins * count;
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close gifts" />
      <SafeAreaView edges={['bottom']} style={styles.sheet}>
        <View style={styles.sheetHead}>
          <Txt weight="bold" style={{ flex: 1 }}>
            Send a gift
          </Txt>
          {bonus > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 10 }} accessibilityLabel={`${bonus} bonus coins`}>
              <BonusCoin size={18} />
              <Txt size={13} weight="semibold">
                {bonus.toLocaleString()}
              </Txt>
            </View>
          )}
          <CoinBalance amount={coins.toLocaleString()} />
        </View>
        {recipients.length > 1 && (
          <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {recipients.map((p) => (
              <Pressable key={p.id} onPress={() => (haptics.select(), setTo(p.id))} style={[styles.recipient, to === p.id && { borderColor: colors.yellow }]}>
                <PersonAvatar person={p} size={24} ring="transparent" />
                <Txt size={12} weight="semibold">
                  {p.id === host.id ? `${p.name} · Host` : p.id === opponent?.id ? `${p.name} · PK` : p.name}
                </Txt>
              </Pressable>
            ))}
          </ScrollView>
        )}
        <ScrollView style={{ maxHeight: 290 }} contentContainerStyle={styles.giftGrid} showsVerticalScrollIndicator={false}>
          {GIFTS.map((g) => {
            const on = g.id === chosen.id;
            return (
              <Pressable
                key={g.id}
                accessibilityRole="button"
                accessibilityLabel={`${g.name}, ${g.coins} coins`}
                onPress={() => {
                  if (g.premium && !viewer?.premium) return askPremium(`The ${g.name}`);
                  haptics.select();
                  setChosen(g);
                }}
                style={[styles.gift, on && { backgroundColor: colors.surface2, borderColor: colors.yellow }]}>
                <Txt size={30}>{giftEmoji[g.id]}</Txt>
                <Txt size={12} weight="semibold" numberOfLines={1}>
                  {g.name}
                </Txt>
                {g.premium && (
                  <View style={styles.premiumGift}>
                    <PremiumBadge size={12} />
                  </View>
                )}
                {BIG_GIFTS.has(g.id) && (
                  <View style={styles.fxBadge} accessibilityLabel="Plays an animation with sound">
                    <Txt size={10}>✨</Txt>
                  </View>
                )}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Coin size={13} />
                  <Txt size={12} color={colors.muted}>
                    {g.coins}
                  </Txt>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {[1, 5, 10, 99].map((n) => (
            <Pressable key={n} onPress={() => (haptics.select(), setCount(n))} style={[styles.countChip, count === n && { backgroundColor: colors.text }]}>
              <Txt size={13} weight="bold" color={count === n ? colors.bg : colors.text}>
                ×{n}
              </Txt>
            </Pressable>
          ))}
          <View style={{ flex: 1 }} />
          <Button
            label={busy ? 'Sending…' : `Send · ${total.toLocaleString()}`}
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              await onSend(chosen, count, to);
              setBusy(false);
            }}
          />
        </View>
        <Txt size={11} color={colors.muted} style={{ textAlign: 'center' }}>
          They earn Gold for every coin you send.
        </Txt>
        <Button label="Top up coins" variant="ghost" block onPress={() => (onClose(), leaveLiveTo('/wallet'))} />
      </SafeAreaView>
    </Modal>
  );
}

/** Lives where this person has already been asked on stage, so leaving and coming back doesn't ask again. */
const stageAsked = new Set<string>();

/** The host wants you on stage: join (camera and mic go live) or not now. */
function StageAskSheet({ open, host, personal, onJoin, onClose }: { open: boolean; host: Person; personal: boolean; onJoin: () => void; onClose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <SafeAreaView edges={['bottom']} style={[styles.sheet, { alignItems: 'center', gap: 10 }]}>
        <PersonAvatar person={host} size={64} ring="transparent" />
        <Txt size={20} weight="display" style={{ textAlign: 'center' }}>
          {personal ? `${host.name} invited you on stage` : `${host.name} wants you on stage`}
        </Txt>
        <Txt color={colors.muted} style={{ textAlign: 'center', maxWidth: 300 }}>
          Your camera and mic go live when you join. You can leave the stage any time.
        </Txt>
        <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 6 }}>
          <Button label="Join the stage" icon="mic" size="lg" block haptic="success" onPress={onJoin} />
          <Button label="Not now" variant="ghost" size="lg" block onPress={onClose} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function RankSheet({ open, onClose, gifters, stars }: { open: boolean; onClose: () => void; gifters: Gifter[]; stars: number }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <SafeAreaView edges={['bottom']} style={styles.sheet}>
        <View style={styles.sheetHead}>
          <Txt weight="bold" style={{ flex: 1 }}>
            Top gifters in this live
          </Txt>
          <StarCount amount={compact(stars)} />
        </View>
        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 360 }}>
          {gifters.length === 0 && <Txt color={colors.muted}>No gifts yet. Be the first.</Txt>}
          {gifters.map((g, i) => (
            <Pressable key={g.person.id} onPress={() => (onClose(), leaveLiveTo({ pathname: '/user/[id]', params: { id: g.person.id } }))} style={styles.rankRow}>
              <Txt size={15} weight="displayHeavy" color={i < 3 ? colors.yellow : colors.muted} style={{ width: 22 }}>
                {i + 1}
              </Txt>
              <PersonAvatar person={g.person} size={36} ring="transparent" />
              <Txt weight="semibold" style={{ flex: 1 }}>
                {g.person.name}
              </Txt>
              <Coin size={14} />
              <Txt weight="bold">{g.coins.toLocaleString()}</Txt>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

type MoreProps = {
  open: boolean;
  onClose: () => void;
  live: Live;
  requireAuth: (r?: string) => boolean;
  clean: boolean;
  onClean: () => void;
  effects: boolean;
  onEffects: () => void;
  muted: boolean;
  onMute: () => void;
};

function MoreSheet({ open, onClose, live, requireAuth, clean, onClean, effects, onEffects, muted, onMute }: MoreProps) {
  const styles = useStyles();
  const reportLive = () => {
    onClose();
    if (!requireAuth('report a live')) return;
    report('live', live.id, 'Report this live');
  };
  const pick = (fn: () => void) => () => {
    haptics.select();
    fn();
    onClose();
  };
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <SafeAreaView edges={['bottom']} style={styles.sheet}>
        <View style={styles.moreGrid}>
          <MoreTool
            icon="share"
            label="Share"
            onPress={pick(() => void Share.share({ message: `${live.host.name} is live on YapLive: ${live.title ?? ''}`.trim() }))}
          />
          <MoreTool icon={clean ? 'eye' : 'eyeOff'} label={clean ? 'Show chat' : 'Clear screen'} on={clean} onPress={pick(onClean)} />
          <MoreTool icon="sparkle" label={effects ? 'Gift effects on' : 'Gift effects off'} on={!effects} onPress={pick(onEffects)} />
          <MoreTool icon={muted ? 'volume-off' : 'volume'} label={muted ? 'Sound off' : 'Sound on'} on={muted} onPress={pick(onMute)} />
          <MoreTool icon="flag" label="Report" onPress={reportLive} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function MoreTool({ icon, label, on, onPress }: { icon: IconName; label: string; on?: boolean; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.moreTool}>
      <View style={[styles.moreIcon, on && { backgroundColor: colors.yellow }]}>
        <Icon name={icon} color={on ? colors.onYellow : colors.text} />
      </View>
      <Txt size={11} weight="semibold" numberOfLines={2} style={{ textAlign: 'center' }}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** A guest's own controls while on stage: mic, camera, flip, leave. Mic and camera wait for the media room. */
function StageControls({ onLeave }: { onLeave: () => void }) {
  if (!useInMediaRoom()) {
    return (
      <View style={stageRow}>
        <MoreTool icon="logout" label="Leave stage" onPress={onLeave} />
      </View>
    );
  }
  return <StageMediaControls onLeave={onLeave} />;
}

function StageMediaControls({ onLeave }: { onLeave: () => void }) {
  const c = useLocalControls();
  return (
    <View style={stageRow}>
      <MoreTool icon={c.micOn ? 'mic' : 'mic-off'} label={c.micOn ? 'Mute' : 'Unmute'} on={!c.micOn} onPress={() => (haptics.select(), c.toggleMic())} />
      <MoreTool icon="video" label={c.camOn ? 'Camera on' : 'Camera off'} on={!c.camOn} onPress={() => (haptics.select(), c.toggleCamera())} />
      {c.camOn && <MoreTool icon="flip" label="Flip" onPress={() => (haptics.select(), void c.flip())} />}
      <MoreTool icon="logout" label="Leave stage" onPress={onLeave} />
    </View>
  );
}

const stageRow = { flexDirection: 'row', justifyContent: 'center', gap: 18, paddingTop: 8 } as const;

/** What a viewer chose in More, kept for the rest of the session. */
const viewerPrefs = { effects: true, muted: false };

function MetaPill({ icon, label, onPress }: { icon: IconName; label: string; onPress?: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={[styles.countPill, { height: 26, flexShrink: 1 }]}>
      <Icon name={icon} size={13} strokeWidth={2.2} />
      <Txt size={12} weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

function RoundButton({ icon, label, primary, active, onPress }: { icon: IconName; label: string; primary?: boolean; active?: boolean; onPress?: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.round, primary && { backgroundColor: colors.yellow }, active && { borderWidth: 2, borderColor: colors.yellow }, pressed && { opacity: 0.8 }]}>
      <Icon name={icon} color={primary ? colors.onYellow : colors.text} />
    </Pressable>
  );
}

const SEAT_H = 118;

/** The host's face: their camera, or the sample clip/photo. */
function HostVideo({ live, style, iconSize, pip, children }: { live: Live; style: object; iconSize: number; pip?: boolean; children?: React.ReactNode }) {
  const fallback = <Media source={live.video ? undefined : (live.host.photo ?? live.image)} clip={clipOf(live.video, live.poster)} pip={pip} style={StyleSheet.absoluteFill} iconSize={iconSize} />;
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: '#111' }, style]}>
      <ParticipantVideo identity={live.host.id} fallback={fallback} pip={pip} />
      {children}
    </View>
  );
}

function GuestVideo({ person, style, mirror, children }: { person: Person; style: object; mirror?: boolean; children: React.ReactNode }) {
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: '#111' }, style]}>
      <ParticipantVideo identity={person.id} mirror={mirror} fallback={<Media source={person.photo ?? person.avatar} style={StyleSheet.absoluteFill} iconSize={32} />} />
      {children}
    </View>
  );
}

function Seats({ live, stage, meId, myStage, onJoin, stars, onPerson }: { live: Live; stage: Person[]; meId?: string; myStage: LiveDetail['myStage']; onJoin: () => void; stars: number; onPerson: (p: Person) => void }) {
  const colors = useColors();
  const styles = useStyles();
  // Host takes a 2×2 block; up to 4 guests fill the rest, then an open seat.
  const seated = stage.filter((p) => p.id !== live.host.id).slice(0, 5);
  const right = seated.slice(0, 2);
  const below = seated.slice(2);
  return (
    <View style={styles.seats}>
      <View style={styles.seatRow}>
        <HostVideo live={live} style={[styles.seat, { flex: 2, height: SEAT_H * 2 + 4 }]} iconSize={56}>
          <SeatTap person={live.host} onPerson={onPerson} />
          <SeatLabel name={`${live.host.name} · Host`} mic />
          <StarTally amount={compact(stars)} />
        </HostVideo>
        <View style={{ flex: 1, gap: 4 }}>
          {right.map((g) => (
            <GuestVideo key={g.id} person={g} mirror={g.id === meId} style={[styles.seat, { height: SEAT_H }]}>
              {g.id !== meId && <SeatTap person={g} onPerson={onPerson} />}
              <SeatLabel name={g.id === meId ? 'You' : g.name} />
            </GuestVideo>
          ))}
        </View>
      </View>
      <View style={styles.seatRow}>
        {below.map((g) => (
          <GuestVideo key={g.id} person={g} mirror={g.id === meId} style={[styles.seat, { flex: 1, height: SEAT_H }]}>
            {g.id !== meId && <SeatTap person={g} onPerson={onPerson} />}
            <SeatLabel name={g.id === meId ? 'You' : g.name} />
          </GuestVideo>
        ))}
        {below.length < 3 && myStage !== 'on' && !live.demo && (
          <Pressable accessibilityRole="button" onPress={onJoin} style={[styles.seat, styles.emptySeat, { height: SEAT_H }]}>
            <View style={styles.plus}>
              <Icon name={myStage === 'requested' ? 'clock' : 'plus'} size={16} />
            </View>
            <Txt size={12} weight="semibold" color={colors.muted}>
              {myStage === 'requested' ? 'Asked to join' : 'Join stage'}
            </Txt>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** Stars the host has earned in this live: the Bigo-style tally on their seat. */
function StarTally({ amount }: { amount: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.seatGifts}>
      <Star size={14} />
      <Txt size={11} weight="semibold" color={colors.white}>
        {amount}
      </Txt>
    </View>
  );
}

/** The whole seat opens the card of whoever sits in it. */
function SeatTap({ person, onPerson }: { person: Person; onPerson: (p: Person) => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${person.name}'s card`} onPress={() => onPerson(person)} style={FILL} />;
}

function SeatLabel({ name, mic }: { name: string; mic?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.seatLabel}>
      {mic && <Icon name="mic" size={13} color={colors.white} strokeWidth={2.2} />}
      <Txt size={12} weight="semibold" color={colors.white} style={styles.shadowText}>
        {name}
      </Txt>
    </View>
  );
}

function Message({ m, onPerson }: { m: LiveMessage; onPerson: (p: Person) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const user = m.user;
  const open = user ? () => onPerson(user) : undefined;
  if (m.kind === 'system' || m.kind === 'join') {
    const gold = m.kind === 'join' && user?.premium;
    return (
      <Pressable disabled={!open} onPress={open} accessibilityRole={open ? 'button' : undefined} style={{ alignSelf: 'flex-start' }}>
        <Txt size={12} weight={gold ? 'bold' : undefined} color={gold ? GOLD : colors.muted} style={{ paddingHorizontal: 2 }}>
          {m.kind === 'join' ? `${gold ? '👑 ' : ''}${user?.name ?? 'Someone'} ${gold ? 'has entered' : 'joined'}` : m.text}
        </Txt>
      </Pressable>
    );
  }
  const gift = m.kind === 'gift';
  const premium = !!user?.premium;
  return (
    <Pressable disabled={!open} onPress={open} accessibilityRole={open ? 'button' : undefined} style={[styles.msg, gift && { backgroundColor: 'rgba(255,159,28,0.2)' }]}>
      {user && <PersonAvatar person={user} size={20} ring="transparent" />}
      {!!user?.level && <LevelBadge level={user.level} />}
      <Txt size={13} style={{ lineHeight: 18, flexShrink: 1 }}>
        <Txt size={13} weight={premium ? 'bold' : 'semibold'} color={gift ? '#FFB54D' : premium ? GOLD : colors.muted}>
          {premium ? '👑 ' : ''}
          {user?.name ?? 'Someone'}
          {'  '}
        </Txt>
        {m.text}
      </Txt>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: '#050506' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 10 },
  hostChip: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 4, borderRadius: radius.pill, backgroundColor: GLASS, flexShrink: 1 },
  viewers: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6 },
  countPill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: GLASS },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', gap: 6, paddingHorizontal: 12, paddingBottom: 10 },
  seats: { paddingHorizontal: 4, gap: 4 },
  seatRow: { flexDirection: 'row', gap: 4 },
  seat: { flex: 1, borderRadius: 10 },
  seatLabel: { position: 'absolute', left: 8, bottom: 7, flexDirection: 'row', alignItems: 'center', gap: 4 },
  shadowText: { textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  seatGifts: { position: 'absolute', top: 6, right: 6, flexDirection: 'row', alignItems: 'center', gap: 5, height: 22, paddingHorizontal: 6, borderRadius: 6, backgroundColor: colors.overlay },
  emptySeat: { alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.surface, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line },
  plus: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  chat: { flexGrow: 1, justifyContent: 'flex-end', gap: 6, paddingHorizontal: 12, paddingTop: 12 },
  msg: { alignSelf: 'flex-start', maxWidth: '88%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4, paddingRight: 10, paddingVertical: 4, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)' },
  banners: { position: 'absolute', left: 8, top: 8, gap: 6 },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, marginTop: 6, padding: 8, paddingLeft: 6, borderRadius: radius.md, backgroundColor: 'rgba(13,13,15,0.88)' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4, paddingRight: 12, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,159,28,0.92)', maxWidth: 300 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 8 },
  say: { outlineWidth: 0, flex: 1, minWidth: 0, height: 44, borderRadius: radius.pill, backgroundColor: GLASS, color: colors.text, paddingHorizontal: 16, fontSize: 14 },
  moreGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16, paddingVertical: 8 },
  moreTool: { width: 64, alignItems: 'center', gap: 6 },
  moreIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: GLASS, alignItems: 'center', justifyContent: 'center' },
  shadeTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 200 },
  shadeBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 380 },
  chatOnVideo: { flexGrow: 0, maxHeight: 260 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, gap: 14 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  recipient: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingLeft: 4, paddingRight: 12, borderRadius: 18, borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.surface },
  giftGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  gift: { width: '25%', alignItems: 'center', gap: 3, paddingVertical: 8, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent' },
  fxBadge: { position: 'absolute', top: 4, right: 6, paddingHorizontal: 4, borderRadius: radius.pill, backgroundColor: 'rgba(255,201,60,0.18)' },
  premiumGift: { position: 'absolute', top: 6, left: 6 },
  countChip: { height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  ended: { ...FILL, backgroundColor: 'rgba(5,5,6,0.94)', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32 },
}));
