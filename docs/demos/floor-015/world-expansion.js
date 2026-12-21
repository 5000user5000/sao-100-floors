/**
 * SAO 100 Floors — Floor 015 Circular Disc 8.6 km Vista, Blender PBR Architecture,
 * Exhaustive Shared-Library Integration & Creature-Library Wildlife Module
 *
 * Strictly zero binary duplication: references ../../shared/*, ../floor-001/*,
 * ../../creature-library/*, and ./models/* via relative ES-module paths.
 * All instanced props are batched (1 Draw Call per archetype) with zero per-frame allocations.
 */

import * as THREE from 'three';
import {
  getFloor15Height,
  getFloor15WalkableHeight,
  extractExternalInstancedModel,
  loadExternalModel,
  injectWorldWeathering,
  BLOOM_LAYER
} from './world-assets.js';

const SHARED_LANDMARKS = '../../shared/models/landmarks/';
const SHARED_PROPS = '../../shared/models/props/';
const SHARED_WEAPONS = '../../shared/models/weapons/';
const F001_ENV = '../floor-001/models/env/';
const WINTER_PROPS = '../../shared/winter-christmas-pack/props/';
const LOCAL_MODELS = './models/';

function seededRng(seed = 15086) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeInstancedGroup(asset, items, {
  castShadow = false,
  receiveShadow = true,
  palette = null,
  frustumCulled = true,
  parent = null,
  groundFn = getFloor15WalkableHeight,
  name = ''
} = {}) {
  if (!asset || !items || !items.length) return null;
  const im = new THREE.InstancedMesh(asset.geometry, asset.material, items.length);
  if (name) im.name = name;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const c = new THREE.Color();

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const y = it.y !== undefined ? it.y : groundFn(it.x, it.z);
    p.set(it.x, y + (it.dy || 0), it.z);
    e.set(it.rx || 0, it.ry || 0, it.rz || 0);
    q.setFromEuler(e);
    const sc = it.s ?? 1;
    s.set(it.sx ?? sc, it.sy ?? sc, it.sz ?? sc);
    m.compose(p, q, s);
    im.setMatrixAt(i, m);
    if (palette && palette.length) {
      c.setHex(it.tint ?? palette[i % palette.length]);
      im.setColorAt(i, c);
    }
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.castShadow = castShadow;
  im.receiveShadow = receiveShadow;
  im.frustumCulled = frustumCulled;
  im.computeBoundingSphere();
  if (parent) parent.add(im);
  return im;
}

/* ============================================================================
 * PART 1: TRUE CIRCULAR AINCRAD DISC (R=340m) + Ø 8.6 km (R=4,300m) MACRO VISTA
 * ============================================================================ */
