import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { AvatarStack, Button, Chips, Coin, DarkPill, Empty, Field, IconButton, Media, ScreenTitle, SectionHeader, Sheet, TextTabs, Toggle, Txt } from '@/components/ui';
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
export function HousesBrowser({ bottom = 0, title = false, subtle = false }: { bottom?: number; title?: boolean; subtle?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { signedIn, requireAuth } = useSession();
  const query = useQuery({ queryKey: ['houses'], queryFn: () => api<{ mine: House[]; discover: House[] }>('/houses') });
  const [filter, setFilter] = useState<Filter>('All');
  const only = filterAccess[filter];
  // Yours first (hosting, then joined), then every other house you can see.
  const mine = (query.data?.mine ?? []).filter((h) => !only || h.access === only).sort((a, b) => Number(b.isHost) - Number(a.isHost));
  const others = (query.data?.discover ?? []).filter((h) => !only || h.access === only);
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
      {subtle ? <TextTabs options={filters} value={filter} onChange={setFilter} /> : <Chips options={filters} value={filter} onChange={setFilter} />}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 + bottom }} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.muted} />}>
        {query.isPending ? (
          <ListSkeleton rows={6} square style={{ paddingTop: 12 }} />
        ) : (
          <>
          {signedIn && <SectionHeader title="Your houses" />}
          {signedIn && (
          <View>
            {!mine.length && (
              <Txt size={13} color={colors.muted} style={{ paddingHorizontal: gutter, paddingBottom: 6 }}>
                {only ? `You’re not in any ${filter.toLowerCase()} houses.` : 'You haven’t joined a house yet. Pick one below, or start your own.'}
              </Txt>
            )}
            {mine.map((h) => (
              <Pressable key={h.id} accessibilityRole="button" onPress={() => openHouse(h.id)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
                <Media source={h.cover} style={styles.thumb} iconSize={22} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.nameRow}>
                    <Txt weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                      {h.name}
                    </Txt>
                  </View>
                  <View style={styles.badges}>
                    <AccessBadge h={h} />
                    {h.hidden && <Badge icon="eye" label="Hidden" />}
                    {h.isHost && <Badge icon="crown" label="Host" />}
                  </View>
                  <Txt size={13} color={h.unread ? colors.text : colors.muted} weight={h.unread ? 'semibold' : 'regular'} numberOfLines={1}>
                    {h.expired ? 'Membership ended. Renew to read and post.' : (h.last ?? h.about)}
                  </Txt>

                </View>
                {!!h.unread && (
                  <View style={styles.count}>
                    <Txt size={11} weight="bold" color={colors.bg}>
                      {h.unread}
                    </Txt>
                  </View>
                )}
              </Pressable>
            ))}
            <Pressable accessibilityRole="button" onPress={startCreate} style={styles.create}>
              <View style={styles.createIcon}>
                <Icon name="plus" />
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="bold">Start your own house</Txt>
                <Txt size={12} color={colors.muted}>
                  A home for your people, with chat, polls and group lives
                </Txt>
              </View>
            </Pressable>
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

function HouseCard({ h }: { h: House }) {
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

function Badge({ icon, label }: { icon: IconName; label: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.badge}>
      <Icon name={icon} size={11} color={colors.muted} strokeWidth={2.4} />
      <Txt size={11} weight="semibold" color={colors.muted}>
        {label}
      </Txt>
    </View>
  );
}

function AccessBadge({ h }: { h: House }) {
  const a = accessInfo[h.access];
  return <Badge icon={a.icon} label={a.label} />;
}

const useStyles = makeStyles((colors) => ({
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 20, paddingHorizontal: 7, borderRadius: 10, backgroundColor: colors.surface2 },
  hideRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface },
  screen: { flex: 1, backgroundColor: colors.bg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingVertical: 10 },
  thumb: { width: 56, height: 56, borderRadius: 14 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  online: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  greenDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
  count: { minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  create: { flexDirection: 'row', alignItems: 'center', gap: 12, margin: gutter, padding: 14, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line },
  createIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg, backgroundColor: colors.surface, overflow: 'hidden' },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  coverPick: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  price: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 36, borderRadius: radius.pill, backgroundColor: colors.surface },
  access: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: 'transparent' },
}));
