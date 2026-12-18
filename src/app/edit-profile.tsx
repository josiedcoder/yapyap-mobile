import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, useWindowDimensions, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CountryField, GenderPicker, PlaceFields, type Gender, type Place } from '@/components/discovery';
import { nationalityCode, nationalityOf } from '@/data/countries';
import { regionOf } from '@/data/regions';
import { Icon } from '@/components/icon';
import { JobPicker } from '@/components/job-picker';
import { interests } from '@/data/interests';
import { PhotoViewer, VideoMark } from '@/components/photos';
import { Button, Field, Header, ListRow, Media, Sheet, Txt } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { MAX_CLIP_SECONDS, pickAndUpload, pickManyAndUpload } from '@/lib/pick';
import { queryClient, useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { Me } from '@/lib/types';
import { gutter, radius } from '@/theme';

const MAX_PHOTOS = 9;

type Picked = { key: string; uri: string; video?: boolean };
const MAX_VIDEOS = 3;

export default function EditProfileScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  const { width } = useWindowDimensions();
  const [name, setName] = useState(me?.name ?? '');
  const [handle, setHandle] = useState(me?.handle ?? '');
  const [job, setJob] = useState(me?.job ?? '');
  const [into, setInto] = useState<string[]>(me?.interests ?? []);
  const [bio, setBio] = useState(me?.bio ?? '');
  const [place, setPlace] = useState<Place>({
    town: me?.town ?? '',
    city: me?.city ?? '',
    country: me?.country ?? null,
  });
  const [region, setRegion] = useState(me?.region ?? '');
  const [gender, setGender] = useState<Gender | null>(me?.gender ?? null);
  // Chosen from the flag list; saved as "Nigerian" (or the country's name). Old free text stays if it isn't a country.
  const [nationalityCodeValue, setNationalityCode] = useState<string | null>(nationalityCode(me?.nationality));
  const [languages, setLanguages] = useState(me?.languages ?? '');
  const [avatar, setAvatar] = useState<Picked | null>(null);
  const [gallery, setGallery] = useState<Picked[]>(() => (me?.photos ?? []).map((p) => ({ key: p.key, uri: p.url, video: p.video })));
  const [galleryChanged, setGalleryChanged] = useState(false);
  const [uploading, setUploading] = useState<'avatar' | 'photo' | null>(null);
  const [progress, setProgress] = useState('');
  const [chosen, setChosen] = useState<number | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  if (!me) return null;

  const pickAvatar = async () => {
    setUploading('avatar');
    try {
      const f = await pickAndUpload('avatar', { square: true });
      if (f) setAvatar({ key: f.key, uri: f.uri });
    } catch (e) {
      Alert.alert('Photo', errorMessage(e));
    } finally {
      setUploading(null);
    }
  };

  const changeGallery = (next: Picked[]) => {
    setGallery(next);
    setGalleryChanged(true);
  };

  const addPhotos = async () => {
    const room = MAX_PHOTOS - gallery.length;
    if (room <= 0) return;
    setUploading('photo');
    try {
      await pickManyAndUpload(room, {
        videos: MAX_VIDEOS - gallery.filter((g) => g.video).length,
        onUploaded: (item, done, total) => {
          setGallery((g) => [...g, item].slice(0, MAX_PHOTOS));
          setGalleryChanged(true);
          setProgress(done < total ? `${done + 1}/${total}` : '');
        },
      });
    } catch (e) {
      Alert.alert('Photos', errorMessage(e));
    } finally {
      setUploading(null);
      setProgress('');
    }
  };

  // The first photo (not video) is the one on Discover.
  const mainIndex = gallery.findIndex((g) => !g.video);
  const makeMain = (i: number) => changeGallery([gallery[i]!, ...gallery.filter((_, j) => j !== i)]);
  const remove = (i: number) => changeGallery(gallery.filter((_, j) => j !== i));

  const save = async () => {
    setSaving(true);
    try {
      const updated = await api<Me>('/me', {
        method: 'PATCH',
        body: {
          name: name.trim(),
          handle: handle.trim().replace(/^@/, '').toLowerCase(),
          job: job.trim() || null,
          interests: into,
          bio: bio.trim(),
          city: place.city.trim() || null,
          town: place.town.trim() || null,
          country: place.country,
          region: (region.trim() || regionOf(place.country, place.city)) ?? null,
          ...(nationalityCodeValue && { nationality: nationalityOf(nationalityCodeValue) }),
          languages: languages.trim() || null,
          ...(gender && { gender }),
          ...(avatar && { avatar: avatar.key }),
          ...(galleryChanged && { photos: gallery.map((g) => g.key) }),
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
  const tile = Math.floor((width - gutter * 2 - 16) / 3);

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Edit profile">
        <Button label={saving ? 'Saving…' : 'Save'} size="sm" disabled={saving || !!uploading || name.trim().length < 1 || handle.trim().length < 3} onPress={save} style={{ marginRight: 8 }} />
      </Header>
      <KeyboardAwareScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" bottomOffset={24}>
        <Pressable accessibilityRole="button" accessibilityLabel="Change profile picture" onPress={() => void pickAvatar()} style={{ alignItems: 'center', gap: 8, alignSelf: 'center' }}>
          <View>
            {face ? <Media source={face} style={styles.face} /> : <View style={[styles.face, styles.empty]} />}
            <View style={styles.camera}>{uploading === 'avatar' ? <ActivityIndicator size="small" color={colors.bg} /> : <Icon name="camera" size={16} color={colors.bg} strokeWidth={2.2} />}</View>
          </View>
          <Txt size={12} weight="semibold" color={colors.muted}>
            Profile picture
          </Txt>
        </Pressable>

        <View style={{ gap: 8 }}>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'baseline',
            }}>
            <Txt size={12} weight="semibold" color={colors.muted}>
              Photos
            </Txt>
            <Txt size={12} color={colors.muted}>
              {gallery.length}/{MAX_PHOTOS}
            </Txt>
          </View>
          <Txt size={12} color={colors.muted} style={{ lineHeight: 17 }}>
            People swipe through these on your profile. Add up to {MAX_VIDEOS} short videos ({MAX_CLIP_SECONDS} seconds each). Your main photo shows on Discover. Tap one to move or remove it.
          </Txt>
          <View style={styles.grid}>
            {gallery.map((g, i) => (
              <View key={g.key}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${g.video ? 'Video' : 'Photo'} ${i + 1}${i === mainIndex ? ', main photo' : ''}. Options.`} onPress={() => setChosen(i)}>
                  {g.video ? (
                    <Media clip={{ video: g.uri }} style={[styles.tile, { width: tile, height: tile * 1.3 }]} iconSize={22} />
                  ) : (
                    <Media source={g.uri} style={[styles.tile, { width: tile, height: tile * 1.3 }]} iconSize={22} />
                  )}
                  {g.video && <VideoMark />}
                </Pressable>
                {i === mainIndex && (
                  <View pointerEvents="none" style={styles.main}>
                    <Txt size={10} weight="bold" color={colors.bg}>
                      Main
                    </Txt>
                  </View>
                )}
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${g.video ? 'video' : 'photo'} ${i + 1}`} hitSlop={8} onPress={() => remove(i)} style={styles.remove}>
                  <Icon name="x" size={13} color="#fff" strokeWidth={2.6} />
                </Pressable>
              </View>
            ))}
            {gallery.length < MAX_PHOTOS && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add photos or videos"
                disabled={!!uploading}
                onPress={() => void addPhotos()}
                style={[styles.tile, styles.add, { width: tile, height: tile * 1.3 }]}>
                {uploading === 'photo' ? <ActivityIndicator color={colors.muted} /> : <Icon name="plus" color={colors.muted} />}
                <Txt size={12} weight="semibold" color={colors.muted}>
                  {uploading === 'photo' ? progress || 'Uploading' : 'Add'}
                </Txt>
              </Pressable>
            )}
          </View>
        </View>

        <Field label="Name" value={name} onChangeText={setName} maxLength={60} />
        <Field label="Username" value={handle} onChangeText={setHandle} autoCapitalize="none" autoCorrect={false} maxLength={30} hint={`@${handle.replace(/^@/, '').toLowerCase()}`} />
        <GenderPicker value={gender} onChange={setGender} />
        <View style={{ gap: 6 }}>
          <Txt size={12} weight="semibold" color={colors.muted}>
            Profession
          </Txt>
          <JobPicker value={job} onChange={setJob} />
        </View>
        <Field label="Bio" value={bio} onChangeText={setBio} multiline maxLength={300} hint={`${bio.length}/300`} />
        <View style={{ gap: 8 }}>
          <Txt size={12} weight="semibold" color={colors.muted}>
            What you’re into
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {interests.map(([icon, t]) => {
              const on = into.includes(t);
              return (
                <Pressable
                  key={t}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  onPress={() => (haptics.select(), setInto((x) => (on ? x.filter((i) => i !== t) : [...x, t])))}
                  style={[styles.interest, on && { backgroundColor: colors.text }]}>
                  <Icon name={icon} size={15} color={on ? colors.bg : colors.muted} />
                  <Txt size={13} weight="semibold" color={on ? colors.bg : colors.text}>
                    {t}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        </View>
        <PlaceFields value={place} onChange={setPlace} />
        <Txt size={12} color={colors.muted} style={{ marginTop: -8, lineHeight: 17 }}>
          {me.discoverable === false ? 'You’re hidden on Discover, so only your city shows on your profile.' : 'Shown on your profile and on Discover. Never your exact location.'}
        </Txt>
        <Field label="State or region" value={region} onChangeText={setRegion} placeholder={regionOf(place.country, place.city) ?? 'e.g. Lagos'} maxLength={60} />
        <CountryField label="Nationality" placeholder="Where you’re from" value={nationalityCodeValue} onChange={setNationalityCode} />
        <Field label="Languages" value={languages} onChangeText={setLanguages} placeholder="e.g. English, Igbo, Pidgin" maxLength={120} />

      </KeyboardAwareScrollView>

      <Sheet open={chosen !== null} onClose={() => setChosen(null)}>
        <View style={styles.sheetGroup}>
          <ListRow
            icon="eye"
            label="View"
            onPress={() => {
              setViewing(chosen);
              setChosen(null);
            }}
            right={null}
          />
          {chosen !== null && chosen !== 0 && (
            <ListRow
              icon="star"
              label={gallery[chosen]?.video ? 'Show it first' : 'Make main photo'}
              onPress={() => {
                if (chosen !== null) makeMain(chosen);
                setChosen(null);
              }}
              right={null}
            />
          )}
          <ListRow
            icon="trash"
            label="Remove"
            danger
            onPress={() => {
              if (chosen !== null) remove(chosen);
              setChosen(null);
            }}
            right={null}
            last
          />
        </View>
      </Sheet>
      <PhotoViewer photos={gallery.map((g) => ({ url: g.uri, video: g.video }))} start={viewing} onClose={() => setViewing(null)} />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  interest: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.surface },
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: gutter, gap: 18, paddingBottom: 40 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { borderRadius: radius.md, overflow: 'hidden' },
  add: {
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  main: {
    position: 'absolute',
    left: 6,
    top: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.yellow,
  },
  remove: {
    position: 'absolute',
    right: 6,
    top: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetGroup: {
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  face: { width: 104, height: 104, borderRadius: 52 },
  cover: { width: 92, height: 124, borderRadius: radius.md },
  empty: {
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  camera: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.text,
    borderWidth: 3,
    borderColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
