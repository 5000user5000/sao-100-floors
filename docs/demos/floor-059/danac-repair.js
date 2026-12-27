// Windmill repairs: the panel for the three kinds of repair and the four idle mills that wait for one.
import * as THREE from 'three';
import { createTimingBar } from '../../shared/puzzles/puzzles.js';
import { createGears, createSails, HOOKS, SAIL_NAMES } from './danac-puzzles.js';
import { MILLS } from './danac-city.js';
import { MILL_FACING } from './danac-outside.js';
import { bakeStatic } from './danac-batch.js';

// mill: index in MILLS. limp: the sails still turn, but shake; otherwise they stand still.
export const JOBS = [
  { id: 'west', mill: 0, level: 'gears_west', name: '西郊風車', what: '齒輪箱',
    text: '齒輪箱的蓋子敞著，兩根軸光禿禿的，拆下來的齒輪堆在工具箱裡。字條寫著：「換了新磨盤，要轉得比風軸快一倍。」' },
  { id: 'lane', mill: 5, level: 'sails_lane', limp: true, name: '南坡風車', what: '葉片',
    text: '葉片每轉一圈就頓一下，整座塔跟著輕輕發抖。新換的木格條比舊的重，六片葉片已經不平衡了。工具箱裡有幾個配重塊。' },
  { id: 'east', mill: 8, level: 'gears_east', name: '村口風車', what: '齒輪箱',
    text: '上回裝錯了齒輪，磨盤倒著轉，麥子全從進料口吐出來，只好整組拆掉重裝。軸架上多了一個空位，牌子上寫著「惰輪」。' },
  { id: 'corner', mill: 10, level: 'sails_corner', limp: true, name: '西南坡風車', what: '葉片',
    text: '這裡風最亂，陣風扯斷了兩片葉片上的木格條。風車晃得厲害，三組對面的葉片都得重新配平。' }
];
const flagOf = (job) => `f059_mill_${job.id}_repaired`;

const TITLES = {
  brake: ['三號風車 · 冷鋼制動桿', '指針走到金色區時壓下制動桿。共三段，一段比一段快。沒對準不會損壞，再壓一次就好。'],
  gears_west: ['西郊風車 · 齒輪箱', '風軸每轉 1 圈，磨盤要轉 2 圈。大齒輪帶小齒輪，小的會轉得比較快。'],
  gears_three: ['三號風車 · 齒輪箱', '新軸承裝好了。風軸每轉 1 圈，磨盤要轉 6 圈。B 和 C 裝在同一根軸上，會一起轉。'],
  gears_east: ['村口風車 · 齒輪箱', '磨盤要轉 4.5 圈，而且方向要和風軸相反。惰輪不影響速度，只會讓方向反過來。'],
  sails_lane: ['南坡風車 · 葉片配重', '讓對面的兩片葉片拉力相同。拉力 = 重量 × 離軸心的距離，再加上葉片原本的數字。配重塊不一定要用完。'],
  sails_corner: ['西南坡風車 · 葉片配重', '三組對面的葉片，兩邊拉力都要相同。']
};

