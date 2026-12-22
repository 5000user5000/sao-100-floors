// What is drawn over the picture: the shared status layer in this floor's colours, and the few things only this floor has.
// MIT · AI-assisted · @5000user5000
import { createStatusHud } from '../../shared/status-hud/status-hud.js';
import { symbol } from '../../shared/aincrad-ui/menu.js';
import { t, en, areas, paths, sites, both, fires } from './routes.js';

const $ = id => document.getElementById(id);
const legend = {
  hearth: t('最後一座還有炊煙的地方', 'Where smoke still rises'),
  square: t('他們在等橋落下來', 'They are waiting for the bridge'),
  court: t('門框記得每個孩子的身高', 'The door frame remembers every child'),
  tower: t('初誕之鐘', 'The Birth bell'),
  well: t('灰落以前，這裡是地面', 'Before the ash, this was ground level'),
  yard: t('有東西在破袋底下刨', 'Something is digging under the sacks'),
  nave: t('你剛才走過它的屋頂', 'You walked across its roof'),
  archive: t('門從裡面閂著', 'Barred from within'),
  vault: t('長眠之鐘', 'The Rest bell'),
  hall: t('對岸', 'The far side'),
  sanctum: t('不得留一人未應', 'Leave no one unanswered'),
};

const colors = { box: '#0c0b0ed9', panel: '#0f0d10c4', line: '#a98f6370', text: '#e9dfcd', bright: '#fff6e4', ink: '#2a211a', accent: '#d9bd8b', title: '#fff2d8',
  hp: '#b4453b', hpLow: '#e8583c', exp: '#8c9f6c', foe: '#c2483d', foeWeak: '#f0c77a' };

