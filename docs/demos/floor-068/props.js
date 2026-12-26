// Models borrowed from other floors, read where they live and drawn with far fewer triangles · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { borrow, download, orderOf, tell, Trouble, troubles } from './borrow.js';
import { shrink } from './pictures.js';
import { standIn, tones } from './standin.js';
import { MeshoptDecoder } from '../floor-010/vendor/libs/meshopt_decoder.module.js';
import { inCity } from './surface.js';

const f90 = 'floor-090/models/', shared = '../shared/models/';
// `h` is the finished height in metres; without it the model keeps its own size. `px` is the largest picture kept.
export const shelf = {
  guardian: { src: f90 + 'outskirts/f090_guardian_statue.glb', h: 3.9, px: 1024 },
  temple_arch: { src: f90 + 'outskirts/f090_ruined_temple_arch.glb', h: 8, px: 1024 },
  arch_bay: { src: f90 + 'arch/f090_vestibule_arch_bay_tripo.glb', h: 7, px: 1024 },
  keeper_monument: { src: f90 + 'arch/f090_keeper_monument_tripo.glb', h: 5, px: 1024 },
  resonance_gate: { src: f90 + 'landmarks/f090_resonance_gate.glb', h: 11, px: 1024 },
  clocktower: { src: f90 + 'landmarks/f090_clocktower.glb', h: 26, px: 1024 },
  gear: { src: f90 + 'megaclock/f090_megaclock_gear_master.glb' },
  hero_statue: { src: f90 + 'props/f090_hero_statue.glb', h: 6.2, px: 1024 },
  oven: { src: f90 + 'props/f090_communal_oven.glb' }, forge: { src: f90 + 'props/f090_forge_hearth.glb' }, anvil: { src: f90 + 'props/f090_anvil_rack.glb' },
  barrel_stack: { src: f90 + 'props/f090_barrel_stack.glb' }, barrel: { src: f90 + 'props/f090_barrel_single.glb' }, barrel_rack: { src: f90 + 'props/f090_barrel_rack.glb' },
  crate_stack: { src: f90 + 'props/f090_crate_stack.glb' }, crate_open: { src: f90 + 'props/f090_crate_open.glb' },
  cart_crates: { src: f90 + 'props/f090_cart_crates.glb' }, cart_sacks: { src: f90 + 'props/f090_cart_sacks.glb' },
  sacks: { src: f90 + 'props/f090_sack_pile_a.glb' }, sacks_b: { src: f90 + 'props/f090_sack_pile_b.glb' },
  bench: { src: f90 + 'props/f090_bench_rustic.glb' }, fountain: { src: f90 + 'props/f090_stone_fountain.glb' }, well: { src: f90 + 'props/f090_stone_well.glb' },
  notice_pillar: { src: f90 + 'props/f090_notice_pillar.glb' }, wagon: { src: f90 + 'props/f090_canvas_wagon.glb' }, firewood: { src: f90 + 'props/f090_firewood_pile.glb' },
  armillary: { src: f90 + 'props/f090_armillary_monument.glb', px: 1024 }, barometer: { src: f90 + 'props/f090_barometer_pillar.glb' }, cage: { src: f90 + 'props/f090_cage_single_a.glb' },
  teleport_gate: { src: shared + 'landmarks/landmark_teleport_gate_arch.glb', h: 6.6, px: 1024 },
  bronze_doors: { src: shared + 'landmarks/landmark_boss_room_bronze_doors.glb', h: 9.4, px: 1024 },
  chest: { src: shared + 'props/prop_labyrinth_iron_chest_closed.glb', h: 0.92, px: 1024 }, chest_open: { src: shared + 'props/prop_labyrinth_iron_chest_open.glb', h: 1.2, px: 1024 },
  gothic_brazier: { src: 'floor-001/models/env/env_gothic_brazier.glb', h: 1.7, px: 1024 },
  lift_cage: { src: 'floor-015/models/cable_cage.glb' },
  gargoyle: { src: shared + 'monsters/monster_ancient_gargoyle.glb', h: 2.9, px: 1024 },
};
// These came from a floor where it snows, with the snow painted on. Under a roof there is none: only wet wood.
const wintry = new Set(['barrel', 'barrel_stack', 'barrel_rack', 'crate_stack', 'crate_open', 'cart_crates', 'cart_sacks', 'sacks', 'sacks_b', 'bench', 'firewood', 'oven', 'forge', 'anvil', 'wagon', 'well', 'fountain', 'notice_pillar']);
const thaw = { key: ':thaw', body(shader) { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { vec3 at = glowSpot(vCity + vec3(0.0, 1.1, 0.0)); float least = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)), most = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
    float snow = smoothstep(0.2, 0.42, least) * (1.0 - smoothstep(0.16, 0.34, (most - least) / max(most, 0.01))), roofed = (1.0 - smoothstep(0.3, 0.6, texture(uGlow, at).a)) * glowInside(at);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.105, 0.068, 0.043) * (0.6 + least), snow * roofed); }`); } };
const here = new URL('.', import.meta.url), demos = new URL('../', here);

let book;
const lodBook = () => book ??= download(new URL('lod/lod.json', here).href).then(d => JSON.parse(new TextDecoder().decode(d))).catch(error => { book = null; tell('lod.json', new Trouble('lod', error.message)); return {}; });

export const hasLight = async name => !!(await lodBook())[name] && !troubles.some(t => t.kind === 'lod' && t.name === name);
// Replace a mesh's index by the lighter one kept in this floor, then drop the points nothing uses.
// `more` names lighter cuts of the same model. They go into the same buffers, one after another, and `cuts` says where each begins.
export async function lighten(name, meshes, more = []) {
  const book = await lodBook(), whole = !book[name], names = [name, ...more].filter(n => book[n]);
  if (!names.length) return;
  const files = await Promise.all(names.map(n => download(new URL('lod/' + n + '.idx', here).href).catch(error => { tell(n, new Trouble('lod', error.message)); return null; })));
  if (!files[0]) return;
  await MeshoptDecoder.ready;
  book[names[0]].parts.forEach(([, , points], i) => {
    const g = meshes[i]?.geometry; if (!g) return;
    // The same number of points may still come in another order. A cut goes on only if every corner is where it was; if not, the model stays whole.
    const order = g.attributes.position.count === points && orderOf(g.index?.array, points), light = names.map((n, j) => {
      const part = book[n].parts[i]; if (!files[j] || !part) return null;
      try {
        const [, , count, length, from, size, fits] = part, index = new Uint32Array(length);
        if (count !== points || fits !== order) throw Error('the model has changed since its light index was cut');
        if (length) MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), length, 4, files[j].subarray(from, from + size));
        if (index.some(v => v >= points)) throw Error('the light index is damaged');
        return index;
      } catch (error) { tell(n, new Trouble('lod', error.message)); return null; }
    });
    if (!light[0]) return;
    const map = new Map(), next = [], cuts = [], add = v => { let w = map.get(v); if (w === undefined) map.set(v, w = map.size); next.push(w); };
    // Without a careful cut of its own, the model as it came is the careful one.
    if (whole) { const own = g.index, n = own ? own.count : points; for (let k = 0; k < n; k++) add(own ? own.getX(k) : k); cuts.push([0, n]); }
    for (const index of light) if (index) { cuts.push([next.length, index.length]); for (const v of index) add(v); }
    const keep = [...map.keys()];
    for (const [key, a] of Object.entries(g.attributes)) {
      const n = a.itemSize, out = new a.array.constructor(keep.length * n);
      keep.forEach((v, j) => { for (let c = 0; c < n; c++) out[j * n + c] = a.isInterleavedBufferAttribute ? a.data.array[v * a.data.stride + a.offset + c] : a.array[v * n + c]; });
      g.setAttribute(key, new T.BufferAttribute(out, n, a.normalized));
    }
    g.setIndex(new T.BufferAttribute(keep.length < 65536 ? Uint16Array.from(next) : Uint32Array.from(next), 1));
    if (cuts.length > 1) { g.userData.cuts = cuts; g.setDrawRange(...cuts[0]); }
    g.boundingSphere = g.boundingBox = null;
  });
}
// Take the careful cut close by and the light ones further off. Water and moonlight never ask for the careful one.
export function byDistance(mesh, size = 1) {
  const { cuts } = mesh.geometry.userData; if (!cuts) return;
  const cut = k => mesh.geometry.setDrawRange(...cuts[Math.min(k, cuts.length - 1)]), away = eye => { const a = eye.matrixWorld.elements, b = mesh.matrixWorld.elements; return Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]) / size; };
  mesh.onBeforeRender = (r, s, eye) => { const d = away(eye); cut(eye.userData.eye ? d < 12 ? 0 : d < 26 ? 1 : 2 : d < 16 ? 1 : 2); };
  mesh.onBeforeShadow = (r, o, eye) => cut(away(eye) < 14 ? 1 : 2);
}
const loads = new Map();
// One entry per model: its meshes in finished size, standing on y = 0.
async function build(name, lit) {
  const spec = shelf[name], gltf = await borrow(new URL(spec.src, demos).href), meshes = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => { if (o.isMesh) meshes.push(o); });
  await lighten(name, meshes, [name + '_far']);
  const box = new T.Box3(); for (const m of meshes) { m.geometry.computeBoundingBox(); if (m.geometry.index?.count !== 0) box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); }
  const size = box.getSize(new T.Vector3()), k = spec.h ? spec.h / size.y : 1;
  if (!(size.x > 0 && size.y > 0 && size.z > 0 && size.length() < Infinity)) throw new Trouble('geometry', 'no usable shape in ' + spec.src);
  const fit = new T.Matrix4().makeScale(k, k, k).multiply(new T.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2));
  const seen = new Set(), parts = [];
  for (const m of meshes) {
    if (m.geometry.index?.count === 0) continue;
    if (!seen.has(m.material)) { seen.add(m.material); await shrink(m.material, spec.px ?? 512, tones[name]); m.material.transmission = 0; if (lit) inCity(m.material, wintry.has(name) ? thaw : undefined); }
    parts.push({ geometry: m.geometry, material: m.material, matrix: fit.clone().multiply(m.matrixWorld) });
  }
  return { name, parts, size: size.multiplyScalar(k) };
}
export function fetchModel(name, { lit = true } = {}) {
  if (!loads.has(name)) { const load = build(name, lit); loads.set(name, load); load.catch(() => loads.delete(name)); } // A failure is not kept: whoever asks later tries again.
  return loads.get(name);
}
// The same, for places where there must be something to walk round: if the model cannot be had, its size in plain stone or wood.
export const modelOrStandIn = name => fetchModel(name).catch(error => { tell(name, error); return standIn(name); });

// Stand every borrowed thing in the plan. Quarters are kept apart so that each can be hidden.
export function placeProps(list, group) {
  const sets = new Map();
  for (const p of list) { const key = p.name + '|' + p.tag; (sets.get(key) ?? sets.set(key, []).get(key)).push(p); }
  const spot = new T.Object3D(), m = new T.Matrix4();
  return Promise.all([...sets].map(async ([key, places]) => {
    const [name, tag] = key.split('|');
    const model = await modelOrStandIn(name);
    for (const part of model.parts) {
      const mesh = new T.InstancedMesh(part.geometry, part.material, places.length);
      places.forEach((p, i) => {
        spot.position.fromArray(p.at); spot.rotation.set(p.tilt ?? 0, p.yaw, p.roll ?? 0, 'YXZ'); spot.scale.setScalar(p.scale); spot.updateMatrix();
        mesh.setMatrixAt(i, m.multiplyMatrices(spot.matrix, part.matrix));
        if (p.tint) mesh.setColorAt(i, new T.Color(p.tint));
      });
      mesh.castShadow = mesh.receiveShadow = true; mesh.userData = { tag, name, places, away: 0, standIn: !!model.standIn }; mesh.computeBoundingSphere(); group.add(mesh);
      const { cuts } = part.geometry.userData; if (cuts) { const cut = k => part.geometry.setDrawRange(...cuts[k]); mesh.onBeforeRender = (r, s, eye) => cut(eye.userData.eye && mesh.userData.away < 22 ? 0 : 1); mesh.onBeforeShadow = () => cut(1); }
    }
  }));
}
