import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { LiveMedia, ParticipantVideo, useLocalControls, useSpeakingIds } from '@/components/live-media';
import { Button, PersonAvatar, Sheet, Txt } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import type { MediaGrant, Person } from '@/lib/types';
import { palettes } from '@/theme';

const palette = palettes.dark;
const TILE = 52;

/**
 * Talk while you play: the other players' faces down the side of the table. Voice and video
 * stay off until you turn yours on; tap a face to see who they are and follow them.
 */
export function GameCall({ matchId, people, done }: { matchId: string; people: Person[]; done: boolean }) {
  const insets = useSafeAreaInsets();
  const [grant, setGrant] = useState<MediaGrant | null>(null);
  const [joining, setJoining] = useState(false);
  const [viewing, setViewing] = useState<Person | null>(null);
  // Who's on the call already, so you know someone's waiting to talk.
  const on = useQuery({
    queryKey: ['match-call', matchId],
    enabled: !grant,
    refetchInterval: 8000,
    queryFn: () => api<{ on: string[] }>(`/games/matches/${matchId}/call`).then((r) => r.on),
  });
  const join = async () => {
    setJoining(true);
    try {
      const r = await api<{ media: MediaGrant }>(`/games/matches/${matchId}/call`, { method: 'POST' });
      haptics.success();
      setGrant(r.media);
    } catch (e) {
      Alert.alert('Voice chat', errorMessage(e));
    } finally {
      setJoining(false);
    }
  };
  if (!people.length) return null;
  const talking = people.filter((p) => on.data?.includes(p.id));

  return (
    <>
      <View pointerEvents="box-none" style={[styles.side, { top: insets.top + 64 }]}>
        {grant ? (
          <LiveMedia grant={grant} publish={false} onDisconnected={() => setGrant(null)}>
            <InCall people={people} onPerson={setViewing} onLeave={() => setGrant(null)} />
          </LiveMedia>
        ) : (
          <>
            {people.map((p) => (
              <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${p.name}'s profile`} onPress={() => setViewing(p)} style={styles.face}>
                <PersonAvatar person={p} size={TILE - 8} ring={talking.includes(p) ? '#2ECC71' : 'transparent'} />
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={talking.length ? `${talking[0]!.name} is on voice. Join` : 'Turn on voice chat'}
              onPress={() => void join()}
              disabled={joining}
              style={[styles.control, talking.length > 0 && { backgroundColor: '#2ECC71' }]}>
              {joining ? <ActivityIndicator color={palette.white} /> : <Icon name="mic-off" size={20} color={palette.white} />}
            </Pressable>
            {talking.length > 0 && (
              <Txt size={10} weight="bold" color={palette.white} style={styles.hint}>
                Join
              </Txt>
            )}
          </>
        )}
      </View>
      <PlayerSheet person={viewing} done={done} onClose={() => setViewing(null)} />
    </>
  );
}

/** On the call: faces (or cameras) of the others, then your own mic, camera and hang up. */
function InCall({ people, onPerson, onLeave }: { people: Person[]; onPerson: (p: Person) => void; onLeave: () => void }) {
  const c = useLocalControls();
  const { me } = useSession();
  const speaking = useSpeakingIds();
  return (
    <>
      {people.map((p) => (
        <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${p.name}'s profile`} onPress={() => onPerson(p)} style={[styles.tile, speaking.includes(p.id) && styles.speaking]}>
          <ParticipantVideo identity={p.id} style={StyleSheet.absoluteFill} fallback={<PersonAvatar person={p} size={TILE - 8} ring="transparent" />} />
        </Pressable>
      ))}
      {c.camOn && me && (
        <View style={[styles.tile, speaking.includes(me.id) && styles.speaking]}>
          <ParticipantVideo identity={me.id} mirror style={StyleSheet.absoluteFill} fallback={<PersonAvatar person={me} size={TILE - 8} ring="transparent" />} />
        </View>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel={c.micOn ? 'Mute' : 'Unmute'} onPress={() => (haptics.select(), c.toggleMic())} style={[styles.control, c.micOn && { backgroundColor: palette.white }]}>
        <Icon name={c.micOn ? 'mic' : 'mic-off'} size={20} color={c.micOn ? '#121212' : palette.white} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={c.camOn ? 'Turn camera off' : 'Turn camera on'} onPress={() => (haptics.select(), c.toggleCamera())} style={[styles.control, c.camOn && { backgroundColor: palette.white }]}>
        <Icon name="video" size={20} color={c.camOn ? '#121212' : palette.white} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Leave voice chat" onPress={onLeave} style={[styles.control, { backgroundColor: palette.live }]}>
        <Icon name="x" size={20} color={palette.white} />
      </Pressable>
    </>
  );
}

/** Someone you're playing: who they are, follow them, and (once the game's over) their profile. */
function PlayerSheet({ person, done, onClose }: { person: Person | null; done: boolean; onClose: () => void }) {
  const { requireAuth } = useSession();
  const profile = useQuery({
    queryKey: ['user', person?.id],
    enabled: !!person,
    queryFn: () => api<{ isFollowing: boolean; followers: string; bio: string | null }>(`/users/${person!.id}`),
  });
  const [flip, setFlip] = useState<boolean | null>(null);
  const following = flip ?? profile.data?.isFollowing ?? false;
  const follow = async () => {
    if (!person || !requireAuth(`follow ${person.name}`)) return;
    haptics.tap();
    setFlip(!following);
    try {
      await api(`/users/${person.id}/follow`, { method: following ? 'DELETE' : 'POST' });
    } catch (e) {
      setFlip(following);
      Alert.alert('Follow', errorMessage(e));
    }
  };
  const open = () => {
    if (!person) return;
    onClose();
    router.push({ pathname: '/user/[id]', params: { id: person.id } });
  };
  return (
    <Sheet
      open={!!person}
      onClose={() => {
        setFlip(null);
        onClose();
      }}>
      {person && (
        <View style={{ alignItems: 'center', gap: 6, paddingVertical: 8 }}>
          <PersonAvatar person={person} size={76} ring="transparent" />
          <Txt size={20} weight="display">
            {person.name}
          </Txt>
          <Txt size={13} color={palette.muted}>
            {[`@${person.handle}`, person.city, profile.data ? `${profile.data.followers} followers` : null].filter(Boolean).join(' · ')}
          </Txt>
          {!!profile.data?.bio && (
            <Txt size={13} color={palette.muted} numberOfLines={3} style={{ textAlign: 'center', marginTop: 4 }}>
              {profile.data.bio}
            </Txt>
          )}
          <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 12 }}>
            <Button label={following ? 'Following' : 'Follow'} variant={following ? 'ghost' : 'primary'} size="lg" block onPress={() => void follow()} />
            {done ? (
              <Button label="View profile" variant="light" size="lg" block onPress={open} />
            ) : (
              <Txt size={12} color={palette.muted} style={{ textAlign: 'center' }}>
                Their full profile opens once the game is over.
              </Txt>
            )}
          </View>
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  side: { position: 'absolute', right: 10, alignItems: 'center', gap: 8 },
  face: { width: TILE, height: TILE, borderRadius: TILE / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },
  tile: { width: TILE, height: TILE * 1.35, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)', borderWidth: 2, borderColor: 'transparent' },
  speaking: { borderColor: '#2ECC71' },
  control: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  hint: { marginTop: -4 },
});
