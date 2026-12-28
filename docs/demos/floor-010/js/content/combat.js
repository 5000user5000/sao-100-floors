/**
 * Floor 10 content — field combat.
 * Ecology from floors/floor-010/README.md §4: 竹林野兔 / 青竹蛇 / 竹節猿 (outer grove),
 * 霧行者 / 竹甲武者 (bamboo labyrinth), 迷宮守衛・竹偶 (waterworks).
 * 千本鳥居參道 and the arena spawn nothing ("安靜本身就是警告").
 *
 * Models: Floor 10 PBR `_low.glb` creatures from models/MANIFEST.json.
 * Combat instances share the already-loaded templates so phone Draw Calls stay in budget.
 *
 * S43: every attack shows a ground telegraph (circle / cone / line) whose outline equals the hit area.
 */

import { t } from './i18n.js';
import {
  resolveTHREE, resolveScene, playerPos, dist2, createEmitter, loadFloorModel,
  disposeObject, notify, playSound, clamp,
} from './util.js';
import { createTelegraphPool, coversArea } from './telegraph.js';
import { zoneAt, isNoSpawn } from './env-rules.js';

/** Floor 10 PBR monster models. Heights match models/MANIFEST.json bounding boxes. */
export const ALLOWED_MONSTER_MODELS = Object.freeze({
  f010_bamboo_hare: { file: 'f010_bamboo_hare_low.glb', height: 0.745 },
  f010_aotake_snake: { file: 'f010_aotake_snake_low.glb', height: 0.573 },
  f010_bamboo_monkey: { file: 'f010_bamboo_monkey_low.glb', height: 1.502 },
  f010_mist_walker: { file: 'f010_mist_walker_low.glb', height: 1.62 },
  f010_bamboo_armor_warrior: { file: 'f010_bamboo_armor_warrior_low.glb', height: 2.31 },
  f010_bamboo_puppet: { file: 'f010_bamboo_puppet_low.glb', height: 2.42 },
});


export const MONSTER_DEFS = Object.freeze([
  {
    id: 'bamboo_hare', nameKey: 'monster.hare.name', level: 17, zone: 'outskirts',
    model: 'f010_bamboo_hare', modelNote: '竹林野兔使用本層 PBR 模型 f010_bamboo_hare_low.glb',
    hp: 120, damage: 40, speed: 3.2, aggroRadius: 5, flee: true, respawnS: 180, xp: 60,
    loot: [{ key: 'item.rabbitMeat', n: 1 }],
    attacks: [{ id: 'lunge', shape: 'cone', radius: 2.2, halfAngle: 0.6, windup: 0.8, recover: 0.9, cooldown: 2.4, mult: 1 }],
    spawns: [[-20, 6], [-14, 2], [-8, 9], [-24, 0]],
  },
  {
    id: 'green_snake', nameKey: 'monster.snake.name', level: 18, zone: 'stream',
    model: 'f010_aotake_snake', modelNote: '青竹蛇使用本層 PBR 模型 f010_aotake_snake_low.glb',
    hp: 180, damage: 70, speed: 2.6, aggroRadius: 6, ambush: true, nightBonus: true, respawnS: 300, xp: 110,
    loot: [{ key: 'item.snakeGall', n: 1 }],
    attacks: [{ id: 'bite', shape: 'line', length: 3.2, width: 1.0, windup: 0.85, recover: 1.0, cooldown: 2.6, mult: 1 }],
    spawns: [[-27, 8], [-29, 3], [-25, 16]],
  },
  {
    id: 'node_monkey', nameKey: 'monster.monkey.name', level: 18, zone: 'outskirts',
    model: 'f010_bamboo_monkey', modelNote: '竹節猿使用本層 PBR 模型 f010_bamboo_monkey_low.glb',
    hp: 240, damage: 80, speed: 3.0, aggroRadius: 7, pack: true, respawnS: 600, xp: 130,
    loot: [{ key: 'item.bamboo', n: 2 }],
    attacks: [{ id: 'slam', shape: 'circle', radius: 2.0, windup: 0.9, recover: 1.1, cooldown: 2.8, mult: 1 }],
    spawns: [[-12, 4], [-10, 6], [12, 3]],
  },
  {
    id: 'mist_walker', nameKey: 'monster.mistwalker.name', level: 19, zone: 'labyrinth',
    model: 'f010_mist_walker', modelNote: '霧行者使用本層 PBR 模型 f010_mist_walker_low.glb',
    hp: 320, damage: 110, speed: 2.8, aggroRadius: 8, soundHunter: true, respawnS: 900, xp: 180,
    loot: [],
    attacks: [{ id: 'sweep', shape: 'cone', radius: 2.8, halfAngle: 1.0, windup: 0.9, recover: 1.0, cooldown: 2.5, mult: 1 }],
    spawns: [[-6, -18], [8, -26], [-12, -32]],
  },
  {
    id: 'armored_warrior', nameKey: 'monster.armored.name', level: 20, zone: 'labyrinth', elite: true,
    model: 'f010_bamboo_armor_warrior', modelNote: '竹甲武者使用本層 PBR 模型 f010_bamboo_armor_warrior_low.glb',
    hp: 900, damage: 180, speed: 2.0, aggroRadius: 8, respawnS: 1800, xp: 420,
    resist: { slash: 0.5 }, weak: { blunt: 1.3, pierce: 1.25 },
    loot: [{ key: 'item.armorPlate', n: 1 }],
    attacks: [
      { id: 'cleave', shape: 'cone', radius: 3.4, halfAngle: 0.9, windup: 1.1, recover: 1.4, cooldown: 3.2, mult: 1 },
      { id: 'charge', shape: 'line', length: 6, width: 1.6, windup: 1.0, recover: 1.2, cooldown: 5, mult: 0.9, dash: true },
    ],
    spawns: [[-22, -27], [16, -45]],
  },
  {
    id: 'bamboo_puppet', nameKey: 'monster.puppet.name', level: 21, zone: 'labyrinth', construct: true,
    model: 'f010_bamboo_puppet', modelNote: '竹偶使用本層 PBR 模型 f010_bamboo_puppet_low.glb',
    hp: 520, damage: 140, speed: 1.8, aggroRadius: 6, respawnS: 240, xp: 260,
    loot: [],
    attacks: [{ id: 'thrust', shape: 'line', length: 4.0, width: 1.1, windup: 0.95, recover: 1.1, cooldown: 2.8, mult: 1 }],
    spawns: [[4, -50], [-5, -52]],
  },
]);

