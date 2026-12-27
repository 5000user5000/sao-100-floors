// The land beyond the walkable part of floor 59, and the Windspine Spire that stands on it and carries floor 60. Drawn by the
// town, the spire and the boss room, so that the ground meets the dome in all of them. Nothing here can be walked on.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const HALF = 190, FAR = 1700, TAU = Math.PI * 2; // half the side of the town's ground; how far the hills go
/** Where the spire stands, seen from the town: north-east (map.yaml windspine-spire), nearer than on the map. */
export const SPIRE = { x: 330, z: -285, deck: 208, ceiling: 246, dome: 310 };

const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const waves = (x, z) => Math.sin(x * 0.0061 + 1.3) * Math.cos(z * 0.0053 - 0.4) + 0.55 * Math.sin(x * 0.0127 - z * 0.0093 + 2.1) + 0.3 * Math.cos(x * 0.021 + z * 0.026);

/** near(x, z): height of the ground at the edge it joins. */
export function landHeight(x, z, near) {
  const cx = Math.min(HALF, Math.max(-HALF, x)), cz = Math.min(HALF, Math.max(-HALF, z)), out = Math.hypot(x - cx, z - cz), r = Math.hypot(x, z);
  const hills = 26 * waves(x, z) + 14 + 95 * ease(500, 1300, r) * (0.75 + 0.25 * waves(z * 1.7, x * 1.4)), level = near(cx, cz);
  const h = level + (hills - level) * ease(20, 330, out);
  return h + (-8 - h) * ease(150, 60, Math.hypot(x - SPIRE.x, z - SPIRE.z)); // level ground for the spire
}

/** near: see above; without it the middle is filled too. y: height of the town's ground in this scene. centre: what lies at the origin.
 *  eye: how high above the town one looks from; carve(x, z): how far to let the land down where a page draws finer ground itself. High up the land ends below the horizon, and mist fills what is between. */
export function buildHorizon(scene, { near = null, y = 0, centre = { x: 0, z: 0 }, spire = true, eye = 0, carve = null } = {}) {
  const group = new THREE.Group(), flat = near ?? (() => 0), N = 180, p = [], c = [], index = [], low = new THREE.Color(0x3b6036), high = new THREE.Color(0x66766a), rock = new THREE.Color(0x59616a), tint = new THREE.Color();
  const rings = near ? [-3, 0, 14, 34, 60, 95, 140, 195, 260, 340, 430, 540, 670, 820, 1000, 1200, 1450] : [-189, -120, -60, 0, 34, 80, 140, 200, 270, 350, 440, 550, 680, 830, 1010, 1210, 1450];
  for (const [j, d] of rings.entries()) for (let i = 0; i <= N; i++) {
    const a = i / N * TAU, square = HALF / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), round = ease(0, 500, d), r = (square + (HALF * 1.2 - square) * round) * (d < 0 ? (HALF + d) / HALF : 1) + Math.max(0, d);
    const x = Math.cos(a) * Math.min(r, FAR), z = Math.sin(a) * Math.min(r, FAR), h = landHeight(x, z, flat) - (near && d < 0 ? 0.8 : 0) - (carve ? carve(x, z) : 0);
    p.push(x, h, z); tint.copy(low).lerp(high, ease(10, 90, h)).lerp(rock, 0.55 * ease(0.2, 1.1, Math.abs(waves(x * 2.3, z * 2.1)))).multiplyScalar(0.92 + 0.16 * Math.abs(Math.sin(i * 12.9 + j * 78.2)));
    c.push(tint.r, tint.g, tint.b);
    if (j && i < N) { const k = j * (N + 1) + i, o = k - N - 1; index.push(o, o + 1, k, k, o + 1, k + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(index); g.computeVertexNormals();
  group.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 })));
  if (eye) {
    const mist = new THREE.CylinderGeometry(1600, 1600, eye + 260, 64, 12, true).translate(0, eye / 2, 0), rgba = [], P = mist.attributes.position;
    for (let i = 0; i < P.count; i++) rgba.push(1, 1, 1, 1 - ease(eye + 40, eye + 130, P.getY(i)));
    mist.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
    group.add(new THREE.Mesh(mist, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.BackSide })));
  }
  if (!near) group.add(farTown());
  if (spire) group.add(buildSpire());
  group.position.set(-centre.x, y, -centre.z);
  scene.add(group);
  return group;
}

