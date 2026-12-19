import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Star, Txt } from '@/components/ui';
import { makeStyles, useColors } from '@/lib/theme';

/** The API's level curve (backend lib/format.ts): level L starts at 50 × (L − 1)². */
const startOf = (level: number) => 50 * (level - 1) ** 2;
export function levelOf(score: number) {
  return Math.min(99, 1 + Math.floor(Math.sqrt(Math.max(0, score) / 50)));
}

type Kind = 'level' | 'gold';

const LOOK: Record<Kind, { title: string; unit: string; colors: [string, string, string]; tint: string }> = {
  // Coins gifted plus XP from daily rewards: one point a coin.
  level: { title: 'Level', unit: 'XP', colors: ['#FFE77A', '#FFD21F', '#E3A60B'], tint: '#FFD21F' },
  gold: { title: 'Gold level', unit: 'Gold earned', colors: ['#FFC46B', '#FF9F1C', '#D8650B'], tint: '#FF9F1C' },
};

function LevelCard({ kind, score, onPress }: { kind: Kind; score: number; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const look = LOOK[kind];
  const lv = levelOf(score);
  const from = startOf(lv);
  const to = startOf(lv + 1);
  const maxed = lv >= 99;
  const progress = maxed ? 1 : Math.min(1, (score - from) / (to - from));
  const left = Math.max(0, to - score);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${look.title} ${lv}. ${maxed ? 'Top level' : `${left.toLocaleString()} more to level ${lv + 1}`}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, { borderColor: `${look.tint}55` }, pressed && { opacity: 0.85 }]}>
      <LinearGradient colors={[`${look.tint}26`, `${look.tint}05`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.top}>
        <LinearGradient colors={look.colors} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.medal}>
          <Txt size={9} weight="bold" color="#2A1A00" style={{ marginBottom: -3 }}>
            LV
          </Txt>
          <Txt size={19} weight="display" color="#2A1A00">
            {lv}
          </Txt>
        </LinearGradient>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt size={12} weight="bold" color={look.tint}>
            {look.title}
          </Txt>
          <View style={styles.amount}>
            {kind === 'level' ? <Icon name="bolt" size={13} color={look.tint} /> : <Star size={13} />}
            <Txt size={13} weight="bold" numberOfLines={1}>
              {kind === 'level' ? `${score.toLocaleString()} XP` : score.toLocaleString()}
            </Txt>
          </View>
        </View>
      </View>
      <View style={styles.track}>
        <LinearGradient colors={[look.colors[0], look.colors[2]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.max(4, progress * 100)}%` }]} />
      </View>
      <Txt size={10} color={colors.muted} numberOfLines={1}>
        {maxed ? 'Top level reached' : `${left.toLocaleString()} more to Lv ${lv + 1}`}
      </Txt>
    </Pressable>
  );
}

/** Your level (coins you've given plus XP from daily rewards) and Gold level (Gold you've earned), with progress to the next. */
export function LevelCards({ coinsSpent, xp = 0, goldEarned }: { coinsSpent: number; xp?: number; goldEarned: number }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <LevelCard kind="level" score={coinsSpent + xp} onPress={() => router.push('/rewards')} />
      <LevelCard kind="gold" score={goldEarned} onPress={() => router.push({ pathname: '/wallet', params: { tab: 'Earnings' } })} />
    </View>
  );
}

/** Both levels on one slim line, for your own profile. Tap for daily rewards or earnings. */
export function LevelLine({ coinsSpent, xp = 0, goldEarned }: { coinsSpent: number; xp?: number; goldEarned: number }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.line}>
      {(
        [
          ['level', coinsSpent + xp],
          ['gold', goldEarned],
        ] as const
      ).map(([kind, score]) => {
        const look = LOOK[kind];
        const lv = levelOf(score);
        const left = Math.max(0, startOf(lv + 1) - score);
        return (
          <Pressable
            key={kind}
            accessibilityRole="button"
            accessibilityLabel={`${look.title} ${lv}`}
            onPress={() => router.push(kind === 'gold' ? { pathname: '/wallet', params: { tab: 'Earnings' } } : '/rewards')}
            style={({ pressed }) => [styles.pill, pressed && { opacity: 0.75 }]}>
            <LinearGradient colors={look.colors} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.mini}>
              <Txt size={11} weight="display" color="#2A1A00">
                {lv}
              </Txt>
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Txt size={12} weight="semibold" numberOfLines={1}>
                {look.title}
              </Txt>
              <Txt size={10} color={colors.muted} numberOfLines={1}>
                {lv >= 99 ? 'Top level' : `${left.toLocaleString()} to Lv ${lv + 1}`}
              </Txt>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    row: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 4 },
    card: { flex: 1, gap: 8, padding: 12, borderRadius: 18, borderWidth: 1, overflow: 'hidden', backgroundColor: colors.surface },
    top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    medal: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '0deg' }] },
    amount: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
    fill: { height: 6, borderRadius: 3 },
    line: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
    pill: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 12, backgroundColor: colors.surface },
    mini: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  }),
);
