// Hands on the keys, the mouse, or the glass · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { touchControls } from './touch.js';

const editing = target => target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select'));
export const bindings = { KeyJ: 'cut', KeyK: 'heavy', Space: 'evade', KeyL: 'parry', KeyC: 'eat', KeyR: 'item', KeyB: 'bell', KeyG: 'lamp', Tab: 'lock' };

export function createControl({ canvas, signal, pick, act, look, zoom, page, isPage, skip, interact, wake, held, inFight, talking, storage }) {
  const keys = new Set(), on = (target, name, handler, options) => target.addEventListener(name, handler, { signal, ...options });
  let fingers = null, clearing = false, charge = 0, lastPress = null;
  function stop() {
    keys.clear(); lastPress = null; clearTimeout(charge); charge = 0;
    if (clearing) return;
    clearing = true; fingers?.reset(); clearing = false; // Letting go of the touch HUD calls back here.
  }
  function release() { if (document.pointerLockElement === canvas) document.exitPointerLock(); }
  on(window, 'blur', stop); on(document, 'visibilitychange', stop);
  on(document, 'pointerlockchange', () => { if (document.pointerLockElement !== canvas) stop(); });
  on(canvas, 'blur', stop);
  on(window, 'keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || editing(document.activeElement) || e.composedPath().some(editing) || document.querySelector('.sao-ls-overlay')) return;
    if (talking()) return;
    const wanted = { KeyM: 'map', KeyI: 'storage' }[e.code];
    if (isPage()) {
      if (wanted && !e.repeat) page(wanted);
      return; // Native dialog navigation and Escape.
    }
    if (document.activeElement !== canvas || !document.hasFocus()) return;
    if (skip()) return;
    if (wanted && !e.repeat) { page(wanted); return; }
    if (e.code === 'Escape') { e.preventDefault(); page(); return; } // Or the same press closes it again.
    if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    if (e.code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return;
    wake(); keys.add(e.code);
    // A short press may already be released by the next simulation step.
    lastPress = e.code;
    if (e.code === 'KeyE') interact();
    if (bindings[e.code]) act(bindings[e.code]);
  });
  on(window, 'keyup', e => keys.delete(e.code));

  const drag = new T.Vector2(), press = new T.Vector2();
  on(canvas, 'contextmenu', e => e.preventDefault());
  on(canvas, 'pointerdown', e => {
    canvas.focus({ preventScroll: true });
    wake(); if (skip()) return;
    if (e.button === 1) { e.preventDefault(); act('lock'); return; }
    if (e.button === 2) { act('parry'); return; }
    if (e.button !== 0) return;
    // Let go early for a cut. Keep holding and it becomes the heavy blow.
    if (document.pointerLockElement === canvas) { clearTimeout(charge); charge = setTimeout(() => { charge = 0; act('heavy'); }, 200); return; }
    drag.set(e.clientX, e.clientY); press.copy(drag); canvas.setPointerCapture(e.pointerId);
  });
  on(window, 'pointerup', e => { if (e.button !== 0 || !charge) return; clearTimeout(charge); charge = 0; act('cut'); });
  on(canvas, 'pointerup', e => {
    if (e.button !== 0 || !canvas.hasPointerCapture(e.pointerId) || press.distanceToSquared(drag) > 36 || held() || e.pointerType === 'touch') return;
    if (inFight()) act('cut');
    canvas.requestPointerLock?.()?.catch?.(() => {}); // Dragging still works if this is refused.
  });
  // A quick flick along the lock changes which foe you are watching.
  let flick = 0, flicked = 0;
  on(document, 'mousemove', e => {
    if (document.pointerLockElement !== canvas) return; look(e.movementX, e.movementY);
    flick = flick * 0.8 + e.movementX; const now = performance.now(); if (Math.abs(flick) > 120 && now - flicked > 420) { flicked = now; act(flick > 0 ? 'next' : 'last'); flick = 0; }
  });
  on(canvas, 'pointermove', e => { if (!canvas.hasPointerCapture(e.pointerId) || document.pointerLockElement === canvas) return; look((e.clientX - drag.x) * 1.4, (e.clientY - drag.y) * 1.4); drag.set(e.clientX, e.clientY); });
  on(canvas, 'wheel', e => zoom(e.deltaY * 0.004), { passive: true });

  // The shared touch HUD covers the whole view, so it is only there while fingers are what you play with.
  function useTouch(wanted) {
    if (wanted && !fingers) fingers = touchControls({ keys, pick, act, look, show: page, stop, storage });
    if (wanted) document.documentElement.dataset.hud = 'shared'; else delete document.documentElement.dataset.hud;
    if (fingers) fingers.pad.el.hidden = !wanted;
    (wanted ? fingers.pad.el : document.body).append(document.getElementById('breath')); // Under whichever health bar is showing.
  }
  useTouch(matchMedia('(pointer: coarse)').matches);
  on(window, 'pointerdown', e => {
    if (e.pointerType === 'touch' ? !fingers || fingers.pad.el.hidden : e.pointerType === 'mouse' && fingers && !fingers.pad.el.hidden && !fingers.pad.editing) useTouch(e.pointerType === 'touch');
    if (e.pointerType === 'touch') wake();
  }, { capture: true });

  const down = (a, b) => keys.has(a) || keys.has(b);
  const direction = (key, arrow) => Number(down(key, arrow) || lastPress === key || lastPress === arrow);
  return {
    keys, stop, release, get fingers() { return fingers; },
    // Which way the player leans, before the camera has its say.
    readLean() {
      const x = direction('KeyD', 'ArrowRight') - direction('KeyA', 'ArrowLeft');
      const z = direction('KeyS', 'ArrowDown') - direction('KeyW', 'ArrowUp');
      lastPress = null;
      return { x, z };
    },
    get run() { return down('ShiftLeft', 'ShiftRight'); },
    dispose() { stop(); release(); fingers?.destroy(); },
  };
}
