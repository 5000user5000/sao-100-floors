// 還沒正式進場的場景互相要求換層：一串要求要有終點。
//   一、travel.request 排換層的計時器可以由外面換掉（測試自己決定排好的那一筆什麼時候送到）
//   二、轉交的規則：同一串裡，場景還沒正式進場時提出的換層要求，不能去這一串已經要求過的目的地
// 這些測試驗的是「會不會停」：規則壞掉的時候場景會一直互相要求，所以每一格的上限都寫在送要求的迴圈裡，
// 不寫在場景裡；到了上限就算「沒有自己停」，測試照樣跑得完。
// 用假的存檔後端，不開瀏覽器。
// 執行：node --test --test-timeout=20000 docs/shared/shell/tests/relay.test.mjs

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTravelController, createShellEntries } from '../travel.js';
import { createScope } from '../scope.js';
import { createSaveService } from '../services/save.js';
import { memoryAdapter } from '../../aincrad-save/save.js';

const OPTS = { timeout: 15000 };

// 讓流程停在某一步：entered 表示已經走到這裡，open() 放行，fail() 讓它在這裡丟錯
function gate() {
  let open;
  let fail;
  let arrive;
  const opened = new Promise((res, rej) => { open = res; fail = rej; });
  opened.catch(() => {});
  const entered = new Promise((r) => { arrive = r; });
  return { entered, open: () => open(), fail: (err) => fail(err ?? new Error('刻意失敗')), pass: async () => { arrive(); await opened; } };
}

const flush = async (n = 4) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setImmediate(r)); };

// 存檔後端：真的 memoryAdapter 外面包一層。beforeWrite(next) 可以讓寫入停在某一步，丟錯代表寫入被拒
const sceneInDoc = (doc) => doc?.progression?.resume?.scene;
function fakeBackend() {
  const base = memoryAdapter();
  const a = {
    map: base.map,
    beforeWrite: null,
    writes: [], // 寫進去的每一筆，記當時的續玩場景
    read: base.read,
    get doc() { const raw = base.map.get('main'); return raw ? JSON.parse(raw) : null; },
    async update(fn, key = 'main') {
      const out = fn(base.map.get(key) ?? null);
      const put = out?.puts?.find(([k]) => k === 'main');
      if (put) {
        try { await a.beforeWrite?.(JSON.parse(put[1])); } catch (err) { return { ok: false, status: 'rejected', reason: err.message }; }
      }
      for (const [k, v] of out?.puts || []) base.map.set(k, v);
      if (put) a.writes.push(sceneInDoc(JSON.parse(put[1])));
      return out?.result;
    },
  };
  return a;
}

const services = [];
after(() => { for (const s of services) s.close(); });

// 一個第 80 層（還有一個描述檔檢查不過的第 81 層），場景自己登記：
//   add(id, { onLoad, onMount(svc, context, slot, n), instance, status })
//   n 是這個場景第幾次掛載（從 1 起）。services.travel.request 排的那一筆進 queue，由測試決定什麼時候送到
function relayWorld({ withDefer = true } = {}) {
  const backend = fakeBackend();
  const queue = [];
  const jobs = [];
  const log = {
    info() {}, warn(...args) { this.warns.push(args.map(String).join(' ')); }, error() {},
    timings: [], warns: [],
  };
  const save = createSaveService({ adapter: backend, handle: () => 'Tester', log });
  services.push(save);
  const events = [];
  const ui = {
    errors: [],
    toasts: [],
    actions: [],
    screen: { visible: false, text: '', buttons: [], ring: true },
    toast(text) { this.toasts.push(text); },
    splash(text) { this.actions = []; this.screen = { visible: true, text, buttons: [], ring: this.screen.ring }; },
    hideSplash() { this.screen = { ...this.screen, visible: false }; },
    clearError() { this.screen = { ...this.screen, ring: true }; },
    error(text, actions) { this.errors.push({ text, actions }); this.actions = actions; this.screen = { visible: true, text, buttons: actions.map(([label]) => label), ring: false }; },
    closeMenu() {},
    // 按畫面上現在那一顆
    press(label) { const hit = this.actions.find(([l]) => l === label); if (!hit) throw new Error(`畫面上沒有「${label}」`); return hit[1](); },
  };
  const input = { owner: 'boot', setOwner(next) { this.owner = next; events.push(`owner:${next}`); } };
  const env = {
    urls: [],
    setUrl(floor, scene) { this.urls.push(`${floor}/${scene}`); },
    setTitle() {},
    createSlot: () => ({ removed: false, remove() { this.removed = true; } }),
    openUrl() {},
    reload() {},
    now: () => 0,
    sleep: () => new Promise(() => {}),
  };
  const stats = {};
  const probes = {};
  const scenes = {};
  const mountRecs = []; // 每一份掛載一筆：哪個場景、第幾次、有沒有丟錯、卸載了幾次
  const add = (id, { onLoad, onMount, instance = {}, status } = {}) => {
    const s = { mounts: 0, unmounts: 0, thrown: 0 };
    stats[id] = s;
    probes[id] = { services: null };
    scenes[id] = {
      title: id,
      safe_point: id,
      load: async () => {
        await onLoad?.();
        return {
          async mount(slot, svc, context) {
            s.mounts += 1;
            const n = s.mounts;
            const rec = { id, n, thrown: false, unmounts: 0 };
            mountRecs.push(rec);
            probes[id].services = svc;
            try { await onMount?.(svc, context, slot, n); } catch (err) { s.thrown += 1; rec.thrown = true; throw err; }
            const members = {};
            for (const key of Object.keys(instance)) {
              const value = instance[key];
              members[key] = typeof value === 'function' ? (...args) => value.apply(members, [svc, context, ...args]) : value;
            }
            return {
              ...(status ? { status } : {}),
              focus() {},
              ...members,
              async unmount() { s.unmounts += 1; rec.unmounts += 1; return context.scope.close(); },
            };
          },
        };
      },
    };
  };
  const FLOORS = {
    80: { floor: 80, title: '測試層', entry: 'A', scenes },
    81: { floor: 81, title: '壞描述檔', entry: 'X', scenes: { X: { title: 'X', safe_point: 'x', load: async () => ({}) } } },
  };
  const resolveDestination = (floor, sceneId) => {
    if (typeof floor !== 'number' && typeof floor !== 'string') return null;
    if (sceneId !== undefined && sceneId !== null && typeof sceneId !== 'string') return null;
    const def = FLOORS[floor];
    if (!def) return null;
    if (sceneId === undefined || sceneId === null) return { floor: Number(floor), scene: def.entry };
    return Object.hasOwn(def.scenes, sceneId) ? { floor: Number(floor), scene: sceneId } : null;
  };
  const checkFloorEntry = (def) => (def.floor === 81 ? { ok: false, code: 'bad-entry', detail: '壞', message: '這一層的描述檔有問題' } : { ok: true, shared: {} });
  const controller = createTravelController({
    host: { append() {} },
    ui, input, save, log, env, createScope,
    frame: { onFrame: () => () => {} }, settings: { get() {}, set() {}, onChange: () => () => {} }, session: {},
    registry: { FLOORS, resolveDestination },
    legacyUrlFor: (floor) => `legacy/${floor}`,
    checkFloorEntry, availableServices: [],
    ...(withDefer ? { deferRequest: (fn) => { queue.push(fn); } } : {}),
  });
  const entries = createShellEntries({ controller, input, ui, buildMenuState: () => ({}), log });
  const where = () => controller.current && `${controller.current.floor}/${controller.current.scene}`;
  const watch = (promise) => { const box = { value: 'pending' }; promise.then((v) => { box.value = v; }, (e) => { box.value = `threw:${e?.message}`; }); return box; };
  // 送出排著的第一筆 travel.request，不等它那一趟（記下它的 Promise 狀態）
  const deliver = async () => {
    if (!queue.length) return false;
    const fn = queue.shift();
    jobs.push(watch(Promise.resolve().then(fn)));
    await flush();
    return true;
  };
  const totalMounts = () => Object.values(stats).reduce((n, s) => n + s.mounts, 0);
  // 現在這一頁停在哪一種樣子：場景可以操作、有按鈕的畫面、還是只有過場
  const rest = () => {
    if (input.owner === 'scene' && controller.current) return `場景 ${controller.current.scene} 可以操作`;
    if (ui.screen.visible && ui.screen.buttons.length) return `有按鈕的畫面：${ui.screen.buttons.join('／')}`;
    if (ui.screen.visible) return `只有過場文字「${ui.screen.text}」，沒有按鈕`;
    return `沒有畫面，操作權 ${input.owner}`;
  };
  const mountsOf = () => Object.fromEntries(Object.entries(stats).filter(([, s]) => s.mounts).map(([k, s]) => [k, s.mounts]));
  return { controller, entries, backend, save, ui, input, env, log, stats, probes, events, add, where, queue, jobs, watch, deliver, totalMounts, rest, mountsOf, mountRecs };
}

