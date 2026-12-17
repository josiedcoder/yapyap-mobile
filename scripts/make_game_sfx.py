"""Synthesises the sounds shared by YapLive's games. Original sounds, no samples.

    python3 scripts/make_game_sfx.py <out-dir>
    then for each: afconvert -f m4af -d aac <name>.wav assets/sounds/<name>.m4a
"""
import sys, wave
import numpy as np

SR = 22050
out = sys.argv[1]
rng = np.random.default_rng(5)


def T(dur):
    return np.arange(int(SR * dur)) / SR


def shape(x, gain):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * gain(f), len(x))


def band(lo, hi, width=0.3):
    mid = np.sqrt(lo * hi)
    span = np.log(hi / lo) / 2
    return lambda f: np.exp(-0.5 * (np.maximum(np.abs(np.log(np.maximum(f, 1) / mid)) - span, 0) / width) ** 2)


def env(n, attack, decay):
    t = np.arange(n) / SR
    return np.clip(t / max(attack, 1e-4), 0, 1) * np.exp(-t * decay)


def burst(dur, lo, hi, decay, attack=0.0008):
    n = int(SR * dur)
    return shape(rng.standard_normal(n), band(lo, hi, 0.25)) * env(n, attack, decay)


def tone(f, dur, decay=6.0, partials=((1, 1.0),), attack=0.004):
    t = T(dur)
    return sum(a * np.sin(2 * np.pi * f * k * t) for k, a in partials) * env(len(t), attack, decay)


def thump(dur, f0, f1, decay, bend=40):
    t = T(dur)
    f = f1 + (f0 - f1) * np.exp(-t * bend)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.001, decay)


def M(*parts):
    """Adds clips of different lengths."""
    n = max(len(p) for p in parts)
    return sum(np.pad(p, (0, n - len(p))) for p in parts)


def place(track, clip, at):
    s = int(at * SR)
    e = min(len(track), s + len(clip))
    track[s:e] += clip[: e - s]


def silence(dur):
    return np.zeros(int(SR * dur))


