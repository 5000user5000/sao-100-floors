// js/world/assemble.js
// Floor 031 — Greystone Village & Twin-Crest Citadel
//
// Every zone is matched to its reference image:
//   floor_overview / floor-031.webp  → island silhouette, layout, cliff ring
//   GreyStone_Village-Arena.jpeg     → tiered amphitheatre, half-timber ring, outer wall + towers
//   GeneralStore-Black_IronForge     → cobblestone market alley, smithy forge, general store canopy
//   Slums-BackAlleys.jpeg            → cramped timber slum blocks, cliff face, iron-barred tunnel gate
//   Teleport_Gate-Inn.jpeg           → stone obelisk pair + shimmer, stepped platform, half-timber inn
//
// Coordinate system: +X right, +Y up, +Z forward (south toward viewer)
// Arena centre: [0, -1.39, 0]   Citadel sanctum centre: [-18, 14, -82]
//
// TECH_STACK §4, §12 item 5 compliance:
//   Every InstancedMesh calls .computeBoundingSphere() and sets matrixAutoUpdate = false.
//
import * as THREE from 'three';
import { createAnimeMaterials } from './materials.js';

/** Finalise an InstancedMesh after placement: BVH sphere + freeze auto-update. §4 §12#5 */
function finaliseInstanced(im) {
  im.computeBoundingSphere();
  im.matrixAutoUpdate = false;
  return im;
}

// ─── helpers ────────────────────────────────────────────────────────────────

function seededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) >>> 0;
    return s / 4294967296;
  };
}

/** Add a mesh, tracking its geometry for disposal. */
function mesh(parent, geo, mat, geos) {
  geos.push(geo);
  const m = new THREE.Mesh(geo, mat);
  parent.add(m);
  return m;
}

