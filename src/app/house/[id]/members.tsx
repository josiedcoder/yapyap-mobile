import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { ListSkeleton } from '@/components/skeleton';
import { Button, Empty, Header, PersonAvatar, PremiumBadge, Txt, VerifiedTick } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useFollows } from '@/lib/follow';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { House, HouseMember } from '@/lib/types';
import { gutter, radius } from '@/theme';

/** Everyone in a house: the host first, then who's online. Tap anyone for their profile. */
export default function HouseMembersScreen() {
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

  return (
    <SafeAreaView style={styles.screen}>
      <Header title={house.data ? `${house.data.name}` : 'Members'} />
      {query.data && (
        <Txt size={13} color={colors.muted} style={{ paddingHorizontal: gutter }}>
          {house.data?.members ?? query.data.total} members{online ? ` · ${online} online now` : ''}
        </Txt>
      )}
      <View style={styles.search}>
        <Icon name="search" size={18} color={colors.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search members" placeholderTextColor={colors.muted} style={styles.input} autoCapitalize="none" />
      </View>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <Empty icon="users" title="Members are private" note={errorMessage(query.error)} />
      ) : (
        <FlatList
          showsVerticalScrollIndicator={false}
          data={rows}
          keyExtractor={(m) => m.person.id}
          contentContainerStyle={{ paddingBottom: 40 }}
          ListEmptyComponent={<Empty icon="users" title={term ? 'No one matches' : 'No members yet'} />}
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

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, margin: gutter, marginBottom: 8, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.surface },
  input: { outlineWidth: 0, flex: 1, minWidth: 0, height: 40, color: colors.text, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingVertical: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hostTag: { marginLeft: 4, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, backgroundColor: colors.yellow },
  dot: { position: 'absolute', right: 1, bottom: 1, width: 13, height: 13, borderRadius: 7, backgroundColor: '#2FD27A', borderWidth: 2, borderColor: colors.bg },
  more: { width: 28, height: 36, alignItems: 'center', justifyContent: 'center' },
}));
