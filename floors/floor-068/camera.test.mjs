// Floor 068 · MIT · AI-assisted · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Ray, Vector3 } from '../../docs/demos/floor-041/three.module.min.js';
import { createEye, FOV } from '../../docs/demos/floor-068/eye.js';
import { createWalk } from '../../docs/demos/floor-068/walk.js';
import { city } from '../../docs/demos/floor-068/level/index.js';
import { build } from '../../docs/demos/floor-068/level/mason.js';
import { well } from '../../docs/demos/floor-068/level/west.js';

const walk = createWalk(city);
const { PI, sin, cos } = Math;
function view(x, y, z, yaw, pitch, climbing = false) {
  const camera = new PerspectiveCamera(FOV, 16 / 9, 0.1, 1200);
  const hero = { body: { position: new Vector3(x, y, z) }, show() {} };
  const feel = { step: () => ({ x: 0, y: 0, z: 0, roll: 0, fov: 0 }) };
  const eye = createEye({ camera, hero, walk, feel });
  eye.face(yaw, pitch);
  eye.update(1 / 45, { climbing });
  return camera.position;
}

test('the shaft keeps the camera inside as the street gives way to the conduit', () => {
  assert.ok(city.homes.wellRungs.includes('under') && city.homes.wellRungs.includes('old'));
  for (const y of [-8, -11, -14]) for (let i = 0; i < 24; i++) {
    const p = view(well.x + 1.06, y, well.z, i * PI / 12, 0.08, true);
    assert.ok(Math.hypot(p.x - well.x, p.z - well.z) < 1.8, JSON.stringify(p));
  }
  assert.ok(view(-52.94, -11, 4.5, -PI / 2, 0.08, true).x < well.x);
});

test('looking down in a narrow passage stops below the vaulted ceiling, without blocking combat rays', () => {
  for (const [x, y, z, crown] of [[-45, -18, 10.4, -13.8], [-34, -34, 24.7, -30.1]]) {
    const high = view(x, y, z, -PI / 2, 1.05);
    assert.ok(high.y < crown - 0.42 && high.y > y + 2);
    assert.ok(view(x, y, z, -PI / 2, 0.08).x < x - 4);
    assert.equal(walk.ray(x, y + 1.5, z, x, crown + 0.1, z), 1);
  }
  const close = view(-45, -18, 8.98, PI, 0.08);
  assert.ok(close.z > 8.65 && close.z < 8.98);
});

// Probe the actual front faces, including the coarse cut, rather than the walking slope.
function hits(mesh, ray, start, end, distance = 0.1) {
  const v = i => new Vector3().fromArray(mesh.pos, mesh.idx[i] * 3);
  for (let i = start; i < end; i += 3) {
    const p = ray.intersectTriangle(v(i), v(i + 1), v(i + 2), true, new Vector3());
    if (p && ray.origin.distanceTo(p) < distance) return true;
  }
  return false;
}

test('spiral risers face a climber at the White Tower and the moon', () => {
  for (const stair of city.parts.filter(p => p.k === 'ring' && p.y1 > p.y0 && p.steps !== false)) {
    const [mesh] = build([stair]);
    const a = stair.a0, r = (stair.r0 + stair.r1) / 2, dir = new Vector3(cos(a), 0, -sin(a));
    const centre = new Vector3(stair.x + r * sin(a), stair.y0 + 0.08, stair.z + r * cos(a));
    const ray = new Ray(centre.addScaledVector(dir, -0.05), dir);
    assert.ok(hits(mesh, ray, 0, mesh.close), stair.tag);
    assert.ok(hits(mesh, ray, mesh.close, mesh.idx.length), stair.tag);
  }
});

test('a straight stair has a soffit and no slit under the projecting lip in either direction', () => {
  for (const up of [0.9, -0.9]) {
    const [mesh] = build([{ k: 'stairs', tag: 'hall', a: [0, 0, 0], b: [0, up, 2], w: 2, t: 0.5, m: 'flag' }]);
    const below = (y, z) => new Ray(new Vector3(0, y, z), new Vector3(0, 1, 0));
    assert.ok(hits(mesh, below(up / 2 - 0.55, 1), 0, mesh.close));
    assert.ok(hits(mesh, below(up > 0 ? 0.1 : -0.08, up > 0 ? -0.02 : 0.42), 0, mesh.close));
  }
});

// Shoot from the landing toward each side of the arch. A collision box alone
// won't hide the sky when two adjoining houses omit their shared walls.
test('both ends of the square arcades have closed returns at street level', () => {
  const walls = city.parts.filter(p => ['south', 'east', 'old'].includes(p.tag) &&
    p.k === 'wall' && p.y < 4 && p.y + p.h > 0 &&
    Math.abs(p.p[0]) > 22 && Math.abs(p.p[0]) < 46 && Math.min(p.p[1], p.q[1]) < 11 && Math.max(p.p[1], p.q[1]) > -1);
  const meshes = build(walls);
  for (const [s, mid] of [[-1, 4], [1, 6]]) for (const side of [-1, 1]) {
    for (const height of [0.65, 1.55, 3.1]) for (let i = 0; i < 36; i++) {
      const x = s * (33.8 + 0.05 * i + 0.025);
      // At x < -35 the straight southern sightline is the open stair down
      // the street. Look diagonally back at the masonry from that landing.
      const dx = x < -35 && side > 0 ? 0.85 : 0;
      const ray = new Ray(new Vector3(x, height, mid + side * 1.5), new Vector3(dx, 0, side).normalize());
      for (const rough of [false, true]) {
        const closed = meshes.some(mesh => hits(mesh, ray, rough ? mesh.close : 0, rough ? mesh.idx.length : mesh.close, 3));
        assert.ok(closed, JSON.stringify({ x, height, mid, side, rough }));
      }
    }
  }
});
