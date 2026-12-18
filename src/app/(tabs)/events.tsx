import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { AvatarStack, Button, Chips, Coin, DarkPill, IconButton, Media, PersonAvatar, ScreenTitle, SectionHeader, Txt } from '@/components/ui';
import { CardSkeleton } from '@/components/skeleton';
import { EventPlaceButton, EventPlaceSheet } from '@/components/event-place-sheet';
import { api } from '@/lib/api';
import { placesIn } from '@/data/regions';
import { useEventPlace } from '@/lib/event-place';
import { useSession } from '@/lib/session';
import type { YapEvent } from '@/lib/types';
import { gutter, radius } from '@/theme';
import { useTabBarSpace } from '@/components/tab-bar-space';
import { PullRefresh } from '@/components/pull-refresh';
import { makeStyles, useColors } from '@/lib/theme';

const eventFilters = ['All', 'Near me', 'Online', 'Offline', 'Free', 'Paid', 'This week'] as const;
type EventFilter = (typeof eventFilters)[number];

function openEvent(id: string) {
  router.push({ pathname: '/event/[id]', params: { id } });
}

export default function EventsScreen() {
  const space = useTabBarSpace();
  const colors = useColors();
  const styles = useStyles();
  const { requireAuth } = useSession();
  const [filter, setFilter] = useState<EventFilter>('All');
  const { place, ready } = useEventPlace();
  const [picking, setPicking] = useState(false);
  const where = `&country=${place.country ?? ''}&region=${encodeURIComponent(place.region ?? '')}&places=${encodeURIComponent(placesIn(place.country, place.region).join(','))}${filter === 'Near me' ? '&near=1' : ''}`;
  const query = useQuery({
    enabled: ready,
    queryKey: ['events', filter, place.country, place.region],
    placeholderData: (prev) => prev,
    queryFn: () => api<{ featured: YapEvent | null; events: YapEvent[] }>(`/events?filter=${encodeURIComponent(filter === 'Near me' ? 'All' : filter)}${where}`),
  });
  const fe = filter === 'All' ? query.data?.featured : null;
  const list = (query.data?.events ?? []).filter((e) => e.id !== fe?.id);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenTitle title="Events">
        <IconButton name="ticket" label="My tickets" onPress={() => requireAuth('see your tickets') && router.push('/tickets')} />
        <IconButton name="search" label="Search events" onPress={() => router.push('/search')} />
        <IconButton name="plus" label="Create an event" onPress={() => requireAuth('host an event') && router.push('/create-event')} />
      </ScreenTitle>
      <View style={styles.where}>
        <EventPlaceButton onPress={() => setPicking(true)} />
      </View>
      <Chips options={eventFilters} value={filter} onChange={setFilter} />
      <EventPlaceSheet open={picking} onClose={() => setPicking(false)} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 + space }} refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}>
        {query.isPending && <CardSkeleton style={{ paddingTop: 8 }} />}
        {fe && (
          <Pressable accessible={false} accessibilityLabel={fe.title} onPress={() => openEvent(fe.id)} style={styles.hero}>
            <Media source={fe.image} style={{ height: 190 }}>
              <DateBadge day={fe.day} date={fe.date} />
              <View style={styles.typePill}>
                <DarkPill icon={fe.online ? 'globe' : 'pin'}>{fe.online ? 'Online' : 'In person'}</DarkPill>
              </View>
            </Media>
            <View style={styles.heroBody}>
              <Txt size={21} weight="display">
                {fe.title}
              </Txt>
              <View style={styles.meta}>
                <MetaItem icon="clock" text={fe.when} />
                {!fe.online && <MetaItem icon="pin" text={fe.place} />}
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Open ${fe.host.name}'s profile`} onPress={() => router.push({ pathname: '/user/[id]', params: { id: fe.host.id } })} style={styles.hostRow}>
                <PersonAvatar person={fe.host} size={24} ring="transparent" />
                <Txt size={13} color={colors.muted}>
                  Hosted by <Txt size={13} weight="semibold">{fe.host.name}</Txt>
                  {fe.host.job ? ` · ${fe.host.job}` : ''}
                </Txt>
              </Pressable>
              <View style={styles.heroFoot}>
                <View style={styles.going}>
                  <AvatarStack people={fe.goingFaces} size={24} ring={colors.surface} />
                  <Txt size={12} color={colors.muted}>
                    {fe.going} going
                  </Txt>
                </View>
                {fe.isGoing ? (
                  <Button label="You’re going" variant="ghost" icon="check" size="sm" style={{ height: 38 }} onPress={() => openEvent(fe.id)} />
                ) : fe.coins ? (
                  <Button label={`${fe.coins} · Get ticket`} size="sm" leading={<Coin size={16} inverted />} style={{ height: 38 }} onPress={() => openEvent(fe.id)} />
                ) : (
                  <Button label={fe.price ? `${fe.price} · Details` : 'RSVP free'} size="sm" style={{ height: 38 }} onPress={() => openEvent(fe.id)} />
                )}
              </View>
            </View>
          </Pressable>
        )}

        <SectionHeader title="Coming up" action="My tickets" onAction={() => router.push('/tickets')} />
        <View style={styles.list}>
          {list.map((e) => (
            <EventRow key={e.id} e={e} />
          ))}
          {!query.isPending && list.length === 0 && !fe && (
            <Txt color={colors.muted} style={{ textAlign: 'center', paddingVertical: 40 }}>
              No events here yet.
            </Txt>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function DateBadge({ day, date }: { day: string; date: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.dateBadge}>
      <Txt size={10} weight="bold" color={colors.muted} style={{ letterSpacing: 0.6 }}>
        {day}
      </Txt>
      <Txt size={20} weight="display" style={{ lineHeight: 22 }}>
        {date}
      </Txt>
    </View>
  );
}

function MetaItem({ icon, text }: { icon: IconName; text: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.metaItem}>
      <Icon name={icon} size={15} color={colors.muted} />
      <Txt size={13} color={colors.muted}>
        {text}
      </Txt>
    </View>
  );
}

