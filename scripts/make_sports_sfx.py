"""Synthesises the sounds for Basketball Shootout, Pool, Mini Golf and Bowling. Original
sounds, no samples.

    python3 scripts/make_sports_sfx.py <out-dir>
    then for each: afconvert -f m4af -d aac <name>.wav assets/sounds/<name>.m4a
"""
import sys

import numpy as np

from sfx_kit import M, SR, T, band, burst, env, place, rng, save as _save, shape, silence, thump, tone

out = sys.argv[1]
save = lambda name, x, gain=0.85: _save(name, x, gain, out)


def metal(f, dur, decay):
    """An inharmonic ring, like a struck rim or pipe."""
    return tone(f, dur, decay, ((1, 1.0), (2.76, 0.6), (5.4, 0.35), (8.9, 0.2)), 0.0005)


def click(lo, hi, dur=0.02, decay=300):
    return burst(dur, lo, hi, decay, 0.0002)


# ---------- basketball ----------
# Ball on a wooden floor: a deep boom with a slap on top.
save("b-bounce", M(thump(0.35, 170, 95, 13, 30), click(1500, 5000, 0.03, 160) * 0.35, burst(0.2, 200, 700, 25) * 0.25), 0.8)
# Rim: a sharp metal clank.
save("b-rim", M(metal(610, 0.6, 9) * 0.6, metal(1430, 0.4, 14) * 0.3, click(2000, 8000, 0.03, 200) * 0.6, thump(0.15, 220, 140, 30) * 0.3), 0.75)
# Swish: the net, a soft fast whoosh.
t = T(0.42)
sw = shape(rng.standard_normal(len(t)), band(1800, 7500, 0.35)) * np.sin(np.pi * np.clip(t / 0.42, 0, 1)) ** 2
save("b-swish", sw, 0.7)
# Backboard: a hard flat thud.
save("b-board", M(thump(0.25, 210, 120, 22, 25), burst(0.12, 400, 2500, 40) * 0.5, click(2500, 7000, 0.02, 250) * 0.3), 0.8)
# Buzzer: the end-of-round horn.
t = T(0.9)
horn = np.sign(np.sin(2 * np.pi * 233 * t)) * 0.5 + np.sin(2 * np.pi * 466 * t) * 0.3 + np.sign(np.sin(2 * np.pi * 349 * t)) * 0.3
save("b-buzzer", shape(horn, band(150, 2500, 0.5)) * np.clip(t / 0.01, 0, 1) * np.clip((0.9 - t) / 0.05, 0, 1), 0.55)

# ---------- pool ----------
save("p-cue", M(click(2500, 7000, 0.02, 280), thump(0.06, 900, 500, 90) * 0.5, burst(0.04, 600, 2000, 120) * 0.3), 0.7)
save("p-clack", M(tone(3300, 0.05, 110, ((1, 1), (1.62, 0.5), (2.4, 0.3)), 0.0003), click(3000, 9000, 0.015, 400) * 0.8), 0.75)
x = silence(0.55)
place(x, M(thump(0.12, 260, 150, 30), click(1200, 4000, 0.03, 160) * 0.4), 0)
for i in range(7):
    place(x, M(thump(0.05, 420, 300, 80) * 0.4, click(1500, 5000, 0.02, 250) * 0.3) * (0.8 - i * 0.1), 0.08 + i * 0.055)
save("p-pocket", x, 0.7)
save("p-rail", M(thump(0.12, 160, 100, 40), burst(0.08, 300, 1200, 60) * 0.4), 0.6)

# ---------- mini golf ----------
save("o-putt", M(click(2200, 6500, 0.02, 260), tone(1800, 0.06, 70, ((1, 1), (2.3, 0.4))) * 0.4, thump(0.05, 500, 300, 90) * 0.4), 0.65)
x = silence(0.7)
place(x, M(tone(1250, 0.35, 12, ((1, 1), (2.7, 0.5), (4.1, 0.2))), click(2000, 6000, 0.02, 200)), 0)
for i in range(5):
    place(x, M(tone(1250 + i * 40, 0.12, 30, ((1, 1), (2.7, 0.4))) * 0.4, click(1800, 5000, 0.015, 300) * 0.3) * (0.7 - i * 0.12), 0.12 + i * 0.07)
place(x, thump(0.2, 180, 110, 20) * 0.5, 0.45)
save("o-cup", x, 0.7)
save("o-wall", M(thump(0.1, 520, 360, 50), click(1500, 4500, 0.02, 220) * 0.5), 0.6)
t = T(0.8)
splash = shape(rng.standard_normal(len(t)), band(400, 5000, 0.5)) * env(len(t), 0.004, 6)
for i in range(14):
    place(splash, tone(rng.uniform(500, 1400), 0.06, 50) * 0.15, 0.1 + rng.uniform(0, 0.5))
save("o-splash", splash, 0.6)

# ---------- bowling ----------
# The ball rolling down the lane: a low rumble that swells, meant to loop under the throw.
t = T(2.4)
rum = shape(rng.standard_normal(len(t)), band(55, 320, 0.4)) * (1 + 0.25 * np.sin(2 * np.pi * 3.1 * t))
rum += np.sin(2 * np.pi * 62 * t) * 0.3
save("w-roll", rum * np.clip(t / 0.15, 0, 1) * np.clip((2.4 - t) / 0.15, 0, 1), 0.6)


def pins(n, spread):
    x = silence(1.4)
    place(x, M(thump(0.3, 140, 80, 14), burst(0.35, 250, 2500, 9) * 0.8), 0)
    for i in range(n):
        f = rng.uniform(700, 1400)
        place(x, M(tone(f, 0.12, 40, ((1, 1), (2.2, 0.5), (3.7, 0.25))) * 0.5, click(1500, 6000, 0.03, 200) * 0.6) * rng.uniform(0.4, 1), rng.uniform(0, spread))
    return x


save("w-strike", pins(26, 0.7), 0.85)
save("w-pins", pins(8, 0.4), 0.75)
save("w-gutter", M(thump(0.4, 120, 70, 8), burst(0.5, 80, 400, 6) * 0.6), 0.6)
print("ok")