// ── 一、travel.request 排換層的計時器可以由外面換掉 ──

test('deferRequest：services.travel.request 排的那一筆交給外面的函式，外面決定什麼時候送到', OPTS, async () => {
  const w = relayWorld();
  w.add('A');
  w.add('B');
  await w.controller.travel(80, 'A');
  assert.equal(w.probes.A.services.travel.request(80, 'B'), true);
  await flush();
  assert.equal(w.queue.length, 1, '排好的那一筆在外面手上');
  assert.equal(w.stats.B.mounts, 0, '外面還沒送，B 沒有掛載');
  await w.deliver();
  await flush();
  assert.equal(w.where(), '80/B');
});

test('沒給 deferRequest：照原本，services.travel.request 排的那一筆自己會送到', OPTS, async () => {
  const w = relayWorld({ withDefer: false });
  w.add('A');
  w.add('B');
  await w.controller.travel(80, 'A');
  assert.equal(w.probes.A.services.travel.request(80, 'B'), true);
  for (let i = 0; i < 20 && w.where() !== '80/B'; i += 1) await new Promise((r) => setTimeout(r, 10));
  assert.equal(w.where(), '80/B');
});

// ── 二、轉交的規則 ──
// 一串：從外面的入口或已經正式進場的場景要求的那一趟開始。還沒正式進場的掛載提出的要求（轉交）和自動回退，都接在同一串後面。
// 規則：同一串裡，場景還沒正式進場時提出的換層要求，不能去這一串已經要求過的目的地；travel.request 當場回 false，記警告，
// 不佔「同一次掛載同時只受理一個」的那一格，場景照常掛載完成。

const CAP = 12; // 測試自己的上限：送了這麼多筆要求還有要求排著，就算「沒有自己停」

// 送排著的要求，一次一筆，直到沒有或到上限。上限寫在這裡，不寫在場景裡
async function drive(w, each) {
  let n = 0;
  while (w.queue.length && n < CAP) { await w.deliver(); n += 1; await each?.(n); }
  return n;
}

const said = (asked) => asked.map((a) => `${a.from}→${a.to}:${a.ok}`);

// 起點：A 已經進場、可以操作
async function startWorld(setup) {
  const w = relayWorld();
  w.add('A');
  w.add('C');
  const held = []; // 每一次掛載停住的地方
  const asked = [];
  setup(w, held, asked);
  await w.controller.travel(80, 'A');
  await flush();
  return { w, held, asked };
}

// 場景 id 在掛載時要求去 next(n)，然後照 how 結束：
// 'late-fail'／'late-ok' 先停住等放行；'early-fail' 讓一個微任務就丟錯；'fast-ok' 馬上回來
function relayScene(w, held, id, next, how, asked) {
  w.add(id, {
    onMount: async (svc, _context, _slot, n) => {
      const to = typeof next === 'function' ? next(n) : next;
      if (to) asked.push({ from: id, to, ok: svc.travel.request(80, to) });
      if (how === 'early-fail') { await null; throw new Error(`${id} 掛載失敗`); }
      if (how === 'fast-ok') return;
      const g = gate();
      held.push(g);
      await g.pass();
      if (how === 'late-fail') throw new Error(`${id} 掛載失敗`);
    },
  });
}

// 放掉每一份停著的掛載（失敗的讓它丟錯），把剩下排著的要求送完
async function release(w, held, how) {
  for (const g of held.splice(0)) (how === 'late-fail' ? g.fail(new Error('掛載失敗')) : g.open());
  await flush();
  await drive(w);
  await flush();
}

// 按每一份掛載檢查卸載：掛載成功的每一份，除了目前場景最後那一份，都卸載一次，而且只有一次。回傳有問題的說明
function unmountProblems(w) {
  const problems = [];
  const currentId = w.controller.current?.scene;
  for (const id of Object.keys(w.stats)) {
    const recs = w.mountRecs.filter((r) => r.id === id && !r.thrown);
    recs.forEach((r, i) => {
      const want = id === currentId && i === recs.length - 1 ? 0 : 1;
      if (r.unmounts !== want) problems.push(`${id} 第 ${r.n} 次掛載卸載了 ${r.unmounts} 次（應該 ${want} 次）`);
    });
  }
  return problems;
}

// 這一串停下來之後，每一格都要過的檢查
// starts：除了門那一趟之外，從外面的入口另外開的串數（它們的目的地也算要求過的）
function checkEnded(w, { asked, ended, first, starts = 0 }) {
  assert.ok(ended, `自己停下來，沒有碰到測試的上限（還有 ${w.queue.length} 筆排著，掛了 ${w.totalMounts()} 份 ${JSON.stringify(w.mountsOf())}）`);
  assert.match(w.rest(), /^(場景 .* 可以操作|有按鈕的畫面)/, '停在有場景拿到操作，或畫面上有按鈕');
  const accepted = asked.filter((a) => a.ok).length;
  const fallbacks = w.ui.toasts.filter((t) => t.includes('回到上一個安全點')).length;
  assert.ok(w.totalMounts() - 1 <= starts + 1 + accepted + fallbacks, `掛載的份數 ${w.totalMounts() - 1} 不超過要求過的目的地數 ${starts + 1 + accepted} 加回退次數 ${fallbacks}`);
  assert.deepEqual(unmountProblems(w), [], '每一份掛載成功的，除了目前場景，都卸載一次');
  assert.equal(sceneInDoc(w.backend.doc) ?? null, w.controller.lastGood?.scene ?? null, '存檔裡的安全點等於最後成功的場景');
  for (const box of [...w.jobs, ...(first ? [first] : [])]) assert.notEqual(box.value, 'pending', '每一趟換層的 Promise 都結束了');
}

