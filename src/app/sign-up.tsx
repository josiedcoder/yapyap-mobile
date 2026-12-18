import * as AppleAuthentication from 'expo-apple-authentication';
import { LinearGradient } from 'expo-linear-gradient';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, BackHandler, Platform, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Logo } from '@/components/logo';
import { Icon } from '@/components/icon';
import { Button, LiveBadge, Media, Txt } from '@/components/ui';
import { clips, photos, scenes } from '@/data/sample';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { openPage } from '@/lib/links';
import { useLeaveAuthWhenSignedIn, useSession } from '@/lib/session';
import { AlwaysDark, makeStyles, useColors } from '@/lib/theme';
import type { Me } from '@/lib/types';
import type { Tokens } from '@/lib/api';
import { gutter } from '@/theme';

type AuthResult = { user: Me; tokens: Tokens; isNew: boolean };

/** Sign up or sign in. Opens on a gated action (with why), or after the guest time is up. */
export default function SignUpScreen() {
  useLeaveAuthWhenSignedIn();
  return (
    <AlwaysDark>
      <SignUpBody />
    </AlwaysDark>
  );
}

function SignUpBody() {
  const colors = useColors();
  const styles = useStyles();
  const { reason, forced } = useLocalSearchParams<{ reason?: string; forced?: string }>();
  const { completeSignIn } = useSession();
  const [busy, setBusy] = useState(false);
  const [apple, setApple] = useState(false);
  const isForced = forced === '1';

  useEffect(() => {
    if (Platform.OS === 'ios') void AppleAuthentication.isAvailableAsync().then(setApple);
  }, []);
  // When time's up, Android's back button can't skip it.
  useEffect(() => {
    if (!isForced) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [isForced]);

  const signInWithApple = async () => {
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
    <View style={styles.screen}>
      <Stack.Screen options={{ gestureEnabled: !isForced }} />
      <View style={styles.collage}>
        <View style={styles.col}>
          <Media source={photos.sade} style={[styles.tile, { height: 220 }]} />
          <Media source={scenes.stage} style={[styles.tile, { height: 160 }]} />
          <Media source={photos.kofi} style={[styles.tile, { height: 200 }]} />
        </View>
        <View style={[styles.col, { marginTop: -60 }]}>
          <Media clip={clips.amaLive} style={[styles.tile, { height: 280 }]}>
            <View style={{ position: 'absolute', left: 8, top: 8 }}>
              <LiveBadge />
            </View>
          </Media>
          <Media source={photos.besties} style={[styles.tile, { height: 180 }]} />
        </View>
        <View style={[styles.col, { marginTop: -20 }]}>
          <Media source={photos.thandi} style={[styles.tile, { height: 190 }]} />
          <Media clip={clips.leratoDance} style={[styles.tile, { height: 240 }]} />
        </View>
      </View>
      <LinearGradient pointerEvents="none" colors={['rgba(13,13,15,0)', colors.bg]} style={styles.fade} />

      {!isForced && (
        <SafeAreaView edges={['top']} style={styles.close}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={styles.closeBtn} hitSlop={8}>
            <Icon name="x" size={20} color="#fff" />
          </Pressable>
        </SafeAreaView>
      )}

      <SafeAreaView edges={['bottom']} style={styles.bottom}>
        <View style={styles.logo}>
          <Logo size={44} text={34} />
        </View>
        <Txt size={16} color={colors.muted} style={{ lineHeight: 22 }}>
          {isForced
            ? 'Enjoying YapLive? Create your free account to keep watching, chatting and sending gifts.'
            : reason
              ? `Create a free account to ${reason}.`
              : 'Go live, play games and meet people near you.'}
        </Txt>
        <View style={{ gap: 10, marginTop: 14 }}>
          {apple && (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={26}
              style={{ height: 52, opacity: busy ? 0.6 : 1 }}
              onPress={busy ? () => {} : signInWithApple}
            />
          )}
          <Button label="Sign up with email" size="lg" block variant={apple ? 'ghost' : 'primary'} icon="mail" onPress={() => router.push({ pathname: '/sign-in', params: { mode: 'signup' } })} />
          <Button label="I already have an account" variant="ghost" size="lg" block onPress={() => router.push({ pathname: '/sign-in', params: { mode: 'signin' } })} />
        </View>
        <Txt size={11} color={colors.muted} style={{ textAlign: 'center', marginTop: 10, lineHeight: 16 }}>
          You must be 18 or older. By continuing you agree to our Terms and Community Rules.
        </Txt>
        <View style={styles.legal}>
          {(
            [
              ['terms', 'Terms of Service'],
              ['privacy', 'Privacy Policy'],
              ['community', 'Community Rules'],
            ] as const
          ).map(([page, label]) => (
            <Pressable key={page} accessibilityRole="link" onPress={() => openPage(page)} hitSlop={8}>
              <Txt size={11} weight="semibold" color={colors.muted} style={styles.legalLink}>
                {label}
              </Txt>
            </Pressable>
          ))}
        </View>
      </SafeAreaView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  collage: { position: 'absolute', top: -20, left: -30, right: -30, flexDirection: 'row', gap: 8, transform: [{ rotate: '-6deg' }] },
  col: { flex: 1, gap: 8 },
  tile: { borderRadius: 16 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 320, height: 160 },
  close: { position: 'absolute', right: gutter, top: 0 },
  closeBtn: { marginTop: 8, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: gutter, paddingTop: 28, paddingBottom: 12, backgroundColor: colors.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  logo: { marginBottom: 6 },
  legal: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 16, rowGap: 4, marginTop: 6 },
  legalLink: { textDecorationLine: 'underline' },
}));
