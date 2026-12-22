// People still alive on this floor, from the shared model library · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { loadModelFromUrl } from '../../shared/models/rig-loader.js';
import { sites } from './routes.js';
import { child } from './figures.js';

const shelf = '../../shared/models/npcs/';
const people = [
  { id: 'oven', file: 'npc_female_blacksmith_classic.glb', role: 'npc_blacksmith', height: 1.64, yaw: 0.12, tint: 0xe6c6ad },
  { id: 'desk', file: 'npc_potion_crystal_merchant.glb', role: 'npc_male', height: 1.72, yaw: -0.1, tint: 0xd2d2d8 },
  { id: 'dagan', file: 'npc_kob_shield_guard.glb', role: 'npc_male', height: 1.8, yaw: 0.45, tint: 0x8d8580 },
];

export function residents(scene, solid) {
  const cast = [], loads = [];
  for (const p of people) {
    const [x, y, z] = sites[p.id];
    solid(x, y, z, 0.6, 1.8, 0.6);
    loads.push(loadModelFromUrl(new URL(shelf + p.file, import.meta.url).href, { targetHeight: p.height, role: p.role }).then(rig => {
      if (!rig) { console.warn('Floor 068: resident model unavailable', p.file); return; }
      const g = new T.Group();
      g.position.set(x, y, z);
      g.rotation.y = p.yaw + Math.PI;
      rig.material?.color?.multiply?.(new T.Color(p.tint));
      g.add(rig.group);
      scene.add(g);
      cast.push({ ...p, rig, group: g, home: p.yaw + Math.PI });
    }).catch(error => console.warn('Floor 068: resident model unavailable', p.file, error)));
  }
  const kid = child();
  kid.root.position.set(-3.95, 1, 22.1);
  kid.root.rotation.y = -0.5;
  scene.add(kid.root);
  function update(time, dt, player) {
    for (const { rig, group, home } of cast) {
      const near = group.position.distanceTo(player) < 24;
      group.visible = near || group.position.distanceTo(player) < 60;
      if (!near) continue;
      rig.updatePose?.({ speed: 0, walkPhase: 0, time: time + home, combatReady: false });
      const close = group.position.distanceTo(player) < 3.6;
      const want = close ? Math.atan2(player.x - group.position.x, player.z - group.position.z) : home;
      const turn = Math.atan2(Math.sin(want - group.rotation.y), Math.cos(want - group.rotation.y));
      group.rotation.y += T.MathUtils.clamp(turn, -1, 1) * (1 - Math.exp(-dt * 3));
    }
    kid.root.visible = kid.root.position.distanceTo(player) < 40;
    if (!kid.root.visible) return;
    kid.bones.foreR.rotation.z = Math.sin(time * 4.6) * 0.22 * (Math.sin(time * 0.7) > -0.3 ? 1 : 0);
    kid.bones.foreR.rotation.x = 0.5 + Math.sin(time * 6.1) * 0.07;
    kid.bones.head.rotation.z = Math.sin(time * 0.6) * 0.09;
  }
  return { update, ready: Promise.all(loads) };
}
