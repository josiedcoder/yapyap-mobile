import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { ListSkeleton } from '@/components/skeleton';
import { Button, Coin, Empty, Header, Media, PersonAvatar, PremiumBadge, Txt, VerifiedTick } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useFollows } from '@/lib/follow';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { House, HouseMember } from '@/lib/types';
import { gutter, radius } from '@/theme';

/**
 * A house's info, like a group's in a chat app: its picture, name, what it's about, who runs it
 * and how to get in, then everyone in it (the host first, then who's online) with a search.
 * Tap anyone for their profile.
 */
export default function HouseInfoScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me } = useSession();
  const qc = useQueryClient();
  const follows = useFollows();
  const [q, setQ] = useState('');
  const house = useQuery({ queryKey: ['house', id], queryFn: () => api<House>(`/houses/${id}`) });
  const query = useQuery({ queryKey: ['house', id, 'members'], queryFn: () => api<{ members: HouseMember[]; total: number }>(`/houses/${id}/members`) });
  const term = q.trim().toLowerCase();
  const rows = (query.data?.members ?? []).filter((m) => !term || m.person.name.toLowerCase().includes(term) || m.person.handle?.toLowerCase().includes(term));
  const online = (query.data?.members ?? []).filter((m) => m.person.online).length;
  const isHost = !!house.data?.isHost;

  const remove = (m: HouseMember) => {
    Alert.alert(`Remove ${m.person.name}?`, `They leave ${house.data?.name ?? 'the house'} and can join again${house.data?.access === 'private' ? ' only if you let them in' : ''}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/houses/${id}/members/${m.person.id}`, { method: 'DELETE' });
            haptics.success();
            qc.setQueryData<{ members: HouseMember[]; total: number }>(['house', id, 'members'], (old) =>
              old ? { ...old, members: old.members.filter((x) => x.person.id !== m.person.id), total: old.total - 1 } : old,
            );
            void qc.invalidateQueries({ queryKey: ['house', id] });
          } catch (e) {
            Alert.alert('Remove', errorMessage(e));
          }
        },
      },
    ]);
  };

  const h = house.data;
  const member = !!h && (h.joined || h.isHost);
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

  const info = h && (
    <View>
      <View style={styles.hero}>
        <Media source={h.cover} style={styles.cover} iconSize={40} />
        <Txt size={23} weight="display" style={{ textAlign: 'center' }}>
          {h.name}
        </Txt>
        <Txt size={13} color={colors.muted} style={{ textAlign: 'center' }}>
          {h.memberCount === 1 ? '1 member' : `${h.members} members`}
        </Txt>
        <View style={styles.chips}>
          <View style={styles.chip}>
            <Icon name={h.access === 'free' ? 'users' : 'lock'} size={13} color={colors.text} />
            <Txt size={12} weight="semibold">
              {h.access === 'free' ? 'Anyone can join' : h.access === 'private' ? 'Join by request' : 'Paid entry'}
            </Txt>
            {h.access === 'paid' && h.coins != null && (
              <>
                <Coin size={13} />
                <Txt size={12} weight="bold">
                  {h.coins.toLocaleString()}
                </Txt>
              </>
            )}
          </View>
          {h.hidden && (
            <View style={styles.chip}>
              <Icon name="eye" size={13} color={colors.text} />
              <Txt size={12} weight="semibold">
                Hidden from search
              </Txt>
            </View>
          )}
        </View>
        {member && (
          <View style={styles.actions}>
            <Action icon={h.muted ? 'bell' : 'bell-off'} label={h.muted ? 'Unmute' : 'Mute'} onPress={() => void setMuted(!h.muted)} />
            {h.isHost && <Action icon="video" label="Go live" onPress={() => router.push({ pathname: '/go-live', params: { house: h.id } })} />}
            <Action icon="chat" label="Chat" onPress={() => router.back()} />
          </View>
        )}
      </View>

      {!!h.about?.trim() && (
        <View style={styles.card}>
          <Txt size={12} weight="semibold" color={colors.muted}>
            About
          </Txt>
          <Txt style={{ lineHeight: 21 }}>{h.about.trim()}</Txt>
          {h.tags.length > 0 && (
            <View style={styles.tags}>
              {h.tags.map((t) => (
                <Txt key={t} size={12} weight="semibold" color={colors.muted} style={styles.tag}>
                  #{t}
                </Txt>
              ))}
            </View>
          )}
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Host: ${h.host.name}`}
        onPress={() => router.push({ pathname: '/user/[id]', params: { id: h.host.id } })}
        style={({ pressed }) => [styles.card, styles.hostRow, pressed && { opacity: 0.8 }]}>
        <PersonAvatar person={h.host} size={40} ring="transparent" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={12} color={colors.muted}>
            Host
          </Txt>
          <Txt weight="bold" numberOfLines={1}>
            {h.host.name}
          </Txt>
        </View>
        {!!h.createdAt && (
          <Txt size={12} color={colors.muted}>
            Since {new Date(h.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
          </Txt>
        )}
        <Icon name="chevron" size={18} color={colors.muted} />
      </Pressable>

      <View style={styles.membersHead}>
        <Txt weight="bold">{h.memberCount === 1 ? '1 member' : `${h.members} members`}</Txt>
        {online > 0 && (
          <Txt size={12} color={colors.muted}>
            {online} online now
          </Txt>
        )}
      </View>
      <View style={styles.search}>
        <Icon name="search" size={18} color={colors.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search members" placeholderTextColor={colors.muted} style={styles.input} autoCapitalize="none" />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <Header title={h ? 'House info' : undefined} />
      {house.isPending ? (
        <ListSkeleton />
      ) : (
        <FlatList
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          data={query.isError ? [] : rows}
          keyExtractor={(m) => m.person.id}
          contentContainerStyle={{ paddingBottom: 40, maxWidth: 600, width: '100%', alignSelf: 'center' }}
          ListHeaderComponent={info}
          ListEmptyComponent={
            query.isPending ? (
              <ListSkeleton />
            ) : query.isError ? (
              <Empty icon="users" title="Members are private" note={errorMessage(query.error)} />
            ) : (
              <Empty icon="users" title={term ? 'No one matches' : 'No members yet'} />
            )
          }
          renderItem={({ item: m }) => {
            const p = m.person;
            const isMe = p.id === me?.id;
            const on = follows.on(p.id, m.isFollowing);
            return (
              <Pressable
                accessibilityLabel={`${p.name}${m.host ? ', host' : ''}${p.online ? ', online' : ''}`}
                onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })}
                onLongPress={isHost && !m.host ? () => remove(m) : undefined}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
                <View>
                  <PersonAvatar person={p} size={48} ring="transparent" />
                  {p.online && <View style={styles.dot} />}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.nameRow}>
                    <Txt weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                      {isMe ? `${p.name} (you)` : p.name}
                    </Txt>
                    {p.verified && <VerifiedTick size={13} />}
                    {p.premium && <PremiumBadge size={13} />}
                    {m.host && (
                      <View style={styles.hostTag}>
                        <Txt size={10} weight="bold" color={colors.onYellow}>
                          HOST
                        </Txt>
                      </View>
                    )}
                  </View>
                  <Txt size={12} color={colors.muted} numberOfLines={1}>
                    {p.online ? 'Online now' : [p.job, p.city].filter(Boolean).join(' · ') || (p.handle ? `@${p.handle}` : '')}
                  </Txt>
                </View>
                {!isMe && (
                  <Button label={on ? 'Following' : 'Follow'} variant={on ? 'ghost' : 'light'} size="sm" onPress={() => void follows.toggle(p, m.isFollowing)} />
                )}
                {isHost && !m.host && (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${p.name} from the house`} hitSlop={8} onPress={() => remove(m)} style={styles.more}>
                    <Icon name="more" size={18} color={colors.muted} />
                  </Pressable>
                )}
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

