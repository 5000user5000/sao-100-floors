// AI-assisted（Claude Code），經 jeffery0103 校閱。
// 別的分頁重新開始或匯入之後，舊分頁不能把舊進度寫回來：openSave({ onReplaced })。
import test from 'node:test';
import assert from 'node:assert/strict';
import { openSave, memoryAdapter as tempAdapter, SLOT, LEGACY_KEY, REPLACED_NOTICE } from '../save.js';

const memoryAdapter = () => ({ ...tempAdapter(), durable: true });
const YES = { confirmed: true };
const at = (floor, adapter, rest = {}) => openSave({ floor, adapter, legacy: null, channel: null, dev: false, ...rest });
const stored = (adapter) => JSON.parse(adapter.map.get(SLOT));
// 同一個頻道的兩端；held 時先收著，由測試決定什麼時候送到
const bus = () => {
  const ends = [], wait = [];
  const make = () => {
    const hs = new Set();
    const end = { hs, addEventListener: (_, h) => hs.add(h), removeEventListener: (_, h) => hs.delete(h), postMessage(data) { const go = () => { for (const o of ends) if (o !== end) for (const h of [...o.hs]) h({ data }); }; if (make.held) wait.push(go); else go(); } };
    ends.push(end);
    return end;
  };
  make.flush = () => { make.held = false; for (const go of wait.splice(0)) go(); };
  return make;
};
// 開著的舊分頁：讀過、存過 910 Col
const oldTab = async (adapter, rest = {}) => {
  const calls = [];
  const s = at(30, adapter, { onReplaced: (e) => calls.push(e), ...rest });
  await s.load();
  assert.equal((await s.patch((w) => { w.addCol(910); w.setFlag('flag_f030_a', true); w.setWorld({ step: 9 }); })).ok, true);
  return { s, calls, save: () => s.patch((w) => { w.addCol(10); w.setFlag('flag_f030_a', true); w.setWorld({ step: 10 }); w.clearBoss(); }) };
};
const backup = async (col, restarted) => {
  const a = memoryAdapter(), s = at(30, a);
  if (restarted) await s.replace(null, YES);
  await s.patch((w) => w.addCol(col));
  return s.exportJSON();
};
const refused = (r) => assert.deepEqual([r.ok, r.status, r.reason, r.notice], [false, 'rejected', 'replaced', REPLACED_NOTICE]);

test('別的分頁重新開始後，舊分頁整筆不寫、通知一次；沒有通知頻道也一樣', async () => {
  const a = memoryAdapter(), old = await oldTab(a);
  await at(15, a).replace(null, YES);
  const raw = a.map.get(SLOT);
  refused(await old.save());
  refused(await old.save());
  assert.equal(a.map.get(SLOT), raw);
  assert.deepEqual(old.calls, [{ notice: REPLACED_NOTICE }]);
  // 新進度繼續存，舊分頁還是擋著
  await at(15, a).patch((w) => w.addCol(5));
  refused(await old.save());
  assert.equal(stored(a).player.col, 5);
});

test('重新 load() 之後照新的進度繼續寫；再換一次會再通知', async () => {
  const a = memoryAdapter(), old = await oldTab(a), other = at(15, a);
  for (const n of [1, 2]) {
    await new Promise((r) => setTimeout(r, 3)); // 兩次重新開始不在同一毫秒
    await other.replace(null, YES);
    refused(await old.save());
    assert.equal(old.calls.length, n);
    assert.equal((await old.s.load()).doc.player.col, 0);
    assert.equal((await old.save()).ok, true);
    assert.equal(stored(a).player.col, 10);
  }
});

test('沒有頻道，舊分頁先 load() 再存檔：不擋，但會通知一次', async () => {
  const a = memoryAdapter(), old = await oldTab(a), other = at(15, a);
  await other.replace(null, YES);
  assert.equal((await old.s.load()).doc.player.col, 0);
  assert.deepEqual(old.calls, [{ notice: REPLACED_NOTICE }]);
  await old.s.load();
  assert.equal((await old.save()).ok, true);
  await other.patch((w) => w.addCol(1)); // 一般存檔不算換掉
  await old.s.load();
  assert.equal(old.calls.length, 1);
});

