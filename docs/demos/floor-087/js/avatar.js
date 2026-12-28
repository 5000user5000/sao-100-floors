// 第三人稱（V 鍵，選用）：載入全服共用的桐人模型與動作，以及共用跟隨鏡頭。平常不下載。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { loadKiritoAvatar } from '../../../shared/avatar/kirito-rig.js';
import { createFollowCamera } from '../../../shared/camera/follow-camera.js';
import { createBlob } from './blob.js';
import { shadowOnly } from './world.js';

const GAIT = { Walk: { strike: .27, stride: 1.45 }, Run: { strike: .44, stride: 2.2 }, Sprint: { strike: .34, stride: 2.5 } };   // 由動作片段量得：左腳著地相位、每循環步幅
const GAITS = ['Idle', 'Walk', 'Run', 'Sprint', 'Jump'];
/** 戰鬥動作：combat.js 的招式名稱對應共用片段。dur 播放秒數、hold 播完停在最後一格 */
const MOVES = {
  slash1: { clip: 'Slash1', dur: .5 }, slash2: { clip: 'Slash2', dur: .5 }, slash3: { clip: 'Slash3', dur: .56 }, charge: { clip: 'SkillCharge', dur: .5, hold: true }, skill: { clip: 'SkillSlant', dur: .62 },
  guard: { clip: 'Parry', dur: .26, hold: true, to: .42 }, parry: { clip: 'ParryDeflect', dur: .42 }, heal: { clip: 'UseCrystal', dur: 1.05 }, draw: { clip: 'DrawSword', dur: .6 }, dodge: { clip: 'DodgeStep', dur: .42 }, hurt: { clip: 'HitStagger', dur: .5 }
};
/** real：投出真正的影子（高畫質）；否則用地面柔邊影 */
export async function createAvatar(scene, world, real) {
  const av = await loadKiritoAvatar({ form: 'relaxed', targetHeight: 1.74, weaponPreset: 'elucidator', offhandPreset: null, frustumCulled: false });
  if (!av) throw new Error('avatar');
  scene.add(av.group);
  av.mixer?.stopAllAction();
  const mixer = new THREE.AnimationMixer(av.model), act = {}, S = THREE.MathUtils.smoothstep;
  for (const n of GAITS) { const c = av.animations.find((x) => x.name === n); if (c) act[n] = mixer.clipAction(c).play(); }
  for (const n of new Set(Object.values(MOVES).map((q) => q.clip))) { const c = av.animations.find((x) => x.name === n); if (c) { act[n] = mixer.clipAction(c).play(); act[n].setEffectiveWeight(0); } }
  const o = new THREE.Vector3(), dir = new THREE.Vector3();
  const cast = (from, d, far) => { const h = world.cast(o.set(from.x ?? from[0], from.y ?? from[1], from.z ?? from[2]), dir.set(d.x ?? d[0], d.y ?? d[1], d.z ?? d[2]), far); return h ? h.distance : Infinity; };
  const cam = createFollowCamera({ distance: 4.4, height: 1.55, follow: 14, cast });
  const blob = createBlob(scene, world);                           // 高畫質在室外有真正的影子，只在室內用柔邊影
  const arms = [], skins = new Set();
  av.group.traverse((n) => { if (n.isMesh) { for (const q of [n.material].flat()) skins.add(q); n.castShadow = real && n.isSkinnedMesh; if (!n.isSkinnedMesh) arms.push(n); } });
  if (real) for (const n of arms) {                                // 佩劍約 4.5 萬面，影子改用細長方塊
    n.geometry.computeBoundingBox();
    const c = n.geometry.boundingBox.getCenter(new THREE.Vector3()), e = n.geometry.boundingBox.getSize(new THREE.Vector3()), long = Math.max(e.x, e.y, e.z);
    for (const k of 'xyz') if (e[k] < long) e[k] *= .4;
    const bar = shadowOnly(new THREE.InstancedMesh(new THREE.BoxGeometry(e.x, e.y, e.z).translate(c.x, c.y, c.z), new THREE.MeshBasicMaterial(), 1));
    bar.setMatrixAt(0, new THREE.Matrix4());
    bar.frustumCulled = false;
    n.add(bar);
  }
  const gain = new Map([...skins].map((q) => [q, q.envMapIntensity]));
  /** 室內沒有陽光，改用室內環境光照亮角色 */
  let lit = null;
  function light(env) { lit = env; for (const [q, g] of gain) { q.envMap = env; q.envMapIntensity = env ? 3.4 : g; } }
  let phase = 0, idle = 0, sm = 0, air = 0, face = 0, move = null, moveT = 0, cover = 0, armed = false;
  return {
    group: av.group,
    show(v) { av.group.visible = v; if (!v) blob.update(0, av.group.position, 0, false); },
    reset(yaw) { cam.reset(); face = yaw + Math.PI; if (move) act[move.clip].setEffectiveWeight(0); move = null; moveT = cover = 0; },
    /** 招式；null 或沒有對應片段時回到走跑 */
    action(name) { const m = MOVES[name]; if (m && act[m.clip]) { if (move && move !== m) act[move.clip].setEffectiveWeight(0); move = m; moveT = 0; } else if (move?.hold) move = { ...move, hold: false, over: true }; },
    /** 劍刃兩端的世界座標（劍光用）；劍沒拿在手上時為 false */
    blade: (base, tip) => armed && !!av.getBladeWorldSegment('right', base, tip),
    /** 進聖殿時把劍拿在手上 */
    arm(v) { if (v === armed) return; armed = v; av.setForm(v ? 'combat' : 'relaxed', { animate: false }); av.mixer?.stopAllAction(); },
    /** inside：在聖殿內時傳入室內的環境貼圖，室外為 null */
    update(dt, w, yaw, pitch, camera, inside, aim = false) {
      if (inside !== lit) light(inside);
      const v = w.grounded ? Math.hypot(w.vel.x, w.vel.z) : sm;
      sm += (v - sm) * -Math.expm1(-dt * 12);
      air += ((w.grounded ? 0 : 1) - air) * -Math.expm1(-dt * 14);
      if (aim || move) { const a = yaw + Math.PI - face; face += Math.atan2(Math.sin(a), Math.cos(a)) * -Math.expm1(-dt * 18); }      // 出招時面向準心
      else if (Math.hypot(w.vel.x, w.vel.z) > .25) { const a = Math.atan2(w.vel.x, w.vel.z) - face; face += Math.atan2(Math.sin(a), Math.cos(a)) * -Math.expm1(-dt * 12); }
      const m = S(sm, .05, .7), r = S(sm, 2.1, 3.4), s = S(sm, 4.8, 6);
      const k = { Idle: 1 - m, Walk: m * (1 - r), Run: m * r * (1 - s), Sprint: m * r * s };
      const stride = GAIT.Walk.stride * (1 - r) + GAIT.Run.stride * r * (1 - s) + GAIT.Sprint.stride * r * s;
      phase += Math.min(sm / stride, 2.1) * dt * (1 - air);
      idle += dt;
      if (move) {
        moveT += dt;
        const a = act[move.clip], d = a.getClip().duration * (move.to ?? 1), over = move.over || (!move.hold && moveT >= move.dur);
        cover += ((over ? 0 : 1) - cover) * -Math.expm1(-dt * (over ? 14 : 30));
        a.time = Math.min(d * .995, moveT / move.dur * d);
        a.setEffectiveWeight(cover);
        if (over && cover < .03) { a.setEffectiveWeight(0); move = null; cover = 0; }
      }
      for (const n of GAITS) {
        if (!act[n]) continue;
        const d = act[n].getClip().duration;
        if (n === 'Jump') { act[n].setEffectiveWeight(air * (1 - cover)); act[n].time = Math.min(d * .98, d * (.25 + Math.max(0, w.air > 5 ? 0 : w.air) * .6)); continue; }
        act[n].setEffectiveWeight(k[n] * (1 - (act.Jump ? air : 0)) * (1 - cover));
        act[n].time = n === 'Idle' ? idle % d : ((phase + GAIT[n].strike) % 1) * d;
      }
      mixer.update(0);
      av.group.position.copy(w.pos);
      av.group.rotation.y = face;
      if (real && !inside) blob.update(0, w.pos, 0, false);
      else { const g = w.grounded ? w.pos.y : world.floor(w.pos.x, w.pos.y + .5, w.pos.z, 4); blob.update(dt, w.pos, g, g > -Infinity, inside); }
      cam.update(w.pos, yaw, -pitch, dt);
      cam.apply(camera, av.group);
    },
    dispose() { mixer.stopAllAction(); blob.dispose(); av.dispose?.(); av.group.removeFromParent(); }
  };
}
