// Plain shapes that take the place of a model that cannot be had, so that nobody walks into something unseen.
// Only a safeguard: with every file in place none of these is ever drawn · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { inCity } from './surface.js';

const stone = 0x8f8980, wood = 0x5f4936, iron = 0x4b4a4e, bronze = 0x7d6145, cloth = 0x8a7c66;
// Each piece: kind, middle x y z, size x y z, as shares of the finished size. The model stands on y = 0.
const forms = {
  block: [['box', 0, .5, 0, 1, 1, 1]],
  drum: [['tube', 0, .5, 0, 1, 1, 1]],
  statue: [['box', 0, .1, 0, .9, .2, .9], ['cone', 0, .52, 0, .7, .64, .7], ['ball', 0, .91, 0, .22, .18, .24]],
  arch: [['box', -.4, .42, 0, .2, .84, .6], ['box', .4, .42, 0, .2, .84, .6], ['box', 0, .92, 0, 1, .16, .6]],
  tower: [['box', 0, .39, 0, .8, .78, .8], ['cone', 0, .89, 0, 1, .22, 1]],
  bench: [['box', 0, .85, 0, 1, .3, 1], ['box', -.36, .35, 0, .12, .7, .8], ['box', .36, .35, 0, .12, .7, .8]],
  cart: [['box', 0, .62, 0, .8, .76, 1], ['tube', 0, .13, 0, .9, .26, .5]],
  basin: [['tube', 0, .12, 0, 1, .24, 1], ['cone', 0, .6, 0, .3, .8, .3]],
  well: [['tube', 0, .15, 0, .8, .3, .8], ['box', 0, .55, 0, .12, .6, .12], ['cone', 0, .9, 0, 1, .2, 1]],
};
// Form, finished size in metres, and colour. models.browser.mjs keeps the sizes in step with the real models.
export const plain = {
  guardian: ['statue', 2.6, 3.9, 2.49, stone], temple_arch: ['arch', 8.34, 8, 6.35, stone], arch_bay: ['arch', 3.7, 7, 5.53, stone], keeper_monument: ['statue', 4.98, 5, 5.83, stone],
  resonance_gate: ['arch', 11.45, 11, 6.9, stone], clocktower: ['tower', 9.52, 26, 9.76, stone], gear: ['drum', 20.12, 1.6, 20.12, bronze], hero_statue: ['statue', 2.8, 6.2, 2.47, stone],
  oven: ['block', 2.78, 3.6, 2.58, stone], forge: ['block', 3.29, 3.4, 1.98, stone], anvil: ['block', 2.05, 1.95, 1.77, iron],
  barrel_stack: ['block', 1.99, 1.92, 1.35, wood], barrel: ['drum', .86, 1.07, .96, wood], barrel_rack: ['block', 1.63, 1.05, 1.15, wood], crate_stack: ['block', 1.66, 1.45, 1.22, wood], crate_open: ['block', 1.33, .9, 1.35, wood],
  cart_crates: ['cart', 1.47, 1.65, 2.66, wood], cart_sacks: ['cart', 1.63, 1.65, 2.77, wood], sacks: ['block', 1.15, .95, .53, cloth], sacks_b: ['block', 1.85, 1.25, 1.34, cloth],
  bench: ['bench', 1.49, .68, .5, wood], fountain: ['basin', 5.27, 4.42, 5.28, stone], well: ['well', 2.74, 3.61, 2.58, stone], notice_pillar: ['drum', 1.56, 2.97, 1.55, wood], wagon: ['cart', 2.01, 2.45, 2.94, cloth], firewood: ['block', 1.5, .88, 1.44, wood],
  armillary: ['basin', 3.56, 3.88, 3.1, bronze], barometer: ['statue', 2.18, 4.03, 1.84, bronze], cage: ['block', 1.05, .7, 1.2, iron], teleport_gate: ['arch', 7.1, 6.6, 6.13, stone], bronze_doors: ['arch', 8.98, 9.4, 5.73, bronze],
  chest: ['block', 1.24, .92, .76, iron], chest_open: ['block', 1.3, 1.2, .94, iron], gothic_brazier: ['drum', 1.41, 1.7, 1.45, iron], lift_cage: ['block', 2.92, 3.2, 1.98, iron], gargoyle: ['statue', 2.47, 2.9, .92, stone],
};
export const tones = Object.fromEntries(Object.entries(plain).map(([name, row]) => [name, row[4]]));