test('在通知裡 load()：不重複通知、不繞圈，之後可以寫', async () => {
  for (const first of ['load', 'patch', 'message']) {
    const a = memoryAdapter(), ch = bus(), done = [];
    const channel = first === 'message' ? ch() : null;
    const s = at(30, a, { channel, onReplaced: () => { done.push(s.load()); return done.at(-1); } });
    await s.load();
    await s.patch((w) => w.addCol(910));
    await at(15, a, { channel: first === 'message' ? ch() : null }).replace(null, YES);
    if (first === 'load') await s.load();
    if (first === 'patch') refused(await s.patch((w) => w.addCol(1)));
    assert.equal(done.length, 1, first);
    assert.equal((await done[0]).doc.player.col, 0);
    assert.equal((await s.patch((w) => w.addCol(2))).ok, true);
    await s.load();
    assert.deepEqual([done.length, stored(a).player.col], [1, 2], first);
  }
});

test('主檔被清掉後 load() 讀到空的，不算換掉', async () => {
  const a = memoryAdapter(), other = at(15, a);
  await other.replace(null, YES);
  const old = await oldTab(a);
  a.map.delete(SLOT);
  assert.equal((await old.s.load()).status, 'empty');
  assert.equal(old.calls.length, 0);
});

test('匯入：收到通知就停寫並馬上通知樓層；檔案有沒有 restarted_at 都一樣', async () => {
  for (const restarted of [false, true]) {
    const file = await backup(77, restarted), a = memoryAdapter(), ch = bus();
    const old = await oldTab(a, { channel: ch() });
    assert.equal((await at(15, a, { channel: ch() }).replace(file, YES)).ok, true);
    assert.equal(old.calls.length, 1); // 還沒存檔就通知了
    refused(await old.save());
    assert.equal(old.calls.length, 1);
    assert.equal(stored(a).player.col, 77);
    assert.equal(stored(a).floor030_world?.step, undefined);
  }
});

test('沒有頻道時，匯入帶著 restarted_at 的檔案仍擋得住', async () => {
  const file = await backup(77, true), a = memoryAdapter(), old = await oldTab(a);
  await at(15, a).replace(file, YES);
  refused(await old.save());
  assert.equal(stored(a).player.col, 77);
});

test('沒有給 onReplaced 的樓層照舊寫入', async () => {
  for (const onReplaced of [undefined, null]) {
    const a = memoryAdapter(), ch = bus(), old = await oldTab(a, { onReplaced, channel: ch() });
    await at(15, a, { channel: ch() }).replace(null, YES);
    assert.equal((await old.save()).ok, true);
    assert.deepEqual([stored(a).player.col, stored(a).progression.cleared_bosses], [10, [30]]);
  }
});

test('自己重新開始、自己匯入之後可以繼續寫，也不通知自己', async () => {
  const a = memoryAdapter(), ch = bus(), old = await oldTab(a, { channel: ch() });
  assert.equal((await old.s.replace(null, YES)).ok, true);
  assert.equal((await old.save()).ok, true);
  assert.equal((await old.s.replace(await backup(77), YES)).ok, true);
  assert.equal((await old.save()).ok, true);
  assert.equal(stored(a).player.col, 87);
  assert.equal(old.calls.length, 0);
});

test('別的分頁一般存檔、第一次建檔都不算換掉', async () => {
  const a = memoryAdapter(), ch = bus(), calls = [];
  const s = at(30, a, { channel: ch(), onReplaced: (e) => calls.push(e) });
  assert.equal((await s.load()).status, 'empty');
  const other = at(15, a, { channel: ch() });
  await other.patch((w) => w.addCol(1));
  assert.equal((await s.patch((w) => w.addCol(2))).ok, true);
  await other.patch((w) => w.addCol(4));
  assert.equal((await s.patch((w) => w.addCol(8))).ok, true);
  assert.deepEqual([stored(a).player.col, calls.length], [15, 0]);
});

