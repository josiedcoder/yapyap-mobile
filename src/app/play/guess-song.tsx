import { StyleSheet, View } from 'react-native';

import { GameLogo } from '@/components/game-logo';
import { QuizGame } from '@/components/quiz-game';
import { Txt } from '@/components/ui';
import { songBank } from '@/data/quiz-banks';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';

const palette = palettes.dark;
const BARS = 18;

export default function GuessSongScreen() {
  return (
    <AlwaysDark>
      <QuizGame
        title="Guess the Song"
        intro="Name the track before the others do. In this demo you get emoji clues; the real game plays a 10-second licensed clip."
        art={<GameLogo id="guess-song" size={110} />}
        bank={songBank}
        limitMs={20000}
        gradient={['#2B1240', '#0D0D0F']}
        renderPrompt={(q, elapsed, limit, revealed) => (
          <>
            <Equalizer t={elapsed} playing={!revealed} />
            <Txt size={52}>{q.clue}</Txt>
            <View style={styles.metaRow}>
              <View style={styles.pill}>
                <Txt size={12} weight="bold" color={palette.white}>
                  {q.meta}
                </Txt>
              </View>
              <View style={styles.pill}>
                <Txt size={12} weight="bold" color={palette.white}>
                  {revealed || elapsed > limit / 2 ? q.hint : 'Artist hint at 10s'}
                </Txt>
              </View>
            </View>
          </>
        )}
      />
    </AlwaysDark>
  );
}

/** Bars that bounce while the "clip" plays. */
function Equalizer({ t, playing }: { t: number; playing: boolean }) {
  return (
    <View style={styles.eq}>
      {Array.from({ length: BARS }, (_, i) => {
        const h = playing ? 10 + Math.abs(Math.sin(t / 180 + i * 0.9) * Math.cos(t / 470 + i * 0.4)) * 46 : 6;
        return <View key={i} style={[styles.bar, { height: h }]} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  eq: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 60 },
  bar: { width: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.75)' },
  metaRow: { flexDirection: 'row', gap: 8 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)' },
});
