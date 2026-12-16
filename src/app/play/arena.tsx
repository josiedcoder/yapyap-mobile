import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line } from 'react-native-svg';

import { Fighter, looks, Spark, VIEW } from '@/components/fighter';
import { fighterFrame } from '@/components/fighter-motion';
import { FLOOR, solve, specs } from '@/components/fighter-rig';
import { GiftFeed, GiftTray, HostCams } from '@/components/battle-ui';
import { GameTop, ResultSheet } from '@/components/game-ui';
import { Icon } from '@/components/icon';
import { Button, Txt } from '@/components/ui';
import { bots } from '@/data/bots';
import { createArena, giftMoves, guard, inRush, MATCH_MS, MAX_HP, moveForGift, moves, POWER_CAP, sendGift, stepArena, type ArenaEvent, type ArenaState, type MoveId, type Side } from '@/lib/games/arena';
import { FREE_COOLDOWN, topFans } from '@/lib/games/battle';
import { crowdGifts, demoScript, type SimGift } from '@/lib/games/battle-sim';
import { haptics } from '@/lib/haptics';
import { playSound, preloadSounds, setSoundEnabled, soundEnabled } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';
import { resultFor, useReportResult } from '@/lib/game-results';

const palette = palettes.dark;
const rival = bots[1];
const sides = [
  { color: '#2F7FE0', look: looks.blaze, name: 'You' },
  { color: '#E2483D', look: looks.storm, name: rival.name },
] as const;
/** A short freeze when a big hit lands; it makes hits feel heavy. */
const HIT_STOP_MS = 110;
/** How much the camera pushes in on a gifted move, by gift size. */
const closeUp = { free: 0, gift: 0.14, stunt: 0.26, big: 0.4 } as const;
const ZOOM_MS = 650;
const START_COINS = 1250;

export default function ArenaScreen() {
  return (
    <AlwaysDark>
      <Arena />
    </AlwaysDark>
  );
}

