// The small things people wait for: a child behind an oven, and two pairs of shoes · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { puppet, drape, cowl, limb, apply } from './puppet.js';
import { inCity } from './surface.js';
import { crowd, nook } from './level/south.js';

const { sin, cos, PI, min, hypot } = Math;
const material = (key, o = {}) => inCity(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, side: T.DoubleSide, ...o }), { key: ':small-' + key });

// Four years old, hood up, flour to the elbows.
function figure() {
  const p = puppet(), ball = new T.SphereGeometry(1, 18, 14), hoop = new T.TorusGeometry(1, 0.2, 8, 30);
  p.bone('hips', null, 0, 0.2, 0); p.bone('chest', 'hips', 0, 0.24, -0.02); p.bone('head', 'chest', 0, 0.2, -0.02);
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) { p.bone('arm' + n, 'chest', s * 0.12, 0.1, -0.02); p.bone('fore' + n, 'arm' + n, 0, -0.15, 0); }
  const wool = 0x4f4339, hood = 0x6a4a3c, scarf = 0x9a7a4c, skin = 0xc79a7c, flour = 0xded6c8;
  p.part('hips', drape([[0.16, 0.13], [0, 0.17], [-0.2, 0.23]], { folds: 6, depth: 0.08, rows: 10, segments: 28, seed: 3 }), wool);
  p.part('chest', drape([[0.15, 0.055], [0.09, 0.125], [-0.12, 0.14]], { folds: 5, depth: 0.05, rows: 10, segments: 28, seed: 4 }), wool);
  p.part('chest', drape([[0.16, 0.06], [0.1, 0.15], [-0.03, 0.18]], { folds: 7, depth: 0.12, rows: 8, segments: 32, seed: 9, tatter: 0.3 }), hood);
  p.part('chest', hoop, scarf, { p: [0, 0.15, 0], r: [PI / 2, 0, 0], s: [0.088, 0.082, 0.12] });
  p.part('head', cowl(0.13, { point: 0.95, open: 0.74, depth: 0.5 }), hood, { p: [0, 0.1, 0] });
  p.part('head', ball, skin, { p: [0, 0.075, -0.05], s: [0.082, 0.095, 0.075] });
  for (const s of [-1, 1]) p.part('head', ball, 0x15100e, { p: [s * 0.031, 0.078, -0.119], s: [0.011, 0.015, 0.008] });
  p.part('head', ball, skin, { p: [0, 0.056, -0.126], s: [0.011, 0.011, 0.011] });
  for (const [x, w] of [[-0.045, 0.036], [-0.01, 0.042], [0.036, 0.04]]) p.part('head', ball, 0x3a2519, { p: [x, 0.135, -0.09], r: [0.5, 0, x * 4], s: [w, 0.034, 0.03] });
  for (const n of ['L', 'R']) { p.part('arm' + n, limb(0.046, 0.04, 0.17), wool); p.part('fore' + n, limb(0.04, 0.033, 0.12), wool); p.part('fore' + n, ball, flour, { p: [0, -0.145, 0], s: [0.026, 0.036, 0.024] }); }
  return p.spawn(material('child'));
}
const poses = {
  draw: { chest: [-0.42, 0, 0], head: [-0.35, 0, 0], armR: [1.25, 0, 0.1], foreR: [0.45, 0, 0], armL: [0.85, 0, -0.1], foreL: [0.7, 0, 0] },
  peep: { chest: [-0.12, 0, 0], head: [0.1, 0, 0], armR: [0.7, 0, 0.1], foreR: [1.3, 0, 0], armL: [0.7, 0, -0.1], foreL: [1.3, 0, 0] },
  look: { chest: [0.06, 0, 0], head: [0.5, 0, 0], armR: [0.1, 0, 0.12], foreR: [0.2, 0, 0], armL: [1.7, 0, -0.2], foreL: [0.4, 0, 0] },
};

