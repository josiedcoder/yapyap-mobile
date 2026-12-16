import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { GiftFeed, GiftTray, HostCams } from '@/components/battle-ui';
import { GameTop, ResultSheet } from '@/components/game-ui';
import { Icon } from '@/components/icon';
import { Button, Chips, Txt } from '@/components/ui';
import { Vehicle, vehicleNames, type VehicleKind } from '@/components/vehicles';
import { bots } from '@/data/bots';
import { FREE_COOLDOWN, MATCH_MS, topFans, type Side } from '@/lib/games/battle';
import { crowdGifts, demoScript, type SimGift } from '@/lib/games/battle-sim';
import { boostForGift, boosts, createRace, giftBoosts, inFinalLap, jumpProgress, LAP_M, sendBoost, shield, stepRace, type BoostId, type RaceEvent, type RaceState } from '@/lib/games/race';
import { haptics } from '@/lib/haptics';
import { playSound, preloadSounds, setSoundEnabled, soundEnabled } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { palettes } from '@/theme';
import { resultFor, useReportResult } from '@/lib/game-results';

const palette = palettes.dark;
const rival = bots[1];
const sideColors = ['#2F7FE0', '#E2483D'] as const;
const kinds: VehicleKind[] = ['danfo', 'keke', 'okada', 'car'];
const START_COINS = 1250;
/** How much the camera pushes in on a boost, by gift size. */
const closeUp = { free: 0, gift: 0.12, stunt: 0.22, big: 0.36 } as const;
const CLOSE_UP_MS = 1500;
/** Pixels per metre on screen; big gaps are squeezed so both stay in view. */
const VIEW_M = 70;
/** Arcade speedometer: reads a believable number for a danfo even mid-boost. */
const DISPLAY_KMH = 2.2;

export default function RaceScreen() {
  return (
    <AlwaysDark>
      <Race />
    </AlwaysDark>
  );
}

/** Squeeze a gap in metres so both vehicles stay on screen: true distance up close, compressed far away. */
function squeeze(gap: number) {
  const a = Math.abs(gap);
  const v = a <= 14 ? a : 14 + 7 * Math.log2(1 + (a - 14) / 10);
  // Capped so the leader's whole vehicle stays on screen.
  return Math.sign(gap) * Math.min(v, 17);
}

