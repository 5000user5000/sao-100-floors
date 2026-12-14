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

export function buildDanacNature(scene, mats, pbr, terrainHeight, initialMood) {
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
      x = (Math.random() - 0.5) * 164.0;
      // Keep clear of the south walking path leading out of South Gate
      if (Math.abs(x) < 3.6 && z < 46) continue;
    } else {
      z = -24 + Math.random() * 62;
      x = (Math.random() < 0.5 ? -1 : 1) * (46 + Math.random() * 44);
      // Keep clear of west canyon road
      if (x < 0 && Math.abs(z - 4) < 5.2) continue;
    }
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
    uSssColor: { value: new THREE.Color(0x9be868) }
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
  // 2. 8,000 CRISP 5-PETAL WILDFLOWERS (makePetalFlowerTexture from Floor 001)
  // =========================================================================
  const fCount = 8000;
  const fPos = new Float32Array(fCount * 3);
  const fCol = new Float32Array(fCount * 3);
  const palette = [
    [0.96, 0.94, 0.82], // Highland white daisy
    [0.98, 0.80, 0.22], // Golden buttercup
    [0.54, 0.78, 0.98], // Sky-blue alpine blossom
    [0.95, 0.72, 0.78]  // Soft pale spring rose
  ];
  let fp = 0;
  for (let i = 0; i < fCount * 2 && fp < fCount; i++) {
    const z = 36 + Math.random() * 94;
    const x = (Math.random() - 0.5) * 148;
    if (Math.abs(x) < 3.8 && z < 46) continue;
    const y = terrainHeight(x, z) + 0.34 + Math.random() * 0.24;
    fPos[fp * 3] = x;
    fPos[fp * 3 + 1] = y;
    fPos[fp * 3 + 2] = z;
    const c = palette[fp % palette.length];
    fCol[fp * 3] = c[0]; fCol[fp * 3 + 1] = c[1]; fCol[fp * 3 + 2] = c[2];
    fp++;
  }
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(fPos.subarray(0, fp * 3), 3));
  fGeo.setAttribute('color', new THREE.BufferAttribute(fCol.subarray(0, fp * 3), 3));
  const fMat = new THREE.PointsMaterial({
    map: makePetalFlowerTexture(),
    size: 0.36,
    vertexColors: true,
    transparent: true,
    alphaTest: 0.42,
    opacity: 0.96
  });
  scene.add(new THREE.Points(fGeo, fMat));

  // =========================================================================
  // 3. GIANT QUIET ELM TREE (Canon Anchor) + 22 ORGANIC TREES & BOULDERS
  // =========================================================================
  {
    const ex = 6, ez = 86;
    const ey = terrainHeight(ex, ez);
    const elm = buildOrganicOakTree(mats, 59);
    elm.position.set(ex, ey - 0.15, ez);
    elm.scale.setScalar(1.52);
    scene.add(elm);

    // Leeward Stone Bench & Tea Kettle beside the Quiet Elm Tree
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 0.85), matStone);
    bench.position.set(ex + 2.8, ey + 0.28, ez - 2.0);
    bench.rotation.y = -0.35;
    bench.castShadow = true;
    scene.add(bench);
  }

  const treeSpots = [
    [-16, 44, 1.05], [16, 46, 0.95], [-28, 56, 1.15], [26, 58, 1.1],
    [-40, 68, 1.0],  [38, 72, 1.2],  [-22, 82, 0.92], [30, 90, 1.08],
    [-52, 88, 1.18], [50, 96, 1.02], [-14, 108, 1.12],[22, 114, 0.98],
    [-36, 118, 1.22],[44, 120, 1.05],[-62, 52, 0.95], [58, 54, 1.1],
    [-46, 26, 0.88], [48, 28, 0.92], [-60, -14, 1.0], [56, -12, 1.05],
    [-34, -76, 0.9], [36, -74, 0.95]
  ];
  treeSpots.forEach(([tx, tz, sc], idx) => {
    const tr = buildOrganicOakTree(mats, idx + 11);
    tr.position.set(tx, terrainHeight(tx, tz) - 0.1, tz);
    tr.scale.setScalar(sc);
    scene.add(tr);
  });

  const boulderSpots = [
    [-10, 48, 1.1], [12, 54, 0.9], [-24, 68, 1.4], [20, 74, 1.2],
    [-8, 92, 0.85], [16, 98, 1.3], [-48, 42, 1.5], [46, 40, 1.2],
    [-64, 16, 1.8], [-68, -6, 2.0], [-74, 24, 2.2], [-82, -12, 2.4]
  ];
  boulderSpots.forEach(([bx, bz, sc], idx) => {
    const b = buildMossyBoulder(mats, idx + 5);
    b.position.set(bx, terrainHeight(bx, bz) - 0.15, bz);
    b.scale.setScalar(sc);
    scene.add(b);
  });

  // Rustic wooden fence lining the edge of the South Gate path
  for (const side of [-1, 1]) {
    for (let fz = 35; fz <= 52; fz += 3.5) {
      const fx = side * 4.4;
      const fy = terrainHeight(fx, fz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 6), matWood);
      post.position.set(fx, fy + 0.55, fz);
      post.castShadow = true;
      scene.add(post);
      if (fz < 52) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 3.6), matWood);
        rail.position.set(fx, fy + 0.85, fz + 1.75);
        scene.add(rail);
      }
    }
  }

  // =========================================================================
  // 4. WESTERN SHEAR-WIND CANYON CLIFFS & SOREN'S KITEWATCH OUTPOST + KITE
  // =========================================================================
  const outpostGroup = new THREE.Group();
  outpostGroup.position.set(-72, 0, 4);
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
  scene.add(outpostGroup);

  // Shear-Wind Canyon dramatic obsidian-tinted rock spires behind the outpost
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.78, metalness: 0.18 });
  for (const [rx, rz, rh, rr] of [[-96, -16, 28, 12], [-104, 10, 34, 14], [-94, 30, 24, 10], [-112, -2, 40, 16]]) {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(rr, rh, 7), rockMat);
    spire.position.set(rx, rh * 0.45, rz);
    spire.castShadow = true;
    scene.add(spire);
  }

  // Soren's Wind-Kite tethered above Kitewatch Outpost
  const kiteGroup = new THREE.Group();
  kiteGroup.position.set(-64, 16, 1);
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
  const pMat = new THREE.PointsMaterial({ color: 0xeaf4e6, size: 0.26, transparent: true, opacity: 0.65 });
  const windParticles = new THREE.Points(pGeo, pMat);
  scene.add(windParticles);

  return {
    grassUniforms,
    update(dt, t, windSpeed, windFactor, playerPos) {
      grassUniforms.uTime.value = t;
      grassUniforms.uWind.value = windFactor;
      grassUniforms.uPlayerPos.value.copy(playerPos);

      // Animate kite bobbing in the WSW wind
      kiteGroup.position.y = 16 + Math.sin(t * 2.1) * 1.1;
      kiteGroup.position.x = -64 + Math.cos(t * 1.3) * 0.9 * windFactor;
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
