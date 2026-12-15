import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Button, ListRow, Sheet, Txt } from '@/components/ui';
import { countryName, flagOf } from '@/data/countries';
import { api } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import { gutter, radius } from '@/theme';

/** Where to show people from. Empty means everywhere. */
export type PlaceQuery = { country?: string; city?: string };

type Country = { code: string; people: number; cities: { name: string; people: number }[] };

const same = (a: PlaceQuery, b: PlaceQuery) => a.country === b.country && a.city?.toLowerCase() === b.city?.toLowerCase();

/** Everywhere, your own city, or any other country or city that has people in it. */
export function PlaceFilter({ value, onChange }: { value: PlaceQuery; onChange: (v: PlaceQuery) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  const [open, setOpen] = useState(false);
  /** The country whose cities are listed. */
  const [inside, setInside] = useState<string | null>(null);
  const places = useQuery({ queryKey: ['discover-places', me?.id], queryFn: () => api<{ countries: Country[] }>('/discover/places'), enabled: open });

  const mine: PlaceQuery | null = me?.city ? { country: me.country ?? undefined, city: me.city } : null;
  const everywhere = !value.country && !value.city;
  const atMine = !!mine && same(value, mine);
  const elsewhere = !everywhere && !atMine;
  const country = places.data?.countries.find((c) => c.code === inside);

  const pick = (v: PlaceQuery) => {
    haptics.select();
    onChange(v);
    setOpen(false);
  };
  const check = (v: PlaceQuery) => (same(value, v) ? <Icon name="check" color={colors.text} /> : null);

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip icon="globe" label="Everywhere" on={everywhere} onPress={() => pick({})} />
        {mine && <Chip icon="pin" label={me!.city!} on={atMine} onPress={() => pick(mine)} />}
        <Chip
          icon="sliders"
          label={elsewhere ? [value.city, countryName(value.country)].filter(Boolean).join(', ') : 'Other places'}
          on={elsewhere}
          onPress={() => {
            setInside(elsewhere && value.city ? (value.country ?? null) : null);
            setOpen(true);
          }}
        />
      </ScrollView>

      <Sheet open={open} onClose={() => setOpen(false)} title={country ? countryName(country.code)! : 'See people from'}>
        {places.isPending ? (
          <ActivityIndicator color={colors.muted} style={{ marginVertical: 40 }} />
        ) : places.isError ? (
          <View style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
            <Txt color={colors.muted}>Couldn’t load places.</Txt>
            <Button label="Try again" variant="ghost" size="sm" onPress={() => void places.refetch()} />
          </View>
        ) : country ? (
          <ScrollView style={{ maxHeight: 420 }}>
            <ListRow icon="back" label="All countries" onPress={() => setInside(null)} right={null} />
            <ListRow label={`All of ${countryName(country.code)}`} note={String(country.people)} right={check({ country: country.code })} onPress={() => pick({ country: country.code })} last={!country.cities.length} />
            {country.cities.map((c, i) => (
              <ListRow
                key={c.name}
                label={c.name}
                note={String(c.people)}
                right={check({ country: country.code, city: c.name })}
                onPress={() => pick({ country: country.code, city: c.name })}
                last={i === country.cities.length - 1}
              />
            ))}
          </ScrollView>
        ) : (
          <ScrollView style={{ maxHeight: 420 }}>
            <ListRow icon="globe" label="Everywhere" right={check({})} onPress={() => pick({})} last={!places.data.countries.length} />
            {places.data.countries.map((c, i) => (
              <ListRow key={c.code} label={`${flagOf(c.code)}  ${countryName(c.code)}`} note={String(c.people)} onPress={() => setInside(c.code)} last={i === places.data.countries.length - 1} />
            ))}
          </ScrollView>
        )}
      </Sheet>
    </>
  );
}

function Chip({ icon, label, on, onPress }: { icon: IconName; label: string; on: boolean; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.chip, on && { backgroundColor: colors.text }]}>
      <Icon name={icon} size={15} color={on ? colors.bg : colors.muted} strokeWidth={2.2} />
      <Txt size={13} weight="semibold" color={on ? colors.bg : colors.text}>
        {label}
      </Txt>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  chips: { gap: 8, paddingHorizontal: gutter, paddingVertical: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surface },
}));
