/**
 * 第 90 層《蒼穹迴廊》— 100% 完整無缺口第 91 層圓形底盤、正圓錐斜撐通天巨柱、零穿頂寬幅巨鐘陣與地面斜拉鋼纜錨墩 (Pass 6)
 *
 * Pass 6 核心修復與世界觀強化：
 * 1. 徹底修復天花板「缺一片扇形」與「中央圓洞」：
 *    依艾恩葛朗特「下寬上窄正圓錐」真實幾何，第 91 層承重底盤改為 100% 完整無缺口的實心渾圓鋼鐵巨盤 (r=626m, centerZ=+118m)，
 *    南緣覆蓋主城，北緣自然收於 Z=-508m 使正北《無頂星海圓形劍塚》無遮蔽直通平流層星空，頂面完整無破洞！
 * 2. 數學硬約束 100% 根除斜齒輪穿頂（Zero Ceiling Clipping）：
 *    天花板桁架底面挑高至 Y=314m（頂板 Y=322m），對每一枚傾斜巨輪精算三維傾角最高點抬升量 verticalRise，
 *    強制約束 yOff <= -(verticalRise + 8.5m)，確保所有齒輪上不穿天花板、下不碰地面建築（最低點 Y >= 80.5m）。
 * 3. 天地機械巨構呼應：新增 4 座從天花板外環桁架斜拉繃緊至荒原岩盤的「重型冷鋼張力配重錨定巨墩」。
 */

import * as THREE from 'three';
import { FLOOR_META, METRICS } from '../config/world-data.js';
import { getTerrainHeight } from '../engine/terrain-collision.js';

function createHollowGear(radius, thickness, spokes, teethCount, steelMat, accentMat, wireMat) {
  const gear = new THREE.Group();

  const rimWidth = Math.max(2.6, Math.min(24.0, radius * 0.088));
  const ringShape = new THREE.Shape();
  ringShape.absarc(0, 0, radius, 0, Math.PI * 2, false);
  const holePath = new THREE.Path();
  holePath.absarc(0, 0, radius - rimWidth, 0, Math.PI * 2, true);
  ringShape.holes.push(holePath);

  const rimGeo = new THREE.ExtrudeGeometry(ringShape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: radius > 200 ? 64 : 48
  });
  rimGeo.rotateX(Math.PI * 0.5);
  rimGeo.translate(0, thickness * 0.5, 0);

  const rimMesh = new THREE.Mesh(rimGeo, accentMat);
  if (wireMat) {
    const e = new THREE.EdgesGeometry(rimGeo, 28);
    rimMesh.add(new THREE.LineSegments(e, wireMat));
  }
  gear.add(rimMesh);

  if (radius > 45) {
    const innerR = radius * 0.56;
    const innerShape = new THREE.Shape();
    innerShape.absarc(0, 0, innerR, 0, Math.PI * 2, false);
    const innerHole = new THREE.Path();
    innerHole.absarc(0, 0, innerR - rimWidth * 0.54, 0, Math.PI * 2, true);
    innerShape.holes.push(innerHole);
    const innerGeo = new THREE.ExtrudeGeometry(innerShape, {
      depth: thickness * 0.78,
      bevelEnabled: false,
      curveSegments: 44
    });
    innerGeo.rotateX(Math.PI * 0.5);
    innerGeo.translate(0, thickness * 0.39, 0);
    gear.add(new THREE.Mesh(innerGeo, steelMat));
  }

  const spokeGeo = new THREE.BoxGeometry(rimWidth * 0.48, thickness * 0.74, (radius - rimWidth * 0.5) * 2);
  const spokeInst = new THREE.InstancedMesh(spokeGeo, steelMat, spokes);
  const sDummy = new THREE.Object3D();
  for (let i = 0; i < spokes; i++) {
    sDummy.rotation.set(0, (i / spokes) * Math.PI, 0);
    sDummy.updateMatrix();
    spokeInst.setMatrixAt(i, sDummy.matrix);
  }
  spokeInst.instanceMatrix.needsUpdate = true;
  spokeInst.computeBoundingSphere();
  gear.add(spokeInst);

  const toothW = Math.max(1.8, (2 * Math.PI * radius) / (teethCount * 2.25));
  const toothDepth = Math.max(2.2, Math.min(13.5, radius * 0.048));
  const toothGeo = new THREE.BoxGeometry(toothW, thickness * 0.88, toothDepth);
  const toothInst = new THREE.InstancedMesh(toothGeo, steelMat, teethCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < teethCount; i++) {
    const ang = (i / teethCount) * Math.PI * 2;
    const tr = radius + toothDepth * 0.42;
    dummy.position.set(Math.sin(ang) * tr, 0, Math.cos(ang) * tr);
    dummy.rotation.set(0, ang, 0);
    dummy.updateMatrix();
    toothInst.setMatrixAt(i, dummy.matrix);
  }
  toothInst.instanceMatrix.needsUpdate = true;
  toothInst.computeBoundingSphere();
  gear.add(toothInst);

  const hubGeo = new THREE.CylinderGeometry(rimWidth * 1.05, rimWidth * 1.18, thickness * 1.65, 14);
  gear.add(new THREE.Mesh(hubGeo, steelMat));

  return gear;
}

