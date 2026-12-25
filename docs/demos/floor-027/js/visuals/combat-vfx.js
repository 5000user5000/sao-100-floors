/**
 * Floor 27 combat VFX — aligned with Floor 74 world/ combat presentation
 * (VISUAL_BENCHMARK_SPEC.md §6.3) plus the Floor 27 task extras.
 *
 * - Bright blue sword-skill slash trails: colour #5ab8ff (kirito look), ribbon
 *   life 0.16 s, additive, toneMapped false; hit sparks 0xffdf9e.
 * - 3D floating skill-name callouts, bilingual zh/en, 1.3 s lifetime, serif,
 *   letter-spacing, 3 px gold left edge, left-to-right gradient plate.
 * - Bouncing damage numbers: max 14, 0.9 s life, random offset (±0.25, 0.3–0.6),
 *   24 px normal / 36 px gold heavy, alpha min(1, 3*(1-age)); plus a bounce arc
 *   and crit / heal / block / player-hurt styles.
 * - SAO polygon shard shatter (floor-027 boss shatter style) combined with the
 *   Floor 74 noise dissolve, and floating EXP / Col gain text.
 * - S43 ground attack telegraphs: circle / sector / line, same area convention as
 *   js/content/combat.js coversArea (facing 0 -> +z, π/2 -> +x), fill grows with
 *   wind-up progress, flash on land.
 * - 磐瞳 (Pan-Tong) boss settlement: slow-mo pulse, flash, shard burst, light
 *   pillars, CONGRATULATIONS / clear banner with particles.
 *
 * Three.js is injected; nothing is imported from shared engine code.
 */

export const TRAIL_COLORS = Object.freeze({
  kirito: { color: '#5ab8ff', inner: 0.35 },
  blue: { color: '#5ab8ff', inner: 0.35 },
  pale: { color: '#c4e4ff', inner: 0.35 },
  asuna: { color: '#ffc8da', inner: 0.72 },
  yuuki: { color: '#b48cff', inner: 0.35 },
  red: { color: '#ff5340', inner: 0.35 },
});
export const RIBBON_LIFE = 0.22;
export const SKILL_TITLE_LIFE = 1.3;
export const DAMAGE_LIFE = 0.9;
export const MAX_DAMAGE_NUMBERS = 14;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function toVec3(THREE, q, fallbackY = 0) {
  const v = new THREE.Vector3();
  if (!q) return v;
  if (Array.isArray(q)) { v.set(q[0] || 0, q[1] ?? fallbackY, q[2] || 0); return v; }
  if (q.isVector3) return v.copy(q);
  if (q.isObject3D) { q.getWorldPosition(v); return v; }
  if (typeof q.x === 'number') { v.set(q.x, q.y ?? fallbackY, q.z || 0); return v; }
  if (q.position) return v.copy(q.position);
  if (q.pos) return v.copy(q.pos);
  return v;
}

function makeTextSprite(THREE, draw, { w = 512, h = 128, scale = [4, 1] } = {}) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale[0], scale[1], 1);
  sp.renderOrder = 50;
  sp.userData.canvas = cv;
  return sp;
}

function disposeSprite(sp) {
  if (!sp) return;
  if (sp.parent) sp.parent.remove(sp);
  if (sp.material) { if (sp.material.map) sp.material.map.dispose(); sp.material.dispose(); }
}

function pickName(name, lang) {
  if (name == null) return { main: '', sub: '' };
  if (typeof name === 'string') return { main: name, sub: '' };
  const zh = name.zh ?? name['zh-TW'] ?? name.name ?? '';
  const en = name.en ?? '';
  if (lang === 'en') return { main: en || zh, sub: en && zh && en !== zh ? zh : '' };
  return { main: zh || en, sub: en && zh && en !== zh ? en : '' };
}