// 一串的結果：照期望核對
function checkCell(w, res, expected) {
  checkEnded(w, res);
  assert.deepEqual(said(res.asked), expected.asked, '每一次 travel.request 的回答');
  assert.equal(w.rest(), `場景 ${expected.scene} 可以操作`);
  assert.equal(sceneInDoc(w.backend.doc), expected.safe, '安全點');
  if (expected.mounts) assert.deepEqual(w.mountsOf(), expected.mounts, '各場景掛載的份數');
  if (expected.writes) assert.deepEqual(w.backend.writes, expected.writes, '寫安全點的順序');
}

// 每一份掛載都很快，但寫安全點要等放行：要求送到的時候，來源正在寫
async function commitChain(pairs) {
  const commits = [];
  const ids = new Set(pairs.map(([id]) => id));
  const { w, asked } = await startWorld((world, held, list) => { for (const [id, to] of pairs) relayScene(world, held, id, to, 'fast-ok', list); });
  w.backend.beforeWrite = async (next) => { if (ids.has(sceneInDoc(next))) { const g = gate(); commits.push(g); await g.pass(); } };
  w.probes.A.services.travel.request(80, 'B');
  let opened = 0;
  await drive(w, async (n) => {
    if (n < 2) return;
    if (opened < commits.length) { commits[opened] .open(); opened += 1; await flush(); }
  });
  w.backend.beforeWrite = null;
  while (opened < commits.length) { commits[opened].open(); opened += 1; }
  await flush();
  await drive(w);
  await flush();
  return { w, asked, ended: w.queue.length === 0 };
}

async function chain(pairs, how) {
  if (how === 'commit') return commitChain(pairs);
  const { w, held, asked } = await startWorld((world, h, list) => { for (const [id, to] of pairs) relayScene(world, h, id, to, how, list); });
  w.probes.A.services.travel.request(80, 'B'); // 玩家在 A 走進門
  await drive(w);
  await release(w, held, how);
  return { w, asked, ended: w.queue.length === 0 && held.length === 0 };
}

const SHAPES = {
  自指: [['B', 'B']],
  互指: [['B', 'D'], ['D', 'B']],
  三個一圈: [['B', 'D'], ['D', 'E'], ['E', 'B']],
};
const HOWS = { 早失敗: 'early-fail', 遲失敗: 'late-fail', '不失敗，比排好的要求慢': 'late-ok', '不失敗，很快': 'fast-ok', 寫安全點途中才送到: 'commit' };

// 15 格：形狀 × 時序。失敗的，回退到 A 可以操作；不失敗的，這一串最後一個目的地進場，可以操作
const CELLS = {
  自指: {
    早失敗: { asked: ['B→B:false'], scene: 'A', safe: 'A', mounts: { A: 2, B: 1 } },
    遲失敗: { asked: ['B→B:false'], scene: 'A', safe: 'A', mounts: { A: 2, B: 1 } },
    '不失敗，比排好的要求慢': { asked: ['B→B:false'], scene: 'B', safe: 'B', mounts: { A: 1, B: 1 } },
    '不失敗，很快': { asked: ['B→B:false'], scene: 'B', safe: 'B', mounts: { A: 1, B: 1 }, writes: ['A', 'B'] },
    寫安全點途中才送到: { asked: ['B→B:false'], scene: 'B', safe: 'B', mounts: { A: 1, B: 1 }, writes: ['A', 'B'] },
  },
  互指: {
    早失敗: { asked: ['B→D:true'], scene: 'A', safe: 'A', mounts: { A: 2, B: 1 } },
    遲失敗: { asked: ['B→D:true', 'D→B:false'], scene: 'A', safe: 'A', mounts: { A: 2, B: 1, D: 1 } },
    '不失敗，比排好的要求慢': { asked: ['B→D:true', 'D→B:false'], scene: 'D', safe: 'D', mounts: { A: 1, B: 1, D: 1 }, writes: ['A', 'D'] },
    '不失敗，很快': { asked: ['B→D:true', 'D→B:false'], scene: 'D', safe: 'D', mounts: { A: 1, B: 1, D: 1 }, writes: ['A', 'B', 'D'] },
    寫安全點途中才送到: { asked: ['B→D:true', 'D→B:false'], scene: 'D', safe: 'D', mounts: { A: 1, B: 1, D: 1 }, writes: ['A', 'B', 'D'] },
  },
  三個一圈: {
    早失敗: { asked: ['B→D:true'], scene: 'A', safe: 'A', mounts: { A: 2, B: 1 } },
    遲失敗: { asked: ['B→D:true', 'D→E:true', 'E→B:false'], scene: 'A', safe: 'A', mounts: { A: 2, B: 1, D: 1, E: 1 } },
    '不失敗，比排好的要求慢': { asked: ['B→D:true', 'D→E:true', 'E→B:false'], scene: 'E', safe: 'E', mounts: { A: 1, B: 1, D: 1, E: 1 }, writes: ['A', 'E'] },
    '不失敗，很快': { asked: ['B→D:true', 'D→E:true', 'E→B:false'], scene: 'E', safe: 'E', mounts: { A: 1, B: 1, D: 1, E: 1 }, writes: ['A', 'B', 'D', 'E'] },
    寫安全點途中才送到: { asked: ['B→D:true', 'D→E:true', 'E→B:false'], scene: 'E', safe: 'E', mounts: { A: 1, B: 1, D: 1, E: 1 }, writes: ['A', 'B', 'D', 'E'] },
  },
};

for (const [shape, pairs] of Object.entries(SHAPES)) {
  for (const [timing, how] of Object.entries(HOWS)) {
    test(`一串有終點：${shape}｜${timing}`, OPTS, async () => {
      const res = await chain(pairs, how);
      checkCell(res.w, res, CELLS[shape][timing]);
      if (shape !== '三個一圈' || how !== 'early-fail') {
        if (CELLS[shape][timing].asked.some((a) => a.endsWith(':false'))) {
          assert.ok(res.w.log.warns.some((m) => m.includes('這一串已經要求過的目的地')), '被拒的那一次記了警告');
        }
      }
    });
  }
}

// ── 要保留的 7 格 ──

test('保留：單向，B 掛載時轉去 D，D 正常：到 D，B 沒有寫安全點', OPTS, async () => {
  const res = await chain([['B', 'D'], ['D', null]], 'late-ok');
  checkCell(res.w, res, { asked: ['B→D:true'], scene: 'D', safe: 'D', mounts: { A: 1, B: 1, D: 1 }, writes: ['A', 'D'] });
});

test('保留：單向，B 掛載時轉去 D，D 失敗：回退到起點', OPTS, async () => {
  const res = await chain([['B', 'D'], ['D', null]], 'late-fail');
  checkCell(res.w, res, { asked: ['B→D:true'], scene: 'A', safe: 'A', mounts: { A: 2, B: 1, D: 1 }, writes: ['A', 'A'] });
});

test('保留：單向三段，B → D → E：到 E', OPTS, async () => {
  const res = await chain([['B', 'D'], ['D', 'E'], ['E', null]], 'late-ok');
  checkCell(res.w, res, { asked: ['B→D:true', 'D→E:true'], scene: 'E', safe: 'E', mounts: { A: 1, B: 1, D: 1, E: 1 }, writes: ['A', 'E'] });
});

