import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

/**
 * Gift and game sounds. Each sound has a few players so quick repeats can overlap, and a
 * short minimum gap so a burst of gifts doesn't turn into noise. Respects the
 * phone's silent switch (expo-audio's default).
 */
const files = {
  // Big gifts (scripts/make_gift_sfx.py, converted to .m4a).
  'gift-crown': require('../../assets/sounds/gift-crown.m4a'),
  'gift-drum': require('../../assets/sounds/gift-drum.m4a'),
  'gift-rocket': require('../../assets/sounds/gift-rocket.m4a'),
  'gift-car': require('../../assets/sounds/gift-car.m4a'),
  'gift-lion': require('../../assets/sounds/gift-lion.m4a'),
  'gift-jet': require('../../assets/sounds/gift-jet.m4a'),
  'gift-palace': require('../../assets/sounds/gift-palace.m4a'),
  // The live room (scripts/make_live_sfx.py).
  'live-enter': require('../../assets/sounds/live-enter.m4a'),
  'live-vip': require('../../assets/sounds/live-vip.m4a'),
  'live-request': require('../../assets/sounds/live-request.m4a'),
  'live-onstage': require('../../assets/sounds/live-onstage.m4a'),
  // Penalty Shootout (scripts/make_penalty_sfx.py).
  'pen-crowd': require('../../assets/sounds/pen-crowd.m4a'),
  'pen-cheer': require('../../assets/sounds/pen-cheer.m4a'),
  'pen-groan': require('../../assets/sounds/pen-groan.m4a'),
  'pen-whistle': require('../../assets/sounds/pen-whistle.m4a'),
  'pen-kick': require('../../assets/sounds/pen-kick.m4a'),
  'pen-net': require('../../assets/sounds/pen-net.m4a'),
  'pen-save': require('../../assets/sounds/pen-save.m4a'),
  'pen-post': require('../../assets/sounds/pen-post.m4a'),
  // Shared game sounds (scripts/make_game_sfx.py).
  'g-dice': require('../../assets/sounds/g-dice.m4a'),
  'g-hop': require('../../assets/sounds/g-hop.m4a'),
  'g-capture': require('../../assets/sounds/g-capture.m4a'),
  'g-home': require('../../assets/sounds/g-home.m4a'),
  'g-card': require('../../assets/sounds/g-card.m4a'),
  'g-draw': require('../../assets/sounds/g-draw.m4a'),
  'g-shuffle': require('../../assets/sounds/g-shuffle.m4a'),
  'g-move': require('../../assets/sounds/g-move.m4a'),
  'g-take': require('../../assets/sounds/g-take.m4a'),
  'g-check': require('../../assets/sounds/g-check.m4a'),
  'g-crown': require('../../assets/sounds/g-crown.m4a'),
  'g-ladder': require('../../assets/sounds/g-ladder.m4a'),
  'g-snake': require('../../assets/sounds/g-snake.m4a'),
  'g-right': require('../../assets/sounds/g-right.m4a'),
  'g-wrong': require('../../assets/sounds/g-wrong.m4a'),
  'g-tick': require('../../assets/sounds/g-tick.m4a'),
  'g-turn': require('../../assets/sounds/g-turn.m4a'),
  'g-win': require('../../assets/sounds/g-win.m4a'),
  'g-lose': require('../../assets/sounds/g-lose.m4a'),
  'g-spin': require('../../assets/sounds/g-spin.m4a'),
  'b-bounce': require('../../assets/sounds/b-bounce.m4a'),
  'b-rim': require('../../assets/sounds/b-rim.m4a'),
  'b-swish': require('../../assets/sounds/b-swish.m4a'),
  'b-board': require('../../assets/sounds/b-board.m4a'),
  'b-buzzer': require('../../assets/sounds/b-buzzer.m4a'),
  'p-cue': require('../../assets/sounds/p-cue.m4a'),
  'p-clack': require('../../assets/sounds/p-clack.m4a'),
  'p-pocket': require('../../assets/sounds/p-pocket.m4a'),
  'p-rail': require('../../assets/sounds/p-rail.m4a'),
  'o-putt': require('../../assets/sounds/o-putt.m4a'),
  'o-cup': require('../../assets/sounds/o-cup.m4a'),
  'o-wall': require('../../assets/sounds/o-wall.m4a'),
  'o-splash': require('../../assets/sounds/o-splash.m4a'),
  'w-roll': require('../../assets/sounds/w-roll.m4a'),
  'w-strike': require('../../assets/sounds/w-strike.m4a'),
  'w-pins': require('../../assets/sounds/w-pins.m4a'),
  'w-gutter': require('../../assets/sounds/w-gutter.m4a'),
} as const;

export type SoundName = keyof typeof files;

const POOL = 3;
// In a live, LiveKit owns the phone's audio session. Keeping it active stops expo-audio
// switching it off after a gift or game sound ends, which would cut the stream's sound.
// Games are played inside lives too, so their sounds get the same care.
const make = (name: SoundName) => createAudioPlayer(files[name], { keepAudioSessionActive: name.startsWith('gift-') || name.startsWith('live-') || /^[gbpow]-/.test(name) });
const MIN_GAP_MS = 55;
const pools: Partial<Record<SoundName, { players: AudioPlayer[]; next: number; lastAt: number }>> = {};

const KEY = 'yapyap.sound';
let enabled = true;
AsyncStorage.getItem(KEY)
  .then((v) => {
    if (v === 'off') enabled = false;
  })
  .catch(() => {});

export const soundEnabled = () => enabled;
export function setSoundEnabled(on: boolean) {
  enabled = on;
  AsyncStorage.setItem(KEY, on ? 'on' : 'off').catch(() => {});
}

export function playSound(name: SoundName, volume = 1) {
  if (!enabled) return;
  try {
    let pool = pools[name];
    if (!pool) {
      pool = { players: Array.from({ length: name.startsWith('gift-') ? 1 : POOL }, () => make(name)), next: 0, lastAt: 0 };
      pools[name] = pool;
    }
    const at = Date.now();
    if (at - pool.lastAt < MIN_GAP_MS) return;
    pool.lastAt = at;
    const player = pool.players[pool.next];
    pool.next = (pool.next + 1) % pool.players.length;
    player.volume = volume;
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // Sound is a nice-to-have; never let it break a game.
  }
}

/** Load the players ahead of time so the first hit isn't late. */
export function preloadSounds(names: SoundName[]) {
  for (const n of names) {
    if (!pools[n]) pools[n] = { players: Array.from({ length: n.startsWith('gift-') ? 1 : POOL }, () => make(n)), next: 0, lastAt: 0 };
  }
}

/** A sound that repeats until stopped, like a crowd in the background. Returns the stop. */
export function playLoop(name: SoundName, volume = 0.5): () => void {
  if (!enabled) return () => {};
  try {
    const player = make(name);
    player.loop = true;
    player.volume = volume;
    player.play();
    return () => {
      try {
        player.pause();
        player.remove();
      } catch {
        // already gone
      }
    };
  } catch {
    return () => {};
  }
}
