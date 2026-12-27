// 聖殿的升降台、沉脊層（折鏡與光門）、懸脊層（輪流收放的折橋）。由 labyrinth.js 載入模型後呼叫。
// 規則與 Blender 專案的 scripts/f087_storeys_plan.py 相同；座標在 assets/low.json、high.json、lift.json。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { World } from './physics.js';
import { MAZE_TEXT as TEXT } from './maze-text.js';

const smooth = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const mod = (a, n) => ((a % n) + n) % n;
const box = (w, h, d, x, y, z, yaw = 0) => new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z));
/** 骨骼姿勢陣列裡的一格：轉角 xyz、位移 xyz、縮放（見 rig.js） */
const slot = (rig, bone, k) => rig.id[bone] * 7 + k;
const near = (p, at, r) => Math.hypot(p.x - at.x, p.z - at.z) < r;

// ---- 引導線：繞過擋在格子中央的東西
/** 由折線目前的終點，沿著以 c 為圓心、半徑 r 的弧線繞到朝向 to 的那一側 */
function skirt(pts, c, r, to) {
  const from = pts.at(-1), a0 = Math.atan2(from[1] - c[1], from[0] - c[0]), a1 = Math.atan2(to[1] - c[1], to[0] - c[0]), d = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), n = Math.max(1, Math.ceil(Math.abs(d) / .3));
  for (let i = 0; i <= n; i++) pts.push([c[0] + r * Math.cos(a0 + d * i / n), c[1] + r * Math.sin(a0 + d * i / n)]);
}
/** 升降台那一格：台面兩側有矮欄，只能由前後兩個開口進出。to 為 null 時走上台面 */
function deckWay(pts, c, yaw, to) {
  const R = 2.75, on = Math.hypot(pts.at(-1)[0] - c[0], pts.at(-1)[1] - c[1]) < 2.05, aim = to ?? pts.at(-1);
  const doors = [1, -1].map((s) => [c[0] + s * R * Math.sin(yaw), c[1] + s * R * Math.cos(yaw)]), far = (d) => Math.hypot(d[0] - aim[0], d[1] - aim[1]), door = far(doors[0]) < far(doors[1]) ? doors[0] : doors[1];
  if (on && !to) { pts.push(c); return; }
  if (on) pts.push(c, door); else if (!to) { skirt(pts, c, R, door); pts.push(c); return; }
  skirt(pts, c, R, to);
}

// ------------------------------------------------------------------ 升降台
export const STOPS = [-2, 8, 21.6];
/**
 * 升降途中玩家改用一個跟著台面走的小碰撞空間（四周封閉），到站才換回場地的碰撞，這樣台面動得再快也不會把人甩下去或卡進井壁。
 * kit：labyrinth.js 提供的共用工具（body 場地碰撞、audio、light 所在位置的光、onLevel 換層通知）
 */