const solids = { box: () => new T.BoxGeometry(1, 1, 1), tube: () => new T.CylinderGeometry(.5, .5, 1, 14), cone: () => new T.CylinderGeometry(.18, .5, 1, 10), ball: () => new T.SphereGeometry(.5, 12, 8) };
// One geometry for all the pieces, so that a stand-in costs one draw like the model it stands for.
function shape(form, w, h, d) {
  const pos = [], nor = [], uv = [], index = [], v = new T.Vector3();
  for (const [kind, x, y, z, a, b, c] of forms[form]) {
    const g = solids[kind](), { position: p, normal: n, uv: t } = g.attributes, from = pos.length / 3, s = [a * w, b * h, c * d];
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i) * s[0] + x * w, p.getY(i) * s[1] + y * h, p.getZ(i) * s[2] + z * d); uv.push(t.getX(i), t.getY(i));
      v.set(n.getX(i) / s[0], n.getY(i) / s[1], n.getZ(i) / s[2]).normalize(); nor.push(v.x, v.y, v.z);
    }
    for (const i of g.index.array) index.push(from + i); g.dispose();
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(index); return g;
}
// Courses of stone or boards, worked out from where the wall stands. No picture is needed.
const dressed = (color, cell) => inCity(new T.MeshStandardMaterial({ color, roughness: 0.94 }), { key: ':plain' + cell, body(shader) { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
  { vec3 up = abs(vCityNormal); vec2 at = up.y > 0.6 ? vCity.xz : vec2(up.x > up.z ? vCity.z : vCity.x, vCity.y), cell = vec2(${cell}); float row = floor(at.y / cell.y);
    vec2 into = fract(vec2(at.x / cell.x + 0.5 * mod(row, 2.0), at.y / cell.y)) * cell, edge = min(into, cell - into); float own = cityNoise(vec2(floor(at.x / cell.x + 0.5 * mod(row, 2.0)), row) * 3.7);
    diffuseColor.rgb *= (0.42 + 0.3 * own + 0.35 * cityNoise(at * 9.0)) * mix(0.4, 1.0, smoothstep(0.0, 0.03, min(edge.x, edge.y))); }`); } });
const cells = { [wood]: '0.24, 1.9', [cloth]: '0.7, 0.45', [iron]: '0.5, 0.5' }, cut = color => dressed(color, cells[color] ?? '0.86, 0.42');
const made = new Map();
export function standIn(name) {
  if (!made.has(name)) {
    const [form, w, h, d, color] = plain[name];
    made.set(name, { name, standIn: true, size: new T.Vector3(w, h, d), parts: [{ geometry: shape(form, w, h, d), material: cut(color), matrix: new T.Matrix4() }] });
  }
  return made.get(name);
}
// Somebody whose model cannot be had is still somebody to look out for: a robed figure of the right height, or whatever was carried.
export function figure(height, thing) {
  const mesh = new T.Mesh(shape(thing ? 'block' : 'statue', height * (thing ? .5 : .36), height, height * (thing ? .5 : .32)), new T.MeshStandardMaterial({ color: stone, roughness: 0.94 })); // cast.js puts its own coat on it.
  const group = new T.Group(); group.add(mesh); group.updateMatrixWorld(true);
  return { group, model: group, animations: [], isProceduralRig: false, bones: null, standIn: true };
}