/** Instanced mesh helper. */
function instanced(parent, geo, mat, count, geos) {
  geos.push(geo);
  const m = new THREE.InstancedMesh(geo, mat, count);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const _dummy = new THREE.Object3D();

// ─── ZONE BUILDERS ──────────────────────────────────────────────────────────

/**
 * GROUND — large island base.
 * The map shows a roughly circular plateau ~230 m radius floating in void.
 */
function buildGround(root, mats, geos, blockout) {
  const W = 460; const D = 460;

  // Main cobblestone town square / plaza ground (inner city ring)
  const plazaGeo = new THREE.CircleGeometry(85, 64);
  plazaGeo.rotateX(-Math.PI / 2);
  geos.push(plazaGeo);
  const plaza = new THREE.Mesh(plazaGeo, mats.cobble);
  plaza.position.y = -1.38;
  plaza.receiveShadow = true;
  root.add(plaza);

  // Dirt / grass outer ring beyond city walls
  const outerGeo = new THREE.RingGeometry(85, 160, 64);
  outerGeo.rotateX(-Math.PI / 2);
  geos.push(outerGeo);
  const outer = new THREE.Mesh(outerGeo, mats.dirt);
  outer.position.y = -1.42;
  outer.receiveShadow = true;
  root.add(outer);

  // Forest ground east (east half)
  const forestGeo = new THREE.CircleGeometry(90, 32, 0, Math.PI);
  forestGeo.rotateX(-Math.PI / 2);
  geos.push(forestGeo);
  const forestFloor = new THREE.Mesh(forestGeo, mats.forestGround);
  forestFloor.position.set(100, -1.45, -20);
  forestFloor.receiveShadow = true;
  root.add(forestFloor);
}

/**
 * ARENA — Central sand amphitheatre.
 * From GreyStone_Village-Arena.jpeg:
 *   - Circular sand pit (warm tan) at centre
 *   - 3 tiers of concentric stone steps rising outward
 *   - Iron fence around outer tier perimeter
 *   - Two fire braziers flanking the entrance arch
 */
function buildArena(root, mats, geos, blockout) {
  const ac = blockout.colliders.find((c) => c.id === 'arena_boundary');
  const r = ac?.radius ?? 11.2;
  const floorY = ac?.floorY ?? -1.39;
  const cx = blockout.anchors.arenaCenter[0];
  const cz = blockout.anchors.arenaCenter[2];

  const group = new THREE.Group();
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

    // Stone ledge lip on each tier
    const ledgeGeo = new THREE.TorusGeometry(outerR, 0.25, 6, 48);
    ledgeGeo.rotateX(Math.PI / 2);
    geos.push(ledgeGeo);
    const ledge = new THREE.Mesh(ledgeGeo, mats.stone);
    ledge.position.y = floorY + (tier + 1) * tierH;
    group.add(ledge);
  }

  // Outer iron fence ring (perimeter of step 3)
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

  // Fence rail
  const railGeo = new THREE.TorusGeometry(fenceR, 0.055, 6, 64);
  railGeo.rotateX(Math.PI / 2);
  geos.push(railGeo);
  const rail = new THREE.Mesh(railGeo, mats.iron);
  rail.position.y = floorY + 1.95;
  group.add(rail);
  const rail2Geo = new THREE.TorusGeometry(fenceR, 0.055, 6, 64);
  rail2Geo.rotateX(Math.PI / 2);
  geos.push(rail2Geo);
  const rail2 = new THREE.Mesh(rail2Geo, mats.iron);
  rail2.position.y = floorY + 1.1;
  group.add(rail2);

  // North entrance arch gap implied by map — add two stone pillars framing it
  const archPillarGeo = new THREE.BoxGeometry(1.4, 4.0, 1.4);
  geos.push(archPillarGeo);
  [-1, 1].forEach((side) => {
    const p = new THREE.Mesh(archPillarGeo, mats.stone);
    p.position.set(side * 2.2, floorY + 1.5, -(fenceR - 0.5));
    p.castShadow = true;
    group.add(p);
  });

  // Fire braziers flanking arena entrance (from arena image)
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

/**
 * TELEPORT GATE PLAZA — From Teleport_Gate-Inn.jpeg:
 *   - Two tall carved stone obelisks (~6 m) on a raised stone platform (3 steps)
 *   - Glowing blue teleport shimmer plane between them
 *   - Cobblestone plaza surroundings
 *   - Lantern post left of gate
 * blockout puts teleport-plaza at mapNormalized [0.434, 0.75] → world [~0, -1.39, ~27]
 */
function buildTeleportGate(root, mats, geos) {
  const group = new THREE.Group();
  // South of arena, slightly toward viewer
  group.position.set(-2, -1.39, 27);
  root.add(group);

  // Stepped stone platform (3 steps, each shrinking)
  const steps = [
    { w: 10, d: 6, h: 0.4 },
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

  // Two obelisk pillars — tall trapezoidal stone columns with carved panels
  const obeliskH = 6.5;
  const obeliskGeo = new THREE.BoxGeometry(1.1, obeliskH, 1.1);
  geos.push(obeliskGeo);
  // Slight taper via scale not geometry — add a cap
  const capGeo = new THREE.ConeGeometry(0.72, 1.0, 4);
  geos.push(capGeo);
  capGeo.rotateY(Math.PI * 0.25);

  [-2.2, 2.2].forEach((ox) => {
    const obelisk = new THREE.Mesh(obeliskGeo, mats.obelisk);
    obelisk.position.set(ox, platformTop + obeliskH * 0.5, 0);
    obelisk.castShadow = true;
    group.add(obelisk);

    // Carved panel inset (recessed rect on front face)
    const panelGeo = new THREE.BoxGeometry(0.6, 3.5, 0.08);
    geos.push(panelGeo);
    const panel = new THREE.Mesh(panelGeo, mats.stone);
    panel.position.set(ox, platformTop + obeliskH * 0.5, -0.56);
    group.add(panel);

    const cap = new THREE.Mesh(capGeo, mats.obelisk);
    cap.position.set(ox, platformTop + obeliskH + 0.5, 0);
    group.add(cap);
  });

  // Teleport shimmer — thin plane between pillars with emissive blue glow
  const shimGeo = new THREE.PlaneGeometry(3.0, obeliskH);
  geos.push(shimGeo);
  const shim = new THREE.Mesh(shimGeo, mats.teleportGlow);
  shim.position.set(0, platformTop + obeliskH * 0.5, 0);
  shim.receiveShadow = false;
  group.add(shim);
  // Back face
  const shimBackGeo = new THREE.PlaneGeometry(3.0, obeliskH);
  geos.push(shimBackGeo);
  const shimBack = new THREE.Mesh(shimBackGeo, mats.teleportGlow);
  shimBack.position.set(0, platformTop + obeliskH * 0.5, 0.05);
  shimBack.rotation.y = Math.PI;
  group.add(shimBack);

  // Lantern post to the left of gate (from image)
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

/**
 * INN — Greystone Inn, east of teleport gate.
 * From Teleport_Gate-Inn.jpeg:
 *   - 2-storey half-timber building, wide frontage (~12 m)
 *   - Dark slate pitched roof
 *   - Warm glowing mullioned windows on both floors
 *   - Chimney stack
 *   - Outdoor bench/table set in front
 */
function buildInn(root, mats, geos) {
  const group = new THREE.Group();
  // East of teleport gate, north-east of spawn — matches greystone-inn mapNormalized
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

  // Pitched roof (two-slope gable)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-7, 0); roofShape.lineTo(7, 0);
  roofShape.lineTo(0, 4); roofShape.closePath();
  const extrudeSettings = { depth: 9.4, bevelEnabled: false };
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, extrudeSettings);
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

  // Ground-floor windows (3 wide windows)
  [-4, 0, 4].forEach((wx) => {
    const winGeo = new THREE.BoxGeometry(2.0, 1.8, 0.15);
    geos.push(winGeo);
    const win = new THREE.Mesh(winGeo, mats.warmGlow); // warm amber glow
    win.position.set(wx, 2.5, -4.58);
    group.add(win);
  });

  // 2nd floor windows (2 wide)
  [-3, 3].forEach((wx) => {
    const winGeo = new THREE.BoxGeometry(2.0, 1.8, 0.15);
    geos.push(winGeo);
    const win = new THREE.Mesh(winGeo, mats.warmGlow);
    win.position.set(wx, 5.8, -4.58);
    group.add(win);
  });

  // Sign board hanging from bracket
  const signBoardGeo = new THREE.BoxGeometry(3.5, 1.0, 0.1);
  geos.push(signBoardGeo);
  const sign = new THREE.Mesh(signBoardGeo, mats.innWood);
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
  const tableTopGeo = new THREE.BoxGeometry(1.8, 0.2, 1.0);
  geos.push(tableTopGeo);
  const tableTop = new THREE.Mesh(tableTopGeo, mats.timber);
  tableTop.position.set(0, -0.6, -5.5);
  group.add(tableTop);

  // Barrel pair at doorway
  const barrelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.9, 10);
  geos.push(barrelGeo);
  [-5.5, 5.5].forEach((bx) => {
    const barrel = new THREE.Mesh(barrelGeo, mats.timber);
    barrel.position.set(bx, -1.0, -4.2);
    barrel.castShadow = true;
    group.add(barrel);
  });
}

/**
 * MARKET ALLEY — GeneralStore-Black_IronForge.jpeg
 * Cobblestone alley with:
 *   LEFT — Blacksmith (Black-Iron Smithy): forge (open fire), anvil, wooden barrels, iron wheel, sword rack
 *   RIGHT — General Store (Twin-Scales): wooden awning canopy, shelf with potion bottles, crates
 *   Shared: hanging lanterns overhead, blue banner poles, cobblestone wet street
 * Position: east of arena, matches black-iron-smithy + twin-scales mapNormalized coords
 */
function buildMarketAlley(root, mats, geos) {
  const group = new THREE.Group();
  // Between arena east and forest entrance, slightly north of teleport gate
  group.position.set(16, -1.39, 8);
  root.add(group);

  // ── ALLEY FLOOR ─────────────────────────────────────────────────
  const alleyFloorGeo = new THREE.BoxGeometry(20, 0.1, 14);
  geos.push(alleyFloorGeo);
  const alleyFloor = new THREE.Mesh(alleyFloorGeo, mats.cobble);
  alleyFloor.position.y = 0.0;
  alleyFloor.receiveShadow = true;
  group.add(alleyFloor);

  // ── SMITHY (LEFT / WEST SIDE) ───────────────────────────────────
  // Main smithy building body
  const smithyBodyGeo = new THREE.BoxGeometry(9, 6.5, 8);
  geos.push(smithyBodyGeo);
  const smithyBody = new THREE.Mesh(smithyBodyGeo, mats.plaster);
  smithyBody.position.set(-8, 3.25, 0);
  smithyBody.castShadow = true;
  smithyBody.receiveShadow = true;
  group.add(smithyBody);

  // Smithy roof
  const sRoofShape = new THREE.Shape();
  sRoofShape.moveTo(-5, 0); sRoofShape.lineTo(5, 0);
  sRoofShape.lineTo(0, 3.2); sRoofShape.closePath();
  const sRoofGeo = new THREE.ExtrudeGeometry(sRoofShape, { depth: 8.4, bevelEnabled: false });
  geos.push(sRoofGeo);
  const sRoof = new THREE.Mesh(sRoofGeo, mats.roof);
  sRoof.position.set(-8, 6.5, -4.2);
  sRoof.castShadow = true;
  group.add(sRoof);

  // Open forge alcove on front (south face) — recessed 1 m
  const forgeAlcoveGeo = new THREE.BoxGeometry(4.5, 4.0, 1.2);
  geos.push(forgeAlcoveGeo);
  const forgeAlcove = new THREE.Mesh(forgeAlcoveGeo, mats.stone);
  forgeAlcove.position.set(-8, 2.0, -4.6);
  group.add(forgeAlcove);

  // Forge fire mouth
  const fireMouthGeo = new THREE.BoxGeometry(2.4, 2.0, 0.3);
  geos.push(fireMouthGeo);
  const fireMouth = new THREE.Mesh(fireMouthGeo, mats.forgeFire);
  fireMouth.position.set(-8.2, 1.8, -4.76);
  group.add(fireMouth);

  // Anvil
  const anvilBaseGeo = new THREE.BoxGeometry(0.8, 0.5, 0.5);
  geos.push(anvilBaseGeo);
  const anvilHornGeo = new THREE.CylinderGeometry(0.1, 0.18, 0.5, 8);
  geos.push(anvilHornGeo);
  const anvilTopGeo = new THREE.BoxGeometry(1.2, 0.25, 0.55);
  geos.push(anvilTopGeo);
  const anvilStandGeo = new THREE.BoxGeometry(0.6, 0.9, 0.4);
  geos.push(anvilStandGeo);
  const anvilStand = new THREE.Mesh(anvilStandGeo, mats.timber);
  anvilStand.position.set(-6.4, 0.45, -3.8);
  group.add(anvilStand);
  const anvilBase = new THREE.Mesh(anvilBaseGeo, mats.iron);
  anvilBase.position.set(-6.4, 1.15, -3.8);
  group.add(anvilBase);
  const anvilTop = new THREE.Mesh(anvilTopGeo, mats.iron);
  anvilTop.position.set(-6.4, 1.52, -3.8);
  group.add(anvilTop);
  const anvilHorn = new THREE.Mesh(anvilHornGeo, mats.iron);
  anvilHorn.rotation.z = Math.PI / 2;
  anvilHorn.position.set(-5.6, 1.4, -3.8);
  group.add(anvilHorn);

  // Blacksmith barrels (3)
  const bBarrelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.95, 10);
  geos.push(bBarrelGeo);
  [[-9.5, 0, -3.5], [-10.2, 0, -2.8], [-10.6, 0.48, -3.3]].forEach(([bx, by, bz], i) => {
    const b = new THREE.Mesh(bBarrelGeo, mats.timber);
    b.position.set(bx, by, bz);
    b.rotation.z = i === 2 ? Math.PI / 2 : 0;
    b.castShadow = true;
    group.add(b);
  });

  // Iron cart wheel (leaning against wall)
  const wheelGeo = new THREE.TorusGeometry(0.72, 0.1, 8, 20);
  geos.push(wheelGeo);
  const wheel = new THREE.Mesh(wheelGeo, mats.iron);
  wheel.rotation.y = 0.3;
  wheel.rotation.x = Math.PI * 0.08;
  wheel.position.set(-11.8, 0.65, -3.9);
  group.add(wheel);

  // Sword rack with 3 swords leaning
  const rackGeo = new THREE.BoxGeometry(0.08, 1.8, 2.2);
  geos.push(rackGeo);
  const rack = new THREE.Mesh(rackGeo, mats.timber);
  rack.position.set(-5.0, 0.9, -4.5);
  group.add(rack);
  for (let si = 0; si < 3; si++) {
    const swordGeo = new THREE.BoxGeometry(0.06, 1.5, 0.08);
    geos.push(swordGeo);
    const sword = new THREE.Mesh(swordGeo, mats.iron);
    sword.position.set(-5.0, 0.75, -4.1 + si * 0.4);
    sword.rotation.x = 0.2;
    group.add(sword);
  }

  // ── GENERAL STORE (RIGHT / EAST SIDE) ──────────────────────────
  // Store body
  const storeBodyGeo = new THREE.BoxGeometry(9, 7.0, 8);
  geos.push(storeBodyGeo);
  const storeBody = new THREE.Mesh(storeBodyGeo, mats.plaster);
  storeBody.position.set(8, 3.5, 0);
  storeBody.castShadow = true;
  storeBody.receiveShadow = true;
  group.add(storeBody);

  // Store roof
  const gRoofShape = new THREE.Shape();
  gRoofShape.moveTo(-5, 0); gRoofShape.lineTo(5, 0);
  gRoofShape.lineTo(0, 3.5); gRoofShape.closePath();
  const gRoofGeo = new THREE.ExtrudeGeometry(gRoofShape, { depth: 8.4, bevelEnabled: false });
  geos.push(gRoofGeo);
  const gRoof = new THREE.Mesh(gRoofGeo, mats.roof);
  gRoof.position.set(8, 7.0, -4.2);
  gRoof.castShadow = true;
  group.add(gRoof);

  // Awning canopy over storefront (fabric lean-to — from image)
  const awningGeo = new THREE.BoxGeometry(8.5, 0.12, 2.8);
  geos.push(awningGeo);
  const awning = new THREE.Mesh(awningGeo, mats.timber);
  awning.position.set(8, 5.4, -5.6);
  awning.rotation.x = -0.22; // slight downward slope
  awning.castShadow = true;
  group.add(awning);

  // Awning support poles
  [4.5, 11.5].forEach((ax) => {
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.07, 3.8, 6);
    geos.push(poleGeo);
    const pole = new THREE.Mesh(poleGeo, mats.timber);
    pole.position.set(ax, 2.3, -6.5);
    group.add(pole);
  });

  // Potion shelf (back wall, visible from alley)
  const shelfGeo = new THREE.BoxGeometry(4.5, 0.15, 0.4);
  geos.push(shelfGeo);
  [[8, 3.0, -4.3], [8, 4.2, -4.3], [8, 5.4, -4.3]].forEach(([sx, sy, sz]) => {
    const shelf = new THREE.Mesh(shelfGeo, mats.timber);
    shelf.position.set(sx, sy, sz);
    group.add(shelf);
    // Potion bottles on each shelf
    const bottleColors = [0x40c8ff, 0xff4040, 0x40ff80, 0xffaa20];
    for (let p = 0; p < 4; p++) {
      const potGeo = new THREE.CylinderGeometry(0.1, 0.12, 0.42, 8);
      geos.push(potGeo);
      const potMat = mats.potionGlass.clone();
      potMat.color.setHex(bottleColors[p % bottleColors.length]);
      potMat.emissive.setHex(bottleColors[p % bottleColors.length]);
      potMat.emissiveIntensity = 0.3;
      const pot = new THREE.Mesh(potGeo, potMat);
      pot.position.set(sx - 1.6 + p * 0.8, sy + 0.3, sz + 0.05);
      group.add(pot);
    }
  });

  // Crates stacked in front of store
  const crateGeo = new THREE.BoxGeometry(1.2, 1.0, 1.0);
  geos.push(crateGeo);
  [[5.5, 0, -4.0], [5.5, 1.0, -4.0], [6.9, 0, -4.0]].forEach(([cx, cy, cz]) => {
    const crate = new THREE.Mesh(crateGeo, mats.timber);
    crate.position.set(cx, cy, cz);
    crate.castShadow = true;
    group.add(crate);
  });

  // ── SHARED: Hanging lanterns on overhead rope ─────────────────
  const ropePoints = [new THREE.Vector3(-11, 5.8, -4), new THREE.Vector3(0, 6.2, -4), new THREE.Vector3(11, 5.8, -4)];
  for (let li = 0; li < 3; li++) {
    const lx = -11 + li * 11;
    const lanternHookGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6);
    geos.push(lanternHookGeo);
    const hook = new THREE.Mesh(lanternHookGeo, mats.iron);
    hook.position.set(lx, 5.5, -4.0);
    group.add(hook);
    const lGeo = new THREE.BoxGeometry(0.42, 0.55, 0.42);
    geos.push(lGeo);
    const lamp = new THREE.Mesh(lGeo, mats.iron);
    lamp.position.set(lx, 4.9, -4.0);
    group.add(lamp);
    const lgGeo = new THREE.BoxGeometry(0.24, 0.35, 0.24);
    geos.push(lgGeo);
    const lglow = new THREE.Mesh(lgGeo, mats.warmGlow);
    lglow.position.set(lx, 4.9, -4.0);
    group.add(lglow);
  }

  // ── Blue guild banners on poles ───────────────────────────────
  [[-8, 7.2, -4], [8, 7.5, -4]].forEach(([bx, by, bz]) => {
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.07, 1.5, 6);
    geos.push(poleGeo);
    const bannerPole = new THREE.Mesh(poleGeo, mats.iron);
    bannerPole.position.set(bx, by, bz);
    group.add(bannerPole);
    const flagGeo = new THREE.BoxGeometry(0.08, 1.8, 1.0);
    geos.push(flagGeo);
    const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ color: 0x1a4a9a, roughness: 0.8 }));
    flag.position.set(bx - 0.6, by - 0.1, bz);
    group.add(flag);
  });
}

