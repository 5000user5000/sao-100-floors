// Gale-Breaker Vane-Arbiter, the floor boss of floor 59 (floors/floor-059/boss.md): a knight of cold steel, 17.6 m tall, with two
// fan wings of ribs and sailcloth, a brass flywheel in the chest and a slotted greatsword in each hand. Built here from rigid
// plates; every plate follows one bone, so the whole figure is a few skinned meshes, one for each material.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

/** The plates are drawn 4.4 m high; the figure stands four times that. */
export const SCALE = 4;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const RIBS = [3.2, 3.15, 2.85, 2.4, 1.8];                 // length of the wing ribs, top to bottom
const OPEN = [1.12, 0.72, 0.3, -0.16, -0.66], SHUT = [-1.12, -1.2, -1.28, -1.36, -1.44];
const THIGH = 1.06, SHIN = 1.02, ANKLE = 0.2;

/** Rings [y, rx, rz, cx, cz, keel] joined to a skin. arc: only from..to (0 = front, + = to the left side), then with a thickness. */
function loft(rings, { n = 20, power = 2.5, arc = null, thick = 0.025 } = {}) {
  const p = [], uv = [], at = (r, a, cut = 0) => {
    const [y, rx, rz, cx = 0, cz = 0, keel = 0] = r, s = Math.sin(a), c = Math.cos(a);
    const f = (v, k) => Math.sign(v) * Math.abs(v) ** (2 / power) * k;
    return V(cx + f(s, rx - cut), y, cz + f(c, rz - cut) + (c > 0 ? keel * c ** 8 : 0));
  };
  const quad = (a, b, c, d, u = [0, 0, 1, 1]) => {
    for (const q of [a, b, c, a, c, d]) p.push(q.x, q.y, q.z);
    const [u0, v0, u1, v1] = u;
    uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  };
  const [from, to] = arc ?? [0, Math.PI * 2], up = rings.at(-1)[0] > rings[0][0];
  const skin = (cut, out) => {
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) {
      const a = from + (to - from) * k / n, b = from + (to - from) * (k + 1) / n, r = rings[i], q = rings[i + 1], w = Math.max(r[1], r[2]);
      const c = [at(r, a, cut), at(r, b, cut), at(q, b, cut), at(q, a, cut)], u = [a * w, r[0], b * w, q[0]];
      if (out === up) quad(...c, u); else quad(c[1], c[0], c[3], c[2], u);
    }
  };
  skin(0, true);
  if (arc) {
    skin(thick, false);
    const edge = (r, flip) => { for (let k = 0; k < n; k++) { const a = from + (to - from) * k / n, b = from + (to - from) * (k + 1) / n, c = [at(r, a, thick), at(r, b, thick), at(r, b), at(r, a)]; quad(...(flip ? c.reverse() : c)); } };
    edge(rings[0], !up); edge(rings.at(-1), up);
    for (const [a, flip] of [[from, !up], [to, up]]) for (let i = 0; i + 1 < rings.length; i++) { const c = [at(rings[i], a), at(rings[i], a, thick), at(rings[i + 1], a, thick), at(rings[i + 1], a)]; quad(...(flip ? c : c.reverse())); }
  } else {
    for (const [r, top] of [[rings[0], !up], [rings.at(-1), up]]) for (let k = 0; k < n; k++) {
      const a = Math.PI * 2 * k / n, b = Math.PI * 2 * (k + 1) / n, m = V(r[3] ?? 0, r[0], r[4] ?? 0), c = top ? [m, at(r, a), at(r, b)] : [m, at(r, b), at(r, a)];
      for (const q of c) { p.push(q.x, q.y, q.z); uv.push(q.x, q.z); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return toCreasedNormals(g, 0.55);
}

/** A flat plate cut to the outline [[a, b], …], thick along the third axis, with bevelled edges. */
function plate(outline, thick, bevel = 0.012, holes = []) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, thick - 2 * bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 4 });
  return g.translate(0, 0, -(thick - 2 * bevel) / 2);
}

