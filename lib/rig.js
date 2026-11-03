// canvas-film rig: a two-bone IK quadruped (bent legs, Bezier neck, tilting head, cel-shaded) with a preset system.
//   const Camel = CanvasFilm.rig.quadruped(CanvasFilm.rig.presets.camel);
//   custom accent red: CanvasFilm.rig.quadruped(CanvasFilm.rig.presets.makeCamel({ red: [255, 45, 74] }))
//   const r = Camel.draw({ p, t, x, y, s, face: 1, hind: 0..1, front: 0..1, neck: 0..1, eye: 0..1, walk: 0..1, ph });
// Units: 1 = body length scale, origin on the ground under the body, up is negative y.
// hind/front: 0 = lying, 1 = standing. neck: 0 = resting forward, 1 = raised. Gait is a pace (same-side legs together).
(function (root) {
  'use strict';
  const core = (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('./core.js') : root.CanvasFilm.core;
  const { cl, lerp, ease, hash, rgb, mixc, cel, blobPath, glow, tinted, mistSprite, RED, CRIM, GOLD } = core;

  function addPoly(path, pts) {
    let a = 0; for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; a += x1 * y2 - x2 * y1; }
    if (a < 0) pts = pts.slice().reverse(); path.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]); path.closePath();
  }
  function capsule(path, ax, ay, ra, bx, by, rb) {
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1e-6, nx = -dy / d, ny = dx / d;
    addPoly(path, [[ax + nx * ra, ay + ny * ra], [bx + nx * rb, by + ny * rb], [bx - nx * rb, by - ny * rb], [ax - nx * ra, ay - ny * ra]]);
    path.moveTo(ax + ra, ay); path.arc(ax, ay, ra, 0, Math.PI * 2); path.moveTo(bx + rb, by); path.arc(bx, by, rb, 0, Math.PI * 2);
  }
  // two-bone IK: hip (hx,hy) toward foot (fx,fy) with bone lengths l1,l2; bend = +-1 picks the knee side. Pure math, no canvas.
  function ik(hx, hy, fx, fy, l1, l2, bend) {
    const dx = fx - hx, dy = fy - hy; let d = Math.hypot(dx, dy); d = cl(d, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
    const a = Math.atan2(dy, dx), b = Math.acos(cl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), ka = a + bend * b;
    return { kx: hx + Math.cos(ka) * l1, ky: hy + Math.sin(ka) * l1, fx: hx + Math.cos(a) * d, fy: hy + Math.sin(a) * d };
  }

  // ---------- camel preset: a colossal stone camel overgrown with moss, a saddle cloth and a little shrine
  // makeCamel({ red: [r,g,b] }) lets a film pick its own accent red; the default is core.RED.
  const makeCamel = (opts = {}) => {
    const RED = opts.red || core.RED;
    const TOP = [[-.6, -.1], [-.52, -.28], [-.4, -.42], [-.27, -.52], [-.14, -.6], [0, -.63], [.12, -.58], [.22, -.47], [.32, -.37], [.44, -.3], [.54, -.2]];
    const TREES = [{ x: -.3, y: -.5, h: .36 }, { x: .15, y: -.56, h: .26 }, { x: -.53, y: -.24, h: .2 }];
    const ROCKS = [[-.45, -.4, .07], [.3, -.38, .05], [.05, -.62, .045]];
    const VINES = Array.from({ length: 16 }, (_, i) => ({ x: -.45 + .9 * hash(i, 61), y: .2 + .05 * hash(i, 62), l: .06 + .2 * hash(i, 63) }));
    let S = null;
    function build() { // shapes need Path2D, so they are built on first draw, once
      if (S) return S;
      const BODY = new Path2D(); BODY.moveTo(-.62, 0);
      BODY.bezierCurveTo(-.66, -.22, -.45, -.42, -.25, -.52); BODY.bezierCurveTo(-.12, -.68, .1, -.68, .2, -.48); BODY.bezierCurveTo(.3, -.32, .45, -.32, .56, -.2);
      BODY.bezierCurveTo(.64, -.08, .62, .12, .5, .2); BODY.bezierCurveTo(.25, .3, -.25, .3, -.45, .22); BODY.bezierCurveTo(-.58, .18, -.63, .1, -.62, 0); BODY.closePath();
      const HEAD = new Path2D(); HEAD.moveTo(-.06, -.06);
      HEAD.bezierCurveTo(-.04, -.13, .08, -.15, .17, -.11); HEAD.bezierCurveTo(.24, -.08, .32, -.07, .37, -.03); HEAD.bezierCurveTo(.41, 0, .40, .07, .35, .08);
      HEAD.bezierCurveTo(.28, .1, .2, .09, .12, .11); HEAD.bezierCurveTo(.04, .13, -.05, .1, -.07, .04); HEAD.closePath();
      const EAR = new Path2D(); EAR.moveTo(-.01, -.1); EAR.quadraticCurveTo(-.09, -.2, -.1, -.17); EAR.quadraticCurveTo(-.08, -.11, -.04, -.08); EAR.closePath();
      const mc = []; TOP.forEach(([x, y], i) => { for (let k = 0; k < 4; k++) mc.push([x + (hash(i, k, 1) - .5) * .12, y + (hash(i, k, 2) - .3) * .07, .035 + .05 * hash(i, k, 3)]); });
      const pc = []; for (let i = 0; i < 26; i++) pc.push([-.55 + 1.05 * hash(i, 41), -.45 + .55 * hash(i, 42) * hash(i, 43), .03 + .05 * hash(i, 44)]);
      const rocks = ROCKS.map(([x, y, r]) => blobPath([[x, y, r], [x + r * .7, y + r * .2, r * .7], [x - r * .6, y + r * .25, r * .6]]));
      const fol = TREES.map((tr, j) => { const cs = []; for (let k = 0; k < 7; k++) cs.push([(hash(j, k, 5) - .5) * tr.h * .7, -tr.h + (hash(j, k, 6) - .5) * tr.h * .45, tr.h * (.16 + .14 * hash(j, k, 7))]); return blobPath(cs); });
      return (S = { BODY, HEAD, EAR, MOSS: blobPath(mc), PATCH: blobPath(pc), rocks, fol });
    }
    function torii(cx, x, y, s) {
      cx.fillStyle = rgb(CRIM); cx.fillRect(x - s * .42, y - s, s * .07, s); cx.fillRect(x + s * .35, y - s, s * .07, s);
      cx.fillStyle = rgb(RED); cx.beginPath(); cx.moveTo(x - s * .62, y - s * 1.02); cx.quadraticCurveTo(x, y - s * .9, x + s * .62, y - s * 1.02); cx.lineTo(x + s * .58, y - s * .9); cx.quadraticCurveTo(x, y - s * .8, x - s * .58, y - s * .9); cx.closePath(); cx.fill();
      cx.fillRect(x - s * .48, y - s * .74, s * .96, s * .07);
    }
    return {
      build,
      // texture + moss patches, drawn clipped to the body (body space, already rotated)
      onBody(k) {
        const { cx, p, t, walk, L, stoneL, stoneS, farS } = k, { BODY, PATCH } = build();
        for (let i = 0; i < 70; i++) { const x = -.6 + 1.2 * hash(i, 71), y = -.6 + .85 * hash(i, 72); cx.fillStyle = hash(i, 73) < .5 ? rgb(stoneS, .35) : rgb(stoneL, .3); cx.beginPath(); cx.ellipse(x, y, .02 + .05 * hash(i, 74), .008 + .012 * hash(i, 75), hash(i, 76) * 3, 0, 7); cx.fill(); }
        cx.strokeStyle = rgb(farS, .45); cx.lineWidth = .006; for (let i = 0; i < 9; i++) { const x = -.5 + hash(i, 81), y = -.4 + .5 * hash(i, 82); cx.beginPath(); cx.moveTo(x, y); for (let q = 1; q < 5; q++) cx.lineTo(x + q * .03 * (hash(i, q, 83) - .3), y + q * .035); cx.stroke(); }
        cel(PATCH, p.mossLit, p.moss, L[0] * .4, L[1] * .5, { a: .9 });
      },
      // saddle cloth with tassels; `o.decorate(kit)` is the optional hook for anything you want pinned to the saddle (art, banners, ...)
      saddle(k) {
        const { cx, p, t, walk, L, o } = k;
        const c0 = new Path2D(); c0.moveTo(-.3, -.3); c0.quadraticCurveTo(-.05, -.4, .2, -.3); c0.quadraticCurveTo(.24, -.1, .22, .1);
        for (let q = 0; q <= 8; q++) { const x = .22 - q * .064, y = .1 + .07 * Math.sin(Math.PI * q / 8) + (q % 2 ? .03 : 0) + Math.sin(t * 1.6 + q) * .006 * (1 + walk); c0.lineTo(x, y); }
        c0.quadraticCurveTo(-.33, -.1, -.3, -.3); c0.closePath(); cel(c0, mixc(RED, p.lit, .2), mixc(CRIM, p.shade, .3), L[0] * .6, L[1] * .8);
        cx.strokeStyle = rgb(mixc(GOLD, p.lit, .2), .85); cx.lineWidth = .012; cx.beginPath(); cx.moveTo(-.29, -.26); cx.quadraticCurveTo(-.05, -.36, .2, -.26); cx.stroke();
        cx.beginPath(); cx.moveTo(-.3, .06); cx.quadraticCurveTo(-.04, .2, .22, .05); cx.stroke();
        for (let q = 0; q < 8; q++) { const x = .2 - q * .064, sw = Math.sin(t * 2 + q) * .012 * (1 + 2 * walk); cx.strokeStyle = rgb(GOLD, .9); cx.lineWidth = .008; const ty0 = .12 + .07 * Math.sin(Math.PI * (q + .5) / 8); cx.beginPath(); cx.moveTo(x, ty0); cx.lineTo(x + sw, ty0 + .08); cx.stroke(); cx.fillStyle = rgb(RED); cx.beginPath(); cx.arc(x + sw, ty0 + .085, .012, 0, 7); cx.fill(); }
        if (o.decorate) o.decorate(k);
      },
      // everything that grows on the back: rocks, moss crown, trees, torii, flowers, vines, lamp glows
      onTop(k) {
        const { cx, p, t, walk, ph, L, o, stoneL, stoneS } = k, { rocks, MOSS, fol } = build();
        rocks.forEach(r => cel(r, stoneL, stoneS, L[0] * .3, L[1] * .4));
        cel(MOSS, p.mossLit, p.moss, L[0] * .35, L[1] * .45);
        TREES.forEach((tr, j) => {
          const sway = Math.sin(t * 1.1 + j * 2) * .04 + walk * Math.sin(ph * 2 + j) * .03;
          cx.save(); cx.translate(tr.x, tr.y); cx.rotate(sway); cx.strokeStyle = rgb(mixc([60, 40, 34], p.shade, .4)); cx.lineWidth = .022; cx.lineCap = 'round';
          cx.beginPath(); cx.moveTo(0, 0); cx.quadraticCurveTo(tr.h * .15, -tr.h * .5, 0, -tr.h * .85); cx.stroke();
          cel(fol[j], mixc(p.mossLit, [255, 236, 170], .15), p.moss, L[0] * .25, L[1] * .35); cx.restore();
        });
        torii(cx, .02, -.62, .14);
        for (let i = 0; i < 40; i++) { const a = TOP[i % TOP.length], x = a[0] + (hash(i, 91) - .5) * .12, y = a[1] - .03 - .04 * hash(i, 92); const c = [[255, 240, 236], [255, 120, 140], [255, 214, 120]][i % 3]; cx.fillStyle = rgb(mixc(c, p.lit, .25)); cx.beginPath(); cx.arc(x, y, .007 + .006 * hash(i, 93), 0, 7); cx.fill(); }
        cx.strokeStyle = rgb(p.moss); cx.lineWidth = .006; VINES.forEach((v, i) => { const sw = Math.sin(t * 1.5 + i) * .02 + walk * Math.sin(ph + i) * .03; cx.beginPath(); cx.moveTo(v.x, v.y); cx.quadraticCurveTo(v.x + sw * .5, v.y + v.l * .5, v.x + sw, v.y + v.l); cx.stroke(); });
        const g = o.lamps ?? 1; if (g > .01) { glow(.02, -.7, .09, [255, 60, 70], g * (.8 + .2 * Math.sin(t * 7))); glow(-.36, -.5, .07, [255, 60, 70], g * .8); glow(.3, -.42, .06, [255, 60, 70], g * .8); }
      },
      // moss on the neck and head
      onNeck(k) { const { p, L } = k, nm = k.neckMoss; cel(blobPath(nm), p.mossLit, p.moss, L[0] * .3, L[1] * .4); },
      onHead(k) { const { cx, p, L, farS } = k, { HEAD } = build();
        cx.save(); cx.clip(HEAD); cx.fillStyle = rgb(k.stoneS, .5); cx.beginPath(); cx.ellipse(.3, .06, .1, .05, 0, 0, 7); cx.fill(); cx.restore();
        cel(blobPath([[.0, -.11, .04], [.06, -.13, .035], [.12, -.125, .03], [-.04, -.08, .03]]), p.mossLit, p.moss, L[0] * .2, L[1] * .3);
        cx.strokeStyle = rgb(farS, .8); cx.lineWidth = .008; cx.beginPath(); cx.moveTo(.33, .03); cx.quadraticCurveTo(.36, .045, .385, .03); cx.stroke(); cx.beginPath(); cx.moveTo(.26, .08); cx.quadraticCurveTo(.32, .09, .37, .075); cx.stroke();
      },
      eye: { x: .13, y: -.065, color: RED },
      shape: { hipX: -.4, shX: .36, neckBase: .42 },
    };
  };
  const camel = makeCamel();

  // ---------- the generic quadruped rig
  function quadruped(preset) {
    const noop = () => {};
    function draw(o) {
      const cx = core.ctx(), S = preset.build(), { p, t } = o, s = o.s, face = o.face || 1, hind = o.hind ?? 1, front = o.front ?? 1, walk = o.walk || 0, ph = o.ph || 0, neck = o.neck ?? 1, eye = o.eye ?? 1, L = o.light || [.05, .07];
      const hipY = lerp(-.3, -.92, hind), shY = lerp(-.3, -.9, front), th = Math.atan2(shY - hipY, .76) * .85, cy = (hipY + shY) / 2 - .05, by = cy + Math.sin(ph * 2) * .012 * walk + Math.sin(t * 1.25) * .012 * (1 - hind);
      const toW = (lx, ly) => [lx * Math.cos(th) - ly * Math.sin(th), by + lx * Math.sin(th) + ly * Math.cos(th)];
      const stoneL = mixc(p.stoneLit, [214, 196, 170], .15), stoneS = mixc(p.stone, p.shade, .35), farL = mixc(stoneS, p.shade, .2), farS = mixc(p.shade, [0, 0, 0], .2);
      const kit = { cx, p, t, o, s, walk, ph, L, stoneL, stoneS, farL, farS, hind, front, neck };
      cx.save(); cx.translate(o.x, o.y); cx.scale(face * s, s);
      // ---- legs: hip -> knee -> foot, foot lerps from folded (lying) to planted (standing)
      const hip = toW(preset.shape.hipX, .08), sh = toW(preset.shape.shX, .06);
      function leg(base, isFront, phase, near) {
        const stand = isFront ? front : hind, lp = ph + phase, stride = .2 * walk * Math.sin(lp), lift = Math.max(0, Math.cos(lp)) * .11 * walk;
        const sx = base[0] + (isFront ? .03 : -.02) + stride, sy = -lift;
        const kx = isFront ? base[0] + .12 : base[0] - .1, ky = -.03;
        const fx = lerp(kx, sx, ease(stand)), fy = lerp(ky, sy, ease(stand));
        const ll = lerp(.3, .5, ease(stand)), j = ik(base[0], base[1], fx, fy, ll, ll, isFront ? -1 : 1);
        const path = new Path2D(); capsule(path, base[0], base[1], .13, j.kx, j.ky, .062); capsule(path, j.kx, j.ky, .062, j.fx, j.fy, .045);
        path.moveTo(j.fx + .085, j.fy); path.ellipse(j.fx + .02, j.fy - .01, .085, .035, 0, 0, Math.PI * 2);
        if (near) cel(path, stoneL, stoneS, L[0], L[1]); else cel(path, farL, farS, L[0], L[1], { mid: false });
        return j;
      }
      const legs = [];
      legs.push(leg([hip[0] + .06, hip[1]], false, Math.PI, false), leg([sh[0] + .06, sh[1]], true, Math.PI, false));
      // ---- body
      cx.save(); cx.translate(0, by); cx.rotate(th);
      cel(S.BODY, stoneL, stoneS, L[0] * 1.4, L[1] * 1.6);
      cx.save(); cx.clip(S.BODY);
      (preset.onBody || noop)(kit);
      cx.strokeStyle = rgb(p.rim, .55 * (o.rim ?? 1)); cx.lineWidth = .02; cx.translate(-L[0] * .4, -L[1] * .4); cx.stroke(S.BODY);
      cx.restore();
      cx.save(); (preset.saddle || noop)(kit); cx.restore();
      (preset.onTop || noop)(kit);
      cx.restore();
      // ---- neck (Bezier tube, width tapers) + head
      const nb = toW(preset.shape.neckBase, -.2), rest = [nb[0] + .62, -.13], up = [nb[0] + .58, nb[1] - .56];
      const hp = [lerp(rest[0], up[0], neck) + Math.sin(ph * 2) * .015 * walk, lerp(rest[1], up[1], neck) + Math.cos(ph * 2) * .02 * walk + Math.sin(t * .9) * .008];
      const c1 = [nb[0] + .3, nb[1] + .1 + .14 * neck], c2 = [hp[0] - .02 - .1 * neck, hp[1] + .3 * neck + .06];
      const L1 = [], R1 = [];
      for (let i = 0; i <= 18; i++) {
        const u = i / 18, a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, d = u ** 3;
        const x = a * nb[0] + b * c1[0] + c * c2[0] + d * hp[0], y = a * nb[1] + b * c1[1] + c * c2[1] + d * hp[1];
        const tx = 3 * (1 - u) ** 2 * (c1[0] - nb[0]) + 6 * (1 - u) * u * (c2[0] - c1[0]) + 3 * u * u * (hp[0] - c2[0]), ty = 3 * (1 - u) ** 2 * (c1[1] - nb[1]) + 6 * (1 - u) * u * (c2[1] - c1[1]) + 3 * u * u * (hp[1] - c2[1]);
        const tl = Math.hypot(tx, ty) || 1, w = lerp(.2, .095, Math.pow(u, .8)); L1.push([x - ty / tl * w, y + tx / tl * w]); R1.push([x + ty / tl * w, y - tx / tl * w]);
      }
      const neckP = new Path2D(); addPoly(neckP, L1.concat(R1.reverse())); cel(neckP, stoneL, stoneS, L[0], L[1]);
      const nm = []; for (let i = 0; i < 14; i++) { const k = 2 + i % 15, q = R1[R1.length - 1 - Math.min(18, k)]; nm.push([q[0] + (hash(i, 101) - .5) * .03, q[1] + (hash(i, 102) - .3) * .03, .025 + .025 * hash(i, 103)]); }
      kit.neckMoss = nm; (preset.onNeck || noop)(kit);
      const ha = lerp(.42, -.06, neck) + (o.tilt || 0);
      cx.save(); cx.translate(hp[0], hp[1]); cx.rotate(ha);
      cel(S.EAR, stoneL, stoneS, L[0] * .3, L[1] * .3); cel(S.HEAD, stoneL, stoneS, L[0] * .5, L[1] * .6);
      (preset.onHead || noop)(kit);
      // eye: stone lid over a glowing iris; eye = 0 closed .. 1 open
      const { x: ex, y: ey, color } = preset.eye, op = cl(eye);
      cx.fillStyle = rgb(farS); cx.beginPath(); cx.ellipse(ex, ey, .04, .024, -.1, 0, 7); cx.fill();
      if (op > .02) { cx.save(); cx.beginPath(); cx.ellipse(ex, ey, .038, .022 * op, -.1, 0, 7); cx.clip(); cx.fillStyle = rgb(color); cx.fillRect(ex - .05, ey - .03, .1, .06); cx.fillStyle = '#ffd2c8'; cx.beginPath(); cx.arc(ex + .008, ey - .004, .007, 0, 7); cx.fill(); cx.fillStyle = '#16050a'; cx.beginPath(); cx.ellipse(ex, ey, .006, .016, 0, 0, 7); cx.fill(); cx.restore(); }
      cx.strokeStyle = rgb(farS); cx.lineWidth = .01; cx.beginPath(); cx.moveTo(ex - .045, ey - .022 * op - .004); cx.quadraticCurveTo(ex, ey - .03 * op - .012, ex + .045, ey - .01); cx.stroke();
      cx.restore();
      if (op > .02) glow(hp[0] + Math.cos(ha) * ex - Math.sin(ha) * ey, hp[1] + Math.sin(ha) * ex + Math.cos(ha) * ey, .16, color, op * (o.eyeGlow ?? 1));
      // near legs over everything below the neck
      legs.push(leg(hip, false, 0, true), leg(sh, true, 0, true));
      // dust where feet meet the ground
      if (walk > 0) legs.forEach((j, i) => { const lp = ph + (i % 2 ? 0 : Math.PI); const hit = Math.max(0, Math.sin(lp - .4)) ** 6; if (hit > .05 && j.fy > -.02) { cx.globalAlpha = hit * .5 * (o.dust ?? 1); cx.drawImage(tinted(mistSprite(), p.mist.map(v => Math.round(v / 8) * 8)), j.fx - .3, -.12, .6, .16); cx.globalAlpha = 1; } });
      cx.restore();
      return { head: [o.x + face * s * hp[0], o.y + s * hp[1]], headAng: ha, toScreen: (u, v) => [o.x + face * s * u, o.y + s * v], body: [o.x, o.y + s * by], top: [o.x + face * s * .02, o.y + s * (by - .66)] };
    }
    // debris shaken loose as it rises: moss bits, pebbles, sand ribbons (screen space, deterministic in t)
    function debris(o, t0, t, n = 90) {
      const cx = core.ctx(), { p, s } = o; cx.save();
      for (let i = 0; i < n; i++) {
        const ts = t0 + hash(i, 201) * 3.2, age = t - ts; if (age < 0 || age > 2.6) continue;
        const ax = o.x + (-.6 + 1.2 * hash(i, 202)) * s, ay = o.y + (-.95 + .5 * hash(i, 203)) * s, vx = (hash(i, 204) - .5) * 120;
        const x = ax + vx * age, y = ay + 380 * age * age + 40 * age, r = (3 + 9 * hash(i, 205)) * s / 300;
        if (y > o.y + 10) continue; const a = cl(1 - age / 2.6);
        cx.fillStyle = hash(i, 206) < .5 ? rgb(p.moss, a) : rgb(p.stone, a); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
      }
      cx.restore();
    }
    return { draw, debris };
  }

  const rig = { quadruped, presets: { camel, makeCamel }, ik, capsule, addPoly };
  root.CanvasFilm = root.CanvasFilm || {}; root.CanvasFilm.rig = rig;
  if (typeof module !== 'undefined' && module.exports) module.exports = rig;
})(typeof window !== 'undefined' ? window : globalThis);
