// ai_assisted: true · human_reviewed: false
// The look of Crassus's wave wall. Shaders need a real browser; this covers its outline, its timing and that waves are reused.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { WAVE_HALF_WIDTH, along, waveRise, createBossWaves, hallWater } from './boss-wave.js';

function fakeThree() {
  class Node { constructor(geometry, material) { Object.assign(this, { geometry, material, children: [], visible: true, rotation: {}, position: { set(x, y, z) { Object.assign(this, { x, y, z }); } } }); } add(o) { this.children.push(o); } }
  class Geo { constructor() { this.attributes = {}; this.disposed = 0; } setAttribute(k, v) { this.attributes[k] = v; } setIndex(i) { this.index = i; } rotateX() { return this; } dispose() { this.disposed++; } }
  return {
    Mesh: Node, Points: Node, Group: Node, BufferGeometry: Geo, PlaneGeometry: Geo, DoubleSide: 2,
    Float32BufferAttribute: class { constructor(array, size) { this.array = array; this.count = array.length / size; } },
    ShaderMaterial: class { constructor(o) { Object.assign(this, o); this.disposed = 0; } dispose() { this.disposed++; } }
  };
}
const scene = () => ({ items: [], add(o) { this.items.push(o); }, remove(o) { this.items = this.items.filter((x) => x !== o); } });

test('the water is drawn as wide as the blow reaches', () => {
  const game = fs.readFileSync(new URL('./game.js', import.meta.url), 'utf8');
  assert.match(game, new RegExp(`this\\.player\\.z - ww\\.z\\) < ${WAVE_HALF_WIDTH} `));
});

test('the wave can be seen for as long as it hurts, and sinks at the end', () => {
  assert.ok(waveRise(0, 2.3) >= 0.4);
  assert.ok(waveRise(0.3, 2) > 0.99);
  assert.ok(waveRise(2.3, 0) > 0 && waveRise(2.3, 0) < 0.2);
});

test('a smooth outline passes through its points', () => {
  const pts = [[0, 0], [1, 2], [3, 1], [4, 0]];
  assert.deepEqual(along(pts, 0), [0, 0]);
  assert.ok(Math.abs(along(pts, 1 / 3)[1] - 2) < 1e-6);
  assert.ok(Math.abs(along(pts, 1)[0] - 4) < 1e-3);
});

test('meshes are sound, waves are reused and everything is freed', () => {
  const s = scene(), waves = createBossWaves(fakeThree(), s);
  const a = waves.spawn(1, 0.9, 2, 0.5, 2.3), b = waves.spawn(0, 0.9, 0, 0, 2.3);
  assert.notEqual(a, b);
  assert.equal(s.items.length, 2);
  const geo = a.group.children.map((o) => o.geometry), sheet = geo.find((g) => g.index);
  for (const g of geo) for (const at of Object.values(g.attributes)) assert.ok(at.array.every(Number.isFinite));
  assert.ok(Math.max(...sheet.index) < sheet.attributes.position.count);
  a.release();
  assert.equal(a.group.visible, false);
  assert.equal(waves.spawn(0, 0, 0, 0, 2.3), a);
  assert.equal(s.items.length, 2);
  const mats = [a, b].flatMap((w) => w.group.children.map((o) => o.material));
  waves.dispose();
  assert.equal(s.items.length, 0);
  assert.ok(mats.every((m) => m.disposed === 1) && geo.every((g) => g.disposed === 1));
});

test('the light quality uses fewer points', () => {
  const size = (quality) => { const s = scene(); createBossWaves(fakeThree(), s, { quality }).spawn(0, 0, 0, 0, 1); return s.items[0].children.reduce((n, o) => n + (o.geometry.attributes.position?.count || 0), 0); };
  assert.ok(size('fast') < size('balanced') / 2);
});

test('the hall water knows how deep it is and where the wave crosses it', () => {
  const vector = class { constructor(...v) { this.v = v; } };
  const { uniforms } = hallWater({ ...fakeThree(), Vector2: vector, Vector4: vector });
  const game = fs.readFileSync(new URL('./game.js', import.meta.url), 'utf8');
  for (const name of ['uTime', 'uAmp', 'uDepth', 'uBossXZ', 'uSurge', 'uSurgeRise']) {
    assert.ok(name in uniforms, name);
    assert.match(game, new RegExp(`waterUniforms\\.${name}\\.value`));
  }
});
