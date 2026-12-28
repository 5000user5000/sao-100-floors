/**
 * SAO 100 Floors — Floor 059: Danac Town & Medieval Windmill Architecture
 * Reuses battle-tested medieval builders from ../floor-001/town-assets.js
 * and adds Danac's signature Coldsteel Windmills, Talia's Blast Forge,
 * Warmstone Tavern, and Medieval Stonework Corbel-Arch Overlook.
 */

import { MILL_FACING, WEST_GATE, outsideBoxes, outsideCircles } from './danac-outside.js';
import { groundHeight } from './danac-land.js';
import { buildCountry } from './danac-country.js';
import * as THREE from 'three';
import {
  buildStreetLamp,
  buildSouthGatehouse,
  buildStonePlanterAndBench,
  buildPlazaBuntingGarlands
} from '../floor-001/town-assets.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MILLS } from './danac-city.js';
import { bakeStatic } from './danac-batch.js';
import { buildCity, createKit } from './danac-houses.js';

/** White in the middle, black at the rim: the valley mist has no border. */
function softEdge() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), fade = g.createRadialGradient(64, 64, 14, 64, 64, 63);
  fade.addColorStop(0, '#fff'); fade.addColorStop(1, '#000'); g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function buildDanacTown(scene, mats, pbr, plan) {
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
    water.userData.moves = true;
    const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 0.75, 0.45, 16), matStone);
    upperBowl.position.set(0, 2.35, 6);
    upperBowl.castShadow = true;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.52, 4.6, 12), matColdsteel);
    spire.position.set(0, 2.6, 6);
    // The arrow points to where the wind comes from: west-south-west, as the grass and the HUD have it
    const vane = new THREE.Group(), head = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.0, 8), matGold), rod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), matGold), tail = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.8, 0.06), matGold);
    head.rotation.z = rod.rotation.z = Math.PI / 2; head.position.x = -1.4; tail.position.x = 1.05;
    vane.add(head, rod, tail);
    vane.rotation.y = Math.PI / 8; // from west towards south
    vane.position.set(0, 5.05, 6);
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
  for (const [lx, lz, rot = 0] of [...lampSpots, ...plan.lamps.map((l) => [l.x, l.z, l.rot])]) {
    const lamp = buildStreetLamp(mats);
    lamp.position.set(lx, 0, lz);
    lamp.rotation.y = rot;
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

  // 7. The windmills, after the anime: stout towers of pale grey stone with a ledge round a nearly flat top, and six long sails of
  // bare wooden lattice, no cloth, and gears of cold steel behind. The third stands in the town, the others on the hills outside.
  const grain = (material, color, low, more) => { const m = material.clone(); m.color.set(0xffffff); const c = new THREE.Color(color); // only the grain of the photograph
    m.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb = vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) * (${low} + ${more} * dot(diffuseColor.rgb, vec3(.3, .59, .11)));`); };
    m.customProgramCacheKey = () => `mill-${color}`; return m; };
  const matMill = grain(matStone, 0x9c9282, '.55', '.8'), matCap = grain(matWood, 0x75664f, '.7', '1.2'), matLattice = grain(matWood, 0x725f47, '.75', '1.');
  // H: height of the tower; BASE, TOP: its radii; HUB: how far before its middle the sails turn; size: of the sails
  const THREE_BIG = { H: 27, BASE: 5.9, TOP: 4.5, HUB: 6.2, size: 1.6 }, OUTSIDE = { H: 13.5, BASE: 4.35, TOP: 3.35, HUB: 4.5, size: 1 };
  function buildColdsteelWindmill(x, z, isNo3 = false) {
    const field = !isNo3, { H: towerH, BASE, TOP, HUB, size } = isNo3 ? THREE_BIG : OUTSIDE;
    const g = new THREE.Group(), y0 = field ? groundHeight(x, z) - 0.1 : 0;
    g.position.set(x, y0, z);
    const facing = field ? MILL_FACING : 0; // out in the country into the wind, west-south-west; in town along the street
    g.rotation.y = facing;

    const round = (r0, r1, h, y, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 20), m); o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); };
    round(BASE, TOP, towerH, towerH / 2, matMill);
    round(TOP + 0.1, TOP + 0.4, 0.4, towerH - 0.1, matCap); round(TOP + 0.4, TOP + 0.4, 0.3, towerH + 0.25, matCap); // ledge
    round(TOP + 0.1, 0.5, 0.95, towerH + 0.85, matCap);
    const part = (w, h, d, px, py, pz, m, tilt = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); o.rotation.x = tilt; g.add(o); };
    const face = (y) => BASE + (TOP - BASE) * y / towerH, slope = -Math.atan2(BASE - TOP, towerH);
    part(0.5 * size, 0.5 * size, 2.4, 0, towerH - 1.5 * size, HUB - 1, matCap); // the axle
    part(1.7, 2.7, 0.3, 0, 1.35, face(1.35), matCap, slope); part(1.35, 2.5, 0.34, 0, 1.25, face(1.25) + 0.06, matWood, slope); // door
    for (const y of field ? [5.6, 9.4] : [6.5, 12, 17.5, 22]) { part(0.95, 1.25, 0.3, 0, y, face(y), matCap, slope); part(0.6, 0.9, 0.34, 0, y, face(y) + 0.05, matColdsteel, slope); }

    // Exposed dark forged-iron gearbox & vertical shaft on the rear
    const gearbox = new THREE.Mesh(new THREE.BoxGeometry(2.6 * size, 3.0 * size, 2.8), matColdsteel);
    gearbox.position.set(0, towerH - 2.4 * size, 0.25 - TOP);
    gearbox.castShadow = true;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, towerH - 2, 10), matColdsteel);
    shaft.position.set(0, (towerH - 2) / 2, 0.15 - BASE);
    g.add(gearbox, shaft);

    for (const ry of field ? [] : [6, 13, 20]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(face(ry) + 0.02, 0.14, 8, 24), matColdsteel);
      band.rotation.x = Math.PI / 2;
      band.position.y = ry;
      g.add(band);
    }

    // Only a place that turns: the sails themselves are the instanced meshes below
    const rotor = new THREE.Object3D();
    rotor.position.set(x + HUB * Math.sin(facing), y0 + towerH - 1.5 * size, z + HUB * Math.cos(facing));
    rotor.rotation.y = facing;
    rotor.scale.setScalar(size);
    windmillRotors.push({ rotor, speedMul: isNo3 ? 0.8 : 0.85 + Math.random() * 0.3 });

    // Andy's Workshop Annex beside Windmill #3
    if (isNo3) {
      const shed = new THREE.Mesh(new THREE.BoxGeometry(7.6, 4.4, 6.2), matPlaster);
      shed.position.set(6.6, 2.2, 3.7);
      shed.castShadow = true;
      shed.receiveShadow = true;
      const shedRoof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 2.6, 4), matRoof);
      shedRoof.rotation.y = Math.PI / 4;
      shedRoof.position.set(6.6, 5.6, 3.7);
      shedRoof.castShadow = true;
      const lamp = new THREE.PointLight(0xffb86c, 8, 18);
      lamp.position.set(6.6, 3.5, 7.3);
      g.add(shed, shedRoof, lamp);
    }
    townGroup.add(g);
    if (!field) colliders.push({ x, z, r: BASE + 0.1 }); // the others: danac-outside.js
  }

  MILLS.forEach(([wx, wz, is3]) => buildColdsteelWindmill(wx, wz, is3));

  // All sails in two draw calls: one instanced mesh per material, moved with the rotors
  const sails = [];
  {
    const LONG = 9.3, FROM = 1.7, parts = [new THREE.CylinderGeometry(0.62, 0.62, 1.2, 12).rotateX(Math.PI / 2)], spars = [], half = (y) => 0.62 + 0.4 * (y - FROM) / (LONG - FROM); // the lattice widens outwards
    for (let i = 0; i < 6; i++) {
      const turn = (g) => g.rotateZ(i * Math.PI / 3), lean = Math.atan2(half(LONG) - half(FROM), LONG - FROM);
      spars.push(turn(new THREE.BoxGeometry(0.24, LONG, 0.22).translate(0, LONG / 2, -0.06)));
      for (let k = 0; k <= 15; k++) { const y = FROM + (LONG - FROM - 0.05) * k / 15; spars.push(turn(new THREE.BoxGeometry(2 * half(y), 0.1, 0.07).translate(0, y, 0.06))); }
      for (const u of [-1, -0.5, 0.5, 1]) { const r = (half(FROM) + half(LONG)) / 2; spars.push(turn(new THREE.BoxGeometry(Math.abs(u) === 1 ? 0.12 : 0.09, LONG - FROM, 0.07).rotateZ(-u * lean).translate(u * r, (FROM + LONG) / 2, 0.02))); }
    }
    for (const [list, material] of [[parts, matColdsteel], [spars, matLattice]]) {
      const mesh = new THREE.InstancedMesh(mergeGeometries(list), material, windmillRotors.length);
      mesh.castShadow = list !== parts;
      mesh.frustumCulled = false;
      townGroup.add(mesh);
      sails.push(mesh);
    }
  }
  const updateSails = () => {
    windmillRotors.forEach(({ rotor }, i) => {
      rotor.updateMatrix();
      for (const mesh of sails) mesh.setMatrixAt(i, rotor.matrix);
    });
    for (const mesh of sails) mesh.instanceMatrix.needsUpdate = true;
  };
  updateSails();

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
      new THREE.PlaneGeometry(760, 330),
      new THREE.MeshBasicMaterial({ color: 0xcbdbe8, transparent: true, opacity: 0.55, depthWrite: false, alphaMap: softEdge() })
    );
    cloudSea.rotation.x = -Math.PI / 2;
    cloudSea.material.userData.daylit = true; // unlit: danac-world.js dims it at night
    cloudSea.position.set(0, -20, -275);
    og.add(cloudSea);

    townGroup.add(og);
  }

  // Solid things for the player and the camera: houses and walls as boxes, the rest as circles
  const boxes = [...plan.houses, ...plan.fixed].map((h) => ({ x: h.x, z: h.z, rot: h.rot, w: h.w, d: h.d, top: 10 }));
  boxes.push(...plan.props);
  for (const [x, z, rot] of [[15, 2, -0.45], [14, -8, -0.58], [-15, 1, 0.45]]) boxes.push({ x, z, rot: rot * Math.PI, w: 3.6, d: 1.5, top: 1.1 }); // stalls of the plaza
  for (const wall of plan.walls) boxes.push({ ...wall, top: 10 });
  for (const sx of [-1, 1]) boxes.push({ x: sx * 22.5, z: 32, rot: 0, w: 35.6, d: 5.4, top: 10 }); // gatehouse and its walls

  // The north-east gate, from which one sets out for the spire (road.html)
  {
    const x = 134, z = -83, part = (w, h, d, dx, y, dz, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x + dx, y, z + dz); o.castShadow = o.receiveShadow = true; townGroup.add(o); };
    for (const s of [-1, 1]) { part(5.6, 12.8, 2.4, -0.4, 6.4, s * 5.6, matStone); part(6.2, 0.5, 3, -0.4, 13, s * 5.6, matColdsteel); }
    part(3.6, 3.4, 8.8, 0, 8.4, 0, matStone); part(0.4, 6.7, 8.8, -0.9, 3.35, 0, matWood); for (const y of [1.2, 3.4, 5.6]) part(0.14, 0.3, 8.8, -1.15, y, 0, matColdsteel);
    boxes.push({ x, z, rot: 0, w: 5.6, d: 14, top: 10 });
  }
  // The west gate stands open: outside begin the meadow of the Quiet Elm, the outpost and the canyon
  {
    const { x, z } = WEST_GATE, part = (w, h, d, dx, y, dz, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x + dx, y, z + dz); o.castShadow = o.receiveShadow = true; townGroup.add(o); };
    for (const s of [-1, 1]) { part(5.6, 12.8, 2.4, 0, 6.4, s * 5.6, matStone); part(6.2, 0.5, 3, 0, 13, s * 5.6, matColdsteel); part(4.2, 5.8, 0.3, -3.6, 2.95, s * 4.5, matWood); for (const y of [1.2, 4.6]) part(4.2, 0.26, 0.4, -3.6, y, s * 4.5, matColdsteel); boxes.push({ x, z: z + s * 5.6, rot: 0, w: 5.6, d: 2.4, top: 10 }, { x: x - 3.6, z: z + s * 4.5, rot: 0, w: 4.2, d: 0.4, top: 6 }); }
    part(3.6, 3.4, 8.8, 0, 8.4, 0, matStone);
  }

  scene.add(townGroup);
  bakeStatic(townGroup);
  const kit = createKit(pbr);
  townGroup.add(buildCity(plan, kit), buildCountry(kit, groundHeight));
  boxes.push(...outsideBoxes()); colliders.push(...outsideCircles());
  const fData = townGroup.userData.fountain;
  return {
    windmillRotors,
    forgeLights,
    colliders,
    boxes,
    updateSails,
    /** day: 1 = noon, 0 = night */
    setDaylight(day) { kit.glass.material.emissiveIntensity = 0.03 + 2.2 * (1 - day) ** 2; },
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
