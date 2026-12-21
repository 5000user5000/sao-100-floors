// 示範：?statushud=1 時改用共用狀態顯示層（docs/shared/status-hud，S36）顯示地名、目標、血條與怪物名牌。
// 不帶參數時畫面完全不變。只讀本層現有狀態，不改戰鬥與任務。
import * as T from 'three';
import { createStatusHud } from '../../shared/status-hud/status-hud.js';
import { PLAYER, FOE_STATS } from './combat.js';

export function attachStatusHud({ fight, story, hud, state }) {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '../../shared/status-hud/status-hud.css' }));
  document.documentElement.dataset.statushud = 'on';
  const css = document.createElement('style');
  css.textContent = '[data-statushud=on] :is(header.panel,#pbar,#tracker,#foebar){display:none!important}';
  document.head.append(css);
  const status = createStatusHud({ name: '85F', colors: { accent: '#9fe3ff', title: '#d8f4ff', exp: '#9fe3ff' }, foldKey: '' });
  const v = new T.Vector3(), out = {};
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
    status.render({
      place: hud.lastZone ?? '尼德拉特', objective: step?.goal, message: step?.where,
      hp: { now: Math.max(0, Math.round(pc.hp)), max: PLAYER.hp },
      growth: { level: 85, exp: Math.round(pc.sp), need: PLAYER.sp },
      combat: { foes },
    });
  };
}
