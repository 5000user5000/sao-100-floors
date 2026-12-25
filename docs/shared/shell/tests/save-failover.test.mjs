// 儲存出問題之後，同一個分頁裡每一層要讀到同一份進度；讀不到儲存介面時不能讓主程式停住；
// 別的分頁寫入一次只通知一次。用會故意失敗的假後端，不開瀏覽器。
// 執行：node --test docs/shared/shell/tests/save-failover.test.mjs

import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createSaveService } from '../services/save.js';
import { memoryAdapter } from '../../aincrad-save/save.js';

const t = (name, fn) => test(name, { timeout: 5000 }, fn);

const opened = [];
after(() => { for (const s of opened) s.close?.(); });

// 會故意失敗的後端，包在真的 memoryAdapter 外面。
//   failRead、failWrite：第幾次呼叫失敗（從 1 算起，只有那一次失敗；寫入不含 export 旁鍵以外的區分，一律算次數）
//   always：每一次都失敗（模擬資料庫打不開）
//   commitFail：寫入失敗時，回呼已經跑過了（模擬交易提交失敗），但內容沒有寫進去
function flakyAdapter({ failRead = [], failWrite = [], always = false, commitFail = false } = {}) {
  const base = memoryAdapter();
  const a = {
    map: base.map, calls: 0, reads: 0, writes: 0, callbackRuns: 0,
    async read(key) {
      a.calls += 1; a.reads += 1;
      if (always || failRead.includes(a.reads)) throw new Error('讀不到');
      return base.read(key);
    },
    async update(fn, key) {
      a.calls += 1; a.writes += 1;
      if (always) throw new Error('打不開');
      if (failWrite.includes(a.writes)) {
        if (commitFail) await base.update((raw) => { a.callbackRuns += 1; fn(raw); return {}; }, key);
        throw new Error('寫不進');
      }
      return base.update((raw) => { a.callbackRuns += 1; return fn(raw); }, key);
    },
  };
  return a;
}

function makeService(options = {}) {
  const warns = [];
  const save = createSaveService({ channel: null, handle: () => 'Tester', log: { warn: (...a) => warns.push(a) }, ...options });
  opened.push(save);
  const events = [];
  save.onChange((e) => events.push(e));
  return { save, warns, events };
}

