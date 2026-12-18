import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { PhotoViewer, VideoMark, type Slide } from '@/components/photos';
import { RankBadges } from '@/components/rank-badges';
import { Button, Coin, IconButton, Media, PremiumBadge, Star, STAR_COLOR, Txt, VerifiedTick } from '@/components/ui';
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

      <ScrollView showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <PullRefresh
            onRefresh={() => {
              refreshMe();
              return Promise.all([profile.refetch(), wallet.refetch()]);
            }}
          />
        }>
        <View style={styles.profile}>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit your photo and profile" onPress={() => router.push('/edit-profile')} style={styles.photoRing}>
            <Media source={me.photo ?? me.avatar} style={styles.photo} iconSize={44} />
            <View style={styles.editBadge}>
              <Icon name="pencil" size={15} color={colors.bg} strokeWidth={2.2} />
            </View>
          </Pressable>
          <View style={styles.nameRow}>
            <Txt size={22} weight="display">
              {me.name}
            </Txt>
            {me.verified && <VerifiedTick size={18} />}
            {me.premium && <PremiumBadge size={18} />}
          </View>
          {!!(me.job || placeOf(me)) && (
            <Txt size={13} color={colors.muted}>
              {[me.job, me.nationality, placeOf(me)].filter(Boolean).join(' · ')}
            </Txt>
          )}
          {!!me.bio && (
            <Txt size={13} style={{ textAlign: 'center', lineHeight: 19, maxWidth: 300 }}>
              {me.bio}
            </Txt>
          )}
          <View style={styles.badges}>
            <LevelChip label={`Lv ${me.level ?? 1}`} note="Gifting" color={colors.yellow} />
            <LevelChip label={`Charm ${me.charm ?? 1}`} note="Gold" color={STAR_COLOR} />
          </View>
          <RankBadges userId={me.id} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <Button label="Edit profile" variant="ghost" size="sm" onPress={() => router.push('/edit-profile')} />
            <Button label="Go live" variant="ghost" size="sm" icon="video" onPress={() => router.push('/go-live')} />
          </View>
        </View>

        <PhotoStrip photos={(me.photos ?? []).map((p) => ({ url: p.url, video: p.video }))} />

        <View style={styles.stats}>
          <Stat value={p?.followers ?? me.followers ?? '0'} label="Followers" onPress={() => router.push('/connections')} />
          <View style={styles.divider} />
          <Stat value={compact(me.followingCount)} label="Following" onPress={() => router.push({ pathname: '/connections', params: { tab: 'following' } })} />
          <View style={styles.divider} />
          <Stat value={compact(me.starsTotal ?? 0)} label="Gold earned" onPress={() => router.push({ pathname: '/wallet', params: { tab: 'Earnings' } })} />
        </View>

        <View style={styles.wallet}>
          <Pressable style={{ flex: 1, gap: 4 }} onPress={() => router.push('/wallet')}>
            <Txt size={12} weight="semibold" color={colors.muted}>
              Coins
            </Txt>
            <View style={styles.row}>
              <Coin size={22} />
              <Txt size={22} weight="display">
                {me.coins.toLocaleString()}
              </Txt>
            </View>
          </Pressable>
          <View style={[styles.divider, { height: 44 }]} />
          <Pressable style={{ flex: 1, gap: 4, paddingLeft: 12 }} onPress={() => router.push({ pathname: '/wallet', params: { tab: 'Earnings' } })}>
            <Txt size={12} weight="semibold" color={colors.muted}>
              Gold to cash out
            </Txt>
            <View style={styles.row}>
              <Star size={22} />
              <Txt size={22} weight="display">
                {me.stars.toLocaleString()}
              </Txt>
            </View>
            {!!w && (
              <Txt size={11} color={colors.muted}>
                ≈ ₦{Math.round(me.stars * w.starValue).toLocaleString()} · today +{w.earnings.today.toLocaleString()}
              </Txt>
            )}
          </Pressable>
        </View>

        {seenCount > 0 && (
          <Pressable accessibilityRole="button" onPress={() => router.push('/visitors')} style={styles.visitors}>
            <View style={styles.row}>
              {seen.length
                ? seen.slice(0, 3).map((v, i) => (
                    <View key={v.person.id} style={[styles.blurFace, i > 0 && { marginLeft: -10 }]}>
                      <Image source={v.person.avatar ?? undefined} style={StyleSheet.absoluteFill} contentFit="cover" />
                    </View>
                  ))
                : Array.from({ length: Math.min(seenCount, 3) }, (_, i) => <View key={i} style={[styles.blurFace, i > 0 && { marginLeft: -10 }]} />)}
            </View>
            <View style={{ flex: 1 }}>
              <Txt weight="bold">
                {seenCount} {seenCount === 1 ? 'person' : 'people'} viewed your profile
              </Txt>
              <Txt size={12} color={colors.muted}>
                {visitors.data?.locked ? 'See who with Premium' : 'See who stopped by'}
              </Txt>
            </View>
            <Icon name="chevron" size={16} color={colors.muted} />
          </Pressable>
        )}

        <View style={styles.sectionHead}>
          <Txt size={17} weight="display">
            Moments
          </Txt>
          <Txt size={13} weight="semibold" color={colors.muted}>
            {p?.moments.length ?? 0} posts
          </Txt>
        </View>
        <View style={styles.moments}>
          <Pressable accessibilityRole="button" accessibilityLabel="Add a story" onPress={postStory} style={[styles.addMoment, { width: tile, height: tile * 1.3 }]}>
            <View style={styles.plus}>
              <Icon name="plus" size={18} color={colors.onYellow} strokeWidth={2.6} />
            </View>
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

        <View style={styles.menu}>
          <MenuRow icon="wallet" label="Wallet and earnings" note={w ? `${compact(w.earnings.month)} Gold this month` : undefined} to="/wallet" />
          <MenuRow icon="calendar" label="My events and tickets" note={upcoming ? `${upcoming} upcoming` : undefined} to="/tickets" />
          <MenuRow icon="trophy" label="Rankings" to="/rankings" />
          {!me.verified && <MenuRow icon="verified" label="Get verified" note="Two selfies for the blue tick" to="/verify" />}
          <MenuRow icon="crown" label="Premium" note={me.premium ? 'Active' : 'Unlimited chats and more'} to="/premium" />
          <MenuRow icon="settings" label="Settings and privacy" to="/settings" last />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function LevelChip({ label, note, color }: { label: string; note: string; color: string }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={[styles.status, { borderWidth: 1, borderColor: color }]}>
      <Txt size={12} weight="bold" color={color}>
        {label}
      </Txt>
      <Txt size={11} color={colors.muted}>
        {note}
      </Txt>
    </View>
  );
}

