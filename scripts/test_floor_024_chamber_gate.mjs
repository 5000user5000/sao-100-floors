// The arch in the south wall of the hall (chamber.glb, piece Hall, built by build_floor_024_chamber.py) stands where
// chamber-plan.js leaves the gap in its barriers for the side canal: open over the whole width of `walls.gate`, high
// enough for the hero and the camera behind him, and solid wall on both sides of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { walls, barriers, sides, floor, toMap } from '../docs/demos/floor-024/chamber-plan.js';

// Triangles of one node, in chamber metres (u east, v north, h up). Blender exports y-up: glTF (x, y, z) = (u, h, -v).
function triangles(name) {
  const file = readFileSync(new URL('../docs/demos/floor-024/chamber.glb', import.meta.url));
  const length = file.readUInt32LE(12), json = JSON.parse(file.subarray(20, 20 + length));
  const bin = file.subarray(20 + length + 8);
  const node = json.nodes.find(n => n.name === name), primitive = json.meshes[node.mesh].primitives[0];
  assert.ok(!json.extensionsUsed?.includes('EXT_meshopt_compression'), 'read without a decoder');
  assert.ok(!node.rotation && !node.matrix);
  const view = accessor => {
    const a = json.accessors[accessor], v = json.bufferViews[a.bufferView];
    const size = {5120:1,5121:1,5122:2,5123:2,5125:4,5126:4}[a.componentType], width = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
    const stride = v.byteStride ?? size * width, read = {5122:'readInt16LE',5123:'readUInt16LE',5125:'readUInt32LE',5126:'readFloatLE'}[a.componentType];
    const scale = a.normalized ? {5122:32767,5123:65535}[a.componentType] : 1;
    return Array.from({length:a.count}, (_, i) => Array.from({length:width}, (_, k) =>
      Math.max(-1, bin[read]((v.byteOffset ?? 0) + (a.byteOffset ?? 0) + i * stride + k * size) / scale)));
  };
  const [s, t] = [node.scale ?? [1,1,1], node.translation ?? [0,0,0]];
  const points = view(primitive.attributes.POSITION).map(p => p.map((x, k) => x * s[k] + t[k])).map(([x, y, z]) => [x, -z, y]);
  const index = view(primitive.indices).map(([i]) => i);
  return Array.from({length:index.length / 3}, (_, f) => [0,1,2].map(k => points[index[3 * f + k]]));
}

// Does a line north-south through the wall (v from -92 to -89) at (u, h) pass through a triangle?
function blocked(tris, u, h) {
  for (const [a, b, c] of tris) {
    // In the (u, h) plane the line is a point; inside the triangle's shadow, and crossing within the wall?
    const d = (b[0]-a[0])*(c[2]-a[2]) - (c[0]-a[0])*(b[2]-a[2]);
    if (Math.abs(d) < 1e-9) continue;
    const s = ((u-a[0])*(c[2]-a[2]) - (c[0]-a[0])*(h-a[2])) / d, t = ((b[0]-a[0])*(h-a[2]) - (u-a[0])*(b[2]-a[2])) / d;
    if (s < 0 || t < 0 || s + t > 1) continue;
    const v = a[1] + s*(b[1]-a[1]) + t*(c[1]-a[1]);
    if (v > -92 && v < -89) return true;
  }
  return false;
}

const hall = triangles('Hall'), [g0, g1] = walls.gate;

test('the arch in the hall model is open over the whole gap that chamber-plan.js leaves for the side canal', () => {
  for (let u = g0 + .05; u <= g1 - .05; u += .25)
    for (const h of [.05, 1, 2, 3, 4.3]) assert.ok(!blocked(hall, u, floor + h), `stone in the gate at u ${u.toFixed(2)}, ${h} m up`);
  for (let u = g0 + 1.5; u <= g1 - 1.5; u += .5) assert.ok(!blocked(hall, u, floor + 6.5), `the arch is too low at u ${u.toFixed(2)}`);
  assert.ok(!blocked(hall, (g0 + g1) / 2, floor + 8.2), 'the crown leaves 8 m for the camera');
});

test('the arch is no wider than the gap: wall stands right beside it, and over the crown', () => {
  for (const u of [g0 - .2, g1 + .2]) for (const h of [.5, 2, 4, 7]) assert.ok(blocked(hall, u, floor + h), `no wall at u ${u}, ${h} m up`);
  assert.ok(blocked(hall, (g0 + g1) / 2, floor + 8.8), 'nothing over the crown');
  // And the wall faces both ways: some of it at the inner face (v -90) and some at the outer face (v -91).
  const faces = new Set(hall.flatMap(t => t).filter(([u]) => u < g0 - 1).map(([, v]) => v.toFixed(2)));
  assert.ok(faces.has('-90.00') && faces.has('-91.00'), [...faces].join(' '));
});

test('the gap in the barriers is the same as the gate in walls', () => {
  const [cx, cy] = toMap([0,0]), south = barriers.filter(b => Math.abs(b.at[1] - cy + 90.5) < .01);
  const spans = south.map(({at:[x], half:[w]}) => [x - cx - w, x - cx + w]).sort((a, b) => a[0] - b[0]);
  assert.equal(spans.length, 2);
  assert.deepEqual([spans[0][1], spans[1][0]], [g0, g1]);
});

test('no railing stands in the gate, but the rest of the south edge of the hall keeps its railing', () => {
  const south = sides.filter(s => Math.abs(s.a[1] + 90) < .01 && Math.abs(s.b[1] + 90) < .01);
  const spans = south.map(s => [s.a[0], s.b[0]].sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]);
  assert.equal(spans.length, 2);
  assert.ok(Math.abs(spans[0][0] + 16) < .01 && Math.abs(spans[0][1] - g0) < .15, JSON.stringify(spans));
  assert.ok(Math.abs(spans[1][0] - g1) < .15 && Math.abs(spans[1][1] - 8) < .01, JSON.stringify(spans));
});
