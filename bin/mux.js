#!/usr/bin/env node
// canvas-film mux video.mp4 score.wav --out final.mp4  : copy the video stream, encode the score as AAC.
const { spawnSync } = require('child_process'), path = require('path');
const { parseArgs } = require('./_shared.js');
const argv = process.argv.slice(2); if (argv[0] === 'mux') argv.shift();
const { pos, opt } = parseArgs(argv);
if (pos.length < 2) { console.error('usage: canvas-film mux video.mp4 score.wav --out final.mp4'); process.exit(2); }
const out = path.resolve(opt.out || 'final.mp4');
const r = spawnSync(process.env.FFMPEG || 'ffmpeg', ['-y', '-loglevel', 'error', '-i', pos[0], '-i', pos[1], '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', String(opt.abr || '192k'), '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' });
if (r.error) { console.error('could not start ffmpeg:', r.error.message); process.exit(1); }
if (r.status === 0) console.log('muxed ->', out);
process.exit(r.status === null ? 1 : r.status);
