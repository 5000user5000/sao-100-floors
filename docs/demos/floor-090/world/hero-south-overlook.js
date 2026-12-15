/**
 * 第 90 層《蒼穹迴廊》— Milestone 1 英雄地標精雕模組：
 * 正南外懸 45m《白大理石燈火觀景長廊》＆ 貼崖連續圓拱《守燈人託付迴廊》
 *
 * 100% 逐項對照定稿概念圖 floors/floor-090/assets/views/01.jpg 精雕打造：
 * 1. 半圓外懸 45m《白大理石燈火觀景長廊》：
 *    - 霜白大理石弧形拼花地面 + 雙層古典線腳壓頂路緣石 + 下方重型石雕牛腿與暗鍛鐵鉚釘懸挑拱肋；
 *    - 8 座分段式托斯卡納／多立克古典霜白大理石圓柱（方形柱座 + 雙環線腳柱礎 + 三節微收分石柱身 + 方圓柱頭 + 頂部鍛鐵防風暖燈）；
 *    - 結霜暗黑鍛鐵雙橫樑欄杆（嵌整排鍛鐵小圓環裝飾）+ 260 枚隨高空平流層微風輕輕搖曳的「出征立約青銅名牌陣列」（InstancedMesh 動態微擺）；
 *    - 最南端《TOMMYKM 蒼穹守燈人開拓層主青銅銘牌石碑座》(刻 T·KM 印記)、前景大理石地面四角黑鐵玻璃提手孤燈（附真實柔和暖琥珀 PointLight 照亮石磚與青銅牌），以及兩翼 12 組古青銅導光稜鏡架。
 * 2. 貼崖弧形《守燈人託付迴廊》：
 *    - 升級為連續羅馬式半圓石拱券雙排柱廊（Extruded Vaulted Stone Arches）、覆雪深青灰石板瓦雙坡弧形長屋頂、
 *      內壁成排深胡桃橡木「出征家書木格託付櫃 & 微光封蠟壁龕」，以及中央高 15.2m 雙層三角山花凱旋主石拱門。
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HERO_LANDMARK_SLOTS } from '../config/world-data.js';
import { spawnGlbClones } from '../engine/glb-batch-spawner.js';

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

let _cachedColumnGeos = null;

/** 建立古典分段式白大理石圓柱（合併同材質幾何大幅降低 Draw Calls，保留方形底座、雙圓環柱礎、三段石縫收分柱身與柱頭） */
function buildClassicalMarbleColumn(mats, totalHeight = 8.4, radius = 0.88) {
  if (!_cachedColumnGeos) {
    const marbleParts = [];
    const steelParts = [];

    const plinthW = radius * 2.65;
    const plinthGeo = new THREE.BoxGeometry(plinthW, 0.95, plinthW);
    plinthGeo.translate(0, 0.475, 0);
    marbleParts.push(plinthGeo);

    const subPlinthGeo = new THREE.BoxGeometry(plinthW * 0.86, 0.36, plinthW * 0.86);
    subPlinthGeo.translate(0, 1.12, 0);
    marbleParts.push(subPlinthGeo);

    const torus1 = new THREE.TorusGeometry(radius * 1.12, 0.14, 10, 24);
    torus1.rotateX(Math.PI * 0.5);
    torus1.translate(0, 1.38, 0);
    marbleParts.push(torus1);

    const torus2 = new THREE.TorusGeometry(radius * 1.02, 0.10, 10, 24);
    torus2.rotateX(Math.PI * 0.5);
    torus2.translate(0, 1.58, 0);
    marbleParts.push(torus2);

    const shaftBottomY = 1.65;
    const shaftH = totalHeight - 2.65;
    const drums = 3;
    const drumH = shaftH / drums;
    for (let d = 0; d < drums; d++) {
      const r0 = radius * (1.0 - (d / drums) * 0.12);
      const r1 = radius * (1.0 - ((d + 1) / drums) * 0.12);
      const drumGeo = new THREE.CylinderGeometry(r1, r0, drumH - 0.055, 20);
      drumGeo.translate(0, shaftBottomY + d * drumH + drumH * 0.5, 0);
      marbleParts.push(drumGeo);

      if (d < drums - 1) {
        const seamGeo = new THREE.CylinderGeometry(r1 * 0.94, r1 * 0.94, 0.06, 18);
        seamGeo.translate(0, shaftBottomY + (d + 1) * drumH, 0);
        steelParts.push(seamGeo);
      }
    }

    const capY = shaftBottomY + shaftH;
    const neckRing = new THREE.TorusGeometry(radius * 0.90, 0.07, 8, 22);
    neckRing.rotateX(Math.PI * 0.5);
    neckRing.translate(0, capY + 0.05, 0);
    marbleParts.push(neckRing);

    const echinus = new THREE.CylinderGeometry(radius * 1.24, radius * 0.88, 0.42, 20);
    echinus.translate(0, capY + 0.28, 0);
    marbleParts.push(echinus);

    const abacus = new THREE.BoxGeometry(plinthW * 0.92, 0.38, plinthW * 0.92);
    abacus.translate(0, capY + 0.66, 0);
    marbleParts.push(abacus);

    const lampBase = new THREE.CylinderGeometry(0.24, 0.42, 0.45, 8);
    lampBase.translate(0, capY + 1.05, 0);
    steelParts.push(lampBase);

    const lampCap = new THREE.ConeGeometry(0.52, 0.42, 8);
    lampCap.translate(0, capY + 2.16, 0);
    steelParts.push(lampCap);

    const lampCore = new THREE.CylinderGeometry(0.32, 0.24, 0.72, 8);
    lampCore.translate(0, capY + 1.62, 0);

    _cachedColumnGeos = {
      marble: mergeStaticGeos(marbleParts),
      steel: mergeStaticGeos(steelParts),
      lamp: lampCore
    };
  }

  const col = new THREE.Group();
  const mMesh = new THREE.Mesh(_cachedColumnGeos.marble, mats.monument);
  mMesh.castShadow = true;
  mMesh.receiveShadow = true;
  col.add(mMesh);
  col.add(new THREE.Mesh(_cachedColumnGeos.steel, mats.coldSteel));
  col.add(new THREE.Mesh(_cachedColumnGeos.lamp, mats.warmEmissive));
  return col;
}

