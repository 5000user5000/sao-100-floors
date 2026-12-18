// hall-bfs.test.mjs — 賭場大廳碰撞 BFS 可達性測試（存檔版，取代一次性量測）
// 跑法：node docs/demos/floor-007/tests/hall-bfs.test.mjs
// 斷言：出生點 (0, HALL_CONFIG.spawnLocalZ) 以 0.1m 格網、pad 0.35（與 index.html pointBlocked
// 同口徑）可達全部互動點（賭桌/輪盤/兌換/情報/公告板/出口/NPC 前）且
// 出生點本身不被碰撞包住。失敗 exit 1 並列出不可達項。
import * as THREE from '../../floor-041/three.module.min.js';
import { createCasinoHall } from '../js/world/casino-hall.js';
import { HALL_CONFIG } from '../js/config.js';

const hall = createCasinoHall(THREE, { casino: { openPanel() {}, buyInfo() {} }, onStatus() {} });
const { w: W, d: D } = HALL_CONFIG.size;
const PAD = 0.35, STEP = 0.1;

// 與 index.html pointBlocked 大廳分支同口徑（本地座標）
function blocked(lx, lz) {
  if (Math.abs(lx) > W / 2 - HALL_CONFIG.boundsInset - PAD || Math.abs(lz) > D / 2 - HALL_CONFIG.boundsInset - PAD) return true;
  for (const c of hall.colliders ?? []) {
    if (c.shape === 'circle') { if (Math.hypot(lx - c.x, lz - c.z) < c.r + PAD) return true; }
    else if (c.shape === 'obb') {
      const dx = lx - c.x, dz = lz - c.z, co = Math.cos(-c.ry), si = Math.sin(-c.ry);
      if (Math.abs(dx * co - dz * si) < c.hw + PAD && Math.abs(dx * si + dz * co) < c.hd + PAD) return true;
    } else if (lx > c.min[0] - PAD && lx < c.max[0] + PAD && lz > c.min[2] - PAD && lz < c.max[2] + PAD) return true;
  }
  return false;
}

const spawn = [0, HALL_CONFIG.spawnLocalZ]; // 與 index HALL.spawnZ 同一來源，改出生點測試自動跟
if (blocked(...spawn)) { console.error('FAIL spawn blocked', spawn); process.exit(1); }

const key = (x, z) => `${Math.round(x / STEP)},${Math.round(z / STEP)}`;
const dist = new Map([[key(...spawn), 0]]);
const queue = [spawn];
while (queue.length) {
  const [x, z] = queue.shift();
  const d0 = dist.get(key(x, z));
  for (const [dx, dz] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
    const nx = +(x + dx).toFixed(2), nz = +(z + dz).toFixed(2);
    if (dist.has(key(nx, nz)) || blocked(nx, nz)) continue;
    dist.set(key(nx, nz), d0 + STEP);
    queue.push([nx, nz]);
  }
}
// 互動點本身可能貼桌，取半徑 1.2m 內最近可達格
function reachable([tx, , tz]) {
  let best = Infinity;
  for (let dx = -1.2; dx <= 1.2; dx += STEP) for (let dz = -1.2; dz <= 1.2; dz += STEP) {
    if (Math.hypot(dx, dz) > 1.2) continue;
    const d0 = dist.get(key(+(tx + dx).toFixed(2), +(tz + dz).toFixed(2)));
    if (d0 !== undefined) best = Math.min(best, d0);
  }
  return best;
}
let failed = 0;
for (const it of hall.interactables) {
  const d0 = reachable(it.pos);
  const ok = Number.isFinite(d0);
  if (!ok) failed += 1;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${it.id} path=${ok ? d0.toFixed(1) + 'm' : 'unreachable'}`);
}
console.log(`colliders=${hall.colliders.length} interactables=${hall.interactables.length} failed=${failed}`);
process.exit(failed ? 1 : 0);
