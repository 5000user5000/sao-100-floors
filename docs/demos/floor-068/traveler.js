// The traveller: the shared Kirito rig, standing in this floor's light and gathering its ash · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { loadKiritoAvatar } from '../../shared/avatar/kirito-rig.js';
import { dress } from './cast.js';
import { lighten, byDistance } from './props.js';
import { tries, Trouble } from './borrow.js';

export async function traveler(scene) {
  const body = new T.Group(); scene.add(body);
  const avatar = await tries(async () => {
    const found = await loadKiritoAvatar({ form: 'relaxed', weaponPreset: 'straight_sword', offhandPreset: null, frustumCulled: false });
    if (!found) throw new Trouble('network', 'The shared avatar could not be loaded.', true); return found;
  });
  // The rig looks along +Z. This floor walks towards -Z.
  avatar.group.rotation.y = Math.PI; body.add(avatar.group);
  // The water and the moon see a lighter traveller than the eye does.
  const skins = [], rest = []; avatar.group.traverse(o => { if (o.isMesh) (o.isSkinnedMesh ? skins : rest).push(o); }); await lighten('traveler', skins, ['traveler_far', 'traveler_dot']); await Promise.all(rest.filter(o => !o.parent?.name.startsWith('Scabbard')).map(o => lighten('traveler_sword', [o], ['traveler_sword_far']))); [...skins, ...rest].forEach(o => byDistance(o));
  const coats = [], worn = new Map();
  const scale = avatar.model?.scale?.x ?? 1;
  function coat() { // Weapons may be swapped later, so this can be called again.
    avatar.group.traverse(o => {
      if (!o.isMesh || o.material?.userData?.coat) return;
      const own = m => { if (!worn.has(m)) { const d = dress(m, { body: o.isSkinnedMesh ? scale : 1 }); worn.set(m, d); coats.push(d.userData.coat); } return worn.get(m); };
      o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material); o.castShadow = o.receiveShadow = true;
    });
  }
  coat();
  const mass = { pos: body.position, radius: 0.32, tall: 1.72, vy: 0, air: false, peak: 0, on: null, mover: null };
  const blade = new T.Line3(); let form = 'relaxed', stride = 0, hanging = '', wear = { ash: 0, hurt: 0, ember: 0 };
  return {
    body, mass, blade, avatar, coat,
    play: (clip, options) => { hanging = ''; return avatar.playAction(clip, options); },
    calm() { hanging = ''; avatar.setEmote(null); },
    // Outside a fight the sword is sheathed, except near something that may get up.
    form(next) { if (next === form) return; form = next; avatar.setForm(next); },
    freeze(seconds) { avatar.triggerHitstop(seconds); },
    // `ash` is the frost and ash that has settled on you, `ember` an oiled blade.
    wear(patch) { Object.assign(wear, patch); for (const u of coats) { u.uAshen.value = wear.ash; u.uHurt.value = wear.hurt; } },
    show(on) { avatar.group.visible = on; },
    walk(dt, metresPerSecond, { falling = false, climbing = null, held = false } = {}) {
      stride += metresPerSecond * dt;
      const v = metresPerSecond, want = climbing != null ? 'ClimbUp' : falling ? 'FallLoop' : '';
      if (want !== hanging && (want || hanging)) { hanging = want; if (want) avatar.playAction(want, { loop: true, fadeIn: want === 'ClimbUp' ? 0.12 : 0.2 }); else avatar.setEmote(null, { fadeIn: 0.12 }); }
      // Rig speeds: 0.35 strolls, 0.72 runs, 1.15 sprints.
      const speed = v < 0.15 || held ? 0 : v < 3 ? 0.2 + v * 0.07 : v < 5.4 ? 0.52 + (v - 3) * 0.12 : 1.05;
      avatar.update(climbing != null ? dt * Math.min(2, Math.abs(climbing) * 0.62) : dt, { speed, walkPhase: stride * 2.6, grounded: !falling });
      if (!avatar.getBladeWorldSegment('right', blade.start, blade.end)) { blade.start.copy(body.position).y += 1; blade.end.copy(blade.start); }
    },
    dispose() { avatar.dispose(); },
  };
}
