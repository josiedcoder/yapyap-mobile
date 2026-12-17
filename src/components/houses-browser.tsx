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

function openProfile(id: string) {
  router.push({ pathname: '/user/[id]', params: { id } });
}

function openMembers(id: string) {
  router.push({ pathname: '/house/[id]/members', params: { id } });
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
          <IconButton name="plus" label="Create a house" onPress={startCreate} size={36} primary />
        </ScreenTitle>
      )}
      <Chips options={filters} value={filter} onChange={setFilter} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 + bottom }} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.muted} />}>
        {query.isPending ? (
          <ListSkeleton rows={6} square style={{ paddingTop: 12 }} />
        ) : (
          <>
          {signedIn && <SectionHeader title="Your houses" action={mine.length ? String(mine.length) : undefined} />}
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`See members of ${h.name}`}
            onPress={() => openMembers(h.id)}
            hitSlop={6}
            style={[styles.meta, { flex: 1 }]}
          >
            {h.faces.length > 0 && <AvatarStack people={h.faces} size={24} ring={colors.surface} />}
            <Txt size={12} color={colors.muted}>
              {membersLabel(h)}
            </Txt>
            {h.online > 0 && (
              <>
                <View style={styles.greenDot} />
                <Txt size={12} color={colors.muted}>
                  {h.online} online
                </Txt>
              </>
            )}
          </Pressable>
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

/** A new house's first message, until people start talking: its description, from the host. */
export function houseWelcome(h: Pick<House, 'about' | 'name'>) {
  return h.about.trim() || `Welcome to ${h.name}! Say hi and introduce yourself 👋`;
}

/** One of your houses: cover (ringed red when it's live), role, the latest message, who's around, unread. */
/** Your house in Houses: like a chat in an inbox, with a label for what's new and the newest unread messages. */
function YourHouse({ h }: { h: House }) {
  const colors = useColors();
  const styles = useStyles();
  const live = !!h.liveId;
  const a = accessInfo[h.access];
  const recent = h.expired ? [] : (h.recent ?? []);
  const label = `${h.name}${h.unread ? `, ${h.unread} new` : ''}${live ? ', live now' : ''}${h.muted ? ', muted' : ''}`;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => openHouse(h.id)} style={({ pressed }) => [styles.houseCard, pressed && { opacity: 0.85 }]}>
      <View style={styles.houseTop}>
        <View>
          <Media source={h.cover} style={[styles.cover, live && styles.coverLive]} iconSize={22} />
          {live && (
            <View style={styles.liveTag}>
              <LiveBadge />
            </View>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
          <View style={styles.nameRow}>
            <Txt size={16} weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
              {h.name}
            </Txt>
            {h.isHost ? <Icon name="crown" size={14} color={colors.yellow} strokeWidth={2.4} /> : <Icon name={a.icon} size={13} color={colors.muted} strokeWidth={2.2} />}
            {h.muted && <Icon name="bell-off" size={13} color={colors.muted} strokeWidth={2.2} />}
          </View>
          {h.expired ? (
            <Txt size={13} color={colors.alert} numberOfLines={1}>
              Membership ended · renew to read and post
            </Txt>
          ) : null}
          {!h.expired && (
            <View style={styles.meta}>
              <Txt size={11} color={colors.muted}>
                {membersLabel(h)}
              </Txt>
              {h.online > 0 && <Online n={h.online} />}
              {h.hidden && (
                <Txt size={11} color={colors.muted}>
                  · Hidden
                </Txt>
              )}
            </View>
          )}
        </View>
        <View style={styles.side}>
          {!!h.lastAt && (
            <Txt size={12} weight={h.unread && !h.muted ? 'semibold' : 'regular'} color={h.unread && !h.muted ? colors.unread : colors.muted}>
              {shortTime(h.lastAt)}
            </Txt>
          )}
          {h.unread > 0 && (
            <View style={[styles.badge, h.muted && styles.badgeMuted]} accessibilityLabel={`${h.unread} unread`}>
              <Txt size={12} weight="bold" color={h.muted ? colors.text : colors.onUnread} style={{ lineHeight: 15 }}>
                {h.unread > 99 ? '99+' : h.unread}
              </Txt>
            </View>
          )}
        </View>
      </View>

      {!h.expired && !recent.length && (
        <View style={styles.unreadList}>
          <View style={styles.unreadMsg}>
            <Pressable accessibilityLabel={`Open ${h.host.name}'s profile`} onPress={() => openProfile(h.host.id)} hitSlop={6}>
              <PersonAvatar person={h.host} size={22} ring="transparent" />
            </Pressable>
            <Txt size={13} numberOfLines={2} style={{ flex: 1 }}>
              <Txt size={13} weight="bold" color={colors.muted}>
                {h.isHost ? 'You' : h.host.name.split(' ')[0]}{' '}
              </Txt>
              <Txt size={13} color={colors.muted}>
                {houseWelcome(h)}
              </Txt>
            </Txt>
            {!!h.createdAt && (
              <Txt size={11} color={colors.muted}>
                {shortTime(h.createdAt)}
              </Txt>
            )}
          </View>
        </View>
      )}
      {recent.length > 0 && (
        <View style={styles.unreadList}>
          {recent.map((m) => (
            <View key={m.at + m.by.id} style={styles.unreadMsg}>
              <Pressable accessibilityLabel={`Open ${m.by.name}'s profile`} onPress={() => openProfile(m.by.id)} hitSlop={6}>
                <PersonAvatar person={m.by} size={22} ring="transparent" />
              </Pressable>
              <Txt size={13} numberOfLines={1} style={{ flex: 1 }}>
                <Txt size={13} weight="bold" color={m.unread ? colors.text : colors.muted}>
                  {m.mine ? 'You' : m.by.name.split(' ')[0]}{' '}
                </Txt>
                <Txt size={13} color={m.unread ? colors.text : colors.muted}>
                  {m.text}
                </Txt>
              </Txt>
              <Txt size={11} weight={m.unread ? 'bold' : 'regular'} color={m.unread && !h.muted ? colors.unread : colors.muted}>
                {shortTime(m.at)}
              </Txt>
            </View>
          ))}
        </View>
      )}
    </Pressable>
  );
}

function Online({ n }: { n: number }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.meta}>
      <View style={styles.greenDot} />
      <Txt size={11} color={colors.muted}>
        {n} online
      </Txt>
    </View>
  );
}

