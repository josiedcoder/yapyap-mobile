import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppleSignIn, useAppleAvailable } from '@/components/apple-sign-in';
import { googleAvailable, GoogleSignIn } from '@/components/google-sign-in';
import { PasswordField } from '@/components/password-field';
import { Button, Field, Header, Txt } from '@/components/ui';
import { api, errorMessage, type Tokens } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useLeaveAuthWhenSignedIn, useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { Me } from '@/lib/types';
import { gutter } from '@/theme';

/** Email sign-up (name, email, password) or sign-in. */
export default function EmailAuthScreen() {
  useLeaveAuthWhenSignedIn();
  const colors = useColors();
  const styles = useStyles();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'signup' | 'signin'>(params.mode === 'signin' ? 'signin' : 'signup');
  const { completeSignIn } = useSession();
  const apple = useAppleAvailable();
  const social = apple || googleAvailable;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signup = mode === 'signup';
  const valid = /\S+@\S+\.\S+/.test(email.trim()) && password.length >= (signup ? 8 : 1) && (!signup || name.trim().length > 0);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ user: Me; tokens: Tokens; isNew: boolean }>(signup ? '/auth/register' : '/auth/login', {
        method: 'POST',
        body: signup ? { name: name.trim(), email: email.trim(), password } : { email: email.trim(), password },
      });
      haptics.success();
      await completeSignIn(result);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Header onBack={() => router.back()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <KeyboardAwareScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" bottomOffset={164}>
          <Txt size={28} weight="display" style={{ letterSpacing: -0.5 }}>
            {signup ? 'Create your account' : 'Welcome back'}
          </Txt>
          <Txt color={colors.muted} style={{ lineHeight: 20 }}>
            {signup ? 'Then we’ll set up your profile.' : social ? 'Sign in the way you signed up.' : 'Sign in with your email and password.'}
          </Txt>
          {!signup && social && (
            <View style={{ gap: 14 }}>
              <AppleSignIn type="signin" />
              <GoogleSignIn type="signin" />
              <View style={styles.or}>
                <View style={styles.orLine} />
                <Txt size={13} color={colors.muted}>
                  or with email
                </Txt>
                <View style={styles.orLine} />
              </View>
            </View>
          )}
          {signup && <Field label="Your name" value={name} onChangeText={setName} placeholder="e.g. Nkechi Obi" autoComplete="name" textContentType="name" maxLength={60} />}
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
          />
          <PasswordField
            label="Password"
            strength={signup}
            value={password}
            onChangeText={setPassword}
            placeholder={signup ? 'Make it strong' : 'Your password'}
            autoComplete={signup ? 'new-password' : 'current-password'}
            textContentType={signup ? 'newPassword' : 'password'}
            onSubmitEditing={() => valid && !busy && void submit()}
          />
          {!signup && (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/forgot-password', params: email.trim() ? { email: email.trim() } : {} })}
              hitSlop={8}
              style={{ alignSelf: 'flex-end' }}>
              <Txt size={14} weight="semibold" color={colors.muted}>
                Forgot password?
              </Txt>
            </Pressable>
          )}
          {error && (
            <Txt color={colors.alert} style={{ lineHeight: 20 }}>
              {error}
            </Txt>
          )}
        </KeyboardAwareScrollView>
        <View style={styles.footer}>
          <Button label={busy ? 'Just a moment…' : signup ? 'Create account' : 'Sign in'} size="lg" block disabled={!valid || busy} onPress={submit} />
          <Button
            label={signup ? 'I already have an account' : 'New here? Create an account'}
            variant="ghost"
            size="md"
            block
            onPress={() => {
              setError(null);
              setMode(signup ? 'signin' : 'signup');
            }}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: gutter, gap: 14 },
  or: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  footer: { paddingHorizontal: gutter, paddingVertical: 10, gap: 4 },
}));