const CSS = `
#repair { margin: auto; width: min(720px, calc(100vw - 20px)); max-height: calc(100dvh - 20px); overflow: auto; padding: 18px 20px; color: var(--ivory);
  background: rgba(9,15,24,.97); border: 1px solid var(--gold); border-radius: 8px; box-shadow: 0 18px 48px rgba(0,0,0,.6); font-family: var(--font-serif); }
#repair::backdrop { background: rgba(4,8,14,.45); }
#repair h2 { font-size: 18px; margin-bottom: 6px; } #repair p { font-size: 14px; line-height: 1.7; }
#repair svg { display: block; width: 100%; height: auto; max-height: 35dvh; margin: 10px 0; background: rgba(255,255,255,.03); border-radius: 6px; }
#repair svg text { fill: var(--ivory); font: 600 19px var(--font-mono); text-anchor: middle; paint-order: stroke; stroke: #0a1019; stroke-width: 4px; }
#repair .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 10px; } #repair .row > span { color: var(--muted); font-size: 13px; min-width: 5em; }
#repair button { min-height: 44px; min-width: 44px; padding: 6px 13px; color: var(--ivory); background: rgba(255,255,255,.06); border: 1px solid rgba(148,163,184,.4);
  border-radius: 5px; font: 600 14px var(--font-serif); cursor: pointer; }
#repair button:hover { border-color: var(--cyan); } #repair button:focus-visible { outline: 2px solid var(--cyan); outline-offset: 2px; }
#repair button[aria-pressed=true] { border-color: var(--cyan); background: rgba(125,234,255,.2); } #repair button.used { opacity: .5; }
#repair button.go { border-color: var(--gold); background: rgba(216,184,126,.2); color: #fde68a; }
#repair .hooks { display: grid; grid-template-columns: 1fr 1fr; gap: 0 18px; } #repair .hooks .row { flex-wrap: nowrap; } #repair .hooks .row > span { min-width: 3.6em; color: var(--ivory); }
#repair .hooks button { flex: 1; padding: 6px 4px; white-space: nowrap; } @media (max-width: 620px) { #repair { padding: 14px; } #repair .hooks { grid-template-columns: 1fr; } #repair .row { margin-top: 7px; gap: 6px; } #repair .row > span { min-width: 3.6em; } #repair button { padding: 6px 9px; } }
#repair .say { min-height: 3.4em; margin-top: 10px; } #repair .say.ok { color: #6ee7b7; } #repair .say.no { color: #fcd34d; }`;

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const svg = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
};
const press = (b, on) => b.setAttribute('aria-pressed', on);

