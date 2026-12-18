// 探索紀錄（Issue #415）：玩家對各層各區域知道多少。不含畫面，不碰 DOM，Node 與瀏覽器都能用。
// 三種紀錄分開存：visited 親自到訪的區域、walked 走過的道路、charted 從地圖（如 NPC 購圖）得知的區域。
// 每筆都以「樓層 + 區域 ID」為鍵，不同樓層的同名區域互不影響。紀錄只增不減，寫入時與最新存檔取聯集。

export const STORAGE_KEY = 'aincrad-exploration.v1';
export const VERSION = 1;
const KINDS = ['visited', 'walked', 'charted'];
const ID = /^[a-z0-9][a-z0-9_.-]{0,63}$/;

function checkFloor(floor) {
  if (!Number.isInteger(floor) || floor < 1 || floor > 100) throw new RangeError(`樓層需為 1–100 的整數：${floor}`);
  return String(floor).padStart(3, '0');
}
function checkId(id) {
  if (typeof id !== 'string' || !ID.test(id)) throw new TypeError(`區域或道路 ID 只能用小寫英數、底線、點、連字號：${id}`);
  return id;
}

// 存檔內容 → {floors:{'024':{visited:Set,walked:Set,charted:Set}}}；格式不對時丟出錯誤。
function parse(raw) {
  const data = JSON.parse(raw);
  if (data?.version !== VERSION || typeof data.floors !== 'object' || data.floors === null) throw new Error('unknown version');
  const floors = {};
  for (const [floor, record] of Object.entries(data.floors)) {
    if (!/^\d{3}$/.test(floor)) throw new Error('bad floor');
    floors[floor] = {};
    for (const kind of KINDS) {
      const list = record?.[kind] ?? [];
      if (!Array.isArray(list) || !list.every(id => typeof id === 'string' && ID.test(id))) throw new Error('bad ids');
      floors[floor][kind] = new Set(list);
    }
  }
  return floors;
}
function serialize(floors) {
  const out = {};
  for (const floor of Object.keys(floors).sort()) {
    out[floor] = Object.fromEntries(KINDS.map(kind => [kind, [...floors[floor][kind]].sort()]));
  }
  return JSON.stringify({ version: VERSION, floors: out });
}

/**
 * @param {object} [options]
 * @param {{getItem(k:string):string|null, setItem(k:string,v:string):void}|null} [options.storage] 預設 globalThis.localStorage；null 只存在記憶體。
 * @param {string} [options.key] 儲存鍵，預設 STORAGE_KEY。
 * @param {boolean} [options.readOnly] 為 true 時讀取但永不寫入（測試、預覽用）。
 */
export function createExploration({ storage = globalThis.localStorage ?? null, key = STORAGE_KEY, readOnly = false } = {}) {
  let floors = {}, status = 'empty', warning = '';
  const read = () => {
    const raw = storage ? storage.getItem(key) : null;
    return raw === null || raw === undefined ? null : parse(raw);
  };
  try {
    const found = read();
    if (found) { floors = found; status = 'ok'; }
  } catch {
    // 未知版本或毀損：保留原值不覆寫，本次只記在記憶體。
    status = 'unusable';
    warning = '探索紀錄無法讀取，本次進度不會保存';
  }
  const listeners = new Set();
  const floorOf = floor => (floors[checkFloor(floor)] ??= Object.fromEntries(KINDS.map(k => [k, new Set()])));
  const has = (floor, kind, id) => Boolean(floors[checkFloor(floor)]?.[kind].has(id));

  function save() {
    if (readOnly || !storage || status === 'unusable') return false;
    try {
      // 先讀最新（其他分頁可能剛寫過），取聯集後再寫，紀錄不會被舊快照蓋掉。
      const latest = read() ?? {};
      for (const [floor, record] of Object.entries(latest)) {
        const mine = floors[floor] ??= Object.fromEntries(KINDS.map(k => [k, new Set()]));
        for (const kind of KINDS) for (const id of record[kind]) mine[kind].add(id);
      }
      storage.setItem(key, serialize(floors));
      status = 'ok';
      return true;
    } catch {
      warning = '本次探索紀錄未保存';
      return false;
    }
  }
  function add(floor, kind, ids) {
    const record = floorOf(floor), fresh = [];
    for (const id of [].concat(ids)) {
      checkId(id);
      if (!record[kind].has(id)) { record[kind].add(id); fresh.push(id); }
    }
    if (fresh.length) {
      save();
      for (const fn of listeners) fn({ floor, kind, ids: fresh });
    }
    return fresh.length > 0;
  }

  return {
    get status() { return status; },
    get warning() { return warning; },
    /** 首次進入某層：只點亮主城（轉移門所在區域）。已有紀錄時不變。 */
    enterFloor(floor, hub) { return add(floor, 'visited', hub); },
    /** 親自走進某區域。回傳是否為新紀錄。 */
    visit(floor, zone) { return add(floor, 'visited', zone); },
    /** 走過某條道路。 */
    walk(floor, route) { return add(floor, 'walked', route); },
    /** 看過地圖（例如向 NPC 購圖）：一次可揭露多個區域。 */
    chart(floor, zones) { return add(floor, 'charted', zones); },
    /** 'visited' | 'charted' | 'hidden'。親自到訪優先於看過地圖。 */
    level(floor, zone) {
      checkId(zone);
      return has(floor, 'visited', zone) ? 'visited' : has(floor, 'charted', zone) ? 'charted' : 'hidden';
    },
    walked(floor, route) { checkId(route); return has(floor, 'walked', route); },
    /** 快捷傳送等功能只認親自到訪。 */
    canTravel(floor, zone) { checkId(zone); return has(floor, 'visited', zone); },
    /** 某層的紀錄副本，給 2D 大地圖與小地圖自行繪製。 */
    known(floor) {
      const record = floors[checkFloor(floor)];
      return Object.fromEntries(KINDS.map(kind => [kind, record ? [...record[kind]].sort() : []]));
    },
    /** 記錄有新增時通知：fn({floor, kind, ids})。回傳取消函式。 */
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** 匯出整份紀錄（JSON 字串），可放進 .sao.json 匯出檔。 */
    exportJSON() { return serialize(floors); },
  };
}
