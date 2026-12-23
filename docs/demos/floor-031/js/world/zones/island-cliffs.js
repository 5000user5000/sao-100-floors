// zones/island-cliffs.js
// The floating island's ragged edge cliff ring.
// Reference: floor_overview.jpeg + floor-031.webp (island perimeter).
// img2threejs target: floor_overview.jpeg — island edge crop.
import * as THREE from 'three';

export function buildIslandCliffs(root, mats, geos) {
  const cliffR = 190;
  const cliffH = 24;
  const segments = 32;

  const cliffGeo = new THREE.CylinderGeometry(cliffR, cliffR + 8, cliffH, segments, 1, true);
  geos.push(cliffGeo);
  const cliff = new THREE.Mesh(cliffGeo, mats.cliff);
  cliff.position.y = -1.39 - cliffH * 0.5 + 1;
  cliff.receiveShadow = true;
  root.add(cliff);

  const edgeGeo = new THREE.RingGeometry(160, cliffR, segments);
  edgeGeo.rotateX(-Math.PI / 2);
  geos.push(edgeGeo);
  const edge = new THREE.Mesh(edgeGeo, mats.forestGround);
  edge.position.y = -1.42;
  edge.receiveShadow = true;
  root.add(edge);
}
