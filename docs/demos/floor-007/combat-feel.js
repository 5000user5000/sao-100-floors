// combat-feel.js — PR3 戰鬥手感純函式（本地準備，等 #324 合併後獨立 PR）
// yaw 慣例同 index：forward = [-sin(yaw), -cos(yaw)]。
// provisional 數值：扇形半角 55°、自動面向距離 11m、出招降速 0.3、龍身推擠半徑 2.6m，待實機調。

export const COMBAT_FEEL = Object.freeze({
  sectorHalfAngleDeg: 55, // provisional
  attackRangeM: 5.2,
  autoFaceRangeM: 11, // provisional
  attackMoveFactor: 0.3, // provisional：出招中移動降到 30%
  dragonPushRadiusM: 2.6, // provisional
  dodgeDistanceM: 3.4,
});

// 扇形部位判定：範圍＋扇形內，依 priorityOrder 選部位（同部位取最近）。
// 回 whiffReason 供 UI 明示揮空原因：out-of-range / out-of-sector。
export function resolveSpatialHit({ player, yaw, parts, range = COMBAT_FEEL.attackRangeM,
  halfAngleDeg = COMBAT_FEEL.sectorHalfAngleDeg, priorityOrder = ['forelegs', 'head', 'body'] }) {
  const fwd = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const cosLimit = Math.cos(halfAngleDeg * Math.PI / 180);
  const cands = [];
  for (const [part, pos] of Object.entries(parts)) {
    for (const p of (Array.isArray(pos) ? pos : [pos])) {
      const dx = p.x - player.x, dz = p.z - player.z;
      const d = Math.hypot(dx, dz);
      const cos = d > 0 ? (dx * fwd.x + dz * fwd.z) / d : 1;
      cands.push({ part, pos: p, d, cos, inRange: d <= range, inSector: cos >= cosLimit });
    }
  }
  const hits = cands.filter(c => c.inRange && c.inSector);
  let hit = null;
  for (const part of priorityOrder) {
    const ofPart = hits.filter(c => c.part === part).sort((a, b) => a.d - b.d);
    if (ofPart.length) { hit = ofPart[0]; break; }
  }
  if (!hit && hits.length) hit = hits.sort((a, b) => a.d - b.d)[0];
  const nearest = [...cands].sort((a, b) => a.d - b.d)[0] || null;
  return { hit, nearest, whiffReason: hit ? null : (!nearest || !nearest.inRange ? 'out-of-range' : 'out-of-sector') };
}

// 出招前自動面向龍：11m 內（provisional）轉向目標，超出維持原 yaw 面向鏡頭前方。
export function autoFaceYaw(player, target, currentYaw, maxDist = COMBAT_FEEL.autoFaceRangeM) {
  const dx = target.x - player.x, dz = target.z - player.z;
  if (Math.hypot(dx, dz) > maxDist) return currentYaw;
  return Math.atan2(-dx, -dz);
}

// 閃避方向：有方向輸入依輸入（fwd/side 為 -1..1，相對 yaw），無輸入向後撤步，不衝向龍。
export function dodgeVector(yaw, { fwd = 0, side = 0 } = {}, distance = COMBAT_FEEL.dodgeDistanceM) {
  let f = fwd, s = side;
  if (Math.abs(f) < 0.01 && Math.abs(s) < 0.01) f = -1; // 後撤
  const len = Math.hypot(f, s) || 1; f /= len; s /= len;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  return { dx: (-sin * f + cos * s) * distance, dz: (-cos * f - sin * s) * distance, backstep: fwd === 0 && side === 0 };
}

// 出招降速：attackUntil 前移動倍率 0.3（provisional），其餘 1。
export function attackMoveFactor(now, attackUntil) {
  return now < attackUntil ? COMBAT_FEEL.attackMoveFactor : 1;
}

const FLYING_FSM = new Set(['ENTER', 'AIRBORNE', 'DIVE']);
// 龍身推擠：玩家進推擠半徑被推出；飛行/俯衝/登場不推（影子判落點玩法）。
export function dragonPush(player, bossPos, fsm, radius = COMBAT_FEEL.dragonPushRadiusM) {
  if (FLYING_FSM.has(fsm)) return null;
  const dx = player.x - bossPos.x, dz = player.z - bossPos.z;
  const d = Math.hypot(dx, dz);
  if (d >= radius) return null;
  if (d < 1e-6) return { x: bossPos.x + radius, z: bossPos.z };
  return { x: bossPos.x + dx / d * radius, z: bossPos.z + dz / d * radius };
}

// 失焦/失鎖清輸入：清按鍵集合與搖桿，防卡鍵。
export function clearInput(keys, joy) {
  keys?.clear?.();
  if (joy) { joy.x = 0; joy.y = 0; joy.id = null; }
}

