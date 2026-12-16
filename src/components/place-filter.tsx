import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Button, ListRow, Sheet, Txt, PremiumBadge } from '@/components/ui';
import { askPremium } from '@/lib/premium';
import type { Show } from '@/components/discovery';
import { countryName } from '@/data/countries';
import { Flag } from '@/components/flag';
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
/** Premium-only filters on Discover. */
export type Extras = { online?: boolean; verified?: boolean };

export function PlaceFilter({
  value,
  onChange,
  show,
  onShow,
  extras,
  onExtras,
}: {
  value: PlaceQuery;
  onChange: (v: PlaceQuery) => void;
  show: Show;
  onShow: (s: Show) => void;
  extras: Extras;
  onExtras: (e: Extras) => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  const [open, setOpen] = useState(false);
  const [showOpen, setShowOpen] = useState(false);
  /** The country whose cities are listed. */
  const [inside, setInside] = useState<string | null>(null);
  const places = useQuery({ queryKey: ['discover-places', me?.id, show], queryFn: () => api<{ countries: Country[] }>(`/discover/places?show=${show}`), enabled: open });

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
  const toggleExtra = (k: keyof Extras, what: string) => {
    if (!me?.premium) return askPremium(what);
    haptics.select();
    onExtras({ ...extras, [k]: !extras[k] });
  };
  const check = (v: PlaceQuery) => (same(value, v) ? <Icon name="check" color={colors.text} /> : null);

  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip icon="users" label={SHOW_LABEL[show]} on={false} chevron onPress={() => setShowOpen(true)} />
        <View style={styles.divider} />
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
        <View style={styles.divider} />
        <Chip icon="bolt" label="Online now" on={!!extras.online} premium={!me?.premium} onPress={() => toggleExtra('online', 'The Online now filter')} />
        <Chip icon="verified" label="Verified" on={!!extras.verified} premium={!me?.premium} onPress={() => toggleExtra('verified', 'The Verified filter')} />
      </ScrollView>

      <Sheet open={showOpen} onClose={() => setShowOpen(false)} title="Show me">
        <View style={styles.group}>
          {(['women', 'men', 'everyone'] as const).map((s, i) => (
            <ListRow
              key={s}
              label={SHOW_LABEL[s]}
              right={show === s ? <Icon name="check" color={colors.text} /> : null}
              onPress={() => {
                haptics.select();
                onShow(s);
                setShowOpen(false);
              }}
              last={i === 2}
            />
          ))}
        </View>
      </Sheet>

      <Sheet open={open} onClose={() => setOpen(false)} title={country ? countryName(country.code)! : 'See people from'}>
        {places.isPending ? (
          <ActivityIndicator color={colors.muted} style={{ marginVertical: 40 }} />
        ) : places.isError ? (
          <View style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
            <Txt color={colors.muted}>Couldn’t load places.</Txt>
            <Button label="Try again" variant="ghost" size="sm" onPress={() => void places.refetch()} />
          </View>
        ) : country ? (
          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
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
          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
            <ListRow icon="globe" label="Everywhere" right={check({})} onPress={() => pick({})} last={!places.data.countries.length} />
            {places.data.countries.map((c, i) => (
              <ListRow key={c.code} leading={<Flag code={c.code} size={22} />} label={countryName(c.code) ?? c.code} note={String(c.people)} onPress={() => setInside(c.code)} last={i === places.data.countries.length - 1} />
            ))}
          </ScrollView>
        )}
      </Sheet>
    </>
  );
}

const SHOW_LABEL: Record<Show, string> = { women: 'Women', men: 'Men', everyone: 'Everyone' };

function Chip({ icon, label, on, onPress, chevron, premium }: { icon: IconName; label: string; on: boolean; onPress: () => void; chevron?: boolean; premium?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.chip, on && { backgroundColor: colors.text }]}>
      <Icon name={icon} size={15} color={on ? colors.bg : colors.muted} strokeWidth={2.2} />
      <Txt size={13} weight="semibold" color={on ? colors.bg : colors.text}>
        {label}
      </Txt>
      {premium && <PremiumBadge size={11} />}
      {chevron && (
        <View style={{ transform: [{ rotate: '90deg' }] }}>
          <Icon name="chevron" size={13} color={colors.muted} strokeWidth={2.4} />
        </View>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  chips: { gap: 8, paddingHorizontal: gutter, paddingVertical: 8 },
  divider: { width: 1, height: 20, alignSelf: 'center', backgroundColor: colors.line },
  group: { borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surface },
}));