test('保留：轉交途中，玩家從別的入口要求去 C：到 C，排著的轉交被丟掉，舊的目的地沒有掛載', OPTS, async () => {
  const { w, held, asked } = await startWorld((world, h, list) => { relayScene(world, h, 'B', 'D', 'late-ok', list); relayScene(world, h, 'D', null, 'late-ok', list); });
  w.probes.A.services.travel.request(80, 'B'); // 玩家在 A 走進門
  await w.deliver(); // 只送第一筆：B 開始掛載（停住），掛載時排了一筆轉去 D
  assert.equal(w.queue.length, 1, '還排著一筆轉交');
  assert.equal(w.stats.D.mounts, 0);
  const took = w.watch(w.entries.travel(80, 'C')); // 測試入口，等於玩家從別的入口要求：B 被取代
  await flush();
  await w.deliver(); // 這時才送舊的那一筆：它的來源已經被取代，被丟掉
  assert.equal(w.queue.length, 0);
  await release(w, held, 'late-ok');
  assert.equal(took.value, true, '從別的入口接手的那一趟成功');
  assert.equal(w.stats.D.mounts, 0, '舊的目的地沒有掛載');
  checkCell(w, { asked, ended: w.queue.length === 0, first: took, starts: 1 }, { asked: ['B→D:true'], scene: 'C', safe: 'C', mounts: { A: 1, B: 1, C: 1 }, writes: ['A', 'C'] });
});

test('保留：被拒之後改要求別處：第二筆受理', OPTS, async () => {
  const replies = [];
  const { w } = await startWorld((world) => {
    world.add('B', {
      onMount: async (svc) => {
        for (const to of ['B', 'D', 'C']) replies.push({ from: 'B', to, ok: svc.travel.request(80, to) });
        await null;
      },
    });
    world.add('D');
  });
  w.probes.A.services.travel.request(80, 'B');
  await drive(w);
  await flush();
  assert.deepEqual(said(replies), ['B→B:false', 'B→D:true', 'B→C:false'], '被拒不佔那一格，第二筆受理；已經有一筆在排，第三筆不受理');
  checkCell(w, { asked: replies, ended: w.queue.length === 0 }, { asked: ['B→B:false', 'B→D:true', 'B→C:false'], scene: 'D', safe: 'D', mounts: { A: 1, B: 1, D: 1 } });
});

test('保留：一串結束、場景可以操作之後，再要求剛才去過的地方：受理，是新的一串', OPTS, async () => {
  const { w, asked } = await startWorld((world, h, list) => { relayScene(world, h, 'B', 'D', 'fast-ok', list); relayScene(world, h, 'D', 'B', 'fast-ok', list); });
  w.probes.A.services.travel.request(80, 'B');
  await drive(w);
  assert.equal(w.rest(), '場景 D 可以操作');
  const again = w.probes.D.services.travel.request(80, 'B'); // 玩家在 D 走進門：D 已經正式進場，開新的一串
  assert.equal(again, true);
  await drive(w);
  await flush();
  assert.equal(w.queue.length, 0);
  assert.equal(w.rest(), '場景 D 可以操作');
  assert.deepEqual(said(asked), ['B→D:true', 'D→B:false', 'B→D:true', 'D→B:false']);
  assert.deepEqual(w.mountsOf(), { A: 1, B: 2, D: 2 });
});

test('保留：錯誤畫面上按「重試」是新的一串', OPTS, async () => {
  const w = relayWorld(); // 沒有可以回退的場景：從開機直接去 B
  const asked = [];
  const held = [];
  relayScene(w, held, 'B', 'D', 'late-ok', asked);
  let fails = true;
  w.add('D', { onMount: async (svc) => { asked.push({ from: 'D', to: 'B', ok: svc.travel.request(80, 'B') }); if (fails) throw new Error('D 掛載失敗'); } });
  const first = w.watch(w.entries.travel(80, 'B'));
  await flush();
  await drive(w);
  await release(w, held, 'late-ok');
  assert.equal(first.value, false);
  assert.match(w.rest(), /^有按鈕的畫面：重試/, '沒有可以回退的場景，停在有按鈕的畫面');
  fails = false;
  const retried = w.watch(w.ui.press('重試'));
  await flush();
  await drive(w);
  await release(w, held, 'late-ok');
  assert.equal(retried.value, true, '按「重試」是新的一串，受理');
  assert.deepEqual(said(asked), ['B→D:true', 'D→B:false', 'D→B:true', 'B→D:false'], '每一次 travel.request 的真正回答：重試之後 D 要求回 B 受理，B 再要求 D 被拒');
  assert.equal(w.rest(), '場景 B 可以操作');
  assert.equal(sceneInDoc(w.backend.doc), 'B');
  assert.equal(w.queue.length, 0);
});

// ── 一串的名單該清的時候要清：從別的入口開的那一趟，不帶前一串的名單 ──

test('名單：一串結束之後，玩家從測試入口再去剛才去過的場景，是新的一串，場景掛載時轉交去前一串要求過的地方受理', OPTS, async () => {
  const { w, asked } = await startWorld((world, h, list) => { relayScene(world, h, 'B', 'D', 'fast-ok', list); relayScene(world, h, 'D', 'B', 'fast-ok', list); });
  w.probes.A.services.travel.request(80, 'B');
  await drive(w);
  assert.equal(w.rest(), '場景 D 可以操作');
  assert.deepEqual(said(asked), ['B→D:true', 'D→B:false']);
  const again = w.watch(w.entries.travel(80, 'B')); // 玩家從測試入口再去 B：開新的一串，名單是空的
  await flush();
  await drive(w);
  await flush();
  assert.equal(again.value, true);
  assert.deepEqual(said(asked).slice(2), ['B→D:true', 'D→B:false'], 'B 掛載時要求去 D：前一串要求過 D，這一串沒有，受理');
  assert.equal(w.queue.length, 0);
  assert.equal(w.rest(), '場景 D 可以操作');
});

test('名單：停在錯誤畫面之後按「回到上一個場景」，是新的一串，場景掛載時轉交去前一串要求過的地方受理', OPTS, async () => {
  const asked = [];
  const { w } = await startWorld((world) => {
    world.add('B', {
      onMount: async (svc) => {
        const ok = svc.travel.request(80, 'D');
        asked.push({ from: 'B', to: 'D', ok });
        if (!ok) throw new Error('B 沒有別的地方可以去');
      },
    });
    world.add('D', { onMount: async () => { throw new Error('D 掛載失敗'); } });
  });
  const first = w.watch(w.entries.travel(80, 'B'));
  await flush();
  await drive(w);
  await flush();
  assert.deepEqual(said(asked), ['B→D:true', 'B→D:false']);
  assert.equal(w.rest(), '有按鈕的畫面：重試／開原本的單層網址／回到上一個場景');
  const dBefore = w.stats.D.mounts;
  const back = w.watch(w.ui.press('回到上一個場景')); // 回到 B：新的一串
  await flush();
  await drive(w);
  await flush();
  assert.notEqual(back.value, 'pending');
  assert.equal(said(asked)[2], 'B→D:true', '新的一串，D 不在名單上，受理');
  assert.equal(w.stats.D.mounts - dBefore, 1, 'D 又試了一次，沒有沒完沒了');
  assert.equal(w.queue.length, 0);
  assert.match(w.rest(), /^有按鈕的畫面/);
  void first;
});

