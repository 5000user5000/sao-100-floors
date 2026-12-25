// ai_assisted: true · human_reviewed: false
// Unit tests for Floor 015 Attack VFX (F1-F6):
//   - 1:1 coverage of HERO_MOVES & SWORD_SKILLS in BOSS_MOVE_FX / WORLD_SKILL_FX
//   - 8-azimuth carapace & world surface hit-point placement
//   - Fixed-size ring-buffer particle pool overflow behavior
//   - Elevation & water-level ground medium selection (salt / water / platform)
//   - Quality ('fast' vs 'balanced') & prefersReducedMotion() behavior
//   - warmup(), clear(), and dispose() scene cleanup

import test from 'node:test';
import assert from 'node:assert/strict';
import { HERO_MOVES } from './hero-moves.js';
import { SWORD_SKILLS } from './world-data.js';
import { bossShellHeight } from './boss-camera.js';
import {
  BOSS_MOVE_FX,
  WORLD_SKILL_FX,
  getBossMoveFx,
  computeBossHitPoint,
  computeWorldHitPoint,
  resolveGroundMedium,
  WORLD_LIGHT_ARCS,
  WORLD_ARC_SECONDS,
  arcBlade
} from './attack-fx-config.js';
import { createAttackFxParticles } from './attack-fx-particles.js';
import { createBossAttackFx, createWorldAttackFx } from './attack-fx.js';

