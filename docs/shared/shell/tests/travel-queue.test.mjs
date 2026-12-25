// 換層的兩件事：
//   1. 寫安全點太久時的提示，要讓玩家在按「重新載入」之前就知道最後一筆進度可能沒存到
//   2. 同時有好幾個換層請求在等的時候，只有最後一個會接手嘗試，前面的以被取代結束
// 用假的存檔後端和假的計時器，不開瀏覽器。
// 執行：node --test docs/shared/shell/tests/travel-queue.test.mjs

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTravelController } from '../travel.js';
import { createScope } from '../scope.js';
import { createSaveService } from '../services/save.js';
import { memoryAdapter } from '../../aincrad-save/save.js';

const OPTS = { timeout: 5000 };

// 讓流程停在某一步：entered 表示已經走到這裡，open() 放行
function gate() {
  let open;
  let arrive;
  const opened = new Promise((r) => { open = r; });
  const entered = new Promise((r) => { arrive = r; });
  return { entered, open: () => open(), pass: async () => { arrive(); await opened; } };
}

const flush = () => new Promise((r) => setImmediate(r));
const settle = () => new Promise((r) => setTimeout(r, 15)); // services.travel.request 用計時器，等它過去

// 假的計時器：只有手動觸發才會到
function fakeTimers() {
  const t = { list: [], next: 1 };
  t.setTimer = (fn, ms) => { const id = t.next++; t.list.push({ id, fn, ms }); return id; };
  t.clearTimer = (id) => { t.list = t.list.filter((x) => x.id !== id); };
  t.fireAll = () => { const due = t.list; t.list = []; for (const x of due) x.fn(); };
  return t;
}

// 存檔後端：真的 memoryAdapter 外面包一層。beforeWrite(next) 可以讓寫入停在某一步
function fakeBackend() {
  const base = memoryAdapter();
  const a = {
    map: base.map,
    beforeWrite: null,
    read: base.read,
    get doc() { const raw = base.map.get('main'); return raw ? JSON.parse(raw) : null; },
    async update(fn, key = 'main') {
      const out = fn(base.map.get(key) ?? null);
      const put = out?.puts?.find(([k]) => k === 'main');
      if (put) {
        try { await a.beforeWrite?.(JSON.parse(put[1])); } catch (err) { return { ok: false, status: 'rejected', reason: err.message }; }
      }
      for (const [k, v] of out?.puts || []) base.map.set(k, v);
      return out?.result;
    },
  };
  return a;
}

const resumeOf = (doc) => doc?.progression?.resume; // 存檔裡的續玩位置：{ floor, scene, safe_point }
const sceneInDoc = (doc) => resumeOf(doc)?.scene;

const services = [];
after(() => { for (const s of services) s.close(); });

// 一個第 80 層，場景自己登記：add(id, { beforeUnmount, mountGate })
function makeWorld(extra = {}) {
  const backend = fakeBackend();
  const timers = fakeTimers();
  const log = { info() {}, warn(...args) { this.warns.push(args.join(' ')); }, error() {}, timings: [], warns: [] };
  const save = createSaveService({ adapter: backend, handle: () => 'Tester', log });
  services.push(save);
  const ui = {
    errors: [],
    toast() {},
    splashShown: false,
    splash() { this.splashShown = true; },
    hideSplash() { this.splashShown = false; },
    clearError() {},
    error(text, actions) { this.errors.push({ text, actions }); },
  };
  const input = { owner: 'boot', setOwner(next) { this.owner = next; } };
  const env = {
    urls: [],
    setUrl(floor, scene) { this.urls.push(`${floor}/${scene}`); },
    setTitle() {},
    createSlot: () => ({ remove() {} }),
    openUrl() {},
    reloads: 0,
    reload() { this.reloads += 1; },
    now: () => 0,
    // 舊場景收尾的期限用假時間：這裡不讓它到，只有場景自己做完才會往下走
    sleep: () => new Promise(() => {}),
  };
  const stats = {};
  const probes = {};
  const scenes = {};
  const fails = new Set(); // 這些場景的 mount 會丟錯
  const add = (id, { beforeUnmount = null, mountGate = null, unmountGate = null } = {}) => {
    const s = { mounts: 0, unmounts: 0 };
    stats[id] = s;
    probes[id] = { services: null };
    scenes[id] = {
      title: id,
      safe_point: id,
      load: async () => ({
        async mount(slot, svc, context) {
          s.mounts += 1;
          probes[id].services = svc;
          if (fails.has(id)) throw new Error('掛載失敗');
          if (mountGate) await mountGate.pass();
          return {
            ...(beforeUnmount ? { beforeUnmount: (options) => beforeUnmount(svc, options) } : {}),
            focus() {},
            async unmount() { s.unmounts += 1; if (unmountGate) await unmountGate.pass(); return context.scope.close(); },
          };
        },
      }),
    };
  };
  const FLOORS = { 80: { floor: 80, title: '測試層', entry: 'town', scenes } };
  const resolveDestination = (floor, sceneId) => {
    if (typeof floor !== 'number' && typeof floor !== 'string') return null;
    if (sceneId !== undefined && sceneId !== null && typeof sceneId !== 'string') return null;
    const def = FLOORS[floor];
    if (!def) return null;
    if (sceneId === undefined || sceneId === null) return { floor: Number(floor), scene: def.entry };
    return Object.hasOwn(def.scenes, sceneId) ? { floor: Number(floor), scene: sceneId } : null;
  };
  const controller = createTravelController({
    host: { append() {} },
    ui, input, save, log, env, createScope,
    frame: { onFrame: () => () => {} }, settings: { get() {}, set() {}, onChange: () => () => {} }, session: {},
    registry: { FLOORS, resolveDestination },
    legacyUrlFor: (floor) => `legacy/${floor}`,
    setTimer: timers.setTimer, clearTimer: timers.clearTimer,
    ...extra,
  });
  const where = () => controller.current && `${controller.current.floor}/${controller.current.scene}`;
  return { controller, backend, save, ui, input, env, log, stats, probes, timers, add, where, fails };
}