/** 建立 views/01.jpg 前景標誌性的「四角黑鐵提手玻璃守燈人孤燈（Ground Hurricane Lantern）」 */
function buildGroundHurricaneLantern(mats, withPointLight = false) {
  const lantern = new THREE.Group();
  const steelParts = [];

  const baseGeo = new THREE.BoxGeometry(0.46, 0.08, 0.46);
  baseGeo.translate(0, 0.04, 0);
  steelParts.push(baseGeo);

  for (const sx of [-0.18, 0.18]) {
    for (const sz of [-0.18, 0.18]) {
      const post = new THREE.BoxGeometry(0.038, 0.56, 0.038);
      post.translate(sx, 0.36, sz);
      steelParts.push(post);
    }
  }

  const hoodGeo = new THREE.ConeGeometry(0.35, 0.26, 4);
  hoodGeo.rotateY(Math.PI * 0.25);
  hoodGeo.translate(0, 0.75, 0);
  steelParts.push(hoodGeo);

  const handleRing = new THREE.TorusGeometry(0.12, 0.02, 6, 16);
  handleRing.translate(0, 0.96, 0);
  steelParts.push(handleRing);

  const frameMesh = new THREE.Mesh(mergeStaticGeos(steelParts), mats.coldSteel);
  frameMesh.castShadow = true;
  lantern.add(frameMesh);

  const glassBox = new THREE.BoxGeometry(0.34, 0.50, 0.34);
  glassBox.translate(0, 0.36, 0);
  lantern.add(new THREE.Mesh(glassBox, mats.glassDome));

  const flameCore = new THREE.ConeGeometry(0.11, 0.30, 8);
  flameCore.translate(0, 0.30, 0);
  lantern.add(new THREE.Mesh(flameCore, mats.warmEmissive));

  if (withPointLight) {
    const warmLight = new THREE.PointLight(0xff9d3b, 9.2, 16.5, 1.45);
    warmLight.position.set(0, 0.46, 0);
    lantern.add(warmLight);
  }

  return lantern;
}

/** 建立半圓石拱券門洞立面幾何（供託付迴廊連續拱廊使用） */
function createRomanesqueArchBayGeometry(bayWidth, totalHeight, archRadius, depth) {
  const hw = bayWidth * 0.5;
  const r = Math.min(archRadius, hw - 0.55);
  const springY = totalHeight - r - 1.15;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-r, 0);
  shape.lineTo(-r, springY);
  shape.absarc(0, springY, r, Math.PI, 0, true);
  shape.lineTo(r, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, totalHeight);
  shape.lineTo(-hw, totalHeight);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 18
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

