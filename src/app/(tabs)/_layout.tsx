import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { BAR_HEIGHT, FLOATING_BAR, useBarBottom } from '@/components/tab-bar-space';
import { Txt } from '@/components/ui';
import { haptics } from '@/lib/haptics';
import { makeStyles, useColors, useTheme } from '@/lib/theme';

const tabs: { name: string; label: string; icon: IconName }[] = [
  { name: 'index', label: 'Home', icon: 'home' },
  { name: 'games', label: 'Games', icon: 'games' },
  { name: 'events', label: 'Events', icon: 'calendar' },
  { name: 'discover', label: 'Discover', icon: 'compass' },
  { name: 'houses', label: 'Houses', icon: 'house' },
];

/** Real Liquid Glass on iOS 26 and later; a frosted look before that. Never throws on old builds. */
const liquidGlass = (() => {
  if (Platform.OS !== 'ios') return false;
  try {
    return isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  } catch {
    return false;
  }
})();

function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const colors = useColors();
  const styles = useStyles();
  const { scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const barBottom = useBarBottom();

  const items = state.routes.map((route, index) => {
    const tab = tabs.find((t) => t.name === route.name);
    if (!tab) return null;
    const focused = state.index === index;
    const color = focused ? colors.text : colors.muted;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={tab.label}
        onPress={() => {
          if (!focused) haptics.select();
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        }}
        style={FLOATING_BAR ? [styles.floatTab, focused && { backgroundColor: scheme === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.07)' }] : styles.tab}>
        <Icon name={tab.icon} color={color} size={FLOATING_BAR ? 22 : 24} />
        <Txt size={10} weight="semibold" color={color}>
          {tab.label}
        </Txt>
      </Pressable>
    );
  });

  if (!FLOATING_BAR) {
    return <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>{items}</View>;
  }

  // iPhone: a glass pill floating over the screen, content scrolling underneath it.
  return (
    <View pointerEvents="box-none" style={[styles.floatWrap, { bottom: barBottom }]}>
      <View style={styles.floatShadow}>
        {liquidGlass ? (
          <GlassView glassEffectStyle="regular" colorScheme={scheme} isInteractive style={styles.floatBar}>
            {items}
          </GlassView>
        ) : (
          <View style={[styles.floatBar, styles.frosted, { backgroundColor: scheme === 'dark' ? 'rgba(30,30,34,0.92)' : 'rgba(250,250,252,0.94)' }]}>{items}</View>
        )}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const colors = useColors();
  return (
    <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }} tabBar={(props) => <TabBar {...props} />}>
      {tabs.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.label }} />
      ))}
    </Tabs>
  );
}

const useStyles = makeStyles((colors) => ({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 8,
    paddingHorizontal: 6,
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  tab: { alignItems: 'center', gap: 3, minWidth: 60, paddingTop: 4, minHeight: 44 },
  floatWrap: { position: 'absolute', left: 14, right: 14, alignItems: 'stretch' },
  floatShadow: { borderRadius: BAR_HEIGHT / 2, boxShadow: '0 8px 24px rgba(0,0,0,0.28)' },
  floatBar: {
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  frosted: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  floatTab: { flex: 1, height: BAR_HEIGHT - 12, borderRadius: (BAR_HEIGHT - 12) / 2, alignItems: 'center', justifyContent: 'center', gap: 2 },
}));
