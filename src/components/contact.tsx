import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Icon, type IconName } from '@/components/icon';
import { Group, ListRow, Sheet, SupportAvatar, Txt } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import { gutter } from '@/theme';

/** What admins set in Admin → Contact and social links. Empty means "not shown". */
export type Contact = { email: string; instagram: string; tiktok: string; x: string; facebook: string; youtube: string; whatsapp: string; website: string };

export const SUPPORT_TOPICS: { id: string; label: string; sub: string; icon: IconName }[] = [
  { id: 'complaint', label: 'Complaint', sub: 'Something or someone upset you', icon: 'flag' },
  { id: 'suggestion', label: 'Suggestion', sub: 'An idea to make YapLive better', icon: 'sparkle' },
  { id: 'question', label: 'Question', sub: 'How something works', icon: 'question' },
  { id: 'problem', label: 'Report a problem', sub: 'Something isn’t working', icon: 'info' },
  { id: 'payments', label: 'Payments and coins', sub: 'Purchases, coins, Gold or cash out', icon: 'wallet' },
  { id: 'safety', label: 'Safety concern', sub: 'You or someone else may be at risk', icon: 'shield' },
];

export const topicLabel = (id: string | null) => SUPPORT_TOPICS.find((t) => t.id === id)?.label ?? 'Question';

export const SOCIALS: { key: keyof Contact; label: string; url: (v: string) => string }[] = [
  { key: 'instagram', label: 'Instagram', url: (v) => (v.startsWith('http') ? v : `https://instagram.com/${v.replace(/^@/, '')}`) },
  { key: 'tiktok', label: 'TikTok', url: (v) => (v.startsWith('http') ? v : `https://www.tiktok.com/@${v.replace(/^@/, '')}`) },
  { key: 'x', label: 'X', url: (v) => (v.startsWith('http') ? v : `https://x.com/${v.replace(/^@/, '')}`) },
  { key: 'facebook', label: 'Facebook', url: (v) => (v.startsWith('http') ? v : `https://facebook.com/${v}`) },
  { key: 'youtube', label: 'YouTube', url: (v) => (v.startsWith('http') ? v : `https://youtube.com/@${v.replace(/^@/, '')}`) },
  { key: 'whatsapp', label: 'WhatsApp', url: (v) => (v.startsWith('http') ? v : `https://wa.me/${v.replace(/[^\d]/g, '')}`) },
  { key: 'website', label: 'Website', url: (v) => (v.startsWith('http') ? v : `https://${v}`) },
];

export function useContact() {
  return useQuery({ queryKey: ['contact'], queryFn: () => api<Contact>('/app/contact'), staleTime: 10 * 60_000 });
}

