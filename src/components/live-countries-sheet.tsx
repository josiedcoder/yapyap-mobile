import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button, Sheet, Txt } from '@/components/ui';
import { countryName, flagOf } from '@/data/countries';
import { api } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { TOP_COUNTRIES, useLiveCountries } from '@/lib/live-countries';
import { makeStyles, useColors } from '@/lib/theme';

/** The gear at the end of Home's sub-menu: shows the first country's flag so you can see it's on. */
export function LiveCountriesButton({ onPress }: { onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { countries } = useLiveCountries();
  const more = countries.length - 1;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Countries first: ${countries.map((c) => countryName(c)).join(', ') || 'everywhere'}`} onPress={onPress} hitSlop={8} style={styles.button}>
      {countries[0] ? <Txt size={14}>{flagOf(countries[0])}</Txt> : <Icon name="globe" size={15} color={colors.muted} />}
      {more > 0 && (
        <Txt size={11} weight="bold" color={colors.muted}>
          +{more}
        </Txt>
      )}
      <Icon name="settings" size={15} color={colors.muted} />
    </Pressable>
  );
}

/** Pick which countries' lives come first on Home. Your own is on until you change it. */
export function LiveCountriesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { countries, mine, save } = useLiveCountries();
  const [draft, setDraft] = useState<string[] | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(null);
  }
  const chosen = draft ?? countries;
  const live = useQuery({
    queryKey: ['live-countries-now'],
    queryFn: () => api<{ countries: { code: string; lives: number }[] }>('/lives/countries'),
    enabled: open,
  });
  const counts = new Map((live.data?.countries ?? []).map((c) => [c.code, c.lives]));
  // Busiest first, then the usual big countries; yours sits on top on its own.
  const top = [...new Set([...(live.data?.countries ?? []).map((c) => c.code), ...TOP_COUNTRIES])].filter((c) => c !== mine && countryName(c) !== c);

  const toggle = (code: string) => {
    haptics.select();
    setDraft(chosen.includes(code) ? chosen.filter((c) => c !== code) : [...chosen, code].slice(0, 12));
  };
  const done = () => {
    save(draft ?? countries);
    onClose();
  };

  const row = (code: string, note?: string) => {
    const on = chosen.includes(code);
    const n = counts.get(code);
    return (
      <Pressable key={code} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={countryName(code) ?? code} onPress={() => toggle(code)} style={styles.row}>
        <Txt size={22}>{flagOf(code)}</Txt>
        <View style={{ flex: 1 }}>
          <Txt weight="semibold">{countryName(code)}</Txt>
          {(note || n) && (
            <Txt size={12} color={colors.muted}>
              {[note, n ? `${n} live now` : null].filter(Boolean).join(' · ')}
            </Txt>
          )}
        </View>
        <View style={[styles.box, on && styles.boxOn]}>{on && <Icon name="check" size={13} color="#121212" strokeWidth={3} />}</View>
      </Pressable>
    );
  };

  return (
    <Sheet open={open} onClose={onClose} title="Lives from">
      <Txt size={13} color={colors.muted}>
        Lives from these countries show first, then everyone else.
      </Txt>
      <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
        {mine && row(mine, 'Your country')}
        <Txt size={12} weight="bold" color={colors.muted} style={styles.section}>
          TOP COUNTRIES
        </Txt>
        {top.map((c) => row(c))}
      </ScrollView>
      <View style={styles.actions}>
        <Button label="Reset" variant="ghost" onPress={() => setDraft(mine ? [mine] : [])} />
        <View style={{ flex: 1 }}>
          <Button label={chosen.length ? 'Done' : 'Show everywhere'} block onPress={done} />
        </View>
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    button: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 30, paddingHorizontal: 10, marginLeft: 4, borderRadius: 15, backgroundColor: colors.surface },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
    section: { marginTop: 14, marginBottom: 2, letterSpacing: 0.6 },
    box: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
    boxOn: { backgroundColor: colors.yellow, borderColor: colors.yellow },
    actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  }),
);