const pressReload = (w) => w.ui.errors.at(-1).actions.find(([label]) => label === '重新載入')[1]();
const flagIn = (doc, name) => doc?.world_flags?.[`flag_f080_${name}`];

// ── 一、寫入太久的提示 ──

// 舊場景 town 在 beforeUnmount 裡送出一筆旗標寫入。儲存空間卡在這一筆，新場景 arena 的安全點排在它後面
async function lateFlagWorld({ wait = false } = {}) {
  const w = makeWorld();
  const flagWrite = gate();
  const order = [];
  const out = { flag: null };
  w.add('town', {
    beforeUnmount: async (svc) => {
      const p = svc.save.request('flag.set', { name: 'late', value: true }).then((r) => { order.push('flag-result'); return r; });
      out.flag = p;
      if (wait) await p;
      else await flush(); // 不等寫入，只讓它先開始做（寫入開始之後，撤掉存檔權也攔不住）
    },
  });
  w.add('arena');
  w.backend.beforeWrite = async (next) => {
    if (flagIn(next, 'late') === true && sceneInDoc(next) !== 'arena') { await flagWrite.pass(); order.push('flag-written'); }
    else if (sceneInDoc(next) === 'arena') order.push('safe-point-written');
  };
  await w.controller.travel(80, 'town');
  return { w, flagWrite, order, out };
}

test('寫入太久的提示：舊場景還有寫入排著時，提示在按「重新載入」之前就說最後一筆進度可能沒存到', OPTS, async () => {
  const { w, flagWrite, out } = await lateFlagWorld();
  const toArena = w.controller.travel(80, 'arena');
  await flagWrite.entered;          // 舊場景那筆寫入卡住了，安全點排在它後面
  await flush();
  assert.equal(w.timers.list.length, 1, '寫安全點的計時器已經開始');
  w.timers.fireAll();
  const prompt = w.ui.errors.at(-1);
  assert.match(prompt.text, /進度保存得比平常久/);
  assert.match(prompt.text, /最後一筆進度可能沒存到/);
  assert.deepEqual(prompt.actions.map(([label]) => label), ['重新載入']);
  flagWrite.open();
  await out.flag;
  assert.equal(await toArena, true);
});

test('按下「重新載入」的當下，舊場景送出的那筆寫入還沒完成，主程式沒有等它就前往', OPTS, async () => {
  const { w, flagWrite, out, order } = await lateFlagWorld();
  const toArena = w.controller.travel(80, 'arena');
  await flagWrite.entered;
  await flush();
  w.timers.fireAll();
  assert.deepEqual(order, [], '提示出現時，旗標和安全點都還沒寫完');
  pressReload(w);
  assert.equal(w.env.reloads, 1, '馬上前往');
  assert.deepEqual(order, [], '前往的那一刻，舊場景那筆寫入還沒完成');
  assert.equal(flagIn(w.backend.doc, 'late'), undefined, '存檔裡還沒有那筆旗標');
  flagWrite.open();
  await out.flag;
  await toArena;
});

test('舊場景在 beforeUnmount 裡等 save.request 回來（期限內）：換層等到它，提示出現之前那筆已經寫完', OPTS, async () => {
  const { w, flagWrite, order, out } = await lateFlagWorld({ wait: true });
  const toArena = w.controller.travel(80, 'arena');
  await flagWrite.entered;
  await flush();
  assert.equal(w.stats.arena.mounts, 0, '換層還在等舊場景收尾，新場景還沒掛載');
  assert.equal(w.timers.list.length, 0, '安全點還沒開始寫，也沒有寫太久的計時器');
  flagWrite.open();
  assert.equal(await toArena, true);
  assert.equal((await out.flag).ok, true);
  assert.equal(flagIn(w.backend.doc, 'late'), true);
  assert.deepEqual(order, ['flag-written', 'flag-result', 'safe-point-written'], '旗標先寫完，之後才寫安全點');
  assert.equal(w.ui.errors.length, 0, '沒有出現寫太久的提示');
});

// ── 二、好幾個換層請求同時在等：只有最後一個會接手嘗試 ──

const SCENES = ['town', 'arena', 'dock', 'harbor', 'pier'];
function queueWorld(mounts = {}) {
  const w = makeWorld();
  for (const id of SCENES) w.add(id, { mountGate: mounts[id] ?? null });
  return w;
}
const sceneOf = (w, id) => w.stats[id];

test('記錄目前的行為：寫入中，寫成功：正在寫的那一個正式進場並回 true；等它的好幾個請求只有最後一個接手，前面的以被取代結束回 false，沒有掛載', OPTS, async () => {
  const w = queueWorld();
  await w.controller.travel(80, 'town');
  const commit = gate();
  w.backend.beforeWrite = async (next) => { if (sceneInDoc(next) === 'arena') await commit.pass(); };
  const writing = w.controller.travel(80, 'arena');
  await commit.entered;
  const results = [];
  const waiting = [w.controller.travel(80, 'dock'), w.controller.travel(80, 'harbor'), w.controller.travel(80, 'pier')]
    .map((p, i) => p.then((v) => { results[i] = v; }));
  await flush();
  assert.deepEqual(results, [], '寫入還沒回來，三個都在等');
  assert.equal(sceneOf(w, 'dock').mounts + sceneOf(w, 'harbor').mounts + sceneOf(w, 'pier').mounts, 0, '等的時候一個都還沒掛載');
  commit.open();
  assert.equal(await writing, true, '正在寫的那一個回 true');
  await Promise.all(waiting);
  assert.deepEqual(results, [false, false, true], '前兩個被取代，只有最後一個成功');
  assert.equal(sceneOf(w, 'arena').mounts, 1, '正在寫的那一個正式進場過');
  assert.equal(sceneOf(w, 'arena').unmounts, 1, '之後被最後一個接手時卸載');
  assert.equal(sceneOf(w, 'dock').mounts, 0);
  assert.equal(sceneOf(w, 'harbor').mounts, 0);
  assert.equal(sceneOf(w, 'pier').mounts, 1);
  assert.equal(w.where(), '80/pier');
  assert.deepEqual(w.controller.lastTravel, { to: '80/pier', status: 'ok' });
  assert.equal(sceneInDoc(w.backend.doc), 'pier', '存檔裡的安全點是最後一個');
  assert.deepEqual(w.env.urls, ['80/town', '80/arena', '80/pier'], '中間被取代的沒有換過網址');
});

