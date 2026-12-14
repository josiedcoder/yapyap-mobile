import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { AvatarStack, Button, DarkPill, IconButton, Media, PersonAvatar, ScreenTitle, SectionHeader, Txt, VerifiedTick } from '@/components/ui';
import { api } from '@/lib/api';
import { useFollows } from '@/lib/follow';
import { useSession } from '@/lib/session';
import { postStory } from '@/lib/stories';
import { clipOf, type ForYouItem, type House, type Person, type StoryRailItem } from '@/lib/types';
import { gutter, radius } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

type Discover = { stories: StoryRailItem[]; forYou: ForYouItem[]; nearby: { person: Person; distance: string; isFollowing: boolean }[]; city: string };

function openStory(id: string) {
  router.push({ pathname: '/story/[id]', params: { id } });
}

function openUser(id: string) {
  router.push({ pathname: '/user/[id]', params: { id } });
}

export default function DiscoverScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { signedIn, requireAuth, me } = useSession();
  const follows = useFollows();
  const query = useQuery({ queryKey: ['discover'], queryFn: () => api<Discover>('/discover') });
  const houseQuery = useQuery({ queryKey: ['houses'], queryFn: () => api<{ mine: House[]; discover: House[] }>('/houses') });
  const d = query.data;
  const forYou = d?.forYou ?? [];
  const stories = (d?.stories ?? []).filter((s) => !s.mine);
  const myStory = d?.stories.find((s) => s.mine);
  const houses = houseQuery.data?.discover ?? [];
  const refresh = () => {
    void query.refetch();
    void houseQuery.refetch();
  };

  // Two-column masonry: deal items into the shorter column.
  const columns: ForYouItem[][] = [[], []];
  const heights = [0, 0];
  for (const item of forYou) {
    const h = item.kind === 'story' ? item.height : 250;
    const col = heights[0] <= heights[1] ? 0 : 1;
    columns[col].push(item);
    heights[col] += h + 8;
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenTitle title="Discover">
        <IconButton name="map" label="People near you" onPress={() => router.push('/nearby')} />
        <IconButton name="search" label="Search people" onPress={() => router.push('/search')} />
      </ScreenTitle>

      <ScrollView contentContainerStyle={{ paddingBottom: 24 }} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={refresh} tintColor={colors.muted} />}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stories}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={myStory ? 'Your story' : 'Add to your story'}
            onPress={() => (myStory ? openStory(myStory.id) : requireAuth('post a story') && postStory())}
            onLongPress={() => signedIn && postStory()}
            style={styles.story}>
            <View style={[styles.ringPlain, myStory && { backgroundColor: colors.yellow }]}>
              {me ? <PersonAvatar person={me} size={60} ring={colors.bg} /> : <View style={styles.guestFace}><Icon name="user" color={colors.muted} /></View>}
              <View style={styles.addBadge}>
                <Icon name="plus" size={13} color={colors.onYellow} strokeWidth={2.6} />
              </View>
            </View>
            <Txt size={11} weight="semibold" color={colors.muted}>
              Your story
            </Txt>
          </Pressable>
          {stories.map((s) => (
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

        {!d && <ActivityIndicator color={colors.muted} style={{ marginVertical: 40 }} />}

        {!!d?.nearby.length && <SectionHeader title={`People in ${d.city}`} action="See all" onAction={() => router.push('/nearby')} />}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.people}>
          {(d?.nearby ?? []).slice(0, 10).map(({ person: p, distance, isFollowing }) => (
            <Pressable key={p.id} accessible={false} accessibilityLabel={p.name} onPress={() => openUser(p.id)} style={styles.person}>
              <Media source={p.photo ?? p.avatar} style={{ height: 170 }}>
                <View style={styles.near}>
                  <DarkPill icon="pin">{distance}</DarkPill>
                </View>
              </Media>
              <View style={styles.personBody}>
                <View style={styles.nameRow}>
                  <Txt weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {p.name}
                  </Txt>
                  {p.verified && <VerifiedTick size={13} />}
                </View>
                <Txt size={12} color={colors.muted} numberOfLines={1}>
                  {p.job ?? `@${p.handle}`}
                </Txt>
                <Txt size={12} color={colors.muted} numberOfLines={1}>
                  {[p.nationality, p.followers && `${p.followers} followers`].filter(Boolean).join(' · ')}
                </Txt>
                <FollowButton on={follows.on(p.id, isFollowing)} onPress={() => void follows.toggle(p, isFollowing)} />
              </View>
            </Pressable>
          ))}
        </ScrollView>

        {houses.length > 0 && <SectionHeader title="Houses for you" action="See all" onAction={() => router.push('/houses')} />}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.people}>
          {houses.slice(0, 10).map((h) => (
            <Pressable key={h.id} accessibilityRole="button" accessibilityLabel={h.name} onPress={() => router.push({ pathname: '/house/[id]', params: { id: h.id } })} style={styles.house}>
              <Media source={h.cover} scrim style={{ height: 96 }}>
                <View style={styles.near}>
                  <DarkPill icon={h.access === 'free' ? 'globe' : h.access === 'paid' ? 'crown' : 'lock'}>{h.access === 'free' ? 'Free' : h.access === 'paid' ? 'Paid' : 'Private'}</DarkPill>
                </View>
              </Media>
              <View style={styles.personBody}>
                <Txt weight="bold" numberOfLines={1}>
                  {h.name}
                </Txt>
                <View style={[styles.nameRow, { gap: 6, marginTop: 4 }]}>
                  <AvatarStack people={h.faces.slice(0, 3)} size={20} ring={colors.surface} />
                  <Txt size={12} color={colors.muted}>
                    {h.members}
                  </Txt>
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>

        {forYou.length > 0 && <SectionHeader title="For you" />}
        <View style={styles.masonry}>
          {columns.map((col, i) => (
            <View key={i} style={styles.column}>
              {col.map((item) =>
                item.kind === 'story' ? (
                  <StoryCard key={item.id} item={item} />
                ) : (
                  <Pressable key={item.id} accessible={false} accessibilityLabel={item.person.name} onPress={() => openUser(item.person.id)} style={styles.profileCard}>
                    <Txt size={11} weight="bold" color={colors.muted} style={{ letterSpacing: 0.6 }}>
                      SUGGESTED
                    </Txt>
                    <Media source={item.person.avatar ?? item.person.photo} style={styles.profilePhoto} iconSize={34} />
                    <View style={styles.nameRow}>
                      <Txt weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                        {item.person.name}
                      </Txt>
                      {item.person.verified && <VerifiedTick size={13} />}
                    </View>
                    <Txt size={12} color={colors.muted} style={{ textAlign: 'center' }} numberOfLines={1}>
                      {[item.person.job, item.person.nationality].filter(Boolean).join(' · ')}
                    </Txt>
                    <Txt size={12} color={colors.muted} style={{ textAlign: 'center' }}>
                      {item.followedBy}
                    </Txt>
                    <FollowButton on={follows.on(item.person.id)} onPress={() => void follows.toggle(item.person)} />
                  </Pressable>
                ),
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function FollowButton({ on, onPress }: { on: boolean; onPress: () => void }) {
  return <Button label={on ? 'Following' : 'Follow'} variant={on ? 'ghost' : 'light'} size="sm" block onPress={onPress} style={{ marginTop: 8 }} />;
}

function StoryCard({ item }: { item: Extract<ForYouItem, { kind: 'story' }> }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, by ${item.by.name}`}
      onPress={() => openStory(item.storyId)}
      style={[styles.card, { height: item.height }]}>
      <Media source={item.image ?? item.by.photo} clip={clipOf(item.video, item.image)} scrim style={StyleSheet.absoluteFill} />
      <View style={styles.cardTop}>
        {item.isNew && <DarkPill>New</DarkPill>}
        {item.video && <DarkPill icon="play">Video</DarkPill>}
      </View>
      <View style={styles.cardBottom}>
        <Txt size={16} weight="display" color={colors.white} style={{ lineHeight: 20 }}>
          {item.title}
        </Txt>
        <View style={styles.by}>
          <PersonAvatar person={item.by} size={20} ring="transparent" />
          <Txt size={12} color="rgba(255,255,255,0.85)">
            {item.by.name}
          </Txt>
        </View>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  stories: { gap: 12, paddingHorizontal: gutter, paddingTop: 6, paddingBottom: 4 },
  story: { width: 68, alignItems: 'center', gap: 6 },
  ring: { width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center' },
  ringPlain: { width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center' },
  guestFace: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  addBadge: { position: 'absolute', right: 0, bottom: 0, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.yellow, borderWidth: 2, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  people: { gap: 10, paddingHorizontal: gutter },
  house: { width: 200, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface },
  person: { width: 148, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface },
  near: { position: 'absolute', left: 8, top: 8 },
  personBody: { padding: 10, paddingBottom: 12, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  masonry: { flexDirection: 'row', gap: 8, paddingHorizontal: 12 },
  column: { flex: 1, gap: 8 },
  card: { borderRadius: radius.md, overflow: 'hidden' },
  cardTop: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 6 },
  cardBottom: { position: 'absolute', left: 10, right: 10, bottom: 10 },
  by: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  profileCard: { borderRadius: radius.md, backgroundColor: colors.surface, padding: 14, alignItems: 'center', gap: 4 },
  profilePhoto: { width: 84, height: 84, borderRadius: 42, marginVertical: 4 },
}));
