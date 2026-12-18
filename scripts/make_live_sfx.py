"""Synthesises the live room's small sounds. Original sounds, no samples.

    python3 scripts/make_live_sfx.py <out-dir>
    then for each: afconvert -f m4af -d aac <name>.wav assets/sounds/<name>.m4a

- live-enter:   someone came in (heard by the host and the people on stage)
- live-vip:     a Premium member's entrance (heard by everyone)
- live-request: someone asks to join the stage (heard by the host)
- live-onstage: you're on stage (heard by the person going up)
"""
import sys

import numpy as np

import sfx_kit as k
from sfx_kit import M, T, burst, place, save, silence, tone

k.out = sys.argv[1]
rng = np.random.default_rng(11)
BELL = ((1, 1.0), (2.0, 0.35), (3.01, 0.18), (4.2, 0.08))
SOFT = ((1, 1.0), (2.0, 0.18), (3.0, 0.05))

# Enter: a soft two-note doorbell, up a fourth. Quiet and short, as it can come often.
x = silence(0.75)
place(x, tone(1318.5, 0.5, 7, SOFT), 0.0)
place(x, tone(1760.0, 0.6, 6, SOFT), 0.11)
place(x, tone(659.3, 0.4, 9, SOFT) * 0.25, 0.0)
save("live-enter", x, 0.5)

# VIP: a quick harp run up, a bright bell on top and a little sparkle dust.
x = silence(1.5)
notes = [784.0, 987.8, 1174.7, 1568.0, 1975.5, 2349.3]
for i, f in enumerate(notes):
    place(x, tone(f, 0.7, 5, BELL) * (0.55 + 0.08 * i), i * 0.055)
place(x, tone(3136.0, 1.1, 3.2, BELL) * 0.7, 0.36)
place(x, tone(1568.0, 1.1, 2.8, SOFT) * 0.5, 0.36)
for _ in range(22):
    place(x, tone(rng.uniform(2600, 5200), 0.2, 18, BELL) * 0.1, 0.36 + rng.uniform(0, 0.8))
place(x, burst(0.9, 4000, 9000, 4, attack=0.05) * 0.05, 0.3)
save("live-vip", x, 0.7)

# Request: two clear pings, like a hand going up.
x = silence(0.6)
place(x, tone(1567.98, 0.3, 11, BELL), 0.0)
place(x, tone(2093.0, 0.4, 9, BELL), 0.13)
save("live-request", x, 0.6)

# On stage: a rising swish into a warm chord.
x = silence(1.1)
t = T(0.35)
sweep = np.sin(2 * np.pi * np.cumsum(500 + 1400 * (t / 0.35) ** 2) / k.SR) * np.clip(t / 0.3, 0, 1) * 0.25
place(x, M(sweep, burst(0.35, 1500, 6000, 3, attack=0.25) * 0.15), 0.0)
for f in (523.3, 659.3, 784.0, 1046.5):
    place(x, tone(f, 0.75, 3.5, SOFT) * 0.5, 0.32)
save("live-onstage", x, 0.65)
print("ok")