test('記錄目前的行為：寫入中，寫成功，後面只有一個請求在等：它接手，前一個正式進場後才被卸載', OPTS, async () => {
  const w = queueWorld();
  await w.controller.travel(80, 'town');
  const commit = gate();
  w.backend.beforeWrite = async (next) => { if (sceneInDoc(next) === 'arena') await commit.pass(); };
  const writing = w.controller.travel(80, 'arena');
  await commit.entered;
  const next = w.controller.travel(80, 'dock');
  commit.open();
  assert.equal(await writing, true);
  assert.equal(await next, true);
  assert.equal(w.where(), '80/dock');
  assert.equal(sceneOf(w, 'arena').unmounts, 1);
});

// 寫安全點期間：arena 的安全點停在寫入中，之後依序來 dock、harbor、pier。結果依序是 [arena, dock, harbor, pier]
async function writingWorld({ fail, reload, withSlowPrompt = reload }) {
  const w = queueWorld();
  await w.controller.travel(80, 'town');
  const commit = gate();
  w.backend.beforeWrite = async (next) => {
    if (sceneInDoc(next) === 'arena') { await commit.pass(); if (fail) throw new Error('寫入失敗'); }
  };
  const results = [];
  const track = (p, i) => p.then((v) => { results[i] = v; });
  const all = [track(w.controller.travel(80, 'arena'), 0)];
  await commit.entered; // arena 的安全點已經開始寫
  all.push(track(w.controller.travel(80, 'dock'), 1), track(w.controller.travel(80, 'harbor'), 2), track(w.controller.travel(80, 'pier'), 3));
  await flush();
  if (withSlowPrompt) w.timers.fireAll();
  if (reload) pressReload(w);
  await flush();
  const beforeRelease = [...results];
  commit.open();
  await Promise.all(all);
  return { w, results, beforeRelease };
}

test('記錄目前的行為：寫入中，寫失敗，後面有好幾個請求在等：正在寫的那一個回 false 且沒有正式進場，最後一個接手', OPTS, async () => {
  const { w, results, beforeRelease } = await writingWorld({ fail: true, reload: false });
  assert.deepEqual(beforeRelease.filter((v) => v !== undefined), [], '寫入還沒回來，四個都還沒有結果');
  assert.deepEqual(results, [false, false, false, true]);
  assert.deepEqual([w.stats.arena.mounts, w.stats.arena.unmounts], [1, 1], '正在寫的那一個掛載過，沒有正式進場，被拆掉');
  assert.deepEqual([w.stats.dock.mounts, w.stats.harbor.mounts, w.stats.pier.mounts], [0, 0, 1]);
  assert.deepEqual(w.env.urls, ['80/town', '80/pier'], '進場紀錄是 town 再到 pier，沒有 arena');
  assert.equal(sceneInDoc(w.backend.doc), 'pier');
  assert.equal(w.where(), '80/pier');
  assert.deepEqual(w.controller.lastTravel, { to: '80/pier', status: 'ok' });
});

test('記錄目前的行為：寫入中，寫失敗，後面沒有請求：回 false，回到原本的場景', OPTS, async () => {
  const w = queueWorld();
  await w.controller.travel(80, 'town');
  const commit = gate();
  w.backend.beforeWrite = async (next) => { if (sceneInDoc(next) === 'arena') { await commit.pass(); throw new Error('寫入失敗'); } };
  const writing = w.controller.travel(80, 'arena');
  await commit.entered;
  commit.open();
  assert.equal(await writing, false);
  assert.equal(w.where(), '80/town');
  assert.equal(sceneInDoc(w.backend.doc), 'town');
  assert.equal(w.controller.lastTravel.status, 'commit-failed');
});

test('記錄目前的行為：寫入中按「重新載入」，寫成功：後面三個請求在寫入放行之前就都回 false，正在寫的那一個寫完之後也回 false（不進場），沒有再掛載別處', OPTS, async () => {
  const { w, results, beforeRelease } = await writingWorld({ fail: false, reload: true });
  assert.deepEqual(beforeRelease, [undefined, false, false, false], '放行之前，後面三個已經結束');
  assert.deepEqual(results, [false, false, false, false]);
  assert.equal(w.env.reloads, 1);
  assert.deepEqual([w.stats.dock.mounts, w.stats.harbor.mounts, w.stats.pier.mounts], [0, 0, 0]);
  assert.equal(sceneInDoc(w.backend.doc), 'arena', '寫成功，存檔裡是 arena');
  assert.deepEqual(w.controller.lastTravel, { to: '80/pier', status: 'leaving' });
});

