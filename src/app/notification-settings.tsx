import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Linking, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Group, Header, ListRow, Toggle, Txt } from '@/components/ui';
import { SettingsSkeleton } from '@/components/skeleton';
import { api } from '@/lib/api';
import { enablePush, isPushSupported, pushCategories, pushPermission, type PushCategory } from '@/lib/push';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import { gutter } from '@/theme';

type Settings = Record<PushCategory, boolean>;

export default function NotificationSettingsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { signedIn, requireAuth } = useSession();
  const [permission, setPermission] = useState<'granted' | 'denied' | 'undetermined' | null>(null);

  // Re-read the phone's setting on return from the system settings app.
  useEffect(() => {
    const read = () => void pushPermission().then(setPermission);
    read();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && read());
    return () => sub.remove();
  }, []);

  const settings = useQuery({
    queryKey: ['notification-settings'],
    queryFn: () => api<{ settings: Settings }>('/me/notification-settings'),
    enabled: signedIn,
  });
  const save = useMutation({
    mutationFn: (change: Partial<Settings>) => api<{ settings: Settings }>('/me/notification-settings', { method: 'PATCH', body: change }),
    onMutate: (change) => {
      const before = qc.getQueryData<{ settings: Settings }>(['notification-settings']);
      if (before) qc.setQueryData(['notification-settings'], { settings: { ...before.settings, ...change } });
      return before;
    },
    onError: (_e, _c, before) => before && qc.setQueryData(['notification-settings'], before),
    onSuccess: (data) => qc.setQueryData(['notification-settings'], data),
  });

  const on = permission === 'granted';

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Notifications" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        {!isPushSupported ? (
          <Txt color={colors.muted}>Notifications work in the YapLive app on your phone.</Txt>
        ) : !signedIn ? (
          <View style={{ gap: 12 }}>
            <Txt color={colors.muted}>Sign up to get notified when people you follow go live, message you or send gifts.</Txt>
            <Button label="Sign up or log in" onPress={() => requireAuth('turn on notifications')} />
          </View>
        ) : (
          <>
            <Group title="This phone">
              <ListRow
                icon="bell"
                label="Push notifications"
                sub={on ? 'On. Change sounds and banners in your phone’s settings.' : permission === 'denied' ? 'Turned off in your phone’s settings' : 'Off'}
                right={
                  permission === null ? (
                    <ActivityIndicator color={colors.muted} />
                  ) : (
                    <Toggle
                      label="Push notifications"
                      value={on}
                      onChange={(v) => {
                        // The system decides; turning off happens in its settings.
                        if (v) void enablePush().then(() => pushPermission().then(setPermission));
                        else void Linking.openSettings();
                      }}
                    />
                  )
                }
                last
              />
            </Group>

            <Group title="Tell me about">
              {settings.isPending ? (
                <View style={{ padding: 16 }}>
                  <SettingsSkeleton />
                </View>
              ) : (
                pushCategories.map((c, i) => (
                  <ListRow
                    key={c.key}
                    label={c.label}
                    sub={c.note}
                    last={i === pushCategories.length - 1}
                    right={<Toggle label={c.label} value={settings.data?.settings[c.key] ?? true} onChange={(v) => save.mutate({ [c.key]: v })} />}
                  />
                ))
              )}
            </Group>
            <Txt size={12} color={colors.muted} style={{ paddingHorizontal: 4, lineHeight: 17 }}>
              Everything still shows up in your notifications list in the app, even when its push is off.
            </Txt>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: gutter, gap: 18, paddingBottom: 40 },
}));
