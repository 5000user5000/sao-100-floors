/**
 * SAO 100 Floors — Floor 059: Breezy Plateau Grass, Wildflowers, Organic Trees & Canyon Outpost
 * Adopts Floor 001's 7-vertex tapered curved GPU grass shader (with player foot-parting & SSS),
 * 5-petal canvas wildflowers (makePetalFlowerTexture), and organic forked-branch oak/elm trees!
 */

import * as THREE from 'three';
import {
  buildOrganicOakTree,
  buildMossyBoulder,
  makePetalFlowerTexture
} from '../floor-001/town-assets.js';
import { bakeStatic, joinInstanced } from './danac-batch.js';
import { KITE, OUTPOST, PATHS, ROAD_HALF, onPath } from './danac-outside.js';

export function buildDanacNature(scene, mats, pbr, terrainHeight, initialMood, plan, walkHeight) {
  const { matStone, matWood, matRoof, matColdsteel, matSail } = pbr;

  // =========================================================================
  // 1. 55,000 SLENDER 7-VERTEX CURVED GPU GRASS BLADES (Floor 001 Craft Spec)
  // =========================================================================
  const baseGeo = new THREE.BufferGeometry();
  const bladeVerts = new Float32Array([
    -0.032, 0.00, 0.00,   0.032, 0.00, 0.00,
    -0.024, 0.22, 0.02,   0.024, 0.22, 0.02,
    -0.014, 0.46, 0.07,   0.014, 0.46, 0.07,
     0.000, 0.68, 0.16
  ]);
  const bladeUvs = new Float32Array([
    0, 0,    1, 0,
    0, 0.35, 1, 0.35,
    0, 0.72, 1, 0.72,
    0.5, 1.0
  ]);
  baseGeo.setAttribute('position', new THREE.BufferAttribute(bladeVerts, 3));
  baseGeo.setAttribute('uv', new THREE.BufferAttribute(bladeUvs, 2));
  baseGeo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);

  const GRASS_COUNT = 55000;
  const offsets = new Float32Array(GRASS_COUNT * 3);
  const scales = new Float32Array(GRASS_COUNT);
  const rots = new Float32Array(GRASS_COUNT);
  const tints = new Float32Array(GRASS_COUNT);

  let placed = 0, attempts = 0;
  while (placed < GRASS_COUNT && attempts < GRASS_COUNT * 3) {
    attempts++;
    // Dense meadow across southern Breezy Plateau (z: 34..134) + scattered verges east/west of town
    let x, z;
    if (Math.random() < 0.82) {
      z = 34.0 + Math.pow(Math.random(), 0.88) * 102.0;
      x = (Math.random() - 0.5) * 184.0;
      // Keep clear of the south walking path leading out of South Gate
      if (Math.abs(x) < 3.6 && z < 46) continue;
    } else {
      z = -24 + Math.random() * 62;
      x = (Math.random() < 0.5 ? -1 : 1) * (46 + Math.random() * 44);
      // Keep clear of west canyon road
      if (x < 0 && Math.abs(z - 4) < 5.2 && x > -76) continue;
    }
    if (plan.covered(x, z) || onPath(x, z) || Math.hypot(x - OUTPOST.x, z - OUTPOST.z) < 5.5) continue;
    const y = terrainHeight(x, z);
    offsets[placed * 3] = x;
    offsets[placed * 3 + 1] = y - 0.02;
    offsets[placed * 3 + 2] = z;
    scales[placed] = 0.56 + Math.random() * 0.82;
    rots[placed] = Math.random() * Math.PI * 2;
    tints[placed] = Math.random();
    placed++;
  }

  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.attributes.position = baseGeo.attributes.position;
  instGeo.attributes.uv = baseGeo.attributes.uv;
  instGeo.instanceCount = placed;
  instGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  instGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
  instGeo.setAttribute('aRot', new THREE.InstancedBufferAttribute(rots, 1));
  instGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 1));

  const grassUniforms = {
    uTime: { value: 0 },
    uWind: { value: 1.0 },
    uPlayerPos: { value: new THREE.Vector3(0, 0, 4) },
    uSunDir: { value: new THREE.Vector3(...initialMood.sunPos).normalize() },
    uFogColor: { value: new THREE.Color(initialMood.fog) },
    uFogDensity: { value: initialMood.fogDensity },
    uSssColor: { value: new THREE.Color(0x9be868) },
    uDay: { value: 1 } // the grass is not lit by the scene: 1 = daylight, near 0 = night
  };

  const grassMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: grassUniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute float aScale;
      attribute float aRot;
      attribute float aTint;
      uniform float uTime;
      uniform float uWind;
      uniform vec3 uPlayerPos;
      varying float vHeight;
      varying float vWave;
      varying float vTint;
      varying float vDist;
      varying vec3 vWorldPos;

      void main() {
        vHeight = uv.y;
        vTint = aTint;
        float c = cos(aRot), s = sin(aRot);
        vec3 local = vec3(position.x * c - position.z * s, position.y * aScale, position.x * s + position.z * c);

        // WSW Highland Wind Waves
        float spd = 1.8 + uWind * 0.65;
        float wave1 = sin(aOffset.x * 0.085 - aOffset.z * 0.045 - uTime * spd);
        float wave2 = cos(aOffset.x * 0.19 + aOffset.z * 0.14 + uTime * (spd * 1.35)) * 0.42;
        float gust = (wave1 + wave2) * 0.5;
        vWave = gust;

        float bend = vHeight * vHeight;
        local.x += (0.22 + gust * 0.30) * bend * aScale * uWind;
        local.z -= (0.10 + gust * 0.14) * bend * aScale * uWind;

        // Real-Time Player Foot-Parting / Trample Bend
        vec2 toBlade = aOffset.xz - uPlayerPos.xz;
        float pDist = length(toBlade);
        float push = smoothstep(2.0, 0.2, pDist) * bend;
        if (pDist > 0.001) {
          vec2 dir = toBlade / pDist;
          local.x += dir.x * push * 0.85;
          local.z += dir.y * push * 0.85;
          local.y *= (1.0 - push * 0.45);
        }

        vec3 wp = aOffset + local;
        vWorldPos = wp;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSssColor;
      uniform float uDay;
      varying float vHeight;
      varying float vWave;
      varying float vTint;
      varying float vDist;
      varying vec3 vWorldPos;

      void main() {
        // Deep root AO -> velvety highland emerald -> sunlit golden-green blade tip
        vec3 rootCol = vec3(0.012, 0.040, 0.014);
        vec3 midCol  = mix(vec3(0.032, 0.145, 0.036), vec3(0.064, 0.195, 0.034), vTint);
        vec3 tipCol  = mix(vec3(0.125, 0.305, 0.055), vec3(0.235, 0.385, 0.080), vTint);

        vec3 col = mix(rootCol, midCol, smoothstep(0.0, 0.50, vHeight));
        col = mix(col, tipCol, smoothstep(0.45, 1.0, vHeight));
        col *= 0.70 + 0.50 * (vWave * 0.5 + 0.5) * vHeight;

        // Sun-backlit Subsurface Scattering
        vec3 V = normalize(cameraPosition - vWorldPos);
        float backLight = pow(max(dot(-V, normalize(uSunDir)), 0.0), 3.0);
        col += uSssColor * backLight * vHeight * 0.44;

        col *= uDay;

        float fogFactor = 1.0 - exp(-pow(vDist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor * 0.82, 0.0, 0.82));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const grassMesh = new THREE.Mesh(instGeo, grassMat);
  grassMesh.frustumCulled = false;
  scene.add(grassMesh);

  // =========================================================================
  // 2. SAO FLOOR 59 HERBACEOUS FLORA: CLOVER, DANDELION, CHAMOMILE & RYE FIELD
  // =========================================================================
  // 2a. Procedural Crisp Textures for White Clover & Golden Dandelion Heads
  function makeHerbTexture(kind) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    if (kind === 'clover') {
      // Soft clustered white clover pom-pom with subtle pale-green base
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + (i % 3) * 0.2;
        const rad = 12 + (i % 3) * 11;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(248, 249, 240, 0.96)' : 'rgba(228, 236, 218, 0.92)';
        ctx.beginPath();
        ctx.ellipse(64 + Math.cos(ang) * rad, 60 + Math.sin(ang) * rad * 0.85, 11, 7, ang, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 255, 248, 0.98)';
      ctx.beginPath();
      ctx.arc(64, 56, 18, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Dandelion golden-yellow ray florets
      for (let i = 0; i < 28; i++) {
        const ang = (i / 28) * Math.PI * 2;
        ctx.save();
        ctx.translate(64, 64);
        ctx.rotate(ang);
        ctx.fillStyle = i % 2 === 0 ? '#f6c828' : '#e5a812';
        ctx.fillRect(6, -3.2, 42, 6.4);
        ctx.restore();
      }
      ctx.fillStyle = '#d48b08';
      ctx.beginPath();
      ctx.arc(64, 64, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function scatterHerbs(count, tex, size, colors, zMin, zMax, xSpread, yLift) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    let p = 0;
    for (let i = 0; i < count * 2 && p < count; i++) {
      const z = zMin + Math.random() * (zMax - zMin);
      const x = (Math.random() - 0.5) * xSpread;
      if ((Math.abs(x) < 3.8 && z < 46) || onPath(x, z)) continue;
      const y = terrainHeight(x, z) + yLift + Math.random() * 0.22;
      pos[p * 3] = x; pos[p * 3 + 1] = y; pos[p * 3 + 2] = z;
      const c = colors[p % colors.length];
      col[p * 3] = c[0]; col[p * 3 + 1] = c[1]; col[p * 3 + 2] = c[2];
      p++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, p * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, p * 3), 3));
    const m = new THREE.PointsMaterial({
      map: tex, size, vertexColors: true, transparent: true, alphaTest: 0.42, opacity: 0.96
    });
    m.userData.daylit = true; // unlit: danac-world.js dims it at night
    scene.add(new THREE.Points(g, m));
  }

  // White Clover (白三葉草) across the sunny April plateau & Quiet Elm slope
  scatterHerbs(4500, makeHerbTexture('clover'), 0.30, [[0.97, 0.98, 0.92], [0.92, 0.95, 0.88]], 36, 128, 152, 0.22);
  // April Dandelions (四月蒲公英) scattered naturally in bright golden patches
  scatterHerbs(2600, makeHerbTexture('dandelion'), 0.34, [[1.0, 0.95, 0.72], [0.98, 0.88, 0.52]], 38, 130, 146, 0.30);
  // Wild Highland Chamomile (高原洋甘菊 — delicate white daisy-like herbs)
  scatterHerbs(2400, makePetalFlowerTexture(), 0.32, [[0.98, 0.97, 0.90], [0.96, 0.93, 0.78]], 36, 126, 144, 0.36);

  // 2b. Golden Highland Rye / Wheat Patches beside Danac's Windmills (8,000 tapered stalks)
  const RYE_COUNT = 8000;
  const ryeOffsets = new Float32Array(RYE_COUNT * 3);
  const ryeScales = new Float32Array(RYE_COUNT);
  const ryeRots = new Float32Array(RYE_COUNT);
  const ryeTints = new Float32Array(RYE_COUNT);
  let rp = 0;
  const ryePlots = [
    { cx: 160, cz: -30, wx: 42, wz: 70 },
    { cx: -86, cz: -60, wx: 16, wz: 44 }
  ];
  while (rp < RYE_COUNT) {
    const plot = ryePlots[rp % ryePlots.length];
    const rx = plot.cx + (Math.random() - 0.5) * plot.wx;
    const rz = plot.cz + (Math.random() - 0.5) * plot.wz;
    ryeOffsets[rp * 3] = rx;
    ryeOffsets[rp * 3 + 1] = terrainHeight(rx, rz) - 0.02;
    ryeOffsets[rp * 3 + 2] = rz;
    ryeScales[rp] = 1.15 + Math.random() * 0.55;
    ryeRots[rp] = Math.random() * Math.PI * 2;
    ryeTints[rp] = Math.random();
    rp++;
  }
  const ryeGeo = new THREE.InstancedBufferGeometry();
  ryeGeo.index = baseGeo.index;
  ryeGeo.attributes.position = baseGeo.attributes.position;
  ryeGeo.attributes.uv = baseGeo.attributes.uv;
  ryeGeo.instanceCount = rp;
  ryeGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(ryeOffsets, 3));
  ryeGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(ryeScales, 1));
  ryeGeo.setAttribute('aRot', new THREE.InstancedBufferAttribute(ryeRots, 1));
  ryeGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(ryeTints, 1));

  const ryeMat = grassMat.clone();
  ryeMat.uniforms = grassUniforms;
  ryeMat.fragmentShader = ryeMat.fragmentShader
    .replace('vec3(0.012, 0.040, 0.014)', 'vec3(0.08, 0.07, 0.02)')
    .replace('vec3(0.032, 0.145, 0.036)', 'vec3(0.32, 0.27, 0.08)')
    .replace('vec3(0.064, 0.195, 0.034)', 'vec3(0.42, 0.34, 0.10)')
    .replace('vec3(0.125, 0.305, 0.055)', 'vec3(0.68, 0.54, 0.18)')
    .replace('vec3(0.235, 0.385, 0.080)', 'vec3(0.82, 0.68, 0.26)');
  const ryeMesh = new THREE.Mesh(ryeGeo, ryeMat);
  ryeMesh.frustumCulled = false;
  scene.add(ryeMesh);

  // Everything here stands still and is baked below into one mesh per material
  const still = new THREE.Group();
  // =========================================================================
  // 3. GIANT QUIET ELM TREE (Canon Anchor) + 22 ORGANIC TREES & BOULDERS
  // =========================================================================
  {
    const ex = 6, ez = 86;
    const ey = terrainHeight(ex, ez);
    const elm = buildOrganicOakTree(mats, 59);
    elm.position.set(ex, ey - 0.15, ez);
    elm.scale.setScalar(1.52);
    still.add(elm);

    // Leeward Stone Bench & Tea Kettle beside the Quiet Elm Tree
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 0.85), matStone);
    bench.position.set(ex + 2.8, ey + 0.28, ez - 2.0);
    bench.rotation.y = -0.35;
    bench.castShadow = true;
    still.add(bench);
  }

  const treeSpots = [
    [-16, 44, 1.05], [16, 46, 0.95], [-28, 56, 1.15], [26, 58, 1.1],
    [-40, 68, 1.0],  [38, 72, 1.2],  [-22, 82, 0.92], [30, 90, 1.08],
    [-52, 88, 1.18], [50, 96, 1.02], [-14, 108, 1.12],[22, 114, 0.98],
    [-36, 118, 1.22],[44, 120, 1.05],[-62, 52, 0.95], [58, 54, 1.1],
    [-46, 26, 0.88], [48, 28, 0.92], [-60, -14, 1.0], [56, -12, 1.05],
    [-34, -76, 0.9], [36, -74, 0.95]
  ];
  // Trees in yards and at corners of the new quarters
  [[44, -8], [80, 21], [104, 8.5], [62, -47], [99, -47], [36, -68], [64, -78], [140, 10], [146, -20], [-34, -74], [-22, -60], [-52, -78], [30, 40], [70, 42], [104, 40]]
    .forEach(([x, z]) => treeSpots.push([x, z, 0.8]));
  treeSpots.filter(([x, z]) => !plan.covered(x, z, 1.2)).forEach(([tx, tz, sc], idx) => {
    const tr = buildOrganicOakTree(mats, idx + 11);
    tr.position.set(tx, terrainHeight(tx, tz) - 0.1, tz);
    tr.scale.setScalar(sc);
    still.add(tr);
  });

  const boulderSpots = [
    [-10, 48, 1.1], [12, 54, 0.9], [-24, 68, 1.4], [20, 74, 1.2],
    [-13, 103, 0.85], [16, 98, 1.3], [-48, 42, 1.5], [46, 40, 1.2],
    [-64, 84, 1.8], [-88, 50, 2.0], [-92, 30, 2.2], [-82, -12, 2.4]
  ];
  boulderSpots.forEach(([bx, bz, sc], idx) => {
    const b = buildMossyBoulder(mats, idx + 5);
    b.position.set(bx, terrainHeight(bx, bz) - 0.15, bz);
    b.scale.setScalar(sc);
    still.add(b);
  });

  // Rustic wooden fence lining the edge of the South Gate path
  for (const side of [-1, 1]) {
    for (let fz = 35; fz <= 52; fz += 3.5) {
      const fx = side * 4.4;
      const fy = terrainHeight(fx, fz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 6), matWood);
      post.position.set(fx, fy + 0.55, fz);
      post.castShadow = true;
      still.add(post);
      if (fz < 52) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 3.6), matWood);
        rail.position.set(fx, fy + 0.85, fz + 1.75);
        still.add(rail);
      }
    }
  }

  // =========================================================================
  // 4. SOREN'S KITEWATCH OUTPOST + KITE, FOOTPATHS (the canyon's mouth: danac-world.js)
  // =========================================================================
  const outpostGroup = new THREE.Group();
  outpostGroup.position.set(OUTPOST.x, terrainHeight(OUTPOST.x, OUTPOST.z) - 0.3, OUTPOST.z);
  const opBase = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.2, 6.5), matStone);
  opBase.position.y = 2.1;
  opBase.castShadow = true;
  opBase.receiveShadow = true;
  const opDeck = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.45, 7.6), matWood);
  opDeck.position.y = 4.4;
  const opRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3.2, 4), matRoof);
  opRoof.rotation.y = Math.PI / 4;
  opRoof.position.y = 8.4;
  for (const px of [-3.2, 3.2]) {
    for (const pz of [-3.2, 3.2]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.8, 6), matWood);
      p.position.set(px, 5.8, pz);
      outpostGroup.add(p);
    }
  }
  outpostGroup.add(opBase, opDeck, opRoof);
  still.add(outpostGroup);

  // Roads of trodden yellow earth, soft at the edges
  const earth = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  PATHS.forEach((course, n) => {
    const p = [], c = [], index = [], line = course.flatMap((a, i) => { const b = course[i + 1]; if (!b) return [a]; const m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8)); return Array.from({ length: m }, (_, k) => [a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]); }); // short pieces, so that it follows the ground
    line.forEach(([x, z], i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d, nz = (b[0] - a[0]) / d, end = i === 0 || i === line.length - 1 ? 0 : 1;
      [-1.35, -0.8, 0, 0.8, 1.35].forEach((o, k) => { const w = o * ROAD_HALF[n] * (1 + 0.14 * Math.sin(i * 1.7 + n)), px = x + nx * w, pz = z + nz * w; p.push(px, walkHeight(px, pz), pz); const worn = 0.88 + 0.2 * Math.abs(Math.sin(i * 2.3 + k * 1.9)); c.push(0.4 * worn, 0.245 * worn, 0.075 * worn, k % 4 ? 0.96 * end : 0); });
      if (i) for (let k = 0; k < 4; k++) { const o = (i - 1) * 5 + k; index.push(o, o + 1, o + 5, o + 1, o + 6, o + 5); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(index); g.computeVertexNormals();
    const path = new THREE.Mesh(g, earth); path.receiveShadow = true; scene.add(path);
  });

  scene.add(still);
  bakeStatic(still);
  joinInstanced(still);

  // Soren's Wind-Kite tethered above Kitewatch Outpost
  const kiteGroup = new THREE.Group();
  kiteGroup.position.set(KITE.x, 18, KITE.z);
  const kiteBody = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), matSail);
  kiteBody.scale.set(1.2, 0.12, 1.6);
  kiteBody.rotation.z = -0.35;
  kiteGroup.add(kiteBody);
  scene.add(kiteGroup);

  // =========================================================================
  // 5. CIRCLING SHEAR-WING HAWKS & WINDBORNE LEAF PARTICLES
  // =========================================================================
  const hawks = [];
  const hawkMat = new THREE.MeshStandardMaterial({ color: 0x454e58, roughness: 0.8, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const hg = new THREE.Group();
    const wL = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.45), hawkMat);
    wL.position.x = -0.7;
    const wR = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.45), hawkMat);
    wR.position.x = 0.7;
    hg.add(wL, wR);
    scene.add(hg);
    hawks.push({
      group: hg, wL, wR,
      cx: (i % 2 === 0 ? -40 : 20) + (i - 3) * 14,
      cz: 40 + i * 12,
      radius: 26 + i * 6,
      alt: 24 + i * 3.5,
      speed: 0.22 + i * 0.03,
      phase: i * 1.1
    });
  }

  const P_COUNT = 280;
  const pGeo = new THREE.BufferGeometry();
  const pArr = new Float32Array(P_COUNT * 3);
  for (let i = 0; i < P_COUNT; i++) {
    pArr[i * 3]     = (Math.random() - 0.5) * 190;
    pArr[i * 3 + 1] = 1.2 + Math.random() * 28;
    pArr[i * 3 + 2] = (Math.random() - 0.5) * 190;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
  // Drifting April Dandelion Fluff (蒲公英白色絨毛隨 WSW 春風飄散)
  const pMat = new THREE.PointsMaterial({ color: 0xfafbf5, size: 0.30, transparent: true, opacity: 0.78 });
  pMat.userData.daylit = true;
  const windParticles = new THREE.Points(pGeo, pMat);
  scene.add(windParticles);

  return {
    grassUniforms,
    update(dt, t, windSpeed, windFactor, playerPos) {
      grassUniforms.uTime.value = t;
      grassUniforms.uWind.value = windFactor;
      grassUniforms.uPlayerPos.value.copy(playerPos);

      // Animate kite bobbing in the WSW wind
      kiteGroup.position.y = 18 + Math.sin(t * 2.1) * 1.1;
      kiteGroup.position.x = KITE.x + Math.cos(t * 1.3) * 0.9 * windFactor;
      kiteGroup.rotation.z = -0.35 + Math.sin(t * 3.2) * 0.14;

      // Animate circling Shear-Wing Hawks
      for (const h of hawks) {
        const ang = t * h.speed + h.phase;
        h.group.position.set(h.cx + Math.cos(ang) * h.radius, h.alt + Math.sin(t * 0.9 + h.phase) * 1.4, h.cz + Math.sin(ang) * h.radius);
        h.group.rotation.y = -ang;
        const flap = Math.sin(t * 4.5 + h.phase) * 0.28;
        h.wL.rotation.z = flap;
        h.wR.rotation.z = -flap;
      }

      // Windborne leaves/pollen
      const pa = windParticles.geometry.attributes.position.array;
      for (let i = 0; i < P_COUNT; i++) {
        pa[i * 3]     += dt * windSpeed * 1.1;
        pa[i * 3 + 2] -= dt * windSpeed * 0.45;
        if (pa[i * 3] > 95) pa[i * 3] = -95;
        if (pa[i * 3 + 2] < -95) pa[i * 3 + 2] = 95;
      }
      windParticles.geometry.attributes.position.needsUpdate = true;
    }
  };
}
