// Original hooded wayfarer · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { canvasMap, randomSource } from './materials.js';

export function traveler(scene) {
  const body = new T.Group();
  scene.add(body);
  // Lean about the hips. Feet and contact shadow stay on the paving.
  const waist = new T.Group();
  const torso = new T.Group();
  body.add(waist);
  waist.position.y = 0.78;
  waist.add(torso);
  torso.position.y = -0.78;
  const cloth = new T.MeshStandardMaterial({ color: 0x223144, roughness: 0.88 });
  const leather = new T.MeshStandardMaterial({ color: 0x402d29 });
  const trim = new T.MeshStandardMaterial({ color: 0xe4b564, metalness: 0.55, roughness: 0.4 });
  const red = new T.MeshStandardMaterial({ color: 0x8f302b, roughness: 0.86 });
  const steel = new T.MeshStandardMaterial({ color: 0x9dabb9, metalness: 0.38 });
  const sphere = new T.SphereGeometry(1, 18, 14);
  const box = new T.BoxGeometry();
  function part(parent, shape, surface, x, y, z, width, height, depth) {
    const mesh = new T.Mesh(shape, surface);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  }
  const boots = [];
  const arms = [];
  for (const s of [-1, 1]) {
    const leg = new T.Group();
    body.add(leg);
    boots.push(leg);
    leg.position.set(s * 0.135, 0.79, 0);
    part(leg, sphere, cloth, 0,-0.21,0,0.115,0.27,0.13);
    part(leg, sphere, leather, 0,-0.53,0,0.112,0.235,0.108);
    part(leg, sphere, leather, 0,-0.69,-0.045,0.112,0.095,0.172);
    part(leg, sphere, trim, 0,-0.39,0,0.112,0.039,0.11);
    const arm = new T.Group();
    torso.add(arm);
    arms.push(arm);
    arm.position.set(s * 0.283,1.29,0);
    part(arm, sphere, steel, 0,0,0,0.15,0.127,0.18);
    part(arm, sphere, cloth, 0,-0.19,0,0.112,0.23,0.12);
    part(arm, sphere, leather, 0,-0.43,-0.045,0.093,0.19,0.096);
    part(arm, sphere, trim, 0,-0.32,-0.02,0.105,0.035,0.108);
  }
  part(body, new T.CylinderGeometry(0.25,0.34,0.46,16), cloth, 0,0.75,0,1,1,0.75);
  part(torso, sphere, cloth, 0,1.15,0,0.308,0.39,0.2);
  part(torso, sphere, leather, 0,0.96,0,0.301,0.083,0.221);
  part(torso, sphere, red, 0,1.39,0,0.292,0.14,0.235);
  part(torso, sphere, cloth, 0,1.61,0,0.225,0.265,0.233);
  part(torso, sphere, leather, 0,1.58,-0.113,0.177,0.184,0.15);
  const weave = canvasMap(256, (g, size) => {
    const random = randomSource(16);
    g.fillStyle = '#862f2b';
    g.fillRect(0, 0, size, size);
    g.strokeStyle = '#ad7946';
    g.lineWidth = 3;
    g.strokeRect(10, 0, 236, 222);
    g.strokeRect(15, 0, 226, 229);
    g.beginPath();
    g.arc(128, 76, 35, 0, 2 * Math.PI);
    g.moveTo(128, 25);
    g.lineTo(128, 164);
    g.stroke();
    for (let i = 0; i < 4200; i++) {
      g.fillStyle = i % 4 ? '#221a203c' : '#dbb38455';
      g.fillRect(random() * size, random() * size, 1, 3 + random() * 8);
    }
    for (let x = 0; x < size; x += 3) g.clearRect(x, 228 + random() * 29, 3, 30);
  });
  const mantle = new T.MeshStandardMaterial({ map: weave, alphaTest: 0.5, side: T.DoubleSide });
  const cape = new T.PlaneGeometry(1, 1, 12, 10);
  const positions = cape.attributes.position;
  const original = positions.array.slice();
  part(torso, cape, mantle, 0,1.4,0.17,1,1,1);
  const sword = new T.Group();
  torso.add(sword);
  sword.position.set(0,1.03,0.36);
  sword.rotation.z = -0.64;
  part(sword, box, cloth, 0,-0.19,0,0.104,1.18,0.094);
  part(sword, box, trim, 0,-0.74,0,0.11,0.108,0.1);
  const hilt = new T.Group();
  sword.add(hilt);
  part(hilt, box, trim, 0,0.42,0,0.39,0.075,0.104);
  part(hilt, box, leather, 0,0.58,0,0.072,0.29,0.075);
  part(hilt, sphere, trim, 0,0.76,0,0.066,0.076,0.066);
  const hand = new T.Group();
  arms[1].add(hand);
  hand.position.set(0, -0.51, -0.045);
  part(hand, sphere, leather, 0,0,0,0.093,0.106,0.105);
  part(hand, box, trim, 0,-0.13,0,0.38,0.074,0.095);
  part(hand, box, trim, 0,0.154,0,0.085,0.13,0.085);
  const edge = new T.MeshStandardMaterial({ color: 0xc1d4df, emissive: 0x456580, metalness: 0.29 });
  part(hand, box, edge, 0,-0.64,0,0.097,1.02,0.05);
  part(hand, new T.ConeGeometry(0.068,0.206,4), edge, 0,-1.25,0,1,1,0.55).rotation.x = Math.PI;
  hand.visible = false;
  const blade = new T.Line3();
  function wield(drawn, cut, dodge, recoil) {
    hand.visible = drawn;
    hilt.visible = !drawn;
    if (drawn) {
      const { angle, strength } = cut;
      arms[1].rotation.set(0.58 + strength * 0.8 - dodge * 0.28, angle, 0.23 * (1 - strength), 'YXZ');
      hand.rotation.x = 0.61 * (1 - strength) - 0.095 * strength;
      arms[0].rotation.x += 0.59 - strength * 0.63;
      boots[0].rotation.x += strength * 0.34;
      boots[1].rotation.x -= strength * 0.25;
      waist.rotation.x = -0.13 * strength - 0.47 * dodge + recoil * 0.24;
      hand.updateWorldMatrix(true, false);
      blade.start.set(0, -0.13, 0).applyMatrix4(hand.matrixWorld);
      blade.end.set(0, -1.35, 0).applyMatrix4(hand.matrixWorld);
    } else {
      arms[1].rotation.y = arms[1].rotation.z = waist.rotation.x = 0;
    }
  }
  const shade = canvasMap(64, g => {
    const radial = g.createRadialGradient(32,32,0,32,32,32);
    radial.addColorStop(0, '#131526b0');
    radial.addColorStop(1, '#13152600');
    g.fillStyle = radial;
    g.fillRect(0,0,64,64);
  });
  const shadow = new T.Mesh(new T.PlaneGeometry(1.55,1.2),
    new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI/2;
  body.add(shadow);
  let phase = 0;
  function walk(time, distance, moving) {
    phase += distance * 3.8;
    const step = moving ? Math.sin(phase) * 0.57 : 0;
    boots[0].rotation.x = arms[1].rotation.x = step;
    boots[1].rotation.x = arms[0].rotation.x = -step;
    shadow.position.y = 0.066;
    for (let i = 0; i < positions.count; i++) {
      const x = original[3*i];
      const fall = 0.5 - original[3*i+1];
      const flutter = Math.sin(time * 4 + x * 5 + fall * 4);
      positions.setXYZ(i, x * (0.54 + fall * 0.44) + fall * fall * (0.08 + flutter * 0.07),
        -fall * (0.98 + flutter * 0.05), fall * (0.23 + (moving ? 0.24 : 0.05) + flutter * 0.09) + Math.cos(x * 24) * 0.042);
    }
    positions.needsUpdate = true;
    cape.computeVertexNormals();
  }
  return { body, walk, wield, blade };
}