/** How long ago, short: "now", "5m", "3h", "2d", "3w", then "1y": for message times in lists. */
export function shortTime(iso: string) {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 52) return `${weeks}w`;
  return `${Math.floor(days / 365)}y`;
}

/** "651 members", "1 member". */
function membersLabel(h: House) {
  return h.memberCount === 1 ? '1 member' : `${h.members} members`;
}

/** One stop on a request's way in: done, happening now, a no, or still to come. */
function Step({ state, icon, label, note }: { state: 'done' | 'now' | 'no' | 'next' | 'off'; icon: IconName; label: string; note?: string }) {
  const colors = useColors();
  const styles = useStyles();
  const look = {
    done: { bg: colors.yellow, fg: '#121212', border: colors.yellow, text: colors.text },
    now: { bg: 'rgba(255,210,31,0.14)', fg: colors.yellow, border: colors.yellow, text: colors.yellow },
    no: { bg: colors.surface2, fg: colors.alert, border: colors.alert, text: colors.text },
    next: { bg: 'transparent', fg: colors.muted, border: colors.line, text: colors.muted },
    off: { bg: colors.surface2, fg: colors.muted, border: colors.surface2, text: colors.muted },
  }[state];
  return (
    <View style={styles.step}>
      <View style={[styles.stepDot, { backgroundColor: look.bg, borderColor: look.border }]}>
        <Icon name={icon} size={13} color={look.fg} strokeWidth={2.6} />
      </View>
      <Txt size={11} weight="bold" color={look.text} numberOfLines={1} style={{ textAlign: 'center' }}>
        {label}
      </Txt>
      {!!note && (
        <Txt size={10} color={colors.muted} numberOfLines={1} style={{ textAlign: 'center' }}>
          {note}
        </Txt>
      )}
    </View>
  );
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
  const a = accessInfo[h.access];
  return (
    <View style={styles.houseCard}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${h.name}, ${waiting ? `waiting for ${h.host.name}` : 'not accepted'}`}
        onPress={() => openHouse(h.id)}
        style={({ pressed }) => [styles.houseTop, pressed && { opacity: 0.85 }]}
      >
        <View>
          <Media source={h.cover} style={[styles.cover, !waiting && { opacity: 0.45 }]} iconSize={22} />
          <View style={[styles.coverBadge, { backgroundColor: waiting ? colors.yellow : colors.surface2 }]}>
            <Icon name={waiting ? 'clock' : 'x'} size={12} color={waiting ? '#121212' : colors.muted} strokeWidth={2.8} />
          </View>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          <View style={styles.nameRow}>
            <Txt size={16} weight="bold" numberOfLines={1} style={{ flexShrink: 1 }} color={waiting ? colors.text : colors.muted}>
              {h.name}
            </Txt>
            <Icon name={a.icon} size={13} color={colors.muted} strokeWidth={2.2} />
          </View>
          <Pressable accessibilityLabel={`Open ${h.host.name}'s profile`} onPress={() => openProfile(h.host.id)} style={styles.meta}>
            <PersonAvatar person={h.host} size={16} ring="transparent" />
            <Txt size={12} color={colors.muted} numberOfLines={1} style={{ flexShrink: 1 }}>
              Hosted by {h.host.name}
            </Txt>
          </Pressable>
          <View style={styles.meta}>
            <Txt size={11} color={colors.muted}>
              {membersLabel(h)}
            </Txt>
            {h.online > 0 && <Online n={h.online} />}
          </View>
        </View>
        {/* Where the request is: with the host, or a no and when you can ask again. */}
        <Step
          state={waiting ? 'now' : 'no'}
          icon={waiting ? 'clock' : 'x'}
          label={waiting ? 'In review' : 'Not accepted'}
          note={waiting ? undefined : `Ask again ${askAgain(h.requestedAt).replace(/^on (\w{3})\w*/, '$1')}`}
        />
      </Pressable>

      {waiting && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Cancel your request to join ${h.name}`} onPress={() => void clear()} disabled={busy} style={({ pressed }) => [styles.cancel, pressed && { opacity: 0.7 }]}>
          <Txt size={13} weight="semibold" color={colors.muted}>
            {busy ? 'Cancelling…' : 'Cancel request'}
          </Txt>
        </Pressable>
      )}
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
  houseCard: { borderRadius: 22, backgroundColor: colors.surface, padding: 12 },
  houseTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  cover: { width: 62, height: 62, borderRadius: 18 },
  coverLive: { borderWidth: 2, borderColor: colors.live },
  liveTag: { position: 'absolute', bottom: -7, left: 0, right: 0, alignItems: 'center' },
  side: { alignSelf: 'stretch', alignItems: 'flex-end', justifyContent: 'center', gap: 6, minWidth: 34 },
  /** WhatsApp-style unread count: a round bubble under the time; grey when the house is muted. */
  badge: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: colors.unread, alignItems: 'center', justifyContent: 'center' },
  badgeMuted: { backgroundColor: colors.muted },
  unreadList: { marginTop: 12, paddingTop: 10, gap: 9, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  unreadMsg: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  coverBadge: { position: 'absolute', right: -4, bottom: -4, width: 24, height: 24, borderRadius: 12, borderWidth: 3, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  step: { width: 84, alignItems: 'center', gap: 3 },
  stepDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginBottom: 3 },
  cancel: { marginTop: 14, height: 40, borderRadius: 20, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  host: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 18, paddingHorizontal: 6, borderRadius: 9, backgroundColor: 'rgba(255,210,31,0.14)' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  create: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line },
  createIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg, backgroundColor: colors.surface, overflow: 'hidden' },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  coverPick: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  price: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 36, borderRadius: radius.pill, backgroundColor: colors.surface },
  access: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: 'transparent' },
}));
