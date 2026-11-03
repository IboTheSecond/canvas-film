"""canvas-film score engine: a numpy-only synth driven by a cue list.

    python score/synth.py events.json --out score.wav [--dur 12] [--seed 6]

events.json is the cue list your film exposes (window.EVENTS): [{"t": 1.5, "k": "koto", "n": 62}, ...]
Every cue needs `t` (seconds) and `k` (instrument name). Optional on any cue: `g` (gain multiplier), `pan` (-1..1), `d` (duration).
Instruments are plain functions registered in INSTRUMENTS: fn(cue, ctx) -> (signal, gain, pan). Add your own with @instrument("name").
"""
import argparse
import json
import os
import wave

import numpy as np

SR = 48000
_rng = np.random.default_rng(6)


def mf(m):
    """MIDI note number to Hz."""
    return 440 * 2 ** ((m - 69) / 12)


def t_(d):
    return np.arange(int(SR * d)) / SR


def lp(x, k):
    """One-pole lowpass (k = 0..1 smoothing). Per-sample loop: use on short sounds."""
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += k * (x[i] - acc)
        y[i] = acc
    return y


def lpf(x, cut):
    """Soft FFT lowpass, fast for long beds."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / (1 + (f / cut) ** 4), len(x))


# ---------------------------------------------------------------- instruments
INSTRUMENTS = {}


def instrument(name):
    def deco(fn):
        INSTRUMENTS[name] = fn
        return fn
    return deco


def koto_tone(m, d=2.8):
    """Karplus-Strong plucked string."""
    f = mf(m)
    n = int(SR * d)
    p = int(SR / f)
    buf = _rng.uniform(-1, 1, p) * np.hanning(p) ** .3
    out = np.zeros(n)
    damp = 0.996 - (m - 50) * 0.0004
    for i in range(n):
        v = buf[i % p]
        out[i] = v
        buf[i % p] = damp * 0.5 * (v + buf[(i + 1) % p])
    t = np.arange(n) / SR
    return (out * np.exp(-t * 1.0) + np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 40) * 0.25) * 0.55


@instrument("koto")
def koto(e, ctx):
    n = e.get("n", 62)
    return koto_tone(n, e.get("d", 2.8)), .85, -.2 + .4 * ((n - 60) / 26)


@instrument("shaku")
def shaku(e, ctx):
    """Breathy flute with vibrato."""
    m, d, vib = e.get("n", 62), e.get("d", 6.0), e.get("vib", 5.2)
    t = t_(d)
    f = mf(m)
    env = np.minimum(1, t / .8) * np.minimum(1, (d - t) / 1.4)
    tone = (np.sin(2 * np.pi * f * t + .2 * np.sin(2 * np.pi * vib * t) * np.minimum(1, t / 2))
            + .3 * np.sin(2 * np.pi * 2 * f * t) + .1 * np.sin(2 * np.pi * 3 * f * t))
    return (tone * .17 + lpf(_rng.standard_normal(len(t)), 1800) * .05) * env, .5, -.1


@instrument("pad")
def pad(e, ctx):
    """Detuned additive string pad. `notes`: MIDI list, `cut`: brightness."""
    notes, d, cut = e.get("notes", [50, 57, 62]), e.get("d", 3.4), e.get("cut", 1800)
    att, rel = e.get("att", 1.6), e.get("rel", 2.2)
    t = t_(d)
    out = np.zeros(len(t))
    for m in notes:
        f0 = mf(m)
        for det in (-.11, 0, .12):
            f = f0 * 2 ** (det / 12)
            ph = _rng.uniform(0, 6.28)
            for h in range(1, 14):
                if f * h > 9000:
                    break
                out += np.sin(2 * np.pi * f * h * t + ph * h) / h * np.exp(-(f * h) / cut)
    env = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, d - t) / rel)
    return out * env * .035, 1.0, 0


@instrument("choir")
def choir(e, ctx):
    """Formant choir: sawtooth-ish harmonics shaped by vowel formants."""
    notes, d = e.get("notes", [62, 66, 69]), e.get("d", 3.0)
    att, rel, vowel = e.get("att", 1.8), e.get("rel", 2.4), e.get("vowel", (700, 1150, 2600))
    t = t_(d)
    out = np.zeros(len(t))
    for m in notes:
        f0 = mf(m)
        for v, det in enumerate((-.08, .0, .09, .05)):
            f = f0 * 2 ** (det / 12)
            vib = 1 + .006 * np.sin(2 * np.pi * (4.8 + v * .3) * t + v)
            for h in range(1, 30):
                fh = f * h
                if fh > 5000:
                    break
                a = sum(np.exp(-((fh - F) / (90 + F * .08)) ** 2) * g for F, g in zip(vowel, (1, .6, .25))) + .04 / h
                out += np.sin(2 * np.pi * fh * np.cumsum(vib) / SR) * a
    env = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, d - t) / rel)
    return out * env * .03, 1.0, 0


@instrument("taiko")
def taiko(e, ctx):
    t = t_(1.8)
    body = np.sin(2 * np.pi * (50 + 34 * np.exp(-t * 14)) * t) * np.exp(-t * 3.0)
    return (body + lp(_rng.standard_normal(len(t)), .35) * np.exp(-t * 60) * .9) * .9, 1.0, 0


@instrument("boom")
def boom(e, ctx):
    t = t_(4.0)
    return (np.sin(2 * np.pi * (38 + 30 * np.exp(-t * 5)) * t) * np.exp(-t * 1.2) + lpf(_rng.standard_normal(len(t)), 200) * np.exp(-t * 2) * .6) * .9, .9, 0


@instrument("heart")
def heart(e, ctx):
    out = np.zeros(int(SR * .8))
    t = t_(.35)
    for j, a in ((0, 1), (int(.22 * SR), .7)):
        s = np.sin(2 * np.pi * (46 + 20 * np.exp(-t * 20)) * t) * np.exp(-t * 14) * a
        out[j:j + len(s)] += s
    return out * e.get("g", 1.0), 1.0, 0


@instrument("rumble")
def rumble(e, ctx):
    d = e.get("d", 4.0)
    t = t_(d)
    env = np.minimum(1, t / 1.5) * np.minimum(1, (d - t) / 1.5)
    return lpf(_rng.standard_normal(len(t)), 120) * env * 2.2, .8, 0


@instrument("wind")
def wind(e, ctx):
    d = e.get("d", 10.0)
    t = t_(d)
    n = lpf(_rng.standard_normal(len(t)), 900)
    sw = .5 + .5 * np.sin(2 * np.pi * t / 7.3) * np.sin(2 * np.pi * t / 3.1)
    return n * sw * np.minimum(1, t / 2) * np.minimum(1, (d - t) / 3) * .35, 1.0, 0


@instrument("whoosh")
def whoosh(e, ctx):
    d = e.get("d", 1.6)
    t = t_(d)
    n = _rng.standard_normal(len(t))
    env = np.sin(np.pi * np.minimum(1, t / d)) ** 2
    k = .03 + .5 * np.sin(np.pi * t / d) ** 2
    y = np.empty_like(n)
    acc = 0.0
    for i in range(len(n)):
        acc += k[i] * (n[i] - acc)
        y[i] = acc
    return y * env * .8, .6, .2


@instrument("step")
def step(e, ctx):
    t = t_(.2)
    return lp(_rng.standard_normal(len(t)), .12) * np.exp(-t * 30) * .35, .5, .3


@instrument("foot")
def foot(e, ctx):
    t = t_(1.0)
    return (np.sin(2 * np.pi * (44 + 18 * np.exp(-t * 16)) * t) * np.exp(-t * 5) + lp(_rng.standard_normal(len(t)), .08) * np.exp(-t * 18) * .5) * .55, .6, 0


@instrument("bell")
def bell(e, ctx):
    t = t_(4.0)
    f = mf(e.get("n", 81))
    return sum(np.sin(2 * np.pi * f * r * t) * np.exp(-t * (1.2 + r)) * a for r, a in ((1, 1), (2.76, .4), (5.4, .2), (.5, .3))) * .22, .7, -.2


@instrument("shimmer")
def shimmer(e, ctx):
    out = np.zeros(int(3.0 * SR))
    for i, m in enumerate(e.get("notes", [74, 78, 81, 86, 90])):
        t = t_(2.4)
        s = np.sin(2 * np.pi * mf(m) * t) * np.exp(-t * 2) * .11
        j = int(i * .08 * SR)
        out[j:j + len(s)] += s
    return out, .8, .15


@instrument("flutter")
def flutter(e, ctx):
    out = np.zeros(int(1.8 * SR))
    for _ in range(40):
        t = t_(.05)
        s = lp(_rng.standard_normal(len(t)), .3) * np.exp(-t * 80) * .3
        j = int(_rng.uniform(0, 1.6) * SR)
        out[j:j + len(s)] += s
    return out, .9, .4


# ---------------------------------------------------------------- mix
def verb(x, seed, size=2.6):
    """Convolution reverb with a synthetic decaying-noise impulse."""
    r = np.random.default_rng(seed)
    n = int(size * SR)
    ir = r.standard_normal(n) * np.exp(-np.arange(n) / SR * 2.2)
    ir[:4096] = lp(ir[:4096], .3)
    m = 1 << int(np.ceil(np.log2(len(x) + n)))
    return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[:len(x)] / np.max(np.abs(ir)) * 0.016


def render(events, dur=None, seed=6, reverb=True):
    """Mix a cue list into a stereo float array shaped (N, 2), peak-normalised below 0 dBFS."""
    global _rng
    _rng = np.random.default_rng(seed)
    events = sorted(events, key=lambda e: e["t"])
    if dur is None:
        dur = max([e["t"] + e.get("d", 3.0) for e in events] + [1.0]) + 1.0
    N = int(SR * dur)
    L = np.zeros(N)
    R = np.zeros(N)
    for e in events:
        fn = INSTRUMENTS.get(e["k"])
        if fn is None:
            continue
        sig, gain, pan = fn(e, None)
        gain *= e.get("g", 1.0) if e["k"] != "heart" else 1.0
        pan = e.get("pan", pan)
        i = int(e["t"] * SR)
        if i < 0 or i >= N:
            continue
        sig = sig[:N - i]
        L[i:i + len(sig)] += sig * gain * (1 - pan) ** .5
        R[i:i + len(sig)] += sig * gain * (1 + pan) ** .5
    if reverb:
        L = L + verb(L, 1)
        R = R + verb(R, 2)
    fade = np.ones(N)
    fo = min(N // 4, int(1.5 * SR))
    fi = min(N // 4, int(.3 * SR))
    fade[-fo:] = np.linspace(1, 0, fo)
    fade[:fi] = np.linspace(0, 1, fi)
    st = np.stack([L * fade, R * fade], 1)
    peak = np.max(np.abs(st)) or 1.0
    st = np.tanh(st / (peak / 1.1) * 1.1)
    st /= (np.max(np.abs(st)) or 1.0) / 0.89
    return st


def write_wav(path, st):
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((st * 32767).astype("<i2").tobytes())


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("events", help="events.json written by `canvas-film render`")
    ap.add_argument("--out", default="score.wav")
    ap.add_argument("--dur", type=float, default=None, help="film length in seconds (default: derived from the cues)")
    ap.add_argument("--seed", type=int, default=6)
    a = ap.parse_args()
    with open(a.events, encoding="utf-8") as f:
        ev = json.load(f)
    st = render(ev, a.dur, a.seed)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    write_wav(a.out, st)
    print("score ok", len(ev), "cues ->", a.out)


if __name__ == "__main__":
    main()
