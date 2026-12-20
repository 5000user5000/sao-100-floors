// 尼德拉特城鎮、五個野外區地標、石窟入口與兩個佔位房間（簡化幾何，同材質合併）
import * as T from '../floor-041/three.module.min.js';
import { NODES, ROUTE, heightAt, rng, routeDist } from './data.js';
import { Kit, G, roofGeo, arch } from './kit.js';

const node = (id) => NODES.find((n) => n.id === id);
const H = (x, y) => heightAt(x, y);

function house(k, x, y, rot, w, d, floors, r) {
  const h0 = H(x, y), hh = 3.2 * floors;
  const ca = Math.cos(rot), sa = Math.sin(rot);
  k.add(G.box, '#efe2c8', x, h0 + hh / 2 - 0.4, -y, 0, rot, 0, w, hh, d);
  k.add(G.box, '#8a6a4a', x, h0 + 0.2, -y, 0, rot, 0, w + 0.3, 0.8, d + 0.3);
  k.add(roofGeo, r() < 0.5 ? '#c4643b' : '#b5532e', x, h0 + hh - 0.4, -y, 0, rot, 0, w + 1, w * 0.9, d + 1);
  k.add(G.box, '#a89c8c', x + ca * w * 0.25, h0 + hh + w * 0.35, -y + sa * w * 0.25, 0, rot, 0, 0.7, 2.2, 0.7);
  // 門窗（正面 +z 方向轉 rot）
  const fx = x + sa * (d / 2 + 0.02), fy = y - ca * (d / 2 + 0.02);
  k.add(G.box, '#6b4a2e', fx, h0 + 1.0, -fy, 0, rot, 0, 1.1, 2.0, 0.1);
  for (const o of [-1, 1]) {
    k.add(G.box, '#5f8fb0', fx + ca * o * w * 0.3, h0 + 2.2, -(fy - sa * o * w * 0.3), 0, rot, 0, 0.9, 0.9, 0.1);
    k.add(G.box, '#d4433a', fx + ca * o * w * 0.3, h0 + 1.65, -(fy - sa * o * w * 0.3) + 0.05, 0, rot, 0, 1.0, 0.25, 0.3);
  }
}

function flowerBed(k, x, y, w, d, r, rot = 0) {
  const h = H(x, y);
  k.add(G.box, '#3f7a3a', x, h + 0.35, -y, 0, rot, 0, w, 0.7, d);
  const cols = ['#e0413a', '#f2c94c', '#ffffff', '#e86aa0'];
  for (let i = 0; i < Math.round(w * d * 1.5); i++) {
    const ox = (r() - 0.5) * w * 0.9, oy = (r() - 0.5) * d * 0.9;
    const cx = x + ox * Math.cos(rot) + oy * Math.sin(rot), cy = y + oy * Math.cos(rot) - ox * Math.sin(rot);
    k.add(G.ico, cols[i % cols.length], cx, h + 0.8, -cy, 0, 0, 0, 0.35);
  }
}