// ── 和自動回退一起的 6 格 ──

test('回退：掛載時轉交到一直失敗的目的地，掛載很快：目的地試一次，回到來源可以操作', OPTS, async () => {
  const { w, asked } = await startWorld((world, h, list) => { relayScene(world, h, 'B', 'D', 'fast-ok', list); relayScene(world, h, 'D', null, 'early-fail', list); });
  const first = w.watch(w.entries.travel(80, 'B'));
  await flush();
  await drive(w);
  await flush();
  assert.equal(first.value, true);
  checkCell(w, { asked, ended: w.queue.length === 0, first }, { asked: ['B→D:true', 'B→D:false'], scene: 'B', safe: 'B', mounts: { A: 1, B: 2, D: 1 }, writes: ['A', 'B', 'B'] });
  assert.equal(w.ui.errors.length, 0, '沒有錯誤畫面');
  assert.equal(w.ui.toasts.filter((t) => t.includes('回到上一個安全點')).length, 1);
});

test('回退：純轉交的場景，被拒就丟錯：「兩件事都失敗」的畫面、三顆按鈕，目的地只試一次', OPTS, async () => {
  const asked = [];
  const { w } = await startWorld((world) => {
    world.add('B', {
      onMount: async (svc) => {
        const ok = svc.travel.request(80, 'D');
        asked.push({ from: 'B', to: 'D', ok });
        if (!ok) throw new Error('B 沒有別的地方可以去');
      },
    });
    world.add('D', { onMount: async () => { throw new Error('D 掛載失敗'); } });
  });
  const first = w.watch(w.entries.travel(80, 'B'));
  await flush();
  await drive(w);
  await flush();
  checkEnded(w, { asked, ended: w.queue.length === 0, first });
  assert.deepEqual(said(asked), ['B→D:true', 'B→D:false']);
  assert.equal(w.stats.D.mounts, 1, '目的地只試一次');
  assert.equal(w.rest(), '有按鈕的畫面：重試／開原本的單層網址／回到上一個場景');
  assert.ok(w.ui.errors.at(-1).text.includes('也失敗'), w.ui.errors.at(-1).text);
  assert.equal(w.ui.errors.length, 1);
});

test('回退：回退的那一趟在掛載時又轉交：被拒，回退的目標進場，可以操作', OPTS, async () => {
  const { w, held, asked } = await startWorld((world, h, list) => {
    relayScene(world, h, 'B', 'D', 'late-ok', list);
    relayScene(world, h, 'D', null, 'early-fail', list);
    // H 第一次掛載正常；被當成回退目標重掛時（第二次起）要求去 B
    relayScene(world, h, 'H', (n) => (n >= 2 ? 'B' : null), 'fast-ok', list);
  });
  await w.controller.travel(80, 'H'); // H 是最後成功的場景
  await flush();
  w.probes.H.services.travel.request(80, 'B'); // 玩家在 H 走進門：開新的一串
  await drive(w);
  await release(w, held, 'late-ok');
  checkCell(w, { asked, ended: w.queue.length === 0 && held.length === 0, starts: 1 }, { asked: ['B→D:true', 'H→B:false'], scene: 'H', safe: 'H', mounts: { A: 1, B: 1, D: 1, H: 2 } });
});

test('回退：正式進場之後（activate）才要求去一直失敗的目的地：和現在一樣，回退一次，再失敗停在三顆按鈕', OPTS, async () => {
  const { w, asked } = await startWorld((world, _held, list) => {
    world.add('B', { instance: { activate(svc) { list.push({ from: 'B', to: 'D', ok: svc.travel.request(80, 'D') }); } } });
    world.add('D', { onMount: async () => { throw new Error('D 掛載失敗'); } });
  });
  w.probes.A.services.travel.request(80, 'B');
  await drive(w);
  await flush();
  assert.deepEqual(said(asked), ['B→D:true', 'B→D:true'], '進場之後提出的要求不受規則限制，兩次都受理（真正的回答）');
  checkEnded(w, { asked, ended: w.queue.length === 0 });
  assert.equal(w.rest(), '有按鈕的畫面：重試／開原本的單層網址／回到上一個場景');
  assert.deepEqual(w.mountsOf(), { A: 1, B: 2, D: 2 });
  assert.equal(sceneInDoc(w.backend.doc), 'B');
});

test('回退：開始換層之前的準備就丟錯（建畫面容器丟錯），失敗收尾照樣帶著名單：回退重掛的來源再要求同一個目的地被拒', OPTS, async () => {
  const asked = [];
  const { w } = await startWorld((world) => {
    world.add('B', { onMount: async (svc) => { asked.push({ from: 'B', to: 'D', ok: svc.travel.request(80, 'D') }); } });
    world.add('D');
  });
  // 從現在起第二個畫面容器（轉交去 D 的那一趟；第一個是 B 的）建不起來：丟錯發生在掛載之前，走的是換層最外層的失敗收尾
  let slots = 0;
  const createSlot = w.env.createSlot;
  w.env.createSlot = () => { slots += 1; if (slots === 2) throw new Error('建畫面容器失敗'); return createSlot(); };
  w.probes.A.services.travel.request(80, 'B');
  await drive(w);
  await flush();
  assert.deepEqual(said(asked), ['B→D:true', 'B→D:false'], '回退重掛的 B 再要求 D：同一串要求過 D，被拒');
  assert.equal(w.stats.D.mounts, 0, 'D 一直沒有掛載');
  assert.equal(w.stats.B.mounts, 2, '回退重掛了 B');
  checkEnded(w, { asked, ended: w.queue.length === 0 });
  assert.equal(w.rest(), '場景 B 可以操作');
  assert.equal(sceneInDoc(w.backend.doc), 'B');
});

test('回退：還沒進場就轉去描述檔沒過的樓層，被擋下之後又要求一次：第二次回 false', OPTS, async () => {
  const asked = [];
  const { w, held } = await startWorld((world, h) => {
    world.add('B', {
      onMount: async (svc) => {
        asked.push({ from: 'B', to: '81', ok: svc.travel.request(81) });
        const g = gate(); h.push(g); await g.pass();
        asked.push({ from: 'B', to: '81', ok: svc.travel.request(81) }); // 被擋下之後、還沒進場，再要求一次
      },
    });
  });
  w.probes.A.services.travel.request(80, 'B');
  await drive(w, async () => {});
  await flush();
  assert.match(w.rest(), /^有按鈕的畫面：開原本的單層網址/, '被擋下的畫面蓋在過場上');
  await release(w, held, 'late-ok');
  assert.deepEqual(said(asked), ['B→81:true', 'B→81:false']);
  checkEnded(w, { asked: asked.slice(0, 1), ended: w.queue.length === 0 });
  assert.equal(w.rest(), '場景 B 可以操作');
});

// ── 三、自動回退的資格：只有從主程式這邊要求的換層成功，才恢復 ──
// 主程式這邊：選單、錯誤畫面上的按鈕（重試、回到上一個場景）、開頁、測試入口。場景自己用 services.travel.request 要求的，不算：
// 主程式分不出場景的要求是玩家走進門，還是場景自己發的。所以沒有玩家在主程式畫面上的操作時，不管中間繞過幾個場景，
// 自動回退過一次之後，失敗的那一趟沒有被更新的要求接手時，就停在有按鈕的錯誤畫面（若寫安全點被拒時已經有新要求接手，那次失敗被當成被取代，由新要求接手）。