/** Opens the topic picker, then the support chat. Pass `open`/`onClose` to drive it. */
export function SupportTopicSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const start = async (topic: string) => {
    if (busy) return;
    setBusy(topic);
    try {
      const { id } = await api<{ id: string }>('/support/start', { method: 'POST', body: { topic } });
      haptics.success();
      onClose();
      router.push({ pathname: '/chat/[id]', params: { id } });
    } catch (e) {
      Alert.alert('Chat with us', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title="What’s it about?">
      <Group>
        {SUPPORT_TOPICS.map((t, i) => (
          <ListRow key={t.id} icon={t.icon} label={t.label} sub={t.sub} note={busy === t.id ? 'Opening…' : undefined} onPress={() => void start(t.id)} last={i === SUPPORT_TOPICS.length - 1} />
        ))}
      </Group>
    </Sheet>
  );
}

/** The end of your profile: chat with the team, email, and YapLive's social pages. */
export function ContactSection({ inset = true }: { inset?: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const { requireAuth } = useSession();
  const contact = useContact().data;
  const [picking, setPicking] = useState(false);
  const socials = contact ? SOCIALS.filter((s) => contact[s.key]?.trim()) : [];
  return (
    <View style={[styles.wrap, !inset && { paddingHorizontal: 0, paddingTop: 10 }]}>
      <Txt size={16} weight="bold" style={{ marginBottom: 12 }}>
        Contact us
      </Txt>
      <Group>
        <ListRow
          leading={<SupportAvatar size={26} />}
          label="Chat with us"
          sub="Complaints, ideas, questions. We reply in your messages."
          onPress={() => requireAuth('Sign up to chat with the YapLive team.') && setPicking(true)}
          last={!contact?.email}
        />
        {!!contact?.email && <ListRow icon="mail" label="Email us" sub={contact.email} onPress={() => void Linking.openURL(`mailto:${contact.email}`)} last />}
      </Group>
      {socials.length > 0 && (
        <>
          <Txt size={12} weight="bold" color={colors.muted} style={styles.follow}>
            Follow YapLive
          </Txt>
          <View style={styles.socials}>
            {socials.map((s) => (
              <Pressable
                key={s.key}
                accessibilityRole="link"
                accessibilityLabel={s.label}
                onPress={() => void Linking.openURL(s.url(contact![s.key].trim()))}
                style={({ pressed }) => [styles.social, pressed && { opacity: 0.7 }]}>
                <SocialGlyph name={s.key} color={colors.text} />
              </Pressable>
            ))}
          </View>
        </>
      )}
      <SupportTopicSheet open={picking} onClose={() => setPicking(false)} />
    </View>
  );
}

/** Simple line drawings of each network's mark, in the app's icon style. */
export function SocialGlyph({ name, size = 20, color }: { name: keyof Contact; size?: number; color: string }) {
  const stroke = { stroke: color, strokeWidth: 1.8, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  let body: ReactNode;
  switch (name) {
    case 'instagram':
      body = (
        <>
          <Rect x={3} y={3} width={18} height={18} rx={5} {...stroke} />
          <Circle cx={12} cy={12} r={4} {...stroke} />
          <Circle cx={17.3} cy={6.7} r={1.1} fill={color} />
        </>
      );
      break;
    case 'tiktok':
      body = <Path d="M13.5 3v11.8a3.3 3.3 0 1 1-3.3-3.3M13.5 3c.4 2.6 2.4 4.6 5 4.8" {...stroke} />;
      break;
    case 'x':
      body = <Path d="M4 4h4.2L20 20h-4.2zM19.5 4l-6.4 7M4.5 20l6.4-7" {...stroke} />;
      break;
    case 'facebook':
      body = <Path d="M14.5 21v-7.5h2.7l.4-3.2h-3.1V8.4c0-.9.3-1.6 1.6-1.6h1.7V4a21 21 0 0 0-2.5-.1c-2.5 0-4.1 1.5-4.1 4.2v2.3H8.5v3.2h2.7V21" {...stroke} />;
      break;
    case 'youtube':
      body = (
        <>
          <Rect x={2.5} y={5.5} width={19} height={13} rx={4} {...stroke} />
          <Path d="M10.2 9.3v5.4l4.6-2.7z" fill={color} />
        </>
      );
      break;
    case 'whatsapp':
      body = (
        <>
          <Path d="M3.6 20.4 5 16.3a8.6 8.6 0 1 1 3.1 3z" {...stroke} />
          <Path d="M9.2 8.3c.3-.4.8-.4 1 0l.7 1.6c.1.3 0 .5-.2.7l-.5.5c.6 1.2 1.5 2.1 2.7 2.7l.5-.5c.2-.2.5-.3.7-.2l1.6.7c.4.2.4.7 0 1-.7.8-1.6 1.1-2.6.7a8 8 0 0 1-4.4-4.4c-.4-1 0-1.9.5-2.8z" fill={color} />
        </>
      );
      break;
    default:
      return <Icon name="globe" size={size} color={color} />;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {body}
    </Svg>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { paddingHorizontal: gutter, paddingTop: 26, paddingBottom: 8 },
  follow: { marginTop: 18, marginBottom: 10, marginLeft: 4, textTransform: 'uppercase' },
  socials: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  social: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
}));