/**
 * HALF-TIMBER TOWN RING — The rows of brown-roofed houses visible in both
 * overview images, arranged in concentric rings around the arena.
 * Ring 1: 12 buildings at r≈22  (inner — tightly packed, map shows no gap)
 * Ring 2: 18 buildings at r≈38  (mid ring)
 * Ring 3: 20 buildings at r≈54  (outer ring, slightly smaller buildings)
 */
function buildTownRings(root, mats, geos, blockout) {
  const rng = seededRng(31001);
  const dummy = new THREE.Object3D();
  const ax = blockout.anchors.arenaCenter[0];
  const az = blockout.anchors.arenaCenter[2];
  const floorY = -1.39;

  const rings = [
    { count: 12, radius: 22, w: 7.5, d: 6.0, h: 6.5, roofH: 3.2 },
    { count: 18, radius: 38, w: 8.5, d: 6.5, h: 7.0, roofH: 3.5 },
    { count: 20, radius: 55, w: 9.0, d: 7.0, h: 7.5, roofH: 3.8 },
  ];

  rings.forEach(({ count, radius, w, d, h, roofH }) => {
    // Instanced body
    const bodyGeo = new THREE.BoxGeometry(w, h, d);
    geos.push(bodyGeo);
    const bodies = new THREE.InstancedMesh(bodyGeo, mats.plaster, count);
    bodies.castShadow = bodies.receiveShadow = true;

    // Instanced gable roof (extruded triangle)
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-w * 0.5 - 0.3, 0);
    roofShape.lineTo(w * 0.5 + 0.3, 0);
    roofShape.lineTo(0, roofH);
    roofShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: d + 0.4, bevelEnabled: false });
    geos.push(roofGeo);
    const roofs = new THREE.InstancedMesh(roofGeo, mats.roof, count);
    roofs.castShadow = true;

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng() * 0.08;
      const r = radius + rng() * 2.5 - 1.2;
      const x = ax + Math.cos(a) * r;
      const z = az + Math.sin(a) * r;

      dummy.position.set(x, floorY + h * 0.5, z);
      dummy.rotation.set(0, -a + Math.PI * 0.5, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, floorY + h, z);
      dummy.updateMatrix();
      roofs.setMatrixAt(i, dummy.matrix);
    }
    bodies.instanceMatrix.needsUpdate = roofs.instanceMatrix.needsUpdate = true;
    finaliseInstanced(bodies);
    finaliseInstanced(roofs);
    root.add(bodies, roofs);

    // Chimney stacks (1 per building, offset from ridge)
    const chimneyGeo = new THREE.BoxGeometry(0.8, 1.6, 0.8);
    geos.push(chimneyGeo);
    const chimneys = new THREE.InstancedMesh(chimneyGeo, mats.stone, count);
    chimneys.castShadow = true;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng() * 0.08;
      const r = rings.find((rr) => rr.count === count).radius + rng() * 2.5 - 1.2;
      const x = ax + Math.cos(a) * r;
      const z = az + Math.sin(a) * r;
      dummy.position.set(x + Math.cos(a + 0.4) * 1.5, floorY + h + roofH * 0.65, z + Math.sin(a + 0.4) * 1.5);
      dummy.rotation.set(0, -a + Math.PI * 0.5, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      chimneys.setMatrixAt(i, dummy.matrix);
    }
    chimneys.instanceMatrix.needsUpdate = true;
    finaliseInstanced(chimneys);
    root.add(chimneys);
  });
}

