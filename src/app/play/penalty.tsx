import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { Confetti, GameTop, GoLiveButton, PlayerChip, ResultSheet, useTurnChime } from '@/components/game-ui';
import { Button, Chips, Txt } from '@/components/ui';
import { bots, difficulties, type Difficulty } from '@/data/bots';
import { me } from '@/data/sample';
import { resultFor, useReportResult } from '@/lib/game-results';
import type { PenaltyKick, PenaltyState } from '@/lib/games/penalty';
import { haptics } from '@/lib/haptics';
import { useSecondsLeft, type OnlineTable } from '@/lib/match';
import { playLoop, playSound, preloadSounds } from '@/lib/sound';
import { AlwaysDark } from '@/lib/theme';
import { fonts, palettes } from '@/theme';

/*
 * Penalty shootout against the computer, seen from behind the penalty taker, the way TV
 * shows it. You shoot first: tap where in the goal to aim, then stop the power bar in the
 * green and your taker runs up. Then you keep goal: tap where to dive before the ball's
 * struck. Five kicks each, then sudden death.
 */

const palette = palettes.dark;
const opponent = bots[2];
const stands = require('../../../assets/images/games/penalty-stands.jpg');
const ROUNDS = 5;
const RUN_MS = 760;
const WAIT_MS = 600;
const FLIGHT_MS = 480;
/** How far a diving keeper reaches, in goal widths. */
const REACH = 0.19;
const SWEET: [number, number] = [0.5, 0.85];
/** How the computer plays at each level: how often its keeper reads your shot, how often it misses, how often it goes for the corners. */
const LEVELS: Record<Difficulty, { read: number; miss: number; corners: number }> = {
  Easy: { read: 0.2, miss: 0.22, corners: 0.25 },
  Medium: { read: 0.38, miss: 0.12, corners: 0.5 },
  Hard: { read: 0.55, miss: 0.06, corners: 0.75 },
};
const KITS = {
  you: { shirt: '#F6D446', trim: '#141414', shorts: '#141414', socks: '#F6D446', number: '10', keeper: '#F97316' },
  cpu: { shirt: '#2563EB', trim: '#FFFFFF', shorts: '#FFFFFF', socks: '#2563EB', number: '9', keeper: '#22C55E' },
};

type Kicks = { me: boolean[]; cpu: boolean[] };
/** Online also waits: for the server ('await'), and in goal after the strike for the result ('struck'). */
type Phase = 'aim' | 'power' | 'runup' | 'flight' | 'result' | 'keep' | 'await' | 'struck';
type Point = { u: number; v: number };
type Outcome = 'goal' | 'saved' | 'post' | 'over' | 'wide';
type TakerPose = 'idle' | 'runA' | 'runB' | 'plant' | 'strike' | 'follow' | 'cheer' | 'sad';
type KeeperPose = 'ready' | 'dive' | 'cheer';

