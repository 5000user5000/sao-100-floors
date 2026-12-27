// 換層成功之後，主程式把續玩位置記在共用存檔的全域欄位 progression.resume，不寫樓層私有的 floorNNN_world。
// 目前主程式還不會讀這個欄位來決定進哪個場景（見 INTERFACE.md 第 5 節），所以這裡只測寫的一邊。
// 執行：node --test docs/shared/shell/tests/resume.test.mjs

import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createSaveService } from '../services/save.js';
import { memoryAdapter, openSave, resumePoint } from '../../aincrad-save/save.js';

const t = (name, fn) => test(name, { timeout: 5000 }, fn);

const opened = [];
after(() => { for (const s of opened) s.close?.(); });

function setup() {
  const adapter = memoryAdapter();
  const save = createSaveService({ adapter, handle: () => 'Tester', channel: null, log: { warn() {} } });
  opened.push(save);
  return { save, adapter };
}
const stored = (adapter) => JSON.parse(adapter.map.get('main'));
// 樓層自己用共用存檔寫自己的世界資料
async function floorWrites(adapter, floor, fn) {
  const own = openSave({ floor, adapter, legacy: null, mirror: false, dev: false, channel: null });
  try { return await own.patch(fn); } finally { own.close(); }
}

t('換層成功：樓層、場景、安全點記在 progression.resume，樓層的世界資料沒有被主程式寫', async () => {
  const { save, adapter } = setup();
  assert.deepEqual(await save.commitTravel(80, 'yard', 'yard-gate'), { ok: true, persistent: true });
  const doc = stored(adapter);
  assert.equal(doc.progression.current_floor, 80);
  assert.deepEqual(doc.progression.resume, { floor: 80, scene: 'yard', safe_point: 'yard-gate' });
  assert.deepEqual(resumePoint(doc), { floor: 80, scene: 'yard', safe_point: 'yard-gate' });
  assert.ok(!Object.keys(doc).some((k) => /^floor\d+_world$/.test(k)), '存檔裡沒有任何 floorNNN_world');
});

t('樓層原本就有的世界資料，包括舊版寫的 shell 那一格，原樣留著，不讀、不寫、不刪', async () => {
  const { save, adapter } = setup();
  const before = { quest: { step: 2 }, shell: { scene: 'old-scene', safe_point: 'old-point' } };
  assert.equal((await floorWrites(adapter, 80, (w) => w.setWorld(before))).ok, true);
  assert.deepEqual(await save.commitTravel(80, 'arena', 'entrance'), { ok: true, persistent: true });
  const doc = stored(adapter);
  assert.deepEqual(doc.floor080_world, before);
  assert.deepEqual(doc.progression.resume, { floor: 80, scene: 'arena', safe_point: 'entrance' });
});

t('樓層把自己的世界資料整包覆寫之後，續玩位置還在', async () => {
  const { save, adapter } = setup();
  assert.deepEqual(await save.commitTravel(80, 'yard', 'yard-gate'), { ok: true, persistent: true });
  assert.equal((await floorWrites(adapter, 80, (w) => w.setWorld({ quest: { step: 5 } }))).ok, true);
  assert.equal((await floorWrites(adapter, 80, (w) => w.setWorld({}))).ok, true);
  const doc = stored(adapter);
  assert.deepEqual(doc.floor080_world, {});
  assert.deepEqual(resumePoint(doc), { floor: 80, scene: 'yard', safe_point: 'yard-gate' });
});

t('同一層換場景：續玩位置換成新的場景', async () => {
  const { save, adapter } = setup();
  assert.deepEqual(await save.commitTravel(80, 'town', 'gate'), { ok: true, persistent: true });
  assert.deepEqual(await save.commitTravel(80, 'arena', 'entrance'), { ok: true, persistent: true });
  assert.deepEqual(stored(adapter).progression.resume, { floor: 80, scene: 'arena', safe_point: 'entrance' });
});

t('去別層：只有一格，換成那一層的；回到原來那一層，記的是回去時的場景，不是離開前的', async () => {
  const { save, adapter } = setup();
  assert.deepEqual(await save.commitTravel(80, 'arena', 'entrance'), { ok: true, persistent: true });
  assert.deepEqual(await save.commitTravel(81, 'plaza', 'well'), { ok: true, persistent: true });
  let doc = stored(adapter);
  assert.equal(doc.progression.current_floor, 81);
  assert.deepEqual(doc.progression.resume, { floor: 81, scene: 'plaza', safe_point: 'well' });
  assert.deepEqual(await save.commitTravel(80, 'town', 'gate'), { ok: true, persistent: true });
  doc = stored(adapter);
  assert.equal(doc.progression.current_floor, 80);
  assert.deepEqual(doc.progression.resume, { floor: 80, scene: 'town', safe_point: 'gate' });
});

t('提交失敗：續玩位置維持原樣', async () => {
  const { save, adapter } = setup();
  assert.deepEqual(await save.commitTravel(80, 'town', 'gate'), { ok: true, persistent: true });
  const good = adapter.map.get('main');
  adapter.map.set('main', '{壞掉的存檔');
  const r = await save.commitTravel(80, 'arena', 'entrance');
  assert.equal(r.ok, false);
  assert.equal(adapter.map.get('main'), '{壞掉的存檔', '失敗不動原本的內容');
  adapter.map.set('main', good);
  assert.deepEqual(resumePoint(stored(adapter)), { floor: 80, scene: 'town', safe_point: 'gate' });
});
