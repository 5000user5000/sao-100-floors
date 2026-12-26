// 卸載之後的兩件收尾：診斷紀錄分清楚「收完了」「這次掛載自己逾時」「因為別處逾時而不再等它」；
// 解除函式回傳被拒絕的 Promise 時，在呼叫的當下接住、記一筆警告，不留下沒人接的拒絕。
// 存檔用真的共用存檔模組接記憶體後端；計時器、時鐘都是假的，由測試決定先後。不開瀏覽器。
// 執行：node --test docs/shared/shell/tests/unmount-followups.test.mjs

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTravelController } from '../travel.js';
import { createScope } from '../scope.js';
import { createSaveService } from '../services/save.js';
import { memoryAdapter } from '../../aincrad-save/save.js';

const OPTS = { timeout: 3000 };
const TICK = 250;
const HALT_TICK = 13; // 卸載期限：第 12 拍累計到、第 13 拍才判

const flush = () => new Promise((r) => setImmediate(r));
const never = () => new Promise(() => {});

function gate() {
  let open;
  let arrive;
  const opened = new Promise((r) => { open = r; });
  const entered = new Promise((r) => { arrive = r; });
  return { entered, open: () => open(), pass: async () => { arrive(); await opened; } };
}

// 假的計時器：只有手動觸發才會到。fire(ms) 觸發等待時間是 ms 的全部；fireNth(ms, n) 只觸發其中第 n 個
function fakeTimers() {
  const t = { list: [], next: 1 };
  t.setTimer = (fn, ms) => { const id = t.next++; t.list.push({ id, fn, ms }); return id; };
  t.clearTimer = (id) => { t.list = t.list.filter((x) => x.id !== id); };
  t.fire = (ms) => {
    const due = t.list.filter((x) => x.ms === ms);
    t.list = t.list.filter((x) => x.ms !== ms);
    for (const x of due) x.fn();
  };
  t.fireNth = (ms, n) => {
    const due = t.list.filter((x) => x.ms === ms)[n];
    t.list = t.list.filter((x) => x !== due);
    due?.fn();
  };
  t.ticksPending = () => t.list.filter((x) => x.ms === TICK).length;
  return t;
}

const services = [];
after(() => { for (const s of services) s.close(); });

