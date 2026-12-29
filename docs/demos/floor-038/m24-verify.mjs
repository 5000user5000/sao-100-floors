// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M24 城內配置的純世界驗證（Node，不需瀏覽器與 three）。human_reviewed: false
// 用法（在 docs/demos/floor-038）：node m24-verify.mjs。全部走 M8 的同一套步行碰撞（surfaceAt／walkPath），不用傳送代替。離開碼 1＝有失敗。
globalThis.location = { search: '?road=21' };
const W1 = await import('./m1-world.js'), W2 = await import('./m2-world.js'), M8 = await import('./m8-world.js'), M10B = await import('./m10-world.js');
const { installPlan, KEEP } = await import('./m24-world.js'), PL = await import('./m24-plan.js');
const { fromC, toC } = W2, rows = [], add = (name, ok, detail) => rows.push([name, ok, detail]), f1 = (v) => (+v).toFixed(1);
const M10 = installPlan({ W1, W2, M8, M10: M10B }), P = M10.PLAN;

// ---- 1 固定種子
{ const kept = M10B.SOL.filter((s) => KEEP.test(s.id)), sig = (p) => JSON.stringify([p.lots.map((L) => [L.id, L.c, L.t, L.w, L.d, L.h, L.kind, L.mask]), p.streets.map((s) => s.P), p.lamps, p.trees, p.props]); add('固定種子兩次結果相同', sig(PL.makePlan(W2, kept)) === sig(PL.makePlan(W2, kept)), `SEED ${PL.SEED}；${P.stat.lots} 棟（平原 ${P.stat.plain}、洞內 ${P.stat.cave}；店舖 ${P.stat.shops}、指定 ${P.stat.named}）${P.missing.length ? `；放不下：${P.missing}` : ''}`); }

// ---- 2 建物：不重疊、不壓街道廣場階梯、不出城牆與洞壁、同一高度
{ let ov = 0, st = 0, sq = 0, wall = 0, lev = 0, head = 0, first = '';
  const all = [...P.lots, ...P.fixed], note = (t, L) => { first ||= `${t} ${L.id} u ${f1(L.c[0])} v ${f1(L.c[1])}`; };
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j]; if (a.fixed && b.fixed) continue; if (Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) < (Math.hypot(a.w, a.d) + Math.hypot(b.w, b.d)) / 2 && P.sat(a, b, -0.01)) { ov++; note('重疊', a); } }
  for (const L of P.lots) { const cave = L.zone !== 'plain';
    for (const s of cave ? P.lanes : P.streets) for (const p of P.resample(s.P, 1)) if (P.localD(L, p[0], p[1]) < s.h - 0.02) { st++; note('壓路', L); break; }
    for (const q of P.squares) if (q.r ? P.sat(L, { c: [(q.r[0] + q.r[1]) / 2, (q.r[2] + q.r[3]) / 2], t: [1, 0], w: q.r[1] - q.r[0], d: q.r[3] - q.r[2] }, 0) : P.localD(L, q.c[0], q.c[1]) < q.rad) { sq++; note('壓廣場', L); }
    for (const [u, v] of [...P.cornersOf(L.c, L.t, L.w, L.d), L.c]) { if (cave ? u < 250 || u > 504 || Math.abs(v) > P.half(u) + 1.6 : u < 3.6 || u > 250 || Math.abs(v) > 246.4) { wall++; note('出界', L); } if (cave && Math.abs(P.ground(u, v) - L.g) > 0.02) { lev++; note('跨高低差', L); } if (cave && P.ceil(u, v) < L.g + L.h + L.roof + 7.4) { head++; note('頂到洞頂', L); } }
    for (const q of P.courts) if (cave) for (const [u, v] of P.cornersOf(L.c, L.t, L.w, L.d)) if (((u - q.c[0]) / q.ru) ** 2 + ((v - q.c[1]) / q.rv) ** 2 < 1) { sq++; note('壓公共空間', L); } }
  add('建物不重疊、不壓街道與廣場、不出城牆與洞壁', ov + st + sq + wall + lev + head === 0, `重疊 ${ov}、壓路 ${st}、壓廣場 ${sq}、出界 ${wall}、跨高低差 ${lev}、頂到洞頂 ${head}${first ? `；首例：${first}` : ''}`); }

