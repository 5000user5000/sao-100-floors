// 預設改用共用狀態顯示層（docs/shared/status-hud，S36）顯示地名、目標、血條與怪物名牌。
// ?statushud=0 切回本層原本的標題框與任務追蹤。只讀本層現有狀態，不改戰鬥與任務。
import * as T from '../floor-041/three.module.min.js';
import { createStatusHud } from '../../shared/status-hud/status-hud.js';
import { PLAYER, FOE_STATS } from './combat.js';

export function attachStatusHud({ fight, story, hud, state }) {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '../../shared/status-hud/status-hud.css' }));
  document.documentElement.dataset.statushud = 'on';
  const css = document.createElement('style');
  // The objective and the message sit just above whichever of the key help (desktop) or the joystick (touch) is shown.
  css.textContent = '[data-statushud=on] :is(header.panel,#pbar,#tracker,#foebar){display:none!important}'
    + '[data-statushud=on]:not([data-hud=shared]) .sh-message{bottom:calc(var(--f85-floor,18px) + var(--sb))}'
    + '[data-statushud=on]:not([data-hud=shared]) .sh-objective{bottom:auto;top:auto}';
  document.head.append(css);
  const status = createStatusHud({ name: '85F', colors: { accent: '#9fe3ff', title: '#d8f4ff', exp: '#9fe3ff' }, foldKey: '' });
  const v = new T.Vector3(), out = {};
  const { objective, message } = status.nodes, root = message.parentElement;
  // Keeps the bottom-left boxes clear of #help and #joy, and the objective just above the message.
  function lift() {
    // With the shared touch HUD, status-hud.css already places these under its top-left buttons.
    if (document.documentElement.dataset.hud === 'shared') { objective.style.bottom = ''; return; }
    let floor = 18;
    for (const id of ['help', 'joy']) {
      const n = document.getElementById(id);
      if (!n || getComputedStyle(n).display === 'none') continue;
      const r = n.getBoundingClientRect();
      if (r.height && r.left < innerWidth / 2) floor = Math.max(floor, innerHeight - r.top + 8);
    }
    root.style.setProperty('--f85-floor', Math.round(floor) + 'px');
    const m = message.getBoundingClientRect();
    objective.style.bottom = Math.round(message.textContent ? innerHeight - m.top + 6 : floor) + 'px';
  }
  return function update(dt) {
    const pc = fight.pc, step = story.quest?.step;
    const foes = [];
    for (const f of fight.foes.list) {
      if (f.st === 'dead' || !f.g.visible || f.st === 'idle') continue;
      fight.screen(v.copy(f.g.position).setY(f.g.position.y + 2.6), out);
      if (!out.ok) continue;
      foes.push({ id: f.id ?? f.g.id, name: FOE_STATS[f.kind]?.name ?? f.kind, level: 85, share: f.hp / f.max, named: true, x: out.x / innerWidth, y: out.y / innerHeight });
    }
    status.tick(dt);
    lift();
    status.render({
      place: hud.lastZone ?? '尼德拉特', objective: step?.goal, message: step?.where,
      hp: { now: Math.max(0, Math.round(pc.hp)), max: PLAYER.hp },
      growth: { level: 85, exp: Math.round(pc.sp), need: PLAYER.sp },
      combat: { foes },
    });
  };
}
