// 地形、湖水、路線、森林、霧與湖岸燈花
import * as T from '../floor-041/three.module.min.js';
import { FLOOR, NODES, LAKE, RIDGE, ROUTE, WATER_LEVEL, heightAt, signedDist, routeDist, inDisc, nearestNode, treeKind, lanternSpots, rng, caveDist } from './data.js';
import { Kit, G, merge, painted, glowTexture } from './kit.js';

const W = (x, y) => new T.Vector3(x, heightAt(x, y), -y);

const ZONE_TINT = {
  nidrat: '#7fb25a', shroud: '#4f7466', bounty: '#86b04a', maze: '#6a8a52', lake: '#6fa86a', passage: '#7aa070', grotto: '#8a8a80', sluice: '#8a8a80', hall: '#8a8a80',
};

// 石窟谷道用細網格補丁，避免粗網格把谷底「蓋住」
export const CAVE_BOX = { x0: -238, x1: 126, y0: 1176, y1: 1512 };
const inBox = (x, y, b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;

export function buildTerrain(lowSpec) {
  const step = lowSpec ? 20 : 14;
  const R = FLOOR.radius + 20, cx = FLOOR.center.x, cy = FLOOR.center.y;
  const main = gridMesh(cx - R, cy - R, step, Math.ceil((2 * R) / step), Math.ceil((2 * R) / step), (x, y) => Math.hypot(x - cx, y - cy) <= R + step, CAVE_BOX);
  const fs = lowSpec ? 6 : 4, B = CAVE_BOX;
  const patch = gridMesh(B.x0, B.y0, fs, Math.round((B.x1 - B.x0) / fs), Math.round((B.y1 - B.y0) / fs), () => true, null);
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  const m = new T.Mesh(main, mat), pm = new T.Mesh(patch, mat);
  m.name = 'terrain'; pm.name = 'terrain-cave';
  m.add(pm);
  m.userData = { step, origin: [cx - R, cy - R], fine: fs };
  return m;
}

function gridMesh(ox, oy, step, nx, ny, keep, hole) {
  const n = Math.max(nx, ny);
  const idx = [], pos = [], col = [];
  const vid = new Int32Array((n + 1) * (n + 1)).fill(-1);
  const c = new T.Color(), tint = new T.Color(), rock = new T.Color('#8d8a82'), sand = new T.Color('#c9b98d'), path = new T.Color('#b49a72');
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = ox + i * step, y = oy + j * step;
    if (!keep(x, y)) continue;
    const h = heightAt(x, y);
    vid[j * (n + 1) + i] = pos.length / 3;
    pos.push(x, h, -y);
    const { node } = nearestNode(x, y);
    tint.set(ZONE_TINT[node.id]);
    c.copy(tint).offsetHSL(0, 0, Math.sin(x * 0.07) * Math.cos(y * 0.05) * 0.04);
    const rd = signedDist(x, y, RIDGE);
    if (rd < 10 || h > 16) c.lerp(rock, Math.min(1, Math.max(0, (10 - rd) / 30) + Math.max(0, h - 16) / 20));
    const ld = signedDist(x, y, LAKE);
    if (ld < 6) c.lerp(sand, Math.min(1, (6 - ld) / 8));
    if (caveDist(x, y) < 12 && node.n >= 7) c.set('#7d7a74');
    const rt = routeDist(x, y);
    if (rt < 3.2) c.lerp(path, 0.85 * (1 - rt / 3.2) + 0.15);
    col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = vid[j * (n + 1) + i], b = vid[j * (n + 1) + i + 1], d = vid[(j + 1) * (n + 1) + i], e = vid[(j + 1) * (n + 1) + i + 1];
    if (a < 0 || b < 0 || d < 0 || e < 0) continue;
    if (hole && inBox(ox + i * step, oy + j * step, hole) && inBox(ox + (i + 1) * step, oy + (j + 1) * step, hole)) continue;
    idx.push(a, b, d, b, e, d);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// 路面：沿 ROUTE 的帶狀網格，貼地 0.12 公尺
export function buildRoute() {
  const pos = [], col = [], idx = [];
  const c = new T.Color();
  const pts = [];
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const a = ROUTE[i], b = ROUTE[i + 1];
    const k = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 4));
    for (let s = 0; s < k; s++) pts.push({ x: a.x + (b.x - a.x) * s / k, y: a.y + (b.y - a.y) * s / k });
  }
  pts.push(ROUTE[ROUTE.length - 1]);
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
    let dx = q.x - o.x, dy = q.y - o.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    const w = p.y > 1200 ? 3.2 : 2.2;
    for (const sgn of [-1, 1]) {
      const x = p.x - dy * w * sgn, y = p.y + dx * w * sgn;
      pos.push(x, heightAt(x, y) + 0.12, -y);
      c.set(p.y > 1200 ? '#9b968c' : '#c2a77d').offsetHSL(0, 0, ((i * 7) % 5) * 0.01);
      col.push(c.r, c.g, c.b);
    }
    if (i < pts.length - 1) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.name = 'route';
  return m;
}