/** Minimal Three.js test double matching the surface used by attack-fx & S33 sword-trail. */
function makeMockThree() {
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    clone() { return new Vector3(this.x, this.y, this.z); }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
    subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; }
    addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
    multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
    length() { return Math.hypot(this.x, this.y, this.z); }
    lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
    distanceToSquared(v) {
      const dx = this.x - v.x, dy = this.y - v.y, dz = this.z - v.z;
      return dx * dx + dy * dy + dz * dz;
    }
    normalize() {
      const l = this.length() || 1;
      this.x /= l; this.y /= l; this.z /= l;
      return this;
    }
    cross(v) {
      const x = this.y * v.z - this.z * v.y;
      const y = this.z * v.x - this.x * v.z;
      const z = this.x * v.y - this.y * v.x;
      return this.set(x, y, z);
    }
    crossVectors(a, b) {
      return this.set(
        a.y * b.z - a.z * b.y,
        a.z * b.x - a.x * b.z,
        a.x * b.y - a.y * b.x
      );
    }
    dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
    setScalar(s) { return this.set(s, s, s); }
    setFromMatrixColumn(m, idx) {
      const o = idx * 4;
      return this.set(m.elements[o], m.elements[o + 1], m.elements[o + 2]);
    }
    setFromMatrixPosition(m) { return this.set(m.elements[12], m.elements[13], m.elements[14]); }
    toArray(arr = [], o = 0) { arr[o] = this.x; arr[o + 1] = this.y; arr[o + 2] = this.z; return arr; }
    fromArray(arr, o = 0) { this.x = arr[o]; this.y = arr[o + 1]; this.z = arr[o + 2]; return this; }
    lerp(v, a) { this.x += (v.x - this.x) * a; this.y += (v.y - this.y) * a; this.z += (v.z - this.z) * a; return this; }
    applyMatrix4() { return this; }
    getWorldDirection(out) { return out.set(0, 0, -1); }
  }
  class Quaternion {
    constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
    identity() { this.x = 0; this.y = 0; this.z = 0; this.w = 1; return this; }
    copy(q) { this.x = q.x; this.y = q.y; this.z = q.z; this.w = q.w; return this; }
    setFromRotationMatrix() { return this; }
    setFromUnitVectors() { return this; }
    setFromAxisAngle() { return this; }
    multiply() { return this; }
  }
  class Matrix4 {
    constructor() { this.elements = new Float32Array(16); this.elements[0] = this.elements[5] = this.elements[10] = this.elements[15] = 1; }
    makeBasis() { return this; }
    compose() { return this; }
    copy(m) { this.elements.set(m.elements); return this; }
  }
  class Color {
    constructor(v = 0xffffff) { this.r = 1; this.g = 1; this.b = 1; this.set(v); }
    set(v) {
      if (typeof v === 'number') return this.setHex(v);
      if (typeof v === 'string' && v.startsWith('#')) return this.setHex(parseInt(v.slice(1), 16));
      return this;
    }
    setHex(h) {
      this.r = ((h >> 16) & 255) / 255;
      this.g = ((h >> 8) & 255) / 255;
      this.b = (h & 255) / 255;
      return this;
    }
    setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; return this; }
    copy(c) { this.r = c.r; this.g = c.g; this.b = c.b; return this; }
    lerp(c, a) { this.r += (c.r - this.r) * a; this.g += (c.g - this.g) * a; this.b += (c.b - this.b) * a; return this; }
  }
  class BufferAttribute {
    constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; this.needsUpdate = false; }
    setUsage() { return this; }
    setXYZ(i, x, y, z) { const o = i * 3; this.array[o] = x; this.array[o + 1] = y; this.array[o + 2] = z; return this; }
  }
  class InstancedBufferAttribute extends BufferAttribute {}
  class BufferGeometry {
    constructor() { this.attributes = {}; this.index = null; this.drawRange = { start: 0, count: 0 }; this.disposed = false; }
    setAttribute(k, v) { this.attributes[k] = v; return this; }
    setIndex(idx) { this.index = idx; return this; }
    setDrawRange(start, count) { this.drawRange = { start, count }; }
    computeVertexNormals() {}
    rotateX() { return this; }
    dispose() { this.disposed = true; }
  }
  class PlaneGeometry extends BufferGeometry {}
  class BoxGeometry extends BufferGeometry {}
  class ShaderMaterial {
    constructor(opts = {}) { Object.assign(this, opts); this.uniforms = opts.uniforms || {}; this.disposed = false; }
    dispose() { this.disposed = true; }
  }
  class MeshBasicMaterial extends ShaderMaterial {}
  class Object3D {
    constructor() {
      this.position = new Vector3();
      this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.quaternion = new Quaternion();
      this.scale = new Vector3(1, 1, 1);
      this.up = new Vector3(0, 1, 0);
      this.matrix = new Matrix4();
      this.matrixWorld = new Matrix4();
      this.layers = { enable() {} };
      this.visible = true;
    }
    lookAt() {}
    rotateOnAxis() { return this; }
    updateMatrix() {}
    updateMatrixWorld() {}
    getWorldPosition(out) { return out.copy(this.position); }
    getWorldDirection(out) { return out.set(0, 0, -1); }
  }
  class Mesh extends Object3D {
    constructor(geo, mat) { super(); this.geometry = geo; this.material = mat; }
  }
  class InstancedMesh extends Mesh {
    constructor(geo, mat, max) {
      super(geo, mat);
      this.max = max;
      this.count = 0;
      this.instanceMatrix = { needsUpdate: false };
      this.instanceColor = null;
      this._matrices = new Array(max);
      this._colors = new Array(max);
      this.disposed = false;
    }
    setMatrixAt(i, m) { this._matrices[i] = m; }
    setColorAt(i, c) {
      if (!this.instanceColor) this.instanceColor = { needsUpdate: false };
      this._colors[i] = new Color().copy(c);
    }
    dispose() { this.disposed = true; }
  }
  return {
    Vector3, Quaternion, Matrix4, Color,
    BufferAttribute, InstancedBufferAttribute, BufferGeometry, PlaneGeometry, BoxGeometry,
    ShaderMaterial, MeshBasicMaterial, Object3D, Mesh, InstancedMesh,
    DoubleSide: 2, DynamicDrawUsage: 35048,
    CustomBlending: 5, OneFactor: 201, OneMinusSrcAlphaFactor: 205, AdditiveBlending: 2
  };
}

function makeMockScene() {
  const children = [];
  return {
    children,
    add(obj) { if (!children.includes(obj)) children.push(obj); },
    remove(obj) {
      const idx = children.indexOf(obj);
      if (idx >= 0) children.splice(idx, 1);
    }
  };
}

