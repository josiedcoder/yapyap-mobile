import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Button, Chips, Empty, Header, IconButton, Media, PersonAvatar, Txt } from '@/components/ui';
import { ListSkeleton } from '@/components/skeleton';
import { PullRefresh } from '@/components/pull-refresh';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { Notice } from '@/lib/types';
import { gutter } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';
import { hrefFor } from '@/lib/push';

const filters = ['All', 'Lives', 'Gifts', 'Follows', 'Events'] as const;
type Filter = (typeof filters)[number];
const kindsFor: Record<Filter, Notice['kind'][] | null> = {
  All: null,
  Lives: ['live'],
  Gifts: ['gift'],
  Follows: ['follow', 'visit'],
  Events: ['event', 'game', 'house', 'mention', 'message'],
};

const kindIcon: Record<Notice['kind'], IconName> = {
  live: 'video',
  follow: 'user',
  gift: 'gift',
  event: 'calendar',
  game: 'games',
  house: 'house',
  visit: 'eye',
  mention: 'chat',
  message: 'chat',
  account: 'verified',
};

function open(n: Notice) {
  const href = hrefFor(n.to, n.kind);
  if (href) router.push(href);
}

export default function NotificationsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const [filter, setFilter] = useState<Filter>('All');
  const [read, setRead] = useState(false);
  const qc = useQueryClient();
  const { signedIn, requireAuth } = useSession();
  const query = useQuery({ queryKey: ['notifications'], enabled: signedIn, queryFn: () => api<{ notices: Notice[] }>('/notifications') });
  const kinds = kindsFor[filter];
  const list = (query.data?.notices ?? []).filter((n) => !kinds || kinds.includes(n.kind));
  const days = ['Today', 'Yesterday', 'This week', 'Earlier'] as const;
  const markRead = () => {
    setRead(true);
    void api('/notifications/read', { method: 'POST' }).then(() => qc.invalidateQueries({ queryKey: ['badges'] }));
  };
  // Opening the list counts as seeing them; the dots stay until you leave.
  useEffect(() => {
    if (query.data?.notices.some((n) => n.unread)) {
      void api('/notifications/read', { method: 'POST' }).then(() => qc.invalidateQueries({ queryKey: ['badges'] }));
    }
  }, [query.data, qc]);

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Notifications">
        <IconButton name="check" label="Mark all as read" onPress={markRead} />
        <IconButton name="settings" label="Notification settings" onPress={() => router.push('/notification-settings')} />
      </Header>
      <Chips options={filters} value={filter} onChange={setFilter} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }} refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}>
        {!signedIn && (
          <View style={{ padding: gutter, gap: 12, marginTop: 40 }}>
            <Empty icon="bell" title="Never miss a live" note="Sign up to hear when people you follow go live, follow you or send gifts." />
            <Button label="Sign up" size="lg" block onPress={() => requireAuth()} />
          </View>
        )}
        {signedIn && query.isPending && <ListSkeleton rows={8} style={{ paddingTop: 16 }} />}
        {signedIn && !query.isPending && !list.length && <Empty icon="bell" title="Nothing here yet" note="Follows, gifts and lives from people you follow show up here." />}
        {days.map((d) => {
          const items = list.filter((n) => n.day === d);
          if (!items.length) return null;
          return (
            <View key={d}>
              <Txt size={13} weight="bold" color={colors.muted} style={styles.day}>
                {d}
              </Txt>
              {items.map((n) => (
                <Pressable key={n.id} accessibilityRole="button" onPress={() => open(n)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
                  <View>
                    {n.person ? (
                      <Pressable accessibilityLabel={`Open ${n.person.name}'s profile`} onPress={() => router.push({ pathname: '/user/[id]', params: { id: n.person!.id } })}>
                        <PersonAvatar person={n.person} size={46} ring="transparent" />
                      </Pressable>
                    ) : (
                      <View style={styles.iconAvatar}>
                        {n.kind === 'account' ? <Icon name="verified" size={22} color={colors.verified} /> : <Icon name="eye" size={20} />}
                      </View>
                    )}
                    <View style={[styles.kind, n.kind === 'live' && { backgroundColor: colors.live }]}>
                      <Icon name={kindIcon[n.kind]} size={11} color={colors.white} strokeWidth={2.4} />
                    </View>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt size={14} style={{ lineHeight: 19 }}>
                      {n.person && <Txt weight="bold">{n.person.name} </Txt>}
                      {n.text}
                    </Txt>
                    <Txt size={12} color={colors.muted} style={{ marginTop: 2 }}>
                      {n.time}
                    </Txt>
                  </View>
                  {n.image && <Media source={n.image} style={styles.thumb} iconSize={18} />}
                  {n.unread && !read && <View style={styles.unread} />}
                </Pressable>
              ))}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  day: { paddingHorizontal: gutter, paddingTop: 14, paddingBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingVertical: 10 },
  iconAvatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  kind: { position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.surface2, borderWidth: 2, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 46, height: 46, borderRadius: 8 },
  unread: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.text },
}));
