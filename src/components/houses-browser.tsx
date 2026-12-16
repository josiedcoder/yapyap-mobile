import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { AvatarStack, Button, Chips, Coin, DarkPill, Empty, Field, IconButton, LiveBadge, Media, PersonAvatar, ScreenTitle, SectionHeader, Sheet, Toggle, Txt } from '@/components/ui';
import { ListSkeleton } from '@/components/skeleton';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { pickAndUpload } from '@/lib/pick';
import { useSession } from '@/lib/session';
import type { House } from '@/lib/types';
import { gutter, radius } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

type HouseAccess = House['access'];
const PRICES = [50, 100, 250, 500];

const filters = ['All', 'Public', 'Private', 'Paid'] as const;
type Filter = (typeof filters)[number];
const filterAccess: Record<Filter, HouseAccess | null> = { All: null, Public: 'free', Private: 'private', Paid: 'paid' };

const accessInfo: Record<HouseAccess, { icon: IconName; label: string; note: string }> = {
  free: { icon: 'globe', label: 'Public', note: 'Anyone can join' },
  private: { icon: 'lock', label: 'Private', note: 'People ask, you approve' },
  paid: { icon: 'crown', label: 'Paid', note: 'Members pay coins monthly' },
};

function openHouse(id: string) {
  router.push({ pathname: '/house/[id]', params: { id } });
}

/**
 * Every house you can see: yours first (hosting, then joined), then the rest.
 * Used as the Houses tab (with its title row) and as the Houses sub-tab on Home.
 */
