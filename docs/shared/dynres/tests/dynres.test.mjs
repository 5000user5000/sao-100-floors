import test from 'node:test';
import assert from 'node:assert/strict';
import { step, enabled, DEFAULTS, createState, createDynres } from '../dynres.js';

const run = (s, from, to, ms, cfg) => { for (let t = from; t <= to; t += 16) step(s, t, ms, cfg); return s; };

test('slow frames step the scale down once per window, not below the floor', () => {
  const s = run(createState(), 0, 1100, 25);
  assert.equal(s.scale, .9);
  run(s, 1116, 20000, 25);
  assert.equal(s.scale, DEFAULTS.floor);
});

test('fast frames restore the scale only after the calm time, never above max', () => {
  const s = run(createState(), 0, 1100, 25);
  run(s, 1116, 3500, 8);
  assert.equal(s.scale, .9);
  run(s, 3516, 6000, 8);
  assert.equal(s.scale, 1);
  run(s, 6016, 20000, 8);
  assert.equal(s.scale, 1);
});

test('frame times between the thresholds hold the scale', () => {
  const s = run(createState(), 0, 1100, 25);
  run(s, 1116, 20000, 15);
  assert.equal(s.scale, .9);
});

test('options override thresholds and bounds', () => {
  const calls = [];
  const d = createDynres({ now: 0, floor: .5, step: .25, high: 30, apply: v => calls.push(v) });
  for (let t = 0; t <= 1100; t += 16) d.sample(t, 25);
  assert.equal(d.scale, 1, '25 ms is under the custom high threshold');
  for (let t = 1116; t <= 9000; t += 16) d.sample(t, 40);
  assert.equal(d.scale, .5);
  assert.deepEqual(calls, [.75, .5]);
});

test('off controller never changes scale; reset ignores a stall', () => {
  const off = createDynres({ on: false, now: 0, apply: () => assert.fail() });
  for (let t = 0; t <= 5000; t += 16) off.sample(t, 50);
  assert.equal(off.scale, 1);
  const d = createDynres({ now: 0 });
  for (let t = 0; t <= 900; t += 16) d.sample(t, 8);
  d.sample(950, 2000);
  d.reset(950);
  for (let t = 966; t <= 2100; t += 16) d.sample(t, 8);
  assert.equal(d.scale, 1);
});

test('url switch', () => {
  assert.equal(enabled('0'), false);
  assert.equal(enabled('1'), true);
  assert.equal(enabled(null), true);
});
