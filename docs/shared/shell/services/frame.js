// 主程式唯一的畫面更新迴圈。樓層用 onFrame 登記，回傳解除函式交給 scope。
// 沒有任何訂閱時停掉 rAF，所以換層的空檔不會空轉。

// 交給樓層的 dt 上限（秒）：切回分頁、卡頓之後 dt 暴增會讓物體穿過地板
const MAX_DT = 0.05;

export function createFrameService({ log }) {
  const subs = new Set();
  let raf = 0;
  let last = null; // 上一個有限的時間戳；null 代表沒有上一幀
  let ticking = false; // 正在叫訂閱者；下一幀由這一輪結束時排，中途不另外排

  // 分頁切回來時重新起算：收到切回來的通知之後，第一幀的 dt 是 0。
  // 瀏覽器如果在通知之前就先送出幀，那些幀照常算，各不超過 MAX_DT。
  // 註冊時就把 document 存起來，事件來的時候不再去讀 globalThis
  try {
    const doc = globalThis.document;
    doc?.addEventListener?.('visibilitychange', () => { if (!doc.hidden) last = null; });
  } catch { /* 沒有可用的 document：不重新起算，dt 仍有上限 */ }

  const tick = (t) => {
    raf = 0;
    // 時間戳不是有限的數字：這一幀 dt 是 0，也不記成上一幀。倒退時 dt 是 0
    let dt = 0;
    if (Number.isFinite(t)) {
      if (last !== null) dt = Math.min(Math.max((t - last) / 1000, 0), MAX_DT);
      last = t;
    }
    ticking = true;
    for (const fn of [...subs]) {
      if (!subs.has(fn)) continue; // 這一幀裡剛被解除的不再叫
      try { fn(dt, t); } catch (err) { subs.delete(fn); log.error('[shell] 幀更新出錯，已移除這個訂閱', err); }
    }
    ticking = false;
    if (subs.size) raf = requestAnimationFrame(tick);
  };

  return {
    get size() { return subs.size; },
    onFrame(fn) {
      subs.add(fn);
      if (!raf && !ticking) { last = null; raf = requestAnimationFrame(tick); }
      return () => { subs.delete(fn); if (!subs.size && raf) { cancelAnimationFrame(raf); raf = 0; } };
    },
  };
}
