// ai_assisted: true · human_reviewed: false
// GPU-instanced, zero-GC attack VFX particle pools for Floor 015 (Boss Arena & Open World).
// F2: Velocity-stretched tapered sparks, matte tumbling salt/stone chips, water droplets,
//     and crisp razor slash scars / break halos / perfect-parry metallic clash glints.
// Zero external textures or URLs — all shading & shapes computed analytically in GLSL.

/** Builds a slender tapered double-cone diamond spindle along local +Z (-0.5 .. +0.5). */
function buildStreakGeometry(T) {
  // 6 vertices: tail tip (0,0,-0.5), 4 mid-ring vertices at z=+0.16, head tip (0,0,+0.5)
  const w = 0.5;
  const positions = new Float32Array([
    0, 0, -0.5,      // 0: tail
    w, 0,  0.16,     // 1: +X
    0, w,  0.16,     // 2: +Y
   -w, 0,  0.16,     // 3: -X
    0, -w, 0.16,     // 4: -Y
    0, 0,  0.5       // 5: head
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
    // Kind 0: Velocity-stretched metallic spark with blackbody cooling ramp
    float along = clamp(vLocalPos.z + 0.5, 0.0, 1.0); // 0=tail, 1=head
    float headHeat = smoothstep(0.18, 0.92, along);
    float fade = (1.0 - smoothstep(0.45, 1.0, t)) * smoothstep(0.0, 0.18, along);
    // Hot incandescent core only at birth & leading tip; cools into weapon/amber tint
    float hot = (1.0 - smoothstep(0.0, 0.36, t)) * headHeat;
    vec3 ember = vColor * mix(1.0, 0.38, smoothstep(0.45, 1.0, t));
    vec3 col = mix(ember, vec3(1.0, 0.96, 0.88), hot * 0.78) * (bright * uBrightnessCap);
    float a = clamp(fade * (0.55 + 0.45 * headHeat), 0.0, 1.0);
    if (a < 0.02) discard;
    gl_FragColor = vec4(col * a, a);
  } else if (kind < 1.5) {
    // Kind 1: Matte tumbling salt crust / rock / wood chip (no bloom-wash!)
    vec3 lightDir = normalize(vec3(0.35, 0.85, 0.40));
    float ndl = 0.48 + 0.52 * max(0.0, dot(normalize(vWorldNormal), lightDir));
    float fade = 1.0 - smoothstep(0.68, 1.0, t);
    vec3 col = vColor * ndl;
    float a = clamp(fade * 0.94, 0.0, 1.0);
    if (a < 0.02) discard;
    gl_FragColor = vec4(col * a, a);
  } else {
    // Kind 2: Sea-spray water droplet (cool translucent foam-blue with tiny specular tip)
    float along = clamp(vLocalPos.z + 0.5, 0.0, 1.0);
    float spec = pow(max(0.0, dot(normalize(vWorldNormal), normalize(vec3(0.2, 0.9, 0.35)))), 4.0);
    float fade = (1.0 - smoothstep(0.55, 1.0, t)) * (0.45 + 0.55 * along);
    vec3 col = vColor * (0.85 + 0.35 * spec);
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
  // Gently bias forward in clip Z so scars sit cleanly atop carapace without z-fighting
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
    // 0: Exposed hit razor slash scar (sleek, fast, weapon-colored with razor center)
    float cut = razorCut(rp, t, 0.055);
    float micro = 0.45 * razorCut(mat2(0.82, -0.57, 0.57, 0.82) * rp / 0.58, t, 0.042);
    energy = max(cut, micro);
    coreMix = smoothstep(0.85, 1.32, energy);
  } else if (kind < 1.5) {
    // 1: Break / weakpoint scar — longer double cut + crisp fast-fading thin shock halo
    float mainCut = razorCut(rp, t, 0.064);
    float crossCut = 0.68 * razorCut(mat2(0.45, -0.89, 0.89, 0.45) * rp / 0.72, t, 0.046);
    float ringR = 0.14 + 0.82 * (1.0 - (1.0 - t) * (1.0 - t));
    float thinRing = (1.0 - smoothstep(0.008, 0.032, abs(r - ringR))) * (1.0 - smoothstep(0.18, 1.0, t)) * 0.92;
    energy = max(max(mainCut, crossCut), thinRing);
    coreMix = smoothstep(0.82, 1.35, energy);
  } else if (kind < 2.5) {
    // 2: Perfect Parry metallic clash — razor 4-ray cross-flare + quick shock ring (<=0.24s)
    float fade = 1.0 - smoothstep(0.25, 1.0, t);
    float hRay = (1.0 - smoothstep(0.004, 0.026 * fade + 0.004, abs(rp.y))) * (1.0 - smoothstep(0.05, 0.95, abs(rp.x)));
    float vRay = (1.0 - smoothstep(0.004, 0.022 * fade + 0.004, abs(rp.x))) * (1.0 - smoothstep(0.05, 0.72, abs(rp.y)));
    float center = (1.0 - smoothstep(0.02, 0.14, r)) * (1.0 - smoothstep(0.0, 0.55, t));
    float ringR = 0.12 + 0.78 * smoothstep(0.0, 0.85, t);
    float ring = (1.0 - smoothstep(0.008, 0.028, abs(r - ringR))) * (1.0 - t) * 0.85;
    energy = max(max(hRay * 1.25, vRay * 0.95), max(center * 1.45, ring)) * fade;
    coreMix = smoothstep(0.65, 1.25, energy);
  } else {
    // 3: Full-charge blade glint — tiny sharp diamond sparkle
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

/**
 * Creates the pooled, instanced attack VFX particle & impact system.
 * Draw calls: 0 when idle, at most 2 in F2 (1 for sparks/chips/droplets, 1 for slash scars/rings/parry).
 */
export function createAttackFxParticles({
  THREE: T,
  scene,
  quality = 'balanced',
  reducedMotion = false,
  brightnessCap = 1.08,
  bloomLayer = null
}) {
  const MAX_SPARKS = 192;
  const MAX_IMPACTS = 24;

  let _quality = quality;
  let _reduced = !!reducedMotion;
  let _floorY = 0;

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
  const _initCol = new T.Color(0xffffff);
  sparkMesh.setColorAt(0, _initCol);
  if (bloomLayer !== null) sparkMesh.layers.enable(bloomLayer);
  scene.add(sparkMesh);

  const sparks = Array.from({ length: MAX_SPARKS }, () => ({
    alive: false,
    px: 0, py: 0, pz: 0,
    vx: 0, vy: 0, vz: 0,
    age: 0, life: 0.35,
    kind: 0, // 0=spark, 1=chip, 2=water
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
    return 0.78; // balanced default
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

  /**
   * Emits a directional fan of velocity-stretched metallic sparks along `dir` (blade tangent + surface normal).
   * Never uniform sphere unless `spread >= 1.8`.
   */
  function spawnDirectionalSparks({
    x, y, z,
    dx = 0, dy = 0.25, dz = 1,
    tx = 1, ty = 0.1, tz = 0, // blade travel tangent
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
    // Normalize primary spray direction
    const dLen = Math.hypot(dx, dy, dz) || 1;
    const nx = dx / dLen, ny = dy / dLen, nz = dz / dLen;
    // Build orthonormal basis around spray direction for crisp fan cone
    _t1.set(tx, ty, tz);
    if (_t1.lengthSq() < 1e-4) _t1.set(-nz, 0, nx);
    _t1.normalize();
    _t2.set(nx, ny, nz).cross(_t1);
    if (_t2.lengthSq() < 1e-4) _t2.set(0, 1, 0);
    _t2.normalize();

    for (let i = 0; i < n; i++) {
      const s = _takeSpark();
      const u = (i / Math.max(1, n - 1)) * 2 - 1; // deterministic fan spread + jitter
      const fanAngle = (u * 0.85 + (Math.random() - 0.5) * 0.35) * spread * Math.PI;
      const lift = (Math.random() - 0.35) * spread * 1.1;
      const spd = speed * (0.42 + Math.random() * 0.88);
      const cf = Math.cos(fanAngle), sf = Math.sin(fanAngle);

      s.px = x + (Math.random() - 0.5) * 0.14;
      s.py = y + (Math.random() - 0.5) * 0.14;
      s.pz = z + (Math.random() - 0.5) * 0.14;
      s.vx = (nx * cf + _t1.x * sf + _t2.x * lift) * spd;
      s.vy = (ny * cf + _t1.y * sf + _t2.y * lift) * spd + 1.0 + Math.random() * 2.2;
      s.vz = (nz * cf + _t1.z * sf + _t2.z * lift) * spd;

      s.kind = 0;
      s.life = lifeMin + Math.random() * (lifeMax - lifeMin);
      s.width = width * (0.65 + Math.random() * 0.85);
      s.lenMul = lenMul * (0.7 + Math.random() * 0.75);
      s.gravity = 15.5;
      s.drag = 2.6 + Math.random() * 1.2;
      s.bounce = 0.32;
      s.bright = 0.82 + Math.random() * 0.42;
      s.seed = Math.random();
      s.color.setHex(colorHex);
    }
  }

  /** Emits opaque tumbling salt-crust shards, stone chips, or wood splinters (kind = 1). */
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

  /** Emits arcing sea-spray water droplets (kind = 2). */
  function spawnWaterDroplets({
    x, y, z,
    colorHex = 0xbfe6f2,
    count = 20,
    speed = 6.8,
    radius = 0.4
  }) {
    const n = Math.max(2, Math.round(count * _qualityScale()));
    for (let i = 0; i < n; i++) {
      const s = _takeSpark();
      const ang = Math.random() * Math.PI * 2;
      const r = Math.random() * radius;
      const spd = speed * (0.4 + Math.random() * 0.85);
      s.px = x + Math.cos(ang) * r;
      s.py = y + 0.08 + Math.random() * 0.12;
      s.pz = z + Math.sin(ang) * r;
      s.vx = Math.cos(ang) * spd;
      s.vy = 2.6 + Math.random() * 4.8;
      s.vz = Math.sin(ang) * spd;
      s.kind = 2;
      s.life = 0.34 + Math.random() * 0.32;
      s.width = 0.045 + Math.random() * 0.035;
      s.lenMul = 0.042;
      s.gravity = 16.0;
      s.drag = 1.6;
      s.bounce = 0.1;
      s.bright = 1.0;
      s.seed = Math.random();
      s.color.setHex(colorHex);
    }
  }

  /** Drop-in compatible radial/upward spark burst for legacy `_spawnSparks(x,y,z,color,count,speed)` callers. */
  function spawnLegacySparks(x, y, z, colorHex = 0xffd57a, count = 24, speed = 7.5) {
    // Detect cream/salt or pale water hues and spawn realistic chips/droplets instead of glowing cubes!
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
      width: 0.032,
      lenMul: 0.044
    });
  }

  /** Spawns an impact scar (0), break scar+ring (1), perfect parry clash (2), or charge glint (3). */
  function spawnImpact({ x, y, z, kind = 0, colorHex = 0x58d4ff, scale = 1.5, angle = 0, life = 0.22, intensity = 1.0 }) {
    if (_reduced && (kind === 2 || kind === 3)) return; // F6: no flash under prefers-reduced-motion
    const m = _takeImpact();
    m.px = x; m.py = y; m.pz = z;
    m.kind = kind;
    m.scale = scale;
    m.angle = angle;
    m.life = life;
    m.intensity = intensity;
    m.color.setHex(colorHex);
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
        // Matte tumbling chip
        s.rx += s.vrx * dt; s.ry += s.vry * dt; s.rz += s.vrz * dt;
        _obj.rotation.set(s.rx, s.ry, s.rz);
        const shrink = 1 - Math.max(0, (t - 0.65) / 0.35);
        _obj.scale.set(s.width * shrink, s.width * 0.65 * shrink, s.lenMul * shrink);
      } else {
        // Velocity-aligned elongated spark / water streak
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

    // 2. Step camera-facing impact scars, break rings & parry clashes
    let mCount = 0;
    if (camera) _camQuat.setFromRotationMatrix(camera.matrixWorld);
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
  }

  function clear() {
    for (let i = 0; i < MAX_SPARKS; i++) sparks[i].alive = false;
    for (let i = 0; i < MAX_IMPACTS; i++) impacts[i].alive = false;
    sparkMesh.count = 0; sparkMesh.visible = false;
    impactMesh.count = 0; impactMesh.visible = false;
  }

  function dispose() {
    clear();
    scene.remove(sparkMesh);
    sparkGeo.dispose(); sparkMat.dispose(); sparkMesh.dispose?.();
    scene.remove(impactMesh);
    impactGeo.dispose(); impactMat.dispose(); impactMesh.dispose?.();
  }

  return {
    spawnDirectionalSparks,
    spawnChips,
    spawnWaterDroplets,
    spawnLegacySparks,
    spawnImpact,
    setQuality(mode) { _quality = mode || 'balanced'; },
    setReducedMotion(flag) { _reduced = !!flag; },
    get activeSparkCount() { return sparkMesh.count; },
    get activeImpactCount() { return impactMesh.count; },
    get maxSparks() { return MAX_SPARKS; },
    get meshes() { return [sparkMesh, impactMesh]; },
    update,
    clear,
    dispose
  };
}
