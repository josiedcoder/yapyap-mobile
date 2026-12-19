import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SOCIALS, useContact, type Contact } from '@/components/contact';
import { Button, Field, Header } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { makeStyles } from '@/lib/theme';
import { gutter } from '@/theme';

const HINTS: Partial<Record<keyof Contact, string>> = {
  instagram: '@handle or link',
  tiktok: '@handle or link',
  x: '@handle or link',
  facebook: 'Page name or link',
  youtube: '@channel or link',
  whatsapp: 'Phone number with country code, or a wa.me link',
  website: 'yapliveapp.com',
};

/** Admins set the email and social pages shown at the end of everyone's profile. Empty ones are hidden. */
export default function ContactSettingsScreen() {
  const styles = useStyles();
  const qc = useQueryClient();
  const current = useContact().data;
  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Contact and social links" subtitle="Shown at the end of everyone’s profile" />
      {current && <ContactForm initial={current} onSaved={(c) => qc.setQueryData(['contact'], c)} />}
    </SafeAreaView>
  );
}

function ContactForm({ initial, onSaved }: { initial: Contact; onSaved: (c: Contact) => void }) {
  const [form, setForm] = useState<Contact>(initial);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof Contact) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const save = async () => {
    setSaving(true);
    try {
      const saved = await api<Contact>('/admin/contact', { method: 'PUT', body: form });
      onSaved(saved);
      haptics.success();
      router.back();
    } catch (e) {
      Alert.alert('Contact and social links', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView contentContainerStyle={{ padding: gutter, gap: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <Field label="Support email" value={form.email} onChangeText={set('email')} placeholder="support@yapliveapp.com" autoCapitalize="none" keyboardType="email-address" />
        {SOCIALS.map((s) => (
          <Field key={s.key} label={s.label} value={form[s.key]} onChangeText={set(s.key)} placeholder={HINTS[s.key]} autoCapitalize="none" autoCorrect={false} />
        ))}
        <Button label={saving ? 'Saving…' : 'Save'} size="lg" block disabled={saving} onPress={() => void save()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
}));
