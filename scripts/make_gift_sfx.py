"""Synthesises the sounds for YapLive's big animated gifts. Original sounds, no samples.

    python3 scripts/make_gift_sfx.py assets/sounds   (then convert to .m4a, see the README note below)
"""
import sys, wave
import numpy as np

SR = 22050
out = sys.argv[1]
rng = np.random.default_rng(11)


def T(dur):
    return np.arange(int(SR * dur)) / SR


def env(n, attack, decay_rate):
    t = np.arange(n) / SR
    return np.clip(t / max(attack, 1e-4), 0, 1) * np.exp(-t * decay_rate)


def lowpass(x, cutoff):
    c = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    k = 1 - np.exp(-2 * np.pi * c / SR)
    y = np.zeros_like(x)
    prev = 0.0
    for i in range(len(x)):
        prev += k[i] * (x[i] - prev)
        y[i] = prev
    return y


def bandpass(x, f, q):
    """Biquad band-pass with a centre that can move per sample."""
    f = np.broadcast_to(np.asarray(f, dtype=float), x.shape)
    y = np.zeros_like(x)
    x1 = x2 = y1 = y2 = 0.0
    for i in range(len(x)):
        w = 2 * np.pi * f[i] / SR
        a = np.sin(w) / (2 * q)
        b0, b2 = a, -a
        a0, a1, a2 = 1 + a, -2 * np.cos(w), 1 - a
        v = (b0 * x[i] + b2 * x2 - a1 * y1 - a2 * y2) / a0
        x2, x1 = x1, x[i]
        y2, y1 = y1, v
        y[i] = v
    return y


def osc(freq, kind="sine"):
    phase = 2 * np.pi * np.cumsum(np.asarray(freq, dtype=float)) / SR
    if kind == "saw":
        return 2 * ((phase / (2 * np.pi)) % 1) - 1
    if kind == "square":
        return np.sign(np.sin(phase))
    return np.sin(phase)


def place(track, clip, at):
    i = int(SR * at)
    end = min(len(track), i + len(clip))
    track[i:end] += clip[: end - i]


def thump(dur, f0, f1, decay, bend=30):
    t = T(dur)
    f = f1 + (f0 - f1) * np.exp(-t * bend)
    return osc(f) * env(len(t), 0.002, decay)


def chime(f, dur=1.2, decay=3.5):
    t = T(dur)
    return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * decay * m) for m, a in [(1, 1), (2.01, 0.4), (3.02, 0.18)]) * np.clip(t / 0.003, 0, 1)


def brass(f, dur, vib=5.5):
    t = T(dur)
    freq = f * (1 + 0.006 * np.sin(2 * np.pi * vib * t) * np.clip(t / 0.25, 0, 1))
    tone = osc(freq, "saw") * 0.6 + osc(freq * 2, "saw") * 0.2 + osc(freq * 0.5) * 0.3
    bright = 900 + 2600 * np.clip(t / 0.08, 0, 1) * np.exp(-t * 1.2)
    shape = np.clip(t / 0.04, 0, 1) * np.clip((dur - t) / 0.12, 0, 1)
    return lowpass(tone, bright) * shape


