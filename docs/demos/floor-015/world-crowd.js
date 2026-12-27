// ai_assisted: true · human_reviewed: false
// S28 town-life: passers-by in the streets of Brinehold. (The outer ring has residents of its own, see disc/crowd.js.)
// Bodies are floor 24's townspeople, loaded from there and never copied.
import * as THREE from 'three';
import { routeFrom, fit, createTownCrowd } from '../../shared/town-life/index.js';
import { getFloor15WalkableHeight, getFloor15ModelLoader } from './world-assets.js';
import { PRIO, NERYS_RADIUS, FLOOR_SEP_Y, createSeededRng } from './npc-walk.js';
import { followStep } from './crowd-follow.js';

const BODY = new URL('../floor-024/', import.meta.url);
const body = (name, more) => ({ name, url: new URL(`${name}.glb`, BODY).href, ...more });
const TOWN = { x: -82, z: 0, r: 78, y: 26 };
// Scene [x, z] along wide open streets clear of stalls, houses, lanterns, and standing core NPCs (including Nerys at -86.5, 19.5)
const STREETS = [
  { id: 'gate-loop', points: [[-92, -13.5], [-76, -13.5], [-76, 8.2], [-92, 8.2]], loop: true, weight: 50, dense: true },
  { id: 'south-loop', points: [[-82.0, 12.5], [-71.0, 12.5], [-71.0, 29.0], [-65.5, 29.0], [-65.5, 11.5], [-76.0, 11.5]], loop: true, weight: 40 },
  { id: 'north-lane', points: [[-75.5, -15.0], [-69.0, -16.5], [-69.0, -32.0], [-104.0, -32.0]], weight: 35 }
];
// [light cloth, dark cloth]: salt-washed linen, oilskin and wool
const OUTFITS = [['D9D0BC', '3C4A58'], ['C9B28F', '4A3B2E'], ['B9C4C6', '2F3D46'], ['D8C6A8', '5A4632'], ['A9B5A0', '37433A'], ['CDB9A6', '6A3E36'], ['BFC7D0', '3A3F55']];

