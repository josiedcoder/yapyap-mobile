"""Synthesises the Penalty Shootout sounds. Original sounds, no samples.

    python3 scripts/make_penalty_sfx.py <out-dir>
    then for each: afconvert -f m4af -d aac -b 96000 <name>.wav assets/sounds/<name>.m4a

Crowds are built from many synthetic "voices": a buzzing source at a speaking pitch, shaped
by vowel formants, each with its own start, length and pitch drift, over a bed of noise.
"""
import sys, wave
import numpy as np

SR = 22050
out = sys.argv[1]
rng = np.random.default_rng(23)


def T(dur):
    return np.arange(int(SR * dur)) / SR


def shape(x, gain_of_freq):
    """Filter by a gain curve over frequency (FFT): fine for these short clips."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * gain_of_freq(f), len(x))


def peak(f, centre, width):
    return np.exp(-0.5 * (np.log(np.maximum(f, 1) / centre) / width) ** 2)


def band(lo, hi, width=0.35):
    mid = np.sqrt(lo * hi)
    span = np.log(hi / lo) / 2
    return lambda f: np.exp(-0.5 * (np.maximum(np.abs(np.log(np.maximum(f, 1) / mid)) - span, 0) / width) ** 2)


VOWELS = {
    "a": [(760, 1.0), (1250, 0.6), (2550, 0.25)],
    "e": [(520, 1.0), (1850, 0.55), (2600, 0.25)],
    "o": [(430, 1.0), (820, 0.7), (2450, 0.15)],
    "u": [(330, 1.0), (760, 0.5), (2300, 0.1)],
}


def smooth_noise(n, rate):
    """A slow random wobble between about -1 and 1."""
    k = max(2, int(n / SR * rate) + 2)
    pts = rng.uniform(-1, 1, k)
    return np.interp(np.linspace(0, k - 1, n), np.arange(k), pts)


def voice(n, at, length, f0, drift, vowel, level):
    out_ = np.zeros(n)
    m = min(int(length * SR), n - int(at * SR))
    if m <= 32:
        return out_
    t = np.arange(m) / SR
    pitch = f0 * (1 + drift * (t / max(length, 1e-3))) * (1 + 0.012 * np.sin(2 * np.pi * rng.uniform(4, 6.5) * t)) * (1 + 0.02 * smooth_noise(m, 8))
    phase = np.cumsum(pitch) / SR
    src = (2 * (phase % 1) - 1) * 0.7 + rng.standard_normal(m) * 0.35
    fm = [(c * rng.uniform(0.9, 1.12), g) for c, g in VOWELS[vowel]]
    sig = shape(src, lambda f: sum(g * peak(f, c, 0.12) for c, g in fm))
    a = min(0.12, length / 3)
    env_ = np.clip(t / rng.uniform(0.04, a + 0.01), 0, 1) * np.clip((length - t) / min(0.25, length / 2), 0, 1)
    s = int(at * SR)
    out_[s : s + m] = sig * env_ * level
    return out_


def crowd(dur, voices, vowels, f0s, drift, onset, length, bed, bed_band, swell):
    n = int(SR * dur)
    x = np.zeros(n)
    for _ in range(voices):
        x += voice(n, rng.uniform(*onset), rng.uniform(*length), rng.uniform(*f0s), rng.uniform(*drift), rng.choice(vowels), rng.uniform(0.4, 1.0))
    noise = shape(rng.standard_normal(n), band(*bed_band))
    x = x / (np.max(np.abs(x)) + 1e-9) + noise / (np.max(np.abs(noise)) + 1e-9) * bed
    return x * swell(np.arange(n) / SR)


def env(n, attack, decay):
    t = np.arange(n) / SR
    return np.clip(t / max(attack, 1e-4), 0, 1) * np.exp(-t * decay)


def thump(dur, f0, f1, decay, bend=30):
    t = T(dur)
    f = f1 + (f0 - f1) * np.exp(-t * bend)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.002, decay)


def burst(dur, lo, hi, decay, attack=0.001):
    n = int(SR * dur)
    return shape(rng.standard_normal(n), band(lo, hi, 0.25)) * env(n, attack, decay)


def mix(*parts):
    n = max(len(p) for p in parts)
    return sum(np.pad(p, (0, n - len(p))) for p in parts)


def place(track, clip, at):
    s = int(at * SR)
    e = min(len(track), s + len(clip))
    track[s:e] += clip[: e - s]


def save(name, x, gain=0.9):
    x = x / (np.max(np.abs(x)) + 1e-9) * gain
    fade = min(len(x), int(SR * 0.02))
    x[-fade:] *= np.linspace(1, 0, fade)
    with wave.open(f"{out}/{name}.wav", "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())


# Stadium murmur, made to loop: the last second is folded over the start.
dur, over = 8.0, 1.0
x = crowd(dur + over, 46, ["a", "e", "o", "u"], (110, 260), (-0.1, 0.1), (0, dur + over - 0.4), (0.2, 0.9), 1.4, (250, 1800), lambda t: 1 + 0.25 * smooth_noise(len(t), 0.6))
k = int(over * SR)
x[:k] = x[:k] * np.linspace(0, 1, k) + x[-k:] * np.linspace(1, 0, k)
save("pen-crowd", x[:-k], 0.6)

# Goal: a roar that jumps up, holds, and fades, with whistles and clapping in it.
cheer = crowd(3.2, 90, ["a", "e"], (150, 340), (0.0, 0.25), (0.0, 0.22), (1.4, 2.8), 0.9, (350, 3200), lambda t: np.clip(t / 0.12, 0, 1) * np.where(t < 1.6, 1, np.exp(-(t - 1.6) * 1.4)))
for _ in range(5):
    t = T(rng.uniform(0.3, 0.6))
    f = rng.uniform(1800, 3000) * (1 + 0.04 * np.sin(2 * np.pi * 7 * t))
    place(cheer, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / t[-1]) * 0.12, rng.uniform(0.3, 1.6))
for _ in range(70):
    place(cheer, burst(0.03, 900, 3500, 140) * rng.uniform(0.05, 0.14), rng.uniform(0.5, 2.6))
save("pen-cheer", cheer, 0.9)

# A miss or a goal against: a falling "ohh".
groan = crowd(2.2, 80, ["o", "u"], (130, 260), (-0.3, -0.12), (0.0, 0.12), (0.8, 1.7), 0.6, (200, 1200), lambda t: np.clip(t / 0.1, 0, 1) * np.exp(-t * 0.9))
save("pen-groan", groan, 0.85)

# Referee's whistle: a pea rattling in a two-tone chamber.
t = T(0.62)
rattle = 0.55 + 0.45 * np.sin(2 * np.pi * 28 * t + 2 * np.sin(2 * np.pi * 3 * t))
f = 2950 * (1 + 0.012 * np.sin(2 * np.pi * 28 * t))
tone = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(2 * np.pi * np.cumsum(f * 1.07) / SR)) * rattle
breath = shape(rng.standard_normal(len(t)), band(2400, 4200, 0.2)) * 0.25
shape_env = np.clip(t / 0.02, 0, 1) * np.clip((t[-1] - t) / 0.06, 0, 1)
save("pen-whistle", (tone + breath) * shape_env, 0.6)

# Boot on ball: a deep thump with a leather slap.
save("pen-kick", np.tanh(mix(thump(0.28, 150, 60, 22) * 1.2, burst(0.07, 900, 4500, 70) * 0.8, burst(0.02, 3000, 7000, 200) * 0.3) * 1.8), 0.95)

# Ball into the net: a swish and the rope rattling.
swish = burst(0.55, 1400, 6500, 7, attack=0.012)
rope = burst(0.4, 250, 900, 10, attack=0.005) * 0.5
save("pen-net", mix(swish, rope, thump(0.12, 120, 80, 30) * 0.4), 0.7)

# Gloves stopping the ball.
save("pen-save", np.tanh(mix(thump(0.22, 210, 95, 30), burst(0.09, 700, 3000, 55) * 0.9) * 1.6), 0.9)

# Off the post: a clang that rings.
t = T(1.3)
ring = sum(g * np.sin(2 * np.pi * fr * t) * np.exp(-t * d) for fr, g, d in [(523, 1, 3.2), (1307, 0.6, 4.5), (2231, 0.35, 6), (3170, 0.2, 8)])
save("pen-post", mix(ring * np.clip(t / 0.002, 0, 1), burst(0.05, 1500, 6000, 90) * 0.6, thump(0.15, 180, 120, 25) * 0.5), 0.75)
print("ok")