export function createLift(kit, rig, info) {
  const { body, audio } = kit, [bx, by] = info.at, x = bx, z = -by, actor = rig.actor();
  actor.pos.set(x, STOPS[1], z);
  actor.yaw = info.yaw;
  /** 台面、兩側矮欄與兩支桿座；closed 時四周全部圍起來 */
  const shape = (y, closed) => {
    const out = [new THREE.CylinderGeometry(1.92, 1.92, .35, 24).applyMatrix4(new THREE.Matrix4().makeTranslation(0, y - .175, 0))], n = 24;
    for (let i = 0; i < n; i++) {
      const a = (i + .5) / n * Math.PI * 2, side = Math.abs(Math.cos(a));                     // 模型的矮欄在左右兩側（x 軸），前後是出入口
      if (closed || side > Math.cos(62 * Math.PI / 180)) out.push(box(.12, closed ? 3 : 1.05, .56, Math.cos(a) * 1.80, y + (closed ? 1.5 : .52), Math.sin(a) * 1.80, -a));
    }
    for (const s of [-1, 1]) out.push(box(.36, .95, .46, s * 1.40, y + .47, 0));
    return out;
  };
  const merge = (list) => {
    const g = new THREE.BufferGeometry(), pos = [], nor = [], idx = [];
    for (const q of list) { const base = pos.length / 3; pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); for (const i of q.index.array) idx.push(i + base); q.dispose(); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  };
  const turn = new THREE.Matrix4().makeRotationY(info.yaw).setPosition(x, 0, z);
  const parked = STOPS.map((y) => { const b = body.add(merge(shape(y, false)).applyMatrix4(turn)); b.off = true; return b; });
  const cage = new World(merge(shape(0, true)).applyMatrix4(turn));
  let level = 1, ride = null;
  const on = (p) => near(p, { x, z }, 1.72) && Math.abs(p.y - actor.pos.y) < 1.2;
  const pull = (bone) => { let t = 0; kit.run(.6, (k) => { t = k < .5 ? k * 2 : 2 - k * 2; actor.pose[slot(rig, bone, 0)] = .55 * t; }); };
  function settle() { parked.forEach((b, i) => { b.off = !!ride || i !== level; }); }
  settle();
  const api = {
    get level() { return level; },
    get riding() { return !!ride; },
    get y() { return actor.pos.y; },
    get ride() { return ride; },
    on,
    /** 直接擺到某一層（換場、復活、讀檔） */
    set(l) { level = l; ride = null; actor.pos.y = STOPS[l]; settle(); },
    go(to, walker) {
      if (ride || to < 0 || to > 2 || !on(walker.pos)) return;
      pull(to > level ? 'up' : 'down');
      ride = { from: level, to, t: 0, wait: .7, dur: Math.abs(STOPS[to] - STOPS[level]) / 2.7 + 1.1, walker };
      settle();
      walker.world = cage;
      audio.fx('lever', .6, 1.4);
      audio.fx('turn', .7, .75, .5);
      kit.onLevel(level, to, true);
    },
    /** 包住 walker.update：途中先換到台面座標，算完再換回來 */
    carry(dt, walker, step) {
      if (!ride) return step();
      const w = walker;
      w.pos.y -= actor.pos.y;
      step();
      if (!(w.pos.y > -.6)) { w.pos.y = 0; w.vel.y = 0; }
      const l = Math.hypot(w.pos.x - x, w.pos.z - z);
      if (l > 1.55) { w.pos.x = x + (w.pos.x - x) * 1.55 / l; w.pos.z = z + (w.pos.z - z) * 1.55 / l; }
      ride.wait -= dt;
      if (ride.wait < 0) {
        ride.t = Math.min(1, ride.t + dt / ride.dur);
        actor.pos.y = STOPS[ride.from] + (STOPS[ride.to] - STOPS[ride.from]) * smooth(ride.t);
        audio.hum(.6 + .4 * Math.sin(ride.t * Math.PI));
      }
      w.pos.y += actor.pos.y;
      if (ride.t >= 1) {
        const from = ride.from;
        level = ride.to;
        ride = null;
        actor.pos.y = STOPS[level];
        settle();
        w.world = body;
        w.trail = [w.pos.clone()];
        audio.fx('plate', .7, .8);
        kit.onLevel(from, level, false);
      }
      return false;
    },
    /** 換場時中斷：台面停到出發的那一層 */
    cancel() { if (ride) { ride.walker.world = body; api.set(ride.from); } },
    update() { kit.light(actor); rig.update(); }
  };
  const lever = new THREE.Vector3(), at = { up: [0, 0, 0], down: [0, 0, 0] };
  const place = (k, sx) => { lever.set(sx, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), info.yaw); at[k][0] = x + lever.x; at[k][2] = z + lever.z; };
  place('up', -1.36);
  place('down', 1.36);
  const thing = (k, names, act, can, to) => ({ id: `m-${k}`, get at() { at[k][1] = actor.pos.y; return at[k]; }, range: 1.7, get name() { return names[level === 1 ? 0 : 1]; }, act, ready: () => !ride && can() && !!kit.listener && on(kit.listener), use: () => api.go(level + to, kit.walker) });
  api.things = [thing('up', TEXT.liftUp, TEXT.up, () => level < 2, 1), thing('down', TEXT.liftDown, TEXT.down, () => level > 0, -1)];
  return api;
}

