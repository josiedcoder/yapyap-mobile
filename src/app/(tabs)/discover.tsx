import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { defaultShow, GenderPrompt, HiddenNotice, type Show } from '@/components/discovery';
import { Icon } from '@/components/icon';
import { PlaceFilter, type Extras, type PlaceQuery } from '@/components/place-filter';
import { Button, DarkPill, Empty, GOLD, IconButton, Media, PersonAvatar, PremiumBadge, SampleTag, ScreenTitle, Txt, VerifiedTick } from '@/components/ui';
import { GridSkeleton } from '@/components/skeleton';
import { useTabBarSpace } from '@/components/tab-bar-space';
import { api, errorMessage } from '@/lib/api';
import { askPremium } from '@/lib/premium';
import { haptics } from '@/lib/haptics';
import { useFollows } from '@/lib/follow';
import { placeOf } from '@/lib/place';
import { useSession } from '@/lib/session';
import { postStory } from '@/lib/stories';
import { seenBadge, type Person, type StoryRailItem } from '@/lib/types';
import { gutter } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

type Found = { person: Person; isFollowing: boolean };
type Page = { people: Found[]; next: number | null };

function openStory(id: string) {
  router.push({ pathname: '/story/[id]', params: { id } });
}

/** Stories up top, then people: your town first, then your city, then everyone else. */
export default function DiscoverScreen() {
  const colors = useColors();
  const styles = useStyles();
  const follows = useFollows();
  const { me } = useSession();
  const [from, setFrom] = useState<PlaceQuery>({});
  // Null follows the default (the other gender) until they pick in the filter.
  const [picked, setPicked] = useState<Show | null>(null);
  const show = picked ?? defaultShow(me?.gender);
  const space = useTabBarSpace();
  const [extras, setExtras] = useState<Extras>({});
  // Premium filters only apply while the member is Premium.
  const online = !!(me?.premium && extras.online);
  const verifiedOnly = !!(me?.premium && extras.verified);
  const [pulled, setPulled] = useState(false);
  const stories = useQuery({ queryKey: ['discover'], queryFn: () => api<{ stories: StoryRailItem[] }>('/discover') });
  const people = useInfiniteQuery({
    // Your town decides the order, so changing it starts the list again.
    queryKey: ['discover-people', me?.id, me?.town, me?.city, from.country, from.city, show, online, verifiedOnly],
    queryFn: ({ pageParam }) =>
      api<Page>(
        `/discover/people?${new URLSearchParams({ offset: String(pageParam), show, ...(from.country && { country: from.country }), ...(from.city && { city: from.city }), ...(online && { online: '1' }), ...(verifiedOnly && { verified: '1' }) })}`,
      ),
    initialPageParam: 0,
    getNextPageParam: (last) => last.next,
  });
  // Someone can move between pages as follower counts change; show them once.
  const list = [...new Map((people.data?.pages ?? []).flatMap((p) => p.people).map((f) => [f.person.id, f])).values()];

  const refresh = async () => {
    setPulled(true);
    await Promise.all([stories.refetch(), people.refetch()]);
    setPulled(false);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenTitle title="Discover">
        <BoostButton />
        <IconButton name="map" label="People near you" onPress={() => router.push('/nearby')} />
        <IconButton name="search" label="Search people" onPress={() => router.push('/search')} />
      </ScreenTitle>

      <FlatList showsVerticalScrollIndicator={false}
        data={list}
        numColumns={2}
        keyExtractor={(f) => f.person.id}
        columnWrapperStyle={styles.columns}
        contentContainerStyle={[styles.list, { paddingBottom: 24 + space }]}
        refreshControl={<RefreshControl refreshing={pulled} onRefresh={() => void refresh()} tintColor={colors.muted} />}
        onEndReachedThreshold={0.6}
        onEndReached={() => people.hasNextPage && !people.isFetchingNextPage && void people.fetchNextPage()}
        ListHeaderComponent={
          <View style={{ paddingBottom: 4 }}>
            <StoryRail items={stories.data?.stories ?? []} />
            <GenderPrompt />
            <HiddenNotice />
            <BoostNotice />
            <PlaceFilter value={from} onChange={setFrom} show={show} onShow={setPicked} extras={extras} onExtras={setExtras} />
          </View>
        }
        ListEmptyComponent={
          people.isPending ? (
            <GridSkeleton count={6} aspect={1.35} style={{ paddingTop: 4 }} />
          ) : people.isError ? (
            <View style={{ alignItems: 'center' }}>
              <Empty icon="user" title="Couldn’t load people" note="Check your connection and try again." />
              <Button label="Try again" variant="ghost" size="sm" onPress={() => void refresh()} />
            </View>
          ) : (
            <Empty icon="user" title="No one here yet" note={online || verifiedOnly ? 'Try turning off a filter.' : from.country || from.city ? 'Try another city or country.' : 'Check back soon.'} />
          )
        }
        ListFooterComponent={people.isFetchingNextPage ? <ActivityIndicator color={colors.muted} style={{ marginVertical: 20 }} /> : undefined}
        renderItem={({ item: { person: p, isFollowing } }) => {
          const place = placeOf(p);
          const on = follows.on(p.id, isFollowing);
          const seen = seenBadge(p);
          return (
            <Pressable accessible={false} accessibilityLabel={p.name} onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })} style={styles.person}>
              <Media source={p.photo ?? p.avatar} style={styles.photo}>
                {!!place && (
                  <View style={styles.place}>
                    <DarkPill icon="pin">{p.town ?? p.city}</DarkPill>
                  </View>
                )}
                {!!seen && (
                  <View style={styles.online}>
                    {seen.tone === 'online' || seen.tone === 'away' ? (
                      <View style={[styles.onlineDot, seen.tone === 'away' && styles.awayDot]} />
                    ) : (
                      <Icon name={seen.tone === 'gone' ? 'moon' : 'clock'} size={11} color="rgba(255,255,255,0.8)" />
                    )}
                    <Txt size={11} weight="bold" color={seen.tone === 'online' || seen.tone === 'away' ? '#fff' : 'rgba(255,255,255,0.85)'}>
                      {seen.text}
                    </Txt>
                  </View>
                )}
              </Media>
              <View style={styles.body}>
                <View style={styles.nameRow}>
                  <Txt weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {p.name}
                  </Txt>
                  {p.verified && <VerifiedTick size={13} />}
                  {p.demo && <SampleTag size={10} />}
                  {p.premium && <PremiumBadge size={13} />}
                </View>
                <Txt size={12} color={colors.muted} numberOfLines={1}>
                  {p.job ?? `@${p.handle}`}
                </Txt>
                <Txt size={12} color={colors.muted} numberOfLines={1}>
                  {place ?? p.nationality ?? `${p.followers ?? 0} followers`}
                </Txt>
                <Button label={on ? 'Following' : 'Follow'} variant={on ? 'ghost' : 'light'} size="sm" block onPress={() => void follows.toggle(p, isFollowing)} style={{ marginTop: 8 }} />
              </View>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

/** Premium's weekly boost: top of Discover for a while. */
function BoostButton() {
  const { me, requireAuth, refreshMe } = useSession();
  const colors = useColors();
  const [busy, setBusy] = useState(false);
  const boost = me?.boost;
  const press = async () => {
    if (!requireAuth('boost your profile')) return;
    if (!me?.premium) return askPremium('Boosting your profile to the top of Discover');
    if (boost?.on) return Alert.alert('You’re boosted', `You’re at the top of Discover until ${clock(boost.until)}.`);
    if (busy) return;
    setBusy(true);
    try {
      const res = await api<{ boost: NonNullable<typeof boost> }>('/me/boost', { method: 'POST' });
      haptics.success();
      refreshMe();
      Alert.alert('You’re boosted', `You’re at the top of Discover until ${clock(res.boost.until)}. Your next boost is ready in a week.`);
    } catch (e) {
      Alert.alert('Boost', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return <IconButton name="bolt" label={boost?.on ? 'Boosted' : 'Boost me'} color={boost?.on ? GOLD : colors.muted} onPress={() => void press()} />;
}

function clock(iso: string | null) {
  return iso ? new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : 'later';
}

function BoostNotice() {
  const { me } = useSession();
  const styles = useStyles();
  if (!me?.boost?.on) return null;
  return (
    <View style={styles.boost}>
      <Icon name="bolt" size={16} color="#1A1400" />
      <Txt size={13} weight="bold" color="#1A1400" style={{ flex: 1 }}>
        You’re boosted: top of Discover until {clock(me.boost.until)}
      </Txt>
    </View>
  );
}

function StoryRail({ items }: { items: StoryRailItem[] }) {
  const colors = useColors();
  const styles = useStyles();
  const { signedIn, requireAuth, me } = useSession();
  const myStory = items.find((s) => s.mine);
  return (
    <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stories}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={myStory ? 'Your story' : 'Add to your story'}
        onPress={() => (myStory ? openStory(myStory.id) : requireAuth('post a story') && postStory())}
        onLongPress={() => signedIn && postStory()}
        style={styles.story}>
        <View style={[styles.ring, myStory && { backgroundColor: colors.yellow }]}>
          {me ? <PersonAvatar person={me} size={60} ring={colors.bg} /> : <View style={styles.guestFace}><Icon name="user" color={colors.muted} /></View>}
          <View style={styles.addBadge}>
            <Icon name="plus" size={13} color={colors.onYellow} strokeWidth={2.6} />
          </View>
        </View>
        <Txt size={11} weight="semibold" color={colors.muted}>
          Your story
        </Txt>
      </Pressable>
      {items
        .filter((s) => !s.mine)
        .map((s) => (
          <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`${s.person.name}'s story`} onPress={() => openStory(s.id)} style={styles.story}>
            <View style={[styles.ring, { backgroundColor: s.seen ? colors.line : colors.yellow }]}>
              <PersonAvatar person={s.person} size={60} ring={colors.bg} />
            </View>
            <Txt size={11} weight="semibold" color={colors.muted} numberOfLines={1}>
              {s.person.name}
            </Txt>
          </Pressable>
        ))}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  boost: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: gutter, marginTop: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: GOLD },
  list: { paddingBottom: 24, gap: 10 },
  columns: { gap: 10, paddingHorizontal: gutter },
  stories: { gap: 12, paddingHorizontal: gutter, paddingTop: 6, paddingBottom: 4 },
  story: { width: 68, alignItems: 'center', gap: 6 },
  ring: { width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center' },
  guestFace: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  addBadge: { position: 'absolute', right: 0, bottom: 0, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.yellow, borderWidth: 2, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  // Half the row, so a last odd person keeps the same width as the rest.
  person: { flex: 1, maxWidth: '48.5%', borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface },
  photo: { height: 200 },
  place: { position: 'absolute', left: 8, top: 8, right: 8, flexDirection: 'row' },
  online: { position: 'absolute', left: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 5, height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.55)' },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  // Away: seen within the hour.
  awayDot: { backgroundColor: '#FFB020' },
  body: { padding: 10, paddingBottom: 12, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
}));
