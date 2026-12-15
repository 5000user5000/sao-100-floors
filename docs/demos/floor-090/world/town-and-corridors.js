/**
 * 第 90 層《蒼穹迴廊》— 核心城鎮《守燈廊》每戶出入門口、三級全連通地面色標路網與零多餘天橋 (Pass 4)
 *
 * Pass 4 城鎮邏輯全面重構：
 * 1. 移除所有平地多餘天橋（徹底修復城東紅圈無故爬樓梯架橋與撞屋簷 BUG）：
 *    全城僅保留中央南北主街低谷上方、兩端真正平接左右 +5.2m/+10.4m 高台走廊的 4 座跨谷圓拱天橋。
 *    城東與城西腹地釋放為順應自然碗狀山坡的開闊聚落街廓。
 * 2. 每棟建築皆設計明確「出入門口（Doorway）」：
 *    一樓正面牆根中央設有立體深色門框挑簷與暖光門扉，二樓設亮燈窗帶，一眼可辨識每戶正門朝向。
 * 3. 「門口 → 入戶小路 → 街區小路 → 主幹道」三級樹狀有機路網（純地形顏色標記，零 3D 道路建模、零吃土黑線）：
 *    每一棟房屋生成時，必從其正門口牽出一條避開所有建築包圍盒的入戶小路，連入鄰近小路或街區支巷，再匯入主幹道與四大廣場，
 *    且後續房屋嚴格避讓所有已規劃道路，達成 100% 門門有路、路路相通、零孤島、零穿模。
 */

import * as THREE from 'three';
import { HERO_LANDMARK_SLOTS, TOWN_PLAZAS } from '../config/world-data.js';
import { getGorgeFactor, getTerrainHeight } from '../engine/terrain-collision.js';

function createArchedBridgeGeometry(span, deckTopY, archRadius, width) {
  const halfSpan = span * 0.5;
  const r = Math.min(archRadius, halfSpan * 0.68);
  const shape = new THREE.Shape();
  shape.moveTo(-halfSpan, 0);
  shape.lineTo(-r, 0);
  shape.absarc(0, 0, r, Math.PI, 0, true);
  shape.lineTo(halfSpan, 0);
  shape.lineTo(halfSpan, deckTopY);
  shape.lineTo(-halfSpan, deckTopY);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
    curveSegments: 20
  });
  geo.translate(0, 0, -width * 0.5);
  return geo;
}

function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz || 1e-6;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const cx = ax + vx * t;
  const cz = az + vz * t;
  return { dist: Math.hypot(px - cx, pz - cz), cx, cz, t };
}

function segmentDistToPoint(ax, az, bx, bz, px, pz) {
  return distToSegment(px, pz, ax, az, bx, bz).dist;
}

