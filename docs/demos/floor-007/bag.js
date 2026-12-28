// bag.js — Floor 007 背包記數量（鍛造前置，#961 第一步）。
// 規則接共用 S17 createInventory（count/add/remove）；存檔仍用 f007_bag_v1。
// 舊格式是 ID 陣列（只記有無），新格式是 { id: count }；載入時自動遷移，不丟資料。
import { createInventory } from '../../shared/life-skills/life-skills.js';

export const BAG_KEY = 'f007_bag_v1';

/** 舊陣列／新物件／壞資料 → { id: count }。未知 ID 保留，避免遷移丟資料。 */
export function migrateBagData(raw) {
  let parsed;
  try { parsed = typeof raw === 'string' ? JSON.parse(raw || 'null') : raw; } catch { return {}; }
  const out = {};
  if (Array.isArray(parsed)) {
    for (const id of parsed) if (typeof id === 'string' && id) out[id] = (out[id] || 0) + 1;
    return out;
  }
  if (parsed && typeof parsed === 'object') {
    for (const [id, n] of Object.entries(parsed)) {
      if (id && Number.isSafeInteger(n) && n > 0) out[id] = n;
    }
  }
  return out;
}

export function createPlayerBag({ storage, itemNames = {}, uniqueIds = [], onStatus = () => {}, onGrant = null } = {}) {
  const store = storage ?? (() => { try { return localStorage; } catch { return null; } })();
  let initial = {}, hadRaw = false;
  try { const raw = store?.getItem(BAG_KEY); hadRaw = raw != null; initial = migrateBagData(raw); } catch { initial = {}; }
  const inventory = createInventory(initial);
  const save = () => { try { store?.setItem(BAG_KEY, JSON.stringify(inventory.toJSON())); } catch {} };
  // 舊格式遷移後立即寫回新格式，之後存讀一致。
  if (hadRaw) save(); // 舊格式／壞資料都寫回新格式，之後存讀一致

  return {
    count: (id) => inventory.count(id),
    has: (id) => inventory.count(id) > 0,
    entries: () => Object.entries(inventory.toJSON()),
    /** 同物第二次取得 count+1；未知道具拒絕。回傳新數量，失敗回 0。 */
    grant(id, n = 1) {
      if (!itemNames[id]) return 0;
      // 唯一道具（通行證／任務帳本）已有就唔疊加，避免重複觸發變 ×2。
      if (uniqueIds.includes(id) && inventory.count(id) > 0) return 0; // 已持有，回 0 令 grantItem 回 false
      if (!inventory.add(id, n)) return 0;
      save();
      const total = inventory.count(id);
      if (onGrant) onGrant(itemNames[id], total); else onStatus(`🎒 獲得道具：${itemNames[id]} ×${total}`);
      return total;
    },
    /** 扣減（鍛造扣材料用）；不足整筆拒絕。 */
    consume(id, n = 1) {
      if (!inventory.remove(id, n)) return false;
      save();
      return true;
    },
    toJSON: () => inventory.toJSON(),
  };
}
