import { useState } from 'react';
import { RefreshControl, type RefreshControlProps } from 'react-native';

import { useColors } from '@/lib/theme';

/** The shortest a pull's spinner shows: flicking it off straight away can leave iOS stuck with the gap open. */
const MIN_MS = 500;

/**
 * Pull to refresh that only spins when you pull. Tying `refreshing` to a query's background
 * refetches spun it (and pushed the page down) every time a screen reloaded on its own, and
 * on iOS it could get stuck there, leaving a gap at the top.
 */
export function PullRefresh({ onRefresh, ...rest }: Omit<RefreshControlProps, 'refreshing' | 'onRefresh'> & { onRefresh: () => unknown }) {
  const colors = useColors();
  const [pulling, setPulling] = useState(false);
  return (
    <RefreshControl
      tintColor={colors.muted}
      {...rest}
      refreshing={pulling}
      onRefresh={() => {
        setPulling(true);
        const started = Date.now();
        void Promise.resolve()
          .then(onRefresh)
          .catch(() => undefined)
          .finally(() => setTimeout(() => setPulling(false), Math.max(0, MIN_MS - (Date.now() - started))));
      }}
    />
  );
}
