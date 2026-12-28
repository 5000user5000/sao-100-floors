// AI-assisted（Claude Code）· 第 38 層 M17 自然環境樣段：three 包裝層（只在 &art=17 由 m14-art.js 動態載入；art=16 與未帶 art 時本檔與 m17-geo.js 都不載入）。
// 介面：initSample(api, ex) → { group, update(x, y, z), attach(), drop(), inside(x, n), stats, label, note, views, tour, state() }。
// 內容：程序紋理（葉片圖集、兩張可拼接雜訊；全部執行時生成，不載外部素材）、三支材質（地表混合、樹皮／岩／河岸淺水、葉片；原遠景雲影薄片已移除）、
//       風動與葉簾撥開（頂點著色器位移＋一顆跟隨玩家的彈簧，無 2D 特效、不動鏡頭）、樣段外自動隱藏（入城後零負荷）、
//       遠景示意錐樹在樣段內的替換、短導覽 forest17 的真實 rAF／draw call／面數量測，以及載入與錯誤狀態（body[data-m17]、window.__m17）。
// 材質都以 three 內建 Lambert／Standard 為底（沿用場景的共用天空主光、環境光、霧與色調映射），只在固定接點插入片段；
// 接點不存在或著色器編譯失敗時自動改用無特效的簡化材質並標示「降級」，不會讓整頁壞掉。
import { buildSample, Q17, LIMIT17 } from './m17-geo.js';
import { hookSolids } from './m14-geo.js';

const rng = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);

