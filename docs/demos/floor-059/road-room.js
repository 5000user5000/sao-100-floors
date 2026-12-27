// The wind-worn road: from Danac's north-east gate between yardangs to the foot of the Windspine Spire. Course, rocks, huts and
// wolves in road-rules.js, the wolves' senses in wolf-rules.js. One hides and waits for the gusts; there is no fight. North is −z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createInteractTargets } from '../../shared/interact/target.js';
import { createStatusHud } from '../../shared/status-hud/status-hud.js';
import { createSharedSfx } from '../../shared/audio/sfx-player.js';
import { PBR_BASE, loadPbrSet } from './danac-assets.js';
import { Batch } from './danac-batch.js';
import { createMusic } from './danac-music.js';
import { createDanacSky } from './danac-sky.js';
import { buildHorizon, landHeight, SPIRE } from './danac-horizon.js';
import { box, createWalker } from './danac-walker.js';
import { ROAD, ROCKS, WIND, createRoad, gustAt, hutRects, onRoad, roadSafe, rockRects } from './road-rules.js';
import { createWolves } from './wolf-pack.js';

const $ = (id) => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const STONE = 0xc9c3b6, DARK = 0x333c46, SLATE = 0x868f97, BRASS = 0xb08a4a, AREA = { x0: 122, x1: 352, z0: -322, z1: -8 };
const NOTES = [
  { at: [146, -78], name: '看路碑：出征道', text: '「往風脊迷宮塔。風從西南西來，你往東北走，氣味永遠跑在你前面。」' },
  { at: [207, -119], name: '看斥候刻痕', text: '「陣風起時跑，風停時走。風大，狼聽不見腳步；但也聞得更遠，別站在牠的上風處。」' },
  { at: [254, -205], name: '看斥候刻痕', text: '「剩最後一隻，在塔門前打轉。等牠走到岩脊後面再過去。」' }
];
/** Ground: level from the gate to the spire along the road, the hills of danac-horizon.js beyond it. */
export function roadHeight(x, z) {
  const { d, at } = onRoad(x, z), level = -7.9 * ease(0.1, 0.95, at) + 0.5 * Math.sin(x * 0.09) * Math.cos(z * 0.08) * ease(3, 14, d) * ease(0, 0.06, at);
  return level + (landHeight(x, z, () => 0) - level) * ease(ROAD.half + 5, ROAD.half + 48, d) + 3.2 * ease(ROAD.half - 3, ROAD.half + 8, d) * ease(ROAD.half + 48, ROAD.half + 20, d);
}

