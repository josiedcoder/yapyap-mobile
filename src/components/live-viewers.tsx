import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from 'react-native';

import { openProfile } from '@/components/person-card';
import { Button, Empty, PersonAvatar, Sheet, Txt, VerifiedTick } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { makeStyles, useColors } from '@/lib/theme';
import { compact, type Person } from '@/lib/types';

export type Viewer = { person: Person; stage: 'requested' | 'invited' | 'on' | null };

/**
 * Who's watching a live. The host of a group live brings people up from here, as on Bigo:
 * Invite sends them a prompt, Accept takes someone who asked. Everyone else sees the
 * audience and can open a profile.
 */
export function ViewersSheet({ liveId, open, onClose, isHost, group, total, onProfile = openProfile }: { liveId: string; open: boolean; onClose: () => void; isHost: boolean; group: boolean; total: number | string; onProfile?: (p: Person) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['live-viewers', liveId],
    enabled: open,
    refetchInterval: open ? 5000 : false,
    queryFn: () => api<{ viewers: Viewer[] }>(`/lives/${liveId}/viewers`),
  });
  const [busy, setBusy] = useState<string | null>(null);
  const viewers = q.data?.viewers ?? [];
  const bring = async (v: Viewer) => {
    setBusy(v.person.id);
    try {
      const res = await api<{ status: 'invited' | 'on' }>(`/lives/${liveId}/stage/${v.person.id}/accept`, { method: 'POST' });
      haptics.success();
      qc.setQueryData<{ viewers: Viewer[] }>(['live-viewers', liveId], (d) => d && { viewers: d.viewers.map((x) => (x.person.id === v.person.id ? { ...x, stage: res.status } : x)) });
    } catch (e) {
      Alert.alert('Stage', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title={`Viewers · ${typeof total === 'number' ? compact(total) : total}`}>
      {isHost && group && (
        <Txt size={13} color={colors.muted} style={{ marginBottom: 6 }}>
          Invite someone and they get asked to come on stage.
        </Txt>
      )}
      {q.isPending && open ? (
        <ActivityIndicator style={{ marginVertical: 24 }} />
      ) : viewers.length === 0 ? (
        <Empty icon="users" title="No one signed in is watching yet" note="People watching without an account aren't listed." />
      ) : (
        <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
          {viewers.map((v) => (
            <View key={v.person.id} style={styles.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${v.person.name}'s profile`}
                onPress={() => {
                  onClose();
                  onProfile(v.person);
                }}
                style={styles.who}>
                <PersonAvatar person={v.person} size={40} ring="transparent" />
                <View style={{ flexShrink: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Txt weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>
                      {v.person.premium ? '👑 ' : ''}
                      {v.person.name}
                    </Txt>
                    {v.person.verified && <VerifiedTick size={14} />}
                  </View>
                  <Txt size={12} color={colors.muted}>
                    {v.stage === 'on' ? 'On stage' : v.stage === 'requested' ? 'Asked to join' : v.stage === 'invited' ? 'Invited' : v.person.level ? `Lv ${v.person.level}` : ' '}
                  </Txt>
                </View>
              </Pressable>
              {isHost && group && v.stage !== 'on' && (
                <Button
                  size="sm"
                  variant={v.stage === 'requested' ? 'primary' : 'ghost'}
                  label={v.stage === 'requested' ? 'Accept' : v.stage === 'invited' ? 'Invited' : 'Invite'}
                  disabled={v.stage === 'invited' || busy === v.person.id}
                  onPress={() => void bring(v)}
                />
              )}
            </View>
          ))}
        </ScrollView>
      )}
    </Sheet>
  );
}

const useStyles = makeStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
}));
