// What people here still hold on to · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { inCity } from './surface.js';

const iron = 0x6f7278, bright = 0xa7adb8, brass = 0xa8803f, wood = 0x4a3526, cord = 0x6a5140, ember = 0xffa04a;
let metal;
// One material for every handle and edge. Vertex colour carries the tint, its alpha how much of it is metal.
export function armMaterial() {
  if (metal) return metal;
  metal = inCity(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.5 }), { reach: '0.4', key: ':arms', body(shader) {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMetal; varying float vMetal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMetal = aMetal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMetal;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.86, 0.34, min(1.0, vMetal)) + (cityNoise(vCity.xy * 61.0 + vCity.z * 47.0) - 0.5) * 0.16;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = min(1.0, vMetal) * 0.86;')
      .replace('#include <emissivemap_fragment>', 'if (vMetal > 1.5) totalEmissiveRadiance += diffuseColor.rgb * 5.0;');
  } });
  return metal;
}
function forge(list) {
  const pos = [], nor = [], col = [], met = [], m = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color();
  for (const { g, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], c: tint, k = 1 } of list) {
    const flat = g.index ? g.toNonIndexed() : g.clone(); flat.applyMatrix4(m.compose(new T.Vector3(...at), q.setFromEuler(new T.Euler(...turn)), new T.Vector3(...size)));
    pos.push(...flat.attributes.position.array); nor.push(...flat.attributes.normal.array); c.set(tint);
    for (let i = 0; i < flat.attributes.position.count; i++) { col.push(c.r, c.g, c.b); met.push(k); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('aMetal', new T.Float32BufferAttribute(met, 1));
  g.computeBoundingSphere(); return g;
}
const rod = (r0, r1, h, n = 7) => new T.CylinderGeometry(r1, r0, h, n, 1).translate(0, h / 2, 0);
const plate = (points, depth, bevel = 0.006) => { const s = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y))); return new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: depth * 0.6, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -depth / 2); };
const arc = (r, from, to, w0, w1, n = 9) => { const a = [], b = []; for (let i = 0; i <= n; i++) { const t = i / n, h = from + (to - from) * t, w = w0 + (w1 - w0) * t; a.push([Math.cos(h) * (r + w / 2), Math.sin(h) * (r + w / 2)]); b.unshift([Math.cos(h) * (r - w / 2), Math.sin(h) * (r - w / 2)]); } return [...a, ...b]; };