export function buildHeroSouthOverlook(scene, slotRegistry) {
  const mats = slotRegistry.materials;
  const root = new THREE.Group();
  root.name = 'f090_hero_south_overlook_and_vestibule_m1';
  scene.add(root);

  const vestibuleSlot = HERO_LANDMARK_SLOTS.find((s) => s.id === 'keepers-vestibule');
  const overlookSlot = HERO_LANDMARK_SLOTS.find((s) => s.id === 'lantern-rim-overlook');

  const nameplateEntries = [];
  let nameplateInst = null;
  const npDummy = new THREE.Object3D();

  // =========================================================================
  // 1. 精雕版貼崖弧形《守燈人託付迴廊》（連續羅馬半圓石拱券柱廊 + 覆雪石板瓦雙坡屋頂 + 家書木格託付櫃）
  // =========================================================================
  if (vestibuleSlot) {
    slotRegistry.mountSlot(
      root,
      vestibuleSlot,
      2.2,
      (g, s) => {
        const [, h] = s.size;
        const centerLocalZ = -764.0;
        const rInner = 751.8;
        const rOuter = 773.8;
        const rMid = (rInner + rOuter) * 0.5;
        const halfAng = 0.145; // X: -112m .. +112m
        const aStart = Math.PI * 0.5 - halfAng;
        const aEnd = Math.PI * 0.5 + halfAng;

        // (A) 深植南懸崖岩壁的厚實青石板台基 + 頂層線腳石階緣
        const arcShape = new THREE.Shape();
        arcShape.absarc(0, centerLocalZ, rOuter, aStart, aEnd, false);
        arcShape.absarc(0, centerLocalZ, rInner, aEnd, aStart, true);
        arcShape.closePath();

        const baseGeo = new THREE.ExtrudeGeometry(arcShape, { depth: 5.8, bevelEnabled: false, curveSegments: 48 });
        baseGeo.rotateX(Math.PI * 0.5);
        baseGeo.translate(0, 0.25, 0);
        g.add(slotRegistry.makeBlockMesh(baseGeo, mats.stone));

        const pavingShape = new THREE.Shape();
        pavingShape.absarc(0, centerLocalZ, rOuter - 0.4, aStart, aEnd, false);
        pavingShape.absarc(0, centerLocalZ, rInner + 0.4, aEnd, aStart, true);
        pavingShape.closePath();
        const pavingGeo = new THREE.ExtrudeGeometry(pavingShape, { depth: 0.22, bevelEnabled: false, curveSegments: 48 });
        pavingGeo.rotateX(Math.PI * 0.5);
        pavingGeo.translate(0, 0.38, 0);
        g.add(slotRegistry.makeBlockMesh(pavingGeo, mats.marblePaving || mats.traversal));

        // (B) 內外雙排共 16 跨連續羅馬半圓石拱券柱廊（中央第 7–8 跨拔高為 15.2m 雙層山花凱旋主拱門！）
        const bayCount = 16;
        const wallH = h - 2.2; // 9.3m

        for (let bi = 0; bi < bayCount; bi++) {
          const ang0 = aStart + (bi / bayCount) * (aEnd - aStart);
          const ang1 = aStart + ((bi + 1) / bayCount) * (aEnd - aStart);
          const angMid = (ang0 + ang1) * 0.5;
          const isCenterPortal = bi === 7 || bi === 8;

          // 中央兩跨合為一座寬 16m 的高敞中軸御道主拱門，不在正中立柱
          if (isCenterPortal) continue;

          for (const rad of [rInner + 1.35, rOuter - 1.35]) {
            const chordW = 2 * rad * Math.sin((ang1 - ang0) * 0.5) + 0.18;
            const bayGeo = createRomanesqueArchBayGeometry(chordW, wallH, chordW * 0.36, 1.85);
            const bayMesh = slotRegistry.makeBlockMesh(bayGeo, mats.monument);
            bayMesh.position.set(Math.cos(angMid) * rad, 0.32, centerLocalZ + Math.sin(angMid) * rad);
            bayMesh.rotation.y = -(angMid - Math.PI * 0.5);
            g.add(bayMesh);
          }

          // 迴廊內部：每隔一跨設置「出征玩家家書木格託付櫃 & 封蠟微光壁龕」與拱頂暖琥珀防風吊燈！
          const mx = Math.cos(angMid) * rMid;
          const mz = centerLocalZ + Math.sin(angMid) * rMid;
          const hangCord = new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6);
          hangCord.translate(mx, wallH - 0.8, mz);
          g.add(new THREE.Mesh(hangCord, mats.coldSteel));

          const hangLamp = new THREE.CylinderGeometry(0.34, 0.26, 0.72, 8);
          hangLamp.translate(mx, wallH - 2.1, mz);
          g.add(new THREE.Mesh(hangLamp, mats.warmEmissive));

          if (bi % 2 === 0) {
            const lockerGroup = new THREE.Group();
            const lRad = rInner + 3.4;
            lockerGroup.position.set(Math.cos(angMid) * lRad, 0.35, centerLocalZ + Math.sin(angMid) * lRad);
            lockerGroup.rotation.y = -(angMid - Math.PI * 0.5);

            const cabinet = new THREE.BoxGeometry(5.6, 4.4, 1.15);
            cabinet.translate(0, 2.2, 0);
            lockerGroup.add(slotRegistry.makeBlockMesh(cabinet, mats.darkOak || mats.stone));

            const crown = new THREE.BoxGeometry(6.1, 0.42, 1.45);
            crown.translate(0, 4.55, 0);
            lockerGroup.add(new THREE.Mesh(crown, mats.monument));

            // 木格內封蠟家書微光格位
            for (const lx of [-1.8, 0, 1.8]) {
              for (const ly of [1.4, 2.9]) {
                const scrollGlow = new THREE.BoxGeometry(1.1, 0.65, 0.16);
                scrollGlow.translate(lx, ly, 0.58);
                lockerGroup.add(new THREE.Mesh(scrollGlow, mats.warmEmissive));
              }
            }
            g.add(lockerGroup);
          }
        }

        // (C) 雙坡覆雪深青灰石板瓦弧形長屋頂（分左右兩翼銜接於中央凱旋高拱門兩側！）
        for (const [wStart, wEnd] of [
          [aStart, Math.PI * 0.5 - 0.017],
          [Math.PI * 0.5 + 0.017, aEnd]
        ]) {
          // 簷口石雕線腳壓樑
          const corniceShape = new THREE.Shape();
          corniceShape.absarc(0, centerLocalZ, rOuter + 0.7, wStart, wEnd, false);
          corniceShape.absarc(0, centerLocalZ, rInner - 0.7, wEnd, wStart, true);
          corniceShape.closePath();
          const corniceGeo = new THREE.ExtrudeGeometry(corniceShape, { depth: 0.85, bevelEnabled: false, curveSegments: 24 });
          corniceGeo.rotateX(Math.PI * 0.5);
          corniceGeo.translate(0, wallH + 1.05, 0);
          g.add(slotRegistry.makeBlockMesh(corniceGeo, mats.monument));

          // 分段組裝雙坡陡斜石板瓦屋頂（確保真實屋脊坡面使法線朝天自動覆蓋薄雪！）
          const roofSegs = 8;
          const roofDepth = rOuter - rInner + 2.2;
          const ridgeH = 4.2;
          const gable = new THREE.Shape();
          gable.moveTo(-roofDepth * 0.5, 0);
          gable.lineTo(roofDepth * 0.5, 0);
          gable.lineTo(0, ridgeH);
          gable.closePath();

          for (let rs = 0; rs < roofSegs; rs++) {
            const ra0 = wStart + (rs / roofSegs) * (wEnd - wStart);
            const ra1 = wStart + ((rs + 1) / roofSegs) * (wEnd - wStart);
            const raMid = (ra0 + ra1) * 0.5;
            const segLen = 2 * rMid * Math.sin((ra1 - ra0) * 0.5) + 0.55;

            const rGeo = new THREE.ExtrudeGeometry(gable, { depth: segLen, bevelEnabled: false });
            rGeo.translate(0, 0, -segLen * 0.5);
            rGeo.rotateY(Math.PI * 0.5); // 使雙坡沿內外徑向展開，屋脊沿圓弧走向！
            const rMesh = new THREE.Mesh(rGeo, mats.slateRoof || mats.traversal);
            rMesh.castShadow = true;
            rMesh.receiveShadow = true;
            rMesh.position.set(Math.cos(raMid) * rMid, wallH + 1.0, centerLocalZ + Math.sin(raMid) * rMid);
            rMesh.rotation.y = -(raMid - Math.PI * 0.5);
            g.add(rMesh);
          }
        }

        // (D) 中央高 15.6m《守燈人中軸凱旋雙層山花大石拱門》（貫通轉移門御道與外懸觀景台！）
        const grandPortal = new THREE.Group();
        grandPortal.position.set(0, 0.32, centerLocalZ + rMid);
        const portalArchGeo = createRomanesqueArchBayGeometry(27.5, 13.4, 7.6, rOuter - rInner + 1.8);
        grandPortal.add(slotRegistry.makeBlockMesh(portalArchGeo, mats.monument));

        // 頂部古典三角山花 (Classical Pediment)
        const pedShape = new THREE.Shape();
        pedShape.moveTo(-14.8, 0);
        pedShape.lineTo(14.8, 0);
        pedShape.lineTo(0, 3.8);
        pedShape.closePath();
        const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: rOuter - rInner + 2.6, bevelEnabled: false });
        pedGeo.translate(0, 13.4, -(rOuter - rInner + 2.6) * 0.5);
        grandPortal.add(slotRegistry.makeBlockMesh(pedGeo, mats.slateRoof || mats.monument));

        // 拱頂南北兩面鑲嵌守燈人青銅星環徽章與暖琥珀迎歸燈
        for (const faceZ of [-(rOuter - rInner) * 0.5 - 0.95, (rOuter - rInner) * 0.5 + 0.95]) {
          const crestRing = new THREE.TorusGeometry(1.45, 0.22, 10, 24);
          crestRing.translate(0, 11.6, faceZ);
          grandPortal.add(new THREE.Mesh(crestRing, mats.bronzeAccent));

          const crestLight = new THREE.SphereGeometry(0.55, 10, 8);
          crestLight.translate(0, 11.6, faceZ);
          grandPortal.add(new THREE.Mesh(crestLight, mats.warmEmissive));
        }
        g.add(grandPortal);
      },
      { showBounds: false, showLabel: true }
    );
  }

  // =========================================================================
  // 2. 100% 對照 views/01.jpg 精雕版：正南外懸 45m《白大理石燈火觀景長廊》
  // =========================================================================
  if (overlookSlot) {
    slotRegistry.mountSlot(
      root,
      overlookSlot,
      2.2,
      (g) => {
        const halfW = 42.0;
        const straightExt = 3.0;

        // (A) 霜白大理石弧形拼花主承重平台 + 外緣古典雙階壓頂路緣石
        const uShape = new THREE.Shape();
        uShape.moveTo(-halfW, -4.5);
        uShape.lineTo(-halfW, straightExt);
        uShape.absarc(0, straightExt, halfW, Math.PI, 0, true);
        uShape.lineTo(halfW, -4.5);
        uShape.closePath();

        const deckGeo = new THREE.ExtrudeGeometry(uShape, {
          depth: 2.7,
          bevelEnabled: false,
          curveSegments: 56
        });
        deckGeo.rotateX(Math.PI * 0.5);
        deckGeo.translate(0, 0.30, 0);
        g.add(slotRegistry.makeBlockMesh(deckGeo, mats.marblePaving || mats.monument));

        // 外弧高出地面 0.16m 的古典霜白大理石壓頂路緣石環（views/01.jpg 鐵欄杆腳下的積雪白石路緣！）
        const curbOuter = halfW + 0.35;
        const curbInner = halfW - 1.15;
        const curbShape = new THREE.Shape();
        curbShape.absarc(0, straightExt, curbOuter, 0, Math.PI, false);
        curbShape.absarc(0, straightExt, curbInner, Math.PI, 0, true);
        curbShape.closePath();
        const curbGeo = new THREE.ExtrudeGeometry(curbShape, {
          depth: 0.65,
          bevelEnabled: false,
          curveSegments: 56
        });
        curbGeo.rotateX(Math.PI * 0.5);
        curbGeo.translate(0, 0.46, 0);
        g.add(slotRegistry.makeBlockMesh(curbGeo, mats.monument));

        // (B) 下方五道重型暗鍛鐵鉚釘懸挑飛扶壁拱肋（頂入 Z=+775m 的 35m 厚岩鐵懸崖外壁）
        for (const [sx, sLen, pitch] of [
          [-28, 30.0, -0.74],
          [-14, 35.0, -0.78],
          [0, 37.5, -0.80],
          [14, 35.0, -0.78],
          [28, 30.0, -0.74]
        ]) {
          const strutGroup = new THREE.Group();
          strutGroup.position.set(sx, -14.2, 16.0);
          strutGroup.rotation.x = pitch;

          const web = new THREE.BoxGeometry(2.6, sLen, 3.8);
          strutGroup.add(slotRegistry.makeBlockMesh(web, mats.coldSteel, { collide: false }));

          const flange = new THREE.BoxGeometry(3.4, sLen * 0.96, 0.85);
          flange.translate(0, 0, 1.85);
          strutGroup.add(new THREE.Mesh(flange, mats.silverSteel));
          g.add(strutGroup);
        }

        // (C) 8 座 Blender 5.3 獨立精雕 20 凹槽古典大理石圓柱 & 巴洛克鍛鐵捲花街燈 (.glb, 16,556 tris)
        const colAnglesDeg = [-82, -58, -34, -12, 12, 34, 58, 82];
        const colR = halfW - 0.62;
        const colPlacements = [];
        for (const deg of colAnglesDeg) {
          const rad = (deg * Math.PI) / 180;
          const cx = Math.sin(rad) * colR;
          const cz = straightExt + Math.cos(rad) * colR;
          colPlacements.push({ x: cx, y: 0.44, z: cz, rotY: rad });

          const colCollider = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 8.5, 8), mats.monument);
          colCollider.position.set(cx, 4.5, cz);
          colCollider.visible = false;
          g.add(colCollider);
          slotRegistry.registerCollider(colCollider);
        }

        spawnGlbClones(g, './models/arch/f090_overlook_column.glb', colPlacements, {
          targetHeight: 9.8,
          sinkY: 0.02,
          frostStrength: 0.36
        }).then((holders) => {
          for (const h of holders) {
            h.traverse((n) => {
              if (!n.isMesh) return;
              const applyMatSwap = (m) => {
                if (!m || !m.name) return m;
                if (m.name.includes('WeatheredMarble')) return mats.monument;
                if (m.name.includes('ForgedDarkIron')) return mats.coldSteel;
                if (m.name.includes('AntiqueBronze')) return mats.bronzeAccent;
                return m;
              };
              n.material = Array.isArray(n.material) ? n.material.map(applyMatSwap) : applyMatSwap(n.material);
            });
          }
        });

        // (D) 100% 還原 views/01.jpg：結霜暗黑鍛鐵雙橫樑雕花欄杆 + 鍛鐵小圓環 + 260 枚隨風搖曳出征青銅名牌！
        const railR = halfW - 0.55;
        // 1) 三道弧形鍛鐵橫檔（頂扶手 y=1.64m, 副橫檔 y=1.42m, 底橫檔 y=0.64m，相對於原點 2.2m -> 高出路面 1.18m！）
        for (const [ry, rThick] of [
          [1.64, 0.065],
          [1.42, 0.045],
          [0.64, 0.050]
        ]) {
          const arcPoints = [];
          const arcSteps = 56;
          for (let i = 0; i <= arcSteps; i++) {
            const deg = -87 + (i / arcSteps) * 174;
            const rad = (deg * Math.PI) / 180;
            arcPoints.push(new THREE.Vector3(Math.sin(rad) * railR, ry, straightExt + Math.cos(rad) * railR));
          }
          const railCurve = new THREE.CatmullRomCurve3(arcPoints);
          const railTube = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 64, rThick, 8, false), mats.coldSteel);
          railTube.castShadow = true;
          g.add(railTube);
        }

        // 防墜透明物理碰撞圍欄
        const railColliderGeo = new THREE.CylinderGeometry(railR, railR, 1.5, 40, 1, true, -Math.PI * 0.49, Math.PI * 0.98);
        railColliderGeo.translate(0, 1.15, straightExt);
        const railCollider = new THREE.Mesh(railColliderGeo, mats.coldSteel);
        railCollider.visible = false;
        g.add(railCollider);
        slotRegistry.registerCollider(railCollider);

        // 2) 細密豎直鍛鐵方欄杆 + 上排鍛鐵裝飾圓環（批次 InstancedMesh！）
        const balusterMats = [];
        const decoRingMats = [];
        const rDummy = new THREE.Object3D();

        const totalArcDeg = 172;
        const balusterCount = 224;
        for (let bi = 0; bi <= balusterCount; bi++) {
          const deg = -86 + (bi / balusterCount) * totalArcDeg;
          // 跳過大理石圓柱柱座佔位角度
          let insideCol = false;
          for (const cd of colAnglesDeg) {
            if (Math.abs(deg - cd) < 1.65) {
              insideCol = true;
              break;
            }
          }
          if (insideCol) continue;

          const rad = (deg * Math.PI) / 180;
          const bx = Math.sin(rad) * railR;
          const bz = straightExt + Math.cos(rad) * railR;

          rDummy.position.set(bx, 1.14, bz);
          rDummy.rotation.set(0, rad, 0);
          rDummy.scale.set(1, 1, 1);
          rDummy.updateMatrix();
          balusterMats.push(rDummy.matrix.clone());

          rDummy.position.set(bx, 1.53, bz);
          rDummy.rotation.set(0, rad + Math.PI * 0.5, 0);
          rDummy.updateMatrix();
          decoRingMats.push(rDummy.matrix.clone());

          // 懸掛成排「出征立約青銅名牌（Pledge Bronze Nameplates）」：每跨雙至三枚緊密錯落垂掛（對齊 views/01.jpg 牌林！）
          const platesInGap = bi % 3 === 0 ? 3 : 2;
          for (let pi = 0; pi < platesInGap; pi++) {
            const pDeg = deg + (pi - (platesInGap - 1) * 0.5) * 0.24;
            const pRad = (pDeg * Math.PI) / 180;
            const px = Math.sin(pRad) * (railR - 0.03);
            const pz = straightExt + Math.cos(pRad) * (railR - 0.03);
            const hash = (bi * 31 + pi * 17) % 13;
            const hangY = 1.28 - (hash % 3) * 0.065 - (hash / 13) * 0.05;
            nameplateEntries.push({
              x: px,
              y: hangY,
              z: pz,
              yaw: pRad + ((hash % 5) - 2) * 0.08,
              phase: bi * 0.67 + pi * 1.15,
              amp: 0.042 + (hash % 4) * 0.014,
              scaleY: 0.86 + (hash % 4) * 0.11
            });
          }
        }

        if (balusterMats.length > 0) {
          const balGeo = new THREE.BoxGeometry(0.036, 1.02, 0.036);
          const balInst = new THREE.InstancedMesh(balGeo, mats.coldSteel, balusterMats.length);
          balInst.castShadow = true;
          balusterMats.forEach((m, i) => balInst.setMatrixAt(i, m));
          balInst.instanceMatrix.needsUpdate = true;
          balInst.computeBoundingSphere();
          balInst.matrixAutoUpdate = false;
          balInst.updateMatrix();
          g.add(balInst);

          const ringGeo = new THREE.TorusGeometry(0.085, 0.016, 6, 14);
          const ringInst = new THREE.InstancedMesh(ringGeo, mats.coldSteel, decoRingMats.length);
          decoRingMats.forEach((m, i) => ringInst.setMatrixAt(i, m));
          ringInst.instanceMatrix.needsUpdate = true;
          ringInst.computeBoundingSphere();
          ringInst.matrixAutoUpdate = false;
          ringInst.updateMatrix();
          g.add(ringInst);
        }

        if (nameplateEntries.length > 0) {
          // 青銅名牌原點設在頂端吊孔處 (y=0 向下垂掛)，使隨風擺動繞頂部吊環自然搖曳！
          const plateGeo = new THREE.BoxGeometry(0.132, 0.27, 0.020);
          plateGeo.translate(0, -0.145, 0);
          nameplateInst = new THREE.InstancedMesh(plateGeo, mats.bronzeAccent, nameplateEntries.length);
          nameplateInst.castShadow = true;
          for (let i = 0; i < nameplateEntries.length; i++) {
            const np = nameplateEntries[i];
            npDummy.position.set(np.x, np.y, np.z);
            npDummy.rotation.set(0, np.yaw, 0);
            npDummy.scale.set(1, np.scaleY, 1);
            npDummy.updateMatrix();
            nameplateInst.setMatrixAt(i, npDummy.matrix);
          }
          nameplateInst.instanceMatrix.needsUpdate = true;
          nameplateInst.computeBoundingSphere();
          g.add(nameplateInst);
        }

        // (E) 最南端中心：《第 90 層開拓層主 TOMMYKM 青銅銘牌石碑座（刻 T·KM 印記）＆ 守燈人孤燈》
        const tipZ = straightExt + halfW - 2.6;
        const keeperMonument = new THREE.Group();
        keeperMonument.position.set(0, 0.30, tipZ);

        const pedBase = new THREE.BoxGeometry(2.6, 0.45, 1.9);
        pedBase.translate(0, 0.225, 0);
        keeperMonument.add(slotRegistry.makeBlockMesh(pedBase, mats.monument));

        const pedBody = new THREE.BoxGeometry(2.1, 1.05, 1.45);
        pedBody.translate(0, 0.95, 0);
        keeperMonument.add(slotRegistry.makeBlockMesh(pedBody, mats.monument));

        // 斜面氧化古青銅邊框與拋光青銅層主銘牌 (TOMMYKM // T·KM)
        const plaqueFrame = new THREE.BoxGeometry(1.72, 0.16, 1.12);
        plaqueFrame.rotateX(0.38);
        plaqueFrame.translate(0, 1.54, -0.05);
        keeperMonument.add(new THREE.Mesh(plaqueFrame, mats.patinaBronze || mats.coldSteel));

        const plaquePlate = new THREE.BoxGeometry(1.48, 0.18, 0.88);
        plaquePlate.rotateX(0.38);
        plaquePlate.translate(0, 1.58, -0.05);
        keeperMonument.add(new THREE.Mesh(plaquePlate, mats.bronzeAccent));

        spawnGlbClones(keeperMonument, './models/props/f090_hurricane_lantern.glb', [
          { x: -1.65, y: 0.02, z: 0.45, rotY: 0.32 }
        ], {
          targetHeight: 1.02,
          sinkY: 0.01,
          frostStrength: 0.22
        });
        const tipLight = new THREE.PointLight(0xff9d3b, 6.8, 13.0, 1.45);
        tipLight.position.set(-1.65, 0.52, 0.45);
        keeperMonument.add(tipLight);
        g.add(keeperMonument);

        // (F) 100% 還原 views/01.jpg 前景構圖點：Blender 5.3 精雕四角捲腳鍛鐵提手玻璃孤燈 (.glb, 4,840 tris) + 暖琥珀光！
        const view01Deg = (-43.5 * Math.PI) / 180;
        const view01R = halfW - 1.55;
        const lx = Math.sin(view01Deg) * view01R;
        const lz = straightExt + Math.cos(view01Deg) * view01R;
        spawnGlbClones(g, './models/props/f090_hurricane_lantern.glb', [
          { x: lx, y: 0.46, z: lz, rotY: -0.45 }
        ], {
          targetHeight: 1.05,
          sinkY: 0.01,
          frostStrength: 0.22
        });
        const view01WarmLight = new THREE.PointLight(0xff9d3b, 9.6, 17.5, 1.42);
        view01WarmLight.position.set(lx, 0.96, lz);
        g.add(view01WarmLight);

        // 觀景長廊北側入口兩翼擺設共用精雕「鍛鐵捲花橡木長椅＋雕刻石槽」(env_bench_planter.glb, 1.79 MB)
        spawnGlbClones(g, '../floor-001/models/env/env_bench_planter.glb', [
          { x: -16.5, y: 0.32, z: 4.5, rotY: 0.15 },
          { x: 16.5, y: 0.32, z: 4.5, rotY: -0.15 }
        ], {
          targetWidth: 3.6,
          sinkY: 0.02,
          frostStrength: 0.38
        });

        // (G) 東西兩翼共 12 組《萬家燈火導光稜鏡古青銅觀測儀》
        for (const side of [-1, 1]) {
          for (let pi = 0; pi < 6; pi++) {
            const pDeg = side * (22 + pi * 11);
            // 避開圓柱與 01 號機位前景取景區 (-34° ~ -58°)
            if (pDeg < -30 && pDeg > -60) continue;
            const pRad = (pDeg * Math.PI) / 180;
            const pr = halfW - 2.6;
            const prismGroup = new THREE.Group();
            prismGroup.position.set(Math.sin(pRad) * pr, 0.32, straightExt + Math.cos(pRad) * pr);
            prismGroup.rotation.y = pRad;

            const stand = new THREE.CylinderGeometry(0.10, 0.26, 1.35, 8);
            stand.translate(0, 0.68, 0);
            prismGroup.add(new THREE.Mesh(stand, mats.patinaBronze || mats.coldSteel));

            const gimbal = new THREE.TorusGeometry(0.38, 0.04, 8, 18);
            gimbal.translate(0, 1.52, 0);
            prismGroup.add(new THREE.Mesh(gimbal, mats.bronzeAccent));

            const prismGlass = new THREE.CylinderGeometry(0.22, 0.22, 0.56, 3);
            prismGlass.rotateZ(Math.PI * 0.5);
            prismGlass.rotateX(-0.42);
            prismGlass.translate(0, 1.52, 0);
            prismGroup.add(new THREE.Mesh(prismGlass, mats.glassDome));
            g.add(prismGroup);
          }
        }
      },
      { showBounds: false, showLabel: true }
    );
  }

  function update(elapsed) {
    if (!nameplateInst || nameplateEntries.length === 0) return;
    // 260 枚出征立約青銅名牌隨 68.2 kPa 平流層夜風輕柔微幅搖曳，閃爍溫暖孤燈反光
    for (let i = 0; i < nameplateEntries.length; i++) {
      const np = nameplateEntries[i];
      const gust = Math.sin(elapsed * 2.1 + np.phase) * np.amp + Math.sin(elapsed * 4.7 + np.phase * 1.7) * (np.amp * 0.35);
      npDummy.position.set(np.x, np.y, np.z);
      npDummy.rotation.set(gust, np.yaw, gust * 0.45);
      npDummy.scale.set(1, np.scaleY, 1);
      npDummy.updateMatrix();
      nameplateInst.setMatrixAt(i, npDummy.matrix);
    }
    nameplateInst.instanceMatrix.needsUpdate = true;
  }

  return { root, update };
}