/**
 * OUTER TOWN WALL — From both overview images:
 *   Circular curtain wall around the entire city, ~r=68 m
 *   Corner towers at 8 positions (octagonal layout)
 *   Two main gate openings: south (player spawn) and north (citadel bridge)
 *   Wall height ≈6 m, wall thickness ≈2 m
 */
function buildOuterWall(root, mats, geos, blockout) {
  const rng = seededRng(31002);
  const dummy = new THREE.Object3D();
  const ax = blockout.anchors.arenaCenter[0];
  const az = blockout.anchors.arenaCenter[2];
  const floorY = -1.39;
  const wallR = 68;
  const wallH = 6.5;
  const wallThick = 2.2;
  const wallCount = 24; // segments

  // Wall segments (skip south gate ~seg 0 and north gate ~seg 12)
  const segGeo = new THREE.BoxGeometry(1, wallH, wallThick);
  geos.push(segGeo);
  const segW = (2 * Math.PI * wallR) / wallCount;
  const walledSegs = new THREE.InstancedMesh(segGeo, mats.wallStone, wallCount - 2);
  walledSegs.castShadow = walledSegs.receiveShadow = true;

  let inst = 0;
  for (let i = 0; i < wallCount; i++) {
    if (i === 0 || i === wallCount / 2) continue; // gate gaps south and north
    const a = (i / wallCount) * Math.PI * 2;
    const x = ax + Math.cos(a) * wallR;
    const z = az + Math.sin(a) * wallR;
    dummy.position.set(x, floorY + wallH * 0.5, z);
    dummy.rotation.set(0, -a + Math.PI * 0.5, 0);
    dummy.scale.set(segW + 0.5, 1, 1);
    dummy.updateMatrix();
    walledSegs.setMatrixAt(inst++, dummy.matrix);
  }
  walledSegs.count = inst;
  walledSegs.instanceMatrix.needsUpdate = true;
  finaliseInstanced(walledSegs);
  root.add(walledSegs);

  // Wall walk merlon row (crenellations on top)
  const merlonGeo = new THREE.BoxGeometry(0.9, 1.1, wallThick * 0.8);
  geos.push(merlonGeo);
  const merlonCount = 48;
  const merlons = new THREE.InstancedMesh(merlonGeo, mats.wallStone, merlonCount);
  merlons.castShadow = true;
  for (let i = 0; i < merlonCount; i++) {
    if (i < 2 || (i > merlonCount / 2 - 2 && i < merlonCount / 2 + 2)) continue;
    const a = (i / merlonCount) * Math.PI * 2;
    dummy.position.set(
      ax + Math.cos(a) * wallR,
      floorY + wallH + 0.55,
      az + Math.sin(a) * wallR
    );
    dummy.rotation.set(0, -a + Math.PI * 0.5, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    merlons.setMatrixAt(i, dummy.matrix);
  }
  merlons.instanceMatrix.needsUpdate = true;
  finaliseInstanced(merlons);
  root.add(merlons);

  // 8 corner towers (octagonal positions)
  const towerGeo = new THREE.CylinderGeometry(3.8, 4.2, wallH + 2.5, 8);
  geos.push(towerGeo);
  const towerCapGeo = new THREE.ConeGeometry(4.0, 3.5, 8);
  geos.push(towerCapGeo);
  const towers = new THREE.InstancedMesh(towerGeo, mats.wallStone, 8);
  const towerCaps = new THREE.InstancedMesh(towerCapGeo, mats.roof, 8);
  towers.castShadow = towerCaps.castShadow = true;
  towers.receiveShadow = true;

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = ax + Math.cos(a) * wallR;
    const z = az + Math.sin(a) * wallR;
    dummy.position.set(x, floorY + (wallH + 2.5) * 0.5, z);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    towers.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, floorY + wallH + 2.5 + 1.75, z);
    dummy.updateMatrix();
    towerCaps.setMatrixAt(i, dummy.matrix);
  }
  towers.instanceMatrix.needsUpdate = towerCaps.instanceMatrix.needsUpdate = true;
  finaliseInstanced(towers);
  finaliseInstanced(towerCaps);
  root.add(towers, towerCaps);

  // South gate pillars (arched entrance)
  const gatePillarGeo = new THREE.BoxGeometry(3, wallH + 1, wallThick);
  geos.push(gatePillarGeo);
  [-5, 5].forEach((gx) => {
    const p = new THREE.Mesh(gatePillarGeo, mats.wallStone);
    p.position.set(ax + gx, floorY + (wallH + 1) * 0.5, az + wallR);
    p.castShadow = true;
    root.add(p);
  });

  // North gate toward citadel bridge (smaller archway)
  const northGatePillarGeo = new THREE.BoxGeometry(3, wallH + 1, wallThick);
  geos.push(northGatePillarGeo);
  [-3.5, 3.5].forEach((gx) => {
    const p = new THREE.Mesh(northGatePillarGeo, mats.wallStone);
    p.position.set(ax + gx, floorY + (wallH + 1) * 0.5, az - wallR);
    p.castShadow = true;
    root.add(p);
  });
}

