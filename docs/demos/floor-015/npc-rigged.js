// ai_assisted: true · human_reviewed: false
// 有骨架的原創 NPC（伊沃、妮莉絲）：待機、說話、打招呼三段動作，並會轉頭看玩家。
import * as THREE from 'three';
import { finish } from './surface-finish.js';
import { getFloor15ModelLoader } from './world-assets.js';

export const RIGGED_NPCS = Object.freeze({
  ivo: new URL('./models/characters/ivo.glb', import.meta.url).href,
  nerys: new URL('./models/characters/nerys.glb', import.meta.url).href
});

const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3();
const TURN = 0.95, TILT = 0.3; // 頭最多轉多少（弧度）

export async function loadRiggedNpc(id) {
  const gltf = await getFloor15ModelLoader().loadAsync(RIGGED_NPCS[id]);
  const group = gltf.scene;
  group.traverse((n) => {
    if (!n.isMesh) return;
    n.castShadow = n.receiveShadow = true;
    finish(n.material);
    n.geometry.computeBoundingSphere();
    n.boundingSphere = n.geometry.boundingSphere.clone(); // 動作幅度小，靜止範圍放大一些就夠
    n.boundingSphere.radius *= 1.25;
    for (const t of [n.material.map, n.material.normalMap, n.material.roughnessMap]) if (t) t.anisotropy = 8;
  });
  const mixer = new THREE.AnimationMixer(group);
  const act = Object.fromEntries(gltf.animations.map((c) => [c.name, mixer.clipAction(c)]));
  act.Greet.setLoop(THREE.LoopOnce, 1);
  act.Greet.clampWhenFinished = true;
  const neck = group.getObjectByName('neck'), head = group.getObjectByName('head');
  let now = 'Idle', yaw = 0, pitch = 0, greetUntil = 0, met = -1e9, time = 0;
  act.Idle.play();
  const go = (name) => {
    if (name === now) return;
    act[name].reset().play();
    act[now].crossFadeTo(act[name], 0.35, false);
    now = name;
  };
  /** 在骨架原有姿勢上，繞角色自己的上下、左右軸多轉一些 */
  const turn = (bone, y, x) => {
    bone.parent.getWorldQuaternion(_p);
    group.getWorldQuaternion(_q);
    _p.invert().multiply(_q);
    _q.setFromEuler(_e.set(x, y, 0)).premultiply(_p).multiply(_p.invert());
    bone.quaternion.premultiply(_q);
  };
  return {
    group,
    get clip() { return now; },
    update(dt, player, talking) {
      time += dt;
      group.updateWorldMatrix(true, false);
      _v.set(player.x, player.y + 1.6, player.z);
      group.worldToLocal(_v);
      const d = Math.hypot(_v.x, _v.z), ahead = Math.atan2(_v.x, _v.z), near = d < 6 && Math.abs(_v.y - 1.6) < 3;
      if (talking) met = time;
      else if (near && d < 5 && Math.abs(ahead) < 1.3) {
        if (time - met > 45) greetUntil = time + act.Greet.getClip().duration;
        met = time;
      }
      go(talking ? 'Talk' : time < greetUntil ? 'Greet' : 'Idle');
      mixer.update(dt);
      const see = near && Math.abs(ahead) < 1.9, k = 1 - Math.exp(-dt * 4.5);
      yaw += ((see ? THREE.MathUtils.clamp(ahead, -TURN, TURN) : 0) - yaw) * k;
      pitch += ((see ? THREE.MathUtils.clamp(-Math.atan2(_v.y - 1.55, Math.max(d, 0.6)), -TILT, TILT) : 0) - pitch) * k;
      turn(neck, yaw * 0.4, pitch * 0.4);
      turn(head, yaw * 0.6, pitch * 0.6);
    },
    dispose() {
      mixer.stopAllAction();
      group.traverse((n) => {
        if (!n.isMesh) return;
        n.geometry.dispose();
        n.skeleton?.dispose();
        for (const t of new Set([n.material.map, n.material.normalMap, n.material.roughnessMap, n.material.aoMap])) t?.dispose();
        n.material.dispose();
      });
    }
  };
}