// A clog, toe towards -Z. The hollow is only darker wood.
function clog() {
  const g = new T.SphereGeometry(1, 40, 28), p = g.attributes.position, tint = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), toe = Math.max(0, -z), open = y > 0.35 && z > -0.25 && hypot(x / 0.72, (z - 0.32) / 0.6) < 1;
    p.setXYZ(i, x * (0.036 - toe * 0.006), Math.max(-0.5, open ? 0.3 : y) * 0.036 + 0.018 + toe ** 3 * 0.012, z * 0.082); tint.push(...(open ? [0.1, 0.08, 0.07] : [1, 1, 1]));
  }
  g.setAttribute('color', new T.Float32BufferAttribute(tint, 3)); g.computeVertexNormals(); return g;
}

export function createSmall(game) {
  const { scene, state, pos } = game;
  const kid = figure(), home = nook.child; kid.root.position.set(home[0], home[1], home[2]); scene.add(kid.root); apply(kid.bones, poses.draw, 1);
  let time = 0, yaw = nook.yaw, shy = 0;

  // The new pair has always been in front of his knees. The old pair is yours to put down.
  const man = crowd[0], shoes = new T.InstancedMesh(clog(), material('clog', { roughness: 0.7 }), 4), spot = new T.Object3D(), wood = new T.Color();
  for (let i = 0; i < 4; i++) {
    const old = i > 1, side = (old ? 0.17 : -0.09) + (i % 2 ? 0.056 : -0.056), ahead = 0.5;
    // `yaw` in the plan looks along (sin, cos). The toes point the same way he does.
    spot.position.set(man.x + sin(man.yaw) * ahead + cos(man.yaw) * side, (man.y ?? 0) + 0.004, man.z + cos(man.yaw) * ahead - sin(man.yaw) * side); spot.rotation.y = man.yaw + PI + (i % 2 ? -0.05 : 0.05); spot.scale.setScalar(old ? 1.05 : 1.25); spot.updateMatrix();
    shoes.setMatrixAt(i, spot.matrix); shoes.setColorAt(i, wood.set(old ? 0x5b4636 : 0xb98a58));
  }
  shoes.castShadow = shoes.receiveShadow = true; shoes.computeBoundingSphere(); scene.add(shoes);

  return {
    kid, shoes,
    update(dt, open) {
      time += dt; shoes.count = state.f068_shoes ? 4 : 2; shoes.visible = open && hypot(pos.x - man.x, pos.z - man.z) < 26;
      const far = hypot(pos.x - home[0], pos.z - home[2]) + Math.abs(pos.y - home[1]) * 2; kid.root.visible = open && far < 45; if (!kid.root.visible || !dt) return;
      const dawn = state.f068_mourner_defeated, close = far < 3; shy = close ? min(1, shy + dt * 2) : Math.max(0, shy - dt * 0.5);
      // Come close and the drawing stops, and somebody looks round at you from inside the hood.
      const look = dawn ? 'look' : shy > 0.5 ? 'peep' : 'draw', want = dawn ? nook.mira : look === 'peep' ? Math.atan2(home[0] - pos.x, home[2] - pos.z) : nook.yaw, turn = Math.atan2(sin(want - yaw), cos(want - yaw));
      yaw += turn * min(1, dt * 4); kid.root.rotation.y = yaw; apply(kid.bones, poses[look], min(1, dt * 6));
      if (look === 'draw') { const busy = sin(time * 0.7) > -0.3 ? 1 : 0; kid.bones.foreR.rotation.z = sin(time * 4.6) * 0.24 * busy; kid.bones.foreR.rotation.x = 0.45 + sin(time * 6.1) * 0.08 * busy; }
      kid.bones.head.rotation.z = sin(time * 0.6) * 0.08; if (dawn) kid.bones.armL.rotation.x = 1.7 + sin(time * 3.4) * 0.07 * (sin(time * 0.5) > 0 ? 1 : 0);
    },
  };
}
