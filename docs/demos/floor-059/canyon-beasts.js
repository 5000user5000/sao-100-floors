// Bodies of the obsidian beetle and the shear-wing hawk, built here from plain shapes; no model files. Behaviour: canyon-rules.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const mat = (color, roughness, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true, ...more });
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** As big as a cart: 4.5 m long with its horn, 3.6 m wide with its legs. Faces +z. */
export function createBeetle() {
  const shell = mat(0x14151f, 0.16, 0.35), edge = mat(0x4a3d63, 0.3, 0.3), belly = mat(0x5b4a39, 0.85), joint = mat(0x23222b, 0.5, 0.2), eye = new THREE.MeshStandardMaterial({ color: 0x2a1505, emissive: 0xffa033, emissiveIntensity: 1.6 });
  const root = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Group(); root.add(tilt); tilt.add(body); body.position.y = 0.55;
  const dome = (sx, sy, sz, half) => { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = Math.max(-0.06, p.getY(i)), z = p.getZ(i); const facet = 1 + 0.05 * Math.sin(x * 9 + z * 7) * Math.sin(y * 11); if (half) x = Math.max(0, x * half) * half; p.setXYZ(i, x * sx * facet, y * sy * facet, z * sz * facet); } g.computeVertexNormals(); return g; };
  const wings = [1, -1].map((s) => { const g = new THREE.Group(), w = mesh(dome(1.42, 1.02, 1.5, s), shell); w.position.z = -1.05; for (let i = 0; i < 4; i++) { const ridge = mesh(new THREE.ConeGeometry(0.09, 0.42, 4), edge); ridge.position.set(s * (0.42 + 0.1 * Math.sin(i * 2)), 0.92 - 0.1 * Math.abs(i - 1.2), -1.9 + i * 0.55); ridge.rotation.set(-0.5, 0, -s * 0.35); g.add(ridge); } g.add(w); g.position.z = 0.55; body.add(g); return g; });
  const under = mesh(dome(1.25, 0.4, 1.7), belly); under.rotation.z = Math.PI; under.position.set(0, 0.05, -0.4); body.add(under);
  for (let i = 0; i < 5; i++) { const rib = mesh(new THREE.TorusGeometry(0.95 - 0.12 * Math.abs(i - 2), 0.05, 4, 10, Math.PI), edge); rib.rotation.set(0, 0, Math.PI); rib.position.set(0, 0.02, -1.5 + i * 0.5); rib.scale.y = 0.42; body.add(rib); }
  const neck = mesh(dome(1.05, 0.8, 0.62), shell); neck.position.set(0, 0.02, 0.85); body.add(neck);
  const head = new THREE.Group(); head.position.set(0, 0.12, 1.4); body.add(head); const skull = mesh(dome(0.5, 0.42, 0.48), shell); head.add(skull);
  const horn = mesh(new THREE.ConeGeometry(0.13, 1.1, 5).translate(0, 0.55, 0), edge); horn.rotation.x = 0.75; horn.position.set(0, 0.25, 0.25); head.add(horn);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), eye); e.position.set(s * 0.33, 0.16, 0.32); head.add(e); const jaw = mesh(new THREE.ConeGeometry(0.07, 0.5, 4).rotateX(Math.PI / 2), joint); jaw.position.set(s * 0.18, -0.02, 0.6); jaw.rotation.y = -s * 0.35; head.add(jaw); }
  const legs = []; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const hip = new THREE.Group(), knee = new THREE.Group(); hip.position.set(s * 0.95, 0.12, 0.75 - i * 0.85); const a = mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.85, 5).rotateZ(Math.PI / 2).translate(s * 0.42, 0, 0), joint), c = mesh(new THREE.ConeGeometry(0.09, 1, 5).rotateX(Math.PI).translate(0, -0.5, 0), joint); knee.position.x = s * 0.84; knee.add(c); hip.add(a, knee); body.add(hip); legs.push({ hip, knee, s, i }); }
  let turn = 0, rear = 0, open = 0, sink = 0;
  return {
    root,
    /** b: of createCanyon(). wind: 0–1. */
    update(dt, t, b, wind) {
      const k = Math.min(1, dt * 5), over = b.state === 'over', gone = b.state === 'gone';
      turn += ((over ? Math.PI : gone ? Math.PI * 2 : 0) - turn) * Math.min(1, dt * (over ? 4.5 : 3)); rear += ((b.state === 'up' ? 0.5 : 0) - rear) * k; open += ((b.state === 'up' ? 1 : over ? 0.35 : 0) - open) * k; sink += ((gone && b.since > 0.8 ? 1 : 0) - sink) * Math.min(1, dt * 1.4);
      const lift = Math.sin(Math.min(Math.PI, turn % Math.PI)) * 1.1; tilt.rotation.set(-rear, 0, turn); tilt.position.y = lift + (over ? 1.05 * ease(turn / Math.PI) : 0) - 2.3 * sink; root.visible = sink < 0.97;
      body.position.y = 0.55 - 0.16 * wind * (b.state === 'low' ? 1 : 0) + 0.02 * Math.sin(t * 2.1 + b.s); wings.forEach((w, i) => { w.rotation.set(-0.45 * open, (i ? -1 : 1) * 0.5 * open, (i ? 1 : -1) * -0.45 * open); }); head.rotation.x = 0.12 * Math.sin(t * 1.3 + b.s) - rear * 0.4;
      for (const l of legs) { const kick = over ? 0.55 * Math.sin(t * 9 + l.i * 2 + l.s) : 0.05 * Math.sin(t * 2 + l.i); l.hip.rotation.set(0, l.s * (l.i - 1) * 0.42 + kick * 0.6, l.s * (0.5 - 0.25 * wind + kick)); l.knee.rotation.z = -l.s * (0.35 + kick); }
    }
  };
}