export function buildCircularDiscVista(scene, mats, skyUniforms) {
  const vistaRoot = new THREE.Group();
  vistaRoot.name = 'aincrad_8_6km_circular_vista';
  scene.add(vistaRoot);

  // 1a. Sheer Aincrad Underside Basalt & Steel Hull Skirt (drops from R=340m -> R=275m, y=+26m -> -125m)
  const skirtGeo = new THREE.CylinderGeometry(340, 278, 148, 96, 5, true);
  const skPos = skirtGeo.attributes.position;
  for (let i = 0; i < skPos.count; i++) {
    const x = skPos.getX(i);
    const y = skPos.getY(i); // -74 .. +74
    const z = skPos.getZ(i);
    const ang = Math.atan2(z, x);
    const t = (74 - y) / 148; // 0 top .. 1 bottom
    const crag = (Math.sin(ang * 13 + t * 4.2) * 5.5 + Math.cos(ang * 23 - t * 6.0) * 3.2) * t;
    const r = Math.hypot(x, z) + crag;
    const inFjord = Math.abs(x - Math.sin(z * 0.017) * 5.0) < 42;
    const topY = inFjord ? 0.2 : Math.min(30.0, getFloor15Height(x * 0.96, z * 0.96));
    const worldY = (1 - t) * topY + t * (-125.0);
    skPos.setXYZ(i, Math.cos(ang) * r, worldY, Math.sin(ang) * r);
  }
  skirtGeo.computeVertexNormals();
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x26313d,
    roughness: 0.92,
    metalness: 0.24,
    side: THREE.DoubleSide
  });
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  vistaRoot.add(skirtMesh);

  // 1b. Sleek Low Circular Basalt Coastal Rim Curb at r = 331m (open at North/South fjord!)
  const rimSegs = 96;
  const rimPosts = [];
  for (let i = 0; i < rimSegs; i++) {
    const ang = (i / rimSegs) * Math.PI * 2;
    const x = Math.cos(ang) * 331;
    const z = Math.sin(ang) * 331;
    const fjordX = Math.sin(z * 0.017) * 5.0;
    if (Math.abs(x - fjordX) < 46) continue;
    rimPosts.push({
      x, z,
      y: getFloor15Height(x, z) + 0.38,
      ry: -ang
    });
  }
  const rimGeo = new THREE.BoxGeometry(1.4, 1.05, 19.5);
  const rimMat = mats.basalt || new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.88, metalness: 0.14 });
  const rimIm = new THREE.InstancedMesh(rimGeo, rimMat, rimPosts.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  rimPosts.forEach((rp, i) => {
    q.setFromAxisAngle(up, rp.ry);
    m.compose(new THREE.Vector3(rp.x, rp.y, rp.z), q, new THREE.Vector3(1, 1, 1));
    rimIm.setMatrixAt(i, m);
  });
  rimIm.instanceMatrix.needsUpdate = true;
  vistaRoot.add(rimIm);

  // 1c. Macro Outer Ø 8.6 km (R = 336m .. 4,300m) Circular Terrain Ring (seamless daylight Nordic highlands!)
  const outerHeightAt = (x, z, tr = 0.5) => {
    const fjordCenterX = Math.sin(z * 0.0028) * 180.0;
    const distFromFjord = Math.abs(x - fjordCenterX);
    // Smooth widening from inner fjord half-width (48m at r=336m) -> canonical 650m gorge (325m half-width)
    const fjordHalfW = 48.0 + Math.min(1.0, tr * 2.2) * 265.0;
    const gorgeWall = Math.max(0, Math.min(1, (distFromFjord - fjordHalfW) / (28.0 + tr * 130.0)));
    const gorgeS = gorgeWall * gorgeWall * (3 - 2 * gorgeWall);
    const wave =
      Math.sin(x * 0.0032 + z * 0.0021) * 14.0 +
      Math.cos(x * 0.0018 - z * 0.0038) * 18.0 +
      Math.sin(Math.atan2(z, x) * 7.0) * 10.0 * tr;
    // Outside the fjord, ALWAYS stay cleanly >= 28m so outer water NEVER pokes through distant hills!
    const highland = Math.max(28.0, 38.0 + wave + tr * 34.0);
    const edgeLip = Math.max(0, Math.min(1, (Math.hypot(x, z) - 4040) / 260)) * 28.0;
    return -3.0 + (highland + edgeLip) * gorgeS;
  };

  const rRings = 34;
  const aSegs = 112;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let ri = 0; ri <= rRings; ri++) {
    const tr = ri / rRings;
    const r = 335 + Math.pow(tr, 1.55) * (4300 - 335);
    for (let ai = 0; ai <= aSegs; ai++) {
      const ta = ai / aSegs;
      const ang = ta * Math.PI * 2;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      const macroY = outerHeightAt(x, z, tr);
      // Seamless blend at the inner edge r=335m with actual inner disc rim height!
      let y = macroY;
      if (tr < 0.09) {
        const innerY = Math.max(-2.5, getFloor15Height(x * 0.96, z * 0.96) - 0.15);
        const bt = tr / 0.09;
        const bs = bt * bt * (3 - 2 * bt);
        y = innerY * (1 - bs) + macroY * bs;
      }
      positions.push(x, y, z);
      uvs.push(tr, ta);
    }
  }
  const stride = aSegs + 1;
  for (let ri = 0; ri < rRings; ri++) {
    for (let ai = 0; ai < aSegs; ai++) {
      const a = ri * stride + ai;
      const b = a + 1;
      const c = (ri + 1) * stride + ai;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const outerGeo = new THREE.BufferGeometry();
  outerGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  outerGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  outerGeo.setIndex(indices);
  outerGeo.computeVertexNormals();

  const outerUniforms = {
    uHorizon: skyUniforms.uHorizon,
    uZenith: skyUniforms.uZenith,
    uDusk: mats.duskUniform,
    uTime: { value: 0 },
    uWaterY: mats.waterLevelUniform
  };
  const outerMat = new THREE.ShaderMaterial({
    uniforms: outerUniforms,
    fog: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vWp;
      varying vec3 vWn;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWp = wp.xyz;
        vWn = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uHorizon, uZenith;
      uniform float uDusk, uWaterY;
      varying vec3 vWp, vWn;
      void main() {
        float dist = length(vWp.xz);
        float y = vWp.y;
        float slope = 1.0 - clamp(abs(vWn.y), 0.0, 1.0);
        // Daylight-calibrated Nordic basalt, coastal pine meadow & pale salt-line matching inner disc!
        float n = sin(vWp.x * 0.011) * cos(vWp.z * 0.010) * 0.5 + 0.5;
        float n2 = sin(vWp.x * 0.033 + vWp.z * 0.027) * 0.5 + 0.5;
        vec3 basalt = mix(vec3(0.28, 0.33, 0.38), vec3(0.38, 0.43, 0.47), n);
        vec3 highland = mix(vec3(0.29, 0.42, 0.31), vec3(0.38, 0.49, 0.35), n * 0.7 + n2 * 0.3);
        vec3 saltBand = vec3(0.74, 0.76, 0.73);
        vec3 col = mix(basalt, highland, smoothstep(14.0, 29.0, y) * (1.0 - smoothstep(0.18, 0.52, slope)));
        float saltLine = exp(-pow((y - 18.0) * 0.38, 2.0)) * smoothstep(0.16, 0.48, slope);
        col = mix(col, saltBand, saltLine * 0.45);
        // Bright crisp Nordic sun + sky hemisphere fill (matches inner PBR lighting!)
        vec3 sunDir = normalize(mix(vec3(-0.62, 0.45, 0.64), vec3(0.58, 0.25, 0.72), uDusk));
        float ndl = max(0.0, dot(normalize(vWn), sunDir));
        vec3 sunCol = mix(vec3(0.95, 0.98, 1.0), vec3(1.0, 0.56, 0.32), uDusk);
        vec3 hemiCol = mix(vec3(0.58, 0.68, 0.76), vec3(0.32, 0.25, 0.42), uDusk);
        col *= (hemiCol * 0.78 + sunCol * ndl * 0.62);
        // Smooth aerial perspective blending cleanly into bright sky horizon across 8.6 km!
        vec3 hazeDay = mix(vec3(0.68, 0.76, 0.82), uHorizon * 0.95, 0.35);
        vec3 hazeDusk = vec3(0.34, 0.26, 0.40);
        vec3 haze = mix(hazeDay, hazeDusk, uDusk * 0.82);
        float fogF = smoothstep(320.0, 4450.0, dist) * 0.78;
        col = mix(col, haze, fogF);
        // Crisp distant outpost pinpoint light clusters along dusk highlands
        float town = step(0.982, sin(vWp.x * 0.065) * cos(vWp.z * 0.072)) * smoothstep(22.0, 42.0, y);
        col += vec3(1.0, 0.68, 0.30) * town * uDusk * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const outerRingMesh = new THREE.Mesh(outerGeo, outerMat);
  outerRingMesh.renderOrder = -1;
  vistaRoot.add(outerRingMesh);

  // 1d. Macro Outer Fjord Water Ribbon (STRICTLY clipped inside bisecting fjord gorge!)
  const outerWaterGeo = new THREE.RingGeometry(332, 4280, 96, 2);
  outerWaterGeo.rotateX(-Math.PI / 2);
  const outerWaterMat = new THREE.ShaderMaterial({
    uniforms: outerUniforms,
    fog: false,
    transparent: true,
    vertexShader: /* glsl */ `
      varying vec3 vWp;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWp = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uHorizon, uZenith;
      uniform float uDusk, uTime;
      varying vec3 vWp;
      void main() {
        // Hard clip water strictly to the central North-South fjord channel so hills never show fake lakes!
        float fjordX = sin(vWp.z * 0.0028) * 180.0;
        if (abs(vWp.x - fjordX) > 360.0) discard;
        float dist = length(vWp.xz);
        float shim = sin(vWp.x * 0.04 + uTime * 0.9) * cos(vWp.z * 0.03 - uTime * 0.7) * 0.05;
        vec3 deep = mix(vec3(0.14, 0.42, 0.56), vec3(0.08, 0.14, 0.28), uDusk);
        vec3 skyRef = mix(vec3(0.64, 0.76, 0.84), vec3(0.45, 0.30, 0.44), uDusk);
        vec3 col = mix(deep, skyRef, 0.40 + shim);
        float fogF = smoothstep(380.0, 4450.0, dist) * 0.72;
        vec3 haze = mix(vec3(0.68, 0.76, 0.82), vec3(0.34, 0.26, 0.40), uDusk * 0.82);
        col = mix(col, haze, fogF);
        gl_FragColor = vec4(col, 0.94);
      }
    `
  });
  const outerWaterMesh = new THREE.Mesh(outerWaterGeo, outerWaterMat);
  outerWaterMesh.position.y = 0.25;
  vistaRoot.add(outerWaterMesh);

  // 1e. Colossal Ø 8.6 km (R = 4,300m) Aincrad Perimeter Steel Ring Wall + Swirling Cloud Sea Below!
  const wallGeo = new THREE.CylinderGeometry(4300, 4290, 290, 96, 1, true);
  const wallMat = new THREE.MeshBasicMaterial({
    color: 0x3b4d60,
    transparent: true,
    opacity: 0.42,
    side: THREE.BackSide,
    fog: false
  });
  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.position.y = 110;
  vistaRoot.add(wallMesh);

  const cloudSeaGeo = new THREE.CircleGeometry(6500, 64);
  cloudSeaGeo.rotateX(-Math.PI / 2);
  const cloudSeaMat = new THREE.ShaderMaterial({
    uniforms: outerUniforms,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWp;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWp = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uHorizon;
      uniform float uDusk, uTime;
      varying vec3 vWp;
      void main() {
        vec2 p = vWp.xz * 0.0012 + vec2(uTime * 0.004, uTime * 0.0015);
        float swirl = sin(p.x * 3.1 + sin(p.y * 2.2)) * 0.5 + cos(p.y * 4.0 - cos(p.x * 2.7)) * 0.5;
        vec3 base = mix(vec3(0.66, 0.75, 0.85), vec3(0.95, 0.96, 0.98), clamp(swirl * 0.5 + 0.5, 0.0, 1.0));
        base = mix(base, vec3(0.32, 0.24, 0.38), uDusk * 0.72);
        float edgeFade = smoothstep(1800.0, 5800.0, length(vWp.xz));
        base = mix(base, mix(uHorizon, vec3(0.24, 0.20, 0.34), uDusk * 0.75), edgeFade * 0.72);
        gl_FragColor = vec4(base, 1.0);
      }
    `
  });
  const cloudSea = new THREE.Mesh(cloudSeaGeo, cloudSeaMat);
  cloudSea.position.y = -138;
  vistaRoot.add(cloudSea);

  // 1f. 84 Distant Outer-Disc Landmark Silhouettes (strictly grounded on highland terrain, atmospheric slate tint!)
  const rng = seededRng(86015);
  const silGeo = new THREE.CylinderGeometry(2.6, 5.4, 28, 6);
  const silMat = new THREE.MeshBasicMaterial({ color: 0x6f8498, transparent: true, opacity: 0.58, fog: false });
  const silIm = new THREE.InstancedMesh(silGeo, silMat, 84);
  for (let i = 0; i < 84; i++) {
    const ang = rng() * Math.PI * 2;
    const r = 640 + rng() * 3100;
    let x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const fjordX = Math.sin(z * 0.0028) * 180.0;
    if (Math.abs(x - fjordX) < 420) {
      x = fjordX + (x < fjordX ? -1 : 1) * (460 + rng() * 900);
    }
    const tr = Math.min(1, Math.max(0, (Math.hypot(x, z) - 335) / (4300 - 335)));
    const groundY = outerHeightAt(x, z, tr);
    const scY = 0.75 + rng() * 1.55;
    m.compose(
      new THREE.Vector3(x, groundY + 12.0 * scY, z),
      q.setFromAxisAngle(up, rng() * Math.PI),
      new THREE.Vector3(0.8 + rng() * 1.2, scY, 0.8 + rng() * 1.2)
    );
    silIm.setMatrixAt(i, m);
  }
  silIm.instanceMatrix.needsUpdate = true;
  silIm.frustumCulled = false;
  vistaRoot.add(silIm);

  // 1g. North & South Rim Fjord Waterfall Mist Curtains (z = ±334m)
  const fallMat = new THREE.MeshBasicMaterial({
    color: 0xdff2fa, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false
  });
  [-334, 334].forEach((fz) => {
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(76, 130), fallMat);
    fall.position.set(Math.sin(fz * 0.017) * 5.0, -64, fz);
    vistaRoot.add(fall);
  });

  return {
    root: vistaRoot,
    outerWaterMesh,
    outerUniforms,
    update(elapsed, waterY) {
      outerUniforms.uTime.value = elapsed;
      outerWaterMesh.position.y = Math.max(0.18, waterY);
    }
  };
}

/* ============================================================================
 * PART 2: EXHAUSTIVE SHARED-LIBRARY + 8 BLENDER PBR MODELS + DISTRICT CLUTTER
 * ============================================================================ */
export function buildExpandedWorldDistricts(scene, mats, {
  addCircleCollider,
  addBoxCollider,
  onAsyncUpdate
}) {
  const root = new THREE.Group();
  root.name = 'floor015_expanded_districts';
  scene.add(root);

  const detailGroups = []; // distance-culled every frame against min(playerDist, camDist)!
  const registerDetail = (obj, cx, cz, maxDist = 175, smallProp = false) => {
    if (!obj) return;
    detailGroups.push({ obj, cx, cz, maxDistSq: maxDist * maxDist, smallProp });
  };
  const LOCAL_PROPS = './models/props/';

  const windmillRotors = [];
  const mooredBoats = [];
  const floatingCrystals = [];
  const questBoardAnchors = [
    { id: 'board_brinehold', x: -102.5, z: 6.5, label: '布萊恩港・公會懸賞佈告欄' },
    { id: 'board_bazaar',    x: -186.0, z: -6.5, label: '海風市集・公會任務佈告欄' },
    { id: 'board_saltledge', x: 64.5,   z: 9.0, label: '索爾特崖・委託佈告欄' },
    { id: 'board_anchor',    x: 49.0,   z: -120.5, label: '錨石站・攻略組前線看板' }
  ];
  const closedChests = new Map();
  const openChests = new Map();
  let creatureHaresA = null;
  let creatureHaresB = null;

  const saltHousePalette = [0xe2ded6, 0xd4d0c8, 0xc9d1d8, 0xddd4c5, 0xd6d4ce];
  const coastalTint = (m) => {
    if (!m) return;
    if (typeof m.metalness === 'number') m.metalness = Math.min(m.metalness, 0.18);
    if (typeof m.roughness === 'number') m.roughness = Math.max(m.roughness, 0.72);
  };
  const winterCoastalTint = (m) => {
    coastalTint(m);
    // Warm & mute icy winter albedo so residual frost reads as weathered pale Nordic sea-salt stone!
    if (m?.color) m.color.setHex(0xb8afa0);
  };

  // --- A. UNIQUE HERO SHARED LANDMARKS (1 instance each MAX, castShadow: false, distance-culled!) ---
  const heroSpecs = [
    { url: `${SHARED_LANDMARKS}landmark_teleport_gate_arch.glb`,     x: -108, z: 0,    ry: Math.PI * 0.5, th: 13.5, y: 32.38, col: null,      dist: 175 },
    { url: `${SHARED_LANDMARKS}landmark_boss_room_bronze_doors.glb`, x: 0,    z: -181, ry: 0,             th: 11.5, y: 4.1,   col: null,      dist: 165 },
    { url: `${SHARED_LANDMARKS}landmark_monument_of_life_chapel.glb`,x: -258, z: -36,  ry: Math.PI * 0.35,th: 14.5, y: null,    col: { r: 6.2 },dist: 175 },
    { url: `${SHARED_LANDMARKS}landmark_labyrinth_ruins_entrance.glb`,x:-115, z: -212, ry: 0.42,          th: 15.5, y: null,    col: { r: 6.5 },dist: 175 },
    { url: `${SHARED_LANDMARKS}landmark_f050_agil_antique_shop.glb`, x: -182, z: 26,   ry: 2.95,          th: 11.2, y: null,    col: { r: 5.0 },dist: 165 },
    { url: `${SHARED_LANDMARKS}landmark_f022_lakeside_cabin.glb`,    x: -108, z: 118,  ry: 0.4,           th: 8.2,  y: null,    col: { r: 4.0 },dist: 140 },
    { url: `${F001_ENV}env_fountain.glb`,                            x: -198, z: 0,    ry: 0,             th: 4.4,  y: null,    col: { r: 2.6 },dist: 140 },
    { url: `${F001_ENV}env_south_gatehouse.glb`,                     x: -144, z: 0,    ry: Math.PI * 0.5, th: 15.0, y: null,    col: null,      dist: 175 },
    { url: `${F001_ENV}env_south_gatehouse.glb`,                     x: 122,  z: 6,    ry: Math.PI * 0.5, th: 15.0, y: null,    col: null,      dist: 175 },
    { url: `${F001_ENV}env_clocktower.glb`,                          x: -232, z: -192, ry: 0.7,           th: 24.0, y: null,    col: { r: 4.2 },dist: 190 }
  ];
  heroSpecs.forEach((h) => {
    if (h.col) addCircleCollider(h.x, h.z, h.col.r, -2, 60);
    loadExternalModel(h.url, {
      targetHeight: h.th,
      sinkY: 0.14,
      envMapIntensity: 0.94,
      roughnessScale: 1.14,
      castShadow: false,
      receiveShadow: true,
      decorateMaterial: coastalTint
    }).then((res) => {
      if (!res?.group) return;
      const y = (h.y !== null && h.y !== undefined) ? h.y : getFloor15WalkableHeight(h.x, h.z);
      res.group.position.set(h.x, y, h.z);
      res.group.rotation.y = h.ry;
      root.add(res.group);
      registerDetail(res.group, h.x, h.z, h.dist || 170, false);
      onAsyncUpdate?.();
    }).catch(() => {});
  });

  // --- B. BATCHED MULTI-ARCHETYPE BUILDINGS (1 Draw Call per kit, diverse across every town!) ---
  // 1) Blender fjord_longhouse.glb (10 instances)
  const longhouseSpots = [
    { x: -198, z: -34, ry: 0.05 },   // West Bazaar North Hall
    { x: -228, z: 16,  ry: 1.35 },   // West Bazaar West Row
    { x: -172, z: -124, ry: 0.45 },  // NW Timber-Ridge Hamlet
    { x: -158, z: -150, ry: -0.95 }, // NW Timber-Ridge Hamlet
    { x: -212, z: 156, ry: 0.78 },   // SW Reef-Cove Hamlet
    { x: 236,  z: -24, ry: -1.45 },  // Windmill Town North
    { x: 186,  z: 36,  ry: 0.18 },   // Windmill Town South
    { x: 158,  z: 156, ry: 0.92 },   // SE Highland Pine Village
    { x: 184,  z: 132, ry: -0.58 },  // SE Highland Pine Village
    { x: 188,  z: -156, ry: 2.4 }    // NE Vanguard Camp Hall
  ];
  longhouseSpots.forEach((s) => addBoxCollider(s.x, s.z, 5.2, 3.8, s.ry, -2, 60));
  extractExternalInstancedModel(`${LOCAL_MODELS}fjord_longhouse.glb`, {
    targetHeight: 10.2, sinkY: 0.16, envMapIntensity: 0.95, roughnessScale: 1.05
  }).then((asset) => {
    makeInstancedGroup(asset, longhouseSpots, { castShadow: true, receiveShadow: true, palette: saltHousePalette, parent: root, name: 'inst_fjord_longhouse' });
    onAsyncUpdate?.();
  }).catch(() => {});

  // 2) Floor 015 brinehold_house_a.glb (8 outer instances)
  const brineHouseSpots = [
    { x: -174, z: 24,  ry: 2.8 },
    { x: -216, z: -22, ry: -0.6 },
    { x: -190, z: -146, ry: 1.7 },
    { x: -176, z: 174, ry: -0.4 },
    { x: 96,   z: 24,  ry: -1.6 },
    { x: 196,  z: -32, ry: 0.25 },
    { x: 146,  z: 132, ry: 1.1 },
    { x: 148,  z: -136, ry: -2.1 }
  ];
  brineHouseSpots.forEach((s) => addCircleCollider(s.x, s.z, 4.4, -2, 60));
  extractExternalInstancedModel(`${LOCAL_MODELS}brinehold_house_a.glb`, {
    targetHeight: 9.8, sinkY: 0.14, envMapIntensity: 0.90, roughnessScale: 1.15, decorateMaterial: coastalTint
  }).then((asset) => {
    makeInstancedGroup(asset, brineHouseSpots, { castShadow: true, receiveShadow: true, palette: saltHousePalette, parent: root, name: 'inst_brinehold_houses' });
    onAsyncUpdate?.();
  }).catch(() => {});

  // 3) Lean Bespoke Blender nordic_townhouse.glb (1,328 tris, 1 DC — slate roof overhanging jetty!)
  const townhouseSpots = [
    { x: -182, z: -24,  ry: 0.1 },
    { x: -214, z: 26,   ry: -3.0 },
    { x: 204,  z: 40,   ry: 3.1 },
    { x: 102,  z: -18,  ry: -1.5 },
    { x: -206, z: 178,  ry: 0.8 },
    { x: 172,  z: 162,  ry: -1.1 },
    { x: 205,  z: -16,  ry: 0.25 },
    { x: 90,   z: -14,  ry: -1.55 },
    { x: -184, z: -142, ry: -0.5 }
  ];
  townhouseSpots.forEach((s) => addCircleCollider(s.x, s.z, 4.2, -2, 60));
  extractExternalInstancedModel(`${LOCAL_MODELS}nordic_townhouse.glb`, {
    targetHeight: 11.2, sinkY: 0.14, envMapIntensity: 0.95, roughnessScale: 1.05
  }).then((asset) => {
    makeInstancedGroup(asset, townhouseSpots, { castShadow: true, receiveShadow: true, palette: saltHousePalette, parent: root, name: 'inst_nordic_townhouses' });
    onAsyncUpdate?.();
  }).catch(() => {});

  // 4) Lean Bespoke Blender nordic_guild_hall.glb (1,500 tris, 1 DC — terracotta roof stepped gable inn!)
  const guildHallSpots = [
    { x: -188, z: 172,  ry: 0.5 },   // Reef-Cove Harbor Tavern
    { x: -222, z: -4,   ry: 1.55 },  // West Bazaar Great Tavern
    { x: -206, z: -26,  ry: -0.35 }, // West Bazaar Guild Workshop
    { x: 156,  z: 134,  ry: 2.2 },   // SE Highland Village Hall
    { x: 172,  z: -134, ry: 0.35 }   // NE Vanguard Command Hall
  ];
  guildHallSpots.forEach((s) => addBoxCollider(s.x, s.z, 5.2, 3.8, s.ry, -2, 60));
  extractExternalInstancedModel(`${LOCAL_MODELS}nordic_guild_hall.glb`, {
    targetHeight: 12.2, sinkY: 0.16, envMapIntensity: 0.96, roughnessScale: 1.05
  }).then((asset) => {
    makeInstancedGroup(asset, guildHallSpots, { castShadow: true, receiveShadow: true, palette: saltHousePalette, parent: root, name: 'inst_nordic_guild_halls' });
    onAsyncUpdate?.();
  }).catch(() => {});

  // 5) Lean Local Salt-Miner Timber Shelters (./models/props/salt_miner_shelter.glb, ~8.9k tris, 1 DC)
  const shelterSpots = [
    { x: -158, z: -124, ry: 1.1 },
    { x: 186,  z: 158,  ry: -1.4 },
    { x: 156,  z: -162, ry: -2.1 },
    { x: -162, z: 136,  ry: -0.85 },
    { x: -128, z: -32,  ry: 0.2 }
  ];
  shelterSpots.forEach((s) => addCircleCollider(s.x, s.z, 3.8, -2, 60));
  extractExternalInstancedModel(`${LOCAL_PROPS}salt_miner_shelter.glb`, {
    targetHeight: 6.2, sinkY: 0.12, envMapIntensity: 0.92, roughnessScale: 1.1, decorateMaterial: coastalTint
  }).then((asset) => {
    makeInstancedGroup(asset, shelterSpots, { castShadow: false, receiveShadow: true, palette: saltHousePalette, parent: root, name: 'inst_miner_shelters' });
    onAsyncUpdate?.();
  }).catch(() => {});

  // 10) Blender coastal_lighthouse_tower.glb (4 grand beacons marking the circular disc edges!)
  const lighthouseSpots = [
    { x: -285, z: 34,   ry: 1.55, s: 1.05 }, // West-Rim Lighthouse
    { x: -232, z: 220,  ry: 2.35, s: 1.00 }, // SW Cape Beacon
    { x: 228,  z: -204, ry: -2.4, s: 1.02 }, // NE Rim Fortress Watchtower
    { x: 225,  z: 212,  ry: -0.78, s: 1.22 } // SE Cape Grand Lighthouse (Quest: Twin Beacon!)
  ];
  lighthouseSpots.forEach((s) => addCircleCollider(s.x, s.z, 4.0 * s.s, -2, 80));
  extractExternalInstancedModel(`${LOCAL_MODELS}coastal_lighthouse_tower.glb`, {
    targetHeight: 22.8, sinkY: 0.25, envMapIntensity: 1.02, roughnessScale: 1.05
  }).then((asset) => {
    makeInstancedGroup(asset, lighthouseSpots, { castShadow: true, receiveShadow: true, parent: root, name: 'inst_lighthouses' });
    // Rotating warm beacon glow cores at top of each lighthouse!
    const bGeo = new THREE.SphereGeometry(1.15, 10, 8);
    const bMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
    lighthouseSpots.forEach((s) => {
      const bm = new THREE.Mesh(bGeo, bMat);
      const y = getFloor15WalkableHeight(s.x, s.z) + 18.0 * s.s;
      bm.position.set(s.x, y, s.z);
      bm.layers.enable(BLOOM_LAYER);
      root.add(bm);
    });
    onAsyncUpdate?.();
  }).catch(() => {});

  // 11) Blender salt_evaporation_windmill.glb + ANIMATED SPINNING salt_windmill_rotor.glb! (4 windmills)
  const windmillSpots = [
    { x: 216, z: 10,  ry: -Math.PI * 0.5 },
    { x: 246, z: 36,  ry: -Math.PI * 0.45 },
    { x: 196, z: 48,  ry: -Math.PI * 0.55 },
    { x: 248, z: -26, ry: -Math.PI * 0.48 }
  ];
  windmillSpots.forEach((s) => addCircleCollider(s.x, s.z, 4.4, -2, 60));
  extractExternalInstancedModel(`${LOCAL_MODELS}salt_evaporation_windmill.glb`, {
    targetHeight: 14.2, sinkY: 0.20, envMapIntensity: 0.96, roughnessScale: 1.05
  }).then((asset) => {
    makeInstancedGroup(asset, windmillSpots, { castShadow: true, receiveShadow: true, parent: root, name: 'inst_windmills' });
    onAsyncUpdate?.();
  }).catch(() => {});
  extractExternalInstancedModel(`${LOCAL_MODELS}salt_windmill_rotor.glb`, {
    targetHeight: null, sinkY: 0.0, envMapIntensity: 0.98, roughnessScale: 1.05
  }).then((asset) => {
    if (!asset) return;
    // Center rotor geometry cleanly around (0,0,0) for smooth axle spin
    asset.geometry.center();
    windmillSpots.forEach((s, i) => {
      const holder = new THREE.Group();
      const baseY = getFloor15WalkableHeight(s.x, s.z);
      // Forward offset along local -Z (+Z in glTF rotated to match tower's extended axle at y=-3.45!)
      const fwdDist = 3.55;
      const fx = Math.sin(s.ry) * fwdDist;
      const fz = Math.cos(s.ry) * fwdDist;
      holder.position.set(s.x + fx, baseY + 11.4, s.z + fz);
      holder.rotation.y = s.ry;
      const spinMesh = new THREE.Mesh(asset.geometry, asset.material);
      spinMesh.castShadow = false;
      spinMesh.receiveShadow = true;
      holder.add(spinMesh);
      root.add(holder);
      windmillRotors.push({ mesh: spinMesh, speed: 0.42 + i * 0.07, phase: i * 1.1 });
    });
    onAsyncUpdate?.();
  }).catch(() => {});

  // 12) Blender nordic_stone_arch_bridge.glb (4 viaduct bridges!)
  const bridgeSpots = [
    { x: -158, z: 108, ry: 0.85, dy: -2.6, s: 1.0 },   // Fen -> Reef-Cove ravine viaduct
    { x: -18,  z: 164, ry: 0.25, dy: -2.2, s: 1.15 },  // South Fjord approach bridge
    { x: 26,   z: 196, ry: 1.45, dy: -2.6, s: 1.0 },   // South Bell-Buoy Atoll side span
    { x: -146, z: -178, ry: 0.65, dy: -2.4, s: 1.0 }   // NW Timber-Ridge -> Ruins bridge
  ];
  extractExternalInstancedModel(`${LOCAL_MODELS}nordic_stone_arch_bridge.glb`, {
    targetHeight: 6.8, sinkY: 0.0, envMapIntensity: 0.92, roughnessScale: 1.08
  }).then((asset) => {
    makeInstancedGroup(asset, bridgeSpots, { castShadow: false, receiveShadow: true, parent: root, name: 'inst_bridges' });
    onAsyncUpdate?.();
  }).catch(() => {});

  // --- C. MARKETS, BAZAARS, HARBOR CRANES, BOATS & SHARED PROPS ---
  // 1) Blender nordic_market_pavilion.glb (14 lively stalls across 6 market hubs!)
  const marketSpots = [
    // Brinehold Harbor Market
    { x: -86,  z: -8,   ry: 0.0 },
    { x: -72,  z: -11,  ry: -0.25 },
    // West Sea-Breeze Bazaar (grand market square!)
    { x: -190, z: -11,  ry: 0.0 },
    { x: -206, z: -11,  ry: 0.1 },
    { x: -190, z: 11,   ry: Math.PI },
    { x: -206, z: 11,   ry: Math.PI - 0.08 },
    // East Saltledge Village Market
    { x: 66,   z: -6,   ry: 0.4 },
    { x: 80,   z: 2,    ry: -1.55 },
    // SW Reef-Cove Fishing Wharf Market
    { x: -186, z: 158,  ry: 0.55 },
    { x: -198, z: 154,  ry: 0.25 },
    // East Windmill Town Square
    { x: 206,  z: 22,   ry: 3.14 },
    { x: 226,  z: 20,   ry: -2.9 },
    // NE Vanguard Supply Camp
    { x: 162,  z: -138, ry: 0.6 },
    { x: 174,  z: -148, ry: -0.9 }
  ];
  marketSpots.forEach((s) => addBoxCollider(s.x, s.z, 2.3, 1.4, s.ry, -2, 60));
  extractExternalInstancedModel(`${LOCAL_MODELS}nordic_market_pavilion.glb`, {
    targetHeight: 3.65, sinkY: 0.05, envMapIntensity: 0.96, roughnessScale: 1.05
  }).then((asset) => {
    makeInstancedGroup(asset, marketSpots, { castShadow: true, receiveShadow: true, parent: root, name: 'inst_market_pavilions' });
    onAsyncUpdate?.();
  }).catch(() => {});

  // 2) Lean Zero-Snow Extra Nordic Market Pavilions (replaces snowy Winter-Pack stalls for 100% cohesive coastal look!)
  const extraStallSpots = [
    { x: -194, z: -18, ry: 0.1 },   { x: -182, z: 164, ry: -0.5 }, { x: 214, z: -2,   ry: 1.4 },
    { x: -202, z: -18, ry: 0.05 },  { x: 64,   z: 14,  ry: 2.1 },  { x: 168, z: 142,  ry: 0.2 },
    { x: -194, z: 18,  ry: 3.1 },   { x: -168, z: -136,ry: 2.4 },  { x: 84,  z: -6,   ry: 0.9 },
    { x: -202, z: 18,  ry: 3.0 },   { x: 158,  z: -148,ry: 1.8 },  { x: 40,  z: -119, ry: 0.7 }
  ];
  extraStallSpots.forEach((s) => addBoxCollider(s.x, s.z, 2.1, 1.3, s.ry, -2, 60));
  extractExternalInstancedModel(`${LOCAL_MODELS}nordic_market_pavilion.glb`, {
    targetHeight: 3.45, sinkY: 0.05, envMapIntensity: 0.96, roughnessScale: 1.05
  }).then((asset) => {
    makeInstancedGroup(asset, extraStallSpots, {
      castShadow: false, receiveShadow: true,
      palette: [0xe6e0d4, 0xcbd9e6, 0xe8d0c4, 0xd4e2d8],
      parent: root
    });
    onAsyncUpdate?.();
  }).catch(() => {});

  // 2b) Local Salt Handcart Cluster (6.4k tris, 1 DC) + 1 unique Hero Blacksmith Stall at Klaus (<65m culled!)
  const cartSpots = [
    { x: -94, z: 8, ry: 0.5 }, { x: -110, z: -15, ry: 1.2 }, { x: -178, z: 4, ry: -1.2 },
    { x: 74, z: 12, ry: 1.8 }, { x: 204, z: -6, ry: 1.5 }, { x: 166, z: -152, ry: 0.4 }
  ];
  extractExternalInstancedModel(`${LOCAL_PROPS}salt_handcart_cluster.glb`, {
    targetHeight: 2.4, sinkY: 0.06, envMapIntensity: 0.92, roughnessScale: 1.1, decorateMaterial: coastalTint
  }).then((asset) => {
    makeInstancedGroup(asset, cartSpots, { castShadow: false, receiveShadow: true, parent: root });
    onAsyncUpdate?.();
  }).catch(() => {});

  loadExternalModel(`${F001_ENV}env_blacksmith_stall.glb`, {
    targetHeight: 3.1, sinkY: 0.06, envMapIntensity: 0.94, roughnessScale: 1.1, castShadow: false, decorateMaterial: coastalTint
  }).then((res) => {
    if (!res?.group) return;
    res.group.position.set(-89.5, getFloor15WalkableHeight(-89.5, -25.2), -25.2);
    res.group.rotation.y = 0.2;
    root.add(res.group);
    registerDetail(res.group, -89.5, -25.2, 65, true);
    onAsyncUpdate?.();
  }).catch(() => {});

  // 3) Windmill Town Square modest procedural stone fountain basin (keeps unique env_fountain in West Bazaar!)
  addCircleCollider(216, 10, 2.5, -2, 60);
  {
    const fGrp = new THREE.Group();
    const fy = getFloor15WalkableHeight(216, 10);
    fGrp.position.set(216, fy, 10);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.72, 12), mats.basalt);
    basin.position.y = 0.36;
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0x3b8ea5, roughness: 0.18, metalness: 0.15 }));
    pool.position.y = 0.68;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 2.8, 8), mats.basalt);
    spire.position.y = 1.6;
    fGrp.add(basin, pool, spire);
    root.add(fGrp);
  }

  // 4) Blender salt_harbor_dock_crane.glb (6 gantry cranes on cliff quays & wharves!)
  const craneSpots = [
    { x: -58,  z: -20, ry: Math.PI * 0.5 },
    { x: -58,  z: 22,  ry: Math.PI * 0.5 },
    { x: 56,   z: -18, ry: -Math.PI * 0.5 },
    { x: 56,   z: 20,  ry: -Math.PI * 0.5 },
    { x: -184, z: 146, ry: 0.6 },
    { x: 10,   z: 206, ry: 1.8 }
  ];
  craneSpots.forEach((s) => addCircleCollider(s.x, s.z, 2.0, -2, 60));
  extractExternalInstancedModel(`${LOCAL_MODELS}salt_harbor_dock_crane.glb`, {
    targetHeight: 7.4, sinkY: 0.10, envMapIntensity: 0.96, roughnessScale: 1.05
  }).then((asset) => {
    makeInstancedGroup(asset, craneSpots, { castShadow: true, receiveShadow: true, parent: root, name: 'inst_dock_cranes' });
    onAsyncUpdate?.();
  }).catch(() => {});

  // 5) Blender fjord_fishing_boat.glb (10 bobbing fjord boats + beached fishing boats!)
  const boatWaterSpots = [
    { x: -24, z: -68,  ry: 0.25 },
    { x: 22,  z: 18,   ry: -0.4 },
    { x: -16, z: 142,  ry: 0.12 },
    { x: 20,  z: 162,  ry: -0.35 },
    { x: -18, z: 224,  ry: 0.6 },
    { x: 18,  z: -248, ry: -0.18 },
    { x: -22, z: -272, ry: 0.45 }
  ];
  const boatBeachedSpots = [
    { x: -172, z: 144, ry: 0.85, rx: 0.08, rz: -0.12 },
    { x: -102, z: 96,  ry: -1.1, rx: 0.06, rz: 0.15 },
    { x: 6,    z: 202, ry: 0.4,  rx: -0.05, rz: 0.10 }
  ];
  extractExternalInstancedModel(`${LOCAL_MODELS}fjord_fishing_boat.glb`, {
    targetHeight: 1.85, sinkY: 0.18, envMapIntensity: 0.96, roughnessScale: 1.05
  }).then((asset) => {
    if (!asset) return;
    makeInstancedGroup(asset, boatBeachedSpots, { castShadow: false, receiveShadow: true, parent: root });
    boatWaterSpots.forEach((b, i) => {
      const bm = new THREE.Mesh(asset.geometry, asset.material);
      bm.position.set(b.x, 0.25, b.z);
      bm.rotation.y = b.ry;
      bm.receiveShadow = true;
      root.add(bm);
      mooredBoats.push({ mesh: bm, baseRy: b.ry, phase: i * 1.37 });
    });
    onAsyncUpdate?.();
  }).catch(() => {});

  // 6) Guild Quest Boards: 1 unique hero prop_guild_quest_board at Brinehold (<75m culled) + 3 lean f090_aframe_sign!
  loadExternalModel(`${SHARED_PROPS}prop_guild_quest_board.glb`, {
    targetHeight: 2.9, sinkY: 0.06, envMapIntensity: 0.95, roughnessScale: 1.08, castShadow: false, decorateMaterial: coastalTint
  }).then((res) => {
    if (!res?.group) return;
    const b = questBoardAnchors[0];
    res.group.position.set(b.x, getFloor15WalkableHeight(b.x, b.z), b.z);
    res.group.rotation.y = 0.3;
    root.add(res.group);
    registerDetail(res.group, b.x, b.z, 75, true);
    onAsyncUpdate?.();
  }).catch(() => {});
  extractExternalInstancedModel(`${WINTER_PROPS}f090_aframe_sign.glb`, {
    targetHeight: 1.9, sinkY: 0.04, envMapIntensity: 0.94, roughnessScale: 1.08, decorateMaterial: winterCoastalTint
  }).then((asset) => {
    makeInstancedGroup(asset, questBoardAnchors.slice(1).map((b, i) => ({ x: b.x, z: b.z, ry: [0.1, -1.2, 2.5][i] })), {
      castShadow: false, receiveShadow: true, parent: root
    });
    onAsyncUpdate?.();
  }).catch(() => {});

  // 7) Teleport/Bazaar Crystals: 1 unique prop_polyhedron_crystal at Brinehold (<75m culled) + lean glowing octahedra at outer towns!
  loadExternalModel(`${SHARED_PROPS}prop_polyhedron_crystal.glb`, {
    targetHeight: 1.15, sinkY: 0, envMapIntensity: 1.35, roughnessScale: 0.45, castShadow: false
  }).then((res) => {
    if (!res?.group) return;
    const y = getFloor15WalkableHeight(-108, 0) + 4.5;
    res.group.position.set(-108, y, 0);
    res.group.traverse((n) => {
      if (n.isMesh && n.material) {
        n.material = n.material.clone();
        n.material.emissive = new THREE.Color(0x38bdf8);
        n.material.emissiveIntensity = 0.72;
        n.layers.enable(BLOOM_LAYER);
      }
    });
    root.add(res.group);
    registerDetail(res.group, -108, 0, 75, true);
    floatingCrystals.push({ mesh: res.group, baseY: y, phase: 0 });
    onAsyncUpdate?.();
  }).catch(() => {});
  [
    { x: -198, z: 0,  dy: 5.4, col: 0x34e0a1, phase: 2.1 },
    { x: 216,  z: 10, dy: 5.0, col: 0xfbbf24, phase: 4.2 }
  ].forEach((c) => {
    const g = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.68, 0),
      new THREE.MeshStandardMaterial({ color: c.col, emissive: c.col, emissiveIntensity: 0.85, roughness: 0.18, metalness: 0.2 })
    );
    const y = getFloor15WalkableHeight(c.x, c.z) + c.dy;
    g.position.set(c.x, y, c.z);
    g.layers.enable(BLOOM_LAYER);
    root.add(g);
    floatingCrystals.push({ mesh: g, baseY: y, phase: c.phase });
  });

  // 8) Shared Weapon Display Racks (5 iconic SAO shared weapons at Smithy & West Bazaar, culled <42m!)
  const weaponRack = [
    { file: 'weapon_elucidator_obsidian_sword.glb', x: -89.8, z: -24.6, th: 1.25, ry: 0.5 },
    { file: 'weapon_lambent_light_rapier.glb',      x: -88.9, z: -24.6, th: 1.25, ry: 0.5 },
    { file: 'weapon_agil_heavy_battleaxe.glb',      x: -90.6, z: -24.6, th: 1.65, ry: 0.5 },
    { file: 'weapon_liberator_paladin_shield.glb',  x: -206.6, z: -18.2, th: 1.35, ry: 0.2 },
    { file: 'weapon_klein_crimson_katana.glb',      x: -205.6, z: -18.2, th: 1.28, ry: 0.2 }
  ];
  weaponRack.forEach((w) => {
    loadExternalModel(`${SHARED_WEAPONS}${w.file}`, { targetHeight: w.th, sinkY: 0, castShadow: false }).then((res) => {
      if (!res?.group) return;
      const y = getFloor15WalkableHeight(w.x, w.z) + 0.95;
      res.group.position.set(w.x, y, w.z);
      res.group.rotation.set(0.18, w.ry, 0);
      root.add(res.group);
      registerDetail(res.group, w.x, w.z, 42, true);
    }).catch(() => {});
  });

  // 9) Chests: 1 unique closed/open shared iron chest pair at Smuggler's Vault (<75m culled) + lean local salt_loot_chest!
  const sharedChestSpots = [
    { id: 'chest_smuggler_vault', x: -208, z: 162, ry: 0.6 },
    { id: 'chest_nw_ruins',       x: -115, z: -206, ry: 0.2 },
    { id: 'chest_windmill_cache', x: 244,  z: 28,   ry: -1.4 },
    { id: 'chest_se_cape',        x: 218,  z: 204,  ry: -0.9 }
  ];
  Promise.all([
    loadExternalModel(`${SHARED_PROPS}prop_labyrinth_iron_chest_closed.glb`, { targetHeight: 1.0, sinkY: 0.03, castShadow: false }),
    loadExternalModel(`${SHARED_PROPS}prop_labyrinth_iron_chest_open.glb`,   { targetHeight: 1.15, sinkY: 0.03, castShadow: false })
  ]).then(([cl, op]) => {
    const ch = sharedChestSpots[0];
    const y = getFloor15WalkableHeight(ch.x, ch.z);
    const holder = new THREE.Group();
    holder.position.set(ch.x, y, ch.z);
    holder.rotation.y = ch.ry;
    if (cl?.group) { holder.add(cl.group); closedChests.set(ch.id, cl.group); }
    if (op?.group) { op.group.visible = false; holder.add(op.group); openChests.set(ch.id, op.group); }
    root.add(holder);
    registerDetail(holder, ch.x, ch.z, 75, true);
    onAsyncUpdate?.();
  }).catch(() => {});
  loadExternalModel(`${LOCAL_PROPS}salt_loot_chest.glb`, { targetHeight: 0.95, sinkY: 0.03, castShadow: false }).then((res) => {
    if (!res?.group) return;
    sharedChestSpots.slice(1).forEach((ch) => {
      const g = res.group.clone(true);
      g.position.set(ch.x, getFloor15WalkableHeight(ch.x, ch.z), ch.z);
      g.rotation.y = ch.ry;
      root.add(g);
      closedChests.set(ch.id, g);
      registerDetail(g, ch.x, ch.z, 90, true);
    });
    onAsyncUpdate?.();
  }).catch(() => {});

  // 10) Selected Coastal-Fitting Winter-Pack Props (salt-weathered tint, ZERO snowmen/garlands!)
  const detailLayer = new THREE.Group();
  detailLayer.name = 'f15_coastal_props_detail';
  root.add(detailLayer);

  const gazeboSpots = [
    { x: -248, z: -20,  ry: 0.4 },
    { x: 174,  z: 146,  ry: -0.8 },
    { x: 266,  z: -24,  ry: 1.2 },
    { x: -196, z: 184,  ry: 2.1 }
  ];
  extractExternalInstancedModel(`${WINTER_PROPS}f090_gazebo_small.glb`, {
    targetHeight: 5.2, sinkY: 0.12, decorateMaterial: winterCoastalTint
  }).then((a) => { makeInstancedGroup(a, gazeboSpots, { castShadow: false, receiveShadow: true, parent: detailLayer }); onAsyncUpdate?.(); }).catch(() => {});

  const shelterBenchSpots = [
    { x: -64,  z: -16, ry: 1.55 },
    { x: 64,   z: -18, ry: -1.55 },
    { x: -182, z: 14,  ry: 0.0 },
    { x: 202,  z: 30,  ry: 2.8 }
  ];
  extractExternalInstancedModel(`${WINTER_PROPS}f090_bench_shelter.glb`, {
    targetHeight: 2.6, sinkY: 0.06, decorateMaterial: winterCoastalTint
  }).then((a) => { makeInstancedGroup(a, shelterBenchSpots, { castShadow: false, receiveShadow: true, parent: detailLayer }); }).catch(() => {});

  const benchSpots = [
    { x: -194, z: 4, ry: 0.0 }, { x: -202, z: 4, ry: 0.0 }, { x: -198, z: -5, ry: 3.14 },
    { x: 212, z: 15, ry: 0.4 }, { x: 220, z: 5, ry: -2.4 },
    { x: 162, z: 146, ry: 1.2 }, { x: -166, z: -132, ry: -0.4 }, { x: -192, z: 168, ry: 0.9 }
  ];
  extractExternalInstancedModel(`${WINTER_PROPS}f090_bench_armrest.glb`, {
    targetHeight: 1.05, sinkY: 0.04, decorateMaterial: winterCoastalTint
  }).then((a) => { makeInstancedGroup(a, benchSpots, { castShadow: false, receiveShadow: true, parent: detailLayer }); }).catch(() => {});

  // Zero-snow clean iron-and-stone square braziers with selective bloom embers!
  const brazierSpots = [
    { x: -140, z: -5 }, { x: -140, z: 5 }, { x: 118, z: 1 }, { x: 118, z: 11 },
    { x: -115, z: -202 }, { x: -108, z: -214 }, { x: 160, z: -142 }, { x: 172, z: -142 },
    { x: 220, z: 208 }, { x: -278, z: 32 }
  ];
  {
    const bPedGeo = new THREE.CylinderGeometry(0.46, 0.56, 1.05, 8);
    const bBowlGeo = new THREE.CylinderGeometry(0.68, 0.36, 0.42, 8);
    const fGeo = new THREE.OctahedronGeometry(0.30, 0);
    const bPedIm = new THREE.InstancedMesh(bPedGeo, mats.basalt, brazierSpots.length);
    const bBowlIm = new THREE.InstancedMesh(bBowlGeo, mats.steel || mats.bronze, brazierSpots.length);
    const fIm = new THREE.InstancedMesh(fGeo, mats.moltenSalt, brazierSpots.length);
    const fm = new THREE.Matrix4();
    brazierSpots.forEach((b, i) => {
      const y = getFloor15WalkableHeight(b.x, b.z);
      fm.makeTranslation(b.x, y + 0.52, b.z);
      bPedIm.setMatrixAt(i, fm);
      fm.makeTranslation(b.x, y + 1.18, b.z);
      bBowlIm.setMatrixAt(i, fm);
      fm.makeTranslation(b.x, y + 1.48, b.z);
      fIm.setMatrixAt(i, fm);
    });
    bPedIm.instanceMatrix.needsUpdate = true;
    bBowlIm.instanceMatrix.needsUpdate = true;
    fIm.instanceMatrix.needsUpdate = true;
    fIm.layers.enable(BLOOM_LAYER);
    detailLayer.add(bPedIm, bBowlIm, fIm);
  }

  const lampRoadSpots = [
    // Ring road west bazaar -> brinehold
    { x: -152, z: -6, ry: 0 }, { x: -168, z: -6, ry: 0 }, { x: -182, z: 0, ry: 0 },
    { x: -152, z: 6, ry: 0 },  { x: -168, z: 6, ry: 0 },
    // Saltledge -> Windmill town
    { x: 138, z: 2, ry: 0 }, { x: 162, z: 4, ry: 0 }, { x: 186, z: 6, ry: 0 },
    // SE Highland pine road
    { x: 108, z: 68, ry: 0 }, { x: 136, z: 108, ry: 0 }, { x: 194, z: 178, ry: 0 },
    // NW & SW trails
    { x: -170, z: -68, ry: 0 }, { x: -170, z: -96, ry: 0 },
    { x: -192, z: 74, ry: 0 },  { x: -194, z: 114, ry: 0 }
  ];
  extractExternalInstancedModel(`${WINTER_PROPS}f090_lamp_double.glb`, {
    targetHeight: 4.1, sinkY: 0.08, decorateMaterial: winterCoastalTint
  }).then((a) => { makeInstancedGroup(a, lampRoadSpots, { castShadow: false, receiveShadow: true, parent: detailLayer }); }).catch(() => {});

  const signpostSpots = [
    { x: -136, z: 5, ry: 1.55 }, { x: -184, z: 18, ry: 0.2 }, { x: 102, z: 10, ry: -1.55 },
    { x: -162, z: 126, ry: -0.6 }, { x: 148, z: -134, ry: 2.2 }, { x: 148, z: 136, ry: 0.9 }
  ];
  extractExternalInstancedModel(`${WINTER_PROPS}f090_signpost_b.glb`, {
    targetHeight: 3.3, sinkY: 0.06, decorateMaterial: winterCoastalTint
  }).then((a) => { makeInstancedGroup(a, signpostSpots, { castShadow: false, receiveShadow: true, parent: detailLayer }); }).catch(() => {});

  const clutterSpots = [
    { x: -193, z: -8, ry: 0.5 }, { x: -203, z: 8, ry: 2.1 }, { x: -187, z: 162, ry: 0.2 },
    { x: 210, z: 18, ry: 1.4 },  { x: 222, z: 22, ry: 2.8 }, { x: 74, z: 6, ry: -0.4 },
    { x: 164, z: 152, ry: 0.9 }, { x: -168, z: -138, ry: 1.7 }
  ];
  extractExternalInstancedModel(`${WINTER_PROPS}f090_milk_crates.glb`, {
    targetHeight: 0.92, sinkY: 0.03, decorateMaterial: winterCoastalTint
  }).then((a) => { makeInstancedGroup(a, clutterSpots, { castShadow: false, receiveShadow: true, parent: detailLayer }); }).catch(() => {});

  extractExternalInstancedModel(`${WINTER_PROPS}f090_barrel_planter_b.glb`, {
    targetHeight: 1.35, sinkY: 0.04, decorateMaterial: winterCoastalTint
  }).then((a) => {
    makeInstancedGroup(a, [
      { x: -101, z: -9, ry: 0 }, { x: -101, z: 9, ry: 3.14 },
      { x: -198, z: -18, ry: 0 }, { x: -212, z: 0, ry: 1.57 },
      { x: 216, z: 26, ry: 0 }, { x: 76, z: 14, ry: -1.57 }
    ], { castShadow: false, receiveShadow: true, parent: detailLayer });
  }).catch(() => {});

  extractExternalInstancedModel(`${WINTER_PROPS}f090_brazier_stone.glb`, {
    targetHeight: 1.55, sinkY: 0.05, decorateMaterial: winterCoastalTint
  }).then((a) => {
    makeInstancedGroup(a, [
      { x: -104, z: -4, ry: 0 }, { x: -104, z: 4, ry: 0 },
      { x: -252, z: -32, ry: 0.4 }, { x: -262, z: -32, ry: 0.4 },
      { x: -10, z: -175, ry: 0 }, { x: 10, z: -175, ry: 0 }
    ], { castShadow: false, receiveShadow: true, parent: detailLayer });
  }).catch(() => {});

  // --- D. DENSE 2ND-SPECIES WINDSWEPT PINE FOREST ACROSS ALL OUTER SECTORS (4-quadrant culled!) ---
  const rng = seededRng(150320);
  const pineKeepOut = [
    [-108, 0, 52], [-198, 0, 44], [-258, -36, 22], [-285, 34, 18],
    [-170, -135, 32], [-115, -212, 30], [-232, -192, 18],
    [-195, 165, 34], [-232, 220, 18], [-96, 102, 42],
    [68, 2, 46], [216, 10, 42], [166, -144, 34], [228, -204, 18],
    [166, 144, 34], [225, 212, 22], [44, -124, 28], [0, -162, 36]
  ];
  const pineBuckets = [[], [], [], []];
  for (let i = 0; i < 480; i++) {
    const ang = rng() * Math.PI * 2;
    const r = 105 + Math.pow(rng(), 0.72) * 212;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const fjordX = Math.sin(z * 0.017) * 5.0;
    if (Math.abs(x - fjordX) < 58) continue;
    const y = getFloor15Height(x, z);
    if (y < 14) continue;
    let blocked = false;
    for (let k = 0; k < pineKeepOut.length; k++) {
      const [kx, kz, kr] = pineKeepOut[k];
      if (Math.hypot(x - kx, z - kz) < kr) { blocked = true; break; }
    }
    if (blocked) continue;
    const qIdx = (x < 0 ? 0 : 1) + (z < 0 ? 0 : 2);
    pineBuckets[qIdx].push({
      x, z, y: y - 0.15,
      ry: (rng() - 0.5) * 0.65, // mostly leaning eastward matching 8 m/s W wind!
      s: 0.72 + rng() * 0.58
    });
    if (pineBuckets[0].length + pineBuckets[1].length + pineBuckets[2].length + pineBuckets[3].length >= 196) break;
  }
  extractExternalInstancedModel(`${LOCAL_MODELS}coastal_driftwood_pine.glb`, {
    targetHeight: 11.4, sinkY: 0.20, envMapIntensity: 0.85, roughnessScale: 1.08
  }).then((asset) => {
    if (!asset) return;
    pineBuckets.forEach((list, idx) => {
      makeInstancedGroup(asset, list, {
        castShadow: false,
        receiveShadow: true,
        palette: [0xdce6dc, 0xc8d8c8, 0xe2eadc, 0xc2d4c8],
        parent: root,
        name: `inst_driftwood_pines_q${idx}`
      });
    });
    onAsyncUpdate?.();
  }).catch(() => {});

  // --- E. CREATURE LIBRARY WILDLIFE: Reactive Cliffside Bud-Hares (dedicated culled groups <55m!) ---
  const hareGrpA = new THREE.Group();
  hareGrpA.name = 'f15_bud_hares_nw';
  const hareGrpB = new THREE.Group();
  hareGrpB.name = 'f15_bud_hares_se';
  root.add(hareGrpA, hareGrpB);
  registerDetail(hareGrpA, -148, -112, 55, true);
  registerDetail(hareGrpB, 138, 118, 55, true);
  import('../../creature-library/kit/install.mjs').then(async ({ attach }) => {
    try {
      creatureHaresA = await attach({
        scene: hareGrpA,
        x: -148,
        z: -112,
        yaw: 0.6,
        count: 3,
        respawn: 8,
        ground: getFloor15WalkableHeight,
        clear: (x, z, rad) => Math.hypot(x + 148, z + 112) + rad < 14
      });
      creatureHaresB = await attach({
        scene: hareGrpB,
        x: 138,
        z: 118,
        yaw: -0.9,
        count: 3,
        respawn: 8,
        ground: getFloor15WalkableHeight,
        clear: (x, z, rad) => Math.hypot(x - 138, z - 118) + rad < 14
      });
    } catch (e) {
      console.warn('[Floor015] Creature Library bud-hare mount skipped:', e?.message || e);
    }
  }).catch(() => {});

  // --- F. TERRACED SALT EVAPORATION PANS IN EAST WINDMILL DISTRICT (brine-teal crystal pools!) ---
  const panGeo = new THREE.BoxGeometry(11.0, 0.30, 9.0);
  const panMat = new THREE.MeshStandardMaterial({ color: 0xbcd4da, roughness: 0.22, metalness: 0.14 });
  const panFrameGeo = new THREE.BoxGeometry(12.2, 0.56, 10.2);
  const panFrameMat = mats.wood || new THREE.MeshStandardMaterial({ color: 0x5c4a3a, roughness: 0.86, metalness: 0.04 });
  const panCoords = [
    [186, -4], [202, -4], [186, 10], [234, 6], [234, 20], [186, 24], [250, 12], [250, 26]
  ];
  const panIm = new THREE.InstancedMesh(panGeo, panMat, panCoords.length);
  const panFIm = new THREE.InstancedMesh(panFrameGeo, panFrameMat, panCoords.length);
  const pm = new THREE.Matrix4();
  panCoords.forEach(([px, pz], i) => {
    const py = getFloor15Height(px, pz);
    pm.makeTranslation(px, py + 0.16, pz);
    panIm.setMatrixAt(i, pm);
    pm.makeTranslation(px, py + 0.02, pz);
    panFIm.setMatrixAt(i, pm);
  });
  panIm.instanceMatrix.needsUpdate = true;
  panFIm.instanceMatrix.needsUpdate = true;
  panIm.receiveShadow = true;
  root.add(panFIm, panIm);

  return {
    root,
    detailLayer,
    questBoardAnchors,
    sharedChestSpots,
    syncChests(openedMap) {
      if (!openedMap) return;
      sharedChestSpots.forEach((ch) => {
        const isOpen = !!openedMap[ch.id];
        const cl = closedChests.get(ch.id);
        const op = openChests.get(ch.id);
        if (cl) cl.visible = !isOpen;
        if (op) op.visible = isOpen;
      });
    },
    update(dt, elapsed, waterY, playerPos, camPos) {
      // Distance-cull heavy hero landmarks, weapon racks, quest boards, chests & bud-hares every frame!
      const isHighOrbit = !!camPos && camPos.y > 160;
      detailLayer.visible = !isHighOrbit;
      for (let i = 0; i < detailGroups.length; i++) {
        const g = detailGroups[i];
        if (isHighOrbit && g.smallProp) {
          g.obj.visible = false;
          continue;
        }
        let dSq = Infinity;
        if (camPos) {
          const dx = camPos.x - g.cx;
          const dz = camPos.z - g.cz;
          dSq = dx * dx + dz * dz;
        }
        if (playerPos && !isHighOrbit) {
          const px = playerPos.x - g.cx;
          const pz = playerPos.z - g.cz;
          const pSq = px * px + pz * pz;
          if (pSq < dSq) dSq = pSq;
        }
        g.obj.visible = dSq <= g.maxDistSq;
      }
      // Spin all 4 Blender windmill rotors smoothly
      for (let i = 0; i < windmillRotors.length; i++) {
        const w = windmillRotors[i];
        w.mesh.rotation.z = -(elapsed * w.speed + w.phase);
      }
      // Gently bob moored fjord boats on active tide level
      for (let i = 0; i < mooredBoats.length; i++) {
        const b = mooredBoats[i];
        b.mesh.position.y = waterY - 0.14 + Math.sin(elapsed * 1.45 + b.phase) * 0.10;
        b.mesh.rotation.z = Math.sin(elapsed * 1.1 + b.phase) * 0.04;
        b.mesh.rotation.x = Math.cos(elapsed * 0.85 + b.phase) * 0.025;
      }
      // Gently float & spin shared polyhedron crystals
      for (let i = 0; i < floatingCrystals.length; i++) {
        const fc = floatingCrystals[i];
        fc.mesh.position.y = fc.baseY + Math.sin(elapsed * 1.9 + fc.phase) * 0.28;
        fc.mesh.rotation.y = elapsed * 0.85 + fc.phase;
      }
      // Creature Library Bud-Hares (only tick when player is within 48m!)
      if (playerPos) {
        if (creatureHaresA && hareGrpA.visible && Math.hypot(playerPos.x + 148, playerPos.z + 112) < 48) {
          creatureHaresA.update(Math.min(dt, 0.25), playerPos);
        }
        if (creatureHaresB && hareGrpB.visible && Math.hypot(playerPos.x - 138, playerPos.z - 118) < 48) {
          creatureHaresB.update(Math.min(dt, 0.25), playerPos);
        }
      }
    }
  };
}
