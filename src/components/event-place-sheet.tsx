import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Flag } from '@/components/flag';
import { Icon } from '@/components/icon';
import { Button, Field, Sheet, Txt } from '@/components/ui';
import { countries, countryName } from '@/data/countries';
import { regions } from '@/data/regions';
import { type EventPlace, useEventPlace } from '@/lib/event-place';
import { TOP_COUNTRIES } from '@/lib/live-countries';
import { haptics } from '@/lib/haptics';
import { makeStyles, useColors } from '@/lib/theme';

/** "Lagos, Nigeria": what Events is sorted from. */
export function placeLabel(p: EventPlace) {
  if (!p.country) return 'Everywhere';
  return [p.region, countryName(p.country)].filter(Boolean).join(', ');
}

/** The pill above Events' filters: where events are sorted from. */
export function EventPlaceButton({ onPress }: { onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { place } = useEventPlace();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Events near ${placeLabel(place)}. Change`} onPress={onPress} hitSlop={6} style={styles.pill}>
      {place.country ? <Flag code={place.country} size={18} /> : <Icon name="globe" size={14} color={colors.muted} />}
      <Txt size={13} weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>
        {placeLabel(place)}
      </Txt>
      <Icon name="chevronDown" size={14} color={colors.muted} />
    </Pressable>
  );
}

/** Pick the country and state Events sorts from: online events from the country, in-person ones from the state. */
export function EventPlaceSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { place, save } = useEventPlace();
  const [draft, setDraft] = useState<EventPlace>(place);
  const [choosingCountry, setChoosingCountry] = useState(false);
  const [search, setSearch] = useState('');
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(place);
      setChoosingCountry(!place.country);
      setSearch('');
    }
  }
  const list = draft.country ? regions[draft.country] : undefined;
  const q = search.trim().toLowerCase();
  const countryList = q
    ? countries.filter(([, name]) => name.toLowerCase().includes(q))
    : [...TOP_COUNTRIES.map((c) => [c, countryName(c) ?? c] as [string, string]), ...countries.filter(([c]) => !TOP_COUNTRIES.includes(c))];

  const pickCountry = (code: string) => {
    haptics.select();
    setDraft({ country: code, region: null });
    setChoosingCountry(false);
    setSearch('');
  };
  const pickRegion = (r: string | null) => {
    haptics.select();
    setDraft((d) => ({ ...d, region: r }));
  };

  return (
    <Sheet open={open} onClose={onClose} title="Events near">
      <Txt size={13} color={colors.muted}>
        Online events from your country and in-person events in your state show first.
      </Txt>
      {choosingCountry ? (
        <>
          <Field label="Country" value={search} onChangeText={setSearch} placeholder="Search countries" autoCorrect={false} />
          <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {countryList.map(([code, name]) => (
              <Pressable key={code} accessibilityRole="button" accessibilityLabel={name} onPress={() => pickCountry(code)} style={styles.countryRow}>
                <Flag code={code} size={26} />
                <Txt weight={code === draft.country ? 'bold' : 'regular'} style={{ flex: 1 }}>
                  {name}
                </Txt>
                {code === draft.country && <Icon name="check" size={16} color={colors.yellow} strokeWidth={3} />}
              </Pressable>
            ))}
          </ScrollView>
        </>
      ) : (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel={`Country: ${countryName(draft.country) ?? 'none'}. Change`} onPress={() => setChoosingCountry(true)} style={styles.current}>
            {draft.country && <Flag code={draft.country} size={28} />}
            <View style={{ flex: 1 }}>
              <Txt size={12} color={colors.muted}>
                Country
              </Txt>
              <Txt weight="bold">{countryName(draft.country) ?? 'Pick a country'}</Txt>
            </View>
            <Txt size={13} weight="semibold" color={colors.muted}>
              Change
            </Txt>
          </Pressable>
          {list ? (
            <>
              <Txt size={12} weight="semibold" color={colors.muted}>
                State or region
              </Txt>
              <ScrollView style={{ maxHeight: 260 }} showsVerticalScrollIndicator={false}>
                <View style={styles.chips}>
                  {[null, ...list].map((r) => {
                    const on = draft.region === r || (!r && !draft.region);
                    return (
                      <Pressable key={r ?? 'any'} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => pickRegion(r)} style={[styles.chip, on && styles.chipOn]}>
                        <Txt size={13} weight="semibold" color={on ? '#121212' : colors.text}>
                          {r ?? 'Anywhere'}
                        </Txt>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            </>
          ) : (
            <Field label="State or region (optional)" value={draft.region ?? ''} onChangeText={(t) => setDraft((d) => ({ ...d, region: t.trim() ? t : null }))} placeholder="e.g. Île-de-France" maxLength={60} />
          )}
        </>
      )}
      <View style={styles.actions}>
        <Button
          label="Reset"
          variant="ghost"
          onPress={() => {
            save(null);
            onClose();
          }}
        />
        <View style={{ flex: 1 }}>
          <Button
            label="Done"
            block
            onPress={() => {
              save({ country: draft.country, region: draft.region?.trim() || null });
              onClose();
            }}
          />
        </View>
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    pill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', maxWidth: '80%', height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.surface },
    countryRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
    current: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: colors.surface },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { height: 34, paddingHorizontal: 14, borderRadius: 17, justifyContent: 'center', backgroundColor: colors.surface },
    chipOn: { backgroundColor: colors.yellow },
    actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  }),
);
