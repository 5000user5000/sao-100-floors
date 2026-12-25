/**
 * SAO 100 Floors — Floor 015 Sword Skill Blade VFX, Impact Glyphs & Training Dummies
 * Pure ES module (three via importmap), zero per-frame allocations, <= 6 draw calls total:
 * - Dynamic Catmull-Rom 6-substep glowing Blade Trail Ribbon (1 Draw Call, BLOOM_LAYER)
 * - Instanced SDF SAO Impact Glyphs: Thrust Beam, Shockwave, 4-Edge Square Rune,
 *   5-Point Star Burst, Guard/Parry Hex Ripple (1 Draw Call, BLOOM_LAYER)
 * - 3 Golden Armored Training Dummies on Brinehold Training Grounds terrace with damped spring recoil
 */

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOOM_LAYER } from './world-assets.js';
export { SWORD_SKILLS, SWORD_SKILL_MAP, DEFAULT_EQUIPPED_SKILLS } from './world-data.js';

const GLYPH_KIND = Object.freeze({
  beam: 1,
  wave: 2,
  square: 3,
  star: 4,
  hex: 5
});

export function createSwordSkillFx(scene) {
  const capacity = 320;
  const strips = capacity + 24; // room for the invisible joints between separate cuts
  const maxVerts = strips * 2;
  const maxTris = (strips - 1) * 2;
  const trailPos = new Float32Array(maxVerts * 3);
  const trailCol = new Float32Array(maxVerts * 3);
  const trailUv = new Float32Array(maxVerts * 3); // x: age/life (0..1), y: across (0 hilt..1 tip), z: alpha
  const trailIdx = new Uint16Array(maxTris * 3);
  for (let i = 0; i < strips - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    const o = i * 6;
    trailIdx[o] = a; trailIdx[o + 1] = c; trailIdx[o + 2] = b;
    trailIdx[o + 3] = b; trailIdx[o + 4] = c; trailIdx[o + 5] = d;
  }

  const trailGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(trailPos, 3);
  const colAttr = new THREE.BufferAttribute(trailCol, 3);
  const uvAttr = new THREE.BufferAttribute(trailUv, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  uvAttr.setUsage(THREE.DynamicDrawUsage);
  trailGeo.setAttribute('position', posAttr);
  trailGeo.setAttribute('aColor', colAttr);
  trailGeo.setAttribute('aParam', uvAttr);
  trailGeo.setIndex(new THREE.BufferAttribute(trailIdx, 1));
  trailGeo.setDrawRange(0, 0);

  const trailMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    premultipliedAlpha: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute vec3 aParam;
      varying vec3 vColor;
      varying vec3 vParam;
      void main() {
        vColor = aColor;
        vParam = aParam;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying vec3 vParam;
      void main() {
        float life = clamp(vParam.x, 0.0, 1.0);   // 1 = fresh leading edge, 0 = expired tail
        float across = clamp(vParam.y, 0.0, 1.0); // 0 = inner/hilt edge, 1 = outer cutting edge
        float mask = vParam.z;

        // Hair-thin bright cutting edge that melts inward into the weapon hue (same look as the Boss hall)
        float outerEdge = smoothstep(0.90, 0.972, across) * (1.0 - smoothstep(0.985, 1.0, across));
        float bodyBand = pow(smoothstep(0.0, 0.96, across), 2.6) * (1.0 - smoothstep(0.985, 1.0, across));

        // Procedural wispy streak erosion along the fading tail so arcs dissipate cleanly, never as a hard sheet
        float s1 = fract(sin(floor(across * 34.0) * 91.7 + 13.1) * 43758.5);
        float s2 = sin(across * 46.0 - life * 11.0) * 0.5 + 0.5;
        float streak = mix(0.62, 1.0, s1 * 0.6 + s2 * 0.4);
        float tailErode = smoothstep(0.0, 0.44, life + (streak - 0.55) * 0.24);
        float headTaper = smoothstep(1.0, 0.94, life) * 0.15 + 0.85;

        // Restrained luminance for Open World golden-angle bloom: never washes into solid white
        float a = clamp((bodyBand * 0.50 * streak + outerEdge * 0.82) * tailErode * headTaper * mask, 0.0, 0.94);
        if (a < 0.012) discard;
        vec3 tinted = vColor * (0.78 + 0.26 * streak);
        vec3 hotEdge = mix(vColor, vec3(1.0, 0.98, 0.94), 0.78);
        vec3 col = mix(tinted, hotEdge, outerEdge) * (0.86 + outerEdge * 0.28);
        gl_FragColor = vec4(col * a, a);
      }
    `
  });

  const trailMesh = new THREE.Mesh(trailGeo, trailMat);
  trailMesh.frustumCulled = false;
  trailMesh.renderOrder = 14;
  trailMesh.layers.enable(BLOOM_LAYER);
  scene.add(trailMesh);

  // Pre-allocated ring buffer of blade samples (zero GC!)
  const samples = Array.from({ length: capacity }, () => ({
    hilt: new THREE.Vector3(),
    tip: new THREE.Vector3(),
    color: new THREE.Color(0x5ab8ff),
    time: -10,
    breakFlag: 1
  }));
  let head = 0;
  let count = 0;
  let trailActive = false;
  let time = 0;
  const LIFE = 0.2;

  const _prevHilt = new THREE.Vector3();
  const _olderHilt = new THREE.Vector3();
  const _prevDir = new THREE.Vector3();
  const _curDir = new THREE.Vector3();
  const _tan = new THREE.Vector3();
  const _axis = new THREE.Vector3();
  const _tmpP = new THREE.Vector3();
  const _tmpTip = new THREE.Vector3();
  const _tmpD = new THREE.Vector3();
  const _qRot = new THREE.Quaternion();
  const _qPart = new THREE.Quaternion();
  const _colTmp = new THREE.Color();
  let _prevLen = 1.1;

  function _pushSample(hilt, tip, color, breakFlag) {
    const s = samples[head];
    s.hilt.copy(hilt);
    s.tip.copy(tip);
    s.color.copy(color);
    s.time = time;
    s.breakFlag = breakFlag;
    head = (head + 1) % capacity;
    if (count < capacity) count++;
  }

  function sampleBlade(hiltVec, tipVec, colorHex = 0x5ab8ff, innerStart = 0.28) {
    _colTmp.setHex(colorHex);
    _curDir.subVectors(tipVec, hiltVec);
    const len = _curDir.length();
    if (len < 0.05) return;
    _curDir.multiplyScalar(1 / len);
    const inner = Math.max(0.10, Math.min(0.84, innerStart));
    const span = Math.max(0.16, 1.02 - inner);

    if (!trailActive || hiltVec.distanceToSquared(_prevHilt) > 25.0) {
      _prevHilt.copy(hiltVec);
      _olderHilt.copy(hiltVec);
      _prevDir.copy(_curDir);
      _prevLen = len;
      _tmpP.copy(hiltVec).addScaledVector(_curDir, len * inner);
      _tmpTip.copy(_tmpP).addScaledVector(_curDir, len * span);
      _pushSample(_tmpP, _tmpTip, _colTmp, 0);
      trailActive = true;
      return;
    }

    // Adaptive angular subdivision so fast swings & burst combos stay silky smooth with zero polygonal kinks
    const dotDir = Math.max(-1, Math.min(1, _prevDir.dot(_curDir)));
    const angDelta = Math.acos(dotDir);
    const steps = Math.max(6, Math.min(18, Math.ceil(angDelta / 0.065)));
    _qRot.setFromUnitVectors(_prevDir, _curDir);
    _tan.subVectors(hiltVec, _olderHilt).multiplyScalar(0.5);
    _axis.subVectors(hiltVec, _prevHilt);
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const bend = u * (1 - u) * (1 - u);
      _tmpP.copy(_prevHilt).addScaledVector(_axis, u - bend).addScaledVector(_tan, bend);
      _qPart.identity().slerp(_qRot, u);
      _tmpD.copy(_prevDir).applyQuaternion(_qPart).multiplyScalar(_prevLen + (len - _prevLen) * u);
      _tmpP.addScaledVector(_tmpD, inner);
      _tmpTip.copy(_tmpP).addScaledVector(_tmpD, span);
      _pushSample(_tmpP, _tmpTip, _colTmp, 1);
    }
    _olderHilt.copy(_prevHilt);
    _prevHilt.copy(hiltVec);
    _prevDir.copy(_curDir);
    _prevLen = len;
  }

  function endTrail() {
    trailActive = false;
  }

  // --- Instanced SDF SAO Impact Glyphs (1 Draw Call, 28 slots, BLOOM_LAYER) ---
  const glyphMax = 28;
  const glyphGeo = new THREE.PlaneGeometry(1, 1);
  const glyphInfo = new Float32Array(glyphMax * 3); // x: progress (0..1), y: param (sides/rot), z: kind
  const glyphInfoAttr = new THREE.InstancedBufferAttribute(glyphInfo, 3);
  glyphInfoAttr.setUsage(THREE.DynamicDrawUsage);
  glyphGeo.setAttribute('aInfo', glyphInfoAttr);

  const glyphMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    toneMapped: false,
    premultipliedAlpha: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      attribute vec3 aInfo;
      varying vec2 vQ;
      varying vec3 vState;
      varying vec3 vTint;
      void main() {
        vQ = uv * 2.0 - 1.0;
        vState = aInfo;
        vTint = instanceColor;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        // Slightly bias thrust/rune glyphs forward so they read crisply over armor
        if (vState.z > 0.5 && vState.z < 4.5) gl_Position.z -= 0.025 * gl_Position.w;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vQ;
      varying vec3 vState;
      varying vec3 vTint;

      void main() {
        float t = vState.x;
        float param = vState.y;
        float kind = vState.z;
        float r = length(vQ);
        float light = 0.0;

        if (kind < 1.5) {
          // 1: Sleek Piercing Thrust Needle (Rage Spike / Vorpal Strike / Rapier)
          float headX = mix(-0.92, 1.0, smoothstep(0.0, 0.24, t));
          float tailX = mix(-1.0, 0.85, smoothstep(0.38, 1.0, t));
          float u = (vQ.x - tailX) / max(0.02, headX - tailX);
          float taper = smoothstep(0.0, 0.22, u) * smoothstep(1.02, 0.72, u);
          float width = (0.06 + 0.62 * taper) * (1.0 - smoothstep(0.32, 1.0, t));
          float body = (1.0 - smoothstep(width * 0.25, max(0.008, width), abs(vQ.y))) * step(0.0, u) * step(u, 1.0);
          float spine = (1.0 - smoothstep(0.0, max(0.005, width * 0.35), abs(vQ.y))) * step(0.0, u) * step(u, 1.0);
          light = body * (0.42 + 0.95 * spine);
        } else if (kind < 2.5) {
          // 2: Fine Expanding Shock Rim (NO filled white inner disc!)
          float front = 0.16 + 0.78 * (1.0 - (1.0 - t) * (1.0 - t));
          float ring = (1.0 - smoothstep(0.007, 0.032, abs(r - front))) * 0.95;
          light = ring * (1.0 - smoothstep(0.35, 1.0, t));
        } else if (kind < 3.5) {
          // 3: SAO Horizontal Square 4-Edge Frame — razor-thin crisp architectural lines (param = 1..4)
          float sides = max(1.0, floor(param + 0.5));
          float wide = 0.64 + 0.20 * step(3.5, sides) * smoothstep(0.12, 1.0, t);
          float far = max(abs(vQ.x), abs(vQ.y));
          float sideId = abs(vQ.y) > abs(vQ.x) ? (vQ.y < 0.0 ? 0.0 : 2.0) : (vQ.x > 0.0 ? 1.0 : 3.0);
          float along = (sideId < 0.5 ? vQ.x : sideId < 1.5 ? vQ.y : sideId < 2.5 ? -vQ.x : -vQ.y) / wide * 0.5 + 0.5;
          float drawn = step(sideId + 0.5, sides) * (sideId + 1.5 > sides ? step(along, smoothstep(0.0, 0.24, t) * 1.04) : 1.0);
          float off = abs(far - wide);
          float coreLine = 1.25 * (1.0 - smoothstep(0.0, 0.017, off));
          float softAura = 0.34 * (1.0 - smoothstep(0.0, 0.062, off));
          // Delicate corner diamond sparks only on 4th-edge completion (NO washed-out white fill!)
          float cornerD = length(abs(vQ) - vec2(wide));
          float cornerPin = step(3.5, sides) * (1.0 - smoothstep(0.0, 0.085, cornerD)) * (1.0 - smoothstep(0.0, 0.55, t)) * 0.75;
          light = (drawn * (coreLine + softAura) + cornerPin) * (1.0 - smoothstep(0.55, 1.0, t));
        } else if (kind < 4.5) {
          // 4: SAO 5-Point Star Burst — crisp hollow fine-line pentagram outline (NO solid white center blob!)
          float a = (0.5 - abs(fract(atan(vQ.x, vQ.y) * 5.0 / 6.2832) - 0.5)) * 1.2566;
          float edge = 0.26 / (0.2234 * cos(a) + 0.6426 * sin(a)) * smoothstep(-0.08, 0.24, t);
          float thinLine = (1.0 - smoothstep(0.0, 0.026, abs(r - edge))) * 1.32;
          float auraLine = (1.0 - smoothstep(0.0, 0.072, abs(r - edge))) * 0.32;
          float subtleTint = (1.0 - smoothstep(0.0, edge, r)) * 0.09 * (1.0 - smoothstep(0.0, 0.42, t));
          light = (max(thinLine, auraLine) + subtleTint) * (1.0 - smoothstep(0.38, 1.0, t));
        } else {
          // 5: Golden Guard / Just Parry Crisp Hex Rim
          vec2 hp = vQ * 3.8;
          vec2 s = vec2(1.0, 1.73205);
          vec2 h = s * 0.5;
          vec2 ga = mod(hp, s) - h;
          vec2 gb = mod(hp - h, s) - h;
          vec2 gv = dot(ga, ga) < dot(gb, gb) ? ga : gb;
          float hexLine = smoothstep(0.41, 0.47, max(abs(gv.x), dot(abs(gv), vec2(0.5, 0.866))));
          float mask = (1.0 - smoothstep(0.48, 0.88, r)) * (1.0 - smoothstep(0.2, 1.0, t));
          float rim = (1.0 - smoothstep(0.0, 0.036, abs(r - (0.32 + 0.52 * t)))) * (1.0 - t) * 1.15;
          light = max(hexLine * mask * 0.65, rim);
        }

        float a = clamp(light, 0.0, 0.95);
        if (a < 0.012) discard;
        vec3 col = mix(vTint, vec3(1.0, 0.98, 0.94), smoothstep(0.92, 1.45, light) * 0.72);
        gl_FragColor = vec4(col * a * 0.92, a);
      }
    `
  });

  const glyphMesh = new THREE.InstancedMesh(glyphGeo, glyphMat, glyphMax);
  glyphMesh.frustumCulled = false;
  glyphMesh.count = 0;
  glyphMesh.renderOrder = 15;
  glyphMesh.layers.enable(BLOOM_LAYER);
  const glyphs = Array.from({ length: glyphMax }, () => ({
    active: false,
    pos: new THREE.Vector3(),
    dir: new THREE.Vector3(0, 0, 1),
    color: new THREE.Color(0xffffff),
    age: 0,
    life: 0.36,
    scale: 2.5,
    kind: 0,
    param: 0
  }));
  // Initialize instanceColor buffer
  glyphMesh.setColorAt(0, glyphs[0].color);
  scene.add(glyphMesh);
  let glyphCursor = 0;

  function spawnGlyph(kindName, posVec, dirVec, colorHex = 0x5ab8ff, scale = 2.6, param = 0, life = null) {
    const kind = typeof kindName === 'number' ? kindName : (GLYPH_KIND[kindName] ?? 1);
    const g = glyphs[glyphCursor];
    glyphCursor = (glyphCursor + 1) % glyphMax;
    g.active = true;
    g.pos.copy(posVec);
    if (dirVec) g.dir.copy(dirVec).normalize();
    else g.dir.set(0, 0, 1);
    g.color.setHex(colorHex);
    g.age = 0;
    g.life = life ?? (kind === 3 ? 0.62 : (kind === 4 ? 0.56 : (kind === 2 ? 0.42 : (kind === 5 ? 0.44 : 0.32))));
    g.scale = scale;
    g.kind = kind;
    g.param = param;
  }

  const _dummyObj = new THREE.Object3D();
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _fwd = new THREE.Vector3(0, 0, 1);
  const _nrm = new THREE.Vector3();
  const _basis = new THREE.Matrix4();
  const _mid = new THREE.Vector3();
  const _line = new THREE.Vector3();

  /** A thrust from the sword hand to where it lands. */
  function spawnThrust(from, to, colorHex, life = 0.24) {
    _line.subVectors(to, from);
    const len = _line.length();
    if (len < 0.2) return;
    spawnGlyph('beam', _mid.copy(from).addScaledVector(_line, 0.56), _line, colorHex, len * 1.12, 0, life);
  }

  function update(dt, camera) {
    time += dt;

    // 1. Rebuild visible blade ribbon geometry from ring buffer (zero allocations!)
    let vCount = 0;
    let prevAlive = false;
    const startIdx = (head - count + capacity) % capacity;
    for (let i = 0; i < count; i++) {
      const s = samples[(startIdx + i) % capacity];
      const age = time - s.time;
      if (age > LIFE || age < 0) {
        prevAlive = false;
        continue;
      }
      const lifeRatio = 1.0 - age / LIFE;
      const mask = (prevAlive && s.breakFlag > 0) ? 1.0 : 0.0;
      prevAlive = true;
      if (vCount >= strips - 1) break;
      if (s.breakFlag === 0 && vCount > 0) {
        // A new cut: repeat the last pair unseen, or a thin strip would join the two arcs
        const q = vCount * 6, from = q - 6;
        for (let k = 0; k < 6; k++) { trailPos[q + k] = trailPos[from + k]; trailCol[q + k] = trailCol[from + k]; trailUv[q + k] = trailUv[from + k]; }
        trailUv[q + 2] = trailUv[q + 5] = 0;
        vCount++;
      }

      const vi = vCount * 2;
      const p0 = vi * 3;
      // The ribbon narrows towards its edge as it fades
      const keep = Math.min(1, 0.12 + lifeRatio);
      trailPos[p0] = s.tip.x + (s.hilt.x - s.tip.x) * keep; trailPos[p0 + 1] = s.tip.y + (s.hilt.y - s.tip.y) * keep; trailPos[p0 + 2] = s.tip.z + (s.hilt.z - s.tip.z) * keep;
      trailPos[p0 + 3] = s.tip.x; trailPos[p0 + 4] = s.tip.y; trailPos[p0 + 5] = s.tip.z;

      trailCol[p0] = s.color.r; trailCol[p0 + 1] = s.color.g; trailCol[p0 + 2] = s.color.b;
      trailCol[p0 + 3] = s.color.r; trailCol[p0 + 4] = s.color.g; trailCol[p0 + 5] = s.color.b;

      trailUv[p0] = lifeRatio; trailUv[p0 + 1] = 0.0; trailUv[p0 + 2] = mask;
      trailUv[p0 + 3] = lifeRatio; trailUv[p0 + 4] = 1.0; trailUv[p0 + 5] = mask;
      vCount++;
    }
    if (vCount >= 2) {
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      uvAttr.needsUpdate = true;
      trailGeo.setDrawRange(0, (vCount - 1) * 6);
      trailMesh.visible = true;
    } else {
      trailGeo.setDrawRange(0, 0);
      trailMesh.visible = false;
    }

    // 2. Update instanced SDF SAO glyphs
    let gCount = 0;
    for (let i = 0; i < glyphMax; i++) {
      const g = glyphs[i];
      if (!g.active) continue;
      g.age += dt;
      if (g.age >= g.life) {
        g.active = false;
        continue;
      }
      const t = g.age / g.life;
      _dummyObj.position.copy(g.pos);
      if (g.kind === 2) {
        // Horizontal ground shockwave / dash wake ring
        _dummyObj.rotation.set(-Math.PI / 2, 0, 0);
      } else if (g.kind === 1) {
        // Along the thrust, turned about that line to face the camera, so it reads from behind the hero too
        _right.copy(g.dir);
        if (camera) _up.setFromMatrixPosition(camera.matrixWorld).sub(g.pos).cross(_right); else _up.set(0, 1, 0);
        if (_up.lengthSq() < 1e-6) _up.set(0, 1, 0);
        _up.normalize();
        _dummyObj.quaternion.setFromRotationMatrix(_basis.makeBasis(_right, _up, _nrm.crossVectors(_right, _up)));
      } else if (g.kind === 3) {
        // Square Rune facing camera or player attack plane
        if (camera) _dummyObj.quaternion.copy(camera.quaternion);
        else _dummyObj.rotation.set(0, 0, 0);
      } else {
        if (camera) _dummyObj.quaternion.copy(camera.quaternion);
        else _dummyObj.quaternion.setFromUnitVectors(_fwd, _up.set(0, 0, 1));
      }
      const sc = g.scale * (g.kind === 2 ? (0.85 + t * 0.65) : 1.0);
      _dummyObj.scale.set(sc, g.kind === 1 ? Math.min(0.8, sc * 0.2) : sc, 1);
      _dummyObj.updateMatrix();
      glyphMesh.setMatrixAt(gCount, _dummyObj.matrix);
      glyphMesh.setColorAt(gCount, g.color);
      const gi = gCount * 3;
      glyphInfo[gi] = t;
      glyphInfo[gi + 1] = g.param;
      glyphInfo[gi + 2] = g.kind;
      gCount++;
    }
    glyphMesh.count = gCount;
    glyphMesh.visible = gCount > 0;
    if (gCount > 0) {
      glyphMesh.instanceMatrix.needsUpdate = true;
      if (glyphMesh.instanceColor) glyphMesh.instanceColor.needsUpdate = true;
      glyphInfoAttr.needsUpdate = true;
    }
  }

  function clear() {
    count = 0;
    head = 0;
    trailActive = false;
    trailGeo.setDrawRange(0, 0);
    trailMesh.visible = false;
    for (let i = 0; i < glyphMax; i++) glyphs[i].active = false;
    glyphMesh.count = 0;
    glyphMesh.visible = false;
  }

  function dispose() {
    clear();
    scene.remove(trailMesh);
    trailGeo.dispose();
    trailMat.dispose();
    scene.remove(glyphMesh);
    glyphGeo.dispose();
    glyphMat.dispose();
    glyphMesh.dispose?.();
  }

  return {
    trailMesh,
    glyphMesh,
    sampleBlade,
    endTrail,
    spawnGlyph,
    spawnThrust,
    update,
    clear,
    dispose
  };
}

