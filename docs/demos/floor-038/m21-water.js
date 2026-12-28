// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M21 第九步：水體後處理（road=21 且帶 art 時由 m8-explore 在 m21-art 之後載入；不帶 art 的白盒不受影響）。
// 1. 溪谷細格地表片：4 m 近景格畫不出 7 m 寬的溪床與近直立潭壁，溪岸會成鋸齒。沿用 M21 觀景段的挖空遮罩（api.setCut21 第三格）重鋪約 1 m 格，
//    高度＝M8.groundY（與步行、碰撞同一個函式），材質跟著近景地表走，另加水線附近的礫石與濕痕。世界數學、碰撞、WATER_MID、FALL 都沒有改。
// 2. 溪＋潭（同一張網格、一次繪製）與 A 觀景淺潭：共用水面 S35（docs/shared/water，只引用不修改）。S35 不含流動，溪潭那份在「自己的材質實例」上
//    替著色器字串加一段：順流條紋、墩前白浪與背水回流、溪石白沫、瀑布落點白沫。接點對不上時維持原版 S35（info.flow 會寫明）。
// 3. 瀑布：貼著實際崖面外拋的雙層水幕＋左側細流，由崖頂來水連續翻過崖唇；水絲以自由落體時間為座標往下捲。水霧與水花是一組面向鏡頭的實例片。
// 4. 溪石、潭邊卵石、踏石基腳：合成一張網格，沿用 m21-art 的岩材。沒有新增素材檔。
// 更新：本層沒有給後處理用的每幀掛勾，改掛在水面／水幕網格的 onBeforeRender（看不到水時不推進）。prefers-reduced-motion 時減為 15%，body.still 時靜止。
import { groundOf } from './m21-ground.js'; // 溪谷細格的格線與高度（貼地物共用同一份）
import { createWaterMaterial } from '../../shared/water/water-material.js';

const NOISE = /* glsl */`
float hs21(vec2 c){ vec3 q = fract(vec3(c.xyx) * vec3(.1031,.1030,.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
float ns21(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*(3.-2.*f); return mix(mix(hs21(i), hs21(i+vec2(1,0)), u.x), mix(hs21(i+vec2(0,1)), hs21(i+1.), u.x), u.y); }
`;
const NR = 10; // 送進水面著色器的溪石數

