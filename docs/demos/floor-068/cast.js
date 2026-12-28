// Everybody on the floor: people and beasts from the tower's shared library, in this floor's poses and this floor's ash · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { loadModelFromUrl } from '../../shared/models/rig-loader.js';
import { lighten, hasLight, byDistance } from './props.js';
import { shrink } from './pictures.js';
import { tell, tries, Trouble } from './borrow.js';
import { figure } from './standin.js';
import { perPass } from './batch.js';
import { inCity } from './surface.js';
import { poses, parts } from './poses.js';
import { arm } from './arms.js';

const library = new URL('../../shared/models/', import.meta.url);
// `grip` turns the long axis of whatever is held away from the forearm. `far` is the light index for crowds.
export const shelf = {
  ranger: { src: 'npcs/npc_intel_ranger.glb', h: 1.72, role: 'npc_male' }, smith: { src: 'npcs/npc_female_blacksmith_classic.glb', h: 1.64, role: 'npc_female' },
  merchant: { src: 'npcs/npc_potion_crystal_merchant.glb', h: 1.76, role: 'npc_male' }, lightknight: { src: 'npcs/npc_assault_light_knight.glb', h: 1.8, role: 'npc_male' },
  guard: { src: 'npcs/npc_town_gate_guard.glb', h: 1.8, role: 'npc_male' },
  kob: { src: 'npcs/npc_kob_shield_guard.glb', h: 1.84, role: 'npc_male' }, knight: { src: 'monsters/monster_living_heavy_knight.glb', h: 2.08, role: 'boss' },
  skeleton: { src: 'monsters/monster_labyrinth_skeleton_swordsman.glb', h: 1.74, role: 'minion' }, golem: { src: 'monsters/monster_ancient_gargoyle.glb', h: 2.95, role: 'boss', lod: 'gargoyle' },
  wolf: { src: 'monsters/monster_reedshade_wolf.glb', h: 1.12, role: 'minion', beast: true }, spider: { src: 'monsters/monster_armored_cave_spider.glb', h: 0.86, role: 'prop', thing: true },
  axe: { src: 'weapons/weapon_agil_heavy_battleaxe.glb', h: 1.9, role: 'weapon_axe', thing: true }, shield: { src: 'weapons/weapon_liberator_paladin_shield.glb', h: 1.1, role: 'weapon_shield', thing: true },
};
const DUST = 0x8e939d;
// Nobody is ever quite black, and whatever is alight behind them runs along their edge.
export function edged(shader, k = 1) {
  shader.fragmentShader = shader.fragmentShader.replace('citySky = open;', `citySky = open;
    {
      float side = 1.0 - clamp(dot(normal, geometryViewDir), 0.0, 1.0); vec3 past = glowSpot(vCity - inverseTransformDirection(geometryViewDir, viewMatrix) * 2.6 + vec3(0.0, 0.7, 0.0)); float seen = glowInside(past); vec4 behind = texture(uGlow, past);
      vec3 rim = behind.rgb * behind.rgb * uGlowRange * uLamps * seen * 1.5 + lamp * 0.3 + uSky * (0.25 + 1.15 * mix(1.0, behind.a, seen)); rim /= 1.0 + dot(rim, vec3(0.9));
      reflectedLight.indirectSpecular += rim * (pow(side, 3.4) * 0.5 + 0.006) * (0.62 + 0.38 * inverseTransformDirection(normal, viewMatrix).y) * ${k.toFixed(2)};
      irradiance += (lamp * 0.14 / (1.0 + dot(lamp, vec3(0.5))) + uSky * 0.16) * PI * ${k.toFixed(2)};
    }`);
}