/* ============================================================================
 * 3 STRAW TRAINING DUMMIES (Brinehold Training Grounds Terrace)
 * ============================================================================ */
export function createTrainingDummies(scene, mats, getWalkableHeight) {
  const root = new THREE.Group();
  root.name = 'floor015_training_grounds';
  scene.add(root);

  const goldArmorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.08,
    side: THREE.DoubleSide,
    emissive: 0x000000,
    emissiveIntensity: 0
  });
  const ironStandMat = new THREE.MeshStandardMaterial({
    color: 0x55524c,
    roughness: 0.86,
    metalness: 0.12
  });

  const _dm = new THREE.Matrix4(); // 場邊的石座、武器架與旗幟由 disc 的 s_training 提供
  const dummySpecs = [
    { id: 'dummy_0', name: '訓練木人・甲', x: -128.5, z: -4.2, armored: false, rotY: Math.PI * 0.42 },
    { id: 'dummy_1', name: '訓練木人・乙（重裝）', x: -131.0, z: 0.0, armored: true, rotY: Math.PI * 0.5 },
    { id: 'dummy_2', name: '訓練木人・丙', x: -128.5, z: 4.2, armored: false, rotY: Math.PI * 0.58 }
  ];

  const baseGeo = new THREE.CylinderGeometry(0.42, 0.52, 0.24, 10);
  const baseIm = new THREE.InstancedMesh(baseGeo, ironStandMat, dummySpecs.length);
  dummySpecs.forEach((sp, idx) => {
    _dm.makeTranslation(sp.x, getWalkableHeight(sp.x, sp.z) + 0.12, sp.z);
    baseIm.setMatrixAt(idx, _dm);
  });
  baseIm.instanceMatrix.needsUpdate = true;
  baseIm.castShadow = true;
  baseIm.receiveShadow = true;
  root.add(baseIm);

  // Merge each dummy's 6 pivot parts into 1 vertex-colored mesh (18 DC -> 3 DC, preserves emissive hit flash!)
  const bakePart = (geo, mat4, hex) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (mat4) g.applyMatrix4(mat4);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const c = new THREE.Color(hex);
    const arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < g.attributes.position.count; i++) {
      arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    for (const a of Object.keys(g.attributes)) {
      if (a !== 'position' && a !== 'normal' && a !== 'uv' && a !== 'color') g.deleteAttribute(a);
    }
    geo.dispose();
    return g;
  };
  // Straw-stuffed sacking lashed to a timber cross, with a battered breastplate
  const at = (x, y, z, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(sx, sy, sz));
  const SACK = 0x7d6b4d, TIMBER = 0x4a3a2b, IRON = 0x4d4a45, ROPE = 0x5d4e38;
  const sack = new THREE.LatheGeometry([[0.10, 0], [0.21, 0.05], [0.265, 0.20], [0.25, 0.36], [0.285, 0.55], [0.27, 0.70], [0.16, 0.80], [0.07, 0.84]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
  const plate = new THREE.CylinderGeometry(0.315, 0.285, 0.46, 12, 3, true, -Math.PI * 0.36, Math.PI * 0.72);
  const sharedDummyGeo = BufferGeometryUtils.mergeGeometries([
    bakePart(new THREE.CylinderGeometry(0.07, 0.095, 1.74, 9), at(0, 0.87, 0), TIMBER),
    bakePart(new THREE.CylinderGeometry(0.055, 0.065, 1.16, 8), at(0, 1.34, 0, 0, Math.PI / 2 + 0.03), TIMBER),
    bakePart(sack, at(0, 0.62, 0), SACK),
    bakePart(new THREE.CylinderGeometry(0.105, 0.085, 0.30, 9), at(-0.36, 1.35, 0, 0, Math.PI / 2 + 0.03), SACK),
    bakePart(new THREE.CylinderGeometry(0.085, 0.105, 0.30, 9), at(0.36, 1.33, 0, 0, Math.PI / 2 + 0.03), SACK),
    bakePart(new THREE.SphereGeometry(0.165, 12, 9), at(0, 1.66, 0, 0, 0.08, 1, 1.18, 1), SACK),
    bakePart(new THREE.TorusGeometry(0.105, 0.022, 5, 12), at(0, 1.49, 0, Math.PI / 2), ROPE),
    bakePart(new THREE.TorusGeometry(0.262, 0.022, 5, 16), at(0, 0.84, 0, Math.PI / 2), ROPE),
    bakePart(new THREE.TorusGeometry(0.262, 0.022, 5, 16), at(0, 0.89, 0, Math.PI / 2 + 0.05), ROPE),
    bakePart(plate, at(0, 1.16, 0.005), IRON)
  ], false);

  const dummies = dummySpecs.map((sp) => {
    const y = getWalkableHeight(sp.x, sp.z);
    const holder = new THREE.Group();
    holder.position.set(sp.x, y, sp.z);
    holder.rotation.y = sp.rotY;

    const pivot = new THREE.Group();
    pivot.position.y = 0.22;
    const matCopy = goldArmorMat.clone();
    matCopy.color.setHex(0xffffff);
    matCopy.vertexColors = true;

    const bodyMesh = new THREE.Mesh(sharedDummyGeo, matCopy);
    bodyMesh.castShadow = true;
    pivot.add(bodyMesh);
    holder.add(pivot);
    root.add(holder);

    return {
      ...sp,
      y,
      holder,
      pivot,
      mat: matCopy,
      tiltX: 0,
      tiltZ: 0,
      velX: 0,
      velZ: 0,
      flash: 0
    };
  });

  function hitDummy(dummy, dirX, dirZ, heavy = false) {
    if (!dummy) return;
    // Transform world hit direction into dummy local frame so it tilts accurately away from blade
    const ca = Math.cos(-dummy.holder.rotation.y);
    const sa = Math.sin(-dummy.holder.rotation.y);
    const lx = dirX * ca - dirZ * sa;
    const lz = dirX * sa + dirZ * ca;
    const impulse = heavy ? 6.2 : 3.6;
    dummy.velX += lz * impulse;
    dummy.velZ -= lx * impulse;
    dummy.flash = 0.24;
  }

  function update(dt) {
    const k = 95.0;
    const damp = 8.5;
    for (let i = 0; i < dummies.length; i++) {
      const d = dummies[i];
      if (Math.abs(d.tiltX) > 0.0005 || Math.abs(d.tiltZ) > 0.0005 || Math.abs(d.velX) > 0.0005 || Math.abs(d.velZ) > 0.0005) {
        d.velX += (-k * d.tiltX - damp * d.velX) * dt;
        d.velZ += (-k * d.tiltZ - damp * d.velZ) * dt;
        d.tiltX = THREE.MathUtils.clamp(d.tiltX + d.velX * dt, -0.52, 0.52);
        d.tiltZ = THREE.MathUtils.clamp(d.tiltZ + d.velZ * dt, -0.52, 0.52);
        d.pivot.rotation.set(d.tiltX, 0, d.tiltZ);
      }
      if (d.flash > 0) {
        d.flash = Math.max(0, d.flash - dt);
        const f = d.flash / 0.24;
        d.mat.emissive.setRGB(1.0 * f, 0.72 * f, 0.20 * f);
        d.mat.emissiveIntensity = 1.45 * f;
      } else if (d.mat.emissiveIntensity > 0) {
        d.mat.emissiveIntensity = 0;
      }
    }
  }

  return { root, dummies, hitDummy, update };
}
