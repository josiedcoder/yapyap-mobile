import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GenderPicker, PlaceFields, type Gender, type Place } from '@/components/discovery';
import { Icon } from '@/components/icon';
import { Button, Field, Group, ListRow, Media, Toggle, Txt } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { pickAndUpload } from '@/lib/pick';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { Me } from '@/lib/types';
import { gutter, radius } from '@/theme';

const interests = ['Music', 'Comedy', 'Dance', 'Games', 'Food', 'Fashion', 'Beauty', 'Sports', 'Travel', 'Talk shows', 'Faith', 'Tech'];

/** After signing up: photo and name, then Discover (town, shown or hidden), then what they're into. */
export default function ProfileSetupScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { me } = useSession();
  const [step, setStep] = useState(0);
  const [gender, setGender] = useState<Gender | null>(me?.gender ?? null);
  const [photo, setPhoto] = useState<{ key: string; uri: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [name, setName] = useState(me?.name ?? '');
  const [handle, setHandle] = useState(me?.handle ?? '');
  const [job, setJob] = useState(me?.job ?? '');
  const [place, setPlace] = useState<Place>({ town: me?.town ?? '', city: me?.city ?? '', country: me?.country ?? null });
  const [showMe, setShowMe] = useState(true);
  const [picked, setPicked] = useState<Set<string>>(new Set(['Music', 'Comedy']));
  const [saving, setSaving] = useState(false);

  const choosePhoto = async () => {
    try {
      setUploading(true);
      const result = await pickAndUpload('avatar', { square: true });
      if (result) setPhoto(result);
    } catch (e) {
      Alert.alert('Photo', errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const save = async (body: Record<string, unknown>) => {
    setSaving(true);
    try {
      const updated = await api<Me>('/me', {
        method: 'PATCH',
        body,
      });
      qc.setQueryData(['me'], updated);
      return true;
    } catch (e) {
      Alert.alert('Profile', errorMessage(e));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const next = async () => {
    if (step === 0) {
      const saved = await save({
        name: name.trim(),
        handle: handle.trim().toLowerCase().replace(/^@/, ''),
        job: job.trim() || null,
        ...(gender && { gender }),
        ...(photo && { avatar: photo.key }),
      });
      if (saved) setStep(1);
      return;
    }
    if (step === 1) {
      if (await save({ town: place.town.trim() || null, city: place.city.trim() || null, country: place.country, discoverable: showMe, profileDone: true })) setStep(2);
      return;
    }
    haptics.success();
    if (router.canDismiss()) router.dismissAll();
    else router.replace('/');
  };

  const avatar = photo?.uri ?? (me?.avatar as string | undefined);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.progress}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.dash, i <= step && { backgroundColor: colors.text }]} />
        ))}
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <KeyboardAwareScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" bottomOffset={114}>
          {step === 0 ? (
            <>
              <Txt size={28} weight="display" style={{ letterSpacing: -0.5 }}>
                Set up your profile
              </Txt>
              <Txt color={colors.muted}>This is what people see when they find you.</Txt>
              <Pressable accessibilityRole="button" accessibilityLabel="Add a photo" onPress={choosePhoto} style={{ alignSelf: 'center', marginVertical: 8 }}>
                {avatar ? (
                  <Media source={avatar} style={styles.photo} />
                ) : (
                  <View style={[styles.photo, styles.empty]}>
                    <Icon name="camera" size={30} color={colors.muted} />
                  </View>
                )}
                {uploading && (
                  <View style={[styles.photo, styles.busy]}>
                    <ActivityIndicator color="#fff" />
                  </View>
                )}
                <View style={styles.plus}>
                  <Icon name="plus" size={16} color={colors.bg} strokeWidth={2.6} />
                </View>
              </Pressable>
              <Field label="Name" value={name} onChangeText={setName} placeholder="Your name" maxLength={60} />
              <Field label="Username" value={handle} onChangeText={setHandle} placeholder="e.g. nkechi.vibes" autoCapitalize="none" maxLength={30} hint="Letters, numbers, dots and underscores" />
              <GenderPicker value={gender} onChange={setGender} />
              <Field label="What do you do?" value={job} onChangeText={setJob} placeholder="e.g. Nurse, DJ, Student" maxLength={60} />
            </>
          ) : step === 1 ? (
            <>
              <Txt size={28} weight="display" style={{ letterSpacing: -0.5 }}>
                Get discovered
              </Txt>
              <Txt color={colors.muted}>Discover is where people find new friends and creators near them.</Txt>
              <Group>
                <ListRow
                  icon="eye"
                  label="Show me on Discover"
                  sub={showMe ? 'People can find you and see your town' : 'You’re hidden. People can still find you by name.'}
                  right={<Toggle value={showMe} onChange={setShowMe} label="Show me on Discover" />}
                  last
                />
              </Group>
              <PlaceFields value={place} onChange={setPlace} />
              <Txt size={12} color={colors.muted} style={{ lineHeight: 17 }}>
                We only show the name of your town, never your exact location. You can change this any time in Settings.
              </Txt>
            </>
          ) : (
            <>
              <Txt size={28} weight="display" style={{ letterSpacing: -0.5 }}>
                What are you into?
              </Txt>
              <Txt color={colors.muted}>Pick a few. We’ll show you lives and houses you’ll like.</Txt>
              <View style={styles.tags}>
                {interests.map((t) => {
                  const on = picked.has(t);
                  return (
                    <Pressable
                      key={t}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      onPress={() => {
                        haptics.select();
                        setPicked((s) => {
                          const n = new Set(s);
                          if (n.has(t)) n.delete(t);
                          else n.add(t);
                          return n;
                        });
                      }}
                      style={[styles.tag, on && { backgroundColor: colors.text }]}>
                      {on && <Icon name="check" size={14} color={colors.bg} strokeWidth={2.6} />}
                      <Txt weight="semibold" color={on ? colors.bg : colors.text}>
                        {t}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
        </KeyboardAwareScrollView>
        <View style={styles.footer}>
          <Button
            label={step < 2 ? (saving ? 'Saving…' : 'Next') : 'Start yapping'}
            size="lg"
            block
            haptic={step === 2 ? 'success' : 'tap'}
            disabled={step === 0 ? !name.trim() || handle.trim().length < 3 || !gender || saving || uploading : step === 1 ? saving : picked.size < 1}
            onPress={next}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  progress: { flexDirection: 'row', gap: 6, paddingHorizontal: gutter, paddingTop: 12 },
  dash: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.surface2 },
  body: { padding: gutter, gap: 14 },
  photo: { width: 120, height: 120, borderRadius: 60 },
  busy: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  empty: { backgroundColor: colors.surface, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  plus: { position: 'absolute', right: 4, bottom: 4, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.text, borderWidth: 3, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 42, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.surface },
  footer: { paddingHorizontal: gutter, paddingVertical: 10 },
}));
