// AI-assisted（Claude Code）· 第 38 層 M21「草地美術」：第十三步試作、第十四步推到 380 m–外城門（road=21 且帶 art 時由 m8-explore 在 m21-art 之後載入；網址 grass=0 關閉，地表與植被都回到現狀）。human_reviewed: false
// 為什麼要有這一檔：約 605 m 起（回程約 555 m）M17 樣段整組隱藏，M20 的地表著色跟著還原，近景與遠景地表只剩頂點色，所以是素色；380–650 m 則是 M20 的「崖腳堆積」遮罩整片蓋上淺色碎石，所以路肩偏白。
// 做法：不換材質、不新增網格與素材檔。近景地表片與遠景地表「目前掛著的那一份材質」（M20 開或關各一份）各插入同一段著色器，只在一張小遮罩的範圍內把顏色換成暖地草坡；
//   第十四步起 M20 材質在 road=21 全程保留（m20-art 的 KEEP），正常走路只會用到 M20 那一份；手動把 M20 關掉時才會用到另一份，範圍內顏色相同。顏色只有反照率的變化，日照與陰影仍由燈光決定。
// 顏色來源：M17 的程序雜訊（大尺度色調起伏）、M18 已載入的三張 diff 貼圖（草、林土、岩，只取相對明暗）。
import { groundOf } from './m21-ground.js';

// 第十四步起推到全線：過橋後約 354 m 開始漸變、378 m 起完全生效，到外城門前。M20 的地表材質現在全程保留（見 m20-art 的 KEEP），所以這裡只負責路邊這一帶的色調與路肩，兩側淡出後接到 M20 的草地。
export const AREA = { d0: 368, d1: 1262, in: 24, out: 14, side: 74, plain: 128, pd: [745, 850], cliff: [585, 606] }; // 生效里程、頭尾漸變長度（m）、離路心多遠淡出（平原段 pd 漸寬到 plain）；cliff 之前的山壁沿用已認可的 M20 岩面，只換草坡與路肩
const RD = 16, WD = 2; // 遮罩 G：離路緣 0–16 m；B：離牆腳、石座 0–2 m

