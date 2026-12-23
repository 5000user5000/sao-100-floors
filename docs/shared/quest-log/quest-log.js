// 任務日誌（Issue #414）：作者手寫任務的步驟進度、完成與一次性獎勵。不含畫面，不碰 DOM。
// 只記錄遊戲判定的結果：對話、演出、判定何時算完成都留在各層。與 #405 的生成任務分開。
// 每個任務以「樓層 + 任務 ID」為鍵，不同樓層的同名任務互不影響。進度只增不減，寫入時與最新存檔合併。

export const STORAGE_KEY = 'aincrad-quest-log.v1';
export const VERSION = 1;
const ID = /^[a-z0-9][a-z0-9_.-]{0,63}$/;
const FLAG = /^flag_f\d{3}_[a-z0-9_]+$/;

const pad = floor => {
  if (!Number.isInteger(floor) || floor < 1 || floor > 100) throw new RangeError(`樓層需為 1–100 的整數：${floor}`);
  return String(floor).padStart(3, '0');
};
const keyOf = (floor, id) => `f${pad(floor)}:${id}`;

/**
 * 檢查並整理任務定義。每個任務：
 *   {floor, id, title, steps:[{id, text, floor?, needs?:[flag]}], requires?:[flag], reward?:{id, ...}}
 * step.floor 是該步驟要去的樓層（預設同任務樓層）；needs／requires 是要讀的世界旗標（flag_fNNN_*）。
 */
export function defineQuests(list) {
  const out = new Map();
  for (const q of list) {
    pad(q.floor);
    if (!ID.test(q.id ?? '')) throw new TypeError(`任務 ID 格式錯誤：${q.id}`);
    if (!Array.isArray(q.steps) || !q.steps.length) throw new TypeError(`任務 ${q.id} 至少要有一個步驟`);
    const seen = new Set();
    for (const s of q.steps) {
      if (!ID.test(s.id ?? '') || seen.has(s.id)) throw new TypeError(`任務 ${q.id} 的步驟 ID 錯誤或重複：${s.id}`);
      seen.add(s.id);
      if (s.floor !== undefined) pad(s.floor);
      for (const f of s.needs ?? []) if (!FLAG.test(f)) throw new TypeError(`旗標需為 flag_fNNN_*：${f}`);
    }
    for (const f of q.requires ?? []) if (!FLAG.test(f)) throw new TypeError(`旗標需為 flag_fNNN_*：${f}`);
    const key = keyOf(q.floor, q.id);
    if (out.has(key)) throw new TypeError(`任務重複：${key}`);
    out.set(key, Object.freeze({ ...q, steps: q.steps.map(s => Object.freeze({ floor: q.floor, ...s })) }));
  }
  return out;
}

function parse(raw) {
  const data = JSON.parse(raw);
  if (data?.version !== VERSION || typeof data.quests !== 'object' || data.quests === null || Array.isArray(data.quests)) throw new Error('unknown version');
  for (const [key, r] of Object.entries(data.quests)) {
    if (!/^f\d{3}:[a-z0-9][a-z0-9_.-]{0,63}$/.test(key) || !Number.isInteger(r?.done) || r.done < 0 || typeof r.claimed !== 'boolean') throw new Error('bad record');
  }
  return data.quests;
}

// 同一頁內的互斥：沒有 Web Locks 時使用（例如 Node 測試）。以存檔鍵分組。
const chains = new Map();
function localLock(name, fn) {
  const prev = chains.get(name) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  const tail = run.catch(() => {});
  chains.set(name, tail);
  tail.then(() => { if (chains.get(name) === tail) chains.delete(name); });
  return run;
}
const defaultLock = (name, fn) => globalThis.navigator?.locks?.request
  ? globalThis.navigator.locks.request(name, () => fn())
  : localLock(name, fn);

/**
 * @param {object} options
 * @param {Map} options.quests defineQuests() 的結果
 * @param {(flag:string) => boolean|string|number|undefined} [options.flags] 讀世界旗標；讀不到回傳 undefined
 * @param {{getItem, setItem}|null} [options.storage] 省略時嘗試 localStorage；取用失敗視為無存檔（memoryOnly 時不取用）
 * @param {boolean} [options.memoryOnly] 明確的記憶體測試模式：不讀寫存檔，領獎只在本實例內防重複
 * @param {string} [options.key]
 * @param {boolean} [options.readOnly]
 * @param {(name:string, fn:() => any) => Promise<any>} [options.lock] 跨分頁互斥；預設 navigator.locks，沒有時用同頁互斥
 */