/** Danac as one sees it from the spire: walls, roofs and windmills, some hundred metres away. */
function farTown() {
  const parts = { wall: [], roof: [], sail: [] }, block = (list, x, y, z, w, h, d, turn = 0) => list.push(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z).toNonIndexed());
  for (const [x, z, w, d] of [[28, 40, 212, 3], [28, -104, 212, 3], [134, -32, 3, 147], [-78, -32, 3, 147]]) block(parts.wall, x, 4, z, w, 8, d);
  for (let i = 0; i < 12; i++) for (let k = 0; k < 8; k++) {
    const x = -66 + i * 16.5, z = -92 + k * 17, r = Math.abs(Math.sin(i * 12.9 + k * 78.2) * 43.7) % 1; if (Math.hypot(x, z) < 26) continue;
    if ((i * 3 + k) % 9 === 0) { parts.wall.push(new THREE.CylinderGeometry(3, 4.4, 17, 10).translate(x, 8.5, z).toNonIndexed()); parts.roof.push(new THREE.ConeGeometry(4, 5, 10).translate(x, 19.5, z).toNonIndexed()); for (const a of [0.4, 0.4 + Math.PI / 2]) parts.sail.push(new THREE.BoxGeometry(22, 1.7, 0.4).rotateZ(a).translate(x, 17, z + 4.6).toNonIndexed()); continue; }
    const w = 8 + 3 * r, h = 5 + 3 * r; block(parts.wall, x, h / 2, z, w, h, 8); parts.roof.push(new THREE.CylinderGeometry(0.01, 4.9, 4, 4, 1).rotateY(Math.PI / 4).scale(w / 6.6, 1, 1.3).translate(x, h + 2, z).toNonIndexed());
  }
  const group = new THREE.Group(); for (const [k, color] of [['wall', 0x8f7f62], ['roof', 0x6e3f30], ['sail', 0xe0dccf]]) group.add(new THREE.Mesh(mergeGeometries(parts[k]), new THREE.MeshStandardMaterial({ color, roughness: 0.9 })));
  return group;
}

function buildSpire() {
  const group = new THREE.Group(), D = SPIRE.deck, C = SPIRE.ceiling, T = SPIRE.dome;
  const stone = [], steel = [], dark = [], lamp = [];
  const tube = (list, r0, r1, y0, y1, n = 36, open = true) => list.push(new THREE.CylinderGeometry(r1, r0, y1 - y0, n, 1, open).translate(0, (y0 + y1) / 2, 0).toNonIndexed());
  const block = (list, r, a, y, w, h, d) => list.push(new THREE.BoxGeometry(d, h, w).translate(r, y, 0).rotateY(a).toNonIndexed());
  // Masonry foot, steel shaft with a waist, the deck of the boss room, and the collar by which floor 60 rests on it
  tube(stone, 66, 52, -40, 12); tube(stone, 50, 43, 12, 56); tube(steel, 40, 33, 56, 108); tube(steel, 33, 28, 108, 164); tube(steel, 28, 27, 164, 192); tube(steel, 27, 35.4, 192, D - 1);
  for (const [y, r, h] of [[12, 53, 3], [56, 46, 3.4], [108, 38, 3], [164, 33, 3]]) tube(dark, r, r, y - h / 2, y + h / 2, 36, false); // a gallery at each level
  tube(dark, 35.6, 35.6, D - 1, D + 0.5, 48, false); tube(dark, 62, 62, C, C + 7, 48, false); tube(steel, 60, 84, C + 7, T - 14, 48); tube(steel, 84, 150, T - 14, T + 1, 48);
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    block(steel, 47, a, 30, 3.2, 62, 12); block(steel, 37.5, a, 84, 2.4, 58, 7); block(steel, 31.5, a, 136, 2, 62, 5);
    block(dark, 36.2, a + (i % 2 ? 0.11 : -0.11), (D + C) / 2, 1.1, C - D, 1.1);
    block(steel, 72, a + 0.26, C + 26, 2.2, 42, 14);
    for (const [r, y, h, w] of [[46.4, 32, 22, 7], [36.6, 80, 18, 5.5], [30.8, 134, 20, 4.6]]) { block(dark, r, a + TAU / 24, y, w, h, 2.2); if (i % 3 === 0) block(lamp, r + 1.2, a + TAU / 24, y - h / 2 + 3, 1.4, 1.4, 0.5); }
  }
  for (let i = 0; i < 6; i++) block(steel, 34, i * TAU / 6, D + 5.4, 13, 11, 1.6);
  const mat = (color, metalness, more) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.8, ...more });
  for (const [list, m] of [[stone, mat(0x8b8f90, 0)], [steel, mat(0x55606d, 0.35)], [dark, mat(0x2a313a, 0.35)], [lamp, new THREE.MeshBasicMaterial({ color: 0xffc478 })]]) group.add(new THREE.Mesh(mergeGeometries(list), m));
  group.position.set(SPIRE.x, 0, SPIRE.z);
  return group;
}
