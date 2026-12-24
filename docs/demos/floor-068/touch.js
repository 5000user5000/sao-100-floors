// Fingers, through the tower's shared touch HUD and action bridge · MIT · AI-assisted · @5000user5000
import { createTouchHud } from '../../shared/aincrad-hud/hud.js';
import { createActionBridge } from '../../shared/aincrad-hud/action-bridge.js';
import { t } from './words.js';

const walk = { 'move.forward': 'KeyW', 'move.left': 'KeyA', 'move.back': 'KeyS', 'move.right': 'KeyD' };
const blows = { 'combat.attack': 'cut', 'combat.skill': 'heavy', 'combat.burst': 'parry', 'combat.lock': 'lock', 'item.loaf': 'eat', 'item.use': 'item', 'item.bell': 'bell', 'item.lamp': 'lamp' };
const label = (zh, english) => [t(zh, english), ''];

// What each shared action means here. No DOM, so the tests can press the buttons.
export function adapter({ keys, pick, act, look, show, stop }) {
  return {
    dispatch(e) {
      if (walk[e.id]) { keys[e.phase === 'start' ? 'add' : 'delete'](walk[e.id]); return 'accepted'; }
      if (e.id === 'move.sprint') { // A tap dodges at once. Keep holding and it becomes a run.
        if (e.phase === 'tap') return act('evade') ? 'accepted' : 'rejected';
        keys[e.phase === 'hold' ? 'add' : 'delete']('ShiftLeft');
        return 'accepted';
      }
      if (e.id === 'camera.look') { look(e.dx * 1.4, e.dy * 1.4); return 'accepted'; }
      if (e.id === 'world.interact') return pick.dispatch(e);
      if (blows[e.id]) return act(blows[e.id]) ? 'accepted' : 'rejected';
      if (e.id === 'ui.wheel') return 'accepted';
      const page = { 'ui.back': undefined, 'ui.inventory': 'storage', 'ui.map': 'map' };
      if (e.id in page) { show(page[e.id]); return 'accepted'; }
      return 'unsupported'; // Nobody jumps in Dolvarren.
    },
    reset: stop,
  };
}

export function touchControls(options) {
  const { pick, storage } = options;
  const bridge = createActionBridge(adapter(options), { scheme: 'b' });
  const pad = createTouchHud({ bridge, storage });
  pad.showMinimap(false);
  pad.setSkills([{ id: 'heavy', label: label('重擊', 'Heavy') }, { id: 'parry', label: label('格開', 'Parry'), icon: 'spark' }]);
  pad.setWheel([
    { dir: 'up', id: 'combat.lock', label: label('鎖定', 'Lock') }, { dir: 'down', id: 'item.use', label: label('道具', 'Item') },
    { dir: 'left', id: 'item.bell', label: label('喚名鈴', 'Bell') }, { dir: 'right', id: 'item.lamp', label: label('提燈', 'Lamp') },
  ]);
  let clear;
  const offer = item => { clear?.(); clear = item ? pad.registerInteract({ id: item.id, label: [item.prompt, ''], icon: 'hand' }) : null; };
  const quiet = pick.onChange(offer);
  offer(pick.current);
  let hp = '';
  return {
    pad, bridge,
    render(player, at) {
      // A shoulder view can put the hero over the movement thumb. Reserve that side in portrait.
      if (at) pad.setAnchor(innerHeight > innerWidth ? innerWidth / 2 : at.x * innerWidth, at.y * innerHeight);
      const now = Math.ceil(player.hp) + '/' + player.max;
      if (now !== hp) { hp = now; pad.setHp(Math.ceil(player.hp), player.max); }
    },
    reset: () => pad.reset('scene'),
    destroy() { quiet?.(); clear?.(); pad.destroy(); },
  };
}
