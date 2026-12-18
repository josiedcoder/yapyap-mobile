import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { PhotoViewer, VideoMark, type Slide } from '@/components/photos';
import { LevelLine } from '@/components/level-cards';
import { RankBadges } from '@/components/rank-badges';
import { Button, Coin, IconButton, Media, PremiumBadge, Star, Txt, VerifiedTick } from '@/components/ui';
import { PullRefresh } from '@/components/pull-refresh';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { postStory } from '@/lib/stories';
import { makeStyles, useColors } from '@/lib/theme';
import { placeOf } from '@/lib/place';
import { clipOf, compact, type Person, type Profile, type Wallet } from '@/lib/types';
import { gutter, radius } from '@/theme';

export default function MeScreen() {
  const { signedIn } = useSession();
  return signedIn ? <MyProfile /> : <GuestMe />;
}

function GuestMe() {
  const colors = useColors();
  const styles = useStyles();
  const { requireAuth } = useSession();
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.top}>
        <IconButton name="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Txt size={15} weight="bold" style={{ flex: 1 }}>
          Guest
        </Txt>
        <IconButton name="settings" label="Settings" onPress={() => router.push('/settings')} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: gutter, gap: 16 }}>
        <View style={[styles.wallet, { flexDirection: 'column', alignItems: 'flex-start', marginHorizontal: 0 }]}>
          <Txt size={22} weight="display">
            You’re looking around
          </Txt>
          <Txt color={colors.muted} style={{ lineHeight: 20 }}>
            Create a free account to chat in lives, send gifts, follow people, go live and earn Gold.
          </Txt>
          <Button label="Sign up free" size="lg" block style={{ marginTop: 6 }} onPress={() => requireAuth()} />
          <Button label="I already have an account" variant="ghost" block onPress={() => router.push({ pathname: '/sign-in', params: { mode: 'signin' } })} />
        </View>
        <View style={[styles.menu, { marginHorizontal: 0 }]}>
          <MenuRow icon="trophy" label="Rankings" to="/rankings" />
          <MenuRow icon="settings" label="Settings" to="/settings" last />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function MyProfile() {
  const colors = useColors();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const tile = (width - gutter * 2 - 8) / 3;
  const { me, refreshMe } = useSession();
  const profile = useQuery({ queryKey: ['profile', me!.id], queryFn: () => api<Profile>(`/users/${me!.id}`) });
  const wallet = useQuery({ queryKey: ['wallet'], queryFn: () => api<Wallet>('/wallet') });
  const visitors = useQuery({ queryKey: ['visitors'], queryFn: () => api<{ locked?: boolean; counts?: { all: number }; visitors: { person: Person }[] }>('/me/visitors') });
  const tickets = useQuery({ queryKey: ['tickets'], queryFn: () => api<{ tickets: unknown[] }>('/tickets') });
  if (!me) return null;
  const p = profile.data;
  const w = wallet.data;
  const seen = visitors.data?.visitors ?? [];
  // Without Premium: just how many.
  const seenCount = visitors.data?.counts?.all ?? seen.length;
  const upcoming = tickets.data?.tickets.length ?? 0;

  const about = [me.job, placeOf(me)].filter(Boolean).join(' · ');

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.top}>
        <IconButton name="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Txt size={15} weight="bold" style={{ flex: 1 }}>
          @{me.handle}
        </Txt>
        <IconButton name="share" label="Share profile" onPress={() => void Share.share({ message: `Find me on YapLive: @${me.handle}` })} />
        <IconButton name="settings" label="Settings" onPress={() => router.push('/settings')} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={
          <PullRefresh
            onRefresh={() => {
              refreshMe();
              return Promise.all([profile.refetch(), wallet.refetch(), visitors.refetch()]);
            }}
          />
        }>
        {/* Who you are */}
        <View style={styles.head}>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit your photo and profile" onPress={() => router.push('/edit-profile')}>
            <Media source={me.photo ?? me.avatar} style={styles.photo} iconSize={36} />
          </Pressable>
          <View style={styles.stats}>
            <Stat value={p?.followers ?? me.followers ?? '0'} label="Followers" onPress={() => router.push('/connections')} />
            <Stat value={compact(me.followingCount)} label="Following" onPress={() => router.push({ pathname: '/connections', params: { tab: 'following' } })} />
            <Stat value={compact(seenCount)} label="Views" onPress={() => router.push('/visitors')} />
          </View>
        </View>
        <View style={styles.about}>
          <View style={styles.nameRow}>
            <Txt size={18} weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
              {me.name}
            </Txt>
            {me.verified && <VerifiedTick size={16} />}
            {me.premium && <PremiumBadge size={16} />}
          </View>
          {!!about && (
            <Txt size={13} color={colors.muted}>
              {about}
            </Txt>
          )}
          {!!me.bio && (
            <Txt size={14} style={{ lineHeight: 20, marginTop: 4 }}>
              {me.bio}
            </Txt>
          )}
        </View>
        <View style={styles.actions}>
          <Button label="Edit profile" variant="ghost" size="sm" style={{ flex: 1 }} onPress={() => router.push('/edit-profile')} />
          <Button label="Go live" variant="ghost" size="sm" icon="video" style={{ flex: 1 }} onPress={() => router.push('/go-live')} />
        </View>
        <View style={{ paddingHorizontal: gutter, paddingTop: 14, gap: 10 }}>
          <LevelLine coinsSpent={me.coinsSpent ?? 0} goldEarned={me.starsTotal ?? 0} />
          <RankBadges userId={me.id} align="start" />
        </View>

        {/* Photos */}
        <SectionHead title="Photos" note={`${me.photos?.length ?? 0}/9`} />
        <PhotoStrip photos={(me.photos ?? []).map((p) => ({ url: p.url, video: p.video }))} />

        {/* Money */}
        <SectionHead title="Balance" note={w ? `${compact(w.earnings.month)} Gold this month` : undefined} />
        <View style={styles.card}>
          <Pressable accessibilityRole="button" style={styles.balance} onPress={() => router.push('/wallet')}>
            <Coin size={18} />
            <View style={{ flex: 1 }}>
              <Txt weight="bold">{me.coins.toLocaleString()}</Txt>
              <Txt size={11} color={colors.muted}>
                Coins
              </Txt>
            </View>
          </Pressable>
          <View style={styles.divider} />
          <Pressable accessibilityRole="button" style={styles.balance} onPress={() => router.push({ pathname: '/wallet', params: { tab: 'Earnings' } })}>
            <Star size={18} />
            <View style={{ flex: 1 }}>
              <Txt weight="bold">{me.stars.toLocaleString()}</Txt>
              <Txt size={11} color={colors.muted} numberOfLines={1}>
                {w ? `Gold · ≈ ₦${Math.round(me.stars * w.starValue).toLocaleString()}` : 'Gold'}
              </Txt>
            </View>
          </Pressable>
        </View>

        {/* Everything else */}
        <SectionHead title="More" />
        <View style={styles.menu}>
          <MenuRow icon="eye" label="Profile views" note={seenCount ? (visitors.data?.locked ? `${seenCount} · Premium` : String(seenCount)) : undefined} to="/visitors" />
          <MenuRow icon="calendar" label="Events and tickets" note={upcoming ? `${upcoming} upcoming` : undefined} to="/tickets" />
          <MenuRow icon="trophy" label="Rankings" to="/rankings" />
          {!me.verified && <MenuRow icon="verified" label="Get verified" to="/verify" />}
          <MenuRow icon="crown" label="Premium" note={me.premium ? 'Active' : undefined} to="/premium" last />
        </View>

        {/* Stories */}
        <SectionHead title="Moments" note={`${p?.moments.length ?? 0}`} />
        <View style={styles.moments}>
          <Pressable accessibilityRole="button" accessibilityLabel="Add a story" onPress={postStory} style={[styles.addMoment, { width: tile, height: tile * 1.3 }]}>
            <Icon name="plus" size={22} color={colors.muted} />
            <Txt size={12} weight="semibold" color={colors.muted}>
              Add a story
            </Txt>
          </Pressable>
          {p?.moments.map((m) => (
            <Pressable key={m.id} onPress={() => router.push({ pathname: '/story/[id]', params: { id: me.id } })}>
              <Media source={m.video ? undefined : m.image} clip={clipOf(m.video, m.image)} style={{ width: tile, height: tile * 1.3, borderRadius: 10 }} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function SectionHead({ title, note }: { title: string; note?: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.sectionHead}>
      <Txt size={13} weight="bold" color={colors.muted}>
        {title}
      </Txt>
      {!!note && (
        <Txt size={12} color={colors.muted}>
          {note}
        </Txt>
      )}
    </View>
  );
}

function Stat({ value, label, onPress }: { value: string; label: string; onPress?: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress} style={{ flex: 1, alignItems: 'center', gap: 1 }}>
      <Txt size={17} weight="bold">
        {value}
      </Txt>
      <Txt size={12} color={colors.muted}>
        {label}
      </Txt>
    </Pressable>
  );
}

function MenuRow({ icon, label, note, last, to }: { icon: IconName; label: string; note?: string; last?: boolean; to: Href }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(to)} style={({ pressed }) => [styles.menuRow, !last && styles.menuLine, pressed && { backgroundColor: colors.surface2 }]}>
      <Icon name={icon} color={colors.muted} />
      <Txt weight="semibold" style={{ flex: 1 }}>
        {label}
      </Txt>
      {note && (
        <Txt size={13} color={colors.muted}>
          {note}
        </Txt>
      )}
      <Icon name="chevron" size={16} color={colors.muted} />
    </Pressable>
  );
}