// 送排著的要求直到沒有；每送一筆都等一下，讓場景「晚一個微任務、晚一個計時器」才發的要求也排得進來。上限寫在這個迴圈裡
async function driveSettled(w, cap) {
  let sent = 0;
  for (;;) {
    await flush();
    await new Promise((r) => setTimeout(r, 5));
    if (!w.queue.length) break;
    if (sent >= cap) break;
    await w.deliver();
    sent += 1;
  }
  return { sent, ended: w.queue.length === 0 };
}

// B 掛載時要求去 D（D 每次載入都失敗）；被拒的話，進場之後（activate 或 focus）改要求 E；E 掛載時要求回 B。
// every：B 每次進場都要求 E，不看有沒有被拒。delay：要求 E 的時機：同步、晚一個微任務、晚一個計時器
function detourWorld({ via = 'activate', every = false, delay = 'sync' } = {}) {
  const w = relayWorld();
  const tries = { D: 0 };
  const state = { wantE: false };
  w.add('A');
  const askE = () => {
    const go = () => w.probes.B.services.travel.request(80, 'E');
    if (delay === 'sync') go();
    else if (delay === 'micro') Promise.resolve().then(go);
    else setTimeout(go, 0);
  };
  w.add('B', {
    onMount: async (svc) => { state.wantE = !svc.travel.request(80, 'D'); },
    instance: { [via]() { if (every || state.wantE) askE(); } },
  });
  w.add('E', { onMount: async (svc) => { svc.travel.request(80, 'B'); } });
  w.add('D', { onLoad: async () => { tries.D += 1; throw new Error('D 載入壞了'); } });
  return { w, tries };
}

const DETOURS = {
  'activate 裡同步要求': { via: 'activate' },
  'focus 裡同步要求': { via: 'focus' },
  '每次進場都要求（不看有沒有被拒）': { via: 'activate', every: true },
  'activate 裡晚一個微任務才要求': { via: 'activate', delay: 'micro' },
  'activate 裡晚一個計時器才要求': { via: 'activate', delay: 'timer' },
};

for (const [label, options] of Object.entries(DETOURS)) {
  test(`回退之後場景改道：${label}：玩家只按一次，D 的嘗試次數有上限，在測試的上限之前自己停；上限設 12、24、48 結果一樣`, OPTS, async () => {
    const outcomes = [];
    for (const cap of [12, 24, 48]) {
      const { w, tries } = detourWorld(options);
      await w.controller.travel(80, 'A');
      const first = w.watch(w.entries.travel(80, 'B')); // 玩家在主程式這邊按一次：去 B
      const { sent, ended } = await driveSettled(w, cap);
      assert.ok(ended, `上限 ${cap}：自己停下來（送了 ${sent} 筆，D 試了 ${tries.D} 次）`);
      assert.ok(sent < cap, `上限 ${cap}：在上限之前就停了（送了 ${sent} 筆）`);
      assert.notEqual(first.value, 'pending');
      outcomes.push({ D: tries.D, rest: w.rest(), mounts: w.mountsOf() });
    }
    assert.deepEqual(outcomes[1], outcomes[0], '上限 24 的結果和 12 一樣');
    assert.deepEqual(outcomes[2], outcomes[0], '上限 48 的結果和 12 一樣');
    assert.equal(outcomes[0].D, 2, 'D 只試兩次：原本一次，回退之後 B 再要求被拒');
    assert.match(outcomes[0].rest, /^有按鈕的畫面：重試／開原本的單層網址／回到上一個場景/);
  });
}

// ── 旗標的恢復 ──

// A 是第一站；bad 每次載入都失敗；S 正常。先讓 bad 失敗一次：自動回退到 A，旗標設起來
async function fellBackOnce() {
  const w = relayWorld();
  const tries = { bad: 0, d: 0 };
  const dFails = { on: true };
  w.add('A');
  w.add('S');
  w.add('bad', { onLoad: async () => { tries.bad += 1; throw new Error('bad 載入壞了'); } });
  w.add('d', { onLoad: async () => { tries.d += 1; if (dFails.on) throw new Error('d 載入壞了'); } });
  await w.controller.travel(80, 'A');
  assert.equal(await w.entries.travel(80, 'bad'), false);
  assert.equal(w.where(), '80/A', '自動回退到 A');
  return { w, tries, dFails };
}

test('旗標：回退過一次之後，場景自己用 services.travel.request 要求的換層成功，不恢復：之後再失敗不自動回退', OPTS, async () => {
  const { w } = await fellBackOnce();
  assert.equal(w.probes.A.services.travel.request(80, 'S'), true);
  await driveSettled(w, 6);
  assert.equal(w.where(), '80/S', '場景自己要求的換層成功了');
  assert.equal(await w.entries.travel(80, 'bad'), false);
  assert.equal(w.where(), null, '沒有自動回退');
  assert.match(w.rest(), /^有按鈕的畫面：重試／開原本的單層網址／回到上一個場景/);
});

test('旗標：回退過一次之後，從主程式這邊（測試入口）要求的換層成功，恢復：之後再失敗自動回退', OPTS, async () => {
  const { w } = await fellBackOnce();
  assert.equal(await w.entries.travel(80, 'S'), true);
  assert.equal(await w.entries.travel(80, 'bad'), false);
  assert.equal(w.where(), '80/S', '又自動回退到 S');
});

test('旗標：回退過一次之後，錯誤畫面上按「回到上一個場景」成功，恢復：之後再失敗自動回退', OPTS, async () => {
  const { w } = await fellBackOnce();
  assert.equal(await w.entries.travel(80, 'bad'), false); // 旗標還在：不自動回退，停在三顆按鈕
  assert.equal(w.where(), null);
  assert.equal(await w.ui.press('回到上一個場景'), true);
  assert.equal(w.where(), '80/A');
  assert.equal(await w.entries.travel(80, 'bad'), false);
  assert.equal(w.where(), '80/A', '又自動回退');
});

test('旗標：回退過一次之後，錯誤畫面上按「重試」成功，恢復：之後再失敗自動回退', OPTS, async () => {
  const { w, dFails } = await fellBackOnce();
  assert.equal(await w.entries.travel(80, 'd'), false); // 旗標還在：不自動回退，停在三顆按鈕
  assert.equal(w.where(), null);
  dFails.on = false;
  assert.equal(await w.ui.press('重試'), true);
  assert.equal(w.where(), '80/d');
  assert.equal(await w.entries.travel(80, 'bad'), false);
  assert.equal(w.where(), '80/d', '又自動回退到 d');
});

// ── 寫安全點被拒的時候，要看下一趟要求送到了沒有：把現在的行為釘住（自動回退過一次之後）──
// 場景 S 進場之後（activate）要求去 B；B 掛載時要求回 S。B 的安全點寫入被拒。

