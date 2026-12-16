import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HiddenNotice } from '@/components/discovery';
import { Icon } from '@/components/icon';
import { Button, Chips, Empty, Header, Media, PersonAvatar, PremiumBadge, Txt, VerifiedTick } from '@/components/ui';
import { ListSkeleton } from '@/components/skeleton';
import { api } from '@/lib/api';
import { useFollows } from '@/lib/follow';
import { useMePerson } from '@/lib/session';
import type { Live, Person } from '@/lib/types';
import { gutter, radius } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

const filters = ['All', 'Live now', 'Verified'] as const;
type Nearby = { nearby: { person: Person; distance: string; isFollowing: boolean }[]; city: string };
type Filter = (typeof filters)[number];

// Fixed spots on the stylised map, as fractions of its width and height.
const spots = [
  [0.22, 0.3], [0.68, 0.22], [0.42, 0.62], [0.8, 0.58], [0.15, 0.72], [0.55, 0.38], [0.33, 0.18], [0.88, 0.32], [0.62, 0.8], [0.26, 0.5], [0.74, 0.7],
];

export default function NearbyScreen() {
  const colors = useColors();
  const styles = useStyles();
  const [filter, setFilter] = useState<Filter>('All');
  const me = useMePerson();
  const follows = useFollows();
  const query = useQuery({ queryKey: ['discover'], queryFn: () => api<Nearby>('/discover') });
  const livesQuery = useQuery({ queryKey: ['lives', 'Popular'], queryFn: () => api<{ lives: Live[] }>('/lives?tab=Popular') });
  const liveBy = new Map<string, Live>();
  for (const l of livesQuery.data?.lives ?? []) {
    liveBy.set(l.host.id, l);
    for (const g of l.guests) if (!liveBy.has(g.id)) liveBy.set(g.id, l);
  }
  const all = query.data?.nearby ?? [];
  const city = query.data?.city ?? 'your city';
  const list = all.filter(({ person }) => (filter === 'Live now' ? liveBy.has(person.id) : filter === 'Verified' ? person.verified : true));

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="People near you" subtitle={`People in ${city}`} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.map}>
          {Array.from({ length: 6 }, (_, i) => (
            <View key={`h${i}`} style={[styles.roadH, { top: `${(i + 1) * 15}%`, height: i % 2 ? 1 : 3, transform: [{ rotate: `${i % 2 ? -4 : 3}deg` }] }]} />
          ))}
          {Array.from({ length: 5 }, (_, i) => (
            <View key={`v${i}`} style={[styles.roadV, { left: `${(i + 1) * 18}%`, width: i % 2 ? 1 : 3 }]} />
          ))}
          <View style={styles.water} />
          {all.slice(0, spots.length).map(({ person }, i) => (
            <Pressable
              key={person.id}
              accessibilityRole="button"
              accessibilityLabel={person.name}
              onPress={() => router.push({ pathname: '/user/[id]', params: { id: person.id } })}
              style={[styles.pin, { left: `${spots[i][0] * 100}%`, top: `${spots[i][1] * 100}%` }]}>
              <PersonAvatar person={person} size={34} ring={liveBy.has(person.id) ? colors.live : colors.white} />
            </Pressable>
          ))}
          <View style={[styles.pin, { left: '48%', top: '48%' }]}>
            <View style={styles.meHalo}>
              <PersonAvatar person={me} size={30} ring={colors.bg} />
            </View>
          </View>
          <View style={styles.mapNote}>
            <Icon name="shield" size={13} color={colors.muted} strokeWidth={2.2} />
            <Txt size={11} color={colors.muted}>
              Pins are moved a little so nobody’s exact spot shows
            </Txt>
          </View>
        </View>

        <View style={styles.visible}>
          <Icon name="pin" size={18} color={colors.muted} />
          <Txt size={12} color={colors.muted} style={{ flex: 1, lineHeight: 17 }}>
            Based on the town and city on your profile. YapLive never shares your exact location. Change them in Edit profile.
          </Txt>
        </View>

        <HiddenNotice />
        <Chips options={filters} value={filter} onChange={setFilter} />

        {query.isPending && <ListSkeleton rows={6} square />}
        {!query.isPending && !list.length && <Empty icon="user" title="No one here yet" note={filter === 'All' ? `Nobody else lists ${city} yet.` : 'Try another filter.'} />}
        <View style={{ gap: 8, paddingHorizontal: gutter }}>
          {list.map(({ person: p, distance, isFollowing }) => {
            const live = liveBy.get(p.id);
            const on = follows.on(p.id, isFollowing);
            return (
              <Pressable key={p.id} accessible={false} onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })} style={styles.row}>
                <Media source={p.photo ?? p.avatar} style={styles.photo} iconSize={24} />
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <View style={styles.nameRow}>
                    <Txt weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                      {p.name}
                    </Txt>
                    {p.verified && <VerifiedTick size={13} />}
                    {p.premium && <PremiumBadge size={13} />}
                  </View>
                  <Txt size={12} color={colors.muted} numberOfLines={1}>
                    {[p.job, p.nationality].filter(Boolean).join(' · ') || `@${p.handle}`}
                  </Txt>
                  <View style={styles.nameRow}>
                    <Icon name="pin" size={12} color={colors.muted} strokeWidth={2.2} />
                    <Txt size={12} color={colors.muted} numberOfLines={1} style={{ flexShrink: 1 }}>
                      {distance}
                    </Txt>
                    {live && (
                      <Txt size={12} weight="bold" color={colors.live} onPress={() => router.push({ pathname: '/live/[id]', params: { id: live.id } })}>
                        · Live now
                      </Txt>
                    )}
                  </View>
                </View>
                <Button
                  label={on ? 'Following' : 'Follow'}
                  variant={on ? 'ghost' : 'light'}
                  size="sm"
                  onPress={() => void follows.toggle(p, isFollowing)}
                />
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  map: { height: 260, marginHorizontal: gutter, borderRadius: radius.lg, backgroundColor: colors.surface, overflow: 'hidden' },
  roadH: { position: 'absolute', left: -20, right: -20, backgroundColor: colors.surface2 },
  roadV: { position: 'absolute', top: 0, bottom: 0, backgroundColor: colors.surface2 },
  water: { position: 'absolute', left: -40, right: -40, bottom: -70, height: 110, borderRadius: 80, backgroundColor: 'rgba(90,169,255,0.12)', transform: [{ rotate: '-6deg' }] },
  pin: { position: 'absolute', marginLeft: -17, marginTop: -17 },
  meHalo: { width: 54, height: 54, marginLeft: -10, marginTop: -10, borderRadius: 27, backgroundColor: 'rgba(90,169,255,0.25)', alignItems: 'center', justifyContent: 'center' },
  mapNote: { position: 'absolute', left: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, paddingHorizontal: 8, borderRadius: 6, backgroundColor: colors.bg },
  visible: { flexDirection: 'row', alignItems: 'center', gap: 12, margin: gutter, marginBottom: 0, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.surface },
  photo: { width: 64, height: 76, borderRadius: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
}));
