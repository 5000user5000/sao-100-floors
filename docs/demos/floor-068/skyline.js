// The steel that holds this sky up, and the shutters that keep the other one out · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { randomSource } from './materials.js';

const pi = Math.PI;
const RIM = 420, RISE = 128;

// Distances here are far beyond the city fog, so the steel carries its own aerial tint.
export function skyline(scene) {
  const block = new T.BoxGeometry(), drum = new T.CylinderGeometry(0.5, 0.5, 1, 20), stud = new T.CylinderGeometry(0.5, 0.62, 1, 8);
  const haze = { near: { value: new T.Color(0x1b0d11) }, amount: { value: 0.5 } };
  const steel = new T.MeshStandardMaterial({ roughness: 0.62, metalness: 0.45, fog: false });
  steel.onBeforeCompile = shader => {
    shader.uniforms.uHaze = haze.near;
    shader.uniforms.uAmount = haze.amount;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFar;\nvarying float vTall;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vFar = -mvPosition.z;
        vTall = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFar;\nvarying float vTall;\nuniform vec3 uHaze;\nuniform float uAmount;')
      .replace('#include <opaque_fragment>', `
        float air = uAmount * (1.0 - exp(-vFar * 0.0042)) * (1.0 - 0.45 * smoothstep(20.0, 260.0, vTall));
        outgoingLight = mix(outgoingLight, uHaze, air);
        #include <opaque_fragment>`);
  };
  const m = new T.Object3D(), c = new T.Color();
  function batch(geometry, items, parent = scene) {
    const mesh = new T.InstancedMesh(geometry, steel, items.length);
    items.forEach(([color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0], i) => {
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz, 'YXZ');
      m.scale.set(w, h, d);
      m.updateMatrix();
      mesh.setMatrixAt(i, m.matrix);
      mesh.setColorAt(i, c.set(color));
    });
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    parent.add(mesh);
    return mesh;
  }
  const plates = [], drums = [], rivets = [];
  // Riveted columns, thirty metres round, on the way from this floor to the next.
  const columns = 9;
  for (let i = 0; i < columns; i++) {
    const a = i / columns * pi * 2 + 0.31, r = 262;
    const x = Math.sin(a) * r, z = -30 - Math.cos(a) * r;
    drums.push([0x4a4a52, x, 130, z, 26, 480, 26]);
    for (let k = 0; k < 11; k++) {
      drums.push([k % 3 ? 0x3c3d45 : 0x5e4a3a, x, -40 + k * 36, z, 29.5, 3, 29.5]);
      for (let j = 0; j < 16; j++) {
        const b = j * pi / 8;
        rivets.push([0x65646c, x + Math.sin(b) * 13.4, -31 + k * 36, z + Math.cos(b) * 13.4, 1.3, 1.5, 1.3, pi / 2, b, 0]);
      }
    }
    for (let j = 0; j < 8; j++) {
      const b = j * pi / 4;
      plates.push([0x35363e, x + Math.sin(b) * 13, 130, z + Math.cos(b) * 13, 2.2, 470, 1.6, 0, b, 0]);
    }
    // Haunches that open like a hand under the ceiling.
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      const f = k / 3;
      plates.push([0x3b3c44, x - Math.sin(a) * 9 * k + Math.cos(a) * s * (12 + k * 17), 236 + f * 72, z + Math.cos(a) * 9 * k + Math.sin(a) * s * (12 + k * 17), 7, 34, 6, 0, -a, s * (-0.4 - f * 0.6)]);
    }
  }
  // Underside of floor 69: ring girders, radial trusses, a lattice between them.
  const top = 300;
  for (const [r, w, count] of [[70, 9, 24], [150, 11, 40], [255, 14, 60], [345, 14, 72]]) {
    for (let i = 0; i < count; i++) {
      const a = (i + 0.5) / count * pi * 2;
      plates.push([i % 4 ? 0x34353d : 0x43424a, Math.sin(a) * r, top - (r > 200 ? 8 : 0), -30 - Math.cos(a) * r, r * pi * 2 / count * 1.02, w, 6, 0, -a, 0]);
    }
  }
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * pi * 2 + 0.31;
    const mid = 210;
    for (const y of [top + 5, top - 9]) plates.push([0x383941, Math.sin(a) * mid, y, -30 - Math.cos(a) * mid, 5, 2.4, 290, 0, -a, 0]);
    for (let k = 0; k < 15; k++) {
      const r = 72 + k * 19.5;
      plates.push([0x2e2f36, Math.sin(a) * r, top - 2, -30 - Math.cos(a) * r, 1.8, 24, 1.8, (k % 2 ? 1 : -1) * 0.92, -a, 0]);
    }
  }
  batch(block, plates);
  batch(drum, drums);
  batch(stud, rivets);

  // Storm shutters round the rim. Louvred leaves in a riveted frame, closed since the long night began.
  const shutters = new T.Group();
  shutters.position.set(0, 0, -30);
  scene.add(shutters);
  const leaves = [], frame = [], random = randomSource(1068);
  const bays = 64;
  for (let i = 0; i < bays; i++) {
    const a = (i + 0.5) / bays * pi * 2;
    const sin = Math.sin(a), cos = Math.cos(a), wide = RIM * 2 * Math.tan(pi / bays);
    for (let k = 0; k < 9; k++) {
      const dent = random() < 0.1 ? 0.1 : 0;
      leaves.push([k % 2 ? 0x292a31 : 0x33333b, sin * RIM, RISE * (k + 0.5) / 9 - 26, -cos * RIM, wide * 0.94, RISE / 9 * 1.12, 2.4, 0.22 + dent, -a, dent * 0.2]);
    }
    const b = i / bays * pi * 2;
    frame.push([0x43414a, Math.sin(b) * RIM * 0.985, RISE / 2 - 60, -Math.cos(b) * RIM * 0.985, 5.6, RISE + 82, 7, 0, -b, 0]);
  }
  const leaf = batch(block, leaves, shutters);
  // One leaf in the east has split. It is evening on the other side.
  const split = new T.Mesh(block, new T.MeshBasicMaterial({ color: new T.Color(2.3, 0.86, 0.3), fog: false, toneMapped: false }));
  split.position.set(366, 45, -171);
  split.rotation.set(0, -1.134, 0.06);
  split.scale.set(0.8, 40, 0.4);
  shutters.add(split);
  // The rim itself: a cliff of plate under the shutters, always there.
  const rim = Array.from({ length: bays }, (_, i) => { const a = (i + 0.5) / bays * pi * 2; return [i % 2 ? 0x24242a : 0x2b2b32, Math.sin(a) * RIM * 1.004, -117, -30 - Math.cos(a) * RIM * 1.004, RIM * 2 * Math.tan(pi / bays) * 1.02, 300, 4, 0, -a, 0]; });
  batch(block, rim);
  batch(block, frame.map(([k, x, y, z, ...rest]) => [k, x, y, z - 30, ...rest]));

  function update(open, air) {
    // Leaves fold away under the rim. Behind them is the sky every floor of the tower shares.
    shutters.position.y = -open * (RISE + 6);
    shutters.visible = open < 0.995;
    haze.near.value.copy(air).multiplyScalar(1.5 - 0.85 * open);
    haze.amount.value = 0.8 - 0.12 * open;
    leaf.matrixAutoUpdate = false;
  }
  update(0, new T.Color(0x2a1014));
  return { update };
}
