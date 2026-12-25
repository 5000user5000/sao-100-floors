/**
 * SAO 100 Floors — Floor 059: Danac Town & Medieval Windmill Architecture
 * Reuses battle-tested medieval builders from ../floor-001/town-assets.js
 * and adds Danac's signature Coldsteel Windmills, Talia's Blast Forge,
 * Warmstone Tavern, and Medieval Stonework Corbel-Arch Overlook.
 */

import * as THREE from 'three';
import {
  buildStreetLamp,
  buildSouthGatehouse,
  buildStonePlanterAndBench,
  buildPlazaBuntingGarlands
} from '../floor-001/town-assets.js';

/**
 * Half-timbered town house, maintained by Floor 059.
 * Copied unchanged from docs/demos/floor-001/town-assets.js at 61e3facc (MIT), because
 * Floor 001 removed this export in ba77f0d5 (Issue #847).
 */
function buildMedievalTownHouse(mats, { w = 9.5, h = 9.5, d = 8.4, useSlate = false, hasAwning = true } = {}) {
  const g = new THREE.Group();
  const { limestoneMat, tudorMat, terracottaMat, slateRoofMat, oakWoodMat, wroughtIronMat, brassMat, windowGlassMat, contactShadowMat } = mats;

  // Soft Baked Contact Shadow Apron under building footprint (grounds architecture cleanly on cobbles!)
  if (contactShadowMat) {
    const aoApron = new THREE.Mesh(new THREE.PlaneGeometry(w + 3.2, d + 3.2), contactShadowMat);
    aoApron.rotation.x = -Math.PI / 2;
    aoApron.position.y = 0.055;
    g.add(aoApron);
  }

  // Ground Floor: Heavy Carved Limestone Base + Corner Stone Quoins
  const groundH = h * 0.42;
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, groundH, d), limestoneMat);
  base.position.y = groundH / 2;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);
  [-w / 2, w / 2].forEach(qx => {
    const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.42, groundH, 0.44), limestoneMat);
    quoin.position.set(qx, groundH / 2, d / 2);
    g.add(quoin);
  });

  // Cantilevered Upper Half-Timbered Tudor Story (overhangs ground story authentically!)
  const upperH = h * 0.58;
  const uw = w + 0.7;
  const ud = d + 0.7;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(uw, upperH, ud), tudorMat);
  upper.position.y = groundH + upperH / 2;
  upper.castShadow = true;
  upper.receiveShadow = true;
  g.add(upper);

  // TRUE 3D PROTRUDING TUDOR OAK TIMBER RELIEF + DEEP RECESSED PHYSICAL REFLECTIVE WINDOWS!
  const frontZ = ud / 2 + 0.05;
  // Horizontal oak stringcourses & vertical structural timber posts
  [groundH + 0.14, groundH + upperH * 0.5, h - 0.12].forEach(by => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(uw + 0.12, 0.24, 0.18), oakWoodMat);
    rail.position.set(0, by, frontZ);
    rail.castShadow = true;
    g.add(rail);
  });
  [-uw / 2 + 0.14, -uw * 0.18, uw * 0.18, uw / 2 - 0.14].forEach(px => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, upperH + 0.06, 0.18), oakWoodMat);
    post.position.set(px, groundH + upperH / 2, frontZ);
    post.castShadow = true;
    g.add(post);
  });

  // Deeply Recessed 3D Casement Windows (Reflective Physical Glass catching live sky + 3D sills & mullions!)
  [-uw * 0.33, 0, uw * 0.33].forEach((wx, idx) => {
    const ww = idx === 1 ? 1.85 : 1.35;
    const wh = 1.95;
    const wy = groundH + upperH * 0.55;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.28, wh + 0.28, 0.22), oakWoodMat);
    frame.position.set(wx, wy, frontZ + 0.02);
    frame.castShadow = true;
    g.add(frame);

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), windowGlassMat);
    glass.position.set(wx, wy, frontZ + 0.14);
    g.add(glass);

    // 3D Cross Mullions & Protruding Oak Window Sill
    const mV = new THREE.Mesh(new THREE.BoxGeometry(0.08, wh, 0.08), oakWoodMat);
    mV.position.set(wx, wy, frontZ + 0.16);
    const mH = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.08, 0.08), oakWoodMat);
    mH.position.set(wx, wy, frontZ + 0.16);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.44, 0.16, 0.38), oakWoodMat);
    sill.position.set(wx, wy - wh / 2 - 0.12, frontZ + 0.12);
    g.add(mV, mH, sill);
  });

  // Dark Oak Corbel Beams supporting the overhang
  for (let i = -2; i <= 2; i++) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, d + 1.05), oakWoodMat);
    beam.position.set(i * (w * 0.2), groundH + 0.04, 0);
    beam.castShadow = true;
    g.add(beam);
  }

  // True Half-Timbered Triangular Gable Walls (Plaster with properly normalized architectural UVs — ZERO tiling bug!)
  const roofH = h * 0.56;
  const halfW = uw * 0.5;
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-halfW, 0);
  gableShape.lineTo(halfW, 0);
  gableShape.lineTo(0, roofH);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: ud, bevelEnabled: false });
  gableGeo.translate(0, 0, -ud / 2);
  // Normalize ExtrudeGeometry world-unit UVs so real Poly Haven lime plaster renders at natural 1:1 scale!
  const gUv = gableGeo.attributes.uv;
  for (let i = 0; i < gUv.count; i++) {
    gUv.setXY(i, gUv.getX(i) * 0.14, gUv.getY(i) * 0.14);
  }
  gUv.needsUpdate = true;
  const gableMesh = new THREE.Mesh(gableGeo, tudorMat);
  gableMesh.position.y = h - 0.08;
  gableMesh.castShadow = true;
  gableMesh.receiveShadow = true;
  g.add(gableMesh);

  // Real 3D Diagonal Tudor Corner X-Braces on Upper Story Facade (no flat painted lines!)
  const bayW = uw * 0.32;
  const bayH = upperH * 0.48;
  const diagLen = Math.hypot(bayW * 0.85, bayH * 0.85);
  const diagAng = Math.atan2(bayH, bayW);
  [-uw * 0.33, uw * 0.33].forEach(cx => {
    [-1, 1].forEach(dir => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.16, 0.14), oakWoodMat);
      strut.position.set(cx, groundH + upperH * 0.26, frontZ - 0.01);
      strut.rotation.z = dir * diagAng;
      g.add(strut);
    });
  });

  // 3D Gable King-Post, Collar Beam, Diagonal Gable Struts & Attic Window
  const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, roofH * 0.90, 0.18), oakWoodMat);
  kingPost.position.set(0, h + roofH * 0.45, frontZ);
  g.add(kingPost);
  const collarBeam = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.12, 0.22, 0.18), oakWoodMat);
  collarBeam.position.set(0, h + roofH * 0.44, frontZ);
  g.add(collarBeam);
  [-1, 1].forEach(side => {
    const gStrut = new THREE.Mesh(new THREE.BoxGeometry(halfW * 0.52, 0.16, 0.16), oakWoodMat);
    gStrut.position.set(side * halfW * 0.34, h + roofH * 0.22, frontZ);
    gStrut.rotation.z = side * 0.72;
    g.add(gStrut);
  });
  const atticWin = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.35, 0.22), oakWoodMat);
  atticWin.position.set(0, h + roofH * 0.34, frontZ + 0.02);
  g.add(atticWin);
  const atticGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.05), windowGlassMat);
  atticGlass.position.set(0, h + roofH * 0.34, frontZ + 0.14);
  g.add(atticGlass);

  // Two Overhanging Sloped Shingle Roof Slabs + Carved Oak Gable Bargeboards
  const roofMat = useSlate ? slateRoofMat : terracottaMat;
  const slopeLen = Math.hypot(halfW + 0.65, roofH + 0.35);
  const slopeAng = Math.atan2(roofH, halfW);
  const roofLenZ = d + 2.0;
  [-1, 1].forEach(side => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.26, roofLenZ), roofMat);
    slab.position.set(side * (halfW * 0.5 + 0.12), h + roofH * 0.5 + 0.08, 0);
    slab.rotation.z = -side * slopeAng;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);

    [-roofLenZ / 2, roofLenZ / 2].forEach(fz => {
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.1, 0.34, 0.24), oakWoodMat);
      fascia.position.set(side * (halfW * 0.5 + 0.12), h + roofH * 0.5 + 0.05, fz);
      fascia.rotation.z = -side * slopeAng;
      g.add(fascia);
    });
  });
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, roofLenZ + 0.3), oakWoodMat);
  ridgeBeam.position.set(0, h + roofH + 0.18, 0);
  g.add(ridgeBeam);

  // Window Flower Boxes overflowing with Crimson & Gold Blossoms under Upper Casements!
  const boxFoliageMat = new THREE.MeshStandardMaterial({ color: 0x2d6428, roughness: 0.85 });
  const redBloomMat = new THREE.MeshStandardMaterial({ color: 0xc92a3e, roughness: 0.7 });
  const goldBloomMat = new THREE.MeshStandardMaterial({ color: 0xf2bc38, roughness: 0.7 });
  [-1.0, 1.0].forEach((side, idx) => {
    const fbx = side * (uw * 0.33);
    const fby = groundH + upperH * 0.22;
    const fbz = frontZ + 0.24;
    const planter = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.28, 0.36), oakWoodMat);
    planter.position.set(fbx, fby, fbz);
    g.add(planter);
    for (let k = -2; k <= 2; k++) {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), k % 2 === 0 ? boxFoliageMat : (idx === 0 ? redBloomMat : goldBloomMat));
      bush.position.set(fbx + k * 0.28, fby + 0.22, fbz);
      g.add(bush);
    }
  });

  // Stone Chimney Stack rising through roof
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.15, roofH * 0.92, 1.15), limestoneMat);
  chimney.position.set(w * 0.28, h + roofH * 0.52, -d * 0.22);
  chimney.castShadow = true;
  g.add(chimney);

  // Ground-Floor Arched Stone Doorway, Recessed Oak Door & Stone Entry Step
  const step = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.22, 1.0), limestoneMat);
  step.position.set(0, 0.11, d / 2 + 0.45);
  step.receiveShadow = true;
  g.add(step);
  const doorArch = new THREE.Mesh(new THREE.BoxGeometry(2.65, 3.3, 0.42), limestoneMat);
  doorArch.position.set(0, 1.65, d / 2 + 0.08);
  g.add(doorArch);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.95, 2.85, 0.46), oakWoodMat);
  door.position.set(0, 1.42, d / 2 + 0.10);
  g.add(door);

  if (hasAwning) {
    const awnMat = useSlate ? mats.awningAzureMat : mats.awningCrimsonMat;
    const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 0.14, 2.05), awnMat);
    awning.position.set(0, groundH - 0.25, d / 2 + 0.92);
    awning.rotation.x = 0.28;
    awning.castShadow = true;
    g.add(awning);

    // Front Scalloped Valance Flap & Forged Iron Support Brackets
    const valance = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 0.28, 0.06), awnMat);
    valance.position.set(0, groundH - 0.62, d / 2 + 1.88);
    g.add(valance);
    [-w * 0.34, w * 0.34].forEach(bx => {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.85), wroughtIronMat);
      brace.position.set(bx, groundH - 0.52, d / 2 + 0.88);
      brace.rotation.x = -0.32;
      g.add(brace);
    });

    // Authentic Hanging Wrought-Iron Medieval Guild Signboard!
    const signArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.35), wroughtIronMat);
    signArm.position.set(-w * 0.36, groundH + 0.1, d / 2 + 0.65);
    g.add(signArm);
    const signPlaque = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.96), oakWoodMat);
    signPlaque.position.set(-w * 0.36, groundH - 0.42, d / 2 + 0.92);
    signPlaque.castShadow = true;
    g.add(signPlaque);
    const signCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.11, 12), brassMat);
    signCrest.rotation.z = Math.PI / 2;
    signCrest.position.set(-w * 0.36, groundH - 0.42, d / 2 + 0.92);
    g.add(signCrest);
  }

  // Wrought-Iron Wall Lantern with Warm Bloom-Ready Amber Glass
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.72), wroughtIronMat);
  bracket.position.set(w * 0.34, groundH - 0.45, d / 2 + 0.34);
  g.add(bracket);
  const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), mats.warmLanternMat);
  bulb.position.set(w * 0.34, groundH - 0.72, d / 2 + 0.62);
  g.add(bulb);

  return g;
}

