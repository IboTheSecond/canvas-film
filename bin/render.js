#!/usr/bin/env node
// canvas-film render film.html --out out.mp4 [--fps 30] [--size 1920x1040] [--stills 1.5,20] [--crf 17] [--events events.json] [--data art.json] [--chrome path]
// The page must set window.render(t), window.DUR (seconds), window.EVENTS (cue list) and window.ready (lib/shots.js: film(...).expose()).
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { loadPlaywright, parseArgs, openPage } = require('./_shared.js');
const argv = process.argv.slice(2); if (argv[0] === 'render') argv.shift();
const { pos, opt } = parseArgs(argv);
if (!pos[0]) { console.error('usage: canvas-film render film.html --out out.mp4 [--fps 30] [--size 1920x1040] [--stills 1.5,20]'); process.exit(2); }

(async () => {
  const pw = loadPlaywright(), fps = +(opt.fps || 30), out = path.resolve(opt.out || 'out.mp4');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const { browser, page, errs } = await openPage(pw, pos[0], opt);
  if (errs.length) { console.error(JSON.stringify(errs, null, 1)); await browser.close(); process.exit(1); }
  const dur = await page.evaluate(() => window.DUR);
  const eventsPath = path.resolve(opt.events || path.join(path.dirname(out), 'events.json'));
  fs.writeFileSync(eventsPath, JSON.stringify(await page.evaluate(() => window.EVENTS || [])));
  const grab = async t => Buffer.from(await page.evaluate(t => { window.render(t); return document.getElementById('c').toDataURL('image/jpeg', 0.95).split(',')[1]; }, t), 'base64');
  if (opt.stills) {
    for (const t of String(opt.stills).split(',').map(Number)) fs.writeFileSync(path.join(path.dirname(out), 'still-' + t + '.jpg'), await grab(t));
    console.log('stills ok, page errors:', JSON.stringify(errs)); await browser.close(); return;
  }
  const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', String(opt.preset || 'medium'), '-crf', String(opt.crf || 17), '-pix_fmt', 'yuv420p', out];
  const ff = spawn(process.env.FFMPEG || 'ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
  ff.on('error', e => { console.error('could not start ffmpeg:', e.message); process.exit(1); });
  const N = Math.round(dur * fps), t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const buf = await grab(i / fps); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 60 === 0) console.log('frame', i, '/', N);
  }
  ff.stdin.end(); const code = await new Promise(r => ff.on('close', r));
  console.log('ffmpeg exit ' + code + ', ' + N + ' frames in ' + ((Date.now() - t0) / 1000).toFixed(1) + 's, page errors ' + JSON.stringify(errs));
  console.log('video:', out, '\ncues :', eventsPath);
  await browser.close(); process.exit(code || (errs.length ? 1 : 0));
})().catch(e => { console.error(e.message || e); process.exit(1); });