test('記錄目前的行為：寫入中按「重新載入」，寫失敗：四個請求全部回 false，沒有掛載別處', OPTS, async () => {
  const { w, results, beforeRelease } = await writingWorld({ fail: true, reload: true });
  assert.deepEqual(beforeRelease, [undefined, false, false, false], '放行之前，後面三個已經結束');
  assert.deepEqual(results, [false, false, false, false]);
  assert.equal(w.env.reloads, 1);
  assert.deepEqual([w.stats.dock.mounts, w.stats.harbor.mounts, w.stats.pier.mounts], [0, 0, 0]);
  assert.equal(sceneInDoc(w.backend.doc), 'town', '寫失敗，存檔裡還是 town');
});

test('寫入中按「重新載入」，寫成功：這一頁已經在離開，寫完的場景不進場，直接收掉，那一趟回 false', OPTS, async () => {
  const { w, results } = await writingWorld({ fail: false, reload: true });
  assert.equal(results[0], false, '正在寫的那一趟回 false');
  assert.equal(w.controller.current, null, '沒有目前場景');
  assert.equal(w.where(), null);
  assert.deepEqual([w.stats.arena.mounts, w.stats.arena.unmounts], [1, 1], '掛載過的場景收掉一次');
  assert.equal(sceneInDoc(w.backend.doc), 'arena', '已經開始的寫入照常寫完');
  assert.equal(w.env.urls.at(-1), '80/arena', '網址照樣跟上寫好的安全點');
  assert.equal(w.env.urls.includes('80/pier'), false);
  assert.notEqual(w.input.owner, 'scene', '操作權不交給它');
  assert.deepEqual(w.controller.lastTravel, { to: '80/pier', status: 'leaving' });
});

test('寫入中按「重新載入」，寫成功：收掉的場景手上的存檔請求回 revoked，一再要求換層也沒有新的掛載', OPTS, async () => {
  const { w } = await writingWorld({ fail: false, reload: true });
  const late = await w.probes.arena.services.save.request('flag.set', { name: 'late', value: true });
  assert.deepEqual([late.ok, late.status], [false, 'revoked']);
  assert.equal(flagIn(w.backend.doc, 'late'), undefined, '沒有寫進存檔');
  assert.equal(await w.controller.travel(80, 'dock'), false);
  assert.equal(w.stats.dock.mounts, 0);
  assert.equal(w.controller.current, null);
});

test('寫入失敗、那一次掛載還在卸載時又來一個請求：新的請求等它收完才往下，過場畫面在卸載完成之後才蓋', OPTS, async () => {
  const unmounting = gate();
  const w = makeWorld();
  w.add('town');
  w.add('arena', { unmountGate: unmounting });
  w.add('pier');
  const events = [];
  const splash = w.ui.splash.bind(w.ui);
  w.ui.splash = (text) => { events.push('splash'); splash(text); };
  await w.controller.travel(80, 'town');
  const commit = gate();
  w.backend.beforeWrite = async (next) => { if (sceneInDoc(next) === 'arena') { await commit.pass(); throw new Error('寫入失敗'); } };
  const writing = w.controller.travel(80, 'arena');
  await commit.entered;
  commit.open();
  await unmounting.entered; // 寫入失敗了，那一次掛載正在卸載，還沒收完
  await flush();
  events.length = 0;
  const next = w.controller.travel(80, 'pier');
  await flush();
  await flush();
  assert.deepEqual(events, [], '卸載還沒完成，新的請求還在等，沒有蓋過場畫面');
  assert.equal(w.stats.pier.mounts, 0);
  unmounting.open();
  assert.equal(await writing, false);
  assert.equal(await next, true);
  assert.deepEqual(events, ['splash'], '卸載完成之後才蓋過場畫面');
  assert.equal(w.where(), '80/pier');
});

test('寫入之前：連續來三個請求，前兩個以被取代結束回 false（它們的場景可能已經掛載過，會被卸載），只有最後一個繼續往下做', OPTS, async () => {
  const mountA = gate();
  const mountB = gate();
  const w = queueWorld({ arena: mountA, dock: mountB });
  await w.controller.travel(80, 'town');
  const results = [];
  const first = w.controller.travel(80, 'arena').then((v) => { results[0] = v; });
  await mountA.entered;
  const second = w.controller.travel(80, 'dock').then((v) => { results[1] = v; });
  await mountB.entered;
  const third = w.controller.travel(80, 'harbor').then((v) => { results[2] = v; });
  mountA.open();
  mountB.open();
  await Promise.all([first, second, third]);
  assert.deepEqual(results, [false, false, true]);
  assert.deepEqual([sceneOf(w, 'arena').mounts, sceneOf(w, 'arena').unmounts], [1, 1], '第一個已經掛載過，被拆掉');
  assert.deepEqual([sceneOf(w, 'dock').mounts, sceneOf(w, 'dock').unmounts], [1, 1], '第二個也是');
  assert.deepEqual([sceneOf(w, 'harbor').mounts, sceneOf(w, 'harbor').unmounts], [1, 0], '只有最後一個留著');
  assert.equal(w.where(), '80/harbor');
  assert.deepEqual(w.controller.lastTravel, { to: '80/harbor', status: 'ok' });
  assert.equal(sceneInDoc(w.backend.doc), 'harbor');
  assert.deepEqual(w.env.urls, ['80/town', '80/harbor'], '被取代的沒有換過網址');
});

test('沒有 beforeUnmount 的場景緊接著連續呼叫 travel.request 三次：回 true、false、false，前往第一次要求的，沒有警告', OPTS, async () => {
  const w = queueWorld();
  await w.controller.travel(80, 'town');
  const { travel } = w.probes.town.services;
  const accepted = [travel.request(80, 'arena'), travel.request(80, 'dock'), travel.request(80, 'harbor')];
  assert.deepEqual(accepted, [true, false, false]);
  await settle();
  await settle();
  assert.equal(w.where(), '80/arena', '前往的是第一次要求的');
  assert.equal(sceneOf(w, 'arena').mounts, 1);
  assert.equal(sceneOf(w, 'dock').mounts, 0);
  assert.equal(sceneOf(w, 'harbor').mounts, 0);
  assert.deepEqual(w.controller.lastTravel, { to: '80/arena', status: 'ok' });
  assert.equal(w.log.warns.length, 0, '後面兩次在受理時就回 false，沒有排計時器，到不了「已經失效」那一步');
});

