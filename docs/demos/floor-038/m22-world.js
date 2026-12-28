// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M22 城外規劃：接進 M8 的世界數學（不依賴 three，Node 可載入）。human_reviewed: false
// 開關見 m22-flag.js（out=0 關閉）。資料全部來自 m22-plan.js；這裡只負責碰撞、路名、石階樓板、導覽與視點。失敗時丟例外，由 m3.js 接住並沿用原樣。
import { makeOut, inPoly, cornersB, FORE, ST, TNAME, BOX } from './m22-plan.js';

export function installOut({ W1, W2, M8, M21 }) {
  const O = makeOut({ W1, W2, M8 }), { makePoly } = W1, near = (P, q) => { let k = 0, m = 1e9; P.forEach((p, i) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < m) { m = d; k = i; } }); return k; };
  if (O.plots.length !== 59 || O.missing.length) throw new Error(`城外規劃資料不完整：田塊 ${O.plots.length}、放不下的建物 ${O.missing.length}`);
  // ---- 碰撞：主城西側一帶（x −3120…−2300、n −200…570）M8 只問 HOOK.city，其餘問 HOOK.solids
  const hit = (x, n) => !!O.hit(x, n), prev = M8.HOOK.city, where = M8.HOOK.where;
  M8.HOOK.solids.push(hit); if (prev) M8.HOOK.city = (x, n) => prev(x, n) || hit(x, n);
  // ---- 農路登記進路線索引（天然地面型，不改地形）：植被與樹群會自動讓開，狀態列也看得到路名
  for (const L of O.lanes) { let s = 0; const pts = L.P.map((p, i) => { if (i) s += Math.hypot(p[0] - L.P[i - 1][0], p[1] - L.P[i - 1][1]); return [p[0], p[1], M8.groundY(p[0], p[1]), s]; }); const r = { id: L.id, name: L.name, group: 'o22', type: 'free', hw: L.hw, pts, poly: makePoly(pts), tentative: true }; L.route = r; M8.indexRoute(r); }
  // ---- 陡段石階：不封閉的樓板，沿路心高度走
  for (const [i, s] of O.steps.entries()) { let d = 0; const pts = s.pts.map((p, k) => { if (k) d += Math.hypot(p[0] - s.pts[k - 1][0], p[1] - s.pts[k - 1][1]); return [p[0], p[1], p[2], d]; }), q = makePoly(pts), xs = pts.map((p) => p[0]), ns = pts.map((p) => p[1]); s.poly = q; M8.DECKS.push({ id: `o22-step${i}`, solid: false, bb: [Math.min(...xs) - 2, Math.max(...xs) + 2, Math.min(...ns) - 2, Math.max(...ns) + 2], yAt: (x, n) => { const e = q.query(x, n, s.hw); return e ? q.at(e, 2) : null; } }); }
  M8.HOOK.where = (x, n) => { const w = where && where(x, n); if (w) return w; if (x < BOX[0] || x > BOX[1] || n < BOX[2] || n > BOX[3]) return null; if (O.roadSD(x, n) < 0.8) return null; if (inPoly(x, n, ST.paddock)) return '驛馬場・圍場'; if (Math.hypot((x - ST.ring[0]) / ST.ringR[0], (n - ST.ring[1]) / ST.ringR[1]) < 1) return '驛馬場・調馬圈'; if (Math.hypot(x - ST.c[0], n - ST.c[1]) < 24) return '驛馬場'; if (Math.hypot(x - FORE.c[0], n - FORE.c[1]) < FORE.r) return '門前空地'; const p = O.plotAt(x, n); return p ? `城外・${TNAME[p.type]}` : null; };

  // ---- 導覽：主路 → 農路（果園小路石階）→ 環路 → 驛馬場圍場與調馬圈 → 馬廄前 → 門前空地 → 城門
  const e1 = M8.ROUTE.e1.pts, R = W2.M2PATH.pts, L9 = O.lanes[9].P, L18 = O.lanes[18].P, S = O.bld.find((b) => b.key === 'stable');
  const find = (a, b) => { // 1 m 格廣度優先：馬廄場院裡的短路徑（和手動走路同一套碰撞）
    const c = [Math.round(a[0]), Math.round(a[1])], K = (x, n) => (x - c[0] + 100) * 256 + n - c[1] + 100, from = new Map([[K(...c), null]]), Q = [[c[0], c[1], M8.groundY(...c)]], g = [Math.round(b[0]), Math.round(b[1])];
    for (let h = 0; h < Q.length && h < 33000; h++) { const [x, n, y] = Q[h]; if (x === g[0] && n === g[1]) { const out = [b]; for (let k = K(x, n); k !== null; k = from.get(k)) out.push([Math.floor(k / 256) - 100 + c[0], k % 256 - 100 + c[1]]); return out.reverse(); }
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const X = x + i, N = n + j; if (Math.abs(X - c[0]) > 90 || Math.abs(N - c[1]) > 90 || from.has(K(X, N))) continue; const m = M8.surfaceAt(x + i / 2, n + j / 2, y, 'ground'), r = m && M8.surfaceAt(X, N, m.y, 'ground'); if (!r || [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].some(([u, v]) => M8.solidAt(X + u, N + v))) continue; from.set(K(X, N), K(x, n)); Q.push([X, N, r.y]); } }
    throw new Error(`驛馬場場院走不通：${a.map(Math.round)} → ${b.map(Math.round)}`); };
  const fr = (a, b) => [S.c[0] + S.t[0] * a - S.t[1] * b, S.c[1] + S.t[1] * a + S.t[0] * b], yard = [[0, -9.5], [0, -11], [4, -10], [-4, -10], [0, 9]].map(([a, b]) => fr(a, b)).find((p) => M8.placeAt(p[0], p[1]));
  if (!yard) throw new Error('馬廄前沒有可站立的位置');
  const iA = near(R, L9[L9.length - 1]), i0 = near(R, M21.at(M21.ROAD_END - 340).p), k9 = near(e1, L9[0]), k18 = near(e1, L18[0]), kS = near(e1, fr(-14, 0)), xy = (P) => P.map((p) => [p[0], p[1]]), part = (P, a, b) => (a <= b ? xy(P.slice(a, b + 1)) : xy(P.slice(b, a + 1)).reverse());
  const gateP = xy(R.slice(near(R, M21.at(M21.ROAD_END).p) - 2)).filter((p) => W2.toC(p[0], p[1])[0] < 14), fore = [FORE.c[0] - 5, FORE.c[1] - 2];
  const loop = [...part(R, i0, iA), ...xy(L9).reverse(), ...part(e1, k9, k18), ...xy(L18), ...xy(L18).reverse(), ...part(e1, k18, kS), ...find(e1[kS], yard), ...find(yard, gateP[0]), ...gateP]; void fore;
  M8.EXTRA.tours.push({ id: 'out-loop', name: 'M22 城外一圈：主路→果園小路→環路→驛馬場圍場→馬廄前→城門', pts: loop });
  for (const [id, i, nm] of [['out-south', 0, '城南農路'], ['out-mid', 5, '中農路（到河畔磨坊）'], ['out-vine', 15, '葡萄坡小路'], ['out-east', 13, '東坡林道']]) M8.EXTRA.tours.push({ id, name: `M22 ${nm}`, pts: xy(O.lanes[i].P) });

  // ---- 視點
  const vw = (id, name, p, to, el) => M8.EXTRA.views.push({ id, mode: 'walk', grp: 'M22 城外', name, p, az: W2.bearingTo(p, to), el }), D = (d, o = 0) => M21.off(M21.at(d), o), H = O.bld.filter((b) => b.ham === '城南聚落').map((b) => b.c), hc = [H.reduce((a, p) => a + p[0], 0) / H.length, H.reduce((a, p) => a + p[1], 0) / H.length], stand = (p) => { for (let q = 0; q < 900; q++) { const r = 0.5 * Math.sqrt(q), a = q * 2.4, c = [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r]; if (M8.placeAt(c[0], c[1]) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => M8.solidAt(c[0] + u, c[1] + v))) return c; } return p; };
  vw('o22-view', '主路 830 m・俯看城外田野', D(830, 1.5), [-2440, -330], -9); vw('o22-road', '主路 1000 m・果園與葡萄坡', D(1000), D(1060), -2); vw('o22-gate', '門前空地・望驛馬場', stand([-2516, -42]), S.c, 0); vw('o22-stable', '驛馬場・馬廄前', stand(fr(9, -13)), S.c, 1); vw('o22-paddock', '驛馬場・圍場與調馬圈', stand([-2598, -118]), [-2640, -165], -4);
  vw('o22-ham', '城南聚落', stand([hc[0] + 16, hc[1] + 26]), hc, 0); vw('o22-farm', '城南農路・田間', stand([-2571, -318]), [-2598, -400], -1); vw('o22-vine', '葡萄坡', stand([-2408, -132]), [-2430, -120], -2); vw('o22-mill', '河畔磨坊', stand([-2318, -664]), O.bld.find((b) => b.key === 'mill').c, 1);

  const out = { O, hit, cornersB, noTree: (x, n) => x > BOX[0] && x < BOX[1] && n > BOX[2] && n < BOX[3] && (hit(x, n) || O.roadSD(x, n) < 3 || !!O.plotAt(x, n) || O.nearB(x, n, 5) || Math.hypot(x - FORE.c[0], n - FORE.c[1]) < FORE.r + 6 || Math.hypot(x - ST.c[0], n - ST.c[1]) < 40 || Math.hypot(x + 2613, n + 132) < 46), painted: (r, p) => (r.id === 'e1' || r.id === 'e2' || r.id === 'e13') && p[0] > BOX[0] + 12 && p[0] < BOX[1] - 12 && p[1] > BOX[2] + 12 && p[1] < BOX[3] - 12, stat: O.stat };
  return out;
}
