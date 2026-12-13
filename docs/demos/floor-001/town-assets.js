/**
 * SAO 100 Floors — Floor 001 High-Craft Procedural PBR Asset & Architecture Library
 *
 * Zero-download 2026 Three.js photorealism builders:
 * - Procedural 512px PBR Texture Suites (Diffuse + Sobel Normal + Roughness) for:
 *   1. European Fan-Cobblestone Plaza
 *   2. Brutalist Riveted Black-Iron Plates (Black Iron Palace)
 *   3. Medieval Half-Timbered Tudor Plaster & Dark Oak Beams + Mullioned Windows
 *   4. Overlapping Scalloped Clay Terracotta Roof Shingles
 *   5. Furrowed Oak Bark + Alpha-Cutout Leaf-Cluster Cards (alphaTest + normalMap + wind)
 * - Canon Architecture Builders:
 *   - Black Iron Palace (Kokutetsukyu) with flying buttresses, pointed gothic arches & Monument of Life
 *   - Multi-story Half-Timbered Town of Beginnings Houses with overhangs, dormers, balconies & awnings
 *   - Organic Forked-Branch Alpha-Card Oak Trees (no more low-poly spheres!)
 *   - Weathered Gothic Labyrinth Citadel with flying buttresses & bronze boss gatehouse
 */

import * as THREE from 'three';

/* =========================================================
 * SOBEL NORMAL MAP GENERATOR FROM CANVAS LUMINANCE
 * ========================================================= */
