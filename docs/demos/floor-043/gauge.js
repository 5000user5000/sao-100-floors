// 戰鬥介面。血條、等級、狀態和快捷欄由共用狀態顯示層（S36）填值，本層提供節點和外觀。
// 怪物的弧形多段血條、架勢盤、結算和倒下的視窗共用模組沒有，在這裡畫。
import { createStatusHud } from '../../shared/status-hud/status-hud.js';
import { T } from './kit.js';
import { views } from './views.js';
import { ailments, expToNext, loot, skillOf, skills } from './duel-plan.js';

const { min, max, round, abs, hypot, PI, exp } = Math;
const clamp = (v) => min(1, max(0, v));
// 綠、黃、紅三段，分界在五成和兩成。
export const toneOf = (share) => (share > 0.5 ? 'fine' : share > 0.2 ? 'hurt' : 'dire');
// n 條血條各剩多少。最上面一條先扣，全部扣完才倒下。
export const barsOf = (share, n) => Array.from({ length: n }, (_, i) => clamp(share * n - (n - 1 - i)));

const glyphs = {
  slant: '<path d="M6 18 18 6"/><path d="m13 5 6 0 0 6" opacity=".55"/>',
  rage_spike: '<path d="M12 20V5"/><path d="m7 10 5-6 5 6"/>',
  horizontal: '<path d="M3 13q9-6 18 0"/><path d="M6 17q6-3 12 0" opacity=".55"/>',
  vertical_arc: '<path d="M6 5l6 14 6-14"/>',
  horizontal_square: '<path d="M12 3 21 12 12 21 3 12Z"/><path d="M12 8 16 12 12 16 8 12Z" opacity=".55"/>',
  potion: '<path d="M10 3h4v4l3 5a5 5 0 0 1-4.4 8h-1.2A5 5 0 0 1 7 12l3-5Z"/><path d="M8 14h8"/>',
  crystal: '<path d="M12 2 17 8 12 22 7 8Z"/><path d="M7 8h10M12 2v20" opacity=".55"/>',
};
const icon = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${glyphs[id]}</svg>`;
const el = (tag, id, html = '') => Object.assign(document.createElement(tag), { id, innerHTML: html });
const again = (node, cls) => {
  node.classList.remove(cls);
  void node.offsetWidth;
  node.classList.add(cls);
};
// 弧形血條的路徑。第二條往下錯開。
const arc = (i) => `M4 ${22 + i * 9}Q64 ${4 + i * 9} 124 ${22 + i * 9}`;

// host：en、name()、press(id)、revive()、marks()。
export function createGauge(host) {
  const say = (pair) => pair[+host.en];
  const vital = el(
      'section',
      'vital',
      `<div class="plate"><b class="who"></b><div class="beam"><i class="late"></i><i class="now"></i><i class="rise"></i></div></div>
       <div class="sum"><div class="hp"><span>HP</span><b></b><i hidden></i><small></small></div><div class="lv"><b></b><i></i><small></small></div></div>
       <div class="spirit"><i></i></div><div class="ills" role="status"></div>`,
    ),
    crowd = el('div', 'foes'),
    marks = el('div', 'marks'),
    rose = el(
      'div',
      'rose',
      `<p><b></b><small></small><kbd>E</kbd></p><span class="burst" data-id="horizontal_square">${icon('horizontal_square')}<kbd>Q</kbd></span><div class="dial"><svg class="ring" viewBox="0 0 148 148" aria-hidden="true"><circle cx="74" cy="74" r="71"/></svg>${skills.slice(0, 4).map((s) => `<span data-id="${s.id}">${icon(s.id)}</span>`).join('')}</div>`,
    ),
    belt = el('div', 'belt', '<b hidden></b>'),
    ward = el('button', 'ward', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v6c0 5-4 8-8 9-4-1-8-4-8-9V6Z"/></svg>'),
    cry = el('div', 'cry', '<b></b><small></small>'),
    word = el('div', 'word'),
    zone = el('div', 'zone', '<b></b><span></span><small></small>'),
    edge = el('div', 'pain', '<i></i>'),
    spoils = el('section', 'spoils', '<h3></h3><div><dl></dl><p hidden></p></div>'),
    rank = el('div', 'rank', '<b>LEVEL UP</b><span></span>'),
    fall = el('dialog', 'fall', '<div><h2>YOU ARE DEAD</h2><p></p><button type="button"></button></div>'),
    keys = el('div', 'keys');
  vital.setAttribute('aria-label', 'HP');
  for (const n of [crowd, marks, rose, cry, word, edge, keys]) n.setAttribute('aria-hidden', 'true');
  zone.setAttribute('role', 'status');
  spoils.setAttribute('role', 'status');
  spoils.hidden = rank.hidden = true;
  ward.type = 'button';
  const root = el('div', 'duel');
  root.append(edge, marks, crowd, cry, word, vital, rose, belt, ward, keys, zone, rank, spoils);
  document.body.append(root, fall);
  const q = (n, s) => n.querySelector(s);

  // 共用狀態層只填值，用不到的部分給一個不顯示的節點。
  const spare = () => el('div', '', '<b></b><i></i><small></small>');
  const status = createStatusHud({
    nodes: {
      hp: q(vital, '.hp'), level: q(vital, '.lv'), effects: q(vital, '.ills'), quick: belt,
      place: spare(), objective: spare(), message: spare(), hints: spare(), foes: spare(), hits: spare(), combo: spare(), skillName: spare(),
    },
    labels: { level: 'LV ' },
    foldKey: '',
    icon: (id) => Object.assign(document.createElement('em'), { innerHTML: icon(id) }),
    send: (e) => host.press(e.item),
  });

  // ---- 視窗和浮字 ----
  const timers = {};
  function later(key, ms, fn) {
    clearTimeout(timers[key]);
    timers[key] = setTimeout(fn, ms);
  }
  const words = { parry: ['彈反', 'PARRY'], broken: ['破招', 'BREAK'], crushed: ['格擋崩潰', 'GUARD BREAK'], evade: ['閃開', 'EVADE'], doom: ['處決', 'EXECUTED'], heal: ['Heal!', 'Heal!'] };
  function speak(key) {
    word.textContent = say(words[key]);
    word.dataset.kind = key;
    again(word, 'on');
  }
  let hoard = null;
  function count(node, to) {
    const t0 = performance.now();
    (function tick(t) {
      const k = clamp((t - t0) / 700);
      node.textContent = round(to * (1 - (1 - k) ** 3)).toLocaleString('en-US');
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }
  function tally() {
    const g = hoard;
    hoard = null;
    q(spoils, 'h3').textContent = say(['戰鬥結果', 'RESULT']);
    const dl = q(spoils, 'dl'),
      rows = [['EXP', g.exp], ['COL', g.col], ...[...g.items].map(([id, n]) => [say([loot[id].name_zh, loot[id].name_en]), n, 'item'])];
    dl.replaceChildren(
      ...rows.map(([name, n, kind], i) => {
        const row = document.createElement('div'),
          dt = document.createElement('dt'),
          dd = document.createElement('dd');
        row.style.setProperty('--i', i);
        dt.textContent = name;
        if (kind) dd.textContent = '×' + n;
        else count(dd, n);
        if (kind) row.className = kind;
        row.append(dt, dd);
        return row;
      }),
    );
    const note = q(spoils, 'p');
    note.hidden = !g.last;
    note.textContent = say(['最後一擊　經驗 +15%', 'LAST ATTACK　EXP +15%']);
    spoils.hidden = false;
    spoils.classList.remove('shut');
    again(spoils, 'open');
    later('spoils', g.last ? 6200 : 4400, () => {
      spoils.classList.add('shut');
      later('spoils', 320, () => (spoils.hidden = true));
    });
  }

  // ---- 每幀 ----
  const tags = new Map(),
    v = new T.Vector3();
  let mine = { late: 1, wait: 0, share: 1 },
    pose = '',
    toldPose = '';
  const settle = (m, share, dt) => {
    // 先停一下，扣掉的那一段才慢慢收掉。
    if (share < m.share - 1e-4) m.wait = 0.42;
    m.share = share;
    m.wait -= dt;
    if (m.late < share) m.late = share;
    else if (m.wait <= 0) m.late += (share - m.late) * (1 - exp(-7 * dt));
    return m;
  };
  function seat(node, spot, camera, lift = 0) {
    v.copy(spot).project(camera);
    if (v.z > 1 || abs(v.x) > 1.15 || abs(v.y) > 1.2) return false;
    node.style.translate = `${((v.x + 1) / 2) * innerWidth}px ${((1 - v.y) / 2) * innerHeight - lift}px`;
    return true;
  }
  function plate(f) {
    const n = f.plan.bars,
      box = document.createElement('div');
    box.className = 'foe' + (f.plan.named ? ' named' : '');
    box.innerHTML = `<p><span></span><small></small></p><svg viewBox="0 0 128 ${27 + 9 * n}">${Array.from({ length: n }, (_, i) => `<g><path class="bed" d="${arc(i)}"/><path class="late" pathLength="100" d="${arc(i)}"/><path class="now" pathLength="100" d="${arc(i)}"/></g>`).join('')}</svg>`;
    crowd.append(box);
    return { box, groups: [...box.querySelectorAll('g')], late: 1, wait: 0, share: 1 };
  }
  function enemies(dt, { duel, foes, camera, at }) {
    for (const f of duel.foes) {
      const away = hypot(f.x - at.x, f.z - at.z),
        locked = duel.hero.lock === f.id,
        live = !['idle', 'pop'].includes(f.state) || locked,
        spot = live && away < 34 && foes.top(f.id, v.clone());
      let t = tags.get(f.id);
      if (!t && !spot) continue;
      if (!t) tags.set(f.id, (t = plate(f)));
      const share = f.hp / f.max;
      settle(t, share, dt);
      const on = !!spot && f.state !== 'dead' && seat(t.box, spot, camera, 20);
      t.box.classList.toggle('on', on);
      if (f.state === 'idle' && !locked) t.late = share;
      if (!on) continue;
      t.box.style.scale = min(1.15, max(0.62, 7.5 / away)).toFixed(3);
      t.box.classList.toggle('lock', locked);
      q(t.box, 'span').textContent = say(f.plan.name);
      q(t.box, 'small').textContent = 'Lv.' + f.level;
      const n = f.plan.bars,
        [now, late] = [barsOf(share, n), barsOf(t.late, n)];
      t.groups.forEach((g, i) => {
        g.children[2].style.strokeDasharray = now[i] * 100 + ' 200';
        g.children[1].style.strokeDasharray = late[i] * 100 + ' 200';
        // 還有下一條時這一條都算健康，最後一條才變色。
        g.dataset.tone = i < n - 1 ? 'fine' : toneOf(now[i]);
      });
    }
  }
  const pins = new Map();
  function signs(camera) {
    const list = host.marks();
    for (const [id, n] of pins) if (!list.some((m) => m.id === id)) n.remove(), pins.delete(id);
    for (const m of list) {
      let n = pins.get(m.id);
      if (!n) {
        n = document.createElement('i');
        n.textContent = m.done ? '?' : '!';
        marks.append(n);
        pins.set(m.id, n);
      }
      n.classList.toggle('on', seat(n, v.set(m.x, m.y, m.z).clone(), camera));
      n.style.scale = min(1, max(0.5, 7 / m.away)).toFixed(3);
    }
  }
  function frame(dt, view) {
    const { duel, camera } = view,
      { hero } = duel,
      share = hero.hp / hero.max;
    settle(mine, share, dt);
    const beam = q(vital, '.beam');
    beam.style.setProperty('--now', share);
    beam.style.setProperty('--late', mine.late);
    beam.style.setProperty('--rise', hero.heal ? clamp(share + (hero.heal.left * hero.heal.rate) / hero.max) : 0);
    vital.dataset.tone = toneOf(share);
    q(vital, '.who').textContent = host.name();
    q(vital, '.hp small').textContent = '/ ' + hero.max;
    const sp = duel.stamina;
    q(vital, '.spirit i').style.scale = clamp(sp.now / sp.max) + ' 1';
    vital.classList.toggle('spent', !!sp.spent);
    status.render({
      hp: { now: round(hero.hp), max: hero.max },
      growth: { level: hero.level, exp: host.exp(), need: expToNext(hero.level) },
      effects: duel.ill.view().map((e) => ({ ...e, glyph: ailments[e.id]?.glyph ?? '·' })),
      quick: [
        { id: 'potion', slot: host.pad ? '' : 'Z', name: host.pad ? '' : say(['回復藥水', 'Potion']), count: hero.kit.potion, left: hero.heal ? Math.ceil(hero.heal.left) : 0 },
        { id: 'crystal', slot: host.pad ? '' : 'X', name: host.pad ? '' : say(['治癒結晶', 'Heal Crystal']), count: hero.kit.crystal, left: 0 },
      ],
    });
    // 觸控時只剩圖示和數量，名稱留給朗讀軟體。
    if (host.pad) belt.querySelectorAll('button').forEach((b, i) => (b.ariaLabel = say([['回復藥水', 'Potion'], ['治癒結晶', 'Heal Crystal']][i]) + ' ' + hero.kit[i ? 'crystal' : 'potion']));
    root.classList.toggle('hot', hero.armed || duel.engaged);
    root.classList.toggle('low', share <= 0.2 && !hero.dead);
    enemies(dt, view);
    signs(camera);
    // 架勢盤：腳下按著哪個方向，現在按 E 就出哪一招。
    if (view.pose !== pose || host.en !== rose.en) {
      pose = view.pose;
      rose.en = host.en;
      const s = skillOf(pose);
      for (const n of rose.querySelectorAll('[data-id]')) n.classList.toggle('on', n.dataset.id === pose);
      q(rose, 'p b').textContent = say(s.name);
      q(rose, 'p small').textContent = host.en ? '' : s.name[1];
      rose.dataset.look = s.look;
    }
    if (host.pad && pose !== toldPose) {
      toldPose = pose;
      // 只寫一種語言，窄螢幕才放得下。
      const label = (id) => [say(skillOf(id).name), ''];
      host.pad.setSkills([{ id: pose, label: label(pose), icon: 'skill' }, { id: 'horizontal_square', label: label('horizontal_square'), icon: 'burst' }]);
    }
    // 打完停一下才結算，連打幾隻併成一張。
    if (hoard && view.rest > 0.9 && !hero.dead) tally();
  }
  q(fall, 'button').onclick = () => {
    fall.close();
    host.revive();
  };
  // 倒下以後不能用 Esc 關掉。
  fall.addEventListener('cancel', (e) => e.preventDefault());
  ward.onpointerdown = (e) => {
    ward.setPointerCapture(e.pointerId);
    host.press('guard');
  };
  ward.onpointerup = ward.onpointercancel = () => host.press('guard-off');
  return {
    root,
    frame,
    on(e) {
      if (e.type === 'kill') {
        hoard ??= { exp: 0, col: 0, items: new Map(), last: false };
        hoard.exp += e.exp;
        hoard.col += e.col;
        hoard.last ||= e.last;
        for (const { id, qty } of e.items) hoard.items.set(id, (hoard.items.get(id) ?? 0) + qty);
      }
      if (e.type === 'crystal' || e.type === 'potion') again(vital, 'heal');
    },
    // 劍技名稱：起手時亮出來。
    cry(s) {
      q(cry, 'b').textContent = say(s.name);
      q(cry, 'small').textContent = host.en ? '' : s.name[1];
      cry.dataset.look = s.look;
      again(cry, 'on');
    },
    word: speak,
    struck: (id) => tags.get(id) && again(tags.get(id).box, 'jolt'),
    stiff(sec) {
      q(rose, '.ring').getAnimations().forEach((a) => a.cancel());
      q(rose, 'circle').animate([{ strokeDashoffset: 0, opacity: 1 }, { strokeDashoffset: 446, opacity: 1 }], { duration: sec * 1000, easing: 'linear' });
    },
    nudge(kind) {
      again(vital, kind === 'tired' ? 'gasp' : 'tug');
    },
    // way 是傷害來自畫面的哪一邊。
    pain(way, heavy) {
      edge.style.setProperty('--way', -way + PI + 'rad');
      edge.dataset.heavy = +heavy;
      again(edge, 'on');
      again(vital, 'jolt');
    },
    zone(kind, id, first) {
      if (first && kind === 'field' && !id) return;
      const place = views.find((o) => o.id === id)?.name;
      q(zone, 'b').textContent = kind === 'safe' ? say(['五梭城', 'City of Five Shuttles']) : say(place ?? ['第 43 層', 'Floor 43']);
      q(zone, 'span').textContent = kind === 'safe' ? say(['安全區', 'SAFE HAVEN']) : say(['圈外', 'OUTER FIELD']);
      q(zone, 'small').textContent = kind === 'safe' ? 'ANTI-CRIMINAL CODE' : 'WARNING';
      zone.dataset.kind = kind;
      again(zone, 'on');
    },
    // 城裡出不了招，彈出一面紫色的系統訊息。
    shield() {
      word.textContent = say(['安全區內不能戰鬥', 'No combat in the safe zone']);
      word.dataset.kind = 'code';
      again(word, 'on');
    },
    rank(lv) {
      q(rank, 'span').textContent = 'LV ' + lv;
      rank.hidden = false;
      again(rank, 'on');
      later('rank', 2600, () => (rank.hidden = true));
    },
    fall() {
      hoard = null;
      q(fall, 'p').textContent = say(['在艾恩葛朗特，倒下就再也回不來。這裡是試玩，可以從花海入口重新開始。', 'In Aincrad there is no coming back. This is a trial, so you may start again at the edge of the meadow.']);
      q(fall, 'button').textContent = say(['從花海入口重新開始', 'Start again at the meadow']);
      fall.showModal();
    },
    begin() {
      root.classList.add('on');
      tags.forEach((t) => t.box.remove());
      tags.clear();
      mine = { late: 1, wait: 0, share: 1 };
      toldPose = '';
      keys.innerHTML = (host.pad
        ? []
        : [['WASD', ['走動', 'Move']], ['Shift', ['疾跑', 'Sprint']], ['Space', ['閃避', 'Dodge']], [say(['左鍵', 'Click']), ['攻擊', 'Attack']], [say(['右鍵', 'Right']), ['格擋', 'Guard']], ['E', ['劍技', 'Skill']], ['Tab', ['鎖定', 'Lock on']], ['F', ['互動', 'Talk']], ['V', ['地圖', 'Map']]]
      ).map(([k, t]) => `<span><kbd>${k}</kbd>${say(t)}</span>`).join('');
      again(keys, 'on');
    },
    leave() {
      root.classList.remove('on', 'hot', 'low');
      if (fall.open) fall.close();
      hoard = null;
      spoils.hidden = rank.hidden = true;
      for (const n of [cry, word, zone, edge, keys]) n.classList.remove('on');
    },
  };
}