// ------------------------------------------------------------------ 沉脊層：把光引到門上
const STEP6 = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], BEAM_DIR = 5, BEAM_FROM = '0,0';
const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const go6 = (c, k) => { const [q, r] = c.split(',').map(Number), s = STEP6[mod(k, 6)]; return `${q + s[0]},${r + s[1]}`; };

export function createLow(kit, rig, info, beam) {
  const { body, audio, progress, run } = kit, F = info.floor, actor = rig.actor();
  const edges = new Set(info.edges.map(([a, b]) => key(a, b))), gateOn = new Map(info.gates.map((g) => [key(...g.edge), g])), mirrorAt = new Map(info.mirrors.map((m, i) => [m.cell, i]));
  const mid = (c) => { const [x, y] = info.cells[c].at; return new THREE.Vector3(x, F + info.beam, -y); };
  const set = (bone, k, v) => { actor.pose[slot(rig, bone, k)] = v; };
  // 門板的碰撞；開著時關掉
  const walls = info.gates.map((g) => { const b = body.add(box(3.7, g.h, .34, g.at[0], F + g.h / 2, -g.at[1], g.yaw)); return b; });
  const pedestals = info.mirrors.map((m) => { const p = mid(m.cell); return body.add(new THREE.CylinderGeometry(.55, .55, 2, 10).translate(p.x, F + 1, p.z)); });
  let turned = [...progress.mirrors], line = [], hit = null, hold = 0, busy = -1, grown = 0, spin = 0;
  const opened = () => new Set(progress.gates);
  /** 光走過的格子與被哪一道門擋下。門關著就停在門上 */
  function trace(mir, open) {
    let c = BEAM_FROM, d = BEAM_DIR;
    const path = [c], seen = new Set();
    for (;;) {
      const k = `${c}/${d}`;
      if (seen.has(k)) return { path, stop: null, dir: d };
      seen.add(k);
      const n = go6(c, d), e = key(c, n);
      if (!edges.has(e)) return { path, stop: null, dir: d };
      const g = gateOn.get(e);
      if (g && !open.has(g.id)) return { path, stop: g, dir: d };
      path.push(n);
      c = n;
      if (mirrorAt.has(c)) d = mod(mir[mirrorAt.get(c)] - d, 6);
      if (c === BEAM_FROM) return { path, stop: null, dir: d };
    }
  }
  const az = (d) => (30 + 60 * d) * Math.PI / 180, aim = new THREE.Vector3();
  function draw(keep) {
    const t = trace(turned, opened()), pts = [new THREE.Vector3(info.source[0], F + info.beam, -info.source[1]), ...t.path.slice(1).map(mid)];
    if (t.stop) { const l = t.stop.lock; pts.push(new THREE.Vector3(l[0], F + info.beam, -l[1])); } else {
      const h = body.cast(pts.at(-1), aim.set(Math.cos(az(t.dir)), 0, -Math.sin(az(t.dir))), 16);
      if (h) pts.push(h.point.clone().addScaledVector(aim, -.45));   // 離牆一點，光才不會從牆的另一面透出來
    }
    // 轉鏡之後，光從那面鏡子重新往前長
    let same = 0;
    for (let i = 0; i + 1 < Math.min(pts.length, line.length) && pts[i + 1].distanceToSquared(line[i + 1]) < .01; i++) same += pts[i].distanceTo(pts[i + 1]);
    line = pts;
    grown = keep ? 1e3 : Math.min(grown, same);
    const g = t.stop?.kind === 'light' ? t.stop : null;
    if (g?.id !== hit?.id) hold = 0;
    hit = g;
  }
  function openGate(g) {
    const i = info.gates.indexOf(g);
    progress.mark('gates', g.id);
    audio.fx('door', .55 * kit.near(g.at) + .2, .8);
    run(1.5, (k) => set(g.id, 4, -(g.h + .1) * k), () => { walls[i].off = true; });
    kit.dirty();
    if (g.kind === 'light') kit.onNote('lowGate');
  }
  function turn(i) {
    if (busy >= 0) return;
    busy = i;
    const from = turned[i];
    audio.fx('turn', .45, 1.35);
    run(.7, (k) => { spin = from + k; set(`mirror${i}`, 1, spin * Math.PI / 6); }, () => {
      busy = -1;
      turned = turned.map((m, j) => (j === i ? (m + 1) % 6 : m));
      set(`mirror${i}`, 1, turned[i] * Math.PI / 6);
      progress.set({ mirrors: [...turned] });
      audio.fx('plate', .35, 1.3);
      draw(false);
      kit.dirty();
    });
  }
  function crank() {
    const g = info.gates.find((q) => q.kind === 'crank');
    if (progress.gates.includes(g.id)) return;
    audio.fx('lever', .6, 1.4);
    run(.5, (k) => set('lever_d', 0, -.55 + 1.1 * k));
    openGate(g);
    kit.onNote('lowCrank');
  }
  function restore() {
    turned = [...progress.mirrors];
    busy = -1;
    const open = opened();
    info.mirrors.forEach((m, i) => set(m.id, 1, turned[i] * Math.PI / 6));
    info.gates.forEach((g, i) => { const o = open.has(g.id); set(g.id, 4, o ? -(g.h + .1) : 0); walls[i].off = o; });
    set('lever_d', 0, open.has('gateD') ? .55 : -.55);
    draw(true);
  }
  restore();
  /** 所在的格子 */
  const cellAt = (p) => {
    let best = null, d = 1e9;
    for (const [c, o] of Object.entries(info.cells)) { const l = Math.hypot(p.x - o.at[0], -p.z - o.at[1]); if (l < d) { d = l; best = c; } }
    return best;
  };
  /** 接著該做什麼：廣度優先找最短的走法，回傳要走過的格子，走到下一個要動手的地方為止 */
  function route(p, goal) {
    const start = cellAt(p), settle = (m, o) => { for (;;) { const s = trace(m, o).stop; if (!s || s.kind !== 'light') return o; o = new Set([...o, s.id]); } };
    const id = (c, m, o) => `${c}/${m.join('')}/${[...o].sort().join('')}`, first = { c: start, m: turned, o: settle(turned, opened()), from: null, act: false }, seen = new Set([id(start, turned, first.o)]), todo = [first];
    for (let i = 0; i < todo.length; i++) {
      const s = todo[i];
      if (s.c === goal) { const way = []; for (let q = s; q; q = q.from) way.unshift(q); const k = way.findIndex((q) => q.act); return way.slice(0, k < 0 ? way.length : k).map((q) => q.c); }
      const add = (c, m, o, act) => { const k = id(c, m, o); if (!seen.has(k)) { seen.add(k); todo.push({ c, m, o, from: s, act }); } };
      for (let d = 0; d < 6; d++) { const n = go6(s.c, d), e = key(s.c, n), g = gateOn.get(e); if (edges.has(e) && n !== BEAM_FROM && (!g || s.o.has(g.id))) add(n, s.m, s.o, false); }
      if (mirrorAt.has(s.c)) { const j = mirrorAt.get(s.c), m = s.m.map((x, q) => (q === j ? (x + 1) % 6 : x)); add(s.c, m, settle(m, s.o), true); }
      if (s.c === '-1,0' && !s.o.has('gateD')) add(s.c, s.m, new Set([...s.o, 'gateD']), true);
    }
    return null;
  }
  const g = info.crank.at, things = [
    ...info.mirrors.map((m, i) => { const p = mid(m.cell); return { id: `m-mirror${i}`, at: [p.x, F, p.z], range: 2.5, ...TEXT.mirror, ready: () => busy < 0, use: () => turn(i) }; }),
    { id: 'm-crank', at: [g[0], F, -g[1]], range: 2.2, ...TEXT.crank, ready: () => !progress.gates.includes('gateD') && cellAt(kit.listener) === '-1,0', use: crank }
  ];
  return {
    things, restore, cellAt, trace, info, walls, pedestals, get line() { return line; }, get turned() { return turned; },
    /** 引導線的折線；沒有路時為 null */
    way(p, goal = progress.wedges.includes('low') ? info.lift : info.elite) {
      const cells = route(p, goal);
      if (!cells) return null;
      const pts = [[p.x, p.z]], spot = (c) => { const [x, y] = info.cells[c].at; return [x, -y]; };
      cells.forEach((c, i) => {
        const me = spot(c), next = cells[i + 1], gap = next && [(me[0] + spot(next)[0]) / 2, (me[1] + spot(next)[1]) / 2];      // 相鄰兩格之間的通道口
        if (c === info.lift) deckWay(pts, me, kit.liftYaw, gap); else if (next && mirrorAt.has(c)) skirt(pts, me, 1.25, gap); else if (i || !next) pts.push(me);
        if (gap) pts.push(gap);
      });
      if (cells.at(-1) === '-1,0' && goal !== '-1,0' && !progress.gates.includes('gateD')) pts.push([g[0], -g[1]]);      // 停在捷徑的門前：線畫到桿子腳下
      return pts;
    },
    update(dt, seen) {
      if (hit) { hold += dt; if (hold > .6) { const q = hit; hit = null; openGate(q); run(.05, () => {}, () => draw(false), .7); } }
      if (!seen) return;
      grown += dt * 26;
      // 轉動途中先畫到鏡子為止
      const cut = busy >= 0 ? line.findIndex((q) => q.distanceToSquared(mid(info.mirrors[busy].cell)) < .01) : -1;
      beam.set(cut > 0 ? line.slice(0, cut + 1) : line, grown);
      kit.lightAt(actor, info.cells['1,-1'].at, F);
      rig.update();
    },
    hide() { beam.set([]); },
    /** 光點：鏡面上的反光、門上的受光鎖 */
    glows(out) {
      const open = opened();
      for (const p of line.slice(1, -1)) out.add(p, .55, [1.1, 1.5, 1.9]);
      if (line.length && !hit) out.add(line.at(-1), .4, [.7, .95, 1.2]);
      for (const q of info.gates) if (q.lock && !open.has(q.id)) out.add(aim.set(q.lock[0], F + info.beam, -q.lock[1]), hit === q ? .75 : .42, hit === q ? [3.2, 2.2, .9] : [.25, .5, 1.3]);
    }
  };
}