function createPanel() {
  document.head.append(el('style', { textContent: CSS }));
  const title = el('h2', { id: 'repair-title' }), rule = el('p'), stage = el('div'), say = el('p', { className: 'say' }), foot = el('div', { className: 'row' });
  const box = el('dialog', { id: 'repair' }, title, rule, stage, say, foot);
  box.setAttribute('aria-labelledby', 'repair-title');
  say.setAttribute('role', 'status');
  document.body.append(box);
  let draw = null, frame = 0;
  const tell = (text, kind = '') => { say.textContent = text; say.className = `say ${kind}`; };
  const loop = (now) => { if (!box.open) return; draw?.(now / 1000); frame = requestAnimationFrame(loop); };
  box.addEventListener('close', () => { if (!box.open) { cancelAnimationFrame(frame); draw = null; } });

  const button = (text, act, className = '') => { const b = el('button', { type: 'button', textContent: text, className }); b.addEventListener('click', act); return b; };

  function show(level, { done, stand }) {
    const [head, text] = TITLES[level];
    title.textContent = head; rule.textContent = text;
    tell('');
    let over = false;
    const win = (message) => {
      if (over) return;
      over = true;
      stage.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      tell(message, 'ok');
      const leave = button('收工', () => box.close(), 'go');
      foot.replaceChildren(leave);
      leave.focus();
      done();
    };
    const kit = { win, tell, button, over: () => over };
    const made = level === 'brake' ? brake(kit) : level.startsWith('gears') ? gears(level, kit) : sails(level, kit);
    stage.replaceChildren(...made.parts);
    foot.replaceChildren(...made.actions, ...(stand ? [button(stand, () => { done(); box.close(); })] : []), button('先離開', () => box.close()));
    cancelAnimationFrame(frame);
    draw = made.draw;
    box.showModal();
    made.first.focus();
    frame = requestAnimationFrame(loop);
    panel.game = made.game;
  }

  function brake({ win, tell, button, over }) {
    const steps = [[0.42, 0.15], [0.55, 0.13], [0.68, 0.11]], now = () => performance.now();
    let k = 0, game;
    const goal = svg('rect', { y: 40, height: 44, fill: '#d8b87e', opacity: 0.75 }), hand = svg('rect', { y: 30, width: 6, height: 64, rx: 2, fill: '#7deaff' });
    const pins = [0, 1, 2].map((i) => svg('circle', { cx: 290 + i * 60, cy: 124, r: 11, fill: 'none', stroke: '#d8b87e', 'stroke-width': 3 }));
    const picture = svg('svg', { viewBox: '0 0 700 150', role: 'img', 'aria-label': '制動桿的時機條' }, svg('rect', { x: 50, y: 40, width: 600, height: 44, rx: 4, fill: '#1b2838' }), goal, hand, ...pins);
    const next = () => {
      const [speed, zone] = steps[k];
      game = createTimingBar({ speed, zone, attempts: Infinity, now });
      panel.game = game;
      goal.setAttribute('x', 50 + 600 * (game.state.target - zone)); goal.setAttribute('width', 1200 * zone);
    };
    next();
    const go = button('壓下制動桿', () => {
      if (over()) return;
      const r = game.input();
      if (!r.solved) { tell('齒輪沒咬住，制動桿彈了回來。等指針進到金色區再壓。', 'no'); return; }
      pins[k++].setAttribute('fill', '#d8b87e');
      if (k === steps.length) win('「喀鏘！」三段全部鎖死。葉片慢慢停下，刺耳的刮擦聲和火星都不見了。');
      else { tell(`第 ${k} 段卡住了，還有 ${steps.length - k} 段。`, 'ok'); next(); }
    }, 'go');
    return { parts: [picture], actions: [go], first: go, game, draw() { if (!over()) hand.setAttribute('x', 47 + 600 * game.pointer()); } };
  }

  function gears(level, { win, tell, button, over }) {
    const game = createGears(level), { teeth, slots } = game, NAME = { idle: '惰輪' }, label = (s) => NAME[s] || s;
    let held = null, trial = null, since = 0;
    const picture = svg('svg', { viewBox: '0 0 500 250', role: 'img', 'aria-label': '齒輪箱' });
    const wheel = (n, r, color) => {
      const p = [], out = r + r / n * 1.7, low = r - r / n * 1.9;
      for (let i = 0; i < n; i++) for (const [f, q] of [[-0.3, low], [-0.16, out], [0.16, out], [0.3, low]]) { const a = (i + f) / n * Math.PI * 2; p.push(`${(Math.cos(a) * q).toFixed(1)},${(Math.sin(a) * q).toFixed(1)}`); }
      return svg('g', {}, svg('polygon', { points: p.join(' '), fill: color, stroke: '#0a1019' }), svg('circle', { r: r * 0.16, fill: '#0a1019' }), svg('rect', { x: r * 0.3, y: -r * 0.06, width: r * 0.42, height: r * 0.12, fill: '#0a1019' }));
    };
    const COLOR = { A: '#d8b87e', B: '#8d9bab', C: '#b7c3d0', idle: '#6f9f8c', D: '#c98a5e' };
    let turning = [];
    const paint = () => {
      const long = slots.includes('C'), size = (s) => (game.put[s] === null ? 14 : teeth[game.put[s]]);
      const chain = long ? [['A', 'B'], ['C', ...(game.put.idle != null ? ['idle'] : []), 'D']] : [['A', 'B']];
      const width = chain.reduce((sum, list) => sum + list.reduce((w, s, i) => w + size(s) * (i && i < list.length - 1 ? 2 : 1), 0), 0) + size('A') + size(long ? 'D' : 'B');
      const unit = Math.min(470 / width, 210 / (2 * Math.max(...slots.map(size))));
      let x = 250 - width * unit / 2 + size('A') * unit, angle = 0, speed = 1;
      turning = [];
      picture.replaceChildren();
      const texts = [];
      for (const list of chain) list.forEach((s, i) => {
        const n = size(s), r = n * unit;
        if (i) { const before = size(list[i - 1]); x += (before + n) * unit; angle = Math.PI + Math.PI / n - angle * before / n; speed *= -before / n; }
        const empty = game.put[s] === null, g = empty ? svg('g', {}, svg('circle', { r: r * 0.95, fill: 'none', stroke: COLOR[s], 'stroke-width': 2, 'stroke-dasharray': '6 6' })) : wheel(n, r, COLOR[s]);
        // C lies behind B on the same shaft; where B is the larger one it lets C show through
        const part = svg('g', { transform: `translate(${x} 125)`, opacity: s === 'B' && long && n > size('C') ? 0.6 : 1 }, g);
        if (s === 'A' || s === 'B') picture.append(part); else picture.prepend(part);
        turning.push([g, angle, speed]);
        texts.push(svg('text', { x, y: s === 'B' && long ? 22 : s === 'C' ? 242 : 131 + (empty ? 0 : Math.min(r + 22, 110)) }, label(s)));
      });
      picture.append(...texts);
      for (const s of slots) { const i = game.put[s]; slotButtons[s].textContent = `${label(s)}：${i === null ? '空' : teeth[i] + ' 齒'}`; }
      gearButtons.forEach((b, i) => { press(b, held === i); b.classList.toggle('used', Object.values(game.put).includes(i)); });
    };
    const change = () => { trial = null; paint(); };
    const gearButtons = teeth.map((n, i) => button(`${n} 齒`, () => { held = held === i ? null : i; paint(); if (held !== null) tell(`拿起 ${n} 齒的齒輪，選一個位置裝上。`); }));
    const slotButtons = Object.fromEntries(slots.map((s) => [s, button('', () => {
      if (held !== null) { game.place(s, held); held = null; tell(''); } else if (game.put[s] !== null) game.clear(s); else tell('先選一顆齒輪。', 'no');
      change();
    })]));
    const words = (r) => `磨盤轉 ${+r.speed.toFixed(2)} 圈，方向${r.turn > 0 ? '和風軸相同' : '和風軸相反'}`;
    const test = button('試轉', () => {
      const r = game.run();
      if (!r) { tell('還有軸是空的，動力傳不到磨盤。', 'no'); return; }
      trial = r; since = 0;
      if (game.solved()) { win(`${words(r)}，剛剛好！齒輪咬得密實，磨盤穩穩地轉了起來。`); return; }
      const why = r.speed > game.goal ? '太快了' : r.speed < game.goal ? '太慢了' : '';
      tell(`${words(r)}。${[why && `${why}，要 ${game.goal} 圈`, r.turn !== game.turn && `方向要和風軸${game.turn > 0 ? '相同' : '相反'}`].filter(Boolean).join('；')}。`, 'no');
    }, 'go');
    const hint = button('提示', () => {
      const h = game.hint();
      tell(h ? (h[1] === null ? `${label(h[0])}先拿掉試試。` : `${label(h[0])} 可以裝 ${teeth[h[1]]} 齒。`) : '已經裝對了，按「試轉」看看。');
    });
    paint();
    let last = null;
    return {
      game, first: gearButtons[0], actions: [test, hint],
      parts: [picture, el('div', { className: 'row' }, el('span', { textContent: '齒輪' }), ...gearButtons), el('div', { className: 'row' }, el('span', { textContent: '裝到' }), ...slots.map((s) => slotButtons[s]))],
      draw(t) {
        since += trial ? Math.min(0.05, t - (last ?? t)) : 0; last = t;
        for (const [g, angle, speed] of turning) g.setAttribute('transform', `rotate(${((angle + speed * since * 0.6) * 180 / Math.PI).toFixed(2)})`);
      }
    };
  }

  function sails(level, { win, tell, button }) {
    const game = createSails(level), { weights } = game;
    let held = null, lean = 0;
    const N = SAIL_NAMES.length, at = (s, d) => [Math.sin(s * 2 * Math.PI / N) * d, -Math.cos(s * 2 * Math.PI / N) * d];
    const rotor = svg('g'), picture = svg('svg', { viewBox: '-230 -178 460 356', role: 'img', 'aria-label': '六片葉片與掛勾' }, rotor);
    const hooks = [];
    for (let s = 0; s < N; s++) { // a sail of lattice
      const lines = [-4.5, 4.5].map((x) => `M${x} -20V-144`); for (let y = -31; y > -144; y -= 11) lines.push(`M-13 ${y}H13`);
      rotor.append(svg('g', { transform: `rotate(${s * 360 / N})`, opacity: 0.45, stroke: '#b59b74', fill: 'none' }, svg('rect', { x: -13, y: -144, width: 26, height: 124 }), svg('path', { d: lines.join('') })));
    }
    rotor.append(svg('circle', { r: 12, fill: '#8d9bab' }));
    const pulls = SAIL_NAMES.map((name, s) => { const [x, y] = [[0, -156], [172, -78], [172, 90], [0, 170], [-172, 90], [-172, -78]][s]; const t = svg('text', { x, y }); picture.append(t); return t; });
    const paint = () => {
      const now = game.pull();
      SAIL_NAMES.forEach((name, s) => { pulls[s].textContent = `${name} ${now[s]}`; pulls[s].style.fill = now[s] === now[(s + N / 2) % N] ? '#6ee7b7' : '#fcd34d'; });
      hooks.forEach(({ s, h, dot, b }) => {
        const i = game.put.findIndex((q) => q && q[0] === s && q[1] === h);
        dot.replaceChildren(svg('circle', { r: i < 0 ? 5 : 12, fill: i < 0 ? '#0a1019' : '#c98a5e', stroke: '#d8b87e', 'stroke-width': 2 }), ...(i < 0 ? [] : [svg('text', { y: 5 }, String(weights[i]))]));
        b.textContent = i < 0 ? `${h} 公尺` : `${weights[i]} 公斤`;
        press(b, i >= 0);
      });
      picks.forEach((b, i) => { press(b, held === i); b.classList.toggle('used', !!game.put[i]); });
    };
    const picks = weights.map((w, i) => button(`${w} 公斤`, () => { held = held === i ? null : i; paint(); if (held !== null) tell(`拿起 ${w} 公斤的配重塊，選一個掛勾。`); }));
    const rows = SAIL_NAMES.map((name, s) => el('div', { className: 'row' }, el('span', { textContent: `${name} ${game.own[s]}` }), ...Array.from({ length: HOOKS }, (_, k) => {
      const h = k + 1, dot = svg('g', { transform: `translate(${at(s, 36 + k * 44)})` });
      rotor.append(dot);
      const b = button('', () => {
        const i = game.put.findIndex((q) => q && q[0] === s && q[1] === h);
        if (held !== null) { game.place(held, s, h); held = null; tell(''); } else if (i >= 0) game.clear(i); else tell('先選一個配重塊。', 'no');
        paint();
      });
      b.setAttribute('aria-label', `${name}葉片，${h} 公尺的掛勾`);
      hooks.push({ s, h, dot, b });
      return b;
    })));
    const test = button('試轉', () => {
      if (game.solved()) { win('六片葉片一片接一片滑過，不再發抖。塔身安靜下來，只剩木格切過風的聲音。'); return; }
      const now = game.pull(), off = [];
      for (let s = 0; s < N / 2; s++) { const d = now[s] - now[s + N / 2]; if (d) off.push(`${SAIL_NAMES[d > 0 ? s : s + N / 2]}重了 ${Math.abs(d)}`); }
      tell(`還會抖：${off.join('，')}。`, 'no');
    }, 'go');
    const hint = button('提示', () => {
      const h = game.hint();
      tell(h ? (h[1] ? `${weights[h[0]]} 公斤可以掛在${SAIL_NAMES[h[1][0]]}葉片的 ${h[1][1]} 公尺處。` : `${weights[h[0]]} 公斤這塊用不到，拿下來。`) : '已經平衡了，按「試轉」看看。');
    });
    paint();
    return {
      game, first: picks[0], actions: [test, hint], parts: [picture, el('div', { className: 'row' }, el('span', { textContent: '配重塊' }), ...picks), el('div', { className: 'hooks' }, ...rows)],
      draw() { // hangs towards its heavy side
        const now = game.pull(), r = now[1] + now[2], l = now[4] + now[5];
        lean += (Math.max(-12, Math.min(12, (r - l) * 1.5)) - lean) * 0.08;
        rotor.setAttribute('transform', `rotate(${lean.toFixed(2)})`);
      }
    };
  }

  const panel = { show, box, game: null, get open() { return box.open; } };
  return panel;
}

