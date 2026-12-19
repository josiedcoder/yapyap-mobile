import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { ProfilePhotos } from '@/components/photos';
import { PlayInviteSheet } from '@/components/play-invite';
import { RankBadges } from '@/components/rank-badges';
import { LevelBadge } from '@/components/level-badge';
import { Button, Empty, Header, ListRow, LiveBadge, Media, PremiumBadge, SampleTag, Sheet, Star, Tag, Txt, UnderlineTabs, VerifiedTick } from '@/components/ui';
import { DetailSkeleton } from '@/components/skeleton';
import { api, errorMessage } from '@/lib/api';
import { openChat } from '@/lib/chat';
import { haptics } from '@/lib/haptics';
import { report } from '@/lib/report';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import { placeOf } from '@/lib/place';
import { nationalityCode } from '@/data/countries';
import { Flag } from '@/components/flag';
import { clipOf, seenText, type Profile } from '@/lib/types';
import { gutter, radius } from '@/theme';

const tabs = ['Moments', 'Events', 'Houses'] as const;
type Tab = (typeof tabs)[number];

export default function UserScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { id, via } = useLocalSearchParams<{ id: string; via?: string }>();
  const { requireAuth, refreshMe, me } = useSession();
  const qc = useQueryClient();
  const key = ['user', id];
  const query = useQuery({ queryKey: key, queryFn: () => api<Profile>(`/users/${encodeURIComponent(id)}${via ? `?via=${encodeURIComponent(via)}` : ''}`) });
  const p = query.data;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('Moments');
  const [menu, setMenu] = useState(false);
  const [playWith, setPlayWith] = useState(false);
  const tile = (width - gutter * 2 - 8) / 3;

  if (!p) {
    return (
      <View style={styles.screen}>
        {query.isError ? (
          <>
            <View style={{ paddingTop: insets.top }}>
              <Header />
            </View>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
              <Empty icon="user" title="Can’t open this profile" note={errorMessage(query.error)} />
            </View>
          </>
        ) : (
          <>
            <DetailSkeleton cover={420 + insets.top} />
            <View style={{ position: 'absolute', left: 0, right: 0, top: insets.top }}>
              <Header />
            </View>
          </>
        )}
      </View>
    );
  }
  const person = p.person;
  const set = (patch: Partial<Profile>) => qc.setQueryData<Profile>(key, (old) => (old ? { ...old, ...patch } : old));

  const follow = async () => {
    if (!requireAuth(`follow ${person.name}`)) return;
    const next = !p.isFollowing;
    haptics.tap();
    set({ isFollowing: next });
    try {
      await api(`/users/${person.id}/follow`, { method: next ? 'POST' : 'DELETE' });
      void query.refetch();
      void refreshMe();
    } catch (e) {
      set({ isFollowing: !next });
      Alert.alert('Follow', errorMessage(e));
    }
  };
  const message = (gift = false) => {
    if (!requireAuth(`message ${person.name}`)) return;
    void openChat(person.id, gift);
  };
  const share = () => {
    setMenu(false);
    void Share.share({ message: `${person.name} (@${person.handle}) is on YapLive. Come watch their lives.` });
  };
  const block = () => {
    setMenu(false);
    if (!requireAuth('block someone')) return;
    if (p.blocked) {
      void api(`/users/${person.id}/block`, { method: 'DELETE' }).then(() => set({ blocked: false }));
      return;
    }
    Alert.alert(`Block ${person.name}?`, 'They won’t be able to message you or see your lives, and you’ll stop following each other.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block',
        style: 'destructive',
        onPress: async () => {
          haptics.warning();
          try {
            await api(`/users/${person.id}/block`, { method: 'POST' });
            set({ blocked: true, isFollowing: false });
            void qc.invalidateQueries({ queryKey: ['conversations'] });
          } catch (e) {
            Alert.alert('Block', errorMessage(e));
          }
        },
      },
    ]);
  };

  /** Admin: give or take away the blue tick. They get a notification when it's given. */
  const setTick = () => {
    setMenu(false);
    const give = !person.verified;
    Alert.alert(give ? `Give ${person.name} a blue tick?` : `Remove ${person.name}'s blue tick?`, give ? 'They get a notification, and they can host events in person.' : 'They can ask for it again from Get verified.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: give ? 'Give tick' : 'Remove tick',
        style: give ? 'default' : 'destructive',
        onPress: async () => {
          try {
            await api(`/admin/users/${person.id}/verified`, { method: 'POST', body: { verified: give } });
            haptics.success();
            set({ person: { ...person, verified: give } });
            void qc.invalidateQueries({ queryKey: key });
          } catch (e) {
            Alert.alert('Blue tick', errorMessage(e));
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <ProfilePhotos
          photos={p.gallery ?? (p.photos ?? [person.photo ?? person.avatar]).filter((u): u is string => !!u).map((url) => ({ url }))}
          height={420 + insets.top}
          actions={
            !p.isMe && !p.blocked ? (
              <>
                <PhotoAction icon={p.isFollowing ? 'check' : 'plus'} label={p.isFollowing ? 'Following' : 'Follow'} filled={!p.isFollowing} onPress={follow} />
                <PhotoAction icon="inbox" label="Message" onPress={() => message()} />
                <PhotoAction icon="more" label="More" onPress={() => setMenu(true)} />
              </>
            ) : undefined
          }>
          <View style={styles.photoFoot}>
            {p.liveId && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Watch ${person.name}'s live`}
                onPress={() => router.push({ pathname: '/live/[id]', params: { id: p.liveId! } })}
                style={styles.livePill}>
                <LiveBadge />
                <Txt size={13} weight="semibold" color={colors.white}>
                  Live now
                </Txt>
                <Txt size={13} weight="bold" color={colors.white}>
                  Watch
                </Txt>
              </Pressable>
            )}
            <View style={styles.nameRow}>
              <Txt size={30} weight="display" color={colors.white} style={{ letterSpacing: -0.6, flexShrink: 1 }} numberOfLines={1}>
                {person.name}
              </Txt>
              {person.verified && <VerifiedTick size={20} />}
              {person.premium && <PremiumBadge size={20} />}
              {person.demo && <SampleTag size={13} />}
            </View>
            <View style={styles.tagRow}>
              <Txt size={13} color="rgba(255,255,255,0.8)">
                @{person.handle}
              </Txt>
              {!!person.level && <LevelBadge level={person.level} size="md" />}
              {p.followsYou && <Tag>Follows you</Tag>}
              {!!p.pk?.wins && <Tag>{p.pk.streak > 1 ? `🔥 ${p.pk.streak} PK wins in a row` : `${p.pk.wins} PK win${p.pk.wins === 1 ? '' : 's'}`}</Tag>}
            </View>
            {!p.isMe && !!seenText(person) && (
              <View style={styles.seenRow}>
                {person.online && <View style={styles.seenDot} />}
                <Txt size={12} weight="semibold" color={person.online ? '#4ADE80' : 'rgba(255,255,255,0.75)'}>
                  {seenText(person)}
                </Txt>
              </View>
            )}
          </View>
        </ProfilePhotos>

        <View style={styles.body}>
          <RankBadges userId={person.id} align="start" />
          <View style={styles.facts}>
            {!!person.job && <Fact icon="sparkle" text={person.job} />}
            {!!person.nationality && <Fact icon="globe" flag={nationalityCode(person.nationality)} text={person.nationality} />}
            {!!placeOf(person) && <Fact icon="pin" text={placeOf(person)!} />}
          </View>
          {!!p.bio && (
            <Txt size={14} style={{ lineHeight: 20 }}>
              {p.bio}
            </Txt>
          )}
          <Txt size={12} color={colors.muted}>
            Speaks {p.languages} · {p.joined}
          </Txt>
          <View style={styles.stats}>
            <Stat value={p.followers} label="Followers" onPress={() => router.push({ pathname: '/connections', params: { id: person.id, tab: 'Followers' } })} />
            <Stat value={p.following} label="Following" onPress={() => router.push({ pathname: '/connections', params: { id: person.id, tab: 'Following' } })} />
            <Stat value={p.starsEarned} label="Gold earned" star />
          </View>

          {p.isMe ? (
            <Button label="Edit profile" variant="ghost" icon="edit" onPress={() => router.push('/edit-profile')} />
          ) : p.blocked ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label={`Unblock ${person.name}`} variant="ghost" onPress={block} style={{ flex: 1 }} />
              <Pressable accessibilityRole="button" accessibilityLabel="More" onPress={() => setMenu(true)} style={styles.square}>
                <Icon name="more" />
              </Pressable>
            </View>
          ) : null}
        </View>

        <UnderlineTabs options={tabs} value={tab} onChange={setTab} />

        {tab === 'Moments' &&
          (p.moments.length ? (
            <View style={styles.grid}>
              {p.moments.map((m) => (
                <Media key={m.id} source={m.image} clip={clipOf(m.video, m.image)} style={{ width: tile, height: tile * 1.35, borderRadius: 10 }}>
                  {m.video && (
                    <View style={{ position: 'absolute', left: 6, bottom: 6 }}>
                      <Icon name="play" size={16} color={colors.white} />
                    </View>
                  )}
                </Media>
              ))}
            </View>
          ) : (
            <Empty icon="image" title="No moments yet" note={`Stories ${person.name} posts show up here.`} />
          ))}

        {tab === 'Events' &&
          (p.events.length ? (
            <View style={styles.list}>
              {p.events.map((e) => (
                <Pressable key={e.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })} style={styles.card}>
                  <Media source={e.image} style={styles.thumb} iconSize={22} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt size={12} weight="bold" color={colors.muted}>
                      {e.when.toUpperCase()}
                    </Txt>
                    <Txt weight="bold" numberOfLines={1}>
                      {e.title}
                    </Txt>
                    <Txt size={12} color={colors.muted} numberOfLines={1}>
                      {e.going} going · {e.online ? 'Online' : e.place}
                    </Txt>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : (
            <Empty icon="calendar" title="No events coming up" note={`When ${person.name} hosts an event, it shows here.`} />
          ))}

        {tab === 'Houses' &&
          (p.houses.length ? (
            <View style={styles.list}>
              {p.houses.map((h) => (
                <Pressable key={h.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/house/[id]', params: { id: h.id } })} style={styles.card}>
                  <Media source={h.cover} style={styles.thumb} iconSize={22} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt weight="bold" numberOfLines={1}>
                      {h.name}
                    </Txt>
                    <Txt size={12} color={colors.muted}>
                      {h.host.id === person.id ? 'Host' : 'Member'} · {h.members} members
                    </Txt>
                  </View>
                  <Tag>{h.access === 'free' ? 'Free' : h.access === 'paid' ? 'Paid' : 'Private'}</Tag>
                </Pressable>
              ))}
            </View>
          ) : (
            <Empty icon="house" title="No houses yet" />
          ))}
      </ScrollView>

      {/* Floating controls over the photo, kept clear of the notch. */}
      <View style={[styles.topBar, { top: insets.top + 6 }]} pointerEvents="box-none">
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.round}>
          <Icon name="back" color={colors.white} />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {!p.isMe && !p.blocked && !person.demo && (
            <Pressable accessibilityRole="button" accessibilityLabel="Send a gift" onPress={() => message(true)} style={styles.round}>
              <Icon name="gift" color={colors.white} />
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Share" onPress={share} style={styles.round}>
            <Icon name="share" color={colors.white} />
          </Pressable>
        </View>
      </View>

      <Sheet open={menu} onClose={() => setMenu(false)}>
        <View style={styles.sheetGroup}>
          <ListRow
            icon="games"
            label="Invite to a game"
            onPress={() => {
              setMenu(false);
              setPlayWith(true);
            }}
            right={null}
          />
          <ListRow icon="share" label="Share profile" onPress={share} right={null} last={!me?.isAdmin} />
          {me?.isAdmin && (
            <ListRow
              icon="verified"
              label={person.verified ? 'Remove blue tick' : 'Give blue tick'}
              sub={person.verified ? 'Admin: they lose the tick' : 'Admin: they get verified and are told'}
              onPress={setTick}
              right={null}
            />
          )}
          {me?.isAdmin && (
            <ListRow
              icon="eyeOff"
              label="Hide from accounts"
              sub="Admin: they won’t see each other"
              onPress={() => {
                setMenu(false);
                router.push({ pathname: '/hide-accounts', params: { id: person.id } });
              }}
              right={null}
              last
            />
          )}
        </View>
        <View style={styles.sheetGroup}>
          <ListRow
            icon="flag"
            label="Report"
            danger
            onPress={() => {
              setMenu(false);
              if (requireAuth('report someone')) report('user', person.id, `Report ${person.name}`);
            }}
            right={null}
          />
          <ListRow icon="block" label={p.blocked ? `Unblock ${person.name}` : `Block ${person.name}`} danger onPress={block} right={null} last />
        </View>
        <Button label="Cancel" variant="ghost" block onPress={() => setMenu(false)} haptic={false} />
      </Sheet>
      <PlayInviteSheet person={playWith ? person : null} onClose={() => setPlayWith(false)} profile={false} />
    </View>
  );
}

/** A round button over the photo with a small label under it. */
function PhotoAction({ icon, label, onPress, filled }: { icon: IconName; label: string; onPress: () => void; filled?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={styles.photoAction}>
      {({ pressed }) => (
        <>
          <View style={[styles.photoActionCircle, filled && { backgroundColor: colors.white, borderColor: colors.white }, pressed && { opacity: 0.7 }]}>
            <Icon name={icon} size={20} color={filled ? '#121212' : colors.white} strokeWidth={2.2} />
          </View>
          <Txt size={10} weight="semibold" color={colors.white} numberOfLines={1} style={styles.photoActionLabel}>
            {label}
          </Txt>
        </>
      )}
    </Pressable>
  );
}

/** A small pill of a fact about them; with a country code, its flag instead of the icon. */
function Fact({ icon, text, flag }: { icon: IconName; text: string; flag?: string | null }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.fact}>
      {flag ? <Flag code={flag} size={15} /> : <Icon name={icon} size={14} color={colors.muted} strokeWidth={2} />}
      <Txt size={12} weight="semibold">
        {text}
      </Txt>
    </View>
  );
}

function Stat({ value, label, onPress, star }: { value: string; label: string; onPress?: () => void; star?: boolean }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" disabled={!onPress} onPress={onPress} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        {star && <Star size={15} />}
        <Txt size={18} weight="display">
          {value}
        </Txt>
      </View>
      <Txt size={12} color={colors.muted}>
        {label}
      </Txt>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  photoFoot: { paddingHorizontal: gutter, gap: 4 },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', maxWidth: '100%', height: 34, paddingLeft: 6, paddingRight: 12, marginBottom: 10, borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.55)' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  body: { paddingHorizontal: gutter, paddingTop: 14, gap: 10 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.surface },
  stats: { flexDirection: 'row', paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.surface, marginTop: 4 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  seenRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  seenDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#4ADE80' },
  photoAction: { alignItems: 'center', gap: 4, width: 50 },
  photoActionCircle: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.35)' },
  photoActionLabel: { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },
  square: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingHorizontal: gutter, paddingTop: 12 },
  list: { gap: 8, paddingHorizontal: gutter, paddingTop: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.surface },
  thumb: { width: 56, height: 56, borderRadius: 10 },
  sheetGroup: { borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
}));
