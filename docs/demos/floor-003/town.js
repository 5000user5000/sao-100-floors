// SAO 100 Floors — Floor 003：居民、對話、任務、商店、升降籃與路石（MIT）
// 操作與畫面沿用第一層：E 交談、珍珠白斜切提示條、對話開在共用選單視窗、頭頂八面體游標。
// 接共用模組：S14 互動目標、S15 任務日誌、S18 時機條、S19 商店、S29 路石、S06 共用存檔（只寫旗標、關鍵物品與通關，不動 Col）。
import { Lamp } from './look.js?v=1';
import * as THREE from 'three';
import { createPerson, npcCursor, preloadPeople } from './people.js?v=2';
import { TOWN, LIFT, NEST, PASS, buildTown, buildNestMouth, makeWaystone } from './places.js?v=2';
import { QUESTS, FLAGS, ITEMS, CAST_INFO, TALK, SHELVES } from './story.js?v=1';
import { createInteractTargets } from '../../shared/interact/target.js?v=1';
import { defineQuests, createQuestLog } from '../../shared/quest-log/quest-log.js?v=1';
import { createTimingBar } from '../../shared/puzzles/puzzles.js?v=1';
import { createShop } from '../../shared/shop/shop.js?v=1';
import { createTravel, allOpen, TEXTS, REASONS } from '../../shared/travel/travel.js?v=1';
import { openSave } from '../../shared/aincrad-save/save.js?v=1';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FRESH = () => ({ items: {}, guild: '', path: null, shifts: 0, rides: 0, met: false, mud: 'mist', stones: null, shops: {}, treent: false, passOpen: false, ore: [], enh: [0, 0, 0], venom: [false, false, false], nest: { spot: (Math.random() * 3) | 0, known: false, choice: null, cleared: false, chest: false } });
const WEIGHT = [3.1, 2.2, 2.9]; // 三把武器的重量（公斤）
const PLACES = { town: ['茲姆福特', 'Zumfut'], edge: ['霧緣', 'Mist edge'], clearing: ['精靈交戰的空地', "The elves' clearing"], pass: ['北部隘口', 'Northern pass'], dessel: ['代塞爾', 'Dessel'] };

