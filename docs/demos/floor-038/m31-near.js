// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M31 近景民房與小店：分批載入、釋放、挑選與漸變（near=0 關閉）。由 m135-city 在建全程版建物時呼叫。human_reviewed: false
// 資料：m31-plan 的 PLAN.n31（行業、增建、門前小物、碰撞）。外形：背景工作跑 m27-near（m31-gen），主執行緒只搬陣列。
// 畫法：牆體全城共用一個頂點池、一個索引；瓦、窗扇等小件每種一個 InstancedMesh。附近 R1＋18 m 內先載好，只有 R1 內且在視野裡的才送出，所以 draw call 固定約 24，和棟數無關。
// 失敗：著色器接點對不上、編譯失敗、生成連續出錯，都就地關掉近景級，畫面留在 m25 級（增建照常），不重載、不缺屋。狀態在 window.__m31。
import { partGeos } from './m27-parts.js';
import { gen31, strip, farExt } from './m31-gen.js';
import { Writer } from './m27-parts.js';
import { mats31 } from './m31-mat.js';

const LOAD = 18, KEEP = 14, RAMP = 500, INBOX = 2.5; // 預載餘裕、釋放遲滯（m）、剛載入時的漸入（毫秒）、每幀搬資料的時間上限（毫秒，至少一棟）
const SAME = ['mask', 'g', 'top', 'side', 'cave', 'terrace', 'balc', 'flat', 'join', 'snug'];

export function prep31(api, list, frame) { // 把配置的 N 和城裡的 B 對齊；回傳給 houses25 的選項
  const M = api.M10.PLAN.n31, L = [], bad = []; for (const B of list) { const N = M.get(B.s.id); if (!N) continue; for (const k of SAME) if (B[k] !== N[k] && !(k === 'join' && !N.snug)) bad.push(`${N.id}.${k}`); if (B.r.some((v, i) => Math.abs(v - N.r[i]) > 1e-6) || (B.look || B.cls) !== N.cls || (!N.terrace && N.cls === 'house' && B.hip !== N.hip)) bad.push(`${N.id}.外形`);
    B.ax = N.ax; Object.assign(N, { wall: B.wall, roof: B.roof, roofD: B.roofD, trim: B.trim, lit: B.lit, k30: B.k30 || null }); L.push(N); }
  if (bad.length) throw new Error(`M31：近遠兩級參數不一致 ${bad.length} 處，例如 ${bad.slice(0, 3).join('、')}`); if (L.length !== M.size) throw new Error(`M31：城裡找到 ${L.length} 棟，配置有 ${M.size} 棟`);
  const W = new Writer(frame), alpha = new Uint8Array(4096), opt = { alpha, rev: 0, hid: (B) => { const N = M.get(B.s.id); return N ? N.hid : 0; }, tris: 0,
    write(B, LV, O) { const N = M.get(B.s.id); if (!N) return; const a = O.i.length + O.j.length; W.O = { ...O }; W.frame(B.s.lot); farExt(W, N, LV, (f) => { W.O.i = f ? O.j : O.i; }); if (LV) opt.tris += (O.i.length + O.j.length - a) / 3; W.O = null; /* 不留住 houses25 的暫存陣列 */ } };
  return { list: L, opt, frame };
}

