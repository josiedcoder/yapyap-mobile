import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { GameTop, PlayerChip, ResultSheet } from '@/components/game-ui';
import { Icon } from '@/components/icon';
import { Button, Txt } from '@/components/ui';
import { bots } from '@/data/bots';
import { cpuDrawings, drawWords, wrongGuesses } from '@/data/draw-words';
import { me } from '@/data/sample';
import { afterReveal, beginDrawing, createDrawGame, guess, maskWord, ROUND_MS, strokePath, tickDrawGame, type DrawGame, type Point, type Stroke } from '@/lib/games/draw-guess';
import { newSeed } from '@/lib/games/rng';
import { haptics } from '@/lib/haptics';
import { playSound } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';
import { resultFor, useReportResult } from '@/lib/game-results';

const palette = palettes.dark;
const players = [me, bots[0], bots[1]];
/** Who draws each round: Ada, you, Tayo, you. */
const drawers = [1, 0, 2, 0];
const inks = ['#1A1A1A', '#D9483B', '#2F7FE0', '#2FA35B', '#E8A317'];
const STROKE_EVERY = 2600;
const REVEAL_MS = 3200;

const content = { words: drawWords, pictures: cpuDrawings, wrongGuesses };

export default function DrawGuessScreen() {
  return (
    <AlwaysDark>
      <DrawGuess />
    </AlwaysDark>
  );
}

