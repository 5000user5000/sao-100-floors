// ai_assisted: true · human_reviewed: false
// GPU-instanced, zero-GC attack VFX particle pools for Floor 015 (Boss Arena & Open World).
// 4 InstancedMesh draw calls max when active (0 when idle):
//   1. Velocity-stretched tapered sparks, matte salt/stone/wood chips & arching water droplets
//   2. Camera-facing slash scars, break halos, perfect-parry metallic clash & charge glint
//   3. Volumetric procedural-noise billowing dust / water-spray / mist billboards (soft floor fade)
//   4. Ground radial fracture cracks (dry/platform) & foaming splash ripples (water)
// Zero external textures or URLs — all noise, lighting & shapes computed in GLSL.

/** Builds a slender tapered double-cone diamond spindle along local +Z (-0.5 .. +0.5). */
function buildStreakGeometry(T) {
  const w = 0.5;
  const positions = new Float32Array([
    0, 0, -0.5,
    w, 0,  0.16,
    0, w,  0.16,
   -w, 0,  0.16,
    0, -w, 0.16,
    0, 0,  0.5
  ]);
  const indices = [
    0, 2, 1,  0, 3, 2,  0, 4, 3,  0, 1, 4,
    5, 1, 2,  5, 2, 3,  5, 3, 4,  5, 4, 1
  ];
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const SPARK_VS = /* glsl */ `
attribute vec4 aMeta; // x: age/life (0..1), y: kind (0=spark, 1=chip, 2=water), z: brightness, w: seed
varying vec4 vMeta;
varying vec3 vColor;
varying vec3 vLocalPos;
varying vec3 vWorldNormal;
void main() {
  vMeta = aMeta;
  vColor = instanceColor;
  vLocalPos = position;
  mat3 nMat = mat3(instanceMatrix);
  vWorldNormal = normalize(nMat * normal);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const SPARK_FS = /* glsl */ `
uniform float uBrightnessCap;
varying vec4 vMeta;
varying vec3 vColor;
varying vec3 vLocalPos;
varying vec3 vWorldNormal;
void main() {
  float t = clamp(vMeta.x, 0.0, 1.0);
  float kind = vMeta.y;
  float bright = vMeta.z;

  if (kind < 0.5) {
    float along = clamp(vLocalPos.z + 0.5, 0.0, 1.0);
    float headHeat = smoothstep(0.28, 0.96, along);
    float tailMask = smoothstep(0.0, 0.24, along);
    float fade = (1.0 - smoothstep(0.42, 1.0, t)) * tailMask;
    float hot = (1.0 - smoothstep(0.0, 0.52, t)) * headHeat;
    vec3 ember = vColor * mix(1.15, 0.42, smoothstep(0.42, 1.0, t));
    vec3 col = mix(ember, vec3(1.0, 0.97, 0.88), hot * 0.90) * (bright * uBrightnessCap * (0.95 + 0.45 * headHeat));
    float a = clamp(fade * (0.48 + 0.52 * headHeat), 0.0, 1.0);
    if (a < 0.02) discard;
    gl_FragColor = vec4(col * a, a);
  } else if (kind < 1.5) {
    vec3 lightDir = normalize(vec3(0.35, 0.85, 0.40));
    float ndl = 0.48 + 0.52 * max(0.0, dot(normalize(vWorldNormal), lightDir));
    float fade = 1.0 - smoothstep(0.68, 1.0, t);
    vec3 col = vColor * ndl;
    float a = clamp(fade * 0.94, 0.0, 1.0);
    if (a < 0.02) discard;
    gl_FragColor = vec4(col * a, a);
  } else {
    float along = clamp(vLocalPos.z + 0.5, 0.0, 1.0);
    float spec = pow(max(0.0, dot(normalize(vWorldNormal), normalize(vec3(0.2, 0.9, 0.35)))), 4.0);
    float fade = (1.0 - smoothstep(0.55, 1.0, t)) * (0.45 + 0.55 * along);
    vec3 col = mix(vColor, vec3(0.9, 0.96, 1.0), 0.45) * (0.8 + 0.4 * spec);
    float a = clamp(fade * 0.78, 0.0, 1.0);
    if (a < 0.02) discard;
    gl_FragColor = vec4(col * a, a);
  }
}
`;

const IMPACT_VS = /* glsl */ `
attribute vec4 aImpact; // x: age/life (0..1), y: kind (0=scar, 1=break, 2=parry, 3=glint), z: angle, w: intensity
varying vec2 vQ;
varying vec4 vImpact;
varying vec3 vTint;
void main() {
  vQ = uv * 2.0 - 1.0;
  vImpact = aImpact;
  vTint = instanceColor;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position.z -= 0.018 * gl_Position.w;
}
`;

const IMPACT_FS = /* glsl */ `
uniform float uBrightnessCap;
varying vec2 vQ;
varying vec4 vImpact;
varying vec3 vTint;

float razorCut(vec2 p, float t, float halfW) {
  float reach = 0.14 + 0.86 * smoothstep(0.0, 0.18, t);
  float back = mix(-reach, reach * 0.85, smoothstep(0.55, 1.0, t));
  float u = (2.0 * p.x - back - reach) / max(0.002, reach - back);
  if (abs(u) > 1.0) return 0.0;
  float taper = sqrt(max(0.0, 1.0 - u * u));
  float w = halfW * taper * (1.0 - smoothstep(0.22, 1.0, t));
  float d = abs(p.y);
  float body = 1.0 - smoothstep(w * 0.25, max(0.006, w), d);
  float core = 1.0 - smoothstep(0.0, max(0.004, w * 0.42), d);
  return body * (0.72 + 0.65 * core);
}

void main() {
  float t = clamp(vImpact.x, 0.0, 1.0);
  float kind = vImpact.y;
  float ang = vImpact.z;
  float intensity = vImpact.w;
  float cs = cos(ang), sn = sin(ang);
  vec2 rp = mat2(cs, -sn, sn, cs) * vQ;
  float r = length(vQ);

  float energy = 0.0;
  float coreMix = 0.0;

  if (kind < 0.5) {
    energy = razorCut(rp + vec2(0.0, 0.16 * rp.x * rp.x), t, 0.034) * 0.9;
    coreMix = smoothstep(0.85, 1.32, energy);
  } else if (kind < 1.5) {
    float mainCut = razorCut(rp + vec2(0.0, 0.16 * rp.x * rp.x), t, 0.042);
    float crossCut = 0.6 * razorCut(mat2(0.82, -0.57, 0.57, 0.82) * rp / 0.7, t, 0.034);
    float ringR = 0.14 + 0.82 * (1.0 - (1.0 - t) * (1.0 - t));
    float thinRing = (1.0 - smoothstep(0.008, 0.032, abs(r - ringR))) * (1.0 - smoothstep(0.1, 0.7, t)) * 0.3;
    energy = max(max(mainCut, crossCut), thinRing);
    coreMix = smoothstep(0.82, 1.35, energy);
  } else if (kind < 2.5) {
    float fade = 1.0 - smoothstep(0.25, 1.0, t);
    float hRay = (1.0 - smoothstep(0.004, 0.026 * fade + 0.004, abs(rp.y))) * (1.0 - smoothstep(0.05, 0.95, abs(rp.x)));
    // Metal on metal: a short glare and one flat streak. A ring and a cross here read as a gun sight
    float center = (1.0 - smoothstep(0.0, 0.26 * (1.0 - 0.6 * t), r)) * (1.0 - smoothstep(0.0, 0.6, t));
    energy = max(hRay * 0.9, center * center * 1.6) * fade;
    coreMix = smoothstep(0.65, 1.25, energy);
  } else {
    float fade = 1.0 - smoothstep(0.2, 1.0, t);
    float hRay = (1.0 - smoothstep(0.005, 0.030, abs(rp.y))) * (1.0 - smoothstep(0.05, 0.88, abs(rp.x)));
    float vRay = (1.0 - smoothstep(0.005, 0.026, abs(rp.x))) * (1.0 - smoothstep(0.05, 0.68, abs(rp.y)));
    float dotC = (1.0 - smoothstep(0.02, 0.16, r));
    energy = max(max(hRay, vRay * 0.85), dotC) * fade;
    coreMix = smoothstep(0.55, 1.0, energy);
  }

  float a = clamp(energy * intensity, 0.0, 1.0);
  if (a < 0.015) discard;
  vec3 col = mix(vTint, vec3(1.0, 0.98, 0.94), coreMix * 0.78) * uBrightnessCap;
  gl_FragColor = vec4(col * a, a);
}
`;

// --- F3 Pool 3: Volumetric Procedural-Noise Dust / Water Mist Billboards ---
const DUST_VS = /* glsl */ `
attribute vec4 aDust; // x: age/life (0..1), y: spin/seed, z: opacity, w: groundY
varying vec2 vQ;
varying vec4 vDust;
varying vec3 vColor;
varying float vWorldY;
void main() {
  vQ = uv * 2.0 - 1.0;
  vDust = aDust;
  vColor = instanceColor;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorldY = wp.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const DUST_FS = /* glsl */ `
uniform float uFastMode;
uniform float uLight; // how bright the place is: dust has no lamps of its own
varying vec2 vQ;
varying vec4 vDust;
varying vec3 vColor;
varying float vWorldY;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.05;
    a *= 0.5;
  }
  return v;
}

void main() {
  float t = clamp(vDust.x, 0.0, 1.0);
  float seed = vDust.y;
  float maxOp = vDust.z;
  float groundY = vDust.w;

  // Soft floor contact fade — eliminates any hard straight clipping seam where quad meets ground/water
  float floorFade = smoothstep(-0.04, 0.34, vWorldY - groundY);
  if (floorFade < 0.01) discard;

  // Rotate UV gently over life for organic rolling swirl
  float ang = seed * 6.2832 + t * (1.2 - 2.4 * fract(seed * 7.13));
  float cs = cos(ang), sn = sin(ang);
  vec2 p = mat2(cs, -sn, sn, cs) * vQ;
  float r = length(p);
  if (r > 1.0) discard;

  float density;
  float lobeLight = 0.5;
  if (uFastMode > 0.5) {
    // F6 fast quality: skip procedural fBM noise for maximum fill-rate speed
    density = smoothstep(1.0, 0.22, r);
    lobeLight = clamp(0.45 + vQ.y * 0.35, 0.2, 0.9);
  } else {
    // Layered curling fBM noise erodes outer edge into sculpted rolling cloud lobes
    vec2 np = p * 2.65 + vec2(seed * 19.7, -t * 1.25);
    float n1 = fbm(np);
    float n2 = vnoise(p * 5.2 + vec2(-t * 0.95, seed * 11.3));
    float cloud = n1 * 0.70 + n2 * 0.30;
    float radial = smoothstep(0.96, 0.16, r + (cloud - 0.5) * 0.50);
    float erode = smoothstep(t * 0.58, t * 0.58 + 0.34, cloud + (1.0 - r) * 0.44);
    density = radial * erode;
    // Stronger two-tone directional volumetric shading so rolling lobes read clearly
    lobeLight = clamp(0.32 + vQ.y * 0.38 + (n1 - 0.45) * 0.58, 0.12, 1.0);
  }

  float lifeEnv = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.30, 1.0, t));
  float a = clamp(density * lifeEnv * floorFade * maxOp, 0.0, 0.80);
  if (a < 0.012) discard;

  vec3 shadowCol = vColor * vec3(0.52, 0.57, 0.65);
  vec3 litCol = vColor * vec3(1.08, 1.05, 1.00);
  vec3 col = mix(shadowCol, litCol, lobeLight) * uLight;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}
`;

// --- F3 Pool 4: Ground Radial Fracture Cracks (dry/platform) & Foaming Splash Ripples (water) ---
const CRACK_VS = /* glsl */ `
attribute vec4 aCrack; // x: age/life (0..1), y: isWater (0 or 1), z: seed, w: intensity
varying vec2 vQ;
varying vec4 vCrack;
varying vec3 vColor;
void main() {
  vQ = uv * 2.0 - 1.0;
  vCrack = aCrack;
  vColor = instanceColor;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;

const CRACK_FS = /* glsl */ `
varying vec2 vQ;
varying vec4 vCrack;
varying vec3 vColor;

float hash11(float p) {
  return fract(sin(p * 127.1) * 43758.5453);
}

void main() {
  float t = clamp(vCrack.x, 0.0, 1.0);
  float isWater = vCrack.y;
  float seed = vCrack.z;
  float intensity = vCrack.w;
  float r = length(vQ);
  if (r > 1.0) discard;

  if (isWater > 0.5) {
    // Water impact: crisp foaming concentric ripples (NO flat solid disc, NO stone cracks!)
    float expand1 = 0.16 + 0.78 * (1.0 - (1.0 - t) * (1.0 - t));
    float expand2 = 0.08 + 0.56 * smoothstep(0.0, 0.85, t);
    float ang = atan(vQ.y, vQ.x);
    float wobble = sin(ang * 3.0 + seed * 12.0) * 0.012 + sin(ang * 7.0 - seed * 7.0) * 0.005;
    float r1 = 1.0 - smoothstep(0.0, 0.075, abs(r + wobble - expand1));
    float r2 = (1.0 - smoothstep(0.0, 0.055, abs(r - wobble * 0.7 - expand2))) * 0.6;
    // Foam breaks up along the ring
    float patchy = 0.45 + 0.55 * smoothstep(-0.5, 0.9, sin(ang * 5.0 + seed * 40.0) + 0.7 * sin(ang * 13.0 - seed * 23.0 + r * 30.0));
    r1 *= r1 * patchy; r2 *= r2 * patchy;
    float foam = max(r1, r2) * (1.0 - smoothstep(0.30, 1.0, t)) * smoothstep(0.0, 0.05, t);
    float a = clamp(foam * intensity * 0.6, 0.0, 0.6);
    if (a < 0.015) discard;
    gl_FragColor = vec4(vColor, a);
    #include <colorspace_fragment>
    return;
  }

  // Dry / Platform impact: jagged radial branching fissures expanding outward rapidly on impact
  float ang = atan(vQ.y, vQ.x) + seed * 6.2832;
  float rays = 9.0;
  float sector = floor(ang * rays / 6.2832);
  float localA = fract(ang * rays / 6.2832) - 0.5;
  float h = hash11(sector + seed * 31.7);
  // Jagged zig-zag crack path along radius
  float jag = sin(r * 19.0 + h * 18.0) * 0.075 + cos(r * 34.0 - h * 9.0) * 0.038;
  float distToCrack = abs(localA + jag) * (0.28 + r * 1.15);

  // Secondary branching hairline crack
  float branchOff = abs(localA - 0.18 + sin(r * 25.0 + h * 11.0) * 0.05) * (0.35 + r * 1.35);
  float reach = (0.58 + 0.38 * h) * smoothstep(0.0, 0.09, t);
  float inReach = smoothstep(reach, reach - 0.14, r) * smoothstep(0.04, 0.12, r);
  float branchReach = smoothstep(reach * 0.82, reach * 0.65, r) * smoothstep(0.24, 0.34, r);

  float crackW = mix(0.044, 0.011, r);
  float mainCrack = (1.0 - smoothstep(crackW * 0.32, crackW, distToCrack)) * inReach;
  float subCrack = (1.0 - smoothstep(0.005, 0.018, branchOff)) * branchReach * 0.78;

  // Inner fractured crater ring around hammer impact point (dark chiseled rim, never solid yellow!)
  float innerRim = (1.0 - smoothstep(0.014, 0.055, abs(r - 0.17 - jag * 0.25))) * smoothstep(0.0, 0.06, t) * 0.82;

  float fissure = max(max(mainCrack, subCrack), innerRim);
  float fade = 1.0 - smoothstep(0.55, 1.0, t);
  // Brief dust/stress highlight ONLY inside the narrow crack core during first 0.18s
  float stress = (1.0 - smoothstep(0.0, 0.22, t)) * (1.0 - smoothstep(0.0, 0.52, r));
  vec3 darkRock = vec3(0.07, 0.08, 0.10);
  vec3 rimDust = mix(vColor, vec3(0.62, 0.58, 0.5), 0.75);
  vec3 col = mix(darkRock, rimDust, clamp(stress * 0.75 + (1.0 - fissure) * 0.2, 0.0, 0.85));

  float a = clamp(fissure * fade * intensity * 0.92, 0.0, 0.92);
  if (a < 0.015) discard;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}
`;

/**
 * Creates the pooled, instanced attack VFX particle system (sparks/chips/droplets,
 * impact scars/rings/parry, volumetric procedural-noise dust/mist, and ground cracks/ripples).
 * Draw calls: 0 when idle, <= 4 max when everything fires simultaneously.
 */
export function createAttackFxParticles({
  THREE: T,
  scene,
  quality = 'balanced',
  reducedMotion = false,
  brightnessCap = 1.08,
  dustLight = 0.72,
  bloomLayer = null
}) {
  const MAX_SPARKS = 192;
  const MAX_IMPACTS = 24;
  const MAX_DUST = 96;
  const MAX_CRACKS = 12;

  let _quality = quality;
  let _reduced = !!reducedMotion;
  let _floorY = 0;
  const _initCol = new T.Color(0xffffff);
  const _ember = new T.Color(0xffb35c); // steel on shell burns orange; the weapon only tints it

  // --- Pool 1: Elongated Sparks + Matte Chips + Water Droplets (1 Draw Call) ---
  const sparkGeo = buildStreakGeometry(T);
  const sparkMeta = new Float32Array(MAX_SPARKS * 4);
  const sparkMetaAttr = new T.InstancedBufferAttribute(sparkMeta, 4);
  sparkMetaAttr.setUsage(T.DynamicDrawUsage);
  sparkGeo.setAttribute('aMeta', sparkMetaAttr);

  const sparkMat = new T.ShaderMaterial({
    uniforms: { uBrightnessCap: { value: brightnessCap } },
    vertexShader: SPARK_VS,
    fragmentShader: SPARK_FS,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
    premultipliedAlpha: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor
  });

  const sparkMesh = new T.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
  sparkMesh.frustumCulled = false;
  sparkMesh.count = 0;
  sparkMesh.visible = false;
  sparkMesh.renderOrder = 16;
  sparkMesh.setColorAt(0, _initCol);
  if (bloomLayer !== null) sparkMesh.layers.enable(bloomLayer);
  scene.add(sparkMesh);

  const sparks = Array.from({ length: MAX_SPARKS }, () => ({
    alive: false,
    px: 0, py: 0, pz: 0,
    vx: 0, vy: 0, vz: 0,
    age: 0, life: 0.35,
    kind: 0,
    width: 0.03,
    lenMul: 0.05,
    gravity: 14,
    drag: 2.2,
    bounce: 0.35,
    bright: 1.0,
    seed: 0,
    rx: 0, ry: 0, rz: 0,
    vrx: 0, vry: 0, vrz: 0,
    color: new T.Color(0xffd57a)
  }));
  let sparkCursor = 0;

  // --- Pool 2: Impact Slash Scars, Break Halos, Parry Clash & Glints (1 Draw Call) ---
  const impactGeo = new T.PlaneGeometry(1, 1);
  const impactAttrData = new Float32Array(MAX_IMPACTS * 4);
  const impactAttr = new T.InstancedBufferAttribute(impactAttrData, 4);
  impactAttr.setUsage(T.DynamicDrawUsage);
  impactGeo.setAttribute('aImpact', impactAttr);

  const impactMat = new T.ShaderMaterial({
    uniforms: { uBrightnessCap: { value: brightnessCap } },
    vertexShader: IMPACT_VS,
    fragmentShader: IMPACT_FS,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
    premultipliedAlpha: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor
  });

  const impactMesh = new T.InstancedMesh(impactGeo, impactMat, MAX_IMPACTS);
  impactMesh.frustumCulled = false;
  impactMesh.count = 0;
  impactMesh.visible = false;
  impactMesh.renderOrder = 17;
  impactMesh.setColorAt(0, _initCol);
  if (bloomLayer !== null) impactMesh.layers.enable(bloomLayer);
  scene.add(impactMesh);

  const impacts = Array.from({ length: MAX_IMPACTS }, () => ({
    alive: false,
    px: 0, py: 0, pz: 0,
    age: 0, life: 0.22,
    kind: 0,
    scale: 1.4,
    angle: 0,
    intensity: 1.0,
    color: new T.Color(0x58d4ff)
  }));
  let impactCursor = 0;

  // --- Pool 3: Volumetric Procedural-Noise Dust / Water Mist Billboards (1 Draw Call) ---
  // Intentionally NOT on BLOOM_LAYER so soft dust/mist never glows into white haze in Open World!
  const dustGeo = new T.PlaneGeometry(1, 1);
  const dustAttrData = new Float32Array(MAX_DUST * 4);
  const dustAttr = new T.InstancedBufferAttribute(dustAttrData, 4);
  dustAttr.setUsage(T.DynamicDrawUsage);
  dustGeo.setAttribute('aDust', dustAttr);

  const dustMat = new T.ShaderMaterial({
    uniforms: { uFastMode: { value: quality === 'fast' ? 1.0 : 0.0 }, uLight: { value: dustLight } },
    vertexShader: DUST_VS,
    fragmentShader: DUST_FS,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide
  });

  const dustMesh = new T.InstancedMesh(dustGeo, dustMat, MAX_DUST);
  dustMesh.frustumCulled = false;
  dustMesh.count = 0;
  dustMesh.visible = false;
  dustMesh.renderOrder = 13;
  dustMesh.setColorAt(0, _initCol);
  scene.add(dustMesh);

  const dusts = Array.from({ length: MAX_DUST }, () => ({
    alive: false,
    px: 0, py: 0, pz: 0,
    vx: 0, vy: 0, vz: 0,
    age: 0, life: 0.72,
    size0: 0.45, size1: 1.45,
    drag: 3.4,
    gravity: -0.6, // slight buoyancy or gentle drop
    opacity: 0.48,
    groundY: 0,
    seed: 0,
    color: new T.Color(0xd9d2c2)
  }));
  let dustCursor = 0;

  // --- Pool 4: Ground Radial Fracture Cracks & Foaming Water Ripples (1 Draw Call) ---
  const crackGeo = new T.PlaneGeometry(2, 2);
  crackGeo.rotateX(-Math.PI / 2);
  const crackAttrData = new Float32Array(MAX_CRACKS * 4);
  const crackAttr = new T.InstancedBufferAttribute(crackAttrData, 4);
  crackAttr.setUsage(T.DynamicDrawUsage);
  crackGeo.setAttribute('aCrack', crackAttr);

  const crackMat = new T.ShaderMaterial({
    vertexShader: CRACK_VS,
    fragmentShader: CRACK_FS,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });

  const crackMesh = new T.InstancedMesh(crackGeo, crackMat, MAX_CRACKS);
  crackMesh.frustumCulled = false;
  crackMesh.count = 0;
  crackMesh.visible = false;
  crackMesh.renderOrder = 6;
  crackMesh.setColorAt(0, _initCol);
  scene.add(crackMesh);

  const cracks = Array.from({ length: MAX_CRACKS }, () => ({
    alive: false,
    px: 0, py: 0, pz: 0,
    age: 0, life: 1.05,
    radius: 2.8,
    isWater: false,
    seed: 0,
    intensity: 1.0,
    color: new T.Color(0xd9d2c2)
  }));
  let crackCursor = 0;

  // Scratch transform helpers (zero per-frame allocations)
  const _obj = new T.Object3D();
  const _target = new T.Vector3();
  const _up = new T.Vector3(0, 1, 0);
  const _t1 = new T.Vector3();
  const _t2 = new T.Vector3();
  const _camQuat = new T.Quaternion();

  function _qualityScale() {
    if (_quality === 'fast') return 0.34;
    if (_quality === 'cinema') return 1.0;
    return 0.78;
  }

  function _dustCountScale() {
    return _qualityScale() * (_reduced ? 0.5 : 1.0);
  }

  function _takeSpark() {
    const s = sparks[sparkCursor];
    sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
    s.alive = true;
    s.age = 0;
    return s;
  }

  function _takeImpact() {
    const m = impacts[impactCursor];
    impactCursor = (impactCursor + 1) % MAX_IMPACTS;
    m.alive = true;
    m.age = 0;
    return m;
  }

  function _takeDust() {
    const d = dusts[dustCursor];
    dustCursor = (dustCursor + 1) % MAX_DUST;
    d.alive = true;
    d.age = 0;
    return d;
  }

  function _takeCrack() {
    const c = cracks[crackCursor];
    crackCursor = (crackCursor + 1) % MAX_CRACKS;
    c.alive = true;
    c.age = 0;
    return c;
  }

  function spawnDirectionalSparks({
    x, y, z,
    dx = 0, dy = 0.25, dz = 1,
    tx = 1, ty = 0.1, tz = 0,
    colorHex = 0xffd57a,
    count = 20,
    speed = 9.0,
    spread = 0.48,
    width = 0.032,
    lenMul = 0.048,
    lifeMin = 0.18,
    lifeMax = 0.42
  }) {
    const n = Math.max(2, Math.round(count * _qualityScale()));
    const dLen = Math.hypot(dx, dy, dz) || 1;
    const nx = dx / dLen, ny = dy / dLen, nz = dz / dLen;
    _t1.set(tx, ty, tz);
    if (_t1.lengthSq() < 1e-4) _t1.set(-nz, 0, nx);
    _t1.normalize();
    _t2.set(nx, ny, nz).cross(_t1);
    if (_t2.lengthSq() < 1e-4) _t2.set(0, 1, 0);
    _t2.normalize();

    for (let i = 0; i < n; i++) {
      const s = _takeSpark();
      // Struck sparks bunch around the blade's path and most of them are slow; an even fan reads as a star symbol
      const fanAngle = (Math.random() + Math.random() + Math.random() - 1.5) * 0.75 * spread * Math.PI;
      const lift = (Math.random() + Math.random() - 0.75) * spread * 0.9;
      const spd = speed * (0.22 + 1.08 * Math.pow(Math.random(), 1.7));
      const cf = Math.cos(fanAngle), sf = Math.sin(fanAngle);

      s.px = x + (Math.random() - 0.5) * 0.14;
      s.py = y + (Math.random() - 0.5) * 0.14;
      s.pz = z + (Math.random() - 0.5) * 0.14;
      s.vx = (nx * cf + _t1.x * sf + _t2.x * lift) * spd;
      s.vy = (ny * cf + _t1.y * sf + _t2.y * lift) * spd + 1.0 + Math.random() * 2.2;
      s.vz = (nz * cf + _t1.z * sf + _t2.z * lift) * spd;

      s.kind = 0;
      s.life = lifeMin + Math.random() * (lifeMax - lifeMin);
      s.width = width * (0.38 + Math.random() * 0.42);
      s.lenMul = lenMul * (0.42 + Math.random() * 0.4);
      s.gravity = 15.5;
      s.drag = 2.6 + Math.random() * 1.2;
      s.bounce = 0.32;
      s.bright = 0.82 + Math.random() * 0.42;
      s.seed = Math.random();
      s.color.setHex(colorHex).lerp(_ember, 0.62);
    }
  }

  function spawnChips({
    x, y, z,
    nx = 0, ny = 0.4, nz = 1,
    colorHex = 0xe8e2d6,
    count = 16,
    speed = 6.2,
    size = 0.085,
    spread = 0.85
  }) {
    const n = Math.max(2, Math.round(count * _qualityScale()));
    const dLen = Math.hypot(nx, ny, nz) || 1;
    const ux = nx / dLen, uy = ny / dLen, uz = nz / dLen;
    for (let i = 0; i < n; i++) {
      const s = _takeSpark();
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      s.px = x + (Math.random() - 0.5) * 0.25;
      s.py = y + (Math.random() - 0.5) * 0.22;
      s.pz = z + (Math.random() - 0.5) * 0.25;
      s.vx = (ux * 0.75 + Math.cos(ang) * spread) * spd;
      s.vy = Math.abs(uy) * spd * 0.6 + 1.8 + Math.random() * 4.4;
      s.vz = (uz * 0.75 + Math.sin(ang) * spread) * spd;
      s.kind = 1;
      s.life = 0.34 + Math.random() * 0.38;
      s.width = size * (0.55 + Math.random() * 0.9);
      s.lenMul = size * (0.9 + Math.random() * 0.9);
      s.gravity = 18.5;
      s.drag = 1.1;
      s.bounce = 0.38;
      s.bright = 1.0;
      s.seed = Math.random();
      s.rx = Math.random() * 6.28;
      s.ry = Math.random() * 6.28;
      s.rz = Math.random() * 6.28;
      s.vrx = (Math.random() - 0.5) * 16;
      s.vry = (Math.random() - 0.5) * 16;
      s.vrz = (Math.random() - 0.5) * 14;
      s.color.setHex(colorHex);
    }
  }

  function spawnWaterDroplets({
    x, y, z,
    colorHex = 0xbfe6f2,
    count = 20,
    speed = 6.8,
    radius = 0.4
  }) {
    const n = Math.max(2, Math.round(count * 1.6 * _qualityScale()));
    for (let i = 0; i < n; i++) {
      const s = _takeSpark();
      const ang = Math.random() * Math.PI * 2;
      const r = Math.random() * radius;
      const spd = speed * (0.4 + Math.random() * 0.85);
      s.px = x + Math.cos(ang) * r;
      s.py = y + 0.08 + Math.random() * 0.12;
      s.pz = z + Math.sin(ang) * r;
      s.vx = Math.cos(ang) * spd;
      s.vy = 1.6 + Math.random() * 5.6;
      s.vz = Math.sin(ang) * spd;
      s.kind = 2;
      s.life = 0.34 + Math.random() * 0.34;
      s.width = 0.018 + Math.random() * Math.random() * 0.05;
      s.lenMul = 0.012 + Math.random() * 0.008;
      s.gravity = 16.5;
      s.drag = 1.5;
      s.bounce = 0.1;
      s.bright = 1.0;
      s.seed = Math.random();
      s.color.setHex(colorHex);
    }
  }

  function spawnLegacySparks(x, y, z, colorHex = 0xffd57a, count = 24, speed = 7.5) {
    if (colorHex === 0xd9d2c2 || colorHex === 0xe6e1d7 || colorHex === 0xf2f0ea || colorHex === 0xf2eee4) {
      spawnChips({ x, y, z, nx: 0, ny: 0.7, nz: 0, colorHex, count: Math.min(count, 28), speed: speed * 0.78, size: 0.075 });
      return;
    }
    if (colorHex === 0xbfe6f2) {
      spawnWaterDroplets({ x, y, z, colorHex, count: Math.min(count, 24), speed: speed * 0.85, radius: 0.35 });
      return;
    }
    spawnDirectionalSparks({
      x, y, z,
      dx: 0, dy: 0.65, dz: 0.25,
      tx: 1, ty: 0, tz: 0,
      colorHex,
      count: Math.min(count, 34),
      speed,
      spread: 1.45,
      width: 0.036,
      lenMul: 0.052
    });
  }

  function spawnImpact({ x, y, z, kind = 0, colorHex = 0x58d4ff, scale = 1.5, angle = 0, life = 0.22, intensity = 1.0 }) {
    if (_reduced && (kind === 2 || kind === 3)) return;
    const m = _takeImpact();
    m.px = x; m.py = y; m.pz = z;
    m.kind = kind;
    m.scale = scale;
    m.angle = angle;
    m.life = life;
    m.intensity = intensity;
    m.color.setHex(colorHex);
  }

  /**
   * Emits a rolling ground ring of soft volumetric dust / water-spray plumes.
   * Starts slightly outside `innerR` so the hero stays clearly visible in the center!
   */
  function spawnDustRing({
    x, y, z,
    colorHex = 0xd9d2c2,
    count = 16,
    innerR = 0.75,
    speed = 4.6,
    size0 = 0.65,
    size1 = 1.85,
    life = 0.78,
    opacity = 0.52,
    lift = 1.15,
    isWater = false
  }) {
    const n = Math.max(3, Math.round(count * _dustCountScale()));
    for (let i = 0; i < n; i++) {
      const d = _takeDust();
      const ang = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const r = innerR * (0.75 + Math.random() * 0.45);
      const spd = speed * (0.72 + Math.random() * 0.55);
      d.px = x + Math.cos(ang) * r;
      d.py = y + (isWater ? 0.36 : 0.26) + Math.random() * 0.18;
      d.pz = z + Math.sin(ang) * r;
      d.vx = Math.cos(ang) * spd;
      d.vy = lift * (isWater ? 1.45 : 0.85) * (0.65 + Math.random() * 0.65);
      d.vz = Math.sin(ang) * spd;
      d.life = life * (0.78 + Math.random() * 0.34);
      d.size0 = size0 * (0.8 + Math.random() * 0.4);
      d.size1 = size1 * (0.82 + Math.random() * 0.38);
      d.drag = isWater ? 2.6 : 3.3;
      d.gravity = isWater ? 2.4 : 0.55;
      d.opacity = opacity;
      d.groundY = y;
      d.seed = Math.random();
      d.color.setHex(colorHex);
    }
  }

  /** Emits a directional trail / footstep puff of soft dust, water mist, or Mist-Step veil. */
  function spawnDustPuff({
    x, y, z,
    vx = 0, vy = 0.7, vz = 0,
    colorHex = 0xd9d2c2,
    count = 4,
    spread = 0.35,
    size0 = 0.38,
    size1 = 1.05,
    life = 0.55,
    opacity = 0.42
  }) {
    const n = Math.max(1, Math.round(count * _dustCountScale()));
    for (let i = 0; i < n; i++) {
      const d = _takeDust();
      d.px = x + (Math.random() - 0.5) * spread;
      d.py = y + 0.22 + Math.random() * 0.16;
      d.pz = z + (Math.random() - 0.5) * spread;
      d.vx = vx + (Math.random() - 0.5) * 1.4;
      d.vy = vy + Math.random() * 0.65;
      d.vz = vz + (Math.random() - 0.5) * 1.4;
      d.life = life * (0.78 + Math.random() * 0.35);
      d.size0 = size0 * (0.8 + Math.random() * 0.35);
      d.size1 = size1 * (0.85 + Math.random() * 0.35);
      d.drag = 3.6;
      d.gravity = 0.4;
      d.opacity = opacity;
      d.groundY = y;
      d.seed = Math.random();
      d.color.setHex(colorHex);
    }
  }

  /** Spawns a procedural radial ground fracture crack (dry/platform) or foaming splash ripple (water). */
  function spawnGroundCrack({ x, y, z, radius = 2.6, isWater = false, colorHex = 0xd9d2c2, life = 1.0, intensity = 1.0 }) {
    const c = _takeCrack();
    c.px = x;
    c.py = y + 0.035;
    c.pz = z;
    c.radius = radius;
    c.isWater = !!isWater;
    c.life = isWater ? Math.min(life, 0.72) : life;
    c.seed = Math.random();
    c.intensity = intensity;
    c.color.setHex(colorHex);
  }

  function update(dt, camera, floorY = 0) {
    _floorY = floorY;

    // 1. Step sparks / chips / droplets
    let sCount = 0;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = sparks[i];
      if (!s.alive) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.alive = false;
        continue;
      }
      const damp = Math.exp(-s.drag * dt);
      s.vx *= damp;
      s.vz *= damp;
      s.vy = (s.vy - s.gravity * dt) * (1 - 0.12 * dt);
      s.px += s.vx * dt;
      s.py += s.vy * dt;
      s.pz += s.vz * dt;
      if (s.py < _floorY + 0.02) {
        s.py = _floorY + 0.02;
        if (s.vy < -0.5) {
          s.vy = -s.vy * s.bounce;
          s.vx *= 0.62;
          s.vz *= 0.62;
        } else {
          s.vy = 0;
        }
      }

      const t = s.age / s.life;
      _obj.position.set(s.px, s.py, s.pz);
      if (s.kind === 1) {
        s.rx += s.vrx * dt; s.ry += s.vry * dt; s.rz += s.vrz * dt;
        _obj.rotation.set(s.rx, s.ry, s.rz);
        const shrink = 1 - Math.max(0, (t - 0.65) / 0.35);
        _obj.scale.set(s.width * 0.82 * shrink, s.width * 0.40 * shrink, s.lenMul * 0.76 * shrink);
      } else {
        const spd = Math.hypot(s.vx, s.vy, s.vz);
        if (spd > 0.05) {
          _target.set(s.px + s.vx, s.py + s.vy, s.pz + s.vz);
          _obj.up.copy(_up);
          _obj.lookAt(_target);
        }
        const thin = 1 - t * 0.68;
        const streakLen = Math.max(s.width * 2.2, Math.min(0.88, spd * s.lenMul));
        _obj.scale.set(s.width * thin, s.width * thin, streakLen);
      }
      _obj.updateMatrix();
      sparkMesh.setMatrixAt(sCount, _obj.matrix);
      sparkMesh.setColorAt(sCount, s.color);
      const o = sCount * 4;
      sparkMeta[o] = t;
      sparkMeta[o + 1] = s.kind;
      sparkMeta[o + 2] = s.bright;
      sparkMeta[o + 3] = s.seed;
      sCount++;
    }
    sparkMesh.count = sCount;
    sparkMesh.visible = sCount > 0;
    if (sCount > 0) {
      sparkMesh.instanceMatrix.needsUpdate = true;
      if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
      sparkMetaAttr.needsUpdate = true;
    }

    if (camera) _camQuat.setFromRotationMatrix(camera.matrixWorld);

    // 2. Step camera-facing impact scars, break rings & parry clashes
    let mCount = 0;
    for (let i = 0; i < MAX_IMPACTS; i++) {
      const m = impacts[i];
      if (!m.alive) continue;
      m.age += dt;
      if (m.age >= m.life) {
        m.alive = false;
        continue;
      }
      const t = m.age / m.life;
      _obj.position.set(m.px, m.py, m.pz);
      _obj.quaternion.copy(_camQuat);
      _obj.scale.setScalar(m.scale);
      _obj.updateMatrix();
      impactMesh.setMatrixAt(mCount, _obj.matrix);
      impactMesh.setColorAt(mCount, m.color);
      const o = mCount * 4;
      impactAttrData[o] = t;
      impactAttrData[o + 1] = m.kind;
      impactAttrData[o + 2] = m.angle;
      impactAttrData[o + 3] = m.intensity;
      mCount++;
    }
    impactMesh.count = mCount;
    impactMesh.visible = mCount > 0;
    if (mCount > 0) {
      impactMesh.instanceMatrix.needsUpdate = true;
      if (impactMesh.instanceColor) impactMesh.instanceColor.needsUpdate = true;
      impactAttr.needsUpdate = true;
    }

    // 3. Step volumetric procedural-noise dust / water-mist billboards
    let dCount = 0;
    for (let i = 0; i < MAX_DUST; i++) {
      const d = dusts[i];
      if (!d.alive) continue;
      d.age += dt;
      if (d.age >= d.life) {
        d.alive = false;
        continue;
      }
      const damp = Math.exp(-d.drag * dt);
      d.vx *= damp;
      d.vz *= damp;
      d.vy = (d.vy - d.gravity * dt) * Math.exp(-1.8 * dt);
      d.px += d.vx * dt;
      d.py = Math.max(d.groundY + 0.08, d.py + d.vy * dt);
      d.pz += d.vz * dt;

      const t = d.age / d.life;
      const easeOut = 1 - (1 - t) * (1 - t);
      const sz = d.size0 + (d.size1 - d.size0) * easeOut;
      _obj.position.set(d.px, d.py, d.pz);
      _obj.quaternion.copy(_camQuat);
      _obj.scale.setScalar(sz);
      _obj.updateMatrix();
      dustMesh.setMatrixAt(dCount, _obj.matrix);
      dustMesh.setColorAt(dCount, d.color);
      const o = dCount * 4;
      dustAttrData[o] = t;
      dustAttrData[o + 1] = d.seed;
      dustAttrData[o + 2] = d.opacity;
      dustAttrData[o + 3] = d.groundY;
      dCount++;
    }
    dustMesh.count = dCount;
    dustMesh.visible = dCount > 0;
    if (dCount > 0) {
      dustMesh.instanceMatrix.needsUpdate = true;
      if (dustMesh.instanceColor) dustMesh.instanceColor.needsUpdate = true;
      dustAttr.needsUpdate = true;
    }

    // 4. Step ground fracture cracks / water splash ripples
    let cCount = 0;
    for (let i = 0; i < MAX_CRACKS; i++) {
      const c = cracks[i];
      if (!c.alive) continue;
      c.age += dt;
      if (c.age >= c.life) {
        c.alive = false;
        continue;
      }
      const t = c.age / c.life;
      _obj.position.set(c.px, c.py, c.pz);
      _obj.rotation.set(0, 0, 0);
      _obj.scale.set(c.radius, 1, c.radius);
      _obj.updateMatrix();
      crackMesh.setMatrixAt(cCount, _obj.matrix);
      crackMesh.setColorAt(cCount, c.color);
      const o = cCount * 4;
      crackAttrData[o] = t;
      crackAttrData[o + 1] = c.isWater ? 1.0 : 0.0;
      crackAttrData[o + 2] = c.seed;
      crackAttrData[o + 3] = c.intensity;
      cCount++;
    }
    crackMesh.count = cCount;
    crackMesh.visible = cCount > 0;
    if (cCount > 0) {
      crackMesh.instanceMatrix.needsUpdate = true;
      if (crackMesh.instanceColor) crackMesh.instanceColor.needsUpdate = true;
      crackAttr.needsUpdate = true;
    }
  }

  function clear() {
    for (let i = 0; i < MAX_SPARKS; i++) sparks[i].alive = false;
    for (let i = 0; i < MAX_IMPACTS; i++) impacts[i].alive = false;
    for (let i = 0; i < MAX_DUST; i++) dusts[i].alive = false;
    for (let i = 0; i < MAX_CRACKS; i++) cracks[i].alive = false;
    sparkMesh.count = 0; sparkMesh.visible = false;
    impactMesh.count = 0; impactMesh.visible = false;
    dustMesh.count = 0; dustMesh.visible = false;
    crackMesh.count = 0; crackMesh.visible = false;
  }

  /** Pre-compiles all 4 VFX ShaderMaterials & primes GPU PSOs on entry so the first attack never stalls >50ms. */
  function warmup(renderer, camera) {
    if (!renderer?.compile || !camera) return;
    _obj.position.set(0, -9999, 0);
    _obj.rotation.set(0, 0, 0);
    _obj.scale.set(0.0001, 0.0001, 0.0001);
    _obj.updateMatrix();
    const allMeshes = [sparkMesh, impactMesh, dustMesh, crackMesh];
    for (let i = 0; i < allMeshes.length; i++) {
      allMeshes[i].setMatrixAt(0, _obj.matrix);
      allMeshes[i].instanceMatrix.needsUpdate = true;
      allMeshes[i].count = 1;
      allMeshes[i].visible = true;
    }
    try {
      renderer.compile(scene, camera);
      if (typeof renderer.render === 'function') renderer.render(scene, camera);
    } finally {
      clear();
    }
  }

  function dispose() {
    clear();
    scene.remove(sparkMesh);
    sparkGeo.dispose(); sparkMat.dispose(); sparkMesh.dispose?.();
    scene.remove(impactMesh);
    impactGeo.dispose(); impactMat.dispose(); impactMesh.dispose?.();
    scene.remove(dustMesh);
    dustGeo.dispose(); dustMat.dispose(); dustMesh.dispose?.();
    scene.remove(crackMesh);
    crackGeo.dispose(); crackMat.dispose(); crackMesh.dispose?.();
  }

  return {
    spawnDirectionalSparks,
    spawnChips,
    spawnWaterDroplets,
    spawnLegacySparks,
    spawnImpact,
    spawnDustRing,
    spawnDustPuff,
    spawnGroundCrack,
    setQuality(mode) {
      _quality = mode || 'balanced';
      dustMat.uniforms.uFastMode.value = _quality === 'fast' ? 1.0 : 0.0;
    },
    setReducedMotion(flag) { _reduced = !!flag; },
    get activeSparkCount() { return sparkMesh.count; },
    get activeImpactCount() { return impactMesh.count; },
    get activeDustCount() { return dustMesh.count; },
    get activeCrackCount() { return crackMesh.count; },
    get maxSparks() { return MAX_SPARKS; },
    get maxImpacts() { return MAX_IMPACTS; },
    get maxDust() { return MAX_DUST; },
    get maxCracks() { return MAX_CRACKS; },
    get fastMode() { return dustMat.uniforms.uFastMode.value > 0.5; },
    get reducedMotion() { return _reduced; },
    get meshes() { return [sparkMesh, impactMesh, dustMesh, crackMesh]; },
    warmup,
    update,
    clear,
    dispose
  };
}
