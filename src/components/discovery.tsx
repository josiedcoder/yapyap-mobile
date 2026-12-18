import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, FlatList, Linking, Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button, Field, ListRow, Media, Sheet, Toggle, Txt } from '@/components/ui';
import { countries, countryName } from '@/data/countries';
import { Flag } from '@/components/flag';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { canLocate, locate } from '@/lib/place';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { Me } from '@/lib/types';
import { gutter, radius } from '@/theme';

/** Whether others see this person on Discover. Flips at once, and back if saving fails. */
export function useDiscoverable() {
  const qc = useQueryClient();
  const { me } = useSession();
  const save = useMutation({
    mutationFn: (discoverable: boolean) => api<Me>('/me', { method: 'PATCH', body: { discoverable } }),
    onMutate: (discoverable) => {
      const before = qc.getQueryData<Me>(['me'])?.discoverable;
      qc.setQueryData<Me>(['me'], (old) => (old ? { ...old, discoverable } : old));
      return before;
    },
    onError: (e, _v, before) => {
      qc.setQueryData<Me>(['me'], (old) => (old ? { ...old, discoverable: before } : old));
      Alert.alert('Discover', errorMessage(e));
    },
    onSuccess: (updated) => {
      qc.setQueryData(['me'], updated);
      void qc.invalidateQueries({ queryKey: ['profile', updated.id] });
    },
  });
  // Undefined means the API is older than this setting, so there's nothing to say.
  return { known: me?.discoverable !== undefined, visible: me?.discoverable ?? false, setVisible: save.mutate };
}

/** On Discover and People near you, for someone who is hidden: says so, with a way back. */
export function HiddenNotice() {
  const colors = useColors();
  const styles = useStyles();
  const { known, visible, setVisible } = useDiscoverable();
  if (!known || visible) return null;
  return (
    <View style={styles.notice}>
      <Icon name="eye" size={20} color={colors.muted} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt weight="bold">You’re hidden</Txt>
        <Txt size={12} color={colors.muted} style={{ lineHeight: 17 }}>
          People can’t see you on Discover.
        </Txt>
      </View>
      <Button
        label="Show me"
        variant="light"
        size="sm"
        onPress={() => {
          haptics.success();
          setVisible(true);
        }}
      />
    </View>
  );
}

export type Gender = 'woman' | 'man';