/** Your photos, as others swipe through them. Tap one to see it big, or add more. */
function PhotoStrip({ photos }: { photos: Slide[] }) {
  const colors = useColors();
  const styles = useStyles();
  const [viewing, setViewing] = useState<number | null>(null);
  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {photos.map((s, i) => (
          <Pressable key={`${i}-${s.url}`} accessibilityRole="imagebutton" accessibilityLabel={`Your ${s.video ? 'video' : 'photo'} ${i + 1}. Open it bigger.`} onPress={() => setViewing(i)}>
            {s.video ? <Media clip={{ video: s.url }} style={styles.stripPhoto} iconSize={20} /> : <Image source={s.url} style={styles.stripPhoto} contentFit="cover" transition={150} />}
            {s.video && <VideoMark />}
          </Pressable>
        ))}
        {photos.length < 9 && (
          <Pressable accessibilityRole="button" accessibilityLabel="Add photos" onPress={() => router.push('/edit-profile')} style={[styles.stripPhoto, styles.stripAdd]}>
            <Icon name="plus" size={20} color={colors.muted} />
            <Txt size={11} weight="semibold" color={colors.muted}>
              {photos.length ? 'Add' : 'Add photos'}
            </Txt>
          </Pressable>
        )}
      </ScrollView>
      <PhotoViewer photos={photos} start={viewing} onClose={() => setViewing(null)} />
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  strip: { gap: 8, paddingHorizontal: gutter },
  stripPhoto: { width: 76, height: 100, borderRadius: radius.md, backgroundColor: colors.surface },
  stripAdd: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: gutter, paddingTop: 8 },
  photo: { width: 84, height: 84, borderRadius: 42 },
  stats: { flex: 1, flexDirection: 'row' },
  about: { paddingHorizontal: gutter, paddingTop: 12, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: gutter, paddingTop: 14 },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: gutter, paddingTop: 24, paddingBottom: 10 },
  card: { flexDirection: 'row', alignItems: 'center', marginHorizontal: gutter, borderRadius: radius.md, backgroundColor: colors.surface },
  balance: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  divider: { width: StyleSheet.hairlineWidth, height: 32, backgroundColor: colors.line },
  wallet: { gap: 12, marginHorizontal: gutter, padding: 16, borderRadius: radius.md, backgroundColor: colors.surface },
  moments: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingHorizontal: gutter },
  addMoment: { borderRadius: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, alignItems: 'center', justifyContent: 'center', gap: 6 },
  menu: { marginHorizontal: gutter, borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 50 },
  menuLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
}));
