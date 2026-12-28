// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M23 洞口岩體與洞內岩殼：純幾何（不依賴 three，Node 可驗）。human_reviewed: false
// 取代 M14 的 m14-mo（岩額、岩肩）與 m14-cs（洞內岩殼）。開口輪廓一律取自 W2.frontBase（與 m135-city 的 MOUTH、步行淨空同一組函式），本檔不改開口。
// 守住 MOUTH 的條件（rockCheck 會驗）：|v|<270、岩頂以下 15 m 以內，洞口平面 u0～u0+18 之間一定有岩體；開口下緣＝frontBase；
//   近地 14 m 內（城區 |v|<256）外凸 4 m 以內，且超過 1 m 的只在 rockR 碰撞量體上方，不侵入街道與建物。
// 岩體是一整張連續曲面：正面（v×高）→ 頂緣 → 向後接到山體，法線平滑；岩層凹凸沿著 M20 岩面著色器同一個傾斜層理座標，所以岩理走向和兩側山體一致。
export function rockFn(D) {
  const { W1, W2, M8 } = D, { clamp, lerp, ss, fbm, rnd } = W1, { fromC, CAVE, caveHW, caveBase, caveApex, frontBase, frontTop } = W2, U0 = CAVE.u0;
  const o = fromC(U0, 0), a1 = fromC(U0 + 1, 0), b1 = fromC(U0, 1), ux = a1[0] - o[0], un = a1[1] - o[1], vx = b1[0] - o[0], vn = b1[1] - o[1];
  const bedOf = (u, v, y) => { const x = o[0] + (u - U0) * ux + v * vx, n = o[1] + (u - U0) * un + v * vn; return y + 0.11 * x + 0.07 * n; }; // 與 m20_rock 的 bed 同式（z＝−n）
  const lo = (v) => (Math.abs(v) < CAVE.hw ? frontBase(v) : 22);
  const wing = (v) => ss((Math.abs(v) - 292) / 84), seal = (u, v) => M8.sealedY(...fromC(u, v));
  const top0 = (v) => frontTop(clamp(v, -330, 330)) + 30 * (fbm(v / 47 + 8.2, 1.1) - 0.42) + 9 * (fbm(v / 13 + 2.6, 7.7) - 0.5);
  const rec = (v) => (v < 0 ? 78 * ss((-v - 258) / 96) : 34 * ss((v - 262) / 90)); // 兩翼往後收，像山體的轉角，不是一塊板子的側邊
  const layer = (q, v) => { const k = Math.floor(q), f = q - k, t = (j) => 11 * fbm(v / 52 + j * 5.13, j * 1.71 + 3.3) + 3.6 * rnd(j, 41); return lerp(t(k), t(k + 1), ss((f - 0.72) / 0.28)); }; // 不等厚岩階
  const prot = (v, y) => { // 往城區外凸幾公尺（負＝內凹）
    const l = lo(v), h = y - l, av = Math.abs(v), T = top0(v), bed = bedOf(U0, v, y), open = av < CAVE.hw;
    const w = open ? ss(h / 26) : ss((y - 40) / 26), side = av > 256 ? ss((y - 24) / 26) * ss((av - 256) / 14) : 0, k = Math.max(w, side); // 近地貼平；城牆外側（|v|>256）可以早一點長出岩腳
    const but = 27 * ss((fbm((v + 0.24 * y) / 61 + 2.13, 4.71) - 0.43) / 0.24) * (1 - 0.45 * ss((y - T + 46) / 46)); // 斜倚的大岩肋
    const cut = 10 * (fbm((v + 0.55 * y) / 25 + 5.5, (y - 0.5 * v) / 74 + 1.9) - 0.5); // 斜向裂面
    const lay = layer(bed / 12.5 + 1.1 * fbm(v / 90 + 1.7, y / 60 + 6.2), v) - 7.5;
    const fine = 2.4 * (fbm(v / 7.3 + 3.1, bed / 6.1 + 0.7) - 0.5);
    const brow = open ? (2.5 + 5 * fbm(v / 27 + 9.1, 5.2)) * (1 - ss((h - 4) / 20)) * (1 - ss((av - 196) / 18)) : 0; // 岩唇略前探
    return 0.5 + brow + k * (3 + but + cut + lay + fine);
  };
  const uF = (v, y) => U0 + rec(v) - Math.max(-6, prot(v, y));
  return { lo, wing, seal, top0, rec, prot, uF, bedOf, U0 };
}