/**
 * SLUM DISTRICT — Slums-BackAlleys.jpeg
 * West quadrant of city (matches slum-alley mapNormalized [0.29, 0.52])
 *   - Cramped dark timber buildings, irregular heights
 *   - Clothes lines between buildings
 *   - Muddy narrow alley floor (dirt)
 *   - Cliff rock face as west backdrop
 *   - Iron-barred tunnel gate (black market entrance) set into cliff
 */
function buildSlums(root, mats, geos, blockout) {
  const rng = seededRng(31003);
  const group = new THREE.Group();
  // West of arena, against the cliff face — matches slum mapNormalized
  group.position.set(-52, -1.39, 10);
  root.add(group);

  // Dirt alley floor
  const alleyGeo = new THREE.BoxGeometry(28, 0.08, 20);
  geos.push(alleyGeo);
  const alley = new THREE.Mesh(alleyGeo, mats.dirt);
  alley.position.y = 0.01;
  alley.receiveShadow = true;
  group.add(alley);

  // Cliff rock face backing (west face)
  const cliffGeo = new THREE.BoxGeometry(32, 22, 4);
  geos.push(cliffGeo);
  const cliffFace = new THREE.Mesh(cliffGeo, mats.cliff);
  cliffFace.position.set(0, 10, -12);
  cliffFace.castShadow = true;
  group.add(cliffFace);

  // Cluster of cramped slum buildings — varied heights, irregular placement
  const slumConfigs = [
    { x: -10, z: -4, w: 7, d: 6, h: 5.5 },
    { x:  -1, z: -3, w: 6, d: 5, h: 7.0 },
    { x:   7, z: -4, w: 7, d: 6, h: 5.0 },
    { x: -11, z:  4, w: 6, d: 5, h: 6.5 },
    { x:   0, z:  5, w: 5.5, d: 5, h: 5.0 },
    { x:   8, z:  4, w: 6, d: 5.5, h: 6.0 },
    { x:  -5, z: -2, w: 4.5, d: 4, h: 4.5 },
  ];

  slumConfigs.forEach(({ x, z, w, d, h }) => {
    // Slum body — dark timber, dilapidated
    const bodyGeo = new THREE.BoxGeometry(w, h, d);
    geos.push(bodyGeo);
    const body = new THREE.Mesh(bodyGeo, mats.timber);
    body.position.set(x, h * 0.5, z);
    body.castShadow = body.receiveShadow = true;
    group.add(body);

    // Flat/low-pitch roof with overhang
    const roofGeo = new THREE.BoxGeometry(w + 1.0, 0.4, d + 0.8);
    geos.push(roofGeo);
    const slumRoofMesh = new THREE.Mesh(roofGeo, mats.slumRoof);
    slumRoofMesh.position.set(x, h + 0.2, z);
    slumRoofMesh.castShadow = true;
    group.add(slumRoofMesh);

    // Glowing window (warm amber)
    if (rng() > 0.3) {
      const winGeo = new THREE.BoxGeometry(0.9, 0.8, 0.1);
      geos.push(winGeo);
      const win = new THREE.Mesh(winGeo, mats.warmGlow);
      win.position.set(x + rng() * 2 - 1, h * 0.55, z - d * 0.5 - 0.06);
      group.add(win);
    }
  });

  // Clothes lines between buildings
  const linePositions = [
    [[-8, 5.5, 0], [4, 4.8, 0]],
    [[-1, 7.2, 1], [8, 5.2, 1]],
  ];
  linePositions.forEach(([a, b]) => {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const lineGeo = new THREE.BoxGeometry(len, 0.04, 0.04);
    geos.push(lineGeo);
    const line = new THREE.Mesh(lineGeo, mats.iron);
    line.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    line.rotation.y = Math.atan2(b[2] - a[2], b[0] - a[0]);
    group.add(line);

    // Hanging cloth items on line
    for (let ci = 0; ci < 3; ci++) {
      const t = 0.25 + ci * 0.25;
      const clothGeo = new THREE.BoxGeometry(0.5, 0.7, 0.02);
      geos.push(clothGeo);
      const cloth = new THREE.Mesh(clothGeo, mats.plaster);
      cloth.material = cloth.material.clone();
      cloth.material.color.setHex(ci % 2 ? 0x506070 : 0xe8e0d4);
      cloth.position.set(
        a[0] + (b[0] - a[0]) * t,
        (a[1] + b[1]) / 2 - 0.5,
        (a[2] + b[2]) / 2 + 0.1
      );
      group.add(cloth);
    }
  });

  // Tunnel gate (iron-barred entrance to black market, set into cliff)
  const tunnelArchGeo = new THREE.BoxGeometry(3.8, 4.5, 1.0);
  geos.push(tunnelArchGeo);
  const tunnelArch = new THREE.Mesh(tunnelArchGeo, mats.stone);
  tunnelArch.position.set(0, 2.0, -11.5);
  tunnelArch.castShadow = true;
  group.add(tunnelArch);

  // Iron bars on gate
  const barGeo = new THREE.CylinderGeometry(0.07, 0.07, 3.8, 6);
  geos.push(barGeo);
  for (let bi = 0; bi < 5; bi++) {
    const bar = new THREE.Mesh(barGeo, mats.iron);
    bar.position.set(-1.6 + bi * 0.8, 1.9, -11.0);
    bar.castShadow = true;
    group.add(bar);
  }
  const hBarGeo = new THREE.BoxGeometry(3.8, 0.12, 0.12);
  geos.push(hBarGeo);
  [[1.0], [3.2]].forEach(([hy]) => {
    const hBar = new THREE.Mesh(hBarGeo, mats.iron);
    hBar.position.set(0, hy, -11.0);
    group.add(hBar);
  });

  // Barrel and pots near tunnel entrance
  const potGeo = new THREE.CylinderGeometry(0.5, 0.42, 0.9, 10);
  geos.push(potGeo);
  const pot = new THREE.Mesh(potGeo, mats.stone);
  pot.position.set(-3.0, 0.45, -10.5);
  group.add(pot);
}

