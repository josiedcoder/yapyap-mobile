import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button, Coin, Empty, IconButton, ListRow, Media, PersonAvatar, PremiumBadge, Sheet, Txt, VerifiedTick } from '@/components/ui';
import { ChatSkeleton } from '@/components/skeleton';
import { api, ApiError, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { pickAndUpload } from '@/lib/pick';
import { getSocket, useSocketEvent } from '@/lib/realtime';
import { report } from '@/lib/report';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import { BIG_GIFTS, giftEmoji, GIFTS, seenText, type DM, type Gift, type Person } from '@/lib/types';
import { GiftFX, type GiftShow } from '@/components/gift-fx';
import { GiftPop, type GiftPopShow } from '@/components/gift-pop';
import { GiftSticker } from '@/components/gift-sticker';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { gutter, radius } from '@/theme';
import { setViewing } from '@/lib/push';
import { askPremium } from '@/lib/premium';

/** Whether I can start this chat: a few free new chats a month, then coins or Premium. */
type Access = { locked: boolean; premium: boolean; freePerMonth: number; freeLeft: number; price: number; premiumPrice: string };
type Thread = { id: string; person: Person; accepted: boolean; isRequest: boolean; blocked: boolean; access?: Access; messages: DM[] };

export default function ChatScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { me, refreshMe } = useSession();
  const { id, gift } = useLocalSearchParams<{ id: string; gift?: string }>();
  // Pushes for this chat don't show a banner while it's open.
  useEffect(() => {
    setViewing({ chat: id });
    return () => setViewing(null);
  }, [id]);
  const key = ['chat', id];
  const query = useQuery({ queryKey: key, queryFn: () => api<Thread>(`/conversations/${id}`) });
  const t = query.data;
  const [draft, setDraft] = useState('');
  const [giftsOpen, setGiftsOpen] = useState(gift === '1');
  const [unlocking, setUnlocking] = useState(false);
  const [sending, setSending] = useState(false);
  const [menu, setMenu] = useState(false);
  const [typing, setTyping] = useState(false);
  const [seen, setSeen] = useState(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const patch = (fn: (old: Thread) => Thread) => qc.setQueryData<Thread>(key, (old) => (old ? fn(old) : old));
  // Gifts play when they arrive or go out: big ones full screen, small ones pop up in the middle.
  const [bigShows, setBigShows] = useState<GiftShow[]>([]);
  const [pops, setPops] = useState<GiftPopShow[]>([]);
  const celebrate = (m: DM) => {
    if (!m.gift) return;
    const key = `${m.id}-${Date.now()}`;
    if (BIG_GIFTS.has(m.gift.id)) setBigShows((q) => [...q, { key, gift: { id: m.gift!.id, name: m.gift!.name }, from: m.mine ? null : (t?.person ?? null), count: 1 }].slice(-6));
    else setPops((q) => [...q, { key, giftId: m.gift!.id, name: m.gift!.name, label: m.mine ? `You sent a ${m.gift!.name}` : `${t?.person.name ?? 'They'} sent you a ${m.gift!.name}` }].slice(-6));
  };
  const append = (m: DM) => patch((old) => (old.messages.some((x) => x.id === m.id) ? old : { ...old, messages: [...old.messages, m] }));


  useSocketEvent<{ conversationId: string; message: DM }>('message', (e) => {
    if (e.conversationId !== id) return;
    setTyping(false);
    setSeen(false);
    append(e.message);
    celebrate(e.message);
    void api(`/conversations/${id}/read`, { method: 'POST' }).catch(() => {});
  });
  useSocketEvent<{ from: string; conversationId?: string }>('typing', (e) => {
    if (e.conversationId !== id) return;
    setTyping(true);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTyping(false), 4000);
  });
  useSocketEvent<{ conversationId: string }>('conversation:read', (e) => {
    if (e.conversationId === id) setSeen(true);
  });
  useEffect(() => {
    // Leaving the chat refreshes the inbox's unread counts.
    return () => {
      clearTimeout(typingTimer.current);
      void qc.invalidateQueries({ queryKey: ['conversations'] });
      void qc.invalidateQueries({ queryKey: ['badges'] });
    };
  }, [qc]);

  if (!t) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.top}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} hitSlop={8} style={styles.back}>
            <Icon name="back" />
          </Pressable>
        </View>
        {query.isError ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Empty icon="chat" title="Can’t open this chat" note={errorMessage(query.error)} />
          </View>
        ) : (
          <ChatSkeleton />
        )}
      </SafeAreaView>
    );
  }
  const p = t.person;
  // Sample accounts and YapLive Support take no gifts.
  const noGifts = !!(p.demo || p.support);
  const access = t.access;
  // Out of free chats: unlock with coins or Premium. Gifts still go through.
  const paywall = !!access?.locked && !access.premium && access.freeLeft === 0;

  const post = async (body: { text?: string; image?: string; giftId?: string }) => {
    setSending(true);
    try {
      const m = await api<DM>(`/conversations/${id}/messages`, { method: 'POST', body });
      append(m);
      celebrate(m);
      setSeen(false);
      if (!body.giftId && access?.locked) {
        // That message used a free chat (or Premium); it's open now.
        patch((old) => ({ ...old, access: old.access && { ...old.access, locked: false } }));
        refreshMe();
      }
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.code === 'not_enough_coins') {
        Alert.alert('Not enough coins', 'Top up to send this gift.', [
          { text: 'Not now', style: 'cancel' },
          { text: 'Top up', onPress: () => router.push('/wallet') },
        ]);
      } else if (e instanceof ApiError && e.code === 'chat_limit') {
        // Free chats ran out meanwhile: show the unlock options.
        void query.refetch();
        refreshMe();
      } else {
        Alert.alert('Message not sent', errorMessage(e));
      }
      return false;
    } finally {
      setSending(false);
    }
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    haptics.tap();
    setDraft('');
    if (!(await post({ text }))) setDraft(text);
  };
  const sendPhoto = async () => {
    try {
      const picked = await pickAndUpload('chat');
      if (picked) await post({ image: picked.key });
    } catch (e) {
      Alert.alert('Photo', errorMessage(e));
    }
  };
  const sendGift = async (g: Gift) => {
    if (sending) return;
    if (await post({ giftId: g.id })) {
      haptics.success();
      setGiftsOpen(false);
    }
  };
  const unlock = async () => {
    if (unlocking || !access) return;
    setUnlocking(true);
    try {
      await api(`/conversations/${id}/unlock`, { method: 'POST' });
      haptics.success();
      patch((old) => ({ ...old, access: old.access && { ...old.access, locked: false } }));
      refreshMe();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'not_enough_coins') {
        Alert.alert('Not enough coins', `Unlocking a chat costs ${access.price} coins. Top up, or get Premium for unlimited chats.`, [
          { text: 'Not now', style: 'cancel' },
          { text: 'Top up', onPress: () => router.push('/wallet') },
        ]);
      } else {
        Alert.alert('Unlock chat', errorMessage(e));
      }
    } finally {
      setUnlocking(false);
    }
  };
  const onType = (v: string) => {
    setDraft(v);
    if (v) getSocket().emit('typing', { to: p.id, conversationId: id });
  };
  const accept = async () => {
    try {
      await api(`/conversations/${id}/accept`, { method: 'POST' });
      patch((old) => ({ ...old, accepted: true, isRequest: false }));
      void qc.invalidateQueries({ queryKey: ['conversations'] });
    } catch (e) {
      Alert.alert('Accept', errorMessage(e));
    }
  };
  const remove = () => {
    setMenu(false);
    Alert.alert('Delete this chat?', 'It’s removed for both of you.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/conversations/${id}`, { method: 'DELETE' });
            void qc.invalidateQueries({ queryKey: ['conversations'] });
            router.back();
          } catch (e) {
            Alert.alert('Delete', errorMessage(e));
          }
        },
      },
    ]);
  };
  const block = () => {
    setMenu(false);
    Alert.alert(`Block ${p.name}?`, 'They won’t be able to message you or see your lives.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/users/${p.id}/block`, { method: 'POST' });
            patch((old) => ({ ...old, blocked: true }));
          } catch (e) {
            Alert.alert('Block', errorMessage(e));
          }
        },
      },
    ]);
  };

  const last = t.messages[t.messages.length - 1];

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} hitSlop={8} style={styles.back}>
          <Icon name="back" />
        </Pressable>
        <Pressable accessibilityRole="button" disabled={p.support} onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })} style={styles.who}>
          <PersonAvatar person={p} size={38} ring="transparent" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.nameRow}>
              <Txt weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                {p.name}
              </Txt>
              {p.verified && <VerifiedTick size={13} />}
              {p.premium && <PremiumBadge size={13} />}
            </View>
            <Txt size={12} color={typing || p.online ? colors.success : colors.muted}>
              {p.support ? 'Our team replies here, usually within a day' : typing ? 'typing…' : (seenText(p) ?? `@${p.handle}`)}
            </Txt>
          </View>
        </Pressable>
        {!p.support && <IconButton name="more" label="Chat options" onPress={() => setMenu(true)} />}
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView showsVerticalScrollIndicator={false} ref={scroll} contentContainerStyle={styles.thread} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
          <View style={styles.intro}>
            <PersonAvatar person={p} size={72} ring="transparent" />
            <Txt size={18} weight="display">
              {p.name}
            </Txt>
            {p.support ? (
              <Txt size={12} color={colors.muted} style={{ textAlign: 'center', maxWidth: 270 }}>
                Tell us what’s going on. Our team reads every message and replies right here. We’ll never ask for your password or codes.
              </Txt>
            ) : (
              <>
                <Txt size={12} color={colors.muted}>
                  {[p.job, p.followers && `${p.followers} followers`].filter(Boolean).join(' · ')}
                </Txt>
                <Txt size={12} color={colors.muted} style={{ textAlign: 'center', maxWidth: 260 }}>
                  {t.messages.length ? 'Be kind, and never share passwords or codes.' : `Say hi to ${p.name}. Be kind, and never share passwords or codes.`}
                </Txt>
              </>
            )}
          </View>
          {t.messages.map((m, i) => (
            <View key={m.id}>
              {m.day && (
                <Txt size={11} weight="semibold" color={colors.muted} style={styles.day}>
                  {m.day}
                </Txt>
              )}
              <Bubble m={m} lastInRun={t.messages[i + 1]?.mine !== m.mine} seen={seen && m === last && m.mine} onReplay={celebrate} />
            </View>
          ))}
          {!t.accepted && !t.isRequest && t.messages.some((m) => m.mine) && (
            <Txt size={12} color={colors.muted} style={{ textAlign: 'center', marginTop: 8 }}>
              Request sent. {p.name} sees your messages once they accept.
            </Txt>
          )}
        </ScrollView>

        {t.blocked ? (
          <View style={styles.notice}>
            <Txt color={colors.muted} style={{ textAlign: 'center' }}>
              You can’t message each other.
            </Txt>
          </View>
        ) : t.isRequest ? (
          <View style={styles.notice}>
            <Txt size={13} color={colors.muted} style={{ textAlign: 'center' }}>
              {p.name} wants to chat. Accept to reply.
            </Txt>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Delete" variant="ghost" onPress={remove} style={{ flex: 1 }} />
              <Button label="Accept" variant="light" haptic="success" onPress={accept} style={{ flex: 1 }} />
            </View>
          </View>
        ) : (
          <>
            {paywall ? (
              <View style={styles.gate}>
                <Txt size={13} style={{ lineHeight: 18, textAlign: 'center' }}>
                  You’ve used your {access.freePerMonth} free chats this month. Unlock this one, or go Premium for unlimited chats.
                </Txt>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button label={unlocking ? 'Unlocking…' : `Unlock · ${access.price}`} leading={<Coin size={16} />} variant="light" onPress={() => void unlock()} disabled={unlocking} style={{ flex: 1 }} />
                  <Button label="Get Premium" icon="crown" onPress={() => router.push('/premium')} style={{ flex: 1 }} />
                </View>
                <Txt size={11} color={colors.muted} style={{ textAlign: 'center' }}>
                  {giftsOpen ? 'Gifts can always be sent' : `You have ${((me?.coins ?? 0) + (me?.bonusCoins ?? 0)).toLocaleString()} coins · Gifts can always be sent`}
                </Txt>
              </View>
            ) : (
              access?.locked &&
              !access.premium && (
                <Txt size={12} color={colors.muted} style={{ textAlign: 'center', marginTop: 8, paddingHorizontal: 16 }}>
                  Your first message starts a chat: {access.freeLeft} of {access.freePerMonth} free left this month.
                </Txt>
              )
            )}
            {giftsOpen && !noGifts && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.giftTray} style={{ flexGrow: 0 }}>
                {GIFTS.map((g) => (
                  <Pressable
                    key={g.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${g.name}, ${g.coins} coins${g.premium ? ', Premium' : ''}`}
                    onPress={() => (g.premium && !me?.premium ? askPremium(`The ${g.name}`) : void sendGift(g))}
                    style={styles.giftItem}>
                    {g.premium && (
                      <View style={styles.giftCrown}>
                        <PremiumBadge size={10} />
                      </View>
                    )}
                    <Txt size={24}>{giftEmoji[g.id] ?? '🎁'}</Txt>
                    <View style={styles.nameRow}>
                      <Coin size={12} />
                      <Txt size={12} color={colors.muted}>
                        {g.coins}
                      </Txt>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            {giftsOpen && !noGifts && (
              <Txt size={11} color={colors.muted} style={{ textAlign: 'center', marginTop: 4 }}>
                You have {((me?.coins ?? 0) + (me?.bonusCoins ?? 0)).toLocaleString()} coins
              </Txt>
            )}
            <View style={styles.bar}>
              <Pressable accessibilityRole="button" accessibilityLabel="Send a photo" disabled={paywall} onPress={sendPhoto} style={[styles.round, paywall && { opacity: 0.4 }]}>
                <Icon name="image" color={colors.muted} />
              </Pressable>
              <TextInput
                value={draft}
                onChangeText={onType}
                onSubmitEditing={send}
                editable={!paywall}
                placeholder={paywall ? 'Unlock to message' : 'Message…'}
                placeholderTextColor={colors.muted}
                returnKeyType="send"
                style={styles.input}
              />
              {draft.trim() ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Send" onPress={send} style={[styles.round, { backgroundColor: colors.yellow }]}>
                  {sending ? <ActivityIndicator color={colors.onYellow} /> : <Icon name="send" color={colors.onYellow} size={20} />}
                </Pressable>
              ) : noGifts ? null : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Gifts"
                  onPress={() => {
                    haptics.select();
                    setGiftsOpen(!giftsOpen);
                  }}
                  style={[styles.round, giftsOpen && { backgroundColor: colors.surface2 }]}>
                  <Icon name="gift" color={colors.muted} />
                </Pressable>
              )}
            </View>
          </>
        )}
      </KeyboardAvoidingView>

      <Sheet open={menu} onClose={() => setMenu(false)}>
        <View style={styles.sheetGroup}>
          <ListRow
            icon="user"
            label="View profile"
            onPress={() => {
              setMenu(false);
              router.push({ pathname: '/user/[id]', params: { id: p.id } });
            }}
            right={null}
            last
          />
        </View>
        <View style={styles.sheetGroup}>
          <ListRow
            icon="flag"
            label="Report"
            danger
            onPress={() => {
              setMenu(false);
              report('user', p.id, `Report ${p.name}`);
            }}
            right={null}
          />
          {!t.blocked && <ListRow icon="block" label={`Block ${p.name}`} danger onPress={block} right={null} />}
          <ListRow icon="trash" label="Delete chat" danger onPress={remove} right={null} last />
        </View>
        <Button label="Cancel" variant="ghost" block onPress={() => setMenu(false)} haptic={false} />
      </Sheet>
      <GiftPop show={pops[0] ?? null} onDone={() => setPops((q) => q.slice(1))} />
      <GiftFX show={bigShows[0] ?? null} onDone={() => setBigShows((q) => q.slice(1))} />
    </SafeAreaView>
  );
}

function Bubble({ m, lastInRun, seen, onReplay }: { m: DM; lastInRun: boolean; seen: boolean; onReplay?: (m: DM) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const mine = m.mine;
  if (m.gift) {
    // The gift on its own as a moving sticker, with what it was in a small bubble underneath.
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Play the ${m.gift.name} again`}
        onPress={() => onReplay?.(m)}
        style={[styles.giftWrap, mine ? styles.right : styles.left]}>
        <Animated.View entering={ZoomIn.springify().damping(12)}>
          <GiftSticker id={m.gift.id} size={60} />
        </Animated.View>
        <View style={[styles.giftNote, mine ? { alignSelf: 'flex-end' } : { alignSelf: 'flex-start' }]}>
          <Txt size={13} weight="bold">
            {mine ? `You sent a ${m.gift.name}` : `Sent you a ${m.gift.name}`}
          </Txt>
          <Txt size={11} color={colors.muted}>
            {m.gift.coins === 1 ? '1 coin' : `${m.gift.coins} coins`} · {m.time}
          </Txt>
        </View>
      </Pressable>
    );
  }
  return (
    <View style={[mine ? styles.right : styles.left, { maxWidth: '78%', marginBottom: lastInRun ? 8 : 0 }]}>
      {m.image && <Media source={m.image} style={styles.photo} />}
      {!!m.text && (
        <View
          style={[
            styles.bubble,
            mine ? { backgroundColor: colors.text, borderBottomRightRadius: lastInRun ? 6 : 18 } : { backgroundColor: colors.surface2, borderBottomLeftRadius: lastInRun ? 6 : 18 },
          ]}>
          <Txt size={15} color={mine ? colors.bg : colors.text} style={{ lineHeight: 20 }}>
            {m.text}
          </Txt>
        </View>
      )}
      {lastInRun && (
        <Txt size={11} color={colors.muted} style={{ marginTop: 3, alignSelf: mine ? 'flex-end' : 'flex-start' }}>
          {m.time}
          {seen ? ' · Seen' : ''}
        </Txt>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingTop: 4, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  thread: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: gutter, paddingVertical: 12, gap: 4 },
  intro: { alignItems: 'center', gap: 4, paddingVertical: 24 },
  day: { textAlign: 'center', marginVertical: 10 },
  left: { alignSelf: 'flex-start' },
  right: { alignSelf: 'flex-end' },
  bubble: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18 },
  photo: { width: 200, height: 260, borderRadius: 18, marginBottom: 4 },
  giftWrap: { alignItems: 'center', marginBottom: 8 },
  giftNote: { marginTop: -6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: colors.surface2 },
  gate: { gap: 10, marginHorizontal: 12, marginTop: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface },
  giftTray: { flexDirection: 'row', gap: 6, paddingHorizontal: 12, paddingTop: 8 },
  giftCrown: { position: 'absolute', top: 3, right: 3 },
  giftItem: { width: 58, alignItems: 'center', gap: 2, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.surface },
  notice: { gap: 10, padding: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  input: { outlineWidth: 0, flex: 1, minWidth: 0, height: 44, borderRadius: radius.pill, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 16, fontSize: 15 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  sheetGroup: { borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
}));
