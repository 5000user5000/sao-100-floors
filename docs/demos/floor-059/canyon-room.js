// The Shear-Wind Canyon: against the wind to the obsidian cleft, and back with the wind while the hawks watch. Course, wind and
// beasts' behaviour in canyon-rules.js, their bodies in canyon-beasts.js. No fight. North is −z.
import * as THREE from 'three';
import { createInteractTargets } from '../../shared/interact/target.js';
import { createStatusHud } from '../../shared/status-hud/status-hud.js';
import { createSharedSfx } from '../../shared/audio/sfx-player.js';
import { PBR_BASE, loadPbrSet } from './danac-assets.js';
import { Batch } from './danac-batch.js';
import { createMusic } from './danac-music.js';
import { createDanacSky } from './danac-sky.js';
import { buildHorizon, landHeight } from './danac-horizon.js';
import { box, createWalker } from './danac-walker.js';
import { BEETLE, CANYON, createCanyon, gustAt, halfWidth, inLee, locate, placeAt, underEave, windAt } from './canyon-rules.js';
import { ORE_NEEDED, oreCount } from './quest-rules.js';
import { createBeetle, createHawk } from './canyon-beasts.js';

const $ = (id) => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const AREA = { x0: -345, x1: -84, z0: -62, z1: 104 }, FLAGS = 'sao_f059_world_flags_v2';
const waves = (x, z) => 0.5 * Math.sin(x * 0.21 + z * 0.13) + 0.3 * Math.sin(x * 0.47 - z * 0.39 + 1) + 0.2 * Math.sin(x * 0.93 + z * 1.07 + 2);
const NOTES = [
  { s: 9, side: -4.6, name: '看索倫的木牌', text: '索倫：「進去是逆風。風停才走，風來就躲到岩石東側。甲蟲堵路時，敲岩壁，牠會抬起身子聽；陣風灌進殼底，就把牠掀翻。」' },
  { s: 193, side: 3.4, name: '看索倫的木牌', text: '索倫：「出去反過來。鷹在風停時才敢俯衝。風停就躲在岩簷下，風起再順著風跑。」' }
];
/** Ground: the floor sinks from the mouth to the cleft; on both sides walls that rise in steps, and the hills behind them. */
const floorY = (s) => -8.5 * ease(6, 190, s);
export function canyonHeight(x, z) {
  const at = locate(x, z), out = at.d - halfWidth(at.s), bed = floorY(at.s) + 0.22 * waves(x, z) * ease(0.4, 3, Math.abs(at.side));
  if (out <= 0) return bed;
  const high = (24 + 6 * Math.sin(at.s * 0.05 + (at.side > 0 ? 2 : 0)) + 5 * waves(x * 0.6, z * 0.6)) * ease(-90, -112, x), u = clamp(out / (9 + 2 * waves(z, x)), 0, 1) * 4, n = Math.floor(u), f = u - n, wall = high * (n + (n < 4 ? Math.pow(f, 0.2) * ease(0, 0.12, f) : 0)) / 4;
  const top = bed + wall, k = ease(14, 44, out); return top + (landHeight(x, z, () => 0) - top) * k;
}

