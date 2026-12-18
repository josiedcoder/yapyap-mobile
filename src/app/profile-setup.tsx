import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, View } from 'react-native';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CountryField, DiscoverPreview, PlaceFields, type Gender, type Place } from '@/components/discovery';
import { Flag } from '@/components/flag';
import { Icon, type IconName } from '@/components/icon';
import { JobPicker } from '@/components/job-picker';
import { jobOf } from '@/data/jobs';
import { Button, Field, Media, Txt } from '@/components/ui';
import { countryName, nationalityCode, nationalityOf } from '@/data/countries';
import { regionOf } from '@/data/regions';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { deviceCountry } from '@/lib/live-countries';
import { pickAndUpload, pickManyAndUpload } from '@/lib/pick';
import { canLocate, locate } from '@/lib/place';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { Me } from '@/lib/types';
import { gutter, radius } from '@/theme';

const STEPS = [
  { key: 'photo', title: 'Add your photos', note: 'A clear photo of you is a must. Add more so people get to know you.' },
  { key: 'name', title: 'Pick a username', note: 'How people find and mention you. You can change it later.' },
  { key: 'gender', title: 'I am a', note: 'Used to show you the right people on Discover.' },
  { key: 'from', title: 'Where are you from?', note: 'Your nationality shows on your profile.' },
  { key: 'place', title: 'Where are you now?', note: 'We show your town, never your exact location.' },
  { key: 'job', title: 'What do you do?', note: 'Search and pick yours. Optional.' },
  { key: 'interests', title: 'What are you into?', note: 'Pick a few for your feed.' },
] as const;
type StepKey = (typeof STEPS)[number]['key'];

const MAX_EXTRAS = 6;

const interests: [IconName, string][] = [
  ['music', 'Music'], ['smile', 'Comedy'], ['sparkle', 'Dance'], ['games', 'Games'], ['utensils', 'Food'], ['shirt', 'Fashion'],
  ['wand', 'Beauty'], ['ball', 'Sports'], ['dumbbell', 'Fitness'], ['plane', 'Travel'], ['chat', 'Talk shows'], ['mic', 'Podcasts'],
  ['sun', 'Faith'], ['laptop', 'Tech'], ['palette', 'Art'], ['book', 'Books'], ['film', 'Movies'], ['camera', 'Photography'],
  ['paw', 'Pets'], ['car', 'Cars'], ['briefcase', 'Business'], ['cap', 'Education'], ['leaf', 'Nature'], ['news', 'News'],
  ['heart', 'Dating'], ['users', 'Family'],
];


