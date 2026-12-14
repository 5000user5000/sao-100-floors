// 白盒物件：比夫羅斯特、懸吊索與第 39 層底盤、阿特拉斯神殿、衛星神殿、科里基昂、波羅斯村、轉移門、路線、圓盤外緣
// 全部依 map.yaml 座標擺放；尺寸為 1 unit = 1 m。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { v3, mulberry32, makeRiverQuery } from './terrain.js';

const std = (color, rough = 0.85, metal = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

export const MAT = {
  stone: std('#bdb5a6', 0.88),
  stoneDark: std('#8b857a', 0.9),
  glyph: std('#5f6a69', 0.7),
  steel: std('#3d434b', 0.45, 0.8),
  void: new THREE.MeshBasicMaterial({ color: '#07080a' }),
  wood: std('#7a5b3e', 0.85),
  roof: std('#7e4a38', 0.8),
  roofSlate: std('#4e5a66', 0.75),
  plaster: std('#c9bea8', 0.9),
  cloth: std('#c8b07c', 0.95),
  path: std('#a8987a', 0.95, 0, { polygonOffset: true, polygonOffsetFactor: -4 }),
  rim: std('#5b5750', 0.9, 0.2),
};

const prep = (g) => (g.index ? g.toNonIndexed() : g);
const merge = (geos) => mergeGeometries(geos.map(prep));
function meshOf(geos, mat, shadow = true) {
  const m = new THREE.Mesh(merge(geos), mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
// three.js 座標的方塊：中心 (x, y, z)
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

function cylinderBetween(p1, p2, r, seg = 6) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const g = new THREE.CylinderGeometry(r, r, dir.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  return g.translate((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, (p1.z + p2.z) / 2);
}

const zoneMap = (map) => Object.fromEntries(map.zones.map((z) => [z.id, z]));

// ---------------------------------------------------------------- Bifröst

export function buildBridge(map) {
  const b = zoneMap(map).bifrost;
  const xE = b.east_end.pos.x, xW = b.west_end.pos.x;
  const bE = b.east_end.bottom_z, bW = b.west_end.bottom_z;
  const H = b.east_end.top_z - b.east_end.bottom_z;
  const W = b.width_m;
  const fade = b.west_end.sky_threshold?.fade_length_m ?? 0;
  const bottomAt = (x) => bW + ((bE - bW) * (x - xW)) / (xE - xW);
  const shear = new THREE.Matrix4().makeShear((bE - bW) / (xE - xW), 0, 0, 0, 0, 0);

  // 一段橋體：在段中心建方塊 → 依橋的仰角剪切 → 平移到位
  const seg = (xa, xb, yOff, h, w, zOff = 0) => {
    const g = new THREE.BoxGeometry(xb - xa, h, w).translate(0, h / 2 + yOff, zOff);
    g.applyMatrix4(shear);
    const xc = (xa + xb) / 2;
    return g.translate(xc, bottomAt(xc), 0);
  };
  const pieces = (xa, xb) => [
    seg(xa, xb, 0, H, W),
    seg(xa, xb, H, 1.4, 1.2, W / 2 - 0.6),
    seg(xa, xb, H, 1.4, 1.2, -(W / 2 - 0.6)),
  ];

  const group = new THREE.Group();
  const stone = [], bands = [];
  const solidStart = xW + fade, solidEnd = xE + 40; // 東端多出 40 m 埋進岩壁
  for (let x = solidStart; x < solidEnd; x += 50) {
    const xb = Math.min(x + 50, solidEnd);
    stone.push(...pieces(x, xb));
    stone.push(seg(x - 3, x + 3, -5, 5, W + 4)); // 底部橫肋：讓 1.4 km 的橋身讀得出尺度
    bands.push(seg(x, xb, 11, 1.8, W + 0.4), seg(x, xb, 21, 0.9, W + 0.4)); // 側面刻文帶
  }
  group.add(meshOf(stone, MAT.stone), meshOf(bands, MAT.glyph));

  // 天際門檻：最西段逐漸淡入天色
  const slices = 12;
  for (let k = 0; k < slices; k++) {
    const xb = solidStart - (fade / slices) * k, xa = xb - fade / slices;
    const t = (k + 1) / (slices + 1);
    const mat = std('#bdb5a6', 0.88, 0, {
      transparent: true, opacity: 1 - t, depthWrite: false,
      emissive: new THREE.Color('#d8ecff'), emissiveIntensity: 0.45 * t,
    });
    const m = new THREE.Mesh(merge(pieces(xa, xb)), mat);
    m.renderOrder = 2;
    group.add(m);
  }
  // 門檻光暈：柔和的放射狀漸層（永遠面向鏡頭），暗示橋的盡頭「通往某處」
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 128;
  const gctx = glowCanvas.getContext('2d');
  const grad = gctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(226,242,255,0.45)');
  grad.addColorStop(1, 'rgba(226,242,255,0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const shimmer = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: '#eef8ff', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  shimmer.scale.set(W * 3, W * 3, 1);
  shimmer.position.copy(v3(xW + fade * 0.25, 0, bottomAt(xW) + H / 2));
  shimmer.renderOrder = 3;
  group.add(shimmer);

  // 懸吊索：集中在東段與中段，最西段沒有任何東西撐著
  const cables = [], anchors = [], truss = [];
  const cab = b.suspension_cables;
  const pairs = Math.floor(cab.count / 2);
  let westmostCable = xE;
  for (let i = 0; i < pairs; i++) {
    const x = xE - 50 - i * 60;
    westmostCable = x;
    for (const side of [1, -1]) {
      const p1 = v3(x, side * (W / 2 - 1), bottomAt(x) + H);
      const p2 = v3(x, side * (W / 2 + 8), cab.anchor_z);
      cables.push(cylinderBetween(p1, p2, 0.45));
      anchors.push(box(8, 2, 8, p2.x, p2.y + 1, p2.z));
    }
  }
  // 第 39 層底盤：只露出吊索錨座與兩條縱梁（鋼鐵可見度 30%，不做成整片桁架）
  const tz = cab.anchor_z + 3;
  for (const yy of [W / 2 + 8, -(W / 2 + 8)]) {
    const a = v3(westmostCable - 30, yy, tz), c = v3(xE + 120, yy, tz);
    truss.push(box(c.x - a.x, 3, 2.5, (a.x + c.x) / 2, tz, -yy));
  }
  group.add(meshOf(cables, MAT.steel), meshOf(anchors.concat(truss), MAT.steel));

  group.userData.update = (t) => { shimmer.material.opacity = 0.3 + 0.1 * Math.sin(t * 0.7); };
  return group;
}

// ---------------------------------------------------------------- Sanctum of Atlas

export function buildAtlas(map) {
  const z = zoneMap(map);
  const f = z['sanctum-of-atlas'].facade;
  const fx = f.plane_x, base = f.floor_z, top = f.top_z, Hf = top - base, Wf = f.width_m;
  const gw = f.gate.width_m, gh = f.gate.height_m;
  const group = new THREE.Group();
  const stone = [], dark = [], band = [];
  const sideW = (Wf - gw) / 2;
  for (const s of [1, -1]) stone.push(box(10, Hf, sideW, fx + 5, base + Hf / 2, s * (gw / 2 + sideW / 2)));
  stone.push(box(10, Hf - gh, gw, fx + 5, base + gh + (Hf - gh) / 2, 0));
  dark.push(box(40, gh, gw - 0.2, fx + 24, base + gh / 2, 0));
  // 柱列與簷部
  for (const yy of [-54, -40, -26, -14, 14, 26, 40, 54]) {
    stone.push(new THREE.CylinderGeometry(2.4, 2.8, Hf - 8, 12).translate(fx - 6, base + (Hf - 8) / 2, yy));
    stone.push(box(7, 3, 7, fx - 6, base + Hf - 6.5, yy));
  }
  stone.push(box(10, 5, Wf + 8, fx - 6, base + Hf - 2.5, 0));
  band.push(box(10.4, 1.6, Wf + 8.4, fx - 6, base + Hf - 3, 0));
  // 溯河天階末段：巨人尺度石階（每級 1.2 m）
  const lower = 105, rise = 1.2, steps = Math.round((base - lower) / rise);
  for (let k = 0; k < steps; k++) {
    const x = 2250 + (k * 50) / steps;
    stone.push(box(50 / steps + 0.5, rise + 4, 70, x + 25 / steps, lower + rise * (k + 1) - (rise + 4) / 2, 0));
  }
  group.add(meshOf(stone, MAT.stone), meshOf(band, MAT.glyph), new THREE.Mesh(merge(dark), MAT.void));

  // 登橋點（Boss 後開放）
  const s = z['atlas-summit'];
  const ring = new THREE.Mesh(new THREE.TorusGeometry(s.radius_m * 0.5, 0.8, 8, 48),
    new THREE.MeshBasicMaterial({ color: '#ff7b7b', transparent: true, opacity: 0.7 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.copy(v3(s.center.x, s.center.y, s.floor_z + 0.5));
  group.add(ring);
  return group;
}

// ---------------------------------------------------------------- satellite temples

export function buildTemples(map) {
  const group = new THREE.Group();
  for (const t of map.zones.filter((zz) => zz.type === 'satellite_temple')) {
    const g = new THREE.Group();
    const stone = [
      box(46, 12, 46, 0, -6, 0),
      box(30, 20, 16, 0, 10, -6),
      box(32, 2.4, 22, 0, 20.2, -1),
      box(34, 1.2, 24, 0, 22, -1),
    ];
    for (let k = 0; k < 6; k++) stone.push(new THREE.CylinderGeometry(1.1, 1.3, 19, 10).translate(-12.5 + k * 5, 9.5, 7));
    g.add(meshOf(stone, MAT.stone), meshOf([box(6, 11, 0.6, 0, 5.5, 2.1)], MAT.void, false));
    g.add(meshOf([box(30.4, 1.2, 16.4, 0, 14, -6)], MAT.glyph));
    g.position.copy(v3(t.center.x, t.center.y, t.floor_z));
    g.rotation.y = t.center.y > 0 ? 0 : Math.PI; // 面向主河谷
    group.add(g);
  }
  return group;
}

// ---------------------------------------------------------------- Corycion & Poros

function house(w, d, h, x, y, ground, roofMat) {
  const walls = box(w, h + 3, d, x, ground + (h - 3) / 2, -y);
  const r = Math.hypot(w, d) / 2;
  const roof = new THREE.ConeGeometry(r, Math.min(w, d) * 0.45, 4).rotateY(Math.PI / 4)
    .scale(w / (r * Math.SQRT2), 1, d / (r * Math.SQRT2)).translate(x, ground + h + Math.min(w, d) * 0.225, -y);
  return { walls, roof, roofMat };
}

export function buildTown(map, hf) {
  const z = zoneMap(map);
  const town = z.corycion;
  const lay = town.town_layout;
  const group = new THREE.Group();
  const plaster = [], wood = [], roofs = [], slate = [], cloth = [], stone = [];
  const rng = mulberry32(1038);
  const rq = makeRiverQuery(map);
  const occupied = [];

  for (const blk of lay.riverside_district.blocks) {
    const g0 = hf.heightAt(blk.center.x, blk.center.y);
    if (blk.id === 'waterwheel') continue;
    if (blk.id === 'market') {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        const x = blk.center.x - 27 + i * 18, y = blk.center.y - 15 + j * 15;
        const g = hf.heightAt(x, y);
        wood.push(box(6, 3.2, 4, x, g + 1.6, -y));
        cloth.push(box(7, 0.3, 5, x, g + 3.4, -y));
      }
    } else if (blk.id === 'dock') {
      stone.push(box(blk.size_m.x, 4, blk.size_m.y, blk.center.x, 0, -blk.center.y));
    } else {
      const h = house(blk.size_m.x, blk.size_m.y, blk.height_m, blk.center.x, blk.center.y, g0, 'roof');
      plaster.push(h.walls); roofs.push(h.roof);
    }
    occupied.push({ x: blk.center.x, y: blk.center.y, r: Math.max(blk.size_m?.x ?? 12, blk.size_m?.y ?? 12) * 0.6 + 6 });
  }
  // 河岸區民宅：在區域內隨機排列，避開河道與既有街區
  const bnd = lay.riverside_district.bounds;
  let placed = 0;
  for (let tries = 0; tries < 400 && placed < 22; tries++) {
    const x = bnd.x_min + rng() * (bnd.x_max - bnd.x_min), y = bnd.y_min + rng() * (bnd.y_max - bnd.y_min);
    const q = rq(x, y);
    if (q.d < q.w / 2 + 14) continue;
    if (Math.hypot(x + 2195, y + 415) < 70) continue; // 洞口前廣場
    if (occupied.some((o) => Math.hypot(x - o.x, y - o.y) < o.r + 8)) continue;
    const w = 8 + rng() * 6, d = 7 + rng() * 5, h = 5.5 + rng() * 4;
    const hs = house(w, d, h, x, y, hf.heightAt(x, y), rng() < 0.4 ? 'slate' : 'roof');
    plaster.push(hs.walls); (hs.roofMat === 'slate' ? slate : roofs).push(hs.roof);
    occupied.push({ x, y, r: Math.max(w, d) * 0.6 });
    placed++;
  }
  group.add(meshOf(plaster, MAT.plaster), meshOf(roofs, MAT.roof), meshOf(wood, MAT.wood), meshOf(cloth, MAT.cloth), meshOf(stone, MAT.stoneDark));
  if (slate.length) group.add(meshOf(slate, MAT.roofSlate));

  // 水車
  const ww = lay.riverside_district.blocks.find((b) => b.id === 'waterwheel');
  const wheel = new THREE.Group();
  const wheelGeos = [new THREE.TorusGeometry(ww.radius_m, 0.35, 6, 24)];
  for (let k = 0; k < 8; k++) wheelGeos.push(box(0.4, ww.radius_m * 2, 0.4, 0, 0, 0).rotateZ((k * Math.PI) / 8));
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    wheelGeos.push(box(1.6, 0.3, 2, Math.cos(a) * ww.radius_m, Math.sin(a) * ww.radius_m, 0).rotateZ(0));
  }
  wheel.add(meshOf(wheelGeos, MAT.wood));
  wheel.position.copy(v3(ww.center.x, ww.center.y, ww.radius_m - 1.5));
  group.add(wheel);

  // 洞口：已在高度場挖出凹口，這裡補上岩簷與洞內燈火
  const cave = lay.cave_district;
  const ax = cave.axis_unit.x, ay = cave.axis_unit.y;
  const at = (d) => ({ x: cave.mouth.x + ax * d, y: cave.mouth.y + ay * d });
  const yaw = Math.atan2(-ax, ay); // 洞口法線（朝外）= -axis，換成 three.js 繞 Y 角
  const back = at(44), lintel = at(20);
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(cave.mouth_width_m, cave.mouth_height_m),
    new THREE.MeshStandardMaterial({ color: '#0d0b09', emissive: '#ffae5c', emissiveIntensity: 0.18, roughness: 1 }));
  mouth.position.copy(v3(back.x, back.y, cave.mouth.floor_z + cave.mouth_height_m / 2));
  mouth.rotation.y = yaw;
  const over = new THREE.Mesh(new THREE.BoxGeometry(cave.mouth_width_m + 20, 14, 52), MAT.stoneDark);
  over.position.copy(v3(lintel.x, lintel.y, cave.mouth.floor_z + cave.mouth_height_m + 7));
  over.rotation.y = yaw;
  over.castShadow = over.receiveShadow = true;
  group.add(mouth, over);

  group.userData.update = (t, dt) => { wheel.rotation.z -= dt * 0.35; };
  group.userData.caveCarve = [
    { ...at(-15), floor_z: cave.mouth.floor_z },
    { ...at(46), floor_z: cave.mouth.floor_z },
  ];
  group.userData.caveHalfWidth = cave.mouth_width_m / 2;
  return group;
}

export function buildPoros(map, hf) {
  const p = zoneMap(map)['poros-village'];
  const group = new THREE.Group();
  const walls = [], roofs = [], stones = [];
  const rng = mulberry32(2038);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + rng() * 0.3, r = 30 + rng() * 40;
    const x = p.center.x + Math.cos(a) * r, y = p.center.y + 20 + Math.sin(a) * r * 0.7;
    const h = house(7 + rng() * 3, 6 + rng() * 3, 4 + rng() * 1.5, x, y, hf.heightAt(x, y));
    walls.push(h.walls); roofs.push(h.roof);
  }
  const lm = p.landmarks.find((l) => l.name.includes('渡石'));
  for (let yy = -72; yy <= -6; yy += 5) {
    const x = lm.pos.x + (rng() - 0.5) * 2;
    stones.push(box(3.2 + rng(), 2.4, 3.2 + rng(), x, lm.pos.floor_z + 0.4 - 1.2, -yy));
  }
  group.add(meshOf(walls, MAT.wood), meshOf(roofs, MAT.roofSlate), meshOf(stones, MAT.stoneDark));
  return group;
}

// ---------------------------------------------------------------- teleport gate (original design)

export function buildGate(map) {
  const z = zoneMap(map)['hlidskjalf-plateau'];
  const gate = z.landmarks.find((l) => l.name === '轉移門').pos;
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(11, 12, 1.2, 40), MAT.stone);
  base.position.y = 0.6;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.55, 12, 64), MAT.steel);
  ring.position.y = 7.4;
  const pillars = meshOf([box(1.6, 13, 1.6, -7.2, 6.5, 0), box(1.6, 13, 1.6, 7.2, 6.5, 0), box(16, 1.2, 2, 0, 13.4, 0)], MAT.stoneDark);
  const veil = new THREE.Mesh(new THREE.CircleGeometry(5.1, 48),
    new THREE.MeshBasicMaterial({ color: '#a8dcff', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  veil.position.y = 7.4;
  base.receiveShadow = true; ring.castShadow = true;
  g.add(base, ring, pillars, veil);
  g.position.copy(v3(gate.x, gate.y, gate.floor_z));
  // 門面朝向觀景崖（東偏北），讓穿門而出的第一眼就是河谷
  const ov = z.landmarks.find((l) => l.name.includes('觀景'))?.pos ?? { x: gate.x + 100, y: gate.y };
  g.rotation.y = Math.atan2(ov.x - gate.x, -(ov.y - gate.y));
  g.userData.update = (t) => { veil.material.opacity = 0.18 + 0.08 * Math.sin(t * 1.3); };
  return g;
}

// ---------------------------------------------------------------- routes (visual ribbons)

export function buildRoute(points, width, hf) {
  const samples = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
    for (let k = 0; k < n; k++) samples.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  samples.push(points[points.length - 1]);
  const pos = [], idx = [];
  samples.forEach((p, i) => {
    const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)];
    let tx = b.x - a.x, ty = b.y - a.y;
    const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
    for (const s of [1, -1]) {
      const x = p.x - ty * (width / 2) * s, y = p.y + tx * (width / 2) * s;
      const q = v3(x, y, hf.heightAt(x, y) + 0.15);
      pos.push(q.x, q.y, q.z);
    }
    if (i > 0) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, MAT.path);
  m.material.side = THREE.DoubleSide;
  m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- rim, falls, cloud sea

export function buildRim(map, hf) {
  const R = map.dimensions.radius_m;
  const bottom = map.dimensions.slab_bottom_z_m - 80;
  const N = 720, pos = [], idx = [];
  for (let k = 0; k <= N; k++) {
    const a = (k / N) * Math.PI * 2;
    const x = Math.cos(a) * R, y = Math.sin(a) * R;
    const top = hf.heightAt(x * (R - 12) / R, y * (R - 12) / R);
    const p = v3(x, y, top), q = v3(x, y, bottom);
    pos.push(p.x, p.y, p.z, q.x, q.y, q.z);
    if (k > 0) { const i = k * 2; idx.push(i - 2, i - 1, i, i - 1, i + 1, i); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const group = new THREE.Group();
  const wall = new THREE.Mesh(geo, MAT.rim);
  wall.material.side = THREE.DoubleSide;
  const under = new THREE.Mesh(new THREE.CircleGeometry(R, 128), MAT.rim);
  under.rotation.x = Math.PI / 2;
  under.position.y = bottom;
  group.add(wall, under);

  const last = map.river.polyline[map.river.polyline.length - 1];
  const falls = new THREE.Mesh(new THREE.PlaneGeometry(last.width_m, last.z - (bottom - 140)),
    new THREE.MeshStandardMaterial({ color: '#e9f1f5', transparent: true, opacity: 0.75, roughness: 0.4, emissive: '#9fb4c2', emissiveIntensity: 0.2, side: THREE.DoubleSide }));
  const a = Math.atan2(last.y, last.x);
  falls.position.copy(v3(Math.cos(a) * (R + 1), Math.sin(a) * (R + 1), (last.z + bottom - 140) / 2));
  falls.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a)); // 法線朝圓盤外
  group.add(falls);

  const sea = new THREE.Mesh(new THREE.PlaneGeometry(80000, 80000), new THREE.MeshBasicMaterial({ color: '#e6edf2' }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = bottom - 260;
  group.add(sea);
  return group;
}

// ---------------------------------------------------------------- floating labels

export function makeLabel(text, sub = '') {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const font = '600 30px "Microsoft JhengHei","Noto Sans TC",sans-serif';
  ctx.font = font;
  const w = Math.ceil(Math.max(ctx.measureText(text).width, sub ? ctx.measureText(sub).width * 0.75 : 0)) + 28;
  const h = sub ? 74 : 48;
  c.width = w; c.height = h;
  ctx.fillStyle = 'rgba(12,14,18,0.62)';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(214,196,150,0.8)';
  ctx.strokeRect(1, 1, w - 2, h - 2);
  ctx.font = font; ctx.fillStyle = '#efe9dc'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 14, 25);
  if (sub) { ctx.font = '22px "Microsoft JhengHei","Noto Sans TC",sans-serif'; ctx.fillStyle = '#b8b0a0'; ctx.fillText(sub, 14, 56); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, sizeAttenuation: false, fog: false, transparent: true }));
  const k = 0.00095;
  sp.scale.set(w * k, h * k, 1);
  sp.renderOrder = 20;
  return sp;
}
