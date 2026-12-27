// The parasol island: the clearing at its foot, the way-stone that carries one up (shared module S29), and the wood on top with a ring of old
// columns in the middle. In the wood live the wind-glider ferrets (ferret-rules.js): one steps aside, there is no fight. Shape and places: island-rules.js. North is −z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createInteractTargets } from '../../shared/interact/target.js';
import { createStatusHud } from '../../shared/status-hud/status-hud.js';
import { createSharedSfx } from '../../shared/audio/sfx-player.js';
import { createTravel } from '../../shared/travel/travel.js';
import { createTownPBRMaterials } from '../floor-001/town-assets.js';
import { loadPbrSet } from './danac-assets.js';
import { elm } from './danac-country.js';
import { createDanacSky } from './danac-sky.js';
import { MEADOW, PARASOLS, buildHorizon, buildParasol, landHeight } from './danac-horizon.js';
import { createMusic } from './danac-music.js';
import { createFerretPack } from './ferret-pack.js';
import { FERRET, WIND, createFerrets, safe } from './ferret-rules.js';
import { box, createWalker } from './danac-walker.js';
import { COLUMN, ISLE, RUIN, START, STONES, TREES, WAY, hold, offWay, rim, share, topHeight } from './island-rules.js';

const $ = (id) => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, TAU = Math.PI * 2, ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const land = (x, z) => landHeight(x, z, () => 0), BASE = land(ISLE.x, ISLE.z), top = (x, z) => BASE + topHeight(x, z), FLAGS = 'sao_f059_world_flags_v2', EAST = -Math.PI / 2;