function Stat({ value, label, onPress }: { value: string; label: string; onPress?: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Txt size={18} weight="display">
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
  strip: { gap: 8, paddingHorizontal: gutter, paddingTop: 18 },
  stripPhoto: { width: 76, height: 100, borderRadius: radius.md, backgroundColor: colors.surface },
  stripAdd: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  profile: { alignItems: 'center', gap: 6, paddingHorizontal: gutter },
  photoRing: { padding: 3, borderRadius: 54, borderWidth: 2, borderColor: colors.yellow, marginBottom: 6 },
  photo: { width: 96, height: 96, borderRadius: 48 },
  editBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.text,
    borderWidth: 3,
    borderColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 4 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.surface },
  stats: { flexDirection: 'row', alignItems: 'center', marginHorizontal: gutter, marginTop: 20, paddingVertical: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  divider: { width: StyleSheet.hairlineWidth, height: 28, backgroundColor: colors.line },
  wallet: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: gutter, marginTop: 10, padding: 16, borderRadius: radius.md, backgroundColor: colors.surface },
  visitors: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: gutter, marginTop: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  blurFace: { width: 30, height: 30, borderRadius: 15, overflow: 'hidden', borderWidth: 2, borderColor: colors.surface, backgroundColor: colors.surface2 },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: gutter, paddingTop: 22, paddingBottom: 10 },
  moments: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingHorizontal: gutter },
  addMoment: { borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, alignItems: 'center', justifyContent: 'center', gap: 6 },
  plus: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' },
  menu: { marginHorizontal: gutter, marginTop: 16, borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 52 },
  menuLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
}));