// 同一次掛載連續呼叫 travel.request：第一個被受理的算數，不管來源場景有沒有 beforeUnmount、是不是正在寫安全點
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
function requestWorld(beforeUnmount) {
  const w = makeWorld();
  w.add('town', beforeUnmount ? { beforeUnmount } : {});
  for (const id of ['arena', 'dock', 'harbor']) w.add(id);
  return w;
}
const mountsOf = (w) => ({ arena: w.stats.arena.mounts, dock: w.stats.dock.mounts, harbor: w.stats.harbor.mounts });

test('連續呼叫 travel.request，緊接著三次，來源場景沒有 beforeUnmount：回 true、false、false，前往第一次，沒有警告', OPTS, async () => {
  const w = requestWorld(null);
  await w.controller.travel(80, 'town');
  const { travel } = w.probes.town.services;
  assert.deepEqual([travel.request(80, 'arena'), travel.request(80, 'dock'), travel.request(80, 'harbor')], [true, false, false]);
  await settle();
  assert.deepEqual(mountsOf(w), { arena: 1, dock: 0, harbor: 0 });
  assert.equal(w.where(), '80/arena');
  assert.deepEqual(w.controller.lastTravel, { to: '80/arena', status: 'ok' });
  assert.equal(w.log.warns.length, 0);
});

test('連續呼叫 travel.request，緊接著三次，來源場景的 beforeUnmount 馬上做完：回 true、false、false，前往第一次', OPTS, async () => {
  const w = requestWorld(async () => {});
  await w.controller.travel(80, 'town');
  const { travel } = w.probes.town.services;
  assert.deepEqual([travel.request(80, 'arena'), travel.request(80, 'dock'), travel.request(80, 'harbor')], [true, false, false]);
  await settle();
  assert.deepEqual(mountsOf(w), { arena: 1, dock: 0, harbor: 0 });
  assert.equal(w.where(), '80/arena');
  assert.deepEqual(w.controller.lastTravel, { to: '80/arena', status: 'ok' });
  assert.equal(w.log.warns.length, 0);
});

test('連續呼叫 travel.request，緊接著三次，來源場景的 beforeUnmount 還在等：回 true、false、false，等它做完之後前往第一次，沒有警告', OPTS, async () => {
  const waiting = gate();
  let calls = 0;
  const w = requestWorld(async () => { calls += 1; await waiting.pass(); });
  await w.controller.travel(80, 'town');
  const { travel } = w.probes.town.services;
  try {
    assert.deepEqual([travel.request(80, 'arena'), travel.request(80, 'dock'), travel.request(80, 'harbor')], [true, false, false]);
    await settle();
    assert.equal(calls, 1, '收尾函式真的被呼叫了一次');
    await waiting.entered; // 而且已經進到裡面，卡在閘門上
    assert.deepEqual(mountsOf(w), { arena: 0, dock: 0, harbor: 0 }, '收尾還沒做完，還沒掛載任何一個');
  } finally {
    waiting.open();
  }
  await settle();
  assert.deepEqual(mountsOf(w), { arena: 1, dock: 0, harbor: 0 });
  assert.equal(w.where(), '80/arena');
  assert.deepEqual(w.controller.lastTravel, { to: '80/arena', status: 'ok' });
  assert.equal(w.log.warns.length, 0);
});

test('連續呼叫 travel.request，各隔一小段時間，來源場景沒有 beforeUnmount：回 true、false、false，前往第一次，沒有警告', OPTS, async () => {
  const w = requestWorld(null);
  await w.controller.travel(80, 'town');
  const { travel } = w.probes.town.services;
  const results = [travel.request(80, 'arena')];
  await pause(5);
  results.push(travel.request(80, 'dock'));
  await pause(5);
  results.push(travel.request(80, 'harbor'));
  await settle();
  assert.deepEqual(results, [true, false, false], '場景已經在離開，後面的直接回 false');
  assert.deepEqual(mountsOf(w), { arena: 1, dock: 0, harbor: 0 });
  assert.equal(w.where(), '80/arena');
  assert.deepEqual(w.controller.lastTravel, { to: '80/arena', status: 'ok' });
  assert.equal(w.log.warns.length, 0);
});

test('連續呼叫 travel.request，各隔一小段時間，來源場景的 beforeUnmount 還在等：回 true、false、false，前往第一次', OPTS, async () => {
  const waiting = gate();
  let calls = 0;
  const w = requestWorld(async () => { calls += 1; await waiting.pass(); });
  await w.controller.travel(80, 'town');
  const { travel } = w.probes.town.services;
  try {
    const results = [travel.request(80, 'arena')];
    await pause(5);
    assert.equal(calls, 1, '收尾函式真的被呼叫了一次');
    await waiting.entered; // 而且已經進到裡面，卡在閘門上
    results.push(travel.request(80, 'dock'));
    await pause(5);
    results.push(travel.request(80, 'harbor'));
    await settle();
    assert.deepEqual(results, [true, false, false], '第一次還在進行，後面的都不受理');
    assert.deepEqual(mountsOf(w), { arena: 0, dock: 0, harbor: 0 }, '收尾還沒做完，還沒掛載任何一個');
  } finally {
    waiting.open();
  }
  await settle();
  assert.deepEqual(mountsOf(w), { arena: 1, dock: 0, harbor: 0 });
  assert.equal(w.where(), '80/arena');
  assert.deepEqual(w.controller.lastTravel, { to: '80/arena', status: 'ok' });
  assert.equal(w.log.warns.length, 0);
});