// A 先進場；bad 載入失敗，自動回退到 A（旗標設起來）；A 走門去 S；S 進場，activate 排了一筆去 B
async function afterFallbackToS(setup) {
  const w = relayWorld();
  w.add('A');
  w.add('bad', { onLoad: async () => { throw new Error('bad 載入壞了'); } });
  w.add('S', { instance: { activate(svc) { svc.travel.request(80, 'B'); } } });
  setup(w);
  await w.controller.travel(80, 'A');
  assert.equal(await w.entries.travel(80, 'bad'), false);
  assert.equal(w.where(), '80/A', '自動回退到 A');
  assert.equal(w.probes.A.services.travel.request(80, 'S'), true);
  await w.deliver(); // S 進場，activate 排了一筆去 B
  assert.equal(w.where(), '80/S');
  assert.equal(w.queue.length, 1);
  return w;
}

test('寫入失敗時下一趟還沒送達：顯示有按鈕的錯誤畫面，失敗的目的地沒有再被試，排著的那一筆被丟掉', OPTS, async () => {
  let refused = 0;
  const w = await afterFallbackToS((world) => {
    world.add('B', { onMount: async (svc) => { svc.travel.request(80, 'S'); } });
    world.backend.beforeWrite = async (next) => { if (sceneInDoc(next) === 'B') { refused += 1; throw new Error('B 寫入被拒'); } };
  });
  await w.deliver(); // B 掛載（排了一筆回 S），B 的寫入馬上被拒：下一趟還沒送到
  assert.equal(refused, 1);
  assert.match(w.rest(), /^有按鈕的畫面：重試／開原本的單層網址／回到上一個場景/);
  assert.equal(w.ui.errors.length, 1);
  assert.equal(w.queue.length, 1, '回 S 的那一筆還排著');
  await w.deliver(); // 排著的那一筆送到：B 已經不在，被丟掉
  assert.equal(w.queue.length, 0);
  assert.equal(refused, 1, 'B 沒有再被試');
  assert.equal(w.stats.B.mounts, 1);
  assert.equal(w.stats.S.mounts, 1, 'S 沒有被重新掛載');
  assert.match(w.rest(), /^有按鈕的畫面/);
});

test('寫入失敗時下一趟已經接手：這次失敗被當成被取代，不顯示錯誤，由新的要求接手；被拒的次數有限之後停在有按鈕的畫面', OPTS, async () => {
  const MAX_TAKEOVERS = 2; // 測試自己決定：前兩次讓下一趟接手，之後 B 不再排下一筆
  const state = { refused: 0, gate: null };
  const w = await afterFallbackToS((world) => {
    world.add('B', { onMount: async (svc) => { if (state.refused < MAX_TAKEOVERS) svc.travel.request(80, 'S'); } });
    world.backend.beforeWrite = async (next) => {
      if (sceneInDoc(next) !== 'B') return;
      if (state.refused < MAX_TAKEOVERS) { state.gate = gate(); await state.gate.pass(); }
      state.refused += 1;
      throw new Error('B 寫入被拒');
    };
  });
  for (let round = 1; round <= MAX_TAKEOVERS; round += 1) {
    await w.deliver(); // B 掛載（排了一筆回 S），寫入停在那裡
    assert.ok(state.gate, `第 ${round} 輪：B 開始寫`);
    assert.equal(w.queue.length, 1, `第 ${round} 輪：回 S 的那一筆還排著`);
    await w.deliver(); // 回 S 的那一筆送到：下一趟接手
    state.gate.open();
    state.gate = null;
    await flush();
    assert.equal(state.refused, round, `第 ${round} 輪：B 的寫入被拒`);
    assert.equal(w.ui.errors.length, 0, `第 ${round} 輪：這次失敗被當成被取代，不顯示錯誤`);
    assert.equal(w.where(), '80/S', `第 ${round} 輪：新的要求接手，S 進場`);
    assert.equal(w.queue.length, 1, `第 ${round} 輪：S 進場之後又排了一筆去 B`);
  }
  await w.deliver(); // 最後一次 B 掛載：不再排下一筆，寫入馬上被拒，這次沒有人接手
  assert.equal(state.refused, MAX_TAKEOVERS + 1);
  assert.equal(w.queue.length, 0, '自己停下來，沒有要求排著');
  assert.equal(w.ui.errors.length, 1, '沒有人接手的那一次才顯示錯誤');
  assert.match(w.rest(), /^有按鈕的畫面：重試／開原本的單層網址／回到上一個場景/);
  assert.equal(w.where(), null);
});

// ── 從主程式這邊去的場景，掛載時又轉交出去：看它自己有沒有先進場 ──
// 自動回退先發生一次，再從主程式這邊（測試入口）去 X；X 掛載時轉去 Y；到了 Y 之後再去一個壞掉的目的地

async function afterFallbackThenGoTo(setup) {
  const w = relayWorld();
  w.add('A');
  w.add('bad', { onLoad: async () => { throw new Error('bad 載入壞了'); } });
  setup(w);
  await w.controller.travel(80, 'A');
  assert.equal(await w.entries.travel(80, 'bad'), false);
  assert.equal(w.where(), '80/A', '自動回退到 A，旗標設起來');
  return w;
}

test('從主程式這邊去的場景還沒提交就被掛載時轉交的那一趟取代：到轉交的目的地，主程式那一趟回 false，之後再失敗不會自動回退，停在三顆按鈕', OPTS, async () => {
  const held = [];
  const w = await afterFallbackThenGoTo((world) => {
    world.add('X', { onMount: async (svc) => { svc.travel.request(80, 'Y'); const g = gate(); held.push(g); await g.pass(); } });
    world.add('Y');
  });
  const trip = w.watch(w.entries.travel(80, 'X')); // 玩家在主程式這邊去 X；X 掛載時排了一筆去 Y，掛載停住
  await flush();
  assert.equal(w.queue.length, 1);
  await w.deliver(); // 轉交那一趟送到：X 還沒提交，被取代
  assert.equal(w.where(), '80/Y');
  for (const g of held) g.open();
  await flush();
  assert.equal(trip.value, false, '主程式那一趟回 false');
  assert.equal(await w.entries.travel(80, 'bad'), false);
  assert.equal(w.where(), null, '沒有自動回退：進場的是轉交的目的地，那一趟是場景要求的，不算恢復');
  assert.match(w.rest(), /^有按鈕的畫面：重試／開原本的單層網址／回到上一個場景/);
});

test('從主程式這邊去的場景先提交進場，才輪到掛載時轉交的那一趟：到轉交的目的地，之後再失敗會自動回退到它', OPTS, async () => {
  const w = await afterFallbackThenGoTo((world) => {
    world.add('X', { onMount: async (svc) => { svc.travel.request(80, 'Y'); } });
    world.add('Y');
  });
  assert.equal(await w.entries.travel(80, 'X'), true, '主程式那一趟：X 先提交進場，恢復自動回退');
  assert.equal(w.queue.length, 1);
  await w.deliver(); // 轉交那一趟送到：X 已經進場，換去 Y
  assert.equal(w.where(), '80/Y');
  assert.equal(await w.entries.travel(80, 'bad'), false);
  assert.equal(w.where(), '80/Y', '又自動回退到 Y');
});

