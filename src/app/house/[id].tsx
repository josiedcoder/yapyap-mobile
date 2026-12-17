import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { askAgain, houseWelcome, shortTime } from '@/components/houses-browser';
import { Icon } from '@/components/icon';
import { AvatarStack, Button, Coin, Empty, Field, Header, IconButton, ListRow, LiveBadge, Media, PersonAvatar, PremiumBadge, Sheet, Txt, VerifiedTick } from '@/components/ui';
import { ChatSkeleton, DetailSkeleton } from '@/components/skeleton';
import { api, ApiError, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { pickAndUpload } from '@/lib/pick';
import { joinHouse, useSocketEvent } from '@/lib/realtime';
import { report } from '@/lib/report';
import { useSession } from '@/lib/session';
import type { House, HousePost } from '@/lib/types';
import { gutter, radius } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

type Posts = { posts: HousePost[]; locked: boolean; readUpTo?: string | null };

export default function HouseScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const { requireAuth, me } = useSession();
  const houseQuery = useQuery({ queryKey: ['house', id], queryFn: () => api<House>(`/houses/${id}`) });
  const h = houseQuery.data;
  /** Host only: hidden houses show in lists and search just for members. */
  const setHidden = async (hidden: boolean) => {
    try {
      const updated = await api<House>(`/houses/${id}`, { method: 'PATCH', body: { hidden } });
      qc.setQueryData<House>(['house', id], (old) => (old ? { ...old, hidden: updated.hidden } : old));
      void qc.invalidateQueries({ queryKey: ['houses'] });
      haptics.success();
      Alert.alert(hidden ? 'House hidden' : 'House visible', hidden ? 'Only members see it in Houses and search. Share the link to invite people.' : 'Anyone can find it in Houses and search again.');
    } catch (e) {
      Alert.alert('House', errorMessage(e));
    }
  };
  const member = !!h && (h.joined || h.isHost) && !h.expired;
  const canRead = !!h && (member || h.access === 'free');
  const postsQuery = useQuery({ queryKey: ['house', id, 'posts'], enabled: canRead, queryFn: () => api<Posts>(`/houses/${id}/posts`) });
  const posts = postsQuery.data?.posts ?? [];
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [attach, setAttach] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // Where you'd read up to when you opened it: a "New messages" line goes above the first one after.
  const [readUpTo, setReadUpTo] = useState<string | null | undefined>(undefined);
  if (readUpTo === undefined && postsQuery.data) setReadUpTo(postsQuery.data.readUpTo ?? null);
  const firstNew = readUpTo ? posts.findIndex((p) => p.kind !== 'system' && !!p.at && p.at > readUpTo && p.by?.id !== me?.id) : -1;
  const newCount = firstNew < 0 ? 0 : posts.slice(firstNew).filter((p) => p.kind !== 'system' && p.by?.id !== me?.id).length;
  const dividerY = useRef<number | null>(null);
  const placed = useRef<{ atDivider: boolean; count: number }>({ atDivider: false, count: 0 });
  /** First open: to the "New messages" line if there is one, else the end. After that, to the end when a message comes in. */
  const onContentSize = () => {
    const s = placed.current;
    if (!s.atDivider && dividerY.current !== null && s.count === 0) {
      scroll.current?.scrollTo({ y: Math.max(0, dividerY.current - 12), animated: false });
      s.atDivider = true;
    } else if (!s.atDivider || posts.length !== s.count) {
      scroll.current?.scrollToEnd({ animated: s.count > 0 });
    }
    s.count = posts.length;
  };
  const setMuted = async (muted: boolean) => {
    try {
      await api(`/houses/${id}/mute`, { method: 'POST', body: { muted } });
      qc.setQueryData<House>(['house', id], (old) => (old ? { ...old, muted } : old));
      void qc.invalidateQueries({ queryKey: ['houses'] });
      void qc.invalidateQueries({ queryKey: ['badges'] });
      haptics.success();
    } catch (e) {
      Alert.alert('House', errorMessage(e));
    }
  };

  // Live posts and votes from other members.
  useEffect(() => (h?.uuid ? joinHouse(h.uuid) : undefined), [h?.uuid]);
  const setPosts = (fn: (old: HousePost[]) => HousePost[]) =>
    qc.setQueryData<Posts>(['house', id, 'posts'], (old) => (old ? { ...old, posts: fn(old.posts) } : old));
  useSocketEvent<{ houseId: string; post: HousePost }>('house:post', (e) => {
    if (e.houseId !== h?.id) return;
    setPosts((old) => (old.some((p) => p.id === e.post.id) ? old : [...old, e.post]));
    // You're looking at it, so it's read: no unread count and no push for it.
    if (member) void api(`/houses/${e.houseId}/read`, { method: 'POST' }).catch(() => {});
  });
  useSocketEvent<{ houseId: string; postId: string; options: { label: string; votes: number }[] }>('house:poll', (e) => {
    if (e.houseId !== h?.id) return;
    setPosts((old) => old.map((p) => (p.id === e.postId && p.kind === 'poll' ? { ...p, options: e.options } : p)));
  });
  useEffect(
    () => () => {
      void qc.invalidateQueries({ queryKey: ['houses'] });
      void qc.invalidateQueries({ queryKey: ['badges'] });
    },
    [qc],
  );

  if (!h) {
    return (
      <SafeAreaView style={styles.screen}>
        <Header />
        {houseQuery.isError ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Empty icon="house" title="Can’t open this house" note={errorMessage(houseQuery.error)} />
          </View>
        ) : (
          <DetailSkeleton cover={180} />
        )}
      </SafeAreaView>
    );
  }

  const refresh = () => {
    void houseQuery.refetch();
    void postsQuery.refetch();
    void qc.invalidateQueries({ queryKey: ['houses'] });
  };
  const post = async (body: Record<string, unknown>) => {
    if (!requireAuth('post in houses')) return false;
    setBusy(true);
    try {
      const p = await api<HousePost>(`/houses/${h.id}/posts`, { method: 'POST', body });
      setPosts((old) => (old.some((x) => x.id === p.id) ? old : [...old, p]));
      return true;
    } catch (e) {
      Alert.alert('House', errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const send = async () => {
    const text = draft.trim();
    if (!text || busy) return;
    haptics.tap();
    setDraft('');
    if (!(await post({ kind: 'text', text }))) setDraft(text);
  };
  const sendPhoto = async () => {
    setAttach(false);
    try {
      const f = await pickAndUpload('house');
      if (f) await post({ kind: 'photo', image: f.key, text: draft.trim() || null });
      setDraft('');
    } catch (e) {
      Alert.alert('Photo', errorMessage(e));
    }
  };
  const vote = async (postId: string, option: number) => {
    if (!requireAuth('vote')) return;
    haptics.select();
    try {
      const v = await api<HousePost>(`/houses/${h.id}/posts/${postId}/vote`, { method: 'POST', body: { option } });
      setPosts((old) => old.map((p) => (p.id === postId ? v : p)));
    } catch (e) {
      Alert.alert('Poll', errorMessage(e));
    }
  };
  const join = async () => {
    if (!requireAuth(`join ${h.name}`)) return;
    setBusy(true);
    try {
      const r = await api<{ status: 'member' | 'requested' }>(`/houses/${h.id}/join`, { method: 'POST' });
      haptics.success();
      if (r.status === 'requested') Alert.alert('Request sent', `${h.host.name} will let you in soon.`);
      refresh();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'not_enough_coins') {
        Alert.alert('Not enough coins', `Membership is ${h.coins} coins a month.`, [
          { text: 'Not now', style: 'cancel' },
          { text: 'Top up', onPress: () => router.push('/wallet') },
        ]);
      } else Alert.alert('Join', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const leave = () => {
    setMenu(false);
    Alert.alert(`Leave ${h.name}?`, h.access === 'paid' ? 'Your membership ends now and coins aren’t refunded.' : undefined, [
      { text: 'Stay', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/houses/${h.id}/join`, { method: 'DELETE' });
            refresh();
          } catch (e) {
            Alert.alert('Leave', errorMessage(e));
          }
        },
      },
    ]);
  };
  const decide = async (userId: string, decision: 'accept' | 'decline') => {
    try {
      await api(`/houses/${h.id}/requests/${userId}/${decision}`, { method: 'POST' });
      void houseQuery.refetch();
    } catch (e) {
      Alert.alert('Requests', errorMessage(e));
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} hitSlop={8} style={styles.back}>
          <Icon name="back" />
        </Pressable>
        <Media source={h.cover} style={styles.headThumb} iconSize={16} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt weight="bold" numberOfLines={1}>
            {h.name}
          </Txt>
          <Txt size={12} color={colors.muted}>
            {h.members} {h.memberCount === 1 ? 'member' : 'members'}{h.online ? ` · ${h.online} online` : ''}
          </Txt>
        </View>
        {h.isHost && <IconButton name="video" label="Start a house live" onPress={() => router.push({ pathname: '/go-live', params: { house: h.id } })} />}
        <IconButton name="more" label="House options" onPress={() => setMenu(true)} />
      </View>

      {!canRead ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
          <Media source={h.cover} scrim style={{ height: 220 }}>
            <View style={{ position: 'absolute', left: gutter, right: gutter, bottom: 14, gap: 4 }}>
              <Txt size={26} weight="display" color={colors.white}>
                {h.name}
              </Txt>
              <View style={styles.rowGap}>
                {h.faces.length > 0 && <AvatarStack people={h.faces} size={24} ring="rgba(0,0,0,0.6)" />}
                <Txt size={12} color="rgba(255,255,255,0.85)">
                  {h.members} members
                </Txt>
              </View>
            </View>
          </Media>
          <View style={{ padding: gutter, gap: 14 }}>
            <Txt size={14} style={{ lineHeight: 21 }}>
              {h.about}
            </Txt>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/user/[id]', params: { id: h.host.id } })} style={styles.host}>
              <PersonAvatar person={h.host} size={40} ring="transparent" />
              <View style={{ flex: 1 }}>
                <Txt size={12} color={colors.muted}>
                  House host
                </Txt>
                <View style={styles.rowGap}>
                  <Txt weight="bold">{h.host.name}</Txt>
                  {h.host.verified && <VerifiedTick size={13} />}
                  {h.host.premium && <PremiumBadge size={13} />}
                </View>
              </View>
              <Icon name="chevron" size={16} color={colors.muted} />
            </Pressable>
            <View style={styles.perks}>
              <Perk icon="chat" text="Group chat with members" />
              <Perk icon="poll" text="Polls on what happens next" />
              <Perk icon="video" text="Group lives just for the house" />
              {h.access === 'paid' && <Perk icon="crown" text="Replays and member-only drops" />}
            </View>
            {h.access === 'private' && (
              <Txt size={13} color={colors.muted} style={{ lineHeight: 19 }}>
                {h.declined
                  ? `${h.host.name} didn’t accept your last request. You can ask again ${askAgain(h.requestedAt)}.`
                  : h.requested
                    ? `Request sent. ${h.host.name} approves new members, usually within a day.`
                    : `This house is private. ${h.host.name} approves new members, usually within a day.`}
              </Txt>
            )}
            {h.access === 'paid' ? (
              <Button
                label={busy ? 'Joining…' : `${h.expired ? 'Renew' : 'Join'} · ${h.coins} coins a month`}
                leading={<Coin size={18} inverted />}
                size="lg"
                block
                disabled={busy}
                onPress={join}
              />
            ) : (
              <Button
                label={h.access === 'private' ? (h.requested ? 'Request sent' : h.declined ? 'Not accepted' : 'Ask to join') : 'Join house'}
                size="lg"
                block
                disabled={h.requested || h.declined || busy}
                onPress={join}
              />
            )}
            {h.access === 'paid' && (
              <Txt size={12} color={colors.muted} style={{ textAlign: 'center' }}>
                30 days of membership. {h.host.name} earns Gold from it. You have {(me?.coins ?? 0).toLocaleString()} coins.
              </Txt>
            )}
          </View>
        </ScrollView>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          {!member && (
            <View style={styles.liveBar}>
              <Txt size={13} weight="semibold" style={{ flex: 1 }}>
                {h.requested ? 'You asked to join. You’ll get in once they approve.' : 'You’re looking in. Join to post and vote.'}
              </Txt>
              {!h.requested && (
                <Button
                  label={busy ? 'Joining…' : h.access === 'private' ? 'Ask to join' : h.access === 'paid' ? `Join · ${h.coins}` : 'Join'}
                  leading={h.access === 'paid' ? <Coin size={14} inverted /> : undefined}
                  size="sm"
                  haptic="press"
                  disabled={busy}
                  onPress={join}
                />
              )}
            </View>
          )}
          {h.isHost && !!h.requests?.length && (
            <View style={[styles.liveBar, { flexDirection: 'column', alignItems: 'stretch' }]}>
              <Txt size={13} weight="bold">
                {h.requests.length === 1 ? '1 person wants in' : `${h.requests.length} people want in`}
              </Txt>
              {h.requests.map((r) => (
                <View key={r.id} style={styles.rowGap}>
                  <PersonAvatar person={r} size={30} ring="transparent" />
                  <Txt weight="semibold" style={{ flex: 1 }} numberOfLines={1}>
                    {r.name}
                  </Txt>
                  <Button label="Decline" variant="ghost" size="sm" onPress={() => void decide(r.id, 'decline')} />
                  <Button label="Let in" variant="light" size="sm" onPress={() => void decide(r.id, 'accept')} />
                </View>
              ))}
            </View>
          )}
          {h.liveId && (
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/live/[id]', params: { id: h.liveId! } })} style={styles.liveBar}>
              <LiveBadge />
              <Txt size={13} weight="semibold" style={{ flex: 1 }} numberOfLines={1}>
                {h.name} is live now
              </Txt>
              <Txt size={13} weight="bold">
                Join
              </Txt>
            </Pressable>
          )}
          <ScrollView showsVerticalScrollIndicator={false} ref={scroll} contentContainerStyle={styles.feed} onContentSizeChange={onContentSize}>
            {postsQuery.isPending && <ChatSkeleton />}
            {/* A new house: its description, from the host, until someone posts. */}
            {!postsQuery.isPending && canRead && !posts.some((p) => p.kind !== 'system') && (
              <Post p={{ id: 'welcome', kind: 'text', by: h.host, text: houseWelcome(h), time: h.createdAt ? shortTime(h.createdAt) : '' }} mine={false} onVote={() => {}} />
            )}
            {posts.map((p, i) => (
              <View key={p.id} style={{ gap: 10 }}>
                {i === firstNew && (
                  <View
                    style={styles.newLine}
                    onLayout={(e) => {
                      dividerY.current = e.nativeEvent.layout.y;
                    }}
                    accessibilityRole="text"
                    accessibilityLabel={`${newCount} new messages`}
                  >
                    <View style={styles.newRule} />
                    <Txt size={11} weight="bold" color={colors.yellow}>
                      {newCount === 1 ? '1 new message' : `${newCount} new messages`}
                    </Txt>
                    <View style={styles.newRule} />
                  </View>
                )}
                <Post p={p} mine={p.kind !== 'system' && !!p.by && p.by.id === me?.id} onVote={(i) => void vote(p.id, i)} />
              </View>
            ))}
          </ScrollView>
          {member && (
          <View style={styles.bar}>
            <Pressable accessibilityRole="button" accessibilityLabel="Add a poll or photo" onPress={() => setAttach(true)} style={styles.round}>
              <Icon name="plus" color={colors.muted} />
            </Pressable>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={send}
              placeholder={`Message ${h.name}`}
              placeholderTextColor={colors.muted}
              returnKeyType="send"
              style={styles.input}
            />
            <Pressable accessibilityRole="button" accessibilityLabel="Send" onPress={send} style={[styles.round, draft.trim() ? { backgroundColor: colors.yellow } : null]}>
              <Icon name="send" size={20} color={draft.trim() ? colors.onYellow : colors.muted} />
            </Pressable>
          </View>
          )}
        </KeyboardAvoidingView>
      )}

      <Sheet open={attach} onClose={() => setAttach(false)}>
        <View style={styles.sheetGroup}>
          <ListRow icon="image" label="Photo" onPress={sendPhoto} right={null} />
          <ListRow
            icon="poll"
            label="Poll"
            onPress={() => {
              setAttach(false);
              setPollOpen(true);
            }}
            right={null}
            last
          />
        </View>
      </Sheet>
      <PollSheet open={pollOpen} onClose={() => setPollOpen(false)} onPost={async (body) => (await post({ kind: 'poll', ...body })) && setPollOpen(false)} />

      <Sheet open={menu} onClose={() => setMenu(false)}>
        <View style={styles.sheetGroup}>
          <ListRow
            icon="user"
            label={`Host: ${h.host.name}`}
            onPress={() => {
              setMenu(false);
              router.push({ pathname: '/user/[id]', params: { id: h.host.id } });
            }}
            last={!member}
          />
          {member && (
            <ListRow
              icon={h.muted ? 'bell' : 'bell-off'}
              label={h.muted ? 'Unmute new messages' : 'Mute new messages'}
              note={h.muted ? 'Muted' : undefined}
              onPress={() => {
                setMenu(false);
                void setMuted(!h.muted);
              }}
              right={null}
              last={h.isHost}
            />
          )}
          {member && !h.isHost && <ListRow icon="logout" label="Leave house" danger onPress={leave} right={null} last />}
        </View>
        {h.isHost && (
          <View style={styles.sheetGroup}>
            <ListRow
              icon={h.hidden ? 'eye' : 'lock'}
              label={h.hidden ? 'Show in Houses and search' : 'Hide from people outside'}
              note={h.hidden ? 'Hidden' : undefined}
              onPress={() => {
                setMenu(false);
                void setHidden(!h.hidden);
              }}
              right={null}
              last
            />
          </View>
        )}
        {!h.isHost && (
          <View style={styles.sheetGroup}>
            <ListRow
              icon="flag"
              label="Report house"
              danger
              onPress={() => {
                setMenu(false);
                if (requireAuth('report a house')) report('house', h.id, `Report ${h.name}`);
              }}
              right={null}
              last
            />
          </View>
        )}
        <Button label="Close" variant="ghost" block onPress={() => setMenu(false)} haptic={false} />
      </Sheet>
    </SafeAreaView>
  );
}

function Perk({ icon, text }: { icon: 'chat' | 'poll' | 'video' | 'crown'; text: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.rowGap}>
      <Icon name={icon} size={18} color={colors.muted} />
      <Txt size={14}>{text}</Txt>
    </View>
  );
}

function PollSheet({ open, onClose, onPost }: { open: boolean; onClose: () => void; onPost: (b: { question: string; options: string[]; days: number }) => void }) {
  const colors = useColors();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const filled = options.map((o) => o.trim()).filter(Boolean);
  return (
    <Sheet open={open} onClose={onClose} title="New poll">
      <Field label="Question" value={question} onChangeText={setQuestion} placeholder="What should we do next?" maxLength={140} />
      {options.map((o, i) => (
        <Field
          key={i}
          label={`Option ${i + 1}`}
          value={o}
          onChangeText={(v) => setOptions((old) => old.map((x, j) => (j === i ? v : x)))}
          placeholder={i === 0 ? 'Yes' : i === 1 ? 'No' : 'Another option'}
          maxLength={60}
        />
      ))}
      {options.length < 5 && (
        <Button label="Add option" variant="ghost" icon="plus" onPress={() => setOptions((o) => [...o, ''])} />
      )}
      <Txt size={12} color={colors.muted}>
        Closes in 2 days.
      </Txt>
      <Button
        label="Post poll"
        size="lg"
        block
        disabled={question.trim().length < 3 || filled.length < 2}
        onPress={() => {
          onPost({ question: question.trim(), options: filled, days: 2 });
          setQuestion('');
          setOptions(['', '']);
        }}
      />
    </Sheet>
  );
}

function Post({ p, mine, onVote }: { p: HousePost; mine: boolean; onVote: (i: number) => void }) {
  const colors = useColors();
  const styles = useStyles();
  if (p.kind === 'system') {
    return (
      <View style={styles.system}>
        <Icon name="info" size={15} color={colors.muted} />
        <Txt size={12} color={colors.muted} style={{ flex: 1, lineHeight: 17 }}>
          {p.text}
        </Txt>
      </View>
    );
  }
  const right = mine && p.kind !== 'poll';
  return (
    <View style={[styles.post, right && { flexDirection: 'row-reverse' }]}>
      {!right && p.by && <PersonAvatar person={p.by} size={32} ring="transparent" />}
      <View style={{ flex: 1, alignItems: right ? 'flex-end' : 'flex-start', gap: 3 }}>
        {!right && (
          <Txt size={12} weight="semibold" color={colors.muted}>
            {p.by?.name ?? 'Someone'} · {p.time}
          </Txt>
        )}
        {p.kind === 'text' && (
          <View style={[styles.bubble, right && { backgroundColor: colors.text }]}>
            <Txt size={15} color={right ? colors.bg : colors.text} style={{ lineHeight: 20 }}>
              {p.text}
            </Txt>
          </View>
        )}
        {p.kind === 'photo' && (
          <>
            <Media source={p.image} style={styles.photo} />
            {p.text && <Txt size={14}>{p.text}</Txt>}
          </>
        )}
        {p.kind === 'poll' && <Poll p={p} onVote={onVote} />}
      </View>
    </View>
  );
}

function Poll({ p, onVote }: { p: Extract<HousePost, { kind: 'poll' }>; onVote: (i: number) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const vote = p.myVote ?? undefined;
  const counts = p.options.map((o) => o.votes);
  const total = counts.reduce((a, b) => a + b, 0);
  const voted = vote !== undefined || p.closed;
  return (
    <View style={styles.poll}>
      <View style={styles.rowGap}>
        <Icon name="poll" size={16} color={colors.muted} strokeWidth={2.2} />
        <Txt size={12} weight="bold" color={colors.muted}>
          POLL
        </Txt>
      </View>
      <Txt size={16} weight="bold">
        {p.question}
      </Txt>
      {p.options.map((o, i) => {
        const pct = total ? Math.round((counts[i]! / total) * 100) : 0;
        return (
          <Pressable
            key={o.label}
            accessibilityRole="button"
            accessibilityState={{ selected: vote === i }}
            accessibilityLabel={`${o.label}${voted ? `, ${pct} percent` : ''}`}
            disabled={p.closed}
            onPress={() => onVote(i)}
            style={[styles.option, vote === i && { borderColor: colors.text }]}>
            {voted && <View style={[styles.fill, { width: `${pct}%` }]} />}
            <Txt weight="semibold" style={{ flex: 1 }}>
              {o.label}
            </Txt>
            {vote === i && <Icon name="check" size={16} strokeWidth={2.6} />}
            {voted && (
              <Txt size={13} weight="bold">
                {pct}%
              </Txt>
            )}
          </Pressable>
        );
      })}
      <Txt size={12} color={colors.muted}>
        {total} votes · {p.closes}
      </Txt>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingTop: 4, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  back: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
  headThumb: { width: 38, height: 38, borderRadius: 10 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  host: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface },
  perks: { gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  liveBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, marginTop: 10, padding: 10, borderRadius: radius.md, backgroundColor: colors.surface },
  feed: { flexGrow: 1, justifyContent: 'flex-end', padding: 12, gap: 14 },
  newLine: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  newRule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.yellow, opacity: 0.6 },
  system: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface },
  post: { flexDirection: 'row', gap: 10 },
  bubble: { maxWidth: '90%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, backgroundColor: colors.surface2 },
  photo: { width: 220, height: 160, borderRadius: radius.md },
  poll: { alignSelf: 'stretch', gap: 8, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  option: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: colors.surface2 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  input: { outlineWidth: 0, flex: 1, minWidth: 0, height: 44, borderRadius: radius.pill, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 16, fontSize: 15 },
  sheetGroup: { borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}));
