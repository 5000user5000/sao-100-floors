// 共用動作橋接器（依 #355「共用動作事件對照表 v0.1 · Draft」）。
// HUD 與鍵鼠只呼叫 bridge.send(訊息)；橋接器把來源轉成動作，再同步呼叫 adapter.dispatch。
// 樓層只實作 adapter：dispatch({id, phase, time, ...}) → 'accepted'|'rejected'|'unsupported'，以及 reset(reason)。
// 沒有 cancel 階段：整體中斷用 {type:'reset'} → adapter.reset(reason)。

const DIRS = ['move.forward', 'move.left', 'move.back', 'move.right'];   // 送出順序
const KEY_DIR = { KeyW:'move.forward', KeyA:'move.left', KeyS:'move.back', KeyD:'move.right' };
const AXIS = Math.sin(Math.PI / 8);

/**
 * @param {{dispatch:(e:object)=>string, reset:(reason:string)=>void}} adapter
 * @param {{scheme?:'a'|'b', holdMs?:number, deadzone?:number}} [opt]
 */
export function createActionBridge(adapter, opt = {}) {
  let scheme = opt.scheme === 'a' ? 'a' : 'b';
  const holdMs = opt.holdMs ?? 180;
  const dead = opt.deadzone ?? .18;
  const listeners = new Set();

  // 每個 pointerId／鍵碼只持有一個角色。
  const touches = new Map();          // pointerId -> {role, ...}
  const keys = new Set();             // 目前按住、由橋接器處理的鍵碼
  // 移動：每個方向有哪些來源；只有受理的 start 才會送 stop。
  const dirSources = Object.fromEntries(DIRS.map(d => [d, new Set()]));
  const dirStarted = Object.fromEntries(DIRS.map(d => [d, false]));
  // 互動：只認第一個來源。
  let interactOwner = null;
  // 閃避／疾跑：首按到最後放開共用一次計時。
  const sprint = { sources:new Set(), t0:0, holdSent:false, holdAccepted:false };

  function dispatch(evt) {
    let result;
    try { result = adapter.dispatch(evt); } catch (err) { console.error(err); result = 'rejected'; }
    if (result !== 'accepted' && result !== 'rejected') result = 'unsupported';
    for (const fn of listeners) fn(evt, result);
    return result;
  }

  // ---------- 移動（八向，數位） ----------
  function stickDirs(x, y) {
    // x 右正、y 下正，已各自除以半徑並夾在 [-1,1]。
    const len = Math.hypot(x, y);
    const out = new Set();
    if (len <= dead) return out;
    const nx = x / len, ny = y / len;
    if (nx >= AXIS) out.add('move.right');
    if (nx <= -AXIS) out.add('move.left');
    if (ny >= AXIS) out.add('move.back');
    if (ny <= -AXIS) out.add('move.forward');
    return out;
  }
  function setMoveSource(src, wanted, time) {
    const stops = [], starts = [];
    for (const d of DIRS) {
      const has = dirSources[d].has(src), want = wanted.has(d);
      if (has && !want) { dirSources[d].delete(src); if (!dirSources[d].size) stops.push(d); }
      if (!has && want) { if (!dirSources[d].size) starts.push(d); dirSources[d].add(src); }
    }
    let last;
    for (const d of stops) if (dirStarted[d]) { dirStarted[d] = false; last = dispatch({ id:d, phase:'stop', time }); }
    for (const d of starts) { last = dispatch({ id:d, phase:'start', time }); dirStarted[d] = last === 'accepted'; }
    return last;
  }

  // ---------- 閃避／疾跑 ----------
  function sprintPress(src, time) {
    if (sprint.sources.has(src)) return;
    const first = !sprint.sources.size;
    sprint.sources.add(src);
    if (!first) return;
    Object.assign(sprint, { t0:time, holdSent:false, holdAccepted:false });
    if (scheme === 'b') return dispatch({ id:'move.sprint', phase:'tap', time });
  }
  // hold 附三個數字，判定門檻和實際派送延遲分開記錄：
  // thresholdMs＝判定門檻（holdMs）；graceMs＝這次為了等晚到的放開事件多等的時間；
  // heldMs＝送出當下距按下的時間（≥ thresholdMs，超過門檻的部分＝派送延遲）。
  function sprintHold(time, grace = 0) {
    sprint.holdSent = true;
    const r = dispatch({ id:'move.sprint', phase:'hold', time, heldMs:Math.round(time - sprint.t0), thresholdMs:holdMs, graceMs:Math.round(grace) });
    sprint.holdAccepted = r === 'accepted';
    return r;
  }
  function sprintRelease(src, time, cancelled) {
    if (!sprint.sources.delete(src) || sprint.sources.size) return;
    let r;
    if (!cancelled) {
      if (!sprint.holdSent && time - sprint.t0 >= holdMs) r = sprintHold(time);   // 放開時才發現已達門檻：先補 hold
      if (!sprint.holdSent && scheme === 'a') r = dispatch({ id:'move.sprint', phase:'tap', time });
    }
    if (sprint.holdAccepted) r = dispatch({ id:'move.sprint', phase:'stop', time });
    sprint.holdSent = sprint.holdAccepted = false;
    return r;
  }

  // ---------- 跳躍：多來源共用 start/stop（觸控鍵與 Space） ----------
  // RFC-0004 `move.jump`：按下送 start，所有來源放開才送 stop（只在 start 被受理時）。
  // 用持續操作而非單次 fire，讓支援飛行的樓層可以「按住上升」。
  const jump = { sources:new Set(), accepted:false };
  function jumpPress(src, time) {
    const first = !jump.sources.size;
    jump.sources.add(src);
    if (!first) return;
    const r = dispatch({ id:'move.jump', phase:'start', time });
    jump.accepted = r === 'accepted';
    return r;
  }
  function jumpRelease(src, time) {
    if (!jump.sources.delete(src) || jump.sources.size) return;
    const was = jump.accepted;
    jump.accepted = false;
    if (was) return dispatch({ id:'move.jump', phase:'stop', time });
  }

  // ---------- 釋放單一來源 ----------
  function releaseTouch(pointerId, time, cancelled) {
    const t = touches.get(pointerId);
    if (!t) return;
    touches.delete(pointerId);
    if (t.role === 'stick') return setMoveSource('p' + pointerId, new Set(), time);
    if (t.role === 'sprint') return sprintRelease('p' + pointerId, time, cancelled || t.dead);
    if (t.role === 'jump') return jumpRelease('p' + pointerId, time);
    if (t.role === 'interact') {
      if (interactOwner !== 'p' + pointerId) return;
      interactOwner = null;
      if (!cancelled && !t.dead) return dispatch({ id:'world.interact', phase:'fire', time, target:t.target });
    }
    // look：清除基準，不送 stop。button：已在按下時送出。
  }

  function send(msg) {
    const time = msg.time ?? performance.now();
    switch (msg.type) {
      case 'touchstart': {
        if (touches.has(msg.pointerId)) releaseTouch(msg.pointerId, time, true);
        const t = { role:msg.role, x:msg.x, y:msg.y, target:msg.target };
        touches.set(msg.pointerId, t);
        const src = 'p' + msg.pointerId;
        if (msg.role === 'stick') return setMoveSource(src, stickDirs(msg.x, msg.y), time);
        if (msg.role === 'sprint') return sprintPress(src, time);
        if (msg.role === 'jump') return jumpPress(src, time);
        if (msg.role === 'interact') { if (interactOwner) t.dead = true; else interactOwner = src; return; }
        if (msg.role === 'button') return dispatch({ id:msg.id, phase:'fire', time, ...(msg.detail || {}) });
        return;   // look：只記起點
      }
      case 'touchmove': {
        const t = touches.get(msg.pointerId);
        if (!t) return;
        if (msg.inside === false && !t.dead && t.role !== 'jump') {   // 跳躍按住中滑出不中斷（放開才停）
          t.dead = true;                                       // 滑出即作廢，滑回不復活
          if (t.role === 'sprint') return sprintRelease('p' + msg.pointerId, time, true);
          if (t.role === 'interact' && interactOwner === 'p' + msg.pointerId) interactOwner = null;
          return;
        }
        if (t.role === 'stick') return setMoveSource('p' + msg.pointerId, stickDirs(msg.x, msg.y), time);
        if (t.role === 'look') {
          const dx = msg.x - t.x, dy = msg.y - t.y;
          t.x = msg.x; t.y = msg.y;
          if (dx || dy) return dispatch({ id:'camera.look', phase:'fire', time, dx, dy });
        }
        return;
      }
      case 'touchend': return releaseTouch(msg.pointerId, time, false);
      case 'touchcancel': return releaseTouch(msg.pointerId, time, true);
      case 'mousemove':
        if (msg.dx || msg.dy) return dispatch({ id:'camera.look', phase:'fire', time, dx:msg.dx, dy:msg.dy });
        return;
      case 'keydown': {
        if (msg.repeat || keys.has(msg.code)) return;
        const d = KEY_DIR[msg.code];
        if (d) { keys.add(msg.code); return setMoveSource('k' + msg.code, new Set([d]), time); }
        if (msg.code === 'ShiftLeft' || msg.code === 'Mouse2') { keys.add(msg.code); return sprintPress('k' + msg.code, time); }
        if (msg.code === 'Space') { keys.add(msg.code); return jumpPress('kSpace', time); }
        if (msg.code === 'Escape') return dispatch({ id:'ui.back', phase:'fire', time });   // RFC-0004：Esc
        if (msg.code === 'KeyF') {
          keys.add(msg.code);
          if (interactOwner) return;
          interactOwner = 'kKeyF';
          return dispatch({ id:'world.interact', phase:'fire', time, target:msg.target });   // F 立即送一次
        }
        return;
      }
      case 'keyup':
      case 'cancel': {
        if (!keys.delete(msg.code)) return;
        const cancelled = msg.type === 'cancel';
        if (KEY_DIR[msg.code]) return setMoveSource('k' + msg.code, new Set(), time);
        if (msg.code === 'ShiftLeft' || msg.code === 'Mouse2') return sprintRelease('k' + msg.code, time, cancelled);
        if (msg.code === 'Space') return jumpRelease('kSpace', time);
        if (msg.code === 'KeyF' && interactOwner === 'kKeyF') interactOwner = null;
        return;
      }
      case 'fire': return dispatch({ id:msg.id, phase:'fire', time, ...(msg.detail || {}) });
      // HUD 自己管理生命週期的持續操作（例如輪盤 ui.wheel）：直接轉送 start／stop。
      case 'phase': return dispatch({ id:msg.id, phase:msg.phase, time, ...(msg.detail || {}) });
      case 'tick':
        // grace：觸控端回報的事件送達延遲。手指可能已在 180 ms 前放開、只是放開事件還沒送到；
        // 多等這段時間再送 hold，短長按仍只依事件時間戳判定（放開時已達門檻會先補 hold）。
        if (!sprint.sources.size || sprint.holdSent) return;
        {
          // grace 只等觸控來源：只有鍵盤（Shift）按著時，觸控延遲再高也不延後 hold。
          const grace = [...sprint.sources].some(src => src[0] === 'p') ? (msg.grace || 0) : 0;
          if (time - sprint.t0 >= holdMs + grace) return sprintHold(time, grace);
        }
        return;
      case 'reset': {
        // 清空所有來源，不派送 stop；樓層自行結算到重設當下。
        touches.clear(); keys.clear();
        for (const d of DIRS) { dirSources[d].clear(); dirStarted[d] = false; }
        interactOwner = null;
        sprint.sources.clear(); sprint.holdSent = sprint.holdAccepted = false;
        jump.sources.clear(); jump.accepted = false;
        for (const fn of listeners) fn({ type:'reset', reason:msg.reason, time }, null);
        adapter.reset(msg.reason);
        return;
      }
    }
  }
  return {
    send,
    get scheme() { return scheme; },
    setScheme(s) { scheme = s === 'a' ? 'a' : 'b'; },
    /** 每次派送或重設後呼叫 fn(evt, result)，供除錯紀錄使用。 */
    onDispatch(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** 目前有來源的移動方向（供自動檢查）。 */
    activeMoves() { return DIRS.filter(d => dirSources[d].size); },
    holds(pointerId) { return touches.has(pointerId); },
    holdMs,
  };
}

/** 遊戲鍵：bindKeyboard 會攔截（preventDefault）並送給橋接器的按鍵。 */
const GAME_KEYS = ['KeyW','KeyA','KeyS','KeyD','KeyF','ShiftLeft','Space'];
// RFC-0004「同鍵與輸入優先順序」第 2 點（焦點）把控制項分成兩類：
// 文字輸入類（表單、聊天、改鍵）由控制項獨占：遊戲鍵與全域選單鍵都停用，並放開按著的鍵。
const TEXT_SEL = [
  'textarea', 'select', 'iframe', '[contenteditable]:not([contenteditable="false"])',
  'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="image"]):not([type="color"]):not([type="file"])',
  ...['textbox','searchbox','combobox','slider','spinbutton','listbox'].map(r => `[role="${r}"]`),
].join(',');
// 場景內的非模態按鈕類：取焦不打斷移動，只把 Space、Enter、Tab（和方向鍵）留給控制項自己。
const BUTTON_SEL = [
  'button', 'a[href]', 'summary', 'input[type="button"]', 'input[type="submit"]', 'input[type="reset"]',
  'input[type="checkbox"]', 'input[type="radio"]', 'input[type="image"]', 'input[type="color"]', 'input[type="file"]',
  ...['button','link','menuitem','menuitemcheckbox','menuitemradio','tab','checkbox','radio','switch','option','treeitem','gridcell']
    .map(r => `[role="${r}"]`),
].join(',');
const BUTTON_KEYS = ['Space','Enter','NumpadEnter','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
const asEl = n => (n && n.nodeType === 1 ? n : null);
const isText = n => !!(asEl(n) && (n.isContentEditable || n.closest(TEXT_SEL)));
const isButton = n => !!(asEl(n) && n.closest(BUTTON_SEL));

/**
 * 桌面試用：把鍵盤（WASD、F、左 Shift、Space、Esc）接到橋接器。回傳解除函式。
 * 依 RFC-0004「同鍵與輸入優先順序」第 2 點（焦點）：
 * - 輸入法組字中（isComposing 或 keyCode 229）、焦點在文字輸入類控制項
 *   （文字型 input、textarea、select、contenteditable、role=textbox／combobox／slider 等），或 `isEnabled()` 回 false
 *   （模態面板、HUD 編輯模式）：完全不處理（不 preventDefault、不送動作，全域選單鍵 Esc 也不送），並放開按著的遊戲鍵。
 * - 瀏覽器組合鍵（Ctrl／Meta／Alt＋鍵）：不攔截、不送動作，已按住的移動保留（第 4、6 點）。
 *   本函式沒有走跑切換（左 Ctrl），所以沒有需要取消的切換。
 *   模態面板自己的 Esc（例如 HUD 編輯模式的「完成」）由面板處理。
 * - 焦點在場景內的非模態按鈕類（button、a[href]、summary、role=button／menuitem／tab 等）：不打斷移動，
 *   WASD 等照常；只有 Space、Enter、Tab 與方向鍵留給控制項，不攔截、不送遊戲動作。
 * 焦點移到文字輸入類或視窗失焦時，放開所有仍按著的遊戲鍵（送 `cancel`），避免卡鍵。
 * 停用（`isEnabled()` 回 false）時不等下一個按鍵：
 * - 回傳的函式帶 `release()`：模態面板開啟時呼叫，立刻取消鍵盤持有的來源（含左 Shift 的長按計時），之後不會再送 tap／hold；
 * - 沒呼叫 `release()` 的面板，有鍵按著時每幀檢查一次 `isEnabled()`，下一幀內取消；
 * - 停用期間放開的鍵一律送 `cancel`，不送 `keyup`。
 * 只取消鍵盤自己的來源，觸控來源（例如同時按著的觸控閃避鍵）保留。
 */
export function bindKeyboard(bridge, { getInteractTarget, isEnabled } = {}) {
  const held = new Set();                          // 由這裡送出 keydown、還沒放開的遊戲鍵
  const releaseAll = time => {
    const t = time ?? performance.now();
    for (const code of [...held]) { held.delete(code); bridge.send({ type:'cancel', code, time:t }); }
  };
  // 組字、文字輸入類焦點、模態面板：控制項獨占鍵盤，放開按著的遊戲鍵。
  const exclusive = e => e.isComposing || e.keyCode === 229
    || isText(e.target) || isText(document.activeElement) || (isEnabled && !isEnabled());
  const down = e => {
    if (exclusive(e)) { if (held.size) releaseAll(e.timeStamp); return; }
    // 瀏覽器組合鍵（Ctrl／Meta／Alt＋鍵）：交給瀏覽器，不攔截、不送動作，但已按住的移動保留
    // （RFC-0004 第 4 點按左 Alt 保留水平移動、第 6 點 Ctrl 加新鍵不停步）。
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (BUTTON_KEYS.includes(e.code) && (isButton(e.target) || isButton(document.activeElement))) return;   // 留給按鈕
    if (e.code === 'Escape') { bridge.send({ type:'keydown', code:e.code, repeat:e.repeat, time:e.timeStamp }); return; }
    if (!GAME_KEYS.includes(e.code)) return;
    e.preventDefault();
    held.add(e.code);
    arm();
    bridge.send({ type:'keydown', code:e.code, repeat:e.repeat, time:e.timeStamp, target:e.code === 'KeyF' ? getInteractTarget?.() : undefined });
  };
  const disabled = () => !!(isEnabled && !isEnabled());
  const up = e => {
    if (!held.delete(e.code)) return;              // 只放開自己按下的鍵
    // 停用期間放開＝取消：不補 tap，也不補放開時才發現已達門檻的 hold。
    bridge.send({ type:disabled() ? 'cancel' : 'keyup', code:e.code, time:e.timeStamp });
  };
  // 有鍵按著時每幀看一次是否停用，停用就主動取消（不等下一個按鍵，避免長按計時先送 hold）。
  let watch = 0;
  const check = () => {
    watch = 0;
    if (!held.size) return;
    if (disabled()) { releaseAll(); return; }
    watch = requestAnimationFrame(check);
  };
  const arm = () => { if (!watch && held.size && isEnabled) watch = requestAnimationFrame(check); };
  const onFocus = e => { if (held.size && isText(e.target)) releaseAll(e.timeStamp); };
  const onBlur = () => { if (held.size) releaseAll(); };
  addEventListener('keydown', down);
  addEventListener('keyup', up);
  addEventListener('focusin', onFocus);
  addEventListener('blur', onBlur);
  const unbind = () => {
    releaseAll();
    if (watch) { cancelAnimationFrame(watch); watch = 0; }
    removeEventListener('keydown', down); removeEventListener('keyup', up);
    removeEventListener('focusin', onFocus); removeEventListener('blur', onBlur);
  };
  /** 模態面板開啟時呼叫：立刻取消鍵盤持有的所有來源（送 `cancel`）。 */
  unbind.release = time => releaseAll(time);
  return unbind;
}