/** The winner once one side can't catch up, or null while it's still open. */
function decided({ me: a, cpu: b }: Kicks): 0 | 1 | null {
  const ga = a.filter(Boolean).length;
  const gb = b.filter(Boolean).length;
  if (a.length <= ROUNDS && b.length <= ROUNDS) {
    if (ga + (ROUNDS - a.length) < gb) return 1;
    if (gb + (ROUNDS - b.length) < ga) return 0;
    if (a.length < ROUNDS || b.length < ROUNDS) return null;
  }
  if (a.length === b.length && ga !== gb) return ga > gb ? 0 : 1;
  return null;
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const onTarget = (p: Point) => p.u >= 0 && p.u <= 1 && p.v >= 0 && p.v <= 1;
/** Right on the frame: off the post or the bar. */
const onFrame = (p: Point) => onTarget(p) && (p.u < 0.025 || p.u > 0.975 || p.v < 0.03);

/** Where everything sits for a scene this size. */
function layout(W: number, H: number) {
  const hz = Math.round(H * 0.4); // bottom of the stands
  const boards = 16;
  const GW = W * 0.7;
  const GH = GW * 0.34;
  const gl = hz + boards + (H - hz) * 0.1; // goal line
  const gx = (W - GW) / 2;
  const gy = gl - GH;
  const spot = { x: W / 2, y: H - 92 };
  const BALL = 34;
  const KH = GH * 0.84; // keeper height
  const TH = Math.min(H * 0.42, 220); // taker height
  const photoW = Math.max(W * 1.15, ((hz + 30) * 1023) / 571);
  const photoH = (photoW * 571) / 1023;
  return { hz, boards, GW, GH, gl, gx, gy, spot, BALL, KH, TH, photoW, photoH };
}
type Layout = ReturnType<typeof layout>;

export default function PenaltyScreen() {
  return (
    <AlwaysDark>
      <Shootout />
    </AlwaysDark>
  );
}

/** The shootout against the computer, or online when `online` is given (the server decides each kick). */
export function Shootout({ online }: { online?: OnlineTable<PenaltyState> }) {
  const { width, height } = useWindowDimensions();
  const [level, setLevel] = useState<Difficulty>('Medium');
  const [localKicks, setKicks] = useState<Kicks | null>(null);
  const st = online?.state;
  const serverKicks = st?.kicks;
  const kicks: Kicks | null = useMemo(() => (serverKicks ? { me: serverKicks[0] ?? [], cpu: serverKicks[1] ?? [] } : localKicks), [serverKicks, localKicks]);
  const [phase, setPhase] = useState<Phase>(online ? 'await' : 'aim');
  const watching = !!online?.watching;
  const embedded = online?.embedded;
  const secondsLeft = useSecondsLeft(online?.deadline ?? null);
  const rivalPerson = online?.seats[1]?.person;
  const rival = rivalPerson ? { id: rivalPerson.id, name: rivalPerson.name, initial: rivalPerson.initial, avatar: rivalPerson.avatar ?? undefined } : opponent;
  const mePerson = online?.seats[0]?.person;
  /** Online: the kick being played back, and how many have been. */
  const [replay, setReplay] = useState<PenaltyKick | null>(null);
  const [played, setPlayed] = useState(() => st?.count ?? 0);
  if (st?.last && st.last.n > played) {
    setPlayed(st.last.n);
    setReplay(st.last);
  }
  const [aim, setAim] = useState<Point | null>(null);
  const [banner, setBanner] = useState<{ text: string; good: boolean } | null>(null);
  const [diveAt, setDiveAt] = useState<Point | null>(null);
  const [takerPose, setTakerPose] = useState<TakerPose>('idle');
  const [keeperPose, setKeeperPose] = useState<KeeperPose>('ready');
  const [party, setParty] = useState<number | null>(null); // confetti seed while it falls
  const [slowmo, setSlowmo] = useState(false);

  const [ball] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [ballScale] = useState(() => new Animated.Value(1));
  const [ballSpin] = useState(() => new Animated.Value(0));
  const [ghost] = useState(() => [0, 1, 2].map(() => ({ xy: new Animated.ValueXY({ x: 0, y: 0 }), scale: new Animated.Value(1), show: new Animated.Value(0) })));
  const [shadow] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [keeper] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [keeperTurn] = useState(() => new Animated.Value(0));
  const [sway] = useState(() => new Animated.Value(0));
  const [taker] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [takerScale] = useState(() => new Animated.Value(1));
  const [power] = useState(() => new Animated.Value(0));
  const [keepClock] = useState(() => new Animated.Value(0));
  const [shake] = useState(() => new Animated.Value(0));
  const [net] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(0));
  const [confetti] = useState(() => new Animated.Value(0));
  const [flash] = useState(() => new Animated.Value(0));
  const powerNow = useRef(0);
  const powerLoop = useRef<Animated.CompositeAnimation | null>(null);
  const dive = useRef<Point | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const strides = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopCrowd = useRef<(() => void) | null>(null);

  const winner = st ? (st.winner === undefined ? null : st.winner) : kicks ? decided(kicks) : null;
  const over = winner !== null && (online ? phase === 'await' && !replay : phase !== 'result' && phase !== 'flight' && phase !== 'runup');
  // Online wins are recorded by the server.
  useReportResult('penalty', online ? null : resultFor(winner === 0 || winner === 1 ? winner : undefined));

  // Online: your kick to take, or a kick coming at you.
  if (st && !watching && phase === 'await' && !replay && st.winner === undefined && st.turn === 0) {
    if (st.phase === 'shoot') setPhase('aim');
    else if (st.struck) setPhase('keep');
  }

  const W = embedded ? embedded.width : width;
  const H = embedded ? Math.max(240, embedded.height - 96) : clamp(height - 300, 380, 600);
  const L = layout(W, H);
  const { GW, GH, gx, gy, gl, spot, BALL, KH, TH } = L;
  const aspect = GH / GW;
  const toScreen = (p: Point) => ({ x: gx + p.u * GW, y: gy + p.v * GH });
  /** You're taking the kick (otherwise you're in goal). */
  const myTurn = st ? (replay ? replay.shooter === 0 : st.shooter === 0) : !!kicks && kicks.me.length === kicks.cpu.length;
  useTurnChime(!!st && !watching && st.winner === undefined && st.turn === 0, !!online);
  const kit = myTurn ? KITS.you : KITS.cpu;
  const keeperKit = myTurn ? KITS.cpu.keeper : KITS.you.keeper;

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  useEffect(() => {
    preloadSounds(['pen-whistle', 'pen-kick', 'pen-net', 'pen-save', 'pen-post', 'pen-cheer', 'pen-groan']);
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
      if (strides.current) clearInterval(strides.current);
      stopCrowd.current?.();
    };
  }, []);

  // The crowd hums while a shootout's on.
  useEffect(() => {
    if (!kicks || over || embedded) {
      stopCrowd.current?.();
      stopCrowd.current = null;
      return;
    }
    if (!stopCrowd.current) stopCrowd.current = playLoop('pen-crowd', 0.45);
  }, [kicks, over, embedded]);

  // The keeper shifts his weight while he waits.
  useEffect(() => {
    if (phase !== 'aim' && phase !== 'power' && phase !== 'keep' && phase !== 'await') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sway, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(sway, { toValue: -1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(sway, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [phase, sway]);

  const reset = () => {
    for (const v of [ball, shadow, keeper]) v.setValue({ x: 0, y: 0 });
    for (const v of [ballSpin, keeperTurn, keepClock, net, pop]) v.setValue(0);
    ballScale.setValue(1);
    for (const g of ghost) g.show.setValue(0);
    // The taker waits back from the ball, nearer the camera.
    taker.setValue({ x: -W * 0.2, y: H * 0.1 });
    takerScale.setValue(1.14);
    dive.current = null;
    setDiveAt(null);
    setAim(null);
    setTakerPose('idle');
    setKeeperPose('ready');
    setSlowmo(false);
  };

  const start = () => {
    haptics.press();
    timers.current.forEach(clearTimeout);
    timers.current = [];
    reset();
    setKicks({ me: [], cpu: [] });
    setBanner(null);
    setParty(null);
    setPhase('aim');
    playSound('pen-whistle', 0.8);
  };

  /** The taker's run-up, ending with the strike; `onStrike` fires as boot meets ball. */
  const runUp = (onStrike: () => void) => {
    setPhase('runup');
    let step = 0;
    strides.current = setInterval(() => setTakerPose(step++ % 2 ? 'runB' : 'runA'), 130);
    Animated.parallel([
      Animated.timing(taker, { toValue: { x: 0, y: 0 }, duration: RUN_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(takerScale, { toValue: 1, duration: RUN_MS, useNativeDriver: true }),
    ]).start(() => {
      if (strides.current) clearInterval(strides.current);
      setTakerPose('plant');
      later(() => {
        setTakerPose('strike');
        playSound('pen-kick');
        haptics.press();
        onStrike();
        later(() => setTakerPose('follow'), 170);
      }, 110);
    });
  };

  /** The ball's flight and what follows: the keeper's dive, the net, the crowd. */
  const fly = (to: Point, diveTo: Point | null, outcome: Outcome, mine: boolean) => {
    setPhase('flight');
    const good = mine ? outcome === 'goal' : outcome !== 'goal';
    const close =
      outcome === 'saved' || outcome === 'post' || (outcome === 'goal' && !!diveTo && Math.hypot(to.u - diveTo.u, (to.v - diveTo.v) * aspect) < REACH * 1.6);
    const ms = close ? FLIGHT_MS * 2.1 : FLIGHT_MS;
    setSlowmo(close);
    const end = toScreen(to);
    const dx = end.x - spot.x;
    const dy = end.y - spot.y;

    // The ball, with a fading trail behind it.
    const flight = (xy: Animated.ValueXY, scale: Animated.Value, delay: number) =>
      Animated.parallel([
        Animated.timing(xy.x, { toValue: dx, duration: ms, delay, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(xy.y, { toValue: dy, duration: ms, delay, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 0.48, duration: ms, delay, useNativeDriver: true }),
      ]);
    ghost.forEach((g, i) => {
      g.xy.setValue({ x: 0, y: 0 });
      g.scale.setValue(1);
      g.show.setValue(0.35 - i * 0.1);
      flight(g.xy, g.scale, 28 * (i + 1)).start(() => g.show.setValue(0));
    });
    Animated.timing(ballSpin, { toValue: 1, duration: ms, useNativeDriver: true }).start();
    Animated.timing(shadow, { toValue: { x: dx, y: gl - spot.y - 6 }, duration: ms, useNativeDriver: true }).start();

    // The keeper goes as the ball's struck.
    if (diveTo) {
      const k = toScreen(diveTo);
      const rest = { x: gx + GW / 2, y: gl - KH / 2 };
      const side = (diveTo.u - 0.5) * GW;
      const turn = Math.abs(side) < GW * 0.12 ? 0 : clamp((side / (GW / 2)) * 80, -85, 85);
      const rad = (turn * Math.PI) / 180;
      // Put the hands (the top of the keeper) where he's diving.
      const centre = turn ? { x: k.x - (KH / 2) * Math.sin(rad), y: k.y + (KH / 2) * Math.cos(rad) } : { x: k.x, y: Math.max(rest.y, k.y + KH * 0.35) };
      setKeeperPose(turn ? 'dive' : 'ready');
      Animated.parallel([
        Animated.timing(keeper, {
          toValue: { x: centre.x - rest.x, y: Math.min(centre.y - rest.y, KH * 0.15) },
          duration: ms * 0.9,
          delay: 40,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(keeperTurn, { toValue: turn, duration: ms * 0.9, delay: 40, useNativeDriver: true }),
      ]).start();
    }

    flight(ball, ballScale, 0).start(() => {
      // What happens to the ball next.
      if (outcome === 'goal') {
        playSound('pen-net');
        Animated.parallel([
          Animated.timing(ball, { toValue: { x: dx * 1.04, y: dy + 10 }, duration: 260, useNativeDriver: true }),
          Animated.timing(ballScale, { toValue: 0.4, duration: 260, useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(net, { toValue: 1, duration: 110, useNativeDriver: true }),
            Animated.timing(net, { toValue: 0, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          ]),
        ]).start();
      } else if (outcome === 'saved' || outcome === 'post') {
        playSound(outcome === 'saved' ? 'pen-save' : 'pen-post');
        const away = to.u < 0.5 ? -1 : 1;
        Animated.parallel([
          Animated.timing(ball, { toValue: { x: dx + away * W * 0.28, y: dy + GH * 0.9 }, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(ballScale, { toValue: 0.62, duration: 520, useNativeDriver: true }),
          Animated.sequence([
            ...[1, -1, 1, -1].map((v) => Animated.timing(shake, { toValue: v, duration: 45, useNativeDriver: true })),
            Animated.timing(shake, { toValue: 0, duration: 45, useNativeDriver: true }),
          ]),
        ]).start();
      } else {
        Animated.parallel([
          Animated.timing(ball, { toValue: { x: dx * 1.35, y: dy * 1.25 }, duration: 380, useNativeDriver: true }),
          Animated.timing(ballScale, { toValue: 0.3, duration: 380, useNativeDriver: true }),
        ]).start();
      }

      // Crowd, keeper and taker react.
      playSound(good ? 'pen-cheer' : 'pen-groan', good ? 0.9 : 0.75);
      if (good) haptics.success();
      else haptics.warning();
      if (outcome === 'saved') later(() => setKeeperPose('cheer'), 450);
      setTakerPose(outcome === 'goal' ? 'cheer' : 'sad');
      if (good) {
        flash.setValue(0);
        Animated.timing(flash, { toValue: 1, duration: 1500, useNativeDriver: true }).start();
      }
      if (good && (outcome === 'goal' || outcome === 'saved')) {
        setParty(Date.now());
        confetti.setValue(0);
        Animated.timing(confetti, { toValue: 1, duration: 2200, easing: Easing.linear, useNativeDriver: true }).start(() => setParty(null));
      }
      const text = {
        goal: mine ? 'GOAL!' : `${rival.name} scores`,
        saved: mine ? 'Saved!' : 'WHAT A SAVE!',
        post: 'Off the post!',
        over: 'Over the bar!',
        wide: 'Wide!',
      }[outcome];
      setBanner({ text, good });
      setPhase('result');
      pop.setValue(0);
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }).start();
      later(() => {
        setBanner(null);
        reset();
        playSound('pen-whistle', 0.8);
        if (online) {
          // The server has the score; wait for whatever's next.
          setReplay(null);
          setPhase('await');
          return;
        }
        setKicks((ks) => (ks ? (mine ? { ...ks, me: [...ks.me, outcome === 'goal'] } : { ...ks, cpu: [...ks.cpu, outcome === 'goal'] }) : ks));
        setPhase(mine ? 'keep' : 'aim');
      }, 2300);
    });
  };

  // The power bar swings while you choose when to strike.
  useEffect(() => {
    if (phase !== 'power') return;
    const id = power.addListener(({ value }) => (powerNow.current = value));
    power.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(power, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
        Animated.timing(power, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      ]),
    );
    powerLoop.current = loop;
    loop.start();
    return () => {
      loop.stop();
      power.removeListener(id);
    };
  }, [phase, power]);

  const shoot = () => {
    if (phase !== 'power' || !aim) return;
    powerLoop.current?.stop();
    haptics.press();
    const p = powerNow.current;
    if (online) {
      // The server works out where it goes; it plays back once the keeper has dived.
      setPhase('await');
      online.send({ type: 'kick', u: aim.u, v: aim.v, p }).catch(() => {
        haptics.error();
        setPhase('aim');
      });
      return;
    }
    const off = p < SWEET[0] ? SWEET[0] - p : p > SWEET[1] ? p - SWEET[1] : 0;
    const angle = Math.random() * Math.PI * 2;
    const to = { u: aim.u + Math.cos(angle) * off * 0.7, v: aim.v + Math.sin(angle) * off * 0.7 - (p > SWEET[1] ? (p - SWEET[1]) * 3 : 0) };
    const weak = p < 0.3;
    const { read } = LEVELS[level];
    // The computer keeper either reads the shot or guesses a zone.
    const guess =
      Math.random() < read
        ? { u: clamp(aim.u + (Math.random() - 0.5) * 0.15, 0.1, 0.9), v: clamp(aim.v, 0.25, 0.8) }
        : { u: [0.18, 0.5, 0.82][Math.floor(Math.random() * 3)], v: Math.random() < 0.5 ? 0.35 : 0.72 };
    const saved = onTarget(to) && !onFrame(to) && Math.hypot(to.u - guess.u, (to.v - guess.v) * aspect) < (weak ? REACH * 1.6 : REACH);
    const outcome: Outcome = onFrame(to) ? 'post' : !onTarget(to) ? (to.v < 0 ? 'over' : 'wide') : saved ? 'saved' : 'goal';
    runUp(() => fly(to, guess, outcome, true));
  };

  // Online, a kick that's been decided plays back: the run-up and flight, or (in goal, where
  // you've watched the run-up already) just the flight.
  useEffect(() => {
    if (!replay) return;
    const t = setTimeout(() => {
      const keeperDive = replay.dive ?? { u: 0.5, v: 0.6 };
      if (phase === 'struck') fly(replay.to, keeperDive, replay.outcome, replay.shooter === 0);
      else {
        reset();
        runUp(() => fly(replay.to, keeperDive, replay.outcome, replay.shooter === 0));
      }
    }, 0);
    return () => clearTimeout(t);
    // Plays once per kick; runUp and fly read the latest layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replay]);

  // Online in goal: the taker runs up after the whistle; dive before he strikes, then the server says what happened.
  useEffect(() => {
    if (!online || phase !== 'keep') return;
    playSound('pen-whistle', 0.8);
    keepClock.setValue(0);
    const clock = Animated.timing(keepClock, { toValue: 1, duration: WAIT_MS + RUN_MS + 110, easing: Easing.linear, useNativeDriver: false });
    clock.start();
    const t = setTimeout(() => {
      runUp(() => {
        setPhase('struck');
        const d = dive.current;
        online.send(d ? { type: 'dive', u: d.u, v: d.v } : { type: 'dive' }).catch(() => haptics.error());
      });
    }, WAIT_MS);
    return () => {
      clearTimeout(t);
      clock.stop();
    };
    // Set up once per kick at you.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, online ? 1 : 0]);

  // Your turn in goal: the taker runs up after the whistle; dive before he strikes.
  useEffect(() => {
    if (online || phase !== 'keep' || winner !== null) return;
    keepClock.setValue(0);
    const clock = Animated.timing(keepClock, { toValue: 1, duration: WAIT_MS + RUN_MS + 110, easing: Easing.linear, useNativeDriver: false });
    clock.start();
    const t = setTimeout(() => {
      runUp(() => {
        const { miss, corners } = LEVELS[level];
        const corner = Math.random() < corners;
        let to: Point = corner
          ? { u: Math.random() < 0.5 ? 0.05 + Math.random() * 0.15 : 0.8 + Math.random() * 0.15, v: 0.1 + Math.random() * 0.78 }
          : { u: 0.25 + Math.random() * 0.5, v: 0.3 + Math.random() * 0.6 };
        if (Math.random() < miss) to = Math.random() < 0.5 ? { u: to.u, v: -0.3 } : { u: to.u < 0.5 ? -0.14 : 1.14, v: to.v };
        const d = dive.current;
        const saved = onTarget(to) && !onFrame(to) && !!d && Math.hypot(to.u - d.u, (to.v - d.v) * aspect) < REACH;
        // Standing still in the middle saves a shot down the middle.
        const middle = !d && onTarget(to) && Math.abs(to.u - 0.5) < 0.12 && to.v > 0.25;
        const outcome: Outcome = onFrame(to) ? 'post' : !onTarget(to) ? (to.v < 0 ? 'over' : 'wide') : saved || middle ? 'saved' : 'goal';
        fly(to, d ?? { u: 0.5, v: 0.6 }, outcome, false);
      });
    }, WAIT_MS);
    return () => {
      clearTimeout(t);
      clock.stop();
    };
    // runUp and fly read the latest layout; the kick is set up once per keep phase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, winner]);

  const tapGoal = (e: GestureResponderEvent) => {
    // The web gives offsetX/Y where native gives locationX/Y.
    const ne = e.nativeEvent as typeof e.nativeEvent & { offsetX?: number; offsetY?: number };
    const u = clamp((ne.locationX ?? ne.offsetX ?? GW / 2) / GW, 0, 1);
    const v = clamp((ne.locationY ?? ne.offsetY ?? GH / 2) / GH, 0, 1);
    if ((phase === 'aim' || phase === 'power') && myTurn && winner === null) {
      haptics.select();
      setAim({ u: clamp(u, 0.02, 0.98), v: clamp(v, 0.04, 0.96) });
      setPhase('power');
    } else if ((phase === 'keep' || phase === 'runup') && !myTurn && !dive.current) {
      haptics.press();
      dive.current = { u, v };
      setDiveAt({ u, v });
    }
  };

  if (!kicks) {
    return (
      <View style={styles.screen}>
        <SafeAreaView style={{ flex: 1 }}>
          <GameTop title="Penalty Shootout" subtitle="You vs the computer" right={<GoLiveButton game="penalty" computers={1} />} />
          <View style={styles.setup}>
            <View style={styles.preview}>
              <Image source={stands} style={StyleSheet.absoluteFill} resizeMode="cover" />
              <Svg width={220} height={120} viewBox="0 0 220 120" style={StyleSheet.absoluteFill}>
                <Rect x={0} y={78} width={220} height={42} fill="#2F7A3B" />
                <Rect x={40} y={34} width={140} height={46} fill="rgba(255,255,255,0.08)" />
                <Path d="M40 80 V34 H180 V80" stroke="#fff" strokeWidth={4} fill="none" />
                <Circle cx={110} cy={104} r={7} fill="#fff" />
              </Svg>
            </View>
            <Txt size={30} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
              Penalty Shootout
            </Txt>
            <Txt color="rgba(255,255,255,0.75)" style={{ textAlign: 'center', maxWidth: 310 }}>
              Five kicks each, then sudden death. Shoot: tap where to aim and stop the power bar in the green. Keep: tap where to dive before the ball&apos;s struck.
            </Txt>
            <Txt size={13} weight="semibold" color="rgba(255,255,255,0.75)" style={{ marginTop: 18 }}>
              Level
            </Txt>
            <Chips options={difficulties} value={level} onChange={setLevel} />
          </View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Button label="Start shootout" size="lg" block haptic={false} onPress={start} />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const goals = (k: boolean[]) => k.filter(Boolean).length;
  const suddenDeath = kicks.me.length >= ROUNDS && kicks.cpu.length >= ROUNDS;
  const clock = online && secondsLeft !== null && winner === null && secondsLeft <= 20 && (phase === 'aim' || phase === 'power') ? ` · ${secondsLeft}s` : '';
  const hint =
    phase === 'aim'
      ? `Your kick · tap the goal to aim${clock}`
      : phase === 'power'
        ? `Stop the bar in the green${clock}`
        : (phase === 'keep' || phase === 'runup') && !myTurn
          ? diveAt
            ? 'Set…'
            : `You're in goal · tap where to dive`
          : phase === 'await' && st && !replay && winner === null
            ? watching
              ? `${(st.shooter === 0 ? mePerson?.name : rival.name) ?? ''} ${st.phase === 'shoot' ? 'is lining up the kick…' : 'has struck it…'}`
              : st.shooter === 0
                ? `${rival.name} is in goal…`
                : `${rival.name} is lining up the kick…`
            : ' ';
  const aimAt = aim && toScreen(aim);
  const diveMark = diveAt && toScreen(diveAt);
  const turn = keeperTurn.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] });
  const spin = ballSpin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(aim?.u ?? 0.5) < 0.5 ? -540 : 540}deg`] });
  const shakeX = shake.interpolate({ inputRange: [-1, 1], outputRange: [-6, 6] });
  const takerLeft = spot.x - TH * 0.47;

  const body = (
    <>
        <View style={styles.board}>
          <ScoreRow you={!watching} person={mePerson ? { id: mePerson.id, name: mePerson.name, initial: mePerson.initial, avatar: mePerson.avatar ?? undefined } : me} cpu={online ? !!online.seats[0]?.bot : false} kicks={kicks.me} goals={goals(kicks.me)} active={myTurn && !over} />
          <ScoreRow person={rival} cpu={online ? !!online.seats[1]?.bot : true} kicks={kicks.cpu} goals={goals(kicks.cpu)} active={!myTurn && !over} />
        </View>

        <Animated.View style={[styles.scene, { height: H, transform: [{ translateX: shakeX }] }]}>
          <Image source={stands} resizeMode="cover" style={{ position: 'absolute', width: L.photoW, height: L.photoH, left: (W - L.photoW) / 2, top: L.hz - L.photoH }} />
          <CameraFlashes width={W} height={L.hz} progress={flash} />
          <Pitch W={W} H={H} L={L} />

          {/* The net lights up and bulges when the ball hits it. */}
          <Animated.View
            pointerEvents="none"
            style={{ position: 'absolute', left: gx, top: gy, width: GW, height: GH, opacity: net, transform: [{ scale: net.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }] }}>
            <View style={styles.netGlow} />
          </Animated.View>

          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: gx + GW / 2 - (KH * 0.5) / 2,
              top: gl - KH,
              width: KH * 0.5,
              height: KH,
              transform: [{ translateX: Animated.add(keeper.x, Animated.multiply(sway, KH * 0.08)) }, { translateY: keeper.y }, { rotate: turn }],
            }}>
            <Keeper height={KH} pose={keeperPose} shirt={keeperKit} />
          </Animated.View>

          <GoalFrame W={W} H={H} L={L} />
          <Pressable accessibilityLabel={myTurn ? 'Aim' : 'Dive'} onPress={tapGoal} style={{ position: 'absolute', left: gx, top: gy, width: GW, height: GH }} />

          {aimAt && phase === 'power' && <Reticle x={aimAt.x} y={aimAt.y} />}
          {diveMark && <View pointerEvents="none" style={[styles.dive, { left: diveMark.x - 9, top: diveMark.y - 9 }]} />}

          {/* Ball shadow, trail and ball. */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.shadow,
              { left: spot.x - BALL * 0.6, top: spot.y + BALL * 0.38, width: BALL * 1.2, height: BALL * 0.36, transform: [{ translateX: shadow.x }, { translateY: shadow.y }, { scale: ballScale }] },
            ]}
          />
          {ghost.map((g, i) => (
            <Animated.View
              key={i}
              pointerEvents="none"
              style={{ position: 'absolute', left: spot.x - BALL / 2, top: spot.y - BALL / 2, opacity: g.show, transform: [{ translateX: g.xy.x }, { translateY: g.xy.y }, { scale: g.scale }] }}>
              <View style={{ width: BALL, height: BALL, borderRadius: BALL / 2, backgroundColor: '#fff' }} />
            </Animated.View>
          ))}
          <Animated.View
            pointerEvents="none"
            style={{ position: 'absolute', left: spot.x - BALL / 2, top: spot.y - BALL / 2, transform: [{ translateX: ball.x }, { translateY: ball.y }, { scale: ballScale }, { rotate: spin }] }}>
            <Ball size={BALL} />
          </Animated.View>

          {/* The penalty taker, from behind. */}
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: takerLeft,
              top: spot.y + BALL * 0.5 - TH * 0.98,
              width: TH * 0.5,
              height: TH,
              transformOrigin: '50% 100%',
              transform: [{ translateX: taker.x }, { translateY: taker.y }, { scale: takerScale }],
            }}>
            <Taker height={TH} pose={takerPose} kit={kit} />
          </Animated.View>

          {phase === 'power' && (
            <View pointerEvents="none" style={[styles.meter, { top: gl + 18, height: H - gl - 40 }]}>
              <View style={[styles.sweet, { bottom: `${SWEET[0] * 100}%`, height: `${(SWEET[1] - SWEET[0]) * 100}%` }]} />
              <Animated.View style={[styles.needle, { bottom: power.interpolate({ inputRange: [0, 1], outputRange: ['0%', '97%'] }) }]} />
            </View>
          )}
          {(phase === 'keep' || phase === 'runup') && !myTurn && !diveAt && (
            <View pointerEvents="none" style={[styles.clock, { top: gl + 12, left: gx + GW * 0.2, width: GW * 0.6 }]}>
              <Animated.View style={[styles.clockFill, { width: keepClock.interpolate({ inputRange: [0, 1], outputRange: ['100%', '0%'] }) }]} />
            </View>
          )}
          {slowmo && phase === 'flight' && (
            <View pointerEvents="none" style={styles.slowmo}>
              <Txt size={11} weight="bold" color="#fff">
                SLOW-MO
              </Txt>
            </View>
          )}
          {party !== null && <Confetti width={W} height={H} progress={confetti} seed={party} />}
          {banner && (
            <View pointerEvents="none" style={styles.bannerWrap}>
              <Animated.View
                style={[
                  styles.banner,
                  { backgroundColor: banner.good ? '#F6D446' : 'rgba(0,0,0,0.78)', opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] },
                ]}>
                <Txt size={30} weight="display" color={banner.good ? '#141414' : '#fff'}>
                  {banner.text}
                </Txt>
              </Animated.View>
            </View>
          )}
        </Animated.View>

        <View style={styles.bottom}>
          <Txt size={16} weight="display" color={palette.white} style={{ textAlign: 'center' }}>
            {hint}
          </Txt>
          {phase === 'power' && <Button label="Shoot" size="lg" block haptic={false} onPress={shoot} />}
        </View>
    </>
  );

  if (embedded) return <View style={{ width: embedded.width }}>{body}</View>;

  return (
    <View style={styles.screen}>
      <SafeAreaView style={{ flex: 1 }}>
        <GameTop title="Penalty Shootout" subtitle={suddenDeath ? 'Sudden death' : online ? 'Online match' : `You vs the computer · ${level}`} onClose={online?.onLeave} />
        {body}
      </SafeAreaView>

      <ResultSheet
        open={over}
        title={watching ? `${(winner === 0 ? mePerson?.name : rival.name) ?? ''} won the shootout` : winner === 0 ? 'You won the shootout!' : `${rival.name} won the shootout`}
        coins={winner === 0 && !online ? 20 : undefined}
        note={`${goals(kicks.me)} – ${goals(kicks.cpu)}${suddenDeath ? ' after sudden death' : ''}.${winner === 0 && !watching ? (online ? ' Your win counts in Rankings.' : ' Practice games are just for fun. Real matches count in Rankings.') : ''}`}
        onAgain={online ? online.rematch : () => setKicks(null)}
        againLabel={online ? 'Rematch' : 'New shootout'}
        outcome={watching ? undefined : winner === 0 ? 'win' : 'lose'}
      />
    </View>
  );
}

function ScoreRow({ you, person, cpu, kicks, goals, active }: { you?: boolean; person: typeof me; cpu: boolean; kicks: boolean[]; goals: number; active: boolean }) {
  const shown = Math.max(ROUNDS, kicks.length);
  return (
    <View style={styles.scoreRow}>
      <View style={{ width: 150 }}>
        <PlayerChip person={person} you={you} cpu={cpu} active={active} />
      </View>
      <View style={styles.dots}>
        {Array.from({ length: shown }, (_, i) => {
          const k = kicks[i];
          return (
            <View key={i} style={[styles.dot, k === true && styles.dotGoal, k === false && styles.dotMiss]}>
              {k !== undefined && (
                <Txt size={10} weight="bold" color="#fff">
                  {k ? '✓' : '✕'}
                </Txt>
              )}
            </View>
          );
        })}
      </View>
      <Txt size={22} weight="display" color={palette.white}>
        {goals}
      </Txt>
    </View>
  );
}

/** LED boards, the grass under floodlights, the box lines and the spot. */
function Pitch({ W, H, L }: { W: number; H: number; L: Layout }) {
  const { hz, boards, gl, gx, GW, spot } = L;
  const top = hz + boards;
  const bands = 9;
  const yAt = (i: number) => top + (H - top) * Math.pow(i / bands, 1.45);
  // Box lines in perspective: wider the nearer they are.
  const widen = (y: number) => 1 + ((y - gl) / (H - gl)) * 0.9;
  const six = gl + (H - gl) * 0.16;
  const box = gl + (H - gl) * 0.9;
  const sixHalf = GW * 0.82;
  const boxHalf = GW * 1.55;
  const panel = W / 3;
  return (
    <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1F5A2A" />
          <Stop offset="1" stopColor="#3A8A3F" />
        </LinearGradient>
        <RadialGradient id="sheen" cx="50%" cy="35%" r="70%">
          <Stop offset="0" stopColor="#ffffff" stopOpacity={0.16} />
          <Stop offset="1" stopColor="#ffffff" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="led" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#101826" />
          <Stop offset="1" stopColor="#05080D" />
        </LinearGradient>
        <LinearGradient id="dusk" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#000" stopOpacity={0.55} />
          <Stop offset="0.35" stopColor="#000" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect y={0} width={W} height={hz} fill="url(#dusk)" />
      {/* LED boards along the front of the stand. */}
      <Rect y={hz} width={W} height={boards} fill="url(#led)" />
      {[0, 1, 2].map((i) => (
        <SvgText key={i} x={panel * i + panel / 2} y={hz + boards * 0.74} fontSize={boards * 0.62} fontFamily={fonts.displayHeavy} fill={i === 1 ? '#FFFFFF' : '#F6D446'} textAnchor="middle" opacity={0.92}>
          {i === 1 ? 'PENALTY SHOOTOUT' : 'YapLive'}
        </SvgText>
      ))}
      <Rect y={hz + boards - 1} width={W} height={1} fill="rgba(246,212,70,0.5)" />
      <Rect y={top} width={W} height={H - top} fill="url(#grass)" />
      {Array.from({ length: bands }, (_, i) => (i % 2 ? <Rect key={i} y={yAt(i)} width={W} height={yAt(i + 1) - yAt(i)} fill="rgba(255,255,255,0.045)" /> : null))}
      <Rect y={top} width={W} height={H - top} fill="url(#sheen)" />
      <G stroke="rgba(255,255,255,0.82)" strokeWidth={2} fill="none">
        <Line x1={0} y1={gl} x2={W} y2={gl} />
        <Path d={`M${W / 2 - sixHalf * 0.62} ${gl} L${W / 2 - sixHalf * widen(six) * 0.62} ${six} L${W / 2 + sixHalf * widen(six) * 0.62} ${six} L${W / 2 + sixHalf * 0.62} ${gl}`} />
        <Path d={`M${W / 2 - boxHalf * 0.62} ${gl} L${W / 2 - boxHalf * widen(box) * 0.62} ${box} L${W / 2 + boxHalf * widen(box) * 0.62} ${box} L${W / 2 + boxHalf * 0.62} ${gl}`} />
      </G>
      {/* Shadow of the goal on the grass. */}
      <Path d={`M${gx} ${gl} L${gx + GW} ${gl} L${gx + GW + 14} ${gl + 9} L${gx + 10} ${gl + 9} Z`} fill="rgba(0,0,0,0.25)" />
      <Ellipse cx={spot.x} cy={spot.y + 16} rx={5} ry={2.4} fill="rgba(255,255,255,0.9)" />
    </Svg>
  );
}

/** Posts, bar and net, drawn over the keeper so he stands inside the goal. */
function GoalFrame({ W, H, L }: { W: number; H: number; L: Layout }) {
  const { gx, gy, GW, GH, gl } = L;
  const post = Math.max(5, GW * 0.022);
  // The back of the net is further away: smaller and a touch higher.
  const back = { l: gx + GW * 0.07, r: gx + GW * 0.93, t: gy + GH * 0.1, b: gl - GH * 0.16 };
  const mesh = 11;
  const cols = Math.ceil((back.r - back.l) / mesh);
  const rows = Math.ceil((back.b - back.t) / mesh);
  return (
    <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="postV" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#C9CED6" />
          <Stop offset="0.45" stopColor="#FFFFFF" />
          <Stop offset="1" stopColor="#9AA1AB" />
        </LinearGradient>
        <LinearGradient id="postH" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="1" stopColor="#A7AEB8" />
        </LinearGradient>
      </Defs>
      {/* Back, sides and roof of the net. */}
      <Polygon points={`${back.l},${back.t} ${back.r},${back.t} ${back.r},${back.b} ${back.l},${back.b}`} fill="rgba(255,255,255,0.05)" />
      <G stroke="rgba(255,255,255,0.3)" strokeWidth={0.8}>
        {Array.from({ length: cols + 1 }, (_, i) => (
          <Line key={`c${i}`} x1={back.l + i * mesh} y1={back.t} x2={back.l + i * mesh} y2={back.b} />
        ))}
        {Array.from({ length: rows + 1 }, (_, i) => (
          <Line key={`r${i}`} x1={back.l} y1={back.t + i * mesh} x2={back.r} y2={back.t + i * mesh} />
        ))}
        {/* Side and roof netting, running from the frame back. */}
        {Array.from({ length: 8 }, (_, i) => {
          const t = i / 7;
          return (
            <G key={`s${i}`}>
              <Line x1={gx} y1={gy + t * GH} x2={back.l} y2={back.t + t * (back.b - back.t)} />
              <Line x1={gx + GW} y1={gy + t * GH} x2={back.r} y2={back.t + t * (back.b - back.t)} />
            </G>
          );
        })}
        {Array.from({ length: 16 }, (_, i) => {
          const t = i / 15;
          return <Line key={`t${i}`} x1={gx + t * GW} y1={gy} x2={back.l + t * (back.r - back.l)} y2={back.t} />;
        })}
        <Line x1={back.l} y1={back.b} x2={gx} y2={gl} />
        <Line x1={back.r} y1={back.b} x2={gx + GW} y2={gl} />
      </G>
      {/* The frame: round white posts, lit from one side. */}
      <Rect x={gx - post} y={gy - post} width={post} height={GH + post} fill="url(#postV)" />
      <Rect x={gx + GW} y={gy - post} width={post} height={GH + post} fill="url(#postV)" />
      <Rect x={gx - post} y={gy - post} width={GW + post * 2} height={post} fill="url(#postH)" />
    </Svg>
  );
}

/** The aim marker. */
function Reticle({ x, y }: { x: number; y: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x - 18, top: y - 18 }}>
      <Svg width={36} height={36}>
        <Circle cx={18} cy={18} r={13} stroke="#F6D446" strokeWidth={2.5} fill="rgba(246,212,70,0.15)" />
        <Line x1={18} y1={1} x2={18} y2={9} stroke="#F6D446" strokeWidth={2.5} />
        <Line x1={18} y1={27} x2={18} y2={35} stroke="#F6D446" strokeWidth={2.5} />
        <Line x1={1} y1={18} x2={9} y2={18} stroke="#F6D446" strokeWidth={2.5} />
        <Line x1={27} y1={18} x2={35} y2={18} stroke="#F6D446" strokeWidth={2.5} />
      </Svg>
    </View>
  );
}

/** A match ball: white panels with dark pentagons, lit from above. */
function Ball({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Defs>
        <RadialGradient id="ballShade" cx="38%" cy="32%" r="70%">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="0.65" stopColor="#E9ECEF" />
          <Stop offset="1" stopColor="#9EA5AE" />
        </RadialGradient>
      </Defs>
      <Circle cx={20} cy={20} r={19} fill="url(#ballShade)" />
      <Polygon points="20,13 26.5,17.7 24,25.3 16,25.3 13.5,17.7" fill="#1E2328" />
      <Polygon points="20,1.5 24,4 22.5,7.5 17.5,7.5 16,4" fill="#1E2328" opacity={0.9} />
      <Polygon points="36.5,13 38.6,18.5 35,20 33,16 34,13" fill="#1E2328" opacity={0.85} />
      <Polygon points="3.5,13 6,13 7,16 5,20 1.4,18.5" fill="#1E2328" opacity={0.85} />
      <Polygon points="29,33 32.5,31 33.5,34.5 30,37.5 27.5,36" fill="#1E2328" opacity={0.75} />
      <Polygon points="11,33 12.5,36 10,37.5 6.5,34.5 7.5,31" fill="#1E2328" opacity={0.75} />
      <Path d="M20 13 V7.5 M26.5 17.7 L33 16 M24 25.3 L29 33 M16 25.3 L11 33 M13.5 17.7 L7 16" stroke="#8E959E" strokeWidth={0.9} />
      <Circle cx={20} cy={20} r={19} fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth={0.8} />
    </Svg>
  );
}

const SKIN = '#5B3A24';
const SKIN_LIGHT = '#7A5034';

type Limbs = { le: number[]; lh: number[]; re: number[]; rh: number[]; lk: number[]; lf: number[]; rk: number[]; rf: number[] };
const TAKER: Record<TakerPose, Limbs> = {
  idle: { le: [28, 70], lh: [27, 94], re: [72, 70], rh: [73, 94], lk: [43, 156], lf: [42, 193], rk: [57, 156], rf: [58, 193] },
  runA: { le: [26, 66], lh: [36, 82], re: [76, 72], rh: [80, 96], lk: [42, 154], lf: [40, 193], rk: [61, 150], rf: [66, 172] },
  runB: { le: [24, 72], lh: [20, 96], re: [74, 66], rh: [64, 82], lk: [39, 150], lf: [34, 172], rk: [58, 154], rf: [60, 193] },
  plant: { le: [20, 56], lh: [8, 66], re: [80, 62], rh: [92, 80], lk: [44, 154], lf: [46, 193], rk: [66, 146], rf: [74, 160] },
  strike: { le: [18, 58], lh: [6, 72], re: [82, 60], rh: [93, 74], lk: [44, 154], lf: [46, 193], rk: [70, 154], rf: [88, 182] },
  follow: { le: [20, 56], lh: [8, 64], re: [80, 56], rh: [92, 66], lk: [44, 154], lf: [46, 193], rk: [66, 140], rf: [76, 152] },
  cheer: { le: [26, 26], lh: [22, 6], re: [74, 26], rh: [78, 6], lk: [43, 156], lf: [42, 193], rk: [57, 156], rf: [58, 193] },
  sad: { le: [20, 36], lh: [40, 18], re: [80, 36], rh: [60, 18], lk: [43, 156], lf: [42, 193], rk: [57, 156], rf: [58, 193] },
};

/** The penalty taker, seen from behind: shirt with a number, shorts, socks and boots. */
function Taker({ height, pose, kit }: { height: number; pose: TakerPose; kit: (typeof KITS)['you'] }) {
  const p = TAKER[pose];
  const arm = (s: number[], e: number[], h: number[]) => (
    <>
      <Line x1={s[0]} y1={s[1]} x2={e[0]} y2={e[1]} stroke={kit.shirt} strokeWidth={10} strokeLinecap="round" />
      <Line x1={e[0]} y1={e[1]} x2={h[0]} y2={h[1]} stroke={SKIN} strokeWidth={7.5} strokeLinecap="round" />
      <Circle cx={h[0]} cy={h[1]} r={4.2} fill={SKIN} />
    </>
  );
  const leg = (hip: number[], k: number[], f: number[]) => {
    const sock = [k[0] + (f[0] - k[0]) * 0.2, k[1] + (f[1] - k[1]) * 0.2];
    return (
      <>
        <Line x1={hip[0]} y1={hip[1]} x2={k[0]} y2={k[1]} stroke={SKIN} strokeWidth={11} strokeLinecap="round" />
        <Line x1={k[0]} y1={k[1]} x2={sock[0]} y2={sock[1]} stroke={SKIN} strokeWidth={9} strokeLinecap="round" />
        <Line x1={sock[0]} y1={sock[1]} x2={f[0]} y2={f[1]} stroke={kit.socks} strokeWidth={9.5} strokeLinecap="round" />
        <Ellipse cx={f[0]} cy={f[1] + 1} rx={6.5} ry={4.5} fill="#111" />
      </>
    );
  };
  return (
    <Svg width={height * 0.5} height={height} viewBox="0 0 100 200">
      <Ellipse cx={50} cy={196} rx={26} ry={4} fill="rgba(0,0,0,0.35)" />
      {leg([43, 116], p.lk, p.lf)}
      {leg([57, 116], p.rk, p.rf)}
      <Path d="M34 92 H66 L69 121 H53 L50 114 L47 121 H31 Z" fill={kit.shorts} />
      {arm([33, 46], p.le, p.lh)}
      {arm([67, 46], p.re, p.rh)}
      <Path d="M30 46 C30 38 38 35 50 35 C62 35 70 38 70 46 L66 96 H34 Z" fill={kit.shirt} />
      <Path d="M30 46 C30 38 38 35 50 35 C62 35 70 38 70 46" stroke={kit.trim} strokeWidth={2} fill="none" />
      <Path d="M56 38 C64 42 66 70 63 95 H66 L70 46 C70 40 64 37 56 38 Z" fill="rgba(0,0,0,0.14)" />
      <SvgText x={50} y={80} fontSize={28} fontFamily={fonts.displayHeavy} fill={kit.trim} textAnchor="middle">
        {kit.number}
      </SvgText>
      <Rect x={45} y={28} width={10} height={9} rx={3} fill={SKIN} />
      <Circle cx={50} cy={20} r={11.5} fill={SKIN} />
      <Path d="M38.5 19 C38.5 9 44 7 50 7 C56 7 61.5 9 61.5 19 C58 15 42 15 38.5 19 Z" fill="#141010" />
      <Path d="M38.5 19 C39 26 42 30 50 31 C58 30 61 26 61.5 19 C58 23 42 23 38.5 19 Z" fill="#1A1410" opacity={0.9} />
      <Circle cx={38.3} cy={21} r={2.6} fill={SKIN_LIGHT} />
      <Circle cx={61.7} cy={21} r={2.6} fill={SKIN_LIGHT} />
    </Svg>
  );
}

const KEEPER: Record<KeeperPose, Limbs> = {
  ready: { le: [20, 64], lh: [11, 86], re: [80, 64], rh: [89, 86], lk: [35, 152], lf: [32, 194], rk: [65, 152], rf: [68, 194] },
  dive: { le: [36, 22], lh: [42, 3], re: [64, 22], rh: [58, 3], lk: [45, 156], lf: [44, 195], rk: [55, 156], rf: [56, 195] },
  cheer: { le: [20, 26], lh: [12, 6], re: [80, 26], rh: [88, 6], lk: [40, 156], lf: [38, 194], rk: [60, 156], rf: [62, 194] },
};

/** The keeper, facing us: long sleeves, big gloves. */
function Keeper({ height, pose, shirt }: { height: number; pose: KeeperPose; shirt: string }) {
  const p = KEEPER[pose];
  const arm = (s: number[], e: number[], h: number[]) => (
    <>
      <Line x1={s[0]} y1={s[1]} x2={e[0]} y2={e[1]} stroke={shirt} strokeWidth={10} strokeLinecap="round" />
      <Line x1={e[0]} y1={e[1]} x2={h[0]} y2={h[1]} stroke={shirt} strokeWidth={8.5} strokeLinecap="round" />
      <Circle cx={h[0]} cy={h[1]} r={7} fill="#F2F7E1" stroke="#1E2328" strokeWidth={1.2} />
      <Circle cx={h[0]} cy={h[1]} r={3.4} fill="#C7F23A" />
    </>
  );
  const leg = (hip: number[], k: number[], f: number[]) => (
    <>
      <Line x1={hip[0]} y1={hip[1]} x2={k[0]} y2={k[1]} stroke={SKIN} strokeWidth={11} strokeLinecap="round" />
      <Line x1={k[0]} y1={k[1]} x2={f[0]} y2={f[1]} stroke="#1E1E1E" strokeWidth={10} strokeLinecap="round" />
      <Ellipse cx={f[0]} cy={f[1]} rx={6.5} ry={4} fill="#0D0D0D" />
    </>
  );
  return (
    <Svg width={height * 0.5} height={height} viewBox="0 0 100 200">
      {leg([43, 116], p.lk, p.lf)}
      {leg([57, 116], p.rk, p.rf)}
      <Path d="M33 92 H67 L70 122 H52 L50 115 L48 122 H30 Z" fill="#1E1E1E" />
      {arm([33, 46], p.le, p.lh)}
      {arm([67, 46], p.re, p.rh)}
      <Path d="M30 46 C30 38 38 35 50 35 C62 35 70 38 70 46 L66 96 H34 Z" fill={shirt} />
      <Path d="M30 52 L70 66 M30 62 L70 76" stroke="rgba(0,0,0,0.12)" strokeWidth={5} />
      <Rect x={45} y={28} width={10} height={9} rx={3} fill={SKIN} />
      <Circle cx={50} cy={20} r={11.5} fill={SKIN} />
      <Path d="M38.5 17 C39 8 45 7 50 7 C55 7 61 8 61.5 17 C57 13 43 13 38.5 17 Z" fill="#141010" />
      <Circle cx={45.5} cy={20} r={1.4} fill="#0D0D0D" />
      <Circle cx={54.5} cy={20} r={1.4} fill="#0D0D0D" />
      <Path d="M46 26 Q50 28 54 26" stroke="#2B1A10" strokeWidth={1.4} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

const FLASHES = Array.from({ length: 18 }, (_, i) => ({ x: ((i * 0.618034) % 1) * 0.96 + 0.02, y: 0.45 + ((i * 0.381966) % 1) * 0.5, at: (i / 18) * 0.8 }));

/** Phones flashing in the crowd after a big moment. */
function CameraFlashes({ width, height, progress }: { width: number; height: number; progress: Animated.Value }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height }}>
      {FLASHES.map((f, i) => (
        <Animated.View
          key={i}
          style={[
            styles.flash,
            { left: f.x * width, top: f.y * height, opacity: progress.interpolate({ inputRange: [0, f.at, f.at + 0.04, f.at + 0.12, 1], outputRange: [0, 0, 1, 0, 0] }) },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#05080A' },
  setup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  preview: { width: 220, height: 120, borderRadius: 16, overflow: 'hidden', marginBottom: 14 },
  board: { gap: 6, paddingHorizontal: 12, paddingBottom: 8 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dots: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
  dotGoal: { backgroundColor: '#2FA35B', borderColor: '#2FA35B' },
  dotMiss: { backgroundColor: '#E5243F', borderColor: '#E5243F' },
  scene: { width: '100%', overflow: 'hidden', backgroundColor: '#05080A' },
  netGlow: { flex: 1, backgroundColor: 'rgba(255,255,255,0.22)' },
  dive: { position: 'absolute', width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#fff', backgroundColor: 'rgba(246, 212, 70, 0.85)' },
  shadow: { position: 'absolute', borderRadius: 50, backgroundColor: 'rgba(0,0,0,0.4)' },
  meter: { position: 'absolute', right: 16, width: 18, borderRadius: 9, backgroundColor: 'rgba(0,0,0,0.5)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)', overflow: 'hidden' },
  sweet: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(47, 163, 91, 0.95)' },
  needle: { position: 'absolute', left: -2, right: -2, height: 4, backgroundColor: '#fff' },
  clock: { position: 'absolute', height: 6, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.45)', overflow: 'hidden' },
  clockFill: { height: 6, borderRadius: 3, backgroundColor: '#F6D446' },
  slowmo: { position: 'absolute', top: 10, right: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: 'rgba(229, 36, 63, 0.9)' },
  flash: { position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff', shadowColor: '#fff', shadowOpacity: 1, shadowRadius: 6 },
  bannerWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  banner: { paddingHorizontal: 24, paddingVertical: 10, borderRadius: 16 },
  bottom: { flex: 1, justifyContent: 'center', gap: 12, paddingHorizontal: 16 },
});
