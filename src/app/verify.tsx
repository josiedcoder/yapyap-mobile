import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Button, Chips, Header, PersonAvatar, Txt, VerifiedTick } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { pickAndUpload } from '@/lib/pick';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import { gutter, radius } from '@/theme';

type Status = { verified: boolean; status: 'pending' | 'approved' | 'rejected' | null; note: string | null; submittedAt: string | null };
type Shot = { key: string; uri: string };

/** What to do in the face video, in order. The camera can't show them while it records, so they're listed first. */
const FACE_STEPS: { title: string; icon: IconName }[] = [
  { title: 'Look straight at the camera', icon: 'user' },
  { title: 'Turn your head to the left', icon: 'back' },
  { title: 'Turn your head to the right', icon: 'chevron' },
  { title: 'Blink twice', icon: 'eye' },
];

const ID_TYPES = ['National ID', 'Passport', 'Driver’s licence', 'Voter’s card', 'Other'] as const;
type IdLabel = (typeof ID_TYPES)[number];
const ID_CODE: Record<IdLabel, string> = { 'National ID': 'national_id', Passport: 'passport', 'Driver’s licence': 'drivers_licence', 'Voter’s card': 'voters_card', Other: 'other' };

/**
 * Asking for the blue tick: a short face video and a photo of a government ID. The YapLive
 * team checks them against the profile photos and approves or declines.
 */
