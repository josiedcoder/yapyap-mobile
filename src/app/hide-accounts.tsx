import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button, Empty, Header, PersonAvatar, Txt } from '@/components/ui';
import { ListSkeleton } from '@/components/skeleton';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { makeStyles, useColors } from '@/lib/theme';
import type { Person } from '@/lib/types';
import { gutter, radius } from '@/theme';

/**
 * Admin only: choose accounts this person is hidden from. Hidden accounts don't see
 * each other anywhere (profiles, lives, Discover, search, chats), and neither is told.
 */
export default function HideAccountsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [q, setQ] = useState('');
  const term = q.trim();
  const profile = useQuery({ queryKey: ['user', id], queryFn: () => api<{ person: Person }>(`/users/${encodeURIComponent(id)}`) });
  const hides = useQuery({ queryKey: ['admin-hides', id], queryFn: () => api<{ people: Person[] }>(`/admin/users/${encodeURIComponent(id)}/hides`) });
  const search = useQuery({
    queryKey: ['search', term],
    enabled: term.length > 1,
    queryFn: () => api<{ people: Person[] }>(`/search?q=${encodeURIComponent(term)}`),
  });
  const person = profile.data?.person;
  const hidden = new Set((hides.data?.people ?? []).map((p) => p.id));
  const rows = term.length > 1 ? (search.data?.people ?? []).filter((p) => p.id !== person?.id) : (hides.data?.people ?? []);

  const change = async (other: Person, hide: boolean) => {
    try {
      haptics.tap();
      if (hide) await api(`/admin/users/${encodeURIComponent(id)}/hides`, { method: 'POST', body: { userId: other.id } });
      else await api(`/admin/users/${encodeURIComponent(id)}/hides/${other.id}`, { method: 'DELETE' });
      void qc.invalidateQueries({ queryKey: ['admin-hides', id] });
    } catch (e) {
      Alert.alert('Hide from accounts', errorMessage(e));
    }
  };
  const hide = (other: Person) =>
    Alert.alert(
      `Hide ${person?.name ?? 'this account'} and ${other.name} from each other?`,
      'They won’t see each other’s profiles, lives, stories or chats, and they stop following each other. Neither is told.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Hide', style: 'destructive', onPress: () => void change(other, true) },
      ],
    );

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Hide from accounts" />
      {person && (
        <View style={styles.who}>
          <PersonAvatar person={person} size={40} ring="transparent" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt weight="bold" numberOfLines={1}>
              {person.name}
            </Txt>
            <Txt size={12} color={colors.muted} numberOfLines={1}>
              {`@${person.handle}`}
            </Txt>
          </View>
        </View>
      )}
      <View style={styles.search}>
        <Icon name="search" size={18} color={colors.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search accounts to hide from"
          placeholderTextColor={colors.muted}
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>
      {!term && (
        <Txt size={12} weight="bold" color={colors.muted} style={styles.label}>
          Hidden from
        </Txt>
      )}
      {hides.isPending || (term.length > 1 && search.isPending) ? (
        <ListSkeleton />
      ) : (
        <FlatList
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          data={rows}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ paddingBottom: 40 }}
          ListEmptyComponent={
            term ? (
              <Empty icon="search" title={term.length > 1 ? 'No one matches' : 'Keep typing'} />
            ) : (
              <Empty icon="eyeOff" title="Not hidden from anyone" note="Search for an account above to hide them from each other." />
            )
          }
          renderItem={({ item: p }) => {
            const on = hidden.has(p.id);
            return (
              <View style={styles.row}>
                <PersonAvatar person={p} size={44} ring="transparent" />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt weight="bold" numberOfLines={1}>
                    {p.name}
                  </Txt>
                  <Txt size={12} color={colors.muted} numberOfLines={1}>
                    {`@${p.handle}`}
                  </Txt>
                </View>
                <Button label={on ? 'Unhide' : 'Hide'} variant={on ? 'ghost' : 'light'} size="sm" onPress={() => (on ? void change(p, false) : hide(p))} />
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingTop: 8 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, margin: gutter, marginBottom: 8, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.surface },
  input: { outlineWidth: 0, flex: 1, minWidth: 0, height: 40, color: colors.text, fontSize: 15 },
  label: { paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingVertical: 8 },
}));
