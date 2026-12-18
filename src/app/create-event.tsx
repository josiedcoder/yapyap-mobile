import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Button, Coin, Field, Group, Header, ListRow, Media, Toggle, Txt, VerifiedTick } from '@/components/ui';
import { countryName } from '@/data/countries';
import { regionOf, regions } from '@/data/regions';
import { api, ApiError, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { deviceCountry } from '@/lib/live-countries';
import { pickAndUpload } from '@/lib/pick';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { YapEvent } from '@/lib/types';
import { gutter, radius } from '@/theme';

const kinds: { key: 'online' | 'offline'; label: string; icon: IconName; note: string }[] = [
  { key: 'online', label: 'Online', icon: 'globe', note: 'Runs as a live on YapLive' },
  { key: 'offline', label: 'In person', icon: 'pin', note: 'A place people go to' },
];
const COIN_PRICES = [50, 100, 200, 500, 1000];
const TIMES = Array.from({ length: 34 }, (_, i) => 7 * 60 + i * 30); // 7:00 to 23:30, minutes after midnight

const dayKey = (d: Date) => d.toDateString();
const timeLabel = (m: number) => {
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

export default function CreateEventScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const days = useMemo(
    () =>
      Array.from({ length: 21 }, (_, i) => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() + i);
        return d;
      }),
    [],
  );
  const { me } = useSession();
  // In-person events need the blue tick.
  const needsTick = !me?.verified;
  const [kind, setKind] = useState<'online' | 'offline'>('online');
  const [title, setTitle] = useState('');
  const [about, setAbout] = useState('');
  const [place, setPlace] = useState('');
  // In-person events: the host's country, and the state it's in (guessed from their city).
  const country = me?.country ?? deviceCountry();
  const states = country ? regions[country] : undefined;
  const [region, setRegion] = useState<string | null>(() => regionOf(country, me?.city));
  const [day, setDay] = useState(days[1]!);
  const [time, setTime] = useState(19 * 60);
  const [paid, setPaid] = useState(false);
  const [coins, setCoins] = useState(100);
  const [price, setPrice] = useState('');
  const [cover, setCover] = useState<{ key: string; uri: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [openedAt] = useState(() => Date.now());

  const startsAt = new Date(day);
  startsAt.setMinutes(time);
  const past = startsAt.getTime() < openedAt + 5 * 60_000;
  const ready = title.trim().length >= 3 && !past && (kind === 'online' || (place.trim() && !needsTick)) && !(paid && kind === 'offline' && !price.trim());

  const pickCover = async () => {
    setUploading(true);
    try {
      const file = await pickAndUpload('event');
      if (file) setCover({ key: file.key, uri: file.uri });
    } catch (e) {
      Alert.alert('Cover photo', errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const publish = async () => {
    setSaving(true);
    try {
      const e = await api<YapEvent>('/events', {
        method: 'POST',
        body: {
          title: title.trim(),
          about: about.trim(),
          startsAt: startsAt.toISOString(),
          online: kind === 'online',
          place: kind === 'online' ? 'Online' : place.trim(),
          country: country ?? null,
          region: kind === 'offline' ? region?.trim() || null : null,
          coins: paid && kind === 'online' ? coins : null,
          price: paid && kind === 'offline' ? price.trim() : null,
          cover: cover?.key ?? null,
        },
      });
      haptics.success();
      void qc.invalidateQueries({ queryKey: ['events'] });
      router.replace({ pathname: '/event/[id]', params: { id: e.id } });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'verification_required') return void router.push('/verify');
      Alert.alert('Event', errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="New event" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <KeyboardAwareScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" bottomOffset={104}>
          <Pressable accessibilityRole="button" accessibilityLabel={cover ? 'Change cover photo' : 'Add a cover photo'} onPress={pickCover} disabled={uploading}>
            {cover ? (
              <Media source={cover.uri} style={styles.cover}>
                <View style={styles.coverEdit}>
                  <Icon name="camera" size={16} color={colors.white} />
                  <Txt size={12} weight="semibold" color={colors.white}>
                    Change
                  </Txt>
                </View>
              </Media>
            ) : (
              <View style={[styles.cover, styles.coverEmpty]}>
                {uploading ? <ActivityIndicator color={colors.muted} /> : <Icon name="image" size={28} color={colors.muted} />}
                <Txt size={13} weight="semibold" color={colors.muted}>
                  {uploading ? 'Uploading…' : 'Add a cover photo'}
                </Txt>
              </View>
            )}
          </Pressable>

          <Field label="Event name" value={title} onChangeText={setTitle} placeholder="e.g. Friday Night Jam" maxLength={80} />

          <View style={{ gap: 6 }}>
            <Txt size={12} weight="semibold" color={colors.muted}>
              Where
            </Txt>
            <View style={styles.seg}>
              {kinds.map((k) => {
                const on = k.key === kind;
                return (
                  <Pressable
                    key={k.key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      if (!on) haptics.select();
                      setKind(k.key);
                    }}
                    style={[styles.segItem, on && { backgroundColor: colors.surface2, borderColor: colors.text }]}>
                    <Icon name={k.icon} color={on ? colors.text : colors.muted} />
                    <Txt weight="bold" color={on ? colors.text : colors.muted}>
                      {k.label}
                    </Txt>
                    <Txt size={11} color={colors.muted}>
                      {k.note}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
          </View>
          {kind === 'offline' && needsTick && (
            <View style={styles.verifyNote}>
              <VerifiedTick size={20} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt weight="bold">Get verified to host in person</Txt>
                <Txt size={12} color={colors.muted} style={{ lineHeight: 17 }}>
                  People meet you face to face, so in-person hosts need the blue tick. Send a short face video and your ID.
                </Txt>
              </View>
              <Button label="Verify" variant="light" size="sm" onPress={() => router.push('/verify')} />
            </View>
          )}
          {kind === 'offline' && <Field label="Venue" value={place} onChangeText={setPlace} placeholder="e.g. Hard Rock Cafe, Victoria Island" maxLength={120} />}
          {kind === 'offline' &&
            (states ? (
              <View style={{ gap: 8 }}>
                <Txt size={12} weight="semibold" color={colors.muted}>
                  State{country ? ` · ${countryName(country)}` : ''}
                </Txt>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {states.map((r) => {
                    const on = region === r;
                    return (
                      <Pressable key={r} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setRegion(on ? null : r)} style={[styles.stateChip, on && { backgroundColor: colors.yellow }]}>
                        <Txt size={13} weight="semibold" color={on ? '#121212' : colors.text}>
                          {r}
                        </Txt>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : (
              <Field label="State or region" value={region ?? ''} onChangeText={(t) => setRegion(t || null)} placeholder="So people nearby find it" maxLength={60} />
            ))}

          <View style={{ gap: 8 }}>
            <Txt size={12} weight="semibold" color={colors.muted}>
              Day
            </Txt>
            <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {days.map((d, i) => {
                const on = dayKey(d) === dayKey(day);
                return (
                  <Pressable key={d.toISOString()} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setDay(d)} style={[styles.day, on && styles.chipOn]}>
                    <Txt size={11} weight="bold" color={on ? colors.bg : colors.muted}>
                      {i === 0 ? 'TODAY' : d.toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase()}
                    </Txt>
                    <Txt size={18} weight="display" color={on ? colors.bg : colors.text}>
                      {d.getDate()}
                    </Txt>
                    <Txt size={11} color={on ? colors.bg : colors.muted}>
                      {d.toLocaleDateString(undefined, { month: 'short' })}
                    </Txt>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Txt size={12} weight="semibold" color={colors.muted} style={{ marginTop: 4 }}>
              Starts at
            </Txt>
            <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {TIMES.map((m) => {
                const on = m === time;
                return (
                  <Pressable key={m} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setTime(m)} style={[styles.chip, on && styles.chipOn]}>
                    <Txt size={13} weight="semibold" color={on ? colors.bg : colors.text}>
                      {timeLabel(m)}
                    </Txt>
                  </Pressable>
                );
              })}
            </ScrollView>
            {past && (
              <Txt size={12} color={colors.alert}>
                That time has passed. Pick a later one.
              </Txt>
            )}
          </View>

          <Group>
            <ListRow
              icon="ticket"
              label="Paid event"
              sub={paid ? (kind === 'online' ? 'Tickets in coins. You earn Gold for every coin.' : 'People pay you at the door') : 'Anyone can RSVP for free'}
              right={<Toggle value={paid} onChange={setPaid} label="Paid event" />}
              last
            />
          </Group>
          {paid && kind === 'online' && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {COIN_PRICES.map((c) => {
                const on = c === coins;
                return (
                  <Pressable key={c} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setCoins(c)} style={[styles.chip, styles.coinChip, on && styles.chipOn]}>
                    <Coin size={14} />
                    <Txt size={13} weight="bold" color={on ? colors.bg : colors.text}>
                      {c}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
          )}
          {paid && kind === 'offline' && <Field label="Price at the door" value={price} onChangeText={setPrice} placeholder="e.g. ₦5,000" maxLength={30} />}

          <Field label="About" value={about} onChangeText={setAbout} placeholder="What should people expect?" multiline maxLength={1000} />
        </KeyboardAwareScrollView>
        <View style={styles.footer}>
          <Button label={saving ? 'Publishing…' : 'Publish'} haptic="success" block disabled={!ready || saving || uploading} onPress={publish} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  verifyNote: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  screen: { flex: 1, backgroundColor: colors.bg },
  stateChip: { height: 34, paddingHorizontal: 14, borderRadius: 17, justifyContent: 'center', backgroundColor: colors.surface },
  body: { padding: gutter, gap: 16, paddingBottom: 32 },
  cover: { height: 170, borderRadius: radius.lg },
  coverEmpty: { backgroundColor: colors.surface, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, alignItems: 'center', justifyContent: 'center', gap: 8 },
  coverEdit: { position: 'absolute', right: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.overlay },
  seg: { flexDirection: 'row', gap: 8 },
  segItem: { flex: 1, padding: 12, gap: 4, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: 'transparent' },
  day: { width: 58, paddingVertical: 8, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', gap: 1 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  coinChip: { flexDirection: 'row', gap: 6 },
  chipOn: { backgroundColor: colors.text },
  footer: { paddingHorizontal: gutter, paddingTop: 10, paddingBottom: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
}));