export function buildTown(scene) {
  const k = new Kit(), glow = new Kit(), r = rng(1);
  const n = node('nidrat');
  // 廣場鋪面
  k.add(new T.CylinderGeometry(22, 22, 0.4, 40), '#cdbfa8', 0, 0.55, 0);
  k.add(new T.CylinderGeometry(23, 23, 0.3, 40), '#9b8f7c', 0, 0.45, 0);
  for (let i = 0; i < 3; i++) k.add(new T.CylinderGeometry(9 - i * 2, 9.5 - i * 2, 0.35, 24), '#e6ddcc', 0, 0.8 + i * 0.35, 8);
  for (let i = 0; i < 2; i++) k.add(new T.TorusGeometry(10 + i * 6, 0.25, 3, 40), '#a89a84', 0, 0.76, 0, Math.PI / 2, 0, 0);
  // 轉移門：雙柱＋尖拱
  for (const o of [-1, 1]) {
    k.add(G.cyl10, '#f1ece0', o * 3.4, 6.2, 8, 0, 0, 0, 1.3, 9, 1.3);
    k.add(G.box, '#e7e0d0', o * 3.4, 2.0, 8, 0, 0, 0, 2, 1.2, 2);
    k.add(G.cone4, '#f1ece0', o * 3.4, 12, 8, 0, Math.PI / 4, 0, 1.2, 2.4, 1.2);
    // 水晶柱
    k.add(G.box, '#e3dccb', o * 9, 2, 10, 0, 0, 0, 1.8, 1.8, 1.8);
    glow.add(G.octa, '#bfe8ff', o * 9, 5.4, 10, 0, 0.4, 0, 1.4, 5, 1.4);
  }
  arch(3.4, 0.55, '#f1ece0', k, 0, 10.7, 8);
  k.add(G.cone4, '#f1ece0', 0, 15.2, 8, 0, Math.PI / 4, 0, 1.2, 2.6, 1.2);
  // 石碑
  k.add(G.box, '#9a9890', 5, 1.4, -1, 0, -0.3, 0, 3, 0.7, 2.2);
  k.add(G.box, '#b8b6ae', 5, 3.4, -1, 0, -0.3, 0, 2.2, 3.4, 0.6);
  k.add(G.cyl10, '#b8b6ae', 5, 5.1, -1, Math.PI / 2, -0.3, 0, 2.2, 0.6, 2.2);
  // 花圃（石碑東側為主）
  flowerBed(k, 10, 2, 6, 2.2, r, 0.3);
  flowerBed(k, -10, 2, 6, 2.2, r, -0.3);
  flowerBed(k, 0, -18, 10, 2.4, r);
  flowerBed(k, 14, -12, 3, 6, r, 0.5);
  flowerBed(k, -14, -12, 3, 6, r, -0.5);
  // 房舍：廣場四周與北門路邊
  const spots = [[-38, 10, 0.3], [-46, -12, 1.4], [-30, -34, 0.9], [38, 16, -0.4], [48, -8, -1.4], [32, -32, -0.8],
    [-62, 36, 0.6], [-56, 62, 0.2], [26, 50, -0.3], [52, 40, -0.9], [-18, -52, 0.1], [14, -54, -0.1], [-74, -8, 1.6], [70, 20, -1.5]];
  for (const [x, y, rot] of spots) house(k, x, y, rot + Math.PI, 7 + r() * 3, 6 + r() * 2, r() < 0.4 ? 2 : 1, r);
  // 北門：木門柱＋倒扣木桶（巡路圖）
  const gx = -38, gy = 52;
  for (const o of [-1, 1]) k.add(G.box, '#7a5838', gx + o * 4, H(gx, gy) + 3, -gy, 0, 0.75, 0, 0.8, 6, 0.8);
  k.add(G.box, '#7a5838', gx, H(gx, gy) + 6.2, -gy, 0, 0.75, 0, 9, 0.7, 0.7);
  k.add(G.cyl10, '#8a6440', gx + 3, H(gx, gy) + 0.7, -gy + 2, 0, 0, 0, 1.3, 1.4, 1.3);
  k.add(G.box, '#f4eedc', gx + 3, H(gx, gy) + 1.45, -gy + 2, 0, 0.3, 0, 1.0, 0.03, 0.8);
  // 西側整備鋪：遮棚
  k.add(G.box, '#3e5c8a', -40, 4.4, 4, 0, 0.3, 0, 6, 0.3, 3);
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  const town = k.mesh(mat); town.name = 'town';
  const crystals = glow.mesh(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 }));
  // 傳送光幕
  const portal = new T.Mesh(new T.PlaneGeometry(5.6, 9.5), new T.MeshBasicMaterial({ color: '#7fdcff', transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false }));
  portal.position.set(0, 6.3, 8);
  portal.name = 'portal';
  scene.add(town, crystals, portal);
  return { town, portal };
}

function stake(k, x, y, rot = 0) {
  const h = H(x, y);
  k.add(G.box, '#6e5236', x, h + 0.9, -y, 0, rot, 0, 0.25, 1.8, 0.25);
  for (let i = 0; i < 3; i++) k.add(G.box, '#f5f2ea', x, h + 1.0 + i * 0.28, -y, 0, rot, 0, 0.29, 0.12, 0.29);
}

