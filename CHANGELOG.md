# Changelog

## 0.1.1

- Mascot: moss-covered stone camel mark (`assets/camel.svg`, site favicon and header mark).
- Soft link to https://hartiilabs.com/build in the site footer and README.
- README rewritten for any web3 dev (Quai as showcase), live demo link https://film.hartii.org, footer links to the GitHub repo.
- `rig.presets.makeCamel({ red })` preset option; camel-keeper uses the film's original red [255,45,74]. Site keeps #e5322d.
- Added `.gitattributes` (`* text=auto eol=lf`).
## 0.1.0

First public cut, extracted from the Hartii Gallery film pipeline.

- `lib/core.js`: cel shading, palettes, sky, moon, clouds, dunes, mist, post pass, titles, easing.
- `lib/rig.js`: two-bone IK quadruped rig with a camel preset and decoration hooks.
- `lib/shots.js`: shot scheduler with crossfades and a merged, sorted cue list.
- `bin/`: `render` (headless Chromium to ffmpeg), `errs` (page error probe), `mux` (audio and video).
- `score/synth.py`: numpy-only synth driven by `events.json`.
- Examples: `minimal`, `camel-keeper`. Site: live in-browser demo.