/**
 * TWIN-CREST CITADEL — On the elevated cliff north of city.
 * From floor_overview + GreyStone_Village-Arena:
 *   - Main octagonal keep body (~r=18, h=22) with rough stone texture
 *   - 4 corner round towers at corners (r=4, h=28)
 *   - Each tower has a conical cap (dark slate)
 *   - Central dome on keep roof (from all images — distinctive feature)
 *   - Gatehouse + drawbridge approach on south face
 *   - Courtyard inside (stone ground)
 *   - Elevated on rocky cliff platform
 */
function buildCitadel(root, mats, geos, blockout) {
  const sc = blockout.sanctum.center; // [-18, 14, -82]
  const group = new THREE.Group();
  group.position.set(sc[0], 0, sc[2]);
  root.add(group);

  const baseY = sc[1]; // 14 m elevation

  // ── CLIFF PLATFORM ───────────────────────────────────────────
  const cliffH = baseY + 1.5;
  const cliffPlatGeo = new THREE.CylinderGeometry(38, 44, cliffH, 12);
  geos.push(cliffPlatGeo);
  const cliffPlat = new THREE.Mesh(cliffPlatGeo, mats.cliff);
  cliffPlat.position.y = cliffH * 0.5 - 1.5;
  cliffPlat.receiveShadow = true;
  cliffPlat.castShadow = true;
  group.add(cliffPlat);

  // Cliff top stone surface
  const cliffTopGeo = new THREE.CylinderGeometry(37, 37, 0.8, 12);
  geos.push(cliffTopGeo);
  const cliffTop = new THREE.Mesh(cliffTopGeo, mats.wallStone);
  cliffTop.position.y = cliffH - 0.4;
  cliffTop.receiveShadow = true;
  group.add(cliffTop);

  // ── OUTER CITADEL CURTAIN WALL ───────────────────────────────
  const cwR = 26;
  const cwH = 8.0;
  const cwCount = 16;
  const cwSegW = (2 * Math.PI * cwR) / cwCount;
  const cwGeo = new THREE.BoxGeometry(1, cwH, 2.0);
  geos.push(cwGeo);
  const cwSegs = new THREE.InstancedMesh(cwGeo, mats.wallStone, cwCount - 1);
  cwSegs.castShadow = cwSegs.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let cwInst = 0;
  for (let i = 0; i < cwCount; i++) {
    if (i === cwCount - 2) continue; // south gate gap for drawbridge
    const a = (i / cwCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * cwR, baseY + cwH * 0.5, Math.sin(a) * cwR);
    dummy.rotation.set(0, -a + Math.PI * 0.5, 0);
    dummy.scale.set(cwSegW + 0.5, 1, 1);
    dummy.updateMatrix();
    cwSegs.setMatrixAt(cwInst++, dummy.matrix);
  }
  cwSegs.count = cwInst;
  cwSegs.instanceMatrix.needsUpdate = true;
  finaliseInstanced(cwSegs);
  group.add(cwSegs);

  // ── MAIN KEEP (octagonal) ────────────────────────────────────
  const keepR = 14;
  const keepH = 22;
  const keepGeo = new THREE.CylinderGeometry(keepR, keepR + 1.5, keepH, 8);
  geos.push(keepGeo);
  const keep = new THREE.Mesh(keepGeo, mats.stone);
  keep.position.y = baseY + keepH * 0.5;
  keep.castShadow = keep.receiveShadow = true;
  group.add(keep);

  // ── 4 ROUND CORNER TOWERS ────────────────────────────────────
  const towerR = 3.8;
  const towerH = 28;
  const towerGeo = new THREE.CylinderGeometry(towerR, towerR + 0.5, towerH, 10);
  geos.push(towerGeo);
  const towerCapGeo = new THREE.ConeGeometry(towerR + 0.3, 5.5, 10);
  geos.push(towerCapGeo);
  const towers = new THREE.InstancedMesh(towerGeo, mats.stone, 4);
  const towerCaps = new THREE.InstancedMesh(towerCapGeo, mats.roof, 4);
  towers.castShadow = towerCaps.castShadow = true;
  towers.receiveShadow = true;

  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.25 + (i * Math.PI) * 0.5;
    const dist = keepR + 2.5;
    dummy.position.set(Math.cos(a) * dist, baseY + towerH * 0.5, Math.sin(a) * dist);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    towers.setMatrixAt(i, dummy.matrix);
    dummy.position.set(Math.cos(a) * dist, baseY + towerH + 2.75, Math.sin(a) * dist);
    dummy.updateMatrix();
    towerCaps.setMatrixAt(i, dummy.matrix);
  }
  towers.instanceMatrix.needsUpdate = towerCaps.instanceMatrix.needsUpdate = true;
  finaliseInstanced(towers);
  finaliseInstanced(towerCaps);
  group.add(towers, towerCaps);

  // ── CENTRAL DOME (most prominent landmark — all 5 images show it) ──
  const domeR = 8.5;
  const domeGeo = new THREE.SphereGeometry(domeR, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  geos.push(domeGeo);
  const dome = new THREE.Mesh(domeGeo, mats.citadelDome);
  dome.position.y = baseY + keepH + 0.5;
  dome.castShadow = true;
  group.add(dome);

  // Dome drum base ring
  const drumGeo = new THREE.CylinderGeometry(domeR, domeR, 2.5, 24);
  geos.push(drumGeo);
  const drum = new THREE.Mesh(drumGeo, mats.stone);
  drum.position.y = baseY + keepH - 0.8;
  drum.castShadow = true;
  group.add(drum);

  // Dome lantern finial at top
  const finialGeo = new THREE.CylinderGeometry(0.5, 0.8, 2.0, 8);
  geos.push(finialGeo);
  const finial = new THREE.Mesh(finialGeo, mats.citadelDome);
  finial.position.y = baseY + keepH + domeR * 0.72 + 1.5;
  group.add(finial);

  // ── GATEHOUSE — south-facing, connects to drawbridge ─────────
  const gateHouseGeo = new THREE.BoxGeometry(10, 14, 6);
  geos.push(gateHouseGeo);
  const gateHouse = new THREE.Mesh(gateHouseGeo, mats.wallStone);
  gateHouse.position.set(0, baseY + 7, cwR - 1);
  gateHouse.castShadow = gateHouse.receiveShadow = true;
  group.add(gateHouse);

  // Gatehouse arch opening (cut appearance via dark box inset)
  const archGeo = new THREE.BoxGeometry(4.5, 7.5, 7);
  geos.push(archGeo);
  const archDark = new THREE.Mesh(archGeo, mats.cliff);
  archDark.position.set(0, baseY + 3.5, cwR + 0.5);
  group.add(archDark);

  // Twin-Crest emblems (two disc plates flanking gate)
  const emblemGeo = new THREE.CylinderGeometry(2.0, 2.0, 0.3, 24);
  geos.push(emblemGeo);
  emblemGeo.rotateX(Math.PI / 2);
  [-5, 5].forEach((ex) => {
    const emblem = new THREE.Mesh(emblemGeo, mats.iron);
    emblem.position.set(ex, baseY + 11, cwR + 0.2);
    group.add(emblem);
  });

  // ── DRAWBRIDGE ───────────────────────────────────────────────
  const bridgeAnchor = blockout.anchors.bridgeApproach; // [-18, 14, -28]
  const bridgeLen = Math.abs(sc[2] - bridgeAnchor[2]) + cwR - 2;
  const bridgeGeo = new THREE.BoxGeometry(8, 1.0, bridgeLen);
  geos.push(bridgeGeo);
  const bridge = new THREE.Mesh(bridgeGeo, mats.wallStone);
  bridge.position.set(0, baseY - 0.4, cwR + bridgeLen * 0.5 - 0.5);
  bridge.castShadow = bridge.receiveShadow = true;
  group.add(bridge);

  // Bridge side rails
  const bridgeRailGeo = new THREE.BoxGeometry(0.4, 1.4, bridgeLen);
  geos.push(bridgeRailGeo);
  [-4.3, 4.3].forEach((rx) => {
    const rail = new THREE.Mesh(bridgeRailGeo, mats.stone);
    rail.position.set(rx, baseY + 0.7, cwR + bridgeLen * 0.5 - 0.5);
    rail.castShadow = true;
    group.add(rail);
  });

  // ── INTERNAL COURTYARD ───────────────────────────────────────
  const courtGeo = new THREE.CircleGeometry(13, 24);
  courtGeo.rotateX(-Math.PI / 2);
  geos.push(courtGeo);
  const court = new THREE.Mesh(courtGeo, mats.wallStone);
  court.position.y = baseY + 0.1;
  court.receiveShadow = true;
  group.add(court);
}