// 匯出的內容：攔下 exportFile 建立的 Blob，讀出文字
async function exportedText(save, floor) {
  const blobs = [];
  const saved = { document: globalThis.document, create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  globalThis.document = { createElement: () => ({ click() {}, remove() {} }), body: { appendChild() {} } };
  URL.createObjectURL = (blob) => { blobs.push(blob); return 'blob:test'; };
  URL.revokeObjectURL = () => {};
  try {
    const r = await save.exportBackup(floor);
    assert.equal(r.ok, true, JSON.stringify(r));
    return await blobs.at(-1).text();
  } finally {
    if (saved.document === undefined) delete globalThis.document; else globalThis.document = saved.document;
    URL.createObjectURL = saved.create;
    URL.revokeObjectURL = saved.revoke;
  }
}

// 第 80 層 → 第 7 層 → 回第 80 層，每次換層提交、讀背包。第 80 層加測試物品（珂爾加 100）
// persistent：三次換層提交各自該回的 persistent，每一次都完整比對 { ok: true, persistent: 預期值 }。一定要給
async function trip(save, { flag = true, persistent } = {}) {
  assert.ok(Array.isArray(persistent) && persistent.length === 3, 'trip 要給三次提交各自預期的 persistent');
  const cols = [];
  const committed = async (floor, i) => assert.deepEqual(await save.commitTravel(floor, 'town', 'gate'), { ok: true, persistent: persistent[i] }, `第 ${i + 1} 次換層提交`);
  await committed(80, 0);
  assert.equal((await save.grantTestItems(80)).ok, true);
  if (flag) assert.equal((await save.forMount({ floor: 80, scene: 'town' }).api.request('flag.set', { name: 'seen', value: true })).ok, true);
  cols.push((await save.inventory(80)).col);
  await committed(7, 1);
  cols.push((await save.inventory(7)).col);
  await committed(80, 2);
  cols.push((await save.inventory(80)).col);
  return cols;
}

// 每一層讀到的東西都一樣：背包、角色、匯出的內容、備份狀態的 persistent
async function assertSameEverywhere(save) {
  const views = [];
  for (const floor of [80, 7, 80]) {
    views.push({
      inventory: await save.inventory(floor),
      character: (await save.character(floor)).doc?.player,
      exported: await exportedText(save, floor),
      persistent: (await save.backupStatus(floor)).persistent,
    });
  }
  for (const v of views.slice(1)) assert.deepEqual(v, views[0]);
  assert.equal(views[0].persistent, save.persistent, '備份狀態的 persistent 要和服務一致');
  return views[0];
}

// ── 整個分頁共用一份暫存的進度 ──

t('後端正常：三次都是 100，persistent 是 true，不通知', async () => {
  const adapter = flakyAdapter();
  const { save, events } = makeService({ adapter });
  assert.deepEqual(await trip(save, { persistent: [true, true, true] }), [100, 100, 100]);
  assert.equal(save.persistent, true);
  assert.deepEqual(events.filter((e) => e.name === 'storage'), []);
  await assertSameEverywhere(save);
});

t('一開始就沒有 IndexedDB：三次都是 100，persistent 是 false，各層一致', async () => {
  const { save } = makeService({ indexedDB: null });
  assert.equal(save.persistent, false);
  assert.deepEqual(await trip(save, { persistent: [false, false, false] }), [100, 100, 100]);
  await assertSameEverywhere(save);
});

t('資料庫一直打不開：三次都是 100，各層讀到的一模一樣，persistent 是 false', async () => {
  const adapter = flakyAdapter({ always: true });
  const { save, warns } = makeService({ adapter });
  assert.equal(save.persistent, true);
  assert.deepEqual(await trip(save, { persistent: [false, false, false] }), [100, 100, 100]);
  assert.equal(save.persistent, false);
  const view = await assertSameEverywhere(save);
  assert.equal(view.inventory.col, 100);
  assert.equal(warns.length, 1, '切換只記一次警告');
  assert.equal(save.backend, 'memory');
});

t('資料庫一直打不開：旗標、安全點、目前樓層各層都對得上', async () => {
  const { save } = makeService({ adapter: flakyAdapter({ always: true }) });
  await trip(save, { persistent: [false, false, false] });
  const grant80 = save.forMount({ floor: 80, scene: 'town' });
  assert.deepEqual((await grant80.api.snapshot()).flags, { seen: true });
  const doc = JSON.parse(await exportedText(save, 7));
  assert.equal(doc.progression.current_floor, 80, '最後一次提交的是第 80 層');
  assert.deepEqual(doc.progression.resume, { floor: 80, scene: 'town', safe_point: 'gate' });
  assert.equal(doc.floor080_world, undefined, '主程式沒有寫樓層的世界資料');
  assert.equal(doc.floor007_world, undefined);
});

t('底層明確回報 persistent: false、服務自己的狀態仍然是真：換層提交帶 false，這個服務的 persistent 還是 true', async () => {
  const open = () => ({
    patch: async () => ({ ok: true, persistent: false }),
    load: async () => ({ status: 'empty', doc: null }),
    onChange: () => () => {},
    close() {},
  });
  const save = createSaveService({ adapter: memoryAdapter(), channel: null, handle: () => 'Tester', open, log: { warn() {} } });
  opened.push(save);
  assert.equal(save.persistent, true, '服務自己的狀態是真');
  assert.deepEqual(await save.commitTravel(80, 'town', 'gate'), { ok: true, persistent: false });
  assert.deepEqual(await save.commitTravel(7, 'town', 'gate'), { ok: true, persistent: false });
  assert.equal(save.persistent, true);
});

t('只有第 3 筆寫入失敗：三次都是 100，各層一致，之後的寫入都進記憶體', async () => {
  const adapter = flakyAdapter({ failWrite: [3] });
  const { save, events, warns } = makeService({ adapter });
  assert.deepEqual(await trip(save, { persistent: [true, false, false] }), [100, 100, 100]);
  assert.equal(save.persistent, false);
  assert.equal(events.filter((e) => e.name === 'storage').length, 1, '切換時通知一次');
  assert.equal(warns.length, 1);
  const writesAtSwitch = adapter.writes;
  await assertSameEverywhere(save);
  await save.commitTravel(80, 'town', 'gate');
  assert.equal(adapter.writes, writesAtSwitch, '切換之後不再碰原本的後端');
});

t('只有第 3 筆寫入失敗，而且是交易提交時才失敗（回呼已經跑過）：失敗的那一筆不會掉', async () => {
  const adapter = flakyAdapter({ failWrite: [3], commitFail: true });
  const { save } = makeService({ adapter });
  assert.deepEqual(await trip(save, { persistent: [true, false, false] }), [100, 100, 100]);
  assert.equal(save.persistent, false);
  const doc = JSON.parse(await exportedText(save, 7));
  assert.equal(doc.progression.current_floor, 80);
  await assertSameEverywhere(save);
});

t('只有第 4 筆寫入失敗：三次都是 100，存檔裡的目前樓層和最後一次提交一致', async () => {
  const adapter = flakyAdapter({ failWrite: [4] });
  const { save } = makeService({ adapter });
  assert.deepEqual(await trip(save, { persistent: [true, true, false], flag: false }), [100, 100, 100]);
  assert.equal(save.persistent, false);
  const doc = JSON.parse(await exportedText(save, 80));
  assert.equal(doc.progression.current_floor, 80);
  await assertSameEverywhere(save);
});

t('切換當下失敗的那一筆旗標寫入：在記憶體上重做一次，不掉，也不執行兩次', async () => {
  const adapter = flakyAdapter({ failWrite: [3] });
  const { save } = makeService({ adapter });
  const grant = save.forMount({ floor: 80, scene: 'town' });
  await save.commitTravel(80, 'town', 'gate');
  await save.grantTestItems(80);
  const r = await grant.api.request('flag.set', { name: 'door', value: true });
  assert.deepEqual(r, { ok: true, status: 'ok', persistent: false });
  assert.deepEqual((await grant.api.snapshot()).flags, { door: true });
  assert.equal(save.persistent, false);
});

t('讀取失敗（不是寫入）：各層一致，persistent 是 false', async () => {
  const adapter = flakyAdapter({ failRead: [2] });
  const { save, events } = makeService({ adapter });
  assert.deepEqual(await trip(save, { persistent: [true, true, false] }), [100, 100, 100]);
  assert.equal(save.persistent, false);
  assert.equal(events.filter((e) => e.name === 'storage').length, 1);
  await assertSameEverywhere(save);
});

t('切換通知帶 persistent: false，之後不再重複通知', async () => {
  const { save, events } = makeService({ adapter: flakyAdapter({ failWrite: [1] }) });
  await trip(save, { persistent: [false, false, false] });
  const storage = events.filter((e) => e.name === 'storage');
  assert.deepEqual(storage, [{ name: 'storage', floor: null, persistent: false }]);
  await trip(save, { persistent: [false, false, false] });
  assert.equal(events.filter((e) => e.name === 'storage').length, 1);
});

t('切換之前已經讀到的內容會接著用，不會變回空的存檔', async () => {
  const adapter = flakyAdapter({ failWrite: [3] });
  const { save } = makeService({ adapter });
  await save.commitTravel(80, 'town', 'gate');
  await save.grantTestItems(80);
  assert.equal((await save.inventory(80)).col, 100);
  await save.commitTravel(7, 'town', 'gate'); // 第 3 筆，這裡切換
  assert.equal((await save.inventory(80)).col, 100);
  assert.equal((await save.inventory(7)).col, 100);
});

t('一開始就讀不到、沒有任何內容：各層看到的都是「儲存無法使用」，寫了之後各層才有內容', async () => {
  const { save } = makeService({ adapter: flakyAdapter({ always: true }) });
  const first = await save.forMount({ floor: 80, scene: 'town' }).api.snapshot();
  assert.equal(first.status, 'unavailable');
  assert.equal((await save.forMount({ floor: 7, scene: 'town' }).api.snapshot()).status, 'unavailable');
  await save.commitTravel(80, 'town', 'gate');
  assert.equal((await save.forMount({ floor: 7, scene: 'town' }).api.snapshot()).status, undefined, '有內容之後不再是 unavailable');
});

// ── 連拿儲存介面都會丟錯 ──

t('讀 indexedDB 這個屬性就丟錯：不丟錯，用記憶體，persistent 是 false，照樣能讀寫', async () => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, get() { throw new DOMException('denied', 'SecurityError'); } });
  try {
    let save;
    assert.doesNotThrow(() => { ({ save } = makeService()); });
    assert.equal(save.persistent, false);
    assert.equal(save.backend, 'memory');
    assert.deepEqual(await trip(save, { persistent: [false, false, false] }), [100, 100, 100]);
  } finally {
    delete globalThis.indexedDB;
  }
});