export function near31(T, api, { list, opt, frame }, H25, band) {
  const info = window.__m31 = { state: 'loading', band, stat: api.M10.PLAN.stat31, far: { extTris: Math.round(opt.tris) }, houses: list.length, loaded: 0, drawn: 0, tris: 0, instances: 0, calls: 0, gen: { n: 0, sum: 0, max: 0, avg: 0 }, insertMax: 0, composeMax: 0, composes: 0, poolUse: 0, worker: false, errors: 0 };
  info.shops = list.filter((N) => N.trade).map((N) => ({ id: N.id, trade: N.trade, theme: N.theme, themed: !!N.themed, hidden: N.hidden, kind: N.cls === 'ind' ? '工坊' : '店舖', u: +N.L.front[0].toFixed(1), v: +N.L.front[1].toFixed(1), out: N.L.out, w: N.L.w, d: N.L.d, h: N.s.h, door: N.door || null, post: N.L.post || 0 })); // 之後做室內用：每間店的行業、門口位置與朝向、門在正面的哪裡
  if (!band) { info.state = 'far-only'; return null; } // 低畫質與觸控裝置：只有 m25 級加增建
  const [R0, R1] = band, RL = R1 + LOAD, group = new T.Group(); group.name = 'm31-near'; group.matrixAutoUpdate = false;
  const tex = new T.DataTexture(opt.alpha, 64, 64, T.RedFormat, T.UnsignedByteType); tex.magFilter = tex.minFilter = T.NearestFilter; tex.generateMipmaps = false; tex.unpackAlignment = 1; tex.needsUpdate = true;
  const S = { on: true, tex, fade: new T.Vector4(R0, R1, -1, 0) }, MT = mats31(T, H25.mat, S), { G, tri } = partGeos(T);

  // ---------------------------------------------------------------- 共用緩衝區
  const area = Math.min(1, (RL + 12) ** 2 / 90 ** 2), dyn = (a) => { a.setUsage(T.DynamicDrawUsage); return a; };
  function pool(cap, icap, mat, name, order) { const g = new T.BufferGeometry(), A = [['position', Float32Array, 3, false, 'p'], ['normal', Int8Array, 4, true, 'n'], ['uv', Float32Array, 2, false, 'u'], ['aC', Uint8Array, 4, true, 'c'], ['aP', Uint8Array, 4, true, 'q'], ['a31', Float32Array, 1, false, '']].map(([n, C, z, nm, k]) => { const a = dyn(new T.BufferAttribute(new C(cap * z), z, nm)); g.setAttribute(n, a); return [a, z, k]; });
    const ix = dyn(new T.BufferAttribute(new Uint32Array(icap), 1)); g.setIndex(ix); g.setDrawRange(0, 0); const m = new T.Mesh(g, mat); m.name = name; m.frustumCulled = false; m.receiveShadow = name === 'm31-shell'; m.castShadow = false; m.matrixAutoUpdate = false; m.renderOrder = order; m.visible = false; group.add(m); let gaps = [[0, cap]], used = 0;
    return { m, g, get ix() { return g.index; }, get use() { return used / cap; }, alloc(n) { const i = gaps.findIndex((e) => e[1] >= n); if (i < 0) return -1; const e = gaps[i], s = e[0]; e[0] += n; e[1] -= n; if (!e[1]) gaps.splice(i, 1); used += n; return s; },
      free(s, n) { used -= n; gaps.push([s, n]); gaps.sort((a, b) => a[0] - b[0]); const o = []; for (const e of gaps) { const l = o[o.length - 1]; if (l && l[0] + l[1] === e[0]) l[1] += e[1]; else o.push(e); } gaps = o; },
      write(s, d, hid) { const n = d.p.length / 3; for (const [a, z, k] of A) { if (k) a.array.set(d[k], s * z); else a.array.fill(hid, s, s + n); a.addUpdateRange(s * z, n * z); a.needsUpdate = true; } },
      room(n) { if (n <= g.index.array.length) return; g.setIndex(dyn(new T.BufferAttribute(new Uint32Array(Math.ceil(n * 1.4)), 1))); info.grown = (info.grown || 0) + 1; },
      flush(n) { const x = g.index; x.clearUpdateRanges(); if (n) { x.addUpdateRange(0, n); x.needsUpdate = true; } g.setDrawRange(0, n); m.visible = n > 0; } }; }
  const shell = pool(Math.round(900e3 * area), Math.round(700e3 * area), MT.near, 'm31-shell', 0), pane = pool(4000, 6000, MT.pane, 'm31-pane', 3), I0 = { tile: 70e3, cut: 15e3, slab: 9e3, rafter: 3e3, bar: 5e3, leaves: 4500, louver: 2e3, bloom: 2e3, sash: 1500, creeper: 1500, plank: 1200 }, parts = {};
  function part(k, cap) { const g = G[k], m = new T.InstancedMesh(g, MT.near, cap); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor = dyn(new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3)); const h = dyn(new T.InstancedBufferAttribute(new Float32Array(cap), 1)); g.setAttribute('a31', h); m.name = `m31-${k}`; m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; group.add(m); return (parts[k] = { m, h, cap, n: 0, tri: tri[k] }); }
  for (const k in G) part(k, Math.round((I0[k] || 600) * Math.max(0.35, area)));
  const grow = (k, n) => { const q = parts[k]; q.m.removeFromParent(); q.m.dispose(); q.m.geometry.dispose(); info.grown = (info.grown || 0) + 1; return part(k, Math.ceil(n * 1.4)); };

  // ---------------------------------------------------------------- 棟：位置、狀態（0 沒載、1 生成中、2 待搬入、3 可用）
  const { ox, oz, ux, uz, vx, vz } = frame, byId = new Map(), HS = list.map((N) => { const [cu, cv] = N.s.lot.c, h = { N, hid: N.hid, x: ox + ux * cu + vx * cv, z: oz + uz * cu + vz * cv, y: (N.g + N.top + N.s.roof) / 2, hy: (N.top + N.s.roof - N.g) / 2 + 1.5, rad: Math.hypot(N.s.lot.w, N.s.lot.d) / 2 + 1.3, st: 0, d: 1e9, v: -1, nv: 0, pv: -1, data: null, a: 0, t0: 0, on: false }; byId.set(N.id, h); return h; });
  const cam = { x: 1e9, y: 0, z: 0 }, inbox = [], ramp = new Set(), sph = new T.Sphere(), fr = new T.Frustum(), PM = new T.Matrix4(); let busy = 0, W = null, shown = [], dirty = false, lastV = -1, fails = 0;
  const setA = (h, a) => { h.a = a; const v = Math.round(a * 255), o = opt.alpha[h.hid]; if (v === o) return; opt.alpha[h.hid] = v; tex.needsUpdate = true; if (v > 127 !== o > 127) opt.rev++; };
  const got = (h, d) => { busy--; if (h.st !== 1) return; if (h.d > RL + KEEP) { h.st = 0; return; } h.st = 2; h.data = d; inbox.push(h); const g = info.gen; g.n++; g.sum += d.ms; g.max = Math.max(g.max, +d.ms.toFixed(1)); g.avg = +(g.sum / g.n).toFixed(2); }, bad = (h, e) => { busy--; if (h) h.st = 9; info.errors++; console.warn('[M31] 近景生成失敗，這棟留在 m25 級', h && h.N.id, e); if (++fails > 12) disable(new Error(`近景生成連續失敗：${e}`)); };
  try { W = new Worker(new URL('./m31-worker.js', import.meta.url), { type: 'module' }); W.onmessage = (e) => { if (e.data.ready) { info.worker = true; return; } const h = byId.get(e.data.id); if (e.data.error) bad(h, e.data.error); else { fails = 0; got(h, e.data.d); } }; W.onerror = (e) => { console.warn('[M31] 背景生成無法啟動，改在主執行緒逐幀生成', e.message || e); W = null; info.worker = false; for (const h of HS) if (h.st === 1) h.st = 0; busy = 0; }; W.postMessage({ init: frame }); } catch (e) { W = null; }

  function release(h) { if (h.st === 3) { shell.free(h.v, h.nv); if (h.pv >= 0) pane.free(h.pv, h.data.pane.p.length / 3); if (h.on) dirty = true; info.loaded--; } if (h.st === 2) inbox.splice(inbox.indexOf(h), 1); h.st = 0; h.data = null; h.on = false; h.v = h.pv = -1; ramp.delete(h); setA(h, 0); }
  function insert(h) { // 搬進共用緩衝區；離漸變帶還遠就直接設成可用，已經在帶內（剛進城、傳送）才用 0.5 秒漸入
    const d = h.data, n = d.v.p.length / 3, s = shell.alloc(n); if (s < 0) { h.st = 0; h.data = null; h.wait = performance.now() + 3000; info.full = (info.full || 0) + 1; return; } shell.write(s, d.v, h.hid); h.v = s; h.nv = n; d.v = { i: d.v.i }; if (d.pane) { const m = d.pane.p.length / 3; h.pv = pane.alloc(m); if (h.pv >= 0) { pane.write(h.pv, d.pane, h.hid); } }
    h.st = 3; info.loaded++; if (h.d > R1) setA(h, 1); else { info.late = (info.late || 0) + 1; h.t0 = performance.now(); ramp.add(h); setA(h, 0.004); } }
  function want() { let q = []; for (const h of HS) { const dx = h.x - cam.x, dz = h.z - cam.z, f = Math.max(0, Math.hypot(dx, dz) - h.rad), e = Math.max(0, Math.abs(cam.y - h.y) - h.hy); h.d = Math.hypot(f, e); if (h.d < RL) { if (!h.st && !(h.wait > performance.now())) q.push(h); } else if (h.st && h.st !== 1 && h.st !== 9 && h.d > RL + KEEP) release(h); }
    if (!q.length) return; q.sort((a, b) => a.d - b.d); const lim = W ? 6 : 1; for (const h of q) { if (busy >= lim) break; busy++; h.st = 1; if (W) W.postMessage({ o: strip(h.N) }); else try { got(h, gen31(strip(h.N), frame)); } catch (e) { bad(h, e); } } }
  function compose() { const t0 = performance.now(); let ni = 0, np = 0; const cnt = {}; for (const h of shown) { ni += h.data.v.i.length; if (h.pv >= 0) np += h.data.pane.i.length; for (const k in h.data.parts) cnt[k] = (cnt[k] || 0) + h.data.parts[k].n; } shell.room(ni); pane.room(np); for (const k in parts) { parts[k].n = 0; if (cnt[k] > parts[k].cap) grow(k, cnt[k]); }
    let w = 0, z = 0, tr = 0, ins = 0; const A = shell.ix.array, B = pane.ix.array; for (const h of shown) { const I = h.data.v.i, v = h.v; for (let i = 0; i < I.length; i++) A[w++] = I[i] + v; if (h.pv >= 0) { const J = h.data.pane.i; for (let i = 0; i < J.length; i++) B[z++] = J[i] + h.pv; } for (const k in h.data.parts) { const s = h.data.parts[k], q = parts[k]; q.m.instanceMatrix.array.set(s.m, q.n * 16); q.m.instanceColor.array.set(s.c, q.n * 3); q.h.array.fill(h.hid, q.n, q.n + s.n); q.n += s.n; } }
    shell.flush(w); pane.flush(z); tr = (w + z) / 3; let calls = (w ? 1 : 0) + (z ? 1 : 0); for (const k in parts) { const q = parts[k]; q.m.count = q.n; q.m.visible = q.n > 0; if (!q.n) continue; calls++; ins += q.n; tr += q.n * q.tri; for (const a of [q.m.instanceMatrix, q.m.instanceColor, q.h]) { a.clearUpdateRanges(); a.addUpdateRange(0, q.n * a.itemSize); a.needsUpdate = true; } }
    dirty = false; const ms = performance.now() - t0; info.composes++; info.composeMax = Math.max(info.composeMax, +ms.toFixed(1)); Object.assign(info, { drawn: shown.length, tris: Math.round(tr), instances: ins, calls, poolUse: +shell.use.toFixed(2) }); }

  function update(c, hidden) { // 每幀：c＝本幀相機；hidden(N)＝洞口遮擋等已知看不到的
    if (!S.on) return; const p = c.position, now = performance.now(); if (H25.mat.version !== lastV) { lastV = H25.mat.version; MT.near.needsUpdate = true; } // m25 材質後來接上洞內光照時，近景級跟著重編
    const mv = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z); cam.x = p.x; cam.y = p.y; cam.z = p.z; if (mv > 0 || busy < 6) want();
    const t0 = performance.now(); let k = 0; if (inbox.length > 1) inbox.sort((a, b) => b.d - a.d); while (inbox.length && (!k || performance.now() - t0 < INBOX)) { insert(inbox.pop()); k++; } if (k) info.insertMax = Math.max(info.insertMax, +(performance.now() - t0).toFixed(1));
    for (const h of ramp) { const a = Math.min(1, (now - h.t0) / RAMP); setA(h, Math.max(0.004, a)); if (a >= 1) ramp.delete(h); }
    PM.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); fr.setFromProjectionMatrix(PM); let ch = dirty; for (const h of HS) { let on = false; if (h.st === 3 && h.d < R1 + (h.on ? 2 : 1) && !(hidden && hidden(h.N))) { sph.center.set(h.x, h.y, h.z); sph.radius = Math.hypot(h.rad, h.hy) + 1.5 + h.d * (h.on ? 0.24 : 0.12); on = fr.intersectsSphere(sph); } if (on !== h.on) { h.on = on; ch = true; } } // 視野外多留約 7°（離開時 14°），小幅轉頭不用重組
    if (ch) { shown = HS.filter((h) => h.on).sort((a, b) => a.d - b.d); compose(); } }
  function disable(e) { if (!S.on) return; S.on = false; const why = String(e && e.message ? e.message : e); for (const h of HS) { h.on = false; setA(h, 0); } shown = []; group.visible = false; opt.rev++; MT.off(); if (W) W.terminate(); W = null; info.state = 'fail'; info.error = why; console.warn('[M31] 近景級已關閉，畫面留在 m25 級', e); }
  const vis = () => [shell.m, pane.m, ...Object.values(parts).map((q) => q.m)];
  async function settle() { // 其他美術都定案後：接上洞內光照、預編譯、先把緩衝區送上顯示卡；有任何著色器編不過就退回 m25 級
    if (!S.on) return; try { if (api.lit23) api.lit23(MT.pane); MT.near.needsUpdate = MT.pane.needsUpdate = true; await api.renderer.compileAsync(api.scene, api.camera).catch(() => {}); if (!S.on) return; const hold = S.hold = true; void hold;
      for (const m of vis()) { const v = m.visible, c = m.count, dr = { ...m.geometry.drawRange }; if (v) continue; m.visible = true; if (m.isInstancedMesh) m.count = 1; else m.geometry.setDrawRange(0, 3); await new Promise((r) => setTimeout(r, 24)); if (m.isInstancedMesh ? m.count === 1 && !parts[m.name.slice(4)].n : m.geometry.drawRange.count === 3) { m.visible = v; if (m.isInstancedMesh) m.count = c; else m.geometry.setDrawRange(dr.start, dr.count); } }
      const P = api.renderer.info.programs.filter((p) => p.diagnostics && p.diagnostics.runnable === false && /n31/.test(p.cacheKey)); if (P.length) throw new Error(`著色器編譯失敗 ${P.length} 個：${String(P[0].diagnostics.fragmentShader.log || P[0].diagnostics.vertexShader.log || P[0].diagnostics.programLog).slice(0, 200)}`); if (info.state === 'loading') info.state = 'ok'; } catch (e) { disable(e); } }
  const N = { group, update, settle, disable, info, fade: S.fade, HS, state: S, ready: () => !busy && !inbox.length && !ramp.size && !HS.some((h) => !h.st && h.d < RL) }; Object.defineProperty(info, 'debug', { value: N, enumerable: false }); return N;
}
