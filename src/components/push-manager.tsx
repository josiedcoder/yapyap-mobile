import { usePathname } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { AppState, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Button, Sheet, Txt } from '@/components/ui';
import {
  dismissPushAsk,
  enablePush,
  isPushSupported,
  Notifications,
  openFromNotification,
  shouldAskForPush,
  pushTokenChanged,
  syncPushToken,
} from '@/lib/push';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';

const TABS = ['/', '/games', '/events', '/discover', '/houses'];

const perks: { icon: IconName; text: string }[] = [
  { icon: 'video', text: 'When people you follow go live' },
  { icon: 'chat', text: 'New messages, and gifts sent to you' },
  { icon: 'calendar', text: 'A reminder before your events start' },
];

/**
 * Phone notifications for the whole app: keeps this phone registered while signed in,
 * opens what a tapped notification is about, and asks (nicely, once in a while) to turn them on.
 */
export function PushManager({ blocked }: { blocked: boolean }) {
  const { signedIn } = useSession();
  const path = usePathname();
  const [asking, setAsking] = useState(false);

  // Registered whenever signed in, again on each return to the app (tokens can change).
  useEffect(() => {
    if (!isPushSupported || !signedIn) return;
    void syncPushToken();
    const app = AppState.addEventListener('change', (s) => s === 'active' && void syncPushToken());
    const token = Notifications.addPushTokenListener((t) => void pushTokenChanged(t.data));
    return () => {
      app.remove();
      token.remove();
    };
  }, [signedIn]);

  // Taps, including the one that launched the app. Held back behind the update screen.
  const onTap = useEffectEvent((r: Notifications.NotificationResponse) => {
    if (!blocked) openFromNotification(r);
  });
  useEffect(() => {
    if (!isPushSupported || blocked) return;
    void Notifications.getLastNotificationResponseAsync().then((r) => r && onTap(r));
    const sub = Notifications.addNotificationResponseReceivedListener((r) => onTap(r));
    return () => sub.remove();
  }, [blocked]);

  // Our own card before the system prompt, a moment after landing on a main tab.
  const onTab = TABS.includes(path);
  useEffect(() => {
    if (!signedIn || !onTab || blocked) return;
    let live = true;
    const timer = setTimeout(() => {
      void shouldAskForPush().then((ask) => live && ask && setAsking(true));
    }, 2500);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [signedIn, onTab, blocked]);

  if (!asking) return null;
  return (
    <PushAsk
      onEnable={() => {
        setAsking(false);
        void enablePush();
      }}
      onLater={() => {
        setAsking(false);
        void dismissPushAsk();
      }}
    />
  );
}

function PushAsk({ onEnable, onLater }: { onEnable: () => void; onLater: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Sheet open onClose={onLater}>
      <View style={styles.hero}>
        <View style={styles.bell}>
          <Icon name="bell" size={30} color={colors.onYellow} />
        </View>
        <Txt size={24} weight="display" style={{ textAlign: 'center', letterSpacing: -0.4 }}>
          Never miss a live
        </Txt>
        <Txt size={14} color={colors.muted} style={{ textAlign: 'center', lineHeight: 20, maxWidth: 300 }}>
          Turn on notifications and YapLive will tell you when something’s happening.
        </Txt>
      </View>
      <View style={styles.perks}>
        {perks.map((p) => (
          <View key={p.text} style={styles.perk}>
            <View style={styles.perkIcon}>
              <Icon name={p.icon} size={18} color={colors.text} />
            </View>
            <Txt size={14} weight="medium" style={{ flex: 1 }}>
              {p.text}
            </Txt>
          </View>
        ))}
      </View>
      <Button label="Turn on notifications" size="lg" block haptic="success" onPress={onEnable} />
      <Button label="Not now" variant="ghost" block onPress={onLater} />
    </Sheet>
  );
}

const useStyles = makeStyles((colors) => ({
  hero: { alignItems: 'center', gap: 8, paddingTop: 4 },
  bell: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  perks: { gap: 10, paddingVertical: 6 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  perkIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
}));
