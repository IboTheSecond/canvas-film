const test = require('node:test');
const assert = require('node:assert/strict');
const film = require('../lib/shots.js');

const draw = () => {};
const shots = [{ dur: 8, fade: 1, draw }, { dur: 6, fade: 2, draw }, { dur: 5, draw }];

test('plan: each shot starts when the previous ends minus its fade', () => {
  const P = film.plan(shots);
  assert.deepEqual(P.map(x => [x.s, x.e]), [[0, 8], [7, 13], [11, 16]]);
});

test('total duration is the end of the last shot', () => {
  assert.equal(film.totalDuration(film.plan(shots)), 16);
  assert.equal(film(shots).duration, 16);
  assert.equal(film([{ dur: 3, draw }]).duration, 3);
});

test('crossfade windows: overlap only inside [next.start, prev.end)', () => {
  const P = film.plan(shots);
  assert.equal(film.at(P, 6.99).prev, null);
  const a = film.at(P, 7);
  assert.equal(a.prev.i, 0); assert.equal(a.cur.i, 1); assert.equal(a.mix, 0);
  const mid = film.at(P, 7.5);
  assert.ok(Math.abs(mid.mix - 0.5) < 1e-9);
  assert.equal(film.at(P, 8).prev, null);       // first shot is over
  assert.equal(film.at(P, 8).cur.i, 1);
  const b = film.at(P, 12);                     // second crossfade, 2 s wide
  assert.equal(b.prev.i, 1); assert.equal(b.cur.i, 2); assert.ok(Math.abs(b.mix - 0.5) < 1e-9);
  assert.equal(film.at(P, 15.99).cur.i, 2);
});

test('fade is clamped to the shot length and bad durations throw', () => {
  const P = film.plan([{ dur: 2, fade: 10, draw }, { dur: 2, draw }]);
  assert.equal(P[1].s, 0);
  assert.throws(() => film.plan([{ dur: 0, draw }]));
});

test('cue list: local cues become absolute, merged with extras, sorted ascending and stable', () => {
  const f = film([
    { dur: 8, fade: 1, draw, cues: [{ t: 2, k: 'a' }, { t: 0.5, k: 'b' }] },
    { dur: 6, draw, cues: [{ t: 0, k: 'c' }, { t: 1, k: 'd' }] },
  ], { events: [{ t: 7, k: 'x' }, { t: 0.5, k: 'first-extra' }] });
  const t = f.events.map(e => e.t);
  assert.deepEqual(t, [...t].sort((a, b) => a - b));
  assert.deepEqual(f.events.map(e => e.k), ['b', 'first-extra', 'a', 'c', 'x', 'd']);
  assert.equal(f.events.find(e => e.k === 'c').t, 7);   // shot 2 starts at 7
  assert.equal(f.events.find(e => e.k === 'd').t, 8);
});