function DrawGuess() {
  const { width } = useWindowDimensions();
  const size = Math.min(width - 32, 360);
  const [game, setGame] = useState<DrawGame | null>(null);
  // Top score wins; seat 0 is you.
  useReportResult('draw', game?.phase === 'done' ? resultFor(game.scores.indexOf(Math.max(...game.scores))) : null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [ink, setInk] = useState(inks[0]);
  const [draft, setDraft] = useState('');
  const startedAt = useRef(0);
  const strokeCount = useRef(0);
  const heard = useRef(0);

  const phase = game?.phase ?? 'intro';
  const round = game?.round ?? 0;
  const drawer = drawers[round];
  const youDraw = drawer === 0;

  const start = () => {
    haptics.press();
    setStrokes([]);
    strokeCount.current = 0;
    heard.current = 0;
    setGame(createDrawGame(players.length, drawers, newSeed(), content));
  };

  // The round clock; the game logic itself is the pure tick in lib/games/draw-guess.
  useEffect(() => {
    if (phase !== 'drawing') return;
    startedAt.current = Date.now();
    const t = setInterval(() => setGame((g) => (g ? tickDrawGame(g, Date.now() - startedAt.current, strokeCount.current) : g)), 250);
    return () => clearInterval(t);
  }, [phase, round]);

  // Show the answer for a moment, then the next round.
  useEffect(() => {
    if (phase !== 'reveal') return;
    const t = setTimeout(() => {
      setStrokes([]);
      strokeCount.current = 0;
      setGame((g) => {
        const n = g ? afterReveal(g, content) : g;
        if (n?.phase === 'done') haptics.success();
        return n;
      });
    }, REVEAL_MS);
    return () => clearTimeout(t);
  }, [phase, round]);

  // A buzz when someone gets it.
  const lastLine = game?.chat[game.chat.length - 1];
  useEffect(() => {
    if (!lastLine || lastLine.id <= heard.current) return;
    heard.current = lastLine.id;
    if (lastLine.tone === 'right') playSound('g-right', lastLine.seat === 0 || youDraw ? 0.75 : 0.45);
    if (lastLine.tone === 'right' && (lastLine.seat === 0 || youDraw)) haptics.success();
    else if (lastLine.tone === 'close' && lastLine.seat === 0) {
      haptics.select();
      playSound('g-tick', 0.5);
    }
  }, [lastLine, youDraw]);

  const pick = (w: string) => {
    haptics.select();
    setGame((g) => (g ? beginDrawing(g, w, content) : g));
  };

  const sendGuess = () => {
    if (!draft.trim()) return;
    haptics.tap();
    setGame((g) => (g ? guess(g, 0, draft) : g));
    setDraft('');
  };

  const addStroke = (s: Stroke[]) => {
    strokeCount.current = s.length;
    return s;
  };

  /* ---------- your canvas ---------- */
  const toPoint = (x: number, y: number): Point => [Math.round((x / size) * 1000) / 10, Math.round((y / size) * 1000) / 10];
  const canDraw = youDraw && phase === 'drawing';

  if (!game) {
    return (
      <View style={styles.screen}>
        <LinearGradient colors={['#123236', '#0D0D0F']} style={StyleSheet.absoluteFill} />
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Draw & Guess" subtitle="You vs the computer" confirm={false} />
          <View style={styles.setup}>
            <View style={[styles.canvas, { width: 170, height: 170 }]}>
              <Svg width={170} height={170} viewBox="0 0 100 100">
                {cpuDrawings[1].strokes.map((s, i) => (
                  <Path key={i} d={s.d} stroke={s.color ?? '#1A1A1A'} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                ))}
              </Svg>
            </View>
            <Txt size={30} weight="display" color={palette.white}>
              Draw & Guess
            </Txt>
            <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 310 }}>
              Four rounds. Guess what the computer is drawing, then take your turn with the pen. Faster guesses score more.
            </Txt>
          </View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Button label="Start" size="lg" block haptic={false} onPress={start} />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const { elapsed, word, choices, guessed, scores, chat } = game;
  const left = Math.max(0, Math.ceil((ROUND_MS - elapsed) / 1000));
  const reveal = elapsed > ROUND_MS * 0.75 ? 2 : elapsed > ROUND_MS * 0.5 ? 1 : 0;
  const shownStrokes = youDraw ? [] : cpuDrawings[game.picture].strokes.slice(0, Math.min(cpuDrawings[game.picture].strokes.length, 1 + Math.floor(elapsed / STROKE_EVERY)));
  const order = players.map((p, i) => ({ p, i, score: scores[i] })).sort((a, b) => b.score - a.score);

  return (
    <View style={styles.screen}>
      <LinearGradient colors={['#123236', '#0D0D0F']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <GameTop title="Draw & Guess" subtitle={`Round ${round + 1} of ${drawers.length} · ${youDraw ? 'your turn to draw' : `${players[drawer].name} is drawing`}`} />
          <View style={styles.chips}>
            {players.map((p, i) => (
              <PlayerChip key={p.id} person={p} you={i === 0} cpu={i > 0} active={i === drawer}>
                <Txt size={10} color={guessed.includes(i) ? '#7CE3A6' : 'rgba(255,255,255,0.7)'}>
                  {i === drawer ? 'Drawing' : guessed.includes(i) ? 'Got it' : `${scores[i]} pts`}
                </Txt>
              </PlayerChip>
            ))}
          </View>

          {phase === 'pick' ? (
            <View style={styles.pick}>
              <Txt size={20} weight="display" color={palette.white}>
                Pick something to draw
              </Txt>
              {choices.map((c) => (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  onPress={() => pick(c)}
                  style={styles.choice}>
                  <Txt size={18} weight="bold" color={palette.white}>
                    {c}
                  </Txt>
                </Pressable>
              ))}
            </View>
          ) : (
            <>
              <View style={styles.wordRow}>
                <Txt size={youDraw || phase === 'reveal' ? 20 : 22} weight="display" color={palette.white} style={{ letterSpacing: youDraw ? 0.5 : 2, flex: 1 }}>
                  {youDraw ? `Draw: ${word}` : phase === 'reveal' ? word.toUpperCase() : maskWord(word, reveal)}
                </Txt>
                <View style={styles.clock}>
                  <Icon name="clock" size={14} color={palette.white} />
                  <Txt size={13} weight="bold" color={palette.white}>
                    {left}s
                  </Txt>
                </View>
              </View>

              <View
                style={[styles.canvas, { width: size, height: size }]}
                onStartShouldSetResponder={() => canDraw}
                onMoveShouldSetResponder={() => canDraw}
                onResponderGrant={(e) => setStrokes((s) => addStroke([...s, { color: ink, width: 2.6, points: [toPoint(e.nativeEvent.locationX, e.nativeEvent.locationY)] }]))}
                onResponderMove={(e) =>
                  setStrokes((s) => {
                    const last = s[s.length - 1];
                    if (!last) return s;
                    const p = toPoint(e.nativeEvent.locationX, e.nativeEvent.locationY);
                    const [px, py] = last.points[last.points.length - 1];
                    if (Math.hypot(p[0] - px, p[1] - py) < 0.8) return s;
                    return [...s.slice(0, -1), { ...last, points: [...last.points, p] }];
                  })
                }>
                <Svg width={size} height={size} viewBox="0 0 100 100" pointerEvents="none">
                  {shownStrokes.map((s, i) => (
                    <Path key={`c${i}`} d={s.d} stroke={s.color ?? '#1A1A1A'} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  ))}
                  {strokes.map((s, i) => (
                    <Path key={`y${i}`} d={strokePath(s.points)} stroke={s.color} strokeWidth={s.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  ))}
                </Svg>
                {canDraw && !strokes.length && (
                  <View pointerEvents="none" style={styles.canvasHint}>
                    <Txt color="#9A9A9A">Draw with your finger</Txt>
                  </View>
                )}
              </View>

              <View style={styles.chat}>
                {chat.slice(-3).map((l) => (
                  <Txt key={l.id} size={13} color={l.tone === 'right' ? '#7CE3A6' : l.tone === 'close' ? '#FFD27A' : l.tone === 'system' ? palette.white : 'rgba(255,255,255,0.8)'} numberOfLines={1}>
                    {l.seat >= 0 && (
                      <Txt size={13} weight="bold" color="rgba(255,255,255,0.6)">
                        {l.seat === 0 ? 'You' : players[l.seat].name}{' '}
                      </Txt>
                    )}
                    {l.text}
                  </Txt>
                ))}
              </View>

              {youDraw ? (
                <View style={styles.tools}>
                  {inks.map((c) => (
                    <Pressable key={c} accessibilityRole="button" accessibilityLabel={`Colour ${c}`} onPress={() => setInk(c)} style={[styles.swatch, { backgroundColor: c }, ink === c && styles.swatchOn]} />
                  ))}
                  <View style={{ flex: 1 }} />
                  <Pressable accessibilityRole="button" accessibilityLabel="Undo" onPress={() => setStrokes((s) => addStroke(s.slice(0, -1)))} style={styles.tool}>
                    <Icon name="back" size={20} color={palette.white} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Clear" onPress={() => setStrokes(addStroke([]))} style={styles.tool}>
                    <Icon name="x" size={20} color={palette.white} />
                  </Pressable>
                </View>
              ) : (
                <View style={styles.guessBar}>
                  <TextInput
                    value={draft}
                    onChangeText={setDraft}
                    onSubmitEditing={sendGuess}
                    editable={phase === 'drawing' && !guessed.includes(0)}
                    placeholder={guessed.includes(0) ? 'You got it! Waiting for the others' : 'Type your guess…'}
                    placeholderTextColor="rgba(255,255,255,0.5)"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="send"
                    style={styles.input}
                  />
                  <Pressable accessibilityRole="button" accessibilityLabel="Send guess" onPress={sendGuess} style={styles.send}>
                    <Icon name="send" size={20} color={palette.onYellow} />
                  </Pressable>
                </View>
              )}
              {youDraw && (
                <Txt size={11} color="rgba(255,255,255,0.5)" style={{ textAlign: 'center', paddingHorizontal: 16 }}>
                  Demo: the computer’s guesses are simulated. In real rounds, people in the room guess.
                </Txt>
              )}
            </>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>

      <ResultSheet
        open={phase === 'done'}
        outcome={order[0].i === 0 ? 'win' : 'lose'}
        title={order[0].i === 0 ? 'You won!' : `${order[0].p.name} won`}
        coins={order[0].i === 0 ? 25 : undefined}
        onAgain={start}
        standings={order.map((o) => ({ person: o.p, you: o.i === 0, label: `${o.score} pts` }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#101114' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  chips: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingHorizontal: 8 },
  pick: { flex: 1, justifyContent: 'center', gap: 10, paddingHorizontal: 24 },
  choice: { height: 60, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  wordRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  clock: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: 10, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.3)' },
  canvas: { alignSelf: 'center', borderRadius: 18, backgroundColor: '#FFFDF8', overflow: 'hidden' },
  canvasHint: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  chat: { flex: 1, justifyContent: 'flex-end', gap: 3, paddingHorizontal: 16, paddingVertical: 6, minHeight: 60 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8 },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)' },
  swatchOn: { borderColor: palette.white, transform: [{ scale: 1.15 }] },
  tool: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  guessBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  input: { outlineWidth: 0, flex: 1, minWidth: 0, height: 46, borderRadius: 23, paddingHorizontal: 16, fontSize: 15, color: palette.white, backgroundColor: 'rgba(255,255,255,0.1)' },
  send: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.yellow },
});
