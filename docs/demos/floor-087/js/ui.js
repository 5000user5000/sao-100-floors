// 雙語介面：開始畫面、提示、對話、地點與設定對話框。
// MIT. ai_assisted: true, human_reviewed: false
import { PLACES, VIEWS } from './places.js';
import { HUD_TEXT, NOTES } from './maze-text.js';

const $ = (s, r = document) => r.querySelector(s);
const TEXT = {
  zh: {
    title: '銀蝕大地與\n摺鋼聖殿', tag: 'SAO 100 Floors・第 87 層・場景展示（機制原型）', doc: '第 87 層：銀蝕大地與摺鋼聖殿・場景展示（機制原型）',
    lead: '從銀棲鎮的轉移門出發，走過石橋與銀蝕平原，推開摺鋼聖殿的門。聖殿有三層迷宮，折牆、折鏡和折橋擋著路，也有守衛和寶箱。穿過聖殿，走進無垢之庭，鋼鐵巨鯨維爾坎會從天而降，要用鉤鎖把牠拖下來才打得到。其他地點隔著斷谷，從地點選單前往。',
    loading: '載入場景', enter: '進入第 87 層', back: '返回百層', places: '前往地點', settings: '設定', close: '關閉', frames: '概念構圖', next: '按 E 繼續', nextTouch: '點一下繼續',
    resume: '點擊畫面或按 Enter 繼續', resumeSub: '滑鼠控制視角，Esc 釋放', dragLook: '瀏覽器沒有鎖定滑鼠，請按住滑鼠拖曳來轉動視角。', fps: '顯示影格率', soft: '這個瀏覽器沒有使用顯示卡，畫面已改為簡化模式。開啟瀏覽器的「硬體加速」就能恢復正常畫質。', tJump: '跳', tRun: '疾跑', tAttack: '攻擊', tGuard: '格擋', bag: '背包', controls: '戰鬥操作', use: '查看', talk: '交談', leaveView: '回到原地',
    legal: 'AI 協作，場景文字經層主審閱。非官方、非營利同人作品，《刀劍神域》原作版權歸川原礫／KADOKAWA／SAO Project 所有。內容 CC BY-SA 4.0，程式碼 MIT。',
    credits: '場景、守衛、守層者與程式：第 87 層 @momo4091，由 AI（Claude）協助製作。轉移門、任務佈告欄、鐵匠、鎮民、桐人模型、闡釋者佩劍、音效與背景音樂：SAO 100 Floors 貢獻者，CC BY-SA 4.0（creativecommons.org/licenses/by-sa/4.0），檔案未修改。戰鬥音效：第 24 層以 SoundForge SFX Engine 產生，MIT，Copyright (c) 2026 SoundForge Contributors。跑步動作源自 CMU Graphics Lab Motion Capture Database（mocap.cs.cmu.edu，NSF EIA-0196217）。石材、屋瓦、木材貼圖：Poly Haven，CC0。',
    quality: '畫質', auto: '自動', high: '高', medium: '中', low: '低', qualityNote: '更換後重新載入頁面', look: '視角靈敏度', invert: '上下反轉', fov: '視野角度', sfx: '音效音量', music: '音樂音量', mute: '靜音', bob: '行走晃動', quiet: '減少動態效果', view: '人稱', first: '第一人稱', third: '第三人稱', lang: '語言', on: '開', off: '關',
    fail: '場景載入失敗。請重新整理頁面；如果仍然失敗，請換用支援 WebGL2 的瀏覽器。', lost: '顯示卡連線中斷，請重新整理頁面。', avatar: '第三人稱模型載入失敗，維持第一人稱。', avatarLoading: '正在載入第三人稱模型…',
    mazeLoading: '正在推開聖殿的門…', mazeFail: '聖殿內部載入失敗，請稍後再試一次。',
    reset: '迷宮進度', resetBtn: '重新開始', resetNote: '機關、守衛和寶箱回到起點，背包只留三顆回復結晶，珂爾歸零，迷宮地點重新上鎖。人在聖殿裡時會回到初折門庭。', resetSure: '確定重來',
    how: [['WASD', '移動（預設跑步）'], ['Shift', '疾跑'], ['C', '慢走'], ['空白鍵', '跳躍'], ['滑鼠', '轉動視角'], ['E', '查看、交談、操作機關'], ['M', '前往其他地點'], ['V', '切換第一／第三人稱']],
    keysFight: [['左鍵', '揮劍，可連三下'], ['按住左鍵', '蓄力，放開使出斜斬'], ['右鍵', '格擋，抓準時機能彈反'], ['空白鍵', '敵人在旁時改為閃避'], ['F', '用回復結晶'], ['Tab', '鎖定敵人'], ['B', '背包與地圖']],
    keysFightTouch: [['攻擊', '揮劍，按住蓄力後放開是斜斬'], ['格擋', '按住格擋，抓準時機能彈反'], ['跳', '敵人在旁時改為閃避'], ['右上按鈕', '回復結晶、背包與地圖']],
    howTouch: [['畫面左側', '拖曳移動，輕推慢走'], ['畫面右側', '拖曳轉動視角'], ['按鈕', '跳躍、疾跑、查看與操作機關']]
  },
  en: {
    title: 'Silver Erosion &\nThe Folded Sanctum', tag: 'SAO 100 Floors · Floor 87 · Scene showcase (Prototype)', doc: 'Floor 87: Silver Erosion & The Folded Sanctum · Scene showcase (Prototype)',
    lead: 'Start at the Teleport Gate in Silver Roost, cross the viaduct and the silver plain, and push open the door of the Folded Sanctum. Inside are three storeys of turning walls, mirrors and folding bridges, with guardians and treasure on the way. Beyond the sanctum, step into the Immaculate Court and the steel whale Vulkan falls from the sky. It stays out of reach until you drag it down with hook and chain. The other places lie across the canyons: reach them from the Places menu.',
    loading: 'Loading the floor', enter: 'Enter Floor 87', back: 'All floors', places: 'Places', settings: 'Settings', close: 'Close', frames: 'Concept framings', next: 'Press E to continue', nextTouch: 'Tap to continue',
    resume: 'Click or press Enter to continue', resumeSub: 'The mouse turns the view. Esc releases it.', dragLook: 'The browser did not capture the mouse. Hold a button and drag to look around.', fps: 'Show frame rate', soft: 'This browser is not using the graphics card, so the scene runs in a simplified mode. Turn on hardware acceleration in the browser settings for normal quality.', tJump: 'Jump', tRun: 'Sprint', tAttack: 'Attack', tGuard: 'Guard', bag: 'Bag', controls: 'Combat controls', use: 'Look at', talk: 'Talk', leaveView: 'Back to where I was',
    legal: 'AI-assisted; scene texts reviewed by the floor keeper. Unofficial, non-commercial fan work. Sword Art Online belongs to Reki Kawahara / KADOKAWA / SAO Project. Content CC BY-SA 4.0, code MIT.',
    credits: 'Scene, guardians and code: Floor 87, @momo4091, made with AI (Claude). Teleport gate, quest board, blacksmith, townsfolk, Kirito model, Elucidator sword, sound effects and music: SAO 100 Floors contributors, CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0), files unmodified. Combat sounds: Floor 24, rendered with SoundForge SFX Engine, MIT, Copyright (c) 2026 SoundForge Contributors. Run motion based on the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, NSF EIA-0196217). Stone, roof tile and wood textures: Poly Haven, CC0.',
    quality: 'Quality', auto: 'Auto', high: 'High', medium: 'Medium', low: 'Low', qualityNote: 'Reloads the page', look: 'Look speed', invert: 'Invert vertical', fov: 'Field of view', sfx: 'Effects volume', music: 'Music volume', mute: 'Mute', bob: 'Head bob', quiet: 'Reduce motion', view: 'Camera', first: 'First person', third: 'Third person', lang: 'Language', on: 'On', off: 'Off',
    fail: 'The scene could not load. Reload the page; if it still fails, use a browser with WebGL2.', lost: 'The graphics device was lost. Please reload the page.', avatar: 'The third-person model could not load. Staying in first person.', avatarLoading: 'Loading the third-person model…',
    mazeLoading: 'Pushing the sanctum door open…', mazeFail: 'The sanctum interior could not load. Please try again.',
    reset: 'Labyrinth progress', resetBtn: 'Start over', resetNote: 'Resets the mechanisms, guardians and chests, leaves three healing crystals in your bag, sets your Col to zero, and locks the labyrinth places again. Inside the sanctum, you return to the forecourt.', resetSure: 'Confirm',
    how: [['WASD', 'Move (runs by default)'], ['Shift', 'Sprint'], ['C', 'Walk slowly'], ['Space', 'Jump'], ['Mouse', 'Look around'], ['E', 'Look at, talk, use mechanisms'], ['M', 'Go to another place'], ['V', 'First / third person']],
    keysFight: [['Left click', 'Attack, up to three in a row'], ['Hold left click', 'Charge, then release for Slant'], ['Right click', 'Guard; time it well to parry'], ['Space', 'Dodge when a guardian is near'], ['F', 'Use a healing crystal'], ['Tab', 'Lock on to a guardian'], ['B', 'Bag and map']],
    keysFightTouch: [['Attack', 'Swing; hold and release for Slant'], ['Guard', 'Hold to guard; time it well to parry'], ['Jump', 'Dodge when a guardian is near'], ['Top right', 'Healing crystal, bag and map']],
    howTouch: [['Left side', 'Drag to move; push lightly to walk'], ['Right side', 'Drag to look around'], ['Buttons', 'Jump, sprint, look at, use mechanisms']]
  }
};
for (const l in TEXT) Object.assign(TEXT[l], NOTES[l]);
const KEY = 'floor-087:settings';
export const DEFAULTS = { lang: 'zh', quality: 'auto', look: 100, invert: false, fov: 68, sfx: 80, music: 45, mute: false, bob: true, quiet: false, fps: false };
export function loadPrefs(params) {
  let p = { ...DEFAULTS };
  try { p = { ...p, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* 無痕模式或資料損壞時用預設值 */ }
  const n = (k, a, b) => { p[k] = Number.isFinite(+p[k]) ? Math.min(b, Math.max(a, +p[k])) : DEFAULTS[k]; };
  n('look', 20, 250); n('fov', 50, 95); n('sfx', 0, 100); n('music', 0, 100);
  if (!['auto', 'high', 'medium', 'low'].includes(p.quality)) p.quality = 'auto';
  const l = params.get('lang');
  p.lang = l === 'en' || l === 'zh' ? l : p.lang === 'en' ? 'en' : 'zh';
  return p;
}
const save = (p) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 無法儲存時只影響本次 */ } };

