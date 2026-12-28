// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M33 石紋與鋪面的純世界驗證（Node，不需瀏覽器與 three）。human_reviewed: false
// 用法（在 docs/demos/floor-038）：node m33-verify.mjs。離開碼 1＝有失敗。重點：只換材質，幾何一個頂點都不能動。
globalThis.location = { search: '?road=21' };
const W1 = await import('./m1-world.js'), W2 = await import('./m2-world.js'), M8 = await import('./m8-world.js'), M10B = await import('./m10-world.js'), { installPlan } = await import('./m24-world.js'), { plainPlan } = await import('./m26-plan.js'), { buildGeo } = await import('./m24-geo.js'), { buildWalls } = await import('./m23-wall.js');
const { mark33, w33, MK } = await import('./m33-mark.js'), S = await import('./m33-stone.js'), { PAVES } = await import('./m33-gen.js'), { generate } = await import('./m29-gen.js');
const M10 = installPlan({ W1, W2, M8, M10: M10B }, { plain: plainPlan }), P = M10.PLAN, rows = [], add = (n, ok, d) => rows.push([n, ok, d]); P.s30 = true;
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

// 1 幾何：開關前後，頂點、法線、顏色、索引逐一相同（只有石材的 uv 與石種欄位可以不同）
{ const D = { W1, W2, M8, M10 }, run = () => [buildGeo({ W1, W2, PLAN: P }).buckets, buildWalls(D).buckets], a = run(); P.k33 = { mark: mark33, enc: w33 }; const b = run(); delete P.k33; const bad = []; let n = 0, un = 0; const kinds = [{}, {}];
  a.forEach((A, k) => { for (const m of Object.keys(A)) { for (const f of ['p', 'n', 'c', 'i']) if (!same(A[m][f], b[k][m][f])) bad.push(`${m}.${f}`); if (m !== 'stone' && !same(A[m].uv, b[k][m].uv)) bad.push(`${m}.uv`); n += A[m].p.length / 3; } const w = b[k].stone.w; for (let i = 3; i < w.length; i += 4) { const q = w[i] > 63 ? w[i] - 64 : w[i], t = Math.floor((q + 0.5) / 8) - 1; if (t < 0 || t > 5) un++; kinds[k][t] = (kinds[k][t] || 0) + 1; } });
  add('只換材質：頂點、法線、顏色、索引都沒有變', !bad.length, bad.join('、') || `${n} 個頂點`); add('每個石材面都有石種', un === 0, `沒帶到 ${un}`);
  add('城牆只用 02、01（平面）與整塊條石', Object.keys(kinds[1]).every((k) => [MK.city, MK.ashlar, MK.slab].includes(+k)), JSON.stringify(kinds[1])); }

// 2 鋪面對照表與分區
{ let e = ''; try { S.glsl33(); } catch (x) { e = x.message; } add('對照表的樣式都存在', !e, e || `${Object.keys(S.PAVE_USE).length} 區、用到 ${S.usedStyles().join('、')}`);
  const BOX = [-30, 534, -262, 262], R = 0.5, nu = 1128, nv = 1048, px = new Uint8Array(nu * nv * 4), diag = S.paint33(P, W2, px, nu, nv, BOX, R), K = Object.keys(S.PAVE_USE), at = (u, v) => K[px[(Math.floor((v - BOX[2]) / R) * nu + Math.floor((u - BOX[0]) / R)) * 4 + 3]];
  let hi = 0; for (let i = 3; i < px.length; i += 4) hi = Math.max(hi, px[i]); add('分區編號都在 0–15', hi < 16, `最大 ${hi}；斜街 ${diag.join('、')}`);
  const seen = new Set(), bad = []; for (const s of P.streets) for (const p of P.resample(s.P, 2)) { const k = at(...p); seen.add(k); if (k === 'yard') bad.push(`${s.name} ${p.map((v) => v.toFixed(0))}`); } add('每條街道的中線都有指定鋪面', !bad.length, bad[0] || [...seen].join('、'));
  add('主道、廣場、富人區、工坊街、洞內各自正確', at(100, 0) === 'main' && at(30, 20) === 'square' && at(200, 175) === 'craft' && at(84.5, -150) === 'rich' && at(300, 0) === 'court' && at(480, 150) !== 'yard', [at(100, 0), at(30, 20), at(200, 175), at(84.5, -150), at(300, 0)].join('、')); }

// 3 貼圖：四邊接得起來、對比低於舊圖（舊石板 46%）、塊體比舊鋪面大
{ const N = 512, seam = [], con = [], small = []; for (const s of PAVES) { const r = generate(s, N), g = (x, y) => r.col[(y * N + x) * 4 + 1]; let e = 0, m = 0; for (let k = 0; k < N; k++) { e = Math.max(e, Math.abs(g(0, k) - g(N - 1, k)), Math.abs(g(k, 0) - g(k, N - 1))); for (let q = 1; q < N; q += 3) m = Math.max(m, Math.abs(g(q, k) - g(q - 1, k)), Math.abs(g(k, q) - g(k, q - 1))); } if (e > m) seam.push(`${s.id} ${e}>${m}`); let a = 0, b = 0; for (let i = 1; i < r.col.length; i += 4) { const v = (r.col[i] / 255) ** 2.2; a += v; b += v * v; } a /= N * N; const c = Math.sqrt(b / N / N - a * a) / a; con.push(`${s.id} ${(c * 100).toFixed(0)}%`); if (c > 0.25) small.push(`${s.id} 對比`); const A = s.tile * s.tile / r.stat.n; if (A < 0.28 * 0.3) small.push(`${s.id} 塊體 ${A.toFixed(3)} m²`); }
  add('鋪面四邊無接縫', !seam.length, seam.join('、') || `${PAVES.length} 種`); add('對比低、塊體不小於舊鋪面', !small.length, small.join('、') || con.join('、')); }

for (const [n, ok, d] of rows) console.log(`${ok ? '✓' : '✗'} ${n}\n    ${d}`); const bad = rows.filter((r) => !r[1]).length; console.log(`\nM33 純世界驗證：${bad ? '不通過' : '通過'} ${rows.length - bad}／${rows.length}`); process.exit(bad ? 1 : 0);
