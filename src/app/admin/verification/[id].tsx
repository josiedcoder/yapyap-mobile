import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button, Empty, Field, Header, PersonAvatar, Sheet, Txt, VerifiedTick } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { makeStyles, useColors } from '@/lib/theme';
import { ago, ID_LABEL } from '@/lib/verification';
import type { Person } from '@/lib/types';
import { gutter, radius } from '@/theme';

type Detail = {
  id: string;
  person: Person;
  status: 'pending' | 'approved' | 'rejected';
  idType: string;
  note: string | null;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  /** Short-lived private links; gone once it's decided. */
  video: string | null;
  idPhoto: string | null;
  photos: string[];
  earlierRequests: number;
  joined: string;
};

const REASONS = ['The ID is hard to read', 'The face doesn’t match the ID', 'The video doesn’t show the steps', 'The name doesn’t match the ID', 'Other'] as const;
type Reason = (typeof REASONS)[number];

/** One blue tick request: the face video, the ID, and their profile photos side by side. */
export default function VerificationReview() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  // The file links expire after 15 minutes, so don't keep an old copy.
  const query = useQuery({ queryKey: ['admin-verification', id], staleTime: 0, gcTime: 0, queryFn: () => api<Detail>(`/admin/verifications/${id}`) });
  const [zoom, setZoom] = useState<string | null>(null);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState<Reason>(REASONS[0]);
  const [other, setOther] = useState('');
  const [busy, setBusy] = useState(false);
  const d = query.data;

  const decide = async (approve: boolean) => {
    if (!d) return;
    const note = reason === 'Other' ? other.trim() : reason;
    if (!approve && !note) return Alert.alert('Decline', 'Say why, so they know what to fix.');
    setBusy(true);
    try {
      await api(`/admin/verifications/${d.id}/${approve ? 'approve' : 'reject'}`, { method: 'POST', body: approve ? {} : { note } });
      haptics.success();
      setDeclining(false);
      void qc.invalidateQueries({ queryKey: ['admin-verifications'] });
      void qc.invalidateQueries({ queryKey: ['admin-summary'] });
      void qc.invalidateQueries({ queryKey: ['user', d.person.id] });
      router.back();
    } catch (e) {
      Alert.alert('Verification', errorMessage(e));
      void query.refetch();
    } finally {
      setBusy(false);
    }
  };

  const approve = () =>
    Alert.alert(`Give ${d?.person.name} the blue tick?`, 'They get a notification, and they can host events in person. The video and ID are deleted.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Approve', onPress: () => void decide(true) },
    ]);

  if (query.isPending) {
    return (
      <SafeAreaView style={styles.screen}>
        <Header title="Blue tick request" />
        <ActivityIndicator style={{ marginTop: 60 }} />
      </SafeAreaView>
    );
  }
  if (!d) {
    return (
      <SafeAreaView style={styles.screen}>
        <Header title="Blue tick request" />
        <Empty icon="info" title="Couldn’t load this request" note={query.error ? errorMessage(query.error) : undefined} />
      </SafeAreaView>
    );
  }

  const pending = d.status === 'pending';
  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Blue tick request" />
      <ScrollView contentContainerStyle={{ padding: gutter, gap: 16, paddingBottom: 30 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${d.person.name}'s profile`} onPress={() => router.push({ pathname: '/user/[id]', params: { id: d.person.id } })} style={styles.who}>
          <PersonAvatar person={d.person} size={52} ring="transparent" />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Txt size={17} weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                {d.person.name}
              </Txt>
              {d.person.verified && <VerifiedTick size={15} />}
            </View>
            <Txt size={12} color={colors.muted} numberOfLines={1}>
              @{d.person.handle} · joined {new Date(d.joined).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
            </Txt>
            <Txt size={12} color={colors.muted}>
              {ID_LABEL[d.idType] ?? d.idType} · sent {ago(d.createdAt)}
              {d.earlierRequests ? ` · ${d.earlierRequests} earlier ${d.earlierRequests === 1 ? 'request' : 'requests'}` : ''}
            </Txt>
          </View>
          <Icon name="chevron" size={16} color={colors.muted} />
        </Pressable>

        {!pending && (
          <View style={styles.decided}>
            <Icon name={d.status === 'approved' ? 'check' : 'x'} size={18} color={d.status === 'approved' ? colors.success : colors.alert} />
            <Txt size={13} style={{ flex: 1, lineHeight: 18 }}>
              {d.status === 'approved' ? 'Approved' : 'Declined'}
              {d.reviewedBy ? ` by ${d.reviewedBy}` : ''}
              {d.reviewedAt ? ` · ${ago(d.reviewedAt)}` : ''}
              {d.note ? `\n“${d.note}”` : ''}
              {'\n'}The video and ID were deleted.
            </Txt>
          </View>
        )}

        {pending && (
          <>
            <Section title="Face video" note="Look, turn left, turn right, blink twice">
              {d.video ? <FaceVideo uri={d.video} /> : <Missing />}
            </Section>

            <Section title={ID_LABEL[d.idType] ?? 'ID'} note="Tap to see it bigger">
              {d.idPhoto ? (
                <Pressable accessibilityRole="button" accessibilityLabel="See the ID bigger" onPress={() => setZoom(d.idPhoto)}>
                  <Image source={{ uri: d.idPhoto }} style={styles.idPhoto} contentFit="contain" />
                </Pressable>
              ) : (
                <Missing />
              )}
            </Section>
          </>
        )}

        <Section title="Profile photos" note="Compare with the video and ID">
          {d.photos.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {d.photos.map((p) => (
                <Pressable key={p} accessibilityRole="button" accessibilityLabel="See the photo bigger" onPress={() => setZoom(p)}>
                  <Image source={{ uri: p }} style={styles.photo} contentFit="cover" />
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <Txt size={13} color={colors.muted}>
              No profile photos.
            </Txt>
          )}
        </Section>
      </ScrollView>

      {pending && (
        <View style={styles.footer}>
          <Button label="Decline" variant="ghost" size="lg" style={{ flex: 1 }} disabled={busy} onPress={() => setDeclining(true)} />
          <Button label="Approve" icon="verified" size="lg" style={{ flex: 1 }} disabled={busy} haptic="success" onPress={approve} />
        </View>
      )}

      <Sheet open={declining} onClose={() => setDeclining(false)} title="Why decline?">
        <Txt size={13} color={colors.muted} style={{ marginBottom: 8 }}>
          They see this and can try again.
        </Txt>
        <View style={{ gap: 8 }}>
          {REASONS.map((r) => (
            <Pressable key={r} accessibilityRole="radio" accessibilityState={{ checked: reason === r }} onPress={() => setReason(r)} style={[styles.reason, reason === r && { borderColor: colors.text }]}>
              <View style={[styles.radio, reason === r && { borderColor: colors.text }]}>{reason === r && <View style={styles.radioDot} />}</View>
              <Txt weight="semibold" style={{ flex: 1 }}>
                {r}
              </Txt>
            </Pressable>
          ))}
          {reason === 'Other' && <Field label="Reason" value={other} onChangeText={setOther} placeholder="What should they fix?" maxLength={200} />}
        </View>
        <Button label={busy ? 'Declining…' : 'Decline'} size="lg" block disabled={busy} onPress={() => void decide(false)} style={{ marginTop: 14 }} />
      </Sheet>

      <Modal visible={!!zoom} transparent animationType="fade" onRequestClose={() => setZoom(null)}>
        <Pressable accessibilityLabel="Close" onPress={() => setZoom(null)} style={styles.zoom}>
          {zoom && <Image source={{ uri: zoom }} style={StyleSheet.absoluteFill} contentFit="contain" />}
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function FaceVideo({ uri }: { uri: string }) {
  const styles = useStyles();
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return <VideoView player={player} style={styles.video} contentFit="contain" nativeControls />;
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Txt weight="bold">{title}</Txt>
        {!!note && (
          <Txt size={12} color={colors.muted} style={{ flex: 1 }} numberOfLines={1}>
            {note}
          </Txt>
        )}
      </View>
      {children}
    </View>
  );
}

function Missing() {
  const colors = useColors();
  return (
    <Txt size={13} color={colors.muted}>
      Not available.
    </Txt>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface },
  decided: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface },
  video: { width: '100%', height: 420, borderRadius: 14, backgroundColor: '#000' },
  idPhoto: { width: '100%', height: 230, borderRadius: 14, backgroundColor: colors.surface },
  photo: { width: 120, height: 160, borderRadius: 12, backgroundColor: colors.surface },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: gutter, paddingTop: 10, paddingBottom: 6 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.line },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.text },
  zoom: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)' },
}));
