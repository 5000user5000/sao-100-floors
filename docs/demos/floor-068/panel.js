// This floor's pages inside the tower's shared system menu · MIT · AI-assisted · @5000user5000
import { createMenu, settingsPanel, syncSettings, paintVolume, quality, symbol } from '../../shared/aincrad-ui/menu.js';
import { t, en, areas, objective, pack } from './routes.js';
import { drawMap } from './hud.js';
import { quests, steps } from './quests.js';
import { moves } from './combat.js';

const key = 'dolvarren-068-prefs';
export const defaults = { quality: 'auto', skip: false, quiet: false, muted: false, effects: 80, ambient: 80 };
// A damaged record falls back to the defaults, one field at a time.
export function readPrefs(raw, start = defaults) {
  const prefs = { ...start };
  let saved;
  try { saved = JSON.parse(raw); } catch { /* Preference only. */ }
  for (const [name, value] of Object.entries(prefs)) {
    const found = saved?.[name];
    if (name === 'quality') { if (Object.hasOwn(quality, found ?? '')) prefs.quality = found; }
    else if (typeof value === 'boolean') { if (typeof found === 'boolean') prefs[name] = found; }
    else if (Number.isFinite(found)) prefs[name] = Math.min(100, Math.max(0, found));
  }
  return prefs;
}
export function loadPrefs() {
  const start = { ...defaults, quiet: matchMedia('(prefers-reduced-motion: reduce)').matches };
  try {
    const old = localStorage.getItem('dolvarren-068-calm'); // The one switch this floor had before the shared menu.
    if (old) start.quiet = old === '1';
    return readPrefs(localStorage.getItem(key), start);
  } catch { return start; }
}

const tabs = {
  profile: [t('角色', 'Status'), 'STATUS'], storage: [t('行囊', 'Pack'), 'ITEMS'], skills: [t('劍技', 'Skills'), 'SKILLS'],
  journal: [t('日誌', 'Journal'), 'JOURNAL'], map: [t('地圖', 'Map'), 'MAP'], settings: [t('設定', 'Settings'), 'SYSTEM'],
};
const manual = [t('操作手冊', 'Controls'), 'GUIDE'];
const words = { '畫質': 'Quality', '自動': 'Auto', '精細': 'Detail', '流暢': 'Smooth', '略過登入動畫': 'Skip sign-in', '減少動態效果': 'Reduce motion', '靜音': 'Mute',
  '系統音效': 'Effects', '環境音量': 'Music and wind', '操作手冊': 'Controls', '返回百層觀測塔': 'Back to the tower', '偏好設定': 'Preferences', '觀測模式': 'Observe', '觀測工具': 'Tools', '顯示小地圖': 'Minimap' };
const local = html => en ? html.replace(/[一-鿿]+/g, word => words[word] ?? word) : html;

