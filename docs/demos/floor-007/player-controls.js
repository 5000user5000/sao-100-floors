// player-controls.js — Pointer Lock 滑鼠視角＋平滑轉向＋步頻鎖距（第 9 檔）
// 既有 WASD／Shift／空白翻滾／Spring-Arm／手機搖桿都在 index.html，本模組只補缺口，不重做。
// 桌機散步時點畫面鎖定滑鼠環視，Esc 釋放；觸控裝置不啟用（搖桿＋拖曳照舊）。

export function createPointerLook(dom, { isActive, onLook, onLockChange } = {}) {
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  let locked = false;
  dom.addEventListener('click', () => {
    if (coarse || !isActive?.() || document.pointerLockElement === dom) return;
    try { dom.requestPointerLock?.(); } catch { /* 不支援就維持拖曳環視 */ }
  });
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === dom;
    onLockChange?.(locked);
  });
  addEventListener('mousemove', (e) => {
    if (!locked || !isActive?.()) return;
    onLook?.(e.movementX || 0, e.movementY || 0);
  });
  return { get locked() { return locked; }, release() { if (locked) document.exitPointerLock?.(); } };
}

// 角度平滑趨近（最短弧），rate 越大跟得越緊；回傳新角度。
export function smoothAngle(current, target, dt, rate = 12) {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * Math.min(1, dt * rate);
}

// 步頻鎖定真實位移：phase 隨實際移動距離推進，防滑步（2.4 rad/m 對齊導航規格）。
export function advanceStride(phase, distanceMeters) {
  return phase + Math.max(0, distanceMeters) * 2.4;
}