def save(name, x, gain=0.85):
    x = x / (np.max(np.abs(x)) + 1e-9) * gain
    fade = min(len(x), int(SR * 0.01))
    x[-fade:] *= np.linspace(1, 0, fade)
    with wave.open(f"{out}/{name}.wav", "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())


BELL = ((1, 1.0), (2.0, 0.35), (3.01, 0.18), (4.2, 0.08))
WOOD = lambda dur=0.09, f=520: M(thump(dur, f * 1.4, f, 55) * 0.8, burst(dur * 0.6, 900, 4000, 90) * 0.5)


# Dice: tumbling clicks on a wooden board, slowing to rest.
x = silence(0.75)
at = 0.0
gap = 0.035
for i in range(13):
    place(x, M(burst(0.025, 1500, 6000, 160), thump(0.03, 900, 600, 120) * 0.3) * rng.uniform(0.5, 1.0) * (1 - i / 18), at)
    at += gap * rng.uniform(0.7, 1.3)
    gap *= 1.16
place(x, WOOD(0.12, 320) * 0.9, at)
save("dice", x, 0.8)

# A piece hopping one square: a soft wooden tap.
save("hop", WOOD(0.07, 700), 0.5)

# A capture / knock-out: a hard clack and a falling tone.
x = silence(0.55)
place(x, WOOD(0.1, 380) * 1.2, 0)
t = T(0.4)
place(x, np.sin(2 * np.pi * np.cumsum(660 * np.exp(-t * 3.2)) / SR) * env(len(t), 0.005, 5) * 0.45, 0.05)
save("capture", np.tanh(x * 1.6), 0.85)

# A piece reaching home / a pair of cards matched: a bright rising arpeggio.
x = silence(0.7)
for i, f in enumerate([659, 784, 988, 1319]):
    place(x, tone(f, 0.45, 7, BELL) * (0.7 + i * 0.1), i * 0.07)
save("home", x, 0.7)

# Cards: one played (a snap), drawn (a slide), shuffled (a riffle).
save("card", M(burst(0.06, 1800, 7000, 70), thump(0.05, 260, 160, 60) * 0.4), 0.7)
n = int(SR * 0.22)
slide = shape(rng.standard_normal(n), band(1200, 5000, 0.3)) * np.sin(np.pi * np.arange(n) / n) ** 1.5
save("draw", slide, 0.55)
x = silence(0.8)
for i in range(26):
    place(x, burst(0.02, 2000, 7500, 220) * rng.uniform(0.4, 1.0), 0.05 + i * 0.026 + rng.uniform(-0.004, 0.004))
place(x, burst(0.08, 900, 4000, 40) * 0.6, 0.72)
save("shuffle", x, 0.7)

# Chess and checkers: a piece set down, and a capture (two pieces knock).
save("move", M(thump(0.12, 330, 210, 45) * 0.9, burst(0.04, 700, 3200, 110) * 0.5), 0.7)
x = silence(0.25)
place(x, M(thump(0.12, 360, 230, 45) * 0.9, burst(0.04, 700, 3200, 110) * 0.6), 0)
place(x, M(thump(0.12, 300, 190, 45), burst(0.05, 700, 3200, 90) * 0.7), 0.06)
save("take", x, 0.85)
# Check: two short urgent notes.
x = silence(0.4)
place(x, tone(880, 0.18, 14, BELL), 0)
place(x, tone(1175, 0.25, 12, BELL), 0.11)
save("check", x, 0.6)
# Crowned / promoted: a sparkle up.
x = silence(0.8)
for i, f in enumerate([1047, 1319, 1568, 2093, 2637]):
    place(x, tone(f, 0.4, 9, BELL) * 0.6, i * 0.05)
save("crown", x, 0.6)

# Snakes and ladders: a zip up, and a slide down.
t = T(0.55)
f = 300 * np.exp(t * 2.6)
save("ladder", np.sin(2 * np.pi * np.cumsum(f) / SR) * (1 + 0.3 * np.sin(2 * np.pi * 28 * t)) * np.clip(t / 0.02, 0, 1) * np.clip((t[-1] - t) / 0.08, 0, 1), 0.45)
t = T(0.8)
f = 1100 * np.exp(-t * 2.2) * (1 + 0.04 * np.sin(2 * np.pi * 7 * t))
save("snake", np.sin(2 * np.pi * np.cumsum(f) / SR) * np.clip(t / 0.02, 0, 1) * np.clip((t[-1] - t) / 0.15, 0, 1), 0.45)

# Quiz: right, wrong, and a clock tick.
x = silence(0.55)
place(x, tone(988, 0.3, 9, BELL), 0)
place(x, tone(1319, 0.45, 7, BELL), 0.09)
save("right", x, 0.65)
t = T(0.38)
buzz = np.sign(np.sin(2 * np.pi * 140 * t)) * 0.5 + np.sin(2 * np.pi * 70 * t) * 0.5
save("wrong", shape(buzz, band(80, 1200, 0.4)) * np.clip(t / 0.01, 0, 1) * np.clip((t[-1] - t) / 0.06, 0, 1), 0.5)
save("tick", M(burst(0.02, 2500, 6000, 260), tone(2400, 0.02, 200) * 0.3), 0.4)

# Your turn: a soft two-note pop.
x = silence(0.3)
place(x, tone(784, 0.15, 18, BELL), 0)
place(x, tone(1047, 0.2, 14, BELL), 0.07)
save("turn", x, 0.45)

# Win: a short bright fanfare. Lose: two falling notes.
def brass(f, dur):
    t = T(dur)
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.5 * t)
    ph = np.cumsum(f * vib) / SR
    sig = sum(a * np.sin(2 * np.pi * k * ph) for k, a in [(1, 1), (2, 0.6), (3, 0.4), (4, 0.25), (5, 0.12)])
    return sig * np.clip(t / 0.03, 0, 1) * np.clip((dur - t) / 0.12, 0, 1)

x = silence(1.6)
for at, f, d in [(0, 523, 0.14), (0.15, 659, 0.14), (0.3, 784, 0.14), (0.45, 1047, 0.9)]:
    place(x, brass(f, d), at)
    place(x, brass(f * 0.5, d) * 0.5, at)
for i in range(30):
    place(x, tone(rng.uniform(1800, 3600), 0.25, 14, BELL) * 0.12, 0.45 + rng.uniform(0, 0.8))
save("win", x, 0.8)
x = silence(1.1)
place(x, brass(392, 0.35) * 0.8, 0)
place(x, brass(330, 0.7) * 0.8, 0.32)
save("lose", x, 0.55)

# Spin: a bottle or wheel slowing down (truth or dare).
x = silence(1.6)
at, gap = 0.0, 0.03
while at < 1.45:
    place(x, M(burst(0.02, 1200, 5000, 180) * 0.8, thump(0.02, 700, 500, 150) * 0.3), at)
    at += gap
    gap *= 1.09
save("spin", x, 0.6)
print("ok")
