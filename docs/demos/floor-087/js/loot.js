// 寶箱、承力楔、背包與折痕圖。內容寫在 maze-text.js；開過、撿過的都記在 progress.js，只給一次。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { Animator, compileClips } from './rig.js';
import { CHEST } from './foes-clips.js';
import { CHESTS, COL, HUD_TEXT as T, ITEMS, MAZE_TEXT, SWORD_A } from './maze-text.js';

const smooth = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** list：寶箱 [{ id, at: [x, y, z], yaw, level }] */
export function createLoot(kit, rigs, points, list, sockets) {
  const { body, audio, progress, run } = kit, clips = compileClips(rigs.chest, CHEST), P = new THREE.Vector3();
  const chests = list.map((c) => {
    const actor = rigs.chest.actor(), o = { ...c, actor, lit: 0 };
    o.anim = new Animator(rigs.chest, actor, clips, (e) => { if (e === 'unlock') audio.fx('lever', .45, 1.7); if (e === 'open') audio.fx('chest', .7, 1); });
    actor.pos.set(...c.at);
    actor.yaw = c.yaw;
    body.add(new THREE.BoxGeometry(1.1, .72, .74).applyMatrix4(new THREE.Matrix4().makeRotationY(c.yaw).setPosition(c.at[0], c.at[1] + .36, c.at[2])));
    return o;
  });
  const opened = (c) => progress.chests.includes(c.id);
  function open(c) {
    if (opened(c)) return;
    progress.mark('chests', c.id);
    c.anim.play('open', { fade: .05, restart: true });
    run(.01, () => {}, give(CHESTS[c.id]), .95);
    kit.dirty();
  }
  /** 立刻放進背包（箱子一開就存檔，中途離開也不會少拿），回傳稍後才顯示「獲得」的函式 */
  function give({ col = 0, items = {} }) {
    const out = [];
    for (const [id, n] of Object.entries(items)) { progress.item(id, n); out.push([ITEMS[id].name, n]); }
    if (col) { progress.set({ col: progress.col + col }); out.push([COL, col, true]); }
    if (items.sword) progress.set({ sword: 'b' });
    return () => { audio.fx('pickup', .6, 1); kit.onGain(out); if (items.sword) kit.onNote('newSword', 5200, 3400); };
  }

  // ---- 承力楔：守楔者倒下後留在地上，撿起後拿回承力核心插上
  const ids = ['low', 'high'], wedges = ids.map((id) => ({ id, actor: rigs.wedge.actor(), at: [0, 0, 0], level: id === 'low' ? 0 : 2, state: 'hidden', k: 0 }));
  const front = [Math.sin(kit.socketYaw), Math.cos(kit.socketYaw)];
  const seated = (w) => progress.seats > 0 && progress.wedges.indexOf(w.id) < progress.seats && progress.wedges.includes(w.id);
  /** 插在第 i 個楔口裡的姿勢；k 由 0（剛對準）到 1（推到底） */
  function seatPose(w, i, k) {
    const [sx, sy, sz] = sockets[i], d = .66 - .60 * k;
    w.actor.pos.set(sx + front[0] * (d - .42), sz, -sy + front[1] * (d - .42));
    w.actor.yaw = kit.socketYaw;
    w.actor.tilt = Math.PI / 2;
    w.level = 1;
  }
  /** 留在地上：楔尖朝下卡進鋼板接縫 */
  function drop(id, pos) {
    const w = wedges[ids.indexOf(id)];
    Object.assign(w, { state: 'ground', level: id === 'low' ? 0 : 2 });
    w.actor.pos.set(pos.x, pos.y - .07, pos.z);
    w.actor.yaw = .6;
    w.actor.tilt = .16;
    w.at = [pos.x, pos.y, pos.z];
  }
  function take(w) {
    if (w.state !== 'ground') return;
    w.state = 'hidden';
    progress.mark('wedges', w.id);
    progress.item('wedge', 1);
    audio.fx('done', .5, 1.1);
    kit.onGain([[ITEMS.wedge.name, 1]]);
    kit.onNote(progress.wedges.length === 2 ? 'wedge2' : 'wedge', 5600, 3200);
    kit.dirty();
  }
  let seating = false;
  function seat() {
    const i = progress.seats, id = progress.wedges[i];
    if (seating || !id) return;
    const w = wedges[ids.indexOf(id)];
    seating = true;
    w.state = 'seat';
    audio.fx('lever', .5, .9);
    run(1.1, (k) => seatPose(w, i, k), () => {
      seating = false;
      progress.item('wedge', -1);
      progress.set({ seats: i + 1 });
      audio.fx('plate', .8, .7);
      kit.shake(.25);
      kit.onNote(i ? 'seat2' : 'seat1');
      kit.dirty();
    });
  }
  function restore() {
    seating = false;
    chests.forEach((c) => { const o = opened(c); c.anim.play(o ? 'open' : 'closed', { fade: 0, restart: true, at: o ? 1.69 : 0 }); c.anim.update(.001); c.lit = o ? 1 : 0; });
    wedges.forEach((w) => {
      const n = progress.wedges.indexOf(w.id);
      if (n >= 0 && seated(w)) { w.state = 'seat'; seatPose(w, n, 1); } else if (n < 0 && progress.slain.includes(`keeper-${w.id}`)) drop(w.id, kit.elite(w.id)); else w.state = 'hidden';
    });
  }
  restore();

  const things = [
    ...chests.map((c) => ({ id: `m-chest-${c.id}`, at: c.at, range: 2.1, ...MAZE_TEXT.chest, ready: () => !opened(c), use: () => open(c) })),
    ...wedges.map((w) => ({ id: `m-wedge-${w.id}`, get at() { return w.at; }, range: 2.3, ...MAZE_TEXT.wedge, ready: () => w.state === 'ground' && w.level === kit.level, use: () => take(w) })),
    { id: 'm-seat', at: kit.socketAt, range: 2.2, ...MAZE_TEXT.seat, ready: () => !seating && progress.step === 2 && progress.wedges.length > progress.seats, use: seat }
  ];

  return {
    things, chests, wedges, restore, drop, give,
    update(dt) {
      for (const c of chests) {
        c.actor.visible = kit.shown(c.level);
        if (!c.actor.visible) continue;
        c.anim.update(dt);
        if (opened(c)) c.lit = Math.min(1, c.lit + dt * .8);
        kit.light(c.actor);
      }
      for (const w of wedges) { w.actor.visible = w.state !== 'hidden' && kit.shown(w.level); if (w.actor.visible) kit.light(w.actor); }
      rigs.chest.update();
      rigs.wedge.update();
    },
    decals(out) { for (const c of chests) if (c.actor.visible) out.shade(c.at[0], c.at[1], c.at[2], .95, .42); },
    /** 光點：開過的寶箱內光、還沒撿的承力楔 */
    glows(out) {
      for (const c of chests) if (c.actor.visible && c.lit > 0) out.add(P.set(c.at[0], c.at[1] + .42, c.at[2]), -1.15, [2.1, 1.3, .5], smooth(c.lit));
      for (const w of wedges) if (w.state === 'ground' && w.actor.visible) out.add(P.set(w.at[0], w.at[1] + .3, w.at[2]), -.95, [3.2, 1.9, .65], .8 + .2 * Math.sin(kit.time * 2.4));
    },
    /** 背包對話框的內容 */
    bag(el, refresh) {
      const L = kit.L, node = (tag, text, attr = {}) => { const e = document.createElement(tag); if (text != null) e.textContent = text; for (const k in attr) e.setAttribute(k, attr[k]); return e; };
      const icon = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };
      const row = (o, id, count) => {
        const li = node('li', null, { class: `it ${o.rarity.toLowerCase()}` }), box = node('div'), b = node('b', L(o.name) + (count > 1 ? ` ×${count}` : ''));
        box.append(b, node('small', `${L(T[o.kind])}・${L(o.note)}`));
        li.append(icon(o.mark), box);
        if (id === 'sword' || id === 'plain') {
          const on = (progress.sword === 'b') === (id === 'sword'), x = node('button', L(on ? T.equipped : T.equip), { type: 'button', class: 'sw', 'aria-pressed': String(on) });
          x.disabled = on;
          x.onclick = () => { progress.set({ sword: id === 'sword' ? 'b' : 'a' }); refresh(); };
          li.append(x);
        }
        return li;
      };
      const have = Object.keys(ITEMS).filter((id) => progress.bag[id]), ul = node('ul', null, { class: 'items' });
      if (progress.bag.sword) ul.append(row({ ...ITEMS.sword, rarity: 'Common', name: SWORD_A, note: { zh: '進入聖殿時帶著的劍。', en: 'The sword you carried in.' } }, 'plain', 1));
      ul.append(...have.map((id) => row(ITEMS[id], id, progress.bag[id])));
      el.replaceChildren(node('p', `${L(COL)}　${progress.col.toLocaleString()}`, { class: 'col' }), ul);
      if (!ul.children.length) ul.append(node('li', L(T.empty)));
      el.append(node('h3', `${L(T.map)}・${L([T.storeyLow, T.storeyMain, T.storeyHigh][kit.level])}`));
      if (progress.bag.map) el.append(kit.map()); else el.append(node('p', L(T.noMap), { class: 'fine' }));
      el.append(node('p', L(T.trialNote), { class: 'fine' }));
    }
  };
}

