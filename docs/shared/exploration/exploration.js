// 探索紀錄（Issue #415）：玩家對各層各區域知道多少。不含畫面，不碰 DOM，Node 與瀏覽器都能用。
// 三種紀錄分開存：visited 親自到訪的區域、walked 走過的道路、charted 從地圖（如 NPC 購圖）得知的區域。
// 每筆都以「樓層 + 區域 ID」為鍵，不同樓層的同名區域互不影響。紀錄只增不減。
// 存法採分筆紀錄：每筆一個鍵（`<key>/<樓層>/<種類>/<ID>` = '1'），寫入只新增自己的鍵、從不改寫整份資料，
// 因此兩個分頁交錯寫入也不會互相覆蓋（沒有「讀取→合併→寫回」的空檔）。版本記在 `<key>` = {"version":1}。

export const STORAGE_KEY = 'aincrad-exploration.v1';
export const VERSION = 1;
const KINDS = ['visited', 'walked', 'charted'];
const ID = /^[a-z0-9][a-z0-9_.-]{0,63}$/;
const FLOOR = /^(0\d\d|100)$/;

function checkFloor(floor) {
  if (!Number.isInteger(floor) || floor < 1 || floor > 100) throw new RangeError(`樓層需為 1–100 的整數：${floor}`);
  return String(floor).padStart(3, '0');
}
function checkId(id) {
  if (typeof id !== 'string' || !ID.test(id)) throw new TypeError(`區域或道路 ID 只能用小寫英數、底線、點、連字號：${id}`);
  return id;
}
const emptyRecord = () => Object.fromEntries(KINDS.map(k => [k, new Set()]));

// 讀出所有屬於本模組的鍵 → {floors, found}；任何一筆結構不對就丟錯（整份判為 unusable）。
function load(storage, key) {
  const floors = {};
  const meta = storage.getItem(key);
  let found = false;
  if (meta !== null && meta !== undefined) {
    const data = JSON.parse(meta);
    if (typeof data !== 'object' || data === null || Array.isArray(data) || data.version !== VERSION || Object.keys(data).length !== 1) throw new Error('unknown version');
    found = true;
  }
  const prefix = key + '/';
  const names = [];
  for (let i = 0; i < storage.length; i++) {
    const name = storage.key(i);
    if (typeof name === 'string' && name.startsWith(prefix)) names.push(name);
  }
  for (const name of names) {
    const [floor, kind, id, ...rest] = name.slice(prefix.length).split('/');
    const n = Number(floor);
    if (rest.length || !FLOOR.test(floor ?? '') || n < 1 || n > 100 || !KINDS.includes(kind) || !ID.test(id ?? '')) throw new Error(`bad entry: ${name}`);
    if (storage.getItem(name) !== '1') throw new Error(`bad value: ${name}`);
    (floors[floor] ??= emptyRecord())[kind].add(id);
    found = true;
  }
  return { floors, found };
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
 * @param {{getItem(k:string):string|null, setItem(k:string,v:string):void, key(i:number):string|null, length:number}|null} [options.storage]
 *   預設 globalThis.localStorage；需能列舉鍵（length／key(i)）。null 只存在記憶體。
 * @param {string} [options.key] 儲存鍵前綴，預設 STORAGE_KEY。
 * @param {boolean} [options.readOnly] 為 true 時讀取但永不寫入（測試、預覽用）。
 */
export function createExploration(options = {}) {
  const { key = STORAGE_KEY, readOnly = false } = options;
  let floors = {}, status = 'empty', warning = '';
  let storage = null;
  if ('storage' in options && options.storage !== undefined) storage = options.storage;
  else {
    // 瀏覽器停用儲存空間時，讀 localStorage 本身就會丟 SecurityError：改為只存在記憶體。
    try { storage = globalThis.localStorage ?? null; } catch { warning = '瀏覽器停用儲存空間，本次進度不會保存'; }
  }
  if (storage) {
    try {
      const result = load(storage, key);
      floors = result.floors;
      if (result.found) status = 'ok';
    } catch {
      // 未知版本或結構損壞：保留原值不覆寫，本次只記在記憶體。
      floors = {};
      status = 'unusable';
      warning = '探索紀錄無法讀取，本次進度不會保存';
    }
  }
  const listeners = new Set();
  const has = (floor, kind, id) => Boolean(floors[checkFloor(floor)]?.[kind].has(id));

  // 已記在記憶體、但尚未存妥的鍵。寫入失敗或無法保存（只存在記憶體、唯讀、紀錄損壞）時都留在這裡，
  // 因此 unsaved 不會在沒存到時歸零；可寫時下次任何新增或 flush() 會再試。
  const pending = new Set();
  const writable = () => !readOnly && storage && status !== 'unusable';
  // 只新增自己的鍵，不讀也不改寫其他紀錄。每筆寫成功才從 pending 移除；中途失敗時其餘留待重試。
  function flush() {
    if (!pending.size) return true;
    if (!writable()) return false;
    try {
      if (storage.getItem(key) === null) storage.setItem(key, JSON.stringify({ version: VERSION }));
      for (const name of [...pending]) { storage.setItem(name, '1'); pending.delete(name); }
      status = 'ok';
      warning = '';
      return true;
    } catch {
      warning = '本次探索紀錄未保存';
      return false;
    }
  }
  function add(floor, kind, ids) {
    // 先驗證整批，全部合法才異動；任何一筆不合法時記憶體、存檔與通知都不變。
    const floorKey = checkFloor(floor);
    const list = [].concat(ids);
    for (const id of list) checkId(id);
    const record = floors[floorKey] ?? emptyRecord();
    const fresh = [...new Set(list)].filter(id => !record[kind].has(id));
    if (!fresh.length) { flush(); return false; }
    floors[floorKey] = record;
    for (const id of fresh) record[kind].add(id);
    for (const id of fresh) pending.add(`${key}/${floorKey}/${kind}/${id}`);
    flush();
    for (const fn of listeners) fn({ floor, kind, ids: fresh });
    return true;
  }

  return {
    get status() { return status; },
    get warning() { return warning; },
    /** 是否有可寫的儲存空間（false：只存在記憶體、唯讀或紀錄損壞，重開會遺失本次新增）。 */
    get persistent() { return Boolean(writable()); },
    /** 已在記憶體、尚未確認寫入的筆數。無法保存時新增的紀錄也算在內，不會歸零。 */
    get unsaved() { return pending.size; },
    /** 本次新增是否全部確認寫入。商店交付請以此（或 flush() 的回傳值）判斷。 */
    get saved() { return pending.size === 0; },
    /** 重試保存尚未存妥的紀錄。回傳是否已全部確認寫入；無法保存時有新增就回傳 false。 */
    flush,
    /** 進入某層時呼叫：把主城（轉移門所在區域）記為親自到訪。主城已記過則不變並回傳 false；
     *  已有其他紀錄但缺主城（例如舊紀錄）時會補記主城。不會清除或改動其他區域。 */
    enterFloor(floor, hub) { return add(floor, 'visited', hub); },
    /** 親自走進某區域。回傳是否為新紀錄。 */
    visit(floor, zone) { return add(floor, 'visited', zone); },
    /** 走過某條道路。 */
    walk(floor, route) { return add(floor, 'walked', route); },
    /** 看過地圖（例如向 NPC 購圖）：一次可揭露多個區域。整批驗證，失敗時不留局部變更。 */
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
