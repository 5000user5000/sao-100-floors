// 樓層起始畫面：每一層共用的一套。按 LINK START → 登入 → 全感官潛行 → 進場。
// 版型改自計畫第 1 層 interface.css（MIT，SAO 100 Floors Contributors）。
// 登入與潛行動畫是計畫共用模組 link-start-login.js（MIT），原樣使用，不改它的內容。
// 不依賴 three.js 或遊戲程式；樓層只要給層名、配色和幾個回呼。用法見 README.md。

const ID_KEY = 'sao_player_id';
export const DEFAULT_ID = 'KIRITO'; // 預設登入名稱取自原作，只是名字；玩家可以自己改
const OLD_DEFAULT = 'PLAYER'; // 舊版的預設值會自動存進瀏覽器，讀到就換成新的
const ICON = {
  seal: 'M12 1 20 12 12 23 4 12Z M12 7 15 12 12 17 9 12Z M1 12h5m12 0h5',
  help: 'M4 5.5C7 4 9.5 4.3 12 6c2.5-1.7 5-2 8-.5V19c-3-1.5-5.5-1.2-8 .5C9.5 17.8 7 17.5 4 19Z M12 6v13.5',
  settings: 'M4 6h3m4 0h9M4 12h9m4 0h3M4 18h3m4 0h9M7 4h4v4H7zM13 10h4v4h-4zM7 16h4v4H7z',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 11v5.5 M12 7.6v.1',
  tower: 'M9 21V9l3-6 3 6v12 M5 21h14 M9 13h6 M9 17h6',
};

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const icon = name => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[name] || name); s.append(p);
  return s;
};
const query = q => { try { return matchMedia(q).matches; } catch { return false; } };

// 玩家存過的名字；沒有、空白，或是舊版自動存的 PLAYER，都用預設值。自己取的名字不動。
export function savedId() {
  let id = '';
  try { id = (localStorage.getItem(ID_KEY) || '').trim(); } catch { }
  return !id || id.toUpperCase() === OLD_DEFAULT ? DEFAULT_ID : id.slice(0, 18);
}

/**
 * @param {object} o
 * @param {number} o.floor 樓層數字
 * @param {string} o.title 中文層名　@param {string} o.subtitle 英文副標（大寫）
 * @param {object} [o.theme] { gold, seal, hover, ink, shade:'r,g,b' }
 * @param {{id:string,label:string,icon?:string,side?:'left'|'right'}[]} [o.corners] 左右下角的次要按鈕
 * @param {string} [o.note] 最下面的小字（非官方聲明）
 * @param {HTMLElement} [o.canvas] 進場後拿回焦點的畫布
 * @param {() => boolean} [o.calm] 玩家在設定裡開了「簡化進場動畫」時回 true；預設完整播放
 * @param {() => boolean} [o.muted] 登入音效要不要靜音
 * @param {() => boolean} [o.blocked] 有面板開著時回 true，鍵盤 Enter 就不會誤觸開始
 * @param {Function} [o.login] launchLinkStartLogin；不給就用 index.html 先載好的 window.saoLinkStart，再不行才動態載入同資料夾的檔案
 */