/** cursor(): the diamond that marks a place. quests: the quest system, whose flags keep what is repaired. */
export function createRepairs({ scene, mats, cursor, quests, height, onRepaired }) {
  const panel = createPanel(), chests = new THREE.Group(), done = (job) => !!quests.flags[flagOf(job)];
  const spots = JOBS.map((job) => {
    const [mx, mz] = MILLS[job.mill], c = Math.cos(MILL_FACING), s = Math.sin(MILL_FACING), front = (side, out) => { const x = mx + side * c + out * s, z = mz - side * s + out * c; return [x, height(x, z), z]; }, [x, y, z] = front(0, 5.2), mark = cursor(0xfbbf24);
    // The tool chest with a wheel leaning on it shows where to work
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.6), mats.matWood), wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 12), mats.matColdsteel);
    { const [a, h, b] = front(-0.5, 4.85); chest.position.set(a, h + 0.3, b); chest.rotation.y = MILL_FACING; }
    { const [a, h, b] = front(0.55, 4.85); wheel.position.set(a, h + 0.44, b); wheel.rotation.set(Math.PI / 2 - 0.25, MILL_FACING, 0, 'YXZ'); }
    chest.castShadow = wheel.castShadow = true;
    chests.add(chest, wheel);
    mark.position.set(x, y + 1.7, z);
    mark.scale.setScalar(1.6);
    scene.add(mark);
    return { job, mark, y, item: { id: `mill_${job.id}`, pos: new THREE.Vector3(x, y, z), radius: 3.4 } };
  });
  scene.add(bakeStatic(chests));

  return {
    panel, jobs: JOBS, done,
    get open() { return panel.open; },
    start(level, options) { panel.show(level, options); },
    interactables() { for (const { job, item } of spots) item.label = done(job) ? `查看${job.name}` : `修理${job.name}的${job.what}`; return spots.map((s) => s.item); },
    getDialogue(id) {
      const job = JOBS.find((j) => `mill_${j.id}` === id);
      if (!job) return null;
      const fixed = done(job), start = () => panel.show(job.level, { done: () => { if (!done(job)) { quests.setFlag(flagOf(job)); onRepaired?.(job, JOBS.filter(done).length); } } });
      return {
        speaker: `${job.name} // ${fixed ? '運轉正常' : '等待修理'}`,
        text: fixed ? '風車轉得又順又穩。工具箱還擱在牆邊，想拆開來再裝一次也行。' : job.text,
        choices: [{ label: fixed ? '再裝一次（不影響運轉）' : `動手修理${job.what}`, accent: 'gold', action: start }, { label: '先不修', action: () => {} }]
      };
    },
    /** How fast mill i turns: 1 = as it should. */
    pace(i, t) {
      const job = JOBS.find((j) => j.mill === i);
      return !job || done(job) ? 1 : job.limp ? 0.3 + 0.28 * Math.sin(t * 2.4) : 0;
    },
    update(t) { spots.forEach(({ job, mark, y }, i) => { mark.visible = !done(job); mark.rotation.y = t * 2; mark.position.y = y + 1.7 + Math.sin(t * 2.4 + i) * 0.08; }); }
  };
}