/**
 * PINE FOREST — East of the city.
 * From floor_overview: dense dark green pine trees, winding dirt path
 * From GeneralStore image background: tall pines visible
 */
function buildForest(root, mats, geos) {
  const rng = seededRng(31004);

  // 80 pine trees scattered east of the outer wall
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 3.2, 7);
  geos.push(trunkGeo);
  const canopy1Geo = new THREE.ConeGeometry(2.6, 5.5, 7);
  geos.push(canopy1Geo);
  const canopy2Geo = new THREE.ConeGeometry(1.9, 4.2, 7);
  geos.push(canopy2Geo);
  const canopy3Geo = new THREE.ConeGeometry(1.2, 3.0, 7);
  geos.push(canopy3Geo);

  const treeCount = 80;
  const trunks = new THREE.InstancedMesh(trunkGeo, mats.pineTrunk, treeCount);
  const canopy1s = new THREE.InstancedMesh(canopy1Geo, mats.pine, treeCount);
  const canopy2s = new THREE.InstancedMesh(canopy2Geo, mats.pine, treeCount);
  const canopy3s = new THREE.InstancedMesh(canopy3Geo, mats.pine, treeCount);
  trunks.castShadow = canopy1s.castShadow = canopy2s.castShadow = canopy3s.castShadow = true;
  trunks.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i++) {
    // East-southeast sector: x 70-190, z -60 to 80
    const x = 70 + rng() * 120;
    const z = -60 + rng() * 140;
    const scale = 0.7 + rng() * 0.8;
    const h = 3.2 * scale;

    dummy.position.set(x, -1.39 + h * 0.5, z);
    dummy.scale.setScalar(scale);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, -1.39 + h + 1.8 * scale, z);
    dummy.updateMatrix();
    canopy1s.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, -1.39 + h + 4.0 * scale, z);
    dummy.updateMatrix();
    canopy2s.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, -1.39 + h + 6.0 * scale, z);
    dummy.updateMatrix();
    canopy3s.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopy1s.instanceMatrix.needsUpdate = canopy2s.instanceMatrix.needsUpdate = canopy3s.instanceMatrix.needsUpdate = true;
  finaliseInstanced(trunks);
  finaliseInstanced(canopy1s);
  finaliseInstanced(canopy2s);
  finaliseInstanced(canopy3s);
  root.add(trunks, canopy1s, canopy2s, canopy3s);

  // Winding dirt path from city east gate to forest (visible in overview map)
  const pathSegments = [
    [68, -1.4, 0], [85, -1.42, -10], [105, -1.44, -15],
    [128, -1.46, -20], [150, -1.46, -35], [170, -1.46, -55],
  ];
  for (let pi = 0; pi < pathSegments.length - 1; pi++) {
    const a = pathSegments[pi];
    const b = pathSegments[pi + 1];
    const dx = b[0] - a[0]; const dz = b[2] - a[2];
    const len = Math.hypot(dx, dz);
    const pGeo = new THREE.BoxGeometry(5, 0.12, len);
    geos.push(pGeo);
    const path = new THREE.Mesh(pGeo, mats.dirt);
    path.position.set((a[0] + b[0]) / 2, -1.44, (a[2] + b[2]) / 2);
    path.rotation.y = Math.atan2(dx, dz);
    path.receiveShadow = true;
    root.add(path);
  }
}