function Arena() {
  const { width } = useWindowDimensions();
  const [game, setGame] = useState<ArenaState | null>(null);
  useReportResult('arena', game?.done ? resultFor(game.winner) : null);
  const [coins, setCoins] = useState(START_COINS);
  const [freeReadyAt, setFreeReadyAt] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => !soundEnabled());
  const lastStart = useRef<[number, number]>([-1, -1]);
  const latest = useRef<ArenaState | null>(null);
  const scripted = useRef(0);
  const seen = useRef(0);

  useEffect(() => {
    latest.current = game;
  }, [game]);

  useEffect(() => {
    preloadSounds(['whoosh', 'hit-light', 'hit-heavy', 'boom', 'block', 'fire', 'bell']);
  }, []);

  const start = () => {
    haptics.press();
    scripted.current = 0;
    seen.current = 0;
    setFreeReadyAt(0);
    lastStart.current = [-1, -1];
    playSound('bell', 0.8);
    setGame(createArena(MATCH_MS));
  };

  const running = !!game && !game.done;
  // The match clock plus the simulated room. The fight itself is the pure stepArena.
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last = 0;
    const tick = (t: number) => {
      const dt = last ? Math.min(50, t - last) : 0;
      last = t;
      if (dt > 0) {
        const g = latest.current;
        const gifts: SimGift[] = [];
        if (g) {
          const lead = g.fighters[0].kos - g.fighters[1].kos;
          gifts.push(...crowdGifts(dt, [lead <= -2, lead >= 2]));
          const s = demoScript[scripted.current];
          if (s && g.now >= s.at) {
            scripted.current += 1;
            gifts.push(s);
          }
        }
        setGame((cur) => {
          if (!cur || cur.done) return cur;
          let n = cur;
          for (const gift of gifts) n = sendGift(n, gift.side, moveForGift[gift.key], gift.from);
          return stepArena(n, dt);
        });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  // Hear and feel the fight: swings as moves start, impacts as hits land.
  useEffect(() => {
    if (!game) return;
    for (const side of [0, 1] as Side[]) {
      const a = game.fighters[side].action;
      if (a && a.startedAt !== lastStart.current[side]) {
        lastStart.current[side] = a.startedAt;
        if (a.move === 'fire' || a.move === 'meteor') playSound('fire', 0.8);
        else if (a.move !== 'jab' && a.move !== 'blow' && a.move !== 'double') playSound('whoosh', 0.7);
      }
    }
    if (game.events.length === seen.current) return;
    const fresh = game.events.slice(seen.current);
    seen.current = game.events.length;
    for (const e of fresh) {
      if (e.kind === 'hit') {
        if (e.blocked) playSound('block', 0.8);
        else if (e.move === 'meteor') playSound('boom');
        else if (e.damage >= 10 || e.move === 'combo' || e.move === 'flying' || e.move === 'fire') playSound('hit-heavy', 0.9);
        else playSound('hit-light', e.move === 'jab' ? 0.45 : 0.7);
      } else if (e.kind === 'ko') playSound('bell', 0.9);
    }
    if (fresh.some((e) => e.kind === 'ko' && e.side === 0)) haptics.success();
    else if (fresh.some((e) => e.kind === 'ko' && e.side === 1)) haptics.warning();
    else if (fresh.some((e) => e.kind === 'gift' && e.side === 0 && moves[e.move].tier === 'big')) haptics.press();
  }, [game]);

  const done = !!game?.done;
  useEffect(() => {
    if (!done || !latest.current) return;
    playSound('bell');
    if (latest.current.winner === 0) haptics.success();
    else haptics.warning();
  }, [done]);

  if (!game) return <Setup onStart={start} />;

  const now = game.now;
  const send = (move: MoveId) => {
    const m = moves[move];
    if (game.done) return;
    if (m.tier === 'free') {
      if (now < freeReadyAt) return;
      setFreeReadyAt(now + FREE_COOLDOWN);
    } else if (coins < m.coins) {
      haptics.error();
      setNote(`Not enough coins for ${m.gift}. Top up in your wallet.`);
      return;
    } else setCoins((c) => c - m.coins);
    haptics.tap();
    setNote(null);
    setGame((g) => (g ? sendGift(g, 0, move, 'You') : g));
  };
  const myFighter = game.fighters[0];
  const guardReady = now >= myFighter.guardReadyAt;

  const W = Math.min(width - 16, 520);
  const H = Math.round(W * 0.74);
  const left = Math.max(0, game.length - now);
  const recent = (ms: number) => game.events.filter((e) => now - e.at <= ms);
  const shake = recent(450).some((e) => e.kind === 'hit' && e.move === 'meteor') ? Math.sin(now / 18) * 7 : 0;
  const banner = [...recent(1700)].reverse().find((e): e is Extract<ArenaEvent, { kind: 'gift' }> => e.kind === 'gift' && moves[e.move].tier === 'big');
  const ko = [...recent(1300)].reverse().find((e) => e.kind === 'ko');
  const feed = game.events.map((e, i) => ({ e, i })).filter((x): x is { e: Extract<ArenaEvent, { kind: 'gift' }>; i: number } => x.e.kind === 'gift').slice(-3);

  // Body units to pixels: a standing fighter is about 103 units tall and fills just over half the stage.
  const u = (H * 0.56) / 103;
  const boxW = VIEW.w * u;
  const floorY = H * 0.9;
  /** Each fighter's spot, 86 units apart: they step in to land a strike and step back out. */
  const station = (side: number) => W / 2 + (side === 0 ? -43 : 43) * u;
  const dirOf = (side: number) => (side === 0 ? 1 : -1);
  const stop = [...recent(HIT_STOP_MS)].reverse().find((e) => e.kind === 'hit' && !e.blocked && e.damage >= 10);
  const visualNow = stop ? stop.at : now;
  const result = (side: Side) => (game.done ? (game.winner === side ? 'win' : 'lose') : undefined);
  const frames = [0, 1].map((side) => fighterFrame(game.fighters[side], visualNow, result(side as Side)));
  const fighterX = (side: number) => station(side) + dirOf(side) * frames[side].x * u;
  /** A joint of a fighter in stage pixels. */
  const worldOf = (side: number, p: [number, number]): [number, number] => [fighterX(side) + dirOf(side) * (p[0] - 50) * u, floorY - (FLOOR - p[1]) * u - frames[side].y * u];
  const impact = (e: Extract<ArenaEvent, { kind: 'hit' }>): [number, number] => {
    const target = e.side === 0 ? 1 : 0;
    const j = frames[target].joints;
    // Between the head and the shoulder: where punches and kicks connect.
    return worldOf(target, [(j.head[0] + j.shoulder[0]) / 2, (j.head[1] + j.shoulder[1]) / 2 + 2]);
  };
  // Who sent the move each fighter is doing right now (free taps included).
  const gifted = ([0, 1] as Side[]).map((side) => {
    const a = game.fighters[side].action;
    if (!a?.from || a.move === 'jab') return null;
    const m = moves[a.move];
    return { side, from: a.from, m, t: Math.min(1, Math.max(0, (visualNow - a.startedAt) / m.ms)) };
  });
  // Close-up: paid gifts get the camera; bigger gifts get a tighter, longer shot.
  const featured = gifted
    .filter((g): g is NonNullable<typeof g> => !!g && g.m.tier !== 'free')
    .sort((a, b) => closeUp[b.m.tier] - closeUp[a.m.tier])[0];
  let zoom = 1;
  let focus: [number, number] = [W / 2, H / 2];
  if (featured) {
    zoom = 1 + closeUp[featured.m.tier] * Math.sin(Math.PI * featured.t);
    const target = featured.side === 0 ? 1 : 0;
    const a = worldOf(featured.side, frames[featured.side].joints.head);
    const b = worldOf(target, frames[target].joints.head);
    focus = [(a[0] + b[0] * 2) / 3, (a[1] + b[1]) / 2 + 10];
  }
  const finisher = [...recent(ZOOM_MS)].reverse().find((e): e is Extract<ArenaEvent, { kind: 'hit' }> => e.kind === 'hit' && !e.blocked && (e.move === 'meteor' || e.move === 'fire'));
  if (finisher) {
    const punch = 1 + 0.12 * Math.sin((Math.PI * (now - finisher.at)) / ZOOM_MS);
    if (punch > zoom) {
      zoom = punch;
      focus = impact(finisher);
    }
  }
  // Zoom into the focus point and pan it a little toward the middle.
  const pan = (zoom - 1) / 0.42;
  const zoomShift = (W / 2 - focus[0]) * (zoom - 1) + (W / 2 - focus[0]) * 0.35 * pan;
  const zoomLift = (H / 2 - focus[1]) * (zoom - 1) + (H / 2 - focus[1]) * 0.35 * pan;
  const fans = topFans(game.events.flatMap((e) => (e.kind === 'gift' && moves[e.move].key ? [{ side: e.side, key: moves[e.move].key!, from: e.from }] : [])));
  const fanText = (side: number) => (fans[side] ? `${fans[side]!.name} (${fans[side]!.coins.toLocaleString()} coins)` : 'nobody yet');

  return (
    <View style={styles.screen}>
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop
          title="Arena Fighter"
          subtitle={`Your live vs ${rival.name}’s live`}
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={muted ? 'Turn sound on' : 'Turn sound off'}
              hitSlop={8}
              onPress={() => {
                setSoundEnabled(muted);
                setMuted(!muted);
              }}
              style={styles.soundBtn}>
              <Icon name={muted ? 'volume-off' : 'volume'} size={20} color={palette.white} />
            </Pressable>
          }
        />

        <HostCams rival={rival} colors={[sides[0].color, sides[1].color]} />

        <View style={[styles.stage, { width: W, height: H, transform: [{ translateX: shake }] }]}>
          <LinearGradient colors={['#3A1D4A', '#7A2E3A', '#C2552E']} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { transform: [{ translateX: zoomShift }, { translateY: zoomLift }, { scale: zoom }] }]}>
            <View style={[styles.floor, { top: floorY - 4 }]} />
            {[0, 1].map((side) => {
              const fr = frames[side];
              const lift = Math.min(1, fr.y / 60);
              const j = fr.joints;
              const feet = fighterX(side) + dirOf(side) * ((j.fFoot[0] + j.bFoot[0]) / 2 - 50) * u;
              const w = 46 * u * (1 - lift * 0.5);
              return <View key={`sh${side}`} style={[styles.shadow, { left: feet - w / 2, top: floorY - 5, width: w, opacity: 0.9 - lift * 0.6 }]} />;
            })}
            {[0, 1].map((side) => {
              const fr = frames[side];
              // The box is placed so body x = 50 sits on the fighter's spot and y = FLOOR on the floor.
              const left = side === 0 ? fighterX(side) - (50 - VIEW.x) * u : fighterX(side) - (VIEW.x + VIEW.w - 50) * u;
              return (
                <View key={side} style={{ position: 'absolute', left, top: floorY - (FLOOR - VIEW.y) * u - fr.y * u }} pointerEvents="none">
                  <Fighter joints={fr.joints} look={sides[side].look} size={boxW} flip={side === 1} expression={fr.expression} glow={fr.glow} trail={fr.trail} sway={fr.sway} t={now} />
                </View>
              );
            })}

            {gifted.map((g) => {
              if (!g) return null;
              const [hx, hy] = worldOf(g.side, frames[g.side].joints.head);
              const paid = g.m.tier !== 'free';
              return (
                <View key={`tag${g.side}`} pointerEvents="none" style={[styles.tag, { left: hx - 70 + (g.side === 0 ? -26 : 26), top: Math.max(54, hy - (paid ? 46 : 36)), opacity: Math.min(1, g.t * 6) }]}>
                  <View style={[styles.tagPill, { backgroundColor: paid ? sides[g.side].color : 'rgba(0,0,0,0.55)' }]}>
                    <Txt size={paid ? 12 : 10} weight="bold" color={palette.white} numberOfLines={1}>
                      {g.from}
                      {paid ? ` · ${g.m.name}` : ''}
                    </Txt>
                  </View>
                </View>
              );
            })}

            <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
              {recent(700)
                .filter((e): e is Extract<ArenaEvent, { kind: 'hit' }> => e.kind === 'hit' && !e.blocked)
                .slice(-4)
                .flatMap((e, n) => {
                  const k = (now - e.at) / 360;
                  const [ix, iy] = impact(e);
                  const out = [];
                  if (k < 1) {
                    const reach = 1 + Math.min(1.5, e.damage / 12);
                    for (let i = 0; i < 8; i++) {
                      const a = (i * Math.PI) / 4 + (e.at % 40) / 40;
                      out.push(
                        <Line key={`r-${e.at}-${n}-${i}`} x1={ix + Math.cos(a) * (6 + 26 * k) * reach} y1={iy + Math.sin(a) * (6 + 26 * k) * reach} x2={ix + Math.cos(a) * (12 + 44 * k) * reach} y2={iy + Math.sin(a) * (12 + 44 * k) * reach} stroke="#FFF4C2" strokeWidth={3 * (1 - k)} strokeLinecap="round" opacity={1 - k} />,
                      );
                    }
                  }
                  if (e.move === 'fire' || e.move === 'meteor') {
                    const k2 = (now - e.at) / 700;
                    for (let i = 0; i < 12; i++) {
                      const a = -Math.PI / 2 + ((i - 5.5) / 6) * 1.3;
                      const v = 0.6 + ((e.at * (i + 3)) % 7) / 10;
                      out.push(<Circle key={`f-${e.at}-${n}-${i}`} cx={ix + Math.cos(a) * v * k2 * 70} cy={iy + Math.sin(a) * v * k2 * 80 + k2 * k2 * 40} r={Math.max(0, 3.4 * (1 - k2))} fill={i % 2 ? '#FFD54A' : '#FF7A2E'} />);
                    }
                  }
                  if (e.move === 'meteor') {
                    const k3 = (now - e.at) / 700;
                    for (let i = 0; i < 7; i++) {
                      const dx = (i - 3) * 16 * (0.4 + k3);
                      out.push(<Circle key={`u-${e.at}-${n}-${i}`} cx={ix + dx} cy={floorY - 4 - Math.abs(i - 3) * 2} r={Math.max(0, 6 + 22 * k3)} fill="#E8D6C0" opacity={0.45 * (1 - k3)} />);
                    }
                  }
                  return out;
                })}
            </Svg>

            {recent(320)
              .filter((e): e is Extract<ArenaEvent, { kind: 'hit' }> => e.kind === 'hit')
              .slice(-3)
              .map((e, i) => {
                const s = Math.min(70, 18 + e.damage * 1.6);
                const [ix, iy] = impact(e);
                return (
                  <View key={`s-${e.at}-${i}`} style={{ position: 'absolute', left: ix - s / 2 + (i - 1) * 8, top: iy - s / 2 - i * 10 }} pointerEvents="none">
                    <Spark size={s} color={e.blocked ? '#BFC5CC' : e.move === 'fire' || e.move === 'meteor' ? '#FF7A2E' : '#FFD54A'} />
                  </View>
                );
              })}
            {recent(800)
              .filter((e): e is Extract<ArenaEvent, { kind: 'hit' }> => e.kind === 'hit' && e.damage >= 4)
              .slice(-4)
              .map((e, i) => {
                const [ix, iy] = impact(e);
                const rise = ((now - e.at) / 800) * 40;
                return (
                  <Txt key={`d${e.at}-${i}`} size={e.damage >= 30 ? 24 : 15} weight="display" color={e.blocked ? '#D0D4DA' : '#FFF4C2'} style={[styles.dmg, { left: ix - 18 + i * 10, top: iy - 40 - rise }]}>
                    {e.blocked ? 'BLOCK' : `-${Math.round(e.damage)}`}
                  </Txt>
                );
              })}
          </View>

          <Bars game={game} />
          <View style={styles.clock}>
            <Txt weight="display" size={18} color={palette.white}>
              {Math.floor(left / 60000)}:{String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}
            </Txt>
          </View>
          {inRush(game) && !game.done && (
            <View style={styles.rush}>
              <Txt size={11} weight="bold" color={palette.white} style={{ letterSpacing: 1 }}>
                FINAL RUSH · ×2
              </Txt>
            </View>
          )}

          {banner && (
            <View style={[styles.banner, { backgroundColor: sides[banner.side].color }]}>
              <Txt weight="display" size={15} color={palette.white}>
                {moves[banner.move].name.toUpperCase()}
              </Txt>
              <Txt size={11} color="rgba(255,255,255,0.85)">
                {banner.from} sent {moves[banner.move].gift}
              </Txt>
            </View>
          )}
          {ko && (
            <View style={styles.koWrap} pointerEvents="none">
              <Txt size={46} weight="displayHeavy" color="#FFF4C2" style={styles.koText}>
                K.O.!
              </Txt>
            </View>
          )}
        </View>

        <GiftFeed
          colors={[sides[0].color, sides[1].color]}
          note={note}
          lines={feed.map(({ e, i }) => ({ id: i, side: e.side, from: e.from ?? '', text: moves[e.move].tier === 'free' ? `tapped ${moves[e.move].gift}` : `sent ${moves[e.move].gift} → ${moves[e.move].name}` }))}
        />

        <GiftTray
          title="Power up your fighter"
          coins={coins}
          disabled={game.done}
          freeWait={Math.max(0, freeReadyAt - now)}
          free={(['blow', 'kick'] as MoveId[]).map((m) => ({ key: m, gift: moves[m].gift, effect: moves[m].name, coins: 0, tier: 'free' }))}
          paid={giftMoves.filter((m) => moves[m].tier !== 'free').map((m) => ({ key: m, gift: moves[m].gift, effect: moves[m].name, coins: moves[m].coins, tier: moves[m].tier }))}
          onSend={(k) => send(k as MoveId)}
          host={{
            label: 'Guard',
            ready: guardReady,
            wait: myFighter.guardReadyAt - now,
            onPress: () => {
              haptics.select();
              setGame((g) => (g ? guard(g, 0) : g));
            },
          }}
        />
      </SafeAreaView>

      <ResultSheet
        open={game.done}
        title={game.winner === 'draw' ? 'It’s a draw!' : game.winner === 0 ? 'Your fighter won!' : `${rival.name}’s fighter won`}
        note={`KOs ${game.fighters[0].kos}–${game.fighters[1].kos} · damage ${Math.round(game.fighters[0].dealt).toLocaleString()}–${Math.round(game.fighters[1].dealt).toLocaleString()}. Top fans: ${fanText(0)} for you, ${fanText(1)} for ${rival.name}. You spent ${(START_COINS - coins).toLocaleString()} coins.`}
        onAgain={() => {
          setCoins(START_COINS);
          start();
        }}
      />
    </View>
  );
}