test('讀到空的主檔之後，別的分頁重新開始：擋住', async () => {
  const a = memoryAdapter(), calls = [], s = at(30, a, { onReplaced: () => calls.push(1) });
  await s.load();
  await at(15, a).replace(null, YES);
  refused(await s.patch((w) => w.addCol(2)));
  assert.equal(calls.length, 1);
});

test('從沒讀過的 session 直接寫：以當時的主檔為準，之後才擋', async () => {
  const a = memoryAdapter(), s = at(30, a, { onReplaced() {} });
  await at(15, a).replace(null, YES);
  assert.equal((await s.patch((w) => w.addCol(1))).ok, true);
  await new Promise((r) => setTimeout(r, 3));
  await at(15, a).replace(null, YES);
  refused(await s.patch((w) => w.addCol(1)));
});

test('isUnlocked() 只是查詢，不通知，也不會讓舊分頁又可以寫', async () => {
  const a = memoryAdapter(), old = await oldTab(a);
  await at(15, a).replace(null, YES);
  assert.equal(await old.s.isUnlocked(1), true);
  assert.equal(old.calls.length, 0);
  refused(await old.save());
});

test('寫入途中存檔被匯入換掉：通知先到、寫入後結束，仍然擋住下一次', async () => {
  const a = memoryAdapter(), ch = bus(), file = await backup(77);
  const old = await oldTab(a, { channel: ch() }), other = at(15, a, { channel: ch() });
  ch.held = true;
  await other.replace(file, YES);
  const late = old.save(); // 通知還沒到：這一筆擋不住（匯入檔沒有 restarted_at）
  ch.flush();
  await late;
  refused(await old.save());
  assert.equal(old.calls.length, 1);
});

test('讀取途中收到通知：分不出讀到哪一份，當成舊的', async () => {
  const a = memoryAdapter(), ch = bus(), sender = ch(), old = await oldTab(a, { channel: ch() });
  const reading = old.s.load();
  await Promise.resolve();
  sender.postMessage({ rev: 0, by: 'f015', replaced: true });
  await reading;
  assert.equal(old.calls.length, 1);
  refused(await old.save());
  await old.s.load();
  assert.equal((await old.save()).ok, true);
});

test('樓層的 onReplaced 出錯（同步或非同步）都不影響結果', async () => {
  for (const onReplaced of [() => { throw new Error('x'); }, async () => { throw new Error('x'); }]) {
    const a = memoryAdapter(), old = await oldTab(a, { onReplaced });
    await at(15, a).replace(null, YES);
    refused(await old.save());
  }
});

test('關掉 session 後不再聽通知；唯讀 session 只通知', async () => {
  const a = memoryAdapter(), ch = bus(), mine = ch(), old = await oldTab(a, { channel: mine });
  old.s.close();
  assert.equal(mine.hs.size, 0);
  const seen = [], view = at(30, a, { readOnly: true, channel: ch(), onReplaced: (e) => seen.push(e) });
  await view.load();
  await at(15, a, { channel: ch() }).replace(null, YES);
  assert.deepEqual([old.calls.length, seen.length], [0, 1]);
});

test('暫存遊玩不受正式存檔換掉影響', async () => {
  const a = memoryAdapter(), ch = bus(), calls = [];
  const s = at(30, a, { legacy: { getItem() { throw new Error('denied'); }, setItem() {} }, channel: ch(), onReplaced: () => calls.push(1) });
  await s.load();
  assert.equal((await s.startTemp()).ok, true);
  await s.patch((w) => w.addCol(3));
  await at(15, a, { channel: ch() }).replace(null, YES);
  assert.equal((await s.patch((w) => w.addCol(4))).doc.player.col, 7);
  assert.equal(calls.length, 0);
});

test('從舊鍵匯入的進度也會擋', async () => {
  const m = new Map([[LEGACY_KEY, await backup(50)]]), ls = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const a = memoryAdapter(), s = at(30, a, { legacy: ls, onReplaced() {} });
  assert.equal((await s.load()).source, 'legacy');
  assert.equal((await s.patch((w) => w.addCol(1))).ok, true);
  await at(15, a, { legacy: ls }).replace(null, YES);
  refused(await s.patch((w) => w.addCol(1)));
});
