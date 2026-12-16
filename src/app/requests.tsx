import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Empty, Header, PersonAvatar, PremiumBadge, Txt, VerifiedTick } from '@/components/ui';
import { ListSkeleton } from '@/components/skeleton';
import { api, errorMessage } from '@/lib/api';
import { makeStyles, useColors } from '@/lib/theme';
import type { Conversation } from '@/lib/types';
import { gutter, radius } from '@/theme';

export default function RequestsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['conversations', 'requests'], queryFn: () => api<{ requests: Conversation[] }>('/conversations/requests') });
  const list = query.data?.requests ?? [];
  const drop = (id: string) => {
    qc.setQueryData<{ requests: Conversation[] }>(['conversations', 'requests'], (old) => old && { requests: old.requests.filter((r) => r.id !== id) });
    void qc.invalidateQueries({ queryKey: ['conversations'] });
    void qc.invalidateQueries({ queryKey: ['badges'] });
  };
  const decide = async (c: Conversation, accept: boolean) => {
    try {
      await api(`/conversations/${c.id}${accept ? '/accept' : ''}`, { method: accept ? 'POST' : 'DELETE' });
      drop(c.id);
      if (accept) router.push({ pathname: '/chat/[id]', params: { id: c.id } });
    } catch (e) {
      Alert.alert('Requests', errorMessage(e));
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Message requests" subtitle="From people you don't follow" />
      {query.isPending ? (
        <ListSkeleton />
      ) : (
        <FlatList showsVerticalScrollIndicator={false}
          data={list}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ padding: gutter, gap: 10, paddingBottom: 40 }}
          ListHeaderComponent={
            <Txt size={13} color={colors.muted} style={{ lineHeight: 19 }}>
              They won’t know you’ve seen their message until you accept. Accept to reply, or delete to remove it.
            </Txt>
          }
          ListEmptyComponent={<Empty icon="chat" title="No requests" note="New messages from people you don't follow land here." />}
          renderItem={({ item: r }) => (
            <View style={styles.card}>
              <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/user/[id]', params: { id: r.person.id } })} style={styles.row}>
                <PersonAvatar person={r.person} size={48} ring="transparent" />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.nameRow}>
                    <Txt weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                      {r.person.name}
                    </Txt>
                    {r.person.verified && <VerifiedTick size={13} />}
                    {r.person.premium && <PremiumBadge size={13} />}
                    <Txt size={12} color={colors.muted}>
                      · {r.time}
                    </Txt>
                  </View>
                  <Txt size={12} color={colors.muted} numberOfLines={1}>
                    {[r.person.job, r.person.city].filter(Boolean).join(' · ') || `@${r.person.handle}`}
                  </Txt>
                </View>
              </Pressable>
              <Txt size={14} style={styles.quote}>
                {r.last}
              </Txt>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button label="Delete" variant="ghost" size="sm" onPress={() => void decide(r, false)} style={{ flex: 1 }} />
                <Button label="Accept" variant="light" size="sm" haptic="success" onPress={() => void decide(r, true)} style={{ flex: 1 }} />
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  card: { padding: 14, gap: 12, borderRadius: radius.md, backgroundColor: colors.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  quote: { lineHeight: 20, padding: 12, borderRadius: 12, backgroundColor: colors.surface2 },
}));
