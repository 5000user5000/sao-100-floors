// This floor's pages inside the tower's shared system menu · MIT · AI-assisted · @5000user5000
import { createMenu, settingsPanel, syncSettings, paintVolume, quality, symbol } from '../../shared/aincrad-ui/menu.js';
import { t, en } from './words.js';
import { areas, objective, pack } from './lore.js';
import { mountChart, layers, layerOf } from './chart.js';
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
const subpages = {
  help: [t('操作手冊', 'Controls'), 'GUIDE'],
  language: [t('切換語言', 'Change language'), 'LANGUAGE'],
};
const nextLanguage = en ? 'zh' : 'en';
const words = { '畫質': 'Quality', '自動': 'Auto', '精細': 'Detail', '流暢': 'Smooth', '略過登入動畫': 'Skip sign-in', '減少動態效果': 'Reduce motion', '靜音': 'Mute',
  '系統音效': 'Effects', '環境音量': 'Music and wind', '操作手冊': 'Controls', '返回百層觀測塔': 'Back to the tower', '偏好設定': 'Preferences', '觀測模式': 'Observe', '觀測工具': 'Tools', '顯示小地圖': 'Minimap' };
const local = html => en ? html.replace(/[一-鿿]+/g, word => words[word] ?? word) : html;

const keys = [
  [t('WASD 或方向鍵', 'WASD or arrows'), t('按住移動。走路會停在高處邊緣，奔跑和翻滾不會', 'Hold to move. Walking stops at a high edge. Running and rolling do not')], ['Shift', t('奔跑。跑著揮劍是突刺', 'Run. Cut while running to lunge')], [t('滑鼠', 'Mouse'), t('拖曳轉向，滾輪縮放。點畫面鎖定游標，Esc 放開', 'Drag to look, scroll to zoom. Click to capture, Esc to release')],
  [t('左鍵', 'LMB'), t('揮劍，可連三下。按住是重擊。落下時按是下劈', 'Cut, up to three in a row. Hold for a heavy blow. Press while falling to plunge')],
  [t('右鍵', 'RMB'), t('格開。灰底下亮起火光時按', 'Parry, as the ember flares')], ['Space', t('翻滾。前半段碰不到你。翻滾後揮劍是起身斬', 'Roll. You cannot be touched early in it. Cut out of it for a rising blow')],
  ['Tab', t('鎖定／放開對手。鎖定時快甩滑鼠換人', 'Lock on or let go. Flick the mouse to change foe')], ['C', t('吃餅，得停下來', 'Eat. You have to stand still')], ['R', t('用選好的道具（在行囊裡選）', 'Use the item chosen in the pack')], ['E', t('互動', 'Use')],
  ['B', t('搖喚名鈴', 'Ring the calling bell')], ['G', t('提燈', 'Lamp')], ['M　I　Esc', t('地圖、行囊、選單', 'Map, pack, menu')], ['J　K　L', t('揮劍、重擊、格開（只用鍵盤時）', 'Cut, heavy, parry, for keyboard only')],
];
const fingers = [
  [t('左側拖曳', 'Drag left'), t('移動', 'Move')], [t('右側拖曳', 'Drag right'), t('轉向', 'Look')], [t('攻擊', 'Attack'), t('揮劍，可連三下。跑著按是突刺', 'Cut, up to three in a row. Lunge while running')],
  [t('重擊　格開', 'Heavy, Parry'), t('兩顆技能鍵', 'The two skill buttons')], [t('閃避', 'Dodge'), t('點一下翻滾，按住奔跑', 'Tap to roll, hold to run')],
  [t('熱餅　道具', 'Loaf, item'), t('點左下的快捷欄', 'Tap them in the quick bar')], [t('輪盤', 'Wheel'), t('上：鎖定　下：道具　左：喚名鈴　右：提燈', 'Up lock, down item, left bell, right lamp')], [t('選單鍵', 'Menu button'), t('行囊、地圖、設定都在裡面', 'Pack, map and settings')],
];
const list = rows => `<dl class="lines">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;

export function systemMenu({ sheet, prefs, look, changed, act, beforeReload }) {
  const menu = createMenu(sheet, tabs, '68');
  if (en) {
    sheet.querySelector('nav').ariaLabel = 'Main menu';
    sheet.querySelector('[data-action=back]').ariaLabel = 'Back';
    sheet.querySelector('[data-action=close]').ariaLabel = 'Close';
  }
  let page = 'profile', item = 'loaf', layer = null, unmountChart;
  const held = () => { const { player, state, edge, quick } = look(); return { items: pack(state, { loaves: player.loaves, maxLoaves: player.maxLoaves, edge }), quick }; };
  const html = {
    profile() {
      const { player, state, area, power } = look();
      return `<p class="who"><b data-id></b><small>${t('第 68 層　·　', 'Floor 68 · ') + (areas[area] ?? '')}</small></p>` + list([
        [t('生命', 'Health'), Math.ceil(player.hp) + ' / ' + player.max], [t('體力', 'Stamina'), Math.round(player.stamina) + ' / ' + player.deep], [t('劍力', 'Sword'), Math.round(power * 100) + '%'],
        [t('熱餅', 'Loaves'), player.loaves + ' / ' + player.maxLoaves], [t('身上的銘牌', 'Plates carried'), state.plates], [t('歸還過', 'Returned'), t(`${state.returned} 次`, `${state.returned} times`)],
        [t('雙鐘', 'Bells'), Number(state.f068_bell_birth) + Number(state.f068_bell_rest) + ' / 2'],
        [t('夜班', 'The watch'), state.f068_relieved ? t('已交班', 'Relieved') : state.f068_mourner_defeated ? t('四一七，無人應', '417, no answer') : t('還沒有人來換', 'No one has come')],
      ]);
    },
    storage() {
      const { items, quick } = held(); if (!items.some(i => i.id === item)) item = items[0].id; const now = items.find(i => i.id === item);
      return `<div class="pack"><div>${items.map(i => `<button type="button" class="ac-line" data-action="item-${i.id}" aria-pressed="${i.id === item}">${i.name}${i.id === quick ? ' <small>R</small>' : ''}</button>`).join('')}</div>
        <div><p>${now.text}</p>${now.use ? `<button type="button" class="use" data-action="use-${now.id}">${t('使用', 'Use')}</button>` : ''}${now.use && now.id !== 'loaf' && now.id !== quick ? `<button type="button" class="use" data-action="quick-${now.id}">${t('放到 R', 'Set to R')}</button>` : ''}</div></div>`;
    },
    skills() {
      const row = (name, move, about) => [name, `${about}${move.cost ? `<small>${t('體力 ', 'Stamina ') + move.cost}</small>` : ''}`];
      return list([
        row(t('揮劍', 'Cut'), moves.cut[0], t('連三下，第三下最重。', 'Three in a row. The third lands hardest.')),
        row(t('重擊・垂直斬', 'Heavy · Vertical'), moves.heavy, t('打斷伏灰者的起手，也最快讓大傢伙站不穩。', 'Breaks a windup and staggers large foes fastest.')),
        row(t('奔跑・突刺', 'Running · Thrust'), moves.dash, t('跑著揮劍，一步就到。', 'Cut while running. It covers the whole gap.')),
        row(t('翻滾・起身斬', 'Rolling · Horizontal'), moves.rise, t('翻滾中揮劍，從低處掃起。', 'Cut out of a roll, sweeping up from low.')),
        row(t('格開', 'Parry'), moves.parry, t('擋下看得見火光的一擊，對方會露出破綻。', 'Turns aside a blow you can see coming, and opens the foe.')),
        row(t('重創', 'Riposte'), moves.riposte, t('對方露出破綻時揮劍。', 'Cut while the foe is open.')),
        row(t('背刺', 'Backstab'), moves.backstab, t('從背後揮劍。還沒醒的也算。', 'Cut from directly behind. Those not yet awake count too.')),
        row(t('下劈', 'Plunge'), moves.plunge, t('從高處落到對方頭上。底下那個人會替你墊著。', 'Fall on somebody, sword first. They take the landing for you.')),
        row(t('翻滾', 'Roll'), moves.evade, t('前半段碰不到你。', 'You cannot be touched early in it.')),
      ]);
    },
    journal() {
      const { state, area, log, pos } = look();
      return `<p class="now">${objective(area, state, pos)}</p>` + quests.map(q => {
        const done = steps(q.id, state); if (!done) return ''; const next = done.indexOf(false);
        return `<section class="quest"><h3>${q.title}<small>${next < 0 ? t('完成', 'Complete') : `${done.filter(Boolean).length} / ${done.length}`}</small></h3><ul>${q.steps.map((s, i) => done[i] || i === next ? `<li class="${done[i] ? 'done' : ''}">${s.text}</li>` : '').join('')}</ul></section>`;
      }).join('') + (log.warning ? `<p>${log.warning}</p>` : '');
    },
    map: () => `<div class="chart"><div class="layers">${Object.entries(layers).map(([id, l]) => `<button type="button" data-action="layer-${id}" aria-pressed="${id === layer}">${l.name}</button>`).join('')}
      <button type="button" data-scale="${1 / 1.5}" aria-label="${t('縮小', 'Zoom out')}">−</button>
      <button type="button" data-scale="1.5" aria-label="${t('放大', 'Zoom in')}">+</button>
      <button type="button" data-scale="0" aria-label="${t('顯示全圖', 'Fit map')}">⤢</button>
      </div><canvas id="plan" tabindex="0" aria-label="${t('拖曳或用方向鍵移動地圖', 'Drag or use arrow keys to pan the map')}"></canvas></div>`,
    settings: () => `<div class="language-row" role="group" aria-labelledby="language-label">
      <span id="language-label">${t('語言', 'Language')}</span>
      <button type="button" lang="zh-Hant" data-action="lang-zh" aria-pressed="${!en}">繁體中文</button>
      <button type="button" lang="en" data-action="lang-en" aria-pressed="${en}">English</button>
      </div>` + local(settingsPanel(prefs)) + `<div class="ac-settings"><div class="ac-links">
      <button type="button" data-action="fire">${symbol('ambient')}${t('回到火旁', 'Return to the fire')}</button>
      ${document.documentElement.dataset.hud === 'shared' ? `<button type="button" data-action="layout">${symbol('quality')}${t('調整觸控按鍵', 'Arrange buttons')}</button>` : ''}
      <button type="button" data-action="reset">${symbol('journal')}${t('重置進度', 'Reset progress')}</button></div></div>`,
    language: () => `<p lang="zh-Hant">切換至${en ? '繁體中文' : '英文'}？遊戲會儲存進度並重新載入，角色將回到上次記錄的火盆。</p>
      <p lang="en">Switch to ${en ? 'Traditional Chinese' : 'English'}? Your progress will be saved and the game will reload at your last fire.</p>
      <p role="alert" hidden></p>
      <div class="language-row">
        <button type="button" data-action="cancel-language">取消 / Cancel</button>
        <button type="button" data-action="confirm-language">切換 / Switch</button>
      </div>`,
    help: () => list(document.documentElement.dataset.hud === 'shared' ? fingers : keys)
      + `<p>${t('火旁可以歇腳，敵人也會回來。倒下會回到上一堆火，身上的銘牌留在原地，走回去撿得到。鐘、門與捷徑都留著。', 'Rest at fires; foes return too. If you fall you wake at the last fire. The plates you carried stay where you fell, and you can walk back for them. Bells, doors and shortcuts stay as you left them.')}</p>`,
  };
  function show(id = page) {
    unmountChart?.(); unmountChart = null;
    const sub = subpages[id]; if (!sub) page = id;
    const { state, pos, yaw, name, area, level, bridgeDown } = look(); if (id === 'map') layer ??= layerOf(area);
    menu.render({ id, heading: sub ?? tabs[id], html: html[id](), nav: !sub, hasBack: !!sub, info: areas[area] ?? '', animate: !prefs.quiet });
    if (id === 'language') sheet.querySelector('[data-action=cancel-language]').focus();
    const who = sheet.querySelector('[data-id]'); if (who) who.textContent = name;
    if (!sheet.open) { const now = sheet.querySelector('nav [aria-pressed=true]'); if (now) now.autofocus = true; sheet.showModal(); }
    if (id === 'map') unmountChart = mountChart(sheet.querySelector('#plan'), { layer, state, level, pos, yaw, quarter: area, bridgeDown });
  }
  function set(name, value) { prefs[name] = value; try { localStorage.setItem(key, JSON.stringify(prefs)); } catch { /* Preference only. */ } changed(name); }
  function cancelLanguage() {
    show('settings');
    sheet.querySelector(`[data-action=lang-${nextLanguage}]`).focus();
  }
  async function confirmLanguage(button) {
    const error = sheet.querySelector('[role=alert]');
    error.hidden = true;
    button.disabled = true;
    button.textContent = t('準備中…', 'Preparing…');
    // Give textures a moment to finish. A stalled background download must not block switching.
    await Promise.race([beforeReload?.(), new Promise(resolve => setTimeout(resolve, 750))]);
    // The player can still cancel or close the menu while textures load.
    if (!sheet.open || !button.isConnected) return;
    if (act('language', nextLanguage)) return;
    button.disabled = false;
    button.textContent = '切換 / Switch';
    error.textContent = t('進度儲存失敗，未切換語言。請檢查儲存空間或其他分頁。', 'Progress could not be saved. Language unchanged. Check available storage or other tabs.');
    error.hidden = false;
  }
  sheet.addEventListener('cancel', e => {
    if (sheet.dataset.page === 'language') { e.preventDefault(); cancelLanguage(); }
  });
  sheet.addEventListener('click', e => {
    const button = e.target.closest('button'), action = button?.dataset.action; if (!action) return;
    if (action === 'close') return sheet.close();
    if (action === 'cancel-language' || (action === 'back' && sheet.dataset.page === 'language')) return cancelLanguage();
    if (action === 'confirm-language') return confirmLanguage(button);
    if (action === 'back') return show('settings');
    if (action === 'home') return location.assign('../../');
    if (Object.hasOwn(html, action)) { if (action === 'map') layer = null; return show(action); }
    const [kind, name] = action.split('-');
    if (kind === 'lang') { if (name === nextLanguage) show('language'); }
    else if (kind === 'item') { item = name; show('storage'); sheet.querySelector(`[data-action="item-${item}"]`)?.focus(); }
    else if (kind === 'layer') { layer = name; show('map'); sheet.querySelector(`[data-action="layer-${layer}"]`)?.focus(); }
    else if (kind === 'quick') { act('quick', name); show('storage'); }
    else if (kind === 'toggle') { set(name, !prefs[name]); syncSettings(sheet, prefs); }
    else if (kind === 'quality') { set('quality', name); syncSettings(sheet, prefs); }
    else act(kind, name);
  });
  sheet.addEventListener('input', e => { if (!e.target.dataset.level) return; paintVolume(e.target); set(e.target.dataset.level, e.target.valueAsNumber); });
  sheet.addEventListener('close', () => {
    if (sheet.open) return; // A new map may already be open when the previous close event arrives.
    unmountChart?.(); unmountChart = null; layer = null;
  });
  return {
    show, set, get open() { return sheet.open; }, close: () => sheet.close(),
    get switchingLanguage() { return sheet.open && sheet.dataset.page === 'language' && !!sheet.querySelector('[data-action=confirm-language]:disabled'); },
  };
}