// ------------------------------------------------------------------ 懸脊層：山橋（琥珀）與谷橋（藍）輪流放下
export function createHigh(kit, rig, info) {
  const { body, audio, progress, run } = kit, F = info.floor, actor = rig.actor(), UP = -82 * Math.PI / 180;
  const set = (bone, k, v) => { actor.pose[slot(rig, bone, k)] = v; };
  const moves = info.edges.map((e, i) => ({ ...e, i })).filter((e) => e.kind !== 'F'), down = (e, f) => e.kind === 'F' || (e.kind === 'M') === (f === 0);
  for (const e of moves) {
    const [ax, ay] = e.pa, [bx, by] = e.pb, l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax), ux = (bx - ax) / l, uy = (by - ay) / l;
    e.deck = body.add(box(l + .1, .3, info.width, (ax + bx) / 2, F - .15, -(ay + by) / 2, a));
    // 收起的橋板直立在兩端，擋住缺口
    e.leaves = [[ax, ay, 1], [bx, by, -1]].map(([x, y, s]) => body.add(box(.25, 3, info.width, x + ux * .2 * s, F + 1.5, -(y + uy * .2 * s), a)));
  }
  let fold = progress.fold, k = fold, busy = false, stand = info.lift;
  function pose() { for (const e of moves) { const u = e.kind === 'M' ? k : 1 - k; set(`br${e.i}a`, 0, UP * u); set(`br${e.i}b`, 0, UP * u); } }
  function settle() { for (const e of moves) { const d = down(e, fold); e.deck.off = !d; e.leaves.forEach((b) => { b.off = d; }); } }
  const lever = (i, q) => set(`lever${i}`, 0, -.55 + 1.1 * q);
  function restore() { fold = k = progress.fold; busy = false; info.levers.forEach((l, i) => lever(i, fold)); pose(); settle(); }
  function pull() {
    if (busy) return;
    busy = true;
    const from = fold, to = 1 - fold;
    audio.fx('lever', .6, 1.4);
    audio.fx('turn', .65, 1.05, .25);
    // 收放期間：橋面不能走，擋板全部豎著
    for (const e of moves) { e.deck.off = true; e.leaves.forEach((b) => { b.off = false; }); }
    run(1.7, (q) => { k = from + (to - from) * q; pose(); info.levers.forEach((l, i) => lever(i, k)); }, () => { fold = to; busy = false; settle(); audio.fx('plate', .55, .9); kit.dirty(); });
    progress.set({ fold: to });
    kit.onNote(to ? 'foldB' : 'foldA');
  }
  restore();
  const center = (n) => info.nodes[n].at;
  /** 站著的平台；在橋上時為 null */
  const nodeAt = (p) => { for (const [n, o] of Object.entries(info.nodes)) if (Math.hypot(p.x - o.at[0], -p.z - o.at[1]) < o.r * .93) return n; return null; };
  function route(p, goal) {
    let from = nodeAt(p);
    if (!from) { let d = 1e9; for (const [n, o] of Object.entries(info.nodes)) { const l = Math.hypot(p.x - o.at[0], -p.z - o.at[1]); if (l < d) { d = l; from = n; } } }
    const has = new Set(info.levers.map((l) => l.node)), first = { n: from, f: fold, from: null, act: false }, seen = new Set([from + fold]), todo = [first];
    for (let i = 0; i < todo.length; i++) {
      const s = todo[i];
      if (s.n === goal) { const way = []; for (let q = s; q; q = q.from) way.unshift(q); const c = way.findIndex((q) => q.act); return way.slice(0, c < 0 ? way.length : c).map((q) => q.n); }
      const add = (n, f, act) => { if (!seen.has(n + f)) { seen.add(n + f); todo.push({ n, f, from: s, act }); } };
      for (const e of info.edges) if (down(e, s.f)) { if (e.a === s.n) add(e.b, s.f, false); if (e.b === s.n) add(e.a, s.f, false); }
      if (has.has(s.n)) add(s.n, 1 - s.f, true);
    }
    return null;
  }
  return {
    things: info.levers.map((l, i) => ({ id: `m-fold${i}`, at: [l.at[0], F, -l.at[1]], range: 2.2, ...TEXT.fold, ready: () => !busy, use: pull })),
    restore, nodeAt, info, moves, down: (e) => down(e, fold), get busy() { return busy; }, get fold() { return fold; },
    /** 踩穩時記下平台，掉落時回到這裡 */
    track(walker) { if (walker.grounded && Math.abs(walker.pos.y - F) < .4) stand = nodeAt(walker.pos) ?? stand; },
    fell: (p) => p.y < F - 3,
    get stand() { return stand; },
    /** 落點：平台中央；升降台那一格中間是井口，改站在外圈 */
    spot(yaw) { const [x, y] = center(stand); return stand === info.lift ? { at: [x - 1.6, F, -(y - 2.75)], yaw, pitch: -.1 } : { at: [x, F, -y], yaw, pitch: -.1 }; },
    home() { stand = info.lift; },
    way(p, goal = progress.wedges.includes('high') ? info.lift : info.elite) {
      const nodes = route(p, goal);
      if (!nodes) return null;
      const pts = [[p.x, p.z]];
      const spot = (n) => [center(n)[0], -center(n)[1]];
      nodes.forEach((n, i) => {
        const me = spot(n), next = nodes[i + 1], l = !next && n !== goal && info.levers.find((q) => q.node === n), at = l && [l.at[0], -l.at[1]];
        if (n === info.lift) deckWay(pts, me, kit.liftYaw, next ? spot(next) : at); else if (i || !next) pts.push(me);
        if (at) pts.push(at);
      });
      return pts;
    },
    update(seen) { if (!seen) return; kit.lightAt(actor, center('I5'), F); rig.update(); }
  };
}
