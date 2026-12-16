// soft-lock.js — 揮劍軟鎖定（本地等效實作，借近距自動面向概念）
// yaw 慣例同 index/combat-feel：forward = [-sin(yaw), -cos(yaw)]，
// 故面向目標 yaw = atan2(-dx, -dz)，與 autoFaceYaw 一致。
export const SOFT_LOCK_RANGE_M = 7.2; // provisional

// 目標半徑扣進距離：龍身長，中心遠但邊緣近也該鎖得到
export function pickLockTarget(origin, targets, range = SOFT_LOCK_RANGE_M) {
  let best = null;
  let bestEdge = range;
  for (const t of targets || []) {
    const edge = Math.hypot(t.x - origin.x, t.z - origin.z) - (t.r || 0);
    if (edge < bestEdge) { bestEdge = edge; best = t; }
  }
  return best;
}

const NO_LOCK_FSM = new Set(['ENTER', 'AIRBORNE', 'DIVE']);
// parts() 回傳複用向量，立刻複製座標，不留引用
export function bossLockTargets(boss) {
  const s = boss?.state;
  if (!s || !s.active || s.dead || NO_LOCK_FSM.has(s.fsm)) return [];
  const p = boss.parts();
  const snap = (v, part, r) => ({ x: v.x, z: v.z, part, r });
  if (s.fsm === 'HEAD_DOWN') return [snap(p.head, 'head', 1.2)]; // 低頭鎖頭吃弱點倍率
  return [
    ...(p.forelegs || []).map((v) => snap(v, 'forelegs', 0.8)),
    snap(p.body, 'body', 3.2),
  ];
}

export function lockYaw(origin, target) {
  return Math.atan2(-(target.x - origin.x), -(target.z - origin.z));
}

// 揮劍接點：回新 yaw 與鎖定部位；無目標維持原 yaw、部位預設 body
export function resolveSwingLock(player, boss, currentYaw) {
  const target = pickLockTarget(player, bossLockTargets(boss));
  if (!target) return { yaw: currentYaw, part: 'body', target: null };
  return { yaw: lockYaw(player, target), part: target.part, target };
}