test('BOSS_MOVE_FX and WORLD_SKILL_FX cover every HERO_MOVES move and every SWORD_SKILLS entry with no missing or extra entries', () => {
  // 1. Top-level HERO_MOVES keys match BOSS_MOVE_FX keys 1:1
  assert.deepEqual(
    Object.keys(BOSS_MOVE_FX).sort(),
    Object.keys(HERO_MOVES).sort(),
    'BOSS_MOVE_FX top-level move categories must match HERO_MOVES exactly'
  );

  // 2. Light combo weapons and chain lengths match 1:1
  assert.deepEqual(Object.keys(BOSS_MOVE_FX.light).sort(), Object.keys(HERO_MOVES.light).sort());
  for (const wep of Object.keys(HERO_MOVES.light)) {
    assert.equal(
      BOSS_MOVE_FX.light[wep].length,
      HERO_MOVES.light[wep].length,
      `light combo count mismatch for weapon ${wep}`
    );
    for (let i = 0; i < HERO_MOVES.light[wep].length; i++) {
      const spec = getBossMoveFx('light', wep, i);
      assert.ok(Array.isArray(spec.windows) && spec.windows.length >= 1, `light ${wep}[${i}] needs active trail window`);
    }
  }

  // 3. Skill & second weapons match 1:1
  assert.deepEqual(Object.keys(BOSS_MOVE_FX.skill).sort(), Object.keys(HERO_MOVES.skill).sort());
  assert.deepEqual(Object.keys(BOSS_MOVE_FX.second).sort(), Object.keys(HERO_MOVES.second).sort());
  assert.deepEqual(Object.keys(BOSS_MOVE_FX.dodge).sort(), Object.keys(HERO_MOVES.dodge).sort());

  // 4. Every SWORD_SKILLS entry (all 9 attacking skills + guard) matches WORLD_SKILL_FX 1:1
  const skillIds = SWORD_SKILLS.map((s) => s.id).sort();
  const fxIds = Object.keys(WORLD_SKILL_FX).sort();
  assert.deepEqual(fxIds, skillIds, 'WORLD_SKILL_FX must match SWORD_SKILLS 1:1 with no missing or extra entries');

  // Verify every attacking skill (hits.length > 0) has valid numeric VFX specs
  const attacking = SWORD_SKILLS.filter((s) => Array.isArray(s.hits) && s.hits.length > 0);
  assert.equal(attacking.length, 9, 'Floor 015 has 9 attacking sword skills');
  for (const sk of attacking) {
    const cfg = WORLD_SKILL_FX[sk.id];
    assert.ok(cfg && typeof cfg.style === 'string', `${sk.id} needs style`);
    assert.ok(cfg.glyphScale > 0 && cfg.glyphScale <= 1.0, `${sk.id} glyphScale should stay restrained`);
    assert.ok(cfg.sparkCount > 0, `${sk.id} needs sparkCount`);
  }
});

