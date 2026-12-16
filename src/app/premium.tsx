import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Button, Txt } from '@/components/ui';
import { useSession } from '@/lib/session';
import { gutter, radius } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

const premiumPerks: { icon: IconName; title: string; note: string }[] = [
  { icon: 'chat', title: 'Unlimited new chats', note: 'Message anyone, as often as you like' },
  { icon: 'crown', title: 'A Premium badge', note: 'On your profile, in lives and in chat' },
];

export default function PremiumScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  const chats = me?.chats;
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={8} style={styles.close}>
          <Icon name="x" />
        </Pressable>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: gutter, gap: 18, paddingBottom: 24 }}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <View style={styles.badge}>
            <Icon name="crown" size={30} color={colors.onYellow} />
          </View>
          <Txt size={28} weight="display" style={{ textAlign: 'center', letterSpacing: -0.5 }}>
            YapLive Premium
          </Txt>
          <Txt size={14} color={colors.muted} style={{ textAlign: 'center', lineHeight: 20, maxWidth: 300 }}>
            $4.99 a month. Everyone gets {chats?.freePerMonth ?? 2} free new chats a month; Premium has no limit.
          </Txt>
          {me && !me.premium && chats && (
            <Txt size={12} weight="semibold" color={colors.muted}>
              {chats.freeLeft} of {chats.freePerMonth} free chats left this month
            </Txt>
          )}
          {me?.premium && (
            <Txt size={12} weight="semibold" color={colors.success}>
              You’re on Premium
            </Txt>
          )}
        </View>

        <View style={styles.perks}>
          {premiumPerks.map((p) => (
            <View key={p.title} style={styles.perk}>
              <View style={styles.perkIcon}>
                <Icon name={p.icon} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="bold">{p.title}</Txt>
                <Txt size={12} color={colors.muted}>
                  {p.note}
                </Txt>
              </View>
            </View>
          ))}
        </View>

      </ScrollView>
      <View style={styles.footer}>
        <Button label="Coming soon" size="lg" block disabled />
        <Txt size={11} color={colors.muted} style={{ textAlign: 'center', lineHeight: 16 }}>
          We’ll let you know in the app when Premium opens.
        </Txt>
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 4 },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' },
  perks: { gap: 14, padding: 16, borderRadius: radius.lg, backgroundColor: colors.surface },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  perkIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  footer: { gap: 8, paddingHorizontal: gutter, paddingTop: 10, paddingBottom: 6 },
}));