/** 折痕圖：依樓層畫出通道、機關與目前位置。kit 需有 level、listener、info、low、high */
export function drawMap(kit, L) {
  const S = 'http://www.w3.org/2000/svg', svg = document.createElementNS(S, 'svg'), el = (tag, attr) => { const e = document.createElementNS(S, tag); for (const k in attr) e.setAttribute(k, attr[k]); svg.append(e); return e; };
  const mark = (x, y, kind) => el('path', { class: `mk ${kind}`, d: kind === 'lift' ? `M${x - 1.5} ${-y}a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0` : kind === 'chest' ? `M${x - 1.2} ${-y - .9}h2.4v1.8h-2.4z` : `M${x} ${-y - 1.5}l1.3 1.5l-1.3 1.5l-1.3-1.5z` });
  const { progress, info, low, high } = kit, [CX, CY] = info.center, p = kit.listener, dt = Math.PI * 2 / info.n;
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', L(T.map));
  svg.setAttribute('class', 'map');
  const line = (a, b, w, cls) => el('line', { x1: a[0], y1: -a[1], x2: b[0], y2: -b[1], 'stroke-width': w, class: cls });
  if (kit.level === 1) {
    svg.setAttribute('viewBox', '-42 -150 84 104');
    const at = (r, a) => [CX + r * Math.cos(a), CY + r * Math.sin(a)], ang = (s) => Math.PI / 2 + dt * s, wall = (r, a0, a1, cls) => { const [x0, y0] = at(r, a0), [x1, y1] = at(r, a1); el('path', { class: cls, d: `M${x0} ${-y0}A${r} ${r} 0 0 0 ${x1} ${-y1}` }); };
    el('circle', { cx: CX, cy: -CY, r: 15.6, class: 'room' });
    el('circle', { cx: CX, cy: -CY, r: 2.6, class: 'core' });
    info.rings.forEach(([a, b]) => el('circle', { cx: CX, cy: -CY, r: (a + b) / 2, class: 'ring', 'stroke-width': b - a }));
    // 環與環之間、同一環相鄰兩格之間：走不通的畫成牆
    const g = kit.graph(), ok = (a, b) => (g[a] ?? []).some((c) => (c === 'A' ? 'A' : `${c[0]},${c[1]}`) === b);
    for (let r = 0; r < 3; r++) for (let s = 0; s < info.n; s++) {
      const me = `${r},${s}`, next = `${r},${(s + 1) % info.n}`, inner = r ? `${r - 1},${s}` : 'A', rr = r ? (info.rings[r][0] + info.rings[r - 1][1]) / 2 : 16.2;
      if (!ok(me, next)) { const a = ang(s + .5); line(at(info.rings[r][0], a), at(info.rings[r][1], a), .7, 'wall'); }
      if (ok(me, inner)) { const h = info.holes.find(([w, q]) => w === r && q === s)?.[2] ?? ang(s); line(at(rr - 1.4, h), at(rr + 1.4, h), 3.4, 'gap'); wall(rr, ang(s - .5), h - 1.9 / rr, 'wall'); wall(rr, h + 1.9 / rr, ang(s + .5), 'wall'); } else wall(rr, ang(s - .5), ang(s + .5), 'wall');
    }
    line([0, 71], [0, 50], 8, 'path');
    line([0, 149], [0, 141], 4.4, 'path');
    info.levers.slice(1).forEach((l) => mark(...l.at, 'lever'));
    mark(...info.lift.at, 'lift');
  } else {
    const nodes = kit.level ? high.info.nodes : low.info.cells, edges = kit.level ? high.info.edges : low.info.edges.map(([a, b]) => ({ a, b, kind: 'F' }));
    svg.setAttribute('viewBox', kit.level ? '-28 -142 56 64' : '-30 -142 70 80');
    for (const e of edges) line(nodes[e.a].at, nodes[e.b].at, kit.level ? 2.2 : 3.8, `path ${e.kind}${kit.level && !high.down(e) ? ' up' : ''}`);
    for (const n of Object.values(nodes)) el('polygon', { class: 'room', points: Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; return `${n.at[0] + n.r * Math.cos(a)},${-(n.at[1] + n.r * Math.sin(a))}`; }).join(' ') });
    if (kit.level) high.info.levers.forEach((l) => mark(...l.at, 'lever'));
    else { low.info.mirrors.forEach((m) => mark(...low.info.cells[m.cell].at, 'lever')); low.info.gates.forEach((g) => { if (!progress.gates.includes(g.id)) { const a = g.yaw, h = 1.9; line([g.at[0] - Math.cos(a) * h, g.at[1] - Math.sin(a) * h], [g.at[0] + Math.cos(a) * h, g.at[1] + Math.sin(a) * h], .9, 'gate'); } }); }
    mark(...info.lift.at, 'lift');
  }
  if (p) { const a = -kit.yaw * 180 / Math.PI; el('path', { class: 'me', d: 'M0 -2.2L1.5 1.6L0 .8L-1.5 1.6Z', transform: `translate(${p.x} ${p.z}) rotate(${a})` }); }
  return svg;
}