function Race() {
  const { width } = useWindowDimensions();
  const [mine, setMine] = useState<VehicleKind>('danfo');
  const [race, setRace] = useState<RaceState | null>(null);
  useReportResult('race', race?.done ? resultFor(race.winner) : null);
  const [coins, setCoins] = useState(START_COINS);
  const [freeReadyAt, setFreeReadyAt] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => !soundEnabled());
  const latest = useRef<RaceState | null>(null);
  const scripted = useRef(0);
  const seen = useRef(0);
  const theirs: VehicleKind = mine === 'keke' ? 'danfo' : 'keke';
  const rides = [mine, theirs] as const;

  useEffect(() => {
    latest.current = race;
  }, [race]);

  useEffect(() => {
    preloadSounds(['horn', 'whoosh', 'fire', 'boom', 'skid', 'block', 'bell']);
  }, []);

  const start = () => {
    haptics.press();
    scripted.current = 0;
    seen.current = 0;
    setFreeReadyAt(0);
    playSound('bell', 0.8);
    setRace(createRace(MATCH_MS));
  };

  const running = !!race && !race.done;
  // The race clock plus the simulated rooms. The race itself is the pure stepRace.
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
          const gap = g.racers[0].dist - g.racers[1].dist;
          gifts.push(...crowdGifts(dt, [gap < -150, gap > 150]));
          const s = demoScript[scripted.current];
          if (s && g.now >= s.at) {
            scripted.current += 1;
            gifts.push(s);
          }
        }
        setRace((cur) => {
          if (!cur || cur.done) return cur;
          let n = cur;
          for (const gift of gifts) n = sendBoost(n, gift.side, boostForGift[gift.key], gift.from);
          return stepRace(n, dt);
        });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  // Hear and feel the race.
  useEffect(() => {
    if (!race || race.events.length === seen.current) return;
    const fresh = race.events.slice(seen.current);
    seen.current = race.events.length;
    for (const e of fresh) {
      if (e.kind === 'gift') {
        const b = boosts[e.boost];
        if (e.boost === 'honk') playSound('horn', 0.35);
        else if (e.boost === 'rocket') playSound('boom', 0.8);
        else if (e.boost === 'flame') playSound('fire', 0.8);
        else if (b.tier !== 'free') playSound('whoosh', 0.7);
      } else if (e.kind === 'slick') playSound(e.blocked ? 'block' : 'skid', 0.8);
      else if (e.kind === 'pass') playSound('whoosh', 0.5);
    }
    if (fresh.some((e) => e.kind === 'slick' && e.side === 0 && !e.blocked)) haptics.warning();
    else if (fresh.some((e) => e.kind === 'pass' && e.side === 0)) haptics.success();
    else if (fresh.some((e) => e.kind === 'gift' && e.side === 0 && boosts[e.boost].tier === 'big')) haptics.press();
  }, [race]);

  const done = !!race?.done;
  useEffect(() => {
    if (!done || !latest.current) return;
    playSound('bell');
    if (latest.current.winner === 0) haptics.success();
    else haptics.warning();
  }, [done]);

  if (!race) return <Setup mine={mine} setMine={setMine} onStart={start} />;

  const now = race.now;
  const send = (id: BoostId) => {
    const b = boosts[id];
    if (race.done) return;
    if (b.tier === 'free') {
      if (now < freeReadyAt) return;
      setFreeReadyAt(now + FREE_COOLDOWN);
    } else if (coins < b.coins) {
      haptics.error();
      setNote(`Not enough coins for ${b.gift}. Top up in your wallet.`);
      return;
    } else setCoins((c) => c - b.coins);
    haptics.tap();
    setNote(null);
    setRace((g) => (g ? sendBoost(g, 0, id, 'You') : g));
  };
  const me0 = race.racers[0];
  const shieldReady = now >= me0.shieldReadyAt;

  /* ---------- camera and layout ---------- */
  const W = Math.min(width - 16, 520);
  const H = Math.round(W * 0.9);
  const ppm = W / VIEW_M;
  const cam = (race.racers[0].dist + race.racers[1].dist) / 2;
  const roadTop = H * 0.5;
  const lanes = [
    { y: H * 0.95, scale: 1 },
    { y: H * 0.73, scale: 0.8 },
  ];
  const vw = W * 0.4;
  const recent = (ms: number) => race.events.filter((e) => now - e.at <= ms);
  const posOf = (side: Side) => {
    const r = race.racers[side];
    const x = W / 2 + squeeze(r.dist - cam) * ppm - (vw * lanes[side].scale) / 2;
    const jp = jumpProgress(r, now);
    const lift = jp < 1 ? Math.sin(Math.PI * jp) * H * 0.16 : 0;
    const bob = Math.sin(now / 90 + side) * 1.2;
    return { x, y: lanes[side].y - (vw * lanes[side].scale * 100) / 160 + bob - lift, lift, jp };
  };
  const pos = [posOf(0), posOf(1)];

  // Who is powering each vehicle right now: the latest boost still running, or a tap just sent.
  const tagFor = (side: Side) => {
    const r = race.racers[side];
    const live = r.effects.filter((e) => e.from && e.start <= now && e.until > now).sort((a, b) => b.start - a.start)[0];
    if (live) return { from: live.from!, label: boosts[live.boost].name, paid: true };
    const tap = [...recent(700)].reverse().find((e): e is Extract<RaceEvent, { kind: 'gift' }> => e.kind === 'gift' && e.side === side && boosts[e.boost].tier === 'free');
    return tap?.from ? { from: tap.from, label: boosts[tap.boost].name, paid: false } : null;
  };

  // Close-up: the biggest paid boost in its first moments, or whoever just got slicked.
  let zoom = 1;
  let focus: [number, number] = [W / 2, H / 2];
  const lastPaid = [...recent(CLOSE_UP_MS)].reverse().find((e): e is Extract<RaceEvent, { kind: 'gift' }> => e.kind === 'gift' && boosts[e.boost].tier !== 'free');
  if (lastPaid) {
    const k = Math.sin((Math.PI * (now - lastPaid.at)) / CLOSE_UP_MS);
    zoom = 1 + closeUp[boosts[lastPaid.boost].tier] * k;
    const p = pos[lastPaid.side];
    focus = [p.x + (vw * lanes[lastPaid.side].scale) / 2, p.y + vw * 0.25];
  }
  const slick = [...recent(1200)].reverse().find((e): e is Extract<RaceEvent, { kind: 'slick' }> => e.kind === 'slick' && !e.blocked);
  if (slick) {
    const z = 1 + 0.25 * Math.sin((Math.PI * (now - slick.at)) / 1200);
    if (z > zoom) {
      zoom = z;
      const p = pos[slick.side];
      focus = [p.x + (vw * lanes[slick.side].scale) / 2, p.y + vw * 0.25];
    }
  }
  const pan = (zoom - 1) / 0.36;
  const shiftX = (W / 2 - focus[0]) * (zoom - 1) + (W / 2 - focus[0]) * 0.3 * pan;
  const shiftY = (H / 2 - focus[1]) * (zoom - 1) + (H / 2 - focus[1]) * 0.3 * pan;
  const shake = recent(500).some((e) => e.kind === 'gift' && e.boost === 'rocket') ? Math.sin(now / 16) * 5 : 0;

  const gap = race.racers[0].dist - race.racers[1].dist;
  const left = Math.max(0, race.length - now);
  const banner = [...recent(1700)].reverse().find((e): e is Extract<RaceEvent, { kind: 'gift' }> => e.kind === 'gift' && boosts[e.boost].tier === 'big');
  const feed = race.events
    .map((e, i) => ({ e, i }))
    .filter((x): x is { e: Extract<RaceEvent, { kind: 'gift' }>; i: number } => x.e.kind === 'gift')
    .slice(-3);
  const fans = topFans(race.events.flatMap((e) => (e.kind === 'gift' ? [{ side: e.side, key: boosts[e.boost].key, from: e.from }] : [])));
  const fanText = (side: number) => (fans[side] ? `${fans[side]!.name} (${fans[side]!.coins.toLocaleString()} coins)` : 'nobody yet');

  return (
    <View style={styles.screen}>
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop
          title="Street Race"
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
        <HostCams rival={rival} colors={sideColors} labels={[`Driving the ${vehicleNames[mine].toLowerCase()}`, `Driving the ${vehicleNames[theirs].toLowerCase()}`]} />

        <View style={[styles.stage, { width: W, height: H, transform: [{ translateX: shake }] }]}>
          <View style={[StyleSheet.absoluteFill, { transform: [{ translateX: shiftX }, { translateY: shiftY }, { scale: zoom }] }]}>
            <Scenery W={W} H={H} roadTop={roadTop} cam={cam} ppm={ppm} />
            {/* back lane first so the front vehicle overlaps it */}
            {([1, 0] as Side[]).map((side) => {
              const r = race.racers[side];
              const p = pos[side];
              const scale = lanes[side].scale;
              const boosted = r.effects.filter((e) => e.start <= now && e.until > now);
              const flame = Math.min(1, boosted.reduce((n, e) => n + (e.mult - 1) / 1.8, 0));
              const rocketOn = boosted.some((e) => e.boost === 'rocket');
              const tilt = p.jp < 1 ? (p.jp < 0.5 ? -9 : 6) * Math.sin(Math.PI * p.jp) : 0;
              const shadowW = vw * scale * 0.8 * (1 - Math.min(0.5, p.lift / (H * 0.3)));
              return (
                <View key={side} pointerEvents="none">
                  <View style={[styles.shadow, { left: p.x + (vw * scale - shadowW) / 2, top: lanes[side].y - 6, width: shadowW }]} />
                  {now < r.slowUntil && <View style={[styles.oil, { left: p.x - vw * scale * 0.2, top: lanes[side].y - 8, width: vw * scale * 0.7 }]} />}
                  <View style={{ position: 'absolute', left: p.x, top: p.y }}>
                    <Vehicle
                      kind={rides[side]}
                      width={vw * scale}
                      plate={sideColors[side]}
                      wheel={(r.dist * 40) % 360}
                      flame={flame}
                      flameColor={rocketOn ? '#6FC3FF' : '#FF7A2E'}
                      shield={now < r.shieldUntil}
                      skid={now < r.slowUntil}
                      tilt={tilt}
                      t={now}
                    />
                  </View>
                </View>
              );
            })}
            {([0, 1] as Side[]).map((side) => {
              const tag = tagFor(side);
              if (!tag) return null;
              const p = pos[side];
              const scale = lanes[side].scale;
              return (
                <View key={`tag${side}`} pointerEvents="none" style={[styles.tag, { left: p.x + (vw * scale) / 2 - 75, top: Math.max(52, p.y - 22) }]}>
                  <View style={[styles.tagPill, { backgroundColor: tag.paid ? sideColors[side] : 'rgba(0,0,0,0.55)' }]}>
                    <Txt size={tag.paid ? 12 : 10} weight="bold" color={palette.white} numberOfLines={1}>
                      {tag.from}
                      {tag.paid ? ` · ${tag.label}` : ''}
                    </Txt>
                  </View>
                </View>
              );
            })}
            {Math.abs(gap) > 12 && (
              <View pointerEvents="none" style={[styles.gapTag, { left: pos[gap > 0 ? 0 : 1].x + vw * 0.55, top: pos[gap > 0 ? 0 : 1].y + vw * 0.42 }]}>
                <Txt size={11} weight="bold" color={palette.white}>
                  +{Math.round(Math.abs(gap)).toLocaleString()} m
                </Txt>
              </View>
            )}
          </View>

          <Hud race={race} left={left} />
          {inFinalLap(race) && !race.done && (
            <View style={styles.rush}>
              <Txt size={11} weight="bold" color={palette.white} style={{ letterSpacing: 1 }}>
                FINAL LAP · BOOSTS ×2
              </Txt>
            </View>
          )}
          {banner && (
            <View style={[styles.banner, { backgroundColor: sideColors[banner.side] }]}>
              <Txt weight="display" size={15} color={palette.white}>
                {boosts[banner.boost].name.toUpperCase()}
              </Txt>
              <Txt size={11} color="rgba(255,255,255,0.85)">
                {banner.from} sent {boosts[banner.boost].gift}
              </Txt>
            </View>
          )}
        </View>

        <GiftFeed
          colors={sideColors}
          note={note}
          lines={feed.map(({ e, i }) => ({ id: i, side: e.side, from: e.from ?? '', text: boosts[e.boost].tier === 'free' ? `tapped ${boosts[e.boost].gift}` : `sent ${boosts[e.boost].gift} → ${boosts[e.boost].name}` }))}
        />

        <GiftTray
          title="Boost your ride"
          coins={coins}
          disabled={race.done}
          freeWait={Math.max(0, freeReadyAt - now)}
          free={(['honk', 'rev'] as BoostId[]).map((b) => ({ key: b, gift: boosts[b].gift, effect: boosts[b].name, coins: 0, tier: 'free' }))}
          paid={giftBoosts.filter((b) => boosts[b].tier !== 'free').map((b) => ({ key: b, gift: boosts[b].gift, effect: boosts[b].name, coins: boosts[b].coins, tier: boosts[b].tier }))}
          onSend={(k) => send(k as BoostId)}
          host={{
            label: 'Shield',
            ready: shieldReady,
            wait: me0.shieldReadyAt - now,
            onPress: () => {
              haptics.select();
              setRace((g) => (g ? shield(g, 0) : g));
            },
          }}
        />
      </SafeAreaView>

      <ResultSheet
        open={race.done}
        title={race.winner === 'draw' ? 'Photo finish: a draw!' : race.winner === 0 ? `You won by ${Math.round(gap).toLocaleString()} m!` : `${rival.name} won by ${Math.round(-gap).toLocaleString()} m`}
        note={`Top fans: ${fanText(0)} for you, ${fanText(1)} for ${rival.name}. You spent ${(START_COINS - coins).toLocaleString()} coins.`}
        onAgain={() => {
          setCoins(START_COINS);
          start();
        }}
      />
    </View>
  );
}

