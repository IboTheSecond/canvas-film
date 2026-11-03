const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../lib/core.js');
const { pal, easing } = core;

test('palette: endpoints equal the first and last stop', () => {
  const S = pal.stops();
  assert.deepEqual(pal(0).skyT, S[0].skyT);
  assert.deepEqual(pal(1).skyT, S[S.length - 1].skyT);
  assert.equal(pal(1).sunA, S[S.length - 1].sunA);
});

test('palette: tod is clamped and every channel stays inside its neighbouring stops', () => {
  assert.deepEqual(pal(-5).skyB, pal(0).skyB);
  assert.deepEqual(pal(9).skyB, pal(1).skyB);
  const S = pal.stops();
  for (let i = 0; i <= 100; i++) {
    const tod = i / 100, p = pal(tod), seg = Math.min(S.length - 2, Math.floor(tod * (S.length - 1)));
    for (const key of Object.keys(S[0])) {
      const a = S[seg][key], b = S[seg + 1][key], v = p[key];
      if (Array.isArray(a)) a.forEach((x, j) => assert.ok(v[j] >= Math.min(x, b[j]) - 1e-9 && v[j] <= Math.max(x, b[j]) + 1e-9, key + ' ' + tod));
      else assert.ok(v >= Math.min(a, b) - 1e-9 && v <= Math.max(a, b) + 1e-9, key + ' ' + tod);
    }
  }
});

test('palette: custom stops via pal(tod, stops)', () => {
  const stops = [{ c: [0, 0, 0], a: 0 }, { c: [100, 200, 50], a: 1 }];
  const m = pal(0.5, stops);
  assert.deepEqual(m.c, [50, 100, 25]);
  assert.equal(m.a, 0.5);
});

test('easing: clamped, monotone, correct endpoints', () => {
  for (const name of ['sm3', 'io', 'ease', 'out']) {
    const f = name === 'sm3' ? x => easing.sm(0, 1, x) : easing[name];
    assert.equal(f(-1), 0); assert.equal(f(2), 1); assert.equal(f(0), 0); assert.equal(f(1), 1);
    let last = -1;
    for (let i = 0; i <= 50; i++) { const v = f(i / 50); assert.ok(v >= last - 1e-12, name + ' monotone'); last = v; }
  }
  assert.equal(easing.ease(0.5), 0.5); assert.equal(easing.io(0.5), 0.5);
  assert.equal(easing.lerp(10, 20, 0.25), 12.5); assert.equal(easing.cl(5, 0, 1), 1);
  assert.equal(easing.sm(2, 4, 3), 0.5);
});

test('hash is deterministic and in [0,1)', () => {
  assert.equal(core.hash(3, 4, 5), core.hash(3, 4, 5));
  for (let i = 0; i < 200; i++) { const v = core.hash(i, 7); assert.ok(v >= 0 && v < 1); }
});
