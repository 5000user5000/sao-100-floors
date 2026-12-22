import test from 'node:test';
import assert from 'node:assert/strict';
import { fpsOn, frameStats } from '../docs/demos/floor-024/fps-meter.js';

test('fps meter turns on only with fps=1', () => {
  assert.equal(fpsOn(''), false);
  assert.equal(fpsOn('?fps=1'), true);
  assert.equal(fpsOn('?nologin&fps=1'), true);
  assert.equal(fpsOn('?fps=0'), false);
});

test('stats: 1 s average, 1% low and worst frame over 10 s', () => {
  const times = [];
  for (let t = 16; t <= 10000; t += 16) times.push({ t, ms: 16 });
  times.push({ t: 5000, ms: 100 });
  const s = frameStats(times, 10000);
  assert.equal(Math.round(s.fps), 63);
  assert.equal(s.worst, 100);
  assert.ok(s.low < 60 && s.low > 10);
  assert.deepEqual(frameStats([], 0), { fps: 0, low: 0, worst: 0 });
});
