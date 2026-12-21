// 共用觸控介面（docs/shared/aincrad-hud）接到第 85 層，套法照 floor-024/hud-shared.js。共用檔只引用不修改。
// 本層的 hud.js（面板、地圖、任務、日夜）照常運作；這裡只取代手機的搖桿與動作鍵。?hud=own 整組切回本層的觸控鍵。
const folder = '../../shared/aincrad-hud/';

async function load() {
  const [{ createTouchHud }, { createActionBridge }] = await Promise.all(['hud.js', 'action-bridge.js'].map((f) => import(folder + f)));
  await new Promise((done, fail) => document.head.append(Object.assign(document.createElement('link'),
    { rel: 'stylesheet', href: folder + 'hud.css', onload: done, onerror: () => fail(Error('hud.css')) })));
  return { createTouchHud, createActionBridge };
}

// act：{ attack, skill(id), dodge, run(on), use, look(dx,dy), fighting(), select(slot) }
export async function createSharedHud(act, parts = load) {
  let shared;
  try { shared = await parts(); } catch (e) { console.warn('aincrad-hud', e); return null; }
  document.documentElement.dataset.hud = 'shared';
  const held = new Set();
  const dirs = { 'move.forward': [0, 1], 'move.back': [0, -1], 'move.left': [-1, 0], 'move.right': [1, 0] };
  const yes = (ok) => (ok === false ? 'rejected' : 'accepted');
  const bridge = shared.createActionBridge({
    dispatch(e) {
      const { id, phase } = e;
      if (dirs[id]) { if (phase === 'stop') held.delete(id); else held.add(id); return 'accepted'; }
      if (id === 'camera.look') { act.look(e.dx || 0, e.dy || 0); return 'accepted'; }
      if (id === 'combat.attack') return phase === 'stop' ? 'accepted' : yes(act.attack());
      if (id === 'combat.skill') return phase === 'stop' ? 'accepted' : yes(act.skill('arc'));
      if (id === 'combat.burst') return phase === 'stop' ? 'accepted' : yes(act.skill('leap'));
      if (id === 'world.interact') return yes(act.use());
      // 切換主角：點隊伍頭像（照第 24 層 hud-shared.js 的 setParty 接法）
      if (id === 'party.select') { if (phase !== 'stop' && act.select) act.select(e.slot ?? e.detail?.slot); return act.select ? 'accepted' : 'unsupported'; }
      if (id === 'ui.wheel') return 'accepted';
      // 左上選單鈕：展開／收起本層按鈕列（地圖、夜晚、音樂、日誌、百層塔圖）
      if (id === 'ui.back') { const d = document.documentElement.dataset; d.f85menu = d.f85menu === 'open' ? '' : 'open'; return 'accepted'; }
      // 點一下閃避，按住奔跑；接戰中不跑
      if (id === 'move.sprint') {
        if (phase === 'tap') return yes(act.dodge());
        if (phase === 'stop') { act.run(false); return 'accepted'; }
        if (act.fighting()) return 'unsupported';
        act.run(true); return 'accepted';
      }
      return 'unsupported';
    },
    reset() { held.clear(); act.run(false); }
  });
  // 點了選單裡的按鈕就收起選單
  document.querySelector('.btns')?.addEventListener('click', () => { document.documentElement.dataset.f85menu = ''; });
  let storage = null; try { storage = localStorage; } catch {}
  const touch = shared.createTouchHud({ bridge, storage });
  touch.setSkills([{ id: 'arc', label: ['水平迴旋', ''] }, { id: 'leap', label: ['音速衝擊', ''] }]);
  touch.showMinimap(false); // 本層 hud.js 已有右上小地圖
  let shown = '';
  return {
    touch,
    vec() { let x = 0, y = 0; for (const id of held) { x += dirs[id][0]; y += dirs[id][1]; } return [x, y]; },
    // 隊伍頭像與兩個劍技鍵的名稱跟著目前主角
    setHero(party, names) {
      touch.setParty(party.map(({ slot, id, name, active }) => ({ slot, id, label: [name, ''], active })));
      touch.setSkills([{ id: 'arc', label: [names.arc, ''] }, { id: 'leap', label: [names.leap, ''] }]);
    },
    hp(now, max) { const k = Math.round(now) + '/' + max; if (k !== shown) { shown = k; touch.setHp(now, max); } },
    prompt(label) { touch.clearInteract(); if (label) touch.registerInteract({ id: 'use', label: [label, ''], icon: 'hand' }); }
  };
}
