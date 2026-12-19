// SPDX-License-Identifier: MIT
// ai_assisted: true · human_reviewed: false
import {createSettings} from './settings.mjs';

const owners = new WeakSet();
const horizontal = new Set(['move.forward','move.left','move.back','move.right']);
const outcomes = new Set(['accepted','rejected','unsupported']);

// The caller owns scene readiness, visible hints, hit windows and resource costs.
export function mountDesktop({
  canvas, adapter, active, snapshot = createSettings().snapshot(),
  scheme = 'a', charged = [], floor, present, onError, now = () => performance.now()
}) {
  const doc = canvas.ownerDocument, win = doc.defaultView;
  if (owners.has(doc)) throw Error('Desktop input already mounted');
  if (!snapshot?.ok || snapshot.preview || !['a','b'].includes(scheme))
    throw Error('Invalid settings or sprint scheme');
  for (const fn of [active, adapter?.dispatch, adapter?.reset, present, onError])
    if (typeof fn !== 'function') throw TypeError('Missing desktop hook');

  const bindings = new Map(), sectors = new Map();
  for (const {id,mode,bindings:keys} of snapshot.table.actions)
    for (const {code,slot} of keys) bindings.set(code,{id,mode,slot});
  for (const {id,slot,skill,aliases} of snapshot.slots)
    for (const code of aliases) bindings.set(code,{id,slot,skill});
  for (const {via,id} of snapshot.table.extensions) sectors.set(via,id);

  const down = new Map(), pending = new Map(), physical = new Set();
  let wheel = false, cursor = false, selection = null, x = 0, y = 0;
  let pace = false, disposed = false, locked = doc.pointerLockElement === canvas;
  const listeners = new AbortController();
  const ready = () => !disposed && !doc.hidden && doc.hasFocus() &&
    (doc.activeElement === canvas || doc.pointerLockElement === canvas && doc.activeElement === doc.body) && active();
  const render = () => present({wheel, cursor, selection, x, y});
  function reset(reason) {
    down.clear(); pending.clear(); physical.clear();
    wheel = cursor = pace = false;
    selection = null; x = y = 0;
    adapter.reset(reason);
    render();
  }
  function dispose(reason = 'dispose') {
    if (disposed) return;
    disposed = true;
    listeners.abort();
    owners.delete(doc);
    reset(reason);
  }
  function guard(fn) {
    return (...args) => {
      if (disposed) return;
      try { return fn(...args); }
      catch (error) {
        try { dispose('fault'); } finally { onError(error); }
      }
    };
  }
  function listen(target,type,fn) {
    target.addEventListener(type,guard(fn),{signal:listeners.signal,passive:false});
  }
  function send({id,slot,skill},phase = 'fire',extra = {}) {
    if (!ready() || (id === 'ui.coop' && floor !== 100)) return false;
    const result = adapter.dispatch({id,phase,time:now(),slot,skill,...extra});
    if (!outcomes.has(result)) throw Error('Invalid result for '+id);
    return result === 'accepted';
  }
  function check() {
    if (ready()) return true;
    if (physical.size || down.size || pending.size || wheel || cursor) reset('inactive');
    return false;
  }
  function advance() {
    if (!check()) return;
    for (const p of pending.values()) {
      const heldMs = now()-p.start;
      if (!p.long && heldMs >= p.limit) {
        p.long = true;
        p.accepted = send(p,'hold',{heldMs});
      }
    }
  }
  // Cancel uncommitted input before entering a UI mode. Keep movement live.
  function interrupt(keepVertical) {
    for (const [code,b] of down) {
      if (horizontal.has(b.id) || keepVertical && ['move.jump','move.drop'].includes(b.id)) continue;
      down.delete(code);
      if (b.started) send(b,'stop',{cancelled:true});
    }
    for (const p of pending.values()) if (p.accepted) send(p,'stop',{cancelled:true});
    pending.clear();
    pace = false;
  }
  function closeWheel(confirm) {
    const id = selection;
    wheel = false; selection = null; x = y = 0;
    down.delete('Tab');
    render();
    if (confirm && id) send({id});
  }
  function press(e,code) {
    if (!check() || e.defaultPrevented) return;
    const target = e.composedPath?.()[0] ?? e.target;
    if (target?.isContentEditable || ['INPUT','TEXTAREA','SELECT','BUTTON','A'].includes(target?.tagName))
      return reset('control');
    if (e.repeat || physical.has(code)) {
      if (physical.has(code) && !e.ctrlKey && !e.altKey && !e.metaKey &&
          (code === 'Space' || (code === 'Tab' && !e.shiftKey))) e.preventDefault();
      return;
    }
    if (e.isComposing || e.keyCode === 229) return reset('composition');
    if (code === 'Tab' && e.shiftKey) return reset('navigation');
    if (code === 'ControlLeft') {
      pace = !wheel && !cursor && !e.metaKey && !e.altKey && !e.shiftKey &&
        [...physical].every(k=>horizontal.has(down.get(k)?.id));
      physical.add(code);
      if (!pace) reset('shortcut');
      return;
    }
    physical.add(code);
    pace = false;
    if (e.metaKey || e.ctrlKey || physical.has('ControlLeft') || physical.has('AltRight') || e.getModifierState?.('AltGraph') ||
        code === 'AltRight' || (e.altKey && !cursor && code !== 'AltLeft')) return;
    if (code === 'Escape' && (locked || doc.pointerLockElement === canvas)) return; // browser owns pointer unlock
    if (cursor && code === 'Escape') { e.preventDefault(); reset('cursor'); return; }
    if (wheel && code === 'Escape') { e.preventDefault(); closeWheel(false); return; }
    if (wheel && sectors.has(code)) {
      e.preventDefault(); selection = sectors.get(code); x = y = 0; render(); return;
    }
    if ((wheel || cursor) && code === 'Space') e.preventDefault();
    if (cursor && !/^Digit[1-4]$/.test(code)) return;
    const b = bindings.get(cursor ? 'AltLeft+'+code : code);
    if (!b || (wheel && !horizontal.has(b.id))) return;
    if (e.shiftKey && ['F1','F2'].includes(code)) return;
    e.preventDefault();
    const {id,mode} = b;
    if (id === 'ui.wheel' || id === 'ui.cursor') {
      interrupt(id === 'ui.cursor');
      if (!check()) return;
      wheel = id === 'ui.wheel'; cursor = !wheel;
      selection = null; x = y = 0;
      down.set(code,b); render(); return;
    }
    if (mode === 'tap-hold') {
      down.set(code,b);
      if (pending.has(id)) return;
      const sprint = id === 'move.sprint';
      const sent = sprint && scheme === 'b';
      pending.set(id,{...b,start:now(),limit:sprint?180:350,sent});
      if (sent) send(b,'tap');
    } else if (mode === 'hold' || id === 'move.jump' || id === 'move.drop' ||
               (mode === 'context' && charged.includes(id))) {
      const item = {...b,started:false};
      down.set(code,item);
      item.started = send(b,'start');
    } else {
      if (id === 'ui.back') reset('escape');
      send(b);
    }
    check();
  }
  function release(e,code) {
    physical.delete(code);
    if (!check()) return;
    const cancelled = (code.startsWith('Mouse') && !locked && e.target !== canvas && e.target !== win) ||
      e.metaKey || e.isComposing || e.getModifierState?.('AltGraph') || (e.ctrlKey && !horizontal.has(down.get(code)?.id));
    if (code === 'ControlLeft') {
      const toggle = pace && !cancelled;
      pace = false;
      if (toggle) send({id:'move.pace'});
      return;
    }
    const b = down.get(code);
    if (!b) return;
    down.delete(code);
    if (b.id === 'ui.wheel') return closeWheel(!cancelled && !e.shiftKey);
    if (b.id === 'ui.cursor') { cursor = false; render(); return; }
    if (b.started) send(b,'stop',{cancelled});
    if (!pending.has(b.id) || [...down.values()].some(other=>other.id===b.id)) return;
    if (!cancelled) advance();
    const p = pending.get(b.id);
    if (!p) return;
    pending.delete(b.id);
    if (p.accepted) send(p,'stop',{cancelled});
    else if (!p.long && !p.sent && !cancelled) send(p,'tap');
  }
  listen(win,'keydown',e=>press(e,e.code));
  listen(win,'keyup',e=>release(e,e.code));
  listen(canvas,'mousedown',e=>press(e,'Mouse'+e.button));
  listen(win,'mouseup',e=>release(e,'Mouse'+e.button));
  listen(canvas,'contextmenu',e=>{ if (check() && !e.ctrlKey && !e.metaKey && !cursor) e.preventDefault(); });
  listen(canvas,'mousemove',e=>{
    if (!check()) return;
    pace = false;
    if (e.ctrlKey || e.metaKey || (e.altKey && !cursor)) return;
    const dx = e.movementX, dy = e.movementY;
    if (cursor || wheel) {
      x += dx; y += dy;
      if (wheel) selection = Math.hypot(x,y)<12 ? null : sectors.get(Math.abs(x)>Math.abs(y)
        ? (x>0?'ArrowRight':'ArrowLeft') : (y>0?'ArrowDown':'ArrowUp'));
      render();
    } else send({id:'camera.look'},'fire',{dx,dy});
  });
  listen(canvas,'mouseleave',()=>{
    if (!locked && (wheel || [...physical].some(k=>k.startsWith('Mouse')))) reset('leave');
  });
  listen(canvas,'wheel',e=>{
    pace = false;
    if (!check() || e.ctrlKey || e.metaKey || e.altKey || cursor || wheel) return;
    if (send({id:'camera.zoom'},'fire',{delta:e.deltaY,unit:e.deltaMode})) e.preventDefault();
  });
  listen(doc,'pointerlockchange',()=>{
    const next = doc.pointerLockElement === canvas;
    if (locked && !next) reset('unlock');
    locked = next;
  });
  listen(canvas,'blur',()=>reset('focus'));
  listen(win,'blur',()=>reset('blur'));
  listen(win,'pagehide',()=>reset('pagehide'));
  listen(win,'compositionstart',()=>reset('composition'));
  listen(canvas,'pointercancel',()=>reset('pointercancel'));
  listen(doc,'visibilitychange',()=>{ if (doc.hidden) reset('hidden'); });
  owners.add(doc);
  return {tick:guard(advance),reset:guard(reset),dispose};
}
