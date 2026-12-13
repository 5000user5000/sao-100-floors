/**
 * SAO 100 Floors — Cinema-Grade Three.js Floating Castle of Steel Observatory
 * Features:
 *   - Custom GLSL twilight-to-sunrise sky dome with volumetric sun glow, crepuscular rays & upper cosmos
 *   - Multi-layer luminous sunlit cloud ocean swirling beneath the castle keel
 *   - 100-tier beveled citadel InstancedMesh + glowing landmark town light bands + medieval perimeter spires
 *   - Rugged layered rock-and-steel floating keel + cantilevered 10km rim trusses + orbiting satellite rock shards
 *   - Cascading waterfall mist ribbons plunging from Floor 1 into the clouds below
 *   - Floor 100 Ruby Palace crown beacon + astrolabe brass elevation rings + 3D floor raycasting
 */

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';

function createSoftCloudTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Layered organic puff clusters for painterly cloud depth
  const puffs = [
    [128, 134, 96, 0.42],
    [86, 138, 66, 0.34],
    [172, 136, 70, 0.34],
    [128, 102, 72, 0.38],
    [104, 118, 56, 0.28],
    [156, 116, 58, 0.28]
  ];
  for (const [x, y, r, a] of puffs) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255, 246, 228, ${a})`);
    g.addColorStop(0.45, `rgba(218, 198, 168, ${a * 0.55})`);
    g.addColorStop(0.8, `rgba(88, 96, 122, ${a * 0.16})`);
    g.addColorStop(1, 'rgba(10, 12, 18, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowTexture(inner, mid, outer) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.32, mid);
  g.addColorStop(0.7, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function createWaterfallTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(248, 244, 235, 0.0)');
  g.addColorStop(0.12, 'rgba(248, 244, 235, 0.65)');
  g.addColorStop(0.55, 'rgba(216, 224, 235, 0.35)');
  g.addColorStop(1, 'rgba(216, 224, 235, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(18, 0, 28, 256);
  // Bright core stream
  ctx.fillStyle = 'rgba(255, 252, 245, 0.35)';
  ctx.fillRect(28, 16, 8, 180);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function mountAincradScene({ canvas, floorsData, onHoverFloor, onSelectFloor }) {
  if (!canvas) return () => {};
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
  } catch {
    return () => {};
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x11131b, 0.028);

  const camera = new THREE.PerspectiveCamera(37, 1, 0.1, 140);

  /* =========================================================
   * 1. CUSTOM GLSL ATMOSPHERIC SKY DOME (Sunrise Horizon + Twilight Zenith + God-Rays)
   * ========================================================= */
  const skyUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.58, 0.16, -0.78).normalize() }
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

        // Rich atmospheric vertical palette: abyss -> warm horizon haze -> slate-indigo zenith
        vec3 colAbyss    = vec3(0.032, 0.036, 0.052);
        vec3 colHorizon  = vec3(0.165, 0.145, 0.155);
        vec3 colMidSky   = vec3(0.072, 0.088, 0.135);
        vec3 colZenith   = vec3(0.028, 0.034, 0.062);

        vec3 col = mix(colAbyss, colHorizon, smoothstep(0.28, 0.48, h));
        col = mix(col, colMidSky, smoothstep(0.47, 0.68, h));
        col = mix(col, colZenith, smoothstep(0.66, 0.96, h));

        // Sunlit champagne-gold atmospheric bloom behind the floating castle
        float sunDot = max(dot(dir, uSunDir), 0.0);
        vec3 sunWarm = vec3(0.88, 0.72, 0.48);
        vec3 rubyTint = vec3(0.62, 0.20, 0.26);
        col += sunWarm * pow(sunDot, 5.0) * 0.42;
        col += sunWarm * pow(sunDot, 28.0) * 0.55;
        col += rubyTint * pow(sunDot, 2.6) * smoothstep(0.55, 0.38, h) * 0.22;

        // Subtle animated crepuscular god-ray shafts fanning from the sun direction
        float angle = atan(dir.y - uSunDir.y, dir.x - uSunDir.x);
        float rays = sin(angle * 11.0 + uTime * 0.18) * 0.5 + 0.5;
        rays *= sin(angle * 19.0 - uTime * 0.11) * 0.5 + 0.5;
        float rayMask = pow(sunDot, 3.2) * smoothstep(0.32, 0.52, h);
        col += vec3(0.95, 0.84, 0.62) * rays * rayMask * 0.16;

        // Crisp subtle upper-dome starlight
        vec2 starUv = floor(dir.xz / (abs(dir.y) + 0.15) * 95.0);
        float s = hash(starUv);
        float starMask = smoothstep(0.58, 0.92, h) * step(0.9945, s);
        float twinkle = 0.65 + 0.35 * sin(uTime * 1.8 + s * 80.0);
        col += vec3(0.96, 0.93, 0.86) * starMask * twinkle * 0.7;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(75, 40, 28), skyMat);
  scene.add(skyDome);

  /* =========================================================
   * 2. LIGHTING RIG (Dramatic Golden Rim + Cool Sky Fill + Ruby Summit)
   * ========================================================= */
  scene.add(new THREE.HemisphereLight(0xd9e1f2, 0x3b2c20, 0.62));

  const sunKey = new THREE.DirectionalLight(0xffe1b5, 2.55);
  sunKey.position.set(11, 8, 6);
  scene.add(sunKey);

  const rimCool = new THREE.DirectionalLight(0x88a5cc, 1.25);
  rimCool.position.set(-10, 5, -7);
  scene.add(rimCool);

  const cloudBounce = new THREE.DirectionalLight(0xc9a96e, 0.75);
  cloudBounce.position.set(2, -9, 3);
  scene.add(cloudBounce);

  /* =========================================================
   * 3. FLOATING CASTLE ROOT & ARCHITECTURAL CITADEL
   * ========================================================= */
  const castleRoot = new THREE.Group();
  scene.add(castleRoot);

  function updateLayoutOffset() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    castleRoot.position.x = w > 960 ? 2.15 : 0;
  }

  // Radiant Sun Halo Sprite positioned softly behind castle silhouette
  const sunHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createGlowTexture('rgba(255,244,218,0.55)', 'rgba(201,169,110,0.22)', 'rgba(179,40,59,0.06)'),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  sunHalo.scale.set(14, 14, 1);
  sunHalo.position.set(1.8, 0.9, -4.5);
  castleRoot.add(sunHalo);

  // 3A. 100 Architectural Citadel Tiers (Single InstancedMesh — 60fps!)
  const tierCount = 100;
  const tierGeo = new THREE.CylinderGeometry(0.955, 1.0, 0.044, 48, 1, false);
  const tierMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.68,
    roughness: 0.34
  });
  const tierMesh = new THREE.InstancedMesh(tierGeo, tierMat, tierCount);
  castleRoot.add(tierMesh);

  const floorStatusMap = new Map(floorsData.map(f => [f.floor, f]));
  const dummy = new THREE.Object3D();
  const baseColors = [];
  const tmpColor = new THREE.Color();

  // Helper matching exact castle profile radius & Y for placing towers/spires/windows
  function tierY(floorNum) {
    return -1.55 + ((floorNum - 1) / 99) * 5.0;
  }
  function tierRadius(floorNum) {
    const t = (floorNum - 1) / 99;
    return 2.52 * Math.pow(1 - t * 0.895, 1.15) + 0.13;
  }

  for (let i = 0; i < tierCount; i++) {
    const floorNum = i + 1;
    const y = tierY(floorNum);
    const r = tierRadius(floorNum);
    const isMajor = floorNum === 1 || floorNum === 10 || floorNum === 22 || floorNum === 50 || floorNum === 75 || floorNum === 100;
    const hScale = isMajor ? 1.55 : (floorNum % 5 === 0 ? 1.18 : 0.9);

    dummy.position.set(0, y, 0);
    dummy.rotation.set(0, i * 0.08, 0);
    dummy.scale.set(r, hScale, r);
    dummy.updateMatrix();
    tierMesh.setMatrixAt(i, dummy.matrix);

    const info = floorStatusMap.get(floorNum);
    if (floorNum === 100) {
      tmpColor.setHex(0xd94b5f); // Ruby Palace Summit
    } else if (info && info.status === 'complete') {
      tmpColor.setHex(0xf4e0b2); // Illuminated Gold
    } else if (info && info.status === 'draft') {
      tmpColor.setHex(0xd6b475); // Active Brass Glow
    } else if (floorNum === 1) {
      tmpColor.setHex(0xc9a96e); // Town of Beginnings
    } else if (floorNum === 22 || floorNum === 47 || floorNum === 56) {
      tmpColor.setHex(0x46584b); // Subtle Emerald Forest / Garden Terraces
    } else if (info && info.canon_anchor) {
      tmpColor.setHex(0x706658); // Limestone & Bronze Canon Anchor
    } else {
      tmpColor.setHex(i % 2 === 0 ? 0x323642 : 0x262933); // Forged Wrought Iron
    }
    baseColors.push(tmpColor.clone());
    tierMesh.setColorAt(i, tmpColor);
  }
  tierMesh.instanceMatrix.needsUpdate = true;
  tierMesh.instanceColor.needsUpdate = true;

  // 3B. Miniature Cathedral Spires & Watchtowers perched on major floor rims (InstancedMesh)
  const spireFloors = [1, 1, 5, 10, 22, 35, 50, 61, 75, 90];
  const spirePlacements = [];
  for (const fn of spireFloors) {
    const r = tierRadius(fn) * 0.93;
    const y = tierY(fn) + 0.03;
    const count = Math.max(6, Math.round(r * 7));
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + fn * 0.37;
      const jitter = 0.88 + ((k * 17 + fn * 13) % 10) * 0.022;
      spirePlacements.push({
        x: Math.cos(a) * r * jitter,
        y,
        z: Math.sin(a) * r * jitter,
        h: 0.14 + ((k * 7 + fn) % 5) * 0.045,
        w: 0.032 + ((k * 3) % 3) * 0.01
      });
    }
  }
  const spireGeo = new THREE.ConeGeometry(1, 1, 5);
  spireGeo.translate(0, 0.5, 0);
  const spireInstMat = new THREE.MeshStandardMaterial({
    color: 0xb9aa92,
    metalness: 0.55,
    roughness: 0.42
  });
  const spiresMesh = new THREE.InstancedMesh(spireGeo, spireInstMat, spirePlacements.length);
  spirePlacements.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, idx * 0.5, 0);
    dummy.scale.set(p.w, p.h, p.w);
    dummy.updateMatrix();
    spiresMesh.setMatrixAt(idx, dummy.matrix);
  });
  spiresMesh.instanceMatrix.needsUpdate = true;
  castleRoot.add(spiresMesh);

  // 3C. Warm Glowing City Window Sparks encircling key inhabited floors
  const windowPositions = [];
  const cityFloors = [1, 2, 4, 10, 22, 47, 50, 55, 61, 74, 75, 100];
  for (const fn of cityFloors) {
    const r = tierRadius(fn) * 0.98;
    const y = tierY(fn) + 0.035;
    const count = Math.max(10, Math.round(r * 16));
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + fn;
      windowPositions.push(Math.cos(a) * r, y + (Math.random() - 0.5) * 0.03, Math.sin(a) * r);
    }
  }
  const winGeo = new THREE.BufferGeometry();
  winGeo.setAttribute('position', new THREE.Float32BufferAttribute(windowPositions, 3));
  const winMat = new THREE.PointsMaterial({
    map: createGlowTexture('rgba(255,244,210,1)', 'rgba(230,192,120,0.6)', 'rgba(230,192,120,0)'),
    size: 0.095,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  castleRoot.add(new THREE.Points(winGeo, winMat));

  // 3D. Layered Rugged Floating Rock-and-Iron Underside Keel + Hanging Steel Trusses
  const keelGroup = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x24262e,
    metalness: 0.62,
    roughness: 0.55,
    flatShading: true
  });
  const keelParts = [
    { r: 2.38, h: 1.85, y: -2.52, segs: 14, rot: 0 },
    { r: 1.65, h: 2.35, y: -2.85, segs: 9,  rot: 0.4 },
    { r: 0.82, h: 2.65, y: -3.25, segs: 7,  rot: 1.1 }
  ];
  for (const kp of keelParts) {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(kp.r, kp.h, kp.segs, 3), rockMat);
    mesh.rotation.x = Math.PI;
    mesh.rotation.y = kp.rot;
    mesh.position.y = kp.y;
    keelGroup.add(mesh);
  }
  const keelWire = new THREE.Mesh(
    new THREE.ConeGeometry(2.44, 1.92, 16, 4, true),
    new THREE.MeshBasicMaterial({ color: 0xc9a96e, wireframe: true, transparent: true, opacity: 0.22 })
  );
  keelWire.rotation.x = Math.PI;
  keelWire.position.y = -2.54;
  keelGroup.add(keelWire);
  castleRoot.add(keelGroup);

  // 3E. 8 Monumental Steel Buttress Arches + Outward Cantilevered Sky-Piers
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x9b845b, metalness: 0.84, roughness: 0.28 });
  for (let r = 0; r < 8; r++) {
    const a = (r / 8) * Math.PI * 2;
    const pts = [
      new THREE.Vector3(Math.cos(a) * 0.26, 3.35, Math.sin(a) * 0.26),
      new THREE.Vector3(Math.cos(a) * 1.24, 1.15, Math.sin(a) * 1.24),
      new THREE.Vector3(Math.cos(a) * 2.66, -1.52, Math.sin(a) * 2.66),
      new THREE.Vector3(Math.cos(a) * 3.16, -1.68, Math.sin(a) * 3.16),
      new THREE.Vector3(Math.cos(a) * 2.35, -2.35, Math.sin(a) * 2.35),
      new THREE.Vector3(Math.cos(a) * 0.34, -3.95, Math.sin(a) * 0.34)
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    castleRoot.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.02, 6, false), ribMat));
  }

  // 3F. Cascading Waterfall Mist Ribbons falling off Floor 1 rim into the clouds!
  const waterfallTex = createWaterfallTexture();
  const waterfallMat = new THREE.MeshBasicMaterial({
    map: waterfallTex,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const waterfallAngles = [0.42, 2.15, 3.92, 5.4];
  waterfallAngles.forEach(a => {
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 2.35), waterfallMat);
    wf.position.set(Math.cos(a) * 2.62, -2.72, Math.sin(a) * 2.62);
    wf.lookAt(Math.cos(a) * 5, -2.72, Math.sin(a) * 5);
    castleRoot.add(wf);
  });

  // 3G. Orbiting Satellite Floating Rock Shards (Defying Gravity!)
  const shardGeo = new THREE.DodecahedronGeometry(0.14, 0);
  const shardCount = 14;
  const shards = [];
  for (let i = 0; i < shardCount; i++) {
    const m = new THREE.Mesh(shardGeo, rockMat);
    const a = (i / shardCount) * Math.PI * 2 + 0.3;
    const rad = 3.1 + (i % 4) * 0.55;
    const baseY = -2.4 + (i % 5) * 0.72;
    m.scale.set(0.6 + (i % 3) * 0.35, 0.9 + (i % 2) * 0.6, 0.55 + (i % 3) * 0.25);
    m.position.set(Math.cos(a) * rad, baseY, Math.sin(a) * rad);
    castleRoot.add(m);
    shards.push({ mesh: m, angle: a, rad, baseY, speed: 0.03 + (i % 4) * 0.012, phase: i * 1.3 });
  }

  // 3H. Floor 100 Ruby Palace Crown Spire & Volumetric Crimson-Gold Beacon
  const spireMat = new THREE.MeshStandardMaterial({
    color: 0xd94b5f,
    emissive: 0xb3283b,
    emissiveIntensity: 1.8,
    metalness: 0.45,
    roughness: 0.18
  });
  const rubySpire = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), spireMat);
  rubySpire.scale.set(0.8, 2.4, 0.8);
  rubySpire.position.y = 3.72;
  castleRoot.add(rubySpire);

  const rubyHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createGlowTexture('rgba(255,215,215,0.9)', 'rgba(217,75,95,0.45)', 'rgba(201,169,110,0.0)'),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  rubyHalo.scale.set(1.5, 1.5, 1);
  rubyHalo.position.y = 3.75;
  castleRoot.add(rubyHalo);

  const rubyLight = new THREE.PointLight(0xd94b5f, 3.6, 6.0, 2);
  rubyLight.position.set(0, 3.75, 0);
  castleRoot.add(rubyLight);

  // 3I. Architectural Brass Astrolabe Elevation Rings
  const ringSpecs = [
    { r: 3.35, y: -1.55, opacity: 0.24, tiltX: 0, tiltZ: 0 },
    { r: 1.88, y: 0.95, opacity: 0.19, tiltX: 0.06, tiltZ: -0.04 },
    { r: 0.78, y: 3.55, opacity: 0.34, tiltX: 0.12, tiltZ: 0.08 },
    { r: 4.1,  y: 0.85, opacity: 0.1,  tiltX: 1.15, tiltZ: 0.32 }
  ];
  const ringMeshes = ringSpecs.map(s => {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(s.r, 0.0085, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0xc9a96e, transparent: true, opacity: s.opacity })
    );
    mesh.rotation.x = Math.PI / 2 + s.tiltX;
    mesh.rotation.z = s.tiltZ;
    mesh.position.y = s.y;
    castleRoot.add(mesh);
    return mesh;
  });

  /* =========================================================
   * 4. MULTI-LAYER VOLUMETRIC-FEELING SUNLIT CLOUD SEA & EMBERS
   * ========================================================= */
  const cloudTex = createSoftCloudTexture();
  const cloudGroup = new THREE.Group();
  scene.add(cloudGroup);

  const cloudPuffs = [];
  for (let i = 0; i < 46; i++) {
    const isNear = i < 20;
    const mat = new THREE.SpriteMaterial({
      map: cloudTex,
      color: i % 3 === 0 ? 0xffe9c7 : (i % 3 === 1 ? 0xd9d2c5 : 0x8992a8),
      transparent: true,
      opacity: isNear ? 0.26 : 0.18,
      depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    const angle = (i / 46) * Math.PI * 2 + Math.random() * 0.4;
    const dist = isNear ? (2.6 + Math.random() * 4.5) : (5.5 + Math.random() * 9.0);
    const y = isNear ? (-2.65 - Math.random() * 1.7) : (-3.3 - Math.random() * 2.5);
    const size = isNear ? (3.6 + Math.random() * 2.8) : (6.0 + Math.random() * 5.2);
    sp.scale.set(size * 1.45, size * 0.72, 1);
    sp.position.set(Math.cos(angle) * dist + 1.5, y, Math.sin(angle) * dist - 1.5);
    cloudGroup.add(sp);
    cloudPuffs.push({ sprite: sp, angle, dist, y, speed: (isNear ? 0.018 : 0.009) * (i % 2 === 0 ? 1 : 0.7) });
  }

  // Rising Golden Atmospheric Dust Motes
  const emberCount = 190;
  const emberPos = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = 1.4 + Math.random() * 7.2;
    emberPos[i * 3] = Math.cos(a) * rad;
    emberPos[i * 3 + 1] = -3.4 + Math.random() * 8.4;
    emberPos[i * 3 + 2] = Math.sin(a) * rad;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const embers = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      map: createGlowTexture('rgba(255,244,218,0.95)', 'rgba(201,169,110,0.4)', 'rgba(201,169,110,0)'),
      size: 0.14,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  castleRoot.add(embers);

  /* =========================================================
   * 5. CAMERA PRESETS, SMOOTH ORBIT & 3D RAYCASTING
   * ========================================================= */
  const presets = {
    overview: { pos: new THREE.Vector3(0.0, 0.75, 11.2), look: new THREE.Vector3(0, 0.35, 0) },
    base:     { pos: new THREE.Vector3(0.3, -2.35, 7.8), look: new THREE.Vector3(0, -1.05, 0) },
    summit:   { pos: new THREE.Vector3(0.2, 3.85, 5.5),  look: new THREE.Vector3(0, 2.85, 0) }
  };
  let targetCamPos = presets.overview.pos.clone();
  let targetLookAt = presets.overview.look.clone();
  const currentLookAt = presets.overview.look.clone();
  camera.position.copy(targetCamPos);

  let isDragging = false;
  let prevX = 0, prevY = 0;
  let targetRotY = -0.32;
  let targetRotX = 0.06;
  let hoveredIdx = -1;
  let selectedIdx = 0;
  let isWireframe = false;

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(-99, -99);
  const highlightColor = new THREE.Color(0xfff5dc);

  function applyTierColors() {
    for (let i = 0; i < tierCount; i++) {
      if (i === hoveredIdx || i === selectedIdx) {
        tierMesh.setColorAt(i, highlightColor);
      } else {
        tierMesh.setColorAt(i, baseColors[i]);
      }
    }
    tierMesh.instanceColor.needsUpdate = true;
  }

  canvas.addEventListener('pointerdown', e => {
    isDragging = true;
    prevX = e.clientX;
    prevY = e.clientY;
  });
  window.addEventListener('pointerup', () => { isDragging = false; });
  canvas.addEventListener('pointermove', e => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    if (isDragging) {
      targetRotY += (e.clientX - prevX) * 0.0068;
      targetRotX = Math.max(-0.38, Math.min(0.42, targetRotX + (e.clientY - prevY) * 0.0038));
      prevX = e.clientX;
      prevY = e.clientY;
    }
  });
  canvas.addEventListener('click', () => {
    if (hoveredIdx >= 0) {
      const f = floorStatusMap.get(hoveredIdx + 1);
      if (f && onSelectFloor) onSelectFloor(f);
    }
  });

  document.querySelectorAll('.cam-btn[data-cam]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.cam-btn[data-cam]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const p = presets[btn.dataset.cam];
      if (p) {
        targetCamPos = p.pos.clone();
        targetLookAt = p.look.clone();
      }
    });
  });

  const btnWire = document.getElementById('btn-wireframe');
  if (btnWire) {
    btnWire.addEventListener('click', () => {
      isWireframe = !isWireframe;
      btnWire.classList.toggle('active', isWireframe);
      tierMat.wireframe = isWireframe;
      rockMat.wireframe = isWireframe;
      spireInstMat.wireframe = isWireframe;
    });
  }

  updateLayoutOffset();
  window.addEventListener('resize', updateLayoutOffset);

  let heroInView = true;
  const heroEl = document.querySelector('.hero');
  if (heroEl) {
    new IntersectionObserver(entries => {
      heroInView = entries[0].isIntersecting;
    }, { threshold: 0.02 }).observe(heroEl);
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    if (!heroInView) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();
    skyUniforms.uTime.value = elapsed;

    if (!isDragging && !reducedMotion) {
      targetRotY += dt * 0.095;
    }

    castleRoot.rotation.y += (targetRotY - castleRoot.rotation.y) * 0.055;
    castleRoot.rotation.x += (targetRotX - castleRoot.rotation.x) * 0.055;

    if (!reducedMotion) {
      const baseY = window.innerWidth > 960 ? -0.1 : 0.25;
      castleRoot.position.y = baseY + Math.sin(elapsed * 0.78) * 0.12;
      rubySpire.rotation.y = elapsed * 0.65;
      rubyLight.intensity = 3.1 + Math.sin(elapsed * 2.1) * 0.85;
      waterfallTex.offset.y = -elapsed * 0.55;

      ringMeshes[0].rotation.z = elapsed * 0.04;
      ringMeshes[1].rotation.z = -elapsed * 0.07;
      ringMeshes[2].rotation.z = elapsed * 0.13;
      ringMeshes[3].rotation.y = elapsed * 0.035;

      for (const s of shards) {
        const a = s.angle + elapsed * s.speed;
        s.mesh.position.x = Math.cos(a) * s.rad;
        s.mesh.position.z = Math.sin(a) * s.rad;
        s.mesh.position.y = s.baseY + Math.sin(elapsed * 1.1 + s.phase) * 0.14;
        s.mesh.rotation.x = elapsed * 0.2 + s.phase;
        s.mesh.rotation.y = elapsed * 0.25;
      }

      for (const cp of cloudPuffs) {
        const a = cp.angle + elapsed * cp.speed;
        cp.sprite.position.x = Math.cos(a) * cp.dist + 1.5;
        cp.sprite.position.z = Math.sin(a) * cp.dist - 1.5;
      }

      embers.rotation.y = -elapsed * 0.025;
    }

    const lookOffset = targetLookAt.clone().add(new THREE.Vector3(castleRoot.position.x * 0.44, 0, 0));
    camera.position.lerp(targetCamPos, 0.055);
    currentLookAt.lerp(lookOffset, 0.065);
    camera.lookAt(currentLookAt);

    // 3D Floor Raycasting
    if (!isDragging && pointer.x >= -1 && pointer.x <= 1) {
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(tierMesh);
      const newHover = hits.length > 0 && hits[0].instanceId !== undefined ? hits[0].instanceId : -1;
      if (newHover !== hoveredIdx) {
        hoveredIdx = newHover;
        applyTierColors();
        canvas.style.cursor = hoveredIdx >= 0 ? 'pointer' : 'grab';
        if (hoveredIdx >= 0 && onHoverFloor) {
          const info = floorStatusMap.get(hoveredIdx + 1);
          if (info) onHoverFloor(info);
        }
      }
    }

    renderer.render(scene, camera);
  }
  animate();

  return (floorNum) => {
    selectedIdx = Math.max(0, Math.min(99, floorNum - 1));
    applyTierColors();
  };
}