/** Sky, skyline, billboards and the road, scrolling at different speeds. */
function Scenery({ W, H, roadTop, cam, ppm }: { W: number; H: number; roadTop: number; cam: number; ppm: number }) {
  const far = -((cam * ppm * 0.08) % 240);
  const mid = -((cam * ppm * 0.35) % 300);
  const dash = -((cam * ppm) % 60);
  const kerb = -((cam * ppm) % 32);
  return (
    <>
      <LinearGradient colors={['#2B1B4A', '#B4486A', '#F29A4A']} style={[StyleSheet.absoluteFill, { bottom: H - roadTop }]} />
      <Svg width={W + 480} height={roadTop} style={{ position: 'absolute', left: far, top: 0 }}>
        {Array.from({ length: Math.ceil((W + 480) / 40) }, (_, i) => {
          const h = 30 + ((i * 37) % 70);
          const w = 26 + ((i * 13) % 18);
          return <Rect key={i} x={i * 40} y={roadTop - h} width={w} height={h} fill="#3A2650" opacity={0.85} />;
        })}
        {Array.from({ length: Math.ceil((W + 480) / 40) * 3 }, (_, i) => (
          <Rect key={`w${i}`} x={(Math.floor(i / 3) * 40) + 6 + (i % 3) * 7} y={roadTop - 20 - ((i * 11) % 40)} width={3} height={4} fill="#FFD9A0" opacity={0.6} />
        ))}
      </Svg>
      <Svg width={W + 600} height={roadTop} style={{ position: 'absolute', left: mid, top: 0 }}>
        {Array.from({ length: Math.ceil((W + 600) / 150) }, (_, i) => (
          <PalmOrBoard key={i} x={i * 150} y={roadTop} board={i % 2 === 0} />
        ))}
      </Svg>
      <View style={[styles.road, { top: roadTop, height: H - roadTop }]} />
      <Svg width={W + 64} height={10} style={{ position: 'absolute', left: kerb, top: roadTop - 4 }}>
        {Array.from({ length: Math.ceil((W + 64) / 16) }, (_, i) => (
          <Rect key={i} x={i * 16} y={0} width={16} height={8} fill={i % 2 ? '#F4F4F4' : '#D7263D'} />
        ))}
      </Svg>
      <Svg width={W + 120} height={6} style={{ position: 'absolute', left: dash, top: (roadTop + H * 0.8) / 2 }}>
        {Array.from({ length: Math.ceil((W + 120) / 60) }, (_, i) => (
          <Rect key={i} x={i * 60} y={0} width={34} height={4} rx={2} fill="#F4F4F4" opacity={0.85} />
        ))}
      </Svg>
    </>
  );
}