export function mountStartScreen(o) {
  const old = document.querySelector('.ss');
  if (old && old.__screen) return old.__screen;
  const pad = String(o.floor).padStart(2, '0'), hooks = {};
  let state = 'load', covered = false, choice = 'new', player = savedId();

  const root = el('main', 'ss'); root.dataset.state = state;
  root.style.setProperty('--n', [...o.title].length);
  for (const [k, v] of Object.entries(o.theme || {})) root.style.setProperty('--ss-' + k, v);
  const mid = el('div', 'ss-mid'), over = el('div', 'ss-over'), h1 = el('h1', '', o.title);
  over.append('AINCRAD', el('i'), 'FLOOR ' + pad); h1.id = 'ss-title'; root.setAttribute('aria-labelledby', 'ss-title');
  const go = el('button', 'ss-go'); go.type = 'button'; go.disabled = true; go.append(icon('seal'), el('span', '', 'LINK START'));
  const row = el('div', 'ss-row'), load = el('div', 'ss-load'), loadT = el('span', '', '讀取畫面'), track = el('b'), bar = el('i');
  load.setAttribute('role', 'progressbar'); load.setAttribute('aria-label', '載入進度'); load.setAttribute('aria-valuemin', 0); load.setAttribute('aria-valuemax', 100);
  track.append(bar); load.append(loadT, track);
  const save = el('div', 'ss-save'); save.hidden = true; save.setAttribute('role', 'group'); save.setAttribute('aria-label', '要接著玩還是重新開始');
  const bGo = el('button', '', '繼續旅程'), bNew = el('button', '', '從頭開始'), warn = el('p', 'ss-warn'); warn.setAttribute('role', 'status');
  bGo.type = bNew.type = 'button'; save.append(bGo, bNew); row.append(load, save); mid.append(over, h1, el('div', 'ss-sub', o.subtitle), go, row, warn);
  const cor = el('nav', 'ss-cor'), side = { left: el('div'), right: el('div') }, corner = {}; cor.setAttribute('aria-label', '其他選項'); cor.append(side.left, side.right);
  for (const c of o.corners || []) {
    const b = el('button'); b.type = 'button'; b.disabled = true; b.append(icon(c.icon || c.id), el('span', '', c.label));
    b.onclick = () => hooks[c.id]?.(); corner[c.id] = b; side[c.side || 'right'].append(b);
  }
  root.append(mid, cor); if (o.note) root.append(el('p', 'ss-note', o.note));
  document.body.append(root);

  const pick = c => {
    choice = c; bGo.setAttribute('aria-pressed', c === 'resume'); bNew.setAttribute('aria-pressed', c === 'new');
    warn.textContent = c === 'new' && !save.hidden ? '會從頭開始，原本的存檔會被蓋掉' : '';
  };
  bGo.onclick = () => pick('resume'); bNew.onclick = () => pick('new');

  // 登入模組：樓層直接給 > index.html 先載好的 > 動態載入。抓不到會自動再抓一次。
  const given = () => o.login || window.saoLinkStart?.launchLinkStartLogin || null;
  const fetchLogin = again => (again ? import(new URL('../../../../shared/link-start-login.js', import.meta.url).href + '?again=' + Date.now()) : import('../../../../shared/link-start-login.js')).then(m => m.launchLinkStartLogin).catch(e => { console.warn('[start-screen] login module', e); return null; });
  let mod = given() ? null : fetchLogin(false), broken = false;
  const wait = ms => new Promise(q => setTimeout(q, ms, null));
  const loadLogin = async () => given() || (await Promise.race([mod ||= fetchLogin(false), wait(6000)])) || (await Promise.race([mod = fetchLogin(true), wait(6000)]));

  // 共用模組開好之後，在外面補上它沒有的幾件事。回傳收尾函式。
  function dress(reduced) {
    const ov = document.querySelector('.sao-ls-overlay'); if (!ov) return () => { };
    const input = ov.querySelector('#sao-ls-id-input'), skip = ov.querySelector('.sao-ls-skip'), submit = ov.querySelector('#sao-ls-submit'), vv = window.visualViewport;
    ov.classList.add('ss-login'); ov.setAttribute('aria-modal', 'true'); if (reduced) ov.classList.add('calm');
    if (input) {
      input.setAttribute('aria-label', '玩家 ID'); input.setAttribute('enterkeyhint', 'go'); input.setAttribute('autocapitalize', 'characters');
      // 觸控裝置不自動彈出鍵盤，點了欄位才打開。
      if (query('(pointer:coarse)')) {
        input.readOnly = true; input.addEventListener('focus', () => { if (input.readOnly) input.blur(); });
        input.addEventListener('pointerdown', () => { input.readOnly = false; });
      }
    }
    // 欄位空白時補上預設名稱；中文輸入法選字的 Enter 不算送出。
    let sent = false;
    const before = e => {
      const enter = e.type === 'keydown' && e.key === 'Enter' && e.target === input;
      if (enter && (e.isComposing || e.keyCode === 229)) { e.stopPropagation(); return; }
      if (!enter && !(e.type === 'click' && submit && submit.contains(e.target))) return;
      if (input && !input.value.trim()) input.value = DEFAULT_ID;
      if (sent) return; sent = true;
      if (reduced) setTimeout(() => skip?.click(), 1700); // 簡化版：確認完就進場，不跑隧道
    };
    ov.addEventListener('click', before, true); ov.addEventListener('keydown', before, true);
    // 登入期間按鍵不往外傳給遊戲；Esc 等於 SKIP。
    const keys = e => { if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); skip?.click(); } e.stopPropagation(); };
    ov.addEventListener('keydown', keys); ov.addEventListener('keyup', keys);
    const esc = e => { if (e.key === 'Escape' && !ov.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); skip?.click(); } };
    window.addEventListener('keydown', esc, true);
    // 手機鍵盤彈出時，登入框移到看得見的範圍中間。
    const fit = () => { ov.style.setProperty('--vy', vv.offsetTop + vv.height / 2 + 'px'); ov.style.setProperty('--vs', Math.min(1, vv.height / 262)); };
    if (vv) { fit(); vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
    return () => { window.removeEventListener('keydown', esc, true); if (vv) { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); } };
  }

  async function launch() {
    if (state !== 'ready') return; // 只會開一次
    state = root.dataset.state = 'login'; go.disabled = true;
    try { hooks.press?.(); } catch (e) { console.error(e); } // 還在點擊手勢裡：可以在這裡解鎖聲音
    const reduced = !!o.calm?.(), rest = [...document.body.children].filter(e => !e.inert), slow = setTimeout(() => { warn.textContent = '正在載入進場動畫…'; }, 500);
    let result = null, undress = () => { }, t0 = 0;
    try {
      const dive = await loadLogin(); clearTimeout(slow); warn.textContent = '';
      if (typeof dive !== 'function') throw new Error('登入模組載不到');
      for (const e of rest) e.inert = true;
      t0 = setTimeout(() => { covered = true; }, 480);
      const run = dive({ floorNumber: o.floor, floorTitle: o.title, floorSubtitle: `FLOOR ${String(o.floor).padStart(3, '0')} // ${o.subtitle}`, playerId: player, allowCustomId: true, muted: !!o.muted?.() });
      undress = dress(reduced); result = await run;
    } catch (e) { console.error('[start-screen] login', e); document.querySelector('.sao-ls-overlay')?.remove(); }
    clearTimeout(slow); clearTimeout(t0); undress(); for (const e of rest) e.inert = false; covered = false;
    // 動畫開不了就說出來，不要默默進遊戲。再按一次還是不行才直接進場。
    if (!result && !broken) {
      broken = true; if (!given()) mod = fetchLogin(true); state = root.dataset.state = 'ready'; go.disabled = false; go.focus();
      warn.textContent = '進場動畫沒有載入成功。重新整理可以再試，再按一次 LINK START 會直接進遊戲'; return;
    }
    result ||= { playerId: player, skipped: true };
    player = result.playerId || DEFAULT_ID; state = root.dataset.state = 'done'; root.hidden = true;
    const cv = o.canvas; if (cv && !reduced) { cv.classList.add('ss-reveal'); setTimeout(() => cv.classList.remove('ss-reveal'), 1200); }
    try { await hooks.enter?.({ playerId: player, skipped: !!result.skipped, choice }); }
    finally { if (cv) { if (!cv.hasAttribute('tabindex')) cv.tabIndex = -1; cv.focus({ preventScroll: true }); } }
  }
  go.onclick = launch;
  window.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.repeat || state !== 'ready' || o.blocked?.()) return;
    if (document.activeElement && document.activeElement !== document.body && document.activeElement !== o.canvas) return;
    e.preventDefault(); launch();
  });

  const screen = {
    el: root,
    get state() { return state; },
    get covered() { return covered; }, // 登入畫面蓋滿時為 true，樓層可以先停畫 3D
    get playerId() { return player; },
    on(name, fn) { hooks[name] = fn; if (corner[name]) corner[name].disabled = false; return screen; },
    progress(v, text) { const p = Math.max(0, Math.min(1, v)); bar.style.transform = `scaleX(${p})`; load.setAttribute('aria-valuenow', Math.round(p * 100)); if (text) loadT.textContent = text; },
    // resume：有存檔時給一行說明（例如「Lv 45」），會多出「繼續旅程／從頭開始」
    ready({ resume = null } = {}) {
      if (state !== 'load') return; state = root.dataset.state = 'ready'; load.hidden = true; go.disabled = false;
      if (resume != null) { save.hidden = false; if (resume) bGo.textContent = '繼續旅程　' + resume; }
      pick(resume != null ? 'resume' : 'new');
    },
    launch,
    fail(title, lines) {
      state = root.dataset.state = 'fail'; const box = el('div', 'ss-err'), ol = el('ol'); for (const t of lines) ol.append(el('li', '', t));
      box.setAttribute('role', 'alert'); box.append(el('h2', '', title), ol); root.replaceChildren(box);
    },
  };
  root.__screen = screen;
  return screen;
}