// 一個第 80 層，場景自己登記：add(id, { onLoad, onMount, unmount })；onLoad、onMount 每次載入、掛載都會叫，可以用閘門卡住
function makeWorld({ controllerOptions = {} } = {}) {
  const backend = memoryAdapter();
  const timers = fakeTimers();
  const clock = { t: 0 };
  const log = { info(...args) { this.infos.push(args.join(' ')); }, warn(...args) { this.warns.push(args.join(' ')); }, error() {}, timings: [], infos: [], warns: [] };
  const save = createSaveService({ adapter: { map: backend.map, read: backend.read, async update(fn, key = 'main') { const out = fn(backend.map.get(key) ?? null); for (const [k, v] of out?.puts || []) backend.map.set(k, v); return out?.result; } }, handle: () => 'Tester', log });
  services.push(save);
  const input = { owner: 'boot', setOwner(next) { this.owner = next; }, bindCanvas: () => () => {}, attachDocument: () => () => {} };
  // ui.log 照順序記下和過場畫面有關的呼叫：splash、hide、clear、error
  const ui = {
    errors: [], toasts: [], log: [],
    toast(text) { this.toasts.push(text); },
    splash(text) { this.log.push(`splash:${text}`); },
    hideSplash() { this.log.push('hide'); },
    clearError() { this.log.push('clear'); },
    closeMenu() {},
    error(text, actions) { this.log.push(`error:${text}`); this.errors.push({ text, actions, owner: input.owner }); },
  };
  const env = {
    urls: [], opened: [], reloads: [],
    setUrl(floor, scene) { this.urls.push(`${floor}/${scene}`); },
    setTitle() {},
    createSlot: () => ({ remove() {} }),
    openUrl(url) { this.opened.push(url); },
    reload(target) { this.reloads.push(target); },
    now: () => clock.t,
    sleep: () => never(),
  };
  const settings = { get() {}, set() {}, onChange: () => () => {} };
  const stats = {};
  const probes = {};
  const scenes = {};
  const add = (id, { onLoad, onMount, unmount } = {}) => {
    const s = { loads: 0, mounts: 0, unmounts: 0 };
    stats[id] = s;
    probes[id] = { services: null, context: null };
    scenes[id] = {
      title: id,
      safe_point: id,
      load: async () => {
        s.loads += 1;
        await onLoad?.(s.loads);
        return {
          async mount(slot, svc, context) {
            s.mounts += 1;
            probes[id].services = svc;
            probes[id].context = context;
            await onMount?.(svc, context, s.mounts);
            return {
              focus() {},
              unmount() { s.unmounts += 1; return unmount ? unmount(context) : context.scope.close(); },
            };
          },
        };
      },
    };
  };
  const FLOORS = { 80: { floor: 80, title: '測試層', entry: 'town', scenes } };
  const resolveDestination = (floor, sceneId) => {
    const def = FLOORS[floor];
    if (!def) return null;
    if (sceneId === undefined || sceneId === null) return { floor: Number(floor), scene: def.entry };
    return Object.hasOwn(def.scenes, sceneId) ? { floor: Number(floor), scene: sceneId } : null;
  };
  const controller = createTravelController({
    host: { append() {} },
    ui, input, save, log, env, createScope,
    frame: { onFrame: () => () => {} }, settings, session: {},
    registry: { FLOORS, resolveDestination },
    legacyUrlFor: (floor) => `legacy/${floor}`,
    setTimer: timers.setTimer, clearTimer: timers.clearTimer,
    ...controllerOptions,
  });
  const where = () => controller.current && `${controller.current.floor}/${controller.current.scene}`;
  return { controller, ui, env, log, input, settings, stats, probes, timers, clock, add, where };
}

// 走 n 拍卸載期限的節拍
async function ticks(w, n = 1) {
  for (let i = 0; i < n; i++) { w.clock.t += TICK; w.timers.fire(TICK); await flush(); }
}
const slowTimers = (w, ms = SLOW_MS) => w.timers.list.filter((x) => x.ms === ms);
const lastScreen = (w) => w.ui.errors.at(-1);
const pressOf = (screen, label) => screen.actions.find(([l]) => l === label)?.[1];
const labelsOf = (screen) => screen.actions.map(([l]) => l);
const SPLASH_TOWN = '前往 80F town…';

// 場景在 load() 或 mount() 裡等閘門：回傳兩個閘門
function slowScene(w, id, { load = false, mount = true, first = true } = {}) {
  const gl = gate();
  const gm = gate();
  w.add(id, {
    onLoad: (n) => (load && (!first || n === 1) ? gl.pass() : undefined),
    onMount: (svc, ctx, n) => (mount && (!first || n === 1) ? gm.pass() : undefined),
  });
  return { gl, gm };
}

const infoAbout = (w, re) => w.log.infos.filter((m) => re.test(m));

// 誰在哪裡逾時：a 是被取代、之後才回來的實例（補卸載一直不完成）；b 是目前場景（換層時它的 unmount() 一直不完成）
// 先讓 a 的補卸載開始，走 head 拍之後，才輪到 b 被收
async function twoMounts({ head = 3 } = {}) {
  const w = makeWorld();
  const ga = gate();
  const gb = gate();
  w.add('a', { onMount: () => ga.pass(), unmount: never });
  w.add('b', { unmount: never });
  w.add('c');
  void w.controller.travel(80, 'a'); // a 掛載中
  await ga.entered;
  assert.equal(await w.controller.travel(80, 'b'), true); // 取代 a；b 進場，它的 unmount() 一直不完成
  void gb;
  ga.open(); // a 晚回來：補卸載，一直不完成
  await flush();
  await ticks(w, head);
  return w;
}

// ══ 一、診斷紀錄分清楚三種 ══