export function createQuestLog({ quests, flags = () => undefined, storage, memoryOnly = false, key = STORAGE_KEY, readOnly = false, lock = defaultLock }) {
  let records = {}, status = 'empty', warning = '';
  const persistent = !memoryOnly;
  const read = () => { const raw = storage.getItem(key); return raw == null ? null : parse(raw); };
  // 先判斷 memoryOnly：記憶體模式不碰瀏覽器儲存；預設 localStorage 在 try 內取得（可能拋 SecurityError）。
  if (!memoryOnly && storage === undefined) {
    try { storage = globalThis.localStorage ?? null; } catch { storage = null; }
  }
  if (memoryOnly) { status = 'memory'; storage = null; }
  else if (!storage) { status = 'unusable'; warning = '沒有可用的存檔，本次進度不會保存，也不會發獎'; }
  else {
    try { const found = read(); if (found) { records = found; status = 'ok'; } }
    catch { status = 'unusable'; warning = '任務紀錄無法讀取，已保留原檔；本次進度不會保存，也不會發獎'; }
  }

  const quest = (floor, id) => {
    const q = quests.get(keyOf(floor, id));
    if (!q) throw new RangeError(`沒有這個任務：${keyOf(floor, id)}`);
    return q;
  };
  // 合併：接取、步驟數、領獎都只會前進。
  const merge = (a, b) => ({ done: Math.max(a?.done ?? 0, b?.done ?? 0), claimed: Boolean(a?.claimed || b?.claimed) });
  const absorb = latest => { for (const [k, r] of Object.entries(latest)) records[k] = merge(records[k], r); };
  // 所有寫入都在同一個互斥區段內：讀最新 → 合併（只前進）→ 寫回。
  function save() {
    if (readOnly || !persistent || status === 'unusable') return Promise.resolve(true);
    return lock(`${key}:write`, () => {
      try {
        absorb(read() ?? {});
        storage.setItem(key, JSON.stringify({ version: VERSION, quests: records }));
        status = 'ok';
        return true;
      } catch { warning = '本次任務紀錄未保存'; return false; }
    });
  }
  const missing = flagsList => flagsList.filter(f => flags(f) === undefined);
  const truthy = flagsList => flagsList.every(f => Boolean(flags(f)));

  const api = {
    get status() { return status; },
    get warning() { return warning; },
    /** 'unknown' 未接 | 'active' 進行中 | 'ready' 步驟完成、未領獎 | 'done' 已領獎 */
    state(floor, id) {
      const q = quest(floor, id), r = records[keyOf(floor, id)];
      if (!r) return 'unknown';
      if (r.claimed) return 'done';
      return r.done >= q.steps.length ? 'ready' : 'active';
    },
    /** 接任務（非同步）。前置旗標未成立或讀不到時拒絕，回傳 {ok, missing}。 */
    async accept(floor, id) {
      const q = quest(floor, id), k = keyOf(floor, id), lost = missing(q.requires ?? []);
      if (records[k]) return { ok: true, missing: [] };
      if (lost.length || !truthy(q.requires ?? [])) return { ok: false, missing: lost };
      records[k] = { done: 0, claimed: false };
      await save();
      return { ok: true, missing: [] };
    },
    /** 下一步（不能跳步）。完成或未接時為 null。 */
    next(floor, id) {
      const q = quest(floor, id), r = records[keyOf(floor, id)];
      return r && r.done < q.steps.length ? q.steps[r.done] : null;
    },
    /**
     * 樓層判定某步驟完成時呼叫。只接受「下一步」，且所需旗標都成立；
     * 回傳 Promise<{ok, missing}>，missing 是讀不到的旗標（例如尚未支援的跨層旗標）。
     */
    async advance(floor, id, step) {
      const k = keyOf(floor, id), now = api.next(floor, id);
      if (!now || now.id !== step) return { ok: false, missing: [] };
      const lost = missing(now.needs ?? []);
      if (lost.length || !truthy(now.needs ?? [])) return { ok: false, missing: lost };
      records[k] = { ...records[k], done: records[k].done + 1 };
      await save();
      return { ok: true, missing: [] };
    },
    /**
     * 領獎（非同步）：在互斥區段內讀最新存檔、確認未領、寫入「已領」，只有成功翻轉的呼叫拿到獎勵。
     * 存檔不可用（毀損、未知版本、寫入失敗、沒有 storage）或 readOnly 時保留原值、設 warning、回傳 null。
     * 回傳 Promise<獎勵物件|null>。
     */
    async claim(floor, id) {
      const q = quest(floor, id), k = keyOf(floor, id);
      if (readOnly) { warning ||= '唯讀模式，不發獎'; return null; }
      if (!persistent) {
        if (api.state(floor, id) !== 'ready') return null;
        records[k] = { ...records[k], claimed: true };
        return q.reward ?? {};
      }
      if (status === 'unusable') { warning ||= '任務紀錄無法保存，不發獎'; return null; }
      return lock(`${key}:write`, () => {
        let latest;
        try { latest = read() ?? {}; }
        catch { status = 'unusable'; warning = '任務紀錄無法讀取，已保留原檔，不發獎'; return null; }
        absorb(latest);
        const r = records[k];
        if (!r || r.claimed || r.done < q.steps.length) return null;
        const next = { ...records, [k]: { ...r, claimed: true } };
        try { storage.setItem(key, JSON.stringify({ version: VERSION, quests: next })); }
        catch { warning = '本次任務紀錄未保存，不發獎'; return null; }
        records = next;
        status = 'ok';
        return q.reward ?? {};
      });
    },
    /** 這個任務還沒走完的步驟裡，讀不到的旗標（待確認欄位）。 */
    unknownFlags(floor, id) {
      const q = quest(floor, id), r = records[keyOf(floor, id)];
      const rest = [...(r ? [] : q.requires ?? []), ...q.steps.slice(r?.done ?? 0).flatMap(s => s.needs ?? [])];
      return [...new Set(missing(rest))];
    },
    /** 日誌畫面用：已接任務的狀態與下一步，跨層任務也列出（step.floor 指出要去哪一層）。 */
    entries() {
      return Object.keys(records).filter(k => quests.has(k)).sort().map(k => {
        const q = quests.get(k);
        return { floor: q.floor, id: q.id, title: q.title, state: api.state(q.floor, q.id), next: api.next(q.floor, q.id), steps: q.steps.length, done: records[k].done };
      });
    },
    exportJSON() { return JSON.stringify({ version: VERSION, quests: records }); },
  };
  return api;
}