export function hud({ send }) {
  const timers = {};
  let place = '', bossGhost = 1, bossFirst = 0, bossUp = false, serial = 0, told = '', warning = '', title = null;
  let numbers = [];
  const text = (id, value) => { const node = $(id); if (node.textContent !== value) node.textContent = value; };
  function flash(node, seconds) {
    node.classList.add('visible');
    clearTimeout(timers[node.id]);
    timers[node.id] = setTimeout(() => node.classList.remove('visible'), seconds * 1000);
  }
  document.documentElement.lang = en ? 'en' : 'zh-Hant';
  document.title = t('第 68 層・鐸瓦倫 | 灰燼聖都', 'Floor 68 · Dolvarren | The Ashen Sanctuary');
  for (const [id, icon, label] of [['bag', 'storage', t('行囊', 'Pack')], ['map', 'map', t('地圖', 'Map')], ['menu', 'settings', t('選單', 'Menu')]]) {
    $(id).innerHTML = symbol(icon);
    $(id).ariaLabel = $(id).title = label;
  }
  const status = createStatusHud({ name: '68F', colors, send, labels: en ? { fold: 'H Help', effects: 'Effects', seconds: 's' } : {} });
  const hints = en ? ['WASD Move · Shift Run · Space Dodge', 'LMB Cut, hold for Heavy · RMB Parry', 'Tab Lock on · F Eat · E Use · Esc Menu']
    : ['WASD 移動　Shift 奔跑　Space 閃避', '左鍵 揮劍，按住重擊　右鍵 格開', 'Tab 鎖定　F 吃餅　E 互動　Esc 選單'];

  return {
    $, text, status,
    notice(message, seconds = 4) {
      told = message ?? '';
      clearTimeout(timers.notice);
      if (told) timers.notice = setTimeout(() => { told = ''; }, seconds * 1000);
    },
    warn(message) { warning = message ?? ''; },
    say(line, seconds = 4) {
      if (!line) { $('subtitle').classList.remove('visible'); return; }
      text('subtitle', line);
      flash($('subtitle'), seconds);
    },
    banner(kind, heading, sub = '', seconds = 4) {
      const node = $('banner');
      node.className = kind;
      node.firstElementChild.textContent = heading;
      node.lastElementChild.textContent = sub;
      void node.offsetWidth;
      flash(node, seconds);
    },
    // Named once, when you first set foot there, and again only after somewhere else.
    enter(area, quiet = false) {
      if (area === place || area === 'bridge') return;
      if (area === 'sanctum' && quiet) { place = area; return; }
      place = area;
      text('zone', areas[area]);
      text('floor', area === 'square' && !quiet ? t('他們站起來了', 'They are on their feet') : legend[area] ?? '');
      flash($('place'), 3.2);
    },
    scene(on) { document.body.classList.toggle('scene', on); },
    async veil(on, quick = true) {
      const node = $('veil');
      node.classList.toggle('quick', quick);
      node.classList.toggle('gone', !on);
      await new Promise(r => setTimeout(r, quick ? 560 : 1400));
      if (!on) node.classList.add('blank');
    },
    loading(message) { text('loading', message); },
    // Struck numbers rise from the wound. A sword skill calls its own name.
    struck({ x, y, z }, value, heavy) { if (value > 0) numbers.push({ id: ++serial, value: Math.round(value), heavy, at: { x, y, z }, age: 0 }); },
    skill(name) { title = { name, age: 0 }; },
    render(dt, { player, area, quest, state, foes, hero, project }) {
      for (const n of numbers) n.age += dt / 0.9;
      numbers = numbers.filter(n => n.age < 1);
      if (title && (title.age += dt / 1.15) >= 1) title = null;
      const put = (at, up) => { const p = project(at, up); return p && { x: p.x, y: p.y }; };
      const over = title && put(hero, 1.9);
      const bell = (rung, name) => (rung ? '◆ ' : '◇ ') + name;
      status.tick(dt);
      status.render({
        place: areas[area], ready: true, hints, message: told, warning,
        objective: quest === null ? '' : bell(state.f068_birth_rung, t('初誕之鐘', 'Birth')) + '　' + bell(state.f068_rest_rung, t('長眠之鐘', 'Rest')) + '\n' + quest,
        hp: { now: Math.ceil(player.hp), max: player.max },
        quick: [{ id: 'loaf', name: t('熱餅', 'Loaf'), count: player.loaves, slot: document.documentElement.dataset.hud ? '' : 'F' }],
        combat: {
          title: over && { name: title.name, x: over.x + 0.05, y: over.y, age: title.age },
          numbers: numbers.flatMap(n => { const p = put(n.at, 0.2 + n.age * 0.7); return p ? [{ ...n, ...p }] : []; }),
          foes: foes.flatMap(f => { const p = put(f.pos, f.tall ?? 2); return p ? [{ id: f.id, name: f.name, level: f.level, share: f.hp / f.max, weak: f.broken > 0, named: f.named, ...p }] : []; }),
        },
      });
      $('stamina').style.transform = 'scaleX(' + player.stamina / 100 + ')';
      $('wound').style.opacity = Math.min(1, player.flash * 2.2);
      $('wound').classList.toggle('critical', player.hp > 0 && player.hp <= 28);
    },
    // Seven short bars, which the shared layer has no shape for.
    boss(foe, dt) {
      $('foe').hidden = !foe;
      if (!foe) { bossUp = false; return; }
      const share = foe.hp / foe.max;
      if (!bossUp) {
        bossUp = true;
        bossGhost = share;
        bossFirst = performance.now();
        text('opponent', `Lv.${foe.level}　${foe.name}`);
        $('foe-bars').replaceChildren(...Array.from({ length: foe.bars }, () => {
          const m = document.createElement('div');
          m.className = 'meter';
          m.append(document.createElement('b'), document.createElement('i'));
          return m;
        }));
      }
      bossGhost = foe.hurt > 0 ? bossGhost : Math.max(share, bossGhost - dt * 0.28);
      const rise = Math.min(1, (performance.now() - bossFirst) / 1400);
      [...$('foe-bars').children].forEach((m, i) => {
        const part = v => Math.min(1, Math.max(0, v * foe.bars - i)) * rise;
        m.lastChild.style.transform = 'scaleX(' + part(share) + ')';
        m.firstChild.style.transform = 'scaleX(' + part(bossGhost) + ')';
      });
    },
    prompt(label) {
      $('action').hidden = !label;
      if (label) text('action', 'E　' + label);
    },
    cue(message) { text('cue', message); },
    lock(point) {
      const node = $('lockon');
      node.hidden = !point;
      if (point) { node.style.left = point.x * 100 + '%'; node.style.top = point.y * 100 + '%'; }
    },
    dispose() { status.dispose(); },
  };
}