function sailTexture() {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 256;
  g.fillStyle = '#a9a69a'; g.fillRect(0, 0, 256, 256);
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,44,50' : '235,230,215'},${0.05 * r()})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 26, 1); }
  for (let y = 20; y < 256; y += 64) { g.fillStyle = 'rgba(40,42,48,.55)'; g.fillRect(0, y, 256, 2); g.fillStyle = 'rgba(235,232,220,.5)'; for (let x = 0; x < 256; x += 12) g.fillRect(x, y - 5, 6, 1.5); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

/** iron: the maps of worn metal ({ normalMap, roughnessMap }). */
export function createGaleKnight(iron) {
  const metal = (color, metalness, roughness, k = 0.6) => new THREE.MeshStandardMaterial({ color, metalness, roughness, normalMap: iron.normalMap, normalScale: new THREE.Vector2(k, k), roughnessMap: iron.roughnessMap });
  const MAT = {
    silver: metal(0x76828f, 0.88, 0.6, 0.14), steel: metal(0x2c343e, 0.8, 0.75, 0.3), brass: metal(0xa87530, 0.9, 0.55, 0.3),
    cloth: new THREE.MeshStandardMaterial({ color: 0xffffff, map: sailTexture(), roughness: 0.92, side: THREE.DoubleSide }),
    red: new THREE.MeshStandardMaterial({ color: 0x5a2226, roughness: 0.9, side: THREE.DoubleSide }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0c0f13, roughness: 0.7, metalness: 0.3 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x241204, emissive: 0xff9a3c, emissiveIntensity: 2.2 })
  };

  // ── Bones ─────────────────────────────────────────────────────────────
  const root = new THREE.Group(), bone = {}, list = [];
  const make = (name, parent, x, y, z) => { // x, y, z: in the figure's own space, standing straight
    const b = new THREE.Bone(), from = parent ? bone[parent].userData.at : V(0, 0, 0);
    b.name = name; b.userData.at = V(x, y, z); b.position.copy(b.userData.at).sub(from);
    (parent ? bone[parent] : root).add(b);
    bone[name] = b; list.push(b);
  };
  make('hips', null, 0, 2.32, 0); make('waist', 'hips', 0, 2.5, 0); make('chest', 'waist', 0, 2.78, 0); make('head', 'chest', 0, 3.72, 0.03); make('wheel', 'chest', 0, 3.14, 0.52);
  for (const [s, k] of [['L', 1], ['R', -1]]) {
    make(`arm${s}`, 'chest', 0.64 * k, 3.44, 0); make(`fore${s}`, `arm${s}`, 0.64 * k, 2.72, 0); make(`hand${s}`, `fore${s}`, 0.64 * k, 2.08, 0);
    make(`thigh${s}`, 'hips', 0.27 * k, 2.28, 0); make(`shin${s}`, `thigh${s}`, 0.27 * k, 2.28 - THIGH, 0); make(`foot${s}`, `shin${s}`, 0.27 * k, ANKLE, 0);
    make(`wing${s}`, 'chest', 0.2 * k, 3.34, -0.42);
    RIBS.forEach((_, i) => { make(`rib${s}${i}`, `wing${s}`, 0.2 * k, 3.34 - i * 0.05, -0.42 - i * 0.012); bone[`rib${s}${i}`].rotation.z = k > 0 ? OPEN[i] : Math.PI - OPEN[i]; });
  }
  root.updateMatrixWorld(true);

  // ── Plates ────────────────────────────────────────────────────────────
  const sets = new Map();
  const put = (key, material, g, weights) => {
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count, index = new Uint16Array(n * 4), weight = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) weights(i, (k, b, w) => { index[i * 4 + k] = list.indexOf(bone[b]); weight[i * 4 + k] = w; });
    g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
    if (!sets.has(key)) sets.set(key, { material, parts: [] });
    sets.get(key).parts.push(g);
  };
  const add = (b, mat, g, layer = 'body') => put(`${layer}:${mat}`, MAT[mat], g, (_, set) => set(0, b, 1)); // g in the figure's space
  const mirror = (g) => { // the right side is the left one turned over
    g = g.index ? g.toNonIndexed() : g.clone();
    for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const j = (i + 1) * a.itemSize + k, m = (i + 2) * a.itemSize + k; [a.array[j], a.array[m]] = [a.array[m], a.array[j]]; }
    const { position: p, normal: n } = g.attributes;
    for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
    return g;
  };
  const pair = (b, mat, g) => { add(`${b}L`, mat, g); add(`${b}R`, mat, mirror(g)); };
  const ring = (R, r, x, y, z, seg = 28) => new THREE.TorusGeometry(R, r, 8, seg).translate(x, y, z);
  const rod = (a, b, r, seg = 8) => {
    const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate(...a.clone().add(b).multiplyScalar(0.5));
  };

  // Hips: plates that hang over the thighs, and a strip of old red sailcloth
  add('hips', 'steel', loft([[2.06, 0.15, 0.14], [2.2, 0.31, 0.22], [2.46, 0.28, 0.21]]));
  add('hips', 'brass', loft([[2.4, 0.315, 0.245], [2.47, 0.32, 0.25]]));
  for (const [a, b] of [[0.28, 1.12], [1.2, 2.02], [2.1, 2.86], [-1.12, -0.28], [-2.02, -1.2], [-2.86, -2.1]]) {
    add('hips', 'silver', loft([[2.44, 0.33, 0.265], [2.2, 0.41, 0.34, 0, 0, 0]], { arc: [a, b], n: 6 }));
    add('hips', 'steel', loft([[2.24, 0.39, 0.32], [1.98, 0.47, 0.4]], { arc: [a + 0.03, b - 0.03], n: 6 }));
    add('hips', 'silver', loft([[2.02, 0.455, 0.385], [1.82, 0.51, 0.44], [1.76, 0.5, 0.43]], { arc: [a + 0.06, b - 0.06], n: 6 }));
  }
  add('hips', 'red', loft([[2.42, 0.3, 0.25], [1.9, 0.34, 0.36], [1.2, 0.36, 0.4]], { arc: [-0.2, 0.2], n: 4, thick: 0.01 }));
  add('hips', 'red', loft([[2.42, 0.3, 0.25], [1.9, 0.34, 0.38], [1.05, 0.4, 0.46]], { arc: [2.92, 3.36], n: 4, thick: 0.01 }));

  // Waist: narrow bands that slide over each other
  for (const [i, y] of [2.44, 2.54, 2.64].entries()) add('waist', i % 2 ? 'silver' : 'steel', loft([[y, 0.265 + i * 0.012, 0.215], [y + 0.07, 0.285 + i * 0.012, 0.232], [y + 0.12, 0.26 + i * 0.012, 0.21]]));

  // Chest with keel, collar and the gearbox that carries the wings
  add('chest', 'silver', loft([[2.7, 0.29, 0.235], [2.86, 0.33, 0.28, 0, 0.02, 0.04], [3.1, 0.445, 0.35, 0, 0.03, 0.07], [3.34, 0.5, 0.34, 0, 0.01, 0.05], [3.5, 0.41, 0.27, 0, -0.01, 0.01], [3.58, 0.26, 0.2]], { n: 32 }));
  add('chest', 'steel', loft([[2.68, 0.31, 0.255], [2.76, 0.32, 0.28, 0, 0, 0.03], [2.82, 0.335, 0.295, 0, 0, 0.03]], { n: 28 }));
  for (const s of [-1, 1]) add('chest', 'steel', loft([[2.95, 0.41, 0.34, 0, 0.03, 0.02], [3.3, 0.525, 0.375, 0, 0.01, 0.02], [3.42, 0.485, 0.34]], { arc: s > 0 ? [0.75, 1.5] : [-1.5, -0.75], n: 8 }));
  add('chest', 'steel', loft([[3.48, 0.33, 0.26], [3.62, 0.27, 0.24, 0, 0.01], [3.76, 0.25, 0.23, 0, 0.02, 0.02]], { arc: [-2.4, 2.4], n: 20 }));
  add('chest', 'brass', loft([[3.74, 0.262, 0.242, 0, 0.02, 0.02], [3.78, 0.262, 0.242, 0, 0.02, 0.02]], { arc: [-2.4, 2.4], n: 20 }));
  add('chest', 'steel', plate([[-0.26, 2.95], [0.26, 2.95], [0.32, 3.2], [0.24, 3.55], [-0.24, 3.55], [-0.32, 3.2]], 0.24, 0.03).translate(0, 0, -0.4));
  for (const s of [-1, 1]) add('chest', 'brass', new THREE.CylinderGeometry(0.12, 0.12, 0.12, 16).rotateX(Math.PI / 2).translate(0.2 * s, 3.3, -0.54));
  for (let i = 0; i < 4; i++) add('chest', 'silver', new THREE.BoxGeometry(0.1, 0.07, 0.1).translate(0, 3.0 + i * 0.15, -0.55));
  // Flywheel: housing on the chest, the wheel itself, and the guard that must be broken
  add('chest', 'steel', new THREE.CylinderGeometry(0.31, 0.34, 0.14, 28).rotateX(Math.PI / 2).translate(0, 3.14, 0.41));
  add('chest', 'dark', new THREE.CylinderGeometry(0.265, 0.265, 0.02, 28).rotateX(Math.PI / 2).translate(0, 3.14, 0.48));
  add('chest', 'brass', ring(0.29, 0.028, 0, 3.14, 0.49));
  add('wheel', 'brass', ring(0.2, 0.032, 0, 3.14, 0.52)); add('wheel', 'brass', new THREE.CylinderGeometry(0.055, 0.055, 0.1, 14).rotateX(Math.PI / 2).translate(0, 3.14, 0.52));
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, d = V(Math.cos(a), Math.sin(a), 0), c = V(0, 3.14, 0.52);
    add('wheel', 'brass', rod(c, c.clone().addScaledVector(d, 0.2), 0.016)); add('wheel', 'steel', new THREE.SphereGeometry(0.036, 10, 8).translate(...c.clone().addScaledVector(d, 0.2)));
  }
  for (const x of [-0.13, 0, 0.13]) add('chest', 'silver', new THREE.TorusGeometry(Math.sqrt(0.29 ** 2 - x * x), 0.016, 6, 14, Math.PI).rotateZ(-Math.PI / 2).rotateY(-Math.PI / 2).scale(1, 1, 0.42).translate(x, 3.14, 0.5), 'guard');

  // Helmet: a closed visor with one slit, and a weather vane for a crest
  add('head', 'steel', loft([[3.6, 0.15, 0.15], [3.74, 0.16, 0.17]]));
  add('head', 'silver', loft([[3.7, 0.15, 0.16], [3.82, 0.2, 0.225, 0, 0.02], [4.0, 0.215, 0.25, 0, 0.01], [4.14, 0.19, 0.225, 0, -0.01], [4.24, 0.12, 0.15, 0, -0.03], [4.28, 0.03, 0.04, 0, -0.04]], { n: 26 }));
  add('head', 'steel', loft([[3.68, 0.17, 0.19, 0, 0.03, 0.07], [3.82, 0.222, 0.262, 0, 0.03, 0.11], [3.945, 0.236, 0.28, 0, 0.02, 0.09]], { arc: [-1.25, 1.25], n: 16 }));
  add('head', 'dark', loft([[3.93, 0.222, 0.262, 0, 0.012, 0.03], [4.02, 0.222, 0.262, 0, 0.01, 0.03]], { arc: [-1.05, 1.05], n: 14 }));
  add('head', 'lamp', loft([[3.968, 0.226, 0.267, 0, 0.012, 0.035], [3.986, 0.226, 0.267, 0, 0.012, 0.035]], { arc: [-0.62, 0.62], n: 12, thick: 0.005 }));
  add('head', 'silver', loft([[4.01, 0.235, 0.275, 0, 0.02, 0.08], [4.09, 0.225, 0.262, 0, 0.005, 0.04]], { arc: [-1.3, 1.3], n: 16 }));
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) add('head', 'dark', new THREE.BoxGeometry(0.014, 0.07, 0.02).rotateY(0.45 * s).translate(s * (0.07 + i * 0.026), 3.82, 0.345 - i * 0.022));
  add('head', 'steel', plate([[0.14, 4.18], [0.02, 4.34], [-0.2, 4.44], [-0.62, 4.5], [-0.44, 4.36], [-0.56, 4.24], [-0.3, 4.16], [-0.18, 4.02]], 0.035).rotateY(-Math.PI / 2));
  add('head', 'brass', rod(V(0, 4.2, -0.04), V(0, 4.52, -0.04), 0.014)); add('head', 'brass', new THREE.SphereGeometry(0.03, 10, 8).translate(0, 4.53, -0.04));

  // Arms
  const X = 0.64;
  pair('arm', 'silver', loft([[3.38, 0.255, 0.26, X + 0.03, 0, 0.02], [3.5, 0.25, 0.25, X + 0.02, 0, 0.02], [3.62, 0.18, 0.19, X], [3.68, 0.06, 0.07, X - 0.02]], { n: 24 }));
  pair('arm', 'brass', loft([[3.355, 0.262, 0.267, X + 0.03, 0, 0.02], [3.385, 0.262, 0.267, X + 0.03, 0, 0.02]], { n: 24 }));
  pair('arm', 'steel', loft([[3.2, 0.235, 0.24, X + 0.03], [3.4, 0.225, 0.23, X + 0.02]], { n: 24 }));
  pair('arm', 'silver', loft([[3.02, 0.2, 0.205, X + 0.02], [3.25, 0.195, 0.2, X + 0.02]], { n: 22 }));
  pair('arm', 'silver', plate([[-0.16, 3.46], [-0.2, 3.72], [-0.42, 4.02], [-0.06, 3.78], [0.12, 3.5]], 0.03).rotateY(-Math.PI / 2).translate(X + 0.12, 0, 0)); // a fin on each shoulder
  pair('arm', 'steel', loft([[3.2, 0.14, 0.14, X], [2.95, 0.15, 0.15, X], [2.74, 0.115, 0.115, X]], { n: 16 }));
  pair('fore', 'silver', loft([[2.84, 0.08, 0.08, X], [2.78, 0.15, 0.15, X], [2.7, 0.165, 0.17, X], [2.6, 0.12, 0.12, X]], { n: 18 }));
  pair('fore', 'brass', new THREE.CylinderGeometry(0.085, 0.085, 0.06, 14).rotateZ(Math.PI / 2).translate(X + 0.17, 2.72, 0));
  pair('fore', 'silver', loft([[2.62, 0.13, 0.13, X], [2.5, 0.175, 0.17, X, 0, 0.03], [2.28, 0.13, 0.13, X, 0, 0.02], [2.18, 0.16, 0.155, X]], { n: 20 }));
  pair('fore', 'steel', plate([[-0.06, 2.6], [-0.34, 2.72], [-0.2, 2.4], [-0.06, 2.24]], 0.03).rotateY(-Math.PI / 2).translate(X, 0, -0.06));
  pair('hand', 'steel', loft([[2.18, 0.1, 0.11, X], [2.08, 0.12, 0.125, X], [1.98, 0.1, 0.12, X], [1.94, 0.06, 0.09, X]], { n: 14, power: 3.2 }));
  // Greatswords with slots that whistle
  const flat = (g) => g.rotateY(-Math.PI / 2).translate(X, 2.07, 0); // outline drawn as (length along +z, height)
  const slot = (a, b) => [[a, -0.03], [a + 0.06, 0.03], [b, 0.03], [b - 0.06, -0.03]];
  pair('hand', 'silver', flat(plate([[0.36, -0.12], [0.5, -0.17], [2.55, -0.15], [3.05, 0.02], [2.75, 0.13], [0.5, 0.15], [0.36, 0.12]], 0.06, 0.024, [slot(0.75, 1.25), slot(1.4, 1.9), slot(2.02, 2.42)])));
  pair('hand', 'steel', flat(plate([[0.24, -0.3], [0.33, -0.34], [0.42, -0.14], [0.44, 0.14], [0.36, 0.34], [0.26, 0.3], [0.3, 0]], 0.1, 0.02)));
  pair('hand', 'dark', rod(V(X, 2.07, -0.42), V(X, 2.07, 0.3), 0.036, 10)); pair('hand', 'brass', new THREE.SphereGeometry(0.065, 12, 10).translate(X, 2.07, -0.45));

  // Legs
  const L = 0.27, K = 2.28 - THIGH;
  pair('thigh', 'steel', loft([[2.34, 0.15, 0.16, L], [2.05, 0.185, 0.19, L], [1.6, 0.145, 0.15, L], [1.3, 0.11, 0.12, L]], { n: 18 }));
  pair('thigh', 'silver', loft([[2.1, 0.205, 0.21, L, 0, 0.02], [1.75, 0.185, 0.19, L, 0, 0.03], [1.42, 0.145, 0.16, L, 0, 0.02]], { arc: [-1.7, 1.9], n: 14 }));
  pair('shin', 'silver', loft([[K + 0.17, 0.09, 0.1, L, 0.02], [K + 0.1, 0.15, 0.17, L, 0.02, 0.05], [K - 0.02, 0.16, 0.18, L, 0.02, 0.06], [K - 0.14, 0.12, 0.13, L, 0.01]], { n: 18 }));
  pair('shin', 'brass', new THREE.CylinderGeometry(0.08, 0.08, 0.05, 14).rotateZ(Math.PI / 2).translate(L + 0.16, K + 0.03, 0.01));
  pair('shin', 'steel', loft([[K - 0.06, 0.11, 0.12, L], [0.85, 0.145, 0.16, L, -0.02], [0.5, 0.11, 0.115, L], [0.16, 0.1, 0.11, L]], { n: 18 }));
  pair('shin', 'silver', loft([[K - 0.1, 0.14, 0.155, L, 0.01, 0.03], [0.85, 0.168, 0.18, L, -0.01, 0.06], [0.45, 0.13, 0.14, L, 0, 0.04], [0.24, 0.15, 0.165, L, 0, 0.03]], { arc: [-2.1, 2.1], n: 18 }));
  pair('foot', 'steel', plate([[-0.2, 0.015], [0.42, 0.015], [0.5, 0.05], [0.28, 0.17], [0.12, 0.25], [-0.14, 0.26], [-0.22, 0.12]], 0.24, 0.03).rotateY(-Math.PI / 2).translate(L, 0, 0));
  pair('foot', 'silver', plate([[0.02, 0.2], [0.13, 0.27], [0.3, 0.19], [0.46, 0.09], [0.4, 0.06], [0.24, 0.13]], 0.27, 0.02).rotateY(-Math.PI / 2).translate(L, 0, 0));

  // Rivets, and rungs for the fitters who built it: they show how large it is from close by
  const rivet = (x, y, z) => new THREE.SphereGeometry(0.012, 6, 4).translate(x, y, z);
  const rivets = (b, y, rx, rz, cx, cz, from, to, n, power = 2.5) => { for (let i = 0; i < n; i++) { const a = from + (to - from) * i / (n - 1), s = Math.sin(a), c = Math.cos(a), f = (v, k) => Math.sign(v) * Math.abs(v) ** (2 / power) * k; (b.length > 5 || b === 'hips' || b === 'chest' ? add : pair)(b, 'brass', rivet(cx + f(s, rx), y, cz + f(c, rz))); } };
  rivets('shin', 0.29, 0.147, 0.16, L, 0, -2, 2, 11); rivets('shin', K - 0.14, 0.142, 0.157, L, 0.01, -2, 2, 11);
  rivets('thigh', 1.46, 0.149, 0.163, L, 0.02, -1.6, 1.8, 9); rivets('thigh', 2.05, 0.204, 0.209, L, 0.02, -1.6, 1.8, 11);
  rivets('arm', 3.42, 0.256, 0.259, X + 0.03, 0.02, 0, 5.9, 18); rivets('arm', 3.06, 0.201, 0.206, X + 0.02, 0, 0, 5.9, 14);
  rivets('fore', 2.21, 0.152, 0.148, X, 0, 0, 5.8, 12); rivets('fore', 2.56, 0.153, 0.15, X, 0, 0, 5.8, 12);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; add('chest', 'silver', rivet(Math.cos(a) * 0.315, 3.14 + Math.sin(a) * 0.315, 0.482)); }
  for (let i = 0; i < 8; i++) { const y = 0.3 + i * 0.095, z = -0.2; pair('shin', 'dark', rod(V(L - 0.06, y, z), V(L + 0.06, y, z), 0.008, 6)); for (const s of [-1, 1]) pair('shin', 'dark', rod(V(L + 0.06 * s, y, z), V(L + 0.06 * s, y, -0.07), 0.008, 6)); }

  // Wings: steel ribs with a blade at the tip, sailcloth between them
  const spot = (s, i, along, z = 0) => V(RIBS[i] * along, 0, z).applyMatrix4(bone[`rib${s}${i}`].matrixWorld);
  for (const s of ['L', 'R']) {
    RIBS.forEach((len, i) => {
      const b = `rib${s}${i}`, m = bone[b].matrixWorld;
      add(b, 'steel', plate([[0, -0.07], [len * 0.55, -0.05], [len * 0.86, -0.03], [len * 0.86, 0.03], [len * 0.55, 0.05], [0, 0.07]], 0.07).applyMatrix4(m), 'wing');
      add(b, 'silver', plate([[len * 0.78, -0.045], [len * 0.9, -0.13], [len, 0], [len * 0.92, 0.07], [len * 0.78, 0.045]], 0.04, 0.016).applyMatrix4(m), 'wing');
      add(b, 'brass', new THREE.CylinderGeometry(0.05, 0.05, 0.11, 12).rotateX(Math.PI / 2).translate(len * 0.55, 0, 0).applyMatrix4(m), 'wing');
      if (!i) return;
      const p = [], uv = [], w = [], U = 7, W = 4, at = (u, v) => {
        const k = 0.1 + u * (0.82 - 0.13 * Math.sin(Math.PI * v)), sag = -0.1 * Math.sin(Math.PI * v) * Math.sin(Math.PI * Math.min(1, u * 1.1));
        return [spot(s, i - 1, k, sag).lerp(spot(s, i, k, sag), v), [k * 1.6, v * 0.8 + i], v];
      };
      for (let u = 0; u < U; u++) for (let v = 0; v < W; v++) {
        const c = [at(u / U, v / W), at((u + 1) / U, v / W), at((u + 1) / U, (v + 1) / W), at(u / U, (v + 1) / W)];
        for (const k of [0, 1, 2, 0, 2, 3]) { p.push(...c[k][0]); uv.push(...c[k][1]); w.push(c[k][2]); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      put('wing:cloth', MAT.cloth, toCreasedNormals(g, 1), (k, set) => { set(0, `rib${s}${i - 1}`, 1 - w[k]); set(1, b, w[k]); });
    });
    // Two stays a side hold the fan open: the four ropes to be cut in the second phase
    [0, 3].forEach((i, k) => {
      const a = V(s === 'L' ? 0.12 : -0.12, k ? 3.02 : 3.5, -0.56), g = rod(a, spot(s, i, 0.72, -0.05), 0.02, 6), far = spot(s, i, 0.72, -0.05), q = V(0, 0, 0), P = g.toNonIndexed().attributes.position;
      put(`stay${s}${k}:steel`, MAT.steel, g, (n, set) => { const out = q.fromBufferAttribute(P, n).distanceTo(a) > q.distanceTo(far); set(0, out ? `rib${s}${i}` : 'chest', 1); });
    });
  }

  const skeleton = new THREE.Skeleton(list), meshes = {}; let triangles = 0;
  for (const [key, { material, parts }] of sets) {
    const mesh = new THREE.SkinnedMesh(mergeGeometries(parts.map((g) => { for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].includes(n)) g.deleteAttribute(n); return g; })), material);
    mesh.name = key; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    root.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
    meshes[key] = mesh; triangles += mesh.geometry.attributes.position.count / 3;
  }

  // ── Poses ─────────────────────────────────────────────────────────────
  const now = structuredClone(BASE), want = structuredClone(BASE);
  // Feet: at = where in the figure's own space; the rest is the place on the ground and the step it is taking
  const stand = { L: { at: [...BASE.footL], x: 0, z: 0, yaw: 0, t: 1, from: [0, 0, 0] }, R: { at: [...BASE.footR], x: 0, z: 0, yaw: 0, t: 1, from: [0, 0, 0] } };
  const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let stepping = false, vx = 0, vz = 0, lastX = 0, lastZ = 0;
  function footwork(dt, onStep) {
    const ry = root.rotation.y, c = Math.cos(ry), s = Math.sin(ry), k = Math.min(1, dt * 6);
    if (dt > 0) { vx += ((root.position.x - lastX) / dt - vx) * k; vz += ((root.position.z - lastZ) / dt - vz) * k; }
    lastX = root.position.x; lastZ = root.position.z;
    const goal = {}, off = {};
    for (const f of ['L', 'R']) {
      const [x, z, yaw] = now[`foot${f}`];
      goal[f] = [root.position.x + SCALE * (c * x + s * z), root.position.z + SCALE * (-s * x + c * z), ry + yaw];
      off[f] = Math.hypot(goal[f][0] - stand[f].x, goal[f][1] - stand[f].z) + Math.abs(angle(goal[f][2] - stand[f].yaw)) * 1.6;
    }
    if (stepping && stand.L.t >= 1 && stand.R.t >= 1) {
      const f = off.L >= off.R ? 'L' : 'R';
      if (off[f] > 0.8) Object.assign(stand[f], { t: 0, from: [stand[f].x, stand[f].z, stand[f].yaw] });
    }
    for (const f of ['L', 'R']) {
      const o = stand[f], [gx, gz, gy] = goal[f], pose = now[`foot${f}`]; let up = 0;
      if (o.t < 1) {
        o.t = Math.min(1, o.t + dt / 0.46);
        const q = o.t * o.t * (3 - 2 * o.t), lead = stepping ? 0.3 : 0;
        o.x = o.from[0] + (gx + vx * lead - o.from[0]) * q; o.z = o.from[1] + (gz + vz * lead - o.from[1]) * q; o.yaw = o.from[2] + angle(gy - o.from[2]) * q;
        up = Math.sin(Math.PI * o.t) * 0.17;
        if (o.t >= 1) onStep?.(o.x, o.z);
      } else if (!stepping) { const q = 1 - Math.exp(-14 * dt); o.x += (gx - o.x) * q; o.z += (gz - o.z) * q; o.yaw += angle(gy - o.yaw) * q; }
      const dx = (o.x - root.position.x) / SCALE, dz = (o.z - root.position.z) / SCALE;
      o.at = [c * dx - s * dz, s * dx + c * dz, angle(o.yaw - ry), pose[3] + up, pose[4] - up * 0.8];
    }
  }
  const e = new THREE.Euler(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m = new THREE.Matrix4(), hipAt = V(0, 0, 0), d = V(0, 0, 0), side = V(0, 0, 0), fwd = V(0, 0, 0);
  function leg(s, k) { // bends the knee so that the foot stays where it stands
    const [x, z, yaw, lift, pitch] = stand[s].at;
    hipAt.set(0.27 * k, -0.04, 0).applyQuaternion(bone.hips.quaternion).add(bone.hips.position);
    d.set(x, ANKLE + lift, z).sub(hipAt);
    const far = Math.min(d.length(), THIGH + SHIN - 0.004); d.normalize();
    const bend = Math.acos(THREE.MathUtils.clamp((THIGH ** 2 + far ** 2 - SHIN ** 2) / (2 * THIGH * far), -1, 1)), knee = Math.PI - Math.acos(THREE.MathUtils.clamp((THIGH ** 2 + SHIN ** 2 - far ** 2) / (2 * THIGH * SHIN), -1, 1));
    fwd.set(Math.sin(yaw), 0, Math.cos(yaw)); d.negate(); side.crossVectors(d, fwd).normalize(); fwd.crossVectors(side, d);
    q1.setFromRotationMatrix(m.makeBasis(side, d, fwd)).multiply(q2.setFromAxisAngle(V(1, 0, 0), -bend)); // the thigh, in the figure's space
    bone[`thigh${s}`].quaternion.copy(q2.copy(bone.hips.quaternion).invert().multiply(q1));
    bone[`shin${s}`].quaternion.setFromAxisAngle(V(1, 0, 0), knee);
    q1.multiply(bone[`shin${s}`].quaternion);
    bone[`foot${s}`].quaternion.copy(q1.invert()).multiply(q2.setFromEuler(e.set(pitch, yaw, 0, 'YXZ')));
  }
  function apply(t) {
    const breath = Math.sin(t * 0.8) * now.life[0];
    bone.hips.position.set(...now.hip); bone.hips.position.y -= breath * 0.012;
    for (const b of ['hips', 'waist', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR']) bone[b].rotation.set(...now[b]);
    bone.chest.rotation.x += breath * 0.018;
    for (const [s, k] of [['L', 1], ['R', -1]]) {
      const [open, back, tilt] = now[`wing${s}`];
      bone[`wing${s}`].rotation.set(0, back * k, tilt * k);
      RIBS.forEach((_, i) => { const a = THREE.MathUtils.lerp(SHUT[i], OPEN[i], open) + open * now.life[0] * 0.022 * Math.sin(t * 2.4 + i * 0.9); bone[`rib${s}${i}`].rotation.z = k > 0 ? a : Math.PI - a; });
      leg(s, k);
    }
  }
  apply(0);
  root.scale.setScalar(SCALE);

  const a3 = V(0, 0, 0), b3 = V(0, 0, 0), HEEL = V(0, 0, -0.1), TOE = V(0, 0, 0.38), HILT = V(0, -0.01, 0.3), TIP = V(0, -0.01, 3.02);
  /** One foot as solids() gives it. */
  const foot = (i) => { const m = bone[i ? 'footR' : 'footL'].matrixWorld; a3.copy(HEEL).applyMatrix4(m); b3.copy(TOE).applyMatrix4(m); return [a3.x, a3.z, b3.x, b3.z, 0.15 * SCALE]; };
  /** What stands in the way on the ground, as [ax, az, bx, bz, half width] in the world: the feet, and a blade where it is below `high`. */
  function solids(high = 1.9) {
    const out = [];
    for (const s of ['L', 'R']) {
      a3.copy(HEEL).applyMatrix4(bone[`foot${s}`].matrixWorld); b3.copy(TOE).applyMatrix4(bone[`foot${s}`].matrixWorld);
      if (Math.min(a3.y, b3.y) < high + 1) out.push([a3.x, a3.z, b3.x, b3.z, 0.15 * SCALE]);
      a3.setFromMatrixPosition(bone[`shin${s}`].matrixWorld); b3.setFromMatrixPosition(bone[`foot${s}`].matrixWorld);
      if (a3.y < high) out.push([a3.x, a3.z, b3.x, b3.z, 0.16 * SCALE]); // kneeling
      a3.copy(HILT).applyMatrix4(bone[`hand${s}`].matrixWorld); b3.copy(TIP).applyMatrix4(bone[`hand${s}`].matrixWorld);
      if (a3.y < b3.y) { const c = a3.clone(); a3.copy(b3); b3.copy(c); }
      if (b3.y < high) { if (a3.y > high) a3.lerp(b3, (a3.y - high) / (a3.y - b3.y)); out.push([a3.x, a3.z, b3.x, b3.z, 0.05 * SCALE]); }
    }
    return out;
  }
  return {
    root, bone, meshes, solids, foot, triangles, material: MAT, spin: 2,
    /** flip: the other side leads. step: the feet stay on the ground and follow by steps; else they go along with the body. */
    pose(name, { flip = false, step = false } = {}) {
      const to = { ...structuredClone(BASE), ...structuredClone(POSES[name] ?? {}) };
      if (flip) {
        for (const k of ['arm', 'fore', 'hand', 'foot', 'wing']) [to[`${k}L`], to[`${k}R`]] = [to[`${k}R`], to[`${k}L`]];
        for (const k in to) { const v = to[k]; if (k === 'hip') v[0] *= -1; else if (/^foot/.test(k)) { v[0] *= -1; v[2] *= -1; } else if (!/^(life|wing)/.test(k)) { v[1] *= -1; v[2] *= -1; } }
      }
      for (const k of ['footL', 'footR']) while (to[k].length < 5) to[k].push(0);
      Object.assign(want, to); stepping = step;
    },
    /** To the pose at once, for a new start. */
    snap() { for (const k in now) now[k] = [...want[k]]; lastX = root.position.x; lastZ = root.position.z; vx = vz = 0; const was = stepping; stepping = false; stand.L.t = stand.R.t = 1; footwork(9); stepping = was; },
    /** World place of the flywheel, and of an ankle (0 left, 1 right). */
    wheelAt: (out) => out.setFromMatrixPosition(bone.wheel.matrixWorld),
    ankleAt: (i, out) => out.setFromMatrixPosition(bone[i ? 'footR' : 'footL'].matrixWorld),
    /** wings: with ribs, cloth and stays. guard: the bars before the flywheel. */
    show({ wings = true, guard = true }) { for (const key in meshes) { if (/^(wing|stay)/.test(key)) meshes[key].visible = wings; if (/^guard/.test(key)) meshes[key].visible = guard; } },
    update(dt, t, pace = 2.6, onStep) {
      const k = 1 - Math.exp(-pace * dt);
      for (const key in now) for (let i = 0; i < now[key].length; i++) now[key][i] += (want[key][i] - now[key][i]) * k;
      footwork(dt, onStep);
      apply(t);
      bone.wheel.rotation.z -= dt * this.spin;
    }
  };
}

// hip: place of the hips. foot: x, z, turned, lifted. wing: open 0–1, swept back, tilted up. Arms: x forward is negative.
const BASE = {
  life: [1], hip: [0, 2.24, 0], hips: [0, 0, 0], waist: [0.02, 0, 0], chest: [0.03, 0, 0], head: [0, 0, 0],
  armL: [0.12, 0, 0.2], armR: [0.12, 0, -0.2], foreL: [-0.42, 0, 0], foreR: [-0.42, 0, 0], handL: [1.0, 0.12, 0], handR: [1.0, -0.12, 0],
  footL: [0.36, 0.08, 0.3, 0, 0], footR: [-0.36, -0.06, -0.3, 0, 0], wingL: [0.55, 0.5, 0], wingR: [0.55, 0.5, 0]
};
export const POSES = {
  idle: {},
  // A statue in the middle of the ring until the gates open
  statue: { life: [0], hip: [0, 2.26, 0], chest: [0.12, 0, 0], head: [0.3, 0, 0], armL: [-0.2, 0, 0.06], armR: [-0.2, 0, -0.06], foreL: [-0.5, -0.2, 0], foreR: [-0.5, 0.2, 0], handL: [1.27, -0.35, 0], handR: [1.27, 0.35, 0],
    footL: [0.3, 0, 0.2, 0], footR: [-0.3, 0, -0.2, 0], wingL: [0.02, 1.15, 0], wingR: [0.02, 1.15, 0] },
  spread: { hip: [0, 2.18, 0], chest: [-0.14, 0, 0], head: [0.05, 0, 0], armL: [0.3, 0, 0.55], armR: [0.3, 0, -0.55], foreL: [-0.3, 0, 0], foreR: [-0.3, 0, 0], handL: [0.75, 0.3, 0], handR: [0.75, -0.3, 0],
    footL: [0.46, 0.2, 0.35, 0], footR: [-0.46, -0.24, -0.35, 0], wingL: [1, 0.05, 0.1], wingR: [1, 0.05, 0.1] },
  // Tailwind Cleave: wings back and full, both swords level at the wind
  cleave: { hip: [0, 1.86, -0.1], hips: [0.12, -0.5, 0], waist: [0.1, -0.2, 0], chest: [0.2, -0.25, 0], head: [-0.25, 0.85, 0], armL: [-0.9, 0.2, 0.25], armR: [0.75, 0, -0.75], foreL: [-0.55, 0, 0], foreR: [-0.35, 0, 0], handL: [1.35, 0.5, 0], handR: [-0.3, -0.5, 0],
    footL: [0.42, 0.75, 0.1, 0], footR: [-0.4, -0.85, -0.8, 0], wingL: [1, 0.75, 0.15], wingR: [1, 0.75, 0.15] },
  // Vane Sweep: one wing pressed to the floor
  sweep: { hip: [0.1, 1.72, 0], hips: [0.05, 0.35, -0.22], waist: [0.05, 0.2, -0.16], chest: [0.2, 0.3, -0.3], head: [0, -0.5, 0.45], armL: [0.45, 0, 0.35], armR: [-0.7, 0, -0.5], foreL: [-0.9, 0, 0], foreR: [-1.0, 0, 0], handL: [0.3, 0, 0], handR: [0.6, 0, 0],
    footL: [0.72, 0.25, 0.5, 0], footR: [-0.62, -0.3, -0.5, 0], wingL: [0.8, -0.35, -0.58], wingR: [1, 0.45, 0.3] },
  // The blows themselves
  cleaved: { hip: [0, 1.8, 0.12], hips: [0.2, 0.45, 0], waist: [0.15, 0.25, 0], chest: [0.28, 0.2, 0], head: [-0.4, -0.6, 0], armL: [0.2, 0, 0.75], armR: [-1.0, 0.2, -0.1], foreL: [-0.3, 0, 0], foreR: [-0.25, 0, 0], handL: [0, 0.5, 0], handR: [0.9, 0.5, 0],
    footL: [0.42, 0.7, 0.15, 0], footR: [-0.4, -0.8, -0.6, 0], wingL: [1, 0.95, 0.1], wingR: [1, 0.95, 0.1] },
  swept: { hip: [0, 1.76, 0], hips: [0.08, -0.55, 0.05], waist: [0.05, -0.35, 0], chest: [0.15, -0.35, -0.1], head: [0, 0.7, 0], armL: [-0.5, 0, 0.5], armR: [0.5, 0, -0.5], foreL: [-0.4, 0, 0], foreR: [-0.4, 0, 0], handL: [0.75, 0.2, 0], handR: [0.1, -0.2, 0],
    footL: [0.62, 0.3, 0.1, 0], footR: [-0.6, -0.3, -0.5, 0], wingL: [1, -0.5, -0.5], wingR: [0.9, 0.7, 0.25] },
  aloft: { hip: [0, 2.2, 0], hips: [0.2, 0, 0], chest: [0.1, 0, 0], head: [0.3, 0, 0], armL: [-2.2, 0, 0.35], armR: [-2.2, 0, -0.35], foreL: [-0.45, 0, 0], foreR: [-0.45, 0, 0], handL: [0.9, 0, 0], handR: [0.9, 0, 0],
    footL: [0.26, -0.3, 0.1, 0.35, 0.7], footR: [-0.26, -0.45, -0.1, 0.5, 0.8], wingL: [1, 0.15, 0.25], wingR: [1, 0.15, 0.25] },
  landed: { hip: [0, 1.4, -0.1], hips: [0.4, 0, 0], waist: [0.15, 0, 0], chest: [0.25, 0, 0], head: [-0.4, 0, 0], armL: [-0.9, 0, 0.35], armR: [-0.9, 0, -0.35], foreL: [-0.35, 0, 0], foreR: [-0.35, 0, 0], handL: [0.62, 0.15, 0], handR: [0.62, -0.15, 0],
    footL: [0.55, 0.2, 0.5, 0], footR: [-0.55, -0.15, -0.5, 0], wingL: [0.9, 0.3, 0.3], wingR: [0.9, 0.3, 0.3] },
  // Flywheel Counter: behind both blades
  counter: { hip: [0, 1.95, -0.05], chest: [0.05, 0, 0], head: [0.15, 0, 0], armL: [-0.85, 0, -0.1], armR: [-0.85, 0, 0.1], foreL: [-0.95, -0.45, 0], foreR: [-0.95, 0.45, 0], handL: [0.65, -0.2, 0.3], handR: [0.65, 0.2, -0.3],
    footL: [0.45, 0.25, 0.3, 0], footR: [-0.45, -0.2, -0.3, 0], wingL: [0.7, 0.8, 0], wingR: [0.7, 0.8, 0] },
  // On its knees, propped on both arms, the flywheel hanging low before it
  kneel: { hip: [0, 0.8, -0.1], hips: [0.85, 0, 0], waist: [0.35, 0, 0], chest: [0.3, 0, 0], head: [-0.75, 0, 0], armL: [-1.7, 0, 0.6], armR: [-1.7, 0, -0.6], foreL: [-0.35, 0, 0], foreR: [-0.35, 0, 0], handL: [0.5, 0.5, 0], handR: [0.5, -0.5, 0],
    footL: [0.42, -0.3, 0.15, 0.26, 1.2], footR: [-0.42, -0.3, -0.15, 0.26, 1.2], wingL: [0.35, 0.7, -0.5], wingR: [0.35, 0.7, -0.5] },
  // Last phase, without wings: low, both blades ready
  bare: { hip: [0, 1.74, -0.06], hips: [0.22, 0.3, 0], waist: [0.16, 0.1, 0], chest: [0.22, 0.1, 0], head: [-0.5, -0.45, 0], armL: [0.7, 0, 0.55], armR: [-0.95, -0.2, -0.3], foreL: [-0.6, 0, 0], foreR: [-0.95, 0.3, 0], handL: [0.2, 0.3, 0], handR: [1.25, 0.6, 0],
    footL: [0.5, -0.65, 0.7, 0], footR: [-0.42, 0.62, -0.1, 0] }
};
