// Models borrowed from other floors, read where they live and drawn with far fewer triangles · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { getSmartGltfLoader } from '../../shared/models/rig-loader.js';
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
const lodBook = () => book ??= fetch(new URL('lod/lod.json', here)).then(r => r.ok ? r.json() : {}).catch(() => ({}));

export const hasLight = async name => !!(await lodBook())[name];
// Replace a mesh's index by the lighter one kept in this floor, then drop the points nothing uses.
export async function lighten(name, meshes) {
  const entry = (await lodBook())[name];
  if (!entry) return;
  const file = await fetch(new URL('lod/' + name + '.idx', here));
  if (!file.ok) return;
  await MeshoptDecoder.ready;
  const bytes = new Uint8Array(await file.arrayBuffer());
  entry.parts.forEach(([, , points, count, from, size], i) => {
    const g = meshes[i]?.geometry;
    if (!g || g.attributes.position.count !== points) return; // The model has changed since: keep it whole.
    const index = new Uint32Array(count);
    if (count) MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), count, 4, bytes.subarray(from, from + size));
    const map = new Map(), next = new Uint32Array(count);
    for (let k = 0; k < count; k++) { let v = map.get(index[k]); if (v === undefined) map.set(index[k], v = map.size); next[k] = v; }
    const keep = [...map.keys()];
    for (const [key, a] of Object.entries(g.attributes)) {
      const n = a.itemSize, out = new a.array.constructor(keep.length * n);
      keep.forEach((v, j) => { for (let c = 0; c < n; c++) out[j * n + c] = a.isInterleavedBufferAttribute ? a.data.array[v * a.data.stride + a.offset + c] : a.array[v * n + c]; });
      g.setAttribute(key, new T.BufferAttribute(out, n, a.normalized));
    }
    g.setIndex(new T.BufferAttribute(keep.length < 65536 ? Uint16Array.from(next) : next, 1));
    g.boundingSphere = g.boundingBox = null;
  });
}
const maps = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'];
export async function shrink(material, px) {
  const done = new Map();
  await Promise.all([...new Set(maps.map(k => material[k]).filter(Boolean))].map(async t => {
    const w = t.image?.width; if (!w || w <= px) return;
    const small = await createImageBitmap(t.image, { resizeWidth: px, resizeHeight: Math.round(px * t.image.height / w), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const next = t.clone(); next.source = new T.Source(small); next.needsUpdate = true; done.set(t, next); t.dispose(); t.image.close?.();
  }));
  for (const k of maps) if (done.has(material[k])) material[k] = done.get(material[k]);
}

const loads = new Map();
// One entry per model: its meshes in finished size, standing on y = 0.
export function fetchModel(name, { lit = true } = {}) {
  if (!loads.has(name)) loads.set(name, (async () => {
    const spec = shelf[name], gltf = await getSmartGltfLoader().loadAsync(new URL(spec.src, demos).href), meshes = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(o => { if (o.isMesh) meshes.push(o); });
    await lighten(name, meshes);
    const box = new T.Box3(); for (const m of meshes) { m.geometry.computeBoundingBox(); if (m.geometry.index?.count !== 0) box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); }
    const size = box.getSize(new T.Vector3()), k = spec.h ? spec.h / size.y : 1;
    const fit = new T.Matrix4().makeScale(k, k, k).multiply(new T.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2));
    const seen = new Set(), parts = [];
    for (const m of meshes) {
      if (m.geometry.index?.count === 0) continue;
      if (!seen.has(m.material)) { seen.add(m.material); await shrink(m.material, spec.px ?? 512); m.material.transmission = 0; if (lit) inCity(m.material, wintry.has(name) ? thaw : undefined); }
      parts.push({ geometry: m.geometry, material: m.material, matrix: fit.clone().multiply(m.matrixWorld) });
    }
    return { name, parts, size: size.multiplyScalar(k) };
  })());
  return loads.get(name);
}

// Stand every borrowed thing in the plan. Quarters are kept apart so that each can be hidden.
export function placeProps(list, group, onError = () => {}) {
  const sets = new Map();
  for (const p of list) { const key = p.name + '|' + p.tag; (sets.get(key) ?? sets.set(key, []).get(key)).push(p); }
  const spot = new T.Object3D(), m = new T.Matrix4();
  return Promise.all([...sets].map(async ([key, places]) => {
    const [name, tag] = key.split('|');
    try {
      const model = await fetchModel(name);
      for (const part of model.parts) {
        const mesh = new T.InstancedMesh(part.geometry, part.material, places.length);
        places.forEach((p, i) => {
          spot.position.fromArray(p.at); spot.rotation.set(p.tilt ?? 0, p.yaw, p.roll ?? 0, 'YXZ'); spot.scale.setScalar(p.scale); spot.updateMatrix();
          mesh.setMatrixAt(i, m.multiplyMatrices(spot.matrix, part.matrix));
          if (p.tint) mesh.setColorAt(i, new T.Color(p.tint));
        });
        mesh.castShadow = mesh.receiveShadow = true; mesh.userData = { tag, name, places }; mesh.computeBoundingSphere(); group.add(mesh);
      }
    } catch (error) { onError(name, error); }
  }));
}
