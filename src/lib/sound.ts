import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

/**
 * Game sound effects. The files are made by scripts/make_sfx.py (synthesised,
 * so there is nothing to license). Each sound has a few players so rapid hits
 * can overlap, and a short minimum gap so a burst of free taps doesn't turn
 * into noise. Respects the phone's silent switch (expo-audio's default).
 */
const files = {
  whoosh: require('../../assets/sounds/whoosh.wav'),
  'hit-light': require('../../assets/sounds/hit-light.wav'),
  'hit-heavy': require('../../assets/sounds/hit-heavy.wav'),
  boom: require('../../assets/sounds/boom.wav'),
  block: require('../../assets/sounds/block.wav'),
  fire: require('../../assets/sounds/fire.wav'),
  bell: require('../../assets/sounds/bell.wav'),
  horn: require('../../assets/sounds/horn.wav'),
  skid: require('../../assets/sounds/skid.wav'),
  // Big gifts (scripts/make_gift_sfx.py, converted to .m4a).
  'gift-crown': require('../../assets/sounds/gift-crown.m4a'),
  'gift-drum': require('../../assets/sounds/gift-drum.m4a'),
  'gift-rocket': require('../../assets/sounds/gift-rocket.m4a'),
  'gift-car': require('../../assets/sounds/gift-car.m4a'),
  'gift-lion': require('../../assets/sounds/gift-lion.m4a'),
  'gift-jet': require('../../assets/sounds/gift-jet.m4a'),
  'gift-palace': require('../../assets/sounds/gift-palace.m4a'),
} as const;

export type SoundName = keyof typeof files;

const POOL = 3;
// In a live, LiveKit owns the phone's audio session. Keeping it active stops expo-audio
// switching it off after a gift sound ends, which would cut the stream's sound.
const make = (name: SoundName) => createAudioPlayer(files[name], { keepAudioSessionActive: name.startsWith('gift-') });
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
    pool.next = (pool.next + 1) % POOL;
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
