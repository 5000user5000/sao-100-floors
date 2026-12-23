// zones/inn.js
// Greystone Inn — 2-storey half-timber building east of the teleport gate.
// Reference: Teleport_Gate-Inn.jpeg (right half: inn facade)
// img2threejs target: Teleport_Gate-Inn.jpeg — inn building crop
import * as THREE from 'three';

export function buildInn(root, mats, geos) {
  const group = new THREE.Group();
  group.name = 'GreystoneInn';
  group.position.set(14, -1.39, 25);
  root.add(group);

  // Main body
  const bodyGeo = new THREE.BoxGeometry(12, 7.5, 9);
  geos.push(bodyGeo);
  const body = new THREE.Mesh(bodyGeo, mats.plaster);
  body.position.y = 3.75;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Pitched gable roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-7, 0); roofShape.lineTo(7, 0);
  roofShape.lineTo(0, 4); roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 9.4, bevelEnabled: false });
  geos.push(roofGeo);
  const roofMesh = new THREE.Mesh(roofGeo, mats.roof);
  roofMesh.position.set(0, 7.5, -4.7);
  roofMesh.castShadow = true;
  group.add(roofMesh);

  // Chimney
  const chimneyGeo = new THREE.BoxGeometry(1.2, 3.2, 1.2);
  geos.push(chimneyGeo);
  const chimney = new THREE.Mesh(chimneyGeo, mats.stone);
  chimney.position.set(3.5, 11.0, -1.5);
  chimney.castShadow = true;
  group.add(chimney);

  // Ground-floor windows (3)
  [-4, 0, 4].forEach((wx) => {
    const winGeo = new THREE.BoxGeometry(2.0, 1.8, 0.15);
    geos.push(winGeo);
    const win = new THREE.Mesh(winGeo, mats.warmGlow);
    win.position.set(wx, 2.5, -4.58);
    group.add(win);
  });

  // 2nd-floor windows (2)
  [-3, 3].forEach((wx) => {
    const winGeo = new THREE.BoxGeometry(2.0, 1.8, 0.15);
    geos.push(winGeo);
    const win = new THREE.Mesh(winGeo, mats.warmGlow);
    win.position.set(wx, 5.8, -4.58);
    group.add(win);
  });

  // Sign board
  const signGeo = new THREE.BoxGeometry(3.5, 1.0, 0.1);
  geos.push(signGeo);
  const sign = new THREE.Mesh(signGeo, mats.innWood);
  sign.position.set(-2.5, 5.2, -4.68);
  group.add(sign);

  // Outdoor bench
  const benchGeo = new THREE.BoxGeometry(2.4, 0.3, 0.6);
  geos.push(benchGeo);
  const bench = new THREE.Mesh(benchGeo, mats.timber);
  bench.position.set(-3, -1.1, -5.5);
  bench.castShadow = true;
  group.add(bench);

  // Outdoor table
  const tableGeo = new THREE.BoxGeometry(1.8, 0.2, 1.0);
  geos.push(tableGeo);
  const table = new THREE.Mesh(tableGeo, mats.timber);
  table.position.set(0, -0.6, -5.5);
  group.add(table);

  // Barrels at doorway
  const barrelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.9, 10);
  geos.push(barrelGeo);
  [-5.5, 5.5].forEach((bx) => {
    const barrel = new THREE.Mesh(barrelGeo, mats.timber);
    barrel.position.set(bx, -1.0, -4.2);
    barrel.castShadow = true;
    group.add(barrel);
  });
}
