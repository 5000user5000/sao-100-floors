// 原創占位角色「旅人」：身高 1.72 m（ART_DIRECTION_BIBLE 成年男性基準），純幾何、無任何既有角色特徵。
// 正面朝 +Z。之後換成正式角色 .glb 時，只需替換本檔匯出的 group 與 animate。
import * as THREE from 'three';

const M = (color, rough = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

function limb(radius, length, mat) {
  // 樞紐在頂端：膠囊頂點位於 y = 0，向 -y 延伸
  const geo = new THREE.CapsuleGeometry(radius, length, 4, 10).translate(0, -(length / 2 + radius), 0);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

export function createWanderer() {
  const skin = M('#d6b69c', 0.7), tunic = M('#4d5f73', 0.85), trousers = M('#3a3936', 0.9);
  const boots = M('#4b3527', 0.75), cloak = M('#86735a', 0.95), hair = M('#3a2f27', 0.8), leather = M('#2c2520', 0.7);

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const add = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh; };

  const torso = add(body, new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.32, 4, 12), tunic), 0, 1.2, 0);
  torso.scale.set(1.15, 1, 0.78);
  add(body, new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 16), leather), 0, 0.97, 0).scale.set(1, 1, 0.8);
  add(body, new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.06), leather), 0.15, 0.9, 0.12); // 腰包
  add(body, new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 10), skin), 0, 1.53, 0);
  add(body, new THREE.Mesh(new THREE.SphereGeometry(0.112, 20, 16), skin), 0, 1.605, 0.005);
  add(body, new THREE.Mesh(new THREE.SphereGeometry(0.118, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair), 0, 1.618, -0.012);
  const mantle = add(body, new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.86, 0.035), cloak), 0, 1.06, -0.16);
  mantle.rotation.x = 0.07;
  add(body, new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 20), cloak), 0, 1.47, -0.01).rotation.x = Math.PI / 2;

  // 雙腿：大腿 → 膝 → 小腿 → 靴
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group();
    hip.position.set(0.1 * s, 0.93, 0);
    body.add(hip);
    hip.add(limb(0.075, 0.3, trousers));
    const knee = new THREE.Group();
    knee.position.y = -0.43;
    hip.add(knee);
    knee.add(limb(0.064, 0.33, trousers));
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.25), boots);
    boot.position.set(0, -0.415, 0.04);
    boot.castShadow = true;
    knee.add(boot);
    return { hip, knee };
  });
  // 雙臂：上臂 → 肘 → 前臂 → 手
  const arms = [-1, 1].map((s) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.235 * s, 1.43, 0);
    body.add(shoulder);
    shoulder.add(limb(0.054, 0.23, tunic));
    const elbow = new THREE.Group();
    elbow.position.y = -0.33;
    shoulder.add(elbow);
    elbow.add(limb(0.047, 0.2, skin));
    return { shoulder, elbow };
  });

  let phase = 0;
  function animate(dt, speed, onGround, t) {
    const walk = Math.min(speed / 4.5, 1), run = Math.min(Math.max((speed - 4.5) / 4.5, 0), 1);
    const amp = onGround ? 0.5 * walk + 0.35 * run : 0;
    phase += dt * (speed / 1.5) * Math.PI;
    const sw = Math.sin(phase);
    legs.forEach((l, i) => {
      const dir = i === 0 ? 1 : -1;
      const target = onGround ? -sw * amp * dir : -0.55 + 0.25 * i;
      l.hip.rotation.x += (target - l.hip.rotation.x) * Math.min(1, dt * 14);
      const kneeT = onGround ? Math.max(0, Math.cos(phase + (i ? Math.PI : 0))) * amp * 1.4 : 0.9;
      l.knee.rotation.x += (kneeT - l.knee.rotation.x) * Math.min(1, dt * 14);
    });
    arms.forEach((a, i) => {
      const dir = i === 0 ? -1 : 1;
      const target = onGround ? -sw * amp * 0.85 * dir : -0.6;
      a.shoulder.rotation.x += (target - a.shoulder.rotation.x) * Math.min(1, dt * 12);
      a.shoulder.rotation.z = (i === 0 ? -1 : 1) * (0.06 + 0.03 * run);
      a.elbow.rotation.x = -0.25 - 0.5 * run;
    });
    body.position.y = onGround ? Math.abs(Math.sin(phase)) * 0.035 * (walk + run) : 0;
    body.rotation.x = 0.12 * run;
    torso.scale.y = 1 + (speed < 0.1 ? Math.sin(t * 2.2) * 0.012 : 0); // 待機呼吸
  }

  return { group: root, animate };
}