/** A round button under the house's name: mute, go live, back to the chat. */
function Action({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => (haptics.select(), onPress())} style={({ pressed }) => [styles.action, pressed && { opacity: 0.8 }]}>
      <Icon name={icon} size={20} color={colors.text} />
      <Txt size={12} weight="semibold">
        {label}
      </Txt>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: { alignItems: 'center', gap: 6, paddingHorizontal: gutter, paddingTop: 6, paddingBottom: 14 },
  cover: { width: 112, height: 112, borderRadius: 56, overflow: 'hidden', marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, height: 28, borderRadius: radius.pill, backgroundColor: colors.surface },
  actions: { flexDirection: 'row', gap: 10, marginTop: 10, alignSelf: 'stretch', justifyContent: 'center' },
  action: { flex: 1, maxWidth: 110, alignItems: 'center', gap: 5, paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.surface },
  card: { marginHorizontal: gutter, marginBottom: 10, padding: 14, gap: 6, borderRadius: radius.md, backgroundColor: colors.surface },
  hostRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.bg, overflow: 'hidden' },
  membersHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: gutter, paddingTop: 10 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, margin: gutter, marginBottom: 8, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.surface },
  input: { outlineWidth: 0, flex: 1, minWidth: 0, height: 40, color: colors.text, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingVertical: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hostTag: { marginLeft: 4, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, backgroundColor: colors.yellow },
  dot: { position: 'absolute', right: 1, bottom: 1, width: 13, height: 13, borderRadius: 7, backgroundColor: '#2FD27A', borderWidth: 2, borderColor: colors.bg },
  more: { width: 28, height: 36, alignItems: 'center', justifyContent: 'center' },
}));
