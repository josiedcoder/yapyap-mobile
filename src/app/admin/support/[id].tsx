import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { topicLabel } from '@/components/contact';
import { Icon } from '@/components/icon';
import { Button, Empty, Header, Media, PersonAvatar, Txt } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { makeStyles, useColors } from '@/lib/theme';
import type { DM, Person } from '@/lib/types';
import { gutter, radius } from '@/theme';

type SupportThread = { id: string; person: Person; topic: string | null; status: 'open' | 'resolved'; startedAt: string; messages: DM[] };

/** One support chat, as admins see it. Replies go out as YapLive Support. */
export default function SupportThreadScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const query = useQuery({ queryKey: ['admin-support-thread', id], queryFn: () => api<SupportThread>(`/admin/support/${id}`), refetchInterval: 5000 });
  const t = query.data;

  const refreshLists = () => {
    void qc.invalidateQueries({ queryKey: ['admin-support'] });
    void qc.invalidateQueries({ queryKey: ['admin-summary'] });
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const m = await api<DM>(`/admin/support/${id}/messages`, { method: 'POST', body: { text } });
      setDraft('');
      haptics.tap();
      qc.setQueryData<SupportThread>(['admin-support-thread', id], (old) => (old ? { ...old, messages: [...old.messages, m] } : old));
      refreshLists();
    } catch (e) {
      Alert.alert('Reply', errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const setStatus = async (status: 'open' | 'resolved') => {
    try {
      await api(`/admin/support/${id}/status`, { method: 'POST', body: { status } });
      haptics.success();
      qc.setQueryData<SupportThread>(['admin-support-thread', id], (old) => (old ? { ...old, status } : old));
      refreshLists();
      if (status === 'resolved') router.back();
    } catch (e) {
      Alert.alert('Support', errorMessage(e));
    }
  };

  if (!t) {
    return (
      <SafeAreaView style={styles.screen}>
        <Header title="Support" />
        {query.isError ? <Empty icon="chat" title="Couldn’t open this chat" note={errorMessage(query.error)} /> : <ActivityIndicator style={{ marginTop: 40 }} color={colors.muted} />}
      </SafeAreaView>
    );
  }

  const p = t.person;
  return (
    <SafeAreaView style={styles.screen}>
      <Header title={p.name} subtitle={`${topicLabel(t.topic)} · ${t.status === 'open' ? 'Open' : 'Resolved'}`} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView ref={scroll} contentContainerStyle={styles.thread} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })} style={styles.who}>
            <PersonAvatar person={p} size={44} ring="transparent" />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt weight="bold" numberOfLines={1}>
                {p.name}
              </Txt>
              <Txt size={12} color={colors.muted} numberOfLines={1}>
                @{p.handle}
                {p.country ? ` · ${p.country}` : ''}
              </Txt>
            </View>
            <Icon name="chevron" size={16} color={colors.muted} />
          </Pressable>
          {t.messages.map((m) => (
            <View key={m.id}>
              {m.day && (
                <Txt size={11} weight="semibold" color={colors.muted} style={styles.day}>
                  {m.day}
                </Txt>
              )}
              <View style={[styles.bubble, m.mine ? styles.mine : styles.theirs]}>
                {m.image && <Media source={{ uri: m.image }} style={styles.photo} />}
                {!!m.text && <Txt color={m.mine ? colors.onYellow : colors.text}>{m.text}</Txt>}
                {m.gift && <Txt color={colors.muted}>🎁 {m.gift.name}</Txt>}
                <Txt size={10} color={m.mine ? colors.onYellow : colors.muted} style={{ opacity: 0.7, alignSelf: 'flex-end' }}>
                  {m.mine ? `Support · ${m.time}` : m.time}
                </Txt>
              </View>
            </View>
          ))}
        </ScrollView>
        <View style={styles.actions}>
          {t.status === 'open' ? (
            <Button label="Mark resolved" icon="check" variant="ghost" size="sm" onPress={() => void setStatus('resolved')} />
          ) : (
            <Button label="Reopen" variant="ghost" size="sm" onPress={() => void setStatus('open')} />
          )}
        </View>
        <View style={styles.bar}>
          <TextInput value={draft} onChangeText={setDraft} placeholder="Reply as YapLive Support…" placeholderTextColor={colors.muted} multiline style={styles.input} />
          <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!draft.trim() || sending} onPress={() => void send()} style={[styles.round, { backgroundColor: draft.trim() ? colors.yellow : colors.surface }]}>
            {sending ? <ActivityIndicator color={colors.onYellow} /> : <Icon name="send" size={20} color={draft.trim() ? colors.onYellow : colors.muted} />}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  thread: { flexGrow: 1, paddingHorizontal: gutter, paddingVertical: 12, gap: 6 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, marginBottom: 12 },
  day: { textAlign: 'center', marginVertical: 10 },
  bubble: { maxWidth: '82%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, gap: 4 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.yellow },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surface },
  photo: { width: 200, height: 260, borderRadius: 14 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12 },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  input: { outlineWidth: 0, flex: 1, minWidth: 0, minHeight: 44, maxHeight: 140, borderRadius: 22, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontSize: 15 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
}));