export function buildZones(scene) {
  const k = new Kit(), glow = new Kit(), r = rng(9);
  // 三道白漆木樁：尼德拉特→湖畔沿路每 30 公尺
  for (let i = 4; i < ROUTE.length; i += 1) {
    const p = ROUTE[i];
    if (p.y > 830) break;
    if (i % 2) continue;
    const q = ROUTE[i + 1] || p;
    const dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1;
    stake(k, p.x - (dy / L) * 3.6, p.y + (dx / L) * 3.6);
  }
  // 霧林道：倒木與苔石
  const s = node('shroud');
  for (let i = 0; i < 10; i++) {
    const a = r() * 6.28, d = 14 + r() * 40, x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d;
    k.add(G.dodec, '#6b7a6e', x, H(x, y) + 0.6, -y, r(), r(), 0, 2 + r() * 2);
  }
  k.add(G.cyl6, '#5a4a3c', s.x + 24, H(s.x + 24, s.y + 22) + 0.7, -(s.y + 22), 0, 0.6, Math.PI / 2, 1.3, 11, 1.3);
  // 豐饒林道：大果樹地標、莓叢、蘑菇圈
  const b = node('bounty');
  k.add(G.cyl10, '#6b4d33', b.x - 20, H(b.x - 20, b.y) + 7, -(b.y + 8), 0, 0, 0, 3, 14, 3);
  k.add(G.ico1, '#5e9c38', b.x - 20, H(b.x - 20, b.y) + 18, -(b.y + 8), 0, 0, 0, 20, 14, 20);
  for (let i = 0; i < 24; i++) {
    const a = r() * 6.28, x = b.x - 20 + Math.cos(a) * (6 + r() * 6), y = b.y + 8 + Math.sin(a) * (6 + r() * 6);
    k.add(G.ico, i % 2 ? '#f0a020' : '#d8402a', x, H(b.x - 20, b.y) + 12 + r() * 8, -y, 0, 0, 0, 0.9);
  }
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28, d = 8 + r() * 45, x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d;
    k.add(G.ico, '#4f8a34', x, H(x, y) + 0.8, -y, 0, 0, 0, 2.4, 1.6, 2.4);
    for (let j = 0; j < 4; j++) k.add(G.ico, '#b02a5a', x + (r() - 0.5) * 2, H(x, y) + 1.3, -(y + (r() - 0.5) * 2), 0, 0, 0, 0.3);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.28, x = b.x + 18 + Math.cos(a) * 5, y = b.y - 14 + Math.sin(a) * 5;
    k.add(G.cyl6, '#efe6d2', x, H(x, y) + 0.4, -y, 0, 0, 0, 0.4, 0.8, 0.4);
    k.add(new T.SphereGeometry(0.6, 8, 4, 0, 6.29, 0, 1.6), '#c8502e', x, H(x, y) + 0.8, -y);
  }
  // 迷樹：三岔根與環狀樹牆、細溝浮葉
  const m = node('maze');
  const rx = m.x + 6, ry = m.y + 10, rh = H(rx, ry);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 6.28 + 0.4;
    k.add(new T.TorusGeometry(5, 0.9, 5, 10, Math.PI * 0.8), '#4a382a', rx + Math.cos(a) * 4, rh, -(ry + Math.sin(a) * 4), 0, -a, 0);
  }
  k.add(G.cyl10, '#4a382a', rx, rh + 5, -ry, 0, 0, 0.1, 2.6, 10, 2.6);
  k.add(G.ico1, '#3f5e3a', rx, rh + 12, -ry, 0, 0, 0, 14, 8, 14);
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 6.28 + ring * 0.2; if ((i + ring * 5) % 6 === 0) continue;
    const d = 36 + ring * 20, x = m.x + Math.cos(a) * d, y = m.y + Math.sin(a) * d;
    if (Math.hypot(x - m.x, y - m.y) < 10) continue;
    const near = ROUTE.some((p) => Math.hypot(p.x - x, p.y - y) < 7); if (near) continue;
    k.add(G.cyl6, '#4d3b2e', x, H(x, y) + 3, -y, 0.2 * Math.sin(i), 0, 0.25 * Math.cos(i), 1.2, 7, 1.2);
    k.add(G.ico, '#4f6e43', x, H(x, y) + 7, -y, 0, i, 0, 6, 4, 6);
  }
  // 細溝：迷樹往湖畔
  const lk = node('lake');
  for (let i = 0; i <= 30; i++) {
    const t = i / 30, x = m.x + 14 + (lk.x - 40 - m.x - 14) * t, y = m.y - 16 + (lk.y - 30 - m.y + 16) * t + Math.sin(t * 9) * 4;
    k.add(G.box, '#3c8aa0', x, H(x, y) + 0.06, -y, 0, Math.atan2(lk.y - m.y, lk.x - m.x), 0, 12, 0.08, 0.9);
    if (i % 3 === 0) k.add(G.box, '#c99a3a', x, H(x, y) + 0.14, -y, 0, i, 0, 0.5, 0.04, 0.3);
  }
  // 湖畔：扁石、坡頂斜伸的燈花與半截白漆木樁
  k.add(G.cyl10, '#8d8f8a', lk.x + 30, H(lk.x + 30, lk.y) + 0.2, -(lk.y + 4), 0, 0, 0, 5, 0.6, 3.6);
  const tx = lk.x + 20, ty = lk.y + 46;
  k.add(G.cyl6, '#3b6a4a', tx, H(tx, ty) + 1.6, -ty, 0.9, 0.5, 0, 0.18, 4, 0.18);
  glow.add(new T.ConeGeometry(0.55, 0.8, 6, 1, true), '#8ff4ff', tx + 0.8, H(tx, ty) + 2.7, -ty - 1.4, Math.PI - 0.6, 0.5, 0);
  k.add(G.box, '#f5f2ea', tx - 1, H(tx, ty) + 0.4, -ty, 0, 0, 0, 0.3, 0.8, 0.3);
  // 流水迴廊：兩條石槽與石釘
  const pa = node('passage');
  const troughs = [];
  for (const o of [-7, 7]) {
    const x = pa.x + o, y0 = pa.y - 90, y1 = pa.y + 20, cy = (y0 + y1) / 2, h = H(x, cy);
    k.add(G.box, '#a8a49a', x - 1.6, h + 0.6, -cy, 0, 0, 0, 0.6, 1.4, y1 - y0);
    k.add(G.box, '#a8a49a', x + 1.6, h + 0.6, -cy, 0, 0, 0, 0.6, 1.4, y1 - y0);
    k.add(G.box, '#4fb8d0', x, h + 0.5, -cy, 0, 0, 0, 2.6, 0.2, y1 - y0);
    for (let j = 0; j < 5; j++) k.add(G.cyl6, '#c8c2b4', x + (j % 2 ? 0.6 : -0.6), h + 0.8, -(y0 + 12 + j * 20), 0, 0, 0, 0.35, 0.9, 0.35);
    troughs.push({ x, y0, y1, h: h + 0.65, dir: o < 0 ? 'loop' : 'down' });
  }
  for (let i = 0; i < 8; i++) { const x = pa.x + (r() - 0.5) * 50, y = pa.y + (r() - 0.5) * 60; k.add(G.dodec, '#8a8f86', x, H(x, y) + 0.5, -y, r(), r(), 0, 1.5 + r() * 2); }
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  const zones = k.mesh(mat); zones.name = 'zones';
  const g = glow.mesh(new T.MeshBasicMaterial({ vertexColors: true }));
  scene.add(zones, g);
  // 白沫粒子：左槽繞回、右槽順流
  const foam = new T.InstancedMesh(new T.SphereGeometry(0.22, 6, 4), new T.MeshBasicMaterial({ color: '#f4ffff' }), 24);
  foam.name = 'foam';
  scene.add(foam);
  return { troughs, foam };
}

