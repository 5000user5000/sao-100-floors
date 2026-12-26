// Floor 068 · MIT · AI-assisted · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrameClock } from '../../docs/demos/floor-068/frames.js';

test('one stall or a tab switch cannot lower resolution or advance through the pause', () => {
  const clock = createFrameClock();
  assert.equal(clock.step(0), 0);
  assert.equal(clock.step(16), .016);
  assert.equal(clock.step(2016), .05);
  clock.reset();
  assert.equal(clock.step(7016), 0);
  clock.step(8016);
  for (let i = 1; i <= 100; i++) clock.step(8016 + i * 16);
  assert.equal(clock.scale, 1);
});

test('sustained frames longer than the pause threshold still downscale and recover gradually', () => {
  const scales = [];
  const clock = createFrameClock({ apply: scale => scales.push(scale) });
  for (let i = 0; i <= 8; i++) clock.step(i * 1500);
  assert.deepEqual(scales, [.9, .8, .7, .6]);
  for (let i = 1; i <= 120; i++) clock.step(12000 + i * 1000 / 60);
  assert.equal(clock.scale, .6);
  for (let i = 121; i <= 1200; i++) clock.step(12000 + i * 1000 / 60);
  assert.deepEqual(scales.slice(4), [.7, .8, .9, 1]);
});

test('ordinary slow frames still lower the scale unless dynres is disabled', () => {
  for (const on of [true, false]) {
    const clock = createFrameClock({ on });
    for (let i = 0; i <= 25; i++) clock.step(i * 40);
    assert.equal(clock.scale, on ? .9 : 1);
    for (let i = 1; i <= 8; i++) clock.step(1000 + i * 1200);
    assert.equal(clock.scale, on ? .6 : 1);
  }
});
