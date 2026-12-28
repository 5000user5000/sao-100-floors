// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIELD_N, field, fieldHeight, supportPaving, addWalkTriangle, walkHeight, blocked } from './disc/field.js';
import { fittings, abutments } from './disc/harbor-fittings.js';
import { isPlazaRiser } from './disc/field.js';

const data = file => JSON.parse(readFileSync(new URL('./disc/data/' + file + '.json', import.meta.url)));
const { scenes } = data('meta');
test('stairs keep their side guards and the upper street has solid retaining walls on both LODs', () => {
  const riser = [-410.79, -718.01, -408.41, -720.39, 0.12, 32.44, 35.92];
  assert.equal(isPlazaRiser(scenes.plaza, riser), true);
  assert.equal(isPlazaRiser(scenes.market, riser), false);
  assert.equal(isPlazaRiser(scenes.plaza, [-412.7,-715.5,-413,-715.8,0.12,32.44,35.88]), false);
  assert.equal(isPlazaRiser(scenes.plaza, [...riser.slice(0, 6), 40]), false);
  assert.equal(abutments.length, 3);
  for (const lod of [0, 1]) {
    const wall = fittings({ label: 'plaza', cls: 'kit-3', lod, off: [-8,-7.99736,-72.70888], sc: 131.07, ext: [17250,51504,24554] }, lod === 1);
    assert.equal(wall.indices.length, 36);
  }
});
function world([cx, , cz, yaw], [x, y, z]) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [cx + c*x + s*z, y, cz - s*x + c*z];
}

test('rotated plaza and cave paving stays supported even over excavated rock', () => {
  field.H = new Float32Array(FIELD_N ** 2).fill(-7);
  supportPaving(field.H, scenes);
  for (const [key, points] of [
    ['plaza', [[-40,36], [12,33], [26,36], [30,-20], [-40,-20], [0,0]]],
    ['cave', [[-40,31], [16,26], [23,-14], [15,-32], [0,0]]],
  ]) {
    for (const [x, z] of points) {
      const [wx, , wz] = world(scenes[key], [x,0,z]);
      assert.ok(Math.abs(fieldHeight(wx, wz) - scenes[key][1]) < 0.5, key + ' ' + [x,z]);
    }
  }
  for (const id of ['market', 'saltworks']) {
    const [x, , z] = scenes[id];
    assert.equal(fieldHeight(x, z), -7);
  }
  for (const triangle of data('scene_plaza').w) addWalkTriangle(...triangle.map(p => world(scenes.plaza, p)));
  let [x, , z] = world(scenes.plaza, [9, 0, 39]), y = fieldHeight(x,z);
  for (let i = 1; i <= 40; i++) {
    const [nx, , nz] = world(scenes.plaza, [9, 0, 39 - i * 0.25]);
    assert.equal(blocked(x,z,nx,nz,y,false), false);
    y = walkHeight(nx,nz,y);
    assert.ok(Math.abs(y - 32) < 0.5);
    x = nx; z = nz;
  }
  assert.equal(y, 31.97);
});

test('harbour details stay inside packed bounds and lite stalls keep only their structural supports', () => {
  for (const [label,off,ext] of [
    ['barrel',[-0.31,0,-0.30529],[1033,1533,1018]],
    ['lamp_post',[-0.1,0,-0.125],[1242,5300,417]],
    ['rail',[-0.65023,0,-1.5],[2149,317,5000]],
    ['fountain',[-3.42527,-0.00775,-3.42929],[11406,6596,11426]],
    ['stall_cloth',[-1.64058,-0.00038,-1.155],[5469,4568,4058]],
  ]) {
    const m = { label, off, ext, sc: 39.321, cls: 'kit', lod: 0 };
    const part = fittings(m);
    assert.ok(part?.vertices.length, label);
    assert.ok(part.indices.every(i => i >= 0 && i < part.vertices.length));
    assert.ok(part.vertices.every(v => Math.abs(Math.hypot(...v.normal) - 127) < 1));
    const middle = fittings({ ...m, lod: 1 });
    if (label === 'stall_cloth') {
      assert.equal(middle.indices.length, 9 * 8 * 3);
      assert.deepEqual(middle, fittings(m, true));
      assert.ok(middle.indices.length < part.indices.length);
    } else assert.equal(middle, null);
    assert.equal(fittings({ ...m, lod: 2 }), null);
    assert.equal(fittings({ ...m, cls: 'water' }), null);
  }
});
