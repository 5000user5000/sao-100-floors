/**
 * Floor 10 visuals — combat VFX aligned with Floor 74 world/.
 *
 *  - 亮藍劍技刀光拖尾: #5ab8ff ribbon, RIBBON_LIFE 0.16 s, additive glow, white core, smooth fade
 *  - 3D 技能名稱浮字: bilingual zh/en billboard, 1.3 s (Floor 74 S.title age += dt/1.3)
 *  - 彈跳傷害數字: screen-facing sprites, arc bounce physics, crit highlight, 0.9 s life, max 14
 *  - SAO 多邊形碎片消散 + EXP/Col 浮字
 *  - S43 地面攻擊預警光環: expanding inner fill, crisp glowing border, urgency pulse
 *
 * THREE is injected (ctx.THREE || ctx.T). No external assets.
 */

export const VISUALS_VFX_VERSION = '1.0.0';
export const TRAIL_COLOR = '#5ab8ff';
export const RIBBON_LIFE = 0.16;
export const SKILL_TITLE_LIFE = 1.3;
export const DAMAGE_NUMBER_LIFE = 0.9;
export const MAX_DAMAGE_NUMBERS = 14;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function resolveTHREE(ctx) {
  return ctx?.THREE || ctx?.T || ctx?.three || globalThis.THREE || null;
}
function hasDOM() { return typeof document !== 'undefined' && typeof document.createElement === 'function'; }
function makeCanvas(w, h) {
  if (!hasDOM()) return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function reducedMotion() {
  try { return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch (err) { console.error('[floor10 vfx] reduced-motion query failed', err); return false; }
}
function xyz(p, fallbackY = 0) {
  if (!p) return { x: 0, y: fallbackY, z: 0 };
  if (Array.isArray(p)) return { x: +p[0] || 0, y: Number.isFinite(+p[1]) ? +p[1] : fallbackY, z: +p[2] || 0 };
  return { x: +(p.x ?? p.px) || 0, y: Number.isFinite(p.y) ? p.y : fallbackY, z: +(p.z ?? p.pz) || 0 };
}
function pair(v, fallbackZh = '', fallbackEn = '') {
  if (v == null) return { zh: fallbackZh, en: fallbackEn };
  if (typeof v === 'string') return { zh: v, en: v };
  if (Array.isArray(v)) return { zh: v[0] ?? fallbackZh, en: v[1] ?? v[0] ?? fallbackEn };
  return { zh: v.zh ?? v['zh-TW'] ?? v.name ?? fallbackZh, en: v.en ?? v.zh ?? fallbackEn };
}

// ------------------------------------------------------------------ text sprites
function textSprite(THREE, draw, w, h, worldH) {
  const cv = makeCanvas(w, h);
  let tex = null;
  if (cv) {
    tex = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  }
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(worldH * (w / h), worldH, 1);
  sp.renderOrder = 50;
  sp.raycast = () => {};
  const redraw = (opts) => {
    if (!cv) return;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, w, h);
    draw(g, w, h, opts);
    if (tex) tex.needsUpdate = true;
  };
  return { sprite: sp, material: mat, texture: tex, canvas: cv, redraw, dispose() { tex?.dispose?.(); mat.dispose?.(); } };
}

function drawSkillTitle(g, w, h, { zh, en, primary }) {
  const main = primary === 'en' ? en : zh;
  const sub = primary === 'en' ? zh : en;
  // SAO style: dark translucent plate, gold left bar, left-to-right gradient
  const grd = g.createLinearGradient(0, 0, w, 0);
  grd.addColorStop(0, 'rgba(10,16,28,0.82)');
  grd.addColorStop(0.7, 'rgba(10,16,28,0.45)');
  grd.addColorStop(1, 'rgba(10,16,28,0)');
  g.fillStyle = grd;
  g.fillRect(24, 26, w - 48, h - 52);
  g.fillStyle = '#e3c987';
  g.fillRect(24, 26, 6, h - 52);
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.font = '700 64px "Noto Serif TC", "Songti TC", Georgia, serif';
  g.shadowColor = 'rgba(90,184,255,0.95)';
  g.shadowBlur = 22;
  g.fillStyle = '#f4fbff';
  try { g.letterSpacing = '6px'; } catch (err) { console.error('[floor10 vfx] letterSpacing unsupported', err); }
  g.fillText(main || '', 52, sub && sub !== main ? h * 0.42 : h * 0.5);
  if (sub && sub !== main) {
    g.font = '600 30px "Noto Sans TC", system-ui, sans-serif';
    g.shadowBlur = 10;
    g.fillStyle = '#9fd6ff';
    try { g.letterSpacing = '3px'; } catch (err) { console.error('[floor10 vfx] letterSpacing unsupported', err); }
    g.fillText(sub, 54, h * 0.70);
  }
  g.shadowBlur = 0;
}

function drawDamage(g, w, h, { text, crit, heal, player }) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = (crit ? '900 118px' : '800 92px') + ' "Noto Sans TC", system-ui, sans-serif';
  g.lineJoin = 'round';
  g.lineWidth = crit ? 14 : 11;
  g.strokeStyle = 'rgba(8,12,24,0.9)';
  g.strokeText(text, w / 2, h / 2 + 4);
  if (crit) {
    const grd = g.createLinearGradient(0, h * 0.2, 0, h * 0.8);
    grd.addColorStop(0, '#fff6c8'); grd.addColorStop(0.5, '#ffd24a'); grd.addColorStop(1, '#ff9a1f');
    g.fillStyle = grd;
    g.shadowColor = 'rgba(255,190,60,0.95)'; g.shadowBlur = 26;
  } else if (heal) {
    g.fillStyle = '#8dffb0'; g.shadowColor = 'rgba(80,255,150,0.8)'; g.shadowBlur = 16;
  } else if (player) {
    g.fillStyle = '#ff6b6b'; g.shadowColor = 'rgba(255,60,60,0.8)'; g.shadowBlur = 16;
  } else {
    g.fillStyle = '#ffffff'; g.shadowColor = 'rgba(120,200,255,0.85)'; g.shadowBlur = 14;
  }
  g.fillText(text, w / 2, h / 2 + 4);
  if (crit) {
    g.shadowBlur = 0;
    g.font = '800 30px system-ui, sans-serif';
    g.fillStyle = '#ffe08a';
    g.fillText('CRITICAL', w / 2, h * 0.86);
  }
}

