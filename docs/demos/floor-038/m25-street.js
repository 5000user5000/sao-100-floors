// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M25 工坊街（12 棟別墅）不換模型。由 m135-walk 在 lod25 開啟時呼叫。human_reviewed: false
// 原本：走近 58 m 才整排換成高細節模型，之前是另一種外形的簡化屋。現在模型只有原來那一份，拆成兩部分：
//   骨架——最大尺寸 1.5 m 以上的構件（牆、石飾帶、屋面、窗扇、門、藤架），城看得到時一直畫；
//   小件——其餘（一片片筒瓦、百葉葉片、花、鐵件），依 5 m 格與視野挑選，30–44 m 以抖動漸顯。外形、顏色、位置都是同一份頂點。
import { cells, fade } from './m25-cull.js';
export const STREET25 = { size: 1.5, fade: [30, 44], far: [110, 135] };

export async function street25(T, nearG) {
  const by = new Map(), info = { base: 0, small: 0 }, small = [], base = [], R = STREET25;
  for (const m of [...nearG.children]) { const k = /^m13-([abcs])-(.*)$/.exec(m.name); if (!k) continue; if (k[1] === 's' && !/gloss/.test(k[2])) continue; if (!by.has(k[2])) by.set(k[2], []); by.get(k[2]).push(m); }
  if (by.size < 5) throw new Error('工坊街網格名稱不符，無法拆成骨架與小件');
  const t0 = performance.now(); for (const [name, L] of by) { await new Promise((q) => setTimeout(q, 0)); // 三排合成一份：draw call 由每排一個減為一個
    const nv = L.reduce((a, m) => a + m.geometry.attributes.position.count, 0), ni = L.reduce((a, m) => a + m.geometry.index.count, 0), at = {}, I = new Uint32Array(ni); for (const [q, z] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]]) at[q] = new T.BufferAttribute(new Float32Array(nv * z), z); let v0 = 0, i0 = 0;
    for (const m of L) { const g = m.geometry, n = g.attributes.position.count; for (const q in at) if (g.attributes[q]) at[q].array.set(g.attributes[q].array, v0 * at[q].itemSize); const s = g.index.array; for (let i = 0; i < s.length; i++) I[i0 + i] = s[i] + v0; v0 += n; i0 += s.length; }
    const P = at.position.array, par = new Int32Array(nv).map((_, i) => i), f = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }, key = new Map(); for (let i = 0; i < nv; i++) { const k = `${Math.round(P[i * 3] * 500)},${Math.round(P[i * 3 + 1] * 500)},${Math.round(P[i * 3 + 2] * 500)}`, q = key.get(k); if (q === undefined) key.set(k, i); else par[f(i)] = f(q); }
    for (let t = 0; t < ni; t += 3) { par[f(I[t])] = f(I[t + 1]); par[f(I[t + 1])] = f(I[t + 2]); } const bb = new Map(); for (let i = 0; i < nv; i++) { const r = f(i); let b = bb.get(r); if (!b) bb.set(r, (b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9])); for (let q = 0; q < 3; q++) { const v = P[i * 3 + q]; if (v < b[q * 2]) b[q * 2] = v; if (v > b[q * 2 + 1]) b[q * 2 + 1] = v; } }
    const A = [], B = []; for (let t = 0; t < ni; t += 3) { const b = bb.get(f(I[t])); (Math.hypot(b[1] - b[0], b[3] - b[2], b[5] - b[4]) >= R.size ? A : B).push(I[t], I[t + 1], I[t + 2]); }
    for (const [ix, sm] of [[A, false], [B, true]]) { if (!ix.length) continue; const g = new T.BufferGeometry(); for (const q in at) g.setAttribute(q, at[q]); g.setIndex(new T.BufferAttribute(Uint32Array.from(ix), 1)); const o = new T.Mesh(g, sm ? fade(L[0].material, ...R.fade) : L[0].material); o.name = `m25-st-${sm ? 'small' : 'base'}-${name}`; o.receiveShadow = true; o.castShadow = false; o.frustumCulled = false; nearG.add(o); const e = cells(T, o, sm ? 5 : 30, { shadow: false }); (sm ? small : base).push(e); info[sm ? 'small' : 'base'] += ix.length / 3; }
    for (const m of L) { m.removeFromParent(); }
  }
  const fur = nearG.children.filter((m) => /^m13-s-/.test(m.name)); for (const m of fur) if (!/s-m13-paint$/.test(m.name)) { m.material = fade(m.material, ...R.far); m.userData.tiny = true; } // 街道家具：大件（樹、井、棚）一直在，零星小件 110–135 m 漸顯
  info.ms = Math.round(performance.now() - t0); const S = { info, hold: false, meshes: [...base, ...small].map((e) => e.o), update(cam, fr, d) { if (S.hold) return; const on = d < 460; for (const m of nearG.children) m.visible = on && (!m.userData.tiny || d < R.far[1]); if (!on) return; for (const e of base) e.cull(fr, cam); const sn = d < R.fade[1] + 2; for (const e of small) { e.o.visible = sn; if (sn) e.cull(fr, cam, R.fade[1]); } for (const e of [...base, ...small]) if (e.o.visible && !e.o.geometry.drawRange.count) e.o.visible = false; } }; return S; // hold：預先上傳時暫停挑選
}