test('補卸載先逾時、還卡著的主卸載被一併放行：紀錄說別處逾時而不再等它，不說「已卸載」', OPTS, async () => {
  const w = await twoMounts();
  const toC = w.controller.travel(80, 'c'); // 收 b：b 的 unmount() 一直不完成
  await flush();
  await ticks(w, HALT_TICK - 3); // a 到期限的那一拍（比 b 早開始）
  assert.equal(await toC, false);
  assert.equal(w.controller.lastTravel.status, 'halted');
  assert.equal(infoAbout(w, /已卸載 80F\/b/).length, 0, '沒有收完的不能記成「已卸載」');
  assert.equal(infoAbout(w, /80F\/b.*別處.*不再等它/).length, 1, '記一筆：因為別處逾時而不再等它');
  assert.equal(infoAbout(w, /80F\/b.*超過期限，不再等它/).length, 0, 'b 自己沒有逾時，不說它自己超過期限');
  assert.equal(w.controller.lastUnmount.from, '80/b');
  assert.notEqual(w.controller.lastUnmount.timedOut, true, 'b 自己沒有逾時');
  assert.equal(w.controller.lastUnmount.released, true);
});

test('這次掛載自己逾時（比別的掛載先）：紀錄照舊說超過期限、不再等它', OPTS, async () => {
  const w = makeWorld();
  w.add('b', { unmount: never });
  w.add('c');
  assert.equal(await w.controller.travel(80, 'b'), true);
  const toC = w.controller.travel(80, 'c');
  await flush();
  await ticks(w, HALT_TICK);
  assert.equal(await toC, false);
  assert.equal(infoAbout(w, /80F\/b.*超過期限，不再等它/).length, 1);
  assert.equal(infoAbout(w, /已卸載 80F\/b/).length, 0);
  assert.equal(w.controller.lastUnmount.timedOut, true);
  assert.notEqual(w.controller.lastUnmount.released, true);
});

test('三個掛載：兩個補卸載卡著（一個先、一個後）、目前場景的主卸載夾在中間，先到期限的是第一個補卸載：目前場景記別處逾時', OPTS, async () => {
  const w = makeWorld();
  const g1 = gate();
  const g2 = gate();
  w.add('a1', { onMount: () => g1.pass(), unmount: never });
  w.add('a2', { onMount: () => g2.pass(), unmount: never });
  w.add('b', { unmount: never });
  w.add('c');
  void w.controller.travel(80, 'a1');
  await g1.entered;
  void w.controller.travel(80, 'a2'); // 取代 a1
  await g2.entered;
  assert.equal(await w.controller.travel(80, 'b'), true); // 取代 a2；b 進場
  g1.open(); // a1 晚回來，補卸載開始
  await flush();
  await ticks(w, 3);
  const toC = w.controller.travel(80, 'c'); // 收 b
  await flush();
  await ticks(w, 2);
  g2.open(); // a2 也晚回來，補卸載開始（比 b 晚）
  await flush();
  await ticks(w, HALT_TICK - 5); // a1 到期限
  assert.equal(await toC, false);
  assert.equal(w.controller.lastTravel.status, 'halted');
  assert.equal(infoAbout(w, /已卸載 80F\/b/).length, 0);
  assert.equal(infoAbout(w, /80F\/b.*別處.*不再等它/).length, 1);
  assert.equal(w.stats.a2.unmounts, 1, 'a2 的補卸載照樣只做一次');
});

test('對照：沒有任何逾時，主卸載真的收完：照舊記「已卸載」，清理錯誤的數字也在', OPTS, async () => {
  const w = makeWorld();
  w.add('b');
  w.add('c');
  assert.equal(await w.controller.travel(80, 'b'), true);
  assert.equal(await w.controller.travel(80, 'c'), true);
  assert.equal(infoAbout(w, /已卸載 80F\/b（\d+ ms，清理錯誤 0）/).length, 1);
  assert.equal(infoAbout(w, /不再等它/).length, 0);
  assert.notEqual(w.controller.lastUnmount.timedOut, true);
  assert.notEqual(w.controller.lastUnmount.released, true);
});

// ══ 二、解除函式回傳被拒絕的 Promise：當下接住，記警告，不留下沒人接的拒絕 ══

