#!/usr/bin/env node
// canvas-film <render|errs|mux> ...
const path = require('path');
const cmd = process.argv[2], rest = process.argv.slice(3);
const map = { render: './render.js', errs: './errs.js', mux: './mux.js' };
if (!map[cmd]) {
  console.error('usage: canvas-film <render|errs|mux> [args]\n  render film.html --out out.mp4 [--fps 30] [--size 1920x1040] [--stills 1.5,20]\n  errs   film.html [--at 1,5,10]\n  mux    video.mp4 score.wav --out final.mp4');
  process.exit(cmd ? 2 : 0);
}
process.argv = [process.argv[0], path.join(__dirname, map[cmd]), ...rest];
require(map[cmd]);