/** Wings 6 m from tip to tip. Flies towards +z. */
export function createHawk() {
  const back = mat(0x5a636d, 0.85, 0, { side: THREE.DoubleSide }), dark = mat(0x2c333b, 0.8, 0, { side: THREE.DoubleSide }), pale = mat(0xb9b4a6, 0.9), beak = mat(0xd8a13c, 0.5), root = new THREE.Group();
  const loft = (rings) => { const n = 8, p = [], index = []; rings.forEach(([z, r, y, f]) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; p.push(Math.cos(a) * r, y + Math.sin(a) * r * f, z); } }); for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; index.push(a, a + n, b, b, a + n, b + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index); g.computeVertexNormals(); return g; };
  root.add(mesh(loft([[-0.85, 0.02, 0, 1], [-0.55, 0.13, 0, 0.8], [-0.1, 0.23, 0, 0.9], [0.32, 0.22, 0.02, 0.95], [0.58, 0.13, 0.05, 1], [0.72, 0.14, 0.08, 1], [0.88, 0.1, 0.08, 0.95], [0.95, 0.02, 0.06, 1]]), back));
  const breast = mesh(loft([[-0.3, 0.03, -0.1, 1], [0, 0.17, -0.09, 0.8], [0.4, 0.16, -0.06, 0.8], [0.6, 0.03, -0.02, 1]]), pale); root.add(breast); const bill = mesh(new THREE.ConeGeometry(0.045, 0.2, 5).rotateX(Math.PI / 2 + 0.35), beak); bill.position.set(0, 0.03, 1); root.add(bill);
  const feather = (x, z, long, wide, a) => new THREE.PlaneGeometry(wide, long, 1, 2).rotateX(-Math.PI / 2).translate(0, 0, -long / 2).rotateY(a).translate(x, 0, z);
  const wings = [1, -1].map((s) => {
    const inner = new THREE.Group(), outer = new THREE.Group(); inner.position.set(s * 0.18, 0.06, 0.25);
    const arm = [], hand = []; for (let i = 0; i < 7; i++) arm.push(feather(s * (0.08 + i * 0.15), 0.08 - i * 0.005, 0.62 - i * 0.02, 0.2, s * 0.05 * i * 0.3)); for (let i = 0; i < 8; i++) hand.push(feather(s * (0.04 + i * 0.09), 0.05 + 0.02 * i, 0.62 + 0.08 * i, 0.15, -s * (0.12 + i * 0.14)));
    const bone = (len) => new THREE.CylinderGeometry(0.035, 0.05, len, 5).rotateZ(Math.PI / 2).translate(s * len / 2, 0.02, 0.08); inner.add(mesh(mergeGeometries(arm), back), mesh(bone(1.05), back)); outer.position.set(s * 1.05, 0, 0); outer.add(mesh(mergeGeometries(hand), dark), mesh(bone(0.75), back)); inner.add(outer); root.add(inner); return { inner, outer, s };
  });
  root.add(mesh(mergeGeometries([-2, -1, 0, 1, 2].map((i) => feather(i * 0.05, -0.6, 0.62, 0.16, i * 0.16))), dark));
  const feet = [-1, 1].map((s) => { const f = mesh(new THREE.ConeGeometry(0.05, 0.3, 4).rotateX(Math.PI), beak); f.position.set(s * 0.1, -0.24, -0.15); root.add(f); return f; });
  return { root, /** tuck: 0 gliding, 1 stooping. beat: strength of the wing beat. */ pose(t, tuck, beat) { for (const { inner, outer, s } of wings) { const w = Math.sin(t * 8) * beat; inner.rotation.set(0, s * 0.75 * tuck, s * (0.1 + 0.4 * w + 0.35 * tuck)); outer.rotation.set(0, s * 1.15 * tuck, s * (-0.06 + 0.45 * Math.sin(t * 8 - 0.7) * beat - 0.3 * tuck)); } for (const f of feet) f.rotation.x = -0.9 * tuck; } };
}
