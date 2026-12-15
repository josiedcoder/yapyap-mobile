import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlaceFields, type Place } from '@/components/discovery';
import { Icon } from '@/components/icon';
import { Button, Coin, Field, Header, Media, Txt } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { pickAndUpload } from '@/lib/pick';
import { queryClient, useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { Me } from '@/lib/types';
import { gutter, radius } from '@/theme';

const GIFT_GATES = [null, 10, 20, 50, 100] as const;

type Picked = { key: string; uri: string };

export default function EditProfileScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  const [name, setName] = useState(me?.name ?? '');
  const [handle, setHandle] = useState(me?.handle ?? '');
  const [job, setJob] = useState(me?.job ?? '');
  const [bio, setBio] = useState(me?.bio ?? '');
  const [place, setPlace] = useState<Place>({ town: me?.town ?? '', city: me?.city ?? '', country: me?.country ?? null });
  const [nationality, setNationality] = useState(me?.nationality ?? '');
  const [languages, setLanguages] = useState(me?.languages ?? '');
  const [gate, setGate] = useState<number | null>(me?.giftToMessage ?? null);
  const [avatar, setAvatar] = useState<Picked | null>(null);
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [uploading, setUploading] = useState<'avatar' | 'photo' | null>(null);
  const [saving, setSaving] = useState(false);

  if (!me) return null;

  const pick = async (kind: 'avatar' | 'photo') => {
    setUploading(kind);
    try {
      const f = await pickAndUpload(kind, { square: kind === 'avatar' });
      if (f) (kind === 'avatar' ? setAvatar : setPhoto)({ key: f.key, uri: f.uri });
    } catch (e) {
      Alert.alert('Photo', errorMessage(e));
    } finally {
      setUploading(null);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const updated = await api<Me>('/me', {
        method: 'PATCH',
        body: {
          name: name.trim(),
          handle: handle.trim().replace(/^@/, '').toLowerCase(),
          job: job.trim() || null,
          bio: bio.trim(),
          city: place.city.trim() || null,
          town: place.town.trim() || null,
          country: place.country,
          nationality: nationality.trim() || null,
          languages: languages.trim() || null,
          giftToMessage: gate,
          ...(avatar && { avatar: avatar.key }),
          ...(photo && { photo: photo.key }),
        },
      });
      queryClient.setQueryData(['me'], updated);
      void queryClient.invalidateQueries({ queryKey: ['user'] });
      haptics.success();
      router.back();
    } catch (e) {
      Alert.alert('Couldn’t save', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const face = avatar?.uri ?? me.avatar;
  const cover = photo?.uri ?? me.photo;

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Edit profile">
        <Button label={saving ? 'Saving…' : 'Save'} size="sm" disabled={saving || !!uploading || name.trim().length < 1 || handle.trim().length < 3} onPress={save} style={{ marginRight: 8 }} />
      </Header>
        <KeyboardAwareScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" bottomOffset={24}>
          <View style={styles.photosRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="Change profile picture" onPress={() => void pick('avatar')} style={{ alignItems: 'center', gap: 8 }}>
              <View>
                {face ? <Media source={face} style={styles.face} /> : <View style={[styles.face, styles.empty]} />}
                <View style={styles.camera}>
                  {uploading === 'avatar' ? <ActivityIndicator size="small" color={colors.bg} /> : <Icon name="camera" size={16} color={colors.bg} strokeWidth={2.2} />}
                </View>
              </View>
              <Txt size={12} weight="semibold" color={colors.muted}>
                Profile picture
              </Txt>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Change cover photo" onPress={() => void pick('photo')} style={{ alignItems: 'center', gap: 8 }}>
              <View>
                {cover ? (
                  <Media source={cover} style={styles.cover} />
                ) : (
                  <View style={[styles.cover, styles.empty]}>
                    <Icon name="image" color={colors.muted} />
                  </View>
                )}
                <View style={styles.camera}>
                  {uploading === 'photo' ? <ActivityIndicator size="small" color={colors.bg} /> : <Icon name="camera" size={16} color={colors.bg} strokeWidth={2.2} />}
                </View>
              </View>
              <Txt size={12} weight="semibold" color={colors.muted}>
                Profile cover
              </Txt>
            </Pressable>
          </View>

          <Field label="Name" value={name} onChangeText={setName} maxLength={60} />
          <Field label="Username" value={handle} onChangeText={setHandle} autoCapitalize="none" autoCorrect={false} maxLength={30} hint={`@${handle.replace(/^@/, '').toLowerCase()}`} />
          <Field label="Profession" value={job} onChangeText={setJob} placeholder="What do you do?" maxLength={60} />
          <Field label="Bio" value={bio} onChangeText={setBio} multiline maxLength={300} hint={`${bio.length}/300`} />
          <PlaceFields value={place} onChange={setPlace} />
          <Txt size={12} color={colors.muted} style={{ marginTop: -8, lineHeight: 17 }}>
            {me.discoverable === false ? 'You’re hidden on Discover, so only your city shows on your profile.' : 'Shown on your profile and on Discover. Never your exact location.'}
          </Txt>
          <Field label="Nationality" value={nationality} onChangeText={setNationality} placeholder="e.g. Nigerian" maxLength={60} />
          <Field label="Languages" value={languages} onChangeText={setLanguages} placeholder="e.g. English, Igbo, Pidgin" maxLength={120} />

          <View style={{ gap: 8 }}>
            <Txt size={12} weight="semibold" color={colors.muted}>
              Gift to message
            </Txt>
            <Txt size={12} color={colors.muted} style={{ lineHeight: 17 }}>
              New people send a gift before they can message you. You earn it as Stars. People you follow can always message you.
            </Txt>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {GIFT_GATES.map((g) => {
                const on = g === gate;
                return (
                  <Pressable key={String(g)} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setGate(g)} style={[styles.chip, on && { backgroundColor: colors.text }]}>
                    {g && <Coin size={13} />}
                    <Txt size={13} weight="bold" color={on ? colors.bg : colors.text}>
                      {g ?? 'Off'}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: gutter, gap: 18, paddingBottom: 40 },
  photosRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 28 },
  face: { width: 104, height: 104, borderRadius: 52 },
  cover: { width: 92, height: 124, borderRadius: radius.md },
  empty: { backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  camera: { position: 'absolute', right: -4, bottom: -4, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.text, borderWidth: 3, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  chip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 36, borderRadius: radius.pill, backgroundColor: colors.surface },
}));
