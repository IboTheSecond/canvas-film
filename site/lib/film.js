const C = CanvasFilm.core, { sm, ease } = C.easing;
C.setup(document.getElementById('c'));                      // 1920x1040 unless the page / CLI says otherwise
function sunrise(t, lt, u) {                                // t = film time, lt = shot time, u = shot progress 0..1
  const p = C.pal(ease(u)), sunY = 760 - 330 * ease(u);     // night -> predawn -> gold, sun climbs
  C.sky(p, 700, [1060, sunY, 70], t);
  C.cloud(300 + t * 14, 430, 900, 80, 3, p, { a: .8 });
  C.dune(1, 790, 150, .0045, p, .7); C.mist(760, p, t, { a: .4 });
  C.dune(2, 905, 170, .0035, p, .3); C.dune(3, 1050, 90, .006, p, .05);
  C.title('FIRST LIGHT', C.W / 2, 190, { sz: 84, a: sm(.4, 1.6, lt) * (1 - sm(6, 7.5, lt)) });
}
const f = CanvasFilm.film([{ dur: 8, draw: sunrise }], { events: [{ t: .4, k: 'pad', notes: [38, 45, 50], d: 6 }, { t: 1.5, k: 'koto', n: 62 }, { t: 3, k: 'koto', n: 69 }, { t: 4.6, k: 'koto', n: 74 }] });
f.expose();                                                 // render(t), DUR, EVENTS, ready for `canvas-film render`