export function buildTownAndCorridors(scene, slotRegistry) {
  const mats = slotRegistry.materials;
  const root = new THREE.Group();
  root.name = 'f090_lampwatch_bastion_and_corridors';
  scene.add(root);

  const roadPaintData = [];

  // =========================================================================
  // 1. 四大廣場色標與一級主幹道、二級街區小路網（純地形顏色標記，零 3D 地面道路建模！）
  // =========================================================================
  for (const plaza of TOWN_PLAZAS) {
    const wx = plaza.mapX;
    const wz = -plaza.mapY;
    const wy = getTerrainHeight(wx, wz);

    // 廣場直接烘焙至地形 2048px 顏色遮罩，徹底消除斜坡上圓盤邊緣浮出或吃土！
    roadPaintData.push({
      type: 'plaza',
      x: wx,
      z: wz,
      r: plaza.radiusM
    });

    // 僅轉移門廣場中央保留立體白石星環傳送基座建築
    if (plaza.id === 'teleport-gate-plaza') {
      const pedestalGeo = new THREE.CylinderGeometry(8.5, 10.5, 1.25, 32);
      pedestalGeo.translate(0, 0.35, 0);
      const ped = slotRegistry.makeBlockMesh(pedestalGeo, mats.monument);
      ped.position.set(wx, wy, wz);
      root.add(ped);

      const archGeo = new THREE.TorusGeometry(5.2, 0.42, 12, 32, Math.PI);
      const arch = new THREE.Mesh(archGeo, mats.silverSteel);
      arch.position.set(wx, wy + 0.95, wz - 1.8);
      root.add(arch);
    }
  }

  // (A) 莊嚴中軸南向御道（寬 14.2m：由轉移門廣場直穿託付迴廊中央大拱門接上半圓觀景台）
  const royalSouthPromenade = [[0, 686], [0, 730], [0, 775]];
  roadPaintData.push({ type: 'path', tier: 'main', width: 14.2, points: royalSouthPromenade });

  // (B) 一級主幹道（寬 8.2m：貫穿四大廣場、西門運補引橋、東崖鑄鐘坊與星樞北門）
  const mainStreets = [
    [[0, 686], [0, 610], [0, 528], [0, 445], [0, 355], [0, 298]],            // 中央南北主街
    [[0, 686], [-64, 646], [-132, 612], [-192, 582]],                        // 轉移門 -> 西門市集
    [[-192, 582], [-182, 512], [-146, 446], [-88, 388], [0, 355]],           // 西環商棧大道
    [[0, 686], [56, 632], [114, 588], [156, 542]],                           // 轉移門 -> 星火庭院 -> 東崖鑄鐘坊
    [[156, 542], [152, 480], [122, 422], [68, 376], [0, 355]],               // 東環工匠上城大道（城東開闊骨幹！）
    [[-192, 582], [-126, 562], [-62, 548], [0, 528]],                        // 西城中軸橫街
    [[0, 528], [46, 526], [108, 526], [156, 542]]                            // 東城酒館北側橫街
  ];

  // (C) 二級街區連通小路網（寬 4.2m：小路連小路、再匯入主幹道，徹底理順城東與城西聚落肌理！）
  const neighborhoodAlleys = [
    // --- 城東重新規劃有機街區小路網（無多餘大橋、無橫斷擋牆，層次分明！） ---
    [[56, 632], [90, 658], [134, 654], [158, 604], [156, 542]],              // 東南麵包坊—齒靴老街環巷
    [[32, 718], [74, 700], [90, 658]],                                       // 東南近牆支巷
    [[114, 588], [108, 526], [106, 476], [86, 430], [68, 376]],              // 城東腹地南北脊線小路
    [[152, 480], [106, 476], [62, 476], [42, 452]],                          // 城東中段東西聯絡小路
    [[122, 422], [86, 430], [46, 424], [0, 414]],                            // 城東北段誓師前聯絡小路
    [[114, 588], [142, 578], [158, 604]],                                    // 鑄鐘坊南側小支巷

    // --- 城西有機街區小路網 ---
    [[-32, 718], [-86, 704], [-142, 672], [-180, 628], [-192, 582]],         // 西南花房外環小路
    [[-64, 646], [-86, 598], [-126, 562], [-124, 502], [-108, 442], [-88, 388]], // 城西腹地南北脊線小路
    [[-182, 512], [-152, 504], [-124, 502], [-72, 498], [-48, 492]],         // 城西中段東西聯絡小路
    [[-146, 446], [-108, 442], [-66, 436], [0, 414]],                        // 城西北段聯絡小路
    [[-64, 646], [-54, 594], [-62, 548]],                                    // 茶座至浴場東側內巷
    [[-132, 612], [-142, 642], [-142, 672]]                                  // 西南腹地串聯小路
  ];

  for (const pts of mainStreets) {
    roadPaintData.push({ type: 'path', tier: 'main', width: 8.2, points: pts });
  }
  for (const pts of neighborhoodAlleys) {
    roadPaintData.push({ type: 'path', tier: 'alley', width: 4.2, points: pts });
  }

  // 建立可供房屋查詢與入戶小路接駁的動態道路線段池（包含 halfWidth 供嚴格避讓）
  const roadSegments = [];
  function registerPathSegments(points, halfWidth, allowDoorHook = true) {
    for (let i = 0; i < points.length - 1; i++) {
      roadSegments.push({
        ax: points[i][0],
        az: points[i][1],
        bx: points[i + 1][0],
        bz: points[i + 1][1],
        halfW: halfWidth,
        allowDoorHook
      });
    }
  }

  registerPathSegments(royalSouthPromenade, 7.2, false);
  for (const pts of mainStreets) registerPathSegments(pts, 4.2, true);
  for (const pts of neighborhoodAlleys) registerPathSegments(pts, 2.2, true);

  // =========================================================================
  // 2. 防風外城牆：南端貼齊託付迴廊、西門咬合雙塔運補關卡、東端收口於鑄鐘坊露台
  // =========================================================================
  const perimeterNodes = [
    [-110, 761],
    [-178, 736],
    [-226, 668],
    [-242, 592],
    null,
    [-238, 558],
    [-222, 472],
    [-175, 392],
    [-102, 332],
    [-26, 302],
    null,
    [26, 302],
    [104, 334],
    [160, 395],
    [186, 468],
    [188, 515],
    null,
    [188, 565],
    [178, 648],
    [152, 716],
    [110, 761]
  ];

  const wallMats = [];
  const towerMats = [];
  const wDummy = new THREE.Object3D();

  for (let i = 0; i < perimeterNodes.length - 1; i++) {
    const p0 = perimeterNodes[i];
    const p1 = perimeterNodes[i + 1];
    if (!p0 || !p1) continue;

    const [x0, z0] = p0;
    const [x1, z1] = p1;
    const segLen = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(1, Math.ceil(segLen / 22));

    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const t1 = (s + 1) / steps;
      const ax = x0 + (x1 - x0) * t0;
      const az = z0 + (z1 - z0) * t0;
      const bx = x0 + (x1 - x0) * t1;
      const bz = z0 + (z1 - z0) * t1;
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      if (getGorgeFactor(mx, mz) > 0.02) continue;

      const subLen = Math.hypot(bx - ax, bz - az);
      const wy = Math.min(getTerrainHeight(ax, az), getTerrainHeight(bx, bz)) - 1.8;
      wDummy.position.set(mx, wy, mz);
      wDummy.rotation.set(0, -Math.atan2(bz - az, bx - ax), 0);
      wDummy.scale.set(subLen + 0.8, 11.2, 4.5);
      wDummy.updateMatrix();
      wallMats.push(wDummy.matrix.clone());
    }
  }

  for (const node of perimeterNodes) {
    if (!node) continue;
    const [tx, tz] = node;
    if (getGorgeFactor(tx, tz) > 0.02) continue;
    const ty = getTerrainHeight(tx, tz) - 2.0;
    wDummy.position.set(tx, ty, tz);
    wDummy.rotation.set(0, 0, 0);
    wDummy.scale.set(7.4, 14.8, 7.4);
    wDummy.updateMatrix();
    towerMats.push(wDummy.matrix.clone());
  }

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  unitBoxGeo.translate(0, 0.5, 0);
  const wallInst = new THREE.InstancedMesh(unitBoxGeo, mats.stone, wallMats.length + towerMats.length);
  wallInst.castShadow = true;
  wallInst.receiveShadow = true;
  let wIdx = 0;
  for (const m of wallMats) wallInst.setMatrixAt(wIdx++, m);
  for (const m of towerMats) wallInst.setMatrixAt(wIdx++, m);
  wallInst.instanceMatrix.needsUpdate = true;
  wallInst.computeBoundingSphere();
  wallInst.matrixAutoUpdate = false;
  wallInst.updateMatrix();
  root.add(wallInst);
  slotRegistry.registerCollider(wallInst);

  // =========================================================================
  // 3. 英雄地標槽位註冊 + 地標正門口與門前引道標記
  // =========================================================================
  const buildingObstacles = [];

  for (const slot of HERO_LANDMARK_SLOTS) {
    const wx = slot.mapPos.x;
    const wz = -slot.mapPos.y;
    const wy =
      slot.id === 'lantern-rim-overlook' || slot.id === 'keepers-vestibule'
        ? 2.2
        : getTerrainHeight(wx, wz);

    if (slot.id !== 'lantern-rim-overlook' && slot.id !== 'keepers-vestibule') {
      buildingObstacles.push({
        x: wx,
        z: wz,
        r: Math.hypot(slot.size[0], slot.size[2]) * 0.50 + 2.2
      });
    }

    slotRegistry.mountSlot(
      root,
      slot,
      wy,
      (g, s) => {
        const [w, h, d] = s.size;

        if (s.id === 'keepers-vestibule') {
          const centerLocalZ = -764.0;
          const rInner = 751.8;
          const rOuter = 773.8;
          const halfAng = 0.145;
          const aStart = Math.PI * 0.5 - halfAng;
          const aEnd = Math.PI * 0.5 + halfAng;

          const arcShape = new THREE.Shape();
          arcShape.absarc(0, centerLocalZ, rOuter, aStart, aEnd, false);
          arcShape.absarc(0, centerLocalZ, rInner, aEnd, aStart, true);
          arcShape.closePath();

          const floorGeo = new THREE.ExtrudeGeometry(arcShape, { depth: 5.8, bevelEnabled: false, curveSegments: 44 });
          floorGeo.rotateX(Math.PI * 0.5);
          floorGeo.translate(0, 0.3, 0);
          g.add(slotRegistry.makeBlockMesh(floorGeo, mats.traversal));

          const roofGeo = new THREE.ExtrudeGeometry(arcShape, { depth: 2.2, bevelEnabled: false, curveSegments: 40 });
          roofGeo.rotateX(Math.PI * 0.5);
          roofGeo.translate(0, h, 0);
          g.add(slotRegistry.makeBlockMesh(roofGeo, mats.monument));

          const colCount = 16;
          for (let ci = 0; ci <= colCount; ci++) {
            const ang = aStart + (ci / colCount) * (aEnd - aStart);
            if (Math.abs(ang - Math.PI * 0.5) < 0.015) continue;

            for (const rad of [rInner + 1.5, rOuter - 1.5]) {
              const cx = Math.cos(ang) * rad;
              const cz = centerLocalZ + Math.sin(ang) * rad;
              const colGeo = new THREE.BoxGeometry(2.4, h - 2.2, 2.4);
              colGeo.translate(0, (h - 2.2) * 0.5, 0);
              const col = slotRegistry.makeBlockMesh(colGeo, mats.monument);
              col.position.set(cx, 0, cz);
              col.rotation.y = -(ang - Math.PI * 0.5);
              g.add(col);
            }
          }
        } else if (s.id === 'lantern-rim-overlook') {
          const halfW = 42.0;
          const straightExt = 3.0;

          const uShape = new THREE.Shape();
          uShape.moveTo(-halfW, -4.0);
          uShape.lineTo(-halfW, straightExt);
          uShape.absarc(0, straightExt, halfW, Math.PI, 0, true);
          uShape.lineTo(halfW, -4.0);
          uShape.closePath();

          const deckGeo = new THREE.ExtrudeGeometry(uShape, {
            depth: 2.6,
            bevelEnabled: false,
            curveSegments: 40
          });
          deckGeo.rotateX(Math.PI * 0.5);
          deckGeo.translate(0, 0.32, 0);
          g.add(slotRegistry.makeBlockMesh(deckGeo, mats.monument));

          for (const sx of [-22, 0, 22]) {
            const strutGeo = new THREE.BoxGeometry(3.4, 34.0, 4.4);
            strutGeo.rotateX(-0.78);
            strutGeo.translate(sx, -14.5, 16.5);
            g.add(slotRegistry.makeBlockMesh(strutGeo, mats.coldSteel, { wireframeMat: mats.wireSteel, collide: false }));
          }

          const railArcGeo = new THREE.CylinderGeometry(halfW - 0.8, halfW - 0.8, 1.2, 36, 1, true, -Math.PI * 0.5, Math.PI);
          railArcGeo.translate(0, 0.92, straightExt);
          g.add(slotRegistry.makeBlockMesh(railArcGeo, mats.coldSteel, { wireframeMat: mats.wireSteel }));

          for (const deg of [-78, -52, -26, 26, 52, 78]) {
            const rad = (deg * Math.PI) / 180;
            const px = Math.sin(rad) * (halfW - 2.2);
            const pz = straightExt + Math.cos(rad) * (halfW - 2.2);
            const pGeo = new THREE.CylinderGeometry(0.85, 0.98, 8.2, 14);
            pGeo.translate(px, 4.3, pz);
            g.add(slotRegistry.makeBlockMesh(pGeo, mats.monument));
          }

          const tipZ = straightExt + halfW - 3.8;
          const plinthGeo = new THREE.BoxGeometry(2.2, 1.45, 1.6);
          plinthGeo.translate(0, 1.0, tipZ);
          g.add(slotRegistry.makeBlockMesh(plinthGeo, mats.monument));

          const lanternGeo = new THREE.CylinderGeometry(0.35, 0.42, 0.85, 8);
          lanternGeo.translate(-1.4, 0.7, tipZ + 0.5);
          g.add(new THREE.Mesh(lanternGeo, mats.warmEmissive));
        } else if (s.id === 'starfire-tavern-inn') {
          const floorGeo = new THREE.BoxGeometry(w, 1.4, d);
          floorGeo.translate(0, -0.4, 0);
          g.add(slotRegistry.makeBlockMesh(floorGeo, mats.traversal));

          const wallH = 10.5;
          const backWall = new THREE.BoxGeometry(w, wallH, 1.6);
          backWall.translate(0, wallH * 0.5, -d * 0.5 + 0.8);
          g.add(slotRegistry.makeBlockMesh(backWall, mats.monument));

          const leftWall = new THREE.BoxGeometry(1.6, wallH, d);
          leftWall.translate(-w * 0.5 + 0.8, wallH * 0.5, 0);
          g.add(slotRegistry.makeBlockMesh(leftWall, mats.monument));

          const rightWall = new THREE.BoxGeometry(1.6, wallH, d);
          rightWall.translate(w * 0.5 - 0.8, wallH * 0.5, 0);
          g.add(slotRegistry.makeBlockMesh(rightWall, mats.monument));

          const doorGap = 10.0;
          const frontWingW = (w - doorGap) * 0.5;
          for (const side of [-1, 1]) {
            const fw = new THREE.BoxGeometry(frontWingW, wallH, 1.6);
            fw.translate(side * (w * 0.5 - frontWingW * 0.5), wallH * 0.5, d * 0.5 - 0.8);
            g.add(slotRegistry.makeBlockMesh(fw, mats.monument));
          }
          const lintel = new THREE.BoxGeometry(doorGap + 0.8, 2.6, 1.8);
          lintel.translate(0, wallH - 1.3, d * 0.5 - 0.8);
          g.add(slotRegistry.makeBlockMesh(lintel, mats.monument));

          const glowCoreGeo = new THREE.CylinderGeometry(w * 0.36, w * 0.38, wallH * 0.72, 24, 1, true);
          glowCoreGeo.translate(0, wallH * 0.4, 0);
          const glowMat = mats.warmEmissive.clone();
          glowMat.transparent = true;
          glowMat.opacity = 0.42;
          glowMat.side = THREE.DoubleSide;
          g.add(new THREE.Mesh(glowCoreGeo, glowMat));

          const domeR = Math.min(w, d) * 0.48;
          const domeGeo = new THREE.SphereGeometry(domeR, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
          const dome = new THREE.Mesh(domeGeo, mats.glassDome);
          dome.scale.set(w / (domeR * 2.02), (h - wallH) / domeR, d / (domeR * 2.02));
          dome.position.y = wallH;
          g.add(dome);

          const domeRibs = new THREE.LineSegments(new THREE.EdgesGeometry(domeGeo, 6), mats.wireSteel);
          domeRibs.scale.copy(dome.scale);
          domeRibs.position.y = wallH;
          g.add(domeRibs);

          const barGeo = new THREE.CylinderGeometry(8.5, 8.5, 1.3, 24, 1, true, 0, Math.PI);
          barGeo.translate(0, 0.65, -5.0);
          g.add(slotRegistry.makeBlockMesh(barGeo, mats.stone));

          const boilerGeo = new THREE.CylinderGeometry(2.2, 2.5, 5.6, 20);
          boilerGeo.translate(0, 2.8, -9.5);
          g.add(slotRegistry.makeBlockMesh(boilerGeo, mats.bronzeAccent));
        } else if (s.id === 'barometric-clocktower') {
          const baseH = 9.0;
          const baseGeo = new THREE.BoxGeometry(w, baseH, d);
          baseGeo.translate(0, baseH * 0.5, 0);
          g.add(slotRegistry.makeBlockMesh(baseGeo, mats.monument));

          const shaftH = h - baseH - 6.5;
          const towerGeo = new THREE.CylinderGeometry(w * 0.38, w * 0.46, shaftH, 8);
          towerGeo.translate(0, baseH + shaftH * 0.5, 0);
          g.add(slotRegistry.makeBlockMesh(towerGeo, mats.monument));

          const roofGeo = new THREE.ConeGeometry(w * 0.44, 6.8, 8);
          roofGeo.translate(0, h - 3.2, 0);
          g.add(slotRegistry.makeBlockMesh(roofGeo, mats.coldSteel, { wireframeMat: mats.wireSteel }));

          const dialGeo = new THREE.CylinderGeometry(2.4, 2.4, 0.4, 20);
          dialGeo.rotateX(Math.PI * 0.5);
          for (let a = 0; a < 4; a++) {
            const dial = new THREE.Mesh(dialGeo, mats.warmEmissive);
            dial.position.set(
              Math.sin(a * Math.PI * 0.5) * (w * 0.38),
              h - 10.5,
              Math.cos(a * Math.PI * 0.5) * (w * 0.38)
            );
            dial.rotation.y = a * Math.PI * 0.5;
            g.add(dial);
          }
        } else if (s.id === 'whitesteel-foundry') {
          const terraceGeo = new THREE.BoxGeometry(w + 16, 4.5, d + 26);
          terraceGeo.translate(0, -2.0, 9.0);
          g.add(slotRegistry.makeBlockMesh(terraceGeo, mats.traversal));

          for (const sideX of [-(w + 14) * 0.5, (w + 14) * 0.5]) {
            const parapetGeo = new THREE.BoxGeometry(2.4, 2.2, d + 24);
            parapetGeo.translate(sideX, 1.1, 9.0);
            g.add(slotRegistry.makeBlockMesh(parapetGeo, mats.stone));
          }

          for (let ix = -1; ix <= 1; ix += 2) {
            for (let iz = 0; iz < 4; iz++) {
              const px = -w * 0.42 + (iz / 3) * (w * 0.84);
              const pz = ix * (d * 0.38);
              const colGeo = new THREE.BoxGeometry(2.8, h - 3.6, 2.8);
              colGeo.translate(px, (h - 3.6) * 0.5, pz);
              g.add(slotRegistry.makeBlockMesh(colGeo, mats.monument));
            }
          }
          const roofSlab = new THREE.BoxGeometry(w, 3.6, d);
          roofSlab.translate(0, h - 1.8, 0);
          g.add(slotRegistry.makeBlockMesh(roofSlab, mats.monument));

          for (const cx of [-12, 0, 12]) {
            const chimGeo = new THREE.CylinderGeometry(1.5, 2.1, 10.5, 10);
            chimGeo.translate(cx, h + 5.0, -d * 0.25);
            g.add(slotRegistry.makeBlockMesh(chimGeo, mats.coldSteel, { wireframeMat: mats.wireSteel }));

            const fireGeo = new THREE.BoxGeometry(4.2, 3.4, 2.4);
            fireGeo.translate(cx, 2.2, -d * 0.22);
            g.add(new THREE.Mesh(fireGeo, mats.warmEmissive));
          }
        } else if (s.id === 'cloudmist-bathhouse') {
          const baseGeo = new THREE.CylinderGeometry(w * 0.48, w * 0.52, h * 0.54, 16);
          baseGeo.translate(0, h * 0.27, 0);
          g.add(slotRegistry.makeBlockMesh(baseGeo, mats.monument));

          const domeGeo = new THREE.SphereGeometry(w * 0.38, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
          domeGeo.translate(0, h * 0.54, 0);
          g.add(slotRegistry.makeBlockMesh(domeGeo, mats.coldSteel, { wireframeMat: mats.wireSteel }));

          // 浴場正南大門門廳
          const porchGeo = new THREE.BoxGeometry(7.2, 5.2, 4.2);
          porchGeo.translate(0, 2.6, d * 0.48);
          g.add(slotRegistry.makeBlockMesh(porchGeo, mats.coldSteel, { wireframeMat: mats.wireSteel }));
          const doorGlow = new THREE.BoxGeometry(3.8, 3.4, 0.6);
          doorGlow.translate(0, 1.7, d * 0.48 + 2.0);
          g.add(new THREE.Mesh(doorGlow, mats.warmEmissive));
        } else if (s.id === 'north-apothecary-gate') {
          const gap = 10.5;
          const wingW = (w - gap) * 0.5;
          for (const side of [-1, 1]) {
            const tw = new THREE.BoxGeometry(wingW, h, d);
            tw.translate(side * (w * 0.5 - wingW * 0.5), h * 0.5, 0);
            g.add(slotRegistry.makeBlockMesh(tw, mats.monument));
          }
          const topBridge = new THREE.BoxGeometry(gap + 1.2, 5.2, d);
          topBridge.translate(0, h - 2.6, 0);
          g.add(slotRegistry.makeBlockMesh(topBridge, mats.monument));
        } else {
          const bodyH = h * 0.66;
          const bodyGeo = new THREE.BoxGeometry(w, bodyH, d);
          bodyGeo.translate(0, bodyH * 0.5, 0);
          g.add(
            slotRegistry.makeBlockMesh(
              bodyGeo,
              s.category === 'landmark_glass' ? mats.glassDome : mats.monument
            )
          );

          const gable = new THREE.Shape();
          gable.moveTo(-w * 0.53, 0);
          gable.lineTo(w * 0.53, 0);
          gable.lineTo(0, h - bodyH);
          gable.closePath();
          const roofGeo = new THREE.ExtrudeGeometry(gable, { depth: d * 1.05, bevelEnabled: false });
          roofGeo.translate(0, bodyH, -d * 0.525);
          g.add(slotRegistry.makeBlockMesh(roofGeo, mats.traversal));

          // 二樓窗帶
          const winBand = new THREE.BoxGeometry(w * 0.62, 1.8, d * 1.02);
          winBand.translate(0, bodyH * 0.64, 0);
          g.add(new THREE.Mesh(winBand, mats.warmEmissive));

          // 一樓正門立體門廊與暖光大門
          const portalFrame = new THREE.BoxGeometry(5.6, 4.4, 1.6);
          portalFrame.translate(0, 2.2, d * 0.5 + 0.5);
          g.add(slotRegistry.makeBlockMesh(portalFrame, mats.coldSteel, { wireframeMat: mats.wireSteel }));

          const portalDoor = new THREE.BoxGeometry(3.4, 3.4, 0.5);
          portalDoor.translate(0, 1.7, d * 0.5 + 1.2);
          g.add(new THREE.Mesh(portalDoor, mats.warmEmissive));
        }
      },
      {
        showBounds: slot.id !== 'keepers-vestibule' && slot.id !== 'lantern-rim-overlook',
        showLabel: true
      }
    );
  }

  // 為主要英雄地標正門自動繪製寬 3.8m 門前入館引道連接至最近道路
  function findNearestRoadPoint(px, pz) {
    let bestD = 1e9;
    let bestX = px;
    let bestZ = pz;
    for (const seg of roadSegments) {
      if (!seg.allowDoorHook) continue;
      const res = distToSegment(px, pz, seg.ax, seg.az, seg.bx, seg.bz);
      if (res.dist < bestD) {
        bestD = res.dist;
        bestX = res.cx;
        bestZ = res.cz;
      }
    }
    return { dist: bestD, cx: bestX, cz: bestZ };
  }

  for (const slot of HERO_LANDMARK_SLOTS) {
    if (
      slot.id === 'keepers-vestibule' ||
      slot.id === 'lantern-rim-overlook' ||
      slot.id === 'north-apothecary-gate' ||
      slot.id === 'barometric-clocktower' ||
      slot.id === 'whitesteel-foundry'
    ) {
      continue;
    }
    const wx = slot.mapPos.x;
    const wz = -slot.mapPos.y;
    const rot = slot.rotY || 0;
    const halfD = slot.size[2] * 0.5 + 1.0;
    const doorX = wx + Math.sin(rot) * halfD;
    const doorZ = wz + Math.cos(rot) * halfD;
    const near = findNearestRoadPoint(doorX, doorZ);
    if (near.dist < 42.0) {
      roadPaintData.push({ type: 'doorpad', x: doorX, z: doorZ, r: 2.8 });
      roadPaintData.push({
        type: 'path',
        tier: 'alley',
        width: 3.6,
        points: [[doorX, doorZ], [near.cx, near.cz]]
      });
    }
  }

  // =========================================================================
  // 4. 僅保留中央南北主街低谷上方 4 座真正平接左右高台走廊的「跨谷圓拱天橋」（砍除所有平地多餘爬梯天橋！）
  // =========================================================================
  const skybridges = [
    { ax: -19, az: 604, bx: 19, bz: 604, deckOffsetY: 5.2 },
    { ax: -34, az: 572, bx: 32, bz: 572, deckOffsetY: 10.4 },
    { ax: -19, az: 498, bx: 19, bz: 498, deckOffsetY: 5.2 },
    { ax: -34, az: 472, bx: 34, bz: 472, deckOffsetY: 10.4 }
  ];

  const plazaExclusions = TOWN_PLAZAS.map((p) => ({ x: p.mapX, z: -p.mapY, r: p.radiusM + 3.5 }));

  function isBridgeCorridorBlocked(px, pz, radius = 4.5) {
    for (const br of skybridges) {
      const { dist } = distToSegment(px, pz, br.ax, br.az, br.bx, br.bz);
      if (dist < 4.2 + radius) return true;
      if (Math.hypot(px - br.ax, pz - br.az) < 6.8 + radius) return true;
      if (Math.hypot(px - br.bx, pz - br.bz) < 6.8 + radius) return true;
    }
    return false;
  }

  function isInsideTownSafeEnvelope(px, pz) {
    if (getGorgeFactor(px, pz) > 0.01) return false;
    if (getGorgeFactor(px + 14, pz) > 0.02 || getGorgeFactor(px, pz + 14) > 0.02) return false;
    if (pz < 318 || pz > 740) return false;
    if (px > 176 || px < -224) return false;
    // 西門運補引橋走廊禁建保護
    if (px < -188 && pz > 555 && pz < 595) return false;
    const ellipR = Math.hypot((px + 16) / 208, (pz - 532) / 216);
    if (ellipR > 0.96) return false;
    if (Math.hypot(px, pz) > 742) return false;
    return true;
  }

  function isOverlappingAnyRoadOrPlaza(px, pz, houseRadius) {
    if (isBridgeCorridorBlocked(px, pz, houseRadius * 0.7)) return true;
    for (const pl of plazaExclusions) {
      if (Math.hypot(px - pl.x, pz - pl.z) < pl.r + houseRadius * 0.85) return true;
    }
    for (const obs of buildingObstacles) {
      if (Math.hypot(px - obs.x, pz - obs.z) < obs.r + houseRadius * 0.88) return true;
    }
    for (const seg of roadSegments) {
      const { dist } = distToSegment(px, pz, seg.ax, seg.az, seg.bx, seg.bz);
      if (dist < seg.halfW + houseRadius + 1.0) return true;
    }
    return false;
  }

  // =========================================================================
  // 5. 中央南北主街兩側 8D 雙層梯田高台（每棟門口開向高台公共走廊，走廊兩端石階接上地面主街與支巷！）
  // =========================================================================
  const terracePromenades = [
    { x0: -25, z0: 622, x1: -25, z1: 482, raiseY: 5.2, houseDepth: 11.2, walkW: 4.6, fnX: 1, fnZ: 0 },
    { x0: -43, z0: 614, x1: -43, z1: 468, raiseY: 10.4, houseDepth: 11.6, walkW: 4.6, fnX: 1, fnZ: 0 },
    { x0: 25, z0: 620, x1: 25, z1: 586, raiseY: 5.2, houseDepth: 11.2, walkW: 4.6, fnX: -1, fnZ: 0 },
    { x0: 25, z0: 514, x1: 25, z1: 468, raiseY: 5.2, houseDepth: 11.2, walkW: 4.6, fnX: -1, fnZ: 0 },
    { x0: 43, z0: 510, x1: 43, z1: 468, raiseY: 10.4, houseDepth: 11.6, walkW: 4.6, fnX: -1, fnZ: 0 }
  ];

  const plinthMats = [];
  const walkDeckMats = [];
  const parapetMats = [];
  const stepMats = [];
  const houseEntries = [];
  const pDummy = new THREE.Object3D();

  let hSeed = 90924;
  const hRand = () => {
    hSeed = (hSeed * 1664525 + 1013904223) >>> 0;
    return hSeed / 4294967296;
  };

  function addStoneStaircase(sx, topY, sz, dx, dz, width = 4.0) {
    const dLen = Math.hypot(dx, dz) || 1;
    const ux = dx / dLen;
    const uz = dz / dLen;
    const runLen = Math.max(8.0, Math.min(15.0, (topY - getTerrainHeight(sx + ux * 10, sz + uz * 10)) * 1.4));
    const endX = sx + ux * runLen;
    const endZ = sz + uz * runLen;
    const endGroundY = getTerrainHeight(endX, endZ);
    const dropH = Math.max(2.0, topY - endGroundY);
    const steps = Math.max(8, Math.ceil(dropH / 0.34));
    const yaw = Math.atan2(ux, uz);

    for (let i = 0; i < steps; i++) {
      const f = (i + 0.5) / steps;
      const px = sx + ux * runLen * f;
      const pz = sz + uz * runLen * f;
      const stepTopY = topY - dropH * (i / steps);
      const localGround = Math.min(endGroundY, getTerrainHeight(px, pz)) - 0.8;
      const stepColH = Math.max(0.6, stepTopY - localGround);

      pDummy.position.set(px, localGround, pz);
      pDummy.rotation.set(0, yaw, 0);
      pDummy.scale.set(width, stepColH, (runLen / steps) * 1.18);
      pDummy.updateMatrix();
      stepMats.push(pDummy.matrix.clone());
    }

    // 樓梯落地處自動在地形上畫一條短石板引道連入最近主街／小路！
    const near = findNearestRoadPoint(endX, endZ);
    if (near.dist < 28.0) {
      roadPaintData.push({
        type: 'path',
        tier: 'alley',
        width: 3.4,
        points: [[endX, endZ], [near.cx, near.cz]]
      });
    }
  }

  for (const band of terracePromenades) {
    const segLen = Math.hypot(band.x1 - band.x0, band.z1 - band.z0);
    const dirX = (band.x1 - band.x0) / (segLen || 1);
    const dirZ = (band.z1 - band.z0) / (segLen || 1);
    const bandYaw = Math.atan2(dirX, dirZ);

    const subSteps = Math.max(2, Math.ceil(segLen / 10.0));
    const totalDepth = band.houseDepth + band.walkW;
    const walkOffset = band.houseDepth * 0.5 + band.walkW * 0.5;
    const baseCenterOffset = band.walkW * 0.5;

    // 將整塊高台包圍區註冊進障礙清單，避免平地房屋或平地小路穿入高台牆腳！
    for (let s = 0; s < subSteps; s++) {
      const tMid = (s + 0.5) / subSteps;
      const cx = band.x0 + dirX * segLen * tMid;
      const cz = band.z0 + dirZ * segLen * tMid;
      buildingObstacles.push({
        x: cx + band.fnX * baseCenterOffset,
        z: cz + band.fnZ * baseCenterOffset,
        r: totalDepth * 0.54
      });

      const subLen = segLen / subSteps + 0.4;
      const gY = getTerrainHeight(cx, cz);
      const topY = gY + band.raiseY;
      const plinthH = band.raiseY + 3.2;

      pDummy.position.set(cx + band.fnX * baseCenterOffset, topY - plinthH, cz + band.fnZ * baseCenterOffset);
      pDummy.rotation.set(0, bandYaw, 0);
      pDummy.scale.set(totalDepth + 1.2, plinthH, subLen);
      pDummy.updateMatrix();
      plinthMats.push(pDummy.matrix.clone());

      const wx = cx + band.fnX * walkOffset;
      const wz = cz + band.fnZ * walkOffset;
      pDummy.position.set(wx, topY - 0.15, wz);
      pDummy.rotation.set(0, bandYaw, 0);
      pDummy.scale.set(band.walkW, 0.42, subLen + 0.2);
      pDummy.updateMatrix();
      walkDeckMats.push(pDummy.matrix.clone());

      const railX = cx + band.fnX * (walkOffset + band.walkW * 0.44);
      const railZ = cz + band.fnZ * (walkOffset + band.walkW * 0.44);
      if (!isBridgeCorridorBlocked(railX, railZ, 1.5) && s > 0 && s < subSteps - 1) {
        pDummy.position.set(railX, topY + 0.2, railZ);
        pDummy.rotation.set(0, bandYaw, 0);
        pDummy.scale.set(0.55, 0.95, subLen * 0.86);
        pDummy.updateMatrix();
        parapetMats.push(pDummy.matrix.clone());
      }
    }

    const startWalkX = band.x0 + band.fnX * walkOffset;
    const startWalkZ = band.z0 + band.fnZ * walkOffset;
    const startTopY = getTerrainHeight(band.x0, band.z0) + band.raiseY + 0.22;
    addStoneStaircase(startWalkX, startTopY, startWalkZ, -dirX * 0.85 + band.fnX * 0.52, -dirZ * 0.85 + band.fnZ * 0.52, 4.0);

    const endWalkX = band.x1 + band.fnX * walkOffset;
    const endWalkZ = band.z1 + band.fnZ * walkOffset;
    const endTopY = getTerrainHeight(band.x1, band.z1) + band.raiseY + 0.22;
    addStoneStaircase(endWalkX, endTopY, endWalkZ, dirX * 0.85 + band.fnX * 0.52, dirZ * 0.85 + band.fnZ * 0.52, 4.0);

    if (segLen > 95) {
      const midX = (startWalkX + endWalkX) * 0.5;
      const midZ = (startWalkZ + endWalkZ) * 0.5;
      if (!isBridgeCorridorBlocked(midX, midZ, 5.0)) {
        const midTopY = getTerrainHeight((band.x0 + band.x1) * 0.5, (band.z0 + band.z1) * 0.5) + band.raiseY + 0.22;
        addStoneStaircase(midX, midTopY, midZ, band.fnX, band.fnZ, 3.8);
      }
    }

    let cursor = 4.0;
    while (cursor < segLen - 6.0) {
      const hw = 9.4 + hRand() * 4.2;
      const hd = band.houseDepth * (0.86 + hRand() * 0.12);
      const hh = 9.0 + hRand() * 4.8;
      const px = band.x0 + dirX * (cursor + hw * 0.5);
      const pz = band.z0 + dirZ * (cursor + hw * 0.5);
      cursor += hw + 0.6 + hRand() * 0.8;

      if (!isInsideTownSafeEnvelope(px, pz)) continue;
      if (isBridgeCorridorBlocked(px, pz, 2.8)) continue;

      const terraceTopY = getTerrainHeight(px, pz) + band.raiseY;
      // 局部 +Z 正門統一面向高台門前公共石板走廊！
      const faceYaw = Math.atan2(band.fnX, band.fnZ);
      houseEntries.push({
        x: px,
        y: terraceTopY - 0.15,
        doorY: terraceTopY + 0.22,
        z: pz,
        w: hw,
        h: hh,
        d: hd,
        r: Math.hypot(hw, hd) * 0.48,
        rotY: faceYaw
      });
    }
  }

  // =========================================================================
  // 6. 平面與坡地民居佈局：「每戶有正門 → 門前小路避障連入最近小路/主幹道 → 小路連小路！」
  // =========================================================================
  function isSegmentClearOfBuildings(ax, az, bx, bz, ignoreIdx = -1) {
    for (let i = 0; i < buildingObstacles.length; i++) {
      if (i === ignoreIdx) continue;
      const obs = buildingObstacles[i];
      if (segmentDistToPoint(ax, az, bx, bz, obs.x, obs.z) < obs.r + 0.6) {
        return false;
      }
    }
    return true;
  }

  let fillAttempts = 0;
  while (houseEntries.length < 198 && fillAttempts < 11000) {
    fillAttempts++;
    const hx = -216 + hRand() * 388;
    const hz = 324 + hRand() * 408;
    if (!isInsideTownSafeEnvelope(hx, hz)) continue;

    const hw = 9.0 + hRand() * 4.6;
    const hd = 8.4 + hRand() * 3.8;
    const hh = 8.4 + hRand() * 4.4;
    const hr = Math.hypot(hw, hd) * 0.48;

    // 1) 嚴格確保此房屋不壓在任何主幹道、街區小路、已生成的入戶小路、廣場或鄰居建築上！
    if (isOverlappingAnyRoadOrPlaza(hx, hz, hr)) continue;

    // 2) 尋找最近的可接駁道路（包含主幹道、街區小路，以及先前鄰居已鋪好的門前小路 -> 自然形成「小路連小路」！）
    const nearRoad = findNearestRoadPoint(hx, hz);
    if (nearRoad.dist < hr + 2.2 || nearRoad.dist > 26.0) continue;

    // 3) 讓這棟房子的正門（局部 +Z）精確朝向該接駁道路（微帶 ±7° 自然聚落錯落感）
    const faceYaw = Math.atan2(nearRoad.cx - hx, nearRoad.cz - hz) + (hRand() - 0.5) * 0.22;
    const sinY = Math.sin(faceYaw);
    const cosY = Math.cos(faceYaw);

    // 算出正門口座標 (doorX, doorZ) 與門前 2.4m 踏步點 (porchX, porchZ)
    const doorX = hx + sinY * (hd * 0.5 + 0.15);
    const doorZ = hz + cosY * (hd * 0.5 + 0.15);
    const porchX = hx + sinY * (hd * 0.5 + 2.4);
    const porchZ = hz + cosY * (hd * 0.5 + 2.4);

    if (!isInsideTownSafeEnvelope(porchX, porchZ)) continue;

    // 4) 從門前踏步點重新求取最近道路接點，驗證「門前小路」不會穿過任何既有建築！
    const hook = findNearestRoadPoint(porchX, porchZ);
    if (hook.dist > 24.0) continue;

    let pathPoints = null;
    if (isSegmentClearOfBuildings(porchX, porchZ, hook.cx, hook.cz)) {
      pathPoints = [[doorX, doorZ], [porchX, porchZ], [hook.cx, hook.cz]];
    } else {
      // 嘗試以側向 L 型折線小路繞開鄰居房屋角落
      for (const side of [-1, 1]) {
        const elbowX = porchX + cosY * side * 5.2 + sinY * 2.0;
        const elbowZ = porchZ - sinY * side * 5.2 + cosY * 2.0;
        const altHook = findNearestRoadPoint(elbowX, elbowZ);
        if (
          altHook.dist < 22.0 &&
          isSegmentClearOfBuildings(porchX, porchZ, elbowX, elbowZ) &&
          isSegmentClearOfBuildings(elbowX, elbowZ, altHook.cx, altHook.cz)
        ) {
          pathPoints = [[doorX, doorZ], [porchX, porchZ], [elbowX, elbowZ], [altHook.cx, altHook.cz]];
          break;
        }
      }
    }

    // 若無法鋪出乾淨無穿模的門前小路，絕不放置該棟孤島屋！
    if (!pathPoints) continue;

    const hy = getTerrainHeight(hx, hz) - 0.9;
    houseEntries.push({
      x: hx,
      y: hy,
      doorY: getTerrainHeight(doorX, doorZ) - 0.04,
      z: hz,
      w: hw,
      h: hh,
      d: hd,
      r: hr,
      rotY: faceYaw
    });

    // 註冊此房屋為障礙物，並將其門前小路正式寫入地形顏色標記清單與可接駁路網（供下一戶「小路連小路」！）
    buildingObstacles.push({ x: hx, z: hz, r: hr + 0.8 });
    roadPaintData.push({ type: 'doorpad', x: doorX, z: doorZ, r: 1.55 });
    roadPaintData.push({ type: 'path', tier: 'doorstep', width: 2.1, points: pathPoints });
    registerPathSegments(pathPoints, 1.35, true);
  }

  function addInstancedBatch(matrices, material, castShadow = true) {
    if (matrices.length === 0) return null;
    const inst = new THREE.InstancedMesh(unitBoxGeo, material, matrices.length);
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    matrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    root.add(inst);
    slotRegistry.registerCollider(inst);
    return inst;
  }

  addInstancedBatch(plinthMats, mats.stone, true);
  addInstancedBatch(walkDeckMats, mats.traversal, false);
  addInstancedBatch(parapetMats, mats.monument, false);

  // =========================================================================
  // 7. 中央主街低谷上方 4 座真圓拱天橋（零平地多餘天橋！）
  // =========================================================================
  const lampSphereGeo = new THREE.SphereGeometry(0.38, 8, 8);
  for (const br of skybridges) {
    const { ax, az, bx, bz, deckOffsetY } = br;
    const mx = (ax + bx) * 0.5;
    const mz = (az + bz) * 0.5;
    const span = Math.hypot(bx - ax, bz - az);
    const groundA = getTerrainHeight(ax, az);
    const groundB = getTerrainHeight(bx, bz);
    const targetTopY = Math.max(groundA, groundB) + deckOffsetY + 0.25;
    const archSpringY = targetTopY - Math.min(4.8, deckOffsetY * 0.55);
    const deckH = targetTopY - archSpringY;
    const yaw = -Math.atan2(bz - az, bx - ax);

    const bGroup = new THREE.Group();
    bGroup.position.set(mx, archSpringY, mz);
    bGroup.rotation.y = yaw;

    const archGeo = createArchedBridgeGeometry(span, deckH, Math.min(span * 0.34, deckH * 0.85), 3.6);
    bGroup.add(slotRegistry.makeBlockMesh(archGeo, mats.stone));

    const walkStripGeo = new THREE.BoxGeometry(span + 1.2, 0.28, 3.4);
    walkStripGeo.translate(0, deckH + 0.05, 0);
    bGroup.add(slotRegistry.makeBlockMesh(walkStripGeo, mats.traversal));

    for (const side of [-1, 1]) {
      const endX = side * (span * 0.46);
      const endGround = side < 0 ? groundA : groundB;
      const pierH = Math.max(2.0, archSpringY - endGround + 1.5);
      const pierGeo = new THREE.BoxGeometry(3.8, pierH, 4.0);
      pierGeo.translate(endX, -pierH * 0.5 + 0.2, 0);
      bGroup.add(slotRegistry.makeBlockMesh(pierGeo, mats.stone));
    }

    for (let li = -2; li <= 2; li++) {
      const lamp = new THREE.Mesh(lampSphereGeo, mats.warmEmissive);
      lamp.position.set(li * (span * 0.18), deckH + 0.55, 0);
      bGroup.add(lamp);
    }
    root.add(bGroup);
  }

  addInstancedBatch(stepMats, mats.traversal, false);

  // =========================================================================
  // 8. 實例化全城白石屋群 + 每棟正面一樓「立體出入門口（門框挑簷＋暖光大門）」與二樓亮燈窗
  // =========================================================================
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-0.55, 0);
  gableShape.lineTo(0.55, 0);
  gableShape.lineTo(0, 0.56);
  gableShape.closePath();
  const roofUnitGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 1.08, bevelEnabled: false });
  roofUnitGeo.translate(0, 0, -0.54);

  // 二樓窗戶（移至局部 y=0.66，把一樓正中央留給出入門口！）
  const winUnitGeo = new THREE.BoxGeometry(0.46, 0.18, 1.03);
  winUnitGeo.translate(0, 0.68, 0);

  // 一樓正面（局部 +Z = +0.5）立體深色門框挑簷與門內暖光門扉
  const doorFrameGeo = new THREE.BoxGeometry(2.1, 2.85, 0.46);
  doorFrameGeo.translate(0, 1.42, 0.18);
  const doorGlowGeo = new THREE.BoxGeometry(1.35, 2.35, 0.24);
  doorGlowGeo.translate(0, 1.18, 0.34);

  const hCount = houseEntries.length;
  const houseBodyInst = new THREE.InstancedMesh(unitBoxGeo, mats.stone, hCount);
  const houseRoofInst = new THREE.InstancedMesh(roofUnitGeo, mats.traversal, hCount);
  const houseWinInst = new THREE.InstancedMesh(winUnitGeo, mats.warmEmissive, hCount);
  const houseDoorFrameInst = new THREE.InstancedMesh(doorFrameGeo, mats.coldSteel, hCount);
  const houseDoorGlowInst = new THREE.InstancedMesh(doorGlowGeo, mats.warmEmissive, hCount);
  houseBodyInst.castShadow = true;
  houseBodyInst.receiveShadow = true;
  houseRoofInst.castShadow = true;
  houseRoofInst.receiveShadow = true;
  houseDoorFrameInst.castShadow = true;

  for (let i = 0; i < hCount; i++) {
    const h = houseEntries[i];
    const bodyH = h.h * 0.62;
    const roofH = h.h - bodyH;

    pDummy.position.set(h.x, h.y, h.z);
    pDummy.rotation.set(0, h.rotY, 0);
    pDummy.scale.set(h.w, bodyH, h.d);
    pDummy.updateMatrix();
    houseBodyInst.setMatrixAt(i, pDummy.matrix);
    houseWinInst.setMatrixAt(i, pDummy.matrix);

    pDummy.position.set(h.x, h.y + bodyH, h.z);
    pDummy.scale.set(h.w, roofH / 0.56, h.d);
    pDummy.updateMatrix();
    houseRoofInst.setMatrixAt(i, pDummy.matrix);

    // 出入門口精準釘在房屋一樓正面（局部 +Z 外壁）門檻高度！
    const doorWorldX = h.x + Math.sin(h.rotY) * (h.d * 0.5);
    const doorWorldZ = h.z + Math.cos(h.rotY) * (h.d * 0.5);
    pDummy.position.set(doorWorldX, h.doorY, doorWorldZ);
    pDummy.rotation.set(0, h.rotY, 0);
    pDummy.scale.set(1, 1, 1);
    pDummy.updateMatrix();
    houseDoorFrameInst.setMatrixAt(i, pDummy.matrix);
    houseDoorGlowInst.setMatrixAt(i, pDummy.matrix);
  }

  for (const inst of [houseBodyInst, houseRoofInst, houseWinInst, houseDoorFrameInst, houseDoorGlowInst]) {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    root.add(inst);
  }
  slotRegistry.registerCollider(houseBodyInst);

  // 6 處街角青銅暖火盆錨點
  const brazierCoords = [
    [16, 672], [-14, 622], [56, 632], [-172, 582], [148, 542], [18, 368]
  ];
  for (const [bx, bz] of brazierCoords) {
    const by = getTerrainHeight(bx, bz);
    const bowlGeo = new THREE.CylinderGeometry(1.25, 0.75, 1.25, 12);
    bowlGeo.translate(0, 0.62, 0);
    const bowl = slotRegistry.makeBlockMesh(bowlGeo, mats.coldSteel, { wireframeMat: mats.wireSteel });
    bowl.position.set(bx, by, bz);

    const flameGeo = new THREE.ConeGeometry(0.78, 1.25, 8);
    flameGeo.translate(0, 1.55, 0);
    bowl.add(new THREE.Mesh(flameGeo, mats.warmEmissive));
    root.add(bowl);
  }

  return { root, houseCount: hCount, roadPaintData };
}
