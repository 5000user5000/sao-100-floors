// 第 028 層存檔（純函式，不依賴 three／DOM，Node 測試直接 import：scripts/test_floor_028_storage.mjs）。
// AI-assisted（Claude），human_curator: @clktease。
//
// 背包（素材、逆鬃）與寄物箱放在「同一筆」localStorage（GOODS_KEY）：一次 setItem 要嘛整筆寫進去、要嘛都沒寫，
// 存取寄物箱時不會只寫成一邊（重新載入後少一份或多一份素材）。舊版分開的兩筆（f028-craft-v1、f028-stash-v1）
// 在讀不到新格式時讀進來；之後第一次成功寫入就換成新格式（舊鍵留著不刪，新格式存在時不再讀）。
// 所有寫入都回傳成功與否，由呼叫端決定要不要更新記憶體、畫面與提示。
import { CRAFT } from './scent-rules.js';

export const GOODS_KEY = 'f028-goods-v2';
export const LEGACY_CRAFT_KEY = CRAFT.storageKey;   // 'f028-craft-v1'
export const LEGACY_STASH_KEY = 'f028-stash-v1';
export const SAVE_KEY = 'f028-save-v1';             // 旅店：在哪醒來＋任務進度

const MATS = () => Object.fromEntries(Object.keys(CRAFT.materials).map((k) => [k, 0]));
// 導覽會快轉戰鬥並結算掉落，物品與任務只留在本頁記憶體。
const tourData = new URLSearchParams(globalThis.location?.search).get('record') === 'tour' ? new Map() : null;
const tourStore = tourData && {
  getItem: key => tourData.get(key) ?? null,
  setItem: (key, value) => tourData.set(key, value)
};
const store = (ls) => ls ?? tourStore ?? globalThis.localStorage;
const readJson = (ls, key) => { try { return JSON.parse(store(ls)?.getItem(key) || 'null'); } catch { return null; } };
const count = (v) => Math.max(0, v | 0);

function cleanCraft(raw) {
  const st = { inv: MATS(), crafted: false, equipped: false };
  if (raw && raw.inv) {
    for (const k in st.inv) st.inv[k] = count(raw.inv[k]);
    st.crafted = !!raw.crafted; st.equipped = st.crafted && !!raw.equipped;
  }
  return st;
}
function cleanStash(raw) {
  const st = MATS();
  if (raw) for (const k in st) st[k] = count(raw[k]);
  return st;
}

/** 讀背包＋寄物箱：新格式優先，沒有就讀舊版兩筆（既有玩家的素材與箱內物品都保留）。 */
export function loadGoods(ls) {
  const g = readJson(ls, GOODS_KEY);
  if (g && g.v === 2) return { craft: cleanCraft(g.craft), stash: cleanStash(g.stash), migrated: false };
  return { craft: cleanCraft(readJson(ls, LEGACY_CRAFT_KEY)), stash: cleanStash(readJson(ls, LEGACY_STASH_KEY)), migrated: true };
}

/** 背包與寄物箱一起寫成一筆。成功回傳 true；儲存空間不足、無痕模式等寫入例外回傳 false（不丟例外）。 */
export function saveGoods(craft, stash, ls) {
  try {
    const rec = { v: 2, craft: { inv: { ...craft.inv }, crafted: !!craft.crafted, equipped: !!craft.equipped }, stash: { ...stash } };
    store(ls).setItem(GOODS_KEY, JSON.stringify(rec));
    return true;
  } catch { return false; }
}

/**
 * 寄物箱存取（不改傳入的物件）：dir 'in'＝身上→箱子、'out'＝箱子→身上；n 為 'all' 或數量。
 * 回傳轉移後的副本 { inv, stash, n }；沒東西可移時回傳 null。
 */
export function planTransfer(inv, stash, dir, k, n) {
  const from = dir === 'in' ? inv : stash;
  const have = count(from[k]);
  const m = n === 'all' ? have : Math.min(count(n), have);
  if (!m) return null;
  const inv2 = { ...inv }, stash2 = { ...stash };
  if (dir === 'in') { inv2[k] = have - m; stash2[k] = count(stash[k]) + m; } else { stash2[k] = have - m; inv2[k] = count(inv[k]) + m; }
  return { inv: inv2, stash: stash2, n: m };
}

/**
 * 寄物箱存取並存檔：先算副本、整筆寫入，成功才把副本套回記憶體（craft.inv、stash 原地更新，其他程式拿著的參考照樣有效）。
 * 寫入失敗時記憶體保持操作前的數量，回傳 { ok: false } 讓畫面提示可以重試。
 */
export function commitTransfer(craft, stash, dir, k, n, ls) {
  const plan = planTransfer(craft.inv, stash, dir, k, n);
  if (!plan) return { ok: false, moved: 0, reason: 'empty' };
  if (!saveGoods({ ...craft, inv: plan.inv }, plan.stash, ls)) return { ok: false, moved: 0, reason: 'write' };
  Object.assign(craft.inv, plan.inv); Object.assign(stash, plan.stash);
  return { ok: true, moved: plan.n };
}

/** 旅店存檔（在哪醒來＋任務進度）。舊存檔讀不到 at === 'inn' 時回傳 null。 */
export function loadSave(ls) {
  const s = readJson(ls, SAVE_KEY);
  return s && s.at === 'inn' ? s : null;
}
export function writeSave(quest, ls, now = Date.now()) {
  try { store(ls).setItem(SAVE_KEY, JSON.stringify({ v: 1, at: 'inn', savedAt: now, quest })); return true; } catch { return false; }
}

/**
 * 在床上休息時的存檔：背包＋寄物箱、醒來位置＋任務進度兩筆都要寫成功才算「已記錄」。
 * 物品寫入失敗時保留舊任務，避免重載後已完成鍛造卻沒有武器。回傳 { ok, goods, save }。
 */
export function restSave({ craft, stash, quest }, ls, now) {
  const goods = saveGoods(craft, stash, ls);
  const save = goods && writeSave(quest, ls, now);
  return { ok: goods && save, goods, save };
}

export const REST_OK = '在狼燈亭睡了一覺：HP 全滿、氣味洗淨，進度已記錄（下次從旅店醒來）';
export const REST_FAIL = '已休息（HP 全滿、氣味洗淨），但進度未儲存：瀏覽器的儲存空間不足或被封鎖。請騰出空間後再睡一次。';
export const STASH_FAIL = '寄物箱沒有存進去（瀏覽器的儲存空間不足或被封鎖），素材維持原狀，可以再試一次。';
/** 休息後的提示：只有兩筆都寫成功才說「已記錄」。回傳 [文字, toast 樣式]。 */
export const restMessage = (r) => (r.ok ? [REST_OK, ''] : [REST_FAIL, 'warn']);
