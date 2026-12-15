import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  useWindowDimensions,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { SafeAreaView } from "react-native-safe-area-context";

import { PlaceFields, type Place } from "@/components/discovery";
import { Icon } from "@/components/icon";
import { PhotoViewer } from "@/components/photos";
import {
  Button,
  Coin,
  Field,
  Header,
  ListRow,
  Media,
  Sheet,
  Txt,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { haptics } from "@/lib/haptics";
import { pickAndUpload, pickManyAndUpload } from "@/lib/pick";
import { queryClient, useSession } from "@/lib/session";
import { makeStyles, useColors } from "@/lib/theme";
import type { Me } from "@/lib/types";
import { gutter, radius } from "@/theme";

const GIFT_GATES = [null, 10, 20, 50, 100] as const;
const MAX_PHOTOS = 9;

type Picked = { key: string; uri: string };

export default function EditProfileScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  const { width } = useWindowDimensions();
  const [name, setName] = useState(me?.name ?? "");
  const [handle, setHandle] = useState(me?.handle ?? "");
  const [job, setJob] = useState(me?.job ?? "");
  const [bio, setBio] = useState(me?.bio ?? "");
  const [place, setPlace] = useState<Place>({
    town: me?.town ?? "",
    city: me?.city ?? "",
    country: me?.country ?? null,
  });
  const [nationality, setNationality] = useState(me?.nationality ?? "");
  const [languages, setLanguages] = useState(me?.languages ?? "");
  const [gate, setGate] = useState<number | null>(me?.giftToMessage ?? null);
  const [avatar, setAvatar] = useState<Picked | null>(null);
  const [gallery, setGallery] = useState<Picked[]>(() =>
    (me?.photos ?? []).map((p) => ({ key: p.key, uri: p.url })),
  );
  const [galleryChanged, setGalleryChanged] = useState(false);
  const [uploading, setUploading] = useState<"avatar" | "photo" | null>(null);
  const [progress, setProgress] = useState("");
  const [chosen, setChosen] = useState<number | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  if (!me) return null;

  const pickAvatar = async () => {
    setUploading("avatar");
    try {
      const f = await pickAndUpload("avatar", { square: true });
      if (f) setAvatar({ key: f.key, uri: f.uri });
    } catch (e) {
      Alert.alert("Photo", errorMessage(e));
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
    setUploading("photo");
    try {
      await pickManyAndUpload("photo", room, (photo, done, total) => {
        setGallery((g) => [...g, photo].slice(0, MAX_PHOTOS));
        setGalleryChanged(true);
        setProgress(done < total ? `${done + 1}/${total}` : "");
      });
    } catch (e) {
      Alert.alert("Photos", errorMessage(e));
    } finally {
      setUploading(null);
      setProgress("");
    }
  };

  const makeMain = (i: number) =>
    changeGallery([gallery[i]!, ...gallery.filter((_, j) => j !== i)]);
  const remove = (i: number) =>
    changeGallery(gallery.filter((_, j) => j !== i));

  const save = async () => {
    setSaving(true);
    try {
      const updated = await api<Me>("/me", {
        method: "PATCH",
        body: {
          name: name.trim(),
          handle: handle.trim().replace(/^@/, "").toLowerCase(),
          job: job.trim() || null,
          bio: bio.trim(),
          city: place.city.trim() || null,
          town: place.town.trim() || null,
          country: place.country,
          nationality: nationality.trim() || null,
          languages: languages.trim() || null,
          giftToMessage: gate,
          ...(avatar && { avatar: avatar.key }),
          ...(galleryChanged && { photos: gallery.map((g) => g.key) }),
        },
      });
      queryClient.setQueryData(["me"], updated);
      void queryClient.invalidateQueries({ queryKey: ["user"] });
      haptics.success();
      router.back();
    } catch (e) {
      Alert.alert("Couldn’t save", errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const face = avatar?.uri ?? me.avatar;
  const tile = Math.floor((width - gutter * 2 - 16) / 3);

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Edit profile">
        <Button
          label={saving ? "Saving…" : "Save"}
          size="sm"
          disabled={
            saving ||
            !!uploading ||
            name.trim().length < 1 ||
            handle.trim().length < 3
          }
          onPress={save}
          style={{ marginRight: 8 }}
        />
      </Header>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change profile picture"
          onPress={() => void pickAvatar()}
          style={{ alignItems: "center", gap: 8, alignSelf: "center" }}
        >
          <View>
            {face ? (
              <Media source={face} style={styles.face} />
            ) : (
              <View style={[styles.face, styles.empty]} />
            )}
            <View style={styles.camera}>
              {uploading === "avatar" ? (
                <ActivityIndicator size="small" color={colors.bg} />
              ) : (
                <Icon
                  name="camera"
                  size={16}
                  color={colors.bg}
                  strokeWidth={2.2}
                />
              )}
            </View>
          </View>
          <Txt size={12} weight="semibold" color={colors.muted}>
            Profile picture
          </Txt>
        </Pressable>

        <View style={{ gap: 8 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "baseline",
            }}
          >
            <Txt size={12} weight="semibold" color={colors.muted}>
              Photos
            </Txt>
            <Txt size={12} color={colors.muted}>
              {gallery.length}/{MAX_PHOTOS}
            </Txt>
          </View>
          <Txt size={12} color={colors.muted} style={{ lineHeight: 17 }}>
            People swipe through these on your profile. The first one shows on
            Discover. Tap a photo to move or remove it.
          </Txt>
          <View style={styles.grid}>
            {gallery.map((g, i) => (
              <View key={g.key}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Photo ${i + 1}${i === 0 ? ", main photo" : ""}. Options.`}
                  onPress={() => setChosen(i)}
                >
                  <Media
                    source={g.uri}
                    style={[styles.tile, { width: tile, height: tile * 1.3 }]}
                    iconSize={22}
                  />
                </Pressable>
                {i === 0 && (
                  <View pointerEvents="none" style={styles.main}>
                    <Txt size={10} weight="bold" color={colors.bg}>
                      Main
                    </Txt>
                  </View>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove photo ${i + 1}`}
                  hitSlop={8}
                  onPress={() => remove(i)}
                  style={styles.remove}
                >
                  <Icon name="x" size={13} color="#fff" strokeWidth={2.6} />
                </Pressable>
              </View>
            ))}
            {gallery.length < MAX_PHOTOS && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add photos"
                disabled={!!uploading}
                onPress={() => void addPhotos()}
                style={[
                  styles.tile,
                  styles.add,
                  { width: tile, height: tile * 1.3 },
                ]}
              >
                {uploading === "photo" ? (
                  <ActivityIndicator color={colors.muted} />
                ) : (
                  <Icon name="plus" color={colors.muted} />
                )}
                <Txt size={12} weight="semibold" color={colors.muted}>
                  {uploading === "photo" ? progress || "Uploading" : "Add"}
                </Txt>
              </Pressable>
            )}
          </View>
        </View>

        <Field
          label="Name"
          value={name}
          onChangeText={setName}
          maxLength={60}
        />
        <Field
          label="Username"
          value={handle}
          onChangeText={setHandle}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={30}
          hint={`@${handle.replace(/^@/, "").toLowerCase()}`}
        />
        <Field
          label="Profession"
          value={job}
          onChangeText={setJob}
          placeholder="What do you do?"
          maxLength={60}
        />
        <Field
          label="Bio"
          value={bio}
          onChangeText={setBio}
          multiline
          maxLength={300}
          hint={`${bio.length}/300`}
        />
        <PlaceFields value={place} onChange={setPlace} />
        <Txt
          size={12}
          color={colors.muted}
          style={{ marginTop: -8, lineHeight: 17 }}
        >
          {me.discoverable === false
            ? "You’re hidden on Discover, so only your city shows on your profile."
            : "Shown on your profile and on Discover. Never your exact location."}
        </Txt>
        <Field
          label="Nationality"
          value={nationality}
          onChangeText={setNationality}
          placeholder="e.g. Nigerian"
          maxLength={60}
        />
        <Field
          label="Languages"
          value={languages}
          onChangeText={setLanguages}
          placeholder="e.g. English, Igbo, Pidgin"
          maxLength={120}
        />

        <View style={{ gap: 8 }}>
          <Txt size={12} weight="semibold" color={colors.muted}>
            Gift to message
          </Txt>
          <Txt size={12} color={colors.muted} style={{ lineHeight: 17 }}>
            New people send a gift before they can message you. You earn it as
            Gold. People you follow can always message you.
          </Txt>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {GIFT_GATES.map((g) => {
              const on = g === gate;
              return (
                <Pressable
                  key={String(g)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setGate(g)}
                  style={[styles.chip, on && { backgroundColor: colors.text }]}
                >
                  {g && <Coin size={13} />}
                  <Txt
                    size={13}
                    weight="bold"
                    color={on ? colors.bg : colors.text}
                  >
                    {g ?? "Off"}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        </View>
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
          {chosen !== 0 && (
            <ListRow
              icon="star"
              label="Make main photo"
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
      <PhotoViewer
        photos={gallery.map((g) => g.uri)}
        start={viewing}
        onClose={() => setViewing(null)}
      />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: gutter, gap: 18, paddingBottom: 40 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: { borderRadius: radius.md, overflow: "hidden" },
  add: {
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  main: {
    position: "absolute",
    left: 6,
    top: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.yellow,
  },
  remove: {
    position: "absolute",
    right: 6,
    top: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  sheetGroup: {
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  face: { width: 104, height: 104, borderRadius: 52 },
  cover: { width: 92, height: 124, borderRadius: radius.md },
  empty: {
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  camera: {
    position: "absolute",
    right: -4,
    bottom: -4,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.text,
    borderWidth: 3,
    borderColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  chip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
}));