export function createBrineholdCrowd(engine) {
  const standingCoreClear = (x, z, rad = 0.50) => {
    const npcs = engine.npcs;
    if (!npcs) return true;
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i];
      if (!n?.def) continue;
      if (Math.abs((n.y ?? 32) - 32) > 2.5) continue;
      const nr = n._radius ?? (n.def.id === 'nerys' ? NERYS_RADIUS : 0.45);
      const minD = nr + rad + 0.55;
      const dx = x - n.def.x, dz = z - n.def.z;
      if (dx * dx + dz * dz < minD * minD) return false;
    }
    return true;
  };
  const free = (x, y) => {
    const z = -y, h = getFloor15WalkableHeight(x, z, 33);
    if (Math.abs(h - 32) > 1.2) return false;
    const c = engine._resolveHorizontalColliders(x, z, h, 0.45, false);
    if (Math.hypot(c.x - x, c.z - z) >= 0.05) return false;
    return standingCoreClear(x, z, 0.45);
  };
  const staticFree = (x, z) => {
    const h = getFloor15WalkableHeight(x, z, 33);
    if (Math.abs(h - 32) > 1.2) return false;
    const c = engine._resolveHorizontalColliders(x, z, h, 0.34, false);
    return Math.hypot(c.x - x, c.z - z) < 0.06;
  };
  const routes = STREETS.map((s) => routeFrom([], { ...s, points: s.points.map(([x, z]) => [x, -z]) }));
  for (const r of routes) {
    fit(r, free, 1.8);
    // One tight spot makes a whole street a single line, where people who meet block each other for good. Keep room for two
    // lanes; the body checks every step against the walls, so it narrows down by itself at the tight spot.
    r.limit = Math.max(r.limit, 0.55);
  }
  const small = matchMedia('(pointer: coarse)').matches;
  const rng = createSeededRng(15028);
  let here = false;
  const town = createTownCrowd({
    scene: engine.scene, routes,
    models: {
      laptop: [body('crowd_f1'), body('crowd_m1'), body('crowd_f2'), body('crowd_m2'), body('folk_kid_girl_low', { neck: 0.78, kid: true }), body('folk_elder_man_low')],
      phone: [body('crowd_f1'), body('crowd_m1')]
    },
    load: (url) => getFloor15ModelLoader().loadAsync(url),
    ground: (x, z, last) => getFloor15WalkableHeight(x, z, (last || 32) + 0.6),
    quality: () => (small || engine.qualityMode === 'fast' ? 'phone' : 'laptop'),
    caps: { laptop: 16, phone: 7 }, pool: 16,
    outfits: OUTFITS,
    rng,
    walk: { pairs: 0, room: 1.9, meander: 0.25 },
    shown: () => here,
    onError: (e) => console.warn('[Floor015] a passer-by is missing:', e)
  });

  // De-conflict initial S28 spawn positions along routes so frame 0 starts cleanly separated
  {
    const ms = town.crowd.members;
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      const rad = m.kid ? 0.25 : 0.35;
      for (let tries = 0; tries < 24; tries++) {
        let bad = !staticFree(m.x, -m.y) || !standingCoreClear(m.x, -m.y, rad);
        if (!bad) {
          for (let j = 0; j < i; j++) {
            const o = ms[j];
            const minD = rad + (o.kid ? 0.25 : 0.35) + 0.35;
            if (Math.hypot(m.x - o.x, m.y - o.y) < minD) { bad = true; break; }
          }
        }
        if (!bad) break;
        m.s = (m.s + 3.1) % (m.route.length || 1);
        const pts = m.route.pts, legs = m.route.legs;
        let k = 1;
        while (k < legs.length - 1 && legs[k] < m.s) k++;
        const a = pts[k - 1], b = pts[k], span = legs[k] - legs[k - 1] || 1;
        const frac = (m.s - legs[k - 1]) / span;
        const tx = (b[0] - a[0]) / span, ty = (b[1] - a[1]) / span;
        m.x = a[0] + (b[0] - a[0]) * frac - ty * m.dir * m.off;
        m.y = a[1] + (b[1] - a[1]) * frac + tx * m.dir * m.off;
      }
    }
  }

  // Zero-GC scratch buffers for read-only reporting, S28 others steering, and hard de-confliction
  const _others = [];
  const _drawnMembers = [];
  const _listAll = [];
  const _prevActiveIds = new Set();
  const _curActiveIds = new Set();
  const _spot = new THREE.Object3D();
  const _binCounts = new Int32Array(6);

  const describe = (m) => {
    const k = m.kind % (small ? 2 : 6);
    return {
      index: m.index,
      kind: m.kind,
      kid: !!m.kid,
      elder: !small && k === 5,
      female: k === 0 || k === 2 || !!m.kid,
      x: m._wx ?? m.x,
      y: m.h ?? 32,
      z: m._wz ?? -m.y
    };
  };

  function deactivateAllRegistry() {
    const reg = engine.npcRegistry;
    if (!reg) return;
    for (const id of _prevActiveIds) reg.setActive(id, false);
    _prevActiveIds.clear();
    _listAll.length = 0;
  }

  function syncAndDeconflict(p, dt) {
    const reg = engine.npcRegistry;
    const phone = small || engine.qualityMode === 'fast';
    const far = phone ? 32 : 50;
    const cap = phone ? 7 : 16;
    const modelNames = phone
      ? ['crowd_f1', 'crowd_m1']
      : ['crowd_f1', 'crowd_m1', 'crowd_f2', 'crowd_m2', 'folk_kid_girl_low', 'folk_elder_man_low'];

    // Match the exact `cap` nearest drawn members selected by createTownCrowd
    _drawnMembers.length = 0;
    for (let i = 0; i < town.crowd.members.length; i++) {
      const m = town.crowd.members[i];
      if (m.fade < 0.03) { m._drawnPrev = false; continue; }
      const d = Math.hypot(m.x - p.x, m.y + p.z);
      if (d < far && m.h !== undefined) {
        m._dPlayer = d;
        _drawnMembers.push(m);
      } else {
        m._drawnPrev = false;
      }
    }
    _drawnMembers.sort((a, b) => a._dPlayer - b._dPlayer);
    if (_drawnMembers.length > cap) {
      for (let i = cap; i < _drawnMembers.length; i++) _drawnMembers[i]._drawnPrev = false;
      _drawnMembers.length = cap;
    }

    // S28 keeps its own route position in m.x / m.y (never written here); the body that is drawn walks after it.
    for (let i = 0; i < _drawnMembers.length; i++) {
      const m = _drawnMembers[i];
      const rawX = m.x, rawZ = -m.y;
      // Newly picked, or put on another street by S28: appear there instead of running across the town
      m._fresh = !m._drawnPrev || !Number.isFinite(m._wx) || Math.hypot(rawX - m._wx, rawZ - m._wz) > 5;
      if (m._fresh) {
        m._wx = rawX; m._wz = rawZ; m._vx = 0; m._vz = 0;
        m._yaw = m.yaw; m._step = m.cycle ?? 0; m._grow = 0; m._waitT = 0; m._turnT = 0; m._side = 0; m._sideT = 0;
      }
    }

    _binCounts.fill(0);
    _curActiveIds.clear();
    let listLen = 0;

    for (let i = 0; i < _drawnMembers.length; i++) {
      const m = _drawnMembers[i];
      const bin = m.kind % modelNames.length;
      const instIdx = _binCounts[bin]++;
      const rad = m.kid ? 0.25 : 0.35;
      const wy0 = m.h ?? 32;

      // A spot is taken if a wall is there, or if it brings him closer to somebody he already touches
      const clear = (cx, cz, fromX, fromZ) => {
        if (!staticFree(cx, cz)) return false;
        const hit = (ox, oz, minD) => {
          const d2 = (cx - ox) ** 2 + (cz - oz) ** 2;
          return d2 < minD * minD && !(d2 > (fromX - ox) ** 2 + (fromZ - oz) ** 2 + 1e-9);
        };
        for (let j = 0; j < _drawnMembers.length; j++) {
          const o = _drawnMembers[j];
          if (j !== i && hit(o._wx, o._wz, rad + (o.kid ? 0.25 : 0.35) + 0.05)) return false;
        }
        if (reg) {
          for (let j = 0; j < reg.list.length; j++) {
            const o = reg.list[j];
            if (!o.active || o.group === 'town' || Math.abs(o.y - wy0) > FLOOR_SEP_Y) continue;
            if (hit(o.x, o.z, rad + o.r + 0.05)) return false;
          }
        }
        return true;
      };

      const rawX = m.x, rawZ = -m.y;
      if (m._fresh && !clear(rawX, rawZ, NaN, NaN)) {
        // First visible frame on a crowded spot: take the nearest clear one
        search: for (let r = 0.35; r <= 1.8; r += 0.35) {
          for (let k = 0; k < 8; k++) {
            const a = m.yaw + (k * Math.PI) / 4, cx = rawX + Math.sin(a) * r, cz = rawZ + Math.cos(a) * r;
            if (clear(cx, cz, NaN, NaN)) { m._wx = cx; m._wz = cz; break search; }
          }
        }
      }
      const held = (m._holdT || 0) > 0;
      if (held) m._holdT -= dt;
      const prevX = m._wx, prevZ = m._wz;
      followStep(m, held ? prevX : rawX, held ? prevZ : rawZ, dt, clear);
      let wx = m._wx, wz = m._wz;
      if (!staticFree(wx, wz)) {
        // Something pushed into him (or he appeared inside it): slide out at walking speed
        const out = engine._resolveHorizontalColliders(wx, wz, wy0, 0.34, false);
        const ox = out.x - wx, oz = out.z - wz, ol = Math.hypot(ox, oz);
        if (ol > 1e-3) { const k = Math.min(1, (dt * 1.2) / ol); wx += ox * k; wz += oz * k; }
      }

      // S28 waits while he is behind (or talking); after a while in a dead end he turns round, and then keeps to that for some time
      const behind = Math.hypot(rawX - wx, rawZ - wz);
      if ((held || behind > 1.1) && m._ps !== undefined && !m._fresh) { m.s = m._ps; m.v = Math.min(m.v, 0.4); }
      m._ps = m.s;
      m._turnT = Math.max(0, m._turnT - dt);
      const speed = Math.hypot(m._vx, m._vz);
      m._waitT = !held && behind > 0.3 && speed < 0.15 ? m._waitT + dt : Math.max(0, m._waitT - dt * 2);
      if (m._waitT > 1.8 && m._turnT <= 0) {
        m.dir = -m.dir; m.off = -m.off; m.lane = -m.lane; // same side of the street, the other way
        m._waitT = 0; m._turnT = 6;
      }

      const wy = getFloor15WalkableHeight(wx, wz, wy0 + 0.6);
      m._wx = wx;
      m._wz = wz;
      m.h = wy;
      const aim = held && m.look ? Math.atan2(m.look[0] - wx, -m.look[1] - wz) : speed > 0.2 ? Math.atan2(m._vx, m._vz) : m._yaw;
      const turn = Math.atan2(Math.sin(aim - m._yaw), Math.cos(aim - m._yaw));
      m._yaw += Math.max(-dt * 4, Math.min(dt * 4, turn * Math.min(1, dt * 7)));
      m._step += (dt * speed) / 1.2; // legs follow the ground he really covers
      m._grow = Math.min(1, m._grow + dt * 2.5);

      const mesh = town.meshes.get(modelNames[bin]);
      if (mesh && instIdx < mesh.count) {
        const edge = Math.min(1, (far - m._dPlayer) / 6);
        _spot.position.set(wx, wy, wz);
        _spot.rotation.set(0, m._yaw, 0);
        _spot.scale.set(1, 0.94 + (m.tint % 0.1) * 1.2, 1).multiplyScalar(Math.max(0.001, m.fade * edge * m._grow));
        _spot.updateMatrix();
        mesh.setMatrixAt(instIdx, _spot.matrix);
        mesh.geometry.attributes.cycle.setX(instIdx, m._step);
        mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.cycle.needsUpdate = true;
      }

      m._drawnPrev = true;

      const tid = `town:${m.index}`;
      _curActiveIds.add(tid);
      if (reg) {
        reg.upsert(tid, {
          group: 'town', x: wx, y: wy, z: wz, yaw: m._yaw,
          r: rad, priority: m.kid ? PRIO.CHILD : PRIO.WALKER,
          moving: speed > 0.1, vx: m._vx, vz: m._vz, active: true
        });
      }
      let slot = _listAll[listLen];
      if (!slot) slot = _listAll[listLen] = { index: 0, x: 0, y: 32, z: 0, yaw: 0, kid: false, moving: true, clip: 'Walk' };
      slot.index = m.index;
      slot.x = wx;
      slot.y = wy;
      slot.z = wz;
      slot.yaw = m._yaw;
      slot.kid = !!m.kid;
      slot.moving = speed > 0.2;
      slot.clip = held ? 'Talk' : slot.moving ? 'Walk' : 'Idle';
      listLen++;
    }
    _listAll.length = listLen;

    if (reg) {
      for (const oldId of _prevActiveIds) {
        if (!_curActiveIds.has(oldId)) reg.setActive(oldId, false);
      }
      _prevActiveIds.clear();
      for (const curId of _curActiveIds) _prevActiveIds.add(curId);
    }
  }

  return {
    routes,
    get around() { return here ? town.around() : 0; },
    /** Zero-GC read-only snapshot of currently active drawn Brinehold passers-by (for multi-group avoidance). */
    listAll() {
      return here ? _listAll : (_listAll.length = 0, _listAll);
    },
    nearby(pos, maxDist = 3.2, limit = 2) {
      if (!here || !pos) return [];
      const hits = [];
      for (let i = 0; i < _drawnMembers.length; i++) {
        const m = _drawnMembers[i];
        if (m.fade < 0.03) continue;
        const x = m._wx, z = m._wz;
        const y = m.h ?? 32;
        if (Math.abs(y - pos.y) > 2.4) continue;
        const d = Math.hypot(x - pos.x, z - pos.z);
        if (d <= maxDist) hits.push({ ...describe(m), dist: d });
      }
      hits.sort((a, b) => a.dist - b.dist);
      return hits.slice(0, limit);
    },
    /** Whoever is being talked to stays where he is, turned to the player; to be repeated while the talk lasts. */
    hold(index, pos) {
      const m = town.crowd.members[index];
      if (!m) return;
      m._holdT = 0.6; m.look = [pos.x, -pos.z];
    },
    byIndex(index) {
      const m = town.crowd.members[index];
      return m ? describe(m) : null;
    },
    update(dt) {
      const p = engine.playerPos, near = p.y > TOWN.y && Math.hypot(p.x - TOWN.x, p.z - TOWN.z) < TOWN.r;
      if (near !== here) {
        here = near;
        if (!near) {
          for (const m of town.meshes.values()) m.visible = false;
          deactivateAllRegistry();
        }
      }
      if (near && dt > 0) {
        for (const m of town.crowd.members) m.lane = -Math.abs(m.lane); // everybody keeps to the right
        const others = engine.npcRegistry
          ? engine.npcRegistry.fillS28Others(_others, 'town', p.x, p.z, 70)
          : null;
        town.update(p, engine.aincradClock.time.hours, dt, undefined, others);
        syncAndDeconflict(p, dt);
      }
    },
    dispose() {
      deactivateAllRegistry();
      town.dispose();
    }
  };
}