test('computeBossHitPoint and computeWorldHitPoint land on target surface facing the player across all 8 azimuths', () => {
  const boss = { x: 2.0, y: 0.0, z: -1.5, yaw: 0.35 };
  const radius = 6.2;

  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const player = { x: boss.x + Math.cos(ang) * radius, y: 0.0, z: boss.z + Math.sin(ang) * radius };
    const hit = computeBossHitPoint(player, boss);

    // Must lie on the player-facing side of the Boss center
    const toPlayerX = player.x - boss.x;
    const toPlayerZ = player.z - boss.z;
    const toHitX = hit.x - boss.x;
    const toHitZ = hit.z - boss.z;
    const dot = toHitX * toPlayerX + toHitZ * toPlayerZ;
    assert.ok(dot > 0, `azimuth ${i * 45}deg hit must be on player-facing side of Crassus (dot=${dot})`);

    // Hit point must be strictly closer to player than Boss center is
    const dHitToPlayer = Math.hypot(hit.x - player.x, hit.z - player.z);
    const dBossToPlayer = Math.hypot(boss.x - player.x, boss.z - player.z);
    assert.ok(dHitToPlayer < dBossToPlayer - 0.8, `azimuth ${i * 45}deg hit must lie on outer shell, not Boss center`);

    // Must intersect real carapace shell and stay within valid vertical bounds
    const shellH = bossShellHeight(boss, hit.x, hit.z);
    assert.ok(shellH > 0.15, `azimuth ${i * 45}deg hit must sit on Crassus carapace (shellH=${shellH})`);
    assert.ok(hit.y >= boss.y + 0.7 && hit.y <= boss.y + shellH + 0.05, `azimuth ${i * 45}deg hit.y within carapace`);

    // Outward normal faces back toward player
    assert.ok(hit.nx * toPlayerX + hit.nz * toPlayerZ > 0, `azimuth ${i * 45}deg normal must face player`);

    // Open World surface hit across same 8 azimuths
    const target = { x: -128.5, y: 32.0, z: -4.2 };
    const wPlayer = { x: target.x + Math.cos(ang) * 2.5, y: 32.0, z: target.z + Math.sin(ang) * 2.5 };
    const wHit = computeWorldHitPoint(wPlayer, target, 0.62, 33.4);
    const wDot = (wHit.x - target.x) * (wPlayer.x - target.x) + (wHit.z - target.z) * (wPlayer.z - target.z);
    assert.ok(wDot > 0, `world azimuth ${i * 45}deg hit must face player`);
    assert.ok(Math.abs(wHit.y - 33.4) < 0.01, 'world hit Y should track blade height within target bounds');
  }
});

test('particle pools overwrite oldest entries when full without growing past capacity', () => {
  const T = makeMockThree();
  const scene = makeMockScene();
  const camera = new T.Object3D();
  const pool = createAttackFxParticles({ THREE: T, scene, quality: 'cinema' });

  // Overflow sparks (>192), impacts (>24), dust (>96), cracks (>12)
  for (let i = 0; i < 40; i++) {
    pool.spawnDirectionalSparks({ x: 0, y: 1, z: 0, count: 10 });
    pool.spawnImpact({ x: 0, y: 1, z: 0, kind: 0, life: 0.5 });
    pool.spawnDustRing({ x: 0, y: 0, z: 0, count: 8, life: 0.8 });
    pool.spawnGroundCrack({ x: 0, y: 0, z: 0, radius: 2.0, life: 1.0 });
  }
  pool.update(0.016, camera, 0);

  assert.equal(pool.activeSparkCount, pool.maxSparks, 'spark pool caps exactly at MAX_SPARKS');
  assert.equal(pool.activeImpactCount, pool.maxImpacts, 'impact pool caps exactly at MAX_IMPACTS');
  assert.equal(pool.activeDustCount, pool.maxDust, 'dust pool caps exactly at MAX_DUST');
  assert.equal(pool.activeCrackCount, pool.maxCracks, 'crack pool caps exactly at MAX_CRACKS');
  pool.dispose();
});

test('resolveGroundMedium selects salt dust, water spray, or elevated platform based on water level and height', () => {
  const dry = resolveGroundMedium(0.0, 0.2, false);
  assert.equal(dry.kind, 'salt');
  assert.equal(dry.colorHex, 0xd9d2c2);
  assert.equal(dry.isWater, false);

  const wet = resolveGroundMedium(0.0, 0.9, false);
  assert.equal(wet.kind, 'water');
  assert.equal(wet.colorHex, 0xbfe6f2);
  assert.equal(wet.isWater, true);

  const plat = resolveGroundMedium(5.5, 2.2, true);
  assert.equal(plat.kind, 'platform');
  assert.equal(plat.colorHex, 0xc2b299);
  assert.equal(plat.isWater, false);
});

