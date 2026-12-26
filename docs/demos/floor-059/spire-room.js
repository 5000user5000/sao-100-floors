// The Windspine Spire. Before level 1: the patrol way of the ironwolves (wolf-rules.js), where one hides. Level 1: the hall of arches, where the wind is read. Level 2: pipes and louvres, where it is turned. Levels
// 3 and 4 are built in spire-high.js. Rules in spire-rules.js. North is −z. Level 1 lies at y = 0, level 2 at y = UP, joined by a
// lift; levels 3 and 4 lie at Y3 and Y4 and are reached through doors, behind which one climbs the stairs inside the tower.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { createInteractTargets } from '../../shared/interact/target.js';
import { createStatusHud } from '../../shared/status-hud/status-hud.js';
import { createSharedSfx } from '../../shared/audio/sfx-player.js';
import { PBR_BASE, loadPbrSet } from './danac-assets.js';
import { Batch } from './danac-batch.js';
import { createMusic } from './danac-music.js';
import { createDanacSky } from './danac-sky.js';
import { buildHorizon, SPIRE } from './danac-horizon.js';
import { box, createWalker } from './danac-walker.js';
import { WAY, createWay, wayCell, wayWalls, wayWind } from './wolf-rules.js';
import { createWolves } from './wolf-pack.js';
import { REAL, Y3, Y4, buildBridges, buildLift } from './spire-high.js';
import { BRIDGES, COMPASS, DRAG, DUCTS, HALL, LIFT, PUSH, SWING, bridgeWind, createDucts, createLift, createRope, createSwing, createHall, gust, platformAt, source, windAt } from './spire-rules.js';

const UP = 20, GALLERY = UP + 6, TOP = UP + 13, V = (x, y, z) => new THREE.Vector3(x, y, z), $ = (id) => document.getElementById(id), clamp = THREE.MathUtils.clamp;
const STONE = 0xc9c3b6, PALE = 0xe2dccd, SLATE = 0x868f97, STEEL = 0x5a6673, DARK = 0x333c46, BRASS = 0xb08a4a;
// The pipes on the south wall of level 2: places of the junctions, x and height above the floor
const NODE = { W: [-20.5, 13.5], J1: [-12, 13.5], J2: [0, 13.5], J4: [12, 13.5], E: [20.5, 13.5], J3: [-9, 8], J5: [9, 8], T1: [-15.5, 3.6], VL: [-4, 3.6], VR: [4, 3.6], T2: [15.5, 3.6] };
// Numbered as one reads them when facing that wall: upper row, then lower row, from the left
const MARK = { J4: ['1', '#5fa8d8'], J2: ['2', '#e8c34a'], J1: ['3', '#e2725b'], J5: ['4', '#b58ad6'], J3: ['5', '#6fb96a'] };
const turns = (lever) => [...DUCTS.levers[lever]].sort((a, b) => MARK[a][0] - MARK[b][0]); // louvres of a lever, in that order
const VENTS = { lanes: [{ x: -4, z: 11, dx: 0, dz: -1, long: 27, wide: 5 }, { x: 4, z: 11, dx: 0, dz: -1, long: 27, wide: 5 }], screens: [] };
const LANTERNS = [[0, 95], [0, 86], [-17, 86], [17, 86], [0, 63.5], [-17, 63.5], [17, 63.5], [-19.5, 51], [19.5, 51], [-12, 38.5], [12, 38.5]].map(([x, z]) => [x, z]); // lamps of the patrol way
const LEVERS = [[-10, UP, -3], [10, UP, -3], [-19.4, GALLERY, -12], [-19.4, GALLERY, -20]];