function PalmOrBoard({ x, y, board }: { x: number; y: number; board: boolean }) {
  if (board) {
    return (
      <>
        <Rect x={x + 30} y={y - 60} width={4} height={60} fill="#2A2A2A" />
        <Rect x={x + 70} y={y - 60} width={4} height={60} fill="#2A2A2A" />
        <Rect x={x + 14} y={y - 92} width={76} height={36} rx={3} fill="#FFD21F" stroke="#141414" strokeWidth={1.5} />
        <Path d={`M${x + 22} ${y - 82} h14 v14 h-14 z`} fill="#141414" />
        <Rect x={x + 42} y={y - 80} width={40} height={5} rx={2} fill="#141414" />
        <Rect x={x + 42} y={y - 70} width={28} height={4} rx={2} fill="#141414" opacity={0.6} />
      </>
    );
  }
  return (
    <>
      <Path d={`M${x + 50} ${y} Q${x + 46} ${y - 40} ${x + 56} ${y - 74}`} stroke="#4A3020" strokeWidth={5} fill="none" />
      {[-60, -20, 20, 60, 100].map((a) => (
        <Path key={a} d={`M${x + 56} ${y - 74} q${Math.cos((a * Math.PI) / 180) * 18} ${-10 + Math.sin((a * Math.PI) / 180) * 6} ${Math.cos((a * Math.PI) / 180) * 30} ${8}`} stroke="#1F5E3A" strokeWidth={4} fill="none" strokeLinecap="round" />
      ))}
      <Circle cx={x + 56} cy={y - 72} r={3} fill="#5A3A20" />
    </>
  );
}

