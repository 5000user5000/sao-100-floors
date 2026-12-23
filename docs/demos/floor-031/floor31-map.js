import * as THREE from 'three';

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function disposeSet(resources) {
  for (const resource of resources) resource.dispose();
}

export function createGreystoneFloor31Map(contract, { seed = 31001 } = {}) {
  const rng = mulberry32(seed);
  const root = new THREE.Group();
  root.name = 'greystone_floor31_map';
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  const trackGeometry = (geometry) => {
    geometries.add(geometry);
    return geometry;
  };
  const trackMaterial = (material) => {
    materials.add(material);
    return material;
  };

  const bounds = contract.worldBounds;
  const width = bounds.max[0] - bounds.min[0];
  const depth = bounds.max[2] - bounds.min[2];
  const groundGeometry = trackGeometry(new THREE.PlaneGeometry(width, depth, 64, 64));
  groundGeometry.rotateX(-Math.PI / 2);
  const positions = groundGeometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const noise = Math.sin(x * 0.037 + seed) * 0.42 + Math.cos(z * 0.029 + seed * 0.17) * 0.36;
    positions.setY(i, noise * 0.7);
  }
  positions.needsUpdate = true;
  groundGeometry.computeVertexNormals();
  const groundMaterial = trackMaterial(new THREE.MeshStandardMaterial({
    color: 0x5d7a4a,
    roughness: 0.92,
    metalness: 0.02,
  }));
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.name = 'floor31_ground';
  ground.receiveShadow = true;
  root.add(ground);

  const arenaCollider = contract.colliders.find((c) => c.id === 'arena_boundary');
  const arenaRadius = arenaCollider?.radius ?? 11.2;
  const arenaFloorY = arenaCollider?.floorY ?? contract.anchors.arenaCenter[1];
  const arenaGeometry = trackGeometry(new THREE.CircleGeometry(arenaRadius, 64));
  arenaGeometry.rotateX(-Math.PI / 2);
  const arenaMaterial = trackMaterial(new THREE.MeshStandardMaterial({
    color: 0xcab082,
    roughness: 0.9,
    metalness: 0,
  }));
  const arenaMesh = new THREE.Mesh(arenaGeometry, arenaMaterial);
  arenaMesh.name = 'floor31_arena';
  arenaMesh.position.set(contract.anchors.arenaCenter[0], arenaFloorY + 0.01, contract.anchors.arenaCenter[2]);
  arenaMesh.receiveShadow = true;
  root.add(arenaMesh);

  const stoneMaterial = trackMaterial(new THREE.MeshStandardMaterial({
    color: 0x8e897f,
    roughness: 0.84,
    metalness: 0.04,
  }));
  const timberMaterial = trackMaterial(new THREE.MeshStandardMaterial({
    color: 0x6b4a32,
    roughness: 0.86,
    metalness: 0.02,
  }));
  const slateMaterial = trackMaterial(new THREE.MeshStandardMaterial({
    color: 0x2e3640,
    roughness: 0.68,
    metalness: 0.14,
  }));

  const blockCount = 48;
  const blockGeometry = trackGeometry(new THREE.BoxGeometry(1, 1, 1));
  const blocks = new THREE.InstancedMesh(blockGeometry, timberMaterial, blockCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < blockCount; i++) {
    const angle = (i / blockCount) * Math.PI * 2 + rng() * 0.12;
    const radius = 16 + rng() * 22;
    const x = contract.anchors.arenaCenter[0] + Math.cos(angle) * radius;
    const z = contract.anchors.arenaCenter[2] + Math.sin(angle) * radius;
    const height = 2.8 + rng() * 3.6;
    dummy.position.set(x, arenaFloorY + height * 0.5, z);
    dummy.rotation.set(0, -angle + Math.PI * 0.5, 0);
    dummy.scale.set(4.2 + rng() * 2.4, height, 4.2 + rng() * 2.4);
    dummy.updateMatrix();
    blocks.setMatrixAt(i, dummy.matrix);
  }
  blocks.name = 'floor31_village_blocks';
  blocks.castShadow = true;
  blocks.receiveShadow = true;
  root.add(blocks);

  const wallGeometry = trackGeometry(new THREE.BoxGeometry(1, 1, 1));
  const wallCount = 24;
  const walls = new THREE.InstancedMesh(wallGeometry, stoneMaterial, wallCount);
  for (let i = 0; i < wallCount; i++) {
    const angle = (i / wallCount) * Math.PI * 2;
    const radius = 44;
    const x = contract.anchors.arenaCenter[0] + Math.cos(angle) * radius;
    const z = contract.anchors.arenaCenter[2] + Math.sin(angle) * radius;
    dummy.position.set(x, arenaFloorY + 3.1, z);
    dummy.rotation.set(0, -angle + Math.PI * 0.5, 0);
    dummy.scale.set(10.5, 6.2, 2.2);
    dummy.updateMatrix();
    walls.setMatrixAt(i, dummy.matrix);
  }
  walls.name = 'floor31_walls';
  walls.castShadow = true;
  walls.receiveShadow = true;
  root.add(walls);

  const sanctum = new THREE.Group();
  sanctum.name = 'floor31_sanctum';
  sanctum.position.set(...contract.sanctum.center);
  const sanctumRadius = contract.sanctum.diameterM * 0.5;
  const sanctumFloorGeometry = trackGeometry(new THREE.CircleGeometry(sanctumRadius, 64));
  sanctumFloorGeometry.rotateX(-Math.PI / 2);
  const sanctumFloor = new THREE.Mesh(sanctumFloorGeometry, stoneMaterial);
  sanctumFloor.position.y = 0.08;
  sanctumFloor.receiveShadow = true;
  sanctum.add(sanctumFloor);

  const sanctumRingGeometry = trackGeometry(new THREE.TorusGeometry(sanctumRadius - 0.8, 0.8, 10, 64));
  sanctumRingGeometry.rotateX(Math.PI / 2);
  const sanctumRing = new THREE.Mesh(sanctumRingGeometry, slateMaterial);
  sanctumRing.position.y = contract.sanctum.clearanceM;
  sanctumRing.castShadow = true;
  sanctum.add(sanctumRing);
  root.add(sanctum);

  const pillarGeometry = trackGeometry(new THREE.CylinderGeometry(1.32, 1.32, 8.6, 12));
  const pillarMaterial = trackMaterial(new THREE.MeshStandardMaterial({
    color: 0x6f6c66,
    roughness: 0.78,
    metalness: 0.08,
  }));
  const pillarColliders = [];
  for (const collider of contract.colliders.filter((c) => c.kind === 'cylinder')) {
    const pillar = new THREE.Mesh(pillarGeometry, pillarMaterial);
    pillar.name = collider.id;
    pillar.position.set(...collider.center);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    root.add(pillar);
    pillarColliders.push(collider);
  }

  const bridgeGeometry = trackGeometry(new THREE.BoxGeometry(9.6, 0.9, 34));
  const bridgeMaterial = trackMaterial(new THREE.MeshStandardMaterial({
    color: 0x7c8085,
    roughness: 0.9,
    metalness: 0.08,
  }));
  const bridge = new THREE.Mesh(bridgeGeometry, bridgeMaterial);
  bridge.name = 'floor31_bridge_approach';
  bridge.position.set(...contract.anchors.bridgeApproach);
  bridge.castShadow = true;
  bridge.receiveShadow = true;
  root.add(bridge);

  const colliders = contract.colliders.map((collider) => ({ ...collider }));
  const boundsBox = new THREE.Box3().setFromObject(root);
  const arena = {
    worldBox: {
      min: [-arenaRadius, arenaFloorY - 0.1, -arenaRadius],
      max: [arenaRadius, arenaFloorY + 0.1, arenaRadius],
      center: [0, arenaFloorY, 0],
      size: [arenaRadius * 2, 0.2, arenaRadius * 2],
    },
    center: [0, arenaFloorY, 0],
    floorYM: arenaFloorY,
    zSpanM: arenaRadius * 2,
    yRangeM: 0.2,
  };

  function dispose() {
    disposeSet(textures);
    disposeSet(materials);
    disposeSet(geometries);
  }

  return {
    root,
    bounds: boundsBox,
    colliders,
    pillarColliders,
    arena,
    anchors: contract.anchors,
    dispose,
  };
}
