import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDiscoverable } from '@/components/discovery';
import { Icon, type IconName } from '@/components/icon';
import { Button, Group, Header, ListRow, PersonAvatar, Sheet, Toggle, Txt } from '@/components/ui';
import { ListSkeleton } from '@/components/skeleton';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import { placeOf } from '@/lib/place';
import type { Me, Person } from '@/lib/types';
import { haptics, hapticsEnabled, setHapticsEnabled } from '@/lib/haptics';
import { openPage } from '@/lib/links';
import { LANGUAGES, languageChosen, phoneLanguage, setLanguage, t, useLanguage } from '@/lib/i18n';
import { setSoundEnabled, soundEnabled } from '@/lib/sound';
import { gutter } from '@/theme';
import { makeStyles, themePreferences, useColors, useTheme, type ThemePreference } from '@/lib/theme';
import { googleSignOut } from '@/components/google-sign-in';

const appearanceIcons: Record<ThemePreference, IconName> = { system: 'phone', light: 'sun', dark: 'moon' };

export default function SettingsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { me, signedIn, signOut, requireAuth } = useSession();
  const { known, visible, setVisible } = useDiscoverable();
  const qc = useQueryClient();
  const saveHideFollows = useMutation({
    mutationFn: (hideFollows: boolean) => api<Me>('/me', { method: 'PATCH', body: { hideFollows } }),
    onMutate: (hideFollows) => {
      const before = qc.getQueryData<Me>(['me'])?.hideFollows;
      qc.setQueryData<Me>(['me'], (old) => (old ? { ...old, hideFollows } : old));
      return before;
    },
    onError: (e, _v, before) => {
      qc.setQueryData<Me>(['me'], (old) => (old ? { ...old, hideFollows: before } : old));
      Alert.alert('Followers and following', errorMessage(e));
    },
    onSuccess: (updated) => qc.setQueryData(['me'], updated),
  });
  const saveHideLastSeen = useMutation({
    mutationFn: (hideLastSeen: boolean) => api<Me>('/me', { method: 'PATCH', body: { hideLastSeen } }),
    onMutate: (hideLastSeen) => {
      const before = qc.getQueryData<Me>(['me'])?.hideLastSeen;
      qc.setQueryData<Me>(['me'], (old) => (old ? { ...old, hideLastSeen } : old));
      return before;
    },
    onError: (e, _v, before) => {
      qc.setQueryData<Me>(['me'], (old) => (old ? { ...old, hideLastSeen: before } : old));
      Alert.alert('Last seen', errorMessage(e));
    },
    onSuccess: (updated) => qc.setQueryData(['me'], updated),
  });
  const [blockedOpen, setBlockedOpen] = useState(false);
  const blocked = useQuery({ queryKey: ['blocked'], enabled: blockedOpen, queryFn: () => api<{ people: Person[] }>('/me/blocked') });
  const [hapticsOn, setHapticsOn] = useState(hapticsEnabled);
  const [soundOn, setSoundOn] = useState(soundEnabled);
  const { preference, setPreference } = useTheme();
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const appearance = themePreferences.find((t) => t.value === preference)!;
  const language = useLanguage();
  const [languageOpen, setLanguageOpen] = useState(false);
  const followsPhone = !languageChosen();
  const languageName = LANGUAGES.find((l) => l.code === language)?.name ?? 'English';
  const phoneName = LANGUAGES.find((l) => l.code === phoneLanguage())?.name ?? 'English';
  const pickLanguage = (code: string | null) => {
    haptics.select();
    setLanguage(code);
    setLanguageOpen(false);
  };

  const logOut = () =>
    Alert.alert('Log out?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          haptics.warning();
          await googleSignOut();
          await signOut();
        },
      },
    ]);
  const deleteAccount = () =>
    Alert.alert(
      'Delete your account?',
      'Your profile, lives, messages, coins and Gold are deleted for good. This can’t be undone.',
      [
        { text: 'Keep my account', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api('/me', { method: 'DELETE' });
              await googleSignOut();
              await signOut();
              Alert.alert('Account deleted', 'Sorry to see you go.');
            } catch (e) {
              Alert.alert('Delete account', errorMessage(e));
            }
          },
        },
      ],
    );
  const unblock = async (p: Person) => {
    try {
      await api(`/users/${p.id}/block`, { method: 'DELETE' });
      void blocked.refetch();
    } catch (e) {
      Alert.alert('Unblock', errorMessage(e));
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Settings" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        {signedIn && me ? (
          <>
            <Group title="Account">
              <ListRow icon="user" label="Edit profile" onPress={() => router.push('/edit-profile')} />
              <ListRow icon="mail" label="Email" note={me.email ?? 'Signed in with Apple'} />
              <ListRow icon="verified" label="Verification" note={me.verified ? 'Verified' : 'Get the blue tick'} onPress={() => router.push('/verify')} />
              <ListRow icon="crown" label="Premium" note={me.premium ? 'Active' : '$4.99 a month'} onPress={() => router.push('/premium')} last />
            </Group>

            <Group title="Money">
              <ListRow icon="wallet" label="Coins" note={me.coins.toLocaleString()} onPress={() => router.push('/wallet')} />
              <ListRow icon="sparkle" label="Gold and earnings" note={me.stars.toLocaleString()} onPress={() => router.push({ pathname: '/wallet', params: { tab: 'Earnings' } })} />
              <ListRow icon="ticket" label="Tickets" onPress={() => router.push('/tickets')} last />
            </Group>

            <Group title="Privacy and safety">
              {known && (
                <ListRow
                  icon="eye"
                  label="Show me on Discover"
                  sub={visible ? 'People can find you and see your town' : 'You’re hidden. People can still find you by name.'}
                  right={<Toggle value={visible} onChange={setVisible} label="Show me on Discover" />}
                />
              )}
              {me.hideFollows !== undefined && (
                <ListRow
                  icon="eyeOff"
                  label="Hide followers and following"
                  sub={me.hideFollows ? 'Only you can see who follows you and who you follow' : 'Anyone can open your followers and following lists'}
                  right={<Toggle value={me.hideFollows} onChange={(on) => saveHideFollows.mutate(on)} label="Hide followers and following" />}
                />
              )}
              {me.hideLastSeen !== undefined && (
                <ListRow
                  icon="clock"
                  label="Hide last seen"
                  sub={me.hideLastSeen ? 'People can’t see when you were last here' : 'People can see when you were last here'}
                  right={<Toggle value={me.hideLastSeen} onChange={(on) => saveHideLastSeen.mutate(on)} label="Hide last seen" />}
                />
              )}
              <ListRow icon="pin" label="My town" note={placeOf(me) ?? 'Not set'} onPress={() => router.push('/edit-profile')} />
              <ListRow icon="block" label="Blocked people" onPress={() => setBlockedOpen(true)} last />
            </Group>
          </>
        ) : (
          <Group title="Account">
            <ListRow icon="user" label="Sign up or log in" sub="Go live, send gifts, chat and earn Gold" onPress={() => requireAuth()} last />
          </Group>
        )}

        <Group title="App">
          <ListRow icon="bell" label="Notifications" onPress={() => router.push('/notification-settings')} />
          <ListRow icon="globe" label="Language" note={languageName} onPress={() => setLanguageOpen(true)} />
          <ListRow icon="moon" label="Appearance" note={appearance.label} onPress={() => setAppearanceOpen(true)} />
          <ListRow icon="bolt" label="Haptic feedback" sub="Small taps when you press things" right={<Toggle
                value={hapticsOn}
                onChange={(v) => {
                  setHapticsEnabled(v);
                  setHapticsOn(v);
                }}
                label="Haptics"
              />} />
          <ListRow
            icon="volume"
            label="Game sounds"
            sub="Hits, swings and the bell in games"
            right={
              <Toggle
                value={soundOn}
                onChange={(v) => {
                  setSoundEnabled(v);
                  setSoundOn(v);
                }}
                label="Game sounds"
              />
            }
            last
          />
        </Group>

        <Group title="About">
          <ListRow icon="help" label="Help and contact" onPress={() => openPage('support')} />
          <ListRow icon="book" label="Terms of Service" onPress={() => openPage('terms')} />
          <ListRow icon="lock" label="Privacy Policy" onPress={() => openPage('privacy')} />
          <ListRow icon="shield" label="Community Rules" onPress={() => openPage('community')} last />
        </Group>

        {signedIn && (
          <Group>
            <ListRow icon="logout" label="Log out" onPress={logOut} right={null} />
            <ListRow icon="trash" label="Delete account" danger onPress={deleteAccount} right={null} last />
          </Group>
        )}

        <View style={{ alignItems: 'center', paddingTop: 8 }}>
          <Txt size={12} color={colors.muted}>
            YapLive {Constants.expoConfig?.version ?? ''}
          </Txt>
          <Txt size={11} color={colors.muted} style={{ marginTop: 4 }}>
            Town names from GeoNames (geonames.org), CC BY 4.0
          </Txt>
        </View>
      </ScrollView>

      <Sheet open={blockedOpen} onClose={() => setBlockedOpen(false)} title="Blocked people">
        {blocked.isPending ? (
          <ListSkeleton rows={3} style={{ paddingHorizontal: 0 }} />
        ) : !blocked.data?.people.length ? (
          <Txt color={colors.muted}>You haven’t blocked anyone.</Txt>
        ) : (
          blocked.data.people.map((p) => (
            <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <PersonAvatar person={p} size={40} ring="transparent" />
              <Txt weight="semibold" style={{ flex: 1 }} numberOfLines={1}>
                {p.name}
              </Txt>
              <Button label="Unblock" variant="ghost" size="sm" onPress={() => void unblock(p)} />
            </View>
          ))
        )}
      </Sheet>

      <Sheet open={languageOpen} onClose={() => setLanguageOpen(false)} title="Language">
        <ScrollView style={{ maxHeight: 520, marginTop: 8 }} showsVerticalScrollIndicator={false}>
          <Group>
            <ListRow
              icon="phone"
              label="Phone language"
              sub={phoneName}
              onPress={() => pickLanguage(null)}
              right={followsPhone ? <Icon name="check" color={colors.text} /> : null}
            />
            {LANGUAGES.map((l, i) => (
              <ListRow
                key={l.code}
                label={l.name}
                // The language's name in the app's current language ("Français" says "French" in English).
                note={l.code === language ? undefined : t(l.english, language)}
                onPress={() => pickLanguage(l.code)}
                right={!followsPhone && l.code === language ? <Icon name="check" color={colors.text} /> : null}
                last={i === LANGUAGES.length - 1}
              />
            ))}
          </Group>
        </ScrollView>
      </Sheet>

      <Sheet open={appearanceOpen} onClose={() => setAppearanceOpen(false)} title="Appearance">
        <Group style={{ marginTop: 8 }}>
          {themePreferences.map((t, i) => (
            <ListRow
              key={t.value}
              icon={appearanceIcons[t.value]}
              label={t.label}
              sub={t.note}
              onPress={() => {
                if (t.value !== preference) haptics.select();
                setPreference(t.value);
                setAppearanceOpen(false);
              }}
              right={t.value === preference ? <Icon name="check" color={colors.text} /> : null}
              last={i === themePreferences.length - 1}
            />
          ))}
        </Group>
      </Sheet>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: gutter, gap: 22, paddingBottom: 40 },
}));