// ---- 3 階梯坡度
{ let mx = 0, id = ''; for (const s of P.stairs) for (let i = 1; i < s.path.length; i++) { const a = s.path[i - 1], b = s.path[i], g = Math.abs(b[2] - a[2]) / Math.hypot(b[0] - a[0], b[1] - a[1]); if (g > mx) { mx = g; id = s.id; } } add(`階梯坡度 ≤ ${M8.WALK.slope}`, mx <= M8.WALK.slope, `${P.stairs.length} 座；最陡 ${mx.toFixed(2)}（${id}）；畫面上每階約 0.2 m（步高上限 ${M8.WALK.stepUp}）`); }

// ---- 4 逐格擴散：自城門內出發，每步都過 surfaceAt；再反向擴散，確認走得回來
const S = 1, UA = -5, VA = -250, NU = 512, NV = 501, cell = (u, v) => Math.round((u - UA) / S) * NV + Math.round((v - VA) / S), cuv = (k) => [UA + Math.floor(k / NV) * S, VA + (k % NV) * S];
const Y = new Float32Array(NU * NV).fill(NaN), ed = new Uint8Array(NU * NV); // ed：四向可走（位元）
{ const Q = [cell(12, 0)]; Y[Q[0]] = 12; for (let h = 0; h < Q.length; h++) { const k = Q[h], iu = Math.floor(k / NV), iv = k % NV; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b], d) => { const ju = iu + a, jv = iv + b; if (ju < 0 || jv < 0 || ju >= NU || jv >= NV) return; const kk = ju * NV + jv, p0 = fromC(UA + iu * S, VA + iv * S), p1 = fromC(UA + (iu + a * 0.5) * S, VA + (iv + b * 0.5) * S), p2 = fromC(UA + ju * S, VA + jv * S), r1 = M8.surfaceAt(p1[0], p1[1], Y[k], 'ground'); if (!r1) return; const r2 = M8.surfaceAt(p2[0], p2[1], r1.y, 'ground'); if (!r2) return; void p0; ed[k] |= 1 << d; if (Number.isNaN(Y[kk])) { Y[kk] = r2.y; Q.push(kk); } }); }
  var reached = Q.length; }
