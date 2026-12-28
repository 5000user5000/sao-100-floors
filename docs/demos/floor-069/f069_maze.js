// Floor 069 · MIT · AI-assisted · @luckystar7810
// 白松林迷宮：刀柱外圍 150～345 公尺。路口排成不規則的蜂巢，用固定亂數打通，留下岔路和死路。
// 這裡只算「哪裡是路」；樹牆由 f069_pines.js 種，雪地上踩過的痕跡由 f069_world.js 畫。
import * as THREE from 'three';
import { WILD, heightAt } from './f069_terrain.js';
import { seeded } from './f069_ice_arms.js';
const [PX, PZ] = WILD.pillars[0], R0 = 150, R1 = 345, RIM = 1486, S = 60, HALF = 3.6, L0 = Math.hypot(PX, PZ), FX = -PX / L0, FZ = -PZ / L0, PAD = 14, X0 = PX - R1 - PAD, Z0 = PZ - R1 - PAD, NG = 2 * (R1 + PAD) + 1;
/** 在迷宮範圍裡多深，正的在裡面。 */
const region = (x, z) => { const r = Math.hypot(x - PX, z - PZ); return Math.min(R1 - r, r - R0, RIM - Math.hypot(x, z)); };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), polar = (r, a) => [PX + r * (FX * Math.cos(a) - FZ * Math.sin(a)), PZ + r * (FZ * Math.cos(a) + FX * Math.sin(a))], angle = p => Math.atan2(-(p[0] - PX) * FZ + (p[1] - PZ) * FX, (p[0] - PX) * FX + (p[1] - PZ) * FZ);   // 角度 0 朝著鎮
function build(seed) {
  const r = seeded(seed), nodes = [], bend = (a, b, k) => { const l = dist(a, b), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; return Array.from({ length: 6 }, (_, i) => { const t = i / 5, o = k * 4 * t * (1 - t); return [a[0] + (b[0] - a[0]) * t + nx * o, a[1] + (b[1] - a[1]) * t + nz * o]; }); };
  const ok = line => { for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], l = dist(a, b), h = p => heightAt(p[0], p[1]); if (Math.abs(h(b) - h(a)) / l > .5) return false; const nx = -(b[1] - a[1]) / l * 3, nz = (b[0] - a[0]) / l * 3; if (Math.abs(heightAt(a[0] + nx, a[1] + nz) - heightAt(a[0] - nx, a[1] - nz)) / 6 > .7) return false; } return true; };
  for (let j = -10; j <= 10; j++) for (let i = -14; i <= 14; i++) { const p = [PX + (i + (j & 1) / 2) * S + (r() - .5) * 20, PZ + j * S * .866 + (r() - .5) * 20]; if (region(...p) > 13) nodes.push(p); }
  const links = nodes.map(() => []), all = []; for (let a = 0; a < nodes.length; a++) for (let b = a + 1; b < nodes.length; b++) if (dist(nodes[a], nodes[b]) < S * 1.38) { const line = bend(nodes[a], nodes[b], (r() - .5) * 14); if (line.every(p => region(...p) > 6) && ok(line)) { const e = { a, b, line, len: dist(nodes[a], nodes[b]), on: false }; all.push(e); links[a].push(e); links[b].push(e); } }
  // 主入口在朝鎮的那一側，接上林外的小路；另一個入口在旁邊
  const mouth = a => { const q = polar(R1, a), i = nodes.map((n, i) => [dist(n, q), i]).sort((x, y) => x[0] - y[0])[0][1], b = angle(nodes[i]); return { i, p: polar(R1, b), out: polar(R1 + 12, b), a: b }; }, main = mouth(outerPath(R1)), side = mouth([1.5, -1.5, 1.9, -1.9][seed % 4]), gate = [main, side];
  const far = i => { const d = nodes.map(() => 1e9), from = []; d[i] = 0; const q = new Set([i]); while (q.size) { let u = -1; for (const k of q) if (u < 0 || d[k] < d[u]) u = k; q.delete(u); for (const e of links[u]) if (e.on) { const v = e.a === u ? e.b : e.a, t = d[u] + e.len; if (t < d[v]) { d[v] = t; from[v] = e; q.add(v); } } } return { d, from }; };
  const seen = new Set([main.i]), stack = [main.i]; while (stack.length) { const k = r() < .4 ? r() * stack.length | 0 : stack.length - 1, u = stack[k], c = links[u].filter(e => !seen.has(e.a === u ? e.b : e.a)); if (!c.length) { stack.splice(k, 1); continue; } const e = c[r() * c.length | 0], v = e.a === u ? e.b : e.a; e.on = true; seen.add(v); stack.push(v); }
  for (const e of all) if (!e.on && r() < .16 && seen.has(e.a)) e.on = true;   // 少數幾條相通的捷徑，走錯不用全部倒退
  const f = far(main.i), goal = nodes.map((n, i) => [i, Math.hypot(n[0] - PX, n[1] - PZ)]).filter(([i, d]) => d < R0 + 42 && f.d[i] < 1e8 && Math.abs(angle(nodes[i])) > .7).sort((a, b) => Math.abs(f.d[a[0]] - 560) - Math.abs(f.d[b[0]] - 560))[0]; if (!goal || !seen.has(side.i)) return null;
  const lines = all.filter(e => e.on && seen.has(e.a)).map(e => e.line), g = nodes[goal[0]], gr = goal[1], inner = [PX + (g[0] - PX) * (R0 - 6) / gr, PZ + (g[1] - PZ) * (R0 - 6) / gr]; lines.push([g, inner], ...gate.map(m => [nodes[m.i], m.p, m.out]));
  // 正確的走法：從柱子那頭往入口排
  const way = [inner]; for (let u = goal[0]; u !== main.i;) { const e = f.from[u], l = e.a === u ? e.line : [...e.line].reverse(); way.push(...l.slice(0, -1)); u = e.a === u ? e.b : e.a; } way.push(nodes[main.i], main.p, main.out);
  const back = far(goal[0]), deg = nodes.map((_, i) => links[i].filter(e => e.on).length), special = new Set([goal[0], main.i, side.i]), onWay = new Set(); for (let u = goal[0]; u !== main.i;) { onWay.add(u); const e = f.from[u]; u = e.a === u ? e.b : e.a; } for (let u = side.i; u !== goal[0];) { onWay.add(u); const e = back.from[u]; u = e.a === u ? e.b : e.a; }
  return { seed, nodes, lines, way, length: f.d[goal[0]] + gr - R0, main, side, dead: nodes.filter((_, i) => deg[i] === 1 && !special.has(i)), sideLength: back.d[side.i] + gr - R0, worst: Math.max(...back.d.filter(d => d < 1e8)), reach: seen.size, finish() {
    // 地標：先挑岔路，彼此隔開，直到走到哪裡都離某個地標不遠；由遠到近輪流放石碑、石像、冰晶
    const can = nodes.map((_, i) => i).filter(i => deg[i] >= 2 && i !== goal[0] && seen.has(i)), got = [], near = nodes.map(() => 1e9); while (got.length < 12) { let b = -1, bs = -1; for (const i of can) { if (got.includes(i)) continue; const s = Math.min(near[i], 200) + (deg[i] >= 3 ? 45 : 0) + (onWay.has(i) ? 30 : 0); if (s > bs) { bs = s; b = i; } } if (b < 0) break; got.push(b); far(b).d.forEach((d, i) => near[i] = Math.min(near[i], d)); }
    got.sort((a, b) => back.d[b] - back.d[a]); const cn = ['一', '二', '三', '四'], names = { stele: i => `石碑：${cn[i]}道刀痕`, statue: i => ['石像：披斗篷的人', '石像：石鈴', '石像：石燈', '石像：斷鍊'][i], crystal: i => ['冰晶：獨柱', '冰晶：雙生', '冰晶：拱門', '冰晶：冰花'][i] };
    this.marks = got.map((n, k) => { const kind = ['stele', 'statue', 'crystal'][k % 3], i = k / 3 | 0, dir = links[n].filter(e => e.on).map(e => { const l = e.a === n ? e.line[1] : e.line.at(-2); return Math.atan2(l[0] - nodes[n][0], l[1] - nodes[n][1]); }); for (const m of gate) if (m.i === n) dir.push(Math.atan2(m.p[0] - nodes[n][0], m.p[1] - nodes[n][1])); dir.sort((a, b) => a - b); let w = 0, at = 0; dir.forEach((a, j) => { const g = (dir[j + 1] ?? dir[0] + Math.PI * 2) - a; if (g > w) { w = g; at = a + g / 2; } }); return { kind, i, name: names[kind](i), node: nodes[n], x: nodes[n][0] + Math.sin(at) * 3.7, z: nodes[n][1] + Math.cos(at) * 3.7, yaw: at + Math.PI, r: { stele: 1.15, statue: 1.5, crystal: 1.7 }[kind], left: Math.round(back.d[n]) }; });
    this.spread = Math.round(Math.max(...near.filter((d, i) => seen.has(i)))); this.forks = nodes.filter((_, i) => deg[i] >= 3 && onWay.has(i) && !special.has(i) && !got.includes(i)); return this; } };
}
/** 林外的小路：離柱子 d 公尺時偏多少（公尺換成角度用）。和 f069_pines.js 的 path 一樣。 */
export const pathLat = d => (Math.sin(d * .021 + .6) * 24 + Math.sin(d * .047) * 7) * (d <= 110 ? 0 : d >= 190 ? 1 : ((t => t * t * (3 - 2 * t))((d - 110) / 80)));
function outerPath(d) { return Math.atan2(pathLat(d), d); }
let best = null; const hard = m => Math.abs(m.length - 560) + Math.abs(m.sideLength - 560) + Math.abs(m.dead.length - 9) * 20 + Math.max(0, m.worst - 700) * .8; for (let s = 1; s <= 160; s++) { const m = build(6900 + s); if (m && m.reach > m.nodes.length * .93 && (!best || hard(m) < hard(best))) best = m; } best.finish();
// ---- 一公尺一格：每格記「離樹牆多遠」，正的是路，負的在樹牆裡
const D = new Float32Array(NG * NG).fill(-40); for (const l of best.lines) for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], bx = l[i][0] - ax, bz = l[i][1] - az, q = bx * bx + bz * bz, m = 24; for (let j = Math.max(0, Math.floor(Math.min(az, az + bz) - m - Z0)); j <= Math.min(NG - 1, Math.max(az, az + bz) + m - Z0); j++) for (let k = Math.max(0, Math.floor(Math.min(ax, ax + bx) - m - X0)); k <= Math.min(NG - 1, Math.max(ax, ax + bx) + m - X0); k++) { const x = X0 + k - ax, z = Z0 + j - az, t = Math.min(1, Math.max(0, (x * bx + z * bz) / q)), d = HALF - Math.hypot(x - bx * t, z - bz * t); if (d > D[j * NG + k]) D[j * NG + k] = d; } }
for (const n of [...best.nodes, best.main.p, best.side.p]) for (let j = -9; j <= 9; j++) for (let k = -9; k <= 9; k++) { const a = Math.round(n[1] - Z0) + j, b = Math.round(n[0] - X0) + k, o = a * NG + b, d = HALF + 1.5 - Math.hypot(X0 + b - n[0], Z0 + a - n[1]); if (D[o] > -4 && d > D[o]) D[o] = d; }   // 路口寬一點
for (let j = 0; j < NG; j++) for (let k = 0; k < NG; k++) { const o = j * NG + k; D[o] = Math.max(D[o], -region(X0 + k, Z0 + j)); }
for (const m of best.marks) for (let j = -10; j <= 10; j++) for (let k = -10; k <= 10; k++) { const a = Math.round(m.node[1] - Z0) + j, b = Math.round(m.node[0] - X0) + k, o = a * NG + b, d = 7.6 - Math.hypot(X0 + b - m.node[0], Z0 + a - m.node[1]); if (d > D[o]) D[o] = d; }   // 有地標的路口是一小塊空地
/** 離樹牆多遠：正的是能走的地方，負的在樹牆裡。迷宮外面回傳很大的數。 */
export function wall(x, z) { const u = x - X0, v = z - Z0, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= NG - 1 || j >= NG - 1) return 99; const f = u - i, g = v - j, o = j * NG + i; return (D[o] * (1 - f) + D[o + 1] * f) * (1 - g) + (D[o + NG] * (1 - f) + D[o + NG + 1] * f) * g; }
/** 同上，但連地標也算擋路。 */
export function open(x, z) { let o = wall(x, z); if (o < 60) for (const m of best.marks) { const dx = x - m.x, dz = z - m.z; if (Math.abs(dx) < 12 && Math.abs(dz) < 12) o = Math.min(o, Math.hypot(dx, dz) - m.r); } return o; }
/** 把人或怪物推出樹牆和地標。 */
export function mazePush(p, r = .5) { for (let n = 0; n < 8; n++) { const o = open(p.x, p.z); if (o >= r) return; const gx = (open(p.x + 1, p.z) - open(p.x - 1, p.z)) / 2, gz = (open(p.x, p.z + 1) - open(p.x, p.z - 1)) / 2, g = Math.hypot(gx, gz), s = Math.min(4, (r - o) / Math.max(g, .4)) / Math.max(g, .05); p.x += (g < .05 ? 1 : gx) * s; p.z += gz * s; } }
/** 兩點之間有沒有被樹牆擋住。 */
export function sees(ax, az, bx, bz) { if (open(ax, az) > 60 && open(bx, bz) > 60) return true; const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 1.5); for (let i = 1; i < n; i++) if (open(ax + (bx - ax) * i / n, az + (bz - az) * i / n) < -.4) return false; return true; }
export const inMaze = (x, z) => region(x, z) > 0;
const px = new Uint8Array(NG * NG * 4); for (let i = 0; i < NG * NG; i++) { px[i * 4] = Math.round(Math.min(1, Math.max(0, D[i] / 16 + .5)) * 255); px[i * 4 + 1] = region(X0 + i % NG, Z0 + Math.floor(i / NG)) > 0 ? 255 : 0; px[i * 4 + 3] = 255; }
const tex = new THREE.DataTexture(px, NG, NG); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
export const MAZE = { found: new Set(), ...best, R0, R1, tex, enter: [polar(R1 + 17, best.main.a), polar(R1 - 20, best.main.a)] };
/** 給雪地用：x 是離樹牆多遠（公尺，±8），y 是在不在迷宮裡。 */
export const mazeGlsl = `uniform sampler2D tMaze; vec2 mazeAt(vec2 p){ vec2 u = (p-vec2(${X0.toFixed(3)},${Z0.toFixed(3)})+.5)/${NG.toFixed(1)}; if (max(abs(u.x-.5),abs(u.y-.5)) > .499) return vec2(8.,0.); vec4 t = texture2D(tMaze,u); return vec2((t.r-.5)*16.,t.g); }`;