// ---------------------------------------------------------------- 程序紋理
function noiseTex(T, kind) { // A：R/G＝高度梯度、B＝高度（多倍頻）、A＝另一組獨立雜訊；B：不規律裂隙的高度（1＝岩面、0＝縫底）與梯度、A＝斑駁雜訊
  const S = 256, H = new Float32Array(S * S), X = new Float32Array(S * S), out = new Uint8Array(S * S * 4);
  const layer = (per, seed) => { const g = new Float32Array(per * per), r = rng(seed); for (let i = 0; i < g.length; i++) g[i] = r(); return (x, y) => { const fx = (x * per) / S, fy = (y * per) / S, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), i1 = (i + 1) % per, j1 = (j + 1) % per; return (g[j * per + i] * (1 - su) + g[j * per + i1] * su) * (1 - sv) + (g[j1 * per + i] * (1 - su) + g[j1 * per + i1] * su) * sv; }; };
  if (kind === 'A') {
    const L1 = [[4, 0.5], [8, 0.25], [16, 0.13], [32, 0.08], [64, 0.04]].map(([p, w], i) => [layer(p, 11 + i * 7), w]), L2 = [[5, 0.45], [10, 0.27], [20, 0.16], [40, 0.12]].map(([p, w], i) => [layer(p, 301 + i * 13), w]);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let a = 0, b = 0; for (const [f, w] of L1) a += f(x, y) * w; for (const [f, w] of L2) b += f(x, y) * w; H[y * S + x] = a; X[y * S + x] = b; }
  } else { // 不用 Voronoi（等大細胞近看是蜂巢／龜殼、鋪在坡面像石磚）：改成兩組經扭曲的雜訊零交線＝走向不一的大斷層，加上只在局部出現、較淺的碎裂細紋
    const wrap = (per, seed) => { const g = new Float32Array(per * per), r = rng(seed); for (let i = 0; i < g.length; i++) g[i] = r(); return (u, v) => { const fx = u * per, fy = v * per, i0 = Math.floor(fx), j0 = Math.floor(fy), a = fx - i0, b = fy - j0, sa = a * a * (3 - 2 * a), sb = b * b * (3 - 2 * b), i = ((i0 % per) + per) % per, j = ((j0 % per) + per) % per, i1 = (i + 1) % per, j1 = (j + 1) % per; return (g[j * per + i] * (1 - sa) + g[j * per + i1] * sa) * (1 - sb) + (g[j1 * per + i] * (1 - sa) + g[j1 * per + i1] * sa) * sb; }; };
    const sum = (ls) => { const fs = ls.map(([p, w], i) => [wrap(p, ls[0][2] + i * 6), w]), tw = ls.reduce((a, l) => a + l[1], 0); return (u, v) => { let a = 0; for (const [f, w] of fs) a += f(u, v) * w; return a / tw; }; };
    const wx = sum([[3, 1, 71], [6, 0.5]]), wy = sum([[3, 1, 131], [6, 0.5]]), big = sum([[3, 1, 181], [5, 0.6], [11, 0.3]]), big2 = sum([[4, 1, 241], [9, 0.5]]), fine = sum([[9, 1, 307], [19, 0.55], [37, 0.3]]), msk = sum([[4, 1, 367], [8, 0.5]]), rel = sum([[8, 1, 421], [17, 0.5]]), blot = sum([[6, 0.4, 487], [13, 0.3], [27, 0.2], [53, 0.14]]);
    const s01 = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, du = (wx(u, v) - 0.5) * 0.24, dv = (wy(u, v) - 0.5) * 0.24;
      const cb = Math.min(1, Math.abs(2 * big(u + du, v + dv) - 1) / 0.07, Math.abs(2 * big2(u - dv, v + du) - 1) / 0.05);
      const cf = 1 - 0.7 * s01((msk(u, v) - 0.5) / 0.14) * (1 - Math.min(1, Math.abs(2 * fine(u + du * 1.7, v + dv * 1.7) - 1) / 0.1));
      const c = Math.min(cb, cf); H[y * S + x] = c * c * (3 - 2 * c) * (0.8 + 0.2 * rel(u, v)); X[y * S + x] = blot(u, v);
    }
  }
  let lo = 1e9, hi = -1e9, lo2 = 1e9, hi2 = -1e9, gm = 1e-6;
  for (let i = 0; i < S * S; i++) { lo = Math.min(lo, H[i]); hi = Math.max(hi, H[i]); lo2 = Math.min(lo2, X[i]); hi2 = Math.max(hi2, X[i]); }
  for (let i = 0; i < S * S; i++) { H[i] = (H[i] - lo) / (hi - lo || 1); X[i] = (X[i] - lo2) / (hi2 - lo2 || 1); }
  const at = (x, y) => H[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) gm = Math.max(gm, Math.abs(at(x + 1, y) - at(x - 1, y)), Math.abs(at(x, y + 1) - at(x, y - 1)));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = (y * S + x) * 4; out[k] = 127.5 + (127 * (at(x + 1, y) - at(x - 1, y))) / gm; out[k + 1] = 127.5 + (127 * (at(x, y + 1) - at(x, y - 1))) / gm; out[k + 2] = 255 * H[y * S + x]; out[k + 3] = 255 * X[y * S + x]; }
  const t = new T.DataTexture(out, S, S, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
function leafAtlas(T) { // 4×2 格（每格 512²）：0／1 闊葉枝葉、2 垂枝、3 草、4 蕨、5 灌叢小葉、6／7 草花；莖都從每格下緣中央往上長
  const W = 2048, HH = 1024, TS = 512, cv = document.createElement('canvas');
  cv.width = W; cv.height = HH;
  const c = cv.getContext('2d', { willReadFrequently: true });
  if (!c) throw new Error('無法建立 2D 畫布（葉片圖集）');
  const r = rng(1738), R = (a, b) => a + (b - a) * r(), hsl = (h, s, l) => `hsl(${h.toFixed(0)} ${s.toFixed(0)}% ${l.toFixed(0)}%)`;
  const leaf = (x, y, ang, L, wd, col, vein) => { c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(wd, -L * 0.25, wd * 0.85, -L * 0.75, 0, -L); c.bezierCurveTo(-wd * 0.85, -L * 0.75, -wd, -L * 0.25, 0, 0); c.fill(); if (vein) { c.strokeStyle = vein; c.lineWidth = Math.max(1, L * 0.03); c.beginPath(); c.moveTo(0, -L * 0.04); c.lineTo(0, -L * 0.9); c.stroke(); } c.restore(); };
  const line = (x0, y0, x1, y1, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
  const tile = (i, fn) => { const ox = (i % 4) * TS, oy = (i >> 2) * TS; c.save(); c.beginPath(); c.rect(ox + 10, oy + 6, TS - 20, TS - 6); c.clip(); c.translate(ox, oy); fn(); c.restore(); };
  const lg = () => hsl(R(82, 116), R(34, 54), R(27, 47)), twig = '#4a3a26';
  tile(0, () => { line(256, 512, 256, 50, 6, twig); // 主莖＋十四根側枝，每枝十餘片小葉（葉長約為整片的一成，近看是葉、遠看成叢）
    for (let k = 0; k < 14; k++) { const t = (k + 0.5) / 14, sd = k % 2 ? 1 : -1, y = 496 - t * 430, tl = (70 + 150 * Math.sin(Math.PI * (t * 0.85 + 0.1))) * R(0.75, 1.1), ex = 256 + sd * tl, ey = y - tl * 0.5; line(256, y, ex, ey, 2.5, twig);
      for (let i = 0; i < 13; i++) { const u = R(0.12, 1.05), L = R(38, 62); leaf(256 + (ex - 256) * u + R(-6, 6), y + (ey - y) * u + R(-6, 6), sd * R(0.2, 1.3) + R(-0.3, 0.3), L, L * R(0.3, 0.42), lg(), 'rgba(210,225,150,0.32)'); } }
    for (let i = 0; i < 12; i++) { const L = R(38, 60); leaf(256 + R(-34, 34), 96 + R(-40, 50), R(-0.8, 0.8), L, L * 0.36, lg(), 'rgba(210,225,150,0.32)'); } });
  tile(1, () => { line(256, 512, 256, 250, 6, twig);
    for (let i = 0; i < 9; i++) { const a = R(-1.3, 1.3); line(256, 300, 256 + Math.sin(a) * 190, 300 - Math.cos(a) * 200, 2.5, twig); }
    for (let i = 0; i < 200; i++) { const a = R(0, 6.283), rr = Math.sqrt(r()), x = 256 + Math.cos(a) * rr * 212, y = 250 + Math.sin(a) * rr * 222, out = Math.atan2(x - 256, -(y - 470)), L = R(36, 60); leaf(x, y + L * 0.3, out + R(-0.8, 0.8), L, L * R(0.32, 0.42), lg(), 'rgba(205,220,150,0.28)'); } });
  tile(2, () => { // 垂枝：一根彎曲細莖＋幾根岔出再下垂的細梢；葉細長（寬約長的一成）、順著下垂方向（圖的上方＝世界的下方）、疏密不一並留空隙；色偏暗、飽和度低，明暗差大
    const stem = (y) => 256 + 14 * Math.sin((y / 512) * 6.283) + 6 * Math.sin((y / 512) * 12.566 + 1.3);
    const sl = (x, y, sg) => { const L = R(58, 124); leaf(x, y, sg * R(0.05, 0.5) + R(-0.12, 0.12), L, L * R(0.085, 0.14), hsl(R(70, 108), R(18, 38), R(15, 39)), 'rgba(190,205,140,0.2)'); };
    for (let y = 512; y > 0; y -= 12) line(stem(y), y, stem(y - 12), y - 12, 3, twig);
    for (let i = 0; i < 84; i++) { const y = R(36, 508); if (Math.sin(y * 0.031 + 0.8) > 0.5 && r() < 0.7) continue; sl(stem(y), y, r() < 0.5 ? -1 : 1); }
    for (let k = 0; k < 8; k++) { const y0 = R(130, 504), sg = k % 2 ? 1 : -1, len = R(90, 220), dx = sg * R(36, 150); let px = stem(y0), py = y0;
      for (let j = 1; j <= 6; j++) { const t = j / 6, nx = stem(y0) + dx * Math.sin(t * 1.45), ny = y0 - len * t - 24 * t * t; line(px, py, nx, ny, 2, twig); if (ny > 24) { sl(nx, ny, sg); if (r() < 0.65) sl((px + nx) / 2, (py + ny) / 2, -sg); } px = nx; py = ny; } }
  });
  tile(3, () => { for (let i = 0; i < 58; i++) { const bx = 256 + R(-150, 150), h = R(230, 490), ln = R(-0.42, 0.42) + (bx - 256) / 520, w = R(8, 15), tx = bx + ln * h, ty = 512 - h * Math.cos(ln * 0.8); c.fillStyle = hsl(R(68, 104), R(36, 56), R(30, 52)); c.beginPath(); c.moveTo(bx - w / 2, 512); c.quadraticCurveTo(bx + ln * h * 0.35 - w * 0.2, 512 - h * 0.55, tx, ty); c.quadraticCurveTo(bx + ln * h * 0.35 + w * 0.7, 512 - h * 0.5, bx + w / 2, 512); c.fill(); } });
  tile(4, () => { line(256, 512, 256, 20, 5, '#56602c');
    for (let i = 0; i < 29; i++) { const t = i / 29, y = 500 - t * 478, len = 196 * Math.pow(1 - t, 0.7) * Math.min(1, t * 5 + 0.3); for (const sd of [-1, 1]) leaf(256, y, sd * (1.2 - 0.35 * t) + R(-0.06, 0.06), len, R(9, 13), hsl(R(92, 124), R(34, 52), R(24, 40)), null); } });
  tile(5, () => { for (let i = 0; i < 7; i++) line(256, 512, 256 + R(-150, 150), R(120, 330), 3, twig);
    for (let i = 0; i < 170; i++) { const a = R(0, 6.283), rr = Math.sqrt(r()), L = R(34, 62); leaf(256 + Math.cos(a) * rr * 214, 262 + Math.sin(a) * rr * 226, R(-3.1, 3.1), L, L * 0.4, hsl(R(76, 118), R(30, 50), R(24, 44)), null); } });
  const flowers = (cols) => { for (let i = 0; i < 20; i++) { const bx = 256 + R(-140, 140), h = R(200, 420), ln = R(-0.3, 0.3); c.fillStyle = hsl(R(72, 100), R(36, 52), R(30, 46)); c.beginPath(); c.moveTo(bx - 5, 512); c.quadraticCurveTo(bx + ln * h * 0.4, 512 - h * 0.5, bx + ln * h, 512 - h); c.quadraticCurveTo(bx + ln * h * 0.4 + 7, 512 - h * 0.5, bx + 5, 512); c.fill(); }
    for (let i = 0; i < 11; i++) { const bx = 256 + R(-170, 170), h = R(250, 440), x = bx + R(-40, 40), y = 512 - h, rad = R(22, 36), col = cols[i % cols.length]; line(bx, 512, x, y, 4, '#5c7a34');
      for (let p = 0; p < 7; p++) { const a = (p / 7) * 6.283; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.ellipse(0, -rad * 0.62, rad * 0.3, rad * 0.5, 0, 0, 6.283); c.fill(); c.restore(); }
      c.fillStyle = '#e9b93a'; c.beginPath(); c.arc(x, y, rad * 0.24, 0, 6.283); c.fill(); } };
  tile(6, () => flowers(['#f7f3e8', '#f3d04a', '#fbf7ee']));
  tile(7, () => flowers(['#a98cd6', '#e48ab0', '#c7a6e6']));
  const img = c.getImageData(0, 0, W, HH), d = img.data;
  for (let ti = 0; ti < 8; ti++) { // 透明處填入該格平均葉色，避免縮圖時邊緣發黑
    const ox = (ti % 4) * TS, oy = (ti >> 2) * TS; let sr = 0, sg = 0, sb = 0, sn = 0;
    for (let y = oy; y < oy + TS; y += 2) for (let x = ox; x < ox + TS; x += 2) { const k = (y * W + x) * 4; if (d[k + 3] > 200) { sr += d[k]; sg += d[k + 1]; sb += d[k + 2]; sn++; } }
    if (!sn) throw new Error(`葉片圖集第 ${ti} 格是空的`);
    sr /= sn; sg /= sn; sb /= sn;
    for (let y = oy; y < oy + TS; y++) for (let x = ox; x < ox + TS; x++) { const k = (y * W + x) * 4, a = d[k + 3] / 255; d[k] = d[k] * a + sr * (1 - a); d[k + 1] = d[k + 1] * a + sg * (1 - a); d[k + 2] = d[k + 2] * a + sb * (1 - a); }
  }
  const t = new T.DataTexture(new Uint8Array(d.buffer), W, HH, T.RGBAFormat); // 資料列 0＝畫布上緣 → v＝0（m17-geo 的 TILE 依此對應）
  t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- 著色器片段
const VP = `
uniform float uT; uniform vec4 uWind; uniform vec4 uP; uniform vec2 uLat;
varying vec3 vWp; varying vec3 vWn;
`;
const FP = `
uniform sampler2D uMap; uniform sampler2D uNA; uniform sampler2D uNB; uniform sampler2D uLeaf;
uniform vec4 uW0; uniform vec4 uW1; uniform vec4 uMapM; uniform vec4 uFar; uniform float uT; uniform vec3 uSun;
varying vec3 vWp; varying vec3 vWn;
vec4 m17Data(vec3 wp) { vec2 e = vec2(wp.x - uW0.x, -wp.z - uW0.y); vec2 ab = vec2(dot(e, uW0.zw), dot(e, uW1.xy)); return texture2D(uMap, (ab - uMapM.xy) * uMapM.zw); }
float m17Shade(vec3 wp, float can) {
  vec2 p = wp.xz * 0.21 + vec2(uT * 0.012, uT * 0.008);
  float n1 = texture2D(uNA, p * 0.37).b; float n2 = texture2D(uNA, p * 1.31 + 0.37).a;
  float hole = smoothstep(0.40, 0.60, n1 * 0.62 + n2 * 0.38 + (0.5 - can) * 0.36);
  return mix(1.0, hole, smoothstep(0.06, 0.45, can));
}
vec3 m17Lit(float sh) { return mix(vec3(0.42, 0.49, 0.55), vec3(1.07, 1.0, 0.90), sh); }
vec3 m17Bend(vec3 N, vec3 g, float k) { vec3 t = g - N * dot(g, N); return normalize(N - t * k); }
vec3 m17Rock(vec3 wp, vec3 N, float wet, out vec3 grad, out float crack) {`
// ↑↓ m17Rock（GLSL 字串內不放中文註解）：wq＝以低頻雜訊扭曲取樣座標，裂隙走向各處不同、看不出拼接；ra＝碎裂細紋；rf＝大斷層（同一張圖放大約四倍、轉 90°）；
//    大塊面明暗依 rb／rf 分階；縫只壓暗、不描黑線；岩縫與朝上的平台積土、長苔（林內濕處苔多）。原本的 Voronoi 細胞與黑縫已移除。
+ `
  vec3 tw = abs(N); tw = tw * tw; tw = tw * tw;
  float wx = tw.x / max(tw.x + tw.z, 0.0001);
  float shr = wp.y * 0.42;
  vec2 ux = vec2(wp.z + shr, wp.y * 1.25 - wp.z * 0.22); vec2 uz = vec2(wp.x + shr, wp.y * 1.25 - wp.x * 0.22);
  vec4 rb = mix(texture2D(uNA, uz * 0.047 + 0.3), texture2D(uNA, ux * 0.047 + 0.3), wx);
  vec2 wq = (rb.rg - 0.5) * 0.9;
  vec4 ra = mix(texture2D(uNB, uz * 0.137 + wq), texture2D(uNB, ux * 0.137 + wq), wx);
  vec4 rf = mix(texture2D(uNB, uz.yx * 0.031 + wq * 0.4 + 0.37), texture2D(uNB, ux.yx * 0.031 + wq * 0.4 + 0.37), wx);
  vec4 rt = texture2D(uNB, wp.xz * 0.151 + wq + 0.11);
  float top = smoothstep(0.55, 0.85, tw.y / max(tw.x + tw.y + tw.z, 0.0001));
  vec4 r = mix(ra, rt, top);
  float fine = smoothstep(0.05, 0.55, r.b); float fault = smoothstep(0.0, 0.5, rf.b);
  crack = min(fault, mix(1.0, fine, 0.7));
  float bed = wp.y * 0.6 + dot(wp.xz, vec2(0.17, -0.12)) + (rb.b - 0.5) * 2.4;
  float band = texture2D(uNA, vec2(bed * 0.11, bed * 0.023 + 0.61)).a;
  vec3 col = mix(vec3(0.62, 0.58, 0.49), vec3(0.55, 0.44, 0.29), smoothstep(0.35, 0.7, band) * 0.7);
  col = mix(col, vec3(0.68, 0.66, 0.59), smoothstep(0.55, 0.8, rb.a) * 0.4);
  col *= (0.80 + 0.40 * rb.b) * (0.90 + 0.20 * rf.a);
  col *= mix(0.56, 1.0, fault) * mix(0.82, 1.0, fine);
  float crev = 1.0 - crack;
  col = mix(col, vec3(0.30, 0.24, 0.15) * (0.7 + 0.6 * rb.b), max(crev * 0.55, top * smoothstep(0.42, 0.68, rb.a) * 0.6));
  col = mix(col, vec3(0.13, 0.20, 0.06) * (0.7 + 0.7 * r.a), max(crev * 0.5, top * smoothstep(0.46, 0.70, rb.b)) * (0.3 + 0.7 * wet) * 0.85);
  float streak = smoothstep(0.52, 0.78, texture2D(uNA, vec2(dot(wp.xz, vec2(0.083, 0.061)), wp.y * 0.011)).b);
  col *= 1.0 - 0.38 * wet * streak * (1.0 - top);
  vec2 g2 = ((r.rg - 0.5) * 1.6 + (rf.gr - 0.5) * 1.6) * 0.18;
  vec3 gs = mix(vec3(g2.x, g2.y, 0.0), vec3(0.0, g2.y, g2.x), wx);
  grad = mix(gs, vec3(g2.x, 0.0, g2.y), top);
  return col;
}
`;
const PROJ = (body) => `
vec4 mvPosition = vec4( transformed, 1.0 );
vec4 m17w = modelMatrix * mvPosition;
${body}
vWp = m17w.xyz;
vWn = normalize( mat3( modelMatrix ) * normal );
mvPosition = viewMatrix * m17w;
gl_Position = projectionMatrix * mvPosition;
`;
const SH = {
  ground: {
    vp: 'attribute vec2 aF; attribute vec3 aB; varying vec2 vF; varying vec3 vB;', vb: 'vF = aF; vB = aB;', fp: 'varying vec2 vF; varying vec3 vB;',
    map: `
vec4 dM = m17Data(vWp);
float camD = length(vViewPosition);
float kf = vF.x; if (vF.y < 0.5) kf *= 1.0 - smoothstep(uFar.x, uFar.y, camD);
float dth = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
if (kf < dth * 0.96 + 0.02) discard;
vec3 gN = normalize(vWn);
float slp = 1.0 - gN.y;
vec2 gp = vWp.xz;
vec4 a1 = texture2D(uNA, gp * 0.59); vec4 a2 = texture2D(uNA, gp * 0.083 + 0.31); vec4 a3 = texture2D(uNA, vec2(gp.y, -gp.x) * 0.0173 + 0.7);
vec4 b1 = texture2D(uNA, vec2(gp.y, gp.x) * 1.93 + a3.rg * 0.4 + 0.53); vec4 b2 = texture2D(uNB, vec2(gp.y, gp.x) * 0.137 + 0.5);
float frs = dM.a; float opn = 1.0 - frs; float pd = dM.r * 10.0;
float hw = mix(0.60, 1.30, opn) * (0.8 + 0.5 * a2.a);
float edg = pd + (b2.a - 0.5) * 0.5 + (a1.a - 0.5) * 0.22;
float trailW = 1.0 - smoothstep(hw * 0.55, hw * 1.2, edg);
float wornW = 1.0 - smoothstep(hw, hw + 1.7, edg);
vec3 zSoil = mix(vec3(0.115, 0.082, 0.055), vec3(0.31, 0.24, 0.165), opn) * (0.72 + 0.56 * a1.b);
float peb = smoothstep(0.66, 0.76, b1.a) * smoothstep(0.48, 0.64, a2.a + (a1.b - 0.5) * 0.3);
zSoil = mix(zSoil, mix(vec3(0.27, 0.24, 0.19), vec3(0.36, 0.34, 0.30), a1.a) * (0.75 + 0.4 * b1.b), peb * 0.7);
vec3 zLitter = mix(vec3(0.19, 0.115, 0.055), vec3(0.36, 0.215, 0.075), b1.a) * (0.55 + 0.7 * b1.b);
vec3 zMoss = vec3(0.105, 0.18, 0.05) * (0.7 + 0.7 * a2.b);
vec3 zGrass = mix(vec3(0.16, 0.29, 0.095), vec3(0.30, 0.41, 0.14), a3.b) * (0.78 + 0.44 * a1.b);
zGrass = mix(zGrass, vec3(0.42, 0.39, 0.17), smoothstep(0.50, 0.68, a3.a + (a2.b - 0.5) * 0.25) * 0.7);
zGrass = mix(zGrass, vB * (0.8 + 0.4 * a1.b), 0.38);
float mossW = smoothstep(0.50, 0.68, a2.b + (frs - 0.5) * 0.25);
vec3 zFloor = mix(zLitter, zMoss, mossW * 0.8);
vec3 zFlat = mix(zGrass, zFloor, smoothstep(0.25, 0.65, frs + (a2.a - 0.5) * 0.3));
zFlat = mix(zFlat, mix(zLitter, zSoil, 0.45 + 0.4 * opn), wornW * 0.62);
zFlat = mix(zFlat, zSoil, trailW);
vec3 rGrad; float rCrack;
vec3 zRock = m17Rock(vWp, gN, frs, rGrad, rCrack);
float rockW = smoothstep(0.24, 0.40, slp + (a2.b - 0.5) * 0.14);
float gravW = smoothstep(0.13, 0.24, slp + (a2.a - 0.5) * 0.1) * (1.0 - rockW);
vec3 zGrav = mix(vec3(0.33, 0.29, 0.22), vec3(0.47, 0.43, 0.35), b1.a) * (0.6 + 0.6 * b1.b);
vec3 colG = mix(zFlat, zGrav, gravW * 0.8);
zRock = mix(zRock, vB * mix(0.5, 1.05, rCrack), 0.36 * vF.y);
zRock = mix(zRock, zMoss * 1.1, frs * smoothstep(0.55, 0.75, a2.b) * (1.0 - smoothstep(0.35, 0.75, slp)) * 0.8);
colG = mix(colG, zRock, rockW);
colG *= mix(0.55, 1.0, dM.b);
colG *= m17Lit(m17Shade(vWp, dM.g));
float kb = smoothstep(0.0, 0.7, kf);
diffuseColor.rgb = mix(vB, colG, kb);
float nk = (1.0 - smoothstep(22.0, 75.0, camD)) * kb * 1.15;
float fk = 0.9 + 1.2 * trailW;
vec3 gFlat = vec3((a1.r - 0.5) * 1.1 + (b1.r - 0.5) * fk, 0.0, (a1.g - 0.5) * 1.1 + (b1.g - 0.5) * fk);
vec3 m17N = m17Bend(gN, mix(gFlat, rGrad * 2.6, rockW), nk);
float m17R = mix(mix(0.94, 0.58, frs * trailW * smoothstep(0.5, 0.72, a2.b)), 0.86, rockW);
`,
    nrm: 'normal = normalize((viewMatrix * vec4(m17N, 0.0)).xyz);', rough: 'roughnessFactor = m17R;',
  },
  solid: {
    vp: 'attribute vec2 aK; varying vec2 vK;', vb: 'vK = aK;', fp: 'varying vec2 vK;',
    map: `
vec4 dM = m17Data(vWp);
float camD = length(vViewPosition);
vec3 gN = normalize(vWn);
vec3 sGrad = vec3(0.0); float sCrack = 1.0; vec3 colS = vec3(1.0); float m17R = 0.9;
vec4 mz = texture2D(uNA, vWp.xz * 0.31 + vWp.y * 0.17);
float isW = step(1.5, vK.x);
if (isW > 0.5) {
  m17R = 0.55;
} else if (vK.x > 0.5) {
  colS = m17Rock(vWp, gN, dM.a, sGrad, sCrack); sGrad *= 2.6; m17R = 0.86;
} else {
  vec3 tw = abs(gN); float wx = tw.x * tw.x / max(tw.x * tw.x + tw.z * tw.z, 0.0001);
  vec2 bu = vec2(vWp.z * 1.3, vWp.y * 0.21); vec2 bv = vec2(vWp.x * 1.3, vWp.y * 0.21);
  vec4 bn = mix(texture2D(uNA, bv * 0.9), texture2D(uNA, bu * 0.9), wx);
  vec2 bw = (bn.rg - 0.5) * 0.25;
  vec4 ba = mix(texture2D(uNB, bv + bw), texture2D(uNB, bu + bw), wx);
  colS = vec3(1.0) * mix(0.66, 1.06, smoothstep(0.0, 0.6, ba.b)) * (0.78 + 0.44 * bn.b);
  colS = mix(colS, colS * vec3(0.78, 0.9, 0.72) + vec3(0.03, 0.05, 0.02), smoothstep(0.6, 0.8, bn.a) * 0.6);
  vec2 g2 = (ba.rg - 0.5) * 2.0;
  sGrad = mix(vec3(g2.x, g2.y * 0.2, 0.0), vec3(0.0, g2.y * 0.2, g2.x), wx) * 2.0;
}
float mossW = (1.0 - isW) * smoothstep(0.42, 0.62, mz.b + dM.a * 0.22 - 0.1) * max(smoothstep(0.25, 0.8, gN.y) * (0.35 + 0.65 * dM.a), dM.a * (1.0 - smoothstep(0.2, 2.4, vK.y)) * 0.9);
colS = mix(colS, vec3(0.105, 0.18, 0.05) * (0.7 + 0.8 * mz.a) / max(vColor.rgb, vec3(0.2)), mossW);
diffuseColor.rgb = colS;
vec3 m17N = m17Bend(gN, sGrad, 1.0 - smoothstep(18.0, 60.0, camD));
`,
    col: 'diffuseColor.rgb *= mix(m17Lit(max(m17Shade(vWp, dM.g), 0.55 * smoothstep(6.0, 12.0, vK.y))), vec3(1.0), isW);',
    nrm: 'normal = normalize((viewMatrix * vec4(m17N, 0.0)).xyz);', rough: 'roughnessFactor = m17R;',
  },
  leaf: {
    vp: 'attribute vec3 aW; attribute vec2 aUv; varying vec2 vLuv; varying float vEx;',
    // 不透明葉團（m17-geo 的 core()，aW.y < 0 為記號）不取圖集：m17Core 在世界座標上畫三層交錯重疊的葉形（三向投影），深處暗綠、葉面中綠／黃綠／苔綠；
    // 輪廓附近沒被葉形蓋到的地方挖掉（葉緣狀的剪影，不是多面體直邊）；最後另加一份不受光照影響的底光，陰影裡也不會全黑。
    fp: `varying vec2 vLuv; varying float vEx;
float m17H(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec4 m17Lf(vec2 p, float sd) {
  float row = floor(p.y);
  p.x += 0.5 * mod(row, 2.0) + 0.31 * m17H(vec2(row, sd));
  vec2 id = floor(p) + sd * 17.0; vec2 f = fract(p) - 0.5;
  float h1 = m17H(id); float h2 = m17H(id + 3.7); float h3 = m17H(id + 9.1); float h4 = m17H(id + 15.3);
  f += (vec2(h1, h2) - 0.5) * 0.16;
  float a = (h3 - 0.5) * 2.6 + 0.6 * sd; float ca = cos(a); float sa = sin(a);
  vec2 q = vec2(ca * f.x - sa * f.y, sa * f.x + ca * f.y);
  float t = q.y / 0.8 + 0.5; float tc = clamp(t, 0.0, 1.0);
  float w = 0.22 * sqrt(max(sin(3.1416 * tc), 0.0)) * (1.15 - 0.5 * tc) * (0.75 + 0.5 * h2);
  float ax = abs(q.x);
  float cov = (1.0 - smoothstep(w - 0.035, w, ax)) * step(0.0, t) * step(t, 1.0);
  return vec4(cov, h4, 0.5 + 0.5 * clamp(q.x / max(w, 0.001), -1.0, 1.0), 1.0 - smoothstep(0.0, 0.022, ax));
}
vec3 m17Lc(vec4 L, float lo) {
  vec3 c = mix(vec3(0.045, 0.10, 0.032), vec3(0.11, 0.20, 0.045), smoothstep(0.15, 0.85, L.y * 0.6 + lo * 0.4));
  c = mix(c, vec3(0.19, 0.27, 0.06), smoothstep(0.78, 0.98, L.y) * 0.8);
  c = mix(c, vec3(0.085, 0.12, 0.03), step(L.y, 0.14) * 0.8);
  c *= 0.78 + 0.44 * L.z;
  return c * (1.0 + 0.45 * L.w);
}
vec3 m17CoreP(vec2 p, float lo, float fd, out float cov) {
  vec3 c = mix(vec3(0.022, 0.048, 0.017), vec3(0.036, 0.074, 0.023), lo);
  vec4 L = m17Lf(p * 1.5 + 3.1, 1.0);
  c = mix(c, m17Lc(L, lo) * 0.62, L.x); cov = L.x;
  L = m17Lf(vec2(0.8 * p.x + 0.6 * p.y, -0.6 * p.x + 0.8 * p.y) * 2.3 + 7.7, 2.0);
  c = mix(c, m17Lc(L, lo) * 0.82, L.x); cov = max(cov, L.x);
  L = m17Lf(vec2(0.6 * p.x - 0.8 * p.y, 0.8 * p.x + 0.6 * p.y) * 3.3 + 1.9, 3.0); L.x *= fd;
  c = mix(c, m17Lc(L, lo), L.x); cov = max(cov, L.x);
  return c;
}
vec3 m17Core(vec3 wp, vec3 N, float fd, out float cov) {
  vec3 w = abs(N); w = w * w * w; w /= (w.x + w.y + w.z + 0.0001);
  float lo = texture2D(uNA, wp.xz * 0.11 + wp.y * 0.07).b;
  float cx; float cy; float cz;
  vec3 a = m17CoreP(wp.zy, lo, fd, cx); vec3 b = m17CoreP(wp.xz, lo, fd, cy); vec3 c = m17CoreP(wp.xy + 5.3, lo, fd, cz);
  cov = cx * w.x + cy * w.y + cz * w.z;
  vec3 col = a * w.x + b * w.y + c * w.z;
  float moss = smoothstep(0.56, 0.76, texture2D(uNA, wp.xz * 0.19 + wp.y * 0.13 + 0.61).a);
  return mix(col, vec3(0.085, 0.13, 0.034) * (0.6 + 0.8 * cov), moss * 0.45);
}
`,
    vb: `
float t1 = uT * 1.7 + m17w.x * 0.53 + m17w.z * 0.41; float t2 = uT * 1.1 + m17w.z * 0.37 - m17w.x * 0.23;
float gust = 0.55 + 0.45 * sin(uT * 0.45 + dot(m17w.xz, vec2(0.031, 0.047)));
vec2 sway = (uWind.xy * (sin(t1) + 0.45 * sin(t1 * 2.3 + 1.7)) + vec2(-uWind.y, uWind.x) * 0.5 * cos(t2)) * aW.x * uWind.z * gust;
vec2 dp = m17w.xz - uP.xz; float dl = length(dp) + 0.0001;
float inY = 1.0 - smoothstep(2.4, 3.6, abs(m17w.y - uP.y - 1.3));
float pw = abs(aW.z);
if (pw > 0.0) {
  float infl = (1.0 - smoothstep(0.5, 2.3, dl)) * inY * uP.w;
  vec2 dir = normalize(dp + uLat * sign(aW.z) * 1.4);
  sway *= 1.0 + 2.5 * uWind.w * (1.0 - smoothstep(1.0, 4.5, dl));
  m17w.xz += dir * infl * pw * 1.25; m17w.y += infl * pw * 0.22;
} else {
  float infl = (1.0 - smoothstep(0.25, 1.05, dl)) * inY * uP.w;
  m17w.xz += (dp / dl) * infl * aW.x * 2.2;
}
m17w.xz += sway; m17w.y -= dot(sway, sway) * 0.6;
vLuv = aUv; vEx = aW.y;
`,
    map: `
vec4 tx = texture2D(uLeaf, vLuv);
float camD = length(vViewPosition);
float core17 = step(vEx, -0.002);
vec3 c17 = vec3(0.0);
if (core17 > 0.5) {
  vec3 n17 = normalize(vWn); float cov17;
  c17 = m17Core(vWp, n17, 1.0 - smoothstep(30.0, 60.0, camD), cov17);
  float rim17 = abs(dot(n17, normalize(cameraPosition - vWp)));
  if (cov17 < 0.5 && rim17 < 0.28 * (1.0 - smoothstep(40.0, 70.0, camD))) discard;
  diffuseColor.rgb = c17;
} else {
  if (tx.a < mix(0.48, 0.2, smoothstep(14.0, 80.0, camD))) discard;
  diffuseColor.rgb = tx.rgb * (0.66 + 0.6 * texture2D(uNA, vWp.xz * 0.13 + vWp.y * 0.09).b);
}
`,
    col: 'vec4 dM = m17Data(vWp); float sh17 = mix(m17Shade(vWp, dM.g), 1.0, max(vEx, 0.0)); diffuseColor.rgb *= m17Lit(sh17);',
    nrm0: 'normal = normalize((viewMatrix * vec4(normalize(vWn), 0.0)).xyz);',
    emis: '{ vec3 vd17 = normalize(vWp - cameraPosition); float bk17 = pow(max(dot(vd17, uSun), 0.0), 2.0); totalEmissiveRadiance += diffuseColor.rgb * vec3(0.66, 0.74, 0.30) * (0.05 + 0.42 * bk17) * sh17; if (core17 > 0.5) { float gl17 = smoothstep(0.5, 0.72, texture2D(uNA, vWp.xz * 0.23 + vWp.y * 0.17 + 0.4).a) * (0.35 + 0.65 * sh17); totalEmissiveRadiance += c17 * (vec3(0.30, 0.33, 0.26) + vec3(0.50, 0.52, 0.20) * gl17); } }', // 葉團另加底光（c17×約 0.3，不經光照）與葉隙透光斑； 透光只在逆光方向明顯；原本各方向都自發光 14% 以上、偏黃綠，是螢光感的來源
  },
};

export async function initSample(api, ex) {
  const T = api.THREE, { M8, W1, W2, renderer } = api, q = api.query, t0 = performance.now(), note = [];
  const qual = Q17.includes(q.get('q17')) ? q.get('q17') : 'high';
  const geo = buildSample({ W1, W2, M8 }, { q: qual }), S = geo.stats;
  if (S.tris > LIMIT17.tris || S.meshes > LIMIT17.meshes) throw new Error(`M17 樣段超過自訂上限（${S.tris} 面／${S.meshes} 網格）`);
  const tGeo = performance.now() - t0;

  // ---------------------------------------------------------------- 紋理與共用 uniform
  const texA = noiseTex(T, 'A'), texB = noiseTex(T, 'B'), texL = leafAtlas(T), M = geo.map;
  const texM = new T.DataTexture(M.data, M.w, M.h, T.RGBAFormat);
  texM.minFilter = texM.magFilter = T.LinearFilter; texM.wrapS = texM.wrapT = T.ClampToEdgeWrapping; texM.generateMipmaps = false; texM.needsUpdate = true;
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; // 系統「減少動態效果」：風動幅度降到三成
  const U = {
    uT: { value: 0 }, uWind: { value: new T.Vector4(0.86, 0.5, calm ? 0.3 : 1, 0) }, uP: { value: new T.Vector4(0, -9999, 0, 0) }, uLat: { value: new T.Vector2(geo.curtain.lat[0], -geo.curtain.lat[1]) },
    uMap: { value: texM }, uNA: { value: texA }, uNB: { value: texB }, uLeaf: { value: texL },
    uW0: { value: new T.Vector4(...M.w0) }, uW1: { value: new T.Vector4(M.w1[0], M.w1[1], 0, 0) }, uMapM: { value: new T.Vector4(M.a0, M.b0, 1 / M.sa, 1 / M.sb) }, uFar: { value: new T.Vector4(118, 140, 0, 0) }, uSun: { value: new T.Vector3(0, 1, 0) },
  };
  const errs = [];
  const inject = (mat, key, s) => {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      const rep = (src, a, b) => { if (!src.includes(a)) { errs.push(`接點不存在 ${a}（${key}）`); return src; } return src.replace(a, b); };
      sh.vertexShader = rep(rep(sh.vertexShader, '#include <common>', `#include <common>\n${VP}${s.vp}`), '#include <project_vertex>', PROJ(s.vb));
      let f = rep(sh.fragmentShader, '#include <common>', `#include <common>\n${FP}${s.fp}`);
      f = rep(f, '#include <map_fragment>', s.map);
      if (s.col) f = rep(f, '#include <color_fragment>', `#include <color_fragment>\n${s.col}`);
      if (s.nrm0) f = rep(f, '#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${s.nrm0}`);
      if (s.nrm) f = rep(f, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${s.nrm}`);
      if (s.rough) f = rep(f, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${s.rough}`);
      if (s.emis) f = rep(f, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${s.emis}`);
      sh.fragmentShader = f;
    };
    mat.customProgramCacheKey = () => `m17-${key}`;
    return mat;
  };
  const mats = {
    ground: inject(new T.MeshStandardMaterial({ name: 'm17-ground', roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 'ground', SH.ground),
    solid: inject(new T.MeshStandardMaterial({ name: 'm17-solid', roughness: 0.9, metalness: 0, vertexColors: true }), 'solid', SH.solid),
    leaf: inject(new T.MeshLambertMaterial({ name: 'm17-leaf', vertexColors: true, side: T.DoubleSide }), 'leaf', SH.leaf),
  };
  mats.under = mats.leaf;
  // 原「遠景雲影／空氣透視薄片」（m17-drape）已移除：它浮在遠山上方，山稜露出亮邊，走到它下方時整片天被它蓋成灰白。
  // M17 現在不在遠山與天空上疊任何東西；天空、雲與遠景空氣感完全沿用場景的共用天空與霧（與 art=16 相同）。網址參數 far17 不再有作用。

  // ---------------------------------------------------------------- 合批網格
  const group = new T.Group(), meshes = [], under = [];
  group.name = 'm17-sample';
  for (const b of geo.buckets) {
    const g = new T.BufferGeometry(), A = (name, arr, n) => g.setAttribute(name, new T.BufferAttribute(arr, n));
    A('position', b.p, 3); g.setIndex(new T.BufferAttribute(b.i, 1));
    if (b.mat === 'ground') {
      const base = new Float32Array(b.p.length);
      for (let i = 0; i < b.p.length; i += 3) { const ny = b.n[i + 1] || 1, c = api.colorAt(b.p[i], -b.p[i + 2], b.p[i + 1], -b.n[i] / ny, b.n[i + 2] / ny); base[i] = c[0]; base[i + 1] = c[1]; base[i + 2] = c[2]; }
      A('normal', b.n, 3); A('aF', b.w, 2); A('aB', base, 3); g.setAttribute('color', g.attributes.aB);
    } else if (b.mat === 'solid') { A('normal', b.n, 3); A('color', b.c, 3); A('aK', b.k, 2); }
    else if (!mats[b.mat]) continue;
    else { A('normal', b.n, 3); A('color', b.c, 3); A('uv', b.uv, 2); g.setAttribute('aUv', g.attributes.uv); A('aW', b.w, 3); } // aUv 與 uv 同一份資料：主材質不依賴內建 uv 宣告，降級材質用 uv
    g.computeBoundingSphere();
    if (!Number.isFinite(g.boundingSphere.radius)) throw new Error(`M17 分區 ${b.zone}／${b.mat} 的幾何含無效座標`);
    if (b.mat === 'leaf' || b.mat === 'under') g.boundingSphere.radius += 2.5; // 風動與撥開的位移餘裕
    const m = new T.Mesh(g, mats[b.mat]);
    m.name = `m17-${b.zone}-${b.mat}`; m.castShadow = false; m.receiveShadow = b.mat !== 'drape'; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.kind = b.mat; m.userData.tris = b.tris;
    if (b.mat === 'drape') m.renderOrder = 5;
    group.add(m); meshes.push(m);
    if (b.mat === 'under') under.push({ m, c: g.boundingSphere.center, r: g.boundingSphere.radius, on: true });
  }

  // ---------------------------------------------------------------- 著色器錯誤：改用簡化材質（降級），不讓畫面壞掉
  const dbg = renderer.debug, prevErr = dbg.onShaderError;
  let shaderBad = false, degraded = false, m18 = null; // m18：&mouth=1 的林口對照 B（m18-art.js）；沒帶 mouth 時恆為 null，以下 m18 分支全不執行
  dbg.onShaderError = (gl, prog, vs, fs) => {
    let mine = false, log = '', b18 = false, b20 = false;
    try { const src = `${gl.getShaderSource(fs) || ''}${gl.getShaderSource(vs) || ''}`; mine = /m17Data|m17w|uHaze/.test(src); b18 = /m18_|sw18|bk18/.test(src); b20 = /m20_/.test(src); log = `${gl.getProgramInfoLog(prog) || ''} | VS ${gl.getShaderInfoLog(vs) || ''} | FS ${gl.getShaderInfoLog(fs) || ''}`.trim(); } catch (e) { log = String(e); }
    if (mine && b20 && m18 && m18.shaderFail20) m18.shaderFail20(log.slice(0, 600)); // &land=20：M20 的著色器壞了只停用 M20，M18／M19 照常
    else if (mine && b18 && m18) m18.shaderFail(log.slice(0, 600)); // B 的著色器壞了：只停用 B、退回 A，M17 不降級
    else if (mine) { shaderBad = true; errs.push(log.slice(0, 600)); console.error('[M17] 著色器編譯失敗，改用簡化材質', log); }
    else if (typeof prevErr === 'function') prevErr(gl, prog, vs, fs); else console.error('[three] 著色器錯誤', log);
  };
  function degrade() {
    if (degraded) return;
    degraded = true;
    const simple = { ground: new T.MeshLambertMaterial({ name: 'm17-ground-simple', vertexColors: true }), solid: new T.MeshLambertMaterial({ name: 'm17-solid-simple', vertexColors: true, color: 0x9a968c }), leaf: new T.MeshLambertMaterial({ name: 'm17-leaf-simple', vertexColors: true, map: texL, alphaTest: 0.4, side: T.DoubleSide }) };
    for (const m of meshes) { const k = m.userData.kind; if (k === 'drape') m.visible = false; else m.material = simple[k === 'under' ? 'leaf' : k]; }
    own.push(...Object.values(simple));
    note.push(`著色器失敗，已降級為簡化材質（無地表混合、風動與葉簾互動）：${errs[0] || '原因見 Console'}`);
    setState();
  }

  // ---------------------------------------------------------------- 遠景示意錐樹：樣段範圍內的改由 M17 的樹取代（樣段隱藏時還原）
  const cones = api.trees, hid = [], zero = new T.Matrix4().makeScale(0, 0, 0).setPosition(0, -9999, 0);
  if (cones && cones.isInstancedMesh) { const m4 = new T.Matrix4(); for (let i = 0; i < cones.count; i++) { cones.getMatrixAt(i, m4); if (geo.inSample(m4.elements[12], -m4.elements[14])) hid.push([i, m4.clone()]); } }
  else note.push('找不到遠景示意樹（m3-trees），未替換');
  const setCones = (hide) => { if (!hid.length) return; for (const [i, m] of hid) cones.setMatrixAt(i, hide ? zero : m); cones.instanceMatrix.needsUpdate = true; };

  // ---------------------------------------------------------------- 狀態面板與短導覽量測
  const own = [mats.ground, mats.solid, mats.leaf, texA, texB, texL, texM];
  const panel = document.createElement('div');
  panel.id = 'm17-panel';
  panel.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:14;max-width:min(560px,92vw);padding:8px 10px;border-radius:8px;background:rgba(14,20,24,.86);color:#e8efe6;font:11.5px/1.55 ui-monospace,Consolas,"Noto Sans TC",monospace;white-space:pre-wrap;user-select:text;-webkit-user-select:text;';
  panel.hidden = true; panel.setAttribute('role', 'status');
  const pBody = document.createElement('div'), pClose = document.createElement('button');
  pClose.type = 'button'; pClose.textContent = '關閉'; pClose.style.cssText = 'float:right;margin-left:8px;font:inherit;'; pClose.onclick = () => { panel.hidden = true; };
  panel.append(pClose, pBody); document.body.append(panel);
  const info = { state: 'loading', quality: qual, tris: S.tris, meshes: S.meshes, byMat: S.byMat, byZone: S.byZone, trees: S.trees, strands: S.strands, solids: S.solids, cones: hid.length, buildMs: 0, errors: errs, bench: null };
  function setState() { info.state = degraded ? 'degraded' : 'ok'; document.body.dataset.m17 = info.state; window.__m17 = info; }
  const BG = api.BUDGET || { calls: 120, tris: 1.2e6 }, I = renderer.info.render;
  let rec = null, lastNow = 0;
  const pct = (arr, p) => { const s = [...arr].sort((a, c) => a - c); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))] : 0; };
  function benchEnd(done) {
    const r = rec; rec = null;
    if (!r || r.iv.length < 30) return;
    const n = r.iv.length, avg = r.iv.reduce((a, c) => a + c, 0) / n, sec = (name, a, b) => { const f = r.rows.filter((w) => w[0] >= a && w[0] < b); return f.length ? `${name} ${f.length} 幀｜${(1000 / (f.reduce((s, w) => s + w[1], 0) / f.length)).toFixed(1)} FPS｜峰值 ${Math.max(...f.map((w) => w[2]))} calls／${(Math.max(...f.map((w) => w[3])) / 1e6).toFixed(3)} M 面` : `${name} 無資料`; };
    const m18Req = q.get('mouth') === '1', m18Bad = r.abMix ? '導覽途中切換過 A／B' : r.ab === 'B' && !(m18 && m18.state() === 'ok') ? 'B 版未就緒或已退回 A' : ''; // 只在 &mouth=1 可能成立
    const WL = geo.WL, within = r.calls <= BG.calls && r.tris <= BG.tris, valid = done && !r.hidden && !degraded && !m18Bad;
    const res = { kind: 'forest17', ab: r.ab, m18: m18Req ? (m18 ? { state: m18.state(), mode: m18.mode(), tris: m18.info.stats.tris, meshes: m18.info.stats.meshes } : { state: 'fail' }) : null, slow: r.slow, valid, pass: valid && within, completed: done, frames: n, seconds: r.time / 1000, fps: 1000 / avg, p95: pct(r.iv, 0.95), max: Math.max(...r.iv), over33: r.iv.filter((v) => v > 33.4).length, over50: r.iv.filter((v) => v > 50).length, calls: r.calls, tris: r.tris, shadowFrames: r.shN, shadowPeak: { calls: r.shCalls, tris: r.shTris }, m17Peak: { meshes: r.mM, tris: r.mT }, budget: BG, viewport: [innerWidth, innerHeight], dpr: renderer.getPixelRatio(), quality: qual, degraded, hidden: r.hidden };
    info.bench = res; document.body.dataset.m17Bench = !valid ? 'invalid' : within ? 'pass' : 'over';
    pBody.textContent = [
      `M17 短導覽量測（tour=forest17｜品質 q17=${qual}｜${innerWidth}×${innerHeight}，DPR ${renderer.getPixelRatio()}）`,
      ...(m18Req ? [`版本：${r.abMix ? 'A／B 混合' : r.ab === 'B' ? r.sub === 'M20' ? 'M20 大地形整合｜開（land=20）' : r.sub === 'M20off' ? 'M20 關｜同頁基準（land=20；M18＋M19）' : r.sub === 'B' ? 'B｜M19 大地形崖壁（ridge=1）' : r.sub === 'A' ? 'A｜M18 Blender＋PBR（ridge=1 對照）' : 'B｜M18 Blender＋PBR（mouth=1）' : m18 ? 'A｜M17 原版（B 已載入但關閉）' : 'A｜M17 原版（B 載入失敗）'}`] : []),
      `結果：${!done ? '✗ 無效——導覽未走完（被中止或被擋）' : r.hidden ? '✗ 無效——分頁曾在背景' : degraded ? '✗ 無效——著色器已降級' : m18Bad ? `✗ 無效——${m18Bad}` : within ? `✓ 一般幀未超過 ${BG.calls} calls／${BG.tris / 1e6} M 面` : `✗ 超出預算（${BG.calls} calls／${BG.tris / 1e6} M 面）`}`,
      `真實 rAF：${n} 幀／${(r.time / 1000).toFixed(1)} 秒｜平均 ${(1000 / avg).toFixed(1)} FPS｜P95 ${res.p95.toFixed(1)} ms｜最長 ${res.max.toFixed(1)} ms｜>33 ms ${res.over33} 幀｜>50 ms ${res.over50} 幀`,
      `一般幀峰值：${r.calls} calls／${(r.tris / 1e6).toFixed(3)} M 面｜陰影重畫幀 ${r.shN} 次（另計，峰值 ${r.shCalls} calls／${(r.shTris / 1e6).toFixed(3)} M 面）`,
      `M17 樣段同時提交峰值：${r.mM} 網格／${(r.mT / 1e3).toFixed(1)}k 面${m18 ? `（內含 B＝M18 額外 ${m18.info.stats.meshes} 網格／${(m18.info.stats.tris / 1e3).toFixed(1)}k 面中當下顯示的部分）` : ''}｜A＝M17 全樣段 ${S.meshes} 網格／${(S.tris / 1e3).toFixed(1)}k 面（此為 A 的分母，不含 B）`,
      sec('林內', 0, WL - 14), sec('葉簾與林口', WL - 14, WL + 1), sec('出林山路', WL + 1, 1e9),
      ...(r.slow.length ? [`>50 ms 的幀（里程 m／ms／calls）：${r.slow.slice(0, 12).map((w) => `${w.s}／${w.ms}／${w.calls}`).join('、')}${r.slow.length > 12 ? ` …共 ${r.slow.length} 筆，見 window.__m17.bench.slow` : ''}`] : []),
      '幀時間是否可接受由層主判讀；這裡只判 draw call 與面數預算。主控台：window.__m17.bench',
    ].join('\n');
    panel.hidden = false;
    console.log('[M17] 短導覽量測', res);
  }

  // ---------------------------------------------------------------- 每幀（畫之前）：樣段遠近開關、風、玩家撥動、量測
  const anchors = geo.tour.pts.filter((_, i) => i % 6 === 0).concat([W1.fromW(60, 20), W1.fromW(110, 30), W1.fromW(60, -70)]);
  // 河岸地表色：把 m17-geo 的 bankTint 塗到遠景地表（m3-terrain）在河岸帶內的頂點色上——只改顏色、不動地形高度，樣段隱藏或卸除時還原成原值。
  // 離樣段 330 m 內的頂點不塗（那裡會換成 4 m 近景地表片，近景片沿用原配色，免得出現接縫）。
  const bankRec = [], tAttr = () => { const tm = api.terrain && api.terrain.mesh; return tm && tm.geometry ? [tm.geometry.getAttribute('position'), tm.geometry.getAttribute('color')] : [null, null]; };
  { const [pa, ca] = tAttr(), bx = geo.bank.box;
    if (pa && ca && bx) { const P = pa.array, C = ca.array;
      for (let i = 0, k = 0; i < pa.count; i++, k += 3) { const x = P[k], n = -P[k + 2]; if (x < bx[0] || x > bx[1] || n < bx[2] || n > bx[3]) continue; let dm = 1e9; for (const a of anchors) dm = Math.min(dm, Math.hypot(x - a[0], n - a[1])); if (dm < 330) continue; const c = geo.bankTint(x, n, [C[k], C[k + 1], C[k + 2]]); if (c) bankRec.push([k, C[k], C[k + 1], C[k + 2], c[0], c[1], c[2]]); } }
    else if (bx) note.push('找不到遠景地表頂點色，河岸地表斑駁未套用（淺水帶與岸上植被不受影響）'); }
  let bankOn = false;
  const setBank = (on) => { if (!bankRec.length || on === bankOn) return; const ca = tAttr()[1]; if (!ca) return; bankOn = on; const C = ca.array, o = on ? 4 : 1; for (const r of bankRec) { C[r[0]] = r[o]; C[r[0] + 1] = r[o + 1]; C[r[0] + 2] = r[o + 2]; } ca.needsUpdate = true; };
  const pf = { x: 0, z: 0, vx: 0, vz: 0 }, cur = geo.curtain.p;
  let shown = true, lastT = 0, shake = 0, lx = 0, lz = 0, shN0 = ex.shadowFrame ? ex.shadowFrame.n : 0, sunTs = -1e9;
  function visible() { let n = 0, t = 0; if (group.visible) for (const m of meshes) if (m.visible) { n++; t += m.userData.tris; } if (m18) { const v = m18.info.visible(); n += v.meshes; t += v.tris; } return { meshes: n, tris: t }; }
  function update(x, y, z) {
    const now = performance.now(), dt = Math.min(0.1, lastT ? (now - lastT) / 1000 : 0);
    lastT = now;
    if (shaderBad && !degraded) degrade();
    { // 短導覽量測：以本函式的呼叫間隔為 rAF 間隔，draw call／面數取上一幀 renderer.info（含天空）
      const tr = ex.tour && ex.tour(), on = !!(tr && tr.id === 'forest17');
      if (on && !rec) rec = { iv: [], rows: [], calls: 0, tris: 0, shN: 0, shCalls: 0, shTris: 0, mM: 0, mT: 0, time: 0, len: 0, total: tr.total, hidden: document.hidden, ab: m18 ? m18.mode() : 'A', sub: m18 && m18.sub ? m18.sub() : '', abMix: false, slow: [] };
      else if (rec && on && lastNow) {
        const iv = now - lastNow, sh = ex.shadowFrame && ex.shadowFrame.n !== shN0, v = visible();
        rec.iv.push(iv); rec.time += iv; rec.len = tr.len; rec.rows.push([tr.len, iv, I.calls, I.triangles]); rec.hidden ||= document.hidden;
        if (sh) { rec.shN++; rec.shCalls = Math.max(rec.shCalls, I.calls); rec.shTris = Math.max(rec.shTris, I.triangles); } else { rec.calls = Math.max(rec.calls, I.calls); rec.tris = Math.max(rec.tris, I.triangles); }
        rec.mM = Math.max(rec.mM, v.meshes); rec.mT = Math.max(rec.mT, v.tris);
        if (m18 && (m18.mode() !== rec.ab || (m18.sub ? m18.sub() : '') !== rec.sub)) rec.abMix = true; // sub＝&ridge=1 時 M18／M19 的切換
        if (iv > 50 && rec.slow.length < 60) rec.slow.push({ s: +tr.len.toFixed(1), ms: +iv.toFixed(1), calls: I.calls, tris: I.triangles, shadow: !!sh }); // 只記錄，不影響判定
      } else if (rec && !on) benchEnd(rec.len > rec.total - 6);
      lastNow = now; if (ex.shadowFrame) shN0 = ex.shadowFrame.n;
    }
    let dmin = 1e9;
    for (const a of anchors) { const d = Math.hypot(x - a[0], -z - a[1]); if (d < dmin) dmin = d; }
    const on = shown ? dmin < 470 : dmin < 420; // 離樣段 420 m 內才畫（含遲滯）；進城後整組不畫、不更新
    if (on !== shown) { shown = on; group.visible = on; setCones(on); setBank(on || !!(api.keep21 && api.keep21())); } // keep21：road=21 時地表材質不隨樣段隱藏（m20-art），河岸底色也一起留著
    if (!on) return;
    U.uT.value += dt;
    if (now - sunTs > 1000 && api.sun) { sunTs = now; U.uSun.value.copy(api.sun.position).sub(api.sun.target.position).normalize(); }
    const walk = ex.st.mode !== 'fly';
    if (!walk || Math.hypot(x - pf.x, z - pf.z) > 5) { pf.x = x; pf.z = z; pf.vx = pf.vz = 0; }
    else for (let k = 0; k < 2; k++) { const h = dt / 2; pf.vx += (70 * (x - pf.x) - 10 * pf.vx) * h; pf.vz += (70 * (z - pf.z) - 10 * pf.vz) * h; pf.x += pf.vx * h; pf.z += pf.vz * h; } // 欠阻尼彈簧：枝葉略晚分開、離開後回彈
    const sp = dt > 0 ? Math.hypot(x - lx, z - lz) / dt : 0; lx = x; lz = z;
    shake = Math.min(1, shake * Math.exp(-1.5 * dt) + (walk && Math.hypot(x - cur[0], -z - cur[1]) < 7 ? Math.min(sp, 6) * dt * 0.3 : 0));
    U.uP.value.set(pf.x, y - M8.WALK.eye, pf.z, walk ? 1 : 0); U.uWind.value.w = shake;
    for (const d of under) { const dd = Math.hypot(x - d.c.x, y - d.c.y, z - d.c.z) - d.r; d.on = d.on ? dd < 215 : dd < 190; d.m.visible = d.on; }
    if (m18) m18.update(x, y, z);
  }

  // ---------------------------------------------------------------- 掛接／卸除
  let unhook = null, dead = false;
  function attach() {
    if (dead || unhook) return;
    unhook = hookSolids(M8, geo.solids);
    for (const v of geo.views) { const old = M8.EXTRA.views.find((w) => w.id === v.id); if (old) Object.assign(old, v); else M8.EXTRA.views.push(v); }
    const old = M8.EXTRA.tours.find((t) => t.id === geo.tour.id); if (old) Object.assign(old, geo.tour); else M8.EXTRA.tours.push(geo.tour);
    setCones(shown); setBank(shown);
    if (!window.__demo) window.__demo = { renderer, scene: api.scene, camera: api.camera, setView: (id) => ex.goView(id, true) }; // S22 驗收探針可用的入口（未以腳本實跑）
  }
  const inside = (x, n) => geo.solids.some((c) => Math.hypot(x - c[0], n - c[1]) < c[2]);
  function drop() {
    if (dead) return;
    dead = true;
    if (m18) { try { m18.drop(); } catch (e) { console.warn('[M18] 卸除失敗', e); } m18 = null; }
    if (unhook) { unhook(); unhook = null; }
    setCones(false); setBank(false); dbg.onShaderError = prevErr;
    group.removeFromParent(); panel.remove();
    for (const m of meshes) m.geometry.dispose();
    for (const o of own) o.dispose();
    delete document.body.dataset.m17;
  }
  // ---------------------------------------------------------------- &mouth=1：林口對照 B（M18）。等 GLB 與貼圖都就緒、B 建好才往下走（導覽因此在 B 就緒後才出發）；
  // 任何失敗都只是不啟用 B：M17（A）照常、body[data-m18]＝fail。沒帶 mouth 時這段不執行、m18-art.js 與素材都不下載。
  let m18Label = '';
  if (q.get('mouth') === '1') {
    const t18 = performance.now();
    try { const mod = await import('./m18-art.js'); m18 = await mod.initMouth({ T, api, ex, geo, qual, note, errs, inject, U, SH, meshes, group, degraded: () => degraded }); m18Label = `\n${m18.label}`; }
    catch (e) {
      const msg = e && e.message ? e.message : String(e);
      m18 = null; document.body.dataset.m18 = 'fail'; document.body.dataset.m18Mode = 'A';
      window.__m18 = { ...(window.__m18 && typeof window.__m18 === 'object' ? { textures: window.__m18.textures, glb: window.__m18.glb } : {}), state: 'fail', mode: 'A', requested: true, errors: [msg], ms: performance.now() - t18 };
      if (q.get('land') === '20') { window.__m20 = { state: 'fail', on: false, requested: true, errors: [`M18 未啟用，M20 無從建立：${msg}`] }; document.body.dataset.m20 = 'fail'; document.body.dataset.m20Mode = 'off'; }
      note.push(`M18 林口對照 B 未啟用（維持 M17＝A）：${msg}`); m18Label = `\nM18 林口對照 B 未啟用（mouth=1 失敗，畫面是 M17＝A）：${msg}`;
      console.warn('[M18] B 版載入或建置失敗，維持 A', e);
      try { const tg = document.createElement('div'); tg.id = 'm18-ab'; tg.title = msg; tg.textContent = 'A｜M17（B 載入失敗）'; tg.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:15;padding:4px 10px;border-radius:8px;background:rgba(14,20,24,.82);color:#ffb4a8;font:600 12px/1.4 system-ui,"Noto Sans TC",sans-serif;pointer-events:none;'; document.body.append(tg); } catch (e2) { /* 標示失敗不影響 A */ }
    }
  }
  info.buildMs = performance.now() - t0; setState();
  if (errs.length) note.push(errs[0]);
  const stats = { ...S, quality: qual, ms: info.buildMs, geoMs: tGeo, cones: hid.length, visible, degraded: () => degraded };
  const label = `M17 自然樣段（石門→林口＋出林 ${Math.round(geo.S_END - geo.WL)} m｜q17=${qual}）：${S.meshes} 網格／${(S.tris / 1e3).toFixed(1)}k 面｜樹 ${S.trees}、葉簾 ${S.strands} 條｜碰撞 ${S.solids}｜替換遠景錐樹 ${hid.length}（鄰坡補樹 ${S.fill.trees}＋灌叢 ${S.fill.bushes}）｜河岸 ${S.bank.segs} 段淺水帶、樹 ${S.bank.trees}／灌叢 ${S.bank.bushes}／礫灘石 ${S.bank.rocks}、地表換色 ${bankRec.length} 頂點｜生成 ${info.buildMs.toFixed(0)} ms${m18Label}`;
  return { group, update, attach, drop, inside, stats, label, note, views: geo.views, tour: geo.tour, state: () => info.state };
}
