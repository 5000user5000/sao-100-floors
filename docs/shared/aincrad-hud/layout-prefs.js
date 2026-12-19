// 玩家自訂 HUD 版面的偏好（位置、大小、透明度），跨樓層共用，存在瀏覽器 localStorage。
// 跟樓層存檔分開：只存版面，不存進度。直向、橫向各存一份，因為兩種方向的預設位置完全不同。
// 這個檔案不碰 DOM，可以直接在 Node 測試（tests/layout-prefs.test.mjs）。

/** localStorage 的鍵名。改格式時把 v1 往上加，舊資料會被忽略、回到預設。 */
export const STORAGE_KEY = 'aincrad-hud.layout.v1';

/** 可以自訂的項目。party（隊友頭像）和 minimap（小地圖槽）整組一起移動。 */
export const CONTROLS = ['stick', 'attack', 'skill1', 'skill2', 'dodge', 'jump', 'wheel', 'menu', 'party', 'minimap'];

/** 顯示用名稱（中、英）。 */
export const CONTROL_NAMES = {
  stick:['搖桿', 'Stick'], attack:['攻擊', 'Attack'], skill1:['劍技', 'Skill'], skill2:['爆發', 'Burst'],
  dodge:['閃避', 'Dodge'], jump:['跳躍', 'Jump'], wheel:['輪盤', 'Wheel'], menu:['選單', 'Menu'],
  party:['隊友', 'Party'], minimap:['小地圖', 'Minimap'],
};

/** 大小與透明度的範圍。大小下限 0.6 是為了讓 48 px 以上的鍵縮小後仍好按。 */
export const LIMITS = { scale:[0.6, 1.6], opacity:[0.2, 1] };
const MAX_OFFSET = 4000;   // 位移上限（CSS px），只為擋掉壞資料；實際位置另外夾在畫面內

export const DEFAULT_OVERRIDE = Object.freeze({ dx:0, dy:0, scale:1, opacity:1 });
export const ORIENTATIONS = ['portrait', 'landscape'];
export const orientationOf = (w, h) => (h > w ? 'portrait' : 'landscape');

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

export function emptyPrefs() { return { v:1, portrait:{}, landscape:{} }; }

/** 把任意資料整理成合法的偏好：未知的項目丟掉，數值夾在範圍內，跟預設相同的項目不存。 */
export function sanitize(raw) {
  const out = emptyPrefs();
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return out;
  for (const o of ORIENTATIONS) {
    const src = raw[o];
    if (!src || typeof src !== 'object') continue;
    for (const id of CONTROLS) {
      const it = src[id];
      if (!it || typeof it !== 'object') continue;
      const clean = {
        dx:Math.round(clamp(num(it.dx, 0), -MAX_OFFSET, MAX_OFFSET)),
        dy:Math.round(clamp(num(it.dy, 0), -MAX_OFFSET, MAX_OFFSET)),
        scale:Math.round(clamp(num(it.scale, 1), ...LIMITS.scale) * 100) / 100,
        opacity:Math.round(clamp(num(it.opacity, 1), ...LIMITS.opacity) * 100) / 100,
      };
      if (!isDefault(clean)) out[o][id] = clean;
    }
  }
  return out;
}

export const isDefault = it => it.dx === 0 && it.dy === 0 && it.scale === 1 && it.opacity === 1;

/** 讀偏好；沒有 localStorage（私密模式被擋、Node）或資料壞掉時回傳預設，不丟例外。 */
export function loadPrefs(storage = globalThis.localStorage) {
  try { return sanitize(JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null')); }
  catch { return emptyPrefs(); }
}

/** 存偏好；全部是預設時刪掉鍵。回傳是否寫入成功（空間滿或被擋時回 false）。 */
export function savePrefs(prefs, storage = globalThis.localStorage) {
  try {
    const clean = sanitize(prefs);
    if (ORIENTATIONS.every(o => !Object.keys(clean[o]).length)) storage?.removeItem(STORAGE_KEY);
    else storage?.setItem(STORAGE_KEY, JSON.stringify(clean));
    return !!storage;
  } catch { return false; }
}

/** 取得某方向某項目的設定（沒設定就是預設值）。 */
export function getOverride(prefs, orient, id) {
  return { ...DEFAULT_OVERRIDE, ...(prefs?.[orient]?.[id] || {}) };
}

/** 改某方向某項目的設定，回傳新的偏好物件（不改原本的）。 */
export function setOverride(prefs, orient, id, patch) {
  if (!CONTROLS.includes(id) || !ORIENTATIONS.includes(orient)) return sanitize(prefs);
  const next = sanitize(prefs);
  next[orient] = { ...next[orient], [id]:{ ...getOverride(next, orient, id), ...patch } };
  return sanitize(next);
}

/** 恢復預設：給 id 只重設那一項；不給就重設整個方向。 */
export function resetPrefs(prefs, orient, id) {
  const next = sanitize(prefs);
  if (!ORIENTATIONS.includes(orient)) return next;
  if (id) { const { [id]:_, ...rest } = next[orient]; next[orient] = rest; }
  else next[orient] = {};
  return next;
}

/**
 * 預設中心點加上玩家位移，再夾在可用範圍內（safe-area 內縮 half）。
 * @param {[number, number]} base  預設中心點
 * @param {{dx:number, dy:number}} o
 * @param {number} half  項目半徑（已含縮放）
 * @param {{left:number, top:number, right:number, bottom:number}} box  可用範圍（畫面座標）
 */
export function placeWithin(base, o, half, box) {
  const x = base[0] + (o?.dx || 0), y = base[1] + (o?.dy || 0);
  const fit = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi));
  return [fit(x, box.left + half, box.right - half), fit(y, box.top + half, box.bottom - half)];
}
