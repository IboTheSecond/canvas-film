// A 12 second excerpt: a stone camel sleeps in the desert night, wakes, and stands up into the dawn.
// Two shots with a crossfade; both draw the same camel from global time, so the animation is continuous across the cut.
const C = CanvasFilm.core, { sm, ease, lerp, cl } = C.easing;
C.setup(document.getElementById('c'));
const Camel = CanvasFilm.rig.quadruped(CanvasFilm.rig.presets.makeCamel({ red: [255, 45, 74] })); // the film's original red

const TOD = t => lerp(.02, .96, ease(t / 12));              // time of day over the whole film
const state = t => ({
  hind: ease((t - 5.2) / 2.2), front: ease((t - 6.4) / 2.4), neck: ease((t - 7.4) / 3),   // hind legs first, then the front, then the head
  eye: ease((t - 3.4) / 1.6), tilt: Math.sin(t * .9) * .02 * ease((t - 8) / 2),
});
function scene(t, p, zoom, camX, camY, flick) {
  const cx = C.ctx(), st = state(t);
  cx.setTransform(zoom, 0, 0, zoom, C.W / 2 - camX * zoom, C.H / 2 - camY * zoom);
  C.sky(p, 640, [1480, 640 - 330 * sm(.35, 1, p.tod), 80], t); C.moon(300, 170, 40, 1 - sm(.1, .4, p.tod));
  C.cloud(-100 + t * 10, 330, 1100, 80, 2, p, { a: .7 }); C.cloud(1000 + t * 7, 260, 1200, 70, 5, p, { a: .6 });
  C.dune(11, 720, 120, .004, p, .85); C.mist(700, p, t, { a: .5, seed: 2, speed: 12 });
  C.dune(12, 820, 120, .003, p, .55);
  Camel.draw({ p, t, x: 900, y: 900, s: 400, face: 1, light: [-.04, .07], lamps: 1 - sm(.3, .8, p.tod), eye: st.eye, eyeGlow: .6 + flick, ...st });
  if (t > 5.2 && t < 9) Camel.debris({ p, s: 400, x: 900, y: 900 }, 5.2, t);
  C.dune(13, 960, 100, .0036, p, .25); C.grass(1034, p, t, { n: 110, h: 80, col: [8, 6, 12] });
  C.mist(950, p, t, { a: .3, seed: 4, speed: 22, h: 120 });
  C.motes(t, p, { n: 40, col: [255, 90, 80], r: 2.6, area: [0, 500, C.W, 540], rise: 6 });
  cx.setTransform(1, 0, 0, 1, 0, 0);
}
const night = (t, lt, u) => {
  scene(t, C.pal(TOD(t)), 1 + .06 * u, 960 - 20 * u, 540 + 6 * u, 0);
  C.title('THE CAMEL KEEPER', C.W / 2, 150, { sz: 54, ls: 14, a: sm(.5, 1.5, lt) * (1 - sm(4, 5.5, lt)) * .9 });
};
const dawn = (t, lt, u) => scene(t, C.pal(TOD(t)), 1.06 - .06 * ease(u), 940 + 20 * ease(u), 546 - 6 * ease(u), Math.max(0, Math.sin((t - 8) * 3)) * .15 * ease((t - 7.5) / 1));

const f = CanvasFilm.film([{ dur: 7, fade: 1.5, draw: night }, { dur: 6.5, draw: dawn }], {
  post: t => ({ bloom: lerp(.32, .45, TOD(t)), paper: .34, vig: lerp(.65, .35, TOD(t)) }),
  after: (t, cx) => { if (t < .6) { cx.fillStyle = 'rgba(6,3,5,' + (1 - t / .6) + ')'; cx.fillRect(0, 0, C.W, C.H); } if (t > 11) { cx.fillStyle = 'rgba(6,3,5,' + sm(11, 12, t) + ')'; cx.fillRect(0, 0, C.W, C.H); } },
  events: [
    { t: 0, k: 'wind', d: 12 }, { t: .3, k: 'pad', notes: [38, 45], d: 7, cut: 600 }, { t: .8, k: 'shaku', n: 62, d: 5 },
    { t: 1.6, k: 'koto', n: 62 }, { t: 3.0, k: 'koto', n: 65 }, { t: 4.2, k: 'koto', n: 69 },
    { t: 3.6, k: 'heart', g: .5 }, { t: 4.6, k: 'heart', g: .65 }, { t: 5.4, k: 'heart', g: .8 },
    { t: 5.6, k: 'rumble', d: 3.5 }, { t: 6.6, k: 'taiko' }, { t: 7.8, k: 'taiko' }, { t: 8.6, k: 'boom' }, { t: 8.7, k: 'shimmer' },
    { t: 6.4, k: 'pad', notes: [50, 53, 57, 62], d: 3.6, cut: 2200 }, { t: 9.6, k: 'pad', notes: [50, 57, 62, 66, 69], d: 3.0, cut: 1600 },
    { t: 9.0, k: 'koto', n: 74 }, { t: 10.0, k: 'koto', n: 73 }, { t: 11.0, k: 'bell' },
  ],
});
f.expose();