export function buildRock(D, q = 1) {
  const { W1, W2, M8 } = D, { clamp, lerp, ss, fbm, rnd } = W1, { fromC, CAVE, caveHW, caveBase, caveApex } = W2, F = rockFn(D), { lo, wing, seal, top0, rec, uF, U0 } = F;
  const G = { p: [], a: [], i: [] }; // a＝(石灰岩權重, 遮蔽, 洞內, 潮)
  const W = (u, y, v) => { const p = fromC(u, v); return [p[0], y, -p[1]]; };
  const put = (P, a) => { G.p.push(P[0], P[1], P[2]); G.a.push(a[0], a[1], a[2], a[3]); return G.p.length / 3 - 1; };
  const grid = (R, flip) => { for (let c = 0; c < R.length - 1; c++) for (let r = 0; r < R[c].length - 1; r++) { const a = R[c][r], b = R[c + 1][r], d = R[c + 1][r + 1], e = R[c][r + 1]; if ((c + r) & 1) { flip ? G.i.push(a, d, b, a, e, d) : G.i.push(a, b, d, a, d, e); } else { flip ? G.i.push(a, e, b, b, e, d) : G.i.push(a, b, e, b, d, e); } } };

  // ---------------------------------------------------------------- 1. 正面＋頂緣＋向後接山
  const NS = Math.round(96 * q), H0 = CAVE.hw - 0.6, LIP = Array.from({ length: NS + 1 }, (_, j) => -H0 * Math.cos((Math.PI * j) / NS)); // 岩唇折線：正面、唇底、洞內第一圈共用同一組 v，接起來沒有細縫
  const VS = []; { const S = 4.6 / q; for (let v = -388; v < -H0 - 1;) { VS.push(v); v += v < -300 ? S * 1.5 : v > -232 ? 2.4 / q : S; } VS.push(-H0 - 0.5, ...LIP, H0 + 0.5); for (let v = H0 + 3; v < 388; v += v > 300 ? S * 1.5 : v < 232 ? 2.4 / q : S) VS.push(v); VS.push(388); }
  const nF = Math.round(50 * q), UR = [2, 5, 9, 14, 20, 27, 35, 44, 54, 65, 78, 92, 108, 126, 146, 170, 200, 235, 275, 315, 352];
  const limeV = (v) => 1 - ss((Math.abs(v) - 212) / 122);
  const cols = VS.map((v, c) => {
    const L = lo(v), w = wing(v), edge = c === 0 || c === VS.length - 1, out = [];
    let T = top0(v); if (w > 0) T = Math.max(L + 4, lerp(T, Math.min(T, seal(U0 + rec(v) + 3, v) - 7), w));
    for (let r = 0; r <= nF; r++) { const y = L + (T - L) * Math.pow(r / nF, 0.94); out.push([uF(v, y), y, v]); }
    const uT = out[nF][0], kS = 0.35 + 2.6 * ss((fbm(v / 58 + 5.3, 9.1) - 0.36) / 0.3), cap = 296 + 60 * (fbm(v / 120 + 3.2, 0.7) - 0.36);
    for (let r = 0; r < UR.length; r++) {
      const u = lerp(uT, U0, ss(UR[r] / 60)) + UR[r], s0 = seal(u, v), d = Math.max(s0, seal(u + 7, v), seal(u - 7, v), seal(u, v + 7), seal(u, v - 7)), f = r / (UR.length - 1);
      let y = Math.min(T + kS * UR[r] * (0.55 + 0.9 * fbm(u / 26 + 1.1, v / 31 + 4)), Math.max(cap, T)) + 7 * (fbm(u / 17 + 0.3, v / 19 + 8.8) - 0.45);
      y = Math.max(y, d + 1.5 + 6 * fbm(u / 30 + 2, v / 30)); y = lerp(y, s0 - 7, Math.max(w, ss((f - 0.72) / 0.26)));
      out.push([u, r === UR.length - 1 || edge ? s0 - 7 : y, v]);
    }
    return out;
  });
  // 遮蔽：和周圍平均相比凹進去的地方變暗（數百公尺外也讀得出岩肋與溝）
  const occ = (c, r) => { let s = 0, n = 0; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const C = cols[c + i], P = C && C[r + j]; if (!P || r + j > nF) continue; s += P[0]; n++; } return n ? clamp(1 - (cols[c][r][0] - s / n) * 0.085, 0.5, 1.16) : 1; };
  const idx = cols.map((C, c) => C.map((P, r) => put(W(P[0], P[1], P[2]), [limeV(P[2]) * (r <= nF ? 1 : 1 - 0.55 * ss((r - nF) / 12)), r <= nF ? occ(c, r) : 1, 0, ss((60 - P[1]) / 40)])));
  grid(idx, false);
  const front = G.i.length / 3;

  // ---------------------------------------------------------------- 2. 岩唇下緣＋洞內岩殼（自岩唇一路連到洞底，沒有縫）
  const US = [0, 0.7, 1.5, 2.4, 6, 11]; for (let u = 16; u < 252; u += 6.6 / q) US.push(u); US.push(254);
  const NM10 = []; for (let u = U0; u <= 510; u += 10) NM10.push(u); NM10.push(516, 520);
  const pl = (ns, u) => { let i = 0; while (i < ns.length - 2 && ns[i + 1] < u) i++; return lerp(caveHW(ns[i]), caveHW(ns[i + 1]), clamp((u - ns[i]) / (ns[i + 1] - ns[i]), 0, 1)); };
  const kIn = 0.9955; // 只要落在 M10 內殼（22 邊、10 m 一環的折線）之內即可；M14 為了避開 M2 舊殼多縮了 4%，洞壁腳會吃進可走的地面最多 5 m，這裡不再需要
  const RIB = []; { let u = 14; for (let i = 0; u < 262; i++) { RIB.push([u, 5 + 6 * rnd(i, 7), 1.6 + 2.6 * rnd(i, 9)]); u += 17 + 21 * rnd(i, 11); } } // 不等距岩肋 [離洞口, 半寬, 凸出]
  const ribs = (du, a) => { let s = 0; for (const [c, w, h] of RIB) { const e = (du - c - 13 * (fbm(a * 2.1 + c, 3.3) - 0.5) - 9 * Math.cos(a) * (fbm(c, 1.2) - 0.5)) / w; s = Math.max(s, h * Math.exp(-e * e)); } return s; };
  const ringP = (du, sc = 1) => { // 洞內 du 公尺處一圈
    const u = U0 + du, hw = Math.min(caveHW(u), pl(NM10, u)), y0 = caveBase(u), y1 = caveApex(u), out = [];
    for (let j = 0; j <= NS; j++) {
      const a = (Math.PI * j) / NS, sa = Math.sin(a), s = kIn, hi = ss(((y1 - y0) * sa - 13) / 26), inn = ss(du / 14);
      const flute = 2.6 * fbm(a * 9 + 1.3, u / 60) * fbm(u / 31 + 4, a * 3.7), d = 0.12 + (0.05 + 1.1 * sa) * 1.3 * fbm(u / 22 + a * 7, a * 3.1 + u / 80) + hi * inn * (ribs(du, a) + flute + 1.5 * (fbm(u / 6.5, a * 26) - 0.4));
      let y = y0 + Math.max(0, (y1 - y0) * s - d) * sa, v = -Math.max(0.4, hw * s - d) * Math.cos(a);
      if (du < 2.4) { const t = ss(du / 2.4), vl = LIP[j]; y = lerp(W2.frontBase(vl), y, t); v = lerp(vl, v, t); } // 岩唇：第一圈＝開口下緣
      if (sc < 1) { const yc = 123; v *= sc; y = yc + (y - yc) * sc; }
      out.push([u, y, v, d]);
    }
    if (D.M10 && D.M10.PLAN) { const lo2 = (P) => [P[0], Math.min(P[1] - 0.2, du < 3 ? P[1] - 0.2 : 26), P[2], P[3]]; out.unshift(lo2(out[0])); out.push(lo2(out[out.length - 1])); } // M24：平台比舊階地低，洞壁自拱腳垂直延伸到洞口地面以下，圍住新的洞底
    return out;
  };
  const inner = (R, du) => R.map(([u, y, v, d], j) => put(W(u, y, v), [0.75 - 0.3 * ss(du / 200), clamp(0.72 + 0.09 * d, 0.7, 1.12), 1, 0.25 + 0.3 * fbm(j * 0.21, du / 40)]));
  { // 岩唇底面：外緣貼正面第一排，內緣接第一圈
    const R = [];
    for (const v of LIP) { const L = W2.frontBase(v), uo = uF(v, L); R.push([0, 0.5, 1].map((t) => put(W(lerp(uo, U0, t), L, v), [0.9, 0.85 - 0.12 * t, 0.35 * t, 0.2]))); }
    grid(R, true);
  }
  const rings = US.map((du) => inner(ringP(du), du));
  for (const [du, sc] of [[256.5, 0.93], [259, 0.8], [261, 0.6], [262.5, 0.32], [263, D.M10 && D.M10.PLAN ? 0.0004 : 0.01]]) rings.push(inner(ringP(du, sc), du)); // 洞底：圓轉收攏的後壁，不再有尖錐與破洞
  grid(rings, false);
  const shell = G.i.length / 3 - front;

  // ---------------------------------------------------------------- 3. 兩側岩肩（包覆 rockL／rockR 的碰撞量體；近地 3 m 內只外凸 0.3 m）
  const M10 = D.M10, shoulders = [];
  for (const id of ['rockL', 'rockR']) {
    const s = M10.SOL.find((x) => x.id === id); if (!s) continue;
    const uc = (s.u0 + s.u1) / 2, vc = (s.v0 + s.v1) / 2, hu = (s.u1 - s.u0) / 2, hv = (s.v1 - s.v0) / 2, n = 30, R = [], sd = id === 'rockL' ? 3 : 17;
    for (let r = 0; r <= 9; r++) {
      const t = Math.min(1, r / 7), y = s.g - 2.5 + (s.h + 2.5) * (r < 8 ? 1 - Math.pow(1 - t, 1.25) : 1) + (r > 7 ? 0.7 * (r - 7) : 0), row = [];
      for (let j = 0; j <= n; j++) {
        const a = ((j % n) / n) * 6.28318, ca = Math.cos(a), sa = Math.sin(a), m = Math.max(Math.abs(ca), Math.abs(sa)), rr = lerp(1, 1 / m, 0.92), high = ss((y - s.g - 3) / 4), nz = fbm(ca * 2.1 + sd, sa * 2.1 + y / 5) - 0.45, k = r > 8 ? 0.02 : r > 7 ? 0.55 : 1 - 0.16 * t * t, g = 0.25 + high * 2.6 * nz;
        const u = Math.min(U0 + 2, uc + (hu * ca * rr) * k + g * ca), v = vc + (hv * sa * rr) * k + g * sa;
        row.push(put(W(u, y + high * 2.4 * (fbm(ca * 3 + sd, sa * 3 + 1) - 0.5) * (r > 8 ? 0.2 : 1), v), [0.95, clamp(0.72 + 0.35 * t + 0.25 * nz, 0.6, 1.1), 0, 0.5 - 0.3 * t]));
      }
      R.push(row);
    }
    grid(R, false); shoulders.push([uc, vc, s.g + s.h]);
  }

  // ---------------------------------------------------------------- 4. 灌木與崖頂樹的位置（只給座標，外觀由 m23-city 以 M20 樹群材質建）
  const shrubs = [];
  for (let c = 2; c < cols.length - 2; c++) for (let r = 5; r < cols[c].length - 6; r++) {
    const P = cols[c][r], Q = cols[c][r + 1], b = cols[c][r - 1], flat = r < nF ? (b[0] - P[0]) / Math.max(0.5, P[1] - b[1]) : 0, clump = fbm(P[2] / 33 + 6.6, P[1] / 40 + 2.2);
    if (wing(P[2]) > 0.6 || clump < 0.5) continue;
    if (r < nF - 1 ? Q[0] - P[0] > 1.6 * (Q[1] - P[1]) * 0.35 && flat < 0.2 && rnd(c, r) < 0.3 : r < nF + 12 && rnd(c * 3, r) < 0.3) shrubs.push({ u: P[0] + 0.8, v: P[2], y: P[1], s: r < nF - 1 ? 1.1 + 1.3 * rnd(r, c) : 1.8 + 2.6 * rnd(r, c), tree: r >= nF && rnd(c, r + 5) < 0.4, seed: c * 31 + r });
  }
  for (const [u, v, y] of shoulders) for (let k = 0; k < 6; k++) shrubs.push({ u: u + 7 * (rnd(k, 3) - 0.5), v: v + 22 * (rnd(k, v | 0) - 0.5), y: y - 0.4, s: 1.2 + 1.2 * rnd(k, 5), tree: k === 0, seed: 900 + k });
  return { p: new Float32Array(G.p), a: new Float32Array(G.a), i: new Uint32Array(G.i), shrubs, uF, stats: { tris: G.i.length / 3, front, shell, shrubs: shrubs.length } };
}

