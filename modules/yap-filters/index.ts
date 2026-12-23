import { requireOptionalNativeModule } from 'expo';

export type FilterLook = 'none' | 'warm' | 'cool' | 'vivid' | 'film' | 'mono' | 'rose';

type YapFiltersModule = {
  /** Beauty amounts run 0 to 1. Applies to every camera that has the "yap-filter" effect on. */
  setFilter(smooth: number, brighten: number, sharpen: number, look: FilterLook): void;
};

/** Camera filters for the live camera, in builds that include them; null elsewhere (web, older builds). */
export const YapFilters = requireOptionalNativeModule<YapFiltersModule>('YapFilters');

/** The name the filter is registered under with LiveKit's WebRTC video effects. */
export const FILTER_EFFECT = 'yap-filter';