const tube = (points, r) => new T.TubeGeometry(new T.CatmullRomCurve3(points.map(([z, y]) => new T.Vector3(0, y, z))), 18, r, 7);
// Where the seven candles stand on the dial, as angles from the top.
export const hours = [-1.32, -0.88, -0.44, 0, 0.44, 0.88, 1.32];
// Every handle runs along +Y from the grip at the origin. `edge` is where the dangerous part begins and ends.
const patterns = {
  pick: () => [{ g: rod(0.02, 0.024, 1.18), at: [0, -0.32, 0], c: wood, k: 0 }, { g: plate(arc(0.42, 0.72, 2.42, 0.02, 0.02, 3).map(([x, y]) => [x, y]), 0.02), at: [0, 0.38, 0], c: iron, size: [1, 0.001, 0.001] }, { g: plate(arc(0.46, 0.62, 1.57, 0.012, 0.062), 0.022), at: [0, 0.38, 0], turn: [0, Math.PI / 2, 0], c: iron }, { g: plate(arc(0.46, 1.57, 2.52, 0.062, 0.012), 0.022), at: [0, 0.38, 0], turn: [0, Math.PI / 2, 0], c: iron }, { g: rod(0.045, 0.04, 0.1, 6), at: [0, 0.79, 0], c: iron }, { g: rod(0.027, 0.027, 0.2), at: [0, -0.2, 0], c: cord, k: 0 }],
  hammer: () => [{ g: rod(0.016, 0.019, 0.4), at: [0, -0.12, 0], c: wood, k: 0 }, { g: new T.BoxGeometry(0.07, 0.075, 0.17), at: [0, 0.28, 0], c: iron }, { g: new T.BoxGeometry(0.05, 0.055, 0.06), at: [0, 0.28, 0.1], c: bright }],
  sickle: () => [{ g: rod(0.02, 0.016, 0.36), at: [0, -0.12, 0], c: wood, k: 0 }, { g: plate(arc(0.21, -1.5, 1.75, 0.045, 0.008, 14), 0.008), at: [0, 0.44, 0.04], turn: [0, -Math.PI / 2, 0], c: bright }, { g: rod(0.024, 0.024, 0.04), at: [0, 0.21, 0], c: brass }],
  dagger: () => [{ g: rod(0.014, 0.016, 0.13), at: [0, -0.07, 0], c: cord, k: 0 }, { g: plate([[-0.02, 0], [0.02, 0], [0.016, 0.24], [0, 0.33], [-0.016, 0.24]], 0.007, 0.003), at: [0, 0.075, 0], turn: [0, Math.PI / 2, 0], c: bright }, { g: new T.BoxGeometry(0.03, 0.02, 0.13), at: [0, 0.07, 0], c: brass }],
  sword: () => [{ g: rod(0.016, 0.019, 0.26), at: [0, -0.15, 0], c: cord, k: 0 }, { g: plate([[-0.032, 0], [0.032, 0], [0.024, 0.94], [0, 1.08], [-0.024, 0.94]], 0.009, 0.005), at: [0, 0.12, 0], turn: [0, Math.PI / 2, 0], c: bright }, { g: new T.BoxGeometry(0.035, 0.035, 0.3), at: [0, 0.115, 0], c: brass }, { g: new T.IcosahedronGeometry(0.03, 1), at: [0, -0.17, 0], c: brass }],
  // The wardens on the bridge stand with the blade point down, both hands on the pommel.
  greatsword: () => [{ g: rod(0.018, 0.022, 0.4), at: [0, -0.24, 0], c: cord, k: 0 }, { g: plate([[-0.055, 0], [0.055, 0], [0.04, 1.3], [0, 1.52], [-0.04, 1.3]], 0.013, 0.007), at: [0, 0.18, 0], turn: [0, Math.PI / 2, 0], c: bright }, { g: new T.BoxGeometry(0.05, 0.05, 0.46), at: [0, 0.17, 0], c: iron }, { g: new T.IcosahedronGeometry(0.042, 1), at: [0, -0.27, 0], c: brass }],
  halberd: () => [{ g: rod(0.02, 0.022, 2.2), at: [0, -0.9, 0], c: wood, k: 0 }, { g: plate([[0.02, -0.16], [0.09, -0.22], [0.29, -0.24], [0.34, -0.04], [0.3, 0.2], [0.09, 0.1], [0.02, 0.12]], 0.014), at: [0, 1.12, 0], turn: [0, -Math.PI / 2, 0], c: iron }, { g: plate([[-0.02, -0.05], [-0.2, 0.02], [-0.02, 0.06]], 0.014), at: [0, 1.12, 0], turn: [0, -Math.PI / 2, 0], c: iron }, { g: new T.ConeGeometry(0.036, 0.42, 4), at: [0, 1.5, 0], c: bright }, { g: rod(0.032, 0.03, 0.34, 6), at: [0, 0.96, 0], c: iron }],
  hook: () => [{ g: rod(0.022, 0.026, 2.1), at: [0, -0.7, 0], c: wood, k: 0 }, { g: plate(arc(0.13, -1.7, 2.3, 0.05, 0.012, 12), 0.012), at: [0, 1.5, 0.05], turn: [0, -Math.PI / 2, 0], c: iron }, { g: new T.ConeGeometry(0.03, 0.26, 4), at: [0, 1.52, 0], c: iron }],
  crossbow: () => [{ g: new T.BoxGeometry(0.05, 0.72, 0.06), at: [0, 0.18, 0], c: wood, k: 0 }, { g: plate(arc(0.62, 1.1, 2.04, 0.02, 0.02, 9), 0.03), at: [0, -0.16, 0.02], c: iron }, { g: new T.BoxGeometry(0.62, 0.006, 0.006), at: [0, 0.24, 0.045], c: 0xb7ad97, k: 0 }, { g: rod(0.006, 0.006, 0.46, 5), at: [0, 0.16, 0.05], c: bright }],
  bell: () => [{ g: rod(0.016, 0.02, 0.14), at: [0, -0.06, 0], c: wood, k: 0 }, { g: new T.LatheGeometry([[0.004, 0.2], [0.035, 0.2], [0.05, 0.16], [0.055, 0.07], [0.085, 0], [0.078, 0]].map(([r, h]) => new T.Vector2(r, h)), 14), at: [0, 0.27, 0], turn: [Math.PI, 0, 0], size: [1, 1, 1], c: brass }],
  // What the Last Mourner carries: a staff bent over at the top by the weight of its bell, and on his back the dial of a clock with seven candles for hours.
  crook: () => [{ g: rod(0.024, 0.019, 2.3, 8), at: [0, -1.02, 0], c: 0x3a2b20, k: 0 }, { g: tube([[0, 1.24], [0.01, 1.5], [0.12, 1.72], [0.3, 1.74], [0.4, 1.58], [0.36, 1.45]], 0.017), c: 0x3a2b20, k: 0 }, ...[-0.98, -0.16, 0.2, 1.22].map((y, i) => ({ g: rod(0.031, 0.031, i === 0 ? 0.16 : 0.05, 8), at: [0, y, 0], c: brass })), { g: new T.ConeGeometry(0.03, 0.22, 6), at: [0, -1.1, 0], turn: [Math.PI, 0, 0], c: iron }, { g: new T.TorusGeometry(0.022, 0.006, 5, 10), at: [0, 1.43, 0.36], turn: [0, Math.PI / 2, 0], c: brass }, { g: rod(0.03, 0.03, 0.5, 8), at: [0, -0.18, 0], c: cord, k: 0 }],
  // The bell. Its clapper is a lamp.
  toller: () => [{ g: new T.LatheGeometry([[0.004, 0], [0.05, -0.004], [0.075, -0.03], [0.086, -0.12], [0.1, -0.23], [0.135, -0.31], [0.176, -0.35], [0.17, -0.365], [0.15, -0.34], [0.122, -0.3], [0.086, -0.22]].map(([r, h]) => new T.Vector2(r, h)), 22), at: [0, -0.1, 0], c: brass }, { g: new T.TorusGeometry(0.03, 0.009, 6, 12), at: [0, -0.07, 0], c: brass }, ...[0.135, 0.09].map((r, i) => ({ g: new T.TorusGeometry(r, 0.006, 4, 22), at: [0, i ? -0.2 : -0.4, 0], turn: [Math.PI / 2, 0, 0], c: 0x7d5c2a })), { g: rod(0.005, 0.005, 0.2, 5), at: [0, -0.42, 0], c: iron }, { g: new T.SphereGeometry(0.052, 12, 9), at: [0, -0.46, 0], c: ember, k: 2 }],
  dial: () => [{ g: new T.TorusGeometry(0.82, 0.02, 7, 56), c: brass }, { g: new T.TorusGeometry(0.64, 0.009, 5, 48), c: 0x7d5c2a }, ...Array.from({ length: 12 }, (_, i) => ({ g: new T.BoxGeometry(i % 3 ? 0.018 : 0.034, 0.17, 0.016), at: [Math.sin(i * Math.PI / 6) * 0.73, Math.cos(i * Math.PI / 6) * 0.73, 0], turn: [0, 0, -i * Math.PI / 6], c: i % 3 ? 0x7d5c2a : brass })),
    ...[0.4, -0.4].map(a => ({ g: rod(0.012, 0.012, 1.3, 6), at: [-Math.sin(a) * 0.64, -Math.cos(a) * 0.64, 0.012], turn: [0, 0, -a], c: iron })),
    ...hours.map(a => ({ g: rod(0.02, 0.036, 0.05, 8), at: [Math.sin(a) * 0.82, Math.cos(a) * 0.82 + 0.005, 0], c: brass })), ...hours.map((a, i) => ({ g: rod(0.024, 0.022, 0.13 + 0.05 * Math.sin(i * 2.7), 7), at: [Math.sin(a) * 0.82, Math.cos(a) * 0.82 + 0.05, 0], c: 0xd9cbab, k: 0 }))],
  // One name, on bronze.
  tag: () => [{ g: plate([[-0.5, 0], [-0.36, 0.08], [0.36, 0.08], [0.5, 0], [0.5, -1.4], [0.32, -1.52], [-0.32, -1.52], [-0.5, -1.4]], 0.05, 0.035), c: 0xffffff }],
  // A bell-ringer's staff: one lantern, one bell, and the bronze plates of everybody it has counted.
  lamp: () => [{ g: new T.BoxGeometry(0.13, 0.02, 0.13), c: iron }, { g: rod(0.026, 0.024, 0.036, 9), at: [0, 0.01, 0], c: 0xe6d8b8, k: 0 }, { g: new T.SphereGeometry(0.019, 9, 7), at: [0, 0.074, 0], size: [1, 2.1, 1], c: 0xffb765, k: 2 }, { g: new T.BoxGeometry(0.118, 0.012, 0.012), at: [0, 0.148, 0.056], c: iron }, { g: new T.BoxGeometry(0.118, 0.012, 0.012), at: [0, 0.148, -0.056], c: iron }, { g: new T.BoxGeometry(0.012, 0.012, 0.118), at: [0.056, 0.148, 0], c: iron }, { g: new T.BoxGeometry(0.012, 0.012, 0.118), at: [-0.056, 0.148, 0], c: iron }, { g: new T.ConeGeometry(0.11, 0.08, 4), at: [0, 0.19, 0], turn: [0, Math.PI / 4, 0], c: iron }, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => ({ g: new T.BoxGeometry(0.012, 0.15, 0.012), at: [x * 0.056, 0.075, z * 0.056], c: iron })), { g: new T.TorusGeometry(0.032, 0.006, 5, 10), at: [0, 0.245, 0], c: iron }],
};
export const edges = { pick: [0.55, 0.84], hammer: [0.2, 0.36], sickle: [0.2, 0.62], dagger: [0.08, 0.4], sword: [0.14, 1.2], greatsword: [0.2, 1.7], halberd: [0.9, 1.7], hook: [1.2, 1.75], crossbow: [0.4, 0.6], bell: [0, 0.2], lamp: [0, 0.1] };
const drawn = new Map();
export function arm(kind) {
  if (!drawn.has(kind)) drawn.set(kind, forge(patterns[kind]()));
  const mesh = new T.Mesh(drawn.get(kind), armMaterial()); mesh.castShadow = mesh.receiveShadow = true; mesh.name = kind; return mesh;
}
