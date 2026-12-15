import { useEffect, useEffectEvent, useState } from 'react';
import { AppState } from 'react-native';

import { YapPip } from '../../modules/yap-pip';

export { YapPip };

/**
 * Picture in picture on Android: while `enabled`, leaving the app shrinks it into a small
 * window instead (Android 12 and up). Returns true while it's shrunk, so the screen can show
 * just the video. `onClosed` runs when the small window is closed rather than opened back up.
 * iOS does it per video view instead (the `pip` props).
 */
export function usePictureInPicture(enabled: boolean, onClosed?: () => void) {
  const [active, setActive] = useState(false);
  const closed = useEffectEvent(() => onClosed?.());
  useEffect(() => {
    if (!enabled || !YapPip) return;
    YapPip.setAutoEnter(true, 9, 16);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sub = YapPip.addListener('onChange', (e) => {
      setActive(e.active);
      clearTimeout(timer);
      // Opening the app from the small window brings it back to the foreground right after;
      // closing it leaves the app in the background.
      if (!e.active) timer = setTimeout(() => AppState.currentState !== 'active' && closed(), 800);
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
      setActive(false);
      YapPip?.setAutoEnter(false, 9, 16);
    };
  }, [enabled]);
  return enabled && active;
}
