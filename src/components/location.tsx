import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, View } from 'react-native';

import { Flag } from '@/components/flag';
import { Icon } from '@/components/icon';
import { Button, Field, ListRow, Sheet, Txt } from '@/components/ui';
import { countries, countryName } from '@/data/countries';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { canLocate, locateMe, placeOf } from '@/lib/place';
import { makeStyles, useColors } from '@/lib/theme';
import type { Me } from '@/lib/types';
import { radius } from '@/theme';

type Listed = { id: number; name: string; region: string | null; country: string };

/** Lower case without accents, so "cote" finds Côte d’Ivoire. */
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Where you are: found from the phone, or picked from the list of towns. Never typed, so
 * everyone's place is spelled the same and Discover can match people nearby.
 */
export function LocationCard({ me, onChange, compact }: { me: Pick<Me, 'town' | 'city' | 'region' | 'country'>; onChange: (me: Me) => void; compact?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const [finding, setFinding] = useState(false);
  const [picking, setPicking] = useState(false);
  const where = placeOf(me);

  const findMe = async () => {
    setFinding(true);
    try {
      const found = await locateMe(true);
      if (found === 'denied') {
        Alert.alert('Location is off', 'Allow location in Settings, or pick your town from the list.');
        return;
      }
      if (!found) return setPicking(true);
      haptics.success();
      onChange(found);
    } catch (e) {
      Alert.alert('Location', errorMessage(e));
    } finally {
      setFinding(false);
    }
  };

  return (
    <View style={{ gap: 10 }}>
      {where ? (
        <View style={styles.card}>
          {me.country ? <Flag code={me.country} size={compact ? 22 : 28} /> : <Icon name="pin" size={22} color={colors.muted} />}
          <View style={{ flex: 1, gap: 1 }}>
            <Txt size={compact ? 15 : 17} weight="bold" numberOfLines={1}>
              {where}
            </Txt>
            <Txt size={12} color={colors.muted} numberOfLines={1}>
              {[me.region, countryName(me.country)].filter((v, i, all) => v && all.indexOf(v) === i && v !== me.city).join(', ')}
            </Txt>
          </View>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setPicking(true)}>
            <Txt size={13} weight="semibold" color={colors.muted}>
              Change
            </Txt>
          </Pressable>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {canLocate && (
          <Button
            label={finding ? 'Finding you…' : where ? 'Update from my location' : 'Find me'}
            icon="pin"
            variant={where ? 'ghost' : 'primary'}
            size={where ? 'sm' : 'lg'}
            style={{ flex: 1 }}
            disabled={finding}
            onPress={() => void findMe()}
          />
        )}
        {!where && <Button label="Choose from list" variant="ghost" size="lg" style={{ flex: 1 }} onPress={() => setPicking(true)} />}
      </View>
      <PlacePicker open={picking} country={me.country ?? null} onClose={() => setPicking(false)} onPicked={onChange} />
    </View>
  );
}

/** Search the towns of a country (or switch country), tap one to save it. */
function PlacePicker({ open, country: startCountry, onClose, onPicked }: { open: boolean; country: string | null; onClose: () => void; onPicked: (me: Me) => void }) {
  const colors = useColors();
  const [country, setCountry] = useState(startCountry);
  const [choosingCountry, setChoosingCountry] = useState(!startCountry);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);
  const places = useQuery({
    queryKey: ['places', country, search],
    enabled: open && !!country && !choosingCountry,
    staleTime: 10 * 60_000,
    queryFn: () => api<{ places: Listed[] }>(`/me/places?country=${country}&q=${encodeURIComponent(search)}`),
  });
  const q = plain(query.trim());
  const foundCountries = q ? countries.filter(([, name]) => plain(name).includes(q)) : countries;

  const close = () => {
    setQuery('');
    setChoosingCountry(!country);
    onClose();
  };
  const pick = async (p: Listed) => {
    setSaving(p.id);
    try {
      const me = await api<Me>('/me', { method: 'PATCH', body: { placeId: p.id } });
      haptics.success();
      onPicked(me);
      close();
    } catch (e) {
      Alert.alert('Location', errorMessage(e));
    } finally {
      setSaving(null);
    }
  };

  return (
    <Sheet open={open} onClose={close} title={choosingCountry ? 'Your country' : 'Your town or city'}>
      {!choosingCountry && !!country && (
        <ListRow
          leading={<Flag code={country} size={22} />}
          label={countryName(country) ?? country}
          right={
            <Txt size={13} weight="semibold" color={colors.muted}>
              Change
            </Txt>
          }
          onPress={() => {
            setChoosingCountry(true);
            setQuery('');
          }}
          last
        />
      )}
      <Field label="Search" value={query} onChangeText={setQuery} placeholder={choosingCountry ? 'e.g. Nigeria' : 'e.g. Lagos'} autoCorrect={false} />
      {choosingCountry ? (
        <FlatList
          showsVerticalScrollIndicator={false}
          data={foundCountries}
          keyExtractor={([code]) => code}
          keyboardShouldPersistTaps="handled"
          style={{ height: 320 }}
          renderItem={({ item: [code, name], index }) => (
            <ListRow
              leading={<Flag code={code} size={22} />}
              label={name}
              last={index === foundCountries.length - 1}
              right={code === country ? <Icon name="check" color={colors.text} /> : null}
              onPress={() => {
                haptics.select();
                setCountry(code);
                setChoosingCountry(false);
                setQuery('');
              }}
            />
          )}
        />
      ) : (
        <FlatList
          showsVerticalScrollIndicator={false}
          data={places.data?.places ?? []}
          keyExtractor={(p) => String(p.id)}
          keyboardShouldPersistTaps="handled"
          style={{ height: 320 }}
          ListEmptyComponent={
            places.isFetching ? (
              <ActivityIndicator color={colors.muted} style={{ padding: 20 }} />
            ) : (
              <Txt color={colors.muted} style={{ padding: 16 }}>
                No town matches that. Try a bigger town near you.
              </Txt>
            )
          }
          renderItem={({ item: p, index }) => (
            <ListRow
              icon="pin"
              label={p.name}
              sub={p.region ?? undefined}
              last={index === (places.data?.places.length ?? 0) - 1}
              right={saving === p.id ? <ActivityIndicator color={colors.muted} /> : null}
              onPress={() => void pick(p)}
            />
          )}
        />
      )}
    </Sheet>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
}));