function Hud({ race, left }: { race: RaceState; left: number }) {
  return (
    <View style={styles.hud} pointerEvents="none">
      {[0, 1].map((side) => {
        const r = race.racers[side];
        const first = race.leader === side;
        return (
          <View key={side} style={[styles.hudSide, side === 1 && { alignItems: 'flex-end' }]}>
            <View style={[styles.row, side === 1 && { flexDirection: 'row-reverse' }]}>
              <View style={[styles.place, { backgroundColor: first ? '#FFFFFF' : 'rgba(0,0,0,0.45)' }]}>
                <Txt size={10} weight="bold" color={first ? '#141414' : palette.white}>
                  {first ? '1st' : '2nd'}
                </Txt>
              </View>
              <Txt size={11} weight="bold" color={palette.white}>
                {side === 0 ? 'You' : rival.name}
              </Txt>
            </View>
            <Txt size={16} weight="display" color={palette.white}>
              {Math.round(r.speed * DISPLAY_KMH)} km/h
            </Txt>
            <Txt size={10} weight="semibold" color="rgba(255,255,255,0.8)">
              Lap {Math.floor(r.dist / LAP_M) + 1} · ×{(1 + r.power / 220).toFixed(1)}
            </Txt>
          </View>
        );
      })}
      <View style={styles.clock}>
        <Txt weight="display" size={18} color={palette.white}>
          {Math.floor(left / 60000)}:{String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}
        </Txt>
      </View>
    </View>
  );
}

