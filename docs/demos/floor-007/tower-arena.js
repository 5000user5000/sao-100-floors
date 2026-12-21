// tower-arena.js — 迷宮塔頂 Boss 場地邏輯（boss.md／environment.yaml 對齊）
// 塔身模型由 boss-aghyellr.js buildAegeanBackdrop 提供（Ø38 塔頂面 y=43、
// 四石柱 43–48m、水溝環、鋼鐵護欄）；本檔只補戰鬥邏輯與水霧視覺，不重複建模。
// 規格：戰鬥面 Ø38m、外圈滾燙淺水溝踩入扣血減速、四石柱擋吐息、
// 水霧噴口每 45 秒噴發（前 1 秒嘶聲）、看台無觀眾。
// provisional（規格未給數字，待補進 boss.md／environment.yaml）：
// 水霧持續 5 秒、水溝 6 HP/s、減速倍率 0.6。

export const TOWER_TOP = {
  x: -150, z: -30, floorY: 43, // 與 TOWER_SPEC.arenaFloorY 一致（測試斷言）
  floorR: 19, railR: 18.55, moatIn: 16.2, bossR: 15.2,
  pillars: [45, 135, 225, 315].map((deg) => {
    const a = deg * Math.PI / 180;
    return { x: Math.cos(a) * 10.5, z: Math.sin(a) * 10.5, r: .95 };
  }),
  spawnLocal: { x: 14, z: 0 }, // 東側出生，面向場心
};
export const MIST_PERIOD_S = 45; // boss.md 明定
export const MIST_WARN_S = 1; // boss.md：噴發前 1 秒嘶聲
export const MIST_ACTIVE_S = 5; // provisional
export const MOAT_DPS = 6; // provisional
export const MOAT_SPEED_MUL = .6; // provisional

export const toTowerLocal = (p) => ({ x: p.x - TOWER_TOP.x, z: p.z - TOWER_TOP.z });
export const toTowerWorld = (p) => ({ x: p.x + TOWER_TOP.x, z: p.z + TOWER_TOP.z });

// 玩家不出護欄：本地座標半徑夾在 railR 內留身位邊距。
export function clampToDeck(lp, margin = .45) {
  const d = Math.hypot(lp.x, lp.z), max = TOWER_TOP.railR - margin;
  if (d > max && d > 0) { lp.x *= max / d; lp.z *= max / d; }
  return lp;
}

// 石柱擋線：Boss→玩家線段穿過任一石柱（吐息與凝視共用，本地座標）。
export function towerBehindPillar(playerLocal, bossLocal) {
  const dx = playerLocal.x - bossLocal.x, dz = playerLocal.z - bossLocal.z;
  const len2 = dx * dx + dz * dz || 1;
  return TOWER_TOP.pillars.some((p) => {
    const t = Math.max(0, Math.min(1, ((p.x - bossLocal.x) * dx + (p.z - bossLocal.z) * dz) / len2));
    return t > .05 && t < .98
      && Math.hypot(bossLocal.x + dx * t - p.x, bossLocal.z + dz * t - p.z) < p.r + .35;
  });
}

export function createTowerArena(THREE, scene, { eco = false } = {}) {
  const group = new THREE.Group();
  group.position.set(TOWER_TOP.x, TOWER_TOP.floorY, TOWER_TOP.z);
  scene.add(group);
  // 水霧噴口：四石柱基座的半透明霧柱，噴發時淡入（純視覺，判定走 inMist）。
  const vents = TOWER_TOP.pillars.map((p) => {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 4.2, 5.5, eco ? 10 : 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xe4f2f6, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    mesh.position.set(p.x, 2.75, p.z);
    mesh.visible = false;
    group.add(mesh);
    return { x: p.x, z: p.z, mesh };
  });
  let clock = MIST_PERIOD_S - 12; // 開戰約 12 秒後首噴，先讓玩家讀場（provisional 節奏）
  const state = { warn: false, active: false, phase: 0 };
  function update(dt) {
    clock += dt;
    const ph = clock % MIST_PERIOD_S;
    state.phase = ph;
    state.warn = ph >= MIST_PERIOD_S - MIST_WARN_S;
    state.active = ph < MIST_ACTIVE_S;
    const target = state.active ? .3 : 0;
    for (const v of vents) {
      const m = v.mesh.material;
      m.opacity += (target - m.opacity) * Math.min(1, dt * 3);
      v.mesh.visible = m.opacity > .01;
      if (v.mesh.visible) v.mesh.rotation.y += dt * .6;
    }
    return state;
  }
  return {
    group, state, update,
    reset() { clock = MIST_PERIOD_S - 12; state.warn = false; state.active = false; },
    inMist: (lp) => state.active && vents.some((v) => Math.hypot(lp.x - v.x, lp.z - v.z) < 4.2),
    moatEffect: (lp) => Math.hypot(lp.x, lp.z) > TOWER_TOP.moatIn
      ? { inMoat: true, damagePerSec: MOAT_DPS, speedMul: MOAT_SPEED_MUL }
      : { inMoat: false, damagePerSec: 0, speedMul: 1 },
  };
}

// 進出場黑幕淡入淡出（reduced-motion 由呼叫端決定是否跳過）。
export function createFader(doc = document) {
  const el = doc.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .45s;z-index:40';
  doc.body.append(el);
  const go = (o) => new Promise((r) => { el.style.opacity = o; setTimeout(r, 470); });
  // snap：無過渡即時黑/亮（reduced-motion 仍要遮住同步建構，不看凍結幀）
  const snap = (o) => { el.style.transition = 'none'; el.style.opacity = o; void el.offsetHeight; el.style.transition = 'opacity .45s'; };
  return { out: () => go('1'), into: () => go('0'), snap };
}
