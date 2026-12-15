import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button, DarkPill, Empty, Header, Media, SectionHeader, Txt } from '@/components/ui';
import { ListSkeleton } from '@/components/skeleton';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { YapEvent } from '@/lib/types';
import { gutter, radius } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

type Ticket = { event: YapEvent; code: string; status: 'Confirmed' | 'Past' };

/** A QR-like grid drawn from the ticket code, so each ticket looks different. Not a real QR code. */
function CodeGrid({ code }: { code: string }) {
  const colors = useColors();
  const styles = useStyles();
  const cells = Array.from({ length: 81 }, (_, i) => (code.charCodeAt(i % code.length) * (i + 7)) % 3 === 0);
  return (
    <View style={styles.qr}>
      {cells.map((on, i) => (
        <View key={i} style={[styles.cell, on && { backgroundColor: colors.bg }]} />
      ))}
    </View>
  );
}

export default function TicketsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  const query = useQuery({ queryKey: ['tickets'], queryFn: () => api<{ tickets: Ticket[] }>('/tickets') });
  const hostingQuery = useQuery({
    queryKey: ['events', 'hosting', me?.id],
    enabled: !!me,
    queryFn: () => api<{ events: YapEvent[] }>(`/events?host=${me!.id}`),
  });
  const all = query.data?.tickets ?? [];
  const upcoming = all.filter((t) => t.status !== 'Past');
  const past = all.filter((t) => t.status === 'Past');
  const hosting = hostingQuery.data?.events ?? [];
  return (
    <SafeAreaView style={styles.screen}>
      <Header title="My events and tickets" />
      <ScrollView showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => (void query.refetch(), void hostingQuery.refetch())} tintColor={colors.muted} />}>
        {hosting.length > 0 && (
          <>
            <SectionHeader title="You’re hosting" />
            <View style={{ gap: 8, paddingHorizontal: gutter }}>
              {hosting.map((e) => (
                <Pressable key={e.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })} style={styles.past}>
                  <Media source={e.image} style={{ width: 52, height: 52, borderRadius: 10 }} />
                  <View style={{ flex: 1 }}>
                    <Txt weight="bold" numberOfLines={1}>
                      {e.title}
                    </Txt>
                    <Txt size={12} color={colors.muted}>
                      {e.when} · {e.going} going
                    </Txt>
                  </View>
                  <Icon name="chevron" size={16} color={colors.muted} />
                </Pressable>
              ))}
            </View>
          </>
        )}
        <SectionHeader title="Upcoming" />
        {query.isPending && <ListSkeleton rows={3} square style={{ paddingTop: 4 }} />}
        {!query.isPending && !upcoming.length && (
          <View style={{ paddingHorizontal: gutter, gap: 12 }}>
            <Empty icon="ticket" title="No tickets yet" note="RSVP to an event and your ticket shows up here." />
            <Button label="Find events" variant="ghost" block onPress={() => router.navigate('/events')} />
          </View>
        )}
        <View style={{ gap: 12, paddingHorizontal: gutter }}>
          {upcoming.map((t) => (
            <Pressable key={t.code} accessibilityRole="button" onPress={() => router.push({ pathname: '/event/[id]', params: { id: t.event.id } })} style={styles.ticket}>
              <Media source={t.event.image} scrim style={styles.ticketTop}>
                <View style={{ position: 'absolute', left: 12, top: 12 }}>
                  <DarkPill icon={t.event.online ? 'globe' : 'pin'}>{t.event.online ? 'Online' : 'In person'}</DarkPill>
                </View>
                <View style={{ position: 'absolute', left: 12, right: 12, bottom: 10 }}>
                  <Txt size={18} weight="display" color={colors.white}>
                    {t.event.title}
                  </Txt>
                  <Txt size={12} color="rgba(255,255,255,0.8)">
                    {t.event.when} · {t.event.place}
                  </Txt>
                </View>
              </Media>
              <View style={styles.perforation}>
                <View style={[styles.notch, { left: -10 }]} />
                <View style={styles.dash} />
                <View style={[styles.notch, { right: -10 }]} />
              </View>
              <View style={styles.ticketFoot}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt size={12} color={colors.muted}>
                    Ticket
                  </Txt>
                  <Txt weight="bold" style={{ letterSpacing: 1 }}>
                    {t.code}
                  </Txt>
                  <View style={styles.status}>
                    <Icon name="check" size={13} color={colors.text} strokeWidth={2.4} />
                    <Txt size={12} weight="semibold">
                      {t.status}
                    </Txt>
                  </View>
                </View>
                {t.event.online ? (
                  <View style={styles.joinNote}>
                    <Txt size={12} color={colors.muted} style={{ textAlign: 'center' }}>
                      Happens live on {t.event.host.name}’s profile
                    </Txt>
                  </View>
                ) : (
                  <CodeGrid code={t.code} />
                )}
              </View>
            </Pressable>
          ))}
        </View>

        {past.length > 0 && <SectionHeader title="Past" />}
        <View style={{ gap: 8, paddingHorizontal: gutter }}>
          {past.map(({ event: e }) => (
            <View key={e.id} style={styles.past}>
              <Media source={e.image} style={{ width: 52, height: 52, borderRadius: 10, opacity: 0.6 }} />
              <View style={{ flex: 1 }}>
                <Txt weight="bold" color={colors.muted}>
                  {e.title}
                </Txt>
                <Txt size={12} color={colors.muted}>
                  {e.date} {e.day} · {e.place}
                </Txt>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  ticket: { borderRadius: radius.lg, backgroundColor: colors.surface, overflow: 'hidden' },
  ticketTop: { height: 150 },
  perforation: { height: 20, justifyContent: 'center' },
  notch: { position: 'absolute', width: 20, height: 20, borderRadius: 10, backgroundColor: colors.bg },
  dash: { marginHorizontal: 16, borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.line },
  ticketFoot: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 16 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  qr: { width: 90, height: 90, padding: 6, borderRadius: 8, backgroundColor: colors.white, flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: 78 / 9, height: 78 / 9 },
  joinNote: { width: 110, padding: 10, borderRadius: 10, backgroundColor: colors.surface2 },
  past: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.surface },
}));