function drawReward(g, w, h, { exp, col, extra }) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lines = [];
  if (exp) lines.push({ t: '+' + Number(exp).toLocaleString('en-US') + ' EXP', c: '#bfe6ff', glow: 'rgba(90,184,255,0.95)' });
  if (col) lines.push({ t: '+' + Number(col).toLocaleString('en-US') + ' Col', c: '#ffe08a', glow: 'rgba(255,200,80,0.9)' });
  if (extra) lines.push({ t: String(extra), c: '#ffffff', glow: 'rgba(255,255,255,0.8)' });
  const step = h / (lines.length + 1);
  lines.forEach((ln, i) => {
    g.font = '800 60px "Noto Sans TC", system-ui, sans-serif';
    g.lineWidth = 10; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(6,10,20,0.9)';
    const y = step * (i + 1);
    g.strokeText(ln.t, w / 2, y);
    g.shadowColor = ln.glow; g.shadowBlur = 18;
    g.fillStyle = ln.c;
    g.fillText(ln.t, w / 2, y);
  });
  g.shadowBlur = 0;
}

// ------------------------------------------------------------------ slash arc geometry
function buildArcGeometry(THREE, radius, arc, width, segments = 28) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = -arc / 2 + arc * t;
    const taper = Math.sin(Math.PI * t); // thin at both ends
    const wHalf = width * 0.5 * (0.15 + 0.85 * taper);
    const cx = Math.sin(a), cz = Math.cos(a);
    pos.push(cx * (radius - wHalf), 0, cz * (radius - wHalf));
    pos.push(cx * (radius + wHalf), 0, cz * (radius + wHalf));
    uv.push(t, 0, t, 1);
    if (i < segments) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const ARC_VERT = [
  'varying vec2 vUvA;',
  'void main() { vUvA = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
].join('\n');
const ARC_FRAG = [
  'uniform vec3 uColor;',
  'uniform float uAlpha;',
  'uniform float uSweep;',
  'varying vec2 vUvA;',
  'void main() {',
  '  float edge = 1.0 - abs(vUvA.y - 0.5) * 2.0;',
  '  float core = smoothstep(0.35, 0.95, edge);',
  '  float glow = pow(edge, 0.8);',
  '  float head = smoothstep(uSweep - 0.35, uSweep, vUvA.x) * (1.0 - smoothstep(uSweep, uSweep + 0.05, vUvA.x));',
  '  float tail = smoothstep(0.0, 0.25, vUvA.x);',
  '  vec3 col = mix(uColor, vec3(1.0), core * 0.85) * (0.8 + head * 1.6);',
  '  float a = glow * tail * uAlpha;',
  '  if (a < 0.003) discard;',
  '  gl_FragColor = vec4(col * min(1.0, a * 1.5 + 0.25 * glow), min(1.0, a * 1.35));',
  '}',
].join('\n');

// ------------------------------------------------------------------ ribbon trail
const TRAIL_SAMPLES = 24;

