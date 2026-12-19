import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { PhotoViewer, VideoMark, type Slide } from '@/components/photos';
import { LevelLine } from '@/components/level-cards';
import { BonusCoin } from '@/components/level-badge';
import { useRewards } from '@/lib/rewards';
import { Flag } from '@/components/flag';
import { interestIcon } from '@/data/interests';
import { LinearGradient } from 'expo-linear-gradient';
import { ContactSection } from '@/components/contact';
import { RankBadges } from '@/components/rank-badges';
import { Button, Coin, GOLD, IconButton, Media, PremiumBadge, Star, Txt, VerifiedTick } from '@/components/ui';
import { PullRefresh } from '@/components/pull-refresh';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { postStory } from '@/lib/stories';
import { makeStyles, useColors } from '@/lib/theme';
import { placeOf } from '@/lib/place';
import { clipOf, compact, type Person, type Profile, type Wallet, cached } from '@/lib/types';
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
        <ContactSection inset={false} />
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
  const admin = useQuery({ queryKey: ['admin-summary'], enabled: !!me?.isAdmin, queryFn: () => api<{ pendingVerifications: number; openSupport?: number }>('/admin/summary') });
  const waiting = admin.data?.pendingVerifications ?? 0;
  const supportOpen = admin.data?.openSupport ?? 0;
  if (!me) return null;
  const p = profile.data;
  const w = wallet.data;
  const seen = visitors.data?.visitors ?? [];
  // Without Premium: just how many.
  const seenCount = visitors.data?.counts?.all ?? seen.length;
  const upcoming = tickets.data?.tickets.length ?? 0;

  const place = placeOf(me);
  const cover = me.photo ?? me.avatar;
  const into = me.interests ?? [];

  // What's left to make the profile feel complete, most useful first.
  const todo: { done: boolean; label: string; icon: IconName; to: Href }[] = [
    { done: (me.photos?.length ?? 0) >= 3, label: 'Add at least 3 photos', icon: 'image', to: '/edit-profile' },
    { done: !!me.bio?.trim(), label: 'Write a short bio', icon: 'pencil', to: '/edit-profile' },
    { done: into.length > 0, label: 'Pick what you’re into', icon: 'sparkle', to: '/edit-profile' },
    { done: !!me.job, label: 'Add what you do', icon: 'briefcase', to: '/edit-profile' },
    { done: !!me.verified, label: 'Get the blue tick', icon: 'verified', to: '/verify' },
  ];
  const doneCount = todo.filter((t) => t.done).length + 1; // the photo they added in sign-up
  const strength = Math.round((doneCount / (todo.length + 1)) * 100);
  const nextUp = todo.find((t) => !t.done);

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
        {/* Banner from your own photo, soft and dark, with you in front */}
        <View style={styles.banner}>
          {!!cover && <Image source={cached(cover)} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={40} />}
          <LinearGradient colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.55)']} style={StyleSheet.absoluteFill} />
        </View>
        <View style={styles.head}>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit your photo and profile" onPress={() => router.push('/edit-profile')} style={styles.photoWrap}>
            <Media source={cover} style={styles.photo} iconSize={40} />
            <View style={styles.editBadge}>
              <Icon name="pencil" size={13} color={colors.bg} strokeWidth={2.4} />
            </View>
          </Pressable>
          <View style={styles.nameRow}>
            <Txt size={24} weight="display" numberOfLines={1} style={{ flexShrink: 1 }}>
              {me.name}
            </Txt>
            {me.verified && <VerifiedTick size={18} />}
            {me.premium && <PremiumBadge size={18} />}
          </View>
          {(!!me.job || !!place) && (
            <View style={styles.chips}>
              {!!me.job && (
                <View style={styles.chip}>
                  <Icon name="briefcase" size={13} color={colors.muted} />
                  <Txt size={12} weight="semibold" color={colors.muted}>
                    {me.job}
                  </Txt>
                </View>
              )}
              {!!place && (
                <View style={styles.chip}>
                  {me.country ? <Flag code={me.country} size={13} /> : <Icon name="pin" size={13} color={colors.muted} />}
                  <Txt size={12} weight="semibold" color={colors.muted}>
                    {place}
                  </Txt>
                </View>
              )}
            </View>
          )}
          {!!me.bio && (
            <Txt size={14} style={{ textAlign: 'center', lineHeight: 20, maxWidth: 320, marginTop: 4 }}>
              {me.bio}
            </Txt>
          )}
        </View>

        <View style={styles.stats}>
          <Stat value={p?.followers ?? me.followers ?? '0'} label="Followers" onPress={() => router.push('/connections')} />
          <View style={styles.statLine} />
          <Stat value={compact(me.followingCount)} label="Following" onPress={() => router.push({ pathname: '/connections', params: { tab: 'following' } })} />
          <View style={styles.statLine} />
          <Stat value={compact(me.starsTotal ?? 0)} label="Gold earned" onPress={() => router.push({ pathname: '/wallet', params: { tab: 'Earnings' } })} />
        </View>

        <View style={styles.actions}>
          <Button label="Edit profile" variant="ghost" style={{ flex: 1 }} onPress={() => router.push('/edit-profile')} />
          <Button label="Go live" icon="video" style={{ flex: 1 }} onPress={() => router.push('/go-live')} />
        </View>

        {nextUp && (
          <Pressable accessibilityRole="button" onPress={() => router.push(nextUp.to)} style={({ pressed }) => [styles.strength, pressed && { opacity: 0.85 }]}>
            <View style={styles.strengthTop}>
              <Txt weight="bold" style={{ flex: 1 }}>
                Profile {strength}% done
              </Txt>
              <Txt size={12} color={colors.muted}>
                {doneCount}/{todo.length + 1}
              </Txt>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${strength}%` }]} />
            </View>
            <View style={styles.next}>
              <View style={styles.nextIcon}>
                <Icon name={nextUp.icon} size={16} color={colors.text} />
              </View>
              <Txt size={13} weight="semibold" style={{ flex: 1 }}>
                {nextUp.label}
              </Txt>
              <Icon name="chevron" size={15} color={colors.muted} />
            </View>
          </Pressable>
        )}

        <View style={{ paddingHorizontal: gutter, paddingTop: 14, gap: 10 }}>
          <RewardsEntry />
          <LevelLine coinsSpent={me.coinsSpent ?? 0} xp={me.xp ?? 0} goldEarned={me.starsTotal ?? 0} />
          <RankBadges userId={me.id} align="start" />
        </View>

        {into.length > 0 && (
          <>
            <SectionHead title="Into" action="Edit" onAction={() => router.push('/edit-profile')} />
            <View style={styles.tags}>
              {into.map((t) => (
                <View key={t} style={styles.tag}>
                  <Icon name={interestIcon(t)} size={14} color={colors.muted} />
                  <Txt size={13} weight="semibold">
                    {t}
                  </Txt>
                </View>
              ))}
            </View>
          </>
        )}

        <SectionHead title="Photos" note={`${me.photos?.length ?? 0}/9`} />
        <PhotoStrip photos={(me.photos ?? []).map((p) => ({ url: p.url, video: p.video }))} />

        <SectionHead title="Wallet" />
        <View style={styles.wallet}>
          <LinearGradient colors={[`${GOLD}24`, `${GOLD}05`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={{ flexDirection: 'row' }}>
            <Pressable accessibilityRole="button" style={{ flex: 1, gap: 4 }} onPress={() => router.push('/wallet')}>
              <Txt size={12} color={colors.muted}>
                Coins
              </Txt>
              <View style={styles.row}>
                <Coin size={20} />
                <Txt size={20} weight="display">
                  {me.coins.toLocaleString()}
                </Txt>
              </View>
            </Pressable>
            <Pressable accessibilityRole="button" style={{ flex: 1, gap: 4 }} onPress={() => router.push({ pathname: '/wallet', params: { tab: 'Earnings' } })}>
              <Txt size={12} color={colors.muted}>
                Gold
              </Txt>
              <View style={styles.row}>
                <Star size={20} />
                <Txt size={20} weight="display">
                  {me.stars.toLocaleString()}
                </Txt>
              </View>
            </Pressable>
          </View>
          <View style={styles.walletFoot}>
            <Txt size={12} color={colors.muted} style={{ flex: 1 }}>
              {w ? `≈ ₦${Math.round(me.stars * w.starValue).toLocaleString()} to cash out · ${compact(w.earnings.month)} Gold this month` : ' '}
            </Txt>
            <Button label="Top up" size="sm" icon="plus" onPress={() => router.push('/wallet')} />
          </View>
        </View>

        {me.isAdmin && (
          <Pressable accessibilityRole="button" accessibilityLabel="Admin tools" onPress={() => router.push('/admin')} style={({ pressed }) => [styles.admin, pressed && { backgroundColor: colors.surface2 }]}>
            <View style={styles.adminIcon}>
              <Icon name="shield" size={18} color={colors.text} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt weight="bold">Admin</Txt>
              <Txt size={12} color={colors.muted} numberOfLines={1}>
                {[waiting && `${waiting} blue tick ${waiting === 1 ? 'request' : 'requests'}`, supportOpen && `${supportOpen} support ${supportOpen === 1 ? 'chat' : 'chats'} open`].filter(Boolean).join(' · ') || 'Support, blue ticks and other tools'}
              </Txt>
            </View>
            {waiting + supportOpen > 0 && (
              <View style={styles.adminBadge}>
                <Txt size={12} weight="bold" color="#fff">
                  {waiting + supportOpen}
                </Txt>
              </View>
            )}
            <Icon name="chevron" size={16} color={colors.muted} />
          </Pressable>
        )}

        <View style={styles.tiles}>
          <Tile icon="eye" label="Profile views" value={seenCount ? compact(seenCount) : undefined} note={visitors.data?.locked && seenCount ? 'See who with Premium' : undefined} to="/visitors" />
          <Tile icon="ticket" label="Tickets" value={upcoming ? String(upcoming) : undefined} note={upcoming ? 'Upcoming' : undefined} to="/tickets" />
          <Tile icon="trophy" label="Rankings" to="/rankings" />
          <Tile icon="crown" label="Premium" note={me.premium ? 'Active' : 'Unlimited chats'} to="/premium" />
        </View>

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

        <ContactSection />
      </ScrollView>
    </SafeAreaView>
  );
}

function Tile({ icon, label, value, note, to }: { icon: IconName; label: string; value?: string; note?: string; to: Href }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push(to)} style={({ pressed }) => [styles.tile, pressed && { backgroundColor: colors.surface2 }]}>
      <View style={styles.row}>
        <Icon name={icon} size={18} color={colors.text} />
        {!!value && (
          <Txt size={15} weight="bold" style={{ marginLeft: 'auto' }}>
            {value}
          </Txt>
        )}
      </View>
      <View>
        <Txt weight="semibold">{label}</Txt>
        {!!note && (
          <Txt size={11} color={colors.muted} numberOfLines={1}>
            {note}
          </Txt>
        )}
      </View>
    </Pressable>
  );
}

function SectionHead({ title, note, action, onAction }: { title: string; note?: string; action?: string; onAction?: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.sectionHead}>
      <Txt size={16} weight="bold">
        {title}
      </Txt>
      {!!note && (
        <Txt size={12} color={colors.muted}>
          {note}
        </Txt>
      )}
      {!!action && (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={onAction}>
          <Txt size={13} weight="semibold" color={colors.muted}>
            {action}
          </Txt>
        </Pressable>
      )}
    </View>
  );
}

function Stat({ value, label, onPress }: { value: string; label: string; onPress?: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Txt size={19} weight="display">
        {value}
      </Txt>
      <Txt size={12} color={colors.muted}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** The way into daily rewards: today's check-in or what's waiting to be collected. */
function RewardsEntry() {
  const styles = useStyles();
  const colors = useColors();
  const rewards = useRewards();
  const r = rewards.data;
  const ready = r?.ready ?? 0;
  const note = !r
    ? 'Check in, finish tasks, collect bonus coins'
    : !r.checkIn.done
      ? `Check in for day ${r.checkIn.today} · +${r.checkIn.rewards[r.checkIn.today - 1]} bonus coins`
      : ready
        ? `${ready} ${ready === 1 ? 'reward' : 'rewards'} ready to collect`
        : r.checkIn.streak > 1
          ? `🔥 ${r.checkIn.streak}-day streak · more tasks waiting`
          : 'More tasks waiting today';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Daily rewards" onPress={() => router.push('/rewards')} style={({ pressed }) => [styles.rewards, pressed && { opacity: 0.85 }]}>
      <LinearGradient colors={['#3DDC9733', '#FFD21F14']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.rewardsIcon}>
        <Icon name="gift" size={20} color={colors.onYellow} />
        {ready > 0 && <View style={styles.rewardsDot} />}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight="bold">Daily rewards</Txt>
        <Txt size={12} color={colors.muted} numberOfLines={1}>
          {note}
        </Txt>
      </View>
      {r ? (
        <View style={styles.row}>
          <BonusCoin size={16} />
          <Txt size={14} weight="bold">
            {r.bonusCoins.toLocaleString()}
          </Txt>
        </View>
      ) : null}
      <Icon name="chevron" size={15} color={colors.muted} />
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
            {s.video ? <Media clip={{ video: s.url }} style={styles.stripPhoto} iconSize={20} /> : <Image source={cached(s.url)} style={styles.stripPhoto} contentFit="cover" transition={150} />}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  banner: { height: 112, marginHorizontal: gutter, marginTop: 4, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface },
  head: { alignItems: 'center', gap: 6, paddingHorizontal: gutter, marginTop: -54 },
  photoWrap: { padding: 4, borderRadius: 58, backgroundColor: colors.bg, marginBottom: 4 },
  photo: { width: 104, height: 104, borderRadius: 52 },
  editBadge: { position: 'absolute', right: 6, bottom: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.text, borderWidth: 3, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 26, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.surface },
  stats: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, paddingTop: 18 },
  statLine: { width: StyleSheet.hairlineWidth, height: 26, backgroundColor: colors.line },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: gutter, paddingTop: 16 },
  strength: { marginHorizontal: gutter, marginTop: 14, padding: 14, gap: 10, borderRadius: radius.md, backgroundColor: colors.surface },
  strengthTop: { flexDirection: 'row', alignItems: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surface2, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.yellow },
  next: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nextIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: gutter },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.surface },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: gutter, paddingTop: 26, paddingBottom: 12 },
  wallet: { gap: 14, marginHorizontal: gutter, padding: 16, borderRadius: radius.lg, borderWidth: 1, borderColor: `${GOLD}33`, overflow: 'hidden', backgroundColor: colors.surface },
  walletFoot: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: gutter, paddingTop: 10 },
  admin: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: gutter, marginTop: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  rewards: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: '#3DDC9744', backgroundColor: colors.surface, overflow: 'hidden' },
  rewardsIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.yellow },
  rewardsDot: { position: 'absolute', top: -3, right: -3, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.surface, backgroundColor: colors.live },
  adminIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  adminBadge: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: colors.live, alignItems: 'center', justifyContent: 'center' },
  tile: { width: '48.8%', gap: 14, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  moments: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingHorizontal: gutter },
  addMoment: { borderRadius: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, alignItems: 'center', justifyContent: 'center', gap: 6 },
  menu: { marginHorizontal: gutter, borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 50 },
  menuLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
}));
