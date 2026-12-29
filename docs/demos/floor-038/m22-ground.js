// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M22 城外地面：田塊、農路、場院、樹蔭全部畫在「原本那一張地表」的著色器裡。human_reviewed: false
// 為什麼不另鋪路面網格：近景地表是 4 m 三角格、232 m 外換成 18 m 格，任何貼上去的路面或田塊網格在遠處都會被吃掉或浮起。直接改地表的顏色就只有一層，不可能疊面閃爍，也不增加 draw call 與三角面。
// 兩張世界座標貼圖（1 m 一格）：T1 線性取樣（R 離農路邊、G 進田塊多深、B 踩實的土、A 樹蔭與屋腳暗部）、T2 最近點取樣（R 田塊種類、G 壟的方向、B 色調）。
// 掛法和 m21-grass 相同：近景片與遠景地表「目前掛著的那份材質」各插一段，M20 換材質後下一幀跟上。
import { BOX, TYPES, FORE, ST, distB } from './m22-plan.js';

export async function paintGround(api, O) {
  const T = api.THREE, t0 = performance.now(), W = BOX[1] - BOX[0], H = BOX[3] - BOX[2], A = new Uint8Array(W * H * 4), I = new Uint8Array(W * H * 4), info = { size: [W, H], patched: [] };
  let tick = performance.now(); const breathe = async () => { if (performance.now() - tick > 8) { await new Promise((r) => setTimeout(r, 0)); tick = performance.now(); } };
  for (let k = 0; k < A.length; k += 4) { A[k] = 255; A[k + 3] = 255; } // R：離路很遠；G：田外；B：無土；A：不暗
  const each = (x0, x1, n0, n1, f) => { const i0 = Math.max(0, Math.floor(x0 - BOX[0])), i1 = Math.min(W - 1, Math.ceil(x1 - BOX[0])), j0 = Math.max(0, Math.floor(n0 - BOX[2])), j1 = Math.min(H - 1, Math.ceil(n1 - BOX[2])); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f((j * W + i) * 4, BOX[0] + i + 0.5, BOX[2] + j + 0.5); };
  const cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v)), seg = (x, n, a, b) => { const dx = b[0] - a[0], dn = b[1] - a[1], l = dx * dx + dn * dn || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (n - a[1]) * dn) / l)); return Math.hypot(x - a[0] - dx * t, n - a[1] - dn * t); };
  for (const r of O.roads) if (r.id !== 'main') { for (let i = 1; i < r.P.length; i++) { const a = r.P[i - 1], b = r.P[i], m = r.hw + 5; each(Math.min(a[0], b[0]) - m, Math.max(a[0], b[0]) + m, Math.min(a[1], b[1]) - m, Math.max(a[1], b[1]) + m, (k, x, n) => { const v = cl((seg(x, n, a, b) - r.hw + 3) / 8 * 255); if (v < A[k]) A[k] = v; }); } await breathe(); }
  for (const p of O.plots) { const X = p.P.map((q) => q[0]), N = p.P.map((q) => q[1]), cx = p.c[0], cn = p.c[1], ang = Math.round((((p.ang % Math.PI) + Math.PI) % Math.PI) / Math.PI * 255) % 256; // 有號距離：四邊取最小（四邊形是凸的）
    const E = p.P.map((a, e) => { const b = p.P[(e + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nn = (b[0] - a[0]) / l, s = (cx - a[0]) * nx + (cn - a[1]) * nn > 0 ? 1 : -1; return [a, nx * s, nn * s]; });
    each(Math.min(...X) - 4, Math.max(...X) + 4, Math.min(...N) - 4, Math.max(...N) + 4, (k, x, n) => { let s = 1e9; for (const [a, u, v] of E) s = Math.min(s, (x - a[0]) * u + (n - a[1]) * v); if (s < -3.5) return; const v = cl((s + 2) / 8 * 255); if (v >= A[k + 1]) { A[k + 1] = v; I[k] = (TYPES.indexOf(p.type) + 1) * 28; I[k + 1] = ang; I[k + 2] = Math.round(p.tone * 255); I[k + 3] = 255; } }); await breathe(); }
  const dirt = (x, n, r, v, soft = 2) => each(x - r - soft, x + r + soft, n - r - soft, n + r + soft, (k, X, N) => { const q = cl(v * 255 * Math.max(0, Math.min(1, (r + soft - Math.hypot(X - x, N - n)) / soft))); if (q > A[k + 2]) A[k + 2] = q; }), dark = (k, f) => { A[k + 3] = Math.round(A[k + 3] * f); };
  dirt(FORE.c[0], FORE.c[1], FORE.r - 3, 0.95, 5); dirt(ST.c[0] + 4, ST.c[1] - 2, 17, 0.8, 7);
  { const Q = ST.paddock, X = Q.map((q) => q[0]), N = Q.map((q) => q[1]), cx = (Math.min(...X) + Math.max(...X)) / 2, cn = (Math.min(...N) + Math.max(...N)) / 2; const E = Q.map((a, e) => { const b = Q[(e + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nn = (b[0] - a[0]) / l, s = (cx - a[0]) * nx + (cn - a[1]) * nn > 0 ? 1 : -1; return [a, nx * s, nn * s]; }); each(Math.min(...X), Math.max(...X), Math.min(...N), Math.max(...N), (k, x, n) => { let s = 1e9; for (const [a, u, v] of E) s = Math.min(s, (x - a[0]) * u + (n - a[1]) * v); if (s < 0) return; A[k + 2] = Math.max(A[k + 2], cl((0.40 + 0.35 * Math.exp(-s / 2.5)) * 255)); }); } // 圍場：四周踩得較光
  each(ST.ring[0] - 27, ST.ring[0] + 27, ST.ring[1] - 18, ST.ring[1] + 18, (k, x, n) => { const e = Math.hypot((x - ST.ring[0]) / ST.ringR[0], (n - ST.ring[1]) / ST.ringR[1]); if (e < 1.02) A[k + 2] = Math.max(A[k + 2], cl((e > 0.62 ? 0.95 : 0.35) * 255)); });
  for (const b of O.bld) { const R = Math.hypot(b.l, b.d) / 2 + 5; each(b.c[0] - R, b.c[0] + R, b.c[1] - R, b.c[1] + R, (k, x, n) => { const d = distB(b, x, n); if (d > 4.5) return; A[k + 2] = Math.max(A[k + 2], cl(0.82 * 255 * Math.min(1, (4.5 - d) / 2.6))); if (d < 2.2) dark(k, 1 - 0.34 * Math.exp(-d / 0.8)); }); await breathe(); }
  for (const g of O.gates) dirt(g.p[0], g.p[1], 1.6, 0.75, 2.2); for (const q of O.props) if (q.kind !== 'sheaf') { dirt(q.x, q.n, q.r * 0.7, 0.6, 1.8); each(q.x - 2, q.x + 2, q.n - 2, q.n + 2, (k, x, n) => { const d = Math.hypot(x - q.x, n - q.n); if (d < 2) dark(k, 1 - 0.22 * (1 - d / 2)); }); }
  for (const t of O.trees) { const r = Math.max(1.4, t.cr * 1.1); each(t.x - r, t.x + r, t.n - r, t.n + r, (k, x, n) => { const d = Math.hypot(x - t.x, n - t.n) / r; if (d < 1) dark(k, 1 - 0.38 * (1 - d) ** 0.7); }); } await breathe();
  for (const f of O.segs) if (f.k === 'wall') each(Math.min(f.a[0], f.b[0]) - 2, Math.max(f.a[0], f.b[0]) + 2, Math.min(f.a[1], f.b[1]) - 2, Math.max(f.a[1], f.b[1]) + 2, (k, x, n) => { const d = seg(x, n, f.a, f.b); if (d < 1.4) A[k + 3] = Math.min(A[k + 3], Math.round(255 * (0.7 + 0.3 * d / 1.4))); });
  const tex = (D, lin, name) => { const t = new T.DataTexture(D, W, H, T.RGBAFormat); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.magFilter = lin ? T.LinearFilter : T.NearestFilter; t.minFilter = lin ? T.LinearMipmapLinearFilter : T.NearestFilter; t.generateMipmaps = lin; if (lin) t.anisotropy = 8; t.needsUpdate = true; t.name = name; return t; }, tA = tex(A, true, 'm22-ground-a'), tI = tex(I, false, 'm22-ground-i');

  const U = { o22_a: { value: tA }, o22_i: { value: tI }, o22_b: { value: new T.Vector4(BOX[0], BOX[2], 1 / W, 1 / H) } }, uNA = api.m18kit.tex.uNA;
  const FP = `varying vec3 o22_P;
uniform sampler2D o22_a; uniform sampler2D o22_i; uniform sampler2D o22_n; uniform vec4 o22_b;
float o22_row(float r, float sp, float w) { float x = r / sp, fw = fwidth(x), t = abs(fract(x) - 0.5) * 2.0; return mix(smoothstep(w - 0.22 - fw, w + 0.22 + fw, t), 1.0 - w, smoothstep(0.30, 0.85, fw)); }
vec3 o22_col(vec3 base, vec3 wp, vec2 q, float camD) {
  vec4 a = texture2D(o22_a, q), id = texture2D(o22_i, q); vec2 p = wp.xz;
  vec4 n1 = texture2D(o22_n, p * 0.083 + 0.2), n2 = texture2D(o22_n, p * 0.43 + 0.31), n3 = texture2D(o22_n, vec2(p.y, -p.x) * 0.019 + 0.57);
  float nk = 1.0 - smoothstep(30.0, 160.0, camD), hz = smoothstep(250.0, 1100.0, camD) * 0.22;
  vec3 col = base; vec3 grs = mix(vec3(0.215, 0.310, 0.062), vec3(0.450, 0.410, 0.110), smoothstep(0.34, 0.68, n3.b * 0.55 + n1.b * 0.45)) * (0.82 + 0.36 * mix(n1.g, n2.b, nk * 0.6));
  vec3 soil = mix(vec3(0.250, 0.170, 0.098), vec3(0.400, 0.295, 0.175), n1.b * 0.6 + n3.r * 0.4) * (0.84 + 0.32 * mix(0.5, n2.a, nk));
  float sP = a.g * 8.0 - 2.0 + (n2.b - 0.5) * 0.9 * nk + (n1.r - 0.5) * 0.5, ty = floor(id.r * 255.0 / 28.0 + 0.5);
  float inP = smoothstep(0.15, 0.75, sP) * step(0.5, ty), rim = smoothstep(-1.1, -0.2, sP) * (1.0 - smoothstep(0.3, 1.0, sP)) * step(0.5, ty);
  if (inP > 0.0) {
    float an = id.g * 3.14159265, r = dot(vec2(p.x, -p.y), vec2(-sin(an), cos(an))), l = dot(vec2(p.x, -p.y), vec2(cos(an), sin(an))), tn = id.b, wb = (n1.r - 0.5) * 0.7;
    vec3 f;
    if (ty < 1.5) { float bed = floor((r + wb) / 4.8), h = fract(sin(bed * 17.31 + tn * 91.7) * 437.5), g = o22_row(r + wb * 0.5, 1.2, 0.46); vec3 lf = mix(vec3(0.115, 0.225, 0.050), h > 0.66 ? vec3(0.245, 0.330, 0.150) : h > 0.33 ? vec3(0.255, 0.345, 0.075) : vec3(0.170, 0.265, 0.060), 0.75); f = mix(lf * (0.75 + 0.5 * n1.a), soil * 0.92, g); }
    else if (ty < 2.5) { f = mix(grs * vec3(0.92, 1.02, 0.9), soil, 0.22 * smoothstep(0.5, 0.7, n1.a)); }
    else if (ty < 3.5) { float g = o22_row(r + wb * 0.3, 2.5, 0.62); f = mix(mix(soil * 1.12, grs, 0.35), soil * 0.95, g); }
    else if (ty < 4.5) { float g = o22_row(r + wb * 0.4, 0.8, 0.55); f = mix(vec3(0.560, 0.415, 0.130), vec3(0.690, 0.530, 0.205), n1.b * 0.5 + n3.a * 0.5) * mix(1.06, 0.80, g) * (0.88 + 0.24 * mix(0.5, n2.b, nk)); f = mix(f, vec3(0.42, 0.40, 0.12), smoothstep(0.58, 0.76, n3.g) * 0.5 * tn); }
    else if (ty < 5.5) { float s = step(0.5, fract((r + wb) / 7.0)); f = mix(vec3(0.400, 0.410, 0.120), vec3(0.500, 0.480, 0.180), s) * (0.84 + 0.32 * n1.g); }
    else if (ty < 6.5) { f = mix(grs, vec3(0.330, 0.365, 0.120) * (0.85 + 0.3 * n1.g), 0.6); f = mix(f, soil * 1.1, smoothstep(0.60, 0.74, n1.a * 0.6 + n3.r * 0.4) * 0.65); }
    else if (ty < 7.5) { float g = o22_row(r + wb, 1.0, 0.5); f = soil * mix(0.86, 1.18, g); f = mix(f, grs, smoothstep(0.52, 0.70, n1.a * 0.5 + n3.b * 0.5) * 0.6); }
    else { f = mix(vec3(0.150, 0.130, 0.062), vec3(0.225, 0.215, 0.080), n1.b) * (0.8 + 0.4 * n2.b); f = mix(f, grs * 0.7, smoothstep(0.50, 0.66, n3.b)); }
    f *= 0.93 + 0.14 * tn; col = mix(col, f, inP);
  }
  col = mix(col, mix(grs * vec3(1.02, 1.0, 0.9), soil * 1.05, smoothstep(0.42, 0.62, n1.a)), rim * 0.8); col = mix(col, vec3(0.105, 0.150, 0.045), rim * 0.55 * smoothstep(60.0, 200.0, camD));
  vec3 ert = mix(vec3(0.350, 0.250, 0.140), vec3(0.520, 0.395, 0.235), n1.b * 0.55 + n3.a * 0.45) * (0.86 + 0.28 * mix(0.5, n2.b, nk)); ert = mix(ert, vec3(0.50, 0.43, 0.32), smoothstep(0.56, 0.80, n2.a) * 0.32 * nk);
  col = mix(col, ert, smoothstep(0.36, 0.60, a.b + (n1.b - 0.5) * 0.36 + (n2.g - 0.5) * 0.16) * 0.94);
  float sL = a.r * 8.0 - 3.0 + (n1.a - 0.5) * 1.1 + (n2.b - 0.5) * 0.5 * nk;
  if (sL < 2.4) {
    float wear = (1.0 - smoothstep(0.2, 2.2, sL)) * 0.55, w = 1.0 - smoothstep(-0.25, 0.30, sL); col = mix(col, mix(grs * vec3(1.08, 0.98, 0.85), ert, 0.35), wear * (1.0 - inP * 0.6));
    float s0 = a.r * 8.0 - 3.0, rut = smoothstep(-1.15, -0.95, s0) * (1.0 - smoothstep(-0.62, -0.42, s0)), mid = 1.0 - smoothstep(-1.75, -1.35, s0);
    vec3 e = ert * mix(1.0, 0.80, rut * (0.5 + 0.5 * n1.r)); e = mix(e, mix(ert, grs, 0.62), mid * smoothstep(0.40, 0.60, n1.g + (n2.a - 0.5) * 0.4) * 0.7); col = mix(col, e, w);
  }
  col *= mix(0.62, 1.0, a.a);
  return mix(col, vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.02, 1.03, 0.98), hz);
}
`;
  const BODY = `#include <normal_fragment_maps>
	{ vec2 q22 = vec2(o22_P.x - o22_b.x, -o22_P.z - o22_b.y) * o22_b.zw; if (q22.x > 0.004 && q22.y > 0.004 && q22.x < 0.996 && q22.y < 0.996) { vec4 k22 = texture2D(o22_a, q22); if (k22.r < 0.68 || k22.g > 0.05 || k22.b > 0.02 || k22.a < 0.995) diffuseColor.rgb = o22_col(diffuseColor.rgb, o22_P, q22, length(vViewPosition)); } }`;
  const done = new WeakSet(), far = api.terrain && api.terrain.mesh, np = () => api.scene.getObjectByName('m8-near-terrain');
  const patch = (m) => { if (!m || !m.isMesh || done.has(m.material)) return; const mt = m.material, f = mt.onBeforeCompile, ck = mt.customProgramCacheKey, k0 = `${ck ? ck.call(mt) : ''}|o22`; done.add(mt);
    mt.onBeforeCompile = function (sh, r) { // 先插自己的接點，再交給原本的鏈：原本各層都插在同一個接點的前面，所以這一段最後執行
      if (!sh.o22) { sh.o22 = true; Object.assign(sh.uniforms, U, { o22_n: uNA }); if (!sh.fragmentShader.includes('#include <normal_fragment_maps>')) info.error = '地表材質沒有法線接點'; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 o22_P;').replace('#include <begin_vertex>', '#include <begin_vertex>\n\to22_P = (modelMatrix * vec4(position, 1.0)).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${FP}`).replace('#include <normal_fragment_maps>', BODY); }
      f.call(mt, sh, r); }; mt.customProgramCacheKey = () => k0; mt.needsUpdate = true; info.patched.push(mt.name || m.name); };
  // 草地那一層接好之後再插，和它同一次重新編譯；M20 地表還在載入時先等一下，免得舊材質白編一次（最多等 6 秒，直接開在城內時 M20 不會來）
  let t1 = 0; const m20 = (m) => m && m.material && /^m20-/.test(m.material.name || '');
  info.sync = () => { const g = window.__m21 && window.__m21.pass2 && window.__m21.pass2.grass; if (!g) return; t1 ||= performance.now(); if (!done.has(far.material) && !m20(far) && performance.now() - t1 < 6000) return; patch(np()); patch(far); }; info.sync(); info.ms = Math.round(performance.now() - t0); info.data = { A, I, W, H }; return info;
}