// 右手掛點：優先採用已校準的 KiritoRightPalmSocket / rightHandBone，其次匹配 HandR / Hand.R 骨骼名，最後降級 backSocket/group。
export const WEAPON_GRIP = Object.freeze({ rotation: [0, 0, 0], gripOffset: -0.145, legacyRotation: [0.5, 0, 0.7], provisional: false });
const RIGHT_HAND_RE = /right.*hand|hand.*right|righthand|hand\.?r$|r_?hand/i;
export function findRightHandSocket(player) {
  if (!player) return null;
  if (player.rightHandSocket) return { socket: player.rightHandSocket, via: 'rightHandSocket' };
  if (player.rightHandBone) return { socket: player.rightHandBone, via: 'rightHandBone' };
  let found = null;
  player.group?.traverse?.((o) => { if (!found && o.name && RIGHT_HAND_RE.test(o.name)) found = o; });
  if (found) return { socket: found, via: 'bone-name' };
  if (player.backSocket) return { socket: player.backSocket, via: 'backSocket-fallback' };
  if (player.group) return { socket: player.group, via: 'group-fallback' };
  return null;
}
export function attachWeaponToRightHand(player, weaponGroup, warn = console.warn) {
  const found = findRightHandSocket(player);
  if (!found || !weaponGroup) { warn('[floor-007] 右手掛點或武器缺席，武器未掛載'); return { status: 'fallback', via: null }; }
  if (found.socket?.name === 'KiritoRightPalmSocket' || found.socket?.userData?.calibratedPalm) {
    weaponGroup.rotation.set(0, Math.PI * 0.5, 0); // straight-sword X-wide crossguard aligned with calibrated Kirito palm!
    weaponGroup.position.set(0, WEAPON_GRIP.gripOffset, 0);
  } else {
    weaponGroup.rotation.set(...WEAPON_GRIP.legacyRotation);
  }
  found.socket.add(weaponGroup);
  if (found.via.endsWith('fallback')) warn(`[floor-007] 右手骨未找到，武器改掛 ${found.via}`);
  return { status: 'attached', via: found.via };
}

// ---- PR4 戰鬥手感三件（借 001 輸入緩衝/彈反火花、040 規則分級、056 分級頓幀方法，不搬碼）----
// provisional：緩衝窗 150ms、完美彈反窗 0.12s、普通窗 0.28s，待實機調。
export const COMBAT_FEEL_V2 = Object.freeze({
  inputBufferMs: 150, // provisional
  parryPerfectSec: 0.12, // provisional
  parryNormalSec: 0.28,
});

// 輸入緩衝：硬直/冷卻尾段先排隊，窗口到自動執行；同動作只留最新，失焦清空。
export function createInputBuffer({ windowMs = COMBAT_FEEL_V2.inputBufferMs, now = () => performance.now() } = {}) {
  const q = new Map(); // action -> queuedAt
  return {
    queue(action) { q.set(action, now()); },
    // ready=true 時取出未過期動作（依排隊順序），過期自動丟棄
    consume(action, ready) {
      if (!q.has(action)) return false;
      const age = now() - q.get(action);
      if (age > windowMs) { q.delete(action); return false; }
      if (!ready) return false;
      q.delete(action); return true;
    },
    peek(action) { return q.has(action) && now() - q.get(action) <= windowMs; },
    clear() { q.clear(); },
    get size() { return q.size; },
  };
}

// 彈反分級：offsetSec 為按下時刻距判定點秒數（負=過早，正=過晚）
export function parryGrade(offsetSec) {
  const a = Math.abs(offsetSec);
  if (a <= COMBAT_FEEL_V2.parryPerfectSec) return { grade: 'perfect', staggerBonus: 1.5, hitstopMs: 90 }; // provisional 倍率
  if (a <= COMBAT_FEEL_V2.parryNormalSec) return { grade: 'normal', staggerBonus: 1, hitstopMs: 55 };
  return { grade: offsetSec < 0 ? 'early' : 'late', staggerBonus: 0, hitstopMs: 0 };
}

// 命中回饋分級：頓幀/震屏/火花數，eco 減量；數值 provisional 待實機
const HIT_TABLE = Object.freeze({
  light:      { hitstopMs: 55,  shake: 0.18, sparks: 8,  color: 0xfff2cc },
  heavy:      { hitstopMs: 90,  shake: 0.35, sparks: 16, color: 0xffd27a },
  weakpoint:  { hitstopMs: 140, shake: 0.6,  sparks: 28, color: 0xff9a3c },
  kill:       { hitstopMs: 160, shake: 0.7,  sparks: 40, color: 0xffffff },
  parryPerfect:{ hitstopMs: 90, shake: 0.3,  sparks: 20, color: 0xbfe3ff },
  parryNormal:{ hitstopMs: 55,  shake: 0.18, sparks: 10, color: 0xd8ecff },
  whiff:      { hitstopMs: 0,   shake: 0,    sparks: 3,  color: 0xcccccc },
});
export function hitFeedback(kind, { eco = false, reducedMotion = false } = {}) {
  const base = HIT_TABLE[kind] || HIT_TABLE.light;
  return {
    hitstopMs: reducedMotion ? Math.min(base.hitstopMs, 30) : base.hitstopMs,
    shake: reducedMotion ? 0 : base.shake,
    sparks: eco ? Math.ceil(base.sparks / 3) : base.sparks,
    color: base.color,
  };
}