export function HousesBrowser({ bottom = 0, title = false }: { bottom?: number; title?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { signedIn, requireAuth } = useSession();
  const query = useQuery({ queryKey: ['houses'], queryFn: () => api<{ mine: House[]; requests?: House[]; discover: House[] }>('/houses') });
  const [filter, setFilter] = useState<Filter>('All');
  const only = filterAccess[filter];
  // Yours first, like an inbox (live ones, then the latest message), then every other house you can see.
  const mine = (query.data?.mine ?? []).filter((h) => !only || h.access === only);
  const newMessages = mine.reduce((n, h) => n + (h.muted ? 0 : h.unread), 0);
  const others = (query.data?.discover ?? []).filter((h) => !only || h.access === only);
  const requests = (query.data?.requests ?? []).filter((h) => !only || h.access === only);
  const [hidden, setHiddenChoice] = useState(false);
  const [creating, setCreating] = useState(false);
  const [access, setAccess] = useState<HouseAccess>('free');
  const [name, setName] = useState('');
  const [about, setAbout] = useState('');
  const [coins, setCoins] = useState(100);
  const [cover, setCover] = useState<{ key: string; uri: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const startCreate = () => requireAuth('start a house') && setCreating(true);
  const pickCover = async () => {
    try {
      const f = await pickAndUpload('house');
      if (f) setCover({ key: f.key, uri: f.uri });
    } catch (e) {
      Alert.alert('Cover', errorMessage(e));
    }
  };
  const create = async () => {
    setSaving(true);
    try {
      const h = await api<House>('/houses', {
        method: 'POST',
        body: { name: name.trim(), about: about.trim(), access, coins: access === 'paid' ? coins : null, cover: cover?.key ?? null, hidden },
      });
      haptics.success();
      setCreating(false);
      setName('');
      setAbout('');
      setCover(null);
      setHiddenChoice(false);
      void qc.invalidateQueries({ queryKey: ['houses'] });
      openHouse(h.id);
    } catch (e) {
      Alert.alert('New house', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      {title && (
        <ScreenTitle title="Houses">
          <IconButton name="search" label="Search houses" onPress={() => router.push('/search')} />
          <IconButton name="plus" label="Create a house" onPress={startCreate} />
        </ScreenTitle>
      )}
      <Chips options={filters} value={filter} onChange={setFilter} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 + bottom }} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.muted} />}>
        {query.isPending ? (
          <ListSkeleton rows={6} square style={{ paddingTop: 12 }} />
        ) : (
          <>
          {signedIn && <SectionHeader title={newMessages ? `Your houses · ${newMessages} new` : 'Your houses'} action={mine.length ? 'Start one' : undefined} onAction={startCreate} />}
          {signedIn && (
            <View style={styles.cards}>
              {mine.map((h) => (
                <YourHouse key={h.id} h={h} />
              ))}
              {!mine.length && (
                <Pressable accessibilityRole="button" onPress={startCreate} style={styles.create}>
                  <View style={styles.createIcon}>
                    <Icon name="plus" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt weight="bold">{only ? `No ${filter.toLowerCase()} houses yet` : 'Start your own house'}</Txt>
                    <Txt size={12} color={colors.muted}>
                      A home for your people, with chat, polls and group lives
                    </Txt>
                  </View>
                </Pressable>
              )}
            </View>
          )}
          {signedIn && !!requests.length && <SectionHeader title="Your requests" />}
          {signedIn && !!requests.length && (
            <View style={styles.cards}>
              {requests.map((h) => (
                <RequestCard key={h.id} h={h} onChange={() => void qc.invalidateQueries({ queryKey: ['houses'] })} />
              ))}
            </View>
          )}
          <SectionHeader title={signedIn ? 'More houses' : 'Houses'} />
          <View style={{ gap: 12, paddingHorizontal: gutter }}>
            {others.map((h) => (
              <HouseCard key={h.id} h={h} />
            ))}
            {!others.length && <Empty icon="house" title={only ? `No other ${filter.toLowerCase()} houses` : 'You’re in every house'} note="Start your own and invite your people." />}
          </View>
          </>
        )}
      </ScrollView>

      <Sheet open={creating} onClose={() => setCreating(false)} title="New house">
        <Pressable accessibilityRole="button" accessibilityLabel="Cover photo" onPress={pickCover} style={styles.coverPick}>
          {cover ? (
            <Media source={cover.uri} style={{ width: 56, height: 56, borderRadius: 14 }} />
          ) : (
            <View style={styles.createIcon}>
              <Icon name="image" color={colors.muted} />
            </View>
          )}
          <Txt weight="semibold" color={colors.muted}>
            {cover ? 'Change cover' : 'Add a cover photo'}
          </Txt>
        </Pressable>
        <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Lagos Foodies" maxLength={40} />
        <Field label="What’s it about?" value={about} onChangeText={setAbout} placeholder="Who it’s for and what happens here" maxLength={500} />
        <View style={{ gap: 8 }}>
          <Txt size={12} weight="semibold" color={colors.muted}>
            Who can join
          </Txt>
          {(Object.keys(accessInfo) as HouseAccess[]).map((k) => {
            const on = k === access;
            const a = accessInfo[k];
            return (
              <Pressable
                key={k}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  if (!on) haptics.select();
                  setAccess(k);
                }}
                style={[styles.access, on && { borderColor: colors.text, backgroundColor: colors.surface2 }]}>
                <Icon name={a.icon} color={on ? colors.text : colors.muted} />
                <View style={{ flex: 1 }}>
                  <Txt weight="bold">{a.label}</Txt>
                  <Txt size={12} color={colors.muted}>
                    {a.note}
                  </Txt>
                </View>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.hideRow}>
          <Icon name="eye" color={colors.muted} />
          <View style={{ flex: 1 }}>
            <Txt weight="bold">Hide this house</Txt>
            <Txt size={12} color={colors.muted}>
              Only members see it in Houses and search. Invite people with the link.
            </Txt>
          </View>
          <Toggle value={hidden} onChange={setHiddenChoice} label="Hide this house" />
        </View>
        {access === 'paid' && (
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {PRICES.map((c) => (
              <Pressable key={c} accessibilityRole="button" onPress={() => setCoins(c)} style={[styles.price, c === coins && { backgroundColor: colors.text }]}>
                <Coin size={13} />
                <Txt size={13} weight="bold" color={c === coins ? colors.bg : colors.text}>
                  {c}/mo
                </Txt>
              </Pressable>
            ))}
          </View>
        )}
        <Button label={saving ? 'Creating…' : 'Create house'} size="lg" block disabled={name.trim().length < 3 || saving} onPress={create} />
      </Sheet>
    </View>
  );
}

export function HouseCard({ h }: { h: House }) {
  const colors = useColors();
  const styles = useStyles();
  const a = accessInfo[h.access];
  return (
    <Pressable accessible={false} onPress={() => openHouse(h.id)} style={styles.card}>
      <Media source={h.cover} scrim style={{ height: 130 }}>
        <View style={{ position: 'absolute', left: 10, top: 10 }}>
          <DarkPill icon={a.icon}>{h.access === 'paid' ? `Paid · ${h.coins} coins / month` : a.label}</DarkPill>
        </View>
        <Txt size={20} weight="display" color={colors.white} style={{ position: 'absolute', left: 12, bottom: 10 }}>
          {h.name}
        </Txt>
      </Media>
      <View style={{ padding: 12, gap: 10 }}>
        <Txt size={13} color={colors.muted} style={{ lineHeight: 19 }} numberOfLines={2}>
          {h.about}
        </Txt>
        <View style={styles.cardFoot}>
          {h.faces.length > 0 && <AvatarStack people={h.faces} size={24} ring={colors.surface} />}
          <Txt size={12} color={colors.muted} style={{ flex: 1 }}>
            {h.members} members · {h.online} online
          </Txt>
          <Button
            label={h.requested ? 'Requested' : h.access === 'private' ? 'Ask to join' : 'Join'}
            variant="light"
            size="sm"
            leading={h.access === 'paid' ? <Coin size={14} /> : undefined}
            onPress={() => openHouse(h.id)}
          />
        </View>
      </View>
    </Pressable>
  );
}

/** One of your houses: cover (ringed red when it's live), role, the latest message, who's around, unread. */
/** Your house in Houses: like a chat in an inbox, with your unread messages right on it. */
function YourHouse({ h }: { h: House }) {
  const colors = useColors();
  const styles = useStyles();
  const live = !!h.liveId;
  const a = accessInfo[h.access];
  const preview = h.expired ? [] : (h.unreadPreview ?? []);
  const more = h.unread - preview.length;
  const label = `${h.name}${h.unread ? `, ${h.unread} new` : ''}${live ? ', live now' : ''}${h.muted ? ', muted' : ''}`;
  return (
    <View style={[styles.houseCard, !!h.unread && styles.houseCardNew]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => openHouse(h.id)} style={({ pressed }) => [styles.houseTop, pressed && { opacity: 0.8 }]}>
        <View>
          <View style={[styles.coverRing, live && { borderColor: colors.live }]}>
            <Media source={h.cover} style={styles.cover} iconSize={22} />
          </View>
          {live && (
            <View style={styles.liveTag}>
              <LiveBadge />
            </View>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <View style={styles.nameRow}>
            <Txt size={15} weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
              {h.name}
            </Txt>
            <Icon name={a.icon} size={13} color={colors.muted} strokeWidth={2.2} />
            {h.muted && <Icon name="bell-off" size={13} color={colors.muted} strokeWidth={2.2} />}
            {h.isHost && (
              <View style={styles.host}>
                <Icon name="crown" size={10} color={colors.yellow} strokeWidth={2.4} />
                <Txt size={10} weight="bold" color={colors.yellow}>
                  HOST
                </Txt>
              </View>
            )}
          </View>
          {h.expired ? (
            <Txt size={13} color={colors.alert} numberOfLines={1}>
              Membership ended · renew to read and post
            </Txt>
          ) : (
            !preview.length && (
              <View style={styles.lastRow}>
                {h.lastBy && <PersonAvatar person={h.lastBy} size={16} ring="transparent" />}
                <Txt size={13} color={colors.muted} numberOfLines={1} style={{ flex: 1 }}>
                  {h.last ?? h.about}
                </Txt>
              </View>
            )
          )}
          <View style={styles.meta}>
            <Txt size={11} color={colors.muted}>
              {h.members} members
            </Txt>
            {h.online > 0 && (
              <>
                <View style={styles.greenDot} />
                <Txt size={11} color={colors.muted}>
                  {h.online} online
                </Txt>
              </>
            )}
            {h.hidden && (
              <Txt size={11} color={colors.muted}>
                · Hidden
              </Txt>
            )}
          </View>
        </View>
        <View style={styles.side}>
          {!!h.lastAt && (
            <Txt size={11} weight={h.unread ? 'bold' : 'regular'} color={h.unread && !h.muted ? colors.yellow : colors.muted}>
              {shortTime(h.lastAt)}
            </Txt>
          )}
          {h.unread ? (
            <View style={[styles.count, h.muted && { backgroundColor: colors.surface2 }]}>
              <Txt size={12} weight="bold" color={h.muted ? colors.muted : '#121212'}>
                {h.unread > 99 ? '99+' : h.unread}
              </Txt>
            </View>
          ) : (
            <Icon name="chevron" size={16} color={colors.muted} />
          )}
        </View>
      </Pressable>

      {preview.length > 0 && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Read ${h.unread} new in ${h.name}`} onPress={() => openHouse(h.id)} style={({ pressed }) => [styles.unreadBox, pressed && { opacity: 0.8 }]}>
          {preview.map((m) => (
            <View key={m.at + m.by.id} style={styles.unreadMsg}>
              <PersonAvatar person={m.by} size={26} ring="transparent" />
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.nameRow}>
                  <Txt size={12} weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {m.by.name}
                  </Txt>
                  <Txt size={11} color={colors.muted}>
                    {shortTime(m.at)}
                  </Txt>
                </View>
                <Txt size={13} numberOfLines={2} style={{ lineHeight: 18 }}>
                  {m.text}
                </Txt>
              </View>
            </View>
          ))}
          <View style={styles.seeAll}>
            <Txt size={12} weight="bold" color={colors.yellow}>
              {more > 0 ? `See all ${h.unread} new messages` : 'Open the chat'}
            </Txt>
            <Icon name="chevron" size={13} color={colors.yellow} strokeWidth={2.6} />
          </View>
        </Pressable>
      )}

      {live && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Join ${h.name}'s live`}
          onPress={() => router.push({ pathname: '/live/[id]', params: { id: h.liveId! } })}
          style={({ pressed }) => [styles.liveRow, pressed && { opacity: 0.8 }]}
        >
          <View style={styles.liveDot} />
          <Txt size={12} weight="bold" style={{ flex: 1 }} numberOfLines={1}>
            Live now in {h.name}
          </Txt>
          <Txt size={12} weight="bold" color={colors.live}>
            Join
          </Txt>
        </Pressable>
      )}
    </View>
  );
}

/** "now", "5m", "3h", "Yesterday", "Mon", then "12 Dec": for message times in lists. */
function shortTime(iso: string) {
  const t = new Date(iso);
  const mins = Math.floor((Date.now() - t.getTime()) / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (t >= today) return `${Math.floor(mins / 60)}h`;
  const days = Math.ceil((today.getTime() - t.getTime()) / 86400000);
  if (days <= 1) return 'Yesterday';
  if (days < 7) return t.toLocaleDateString('en', { weekday: 'short' });
  return t.toLocaleDateString('en', { day: 'numeric', month: 'short' });
}

function since(iso: string | null | undefined) {
  if (!iso) return '';
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.round(hrs / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

/** A host's no stands for a week: when they can ask again, as "tomorrow" or "on Monday". */
export function askAgain(at?: string | null) {
  if (!at) return 'next week';
  const when = new Date(new Date(at).getTime() + 7 * 86400000);
  const days = Math.ceil((when.getTime() - Date.now()) / 86400000);
  if (days <= 1) return 'tomorrow';
  return `on ${when.toLocaleDateString('en', { weekday: 'long' })}`;
}

/** A house you asked to join: waiting for the host, or they said no. */
function RequestCard({ h, onChange }: { h: House; onChange: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const [busy, setBusy] = useState(false);
  const waiting = !!h.requested;
  const clear = async () => {
    setBusy(true);
    try {
      await api(`/houses/${h.id}/join`, { method: 'DELETE' });
      haptics.select();
      onChange();
    } catch (e) {
      Alert.alert(h.name, errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.yours}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${h.name}, ${waiting ? `waiting for ${h.host.name}` : 'not accepted'}`}
        onPress={() => openHouse(h.id)}
        style={({ pressed }) => [styles.requestTap, pressed && { opacity: 0.85 }]}
      >
      <Media source={h.cover} style={[styles.cover, { width: 52, height: 52, borderRadius: 14 }]} iconSize={20} />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Txt weight="bold" numberOfLines={1}>
          {h.name}
        </Txt>
        <View style={[styles.status, waiting ? styles.statusWaiting : styles.statusNo]}>
          <Icon name={waiting ? 'clock' : 'x'} size={11} color={waiting ? colors.yellow : colors.muted} strokeWidth={2.6} />
          <Txt size={11} weight="bold" color={waiting ? colors.yellow : colors.muted}>
            {waiting ? `Waiting for ${h.host.name}` : 'Not accepted'}
          </Txt>
        </View>
        <Txt size={11} color={colors.muted}>
          {waiting ? `Asked ${since(h.requestedAt)}` : `You can ask again ${askAgain(h.requestedAt)}`}
        </Txt>
      </View>
      </Pressable>
      {waiting && <Button label={busy ? '…' : 'Cancel'} variant="ghost" size="sm" disabled={busy} onPress={() => void clear()} />}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  hideRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface },
  screen: { flex: 1, backgroundColor: colors.bg },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  greenDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
  count: { minWidth: 22, height: 22, paddingHorizontal: 7, borderRadius: 11, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' },
  cards: { gap: 10, paddingHorizontal: gutter },
  houseCard: { borderRadius: radius.lg, backgroundColor: colors.surface, overflow: 'hidden', borderWidth: 1, borderColor: 'transparent' },
  houseCardNew: { borderColor: 'rgba(255,210,31,0.22)' },
  houseTop: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  lastRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  side: { alignSelf: 'stretch', alignItems: 'flex-end', justifyContent: 'space-between', paddingVertical: 4, gap: 8 },
  unreadBox: { marginHorizontal: 12, marginBottom: 12, padding: 10, gap: 10, borderRadius: radius.md, backgroundColor: colors.surface2 },
  unreadMsg: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 35 },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 40, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.live },
  yours: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingRight: 14, borderRadius: radius.lg, backgroundColor: colors.surface },
  requestTap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  coverRing: { borderRadius: 19, borderWidth: 2, borderColor: 'transparent', padding: 2 },
  cover: { width: 56, height: 56, borderRadius: 15 },
  liveTag: { position: 'absolute', bottom: -6, left: 0, right: 0, alignItems: 'center' },
  host: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 18, paddingHorizontal: 6, borderRadius: 9, backgroundColor: 'rgba(255,210,31,0.14)' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', height: 22, paddingHorizontal: 8, borderRadius: 11 },
  statusWaiting: { backgroundColor: 'rgba(255,210,31,0.12)' },
  statusNo: { backgroundColor: colors.surface2 },
  create: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line },
  createIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg, backgroundColor: colors.surface, overflow: 'hidden' },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  coverPick: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  price: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 36, borderRadius: radius.pill, backgroundColor: colors.surface },
  access: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: 'transparent' },
}));