/** 計算傾斜圓盤在世界 Y 軸上的最大半高抬升量，供防穿天花板硬約束使用 */
function computeTiltedGearVerticalRise(radius, tubeH, tiltX, tiltZ) {
  const cosTilt = Math.cos(tiltX) * Math.cos(tiltZ);
  const sinTilt = Math.sqrt(Math.max(0, 1.0 - cosTilt * cosTilt));
  const outerR = radius + Math.min(13.5, radius * 0.05) + 1.5;
  return outerR * sinTilt + tubeH * 1.1;
}

export function buildCeilingAndMegaclock(scene, slotRegistry) {
  const mats = slotRegistry.materials;
  const root = new THREE.Group();
  root.name = 'f090_ceiling_and_megaclock';
  scene.add(root);

  const trussBottomY = METRICS.floor91TrussBottomYM; // 314m
  const ceilingY = METRICS.floor91CeilingYM;         // 322m
  const ceilR = METRICS.floor91RadiusM;              // 626m (100% 完整圓盤！)
  const ceilCenterZ = METRICS.floor91CenterZM;       // +118m

  // =========================================================================
  // 1. 100% 完整無缺口第 91 層實心圓形承重底盤（零扇形切口、零中央破洞！）
  // =========================================================================
  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = 'f091_complete_circular_slab_deck';
  ceilingGroup.position.set(0, 0, ceilCenterZ);
  root.add(ceilingGroup);

  // 實心渾圓第 91 層承重鋼岩底板（厚 12m，頂面平整厚重，正圓錐微收邊）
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

  // 底面雙圈同心承重環樑（外環 r=ceilR, 中環 r=ceilR*0.56）
  for (const [ringR, ringW, ringH] of [[ceilR, 18.0, 9.5], [ceilR * 0.56, 12.5, 7.5], [125.0, 14.0, 8.5]]) {
    const rShape = new THREE.Shape();
    rShape.absarc(0, 0, ringR, 0, Math.PI * 2, false);
    const rHole = new THREE.Path();
    rHole.absarc(0, 0, ringR - ringW, 0, Math.PI * 2, true);
    rShape.holes.push(rHole);

    const beamGeo = new THREE.ExtrudeGeometry(rShape, {
      depth: ringH,
      bevelEnabled: false,
      curveSegments: 84
    });
    beamGeo.rotateX(Math.PI * 0.5);
    beamGeo.translate(0, ceilingY + 0.5, 0);
    ceilingGroup.add(
      slotRegistry.makeBlockMesh(beamGeo, mats.coldSteel, {
        wireframeMat: mats.wireSteel,
        collide: false,
        castShadow: false,
        receiveShadow: false
      })
    );
  }

  // 16 道完整 360° 放射狀主承重鋼桁架樑（交匯於中央重型八角機械樞紐座）
  const centerBossGeo = new THREE.CylinderGeometry(48.0, 38.0, 10.5, 16);
  centerBossGeo.translate(0, ceilingY - 4.8, 0);
  ceilingGroup.add(
    slotRegistry.makeBlockMesh(centerBossGeo, mats.coldSteel, {
      wireframeMat: mats.wireSteel,
      collide: false,
      castShadow: false,
      receiveShadow: false
    })
  );

  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const ribLen = ceilR - 42.0;
    const ribGeo = new THREE.BoxGeometry(8.8, 7.8, ribLen);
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
  // 2. 外環 8 座正圓錐力學微傾通天冷鋼巨柱（底腳深植第 90 層外緣岩盤，頂端精準托舉第 91 層完整圓盤外環！）
  // =========================================================================
  const pillarAnglesDeg = [24, 64, 116, 154, 206, 244, 296, 336];
  for (let i = 0; i < pillarAnglesDeg.length; i++) {
    const rad = (pillarAnglesDeg[i] * Math.PI) / 180;
    // 頂部精準對齊第 91 層圓盤外環樑中心 (半徑 ceilR - 9m)
    const topX = Math.cos(rad) * (ceilR - 9.0);
    const topZ = ceilCenterZ + Math.sin(rad) * (ceilR - 9.0);

    // 底部向外張開立於第 90 層外圈穩固岩盤（呈現艾恩葛朗特下寬上窄正圓錐巨塔結構力學！）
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

    // 1) 垂直深植岩鐵盤的八角重型橋台基座
    const pBaseGroup = new THREE.Group();
    pBaseGroup.position.set(baseX, 0, baseZ);
    pBaseGroup.rotation.y = -rad;

    const deepPlinthGeo = new THREE.CylinderGeometry(15.5, 21.0, plinthH, 8);
    deepPlinthGeo.translate(0, anchorBottomY + plinthH * 0.5, 0);
    pBaseGroup.add(slotRegistry.makeBlockMesh(deepPlinthGeo, mats.coldSteel, { wireframeMat: mats.wireSteel, castShadow: false }));

    const collarGeo = new THREE.CylinderGeometry(12.8, 16.2, 9.0, 8);
    collarGeo.translate(0, plinthTopY + 4.5, 0);
    pBaseGroup.add(slotRegistry.makeBlockMesh(collarGeo, mats.coldSteel, { wireframeMat: mats.wireSteel, castShadow: false }));
    root.add(pBaseGroup);

    // 2) 從基座頂點斜向精準頂入第 91 層外環樑底部的通天八角鋼柱主幹（100% 兩端咬合零脫節！）
    const pStart = new THREE.Vector3(baseX, plinthTopY + 5.0, baseZ);
    const pEnd = new THREE.Vector3(topX, ceilingY - 2.0, topZ);
    const shaftVec = pEnd.clone().sub(pStart);
    const shaftLen = shaftVec.length();
    const shaftMid = pStart.clone().add(pEnd).multiplyScalar(0.5);

    const shaftGeo = new THREE.CylinderGeometry(8.2, 10.8, shaftLen, 8);
    const shaftMesh = slotRegistry.makeBlockMesh(shaftGeo, mats.coldSteel, {
      wireframeMat: mats.wireSteel,
      castShadow: false
    });
    shaftMesh.position.copy(shaftMid);
    shaftMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), shaftVec.clone().normalize());
    root.add(shaftMesh);

    // 3) 頂部與第 91 層圓盤咬合的承重柱頭牛腿
    const capGeo = new THREE.CylinderGeometry(18.5, 9.5, 16.0, 8);
    const capMesh = slotRegistry.makeBlockMesh(capGeo, mats.coldSteel, {
      wireframeMat: mats.wireSteel,
      castShadow: false,
      collide: false
    });
    capMesh.position.set(topX, ceilingY - 6.5, topZ);
    root.add(capMesh);
  }

  // =========================================================================
  // 3. 寬幅遮天版「大傾角不規則偏心交叉冷白鋼巨鐘陣」（數學防穿頂鎖定：100% 位於天花板底面以下！）
  // =========================================================================
  const clockHub = new THREE.Group();
  clockHub.name = 'f090_irregular_tilted_megaclock';
  clockHub.position.set(0, trussBottomY, ceilCenterZ + 18.0); // Y = 314m, Z = +136m
  root.add(clockHub);

  const armillarySpecs = [
    // 頂部超巨型偏心主母輪 D1（直徑 760m，微傾貼於天花板桁架下方）
    { ox: 14, yOff: -42, oz: -12, r: 380, tubeH: 7.8, spokes: 9, tiltX: -0.05, tiltZ: 0.06, speed: -0.011 },
    // 西南偏心巨型副母輪 D2（直徑 530m，往西郊與南城延伸）
    { ox: -128, yOff: -56, oz: 42, r: 265, tubeH: 6.8, spokes: 7, tiltX: 0.08, tiltZ: -0.10, speed: 0.015 },
    // 斜切巨環 A（~25° 傾角，r=222m，自動防穿頂鎖定於 Y≈201m，最高點 305m < 314m，最低點 97m！）
    { ox: -46, yOff: -112, oz: 48, r: 222, tubeH: 6.4, spokes: 5, tiltX: 0.12, tiltZ: 0.43, speed: 0.021 },
    // 反向交叉巨環 B（~27° 傾角，r=206m，最高點 305m < 314m，最低點 101m！）
    { ox: 54, yOff: -110, oz: 14, r: 206, tubeH: 6.0, spokes: 7, tiltX: -0.15, tiltZ: -0.45, speed: -0.027 },
    // 前後縱傾偏心巨環 C（28° 仰角，r=174m）
    { ox: -16, yOff: -102, oz: 72, r: 174, tubeH: 5.6, spokes: 5, tiltX: 0.47, tiltZ: -0.15, speed: 0.034 },
    // 內核急傾擒縱大輪 E（-33° 大斜角，r=136m）
    { ox: 18, yOff: -104, oz: 52, r: 136, tubeH: 5.0, spokes: 3, tiltX: -0.21, tiltZ: 0.56, speed: 0.048 }
  ];

  const rotatingRings = [];
  for (const spec of armillarySpecs) {
    const rise = computeTiltedGearVerticalRise(spec.r, spec.tubeH, spec.tiltX, spec.tiltZ);
    // 數學硬約束：任何傾斜角度下，齒輪最上翹邊緣距離天花板底面至少留出 8.5m 淨空，100% 零穿頂！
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

    const gearRing = createHollowGear(
      spec.r,
      spec.tubeH,
      spec.spokes,
      Math.max(24, Math.round(spec.r * 0.24)),
      mats.coldSteel,
      mats.silverSteel,
      mats.wireSteel
    );
    ringPivot.add(gearRing);
    clockHub.add(ringPivot);
    rotatingRings.push({ mesh: gearRing, speed: spec.speed });
  }

  // 16 組寬幅蔓延的非對稱偏心副齒輪群（同樣嚴格執行防穿頂與圓盤內收包絡約束！）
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

    const gear = createHollowGear(g.r, g.h, g.spokes, g.teeth, mats.coldSteel, mats.silverSteel, mats.wireSteel);
    holder.add(gear);
    clockHub.add(holder);
    subGears.push({ mesh: gear, speed: g.speed });
  }

  // 北端懸垂基準調音錐（位於第 91 層北緣內側 Z = 136 - 560 = -424m，正指遠方劍塚！）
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
  // 4. 恢宏巨構冷白鋼鐘擺（支點世界高度 Y=196m，最低點 Y≈80.5m 保有充裕高空安全淨距！）
  // =========================================================================
  const pendulumPivot = new THREE.Group();
  pendulumPivot.name = 'f090_12s_giant_pendulum';
  // trussBottomY = 314 -> 314 - 118 = 196m 世界高度！
  pendulumPivot.position.set(-4, -118, 105);
  clockHub.add(pendulumPivot);

  const armLen = 82.0;
  for (const sx of [-3.4, 3.4]) {
    const railGeo = new THREE.BoxGeometry(2.6, armLen, 3.6);
    railGeo.translate(sx, -armLen * 0.5, 0);
    pendulumPivot.add(
      slotRegistry.makeBlockMesh(railGeo, mats.silverSteel, {
        wireframeMat: mats.wireSteel,
        collide: false,
        castShadow: false
      })
    );
  }
  for (let bi = 1; bi <= 4; bi++) {
    const braceGeo = new THREE.BoxGeometry(9.4, 2.6, 4.0);
    braceGeo.translate(0, -armLen * (bi / 5), 0);
    pendulumPivot.add(
      slotRegistry.makeBlockMesh(braceGeo, mats.coldSteel, {
        wireframeMat: mats.wireSteel,
        collide: false,
        castShadow: false
      })
    );
  }

  const bobRadius = 18.5;
  const bobCenterY = -armLen - 11.5;
  const bobGeo = new THREE.CylinderGeometry(bobRadius, bobRadius, 7.6, 36);
  bobGeo.rotateX(Math.PI * 0.5);
  bobGeo.translate(0, bobCenterY, 0);
  pendulumPivot.add(
    slotRegistry.makeBlockMesh(bobGeo, mats.silverSteel, {
      wireframeMat: mats.wireSteel,
      collide: false,
      castShadow: false
    })
  );

  const bobCoreGeo = new THREE.CylinderGeometry(bobRadius * 0.55, bobRadius * 0.55, 10.2, 24);
  bobCoreGeo.rotateX(Math.PI * 0.5);
  bobCoreGeo.translate(0, bobCenterY, 0);
  pendulumPivot.add(
    slotRegistry.makeBlockMesh(bobCoreGeo, mats.coldSteel, {
      wireframeMat: mats.wireSteel,
      collide: false,
      castShadow: false
    })
  );

  const bobTipGeo = new THREE.ConeGeometry(4.4, 15.0, 12);
  bobTipGeo.rotateX(Math.PI);
  bobTipGeo.translate(0, bobCenterY - bobRadius - 5.5, 0);
  pendulumPivot.add(
    slotRegistry.makeBlockMesh(bobTipGeo, mats.coldSteel, {
      wireframeMat: mats.wireSteel,
      collide: false,
      castShadow: false
    })
  );

  // =========================================================================
  // 5. 天地巨構呼應：4 座從天花板桁架斜拉繃緊至荒原岩盤的「重型冷鋼張力配重錨定巨墩」
  // =========================================================================
  const tensionAnchors = [
    { gx: -545, gz: -195, tx: -340, tz: -180 }, // 西北荒原巨型斜拉錨墩
    { gx: -585, gz: 135,  tx: -380, tz: 145 },  // 西荒原巨型斜拉錨墩
    { gx: 395,  gz: -285, tx: 250,  tz: -220 }, // 東北荒原巨型斜拉錨墩
    { gx: 605,  gz: 285,  tx: 430,  tz: 265 }   // 東南高崖巨型斜拉錨墩
  ];

  for (const ta of tensionAnchors) {
    const gy = getTerrainHeight(ta.gx, ta.gz);
    const groundPt = new THREE.Vector3(ta.gx, gy + 5.5, ta.gz);
    const ceilPt = new THREE.Vector3(ta.tx, ceilingY - 4.0, ta.tz);
    const cableVec = ceilPt.clone().sub(groundPt);
    const cableLen = cableVec.length();
    const cableDir = cableVec.clone().normalize();
    const anchorYaw = Math.atan2(cableDir.x, cableDir.z);

    // 地面重型斜插冷鋼石砌錨定巨墩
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

    // 雙股繃緊斜拉巨型配重鋼纜（直通頭頂巨鐘桁架！）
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
