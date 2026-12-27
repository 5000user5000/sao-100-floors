// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M27 近景房屋模型套件：對外入口。human_reviewed: false
// kit27({ T, src, houses25, frame }) → { near(list), far(list, ext), drop(group), fade }
//   list＝m135-city 交給 m25-houses 的同一批 B（檢視頁用 m27-spec.makeB 產生）。
//   near(list)：近景級。整批共用 1 個合併網格＋1 個玻璃網格＋每種小件 1 個 InstancedMesh，棟數增加不會增加 draw call。
//   far(list)：m25 級。直接呼叫 m25-houses.js 的 houses25()，不是仿製；增建另併成 1 個同格式的網格。
//   group.userData.per[i].openings：每棟門窗的位置表（室內要對的資料；欄位見 M27_REPORT.md）。
import { Writer, partGeos } from './m27-parts.js';
import { near27 } from './m27-near.js';
import { extra27 } from './m27-extra.js';
import { fadeMat, paneMat } from './m27-mat.js';
import { INNER } from './m27-spec.js';
export * from './m27-spec.js';
export { loadSrc } from './m27-mat.js';

export function kit27({ T, src, houses25, frame = { ox: 0, oz: 0, ux: 1, uz: 0, vx: 0, vz: 1, FLIP: false } }) {
  const fade = new T.Vector4(22, 34, -1, 0), { G, tri } = partGeos(T); let mats = null;
  const h25 = (list) => houses25({ T, list, blocks: [{ list, rng: [null, null, null] }], frame, src }), ready = (m25) => mats || (mats = { near: fadeMat(T, m25, fade, 1, true), far: fadeMat(T, m25, fade, -1, false), pane: paneMat(T, fade) });
  const mesh = (W, m, name) => { const o = new T.Mesh(W.geo(T), m); o.name = name; o.castShadow = o.receiveShadow = true; return o; };
  function far(list, ext = true) {
    if (!src.m30) for (const B of list) B.k30 = null; // M30：沒有石紋時不能帶低位元，兩級一起退回舊石牆
    const H = h25(list), M = ready(H.mat), g = new T.Group(), t = H.tiers[2]; g.name = 'm27-far'; t.idx.array.set(t.master); t.idx.needsUpdate = true; t.geo.setDrawRange(0, t.master.length); t.mesh.visible = true; t.mesh.material = M.far; t.mesh.castShadow = true; H.group.remove(t.mesh); g.add(t.mesh); let ex = 0;
    if (ext) { const W = new Writer(frame); for (const B of list) { W.frame(B.s.lot); extra27(W, B, 1); } ex = W.O.i.length / 3; if (ex) g.add(mesh(W, M.far, 'm27-far-ext')); }
    g.userData = { base: t.full, ext: ex, kits: H, tris: t.full + ex, calls: g.children.length }; return g;
  }
  function near(list) {
    if (!src.m30) for (const B of list) B.k30 = null;
    if (!mats) ready(h25(list.slice(0, 1)).mat);
    const W = new Writer(frame), g = new T.Group(), per = []; W.pane = new Writer(frame); W.parts = {}; g.name = 'm27-near';
    for (const B of list) { const i0 = W.O.i.length + W.pane.O.i.length, n0 = Object.fromEntries(Object.entries(W.parts).map(([k, v]) => [k, v.length])); W.frame(B.s.lot); W.pane.frame(B.s.lot); near27(W, B); let p = 0, ni = 0, tl = 0; for (const [k, v] of Object.entries(W.parts)) { const n = (v.length - (n0[k] || 0)) / 19; p += n * tri[k]; ni += n; if (k === 'tile' || k === 'slab') tl += n * tri[k]; } const s = (W.O.i.length + W.pane.O.i.length - i0) / 3; per.push({ id: B.id, type: B.type, trade: B.trade, shell: s, parts: p, inst: ni, roof: tl, tris: s + p, openings: W.open, inner: { ...INNER, w: B.r[1] - B.r[0], d: B.r[3] - B.r[2], h: B.s.h } }); }
    if (W.O.p.some((v) => !Number.isFinite(v))) throw new Error('M27：近景幾何含無效座標');
    g.add(mesh(W, mats.near, 'm27-shell')); let bytes = (W.O.p.length / 3) * 32 + W.O.i.length * 4; if (W.pane.O.i.length) { const o = mesh(W.pane, mats.pane, 'm27-pane'); o.castShadow = false; g.add(o); }
    for (const [k, v] of Object.entries(W.parts)) { const n = v.length / 19, m = new T.InstancedMesh(G[k], mats.near, n), c = new Float32Array(n * 3), M = m.instanceMatrix.array; for (let i = 0; i < n; i++) { for (let j = 0; j < 16; j++) { const x = v[i * 19 + j]; if (!Number.isFinite(x)) throw new Error(`M27：小件 ${k} 含無效矩陣`); M[i * 16 + j] = x; } for (let j = 0; j < 3; j++) c[i * 3 + j] = v[i * 19 + 16 + j]; } m.instanceColor = new T.InstancedBufferAttribute(c, 3); m.name = `m27-${k}`; m.castShadow = k !== 'scroll' && k !== 'bar'; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); bytes += n * 76; }
    g.userData = { per, tris: per.reduce((a, p) => a + p.tris, 0), calls: g.children.length, bytes, parts: Object.fromEntries(Object.entries(W.parts).map(([k, v]) => [k, v.length / 19])) }; return g;
  }
  const drop = (g) => { g.removeFromParent(); g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) o.geometry.dispose(); }); };
  return { near, far, drop, fade, tri };
}