export function buildCave(scene) {
  const k = new Kit(), glow = new Kit(), r = rng(7);
  const [g7, s8, h9] = NODES.slice(6);
  // 石窟入口：岩拱與刻紋石壁、淡色水晶燈
  const ang = Math.atan2(s8.y - g7.y, s8.x - g7.x);
  const gy = H(g7.x, g7.y);
  arch(7, 2.2, '#7a766e', k, g7.x, gy, -g7.y, ang + Math.PI / 2);
  for (let i = 0; i < 14; i++) {
    const a = r() * 6.28, d = 9 + r() * 6, x = g7.x + Math.cos(a) * d, y = g7.y + Math.sin(a) * d;
    if (routeDist(x, y) < 8) continue;
    k.add(G.dodec, '#6f6c66', x, H(x, y) + 1, -y, r(), r(), 0, 3 + r() * 3);
  }
  // 谷道上方的石拱，營造洞窟感
  for (let t = 0.15; t < 1; t += 0.22) for (const [a, b] of [[g7, s8], [s8, h9]]) {
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    if (Math.hypot(x - h9.x, y - h9.y) < 40 || Math.hypot(x - s8.x, y - s8.y) < 24) continue;
    arch(9, 1.6, '#6c6962', k, x, H(x, y), -y, Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2);
    glow.add(G.octa, '#d8f4ff', x + 5, H(x, y) + 3, -y, 0, 0, 0, 0.6, 1.4, 0.6);
  }
  // 水流機關房（佔位）：圓形石室、主槽／旁槽、入口導板、對岸回程拉桿、退水石脊
  const sh = H(s8.x, s8.y);
  k.add(new T.CylinderGeometry(20, 20, 0.5, 28), '#8c877d', s8.x, sh + 0.1, -s8.y);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * 6.28; if (i % 10 === 2) continue;
    k.add(G.box, '#6e6a62', s8.x + Math.cos(a) * 20, sh + 4, -(s8.y + Math.sin(a) * 20), 0, a - Math.PI / 2, 0, 6.6, 8, 1.6);
  }
  k.add(G.box, '#3fa6c8', s8.x, sh + 0.42, -s8.y, 0, 0.5, 0, 26, 0.2, 5);
  k.add(G.box, '#3fa6c8', s8.x - 4, sh + 0.42, -(s8.y + 8), 0, -0.4, 0, 18, 0.2, 2.4);
  k.add(G.box, '#9e9a90', s8.x, sh + 0.55, -s8.y, 0, 0.5 + Math.PI / 2, 0, 2.2, 0.3, 24);
  k.add(G.box, '#c8b27a', s8.x - 8, sh + 1.3, -(s8.y - 6), 0, 0.9, 0, 3.2, 2.2, 0.3);
  k.add(G.cyl6, '#5a4a3c', s8.x + 9, sh + 1.4, -(s8.y + 6), 0.4, 0, 0, 0.3, 2.8, 0.3);
  glow.add(G.ico, '#ffd080', s8.x + 9, sh + 2.8, -(s8.y + 6.5), 0, 0, 0, 0.6);
  // 三頭漩渦圓形石廳（佔位）：環柱、外圈高階乾紋、中央漩渦池
  const hh = H(h9.x, h9.y);
  k.add(new T.CylinderGeometry(32, 32, 0.6, 36), '#8a857b', h9.x, hh + 0.1, -h9.y);
  for (let i = 0; i < 3; i++) k.add(new T.CylinderGeometry(32 - i * 1.6, 32 - i * 1.6, 0.6, 36, 1, true), '#a29d92', h9.x, hh + 0.5 + i * 0.6, -h9.y, 0, 0, 0, 1, 1 + i, 1);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.28;
    k.add(G.cyl10, '#b7b2a6', h9.x + Math.cos(a) * 26, hh + 6, -(h9.y + Math.sin(a) * 26), 0, 0, 0, 1.8, 12, 1.8);
    glow.add(G.octa, '#cfeeff', h9.x + Math.cos(a) * 26, hh + 12.8, -(h9.y + Math.sin(a) * 26), 0, 0, 0, 0.8, 1.6, 0.8);
  }
  k.add(new T.CylinderGeometry(14, 14, 0.4, 32), '#2c7c96', h9.x, hh + 0.45, -h9.y);
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  const cave = k.mesh(mat); cave.name = 'cave';
  const lamps = glow.mesh(new T.MeshBasicMaterial({ vertexColors: true }));
  const swirl = new T.Group();
  for (let i = 0; i < 4; i++) {
    const t = new T.Mesh(new T.TorusGeometry(3 + i * 2.6, 0.18, 4, 40, Math.PI * 1.4), new T.MeshBasicMaterial({ color: i % 2 ? '#bff2ff' : '#7fd6ee', transparent: true, opacity: 0.75 }));
    t.rotation.x = -Math.PI / 2; t.rotation.z = i * 1.3;
    swirl.add(t);
  }
  swirl.position.set(h9.x, hh + 0.75, -h9.y);
  swirl.name = 'whirlpool';
  scene.add(cave, lamps, swirl);
  return { swirl };
}
