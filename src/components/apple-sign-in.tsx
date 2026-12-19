import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Alert, Platform } from 'react-native';

import { api, errorMessage, type Tokens } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import type { Me } from '@/lib/types';

type AuthResult = { user: Me; tokens: Tokens; isNew: boolean };

/** Sign in with Apple: new people get an account, people who signed up with Apple get back in. */
export function AppleSignIn({ type = 'continue' }: { type?: 'continue' | 'signin' }) {
  const { completeSignIn } = useSession();
  const available = useAppleAvailable();
  const [busy, setBusy] = useState(false);
  if (!available) return null;

  const signIn = async () => {
    try {
      setBusy(true);
      const cred = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      });
      const name = [cred.fullName?.givenName, cred.fullName?.familyName].filter(Boolean).join(' ');
      const result = await api<AuthResult>('/auth/apple', { method: 'POST', body: { identityToken: cred.identityToken, name: name || null } });
      haptics.success();
      await completeSignIn(result);
    } catch (e) {
      if ((e as { code?: string }).code !== 'ERR_REQUEST_CANCELED') Alert.alert('Sign in with Apple', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={type === 'signin' ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN : AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
      cornerRadius={26}
      style={{ height: 52, opacity: busy ? 0.6 : 1 }}
      onPress={busy ? () => {} : signIn}
    />
  );
}

/** Whether Sign in with Apple can show here (iOS 13+). */
export function useAppleAvailable() {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'ios') void AppleAuthentication.isAvailableAsync().then(setAvailable);
  }, []);
  return available;
}
