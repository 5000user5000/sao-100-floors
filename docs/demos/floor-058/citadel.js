// Detailed architectural citadel: Classical colonnade auction hall, openwork bell tower with pendulum & gears,
// carved causeway railings, dynamic braziers, tide gauge pillars, lighthouse with rotating beam, and upper steel truss.
export function buildGlassTideCitadel({ T, scene, box, cyl, ball, twilight, textures }) {
  const WHITE_STONE = 0xebe7df; // Strict albedo cap <= #EBE7DF
  const WARM_STONE = 0xd8d2c7;
  const SALT_STONE = 0xa8acb2;
  const STEEL_DARK = 0x2a3642;
  const BRONZE = 0x5d4b37;
  const BRASS = 0xc9a96e;

  const { noiseField, stoneNormal, stoneRoughness, clockFaceTex, stainedGlassTex } = textures;

  const brazierCenters = [
    new T.Vector3(-4.2, 0.9, 14.0),
    new T.Vector3(4.2, 0.9, 14.0),
    new T.Vector3(-4.2, 0.9, 2.0),
    new T.Vector3(4.2, 0.9, 2.0),
    new T.Vector3(12.4, 0.9, -8.0),
    new T.Vector3(-8.5, 0.9, -14.0),
  ];

  // World-space triplanar + weathering + 0.02m-1.2m salt wetness + brazier warmPool
  const stoneMat = new T.MeshStandardMaterial({
    vertexColors: true,
    normalMap: stoneNormal,
    normalScale: new T.Vector2(0.75, 0.75),
    roughnessMap: stoneRoughness,
    roughness: 0.85,
    metalness: 0.04,
    side: T.DoubleSide,
  });

  stoneMat.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = { value: noiseField };
    sh.uniforms.uEvening = twilight;
    sh.uniforms.uBraziers = { value: brazierCenters };

    sh.vertexShader =
      'varying vec3 vWorldPos;\nvarying vec3 vWorldNorm;\n' +
      sh.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * normal);`
      );

    sh.fragmentShader =
      'varying vec3 vWorldPos;\nvarying vec3 vWorldNorm;\nuniform sampler2D uNoise;\nuniform float uEvening;\nuniform vec3 uBraziers[6];\n' +
      sh.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // Triplanar world-space weathering (eliminates tile repetition)
          vec2 uvX = vWorldPos.zy * 0.075;
          vec2 uvY = vWorldPos.xz * 0.075;
          vec2 uvZ = vWorldPos.xy * 0.075;
          vec3 blend = abs(vWorldNorm);
          blend /= (blend.x + blend.y + blend.z + 0.0001);
          vec3 wNoise = texture2D(uNoise, uvX).rgb * blend.x
                      + texture2D(uNoise, uvY).rgb * blend.y
                      + texture2D(uNoise, uvZ).rgb * blend.z;
          // Brick seam variation & sea-wind erosion
          diffuseColor.rgb *= clamp(0.88 + 0.24 * (wNoise.r - 0.5), 0.78, 1.04);
          // 0.02m - 1.20m high-salt wet dark band + white salt-frost rim
          float wetBand = 1.0 - smoothstep(0.02, 1.20, vWorldPos.y);
          float frostRim = smoothstep(0.85, 1.05, vWorldPos.y) * (1.0 - smoothstep(1.05, 1.32, vWorldPos.y)) * wNoise.g;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.45, 0.49), wetBand * (0.58 + 0.22 * wNoise.g));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.87, 0.88), frostRim * 0.55);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          float wetR = 1.0 - smoothstep(0.02, 1.20, vWorldPos.y);
          roughnessFactor = mix(roughnessFactor, 0.22, wetR * 0.75);`
        )
        .replace(
          '#include <opaque_fragment>',
          `float warmPool = 0.0;
          for (int i = 0; i < 6; i++) {
            float d = length(vWorldPos - uBraziers[i]);
            warmPool += exp(-d * 0.22);
          }
          outgoingLight += vec3(1.0, 0.56, 0.18) * warmPool * (0.28 + 0.75 * uEvening);
          #include <opaque_fragment>`
        );
  };

  let positions = [];
  let normals = [];
  let uvs = [];
  let colors = [];
  let indices = [];
  const rgb = new T.Color();

  function pushTriQuad(a, b, c, d, norm, tint, shade, uScale = 1, vScale = 1) {
    const n = positions.length / 3;
    rgb.set(tint);
    const pts = [a, b, c, d];
    const qUvs = [
      [0, 0],
      [uScale, 0],
      [uScale, vScale],
      [0, vScale],
    ];
    for (let i = 0; i < 4; i++) {
      positions.push(pts[i].x, pts[i].y, pts[i].z);
      normals.push(norm.x, norm.y, norm.z);
      uvs.push(qUvs[i][0], qUvs[i][1]);
      colors.push(rgb.r * shade, rgb.g * shade, rgb.b * shade);
    }
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }

  function block(x, y, z, w, h, d, tint) {
    const pt = (a, b, k) => new T.Vector3(x + (a * w) / 2, y + (b * h) / 2, z + (k * d) / 2);
    for (const s of [-1, 1]) {
      pushTriQuad(pt(s, -1, -1), pt(s, -1, 1), pt(s, 1, 1), pt(s, 1, -1), new T.Vector3(s, 0, 0), tint, 0.92, d * 0.25, h * 0.25);
      pushTriQuad(pt(-1, s, -1), pt(1, s, -1), pt(1, s, 1), pt(-1, s, 1), new T.Vector3(0, s, 0), tint, s > 0 ? 1.0 : 0.72, w * 0.25, d * 0.25);
      pushTriQuad(pt(-1, -1, s), pt(1, -1, s), pt(1, 1, s), pt(-1, 1, s), new T.Vector3(0, 0, s), tint, 0.88, w * 0.25, h * 0.25);
    }
  }

  // Collision data for solid sliding & step climbing
  const boxColliders = [];
  const addSolid = (x, z, w, d) => boxColliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

  // 1. Multi-tier Central Citadel Plaza + Stepped Apron
  block(0, -0.45, 0, 58, 0.9, 58, WHITE_STONE);
  block(0, 0.08, -14, 34, 0.25, 26, WARM_STONE); // Raised inner temple terrace

  // 2. Elevated White-Stone Causeway + West-Reef Outpost
  block(0, -0.25, 25, 6.4, 0.5, 24, WHITE_STONE);
  block(-74, -0.25, 0, 74, 0.5, 6.2, WHITE_STONE);
  block(-128, -0.2, 0, 24, 0.6, 24, SALT_STONE);

  // West-Reef Stone Pillar Colonnade
  for (const [px, pz] of [[-136, -9], [-120, -9], [-136, 9], [-120, 9]]) {
    block(px, 4.2, pz, 1.6, 8.4, 1.6, WARM_STONE);
    block(px, 8.6, pz, 2.2, 0.6, 2.2, WHITE_STONE);
    addSolid(px, pz, 1.8, 1.8);
  }

  // 3. Detailed Central Openwork Bell Tower (at X: 0, Z: -20)
  // 4 corner buttress piers leaving center hollow for pendulum & valve altar
  for (const sx of [-4.2, 4.2]) {
    for (const sz of [-4.2, 4.2]) {
      block(sx, 8.5, -20 + sz, 2.1, 17, 2.1, WARM_STONE);
      block(sx, 0.7, -20 + sz, 2.7, 1.4, 2.7, SALT_STONE);
      addSolid(sx, -20 + sz, 2.3, 2.3);
    }
  }
  // Upper belfry arch beams & tiered spire
  block(0, 17.5, -20, 11.4, 1.6, 11.4, WHITE_STONE);
  block(0, 21.8, -20, 8.2, 7.0, 8.2, WARM_STONE);
  block(0, 26.2, -20, 9.2, 1.1, 9.2, WHITE_STONE);
  block(0, 29.5, -20, 5.0, 5.6, 5.0, WHITE_STONE);

  // Dominic's Stone-Step Workshop at Bell-Tower base (X: 12.4, Z: -8.0)
  block(12.4, 1.3, -10.8, 5.4, 2.6, 1.4, WARM_STONE);
  block(12.4, 2.8, -9.8, 5.8, 0.4, 3.6, WHITE_STONE);
  addSolid(12.4, -10.8, 5.4, 1.4);

  // 4. Sea-Salt Ultramarine Auction Hall (-14, 0, -14): Stepped Plinth + Classical Colonnade + Cornice
  block(-14, 0.25, -14, 23, 0.5, 23, WARM_STONE);
  block(-14, 0.65, -14, 20.5, 0.35, 20.5, WHITE_STONE);
  block(-14, 6.2, -14, 18.8, 0.9, 18.8, WHITE_STONE); // Entablature cornice
  // Inner warm-lit auction core
  block(-14, 3.3, -14, 12.6, 5.2, 12.6, WARM_STONE);
  addSolid(-14, -14, 12.8, 12.8);

  // 5. Outer-Edge Beacon Islet & Stone Lighthouse (0, 0, -240)
  block(0, -0.3, -240, 26, 0.6, 26, SALT_STONE);
  block(0, 11.0, -240, 5.8, 22, 5.8, WHITE_STONE);
  block(0, 22.8, -240, 7.2, 1.2, 7.2, WARM_STONE);

  // 6. Distant Sea-Eroded Reef Islands & Act VI Upper Steel-Castle Truss
  const reefs = [
    [68, -62, 18, 7, 15],
    [-75, -88, 22, 9, 19],
    [110, 40, 20, 6, 16],
    [-95, 78, 16, 8, 14],
    [45, -155, 28, 11, 22],
  ];
  for (const [rx, rz, rw, rh, rd] of reefs) {
    block(rx, rh * 0.35 - 1.2, rz, rw, rh, rd, SALT_STONE);
    block(rx + 2, rh * 0.7 - 0.5, rz - 1, rw * 0.55, rh * 0.6, rd * 0.55, WARM_STONE);
  }
  block(0, 74, -265, 260, 5.0, 9.0, STEEL_DARK);
  block(-96, 44, -265, 5.0, 64, 5.0, STEEL_DARK);
  block(96, 44, -265, 5.0, 64, 5.0, STEEL_DARK);
  block(0, 92, -190, 14, 32, 14, STEEL_DARK);

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  const citadelMesh = new T.Mesh(geo, stoneMat);
  citadelMesh.castShadow = true;
  citadelMesh.receiveShadow = true;
  scene.add(citadelMesh);

  // --- Auction Hall Classical Columns (12 fluted-style columns with bases & capitals) ---
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const cx = -14 + Math.cos(a) * 8.6;
    const cz = -14 + Math.sin(a) * 8.6;
    cyl(cx, 1.0, cz, 0.52, 0.38, SALT_STONE);
    cyl(cx, 3.4, cz, 0.34, 4.5, WHITE_STONE);
    box(BRASS, cx, 5.75, cz, 0.92, 0.32, 0.92);
  }

  // --- Auction Hall Stained-Glass Dome with Brass Ribs, Drum & Finial ---
  const drumMat = new T.MeshStandardMaterial({ color: WARM_STONE, roughness: 0.78 });
  const drum = new T.Mesh(new T.CylinderGeometry(8.2, 8.5, 2.0, 24, 1, true), drumMat);
  drum.position.set(-14, 7.6, -14);
  scene.add(drum);

  const domeMat = new T.MeshStandardMaterial({
    map: stainedGlassTex,
    emissive: 0x1a4b84,
    emissiveMap: stainedGlassTex,
    emissiveIntensity: 0.9,
    roughness: 0.18,
    metalness: 0.12,
    transparent: true,
    opacity: 0.88,
  });
  const dome = new T.Mesh(new T.SphereGeometry(8.2, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  dome.position.set(-14, 8.6, -14);
  scene.add(dome);

  // Brass dome ribs + finial spire
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    for (let s = 0; s < 5; s++) {
      const phi = ((s + 0.5) / 5) * (Math.PI / 2);
      const r = 8.25 * Math.cos(phi);
      const y = 8.6 + 8.25 * Math.sin(phi);
      box(BRASS, -14 + Math.cos(a) * r, y, -14 + Math.sin(a) * r, 0.16, 1.7, 0.16, 0, -a, phi);
    }
  }
  cyl(-14, 17.5, -14, 0.18, 2.4, BRASS);
  ball(BRASS, -14, 18.8, -14, 0.36, 0.36, 0.36);

  // --- Bell Tower Clock Faces, Pendulum, Gears & 3D Valve Altar ---
  const clockMat = new T.MeshStandardMaterial({
    map: clockFaceTex,
    emissive: 0xffe4b5,
    emissiveMap: clockFaceTex,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  const clockFront = new T.Mesh(new T.CircleGeometry(2.6, 24), clockMat);
  clockFront.position.set(0, 22.0, -15.82);
  const clockBack = new T.Mesh(new T.CircleGeometry(2.6, 24), clockMat);
  clockBack.position.set(0, 22.0, -24.18);
  clockBack.rotation.y = Math.PI;
  scene.add(clockFront, clockBack);

  // Giant Brass Pendulum & Interlocking Gears inside Bell Tower
  const brassMat = new T.MeshStandardMaterial({ color: BRASS, metalness: 0.72, roughness: 0.28 });
  const pendulumPivot = new T.Group();
  pendulumPivot.position.set(0, 16.5, -20);
  const pRod = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 11.2, 8), brassMat);
  pRod.position.y = -5.6;
  const pDisc = new T.Mesh(new T.CylinderGeometry(1.35, 1.35, 0.35, 20), brassMat);
  pDisc.rotation.x = Math.PI / 2;
  pDisc.position.y = -11.4;
  pendulumPivot.add(pRod, pDisc);
  scene.add(pendulumPivot);

  function makeGear(radius, teeth, mat) {
    const g = new T.Group();
    const rim = new T.Mesh(new T.TorusGeometry(radius, 0.16, 8, 20), mat);
    g.add(rim);
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const tooth = new T.Mesh(new T.BoxGeometry(0.28, 0.36, 0.24), mat);
      tooth.position.set(Math.cos(a) * (radius + 0.16), Math.sin(a) * (radius + 0.16), 0);
      tooth.rotation.z = a;
      g.add(tooth);
    }
    return g;
  }
  const gear1 = makeGear(1.6, 12, brassMat);
  gear1.position.set(-1.3, 12.8, -20);
  const gear2 = makeGear(1.1, 9, new T.MeshStandardMaterial({ color: BRONZE, metalness: 0.65, roughness: 0.35 }));
  gear2.position.set(1.5, 12.8, -20);
  scene.add(gear1, gear2);

  // 3D Bell-Tower Drain Valve Calibration Altar (X: 0, Z: -14.2)
  const valvePos = new T.Vector3(0, 0, -14.2);
  box(SALT_STONE, 0, 0.55, -14.2, 1.4, 1.1, 1.4);
  const valveWheel = new T.Mesh(new T.TorusGeometry(0.45, 0.07, 8, 16), brassMat);
  valveWheel.position.set(0, 1.35, -14.2);
  valveWheel.rotation.x = Math.PI / 3;
  scene.add(valveWheel);

  // --- Carved Causeway Railings, Braziers & Tide Gauge Pillars ---
  for (let z = 14; z <= 36; z += 2.2) {
    for (const sx of [-3.0, 3.0]) {
      box(WHITE_STONE, sx, 0.55, z, 0.24, 1.1, 0.24);
      box(WARM_STONE, sx, 1.12, z, 0.34, 0.14, 0.34);
    }
  }
  box(WARM_STONE, -3.0, 1.08, 25, 0.22, 0.14, 22.5);
  box(WARM_STONE, 3.0, 1.08, 25, 0.22, 0.14, 22.5);

  for (let x = -110; x <= -38; x += 2.5) {
    for (const sz of [-2.9, 2.9]) {
      box(WHITE_STONE, x, 0.55, sz, 0.24, 1.1, 0.24);
    }
  }
  box(WARM_STONE, -74, 1.08, -2.9, 72, 0.14, 0.22);
  box(WARM_STONE, -74, 1.08, 2.9, 72, 0.14, 0.22);

  // Tide gauge pillars
  for (const [tx, tz] of [[4.2, 20], [-36, 4.2]]) {
    cyl(tx, 1.1, tz, 0.22, 2.6, SALT_STONE);
    box(BRASS, tx, 1.15, tz, 0.5, 0.08, 0.5);
    box(0xc05a32, tx, 2.0, tz, 0.5, 0.08, 0.5);
  }

  // Dynamic Brazier Flames + PointLights (4 shadowless warm lights within budget)
  const flames = [];
  const flameMat = new T.MeshBasicMaterial({ color: 0xffb24c });
  brazierCenters.forEach((b, idx) => {
    cyl(b.x, 0.48, b.z, 0.44, 0.92, BRONZE);
    cyl(b.x, 0.94, b.z, 0.56, 0.16, BRASS);
    const f = new T.Mesh(new T.ConeGeometry(0.24, 0.52, 8), flameMat);
    f.position.set(b.x, 1.24, b.z);
    scene.add(f);
    flames.push(f);
    if (idx < 4) {
      const pt = new T.PointLight(0xff9438, 2.2, 16, 1.6);
      pt.position.set(b.x, 1.5, b.z);
      scene.add(pt);
    }
  });

  // Lighthouse Rotating Beam (0, 23.6, -240)
  const beamPivot = new T.Group();
  beamPivot.position.set(0, 23.8, -240);
  const beamMesh = new T.Mesh(
    new T.ConeGeometry(7.5, 95, 16, 1, true),
    new T.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0.14, side: T.DoubleSide, depthWrite: false })
  );
  beamMesh.rotation.x = Math.PI / 2;
  beamMesh.position.z = 47.5;
  beamPivot.add(beamMesh);
  scene.add(beamPivot);

  return {
    valvePos,
    getFloorHeight(x, z) {
      // Raised inner temple terrace
      if (x >= -31 && x <= 3 && z >= -27 && z <= -1) return 0.21;
      return 0.0;
    },
    resolveCollision(pos, radius = 0.48) {
      for (const c of boxColliders) {
        const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq) || 0.001;
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        }
      }
    },
    update(t, dt, { calibrated, dusk }) {
      // Pendulum & gears: stutter when uncalibrated, smooth harmonic swing when calibrated
      const stutter = !calibrated && Math.sin(t * 2.1) > 0.88 ? 0.15 : 1.0;
      pendulumPivot.rotation.z = Math.sin(t * 1.45) * 0.26 * stutter;
      gear1.rotation.z += dt * 0.55 * stutter;
      gear2.rotation.z -= dt * 0.73 * stutter;
      valveWheel.rotation.z = calibrated ? t * 0.4 : 0;

      // Flame flicker
      flames.forEach((f, i) => {
        f.scale.y = 0.88 + 0.26 * Math.sin(t * 9.5 + i * 1.7);
        f.scale.x = f.scale.z = 0.92 + 0.12 * Math.cos(t * 7.2 + i);
      });

      // Lighthouse beam sweep
      beamPivot.rotation.y = t * 0.35;
      beamMesh.material.opacity = 0.08 + 0.16 * dusk;
      domeMat.emissiveIntensity = 0.65 + 0.85 * dusk;
    },
  };
}
