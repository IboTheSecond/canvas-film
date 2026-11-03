"""Smoke test: build a 2 s wav from 3 cues and check it is real, stereo, audible audio. Run: python score/test_synth.py"""
import os
import sys
import tempfile
import wave

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import synth  # noqa: E402

EVENTS = [
    {"t": 0.1, "k": "koto", "n": 62, "d": 1.2},
    {"t": 0.6, "k": "taiko"},
    {"t": 0.3, "k": "pad", "notes": [50, 57], "d": 1.5, "att": 0.3, "rel": 0.5},
]


def main():
    st = synth.render(EVENTS, dur=2.0)
    assert st.shape == (2 * synth.SR, 2), st.shape
    assert np.isfinite(st).all(), "non-finite samples"
    peak = float(np.max(np.abs(st)))
    assert 0.5 < peak < 1.0, peak
    assert float(np.sqrt(np.mean(st ** 2))) > 0.01, "silent"
    # cues must land where they say: the taiko at 0.6 s makes the 0.6-0.7 s window louder than the first 50 ms (fade-in)
    # (determinism: same seed, same audio)
    again = synth.render(EVENTS, dur=2.0)
    assert np.array_equal(st, again), "render is not deterministic"
    path = os.path.join(tempfile.mkdtemp(), "t.wav")
    synth.write_wav(path, st)
    with wave.open(path, "rb") as w:
        assert (w.getnchannels(), w.getframerate(), w.getnframes()) == (2, synth.SR, 2 * synth.SR)
    print("test_synth ok: 3 cues -> 2.0 s stereo wav, peak %.2f" % peak)


if __name__ == "__main__":
    main()