function createRibbon(THREE) {
  const n = TRAIL_SAMPLES;
  const pos = new Float32Array(n * 2 * 3);
  const age = new Float32Array(n * 2);
  const side = new Float32Array(n * 2);
  const idx = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAge', new THREE.BufferAttribute(age, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  for (let i = 0; i < n; i++) { side[i * 2] = 0; side[i * 2 + 1] = 1; }
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(TRAIL_COLOR) }, uLife: { value: RIBBON_LIFE }, uBoost: { value: 1 } },
    vertexShader: [
      'attribute float aAge;',
      'attribute float aSide;',
      'varying float vAge;',
      'varying float vSide;',
      'void main() { vAge = aAge; vSide = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uColor;',
      'uniform float uLife;',
      'uniform float uBoost;',
      'varying float vAge;',
      'varying float vSide;',
      'void main() {',
      '  float life = clamp(1.0 - vAge / uLife, 0.0, 1.0);',
      '  float fade = life * life;',
      '  float across = 1.0 - abs(vSide - 0.5) * 2.0;',
      '  float core = smoothstep(0.48, 1.0, across) * smoothstep(0.0, 0.5, life);',
      '  vec3 col = mix(uColor, vec3(1.0, 0.98, 0.94), core * 0.92);',
      '  float a = fade * (0.28 + 0.72 * across) * uBoost;',
      '  gl_FragColor = vec4(col * a * 2.15, a);',
      '}',
    ].join('\n'),
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 40;
  mesh.raycast = () => {};
  mesh.visible = false;
  return { mesh, geo, mat, pos, age, samples: [], active: false, idle: 0 };
}

// ------------------------------------------------------------------ warning ring (S43 semantics)
const WARN_VERT = [
  'varying vec2 vP;',
  'void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
].join('\n');

// Local XY plane; shape test in "area units": circle radius 1, line uses x along facing.
const WARN_FRAG = [
  'uniform vec3 uColor;',
  'uniform float uProgress;',
  'uniform float uTime;',
  'uniform float uShape;',   // 0 circle/ring, 1 cone, 2 line
  'uniform float uHalfAngle;',
  'uniform float uInner;',   // ring inner radius ratio
  'uniform float uAspect;',  // line: width / length
  'uniform float uFlash;',
  'uniform float uAlpha;',
  'varying vec2 vP;',
  'float sdShape(vec2 p) {',
  '  if (uShape > 1.5) {',
  '    float x = (p.y + 1.0) * 0.5;',
  '    float dx = max(-x, x - 1.0) * 2.0;',
  '    float dy = abs(p.x) - 1.0;',
  '    return max(dx, dy);',
  '  }',
  '  float d = length(p) - 1.0;',
  '  if (uShape > 0.5) {',
  '    float ang = abs(atan(p.x, p.y));',
  '    float side = ang - uHalfAngle;',
  '    d = max(d, side * max(length(p), 0.05));',
  '  }',
  '  if (uInner > 0.0) d = max(d, uInner - length(p));',
  '  return d;',
  '}',
  'float fillMetric(vec2 p) {',
  '  if (uShape > 1.5) return clamp((p.y + 1.0) * 0.5, 0.0, 1.0);',
  '  float r = length(p);',
  '  return uInner > 0.0 ? clamp((r - uInner) / max(1.0 - uInner, 1e-3), 0.0, 1.0) : r;',
  '}',
  'void main() {',
  '  float d = sdShape(vP);',
  '  if (d > 0.02) discard;',
  '  float aa = fwidth(d) * 1.2 + 1e-4;',
  '  float inside = 1.0 - smoothstep(-aa, aa, d);',
  '  float border = 1.0 - smoothstep(0.0, 0.035 + aa, abs(d + 0.018));',
  '  float m = fillMetric(vP);',
  '  float prog = clamp(uProgress, 0.0, 1.0);',
  '  float filled = 1.0 - smoothstep(prog - 0.02, prog + 0.01, m);',
  '  float front = 1.0 - smoothstep(0.0, 0.06, abs(m - prog));',
  '  float urgency = smoothstep(0.65, 1.0, prog);',
  '  float pulse = 0.5 + 0.5 * sin(uTime * mix(6.0, 22.0, urgency));',
  '  float stripes = 0.92 + 0.08 * sin((m - uTime * 0.6) * 60.0);',
  '  float fillA = (0.16 + 0.22 * filled) * stripes + front * 0.35;',
  '  float borderA = 0.85 + 0.15 * pulse;',
  '  vec3 col = mix(uColor, vec3(1.0, 0.95, 0.9), border * 0.55 + front * 0.3);',
  '  col = mix(col, vec3(1.0, 0.25, 0.15), urgency * pulse * 0.35);',
  '  float a = inside * (fillA + border * borderA) + uFlash * inside;',
  '  a *= uAlpha;',
  '  gl_FragColor = vec4(col * (1.0 + border * 0.8 + uFlash * 1.5), clamp(a, 0.0, 1.0));',
  '}',
].join('\n');

