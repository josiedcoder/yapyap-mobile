import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GameTop, PlayerChip, ResultSheet } from '@/components/game-ui';
import { Button, Chips, Txt } from '@/components/ui';
import { bots, difficulties } from '@/data/bots';
import { me } from '@/data/sample';
import { haptics } from '@/lib/haptics';
import { playSound } from '@/lib/sound';
import { answerQuiz, createQuiz, current, nextQuestion, quizBot, revealQuiz, type BotSkill, type DealtQuestion, type QuizAnswer, type QuizQuestion, type QuizState } from '@/lib/games/quiz';
import { newSeed } from '@/lib/games/rng';
import { palettes } from '@/theme';

const palette = palettes.dark;
const REVEAL_MS = 2600;
const players = [me, ...bots];
const planBots = (g: QuizState, skill: BotSkill) => bots.map((_, i) => quizBot(g, i + 1, skill));

/**
 * A timed four-option quiz against three computer players. Trivia Clash and
 * future quiz games use it; each passes its own question bank and prompt.
 */
export function QuizGame({
  title,
  intro,
  art,
  bank,
  count = 8,
  limitMs = 15000,
  gradient,
  renderPrompt,
}: {
  title: string;
  intro: string;
  art: ReactNode;
  bank: QuizQuestion[];
  count?: number;
  limitMs?: number;
  gradient: readonly [string, string];
  renderPrompt: (q: DealtQuestion, elapsed: number, limitMs: number, revealed: boolean) => ReactNode;
}) {
  const [skill, setSkill] = useState<BotSkill>('Medium');
  const [game, setGame] = useState<QuizState | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [botPlans, setBotPlans] = useState<QuizAnswer[]>([]);
  const openedAt = useRef(0);

  const open = (g: QuizState) => {
    openedAt.current = Date.now();
    setElapsed(0);
    setBotPlans(planBots(g, skill));
    setGame(g);
  };

  const start = () => {
    haptics.press();
    open(createQuiz(bank, count, players.length, limitMs, newSeed()));
  };

  const live = !!game && !game.revealed && !game.done;
  // The clock, plus computer answers landing at their planned times.
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => {
      const ms = Date.now() - openedAt.current;
      setElapsed(ms);
      setGame((g) => {
        if (!g || g.revealed) return g;
        let next = g;
        botPlans.forEach((p, i) => {
          if (p.ms <= ms) next = answerQuiz(next, i + 1, p.choice, p.ms);
        });
        if (ms >= g.limitMs || next.answers.every(Boolean)) next = revealQuiz(next);
        return next;
      });
    }, 100);
    return () => clearInterval(t);
  }, [live, botPlans]);

  // After the reveal, a short pause and on to the next question.
  const revealed = !!game?.revealed && !game.done;
  useEffect(() => {
    if (!revealed || !game) return;
    if (game.gained[0] > 0) {
      haptics.success();
      playSound('g-right', 0.7);
    } else {
      if (game.answers[0]) haptics.error();
      playSound('g-wrong', 0.55);
    }
    const t = setTimeout(() => {
      const n = nextQuestion(game);
      if (n.done) haptics.success();
      else {
        openedAt.current = Date.now();
        setElapsed(0);
        setBotPlans(planBots(n, skill));
      }
      setGame(n);
    }, REVEAL_MS);
    return () => clearTimeout(t);
  }, [revealed, game, skill]);

  // The clock ticks out loud for the last five seconds, until you answer.
  const tickSec = live && game && !game.answers[0] ? Math.ceil((game.limitMs - elapsed) / 1000) : 0;
  useEffect(() => {
    if (tickSec > 0 && tickSec <= 5) playSound('g-tick', 0.5);
  }, [tickSec]);

  if (!game) {
    return (
      <View style={styles.screen}>
        <LinearGradient colors={gradient} style={StyleSheet.absoluteFill} />
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title={title} subtitle="You vs the computer" />
          <View style={styles.setup}>
            {art}
            <Txt size={30} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
              {title}
            </Txt>
            <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 310 }}>
              {intro}
            </Txt>
            <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)" style={{ marginTop: 18 }}>
              Computer players
            </Txt>
            <Chips options={difficulties} value={skill} onChange={setSkill} />
          </View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Button label="Start" size="lg" block haptic={false} onPress={start} />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const q = current(game);
  const mine = game.answers[0];
  const left = Math.max(0, game.limitMs - elapsed);
  const order = players.map((p, i) => ({ p, i, score: game.scores[i] })).sort((a, b) => b.score - a.score);

  const choose = (choice: number) => {
    if (mine || game.revealed) return;
    haptics.tap();
    playSound('g-card', 0.5);
    setGame(answerQuiz(game, 0, choice, elapsed));
  };

  return (
    <View style={styles.screen}>
      <LinearGradient colors={gradient} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title={title} subtitle={`Question ${game.index + 1} of ${game.questions.length}`} />
        <View style={styles.players}>
          {players.map((p, i) => (
            <PlayerChip key={p.id} person={p} you={i === 0} cpu={i > 0} active={!!game.answers[i] && !game.revealed}>
              <Txt size={10} color={game.revealed && game.gained[i] ? '#7CE3A6' : 'rgba(255,255,255,0.7)'}>
                {game.revealed && game.gained[i] ? `+${game.gained[i]}` : game.answers[i] && !game.revealed ? 'Answered' : `${game.scores[i]} pts`}
              </Txt>
            </PlayerChip>
          ))}
        </View>

        <View style={styles.timer}>
          <View style={[styles.timerFill, { width: `${(left / game.limitMs) * 100}%`, backgroundColor: left < 4000 ? '#FF6B6B' : palette.white }]} />
        </View>

        <View style={styles.prompt}>{renderPrompt(q, elapsed, game.limitMs, game.revealed)}</View>

        <View style={styles.options}>
          {q.options.map((o, i) => {
            const right = game.revealed && i === q.answer;
            const wrongPick = game.revealed && mine?.choice === i && i !== q.answer;
            const picked = mine?.choice === i;
            const pickers = game.revealed ? players.filter((_, s) => game.answers[s]?.choice === i) : [];
            return (
              <Pressable
                key={o}
                accessibilityRole="button"
                accessibilityState={{ selected: picked }}
                onPress={() => choose(i)}
                disabled={!!mine || game.revealed}
                style={[styles.option, picked && styles.optionPicked, right && styles.optionRight, wrongPick && styles.optionWrong]}>
                <Txt weight="bold" size={16} color={palette.white} style={{ flex: 1 }}>
                  {o}
                </Txt>
                {pickers.length > 0 && (
                  <Txt size={11} color="rgba(255,255,255,0.8)">
                    {pickers.map((p) => (p.id === me.id ? 'You' : p.name)).join(', ')}
                  </Txt>
                )}
              </Pressable>
            );
          })}
        </View>
        <Txt size={12} color="rgba(255,255,255,0.65)" style={{ textAlign: 'center', paddingVertical: 8 }}>
          {game.revealed
            ? game.gained[0]
              ? `Correct · +${game.gained[0]} points`
              : mine
                ? 'Not this time'
                : 'Too slow!'
            : mine
              ? 'Locked in · waiting for the others'
              : `${Math.ceil(left / 1000)}s · faster answers score more`}
        </Txt>
      </SafeAreaView>

      <ResultSheet
        open={game.done}
        outcome={order[0].i === 0 ? 'win' : 'lose'}
        title={order[0].i === 0 ? 'You won!' : `${order[0].p.name} won`}
        coins={order[0].i === 0 ? 30 : undefined}
        onAgain={start}
        standings={order.map((o) => ({ person: o.p, you: o.i === 0, label: `${o.score} pts` }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#101114' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  players: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 8 },
  timer: { height: 6, marginHorizontal: 16, marginTop: 12, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  timerFill: { height: '100%', borderRadius: 3 },
  prompt: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, gap: 10 },
  options: { gap: 8, paddingHorizontal: 16 },
  option: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 2, borderColor: 'transparent' },
  optionPicked: { borderColor: palette.white },
  optionRight: { backgroundColor: 'rgba(61,220,132,0.35)', borderColor: '#3DDC84' },
  optionWrong: { backgroundColor: 'rgba(255,77,77,0.3)', borderColor: '#FF6B6B' },
});