export function buildDanacTown(scene, mats, pbr) {
  const { matCobble, matDeckStone, matStone, matPlaster, matRoof, matColdsteel, matWood, matSail, matGold } = pbr;
  const windmillRotors = [];
  const forgeLights = [];
  const colliders = [];
  const townGroup = new THREE.Group();

  // 1. Cobblestone Town Plaza, Mill Row & Connecting Roads (uniform top surface at y = 0.12 m)
  const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(30, 30.6, 0.24, 48), matCobble);
  plazaDisc.position.set(0, 0.0, 0);
  plazaDisc.receiveShadow = true;
  townGroup.add(plazaDisc);

  const millRoad = new THREE.Mesh(new THREE.BoxGeometry(126, 0.22, 15), matCobble);
  millRoad.position.set(0, 0.01, -28);
  millRoad.receiveShadow = true;
  townGroup.add(millRoad);

  const northRoad = new THREE.Mesh(new THREE.BoxGeometry(10, 0.22, 82), matCobble);
  northRoad.position.set(0, 0.01, -41);
  northRoad.receiveShadow = true;
  townGroup.add(northRoad);

  const southPath = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.16, 44), matCobble);
  southPath.position.set(0, 0.04, 22);
  southPath.receiveShadow = true;
  townGroup.add(southPath);

  const westRoad = new THREE.Mesh(new THREE.BoxGeometry(64, 0.18, 7.6), matCobble);
  westRoad.position.set(-44, 0.03, 4);
  westRoad.receiveShadow = true;
  townGroup.add(westRoad);

  // 2. Teleport Gate Arch + Central Plaza Wind-Vane Fountain & Buntings
  {
    const gate = new THREE.Group();
    const pL = new THREE.Mesh(new THREE.BoxGeometry(1.7, 8.8, 1.7), matStone);
    pL.position.set(-4.6, 4.4, -7);
    pL.castShadow = true;
    const pR = pL.clone();
    pR.position.x = 4.6;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(11.8, 1.45, 2.1), matColdsteel);
    lintel.position.set(0, 9.1, -7);
    lintel.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.14, 12, 36), matGold);
    ring.position.set(0, 4.9, -7);
    gate.add(pL, pR, lintel, ring);
    townGroup.add(gate);

    // Central Stone Basin + Tiered Fountain + Brass Anemometer Spire + Water-Spray Particles
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.0, 0.95, 20), matStone);
    basin.position.set(0, 0.48, 6);
    basin.castShadow = true;
    basin.receiveShadow = true;
    const basinRim = new THREE.Mesh(new THREE.TorusGeometry(3.55, 0.24, 10, 28), matStone);
    basinRim.rotation.x = Math.PI / 2;
    basinRim.position.set(0, 0.96, 6);
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(3.35, 3.35, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: 0x3b8fb8, roughness: 0.12, metalness: 0.22, transparent: true, opacity: 0.9 })
    );
    water.position.set(0, 0.88, 6);
    const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 0.75, 0.45, 16), matStone);
    upperBowl.position.set(0, 2.35, 6);
    upperBowl.castShadow = true;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.52, 4.6, 12), matColdsteel);
    spire.position.set(0, 2.6, 6);
    const vane = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 6), matGold);
    vane.rotation.z = -Math.PI / 2;
    vane.position.set(0.4, 5.05, 6);
    townGroup.add(basin, basinRim, water, upperBowl, spire, vane);
    colliders.push({ x: 0, z: 6, r: 4.05 });
    colliders.push({ x: -4.6, z: -7, r: 1.05 }, { x: 4.6, z: -7, r: 1.05 }); // Teleport Gate pillars

    // Parabolic Water-Spray Fountain Particles (220 animated droplets)
    const F_COUNT = 220;
    const fPos = new Float32Array(F_COUNT * 3);
    const fMeta = [];
    for (let i = 0; i < F_COUNT; i++) {
      const isCrown = i < 70;
      const angle = (i % 8) * (Math.PI / 4) + (Math.random() - 0.5) * 0.28;
      fMeta.push({
        isCrown,
        angle,
        phase: Math.random(),
        speed: isCrown ? (0.75 + Math.random() * 0.35) : (0.65 + Math.random() * 0.35),
        spread: isCrown ? (0.55 + Math.random() * 0.65) : (1.55 + Math.random() * 1.35)
      });
    }
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    const fMat = new THREE.PointsMaterial({
      color: 0xdff6ff, size: 0.22, transparent: true, opacity: 0.85, depthWrite: false
    });
    fMat.userData.daylit = true;
    const fountainSpray = new THREE.Points(fGeo, fMat);
    townGroup.add(fountainSpray);
    townGroup.userData.fountain = { fPos, fMeta, fGeo, water };

    // Festive / Highland Town Bunting Garlands across the Plaza
    try {
      const buntings = buildPlazaBuntingGarlands(mats);
      buntings.position.set(0, 0.2, 0);
      townGroup.add(buntings);
    } catch { /* fallback silently if mat signature differs */ }
  }

  // 3. South Gatehouse (Safe Zone Boundary leading to Breezy Plateau!)
  try {
    const southGate = buildSouthGatehouse(mats);
    southGate.position.set(0, 0, 32);
    townGroup.add(southGate);
  } catch { /* optional */ }

  // 4. Dense Medieval Half-Timbered Town Houses (14 varied cottages, inns & shops)
  const houseSpecs = [
    // East Plaza & Inn Quarter
    { x: 24,  z: 14,  rot: -Math.PI * 0.62, w: 10.5, h: 9.8,  d: 8.8, useSlate: false, hasAwning: true },
    { x: 32,  z: 2,   rot: -Math.PI * 0.5,  w: 9.2,  h: 8.6,  d: 8.0, useSlate: true,  hasAwning: true },
    { x: 28,  z: -12, rot: -Math.PI * 0.42, w: 10.0, h: 9.4,  d: 8.5, useSlate: false, hasAwning: true },
    { x: 42,  z: 10,  rot: -Math.PI * 0.55, w: 8.8,  h: 8.2,  d: 7.8, useSlate: true,  hasAwning: false },
    { x: 18,  z: 26,  rot: -Math.PI * 0.78, w: 9.6,  h: 9.0,  d: 8.2, useSlate: false, hasAwning: true },
    { x: 35,  z: 24,  rot: -Math.PI * 0.68, w: 8.5,  h: 7.8,  d: 7.4, useSlate: false, hasAwning: false },
    // West Plaza & Warmstone Quarter
    { x: -25, z: -10, rot: Math.PI * 0.45,  w: 9.8,  h: 9.2,  d: 8.4, useSlate: true,  hasAwning: true },
    { x: -34, z: 16,  rot: Math.PI * 0.52,  w: 9.0,  h: 8.4,  d: 7.8, useSlate: false, hasAwning: true },
    { x: -18, z: 26,  rot: Math.PI * 0.80,  w: 11.2, h: 10.2, d: 9.2, useSlate: false, hasAwning: true }, // Warmstone Tavern Annex
    { x: -42, z: -6,  rot: Math.PI * 0.48,  w: 8.6,  h: 8.0,  d: 7.6, useSlate: true,  hasAwning: false },
    // Mill Row Flanking Cottages (North-East & North-West)
    { x: 48,  z: -26, rot: Math.PI,         w: 9.4,  h: 8.8,  d: 8.0, useSlate: true,  hasAwning: true },
    { x: -50, z: -20, rot: Math.PI * 0.15,  w: 9.2,  h: 8.4,  d: 7.8, useSlate: false, hasAwning: true },
    { x: 18,  z: -54, rot: 0,               w: 8.8,  h: 8.2,  d: 7.6, useSlate: true,  hasAwning: false },
    { x: -18, z: -56, rot: 0,               w: 9.0,  h: 8.6,  d: 7.8, useSlate: false, hasAwning: false }
  ];
  for (const hs of houseSpecs) {
    const house = buildMedievalTownHouse(mats, {
      w: hs.w, h: hs.h, d: hs.d, useSlate: hs.useSlate, hasAwning: hs.hasAwning
    });
    house.position.set(hs.x, 0, hs.z);
    house.rotation.y = hs.rot;
    townGroup.add(house);
    colliders.push({ x: hs.x, z: hs.z, r: Math.max(hs.w, hs.d) * 0.46 });
  }

  // 5. Plaza Street Props: Stone Planter Benches, Street Lamps, Market Stalls & Barrels
  const benchSpots = [
    [-12, 8, Math.PI * 0.35], [12, 8, -Math.PI * 0.35],
    [-11, -14, Math.PI * 0.72], [11, -14, -Math.PI * 0.72],
    [-10, 22, Math.PI * 0.15], [10, 22, -Math.PI * 0.15]
  ];
  for (const [bx, bz, rot] of benchSpots) {
    const pb = buildStonePlanterAndBench(mats);
    pb.position.set(bx, 0, bz);
    pb.rotation.y = rot;
    townGroup.add(pb);
  }

  const lampSpots = [
    [-9, 2], [9, 2], [-16, -20], [16, -20], [-28, -22], [28, -22],
    [-6, 26], [6, 26], [-20, 14], [19, 14], [-6, -54], [6, -54], [-6, -74], [6, -74]
  ];
  for (const [lx, lz] of lampSpots) {
    const lamp = buildStreetLamp(mats);
    lamp.position.set(lx, 0, lz);
    townGroup.add(lamp);
  }

  // Market Stalls with striped cloth canopies & wheat barrels
  function addMarketStall(x, z, rot, canopyHex) {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    sg.rotation.y = rot;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 1.4), matWood);
    counter.position.y = 0.5;
    counter.castShadow = true;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.14, 2.2),
      new THREE.MeshStandardMaterial({ color: canopyHex, roughness: 0.85 })
    );
    canopy.position.set(0, 2.75, 0);
    canopy.rotation.x = 0.16;
    canopy.castShadow = true;
    for (const px of [-1.55, 1.55]) {
      for (const pz of [-0.62, 0.62]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.7, 6), matWood);
        post.position.set(px, 1.35, pz);
        sg.add(post);
      }
    }
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.85, 10), matWood);
    barrel.position.set(2.1, 0.42, 0.2);
    barrel.castShadow = true;
    sg.add(counter, canopy, barrel);
    townGroup.add(sg);
  }
  addMarketStall(15, 2, -Math.PI * 0.45, 0x9b3632);
  addMarketStall(14, -8, -Math.PI * 0.58, 0x2d5e7a);
  addMarketStall(-15, 1, Math.PI * 0.45, 0xb88636);

  // 6. Talia's Wind-Powered Blast Forge (East Mill Row)
  {
    const forge = new THREE.Group();
    forge.position.set(24, 0, -24);
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.4, 2.4), matStone);
    hearth.position.set(0, 0.7, 0);
    hearth.castShadow = true;
    const hood = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3.2, 4), matColdsteel);
    hood.rotation.y = Math.PI / 4;
    hood.position.set(0, 3.8, 0);
    const embers = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.28, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff4500, emissiveIntensity: 3.5 })
    );
    embers.position.set(0, 1.42, 0);
    const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.82, 0.52), matColdsteel);
    anvil.position.set(-2.6, 0.41, 1.2);
    anvil.castShadow = true;
    const quench = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 0.9, 10), matWood);
    quench.position.set(-1.4, 0.45, 1.8);
    const fLight = new THREE.PointLight(0xff6b2b, 14, 20);
    fLight.position.set(0, 2.2, 0.8);
    forgeLights.push(fLight);
    forge.add(hearth, hood, embers, anvil, quench, fLight);
    townGroup.add(forge);
    colliders.push({ x: 24, z: -24, r: 2.3 });
  }

  // 7. 8 Signature 22m Coldsteel Windmills (Stone Tower + Cloth Sails + Exposed Forged-Iron Gearbox)
  function buildColdsteelWindmill(x, z, isNo3 = false) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const towerH = isNo3 ? 20.5 : 18.0;

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.3, towerH, 12), matStone);
    tower.position.y = towerH / 2;
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.8, 12), matRoof);
    cap.position.y = towerH + 1.7;
    cap.castShadow = true;
    g.add(cap);

    // Exposed dark forged-iron gearbox & vertical shaft on the rear
    const gearbox = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.0, 2.8), matColdsteel);
    gearbox.position.set(0, towerH - 2.2, -2.5);
    gearbox.castShadow = true;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, towerH - 2, 10), matColdsteel);
    shaft.position.set(0, (towerH - 2) / 2, -3.2);
    g.add(gearbox, shaft);

    for (const ry of [5, 11, 15.8]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(4.3 - (ry / towerH) * 1.6, 0.14, 8, 24), matColdsteel);
      band.rotation.x = Math.PI / 2;
      band.position.y = ry;
      g.add(band);
    }

    const rotor = new THREE.Group();
    rotor.position.set(0, towerH - 1.5, 3.2);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.4, 12), matColdsteel);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);

    const bladeLen = isNo3 ? 10.6 : 9.2;
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.28, bladeLen, 0.24), matWood);
      spar.position.y = bladeLen / 2;
      spar.castShadow = true;
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.95, bladeLen - 1.3), matSail);
      sail.position.set(1.08, bladeLen / 2 + 0.5, 0.05);
      sail.castShadow = true;
      arm.add(spar, sail);
      rotor.add(arm);
    }
    g.add(rotor);
    windmillRotors.push({ rotor, speedMul: isNo3 ? 1.15 : 0.85 + Math.random() * 0.3 });

    // Andy's Workshop Annex beside Windmill #3
    if (isNo3) {
      const shed = new THREE.Mesh(new THREE.BoxGeometry(7.6, 4.4, 6.2), matPlaster);
      shed.position.set(5.8, 2.2, 1.2);
      shed.castShadow = true;
      shed.receiveShadow = true;
      const shedRoof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 2.6, 4), matRoof);
      shedRoof.rotation.y = Math.PI / 4;
      shedRoof.position.set(5.8, 5.6, 1.2);
      shedRoof.castShadow = true;
      const lamp = new THREE.PointLight(0xffb86c, 8, 18);
      lamp.position.set(5.8, 3.5, 4.8);
      g.add(shed, shedRoof, lamp);
    }
    townGroup.add(g);
    colliders.push({ x, z, r: 4.4 });
  }

  [
    [-56, -38, false],
    [-26, -38, true],   // Windmill #3 (Andy's Workshop)
    [4,   -38, false],
    [34,  -38, false],
    [60,  -38, false],
    [-40, -64, false],
    [24,  -64, false],
    [-10, -72, false]
  ].forEach(([wx, wz, is3]) => buildColdsteelWindmill(wx, wz, is3));

  // 8. Northern Medieval Stonework & Corbel-Arch Overlook (y = 3.2, z = -96..-118)
  {
    const og = new THREE.Group();

    const deckBase = new THREE.Mesh(new THREE.BoxGeometry(36.4, 1.4, 22.4), matStone);
    deckBase.position.set(0, 2.35, -107);
    deckBase.receiveShadow = true;
    deckBase.castShadow = true;
    og.add(deckBase);

    const deckTop = new THREE.Mesh(new THREE.BoxGeometry(35.6, 0.20, 21.6), matDeckStone);
    deckTop.position.set(0, 3.10, -107);
    deckTop.receiveShadow = true;
    og.add(deckTop);

    // Medieval stone buttresses + stepped corbels + curved stone arches
    for (const px of [-15, -5, 5, 15]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 28, 2.8), matStone);
      pier.position.set(px, -11.5, -115.2);
      const corbelUpper = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.4, 5.4), matStone);
      corbelUpper.position.set(px, 1.1, -113.4);
      const corbelLower = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.6, 3.8), matStone);
      corbelLower.position.set(px, -0.4, -114.2);
      const corbelArch = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.55, 8, 20, Math.PI * 0.5), matStone);
      corbelArch.rotation.y = Math.PI / 2;
      corbelArch.position.set(px, -5.2, -108.4);
      og.add(pier, corbelUpper, corbelLower, corbelArch);
    }

    // Cobblestone ramp with low stone parapet walls
    const rampLen = Math.hypot(14, 3.2);
    const rampAngle = Math.atan2(3.2, 14);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.6, rampLen), matDeckStone);
    ramp.position.set(0, 1.32, -89);
    ramp.rotation.x = rampAngle;
    ramp.receiveShadow = true;
    ramp.castShadow = true;
    og.add(ramp);

    for (const sx of [-5.2, 5.2]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.25, rampLen), matStone);
      curb.position.set(sx, 1.85, -89);
      curb.rotation.x = rampAngle;
      curb.castShadow = true;
      og.add(curb);
    }

    // Stone piers with warm wrought-iron wind lanterns & slender balustrades
    const lanternGlow = new THREE.MeshStandardMaterial({ color: 0xffd28a, emissive: 0xffa03a, emissiveIntensity: 2.6 });
    for (const [lx, lz] of [[-17.4, -117.4], [-6.0, -117.4], [6.0, -117.4], [17.4, -117.4], [-17.4, -96.6], [17.4, -96.6]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.8, 1.15), matStone);
      post.position.set(lx, 4.1, lz);
      post.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.22, 1.38), matStone);
      cap.position.set(lx, 5.05, lz);
      const ironFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.65, 6), matColdsteel);
      ironFrame.position.set(lx, 5.48, lz);
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), lanternGlow);
      bulb.position.set(lx, 5.48, lz);
      og.add(post, cap, ironFrame, bulb);
    }
    const dLightL = new THREE.PointLight(0xffb45c, 8, 22);
    dLightL.position.set(-12, 6.2, -115);
    const dLightR = dLightL.clone();
    dLightR.position.x = 12;
    og.add(dLightL, dLightR);

    const railTopN = new THREE.Mesh(new THREE.BoxGeometry(35.0, 0.12, 0.14), matColdsteel);
    railTopN.position.set(0, 4.35, -117.4);
    const railMidN = railTopN.clone();
    railMidN.position.y = 3.82;
    const railW = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 20.8), matColdsteel);
    railW.position.set(-17.4, 4.35, -107);
    const railE = railW.clone();
    railE.position.x = 17.4;
    og.add(railTopN, railMidN, railW, railE);

    for (let rx = -16.2; rx <= 16.2; rx += 1.6) {
      const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.15, 6), matColdsteel);
      baluster.position.set(rx, 3.78, -117.4);
      og.add(baluster);
    }

    for (const az of [-98, -107, -116]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(17.2, 0.34, 8, 28, Math.PI), matColdsteel);
      arch.position.set(0, 3.2, az);
      og.add(arch);
    }

    const cloudSea = new THREE.Mesh(
      new THREE.PlaneGeometry(460, 200),
      new THREE.MeshBasicMaterial({ color: 0xcbdbe8, transparent: true, opacity: 0.48, depthWrite: false })
    );
    cloudSea.rotation.x = -Math.PI / 2;
    cloudSea.material.userData.daylit = true; // unlit: danac-world.js dims it at night
    cloudSea.position.set(0, -18, -175);
    og.add(cloudSea);

    townGroup.add(og);
  }

  scene.add(townGroup);
  const fData = townGroup.userData.fountain;
  return {
    windmillRotors,
    forgeLights,
    colliders,
    updateFountain(t) {
      if (!fData) return;
      const { fPos, fMeta, fGeo, water } = fData;
      for (let i = 0; i < fMeta.length; i++) {
        const m = fMeta[i];
        const u = (t * m.speed + m.phase) % 1.0;
        const startY = m.isCrown ? 3.85 : 2.55;
        const peakH = m.isCrown ? 1.55 : 1.10;
        const rad = m.spread * u;
        const y = startY + peakH * 4 * u * (1 - u) - (startY - 0.9) * u * u;
        fPos[i * 3]     = Math.cos(m.angle) * rad;
        fPos[i * 3 + 1] = Math.max(0.92, y);
        fPos[i * 3 + 2] = 6.0 + Math.sin(m.angle) * rad;
      }
      fGeo.attributes.position.needsUpdate = true;
      water.position.y = 0.88 + Math.sin(t * 3.2) * 0.015;
    }
  };
}
