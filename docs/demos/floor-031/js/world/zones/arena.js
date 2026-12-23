// zones/arena.js
// Central sand amphitheatre —制式試劍會 arena.
// Reference: GreyStone_Villeage-Arena.jpeg
//   Tiered stone seating, iron fence ring, two fire braziers flanking north entrance.
// img2threejs target: GreyStone_Villeage-Arena.jpeg
//   → replace this file's geometry with the generated createArenaModel() factory.
import * as THREE from 'three';
import { _dummy, finaliseInstanced } from '../kit.js';

export function buildArena(root, mats, geos, blockout) {
  const ac = blockout.colliders.find((c) => c.id === 'arena_boundary');
  const r = ac?.radius ?? 11.2;
  const floorY = ac?.floorY ?? -1.39;
  const cx = blockout.anchors.arenaCenter[0];
  const cz = blockout.anchors.arenaCenter[2];

  const group = new THREE.Group();
  group.name = 'Arena';
  group.position.set(cx, 0, cz);
  root.add(group);

  // Sand floor
  const sandGeo = new THREE.CircleGeometry(r, 64);
  sandGeo.rotateX(-Math.PI / 2);
  geos.push(sandGeo);
  const sand = new THREE.Mesh(sandGeo, mats.sanctumFloor);
  sand.position.y = floorY + 0.02;
  sand.receiveShadow = true;
  group.add(sand);

  // 3 concentric stone tiers (steps)
  for (let tier = 0; tier < 3; tier++) {
    const innerR = r + tier * 3.2;
    const outerR = innerR + 3.0;
    const tierH = 0.65;
    const rampGeo = new THREE.CylinderGeometry(outerR, outerR, tierH, 48);
    geos.push(rampGeo);
    const ramp = new THREE.Mesh(rampGeo, mats.stone);
    ramp.position.y = floorY + tier * tierH + tierH * 0.5;
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    group.add(ramp);

    const ledgeGeo = new THREE.TorusGeometry(outerR, 0.25, 6, 48);
    ledgeGeo.rotateX(Math.PI / 2);
    geos.push(ledgeGeo);
    const ledge = new THREE.Mesh(ledgeGeo, mats.stone);
    ledge.position.y = floorY + (tier + 1) * tierH;
    group.add(ledge);
  }

  // Outer iron fence ring
  const fenceR = r + 10.2;
  const postCount = 32;
  const postGeo = new THREE.CylinderGeometry(0.07, 0.07, 1.6, 6);
  geos.push(postGeo);
  const posts = new THREE.InstancedMesh(postGeo, mats.iron, postCount);
  posts.castShadow = true;
  for (let i = 0; i < postCount; i++) {
    const a = (i / postCount) * Math.PI * 2;
    _dummy.position.set(Math.cos(a) * fenceR, floorY + 1.4, Math.sin(a) * fenceR);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    posts.setMatrixAt(i, _dummy.matrix);
  }
  posts.instanceMatrix.needsUpdate = true;
  finaliseInstanced(posts);
  group.add(posts);

  // Fence rails (top + mid)
  [1.95, 1.1].forEach((ry) => {
    const railGeo = new THREE.TorusGeometry(fenceR, 0.055, 6, 64);
    railGeo.rotateX(Math.PI / 2);
    geos.push(railGeo);
    const rail = new THREE.Mesh(railGeo, mats.iron);
    rail.position.y = floorY + ry;
    group.add(rail);
  });

  // North entrance arch pillars
  const archPillarGeo = new THREE.BoxGeometry(1.4, 4.0, 1.4);
  geos.push(archPillarGeo);
  [-1, 1].forEach((side) => {
    const p = new THREE.Mesh(archPillarGeo, mats.stone);
    p.position.set(side * 2.2, floorY + 1.5, -(fenceR - 0.5));
    p.castShadow = true;
    group.add(p);
  });

  // Fire braziers flanking arena entrance
  const brazierBaseGeo = new THREE.CylinderGeometry(0.35, 0.45, 0.9, 8);
  geos.push(brazierBaseGeo);
  const brazierBowlGeo = new THREE.CylinderGeometry(0.5, 0.3, 0.5, 8, 1, true);
  geos.push(brazierBowlGeo);
  const fireGeo = new THREE.SphereGeometry(0.3, 8, 6);
  geos.push(fireGeo);

  [[-4, 1.4, -(r + 0.5)], [4, 1.4, -(r + 0.5)]].forEach(([bx, by, bz]) => {
    const base = new THREE.Mesh(brazierBaseGeo, mats.stone);
    base.position.set(bx, floorY + by * 0.5, bz);
    base.castShadow = true;
    group.add(base);
    const bowl = new THREE.Mesh(brazierBowlGeo, mats.iron);
    bowl.position.set(bx, floorY + by, bz);
    group.add(bowl);
    const fire = new THREE.Mesh(fireGeo, mats.forgeFire);
    fire.position.set(bx, floorY + by + 0.3, bz);
    group.add(fire);
  });
}