export function buildNormalFromCanvas(canvas, strength = 2.8, repeatX = 1, repeatY = 1) {
  const size = canvas.width;
  const ctx = canvas.getContext('2d');
  const img = ctx.getImageData(0, 0, size, size).data;
  const height = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    height[i] = (img[i * 4] * 0.3 + img[i * 4 + 1] * 0.59 + img[i * 4 + 2] * 0.11) / 255;
  }

  const out = document.createElement('canvas');
  out.width = size; out.height = size;
  const octx = out.getContext('2d');
  const oimg = octx.createImageData(size, size);
  const d = oimg.data;
  const h = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x - 1, y) + h(x - 1, y + 1));
      const dy = (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x, y - 1) + h(x + 1, y - 1));
      let nx = -dx * strength, ny = -dy * strength, nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const idx = (y * size + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  octx.putImageData(oimg, 0, 0);
  const tex = new THREE.CanvasTexture(out);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function finalizeColorTex(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/* =========================================================
 * 1. PROCEDURAL PBR TEXTURE SUITES
 * ========================================================= */
export function createTownPBRMaterials(windTimeUniform) {
  // --- A. European Fan-Pattern Cobblestone Plaza ---
  const cobC = document.createElement('canvas');
  cobC.width = 512; cobC.height = 512;
  const cc = cobC.getContext('2d');
  cc.fillStyle = '#575248';
  cc.fillRect(0, 0, 512, 512);
  // Subtle mossy mortar variation
  for (let i = 0; i < 1600; i++) {
    cc.fillStyle = Math.random() > 0.7 ? 'rgba(65, 82, 48, 0.25)' : 'rgba(32, 30, 26, 0.25)';
    cc.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  // Curved European cobblestone stone rows
  for (let row = 0; row < 16; row++) {
    const yBase = row * 32;
    const xOff = (row % 2) * 16;
    for (let col = -1; col <= 16; col++) {
      const x = col * 32 + xOff;
      const archY = Math.sin((col / 4) * Math.PI) * 5;
      const shade = 148 + ((row * 37 + col * 61) % 44);
      const warm = ((row * 17 + col * 23) % 16) - 6;
      cc.fillStyle = `rgb(${shade + warm + 6}, ${shade + warm + 1}, ${shade - 8})`;
      cc.beginPath();
      cc.roundRect(x + 2, yBase + archY + 2, 27, 26, 5);
      cc.fill();
      cc.strokeStyle = 'rgba(255,248,236,0.22)';
      cc.lineWidth = 1;
      cc.stroke();
      // Micro stone speckles
      for (let k = 0; k < 6; k++) {
        cc.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
        cc.fillRect(x + 5 + Math.random() * 20, yBase + archY + 5 + Math.random() * 18, 2, 2);
      }
    }
  }
  const plazaCobbleMat = new THREE.MeshStandardMaterial({
    map: finalizeColorTex(cobC, 16, 16),
    normalMap: buildNormalFromCanvas(cobC, 3.6, 16, 16),
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.78,
    metalness: 0.08
  });

  // --- B. Brutalist Riveted Black-Iron Plates (Black Iron Palace) ---
  const ironC = document.createElement('canvas');
  ironC.width = 512; ironC.height = 512;
  const ic = ironC.getContext('2d');
  ic.fillStyle = '#181c24';
  ic.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * 64;
    for (let c = -1; c <= 4; c++) {
      const x = c * 128 + off, y = r * 64;
      const g = 42 + ((r * 23 + c * 41) % 18);
      ic.fillStyle = `rgb(${g}, ${g + 4}, ${g + 12})`;
      ic.fillRect(x + 3, y + 3, 122, 58);
      // Bevelled plate seam
      ic.strokeStyle = 'rgba(170, 190, 215, 0.14)';
      ic.lineWidth = 1.5;
      ic.strokeRect(x + 4, y + 4, 120, 56);
      // Heavy industrial iron rivets along plate edges
      ic.fillStyle = 'rgba(195, 210, 230, 0.34)';
      [x + 11, x + 64, x + 117].forEach(rx => {
        [y + 11, y + 53].forEach(ry => {
          ic.beginPath(); ic.arc(rx, ry, 2.6, 0, Math.PI * 2); ic.fill();
        });
      });
    }
  }
  // Vertical forged weathering streaks
  const igrad = ic.createLinearGradient(0, 0, 0, 512);
  igrad.addColorStop(0, 'rgba(0,0,0,0.28)');
  igrad.addColorStop(0.5, 'rgba(120,145,175,0.06)');
  igrad.addColorStop(1, 'rgba(0,0,0,0.38)');
  ic.fillStyle = igrad;
  ic.fillRect(0, 0, 512, 512);

  const blackIronMat = new THREE.MeshStandardMaterial({
    map: finalizeColorTex(ironC, 3, 4),
    normalMap: buildNormalFromCanvas(ironC, 4.2, 3, 4),
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.42,
    metalness: 0.82
  });

  // --- C. Medieval Half-Timbered Tudor Plaster + Dark Oak Beams + Windows ---
  const tudorC = document.createElement('canvas');
  tudorC.width = 512; tudorC.height = 512;
  const tc = tudorC.getContext('2d');
  // Warm aged lime-plaster stucco background
  tc.fillStyle = '#e5dcc8';
  tc.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3200; i++) {
    tc.fillStyle = Math.random() > 0.5 ? 'rgba(255,250,240,0.18)' : 'rgba(130,115,92,0.14)';
    tc.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
  }
  // Dark oak timber framing (horizontal rails, vertical posts, diagonal X braces)
  tc.fillStyle = '#3b281c';
  tc.strokeStyle = '#3b281c';
  [0, 246, 492].forEach(y => tc.fillRect(0, y, 512, 20));
  [0, 164, 336, 492].forEach(x => tc.fillRect(x, 0, 20, 512));
  tc.lineWidth = 14;
  // Diagonal Tudor struts in corner panels
  [[16, 20, 168, 248], [168, 20, 16, 248], [352, 20, 496, 248], [496, 20, 352, 248]].forEach(([x1, y1, x2, y2]) => {
    tc.beginPath(); tc.moveTo(x1, y1); tc.lineTo(x2, y2); tc.stroke();
  });
  // Recessed warm mullioned medieval casement windows in center bays
  [64, 316].forEach(wy => {
    const wx = 204, ww = 104, wh = 124;
    tc.fillStyle = '#2a1d15';
    tc.fillRect(wx - 8, wy - 8, ww + 16, wh + 16);
    const wg = tc.createLinearGradient(wx, wy, wx, wy + wh);
    wg.addColorStop(0, '#5a6d82');
    wg.addColorStop(0.55, '#9ab2c8');
    wg.addColorStop(1, '#d8b478');
    tc.fillStyle = wg;
    tc.fillRect(wx, wy, ww, wh);
    // Diamond lead mullions
    tc.strokeStyle = '#251a13';
    tc.lineWidth = 3;
    tc.strokeRect(wx, wy, ww, wh);
    tc.beginPath();
    tc.moveTo(wx + ww / 2, wy); tc.lineTo(wx + ww / 2, wy + wh);
    tc.moveTo(wx, wy + wh / 2); tc.lineTo(wx + ww, wy + wh / 2);
    tc.stroke();
  });

  const tudorMat = new THREE.MeshStandardMaterial({
    map: finalizeColorTex(tudorC, 1, 1),
    normalMap: buildNormalFromCanvas(tudorC, 3.2, 1, 1),
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.80,
    metalness: 0.05
  });

  // --- D. Scalloped Clay Terracotta Roof Shingles ---
  const roofC = document.createElement('canvas');
  roofC.width = 512; roofC.height = 512;
  const rc = roofC.getContext('2d');
  rc.fillStyle = '#6c291b';
  rc.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) {
    const off = (row % 2) * 16;
    for (let col = -1; col <= 16; col++) {
      const x = col * 32 + off, y = row * 32;
      const v = ((row * 31 + col * 47) % 28) - 14;
      rc.fillStyle = `rgb(${156 + v}, ${70 + Math.floor(v * 0.5)}, ${46 + Math.floor(v * 0.35)})`;
      rc.beginPath();
      rc.arc(x + 16, y + 18, 15, 0, Math.PI, false);
      rc.lineTo(x + 1, y);
      rc.lineTo(x + 31, y);
      rc.closePath();
      rc.fill();
      rc.strokeStyle = 'rgba(42, 14, 8, 0.55)';
      rc.lineWidth = 1.5;
      rc.stroke();
    }
  }
  const terracottaMat = new THREE.MeshStandardMaterial({
    map: finalizeColorTex(roofC, 3, 2),
    normalMap: buildNormalFromCanvas(roofC, 3.8, 3, 2),
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.72,
    metalness: 0.06
  });

  // --- E. Weathered Medieval Limestone Ashlar (Ground Stories, Walls, Labyrinth Tower) ---
  const ashC = document.createElement('canvas');
  ashC.width = 512; ashC.height = 512;
  const ac = ashC.getContext('2d');
  ac.fillStyle = '#6e685c';
  ac.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 16; r++) {
    const off = (r % 2) * 32;
    for (let c = -1; c <= 8; c++) {
      const x = c * 64 + off, y = r * 32;
      const s = 172 + ((r * 29 + c * 43) % 34);
      ac.fillStyle = `rgb(${s + 6}, ${s + 2}, ${s - 8})`;
      ac.fillRect(x + 2, y + 2, 60, 28);
      ac.strokeStyle = 'rgba(255,250,240,0.18)';
      ac.strokeRect(x + 2.5, y + 2.5, 59, 27);
    }
  }
  const limestoneMat = new THREE.MeshStandardMaterial({
    map: finalizeColorTex(ashC, 3, 2),
    normalMap: buildNormalFromCanvas(ashC, 3.4, 3, 2),
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.80,
    metalness: 0.06
  });

  const labyrinthStoneMat = new THREE.MeshStandardMaterial({
    map: finalizeColorTex(ashC, 10, 14),
    normalMap: buildNormalFromCanvas(ashC, 4.2, 10, 14),
    normalScale: new THREE.Vector2(1.35, 1.35),
    color: 0x6c7280,
    roughness: 0.78,
    metalness: 0.16
  });

  // --- F. Dark Slate Gothic Roof + Burnished Brass + Wrought Iron ---
  const slateRoofMat = new THREE.MeshStandardMaterial({
    map: finalizeColorTex(roofC, 3, 2),
    normalMap: buildNormalFromCanvas(roofC, 3.6, 3, 2),
    color: 0x3b495e,
    roughness: 0.56,
    metalness: 0.34
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd8b878, roughness: 0.24, metalness: 0.88 });
  const wroughtIronMat = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.38, metalness: 0.85 });
  const oakWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b3222, roughness: 0.85, metalness: 0.04 });

  // --- G. Furrowed Oak Bark + Alpha-Cutout Organic Leaf Cluster Card Material ---
  const barkC = document.createElement('canvas');
  barkC.width = 256; barkC.height = 256;
  const bc = barkC.getContext('2d');
  bc.fillStyle = '#3b2b1f';
  bc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 256;
    const w = 3 + Math.random() * 8;
    const shade = 42 + Math.floor(Math.random() * 34);
    bc.fillStyle = `rgb(${shade + 12}, ${shade}, ${shade - 10})`;
    bc.fillRect(x, 0, w, 256);
  }
  const barkMat = new THREE.MeshStandardMaterial({
    map: finalizeColorTex(barkC, 2, 3),
    normalMap: buildNormalFromCanvas(barkC, 4.5, 2, 3),
    roughness: 0.92
  });

  // Alpha-cutout lush oak leaf cluster sprite (drawn procedurally with 55 individual overlapping leaflets!)
  const leafC = document.createElement('canvas');
  leafC.width = 256; leafC.height = 256;
  const lc = leafC.getContext('2d');
  lc.clearRect(0, 0, 256, 256);
  // Central fine twig
  lc.strokeStyle = '#3d2b1c';
  lc.lineWidth = 4;
  lc.beginPath(); lc.moveTo(128, 245); lc.quadraticCurveTo(124, 150, 132, 46); lc.stroke();
  for (let i = 0; i < 68; i++) {
    const ang = (i / 68) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 16 + Math.pow(Math.random(), 0.65) * 90;
    const lx = 128 + Math.cos(ang) * dist;
    const ly = 126 + Math.sin(ang) * dist;
    const r = 13 + Math.random() * 14;
    // Deep forest core transitioning to sunlit golden-emerald leaf tips
    const outer = dist / 105;
    const rr = Math.round(28 + outer * 52 + Math.random() * 16);
    const gg = Math.round(78 + outer * 72 + Math.random() * 22);
    const bb = Math.round(24 + outer * 18 + Math.random() * 10);
    lc.save();
    lc.translate(lx, ly);
    lc.rotate(ang + (Math.random() - 0.5) * 0.7);
    lc.fillStyle = `rgb(${rr},${gg},${bb})`;
    lc.beginPath();
    lc.ellipse(0, 0, r, r * 0.56, 0, 0, Math.PI * 2);
    lc.fill();
    // Subtle center leaf vein highlight
    lc.strokeStyle = `rgba(${rr + 42},${gg + 46},${bb + 18},0.35)`;
    lc.lineWidth = 1;
    lc.beginPath(); lc.moveTo(-r * 0.7, 0); lc.lineTo(r * 0.7, 0); lc.stroke();
    lc.restore();
  }
  const leafTex = new THREE.CanvasTexture(leafC);
  leafTex.colorSpace = THREE.SRGBColorSpace;
  leafTex.anisotropy = 4;
  const leafNorm = buildNormalFromCanvas(leafC, 2.2, 1, 1);

  const leafCardMat = new THREE.MeshStandardMaterial({
    map: leafTex,
    normalMap: leafNorm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    alphaTest: 0.45,
    roughness: 0.74,
    metalness: 0.04,
    side: THREE.DoubleSide
  });
  // Inject GPU vertex leaf-rustle wind shader into standard PBR leaf material!
  leafCardMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 wpLeaf = modelMatrix * vec4(transformed, 1.0);
         float rustle = sin(uWindTime * 2.4 + wpLeaf.x * 0.7 + wpLeaf.z * 0.6) * 0.14;
         transformed.x += rustle * (uv.y);
         transformed.z += cos(uWindTime * 1.9 + wpLeaf.z * 0.8) * 0.09 * (uv.y);`
      );
  };

  return {
    plazaCobbleMat,
    blackIronMat,
    tudorMat,
    terracottaMat,
    limestoneMat,
    labyrinthStoneMat,
    slateRoofMat,
    brassMat,
    wroughtIronMat,
    oakWoodMat,
    barkMat,
    leafCardMat
  };
}

/* =========================================================
 * 2. CANON BRUTALIST GOTHIC BLACK IRON PALACE (黑鐵宮)
 * ========================================================= */
export function buildBlackIronPalace(mats) {
  const g = new THREE.Group();
  const { blackIronMat, limestoneMat, slateRoofMat, brassMat, wroughtIronMat } = mats;

  // Monumental Stepped Stone Forecourt & Grand Approach Stairs
  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(30 - s * 1.6, 0.42, 10 - s * 1.1), limestoneMat);
    step.position.set(0, 0.21 + s * 0.42, 10.5 - s * 0.5);
    step.receiveShadow = true;
    step.castShadow = true;
    g.add(step);
  }

  // Main Brutalist Gothic Cathedral Nave (Heavy Bolted Gunmetal Iron!)
  const nave = new THREE.Mesh(new THREE.BoxGeometry(28, 19, 18), blackIronMat);
  nave.position.set(0, 9.5, 0);
  nave.castShadow = true;
  nave.receiveShadow = true;
  g.add(nave);

  // Steep Pitched Iron Nave Roof + Spiked Ridge Crest
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 14.2, 11, 4), slateRoofMat);
  roof.scale.set(1.45, 1, 0.92);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(0, 24.4, 0);
  roof.castShadow = true;
  g.add(roof);

  // 6 Massive Gothic Flying Buttresses bracing the facade
  [-11.5, -6.5, 6.5, 11.5].forEach(bx => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.8, 18.5, 3.6), blackIronMat);
    pier.position.set(bx, 9.25, 9.6);
    pier.castShadow = true;
    g.add(pier);
    const pinnacle = new THREE.Mesh(new THREE.ConeGeometry(1.15, 5.2, 4), wroughtIronMat);
    pinnacle.position.set(bx, 21.0, 9.6);
    pinnacle.rotation.y = Math.PI / 4;
    g.add(pinnacle);
  });

  // Recessed Pointed Cathedral Portal Arch + Glowing Sanctuary Threshold
  const portalFrame = new THREE.Mesh(new THREE.BoxGeometry(9.6, 10.2, 2.2), wroughtIronMat);
  portalFrame.position.set(0, 6.4, 9.2);
  g.add(portalFrame);
  const portalGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 8.2),
    new THREE.MeshBasicMaterial({ color: 0xffe4ad })
  );
  portalGlow.position.set(0, 5.8, 10.35);
  g.add(portalGlow);

  // Ornate Gothic Stained-Glass Rose Window above Portal (with Brass Wheel Tracery)
  const roseOuter = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.36, 10, 32), brassMat);
  roseOuter.position.set(0, 14.5, 9.25);
  g.add(roseOuter);
  const roseGlass = new THREE.Mesh(
    new THREE.CircleGeometry(3.2, 32),
    new THREE.MeshBasicMaterial({ color: 0x6dd8ff })
  );
  roseGlass.position.set(0, 14.5, 9.15);
  g.add(roseGlass);
  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.4, 0.2), wroughtIronMat);
    spoke.position.set(0, 14.5, 9.28);
    spoke.rotation.z = (i / 8) * Math.PI;
    g.add(spoke);
  }

  // Soaring Central Iron Belfry Spire (Height 56m — iconic Town of Beginnings landmark!)
  const spireTier1 = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.8, 15, 8), blackIronMat);
  spireTier1.position.set(0, 26, -1.5);
  spireTier1.castShadow = true;
  g.add(spireTier1);
  const spireCrownRing = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.28, 8, 24), brassMat);
  spireCrownRing.rotation.x = Math.PI / 2;
  spireCrownRing.position.set(0, 33.4, -1.5);
  g.add(spireCrownRing);
  const spireCone = new THREE.Mesh(new THREE.ConeGeometry(4.7, 23, 8), slateRoofMat);
  spireCone.position.set(0, 45.0, -1.5);
  spireCone.castShadow = true;
  g.add(spireCone);
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 5.5, 6), brassMat);
  finial.position.set(0, 58.2, -1.5);
  g.add(finial);

  // Twin Flanking Gothic Fortress Towers (Height 42m)
  [-14.5, 14.5].forEach(tx => {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(6.4, 29, 6.8), blackIronMat);
    shaft.position.set(tx, 14.5, 3.8);
    shaft.castShadow = true;
    g.add(shaft);
    // Battlement corbel collar
    const collar = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.1, 7.6), wroughtIronMat);
    collar.position.set(tx, 29.2, 3.8);
    g.add(collar);
    // Glowing lancet bell slits
    const slit = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 5.2), new THREE.MeshBasicMaterial({ color: 0xffdea0 }));
    slit.position.set(tx, 23.5, 7.28);
    g.add(slit);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(5.1, 14.5, 4), slateRoofMat);
    spire.position.set(tx, 36.8, 3.8);
    spire.rotation.y = Math.PI / 4;
    spire.castShadow = true;
    g.add(spire);
  });

  // Glowing Obsidian Monument of Life (生命之碑) standing majestically on the forecourt steps
  const monBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.8, 1.4), limestoneMat);
  monBase.position.set(0, 2.0, 12.6);
  g.add(monBase);
  const monSlab = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 5.8, 0.42),
    new THREE.MeshStandardMaterial({
      color: 0x131720, roughness: 0.18, metalness: 0.9,
      emissive: 0x1e3852, emissiveIntensity: 0.55
    })
  );
  monSlab.position.set(0, 5.3, 12.6);
  monSlab.castShadow = true;
  g.add(monSlab);
  const monBorder = new THREE.Mesh(new THREE.BoxGeometry(2.74, 6.04, 0.32), brassMat);
  monBorder.position.set(0, 5.3, 12.56);
  g.add(monBorder);

  return g;
}

/* =========================================================
 * 3. MEDIEVAL EUROPEAN HALF-TIMBERED TOWN HOUSE BUILDER
 * ========================================================= */
export function buildMedievalTownHouse(mats, { w = 9.5, h = 9.5, d = 8.4, useSlate = false, hasAwning = true } = {}) {
  const g = new THREE.Group();
  const { limestoneMat, tudorMat, terracottaMat, slateRoofMat, oakWoodMat, wroughtIronMat } = mats;

  // Ground Floor: Heavy Carved Limestone Base + Shopfront Arch
  const groundH = h * 0.42;
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, groundH, d), limestoneMat);
  base.position.y = groundH / 2;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Cantilevered Upper Half-Timbered Tudor Story (overhangs ground story authentically!)
  const upperH = h * 0.58;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, upperH, d + 0.7), tudorMat);
  upper.position.y = groundH + upperH / 2;
  upper.castShadow = true;
  upper.receiveShadow = true;
  g.add(upper);

  // Dark Oak Corbel Beams supporting the overhang
  for (let i = -2; i <= 2; i++) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, d + 0.9), oakWoodMat);
    beam.position.set(i * (w * 0.2), groundH + 0.05, 0);
    g.add(beam);
  }

  // Steep Authentic Triangular Gable Roof (Extruded Prism — NOT a 4-sided pyramid!)
  const roofH = h * 0.56;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-(w * 0.58), 0);
  roofShape.lineTo(w * 0.58, 0);
  roofShape.lineTo(0, roofH);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: d + 1.4, bevelEnabled: false });
  roofGeo.translate(0, 0, -(d + 1.4) / 2);
  const roofMesh = new THREE.Mesh(roofGeo, useSlate ? slateRoofMat : terracottaMat);
  roofMesh.position.y = h - 0.1;
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  g.add(roofMesh);

  // Stone Chimney Stack rising through roof
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.1, roofH * 0.9, 1.1), limestoneMat);
  chimney.position.set(w * 0.28, h + roofH * 0.48, -d * 0.22);
  chimney.castShadow = true;
  g.add(chimney);

  // Ground-Floor Recessed Door & Striped European Market Awning
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.9, 0.25), oakWoodMat);
  door.position.set(0, 1.45, d / 2 + 0.04);
  g.add(door);

  if (hasAwning) {
    const awnMat = new THREE.MeshStandardMaterial({
      color: useSlate ? 0x2a4d6e : 0x8f2230,
      roughness: 0.78
    });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.14, 1.85), awnMat);
    awning.position.set(0, groundH - 0.25, d / 2 + 0.85);
    awning.rotation.x = 0.26;
    awning.castShadow = true;
    g.add(awning);
  }

  // Wrought-Iron Wall Lantern with Warm Glowing Glass
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.65), wroughtIronMat);
  bracket.position.set(w * 0.34, groundH - 0.5, d / 2 + 0.32);
  g.add(bracket);
  const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: 0xffe29a }));
  bulb.position.set(w * 0.34, groundH - 0.75, d / 2 + 0.58);
  g.add(bulb);

  return g;
}

/* =========================================================
 * 4. ORGANIC FORKED-BRANCH ALPHA-CARD OAK TREE (2026 REALISM!)
 * ========================================================= */
export function buildOrganicOakTree(mats, seed = 1) {
  const g = new THREE.Group();
  const { barkMat, leafCardMat } = mats;
  let s = seed * 9301 + 49297;
  const rand = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };

  // Tapered Gnarled Main Trunk with Flared Roots
  const trunkH = 3.6 + rand() * 1.1;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, trunkH, 9), barkMat);
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // 4 Primary Spreading Boughs + Secondary Limbs
  const boughEnds = [];
  const boughCount = 4 + Math.floor(rand() * 2);
  for (let i = 0; i < boughCount; i++) {
    const a = (i / boughCount) * Math.PI * 2 + (rand() - 0.5) * 0.5;
    const len = 1.8 + rand() * 1.1;
    const tilt = 0.58 + rand() * 0.32;
    const bough = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.19, len, 7), barkMat);
    const startY = trunkH * (0.72 + rand() * 0.22);
    bough.position.set(
      Math.cos(a) * Math.sin(tilt) * len * 0.45,
      startY + Math.cos(tilt) * len * 0.45,
      Math.sin(a) * Math.sin(tilt) * len * 0.45
    );
    bough.rotation.order = 'YXZ';
    bough.rotation.y = -a + Math.PI / 2;
    bough.rotation.x = tilt;
    bough.castShadow = true;
    g.add(bough);

    boughEnds.push(new THREE.Vector3(
      Math.cos(a) * Math.sin(tilt) * len * 0.92,
      startY + Math.cos(tilt) * len * 0.92,
      Math.sin(a) * Math.sin(tilt) * len * 0.92
    ));
  }
  boughEnds.push(new THREE.Vector3(0, trunkH + 1.0, 0));

  // 58 Intersecting Alpha-Tested Leaf-Cluster Cards packed organically around bough ends!
  const cardGeo = new THREE.PlaneGeometry(2.15, 2.15);
  const clusterCount = 58;
  for (let i = 0; i < clusterCount; i++) {
    const anchor = boughEnds[i % boughEnds.length];
    const card = new THREE.Mesh(cardGeo, leafCardMat);
    const spread = 1.65;
    card.position.set(
      anchor.x + (rand() - 0.5) * spread * 2.0,
      anchor.y + (rand() - 0.32) * spread * 1.35,
      anchor.z + (rand() - 0.5) * spread * 2.0
    );
    const sc = 0.72 + rand() * 0.65;
    card.scale.setScalar(sc);
    card.rotation.set(
      (rand() - 0.5) * 1.4,
      rand() * Math.PI * 2,
      (rand() - 0.5) * 1.4
    );
    card.castShadow = true;
    card.receiveShadow = true;
    g.add(card);
  }

  return g;
}

/* =========================================================
 * 5. ORNATE PLAZA WROUGHT-IRON STREETLAMP & BENCH
 * ========================================================= */
export function buildStreetLamp(mats) {
  const g = new THREE.Group();
  const { wroughtIronMat, brassMat } = mats;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 4.4, 8), wroughtIronMat);
  post.position.y = 2.2;
  post.castShadow = true;
  g.add(post);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.08), wroughtIronMat);
  arm.position.set(0.4, 4.25, 0);
  g.add(arm);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.28, 6), brassMat);
  cap.position.set(0.82, 4.08, 0);
  g.add(cap);
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.13, 0.42, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe6a6 })
  );
  glass.position.set(0.82, 3.74, 0);
  g.add(glass);
  return g;
}

/* =========================================================
 * 6. GOTHIC STONE LABYRINTH CITADEL (FLOOR 001 DUNGEON)
 * ========================================================= */
export function buildLabyrinthCitadel(mats) {
  const tower = new THREE.Group();
  const { labyrinthStoneMat, wroughtIronMat, brassMat } = mats;

  // Massive Octagonal Fortified Keep Base
  const keep = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 15.2, 24, 12), labyrinthStoneMat);
  keep.position.y = 12;
  keep.castShadow = true;
  keep.receiveShadow = true;
  tower.add(keep);

  // 8 Towering Gothic Flying Buttress Piers with Spiked Pinnacles
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 44, 3.2), labyrinthStoneMat);
    pier.position.set(Math.cos(a) * 12.4, 22, Math.sin(a) * 12.4);
    pier.rotation.y = -a;
    pier.castShadow = true;
    tower.add(pier);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(1.4, 6.2, 4), wroughtIronMat);
    tip.position.set(Math.cos(a) * 12.4, 47.0, Math.sin(a) * 12.4);
    tip.rotation.y = -a + Math.PI / 4;
    tower.add(tip);
  }

  // Upper Citadel Tier + Stepped Battlement Gallery + Gothic Spire
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 11.4, 28, 12), labyrinthStoneMat);
  upper.position.y = 37;
  tower.add(upper);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(9.4, 26, 12), wroughtIronMat);
  spire.position.y = 64;
  tower.add(spire);

  // Burnished Bronze & Subtle Glowing Boss Seal Rings
  const brassBand = new THREE.Mesh(new THREE.TorusGeometry(12.2, 0.42, 10, 48), brassMat);
  brassBand.rotation.x = Math.PI / 2;
  brassBand.position.y = 24.2;
  tower.add(brassBand);

  // Fortified Gothic Gatehouse flanking the Bronze Boss Door
  const gatehouse = new THREE.Mesh(new THREE.BoxGeometry(10.5, 11.5, 5.2), labyrinthStoneMat);
  gatehouse.position.set(0, 5.75, -13.2);
  gatehouse.castShadow = true;
  tower.add(gatehouse);

  const doorLeaves = new THREE.Mesh(new THREE.BoxGeometry(5.6, 7.6, 0.8), brassMat);
  doorLeaves.position.set(0, 3.8, -15.7);
  tower.add(doorLeaves);

  // Subtle Crimson Boss Gate Arch Glow (refined gothic arch instead of floating pink circle)
  const archRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.9, 0.14, 10, 32, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xff5a6e })
  );
  archRing.position.set(0, 4.6, -16.15);
  tower.add(archRing);

  return tower;
}