function Setup({ mine, setMine, onStart }: { mine: VehicleKind; setMine: (k: VehicleKind) => void; onStart: () => void }) {
  const names = kinds.map((k) => vehicleNames[k]);
  return (
    <View style={styles.screen}>
      <LinearGradient colors={['#2B1B4A', '#0D0D0F']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title="Street Race" subtitle="Host vs host · demo" />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.setup}>
          <View style={{ height: 120, justifyContent: 'flex-end' }}>
            <Vehicle kind={mine} width={220} plate={sideColors[0]} flame={0.5} t={0} />
          </View>
          <Txt size={30} weight="display" color={palette.white}>
            Street Race
          </Txt>
          <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 320 }}>
            Two hosts race through Lagos for two minutes. Viewers’ gifts are boosts; furthest when time runs out wins.
          </Txt>
          <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)" style={{ marginTop: 10 }}>
            Pick your ride
          </Txt>
          <Chips options={names} value={vehicleNames[mine]} onChange={(n) => setMine(kinds[names.indexOf(n)])} />
          <View style={styles.moveList}>
            {giftBoosts.map((b) => (
              <View key={b} style={styles.moveRow}>
                <Txt size={13} weight="bold" color={palette.white} style={{ width: 92 }}>
                  {boosts[b].gift}
                </Txt>
                <Txt size={13} color="rgba(255,255,255,0.8)" style={{ flex: 1 }}>
                  {boosts[b].name}
                </Txt>
                <Txt size={12} weight="bold" color={boosts[b].coins ? palette.white : '#7CE3A6'}>
                  {boosts[b].coins ? `${boosts[b].coins} coin${boosts[b].coins === 1 ? '' : 's'}` : 'Free'}
                </Txt>
              </View>
            ))}
          </View>
          <Txt size={12} color="rgba(255,255,255,0.6)" style={{ textAlign: 'center', maxWidth: 320 }}>
            Every gift also adds speed that fades over time. Crown drops an oil slick on the other side. The final lap counts double. Demo: the other host and both rooms are simulated. Rides are for looks only; they all race the same.
          </Txt>
        </ScrollView>
        <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
          <Button label="Start the race" size="lg" block haptic={false} onPress={onStart} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0D0D0F' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  soundBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.25)' },
  stage: { alignSelf: 'center', borderRadius: 18, overflow: 'hidden', backgroundColor: '#2A2A2E' },
  road: { position: 'absolute', left: 0, right: 0, backgroundColor: '#3A3A40', borderTopWidth: 2, borderTopColor: '#555' },
  shadow: { position: 'absolute', height: 9, borderRadius: 5, backgroundColor: 'rgba(0,0,0,0.45)' },
  oil: { position: 'absolute', height: 10, borderRadius: 6, backgroundColor: 'rgba(10,10,10,0.8)' },
  tag: { position: 'absolute', width: 150, alignItems: 'center' },
  tagPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, maxWidth: 150 },
  gapTag: { position: 'absolute', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.55)' },
  hud: { position: 'absolute', left: 10, right: 10, top: 8, flexDirection: 'row', justifyContent: 'space-between' },
  hudSide: { gap: 1 },
  place: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6 },
  clock: { position: 'absolute', left: 0, right: 0, top: 2, alignItems: 'center' },
  rush: { position: 'absolute', alignSelf: 'center', top: 30, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, backgroundColor: '#D7263D' },
  banner: { position: 'absolute', alignSelf: 'center', top: 58, alignItems: 'center', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 12 },
  setup: { alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 12 },
  moveList: { alignSelf: 'stretch', marginTop: 6, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.06)', paddingHorizontal: 14, paddingVertical: 4 },
  moveRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.1)' },
});