export async function startIsland(canvas) {
  const touch = matchMedia('(pointer: coarse)').matches, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2)); renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.15, 2600);
  scene.background = new THREE.Color(0xa9bccb); scene.fog = new THREE.FogExp2(0xa9bccb, 0.0014);
  const hemi = new THREE.HemisphereLight(0xb7c6d6, 0x4a4f55, 1), sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sun.position.set(-60, 50, 40); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 10, far: 420 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06;
  scene.add(hemi, sun, sun.target); let sky = null;
  createDanacSky({ renderer, scene, camera, sun, hemi, look: 'spring', quality: new URLSearchParams(location.search).get('sky') || 'auto' })
    .then((s) => { s.setLook('spring'); sky = s; scene.background = null; }).catch((error) => console.warn('共用天空未載入，沿用單色背景', error));

  // ── Land: the far country, the rock of the island, the clearing at its foot and the top ──
  const PATCH = 84, fromFoot = (x, z) => Math.hypot(x - COLUMN.x, z - COLUMN.z);
  buildHorizon(scene, { parasols: PARASOLS.slice(1), eye: 110, fine: [215, 230, 245, 285, 300, 315, 330, 365, 380], carve: (x, z) => 14 * ease(PATCH - 6, PATCH - 26, fromFoot(x, z)) });
  const rock = buildParasol(PARASOLS[0], BASE, true); rock.children[0].receiveShadow = true; scene.add(rock);
  const grass = new THREE.Color(MEADOW), dry = new THREE.Color(0x8b9440), shade = new THREE.Color(0x3f5a2a), earth = new THREE.Color(0x8a6636), tint = new THREE.Color(), soil = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 });
  const drift = (x, z) => 0.5 + 0.3 * Math.sin(x * 0.13 + 1.6 * Math.sin(z * 0.07)) + 0.2 * Math.sin(z * 0.31 - x * 0.17);
  /** A round piece of ground: place(a, k) gives x, y, z for direction and share of the radius. */
  function disc(rings, around, place, colour) {
    const p = [], c = [], index = [];
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= around; i++) { const [x, y, z] = place((i % around) / around * TAU, j / rings); p.push(x, y, z); colour(x, z); c.push(tint.r, tint.g, tint.b); if (j && i < around) { const n = j * (around + 1) + i, o = n - around - 1; index.push(o, o + 1, n, n, o + 1, n + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(index); g.computeVertexNormals();
    const m = new THREE.Mesh(g, soil); m.receiveShadow = true; scene.add(m);
  }
  const lane = (x, z) => Math.abs(z - COLUMN.z) + (x > STONES[0].stone[0] ? 99 : 0); // the trodden way to the lower stone
  disc(56, 120, (a, k) => { const x = COLUMN.x + Math.cos(a) * k * PATCH, z = COLUMN.z + Math.sin(a) * k * PATCH; return [x, land(x, z) - (k > 0.99 ? 0.8 : 0), z]; }, (x, z) => tint.copy(grass).lerp(dry, 0.5 * drift(x, z)).lerp(earth, 0.85 * ease(2.6 + drift(x, z), 1, lane(x, z))).lerp(shade, 0.35 * ease(26, 12, fromFoot(x, z))));
  disc(110, 220, (a, k) => { const r = k * ISLE.R * rim(a), x = ISLE.x + Math.cos(a) * r, z = ISLE.z + Math.sin(a) * r; return [x, k > 0.995 ? BASE + ISLE.H * 0.985 : top(x, z), z]; }, (x, z) => tint.copy(grass).lerp(dry, 0.5 * drift(x, z) * ease(0.3, 0.8, share(x, z))).lerp(shade, 0.65 * ease(0.62, 0.25, share(x, z))).lerp(earth, 0.9 * ease(2.2 + drift(x, z), 0.8, offWay(x, z))));

  // ── Trees: three elms, set down many times ──────────────────────────
  const boxes = [], windTime = { value: 0 }, mats = createTownPBRMaterials(windTime), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = V(0, 1, 0), at = new THREE.Matrix4(), one = new THREE.Matrix4();
  for (let v = 0; v < 3; v++) {
    const [stem, leaf] = elm(mats, 71 + v).children, mine = TREES.filter((_, i) => i % 3 === v), tall = mine.filter((t) => t.size >= 0.4), skip = touch ? 2 : 1, stems = new THREE.InstancedMesh(stem.geometry, stem.material, tall.length), leaves = new THREE.InstancedMesh(leaf.geometry, leaf.material, mine.length * Math.ceil(leaf.count / skip));
    tall.forEach((t, i) => { stems.setMatrixAt(i, M.compose(V(t.x, top(t.x, t.z) - 0.2, t.z), Q.setFromAxisAngle(UP, t.turn), V(t.size, t.size * 1.25, t.size))); boxes.push(box(t.x, top(t.x, t.z) + 3, t.z, 1.5 * t.size, 7, 1.5 * t.size)); });
    let n = 0; const s = V(1, 1, 1).multiplyScalar(skip > 1 ? 1.35 : 1);
    for (const t of mine) { const bush = t.size < 0.4; at.compose(V(t.x, top(t.x, t.z) - (bush ? 4.6 * t.size : 0.2), t.z), Q.setFromAxisAngle(UP, t.turn), V(t.size, t.size * (bush ? 0.9 : 1.25), t.size)); for (let i = 0; i < leaf.count; i += bush ? skip * 3 : skip) { leaf.getMatrixAt(i, one); if (bush) one.scale(V(2.2, 2.2, 2.2)); else one.scale(s); leaves.setMatrixAt(n, one.premultiply(at)); leaf.getColorAt(i, tint); leaves.setColorAt(n++, tint.multiplyScalar(0.92 + 0.16 * drift(t.x * 3, t.z * 3))); } }
    leaves.count = n; for (const m of [stems, leaves]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  }

  // ── Grass that bows in the wind ─────────────────────────────────────
  {
    const blade = (i) => { const g = new THREE.BufferGeometry(), a = i * 1.26, x = 0.2 * Math.sin(i * 2.4), z = 0.2 * Math.cos(i * 2.4), w = 0.032; g.setAttribute('position', new THREE.Float32BufferAttribute([x - w * Math.cos(a), 0, z - w * Math.sin(a), x + w * Math.cos(a), 0, z + w * Math.sin(a), x * 1.7, 0.42 + 0.12 * Math.sin(i * 5), z * 1.7], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); return g; };
    const cloth = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }), COUNT = touch ? 16000 : 46000;
    cloth.onBeforeCompile = (s) => { s.uniforms.wt = windTime; s.vertexShader = 'uniform float wt;\n' + s.vertexShader.replace('#include <project_vertex>', `vec4 at = instanceMatrix * vec4(transformed, 1.); float q = transformed.y * transformed.y * (.7 + .5 * sin(wt * 3. - dot(at.xz, vec2(${WIND.x}, ${WIND.z})) * .3)); at.xz += vec2(${WIND.x}, ${WIND.z}) * q; at.y -= q * .3; vec4 mvPosition = viewMatrix * modelMatrix * at; gl_Position = projectionMatrix * mvPosition;`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);'); };
    const field = new THREE.InstancedMesh(mergeGeometries([0, 1, 2, 3, 4].map(blade)), cloth, COUNT); let n = 0, s = 59059; const roll = () => (s = (s * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < COUNT * 3 && n < COUNT; i++) {
      const up = i % 7 > 0, a = roll() * TAU, r = Math.sqrt(roll()), x = up ? ISLE.x + Math.cos(a) * r * ISLE.R * rim(a) * 0.99 : COLUMN.x + Math.cos(a) * r * 60, z = up ? ISLE.z + Math.sin(a) * r * ISLE.R * rim(a) * 0.99 : COLUMN.z + Math.sin(a) * r * 60;
      if (up ? offWay(x, z) < 1.5 + roll() || Math.hypot(x - RUIN.x, z - RUIN.z) < RUIN.r : lane(x, z) < 1.7 || fromFoot(x, z) < COLUMN.r - 1) continue;
      const k = 0.75 + 0.9 * roll(); M.compose(V(x, (up ? top(x, z) : land(x, z)) - 0.03, z), Q.setFromAxisAngle(UP, roll() * TAU), V(k, k, k)); field.setMatrixAt(n, M); field.setColorAt(n++, roll() < 0.02 ? tint.setRGB(0.95, 0.85, 0.4) : tint.copy(grass).lerp(dry, roll()).multiplyScalar(0.95 + 0.6 * roll()));
    }
    field.count = n; field.frustumCulled = false; field.receiveShadow = true; scene.add(field);
  }

  // ── Way-stones, ruin, boulders ──────────────────────────────────────
  const maps = loadPbrSet(new THREE.TextureLoader(), 'castle_stone'), stone = new THREE.MeshStandardMaterial({ ...maps, color: 0xc9c6bb, roughness: 0.92 }), blue = new THREE.MeshStandardMaterial({ color: 0x1b4a6b, emissive: 0x55c8ff, emissiveIntensity: 1.6, roughness: 0.25 }), gems = [];
  const put = (g, x, y, z, m = stone) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  for (const s of STONES) {
    const [x, z] = s.stone, y = s.id === 'top' ? top(x, z) : land(x, z); put(new THREE.CylinderGeometry(1.5, 1.7, 0.5, 6), x, y + 0.02, z); put(new THREE.CylinderGeometry(0.42, 0.72, 2.5, 6), x, y + 1.4, z); put(new THREE.CylinderGeometry(0.62, 0.42, 0.3, 6), x, y + 2.75, z);
    const gem = put(new THREE.OctahedronGeometry(0.36), x, y + 3.5, z, blue); gem.scale.y = 1.6; gem.userData.y = y + 3.5; gems.push(gem); boxes.push(box(x, y + 1.4, z, 1.8, 2.8, 1.8));
  }
  {
    const y = top(RUIN.x, RUIN.z), list = [], drum = (r, h, x, dy, z, more) => { const g = new THREE.CylinderGeometry(r * 0.92, r, h, 14); more?.(g); list.push(g.translate(RUIN.x + x, y + dy, RUIN.z + z)); };
    drum(RUIN.r - 0.5, 0.5, 0, -0.2, 0); drum(1.7, 0.5, 0, 0.25, 0); drum(1, 0.9, 0, 0.9, 0); boxes.push(box(RUIN.x, y + 0.7, RUIN.z, 2.8, 1.6, 2.8));
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.9, x = Math.cos(a) * 6.9, z = Math.sin(a) * 6.9, h = [5.2, 2.1, 4.4, 0.9, 5.2, 3.1, 1.4, 4.8, 2.6][i]; if (Math.hypot(RUIN.x + x - WAY.at(-2)[0], RUIN.z + z - WAY.at(-2)[1]) < 8) continue; drum(0.62, h, x, h / 2, z); drum(0.85, 0.35, x, 0.17, z); if (h > 5) drum(0.86, 0.4, x, h + 0.2, z); boxes.push(box(RUIN.x + x, y + h / 2, RUIN.z + z, 1.2, h, 1.2)); }
    for (const [x, z, turn] of [[3.6, -9.6, 0.4], [-4.5, 10.5, 1.9], [10.6, 4, 2.6]]) { drum(0.58, 2.6, x, 0.45, z, (g) => g.rotateX(Math.PI / 2).rotateY(turn)); boxes.push(box(RUIN.x + x, y + 0.5, RUIN.z + z, 1.6, 1.1, 1.6)); }
    put(mergeGeometries(list), 0, 0, 0);
  }
  {
    const lumps = []; for (let i = 0; i < 34; i++) {
      const low = i < 14, a = i * 2.39996, r = low ? COLUMN.r + 1.5 + (i * 3.7) % 9 : 0, x = low ? COLUMN.x + Math.cos(a) * r : ISLE.x + Math.cos(a) * (0.5 + 0.42 * Math.abs(Math.sin(i * 3.1))) * ISLE.R, z = low ? COLUMN.z + Math.sin(a) * r : ISLE.z + Math.sin(a) * (0.5 + 0.42 * Math.abs(Math.sin(i * 3.1))) * ISLE.R, size = 0.6 + 1.3 * Math.abs(Math.sin(i * 5.3));
      if (low ? Math.abs(z - COLUMN.z) < 5 && x < COLUMN.x : offWay(x, z) < 5 || share(x, z) > 0.9) continue;
      const y = low ? land(x, z) : top(x, z), g = new THREE.IcosahedronGeometry(size, 2), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const q = V(P.getX(k), P.getY(k), P.getZ(k)), n = 1 + 0.18 * Math.sin(q.x * 3 / size + i) * Math.cos(q.z * 2.6 / size + i * 2); P.setXYZ(k, q.x * n * 1.25, q.y * n * 0.75, q.z * n); } g.computeVertexNormals(); lumps.push(g.translate(x, y + 0.2 * size, z)); boxes.push(box(x, y + 0.4 * size, z, 1.7 * size, 1.3 * size, 1.6 * size));
    }
    put(mergeGeometries(lumps), 0, 0, 0, new THREE.MeshStandardMaterial({ color: 0x8b8f8a, roughness: 0.95 }));
  }

  // ── Play ────────────────────────────────────────────────────────────
  let mode = 'menu', message = '', left = 0, audio = null, sound = true, held = false, up = false, t = 0, gone = false, seen = false, met = false, carrying = false, driven = 0;
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(FLAGS)) || {}; } catch { /* no storage: it is kept only here */ }
  const ferrets = createFerrets(), beasts = createFerretPack({ scene, count: ferrets.all.length, ground: top, on: () => (sound && mode === 'play' ? audio : null) }), was = ferrets.all.map(() => 'graze');
  // The shed membrane that lies on the stone in the ruin
  const web = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.6, 8, 5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd58a3c, roughness: 0.75, side: THREE.DoubleSide })); { const q = web.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, 0.05 + 0.05 * Math.sin(q.getX(i) * 9) * Math.cos(q.getZ(i) * 11)); web.geometry.computeVertexNormals(); web.position.set(RUIN.x, top(RUIN.x, RUIN.z) + 1.36, RUIN.z); web.rotation.y = 0.5; web.castShadow = true; web.visible = !saved.f059_ferret_membrane; scene.add(web); }
  const say = (text, seconds = 5) => { message = text; left = seconds; };
  const sfx = createSharedSfx({ map: { stone: { file: 'gather-complete.ogg', gain: 0.6 } }, getContext: () => audio, isEnabled: () => sound }), music = createMusic(['plateau']);
  const wake = () => { if (audio) return; try { audio = new AudioContext(); sfx.preload(); } catch { audio = null; } };
  const travel = createTravel({ stones: STONES, at: () => [p.x, p.z], move: (place) => { up = place.id === 'top'; const [x, z] = place.arrive; walker.put(x, up ? top(x, z) : land(x, z), z, up ? EAST : -EAST); ferrets.calm(); if (!up && carrying) { carrying = false; saved.f059_ferret_membrane = true; try { localStorage.setItem(FLAGS, JSON.stringify({ ...JSON.parse(localStorage.getItem(FLAGS) || '{}'), f059_ferret_membrane: true })); } catch { /* as above */ } say('你把滑翔鼬褪下的皮膜帶下了島。', 7); } if (up && !seen) { seen = true; say('往西走到崖邊，可以俯瞰達納克。'); } } });
  const targets = createInteractTargets({ range: 2.6, blocked: () => mode !== 'play' || travel.moving || gone || driven > 0 }), use = () => { const id = targets.current?.id; if (id) targets.dispatch({ id: 'world.interact', target: id }); };
  const floors = [
    { x0: COLUMN.x - 60, x1: COLUMN.x + 60, z0: COLUMN.z - 60, z1: COLUMN.z + 60, y: 0, has: () => !up, at: land },
    { x0: ISLE.x - 150, x1: ISLE.x + 150, z0: ISLE.z - 150, z1: ISLE.z + 150, y: 0, has: () => up, at: top }
  ];
  const walker = createWalker({ canvas, camera, scene, stick: $('stick'), boxes, floors, push: 0, drag: 0.12, windAt: () => ({ x: 0, z: 0, power: ferrets.stun > 0 ? 1 : 0 }), keep: (q) => hold(q, up), active: () => mode === 'play' && !travel.moving && !gone && driven === 0, onUse: use }), { p } = walker;
  const near = (x, z) => Math.hypot(p.x - x, p.z - z), ride = (id) => { if (!travel.board(id)) sfx.play('stone'); };
  const candidates = () => [
    { id: 'foot', distance: near(...STONES[0].stone), range: 3.8, available: !up, prompt: '觸碰路石，登上傘狀島', use: () => ride('top') },
    { id: 'top', distance: near(...STONES[1].stone), range: 3.8, available: up, prompt: '觸碰路石，回到島下', use: () => ride('foot') },
    { id: 'town', distance: near(...START), range: 3.4, available: !up, prompt: '沿小徑回達納克', use: () => { gone = true; location.href = './index.html?spot=isle'; } },
    { id: 'ruin', distance: near(RUIN.x, RUIN.z), range: 3.4, available: up, prompt: web.visible ? '取下石座上的皮膜' : '查看石柱遺跡', use: () => { if (web.visible) { web.visible = false; carrying = true; sfx.play('stone'); say('一張滑翔鼬褪下的舊皮膜，被風吹得半乾。氣味很重，回程要小心。', 7); } else say('石柱圍成一圈，中央的石座是空的。柱面被風磨得很平，看不出刻過什麼。', 7); } }
  ];
  const hud = createStatusHud({ name: 'floor-059-island', foldAfter: 1e9 }), menu = $('menu');
  function show(title, text, button) { mode = 'menu'; walker.drop(); if (document.pointerLockElement) document.exitPointerLock(); $('menu-title').textContent = title; $('menu-text').textContent = text; $('go').textContent = button; if (!menu.open) menu.showModal(); $('go').focus(); document.body.dataset.mode = mode; }
  const pause = () => { if (mode === 'play' && !gone) music.setIntensity(0.4), show('暫停', '滑翔鼬也會停下來等你。', '繼續'); };
  function enter() { wake(); music.unlock(); if (!music.activeId) music.play('plateau'); music.setIntensity(1); held = false; if (menu.open) menu.close(); mode = 'play'; document.body.dataset.mode = mode; canvas.focus(); if (!touch) try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* drag to look */ } }
  $('go').addEventListener('click', enter); menu.addEventListener('cancel', (e) => { e.preventDefault(); enter(); }); $('pause').addEventListener('click', pause); $('use').addEventListener('click', use);
  $('sound').addEventListener('click', () => { sound = !sound; music.setMuted(!sound); $('sound').textContent = sound ? '聲音：開' : '聲音：關'; $('sound').setAttribute('aria-pressed', sound); });
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas) held = true; else if (held) { held = false; pause(); } });
  addEventListener('keydown', (e) => { if (e.code === 'KeyP') pause(); }); addEventListener('blur', pause);
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

  /** The wind as one feels it, looking where one looks. */
  const blow = () => { const w = -Math.sin(walker.yaw) * WIND.x - Math.cos(walker.yaw) * WIND.z; return w > 0.6 ? '風從背後來' : w < -0.6 ? '風迎面來' : Math.cos(walker.yaw) * WIND.x - Math.sin(walker.yaw) * WIND.z > 0 ? '風從左邊來' : '風從右邊來'; };

  function step(dt, way) {
    t += dt; windTime.value = t; if (mode === 'play') left = Math.max(0, left - dt);
    travel.step(dt); $('fade').style.opacity = travel.view().dark; walker.step(dt, way);
    if (mode === 'play' && up && !travel.moving && driven === 0) {
      const e = ferrets.update(dt, p, { carrying });
      ferrets.all.forEach((f, i) => { if (f.state !== was[i]) { was[i] = f.state; const d = near(f.x, f.z); if (d < 40) beasts.voice(f.state, 0.4 * (1 - d / 40)); } });
      if (e === 'alert' && !met) { met = true; say('草裡有東西聞到你了。牠們只能順風滑翔，逆風就追不上。', 7); }
      if (e === 'bite') say(`腳踝被咬了一口。（${ferrets.bites}／${FERRET.bites}）`, 4); if (e === 'driven') { driven = 1e-6; say('你被逼得一路退回路石旁。石柱圈裡和樹幹後面，牠們撲不進來。', 8); }
      if (e === 'bite' || e === 'driven') beasts.voice('bite', 0.4);
    }
    if (up) beasts.update(mode === 'play' ? dt : 0, ferrets.all, p); beasts.group.visible = up;
    if (driven > 0) { const before = driven; driven += dt / 1.1; $('fade').style.opacity = Math.max(0, 1.5 - Math.abs(driven - 0.5) * 3.2); if (before < 0.5 && driven >= 0.5) { const [x, z] = STONES[1].arrive; ferrets.calm(); walker.put(x, top(x, z), z, EAST); } if (driven >= 1) { driven = 0; $('fade').style.opacity = 0; } }
    gems.forEach((g, i) => { g.rotation.y = t * 0.8 + i; g.position.y = g.userData.y + 0.08 * Math.sin(t * 1.7 + i); });
    const target = targets.update(candidates()); $('prompt').hidden = $('use').hidden = !target; if (target) { $('prompt').textContent = `F・${target.prompt}`; $('use').textContent = target.prompt; }
    $('facing').textContent = `面向${['北', '東北', '東', '東南', '南', '西南', '西', '西北'][((Math.round(-walker.yaw / (Math.PI / 4)) % 8) + 8) % 8]}${up ? `・${blow()}` : ''}`;
    const far = Math.round(near(RUIN.x, RUIN.z)); hud.render({ place: up ? '傘狀島' : '傘狀島・島下', message: left > 0 ? message : '', ready: true, status: up && ferrets.hunting && !safe(p.x, p.z) ? `被 ${ferrets.hunting} 隻滑翔鼬盯上` : '', objective: mode !== 'play' ? '' : !up ? '觸碰島柱前的路石上島' : carrying ? `帶著皮膜回到路石（${Math.round(near(...STONES[1].stone))} 公尺）` : far > 12 ? `沿小徑走到中央的遺跡（${far} 公尺）` : '石柱遺跡', hints: mode === 'play' && !touch ? ['WASD 移動　Shift 奔跑　滑鼠轉視角', 'F 互動　P 暫停'] : [] });
  }
  walker.put(START[0] + 2, land(START[0] + 2, START[1]), START[1], EAST);
  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame); const dt = Math.min(0.05, clock.getDelta()); step(dt);
    if (sky) sky.update(dt); sun.target.position.set(Math.round(p.x / 8) * 8, p.y - 4, Math.round(p.z / 8) * 8);
    renderer.render(scene, camera);
  }
  show('傘狀島', '達納克東方的傘狀島，頂上長著一片樹林。島柱前有一塊路石，碰一下就能上島。林子裡有滑翔鼬，牠們只順著風撲過來：看準牠伏低的方向，往側面閃開。', '走近島下');
  frame();
  return { renderer, scene, camera, walker, travel, ferrets, step, use, enter, get up() { return up; }, get mode() { return mode; }, get carrying() { return carrying; } };
}