const back = new Uint8Array(NU * NV); { const Q = [cell(12, 0)]; back[Q[0]] = 1; for (let h = 0; h < Q.length; h++) { const k = Q[h]; [[-NV, 0], [NV, 1], [-1, 2], [1, 3]].forEach(([o, d]) => { const kk = k + o; if (kk < 0 || kk >= back.length || back[kk] || Number.isNaN(Y[kk]) || !(ed[kk] & (1 << d))) return; back[kk] = 1; Q.push(kk); }); } }
const okAt = (u, v, r = 0) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const k = cell(u + a, v + b); if (!Number.isNaN(Y[k]) && back[k]) return true; } return false; };
{ const part = (f, u0, u1, v0, v1) => { let st = 0, got = 0, miss = null; for (let u = Math.ceil(u0); u <= u1; u++) for (let v = Math.ceil(v0); v <= v1; v++) { if (!f(u, v)) continue; const p = fromC(u, v); if (M8.groundInfo(p[0], p[1]) === null) continue; st++; const k = cell(u, v); if (!Number.isNaN(Y[k]) && back[k]) got++; else miss ||= [u, v]; } return [got, st, miss]; };
  const bad = [], out = [];
  for (const q of [...P.squares.filter((s) => !s.pool), ...P.courts]) { const [g, s, m] = q.r ? part(() => true, q.r[0], q.r[1], q.r[2], q.r[3]) : q.rad ? part((u, v) => Math.hypot(u - q.c[0], v - q.c[1]) < q.rad - 0.5, q.c[0] - q.rad, q.c[0] + q.rad, q.c[1] - q.rad, q.c[1] + q.rad) : part((u, v) => ((u - q.c[0]) / q.ru) ** 2 + ((v - q.c[1]) / q.rv) ** 2 < 0.96, q.c[0] - q.ru, q.c[0] + q.ru, q.c[1] - q.rv, q.c[1] + q.rv); out.push(`${q.n} ${g}/${s}`); if (!s || g < s * 0.98) bad.push(`${q.n} ${g}/${s}（${m}）`); }
  add('每個廣場與公共空間可達且可返回', !bad.length, bad.length ? bad.join('；') : out.join('、'));
  const b2 = [], o2 = []; for (const r of P.regions) { const [g, s] = part((u, v) => P.regionAt(u, v) === r && !P.stairAt(u, v), r.bb[0], Math.min(502, r.bb[1]), Math.max(-240, r.bb[2]), Math.min(240, r.bb[3])); o2.push(`${r.name}+${r.y} ${g}/${s}`); if (g < 30 || g < s * 0.6) b2.push(`${r.name} ${g}/${s}`); }
  add('每個平台可達且可返回（可站立格六成以上連通）', !b2.length, `${b2.length ? `不足：${b2.join('；')}｜` : ''}${o2.join('、')}`);
  let ln = 0, lm = 0; const lb = []; for (const s of P.lanes) for (const p of P.resample(s.P, 2)) { ln++; if (okAt(p[0], p[1], 1)) lm++; else lb.push(p.map(f1).join('/')); } add('洞內小路全線可達', lb.length === 0, `${lm}/${ln}${lb.length ? `；未達 ${lb.slice(0, 12).join('、')}` : ''}`);
  const sb = []; for (const s of P.stairs) { const a = s.path[0], b = s.path[1]; if (!okAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1)) sb.push(s.id); } add('每座階梯都走得到', !sb.length, sb.length ? `未達：${sb.join('、')}` : `${P.stairs.length} 座`);
  const tb = []; let tn = 0; for (const s of P.streets) for (const p of P.resample(s.P, 2)) { if (P.inSq(p[0], p[1], 2)) continue; tn++; if (!okAt(p[0], p[1], 1)) tb.push(`${s.name} ${p.map(f1).join('/')}`); } add('平原街道全線可達', tb.length === 0, `${tn - tb.length}/${tn}${tb.length ? `；未達 ${tb.slice(0, 10).join('、')}` : ''}`);
}
// ---- 5 淨空與邊界
{ let mn = 1e9, at = null, wall = 0, inb = 0, out = 0; for (let k = 0; k < Y.length; k++) { if (Number.isNaN(Y[k])) continue; const [u, v] = cuv(k); if (u >= 250) { const h = P.ceil(u, v) - Y[k]; if (h < mn) { mn = h; at = [u, v]; } if (Math.abs(v) > P.half(u)) wall++; } else if (Math.abs(v) > 246.4 && u > 0) out++; if (u > 4 && P.lotAt(u, v, 0)) inb++; } add('可走處離洞頂 ≥ 6 m、不穿屋、不出牆', mn >= 6 && !wall && !inb && !out, `到達 ${reached} 格；最低淨空 ${f1(mn)} m（u ${at[0]} v ${at[1]}）；洞壁外 ${wall}、屋內 ${inb}、牆外 ${out}`); }

