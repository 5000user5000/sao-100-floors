// The traveller: shared Kirito rig behind this floor's own hero interface · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { loadKiritoAvatar } from '../../shared/avatar/kirito-rig.js';
import { canvasMap } from './materials.js';

export async function traveler(scene) {
  const body = new T.Group();
  scene.add(body);
  const avatar = await loadKiritoAvatar({ form: 'combat', weaponPreset: 'straight_sword', offhandPreset: null, frustumCulled: false });
  if (!avatar) throw new Error('The shared avatar could not be loaded.');
  // The rig looks along +Z. This floor walks towards -Z.
  avatar.group.rotation.y = Math.PI;
  body.add(avatar.group);
  const contact = new T.Mesh(new T.PlaneGeometry(1.3, 1.1), new T.MeshBasicMaterial({
    map: canvasMap(64, g => {
      const shade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      shade.addColorStop(0, '#0b0709b8');
      shade.addColorStop(1, '#0b070900');
      g.fillStyle = shade;
      g.fillRect(0, 0, 64, 64);
    }), transparent: true, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.035;
  contact.renderOrder = 1;
  body.add(contact);
  const blade = new T.Line3();
  let form = 'combat', stride = 0;
  return {
    body, blade, avatar,
    play: (clip, options) => avatar.playAction(clip, options),
    calm() { avatar.setEmote(null); },
    // Outside a fight the sword is sheathed, except near something that may get up.
    form(next) {
      if (next === form) return;
      form = next;
      avatar.setForm(next);
    },
    freeze(seconds) { avatar.triggerHitstop(seconds); },
    walk(dt, metresPerSecond) {
      stride += metresPerSecond * dt;
      // Rig speeds: 0.35 strolls, 0.72 runs, 1.15 sprints.
      const v = metresPerSecond;
      const speed = v < 0.15 ? 0 : v < 3 ? 0.2 + v * 0.07 : v < 5.4 ? 0.52 + (v - 3) * 0.12 : 1.05;
      avatar.update(dt, { speed, walkPhase: stride * 2.6, grounded: true });
      const segment = avatar.getBladeWorldSegment('right', blade.start, blade.end);
      if (!segment) { blade.start.copy(body.position).y += 1; blade.end.copy(blade.start); }
    },
    dispose() { avatar.dispose(); },
  };
}