function createWarnInstance(THREE) {
  const geo = new THREE.PlaneGeometry(2, 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xff3b2f) }, uProgress: { value: 0 }, uTime: { value: 0 },
      uShape: { value: 0 }, uHalfAngle: { value: Math.PI }, uInner: { value: 0 }, uAspect: { value: 0.3 },
      uFlash: { value: 0 }, uAlpha: { value: 1 },
    },
    vertexShader: WARN_VERT, fragmentShader: WARN_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.NormalBlending, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;
  mesh.raycast = () => {};
  mesh.visible = false;
  mesh.name = 'f10-s43-warning';
  return { mesh, geo, mat, area: null, state: 'idle', t: 0, duration: 1, fade: 0, auto: true };
}

function applyArea(w, area, lift) {
  const u = w.mat.uniforms;
  const a = { ...area };
  const isLine = a.shape === 'line' || (a.radius === undefined && a.length !== undefined);
  const y = (Number.isFinite(a.y) ? a.y : 0) + lift;
  if (isLine) {
    const len = Math.max(0.1, a.length || 1), wid = Math.max(0.1, a.width || 1);
    w.mesh.scale.set(wid / 2 + 0.05, 1, len + 0.05);
    // plane local +z maps to facing; geometry spans z in [-1,1] -> shift so it starts at origin
    w.mesh.scale.z = len / 2 + 0.03;
    const f = a.facing || 0;
    w.mesh.rotation.set(0, f, 0);
    const off = len / 2;
    w.mesh.position.set((a.x || 0) + Math.sin(f) * off, y, (a.z || 0) + Math.cos(f) * off);
    u.uShape.value = 2;
    u.uAspect.value = wid / len;
    a.shape = 'line';
  } else {
    const r = Math.max(0.05, a.radius || 1);
    w.mesh.scale.set(r + 0.03, 1, r + 0.03);
    w.mesh.rotation.set(0, a.facing || 0, 0);
    w.mesh.position.set(a.x || 0, y, a.z || 0);
    const half = a.halfAngle ?? Math.PI;
    u.uShape.value = half < Math.PI - 1e-3 ? 1 : 0;
    u.uHalfAngle.value = half;
    u.uInner.value = a.shape === 'ring' ? clamp((a.innerRadius || 0) / r, 0, 0.98) : 0;
  }
  if (a.color !== undefined) u.uColor.value.set(a.color);
  w.area = a;
}

/** Same hit-area semantics as shared S43 ground-warn / content telegraph. */
export function coversArea(area, x, z) {
  if (!area) return false;
  const E = 1e-6;
  const dx = x - (area.x || 0), dz = z - (area.z || 0);
  if (area.shape === 'line' || (area.radius === undefined && area.length !== undefined)) {
    const s = Math.sin(area.facing || 0), c = Math.cos(area.facing || 0);
    const ahead = dx * s + dz * c;
    return ahead >= -E && ahead <= area.length + E && Math.abs(dx * c - dz * s) <= area.width / 2 + E;
  }
  const d = Math.hypot(dx, dz);
  if (d > area.radius + E) return false;
  if (area.shape === 'ring' && d < (area.innerRadius || 0) - E) return false;
  const half = area.halfAngle ?? Math.PI;
  if (half >= Math.PI || d === 0) return true;
  const turn = Math.atan2(dx, dz) - (area.facing || 0);
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= half + E;
}