let uid = 0;

export function createCombatSystem(ctx = {}, deps = {}) {
  const THREE = resolveTHREE(ctx);
  const scene = resolveScene(ctx);
  const events = createEmitter();
  const pool = createTelegraphPool(ctx, THREE, scene, { color: '#ff4030' });
  const root = THREE && scene ? new THREE.Group() : null;
  if (root) { root.name = 'floor10-content-monsters'; scene.add(root); }
  const monsters = [];
  const tuning = ctx.combatTuning || {};
  const batches = new Map();
  const dummy = THREE ? new THREE.Object3D() : null;
  const phone = ctx.quality === 'phone' || ctx.isPhone === true;
  let modelsReady = false;
  let modelsFailed = false;
  let modelsLoading = false;

  function hideFallback(g) {
    const fb = g?.getObjectByName?.('fallback');
    if (fb) fb.visible = false;
  }

  function buildMesh(def) {
    if (!root) return null;
    const g = new THREE.Group();
    g.name = 'monster-' + def.id;
    const h = ALLOWED_MONSTER_MODELS[def.model]?.height || 1.5;
    // Capsule stays hidden in normal view; shown only if the PBR GLB fails to load.
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(h * 0.25, h * 0.5, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.8 }),
    );
    body.name = 'fallback';
    body.position.y = h * 0.5;
    body.visible = false;
    g.add(body);
    root.add(g);
    return g;
  }

  function makeBatch(def, parts, minY) {
    const cap = Math.max(4, def.spawns.length + 2);
    const meshes = parts.map((part) => {
      const im = new THREE.InstancedMesh(part.geometry, part.material, cap);
      im.name = 'combat-' + def.model;
      im.castShadow = false;
      im.receiveShadow = true;
      im.frustumCulled = true;
      im.count = 0;
      root.add(im);
      return im;
    });
    batches.set(def.id, { def, parts, minY, meshes, cap });
  }

  async function ensureModels() {
    if (!THREE || !root || modelsReady || modelsFailed || modelsLoading) return;
    let pending = 0;
    for (const def of MONSTER_DEFS) {
      if (batches.has(def.id)) continue;
      const tpl = ctx.getModelTemplate?.(def.model);
      if (tpl?.parts?.length) {
        makeBatch(def, tpl.parts, tpl.minY || 0);
        continue;
      }
      pending++;
    }
    if (batches.size === MONSTER_DEFS.length) {
      modelsReady = true;
      for (const m of monsters) hideFallback(m.object);
      return;
    }
    if (pending && ctx.getModelTemplate) return; // wait for world templates
    modelsLoading = true;
    try {
      for (const def of MONSTER_DEFS) {
        if (batches.has(def.id)) continue;
        const spec = ALLOWED_MONSTER_MODELS[def.model];
        const scene = await loadFloorModel(ctx, spec.file, spec.height);
        if (!scene) throw new Error('missing ' + spec.file);
        scene.updateMatrixWorld(true);
        const parts = [];
        scene.traverse((o) => {
          if (o.isMesh && o.geometry) parts.push({ geometry: o.geometry, material: o.material, matrix: o.matrixWorld.clone() });
        });
        if (!parts.length) throw new Error('no mesh in ' + spec.file);
        const box = new THREE.Box3().setFromObject(scene);
        makeBatch(def, parts, Number.isFinite(box.min.y) ? box.min.y : 0);
      }
      modelsReady = true;
      for (const m of monsters) hideFallback(m.object);
    } catch (err) {
      modelsFailed = true;
      console.error('[floor-010] combat PBR models failed:', err);
      for (const m of monsters) {
        const fb = m.object?.getObjectByName?.('fallback');
        if (fb) fb.visible = true;
      }
    } finally {
      modelsLoading = false;
    }
  }

  function syncBatches(camera) {
    if (!modelsReady || !dummy) return;
    const cam = camera || ctx.camera;
    const cx = cam?.position?.x ?? 0;
    const cz = cam?.position?.z ?? 0;
    const maxDist = phone ? 22 : 58;
    const hideOnQuietApproach = cam && cz > 12;
    for (const batch of batches.values()) {
      let count = 0;
      if (hideOnQuietApproach) {
        batch.meshes.forEach((im) => { im.count = 0; im.visible = false; });
        continue;
      }
      for (const m of monsters) {
        if (m.def.id !== batch.def.id || m.state === 'dead') continue;
        if (cam && Math.hypot(m.x - cx, m.z - cz) > maxDist) continue;
        if (count >= batch.cap) break;
        const s = m.state === 'hidden' ? 0.85 : (m.state === 'telegraph' ? 1 + 0.05 * Math.sin(m.t * 30) : 1);
        dummy.position.set(m.x, -(batch.minY * s), m.z);
        dummy.rotation.set(0, m.yaw, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        batch.meshes.forEach((im, pi) => {
          im.setMatrixAt(count, new THREE.Matrix4().multiplyMatrices(dummy.matrix, batch.parts[pi].matrix));
        });
        count++;
      }
      batch.meshes.forEach((im) => {
        im.count = count;
        im.visible = count > 0;
        im.instanceMatrix.needsUpdate = true;
      });
    }
  }

  function spawn(defId, x, z, opts = {}) {
    const def = MONSTER_DEFS.find(d => d.id === defId);
    if (!def) return null;
    if (isNoSpawn(x, z) && !opts.force) return null; // 參道／安全圈／演武場不生成
    const m = {
      uid: ++uid, def, id: def.id,
      x, z, homeX: x, homeZ: z, yaw: 0,
      hp: def.hp, maxHp: def.hp,
      state: def.ambush ? 'hidden' : 'idle',
      t: 0, cd: 1 + Math.random(), attack: null, warn: null,
      target: null, patrolA: Math.random() * Math.PI * 2, respawnT: 0,
      hitFlash: 0, slow: 0, object: buildMesh(def), ambush: !!opts.ambush,
    };
    monsters.push(m);
    return m;
  }

  function spawnAll() {
    for (const def of MONSTER_DEFS) for (const [x, z] of def.spawns) spawn(def.id, x, z);
  }

  function damagePlayer(amount, info) {
    try {
      if (typeof ctx.damagePlayer === 'function') return ctx.damagePlayer(amount, info);
      if (ctx.player && Number.isFinite(ctx.player.hp)) { ctx.player.hp = Math.max(0, ctx.player.hp - amount); return; }
      if (ctx.state && Number.isFinite(ctx.state.php)) { ctx.state.php = Math.max(0, ctx.state.php - amount); return; }
    } catch (err) { console.error('[floor-010] damagePlayer failed', err); }
  }

  function playerInvulnerable(state) {
    return !!((state?.iframeT ?? state?.player?.iframeT ?? ctx.player?.iframeT ?? 0) > 0 || state?.player?.invulnerable);
  }

  function detectRadius(m, mods, state) {
    let r = m.def.aggroRadius * (mods?.detectionRangeMul ?? 1);
    if (m.def.soundHunter) {
      // 莫追聲: hears noise; running / attacking makes noise, walking quietly shrinks the radius.
      const noise = state?.noise ?? state?.player?.noise ?? (state?.running || state?.player?.running ? 1 : 0.45);
      r = m.def.aggroRadius * (mods?.hearingRangeMul ?? 1) * clamp(noise, 0.2, 1.4);
    }
    if (m.def.nightBonus && mods?.night) r *= 1.25;
    if (m.state === 'hidden') r *= 0.6;
    return r;
  }

  function face(m, p) { m.yaw = Math.atan2(p.x - m.x, p.z - m.z); }

  function moveToward(m, tx, tz, speed, dt) {
    const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz);
    if (d < 1e-4) return d;
    const s = Math.min(d, speed * dt);
    m.x += (dx / d) * s; m.z += (dz / d) * s;
    m.yaw = Math.atan2(dx, dz);
    return d - s;
  }

  function beginTelegraph(m, p, mods) {
    const atk = m.def.attacks[Math.floor(Math.random() * m.def.attacks.length)];
    face(m, p);
    const area = { shape: atk.shape, x: m.x, y: 0, z: m.z, facing: m.yaw };
    if (atk.shape === 'line') { area.length = atk.length; area.width = atk.width; }
    else { area.radius = atk.radius; if (atk.shape === 'cone') area.halfAngle = atk.halfAngle; }
    m.attack = { ...atk, area, windup: Math.max(0.8, atk.windup) }; // guardrail: ≥0.8 s telegraph
    m.state = 'telegraph';
    m.t = 0;
    m.warn = m.warn || pool.make();
    m.warn.show(area);
    const name = t(m.def.nameKey);
    events.emit('telegraph', { uid: m.uid, monster: m.id, attack: atk.id, area: { ...area }, windup: m.attack.windup });
    notify(ctx, t('combat.alert.telegraph', { name, attack: t('combat.attack.' + atk.id) }), 'warn');
    playSound(ctx, 'swing');
  }

  function resolveAttack(m, p, state, mods) {
    const a = m.attack;
    m.warn?.land();
    let hit = coversArea(a.area, p.x, p.z);
    if (a.dash) { // charge travels along the line
      m.x += Math.sin(a.area.facing) * a.length * 0.8;
      m.z += Math.cos(a.area.facing) * a.length * 0.8;
    }
    const name = t(m.def.nameKey), attack = t('combat.attack.' + a.id);
    if (hit && !playerInvulnerable(state)) {
      const dmg = Math.round(m.def.damage * a.mult);
      damagePlayer(dmg, { source: m.id, attack: a.id });
      events.emit('playerHit', { uid: m.uid, monster: m.id, attack: a.id, damage: dmg });
      notify(ctx, t('combat.alert.hit', { name, attack, damage: dmg }), 'danger');
      playSound(ctx, 'hit');
    } else if (hit) {
      events.emit('playerDodged', { uid: m.uid, monster: m.id, attack: a.id, iframe: true });
    } else {
      events.emit('playerDodged', { uid: m.uid, monster: m.id, attack: a.id });
      notify(ctx, t('combat.alert.dodged', { name, attack }));
    }
    m.state = 'recover';
    m.t = 0;
  }

  function kill(m, info = {}) {
    if (m.state === 'dead') return;
    m.state = 'dead';
    m.t = 0;
    m.respawnT = m.ambush ? Infinity : m.def.respawnS;
    m.warn?.cancel();
    if (m.object) m.object.visible = false;
    const loot = m.def.loot.map(l => ({ item: t(l.key), n: l.n }));
    const payload = { uid: m.uid, monster: m.id, level: m.def.level, xp: m.def.xp, loot, elite: !!m.def.elite, ...info };
    events.emit('monsterDefeated', payload);
    deps.quests?.onKill?.(payload);
    notify(ctx, t('combat.alert.defeated', { name: t(m.def.nameKey), exp: m.def.xp }), 'success');
  }

  /** Player (or partner) hits a monster. damageType: slash | blunt | pierce. */
  function hitMonster(uidOrMonster, amount, opts = {}) {
    const m = typeof uidOrMonster === 'object' ? uidOrMonster : monsters.find(x => x.uid === uidOrMonster);
    if (!m || m.state === 'dead') return null;
    let dmg = amount;
    const type = opts.damageType || 'slash';
    if (m.def.resist?.[type]) dmg *= m.def.resist[type];
    if (m.def.weak?.[type]) dmg *= m.def.weak[type];
    dmg = Math.round(dmg * (opts.multiplier ?? 1));
    m.hp = Math.max(0, m.hp - dmg);
    m.hitFlash = 0.15;
    if (m.state === 'hidden' || m.state === 'idle' || m.state === 'patrol') { m.state = 'chase'; }
    if (m.def.flee && m.hp > 0 && m.hp < m.maxHp * 0.5) m.state = 'flee';
    events.emit('monsterHit', { uid: m.uid, monster: m.id, damage: dmg, hp: m.hp });
    playSound(ctx, 'hit');
    if (m.hp <= 0) kill(m, { lastHit: opts });
    else if (m.state === 'telegraph' && opts.interrupt) { m.warn?.cancel(); m.state = 'stagger'; m.t = 0; }
    return { uid: m.uid, damage: dmg, hp: m.hp, dead: m.hp <= 0 };
  }

  /** Convenience: hit the closest live monster within reach in front of the player. */
  function playerAttack(state = {}, opts = {}) {
    const p = playerPos(ctx, state);
    const reach = opts.reach ?? 2.6;
    let best = null, bd = reach;
    for (const m of monsters) {
      if (m.state === 'dead') continue;
      const d = dist2(p, m);
      if (d <= bd) { bd = d; best = m; }
    }
    if (!best) return null;
    return hitMonster(best, opts.damage ?? 60, opts);
  }

  function updateMonster(m, dt, p, state, mods) {
    const def = m.def;
    m.t += dt;
    m.cd -= dt;
    if (m.state === 'dead') {
      m.respawnT -= dt;
      if (m.respawnT <= 0) {
        m.hp = m.maxHp; m.x = m.homeX; m.z = m.homeZ; m.state = def.ambush ? 'hidden' : 'idle'; m.t = 0;
        if (m.object) m.object.visible = true;
        events.emit('monsterRespawn', { uid: m.uid, monster: m.id });
      }
      return;
    }
    const d = dist2(p, m);
    const safe = mods?.safeZone;
    switch (m.state) {
      case 'hidden':
      case 'idle':
      case 'patrol': {
        if (!safe && d < detectRadius(m, mods, state)) {
          m.state = 'chase'; m.t = 0;
          events.emit('aggro', { uid: m.uid, monster: m.id });
          if (m.state !== 'hidden') notify(ctx, t('combat.alert.aggro', { name: t(def.nameKey) }), 'warn');
          break;
        }
        if (def.flee && d < 3 && m.state !== 'hidden') { m.state = 'flee'; m.t = 0; break; }
        // slow patrol around home
        m.patrolA += dt * 0.3;
        const tx = m.homeX + Math.cos(m.patrolA) * 2.5, tz = m.homeZ + Math.sin(m.patrolA) * 2.5;
        if (m.state !== 'hidden') moveToward(m, tx, tz, def.speed * 0.35, dt);
        break;
      }
      case 'chase': {
        if (safe || d > detectRadius(m, mods, state) * 2.2 + 4) { m.state = 'return'; break; }
        const reach = def.attacks[0].shape === 'line' ? (def.attacks[0].length * 0.8) : def.attacks[0].radius * 0.8;
        if (d <= reach && m.cd <= 0) { beginTelegraph(m, p, mods); break; }
        moveToward(m, p.x, p.z, def.speed, dt);
        break;
      }
      case 'telegraph': {
        const a = m.attack;
        // line/cone keep tracking early in the windup, then lock (readable dodge window)
        if (m.t < a.windup * 0.6) { face(m, p); a.area.facing = m.yaw; a.area.x = m.x; a.area.z = m.z; m.warn?.follow({ x: m.x, z: m.z, facing: m.yaw }); }
        m.warn?.progress(m.t / a.windup);
        if (m.t >= a.windup) resolveAttack(m, p, state, mods);
        break;
      }
      case 'recover': {
        if (m.t >= m.attack.recover) { m.state = 'chase'; m.cd = m.attack.cooldown; m.attack = null; }
        break;
      }
      case 'stagger': {
        if (m.t >= 1.2) { m.state = 'chase'; m.attack = null; }
        break;
      }
      case 'flee': {
        const dx = m.x - p.x, dz = m.z - p.z, dd = Math.hypot(dx, dz) || 1;
        moveToward(m, m.x + (dx / dd) * 5, m.z + (dz / dd) * 5, def.speed * 1.3, dt);
        if (m.t > 4 || dd > 18) { m.state = 'return'; }
        break;
      }
      case 'return': {
        const left = moveToward(m, m.homeX, m.homeZ, def.speed * 0.8, dt);
        m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.1 * dt);
        if (left < 0.3) { m.state = def.ambush ? 'hidden' : 'idle'; }
        break;
      }
      default: break;
    }
    if (m.object) {
      m.object.position.set(m.x, 0, m.z);
      m.object.rotation.y = m.yaw;
      if (m.hitFlash > 0) m.hitFlash -= dt;
      m.object.visible = m.state !== 'dead' && modelsFailed;
      if (m.state === 'hidden') m.object.scale.setScalar(0.85);
      else m.object.scale.setScalar(m.state === 'telegraph' ? 1 + 0.05 * Math.sin(m.t * 30) : 1);
    }
    m.warn?.update(dt);
  }

  let quietAnnounced = false;
  function update(dt, state = {}) {
    dt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    const p = playerPos(ctx, state);
    const mods = state.modifiers || deps.env?.getActiveModifiers?.({ ...state, position: p, carrying: deps.quests?.isCarryingChild?.() }) || {};
    if (state.paused) return;
    ensureModels();
    for (const m of monsters) updateMonster(m, dt, p, state, mods);
    syncBatches(state.camera || ctx.camera);
    if (mods.zone === 'approach' && !quietAnnounced) { quietAnnounced = true; events.emit('quietApproach', {}); }
    if (mods.zone !== 'approach') quietAnnounced = false;
    // core-driven player attack input
    if (state.input?.attackPressed || state.attackPressed) playerAttack(state, state.input?.attack || {});
  }

  /** Forced breakthrough branch: bamboo-armored ambush in the labyrinth. */
  function triggerAmbush(kind = 'armored_warrior') {
    const spots = [[-4, -30], [3, -33]];
    const out = [];
    for (const [x, z] of spots) { const m = spawn(kind, x, z, { ambush: true }); if (m) { m.state = 'chase'; out.push(m.uid); } }
    events.emit('ambush', { kind, uids: out });
    return out;
  }

  if (tuning.spawn !== false) spawnAll();

  return {
    defs: MONSTER_DEFS,
    allowedModels: ALLOWED_MONSTER_MODELS,
    root,
    events,
    on: events.on,
    monsters,
    spawn,
    triggerAmbush,
    hitMonster,
    playerAttack,
    list: () => monsters.map(m => ({ uid: m.uid, id: m.id, model: m.def.model, x: +m.x.toFixed(2), z: +m.z.toFixed(2), hp: m.hp, state: m.state, telegraph: m.state === 'telegraph' ? { attack: m.attack?.id, area: { ...m.attack?.area } } : null })),
    activeTelegraphs: () => monsters.filter(m => m.state === 'telegraph').map(m => ({ uid: m.uid, area: { ...m.attack.area }, progress: m.t / m.attack.windup })),
    update,
    snapshot() { return { count: monsters.length, alive: monsters.filter(m => m.state !== 'dead').length, telegraphing: monsters.filter(m => m.state === 'telegraph').length }; },
    dispose() { events.clear(); pool.dispose(); batches.clear(); if (root) disposeObject(root); },
  };
}
