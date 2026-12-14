"""Synthesises YapYap's fight sound effects. Original sounds, no samples."""
import sys, wave
import numpy as np

SR = 22050
out = sys.argv[1]
rng = np.random.default_rng(7)

def env(n, attack, decay_rate):
    t = np.arange(n) / SR
    a = np.clip(t / max(attack, 1e-4), 0, 1)
    return a * np.exp(-t * decay_rate)

def lowpass(x, cutoff):
    # one-pole low-pass, cutoff in Hz (scalar or per-sample array)
    c = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    y = np.zeros_like(x)
    prev = 0.0
    for i, v in enumerate(x):
        k = 1 - np.exp(-2 * np.pi * c[i] / SR)
        prev += k * (v - prev)
        y[i] = prev
    return y

def thump(dur, f0, f1, decay):
    n = int(SR * dur); t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t * 30)
    phase = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(phase) * env(n, 0.002, decay)

def noise(dur, decay, cutoff):
    n = int(SR * dur)
    return lowpass(rng.standard_normal(n), cutoff) * env(n, 0.001, decay)

def save(name, x, gain=0.9):
    x = x / (np.max(np.abs(x)) + 1e-9) * gain
    fade = min(len(x), int(SR * 0.01))
    x[-fade:] *= np.linspace(1, 0, fade)
    with wave.open(f"{out}/{name}.wav", "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())

def mix(*parts):
    n = max(len(p) for p in parts)
    return sum(np.pad(p, (0, n - len(p))) for p in parts)

# Swing: band of noise sweeping up then down.
n = int(SR * 0.22); t = np.arange(n) / SR
sweep = 600 + 2600 * np.sin(np.pi * t / t[-1])
w = lowpass(rng.standard_normal(n), sweep) - lowpass(rng.standard_normal(n), sweep * 0.3)
save("whoosh", w * np.sin(np.pi * t / t[-1]) ** 1.5, 0.55)

# Light hit: short body thump plus a slap of noise.
save("hit-light", mix(thump(0.12, 220, 110, 35) * 0.9, noise(0.06, 60, 3500) * 0.6), 0.8)

# Heavy hit: deeper thump, longer crunch.
heavy = mix(thump(0.3, 160, 55, 14), noise(0.14, 28, 2200) * 0.7)
save("hit-heavy", np.tanh(heavy * 2.2), 0.95)

# Meteor: big boom and rumble.
boom = mix(thump(1.0, 120, 38, 4.5) * 1.2, noise(0.9, 4.0, 400) * 0.9, noise(0.2, 20, 3000) * 0.4)
save("boom", np.tanh(boom * 2.5), 0.95)

# Block: dull thud plus a short metallic ring.
n = int(SR * 0.16); t = np.arange(n) / SR
ring = (np.sin(2 * np.pi * 980 * t) + 0.5 * np.sin(2 * np.pi * 1530 * t)) * env(n, 0.001, 32)
save("block", mix(thump(0.12, 180, 120, 40) * 0.7, ring * 0.45), 0.7)

# Fire: whoosh of low noise with crackles.
n = int(SR * 0.45); t = np.arange(n) / SR
body = lowpass(rng.standard_normal(n), 900) * np.sin(np.pi * t / t[-1])
crackle = np.zeros(n)
for _ in range(14):
    i = rng.integers(0, n - 200); crackle[i:i + 120] += rng.standard_normal(120) * np.exp(-np.arange(120) / 18)
save("fire", mix(body * 1.0, crackle * 0.6), 0.75)

# Bell: inharmonic partials, long decay.
n = int(SR * 1.4); t = np.arange(n) / SR
bell = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, a, d in [(784, 1, 2.2), (1568 * 1.01, 0.5, 3.0), (2350, 0.3, 4.5), (3170, 0.2, 6)])
save("bell", bell * np.clip(t / 0.003, 0, 1), 0.7)
print("ok")

# Horn: two-tone car horn.
n = int(SR * 0.35); t = np.arange(n) / SR
horn = (np.sign(np.sin(2 * np.pi * 415 * t)) * 0.5 + np.sign(np.sin(2 * np.pi * 523 * t)) * 0.5)
horn = lowpass(horn, 2400) * np.clip(t / 0.01, 0, 1) * np.clip((t[-1] - t) / 0.04, 0, 1)
save("horn", horn, 0.6)

# Skid: squealing tyre on oil.
n = int(SR * 0.6); t = np.arange(n) / SR
squeal = np.sin(2 * np.pi * (1800 + 300 * np.sin(2 * np.pi * 7 * t)) * t) * 0.5 + lowpass(rng.standard_normal(n), 3000) * 0.5
save("skid", squeal * np.sin(np.pi * t / t[-1]), 0.55)