// ── 亂數交錯 ──
// 隨機的場景圖（誰在掛載時轉交給誰、掛載快慢、成功失敗、只供檢視、寫入失敗、進場後再要求一次），
// 隨機決定「送到一筆排著的要求」和「放行一份停著的掛載」的先後。每一輪檢查：自己停下來、停在有出口的樣子、
// 掛載的份數在上限內、沒有漏卸載、安全點等於最後成功的場景、每一趟換層的 Promise 都結束。
// 上限寫在送要求的迴圈裡。固定種子；輪數用環境變數 RELAY_FUZZ_ROUNDS 換（預設只跑幾秒跑得完的輪數）
// 進場之後的要求有兩種路（activate、focus），可以只做一次，也可以每次進場都做。
// 這裡的「失敗」是場景一丟錯（或寫安全點被拒）就算一次，不管那一趟有沒有被後來的要求取代。主程式不算被取代的那一種失敗：
// 「被取代之後才丟錯」而一直換的循環，主程式不算失敗，但在這裡會被算成失敗的循環。現在的固定種子沒有碰到；
// 之後換種子或加輪數如果紅在這裡，先看是不是這一種。
// 沒有自己停下來的輪分兩種，分開算：後半段還有失敗發生的，是「失敗的循環」，一輪都不能有；
// 後半段沒有任何失敗的，是「還留著的限制」那一種（一圈裡有場景是進場之後才要求、而且沒有一趟以失敗結束，被取代之後才丟錯的不算），主程式不會擋，只列出來

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FUZZ_STEPS = 300; // 亂數那一輪自己的上限

async function fuzzRound(seed) {
  const rand = rng(seed);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const count = 2 + Math.floor(rand() * 4); // 2 到 5 個場景
  const ids = Array.from({ length: count }, (_, i) => `S${i}`);
  const all = ['A', ...ids];
  const held = [];
  const asked = [];
  const commitFails = new Set();
  const fails = { n: 0 }; // 到目前為止發生過幾次失敗（掛載丟錯、寫安全點失敗）
  const w = relayWorld();
  w.add('A');
  let activations = 0;
  for (const id of ids) {
    const c = {
      ask: rand() < 0.75 ? pick(all) : null, // 掛載時轉交給誰
      speed: pick(['fast', 'micro', 'slow', 'slow']),
      end: pick(['ok', 'ok', 'ok', 'fail', 'flaky']), // flaky：第一次成功，之後都失敗
      view: rand() < 0.12,
      later: rand() < 0.3 ? pick(all) : null, // 進場之後再要求
      laterVia: pick(['activate', 'focus']),
      every: rand() < 0.35, // 每次進場都要求，不然整輪只做一次
    };
    if (rand() < 0.1) commitFails.add(id);
    let later = false;
    const askLater = (svc, via) => {
      if (!c.later || c.laterVia !== via || (later && !c.every)) return;
      later = true;
      activations += 1;
      asked.push({ from: id, to: c.later, ok: svc.travel.request(80, c.later) });
    };
    w.add(id, {
      status: c.view ? 'view-only' : undefined,
      onMount: async (svc, _context, _slot, k) => {
        if (c.ask) asked.push({ from: id, to: c.ask, ok: svc.travel.request(80, c.ask) });
        if (c.speed === 'micro') await null;
        if (c.speed === 'slow') { const g = gate(); held.push(g); await g.pass(); }
        if (c.end === 'fail' || (c.end === 'flaky' && k > 1)) { fails.n += 1; throw new Error(`${id} 掛載失敗`); }
      },
      instance: {
        activate(svc) { askLater(svc, 'activate'); },
        focus(svc) { askLater(svc, 'focus'); },
      },
    });
  }
  w.backend.beforeWrite = async (next) => { if (commitFails.has(sceneInDoc(next))) { fails.n += 1; throw new Error('寫入失敗'); } };
  await w.controller.travel(80, 'A');
  await flush();
  const first = w.watch(w.entries.travel(80, pick(ids)));
  await flush();
  let steps = 0;
  let failsAtMiddle = 0;
  for (; steps < FUZZ_STEPS; steps += 1) {
    if (steps === FUZZ_STEPS / 2) failsAtMiddle = fails.n;
    const options = [];
    if (w.queue.length) options.push('deliver', 'deliver');
    if (held.length) options.push('release');
    if (!options.length) break;
    if (pick(options) === 'deliver') await w.deliver();
    else { held.splice(Math.floor(rand() * held.length), 1)[0].open(); await flush(); }
  }
  const ended = steps < FUZZ_STEPS;
  // 沒停的：把停著的都放掉，免得留下沒結束的掛載
  for (const g of held.splice(0)) g.open();
  w.queue.length = 0;
  await flush();
  // 沒停的那一輪：後半段還有沒有失敗
  const failingLoop = !ended && fails.n > failsAtMiddle;
  return { seed, w, ended, first, asked, ids, all, activations, failingLoop };
}

function fuzzProblems({ w, ended, first, all, activations }) {
  const problems = [];
  if (!ended) return ['沒有自己停下來'];
  const rest = w.rest();
  if (!rest.startsWith('場景') && !rest.startsWith('有按鈕的畫面')) problems.push(`停在：${rest}`);
  if (first.value === 'pending') problems.push('第一趟的 Promise 沒有結束');
  for (const box of w.jobs) if (box.value === 'pending') problems.push('有一筆排著的要求那一趟沒有結束');
  problems.push(...unmountProblems(w));
  const good = w.controller.lastGood?.scene ?? null;
  if ((sceneInDoc(w.backend.doc) ?? null) !== good) problems.push(`存檔的安全點 ${sceneInDoc(w.backend.doc)} 和最後成功的場景 ${good} 不一樣`);
  const bound = (1 + activations) * (2 * all.length + 1) + 1; // 每一串最多：每個目的地掛一次，加上每筆安全點記錄回退一次
  if (w.totalMounts() > bound) problems.push(`掛了 ${w.totalMounts()} 份，超過上限 ${bound}`);
  return problems;
}

const FUZZ_ROUNDS = Number(process.env.RELAY_FUZZ_ROUNDS ?? 40);
const FUZZ_SEED0 = Number(process.env.RELAY_FUZZ_SEED ?? 1);

test(`亂數交錯：固定種子，${FUZZ_ROUNDS} 輪，失敗的循環一輪都沒有，停下來的每一輪停在有出口的樣子、沒有漏卸載`, { timeout: 120000 }, async () => {
  const bad = [];
  let failingLoops = 0;
  let limitLoops = 0;
  for (let i = 0; i < FUZZ_ROUNDS; i += 1) {
    const r = await fuzzRound(FUZZ_SEED0 + i);
    if (!r.ended) {
      if (r.failingLoop) { failingLoops += 1; bad.push(`種子 ${r.seed}：失敗的循環，沒有自己停下來`); } else limitLoops += 1;
    } else {
      const problems = fuzzProblems(r);
      if (problems.length) bad.push(`種子 ${r.seed}：${problems.join('；')}`);
    }
    if (bad.length >= 8 && !process.env.RELAY_FUZZ_ALL) break;
  }
  if (process.env.RELAY_FUZZ_ALL) console.log(`亂數交錯 ${FUZZ_ROUNDS} 輪（種子 ${FUZZ_SEED0} 起）：失敗的循環 ${failingLoops} 輪，不失敗的循環（還留著的限制）${limitLoops} 輪，其他有問題 ${bad.length - failingLoops} 輪`);
  assert.deepEqual(bad.slice(0, 8), [], `有問題的輪：\n${bad.slice(0, 8).join('\n')}`);
});
