// Ash hound · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { canvasMap } from './materials.js';

// Local -Z points towards the muzzle. Bake the articulated pose into two batches.
export function ashHound(scene) {
  const body = new T.Group();
  scene.add(body);
  const bones = new T.Group();
  const coat = new T.MeshStandardMaterial({ roughness: 0.91 });
  const fur = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), coat, 64);
  const points = new T.InstancedMesh(new T.ConeGeometry(1, 1, 5), coat, 64);
  const parts = [];
  for (const mesh of [fur, points]) {
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.matrixAutoUpdate = false;
    body.add(mesh);
  }
  function joint(parent, x, y, z) {
    const node = new T.Object3D();
    parent.add(node);
    node.position.set(x, y, z);
    return node;
  }
  function shape(mesh, parent, color, x, y, z, w, h, d, rx = 0, rz = 0) {
    const node = joint(parent, x, y, z);
    node.rotation.set(rx, 0, rz);
    node.scale.set(w, h, d);
    node.updateMatrix();
    node.matrixAutoUpdate = false;
    mesh.setColorAt(mesh.count, new T.Color(color));
    parts.push({ node, mesh, index: mesh.count++ });
  }
  const pelt = (...args) => shape(fur, ...args);
  const tuft = (...args) => shape(points, ...args);
  const soot = 0x302d32, gray = 0x665b58, ash = 0xb7aa96, coal = 0x19191f;
  const chest = joint(bones, 0, 0.86, 0);
  pelt(chest, gray, 0, 0, 0.05, 0.32, 0.34, 0.75);
  pelt(chest, soot, 0, 0.02, -0.34, 0.37, 0.46, 0.48, 0.23);
  pelt(chest, gray, 0, -0.02, 0.51, 0.3, 0.33, 0.34);
  pelt(chest, ash, 0, 0.06, -0.54, 0.27, 0.44, 0.3, -0.31);
  for (let i = 0; i < 8; i++) {
    tuft(chest, i < 3 ? ash : gray, 0, 0.48 - i * 0.035, -0.5 + i * 0.14,
      0.16, 0.52 - i * 0.026, 0.16, 0.98);
  }
  const skull = joint(chest, 0, 0.28, -0.69);
  pelt(skull, gray, 0, 0, -0.08, 0.29, 0.3, 0.33);
  pelt(skull, soot, 0, -0.043, -0.36, 0.166, 0.134, 0.255);
  pelt(skull, coal, 0, -0.042, -0.574, 0.127, 0.095, 0.082);
  pelt(skull, ash, 0, 0.135, -0.287, 0.061, 0.121, 0.098, -0.57);
  const jaw = joint(skull, 0, -0.136, -0.18);
  pelt(jaw, ash, 0, -0.085, -0.181, 0.127, 0.068, 0.206);
  pelt(jaw, 0x6f3730, 0, -0.034, -0.195, 0.1, 0.04, 0.167);
  const eyes = new T.Mesh(new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({ color: 0xffbc57, toneMapped: false }));
  const sockets = [];
  const legs = [];
  for (const s of [-1, 1]) {
    tuft(skull, soot, s * 0.18, 0.31, -0.025, 0.125, 0.39, 0.115, 0.21, -s * 0.31);
    tuft(skull, 0x956453, s * 0.18, 0.31, -0.065, 0.083, 0.29, 0.065, 0.21, -s * 0.31);
    pelt(skull, coal, s * 0.151, 0.047, -0.306, 0.096, 0.053, 0.062, 0, s * 0.34);
    const eye = s < 0 ? eyes : eyes.clone();
    eye.scale.set(0.047, 0.023, 0.025);
    body.add(eye);
    sockets.push([eye, joint(skull, s * 0.164, 0.05, -0.357)]);
    tuft(skull, 0xebe1bd, s * 0.105, -0.167, -0.465, 0.038, 0.146, 0.038, Math.PI);
    for (let j = 0; j < 5; j++) {
      tuft(chest, j % 2 ? gray : ash, s * 0.304, 0.28 - j * 0.09, -0.4 + j * 0.06,
        0.12, 0.5, 0.13, 1.59 + j * 0.13, -s * 0.47);
    }
    for (const front of [false, true]) {
      const leg = joint(chest, s * 0.226, 0, front ? -0.39 : 0.52);
      const knee = joint(leg, 0, -0.364, front ? 0.06 : -0.15);
      pelt(leg, front ? gray : soot, 0, -0.131, 0, 0.151, 0.336, 0.193, front ? -0.18 : 0.41);
      pelt(knee, gray, 0, -0.133, front ? -0.028 : 0.107, 0.092, 0.22, 0.106, front ? 0.18 : -0.68);
      pelt(knee, soot, 0, -0.313, front ? -0.054 : 0.182, 0.076, 0.143, 0.079, 0.14);
      pelt(knee, ash, 0, -0.41, front ? -0.107 : 0.133, 0.112, 0.082, 0.155);
      legs.push({ leg, knee, front, s });
    }
  }
  const tail = joint(chest, 0, 0.094, 0.667);
  pelt(tail, soot, 0, -0.079, 0.218, 0.129, 0.15, 0.336, 0.4);
  tuft(tail, ash, 0, -0.277, 0.515, 0.146, 0.64, 0.15, 2.27);
  const shadow = new T.Mesh(new T.PlaneGeometry(2.1, 3.4), new T.MeshBasicMaterial({
    map: canvasMap(64, g => {
      const shade = g.createRadialGradient(32,32,1,32,32,32);
      shade.addColorStop(0, '#130e16ee');
      shade.addColorStop(1, '#130e1600');
      g.fillStyle = shade;
      g.fillRect(0,0,64,64);
    }), transparent: true, depthWrite: false,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  body.add(shadow);
  let stride = 0;
  function pose(time, moved, crouch, leap, hurt) {
    stride += moved * 4.8;
    chest.position.y = 0.86 - crouch * 0.18 + leap * 0.29 + Math.sin(time * 3) * 0.016;
    chest.rotation.x = -crouch * 0.23 + leap * 0.21;
    chest.rotation.z = hurt * 0.32;
    skull.rotation.x = 0.08 + crouch * 0.19 - leap * 0.23 + Math.sin(time * 2) * 0.064;
    jaw.rotation.x = -0.13 - crouch * 0.42 - leap * 0.51;
    tail.rotation.y = Math.sin(time * 3.2) * 0.22;
    tail.rotation.x = 0.44 - crouch * 0.77;
    for (const { leg, knee, front, s } of legs) {
      const step = moved > 0 ? Math.sin(stride) * s * (front ? 1 : -1) : 0;
      leg.rotation.x = step * 0.55 + (front ? leap : -leap) * 0.98 + crouch * (front ? 0.79 : -0.33);
      knee.rotation.x = Math.max(0, step) * -0.44 + crouch * (front ? -0.92 : 0.65);
    }
    bones.updateMatrixWorld();
    for (const [eye, socket] of sockets) eye.position.setFromMatrixPosition(socket.matrixWorld);
    for (const { node, mesh, index } of parts) mesh.setMatrixAt(index, node.matrixWorld);
    for (const mesh of [fur, points]) mesh.instanceMatrix.needsUpdate = true;
    coat.emissive.setRGB(0.36 * hurt + 0.09 * crouch, 0.073 * hurt, 0.033 * hurt);
  }
  pose(0, 0, 0, 0, 0);
  for (const mesh of [fur, points]) {
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 0.8;
  }
  return { body, pose };
}