export async function dress(api) {
  const T = api.THREE, { M21, W1 } = api, { ss, clamp, fbm } = W1, qs = api.query || new URLSearchParams(location.search);
  if (qs.get('grass') === '0') return { state: 'off' };
  for (let i = 0; i < 240 && !(api.m18kit && api.m18kit.tex); i++) await new Promise((r) => setTimeout(r, 250));
  const tx = api.m18kit && api.m18kit.tex; if (!tx || !tx.uNA) return { state: 'skip', error: 'M17／M18 貼圖未就緒（沒有 mouth=1 或載入失敗），維持原地表' };
  const t0 = performance.now(), info = { state: 'ok', size: 0, patched: [], ms: 0 }, GR = groundOf(api), C = AREA, lite = (qs.get('q17') || (window.__m17 && window.__m17.quality)) === 'low', gy = (x, n) => api.M8.groundY(x, n);
  let tick = performance.now(); const breathe = async () => { if (performance.now() - tick > 8) { await new Promise((r) => setTimeout(r, 0)); tick = performance.now(); } };

  // ---------------------------------------------------------------- 遮罩（約 1 m 一格，世界座標）：R 生效權重、G 離路緣、B 離牆腳與石座的近度
  const plainOf = (d) => ss((d - C.pd[0]) / (C.pd[1] - C.pd[0])), sideOf = (d) => C.side + (C.plain - C.side) * plainOf(d);
  const bb = [1e9, -1e9, 1e9, -1e9]; for (let d = C.d0 - C.in; d <= C.d1 + C.out + 6; d += 4) { const p = M21.at(d).p; bb[0] = Math.min(bb[0], p[0] - sideOf(d) - 8); bb[1] = Math.max(bb[1], p[0] + sideOf(d) + 8); bb[2] = Math.min(bb[2], p[1] - sideOf(d) - 8); bb[3] = Math.max(bb[3], p[1] + sideOf(d) + 8); }
  const W = Math.ceil(bb[1] - bb[0]), H = Math.ceil(bb[3] - bb[2]), D = new Uint8Array(W * H * 4), Tr = M21.TRACE, P = Tr.pav, foot = [];
  if (Tr.kit) for (const s of Tr.kit.segs) if (s.d1 > C.d0 - 10) foot.push([s.a, s.b, 0.3]);
  for (const q of [...Tr.lamps, ...Tr.miles, Tr.sign]) if (q) foot.push([[q.x, q.n], [q.x, q.n], 0.4]);
  for (let j = 0; j < H; j++) { await breathe(); for (let i = 0; i < W; i++) { // 分段計算：全線約 50 萬格，不卡住畫面
    const x = bb[0] + i + 0.5, n = bb[2] + j + 0.5, k = (j * W + i) * 4, L = M21.lat(x, n, C.plain + 12); D[k + 1] = D[k + 3] = 255; if (!L) continue;
    const wob = 14 * (fbm(x / 19 + 5, n / 19 - 3) - 0.5), d = L.d + wob, o = Math.abs(L.o) + wob * (1 + 1.6 * plainOf(L.d)), fe = 32 + 40 * plainOf(L.d); // 平原段漸變加寬到 72 m，俯視不見一條帶子
    D[k] = Math.round(255 * ss((d - C.d0 + C.in * 0.6) / C.in) * (1 - ss((d - C.d1 + C.out * 0.3) / C.out)) * (1 - ss((o - sideOf(L.d) + fe + 2) / fe))); if (!D[k]) continue;
    if (L.d < 440) { const q = M21.CREEK.query(x, n, 24), c = Math.min(q ? q.d - 2.6 : 24, Math.hypot(x - M21.POOL.c[0], n - M21.POOL.c[1]) - M21.POOL.r); D[k] = Math.round(D[k] * ss((c - 5) / 11)); if (!D[k]) continue; } // 溪岸與瀑布潭邊維持原樣
    D[k + 3] = Math.round(255 * ss((L.d - C.cliff[0]) / (C.cliff[1] - C.cliff[0]))); // A：0＝陡面沿用 M20 岩面
    let e = Math.abs(L.o) - GR.mainW(L.d); for (const b of M21.BR) { const q = b.poly.query(x, n, RD); if (q) e = Math.min(e, q.d - b.hw); } if (P) e = Math.min(e, Math.hypot(x - P.c[0], n - P.c[1]) - P.r); D[k + 1] = Math.round(255 * clamp(e / RD, 0, 1));
    let f = WD; for (const [a, b, r] of foot) { if (Math.abs(a[0] - x) > 6 || Math.abs(a[1] - n) > 6) continue; const dx = b[0] - a[0], dn = b[1] - a[1], l2 = dx * dx + dn * dn || 1, u = clamp(((x - a[0]) * dx + (n - a[1]) * dn) / l2, 0, 1); f = Math.min(f, Math.hypot(x - a[0] - dx * u, n - a[1] - dn * u) - r); } D[k + 2] = Math.round(255 * clamp(1 - f / WD, 0, 1));
  } }
  const tm = new T.DataTexture(D, W, H, T.RGBAFormat); tm.minFilter = tm.magFilter = T.LinearFilter; tm.wrapS = tm.wrapT = T.ClampToEdgeWrapping; tm.generateMipmaps = false; tm.needsUpdate = true; tm.name = 'm21-grass-mask'; info.size = [W, H];

  // ---------------------------------------------------------------- 著色器段落（GLSL 內不放中文）
  const U = { g21_m: { value: tm }, g21_b: { value: new T.Vector4(bb[0], bb[2], 1 / W, 1 / H) } }, own = { g21_n: tx.uNA, g21_g: tx.m18_gD, g21_a: tx.m18_aD, g21_r: tx.m18_rD }, v3 = (v) => `vec3(${['x', 'y', 'z'].map((k) => v.value[k].toFixed(4)).join(', ')})`;
  const VP = 'varying vec3 g21_P;\nvarying vec3 g21_N;\n', FP = (m20) => `${VP}uniform sampler2D g21_m;\nuniform vec4 g21_b;
${m20 ? '#define g21_n uNA\n#define g21_g m18_gD\n#define g21_a m18_aD\n#define g21_r m18_rD' : 'uniform sampler2D g21_n;\nuniform sampler2D g21_g;\nuniform sampler2D g21_a;\nuniform sampler2D g21_r;'}
vec3 g21_rel(vec3 c, vec3 av) { return clamp(c / max(av, vec3(0.012)), 0.2, 2.2); }
float g21_w = 0.0; float g21_rk = 0.0; vec3 g21_gr = vec3(0.0);
vec3 g21_col(vec3 wp, vec3 N, vec4 mk, float camD) {
  vec2 p = wp.xz;
  vec4 a = texture2D(g21_n, p * 0.0052 + 0.13);
  vec4 b = texture2D(g21_n, vec2(p.y, -p.x) * 0.019 + 0.57);
  vec4 c = texture2D(g21_n, p * 0.083 + b.rg * 0.05);
  vec4 d = texture2D(g21_n, p * 0.43 + 0.31);
  float nk = 1.0 - smoothstep(18.0, 110.0, camD);
  vec3 tA = g21_rel(texture2D(g21_a, p * 0.31 + c.gr * 0.08).rgb, ${v3(tx.m18_avA)});
  vec3 tB = g21_rel(texture2D(g21_a, vec2(-p.y, p.x) * 0.047 + 0.21).rgb, ${v3(tx.m18_avA)});
  vec3 tG = g21_rel(texture2D(g21_g, p * 0.42 + c.rg * 0.08).rgb, ${v3(tx.m18_avG)});
  float lA = dot(mix(tB, tA, nk), vec3(0.2126, 0.7152, 0.0722));
  float e = mk.g * ${RD.toFixed(1)};
  float gold = smoothstep(0.34, 0.68, a.b * 0.50 + b.a * 0.42 + (c.b - 0.5) * 0.18);
  vec3 grs = mix(vec3(0.215, 0.310, 0.062), vec3(0.480, 0.425, 0.110), gold);
  grs = mix(grs, vec3(0.130, 0.220, 0.050), smoothstep(0.50, 0.74, b.b * 0.7 + a.a * 0.3) * (1.0 - gold * 0.6) * 0.75);
  grs = mix(grs, vec3(0.520, 0.440, 0.170), smoothstep(0.60, 0.80, c.a * 0.6 + b.a * 0.4) * 0.45);
  grs *= mix(vec3(1.0), clamp(vec3(lA), 0.45, 1.5), mix(0.45, 0.62, nk)) * (0.86 + 0.28 * mix(c.b, d.b, nk));
  vec3 soil = mix(vec3(0.290, 0.215, 0.130), vec3(0.430, 0.335, 0.210), c.b) * mix(vec3(1.0), tG, 0.75 * nk);
  float chip = smoothstep(0.57, 0.70, d.a * 0.62 + c.a * 0.38);
  vec3 grit = mix(soil, mix(vec3(0.40, 0.36, 0.29), vec3(0.52, 0.47, 0.38), d.b) * mix(vec3(1.0), tG, 0.6 * nk), chip * 0.75);
  float slope = 1.0 - N.y;
  float bare = smoothstep(0.60, 0.73, c.b * 0.45 + b.r * 0.15 + d.a * 0.25 + a.g * 0.15 + slope * 0.45) * 0.8;
  bare *= mix(1.0, 0.75 * smoothstep(0.46, 0.62, b.r * 0.6 + a.g * 0.4), smoothstep(45.0, 180.0, camD));
  grs = mix(grs, grit, bare);
  float en = e + (c.a - 0.5) * 3.0 + (d.b - 0.5) * 1.5;
  float sh = 1.0 - smoothstep(0.35, 1.9, en);
  vec3 worn = mix(grs, vec3(0.36, 0.32, 0.13) * (0.8 + 0.4 * d.b), 0.55);
  grs = mix(grs, worn, 1.0 - smoothstep(1.4, 4.2, en));
  grs = mix(grs, grit, sh);
  grs = mix(grs, vec3(0.120, 0.170, 0.050) * (0.8 + 0.4 * c.b), smoothstep(0.62, 0.98, mk.b + (d.b - 0.5) * 0.3) * 0.55);
  float rk = smoothstep(0.20, 0.36, slope + (c.b - 0.5) * 0.16 + (b.a - 0.5) * 0.12);
  g21_rk = rk;
  if (rk > 0.0) {
    vec3 tw = abs(N); float wx = tw.x / max(tw.x + tw.z, 0.0001);
    vec3 r1 = g21_rel(mix(texture2D(g21_r, wp.xy * 0.17).rgb, texture2D(g21_r, wp.zy * 0.17).rgb, wx), ${v3(tx.m18_avR)});
    vec3 r2 = g21_rel(mix(texture2D(g21_r, wp.xy * 0.027 + 0.3).rgb, texture2D(g21_r, wp.zy * 0.027 + 0.3).rgb, wx), ${v3(tx.m18_avR)});
    float bed = wp.y + dot(p, vec2(0.11, -0.07)) + (b.b - 0.5) * 9.0;
    vec3 rock = mix(vec3(0.46, 0.42, 0.34), vec3(0.50, 0.40, 0.26), smoothstep(0.35, 0.7, texture2D(g21_n, vec2(bed * 0.013, 0.4)).a) * 0.8);
    rock *= mix(vec3(1.0), r1, 0.7 * nk) * mix(vec3(1.0), r2, 0.6) * (0.84 + 0.32 * c.b);
    float tuft = smoothstep(0.44, 0.62, c.a * 0.5 + b.b * 0.5) * smoothstep(0.52, 0.72, N.y);
    grs = mix(grs, mix(rock, grs * 0.85, tuft * 0.8), rk);
  }
  g21_gr = vec3(c.r - 0.5, 0.0, c.g - 0.5) * 0.35 + vec3(d.r - 0.5, 0.0, d.g - 0.5) * (0.75 * nk);
  return grs;
}
`;
  // 省著色：遠景地表只畫 232 m 以外，110 m 內才有的細節層（細草、碎石、近岩、2 m 細噪）直接拿掉，畫面相同；低畫質的近景片另外省掉中尺度草、碎石與近岩三層
  const cut = (s, far) => (far ? [[/vec4 d = [^\n]*/, 'vec4 d = vec4(0.5);'], [/vec3 tA = [^\n]*/, 'vec3 tA = vec3(1.0);']] : [[/vec3 tB = [^\n]*/, 'vec3 tB = vec3(1.0);']]).concat([[/vec3 tG = [^\n]*/, 'vec3 tG = vec3(1.0);'], [/vec3 r1 = [^\n]*/, 'vec3 r1 = vec3(1.0);']]).reduce((t, [a, b]) => t.replace(a, b), s);
  const hook = (sh, m20, isFar) => {
    if (sh.g21) return; sh.g21 = true; // M20 的近景材質會再呼叫原材質的接點，不重複插入
    Object.assign(sh.uniforms, U); if (!m20) Object.assign(sh.uniforms, own);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VP}`).replace('#include <begin_vertex>', '#include <begin_vertex>\n\tg21_P = (modelMatrix * vec4(position, 1.0)).xyz; g21_N = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${isFar || lite ? cut(FP(m20), isFar) : FP(m20)}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n\t{ vec2 q = vec2(g21_P.x - g21_b.x, -g21_P.z - g21_b.y) * g21_b.zw; if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0) { vec4 mk = texture2D(g21_m, q); g21_w = mk.r; if (g21_w > 0.002) { vec3 c21 = g21_col(g21_P, normalize(g21_N), mk, length(vViewPosition)); g21_w *= 1.0 - (1.0 - mk.a) * g21_rk; diffuseColor.rgb = mix(diffuseColor.rgb, c21, g21_w); } } }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n\tif (g21_w > 0.002) normal = normalize(mix(normal, normalize((viewMatrix * vec4(normalize(normalize(g21_N) - g21_gr), 0.0)).xyz), g21_w));');
  };

  // ---------------------------------------------------------------- 掛到目前的地表材質：M20 換材質後的下一幀跟上
  const done = new WeakSet(), np = () => api.scene.getObjectByName('m8-near-terrain'), far = api.terrain && api.terrain.mesh;
  const patch = (m) => { if (!m || !m.isMesh || done.has(m.material)) return; const mt = m.material, m20 = /^m20-/.test(mt.name || ''), f = mt.onBeforeCompile, ck = mt.customProgramCacheKey, isFar = m === far, k0 = `${ck ? ck.call(mt) : ''}|g21${m20 ? 'b' : 'a'}${isFar ? 'f' : ''}`; done.add(mt);
    mt.onBeforeCompile = function (sh, r) { hook(sh, m20, isFar); f.call(mt, sh, r); }; mt.customProgramCacheKey = () => k0; mt.needsUpdate = true; info.patched.push(mt.name || m.name); };
  const bed = api.scene.getObjectByName('m21-water-bed'); // 溪谷細格片（約 350–410 m 的路肩也由它畫）用的是近景材質的複本，複製時還沒有草地段落，要另外補
  const sync = () => { patch(np()); patch(far); patch(bed || (sync.bed ||= api.scene.getObjectByName('m21-water-bed'))); }, sc = api.scene, prev = sc.onBeforeRender; sync();
  sc.onBeforeRender = function (r, s, c, t) { prev.call(this, r, s, c, t); sync(); };
  info.ms = Math.round(performance.now() - t0); return info;
}