export async function startSpire(canvas) {
  const touch = matchMedia('(pointer: coarse)').matches, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2)); renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.15, 2600);
  scene.background = new THREE.Color(0xa9bccb); scene.fog = new THREE.FogExp2(0xa9bccb, 0.002);
  const hemi = new THREE.HemisphereLight(0xb7c6d6, 0x4a4f55, 1), sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sun.position.set(-60, 50, 40); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 420 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
  scene.add(hemi, sun, sun.target);
  const pmrem = new THREE.PMREMGenerator(renderer);
  new RGBELoader().load(`${PBR_BASE}aincrad_sky_1k.hdr`, (hdr) => { scene.environment = pmrem.fromEquirectangular(hdr).texture; hdr.dispose(); pmrem.dispose(); }, undefined, () => pmrem.dispose());
  let sky = null;
  createDanacSky({ renderer, scene, camera, sun, hemi, look: 'spring', quality: new URLSearchParams(location.search).get('sky') || 'auto' })
    .then((s) => { s.setLook('spring'); sky = s; scene.background = null; }).catch((error) => console.warn('共用天空未載入，沿用單色背景', error));
  const land = buildHorizon(scene, { y: -12, centre: SPIRE, spire: false, eye: 45 }), farLand = buildHorizon(scene, { centre: SPIRE, eye: REAL[3] }), before = new Set(scene.children);

  // ── Rooms ───────────────────────────────────────────────────────────
  const textures = new THREE.TextureLoader(), set = (n) => loadPbrSet(textures, n), iron = set('dark_iron');
  const own = (maps, tile, more, extra) => ({ material: new THREE.MeshStandardMaterial({ ...maps, vertexColors: true, ...more }), tile: [tile, tile], ...extra });
  const kit = {
    stone: own(set('castle_stone'), 3.6, { roughness: 0.92 }), floor: own(set('cobble'), 4.2, { roughness: 0.9 }, { cast: false }),
    steel: own({ normalMap: iron.normalMap, roughnessMap: iron.roughnessMap }, 1.8, { metalness: 0.5, roughness: 0.85 }), wood: own(set('oak_wood'), 1.6, { roughness: 0.8 }),
    lamp: { material: new THREE.MeshStandardMaterial({ color: 0x20140a, emissive: 0xffb866, emissiveIntensity: 2.4, vertexColors: true }), tile: [1, 1], cast: false }
  };
  let b = new Batch(kit).place(0, 0, 0); const boxes = [], floors = [], ALL = { skip: '' };
  const solid = (name, tint, x, y, z, w, h, d) => { b.box(name, tint, x, y, z, w, h, d, ALL); boxes.push(box(x, y, z, w, h, d)); };
  const floor = (x0, x1, z0, z1, y) => { const f = { x0, x1, z0, z1, y }; floors.push(f); return f; };
  /** A wall along x or z at `at`, from a to b, with openings [middle, width, height, sill]; the openings are barred, not open. */
  function wall(axis, at, a, c, y, h, holes, name = 'stone', tint = STONE, thick = 1.6) {
    const put = (from, to, y0, y1) => { if (to - from > 0.01 && y1 > y0) { const m = (from + to) / 2, L = to - from; axis === 'x' ? b.box(name, tint, at, (y0 + y1) / 2, m, thick, y1 - y0, L, ALL) : b.box(name, tint, m, (y0 + y1) / 2, at, L, y1 - y0, thick, ALL); } };
    let last = a;
    for (const [m, w, top, sill = 0, free] of [...holes].sort((p, q) => p[0] - q[0])) {
      put(last, m - w / 2, y, y + h); put(m - w / 2, m + w / 2, y + top, y + h); if (sill) put(m - w / 2, m + w / 2, y, y + sill); last = m + w / 2;
      for (const s of [-1, 1]) put(m + s * (w / 2 - 0.35) - 0.35, m + s * (w / 2 - 0.35) + 0.35, y + top - 1.1, y + top); // shoulders of the arch
      if (free) continue;
      for (let i = 1; i < w / 0.9; i++) { const u = m - w / 2 + i * 0.9; axis === 'x' ? b.box('steel', DARK, at, y + (top + sill) / 2, u, 0.1, top - sill, 0.1) : b.box('steel', DARK, u, y + (top + sill) / 2, at, 0.1, top - sill, 0.1); }
      for (const k of [0.33, 0.66]) { const hh = y + sill + (top - sill) * k; axis === 'x' ? b.box('steel', DARK, at, hh, m, 0.14, 0.14, w, ALL) : b.box('steel', DARK, m, hh, at, w, 0.14, 0.14, ALL); }
    }
    put(last, c, y, y + h);
    const parts = []; let from = a; for (const [m, w, , , free] of [...holes].sort((p, q) => p[0] - q[0])) if (free) { parts.push([from, m - w / 2]); from = m + w / 2; } parts.push([from, c]);
    for (const [p, q] of parts) boxes.push(axis === 'x' ? box(at, y + h / 2, (p + q) / 2, thick, h, q - p) : box((p + q) / 2, y + h / 2, at, q - p, h, thick));
  }

  // The patrol way: passages between blocks of masonry, windows where the wind enters, and niches too narrow for a wolf
  function buildWay() {
    const { x0, z0, z1, cell: s, height: H } = WAY, X = -x0, bright = (n) => (n % 2 ? 0xb9b2a2 : 0xaaa598);
    floor(x0, X, z0, z1, 0); floor(-2.5, 2.5, 31.5, z0 + 0.1, 0);
    for (let r = 0; r < WAY.map.length; r++) for (let c = 0; c < 14; c++) if (WAY.map[r][c] !== '#') { const x = x0 + c * s, z = z0 + r * s, e = 0.03; b.quad('floor', WAY.map[r][c] === 's' ? 0xcfc4a6 : (r + c) % 2 ? 0xa7a6a0 : 0x919494, V(x + e, 0, z + s - e), V(x + s - e, 0, z + s - e), V(x + s - e, 0, z + e), V(x + e, 0, z + e)); }
    b.box('floor', DARK, 0, -0.53, (z0 + z1) / 2, X * 2 + 4, 1, z1 - z0 + 2); b.box('floor', SLATE, 0, -0.02, 32.8, 5, 0.04, 1.7);
    wayWalls().forEach((q, n) => { const x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2, w = q.x1 - q.x0, d = q.z1 - q.z0; solid('stone', bright(n), x, H / 2, z, w, H, d); b.box('stone', SLATE, x, 0.25, z, w + 0.16, 0.5, d + 0.16); b.box('stone', PALE, x, H - 1.1, z, w + 0.2, 0.35, d + 0.2, ALL); });
    const windows = WAY.winds.map((w) => [z0 + (w.rows[0] + 1) * s, 4.6, 5.6, 1.1]); for (const k of [-1, 1]) wall('x', k * (X + 0.8), z0, z1, 0, H, windows);
    wall('z', z1 + 0.8, x0, X, 0, H, [[0, 4.6, 6]]); b.box('wood', 0x8a6a48, 0, 3, z1 + 0.45, 4.6, 6, 0.3, ALL);
    solid('stone', 0x86827a, 0, H + 0.5, (z0 + z1) / 2, X * 2 + 3.4, 1, z1 - z0 + 1.6);
    for (const w of WAY.winds) for (let c = 1; c < 14; c += 4) b.box('stone', STONE, x0 + (c + 0.5) * s, H - 0.35, z0 + (w.rows[0] + 1) * s, 0.9, 0.7, s * 2, ALL); // ribs of the vault
    // Bars before each niche: a man slips through, a wolf does not
    const bars = (x, z, w, alongX) => { const n = Math.round(w / 0.8); for (let i = 1; i < n; i++) { const u = -w / 2 + i * w / n; b.box('steel', BRASS, x + (alongX ? u : 0), 1.5, z + (alongX ? 0 : u), 0.08, 3, 0.08); } b.box('steel', BRASS, x, 3, z, alongX ? w : 0.14, 0.14, alongX ? 0.14 : w, ALL); };
    WAY.map.forEach((row, r) => [...row].forEach((c, k) => { if (c !== 's') return; const x = x0 + (k + 0.5) * s, z = z0 + (r + 0.5) * s; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (WAY.map[r + j]?.[k + i] === '.') bars(x + i * s / 2, z + j * s / 2, s, j !== 0); if (r > 0 && r < 17) { const m = WAY.map[r][k - 1] === '#' ? -1 : 1; b.box('lamp', 0xffffff, x + m * 1.5, 2.6, z, 0.12, 0.4, 0.4, ALL); } }));
    for (const [x, z] of LANTERNS) { b.box('steel', DARK, x, H - 1, z, 0.05, 2, 0.05); b.box('lamp', 0xffffff, x, H - 2.2, z, 0.34, 0.5, 0.34, ALL); b.box('steel', DARK, x, H - 1.9, z, 0.6, 0.1, 0.6, ALL); }
    for (const { at: [x, z] } of WAY.whistles) { const k = Math.sign(x); b.box('steel', STEEL, x + k * 0.5, 1.6, z, 0.5, 3.2, 0.9, ALL); b.box('wood', 0x9b3632, x + k * 0.35, 3.9, z, 0.9, 1.3, 1.3, ALL); b.box('steel', BRASS, x + k * 0.1, 4.9, z, 0.3, 0.8, 0.3, ALL); b.box('steel', BRASS, x, 1.5, z, 0.07, 1.6, 0.07); boxes.push(box(x + k * 0.5, 1.6, z, 0.5, 3.2, 0.9)); }
    for (const [x, z, y] of [[x0 + 2 * s + 0.02, 52, 1.3], [-x0 - 2 * s - 0.02, 86, 1.2], [-x0 - 2 * s - 0.02, 47, 1.4]]) for (let k = 0; k < 4; k++) b.box('steel', 0x1c1c1e, x, y, z + k * 0.3, 0.05, 1.3, 0.05, { skip: '', turn: new THREE.Matrix4().makeRotationX(0.32) }); // claws
  }

  // Level 1: 48 by 64 metres
  floor(-24, 24, -32, 32, 0); floor(-4, 4, -41, -32, 0);
  for (let i = -4; i < 4; i++) for (let k = -6; k < 6; k++) { const x = i * 6, z = k * 32 / 6, e = 0.03; b.quad('floor', (i + k) % 2 ? 0xb4b2ac : 0x9b9d9d, V(x + e, 0, z + 32 / 6 - e), V(x + 6 - e, 0, z + 32 / 6 - e), V(x + 6 - e, 0, z + e), V(x + e, 0, z + e)); }
  b.box('floor', DARK, 0, -0.53, 0, 48, 1, 64); b.box('floor', SLATE, 0, -0.5, -36.5, 9, 1, 9); boxes.push(box(0, -0.52, -4, 60, 1, 90));
  wall('x', -24.8, -33, 33, 0, 14, [[16, 9, 8.5], [0, 9, 8.5], [-17, 9, 8.5]]); wall('x', 24.8, -33, 33, 0, 14, [[16, 9, 8.5], [0, 9, 8.5], [-17, 9, 8.5]]);
  wall('z', 32.8, -24, 24, 0, 14, [[0, 5, 6.5, 0, true], [-13, 3, 11, 6], [13, 3, 11, 6]]); wall('z', -32.8, -24, 24, 0, 14, [[0, 5, 6.5, 0, true], [13, 3, 11, 6]]);
  buildWay();
  b.box('stone', 0x8f8b82, 0, 14.6, 0, 51, 1.2, 67, ALL); boxes.push(box(0, 14.6, 0, 51, 1.2, 67));
  for (const z of [-21.5, -8.6, 8, 24]) { // stone arches across the hall
    for (const s of [-1, 1]) { b.box('stone', PALE, s * 23.2, 3.5, z, 1.7, 7, 2.2, ALL); boxes.push(box(s * 23.2, 3.5, z, 1.7, 7, 2.2)); b.box('stone', STONE, s * 23.1, 0.4, z, 2.1, 0.8, 2.6, ALL); }
    for (let i = 0; i < 16; i++) { const p = Math.PI * i / 16, q = Math.PI * (i + 1) / 16, A = V(-Math.cos(p) * 23, 7 + Math.sin(p) * 6.4, z), B = V(-Math.cos(q) * 23, 7 + Math.sin(q) * 6.4, z), mid = A.clone().lerp(B, 0.5); b.box('stone', i % 2 ? PALE : STONE, mid.x, mid.y, mid.z, A.distanceTo(B) + 0.25, 1.3, 1.5, { skip: '', turn: new THREE.Matrix4().makeRotationZ(Math.atan2(B.y - A.y, B.x - A.x)) }); }
  }
  for (const [n, s] of HALL.screens.entries()) { // wind screens
    solid('stone', n % 2 ? PALE : STONE, s.x, 1.5, s.z, s.w * 2, 3, s.d * 2); b.box('stone', SLATE, s.x, 3.1, s.z, s.w * 2 + 0.3, 0.24, s.d * 2 + 0.3, ALL); b.box('stone', SLATE, s.x, 0.15, s.z, s.w * 2 + 0.4, 0.3, s.d * 2 + 0.4);
    if (n === 2 || n === 5) for (let k = 0; k < 3; k++) b.box('steel', 0x1c1c1e, s.x - s.w - 0.005, 1.3, s.z - 0.35 + k * 0.32, 0.03, 1.2, 0.05, { skip: '', turn: new THREE.Matrix4().makeRotationX(0.32) }); // claws of the ironwolves
  }
  for (let z = 30; z > -32; z -= 4) for (const s of [-1, 1]) b.box('steel', BRASS, s * 1.6, 0.005, z - 1, 0.12, 0.012, 2.4, { skip: 'y' });
  for (const [x, z] of [[-14, 27], [14, 27], [-20, 5], [18, 9], [-17, -8], [19, -26], [6, -26]]) { b.box('steel', DARK, x, 7.6, z, 0.05, 13, 0.05); b.box('lamp', 0xffffff, x, 3.6, z, 0.34, 0.5, 0.34, ALL); b.box('steel', DARK, x, 3.95, z, 0.6, 0.1, 0.6, ALL); }

  // The shaft of the first lift, from level 1 to level 2
  for (const s of [-1, 1]) solid('stone', SLATE, s * 5, 19, -37.3, 2, 38, 9); solid('stone', SLATE, 0, 19, -42, 12, 38, 1.4);
  for (const x of [-3.7, 3.7]) b.box('steel', DARK, x, 17, -41, 0.3, 34, 0.3);

  // Level 2: 44 by 44 metres, steel
  floor(-22, 22, -32, 12, UP); floor(-22, -16, -26, -2, GALLERY); floor(18, 22, -6, 8, TOP);
  for (let i = 0; i < 11; i++) for (let k = 0; k < 11; k++) { const x = -22 + i * 4, z = -32 + k * 4; b.quad('steel', (i + k) % 2 ? STEEL : 0x505b67, V(x, UP, z + 4), V(x + 4, UP, z + 4), V(x + 4, UP, z), V(x, UP, z)); }
  b.box('steel', DARK, 0, UP - 0.4, -10, 44, 0.7, 44, { skip: 'Y' }); boxes.push(box(0, UP - 0.52, -10, 47, 1, 47));
  wall('x', -22.6, -33, 13, UP, 18, [[-14, 5, 15, 9.5]], 'steel', STEEL, 1.2); wall('x', 22.6, -33, 13, UP, 18, [[-22, 5, 14, 3], [-12, 5, 14, 3], [1, 3.4, 17.2, 13, true]], 'steel', STEEL, 1.2);
  boxes.push(box(22.6, UP + 6.5, 1, 1.2, 13, 3.4)); // the wall below the door to level 3
  wall('z', 12.6, -23, 23, UP, 18, [], 'steel', 0x4a5560, 1.2); wall('z', -32.6, -23, 23, UP, 18, [[0, 5, 6.5, 0, true], [-13, 5, 14, 3], [13, 5, 14, 3]], 'steel', STEEL, 1.2);
  solid('steel', 0x3d4752, 0, UP + 18.5, -10, 47, 1, 47);
  for (let z = -28; z <= 8; z += 9) { b.box('steel', DARK, 0, UP + 17.4, z, 44, 1.2, 0.5, ALL); for (const s of [-1, 1]) { b.box('steel', DARK, s * 21.7, UP + 9, z, 0.6, 18, 0.8, ALL); } }
  for (const [x, z] of [[-10, -24], [10, -24], [-10, -6], [10, -6]]) { b.box('steel', DARK, x, UP + 15, z, 0.05, 4.6, 0.05); b.box('lamp', 0xffffff, x, UP + 12.6, z, 2.4, 0.16, 0.3, ALL); b.box('steel', DARK, x, UP + 12.8, z, 2.6, 0.24, 0.5, ALL); }
  // Galleries with rails; the gaps are closed while no lift stands there
  const rail = (x0, z0, x1, z1, y) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 1.6), alongX = Math.abs(x1 - x0) > 0.01; for (const h of [0.55, 1.05]) b.box('steel', BRASS, (x0 + x1) / 2, y + h, (z0 + z1) / 2, alongX ? L : 0.07, 0.07, alongX ? 0.07 : L, ALL); for (let i = 0; i <= n; i++) b.box('steel', DARK, x0 + (x1 - x0) * i / n, y + 0.53, z0 + (z1 - z0) * i / n, 0.07, 1.06, 0.07); boxes.push(box((x0 + x1) / 2, y + 0.7, (z0 + z1) / 2, alongX ? L : 0.1, 1.4, alongX ? 0.1 : L)); };
  b.box('steel', STEEL, -19, GALLERY - 0.15, -14, 6, 0.3, 24, ALL); rail(-16, -26, -16, -8.1, GALLERY); rail(-16, -3.9, -16, -2, GALLERY); rail(-22, -26, -16, -26, GALLERY); rail(-22, -2, -16, -2, GALLERY);
  for (const z of [-25, -14, -3]) b.box('steel', DARK, -16.3, UP + 2.9, z, 0.4, 5.8, 0.4);
  b.box('steel', STEEL, 20, TOP - 0.15, 1, 4, 0.3, 14, ALL); rail(18, -6, 18, -2.1, TOP); rail(18, 4.1, 18, 8, TOP); rail(18, -6, 22, -6, TOP); rail(18, 8, 22, 8, TOP);
  b.box('steel', DARK, 22.7, TOP + 2.05, 1, 0.5, 4.1, 3.4, ALL); boxes.push(box(22.7, TOP + 2, 1, 0.6, 4.2, 3.4)); b.box('steel', BRASS, 22.4, TOP + 1.9, 1, 0.14, 0.9, 0.9, ALL); // sealed: level 3

  for (const q of HALL.fences) rail(q.x0, q.z, q.x1, q.z, 0);

  // Pipes: open troughs on the south wall, with a stream of wind that shows where it runs
  const edges = [['W', 'J1'], ['E', 'J4'], ...Object.entries(DUCTS.to).flatMap(([n, to]) => to.map((q) => [n, q]))], streams = [], Z = 11.2;
  const streamShader = (tint) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, on: { value: 0 }, len: { value: 1 }, tint: { value: new THREE.Color(tint) } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float t, on, len; uniform vec3 tint; varying vec2 u; float h(float n) { return fract(sin(n * 91.7) * 4375.5); } void main() { float row = floor(u.y * 9.), s = fract(u.x * len / 5. - t * (1.1 + .5 * h(row)) + h(row + 3.)); float a = smoothstep(.45, 1., s) * (.35 + .65 * h(row + 7.)) + .1; gl_FragColor = vec4(tint, a * on * smoothstep(0., .1, u.y) * smoothstep(1., .9, u.y)); }' });
  for (const [from, to] of edges) {
    const A = V(NODE[from][0], UP + NODE[from][1], Z), B = V(NODE[to][0], UP + NODE[to][1], Z), L = A.distanceTo(B), m = A.clone().lerp(B, 0.5), a = Math.atan2(B.y - A.y, B.x - A.x);
    b.at.makeRotationZ(a).setPosition(m.x, m.y, Z); b.box('steel', 0x252c34, 0, 0, 0.7, L, 1.7, 0.1, ALL); for (const s of [-1, 1]) b.box('steel', STEEL, 0, s * 0.92, 0.3, L, 0.16, 0.95, ALL); b.place(0, 0, 0);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(L - 1.2, 1.5), streamShader(0xdff2ff)); mesh.rotation.set(0, Math.PI, 0); // seen from the north
    mesh.position.set(m.x, m.y, Z + 0.35); mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(B.clone().sub(A).normalize(), V(0, 0, -1).cross(B.clone().sub(A).normalize()), V(0, 0, -1))); mesh.material.uniforms.len.value = L;
    scene.add(mesh); streams.push({ from, to, mesh });
  }
  const louvres = {}, plain = (color, metalness = 0.5) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.7, normalMap: iron.normalMap });
  const label = (text, colors, size = 128) => { const c = document.createElement('canvas'); c.width = size * text.length; c.height = size; const g = c.getContext('2d'); [...text].forEach((ch, i) => { g.fillStyle = colors[i]; g.beginPath(); g.arc(size * (i + 0.5), size / 2, size * 0.46, 0, 7); g.fill(); g.fillStyle = '#14181d'; g.font = `700 ${size * 0.6}px "Noto Serif TC", "Microsoft JhengHei", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, size * (i + 0.5), size * 0.53); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false }); };
  const aim = (n) => { const [x, y] = NODE[n], [q, r] = NODE[DUCTS.to[n][ducts.at[n]]]; return Math.atan2(r - y, q - x); };
  const ducts = createDucts(), vanes = createHall();
  for (const n of Object.keys(MARK)) {
    const g = new THREE.Group(), hub = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.9, 28).rotateX(Math.PI / 2), plain(0x3a444f)), arm = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.34, 0.2), plain(0xc89a4e)), tip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.8, 4).rotateZ(-Math.PI / 2), plain(0xc89a4e)), mark = new THREE.Mesh(new THREE.CircleGeometry(0.62, 28).rotateY(Math.PI), label(MARK[n][0], [MARK[n][1]]));
    blade.position.set(0.75, 0, -0.55); tip.position.set(2, 0, -0.55); mark.position.z = -0.7; arm.add(blade, tip); arm.rotation.z = aim(n); g.add(hub, arm, mark); g.position.set(NODE[n][0], UP + NODE[n][1], Z); scene.add(g); louvres[n] = arm;
  }
  const turbines = {};
  for (const n of ['T1', 'T2']) {
    const g = new THREE.Group(), rim = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.16, 10, 36), plain(0x7d6232)), rotor = new THREE.Group();
    for (let i = 0; i < 8; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.5, 0.08), plain(0x9fabb8)); f.position.y = 0.95; f.rotation.y = 0.5; const s = new THREE.Group(); s.rotation.z = i * Math.PI / 4; s.add(f); rotor.add(s); }
    rotor.add(new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), plain(0xc89a4e))); g.add(rim, rotor); g.position.set(NODE[n][0], UP + NODE[n][1], Z - 0.4); scene.add(g); turbines[n] = { rotor, speed: 0 };
  }
  for (const n of ['VL', 'VR']) { b.box('steel', DARK, NODE[n][0], UP + NODE[n][1], Z, 4.2, 3.4, 0.9, ALL); for (let i = 0; i < 6; i++) b.box('steel', STEEL, NODE[n][0], UP + NODE[n][1] - 1.3 + i * 0.52, Z - 0.5, 3.7, 0.1, 0.4, { skip: '', turn: new THREE.Matrix4().makeRotationX(0.5) }); }
  for (const l of VENTS.lanes) for (const s of [-1, 1]) for (let z = 9; z > -16; z -= 3) b.box('steel', BRASS, l.x + s * l.wide / 2, UP + 0.005, z, 0.1, 0.012, 1.8, { skip: 'y' });
  scene.add(b.meshes());

  // ── Things that move ────────────────────────────────────────────────
  const slab = (w, d) => { const g = new THREE.Group(), top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), plain(0x66727f)), edge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.14, d + 0.1), plain(0xb08a4a)); top.position.y = -0.16; edge.position.y = -0.2; g.add(top, edge); g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); scene.add(g); return g; };
  /** gap: closed while the lift is not at the upper end. */
  const makeLift = (x0, x1, z0, z1, low, high, speed, gap) => { boxes.push(gap); const g = slab(x1 - x0, z1 - z0); g.position.set((x0 + x1) / 2, low, (z0 + z1) / 2); return { f: floor(x0, x1, z0, z1, low), g, low, high, speed, want: low, gap, top: gap.max.y, move(dt) { const d = this.want - this.f.y; this.f.y += Math.sign(d) * Math.min(Math.abs(d), dt * this.speed); g.position.y = this.f.y + 0.01; gap.max.y = Math.abs(this.f.y - high) < 0.05 ? -99 : this.top; }, near: (p) => Math.max(x0 - p.x, p.x - x1, z0 - p.z, p.z - z1, 0) + (Math.min(Math.abs(p.y - low), Math.abs(p.y - high), Math.abs(p.y - g.position.y)) > 1 ? 99 : 0) }; };
  const lifts = {
    first: makeLift(-3.6, 3.6, -41.3, -32, 0, UP, 4.2, box(0, UP + 1.5, -32.2, 5, 3, 0.2)),
    side: makeLift(-16, -12.2, -8, -4, UP, GALLERY, 2, box(-16, GALLERY + 1, -6, 0.1, 2, 4.2)),
    great: makeLift(12.2, 18, -2, 4, UP, TOP, 2.4, box(18, TOP + 1, 1, 0.1, 2, 6.2))
  };
  const bars = new Batch(kit).place(0, 0, 0); for (let i = 0; i <= 8; i++) bars.box('steel', DARK, -2.4 + i * 0.6, 3.2, 0, 0.12, 6.4, 0.12); for (const y of [0.6, 2.4, 4.2, 6]) bars.box('steel', STEEL, 0, y, 0, 5, 0.16, 0.18, ALL);
  const gate = bars.meshes(), gateBox = box(0, 3.2, -32.6, 5, 6.4, 0.4); gate.position.z = -32.6; scene.add(gate); boxes.push(gateBox);
  // One lamp over the gate for each vane that gives power
  const power = [-1, 0, 1].map((k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), new THREE.MeshStandardMaterial({ color: 0x15110b, emissive: 0xffb04a, emissiveIntensity: 0 })), seat = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.14, 20).rotateX(Math.PI / 2), plain(0x7d6232)); m.position.set(k * 1.2, 7.3, -31.8); seat.position.set(k * 1.2, 7.3, -31.95); scene.add(m, seat); return m; });
  // Louvres in the windows of the three lanes: those on the side where the wind comes in stand open
  const slate = plain(0x66727f), shutters = HALL.lanes.map((l) => ({ open: 0, slats: Array.from({ length: 7 }, (_, i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.16, 8.4), slate); o.position.set(l.x + l.dx * 0.12, 0.7 + i * 1.15, l.z); scene.add(o); return o; }) }));
  const sign = (text, color, r, x, y, z, flat, turn = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2 * text.length, r * 2), label(text, text.map(() => color))); m.position.set(x, y, z); m.rotation.set(flat ? -Math.PI / 2 : 0, turn, 0); scene.add(m); return m; };
  HALL.rows.forEach((r, i) => { for (const s of [-1, 1]) { sign([String(i + 1)], '#e8b84a', 0.9, s * 23.9, 10, r.z, false, -s * Math.PI / 2); sign([String(i + 1)], '#cbbf9f', 0.6, 0, 0.02, r.z + s * 2.4, true); } });
  const wheels = HALL.cranks.map(({ at: [x, z], row }) => {
    const g = new THREE.Group(), foot = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.6), plain(0x3a444f)), wheel = new THREE.Group(), rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.055, 8, 28), plain(0xb2402f, 0.1)); foot.position.y = 0.55; wheel.position.set(0, 1.35, 0.42); wheel.add(rim);
    for (let k = 0; k < 3; k++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 0.06), plain(0x9fabb8)); bar.rotation.z = k * Math.PI / 3; wheel.add(bar); } g.add(foot, wheel); g.position.set(x, 0, z); g.traverse((o) => { o.castShadow = true; }); scene.add(g); boxes.push(box(x, 0.8, z, 0.9, 1.6, 0.8));
    sign([String(row + 1)], '#e8b84a', 0.27, x, 0.6, z + 0.32, false); sign([String(row + 1)], '#e8b84a', 0.27, x, 0.6, z - 0.32, false, Math.PI); return wheel;
  });
  // Weather vanes: the cups below the arrow drive the gate, and turn only while the arrow points to where the wind comes from
  const arrows = HALL.vanes.map((v, i) => {
    const g = new THREE.Group(), post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.28, 1.5, 10), plain(0x3a444f)), dial = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 32), plain(0x7d6232)), arrow = new THREE.Group(), brass = plain(0xd0a35a), lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), new THREE.MeshStandardMaterial({ color: 0x15110b, emissive: 0xffb04a, emissiveIntensity: 0 }));
    const rod = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.7), brass), head = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 8).rotateX(-Math.PI / 2), brass), tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.5), brass), north = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20).rotateX(-Math.PI / 2), label('北', ['#e8e2d2']));
    post.position.y = 0.75; dial.position.y = 1.5; north.position.set(0, 1.56, -0.43); head.position.z = -1; tail.position.z = 0.75; arrow.position.y = 2.5; lamp.position.y = 2.72; arrow.add(rod, head, tail);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.2, 8), plain(0x3a444f)), cups = new THREE.Group(), shell = plain(0xb2402f, 0.2); axle.position.y = 2.1; cups.position.y = 1.98; shell.side = THREE.DoubleSide;
    for (let k = 0; k < 4; k++) { const s = new THREE.Group(), bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 6).rotateX(Math.PI / 2), brass), cup = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 8, 0, Math.PI), shell); bar.position.z = 0.3; cup.position.z = 0.66; cup.rotation.y = Math.PI / 2; s.rotation.y = k * Math.PI / 2; s.add(bar, cup); cups.add(s); }
    g.add(post, dial, north, axle, cups, arrow, lamp); g.position.set(v.at[0], 0, v.at[1]); g.traverse((o) => { o.castShadow = true; }); scene.add(g); boxes.push(box(v.at[0], 0.9, v.at[1], 0.5, 1.8, 0.5));
    arrow.rotation.y = -vanes.now[i] * Math.PI / 4; return { arrow, lamp, cups, speed: 0 };
  });
  const handles = LEVERS.map(([x, y, z], i) => { const g = new THREE.Group(), foot = new THREE.Mesh(new THREE.BoxGeometry(0.1 + 0.5 * DUCTS.levers[i].length, 1, 0.7), plain(0x3a444f)), arm = new THREE.Group(), rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 8), plain(0x9fabb8)), knob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), plain(0xb2402f, 0.1)); foot.position.y = 0.5; rod.position.y = 0.65; knob.position.y = 1.3; arm.position.y = 0.95; arm.rotation.x = -0.6; arm.add(rod, knob);
    const text = turns(i).map((n) => MARK[n][0]).join(''), sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5 * text.length, 0.5), label(text, turns(i).map((n) => MARK[n][1]))); // which louvres it turns
    const face = i < DUCTS.low ? 0 : Math.PI / 2; sign.position.set(0, 0.55, 0.37); const back = sign.clone(); back.rotation.y = Math.PI; back.position.z = -0.37; g.add(foot, arm, sign, back); g.position.set(x, y, z); g.rotation.y = face; scene.add(g); boxes.push(box(x, y + 0.7, z, 0.1 + 0.5 * DUCTS.levers[i].length, 1.4, 1)); return arm; });

  // Streamers show the wind of the very place they hang in; behind a screen they droop
  const zones = { low: new THREE.Group(), 3: new THREE.Group(), 4: new THREE.Group() }; // only the one where the player is gets drawn
  for (const o of [...scene.children]) if (!before.has(o)) zones.low.add(o);
  const lift = createLift(), swing = createSwing(), tools = { solid, floor, wall, rail, boxes, floors, plain, label, streamShader };
  b = new Batch(kit).place(0, 0, 0); const bridges = buildBridges({ ...tools, b, batch: () => new Batch(kit).place(0, 0, 0), add: (...o) => zones[3].add(...o) }, swing); zones[3].add(b.meshes());
  b = new Batch(kit).place(0, 0, 0); const shaft = buildLift({ ...tools, b, add: (o) => zones[4].add(o) }, lift); zones[4].add(b.meshes());
  scene.add(...Object.values(zones));
  const posts = [...bridges.posts];
  for (const [n, l] of HALL.lanes.entries()) if (n % 2 === 0) for (let a = 3; a < l.long - 1; a += 5) for (const s of [-1, 1]) { const x = l.x + l.dx * a + l.dz * s * l.wide * 0.27, z = l.z + l.dz * a - l.dx * s * l.wide * 0.27; if (Math.abs(x) < 22.4 && Math.abs(z) < 31 && !HALL.screens.some((q) => Math.abs(x - q.x) < q.w + 0.3 && Math.abs(z - q.z) < q.d + 0.3)) posts.push([x, 0, z]); }
  for (const l of VENTS.lanes) for (let z = 7; z > -14; z -= 5) posts.push([l.x, UP, z]);
  const ribbonShape = new THREE.PlaneGeometry(1.7, 0.2, 12, 1).translate(0.85, 0, 0), blow = new THREE.InstancedBufferAttribute(new Float32Array(posts.length * 3), 3), time = { value: 0 }; ribbonShape.setAttribute('blow', blow);
  const ribbonCloth = new THREE.MeshStandardMaterial({ color: 0xc4412f, roughness: 0.9, side: THREE.DoubleSide });
  ribbonCloth.onBeforeCompile = (shader) => { shader.uniforms.wt = time; shader.vertexShader = 'uniform float wt; attribute vec3 blow;\n' + shader.vertexShader.replace('#include <project_vertex>', 'vec4 at = instanceMatrix * vec4(0., 0., 0., 1.); float s = position.x, w = blow.z, wave = sin(s * 4.5 - wt * 11. + at.x) * .13 * s; at.xyz += vec3(blow.x, 0., blow.y) * s * w + vec3(-blow.y, 0., blow.x) * wave * w; at.xz += vec2(.06 * sin(s * 5.), .05 * s) * (1. - w); at.y += position.y - s * (.97 - .85 * w); vec4 mvPosition = viewMatrix * modelMatrix * at; gl_Position = projectionMatrix * mvPosition;'); };
  const ribbons = new THREE.InstancedMesh(ribbonShape, ribbonCloth, posts.length), poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.05, 2.7, 6).translate(0, 1.35, 0), plain(0x3a444f), posts.length), M = new THREE.Matrix4();
  posts.forEach((q, i) => { poles.setMatrixAt(i, M.makeTranslation(q[0], q[1], q[2])); ribbons.setMatrixAt(i, M.makeTranslation(q[0], q[1] + 2.6, q[2])); }); ribbons.frustumCulled = false; scene.add(ribbons, poles);
  let t = 0; const ventOn = (n) => ducts.ends().includes(n ? 'VR' : 'VL'), windHere = (x, y, z) => (y > Y4 - 40 ? { x: 0, z: 0, power: 0 } : y > Y3 - 40 ? bridgeWind(x, z, t) : y < UP - 2 ? windAt(HALL, x, z, vanes.isOn) : y < UP + 4 ? windAt(VENTS, x, z, ventOn) : { x: 0, z: 0, power: 0 });
  const readRibbons = () => { posts.forEach(([x, y, z], i) => { const w = windHere(x, y, z); blow.setXYZ(i, w.x, w.z, w.show ?? w.power); }); blow.needsUpdate = true; };
  readRibbons();
  // Streaks of dust go with the wind and end where a screen stops it
  // The wind that each vane measures, some metres either way; two winds make one between them
  const past = HALL.vanes.map(() => ({ long: 7, wide: 1.8 }));
  const readVanes = () => past.forEach((l, i) => { const w = vanes.windOf(i), n = Math.hypot(w.dx, w.dz), [x, z] = HALL.vanes[i].at; Object.assign(l, { dx: w.dx / n, dz: w.dz / n, x: x - w.dx / n * 3.5, z: z - w.dz / n * 3.5 }); });
  readVanes();
  const levelOf = (y) => (y < 9 ? 1 : y < Y3 - 40 ? 2 : y < Y4 - 40 ? 3 : 4);
  const COUNT = 420, lanes = [...HALL.lanes.map((l) => [l, 0]), ...VENTS.lanes.map((l) => [l, UP]), ...BRIDGES.spans.map((s) => [{ x: s.from[0] + s.dir[0] * s.long / 2 - s.wind[0] * 13, z: s.from[1] + s.dir[1] * s.long / 2 - s.wind[1] * 13, dx: s.wind[0], dz: s.wind[1], long: 24, wide: s.long }, Y3]), ...HALL.vanes.map((_, i) => [past[i], 0, true])], dust = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.025), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }), COUNT), Q = new THREE.Object3D();
  const motes = Array.from({ length: COUNT }, (_, i) => ({ lane: i % lanes.length, at: Math.random(), side: Math.random() - 0.5, up: 0.3 + 2.6 * Math.random(), pace: 9 + 7 * Math.random() })); dust.frustumCulled = false; scene.add(dust);
  function blowDust(dt, level) {
    motes.forEach((m, i) => { const [l, y, vane] = lanes[m.lane]; // vane: the wind that a vane measures, at the height of its arrow
      m.at = (m.at + m.pace * (vane ? 0.35 : 1) * dt / l.long) % 1; const x = l.x + l.dx * m.at * l.long + l.dz * m.side * l.wide, z = l.z + l.dz * m.at * l.long - l.dx * m.side * l.wide, on = p.z < 33 && levelOf(y) === level && (level > 2 || (Math.abs(x) < 24 && Math.abs(z) < 32)) ? (vane ? (i < lanes.length * 16 ? 0.8 : 0) : windHere(x, y, z).power) : 0;
      Q.position.set(x, vane ? 1.7 + m.up * 0.45 : y + m.up, z); Q.rotation.set(0, Math.atan2(-l.dz, l.dx), 0); Q.scale.set(on ? 1.8 * on : 0, on ? 1 : 0, 1); Q.updateMatrix(); dust.setMatrixAt(i, Q.matrix); });
    dust.instanceMatrix.needsUpdate = true;
  }
  const wisps = Array.from({ length: 130 }, (_, i) => ({ w: WAY.winds[i % 3], at: Math.random(), side: Math.random(), up: 0.3 + 3 * Math.random(), pace: 7 + 5 * Math.random() })), air = new THREE.InstancedMesh(dust.geometry, dust.material, wisps.length); air.frustumCulled = false; scene.add(air);
  function blowWay(dt) { // the wind that carries the scent, along the cross passages
    air.visible = p.z > 28 && p.y < 9; if (!air.visible) return;
    wisps.forEach((m, i) => { m.at = (m.at + m.pace * dt / 45) % 1; Q.position.set(m.w.dx * (m.at - 0.5) * 45, m.up, WAY.z0 + (m.w.rows[0] + 0.1 + 1.8 * m.side) * WAY.cell); Q.rotation.set(0, 0, 0); Q.scale.set(1.5, 1, 1); Q.updateMatrix(); air.setMatrixAt(i, Q.matrix); }); air.instanceMatrix.needsUpdate = true;
  }
  // Andy's chart, from the quest of windmill three: in which wind a gap or a vane is calm
  let flags = {}; try { flags = JSON.parse(localStorage.getItem('sao_f059_world_flags_v2')) || {}; } catch { /* no storage: no chart */ }
  const hasChart = !!flags.flag_f059_windmill_three_repaired;
  if (hasChart) for (const r of HALL.rows) { const W = ['西', '東']; for (const k of [-1, 1]) sign([W[r.open], '風', '可', '過'], '#f4f0e2', 0.3, r.gap, 0.03, r.z + k * 1.6, true).rotation.z = k < 0 ? Math.PI : 0; sign([W[r.vane.calm], '風', '安', '全'], '#f4f0e2', 0.3, r.vane.x, 0.03, r.z + r.vane.side * 3.2, true).rotation.z = r.vane.side < 0 ? Math.PI : 0; }
  const glow = [0, 1].map(() => { const l = new THREE.PointLight(0xffd2a0, 120, 34, 1.6); scene.add(l); return l; }), lit = [V(0, 5, 95), V(0, 5, 86)], LAMPS = { 1: [[0, 5, 22], [0, 6, -10]], 2: [[0, UP + 9, -18], [0, UP + 9, 2]], 3: [[-36, Y3 + 4, -9], [-10, Y3 + 4, 36]], 4: [[0, Y4 + 6, 0], [0, Y4 + 34, 0]] };

  // ── Play ────────────────────────────────────────────────────────────
  let mode = 'menu', message = '', left = 0, audio = null, noise = null, sound = true, howl = false, told = [], reached = 0, ended = false, held = false;
  const say = (text, seconds = 4) => { message = text; left = seconds; };
  const sfx = createSharedSfx({ map: { turn: { file: 'craft-anvil-strike.ogg', gain: 0.35 }, right: { file: 'gather-complete.ogg', gain: 0.6 }, gate: { file: '../boss_gate_open.ogg', gain: 0.7 }, lift: { file: '../boss_step.ogg', gain: 0.5 }, alarm: { file: '../ui_alert.ogg', gain: 0.6 } }, getContext: () => audio, isEnabled: () => sound });
  const music = createMusic(['spire']);
  function wake() { // the rush of wind is made here: noise through a filter, as loud as the wind where one stands
    if (audio) return;
    try { audio = new AudioContext(); sfx.preload(); const buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate), d = buffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = audio.createBufferSource(), f = audio.createBiquadFilter(); noise = audio.createGain(); s.buffer = buffer; s.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.7; noise.gain.value = 0; s.connect(f).connect(noise).connect(audio.destination); s.start(); } catch { audio = null; }
  }
  const targets = createInteractTargets({ range: 2.4, blocked: () => mode !== 'play' || !!trip });
  const use = () => { const id = targets.current?.id; if (id) targets.dispatch({ id: 'world.interact', target: id }); };
  // Doors between the levels: the picture goes dark while one climbs the stairs
  let trip = null; const travel = (...to) => { if (!trip) { trip = { to, k: 0 }; sfx.play('gate', { volume: 0.5 }); } };
  // Outside, the rope is fastened at the last platform and holds after a drop; inside, it draws one out of strong wind
  const line = createRope(); let anchor = null;
  // The ironwolves. Caught: thrown down, and back to the last niche
  const pack = createWay(); let wolves = null, refuge = [...WAY.start], leap = null, caught = 0, met = false, whistled = false;
  createWolves({ scene, count: WAY.wolves.length, ground: () => 0, on: () => (sound && mode === 'play' ? audio : null) }).then((w) => { wolves = w; }).catch((error) => console.warn('鐵骨狼模型未載入，巡邏道上沒有狼', error));
  const inWay = () => p.z > 32 && p.y < 9;
  function hunt(dt) {
    if (wolves) wolves.group.visible = p.y < 9 && p.z > 10; if (!wolves || !inWay()) return;
    const cell = wayCell(p.x, p.z), was = pack.blowing;
    if (!trip) { if (cell === 's' && p.z > WAY.z0) refuge = [p.x, p.z]; const e = pack.update(dt, { x: p.x, z: p.z, speed: Math.hypot(p.vx, p.vz) });
      if (e === 'hunt') { sfx.play('alarm'); say(met ? '被狼發現了！快躲進有黃銅柵的避風龕。' : '鐵骨狼發現你了！牠比你跑得快，躲進有黃銅柵的避風龕，狼鑽不進去。', 4); met = true; }
      if (e === 'caught') { caught++; leap = pack.wolves.filter((w) => w.state === 'hunt').sort((a, c) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(c.x - p.x, c.z - p.z))[0]; wolves.voice('growl', 0.7); say('被鐵骨狼撲倒！你掙脫後退回上一個避風龕。', 5); trip = { to: [refuge[0], 0, refuge[1], 0], k: 0 }; walker.drop(); } }
    if (pack.blowing && !was) { sfx.play('gate', { pitch: 1.7 }); wolves.voice('howl', 0.35); say('風哨響了，狼群朝哨聲跑過去！', 5); }
    wolves.update(dt, pack.wolves, p, trip ? leap : null);
  }
  const blowWhistle = (i) => { pack.whistle(...WAY.whistles[i].at); whistled = true; sfx.play('turn', { pitch: 1.3 }); say('風袋開始充氣，五秒後就會響。快離開，找避風龕躲好！', 5); };
  const rope = {
    update(dt, power, x, y, z) {
      if (levelOf(y) !== 3) return line.update(dt, power, x, y, z);
      if (platformAt(x, z) >= 0 && Math.abs(y - Y3) < 0.1) anchor = { x, y: Y3, z };
      if (y < Y3 - BRIDGES.rope && anchor) { falls++; return { ...anchor }; }
      return null;
    }, reset() { line.reset(); anchor = null; }
  };
  let falls = 0;
  const walker = createWalker({ canvas, camera, scene, stick: $('stick'), boxes, floors, push: PUSH, drag: DRAG, rope, onRope: () => say(p.y > Y3 - 40 ? '被強風吹落！安全繩把你拉回平台。' : '強風！安全繩把你拉回沒有風的地方。', 3), windAt: (q) => windHere(q.x, q.y, q.z), active: () => mode === 'play' && !trip, onUse: use }), { p } = walker;
  const go = (name) => { const l = lifts[name]; l.want = l.want === l.low ? l.high : l.low; sfx.play('lift'); };
  const AXIS = ['西', '東'];
  const openGate = () => { gateBox.max.y = -99; sfx.play('gate'); say('三顆風速球同時轉動，動力足夠，北側柵門升起！', 6); };
  const turnWind = (k) => {
    const { row } = HALL.cranks[k], was = vanes.now.map((_, i) => vanes.right(i)), had = vanes.solved(); vanes.crank(k); sfx.play('gate', { gain: 0.5 }); readRibbons(); readVanes();
    if (vanes.solved() && !had) openGate(); else say(`第 ${row + 1} 道風改從${AXIS[vanes.wind[row]]}邊吹來。${was[row] && !vanes.right(row) ? '那裡的風速球停了。' : vanes.right(row) ? '那裡的風速球轉起來了！' : ''}`, 5);
  };
  const turnVane = (i) => { if (vanes.solved()) return; vanes.turn(i); sfx.play('turn'); if (vanes.right(i)) { sfx.play('right'); say(`這裡吹${COMPASS[vanes.now[i]]}風，箭頭對準來向，風速球轉起來了。`); } else if ((vanes.now[i] + 4) % 8 === source(vanes.windOf(i))) say('箭頭指到風的去向了，風速球不會動。要指向風的來向。'); if (vanes.solved()) openGate(); };
  const pull = (i) => { const was = ducts.side; ducts.pull(i); sfx.play('turn', { pitch: 0.8 }); readRibbons(); const e = ducts.ends(); if (ducts.solved()) { sfx.play('gate'); say('兩座風車輪同時轉動！東側大升降台可以用了。', 6); } else if (!was && ducts.side) { sfx.play('right'); say('西側風車輪轉動，小升降台可以用了。上面還有兩支拉桿。', 6); } else say(e.some((n) => n[0] === 'V') ? '風從排風口吹進大廳了，小心別站在黃線內。' : '百葉轉向了。', 3); };
  const near = (x, y, z) => Math.hypot(p.x - x, p.z - z) + (Math.abs(p.y - y) > 1.5 ? 99 : 0);
  const ride = (l) => {
    if (l.fan) { lift.turnFan(); sfx.play('turn'); } else if (!lift.blocks[l.block].free) return say(`配重 ${l.text} 被鎖銷卡住，鎖銷在上方的平台。`); else if (!shaft.state.still || !lift.hang(l.block)) return say('升降台停在平台時，配重的離合器才咬得上。先調風扇。'); else sfx.play('turn', { pitch: 0.7 });
    if (Math.abs(lift.height() - shaft.state.y) > 0.1) sfx.play('lift');
  };
  const pullBrake = () => { swing.toggle(); sfx.play('turn', { pitch: 0.8 }); if (swing.at) sfx.play('right'); say(!swing.brake ? '煞車放開了。陣風吹來時，橋臂就會轉動。' : swing.at ? '橋臂鎖定，對準平台了。等風停再過橋。' : '橋臂沒有對準平台。放開煞車，等陣風再推它一次。', 4); };
  const candidates = () => [
    ...HALL.vanes.map((v, i) => ({ id: `vane${i}`, distance: near(v.at[0], 0, v.at[1]), available: !vanes.solved(), prompt: `轉動風向標（箭頭指${COMPASS[vanes.now[i]]}）`, use: () => turnVane(i) })),
    ...HALL.cranks.map((c, k) => ({ id: `crank${k}`, distance: near(c.at[0], 0, c.at[1]), prompt: `絞盤：第 ${c.row + 1} 道風轉向（現在從${AXIS[vanes.wind[c.row]]}邊來）`, use: () => turnWind(k) })),
    ...LEVERS.map(([x, y, z], i) => ({ id: `lever${i}`, distance: near(x, y, z), available: !ducts.solved(), prompt: `拉桿：轉動百葉 ${turns(i).map((n) => MARK[n][0]).join('、')}`, use: () => pull(i) })),
    { id: 'first', distance: lifts.first.near(p), range: 1.2, available: vanes.solved(), prompt: '操作升降台', use: () => go('first') },
    { id: 'side', distance: lifts.side.near(p), range: 1.2, available: ducts.side, prompt: '操作小升降台', use: () => go('side') },
    { id: 'great', distance: lifts.great.near(p), range: 1.2, available: ducts.solved(), prompt: '操作大升降台', use: () => go('great') },
    { id: 'door3', distance: near(21.5, TOP, 1), prompt: '往 L3 的門', use: () => travel(-35, Y3, -9, Math.PI / 2) },
    { id: 'back2', distance: near(-33.6, Y3, -9), prompt: '回 L2', use: () => travel(19.6, TOP, 1, Math.PI / 2) },
    ...SWING.levers.map(([x, z], i) => ({ id: `brake${i}`, distance: near(x, Y3, z), range: i === 1 ? 1.7 : 2, prompt: swing.brake ? '放開橋臂的煞車' : '拉緊橋臂的煞車', use: pullBrake })),
    { id: 'winch', distance: near(SWING.winch[0], Y3, SWING.winch[1]), range: 1.8, available: !swing.open, prompt: '轉動絞盤，打開鐵柵', use: () => { swing.winch(); sfx.play('gate'); say('第二座平台通往終點的鐵柵打開了！', 5); } },
    { id: 'door4', distance: near(-10, Y3, 33), prompt: '往 L4 的門', use: () => travel(0, Y4, 10.4) },
    { id: 'back3', distance: near(0, Y4, 11.6), prompt: '回 L3', use: () => travel(-10, Y3, 35, Math.PI) },
    ...shaft.levers.map((l, i) => ({ id: `lift${i}`, distance: near(l.x, Y4 + shaft.state.y, l.z), range: 1.7, available: shaft.state.inside, prompt: l.fan ? `調整風扇（現在 ${lift.fan}，最大 ${LIFT.fans - 1}）` : !lift.blocks[l.block].free ? `配重 ${l.text}：鎖銷還沒拔` : `${lift.blocks[l.block].on ? '卸下' : '掛上'}配重 ${l.text}`, use: () => ride(l) })),
    ...shaft.pins.map((o, i) => ({ id: `pin${i}`, distance: near(o.x, o.y, o.z), available: !lift.blocks[LIFT.weights.indexOf(o.stop.frees)].free, prompt: `拔掉配重 ${o.stop.frees} 的鎖銷`, use: () => { if (lift.pull()) { sfx.play('right'); say(`配重 ${o.stop.frees} 可以用了。回升降台掛上它。`, 5); } } })),
    { id: 'boss', distance: near(0, Y4 + LIFT.goal, -11.6), prompt: '進入守層 Boss 房', use: () => { location.href = './boss.html'; } },
    ...WAY.whistles.map(({ at: [x, z] }, i) => ({ id: `whistle${i}`, distance: near(x, 0, z), available: inWay() && !pack.call, prompt: '拉開風哨（五秒後響，會引來狼群）', use: () => blowWhistle(i) })),
    { id: 'road', distance: near(0, 0, WAY.z1 - 0.4), prompt: '出塔，回風蝕幹道', use: () => { location.href = './road.html?from=spire'; } }
  ];
  const hud = createStatusHud({ name: 'floor-059-spire', foldAfter: 1e9 }), menu = $('menu');
  function show(title, text, button) { mode = 'menu'; walker.drop(); if (document.pointerLockElement) document.exitPointerLock(); $('menu-title').textContent = title; $('menu-text').textContent = text; $('go').textContent = button; if (!menu.open) menu.showModal(); $('go').focus(); document.body.dataset.mode = mode; }
  const pause = () => { if (mode === 'play') music.setIntensity(0.4), show('暫停', '機關的狀態會保留到離開這一頁為止。', '繼續'); };
  function enter() { wake(); music.unlock(); if (!music.activeId) music.play('spire'); music.setIntensity(1); held = false; if (menu.open) menu.close(); mode = 'play'; document.body.dataset.mode = mode; canvas.focus(); if (!touch) try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* drag to look */ } }
  $('go').addEventListener('click', enter); menu.addEventListener('cancel', (e) => { e.preventDefault(); enter(); });
  $('pause').addEventListener('click', pause); $('use').addEventListener('click', use);
  $('sound').addEventListener('click', () => { sound = !sound; music.setMuted(!sound); $('sound').textContent = sound ? '聲音：開' : '聲音：關'; $('sound').setAttribute('aria-pressed', sound); });
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas) held = true; else if (held) { held = false; pause(); } });
  addEventListener('keydown', (e) => { if (e.code === 'KeyP') pause(); }); addEventListener('blur', pause);
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

  function step(dt, way) {
    t += dt; time.value = t; left = Math.max(0, left - dt);
    if (trip) { const was = trip.k; trip.k += dt / 0.9; if (was < 0.5 && trip.k >= 0.5) { walker.put(...trip.to); if (leap) { pack.reset(); leap = null; } const n = levelOf(trip.to[1]); if (n === 3) say('塔外的高空窄橋。紅布條垂下時才跑，每座平台都有擋風板。', 7); if (n === 4) say('站上升降台，讓升力等於牆上的數字。金色的數字有平台。', 7); } $('fade').style.opacity = Math.max(0, 1.4 - Math.abs(trip.k - 0.5) * 3.2); if (trip.k >= 1) { trip = null; $('fade').style.opacity = 0; } }
    if (levelOf(p.y) === 3) bridges.update(dt, p, t);
    if (levelOf(p.y) === 4) shaft.update(dt, p, t);
    for (const l of Object.values(lifts)) l.move(dt);
    walker.step(dt, way); hunt(dt); blowWay(dt);
    const level = levelOf(p.y), high = level === 2, k = Math.min(1, dt * 5);
    gate.position.y += ((vanes.solved() ? 6.2 : 0) - gate.position.y) * Math.min(1, dt * 1.6);
    arrows.forEach((a, i) => { const d = -vanes.now[i] * Math.PI / 4 - a.arrow.rotation.y; a.arrow.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * k; const on = vanes.right(i); a.speed += ((on ? 9 : 0) - a.speed) * Math.min(1, dt * 1.5); a.cups.rotation.y += a.speed * dt; a.lamp.material.emissiveIntensity = on ? 3 : 0; power[i].material.emissiveIntensity = on || vanes.solved() ? 3 : 0; });
    shutters.forEach((o, n) => { o.open += ((vanes.isOn(n) ? 1 : 0) - o.open) * Math.min(1, dt * 2.5); for (const s of o.slats) s.rotation.z = 1.35 * o.open; });
    wheels.forEach((o, k) => { const d = vanes.wind[HALL.cranks[k].row] * Math.PI - o.rotation.z; o.rotation.z += d * Math.min(1, dt * 3); });
    handles.forEach((h, i) => { h.rotation.x += ((ducts.pulled[i] ? 0.6 : -0.6) - h.rotation.x) * k; });
    for (const n in louvres) { const d = aim(n) - louvres[n].rotation.z; louvres[n].rotation.z += Math.atan2(Math.sin(d), Math.cos(d)) * k; }
    const w = ducts.path('W'), e = ducts.path('E'), on = (way2, s) => way2.some((n, i) => n === s.from && way2[i + 1] === s.to);
    for (const s of streams) { const u = s.mesh.material.uniforms, now = on(w, s) || on(e, s) ? 1 : 0; u.t.value = t; u.on.value += (now - u.on.value) * k; s.mesh.visible = high; }
    for (const n in turbines) { const o = turbines[n], run = w.at(-1) === n || e.at(-1) === n; o.speed += ((run ? 7 : 0) - o.speed) * Math.min(1, dt); o.rotor.rotation.z -= o.speed * dt; }
    blowDust(dt, level); if (level === 3) readRibbons();
    glow.forEach((l, i) => { l.position.set(...LAMPS[level][i]); }); if (inWay()) { const by = [...LANTERNS].sort((a, c) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(c[0] - p.x, c[1] - p.z)); lit.forEach((l, i) => l.lerp(V(by[i][0], WAY.height - 2.6, by[i][1]), k)); glow.forEach((l, i) => l.position.copy(lit[i])); } if (level === 4) glow[0].position.y = Y4 + shaft.state.y + 6;
    zones.low.visible = land.visible = level < 3; zones[3].visible = level === 3; zones[4].visible = level === 4; farLand.visible = level > 2; if (level > 2) { farLand.position.y = (level === 3 ? Y3 : Y4) - REAL[level]; farLand.children.at(-1).visible = level === 3; }
    music.mix(inWay() ? (wayWind(p.x, p.z).power > 0 ? 0.6 : 0.25) : Math.min(1, p.wind));
    if (noise) noise.gain.setTargetAtTime(sound && mode === 'play' ? 0.05 + 0.4 * Math.max(p.wind, inWay() ? wayWind(p.x, p.z).power * 0.3 : 0, level === 3 ? 0.6 * Math.max(...BRIDGES.spans.map((s, i) => gust(i, t).power * Math.max(0, 1 - Math.hypot(p.x - s.from[0] - s.dir[0] * s.long / 2, p.z - s.from[1] - s.dir[1] * s.long / 2) / 26))) : 0, level === 4 ? lift.fan * 0.1 : 0) : 0, audio.currentTime, 0.15);
    if (!howl && p.y < 1 && p.z < 30) { howl = true; say('狼追不進大廳：這裡的風太亂，牠們聞不到路。石屏上還留著舊爪痕。', 6); }
    if (!ended && level === 2 && p.y > TOP - 0.5 && p.x > 18.3) { ended = true; sfx.play('right'); say('L2 突破！往 L3 的門就在前面。', 6); }
    if (level === 3) reached = Math.max(reached, Math.abs(p.y - Y3) < 0.1 ? [0, 1, 2, 3, 1, 1][platformAt(p.x, p.z)] ?? 0 : 0);
    const target = targets.update(candidates()), count = vanes.now.filter((_, i) => vanes.right(i)).length;
    const v = target?.id.startsWith('vane') ? HALL.vanes[+target.id.slice(4)] : null;
    if (v?.also[1] && !told.includes(v)) { told.push(v); say(`${v.also[1] > 0 ? '北' : '南'}側高窗也灌進一股風，不受絞盤控制。兩股風在這裡合成斜向的風。`, 7); }
    $('prompt').hidden = $('use').hidden = !target; if (target) { const text = `F・${target.prompt}`; if ($('prompt').textContent !== text) { $('prompt').textContent = text; $('use').textContent = target.prompt.replace(/（.*/, ''); } }
    $('facing').textContent = `面向 ${COMPASS[((Math.round(-walker.yaw / (Math.PI / 4)) % 8) + 8) % 8]}`;
    hud.render({ place: `風脊迷宮塔 ${inWay() ? 'L1・鐵骨狼巡邏道' : ['L1・進風石拱大廳', 'L2・雙向導風鐵閘', 'L3・高空側風窄橋', 'L4・配重升降井'][level - 1]}`, message: left > 0 ? message : '', ready: true, status: '',
      objective: mode !== 'play' ? '' : inWay() ? (wayCell(p.x, p.z) === 's' && p.z > WAY.z0 ? '避風龕：狼進不來，也聞不到你' : pack.wolves.some((w) => w.state === 'hunt') ? '狼追來了，躲進避風龕！' : pack.blowing ? '狼被風哨引開了，往北穿過去' : whistled ? '再引一次狼，或等牠們走遠' : '北門前有狼守著。用風哨把牠引開') : level === 4 ? (lift.solved() && shaft.state.y > LIFT.goal - 1 ? '北側鐵門後就是守層 Boss' : `升力 ${lift.power()}（配重 ${lift.power() - lift.fan}＋風 ${lift.fan}）　目標 ${LIFT.car + LIFT.goal / LIFT.step}`) : level === 3 ? (p.x > -16 ? '走進塔門，往 L4' : reached > 0 && !swing.open ? '借陣風轉動懸臂橋，到外側平台打開鐵柵' : reached === 1 ? '轉動懸臂橋，到南側的第二座平台' : `等風停，跑到下一座平台（${Math.max(reached, 0)}／3）`) : high ? (ducts.solved() ? '搭東側大升降台往上' : ducts.side ? '讓東、西兩座風車輪同時轉動' : '轉動百葉，把風導到西側風車輪') : vanes.solved() ? '走進北側升降台' : `讓三顆風速球同時轉動（${count}／3）`,
      hints: mode === 'play' && !touch ? ['WASD 移動　Shift 奔跑　滑鼠轉視角', 'F 互動　P 暫停', inWay() ? `風往${wayWind(p.x, p.z).x ? (wayWind(p.x, p.z).x > 0 ? '東' : '西') : '—（此處無風）'}　狼在下風處聞得到你；奔跑的腳步聲傳得遠` : level === 1 && !vanes.solved() ? '箭頭對準風的來向，風速球才會轉；風一轉向，無風處也會換邊' : level === 3 ? (reached > 0 && reached < 3 && p.x < -38.8 && p.z > 10 ? '放開煞車，陣風會推動橋臂；快對準時拉緊' : '布條開始飄起，風就快到了') : level === 4 ? '升力＝掛上的配重＋風扇' : ''].filter(Boolean) : [] });
  }
  // ?level=1 (the hall), 2, 3 or 4 starts there, to try a level without solving those below
  const start = { 1: [0, 0, 28], 2: [0, UP, -28, Math.PI], 3: [-35, Y3, -9, Math.PI / 2], 4: [0, Y4, 10.4] }[new URLSearchParams(location.search).get('level')];
  walker.put(...(start ?? [WAY.start[0], 0, WAY.start[1]]));
  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    step(dt);
    if (sky) { sky.update(dt); hemi.intensity *= 0.55; } sun.target.position.set(...[inWay() ? [0, 0, 66] : [0, 0, -4], [0, UP, -4], [-24, Y3, 16], [0, Y4 + 12, 0]][levelOf(p.y) - 1]);
    renderer.render(scene, camera);
  }
  const room = { renderer, scene, camera, walker, vanes, ducts, lifts, swing, lift, shaft, step, get t() { return t; }, get falls() { return falls; }, get caught() { return caught; }, pack, get wolves() { return wolves; }, get busy() { return !!trip; }, use, enter, boxes, get mode() { return mode; }, get sky() { return sky; } };
  show('風脊迷宮塔', `入口是鐵骨狼的巡邏道：牠們順著風聞味道，跑得比你快，但鑽不進避風龕。用風哨引開守門的狼，才到得了大廳。大廳裡三道側風橫過大廳，絞盤能讓風換邊吹。石屏背風的一側沒有風，紅布條會垂下。三顆風速球要同時轉動，北側的門才會開。${hasChart ? '安迪的「靜風死角圖」在手上：地上的粉筆字寫著吹哪種風時那裡是安全的。' : ''}`, '進入迷宮');
  frame();
  return room;
}
