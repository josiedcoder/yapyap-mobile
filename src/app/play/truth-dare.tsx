import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { OutcomeMoment } from '@/components/game-ui';
import { Icon } from '@/components/icon';
import { Button, Coin, DarkPill, LiveBadge, PersonAvatar, Sheet, Txt } from '@/components/ui';
import { me, people, type Person } from '@/data/sample';
import { dares, roomChatter, truths } from '@/data/truth-dare';
import { haptics } from '@/lib/haptics';
import { playSound } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';
import { resultFor, useReportResult } from '@/lib/game-results';

const palette = palettes.dark;
const ROUNDS = 8;
const POINTS = { truth: 1, dare: 2 } as const;
const chatNames = ['Efua', 'Segun', 'Halima', 'Kojo', 'Wanjiru', 'Olu', 'Thandi', 'Jabari'];

type Pick = 'truth' | 'dare';
type Phase =
  | { kind: 'idle' }
  | { kind: 'spinning'; target: number }
  | { kind: 'choosing'; target: number }
  | { kind: 'prompt'; target: number; pick: Pick; text: string; shuffled: boolean }
  | { kind: 'voting'; target: number; pick: Pick; text: string; yes: number; no: number; mine?: 'yes' | 'no'; ticks: number }
  | { kind: 'result'; target: number; pick: Pick; passed: boolean; points: number };

const randomOf = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export default function TruthOrDareScreen() {
  return (
    <AlwaysDark>
      <TruthOrDare />
    </AlwaysDark>
  );
}