def save(name, x, gain=0.9):
    x = x / (np.max(np.abs(x)) + 1e-9) * gain
    fade = int(SR * 0.03)
    x[-fade:] *= np.linspace(1, 0, fade)
    with wave.open(f"{out}/{name}.wav", "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


# Crown: a short royal fanfare with a shimmer on top.
track = np.zeros(int(SR * 2.2))
for at, f, d in [(0.0, 392, 0.16), (0.18, 392, 0.12), (0.32, 523.25, 0.16), (0.5, 659.25, 1.5)]:
    place(track, brass(f, d), at)
place(track, brass(523.25, 1.3) * 0.5, 0.5)
for i, f in enumerate([1568, 2093, 2637, 3136]):
    place(track, chime(f, 1.0, 4) * 0.18, 0.55 + i * 0.07)
save("gift-crown", np.tanh(track * 1.4), 0.85)

# Talking drum: pitched hits that bend, like the drum "speaking".
track = np.zeros(int(SR * 2.6))
pattern = [(0.0, 140, 230), (0.22, 150, 240), (0.44, 120, 190), (0.62, 170, 300), (0.82, 130, 200), (1.0, 160, 260), (1.12, 160, 260), (1.3, 110, 220), (1.62, 180, 120)]
for at, f0, f1 in pattern:
    t = T(0.5)
    bend = f0 + (f1 - f0) * (1 - np.exp(-t * 9))
    hit = osc(bend) * env(len(t), 0.002, 7) + lowpass(rng.standard_normal(len(t)), 2500) * env(len(t), 0.001, 70) * 0.5
    place(track, hit, at)
place(track, thump(0.9, 90, 45, 4) * 0.9, 1.62)
save("gift-drum", np.tanh(track * 1.6), 0.9)

# Rocket: ignition rumble, a roaring climb, then sparkles.
dur = 3.2
t = T(dur)
rise = np.clip(t / 1.6, 0, 1)
roar = lowpass(rng.standard_normal(len(t)), 200 + 2200 * rise ** 2) * (0.3 + 0.7 * rise) * np.clip((2.3 - t) / 0.5, 0, 1)
rumble = osc(42 + 30 * rise, "saw") * 0.35 * np.clip((2.3 - t) / 0.6, 0, 1)
track = roar + lowpass(rumble, 300)
for i, f in enumerate([2349, 2793, 3136, 3729, 4186, 3520]):
    place(track, chime(f, 0.9, 5) * 0.22, 2.0 + i * 0.09)
save("gift-rocket", np.tanh(track * 1.8), 0.9)

# Sports car: start, two revs with a gear change, then it pulls away.
dur = 3.4
t = T(dur)
rpm = np.interp(t, [0, 0.25, 0.7, 0.95, 1.15, 1.7, 1.9, 2.7, 3.4], [30, 70, 150, 70, 60, 170, 110, 230, 260])
engine = osc(rpm, "saw") * 0.6 + osc(rpm * 2, "square") * 0.2 + osc(rpm * 0.5) * 0.5
engine = lowpass(engine, 500 + rpm * 6)
loud = np.interp(t, [0, 0.1, 2.4, 3.4], [0, 1, 1, 0.15])
track = engine * loud + lowpass(rng.standard_normal(len(t)), 900) * 0.15 * loud
save("gift-car", np.tanh(track * 2.2), 0.85)

# Lion: a deep, rough roar that swells and falls away, with a low rumble.
dur = 2.8
t = T(dur)
shape = np.interp(t, [0, 0.25, 0.7, 1.4, 2.8], [0, 0.8, 1, 0.6, 0]) ** 1.2
f0 = np.interp(t, [0, 0.4, 1.0, 2.8], [95, 150, 125, 70]) * (1 + 0.06 * lowpass(rng.standard_normal(len(t)), 30) * 8)
voice = osc(f0, "saw") * (1 + 0.5 * lowpass(rng.standard_normal(len(t)), 60) * 6)
breath = rng.standard_normal(len(t)) * 0.6
src = voice + breath
roar = bandpass(src, np.interp(t, [0, 0.5, 2.8], [500, 750, 380]), 2.5) * 1.2 + bandpass(src, 1500, 3.5) * 0.5 + lowpass(src, 260) * 0.9
track = np.tanh(roar * shape * 2.5)
place(track, thump(1.6, 70, 35, 2.2) * 0.4, 0.05)
save("gift-lion", track, 0.95)

# Private jet: a whooshing fly-past that drops in pitch as it goes by.
dur = 3.4
t = T(dur)
near = np.exp(-((t - 1.5) / 0.6) ** 2)
hiss = bandpass(rng.standard_normal(len(t)), np.interp(t, [0, 1.5, 3.4], [3800, 2200, 700]), 1.2) * (0.2 + near)
whine = osc(np.interp(t, [0, 1.5, 3.4], [1900, 1500, 900])) * 0.12 * (0.2 + near)
rumble = lowpass(rng.standard_normal(len(t)), 180) * (0.4 + near) * 1.4
save("gift-jet", np.tanh((hiss + whine + rumble) * 1.6), 0.85)

# Gold palace: a fanfare chord, then fireworks: whistles up and bangs with crackle.
dur = 4.6
track = np.zeros(int(SR * dur))
for f in [261.63, 329.63, 392.0, 523.25]:
    place(track, brass(f, 1.6) * 0.45, 0.0)
for at, pitch in [(1.2, 1.0), (1.9, 1.2), (2.5, 0.9), (3.0, 1.1)]:
    tw = T(0.5)
    whistle = osc(np.interp(tw, [0, 0.5], [900 * pitch, 2600 * pitch])) * 0.15 * np.clip(tw / 0.05, 0, 1)
    place(track, whistle, at - 0.5)
    place(track, thump(0.7, 140, 40, 6) * 0.8 + lowpass(rng.standard_normal(int(SR * 0.7)), 1200) * env(int(SR * 0.7), 0.001, 7) * 0.8, at)
    crackle = np.zeros(int(SR * 1.0))
    for _ in range(26):
        i = rng.integers(0, len(crackle) - 150)
        crackle[i : i + 120] += rng.standard_normal(120) * np.exp(-np.arange(120) / 14) * rng.uniform(0.2, 0.6)
    place(track, crackle, at + 0.15)
save("gift-palace", np.tanh(track * 1.5), 0.9)
print("ok")