/**
 * MINE CANYON — Northeast, beyond the forest.
 * From floor_overview/webp: winding canyon path, wooden mine structure, ore crystals
 */
function buildMineCanyon(root, mats, geos) {
  const rng = seededRng(31005);
  const group = new THREE.Group();
  group.position.set(155, -1.39, -60);
  root.add(group);

  // Canyon cliff walls (two facing sides)
  const canyonWallGeo = new THREE.BoxGeometry(8, 24, 55);
  geos.push(canyonWallGeo);
  [-12, 12].forEach((cx) => {
    const wall = new THREE.Mesh(canyonWallGeo, mats.cliff);
    wall.position.set(cx, 10, 0);
    wall.castShadow = wall.receiveShadow = true;
    group.add(wall);
  });

  // Mine entrance frame
  const mineFrameGeo = new THREE.BoxGeometry(7, 8, 1.5);
  geos.push(mineFrameGeo);
  const mineFrame = new THREE.Mesh(mineFrameGeo, mats.timber);
  mineFrame.position.set(0, 3.5, -26);
  mineFrame.castShadow = true;
  group.add(mineFrame);
  // Dark tunnel inside
  const tunnelGeo = new THREE.BoxGeometry(5, 6, 3);
  geos.push(tunnelGeo);
  const tunnel = new THREE.Mesh(tunnelGeo, mats.cliff);
  tunnel.position.set(0, 2.8, -27);
  group.add(tunnel);

  // Wooden mine tower/headframe
  const towerLegGeo = new THREE.CylinderGeometry(0.22, 0.26, 10, 6);
  geos.push(towerLegGeo);
  for (let li = 0; li < 4; li++) {
    const lx = (li % 2 === 0 ? -2.2 : 2.2);
    const lz = (li < 2 ? -2.2 : 2.2);
    const leg = new THREE.Mesh(towerLegGeo, mats.timber);
    leg.position.set(lx, 4.5, lz - 10);
    leg.rotation.z = lx > 0 ? -0.08 : 0.08;
    leg.castShadow = true;
    group.add(leg);
  }
  const headframeGeo = new THREE.BoxGeometry(6, 1, 6);
  geos.push(headframeGeo);
  const headframe = new THREE.Mesh(headframeGeo, mats.timber);
  headframe.position.set(0, 9.5, -10);
  group.add(headframe);

  // Ore crystal clusters (blue-grey, east side)
  const crystalGeo = new THREE.OctahedronGeometry(0.9);
  geos.push(crystalGeo);
  for (let ci = 0; ci < 8; ci++) {
    const crystal = new THREE.Mesh(crystalGeo, mats.oreCrystal);
    crystal.position.set(
      10 + rng() * 4,
      rng() * 6 + 1,
      -20 + rng() * 30
    );
    crystal.scale.set(0.5 + rng() * 0.9, 0.8 + rng() * 1.4, 0.5 + rng() * 0.9);
    crystal.rotation.y = rng() * Math.PI;
    group.add(crystal);
  }

  // Rail track segments
  const railGeo = new THREE.BoxGeometry(0.15, 0.12, 36);
  geos.push(railGeo);
  [-1.0, 1.0].forEach((rx) => {
    const rail = new THREE.Mesh(railGeo, mats.iron);
    rail.position.set(rx, 0.06, -8);
    group.add(rail);
  });
  // Cross ties
  const tieGeo = new THREE.BoxGeometry(3.0, 0.14, 0.4);
  geos.push(tieGeo);
  for (let ti = 0; ti < 8; ti++) {
    const tie = new THREE.Mesh(tieGeo, mats.timber);
    tie.position.set(0, 0.0, -24 + ti * 4.5);
    group.add(tie);
  }
}

/**
 * CLIFF RING — The floating island's ragged edge cliff visible in overview.
 * Dark rocky wall surrounding the entire floor plateau.
 */
function buildIslandCliffs(root, mats, geos) {
  const cliffR = 190;
  const cliffH = 24;
  const segments = 32;

  // Outer cliff cylinder (inward-facing ring)
  const cliffGeo = new THREE.CylinderGeometry(cliffR, cliffR + 8, cliffH, segments, 1, true);
  geos.push(cliffGeo);
  const cliff = new THREE.Mesh(cliffGeo, mats.cliff);
  cliff.position.y = -1.39 - cliffH * 0.5 + 1;
  cliff.receiveShadow = true;
  root.add(cliff);

  // Island top edge (thin disc to cap the cliff)
  const edgeGeo = new THREE.RingGeometry(160, cliffR, segments);
  edgeGeo.rotateX(-Math.PI / 2);
  geos.push(edgeGeo);
  const edge = new THREE.Mesh(edgeGeo, mats.forestGround);
  edge.position.y = -1.42;
  edge.receiveShadow = true;
  root.add(edge);
}

// ─── MAIN EXPORT ────────────────────────────────────────────────────────────

export function buildFloor31World(scene, blockout) {
  const root = new THREE.Group();
  root.name = 'Floor31_GreystoneVillage';
  const geos = [];

  const { mats, dispose: disposeMats } = createAnimeMaterials();

  // Build all zones in map order (south → north, west→east)
  buildIslandCliffs(root, mats, geos);
  buildGround(root, mats, geos, blockout);
  buildOuterWall(root, mats, geos, blockout);
  buildArena(root, mats, geos, blockout);
  buildTeleportGate(root, mats, geos);
  buildInn(root, mats, geos);
  buildMarketAlley(root, mats, geos);
  buildTownRings(root, mats, geos, blockout);
  buildSlums(root, mats, geos, blockout);
  buildCitadel(root, mats, geos, blockout);
  buildForest(root, mats, geos);
  buildMineCanyon(root, mats, geos);

  scene.add(root);

  return {
    group: root,
    dispose() {
      scene.remove(root);
      geos.forEach((g) => g.dispose());
      disposeMats();
    },
  };
}