test('來源場景自己的安全點還停在寫入中，用它的服務緊接著要求三個目的地：回 true、false、false，放行寫入之後只有第一個要求的掛載，沒有警告', OPTS, async () => {
  const w = queueWorld();
  await w.controller.travel(80, 'town');
  const commit = gate();
  w.backend.beforeWrite = async (next) => { if (sceneInDoc(next) === 'arena') await commit.pass(); };
  const writing = w.controller.travel(80, 'arena');
  await commit.entered;
  const { travel } = w.probes.arena.services;
  try {
    assert.deepEqual([travel.request(80, 'dock'), travel.request(80, 'harbor'), travel.request(80, 'pier')], [true, false, false]);
    await settle(); // 計時器到了，寫入還沒放行
    assert.deepEqual([sceneOf(w, 'dock').mounts, sceneOf(w, 'harbor').mounts, sceneOf(w, 'pier').mounts], [0, 0, 0], '放行之前都還沒掛載');
  } finally {
    commit.open();
  }
  assert.equal(await writing, true);
  await settle();
  assert.deepEqual([sceneOf(w, 'dock').mounts, sceneOf(w, 'harbor').mounts, sceneOf(w, 'pier').mounts], [1, 0, 0], '只有第一個要求的掛載');
  assert.equal(w.where(), '80/dock');
  assert.deepEqual(w.controller.lastTravel, { to: '80/dock', status: 'ok' });
  assert.equal(w.log.warns.length, 0);
});

// 描述檔檢查：第一個請求被擋下、場景還在
function checkedWorld() {
  const state = { reject: false };
  const w = makeWorld({
    checkFloorEntry: () => (state.reject ? { ok: false, code: 'descriptor-invalid', detail: '描述檔不合格', message: '這一層暫時進不去' } : { ok: true }),
    availableServices: {},
  });
  for (const id of SCENES) w.add(id);
  return { w, state };
}

test('第一個請求在進場前被描述檔檢查擋下、場景還在：進行中再呼叫回 false，失敗之後再呼叫回 true，而且會去', OPTS, async () => {
  const { w, state } = checkedWorld();
  await w.controller.travel(80, 'town');
  const { travel } = w.probes.town.services;
  state.reject = true;
  assert.equal(travel.request(80, 'dock'), true);
  assert.equal(travel.request(80, 'harbor'), false, '第一個還在進行');
  await settle();
  assert.equal(w.controller.lastTravel.status, 'descriptor-invalid');
  assert.equal(w.where(), '80/town', '場景還在');
  state.reject = false;
  assert.equal(travel.request(80, 'harbor'), true, '失敗之後解除');
  await settle();
  assert.equal(w.where(), '80/harbor');
  assert.equal(sceneOf(w, 'dock').mounts, 0);
});

test('第一個請求的目的地掛載失敗、回退成一份新的來源場景：新的掛載有自己的狀態，可以再要求', OPTS, async () => {
  const w = queueWorld();
  await w.controller.travel(80, 'town');
  const old = w.probes.town.services.travel;
  w.fails.add('dock');
  assert.equal(old.request(80, 'dock'), true);
  await settle();
  assert.equal(w.stats.town.mounts, 2, '回退重新掛載了來源場景');
  assert.equal(old.request(80, 'harbor'), false, '舊的掛載已經失效');
  assert.equal(w.where(), '80/town');
  const fresh = w.probes.town.services.travel;
  assert.notEqual(fresh, old);
  assert.equal(fresh.request(80, 'harbor'), true, '新的掛載沒有被佔用');
  await settle();
  assert.equal(w.where(), '80/harbor');
});

test('無效的呼叫不佔用：不存在的目的地回 false，接著合格的回 true 而且會去', OPTS, async () => {
  const w = queueWorld();
  await w.controller.travel(80, 'town');
  const { travel } = w.probes.town.services;
  assert.equal(travel.request(80, 'nowhere'), false);
  assert.equal(travel.request(99, 'dock'), false);
  assert.equal(travel.request(80, 42), false);
  assert.equal(travel.request(80, 'dock'), true);
  await settle();
  assert.equal(w.where(), '80/dock');
  assert.equal(w.controller.lastTravel.status, 'ok');
});

test('被別的來源取代：場景要求去 arena，緊接著別的來源要求去 dock：照現在的規則，別的來源先進控制器、先到先做，排好的那一個到的時候場景已經卸載，被忽略並記一筆警告', OPTS, async () => {
  const w = queueWorld();
  await w.controller.travel(80, 'town');
  const { travel } = w.probes.town.services;
  assert.equal(travel.request(80, 'arena'), true);
  assert.equal(await w.controller.travel(80, 'dock'), true);
  await settle();
  assert.equal(w.where(), '80/dock');
  assert.deepEqual(w.controller.lastTravel, { to: '80/dock', status: 'ok' });
  assert.equal(sceneOf(w, 'arena').mounts, 0);
  assert.equal(w.log.warns.length, 1);
  assert.equal(travel.request(80, 'harbor'), false, '被卸載的場景手上的服務失效');
  await settle();
  assert.equal(w.where(), '80/dock');
});

test('受理之後晚一點才到、到的時候這一次掛載已經失效：忽略並記一筆警告，不影響新的掛載', OPTS, async () => {
  const w = queueWorld();
  await w.controller.travel(80, 'town');
  const { travel } = w.probes.town.services;
  assert.equal(travel.request(80, 'arena'), true, '排好了');
  assert.equal(await w.controller.travel(80, 'dock'), true, '別的來源先到，場景被卸載');
  await settle();
  assert.equal(w.where(), '80/dock', '新的掛載沒被送走');
  assert.equal(sceneOf(w, 'arena').mounts, 0);
  assert.equal(w.log.warns.length, 1);
  assert.ok(w.log.warns[0].includes('排好的換層到的時候這一次掛載已經失效'));
});