/** After signing up: one question a screen, saved as they go; the photo is required. */
export default function ProfileSetupScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { me } = useSession();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const [photo, setPhoto] = useState<{ key: string; uri: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  // More photos for the gallery: optional, picked several at a time.
  const [extras, setExtras] = useState<{ key: string; uri: string }[]>(() => (me?.photos ?? []).filter((p) => !p.video).map((p) => ({ key: p.key, uri: p.url })));
  const [extrasChanged, setExtrasChanged] = useState(false);
  const [addingExtras, setAddingExtras] = useState(false);
  const [name, setName] = useState(me?.name ?? '');
  const [typedHandle, setHandle] = useState(me?.handle ?? '');
  const [handleEdited, setHandleEdited] = useState(false);
  // The name came with sign-up; ask only if it didn't (Apple can leave it out).
  const [needsName] = useState(() => !me?.name?.trim());
  const [suggestFor, setSuggestFor] = useState(name);
  const [checkHandle, setCheckHandle] = useState(typedHandle);
  const [gender, setGender] = useState<Gender | null>(me?.gender ?? null);
  const [from, setFrom] = useState<string | null>(nationalityCode(me?.nationality) ?? deviceCountry());
  const [place, setPlace] = useState<Place>({ town: me?.town ?? '', city: me?.city ?? '', country: me?.country ?? deviceCountry(), region: me?.region ?? '' });
  const [placeMode, setPlaceMode] = useState<'ask' | 'confirm' | 'manual'>(canLocate ? 'ask' : 'manual');
  const [finding, setFinding] = useState(false);
  const [showMe, setShowMe] = useState(true);
  const [job, setJob] = useState(jobOf(me?.job) ?? '');
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const current = STEPS[step]!;
  const avatar = photo?.uri ?? (typeof me?.avatar === 'string' ? me.avatar : undefined);

  // Free usernames from their first and last name (or the name being typed).
  useEffect(() => {
    const t = setTimeout(() => setSuggestFor(name.trim()), 500);
    return () => clearTimeout(t);
  }, [name]);
  const ideas = useQuery({
    queryKey: ['handle-suggest', needsName ? suggestFor : ''],
    enabled: !needsName || suggestFor.length >= 2,
    staleTime: 60_000,
    queryFn: () => api<{ suggestions: string[] }>(`/me/handle-suggest${needsName ? `?name=${encodeURIComponent(suggestFor)}` : ''}`),
  });
  // Until they type their own, the username is the first free idea (with a typed name) or the one sign-up gave.
  const handle = handleEdited ? typedHandle : (needsName ? ideas.data?.suggestions[0] : typedHandle || ideas.data?.suggestions[0]) ?? typedHandle;
  // The username is checked a moment after typing stops.
  useEffect(() => {
    const t = setTimeout(() => setCheckHandle(handle.trim().toLowerCase().replace(/^@/, '')), 400);
    return () => clearTimeout(t);
  }, [handle]);
  const handleCheck = useQuery({
    queryKey: ['handle-check', checkHandle],
    enabled: checkHandle.length >= 3,
    staleTime: 30_000,
    queryFn: () => api<{ available: boolean; reason: string | null }>(`/me/handle-check?handle=${encodeURIComponent(checkHandle)}`),
  });
  const pickIdea = (h: string) => {
    haptics.select();
    setHandleEdited(true);
    setHandle(h);
  };

  // If the check can't be made, saving checks the username anyway.
  const handleOk =
    checkHandle.length >= 3 && checkHandle === handle.trim().toLowerCase().replace(/^@/, '') && (handleCheck.data?.available === true || handleCheck.isError);

  // A state the person only has to confirm: from the phone's location, or guessed from the city.
  const guessedRegion = place.region || regionOf(place.country, place.city) || '';

  const progress = useAnimatedStyle(() => ({ width: withTiming(`${((step + 1) / STEPS.length) * 100}%`, { duration: 350 }) }));

  const save = async (body: Record<string, unknown>) => {
    setSaving(true);
    try {
      const updated = await api<Me>('/me', { method: 'PATCH', body });
      qc.setQueryData(['me'], updated);
      return true;
    } catch (e) {
      haptics.error();
      Alert.alert('Profile', errorMessage(e));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const choosePhoto = async (camera = false) => {
    try {
      setUploading(true);
      const result = await pickAndUpload('avatar', { square: true, camera, front: camera });
      if (result) {
        setPhoto(result);
        haptics.success();
      }
    } catch (e) {
      Alert.alert('Photo', errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const addExtras = async () => {
    const room = MAX_EXTRAS - extras.length;
    if (room <= 0) return;
    try {
      setAddingExtras(true);
      await pickManyAndUpload(room, {
        onUploaded: (item) => {
          setExtras((x) => [...x, { key: item.key, uri: item.uri }].slice(0, MAX_EXTRAS));
          setExtrasChanged(true);
        },
      });
    } catch (e) {
      Alert.alert('Photos', errorMessage(e));
    } finally {
      setAddingExtras(false);
    }
  };
  const removeExtra = (key: string) => {
    haptics.select();
    setExtras((x) => x.filter((p) => p.key !== key));
    setExtrasChanged(true);
  };

  const findMe = async () => {
    setFinding(true);
    try {
      const found = await locate();
      if (found === 'denied') {
        Alert.alert('Location is off', 'Allow location for YapLive in your phone’s settings, or type your town instead.', [
          { text: 'Type it', style: 'cancel', onPress: () => setPlaceMode('manual') },
          { text: 'Open settings', onPress: () => void Linking.openSettings() },
        ]);
      } else if (found) {
        setPlace({ town: found.town, city: found.city, region: found.region, country: found.country ?? place.country });
        setPlaceMode('confirm');
        haptics.success();
      } else {
        Alert.alert('Location', 'We couldn’t tell where you are. Type your town instead.');
        setPlaceMode('manual');
      }
    } catch {
      Alert.alert('Location', 'We couldn’t find your location. Type your town instead.');
      setPlaceMode('manual');
    } finally {
      setFinding(false);
    }
  };

  const go = (to: number) => {
    haptics.select();
    setStep(to);
  };

  const next = async (key: StepKey = current.key) => {
    const body: Record<string, unknown> =
      key === 'photo'
        ? { ...(photo && { avatar: photo.key }), ...(extrasChanged && { photos: extras.map((p) => p.key) }) }
        : key === 'name'
          ? { ...(needsName && { name: name.trim() }), handle: handle.trim().toLowerCase().replace(/^@/, '') }
          : key === 'gender'
            ? { gender }
            : key === 'from'
              ? { nationality: nationalityOf(from) }
              : key === 'place'
                ? { town: place.town.trim() || null, city: place.city.trim() || null, region: guessedRegion.trim() || null, country: place.country, discoverable: showMe }
                : key === 'job'
                  ? { job: job.trim() || null }
                  : { profileDone: true };
    if (Object.keys(body).length && !(await save(body))) return;
    if (step < STEPS.length - 1) return go(step + 1);
    haptics.success();
    setFinishing(true);
    if (router.canDismiss()) router.dismissAll();
    else router.replace('/');
  };

  const ready: Record<StepKey, boolean> = {
    photo: !!avatar && !uploading && !addingExtras,
    name: (!needsName || !!name.trim()) && handleOk,
    gender: !!gender,
    from: !!from,
    place: placeMode !== 'ask' && (!!place.city.trim() || !!place.town.trim()) && !!place.country,
    job: true,
    interests: picked.size > 0,
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => go(step - 1)}
          disabled={step === 0}
          hitSlop={8}
          style={[styles.back, step === 0 && { opacity: 0 }]}>
          <Icon name="back" />
        </Pressable>
        <View style={styles.track}>
          <Animated.View style={[styles.fill, progress]} />
        </View>
        <Txt size={12} weight="semibold" color={colors.muted} style={{ width: 40, textAlign: 'right' }}>
          {step + 1}/{STEPS.length}
        </Txt>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <KeyboardAwareScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" bottomOffset={114}>
          <Animated.View key={current.key} entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)} style={{ gap: 14 }}>
            <Txt size={26} weight="display" style={{ letterSpacing: -0.4 }}>
              {current.title}
            </Txt>
            <Txt color={colors.muted} style={{ lineHeight: 21 }}>
              {current.note}
            </Txt>

            {current.key === 'photo' && (
              <View style={{ alignItems: 'center', gap: 14, marginTop: 8 }}>
                <Pressable accessibilityRole="button" accessibilityLabel="Choose a photo" onPress={() => void choosePhoto()}>
                  {avatar ? (
                    <Media source={avatar} style={styles.photo} />
                  ) : (
                    <View style={[styles.photo, styles.empty]}>
                      <Icon name="camera" size={40} color={colors.muted} />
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
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button label="Gallery" icon="image" variant="ghost" size="sm" disabled={uploading} onPress={() => void choosePhoto()} />
                  <Button label="Camera" icon="camera" variant="ghost" size="sm" disabled={uploading} onPress={() => void choosePhoto(true)} />
                </View>
                {!!avatar && (
                  <View style={styles.more}>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
                      <Txt weight="bold">More photos</Txt>
                      <Txt size={12} color={colors.muted}>
                        {extras.length}/{MAX_EXTRAS} · optional
                      </Txt>
                    </View>
                    <View style={styles.thumbs}>
                      {extras.map((p) => (
                        <View key={p.key}>
                          <Media source={p.uri} style={styles.thumb} iconSize={18} />
                          <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" hitSlop={8} onPress={() => removeExtra(p.key)} style={styles.thumbX}>
                            <Icon name="x" size={12} color={colors.bg} strokeWidth={2.6} />
                          </Pressable>
                        </View>
                      ))}
                      {extras.length < MAX_EXTRAS && (
                        <Pressable accessibilityRole="button" accessibilityLabel="Add more photos" disabled={addingExtras} onPress={() => void addExtras()} style={[styles.thumb, styles.thumbAdd]}>
                          {addingExtras ? <ActivityIndicator color={colors.muted} /> : <Icon name="plus" size={22} color={colors.muted} />}
                        </Pressable>
                      )}
                    </View>
                  </View>
                )}
              </View>
            )}

            {current.key === 'name' && (
              <>
                {needsName && (
                  <Field label="Your name" value={name} onChangeText={setName} placeholder="e.g. Nkechi Obi" maxLength={60} autoFocus />
                )}
                <Field
                  label="Username"
                  value={handle}
                  onChangeText={(v) => {
                    setHandleEdited(true);
                    setHandle(v);
                  }}
                  placeholder="e.g. nkechi.vibes"
                  autoFocus={!needsName}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={30}
                />
                {checkHandle.length >= 3 && !handleCheck.isError && (
                  <View style={styles.checkRow}>
                    {handleCheck.isFetching ? (
                      <ActivityIndicator size="small" color={colors.muted} />
                    ) : (
                      <Icon name={handleCheck.data?.available ? 'check' : 'x'} size={16} color={handleCheck.data?.available ? colors.success : colors.alert} strokeWidth={2.6} />
                    )}
                    <Txt size={13} color={handleCheck.data?.available ? colors.success : colors.muted}>
                      {handleCheck.isFetching ? 'Checking…' : handleCheck.data?.available ? `@${checkHandle} is all yours` : (handleCheck.data?.reason ?? 'Letters, numbers, dots and underscores')}
                    </Txt>
                  </View>
                )}
                {!!ideas.data?.suggestions.filter((h) => h !== handle).length && (
                  <View style={{ gap: 10, marginTop: 6 }}>
                    <Txt size={12} weight="semibold" color={colors.muted}>
                      Free right now
                    </Txt>
                    <View style={styles.tags}>
                      {ideas.data.suggestions
                        .filter((h) => h !== handle)
                        .map((h) => (
                          <Pressable key={h} accessibilityRole="button" onPress={() => pickIdea(h)} style={styles.tag}>
                            <Txt weight="semibold">@{h}</Txt>
                          </Pressable>
                        ))}
                    </View>
                  </View>
                )}
              </>
            )}

            {current.key === 'gender' && (
              <View style={{ flexDirection: 'row', gap: 12, marginTop: 6 }}>
                {(
                  [
                    ['woman', 'female', 'Woman'],
                    ['man', 'male', 'Man'],
                  ] as const
                ).map(([value, icon, label]) => {
                  const on = gender === value;
                  return (
                    <Pressable
                      key={value}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      onPress={() => {
                        setGender(value);
                        haptics.select();
                      }}
                      style={[styles.genderCard, on && { borderColor: colors.text }]}>
                      <Icon name={icon} size={36} color={on ? colors.text : colors.muted} strokeWidth={1.6} />
                      <Txt size={17} weight="semibold">
                        {label}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {current.key === 'from' && (
              <>
                {from && (
                  <View style={styles.hero}>
                    <Flag code={from} size={56} />
                    <Txt size={20} weight="bold">
                      {nationalityOf(from)}
                    </Txt>
                    <Txt size={13} color={colors.muted}>
                      {countryName(from)}
                    </Txt>
                  </View>
                )}
                <CountryField label="Nationality" placeholder="Choose your country" value={from} onChange={setFrom} />
              </>
            )}

            {current.key === 'place' && (
              <>
                {placeMode === 'ask' && (
                  <View style={{ gap: 10, marginTop: 6 }}>
                    <Button label={finding ? 'Finding you…' : 'Find me'} icon="pin" size="lg" block disabled={finding} onPress={() => void findMe()} />
                    <Button label="I’ll type it" variant="ghost" size="lg" block onPress={() => setPlaceMode('manual')} />
                  </View>
                )}
                {placeMode === 'confirm' && (
                  <View style={styles.spot}>
                    <View style={styles.rings}>
                      <View style={[styles.ring, { width: 76, height: 76, borderRadius: 38, opacity: 0.35 }]} />
                      <View style={[styles.ring, { width: 54, height: 54, borderRadius: 27, opacity: 0.6 }]} />
                      <View style={styles.pinDot}>
                        <Icon name="pin" size={16} color={colors.bg} strokeWidth={2.2} />
                      </View>
                    </View>
                    <Txt size={13} weight="semibold" color={colors.muted}>
                      Looks like you’re in
                    </Txt>
                    <Txt size={20} weight="bold" numberOfLines={2} style={{ textAlign: 'center' }}>
                      {place.town || place.city}
                    </Txt>
                    <View style={styles.spotRow}>
                      <Flag code={place.country} size={18} />
                      <Txt color={colors.muted} numberOfLines={1} style={{ flexShrink: 1 }}>
                        {[place.town ? place.city : null, guessedRegion, countryName(place.country)].filter((v, i, all) => v && all.indexOf(v) === i).join(', ')}
                      </Txt>
                    </View>
                  </View>
                )}
                {placeMode === 'manual' && (
                  <>
                    <PlaceFields value={place} onChange={(v) => setPlace({ ...v, region: v.region ?? place.region })} />
                    {!!place.city.trim() &&
                      (guessedRegion ? (
                        <View style={styles.stateCard}>
                          <Icon name="pin" size={18} color={colors.muted} />
                          <Txt style={{ flex: 1 }}>
                            In <Txt weight="bold">{guessedRegion}</Txt>
                          </Txt>
                          <Pressable accessibilityRole="button" onPress={() => setPlace({ ...place, region: '' })} hitSlop={8}>
                            <Txt size={13} weight="semibold" color={colors.muted}>
                              Change
                            </Txt>
                          </Pressable>
                        </View>
                      ) : (
                        <Field label="State or region" value={place.region ?? ''} onChangeText={(region) => setPlace({ ...place, region })} placeholder="e.g. Lagos" maxLength={60} />
                      ))}
                  </>
                )}
                {placeMode !== 'ask' && <DiscoverPreview visible={showMe} onChange={setShowMe} name={name} photo={avatar} town={place.town.trim() || place.city.trim()} />}
              </>
            )}

            {current.key === 'job' && (
              <>
                <JobPicker value={job} onChange={setJob} />
              </>
            )}

            {current.key === 'interests' && (
              <View style={styles.tags}>
                {interests.map(([icon, t]) => {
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
                      <Icon name={icon} size={17} color={on ? colors.bg : colors.muted} />
                      <Txt weight="semibold" color={on ? colors.bg : colors.text}>
                        {t}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </Animated.View>
        </KeyboardAwareScrollView>

        <View style={styles.footer}>
          {current.key === 'place' && placeMode === 'confirm' ? (
            <View style={{ gap: 8 }}>
              <Button label="Yes, that’s me" size="lg" block disabled={saving} onPress={() => void next('place')} />
              <Button label="Not quite" variant="ghost" size="lg" block onPress={() => setPlaceMode('manual')} />
            </View>
          ) : (
            <Button
              label={saving ? 'Saving…' : current.key === 'interests' ? 'Done' : current.key === 'job' && !job.trim() ? 'Skip' : 'Continue'}
              size="lg"
              block
              haptic={current.key === 'interests' ? 'success' : 'tap'}
              disabled={saving || !ready[current.key] || finishing}
              onPress={() => void next()}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingTop: 8 },
  back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.surface2, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.text },
  body: { padding: gutter, paddingTop: 18, gap: 14 },
  photo: { width: 140, height: 140, borderRadius: 70 },
  more: { alignSelf: 'stretch', gap: 10, marginTop: 10 },
  thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: 72, height: 72, borderRadius: 12 },
  thumbAdd: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  thumbX: { position: 'absolute', top: -5, right: -5, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.text, borderWidth: 2, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  busy: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  empty: { backgroundColor: colors.surface, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  plus: { position: 'absolute', right: 4, bottom: 4, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.text, borderWidth: 3, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -4 },
  genderCard: { flex: 1, height: 128, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: 10 },
  hero: { alignItems: 'center', gap: 6, padding: 20, borderRadius: radius.lg, backgroundColor: colors.surface },
  spot: { alignItems: 'center', gap: 2, paddingVertical: 14, paddingHorizontal: 16, borderRadius: radius.lg, backgroundColor: colors.surface },
  rings: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  ring: { position: 'absolute', borderWidth: 1, borderColor: colors.muted },
  pinDot: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  spotRow: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%', marginTop: 2 },
  stateCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 42, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.surface },
  footer: { paddingHorizontal: gutter, paddingVertical: 10 },
}));
