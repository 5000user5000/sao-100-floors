// P2 近景道具（models/props/，擺放依 .omc/floor-085-work/models/preview-p2-props/README.md）：
// 柱腳套環（石廳外圈 8 柱）、雙鈴燈花（湖畔岸邊）、板根（近路松樹基部）、
// 廣場壓邊石（R 23.5 一圈）、紅果藤籃（攤位櫃台）、橡樹斷枝（豐饒林道路旁）。
// 每件 glb 依子網格各建一個 InstancedMesh；桌機細模、手機 _low。
import * as T from '../floor-041/three.module.min.js';
import { GLTFLoader } from '../floor-010/vendor/loaders/GLTFLoader.js';
import { meshH } from './set-pieces.js';
import { heightAt, NODES, rng, signedDist, routeDist, LAKE, ROUTE, WATER_LEVEL } from './data.js';

const node = (id) => NODES.find((n) => n.id === id);
const yawTo = (fx, fy) => Math.atan2(fx, -fy);

async function kitOf(loader, name, lowSpec) {
  const g = await loader.loadAsync(`./models/props/${name}${lowSpec ? '_low' : ''}.glb`);
  g.scene.updateMatrixWorld(true);
  const parts = [];
  g.scene.traverse((o) => { if (o.isMesh && !/^COL_/.test(o.name)) parts.push({ geo: o.geometry, mat: o.material, m: o.matrixWorld.clone() }); });
  return parts;
}

function instance(scene, parts, mats, tag) {
  const out = [], m4 = new T.Matrix4();
  if (!mats.length) return out;
  for (const p of parts) {
    const im = new T.InstancedMesh(p.geo, p.mat, mats.length);
    mats.forEach((M, i) => im.setMatrixAt(i, m4.multiplyMatrices(M, p.m)));
    im.computeBoundingSphere(); im.name = `p2-${tag}`; im.receiveShadow = true; scene.add(im); out.push(im);
  }
  return out;
}

const place = (x, y, h, ry, s = 1) => new T.Matrix4().compose(new T.Vector3(x, h, -y), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(s, s, s));

export async function buildP2Props(scene, lowSpec, trees, terrain) {
  const gy = (x, y) => meshH(terrain, x, y); // 貼地形網格（非解析高度），避免沉進粗格地表
  const loader = new GLTFLoader();
  const [collar, flower, root, curb, basket, branch] = await Promise.all(['pillar-collar', 'bell-lampflower', 'buttress-root', 'plaza-curb', 'berry-basket', 'bounty-branch'].map((n) => kitOf(loader, n, lowSpec)));
  // 套環：與 cliff.js 外圈列柱同一公式（半徑 34.2、每 45°），坐在柱礎頂（hh+0.8）
  const h9 = node('hall'), hh = heightAt(h9.x, h9.y), cm = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8 + 0.2; cm.push(place(h9.x + Math.cos(a) * 34.2, h9.y + Math.sin(a) * 34.2, hh + 0.8, a)); }
  // 燈花：湖畔節點附近的岸邊（離水 1.5–5 m），避開路面
  const lk = node('lake'), r = rng(8505), fm = [];
  for (let k = 0; k < 6000 && fm.length < (lowSpec ? 8 : 18); k++) {
    const a = r() * 6.283, d = 8 + r() * 60, x = lk.x + Math.cos(a) * d, y = lk.y + Math.sin(a) * d, sd = signedDist(x, y, LAKE), gh = heightAt(x, y);
    if (sd < 2 || sd > 10 || gh < WATER_LEVEL + 0.8 || routeDist(x, y) < 3) continue; // 岸上、離水不遠
    fm.push(place(x, y, gy(x, y) - 0.03, r() * 6.283, 0.8 + r() * 0.5));
  }
  // 板根：流水迴廊與霧林路旁最近的松樹；P_trunk(0,0,-1.16) 對到樹心
  const pines = trees.kinds.find((k) => k.near[0]?.name.startsWith('tree_pine'))?.arr || [];
  const pick = (n, cnt) => pines.map((t) => ({ t, d: Math.hypot(t.x - n.x, t.y - n.y) + routeDist(t.x, t.y) * 3 })).sort((a, b) => a.d - b.d).slice(0, cnt).map((e) => e.t);
  const rootAt = (list) => list.map((t) => { const s = t.s * 0.9, v = new T.Vector3(0, 0, -1.16 * s).applyAxisAngle(new T.Vector3(0, 1, 0), t.ry); return place(t.x - v.x, t.y + v.z, t.h + 0.25, t.ry, s); });
  // 壓邊石：廣場圓心 + 23.5 × 段中線方向，+z 朝外，y 0.60；每 5° 一段
  const km = [];
  for (let i = 0; i < 72; i++) { const a = (i + 0.5) * (Math.PI / 36), dx = Math.cos(a), dy = Math.sin(a); km.push(place(dx * 23.5, dy * 23.5, 0.6, yawTo(dx, dy))); }
  // 藤籃：兩個攤位（dress.js stalls）櫃台。攤位網格為單件本地幾何；在本地中心往下射線量櫃台高，再加攤位底高
  const bm = [], ray = new T.Raycaster(); let st = null;
  scene.traverse((o) => { if (o.name === 'prop:stall:main') st = o; });
  if (st) {
    const tmp = new T.Mesh(st.geometry); ray.set(new T.Vector3(0, 1.8, 0), new T.Vector3(0, -1, 0));
    const hit = ray.intersectObject(tmp, false).find((h) => h.point.y > 0.5), hc = hit ? hit.point.y : 0.9;
    for (const [x, y, ry] of [[-22, 24, yawTo(1, -0.3)], [-23, 5, yawTo(1, 0.3)]]) bm.push(place(x, y, heightAt(x, y) + hc, ry));
  }
  // 斷枝：豐饒林道路緣，斷口（+x）朝路
  const b3 = node('bounty'), rb = rng(3303), brm = [];
  const near = ROUTE.filter((p) => Math.hypot(p.x - b3.x, p.y - b3.y) < 60);
  for (let i = 0; i < (lowSpec ? 3 : 6) && near.length; i++) {
    const p = near[(rb() * near.length) | 0], q = near[Math.min(near.length - 1, near.indexOf(p) + 1)], tx = q.x - p.x || 1, ty = q.y - p.y, L = Math.hypot(tx, ty), side = rb() < 0.5 ? -1 : 1;
    const nx = (-ty / L) * side, ny = (tx / L) * side, x = p.x + nx * (3.4 + rb()), y = p.y + ny * (3.4 + rb());
    brm.push(place(x, y, gy(x, y) - 0.02, Math.atan2(-ny, -nx), 0.9 + rb() * 0.3));
  }
  return {
    hall: instance(scene, collar, cm, 'collar'), lake: instance(scene, flower, fm, 'lampflower'),
    passage: instance(scene, root, rootAt(pick(node('passage'), lowSpec ? 3 : 6)), 'root'), shroud: instance(scene, root, rootAt(pick(node('shroud'), lowSpec ? 3 : 6)), 'root'),
    plaza: [...instance(scene, curb, km, 'curb'), ...instance(scene, basket, bm, 'basket')], bounty: instance(scene, branch, brm, 'branch'),
  };
}