test('fast quality cuts particle counts to ~1/3 & disables dust noise; reducedMotion skips flashes & halves dust', () => {
  const T = makeMockThree();
  const scene = makeMockScene();
  const camera = new T.Object3D();

  const poolCinema = createAttackFxParticles({ THREE: T, scene, quality: 'cinema', reducedMotion: false });
  const poolFast = createAttackFxParticles({ THREE: T, scene, quality: 'fast', reducedMotion: false });
  const poolReduced = createAttackFxParticles({ THREE: T, scene, quality: 'cinema', reducedMotion: true });

  assert.equal(poolCinema.fastMode, false);
  assert.equal(poolFast.fastMode, true, 'fast quality must disable procedural dust fBM noise');

  poolCinema.spawnDirectionalSparks({ x: 0, y: 1, z: 0, count: 30 });
  poolFast.spawnDirectionalSparks({ x: 0, y: 1, z: 0, count: 30 });
  poolCinema.spawnDustRing({ x: 0, y: 0, z: 0, count: 20 });
  poolFast.spawnDustRing({ x: 0, y: 0, z: 0, count: 20 });
  poolReduced.spawnDustRing({ x: 0, y: 0, z: 0, count: 20 });

  // Flash kinds (2 = parry flash, 3 = charge-ready glint) must be skipped under reduced motion
  poolCinema.spawnImpact({ x: 0, y: 1, z: 0, kind: 2, life: 0.22 });
  poolCinema.spawnImpact({ x: 0, y: 1, z: 0, kind: 3, life: 0.20 });
  poolReduced.spawnImpact({ x: 0, y: 1, z: 0, kind: 2, life: 0.22 });
  poolReduced.spawnImpact({ x: 0, y: 1, z: 0, kind: 3, life: 0.20 });

  poolCinema.update(0.016, camera, 0);
  poolFast.update(0.016, camera, 0);
  poolReduced.update(0.016, camera, 0);

  assert.equal(poolFast.activeSparkCount, Math.round(30 * 0.34), 'fast quality spawns ~1/3 sparks');
  assert.equal(poolFast.activeDustCount, Math.round(20 * 0.34), 'fast quality spawns ~1/3 dust');
  assert.equal(poolReduced.activeDustCount, 10, 'reduced motion halves dust count');
  assert.equal(poolCinema.activeImpactCount, 2);
  assert.equal(poolReduced.activeImpactCount, 0, 'reduced motion skips parry & charge flash impacts');

  poolCinema.dispose();
  poolFast.dispose();
  poolReduced.dispose();
});

test('warmup(), clear(), and dispose() leave zero active counts and zero scene meshes for Boss and World VFX', () => {
  const T = makeMockThree();
  const camera = new T.Object3D();

  // 1. Boss Attack FX lifecycle
  const bossScene = makeMockScene();
  let bossCompiles = 0;
  const mockRenderer = { compile() { bossCompiles++; } };
  const bossFx = createBossAttackFx({ THREE: T, scene: bossScene, camera, quality: 'balanced', reducedMotion: false });
  assert.ok(bossScene.children.length > 0, 'Boss VFX registers meshes into scene');

  bossFx.warmup(mockRenderer, camera);
  assert.equal(bossCompiles, 1, 'Boss warmup compiles shaders once');
  assert.equal(bossFx.particles.activeSparkCount, 0);
  assert.equal(bossFx.particles.activeDustCount, 0);

  bossFx.onBossHit({ player: { x: 0, y: 0, z: 6, yaw: Math.PI }, boss: { x: 0, y: 0, z: 0, yaw: 0 }, saltBroken: true });
  bossFx.onHammerQuake({ x: 0, y: 0, z: 4, waterLevel: 0.2, scale: 1.0, isFinal: true });
  bossFx.update(0.016, camera, 0);
  assert.ok(bossFx.particles.activeSparkCount > 0 && bossFx.particles.activeDustCount > 0 && bossFx.particles.activeCrackCount > 0);

  bossFx.clear();
  assert.equal(bossFx.particles.activeSparkCount, 0);
  assert.equal(bossFx.particles.activeImpactCount, 0);
  assert.equal(bossFx.particles.activeDustCount, 0);
  assert.equal(bossFx.particles.activeCrackCount, 0);

  bossFx.dispose();
  assert.equal(bossScene.children.length, 0, 'Boss dispose() must remove every VFX mesh from scene');

  // 2. Open World Attack FX lifecycle
  const worldScene = makeMockScene();
  let worldCompiles = 0;
  const worldFx = createWorldAttackFx({ THREE: T, scene: worldScene, camera, quality: 'balanced', reducedMotion: false });
  assert.equal(worldScene.children.length, 4, 'World VFX registers 4 instanced pool meshes');

  worldFx.warmup({ compile() { worldCompiles++; } }, camera);
  assert.equal(worldCompiles, 1, 'World warmup compiles shaders once');
  assert.equal(worldFx.particles.activeSparkCount, 0);

  worldFx.onHit({ playerPos: { x: 2, y: 32, z: 0 }, targetPos: { x: 0, y: 32, z: 0 }, weaponId: 'sword', colorHex: 0x5ab8ff });
  worldFx.onSkillWake({ x: 2, y: 32, z: 0, waterY: 0.2, skillId: 'meteor_break', isFinal: true });
  worldFx.update(0.016, camera, 32);
  assert.ok(worldFx.particles.activeSparkCount > 0 && worldFx.particles.activeDustCount > 0 && worldFx.particles.activeCrackCount > 0);

  worldFx.clear();
  assert.equal(worldFx.particles.activeSparkCount, 0);
  assert.equal(worldFx.particles.activeDustCount, 0);
  assert.equal(worldFx.particles.activeCrackCount, 0);

  worldFx.dispose();
  assert.equal(worldScene.children.length, 0, 'World dispose() must remove every VFX mesh from scene');
});

