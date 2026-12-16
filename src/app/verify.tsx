import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Button, Header, PersonAvatar, Txt, VerifiedTick } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { pickAndUpload } from '@/lib/pick';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { Me } from '@/lib/types';
import { gutter, radius } from '@/theme';

type Shot = { key: string; uri: string };
type Step = 'straight' | 'turned';

const STEPS: { key: Step; title: string; note: string; icon: IconName }[] = [
  { key: 'straight', title: 'Look straight at the camera', note: 'Good light, nothing covering your face', icon: 'user' },
  { key: 'turned', title: 'Turn your head to one side', note: 'About halfway, so we see the side of your face', icon: 'flip' },
];

/** Two selfies, checked against your profile photo, for the blue tick. */
export default function VerifyScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { me } = useSession();
  const [shots, setShots] = useState<Partial<Record<Step, Shot>>>({});
  const [taking, setTaking] = useState<Step | null>(null);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!me) return null;
  const hasPhoto = !!(me.photo || me.avatar);

  const take = async (step: Step) => {
    setProblem(null);
    setTaking(step);
    try {
      const shot = await pickAndUpload('verify', { camera: true, front: true });
      if (shot) setShots((s) => ({ ...s, [step]: { key: shot.key, uri: shot.uri } }));
    } catch (e) {
      setProblem(errorMessage(e));
    } finally {
      setTaking(null);
    }
  };

  const submit = async () => {
    if (!shots.straight || !shots.turned) return;
    setChecking(true);
    setProblem(null);
    try {
      const updated = await api<Me>('/me/verification', { method: 'POST', body: { straight: shots.straight.key, turned: shots.turned.key } });
      qc.setQueryData(['me'], updated);
      void qc.invalidateQueries({ queryKey: ['profile'] });
      haptics.success();
      setDone(true);
    } catch (e) {
      haptics.error();
      // The selfies are deleted after every check, so a retry takes new ones.
      setShots({});
      setProblem(errorMessage(e));
    } finally {
      setChecking(false);
    }
  };

  if (me.verified || done) {
    return (
      <SafeAreaView style={styles.screen}>
        <Header title="Verification" />
        <View style={styles.center}>
          <View style={styles.tickBig}>
            <VerifiedTick size={44} />
          </View>
          <Txt size={22} weight="display" style={{ textAlign: 'center' }}>
            You’re verified
          </Txt>
          <Txt color={colors.muted} style={{ textAlign: 'center', lineHeight: 21, maxWidth: 300 }}>
            The blue tick shows by your name everywhere on YapLive, and you can host events in person. If you change your main photo to a different face, you’ll need to verify again.
          </Txt>
          <Button label="Done" onPress={() => router.back()} style={{ alignSelf: 'stretch', marginTop: 8 }} />
        </View>
      </SafeAreaView>
    );
  }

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
            Take two quick selfies to show you’re the person in your photos. You get the blue tick everywhere, and can host events in person.
          </Txt>
        </View>

        {!hasPhoto ? (
          <View style={styles.card}>
            <Txt weight="bold">First, add a photo of your face</Txt>
            <Txt size={13} color={colors.muted} style={{ lineHeight: 18 }}>
              We match your selfie to your main profile photo, so it needs to show your face clearly.
            </Txt>
            <Button label="Edit profile" variant="light" onPress={() => router.push('/edit-profile')} />
          </View>
        ) : (
          STEPS.map((s, i) => {
            const shot = shots[s.key];
            const locked = i === 1 && !shots.straight;
            return (
              <Pressable
                key={s.key}
                accessibilityRole="button"
                accessibilityLabel={`Step ${i + 1}: ${s.title}`}
                disabled={locked || !!taking || checking}
                onPress={() => void take(s.key)}
                style={[styles.card, styles.step, locked && { opacity: 0.45 }]}>
                <View style={styles.thumb}>
                  {shot ? (
                    <Image source={{ uri: shot.uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                  ) : taking === s.key ? (
                    <ActivityIndicator color={colors.muted} />
                  ) : (
                    <Icon name={s.icon} size={26} color={colors.muted} />
                  )}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt size={12} weight="semibold" color={colors.muted}>
                    STEP {i + 1}
                  </Txt>
                  <Txt weight="bold">{s.title}</Txt>
                  <Txt size={12} color={colors.muted}>
                    {shot ? 'Tap to take it again' : s.note}
                  </Txt>
                </View>
                {shot ? <Icon name="check" color={colors.success} /> : <Icon name="camera" color={colors.muted} />}
              </Pressable>
            );
          })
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
            YapLive checks your selfies itself and deletes them straight away. They’re never shown to anyone.
          </Txt>
        </View>
      </ScrollView>
      {hasPhoto && (
        <View style={styles.footer}>
          <Button label={checking ? 'Checking…' : 'Verify me'} size="lg" block disabled={!shots.straight || !shots.turned || checking} onPress={() => void submit()} />
        </View>
      )}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: gutter * 1.5 },
  tickBig: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  tickOnAvatar: { position: 'absolute', right: -2, bottom: -2, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  card: { gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 56, height: 72, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  problem: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.alert },
  footer: { paddingHorizontal: gutter, paddingTop: 10, paddingBottom: 6 },
}));