/* ------------------------------------------------------------------ */
export function createCombatVfx(THREE, ctx = {}) {
  const scene = ctx.scene || null;
  const camera = ctx.camera || null;
  const opts = ctx.vfx || {};
  const groundY = typeof ctx.getTerrainHeight === 'function' ? ctx.getTerrainHeight : null;
  const root = new THREE.Group();
  root.name = 'f027_combat_vfx';
  if (scene) scene.add(root);
  const hasDom = typeof document !== 'undefined';
  let lang = ctx.lang || 'zh-TW';
  let timeScale = 1;

  /* ---------------- slash trails ---------------- */
  const TRAIL_SEGMENTS = 18;
  const trails = [];
  const trailMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: {},
    vertexShader: [
      'attribute float aAge; attribute float aSide;',
      'varying float vAge; varying float vSide;',
      'void main(){ vAge = aAge; vSide = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uColor; uniform float uLife; uniform float uInner;',
      'varying float vAge; varying float vSide;',
      'void main(){',
      '  float fade = clamp(1.0 - vAge / uLife, 0.0, 1.0);',
      '  float across = clamp((vSide - uInner) / max(1.0 - uInner, 0.01), 0.0, 1.0);',
      '  float core = smoothstep(0.42, 1.0, vSide);',
      '  vec3 col = mix(uColor, vec3(1.0), core * 0.92);',
      '  float a = fade * fade * smoothstep(0.0, 0.28, across + core);',
      '  gl_FragColor = vec4(col * (1.15 + core * 1.05), a);',
      '}',
    ].join('\n'),
  });
  function makeTrail() {
    const geo = new THREE.BufferGeometry();
    const n = TRAIL_SEGMENTS * 2;
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aAge', new THREE.BufferAttribute(new Float32Array(n), 1));
    const side = new Float32Array(n);
    for (let i = 0; i < TRAIL_SEGMENTS; i++) { side[i * 2] = 0; side[i * 2 + 1] = 1; }
    geo.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
    const idx = [];
    for (let i = 0; i < TRAIL_SEGMENTS - 1; i++) {
      const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
      idx.push(a, b, c, b, d, c);
    }
    geo.setIndex(idx);
    const mat = trailMat.clone();
    mat.uniforms = { uColor: { value: new THREE.Color('#5ab8ff') }, uLife: { value: RIBBON_LIFE }, uInner: { value: 0.35 } };
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 20;
    root.add(mesh);
    return { mesh, samples: [], active: false, life: RIBBON_LIFE };
  }
  for (let i = 0; i < 4; i++) trails.push(makeTrail());

  function slashTrail(o = {}) {
    const t = trails.find((x) => !x.active) || trails[0];
    const look = TRAIL_COLORS[o.color] || (typeof o.color === 'string' && o.color[0] === '#' ? { color: o.color, inner: 0.35 } : TRAIL_COLORS.kirito);
    t.mesh.material.uniforms.uColor.value.set(look.color);
    t.mesh.material.uniforms.uInner.value = look.inner;
    t.life = o.life ?? RIBBON_LIFE;
    t.mesh.material.uniforms.uLife.value = t.life;
    t.samples.length = 0;
    t.active = true;
    t.mesh.visible = true;
    if (o.hilt && o.tip) trailSample(t, o.hilt, o.tip);
    else if (o.position) {
      // procedural arc swing when no blade samples are supplied
      const c = toVec3(THREE, o.position);
      const radius = o.radius ?? 1.85;
      const yaw = o.yaw ?? 0;
      const arc = o.arc ?? Math.PI * 1.05;
      const tilt = o.tilt ?? 0.42;
      const steps = o.steps ?? 12;
      for (let i = 0; i <= steps; i++) {
        const a = yaw - arc / 2 + (arc * i) / steps;
        const dir = new THREE.Vector3(Math.sin(a), Math.sin(a - yaw) * tilt, Math.cos(a));
        const hilt = c.clone().addScaledVector(dir, radius * 0.35); hilt.y += 1.1;
        const tip = c.clone().addScaledVector(dir, radius); tip.y += 1.1 + Math.cos(a - yaw) * 0.2;
        trailSample(t, hilt, tip);
      }
      trailEnd(t);
    }
    return t;
  }
  function trailSample(t, hilt, tip) {
    if (!t || !t.active) return;
    t.samples.push({ h: toVec3(THREE, hilt), t: toVec3(THREE, tip), age: 0 });
    if (t.samples.length > TRAIL_SEGMENTS) t.samples.shift();
    rebuildTrail(t);
  }
  function trailEnd(t) { if (t) t.ending = true; }
  function rebuildTrail(t) {
    const pos = t.mesh.geometry.attributes.position;
    const age = t.mesh.geometry.attributes.aAge;
    const s = t.samples;
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const smp = s[Math.min(i, Math.max(0, s.length - 1))] || { h: new THREE.Vector3(), t: new THREE.Vector3(), age: 99 };
      pos.setXYZ(i * 2, smp.h.x, smp.h.y, smp.h.z);
      pos.setXYZ(i * 2 + 1, smp.t.x, smp.t.y, smp.t.z);
      age.setX(i * 2, smp.age); age.setX(i * 2 + 1, smp.age);
    }
    pos.needsUpdate = true; age.needsUpdate = true;
  }

  /* hit sparks (0xffdf9e) */
  const SPARKS = 96;
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
  const sparkMat = new THREE.PointsMaterial({ color: 0xffdf9e, size: 0.16, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const sparkPts = new THREE.Points(sparkGeo, sparkMat);
  sparkPts.frustumCulled = false;
  root.add(sparkPts);
  const sparks = [];
  function hitSpark(position, { heavy = false, count = heavy ? 18 : 10 } = {}) {
    const c = toVec3(THREE, position);
    for (let i = 0; i < count && sparks.length < SPARKS; i++) {
      const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.2) * Math.PI * 0.6;
      const sp = (heavy ? 5 : 3.2) * (0.5 + Math.random());
      sparks.push({ p: c.clone(), v: new THREE.Vector3(Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp + 1.2, Math.sin(a) * Math.cos(e) * sp), age: 0, life: 0.28 + Math.random() * 0.15 });
    }
  }

  /* ---------------- skill name callouts ---------------- */
  const titles = [];
  function skillCallout(name, position, o = {}) {
    if (!hasDom) return null;
    const nm = pickName(name, o.lang || lang);
    const sp = makeTextSprite(THREE, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, 'rgba(10,14,22,.82)'); grad.addColorStop(0.7, 'rgba(10,14,22,.45)'); grad.addColorStop(1, 'rgba(10,14,22,0)');
      g.fillStyle = grad; g.fillRect(0, 8, w, h - 16);
      g.fillStyle = '#e9c46a'; g.fillRect(0, 8, 6, h - 16);
      g.textBaseline = 'middle';
      g.font = '700 52px "Noto Serif TC", "Songti TC", serif';
      try { g.letterSpacing = '6px'; } catch (err) { console.error('[floor027] skill callout letterSpacing failed', err); }
      g.fillStyle = '#f6f1e4';
      g.shadowColor = 'rgba(90,184,255,.65)'; g.shadowBlur = 14;
      g.fillText(nm.main, 28, nm.sub ? h * 0.40 : h * 0.5);
      if (nm.sub) {
        g.shadowBlur = 0;
        g.font = '600 26px "Noto Serif TC", serif';
        g.fillStyle = '#9fd0ff';
        g.fillText(nm.sub, 30, h * 0.74);
      }
    }, { w: 640, h: 140, scale: [o.width ?? 4.6, (o.width ?? 4.6) * 140 / 640] });
    const pos = toVec3(THREE, position);
    pos.y += o.offsetY ?? 2.4;
    sp.position.copy(pos);
    root.add(sp);
    const item = { sp, age: 0, life: o.life ?? SKILL_TITLE_LIFE, base: pos.clone() };
    titles.push(item);
    return item;
  }

  /* ---------------- damage numbers ---------------- */
  const DMG_STYLE = {
    normal: { fill: '#ffffff', stroke: '#1a2230', size: 24 * 2.2 },
    crit: { fill: '#ffd76a', stroke: '#5a3200', size: 36 * 2.2 },
    heavy: { fill: '#ffd76a', stroke: '#5a3200', size: 36 * 2.2 },
    heal: { fill: '#7cf0a0', stroke: '#0d3a1e', size: 26 * 2.2 },
    block: { fill: '#c4e4ff', stroke: '#1a2a3a', size: 22 * 2.2 },
    hurt: { fill: '#ff6b5e', stroke: '#3a0a08', size: 26 * 2.2 },
  };
  const numbers = [];
  function damageNumber(position, value, o = {}) {
    if (!hasDom) return null;
    const kind = o.kind || (o.crit ? 'crit' : o.heavy ? 'heavy' : 'normal');
    const st = DMG_STYLE[kind] || DMG_STYLE.normal;
    const text = (kind === 'heal' ? '+' : '') + (typeof value === 'number' ? Math.round(value) : String(value)) + (kind === 'crit' ? '!' : '') + (kind === 'block' ? '' : '');
    const label = kind === 'block' && (value == null || value === 0) ? (lang === 'en' ? 'BLOCK' : '格擋') : text;
    const sp = makeTextSprite(THREE, (g, w, h) => {
      g.font = '800 ' + st.size + 'px "Noto Sans TC", system-ui, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 8; g.strokeStyle = st.stroke;
      g.strokeText(label, w / 2, h / 2);
      g.fillStyle = st.fill;
      if (kind === 'crit' || kind === 'heavy') { g.shadowColor = 'rgba(227,140,60,.8)'; g.shadowBlur = 18; }
      g.fillText(label, w / 2, h / 2);
    }, { w: 256, h: 128, scale: [1.6 * (st.size / 52.8), 0.8 * (st.size / 52.8)] });
    const pos = toVec3(THREE, position);
    pos.x += (Math.random() - 0.5) * 0.5;
    pos.y += 0.3 + Math.random() * 0.3;
    pos.z += (Math.random() - 0.5) * 0.5;
    sp.position.copy(pos);
    root.add(sp);
    while (numbers.length >= MAX_DAMAGE_NUMBERS) disposeSprite(numbers.shift().sp);
    const item = { sp, age: 0, life: o.life ?? DAMAGE_LIFE, base: pos.clone(), vx: (Math.random() - 0.5) * 0.8, bounce: o.bounce ?? 1 };
    numbers.push(item);
    return item;
  }

  /* ---------------- polygon shards + dissolve + EXP/Col ---------------- */
  const SHARDS = 160;
  const shardGeo = new THREE.TetrahedronGeometry(0.16);
  const shardMat = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.95, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, SHARDS);
  shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shardMesh.frustumCulled = false;
  shardMesh.count = 0;
  shardMesh.name = 'f027_polygon_shards';
  root.add(shardMesh);
  const shards = [];
  const dummy = new THREE.Object3D();
  const shardColor = new THREE.Color();

  function polygonShatter(position, o = {}) {
    const c = toVec3(THREE, position);
    const count = Math.min(o.count ?? 36, SHARDS - shards.length);
    const spread = o.spread ?? 1.2;
    const height = o.height ?? 1.8;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.15) * Math.PI * 0.7;
      const sp = (o.speed ?? 3.2) * (0.4 + Math.random());
      shards.push({
        p: new THREE.Vector3(c.x + (Math.random() - 0.5) * spread, c.y + Math.random() * height, c.z + (Math.random() - 0.5) * spread),
        v: new THREE.Vector3(Math.cos(a) * Math.cos(e) * sp, Math.abs(Math.sin(e)) * sp + 1.5, Math.sin(a) * Math.cos(e) * sp),
        r: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        rs: new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10),
        s: (o.scale ?? 1) * (0.5 + Math.random() * 1.1),
        age: 0, life: o.life ?? 1.2, delay: o.dissolveDelay ?? 0,
        color: o.color ?? (Math.random() < 0.5 ? 0xbfe6ff : 0xe8f6ff),
      });
    }
    if (o.target) dissolveTarget(o.target, { delay: o.dissolveDelay ?? 0, duration: o.dissolveDuration ?? 0.9 });
    if (o.exp != null || o.col != null) rewardText(c, { exp: o.exp, col: o.col });
    return count;
  }

  const dissolves = [];
  /** Floor 74 style noise dissolve injected into a target's materials. */
  function dissolveTarget(target, { delay = 0, duration = 0.9 } = {}) {
    if (!target || !target.traverse) return;
    const mats = [];
    target.traverse((m) => {
      if (!m.isMesh || !m.material) return;
      for (const mat of (Array.isArray(m.material) ? m.material : [m.material])) {
        if (mat.userData.f027Dissolve) { mats.push(mat); continue; }
        const u = { value: 0 };
        const prev = mat.onBeforeCompile;
        mat.userData.f027Dissolve = u;
        mat.userData.f027PrevCompile = prev;
        mat.onBeforeCompile = function (shader, renderer) {
          if (typeof prev === 'function') prev.call(mat, shader, renderer);
          shader.uniforms.uF027Gone = u;
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vF027Bind;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvF027Bind = position;');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', [
              '#include <common>',
              'varying vec3 vF027Bind; uniform float uF027Gone;',
              'float f027dh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }',
              'float f027dn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);',
              '  return mix(mix(mix(f027dh(i), f027dh(i+vec3(1,0,0)), f.x), mix(f027dh(i+vec3(0,1,0)), f027dh(i+vec3(1,1,0)), f.x), f.y),',
              '             mix(mix(f027dh(i+vec3(0,0,1)), f027dh(i+vec3(1,0,1)), f.x), mix(f027dh(i+vec3(0,1,1)), f027dh(i+vec3(1,1,1)), f.x), f.y), f.z); }',
            ].join('\n'))
            .replace('#include <clipping_planes_fragment>', [
              '#include <clipping_planes_fragment>',
              'if (uF027Gone > 0.0) {',
              '  float dis = f027dn(vF027Bind * 9.0 + vF027Bind.zxy * 7.0) * 0.6 + f027dn(vF027Bind.yzx * 23.0) * 0.4;',
              '  if (dis < uF027Gone) discard;',
              '}',
            ].join('\n'));
        };
        mat.customProgramCacheKey = () => 'f027-dissolve';
        mat.needsUpdate = true;
        mats.push(mat);
      }
    });
    dissolves.push({ target, mats, t: 0, delay, duration });
  }

  const rewards = [];
  function rewardText(position, { exp = null, col = null, life = 1.8 } = {}) {
    if (!hasDom) return null;
    const parts = [];
    if (exp != null) parts.push('+' + exp + ' EXP');
    if (col != null) parts.push('+' + col + ' Col');
    if (!parts.length) return null;
    const text = parts.join('   ');
    const sp = makeTextSprite(THREE, (g, w, h) => {
      g.font = '700 44px "Noto Sans TC", system-ui, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 7; g.strokeStyle = 'rgba(8,16,28,.85)';
      g.strokeText(text, w / 2, h / 2);
      g.fillStyle = '#ffe6a3';
      g.shadowColor = 'rgba(240,168,84,.7)'; g.shadowBlur = 12;
      g.fillText(text, w / 2, h / 2);
    }, { w: 512, h: 96, scale: [3.2, 0.6] });
    const pos = toVec3(THREE, position);
    pos.y += 2.2;
    sp.position.copy(pos);
    root.add(sp);
    const item = { sp, age: 0, life, base: pos.clone() };
    rewards.push(item);
    return item;
  }

  /* ---------------- S43 ground telegraphs ---------------- */
  const telegraphs = [];
  const teleVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const teleFrag = [
    'uniform vec3 uColor; uniform float uProgress; uniform float uFlash; uniform float uAlpha; uniform float uShape; uniform float uHalf;',
    'varying vec2 vUv;',
    'void main(){',
    '  float a = 0.0; float edge = 0.0;',
    '  if (uShape < 1.5) {',
    '    vec2 q = vUv * 2.0 - 1.0;',
    '    float r = length(q);',
    '    if (r > 1.0) discard;',
    '    if (uShape > 0.5) {',
    '      float ang = atan(q.x, q.y);',
    '      if (abs(ang) > uHalf) discard;',
    '      edge = max(smoothstep(0.94, 1.0, r), smoothstep(uHalf - 0.06, uHalf, abs(ang)) * step(0.02, r));',
    '    } else edge = smoothstep(0.94, 1.0, r);',
    '    a = r <= uProgress ? 0.42 : 0.12;',
    '    a += smoothstep(0.03, 0.0, abs(r - uProgress)) * 0.5;',
    '  } else {',
    '    float along = vUv.y;',
    '    edge = max(smoothstep(0.94, 1.0, abs(vUv.x * 2.0 - 1.0)), max(step(along, 0.015), step(0.985, along)));',
    '    a = along <= uProgress ? 0.42 : 0.12;',
    '    a += smoothstep(0.03, 0.0, abs(along - uProgress)) * 0.5;',
    '  }',
    '  a = max(a, edge * 0.85);',
    '  vec3 col = mix(uColor, vec3(1.0, 0.95, 0.85), uFlash);',
    '  gl_FragColor = vec4(col, clamp(a + uFlash * 0.5, 0.0, 1.0) * uAlpha);',
    '}',
  ].join('\n');

  function groundAt(x, z, y) {
    if (typeof y === 'number') return y;
    if (groundY) { try { return groundY(x, z); } catch (err) { console.error('[floor027] vfx groundY failed', err); return 0; } }
    return 0;
  }

  /**
   * Show an S43 telegraph. area uses the combat.js convention:
   * circle {x,z,radius}, sector {x,z,radius,facing,halfAngle}, line {x,z,facing,length,width}.
   */
  function telegraph(area = {}, o = {}) {
    const shape = area.length != null ? 'line' : (area.halfAngle != null && area.halfAngle < Math.PI ? 'sector' : 'circle');
    let geo;
    if (shape === 'line') {
      geo = new THREE.PlaneGeometry(area.width ?? 1.6, area.length ?? 6, 1, 1);
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, 0, (area.length ?? 6) / 2);
    } else {
      const r = area.radius ?? 3;
      geo = new THREE.CircleGeometry(r, 48);
      geo.rotateX(-Math.PI / 2);
    }
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      uniforms: {
        uColor: { value: new THREE.Color(o.color ?? area.color ?? (o.elite ? 0xff9a2a : 0xff2418)) },
        uProgress: { value: 0 }, uFlash: { value: 0 }, uAlpha: { value: 1 },
        uShape: { value: shape === 'line' ? 2 : shape === 'sector' ? 1 : 0 },
        uHalf: { value: area.halfAngle ?? Math.PI },
      },
      vertexShader: teleVert, fragmentShader: teleFrag,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const y = groundAt(area.x || 0, area.z || 0, area.y);
    mesh.position.set(area.x || 0, y + 0.05, area.z || 0);
    mesh.rotation.y = area.facing || 0;
    mesh.renderOrder = 5;
    mesh.name = 'f027_s43_telegraph';
    root.add(mesh);
    const tg = { mesh, mat, area: Object.assign({}, area), shape, state: 'show', fade: 1, auto: o.duration ?? null, t: 0, id: o.id ?? null };
    telegraphs.push(tg);
    return {
      id: tg.id, shape,
      progress(v) { mat.uniforms.uProgress.value = clamp(v, 0, 1); },
      follow(f = {}) {
        if (f.x != null) mesh.position.x = f.x;
        if (f.z != null) mesh.position.z = f.z;
        if (f.y != null) mesh.position.y = f.y + 0.05;
        if (f.facing != null) mesh.rotation.y = f.facing;
      },
      land() { tg.state = 'land'; },
      cancel() { tg.state = 'cancel'; },
      hide() { tg.state = 'dead'; },
      covers(x, z) { return coversArea(tg.area, x, z); },
      mesh,
    };
  }

  /* ---------------- boss settlement ---------------- */
  let settlement = null;
  let flashEl = null;
  function ensureFlash() {
    if (!hasDom || flashEl) return flashEl;
    flashEl = document.createElement('div');
    flashEl.className = 'f027v-flash';
    flashEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;background:#fff;opacity:0;z-index:45;transition:none;';
    document.body.appendChild(flashEl);
    return flashEl;
  }
  function pillar(x, y, z, color, h, r) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uC: { value: new THREE.Color(color) }, uT: { value: 0 }, uK: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uC; uniform float uT, uK; varying vec2 vU; void main(){ float a = pow(1.0 - vU.y, 1.7) * (0.55 + 0.25 * sin(vU.y * 26.0 - uT * 2.4)) * uK; gl_FragColor = vec4(uC * a, a); }',
    });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, h, 20, 1, true).translate(0, h / 2, 0), mat);
    m.position.set(x, y, z);
    m.frustumCulled = false;
    m.renderOrder = 6;
    root.add(m);
    return m;
  }
  function bossSettlement(position, o = {}) {
    const c = toVec3(THREE, position);
    if (settlement) endSettlement();
    const pillars = [];
    const n = o.pillars ?? 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pillars.push(pillar(c.x + Math.cos(a) * (o.ring ?? 5), groundAt(c.x, c.z, c.y), c.z + Math.sin(a) * (o.ring ?? 5), i % 2 ? 0x9fd0ff : 0xffd27a, o.pillarHeight ?? 18, 0.7));
    }
    pillars.push(pillar(c.x, groundAt(c.x, c.z, c.y), c.z, 0xe8f6ff, (o.pillarHeight ?? 18) * 1.4, 1.6));
    polygonShatter(c, { count: o.shards ?? 120, speed: 6, spread: 3.5, height: 4.5, life: 2.2, target: o.target });
    let banner = null;
    if (hasDom) {
      const title = pickName(o.title ?? { zh: '龍眠守望者・磐瞳 擊破', en: 'Dragon-Sleep Watcher Pan-Tong defeated' }, lang);
      banner = makeTextSprite(THREE, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, 'rgba(8,14,26,0)'); grad.addColorStop(0.2, 'rgba(8,14,26,.82)'); grad.addColorStop(0.8, 'rgba(8,14,26,.82)'); grad.addColorStop(1, 'rgba(8,14,26,0)');
        g.fillStyle = grad; g.fillRect(0, 0, w, h);
        g.fillStyle = '#e9c46a'; g.fillRect(w * 0.2, 10, w * 0.6, 3); g.fillRect(w * 0.2, h - 13, w * 0.6, 3);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '800 64px "Noto Serif TC", serif';
        try { g.letterSpacing = '14px'; } catch (err) { console.error('[floor027] settlement letterSpacing failed', err); }
        g.fillStyle = '#fff4d6'; g.shadowColor = 'rgba(255,210,122,.9)'; g.shadowBlur = 22;
        g.fillText(o.banner ?? 'CONGRATULATIONS', w / 2, h * 0.36);
        g.shadowBlur = 0;
        try { g.letterSpacing = '4px'; } catch (err) { console.error('[floor027] settlement subtitle letterSpacing failed', err); }
        g.font = '600 34px "Noto Serif TC", serif';
        g.fillStyle = '#bfe6ff';
        g.fillText(title.main + (title.sub ? '  /  ' + title.sub : ''), w / 2, h * 0.72);
      }, { w: 1024, h: 256, scale: [10, 2.5] });
      banner.position.set(c.x, c.y + (o.bannerHeight ?? 6), c.z);
      banner.material.opacity = 0;
      root.add(banner);
    }
    if (o.exp != null || o.col != null) rewardText(c, { exp: o.exp, col: o.col, life: 3 });
    ensureFlash();
    settlement = { t: 0, life: o.life ?? 5.5, pillars, banner, slowmo: o.slowmo ?? 0.25, slowmoTime: o.slowmoTime ?? 0.9 };
    timeScale = settlement.slowmo;
    return settlement;
  }
  function endSettlement() {
    if (!settlement) return;
    for (const m of settlement.pillars) { root.remove(m); m.geometry.dispose(); m.material.dispose(); }
    disposeSprite(settlement.banner);
    settlement = null;
    timeScale = 1;
    if (flashEl) flashEl.style.opacity = '0';
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    dt = Math.max(0, dt || 0);
    if (settlement) {
      settlement.t += dt;
      const s = settlement;
      const k = s.t < s.slowmoTime ? s.slowmo : Math.min(1, s.slowmo + (s.t - s.slowmoTime) * 1.5);
      timeScale = k;
      if (flashEl) {
        const f = s.t < 0.12 ? s.t / 0.12 : Math.max(0, 1 - (s.t - 0.12) / 0.6);
        flashEl.style.opacity = String(0.85 * f);
      }
      const rise = clamp(s.t / 0.8, 0, 1);
      const fadeOut = clamp((s.life - s.t) / 1.2, 0, 1);
      for (const m of s.pillars) { m.material.uniforms.uT.value = s.t; m.material.uniforms.uK.value = rise * fadeOut; }
      if (s.banner) {
        s.banner.material.opacity = clamp((s.t - 0.4) / 0.5, 0, 1) * fadeOut;
        s.banner.position.y += dt * 0.15;
      }
      if (s.t >= s.life) endSettlement();
    }
    const sdt = dt;
    // trails
    for (const t of trails) {
      if (!t.active) continue;
      let alive = false;
      for (const s of t.samples) { s.age += sdt; if (s.age < t.life) alive = true; }
      rebuildTrail(t);
      if (!alive && t.samples.length) { t.active = false; t.mesh.visible = false; t.ending = false; }
    }
    // sparks
    {
      const arr = sparkGeo.attributes.position;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.age += sdt;
        if (s.age >= s.life) { sparks.splice(i, 1); continue; }
        s.v.y -= 6 * sdt; s.p.addScaledVector(s.v, sdt);
      }
      for (let i = 0; i < SPARKS; i++) {
        const s = sparks[i];
        if (s) arr.setXYZ(i, s.p.x, s.p.y, s.p.z); else arr.setXYZ(i, 0, -9999, 0);
      }
      arr.needsUpdate = true;
      sparkPts.visible = sparks.length > 0;
    }
    // titles: 1.3 s, slight rise
    for (let i = titles.length - 1; i >= 0; i--) {
      const it = titles[i]; it.age += sdt / it.life;
      if (it.age >= 1) { disposeSprite(it.sp); titles.splice(i, 1); continue; }
      it.sp.position.y = it.base.y + it.age * 0.35;
      it.sp.material.opacity = Math.min(1, 4 * (1 - it.age)) * Math.min(1, it.age * 8 + 0.2);
    }
    // damage numbers: bounce arc + rise, 0.9 s
    for (let i = numbers.length - 1; i >= 0; i--) {
      const it = numbers[i]; it.age += sdt / it.life;
      if (it.age >= 1) { disposeSprite(it.sp); numbers.splice(i, 1); continue; }
      const a = it.age;
      const bounce = it.bounce * (1.1 * a - 1.6 * a * a) + 0.9 * a;
      it.sp.position.set(it.base.x + it.vx * a, it.base.y + bounce, it.base.z);
      const pop = a < 0.15 ? 1 + (0.15 - a) * 2.2 : 1;
      it.sp.scale.x = Math.abs(it.sp.scale.x) ;
      it.sp.userData.pop = pop;
      it.sp.material.opacity = Math.min(1, 3 * (1 - a));
    }
    // rewards
    for (let i = rewards.length - 1; i >= 0; i--) {
      const it = rewards[i]; it.age += sdt / it.life;
      if (it.age >= 1) { disposeSprite(it.sp); rewards.splice(i, 1); continue; }
      it.sp.position.y = it.base.y + it.age * 1.2;
      it.sp.material.opacity = Math.min(1, 3 * (1 - it.age));
    }
    // shards
    {
      let count = 0;
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i]; s.age += sdt;
        if (s.age >= s.life) { shards.splice(i, 1); continue; }
      }
      for (const s of shards) {
        s.v.y -= 4.5 * sdt;
        s.p.addScaledVector(s.v, sdt);
        s.r.addScaledVector(s.rs, sdt);
        const k = 1 - s.age / s.life;
        dummy.position.copy(s.p);
        dummy.rotation.set(s.r.x, s.r.y, s.r.z);
        dummy.scale.setScalar(s.s * Math.max(0.05, k));
        dummy.updateMatrix();
        shardMesh.setMatrixAt(count, dummy.matrix);
        shardMesh.setColorAt(count, shardColor.set(s.color));
        count++;
      }
      shardMesh.count = count;
      shardMesh.visible = count > 0;
      shardMesh.instanceMatrix.needsUpdate = true;
      if (shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;
    }
    // dissolves
    for (let i = dissolves.length - 1; i >= 0; i--) {
      const d = dissolves[i]; d.t += sdt;
      const gone = clamp((d.t - d.delay) / d.duration, 0, 1);
      for (const m of d.mats) if (m.userData.f027Dissolve) m.userData.f027Dissolve.value = gone;
      if (gone >= 1) { if (d.target) d.target.visible = false; dissolves.splice(i, 1); }
    }
    // telegraphs
    for (let i = telegraphs.length - 1; i >= 0; i--) {
      const tg = telegraphs[i];
      tg.t += sdt;
      if (tg.auto != null && tg.state === 'show') {
        tg.mat.uniforms.uProgress.value = clamp(tg.t / tg.auto, 0, 1);
        if (tg.t >= tg.auto) tg.state = 'land';
      }
      if (tg.state === 'land') {
        tg.landT = (tg.landT || 0) + sdt;
        tg.mat.uniforms.uFlash.value = Math.max(0, 1 - tg.landT / 0.12);
        tg.fade = Math.max(0, 1 - Math.max(0, tg.landT - 0.12) / 0.3);
        if (tg.fade <= 0) tg.state = 'dead';
      } else if (tg.state === 'cancel') {
        tg.fade = Math.max(0, tg.fade - sdt / 0.2);
        if (tg.fade <= 0) tg.state = 'dead';
      }
      tg.mat.uniforms.uAlpha.value = tg.fade;
      if (tg.state === 'dead') {
        root.remove(tg.mesh); tg.mesh.geometry.dispose(); tg.mat.dispose();
        telegraphs.splice(i, 1);
      }
    }
  }

  function clear() {
    for (const t of trails) { t.active = false; t.mesh.visible = false; t.samples.length = 0; }
    for (const it of titles) disposeSprite(it.sp); titles.length = 0;
    for (const it of numbers) disposeSprite(it.sp); numbers.length = 0;
    for (const it of rewards) disposeSprite(it.sp); rewards.length = 0;
    shards.length = 0; shardMesh.count = 0;
    sparks.length = 0;
    for (const tg of telegraphs) { root.remove(tg.mesh); tg.mesh.geometry.dispose(); tg.mat.dispose(); }
    telegraphs.length = 0;
    endSettlement();
  }

  function dispose() {
    clear();
    for (const t of trails) { t.mesh.geometry.dispose(); t.mesh.material.dispose(); }
    trailMat.dispose();
    sparkGeo.dispose(); sparkMat.dispose();
    shardGeo.dispose(); shardMat.dispose();
    if (flashEl) { flashEl.remove(); flashEl = null; }
    if (root.parent) root.parent.remove(root);
  }

  return {
    root,
    slashTrail,
    trailSample: (t, hilt, tip) => trailSample(t, hilt, tip),
    trailEnd: (t) => trailEnd(t),
    hitSpark,
    skillCallout,
    damageNumber,
    polygonShatter,
    dissolveTarget,
    rewardText,
    telegraph,
    bossSettlement,
    endSettlement,
    update, clear, dispose,
    setLang(l) { lang = l || 'zh-TW'; },
    get timeScale() { return timeScale; },
    stats() { return { trails: trails.filter((t) => t.active).length, numbers: numbers.length, titles: titles.length, shards: shards.length, telegraphs: telegraphs.length, settlement: !!settlement }; },
  };
}

/** Same hit test as js/content/combat.js coversArea. facing: 0 → +z, π/2 → +x. */
export function coversArea(area, x, z) {
  const dx = x - area.x, dz = z - area.z;
  if (area.length != null) {
    const fx = Math.sin(area.facing || 0), fz = Math.cos(area.facing || 0);
    const along = dx * fx + dz * fz;
    const side = dx * fz - dz * fx;
    return along >= 0 && along <= area.length && Math.abs(side) <= area.width / 2;
  }
  const d = Math.hypot(dx, dz);
  if (d > area.radius) return false;
  if (area.halfAngle != null && area.halfAngle < Math.PI) {
    if (d < 1e-6) return true;
    let diff = Math.atan2(dx, dz) - (area.facing || 0);
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    return Math.abs(diff) <= area.halfAngle;
  }
  return true;
}