// ------------------------------------------------------------------ main factory
export function createCombatVfx(ctx = {}, opts = {}) {
  const THREE = resolveTHREE(ctx);
  const scene = ctx?.scene || ctx?.world?.scene || null;
  if (!THREE || !scene) {
    const noop = () => null;
    return {
      ok: false, reason: !THREE ? 'THREE missing' : 'scene missing',
      slash: noop, trailSample: noop, trailEnd: noop, skillName: noop, damage: noop, shatter: noop, sparks: noop,
      reward: noop, warning: { show: noop, progress: noop, follow: noop, land: noop, cancel: noop, covers: () => false },
      update() {}, clear() {}, dispose() {}, stats: () => ({}),
    };
  }
  const o = { ...(ctx?.visualsOptions?.vfx || {}), ...opts };
  const phone = (o.quality || ctx?.quality) === 'phone';
  const calm = o.calm ?? reducedMotion();
  const root = new THREE.Group();
  root.name = 'f10-combat-vfx';
  scene.add(root);

  const disposables = [];
  const track = (x) => { disposables.push(x); return x; };

  // ---------------- slash arcs (pooled)
  const arcs = [];
  function slash(p = {}) {
    const at = xyz(p.position || p.at || p, 1.0);
    const radius = p.radius ?? 2.2;
    const arc = p.arc ?? Math.PI * 0.95;
    const width = p.width ?? (p.heavy ? 0.7 : 0.5);
    let a = arcs.find((x) => !x.active);
    if (!a) {
      if (arcs.length >= (phone ? 4 : 8)) a = arcs[0];
      else {
        const geo = track(buildArcGeometry(THREE, 1, 1, 0.2));
        const mat = track(new THREE.ShaderMaterial({
          uniforms: { uColor: { value: new THREE.Color(TRAIL_COLOR) }, uAlpha: { value: 1 }, uSweep: { value: 0 } },
          vertexShader: ARC_VERT, fragmentShader: ARC_FRAG,
          transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
        }));
        const mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = 41; mesh.raycast = () => {};
        root.add(mesh);
        a = { mesh, mat, active: false, t: 0, life: 0.28 };
        arcs.push(a);
      }
    }
    a.mesh.geometry.dispose();
    a.mesh.geometry = buildArcGeometry(THREE, radius, arc, width);
    a.mat.uniforms.uColor.value.set(p.color || (p.heavy ? '#ffb24a' : TRAIL_COLOR));
    a.mesh.position.set(at.x, at.y, at.z);
    a.mesh.rotation.set(p.tilt ?? -1.05, p.yaw ?? 0, p.roll ?? 0);
    a.mesh.visible = true;
    a.active = true; a.t = 0;
    a.life = p.duration ?? 0.28;
    return a;
  }

  // ---------------- ribbon trails (2 hands x 2 alternating ribbons)
  const ribbons = [[createRibbon(THREE), createRibbon(THREE)], [createRibbon(THREE), createRibbon(THREE)]];
  const handIdx = [0, 0];
  for (const h of ribbons) for (const r of h) { root.add(r.mesh); track(r.geo); track(r.mat); }
  const current = [null, null];

  function trailSample(hilt, tip, opt = {}) {
    const hand = opt.hand ? 1 : 0;
    let r = current[hand];
    if (!r || !r.active) {
      handIdx[hand] = (handIdx[hand] + 1) % 2;
      r = ribbons[hand][handIdx[hand]];
      r.samples.length = 0;
      r.active = true;
      r.mesh.visible = true;
      current[hand] = r;
    }
    if (opt.color) r.mat.uniforms.uColor.value.set(opt.color);
    r.mat.uniforms.uBoost.value = opt.skill === false ? 0.95 : 1.38;
    const H = xyz(hilt), Tp = xyz(tip);
    const inner = opt.inner ?? 0.35;
    const s = {
      hx: H.x + (Tp.x - H.x) * inner, hy: H.y + (Tp.y - H.y) * inner, hz: H.z + (Tp.z - H.z) * inner,
      tx: Tp.x, ty: Tp.y, tz: Tp.z, age: 0,
    };
    r.samples.push(s);
    if (r.samples.length > TRAIL_SAMPLES) r.samples.shift();
    r.idle = 0;
  }
  function trailEnd(hand = 0) { const r = current[hand ? 1 : 0]; if (r) r.active = false; current[hand ? 1 : 0] = null; }

  function rebuildRibbon(r) {
    const n = TRAIL_SAMPLES;
    const smp = r.samples;
    for (let i = 0; i < n; i++) {
      const s = smp[Math.min(i, smp.length - 1)];
      const k = i * 2 * 3;
      if (!s) { r.age[i * 2] = r.age[i * 2 + 1] = 99; continue; }
      r.pos[k] = s.hx; r.pos[k + 1] = s.hy; r.pos[k + 2] = s.hz;
      r.pos[k + 3] = s.tx; r.pos[k + 4] = s.ty; r.pos[k + 5] = s.tz;
      r.age[i * 2] = r.age[i * 2 + 1] = i < smp.length ? s.age : 99;
    }
    r.geo.attributes.position.needsUpdate = true;
    r.geo.attributes.aAge.needsUpdate = true;
  }

  // ---------------- skill names
  const titles = [];
  function skillName(p = {}) {
    const nm = pair(p.name ?? p, '', '');
    const zh = p.zh ?? nm.zh, en = p.en ?? nm.en;
    const at = xyz(p.position || p.at, 2.2);
    let t = titles.find((x) => !x.active);
    if (!t) {
      if (titles.length >= 4) t = titles[0];
      else {
        const ts = textSprite(THREE, drawSkillTitle, 1024, 220, 0.62);
        root.add(ts.sprite);
        t = { ...ts, active: false, age: 0, life: SKILL_TITLE_LIFE };
        titles.push(t);
      }
    }
    const primary = p.lang === 'en' || p.locale === 'en' ? 'en' : 'zh';
    t.redraw({ zh, en, primary });
    t.sprite.position.set(at.x, at.y, at.z);
    t.sprite.visible = true;
    t.active = true; t.age = 0; t.life = p.duration ?? SKILL_TITLE_LIFE;
    t.baseY = at.y;
    return t;
  }

  // ---------------- damage numbers
  const numbers = [];
  function damage(p = {}) {
    const value = p.value ?? p.amount ?? p.damage ?? 0;
    const crit = !!(p.crit ?? p.heavy);
    const at = xyz(p.position || p.at, 1.4);
    let d = numbers.find((x) => !x.active);
    if (!d) {
      if (numbers.length >= MAX_DAMAGE_NUMBERS) {
        d = numbers.reduce((m, x) => (x.age / x.life > m.age / m.life ? x : m), numbers[0]);
      } else {
        const ts = textSprite(THREE, drawDamage, 256, 160, crit ? 0.62 : 0.46);
        root.add(ts.sprite);
        d = { ...ts, active: false };
        numbers.push(d);
      }
    }
    const text = p.text ?? (p.heal ? '+' + Math.round(value) : String(Math.round(value)));
    d.redraw({ text, crit, heal: !!p.heal, player: !!p.player });
    const hgt = crit ? 0.66 : 0.46;
    d.sprite.scale.set(hgt * (256 / 160), hgt, 1);
    d.baseScale = hgt;
    const jx = (Math.random() - 0.5) * 0.5, jz = (Math.random() - 0.5) * 0.5;
    d.sprite.position.set(at.x + jx, at.y + 0.3 + Math.random() * 0.3, at.z + jz);
    const ang = Math.random() * Math.PI * 2;
    const sp = crit ? 1.9 : 1.4;
    d.vx = Math.cos(ang) * sp * 0.8; d.vz = Math.sin(ang) * sp * 0.8;
    d.vy = crit ? 4.2 : 3.4;
    d.bounces = 0;
    d.floor = at.y - 0.6;
    d.age = 0; d.life = p.duration ?? DAMAGE_NUMBER_LIFE;
    d.active = true;
    d.sprite.visible = true;
    d.crit = crit;
    return d;
  }

  // ---------------- hit sparks
  const sparkBursts = [];
  const sparkGeo = track(new THREE.TetrahedronGeometry(0.045, 0));
  function sparks(p = {}) {
    const at = xyz(p.position || p.at, 1.15);
    const count = Math.min(p.count ?? (phone ? 8 : 14), phone ? 10 : 18);
    const mat = new THREE.MeshBasicMaterial({
      color: p.heavy ? 0xffc56a : 0xbfe6ff, transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const inst = new THREE.InstancedMesh(sparkGeo, mat, count);
    inst.frustumCulled = false;
    inst.renderOrder = 43;
    inst.raycast = () => {};
    const parts = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.6 + Math.random() * 2.4;
      parts.push({
        x: at.x, y: at.y, z: at.z,
        vx: Math.cos(a) * sp, vy: 1.4 + Math.random() * 2.2, vz: Math.sin(a) * sp,
        s: 0.55 + Math.random() * 0.7,
      });
    }
    root.add(inst);
    sparkBursts.push({ inst, mat, parts, age: 0, life: p.duration ?? 0.22 });
    return inst;
  }

  // ---------------- polygon shards
  const shardBursts = [];
  const shardGeo = track(new THREE.TetrahedronGeometry(1, 0));
  function shatter(p = {}) {
    const at = xyz(p.position || p.at, 0.9);
    const count = Math.min(p.count ?? (phone ? 40 : 90), phone ? 48 : 90);
    const size = p.size ?? 1.0;
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, vertexColors: false, transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const inst = new THREE.InstancedMesh(shardGeo, mat, count);
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.frustumCulled = false;
    inst.renderOrder = 42;
    inst.raycast = () => {};
    const palette = [new THREE.Color('#bfe6ff'), new THREE.Color('#5ab8ff'), new THREE.Color('#ffffff'), new THREE.Color('#7cc8ff')];
    const parts = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.2) * Math.PI * 0.6;
      const sp = (1.2 + Math.random() * 2.6) * size;
      parts.push({
        x: at.x + (Math.random() - 0.5) * 0.6 * size, y: at.y + Math.random() * 1.4 * size, z: at.z + (Math.random() - 0.5) * 0.6 * size,
        vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(e) * sp + 1.2, vz: Math.sin(a) * Math.cos(e) * sp,
        rx: Math.random() * 6.28, ry: Math.random() * 6.28, rz: Math.random() * 6.28,
        wx: (Math.random() - 0.5) * 8, wy: (Math.random() - 0.5) * 8, wz: (Math.random() - 0.5) * 8,
        s: (0.06 + Math.random() * 0.14) * size,
        delay: Math.random() * 0.25,
      });
      inst.setColorAt(i, palette[i % palette.length]);
    }
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    root.add(inst);
    const b = { inst, mat, parts, age: 0, life: p.duration ?? 1.2 };
    shardBursts.push(b);
    if (p.exp || p.col) reward({ position: { x: at.x, y: at.y + 1.2 * size, z: at.z }, exp: p.exp, col: p.col });
    return b;
  }
  const dummy = new THREE.Object3D();

  // ---------------- EXP / Col reward popups
  const rewards = [];
  function reward(p = {}) {
    const at = xyz(p.position || p.at, 2.0);
    let r = rewards.find((x) => !x.active);
    if (!r) {
      if (rewards.length >= 6) r = rewards[0];
      else {
        const ts = textSprite(THREE, drawReward, 512, 256, 0.9);
        root.add(ts.sprite);
        r = { ...ts, active: false };
        rewards.push(r);
      }
    }
    r.redraw({ exp: p.exp, col: p.col, extra: p.extra });
    r.sprite.position.set(at.x, at.y, at.z);
    r.baseY = at.y;
    r.age = 0; r.life = p.duration ?? 1.8;
    r.active = true;
    r.sprite.visible = true;
    return r;
  }

  // ---------------- S43 warnings (pool)
  const warns = [];
  const lift = o.warningLift ?? 0.05;
  function getWarn() {
    let w = warns.find((x) => x.state === 'idle');
    if (!w) {
      if (warns.length >= (phone ? 6 : 12)) w = warns[0];
      else { w = createWarnInstance(THREE); root.add(w.mesh); track(w.geo); track(w.mat); warns.push(w); }
    }
    return w;
  }
  const warning = {
    /** area: circle {x,y,z,radius} | cone +{facing,halfAngle} | ring +{innerRadius} | line {x,y,z,facing,length,width}. duration s for auto progress. */
    show(area = {}, opt = {}) {
      const w = getWarn();
      applyArea(w, area, lift);
      w.state = 'charge'; w.t = 0;
      w.duration = Math.max(0.05, opt.duration ?? area.duration ?? 1.0);
      w.auto = opt.auto ?? true;
      w.mat.uniforms.uProgress.value = 0;
      w.mat.uniforms.uFlash.value = 0;
      w.mat.uniforms.uAlpha.value = 1;
      w.mesh.visible = true;
      return w;
    },
    progress(w, p) { if (w?.mat) { w.mat.uniforms.uProgress.value = clamp(+p || 0, 0, 1); w.auto = false; } },
    follow(w, a = {}) {
      if (!w?.area) return;
      applyArea(w, { ...w.area, ...a, shape: w.area.shape }, lift);
    },
    land(w) { if (w) { w.state = 'land'; w.t = 0; w.mat.uniforms.uProgress.value = 1; } },
    cancel(w) { if (w) { w.state = 'cancel'; w.t = 0; } },
    hide(w) { if (w) { w.state = 'idle'; w.mesh.visible = false; } },
    covers(w, x, z) { return coversArea(w?.area || w, x, z); },
  };

  let time = 0;
  function update(dt = 0, state = {}) {
    dt = clamp(Number(dt) || 0, 0, 0.1);
    time += dt;
    // arcs
    for (const a of arcs) {
      if (!a.active) continue;
      a.t += dt;
      const k = a.t / a.life;
      if (k >= 1) { a.active = false; a.mesh.visible = false; continue; }
      a.mat.uniforms.uSweep.value = Math.min(1.05, k * 2.2);
      a.mat.uniforms.uAlpha.value = k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65;
      a.mesh.rotation.y += dt * 1.2;
    }
    // ribbons
    for (const h of ribbons) for (const r of h) {
      if (!r.mesh.visible) continue;
      for (const s of r.samples) s.age += dt;
      while (r.samples.length && r.samples[0].age > RIBBON_LIFE) r.samples.shift();
      if (!r.samples.length) { r.mesh.visible = false; r.active = false; continue; }
      rebuildRibbon(r);
    }
    // titles: 1.3 s, slight rise, fade in/out, pop scale
    for (const t of titles) {
      if (!t.active) continue;
      t.age += dt;
      const k = t.age / t.life;
      if (k >= 1) { t.active = false; t.sprite.visible = false; continue; }
      const fadeIn = Math.min(1, k / 0.12), fadeOut = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      t.material.opacity = fadeIn * fadeOut;
      t.sprite.position.y = t.baseY + k * 0.35;
      const pop = 1 + 0.12 * (1 - fadeIn);
      t.sprite.scale.set(0.62 * (1024 / 220) * pop, 0.62 * pop, 1);
    }
    // damage numbers: bounce arc
    for (const d of numbers) {
      if (!d.active) continue;
      d.age += dt;
      const k = d.age / d.life;
      if (k >= 1) { d.active = false; d.sprite.visible = false; continue; }
      if (!calm) {
        d.vy -= 11 * dt;
        d.sprite.position.x += d.vx * dt;
        d.sprite.position.y += d.vy * dt;
        d.sprite.position.z += d.vz * dt;
        if (d.sprite.position.y < d.floor && d.vy < 0 && d.bounces < 2) {
          d.sprite.position.y = d.floor;
          d.vy = -d.vy * 0.42;
          d.vx *= 0.6; d.vz *= 0.6;
          d.bounces++;
        }
      } else {
        d.sprite.position.y += dt * 0.6;
      }
      d.material.opacity = Math.min(1, 3 * (1 - k));
      const pop = k < 0.12 ? 1 + (d.crit ? 0.55 : 0.3) * (1 - k / 0.12) : 1;
      d.sprite.scale.set(d.baseScale * (256 / 160) * pop, d.baseScale * pop, 1);
    }
    // sparks
    for (let i = sparkBursts.length - 1; i >= 0; i--) {
      const b = sparkBursts[i];
      b.age += dt;
      const k = b.age / b.life;
      if (k >= 1) {
        root.remove(b.inst); b.inst.dispose?.(); b.mat.dispose();
        sparkBursts.splice(i, 1);
        continue;
      }
      b.parts.forEach((s, j) => {
        s.vy -= 8 * dt;
        s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(s.x, s.y, s.z);
        const sc = s.s * (1 - k);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        b.inst.setMatrixAt(j, dummy.matrix);
      });
      b.inst.instanceMatrix.needsUpdate = true;
      b.mat.opacity = 1 - k;
    }
    // shards
    for (let i = shardBursts.length - 1; i >= 0; i--) {
      const b = shardBursts[i];
      b.age += dt;
      const k = b.age / b.life;
      if (k >= 1) {
        root.remove(b.inst); b.inst.dispose?.(); b.mat.dispose();
        shardBursts.splice(i, 1);
        continue;
      }
      b.parts.forEach((s, j) => {
        const lt = Math.max(0, b.age - s.delay);
        s.vy -= 1.6 * dt;
        s.x += s.vx * dt; s.y += s.vy * dt + dt * 0.6; s.z += s.vz * dt;
        s.vx *= 1 - dt * 0.8; s.vz *= 1 - dt * 0.8;
        s.rx += s.wx * dt; s.ry += s.wy * dt; s.rz += s.wz * dt;
        const shrink = clamp(1 - Math.max(0, k - 0.35) / 0.65, 0, 1);
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(s.rx, s.ry, s.rz);
        const sc = calm ? s.s * (1 - k) : s.s * shrink * (lt > 0 ? 1 : 0.001);
        dummy.scale.set(sc, sc * 0.35, sc);
        dummy.updateMatrix();
        b.inst.setMatrixAt(j, dummy.matrix);
      });
      b.inst.instanceMatrix.needsUpdate = true;
      b.mat.opacity = 1 - k * k;
    }
    // rewards float up
    for (const r of rewards) {
      if (!r.active) continue;
      r.age += dt;
      const k = r.age / r.life;
      if (k >= 1) { r.active = false; r.sprite.visible = false; continue; }
      r.sprite.position.y = r.baseY + (1 - Math.pow(1 - k, 2)) * 1.1;
      r.material.opacity = k < 0.1 ? k / 0.1 : k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1;
    }
    // warnings
    for (const w of warns) {
      if (w.state === 'idle') continue;
      w.t += dt;
      const u = w.mat.uniforms;
      u.uTime.value = time;
      if (w.state === 'charge') {
        if (w.auto) u.uProgress.value = clamp(w.t / w.duration, 0, 1);
      } else if (w.state === 'land') {
        u.uFlash.value = Math.max(0, 1 - w.t / 0.12) * 0.9;
        u.uAlpha.value = w.t < 0.12 ? 1 : Math.max(0, 1 - (w.t - 0.12) / 0.25);
        if (w.t > 0.37) { w.state = 'idle'; w.mesh.visible = false; }
      } else if (w.state === 'cancel') {
        u.uAlpha.value = Math.max(0, 1 - w.t / 0.2);
        if (w.t > 0.2) { w.state = 'idle'; w.mesh.visible = false; }
      }
    }
  }

  function clear() {
    for (const a of arcs) { a.active = false; a.mesh.visible = false; }
    for (const h of ribbons) for (const r of h) { r.samples.length = 0; r.active = false; r.mesh.visible = false; }
    for (const t of titles) { t.active = false; t.sprite.visible = false; }
    for (const d of numbers) { d.active = false; d.sprite.visible = false; }
    for (const r of rewards) { r.active = false; r.sprite.visible = false; }
    for (const b of shardBursts) { root.remove(b.inst); b.inst.dispose?.(); b.mat.dispose(); }
    shardBursts.length = 0;
    for (const b of sparkBursts) { root.remove(b.inst); b.inst.dispose?.(); b.mat.dispose(); }
    sparkBursts.length = 0;
    for (const w of warns) { w.state = 'idle'; w.mesh.visible = false; }
  }

  function dispose() {
    clear();
    for (const t of [...titles, ...numbers, ...rewards]) t.dispose?.();
    for (const a of arcs) a.mesh.geometry.dispose();
    scene.remove(root);
    for (const d of disposables) d.dispose?.();
  }

  return {
    ok: true, root, slash, trailSample, trailEnd, skillName, damage, shatter, sparks, reward, warning,
    update, clear, dispose,
    stats: () => ({
      arcs: arcs.filter((a) => a.active).length,
      numbers: numbers.filter((d) => d.active).length,
      titles: titles.filter((t) => t.active).length,
      shards: shardBursts.length,
      warnings: warns.filter((w) => w.state !== 'idle').length,
    }),
  };
}

export default createCombatVfx;