export async function startCanyon(canvas) {
  const touch = matchMedia('(pointer: coarse)').matches, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2)); renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.15, 2600);
  scene.background = new THREE.Color(0xa9bccb); scene.fog = new THREE.FogExp2(0xa9bccb, 0.002);
  const hemi = new THREE.HemisphereLight(0xb7c6d6, 0x4a4f55, 1), sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sun.position.set(-60, 50, 40); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 10, far: 420 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06;
  scene.add(hemi, sun, sun.target); let sky = null;
  createDanacSky({ renderer, scene, camera, sun, hemi, look: 'spring', quality: new URLSearchParams(location.search).get('sky') || 'auto' })
    .then((s) => { s.setLook('spring'); sky = s; scene.background = null; }).catch((error) => console.warn('共用天空未載入，沿用單色背景', error));
  buildHorizon(scene, { carve: (x, z) => 40 * ease(0, 30, Math.min(x - AREA.x0, AREA.x1 - x, z - AREA.z0, AREA.z1 - z)) });

  // ── Rock: layers of sand-coloured stone, with bands of obsidian that grow towards the cleft ──
  const textures = new THREE.TextureLoader(), set = (n) => loadPbrSet(textures, n), iron = set('dark_iron'), stoneMaps = set('castle_stone');
  const rock = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
  const loose = rock.clone(), dress = (plain) => (s) => { s.uniforms.plain = { value: plain };
    s.vertexShader = 'varying vec3 wp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n wp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'varying vec3 wp; float glass; uniform float plain;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float w = wp.y + .5 * sin(wp.x * .11 + wp.z * .07) + .18 * sin(wp.x * .5 - wp.z * .4), layer = .5 + .5 * sin(w * 2.6 + 1.3 * sin(w * .9)), steep = 1. - smoothstep(.55, .85, abs(normalize(cross(dFdx(wp), dFdy(wp))).y));
      float deep = smoothstep(-150., -290., wp.x); glass = steep * smoothstep(.72 - .5 * deep, .8 - .5 * deep, .5 + .5 * sin(w * 1.15 + .8)) * smoothstep(-120., -170., wp.x) * step(diffuseColor.g, diffuseColor.r) * plain;
      diffuseColor.rgb *= mix(1., .68 + .5 * layer, steep) * (.94 + .12 * fract(sin(floor(w * 5.)) * 43.7)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.022, .021, .034), glass);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .2, glass);');
  };
  rock.onBeforeCompile = dress(1); loose.onBeforeCompile = dress(0); loose.customProgramCacheKey = () => 'loose'; rock.shadowSide = loose.shadowSide = THREE.DoubleSide; // loose: boulders, without the bands of obsidian
  {
    const step = 1.2, nx = Math.round((AREA.x1 - AREA.x0) / step), nz = Math.round((AREA.z1 - AREA.z0) / step), p = [], c = [], index = [], sand = new THREE.Color(0x9c7f5c), red = new THREE.Color(0x8a5a40), dust = new THREE.Color(0xa08e70), grass = new THREE.Color(0x56703f), tint = new THREE.Color();
    for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) {
      const x = AREA.x0 + i * step, z = AREA.z0 + k * step, at = locate(x, z), out = at.d - halfWidth(at.s), edge = Math.min(i, k, nx - i, nz - k);
      p.push(x, canyonHeight(x, z) - (edge < 1 ? 14 : 0), z); tint.copy(sand).lerp(red, 0.5 + 0.5 * waves(x * 0.3, z * 0.3)); if (out < 0) tint.lerp(dust, 0.75); tint.lerp(grass, Math.max(ease(9, 14, out), ease(-104, -92, x) * ease(2, 6, at.d)) * 0.85); c.push(tint.r, tint.g, tint.b);
      if (i < nx && k < nz) { const a = k * (nx + 1) + i; index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(index); g.computeVertexNormals();
    const land = new THREE.Mesh(g, rock); land.castShadow = land.receiveShadow = true; scene.add(land);
  }
  const boxes = [], Y = (x, z) => floorY(locate(x, z).s) + 0.22 * waves(x, z) * ease(0.4, 3, Math.abs(locate(x, z).side));
  // The walls for the camera and as a second stop for the walker, as blocks behind the edge of the floor
  for (let x = AREA.x0; x < -94; x += 2.4) for (let z = AREA.z0; z < AREA.z1; z += 2.4) { const at = locate(x, z), out = at.d - halfWidth(at.s); if (out > 2.1 && out < 5.4) boxes.push(box(x, floorY(at.s) + 7, z, 2.4, 20, 2.4)); }
  const lump = (long, high, deep, seed, more = {}) => { const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)), n = 1 + 0.16 * Math.sin(v.x * 4 + seed) * Math.cos(v.z * 5 + seed * 2) + 0.07 * Math.sin(v.y * 9 + seed) + 0.05 * Math.sin(v.x * 11 + v.z * 13 + seed); if (more.flat) v.y = clamp(v.y * 1.7, -0.8, 0.9); p.setXYZ(i, v.x * long * n, v.y * high * n, v.z * deep * n); c.push(...(more.color ?? [0.66, 0.54, 0.4])); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, loose); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const own = (maps, tile, more, extra) => ({ material: new THREE.MeshStandardMaterial({ ...maps, vertexColors: true, ...more }), tile: [tile, tile], ...extra });
  const b = new Batch({ stone: own(stoneMaps, 3.6, { roughness: 0.92 }), steel: own({ normalMap: iron.normalMap, roughnessMap: iron.roughnessMap }, 1.8, { metalness: 0.5, roughness: 0.85 }), wood: own(set('oak_wood'), 1.6, { roughness: 0.8 }), cloth: { material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), tile: [1, 1] }, lamp: { material: new THREE.MeshStandardMaterial({ color: 0x20140a, emissive: 0xffb866, emissiveIntensity: 2.4, vertexColors: true }), tile: [1, 1], cast: false } }), ALL = { skip: '' };
  for (const [i, r] of CANYON.rocks.entries()) { const y = Y(r.x, r.z), m = lump(1.55, 2.5, 1.35, i * 1.7, { color: [0.4, 0.27, 0.16] }); m.position.set(r.x, y + 0.5, r.z); m.rotation.y = i * 1.3; boxes.push(box(r.x, y + 1.4, r.z, 2.3, 3.6, 2.3)); }
  for (const [i, e] of CANYON.eaves.entries()) { // a slab that hangs over the way, with its foot to windward; a white stroke and a lamp show it
    const w = halfWidth(e.s), q = placeAt(e.s, e.side * (w * 0.62 + 1.2)), y = floorY(e.s), turn = Math.atan2(-q.tz, q.tx), roof = lump(4.9, 0.95, w * 0.62 + 1.6, i * 2.3 + 1, { flat: true, color: [0.42, 0.29, 0.175] }); roof.position.set(q.x, y + 4.15, q.z); roof.rotation.y = turn; boxes.push(box(q.x, y + 4.1, q.z, 6.4, 1.5, 6.4));
    const f = placeAt(e.s + 4.5, e.side * (w - 1.1)), foot = lump(1.2, 3.1, 1.5, i + 5, { color: [0.36, 0.24, 0.145] }); foot.position.set(f.x, y + 1.6, f.z); foot.rotation.y = turn; boxes.push(box(f.x, y + 1.6, f.z, 1.9, 4.4, 1.9));
    const l = placeAt(e.s + 2.6, e.side * (w - 0.9)), m = placeAt(e.s - 3.6, e.side * (w * 0.5)); b.place(l.x, y, l.z, turn); b.box('wood', 0x8a6a48, 0, 0.7, 0, 0.12, 1.5, 0.12, ALL); b.box('lamp', 0xffffff, 0, 1.6, 0, 0.26, 0.34, 0.26, ALL); b.place(m.x, y, m.z, turn); b.box('cloth', 0xf0ead8, 0, 0.012, 0, 0.35, 0.02, w * 0.9, ALL);
  }
  for (const n of NOTES) { const q = placeAt(n.s, n.side), y = Y(q.x, q.z); n.at = [q.x, q.z]; b.place(q.x, y, q.z, Math.atan2(-q.tx, -q.tz)); b.box('wood', 0x8a6a48, 0, 0.7, 0, 0.14, 1.6, 0.14, ALL); b.box('wood', 0xb08a5e, 0, 1.45, 0.08, 1.3, 0.75, 0.08, ALL); for (let k = 0; k < 3; k++) b.box('steel', 0x2b2320, 0, 1.65 - k * 0.2, 0.13, 0.9, 0.04, 0.01, ALL); }
  // Pennants on poles: they stream before the gust is felt
  const flags = [30, 56, 74, 101, 122, 138, 155, 179, 201].map((s, i) => { const q = placeAt(s, (i % 2 ? -1 : 1) * (halfWidth(s) - 0.7)), y = Y(q.x, q.z), g = new THREE.PlaneGeometry(1.5, 0.42, 10, 1).translate(0.75, 0, 0), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.9, side: THREE.DoubleSide })); b.place(q.x, y, q.z); b.box('wood', 0x6e5740, 0, 1.6, 0, 0.08, 3.4, 0.08, ALL); m.position.set(q.x, y + 3, q.z); m.rotation.y = Math.atan2(q.tz, -q.tx); m.castShadow = true; scene.add(m); return { m, s, base: g.attributes.position.array.slice() }; });
  scene.add(b.meshes());

  // ── Obsidian: shards to gather, and the cleft where the tube lies ───
  const glassy = new THREE.MeshStandardMaterial({ color: 0x17151f, roughness: 0.14, metalness: 0.35, flatShading: true, emissive: 0x28243f, emissiveIntensity: 0.3 }), spike = new THREE.ConeGeometry(0.22, 1, 5).translate(0, 0.5, 0);
  const cluster = (x, z, n, size, seed) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(spike, glassy), a = i * 2.4 + seed; m.position.set(Math.cos(a) * size * 0.35 * (i ? 1 : 0), -0.05, Math.sin(a) * size * 0.35 * (i ? 1 : 0)); m.rotation.set(0.5 * Math.sin(a) * (i ? 1 : 0.2), a, -0.5 * Math.cos(a) * (i ? 1 : 0.2)); m.scale.set(size, size * (1.2 + 0.7 * Math.abs(Math.sin(a * 3))), size); m.castShadow = true; g.add(m); } g.position.set(x, Y(x, z), z); scene.add(g); return g; };
  const shards = CANYON.shards.map((q, i) => ({ ...q, id: i, group: cluster(q.x, q.z, 5, 0.55, i) }));
  for (let i = 0; i < 26; i++) { const s = 192 + (i * 7.3) % 27, side = (i % 2 ? 1 : -1) * (halfWidth(s) + 0.4 + (i * 1.7) % 2.4), q = placeAt(s, side), a = i * 0.7; if (Math.abs(s - 198) < 6 && side < 0) continue; cluster(q.x, q.z, 4, 1.5 + 0.9 * Math.abs(Math.sin(a * 2)), a); }
  const nest = placeAt(CANYON.nest, 0), nestY = Y(nest.x, nest.z); for (const [dx, dz, s] of [[2.3, 0.4, 2.2], [1.8, -1.6, 1.6], [1.7, 2, 1.8]]) { cluster(nest.x - dx, nest.z + dz, 5, s, s); boxes.push(box(nest.x - dx, nestY + 1, nest.z + dz, 1.6, 3, 1.6)); }
  const tube = new THREE.Group(), copper = new THREE.MeshStandardMaterial({ color: 0xc8793c, metalness: 0.85, roughness: 0.3 }); tube.add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.75, 14), copper)); for (const y of [-0.36, 0.36]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.08, 14), copper); cap.position.y = y; tube.add(cap); } scene.add(tube);
  const gleam = new THREE.PointLight(0xffb05a, 14, 9, 1.8); gleam.position.set(nest.x, nestY + 1.3, nest.z); scene.add(gleam);

  // ── Beasts, dust ────────────────────────────────────────────────────
  const canyon = createCanyon(), beetles = canyon.beetles.map((q) => { const m = createBeetle(); m.root.position.set(q.x, Y(q.x, q.z), q.z); m.root.rotation.y = Math.atan2(-q.tx, -q.tz); scene.add(m.root); return m; });
  const hawks = [0, 1, 2].map((i) => { const h = createHawk(); scene.add(h.root); return { ...h, i, at: V(0, 0, 0), from: V(0, 0, 0), was: V(0, 0, 0), away: 9 }; });
  const shade = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false })); scene.add(shade);
  const dust = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.03), new THREE.MeshBasicMaterial({ color: 0xf4e6c8, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }), 260), O = new THREE.Object3D(); dust.frustumCulled = false; scene.add(dust);
  const motes = Array.from({ length: 260 }, () => ({ s: Math.random() * 220, k: Math.random() * 2 - 1, up: 0.15 + 3.6 * Math.random() ** 1.5, v: 7 + 9 * Math.random() }));

  // ── Play ────────────────────────────────────────────────────────────
  let mode = 'menu', message = '', left = 0, audio = null, noise = null, whine = null, sound = true, held = false, trip = null, t = 0, was = 'calm', force = CANYON.base, seenBeetle = false, met = false;
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(FLAGS)) || {}; } catch { /* no storage: the quest is kept only here */ }
  const keep = (more) => { Object.assign(saved, more); try { localStorage.setItem(FLAGS, JSON.stringify(saved)); } catch { /* as above */ } };
  const got = new Set(Array.isArray(saved.f059_obsidian_shards) ? saved.f059_obsidian_shards : []); for (const q of shards) q.group.visible = !got.has(q.id);
  let lies = !saved.q3_has_tube && !saved.flag_f059_mirrorwater_rubbing_recovered; // is the tube in the cleft?
  const say = (text, seconds = 4) => { message = text; left = seconds; };
  const sfx = createSharedSfx({ map: { knock: { file: 'craft-anvil-strike.ogg', gain: 0.4 }, right: { file: 'gather-complete.ogg', gain: 0.6 }, fall: { file: '../boss_slam.ogg', gain: 0.45 }, gate: { file: '../boss_gate_open.ogg', gain: 0.4 }, alarm: { file: '../ui_alert.ogg', gain: 0.6 }, rush: { file: '../jump_whoosh.ogg', gain: 0.8 } }, getContext: () => audio, isEnabled: () => sound }), music = createMusic(['canyon']);
  function wake() { if (audio) return; try { audio = new AudioContext(); sfx.preload(); const buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate), d = buffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; [noise, whine] = [[360, 0.6], [1150, 14]].map(([hz, q]) => { const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(); s.buffer = buffer; s.loop = true; f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(audio.destination); s.start(); return g; }); } catch { audio = null; } }
  function cry(loud) { if (!audio || !sound) return; const n = audio.currentTime, o = audio.createOscillator(), g = audio.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(2300, n); o.frequency.exponentialRampToValueAtTime(1250, n + 0.9); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(loud, n + 0.05); g.gain.linearRampToValueAtTime(0, n + 0.95); o.connect(g).connect(audio.destination); o.start(n); o.stop(n + 1); }
  const targets = createInteractTargets({ range: 2.4, blocked: () => mode !== 'play' || !!trip }), use = () => { const id = targets.current?.id; if (id) targets.dispatch({ id: 'world.interact', target: id }); };
  const floors = [{ x0: AREA.x0, x1: -90.5, z0: AREA.z0, z1: AREA.z1, y: 0, at: Y }];
  /** Holds the walker on the floor of the canyon, and before a beetle that fills the way. */
  function hold(p, x0, z0) {
    let at = locate(p.x, p.z); const w = halfWidth(at.s) - 0.45; if (at.s > 0 && at.d > w) { const q = placeAt(at.s, clamp(at.side, -w, w)), k = at.s >= CANYON.length - 0.01 ? w / at.d : 1; if (k < 1) { const e = placeAt(CANYON.length); p.x = e.x + (p.x - e.x) * k; p.z = e.z + (p.z - e.z) * k; } else { p.x = q.x; p.z = q.z; } at = locate(p.x, p.z); }
    const c = canyon.shut(at); if (c) { const from = locate(x0, z0).s, q = placeAt(c.s + (from < c.s ? -1.76 : 1.76), at.side); p.x = q.x; p.z = q.z; }
  }
  const walker = createWalker({ canvas, camera, scene, stick: $('stick'), boxes, floors, push: CANYON.push, drag: CANYON.drag, windAt: (q) => (mode === 'play' ? windAt(q.x, q.z, canyon.t) : { x: 0, z: 0, power: 0 }), keep: hold, active: () => mode === 'play' && !trip, onUse: use }), { p } = walker;
  const near = (x, z) => Math.hypot(p.x - x, p.z - z), leave = () => { if (canyon.carrying) keep({ q3_accepted: true, q3_clue: true, q3_has_tube: true }); sfx.play('gate'); trip = { url: './index.html?spot=outpost', k: 0 }; };
  const knock = () => { sfx.play('knock'); if (!canyon.knock(p.x, p.z)) return say('甲蟲還趴得死緊，等一下再敲。', 2); say(seenBeetle ? '甲蟲抬起身子了！' : '甲蟲抬起身子在聽。要是這時有陣風灌進殼底……', 2.5); seenBeetle = true; };
  const here = () => locate(p.x, p.z), candidates = () => { const at = here(), low = canyon.beetles.find((q) => q.state === 'low' && Math.abs(at.s - q.s) < BEETLE.hear); return [
    { id: 'town', distance: near(-93, 4), range: 3.4, prompt: canyon.carrying ? '帶著銅管出谷，回哨站' : '出谷，回蓄風哨站', use: leave },
    ...NOTES.map((n, i) => ({ id: `note${i}`, distance: near(...n.at), prompt: n.name, use: () => say(n.text, 10) })),
    ...shards.map((q) => ({ id: `shard${q.id}`, distance: near(q.x, q.z), range: 2.2, available: !got.has(q.id), prompt: '採集黑曜晶石', use: () => { got.add(q.id); q.group.visible = false; keep({ f059_obsidian_shards: [...got] }); sfx.play('right'); say(oreCount(saved) === ORE_NEEDED && !saved.flag_f059_windmill_three_repaired ? `黑曜晶石 ${got.size} 塊，夠重鑄三號風車的軸承了。磨坊街的安迪用得上。` : `黑曜晶石（${got.size}／${shards.length}）`, 4); } })),
    { id: 'tube', distance: near(nest.x, nest.z), range: 2.6, available: lies && !canyon.carrying, prompt: '拾起卡在裂隙裡的銅管', use: () => { canyon.take(); sfx.play('right'); cry(0.12); say(met ? '又拿回來了。風停時躲在岩簷下，風起再跑。' : '是塔莉亞的拓片銅管！頭頂的剪風鷹盯上它了。風停時躲在岩簷下（地上有白線），風起再順風跑。', 8); met = true; } },
    { id: 'knock', distance: low ? 2 : 99, available: !!low, prompt: '敲岩壁，引甲蟲抬身', use: knock }
  ]; };
  const hud = createStatusHud({ name: 'floor-059-canyon', foldAfter: 1e9 }), menu = $('menu');
  function show(title, text, button) { mode = 'menu'; walker.drop(); if (document.pointerLockElement) document.exitPointerLock(); $('menu-title').textContent = title; $('menu-text').textContent = text; $('go').textContent = button; if (!menu.open) menu.showModal(); $('go').focus(); document.body.dataset.mode = mode; }
  const pause = () => { if (mode === 'play' && !trip) music.setIntensity(0.4), show('暫停', '離開峽谷前，銅管還不算到手。', '繼續'); };
  function enter() { wake(); music.unlock(); if (!music.activeId) music.play('canyon'); music.setIntensity(1); held = false; if (menu.open) menu.close(); mode = 'play'; document.body.dataset.mode = mode; canvas.focus(); if (!touch) try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* drag to look */ } }
  $('go').addEventListener('click', enter); menu.addEventListener('cancel', (e) => { e.preventDefault(); enter(); }); $('pause').addEventListener('click', pause); $('use').addEventListener('click', use);
  $('sound').addEventListener('click', () => { sound = !sound; music.setMuted(!sound); $('sound').textContent = sound ? '聲音：開' : '聲音：關'; $('sound').setAttribute('aria-pressed', sound); });
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas) held = true; else if (held) { held = false; pause(); } });
  addEventListener('keydown', (e) => { if (e.code === 'KeyP') pause(); }); addEventListener('blur', pause);
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

  function fly(dt, at) { // two circle above the cleft or above whoever carries the tube; the first one stoops
    const over = canyon.carrying ? V(p.x, p.y, p.z) : V(nest.x, nestY, nest.z), d = canyon.dive;
    for (const h of hawks) {
      h.was.copy(h.at); const a = t * 0.42 + h.i * 2.1, home = V(over.x + Math.cos(a) * (10 + h.i * 3), over.y + 19 + h.i * 3 + Math.sin(t * 0.7 + h.i), over.z + Math.sin(a) * (10 + h.i * 3)); let tuck = 0, beat = 0.25 + 0.4 * Math.max(0, Math.sin(t * 0.5 + h.i * 2));
      if (h.i === 0 && d) { if (h.away !== 0) { h.from.copy(h.at); h.away = 0; } h.at.lerpVectors(h.from, V(p.x, p.y + 1.5, p.z), d.k * d.k); tuck = 1; beat = 0; } else { if (h.away === 0) h.away = 0.01; if (h.at.lengthSq() < 1) h.at.copy(home); h.away += dt; h.at.lerp(home, Math.min(1, dt * 0.9)); }
      h.root.position.copy(h.at); const v = h.at.clone().sub(h.was); if (v.lengthSq() > 1e-6) { const yaw = Math.atan2(v.x, v.z), turn = Math.atan2(Math.sin(yaw - h.root.rotation.y), Math.cos(yaw - h.root.rotation.y)), pitch = -Math.asin(clamp(v.y / v.length(), -1, 1)); h.root.rotation.order = 'YXZ'; h.root.rotation.y += turn * Math.min(1, dt * 6); h.root.rotation.x += (pitch * 0.9 - h.root.rotation.x) * Math.min(1, dt * 6); h.root.rotation.z += (clamp(-turn * 2, -0.6, 0.6) - h.root.rotation.z) * Math.min(1, dt * 3); } h.pose(t + h.i, tuck, beat);
    }
    const k = d ? d.k : canyon.carrying ? 0.25 * Math.min(1, canyon.bare) : 0; shade.position.set(p.x, Y(p.x, p.z) + 0.05, p.z); shade.scale.setScalar(2.6 - 1.4 * k); shade.material.opacity += (0.5 * k - shade.material.opacity) * Math.min(1, dt * 8);
  }
  function step(dt, way) {
    t += dt; left = Math.max(0, left - dt);
    if (trip) { trip.k += dt / 0.9; $('fade').style.opacity = Math.min(1, trip.k * 2); if (trip.k > 0.5 && trip.url) { location.href = trip.url; trip.url = ''; mode = 'gone'; } }
    walker.step(dt, way); const at = here();
    if (mode === 'play' && !trip) {
      const e = canyon.update(dt, p), g = gustAt(canyon.t);
      if (e === 'over') { sfx.play('fall'); say('陣風灌進殼底，把甲蟲掀翻了！', 3.5); } if (e === 'missed') say('風沒跟上，甲蟲又趴下了。聽到風聲變尖時再敲。', 3.5);
      if (e === 'dive') { cry(0.2); sfx.play('alarm'); say('鷹俯衝下來了！躲進岩簷！', 2); } if (e === 'broke') say('鷹拉起來飛走了。', 2); if (e === 'snatched') { sfx.play('rush'); cry(0.2); say('銅管被剪風鷹叼走了！牠飛回谷底的裂隙，得再拿一次。', 6); }
      if (g.phase !== was && left === 0) { if (g.phase === 'warn') say(canyon.carrying ? '風起了，順風跑！' : '風聲變尖了，快躲到岩石後面！', 1.8); } was = g.phase;
      const b = canyon.beetles.find((q) => q.state === 'low' && Math.abs(q.s - at.s) < 14); if (b && !seenBeetle && left === 0) { say('一隻黑曜甲蟲把窄口塞滿了。硬推推不動，殼也敲不破。', 4); }
    }
    const g = gustAt(canyon.t), lee = inLee(at), eave = underEave(at); force += (g.power - force) * Math.min(1, dt * 6);
    beetles.forEach((m, i) => { if (Math.abs(canyon.beetles[i].s - at.s) < 90) m.update(dt, t, canyon.beetles[i], force); }); fly(dt, at);
    if (canyon.carrying) { tube.position.set(p.x - Math.sin(p.yaw) * 0.3, p.y + 1.15, p.z - Math.cos(p.yaw) * 0.3); tube.rotation.set(0, p.yaw, 0.9); } else { tube.position.set(nest.x, nestY + 0.55, nest.z); tube.rotation.set(0.5, 0.6, 0.7); } tube.visible = lies; gleam.visible = lies && !canyon.carrying;
    motes.forEach((m, i) => { m.s -= m.v * (0.25 + 1.15 * force) * dt; if (m.s < Math.max(0, at.s - 32) || m.s > at.s + 34) m.s = Math.min(CANYON.length, at.s + 4 + 30 * Math.random()); const q = placeAt(m.s, m.k * (halfWidth(m.s) - 0.5)); O.position.set(q.x, floorY(m.s) + 0.2 + m.up, q.z); O.rotation.set(0, Math.atan2(-q.tz, q.tx), 0); O.scale.set(0.25 + 1.2 * force, 0.7, 1); O.updateMatrix(); dust.setMatrixAt(i, O.matrix); }); dust.instanceMatrix.needsUpdate = true; dust.material.opacity = 0.08 + 0.22 * force;
    for (const f of flags) { if (Math.abs(f.s - at.s) > 50) continue; const P = f.m.geometry.attributes.position, w = g.phase === 'warn' ? Math.max(force, 0.6) : force; for (let i = 0; i < P.count; i++) { const x = f.base[i * 3]; P.setXYZ(i, x * (0.35 + 0.65 * w), f.base[i * 3 + 1] - x * (1 - w) * 0.75, Math.sin(x * 5 - t * 13 + f.s) * 0.12 * x * w); } P.needsUpdate = true; }
    if (noise) { const on = sound && mode === 'play' ? 1 : 0; noise.gain.setTargetAtTime(on * (0.05 + 0.4 * force * (lee ? 0.45 : 1)), audio.currentTime, 0.15); whine.gain.setTargetAtTime(on * (g.phase === 'warn' ? 0.5 : 0.22 * force), audio.currentTime, 0.12); }
    const target = targets.update(candidates()); $('prompt').hidden = $('use').hidden = !target; if (target) { $('prompt').textContent = `F・${target.prompt}`; $('use').textContent = target.prompt; }
    $('facing').textContent = `面向${['北', '東北', '東', '東南', '南', '西南', '西', '西北'][((Math.round(-walker.yaw / (Math.PI / 4)) % 8) + 8) % 8]}`;
    const wind = `${(4 + 11 * force).toFixed(0)} m/s`, blocked = canyon.beetles.find((q) => (q.state === 'low' || q.state === 'up') && q.s > at.s && q.s - at.s < 12);
    hud.render({ place: `剪風峽谷　${wind}`, message: left > 0 ? message : '', ready: true, status: '',
      objective: mode !== 'play' ? '' : canyon.dive ? '躲進岩簷！' : canyon.carrying ? (eave ? (g.phase === 'calm' ? '岩簷下：鷹看不到你。等風起' : '風起了，順風跑！') : g.phase === 'calm' ? '風停了，鷹在上面。找岩簷躲' : `順風出谷（還有 ${Math.round(at.s)} 公尺）`) : blocked ? '甲蟲堵路：等風聲變尖時敲岩壁' : at.s > 200 ? (lies ? '在黑曜風巢裂隙找銅管' : '谷底：黑曜風巢裂隙') : lee ? (g.phase === 'calm' ? '風停了，往前跑！' : '這裡擋得住風') : `逆風往谷底（${Math.round(at.s)}／${CANYON.nest} 公尺）`,
      hints: mode === 'play' && !touch ? ['WASD 移動　Shift 奔跑　滑鼠轉視角', 'F 互動　P 暫停', canyon.carrying ? '地上有白線的地方就是岩簷' : '黃旗飄起來，陣風就到了'] : [] });
  }
  { const q = placeAt(3); walker.put(q.x, Y(q.x, q.z), q.z, Math.atan2(-q.tx, -q.tz)); }
  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame); const dt = Math.min(0.05, clock.getDelta()); step(dt);
    if (sky) sky.update(dt); sun.target.position.set(Math.round(p.x / 8) * 8, -4, Math.round(p.z / 8) * 8);
    renderer.render(scene, camera);
  }
  const room = { renderer, scene, camera, walker, canyon, step, use, enter, hawks, nest, got, Y, get t() { return t; }, get trip() { return trip; }, get mode() { return mode; }, get sky() { return sky; } };
  show('剪風峽谷', lies ? '塔莉亞的拓片銅管被風捲進谷底的裂隙。去程逆風：風停才走，風來就躲到岩石後面。窄口有黑曜甲蟲堵著，要借陣風把牠掀翻。' : '銅管已經拿回去了。谷裡還有黑曜晶石可以採。去程逆風：風停才走，風來就躲到岩石後面。', '進入峽谷');
  frame();
  return room;
}