test('場景只呼叫一次 travel.request：照常前往', OPTS, async () => {
  const w = queueWorld();
  await w.controller.travel(80, 'town');
  assert.equal(w.probes.town.services.travel.request(80, 'dock'), true);
  await settle();
  assert.equal(w.where(), '80/dock');
  assert.equal(w.log.warns.length, 0);
});

// 舊場景在 beforeUnmount 裡等 save.request：換層最多只等期限（500 毫秒），超過就照常往下
// 假時間：sleep 只在 advance 走到時才完成
function fakeClock() {
  let now = 0;
  let waits = [];
  return {
    sleep(ms) { return new Promise((resolve) => waits.push({ at: now + ms, resolve })); },
    async advance(ms) {
      await flush();
      now += ms;
      for (const t of waits.filter((x) => x.at <= now)) t.resolve();
      waits = waits.filter((x) => x.at > now);
      await flush();
    },
  };
}

test('舊場景在 beforeUnmount 裡等的那筆寫入卡住超過期限：換層照常往下，新場景掛載，安全點排在後面，那筆寫入這時仍然沒有完成', OPTS, async () => {
  const w = makeWorld();
  const clock = fakeClock();
  w.env.sleep = (ms) => clock.sleep(ms);
  const flagWrite = gate();
  const order = [];
  const seen = { deadlineMs: null, flag: null };
  w.add('town', {
    beforeUnmount: async (svc, options) => {
      seen.deadlineMs = options.deadlineMs;
      const p = svc.save.request('flag.set', { name: 'late', value: true }).then((r) => { order.push('flag-result'); return r; });
      seen.flag = p;
      await p;
    },
  });
  w.add('arena');
  w.backend.beforeWrite = async (next) => {
    if (flagIn(next, 'late') === true && sceneInDoc(next) !== 'arena') { await flagWrite.pass(); order.push('flag-written'); }
    else if (sceneInDoc(next) === 'arena') order.push('safe-point-written');
  };
  await w.controller.travel(80, 'town');
  const toArena = w.controller.travel(80, 'arena');
  await flagWrite.entered;
  await clock.advance(499);
  assert.equal(seen.deadlineMs, 500, '主程式給的期限是 500 毫秒');
  assert.equal(w.stats.arena.mounts, 0, '還沒到期限，換層還在等舊場景收尾');
  await clock.advance(1);
  await flush();
  assert.equal(w.stats.arena.mounts, 1, '到了期限就照常往下，新場景掛載了');
  assert.equal(w.stats.town.unmounts, 1, '舊場景卸載了');
  assert.deepEqual(order, [], '那筆寫入沒有完成，安全點也還沒寫（排在它後面）');
  assert.equal(flagIn(w.backend.doc, 'late'), undefined, '存檔裡還沒有那筆旗標');
  assert.equal(sceneInDoc(w.backend.doc), 'town', '存檔裡的安全點還是舊場景');
  flagWrite.open();
  assert.equal(await toArena, true);
  assert.equal((await seen.flag).ok, true);
  assert.deepEqual(order, ['flag-written', 'flag-result', 'safe-point-written'], '放行之後，旗標先寫完，安全點才寫');
});

test('記錄目前的行為：舊場景在 beforeUnmount 裡連送兩筆寫入，第一筆卡住，等到期限：第一筆之後成功，排在後面還沒開始的第二筆回 revoked，不用按重新載入也一樣', OPTS, async () => {
  const w = makeWorld();
  const clock = fakeClock();
  w.env.sleep = (ms) => clock.sleep(ms);
  const firstWrite = gate();
  const seen = { results: null };
  w.add('town', {
    beforeUnmount: async (svc) => {
      const first = svc.save.request('flag.set', { name: 'first', value: true });
      const late = svc.save.request('flag.set', { name: 'late', value: true });
      seen.results = Promise.all([first, late]);
      await seen.results;
    },
  });
  w.add('arena');
  w.backend.beforeWrite = async (next) => {
    if (flagIn(next, 'first') === true && sceneInDoc(next) !== 'arena') await firstWrite.pass();
  };
  await w.controller.travel(80, 'town');
  const toArena = w.controller.travel(80, 'arena');
  await firstWrite.entered; // 第一筆已經開始寫，卡住；第二筆排在它後面
  await clock.advance(500);
  await flush();
  assert.equal(w.stats.arena.mounts, 1, '到了期限，換層照常往下');
  assert.equal(w.stats.town.unmounts, 1, '舊場景卸載，存檔權撤掉');
  assert.equal(w.ui.errors.length, 0, '沒有出現提示，也沒有按「重新載入」');
  firstWrite.open();
  const [first, late] = await seen.results;
  assert.equal(await toArena, true);
  assert.deepEqual([first.ok, first.status], [true, 'ok'], '已經開始的第一筆照常寫完');
  assert.deepEqual([late.ok, late.status], [false, 'revoked'], '還沒開始的第二筆，輪到的時候存檔權已經撤掉');
  assert.equal(flagIn(w.backend.doc, 'first'), true);
  assert.equal(flagIn(w.backend.doc, 'late'), undefined, '第二筆沒有寫進存檔');
  assert.equal(sceneInDoc(w.backend.doc), 'arena');
});

test('介面文件：寫安全點太久那一條有引用新的句子，並說明重新載入不等還沒寫完的寫入、可以在 beforeUnmount 裡等但最多等期限', OPTS, () => {
  const doc = readFileSync(new URL('../INTERFACE.md', import.meta.url), 'utf8');
  const line = doc.split(/\r?\n/).find((l) => l.startsWith('- **寫安全點太久**'));
  assert.ok(line, '找得到那一條');
  assert.ok(line.includes('「進度保存得比平常久。可以再等一下，或重新載入頁面（最後一筆進度可能沒存到）」'));
  assert.ok(line.includes('重新載入不等還沒寫完的寫入'));
  assert.ok(line.includes('想讓它先寫完，樓層可以在 `beforeUnmount()` 裡等 `save.request` 回來。換層最多等 `deadlineMs`（500 毫秒），超過就照常往下，那筆仍然可能沒存到。'));
  assert.ok(!line.includes('要確定存到'), '不能保證一定存到');
});