function TruthOrDare() {
  const { width } = useWindowDimensions();
  // You host; the other four on stage are played by the computer.
  const stage: Person[] = [me, people.imani, people.tunde, people.ngozi, people.kofi];
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [round, setRound] = useState(1);
  const [scores, setScores] = useState<number[]>(() => stage.map(() => 0));
  const [chat, setChat] = useState<{ id: number; name: string; text: string }[]>([{ id: 0, name: 'YapLive', text: 'Truth or Dare is on. Keep it fun and keep it kind.' }]);
  const [finished, setFinished] = useState(false);
  useReportResult('truth-dare', finished ? resultFor(scores.indexOf(Math.max(...scores))) : null);
  const lastTarget = useRef(-1);
  const [angle] = useState(() => new Animated.Value(90));
  const angleNow = useRef(90);

  const say = (text: string, name = randomOf(chatNames)) => setChat((c) => [...c.slice(-3), { id: Date.now() + Math.random(), name, text }]);

  /* ---------- the bottle ---------- */
  const size = Math.min(width - 32, 320);
  const radius = size / 2 - 36;
  const seatAngle = (i: number) => 90 + (i * 360) / stage.length;

  const spin = () => {
    haptics.press();
    playSound('g-spin', 0.75);
    const choices = stage.map((_, i) => i).filter((i) => i !== lastTarget.current);
    const target = randomOf(choices);
    lastTarget.current = target;
    const base = angleNow.current - (angleNow.current % 360);
    const to = base + 360 * 3 + seatAngle(target);
    angleNow.current = to;
    setPhase({ kind: 'spinning', target });
    say(randomOf(roomChatter.spin));
    Animated.timing(angle, { toValue: to, duration: 2400, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start(() => {
      haptics.select();
      setPhase({ kind: 'choosing', target });
    });
  };

  const choose = (target: number, pick: Pick) => {
    haptics.select();
    playSound('g-card', 0.6);
    setPhase({ kind: 'prompt', target, pick, text: randomOf(pick === 'truth' ? truths : dares), shuffled: false });
    say(randomOf(roomChatter[pick]));
  };

  const startVote = (target: number, pick: Pick, text: string) => setPhase({ kind: 'voting', target, pick, text, yes: 0, no: 0, ticks: 0 });

  const finishTurn = (target: number, pick: Pick, passed: boolean) => {
    const points = passed ? POINTS[pick] : target === 0 ? -1 : 0;
    setScores((s) => s.map((v, i) => (i === target ? v + points : v)));
    setPhase({ kind: 'result', target, pick, passed, points });
    if (passed) playSound('g-right', target === 0 ? 0.75 : 0.45);
    else playSound('g-wrong', target === 0 ? 0.6 : 0.4);
    if (target === 0) {
      if (passed) haptics.success();
      else haptics.warning();
    }
    say(randomOf(roomChatter.result));
  };

  // The computer chooses for the players it controls.
  useEffect(() => {
    if (phase.kind !== 'choosing' || phase.target === 0) return;
    const t = setTimeout(() => choose(phase.target, Math.random() < 0.55 ? 'dare' : 'truth'), 1400);
    return () => clearTimeout(t);
  });

  // ...and does the truth or dare, then the room votes.
  useEffect(() => {
    if (phase.kind !== 'prompt' || phase.target === 0) return;
    const t = setTimeout(() => startVote(phase.target, phase.pick, phase.text), 3200);
    return () => clearTimeout(t);
  });

  // Votes come in from the room for about three seconds.
  useEffect(() => {
    if (phase.kind !== 'voting') return;
    const t = setTimeout(() => {
      if (phase.ticks >= 10) {
        finishTurn(phase.target, phase.pick, phase.yes >= phase.no);
        return;
      }
      const lean = phase.target === 0 ? 0.82 : phase.pick === 'dare' ? 0.72 : 0.64;
      const add = 3 + Math.floor(Math.random() * 9);
      const yes = Math.round(add * (lean + (Math.random() - 0.5) * 0.3));
      if (phase.ticks % 2 === 0) playSound('g-tick', 0.3);
      setPhase({ ...phase, yes: phase.yes + yes, no: phase.no + (add - yes), ticks: phase.ticks + 1 });
    }, 300);
    return () => clearTimeout(t);
  });

  const next = () => {
    if (round >= ROUNDS) {
      setFinished(true);
      haptics.success();
      return;
    }
    setRound((r) => r + 1);
    setPhase({ kind: 'idle' });
  };

  const restart = () => {
    setScores(stage.map(() => 0));
    setRound(1);
    setFinished(false);
    setPhase({ kind: 'idle' });
  };

  const rotate = angle.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'], extrapolate: 'extend' });
  const target = 'target' in phase ? phase.target : -1;
  const leader = scores.indexOf(Math.max(...scores));

  return (
    <View style={styles.screen}>
      <LinearGradient colors={['#2A0F1E', '#0D0D0F']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.top}>
          <LiveBadge />
          <DarkPill icon="eye">1.2K</DarkPill>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Txt weight="display" size={16} color={palette.white}>
              Truth or Dare
            </Txt>
            <Txt size={11} color="rgba(255,255,255,0.65)">
              Round {round} of {ROUNDS}
            </Txt>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Leave" onPress={() => router.back()} hitSlop={8} style={styles.round}>
            <Icon name="x" color={palette.white} />
          </Pressable>
        </View>

        <View style={[styles.circle, { width: size, height: size }]}>
          <Animated.View style={[styles.bottle, { transform: [{ rotate }] }]}>
            <Bottle />
          </Animated.View>
          {stage.map((p, i) => {
            const a = (seatAngle(i) * Math.PI) / 180;
            const x = size / 2 + radius * Math.cos(a);
            const y = size / 2 + radius * Math.sin(a);
            const on = i === target && phase.kind !== 'spinning';
            return (
              <View key={p.id} style={[styles.seat, { left: x - 36, top: y - 36 }]}>
                <PersonAvatar person={p} size={on ? 56 : 48} ring={on ? palette.white : 'rgba(255,255,255,0.25)'} />
                <Txt size={11} weight="bold" color={palette.white} numberOfLines={1}>
                  {i === 0 ? 'You' : p.name}
                </Txt>
                <View style={[styles.score, i === leader && scores[i] > 0 && styles.scoreLead]}>
                  <Txt size={10} weight="bold" color={i === leader && scores[i] > 0 ? palette.bg : palette.white}>
                    {scores[i]} pts
                  </Txt>
                </View>
              </View>
            );
          })}
        </View>

        <View style={styles.chat}>
          {chat.map((m) => (
            <Txt key={m.id} size={12} color="rgba(255,255,255,0.85)" numberOfLines={1}>
              <Txt size={12} weight="bold" color="rgba(255,255,255,0.6)">
                {m.name}{' '}
              </Txt>
              {m.text}
            </Txt>
          ))}
        </View>

        <View style={styles.panel}>
          <Panel phase={phase} stage={stage} onSpin={spin} onChoose={choose} onVote={startVote} onFinish={finishTurn} onNext={next} setPhase={setPhase} lastRound={round >= ROUNDS} />
        </View>
      </SafeAreaView>

      <Sheet open={finished} onClose={() => router.back()}>
        <View style={{ alignItems: 'center', gap: 6, paddingVertical: 10 }}>
          <OutcomeMoment open={finished} outcome={leader === 0 ? 'win' : 'lose'} cup={false} />
          <PersonAvatar person={stage[leader]} size={64} ring="transparent" />
          <Txt size={24} weight="display">
            {leader === 0 ? 'You won the night!' : `${stage[leader].name} won the night`}
          </Txt>
          <Txt size={13} color={palette.muted}>
            {scores[leader]} points after {ROUNDS} rounds
          </Txt>
          {leader === 0 && (
            <View style={styles.row}>
              <Coin size={16} />
              <Txt weight="bold">+30 coins from the room</Txt>
            </View>
          )}
        </View>
        <View style={{ gap: 8 }}>
          <Button label="Play again" size="lg" block onPress={restart} />
          <Button label="Back to games" variant="ghost" block onPress={() => router.back()} />
        </View>
      </Sheet>
    </View>
  );
}

function Panel({
  phase,
  stage,
  onSpin,
  onChoose,
  onVote,
  onFinish,
  onNext,
  setPhase,
  lastRound,
}: {
  phase: Phase;
  stage: Person[];
  onSpin: () => void;
  onChoose: (target: number, pick: Pick) => void;
  onVote: (target: number, pick: Pick, text: string) => void;
  onFinish: (target: number, pick: Pick, passed: boolean) => void;
  onNext: () => void;
  setPhase: (p: Phase) => void;
  lastRound: boolean;
}) {
  const nameOf = (i: number) => (i === 0 ? 'You' : stage[i].name);

  if (phase.kind === 'idle') {
    return (
      <>
        <Txt size={15} color="rgba(255,255,255,0.8)" style={{ textAlign: 'center' }}>
          Spin the bottle to pick who’s next.
        </Txt>
        <Button label="Spin" icon="bolt" size="lg" block haptic={false} onPress={onSpin} />
      </>
    );
  }
  if (phase.kind === 'spinning') {
    return (
      <Txt size={20} weight="display" color={palette.white} style={{ textAlign: 'center', paddingVertical: 18 }}>
        Spinning…
      </Txt>
    );
  }
  if (phase.kind === 'choosing') {
    if (phase.target !== 0) {
      return (
        <Txt size={18} weight="display" color={palette.white} style={{ textAlign: 'center', paddingVertical: 18 }}>
          {nameOf(phase.target)} is choosing…
        </Txt>
      );
    }
    return (
      <>
        <Txt size={18} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
          It’s you! Truth or dare?
        </Txt>
        <View style={styles.row}>
          <Pressable accessibilityRole="button" onPress={() => onChoose(0, 'truth')} style={[styles.pick, { backgroundColor: '#1F3550' }]}>
            <Txt size={20} weight="display" color={palette.white}>
              Truth
            </Txt>
            <Txt size={11} color="rgba(255,255,255,0.7)">
              +{POINTS.truth} pt
            </Txt>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => onChoose(0, 'dare')} style={[styles.pick, { backgroundColor: '#5A1A2C' }]}>
            <Txt size={20} weight="display" color={palette.white}>
              Dare
            </Txt>
            <Txt size={11} color="rgba(255,255,255,0.7)">
              +{POINTS.dare} pts
            </Txt>
          </Pressable>
        </View>
      </>
    );
  }
  if (phase.kind === 'prompt') {
    const shuffle = () => {
      haptics.select();
      const list = phase.pick === 'truth' ? truths : dares;
      setPhase({ ...phase, text: randomOf(list.filter((t) => t !== phase.text)), shuffled: true });
    };
    return (
      <>
        <PromptCard pick={phase.pick} who={nameOf(phase.target)} text={phase.text} />
        {phase.target === 0 ? (
          <View style={styles.row}>
            <Button label="Pass (−1)" variant="ghost" style={{ flex: 1 }} haptic={false} onPress={() => onFinish(0, phase.pick, false)} />
            <Button label={phase.pick === 'truth' ? 'I answered' : 'I did it'} style={{ flex: 1 }} haptic="tap" onPress={() => onVote(0, phase.pick, phase.text)} />
          </View>
        ) : (
          <View style={styles.row}>
            <Txt size={13} color="rgba(255,255,255,0.7)" style={{ flex: 1 }}>
              {nameOf(phase.target)} is on it…
            </Txt>
            {!phase.shuffled && <Button label="Shuffle prompt" variant="ghost" size="sm" onPress={shuffle} />}
          </View>
        )}
      </>
    );
  }
  if (phase.kind === 'voting') {
    const total = Math.max(1, phase.yes + phase.no);
    const yesLabel = phase.pick === 'dare' ? 'Done it' : 'Believe it';
    const noLabel = phase.pick === 'dare' ? 'Chicken' : 'Cap';
    const vote = (v: 'yes' | 'no') => {
      if (phase.mine) return;
      haptics.select();
      setPhase({ ...phase, mine: v, yes: phase.yes + (v === 'yes' ? 1 : 0), no: phase.no + (v === 'no' ? 1 : 0) });
    };
    return (
      <>
        <Txt size={15} weight="bold" color={palette.white} style={{ textAlign: 'center' }}>
          The room is voting on {nameOf(phase.target) === 'You' ? 'you' : nameOf(phase.target)}
        </Txt>
        {(['yes', 'no'] as const).map((v) => {
          const n = v === 'yes' ? phase.yes : phase.no;
          const canVote = phase.target !== 0 && !phase.mine;
          return (
            <Pressable key={v} accessibilityRole="button" disabled={!canVote} onPress={() => vote(v)} style={styles.voteRow}>
              <View style={[styles.voteFill, { width: `${(n / total) * 100}%`, backgroundColor: v === 'yes' ? 'rgba(61,220,132,0.35)' : 'rgba(255,77,77,0.3)' }]} />
              <Txt weight="bold" color={palette.white} style={{ flex: 1 }}>
                {v === 'yes' ? yesLabel : noLabel}
                {phase.mine === v ? ' · your vote' : ''}
              </Txt>
              <Txt weight="bold" color={palette.white}>
                {n}
              </Txt>
            </Pressable>
          );
        })}
        {phase.target !== 0 && !phase.mine && (
          <Txt size={12} color="rgba(255,255,255,0.6)" style={{ textAlign: 'center' }}>
            Tap to vote
          </Txt>
        )}
      </>
    );
  }
  // result
  const who = nameOf(phase.target);
  return (
    <>
      <Txt size={20} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
        {phase.passed ? (who === 'You' ? 'The room believes you!' : `${who} did it!`) : who === 'You' ? 'You passed' : `The room says ${phase.pick === 'dare' ? 'chicken' : 'cap'}`}
      </Txt>
      <Txt size={13} color="rgba(255,255,255,0.7)" style={{ textAlign: 'center' }}>
        {phase.points > 0 ? `+${phase.points} point${phase.points > 1 ? 's' : ''}` : phase.points < 0 ? `${phase.points} point` : 'No points this time'}
      </Txt>
      <Button label={lastRound ? 'See who won' : 'Next spin'} size="lg" block onPress={onNext} />
    </>
  );
}

function PromptCard({ pick, who, text }: { pick: Pick; who: string; text: string }) {
  return (
    <View style={[styles.card, { backgroundColor: pick === 'truth' ? '#1F3550' : '#5A1A2C' }]}>
      <Txt size={11} weight="bold" color="rgba(255,255,255,0.7)" style={{ letterSpacing: 1.2 }}>
        {pick === 'truth' ? 'TRUTH' : 'DARE'} · {who === 'You' ? 'FOR YOU' : who.toUpperCase()}
      </Txt>
      <Txt size={19} weight="display" color={palette.white} style={{ lineHeight: 25 }}>
        {text}
      </Txt>
    </View>
  );
}

/** A bottle drawn pointing right; the screen rotates it. */
function Bottle() {
  return (
    <Svg width={120} height={44} viewBox="0 0 120 44">
      <Rect x={8} y={8} width={62} height={28} rx={12} fill="rgba(120,205,160,0.85)" stroke="rgba(255,255,255,0.5)" strokeWidth={1.5} />
      <Path d="M68 15h26a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H68z" fill="rgba(120,205,160,0.85)" stroke="rgba(255,255,255,0.5)" strokeWidth={1.5} />
      <Rect x={96} y={14} width={10} height={16} rx={2.5} fill="#E9E4DA" />
      <Rect x={16} y={13} width={34} height={5} rx={2.5} fill="rgba(255,255,255,0.45)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0D0D0F' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 4, height: 52 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.3)' },
  circle: { alignSelf: 'center', marginTop: 6, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(255,255,255,0.03)' },
  bottle: { position: 'absolute', left: '50%', top: '50%', width: 120, height: 44, marginLeft: -60, marginTop: -22 },
  seat: { position: 'absolute', width: 72, alignItems: 'center', gap: 2 },
  score: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.14)' },
  scoreLead: { backgroundColor: palette.white },
  chat: { flex: 1, justifyContent: 'flex-end', gap: 3, paddingHorizontal: 16, paddingBottom: 8 },
  panel: { gap: 12, padding: 16, paddingBottom: 12, marginHorizontal: 8, marginBottom: 4, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.06)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pick: { flex: 1, height: 84, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 2 },
  card: { gap: 8, padding: 16, borderRadius: 18 },
  voteRow: { height: 46, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, borderRadius: 12, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.06)' },
  voteFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
});