// A coat of ash that can crack, glow, turn to stone, or blow away. Each body has its own.
export function dress(source, { reach = '0.45', body = 1, still = false } = {}) {
  const m = source.clone(), u = { uAshen: { value: 0 }, uEmber: { value: 0 }, uGone: { value: 0 }, uHurt: { value: 0 }, uDust: { value: new T.Color(DUST) }, uBody: { value: body }, uCrawl: { value: 0 } };
  m.transparent = false; m.emissiveIntensity = Math.min(m.emissiveIntensity ?? 1, 2); m.envMapIntensity = 1;
  inCity(m, { reach, key: still ? ':folk-still' : ':folk', body(shader) {
    Object.assign(shader.uniforms, u); edged(shader, still ? 0.16 : 1);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBody; uniform float uBody, uCrawl;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vBody = position * uBody;
        // Legs of a thing that has no bones of its own: whatever is far from the middle steps, out of time with its neighbours.
        if (uCrawl > 0.0) { float out_ = length(position.xz) * uBody, leg = floor((atan(position.x, position.z) + 3.1416) * 1.2732); float beat = uCrawl * 6.2832 + leg * 2.4;
          float k = smoothstep(0.42, 0.95, out_); transformed.y += max(0.0, sin(beat)) * 0.17 * k / uBody; transformed.z += cos(beat) * 0.11 * k / uBody; }`);
    shader.fragmentShader = shader.fragmentShader.replace('float citySky = 1.0;', `float citySky = 1.0;
        varying vec3 vBody; uniform float uAshen, uEmber, uGone, uHurt; uniform vec3 uDust; float ashCoat = 0.0;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = diffuseColor.rgb * 0.95 + 0.017;
        float eaten = cityNoise(vBody.xy * 9.0 + vBody.z * 7.0) * 0.62 + cityNoise(vBody.zy * 31.0 + vBody.x * 19.0) * 0.38;
        if (uGone > 0.0 && eaten < uGone) discard;
        if (uAshen > 0.0) {
          float grain = cityNoise(vBody.xy * 57.0 + vBody.z * 43.0), patchy = cityNoise(vBody.xz * 5.0 + vBody.y * 4.3);
          float lit = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)), lies = smoothstep(-0.25, 0.85, normalize(vCityNormal).y + (patchy - 0.5) * 0.9);
          ashCoat = clamp(uAshen * (0.72 + 0.5 * lies) - (1.0 - uAshen) * (1.0 - lies) * 0.5, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, uDust * mix(0.32 + 1.5 * sqrt(lit), 1.0, lies * 0.62) * (0.8 + 0.36 * grain), ashCoat);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.97, ashCoat);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - ashCoat;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uEmber > 0.0) {
          float vein = abs(cityNoise(vBody.xy * 6.5 + vBody.z * 5.1) - 0.5) + abs(cityNoise(vBody.zy * 14.0 + vBody.x * 9.0) - 0.5) * 0.35;
          totalEmissiveRadiance += vec3(1.0, 0.27, 0.05) * uEmber * smoothstep(0.075, 0.0, vein) * (0.75 + 0.25 * sin(uTime * 7.0 + vBody.y * 9.0)) * 2.6;
        }
        if (uGone > 0.0) totalEmissiveRadiance += vec3(1.0, 0.36, 0.09) * smoothstep(uGone + 0.09, uGone, eaten) * 2.4;
        totalEmissiveRadiance += vec3(0.5, 0.16, 0.07) * uHurt;`);
  } });
  m.userData.coat = u; return m;
}

// Copy a skinned group, bones and all.
function twin(source) {
  const copy = source.clone(true), from = [], to = []; source.traverse(o => from.push(o)); copy.traverse(o => to.push(o));
  const map = new Map(from.map((o, i) => [o, to[i]]));
  from.forEach((o, i) => { if (o.isSkinnedMesh) to[i].bind(new T.Skeleton(o.skeleton.bones.map(b => map.get(b)), o.skeleton.boneInverses), o.bindMatrix.clone()); });
  return { copy, map };
}
const swift = new T.Quaternion(), hipsAt = new T.Vector3();

export function createCast({ touch = false } = {}) {
  const shapes = new Map(), loading = new Set();
  // Let the current GLBs finish decoding their blob textures before a language reload.
  async function waitForModels() {
    while (loading.size) await Promise.allSettled(loading);
  }
  // One shape per model. `raw` keeps the full point list until every crowd has been cut from it.
  function shape(name) {
    if (!shapes.has(name)) shapes.set(name, (async () => {
      const s = shelf[name], model = tries(async () => {
        const rig = await loadModelFromUrl(new URL(s.src, library).href, { targetHeight: s.h, role: s.role, frustumCulled: true });
        if (!rig) throw new Trouble('network', 'model unavailable: ' + s.src, true); return rig; // The shared loader does not say why.
      }).catch(error => { tell(name, error); return figure(s.h, s.thing); });
      loading.add(model);
      const rig = await model.finally(() => loading.delete(model));
      const meshes = []; rig.group.traverse(o => { if (o.isMesh) meshes.push(o); });
      const raw = meshes.map(m => { const g = new T.BufferGeometry(); for (const [k, a] of Object.entries(m.geometry.attributes)) g.setAttribute(k, a); g.setIndex(m.geometry.index); return g; });
      const spheres = meshes.map(m => m.geometry.boundingSphere?.clone());
      if (!rig.standIn) await lighten(s.lod ?? name, meshes, ['_far', '_dot'].map(k => (s.lod ?? name) + k));
      if (rig.isProceduralRig) meshes.forEach((m, i) => { m.geometry.boundingSphere = spheres[i]; });
      await Promise.all([...new Set(meshes.map(m => m.material))].map(m => shrink(m, touch ? 512 : 1024)));
      return { ...rig, name, spec: s, meshes, raw, list: rig.bones && parts.map(p => rig.bones[p]), H: s.h, scale: rig.isProceduralRig ? 1 : rig.model?.scale?.x ?? 1 };
    })());
    return shapes.get(name);
  }

  // ── Somebody who moves ──────────────────────────────────────────────────────
  // The front of `root` is -Z, as for every body on this floor; the models face +Z.
  function spawn(name, { holds, offhand, ash = 0, ember = 0, dust, scale = 1, grip = 2.18, onReady } = {}) {
    const root = new T.Group(), s = shelf[name], actor = { root, name, ready: false, tall: s.h * scale, hand: null, bones: null, coat: null, rig: null };
    let rig, own, now, goal, mixer, clips, playing = '', headTurn = 0;
    const coats = []; let wear = { ash, ember, gone: 0, hurt: 0 };
    const paint = () => { for (const u of coats) { u.uAshen.value = wear.ash; u.uEmber.value = wear.ember; u.uGone.value = wear.gone; u.uHurt.value = wear.hurt; } };
    actor.wear = patch => { Object.assign(wear, patch); paint(); };
    actor.loaded = shape(name).then(r => {
      rig = r; const { copy, map } = twin(r.group); copy.rotation.y = Math.PI; copy.scale.multiplyScalar(scale); root.add(copy);
      const cloth = new Map();
      copy.traverse(o => { if (!o.isMesh) return; if (!cloth.has(o.material)) { const m = dress(o.material, { body: r.scale * scale }); if (dust) m.userData.coat.uDust.value.set(dust); coats.push(m.userData.coat); cloth.set(o.material, m); } o.material = cloth.get(o.material); o.castShadow = o.receiveShadow = true; byDistance(o, scale); });
      if (r.list) {
        own = r.list.map(b => map.get(b)); actor.bones = Object.fromEntries(parts.map((p, i) => [p, own[i]]));
        now = own.map(b => b.quaternion.clone()); goal = own.map(b => b.quaternion.clone());
        actor.hand = map.get(r.rightHandBone); actor.offhand = map.get(r.leftHandBone); actor.back = map.get(r.backSocket);
      } else if (r.animations.length) { mixer = new T.AnimationMixer(copy); clips = Object.fromEntries(r.animations.map(a => [a.name, mixer.clipAction(a)])); actor.hand = map.get(r.rightHandBone); }
      const hold = (what, socket, turn) => {
        if (!what || !socket) return null; const mount = new T.Group(); mount.rotation.x = turn; socket.add(mount);
        if (shelf[what]) shape(what).then(w => { for (const m of w.meshes) { const c = new T.Mesh(m.geometry, dress(m.material, { body: 1, still: true })); c.applyMatrix4(m.matrixWorld); c.position.y -= shelf[what].h * 0.32; c.castShadow = true; mount.add(c); coats.push(c.material.userData.coat); } paint(); });
        else mount.add(arm(what)); return mount;
      };
      actor.held = hold(holds, actor.hand, grip); actor.shield = hold(offhand, actor.offhand, offhand === 'bell' || offhand === 'lamp' ? Math.PI : 1.5);
      actor.rig = r; actor.model = copy; actor.ready = true; paint(); onReady?.(actor); return actor;
    }).catch(error => { console.warn('Floor 068: nobody came for', name, error); return actor; });

    // `look` is a pose, or null to stand and walk. `rate` is how fast the body gets there.
    actor.show = (look, { dt = 0.016, rate = 8, speed = 0, stride = 0, time = 0, alert = false, turn = 0, nod = 0, sway = 1 } = {}) => {
      if (!own) return;
      const pose = look ? poses[look] : null;
      if (!pose?.whole) { rig.updatePose({ speed, walkPhase: stride, time, combatReady: alert }); for (let i = 0; i < own.length; i++) goal[i].copy(rig.list[i].quaternion); hipsAt.copy(rig.list[0].position); }
      if (pose) { for (const [i, q] of pose.turn) goal[i].copy(q); if (pose.at) hipsAt.set(pose.at[0], pose.at[1], pose.at[2]).multiplyScalar(rig.H); }
      headTurn += (turn - headTurn) * Math.min(1, dt * 5);
      if (headTurn || nod) goal[2].multiply(swift.setFromEuler(new T.Euler(nod, headTurn, 0)));
      if (sway && pose) goal[1].multiply(swift.setFromAxisAngle(axisX, Math.sin(time * 1.9 + root.position.x) * 0.02 * sway));
      const k = rate >= 60 ? 1 : 1 - Math.exp(-rate * dt);
      for (let i = 0; i < own.length; i++) own[i].quaternion.copy(now[i].slerp(goal[i], k));
      own[0].position.lerp(hipsAt, k);
    };
    // For the ones that brought their own movements.
    actor.play = (clip, { fade = 0.18, once = false, speed = 1, from } = {}) => {
      if (!clips?.[clip]) return; const a = clips[clip]; a.timeScale = speed; if (playing === clip && !once) return;
      const last = clips[playing]; if (last && last !== a) last.fadeOut(fade); a.reset().fadeIn(fade); a.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = once; if (from != null) a.time = from; a.play(); playing = clip;
    };
    // Nobody's shadow is worth its cost beyond the reach of the moon's own picture.
    let casts = true; actor.shade = on => { if (on === casts || !actor.ready) return; casts = on; root.traverse(o => { if (o.isMesh) { if (on) o.castShadow = o.userData.threw ?? o.castShadow; else { o.userData.threw = o.castShadow; o.castShadow = false; } } }); };
    actor.step = dt => mixer?.update(dt);
    actor.crawl = v => { for (const u of coats) u.uCrawl.value = v; };
    return actor;
  }

  // ── Somebody who does not ───────────────────────────────────────────────────
  // Pose the shared shape once and keep what it looks like.
  const matrix = new T.Matrix4(), blend = new T.Matrix4(), p = new T.Vector3(), n = new T.Vector3();
  async function still(name, pose, { far = true } = {}) {
    const r = await shape(name), out = [];
    for (let i = 0; i < r.meshes.length; i++) {
      const g = new T.BufferGeometry(); for (const [k, a] of Object.entries(r.raw[i].attributes)) g.setAttribute(k, a); g.setIndex(r.raw[i].index);
      if (!r.standIn) await lighten((r.spec.lod ?? name) + (far === 'dot' ? '_dot' : far ? '_far' : ''), [{ geometry: g }]);
      if (r.list) {
        const saved = r.list.map(b => [b, b.position.clone(), b.quaternion.clone()]);
        r.updatePose({ speed: 0, walkPhase: 0, time: 0 }); const look = poses[pose];
        if (look) { for (const [k, q] of look.turn) r.list[k].quaternion.copy(q); if (look.at) r.list[0].position.set(...look.at).multiplyScalar(r.H); }
        r.group.updateMatrixWorld(true);
        const { skeleton } = r.meshes[i], bones = skeleton.bones.map((b, k) => new T.Matrix4().multiplyMatrices(b.matrixWorld, skeleton.boneInverses[k]).elements);
        const { position, normal, skinIndex, skinWeight } = g.attributes, count = position.count, P = new Float32Array(count * 3), N = new Float32Array(count * 3);
        for (let v = 0; v < count; v++) {
          const e = blend.elements; e.fill(0);
          for (let c = 0; c < 4; c++) { const w = skinWeight.getComponent(v, c); if (w) { const b = bones[skinIndex.getComponent(v, c)]; for (let q = 0; q < 16; q++) e[q] += b[q] * w; } }
          p.fromBufferAttribute(position, v).applyMatrix4(blend).toArray(P, v * 3); n.fromBufferAttribute(normal, v).transformDirection(blend).toArray(N, v * 3);
        }
        const h = new T.BufferGeometry(); h.setAttribute('position', new T.BufferAttribute(P, 3)); h.setAttribute('normal', new T.BufferAttribute(N, 3)); h.setAttribute('uv', new T.BufferAttribute(Float32Array.from({ length: count * 2 }, (_, k) => g.attributes.uv.getComponent(k >> 1, k & 1)), 2)); h.setIndex(g.index);
        for (const [b, at, q] of saved) { b.position.copy(at); b.quaternion.copy(q); }
        out.push({ geometry: h, material: r.meshes[i].material });
      } else out.push({ geometry: g, material: r.meshes[i].material, matrix: r.meshes[i].matrixWorld.clone() });
    }
    return out;
  }
  // Many people of one model in a single draw. `places` are { x, y, z, yaw, pose, size, tint }.
  async function crowd(name, places, { ash = 1, tag = 'south', near = 7.5, dot = 19, far = true, dust, metal } = {}) {
    const { standIn } = await shape(name); if (standIn) near = far = false;
    const looks = [...new Set(places.map(q => q.pose))], cut = new Map(), model = shelf[name].lod ?? name, tiny = near && far && await hasLight(model + '_dot'); far &&= await hasLight(model + '_far');
    // Each pose three times: across the square, across the street, and at arm's length.
    for (const look of looks) { cut.set(look, (await still(name, look, { far }))[0]); if (near) cut.set(look + '+', (await still(name, look, { far: false }))[0]); if (tiny) cut.set(look + '-', (await still(name, look, { far: 'dot' }))[0]); }
    let points = 0, index = 0; for (const { geometry: g } of cut.values()) { points += g.attributes.position.count; index += g.index.count; }
    const first = cut.get(looks[0]), mesh = new T.BatchedMesh(places.length, points, index, dress(first.material, { still: true })), ids = new Map(); if (metal != null) mesh.material.metalness = metal;
    mesh.material.userData.coat.uAshen.value = ash; if (dust) mesh.material.userData.coat.uDust.value.set(dust);
    for (const [look, { geometry }] of cut) { const g = geometry.index.array instanceof Uint32Array ? geometry : geometry.clone().setIndex(new T.BufferAttribute(Uint32Array.from(geometry.index.array), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); ids.set(look, mesh.addGeometry(g)); }
    const spot = new T.Object3D(), tint = new T.Color();
    places.forEach((q, i) => { const id = mesh.addInstance(ids.get(q.pose)); spot.position.set(q.x, q.y ?? 0, q.z); spot.rotation.set(q.tilt ?? 0, q.yaw + Math.PI, 0, 'YXZ'); spot.scale.setScalar(q.size ?? 1); spot.updateMatrix(); mesh.setMatrixAt(id, spot.matrix); mesh.setColorAt(id, tint.setScalar(q.shade ?? 1)); q.batch = mesh; q.slot = id; });
    const least = tiny ? '-' : ''; perPass(mesh, who => { for (const q of places) { mesh.setVisibleAt(q.slot, !q.gone && !(who === 'water' && q.away > 28)); mesh.setGeometryIdAt(q.slot, ids.get(q.pose + (who === 'eye' ? q.size_ ?? '' : least))); } });
    mesh.castShadow = mesh.receiveShadow = true; mesh.sortObjects = false; mesh.computeBoundingSphere();
    mesh.userData = { tag, name, places,
      look(eye) { for (const q of places) { const d = Math.sqrt((q.x - eye.x) ** 2 + ((q.y ?? 0) + 1 - eye.y) ** 2 + (q.z - eye.z) ** 2); q.away = d; q.size_ = near && d < near + (q.size_ === '+' ? 1.2 : 0) ? '+' : tiny && d > dot - (q.size_ === '-' ? 1.5 : 0) ? '-' : ''; } },
      hide(q, gone = true) { q.gone = gone; } };
    return mesh;
  }
  return { spawn, crowd, still, shape, waitForModels, want: names => names.reduce((wait, n) => wait.then(() => shape(n)).catch(() => {}), Promise.resolve()) };
}
const axisX = new T.Vector3(1, 0, 0);