export function buildLake() {
  const sh = new T.Shape(LAKE.map((p) => new T.Vector2(p.x, p.y)));
  const g = new T.ShapeGeometry(sh, 2);
  g.rotateX(-Math.PI / 2);
  // 外擴少許以蓋住岸線
  const mat = new T.MeshPhongMaterial({ color: '#3fb3b0', transparent: true, opacity: 0.82, shininess: 90, specular: '#cfffff', emissive: '#0a3a40' });
  const m = new T.Mesh(g, mat);
  m.position.y = WATER_LEVEL;
  m.scale.set(1.01, 1, 1.01);
  m.name = 'lake';
  return m;
}

// 樹種幾何
function treeGeos() {
  const pine = merge([
    painted(G.cyl4o.clone().scale(0.5, 4, 0.5).translate(0, 2, 0), '#5a4230'),
    painted(G.cone7.clone().scale(4.2, 6, 4.2).translate(0, 5.5, 0), '#2f5a3a'),
    painted(G.cone7.clone().scale(3, 5, 3).translate(0, 8.5, 0), '#35663f'),
  ]);
  const broad = merge([
    painted(G.cyl4o.clone().scale(0.7, 4.5, 0.7).translate(0, 2.2, 0), '#6b4d33'),
    painted(G.ico.clone().scale(6.4, 6, 6.4).translate(0, 7, 0), '#68a240'),
  ]);
  const twist = merge([
    painted(G.cyl4o.clone().scale(0.9, 5, 0.9).rotateZ(0.25).translate(-0.6, 2.4, 0), '#4d3b2e'),
    painted(G.cyl4o.clone().scale(0.6, 4, 0.6).rotateZ(-0.7).translate(1.2, 5, 0), '#4d3b2e'),
    painted(G.ico.clone().scale(5, 3, 5).translate(2.2, 7, 0), '#4f6e43'),
    painted(G.ico.clone().scale(3.5, 2.6, 3.5).translate(-1.8, 5.8, 1), '#5c7c48'),
  ]);
  const tall = merge([
    painted(G.cyl4o.clone().scale(0.6, 12, 0.6).translate(0, 6, 0), '#4a4038'),
    painted(G.cone7.clone().scale(3.4, 8, 3.4).translate(0, 14, 0), '#2c4c44'),
  ]);
  return { pine, broad, twist, tall };
}

