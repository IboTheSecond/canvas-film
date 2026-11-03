<img src="assets/camel.svg" width="80">

# canvas-film

Write a short film in JavaScript: canvas frames in, MP4 with a synthesized score out.

Each shot is a function `draw(t)`. A headless Chromium steps it frame by frame, ffmpeg encodes the frames, and a numpy synth turns your cue list into a score. No editor, no assets, no build step. MIT. It has nothing to do with blockchains: it is a general-purpose tool for making short films in code.

Live demo: https://film.hartii.org (the minimal example, running in your browser). The full 60 s film this came from stays at https://hartii-film.pages.dev for now.

## Quickstart

Needs Node 18+, Python 3 with numpy, ffmpeg on PATH, and a Chromium.

```sh
npm i
python -m pip install numpy
npx playwright install chromium        # or: set CHROME_PATH to any chrome/chromium executable
```

Render the 8 s minimal example, then the 12 s camel excerpt, then add the score:

```sh
npm run example:minimal                # examples/minimal/out/minimal.mp4 + events.json
npm run example:camel                  # 15 fps preview, about a minute; use --fps 30 for the final
python score/synth.py examples/camel-keeper/out/events.json --out examples/camel-keeper/out/score.wav
npx canvas-film mux examples/camel-keeper/out/camel.mp4 examples/camel-keeper/out/score.wav --out camel-final.mp4
```

CLI:

```
canvas-film render film.html --out out.mp4 --fps 30 --size 1920x1040 --stills 1.5,20
canvas-film errs   film.html --at 1,5,10     # prints page errors, exit 1 if any
canvas-film mux    video.mp4 score.wav --out final.mp4
```

`--stills` writes JPEGs of those times instead of a video. `--data file.json` exposes a JSON file as `window.DATA` (optional hook for art or text your film reads). `--chrome path` overrides the Chromium lookup.

## The shot-list model

```js
const f = CanvasFilm.film([
  { dur: 7, fade: 1.5, draw: night },   // fade = crossfade seconds overlapping the next shot
  { dur: 6.5, draw: dawn, cues: [{ t: 0.2, k: 'bell' }] },   // cue times are local to the shot
], { events: [{ t: 0, k: 'wind', d: 12 }], post: t => ({ bloom: .4 }) });
f.expose();   // sets window.render(t), DUR, EVENTS, ready: the contract `canvas-film render` uses
```

A shot starts when the previous one ends minus the previous shot's `fade`. `draw(t, lt, u)` gets film time, shot time and shot progress 0..1. During a crossfade both shots draw and are blended. `f.duration` is the end of the last shot and `f.events` is the merged cue list, sorted by time.

## Cel shading

`cel(path, lit, shade, dx, dy)` fills a shape in the lit colour, then fills an offset copy of the same shape in a mid and a shade colour, clipped to the original. The offset is the light direction, so every shape gets a flat anime-style shadow band for free.

```js
const p = core.pal(0.7);                       // palette for time of day 0..1
const hill = new Path2D(); hill.arc(0, 0, 120, Math.PI, 0);
core.cel(hill, p.sandLit, p.sand, -30, 18);    // lit, shade, light offset
```

`core.post(t, {bloom, paper, vig})` then adds bloom, paper texture, film grain and a vignette over the finished frame. `lib/rig.js` builds on this: a two-bone IK quadruped whose legs, neck and head are all cel-shaded; `rig.presets.camel` is the example, and `o.decorate` hooks let you pin your own art to it.

## Score events model

Your film's cue list is plain JSON, and `score/synth.py` reads it:

```json
[{ "t": 1.5, "k": "koto", "n": 62 }, { "t": 3, "k": "pad", "notes": [50, 57, 62], "d": 3.4 }, { "t": 6, "k": "taiko" }]
```

`t` is seconds, `k` is the instrument. Built in: koto, shaku, pad, choir, taiko, boom, heart, rumble, wind, whoosh, step, foot, bell, shimmer, flutter. Any cue accepts `g` (gain), `pan` and `d` (duration). Add instruments with `@instrument("name")` in Python. Output is deterministic for a given `--seed`.

## Tests

```sh
npm test                    # scheduler timing, palette, easing, cue order
python score/test_synth.py  # builds a 2 s wav from 3 cues
```

## Layout

`lib/` core, rig, shots. `bin/` CLI. `score/` synth. `examples/` minimal and camel-keeper. `site/` the project page (run `npm run site:sync` after changing `lib/`).

Built by Hartii Labs.

Built by Hartii Labs. Want it built for you? https://hartiilabs.com/build
