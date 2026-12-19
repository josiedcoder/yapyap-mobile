import Constants from 'expo-constants';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, TurboModuleRegistry, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Txt } from '@/components/ui';
import { api, errorMessage, type Tokens } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import type { Me } from '@/lib/types';

type AuthResult = { user: Me; tokens: Tokens; isNew: boolean };
type GoogleModule = typeof import('@react-native-google-signin/google-signin');

// The library loads its native part as soon as it's imported, so it's only required when this
// build has it: builds made before Google sign-in was added (an over-the-air update can reach
// them) and the web just don't show the button.
let Google: GoogleModule | null = null;
if (Platform.OS !== 'web' && TurboModuleRegistry.get('RNGoogleSignin')) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Google = require('@react-native-google-signin/google-signin');
  } catch {
    Google = null;
  }
}

const extra = (Constants.expoConfig?.extra ?? {}) as { googleWebClientId?: string; googleIosClientId?: string };
const ready = !!Google && !!extra.googleWebClientId && (Platform.OS !== 'ios' || !!extra.googleIosClientId);
let configured = false;

/** Whether Sign in with Google can show in this build. */
export const googleAvailable = ready;

/** Forgets the Google account on this phone, so the next sign-in asks which account. */
export async function googleSignOut() {
  if (!ready || !Google) return;
  try {
    await Google.GoogleSignin.signOut();
  } catch {}
}

/** Sign in with Google: new people get an account, people who signed up with Google get back in. */
export function GoogleSignIn({ type = 'continue' }: { type?: 'continue' | 'signin' }) {
  const { completeSignIn } = useSession();
  const [busy, setBusy] = useState(false);
  if (!ready || !Google) return null;
  const G = Google;

  const signIn = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (!configured) {
        G.GoogleSignin.configure({ webClientId: extra.googleWebClientId, iosClientId: extra.googleIosClientId, scopes: ['email', 'profile'] });
        configured = true;
      }
      if (Platform.OS === 'android') await G.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const res = await G.GoogleSignin.signIn();
      if (!G.isSuccessResponse(res)) return; // closed without picking an account
      const idToken = res.data.idToken;
      if (!idToken) throw new Error('Google didn’t send a sign-in token. Try again.');
      const result = await api<AuthResult>('/auth/google', { method: 'POST', body: { idToken } });
      haptics.success();
      await completeSignIn(result);
    } catch (e) {
      if (G.isErrorWithCode(e) && (e.code === G.statusCodes.SIGN_IN_CANCELLED || e.code === G.statusCodes.IN_PROGRESS)) return;
      haptics.error();
      Alert.alert('Sign in with Google', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Pressable accessibilityRole="button" onPress={signIn} disabled={busy} style={({ pressed }) => [styles.button, (pressed || busy) && { opacity: 0.7 }]}>
      {busy ? (
        <ActivityIndicator color="#1F1F1F" />
      ) : (
        <View style={styles.row}>
          <GoogleLogo />
          <Txt size={17} weight="semibold" color="#1F1F1F">
            {type === 'signin' ? 'Sign in with Google' : 'Continue with Google'}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

/** Google's four-colour "G", as its brand rules ask. */
function GoogleLogo() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  button: { height: 52, borderRadius: 26, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: '#747775' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
