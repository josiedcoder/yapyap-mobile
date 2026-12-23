import { useEffect, useEffectEvent, useState } from 'react';
import { ActivityIndicator, AppState, Linking, View } from 'react-native';

import { Flag } from '@/components/flag';
import { Icon } from '@/components/icon';
import { Button, Txt } from '@/components/ui';
import { countryName } from '@/data/countries';
import { haptics } from '@/lib/haptics';
import { canLocate, locateMe, placeOf } from '@/lib/place';
import { makeStyles, useColors } from '@/lib/theme';
import type { Me } from '@/lib/types';
import { radius } from '@/theme';

type State = 'idle' | 'finding' | 'denied' | 'blocked' | 'failed';

/**
 * Where you are, always from the phone: never picked from a list or typed, so it's really where
 * you are and Discover can match people nearby. `auto` finds it straight away, asking for
 * location permission if needed (profile setup); otherwise a button updates it (edit profile).
 * Only the town's name is kept, never the exact spot.
 */
export function LocationCard({ me, onChange, compact, auto }: { me: Pick<Me, 'town' | 'city' | 'region' | 'country'>; onChange: (me: Me) => void; compact?: boolean; auto?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const [state, setState] = useState<State>(auto ? 'finding' : 'idle');
  const where = placeOf(me);

  // Runs while the card already says "Finding your town…".
  const run = async (ask: boolean) => {
    try {
      const found = await locateMe(ask);
      if (found === 'denied' || found === 'blocked') return setState(found);
      if (!found) return setState('failed');
      haptics.success();
      onChange(found);
      setState('idle');
    } catch {
      setState('failed');
    }
  };
  const find = (ask: boolean) => {
    setState('finding');
    void run(ask);
  };

  // Profile setup: find the town as soon as the step opens.
  const findOnOpen = useEffectEvent(() => void run(true));
  useEffect(() => {
    if (!auto || !canLocate) return;
    const t = setTimeout(findOnOpen, 0);
    return () => clearTimeout(t);
  }, [auto]);

  // Back from Settings with location turned on: carry on by itself.
  const findOnReturn = useEffectEvent(() => find(false));
  useEffect(() => {
    if (state !== 'blocked') return;
    const sub = AppState.addEventListener('change', (s) => s === 'active' && findOnReturn());
    return () => sub.remove();
  }, [state]);

  const problem =
    state === 'denied'
      ? { text: 'Allow location so we can show your town. Only its name is kept, never your exact location.', label: 'Allow location', onPress: () => find(true) }
      : state === 'blocked'
        ? { text: 'Location is off for YapLive. Turn it on in Settings to show your town.', label: 'Open Settings', onPress: () => void Linking.openSettings() }
        : state === 'failed'
          ? { text: 'We couldn’t find your town. Check that location and your connection are on, then try again.', label: 'Try again', onPress: () => find(true) }
          : null;

  if (!canLocate) {
    return (
      <Txt size={13} color={colors.muted}>
        Update the app to add where you are.
      </Txt>
    );
  }

  return (
    <View style={{ gap: 10 }}>
      {where && state !== 'finding' ? (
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
          <Icon name="pin" size={18} color={colors.muted} />
        </View>
      ) : null}
      {state === 'finding' && (
        <View style={[styles.card, { justifyContent: 'center' }]}>
          <ActivityIndicator color={colors.muted} />
          <Txt size={14} color={colors.muted}>
            Finding your town…
          </Txt>
        </View>
      )}
      {problem && (
        <View style={{ gap: 10 }}>
          <Txt size={13} color={colors.muted} style={{ lineHeight: 19 }}>
            {problem.text}
          </Txt>
          <Button label={problem.label} icon={state === 'blocked' ? 'settings' : 'pin'} size={compact ? 'sm' : 'lg'} onPress={problem.onPress} />
        </View>
      )}
      {!auto && state === 'idle' && <Button label={where ? 'Update from my location' : 'Find me'} icon="pin" variant={where ? 'ghost' : 'primary'} size="sm" onPress={() => find(true)} />}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
}));