export function createUi({ prefs, coarse, signal, progress, onPlace, onView, onChange, onOpen, onClose, onBag }) {
  const t = (k) => TEXT[prefs.lang][k] ?? k, L = (o) => o[prefs.lang];
  const start = $('#start'), enter = $('#enter'), use = $('#use'), talk = $('#talk'), keys = $('#keys'), zone = $('#zone'), set = $('#set');
  const dlg = { places: $('#dlg-places'), settings: $('#dlg-settings'), bag: $('#dlg-bag') };
  let loaded = false, lastZone = null, lastUse = null, third = false, back = null, failed = null, noteT = 0, noteKey = null, fightKeys = false;
  const el = (tag, text, attr = {}) => { const e = document.createElement(tag); if (text != null) e.textContent = text; for (const k in attr) e.setAttribute(k, attr[k]); return e; };

  function settings() {
    set.replaceChildren();
    const row = (label, note, ...ctl) => { const r = el('div', null, { class: 'row' }), h = el('div', label); if (note) h.append(el('small', note)); r.append(h, ...ctl); set.append(r); };
    const seg = (k, opts, cur, fn) => { const s = el('div', null, { class: 'seg', role: 'group' }); for (const [v, l] of opts) { const x = el('button', l, { type: 'button', 'aria-pressed': String(cur === v) }); x.onclick = () => { fn(v); settings(); }; s.append(x); } return s; };
    const put = (k, v) => { prefs[k] = v; save(prefs); onChange(k, v); };
    const range = (k, a, z, unit) => { const w = el('div', null, { class: 'rng' }), i = el('input', null, { type: 'range', min: a, max: z, value: prefs[k], 'aria-label': t(k) }), o = el('output', prefs[k] + unit); i.oninput = () => { o.textContent = i.value + unit; put(k, i.valueAsNumber); }; w.append(i, o); return w; };
    const sw = (k) => { const x = el('button', t(prefs[k] ? 'on' : 'off'), { type: 'button', class: 'sw', role: 'switch', 'aria-checked': String(!!prefs[k]), 'aria-label': t(k) }); x.onclick = () => { put(k, !prefs[k]); x.setAttribute('aria-checked', String(prefs[k])); x.textContent = t(prefs[k] ? 'on' : 'off'); }; return x; };
    row(t('lang'), null, seg('lang', [['zh', '中文'], ['en', 'English']], prefs.lang, (v) => { put('lang', v); relabel(); }));
    row(t('view'), null, seg('view', [[false, t('first')], [true, t('third')]], third, (v) => onChange('third', v)));
    row(t('quality'), t('qualityNote'), seg('quality', ['auto', 'high', 'medium', 'low'].map((q) => [q, t(q)]), prefs.quality, (v) => put('quality', v)));
    row(t('fov'), null, range('fov', 50, 95, '°'));
    row(t('look'), null, range('look', 20, 250, '%'));
    row(t('invert'), null, sw('invert'));
    row(t('sfx'), null, range('sfx', 0, 100, '%'));
    row(t('music'), null, range('music', 0, 100, '%'));
    row(t('mute'), null, sw('mute'));
    row(t('bob'), null, sw('bob'));
    row(t('quiet'), null, sw('quiet'));
    row(t('fps'), null, sw('fps'));
    if (progress.started) { let sure = false; const x = el('button', t('resetBtn'), { type: 'button', class: 'sw' }); x.onclick = () => { if (!sure) { sure = true; x.textContent = t('resetSure'); return; } onChange('reset'); settings(); }; row(t('reset'), t('resetNote'), x); }
  }

  /** 迷宮後段的地點要先走到才開放 */
  function places() {
    $('#place-list').replaceChildren(...PLACES.map((p) => { const ok = progress.open(p.lock), li = el('li'), x = el('button', null, { type: 'button' }); x.append(el('b', L(p.name)), el('small', L(ok ? p.note : p.locked))); x.disabled = !ok; x.onclick = () => { dlg.places.close(); onPlace(p); }; li.append(x); return li; }));
  }

  /** 畫面底部的按鍵提示：平常是走動，進聖殿後換成戰鬥 */
  function hints() { keys.replaceChildren(...(fightKeys ? t('keysFight') : t('how').slice(0, 7)).map(([k, d]) => { const s = el('span'); s.append(el('kbd', k), d); return s; })); }
  function bag() {
    const box = $('#bag'), dl = el('dl', null, { class: 'fightkeys' });
    onBag(box, bag);
    dl.append(...t(coarse ? 'keysFightTouch' : 'keysFight').flatMap(([k, d]) => { const dt = el('dt'); dt.append(coarse ? k : el('kbd', k)); return [dt, el('dd', d)]; }));
    box.append(el('h3', t('controls')), dl);
  }

  function relabel() {
    document.documentElement.lang = prefs.lang === 'en' ? 'en' : 'zh-Hant';
    document.title = t('doc');
    document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = t(e.dataset.t === 'next' && coarse ? 'nextTouch' : e.dataset.t); });
    document.querySelectorAll('[data-t-title]').forEach((e) => { e.title = t(e.dataset.tTitle); e.setAttribute('aria-label', t(e.dataset.tTitle)); });
    if (loaded) $('span', enter).textContent = t('enter');
    $('#lang').textContent = prefs.lang === 'en' ? '中文' : 'EN';
    $('#view').setAttribute('aria-label', t('doc'));
    const how = t(coarse ? 'howTouch' : 'how'), dl = $('#howto');
    dl.replaceChildren(...how.flatMap(([k, d]) => { const dt = el('dt'); coarse ? dt.append(k) : dt.append(el('kbd', k)); return [dt, el('dd', d)]; }));
    hints();
    places();
    $('#view-list').replaceChildren(...VIEWS.map((v) => { const x = el('button', L(v.name), { type: 'button' }); x.onclick = () => { dlg.places.close(); onView(v); }; return x; }));
    $('#credits').textContent = t('credits');
    settings();
    const z = lastZone, u = lastUse;
    lastZone = lastUse = null;
    if (z) api.zone(z);
    api.prompt(u);
    if (back) $('b', $('#resume')).textContent = t(back);
    if (failed) $('#err').textContent = t(failed);
    if (noteKey && talk.classList.contains('note')) $('p', talk).textContent = t(noteKey);
    $('#gain').replaceChildren();
  }

  const api = {
    t, L,
    progress(p) { enter.style.setProperty('--p', p.toFixed(3)); if (!loaded) $('span', enter).textContent = `${t('loading')} ${Math.round(p * 100)}%`; },
    ready(fn) { loaded = true; enter.disabled = false; $('span', enter).textContent = t('enter'); enter.addEventListener('click', fn, { signal, once: true }); enter.focus({ preventScroll: true }); },
    hideStart() { start.classList.add('gone'); setTimeout(() => { start.hidden = true; }, 750); document.body.classList.remove('loading'); },
    error(k) { const e = $('#err'); failed = k; e.hidden = false; e.textContent = t(k); start.hidden = false; start.classList.remove('gone'); enter.disabled = true; },
    zone(z) { if (z === lastZone) return; lastZone = z; $('b', zone).textContent = L(z); $('small', zone).textContent = prefs.lang === 'en' ? 'Floor 87' : '第 87 層'; },
    prompt(p) { const k = p ? `${p.verb}${p.names.zh}` : null; if (k === lastUse?.k && lastUse) return; if (!p) { lastUse = null; use.hidden = true; return; } lastUse = { ...p, k }; use.hidden = false; $('span', use).textContent = `${L(p.verbs)}${prefs.lang === 'en' ? ' ' : '　'}${L(p.names)}`; },
    talk(name, text) { if (!text) { talk.hidden = true; return; } talk.hidden = false; talk.classList.toggle('note', !name); $('small', talk).hidden = !name; $('b', talk).textContent = name; $('p', talk).textContent = text; },
    get talking() { return !talk.hidden; },
    /** view：構圖模式的按鈕文字鍵（leaveView 或 enter） */
    resume(on, view) { back = view ?? null; const r = $('#resume'); r.hidden = !on; $('b', r).textContent = t(view ?? 'resume'); $('small', r).hidden = !!view; r.style.top = view ? 'auto' : ''; r.style.bottom = view ? 'calc(var(--b) + 6px)' : ''; r.style.transform = view ? 'translateX(-50%)' : ''; },
    /** 「繼續」提示正在畫面上 */
    get waiting() { return !$('#resume').hidden && !back; },
    keysOff() { keys.classList.add('off'); },
    /** 進出聖殿：背包按鈕只在裡面出現；第一次進去時提示戰鬥按鍵 */
    inside(on, bagOn = on) {
      $('[data-act=bag]').hidden = !bagOn;
      document.body.classList.toggle('inside', on);
      document.body.classList.toggle('nobag', !bagOn);
      if (!on) { keys.classList.add('off'); return; }                                       // 戰鬥按鍵只在聖殿內有用
      if (fightKeys) return;
      fightKeys = true;
      hints();
      keys.classList.remove('off');
      setTimeout(() => api.keysOff(), 22000);
    },
    /** 獲得的東西，由畫面右側依序滑入 */
    gain(list) {
      for (const [name, n, money] of list) {
        const x = el('li', `${L(HUD_TEXT.got)}${prefs.lang === 'en' ? ' ' : '　'}${money ? `${n.toLocaleString()} ${L(name)}` : L(name) + (n > 1 ? ` ×${n}` : '')}`);
        $('#gain').append(x);
        setTimeout(() => x.remove(), 4600);
      }
    },
    fade(on) { $('#fade').classList.toggle('on', on); },
    open(k) { if (this.modal) return; onOpen(); if (k === 'settings') settings(); if (k === 'bag') bag(); dlg[k].showModal(); dlg[k].scrollTop = 0; },
    close() { for (const d of Object.values(dlg)) if (d.open) d.close(); },
    get modal() { return Object.values(dlg).some((d) => d.open); },
    places,
    third(v) { third = v; document.body.classList.toggle('third', v); settings(); },
    note(k, ms = 3500) { clearTimeout(noteT); noteKey = k; this.talk('', t(k)); noteT = setTimeout(() => { if (!talk.hidden && $('b', talk).textContent === '') talk.hidden = true; }, ms); }
  };
  for (const d of Object.values(dlg)) {
    d.addEventListener('close', onClose, { signal });
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); }, { signal });
  }
  document.querySelectorAll('[data-act]').forEach((e) => e.addEventListener('click', () => api.open(e.dataset.act), { signal }));
  $('#lang').addEventListener('click', () => { prefs.lang = prefs.lang === 'en' ? 'zh' : 'en'; save(prefs); relabel(); if (!loaded) api.progress(+enter.style.getPropertyValue('--p') || 0); }, { signal });
  relabel();
  return api;
}
