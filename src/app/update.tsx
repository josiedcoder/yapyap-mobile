import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { BackHandler, Linking, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button, Txt } from '@/components/ui';
import { useAppUpdate } from '@/lib/app-version';
import { makeStyles, useColors } from '@/lib/theme';
import { gutter, radius } from '@/theme';

const ICON = 108;

/** Shown instead of the app when this version is older than the API allows. No way past it. */
export default function UpdateScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { current, latest, storeUrl, message } = useAppUpdate();

  // Android's back button would otherwise leave the app half open behind this screen.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  const float = useSharedValue(0);
  useEffect(() => {
    float.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [float]);
  const floating = useAnimatedStyle(() => ({ transform: [{ translateY: -8 * float.value }] }));

  return (
    <View style={styles.screen}>
      <LinearGradient colors={[`${colors.yellow}38`, `${colors.yellow}00`]} style={styles.glow} pointerEvents="none" />
      <SafeAreaView style={styles.safe}>
        <View style={styles.hero}>
          <View style={styles.rings}>
            <Ring delay={0} />
            <Ring delay={1000} />
            <Ring delay={2000} />
            <Animated.View style={[styles.iconWrap, floating]}>
              <View style={styles.mark}>
                <Txt size={64} weight="display" color={colors.onYellow} style={{ marginTop: -4 }}>
                  Y
                </Txt>
              </View>
              <View style={styles.badge}>
                <Icon name="arrow-up" size={18} color={colors.bg} strokeWidth={2.6} />
              </View>
            </Animated.View>
          </View>

          <Animated.View entering={FadeInDown.delay(150).duration(500)} style={styles.pill}>
            <Icon name="sparkle" size={14} color={colors.yellow} />
            <Txt size={12} weight="bold" color={colors.yellow} style={{ letterSpacing: 0.4 }}>
              NEW VERSION
            </Txt>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(250).duration(500)} style={{ gap: 10, alignItems: 'center' }}>
            <Txt size={32} weight="display" style={styles.title}>
              Time to update
            </Txt>
            <Txt size={15} color={colors.muted} style={styles.body}>
              {message ??
                'A fresh YapLive is ready, with fixes and new features. Update to keep going live, chatting and earning Stars.'}
            </Txt>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(350).duration(500)} style={styles.versions}>
            <View style={styles.version}>
              <Txt size={11} weight="semibold" color={colors.muted}>
                YOUR VERSION
              </Txt>
              <Txt size={17} weight="bold" color={colors.muted}>
                {current}
              </Txt>
            </View>
            <Icon name="chevron" size={18} color={colors.muted} />
            <View style={styles.version}>
              <Txt size={11} weight="semibold" color={colors.muted}>
                NEW VERSION
              </Txt>
              <Txt size={17} weight="bold">
                {latest}
              </Txt>
            </View>
          </Animated.View>
        </View>

        <Animated.View entering={FadeInDown.delay(450).duration(500)} style={styles.footer}>
          <Button
            label="Update now"
            size="lg"
            block
            haptic="success"
            disabled={!storeUrl}
            onPress={() => storeUrl && Linking.openURL(storeUrl)}
          />
          <Txt size={12} color={colors.muted} style={{ textAlign: 'center' }}>
            It only takes a minute. Your account and coins stay as they are.
          </Txt>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

/** A yellow ring that grows from the icon and fades, over and over. */
function Ring({ delay }: { delay: number }) {
  const colors = useColors();
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 3000, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 0 })), -1));
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - t.value),
    transform: [{ scale: 1 + 1.1 * t.value }],
  }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: ICON, height: ICON, borderRadius: ICON * 0.3, borderWidth: 2, borderColor: colors.yellow }, style]} />;
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 420 },
  safe: { flex: 1, paddingHorizontal: gutter },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22 },
  rings: { width: ICON * 2.4, height: ICON * 2.4, alignItems: 'center', justifyContent: 'center' },
  iconWrap: { width: ICON, height: ICON },
  mark: { width: ICON, height: ICON, borderRadius: ICON * 0.3, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    right: -8,
    bottom: -8,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.text,
    borderWidth: 3,
    borderColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 28,
    borderRadius: 14,
    backgroundColor: `${colors.yellow}1F`,
  },
  title: { textAlign: 'center', letterSpacing: -0.6 },
  body: { textAlign: 'center', lineHeight: 22, maxWidth: 320 },
  versions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  version: { alignItems: 'center', gap: 3 },
  footer: { gap: 12, paddingBottom: 12 },
}));
