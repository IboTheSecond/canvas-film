// canvas-film shot scheduler.
//   const f = CanvasFilm.film([{ dur: 6, draw, fade: 1 }, { dur: 6, draw }], { events: [...] });
//   f.render(t)  -> draws frame at film time t      f.duration -> seconds      f.events -> time-sorted cue list
// A shot starts when the previous one ends, minus the previous shot's `fade` (the crossfade window it overlaps with the next shot).
(function (root) {
  'use strict';
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

  // plan(shots) -> [{ i, s, e, fade, draw, cues }]  (start, end in film seconds)
  function plan(shots) {
    let cursor = 0;
    return shots.map((sh, i) => {
      if (!(sh.dur > 0)) throw new Error('shot ' + i + ' needs dur > 0');
      const fade = Math.min(Math.max(0, sh.fade || 0), sh.dur), s = cursor, e = s + sh.dur;
      cursor = e - fade;
      return { i, s, e, fade, draw: sh.draw, cues: sh.cues || [] };
    });
  }
  const totalDuration = p => p.reduce((m, x) => Math.max(m, x.e), 0);

  // at(plan, t) -> { cur, prev, mix } : the shot to draw on top, the shot fading out under it (or null), and the crossfade progress 0..1.
  function at(p, t) {
    const act = p.filter(x => t >= x.s && t < x.e);
    if (!act.length) { const last = p[p.length - 1]; return { cur: t >= last.e ? last : p[0], prev: null, mix: 1 }; }
    const cur = act[act.length - 1], prev = act.length > 1 ? act[0] : null;
    return { cur, prev, mix: prev ? Math.max(0, Math.min(1, (t - cur.s) / (prev.e - cur.s))) : 1 };
  }

  // cueList(plan, extra) -> events with absolute time, sorted ascending (stable for equal times)
  function cueList(p, extra = []) {
    const all = [];
    p.forEach(x => x.cues.forEach(c => all.push({ ...c, t: x.s + c.t })));
    extra.forEach(c => all.push({ ...c }));
    return all.map((c, i) => [c, i]).sort((a, b) => a[0].t - b[0].t || a[1] - b[1]).map(a => a[0]);
  }

  function film(shots, opts = {}) {
    const P = plan(shots), duration = totalDuration(P), events = cueList(P, opts.events || []);
    const core = () => root.CanvasFilm.core;
    let buf = null;
    function drawShot(x, t) { const lt = t - x.s; x.draw(t, lt, Math.max(0, Math.min(1, lt / (x.e - x.s)))); }
    function render(t) {
      const c = core(), { cur, prev, mix } = at(P, t), main = c.canvas().getContext('2d');
      if (prev) {
        if (!buf || buf.width !== c.W || buf.height !== c.H) buf = c.mk(c.W, c.H);
        const bg = buf.getContext('2d'); bg.setTransform(1, 0, 0, 1, 0, 0); bg.globalAlpha = 1; bg.clearRect(0, 0, c.W, c.H);
        c.setCtx(bg); drawShot(prev, t);
      }
      main.setTransform(1, 0, 0, 1, 0, 0); main.globalAlpha = 1; main.globalCompositeOperation = 'source-over'; c.setCtx(main); drawShot(cur, t);
      main.setTransform(1, 0, 0, 1, 0, 0);
      if (prev) { main.globalAlpha = 1 - smooth(mix); main.drawImage(buf, 0, 0); main.globalAlpha = 1; }
      if (opts.post !== false) c.post(t, typeof opts.post === 'function' ? opts.post(t) : (opts.post || {}));
      if (opts.after) opts.after(t, main);
    }
    // expose(ready?) wires the page contract the render CLI looks for: window.render / DUR / EVENTS / ready
    function expose(ready) {
      root.render = render; root.DUR = duration; root.EVENTS = events;
      Promise.resolve(ready).then(() => { root.ready = true; });
    }
    return { render, duration, events, plan: P, at: t => at(P, t), expose };
  }
  film.plan = plan; film.at = at; film.cueList = cueList; film.totalDuration = totalDuration;
  root.CanvasFilm = root.CanvasFilm || {}; root.CanvasFilm.film = film;
  if (typeof module !== 'undefined' && module.exports) module.exports = film;
})(typeof window !== 'undefined' ? window : globalThis);