export function createTown(ctx) {
  const { G, P, CFG, T, scene, forest, FW, $, sfx, tone, noise, prompt, banner, toast, pathX, CLEARING, esc, rowB, caption, nestSpots } = ctx;
  const L = () => (ctx.lang() === 'en' ? 1 : 0), pick = (pair) => (pair ? pair[L()] : ''), touch = matchMedia('(pointer:coarse)').matches;
  let D = FRESH(); // 本輪進度（隨存檔）
  const W = buildTown({ forest: FW.townG || forest, pbr: ctx.pbr, M: FW.M, addCollider: ctx.gridAdd, tier: ctx.tier }), lift = W.lift;

  // ------------------------------------------------------------------ 任務日誌（S15）：存在本層存檔裡，重新開始就清空
  const qDefs = defineQuests(QUESTS); let qRaw = null, log = null;
  const openLog = () => { log = createQuestLog({ quests: qDefs, storage: { getItem: () => qRaw, setItem: (_, v) => { qRaw = v; } }, key: 'floor-003-demo', lock: (_, fn) => Promise.resolve().then(fn), flags: (f) => G.flags.has(f) }); }; openLog();
  const st = (id) => log.state(3, id), step = (id) => log.next(3, id)?.id ?? null, qName = (id) => { const q = QUESTS.find(x => x.id === id); return L() ? q.title_en : q.title; };
  async function accept(id) { if (st(id) !== 'unknown') return; await log.accept(3, id); banner(qName(id), L() ? 'QUEST ACCEPTED' : '任務開始　/　QUEST', 2.6); sfx.quest?.(); refresh(); }
  async function advance(id, s) { if (step(id) !== s) return false; const r = await log.advance(3, id, s); if (r.ok) { refresh(); ctx.autosave(); } return r.ok; }
  async function finish(id) { const r = await log.claim(3, id); if (!r) return null; if (r.col) { P.col += r.col; } banner(qName(id), `${L() ? 'QUEST COMPLETE' : '任務完成'}　+${r.col || 0} Col`, 3); sfx.victory?.(); refresh(); ctx.autosave(); mirror(); return r; }
  const refresh = () => { ctx.renderObjective(); };
  // 主線《翡翠秘鑰》：目標由關卡系統顯示，這裡只推進日誌並發報酬
  const KEY_STEPS = QUESTS.find(q => q.id === 'jade-key').steps.map(s => s.id);
  async function keyTo(s) { if (st('jade-key') === 'unknown') await log.accept(3, 'jade-key'); for (const k of KEY_STEPS.slice(0, KEY_STEPS.indexOf(s) + 1)) if (step('jade-key') === k) await log.advance(3, 'jade-key', k); refresh(); }
  async function keyDone() { await keyTo('follow'); const r = await log.claim(3, 'jade-key'); if (!r) return; P.col += r.col; toast(`${qName('jade-key')}　+${r.col} Col`, 3); mirror(); }

  // ------------------------------------------------------------------ 共用存檔（S06）：旗標、關鍵物品與通關
  let tower = null, towerOk = false; const KEY_ID = { mapB: 'item-f003-owen-son-map', soundMap: 'item-f003-sound-map', gloves: 'item-f003-ropepuller-gloves', pouch: 'item-f003-elven-belt-pouch' };
  (async () => { try { tower = openSave({ floor: 3, onStorageIssue: () => { } }); const s = await tower.load(); towerOk = s.status === 'ok' || s.status === 'empty'; if (towerOk) await tower.patch((w) => { w.enterFloor(); }); } catch { towerOk = false; } })();
  function mirror(cleared = false) { if (!towerOk || ctx.readOnly) return; tower.patch((w) => { for (const f of G.flags) if (/^flag_f003_[a-z0-9_]+$/.test(f)) w.setFlag(f, true); for (const [k, id] of Object.entries(KEY_ID)) if (n(k) && !w.hasKeyItem(id)) w.addKeyItem({ item_id: id, name_zh: ITEMS[k].n[0], name_en: ITEMS[k].n[1] }); if (st('mist-bells') === 'done' && w.hasKeyItem(KEY_ID.mapB)) w.removeKeyItem(KEY_ID.mapB, { reason: '《霧裡的鈴聲》：半張地圖交給歐文' }); if (cleared) w.clearBoss(); }).catch(() => { }); }

  // ------------------------------------------------------------------ 道具與商店（S19）
  const cap = () => (D.items.pouch ? 5 : 3), field = { heal: 'heals', anti: 'antidotes', potion: 'potions' };
  const n = (id) => (field[id] ? P[field[id]] : D.items[id] || 0);
  const add = (id, k = 1) => { if (field[id]) P[field[id]] += k; else D.items[id] = Math.max(0, (D.items[id] || 0) + k); };
  const inventory = { count: n, add: (id, k) => { add(id, k); return true; }, remove: (id, k) => { if (n(id) < k) return false; add(id, -k); return true; }, canAdd: (id, k) => (id === 'heal' || id === 'anti' ? n(id) + k <= cap() : id === 'potion' ? n(id) + k <= 10 : n(id) + k <= 20) };
  const wallet = { col: () => P.col, add: (k) => { P.col += k; } }, shops = {}; let tx = 0;
  const openShops = () => { for (const [id, s] of Object.entries(SHELVES)) { const sh = createShop({ id, shelf: s.shelf, sellRatio: 0.5, basePrice: (i) => (s.buys.includes(i) ? ITEMS[i]?.base : undefined), isKey: (i) => !!ITEMS[i]?.key, now: () => Date.now(), wallet, inventory, persist: (j) => { D.shops[id] = j; } }); if (D.shops[id]) sh.load(D.shops[id]); shops[id] = sh; } }; openShops();
  const price = (shop, item) => shops[shop].quote(item).buy ?? 0;
  const WHY = { out_of_stock: ['賣完了', 'Sold out'], not_enough_col: ['Col 不夠', 'Not enough Col'], bag_full: ['帶不下了', 'You cannot carry more'] };
  function trade(kind, shop, item) { const r = shops[shop][kind](item, 1, { txId: `${Date.now()}-${++tx}` }); if (r.ok) { ctx.chime('confirm'); toast(`${pick(ITEMS[item].n)}　${kind === 'buy' ? '−' + r.cost : '+' + r.gain} Col`, 1.5); ctx.autosave(); } else { ctx.chime('back'); toast(pick(WHY[r.reason] || ['現在不能交易', 'Not possible right now']), 1.5); } }

  // ------------------------------------------------------------------ 居民
  const people = new Map(); let loading = false;
  // id：演員；who：對話人物；zone：所在區；work：閒暇動作；range：互動距離
  const ROSTER = [
    ['owen', { who: 'owen', at: TOWN.owen, work: 'draw', range: 3.6 }], ['clerk', { who: 'clerk', at: TOWN.clerk, work: 'fold', range: 3 }], ['smith', { who: 'smith', at: TOWN.smith, work: 'hammer', range: 3.2 }], ['crystal', { who: 'crystal', at: TOWN.crystal, range: 4.3 }], ['scout', { who: 'scout', at: TOWN.scout, work: 'fold', range: 3 }],
    ['ram', { who: 'ram', at: TOWN.ram, work: 'haul', range: 3 }], ['tor', { who: 'tor', at: [LIFT.tree.x + Math.cos(LIFT.ang + 0.18) * 16.4, LIFT.tree.z + Math.sin(LIFT.ang + 0.18) * 16.4, 0.4], y: LIFT.top, work: 'hips', range: 2.8 }],
    ['blade', { who: 'blue', at: [16.4, -57.4, 2.5], work: 'hips', extra: true }], ['blade', { key: 'blade2', at: [17.9, -56.5, -2.2], extra: true }], ['squad', { who: 'green', at: [-20.2, -59.3, 0.9], work: 'fold', extra: true }], ['squad', { key: 'squad2', at: [-18.7, -58.4, -2.5], extra: true }],
  ];
  const PASS_ROSTER = (Z) => [['matilda', { who: 'matilda', zone: 'pass', at: [PASS.x + Z.matilda.x, Z.matilda.z, Z.matilda.yaw], work: 'count', range: 4.4 }], ...Z.loungers.map(([x, z, y, id], i) => [id, { key: 'camp' + i, who: i === 0 ? 'camp' : undefined, zone: 'pass', at: [PASS.x + x, z, y], work: i === 1 ? 'fold' : i ? 'hips' : null, extra: i > 0 }])];
  async function spawn([id, o]) { if (o.extra && ctx.tier === 'performance') return; const key = o.key || o.who || id; if (people.has(key)) return; people.set(key, null); const p = await createPerson(id); p.g.position.set(o.at[0], o.y || 0, o.at[1]); p.g.rotation.y = o.at[2]; p.home = o.at[2]; scene.add(p.g); const info = CAST_INFO[o.who]; let cur = null; if (info?.cur) { cur = npcCursor(info.cur); cur.position.y = p.H + 0.42; p.g.add(cur); }
    const e = { ...o, key, id, p, cur, zone: o.zone || 'forest', talk: 0 }; people.set(key, e); if (key === 'ram') placeRam(); if (id === 'smith') p.onStrike = () => { if (ctx.zone() !== 'forest' || dist(W.anvil) > 34) return; const k = clamp(1 - dist(W.anvil) / 34, 0, 1); tone(1900, 0.35, 'sine', 0.05 * k); tone(2850, 0.22, 'sine', 0.03 * k); if (k > 0.4) ctx.FX.burstSparks(W.anvil, 12); }; return e; }
  async function populate(list) { for (const r of list) { await spawn(r); await new Promise(res => setTimeout(res, 30)); } }
  const dist = (p) => Math.hypot(P.pos.x - p.x, P.pos.z - p.z);
  function placeRam() { const e = people.get('ram'); if (!e) return; const retired = G.flags.has(FLAGS.built) && st('last-pull') === 'done', a = retired ? [-5.6, -75.2, 0.75] : [TOWN.ram[0], TOWN.ram[1], -0.45]; e.at = a; e.home0 = a[2]; e.p.g.position.set(a[0], 0, a[1]); e.p.g.rotation.y = a[2]; e.retired = retired; }
  function start() { if (loading) return; loading = true; preloadPeople().then(() => populate(ROSTER)); }

  // ------------------------------------------------------------------ 路石（S29）
  const stoneAt = { town: [6.6, -72.8, 4.4, -70.6, 'forest'], edge: [pathX(10) + 3.6, 10, pathX(10) + 1.4, 11.6, 'forest'], clearing: [CLEARING.x + 11, CLEARING.z - 13, CLEARING.x + 8.6, CLEARING.z - 14, 'forest'], pass: [PASS.x + 5.2, 84, PASS.x + 2.6, 82, 'pass'], dessel: [PASS.x + 5.6, -94, PASS.x + 3, -96, 'pass'] };
  const stoneObj = {}; for (const id of ['town', 'edge', 'clearing']) { stoneObj[id] = makeWaystone(forest, stoneAt[id][0], stoneAt[id][1]); ctx.gridAdd({ x: stoneAt[id][0], z: stoneAt[id][1], r: 0.62, h: 2 }); }
  let travel = null; const EN = { moving: 'Travelling', closed: 'Not open yet', unknown: 'You have not been there', here: 'You are already here', lost: 'Cannot reach it right now', busy: 'You cannot travel now', remembered: (s) => 'The waystone remembers you: ' + s, stone: 'Use the waystone', gate: 'Use the waystone', route: 'Not open yet' };
  function openTravel() {
    travel = createTravel({ stones: Object.entries(stoneAt).map(([id, a]) => ({ id, name: pick(PLACES[id]), stone: [a[0], -a[1]], arrive: [a[2], -a[3]], get open() { return id === 'pass' || id === 'dessel' ? D.passOpen : true; }, visit: true, zone: a[4] })), at: () => [P.pos.x, -P.pos.z], move: (s) => { P.ride = null; P.deck = null; ctx.enterZone(s.zone); ctx.placePlayer(s.arrive[0], -s.arrive[1], id2yaw[s.id] ?? 0); sfx.teleport(); }, prepare: (id) => ctx.ensureZone(stoneAt[id][4]),
      busy: () => (P.dead ? 'down' : ctx.zone() === 'hall' ? 'boss' : ctx.zone() === 'nest' ? 'trial' : P.ride || P.deck ? 'ride' : ctx.inCombat() ? 'combat' : ''), reasons: L() ? { boss: 'Not during the floor boss', trial: 'The webs are too thick; walk out first', down: 'Not while you are down', combat: 'Get away from enemies first', ride: 'Get off the lift first' } : { ...REASONS, trial: '洞裡蛛絲太密，先走出去', combat: '先離開敵人', ride: '先下升降籃' }, texts: L() ? EN : { ...TEXTS, gate: TEXTS.stone },
      store: { getItem: () => D.stones, setItem: (_, v) => { D.stones = v; } }, all: allOpen(location.search) });
  }
  const id2yaw = { town: 0, edge: 0, clearing: 0, pass: Math.PI, dessel: Math.PI }; openTravel(); const darkEl = document.createElement('div'); darkEl.className = 'fade'; darkEl.style.transition = 'none'; document.body.appendChild(darkEl);
  function go(id) { const why = travel.request(id); if (why) { ctx.chime('back'); toast(why, 1.8); return false; } return true; }

  // ------------------------------------------------------------------ 巢穴洞口與解放隊
  let mouth = null; const squad = [];
  function dropMouth() { if (!mouth) return; mouth.setVisible(false); ctx.gridDrop((c) => c.mouth); mouth = null; }
  function ensureMouth() { if (mouth && mouth.spot === D.nest.spot) return mouth; dropMouth(); const s = nestSpots[D.nest.spot]; mouth = Object.assign(buildNestMouth({ forest, M: FW.M, x: s.x, z: s.z, yaw: s.yaw, addCollider: (c) => { c.mouth = true; ctx.gridAdd(c); } }), { spot: D.nest.spot }); return mouth; }
  let placing = false; async function placeSquad() { if (placing || squad.length || !mouth || D.nest.choice) return; placing = true; const spots = [['squad', -2.6, 6.2, 2.7], ['squad', 2.9, 6.8, -2.8], ['squad', 0.4, 9.2, Math.PI], ['scout', 4.8, 9.4, -2.5]]; for (let i = 0; i < spots.length; i++) { const [id, lx, lz, y] = spots[i], q = mouth.out(lx, lz), e = await spawn([id, { key: 'nestsquad' + i, who: i === 0 ? 'squad' : undefined, at: [q.x, q.z, mouth.yaw + y], work: [null, 'fold', 'hips', 'fold'][i], range: 3.4 }]); if (e) squad.push(e); } placing = false; if (D.nest.choice) clearSquad(); }
  const clearSquad = () => { for (const e of squad.splice(0)) { e.p.dispose(); people.delete(e.key); } };
  function enterNest(via) { P.webbed = 0; ctx.enterNest(via, D.nest.choice); }

  // ------------------------------------------------------------------ 升降籃
  const pull = $('pull'), pullUI = { bar: $('pull-bar'), zone: $('pull-zone'), ptr: $('pull-ptr'), txt: $('pull-text'), cnt: $('pull-count') }; let game = null;
  const rideTo = (top, opt = {}) => { P.deck = null; P.ride = { top, v: 0, wait: 0.6, ...opt }; P.pos.set(LIFT.x, lift.y + 0.12, LIFT.z); G.camYaw = top ? Math.PI + 0.6 : G.camYaw; tone(90, 0.3, 'sine', 0.12); };
  function startPull({ total, label, onEnd }) { game = { total, done: 0, miss: 0, onEnd, label, next: 0, bar: null }; pull.classList.add('on'); $('prompt').classList.remove('on'); nextPull(); }
  function nextPull() { const sp = 0.5 + Math.min(0.3, game.done * 0.035); game.bar = createTimingBar({ speed: sp, zone: 0.12, target: 0.28 + Math.random() * 0.44, attempts: 1, now: () => performance.now() }); const s = game.bar.state; pullUI.zone.style.left = `${(s.target - 0.12) * 100}%`; pullUI.zone.style.width = '24%'; pullUI.cnt.textContent = `${game.done} / ${game.total}`; pullUI.txt.textContent = game.label; game.hold = 0; }
  function pullInput() { if (!game || game.hold > 0) return; const r = game.bar.input(); if (r.solved) { game.done++; lift.kick = 0.35; tone(140, 0.25, 'triangle', 0.16); noise(0.2, 500, 260, 0.2); pullUI.txt.textContent = { perfect: pick(['剛剛好', 'Perfect']), good: pick(['穩了', 'Steady']), normal: pick(['可以', 'Good enough']) }[r.quality] || pick(['可以', 'Good enough']); } else { game.miss++; lift.swing = 0.2; G.shake = 0.18; noise(0.3, 240, 90, 0.35, 'lowpass'); pullUI.txt.textContent = pick(['搶拍了，籃子在晃', 'Off the beat; the basket swings']); } pullUI.cnt.textContent = `${game.done} / ${game.total}`; game.hold = 0.55; }
  function endPull() { const g = game; game = null; pull.classList.remove('on'); g.onEnd(g); }
  pull.addEventListener('pointerdown', (e) => { e.preventDefault(); pullInput(); });
  async function boardLift() {
    const last = step('last-pull') === 'last', cost = last ? 0 : fare(); if (lift.y > 0.5 || P.ride || Math.hypot(P.pos.x - LIFT.x, P.pos.z - LIFT.z) > 9) return; if (P.col < cost) return toast(pick(WHY.not_enough_col), 1.5); P.col -= cost; D.rides++; ctx.closeMenu(); if (cost) toast(`${pick(['車資', 'Fare'])}　−${cost} Col`, 1.2);
    const first = st('last-pull') === 'unknown'; if (first) await accept('last-pull'); rideTo(true, { stall: first || step('last-pull') === 'ride' ? 19 : null, last });
  }
  const fare = () => (G.flags.has(FLAGS.built) ? 2 : 5), weight = () => (Math.round((WEIGHT[P.weapon] + 5.4 + P.heals * 0.15 + P.antidotes * 0.15 + P.potions * 0.3 + (D.items.stone || 0) * 1.6 + (D.items.wood || 0) * 2.8 + (D.items.rope || 0) * 0.9) * 2) / 2).toFixed(1);
  function updateLift(dt) {
    lift.kick = Math.max(0, (lift.kick || 0) - dt); lift.swing = Math.max(0, (lift.swing || 0) - dt * 0.4);
    const R = P.ride; if (R) {
      if (R.wait > 0) R.wait -= dt; const goal = R.top ? LIFT.top : 0; let v = lift.machine ? 5.4 : 3.1;
      if (R.stall && lift.y >= R.stall) { v = 0; if (!R.told) { R.told = true; G.shake = 0.4; noise(0.5, 260, 80, 0.5, 'lowpass'); prompt(pick(['籃子停在半空。往下看，拉姆抱著繩子喘氣，托爾在上面吼著要他放手。', 'The basket hangs still. Below, Ram clings to the rope, panting; above, Tor shouts at him to let go.']), 4.2); R.t = 0; } R.t += dt; if (R.t > 3.2 && !game && !R.pulled) { R.pulled = true; startPull({ total: 3, label: pick(['幫忙拉繩：對準亮區按下 E／點一下', 'Help pull: press E or tap inside the bright zone']), onEnd: () => { R.stall = null; prompt(pick(['「……抓穩了，客人。」', '“…Hold on, guest.”']), 2); } }); } }
      if (R.wait <= 0 && v) { const d = goal - lift.y, s = Math.sign(d) * Math.min(Math.abs(d), v * dt * (0.55 + 0.45 * Math.abs(Math.sin(G.now * 1.6)))); lift.set(lift.y + s); if (Math.random() < dt * 1.6) tone(70 + Math.random() * 40, 0.3, 'sawtooth', 0.025);
        if (R.last && lift.y > 20 && !R.said) { R.said = true; prompt(pick([`「${weight()} 公斤。……拉了一輩子，最重的從來不是人，是他們心裡想著下來的時候還在不在。」`, `“${weight()} kilos. …A lifetime on this rope, and the heaviest thing was never the people. It was them wondering if they would still be here on the way down.”`]), 7); }
        if (Math.abs(goal - lift.y) < 0.02) { lift.set(goal); P.ride = null; if (R.top) { P.deck = lift.deck; P.pos.set(lift.board[0], LIFT.top, lift.board[2]); arriveTop(R); } else { P.pos.set(lift.exit[0], 0, lift.exit[2]); } return; } }
      P.pos.set(LIFT.x, lift.y + 0.12, LIFT.z); lift.basket.rotation.z = Math.sin(G.now * 1.9) * (0.008 + lift.swing * 0.2);
    } else if (!P.deck && lift.y > 0.01) lift.set(Math.max(0, lift.y - dt * 4)); // 空籃會自己放下來
    if (game) { if (game.hold > 0) { game.hold -= dt; if (game.hold <= 0) { if (game.done >= game.total) endPull(); else nextPull(); } } else pullUI.ptr.style.left = `${game.bar.pointer() * 100}%`; }
  }
  async function arriveTop(R) { const s = step('last-pull'); if (s === 'ride') { await advance('last-pull', 'ride'); prompt(pick(['托爾在平台上等你。', 'Tor is waiting on the deck.']), 2.6); } if (R.last && s === 'last') { await advance('last-pull', 'last'); if (D.path === 'build') { add('gloves'); toast(pick(['獲得　拉繩人手套', "Received: rope-puller's gloves"]), 2.4); } await finish('last-pull'); ctx.fade(placeRam); } }
  async function shift() { ctx.closeMenu(); startPull({ total: 6, label: pick([`第 ${D.shifts + 1} 晚：聽滑輪的嘎聲，在亮區按下 E／點一下`, `Night ${D.shifts + 1}: listen to the pulley and press E or tap in the bright zone`]), onEnd: async () => { D.shifts++; G.time += 60; ctx.fade(async () => { P.st = CFG.staminaMax; prompt(pick([['天亮前收工。拉姆說：「比昨天穩。」', 'You finish before dawn. Ram says, “Steadier than yesterday.”'], ['第二晚。他把熱水盆往桌子底下推，沒讓你看見。', 'The second night. He slides a basin of hot water under the table, out of your sight.'], ['第三晚。他站在旁邊，一次都沒有伸手。', 'The third night. He stands beside you and never once reaches for the rope.']][Math.min(2, D.shifts - 1)]), 4.4); if (D.shifts >= 3) { G.flags.add(FLAGS.shift); await advance('last-pull', 'work'); } ctx.autosave(); }); } }); }

  // ------------------------------------------------------------------ 對話
  let cur = null; // { who, node }
  const view = () => ({ st, step, has: (f) => G.flags.has(f), n, col: P.col, hung: ctx.hung(), met: D.met, muffled: G.bellType === 'muffled', nestKnown: D.nest.known, guildName: esc(D.guild || pick(['無名的隊伍', 'Nameless Company'])), path: D.path, shifts: D.shifts, faction: G.faction, mud: D.mud, treent: D.treent, fare: fare(), weight: weight(), sword: WEIGHT[P.weapon].toFixed(1), enh: D.enh[P.weapon], venom: D.venom[P.weapon], weapon: ctx.weaponName(), price, anti: P.antidotes });
  const talkTo = (who) => { cur = { who, node: '' }; const e = [...people.values()].find(x => x && x.who === who); if (e) e.facing = true; ctx.openMenu('npc'); ctx.chime('npc'); };
  const rowsHtml = (rows) => rows.map(r => rowB(r.act, r.t[L()], r.sub ? pick(r.sub) : '', r.mark).replace('<button ', r.off ? '<button disabled ' : '<button ')).join('');
  function npcHtml() {
    const t = TALK[cur.who](view(), cur.node), say = t.say.map(l => `<p class="say${/^[（(]/.test(l[L()]) && /[）)]$/.test(l[L()]) ? ' act' : ''}">${l[L()]}</p>`).join('');
    const form = t.input ? `<div class="namebox"><input id="guild-name" type="text" maxlength="14" autocomplete="off" placeholder="${pick(['公會名稱（14 字內）', 'Guild name (14 characters)'])}" value="${esc(D.guild)}">${rowB('guild-name', pick(['寫上契紙', 'Write it on the charter']), '', 'check')}</div>` : '';
    return `<div class="dialogue">${say}</div>${form}${t.shop ? shopHtml(t.shop) : ''}${rowsHtml(t.rows)}${t.rows.length || t.input ? '' : rowB('close', pick(['告辭', 'Leave']), '', 'close')}`;
  }
  function shopHtml(id) { const S = SHELVES[id]; let h = caption(pick(['買進　/　BUY', 'BUY'])) + Object.keys(S.shelf).map(i => { const q = shops[id].quote(i), left = Number.isFinite(q.stock) ? pick([`剩 ${q.stock}`, `${q.stock} left`]) : '', full = !inventory.canAdd(i, 1), off = !!q.buyReason || P.col < q.buy || full; return rowB(`buy:${id}:${i}`, `${pick(ITEMS[i].n)}　${q.buy} Col`, [pick(ITEMS[i].d), left, full ? pick(['帶不下了', 'full']) : pick([`有 ${n(i)}`, `have ${n(i)}`])].filter(Boolean).join('・'), 'next').replace('<button ', off ? '<button disabled ' : '<button '); }).join('');
    const sell = S.buys.filter(i => n(i) > 0); if (sell.length) h += caption(pick(['賣出　/　SELL', 'SELL'])) + sell.map(i => { const q = shops[id].quote(i); return rowB(`sell:${id}:${i}`, `${pick(ITEMS[i].n)}　+${q.sell} Col`, pick([`有 ${n(i)}`, `have ${n(i)}`]), 'next'); }).join(''); return h + `<p><small>Col ${P.col}</small></p>`; }
  const heading = () => { const i = CAST_INFO[cur?.who]; return [i ? pick(i.n) : '', 'DIALOGUE']; };
  // 回傳 true 表示已處理
  function action(a) {
    if (a.startsWith('npc:')) { ctx.chime('select'); cur.node = a.slice(4); ctx.renderMenu('npc', true); return true; }
    if (/^(buy|sell):/.test(a)) { const [k, s, i] = a.split(':'); trade(k, s, i); ctx.renderMenu('npc', true); return true; }
    if (a.startsWith('go:')) { if (go(a.slice(3))) ctx.closeMenu(); return true; }
    const f = ACT[a]; if (!f) return false; ctx.chime('confirm'); Promise.resolve(f()).then((keep) => { if (keep === true && ctx.menuOpen()) ctx.renderMenu('npc', true); }); return true;
  }
  const ACT = {
    'owen-accept': async () => { await accept('mist-bells'); await advance('mist-bells', 'accept'); ctx.closeMenu(); ctx.updateBells(); },
    'bells-bronze': () => { cur.node = ''; return true; },
    'bells-muffle': async () => { if (P.col < 120) return true; P.col -= 120; G.bellType = 'muffled'; cur.node = 'muffled'; sfx.clang(); ctx.updateBells(); ctx.autosave(); return true; },
    'owen-deliver': async () => { add('mapB', -n('mapB')); add('soundMap'); G.flags.add(FLAGS.sonMap); W.setMapDone(true); await advance('mist-bells', 'return'); cur.node = 'deliver'; ctx.renderMenu('npc', true); await finish('mist-bells'); toast(pick(['獲得　霧緣小徑音標圖', 'Received: sound map of the mist edge']), 2.6); },
    'guild-accept': async () => { await accept('guild-charter'); await advance('guild-charter', 'charter'); ensureMouth(); cur.node = 'name'; return true; },
    'guild-name': () => { const v = $('guild-name')?.value.replace(/[<>&"'\u0000-\u001f]/g, '').trim().slice(0, 14); if (v) { D.guild = v; toast(`〈${v}〉`, 1.4); ctx.autosave(); } cur.node = ''; return true; },
    'guild-stamp': async () => { if (step('guild-charter') !== 'register') return true; add('proof', -n('proof')); G.flags.add(FLAGS.guild); await advance('guild-charter', 'register'); ctx.closeMenu(); await finish('guild-charter'); setTimeout(() => banner(pick(['系 統 公 告', 'SYSTEM NOTICE']), pick([`公會〈${D.guild || '無名的隊伍'}〉正式成立`, `The guild ‹${D.guild || 'Nameless Company'}› has been founded`]), 4), 3200); },
    'lift-ride': boardLift, 'lift-shift': shift,
    'lift-build': async () => { D.path = 'build'; await advance('last-pull', 'sketch'); return true; }, 'lift-take': async () => { D.path = 'shift'; await advance('last-pull', 'sketch'); return true; },
    'lift-deliver': async () => { if (n('stone') < 3 || n('wood') < 1 || n('leather') < 2) return true; add('stone', -3); add('wood', -1); add('leather', -2); ctx.closeMenu(); ctx.fade(async () => { lift.setMachine(true); G.flags.add(FLAGS.built); await advance('last-pull', 'work'); sfx.clang(); prompt(pick(['齒輪咬合，籃子輕得像沒有人在拉。拉姆在下面站了很久。', 'The gears bite and the basket rises as if no one were pulling. Down below, Ram stands still for a long time.']), 5); }); },
    'smith-enh': () => { const e = D.enh[P.weapon], c = [80, 160, 240][e], k = [0, 1, 2][e]; if (e >= 3 || P.col < c || n('stone') < k) return true; P.col -= c; add('stone', -k); D.enh[P.weapon]++; sfx.clang(); ctx.weaponHud(); toast(`${ctx.weaponName()[L()]}　+${D.enh[P.weapon]}`, 1.8); ctx.autosave(); return true; },
    'smith-venom': () => { if (!n('fang') || P.col < 120) return true; P.col -= 120; add('fang', -1); D.venom[P.weapon] = true; sfx.clang(); toast(pick(['武器附加　輕度中毒', 'Weapon now carries mild poison']), 2); ctx.weaponHud(); ctx.autosave(); return true; },
    'scout-nest': () => { const c = ctx.hung() >= 3 ? 0 : 100; if (P.col < c) return true; P.col -= c; D.nest.known = true; ensureMouth(); ctx.closeMenu(); prompt(pick(['地圖上標出了今天的巢穴：一棵倒伏巨木的根底下。', "Today's nest is marked on your map: under the roots of a fallen giant."]), 3.4); refresh(); ctx.autosave(); },
    'nest-share': () => { D.nest.choice = 'share'; G.flags.add(FLAGS.shared); ctx.closeMenu(); G.time += 180; ctx.fade(async () => { clearSquad(); await advance('guild-charter', 'nest'); P.hp = CFG.maxHp; prompt(pick(G.faction === 'dark' ? ['三個小時裡，霧回流了九次。有人替你們清掉了洞口的蜘蛛，解放隊一靠近，她就退回霧中。', 'In three hours the mist returns nine times. Someone clears the spiders from the entrance, and steps back into the mist whenever the squad comes near.'] : ['三個小時裡，霧回流了九次。解放隊出來了，留下一個人陪你。', 'In three hours the mist returns nine times. The squad comes out and leaves one of them with you.']), 6); enterNest('mouth'); }); },
    'nest-race': () => { D.nest.choice = 'race'; G.flags.add(FLAGS.raced); ctx.closeMenu(); ctx.fade(async () => { clearSquad(); await advance('guild-charter', 'nest'); enterNest('crack'); prompt(pick(['裂縫很窄。身後傳來解放隊的罵聲，前面傳來別的聲音。', 'The crack is tight. Behind you the squad is cursing. Ahead, something else is moving.']), 4); }); },
    rest: () => { ctx.closeMenu(); ctx.fade(() => { P.hp = CFG.maxHp; P.st = CFG.staminaMax; P.poison = 0; ctx.autosave(); prompt(pick(['營火劈啪作響。你的 HP 全滿了。', 'The fire crackles. Your HP is full.']), 2.4); }); },
  };

  // ------------------------------------------------------------------ 互動目標（S14）
  const targets = createInteractTargets({ margin: 0.5, range: 2.6, blocked: () => ctx.busy() || !!game || !!P.ride });
  const button = $('interact-prompt'); let shown = '';
  const showPrompt = (t) => { const s = t ? (touch ? '' : 'E　') + t.prompt : ''; if (s === shown) return; shown = s; button.disabled = !s; button.classList.toggle('show', !!s); if (s) button.textContent = s; };
  function interact() { if (game) { pullInput(); return true; } const id = targets.getInteractTarget(); if (!id) return false; return targets.dispatch({ id: 'world.interact', target: id, time: performance.now() }) === 'accepted'; }
  // 用 click 而不是 pointerdown：手指還沒放開就開對話視窗，放開時會誤點到視窗裡的選項
  button.addEventListener('click', (e) => { e.preventDefault(); button.blur(); interact(); });
  const say = (zh, en) => pick([zh, en]);
  function candidates() {
    const Z = ctx.zone(), out = [], calm = !ctx.inCombat(), put = (id, x, z, range, text, use) => out.push({ id, distance: Math.hypot(P.pos.x - x, P.pos.z - z), range, prompt: text, use, available: calm });
    for (const e of people.values()) if (e && e.who && e.zone === Z && Math.abs((e.y || 0) - P.pos.y) < 2.5) put('npc-' + e.key, e.p.g.position.x, e.p.g.position.z, e.range || 2.8, `${say('交談', 'Talk')}　·　${pick(CAST_INFO[e.who].n)}`, () => talkTo(e.who));
    const s = travel.near(); if (s && P.pos.y < 1) put('stone-' + s.id, stoneAt[s.id][0], stoneAt[s.id][1], 2.6, `${say('路石', 'Waystone')}　·　${pick(PLACES[s.id])}`, () => ctx.openMenu('map'));
    if (Z === 'forest') {
      if (P.deck) put('lift-down', lift.board[0], lift.board[2], 2.1, say('搭升降籃下樓', 'Ride down'), () => rideTo(false)); else if (lift.y < 0.5) put('lift', LIFT.x, LIFT.z, 2, `${say('搭升降籃', 'Ride the lift')}　·　${step('last-pull') === 'last' ? say('免費', 'free') : fare() + ' Col'}`, boardLift);
      if (step('mist-bells') === 'backpack') { const b = ctx.lastTree(); put('backpack', b.x, b.z, 2.8, say('查看樹洞裡的舊背包', 'Look at the old backpack'), async () => { add('mapB'); G.flags.add(FLAGS.sonMap); await advance('mist-bells', 'backpack'); sfx.quest?.(); prompt(say('半張地圖。畫的不是森林，是一座建在水上的城。', 'Half a map. Not of a forest: a city built on water.'), 4.4); backpack.visible = false; }); }
      if (mouth?.g.visible && mouth.spot === D.nest.spot) { const m = mouth.mouth, c = mouth.crack; if (D.nest.choice) { put('nest', m.x, m.z, 3, say('進入女王蜘蛛巢穴', "Enter the queen spider's nest"), () => ctx.fade(() => enterNest('mouth'))); if (D.nest.choice === 'race') put('crack', c.x, c.z, 2.4, say('鑽進裂縫', 'Squeeze through the crack'), () => ctx.fade(() => enterNest('crack'))); } else if (!squad.length) put('nest', m.x, m.z, 3, say('洞口吹出酸冷的風', 'Cold, sour air from the hole'), () => prompt(say('先向斥候問清楚今天的狀況再進去。', 'Ask the scout about today before going in.'), 2)); }
    }
    ctx.zoneTargets(put, say, { D, n, add, advance, step, st });
    return out;
  }

  // 第三棵指標樹下的舊背包
  const backpack = new THREE.Group(); { const m = new THREE.MeshStandardMaterial({ color: 0x6b5236, roughness: 0.95 }), b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.26, 3, 3, 3), m); { const p = b.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - Math.max(0, y) * 0.5)); p.setZ(i, p.getZ(i) * (1.15 - Math.abs(y) * 0.6)); } b.geometry.computeVertexNormals(); } b.position.y = 0.26; const f = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.3), m); f.position.set(0, 0.5, 0.03); f.rotation.x = 0.25; const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.2), new THREE.MeshStandardMaterial({ color: 0xe4d4aa, side: THREE.DoubleSide })); pp.position.set(0.05, 0.6, 0.02); pp.rotation.set(-0.5, 0.2, 0.2); const l = new Lamp(0xffd68a, 5, 5, 2); l.position.y = 0.9; backpack.add(b, f, pp, l); backpack.visible = false; forest.add(backpack); }

  // ------------------------------------------------------------------ 每幀
  const look = V(0, 1.6, 0);
  function updatePeople(dt) {
    const Z = ctx.zone(), open = ctx.menuOpen() && cur; look.copy(P.pos);
    for (const e of people.values()) { if (!e) continue; const near = e.zone === Z, d = near ? dist(e.p.g.position) : 999; e.p.g.visible = near && d < (e.extra ? 48 : 70); if (!e.p.g.visible || d > 46) continue;
      const talking = open && cur.who === e.who, meet = d < 6.5 && Math.abs((e.y || 0) - P.pos.y) < 3; if (talking) { let a = Math.atan2(P.pos.x - e.p.g.position.x, P.pos.z - e.p.g.position.z) - e.p.g.rotation.y; while (a > Math.PI) a -= 6.283; while (a < -Math.PI) a += 6.283; if (e.who !== 'crystal' && e.who !== 'matilda' && e.who !== 'owen') e.p.g.rotation.y += a * Math.min(1, dt * 5); } else { let a = e.home0 ?? (e.home0 = e.at[2]); if (e.who === 'ram' && !e.retired) a = P.ride || game || lift.y > 0.1 ? -2.45 : -0.45; // 拉繩時面向繩子，閒著時面向來搭籃的人
        let b = a - e.p.g.rotation.y; while (b > Math.PI) b -= 6.283; while (b < -Math.PI) b += 6.283; e.p.g.rotation.y += b * Math.min(1, dt * 2); }
      const work = e.who === 'ram' ? (e.retired ? 'fold' : P.ride || game || lift.y > 0.1 ? 'haul' : 'fold') : meet && e.work !== 'hammer' && e.work !== 'draw' && e.work !== 'count' ? null : e.work; e.p.update(Math.min(dt, 0.05), G.wall, { look: meet ? look : null, talking, work });
      const need = { owen: st('mist-bells') !== 'done', clerk: st('guild-charter') !== 'done', ram: st('last-pull') !== 'done', tor: ['sketch', 'work'].includes(step('last-pull')) }[e.who] ?? true; // 任務結束後收起金色游標
      if (e.cur) { e.cur.rotation.y += dt * 1.6; e.cur.position.y = e.p.H + 0.42 + Math.sin(G.wall * 2 + e.at[0]) * 0.04; e.cur.visible = need && !P.dead && d < 38; } }
    if (ctx.busy()) { showPrompt(null); pull.classList.remove('on'); } else if (game) pull.classList.add('on');
  }
  function update(dt) {
    travel.step(dt); const v = travel.view(); darkEl.style.opacity = v.dark; if (v.notice && v.notice !== lastNote) toast(v.notice, 2.6); lastNote = v.notice;
    for (const [id, s] of Object.entries(stoneObj)) s.set(travel.usable(id), G.now);
    updateLift(dt); W.update(dt, G.now); if (ctx.busy() || game || P.ride) targets.update([]); else if ((scanT -= dt) <= 0) { scanT = 0.07; targets.update(candidates()); } showPrompt(targets.current); // 互動目標一秒掃 14 次就夠
    if (ctx.zone() === 'forest' && P.pos.z > 0) D.mud = 'mist';
    // 走近今天的巢穴：解放隊已經在洞口整備；沒買情報的人也可以自己找到
    if (mouth && ctx.zone() === 'forest' && step('guild-charter') === 'nest' && !D.nest.choice) { const d = dist(mouth.mouth); if (d < 75) placeSquad(); if (d < 26 && !D.nest.known) { D.nest.known = true; toast(pick(['找到今天的女王蜘蛛巢穴', "Found today's queen spider nest"]), 2.4); refresh(); ctx.autosave(); } }
  }
  let lastNote = '', scanT = 0;

  // ------------------------------------------------------------------ 存檔、日誌與道具頁
  const save = () => ({ ...JSON.parse(JSON.stringify(D)), log: log.exportJSON() });
  const ITEM_ID = { potion: 'healing_potion', rope: 'rope', torch: 'torch', leather: 'tanned_hide', stone: 'labyrinth_greystone', wood: 'item-f003-treant-heartwood', fang: 'item-f003-queen-spider-fang', proof: 'item-f003-guild-proof', ...KEY_ID };
  const saveItems = () => Object.entries(ITEM_ID).filter(([k]) => n(k) > 0).map(([k, id]) => ({ item_id: id, qty: n(k) }));
  // 測試用：直接把任務推到指定步驟之後
  async function quick(id, steps) { await log.accept(3, id); for (const s of steps) await log.advance(3, id, s); refresh(); }
  function load(raw) { const d = raw ? JSON.parse(JSON.stringify(raw)) : null, base = FRESH(); D = Object.assign(FRESH(), d || {}); D.nest = Object.assign(base.nest, d?.nest || {}); D.log = undefined; qRaw = d?.log || null; openLog(); openShops(); openTravel(); lift.setMachine(G.flags.has(FLAGS.built)); lift.set(0); P.ride = null; P.deck = null; W.setMapDone(st('mist-bells') === 'done'); clearSquad(); if (st('guild-charter') !== 'unknown') ensureMouth(); else dropMouth(); placeRam(); syncProps(); }
  const syncProps = () => { backpack.visible = step('mist-bells') === 'backpack'; const b = ctx.lastTree(); backpack.position.set(b.x, 0, b.z); };
  function reset() { load(null); }
  // 直接跳關或舊存檔沒有任務資料時，補上該階段必然完成的步驟
  async function assume(stage) { if (stage >= 2 && st('mist-bells') === 'unknown') { await log.accept(3, 'mist-bells'); await log.advance(3, 'mist-bells', 'accept'); await log.advance(3, 'mist-bells', 'hang'); syncProps(); } if (stage === 4 || stage === 3) D.passOpen = true; if (stage === 2) await keyTo(); else if (stage > 2 && st('jade-key') !== 'done') { await keyTo('follow'); await log.claim(3, 'jade-key'); } refresh(); }
  const itemsHtml = () => { const l = Object.keys(ITEMS).filter(i => !field[i] && n(i) > 0); return l.length ? caption(pick(['素材與物品　/　ITEMS', 'ITEMS'])) + l.map(i => rowB('noop', `${pick(ITEMS[i].n)}${n(i) > 1 ? ' ×' + n(i) : ''}`, pick(ITEMS[i].d), ITEMS[i].key ? 'seal' : 'next')).join('') : ''; };
  const questHtml = () => { const l = log.entries(); if (!l.length) return ''; return caption(pick(['任務　/　QUESTS', 'QUESTS'])) + l.map(q => { const d = QUESTS.find(x => x.id === q.id), nx = q.next && d.steps.find(s => s.id === q.next.id); return rowB('noop', L() ? d.title_en : d.title, q.state === 'done' ? pick(['已完成', 'Complete']) : nx ? (L() ? nx.en : nx.text) : '', q.state === 'done' ? 'check' : 'journal'); }).join(''); };
  const stonesHtml = () => caption(pick(['路石　/　WAYSTONES', 'WAYSTONES'])) + Object.keys(stoneAt).map(id => { const ok = travel.usable(id), here = dist({ x: stoneAt[id][2], z: stoneAt[id][3] }) < 10; return rowB(ok ? 'go:' + id : 'noop', pick(PLACES[id]), here ? pick(['你在這裡', 'You are here']) : ok ? pick(['傳送', 'Travel']) : pick(['還沒走到過', 'Not visited yet']), here ? 'check' : ok ? 'next' : 'seal', here); }).join('');
  // 目前支線的目標（顯示在右上角，主線目標之下）；《翡翠秘鑰》與鈴的前半段就是主線目標，不重複顯示
  const sideGoal = () => { if (ctx.zone() === 'nest') return ''; const e = log.entries().filter(q => q.state !== 'done' && q.next && q.id !== 'jade-key' && !(q.id === 'mist-bells' && q.next.id !== 'return')).at(-1); if (!e) return ''; const d = QUESTS.find(x => x.id === e.id), s = d.steps.find(x => x.id === e.next.id); return `${L() ? d.title_en : d.title}：${L() ? s.en : s.text}`; };
  // 支線在小地圖上的標記
  const relang = () => { shown = ' '; openTravel(); };
  const stone = (id) => ({ x: stoneAt[id][0], y: 0, z: stoneAt[id][1] });
  const markers = () => { const out = []; if (ctx.zone() === 'forest') { for (const e of people.values()) if (e?.cur && e.zone === 'forest') out.push([e.p.g.position.x, e.p.g.position.z, e.who === 'smith' || e.who === 'crystal' || e.who === 'scout' ? '#42b7aa' : '#f6c85f']); if (mouth && D.nest.known) out.push([mouth.mouth.x, mouth.mouth.z, '#d9a8ff']); for (const id of ['town', 'edge', 'clearing']) out.push([stoneAt[id][0], stoneAt[id][1], '#8ee8ff']); } return out; };

  return { place: W, eachPerson: (fn) => { for (const e of people.values()) if (e?.p?.g?.visible) fn(e.p.g); }, relang, stone, saveItems, quick, keyTo, keyDone, start, update, updatePeople, interact, action, npcHtml, heading, itemsHtml, questHtml, stonesHtml, sideGoal, markers, save, load, reset, assume, mirror, advance, step, st, add, n, spawnPass: (Z) => { for (const id of ['pass', 'dessel']) { const a = stoneAt[id]; stoneObj[id] = makeWaystone(ctx.passGroup, a[0] - PASS.x, a[1]); Z.obstacles.push({ x: a[0] - PASS.x, z: a[1], r: 0.62, h: 2 }); } preloadPeople().then(() => populate(PASS_ROSTER(Z))); },
    get data() { return D; }, get squadHere() { return squad.length > 0 && !!mouth; }, get mouth() { return mouth; }, get game() { return game; }, lift, W, targets, travel: () => travel, talkTo, syncProps, people, cap, travelTo: go, leaveTalk() { cur = null; }, enhK: (i) => 1 + D.enh[i] * 0.06, venom: (i) => D.venom[i], enh: (i) => D.enh[i], placeSquad, ensureMouth };
}
