// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M28 重要建築：入口。human_reviewed: false
// 用法：const mats = await materials28(THREE); const { group, data } = buildLandmark(THREE, mats, 11, { at: [x, y, z], ry, far, emblem, seed });
//   同一個 id 的近景與遠景（far: true）外框、屋頂、開口位置相同，可重疊互補漸變。group 內每種材質最多一個 mesh。
//   data 是建築座標（未套 at／ry）：lot、floors（樓板高、樓高、範圍）、doors／windows（底邊中點、寬高、朝向）、solids（碰撞外框）、areas（門前空地）、bbox。
import { steps } from './m28-parts.js';
import { Kit } from './m28-kit.js';
import { adventurers, cityhall, guildWar, guildIntel } from './m28-big.js';
import { merchants, tavern, baths, chapel, coach, crafts } from './m28-mid.js';
import { school, inn, clinic, warehouse, outpost } from './m28-small.js';
export { materials28 } from './m28-mat.js';
export { CHARGES, SHAPES } from './m28-emblem.js';
const E = (charge, shape, c1, c2) => ({ charge, shape, c1, c2 }), GOLD = '#e3b84e', IV = '#f0e6cd';
export const LANDMARKS = [
  { id: 11, name: '冒險者公會', lot: [30, 22], fn: adventurers, emblem: E('compass', 'heater', '#1f5a5e', GOLD), at: '城門廣場西側，進城第一眼' },
  { id: 7, name: '行政中心（市政廳）', lot: [29, 22], fn: cityhall, emblem: E('spring', 'round', '#2f5d8c', IV), at: '16 m 主道東側中段' },
  { id: 6, name: '大型公會會館（甲）重武', lot: [30, 22], fn: guildWar, emblem: E('bastion', 'heater', '#8e2424', IV), at: '西區中街' },
  { id: 14, name: '大型公會會館（乙）財力情報', lot: [30, 22], fn: guildIntel, emblem: E('eyekey', 'lozenge', '#43356f', GOLD), at: '東區，與甲隔主道相望' },
  { id: 9, name: '商人公會', lot: [23.4, 18], fn: merchants, emblem: E('scales', 'round', '#2f6148', GOLD), at: '市場廣場旁' },
  { id: 8, name: '大酒館', lot: [24, 18], fn: tavern, emblem: E('mug', 'round', '#7a3a1c', '#f0c765'), at: '井亭廣場旁' },
  { id: 12, name: '浴場', lot: [24, 18], fn: baths, emblem: E('steam', 'round', '#2f7f88', IV), at: '富人區南側' },
  { id: 2, name: '禮拜堂＋鐘塔', lot: [24, 18], fn: chapel, emblem: E('sun', 'round', '#2f6690', GOLD), at: '樹蔭廣場旁' },
  { id: 10, name: '驛站車馬行', lot: [24, 18], fn: coach, emblem: E('horseshoe', 'round', '#3f5a3c', '#e9c987'), at: '車馬斜街' },
  { id: 1, name: '工匠公會', lot: [23.6, 18], fn: crafts, emblem: E('craft', 'hex', '#34495a', '#e2a25a'), at: '工坊前廣場' },
  { id: 5, name: '小型學校', lot: [24, 18], fn: school, emblem: E('book', 'round', '#2f6080', IV), at: '西區' },
  { id: 3, name: '大旅館', lot: [20, 14], fn: inn, emblem: E('bed', 'round', '#2f4f6e', '#f0cf7a'), at: '蓄水池親水廣場旁' },
  { id: 4, name: '診療所', lot: [20, 14], fn: clinic, emblem: E('herb', 'hex', '#3f7a58', IV), at: '西區' },
  { id: 13, name: '集貨倉庫', lot: [20, 14], fn: warehouse, emblem: E('crate', 'square', '#4a5c66', '#e6bd7a'), at: '東南角近城牆' },
  // 小型公會據點：同一房型換徽記、旗色、外形參數。lotD＝含門前 2 m 的地塊深
  { id: 'g1', name: '小型據點 A（石牆・雙翼）', lot: [8.6, 10.2], fn: outpost, emblem: E('wing', 'heater', '#2c5a8a', IV), p: { w: 8.4, d: 8.2, lotD: 10.2, floors: 2, style: 0, roof: 'gz' }, at: '平原與洞內散布' },
  { id: 'g2', name: '小型據點 B（灰泥三層・焰）', lot: [8.2, 11.2], fn: outpost, emblem: E('flame', 'round', '#a3391f', '#f2c14e'), p: { w: 7.8, d: 9.2, lotD: 11.2, floors: 3, style: 1, roof: 'hip', wall: '#e9c08c' }, at: '平原與洞內散布' },
  { id: 'g3', name: '小型據點 C（半木構・弦月）', lot: [9.8, 10.2], fn: outpost, emblem: E('moon', 'hex', '#4a3a6e', '#e9dfc4'), p: { w: 9.6, d: 8.2, lotD: 10.2, floors: 2, style: 2, roof: 'gx', tail: 2 }, at: '平原與洞內散布' },
  { id: 'g4', name: '小型據點 D（轉角小塔・三矢）', lot: [11.0, 11.8], fn: outpost, emblem: E('arrow', 'heater', '#2f6b46', '#efd98f'), p: { w: 9.2, d: 9.2, lotD: 11.8, floors: 2, style: 1, roof: 'hip', turret: true, wall: '#efe0bd' }, at: '平原與洞內散布' },
  { id: 'g5', name: '小型據點 E（平頂垛牆・疊浪）', lot: [8.6, 10.2], fn: outpost, emblem: E('wave', 'square', '#1f6f7a', IV), p: { w: 8.4, d: 8.2, lotD: 10.2, floors: 2, style: 0, roof: 'flat', wall: '#cfc3a8', tail: 0 }, at: '洞內平頂版' },
];
// 側門與後門：門檻高於地面時補台階，寬深不超出地塊
function backSteps(K, [w, d]) { for (const o of [...K.data.doors]) { const [fx, fz] = o.facing; if (fz > 0.5 || o.y < 0.15 || o.y > 1.3 || /院子/.test(o.name || '')) continue; const room = fz < -0.5 ? d / 2 + o.z : w / 2 - Math.abs(o.x), n = Math.max(2, Math.ceil(o.y / 0.21)); K.at([o.x, 0, o.z], Math.atan2(fx, fz), () => steps(K, 0, o.y, 0.02, o.w + 0.5, n, { run: Math.min(0.3, (room - 0.04) / n) })); } }
const R = (v) => Math.round(v * 100) / 100;
export function buildLandmark(T, mats, id, { at = [0, 0, 0], ry = 0, far = false, seed = 0, emblem = null, params = null, leaf = true, raw = false, pave = true } = {}) { // raw（M32 接進城用）：只回傳 { K, data }，不建網格；pave=false：不畫門前平鋪面（城裡由基座頂面代替）
  const L = LANDMARKS.find((q) => String(q.id) === String(id)); if (!L) throw new Error(`M28：沒有編號 ${id}`);
  const t0 = performance.now(), K = new Kit(T, { far, leaf, seed: (seed || 0) * 97 + 38 + LANDMARKS.indexOf(L) }), p = { ...(L.p || {}), ...(params || {}), emblem: { ...L.emblem, ...(emblem || {}) } }; K.noPave = !pave; L.fn(K, p); backSteps(K, [L.lot[0], p.lotD || L.lot[1]]); if (raw) { Object.assign(K.data, { id: L.id, name: L.name, lot: L.lot, emblem: p.emblem, tris: K.tris, human_reviewed: false }); return { K, data: K.data }; }
  const group = K.build(mats, `m28-${id}${far ? '-far' : ''}`), box = (q) => { const b = new T.Box3(); for (const m of q) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox); } return { x: [R(b.min.x), R(b.max.x)], y: [R(b.min.y), R(b.max.y)], z: [R(b.min.z), R(b.max.z)] }; };
  group.position.set(...at); group.rotation.y = ry; const D = K.data, W = D.solids.filter((s) => s.kind === 'wall'), foot = [Math.min(...W.map((s) => s.r[0])), Math.max(...W.map((s) => s.r[1])), Math.min(...W.map((s) => s.r[2])), Math.max(...W.map((s) => s.r[3]))].map(R);
  Object.assign(D, { id: L.id, name: L.name, lot: L.lot, emblem: p.emblem, footprint: foot, bbox: box(group.children), height: box(group.children).y[1], tris: K.tris, calls: group.children.length, ms: Math.round(performance.now() - t0), human_reviewed: false });
  return { group, data: D };
}
// 外觀對室內的基本檢查：窗不跨樓板、門淨高、量體不出地塊
export function auditLandmark(d) {
  const bad = [], [w, dp] = d.lot, inF = (o) => d.floors.filter((f) => !f.r || (o.x > f.r[0] - 0.6 && o.x < f.r[1] + 0.6 && o.z > f.r[2] - 0.6 && o.z < f.r[3] + 0.6));
  for (const o of d.windows) { const F = inF(o); if (!F.length) continue; if (!F.some((f) => o.y >= f.y - 0.02 && o.y + o.h <= f.y + f.h + 0.02) && !F.every((f) => o.y >= f.y + f.h - 0.05)) bad.push(`窗跨樓板 (${o.x}, ${o.y}, ${o.z}) 高 ${o.h}`); }
  for (const o of d.doors) if (o.h < 2.2 && !/吊/.test(o.name || '')) bad.push(`門淨高不足 ${o.name} ${o.h}`);
  if (!d.doors.some((o) => o.main)) bad.push('沒有主入口');
  for (const s of d.solids) if (s.r[0] < -w / 2 - 0.02 || s.r[1] > w / 2 + 0.02 || s.r[2] < -dp / 2 - 0.02 || s.r[3] > dp / 2 + 0.02) bad.push(`量體超出地塊 ${s.kind} ${s.r}`);
  return bad;
}
