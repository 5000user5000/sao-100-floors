/**
 * 第 90 層《蒼穹迴廊》— Milestone 1 硬表面精雕版：第 91 層完整圓形桁架底盤、肋骨通天巨柱、工字鋼雙齒圈巨鐘陣與 X 型桁架巨擺
 *
 * 100% 對照定稿概念圖 views/02.jpg & aerial.jpg 精雕升級：
 * 1. 工字鋼雙翼緣精密巨輪（I-Beam Flanged Clock Gears）：
 *    上下突出拉絲寒銀白鋼翼緣環夾持暗鍛鐵凹陷腹板，搭配環狀加勁鉚釘肋板、內外雙圈精密咬合齒牙、
 *    雙弦格構輻條與中央多層行星差速軸承座，在 HDRI 環境光下呈現銳利真實的冷白鋼高光層次。
 * 2. 四柱箱型 X 型交叉斜撐桁架巨擺臂 & 同心浮雕螺栓巨擺錘（對照 views/02.jpg 中央主視覺）：
 *    由 4 根寒銀白鋼主弦桿與 6 節 X 型交叉斜腹桿組成重工業機械塔臂，下接雙夾板吊耳與 Ø37m 多層同心車削鋼環＋環狀配重螺栓巨擺錘。
 * 3. 嚴守數學防穿頂硬約束（100% 完整圓盤天花板零破洞、零齒輪穿頂，下方保持 Y >= 80.5m 安全高空淨距）。
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLOOR_META, METRICS } from '../config/world-data.js';
import { getTerrainHeight } from '../engine/terrain-collision.js';

function mergeStaticGeos(geos) {
  const clean = geos.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g.clone();
    for (const key of Object.keys(ni.attributes)) {
      if (key !== 'position' && key !== 'normal') ni.deleteAttribute(key);
    }
    return ni;
  });
  return mergeGeometries(clean, false);
}

function makeRingExtrudeGeometry(outerR, innerR, depth, curveSegments = 56) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, Math.max(0.5, innerR), 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments
  });
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, depth * 0.5, 0);
  return geo;
}

/**
 * 建立對照 views/02.jpg 的精雕工字鋼雙翼緣冷白鋼齒輪（全批次 InstancedMesh 控制 Draw Calls）
 */
