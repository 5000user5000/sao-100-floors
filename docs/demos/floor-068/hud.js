// What is drawn over the picture: the shared status layer in this floor's colours, and the few things only this floor has.
// MIT · AI-assisted · @5000user5000
import { createStatusHud } from '../../shared/status-hud/status-hud.js';
import { symbol } from '../../shared/aincrad-ui/menu.js';
import { t, en } from './words.js';
import { areas, legend, goods } from './lore.js';

const $ = id => document.getElementById(id);
const colors = { box: '#0c0b0ed9', panel: '#0f0d10c4', line: '#a98f6370', text: '#e9dfcd', bright: '#fff6e4', ink: '#2a211a', accent: '#d9bd8b', title: '#fff2d8',
  hp: '#b4453b', hpLow: '#e8583c', exp: '#8c9f6c', foe: '#c2483d', foeWeak: '#f0c77a' };

export function hud({ send }) {
  const timers = {};
  let place = '', bossGhost = 1, bossFirst = 0, bossUp = null, serial = 0, told = '', warning = '', sharedWarning = '', title = null, ghost = 0, numbers = [];
  const text = (id, value) => { const node = $(id); if (node.textContent !== value) node.textContent = value; };
  function flash(node, seconds) { node.classList.add('visible'); clearTimeout(timers[node.id]); timers[node.id] = setTimeout(() => node.classList.remove('visible'), seconds * 1000); }
  document.documentElement.lang = en ? 'en' : 'zh-Hant';
  document.title = t('第 68 層・鐸瓦倫 | 灰燼聖都', 'Floor 68 · Dolvarren | The Ashen Sanctuary');
  for (const [id, icon, label] of [['bag', 'storage', t('行囊', 'Pack')], ['map', 'map', t('地圖', 'Map')], ['menu', 'settings', t('選單', 'Menu')]]) { $(id).innerHTML = symbol(icon); $(id).ariaLabel = $(id).title = label; }
  const status = createStatusHud({ name: '68F', colors, send, foldAfter: 6, labels: { ...(en ? { fold: 'H Help', effects: 'Effects', seconds: 's' } : {}), currency: t('塊銘牌', 'plates') } });
  const touch = () => document.documentElement.dataset.hud === 'shared';
  const controls = [
    t('WASD 移動　Shift 奔跑　Space 閃避', 'WASD Move · Shift Run · Space Dodge'),
    t('左鍵/J 揮劍　按住左鍵/K 重擊　右鍵/L 格開', 'LMB/J Cut · Hold LMB/K Heavy · RMB/L Parry'),
    t('Tab 鎖定　C 吃餅　E 互動　Esc 選單', 'Tab Lock on · C Eat · E Use · Esc Menu'),
  ];
  const hints = s => [
    ...controls,
    ...(s.f068_handbell || s.f068_lamp ? [[s.f068_handbell && t('B 搖鈴', 'B Bell'), s.f068_lamp && t('G 提燈', 'G Lamp'), t('R 用道具', 'R Item')].filter(Boolean).join(en ? ' · ' : '　')] : []),
  ];

  return {
    $, text, status,
    notice(message, seconds = 4) { told = message ?? ''; clearTimeout(timers.notice); if (told) timers.notice = setTimeout(() => { told = ''; }, seconds * 1000); },
    get told() { return told; },
    warn(message) { warning = message ?? ''; },
    warnShared(message) { sharedWarning = message ?? ''; },
    say(line, seconds = 4) { if (!line) { $('subtitle').classList.remove('visible'); return; } text('subtitle', line); flash($('subtitle'), seconds); },
    banner(kind, heading, sub = '', seconds = 4) {
      const node = $('banner'); node.className = kind; node.firstElementChild.textContent = heading; node.lastElementChild.textContent = sub; void node.offsetWidth; flash(node, seconds);
    },
    // Named once, when you first set foot there, and again only after somewhere else.
    enter(area, state) {
      if (area === place) return; const first = !place; place = area; if (first && !area) return;
      text('zone', areas[area] ?? ''); text('floor', legend(area, state)); flash($('place'), 3.2);
    },
    scene(on) { document.body.classList.toggle('scene', on); },
    async veil(on, quick = true) {
      const node = $('veil'); node.classList.toggle('quick', quick); node.classList.toggle('gone', !on);
      await new Promise(r => setTimeout(r, quick ? 560 : 1400)); if (!on) node.classList.add('blank');
    },
    loading(message) { text('loading', message); },
    // Struck numbers rise from the wound. A sword skill calls its own name.
    struck({ x, y, z }, value, heavy) { if (value > 0) numbers.push({ id: ++serial, value: Math.round(value), heavy, at: { x, y, z }, age: 0 }); },
    skill(name) { title = { name, age: 0 }; },
    render(dt, { player, hideWounds, area, quest, state, foes, hero, project, effects = [], item = null }) {
      for (const n of numbers) n.age += dt / 0.9; numbers = numbers.filter(n => n.age < 1);
      if (title && (title.age += dt / 1.15) >= 1) title = null;
      const put = (at, up) => { const p = project(at, up); return p && { x: p.x, y: p.y }; }, over = title && put(hero, 1.9), bell = (rung, name) => (rung ? '◆ ' : '◇ ') + name, slot = key => touch() ? '' : key;
      status.tick(dt);
      status.render({
        place: areas[area], ready: true, hints: hints(state), message: told, warning: [warning, sharedWarning].filter(Boolean).join('\n'), effects, wallet: state.plates || '',
        objective: quest === null ? '' : (state.f068_mourner_defeated ? '' : bell(state.f068_bell_birth, t('初誕之鐘', 'Birth')) + '　' + bell(state.f068_bell_rest, t('長眠之鐘', 'Rest')) + '\n') + quest,
        hp: { now: Math.ceil(player.hp), max: player.max },
        quick: [{ id: 'loaf', name: t('熱餅', 'Loaf'), count: player.loaves, slot: slot('C') }, ...(item ? [{ id: 'item', name: goods[item].name, count: state.bag[item], slot: slot('R') }] : [])],
        combat: {
          title: over && { name: title.name, x: over.x + 0.05, y: over.y, age: title.age },
          numbers: numbers.flatMap(n => { const p = put(n.at, 0.2 + n.age * 0.7); return p ? [{ ...n, ...p }] : []; }),
          foes: foes.flatMap(f => { const p = put(f.pos, (f.tall ?? 2) + 0.12); return p ? [{ id: f.id, name: f.name, level: f.level, share: f.hp / f.max, weak: f.broken > 0, named: f.named, ...p }] : []; }),
        },
      });
      const share = Math.max(0, player.stamina / player.deep); ghost = Math.max(share, ghost - dt * 0.55);
      $('breath').style.setProperty('--long', player.deep / 100);
      $('stamina').style.transform = 'scaleX(' + share + ')'; $('spent').style.transform = 'scaleX(' + ghost + ')';
      $('wound').style.opacity = hideWounds ? 0 : Math.min(0.2, player.flash * 0.5); $('wound').classList.toggle('critical', !hideWounds && player.hp > 0 && player.hp <= player.max * 0.28);
    },
    // A row of short bars, which the shared layer has no shape for.
    boss(foe, dt) {
      $('foe').hidden = !foe; if (!foe) { bossUp = null; return; }
      const share = foe.hp / foe.max;
      if (bossUp !== foe) {
        bossUp = foe; bossGhost = share; bossFirst = performance.now(); text('opponent', `Lv.${foe.level}　${foe.name}`);
        $('foe-bars').replaceChildren(...Array.from({ length: foe.bars ?? 1 }, () => { const m = document.createElement('div'); m.className = 'meter'; m.append(document.createElement('b'), document.createElement('i')); return m; }));
      }
      bossGhost = foe.hurt > 0 ? bossGhost : Math.max(share, bossGhost - dt * 0.28); const rise = Math.min(1, (performance.now() - bossFirst) / 1400);
      [...$('foe-bars').children].forEach((m, i) => { const part = v => Math.min(1, Math.max(0, v * (foe.bars ?? 1) - i)) * rise; m.lastChild.style.transform = 'scaleX(' + part(share) + ')'; m.firstChild.style.transform = 'scaleX(' + part(bossGhost) + ')'; });
    },
    prompt(label) { $('action').hidden = !label; if (label) text('action', 'E　' + label); },
    cue(message) { text('cue', message); },
    lock(point) { const node = $('lockon'); node.hidden = !point; if (point) { node.style.left = point.x * 100 + '%'; node.style.top = point.y * 100 + '%'; } },
    dispose() { status.dispose(); },
  };
}
