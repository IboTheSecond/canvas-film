// Runs lib/core.js + lib/shots.js + lib/film.js (the minimal example) live; film.js calls f.expose(), which sets window.render / DUR.
(function () {
  const $ = id => document.getElementById(id), play = $('play'), scrub = $('scrub'), out = $('time'), canvas = $('c'), snippet = $('snippet');
  const fmt = t => t.toFixed(1) + ' / ' + (window.DUR || 8).toFixed(1) + ' s';
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t = 0, playing = !reduce, last = 0, visible = true;

  // the example source, shown verbatim
  fetch('lib/film.js').then(r => r.text()).then(s => { snippet.textContent = s.trim(); }).catch(() => { snippet.textContent = 'See examples/minimal/film.js in the repository.'; });

  if (typeof window.render !== 'function') { out.textContent = 'canvas unavailable'; return; }
  const DUR = window.DUR;
  scrub.max = DUR;
  const show = () => { try { window.render(t); } catch (e) { console.error(e); playing = false; } scrub.value = t; out.textContent = fmt(t); };
  function setPlaying(p) { playing = p; play.textContent = p ? 'Pause' : 'Play'; play.setAttribute('aria-label', p ? 'Pause' : 'Play'); last = 0; }
  function tick(now) {
    if (playing && visible && !document.hidden) {
      if (last) t = (t + (now - last) / 1000) % DUR;
      last = now; show();
    } else last = 0;
    requestAnimationFrame(tick);
  }
  play.addEventListener('click', () => setPlaying(!playing));
  scrub.addEventListener('input', () => { t = Math.min(DUR - 0.001, +scrub.value); setPlaying(false); show(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0.05 }).observe(canvas);
  setPlaying(playing); show(); requestAnimationFrame(tick);
})();
