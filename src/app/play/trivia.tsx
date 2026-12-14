import { StyleSheet, View } from 'react-native';

import { GameLogo } from '@/components/game-logo';
import { QuizGame } from '@/components/quiz-game';
import { Txt } from '@/components/ui';
import { triviaBank } from '@/data/quiz-banks';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';

export default function TriviaScreen() {
  return (
    <AlwaysDark>
      <QuizGame
        title="Trivia Clash"
        intro="Eight questions, fifteen seconds each. Right answers score, faster right answers score more."
        art={<GameLogo id="trivia" size={110} />}
        bank={triviaBank}
        gradient={['#14203A', '#0D0D0F']}
        renderPrompt={(q) => (
          <View style={styles.card}>
            <Txt size={22} weight="display" color={palettes.dark.white} style={{ textAlign: 'center', lineHeight: 29 }}>
              {q.prompt}
            </Txt>
          </View>
        )}
      />
    </AlwaysDark>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', padding: 22, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.07)' },
});