// ---- 6 導覽與巷弄（0.5 m 步長、雙向）
const go = (pts) => { const r = M8.walkPath(pts); if (r.ok) return null; const c = toC(r.at[0], r.at[1]); return `u ${f1(c[0])} v ${f1(c[1])} ${r.why}`; };
for (const id of ['plan-main', 'plan-left', 'plan-right', 'plan-plain', 'town-loop', 'town-top', 'entry']) { const t = M8.tourOf(id), a = go(t.pts), b = go(M8.tourOf(`${id}~`).pts), r = M8.walkPath(t.pts); add(`導覽 ${id}（雙向）`, !a && !b, a || b ? `去：${a || 'ok'}｜回：${b || 'ok'}` : `${r.len.toFixed(0)} m，升 ${r.up.toFixed(0)}／降 ${r.down.toFixed(0)}`); }
{ const bad = []; let n = 0; for (const s of P.streets) if (s.alley) { n++; const pts = P.resample(s.P, 2).map((p) => fromC(p[0], p[1])), a = go(pts), b = go(pts.slice().reverse()); if (a || b) bad.push(`${s.name} ${a || b}`); } add('每條巷弄都走得過去（雙向）', !bad.length, `${n - bad.length}/${n}${bad.length ? `；${bad.slice(0, 6).join('；')}` : ''}`); }
{ const bad = []; for (const [id, o] of Object.entries(M8.NODES)) if (id.startsWith('c10') && !M8.placeAt(o.p[0], o.p[1])) bad.push(id); for (const w of M8.EXTRA.views) if (w.mode === 'walk' && w.id.startsWith('c-') && !M8.placeAt(w.p[0], w.p[1])) bad.push(w.id); add('城內安全節點與視點都可站立', !bad.length, bad.join('、') || '全部'); }

// ---- 7 視線（取代 qa=10 中寫死舊座標的三列）：山嘴前看不到新配置的高處；初見點同時看得到平原與洞內
{ const { CAVE } = W2, sight = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 3); for (let i = 1; i < n; i++) { const t = i / n; if (L * (1 - t) < 4) break; const x = a[0] + (b[0] - a[0]) * t, m = a[1] + (b[1] - a[1]) * t, y = a[2] + (b[2] - a[2]) * t, [u, v] = toC(x, m); if (u >= CAVE.u0 && u < 524 && Math.abs(v) < W2.caveHW(u) && y < P.ceil(u, v)) { if (y < P.ground(u, v)) return false; continue; } if (M8.sealedY(x, m) > y) return false; } return true; };
  const tall = [...P.lots].sort((a, b) => b.g + b.h + b.roof - a.g - a.h - a.roof), pick = [...tall.filter((L) => L.zone === 'plain').slice(0, 25), ...tall.filter((L) => L.zone !== 'plain').filter((_, i) => i % 12 === 0)].map((L) => [L, [...fromC(...L.c), L.g + L.h + L.roof]]), R = W2.M2PATH.pts, early = [];
  for (const p of R) if (p[3] < W2.L_RV - 95) for (const [L, t] of pick) if (sight([p[0], p[1], p[2] + 1.62], t)) { early.push(`${p[3].toFixed(0)} m：${L.id}`); break; }
  { let n = 0, bad = 0; const all = P.lots.filter((_, i) => i % 5 === 0).map((L) => [...fromC(...L.c), L.g + L.h + L.roof]); for (let u = -480; u < -300; u += 12) for (let v = 263; v < 900; v += 14) { const q = fromC(u, v), g = M8.groundInfo(q[0], q[1]); if (g === null) continue; n++; if (all.some((t) => sight([q[0], q[1], g + 1.62], t))) bad++; } add('不畫城內屋群的區域（unseen）確實看不到城', !bad, `${n} 個可站立點 × ${all.length} 個屋頂，看得到的站點 ${bad}`); }
  const rv = fromC(-315.4, 160), e = [rv[0], rv[1], M8.groundY(rv[0], rv[1]) + 1.62], see = pick.filter(([, t]) => sight(e, t)), pl = see.filter(([L]) => L.zone === 'plain').length, cv = see.length - pl;
  add('山嘴前看不到新主城', !early.length, early.length ? `${early.length} 站：${early.slice(0, 5).join('、')}` : `0–${(W2.L_RV - 95).toFixed(0)} m 全程，${pick.length} 個最高的屋頂都被地形擋住`); add('初見點同時看得到平原與洞內', pl > 10 && cv > 10, `抽樣 ${pick.length} 棟（只算地形與洞口遮擋）：平原 ${pl}、洞內 ${cv}`); }

let fail = 0; for (const [n, ok, d] of rows) { if (!ok) fail++; console.log(`${ok ? '✓' : '✗'} ${n}\n    ${d}`); }
console.log(`\nM24 純世界驗證：通過 ${rows.length - fail}／${rows.length}`); process.exit(fail ? 1 : 0);