export async function dress(api, group) {
  const T = api.THREE, { M8, M21, W1 } = api, { rnd, lerp, clamp, ss } = W1, t0 = performance.now();
  const qs = new URLSearchParams(location.search).get('q17'), coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const qual = ['high', 'mid', 'low'].includes(qs) ? qs : 'high', phone = qual === 'low' || coarse, lod = phone ? 2 : qual === 'mid' ? 1 : 0;
  const info = { state: 'ok', quality: qual, phone, tris: {}, flow: 's35+flow' }, added = [];
  const oldWater = group.children.find((m) => m.name === 'm21-water'), oldFall = group.children.find((m) => m.name === 'm21-fall');
  if (!oldWater || !oldFall) return { state: 'fail', error: '找不到 m21-water／m21-fall' };
  let tick0 = performance.now(); // 分段讓出主執行緒，避免建置時卡一長幀
  const breathe = async () => { if (performance.now() - tick0 > 10) { await new Promise((r) => setTimeout(r, 0)); tick0 = performance.now(); } };

  // ---------------------------------------------------------------- 座標：k＝沿橋軸右手（上游為正）、t＝往橋南；與 m21-world 的 cAt／bAt 同一組軸
  const B = M21.at((M21.Z.bridge[0] + M21.Z.bridge[1]) / 2), POOL = M21.POOL, FALL = M21.FALL, R = B.r, Tt = B.t;
  const xnOf = (k, t) => [B.p[0] + R[0] * k + Tt[0] * t, B.p[1] + R[1] * k + Tt[1] * t];
  const ktOf = (x, n) => { const dx = x - B.p[0], dn = n - B.p[1]; return [dx * R[0] + dn * R[1], dx * Tt[0] + dn * Tt[1]]; };
  const CL = M21.CREEK.pts.map((p) => [...ktOf(p[0], p[1]), p[2]]); // [k, t, 水面高]，k 遞減＝往下游
  const K_POOL = CL[0][0], K_END = CL[CL.length - 1][0], PK = ktOf(...POOL.c)[0], LV = 0.15;
  const line = (k) => { // 溪中線側移與水位（潭段：中線漸回潭心，水位＝潭面）
    if (k >= K_POOL) return [lerp(CL[0][1], 0, ss((k - K_POOL) / 6)), POOL.y + LV];
    for (let i = 1; i < CL.length; i++) if (k >= CL[i][0]) { const a = CL[i], b = CL[i - 1], u = (k - a[0]) / (b[0] - a[0]); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u) + LV]; }
    const e = CL[CL.length - 1]; return [e[1], e[2] + LV];
  };
  const levelAt = (x, n) => line(ktOf(x, n)[0])[1];

  // ---------------------------------------------------------------- 1. 溪谷細格地表片
  const V = M21.VISTA21, C0 = M21.CUTS[0], GR = groundOf(api), { box, CELL, nd, nk, sd, sk } = GR.creek, W = nk + 1, NV = (nd + 1) * W; // 範圍、格距與每個格點的高度在 m21-ground（框邊接 4 m 近景片、潭邊石台下略壓低），路面與石塊才會貼到同一張地表
  const H = new Float32Array(NV), X = new Float32Array(NV), N = new Float32Array(NV);
  for (let i = 0; i <= nd; i++) { for (let j = 0; j <= nk; j++) {
    const o = i * W + j, p = V.xn(box[0] + i * sd, box[2] + j * sk); X[o] = p[0]; N[o] = p[1]; H[o] = GR.creek.h(i, j);
  } await breathe(); }
  const gv = (x, n) => { // 細格片的畫面高度（水深、石塊都用它，岸線才會貼住看得到的地形）
    const q = V.loc(x, n), fi = clamp((q[0] - box[0]) / sd, 0, nd - 1e-4), fj = clamp((q[1] - box[2]) / sk, 0, nk - 1e-4), i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, o = i * W + j;
    return u + v <= 1 ? H[o] + (H[o + W] - H[o]) * u + (H[o + 1] - H[o]) * v : H[o + W + 1] + (H[o + 1] - H[o + W + 1]) * (1 - u) + (H[o + W] - H[o + W + 1]) * (1 - v);
  };
  { const border = []; for (let j = 0; j < nk; j++) border.push(j); for (let i = 0; i < nd; i++) border.push(i * W + nk); for (let j = nk; j > 0; j--) border.push(nd * W + j); for (let i = nd; i > 0; i--) border.push(i * W);
    const M = NV + border.length, pos = new Float32Array(M * 3), col = new Float32Array(M * 3), wet = new Float32Array(M * 2);
    for (let i = 0; i <= nd; i++) { for (let j = 0; j <= nk; j++) {
      const o = i * W + j, x = X[o], n = N[o], h = H[o], ia = i < nd ? o + W : o, ib = i > 0 ? o - W : o, ja = j < nk ? o + 1 : o, jb = j > 0 ? o - 1 : o;
      const gd = (H[ia] - H[ib]) / (sd * (i > 0 && i < nd ? 2 : 1)), gk = (H[ja] - H[jb]) / (sk * (j > 0 && j < nk ? 2 : 1));
      pos.set([x, h, -n], o * 3); col.set(api.colorAt(x, n, h, gd * V.Dv[0] + gk * V.Kv[0], gd * V.Dv[1] + gk * V.Kv[1]), o * 3);
      const [k, t] = ktOf(x, n), [tc, lv] = line(k), near = 1 - ss((Math.abs(t - tc) - (k > 42 ? 13 : 7)) / 3), up = h - lv, jit = 0.5 * (W1.fbm(x / 2.3, n / 2.3) - 0.5);
      const alive = near * ss((k - K_END) / 6) * (k > 62 ? 0 : 1);
      wet[o * 2] = alive * (1 - ss((up - 0.12 + jit) / 0.55)); // 礫石：水面下與水線上約 0.5 m
      const fallW = k > 56 && k < 72 ? (1 - ss((Math.abs(t) - 2.6 + 3 * jit) / 3.6)) * 0.9 : 0; // 瀑布後方的濕壁
      wet[o * 2 + 1] = Math.max(alive * (1 - ss((up - 0.35 + 1.6 * jit) / 1.5)), fallW);
    } await breathe(); }
    border.forEach((o, s) => { const e = NV + s; pos.set([X[o], H[o] - 1.6, -N[o]], e * 3); col.set(col.subarray(o * 3, o * 3 + 3), e * 3); });
    const idx = []; for (let i = 0; i < nd; i++) for (let j = 0; j < nk; j++) { const a = i * W + j, c = a + W; idx.push(a, a + 1, c, a + 1, c + 1, c); }
    { const q = (o) => [pos[idx[o] * 3], pos[idx[o] * 3 + 1], pos[idx[o] * 3 + 2]], a = q(0), b = q(1), c = q(2); // 朝上
      if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0) for (let o = 0; o < idx.length; o += 3) { const s = idx[o + 1]; idx[o + 1] = idx[o + 2]; idx[o + 2] = s; } }
    const inner = idx.length; // 裙邊兩面都畫，但不參與法線計算（避免框邊出現暗邊）
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setAttribute('aWet', new T.BufferAttribute(wet, 2));
    geo.setIndex(idx.slice(0, inner)); geo.computeVertexNormals(); const nor = geo.attributes.normal.array;
    border.forEach((o, s) => nor.set(nor.subarray(o * 3, o * 3 + 3), (NV + s) * 3));
    for (let s = 0; s < border.length; s++) { const a = border[s], c = border[(s + 1) % border.length], a2 = NV + s, c2 = NV + ((s + 1) % border.length); idx.push(a, c, c2, a, c2, a2, a, c2, c, a, a2, c2); }
    geo.setIndex(new T.BufferAttribute(new Uint32Array(idx), 1)); geo.computeBoundingSphere();
    const near = () => api.scene.getObjectByName('m8-near-terrain'), cache = new Map(), own = new T.MeshLambertMaterial({ vertexColors: true });
    const wetMat = (src) => { // 近景地表材質的複本：M21_NOCUT（不受挖空）＋礫石／濕痕
      if (!src) return own; let m = cache.get(src); if (m) return m;
      m = src.clone(); m.name = `${src.name || 'm8-near'}-m21creek`; m.defines = Object.assign({}, src.defines, { M21_NOCUT: '' });
      const f = src.onBeforeCompile, ck = src.customProgramCacheKey;
      m.onBeforeCompile = (sh, r) => { if (typeof f === 'function') f.call(src, sh, r);
        const A = '#include <emissivemap_fragment>'; if (!sh.fragmentShader.includes(A) || !sh.vertexShader.includes('#include <begin_vertex>')) { info.bed = '接點對不上，無礫石與濕痕'; return; }
        sh.vertexShader = `attribute vec2 aWet;\nvarying vec2 vWet21;\nvarying vec3 vWp21;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWet21 = aWet; vWp21 = position;');
        sh.fragmentShader = `varying vec2 vWet21;\nvarying vec3 vWp21;\n${NOISE}
vec3 peb21(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0, id = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), c = i + g; vec2 o = g + 0.5 + 0.38 * (vec2(hs21(c), hs21(c + 19.7)) * 2.0 - 1.0) - f; float d = dot(o, o); if (d < a) { b = a; a = d; id = hs21(c + 7.3); } else if (d < b) b = d; } return vec3(sqrt(b) - sqrt(a), id, a); }
${sh.fragmentShader}`.replace(A, `{ float g21 = smoothstep(0.15, 0.7, vWet21.x + 0.5 * (ns21(vWp21.xz * 1.7) - 0.5));
if (g21 > 0.003) { vec3 q = peb21(vWp21.xz * 2.9 + 0.5 * ns21(vWp21.xz * 1.3)), q2 = peb21(vWp21.xz * 6.7 + 3.1); vec3 st = mix(vec3(0.20, 0.185, 0.15), vec3(0.40, 0.385, 0.33), q.y); st = mix(st, vec3(0.27, 0.29, 0.25), step(0.72, q.y)); st = mix(vec3(0.19, 0.18, 0.145) * mix(0.7, 1.2, q2.y), st, step(0.3, q.y) * smoothstep(0.34, 0.2, q.z)); st *= mix(0.8, 1.05, q2.y); diffuseColor.rgb = mix(diffuseColor.rgb, st, g21); }
float w21 = smoothstep(0.1, 0.8, vWet21.y); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.64, 0.68, 0.68), w21);
#ifdef STANDARD
roughnessFactor = mix(roughnessFactor, 0.42, w21 * 0.8);
#endif
}
${A}`); };
      m.customProgramCacheKey = () => `${ck ? ck.call(src) : ''}|m21-creek`; cache.set(src, m); return m;
    };
    const mesh = new T.Mesh(geo, wetMat(near() && near().material)); mesh.name = 'm21-water-bed'; mesh.receiveShadow = true; mesh.castShadow = false;
    mesh.onBeforeRender = () => { const p = near(), want = wetMat(p && p.material); if (mesh.material !== want) mesh.material = want; }; // M20 換材質時下一幀跟上
    added.push(mesh); info.tris.bed = idx.length / 3; info.cell = CELL;
  }

  // ---------------------------------------------------------------- 4. 石：先決定位置（水面白沫要用），再合成網格
  const RK = [], stones = []; // RK：{ x, n, y, r:[rx,ry,rz], yaw, moss, seed }；stones：溪中會起白沫的石頭 [k, t, 半徑]
  const pierD2 = (k, t) => Math.hypot(Math.max(0, Math.abs(k) - 3.9), Math.max(0, Math.abs(t) - 1.6));
  const onPath = (x, n) => { const r = M8.nearRoute && M8.nearRoute(x, n, 8), q = M21.BR[1].poly.query(x, n, 8); return (r && r.d < r.r.hw + 0.5) || (q && q.d < M21.BR[1].hw + 0.4) || Math.hypot(x - M21.BR[1].pc[0], n - M21.BR[1].pc[1]) < M21.BR[1].plat.r + 0.2; };
  const rock = (x, n, y, rx, ry, rz, seed, moss = 0) => RK.push({ x, n, y, r: [rx, ry, rz], yaw: 6.283 * rnd(seed, 501), moss, seed });
  { // 溪中石：間距與偏側都不等，避開橋墩與橋台
    for (const [k, c, s] of [[41, -1.5, 0.95], [38.2, 1.3, 0.7], [31, -0.4, 0.6], [24.5, 1.7, 0.85], [18, -1.7, 0.7], [11.2, 0.6, 0.55], [-9.5, 1.6, 0.7], [-15, -1.0, 0.85], [-25, 0.9, 0.75], [-38, -0.8, 0.9]]) {
      const [tc, lv] = line(k), t = tc + c, p = xnOf(k, t), g = gv(...p); if (lv - g < 0.15) { stones.push([k, t, 0]); continue; }
      const top = lv + 0.16 + 0.3 * s, ry = (top - g + 0.35) / 1.7; rock(p[0], p[1], top - ry, s * 1.15, ry, s * 0.85, Math.round(k * 7 + 900), rnd(Math.round(k + 100), 3) > 0.45 ? 1 : 0); stones.push([k, t, s]); }
    // 踏石基腳：m21-build 的三塊踏石底只到潭面下 0.8 m，外側兩塊的潭床更深，補底石接到潭床
    const Bb = M21.BR[1], c = Bb.pc, dx = POOL.c[0] - c[0], dn = POOL.c[1] - c[1], l = Math.hypot(dx, dn);
    for (let i = 1; i <= 3; i++) { const t = (Bb.plat.r + 1.2 * i) / l, x = c[0] + dx * t + 0.6 * (i % 2 ? 1 : -1), n = c[1] + dn * t, g = gv(x, n), top = POOL.y + 0.02; if (g < top - 0.3) { const ry = (top - g + 0.5) / 2 + 0.12; rock(x, n, top - ry, 0.86, ry, 0.74, 800 + i); info.footings = (info.footings || 0) + 1; } }
    // 瀑腳兩側的落石
    for (const { k, t, s, x, n } of M21.FALL_ROCKS) { // 位置與碰撞在 m21-world。頂面維持原高；石身往下加長到腳印內最低的地表再深 0.4 m，貼崖壁的那幾顆不再露底
      const top = POOL.y + 0.9 * s; let g = 1e9; if (t > 0) for (let a = 0; a < 12; a++) for (const q of [0, 0.6, 1.05]) g = Math.min(g, gv(x + Math.cos(a * 0.5236) * s * q, n + Math.sin(a * 0.5236) * s * q)); const ry = Math.max(s * 0.8, t > 0 ? (top - g + 0.4) / 1.5 : 0); rock(x, n, top - ry, s, ry, s * 0.85, Math.round(700 + k * 3 + t), t > 0 ? 1 : 0); }
    // 潭岸與溪岸的卵石：亂數候選，只留落在水線上下的，自然成群、不沿水線等距
    const want = [150, 100, 50][lod]; let got = 0;
    for (let i = 0; i < 6000 && got < want; i++) {
      const pool = rnd(i, 611) < 0.45, k = pool ? lerp(38, 58, rnd(i, 613)) : lerp(-46, 44, rnd(i, 613)), [tc, lv] = line(k), t = pool ? lerp(-9, 10, rnd(i, 617)) : tc + lerp(-5.5, 5.5, rnd(i, 617));
      if (pierD2(k, t) < 0.8 || W1.fbm(k / 5 + 31, t / 4) < 0.47) continue;
      const p = xnOf(k, t), g = gv(...p), dep = lv - g; if (dep < -0.4 || dep > 0.75 || onPath(...p)) continue;
      if (Math.abs(gv(p[0] + 0.6, p[1]) - g) > 0.9 || Math.abs(gv(p[0], p[1] + 0.6) - g) > 0.9) continue; // 不貼在近直立的壁上
      const s = (pool ? 0.13 : 0.2) + (pool ? 0.36 : 0.55) * Math.pow(rnd(i, 619), 2.6); const sl = Math.hypot(gv(p[0] + 0.5, p[1]) - gv(p[0] - 0.5, p[1]), gv(p[0], p[1] + 0.5) - gv(p[0], p[1] - 0.5)); /* 坡上的卵石多埋一些，下坡側不懸空 */ rock(p[0], p[1], g + s * (0.1 - 0.8 * Math.min(0.55, sl)), s * (0.9 + 0.5 * rnd(i, 621)), s * 0.6, s, 1000 + i, dep < 0 && rnd(i, 623) > 0.6 ? 1 : 0); got++;
    }
    info.rocks = RK.length;
  }
  await breathe();
  { const src = new T.IcosahedronGeometry(1, lod === 2 ? 1 : 2).attributes.position.array, vs = [], map = new Map(), tri = []; // 去重複頂點＝平滑法線
    const src1 = new T.IcosahedronGeometry(1, 1).attributes.position.array, mk = (S) => { const v = [], m = new Map(), t = []; for (let i = 0; i < S.length; i += 3) { const key = `${S[i].toFixed(3)},${S[i + 1].toFixed(3)},${S[i + 2].toFixed(3)}`; let q = m.get(key); if (q === undefined) { q = v.length; m.set(key, q); v.push([S[i], S[i + 1], S[i + 2]]); } t.push(q); } return { v, t }; };
    const big = mk(src), small = mk(src1), pos = [], col = [], idx = [];
    for (const o of RK) { const G = o.r[0] > 0.5 ? big : small, base = pos.length / 3, c = Math.cos(o.yaw), s = Math.sin(o.yaw), lv = levelAt(o.x, o.n), tone = 0.82 + 0.3 * rnd(o.seed, 7);
      for (const v of G.v) {
        // 塊面感：以幾個隨機切面把球削平，再加一點低頻起伏
        let f = 1; for (let q = 0; q < 6; q++) { const a = 6.283 * rnd(o.seed + q, 11), e = rnd(o.seed + q, 13) * 1.6 - 0.5, ce = Math.cos(e), d = v[0] * ce * Math.cos(a) + v[1] * Math.sin(e) + v[2] * ce * Math.sin(a), lim = 0.66 + 0.2 * rnd(o.seed + q, 17); if (d > lim) f = Math.min(f, lim / d); }
        const px = v[0] * f * o.r[0], py = v[1] * f * o.r[1], pz = v[2] * f * o.r[2], y = o.y + py;
        pos.push(o.x + px * c + pz * s, y, -o.n - px * s + pz * c);
        const wet = 1 - ss((y - lv - 0.06) / 0.22), m = o.moss * ss((v[1] - 0.45) / 0.35), d = tone * lerp(1, 0.5, wet); col.push(d * lerp(1, 0.55, m), d * lerp(1, 0.74, m), d * lerp(1, 0.5, m));
      }
      for (const q of G.t) idx.push(base + q);
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); geo.setIndex(idx); geo.computeVertexNormals(); geo.computeBoundingSphere();
    const art = group.children.find((m) => m.name === 'm21-art-rock'), mesh = new T.Mesh(geo, art ? art.material : new T.MeshStandardMaterial({ vertexColors: true, color: 0xa99b85, roughness: 0.9 }));
    mesh.name = 'm21-water-rocks'; mesh.receiveShadow = true; added.push(mesh); info.tris.rocks = idx.length / 3; }
  await breathe();

  // ---------------------------------------------------------------- 3a. 瀑布路徑（落點要先給水面）
  const lip = FALL.lip, dl = Math.hypot(POOL.c[0] - lip[0], POOL.c[1] - lip[1]) || 1, U = [(POOL.c[0] - lip[0]) / dl, (POOL.c[1] - lip[1]) / dl], Rr = [U[1], -U[0]], yT = FALL.yTop, y0 = POOL.y + LV; // U＝往潭心外拋、Rr＝面向潭時的橫向
  const fp = (a, o) => [lip[0] + U[0] * a + Rr[0] * o, lip[1] + U[1] * a + Rr[1] * o];
  const wallA = (o, y) => { for (let a = 9; a > -6; a -= 0.25) if (gv(...fp(a, o)) >= y) return a; return -6; }; // 高度 y 處崖面在哪（自潭側往回找）
  // 崖面外還貼著 M20 的岩體浮雕（m20-relief-rig，最多比地表厚約 1.5–2 m）；以射線量得的外緣距崖唇距離（m），列＝距崖頂落差、欄＝橫向 o。非同步載入不等它，直接用量得值
  const RO = [-8, -6.5, -5, -3, 0, 3, 5, 6.5], RH = [2.8, 7.8, 13.8, 21.8, 29.8, 34.8, 37.2], RA = [[3.8, 2.6, 2.1, 1.6, 1.2, 1.6, 2.3, 2.9], [4.7, 3.4, 3.0, 2.2, 1.7, 2.1, 2.9, 3.5], [5.8, 4.4, 3.9, 2.9, 2.3, 2.8, 3.5, 4.3], [7.8, 5.8, 4.9, 3.8, 3.1, 3.7, 4.6, 5.4], [9.6, 8.8, 6.8, 4.8, 4.0, 5.0, 6.0, 6.8], [10, 9.4, 9.0, 6.2, 4.6, 6.0, 7.1, 8.1], [10.2, 9.7, 9.3, 7.5, 5.9, 6.6, 7.7, 8.7]];
  const seg = (A, v) => { let i = 0; while (i < A.length - 2 && v > A[i + 1]) i++; return [i, clamp((v - A[i]) / (A[i + 1] - A[i]), 0, 1)]; };
  const relief = (o, h) => { const [i, u] = seg(RH, h), [j, v] = seg(RO, o); return lerp(lerp(RA[i][j], RA[i][j + 1], v), lerp(RA[i + 1][j], RA[i + 1][j + 1], v), u) * ss(h / 2.8 + 0.1); };
  // 左側細流貼著浮雕往外斜的岩面走，另量一組較密的（列＝離崖頂 6.8 m 起每 3 m、欄＝o −7.4…−5.0）
  const SO = [-7.4, -6.8, -6.2, -5.6, -5], SA = [[3.9, 3.4, 3.2, 3.0, 2.8], [4.5, 3.9, 3.7, 3.5, 3.3], [5.0, 4.5, 4.2, 4.0, 3.8], [5.6, 5.0, 4.6, 4.5, 4.2], [6.2, 5.5, 5.1, 4.9, 4.5], [7.0, 6.2, 5.6, 5.2, 4.9], [8.0, 7.3, 6.6, 5.7, 5.3], [9.2, 8.4, 7.7, 6.9, 6.0], [10.5, 9.6, 8.8, 8.0, 7.2], [12.0, 11.1, 10.2, 9.4, 8.5], [13.3, 12.6, 11.9, 11.0, 10.1]];
  const sideA = (o, y) => { const h = clamp((yT - y - 6.8) / 3, 0, 9.999), i = Math.floor(h), [j, v] = seg(SO, o), g = (q) => lerp(SA[q][j], SA[q][j + 1], v); return lerp(g(i), g(i + 1), h - i) + 0.32 + (phone ? 1.2 * clamp(h / 7, 0, 1) : 0); }; // 低畫質的浮雕較粗、外鼓較多，多留 1.2 m
  const outA = (o, y, throwK) => Math.max(0.95 * (throwK > 1 ? 1 : 0) + throwK * Math.sqrt(Math.max(0, yT - y) / 10), wallA(o, Math.max(y, POOL.y + 0.6)) + 0.5, relief(o, yT - y) + 0.4);
  const hitA = outA(0, y0, 3.4), HIT = fp(hitA, 0);

  // ---------------------------------------------------------------- 2. 水面：S35
  const sunV = new T.Vector3(), skyC = new T.Color(0.42, 0.58, 0.68);
  const wPool = createWaterMaterial(T, { preset: 'grotto', phone, deep: [0.010, 0.105, 0.125], shallow: [0.055, 0.205, 0.175], foam: [0.50, 0.62, 0.60], sky: [0.42, 0.58, 0.68], depthFull: 1.9, foamDepth: 0.13, waveScale: 0.55, waveSpeed: 1.1, waveHeight: 0.015, ripple: 0.075, fresnel: 0.5, glint: 900, alpha: [0.38, 0.9] });
  const wPond = createWaterMaterial(T, { preset: 'reed', phone, deep: [0.014, 0.10, 0.115], shallow: [0.075, 0.215, 0.17], foam: [0.42, 0.50, 0.42], sky: [0.42, 0.58, 0.68], depthFull: 1.35, foamDepth: 0.2, waveScale: 1.6, waveSpeed: 0.8, ripple: 0.035, alpha: [0.8, 0.95] });
  { // 溪潭那份：在本實例的字串上加流動與白浪
    const m = wPool.material, A = 'gl_FragColor = vec4(c,', Vx = 'vDepth = depth;', okF = m.fragmentShader.includes(A) && m.vertexShader.includes(Vx);
    if (okF) {
      Object.assign(wPool.uniforms, { u21Hit: { value: new T.Vector4(HIT[0], -HIT[1], Rr[0], -Rr[1]) }, u21Pier: { value: new T.Vector4(B.p[0], -B.p[1], R[0], -R[1]) }, u21PT: { value: new T.Vector2(Tt[0], -Tt[1]) }, u21St: { value: stones.slice(0, NR).map((s) => new T.Vector3(...s)) } });
      m.vertexShader = `attribute vec4 aFlow;\nvarying vec4 vFlow;\n${m.vertexShader}`.replace(Vx, `${Vx}\n  vFlow = aFlow;`);
      m.fragmentShader = `varying vec4 vFlow;\nuniform vec4 u21Hit, u21Pier;\nuniform vec2 u21PT;\nuniform vec3 u21St[${NR}];\n${m.fragmentShader}`.replace(A, `{ // M21：vFlow＝(k, 離中線, 急流程度, 流動權重)
    float kk = vFlow.x, cc = vFlow.y, fw = vFlow.w;
    vec2 e = vWorld.xz - u21Pier.xy; float pk = dot(e, u21Pier.zw), pt = dot(e, u21PT), ap = abs(pt), ak = abs(pk);
    float sd = max(ap - 1.6, (ap * 1.5 + ak * 1.6 - 6.24) / 2.193); // 橋墩（尖端六角形）外距
    // 繞過墩身：流線在墩邊往兩側推開
    float bend = 0.9 * sign(pt) * exp(-max(sd, 0.0) * 1.1) * smoothstep(7.0, 2.0, ak);
    vec2 q1 = vec2((cc - bend) * 1.7, kk * 0.62 + t * 1.05); q1 += 0.8 * vec2(noiseW(q1 * 0.9 + 3.0), noiseW(q1 * 0.8 + 11.0));
    vec2 q2 = vec2((cc - bend) * 4.4 + 7.0, kk * 1.7 + t * 2.7); q2 += 0.6 * noiseW(q2 * 0.6);
    float n1 = noiseW(q1), n2 = noiseW(q2), rg = 1.0 - abs(2.0 * n1 - 1.0), br = rg * 0.52 + n2 * 0.48; // rg：細網狀的沫線
    float far = smoothstep(0.10, 0.45, max(length(dFdx(vWorld.xz)), length(dFdy(vWorld.xz)))); br = mix(br, 0.55, far * 0.75); // 遠處收斂成平均色，不閃爍
    c *= 1.0 + fw * 0.34 * (n1 - 0.5); c += fw * vec3(0.03, 0.06, 0.06) * smoothstep(0.62, 0.9, rg) * (1.0 - far);
    // F＝起沫程度（0..1），最後以沫線門檻切出碎邊，不留噴槍式的柔光
    float F = fw * (0.02 + 0.50 * vFlow.z);
    F = max(F, 0.42 * fw * (1.0 - smoothstep(0.05, 0.4, dep))); // 淺灘與岸線
    if (sd < 7.0) {
      float dn = smoothstep(-1.5, -4.2, pk), up = smoothstep(0.8, 3.0, pk), back = max(-pk - 3.4, 0.0);
      float bow = 1.05 * exp(-max(sd - 0.12, 0.0) * 2.3) * up, side = 0.85 * exp(-abs(sd - 0.12) * 3.0) * (1.0 - dn);
      float wake = 0.85 * dn * exp(-abs(ap - (0.85 + 0.17 * back)) * 2.4) * exp(-back * 0.13); // 背水側兩道外張尾流
      float eddy = dn * (1.0 - smoothstep(0.35, 0.95, ap)) * smoothstep(9.5, 4.5, ak); // 中間的回流：平靜、帶慢速渦紋
      F = mix(F, 0.0, eddy); vec2 ec = vec2(pt, pk + 5.1); F = max(F, eddy * 0.52 * smoothstep(0.55, 0.85, sin(length(ec) * 5.5 + atan(ec.x, ec.y) - t * 0.9)));
      F = max(F, max(bow, max(side, wake)));
    }
    #if !PHONE_DETAIL
    for (int i = 0; i < ${NR}; i++) { vec3 s = u21St[i]; if (s.z > 0.0) { vec2 o = vec2(pt - s.y, pk - s.x); float d = length(o) - s.z * 0.92, bk = max(-o.y - 0.5 * s.z, 0.0);
      F = max(F, 0.66 * exp(-max(d, 0.0) * 4.6) * smoothstep(-0.9 * s.z, 0.5 * s.z, o.y)); // 迎水面
      F = max(F, 0.78 * exp(-abs(abs(o.x) - s.z * 0.8 - bk * 0.12) * 4.2) * smoothstep(0.1, -0.5 * s.z, o.y) * exp(-bk * 0.6)); } } // 兩道尾流
    #endif
    // 瀑布落點：水幕腳最白，外圈往外推的碎沫漸散，潭心留靜水
    vec2 h = vWorld.xz - u21Hit.xy; float hr = dot(h, u21Hit.zw), hd = length(vec2(max(abs(hr) - 3.2, 0.0), length(h - hr * u21Hit.zw)));
    if (hd < 9.0) { float fa = noiseW(h * 2.2 + vec2(0.0, t * 1.3)), fb = noiseW(vec2(atan(h.y, h.x) * 7.0, hd * 2.6 - t * 1.9)), fr = 1.0 - abs(2.0 * fb - 1.0);
      float fbx = fa * 0.4 + fr * 0.6, Fh = 1.25 * exp(-hd * 0.36) + 0.16 * smoothstep(0.6, 1.0, sin(hd * 2.6 - t * 2.2)) * smoothstep(8.5, 3.0, hd); br = mix(br, fbx, smoothstep(9.0, 6.0, hd) * (1.0 - fw)); F = max(F, Fh); }
    float w = mix(smoothstep(0.86, 1.10, F + br * 0.72), 0.2 * vFlow.z * fw, far); w = clamp(w, 0.0, 1.0);
    float th = smoothstep(0.62, 0.95, F + br * 0.72); c = mix(c, vec3(0.20, 0.42, 0.43), th * 0.45); // 沫邊下的淺青過渡
    c = mix(c, vec3(0.74, 0.86, 0.88) * mix(1.0, 0.25, uNight), w * 0.92); k = max(k, max(w, th * 0.8));
  }
  ${A}`);
    } else info.flow = 'S35 接點已改版，僅原版水面（無流動與白浪）';
  }
  const depthOf = (lv, g) => clamp(lv - g, -0.3, 6); // 乾地下限 −0.3：陡岸處水面仍伸進岸石下方，不會在壁前留縫
  { const cull = (idx, dep) => { const o = []; for (let i = 0; i < idx.length; i += 3) if (Math.max(dep[idx[i]], dep[idx[i + 1]], dep[idx[i + 2]]) > -0.29) o.push(idx[i], idx[i + 1], idx[i + 2]); return o; }; // 整片在岸裡的三角形不畫
    const ROW = [0.6, 0.8, 1.2][lod], NC = [30, 22, 16][lod], k0 = PK + 10.2, k1 = K_END, nr = Math.round((k0 - k1) / ROW), pos = [], dep = [], flow = [], idx = [];
    for (let i = 0; i <= nr; i++) { const k = lerp(k0, k1, i / nr), [tc, lv] = line(k), W2 = lerp(5.6, 10.6, ss((k - 38) / 6)), slope = Math.abs(line(k + 1.5)[1] - line(k - 1.5)[1]) / 3;
      const white = ss((slope - 0.045) / 0.2) * 0.85 + 0.35 * ss((W1.fbm(k / 3.1, 7.7) - 0.55) / 0.12) * ss((40 - k) / 4);
      for (let j = 0; j <= NC; j++) { const c = lerp(-W2, W2, j / NC), p = xnOf(k, tc + c), inPool = ss((k - (K_POOL - 5)) / 5), end = ss((k - k1) / 5);
        pos.push(p[0], lv + 0.07 * (W1.fbm(k / 1.6, c / 1.8) - 0.5) * (1 - inPool), -p[1]); dep.push(lerp(-0.3, depthOf(lv, gv(...p)), end)); flow.push(k, c, white * (1 - inPool), 1 - 0.95 * inPool); }
      if (i < nr) for (let j = 0; j < NC; j++) { const a = i * (NC + 1) + j, b = a + NC + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      await breathe(); }
    { const q = (o) => [pos[idx[o] * 3], pos[idx[o] * 3 + 2]], a = q(0), b = q(1), c = q(2); if ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) < 0) for (let o = 0; o < idx.length; o += 3) { const s = idx[o + 1]; idx[o + 1] = idx[o + 2]; idx[o + 2] = s; } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('depth', new T.Float32BufferAttribute(dep, 1)); geo.setAttribute('aFlow', new T.Float32BufferAttribute(flow, 4)); geo.setIndex(cull(idx, dep)); geo.computeBoundingSphere();
    const m = new T.Mesh(geo, wPool.material); m.name = 'm21-water-creek'; added.push(m); info.tris.creek = geo.index.count / 3; }
  if (V.ON) { // A 觀景淺潭：純 S35。水深取 m21-vista-build 那張 2.5 m 細格片的畫面高度
    const P = V.POND, Rg = C0.P, a = Math.ceil((Rg.d1 - Rg.d0) / 2.5), b = Math.ceil((Rg.k1 - Rg.k0) / 2.5), gm = group.children.find((m) => m.name === `m21-vista-ground-${C0.id}`), ga = gm && gm.geometry.attributes.position.array;
    const gp = (d, k) => { if (!ga) return M8.groundY(...V.xn(d, k)); const fi = clamp((d - Rg.d0) / (Rg.d1 - Rg.d0) * a, 0, a - 1e-4), fj = clamp((k - Rg.k0) / (Rg.k1 - Rg.k0) * b, 0, b - 1e-4), i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, o = i * (b + 1) + j, y = (q) => ga[q * 3 + 1], w = b + 1; return u + v <= 1 ? y(o) + (y(o + w) - y(o)) * u + (y(o + 1) - y(o)) * v : y(o + w + 1) + (y(o + 1) - y(o + w + 1)) * (1 - u) + (y(o + w) - y(o + w + 1)) * (1 - v); };
    const S = phone ? 2.5 : 1.25, n1 = Math.ceil(P.hd * 2.5 / S), n2 = Math.ceil(P.hk * 2.5 / S), pos = [], dep = [], idx = [];
    for (let i = 0; i <= n1; i++) for (let j = 0; j <= n2; j++) { const d = P.d + (i / n1 - 0.5) * P.hd * 2.5, k = P.k + (j / n2 - 0.5) * P.hk * 2.5, p = V.xn(d, k); pos.push(p[0], P.y, -p[1]); dep.push(depthOf(P.y, gp(d, k))); }
    for (let i = 0; i < n1; i++) for (let j = 0; j < n2; j++) { const q = i * (n2 + 1) + j, r = q + n2 + 1; if (Math.max(dep[q], dep[q + 1], dep[r], dep[r + 1]) < 0) continue; idx.push(q, q + 1, r, q + 1, r + 1, r); }
    { const q = (o) => [pos[idx[o] * 3], pos[idx[o] * 3 + 2]], x = q(0), y = q(1), z = q(2); if ((y[1] - x[1]) * (z[0] - x[0]) - (y[0] - x[0]) * (z[1] - x[1]) < 0) for (let o = 0; o < idx.length; o += 3) { const s = idx[o + 1]; idx[o + 1] = idx[o + 2]; idx[o + 2] = s; } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('depth', new T.Float32BufferAttribute(dep, 1)); geo.setIndex(idx); geo.computeBoundingSphere();
    const m = new T.Mesh(geo, wPond.material); m.name = 'm21-water-pond'; added.push(m); info.tris.pond = idx.length / 3; }

  // ---------------------------------------------------------------- 3b. 瀑布水幕
  const uT = wPool.uniforms.uTime, fogU = () => T.UniformsUtils.clone(T.UniformsLib.fog);
  const fallMat = new T.ShaderMaterial({ name: 'm21-water-fall', transparent: true, depthWrite: false, side: T.DoubleSide, fog: true, uniforms: { ...fogU(), uTime: uT },
    vertexShader: `attribute vec4 aF; varying vec4 vF; varying float vL; attribute float aL;\n#include <fog_pars_vertex>\nvoid main(){ vF = aF; vL = aL; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    // vF＝(橫向公尺, 自由落體時間 s, 正規化橫向 −1..1, 落下比例 0..1)；vL＝層（0 前、1 後、2 細流）
    fragmentShader: `uniform float uTime; varying vec4 vF; varying float vL;\n#include <fog_pars_fragment>\n${NOISE}
void main(){
  float u = vF.x + vL * 13.7, T0 = vF.y, f = vF.w, tt = T0 - uTime * 0.62;
  u += 0.55 * (ns21(vec2(f * 6.0 + vL * 3.0, u * 0.35)) - 0.5) + 0.22 * (ns21(vec2(u * 0.9, tt * 2.6)) - 0.5); // 水束左右游移，不走直線
  // 主束：幾道寬窄不一、上窄下散的水束，束間露濕壁
  float g = ns21(vec2(u * mix(0.95, 0.62, f) + 3.3, f * 2.2 + vL * 5.0)) * 0.62 + ns21(vec2(u * 2.0, f * 6.0 + 9.0)) * 0.38;
  // 水絲與團塊：以落下時間為座標往下捲，越低拉越長
  float s1 = ns21(vec2(u * 3.8 + 1.6 * ns21(vec2(u * 1.1, tt * 2.2)), tt * 6.0)), s2 = ns21(vec2(u * 10.0 + 1.2 * s1, tt * 11.0 + 4.0)), pk = ns21(vec2(u * 1.1 + 5.0, tt * 4.2));
  float d = g * 0.70 + s1 * 0.30 + pk * 0.30 + s2 * 0.16;
  float ed = 1.0 - smoothstep(0.62, 1.0, abs(vF.z) + 0.30 * (s1 - 0.5) + 0.36 * (pk - 0.5) + 0.2 * (g - 0.5)); // 不規則的兩側邊緣
  float thr = vL < 0.5 ? mix(0.58, 0.66, f) : vL < 1.5 ? 0.66 : 0.50;
  float a = smoothstep(thr, thr + 0.20, d) * ed;
  a = max(a, (1.0 - smoothstep(0.0, 0.08, f)) * ed * (vL < 1.5 ? 0.85 : 0.0) * smoothstep(0.1, 0.5, s1 + 0.3)); // 崖唇處水層完整
  a = max(a, smoothstep(0.88, 1.0, f) * ed * smoothstep(0.32, 0.72, s1 * 0.5 + pk * 0.5)); // 落點前散成一片白
  a *= (vL < 1.5 ? 0.95 : 0.8);
  if (a < 0.01) discard;
  float lit = smoothstep(0.32, 0.78, s1 * 0.5 + s2 * 0.25 + pk * 0.25 + 0.06 * f);
  vec3 c = mix(vec3(0.24, 0.42, 0.50), vec3(0.62, 0.76, 0.80), smoothstep(0.0, 0.45, lit)); c = mix(c, vec3(0.93, 0.98, 1.0), smoothstep(0.42, 0.95, lit)); c *= vL > 0.5 && vL < 1.5 ? 0.78 : 1.0;
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}` });
  { const pos = [], aF = [], aL = [], idx = [];
    const slab = (a) => (a > -2.5 && a < 0.8 ? yT + 0.05 : -1e9); // m21-build 的崖唇岩板頂
    const ribbon = (oc, hwOf, yStart, up, throwK, layer, back, NU, NVv) => { const base = pos.length / 3, rows = [];
      if (up) for (let a = -7; a < 0.9; a += 0.6) rows.push([a, null]); // 來水：貼地順坡，翻過崖唇
      const drop = yStart - y0; for (let i = 0; i <= NVv; i++) rows.push([null, yStart - drop * Math.pow(i / NVv, 1.35)]);
      rows.forEach(([aa, y]) => { const f = y === null ? 0 : (yStart - y) / drop, hw = hwOf(f, aa);
        for (let j = 0; j <= NU; j++) { const z = (j / NU) * 2 - 1, o = oc + z * hw; let a = aa, yy = y;
          if (y === null) yy = Math.max(gv(...fp(a, o)) + 0.16, slab(a) + 0.1) - back * 0.4; else a = layer === 2 ? sideA(o, y) : outA(o, y, throwK) + 0.22 * Math.sin(o * 1.7 + layer) * f - back;
          const p = fp(a, o); pos.push(p[0], yy, -p[1]); aF.push(o, y === null ? (aa - 0.9) * 0.16 : Math.sqrt(Math.max(0, yStart - y) / 4.9), z, f); aL.push(layer); } });
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < NU; j++) { const a = base + i * (NU + 1) + j, b = a + NU + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } };
    const nv = phone ? 22 : 40, main = (f, aa) => (aa !== null && aa !== undefined ? 2.8 + 0.03 * aa : lerp(3.0, 4.6, Math.pow(f, 0.8)));
    if (!phone) ribbon(0, main, yT + 0.12, false, 2.9, 1, 0.28, 10, nv); // 後層：厚度
    ribbon(0, main, yT + 0.12, true, 3.4, 0, 0, phone ? 8 : 14, nv);
    ribbon(-5.85, (f) => 0.3 + 0.38 * f, yT - 6.8, false, 0.6, 2, 0, 4, Math.round(nv * 0.7)); // 左側細流：自岩縫出，貼壁而下
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('aF', new T.Float32BufferAttribute(aF, 4)); geo.setAttribute('aL', new T.Float32BufferAttribute(aL, 1)); geo.setIndex(idx); geo.computeBoundingSphere();
    const m = new T.Mesh(geo, fallMat); m.name = 'm21-water-fall'; added.push(m); info.tris.fall = idx.length / 3; }
  { // 水霧與水花：面向鏡頭的實例片，一次繪製
    const nM = phone ? 7 : 14, nD = phone ? 0 : 34, n = nM + nD, c = new Float32Array(n * 4), q = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const mist = i < nM, o = (rnd(i, 71) * 2 - 1) * (mist ? 4.4 : 4.0), p = fp(hitA + (mist ? 0.5 + 2.4 * rnd(i, 73) : 0.2 + 0.9 * rnd(i, 73)), o); c.set([p[0], y0 + (mist ? 0.5 : 0), -p[1], rnd(i, 79)], i * 4); q.set(mist ? [2.2 + 1.7 * rnd(i, 83), 0.05 + 0.03 * rnd(i, 89), 2.6 + 1.6 * rnd(i, 97), 0] : [0.07 + 0.12 * rnd(i, 83), 0.55 + 0.4 * rnd(i, 89), 0.7 + 1.1 * rnd(i, 97), 1], i * 4); }
    const geo = new T.InstancedBufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.setAttribute('aC', new T.InstancedBufferAttribute(c, 4)); geo.setAttribute('aQ', new T.InstancedBufferAttribute(q, 4)); geo.instanceCount = n;
    geo.boundingSphere = new T.Sphere(new T.Vector3(HIT[0], y0 + 2, -HIT[1]), 9);
    const mat = new T.ShaderMaterial({ name: 'm21-water-mist', transparent: true, depthWrite: false, fog: true, uniforms: { ...fogU(), uTime: uT, uOut: { value: new T.Vector3(U[0], 0, -U[1]) } },
      vertexShader: `attribute vec4 aC, aQ; uniform float uTime; uniform vec3 uOut; varying vec2 vU; varying vec3 vA;\n#include <fog_pars_vertex>\nvoid main(){ float l = fract(aC.w + uTime * aQ.y); vec3 w = aC.xyz; float s = aQ.x;
  if (aQ.w < 0.5) { w += uOut * l * 1.8; w.y += l * aQ.z; s *= 0.75 + 0.7 * l; } else { w += uOut * l * (0.5 + aQ.z * 0.6); w.y += 4.0 * l * (1.0 - l) * aQ.z; s *= 1.0 + l; }
  vU = position.xy; vA = vec3(sin(3.1416 * l), aC.w * 31.0 + l * 0.8, aQ.w); vec4 mvPosition = modelViewMatrix * vec4(w, 1.0); mvPosition.xy += position.xy * s; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
      fragmentShader: `varying vec2 vU; varying vec3 vA;\n#include <fog_pars_fragment>\n${NOISE}
void main(){ float r = length(vU), n = ns21(vU * 1.6 + vA.y) * 0.65 + ns21(vU * 4.1 - vA.y) * 0.35, a = vA.z < 0.5 ? 0.62 * smoothstep(1.0, 0.1, r) * smoothstep(0.2, 0.75, n) : 0.6 * smoothstep(0.30, 0.55, n * smoothstep(1.0, 0.0, r) * 1.7);
  a *= vA.x; if (a < 0.004) discard; gl_FragColor = vec4(vec3(0.80, 0.89, 0.91), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}` });
    const m = new T.Mesh(geo, mat); m.name = 'm21-water-mist'; added.push(m); info.tris.mist = n * 2; }

  // ---------------------------------------------------------------- 每幀更新：任何一片水面要畫時推進一次（同一幀重複呼叫 dt≈0，不會加速）
  const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null; let last = null;
  const arg = { sun: sunV, night: 0, sky: skyC, paused: false };
  const tick = () => {
    const now = performance.now(), dt = last === null ? 0 : (now - last) / 1000; last = now; if (dt < 0.0005) return;
    arg.paused = document.body.classList.contains('still'); sunV.copy(api.sun.position).sub(api.sun.target.position);
    if (api.skyRef) skyC.copy(api.skyRef.fog.color).lerp(SKY0, 0.5); // 天色：共用天空的霧色與本層天藍各半
    const k = mq && mq.matches ? 0.15 : 1; wPool.update(dt * k, arg); wPond.update(dt * k, arg);
  };
  const SKY0 = new T.Color(0.32, 0.52, 0.68);
  for (const m of added) if (/creek|pond|fall|mist/.test(m.name)) { m.castShadow = false; m.receiveShadow = false; m.onBeforeRender = tick; }

  // ---------------------------------------------------------------- 換上：舊水面／瀑布只隱藏不移除（可回退），最後才開挖空
  for (const m of added) { m.matrixAutoUpdate = false; group.add(m); }
  oldWater.visible = false; oldFall.visible = false;
  if (api.setCut21) api.setCut21([...M21.CUTS.slice(0, 2), { id: 'creek', c: V.xn((box[0] + box[1]) / 2, (box[2] + box[3]) / 2), hd: (box[1] - box[0]) / 2, hk: (box[3] - box[2]) / 2, D: V.Dv, K: V.Kv }]);
  info.hit = HIT.map((v) => +v.toFixed(1)); info.time = () => uT.value; info.ms = Math.round(performance.now() - t0);
  return info;
}