// 抓這一段時間內沒人接的拒絕（讓出兩次事件迴圈才算，node 在微任務之後才通報）
async function watchUnhandled(run) {
  const seen = [];
  const on = (reason) => { seen.push(reason); };
  process.on('unhandledRejection', on);
  try { await run(); await flush(); await flush(); } finally { process.off('unhandledRejection', on); }
  return seen;
}

test('場景自己先解除：解除函式回傳被拒絕的 Promise，沒有沒人接的拒絕，記一筆警告；交給場景的那一份不回傳東西', OPTS, async () => {
  const w = makeWorld();
  w.settings.onChange = () => () => Promise.reject(new Error('解除失敗（場景先解除）'));
  let off;
  let returned = 'unset';
  w.add('town', { onMount: async (svc) => { off = svc.settings.onChange(() => {}); } });
  const seen = await watchUnhandled(async () => {
    assert.equal(await w.controller.travel(80, 'town'), true);
    returned = off();
    await flush();
  });
  assert.deepEqual(seen, [], '沒有沒人接的拒絕');
  assert.equal(returned, undefined, '交給場景的那一份不回傳東西');
  assert.equal(w.log.warns.filter((m) => /解除函式回傳的 Promise 被拒絕/.test(m)).length, 1, '記一筆警告');
});

test('scope 先執行（場景沒有自己解除）：解除函式回傳被拒絕的 Promise，沒有沒人接的拒絕，記一筆警告', OPTS, async () => {
  const w = makeWorld();
  w.settings.onChange = () => () => Promise.reject(new Error('解除失敗（scope 先執行）'));
  w.add('town', { onMount: async (svc) => { svc.settings.onChange(() => {}); } });
  w.add('arena');
  const seen = await watchUnhandled(async () => {
    assert.equal(await w.controller.travel(80, 'town'), true);
    assert.equal(await w.controller.travel(80, 'arena'), true);
  });
  assert.deepEqual(seen, [], '沒有沒人接的拒絕');
  assert.equal(w.log.warns.filter((m) => /解除函式回傳的 Promise 被拒絕/.test(m)).length, 1, '記一筆警告');
});

test('解除只做一次：場景先解除之後 scope 再叫也不重複記警告', OPTS, async () => {
  const w = makeWorld();
  w.settings.onChange = () => () => Promise.reject(new Error('解除失敗'));
  let off;
  w.add('town', { onMount: async (svc) => { off = svc.settings.onChange(() => {}); } });
  w.add('arena');
  const seen = await watchUnhandled(async () => {
    await w.controller.travel(80, 'town');
    off();
    off();
    await w.controller.travel(80, 'arena');
  });
  assert.deepEqual(seen, []);
  assert.equal(w.log.warns.filter((m) => /解除函式回傳的 Promise 被拒絕/.test(m)).length, 1);
});

test('對照：解除函式回傳一個永遠不完成的 Promise：scope 沒有多等它，正常卸載照樣結束', OPTS, async () => {
  const w = makeWorld();
  w.settings.onChange = () => () => never();
  w.add('town');
  w.add('plain', { onMount: async (svc) => { svc.settings.onChange(() => {}); } });
  await w.controller.travel(80, 'plain');
  assert.equal(await Promise.race([w.controller.travel(80, 'town'), new Promise((r) => setTimeout(() => r('卡住'), 300))]), true);
});

// ══ 三、介面文件 ══

test('介面文件：解除函式回傳被拒絕的 Promise 時當下接住、記警告；交給場景和 scope 的那一份不回傳東西', () => {
  const doc = readFileSync(new URL('../INTERFACE.md', import.meta.url), 'utf8');
  const line = doc.split('\n').find((l) => l.startsWith('- 這一頁停下來、或某一次掛載的卸載超過期限時'));
  assert.ok(line, '找不到這一條');
  assert.ok(line.includes('解除函式回傳的 Promise 如果被拒絕，主程式在呼叫的當下接住、記一筆警告；交給場景和 `scope` 的那一份不回傳東西，`scope` 不會等它'));
});