export async function startRoad(canvas) {
  const touch = matchMedia('(pointer: coarse)').matches, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2)); renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.15, 2600);
  scene.background = new THREE.Color(0xa9bccb); scene.fog = new THREE.FogExp2(0xa9bccb, 0.002);
  const hemi = new THREE.HemisphereLight(0xb7c6d6, 0x4a4f55, 1), sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sun.position.set(-60, 50, 40); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 10, far: 420 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
  scene.add(hemi, sun, sun.target);
  let sky = null; const mood = 'gust';
  createDanacSky({ renderer, scene, camera, sun, hemi, look: mood, quality: new URLSearchParams(location.search).get('sky') || 'auto' })
    .then((s) => { s.setLook(mood); sky = s; scene.background = null; }).catch((error) => console.warn('共用天空未載入，沿用單色背景', error));
  // The far land is drawn coarsely; under the fine ground it is let down
  buildHorizon(scene, { carve: (x, z) => 26 * ease(0, 45, Math.min(x - AREA.x0, AREA.x1 - x, z - AREA.z0, AREA.z1 - z)) });

  const textures = new THREE.TextureLoader(), set = (n) => loadPbrSet(textures, n), iron = set('dark_iron'), rockMaps = set('castle_stone');
  // ── Ground ──────────────────────────────────────────────────────────
  {
    const step = 2.5, nx = Math.round((AREA.x1 - AREA.x0) / step), nz = Math.round((AREA.z1 - AREA.z0) / step), p = [], c = [], uv = [], index = [];
    const grass = new THREE.Color(0x4c6b3c), dry = new THREE.Color(0x8a8352), dirt = new THREE.Color(0x8d7d63), pave = new THREE.Color(0xa39a88), high = new THREE.Color(0x59616a), tint = new THREE.Color();
    for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) {
      const x = AREA.x0 + i * step, z = AREA.z0 + k * step, { d } = onRoad(x, z), n = 0.5 * Math.sin(x * 0.31 + z * 0.17) * Math.cos(z * 0.23 - x * 0.11) + 0.35 * Math.sin(x * 0.083 - z * 0.061 + 2) + 0.35 * Math.sin(x * 0.71 + 1.3 * Math.sin(z * 0.4)) * Math.cos(z * 0.59 + x * 0.2), edge = Math.min(i, k, nx - i, nz - k);
      p.push(x, roadHeight(x, z) - (edge < 1 ? 9 : 0), z); uv.push(x / 4, z / 4);
      tint.copy(grass).lerp(dry, clamp(0.4 + 0.45 * n, 0, 1)).lerp(dirt, ease(8 + 3 * n, 3.4, d)).lerp(pave, 0.7 * ease(3.6, 2, d)).lerp(high, 0.35 * ease(ROAD.half + 2, ROAD.half + 24, d) * (0.5 + 0.5 * n)); c.push(tint.r, tint.g, tint.b);
      if (i < nx && k < nz) { const a = k * (nx + 1) + i; index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
    const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, normalMap: set('cobble').normalMap, normalScale: new THREE.Vector2(0.5, 0.5) })); ground.receiveShadow = true; scene.add(ground);
  }
  // ── Yardangs: blunt towards the wind, drawn out behind, with layers that stand out ──
  {
    const parts = ROCKS.map((r) => {
      const L = 26, A = 20, p = [], c = [], uv = [], index = [], tint = new THREE.Color(), y0 = Math.min(...[-0.5, 0, 0.5].map((s) => roadHeight(r.x + WIND.x * r.long * s, r.z + WIND.z * r.long * s))) - 0.6;
      for (let i = 0; i <= L; i++) for (let k = 0; k <= A; k++) {
        const u = i / L, a = Math.PI * k / A, body = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.55)), 0.62) || 0, h = r.high * body * (1 - 0.35 * u) * (1 + 0.1 * Math.sin(u * 17 + r.seed * 40)), up = Math.pow(Math.sin(a), 0.62), y = h * up;
        const layer = 1 + 0.2 * Math.max(-0.4, Math.sin(y * 5.4 + r.seed * 9 + u * 2)) + 0.07 * Math.sin(u * 31 + y * 3 + r.seed * 50), half = (r.wide / 2) * body * (1 - 0.42 * u) * layer * (y < 0.9 ? 0.86 : 1), side = -Math.cos(a) * half, along = (u - 0.5) * r.long * 1.04;
        p.push(r.x + WIND.x * along - WIND.z * side, y0 + (y + 0.6 * up), r.z + WIND.z * along + WIND.x * side); uv.push(along / 3.4, (a * r.wide) / 3.4);
        const s = 0.5 + 0.5 * Math.sin(y * 5.4 + r.seed * 9 + u * 2), mud = ease(1.1, 0, y); tint.setRGB(0.27 + 0.15 * s, 0.215 + 0.125 * s, 0.155 + 0.1 * s).multiplyScalar(0.85 + 0.3 * r.seed); tint.r *= 1 - 0.35 * mud; tint.b *= 1 - 0.4 * mud; c.push(tint.r, tint.g, tint.b);
        if (i < L && k < A) { const q = i * (A + 1) + k; index.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); return g;
    });
    const rocks = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, normalMap: rockMaps.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), side: THREE.DoubleSide })); rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);
  }
  // ── Grass that bows in the wind ─────────────────────────────────────
  const time = { value: 0 }, force = { value: 0.35 };
  {
    const blade = new THREE.PlaneGeometry(0.06, 0.55, 1, 2).translate(0, 0.31, 0), tuft = mergeGeometries([0, 1, 2, 3, 4].map((i) => blade.clone().rotateX(0.2 * Math.sin(i * 5)).rotateY(i * 0.8).translate(0.14 * Math.sin(i * 2.4), 0, 0.14 * Math.cos(i * 2.4)))), COUNT = touch ? 7000 : 15000;
    const cloth = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
    cloth.onBeforeCompile = (s) => { s.uniforms.wt = time; s.uniforms.wf = force; s.vertexShader = 'uniform float wt, wf;\n' + s.vertexShader.replace('#include <project_vertex>', `vec4 at = instanceMatrix * vec4(transformed, 1.); float q = transformed.y * transformed.y * (.35 + 1.9 * wf) * (.8 + .5 * sin(wt * (3. + 5. * wf) - dot(at.xz, vec2(${WIND.x.toFixed(3)}, ${WIND.z.toFixed(3)})) * .35)); at.xz += vec2(${WIND.x.toFixed(3)}, ${WIND.z.toFixed(3)}) * q; at.y -= q * .35; vec4 mvPosition = viewMatrix * modelMatrix * at; gl_Position = projectionMatrix * mvPosition;`); };
    const field = new THREE.InstancedMesh(tuft, cloth, COUNT), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), tint = new THREE.Color(); let n = 0, s = 12345; const roll = () => (s = (s * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < COUNT * 5 && n < COUNT; i++) { const x = AREA.x0 + 20 + roll() * 190, z = -290 + roll() * 250, d = onRoad(x, z).d; if (d < 3.4 + roll() * 3 || d > ROAD.half + 14 || roadSafe(x, z)) continue; const k = 0.7 + 0.9 * roll(); M.compose(V(x, roadHeight(x, z) - 0.03, z), Q.setFromAxisAngle(V(0, 1, 0), roll() * 6.3), V(k, k, k)); field.setMatrixAt(n, M); field.setColorAt(n++, tint.setHSL(0.17 + 0.1 * roll(), 0.34, 0.24 + 0.14 * roll())); }
    field.count = n; field.frustumCulled = false; field.receiveShadow = true; scene.add(field);
  }

  // ── Built things: gate, huts, way marks, the door of the spire ──────
  const own = (maps, tile, more, extra) => ({ material: new THREE.MeshStandardMaterial({ ...maps, vertexColors: true, ...more }), tile: [tile, tile], ...extra });
  const b = new Batch({ stone: own(rockMaps, 3.6, { roughness: 0.92 }), steel: own({ normalMap: iron.normalMap, roughnessMap: iron.roughnessMap }, 1.8, { metalness: 0.5, roughness: 0.85 }), wood: own(set('oak_wood'), 1.6, { roughness: 0.8 }), lamp: { material: new THREE.MeshStandardMaterial({ color: 0x20140a, emissive: 0xffb866, emissiveIntensity: 2.4, vertexColors: true }), tile: [1, 1], cast: false } });
  const ALL = { skip: '' }, boxes = [], Y = roadHeight, rects = (list, y, h) => { for (const r of list) boxes.push(box((r.x0 + r.x1) / 2, y + h / 2, (r.z0 + r.z1) / 2, r.x1 - r.x0, h, r.z1 - r.z0)); };
  for (const r of ROCKS) if (onRoad(r.x, r.z).d < ROAD.half + 12) rects(rockRects(r), Y(r.x, r.z) - 2, r.high + 2);
  // Danac's wall and its north-east gate
  b.place(134, 0, 0); b.box('stone', 0xe6d3b0, 0, 4.6, -62, 3.6, 9.2, 31, ALL); b.box('stone', 0xe6d3b0, 0, 4.6, -97, 3.6, 9.2, 17, ALL); b.box('stone', 0xe6d3b0, 0, 8.4, -83, 3.6, 3.4, 12, ALL); boxes.push(box(134, 5, -80, 3.6, 12, 60));
  for (let z = -103; z < -48; z += 2.5) for (const x of [-1.55, 1.55]) b.box('stone', 0xe6d3b0, x, 10.7, z, 0.9, 1.35, 1.3); b.box('stone', 0xe6d3b0, 0, 9.8, -76, 4.2, 0.5, 58, ALL);
  for (const z of [-76.4, -89.6]) { b.box('stone', 0xd8c6a4, 0.4, 6.4, z, 5.6, 12.8, 3.4, ALL); b.box('stone', SLATE, 0.4, 13, z, 6.2, 0.5, 4, ALL); b.box('lamp', 0xffffff, 3.4, 4, z, 0.3, 0.5, 0.3, ALL); boxes.push(box(134.4, 6, z, 5.6, 14, 3.4)); }
  b.box('wood', 0x8a6a48, 1.75, 3.3, -83, 0.4, 6.7, 9.8, ALL); for (const y of [1.2, 3.4, 5.6]) b.box('steel', DARK, 1.98, y, -83, 0.14, 0.3, 9.8, ALL);
  for (const h of ROAD.huts) { // a hut of rough stone, open to the south, with bars that keep a wolf out
    const y = Y(h.x, h.z); b.place(h.x, y, h.z); for (const r of hutRects(h)) b.box('stone', 0xb3aa98, (r.x0 + r.x1) / 2 - h.x, 1, (r.z0 + r.z1) / 2 - h.z, r.x1 - r.x0, 2.9, r.z1 - r.z0, ALL); rects(hutRects(h), y - 1, 3.4);
    b.box('stone', SLATE, 0, 2.62, 0, 5.4, 0.34, 4.4, ALL); boxes.push(box(h.x, y + 2.6, h.z, 5.4, 0.34, 4.4)); for (const x of [-1.2, 0, 1.2]) b.box('steel', BRASS, x, 1.2, h.open * 1.75, 0.09, 2.5, 0.09); b.box('lamp', 0xffffff, 1.7, 1.9, -h.open * 1.3, 0.2, 0.3, 0.2, ALL); b.box('wood', 0x8a6a48, -1.3, 0.35, -h.open * 0.9, 1, 0.12, 1.4, ALL);
  }
  for (let i = 0; i < 13; i++) { const k = (i + 0.5) / 13 * (ROAD.path.length - 1), a = ROAD.path[Math.floor(k)], c = ROAD.path[Math.floor(k) + 1], f = k % 1, L = Math.hypot(c[0] - a[0], c[1] - a[1]), s = i % 2 ? 2.9 : -2.9, x = a[0] + (c[0] - a[0]) * f - (c[1] - a[1]) / L * s, z = a[1] + (c[1] - a[1]) * f + (c[0] - a[0]) / L * s; b.place(x, Y(x, z), z, i); b.box('stone', STONE, 0, 0.5, 0, 0.42, 1.2, 0.42, ALL); b.box('lamp', 0xffffff, 0, 1.25, 0, 0.26, 0.3, 0.26, ALL); b.box('stone', SLATE, 0, 1.46, 0, 0.5, 0.12, 0.5, ALL); }
  for (const [i, n] of NOTES.entries()) { const [x, z] = n.at; b.place(x, Y(x, z), z, i ? 0.3 : 0.9); b.box('stone', STONE, 0, 0.8, 0, 1.1, 1.8, 0.24, ALL); b.box('stone', SLATE, 0, 1.75, 0, 1.3, 0.16, 0.4, ALL); for (let k = 0; k < 4; k++) b.box('steel', DARK, 0, 1.35 - k * 0.22, 0, 0.7, 0.05, 0.27, ALL); boxes.push(box(x, Y(x, z) + 1, z, 0.9, 2, 0.5)); }
  { // the door in the foot of the spire
    const [x, z] = ROAD.door, y = Y(x, z), a = Math.atan2(x - SPIRE.x, z - SPIRE.z); b.place(x, y, z, a);
    for (const s of [-1, 1]) { b.box('stone', 0xa9a294, s * 4.3, 5, -2, 3, 12, 6, ALL); b.box('steel', DARK, s * 2.7, 3.4, 0.4, 0.3, 7, 0.3, ALL); b.box('lamp', 0xffffff, s * 4.3, 3.6, 1.15, 0.5, 0.8, 0.3, ALL); }
    b.box('stone', 0xa9a294, 0, 9.4, -2, 5.8, 3.4, 6, ALL); b.box('stone', SLATE, 0, 11.3, -2, 12, 0.5, 6.8, ALL); b.box('steel', 0x4b5661, 0, 3.6, -0.6, 5.6, 8.2, 0.5, ALL); for (const h of [1.4, 4, 6.4]) b.box('steel', BRASS, 0, h, -0.3, 5.6, 0.24, 0.1, ALL);
    for (let i = -1; i <= 1; i++) { const c = Math.cos(a), q = Math.sin(a); boxes.push(box(x + i * 4 * c - 2 * q, y + 5, z - i * 4 * q - 2 * c, 4.4, 14, 4.4)); }
  }
  scene.add(b.meshes());
  const glow = [V(134 + 5, 3.8, -83), V(ROAD.door[0] - 2, -3.5, ROAD.door[1] + 2.5), ...ROAD.huts.map((h) => V(h.x + 1, Y(h.x, h.z) + 1.7, h.z))].map((at, i) => { const l = new THREE.PointLight(0xffc888, i < 2 ? 40 : 9, i < 2 ? 18 : 7, 1.7); l.position.copy(at); scene.add(l); return l; });

  // Streaks of dust, and hawks that hang in the wind above the road
  const dust = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.03), new THREE.MeshBasicMaterial({ color: 0xf4ead2, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }), 220), O = new THREE.Object3D(); dust.frustumCulled = false; scene.add(dust);
  const motes = Array.from({ length: 220 }, () => [Math.random(), Math.random(), 0.2 + 3.4 * Math.random() ** 1.6, 8 + 9 * Math.random()]);
  const feather = new THREE.MeshStandardMaterial({ color: 0x454e58, roughness: 0.8, side: THREE.DoubleSide }), wing = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.28, 0, 0, -0.26, 1, 0.12, -0.12, 0, 0, 0.28, 1, 0.12, -0.12, 1.75, 0, -0.42], 3)); wing.computeVertexNormals();
  const hawks = [[196, -150], [262, -214], [230, -188]].map(([x, z], i) => { const g = new THREE.Group(), wings = [1, -1].map((s) => { const w = new THREE.Mesh(wing, feather); w.scale.x = s; g.add(w); return w; }), body = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.1, 6).rotateX(Math.PI / 2), feather); g.add(body); scene.add(g); return { g, wings, x, z, i }; });

  // ── Play ────────────────────────────────────────────────────────────
  let mode = 'menu', message = '', left = 0, audio = null, noise = null, sound = true, held = false, trip = null, t = 0, leap = null, caught = 0, met = false, was = 'calm', far = 0;
  const say = (text, seconds = 4) => { message = text; left = seconds; };
  const sfx = createSharedSfx({ map: { gate: { file: '../boss_gate_open.ogg', gain: 0.5 }, alarm: { file: '../ui_alert.ogg', gain: 0.6 } }, getContext: () => audio, isEnabled: () => sound }), music = createMusic(['plateau']);
  function wake() { if (audio) return; try { audio = new AudioContext(); sfx.preload(); const buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate), d = buffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = audio.createBufferSource(), f = audio.createBiquadFilter(); noise = audio.createGain(); s.buffer = buffer; s.loop = true; f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 0.6; noise.gain.value = 0; s.connect(f).connect(noise).connect(audio.destination); s.start(); } catch { audio = null; } }
  const targets = createInteractTargets({ range: 2.8, blocked: () => mode !== 'play' || !!trip }), use = () => { const id = targets.current?.id; if (id) targets.dispatch({ id: 'world.interact', target: id }); };
  const floors = [{ x0: 136.5, x1: 316, z0: -262, z1: -52, y: 0, at: Y, has: (x, z) => onRoad(x, z).d < ROAD.half }];
  const walker = createWalker({ canvas, camera, scene, stick: $('stick'), boxes, floors, push: 0, windAt: () => ({ x: WIND.x, z: WIND.z, power: 0 }), active: () => mode === 'play' && !trip, onUse: use }), { p } = walker;
  const pack = createRoad(); let wolves = null, refuge = ROAD.path[0];
  createWolves({ scene, count: ROAD.wolves.length, ground: Y, on: () => (sound && mode === 'play' ? audio : null) }).then((w) => { wolves = w; }).catch((error) => console.warn('鐵骨狼模型未載入，幹道上沒有狼', error));
  const leave = (url) => { sfx.play('gate'); trip = { url, k: 0 }; };
  const near = (x, z) => Math.hypot(p.x - x, p.z - z), candidates = () => [
    { id: 'town', distance: near(136.6, -83), range: 3.2, prompt: '進東北門，回丹納克', use: () => leave('./index.html?spot=northeast') },
    { id: 'spire', distance: near(...ROAD.door), range: 3.6, prompt: '進入風脊迷宮塔', use: () => leave('./spire.html') },
    ...NOTES.map((n, i) => ({ id: `note${i}`, distance: near(...n.at), prompt: n.name, use: () => say(n.text, 9) }))
  ];
  const hud = createStatusHud({ name: 'floor-059-road', foldAfter: 1e9 }), menu = $('menu');
  function show(title, text, button) { mode = 'menu'; walker.drop(); if (document.pointerLockElement) document.exitPointerLock(); $('menu-title').textContent = title; $('menu-text').textContent = text; $('go').textContent = button; if (!menu.open) menu.showModal(); $('go').focus(); document.body.dataset.mode = mode; }
  const pause = () => { if (mode === 'play' && !trip) music.setIntensity(0.4), show('暫停', '狼也會停下來等你。', '繼續'); };
  function enter() { wake(); music.unlock(); if (!music.activeId) music.play('plateau'); music.setIntensity(1); held = false; if (menu.open) menu.close(); mode = 'play'; document.body.dataset.mode = mode; canvas.focus(); if (!touch) try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* drag to look */ } }
  $('go').addEventListener('click', enter); menu.addEventListener('cancel', (e) => { e.preventDefault(); enter(); }); $('pause').addEventListener('click', pause); $('use').addEventListener('click', use);
  $('sound').addEventListener('click', () => { sound = !sound; music.setMuted(!sound); $('sound').textContent = sound ? '聲音：開' : '聲音：關'; $('sound').setAttribute('aria-pressed', sound); });
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas) held = true; else if (held) { held = false; pause(); } });
  addEventListener('keydown', (e) => { if (e.code === 'KeyP') pause(); }); addEventListener('blur', pause);
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

  function step(dt, way) {
    if (mode === 'play') t += dt; time.value += dt; left = Math.max(0, left - dt);
    if (trip) { const before = trip.k; trip.k += dt / 0.9; $('fade').style.opacity = trip.url ? Math.min(1, trip.k * 2) : Math.max(0, 1.4 - Math.abs(trip.k - 0.5) * 3.2);
      if (before < 0.5 && trip.k >= 0.5) { if (trip.url) { location.href = trip.url; trip.url = ''; trip.k = 0.5; mode = 'gone'; return; } pack.reset(); leap = null; const y = Y(...refuge); walker.put(refuge[0], y, refuge[1], walker.yaw); }
      if (trip.k >= 1) { trip = null; $('fade').style.opacity = 0; } }
    walker.step(dt, way);
    const wind = gustAt(pack.time), safe = roadSafe(p.x, p.z), at = onRoad(p.x, p.z).at; far = Math.max(far, at);
    if (mode === 'play' && !trip && wolves) {
      if (safe) refuge = [p.x, p.z];
      const e = pack.update(dt, { x: p.x, z: p.z, speed: Math.hypot(p.vx, p.vz) });
      if (e === 'hunt') { sfx.play('alarm'); say(met ? '被狼發現了！快躲進石屋。' : '鐵骨狼發現你了！牠比你跑得快，躲進有黃銅柵的石屋，狼鑽不進去。', 4); met = true; }
      if (e === 'caught') { caught++; leap = pack.wolves.filter((w) => w.state === 'hunt').sort((a, c) => near(a.x, a.z) - near(c.x, c.z))[0]; wolves.voice('growl', 0.7); say('被鐵骨狼撲倒！你掙脫後退回上一處避風的地方。', 5); trip = { k: 0 }; walker.drop(); }
      if (wind.phase === 'blow' && was !== 'blow' && left === 0) say('陣風來了！風聲蓋過腳步，趁現在跑。', 2.5);
    }
    was = wind.phase; wolves?.update(dt, pack.wolves, p, trip ? leap : null); force.value += (wind.power - force.value) * Math.min(1, dt * 2.5);
    motes.forEach((m, i) => { m[0] = (m[0] + m[3] * (0.35 + force.value) * dt / 60) % 1; const a = (m[0] - 0.5) * 60, s = (m[1] - 0.5) * 50, x = p.x + WIND.x * a - WIND.z * s, z = p.z + WIND.z * a + WIND.x * s; O.position.set(x, Y(x, z) + m[2], z); O.rotation.set(0, Math.atan2(-WIND.z, WIND.x), 0); O.scale.set(0.5 + 2.6 * force.value, 1, 1); O.updateMatrix(); dust.setMatrixAt(i, O.matrix); }); dust.instanceMatrix.needsUpdate = true; dust.material.opacity = 0.12 + 0.36 * force.value;
    for (const h of hawks) { const a = time.value * 0.16 + h.i * 2.1, r = 17 + 5 * h.i, dip = 6 * force.value; h.g.position.set(h.x + Math.cos(a) * r, 21 + 4 * h.i - dip, h.z + Math.sin(a) * r); h.g.rotation.set(0, -a, 0.35); h.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (0.12 + 0.3 * Math.max(0, Math.sin(time.value * 5 + h.i)) * (1 - force.value)); }); }
    if (noise) noise.gain.setTargetAtTime(sound && mode === 'play' ? (safe ? 0.05 : 0.07 + 0.3 * force.value) : 0, audio.currentTime, 0.25);
    const target = targets.update(candidates()); $('prompt').hidden = $('use').hidden = !target; if (target) { $('prompt').textContent = `F・${target.prompt}`; $('use').textContent = target.prompt; }
    const chase = pack.wolves.some((w) => w.state === 'hunt'), wary = pack.wolves.some((w) => w.state === 'listen'), N = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
    $('facing').textContent = `面向${N[((Math.round(-walker.yaw / (Math.PI / 4)) % 8) + 8) % 8]}`;
    hud.render({ place: '風蝕幹道・往風脊迷宮塔', message: left > 0 ? message : '', ready: true, status: '',
      objective: mode !== 'play' ? '' : chase ? '狼追來了，躲進石屋！' : wary ? '有狼起疑了，停下來或離開牠的視線' : safe && at < 0.9 && at > 0.05 ? '石屋：狼進不來，也聞不到你' : at > 0.93 ? '走進塔門' : `沿路往東北走到迷宮塔（${Math.round(at * 100)}%）　${wind.phase === 'blow' ? '陣風：可以跑' : wind.phase === 'warn' ? '風起了……' : '風小：用走的'}`,
      hints: mode === 'play' && !touch ? ['WASD 移動　Shift 奔跑　滑鼠轉視角', 'F 互動　P 暫停', '風往東北東吹：狼在你前方時，聞得到你'] : [] });
  }
  const back = new URLSearchParams(location.search).get('from') === 'spire';
  if (back) { const [x, z] = [ROAD.door[0] - 2.2, ROAD.door[1] + 2.6]; walker.put(x, Y(x, z), z, 0.85); refuge = [x, z]; } else walker.put(143, Y(143, -82), -82, -Math.PI / 2);
  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame); const dt = Math.min(0.05, clock.getDelta()); step(dt);
    if (sky) sky.update(dt); sun.target.position.set(Math.round(p.x / 8) * 8, -4, Math.round(p.z / 8) * 8);
    renderer.render(scene, camera);
  }
  const room = { renderer, scene, camera, walker, pack, step, use, enter, sun, get t() { return t; }, get wolves() { return wolves; }, get caught() { return caught; }, get trip() { return trip; }, get mode() { return mode; }, get sky() { return sky; } };
  show('風蝕幹道', '從丹納克東北門到風脊迷宮塔的路上，有鐵骨狼出沒。牠們順著風聞味道，也聽得見奔跑。陣風起時跑，風停時走；被追就躲進有黃銅柵的石屋。', back ? '走出迷宮塔' : '出征');
  frame();
  return room;
}