export function buildForest(scene, lowSpec, col) {
  const geos = treeGeos();
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  const r = rng(851);
  const sp = lowSpec ? 20 : 14;
  const CH = 160;
  const buckets = new Map(), trunks = [];
  const cx = FLOOR.center.x, cy = FLOOR.center.y;
  for (let y = cy - FLOOR.radius; y < cy + FLOOR.radius; y += sp) for (let x = cx - FLOOR.radius; x < cx + FLOOR.radius; x += sp) {
    const px = x + (r() - 0.5) * sp * 0.9, py = y + (r() - 0.5) * sp * 0.9;
    if (!inDisc(px, py, 18)) continue;
    const rt = routeDist(px, py);
    if (rt < 9) continue;
    if (signedDist(px, py, LAKE) < 7) continue;
    if (signedDist(px, py, RIDGE) < 8) continue;
    if (Math.hypot(px, py) < 95 && !(py > 30 && Math.abs(px) > 60)) continue;
    if (col && col.blocked(px, py, 5)) continue;
    const near = nearestNode(px, py);
    if (near.dist < (near.node.id === 'lake' ? 34 : 22)) continue;
    let kind = treeKind(px, py);
    if (near.node.id === 'shroud' && near.dist < 160) kind = 'tall';
    if (kind === 'twist' && r() < 0.35) kind = 'pine';
    const key = `${kind}:${Math.floor(px / CH)}:${Math.floor(py / CH)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    const sc = 0.75 + r() * 0.6;
    buckets.get(key).push([px, py, sc, r() * Math.PI * 2]);
    trunks.push([px, py, sc]);
  }
  const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), s = new T.Vector3(), v = new T.Vector3();
  const chunks = [];
  let total = 0;
  for (const [key, list] of buckets) {
    const kind = key.split(':')[0];
    const im = new T.InstancedMesh(geos[kind], mat, list.length);
    list.forEach(([x, y, sc, rot], i) => {
      m4.compose(v.set(x, heightAt(x, y) - 0.3, -y), q.setFromAxisAngle(up, rot), s.set(sc, sc * (0.9 + (i % 5) * 0.06), sc));
      im.setMatrixAt(i, m4);
    });
    im.computeBoundingSphere();
    im.name = 'forest';
    scene.add(im);
    chunks.push(im);
    total += list.length;
  }
  // 樹幹碰撞（第二步加入，避免與建築互斥檢查混在一起）
  if (col) for (const [x, y, sc] of trunks) col.addCircle(x, y, 0.4 * sc, 'tree');
  return { chunks, total, trunks: trunks.length };
}

// 霧林道：藍灰霧片（billboard sprite）
export function buildMist(scene) {
  const tex = glowTexture();
  const mat = new T.SpriteMaterial({ map: tex, color: '#b8c6d6', transparent: true, opacity: 0.32, depthWrite: false, fog: true });
  const group = new T.Group();
  const r = rng(2085);
  const sh = NODES[1];
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2, d = 10 + r() * 150;
    const x = sh.x + Math.cos(a) * d, y = sh.y + Math.sin(a) * d;
    const sp = new T.Sprite(mat);
    sp.position.set(x, heightAt(x, y) + 3 + r() * 5, -y);
    sp.scale.setScalar(26 + r() * 22);
    group.add(sp);
  }
  // 湖面夜霧
  const lm = mat.clone(); lm.opacity = 0.18; lm.color.set('#a8c8e0');
  for (let i = 0; i < 26; i++) {
    const p = LAKE[i % LAKE.length];
    const x = p.x + (r() - 0.5) * 60 + 25, y = p.y + (r() - 0.5) * 60;
    if (signedDist(x, y, LAKE) > 0) continue;
    const sp = new T.Sprite(lm);
    sp.position.set(x, WATER_LEVEL + 2.5, -y);
    sp.scale.set(60, 14, 1);
    group.add(sp);
  }
  group.name = 'mist';
  scene.add(group);
  return { group, mat, lakeMat: lm };
}

// 燈花：鐘形花＋細莖，InstancedMesh 自發光；外加點狀光暈
export function buildLanternFlowers(scene, lowSpec) {
  const stem = painted(new T.CylinderGeometry(0.5, 0.5, 1, 3, 1, true).scale(0.05, 0.9, 0.05).translate(0, 0.45, 0), '#3b6a4a');
  const bell = painted(new T.ConeGeometry(0.26, 0.4, 6, 1, true).rotateX(Math.PI).translate(0, 0.86, 0.08), '#ffffff');
  const geo = merge([stem, bell]);
  const spots = lanternSpots(lowSpec ? 520 : 900);
  // 霧林道路旁的藍花
  const r = rng(77);
  for (let i = 0; i < (lowSpec ? 70 : 140); i++) {
    const k = Math.floor(r() * 22) + 14; const p = ROUTE[k];
    if (!p) continue;
    const a = r() * Math.PI * 2, d = 3.5 + r() * 4;
    spots.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, hue: 0.1 + r() * 0.3 });
  }
  const mat = new T.MeshBasicMaterial({ vertexColors: true });
  const im = new T.InstancedMesh(geo, mat, spots.length);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(), v = new T.Vector3(), c = new T.Color();
  const cyan = new T.Color('#5ff0ff'), violet = new T.Color('#b08cff');
  const hp = new Float32Array(spots.length * 3), hc = new Float32Array(spots.length * 3);
  spots.forEach((p, i) => {
    const h = Math.max(heightAt(p.x, p.y), WATER_LEVEL);
    const sc = 0.8 + (i % 7) * 0.12;
    m4.compose(v.set(p.x, h, -p.y), q.setFromEuler(e.set((i % 5) * 0.05, i * 2.4, (i % 3) * 0.06)), s.set(sc, sc, sc));
    im.setMatrixAt(i, m4);
    c.copy(cyan).lerp(violet, p.hue);
    im.setColorAt(i, c);
    hp.set([p.x, h + 0.82 * sc, -p.y], i * 3);
    hc.set([c.r, c.g, c.b], i * 3);
  });
  im.computeBoundingSphere();
  im.name = 'lantern-flowers';
  scene.add(im);
  const pg = new T.BufferGeometry();
  pg.setAttribute('position', new T.BufferAttribute(hp, 3));
  pg.setAttribute('color', new T.BufferAttribute(hc, 3));
  const pm = new T.PointsMaterial({ size: 1.6, map: glowTexture(), vertexColors: true, transparent: true, opacity: 0.25, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true });
  const halos = new T.Points(pg, pm);
  halos.name = 'lantern-halos';
  scene.add(halos);
  return { mesh: im, halos, count: spots.length };
}

export { W };