t('indexedDB 屬性是 undefined：和沒有一樣', async () => {
  const { save } = makeService({ indexedDB: undefined });
  assert.equal(save.persistent, false);
  assert.deepEqual(await trip(save, { persistent: [false, false, false] }), [100, 100, 100]);
});

// ── 別的分頁寫一次，只通知一次 ──

function fakeBus() {
  const all = [];
  const make = () => {
    const handlers = new Set();
    const ch = {
      handlers,
      addEventListener(type, h) { if (type === 'message') handlers.add(h); },
      removeEventListener(type, h) { if (type === 'message') handlers.delete(h); },
      postMessage(data) { for (const other of all) if (other !== ch) queueMicrotask(() => { for (const h of [...other.handlers]) h({ data }); }); },
      close() {},
    };
    all.push(ch);
    return ch;
  };
  return { make };
}

t('開過兩層，別的分頁寫入一次：訂閱者只收到一次，不帶樓層', async () => {
  const adapter = flakyAdapter();
  const bus = fakeBus();
  const a = makeService({ adapter, channel: bus.make() });
  const b = makeService({ adapter, channel: bus.make() });
  await b.save.inventory(80);
  await b.save.inventory(7);
  await a.save.commitTravel(80, 'town', 'gate');
  await new Promise((r) => setTimeout(r, 20));
  const external = b.events.filter((e) => e.name === 'external');
  assert.deepEqual(external, [{ name: 'external', floor: null }]);
});

t('開過三層，別的分頁連寫兩次：收到兩次，每次都只有一筆', async () => {
  const adapter = flakyAdapter();
  const bus = fakeBus();
  const a = makeService({ adapter, channel: bus.make() });
  const b = makeService({ adapter, channel: bus.make() });
  for (const floor of [80, 7, 9]) await b.save.inventory(floor);
  await a.save.commitTravel(80, 'town', 'gate');
  await a.save.grantTestItems(80);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(b.events.filter((e) => e.name === 'external').length, 2);
});