function createSculptedClockGear(radius, thickness, spokes, teethCount, darkSteelMat, silverSteelMat) {
  const gear = new THREE.Group();
  const segs = radius > 200 ? 72 : 52;
  const rimWidth = Math.max(2.8, Math.min(24.0, radius * 0.092));

  const darkStaticParts = [];
  const silverStaticParts = [];

  // 1) 中央暗黑鍛鐵凹陷工字腹板 (Recessed Web)
  const webGeo = makeRingExtrudeGeometry(radius - 0.5, radius - rimWidth + 0.5, thickness * 0.72, segs);
  darkStaticParts.push(webGeo);

  // 2) 上下突出拉絲寒銀白鋼雙翼緣環 (Top & Bottom I-Beam Flanges)
  const flangeH = Math.max(0.65, thickness * 0.17);
  const topFlangeGeo = makeRingExtrudeGeometry(radius, radius - rimWidth, flangeH, segs);
  topFlangeGeo.translate(0, thickness * 0.5 - flangeH * 0.5, 0);
  const botFlangeGeo = makeRingExtrudeGeometry(radius, radius - rimWidth, flangeH, segs);
  botFlangeGeo.translate(0, -thickness * 0.5 + flangeH * 0.5, 0);
  silverStaticParts.push(topFlangeGeo, botFlangeGeo);

  // 3) 輪圈環狀加勁肋板與內圈副環（呈現 views/02.jpg 密集機械分節感！）
  const gussetCount = Math.min(48, Math.max(16, Math.round(teethCount * 0.75)));
  const gussetGeo = new THREE.BoxGeometry(Math.max(0.7, thickness * 0.18), thickness * 0.96, rimWidth * 1.04);
  const gussetInst = new THREE.InstancedMesh(gussetGeo, silverSteelMat, gussetCount);
  const dummy = new THREE.Object3D();
  const midRimR = radius - rimWidth * 0.5;
  for (let i = 0; i < gussetCount; i++) {
    const ang = (i / gussetCount) * Math.PI * 2;
    dummy.position.set(Math.sin(ang) * midRimR, 0, Math.cos(ang) * midRimR);
    dummy.rotation.set(0, ang, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    gussetInst.setMatrixAt(i, dummy.matrix);
  }
  gussetInst.instanceMatrix.needsUpdate = true;
  gussetInst.computeBoundingSphere();
  gear.add(gussetInst);

  if (radius > 48) {
    const innerR = radius * 0.56;
    const innerW = rimWidth * 0.62;
    const innerWeb = makeRingExtrudeGeometry(innerR, innerR - innerW, thickness * 0.80, 48);
    silverStaticParts.push(innerWeb);

    // 大型主環增設「內向咬合齒牙」（重現 views/02.jpg 仰望時內圈密佈的冷鋼齒牙剪影！）
    if (radius > 115) {
      const inTeeth = Math.max(24, Math.round(teethCount * 0.62));
      const inToothW = Math.max(1.4, (2 * Math.PI * (innerR - innerW)) / (inTeeth * 2.3));
      const inToothD = Math.max(1.8, Math.min(7.5, radius * 0.032));
      const inToothGeo = new THREE.BoxGeometry(inToothW, thickness * 0.74, inToothD);
      const inToothInst = new THREE.InstancedMesh(inToothGeo, darkSteelMat, inTeeth);
      const trIn = innerR - innerW - inToothD * 0.42;
      for (let i = 0; i < inTeeth; i++) {
        const ang = (i / inTeeth) * Math.PI * 2;
        dummy.position.set(Math.sin(ang) * trIn, 0, Math.cos(ang) * trIn);
        dummy.rotation.set(0, ang, 0);
        dummy.updateMatrix();
        inToothInst.setMatrixAt(i, dummy.matrix);
      }
      inToothInst.instanceMatrix.needsUpdate = true;
      inToothInst.computeBoundingSphere();
      gear.add(inToothInst);
    }
  }

  // 4) 雙弦桁架格構輻條（平行雙鋼樑取代呆板單方棍）
  const chordSpan = (radius - rimWidth * 0.5) * 2;
  const chordW = Math.max(0.85, rimWidth * 0.22);
  const chordSep = Math.max(1.4, rimWidth * 0.36);
  const spokeGeo = new THREE.BoxGeometry(chordW, thickness * 0.82, chordSpan);
  const spokeInst = new THREE.InstancedMesh(spokeGeo, darkSteelMat, spokes * 2);
  let spIdx = 0;
  for (let i = 0; i < spokes; i++) {
    const ang = (i / spokes) * Math.PI;
    const nx = Math.cos(ang);
    const nz = -Math.sin(ang);
    for (const side of [-0.5, 0.5]) {
      dummy.position.set(nx * chordSep * side, 0, nz * chordSep * side);
      dummy.rotation.set(0, ang, 0);
      dummy.updateMatrix();
      spokeInst.setMatrixAt(spIdx++, dummy.matrix);
    }
  }
  spokeInst.instanceMatrix.needsUpdate = true;
  spokeInst.computeBoundingSphere();
  gear.add(spokeInst);

  // 5) 外緣精密梯形咬合巨齒（倒角雙層質感）
  const toothW = Math.max(1.8, (2 * Math.PI * radius) / (teethCount * 2.25));
  const toothDepth = Math.max(2.2, Math.min(13.5, radius * 0.048));
  const toothGeo = new THREE.BoxGeometry(toothW, thickness * 0.90, toothDepth);
  const toothInst = new THREE.InstancedMesh(toothGeo, darkSteelMat, teethCount);
  for (let i = 0; i < teethCount; i++) {
    const ang = (i / teethCount) * Math.PI * 2;
    const tr = radius + toothDepth * 0.44;
    dummy.position.set(Math.sin(ang) * tr, 0, Math.cos(ang) * tr);
    dummy.rotation.set(0, ang, 0);
    dummy.updateMatrix();
    toothInst.setMatrixAt(i, dummy.matrix);
  }
  toothInst.instanceMatrix.needsUpdate = true;
  toothInst.computeBoundingSphere();
  gear.add(toothInst);

  // 6) 中央多層行星軸承凸轂（與靜態輪圈合併為單一 Mesh 節省 Draw Calls）
  const hubOuter = new THREE.CylinderGeometry(rimWidth * 1.25, rimWidth * 1.38, thickness * 1.35, 16);
  silverStaticParts.push(hubOuter);
  const hubCore = new THREE.CylinderGeometry(rimWidth * 0.72, rimWidth * 0.78, thickness * 1.85, 8);
  darkStaticParts.push(hubCore);

  gear.add(new THREE.Mesh(mergeStaticGeos(darkStaticParts), darkSteelMat));
  gear.add(new THREE.Mesh(mergeStaticGeos(silverStaticParts), silverSteelMat));

  return gear;
}

function computeTiltedGearVerticalRise(radius, tubeH, tiltX, tiltZ) {
  const cosTilt = Math.cos(tiltX) * Math.cos(tiltZ);
  const sinTilt = Math.sqrt(Math.max(0, 1.0 - cosTilt * cosTilt));
  const outerR = radius + Math.min(13.5, radius * 0.05) + 1.8;
  return outerR * sinTilt + tubeH * 1.15;
}

export function buildCeilingAndMegaclock(scene, slotRegistry) {
  const mats = slotRegistry.materials;
  const root = new THREE.Group();
  root.name = 'f090_ceiling_and_megaclock';
  scene.add(root);

  const trussBottomY = METRICS.floor91TrussBottomYM; // 314m
  const ceilingY = METRICS.floor91CeilingYM;         // 322m
  const ceilR = METRICS.floor91RadiusM;              // 626m (100% 完整圓盤)
  const ceilCenterZ = METRICS.floor91CenterZM;       // +118m

  // =========================================================================
  // 1. 100% 完整無缺口第 91 層實心圓形承重底盤與重工業放射鋼桁架
  // =========================================================================
  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = 'f091_complete_circular_slab_deck';
  ceilingGroup.position.set(0, 0, ceilCenterZ);
  root.add(ceilingGroup);

  const slabThickness = 12.0;
  const fullDeckGeo = new THREE.CylinderGeometry(ceilR - 4.0, ceilR, slabThickness, 96);
  fullDeckGeo.translate(0, ceilingY + slabThickness * 0.5, 0);
  ceilingGroup.add(
    slotRegistry.makeBlockMesh(fullDeckGeo, mats.coldSteel, {
      wireframeMat: mats.wireSteel,
      collide: false,
      castShadow: false,
      receiveShadow: false
    })
  );

  for (const [ringR, ringW, ringH, useSilver] of [
    [ceilR, 18.0, 9.5, false],
    [ceilR * 0.72, 10.5, 6.8, true],
    [ceilR * 0.46, 12.5, 7.8, false],
    [125.0, 14.0, 8.8, true]
  ]) {
    const beamGeo = makeRingExtrudeGeometry(ringR, ringR - ringW, ringH, 84);
    beamGeo.translate(0, ceilingY - ringH * 0.5 + 0.5, 0);
    ceilingGroup.add(
      slotRegistry.makeBlockMesh(beamGeo, useSilver ? mats.silverSteel : mats.coldSteel, {
        wireframeMat: mats.wireSteel,
        collide: false,
        castShadow: false,
        receiveShadow: false
      })
    );
  }

  const centerBossGeo = new THREE.CylinderGeometry(48.0, 38.0, 11.0, 16);
  centerBossGeo.translate(0, ceilingY - 5.0, 0);
  ceilingGroup.add(
    slotRegistry.makeBlockMesh(centerBossGeo, mats.silverSteel, {
      wireframeMat: mats.wireSteel,
      collide: false,
      castShadow: false,
      receiveShadow: false
    })
  );

  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const ribLen = ceilR - 42.0;
    const ribGeo = new THREE.BoxGeometry(8.6, 7.8, ribLen);
    const rib = slotRegistry.makeBlockMesh(ribGeo, mats.coldSteel, {
      wireframeMat: mats.wireSteel,
      collide: false,
      castShadow: false,
      receiveShadow: false
    });
    const midR = 40.0 + ribLen * 0.5;
    rib.position.set(Math.cos(ang) * midR, ceilingY - 3.8, Math.sin(ang) * midR);
    rib.rotation.y = -ang + Math.PI * 0.5;
    ceilingGroup.add(rib);
  }

  // =========================================================================
  // 2. 外環 8 座精雕立體鋼肋正圓錐通天巨柱（帶外露寒銀縱肋與三道鉚釘抱箍環）
  // =========================================================================
  const pillarAnglesDeg = [24, 64, 116, 154, 206, 244, 296, 336];
  for (let i = 0; i < pillarAnglesDeg.length; i++) {
    const rad = (pillarAnglesDeg[i] * Math.PI) / 180;
    const topX = Math.cos(rad) * (ceilR - 9.0);
    const topZ = ceilCenterZ + Math.sin(rad) * (ceilR - 9.0);

    let baseX = Math.cos(rad) * 726.0;
    let baseZ = Math.sin(rad) * 726.0;
    const baseR = Math.hypot(baseX, baseZ);
    if (baseR > 738) {
      baseX *= 738 / baseR;
      baseZ *= 738 / baseR;
    }

    const surfaceY = getTerrainHeight(baseX, baseZ);
    const anchorBottomY = -26.0;
    const plinthTopY = Math.max(surfaceY + 4.5, 8.5);
    const plinthH = plinthTopY - anchorBottomY;

    const pBaseGroup = new THREE.Group();
    pBaseGroup.position.set(baseX, 0, baseZ);
    pBaseGroup.rotation.y = -rad;

    const deepPlinthGeo = new THREE.CylinderGeometry(15.5, 21.0, plinthH, 8);
    deepPlinthGeo.translate(0, anchorBottomY + plinthH * 0.5, 0);
    pBaseGroup.add(slotRegistry.makeBlockMesh(deepPlinthGeo, mats.stone, { wireframeMat: mats.wireStone, castShadow: false }));

    const collarGeo = new THREE.CylinderGeometry(12.8, 16.2, 9.0, 8);
    collarGeo.translate(0, plinthTopY + 4.5, 0);
    pBaseGroup.add(slotRegistry.makeBlockMesh(collarGeo, mats.coldSteel, { wireframeMat: mats.wireSteel, castShadow: false }));

    const trimRing = new THREE.CylinderGeometry(14.0, 14.4, 2.2, 8);
    trimRing.translate(0, plinthTopY + 1.2, 0);
    pBaseGroup.add(new THREE.Mesh(trimRing, mats.silverSteel));
    root.add(pBaseGroup);

    const pStart = new THREE.Vector3(baseX, plinthTopY + 5.0, baseZ);
    const pEnd = new THREE.Vector3(topX, ceilingY - 2.0, topZ);
    const shaftVec = pEnd.clone().sub(pStart);
    const shaftLen = shaftVec.length();
    const shaftMid = pStart.clone().add(pEnd).multiplyScalar(0.5);

    const shaftGroup = new THREE.Group();
    shaftGroup.position.copy(shaftMid);
    shaftGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), shaftVec.clone().normalize());

    const shaftGeo = new THREE.CylinderGeometry(8.0, 10.6, shaftLen, 8);
    shaftGroup.add(
      slotRegistry.makeBlockMesh(shaftGeo, mats.coldSteel, {
        wireframeMat: mats.wireSteel,
        castShadow: false
      })
    );

    // 4 道外露縱向寒銀工字鋼肋樑 + 4 圈橫向鉚釘抱箍鋼環
    for (let ri = 0; ri < 4; ri++) {
      const rAng = (ri / 4) * Math.PI * 2;
      const flangeRib = new THREE.BoxGeometry(1.8, shaftLen * 0.94, 2.6);
      const ribM = new THREE.Mesh(flangeRib, mats.silverSteel);
      ribM.position.set(Math.cos(rAng) * 9.2, 0, Math.sin(rAng) * 9.2);
      ribM.rotation.y = -rAng;
      shaftGroup.add(ribM);
    }
    for (const bandFrac of [-0.34, -0.10, 0.14, 0.36]) {
      const bRadius = 9.8 - bandFrac * 2.2;
      const bandGeo = new THREE.CylinderGeometry(bRadius, bRadius + 0.3, 3.2, 8);
      bandGeo.translate(0, shaftLen * bandFrac, 0);
      shaftGroup.add(new THREE.Mesh(bandGeo, mats.silverSteel));
    }
    root.add(shaftGroup);

    const capGeo = new THREE.CylinderGeometry(19.0, 9.8, 16.0, 8);
    const capMesh = slotRegistry.makeBlockMesh(capGeo, mats.coldSteel, {
      wireframeMat: mats.wireSteel,
      castShadow: false,
      collide: false
    });
    capMesh.position.set(topX, ceilingY - 6.5, topZ);
    root.add(capMesh);
  }

  // =========================================================================
  // 3. 精雕版寬幅遮天「大傾角不規則偏心交叉冷白鋼巨鐘陣」（零穿頂數學硬約束）
  // =========================================================================
  const clockHub = new THREE.Group();
  clockHub.name = 'f090_irregular_tilted_megaclock';
  clockHub.position.set(0, trussBottomY, ceilCenterZ + 18.0);
  root.add(clockHub);

  const armillarySpecs = [
    { ox: 14, yOff: -42, oz: -12, r: 380, tubeH: 8.2, spokes: 9, tiltX: -0.05, tiltZ: 0.06, speed: -0.011 },
    { ox: -128, yOff: -56, oz: 42, r: 265, tubeH: 7.2, spokes: 7, tiltX: 0.08, tiltZ: -0.10, speed: 0.015 },
    { ox: -46, yOff: -112, oz: 48, r: 222, tubeH: 6.8, spokes: 5, tiltX: 0.12, tiltZ: 0.43, speed: 0.021 },
    { ox: 54, yOff: -110, oz: 14, r: 206, tubeH: 6.4, spokes: 7, tiltX: -0.15, tiltZ: -0.45, speed: -0.027 },
    { ox: -16, yOff: -102, oz: 72, r: 174, tubeH: 5.8, spokes: 5, tiltX: 0.47, tiltZ: -0.15, speed: 0.034 },
    { ox: 18, yOff: -104, oz: 52, r: 136, tubeH: 5.2, spokes: 3, tiltX: -0.21, tiltZ: 0.56, speed: 0.048 }
  ];

  const rotatingRings = [];
  for (const spec of armillarySpecs) {
    const rise = computeTiltedGearVerticalRise(spec.r, spec.tubeH, spec.tiltX, spec.tiltZ);
    const safeY = Math.min(spec.yOff, -(rise + 8.5));

    const ringPivot = new THREE.Group();
    ringPivot.position.set(spec.ox, safeY, spec.oz);
    ringPivot.rotation.set(spec.tiltX, 0, spec.tiltZ);

    const strutH = Math.abs(safeY) + 6.0;
    const strutGeo = new THREE.CylinderGeometry(2.8, 3.8, strutH, 6);
    strutGeo.translate(0, strutH * 0.5, 0);
    const strut = new THREE.Mesh(strutGeo, mats.coldSteel);
    strut.position.set(spec.ox, safeY, spec.oz);
    clockHub.add(strut);

    const gearRing = createSculptedClockGear(
      spec.r,
      spec.tubeH,
      spec.spokes,
      Math.max(24, Math.round(spec.r * 0.24)),
      mats.coldSteel,
      mats.silverSteel
    );
    ringPivot.add(gearRing);
    clockHub.add(ringPivot);
    rotatingRings.push({ mesh: gearRing, speed: spec.speed });
  }

  const subGearSpecs = [
    { x: -245, y: -68, z: 105, r: 118, h: 5.2, spokes: 6, teeth: 34, speed: -0.042, tiltX: 0.20, tiltZ: 0.25 },
    { x: -355, y: -62, z: -35, r: 136, h: 5.6, spokes: 7, teeth: 40, speed: 0.031, tiltX: -0.14, tiltZ: 0.19 },
    { x: -285, y: -74, z: -185, r: 96, h: 4.6, spokes: 5, teeth: 28, speed: -0.054, tiltX: 0.25, tiltZ: -0.22 },
    { x: 225, y: -70, z: 115, r: 108, h: 5.0, spokes: 5, teeth: 32, speed: 0.048, tiltX: -0.24, tiltZ: -0.28 },
    { x: 345, y: -62, z: -20, r: 132, h: 5.4, spokes: 7, teeth: 38, speed: -0.033, tiltX: 0.15, tiltZ: -0.18 },
    { x: 268, y: -68, z: -195, r: 102, h: 4.8, spokes: 6, teeth: 30, speed: 0.046, tiltX: -0.22, tiltZ: 0.23 },
    { x: -115, y: -102, z: 155, r: 74, h: 4.2, spokes: 4, teeth: 22, speed: -0.072, tiltX: 0.34, tiltZ: -0.20 },
    { x: 112, y: -98, z: 172, r: 68, h: 4.0, spokes: 4, teeth: 20, speed: 0.078, tiltX: -0.32, tiltZ: 0.24 },
    { x: 215, y: -58, z: -65, r: 128, h: 5.2, spokes: 7, teeth: 36, speed: 0.038, tiltX: 0.13, tiltZ: -0.20 },
    { x: -175, y: -58, z: -95, r: 146, h: 5.6, spokes: 6, teeth: 42, speed: -0.032, tiltX: -0.16, tiltZ: 0.17 },
    { x: 64, y: -74, z: -175, r: 112, h: 4.8, spokes: 5, teeth: 32, speed: 0.045, tiltX: -0.28, tiltZ: 0.22 },
    { x: -78, y: -68, z: -265, r: 152, h: 5.8, spokes: 7, teeth: 44, speed: -0.029, tiltX: 0.18, tiltZ: -0.21 },
    { x: 168, y: -76, z: -305, r: 88, h: 4.4, spokes: 5, teeth: 26, speed: 0.058, tiltX: -0.28, tiltZ: -0.23 },
    { x: -205, y: -68, z: -325, r: 82, h: 4.2, spokes: 4, teeth: 24, speed: 0.064, tiltX: 0.24, tiltZ: 0.27 },
    { x: 22, y: -72, z: -435, r: 124, h: 5.2, spokes: 6, teeth: 36, speed: 0.036, tiltX: 0.22, tiltZ: -0.18 },
    { x: -72, y: -82, z: -458, r: 66, h: 4.0, spokes: 3, teeth: 20, speed: -0.074, tiltX: -0.34, tiltZ: 0.28 }
  ];

  const subGears = [];
  for (const g of subGearSpecs) {
    const rise = computeTiltedGearVerticalRise(g.r, g.h, g.tiltX, g.tiltZ);
    const safeY = Math.min(g.y, -(rise + 8.5));

    const holder = new THREE.Group();
    holder.position.set(g.x, safeY, g.z);
    holder.rotation.set(g.tiltX, 0, g.tiltZ);

    const hangerH = Math.abs(safeY) + 6.0;
    const hangerGeo = new THREE.CylinderGeometry(2.4, 2.8, hangerH, 6);
    hangerGeo.translate(0, hangerH * 0.5, 0);
    const hanger = new THREE.Mesh(hangerGeo, mats.coldSteel);
    hanger.position.set(g.x, safeY, g.z);
    clockHub.add(hanger);

    const gear = createSculptedClockGear(g.r, g.h, g.spokes, g.teeth, mats.coldSteel, mats.silverSteel);
    holder.add(gear);
    clockHub.add(holder);
    subGears.push({ mesh: gear, speed: g.speed });
  }

  const northSpireGroup = new THREE.Group();
  northSpireGroup.position.set(0, -18, -545);
  const spireShaftGeo = new THREE.CylinderGeometry(4.6, 3.2, 68, 8);
  spireShaftGeo.translate(0, -34, 0);
  northSpireGroup.add(slotRegistry.makeBlockMesh(spireShaftGeo, mats.silverSteel, { wireframeMat: mats.wireSteel, collide: false, castShadow: false }));
  const spireConeGeo = new THREE.ConeGeometry(10.5, 24, 12);
  spireConeGeo.rotateX(Math.PI);
  spireConeGeo.translate(0, -78, 0);
  northSpireGroup.add(slotRegistry.makeBlockMesh(spireConeGeo, mats.coldSteel, { wireframeMat: mats.wireSteel, collide: false, castShadow: false }));
  clockHub.add(northSpireGroup);

  // =========================================================================
  // 4. 對照 views/02.jpg 正中央：四柱箱型 X 型交叉斜撐冷白鋼桁架巨擺臂 & Ø37m 同心螺栓巨擺錘
  // =========================================================================
  const pendulumPivot = new THREE.Group();
  pendulumPivot.name = 'f090_12s_giant_pendulum';
  pendulumPivot.position.set(-4, -118, 105); // 支點世界高度 Y = 196m
  clockHub.add(pendulumPivot);

  // 頂部擒縱樞軸滾筒軸承座
  const gimbalGeo = new THREE.CylinderGeometry(9.5, 9.5, 16.0, 16);
  gimbalGeo.rotateZ(Math.PI * 0.5);
  pendulumPivot.add(new THREE.Mesh(gimbalGeo, mats.coldSteel));

  const armLen = 82.0;
  const upperTrussLen = 58.0;

  // (A) 上段四柱箱型冷銀鋼桁架塔臂（4 根角弦桿 + 6 節四面 X 型交叉斜腹桿）
  for (const sx of [-4.4, 4.4]) {
    for (const sz of [-3.4, 3.4]) {
      const chordGeo = new THREE.BoxGeometry(1.45, upperTrussLen, 1.45);
      chordGeo.translate(sx, -upperTrussLen * 0.5, sz);
      pendulumPivot.add(new THREE.Mesh(chordGeo, mats.silverSteel));
    }
  }

  const bayCount = 6;
  const bayH = upperTrussLen / bayCount;
  const diagLen = Math.hypot(8.8, bayH);
  const diagAngle = Math.atan2(8.8, bayH);
  const diagGeo = new THREE.BoxGeometry(0.75, diagLen, 0.75);
  const diagMats = [];
  const pDummy = new THREE.Object3D();

  for (let b = 0; b < bayCount; b++) {
    const midY = -(b + 0.5) * bayH;
    // 前後兩面 X 型交叉斜撐
    for (const sz of [-3.4, 3.4]) {
      for (const sgn of [-1, 1]) {
        pDummy.position.set(0, midY, sz);
        pDummy.rotation.set(0, 0, sgn * diagAngle);
        pDummy.updateMatrix();
        diagMats.push(pDummy.matrix.clone());
      }
    }
    // 水平橫隔框樑
    const frameY = -(b + 1) * bayH;
    const hFrame = new THREE.BoxGeometry(10.2, 1.35, 8.2);
    hFrame.translate(0, frameY, 0);
    pendulumPivot.add(new THREE.Mesh(hFrame, mats.coldSteel));
  }

  const diagInst = new THREE.InstancedMesh(diagGeo, mats.silverSteel, diagMats.length);
  diagMats.forEach((m, idx) => diagInst.setMatrixAt(idx, m));
  diagInst.instanceMatrix.needsUpdate = true;
  diagInst.computeBoundingSphere();
  pendulumPivot.add(diagInst);

  // (B) 下段漸收雙夾板鍛鐵吊耳（由 -58m 延伸抱持至擺錘中心 -93.5m）
  const lowerYokeLen = armLen - upperTrussLen + 11.5;
  for (const sz of [-4.2, 4.2]) {
    const yokePlate = new THREE.BoxGeometry(5.2, lowerYokeLen, 1.2);
    yokePlate.translate(0, -upperTrussLen - lowerYokeLen * 0.5, sz);
    pendulumPivot.add(new THREE.Mesh(yokePlate, mats.coldSteel));
  }
  const centerRod = new THREE.CylinderGeometry(1.6, 1.6, armLen + 10.0, 12);
  centerRod.translate(0, -(armLen + 10.0) * 0.5, 0);
  pendulumPivot.add(new THREE.Mesh(centerRod, mats.silverSteel));

  // (C) Ø37m 雙凸車削拉絲冷銀白鋼巨型擺錘（帶三層同心階梯環與 16 顆環狀配重六角螺栓）
  const bobRadius = 18.5;
  const bobCenterY = -armLen - 11.5;

  const bobMainGeo = new THREE.CylinderGeometry(bobRadius, bobRadius, 7.2, 44);
  bobMainGeo.rotateX(Math.PI * 0.5);
  bobMainGeo.translate(0, bobCenterY, 0);
  pendulumPivot.add(new THREE.Mesh(bobMainGeo, mats.silverSteel));

  const bobBevelGeo = new THREE.CylinderGeometry(bobRadius * 0.80, bobRadius * 0.94, 9.4, 36);
  bobBevelGeo.rotateX(Math.PI * 0.5);
  bobBevelGeo.translate(0, bobCenterY, 0);
  pendulumPivot.add(new THREE.Mesh(bobBevelGeo, mats.silverSteel));

  const bobCoreGeo = new THREE.CylinderGeometry(bobRadius * 0.44, bobRadius * 0.50, 11.4, 24);
  bobCoreGeo.rotateX(Math.PI * 0.5);
  bobCoreGeo.translate(0, bobCenterY, 0);
  pendulumPivot.add(new THREE.Mesh(bobCoreGeo, mats.coldSteel));

  const bobAxleCap = new THREE.CylinderGeometry(3.4, 3.4, 13.0, 16);
  bobAxleCap.rotateX(Math.PI * 0.5);
  bobAxleCap.translate(0, bobCenterY, 0);
  pendulumPivot.add(new THREE.Mesh(bobAxleCap, mats.silverSteel));

  // 環繞擺錘前後表面的 16 顆巨型配重六角鉚釘螺栓
  const boltGeo = new THREE.CylinderGeometry(0.95, 0.95, 10.6, 6);
  boltGeo.rotateX(Math.PI * 0.5);
  const boltInst = new THREE.InstancedMesh(boltGeo, mats.coldSteel, 16);
  for (let bi = 0; bi < 16; bi++) {
    const ba = (bi / 16) * Math.PI * 2;
    const br = bobRadius * 0.66;
    pDummy.position.set(Math.cos(ba) * br, bobCenterY + Math.sin(ba) * br, 0);
    pDummy.rotation.set(0, 0, 0);
    pDummy.updateMatrix();
    boltInst.setMatrixAt(bi, pDummy.matrix);
  }
  boltInst.instanceMatrix.needsUpdate = true;
  boltInst.computeBoundingSphere();
  pendulumPivot.add(boltInst);

  // 下方破風調音尖錐指針（最低點 Y ≈ 80.5m，保有充裕高空安全淨距）
  const bobTipGeo = new THREE.ConeGeometry(4.4, 15.0, 12);
  bobTipGeo.rotateX(Math.PI);
  bobTipGeo.translate(0, bobCenterY - bobRadius - 5.5, 0);
  pendulumPivot.add(new THREE.Mesh(bobTipGeo, mats.coldSteel));

  // =========================================================================
  // 5. 天地巨構呼應：4 座從天花板桁架斜拉繃緊至荒原岩盤的「重型冷鋼張力配重錨定巨墩」
  // =========================================================================
  const tensionAnchors = [
    { gx: -545, gz: -195, tx: -340, tz: -180 },
    { gx: -585, gz: 135,  tx: -380, tz: 145 },
    { gx: 395,  gz: -285, tx: 250,  tz: -220 },
    { gx: 605,  gz: 285,  tx: 430,  tz: 265 }
  ];

  for (const ta of tensionAnchors) {
    const gy = getTerrainHeight(ta.gx, ta.gz);
    const groundPt = new THREE.Vector3(ta.gx, gy + 5.5, ta.gz);
    const ceilPt = new THREE.Vector3(ta.tx, ceilingY - 4.0, ta.tz);
    const cableVec = ceilPt.clone().sub(groundPt);
    const cableLen = cableVec.length();
    const cableDir = cableVec.clone().normalize();
    const anchorYaw = Math.atan2(cableDir.x, cableDir.z);

    const anchorGroup = new THREE.Group();
    anchorGroup.position.set(ta.gx, gy - 2.5, ta.gz);
    anchorGroup.rotation.y = anchorYaw;

    const concreteBase = new THREE.BoxGeometry(15.5, 11.0, 21.0);
    concreteBase.translate(0, 4.5, -2.0);
    anchorGroup.add(slotRegistry.makeBlockMesh(concreteBase, mats.stone));

    const steelJaw = new THREE.BoxGeometry(9.6, 13.5, 14.0);
    steelJaw.rotateX(-0.46);
    steelJaw.translate(0, 8.2, 2.2);
    anchorGroup.add(slotRegistry.makeBlockMesh(steelJaw, mats.coldSteel, { wireframeMat: mats.wireSteel }));

    const pinCyl = new THREE.CylinderGeometry(2.2, 2.2, 11.4, 12);
    pinCyl.rotateZ(Math.PI * 0.5);
    pinCyl.translate(0, 9.2, 4.5);
    anchorGroup.add(new THREE.Mesh(pinCyl, mats.silverSteel));
    root.add(anchorGroup);

    const perp = new THREE.Vector3(-cableDir.z, 0, cableDir.x).normalize();
    for (const side of [-2.4, 2.4]) {
      const cGeo = new THREE.CylinderGeometry(0.36, 0.42, cableLen, 6);
      const cMesh = new THREE.Mesh(cGeo, mats.silverSteel);
      const mid = groundPt.clone().add(ceilPt).multiplyScalar(0.5).addScaledVector(perp, side);
      cMesh.position.copy(mid);
      cMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cableDir);
      root.add(cMesh);
    }
  }

  let lastCycleIndex = -1;

  function update(elapsed, onPendulumBeat) {
    for (const r of rotatingRings) {
      r.mesh.rotation.y = elapsed * r.speed;
    }
    for (const g of subGears) {
      g.mesh.rotation.y = elapsed * g.speed;
    }

    const omega = (Math.PI * 2) / FLOOR_META.pendulumPeriodS;
    const swingAngle = Math.sin(elapsed * omega) * 0.32;
    pendulumPivot.rotation.z = swingAngle;

    const cycleIndex = Math.floor(elapsed / FLOOR_META.pendulumPeriodS);
    if (cycleIndex !== lastCycleIndex) {
      if (lastCycleIndex !== -1 && onPendulumBeat) {
        onPendulumBeat();
      }
      lastCycleIndex = cycleIndex;
    }

    return {
      swingAngle,
      phaseProgress: (elapsed % FLOOR_META.pendulumPeriodS) / FLOOR_META.pendulumPeriodS
    };
  }

  return { root, pendulumPivot, update };
}