export default function VerifyScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { me } = useSession();
  const status = useQuery({ queryKey: ['verification'], enabled: !!me, queryFn: () => api<Status>('/me/verification') });
  const [video, setVideo] = useState<Shot | null>(null);
  const [idPhoto, setIdPhoto] = useState<Shot | null>(null);
  const [idType, setIdType] = useState<IdLabel>('National ID');
  const [busy, setBusy] = useState<'video' | 'id' | 'send' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  if (!me) return null;
  const hasPhoto = !!(me.photo || me.avatar);
  const s = status.data;

  const recordVideo = async () => {
    setProblem(null);
    setBusy('video');
    try {
      const shot = await pickAndUpload('kyc', { camera: true, front: true, videoOnly: true, maxSeconds: 15 });
      if (shot) setVideo({ key: shot.key, uri: shot.uri });
    } catch (e) {
      setProblem(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const addId = (camera: boolean) => async () => {
    setProblem(null);
    setBusy('id');
    try {
      const shot = await pickAndUpload('kyc', { camera });
      if (shot) setIdPhoto({ key: shot.key, uri: shot.uri });
    } catch (e) {
      setProblem(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  const chooseId = () =>
    Alert.alert('Photo of your ID', 'The whole card or page, with your photo and name easy to read.', [
      { text: 'Take a photo', onPress: () => void addId(true)() },
      { text: 'Choose from photos', onPress: () => void addId(false)() },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const send = async () => {
    if (!video || !idPhoto) return;
    setBusy('send');
    setProblem(null);
    try {
      const next = await api<Status>('/me/verification', { method: 'POST', body: { video: video.key, idPhoto: idPhoto.key, idType: ID_CODE[idType] } });
      qc.setQueryData(['verification'], next);
      haptics.success();
    } catch (e) {
      haptics.error();
      setProblem(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  if (status.isPending) {
    return (
      <SafeAreaView style={styles.screen}>
        <Header title="Get verified" />
        <ActivityIndicator style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }

  if (me.verified || s?.verified) {
    return (
      <Done title="You’re verified" icon={<VerifiedTick size={44} />}>
        The blue tick shows by your name everywhere on YapLive, and you can host events in person.
      </Done>
    );
  }

  if (s?.status === 'pending') {
    return (
      <Done title="We’re checking" icon={<Icon name="clock" size={40} color={colors.text} />}>
        The YapLive team is looking at your face video and ID. You’ll get a notification when it’s done, usually within a day.
      </Done>
    );
  }

  const ready = !!video && !!idPhoto && !busy;
  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Get verified" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: gutter, gap: 16, paddingBottom: 24 }}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <View>
            <PersonAvatar person={me} size={84} ring="transparent" />
            <View style={styles.tickOnAvatar}>
              <VerifiedTick size={22} />
            </View>
          </View>
          <Txt size={15} style={{ textAlign: 'center', lineHeight: 21, maxWidth: 310 }}>
            Record a short face video and add a photo of your ID. Once the team checks them, you get the blue tick everywhere and can host events in person.
          </Txt>
        </View>

        {s?.status === 'rejected' && (
          <View style={styles.problem}>
            <Icon name="info" size={18} color={colors.alert} />
            <Txt size={13} style={{ flex: 1, lineHeight: 18 }}>
              {s.note ? `We couldn’t verify you last time: ${s.note.replace(/[.!?\s]+$/, '')}.` : 'We couldn’t verify you last time.'} You can try again.
            </Txt>
          </View>
        )}

        {!hasPhoto ? (
          <View style={styles.card}>
            <Txt weight="bold">First, add a photo of your face</Txt>
            <Txt size={13} color={colors.muted} style={{ lineHeight: 18 }}>
              The team compares your video and ID with your profile photos, so your main photo needs to show your face clearly.
            </Txt>
            <Button label="Edit profile" variant="light" onPress={() => router.push('/edit-profile')} />
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.stepHead}>
                <Txt size={12} weight="semibold" color={colors.muted}>
                  STEP 1
                </Txt>
                {video && <Icon name="check" size={18} color={colors.success} />}
              </View>
              <Txt weight="bold">Face video</Txt>
              <Txt size={13} color={colors.muted} style={{ lineHeight: 18 }}>
                Use the front camera in good light. Record yourself doing these, slowly, in about 10 seconds:
              </Txt>
              <View style={{ gap: 8, marginVertical: 4 }}>
                {FACE_STEPS.map((f, i) => (
                  <View key={f.title} style={styles.move}>
                    <View style={styles.moveIcon}>
                      <Icon name={f.icon} size={16} color={colors.text} />
                    </View>
                    <Txt size={14} weight="semibold" style={{ flex: 1 }}>
                      {i + 1}. {f.title}
                    </Txt>
                  </View>
                ))}
              </View>
              <Button
                label={busy === 'video' ? 'Uploading…' : video ? 'Record again' : 'Record face video'}
                icon="video"
                variant={video ? 'ghost' : 'primary'}
                disabled={!!busy}
                onPress={() => void recordVideo()}
              />
            </View>

            <View style={styles.card}>
              <View style={styles.stepHead}>
                <Txt size={12} weight="semibold" color={colors.muted}>
                  STEP 2
                </Txt>
                {idPhoto && <Icon name="check" size={18} color={colors.success} />}
              </View>
              <Txt weight="bold">Government ID</Txt>
              <Txt size={13} color={colors.muted} style={{ lineHeight: 18 }}>
                A photo of an ID with your face and name on it.
              </Txt>
              <Chips options={ID_TYPES} value={idType} onChange={setIdType} small />
              <Pressable accessibilityRole="button" accessibilityLabel="Photo of your ID" disabled={!!busy} onPress={chooseId} style={styles.idBox}>
                {idPhoto ? (
                  <Image source={{ uri: idPhoto.uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                ) : busy === 'id' ? (
                  <ActivityIndicator color={colors.muted} />
                ) : (
                  <>
                    <Icon name="camera" size={26} color={colors.muted} />
                    <Txt size={13} weight="semibold" color={colors.muted}>
                      Add a photo of your ID
                    </Txt>
                  </>
                )}
              </Pressable>
            </View>
          </>
        )}

        {!!problem && (
          <View style={styles.problem}>
            <Icon name="info" size={18} color={colors.alert} />
            <Txt size={13} style={{ flex: 1, lineHeight: 18 }}>
              {problem}
            </Txt>
          </View>
        )}

        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Icon name="lock" size={14} color={colors.muted} />
          <Txt size={12} color={colors.muted} style={{ flex: 1, lineHeight: 17 }}>
            Only the YapLive team sees your video and ID. They’re never shown on your profile, and they’re deleted once we’ve checked them.
          </Txt>
        </View>
      </ScrollView>
      {hasPhoto && (
        <View style={styles.footer}>
          <Button label={busy === 'send' ? 'Sending…' : 'Send for review'} size="lg" block disabled={!ready} onPress={() => void send()} />
        </View>
      )}
    </SafeAreaView>
  );
}

function Done({ title, icon, children }: { title: string; icon: React.ReactNode; children: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Verification" />
      <View style={styles.center}>
        <View style={styles.tickBig}>{icon}</View>
        <Txt size={22} weight="display" style={{ textAlign: 'center' }}>
          {title}
        </Txt>
        <Txt color={colors.muted} style={{ textAlign: 'center', lineHeight: 21, maxWidth: 300 }}>
          {children}
        </Txt>
        <Button label="Done" onPress={() => router.back()} style={{ alignSelf: 'stretch', marginTop: 8 }} />
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: gutter * 1.5 },
  tickBig: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  tickOnAvatar: { position: 'absolute', right: -2, bottom: -2, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  card: { gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  stepHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  move: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  moveIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  idBox: { height: 170, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line },
  problem: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.alert },
  footer: { paddingHorizontal: gutter, paddingTop: 10, paddingBottom: 6 },
}));
