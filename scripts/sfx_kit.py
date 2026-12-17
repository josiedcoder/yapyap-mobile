"""Shared building blocks for the synthesised game sounds (see make_*_sfx.py)."""
import wave
import numpy as np

SR = 22050
out = '.'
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


def save(name, x, gain=0.85, folder=None):
    x = x / (np.max(np.abs(x)) + 1e-9) * gain
    fade = min(len(x), int(SR * 0.01))
    x[-fade:] *= np.linspace(1, 0, fade)
    with wave.open(f"{folder or out}/{name}.wav", "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())