const keys = [
  ['WASD', t('移動', 'Move')], ['Shift', t('奔跑', 'Run')], [t('滑鼠', 'Mouse'), t('轉向。點畫面鎖定游標，Esc 放開', 'Look. Click to capture, Esc to release')],
  [t('左鍵', 'LMB'), t('揮劍，可連三下。按住是重擊', 'Cut, up to three in a row. Hold for a heavy blow')],
  [t('右鍵', 'RMB'), t('格開。灰底下亮起火光時按', 'Parry, as the ember flares')], ['Space', t('閃避。前半段碰不到你', 'Dodge. You cannot be touched early in it')],
  ['Tab', t('鎖定／放開對手', 'Lock on or let go')], ['F', t('吃餅，得停下來', 'Eat. You have to stand still')], ['E', t('互動', 'Use')],
  ['M　I　Esc', t('地圖、行囊、選單', 'Map, pack, menu')], ['J　K　L　R', t('揮劍、重擊、格開、吃餅（只用鍵盤時）', 'Cut, heavy, parry, eat, for keyboard only')],
];
const fingers = [
  [t('左側拖曳', 'Drag left'), t('移動', 'Move')], [t('右側拖曳', 'Drag right'), t('轉向', 'Look')], [t('攻擊', 'Attack'), t('揮劍，可連三下', 'Cut, up to three in a row')],
  [t('重擊　格開', 'Heavy, Parry'), t('兩顆技能鍵', 'The two skill buttons')], [t('閃避', 'Dodge'), t('點一下閃避，按住奔跑', 'Tap to dodge, hold to run')],
  [t('熱餅', 'Loaf'), t('點左下的快捷欄', 'Tap it in the quick bar')], [t('輪盤', 'Wheel'), t('上：鎖定　下：吃餅　左：行囊　右：地圖', 'Up lock, down eat, left pack, right map')],
];
const list = rows => `<dl class="lines">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;

export function systemMenu({ sheet, prefs, look, changed, act }) {
  const menu = createMenu(sheet, tabs, '68');
  let page = 'profile', item = 0;
  const html = {
    profile() {
      const { player, state, area } = look();
      return `<p class="who"><b data-id></b><small>${t('第 68 層　·　', 'Floor 68 · ') + areas[area]}</small></p>` + list([
        [t('生命', 'Health'), Math.ceil(player.hp) + ' / ' + player.max], [t('體力', 'Stamina'), Math.round(player.stamina) + ' / 100'],
        [t('熱餅', 'Loaves'), player.loaves + ' / ' + player.maxLoaves],
        [t('雙鐘', 'Bells'), Number(state.f068_birth_rung) + Number(state.f068_rest_rung) + ' / 2'],
        [t('夜班', 'The watch'), state.f068_relieved ? t('已交班', 'Relieved') : state.f068_mourner_defeated ? t('四一七，無人應', '417, no answer') : t('還沒有人來換', 'No one has come')],
      ]);
    },
    storage() {
      const { player, state } = look(), items = pack(state, player.loaves);
      item = Math.min(item, items.length - 1);
      return `<div class="pack"><div>${items.map(([name], i) => `<button type="button" class="ac-line" data-action="item-${i}" aria-pressed="${i === item}">${name}</button>`).join('')}</div><p>${items[item][1]}</p></div>`;
    },
    skills() {
      const row = (name, move, about) => [name, `${about}<small>${t('體力 ', 'Stamina ') + move.cost}</small>`];
      return list([
        row(t('揮劍', 'Cut'), moves.cut[0], t('連三下，第三下最重。', 'Three in a row. The third lands hardest.')),
        row(t('重擊・垂直斬', 'Heavy · Vertical'), moves.heavy, t('打斷伏灰者的起手，也最快讓大傢伙站不穩。', 'Breaks a windup and staggers large foes fastest.')),
        row(t('格開', 'Parry'), moves.parry, t('擋下看得見火光的一擊，對方會露出破綻。', 'Turns aside a blow you can see coming, and opens the foe.')),
        row(t('重創・突刺', 'Riposte · Thrust'), moves.riposte, t('對方露出破綻時揮劍。', 'Cut while the foe is open.')),
        row(t('閃避', 'Dodge'), moves.evade, t('前半段碰不到你。', 'You cannot be touched early in it.')),
      ]);
    },
    journal() {
      const { state, area, log } = look();
      return `<p class="now">${objective(area, state)}</p>` + quests.map(q => {
        const done = steps(q.id, state);
        if (!done) return '';
        const next = done.indexOf(false);
        return `<section class="quest"><h3>${q.title}<small>${next < 0 ? t('完成', 'Complete') : `${next} / ${done.length}`}</small></h3><ul>${q.steps.map((s, i) => done[i] || i === next
          ? `<li class="${done[i] ? 'done' : ''}">${s.text}</li>` : '').join('')}</ul></section>`;
      }).join('') + (log.warning ? `<p>${log.warning}</p>` : '');
    },
    map: () => '<canvas id="plan" width="620" height="760"></canvas>',
    settings: () => local(settingsPanel(prefs)) + `<div class="ac-settings"><div class="ac-links">
      <button type="button" data-action="fire">${symbol('ambient')}${t('回到火旁', 'Return to the fire')}</button>
      ${document.documentElement.dataset.hud === 'shared' ? `<button type="button" data-action="layout">${symbol('quality')}${t('調整觸控按鍵', 'Arrange buttons')}</button>` : ''}
      <button type="button" data-action="reset">${symbol('journal')}${t('重置進度', 'Reset progress')}</button></div></div>`,
    help: () => list(document.documentElement.dataset.hud === 'shared' ? fingers : keys)
      + `<p>${t('火旁可以歇腳，敵人也會回來。倒下會回到上一堆火，鐘、門與捷徑都留著。', 'Rest at fires; foes return too. Falling takes you back to the last fire. Bells, doors and shortcuts stay as you left them.')}</p>`,
  };
  function show(id = page) {
    const sub = id === 'help';
    if (!sub) page = id;
    menu.render({ id, heading: sub ? manual : tabs[id], html: html[id](), nav: !sub, hasBack: sub, info: areas[look().area], animate: !prefs.quiet });
    const { state, pos, name } = look();
    const who = sheet.querySelector('[data-id]');
    if (who) who.textContent = name;
    if (id === 'map') drawMap(sheet.querySelector('#plan'), state, pos);
    if (!sheet.open) {
      const now = sheet.querySelector('nav [aria-pressed=true]');
      if (now) now.autofocus = true;
      sheet.showModal();
    }
  }
  function set(name, value) {
    prefs[name] = value;
    try { localStorage.setItem(key, JSON.stringify(prefs)); } catch { /* Preference only. */ }
    changed(name);
  }
  sheet.addEventListener('click', e => {
    const action = e.target.closest('button')?.dataset.action;
    if (!action) return;
    if (action === 'close') return sheet.close();
    if (action === 'back') return show('settings');
    if (action === 'home') return location.assign('../../');
    if (Object.hasOwn(html, action)) return show(action);
    const [kind, name] = action.split('-');
    if (kind === 'item') { item = Number(name); show('storage'); sheet.querySelector(`[data-action=item-${item}]`).focus(); }
    else if (kind === 'toggle') { set(name, !prefs[name]); syncSettings(sheet, prefs); }
    else if (kind === 'quality') { set('quality', name); syncSettings(sheet, prefs); }
    else act(action);
  });
  sheet.addEventListener('input', e => {
    if (!e.target.dataset.level) return;
    paintVolume(e.target);
    set(e.target.dataset.level, e.target.valueAsNumber);
  });
  return { show, set, get open() { return sheet.open; }, close: () => sheet.close() };
}
