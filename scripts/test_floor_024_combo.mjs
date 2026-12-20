import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombo } from '../docs/demos/floor-024/combo.js';
import { createStrikeSound } from '../docs/demos/floor-024/strike-sound.js';

test('combo damage increases every ten hits up to its cap', () => {
  const combo = createCombo();
  const factors = new Map([[1,1],[9,1],[10,1.05],[25,1.1],[50,1.25],[80,1.25]]);
  for (let i = 1; i <= 80; i++) {
    const factor = combo.hit();
    if (factors.has(i)) assert.equal(factor, factors.get(i));
  }
  assert.equal(combo.best, 80);
});

test('window restarts on hit and expires on step ninety', () => {
  const combo = createCombo();
  combo.hit();
  combo.step();
  combo.hit();
  assert.equal(combo.left, 1);
  for (let i = 0; i < 89; i++) combo.step();
  assert.equal(combo.count, 2);
  assert.equal(combo.left, 1/90);
  combo.step();
  assert.equal(combo.count, 0);
  assert.equal(combo.left, 0);
  combo.hit();
  combo.reset();
  assert.equal(combo.count, 0);
  assert.equal(combo.left, 0);
  assert.equal(combo.best, 2);
});

test('sound follows the audio line and schedules every source to stop', () => {
  let enabled = false, buffers = 0;
  const sources = [], peaks = [];
  const param = {setValueAtTime() {}, exponentialRampToValueAtTime() {},
    linearRampToValueAtTime(value) { peaks.push(value); }};
  const node = () => ({connect(target) { return target; }});
  function source() {
    const s = {...node(), frequency:param, start(t) { this.begin = t; }, stop(t) { this.end = t; }};
    sources.push(s);
    return s;
  }
  const ctx = {currentTime:3, sampleRate:1000, destination:node(),
    createBuffer() { buffers++; return {getChannelData:() => new Float32Array(1000)}; },
    createDynamicsCompressor:node, createGain:() => ({...node(), gain:param}),
    createBiquadFilter:() => ({...node(), frequency:param}),
    createOscillator:source, createBufferSource:source};
  const sound = createStrikeSound(() => enabled ? ctx : null);
  sound.hit('kirito', false);
  assert.equal(buffers, 0);
  assert.equal(sources.length, 0);
  enabled = true;
  sound.swing('asuna', false);
  peaks.length = 0;
  sound.hit('kirito', false);
  const light = Math.max(...peaks);
  peaks.length = 0;
  sound.hit('kirito', true);
  assert.ok(Math.max(...peaks) > light);
  assert.equal(buffers, 1);
  assert.equal(sources.length, 9);
  for (const s of sources) {
    assert.equal(s.begin, ctx.currentTime);
    assert.ok(s.end > s.begin);
  }
});