test('hits from the front land on the shell, not in the open gap between the claws', () => {
  // The hall's Crassus is 1.25 times the original; raycasts put its underside 3.4-3.9 m ahead at blade height
  const boss = { x: 0, y: 0, z: 0, yaw: 0, size: 1.25 };
  const hit = computeBossHitPoint({ x: 0, y: 0, z: 7 }, boss);
  assert.ok(hit.z > 3.3 && hit.z < 4.1, `front hit at ${hit.z}`);
  assert.ok(hit.y > 1.5 && hit.y < 2.8);
  // Standing right under it, the hit still stays ahead of the hero
  const close = computeBossHitPoint({ x: 0, y: 0, z: 4.2 }, boss);
  assert.ok(close.z < 4.2 - 0.9, `close hit at ${close.z}`);
});

test('drawn cuts match their hit windows, start and end where they say, and never fold', () => {
  const every = (o, out = []) => { if (o && typeof o === 'object') { if (Array.isArray(o.arcs) && o.windows) out.push(o); else Object.values(o).forEach((v) => every(v, out)); } return out; };
  for (const fx of every(BOSS_MOVE_FX)) assert.equal(fx.arcs.length, fx.windows.length);
  for (const sk of SWORD_SKILLS) {
    const arcs = WORLD_SKILL_FX[sk.id].arcs;
    if (!arcs) continue;
    assert.equal(arcs.length, sk.hits.length, `${sk.id} needs one arc (or null) per blow`);
    sk.hits.forEach((h, i) => { if (sk.hits[i + 1]) assert.ok(h.at + WORLD_ARC_SECONDS <= sk.hits[i + 1].at + 0.01, `${sk.id} cut ${i} overlaps the next`); });
  }
  const V = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } });
  const all = [...WORLD_LIGHT_ARCS, ...every(BOSS_MOVE_FX).flatMap((f) => f.arcs), ...Object.values(WORLD_SKILL_FX).flatMap((f) => f.arcs || [])].filter(Boolean);
  for (const arc of all) {
    let last = null, lastDir = null;
    for (let i = 0; i <= 24; i++) {
      const h = V(), t = V();
      arcBlade(arc, i / 24, 3, 1, -2, 0.7, h, t);
      const reach = Math.hypot(t.x - 3, t.y - 1 - arc.y, t.z + 2);
      assert.ok(reach > arc.r * 0.6 && reach < arc.r + 0.4, `reach ${reach}`);
      if (last) {
        const d = [t.x - last.x, t.y - last.y, t.z - last.z], l = Math.hypot(...d);
        if (l > 1e-3) { const u = d.map((v) => v / l); if (lastDir) assert.ok(u[0] * lastDir[0] + u[1] * lastDir[1] + u[2] * lastDir[2] > 0.5, 'the edge turns back on itself'); lastDir = u; }
      }
      last = t;
    }
  }
});
