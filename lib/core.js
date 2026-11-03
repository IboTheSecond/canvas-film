// canvas-film core: painterly cel engine. Pure canvas, no generated media.
// Works as a browser <script> (window.CanvasFilm.core) and as a CommonJS module (pure helpers only; drawing needs a canvas).
(function (root) {
  'use strict';
  // ---------- state: set once by setup(), the active context can be swapped for crossfade buffers
  let W = 1920, H = 1040, MAIN = null, cx = null, cv = null;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ---------- easing + math
  const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const io = x => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const ease = x => { x = cl(x); return x * x * (3 - 2 * x); };
  const out = x => 1 - Math.pow(1 - cl(x), 3);
  const easing = { cl, lerp, sm, io, ease, out };
  const hash = (a, b = 0, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, s = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i, s), hash(i + 1, s), u); };
  const fbm = (x, s = 0) => vn(x, s) * .5 + vn(x * 2.1, s + 7) * .25 + vn(x * 4.3, s + 13) * .125 + vn(x * 8.7, s + 29) * .0625;

  // ---------- palette: three stops (night -> predawn -> dawn) interpolated by time of day 0..1
  const DAWN = [
    { skyT: [6, 6, 14], skyM: [18, 14, 30], skyB: [46, 20, 34], sun: [255, 60, 80], sunA: 0, shade: [12, 10, 22], lit: [64, 60, 96], rim: [255, 54, 80], mist: [44, 34, 66], sand: [22, 18, 32], sandLit: [56, 44, 74], moss: [24, 44, 50], mossLit: [52, 86, 86], stone: [40, 36, 58], stoneLit: [84, 80, 116], cloud: [30, 26, 50], cloudLit: [70, 58, 96], star: 1 },
    { skyT: [40, 40, 96], skyM: [140, 74, 120], skyB: [255, 128, 104], sun: [255, 150, 110], sunA: .55, shade: [58, 36, 70], lit: [228, 146, 138], rim: [255, 170, 130], mist: [214, 132, 146], sand: [104, 58, 78], sandLit: [226, 136, 118], moss: [56, 86, 70], mossLit: [146, 166, 108], stone: [96, 70, 96], stoneLit: [218, 156, 146], cloud: [146, 90, 136], cloudLit: [255, 186, 166], star: .2 },
    { skyT: [108, 148, 196], skyM: [246, 200, 146], skyB: [255, 230, 176], sun: [255, 246, 212], sunA: 1, shade: [132, 92, 104], lit: [255, 226, 176], rim: [255, 248, 218], mist: [255, 228, 190], sand: [192, 128, 90], sandLit: [252, 206, 142], moss: [88, 124, 68], mossLit: [194, 206, 110], stone: [148, 114, 108], stoneLit: [250, 214, 170], cloud: [232, 174, 148], cloudLit: [255, 242, 216], star: 0 }];
  let STOPS = DAWN;
  // pal(tod, stops?) -> palette object; every key of a stop is interpolated (arrays per channel, numbers directly).
  function pal(tod, stops) {
    const S = stops || STOPS, n = S.length - 1; tod = cl(tod);
    const f = tod * n, i = Math.min(n - 1, Math.floor(f)), k = f - i, a = S[i], b = S[i + 1], o = {};
    for (const key in a) o[key] = Array.isArray(a[key]) ? a[key].map((v, j) => lerp(v, b[key][j], k)) : lerp(a[key], b[key], k);
    o.tod = tod; return o;
  }
  pal.stops = () => STOPS;
  pal.set = s => { STOPS = s && s.length >= 2 ? s : DAWN; };
  pal.DAWN = DAWN;
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mixc = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  const RED = [229, 50, 45], CRIM = [150, 22, 40], GOLD = [242, 200, 121];

  // ---------- setup / context
  // setup(canvas, {width, height}): size comes from options, then window.CF_SIZE (set by the render CLI), then the canvas itself.
  function setup(canvas, o = {}) {
    const sz = (typeof window !== 'undefined' && window.CF_SIZE) || [];
    W = o.width || sz[0] || canvas.width; H = o.height || sz[1] || canvas.height;
    canvas.width = W; canvas.height = H; cv = canvas; MAIN = cx = canvas.getContext('2d');
    PAPER_C = SMALL = null; return { W, H, ctx: MAIN };
  }
  const ctx = () => cx;
  const setCtx = c => { cx = c || MAIN; return cx; };
  const canvas = () => cv;

  // ---------- cel fill: lit body, mid band, shade band produced by offset copies of the same shape
  function cel(path, lit, shade, dx, dy, { a = 1, mid = true } = {}) {
    cx.save(); cx.globalAlpha *= a; cx.fillStyle = rgb(lit); cx.fill(path); cx.clip(path);
    if (mid) { cx.save(); cx.translate(dx * .45, dy * .45); cx.fillStyle = rgb(mixc(lit, shade, .5)); cx.fill(path); cx.restore(); }
    cx.translate(dx, dy); cx.fillStyle = rgb(shade); cx.fill(path); cx.restore();
  }
  function blobPath(circles) { const p = new Path2D(); for (const [x, y, r] of circles) { p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2); } return p; }
  const CACHE = new Map();
  const cached = (k, f) => { if (!CACHE.has(k)) CACHE.set(k, f()); return CACHE.get(k); };

  // ---------- sky
  function sky(p, hz, sun, t) {
    const g = cx.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, rgb(p.skyT)); g.addColorStop(.62, rgb(p.skyM)); g.addColorStop(1, rgb(p.skyB));
    cx.fillStyle = g; cx.fillRect(-50, -50, W + 100, hz + 50); cx.fillStyle = rgb(p.skyB); cx.fillRect(-50, hz, W + 100, H - hz + 50);
    if (p.star > .01) { for (let i = 0; i < 260; i++) { const x = hash(i, 1) * W, y = hash(i, 2) * hz * .85, tw = .5 + .5 * Math.sin(t * (1 + hash(i, 3) * 3) + i), r = hash(i, 4) < .06 ? 2 : 1.1; cx.fillStyle = `rgba(255,236,240,${p.star * (.25 + .6 * tw) * (1 - y / hz)})`; cx.fillRect(x, y, r, r); } }
    if (sun) {
      const [sx, sy, sr] = sun, a = p.sunA;
      if (a > .01) {
        const gg = cx.createRadialGradient(sx, sy, 0, sx, sy, sr * 9); gg.addColorStop(0, rgb(p.sun, .75 * a)); gg.addColorStop(.25, rgb(p.sun, .25 * a)); gg.addColorStop(1, rgb(p.sun, 0));
        cx.fillStyle = gg; cx.fillRect(sx - sr * 9, sy - sr * 9, sr * 18, sr * 18);
        cx.fillStyle = rgb(mixc(p.sun, [255, 255, 255], .5), a); cx.beginPath(); cx.arc(sx, sy, sr, 0, 7); cx.fill();
      }
    }
  }
  function moon(x, y, r, a) {
    if (a < .01) return; cx.save(); cx.globalAlpha *= a;
    const g = cx.createRadialGradient(x, y, r * .8, x, y, r * 5); g.addColorStop(0, 'rgba(255,90,110,.18)'); g.addColorStop(1, 'rgba(255,90,110,0)'); cx.fillStyle = g; cx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
    cx.fillStyle = '#ffe6e0'; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); cx.globalCompositeOperation = 'destination-out'; cx.beginPath(); cx.arc(x + r * .42, y - r * .2, r * .92, 0, 7); cx.fill(); cx.restore();
  }
  function rays(sx, sy, p, t, a = 1, n = 14, len = 2400) {
    if (p.sunA * a < .01) return; cx.save(); cx.globalCompositeOperation = 'screen';
    const g = cx.createRadialGradient(sx, sy, 0, sx, sy, len); g.addColorStop(0, rgb(p.sun, .32 * a * p.sunA)); g.addColorStop(.5, rgb(p.sun, .1 * a * p.sunA)); g.addColorStop(1, rgb(p.sun, 0)); cx.fillStyle = g;
    cx.beginPath(); for (let i = 0; i < n; i++) { const ang = Math.PI * (.05 + .9 * (i + .5) / n) + Math.sin(t * .15 + i * 1.7) * .03, w = .012 + hash(i, 9) * .03; cx.moveTo(sx, sy); cx.lineTo(sx + Math.cos(ang - w) * len, sy + Math.sin(ang - w) * len); cx.lineTo(sx + Math.cos(ang + w) * len, sy + Math.sin(ang + w) * len); cx.closePath(); }
    cx.fill(); cx.restore();
  }

  // ---------- anime cloud banks: flat bottoms, lit crowns, shaded undersides
  function cloudPath(seed, w, h) {
    return cached('c' + seed + '_' + w + '_' + h, () => {
      const n = 9 + Math.floor(w / 90), cs = [];
      for (let i = 0; i < n; i++) { const u = .04 + .92 * i / (n - 1), env = 1 - Math.pow(Math.abs(u * 2 - 1), 2.2) * .55, r = Math.max(w / (n - 1) * .75, h * (.3 + .4 * hash(seed, i)) * env); cs.push([u * w, -r * .55 - h * .08 * hash(seed, i, 2), r]); }
      for (let i = 0; i < n * .6; i++) { const u = .15 + .7 * hash(seed, i, 5), env = 1 - Math.pow(Math.abs(u * 2 - 1), 2) * .8; const r = h * (.35 + .35 * hash(seed, i, 6)) * env; cs.push([u * w, -h * .35 - r * .4, r]); }
      const b = blobPath(cs), clip = new Path2D(); clip.rect(-h, -h * 3, w + 2 * h, h * 3 + h * .06);
      return { body: b, clip };
    });
  }
  function cloud(x, y, w, h, seed, p, { a = 1, lit = null, shade = null } = {}) {
    const c = cloudPath(seed, Math.round(w), Math.round(h)); cx.save(); cx.translate(x, y); cx.clip(c.clip);
    cel(c.body, lit || p.cloudLit, shade || p.cloud, -h * .06, h * .3, { a }); cx.restore();
  }

  // ---------- dunes: noise ridges with lit windward faces
  function dunePath(seed, y0, amp, freq, x0 = -200, x1 = W + 200, step = 12) {
    return cached('d' + seed + '_' + y0 + '_' + amp + '_' + freq + '_' + x0 + '_' + x1 + '_' + H, () => {
      const p = new Path2D(); p.moveTo(x0, H + 400);
      for (let x = x0; x <= x1; x += step) { const v = fbm(x * freq, seed), ridge = 1 - Math.abs(v * 2 - 1); p.lineTo(x, y0 - amp * (v * .55 + ridge * .45)); }
      p.lineTo(x1, H + 400); p.closePath(); return p;
    });
  }
  function dune(seed, y0, amp, freq, p, depth, { sunDir = 1, x0, x1 } = {}) {
    const path = dunePath(seed, y0, amp, freq, x0, x1), haze = depth;
    const lit = mixc(p.sandLit, p.mist, haze * .7), sh = mixc(p.sand, p.mist, haze * .6);
    cel(path, lit, sh, -sunDir * 46 * (1 - depth * .5), 22, { mid: true });
  }

  // ---------- sprites: soft mist puff, glow
  const MISTS = () => cached('mistsprite', () => { const c = mk(512, 160), g = c.getContext('2d'), gr = g.createRadialGradient(256, 80, 0, 256, 80, 256); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(.5, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.setTransform(1, 0, 0, 160 / 512, 0, 80 - 80 * 160 / 512); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); return c; });
  const tinted = (sprite, col) => cached('t' + sprite.width + col.map(v => v | 0).join(','), () => { const c = mk(sprite.width, sprite.height), g = c.getContext('2d'); g.drawImage(sprite, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = rgb(col); g.fillRect(0, 0, c.width, c.height); return c; });
  function mist(y, p, t, { a = .6, n = 9, seed = 1, speed = 20, h = 160, wmul = 1 } = {}) {
    const col = p.mist.map(v => Math.round(v / 8) * 8), spr = tinted(MISTS(), col);
    cx.save(); cx.globalAlpha *= a;
    for (let i = 0; i < n; i++) { const w = (700 + 600 * hash(seed, i)) * wmul, x = ((hash(seed, i, 2) * (W + w) + t * speed * (.6 + hash(seed, i, 3))) % (W + w)) - w, yy = y + (hash(seed, i, 4) - .5) * h; cx.drawImage(spr, x, yy - h * .5, w, h); }
    cx.restore();
  }
  function glow(x, y, r, col, a = 1) {
    if (a < .01) return; cx.save(); cx.globalCompositeOperation = 'screen';
    const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgb(col, .9 * a)); g.addColorStop(.25, rgb(col, .35 * a)); g.addColorStop(1, rgb(col, 0)); cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2); cx.restore();
  }

  // ---------- paper lantern on a pole
  function lantern(x, y, s, t, seed, a = 1, pole = true) {
    const sw = Math.sin(t * 1.3 + seed) * .06;
    cx.save(); cx.globalAlpha *= a; cx.translate(x, y);
    if (pole) { cx.strokeStyle = 'rgba(10,6,10,.9)'; cx.lineWidth = s * .06; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(0, -s * 2.2); cx.lineTo(s * .35, -s * 2.2); cx.stroke(); cx.translate(s * .35, -s * 2.2); }
    cx.rotate(sw); cx.strokeStyle = 'rgba(10,6,10,.9)'; cx.lineWidth = s * .03; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(0, s * .2); cx.stroke();
    const fl = .85 + .15 * Math.sin(t * 9 + seed * 3) * Math.sin(t * 5.3 + seed);
    cx.fillStyle = `rgb(${210 + 45 * fl | 0},${40 + 30 * fl | 0},${50 + 20 * fl | 0})`; cx.beginPath(); cx.ellipse(0, s * .55, s * .26, s * .36, 0, 0, 7); cx.fill();
    cx.fillStyle = '#1a0a0e'; cx.fillRect(-s * .14, s * .16, s * .28, s * .06); cx.fillRect(-s * .14, s * .88, s * .28, s * .06);
    cx.restore();
    const gx = x + (pole ? s * .35 : 0) + Math.sin(sw) * -s * .55, gy = y - (pole ? s * 2.2 : 0) + s * .55;
    glow(gx, gy, s * 3.2, [255, 60, 70], .7 * a * fl);
  }

  // ---------- grass, birds, motes
  function grass(y, p, t, { n = 140, h = 90, seed = 3, col = null, x0 = -40, x1 = W + 40, a = 1 } = {}) {
    cx.save(); cx.globalAlpha *= a; cx.strokeStyle = rgb(col || p.shade); cx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = lerp(x0, x1, hash(seed, i)), hh = h * (.4 + .8 * hash(seed, i, 2)), sw = Math.sin(t * 1.4 + x * .01 + hash(seed, i, 3) * 3) * hh * .18 + hh * .1;
      cx.lineWidth = 2 + 3 * hash(seed, i, 4); cx.beginPath(); cx.moveTo(x, y + 6); cx.quadraticCurveTo(x + sw * .3, y - hh * .6, x + sw, y - hh); cx.stroke();
    }
    cx.restore();
  }
  function birds(x0, y0, t, { n = 12, seed = 5, s = 14, vx = 220, vy = -40, col = [20, 16, 24], a = 1, spread = 160 } = {}) {
    cx.save(); cx.globalAlpha *= a; cx.strokeStyle = rgb(col); cx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const tt = t - hash(seed, i, 7) * .4; if (tt < 0) continue;
      const x = x0 + vx * tt + (hash(seed, i) - .5) * spread * 1.6, y = y0 + vy * tt + (hash(seed, i, 2) - .5) * spread + Math.sin(tt * 2 + i) * 8, f = Math.sin(tt * 14 + i * 1.3), ss = s * (.7 + .5 * hash(seed, i, 3));
      cx.lineWidth = Math.max(1.4, ss * .16); cx.beginPath(); cx.moveTo(x - ss, y - f * ss * .6); cx.quadraticCurveTo(x - ss * .4, y - ss * .2, x, y); cx.quadraticCurveTo(x + ss * .4, y - ss * .2, x + ss, y - f * ss * .6); cx.stroke();
    }
    cx.restore();
  }
  function motes(t, p, { n = 70, seed = 9, col = null, a = 1, r = 2.4, area = null, rise = 12 } = {}) {
    const [ax, ay, aw, ah] = area || [0, 0, W, H]; cx.save(); cx.globalCompositeOperation = 'screen';
    for (let i = 0; i < n; i++) {
      const x = ax + ((hash(seed, i) * aw + Math.sin(t * .4 + i) * 30 + t * 8) % aw), y = ay + ((hash(seed, i, 2) * ah - t * rise * (.5 + hash(seed, i, 3))) % ah + ah) % ah, tw = .5 + .5 * Math.sin(t * 2.3 + i * 2.1);
      cx.fillStyle = rgb(col || p.sun, a * tw * .9); cx.beginPath(); cx.arc(x, y, r * (.5 + hash(seed, i, 4)), 0, 7); cx.fill();
    }
    cx.restore();
  }

  // ---------- post: bloom, paper texture, grain, vignette
  let SMALL = null, PAPER_C = null;
  const smallBuf = () => SMALL || (SMALL = mk(Math.round(W / 4), Math.round(H / 4)));
  const paper = () => PAPER_C || (PAPER_C = (() => {
    const c = mk(W, H), g = c.getContext('2d'); g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, W, H);
    const k = (W * H) / (1920 * 1040);
    for (let i = 0; i < 9000 * k; i++) { const x = hash(i, 11) * W, y = hash(i, 12) * H, l = 6 + hash(i, 13) * 30, an = hash(i, 14) * 6.28, v = 100 + hash(i, 15) * 56 | 0; g.strokeStyle = `rgba(${v},${v},${v},.35)`; g.lineWidth = .6 + hash(i, 16); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); g.stroke(); }
    for (let i = 0; i < 2600 * k; i++) { const x = hash(i, 31) * W, y = hash(i, 32) * H, l = 40 + hash(i, 33) * 160, an = (hash(i, 34) - .5) * .5, v = hash(i, 35) < .5 ? 96 : 160; g.strokeStyle = `rgba(${v},${v},${v},${.05 + .08 * hash(i, 36)})`; g.lineWidth = 3 + hash(i, 37) * 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * .5, y + Math.sin(an) * l * .5 + 6, x + Math.cos(an) * l, y + Math.sin(an) * l); g.stroke(); }
    for (let i = 0; i < 260 * k; i++) { const x = hash(i, 21) * W, y = hash(i, 22) * H, r = 30 + hash(i, 23) * 160, v = 112 + hash(i, 24) * 32 | 0, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${v},${v},${v},.35)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    return c;
  })());
  function post(t, { bloom = .4, paper: pa = .2, vig = .55, grain = 1400 } = {}) {
    cx = MAIN; cx.setTransform(1, 0, 0, 1, 0, 0);
    const sb = smallBuf(), sg = sb.getContext('2d');
    sg.globalCompositeOperation = 'copy'; sg.filter = 'brightness(.75) contrast(2.4) blur(7px)'; sg.drawImage(cv, 0, 0, sb.width, sb.height); sg.filter = 'none';
    cx.save(); cx.globalCompositeOperation = 'screen'; cx.globalAlpha = bloom; cx.drawImage(sb, 0, 0, W, H); cx.restore();
    cx.save(); cx.globalCompositeOperation = 'overlay'; cx.globalAlpha = pa; cx.drawImage(paper(), 0, 0); cx.restore();
    const g = cx.createRadialGradient(W / 2, H / 2, H * .38, W / 2, H / 2, H * 1.05); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(8,4,8,${vig})`); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    let s = Math.floor(t * 24) * 7919 + 13; cx.fillStyle = 'rgba(255,244,236,.035)';
    for (let i = 0; i < grain; i++) { s = (s * 16807) % 2147483647; const x = s / 2147483647 * W; s = (s * 16807) % 2147483647; cx.fillRect(x, s / 2147483647 * H, 1.5, 1.5); }
  }

  // ---------- film text: wide-tracked serif, soft shadow
  function title(s, x, y, { sz = 64, a = 1, ls = 18, c = '#f6ecdc', it = false, w = 500, al = 'center', f = 'Georgia,serif' } = {}) {
    if (a < .01) return; cx.save(); cx.globalAlpha *= a; cx.font = `${it ? 'italic ' : ''}${w} ${sz}px ${f}`; cx.textAlign = al; if ('letterSpacing' in cx) cx.letterSpacing = ls + 'px';
    cx.shadowColor = 'rgba(0,0,0,.55)'; cx.shadowBlur = sz * .5; cx.fillStyle = c; cx.fillText(s, x, y); cx.restore();
  }

  const core = {
    setup, ctx, setCtx, canvas, mk, easing, cl, lerp, sm, io, ease, out, hash, vn, fbm, pal, rgb, mixc, RED, CRIM, GOLD,
    cel, blobPath, cached, sky, moon, rays, cloud, dune, mist, glow, tinted, mistSprite: MISTS, lantern, grass, birds, motes, post, title,
    get W() { return W; }, get H() { return H; },
  };
  root.CanvasFilm = root.CanvasFilm || {}; root.CanvasFilm.core = core;
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
})(typeof window !== 'undefined' ? window : globalThis);
