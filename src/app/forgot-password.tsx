import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PasswordField } from '@/components/password-field';
import { Button, Field, Header, Txt } from '@/components/ui';
import { api, errorMessage, type Tokens } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { Me } from '@/lib/types';
import { fonts, gutter, radius } from '@/theme';

const CODE_LENGTH = 6;

/** Forgot password: an emailed 6-digit code, then a new password, then you're signed in. */
export default function ForgotPasswordScreen() {
  const colors = useColors();
  const styles = useStyles();
  const params = useLocalSearchParams<{ email?: string }>();
  const { completeSignIn } = useSession();
  const [stage, setStage] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const codeInput = useRef<ComponentRef<typeof TextInput>>(null);

  // Counts down to when another code can be sent.
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const validEmail = /\S+@\S+\.\S+/.test(email.trim());

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ ok: boolean; wait?: number }>('/auth/password/forgot', { method: 'POST', body: { email: email.trim() } });
      setWait(res.wait ?? 60);
      setStage('code');
      haptics.success();
      setTimeout(() => codeInput.current?.focus(), 350);
    } catch (e) {
      haptics.error();
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ user: Me; tokens: Tokens; isNew: boolean }>('/auth/password/reset', {
        method: 'POST',
        body: { email: email.trim(), code, password },
      });
      haptics.success();
      await completeSignIn(result);
    } catch (e) {
      haptics.error();
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <Header onBack={() => (stage === 'code' ? (setStage('email'), setError(null)) : router.back())} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <KeyboardAwareScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" bottomOffset={120}>
          <Animated.View key={stage} entering={FadeIn.duration(220)} style={{ gap: 14 }}>
            {stage === 'email' ? (
              <>
                <Txt size={28} weight="display" style={{ letterSpacing: -0.5 }}>
                  Forgot your password?
                </Txt>
                <Txt color={colors.muted} style={{ lineHeight: 21 }}>
                  Enter your email and we’ll send you a code to set a new one.
                </Txt>
                <Field
                  label="Email"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  textContentType="emailAddress"
                  autoFocus={!params.email}
                  onSubmitEditing={() => validEmail && !busy && void send()}
                />
              </>
            ) : (
              <>
                <Txt size={28} weight="display" style={{ letterSpacing: -0.5 }}>
                  Check your email
                </Txt>
                <Txt color={colors.muted} style={{ lineHeight: 21 }}>
                  If <Txt weight="bold">{email.trim()}</Txt> has an account, a 6-digit code is on its way. It works for 15 minutes.
                </Txt>
                <Pressable accessibilityRole="button" accessibilityLabel="Enter the code" onPress={() => codeInput.current?.focus()} style={styles.boxes}>
                  {Array.from({ length: CODE_LENGTH }, (_, i) => {
                    const digit = code[i];
                    const active = i === Math.min(code.length, CODE_LENGTH - 1);
                    return (
                      <View key={i} style={[styles.box, active && { borderColor: colors.text }, !!digit && { backgroundColor: colors.surface2 }]}>
                        {digit ? <Txt style={styles.digit}>{digit}</Txt> : null}
                      </View>
                    );
                  })}
                  <TextInput
                    ref={codeInput}
                    value={code}
                    onChangeText={(v) => {
                      const digits = v.replace(/\D/g, '').slice(0, CODE_LENGTH);
                      if (digits.length > code.length) haptics.select();
                      setCode(digits);
                    }}
                    keyboardType="number-pad"
                    textContentType="oneTimeCode"
                    autoComplete="one-time-code"
                    maxLength={CODE_LENGTH}
                    caretHidden
                    style={styles.hiddenInput}
                  />
                </Pressable>
                <PasswordField
                  label="New password"
                  strength
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Make it strong"
                  autoComplete="new-password"
                  textContentType="newPassword"
                />
                <Pressable accessibilityRole="button" disabled={wait > 0 || busy} onPress={() => void send()} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
                  <Txt size={14} weight="semibold" color={wait > 0 ? colors.muted : colors.text}>
                    {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
                  </Txt>
                </Pressable>
              </>
            )}
            {error && (
              <Txt color={colors.alert} style={{ lineHeight: 20 }}>
                {error}
              </Txt>
            )}
          </Animated.View>
        </KeyboardAwareScrollView>
        <View style={styles.footer}>
          {stage === 'email' ? (
            <Button label={busy ? 'Sending…' : 'Send me a code'} size="lg" block disabled={!validEmail || busy} onPress={() => void send()} />
          ) : (
            <Button label={busy ? 'Just a moment…' : 'Set new password'} size="lg" block disabled={code.length !== CODE_LENGTH || password.length < 8 || busy} onPress={() => void reset()} />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: gutter, gap: 14 },
  boxes: { flexDirection: 'row', gap: 8, marginVertical: 4 },
  box: { flex: 1, height: 56, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  digit: { fontSize: 24, lineHeight: 30, fontFamily: fonts.display },
  hiddenInput: { position: 'absolute', width: '100%', height: '100%', opacity: 0.02, color: 'transparent' },
  footer: { paddingHorizontal: gutter, paddingVertical: 10 },
}));