// Drawn like the scrap of paper it would be: ink on a rubbing, the road pricked in red.
export function drawMap(canvas, state, pos) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height, k = 6.3, ox = W / 2, oy = 575;
  const X = x => ox + x * k, Y = z => oy + z * k;
  g.clearRect(0, 0, W, H);
  const paper = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, H * 0.62);
  paper.addColorStop(0, '#c9b892');
  paper.addColorStop(1, '#8d7a59');
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.09;
  for (let i = 0; i < 420; i++) {
    g.fillStyle = i % 2 ? '#3a2c1c' : '#f3e8ca';
    g.fillRect((i * 97.3) % W, (i * 57.7 + (i * i) % 41) % H, 2 + i % 34, 1);
  }
  g.globalAlpha = 1;
  const seen = p => p.area !== 'nave' && (p.area !== 'sanctum' || state.reached);
  for (const p of paths) {
    if (!seen(p)) continue;
    g.fillStyle = p.height > 0 ? '#e4d6b2' : p.height < 0 ? '#8d8267' : '#bba980';
    if (p.area === 'bridge' && !both(state)) { g.setLineDash([4, 4]); g.strokeStyle = '#7d2b22'; g.strokeRect(X(p.left), Y(p.north), (p.right - p.left) * k, (p.south - p.north) * k); g.setLineDash([]); continue; }
    g.fillRect(X(p.left), Y(p.north), (p.right - p.left) * k, (p.south - p.north) * k);
    g.strokeStyle = '#3c2f21';
    g.lineWidth = 1.4;
    g.strokeRect(X(p.left), Y(p.north), (p.right - p.left) * k, (p.south - p.north) * k);
    if (p.rise) {
      g.globalAlpha = 0.5;
      g.beginPath();
      if (p.across) for (let x = p.left; x < p.right; x += 0.8) { g.moveTo(X(x), Y(p.north)); g.lineTo(X(x), Y(p.south)); }
      else for (let z = p.north; z < p.south; z += 0.8) { g.moveTo(X(p.left), Y(z)); g.lineTo(X(p.right), Y(z)); }
      g.stroke();
      g.globalAlpha = 1;
    }
  }
  g.setLineDash([5, 4]);
  g.strokeStyle = '#34566e';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(X(-24), Y(9)); g.lineTo(X(0), Y(9)); g.lineTo(X(0), Y(3.5));
  g.stroke();
  g.setLineDash([]);
  g.textAlign = 'center';
  g.font = '17px "Noto Serif TC", "Songti TC", PMingLiU, serif';
  for (const [id, x, z] of [['square', 0, 3], ['hearth', 0, 20.6], ['tower', 17, -12.6], ['archive', -17, -14.6], ['vault', -23.5, -38.4], ['court', 23.6, 9.6], ['well', -23.6, -2], ['nave', -8, 14], ['hall', 0, -29], ['yard', -24, 17], ['sanctum', 0, -64]]) {
    if (id === 'sanctum' && !state.reached) continue;
    g.lineWidth = 4;
    g.strokeStyle = '#cdbd9599';
    g.strokeText(areas[id], X(x), Y(z), 190);
    g.fillStyle = '#2b2018';
    g.fillText(areas[id], X(x), Y(z), 190);
  }
  g.font = '15px serif';
  for (const [id, done] of [['birth', state.f068_birth_rung], ['rest', state.f068_rest_rung]]) {
    g.fillStyle = done ? '#7d2b22' : '#2b2018';
    g.fillText(done ? '◆' : '◇', X(sites[id][0]), Y(sites[id][2] - 1.6));
  }
  for (const [id, on] of [['climb', state.f068_ladder_down], ['descend', state.f068_lift_ready]]) if (on) {
    g.fillStyle = '#7d2b22';
    g.fillRect(X(sites[id][0]) - 3, Y(-10), 6, 3 * k);
  }
  for (const { at, flag } of Object.values(fires)) if (!flag || state[flag]) {
    g.fillStyle = '#a8431f';
    g.beginPath();
    g.moveTo(X(at[0]), Y(at[2]) - 9); g.lineTo(X(at[0]) + 5, Y(at[2]) + 5); g.lineTo(X(at[0]) - 5, Y(at[2]) + 5);
    g.fill();
  }
  g.fillStyle = '#8f1f14';
  g.beginPath();
  g.arc(X(pos.x), Y(pos.z), 5.5, 0, 7);
  g.fill();
  g.lineWidth = 1.5;
  g.strokeStyle = '#f2e6c8';
  g.stroke();
}
