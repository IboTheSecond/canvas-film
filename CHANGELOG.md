# Changelog

## 0.1.0

First public cut, extracted from the Hartii Gallery film pipeline.

- `lib/core.js`: cel shading, palettes, sky, moon, clouds, dunes, mist, post pass, titles, easing.
- `lib/rig.js`: two-bone IK quadruped rig with a camel preset and decoration hooks.
- `lib/shots.js`: shot scheduler with crossfades and a merged, sorted cue list.
- `bin/`: `render` (headless Chromium to ffmpeg), `errs` (page error probe), `mux` (audio and video).
- `score/synth.py`: numpy-only synth driven by `events.json`.
- Examples: `minimal`, `camel-keeper`. Site: live in-browser demo.
