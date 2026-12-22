// Everything drawn over the picture · MIT · AI-assisted · @5000user5000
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

export function hud({ touch }) {
  const timers = {};
  let ghost = 1, foeGhost = [], foeKey = '', bossFirst = 0, place = '';
  const text = (id, value) => { const node = $(id); if (node.textContent !== value) node.textContent = value; };
  function flash(node, seconds) {
    node.classList.add('visible');
    clearTimeout(timers[node.id]);
    timers[node.id] = setTimeout(() => node.classList.remove('visible'), seconds * 1000);
  }
  document.documentElement.lang = en ? 'en' : 'zh-Hant';
  document.title = t('第 68 層・鐸瓦倫 | 灰燼聖都', 'Floor 68 · Dolvarren | The Ashen Sanctuary');
  text('birth', t('初誕之鐘', 'Birth'));
  text('rest', t('長眠之鐘', 'Rest'));
  text('audio', t('音效 開', 'Sound on'));
  text('bag', t('行囊', 'Pack'));
  text('map', t('地圖', 'Map'));
  $('menu').ariaLabel = t('操作與設定', 'Help and options');
  $('close').ariaLabel = t('關閉', 'Close');
  text('home', t('回到火旁', 'Return to the fire'));
  text('reset', t('重置進度', 'Reset progress'));
  text('controls', t('WASD 移動　Shift 奔跑　Space 閃避\n左鍵 揮劍　K 重擊　右鍵 格開\nR 吃餅　Q 鎖定　E 互動',
    'WASD Move · Shift Run · Space Dodge\nLMB Strike · K Heavy · RMB Parry\nR Eat · Q Lock on · E Use'));
  const names = { cut: t('揮劍', 'Cut'), heavy: t('重擊', 'Heavy'), evade: t('閃避', 'Dodge'), parry: t('格開', 'Parry'), eat: t('吃餅', 'Eat'), lock: t('鎖定', 'Lock') };
  for (const b of document.querySelectorAll('[data-act]')) b.textContent = names[b.dataset.act];
  setTimeout(() => { $('controls').style.opacity = 0; }, 26000);

  return {
    $, text,
    notice(message, seconds = 4) {
      if (!message) { $('notice').classList.remove('visible'); return; }
      text('notice', message);
      flash($('notice'), seconds);
    },
    say(line, seconds = 4) {
      if (!line) { $('subtitle').classList.remove('visible'); return; }
      text('subtitle', line);
      flash($('subtitle'), seconds);
    },
    banner(kind, title, sub = '', seconds = 4) {
      const node = $('banner');
      node.className = kind;
      node.firstElementChild.textContent = title;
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
    vitals(player, dt, { wounded, quest, bells, critical }) {
      const hp = player.hp / player.max;
      ghost = player.flash > 0.2 ? Math.max(ghost, hp) : Math.max(hp, ghost - dt * 0.5);
      $('hp').style.transform = 'scaleX(' + hp + ')';
      $('hp-ghost').style.transform = 'scaleX(' + ghost + ')';
      $('stamina').style.transform = 'scaleX(' + player.stamina / 100 + ')';
      $('loaves').lastElementChild.textContent = player.loaves;
      $('loaves').classList.toggle('empty', !player.loaves);
      $('wound').style.opacity = Math.min(1, wounded * 2.2);
      $('wound').classList.toggle('critical', critical);
      $('quest').style.opacity = quest === null ? 0 : '';
      if (quest !== null) text('objective', quest);
      $('birth').classList.toggle('rung', bells[0]);
      $('rest').classList.toggle('rung', bells[1]);
    },
    // Seven short bars for the Mourner, one for anything smaller.
    foe(foe, dt) {
      const node = $('foe');
      node.hidden = !foe;
      if (!foe) { foeKey = ''; return; }
      const bars = foe.bars ?? 1, share = foe.hp / foe.max, key = foe.name + (foe.id ?? '');
      if (key !== foeKey) {
        foeKey = key;
        text('opponent', foe.name);
        node.classList.toggle('small', !foe.boss);
        $('foe-bars').replaceChildren(...Array.from({ length: bars }, () => {
          const m = document.createElement('div');
          m.className = 'meter';
          m.append(document.createElement('b'), document.createElement('i'));
          return m;
        }));
        foeGhost = share;
        bossFirst = performance.now();
      }
      foeGhost = foe.hurt > 0 ? foeGhost : Math.max(share, foeGhost - dt * 0.28);
      const rise = foe.boss ? Math.min(1, (performance.now() - bossFirst) / 1400) : 1;
      [...$('foe-bars').children].forEach((m, i) => {
        const part = v => Math.min(1, Math.max(0, v * bars - i)) * rise;
        m.lastChild.style.transform = 'scaleX(' + part(share) + ')';
        m.firstChild.style.transform = 'scaleX(' + part(foeGhost) + ')';
      });
    },
    prompt(label) {
      $('action').hidden = !label;
      if (label) text('action', (touch ? '' : 'E　') + label);
    },
    cue(message) { text('cue', message); },
    lock(point) {
      const node = $('lockon');
      node.hidden = !point;
      if (point) { node.style.left = point.x + 'px'; node.style.top = point.y + 'px'; }
    },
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