function Bars({ game }: { game: ArenaState }) {
  return (
    <View style={styles.bars}>
      {[0, 1].map((side) => {
        const f = game.fighters[side];
        const hp = Math.max(0, f.hp / MAX_HP);
        const power = Math.min(1, f.power / (POWER_CAP / 2));
        return (
          <View key={side} style={[styles.barCol, side === 1 && { alignItems: 'flex-end' }]}>
            <View style={[styles.row, side === 1 && { flexDirection: 'row-reverse' }]}>
              <Txt size={11} weight="bold" color={palette.white}>
                {sides[side].name} · {sides[side].look.name}
              </Txt>
              <View style={styles.koPill}>
                <Txt size={10} weight="bold" color={palette.white}>
                  {f.kos} KO
                </Txt>
              </View>
            </View>
            <View style={styles.hpTrack}>
              <View style={[styles.hpFill, { width: `${hp * 100}%`, backgroundColor: hp < 0.25 ? '#FF5A4E' : '#7CE3A6', alignSelf: side === 0 ? 'flex-start' : 'flex-end' }]} />
            </View>
            <View style={[styles.row, side === 1 && { flexDirection: 'row-reverse' }]}>
              <View style={styles.powerTrack}>
                <View style={[styles.powerFill, { width: `${power * 100}%`, alignSelf: side === 0 ? 'flex-start' : 'flex-end' }]} />
              </View>
              <Txt size={10} weight="bold" color="#FFD9A8">
                ×{(1 + f.power / 50).toFixed(1)}
              </Txt>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Setup({ onStart }: { onStart: () => void }) {
  return (
    <View style={styles.screen}>
      <LinearGradient colors={['#3A1D4A', '#0D0D0F']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title="Arena Fighter" subtitle="Host vs host · demo" />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.setup}>
          <View style={styles.setupFighters}>
            <Fighter joints={solve(specs.jab)} look={looks.blaze} size={190} expression="attack" />
            <Fighter joints={solve(specs.kick)} look={looks.storm} size={190} flip expression="attack" />
          </View>
          <Txt size={30} weight="display" color={palette.white}>
            Arena Fighter
          </Txt>
          <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 320 }}>
            Two hosts, two fighters, two minutes. The fighters fight on their own; viewers’ gifts power them up. Most knockouts when time runs out wins.
          </Txt>
          <View style={styles.moveList}>
            {giftMoves.map((m) => (
              <View key={m} style={styles.moveRow}>
                <Txt size={13} weight="bold" color={palette.white} style={{ width: 92 }}>
                  {moves[m].gift}
                </Txt>
                <Txt size={13} color="rgba(255,255,255,0.8)" style={{ flex: 1 }}>
                  {moves[m].name}
                </Txt>
                <Txt size={12} weight="bold" color={moves[m].coins ? palette.white : '#7CE3A6'}>
                  {moves[m].coins ? `${moves[m].coins} coin${moves[m].coins === 1 ? '' : 's'}` : 'Free'}
                </Txt>
              </View>
            ))}
          </View>
          <Txt size={12} color="rgba(255,255,255,0.6)" style={{ textAlign: 'center', maxWidth: 320 }}>
            Every gift also adds power, which drains over time. The last 20 seconds count double. Demo: the other host and both rooms are simulated.
          </Txt>
        </ScrollView>
        <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
          <Button label="Start the fight" size="lg" block haptic={false} onPress={onStart} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0D0D0F' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  stage: { alignSelf: 'center', borderRadius: 18, overflow: 'hidden' },
  tag: { position: 'absolute', width: 140, alignItems: 'center' },
  tagPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, maxWidth: 140 },
  shadow: { position: 'absolute', height: 10, borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.45)' },
  soundBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.25)' },
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)', borderTopWidth: 2, borderTopColor: 'rgba(255,255,255,0.25)' },
  bars: { position: 'absolute', left: 10, right: 10, top: 8, flexDirection: 'row', gap: 56 },
  barCol: { flex: 1, gap: 3 },
  koPill: { paddingHorizontal: 5, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.4)' },
  hpTrack: { height: 10, borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.45)', overflow: 'hidden', width: '100%' },
  hpFill: { height: '100%', borderRadius: 5 },
  powerTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.4)', overflow: 'hidden' },
  powerFill: { height: '100%', borderRadius: 3, backgroundColor: '#FFB347' },
  clock: { position: 'absolute', left: 0, right: 0, top: 10, alignItems: 'center' },
  rush: { position: 'absolute', alignSelf: 'center', top: 36, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, backgroundColor: '#D7263D' },
  dmg: { position: 'absolute', textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 4 },
  banner: { position: 'absolute', alignSelf: 'center', top: 58, alignItems: 'center', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 12 },
  koWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  koText: { textShadowColor: '#D7263D', textShadowRadius: 10, letterSpacing: 2 },
  setup: { alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 12 },
  setupFighters: { flexDirection: 'row', marginBottom: -10, marginTop: -30, marginHorizontal: -60 },
  moveList: { alignSelf: 'stretch', marginTop: 6, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.06)', paddingHorizontal: 14, paddingVertical: 4 },
  moveRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.1)' },
});
