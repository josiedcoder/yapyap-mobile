import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { GameTop, ResultSheet } from '@/components/game-ui';
import { Avatar, Button, Chips, PersonAvatar, Txt } from '@/components/ui';
import { bots } from '@/data/bots';
import { me } from '@/data/sample';
import { BALL_R, createPong, LENGTH, PADDLE_W, PADDLE_Y, stepPong, WIN_AT, type PongLevel, type PongState } from '@/lib/games/pong';
import { newSeed } from '@/lib/games/rng';
import { haptics } from '@/lib/haptics';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';
import { resultFor, useReportResult } from '@/lib/game-results';

const palette = palettes.dark;
const levels: PongLevel[] = ['Easy', 'Medium', 'Hard'];
const rival = bots[1];

export default function TableTennisScreen() {
  return (
    <AlwaysDark>
      <TableTennis />
    </AlwaysDark>
  );
}

function TableTennis() {
  const [level, setLevel] = useState<PongLevel>('Medium');
  const [game, setGame] = useState<PongState | null>(null);
  useReportResult('table-tennis', resultFor(game?.winner));
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const finger = useRef(0.5);

  const start = () => {
    haptics.press();
    finger.current = 0.5;
    setGame(createPong(level, newSeed()));
  };

  const playing = !!game && game.winner === undefined;
  // One frame at a time; the step itself is pure, so the server could run it too.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = 0;
    const tick = (t: number) => {
      const dt = last ? Math.min(0.033, (t - last) / 1000) : 0;
      last = t;
      if (dt > 0) setGame((g) => (g ? stepPong(g, dt, finger.current) : g));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const hit = game?.hit;
  useEffect(() => {
    if (hit === 'you') haptics.tap();
    else if (hit === 'point-you') haptics.success();
    else if (hit === 'point-cpu') haptics.warning();
  }, [hit]);

  if (!game) {
    return (
      <View style={styles.screen}>
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Table Tennis" subtitle="You vs the computer" />
          <View style={styles.setup}>
            <View style={styles.miniTable}>
              <View style={styles.miniNet} />
              <View style={[styles.paddle, styles.cpuPaddle, { width: 50, left: 45, top: 12 }]} />
              <View style={[styles.ball, { width: 12, height: 12, borderRadius: 6, left: 80, top: 70 }]} />
              <View style={[styles.paddle, styles.youPaddle, { width: 50, left: 60, bottom: 12 }]} />
            </View>
            <Txt size={30} weight="display" color={palette.white}>
              Table Tennis
            </Txt>
            <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 300 }}>
              Drag anywhere to move your paddle. Hit the ball off the edge of your paddle to angle it. First to {WIN_AT}.
            </Txt>
            <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)" style={{ marginTop: 18 }}>
              Computer level
            </Txt>
            <Chips options={levels} value={level} onChange={setLevel} />
          </View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Button label="Serve" size="lg" block haptic={false} onPress={start} />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // Room left for the table: the screen minus the safe areas, top bar, score row and footer line.
  const room = height - insets.top - insets.bottom - 52 - 44 - 34;
  const tableW = Math.max(0, Math.min(width - 32, (room - 12) / LENGTH, 420));
  const tableH = tableW * LENGTH;
  const u = tableW; // one table unit in pixels
  const ballD = BALL_R * 2 * u;

  const move = (x: number) => {
    finger.current = x / tableW;
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title="Table Tennis" subtitle={`${game.level} · first to ${WIN_AT}`} />
        <View style={styles.scoreRow}>
          <View style={styles.side}>
            <Avatar initial={rival.initial} size={30} ring="transparent" />
            <Txt weight="bold" color={palette.white}>
              {rival.name}
            </Txt>
            <Txt size={11} color="rgba(255,255,255,0.6)">
              CPU
            </Txt>
          </View>
          <Txt size={28} weight="display" color={palette.white}>
            {game.score[1]} – {game.score[0]}
          </Txt>
          <View style={[styles.side, { justifyContent: 'flex-end' }]}>
            <Txt weight="bold" color={palette.white}>
              You
            </Txt>
            <PersonAvatar person={me} size={30} ring="transparent" />
          </View>
        </View>

        <View style={styles.area}>
          {tableW > 0 && (
            <View
              style={[styles.table, { width: tableW, height: tableH }]}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderGrant={(e) => move(e.nativeEvent.locationX)}
              onResponderMove={(e) => move(e.nativeEvent.locationX)}>
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={styles.midLine} />
                <View style={[styles.net, { top: tableH / 2 - 2 }]} />
                <View style={[styles.paddle, styles.cpuPaddle, { width: PADDLE_W * u, left: (game.cpu - PADDLE_W / 2) * u, top: PADDLE_Y.cpu * u - 6 }]} />
                <View style={[styles.paddle, styles.youPaddle, { width: PADDLE_W * u, left: (game.you - PADDLE_W / 2) * u, top: PADDLE_Y.you * u - 6 }]} />
                <View style={[styles.ball, { width: ballD, height: ballD, borderRadius: ballD / 2, left: game.ball.x * u - ballD / 2, top: game.ball.y * u - ballD / 2 }]} />
                {game.serveIn > 0 && game.winner === undefined && (
                  <View style={styles.serve}>
                    <Txt weight="display" size={18} color={palette.white}>
                      {game.score[0] + game.score[1] === 0 ? 'Get ready' : game.hit === 'point-you' ? 'Your point!' : game.hit === 'point-cpu' ? `${rival.name}’s point` : 'Serve'}
                    </Txt>
                  </View>
                )}
              </View>
            </View>
          )}
        </View>
        <Txt size={12} color="rgba(255,255,255,0.6)" style={{ textAlign: 'center', paddingBottom: 6 }}>
          Rally {game.rally} · drag anywhere on the table
        </Txt>
      </SafeAreaView>

      <ResultSheet
        open={game.winner !== undefined}
        title={game.winner === 0 ? 'You won!' : `${rival.name} won`}
        note={`${game.score[0]} – ${game.score[1]} on ${game.level}.${game.winner === 0 && game.level !== 'Hard' ? ' Try the next level up?' : ''}`}
        coins={game.winner === 0 ? 20 : undefined}
        onAgain={start}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0E1420' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  miniTable: { width: 170, height: 150, borderRadius: 10, backgroundColor: '#1D5FA8', borderWidth: 3, borderColor: '#fff', marginBottom: 18, overflow: 'hidden' },
  miniNet: { position: 'absolute', left: 0, right: 0, top: 70, height: 3, backgroundColor: 'rgba(255,255,255,0.85)' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 6 },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  table: { backgroundColor: '#1D5FA8', borderWidth: 3, borderColor: '#fff', borderRadius: 6, overflow: 'hidden' },
  midLine: { position: 'absolute', left: '50%', marginLeft: -1, top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(255,255,255,0.5)' },
  net: { position: 'absolute', left: -3, right: -3, height: 4, backgroundColor: 'rgba(255,255,255,0.9)', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 4 },
  paddle: { position: 'absolute', height: 12, borderRadius: 6 },
  cpuPaddle: { backgroundColor: '#1A1A1A', borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)' },
  youPaddle: { backgroundColor: '#E2483D', borderWidth: 2, borderColor: '#fff' },
  ball: { position: 'absolute', backgroundColor: '#FFF3D6', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 3, shadowOffset: { width: 0, height: 2 } },
  serve: { position: 'absolute', left: 0, right: 0, top: '42%', alignItems: 'center' },
});
