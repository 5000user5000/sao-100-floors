// Fingers in the town: the shared joystick (S36), one button for whatever is near, and a menu that folds the panels away.
// CSS in index.html shows them on touch screens only; keys and mouse are left as they were.
import { joystick } from '../../shared/status-hud/frame.js';
import { watchOrientation } from '../../shared/phone/orient.js';
import { stopZoom } from '../../shared/phone/zoom.js';
import { playWhenSilent } from '../../shared/phone/sound.js';

const AXES = { 'move.right': ['x', 1], 'move.left': ['x', -1], 'move.forward': ['y', 1], 'move.back': ['y', -1] };

/** What the button says: the label without its remarks in brackets. */
export const shortLabel = (label) => label.replace(/（[^）]*）/g, '').replace(/[「」]/g, '');

export function createTouch({ enabled, use }) {
  const $ = (id) => document.getElementById(id), button = $('use'), menu = $('hud-toggle'), thumb = { x: 0, y: 0 };
  joystick($('stick'), ({ id, phase, value }) => { const [axis, sign] = AXES[id], n = phase === 'start' ? value : 0; if (n || thumb[axis] * sign > 0) thumb[axis] = n * sign; }, 36, enabled);
  button.addEventListener('click', use);
  const open = (on) => { document.body.classList.toggle('hud-open', on); menu.setAttribute('aria-expanded', on); menu.textContent = on ? '關閉' : '選單'; };
  menu.addEventListener('click', () => open(!document.body.classList.contains('hud-open')));
  $('teleport-btns').addEventListener('click', (e) => { if (e.target.closest('button')) open(false); });
  if (matchMedia('(pointer: coarse)').matches) { watchOrientation(); stopZoom(); playWhenSilent(); }
  return {
    thumb,
    /** Pushed nearly all the way: runs, as on the road and in the spire. */
    get running() { return Math.hypot(thumb.x, thumb.y) > 0.8; },
    /** The thing near the player, or null; `busy` while someone talks. */
    show(target, busy) { document.body.classList.toggle('talking', busy); button.hidden = !target || busy; if (target) { const text = shortLabel(target.label); if (button.textContent !== text) button.textContent = text; } }
  };
}
