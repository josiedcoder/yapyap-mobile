import { requireOptionalNativeModule, type EventSubscription } from 'expo';

type YapPipModule = {
  setAutoEnter(enabled: boolean, width: number, height: number): boolean;
  enter(width: number, height: number): boolean;
  isActive(): boolean;
  addListener(event: 'onChange', listener: (e: { active: boolean }) => void): EventSubscription;
};

/** Android only, and only in builds that include it; null elsewhere. */
export const YapPip = requireOptionalNativeModule<YapPipModule>('YapPip');