/** Woman or Man, as two big buttons. */
export function GenderPicker({ value, onChange }: { value: Gender | null; onChange: (g: Gender) => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={{ gap: 8 }}>
      <Txt size={12} weight="semibold" color={colors.muted}>
        I am a
      </Txt>
      <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">
        {(['woman', 'man'] as const).map((g) => {
          const on = value === g;
          return (
            <Pressable
              key={g}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => {
                haptics.select();
                onChange(g);
              }}
              style={[styles.gender, on && { backgroundColor: colors.text, borderColor: colors.text }]}>
              <Txt weight="bold" color={on ? colors.bg : colors.text}>
                {g === 'woman' ? 'Woman' : 'Man'}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Who Discover shows. */
export type Show = 'women' | 'men' | 'everyone';
/** The other gender, or everyone for people who haven't said. */
export const defaultShow = (gender?: string | null): Show => (gender === 'man' ? 'women' : gender === 'woman' ? 'men' : 'everyone');

/** On Discover, for accounts from before we asked: one tap to choose. */
export function GenderPrompt() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { me } = useSession();
  const save = useMutation({
    mutationFn: (gender: Gender) => api<Me>('/me', { method: 'PATCH', body: { gender } }),
    onSuccess: (updated) => {
      haptics.success();
      qc.setQueryData(['me'], updated);
    },
    onError: (e) => Alert.alert('Discover', errorMessage(e)),
  });
  // Undefined means an older API; only ask when it says there's no answer yet.
  if (!me || me.gender !== null) return null;
  return (
    <View style={[styles.notice, { flexDirection: 'column', alignItems: 'stretch' }]}>
      <View style={{ gap: 2 }}>
        <Txt weight="bold">Who are you?</Txt>
        <Txt size={12} color={colors.muted} style={{ lineHeight: 17 }}>
          So Discover can show you the right people, and show you to them.
        </Txt>
      </View>
      <GenderPicker value={save.variables ?? null} onChange={(g) => save.mutate(g)} />
    </View>
  );
}

export type Place = { town: string; city: string; country: string | null; region?: string };

/** Town, city and country, put in by hand or filled from the phone's location. */
export function PlaceFields({ value, onChange }: { value: Place; onChange: (v: Place) => void }) {
  const [finding, setFinding] = useState(false);

  const find = async () => {
    setFinding(true);
    try {
      const place = await locate();
      if (place === 'denied') {
        Alert.alert('Location is off', 'Allow location for YapLive in your phone’s settings, or type your town instead.', [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open settings', onPress: () => void Linking.openSettings() },
        ]);
      } else if (place) {
        onChange({ town: place.town, city: place.city || value.city, region: place.region || value.region, country: place.country ?? value.country });
        haptics.success();
      } else Alert.alert('Location', 'We couldn’t tell which town you’re in. Type it instead.');
    } catch {
      Alert.alert('Location', 'We couldn’t find your location. Type your town instead.');
    } finally {
      setFinding(false);
    }
  };

  return (
    <>
      <Field label="Town or area" value={value.town} onChangeText={(town) => onChange({ ...value, town })} placeholder="e.g. Wuse" maxLength={60} />
      <Field label="City" value={value.city} onChangeText={(city) => onChange({ ...value, city })} placeholder="e.g. Abuja" maxLength={60} />
      <CountryField value={value.country} onChange={(country) => onChange({ ...value, country })} />
      {canLocate && <Button label={finding ? 'Finding you…' : 'Use my location'} variant="ghost" size="sm" icon="pin" disabled={finding} onPress={() => void find()} style={{ alignSelf: 'flex-start' }} />}
    </>
  );
}

/**
 * What "Show me on Discover" means, as a picture: your own Discover card the way people near you
 * see it, faded with a lock when you're hidden.
 */
/** Your Discover card among people nearby, with the switch that shows or hides it. */
export function DiscoverPreview({ visible, onChange, name, photo, town }: { visible: boolean; onChange: (v: boolean) => void; name: string; photo?: string | null; town?: string | null }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.preview}>
      <View style={styles.previewRow}>
        <Media style={styles.previewSide} iconSize={18} />
        <View style={styles.previewMineCol}>
          {visible ? (
            <Media source={photo ?? undefined} style={styles.previewMine} iconSize={24} />
          ) : (
            <View style={[styles.previewMine, styles.previewEmpty]}>
              <Icon name="lock" size={18} color={colors.muted} />
            </View>
          )}
          <Txt size={12} weight="bold" numberOfLines={1} color={visible ? colors.text : colors.muted} style={{ textAlign: 'center' }}>
            {name || 'You'}
          </Txt>
          {!!town && (
            <View style={styles.previewTown}>
              <Icon name="pin" size={10} color={colors.muted} strokeWidth={2.2} />
              <Txt size={10} color={colors.muted} numberOfLines={1} style={{ flexShrink: 1 }}>
                {town}
              </Txt>
            </View>
          )}
        </View>
        <Media style={styles.previewSide} iconSize={18} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt weight="bold">Show me on Discover</Txt>
          <Txt size={12} color={colors.muted}>
            {visible ? 'People near you can find and follow you.' : 'Hidden. People can still search your name.'}
          </Txt>
        </View>
        <Toggle value={visible} onChange={onChange} label="Show me on Discover" />
      </View>
    </View>
  );
}

/** Lower case without accents, so "cote" finds Côte d’Ivoire. */
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Looks like a Field; opens a searchable list, so everyone's country is spelled the same. */
export function CountryField({ value, onChange, label = 'Country', placeholder = 'Choose your country' }: { value: string | null; onChange: (code: string) => void; label?: string; placeholder?: string }) {
  const colors = useColors();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const q = plain(query.trim());
  const found = q ? countries.filter(([, name]) => plain(name).includes(q)) : countries;
  const close = () => {
    setOpen(false);
    setQuery('');
  };
  return (
    <View style={{ gap: 6 }}>
      <Txt size={12} weight="semibold" color={colors.muted}>
        {label}
      </Txt>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${countryName(value) ?? 'not set'}`} onPress={() => setOpen(true)} style={styles.select}>
        {!!value && <Flag code={value} size={20} />}
        <Txt size={15} color={value ? colors.text : colors.muted} style={{ flex: 1 }}>
          {value ? countryName(value) : placeholder}
        </Txt>
        <Icon name="chevron" size={16} color={colors.muted} />
      </Pressable>
      <Sheet open={open} onClose={close} title={label}>
        <Field label="Search" value={query} onChangeText={setQuery} placeholder="e.g. Nigeria" autoCorrect={false} />
        <FlatList showsVerticalScrollIndicator={false}
          data={found}
          keyExtractor={([code]) => code}
          keyboardShouldPersistTaps="handled"
          style={{ height: 320 }}
          ListEmptyComponent={<Txt color={colors.muted} style={{ padding: 16 }}>No country matches that.</Txt>}
          renderItem={({ item: [code, name], index }) => (
            <ListRow
              leading={<Flag code={code} size={22} />}
              label={name}
              last={index === found.length - 1}
              right={code === value ? <Icon name="check" color={colors.text} /> : null}
              onPress={() => {
                haptics.select();
                onChange(code);
                close();
              }}
            />
          )}
        />
      </Sheet>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  preview: { gap: 14, padding: 14, borderRadius: radius.lg, backgroundColor: colors.surface },
  previewRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 8 },
  previewSide: { width: 52, height: 70, marginTop: 13, borderRadius: 10, opacity: 0.5 },
  previewMine: { width: 72, height: 96, borderRadius: 12, marginBottom: 4 },
  previewEmpty: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  previewMineCol: { width: 84, alignItems: 'center', gap: 2 },
  previewTown: { flexDirection: 'row', alignItems: 'center', gap: 2, maxWidth: '100%' },
  select: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  gender: { flex: 1, height: 48, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: gutter, marginVertical: 8, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
}));