function EventRow({ e }: { e: YapEvent }) {
  const colors = useColors();
  const styles = useStyles();
  const free = !e.price && !e.coins;
  const action = e.isHost ? 'Hosting' : e.isGoing ? 'Going' : free ? (e.online ? 'Remind me' : 'RSVP') : 'Buy';
  return (
    <Pressable accessible={false} accessibilityLabel={e.title} onPress={() => openEvent(e.id)} style={styles.row}>
      <Media source={e.image} style={styles.thumb}>
        <View style={styles.thumbType}>
          <DarkPill icon={e.online ? 'globe' : 'pin'}>{e.online ? 'Online' : 'In person'}</DarkPill>
        </View>
      </Media>
      <View style={styles.rowText}>
        <Txt size={12} weight="bold" color={colors.muted} style={{ letterSpacing: 0.4 }}>
          {e.when.toUpperCase()}
        </Txt>
        <Txt size={15} weight="bold" numberOfLines={2}>
          {e.title}
        </Txt>
        <View style={styles.metaItem}>
          <Icon name={e.online ? 'globe' : 'pin'} size={13} color={colors.muted} strokeWidth={2.2} />
          <Txt size={12} color={colors.muted} numberOfLines={1} style={{ flexShrink: 1 }}>
            {e.place}
          </Txt>
        </View>
        <View style={styles.going}>
          <AvatarStack people={e.goingFaces} size={20} ring={colors.surface} />
          <Txt size={12} color={colors.muted}>
            {e.going} going
          </Txt>
        </View>
        <View style={styles.rowFoot}>
          {e.coins ? (
            <View style={styles.metaItem}>
              <Coin size={15} />
              <Txt size={13} weight="bold">
                {e.coins}
              </Txt>
            </View>
          ) : (
            <Txt size={13} weight="bold">
              {free ? 'Free' : e.price}
            </Txt>
          )}
          <Button label={action} variant="ghost" size="sm" haptic={free ? 'success' : 'tap'} onPress={() => openEvent(e.id)} />
        </View>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  where: { paddingHorizontal: gutter, paddingBottom: 8 },
  hero: { marginHorizontal: gutter, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface },
  heroBody: { padding: 16, paddingTop: 14, gap: 10 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  hostRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  going: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateBadge: { position: 'absolute', top: 10, left: 10, width: 48, paddingVertical: 5, borderRadius: 10, backgroundColor: colors.bg, alignItems: 'center' },
  typePill: { position: 'absolute', top: 10, right: 10 },
  list: { gap: 10, paddingHorizontal: gutter },
  row: { flexDirection: 'row', gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.surface },
  thumb: { width: 100, height: 132, borderRadius: 10 },
  thumbType: { position: 'absolute', left: 6, bottom: 6, transform: [{ scale: 0.85 }], transformOrigin: 'left bottom' },
  rowText: { flex: 1, minWidth: 0, gap: 4 },
  rowFoot: { marginTop: 'auto', paddingTop: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
}));
