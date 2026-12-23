// zones/teleport-gate.js
// Teleport Gate Plaza — twin obelisks with blue shimmer, stepped platform, lantern.
// Reference: Teleport_Gate-Inn.jpeg (left half: gate obelisks and plaza)
// img2threejs target: Teleport_Gate-Inn.jpeg — obelisk pair crop
//   → replace with createTeleportGateModel() factory.
import * as THREE from 'three';

export function buildTeleportGate(root, mats, geos) {
  const group = new THREE.Group();
  group.name = 'TeleportGate';
  group.position.set(-2, -1.39, 27);
  root.add(group);

  // Stepped stone platform (3 steps)
  const steps = [
    { w: 10, d: 6,   h: 0.4 },
    { w: 8,  d: 4.5, h: 0.4 },
    { w: 6,  d: 3,   h: 0.4 },
  ];
  steps.forEach(({ w, d, h }, i) => {
    const g = new THREE.BoxGeometry(w, h, d);
    geos.push(g);
    const m = new THREE.Mesh(g, mats.obelisk);
    m.position.y = i * h + h * 0.5;
    m.receiveShadow = true;
    m.castShadow = true;
    group.add(m);
  });
  const platformTop = steps.length * 0.4;

  // Two carved obelisk pillars
  const obeliskH = 6.5;
  const obeliskGeo = new THREE.BoxGeometry(1.1, obeliskH, 1.1);
  geos.push(obeliskGeo);
  const capGeo = new THREE.ConeGeometry(0.72, 1.0, 4);
  geos.push(capGeo);
  capGeo.rotateY(Math.PI * 0.25);

  [-2.2, 2.2].forEach((ox) => {
    const obelisk = new THREE.Mesh(obeliskGeo, mats.obelisk);
    obelisk.position.set(ox, platformTop + obeliskH * 0.5, 0);
    obelisk.castShadow = true;
    group.add(obelisk);

    // Carved panel inset on front face
    const panelGeo = new THREE.BoxGeometry(0.6, 3.5, 0.08);
    geos.push(panelGeo);
    const panel = new THREE.Mesh(panelGeo, mats.stone);
    panel.position.set(ox, platformTop + obeliskH * 0.5, -0.56);
    group.add(panel);

    const cap = new THREE.Mesh(capGeo, mats.obelisk);
    cap.position.set(ox, platformTop + obeliskH + 0.5, 0);
    group.add(cap);
  });

  // Teleport shimmer (front + back faces)
  [0, Math.PI].forEach((ry, i) => {
    const shimGeo = new THREE.PlaneGeometry(3.0, obeliskH);
    geos.push(shimGeo);
    const shim = new THREE.Mesh(shimGeo, mats.teleportGlow);
    shim.position.set(0, platformTop + obeliskH * 0.5, i === 0 ? 0 : 0.05);
    shim.rotation.y = ry;
    group.add(shim);
  });

  // Lantern post left of gate
  const postGeo = new THREE.CylinderGeometry(0.07, 0.07, 3.8, 8);
  geos.push(postGeo);
  const post = new THREE.Mesh(postGeo, mats.iron);
  post.position.set(-6, platformTop + 1.9, 0.5);
  group.add(post);

  const lanternGeo = new THREE.BoxGeometry(0.5, 0.65, 0.5);
  geos.push(lanternGeo);
  const lantern = new THREE.Mesh(lanternGeo, mats.iron);
  lantern.position.set(-6, platformTop + 3.95, 0.5);
  group.add(lantern);

  const glowGeo = new THREE.BoxGeometry(0.28, 0.42, 0.28);
  geos.push(glowGeo);
  const glow = new THREE.Mesh(glowGeo, mats.warmGlow);
  glow.position.set(-6, platformTop + 3.95, 0.5);
  group.add(glow);
}
