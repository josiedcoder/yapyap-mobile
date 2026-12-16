import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { AvatarStack, Button, Coin, DarkPill, Empty, Header, Media, PersonAvatar, PremiumBadge, Sheet, Txt, VerifiedTick } from '@/components/ui';
import { DetailSkeleton } from '@/components/skeleton';
import { api, ApiError, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { report } from '@/lib/report';
import { useSession } from '@/lib/session';
import type { YapEvent } from '@/lib/types';
import { gutter, radius } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

export default function EventScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, requireAuth } = useSession();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['event', id], queryFn: () => api<YapEvent>(`/events/${id}`) });
  const insets = useSafeAreaInsets();
  const [buying, setBuying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const e = query.data;

  if (!e) {
    return (
      <SafeAreaView style={styles.screen}>
        <Header />
        {query.isError ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Empty icon="calendar" title="Can’t open this event" note={errorMessage(query.error)} />
          </View>
        ) : (
          <DetailSkeleton cover={240} />
        )}
      </SafeAreaView>
    );
  }
  const free = !e.price && !e.coins;
  const have = e.isGoing;
  const started = new Date(e.startsAt).getTime() < openedAt;
  const cta = e.isHost
    ? 'Share your event'
    : have
      ? e.online
        ? started
          ? 'Join now'
          : 'Join when it starts'
        : 'View ticket'
      : free
        ? e.online
          ? 'Remind me · Free'
          : 'RSVP · Free'
        : e.coins
          ? `Get ticket · ${e.coins}`
          : `RSVP · ${e.price} at the door`;

  const refresh = () => {
    void query.refetch();
    void qc.invalidateQueries({ queryKey: ['events'] });
    void qc.invalidateQueries({ queryKey: ['tickets'] });
  };
  const rsvp = async () => {
    if (!requireAuth(e.coins ? 'get tickets' : 'RSVP')) return;
    setBusy(true);
    try {
      await api(`/events/${e.id}/rsvp`, { method: 'POST' });
      haptics.success();
      setBuying(false);
      refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'not_enough_coins') {
        setBuying(false);
        Alert.alert('Not enough coins', `This ticket is ${e.coins} coins.`, [
          { text: 'Not now', style: 'cancel' },
          { text: 'Top up', onPress: () => router.push('/wallet') },
        ]);
      } else Alert.alert('Tickets', errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const cancel = () =>
    Alert.alert('Cancel your RSVP?', undefined, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel RSVP',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/events/${e.id}/rsvp`, { method: 'DELETE' });
            refresh();
          } catch (err) {
            Alert.alert('Tickets', errorMessage(err));
          }
        },
      },
    ]);
  const share = () => void Share.share({ message: `${e.title} · ${e.when}. Join me on YapLive.` });
  const primary = () => {
    if (e.isHost) share();
    else if (have) {
      if (e.online) router.push({ pathname: '/user/[id]', params: { id: e.host.id } });
      else router.push('/tickets');
    } else if (e.coins) {
      if (requireAuth('get tickets')) setBuying(true);
    } else void rsvp();
  };

  return (
    <View style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 140 }}>
        <Media source={e.image} scrim style={{ height: 300 + insets.top }}>
          <View style={styles.heroFoot}>
            <DarkPill icon={e.online ? 'globe' : 'pin'}>{e.online ? 'Online event' : 'In person'}</DarkPill>
            <Txt size={28} weight="display" color={colors.white} style={{ letterSpacing: -0.5, lineHeight: 32 }}>
              {e.title}
            </Txt>
          </View>
        </Media>

        <View style={styles.body}>
          <Info icon="clock" title={e.when} note={started ? 'Happening now' : 'Times are in your time zone'} />
          <Info icon={e.online ? 'globe' : 'pin'} title={e.place} note={e.online ? `Happens live on ${e.host.name}’s profile` : 'Check the place before you go'} />
          <Info
            icon="ticket"
            title={free ? 'Free' : e.coins ? `${e.coins} coins` : e.price!}
            note={free ? 'Just RSVP' : e.coins ? `Paid in coins, goes to ${e.host.name} as Gold` : 'Paid at the door'}
          />
          {have && e.ticketCode && <Info icon="check" title={`Ticket ${e.ticketCode}`} note="Show this code at the door" />}

          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/user/[id]', params: { id: e.host.id } })} style={styles.host}>
            <PersonAvatar person={e.host} size={44} ring="transparent" />
            <View style={{ flex: 1 }}>
              <Txt size={12} color={colors.muted}>
                Hosted by
              </Txt>
              <View style={styles.nameRow}>
                <Txt weight="bold">{e.host.name}</Txt>
                {e.host.verified && <VerifiedTick size={13} />}
                {e.host.premium && <PremiumBadge size={13} />}
              </View>
              <Txt size={12} color={colors.muted}>
                {[e.host.job, e.host.followers && `${e.host.followers} followers`].filter(Boolean).join(' · ')}
              </Txt>
            </View>
            <Icon name="chevron" size={16} color={colors.muted} />
          </Pressable>

          <Txt size={17} weight="display" style={{ marginTop: 8 }}>
            About
          </Txt>
          <Txt size={14} style={{ lineHeight: 21 }}>
            {e.about || `Join ${e.host.name} for ${e.title}. Come as you are, meet new people, and have a good time.`}
          </Txt>

          <Txt size={17} weight="display" style={{ marginTop: 8 }}>
            Who’s going
          </Txt>
          <View style={styles.going}>
            {e.goingFaces.length > 0 && <AvatarStack people={e.goingFaces} size={34} ring={colors.bg} extra={Math.min(e.going - e.goingFaces.length, 99)} />}
            <Txt size={13} color={colors.muted}>
              {e.going ? `${e.going} going` : 'Be the first to go'}
            </Txt>
          </View>

          {have && !e.coins && <Button label="Cancel my RSVP" variant="ghost" onPress={cancel} />}

          <View style={styles.safety}>
            <Icon name="shield" size={18} color={colors.muted} />
            <Txt size={12} color={colors.muted} style={{ flex: 1, lineHeight: 17 }}>
              {e.online ? 'Online events are moderated. Report anything that feels wrong.' : 'Meeting in person? Go with a friend, stay in public places, and tell someone where you are.'}
            </Txt>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.topBar, { top: insets.top + 6 }]} pointerEvents="box-none">
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.round}>
          <Icon name="back" color={colors.white} />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {!e.isHost && (
            <Pressable accessibilityRole="button" accessibilityLabel="Report event" onPress={() => requireAuth('report an event') && report('event', e.id, 'Report this event')} style={styles.round}>
              <Icon name="flag" color={colors.white} />
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Share" onPress={share} style={styles.round}>
            <Icon name="share" color={colors.white} />
          </Pressable>
        </View>
      </View>

      <SafeAreaView edges={['bottom']} style={styles.footer}>
        <View style={{ flex: 1 }}>
          <Txt size={12} color={colors.muted}>
            {e.when}
          </Txt>
          <Txt weight="bold">{e.isHost ? 'You’re hosting' : have ? 'You’re going' : `${e.going} going`}</Txt>
        </View>
        <Button
          label={busy ? 'One moment…' : cta}
          variant={have || e.isHost ? 'light' : 'primary'}
          leading={!have && !e.isHost && e.coins ? <Coin size={16} inverted /> : undefined}
          disabled={busy}
          onPress={primary}
        />
      </SafeAreaView>

      <Sheet open={buying} onClose={() => setBuying(false)} title="Get tickets">
        <View style={styles.ticketRow}>
          <Media source={e.image} style={{ width: 56, height: 56, borderRadius: 10 }} />
          <View style={{ flex: 1 }}>
            <Txt weight="bold">{e.title}</Txt>
            <Txt size={12} color={colors.muted}>
              {e.when}
            </Txt>
          </View>
        </View>
        <View style={styles.qty}>
          <Txt weight="semibold" style={{ flex: 1 }}>
            1 ticket
          </Txt>
          <View style={styles.nameRow}>
            <Coin size={16} />
            <Txt size={16} weight="bold">
              {(e.coins ?? 0).toLocaleString()}
            </Txt>
          </View>
        </View>
        <Button label={busy ? 'Paying…' : 'Pay with coins'} size="lg" block disabled={busy} onPress={rsvp} />
        <Txt size={12} color={colors.muted} style={{ textAlign: 'center' }}>
          You have {(me?.coins ?? 0).toLocaleString()} coins. {e.host.name} gets {e.coins} Gold.
        </Txt>
      </Sheet>
    </View>
  );
}

function Info({ icon, title, note }: { icon: IconName; title: string; note: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.info}>
      <View style={styles.infoIcon}>
        <Icon name={icon} size={20} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt weight="bold">{title}</Txt>
        <Txt size={12} color={colors.muted}>
          {note}
        </Txt>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  heroFoot: { position: 'absolute', left: gutter, right: gutter, bottom: 16, gap: 8, alignItems: 'flex-start' },
  body: { padding: gutter, gap: 12 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  host: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, marginTop: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  going: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  safety: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, marginTop: 4 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingTop: 12, paddingBottom: 12, backgroundColor: colors.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  ticketRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qty: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
}));
