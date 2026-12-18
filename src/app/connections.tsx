import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button, Empty, Header, PersonAvatar, PremiumBadge, Txt, UnderlineTabs, VerifiedTick } from '@/components/ui';
import { ListSkeleton } from '@/components/skeleton';
import { api, errorMessage } from '@/lib/api';
import { openChat } from '@/lib/chat';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { Person } from '@/lib/types';
import { gutter, radius } from '@/theme';

const tabs = ['Followers', 'Following'] as const;
type Tab = (typeof tabs)[number];
type Row = { person: Person; isFollowing: boolean };

/**
 * Followers and following of anyone (yours when no id).
 * With mode=message it's the "new message" picker: tapping someone opens a chat.
 */
export default function ConnectionsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { me, refreshMe, requireAuth } = useSession();
  const params = useLocalSearchParams<{ id?: string; tab?: string; mode?: string }>();
  const userId = params.id ?? me?.id;
  const picking = params.mode === 'message';
  const [tab, setTab] = useState<Tab>(params.tab?.toLowerCase() === 'following' || picking ? 'Following' : 'Followers');
  const [q, setQ] = useState('');
  const [flip, setFlip] = useState<Record<string, boolean>>({});
  const query = useQuery({
    queryKey: ['connections', userId, tab],
    enabled: !!userId,
    queryFn: () => api<{ people: Row[]; hidden?: boolean }>(`/users/${userId}/${tab.toLowerCase()}`),
  });
  const term = q.trim().toLowerCase();
  const rows = (query.data?.people ?? []).filter((r) => !term || r.person.name.toLowerCase().includes(term) || r.person.handle?.includes(term));
  const mine = userId === me?.id;

  const toggle = async (r: Row) => {
    if (!requireAuth('follow people')) return;
    const on = flip[r.person.id] ?? r.isFollowing;
    haptics.tap();
    setFlip((f) => ({ ...f, [r.person.id]: !on }));
    try {
      await api(`/users/${r.person.id}/follow`, { method: on ? 'DELETE' : 'POST' });
      void refreshMe();
    } catch (e) {
      setFlip((f) => ({ ...f, [r.person.id]: on }));
      Alert.alert('Follow', errorMessage(e));
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Header title={picking ? 'New message' : mine ? 'Your people' : 'Connections'} />
      <UnderlineTabs options={tabs} value={tab} onChange={setTab} />
      <View style={styles.search}>
        <Icon name="search" size={18} color={colors.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor={colors.muted} style={styles.input} autoCapitalize="none" />
      </View>
      {!userId ? (
        <Empty icon="user" title="Sign in to see your people" />
      ) : query.isPending ? (
        <ListSkeleton />
      ) : (
        <FlatList showsVerticalScrollIndicator={false}
          data={rows}
          keyExtractor={(r) => r.person.id}
          contentContainerStyle={{ paddingBottom: 40 }}
          ListEmptyComponent={
            query.data?.hidden ? (
              <Empty icon="lock" title="This list is private" note="Only they can see who follows them and who they follow." />
            ) : (
            <Empty
              icon="user"
              title={term ? 'No one matches' : tab === 'Followers' ? 'No followers yet' : 'Not following anyone yet'}
              note={mine && !term ? (tab === 'Followers' ? 'Go live and people will start following you.' : 'Follow hosts you like to see their lives first.') : undefined}
            />
            )
          }
          renderItem={({ item: r }) => {
            const p = r.person;
            const on = flip[p.id] ?? r.isFollowing;
            const isMe = p.id === me?.id;
            return (
              <Pressable
                accessible={false}
                onPress={() => (picking ? void openChat(p.id) : router.push({ pathname: '/user/[id]', params: { id: p.id } }))}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
                <PersonAvatar person={p} size={48} ring="transparent" />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.nameRow}>
                    <Txt weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                      {p.name}
                    </Txt>
                    {p.verified && <VerifiedTick size={13} />}
                    {p.premium && <PremiumBadge size={13} />}
                  </View>
                  <Txt size={12} color={colors.muted} numberOfLines={1}>
                    {[p.job, p.city].filter(Boolean).join(' · ') || `@${p.handle}`}
                  </Txt>
                </View>
                {picking ? (
                  <Icon name="chat" size={20} color={colors.muted} />
                ) : (
                  !isMe && (
                    <Button
                      label={on ? 'Following' : mine && tab === 'Followers' ? 'Follow back' : 'Follow'}
                      variant={on ? 'ghost' : 'light'}
                      size="sm"
                      onPress={() => void toggle(r)}
                    />
                  )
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
}));