test('介面文件：同一次掛載同時只受理一個換層請求，已經受理一個之後在它結束之前再呼叫回 false，不再寫「看時機」', OPTS, () => {
  const doc = readFileSync(new URL('../INTERFACE.md', import.meta.url), 'utf8');
  const lines = doc.split(/\r?\n/);
  const travelApi = lines.slice(lines.findIndex((l) => l.startsWith('### 4.5 `travel`')), lines.findIndex((l) => l.startsWith('### 4.6')));
  const api = travelApi.join('\n');
  assert.ok(api.includes('回傳 `true` 不保證會到那裡'));
  assert.ok(api.includes('換層可能被後來的請求取代、掛載失敗或寫入失敗'));
  assert.ok(!doc.includes('最後只留最後一個'), '最後一個也可能掛載失敗或寫入失敗，不能寫成一定留下');
  assert.ok(doc.includes('通過檢查的請求裡只有最後一個會接手嘗試（沒有按「重新載入」時）'));
  assert.ok(api.includes('這個場景自己連續呼叫的情況見下一條'));
  assert.ok(api.includes('同一次掛載同時只受理一個換層請求：已經受理一個之後，在它結束之前再呼叫 `travel.request` 回 `false`。回 `true` 仍然只代表已經排進去，換層還可能被別的來源取代、掛載失敗或寫入失敗。沒有成功、而且這個場景還在的話，之後可以再呼叫（這一頁正在重新載入除外）。'));
  assert.ok(!doc.includes('最後到哪一個要看當時的時機'), '不能再寫看時機');
  assert.ok(!doc.includes('不保證是第一個或最後一個'), '不能再寫不保證是第一個或最後一個');
  for (const hardcoded of ['只有第一次', '前往的是第二次', '再後面的被忽略']) {
    assert.ok(!api.includes(hardcoded), `4.5 不能再寫死「${hardcoded}」`);
  }
  assert.ok(!doc.includes('只有第一次會前往'));
  const queued = lines.find((l) => l.startsWith('- **同時有好幾個請求在等**'));
  assert.ok(queued, '第 5 節有講好幾個請求在等的那一條');
  assert.ok(queued.includes('同一次掛載自己連續呼叫 `travel.request` 是另一回事：同時只受理一個（見第 4.5 節）'));
});

test('介面文件：寫安全點期間的請求，寫成功才正式進場並回 true，寫失敗回 false，按下重新載入時所有等候中的請求立即失效', OPTS, () => {
  const doc = readFileSync(new URL('../INTERFACE.md', import.meta.url), 'utf8');
  const lines = doc.split(/\r?\n/);
  assert.ok(doc.includes('寫安全點期間，後來通過檢查的請求會等結果。寫成功才正式進場並回 `true`，寫失敗回 `false`。只要這一頁沒有進入重新載入，仍在等的請求中只有最後一個接手嘗試。按下「重新載入」時，所有等候中的請求立即失效。'));
  const queued = lines.find((l) => l.startsWith('- **同時有好幾個請求在等**'));
  assert.ok(queued, '第 5 節有講好幾個請求在等的那一條');
  assert.ok(queued.includes('只有最後一個會接手嘗試'));
  assert.ok(queued.includes('不會一個一個照順序做'));
  assert.ok(queued.includes('通過檢查的請求裡') && queued.includes('（沒有按「重新載入」時）'), '只講通過檢查的請求，而且限定沒有進入重新載入');
  // 提交之後會怎樣、重新載入之後會到哪裡，都只寫看結果，不寫成保證
  assert.ok(doc.includes('通過檢查的新請求可在寫入前取代本次換層。提交成功後，主程式嘗試更新網址與標題，只有沒有其他請求接手且未進入重新載入時才交出操作並嘗試聚焦。失敗時依上表處理，被取代或正在重新載入時不回退。'));
  assert.ok(doc.includes('按下「重新載入」後，主程式不等寫入結果，先嘗試更新網址，再前往這次的目的地。能否到達、是否存成新的安全點，仍要看載入和提交的結果。'));
  for (const promised of ['不管那筆寫入有沒有成功', '安全點也是那個場景', '安全點永遠是', '照原本的流程進場或顯示提交失敗']) assert.ok(!doc.includes(promised), `不能再保證「${promised}」`);
  assert.ok(!doc.includes('一定會正式進場'), '不能說開始寫就一定進場');
  assert.ok(!doc.includes('照順序執行'), '文件不能再說等著的請求會照順序執行');
  // 沒有按「重新載入」、只是繼續等的那一句，也要分成功和失敗
  assert.ok(doc.includes('寫完提示收掉：寫成功，正在寫的那一個正式進場並回 `true`；寫失敗，它回 `false`、沒有正式進場。等著的請求有好幾個時，由最後一個接手嘗試，前面的不會執行'));
});

test('介面文件：寫安全點太久那一條說明舊場景排著還沒開始的寫入在卸載之後也可能回 revoked', OPTS, () => {
  const doc = readFileSync(new URL('../INTERFACE.md', import.meta.url), 'utf8');
  const line = doc.split(/\r?\n/).find((l) => l.startsWith('- **寫安全點太久**'));
  assert.ok(line, '找得到那一條');
  assert.ok(line.includes('舊場景已經排進去、但還沒開始做的寫入，在場景卸載之後輪到時，也可能回 `revoked`，那一筆就不會寫進去'));
});