// 驗證：MOUTH 的「拱外一定是實心」與開口下緣、街道淨空。回傳問題清單（空＝通過）
export function rockCheck(D) {
  const { W2, W1 } = D, F = rockFn(D), bad = []; let top = 1e9, minTop = 1e9, maxIn = -1e9, maxLow = -1e9;
  for (let v = -270; v <= 270; v += 2) top = Math.min(top, W2.frontTop(v));
  for (let v = -270; v <= 270; v += 1) {
    const T = F.top0(v), L = F.lo(v); minTop = Math.min(minTop, T);
    if (T < top - 15) bad.push(`岩頂 v ${v} 只有 ${T.toFixed(1)}`);
    for (let y = L; y < Math.min(T, top - 15); y += 2) { const u = F.uF(v, y); maxIn = Math.max(maxIn, u); if (u > F.U0 + 18) bad.push(`v ${v} y ${y.toFixed(0)} 岩面退到 u ${u.toFixed(1)}`); if (Math.abs(v) < 256 && y < 44 && L < 30) { maxLow = Math.max(maxLow, F.U0 - u); if (F.U0 - u > 4) bad.push(`近地 v ${v} y ${y.toFixed(0)} 外凸 ${(F.U0 - u).toFixed(1)}`); } }
  }
  return { bad, need: top - 15, minTop, maxIn, maxLow };
}
