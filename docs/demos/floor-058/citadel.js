// North-High / South-Low Topology Citadel aligned with floors/floor-058/map.yaml v1.1
// Upgraded with Floor-041-grade micro-details, bump/roughness weathering, tidal moss, and corrected lighthouse beam.
export function buildGlassTideCitadel({ T, scene, box, cyl, ball, twilight, textures }) {
  const WHITE_STONE = 0xebe7df; // Strict albedo cap <= #EBE7DF
  const WARM_STONE = 0xd8d2c7;
  const SALT_STONE = 0xa8acb2;
  const MOSS_STONE = 0x5c6960;
  const STEEL_DARK = 0x2a3642;
  const BRONZE = 0x5d4b37;
  const COPPER = 0x8e6243;
  const BRASS = 0xc9a96e;

  const { noiseField, stoneNormal, stoneBump, stoneRoughness, clockFaceTex, stainedGlassTex } = textures;

  // Tiny Safe-Zone Brazier Ring (Dominic's brazier moved safely clear to 13.0, -22.8, >3m from Dominic!)
  const brazierCenters = [
    new T.Vector3(-5.8, 2.0, -9.8),
    new T.Vector3(5.8, 2.0, -9.8),
    new T.Vector3(-7.0, 2.0, -17.5),
    new T.Vector3(7.0, 2.0, -17.5),
    new T.Vector3(24.5, 0.9, 2.0),   // Auction Hall entry brazier
    new T.Vector3(13.8, 2.0, -22.8), // Workshop edge brazier (clear of Dominic at 10.2, -19.2)
  ];

  const stoneMat = new T.MeshStandardMaterial({
    vertexColors: true,
    normalMap: stoneNormal,
    normalScale: new T.Vector2(0.85, 0.85),
    bumpMap: stoneBump,
    bumpScale: 0.06,
    roughnessMap: stoneRoughness,
    roughness: 0.86,
    metalness: 0.04,
    side: T.DoubleSide,
  });

  const floodWetUniform = { value: 0.0 };

  stoneMat.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = { value: noiseField };
    sh.uniforms.uEvening = twilight;
    sh.uniforms.uFloodWet = floodWetUniform;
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
      'varying vec3 vWorldPos;\nvarying vec3 vWorldNorm;\nuniform sampler2D uNoise;\nuniform float uEvening;\nuniform float uFloodWet;\nuniform vec3 uBraziers[6];\n' +
      sh.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 uvX = vWorldPos.zy * 0.075;
          vec2 uvY = vWorldPos.xz * 0.075;
          vec2 uvZ = vWorldPos.xy * 0.075;
          vec3 blend = abs(vWorldNorm);
          blend /= (blend.x + blend.y + blend.z + 0.0001);
          vec3 wNoise = texture2D(uNoise, uvX).rgb * blend.x
                      + texture2D(uNoise, uvY).rgb * blend.y
                      + texture2D(uNoise, uvZ).rgb * blend.z;
          // Macro wind weathering & per-area patina variation
          diffuseColor.rgb *= clamp(0.84 + 0.30 * (wNoise.r - 0.5), 0.74, 1.06);
          // Crisp horizontal stone-slab mortar seams & per-tile tonal variation on top faces
          if (abs(vWorldNorm.y) > 0.65) {
            vec2 tileUv = vWorldPos.xz * 0.48;
            vec2 tileId = floor(tileUv);
            vec2 tileF = fract(tileUv);
            float seamX = 1.0 - smoothstep(0.0, 0.062, min(tileF.x, 1.0 - tileF.x));
            float seamZ = 1.0 - smoothstep(0.0, 0.062, min(tileF.y, 1.0 - tileF.y));
            float mortar = max(seamX, seamZ);
            float tileHash = fract(sin(dot(tileId, vec2(127.1, 311.7))) * 43758.5453);
            diffuseColor.rgb *= mix(0.86 + 0.24 * tileHash, 0.46, mortar * 0.92);
          }
          // 0.02m - 1.20m tidal wet band + dynamic flood wetness film + green-grey moss + white salt-frost rim
          float wetCeiling = mix(1.20, 2.05, uFloodWet);
          float wetBand = 1.0 - smoothstep(0.02, wetCeiling, vWorldPos.y);
          float mossBand = (1.0 - smoothstep(-0.15, 0.72, vWorldPos.y)) * smoothstep(0.32, 0.78, wNoise.b);
          float frostRim = smoothstep(0.82, 1.05, vWorldPos.y) * (1.0 - smoothstep(1.05, 1.38, vWorldPos.y)) * wNoise.g;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.40, 0.44), wetBand * (0.52 + 0.25 * wNoise.g));
          // Dynamic surface darkening from flood-tide water film on horizontal bridges & plaza
          float topFlood = uFloodWet * smoothstep(0.5, 0.9, abs(vWorldNorm.y)) * (1.0 - smoothstep(1.4, 2.4, vWorldPos.y));
          diffuseColor.rgb *= (1.0 - topFlood * 0.24);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.36, 0.30), mossBand * 0.52);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.87, 0.88, 0.89), frostRim * 0.60);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          float wetR = 1.0 - smoothstep(0.02, mix(1.20, 2.05, uFloodWet), vWorldPos.y);
          float bridgeDamp = smoothstep(10.0, 22.0, vWorldPos.z) * (1.0 - smoothstep(26.0, 32.0, vWorldPos.z)) * smoothstep(-3.5, 0.0, vWorldPos.y);
          float topFloodR = uFloodWet * smoothstep(0.5, 0.9, abs(vWorldNorm.y)) * (1.0 - smoothstep(1.5, 2.6, vWorldPos.y));
          roughnessFactor = mix(roughnessFactor, 0.14, max(max(wetR * 0.8, bridgeDamp * 0.48), topFloodR * 0.85));
          if (abs(vWorldNorm.y) > 0.65) {
            vec2 rTileF = fract(vWorldPos.xz * 0.48);
            float rMortar = max(1.0 - smoothstep(0.0, 0.062, min(rTileF.x, 1.0 - rTileF.x)), 1.0 - smoothstep(0.0, 0.062, min(rTileF.y, 1.0 - rTileF.y)));
            roughnessFactor = mix(roughnessFactor, 0.96, rMortar * (0.88 - topFloodR * 0.4));
          }`
        )
        .replace(
          '#include <opaque_fragment>',
          `float warmPool = 0.0;
          for (int i = 0; i < 6; i++) {
            float d = length(vWorldPos - uBraziers[i]);
            warmPool += exp(-d * 0.22);
          }
          outgoingLight += vec3(1.0, 0.58, 0.20) * warmPool * (0.30 + 0.78 * uEvening);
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
    const qUvs = [[0, 0], [uScale, 0], [uScale, vScale], [0, vScale]];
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
      pushTriQuad(pt(s, -1, -1), pt(s, -1, 1), pt(s, 1, 1), pt(s, 1, -1), new T.Vector3(s, 0, 0), tint, 0.92, d * 0.35, h * 0.35);
      pushTriQuad(pt(-1, s, -1), pt(1, s, -1), pt(1, s, 1), pt(-1, s, 1), new T.Vector3(0, s, 0), tint, s > 0 ? 1.0 : 0.72, w * 0.35, d * 0.35);
      pushTriQuad(pt(-1, -1, s), pt(1, -1, s), pt(1, 1, s), pt(-1, 1, s), new T.Vector3(0, 0, s), tint, 0.88, w * 0.35, h * 0.35);
    }
  }

  const boxColliders = [];
  const addSolid = (x, z, w, d) => boxColliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

  // 1. NORTH HIGHLAND (Y = 1.2m, deeply grounded skirt down to y = -2.2m so zero floating even at drain tide)
  block(0, -0.5, -22, 34, 3.4, 30, WHITE_STONE);
  // Terrace coping trim edges
  block(0, 1.24, -7.1, 34.4, 0.16, 0.48, WARM_STONE);
  block(-17.1, 1.24, -22, 0.48, 0.16, 30.2, WARM_STONE);
  block(17.1, 1.24, -22, 0.48, 0.16, 30.2, WARM_STONE);

  // Stepped aprons descending South, East, and West
  block(0, 0.45, -5.5, 16, 0.9, 3.0, WARM_STONE);
  block(0, 0.2, -3.0, 16, 0.4, 2.2, SALT_STONE);
  block(18.0, 0.5, -6.0, 4.0, 1.0, 10.0, WARM_STONE);
  block(-18.0, 0.5, -4.0, 4.0, 1.0, 10.0, WARM_STONE);

  // Tide Temple Forecourt Pillars with fluted ribs, plinths & capitals
  for (const [px, pz] of [[-8.5, -11.5], [8.5, -11.5], [-8.5, -20.5], [8.5, -20.5]]) {
    block(px, 1.45, pz, 1.85, 0.5, 1.85, SALT_STONE);
    block(px, 4.3, pz, 1.35, 5.4, 1.35, WHITE_STONE);
    block(px, 7.15, pz, 1.9, 0.45, 1.9, WARM_STONE);
    // Vertical fluting ribs
    for (const o of [-0.45, 0.45]) {
      box(WARM_STONE, px + o, 4.3, pz + 0.7, 0.14, 5.1, 0.12);
      box(WARM_STONE, px + o, 4.3, pz - 0.7, 0.14, 5.1, 0.12);
    }
    addSolid(px, pz, 1.6, 1.6);
  }

  // Grand Tide Bell Tower (0, 1.2, -32) — Step 3 Drain Valve
  for (const sx of [-4.2, 4.2]) {
    for (const sz of [-4.2, 4.2]) {
      block(sx, 9.7, -32 + sz, 2.1, 17, 2.1, WARM_STONE);
      block(sx, 1.9, -32 + sz, 2.7, 1.4, 2.7, SALT_STONE);
      // Horizontal masonry belt courses along piers
      for (const hy of [6.0, 11.0, 15.8]) {
        block(sx, hy, -32 + sz, 2.45, 0.36, 2.45, WHITE_STONE);
      }
      addSolid(sx, -32 + sz, 2.3, 2.3);
    }
  }
  block(0, 18.7, -32, 11.4, 1.6, 11.4, WHITE_STONE);
  block(0, 23.0, -32, 8.2, 7.0, 8.2, WARM_STONE);
  block(0, 27.4, -32, 9.2, 1.1, 9.2, WHITE_STONE);
  block(0, 30.7, -32, 5.0, 5.6, 5.0, WHITE_STONE);
  // Belfry arched louver window frames (East & West sides)
  for (const sx of [-4.18, 4.18]) {
    box(STEEL_DARK, sx, 23.0, -32, 0.25, 3.6, 2.2);
    for (const ly of [-1.2, -0.4, 0.4, 1.2]) {
      box(BRASS, sx + Math.sign(sx) * 0.08, 23.0 + ly, -32, 0.14, 0.12, 2.0);
    }
  }

  // Dominic's Stone-Step Workshop at Bell-Tower base (11.5, 1.2, -22.0)
  block(11.5, 2.5, -25.0, 5.2, 2.6, 1.4, WARM_STONE);
  block(11.5, 4.0, -24.0, 5.6, 0.4, 3.6, WHITE_STONE);
  addSolid(11.5, -25.0, 5.2, 1.4);

  // 2. EAST ROUTE: Sea-Salt Ultramarine Auction Hall (32, 0, 2) — HOLLOW WALKABLE INTERIOR (11.6m × 11.6m)
  // Floor plinth (y top = 0.50m) + open entablature ring above (no solid ceiling slab so dome light floods in!)
  block(32, -0.35, 2, 24, 0.7, 24, WARM_STONE);
  block(32, 0.25, 2, 20.5, 0.5, 20.5, WHITE_STONE);
  // Hollow cornice ring around dome drum (outer 19.2, inner open ~14.4 so player sees straight up into stained-glass dome)
  block(32, 6.2, -6.4, 19.2, 0.9, 2.6, WHITE_STONE); // North cornice
  block(32, 6.2, 10.4, 19.2, 0.9, 2.6, WHITE_STONE); // South cornice
  block(23.6, 6.2, 2.0, 2.6, 0.9, 14.2, WHITE_STONE); // West cornice
  block(40.4, 6.2, 2.0, 2.6, 0.9, 14.2, WHITE_STONE); // East cornice

  // Hollow perimeter walls (thickness 0.5m, wall height 5.7m, y = 0.5..6.2) with 3 walkable arched doorways:
  // Inner clear footprint: X [26.2..37.8] = 11.6m, Z [-3.8..7.8] = 11.6m
  const wallT = 0.5;
  // East back wall (solid focal wall facing main entry)
  block(38.05, 3.35, 2.0, wallT, 5.7, 12.6, WARM_STONE);
  addSolid(38.05, 2.0, wallT, 12.6);

  // West main entry wall (X=25.95): open 3.8m doorway at Z [0.1..3.9] + brass/ultramarine arch lintel
  block(25.95, 3.35, -2.1, wallT, 5.7, 4.4, WARM_STONE);
  addSolid(25.95, -2.1, wallT, 4.4);
  block(25.95, 3.35, 6.1, wallT, 5.7, 4.4, WARM_STONE);
  addSolid(25.95, 6.1, wallT, 4.4);
  block(25.95, 5.25, 2.0, wallT + 0.14, 1.9, 4.2, WHITE_STONE); // Lintel above main door
  box(BRASS, 25.68, 2.5, 0.0, 0.18, 4.0, 0.22); // Main arch left jamb
  box(BRASS, 25.68, 2.5, 4.0, 0.18, 4.0, 0.22); // Main arch right jamb
  box(BRASS, 25.68, 4.45, 2.0, 0.22, 0.28, 4.35); // Main arch brass beam
  box(0x1a4b84, 25.68, 4.82, 2.0, 0.14, 0.45, 3.8); // Ultramarine transom strip

  // North side wing exit (Z=-4.05): open 3.2m flanking doorway at X [30.4..33.6]
  block(28.05, 3.35, -4.05, 4.7, 5.7, wallT, WARM_STONE);
  addSolid(28.05, -4.05, 4.7, wallT);
  block(35.95, 3.35, -4.05, 4.7, 5.7, wallT, WARM_STONE);
  addSolid(35.95, -4.05, 4.7, wallT);
  block(32.0, 5.3, -4.05, 3.6, 1.8, wallT + 0.1, WHITE_STONE);
  box(BRASS, 30.35, 2.35, -4.32, 0.2, 3.7, 0.18);
  box(BRASS, 33.65, 2.35, -4.32, 0.2, 3.7, 0.18);

  // South side wing exit (Z=8.05): open 3.2m flanking doorway at X [30.4..33.6]
  block(28.05, 3.35, 8.05, 4.7, 5.7, wallT, WARM_STONE);
  addSolid(28.05, 8.05, 4.7, wallT);
  block(35.95, 3.35, 8.05, 4.7, 5.7, wallT, WARM_STONE);
  addSolid(35.95, 8.05, 4.7, wallT);
  block(32.0, 5.3, 8.05, 3.6, 1.8, wallT + 0.1, WHITE_STONE);
  box(BRASS, 30.35, 2.35, 8.32, 0.2, 3.7, 0.18);
  box(BRASS, 33.65, 2.35, 8.32, 0.2, 3.7, 0.18);

  // East Elevated White-Stone Causeway (connects Highland East -> Auction Hall -> South Lakefront)
  block(23.5, -0.25, -4.0, 12.0, 0.5, 6.0, WHITE_STONE);
  block(30.0, -0.25, 17.5, 6.0, 0.5, 18.0, WHITE_STONE);
  block(16.0, -0.25, 23.0, 32.0, 0.5, 5.5, WHITE_STONE);
  // Causeway piers deeply grounded down to y = -3.4m so zero gaps appear at drained tide
  for (const [px, pz] of [[30.0, 13.0], [30.0, 21.0], [20.0, 23.0], [10.0, 23.0], [-10.0, 23.0], [-20.0, 23.0], [0.0, 8.0], [0.0, 17.0], [-34.0, 12.0]]) {
    block(px, -1.8, pz, 2.8, 3.2, 2.8, MOSS_STONE);
  }
  // Grounded skirts under Auction Hall, West Outpost & Lighthouse down to y = -2.4m
  block(32, -1.5, 2, 24.4, 2.0, 24.4, MOSS_STONE);
  block(-30.0, -1.5, 0.0, 20.4, 2.0, 20.4, MOSS_STONE);
  block(-38.0, -1.5, 24.0, 16.4, 2.0, 16.4, MOSS_STONE);

  // 3. WEST ROUTE: West-Reef Colonnade Outpost (-30, 0, 0, Ambush A) + Cliff Lighthouse (-38, 0, 24, Step 2 + Ambush C)
  block(-24.0, -0.25, -2.0, 14.0, 0.5, 6.0, WHITE_STONE);
  block(-30.0, -0.3, 0.0, 20, 0.6, 20, SALT_STONE);
  // Ambush A cover pillars (molded double plinths, double capitals, lintel architrave) + broken parapet cover walls
  for (const [px, pz] of [[-36, -6], [-24, -6], [-36, 6], [-24, 6], [-32, 0]]) {
    block(px, 0.25, pz, 2.75, 0.45, 2.75, MOSS_STONE);
    block(px, 0.65, pz, 2.35, 0.4, 2.35, SALT_STONE);
    block(px, 4.35, pz, 1.72, 7.1, 1.72, WARM_STONE);
    block(px, 8.1, pz, 2.25, 0.36, 2.25, SALT_STONE);
    block(px, 8.5, pz, 2.65, 0.42, 2.65, WHITE_STONE);
    addSolid(px, pz, 1.9, 1.9);
  }
  // Overhead stone lintel connecting outer outpost columns for classical silhouette
  block(-36, 9.0, 0, 1.9, 0.62, 13.5, WHITE_STONE);
  block(-24, 9.0, 0, 1.9, 0.62, 13.5, WHITE_STONE);
  block(-28.0, 0.65, -7.5, 4.2, 1.1, 0.9, SALT_STONE);
  block(-35.5, 0.55, 2.2, 0.9, 0.9, 3.8, SALT_STONE);
  addSolid(-28.0, -7.5, 4.2, 0.9);
  addSolid(-35.5, 2.2, 0.9, 3.8);

  // West bridge to Lighthouse
  block(-34.0, -0.25, 12.0, 5.2, 0.5, 20.0, WHITE_STONE);

  // Outer-Edge Cliff Lighthouse (-38, 0, 24) + clear East entry archway facing control pedestal
  block(-38.0, -0.2, 24.0, 16, 0.8, 16, SALT_STONE);
  block(-38.0, 10.5, 24.0, 5.4, 21, 5.4, WHITE_STONE);
  // Stone ring bands around lighthouse shaft
  for (const hy of [4.2, 9.5, 14.8, 19.6]) {
    block(-38.0, hy, 24.0, 6.0, 0.45, 6.0, SALT_STONE);
  }
  block(-38.0, 21.8, 24.0, 6.8, 1.1, 6.8, WARM_STONE);
  // Visible lighthouse doorway frame on East face
  box(BRONZE, -35.22, 1.6, 24.0, 0.24, 2.8, 1.75);
  box(BRASS, -35.16, 1.6, 23.05, 0.18, 3.0, 0.22);
  box(BRASS, -35.16, 1.6, 24.95, 0.18, 3.0, 0.22);
  box(WHITE_STONE, -35.14, 3.18, 24.0, 0.36, 0.36, 2.35);
  addSolid(-38.0, 24.0, 5.6, 5.6);

  // South Approach Walkway to Sunken Mirror Hall
  block(0, -0.25, 9.5, 11.0, 0.5, 22.0, WHITE_STONE);
  block(-20.0, -0.25, 23.0, 32.0, 0.5, 5.5, WHITE_STONE);

  // 4. Distant Grounded Sea-Eroded Reef Islands, Archipelago Ruin Spires & Grounded Act VI Steel Truss
  const rockMat = new T.MeshStandardMaterial({
    color: SALT_STONE,
    normalMap: stoneNormal,
    bumpMap: stoneBump,
    bumpScale: 0.08,
    roughness: 0.9,
  });
  const reefs = [
    [76, -54, 12, 6.0, 10, true],
    [-82, -74, 15, 7.6, 13, true],
    [108, 48, 13, 5.2, 11, false],
    [-95, 76, 11, 6.8, 9.5, true],
    [45, -145, 18, 9.2, 14, true],
  ];
  for (const [rx, rz, rw, rh, rd, hasSpire] of reefs) {
    // Broad submerged coastal base firmly anchored below water
    block(rx, -1.6, rz, rw * 1.9, 3.2, rd * 1.9, MOSS_STONE);
    const rock = new T.Mesh(new T.DodecahedronGeometry(1, 0), rockMat);
    rock.position.set(rx, rh * 0.22 - 0.5, rz);
    rock.scale.set(rw, rh, rd);
    rock.rotation.set(0.14, rx * 0.23, 0.09);
    rock.receiveShadow = true;
    scene.add(rock);
    // Grounded salt-rock boulders around shoreline
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + rx * 0.1;
      box(SALT_STONE, rx + Math.cos(a) * rw * 0.82, -0.35, rz + Math.sin(a) * rd * 0.82, 2.1, 1.4, 1.8, 0.06, a, 0.08);
    }
    // Distant white-stone archipelago ruin silhouettes for mirrored skyline depth
    if (hasSpire) {
      block(rx - 1.5, rh * 0.5 + 4.5, rz, 2.2, 11.0, 2.2, WHITE_STONE);
      block(rx + 2.8, rh * 0.5 + 2.8, rz + 1.2, 1.8, 7.5, 1.8, WARM_STONE);
    }
  }
  // Grounded Act VI Upper Steel-Castle Truss — pushed higher (y=118) & deeper (z=-320) with diagonal struts
  // so it never cuts as a translucent grey horizontal bar right behind the Teleport Gate Arch!
  block(0, 118, -320, 260, 4.2, 7.0, STEEL_DARK);
  block(-108, 56, -320, 5.5, 128, 5.5, STEEL_DARK);
  block(108, 56, -320, 5.5, 128, 5.5, STEEL_DARK);
  block(-108, -1.0, -320, 14.0, 4.5, 14.0, MOSS_STONE);
  block(108, -1.0, -320, 14.0, 4.5, 14.0, MOSS_STONE);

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

  // --- Safe Zone Subtle Ring Indicator + Engraved Inner Ring ---
  const safeRing = new T.Mesh(
    new T.RingGeometry(10.65, 11.0, 64),
    new T.MeshBasicMaterial({ color: 0x4ca3dd, transparent: true, opacity: 0.48, side: T.DoubleSide })
  );
  safeRing.rotation.x = -Math.PI / 2;
  safeRing.position.set(0, 1.24, -16);
  const safeInner = new T.Mesh(
    new T.RingGeometry(9.8, 9.95, 48),
    new T.MeshBasicMaterial({ color: 0xc9a96e, transparent: true, opacity: 0.32, side: T.DoubleSide })
  );
  safeInner.rotation.x = -Math.PI / 2;
  safeInner.position.set(0, 1.24, -16);
  scene.add(safeRing, safeInner);

  // --- PvP Ambush Zone Ground Markers (A / B / C) ---
  const ambushMat = new T.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.25, side: T.DoubleSide });
  for (const [ax, az, r] of [[-30, 0, 7.5], [30, 15, 3.0], [-38, 24, 7.0]]) {
    const ring = new T.Mesh(new T.RingGeometry(r - 0.25, r, 32), ambushMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(ax, 0.08, az);
    scene.add(ring);
  }

  // --- Auction Hall Classical Columns, Balustrades (OPEN at West/North/South doorway approaches!) ---
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const cx = 32 + Math.cos(a) * 8.6;
    const cz = 2 + Math.sin(a) * 8.6;
    cyl(cx, 1.0, cz, 0.54, 0.4, SALT_STONE);
    cyl(cx, 3.4, cz, 0.34, 4.5, WHITE_STONE);
    box(BRASS, cx, 5.75, cz, 0.94, 0.32, 0.94);
    // Keep balustrades clear at West (i=5,6), North (i=8,9), and South (i=2,3) doorway spans
    if (![2, 3, 5, 6, 8, 9].includes(i)) {
      const a2 = ((i + 1) / 12) * Math.PI * 2;
      const mx = 32 + Math.cos((a + a2) * 0.5) * 8.3;
      const mz = 2 + Math.sin((a + a2) * 0.5) * 8.3;
      box(WARM_STONE, mx, 1.35, mz, 0.22, 0.14, 4.1, 0, -(a + a2) * 0.5, 0);
    }
  }
  const drum = new T.Mesh(
    new T.CylinderGeometry(8.2, 8.5, 2.0, 24, 1, true),
    new T.MeshStandardMaterial({ color: WARM_STONE, roughness: 0.78 })
  );
  drum.position.set(32, 7.6, 2);
  scene.add(drum);
  // Leaded mullion bars on drum windows
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    box(STEEL_DARK, 32 + Math.cos(a) * 8.42, 7.6, 2 + Math.sin(a) * 8.42, 0.14, 1.9, 0.14, 0, -a, 0);
  }
  const domeMat = new T.MeshStandardMaterial({
    map: stainedGlassTex,
    emissive: 0x1a4b84,
    emissiveMap: stainedGlassTex,
    emissiveIntensity: 0.95,
    roughness: 0.16,
    metalness: 0.14,
    transparent: true,
    opacity: 0.88,
  });
  const dome = new T.Mesh(new T.SphereGeometry(8.2, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  dome.position.set(32, 8.6, 2);
  scene.add(dome);
  const collar = new T.Mesh(
    new T.TorusGeometry(8.28, 0.18, 8, 32),
    new T.MeshStandardMaterial({ color: BRASS, metalness: 0.72, roughness: 0.28 })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(32, 8.62, 2);
  scene.add(collar);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    for (let s = 0; s < 5; s++) {
      const phi = ((s + 0.5) / 5) * (Math.PI / 2);
      const r = 8.25 * Math.cos(phi);
      const y = 8.6 + 8.25 * Math.sin(phi);
      box(BRASS, 32 + Math.cos(a) * r, y, 2 + Math.sin(a) * r, 0.16, 1.7, 0.16, 0, -a, phi);
    }
  }
  cyl(32, 17.5, 2, 0.18, 2.4, BRASS);
  ball(BRASS, 32, 18.8, 2, 0.36, 0.36, 0.36);

  // --- Bell Tower Clock Faces, Pendulum, Spoked Gears (0, 1.2, -32) ---
  const clockMat = new T.MeshStandardMaterial({
    map: clockFaceTex,
    emissive: 0xffe4b5,
    emissiveMap: clockFaceTex,
    emissiveIntensity: 0.48,
    roughness: 0.38,
  });
  const clockFront = new T.Mesh(new T.CircleGeometry(2.6, 24), clockMat);
  clockFront.position.set(0, 23.2, -27.82);
  const clockBack = new T.Mesh(new T.CircleGeometry(2.6, 24), clockMat);
  clockBack.position.set(0, 23.2, -36.18);
  clockBack.rotation.y = Math.PI;
  scene.add(clockFront, clockBack);

  const brassMat = new T.MeshStandardMaterial({
    color: BRASS,
    metalness: 0.55,
    roughness: 0.30,
    emissive: 0x3b2a14,
    emissiveIntensity: 0.22,
  });
  const pendulumPivot = new T.Group();
  pendulumPivot.position.set(0, 17.7, -32);
  const pRod = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 11.2, 8), brassMat);
  pRod.position.y = -5.6;
  const pDisc = new T.Mesh(new T.CylinderGeometry(1.15, 1.15, 0.35, 20), brassMat);
  pDisc.rotation.x = Math.PI / 2;
  pDisc.position.y = -11.4;
  pendulumPivot.add(pRod, pDisc);
  scene.add(pendulumPivot);

  function makeGear(radius, teeth, mat) {
    const g = new T.Group();
    g.add(new T.Mesh(new T.TorusGeometry(radius, 0.16, 8, 20), mat));
    g.add(new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 0.28, 12), mat).rotateX(Math.PI / 2));
    for (let s = 0; s < 4; s++) {
      const sp = new T.Mesh(new T.BoxGeometry(radius * 1.9, 0.16, 0.16), mat);
      sp.rotation.z = (s / 4) * Math.PI;
      g.add(sp);
    }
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
  gear1.position.set(-1.3, 14.0, -32);
  const gear2 = makeGear(1.1, 9, new T.MeshStandardMaterial({ color: BRONZE, metalness: 0.65, roughness: 0.35 }));
  gear2.position.set(1.5, 14.0, -32);
  scene.add(gear1, gear2);

  // --- PROPOSAL B: Neutral Guild Relic Gallery Interior (11.6m × 11.6m, floor y = 0.50m) ---
  const WOOD_DARK = 0x3b2a1e;
  const VELVET_BLUE = 0x183052;
  const caseGlassMat = new T.MeshStandardMaterial({
    color: 0x8cc2e0,
    transparent: true,
    opacity: 0.24,
    roughness: 0.12,
    metalness: 0.2,
    depthWrite: false,
  });

  // 4 Tall Iron-Framed Relic Display Cases (sightline breaks & PvP cover along corners, keeping 4m cross-walkway clear)
  const displayCases = [
    [28.6, -1.8], // NW
    [28.6, 5.8],  // SW
    [35.2, -1.9], // NE (beside vault)
    [35.2, 5.9],  // SE (beside vault)
  ];
  for (const [dx, dz] of displayCases) {
    // Velvet-topped timber plinth
    box(WOOD_DARK, dx, 0.95, dz, 2.2, 0.9, 1.3);
    box(VELVET_BLUE, dx, 1.43, dz, 2.0, 0.08, 1.1);
    // Iron corner frame uprights + top cornice cap
    for (const ox of [-1.05, 1.05]) {
      for (const oz of [-0.6, 0.6]) {
        box(STEEL_DARK, dx + ox, 2.15, dz + oz, 0.09, 1.5, 0.09);
      }
    }
    box(BRASS, dx, 2.92, dz, 2.22, 0.1, 1.32);
    // Translucent glass box
    const gBox = new T.Mesh(new T.BoxGeometry(2.02, 1.4, 1.12), caseGlassMat);
    gBox.position.set(dx, 2.15, dz);
    scene.add(gBox);
    // Small brass relic silhouette inside case
    cyl(dx, 1.72, dz, 0.16, 0.45, BRASS);
    ball(0x4ca3dd, dx, 2.05, dz, 0.14, 0.14, 0.14);
    addSolid(dx, dz, 2.25, 1.35);
  }

  // Stacked Wax-Sealed Cargo Crates (subtle flanking cover beside NW & SW walls)
  const crates = [
    [27.2, 0.9, -2.9, 0.9, 0.8, 0.9],
    [27.2, 1.55, -2.9, 0.62, 0.55, 0.62],
    [27.3, 0.9, 7.0, 1.0, 0.82, 0.88],
    [36.7, 0.9, -2.9, 0.92, 0.84, 0.92],
  ];
  for (const [cx, cy, cz, cw, ch, cd] of crates) {
    box(WOOD_DARK, cx, cy, cz, cw, ch, cd);
    box(BRASS, cx, cy + ch * 0.51, cz, cw * 0.25, 0.06, cd * 0.25); // Wax/brass seal
  }

  // Hanging Deep-Ultramarine & Gold Guild Banners flanking East Vault wall
  for (const bz of [-0.6, 4.6]) {
    box(VELVET_BLUE, 37.72, 3.6, bz, 0.08, 3.2, 1.35);
    box(BRASS, 37.70, 5.2, bz, 0.12, 0.12, 1.55);
    box(BRASS, 37.70, 2.0, bz, 0.12, 0.1, 1.45);
  }

  // East Vault Privacy Folding Screen (X: 34.4, framing private alcove behind it while leaving S-curve entries open)
  for (const sz of [0.25, 3.75]) {
    box(WOOD_DARK, 34.35, 1.85, sz, 0.16, 2.7, 1.65);
    box(BRASS, 34.33, 3.22, sz, 0.2, 0.1, 1.72);
    box(BRASS, 34.33, 1.85, sz, 0.18, 2.4, 0.08);
    addSolid(34.35, sz, 0.35, 1.65);
  }
  // Kael's Kept White-Shell Wooden Box (quiet lore Easter egg inside vault alcove!)
  box(0x6c4c33, 36.8, 0.82, 4.35, 0.88, 0.62, 0.58);
  box(BRASS, 36.8, 0.86, 4.05, 0.18, 0.14, 0.06);

  // Subtle Hanging Brass Ring Chandelier under stained-glass dome
  const chanY = 9.0;
  const chanRing = new T.Mesh(
    new T.TorusGeometry(2.1, 0.09, 8, 28),
    new T.MeshStandardMaterial({ color: BRASS, metalness: 0.78, roughness: 0.24 })
  );
  chanRing.rotation.x = Math.PI / 2;
  chanRing.position.set(32.0, chanY, 2.0);
  scene.add(chanRing);
  cyl(32.0, 12.8, 2.0, 0.04, 7.6, STEEL_DARK);
  const chanLight = new T.PointLight(0xffb866, 2.2, 22, 1.5);
  chanLight.position.set(32.0, chanY - 0.3, 2.0);
  scene.add(chanLight);

  // Focused amber vault accent light illuminating Step 1 token behind privacy screen
  const vaultLight = new T.PointLight(0xffaa48, 3.0, 12, 1.6);
  vaultLight.position.set(36.1, 2.8, 2.0);
  scene.add(vaultLight);

  // --- 3-Step Unlock Interaction Altars ---
  // Step 1: Auction Hall Tuning Token Pedestal inside East Vault Alcove (36.2, 0.5, 2.0)
  const tokenPos = new T.Vector3(36.2, 0.5, 2.0);
  box(STEEL_DARK, 36.2, 1.05, 2.0, 1.15, 1.1, 1.15);
  box(BRASS, 36.2, 1.62, 2.0, 1.25, 0.08, 1.25);
  const tokenCrystal = new T.Mesh(
    new T.OctahedronGeometry(0.32, 0),
    new T.MeshStandardMaterial({ color: 0x4ca3dd, emissive: 0x1a4b84, emissiveIntensity: 1.05, roughness: 0.14, metalness: 0.45 })
  );
  tokenCrystal.position.set(36.2, 2.08, 2.0);
  scene.add(tokenCrystal);

  // Step 2: Cliff Lighthouse Beam Control Pedestal (-33.5, 0, 24.0)
  const lighthousePos = new T.Vector3(-33.5, 0, 24.0);
  box(SALT_STONE, -33.5, 0.55, 24.0, 1.2, 1.1, 1.2);
  const lighthouseWheel = new T.Mesh(new T.TorusGeometry(0.42, 0.06, 8, 16), brassMat);
  lighthouseWheel.position.set(-33.5, 1.35, 24.0);
  lighthouseWheel.rotation.x = Math.PI / 3;
  scene.add(lighthouseWheel);

  // Step 3: Bell-Tower Drain Valve Altar (0, 1.2, -25.8) + copper drain pipes
  const valvePos = new T.Vector3(0, 1.2, -25.8);
  box(SALT_STONE, 0, 1.75, -25.8, 1.4, 1.1, 1.4);
  cyl(-0.85, 1.6, -26.2, 0.11, 1.4, COPPER);
  cyl(0.85, 1.6, -26.2, 0.11, 1.4, COPPER);
  const valveWheel = new T.Mesh(new T.TorusGeometry(0.45, 0.07, 8, 16), brassMat);
  valveWheel.position.set(0, 2.55, -25.8);
  valveWheel.rotation.x = Math.PI / 3;
  scene.add(valveWheel);

  // --- Lighthouse Lantern Room Cage, Glass Dome & Elevated Beam (clears balcony cornice!) ---
  const lanternCenter = new T.Vector3(-38.0, 23.9, 24.0);
  const lanternGlass = new T.Mesh(
    new T.CylinderGeometry(1.75, 1.75, 2.3, 8, 1, true),
    new T.MeshStandardMaterial({ color: 0xffeec2, emissive: 0xffd07a, emissiveIntensity: 0.78, transparent: true, opacity: 0.45, side: T.DoubleSide })
  );
  lanternGlass.position.copy(lanternCenter);
  scene.add(lanternGlass);
  const lanternRoof = new T.Mesh(
    new T.ConeGeometry(2.35, 1.9, 8),
    new T.MeshStandardMaterial({ color: STEEL_DARK, metalness: 0.65, roughness: 0.35 })
  );
  lanternRoof.position.set(-38.0, 26.0, 24.0);
  scene.add(lanternRoof);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    box(STEEL_DARK, -38.0 + Math.cos(a) * 1.82, 23.9, 24.0 + Math.sin(a) * 1.82, 0.14, 2.4, 0.14);
  }

  // Dual-layer AdditiveBlending cone: apex at local (0, 0, 0) extending along local +Z so lookAt() aims directly at target!
  const beamPivot = new T.Group();
  beamPivot.position.copy(lanternCenter);
  const beamMat = new T.MeshBasicMaterial({
    color: 0xffd27d,
    transparent: true,
    opacity: 0.22,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const beamCoreMat = new T.MeshBasicMaterial({
    color: 0xfff0c8,
    transparent: true,
    opacity: 0.34,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const beamMesh = new T.Mesh(new T.ConeGeometry(8.5, 68, 20, 1, true), beamMat);
  beamMesh.rotation.x = -Math.PI / 2;
  beamMesh.position.z = 34.0;
  const beamCore = new T.Mesh(new T.ConeGeometry(3.4, 58, 16, 1, true), beamCoreMat);
  beamCore.rotation.x = -Math.PI / 2;
  beamCore.position.z = 29.0;
  beamPivot.add(beamMesh, beamCore);
  scene.add(beamPivot);

  // Subtle SpotLight synced with the cone direction
  const beamSpot = new T.SpotLight(0xffe4a0, 3.2, 130, 0.36, 0.55, 1.2);
  beamSpot.position.copy(lanternCenter);
  scene.add(beamSpot);
  scene.add(beamSpot.target);
  const beamTargetVec = new T.Vector3(-42, 0.5, 82);

  // Dynamic Braziers with procedural GLSL curling fire shader (cross-planes + glowing ember bed + subtle halo)
  const fireUniforms = {
    uTime: { value: 0 },
    uNoise: { value: noiseField },
  };
  const fireMat = new T.ShaderMaterial({
    uniforms: fireUniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uNoise;
      varying vec2 vUv;
      void main() {
        vec2 uv = vUv;
        float x = (uv.x - 0.5) * 2.0;
        // Rising curling noise distortion
        vec2 nUv = vec2(uv.x * 0.9, uv.y * 0.7 - uTime * 1.65);
        float n1 = texture2D(uNoise, nUv).r;
        float n2 = texture2D(uNoise, vec2(uv.x * 1.8 + 0.3, uv.y * 1.2 - uTime * 2.4)).g;
        float turb = (n1 * 0.65 + n2 * 0.35 - 0.5) * (0.45 + uv.y * 0.85);

        // Tapered flickering teardrop silhouette
        float width = mix(0.72, 0.04, pow(uv.y, 0.82));
        float dist = abs(x + turb * 0.75) / max(0.05, width);
        float vertical = smoothstep(0.0, 0.14, uv.y) * (1.0 - smoothstep(0.55, 0.98, uv.y + (n1 - 0.5) * 0.32));
        float shape = (1.0 - smoothstep(0.45, 1.05, dist)) * vertical;

        if (shape < 0.04) discard;

        // Realistic blackbody flame ramp: white-yellow core -> bright orange -> deep red tip
        float core = smoothstep(0.55, 0.95, shape) * (1.0 - smoothstep(0.25, 0.78, uv.y));
        float mid = smoothstep(0.22, 0.68, shape);
        vec3 col = mix(vec3(0.85, 0.16, 0.02), vec3(1.0, 0.52, 0.06), mid);
        col = mix(col, vec3(1.0, 0.94, 0.68), core);

        gl_FragColor = vec4(col, clamp(shape * 1.15, 0.0, 0.96));
      }
    `,
  });

  const emberMat = new T.MeshStandardMaterial({
    color: 0x3a1808,
    emissive: 0xff5512,
    emissiveIntensity: 1.8,
    roughness: 0.9,
  });

  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = haloCanvas.height = 128;
  const hctx = haloCanvas.getContext('2d');
  const hgrad = hctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  hgrad.addColorStop(0, 'rgba(255, 170, 75, 0.42)');
  hgrad.addColorStop(0.5, 'rgba(255, 100, 20, 0.16)');
  hgrad.addColorStop(1, 'rgba(255, 50, 0, 0.0)');
  hctx.fillStyle = hgrad;
  hctx.fillRect(0, 0, 128, 128);
  const haloTex = new T.CanvasTexture(haloCanvas);
  haloTex.colorSpace = T.SRGBColorSpace;
  const haloMat = new T.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending });

  const flameGeo = new T.PlaneGeometry(0.76, 1.08);
  const flames = [];

  brazierCenters.forEach((b, idx) => {
    cyl(b.x, b.y - 0.42, b.z, 0.38, 0.88, BRONZE);
    cyl(b.x, b.y + 0.04, b.z, 0.58, 0.18, BRASS);
    // Glowing charcoal ember bed inside bowl
    const embers = new T.Mesh(new T.CylinderGeometry(0.42, 0.36, 0.10, 12), emberMat);
    embers.position.set(b.x, b.y + 0.12, b.z);
    scene.add(embers);

    // 3 intersecting vertical flame planes so fire reads richly from every angle
    const fg = new T.Group();
    fg.position.set(b.x, b.y + 0.16, b.z);
    for (let p = 0; p < 3; p++) {
      const plane = new T.Mesh(flameGeo, fireMat);
      plane.position.y = 0.50;
      plane.rotation.y = (p / 3) * Math.PI;
      fg.add(plane);
    }
    const halo = new T.Sprite(haloMat);
    halo.position.y = 0.48;
    halo.scale.set(1.5, 1.5, 1);
    fg.add(halo);
    scene.add(fg);
    flames.push({ fg, halo });

    if (idx < 4) {
      const pt = new T.PointLight(0xff8c2e, 2.6, 18, 1.5);
      pt.position.set(b.x, b.y + 0.65, b.z);
      scene.add(pt);
    }
  });

  // --- Continuous Stone Pathways, Dark Curbstones, Brass Guide Strips, Bollard Lights & Environmental Lore Props ---
  const CURB_DARK = 0x3b444f;
  // North Highland -> Central South Approach -> Auction Hall -> West Outpost continuous inlaid walkway
  box(CURB_DARK, 0, 1.21, -14.8, 0.24, 0.04, 15.0);
  box(BRASS, -2.1, 1.215, -14.5, 0.10, 0.03, 14.2);
  box(BRASS, 2.1, 1.215, -14.5, 0.10, 0.03, 14.2);
  // Corner inlaid compass mosaic square in Tide Temple forecourt
  box(CURB_DARK, 0, 1.212, -16.0, 5.6, 0.03, 5.6);
  box(WARM_STONE, 0, 1.218, -16.0, 4.6, 0.03, 4.6);
  // Continuous curbstones & brass guide lines along East & West bridge axes
  box(CURB_DARK, -2.6, 0.02, 9.5, 0.28, 0.06, 21.0);
  box(CURB_DARK, 2.6, 0.02, 9.5, 0.28, 0.06, 21.0);
  box(BRASS, 0, 0.025, 9.5, 0.10, 0.04, 20.5);
  box(CURB_DARK, 16.0, 0.02, 20.5, 31.0, 0.06, 0.28);
  box(CURB_DARK, 16.0, 0.02, 25.5, 31.0, 0.06, 0.28);
  box(BRASS, 16.0, 0.025, 23.0, 30.0, 0.04, 0.10);
  box(CURB_DARK, -20.0, 0.02, 20.5, 31.0, 0.06, 0.28);
  box(CURB_DARK, -20.0, 0.02, 25.5, 31.0, 0.06, 0.28);
  box(BRASS, -20.0, 0.025, 23.0, 30.0, 0.04, 0.10);

  // Bronze low bollard lights along the continuous pathways
  const bollardGlowMat = new T.MeshBasicMaterial({ color: 0xffd27d });
  for (const [lx, ly, lz] of [
    [-3.4, 1.2, -10.0], [3.4, 1.2, -10.0], [-3.4, 1.2, -20.5], [3.4, 1.2, -20.5],
    [16.0, 0.0, 20.8], [24.0, 0.0, 20.8], [-16.0, 0.0, 20.8], [-28.0, 0.0, 20.8],
    [-31.6, 0.0, 12.0], [-36.4, 0.0, 12.0],
  ]) {
    cyl(lx, ly + 0.42, lz, 0.11, 0.84, BRONZE);
    box(BRASS, lx, ly + 0.88, lz, 0.28, 0.08, 0.28);
    const gl = new T.Mesh(new T.BoxGeometry(0.16, 0.18, 0.16), bollardGlowMat);
    gl.position.set(lx, ly + 0.72, lz);
    scene.add(gl);
  }

  // Rope bollards along safe-zone edge (with open path gaps!)
  for (const [rx, rz] of [[-10.2, -8.2], [-13.0, -8.2], [10.2, -8.2], [13.0, -8.2]]) {
    cyl(rx, 1.55, rz, 0.12, 0.7, STEEL_DARK);
    ball(BRASS, rx, 1.94, rz, 0.12, 0.12, 0.12);
  }

  // 3 Interactive Environmental Lore Props (Rubbing Table / Auction Ledger / Red-Player Scratchings)
  const loreRubbingPos = new T.Vector3(10.2, 1.2, -17.6);
  box(WARM_STONE, 10.2, 1.58, -17.6, 1.55, 0.76, 0.92);
  box(WHITE_STONE, 10.2, 1.98, -17.6, 1.28, 0.06, 0.72);
  box(BRASS, 10.2, 2.02, -17.6, 0.48, 0.04, 0.34); // Salt-etched rubbing sheet
  addSolid(10.2, -17.6, 1.55, 0.92);

  const loreLedgerPos = new T.Vector3(28.0, 0.5, 4.6);
  box(WOOD_DARK, 28.0, 1.02, 4.6, 0.95, 1.04, 0.65);
  box(0xe2d8c5, 28.0, 1.56, 4.6, 0.62, 0.07, 0.44); // Open auction ledger
  addSolid(28.0, 4.6, 0.95, 0.65);

  const loreScratchPos = new T.Vector3(-28.0, 0.0, -6.8);
  box(0x8c2828, -28.0, 0.95, -7.02, 1.2, 0.22, 0.06); // Red-player warning marks on outpost wall

  // Carved Stone Benches with brass armrests flanking Tide Temple safe zone
  for (const [bx, bz, rot] of [[-12.5, -12.0, Math.PI / 2], [-12.5, -18.5, Math.PI / 2], [12.5, -12.0, Math.PI / 2], [-3.8, -22.2, 0]]) {
    box(WARM_STONE, bx, 1.48, bz, 2.2, 0.18, 0.68, 0, rot, 0);
    box(SALT_STONE, bx - Math.cos(rot) * 0.8, 1.30, bz - Math.sin(rot) * 0.8, 0.24, 0.28, 0.62, 0, rot, 0);
    box(SALT_STONE, bx + Math.cos(rot) * 0.8, 1.30, bz + Math.sin(rot) * 0.8, 0.24, 0.28, 0.62, 0, rot, 0);
    box(BRASS, bx - Math.cos(rot) * 1.0, 1.66, bz - Math.sin(rot) * 1.0, 0.12, 0.22, 0.68, 0, rot, 0);
    box(BRASS, bx + Math.cos(rot) * 1.0, 1.66, bz + Math.sin(rot) * 1.0, 0.12, 0.22, 0.68, 0, rot, 0);
  }
  // 6 Iron Hanging-Lantern Posts along North Highland steps & bridge approaches
  const lanternBulbMat = new T.MeshBasicMaterial({ color: 0xffd27d });
  for (const [lx, ly, lz] of [[-6.8, 1.2, -7.8], [6.8, 1.2, -7.8], [-15.2, 1.2, -8.8], [15.2, 1.2, -8.8], [-4.8, 0.0, 6.0], [4.8, 0.0, 6.0]]) {
    cyl(lx, ly + 1.55, lz, 0.08, 3.1, STEEL_DARK);
    box(BRASS, lx, ly + 3.12, lz, 0.42, 0.12, 0.42);
    const bulb = new T.Mesh(new T.OctahedronGeometry(0.18, 0), lanternBulbMat);
    bulb.position.set(lx, ly + 2.86, lz);
    scene.add(bulb);
  }
  // Carved Safe-Zone Tide Bulletin Stele + Salt-Merchant Cargo Crates
  box(SALT_STONE, 5.2, 2.05, -13.2, 1.35, 1.7, 0.34);
  box(BRASS, 5.2, 2.95, -13.2, 1.48, 0.12, 0.42);
  box(WOOD_DARK, -14.2, 1.58, -14.5, 1.05, 0.78, 0.95);
  box(WOOD_DARK, -13.2, 1.52, -15.2, 0.78, 0.66, 0.78);
  box(WHITE_STONE, -14.1, 2.04, -14.5, 0.42, 0.16, 0.42); // Salt crystal tray on crate
  // Graduated Tide-Gauge Stone Markers (brass 1.15m & copper 2.0m bands) beside causeway water edge
  for (const [gx, gz] of [[6.2, 12.0], [-6.2, 12.0], [26.2, 14.0]]) {
    cyl(gx, 0.2, gz, 0.24, 3.6, SALT_STONE);
    box(BRASS, gx, 0.85, gz, 0.56, 0.09, 0.56);
    box(COPPER, gx, 1.65, gz, 0.56, 0.09, 0.56);
  }

  // --- 3D Dynamic Quest Objective Beacon (tracks current step: 1 -> 2 -> 3 -> Boss Entrance) ---
  const beaconGroup = new T.Group();
  const beaconBeamMat = new T.MeshBasicMaterial({
    color: 0x4ca3dd,
    transparent: true,
    opacity: 0.24,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const beaconBeam = new T.Mesh(new T.CylinderGeometry(0.28, 0.52, 26, 12, 1, true), beaconBeamMat);
  beaconBeam.position.y = 13.0;
  const beaconDiamond = new T.Mesh(
    new T.OctahedronGeometry(0.55, 0),
    new T.MeshBasicMaterial({ color: 0x9be2ff, wireframe: false, transparent: true, opacity: 0.9 })
  );
  beaconDiamond.position.y = 4.2;
  beaconGroup.add(beaconBeam, beaconDiamond);
  scene.add(beaconGroup);

  // Causeway balustrades trimmed strictly to bridge span (z = 14..20), leaving North/South entry intersections completely open!
  for (let z = 14.5; z <= 19.5; z += 2.5) {
    box(WHITE_STONE, 27.1, 0.55, z, 0.24, 1.1, 0.24);
    box(WHITE_STONE, 32.9, 0.55, z, 0.24, 1.1, 0.24);
  }
  box(WARM_STONE, 27.1, 1.12, 17.0, 0.32, 0.14, 5.4);
  box(WARM_STONE, 32.9, 1.12, 17.0, 0.32, 0.14, 5.4);

  return {
    tokenPos,
    lighthousePos,
    valvePos,
    loreRubbingPos,
    loreLedgerPos,
    loreScratchPos,
    getFloorHeight(x, z) {
      if (x >= -17 && x <= 17 && z >= -37 && z <= -7) return 1.2;
      if (x >= -8 && x <= 8 && z > -7 && z <= -2) {
        return Math.max(0, ((-2 - z) / 5) * 1.2);
      }
      // Auction Hall raised plinth (top y = 0.50m)
      if (x >= 21.8 && x <= 42.2 && z >= -8.2 && z <= 12.2) return 0.5;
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
    update(t, dt, { tokenObtained, beamLocked, calibrated, dusk, floodWetness = 0 }) {
      floodWetUniform.value = floodWetness;
      const stutter = !calibrated && Math.sin(t * 2.1) > 0.88 ? 0.15 : 1.0;
      pendulumPivot.rotation.z = Math.sin(t * 1.45) * 0.16 * stutter;
      gear1.rotation.z += dt * 0.55 * stutter;
      gear2.rotation.z -= dt * 0.73 * stutter;
      valveWheel.rotation.z = calibrated ? t * 0.4 : 0;

      // Update 3D Quest Objective Beacon to active step
      if (!tokenObtained) {
        beaconGroup.position.set(36.2, 0.5, 2.0);
        beaconBeamMat.color.setHex(0x4ca3dd);
      } else if (!beamLocked) {
        beaconGroup.position.set(-33.5, 0.0, 24.0);
        beaconBeamMat.color.setHex(0xffc966);
      } else if (!calibrated) {
        beaconGroup.position.set(0.0, 1.2, -25.8);
        beaconBeamMat.color.setHex(0x52e0a8);
      } else {
        beaconGroup.position.set(0.0, -0.3, 34.0);
        beaconBeamMat.color.setHex(0xc9a96e);
      }
      beaconDiamond.rotation.y = t * 2.1;
      beaconDiamond.position.y = 4.2 + Math.sin(t * 3.0) * 0.35;
      beaconBeamMat.opacity = 0.18 + 0.08 * Math.sin(t * 2.4);

      // Step 1 token animation
      tokenCrystal.visible = !tokenObtained;
      tokenCrystal.rotation.y = t * 1.4;
      tokenCrystal.position.y = 2.08 + Math.sin(t * 2.6) * 0.12;

      // Step 2 lighthouse beam orientation (smooth turn to lock onto South lake center, strictly South/SW when patrolling!)
      if (beamLocked) {
        beamTargetVec.lerp(new T.Vector3(0.0, 0.8, 38.0), Math.min(1, dt * 1.8));
        beamMat.color.setHex(0x88d4ff);
        beamMat.opacity = 0.28 + 0.14 * dusk;
        beamCoreMat.color.setHex(0xd4f2ff);
        beamCoreMat.opacity = 0.42 + 0.14 * dusk;
        beamSpot.color.setHex(0x88d4ff);
        beamSpot.intensity = 4.2;
        lighthouseWheel.rotation.z += dt * 0.6;
      } else {
        const s = 0.5 + 0.5 * Math.sin(t * 0.45);
        beamTargetVec.set(-58.0 + s * 66.0, 1.5, 58.0 + s * 18.0);
        beamMat.color.setHex(0xffd27d);
        beamMat.opacity = 0.22 + 0.14 * dusk;
        beamCoreMat.color.setHex(0xfff0c8);
        beamCoreMat.opacity = 0.34 + 0.14 * dusk;
        beamSpot.color.setHex(0xffe4a0);
        beamSpot.intensity = 3.2;
      }
      beamPivot.lookAt(beamTargetVec);
      beamSpot.target.position.copy(beamTargetVec);

      fireUniforms.uTime.value = t;
      flames.forEach((f, i) => {
        const pulse = Math.sin(t * 9.0 + i * 1.9);
        f.halo.scale.setScalar(1.42 + 0.18 * pulse);
      });
      domeMat.emissiveIntensity = 0.72 + 0.88 * dusk;
    },
  };
}
