// 第 33 層場景：沙丘、西部小鎮、礦坑、沉沙廢都、鬥場與鋼骨。全部程序建模，只借用第 1 層的 CC0 材質貼圖。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TOWN, ARENA, MINE, BUILDINGS, BELLS, WORLD_R, inTown } from './data.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
function mulberry(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export function height(x, z) {
  const dune = 2.6 * Math.sin(x * .031 + Math.sin(z * .017) * 1.6) + 1.9 * Math.sin(z * .041 + x * .013)
    + 4.2 * (1 - Math.abs(Math.sin((x * .55 + z) * .023 + Math.sin(x * .02) * .8))) - 1.4;
  const town = smooth(.95, 1.7, Math.hypot((x - TOWN.x) / TOWN.rx, (z - TOWN.z) / TOWN.rz));
  const arena = smooth(ARENA.r - 1, ARENA.r + 22, Math.hypot(x - ARENA.x, z - ARENA.z));
  const mine = smooth(16, 40, Math.hypot(x - MINE.x, z - MINE.z));
  const ruins = .28 + .72 * Math.max(smooth(70, 110, Math.abs(x)), smooth(-70, -35, z));
  const road = .35 + .65 * smooth(5, 26, Math.abs(x));
  return dune * town * arena * mine * ruins * road;
}

/** 依材質合批；UV 用世界座標投影，木板與石磚的尺度就不會被拉長。 */
function batcher() {
  const bins = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  return {
    add(key, geo, [x, y, z], { rot = [0, 0, 0], scale = [1, 1, 1], color = 0xffffff, uv = .25, parent = null } = {}) {
      let g = geo.index ? geo.toNonIndexed() : geo.clone();
      m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(...rot)), new THREE.Vector3(...scale));
      if (parent) m.premultiply(parent);
      g.applyMatrix4(m);
      for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
      const p = g.attributes.position, n = g.attributes.normal, t = new Float32Array(p.count * 2), c = new Float32Array(p.count * 3), col = new THREE.Color(color);
      for (let i = 0; i < p.count; i++) {
        const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
        const u = ay > ax && ay > az ? [p.getX(i), p.getZ(i)] : ax > az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
        t[i * 2] = u[0] * uv; t[i * 2 + 1] = u[1] * uv; col.toArray(c, i * 3);
      }
      g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key).push(g);
    },
    flush(scene, mats) {
      for (const [key, list] of bins) {
        const mesh = new THREE.Mesh(mergeGeometries(list), mats[key]);
        mesh.castShadow = key !== 'glass'; mesh.receiveShadow = true; scene.add(mesh);
        list.forEach(g => g.dispose());
      }
      bins.clear();
    },
  };
}
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 12), cone = new THREE.ConeGeometry(1, 1, 12), ball = new THREE.IcosahedronGeometry(1, 2);

function sandTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256), r = mulberry(5);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const T = Math.PI * 2 / 256, w = Math.sin(y * T * 11 + Math.sin(x * T * 2) * 1.5 + Math.sin(x * T * 5) * .4) * .5 + .5;
    const v = 120 + w * 95 + (r() - .5) * 40, i = (y * 256 + x) * 4;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(130, 130); t.anisotropy = 8; return t;
}
function signTexture([zh, en]) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#d9c39a'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#4a2a18'; g.lineWidth = 8; g.strokeRect(9, 9, 494, 110);
  g.fillStyle = '#3a2013'; g.textAlign = 'center'; g.font = '900 56px "Noto Serif TC","Songti TC",serif'; g.fillText(zh, 256, 68); g.font = '700 27px Rockwell,"Roboto Slab",Georgia,serif'; g.fillText(en, 256, 104);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildWorld(scene) {
  const B = batcher(), R = mulberry(3300), solids = [], movers = [], lamps = [];
  const tex = (n, srgb) => { const t = new THREE.TextureLoader().load(new URL(`../floor-001/textures/pbr/${n}.webp`, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const pbr = (n, o = {}) => new THREE.MeshStandardMaterial({ map: tex(n + '_diff', true), normalMap: tex(n + '_nor'), roughnessMap: tex(n + '_rough'), vertexColors: true, ...o });
  // color 把第 1 層的深色貼圖換算成中性灰階，實際顏色交給頂點色
  const mats = {
    wood: pbr('oak_wood', { roughness: 1, color: new THREE.Color(7.11, 14, 14) }), stone: pbr('castle_stone', { roughness: 1, color: new THREE.Color(3.14, 4.08, 6.87) }), plaster: pbr('plaster', { roughness: 1, color: new THREE.Color(2.27, 3.02, 4.12) }),
    iron: pbr('dark_iron', { metalness: .35, roughness: 1, color: new THREE.Color(13.21, 14, 14) }),
    plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }), rock: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }),
    glass: new THREE.MeshStandardMaterial({ color: 0x3c4a4e, roughness: .25, metalness: .4, emissive: 0xffa84a, emissiveIntensity: 0, vertexColors: true }),
  };
  const solidBox = (x, z, hx, hz) => solids.push({ x, z, hx, hz }), solidCircle = (x, z, r) => solids.push({ x, z, r });

  // ── 沙地 ──
  const ground = new THREE.PlaneGeometry(580, 580, 290, 290).rotateX(-Math.PI / 2), gp = ground.attributes.position, gc = new Float32Array(gp.count * 3);
  const cA = new THREE.Color(0xc98f52), cB = new THREE.Color(0xe9c48a), cT = new THREE.Color(0xa87b50), cR = new THREE.Color(0xb98a5f), cc = new THREE.Color();
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), h = height(x, z), r = Math.hypot(x, z);
    gp.setY(i, h - smooth(272, 288, r) * 60);
    cc.copy(cA).lerp(cB, clamp(.45 + h * .09)); if (inTown(x, z)) cc.lerp(cT, .55 * (1 - smooth(4, 14, Math.abs(x)))); if (z < -60 && Math.abs(x) < 90) cc.lerp(cR, .5);
    cc.toArray(gc, i * 3);
  }
  ground.setAttribute('color', new THREE.BufferAttribute(gc, 3)); ground.computeVertexNormals();
  const st = sandTexture(), sand = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, bumpMap: st, bumpScale: 2.2, roughnessMap: null }));
  sand.receiveShadow = true; scene.add(sand);

  // ── 西部小鎮 ──
  const loader = [];
  for (const b of BUILDINGS) {
    const s = b.side, x = s * (13.5 + b.d / 2), fx = s * 13.5, P = 3, dark = new THREE.Color(b.color).multiplyScalar(.62).getHex(), trim = 0xe0d0ac;
    B.add('wood', box, [x, b.h * .42, b.z], { scale: [b.d, b.h * .84, b.w], color: b.color, uv: .35 });
    for (const k of [-1, 1]) B.add('wood', box, [x, b.h * .84 + .55, b.z + k * b.w * .25], { scale: [b.d + .5, .16, b.w * .54], rot: [k * .26, 0, 0], color: 0x5c4a3c, uv: .35 });
    // 假立面：比屋頂高一截的門面，是西部街屋的招牌輪廓
    B.add('wood', box, [fx, b.h * .56, b.z], { scale: [.35, b.h * 1.12, b.w + .5], color: b.color, uv: .35 });
    B.add('wood', box, [fx - s * .1, b.h * 1.12 + .1, b.z], { scale: [.75, .28, b.w + 1], color: trim, uv: .5 });
    for (let i = 0; i < 3; i++) B.add('wood', box, [fx, b.h * 1.12 + .35 + i * .34, b.z], { scale: [.33, .36, b.w * (.52 - i * .14)], color: i === 2 ? trim : b.color, uv: .35 });
    // 門廊與木棧道
    B.add('wood', box, [fx - s * P / 2, .16, b.z], { scale: [P, .32, b.w + .5], color: 0x9b7a54, uv: .45 });
    B.add('wood', box, [fx - s * P / 2, 3.25, b.z], { scale: [P + .3, .14, b.w + .7], rot: [0, 0, s * .1], color: dark, uv: .45 });
    const posts = Math.round(b.w / 3.6);
    for (let i = 0; i <= posts; i++) {
      const pz = b.z - b.w / 2 + i * b.w / posts; if (Math.abs(pz - b.z) < 1) continue;
      B.add('wood', box, [fx - s * (P - .2), 1.65, pz], { scale: [.18, 2.9, .18], color: trim }); solidCircle(fx - s * (P - .2), pz, .16);
      B.add('wood', box, [fx - s * (P - .2), 2.85, pz], { scale: [.12, .12, 1], color: trim });
    }
    for (const k of [-1, 1]) B.add('wood', box, [fx - s * (P - .2), 1.02, b.z + k * (b.w / 4 + .55)], { scale: [.09, .1, b.w / 2 - 1.2], color: trim });
    // 門窗
    B.add('wood', box, [fx - s * .2, 1.5, b.z], { scale: [.12, 2.4, 1.5], color: 0x3a261a });
    for (const k of [-1, 1]) if (b.id === 'saloon') B.add('wood', box, [fx - s * .42, 1.45, b.z + k * .4], { scale: [.08, 1.15, .72], rot: [0, k * s * .35, 0], color: 0xc08a52 });
    const floors = b.h > 8 ? [1.9, 5.1] : [1.9];
    for (const y of floors) for (const k of [-1, 1]) for (const o of b.w > 12 ? [.24, .4] : [.32]) {
      B.add('wood', box, [fx - s * .2, y, b.z + k * b.w * o], { scale: [.1, 1.7, 1.35], color: trim });
      B.add('glass', box, [fx - s * .25, y, b.z + k * b.w * o], { scale: [.1, 1.4, 1.05] });
      B.add('wood', box, [fx - s * .31, y, b.z + k * b.w * o], { scale: [.06, .07, 1.05], color: trim });
      B.add('wood', box, [fx - s * .31, y, b.z + k * b.w * o], { scale: [.06, 1.4, .07], color: trim });
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(7.2, b.w * .62), Math.min(1.8, b.w * .155)), new THREE.MeshStandardMaterial({ map: signTexture(b.sign), roughness: .9 }));
    sign.position.set(fx - s * .24, b.h * .56 + (floors.length > 1 ? 2.55 : 1.5), b.z); sign.rotation.y = -s * Math.PI / 2; scene.add(sign);
    solidBox(x, b.z, b.d / 2 + .3, b.w / 2 + .3);
    const lx = fx - s * (P - .5), lz = b.z + b.w * .28;
    B.add('iron', cyl, [lx, 2.6, lz], { scale: [.13, .3, .13] }); lamps.push([lx, 2.45, lz]);
    // 拴馬樁、木桶、木箱、飲水槽
    if (R() > .35) { for (const k of [-1, 1]) B.add('wood', cyl, [s * 9.4, .55, b.z + 2.6 + k * 1.2], { scale: [.08, 1.1, .08], color: 0x7a5a3c }); B.add('wood', cyl, [s * 9.4, .98, b.z + 2.6], { scale: [.06, 2.9, .06], rot: [Math.PI / 2, 0, 0], color: 0x7a5a3c }); solidBox(s * 9.4, b.z + 2.6, .2, 1.4); }
    for (let i = 0; i < 3; i++) { const bz = b.z - b.w / 2 + .9 + i * .85, r = .36; if (R() > .45) { B.add('wood', cyl, [fx - s * .75, .32 + .48, bz], { scale: [r, .96, r], color: 0x8a6238 }); for (const y of [.55, 1.05]) B.add('iron', cyl, [fx - s * .75, y, bz], { scale: [r + .02, .06, r + .02], color: 0xa06a48 }); } }
  }
  // 轉移門：砂岩雙柱與鏽鐵環
  const gate = new THREE.Group(); gate.position.set(0, 0, 126); scene.add(gate);
  for (let i = 0; i < 3; i++) B.add('stone', cyl, [0, .12 + i * .16, 126], { scale: [5 - i * .7, .2, 5 - i * .7], color: 0xe0b682, uv: .3 });
  for (const k of [-1, 1]) { B.add('stone', box, [k * 2.9, 3.1, 126], { scale: [1.1, 6.2, 1.1], color: 0xe0b682, uv: .3 }); B.add('stone', box, [k * 2.9, 6.4, 126], { scale: [1.5, .5, 1.5], color: 0xc99a68 }); solidCircle(k * 2.9, 126, .9); }
  B.add('stone', box, [0, 7, 126], { scale: [8, .8, 1.3], color: 0xd8ac78, uv: .3 }); B.add('iron', new THREE.TorusGeometry(2.1, .14, 10, 48), [0, 3.4, 126], { color: 0xc07a50 });
  const portal = new THREE.Mesh(new THREE.CircleGeometry(2, 48), new THREE.MeshBasicMaterial({ color: 0x2f8fd0, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); portal.position.y = 3.4; gate.add(portal);
  movers.push((dt, t) => { portal.material.opacity = .28 + Math.sin(t * 1.7) * .08; });
  // 教堂在轉移門後方
  B.add('plaster', box, [0, 3.6, 150], { scale: [9, 7.2, 14], color: 0xe6d8bc, uv: .3 }); for (const k of [-1, 1]) B.add('wood', box, [k * 2.55, 8.35, 150], { scale: [6.2, .22, 15], rot: [0, 0, -k * .52], color: 0x5c4436 });
  B.add('plaster', box, [0, 7, 142.2], { scale: [3.8, 14, 3.4], color: 0xe6d8bc, uv: .3 }); B.add('wood', new THREE.ConeGeometry(1, 1, 4), [0, 16, 142.2], { scale: [3, 4.2, 3], rot: [0, Math.PI / 4, 0], color: 0x5c4436 });
  B.add('wood', box, [0, 1.6, 140.45], { scale: [1.8, 3.2, .16], color: 0x4a2f1f }); B.add('glass', new THREE.CylinderGeometry(1, 1, 1, 20), [0, 5.8, 140.45], { scale: [.9, .12, .9], rot: [Math.PI / 2, 0, 0] });
  B.add('wood', box, [0, 11.2, 140.45], { scale: [1.7, 2.2, .1], color: 0x2a1c14 }); solidBox(0, 149, 4.8, 8.7);
  // 水塔
  const wt = [31, 118];
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { B.add('wood', box, [wt[0] + a * 1.7, 4, wt[1] + b * 1.7], { scale: [.3, 8, .3], rot: [b * .05, 0, -a * .05], color: 0x7a5a3c }); solidCircle(wt[0] + a * 1.8, wt[1] + b * 1.8, .3); }
  for (const y of [2.4, 5.2]) for (const k of [-1, 1]) { B.add('wood', box, [wt[0], y, wt[1] + k * 1.75], { scale: [4.2, .16, .12], rot: [0, 0, k * .5], color: 0x7a5a3c }); B.add('wood', box, [wt[0] + k * 1.75, y, wt[1]], { scale: [.12, .16, 4.2], rot: [k * .5, 0, 0], color: 0x7a5a3c }); }
  B.add('wood', cyl, [wt[0], 8.1, wt[1]], { scale: [2.9, .25, 2.9], color: 0x6b4d34 }); B.add('wood', new THREE.CylinderGeometry(1, 1, 1, 24), [wt[0], 10.1, wt[1]], { scale: [2.5, 3.8, 2.5], color: 0x9a7048, uv: .5 });
  for (const y of [8.8, 10.1, 11.4]) B.add('iron', new THREE.CylinderGeometry(1, 1, 1, 24), [wt[0], y, wt[1]], { scale: [2.55, .1, 2.55], color: 0xc07a50 }); B.add('wood', new THREE.ConeGeometry(1, 1, 24), [wt[0], 12.8, wt[1]], { scale: [2.9, 1.7, 2.9], color: 0x5c4436 });
  // 風車
  const wm = [-33, 117];
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.add('wood', box, [wm[0] + a * .85, 6, wm[1] + b * .85], { scale: [.2, 12.2, .2], rot: [-b * .09, 0, a * .09], color: 0x8a6a48 });
  for (const y of [3, 6, 9]) for (const k of [-1, 1]) B.add('wood', box, [wm[0], y, wm[1] + k * (1.4 - y * .09)], { scale: [2.6 - y * .15, .1, .1], rot: [0, 0, k * .4], color: 0x8a6a48 });
  solidBox(wm[0], wm[1], 1.4, 1.4);
  const rotor = new THREE.Group(); rotor.position.set(wm[0], 12.3, wm[1] - .9); const vane = new THREE.BoxGeometry(.42, 2.1, .04), vm = new THREE.MeshStandardMaterial({ color: 0xb8a48a, roughness: .7, metalness: .4 });
  for (let i = 0; i < 14; i++) { const v = new THREE.Mesh(vane, vm), a = i / 14 * Math.PI * 2; v.position.set(Math.sin(a) * 1.55, Math.cos(a) * 1.55, 0); v.rotation.set(0, .5, -a, 'ZYX'); v.castShadow = true; rotor.add(v); }
  scene.add(rotor); movers.push((dt, t) => { rotor.rotation.z += dt * (1.5 + Math.sin(t * .3)); });

  // ── 礦坑與礦車軌道 ──
  {
    const { x, z } = MINE;
    for (let i = 0; i < 9; i++) { const a = -2.5 + i * .42, r = 21 + R() * 5, s = 9 + R() * 7; B.add('rock', ball, [x - 6 + Math.cos(a + Math.PI) * r * .8, 3, z + Math.sin(a) * r], { scale: [s, s * (1 + R() * .7), s], rot: [R(), R() * 6, R()], color: [0xb4683c, 0xc47c4a, 0xa65c36][i % 3] }); solidCircle(x - 6 - Math.cos(a) * r * .8, z + Math.sin(a) * r, s * .85); }
    for (let i = 0; i < 4; i++) { const px = x - 4 - i * 2.4; for (const k of [-1, 1]) B.add('wood', box, [px, 2, z + k * 2.1], { scale: [.45, 4, .45], color: 0x7a5636 }); B.add('wood', box, [px, 4.1, z], { scale: [.5, .5, 5.2], color: 0x7a5636 }); }
    B.add('plain', box, [x - 13, 2.2, z], { scale: [.4, 4.4, 4.4], color: 0x120c08 }); solidBox(x - 14, z, 1.5, 4);
    B.add('stone', box, [x + 11, .55, z + 8], { scale: [2.4, 1.1, 1.6], color: 0x9a6a48 }); B.add('iron', box, [x + 13.4, .95, z + 7.2], { scale: [1.1, .28, .45], color: 0x9a8a80 }); B.add('wood', cyl, [x + 13.4, .4, z + 7.2], { scale: [.42, .8, .42], color: 0x6a4a30 }); solidCircle(x + 12, z + 8, 1.6);
    B.add('wood', box, [x + 12, 3.7, z + 8.5], { scale: [6.5, .16, 5], rot: [.12, 0, 0], color: 0x6a4a35 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { B.add('wood', box, [x + 12 + a * 3, 1.8, z + 8.5 + b * 2.2], { scale: [.2, 3.7, .2], color: 0x7a5636 }); solidCircle(x + 12 + a * 3, z + 8.5 + b * 2.2, .2); }
    const A = new THREE.Vector2(x - 10, z), E = new THREE.Vector2(-34, 56), dir = E.clone().sub(A), L = dir.length(), yaw = Math.atan2(dir.x, dir.y); dir.normalize();
    for (let d = 0; d < L; d += 1.15) { const px = A.x + dir.x * d, pz = A.y + dir.y * d, y = height(px, pz); B.add('wood', box, [px, y + .04, pz], { scale: [2, .14, .3], rot: [0, yaw, 0], color: 0x6a4c34 });
      const y2 = height(px + dir.x * 1.15, pz + dir.y * 1.15); for (const k of [-1, 1]) B.add('iron', box, [px + dir.y * k * .62 + dir.x * .57, (y + y2) / 2 + .17, pz - dir.x * k * .62 + dir.y * .57], { scale: [.08, .13, 1.2], rot: [-Math.atan2(y2 - y, 1.15), yaw, 0, 'YXZ'], color: 0xb87650 }); }
    for (const d of [24, 27.2, 78]) { const px = A.x + dir.x * d, pz = A.y + dir.y * d, y = height(px, pz); B.add('iron', box, [px, y + .95, pz], { scale: [1.5, 1, 2.3], rot: [0, yaw, 0], color: 0xa8623e }); B.add('rock', ball, [px, y + 1.4, pz], { scale: [.65, .45, 1], rot: [0, yaw, 0], color: 0x7d6655 }); solidCircle(px, pz, 1.3); }
  }

  // ── 沉沙廢都：半埋的砂岩樓塔、拱廊與鏽蝕鋼骨 ──
  const SAND = [0xd9a468, 0xc98f58, 0xe2b57c, 0xb97f50];
  const pick = a => a[Math.floor(R() * a.length)];
  function tower(x, z, w, h, tilt) {
    const y = height(x, z) - 1.5, col = pick(SAND), M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt[0], 0, tilt[1])), new THREE.Vector3(1, 1, 1));
    const add = (p, s, c = col, k = 'stone', r) => B.add(k, box, p, { scale: s, color: c, uv: .16, parent: M, rot: r });
    const levels = Math.ceil(h / 4.2);
    for (let l = 0; l < levels; l++) {
      const ww = w * (1 - l * .035), yy = l * 4.2; add([0, yy + 2.1, 0], [ww, 4.2, ww]); add([0, yy + 4.15, 0], [ww + .55, .38, ww + .55], pick(SAND));
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = -1; i <= 1; i++) if (R() > .14) {
        const o = i * ww * .29; add([dx * ww / 2 + dz * o, yy + 2.2, dz * ww / 2 + dx * o], [dx ? .16 : ww * .15, 2.1, dz ? .16 : ww * .15], 0x3c2618, 'plain'); }
    }
    const top = levels * 4.2, W = w * (1 - levels * .035); // 崩塌的頂部
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, hh = .6 + R() * 4.2; add([Math.cos(a) * W * .42, top + hh / 2, Math.sin(a) * W * .42], [W * .26, hh, W * .26]); }
    if (R() > .3) for (let i = 0; i < 4; i++) add([(R() - .5) * W * .7, top + 2.2, (R() - .5) * W * .7], [.22, 5 + R() * 5, .22], 0xb5623a, 'iron', [(R() - .5) * .5, 0, (R() - .5) * .5]);
    solidBox(x, z, w / 2 + .5, w / 2 + .5);
    for (let i = 0; i < 6; i++) { const a = R() * 6.28, d = w * (.65 + R() * .5), s = .5 + R() * 1.3, rx = x + Math.cos(a) * d, rz = z + Math.sin(a) * d; B.add('stone', box, [rx, height(rx, rz) + s * .2, rz], { scale: [s * 1.5, s, s], rot: [R(), R() * 6, R()], color: pick(SAND), uv: .2 }); }
  }
  for (let gz = -72; gz >= -158; gz -= 21) for (const gx of [-78, -58, -36, -17, 17, 36, 58, 78]) {
    const x = gx + (R() - .5) * 6, z = gz + (R() - .5) * 7, w = 7 + R() * 5;
    if (R() < .22 || BELLS.some(b => Math.hypot(b.x - x, b.z - z) < w * .7 + 6)) continue;
    tower(x, z, w, 6 + R() * 16 + (Math.abs(gx) > 50 ? 8 : 0), [(R() - .5) * .16, (R() - .5) * .16]);
  }
  function column(x, z, h, broken) { const y = height(x, z); B.add('stone', cyl, [x, y + h / 2 - .4, z], { scale: [.62, h, .62], color: 0xe2b57c, uv: .3 }); B.add('stone', box, [x, y + .1, z], { scale: [1.8, .6, 1.8], color: 0xc98f58 }); if (!broken) B.add('stone', box, [x, y + h - .3, z], { scale: [1.7, .5, 1.7], color: 0xc98f58 }); solidCircle(x, z, .9); }
  for (let z = -64; z >= -164; z -= 10) for (const k of [-1, 1]) { const br = R() < .45; column(k * 8.2, z, br ? 2 + R() * 3 : 7, br); }
  for (const z of [-60, -110, -160]) { const y = height(0, z); for (const k of [-1, 1]) { B.add('stone', box, [k * 5.6, y + 4, z], { scale: [2.4, 9, 2.6], color: 0xd9a468, uv: .16 }); solidBox(k * 5.6, z, 1.4, 1.5); }
    B.add('stone', new THREE.TorusGeometry(4.6, 1.15, 8, 24, Math.PI), [0, y + 7.6, z], { scale: [1.05, .85, 1.3], color: 0xe2b57c, uv: .16 }); }
  // 沉鐘：玩家要敲的三口鐘
  const bells = BELLS.map(b => {
    const y = height(b.x, b.z), g = new THREE.Group(); g.position.set(b.x, y, b.z);
    for (const k of [-1, 1]) { B.add('stone', box, [b.x + k * 2.3, y + 1.9, b.z], { scale: [.9, 4.4, 1.2], color: 0xd9a468, uv: .25 }); solidCircle(b.x + k * 2.3, b.z, .8); }
    B.add('wood', box, [b.x, y + 4.2, b.z], { scale: [6, .5, .6], color: 0x6a4a30 });
    const prof = [[.12, 2.05], [.42, 2], [.62, 1.75], [.7, 1.2], [.82, .6], [1.12, .1], [1.2, 0], [1.08, 0], [.72, .6], [.6, 1.3]].map(p => new THREE.Vector2(...p));
    const mat = new THREE.MeshStandardMaterial({ color: 0x9a6a3e, metalness: .75, roughness: .48, emissive: 0xffa040, emissiveIntensity: 0, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), mat); m.position.y = -2.1; m.castShadow = true; const sw = new THREE.Group(); sw.position.y = 3.95; sw.add(m); g.add(sw); scene.add(g);
    const o = { ...b, y, swing: 0, rung: false, ring() { this.swing = 1; this.rung = true; mat.emissiveIntensity = .5; }, reset() { this.rung = false; mat.emissiveIntensity = 0; } };
    movers.push((dt, t) => { o.swing = Math.max(0, o.swing - dt * .22); sw.rotation.x = Math.sin(t * 5) * .5 * o.swing * o.swing; }); return o;
  });

  // ── 鬥場：半沉的圓形看台 ──
  for (let i = 0; i < 44; i++) {
    const a = i / 44 * Math.PI * 2, open = Math.abs(((a - Math.PI / 2 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < .2; if (open) continue; // 缺口朝南，面向廢都大道
    for (let l = 0; l < 3; l++) { if (l === 2 && R() < .35) continue; const r = ARENA.r + 2 + l * 2.6, h = 2.6 + l * 2 + R() * .5; B.add('stone', box, [ARENA.x + Math.cos(a) * r, h / 2 - .3, ARENA.z + Math.sin(a) * r], { scale: [2.7, h, r * .148], rot: [0, -a, 0], color: SAND[(i + l) % 4], uv: .2 }); }
    if (i % 4 === 0) { const r = ARENA.r + 8.6, h = 9 + R() * 7; B.add('stone', box, [ARENA.x + Math.cos(a) * r, h / 2, ARENA.z + Math.sin(a) * r], { scale: [2, h, 2], rot: [(R() - .5) * .12, -a, (R() - .5) * .12], color: SAND[i % 4], uv: .2 }); }
  }
  const pillars = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + .3, x = ARENA.x + Math.cos(a) * 21, z = ARENA.z + Math.sin(a) * 21; column(x, z, i % 2 ? 3.4 : 6.5, i % 2); pillars.push({ x, z }); }

  // ── 台地、仙人掌、岩石、獸骨 ──
  const mesaGeo = new THREE.CylinderGeometry(.86, 1, 1, 72, 9); { const p = mesaGeo.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .08 * Math.sin(a * 5) + .035 * Math.sin(a * 13) + (Math.round((p.getY(i) + .5) * 9) % 3 ? 0 : .025); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } mesaGeo.computeVertexNormals(); }
  const free = (x, z, r) => !inTown(x, z) && Math.hypot((x - TOWN.x) / (TOWN.rx + r), (z - TOWN.z) / (TOWN.rz + r)) > 1 && Math.hypot(x - ARENA.x, z - ARENA.z) > ARENA.r + 14 + r && Math.hypot(x - MINE.x, z - MINE.z) > 32 + r && !(z < -55 && Math.abs(x) < 92 + r) && Math.abs(x) > 7 + r;
  for (const [x, z, r, h] of [[150, 70, 26, 52], [196, -20, 22, 38], [128, -40, 13, 30], [-190, 90, 28, 58], [-130, 120, 14, 26], [-170, -90, 26, 46], [165, -130, 27, 62], [90, 185, 24, 40], [-85, 205, 26, 48], [-215, 5, 14, 34], [118, 118, 9, 24]]) {
    for (let l = 0; l < 4; l++) B.add('rock', mesaGeo, [x, h * (l * .25 + .125) - 3, z], { scale: [r * (1 - l * .07), h * .25, r * (1 - l * .07)], rot: [0, x + l * .15, 0], color: [0xa45a34, 0xc77a48, 0xb1643a, 0xd9965c][l] });
    solidCircle(x, z, r * 1.08);
  }
  const place = (n, r, fn) => { for (let i = 0, t = 0; i < n && t < n * 9; t++) { const a = R() * 6.28, d = Math.sqrt(R()) * 238, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!free(x, z, r) || solids.some(s => s.r > 3 && Math.hypot(s.x - x, s.z - z) < s.r + 1.5)) continue; fn(x, height(x, z), z); i++; } };
  const cap = new THREE.CapsuleGeometry(1, 1, 5, 12);
  place(95, 1, (x, y, z) => { // 巨柱仙人掌
    const h = 2.4 + R() * 3.4, g = [0x5d7440, 0x6b8048, 0x54683c][Math.floor(R() * 3)], yaw = R() * 6.28; B.add('plain', cap, [x, y + h / 2, z], { scale: [.36, h / 3, .36], color: g });
    for (const k of [-1, 1]) if (R() > .3) { const ay = h * (.4 + R() * .2), l = .9, cx = Math.cos(yaw) * k, cz = Math.sin(yaw) * k; B.add('plain', cap, [x + cx * .6, y + ay, z + cz * .6], { scale: [.2, .36, .2], rot: [0, -yaw, Math.PI / 2, 'YXZ'], color: g }); B.add('plain', cap, [x + cx * l, y + ay + h * .17, z + cz * l], { scale: [.22, h * .14, .22], color: g }); } solidCircle(x, z, .5); });
  place(120, 1, (x, y, z) => { const s = .5 + R() * R() * 3.4; B.add('rock', ball, [x, y + s * .25, z], { scale: [s * 1.3, s * .8, s], rot: [R(), R() * 6, R()], color: pick([0xb4683c, 0xc88a58, 0x9c6240]) }); if (s > .9) solidCircle(x, z, s); });
  place(260, .2, (x, y, z) => { for (let i = 0; i < 4; i++) { const a = R() * 6.28; B.add('plain', cone, [x + Math.cos(a) * .16, y + .22, z + Math.sin(a) * .16], { scale: [.05, .6 + R() * .4, .05], rot: [Math.sin(a) * .6, 0, -Math.cos(a) * .6], color: pick([0xa58a4c, 0x8a7d46, 0xb89a58]) }); } });
  for (const [x, z, yaw] of [[34, -30, .6], [-46, 12, 2.1]]) { // 巨獸肋骨
    const y = height(x, z), M = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z), o = { color: 0xe8dcc0, parent: M };
    for (let i = 0; i < 8; i++) for (const k of [-1, 1]) B.add('plain', new THREE.TorusGeometry(2.4 - Math.abs(i - 3) * .26, .14, 6, 14, 1.9), [0, .3, i * 1.35], { ...o, rot: [0, k > 0 ? 0 : Math.PI, 0] }); for (let i = 0; i < 12; i++) B.add('plain', ball, [0, 2.5 - Math.abs(i - 4) * .1, i * 1.05 - 1], { ...o, scale: [.34, .3, .48] });
    B.add('plain', ball, [0, .7, -3.4], { ...o, scale: [1, .8, 1.6] });
  }

  // ── 鋼鐵之城的鋼骨：鏽味的來源，也是本層的鋼鐵錨點 ──
  const girder = (x, z, h, tx, tz, w = 3) => { const M = new THREE.Matrix4().compose(new THREE.Vector3(x, height(x, z) - 4, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tx, 0, tz)), new THREE.Vector3(1, 1, 1)), o = { parent: M, color: 0xb5643c, uv: .12 };
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.add('iron', box, [a * w / 2, h / 2, b * w / 2], { ...o, scale: [w * .16, h, w * .16] });
    for (let y = w; y < h; y += w * 1.35) for (const k of [-1, 1]) { B.add('iron', box, [0, y, k * w / 2], { ...o, scale: [w * 1.42, w * .1, w * .08], rot: [0, 0, k * .75] }); B.add('iron', box, [k * w / 2, y, 0], { ...o, scale: [w * .08, w * .1, w * 1.42], rot: [k * .75, 0, 0] }); } solidCircle(x, z, w * .9); };
  girder(98, -86, 74, .05, .34, 5); girder(-104, -128, 60, -.1, -.42, 4.5); girder(64, 26, 26, .3, .5, 2.6); girder(-92, 58, 20, -.2, .7, 2.4); girder(27, -128, 34, .1, -.3, 2.6);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + .2; girder(Math.cos(a) * 266, Math.sin(a) * 266, 390, 0, 0, 11); }
  B.add('iron', new THREE.TorusGeometry(278, 1.6, 6, 120), [0, 6, 0], { rot: [Math.PI / 2, 0, 0], color: 0xa85c38, uv: .1 });

  B.flush(scene, mats);
  // 路燈：夜晚只點最近的幾盞，避免太多動態光
  const lights = Array.from({ length: 3 }, () => { const l = new THREE.PointLight(0xffc890, 0, 19, 1.5); scene.add(l); return l; });
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.11, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc27a }), lamps.length); lamps.forEach((l, i) => bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...l))); scene.add(bulbs);

  // 風沙與風滾草
  const N = 900, dp = new Float32Array(N * 3); for (let i = 0; i < N; i++) { dp[i * 3] = (R() - .5) * 60; dp[i * 3 + 1] = R() * 9; dp[i * 3 + 2] = (R() - .5) * 60; }
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), new THREE.PointsMaterial({ color: 0xe8c793, size: .07, transparent: true, opacity: .5, depthWrite: false })); dust.frustumCulled = false; scene.add(dust);
  const weedG = mergeGeometries(Array.from({ length: 9 }, () => new THREE.TorusGeometry(.42 + R() * .16, .018, 4, 16).rotateX(R() * 6).rotateY(R() * 6))), weeds = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(weedG, new THREE.MeshStandardMaterial({ color: 0x9a7a45, roughness: 1 })); m.position.set((R() - .5) * 60, 0, 20 + i * 14); m.castShadow = true; m.userData.v = 2.4 + R() * 2.4; scene.add(m); return m; });

  const storm = { v: 0, target: 0 };
  return {
    solids, bells, pillars, storm, mats,
    collide(p, r) {
      for (const s of solids) {
        if (s.r) { const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), m = s.r + r; if (d < m && d > 1e-4) { p.x = s.x + dx / d * m; p.z = s.z + dz / d * m; } } else {
          const dx = p.x - s.x, dz = p.z - s.z, ox = s.hx + r - Math.abs(dx), oz = s.hz + r - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += ox * Math.sign(dx || 1); else p.z += oz * Math.sign(dz || 1); } } }
      const d = Math.hypot(p.x, p.z); if (d > WORLD_R) { p.x *= WORLD_R / d; p.z *= WORLD_R / d; }
      const ax = p.x - ARENA.x, az = p.z - ARENA.z, ad = Math.hypot(ax, az), wall = ARENA.r - .2, gateway = Math.abs(ax) < 5.6 && az > 0; // 看台牆
      if (!gateway && ad > wall - r && ad < wall + 11) { const k = (ad < wall + 4 ? wall - r : wall + 11) / ad; p.x = ARENA.x + ax * k; p.z = ARENA.z + az * k; }
    },
    update(dt, t, cam, night) {
      storm.v += (storm.target - storm.v) * Math.min(1, dt * .8);
      for (const f of movers) f(dt, t);
      const a = dust.geometry.attributes.position, w = 5 + storm.v * 22;
      for (let i = 0; i < N; i++) { let x = a.getX(i) + dt * w * (.6 + i % 5 * .16), y = a.getY(i) + Math.sin(t * 1.3 + i) * dt * .5, z = a.getZ(i) + dt * w * .22; if (x - cam.x > 30) x -= 60; if (x - cam.x < -30) x += 60; if (z - cam.z > 30) z -= 60; if (z - cam.z < -30) z += 60; a.setXYZ(i, x, y, z); } a.needsUpdate = true;
      dust.position.y = height(cam.x, cam.z); dust.material.opacity = .38 + storm.v * .5; dust.material.size = .06 + storm.v * .09;
      for (const m of weeds) { m.position.x += m.userData.v * dt; m.rotation.z -= m.userData.v * dt * 2; if (m.position.x > 70) m.position.x = -70; m.position.y = height(m.position.x, m.position.z) + .5 + Math.abs(Math.sin(t * 2.2 + m.position.z)) * .35; m.visible = Math.abs(m.position.x) < 11 || Math.abs(m.position.x) > 30 || m.position.z < 44; }
      mats.glass.emissiveIntensity = night * 1.6; bulbs.visible = night > .05;
      if (night > .05) { const near = lamps.map(l => [Math.hypot(l[0] - cam.x, l[2] - cam.z), l]).sort((p, q) => p[0] - q[0]); lights.forEach((l, i) => { l.position.set(...near[i][1]); l.intensity = night * 17; }); } else lights.forEach(l => { l.intensity = 0; });
    },
  };
}
