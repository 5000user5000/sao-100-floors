// AI-assisted（Claude Code）· 第 38 層 M20 林口大地形整合（&land=20）：把岩面、崖腳、草甸、河岸與林相做在「真正的地表」上，從山頂一路到谷底。
// 只在 &art=17&mouth=1（建議同時 &ridge=1）&land=20 由 m18-art.js 動態載入；沒帶 land=20 時本檔不下載，M17／M18／M19 完全照舊。沒有新素材：沿用 M18 的九張貼圖與 GLB 零件、M17 的兩張雜訊圖。
// 做法（全部可還原，卸除或關閉時回到 M19 的畫面）：
//   1. 地表著色：遠景地表 m3-terrain（18 m 格）與近景地表片 m8-near-terrain（4 m 格）在 M20 開啟時改掛同一套世界座標著色器 m20_surface——
//      坡度＋高程＋多尺度雜訊決定岩／碎石／土／草，岩面是三向投影的 M18 石灰岩貼圖（0.19／0.031／0.0053 三個尺度帶）＋層理色帶、節理線、寬侵蝕溝與細流痕；
//      草甸有鼠尾草綠／綠／金的大斑塊，河岸有濕岸、沙洲、礫灘。原頂點色（分區色＋暈渲）只當色相與明暗的參考，不再直接上色。
//   2. 遮罩圖 m20_mk（與 m3-terrain 同格點，RGBA8）：R＝崖腳堆積（上方有陡面）、G＝離河岸距離、B＝林冠（由實際樹位潑上去）、A＝高出河面的高度。
//      近景片、遠景地表、M17 地表覆層、M19／M20 浮雕都取同一張圖與同一個函式，所以交界沒有色差線。
//   3. M17 地表覆層（g1–g3）：B 材質換成 M20 版——岩與開闊草坡混入 m20_surface，覆層邊緣淡出時淡向 m20_surface（不再淡向舊頂點色）。
//   4. 幾何：M19 的六塊補丁留著（輪廓已實測不擋橋），但改掛 M20 浮雕材質（平滑法線＋同一套地表著色，顏色直接融進山體）；
//      另加三塊「只長在站不上去的陡面」的貼地浮雕（扶壁、層階、沖溝；林口 85 m 內也有），以及崖腳的 M18 零件（土石堆、碎石、半埋巨石、斷稜露頭、灌叢）。
//      M18 的 rk-cliff（零散深色峭壁板）、rk-far／pl-far（遠景黑團）在 M20 開啟時隱藏；rk-slope 改掛與地表同色的岩材質。
//   5. 林相：遠景示意錐樹（m3-trees）在 M20 開啟時不畫（count＝0，不動 visible 與矩陣），原位置改成闊葉／針葉混合的樹群（三級距離細節、九個區塊合批）。
//   6. 河面：在原水面上方加一條有流向的水面帶（河心深、岸邊淺、沙洲、漣漪高光、岸邊淡出）；原水面與 M17 淺水帶不動。
//   7. 收尾（近景與谷地）：M17／M18 的 solid 材質在 M20 開啟時換成同源的 M20 版（樹皮暖色＋補光、淺水帶漣漪）；實際樹位加盤根；小徑與出林山路兩側加草叢、野花、落葉與 M18 草蕨灌叢（岩壁腳偏灌叢）；
//      地表覆層的路緣改成不規則的草／落葉邊；林冠下的地表加葉隙光斑；河岸加林帶、谷地加成塊樹群；遠景樹位打散；崖面加大尺度暖金色變化與岩階植被；m3 的白色分區虛線與規劃線底帶在 M20 開啟時不畫。
// 不加碰撞、不動地形高度函式、路線、視點、天空、曝光、霧與量測；浮雕只長在坡度 ≥ 0.72（步行上限 0.7）的地方，離小徑越近越矮。
// 網址：land 已列入 m8-explore 的網址白名單（與 mouth、ridge 並列），本檔不碰 history。
import { city23 } from './m23-flag.js'; // M23：遠處樹群、河面、岩面浮雕全程保留（city=0 關閉）
const TAU = Math.PI * 2;
const TREE_MAX = 520000, RELIEF_MAX = 52000, FOOT_ROCK = 34000, FOOT_PLANT = 9000, VERGE_KIT = 60000, RIPARIAN = 90000; // VERGE_KIT＝路緣 M18 零件、RIPARIAN＝河岸與谷地樹群（都在 TREE_MAX 之外另計）
// r＝[a0, a1, b0, b1]（W1 林口座標）；H＝最大抬升；s0／s1＝起始坡度與漸入；bed＝層厚；rib／ribH＝扶壁寬與縱向連續長度；fe＝邊緣漸隱；dT／kT＝離小徑最小距離與每公尺可長高度
const RELIEF = [
  { id: 'hero', r: [-34, 262, -138, -14], cell: 1.7, share: 0.42, H: 13, s0: 0.72, s1: 0.5, bed: 5.2, rib: 11, ribH: 55, s: 46, fe: 9, dT: 4.5, kT: 0.6, k: 1.3 },
  { id: 'right', r: [-345, -70, 14, 380], cell: 3.4, share: 0.33, H: 16, s0: 0.72, s1: 0.55, bed: 7, rib: 17, ribH: 80, s: 70, fe: 14, dT: 7, kT: 0.5, k: 4.1 },
  { id: 'below', r: [-40, 300, -14, 190], cell: 2.8, share: 0.25, H: 9, s0: 0.75, s1: 0.5, bed: 4.5, rib: 12, ribH: 50, s: 40, fe: 10, dT: 6, kT: 0.3, k: 7.7 },
];
const FOOT = [[-30, 262, -136, -16, 5, 0], [-340, -72, 16, 376, 7, 50], [-36, 296, -12, 186, 6.5, 100]]; // 崖腳取樣範圍 [a0, a1, b0, b1, 格距, 亂數偏移]
const BRD = [[0.16, 0.31, 0.08], [0.23, 0.37, 0.1], [0.3, 0.4, 0.12], [0.2, 0.34, 0.14], [0.38, 0.4, 0.13], [0.27, 0.42, 0.16]], CON = [[0.08, 0.19, 0.1], [0.1, 0.22, 0.11], [0.13, 0.23, 0.1]];
const FLW = [[0.93, 0.93, 0.85], [0.96, 0.78, 0.15], [0.68, 0.54, 0.88]], LIT = [[0.42, 0.25, 0.09], [0.55, 0.36, 0.1], [0.3, 0.19, 0.09], [0.62, 0.5, 0.16]]; // 野花（白／黃／淡紫）、落葉

const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const ICO = (() => { const t = (1 + Math.sqrt(5)) / 2; return { v: [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unit), f: [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]] }; })();
const OCT = { v: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], f: [[2, 4, 0], [2, 0, 5], [2, 5, 1], [2, 1, 4], [3, 0, 4], [3, 5, 0], [3, 1, 5], [3, 4, 1]] };

// ---------------------------------------------------------------- 著色器片段（GLSL 字串內不放中文；所有 M20 著色器都含 m20_ 字樣，供錯誤處理辨識）
// m20_rock：石灰岩。bed＝微傾層理座標；s1／s2＝厚層與薄層色帶；jn／jf＝近／遠節理線；g0／g1／g2＝寬侵蝕溝、溝槽、細流痕（沿鉛直方向拉長，只在立面）；
//   rn／rm／rf＝M18 岩面貼圖的近、中、遠三個尺度帶（遠帶不隨距離淡出，遠山也有岩理）。grad＝法線擾動用的高度梯度（與 M18 同慣例）。
// m20_surface：整個地表。base＝原頂點色（只取色相、飽和度與暈渲明暗）；回傳反照率，並輸出法線梯度、粗糙度、岩面權重。
const FP20 = (lite) => `
uniform sampler2D m20_mk; uniform vec4 m20_mp;
vec4 m20_mask(vec3 wp) { return texture2D(m20_mk, wp.xz * m20_mp.x + m20_mp.y); }
vec3 m20_haze(vec3 c, float camD) { return mix(c, vec3(0.57, 0.65, 0.75), (1.0 - exp(-camD * 0.00011)) * m20_mp.z); }
vec3 m20_rock(vec3 wp, vec3 N, float camD, float wet, out vec3 grad, out float rgh) {
  vec3 tw = abs(N); tw *= tw; tw *= tw;
  float wx = tw.x / max(tw.x + tw.z, 0.0001);
  float tp = smoothstep(0.5, 0.8, tw.y / max(tw.x + tw.y + tw.z, 0.0001));
  float face = 1.0 - tp;
  float nk = 1.0 - smoothstep(55.0, 240.0, camD);
  float mk = 1.0 - smoothstep(350.0, 1600.0, camD);
  float fk = mix(0.1, 1.0, 1.0 - smoothstep(420.0, 860.0, camD));
  vec4 lo = texture2D(uNA, wp.xz * 0.0037 + wp.y * 0.0021 + 0.17);
  vec4 md = texture2D(uNA, wp.xz * 0.019 + wp.y * 0.011 + 0.37);
  vec2 wq = (md.rg - 0.5) * 0.3;
  float bed = wp.y + dot(wp.xz, vec2(0.11, -0.07)) + (md.b - 0.5) * 7.0 + (lo.b - 0.5) * 26.0;
  vec4 s1 = texture2D(uNA, vec2(bed * 0.0127, bed * 0.0031 + 0.61));
  vec4 s2 = texture2D(uNA, vec2(bed * 0.087 + 0.2, bed * 0.019 + 0.13));
  vec3 col = mix(vec3(0.78, 0.74, 0.63), vec3(0.74, 0.59, 0.36), smoothstep(0.36, 0.70, s1.a) * 0.85 * mix(0.3, 1.0, fk));
  col = mix(col, vec3(0.57, 0.57, 0.55), smoothstep(0.50, 0.78, lo.a) * 0.6);
  col = mix(col, vec3(0.69, 0.56, 0.40), smoothstep(0.56, 0.80, lo.b) * 0.4);
  col *= 0.86 + 0.28 * mix(lo.g, mix(s1.b, s2.b, mk), fk);
  vec4 hu = texture2D(uNA, wp.xz * 0.00083 + wp.y * 0.0013 + lo.rg * 0.05 + 0.52);
  float gold = smoothstep(0.42, 0.72, hu.b + (lo.a - 0.5) * 0.3);
  col = mix(col, col * vec3(1.16, 0.94, 0.62) + vec3(0.05, 0.02, 0.0), gold * 0.6);
  col = mix(col, col * vec3(0.80, 0.84, 0.90), smoothstep(0.55, 0.82, hu.a) * (1.0 - gold) * 0.5);
  float jn = smoothstep(0.84, 0.97, abs(fract(bed * 0.21 + (md.a - 0.5) * 0.9) - 0.5) * 2.0) * (0.3 + 0.7 * nk) * mk * fk;
  float jf = smoothstep(0.80, 0.96, abs(fract(bed * 0.047 + (lo.a - 0.5) * 0.6) - 0.5) * 2.0) * fk;
  col *= 1.0 - 0.34 * jn - 0.22 * jf;
  vec2 cz = wp.xy; vec2 cx = wp.zy;
  float g0 = mix(texture2D(uNA, cz * vec2(0.0061, 0.0011) + 0.8).b, texture2D(uNA, cx * vec2(0.0061, 0.0011) + 0.8).b, wx);
  float g1 = mix(texture2D(uNA, cz * vec2(0.029, 0.0047) + 0.5).a, texture2D(uNA, cx * vec2(0.029, 0.0047) + 0.5).a, wx);
  float g2 = mix(texture2D(uNA, cz * vec2(0.17, 0.023) + wq).b, texture2D(uNA, cx * vec2(0.17, 0.023) + wq).b, wx);
  float gr0 = smoothstep(0.70, 0.95, 1.0 - abs(2.0 * g0 - 1.0));
  float gr1 = smoothstep(0.78, 0.97, 1.0 - abs(2.0 * g1 - 1.0));
  col *= 1.0 - face * (0.20 * gr0 + 0.24 * gr1 * (0.4 + 0.6 * mk));
  col *= 1.0 - face * 0.20 * smoothstep(0.55, 0.82, g2) * (0.35 + 0.65 * wet) * mk;
  col = mix(col, vec3(0.80, 0.77, 0.68), face * smoothstep(0.60, 0.86, 1.0 - g2) * 0.22 * mk);
  vec2 uz = wp.xy * 0.19 + wq; vec2 ux = wp.zy * 0.19 + wq; vec2 uy = wp.xz * 0.19 + wq;
  vec2 mz = wp.xy * 0.031 + 0.3 + (lo.gr - 0.5) * 0.05; vec2 mx = wp.zy * 0.031 + 0.3 + (lo.gr - 0.5) * 0.05;
  vec2 fz = wp.xy * 0.0053 + 0.7 + (lo.rg - 0.5) * 0.12; vec2 fx = wp.zy * 0.0053 + 0.7 + (lo.rg - 0.5) * 0.12;
  vec3 rn = m18_rel(mix(mix(texture2D(m18_rD, uz).rgb, texture2D(m18_rD, ux).rgb, wx), texture2D(m18_rD, uy).rgb, tp), m18_avR);
  vec3 rm = m18_rel(mix(texture2D(m18_rD, mz).rgb, texture2D(m18_rD, mx).rgb, wx), m18_avR);
  vec3 rf = m18_rel(mix(texture2D(m18_rD, fz).rgb, texture2D(m18_rD, fx).rgb, wx), m18_avR);
  col *= mix(vec3(1.0), rn, 0.8 * nk) * mix(vec3(1.0), rm, 0.5 * mk * mix(0.3, 1.0, fk)) * mix(vec3(1.0), rf, 0.42 * (0.4 + 0.6 * hu.r) * mix(0.3, 1.0, fk));
  { float fr20 = 1.0 - fk; float l20 = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(col, mix(vec3(l20), col, 1.2) * vec3(0.96, 0.93, 0.87), fr20); }
  col = mix(col, vec3(0.30, 0.24, 0.15) * (0.7 + 0.6 * md.b), tp * smoothstep(0.42, 0.66, md.a) * 0.55);
  col = mix(col, vec3(0.17, 0.25, 0.08) * (0.7 + 0.6 * s2.a), tp * smoothstep(0.46, 0.70, md.b + wet * 0.2) * 0.6);
  float lg = smoothstep(0.30, 0.62, N.y + (md.b - 0.5) * 0.5 + (lo.b - 0.5) * 0.3);
  float vg = max(lg * smoothstep(0.40, 0.62, hu.g * 0.5 + md.a * 0.5 + wet * 0.2), max(face * gr0 * smoothstep(0.45, 0.70, lo.b + wet * 0.3) * 0.7, jf * smoothstep(0.50, 0.72, hu.g + wet * 0.3) * 0.6));
  col = mix(col, mix(vec3(0.13, 0.22, 0.07), vec3(0.27, 0.33, 0.12), s2.a) * (0.75 + 0.5 * md.b), vg * 0.7);
  grad = vec3(0.0, (0.5 * jn + 0.4 * jf) * face, 0.0); rgh = 0.9;
${lite ? '' : `  vec3 na = texture2D(m18_rN, uz).xyz * 2.0 - 1.0; vec3 nb = texture2D(m18_rN, ux).xyz * 2.0 - 1.0; vec3 nc = texture2D(m18_rN, uy).xyz * 2.0 - 1.0;
  grad += mix(mix(vec3(-na.x, -na.y, 0.0), vec3(0.0, -nb.y, -nb.x), wx), vec3(-nc.x, 0.0, -nc.y), tp) * (1.3 * nk);
  vec3 ma = texture2D(m18_rN, mz).xyz * 2.0 - 1.0; vec3 mb = texture2D(m18_rN, mx).xyz * 2.0 - 1.0;
  grad += mix(vec3(-ma.x, -ma.y, 0.0), vec3(0.0, -mb.y, -mb.x), wx) * (1.2 * mk * face);
  vec3 fa = texture2D(m18_rN, fz).xyz * 2.0 - 1.0; vec3 fb = texture2D(m18_rN, fx).xyz * 2.0 - 1.0;
  grad += mix(vec3(-fa.x, -fa.y, 0.0), vec3(0.0, -fb.y, -fb.x), wx) * (0.9 * face * mix(0.3, 1.0, fk));
  rgh = mix(0.9, clamp(mix(texture2D(m18_rR, uz).g, texture2D(m18_rR, ux).g, wx), 0.55, 1.0), nk);`}
  return col;
}
vec3 m20_surface(vec3 wp, vec3 N, vec3 base, float camD, out vec3 grad, out float rgh, out float rockW) {
  vec4 mk = m20_mask(wp);
  vec2 p = wp.xz;
  vec4 n0 = texture2D(uNA, p * 0.0017 + 0.21);
  vec4 n1 = texture2D(uNA, vec2(p.y, -p.x) * 0.0071 + 0.63);
  vec4 n2 = texture2D(uNA, p * 0.037 + n1.rg * 0.06);
  vec4 n3 = texture2D(uNA, p * 0.23 + 0.41);
  float fine = 1.0 - smoothstep(40.0, 220.0, camD);
  float lumB = max(dot(base, vec3(0.2126, 0.7152, 0.0722)), 0.02);
  float bmx = max(base.r, max(base.g, base.b)); float bmn = min(base.r, min(base.g, base.b));
  float sat = (bmx - bmn) / max(bmx, 0.02);
  float warmZ = smoothstep(-0.05, 0.22, (base.r - base.g) / lumB);
  float shd = mix(1.0, clamp(lumB / 0.24, 0.6, 1.3), 0.45);
  float elev = smoothstep(120.0, 520.0, wp.y);
  float rk = (1.0 - N.y) + (n2.b - 0.5) * 0.16 + (n1.a - 0.5) * 0.10 + elev * 0.05 + (1.0 - smoothstep(0.55, 0.75, sat)) * 0.07 - mk.b * 0.03;
  rockW = smoothstep(0.17, 0.31, rk);
  vec3 rg; float rr;
  vec3 rock = m20_rock(wp, N, camD, max(mk.g * 0.6, mk.b * 0.5), rg, rr);
  vec3 relG = m18_rel(texture2D(m18_gD, p * 0.31 + n2.rg * 0.1).rgb, m18_avG);
  vec3 relA = m18_rel(texture2D(m18_aD, p * 0.27 + n2.gr * 0.1).rgb, m18_avA);
  vec3 relF = m18_rel(texture2D(m18_aD, vec2(-p.y, p.x) * 0.043 + 0.13).rgb, m18_avA);
  vec3 scree = mix(vec3(0.50, 0.46, 0.39), vec3(0.72, 0.68, 0.58), n3.a * 0.6 + n2.b * 0.4) * mix(vec3(1.0), relG, 0.7 * fine);
  float scr = mk.r * smoothstep(0.30, 0.62, n2.a * 0.7 + mk.r * 0.45 + (n3.b - 0.5) * 0.25);
  float grv = max(scr, smoothstep(0.10, 0.19, rk) * smoothstep(0.42, 0.66, n2.a + (n3.a - 0.5) * 0.3) * 0.7) * (1.0 - rockW);
  vec3 grs = mix(vec3(0.17, 0.31, 0.09), vec3(0.33, 0.43, 0.14), n1.b);
  grs = mix(grs, vec3(0.36, 0.42, 0.25), smoothstep(0.46, 0.70, n0.a + (n2.b - 0.5) * 0.2) * 0.6);
  grs = mix(grs, vec3(0.55, 0.48, 0.19), smoothstep(0.50, 0.72, n0.b * 0.55 + n1.a * 0.45 + warmZ * 0.22 + (n2.a - 0.5) * 0.14) * (0.5 + 0.4 * warmZ));
  grs = mix(grs, base * (dot(grs, vec3(0.2126, 0.7152, 0.0722)) / lumB), 0.3);
  grs = mix(grs, vec3(0.45, 0.41, 0.22), elev * 0.45);
  float lush = smoothstep(0.30, 0.85, mk.g + (n1.b - 0.5) * 0.3);
  grs = mix(grs, vec3(0.15, 0.33, 0.085) * (0.85 + 0.3 * n2.b), lush * 0.5);
  float gv = smoothstep(0.48, 0.66, n0.r * 0.5 + n1.g * 0.5 + mk.g * 0.22);
  grs = mix(grs, vec3(0.085, 0.19, 0.06) * (0.8 + 0.5 * n2.a), gv * (0.35 + 0.4 * lush) * (1.0 - elev));
  grs = mix(grs, grs * vec3(0.78, 0.86, 0.70), smoothstep(0.50, 0.70, n1.r) * 0.5);
  grs *= mix(vec3(1.0), min(mix(relF, relA, fine), vec3(1.35)), 0.55);
  grs *= 0.86 + 0.28 * mix(n2.b, n3.b, fine);
  grs = mix(grs, vec3(0.075, 0.14, 0.055) * (0.8 + 0.4 * n2.a), smoothstep(0.25, 0.75, mk.b + (n2.b - 0.5) * 0.25) * 0.8);
  vec3 soil = mix(vec3(0.30, 0.23, 0.15), vec3(0.42, 0.34, 0.23), n2.b) * mix(vec3(1.0), relG, 0.6 * fine);
  float soilW = smoothstep(0.07, 0.16, rk) * smoothstep(0.50, 0.72, n2.b * 0.6 + n3.a * 0.4) * 0.6 * (1.0 - mk.b);
  vec3 col = mix(grs, soil, soilW);
  float hv = mk.a * 24.0 + (n2.a - 0.5) * 2.6 + (n3.b - 0.5) * 0.9 + (n1.a - 0.5) * 2.4;
  float sandW = (1.0 - smoothstep(1.1, 3.6, hv)) * smoothstep(0.50, 0.80, mk.g) * (1.0 - rockW) * (1.0 - 0.75 * smoothstep(0.50, 0.66, n1.b * 0.6 + n2.b * 0.4));
  vec3 sand = mix(vec3(0.60, 0.53, 0.38), vec3(0.75, 0.69, 0.53), n2.b);
  sand = mix(sand, vec3(0.50, 0.49, 0.45) * (0.75 + 0.5 * n3.a), smoothstep(0.52, 0.74, n1.a * 0.5 + n2.a * 0.5));
  float wetS = 1.0 - smoothstep(0.15, 1.5, hv);
  sand *= mix(1.0, 0.60, wetS);
  col = mix(col, sand, sandW);
  col = mix(col, scree, grv);
  col = mix(col, rock, rockW);
  col *= shd;
  vec3 gg = vec3(n2.r - 0.5, 0.0, n2.g - 0.5) * (0.55 * (1.0 - smoothstep(700.0, 3200.0, camD))) + vec3(n3.r - 0.5, 0.0, n3.g - 0.5) * (0.9 * fine);
  grad = mix(gg, rg, rockW);
  rgh = mix(mix(0.95, 0.5, sandW * wetS), rr, rockW);
  return m20_haze(col, camD);
}
float m20_dapple(vec3 wp, float camD, float rw) {
  float cn = smoothstep(0.18, 0.70, m20_mask(wp).b) * (1.0 - smoothstep(140.0, 480.0, camD)) * (1.0 - 0.5 * rw);
  return mix(1.0, mix(0.62, 1.14, m17Shade(wp, 0.75)), cn);
}
`;
// M21 第十四步（只在 road=21）：地表材質全程保留後，遠景會一路看到城門，所以把「遠處的花」收掉。改的都是同一份函式，近景片、遠景地表、浮雕、覆層一起換，交界不會有色差。
//   n2／relF 在幾十公尺外就看得出 23–27 m 一格的重複：60–380 m 漸變成 88 m 的旋轉大色塊；岩面節理與中尺度裂紋 120–420 m 漸弱，遠山只剩層理、色帶與侵蝕溝；
//   離林口 420 m 以外的草色帶一點暖金，和 m21-grass 的路邊草坡接得上（林口與 A 石台腳下的草色不變）。
// far＝只給遠景地表網格用（近景片蓋住鏡頭周圍 232 m）：只在 240 m 內才有作用的貼圖直接拿掉，畫面相同；mini＝低畫質再省中尺度岩理與細流痕。
const FP21 = (src, far, mini) => {
  const R = [
    ['  float fk = mix(0.1, 1.0, 1.0 - smoothstep(420.0, 860.0, camD));\n', '  float fk = mix(0.1, 1.0, 1.0 - smoothstep(420.0, 860.0, camD));\n  float jq = (1.0 - 0.7 * smoothstep(120.0, 420.0, camD)) * (1.0 - 0.45 * smoothstep(650.0, 950.0, distance(wp.xz, m20_k21)));\n'],
    ['grad = vec3(0.0, (0.5 * jn + 0.4 * jf) * face, 0.0);', 'grad = vec3(0.0, (0.5 * jn + 0.4 * jf) * jq * face, 0.0);'], // 主城一側的山丘（離林口 650 m 外）再淡一點：黑色節理線不搶城牆的輪廓
    ['  float grv = max(', '  float grv = (1.0 - 0.65 * k21) * max('], // 山腳碎石帶沿 18 m 格邊會排成鋸齒，遠處收掉

    ['col *= 1.0 - 0.34 * jn - 0.22 * jf;', 'col *= 1.0 - (0.34 * jn + 0.22 * jf) * jq;'],
    ['mix(vec3(1.0), rm, 0.5 * mk * mix(0.3, 1.0, fk))', 'mix(vec3(1.0), rm, 0.5 * jq * mk * mix(0.3, 1.0, fk))'],
    ['  rockW = smoothstep(0.17, 0.31, rk);\n', '  rockW = smoothstep(0.17, 0.31, rk);\n  float k21 = smoothstep(60.0, 380.0, camD);\n  n2 = mix(n2, texture2D(uNA, vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6) * 0.0113 + 0.37), 0.85 * k21);\n  float w21 = smoothstep(420.0, 760.0, distance(p, m20_k21));\n'],
    ['  grs *= mix(vec3(1.0), min(mix(relF, relA, fine), vec3(1.35)), 0.55);\n', '  grs = mix(grs, mix(vec3(0.200, 0.300, 0.070), vec3(0.450, 0.405, 0.115), smoothstep(0.34, 0.68, n1.b * 0.55 + n0.b * 0.45)), 0.8 * w21 * (1.0 - 0.5 * lush));\n  grs *= mix(vec3(1.0), min(mix(relF, relA, fine), vec3(1.35)), 0.55 * (1.0 - 0.75 * k21));\n'],
    ['uniform vec4 m20_mp;\n', 'uniform vec4 m20_mp; uniform vec2 m20_k21;\n'],
  ];
  if (src.includes('(1.2 * mk * face)')) R.push(['(1.2 * mk * face)', '(1.2 * jq * mk * face)']);
  if (far) R.push([/vec3 rn = m18_rel\(.*\);\n/, 'vec3 rn = vec3(1.0);\n'], [/vec3 relG = m18_rel\(.*\);\n/, 'vec3 relG = vec3(1.0);\n'], [/vec3 relA = m18_rel\(.*\);\n/, 'vec3 relA = vec3(1.0);\n']);
  if (far && src.includes('vec3 na = ')) R.push([/ {2}vec3 na = [^\n]*\n[^\n]*\n/, ''], [/rgh = mix\(0\.9, clamp\([^\n]*;/, 'rgh = 0.9;']);
  if (far && mini) R.push([/vec3 rm = m18_rel\(.*\);\n/, 'vec3 rm = vec3(1.0);\n'], [/float g2 = mix\(.*\);\n/, 'float g2 = 0.5;\n']);
  return R.reduce((s, [a, b]) => { const t = s.replace(a, b); if (t === s) throw new Error(`M21 地表接點對不上：${String(a).slice(0, 60)}`); return t; }, src);
};
const NRM = 'normal = normalize((viewMatrix * vec4(m17N, 0.0)).xyz);', RGH = 'roughnessFactor = m17R;';
const SURF_MAP = (nrm) => `
float camD = length(vViewPosition);
vec3 gN = normalize(${nrm});
vec3 g20; float r20; float rw20;
diffuseColor.rgb = m20_surface(vWp, gN, m20_b, camD, g20, r20, rw20) * vec3(1.07, 1.0, 0.90);
diffuseColor.rgb *= m20_dapple(vWp, camD, rw20);
vec3 m17N = m17Bend(gN, g20, 1.0);
float m17R = r20;
`;
// M17 地表覆層：插在 M18 的 GROUND_COL 之後（k18、rockW、trailW、wornW、opn 都已存在）
const G20_COL = `
vec3 g20; float r20; float rw20;
vec3 s20 = m20_surface(vWp, gN, vB, camD, g20, r20, rw20);
float w20 = k18 * (1.0 - trailW) * max(max(rockW, rw20), 0.3 * opn * (1.0 - wornW));
colG = mix(colG, s20, w20);
float e20 = pd * (1.0 + (a2.b - 0.5) * 1.1 + (a3.a - 0.5) * 0.7) + (b2.b - 0.5) * 0.4;
float mg20 = smoothstep(hw * 0.30, hw * 1.05, e20) * (1.0 - smoothstep(hw * 1.5, hw * 3.4, e20));
vec3 tf20 = mix(zGrass * 1.05, vec3(0.19, 0.31, 0.085), 0.45) * (0.68 + 0.64 * b1.b);
tf20 = mix(tf20, zLitter * 1.2, smoothstep(0.50, 0.72, b1.a + frs * 0.3 - 0.12));
colG = mix(colG, tf20, mg20 * smoothstep(0.30, 0.58, a1.b * 0.45 + b2.a * 0.55) * 0.8 * (1.0 - rockW));
`;
const G20_NRM = `
m17N = m17Bend(m17N, g20, 0.6 * w20);
m17R = mix(m17R, r20, w20);
`;
const G_FADE = 'diffuseColor.rgb = mix(vB, colG, kb);', G_FADE20 = 'diffuseColor.rgb = mix(s20 * vec3(1.07, 1.0, 0.90) * m20_dapple(vWp, camD, rw20), colG, kb);';
// M17／M18 的 solid 材質（樹幹枝、岩、淺水帶）：取代原本的林蔭那一行——樹皮加暖色增益與一點補光（原本林下近黑），淺水帶加漣漪與深淺斑
const SOL20 = `
float m20_bk = (1.0 - isW) * (1.0 - step(0.5, vK.x));
diffuseColor.rgb *= mix(m17Lit(max(m17Shade(vWp, dM.g), max(0.55 * smoothstep(6.0, 12.0, vK.y), 0.45 * m20_bk))), vec3(1.0), isW);
{ vec4 m20_q = texture2D(uNA, vec2(vWp.x + vWp.z, vWp.y * 0.16) * 0.9);
  diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.55, 1.38, 1.15), vec3(2.3, 1.85, 1.3), m20_q.b), m20_bk * (1.0 - mossW));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.26, 0.23, 0.19) * m20_bk; }
if (isW > 0.5) {
  vec4 m20_w1 = texture2D(uNA, vWp.xz * 0.097 + vec2(uT * 0.016, -uT * 0.027));
  vec4 m20_w2 = texture2D(uNA, vWp.xz * 0.41 - vec2(uT * 0.05, uT * 0.085) + m20_w1.rg * 0.08);
  float m20_rp = smoothstep(0.56, 0.80, m20_w2.b * 0.6 + m20_w1.a * 0.4);
  float m20_pl = smoothstep(0.40, 0.66, texture2D(uNA, vWp.xz * 0.023 + 0.3).a);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.78, 0.80), m20_pl * 0.7) + vec3(0.42, 0.50, 0.50) * m20_rp * 0.2;
  m17N = m17Bend(gN, vec3(m20_w1.r + m20_w2.r - 1.0, 0.0, m20_w1.g + m20_w2.g - 1.0) * 0.4, 1.0);
  m17R = mix(0.22, 0.42, m20_rp);
}
`;
// M18 零件岩（崖腳堆積、rk-slope）：底色與地表岩面同一個 m20_rock；aC＝[凹處, 苔, 積土]、aT＝色偏
const ROCK20 = (lite) => ({
  vp: 'attribute vec3 aC; attribute vec4 aT; varying vec3 m20_vc; varying vec4 m20_vt;', vb: 'm20_vc = aC; m20_vt = aT;', fp: 'varying vec3 m20_vc; varying vec4 m20_vt;',
  map: `
vec4 dM = m17Data(vWp);
float camD = length(vViewPosition);
vec3 gN = normalize(vWn);
vec3 g20; float r20;
vec3 c20 = m20_rock(vWp, gN, camD, dM.a, g20, r20) * m20_vt.rgb * mix(0.55, 1.0, m20_vc.r);
vec4 nz20 = texture2D(uNA, vWp.xz * 0.047 + vWp.y * 0.031);
float di20 = smoothstep(0.35, 0.75, m20_vc.b + (nz20.b - 0.5) * 0.3);
c20 = mix(c20, mix(vec3(0.30, 0.23, 0.15), vec3(0.42, 0.34, 0.23), nz20.a), di20 * 0.85);
float mo20 = smoothstep(0.4, 0.75, m20_vc.g * (0.55 + 0.6 * dM.a) + (nz20.a - 0.5) * 0.5) * (1.0 - di20 * 0.6);
c20 = mix(c20, mix(vec3(0.24, 0.30, 0.10), vec3(0.13, 0.20, 0.06), dM.a), mo20 * 0.8);
diffuseColor.rgb = m20_haze(c20, camD);
vec3 m17N = m17Bend(gN, g20, ${lite ? '0.0' : '1.0'});
float m17R = mix(r20, 0.95, max(di20, mo20));
`,
  col: 'diffuseColor.rgb *= m17Lit(max(m17Shade(vWp, dM.g), 0.5));', nrm: NRM, rough: RGH,
});
// 樹群：aC＝葉／樹皮色，aS＝風動幅度（公尺；只有近級有值）。法線用自備的球面法線（不受雙面繞向影響）
const TREE20 = {
  vp: 'attribute vec3 aC; attribute float aS; varying vec3 m20_c; varying float m20_s;', fp: 'varying vec3 m20_c; varying float m20_s;',
  vb: `
float t20 = uT * 1.2 + m17w.x * 0.071 + m17w.z * 0.053;
m17w.xz += uWind.xy * ((sin(t20) + 0.4 * sin(t20 * 2.3 + 1.7)) * aS * uWind.z);
m20_c = aC; m20_s = aS;
`,
  map: `
float camD = length(vViewPosition);
vec4 nz20 = texture2D(uNA, vWp.xz * 0.31 + vWp.y * 0.23);
vec4 nw20 = texture2D(uNA, vWp.xz * 0.043 + vWp.y * 0.031);
float nr20 = 1.0 - smoothstep(60.0, 400.0, camD);
vec3 c20 = m20_c * (0.80 + 0.40 * mix(nw20.b, nz20.b, nr20)) * (1.0 + 0.3 * (nz20.a - 0.5) * nr20);
diffuseColor.rgb = mix(c20, vec3(0.57, 0.65, 0.75), (1.0 - exp(-camD * 0.00011)) * 0.5) * vec3(1.07, 1.0, 0.90);
`,
  nrm0: 'normal = normalize((viewMatrix * vec4(normalize(vWn), 0.0)).xyz);',
  emis: '{ vec3 vd20 = normalize(vWp - cameraPosition); float bk20 = pow(max(dot(vd20, uSun), 0.0), 2.0); totalEmissiveRadiance += diffuseColor.rgb * vec3(0.66, 0.74, 0.30) * (0.08 + 0.28 * bk20) * step(0.0001, m20_c.g - m20_c.r); totalEmissiveRadiance += diffuseColor.rgb * vec3(0.24, 0.21, 0.17) * step(m20_c.g, m20_c.r); }',
};
// M14 下山道林帶樹冠（m14-bt-paint-cast）的 M20 版：世界座標葉色（鼠尾草綠／綠／金綠）＋葉斑，樹冠底補環境光；不用貼圖，只認偏綠的頂點色（樹幹不動）
const CROWN20 = {
  fp: `varying vec3 m20_pw; float m20_lf; float m20_up;
float m20_h(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float m20_n(vec3 x) { vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(m20_h(i), m20_h(i + vec3(1.0, 0.0, 0.0)), f.x), mix(m20_h(i + vec3(0.0, 1.0, 0.0)), m20_h(i + vec3(1.0, 1.0, 0.0)), f.x), f.y), mix(mix(m20_h(i + vec3(0.0, 0.0, 1.0)), m20_h(i + vec3(1.0, 0.0, 1.0)), f.x), mix(m20_h(i + vec3(0.0, 1.0, 1.0)), m20_h(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }
`,
  col: `
{ m20_lf = smoothstep(1.0, 1.1, diffuseColor.g / max(diffuseColor.r, 0.003));
  vec3 fn20 = cross(dFdx(m20_pw), dFdy(m20_pw)) + vec3(0.0, 1e-7, 0.0); fn20 = normalize(fn20); if (dot(fn20, cameraPosition - m20_pw) < 0.0) fn20 = -fn20;
  m20_up = fn20.y * 0.5 + 0.5;
  float fine20 = 1.0 - smoothstep(60.0, 260.0, distance(cameraPosition, m20_pw));
  float big20 = m20_n(m20_pw * 0.11 + 3.0); float cl20 = m20_n(m20_pw * 0.55 + 7.0);
  float lf20 = m20_n(m20_pw * 3.1) * 0.6 + m20_n(m20_pw * 7.3 + 1.7) * 0.4;
  vec3 tint20 = mix(vec3(0.33, 0.40, 0.21), vec3(0.28, 0.43, 0.12), smoothstep(0.3, 0.7, big20));
  tint20 = mix(tint20, vec3(0.50, 0.50, 0.15), smoothstep(0.5, 0.8, cl20 * 0.6 + big20 * 0.4) * 0.7);
  vec3 leaf20 = mix(diffuseColor.rgb, tint20, 0.55) * (0.74 + 0.52 * mix(cl20, lf20, 0.25 + 0.5 * fine20));
  leaf20 *= 1.0 - 0.34 * fine20 * smoothstep(0.60, 0.80, lf20);
  leaf20 += tint20 * 0.22 * fine20 * m20_up * smoothstep(0.58, 0.82, 1.0 - lf20);
  leaf20 = mix(leaf20, leaf20 * vec3(1.18, 1.10, 0.78), m20_up * m20_up * 0.6);
  diffuseColor.rgb = mix(diffuseColor.rgb, max(leaf20, tint20 * 0.32), m20_lf); }
`,
  emis: '\ntotalEmissiveRadiance += diffuseColor.rgb * mix(vec3(0.40, 0.46, 0.30), vec3(0.12, 0.13, 0.08), m20_up) * m20_lf;\n',
};
// 河面帶：aR＝[橫向公尺, 沿流向里程, 半寬]，aK＝原水面色（岸邊接回原色）
const WATER20 = {
  vp: 'attribute vec3 aR; attribute vec3 aK; varying vec3 m20_r; varying vec3 m20_k;', vb: 'm20_r = aR; m20_k = aK;', fp: 'varying vec3 m20_r; varying vec3 m20_k;',
  map: `
float camD = length(vViewPosition);
float hw20 = max(m20_r.z, 1.0);
float u20 = abs(m20_r.x) / hw20;
vec2 fl20 = m20_r.xy;
vec4 wa20 = texture2D(uNA, fl20 * vec2(0.027, 0.0093) - vec2(0.0, uT * 0.017));
vec4 wb20 = texture2D(uNA, fl20 * vec2(0.109, 0.043) - vec2(uT * 0.003, uT * 0.046) + 0.37);
vec4 wc20 = texture2D(uNA, fl20 * vec2(0.43, 0.17) - vec2(0.0, uT * 0.12) + wa20.rg * 0.07);
float dp20 = smoothstep(0.05, 0.85, clamp(1.0 - u20 * u20 + (wa20.a - 0.5) * 0.55, 0.0, 1.0));
vec3 c20 = mix(mix(m20_k, vec3(0.20, 0.44, 0.40), 0.5), m20_k * vec3(0.50, 0.70, 0.88), dp20);
float bar20 = smoothstep(0.60, 0.80, wa20.b + (1.0 - dp20) * 0.22) * (1.0 - dp20);
c20 = mix(c20, vec3(0.40, 0.47, 0.37), bar20 * 0.55);
float nr20 = 1.0 - 0.75 * smoothstep(200.0, 1600.0, camD);
float rif20 = smoothstep(0.58, 0.82, wc20.b * 0.6 + wb20.a * 0.4) * (0.2 + 0.8 * (1.0 - dp20)) * nr20;
c20 += vec3(0.50, 0.58, 0.58) * rif20 * 0.3;
float fr20 = pow(1.0 - clamp(normalize(cameraPosition - vWp).y, 0.0, 1.0), 4.0);
c20 = mix(c20, vec3(0.46, 0.60, 0.74), fr20 * 0.5);
diffuseColor.rgb = mix(c20, vec3(0.57, 0.65, 0.75), (1.0 - exp(-camD * 0.00011)) * 0.5);
float eg20 = (wa20.g - 0.5) * 0.5 + (texture2D(uNA, fl20 * vec2(0.011, 0.0031) + 0.6).b - 0.5) * 0.7;
diffuseColor.a = 1.0 - smoothstep(0.80, 1.0 + 6.0 / hw20, u20 + (wb20.b - 0.5) * 0.10 + eg20 * (4.0 / hw20 + 0.12));
vec3 m17N = m17Bend(vec3(0.0, 1.0, 0.0), vec3(wb20.r + wc20.r - 1.0, 0.0, wb20.g + wc20.g - 1.0) * (0.45 * nr20), 1.0);
float m17R = mix(0.16, 0.34, rif20);
`,
  nrm: NRM, rough: RGH,
};

export async function initLand(c) {
  const { T, api, W1, M8, geo, qual, note, U18, sh18, mats, kit, swap, group, meshes, own, m17, ground, gY, eyeC, eyeD, PLANT, base, repaint } = c, t0 = performance.now();
  const { fromW, toW, rnd, fbm, ss, clamp, lerp } = W1, lite = qual === 'low', QD = qual === 'high' ? 1 : qual === 'mid' ? 0.7 : 0.45, R = W1.R, WF = W1.W, KEEP = !!(api.M21 && api.M21.ON) && new URLSearchParams(location.search).get('grass') !== '0';
  const info = { state: 'loading', on: false, requested: true, quality: qual, base, tris: 0, meshes: 0, parts: {}, hidden: [], swapped: [], mask: null, buildMs: 0, switches: 0, errors: [], url: 'land=20' };
  window.__m20 = info; document.body.dataset.m20 = 'loading'; document.body.dataset.m20Mode = 'off';
  let tick = performance.now();
  const breathe = async () => { if (performance.now() - tick > 9) { await new Promise((r) => setTimeout(r, 0)); tick = performance.now(); } };
  const made = []; // 本檔建立的幾何（建置中途失敗時釋放）
  try {
    // ---------------------------------------------------------------- 遮罩圖：與 m3-terrain 同格點
    const TR = api.terrain, tm = TR && TR.mesh;
    if (!tm || !tm.isMesh || !tm.geometry || !tm.geometry.getAttribute('color') || !(TR.N > 8) || typeof TR.gridY !== 'function') throw new Error('找不到遠景地表（m3-terrain）或其頂點色');
    const GN = TR.N, cell = TR.cell, MW = GN + 1, MH = new Float32Array(MW * MW), MS = new Float32Array(MW * MW), MR = new Float32Array(MW * MW), MB = new Float32Array(MW * MW), MK = new Uint8Array(MW * MW * 4), tMask = performance.now();
    for (let j = 0; j < MW; j++) { const n = R - j * cell; for (let i = 0; i < MW; i++) { const v = TR.gridY(-R + i * cell, n); MH[j * MW + i] = v === v ? v : 0; } await breathe(); }
    const hAt = (i, j) => MH[clamp(j, 0, GN) * MW + clamp(i, 0, GN)];
    for (let j = 0; j < MW; j++) for (let i = 0; i < MW; i++) MS[j * MW + i] = Math.hypot(hAt(i + 1, j) - hAt(i - 1, j), hAt(i, j - 1) - hAt(i, j + 1)) / (2 * cell);
    const RV = W1.RIVER, rb = [1e9, -1e9, 1e9, -1e9];
    for (const p of RV.pts) { rb[0] = Math.min(rb[0], p[0]); rb[1] = Math.max(rb[1], p[0]); rb[2] = Math.min(rb[2], p[1]); rb[3] = Math.max(rb[3], p[1]); }
    for (let j = 0; j < MW; j++) {
      const n = R - j * cell;
      for (let i = 0; i < MW; i++) {
        const k = j * MW + i, x = -R + i * cell;
        let ci = i, cj = j, best = 0; // 往上坡走四格，記下途中最陡的坡：上方有陡面＝崖腳
        for (let s = 1; s <= 4; s++) {
          let bi = ci, bj = cj, bh = hAt(ci, cj);
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = ci + di, jj = cj + dj; if (ii < 0 || jj < 0 || ii > GN || jj > GN) continue; const h = MH[jj * MW + ii]; if (h > bh) { bh = h; bi = ii; bj = jj; } }
          if (bi === ci && bj === cj) break;
          ci = bi; cj = bj; best = Math.max(best, MS[cj * MW + ci] * (1 - 0.12 * s));
        }
        MR[k] = ss((best - 0.62) / 0.6) * (1 - ss((MS[k] - 0.55) / 0.45));
        if (KEEP) MR[k] *= lerp(1, 0.3, ss((Math.hypot(x - eyeC[0], n - eyeC[1]) - 330) / 160)); // 一格 18 m 看四格遠，離開林口後會把整條山腳都當碎石、畫成一圈白邊：只留三成
        let g = 0, a = 1;
        if (x > rb[0] - 420 && x < rb[1] + 420 && n > rb[2] - 420 && n < rb[3] + 420) {
          const q = RV.query(x, n, 420);
          if (q) { g = 1 - clamp(Math.max(0, q.d - RV.at(q, 3)) / 180, 0, 1); a = clamp((MH[k] - (RV.at(q, 2) + 0.8)) / 24, 0, 1); }
        }
        MK[k * 4 + 1] = Math.round(255 * g); MK[k * 4 + 3] = Math.round(255 * a);
      }
      await breathe();
    }
    const splat = (x, n, rad) => { // 林冠：把樹位潑進 B
      const fi = (x + R) / cell, fj = (R - n) / cell, rr = rad / cell + 0.7, i0 = Math.max(0, Math.floor(fi - rr)), i1 = Math.min(GN, Math.ceil(fi + rr)), j0 = Math.max(0, Math.floor(fj - rr)), j1 = Math.min(GN, Math.ceil(fj + rr));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const w = 1 - Math.hypot(i - fi, j - fj) / rr; if (w > MB[j * MW + i]) MB[j * MW + i] = w; }
    };

    // ---------------------------------------------------------------- 材質
    const U20 = { m20_mk: { value: null }, m20_mp: { value: new T.Vector4(1 / (cell * MW), (R / cell + 0.5) / MW, 0.5, 0) } };
    const errs = c.errs, errs0 = errs.length;
    let failedMsg = '';
    const inj = (mat, key, s, pre) => { c.inject(mat, key, s); const f = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => { if (pre) pre(sh, r); const n0 = errs.length; f(sh, r); Object.assign(sh.uniforms, U18, U20); if (errs.length > n0) failedMsg = failedMsg || `著色器接點不存在（${key}）`; }; return mat; };
    if (KEEP) U20.m20_k21 = { value: new T.Vector2(eyeC[0], -eyeC[1]) };
    const fp20 = sh18.FP18 + (KEEP ? FP21(FP20(lite)) : FP20(lite)), fpFar = KEEP ? sh18.FP18 + FP21(FP20(lite), true, lite) : fp20, far0 = tm.material, np = api.scene.getObjectByName('m8-near-terrain'), near0 = np && np.isMesh ? np.material : null;
    if (typeof far0.onBeforeCompile !== 'function') throw new Error('遠景地表材質沒有洞腹遮罩接點（m3.js 已改版）');
    const SHT = { vp: 'attribute vec3 color; varying vec3 m20_b;', vb: 'm20_b = color;', fp: `${fp20}varying vec3 m20_b;`, map: SURF_MAP('vWn'), nrm: NRM, rough: RGH };
    const SHR = { vp: 'attribute vec3 color; attribute vec3 aN20; varying vec3 m20_b; varying vec3 m20_n;', vb: 'm20_b = color; m20_n = aN20;', fp: `${fp20}varying vec3 m20_b; varying vec3 m20_n;`, map: SURF_MAP('m20_n'), nrm: NRM, rough: RGH };
    const std = (name, o = {}) => new T.MeshStandardMaterial({ name, roughness: 0.95, metalness: 0, ...o });
    const M = {
      far: inj(std('m20-terrain-far'), `m20-tf-${qual}`, { ...SHT, fp: `${fpFar}varying vec3 m20_b;` }, (sh, r) => far0.onBeforeCompile(sh, r)), // 先套原本的近景挖空＋洞腹遮罩，再插 M20
      near: near0 && typeof near0.onBeforeCompile === 'function' ? inj(std('m20-terrain-near'), `m20-tn-${qual}`, SHT, (sh, r) => near0.onBeforeCompile(sh, r)) : null,
      relief: inj(std('m20-relief', { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), `m20-relief-${qual}`, SHR),
      rock: inj(std('m20-rock', { roughness: 0.9, side: mats.rock.side }), `m20-rock-${qual}`, { ...ROCK20(lite), fp: fp20 + ROCK20(lite).fp }),
      tree: inj(new T.MeshLambertMaterial({ name: 'm20-tree', side: T.DoubleSide }), 'm20-tree', TREE20),
      water: inj(std('m20-water', { roughness: 0.25, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 }), 'm20-water', WATER20),
      ground: null,
    };
    if (!near0) note.push('M20：找不到近景地表片（m8-near-terrain），腳邊 256 m 內維持原地表');
    const SHG = m17.SH.ground, gsw = [];
    if (SHG.map.includes(sh18.GROUND_AT) && SHG.map.includes(G_FADE)) {
      M.ground = inj(std('m20-ground', { roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), `m20-ground-${qual}`, { ...SHG, fp: SHG.fp + fp20, map: SHG.map.replace(sh18.GROUND_AT, `${sh18.GROUND_COL}${G20_COL}${sh18.GROUND_AT}`).replace(G_FADE, G_FADE20) + (lite ? '' : sh18.GROUND_NRM) + G20_NRM });
      for (const s of swap) if (s.m.userData.kind === 'ground') gsw.push({ s, b0: s.b });
    } else note.push('M20：M17 地表著色器的接點對不上，覆層維持 M18 版（其餘 M20 照常）');
    // solid（樹皮、淺水帶）：沿用原材質的 onBeforeCompile，只把林蔭那一行換成 SOL20；接點對不上就維持原樣（不算失敗）
    const SHS = m17.SH.solid, solA = (m17.meshes || []).filter((m) => m.userData.kind === 'solid' && !swap.some((s) => s.m === m)).map((m) => ({ m, a: m.material })), ssw = swap.filter((s) => s.m.userData.kind === 'solid').map((s) => ({ s, b0: s.b }));
    const solidOf = (src, tag) => {
      if (!src || typeof src.onBeforeCompile !== 'function' || !SHS || !SHS.col) return null;
      const m = std(`m20-solid-${tag}`, { roughness: 0.9, vertexColors: true });
      m.onBeforeCompile = (sh, r) => { src.onBeforeCompile(sh, r); if (sh.fragmentShader.includes(SHS.col)) sh.fragmentShader = sh.fragmentShader.replace(SHS.col, SOL20); else info.parts.solid = '接點對不上，樹皮與淺水帶維持原樣'; };
      m.customProgramCacheKey = () => `m20-solid-${tag}-${qual}`;
      return m;
    };
    M.solidA = solA.length ? solidOf(solA[0].a, 'a') : null; M.solidB = ssw.length ? solidOf(mats.solid, 'b') : null;
    own.push(...Object.values(M).filter(Boolean));

    // ---------------------------------------------------------------- 幾何共用
    const K23 = KEEP && city23(api.query); let keepExtra = null;
    const mine = [], parts = info.parts;
    const addMesh = (g, mat, name, tris, o = {}) => {
      g.computeBoundingSphere();
      if (!Number.isFinite(g.boundingSphere.radius)) { g.dispose(); throw new Error(`M20 ${name} 的幾何含無效座標`); }
      if (o.pad) g.boundingSphere.radius += o.pad;
      const m = new T.Mesh(g, mat);
      m.name = name; m.castShadow = false; m.receiveShadow = !o.noShadow; m.matrixAutoUpdate = false; m.updateMatrix(); m.visible = false; m.userData.tris = tris; m.userData.items = o.items || 1;
      if (o.order) m.renderOrder = o.order;
      made.push(g); mine.push(m); return m;
    };
    const BRP = (W1.BRIDGE && W1.BRIDGE.pts) || [];
    const EYES = [eyeC, eyeD].filter(Boolean).map((eye) => ({ eye, pts: BRP.map((q) => { const dx = q[0] - eye[0], dn = q[1] - eye[1], d = Math.hypot(dx, dn); return [Math.atan2(dx, dn), d, Math.atan2(W1.BRIDGE_Y0 - eye[2], d)]; }).filter((q) => q[1] < 6000) }));
    const capLift = (x, n, g) => { // 巨橋背景：方位差 4° 內、比橋近的地方，抬升後的頂面要比橋底視線低 1.2°
      let lim = 1e9;
      for (const E of EYES) {
        const dx = x - E.eye[0], dn = n - E.eye[1], d = Math.hypot(dx, dn);
        if (d < 6) continue;
        const az = Math.atan2(dx, dn);
        let el = 9;
        for (const q of E.pts) { if (q[1] <= d) continue; let da = Math.abs(q[0] - az); if (da > Math.PI) da = TAU - da; if (da < 0.07 && q[2] < el) el = q[2]; }
        if (el < 9) lim = Math.min(lim, E.eye[2] + Math.tan(el - 0.021) * d - g);
      }
      return lim;
    };
    const dTrail = (x, n) => { const tr = geo.trail(x, n), rq = M8.nearRoute ? M8.nearRoute(x, n, 40) : null; return Math.min(tr ? tr.d : 1e9, rq ? rq.d : 1e9); };

    // ---------------------------------------------------------------- 1. 貼地浮雕：只長在站不上去的陡面（扶壁＋層階＋沖溝），顏色由地表著色器決定
    function lift(p, a, b, x, n, g, ga, gb, st) {
      if (st < p.s0) return 0;
      const e = Math.min(a - p.r[0], p.r[1] - a, b - p.r[2], p.r[3] - b) / p.fe + 0.5 * (fbm(a / 21 + p.k, b / 21 - 4) - 0.5);
      if (e <= 0.02 || M8.solidAt(x, n)) return 0;
      let m = ss(e) * ss((st - p.s0) / p.s1);
      const dr = dTrail(x, n);
      if (dr < p.dT) return 0;
      const wd = M8.waterDepth(x, n, g);
      if (wd !== -1) m *= ss((-wd - 1) / 4);
      if (m < 0.03) return 0;
      const gx = ga * WF.fx + gb * WF.rx, gn = ga * WF.fn + gb * WF.rn, wA = (gx * gx) / (gx * gx + gn * gn + 1e-9); // 坡向朝東西 → 等高線走南北 → 橫向座標取 n
      const rib = (cc) => 1 - Math.abs(2 * fbm(cc / p.rib + p.k, g / p.ribH - 3) - 1);
      const but = ss((rib(n) * wA + rib(x) * (1 - wA) - 0.3) / 0.5), big = fbm(a / p.s + 3 + p.k, b / p.s - 7);
      let raw = p.H * m * (0.28 + 0.72 * but) * (0.4 + 0.8 * ss((big - 0.3) / 0.4));
      if (api.M21 && api.M21.ON) { const L21 = api.M21.lat(x, n, 75); if (L21 && L21.o < 0) raw *= Math.max(ss((-L21.o - 48) / 24), ss((222 - L21.d) / 14), ss((L21.d - 420) / 14)); } // road=21：岩廊下方到木橋的小溪谷只有十幾公尺寬，浮雕格（數公尺）在這裡會變成一根根三角尖；那一帶改由 m21 的細格地表與岩皮負責
      raw = Math.min(raw, p.kT * (dr - p.dT) + 0.4, Math.max(0, capLift(x, n, g)));
      if (raw < 0.08) return 0;
      const bed = p.bed, u0 = (g + raw + 0.04 * a + 0.3 * bed * fbm(a / (p.s * 0.4), b / (p.s * 0.4) + 7)) / bed, u = u0 + 0.3 * Math.sin(u0 * 1.7 + 1.3), f = u - Math.floor(u), fq = f < 0.72 ? f * 0.22 : 0.1584 + (f - 0.72) * 3.0057;
      return Math.max(0, raw + (fq - f) * bed * ss(raw / (0.8 * bed))); // 層階：72% 緩台＋28% 陡階
    }
    async function sampleRelief(p, cs) {
      const [a0, a1, b0, b1] = p.r, na = Math.ceil((a1 - a0) / cs), nb = Math.ceil((b1 - b0) / cs), W = na + 1, nv = W * (nb + 1);
      const X = new Float32Array(nv), Nn = new Float32Array(nv), G = new Float32Array(nv), L = new Float32Array(nv), GA = new Float32Array(nv), GB = new Float32Array(nv);
      for (let j = 0; j <= nb; j++) { for (let i = 0; i <= na; i++) { const o = j * W + i, [x, n] = fromW(a0 + i * cs, b0 + j * cs); X[o] = x; Nn[o] = n; G[o] = ground(x, n); } await breathe(); }
      for (let j = 0; j <= nb; j++) {
        for (let i = 0; i <= na; i++) {
          const o = j * W + i, il = i > 0 ? o - 1 : o, ir = i < na ? o + 1 : o, jl = j > 0 ? o - W : o, jr = j < nb ? o + W : o;
          const ga = (G[ir] - G[il]) / (cs * (ir - il || 1)), gb = (G[jr] - G[jl]) / (cs * ((jr - jl) / W || 1));
          GA[o] = ga; GB[o] = gb; L[o] = lift(p, a0 + i * cs, b0 + j * cs, X[o], Nn[o], G[o], ga, gb, Math.hypot(ga, gb));
        }
        await breathe();
      }
      let q = 0;
      const on = new Uint8Array(na * nb);
      for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const o = j * W + i; if (Math.max(L[o], L[o + 1], L[o + W], L[o + W + 1]) > 0.3) { on[j * na + i] = 1; q++; } }
      return { X, Nn, G, L, GA, GB, on, q, na, nb, W, cs };
    }
    const budR = Math.floor(RELIEF_MAX * QD);
    parts.relief = [];
    for (const p of RELIEF) {
      const max = Math.floor(budR * p.share);
      let F = null, cs = p.cell;
      for (let k = 0; k < 4; k++) { F = await sampleRelief(p, cs); if (F.q * 2 <= max) break; cs *= Math.sqrt((F.q * 2) / max) * 1.08; F = null; }
      if (!F || !F.q) { parts.relief.push({ id: p.id, tris: 0, cell: +cs.toFixed(2) }); continue; }
      const { X, Nn, G, L, GA, GB, on, na, nb, W } = F, nv = W * (nb + 1), Y = new Float32Array(nv), id = new Int32Array(nv).fill(-1);
      for (let o = 0; o < nv; o++) Y[o] = G[o] + L[o] - 0.5 * (1 - ss(L[o] / 1.2)); // 邊緣下埋 0.5 m
      const P = [], Nr = [], Cc = [], I = [];
      const vert = (o) => {
        if (id[o] >= 0) return id[o];
        const i = o % W, j = (o - i) / W, il = i > 0 ? o - 1 : o, ir = i < na ? o + 1 : o, jl = j > 0 ? o - W : o, jr = j < nb ? o + W : o;
        const ya = (Y[ir] - Y[il]) / (F.cs * (ir - il || 1)), yb = (Y[jr] - Y[jl]) / (F.cs * ((jr - jl) / W || 1)), nn = unit([-(ya * WF.fx + yb * WF.rx), 1, ya * WF.fn + yb * WF.rn]);
        const cl = api.colorAt(X[o], Nn[o], G[o], GA[o] * WF.fx + GB[o] * WF.rx, GA[o] * WF.fn + GB[o] * WF.rn); // 底色用未抬升的地表坡度，與周圍地表同式
        P.push(X[o], Y[o], -Nn[o]); Nr.push(nn[0], nn[1], nn[2]); Cc.push(cl[0], cl[1], cl[2]);
        return (id[o] = P.length / 3 - 1);
      };
      const tri = (o0, o1, o2) => { // 繞向跟著朝上的面法線
        const ax = X[o1] - X[o0], ay = Y[o1] - Y[o0], az = -Nn[o1] + Nn[o0], bx = X[o2] - X[o0], by = Y[o2] - Y[o0], bz = -Nn[o2] + Nn[o0];
        if (az * bx - ax * bz < 0) I.push(vert(o0), vert(o2), vert(o1)); else I.push(vert(o0), vert(o1), vert(o2));
      };
      for (let j = 0; j < nb; j++) {
        for (let i = 0; i < na; i++) if (on[j * na + i]) { // 對角線取高差小的一邊：斜向崖線不出鋸齒
          const v00 = j * W + i, v10 = v00 + 1, v01 = v00 + W, v11 = v01 + 1;
          if (Math.abs(Y[v00] - Y[v11]) <= Math.abs(Y[v10] - Y[v01])) { tri(v00, v10, v11); tri(v00, v11, v01); } else { tri(v00, v10, v01); tri(v10, v11, v01); }
        }
        await breathe();
      }
      const g = new T.BufferGeometry(), nA = new T.BufferAttribute(new Float32Array(Nr), 3);
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', nA); g.setAttribute('aN20', nA); g.setAttribute('color', new T.BufferAttribute(new Float32Array(Cc), 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(I), 1));
      addMesh(g, M.relief, `m20-relief-${p.id}`, I.length / 3);
      parts.relief.push({ id: p.id, tris: I.length / 3, cell: +F.cs.toFixed(2) });
    }

    // ---------------------------------------------------------------- 2. M19 補丁：補上平滑法線（aN20）與底色（color），開啟時改掛 M20 浮雕材質
    const take19 = [];
    for (const m of meshes.filter((x) => /^m19-/.test(x.name))) {
      const g = m.geometry, Pa = g.getAttribute('position'), Na = g.getAttribute('normal');
      if (!Pa || !Na) continue;
      const P = Pa.array, N0 = Na.array, nv = Pa.count, map = new Map(), slot = new Int32Array(nv), acc = [];
      for (let i = 0; i < nv; i++) {
        const key = `${Math.round(P[i * 3] * 20)},${Math.round(P[i * 3 + 1] * 20)},${Math.round(P[i * 3 + 2] * 20)}`;
        let s = map.get(key);
        if (s === undefined) { s = acc.length / 6; map.set(key, s); acc.push(0, 0, 0, 0, 0, 0); }
        slot[i] = s; acc[s * 6] += N0[i * 3]; acc[s * 6 + 1] += N0[i * 3 + 1]; acc[s * 6 + 2] += N0[i * 3 + 2];
      }
      const first = new Int32Array(acc.length / 6).fill(-1);
      for (let i = 0; i < nv; i++) if (first[slot[i]] < 0) first[slot[i]] = i;
      for (let s = 0; s < first.length; s++) {
        const i = first[s], x = P[i * 3], n = -P[i * 3 + 2], g0 = gY(x, n), cl = api.colorAt(x, n, g0, (gY(x + 10, n) - gY(x - 10, n)) / 20, (gY(x, n + 10) - gY(x, n - 10)) / 20), l = Math.hypot(acc[s * 6], acc[s * 6 + 1], acc[s * 6 + 2]) || 1;
        acc[s * 6] /= l; acc[s * 6 + 1] /= l; acc[s * 6 + 2] /= l; acc[s * 6 + 3] = cl[0]; acc[s * 6 + 4] = cl[1]; acc[s * 6 + 5] = cl[2];
        if ((s & 255) === 0) await breathe();
      }
      const NS = new Float32Array(nv * 3), CS = new Float32Array(nv * 3);
      for (let i = 0; i < nv; i++) { const s = slot[i] * 6; NS[i * 3] = acc[s]; NS[i * 3 + 1] = acc[s + 1]; NS[i * 3 + 2] = acc[s + 2]; CS[i * 3] = acc[s + 3]; CS[i * 3 + 1] = acc[s + 4]; CS[i * 3 + 2] = acc[s + 5]; }
      g.setAttribute('aN20', new T.BufferAttribute(NS, 3)); g.setAttribute('color', new T.BufferAttribute(CS, 3)); // 留在幾何上（M19 材質不讀），隨 M18 的卸除流程一起釋放
      take19.push({ m, mat0: m.material });
    }
    parts.m19 = take19.map((t) => t.m.name);

    // ---------------------------------------------------------------- 3. 崖腳：M18 零件（土石堆、碎石、半埋巨石、斷稜露頭）＋灌叢蕨草
    const has = (k) => !!kit[k], pick = (list, r) => { const ok = list.filter(has); return ok.length ? ok[Math.min(ok.length - 1, Math.floor(r * ok.length))] : null; };
    const BK = { rock: { list: [], nv: 0, ni: 0, tris: 0, max: Math.floor(FOOT_ROCK * QD) }, plant: { list: [], nv: 0, ni: 0, tris: 0, max: Math.floor(FOOT_PLANT * QD) }, verge: { list: [], nv: 0, ni: 0, tris: 0, max: Math.floor(VERGE_KIT * QD) } };
    const putK = (b, name, O, F, s, tint) => { const k = name && kit[name]; if (!k || b.tris + k.tris > b.max) return false; b.list.push({ k, O, F, sc: typeof s === 'number' ? [s, s, s] : s, tint }); b.nv += k.nv; b.ni += k.idx.length; b.tris += k.tris; return true; };
    const frame = (yaw, up) => { const Yv = unit(up), cs = Math.cos(yaw), sn = Math.sin(yaw); let Xv = [cs, 0, -sn]; const d = dot(Xv, Yv); Xv = unit([Xv[0] - Yv[0] * d, Xv[1] - Yv[1] * d, Xv[2] - Yv[2] * d]); return [Xv, Yv, cross(Xv, Yv)]; };
    const gradG = (x, n) => [(ground(x + 1.5, n) - ground(x - 1.5, n)) / 3, (ground(x, n + 1.5) - ground(x, n - 1.5)) / 3];
    const layK = (b, name, x, n, s, seed, tint, tilt, sink) => { const g = gradG(x, n), up = unit([-g[0] * tilt, 1, g[1] * tilt]); return putK(b, name, [x, ground(x, n) - sink * (typeof s === 'number' ? s : s[1]), -n], frame(TAU * rnd(seed, 7), up), s, tint); };
    const rockT = (seed) => { const v = 0.92 + 0.2 * rnd(seed, 23); return [v, v * (0.96 + 0.03 * rnd(seed, 29)), v * (0.88 + 0.1 * rnd(seed, 31))]; };
    const clear = (x, n, R0) => !geo.solids.some((q) => Math.hypot(x - q[0], n - q[1]) < q[2] + R0);
    const foot = { cand: 0, talus: 0, stones: 0, boulders: 0, ribs: 0, plants: 0 };
    for (const z of FOOT) {
      for (let a = z[0], i = 0; a < z[1]; a += z[4], i++) {
        for (let b = z[2], j = 0; b < z[3]; b += z[4], j++) {
          const seed = i * 131 + j * 17 + 2000 + z[5] * 977, [x, n] = fromW(a + z[4] * rnd(i * 3 + 7 + z[5], j * 5 + 1), b + z[4] * rnd(j * 7 + 3, i + 11 + z[5]));
          if (M8.solidAt(x, n)) continue;
          const g = gradG(x, n), st = Math.hypot(g[0], g[1]);
          if (st < 0.12 || st > 0.8) continue;
          let up = 0;
          for (const d of [7, 14]) { const q = gradG(x + (g[0] / st) * d, n + (g[1] / st) * d); up = Math.max(up, Math.hypot(q[0], q[1])); }
          if (up < 0.85) continue; // 上方 7／14 m 要有陡面才算崖腳
          const dr = dTrail(x, n), g0 = ground(x, n);
          if (dr < 4.5 || M8.waterDepth(x, n, g0) > 0) continue;
          foot.cand++;
          const r = rnd(seed, 1), fan = fbm(x / 13 + 5, n / 13 - 2); // 成扇：有密有空
          if (fan < 0.4 && r > 0.25) continue;
          if (r < 0.4) { const nm = has('m18_talus_A') ? 'm18_talus_A' : pick(['m18_stones_A', 'm18_stones_B'], rnd(seed, 3)); if (layK(BK.rock, nm, x, n, (has('m18_talus_A') ? 0.7 : 1.1) + 0.9 * rnd(seed, 5), seed, rockT(seed), 0.9, 0.12)) foot.talus++; }
          else if (r < 0.7) { if (layK(BK.rock, pick(['m18_stones_A', 'm18_stones_B'], rnd(seed, 3)), x, n, 0.9 + 1.0 * rnd(seed, 5), seed, rockT(seed), 0.85, 0.05)) foot.stones++; }
          else if (r < 0.86) { const s = 0.45 + 0.65 * rnd(seed, 5); if (dr > 7 && clear(x, n, 1.6 * s) && layK(BK.rock, pick(['m18_boulder_A', 'm18_boulder_B'], rnd(seed, 3)), x, n, s, seed, rockT(seed), 0.3, 0.38)) foot.boulders++; }
          else { const s = 0.6 + 0.8 * rnd(seed, 5); if (dr > 6 && clear(x, n, 1.5 * s) && layK(BK.rock, pick(['m18_outcrop_A', 'm18_outcrop_B'], rnd(seed, 3)), x, n, s, seed, rockT(seed), 0.95, 0.08)) foot.ribs++; }
          for (let k = 0; k < 2; k++) { // 石縫間的灌叢、蕨與草
            if (rnd(seed, 41 + k) > 0.5) continue;
            const an = TAU * rnd(seed, 43 + k), rr = 1.2 + 2.6 * rnd(seed, 45 + k), px = x + Math.cos(an) * rr, pn = n + Math.sin(an) * rr;
            if (M8.solidAt(px, pn) || dTrail(px, pn) < 3.5) continue;
            const kind = rnd(seed, 47 + k), nm = kind < 0.45 ? pick(['m18_shrub_A', 'm18_fern_A'], 0) : kind < 0.7 ? 'm18_fern_A' : pick(['m18_grass_C', 'm18_grass_A'], rnd(seed, 49 + k)), dk = 0.8 + 0.3 * rnd(seed, 51 + k);
            if (layK(BK.plant, nm, px, pn, 0.8 + 0.8 * rnd(seed, 53 + k), seed + k + 3, kind < 0.7 ? [0.82 * dk, 0.98 * dk, 0.7 * dk] : [1.05 * dk, 1.02 * dk, 0.72 * dk], 0.3, 0.04)) foot.plants++;
          }
        }
        await breathe();
      }
    }
    // ---------------------------------------------------------------- 3b. 路緣與林床（葉簾前 90 m → 林口 → 出林山路）：拱垂草叢、白／黃／淡紫野花、落葉、M18 草蕨灌叢（岩壁腳偏灌叢與蕨）；實際樹位的盤根
    // 只放在踏面外（離小徑中線 ≥ 1.05 m、離路面邊 ≥ 0.2 m），不加碰撞；葉簾段只放矮草，不擋撥葉。
    const geomOf = (attrs, idx) => { const g = new T.BufferGeometry(); for (const [nm, arr, n] of attrs) g.setAttribute(nm, new T.BufferAttribute(new Float32Array(arr), n)); g.setIndex(new T.BufferAttribute(new Uint32Array(idx), 1)); return g; };
    const VG = { P: [], N: [], C: [], W: [], I: [] }, verge = { tufts: 0, flowers: 0, litter: 0, kit: 0, roots: 0, tris: 0 };
    const pv = (x, y, z, nx, ny, nz, c, k, sw, tl) => { VG.P.push(x, y, z); VG.N.push(nx, ny, nz); VG.C.push(c[0] * k, c[1] * k, c[2] * k); VG.W.push(sw, tl); return VG.P.length / 3 - 1; };
    const tuft = (x, g, z, seed, h, col, nb) => { // 草叢：每片葉 5 點 3 面，葉尖外彎下垂
      for (let j = 0; j < nb; j++) {
        const an = TAU * rnd(seed, j * 3 + 1), cs = Math.cos(an), sn = Math.sin(an), hh = h * (0.55 + 0.6 * rnd(seed, j * 3 + 2)), ln = 0.25 + 0.75 * rnd(seed, j * 3 + 3), w = 0.012 + 0.03 * hh, bx = x + cs * 0.05, bz = z + sn * 0.05, v = 0.8 + 0.4 * rnd(seed + j, 5), mx = bx + cs * hh * 0.35 * ln, mz = bz + sn * hh * 0.35 * ln, my = g + hh * (0.85 - 0.25 * ln), sw = Math.min(0.14, 0.2 * hh);
        const i0 = pv(bx - sn * w, g - 0.03, bz + cs * w, cs * 0.3, 0.95, sn * 0.3, col, 0.5 * v, 0, 0.8);
        pv(bx + sn * w, g - 0.03, bz - cs * w, cs * 0.3, 0.95, sn * 0.3, col, 0.5 * v, 0, 0.8);
        pv(mx - sn * w * 0.7, my, mz + cs * w * 0.7, cs * 0.5, 0.85, sn * 0.5, col, 0.85 * v, sw * 0.4, 0.8); pv(mx + sn * w * 0.7, my, mz - cs * w * 0.7, cs * 0.5, 0.85, sn * 0.5, col, 0.85 * v, sw * 0.4, 0.8);
        pv(bx + cs * hh * 0.95 * ln, g + hh * (1 - 0.62 * ln * ln), bz + sn * hh * 0.95 * ln, cs * 0.6, 0.8, sn * 0.6, col, 1.15 * v, sw, 0.8);
        VG.I.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2, i0 + 2, i0 + 3, i0 + 4);
      }
      verge.tris += nb * 3; verge.tufts++;
    };
    const bloom = (x, n, seed, col) => { // 一簇同色小花：細莖＋扁八面體花頭（白、淡紫的花心偏黃）
      const nf = 5 + Math.floor(7 * rnd(seed, 1)), GR = [0.2, 0.34, 0.1], ctr = col[2] > 0.5 ? FLW[1] : col;
      for (let j = 0; j < nf; j++) {
        const an = TAU * rnd(seed, j + 11), rr = 0.42 * Math.sqrt(rnd(seed, j + 31)), fx = x + Math.cos(an) * rr, fn = n + Math.sin(an) * rr, g = ground(fx, fn), h = 0.16 + 0.26 * rnd(seed, j + 51), s = 0.045 + 0.035 * rnd(seed, j + 71), sw = Math.min(0.1, h * 0.3);
        const i0 = pv(fx - 0.008, g - 0.02, -fn, 0, 1, 0, GR, 1, 0, 0.6); pv(fx + 0.008, g - 0.02, -fn, 0, 1, 0, GR, 1, 0, 0.6); pv(fx, g + h, -fn, 0, 1, 0, GR, 1.2, sw, 0.6);
        VG.I.push(i0, i0 + 1, i0 + 2);
        for (const q of OCT.v) pv(fx + q[0] * s, g + h + q[1] * s * 0.45, -fn + q[2] * s, q[0] * 0.5, 0.85, q[2] * 0.5, q[1] > 0 ? ctr : q[1] < 0 ? GR : col, 1, sw, 0.25);
        for (const f of OCT.f) VG.I.push(i0 + 3 + f[0], i0 + 3 + f[1], i0 + 3 + f[2]);
      }
      verge.tris += nf * 9; verge.flowers++;
    };
    const litter = (x, n, seed, nl) => { // 落葉：貼地小菱形
      for (let j = 0; j < nl; j++) {
        const an = TAU * rnd(seed, j + 3), rr = 0.7 * Math.sqrt(rnd(seed, j + 23)), lx = x + Math.cos(an) * rr, ln = n + Math.sin(an) * rr, g = ground(lx, ln) + 0.035, ya = TAU * rnd(seed, j + 43), cs = Math.cos(ya), sn = Math.sin(ya), s = 0.05 + 0.06 * rnd(seed, j + 63), c = LIT[(seed + j) % LIT.length], k = 0.7 + 0.5 * rnd(seed, j + 83);
        const i0 = pv(lx - cs * s, g, -ln - sn * s, 0, 1, 0, c, k, 0, 0.1);
        pv(lx - sn * s * 0.5, g + 0.012, -ln + cs * s * 0.5, 0, 1, 0, c, k * 1.1, 0, 0.1); pv(lx + cs * s, g, -ln + sn * s, 0, 1, 0, c, k, 0, 0.1); pv(lx + sn * s * 0.5, g + 0.004, -ln - cs * s * 0.5, 0, 1, 0, c, k * 0.85, 0, 0.1);
        VG.I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
      }
      verge.tris += nl * 2; verge.litter++;
    };
    const RT8 = M8.ROUTE || {}, WLs = geo.WL, cur = geo.curtain || {}, path = [...((RT8.west && RT8.west.pts) || []).filter((p) => p[3] > WLs - 90), ...((RT8.m2road && RT8.m2road.pts) || []).filter((p) => p[3] < geo.S_END - WLs + 6)];
    if (path.length < 2) note.push('M20：取不到小徑折線，路緣花草未建立');
    for (let i = 1, vi = 0; i < path.length; i++) {
      const A = path[i - 1], Bp = path[i], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]);
      if (L < 0.01 || L > 60) continue;
      const tx = (Bp[0] - A[0]) / L, tn = (Bp[1] - A[1]) / L;
      for (let t = 0; t < L; t += 0.5 / Math.sqrt(QD)) for (let k = 0; k < 6; k++) {
        const seed = 9000 + (vi++) * 7, sd = k & 1 ? 1 : -1, u = rnd(seed, 1), lat = sd * (0.8 + 5.6 * u * u), al = t + rnd(seed, 2) - 0.5, x = A[0] + tx * al + tn * lat, n = A[1] + tn * al - tx * lat;
        const tq = geo.trail(x, n), nr = M8.nearRoute ? M8.nearRoute(x, n, 12) : null, ed = Math.min(tq.d - 1.05, nr ? nr.d - nr.r.hw - 0.2 : 9); // 離踏面邊緣的距離
        if (!(ed >= 0) || M8.solidAt(x, n) || !clear(x, n, 0.25)) continue;
        const g = ground(x, n), gd = gradG(x, n), st = Math.hypot(gd[0], gd[1]);
        if (st > 1.3 || M8.waterDepth(x, n, g) > 0) continue;
        const [wa, wb] = toW(x, n), fr = clamp(geo.forestF(wa, wb), 0, 1), inCur = tq.s > cur.s0 - 1.5 && tq.s < cur.s1 + 1.5, big = fbm(x / 11 - 2, n / 11 + 5), r = rnd(seed, 3), nL = 4 + Math.floor(6 * rnd(seed, 5));
        if (fbm(x / 2.6 + 3, n / 2.6 - 7) + 0.25 * big - 0.035 * ed < 0.5) { if (r < 0.3 * fr + 0.06) litter(x, n, seed, nL); continue; } // 成群：群與群之間只留零星落葉
        const ox = x + 2.6 * sd * tn, on = n - 2.6 * sd * tx, g2 = gradG(ox, on), wall = st > 0.7 || Math.hypot(g2[0], g2[1]) > 0.8; // 外側 2.6 m 是陡面＝岩壁腳
        const gc = fr > 0.5 ? [0.17, 0.3, 0.09] : big > 0.55 ? [0.4, 0.42, 0.16] : [0.26, 0.4, 0.12], dk = 0.8 + 0.3 * rnd(seed, 11);
        if (r < 0.5 || inCur) tuft(x, g, -n, seed, (inCur ? 0.22 : 0.3 + 0.5 * big) * (0.7 + 0.6 * rnd(seed, 7)) * (ed < 0.5 ? 0.6 : 1), gc, 7 + Math.floor(8 * rnd(seed, 9)));
        else if (r < 0.62) { if (fbm(x / 6 + 13, n / 6 - 1) > 0.47) { bloom(x, n, seed, FLW[Math.floor(clamp((fbm(x / 17 + 31, n / 17 + 3) - 0.3) / 0.4, 0, 0.999) * 3)]); tuft(x, g, -n, seed + 1, 0.2, gc, 5); } else litter(x, n, seed, nL); }
        else if (r < (wall ? 0.68 : 0.8)) litter(x, n, seed, nL);
        else if (ed > 0.7) {
          const nm = wall ? pick(['m18_shrub_A', 'm18_fern_A', 'm18_fern_B'], rnd(seed, 13)) : fr > 0.5 ? pick(['m18_fern_A', 'm18_herb_A', 'm18_fern_B'], rnd(seed, 13)) : pick(['m18_grass_A', 'm18_grass_B', 'm18_grass_C', 'm18_herb_A', 'm18_flower_A'], rnd(seed, 13));
          if (layK(BK.verge, nm, x, n, 0.6 + 0.7 * rnd(seed, 15), seed, [0.9 * dk, 1.0 * dk, 0.72 * dk], 0.3, 0.04)) verge.kit++;
        }
        if (wall && rnd(seed, 17) < 0.45 && !M8.solidAt(ox, on) && dTrail(ox, on) > 2.4 && layK(BK.verge, pick(['m18_shrub_A', 'm18_fern_A', 'm18_grass_C'], rnd(seed, 19)), ox, on, 0.8 + 0.7 * rnd(seed, 21), seed + 2, [0.82 * dk, 0.98 * dk, 0.7 * dk], 0.3, 0.04)) verge.kit++;
      }
      await breathe();
    }
    if (VG.I.length) addMesh(geomOf([['position', VG.P, 3], ['normal', VG.N, 3], ['aC', VG.C, 3], ['aW', VG.W, 2]], VG.I), mats.plant, 'm20-verge', verge.tris, { items: verge.tufts + verge.flowers + verge.litter, pad: 1.5 });
    // 盤根：M17 的樹（geo.grounded 的樹位＋同位置的碰撞圓得出樹幹半徑），每棵 4–6 條，自樹幹基部蜿蜒外伸、漸細、末端入土；用與樹幹同一個 solid 材質
    const RT = { P: [], N: [], C: [], K: [], I: [] }, rootM = M.solidA || (solA[0] && solA[0].a);
    if (rootM) for (const q of geo.grounded || []) {
      if (q[0] !== '樹') continue;
      const x = q[1], n = q[2], sol = geo.solids.find((s) => Math.abs(s[0] - x) < 0.03 && Math.abs(s[1] - n) < 0.03), tq = geo.trail(x, n);
      if (!sol || sol[2] < 0.42 || tq.d > 24 || tq.s < WLs - 100) continue; // 幼樹（碰撞半徑 0.22）與遠處的樹不做
      const r0 = sol[2] - 0.24, seed = Math.round(x * 31 + n * 17) + 500, nR = 4 + Math.floor(3 * rnd(seed, 1)), bk = 0.8 + 0.3 * rnd(seed, 2);
      for (let j = 0; j < nR; j++) {
        const a0 = (TAU * (j + 0.8 * rnd(seed, j + 3))) / nR, L = Math.min(3.4, r0 * (3.5 + 5 * rnd(seed, j + 13))), ph = TAU * rnd(seed, j + 23), h0 = r0 * (1.2 + 1.3 * rnd(seed, j + 33)), C = [];
        for (let i = 0; i < 6; i++) {
          const f = i / 5, a = a0 + 0.55 * f * Math.sin(f * 4.4 + ph), d = r0 * 0.7 + L * f, cx = x + Math.cos(a) * d, cn = n + Math.sin(a) * d, ri = r0 * 0.36 * Math.pow(1 - f, 1.4) + 0.012;
          if (i > 1 && geo.trail(cx, cn).d < 1.25) break; // 不伸進踏面
          C.push([cx, ground(cx, cn) + ri * 0.3 + h0 * Math.pow(1 - f, 3) - (0.1 + ri) * f * f * f * f, -cn, ri]);
        }
        const Cn = C.length, b0 = RT.P.length / 3;
        if (Cn < 4) continue;
        C[Cn - 1][3] = 0.012; C[Cn - 1][1] -= 0.12;
        C.forEach((c, i) => {
          const p = C[Math.max(0, i - 1)], e = C[Math.min(Cn - 1, i + 1)], tl = Math.hypot(e[0] - p[0], e[2] - p[2]) || 1, ux = (e[0] - p[0]) / tl, uz = (e[2] - p[2]) / tl, kc = bk * (0.75 + (0.25 * i) / Cn);
          for (let s = 0; s < 4; s++) { const th = (s * TAU) / 4 + 0.6, ct = Math.cos(th), sn = Math.sin(th); RT.P.push(c[0] - uz * ct * c[3], c[1] + sn * c[3] * 0.85, c[2] + ux * ct * c[3]); RT.N.push(-uz * ct, sn, ux * ct); RT.C.push(0.33 * kc, 0.27 * kc, 0.2 * kc); RT.K.push(0, Math.max(0, c[1] - q[4])); }
        });
        for (let i = 0; i < Cn - 1; i++) for (let s = 0; s < 4; s++) { const a = b0 + i * 4 + s, b = b0 + i * 4 + ((s + 1) % 4), c2 = a + 4; RT.I.push(a, c2, b, b, c2, b + 4); } // 繞向：外側為正面
        verge.roots++;
      }
      if ((verge.roots & 31) === 0) await breathe();
    }
    if (RT.I.length) addMesh(geomOf([['position', RT.P, 3], ['normal', RT.N, 3], ['color', RT.C, 3], ['aK', RT.K, 2]], RT.I), rootM, 'm20-roots', RT.I.length / 3, { items: verge.roots });
    parts.verge = verge;

    for (const [key, b] of Object.entries(BK)) {
      if (!b.nv) continue;
      const plant = key !== 'rock', P = new Float32Array(b.nv * 3), N = new Float32Array(b.nv * 3), A = new Float32Array(b.nv * 3), E = new Float32Array(b.nv * (plant ? 2 : 4)), I = new Uint32Array(b.ni);
      let v0 = 0, i0 = 0;
      for (const it of b.list) {
        const k = it.k, [Xv, Yv, Zv] = it.F, [sx, sy, sz] = it.sc, O = it.O, pk = (PLANT && PLANT[k.kind]) || [0, 0], hh = Math.max(0.05, k.bb[3]);
        for (let i = 0; i < k.nv; i++) {
          const a = i * 3, o = (v0 + i) * 3, lx = k.p[a] * sx, ly = k.p[a + 1] * sy, lz = k.p[a + 2] * sz, nx = k.n[a], ny = k.n[a + 1], nz = k.n[a + 2];
          P[o] = O[0] + Xv[0] * lx + Yv[0] * ly + Zv[0] * lz; P[o + 1] = O[1] + Xv[1] * lx + Yv[1] * ly + Zv[1] * lz; P[o + 2] = O[2] + Xv[2] * lx + Yv[2] * ly + Zv[2] * lz;
          N[o] = Xv[0] * nx + Yv[0] * ny + Zv[0] * nz; N[o + 1] = Xv[1] * nx + Yv[1] * ny + Zv[1] * nz; N[o + 2] = Xv[2] * nx + Yv[2] * ny + Zv[2] * nz;
          if (plant) { A[o] = k.c[a] * it.tint[0]; A[o + 1] = k.c[a + 1] * it.tint[1]; A[o + 2] = k.c[a + 2] * it.tint[2]; const e = (v0 + i) * 2, hr = clamp(k.p[a + 1] / hh, 0, 1); E[e] = Math.min(0.14, Math.pow(hr, 1.5) * pk[0] * sy * hh * 0.7); E[e + 1] = pk[1]; }
          else { A[o] = k.c[a]; A[o + 1] = k.c[a + 1]; A[o + 2] = k.c[a + 2]; const e = (v0 + i) * 4; E[e] = it.tint[0]; E[e + 1] = it.tint[1]; E[e + 2] = it.tint[2]; E[e + 3] = 1; }
        }
        for (let i = 0; i < k.idx.length; i++) I[i0 + i] = k.idx[i] + v0;
        v0 += k.nv; i0 += k.idx.length;
      }
      const n = b.list.length;
      b.list = null;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('aC', new T.BufferAttribute(A, 3)); g.setAttribute(plant ? 'aW' : 'aT', new T.BufferAttribute(E, plant ? 2 : 4)); g.setIndex(new T.BufferAttribute(I, 1));
      addMesh(g, plant ? mats.plant : M.rock, `m20-foot-${key}`, b.tris, { items: n, pad: plant ? 1.5 : 0 });
      await breathe();
    }
    parts.foot = { ...foot, rockTris: BK.rock.tris, plantTris: BK.plant.tris };

    // ---------------------------------------------------------------- 4. 樹群：以遠景錐樹的位置為準（已排除道路、河、聚落與林口視廊），換成闊葉／針葉混合的樹群
    const cones = api.trees && api.trees.isInstancedMesh ? api.trees : null, count0 = cones ? cones.count : 0, grove = { cones: 0, hi: 0, mid: 0, far: 0, tris: 0, d1: 0, d2: 0, meshes: 0 };
    if (cones) {
      const m4 = new T.Matrix4(), cc = new T.Color(), rec = [], recS = []; // recS（只在 M23）：樣段內的錐樹位置，樣段隱藏後由低面數樹群補上
      const okAt = (x, n) => !M8.solidAt(x, n) && !(M8.nearRoute && M8.nearRoute(x, n, 9)) && geo.trail(x, n).d > 7 && !(W1.WPATH && W1.WPATH.query(x, n, 6)) && M8.waterDepth(x, n, gY(x, n)) <= 0 && !(api.M22 && api.M22.noTree(x, n)); // M22：田塊、農路、場院上不長遠景樹
      const lowY = (x, n, r) => Math.min(gY(x, n), gY(x + r, n), gY(x - r, n), gY(x, n + r), gY(x, n - r)); // 灌叢底取周圍最低的地面：坡上不懸空
      for (let i = 0; i < count0; i++) {
        cones.getMatrixAt(i, m4);
        const e = m4.elements, x0 = e[12], n0 = -e[14];
        if (K23 && e[0] > 0.5 && e[13] > -5000 && geo.inSample(x0, n0)) recS.push({ x: x0, n: n0, y: e[13] + 1.2, r: e[0], hh: e[5] * (0.8 + 0.45 * rnd(i, 95)), seed: i * 7 + 11 });
        if (!(e[0] > 0.5) || e[13] < -5000 || geo.inSample(x0, n0)) continue; // 樣段內的錐樹已由 M17 的樹取代
        let dark = false;
        if (cones.instanceColor) { cones.getColorAt(i, cc); dark = cc.g < 0.28; }
        // 打散原本的格狀排列：離林口 500 m 外最多挪 ±16 m（近處 ±5 m，不擠進視廊）；新位置要通過與伴生樹相同的檢查
        const jr = Math.hypot(x0 - eyeC[0], n0 - eyeC[1]) < 500 ? 5 : 16, jx = x0 + (rnd(i, 91) - 0.5) * 2 * jr, jn = n0 + (rnd(i, 93) - 0.5) * 2 * jr, mv = !geo.inSample(jx, jn) && Math.hypot(jx, jn) < R - 30 && okAt(jx, jn), x = mv ? jx : x0, n = mv ? jn : n0; if (!mv && api.M22 && api.M22.noTree(x0, n0)) continue;
        rec.push({ x, n, y: e[13] + 1.2 + (mv ? gY(jx, jn) - gY(x0, n0) : 0), r: e[0], hh: e[5] * (0.8 + 0.45 * rnd(i, 95)), dark, d: Math.hypot(x - eyeC[0], n - eyeC[1]), seed: i * 7 + 11 });
        splat(x, n, e[0] * 1.5);
        if ((i & 255) === 0) await breathe();
      }
      const capT = TREE_MAX * QD, lean = capT < rec.length * 40;
      let d1 = 560, d2 = 1500;
      const est = () => rec.reduce((a, t) => a + (t.d < d1 ? 390 : t.d < d2 ? 100 : lean ? 20 : 34), 0);
      for (let k = 0; k < 14 && est() > capT; k++) { d1 *= 0.88; d2 *= 0.88; }
      const TS = 2100, tiles = new Map();
      const buf = (x, n) => { const key = clamp(Math.floor((x + R) / TS), 0, 2) + 3 * clamp(Math.floor((n + R) / TS), 0, 2); let B = tiles.get(key); if (!B) { B = { P: [], N: [], C: [], S: [], I: [], nv: 0, tris: 0, items: 0 }; tiles.set(key, B); } return B; };
      const vx = (B, x, y, z, nx, ny, nz, r, g, b, s) => { B.P.push(x, y, z); B.N.push(nx, ny, nz); B.C.push(r, g, b); B.S.push(s); return B.nv++; };
      const blob = (B, shp, cx, cy, cz, rx, ry, rz, seed, col, ctr, sw) => { // 葉團：不規則球體；法線取「葉團球面＋整個樹冠球面」的混合，受光像一整團
        const b0 = B.nv, V = shp.v, yw = TAU * rnd(seed, 2), cs = Math.cos(yw), sn = Math.sin(yw);
        for (let i = 0; i < V.length; i++) {
          const v0 = V[i][0] * cs - V[i][2] * sn, v1 = V[i][1], v2 = V[i][0] * sn + V[i][2] * cs, j = 0.8 + 0.4 * rnd(seed, i * 7 + 3), up = 0.5 + 0.5 * v1;
          const px = cx + v0 * rx * j, py = cy + v1 * ry * j * (v1 < 0 ? ctr[4] || 0.55 : 1), pz = cz + v2 * rz * j; // ctr[4]＝下半部比例（遠級樹冠沒有樹幹，往下長到地面，不懸空）
          const nx = v0 + (px - ctr[0]) / ctr[3], ny = v1 + (py - ctr[1]) / ctr[3] + 0.4, nz = v2 + (pz - ctr[2]) / ctr[3], l = Math.hypot(nx, ny, nz) || 1, k = (0.6 + 0.56 * up) * (0.9 + 0.2 * rnd(seed + i, 11));
          vx(B, px, py, pz, nx / l, ny / l, nz / l, col[0] * k, col[1] * k, col[2] * k * (1.1 - 0.2 * up), sw * up);
        }
        for (const f of shp.f) B.I.push(b0 + f[0], b0 + f[1], b0 + f[2]);
        B.tris += shp.f.length;
      };
      const trunk = (B, x, y, z, h, r0, r1, sides, seed) => {
        const b0 = B.nv;
        for (let ring = 0; ring < 2; ring++) for (let i = 0; i < sides; i++) { const a = (i / sides) * TAU, cs = Math.cos(a), sn = Math.sin(a), rr = ring ? r1 : r0, k = (ring ? 0.8 : 1) * (0.85 + 0.3 * rnd(seed, i + ring * 9)); vx(B, x + cs * rr, y + (ring ? h : -0.8), z + sn * rr, cs, 0.15, sn, 0.21 * k, 0.155 * k, 0.105 * k, 0); }
        for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; B.I.push(b0 + i, b0 + sides + i, b0 + j, b0 + j, b0 + sides + i, b0 + sides + j); }
        B.tris += sides * 2;
      };
      const conifer = (B, x, y, z, Hh, cr, tiers, sides, seed, col, sw) => { // 針葉：一層層下垂、外緣參差的枝裙
        const yb = y + Hh * 0.13, yt = y + Hh, yaw = TAU * rnd(seed, 5);
        for (let t = 0; t < tiers; t++) {
          const f0 = t / tiers, f1 = (t + 1) / tiers, b0 = B.nv, last = t === tiers - 1, ro = cr * (1 - 0.78 * f0) * (0.9 + 0.2 * rnd(seed, t + 13)), ri = last ? 0.03 * cr : cr * (1 - 0.78 * f1) * 0.42;
          const yo = lerp(yb, yt, f0) - 0.035 * Hh * (1 - f0), yi = last ? yt : lerp(yb, yt, Math.min(1, f1 + 0.45 / tiers)), lit = 0.6 + 0.4 * f0;
          for (let i = 0; i < sides; i++) {
            const a = yaw + ((i + 0.5 * (t & 1)) / sides) * TAU, cs = Math.cos(a), sn = Math.sin(a), jg = (i & 1 ? 0.7 : 1) * (0.85 + 0.3 * rnd(seed + t, i + 17)), k = 0.9 + 0.2 * rnd(seed + i, t + 19);
            vx(B, x + cs * ro * jg, yo - (i & 1 ? 0 : 0.02 * Hh), z + sn * ro * jg, cs * 0.75, 0.66, sn * 0.75, col[0] * k * lit * 1.12, col[1] * k * lit * 1.12, col[2] * k * lit, sw * f0);
            vx(B, x + cs * ri, yi, z + sn * ri, cs * 0.45, 0.89, sn * 0.45, col[0] * k * 0.62, col[1] * k * 0.66, col[2] * k * 0.7, sw * f1);
          }
          for (let i = 0; i < sides; i++) { const o0 = b0 + i * 2, o1 = b0 + ((i + 1) % sides) * 2; B.I.push(o0, o0 + 1, o1, o1, o0 + 1, o1 + 1); }
          B.tris += sides * 2;
        }
      };
      const tree = (B, lod, x, gy, z, Hh, cr, conif, seed, dark) => {
        const tv = (0.82 + 0.36 * rnd(seed, 21)) * (dark ? 0.88 : 1), pal = conif ? CON : BRD, pc = pal[Math.min(pal.length - 1, Math.floor(rnd(seed, 23) * pal.length))], col = [pc[0] * tv, pc[1] * tv, pc[2] * tv];
        B.items++;
        if (conif) {
          if (lod === 2) trunk(B, x, gy, z, Hh * 0.3, 0.028 * Hh, 0.016 * Hh, 5, seed);
          conifer(B, x, lod === 2 ? gy : gy - Hh * 0.09, z, Hh, cr, lod === 2 ? 6 : lod === 1 ? 3 : 2, lod === 2 ? 8 : lod === 1 ? 6 : 5, seed, col, lod === 2 ? 0.1 : 0);
          return;
        }
        const ctr = [x, gy + Hh * 0.5, z, cr], sw = lod === 2 ? 0.12 : 0, side = (k, shp, n4) => { const an = TAU * (k / n4 + 0.3 * rnd(seed, 31 + k)), dd = cr * (0.5 + 0.15 * rnd(seed, 33 + k)), v = 0.88 + 0.26 * rnd(seed, 35 + k), rs = cr * (0.5 + 0.2 * rnd(seed, 37 + k)); blob(B, shp, x + Math.cos(an) * dd, gy + Hh * (0.5 + 0.14 * rnd(seed, 39 + k)), z + Math.sin(an) * dd, rs, Hh * (0.17 + 0.06 * rnd(seed, 41 + k)), rs, seed + k * 13 + 1, [col[0] * v, col[1] * v, col[2] * v], ctr, sw); };
        if (lod === 2) { trunk(B, x, gy, z, Hh * 0.5, 0.035 * Hh, 0.02 * Hh, 5, seed); blob(B, ICO, x, gy + Hh * 0.66, z, cr * 0.8, Hh * 0.3, cr * 0.8, seed, col, ctr, sw); for (let k = 0; k < 4; k++) side(k, ICO, 4); blob(B, ICO, x + cr * 0.15 * (rnd(seed, 51) - 0.5), gy + Hh * 0.84, z + cr * 0.15 * (rnd(seed, 53) - 0.5), cr * 0.48, Hh * 0.16, cr * 0.48, seed + 77, [col[0] * 1.08, col[1] * 1.08, col[2]], ctr, sw); }
        else if (lod === 1) { trunk(B, x, gy, z, Hh * 0.45, 0.035 * Hh, 0.022 * Hh, 3, seed); blob(B, ICO, x, gy + Hh * 0.64, z, cr * 0.9, Hh * 0.33, cr * 0.9, seed, col, ctr, 0); for (let k = 0; k < 2; k++) side(k, OCT, 2); }
        else { blob(B, ICO, x, gy + Hh * 0.52, z, cr * 1.05, Hh * 0.44, cr * 1.05, seed, col, [x, gy + Hh * 0.5, z, cr, 1.1], 0); if (!lean) side(0, OCT, 1); }
      };
      let done = 0;
      for (const t of rec) {
        const lod = t.d < d1 ? 2 : t.d < d2 ? 1 : 0, B = buf(t.x, t.n), s = t.seed;
        const pc = clamp(0.15 + 0.55 * ss((t.y - 120) / 260) + 0.9 * (fbm(t.x / 260 + 11, t.n / 260 - 4) - 0.5) + (t.dark ? 0.18 : 0), 0.04, 0.92), conif = rnd(s, 1) < pc; // 針葉比例：高處、西北山林較多，成片而不是逐棵亂數
        const Hm = conif ? t.hh * (0.72 + 0.28 * rnd(s, 3)) : t.hh * (0.5 + 0.22 * rnd(s, 3)), cm = conif ? t.r * (0.24 + 0.08 * rnd(s, 5)) : t.r * (lod ? 0.42 + 0.16 * rnd(s, 5) : 0.62);
        tree(B, lod, t.x, t.y - 0.6, -t.n, Hm, cm, conif, s, t.dark);
        if (lod === 0) { grove.far++; if (conif) { const an = TAU * rnd(s, 61); tree(B, 0, t.x + Math.cos(an) * t.r * 0.5, t.y - 1.2, -t.n + Math.sin(an) * t.r * 0.5, Hm * 0.78, cm * 0.9, true, s + 5, t.dark); } }
        else {
          if (lod === 2) grove.hi++; else grove.mid++;
          for (let k = 0, nk = lod === 2 ? 2 : 1; k < nk; k++) { // 伴生樹
            const an = TAU * rnd(s, 63 + k), dd = t.r * (0.5 + 1.5 * rnd(s, 65 + k)), px = t.x + Math.cos(an) * dd, pn = t.n + Math.sin(an) * dd;
            if (!okAt(px, pn)) continue;
            const c2 = rnd(s, 67 + k) < pc, sc = 0.6 + 0.25 * rnd(s, 69 + k);
            tree(B, lod, px, gY(px, pn) - 0.6, -pn, (c2 ? t.hh * 0.85 : t.hh * 0.6) * sc, (c2 ? t.r * 0.27 : t.r * 0.5) * sc, c2, s + 100 + k, t.dark);
          }
          for (let k = 0, nk = lod === 2 ? 2 : lean ? 0 : 1; k < nk; k++) { // 林緣灌叢
            const an = TAU * rnd(s, 71 + k), dd = t.r * (0.7 + 0.5 * rnd(s, 73 + k)), px = t.x + Math.cos(an) * dd, pn = t.n + Math.sin(an) * dd;
            if (!okAt(px, pn)) continue;
            const rs = 2 + 1.8 * rnd(s, 75 + k), gy2 = lowY(px, pn, rs * 0.7), v = 0.85 + 0.3 * rnd(s, 77 + k), sg = rnd(s, 79 + k) < 0.3;
            blob(B, OCT, px, gy2 + rs * 0.3, -pn, rs, rs * 0.62, rs, s + 200 + k, sg ? [0.3 * v, 0.36 * v, 0.2 * v] : [0.2 * v, 0.35 * v, 0.1 * v], [px, gy2, -pn, rs, 0.9], 0); B.items++;
          }
        }
        if ((++done & 63) === 0) await breathe();
      }
      // 河岸林帶與谷地樹群：沿實際河道兩岸（岸邊 5–40 m 的窄帶＋外側 360 m 內成塊的樹群），由雜訊決定成群與留空；針闊比例成片。
      // 離林口 320 m 內、路線 14 m 內不放；岸邊帶以較矮的闊葉為主，少擋河面。樹位同樣潑進林冠遮罩（林下地表變暗、與樹群連成一片）。
      const rip = { groups: 0, trees: 0, tris: 0 }, capR = RIPARIAN * QD, RVP = RV.pts;
      for (let i = 1, acc = 0; i < RVP.length - 1 && rip.tris < capR; i++) {
        const p = RVP[i], a = RVP[i - 1], b = RVP[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, rx = (b[1] - a[1]) / l, rn = -(b[0] - a[0]) / l;
        acc += Math.hypot(p[0] - a[0], p[1] - a[1]);
        if (acc < 34 || Math.hypot(p[0], p[1]) > R - 420) continue;
        acc = 0;
        for (let k = 0; k < 10; k++) {
          const sk = i * 37 + k * 11 + 5000, sd = k & 1 ? 1 : -1, u = rnd(sk, 1), belt = k < 4, o = p[3] + (belt ? 5 + 34 * u : 30 + 330 * u * u), x = p[0] + sd * rx * o + (rnd(sk, 2) - 0.5) * 30, n = p[1] + sd * rn * o + (rnd(sk, 3) - 0.5) * 30;
          if ((belt ? fbm(x / 55 - 3, n / 55 + 8) < 0.46 : fbm(x / 150 + 9, n / 150 - 6) < 0.55) || !okAt(x, n) || dTrail(x, n) < 14 || (!belt && geo.trail(x, n).d < 120)) continue; // 山路 120 m 內的谷地樹群留給 M17 的鄰坡補樹
          const g = gY(x, n), d = Math.hypot(x - eyeC[0], n - eyeC[1]);
          if (d < 320 || g < p[2] + 1 || g > p[2] + 45 || Math.abs(gY(x + 6, n) - g) + Math.abs(gY(x, n + 6) - g) > 7) continue;
          const lod = d < d1 ? 2 : d < d2 ? 1 : 0, Bq = buf(x, n), t0 = Bq.tris, pcn = clamp(0.2 + 1.6 * (fbm(x / 260 + 11, n / 260 - 4) - 0.5) + (belt ? -0.15 : 0.1), 0.05, 0.9), nt = lod === 2 ? 3 : 4 + Math.floor(3 * rnd(sk, 5)), gr = 9 + 16 * rnd(sk, 7);
          for (let j = 0; j < nt + 2; j++) {
            const an = TAU * rnd(sk, 20 + j), rr = gr * Math.sqrt(rnd(sk, 30 + j)) * (j < nt ? 1 : 1.25), px = x + Math.cos(an) * rr, pn = n + Math.sin(an) * rr;
            if (!okAt(px, pn)) continue;
            if (j >= nt) { const rs = 2 + 2 * rnd(sk, 50 + j), gy2 = lowY(px, pn, rs * 0.7), v = 0.85 + 0.3 * rnd(sk, 60 + j); if (gy2 > p[2] + 0.9) { blob(Bq, OCT, px, gy2 + rs * 0.3, -pn, rs, rs * 0.62, rs, sk + j, [0.22 * v, 0.37 * v, 0.11 * v], [px, gy2, -pn, rs, 0.9], 0); Bq.items++; } continue; } // 林緣灌叢
            const gp = gY(px, pn), cf = rnd(sk, 40 + j) < pcn, hh = cf ? 12 + 9 * rnd(sk, 70 + j) : (belt ? 7 : 9) + 7 * rnd(sk, 70 + j);
            if (gp < p[2] + 0.9) continue;
            tree(Bq, lod, px, gp - 0.6, -pn, hh, cf ? hh * 0.2 : hh * 0.42, cf, sk + j * 7, false); splat(px, pn, hh * 0.45); rip.trees++;
          }
          rip.tris += Bq.tris - t0; rip.groups++;
        }
        await breathe();
      }
      grove.riparian = rip;
      for (const [key, B] of tiles) {
        if (!B.nv) continue;
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(B.P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(B.N), 3)); g.setAttribute('aC', new T.BufferAttribute(new Float32Array(B.C), 3)); g.setAttribute('aS', new T.BufferAttribute(new Float32Array(B.S), 1)); g.setIndex(new T.BufferAttribute(new Uint32Array(B.I), 1));
        addMesh(g, M.tree, `m20-grove-${key}`, B.tris, { items: B.items, pad: 1 });
        grove.tris += B.tris; grove.meshes++; B.P = B.N = B.C = B.S = B.I = null;
        await breathe();
      }
      if (recS.length) { // M23：只在樣段隱藏後（470 m 外）出現，一律用遠級樹形
        const B = { P: [], N: [], C: [], S: [], I: [], nv: 0, tris: 0, items: 0 };
        for (const t of recS) { const cf = rnd(t.seed, 1) < 0.35; for (let k = 0; k < 2; k++) { const an = TAU * rnd(t.seed, 61 + k), dd = k ? t.r * 0.8 : 0; tree(B, 0, t.x + Math.cos(an) * dd, t.y - 0.9, -t.n + Math.sin(an) * dd, t.hh * (cf ? 0.8 : 0.58) * (k ? 0.75 : 1), t.r * (cf ? 0.28 : 0.5), cf, t.seed + k * 9, false); } }
        keepExtra = new T.BufferGeometry();
        for (const [nm, a, k] of [['position', B.P, 3], ['normal', B.N, 3], ['aC', B.C, 3], ['aS', B.S, 1]]) keepExtra.setAttribute(nm, new T.BufferAttribute(new Float32Array(a), k));
        keepExtra.setIndex(new T.BufferAttribute(new Uint32Array(B.I), 1)); keepExtra.computeBoundingSphere(); own.push(keepExtra);
      }
      Object.assign(grove, { cones: rec.length, d1: Math.round(d1), d2: Math.round(d2), lean });
    } else note.push('M20：找不到遠景示意樹（m3-trees），樹群未替換');
    parts.grove = grove;

    // ---------------------------------------------------------------- 遮罩圖收尾：樣段內的林冠取 M17 的 forestF；R、B 做一次 3×3 平滑後上傳
    for (let j = 0; j < MW; j++) { const n = R - j * cell; for (let i = 0; i < MW; i++) { const x = -R + i * cell; if (Math.hypot(x - eyeC[0], n - eyeC[1]) < 620 && geo.inSample(x, n)) { const [a, b] = toW(x, n), f = geo.forestF(a, b); if (f > MB[j * MW + i]) MB[j * MW + i] = Math.min(1, f); } } }
    for (const [src, ch] of [[MR, 0], [MB, 2]]) for (let j = 0; j < MW; j++) for (let i = 0; i < MW; i++) {
      let s = 0, w = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii > GN || jj > GN) continue; const k = di || dj ? 1 : 2; s += src[jj * MW + ii] * k; w += k; }
      MK[(j * MW + i) * 4 + ch] = Math.round(255 * clamp(s / w, 0, 1));
    }
    const texK = new T.DataTexture(MK, MW, MW, T.RGBAFormat);
    texK.minFilter = texK.magFilter = T.LinearFilter; texK.wrapS = texK.wrapT = T.ClampToEdgeWrapping; texK.generateMipmaps = false; texK.name = 'm20-mask'; texK.needsUpdate = true;
    U20.m20_mk.value = texK; own.push(texK);
    info.mask = { w: MW, h: MW, cell, ms: Math.round(performance.now() - tMask) };

    // ---------------------------------------------------------------- 5. 河面帶（原水面上方 6 cm；橫向 7 點：岸外淡出、岸邊、0.55 半寬、河心）
    { const RP = (api.riverPts && api.riverPts.length > 2 ? api.riverPts : RV.pts).filter((p) => Math.hypot(p[0], p[1]) <= R + 1), LAT = [-2, -1, -0.55, 0, 0.55, 1, 2], nL = LAT.length;
      if (RP.length > 2) {
        const P = [], A = [], K = [], I = [];
        let len = 0;
        RP.forEach((p, i) => {
          const a = RP[Math.max(0, i - 1)], b = RP[Math.min(RP.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, rx = (b[1] - a[1]) / l, rn = -(b[0] - a[0]) / l, t = clamp(p[2] / 100, 0, 1); // 與 m3 水面同式的橫向
          if (i) len += Math.hypot(p[0] - RP[i - 1][0], p[1] - RP[i - 1][1]);
          for (const u of LAT) { const o = Math.abs(u) > 1 ? Math.sign(u) * (p[3] + 7) : u * p[3]; P.push(p[0] + rx * o, p[2] + 0.86, -(p[1] + rn * o)); A.push(o, len, p[3]); K.push(lerp(0.04, 0.09, t), lerp(0.27, 0.4, t), lerp(0.34, 0.42, t)); }
        });
        for (let i = 0; i < RP.length - 1; i++) for (let k = 0; k < nL - 1; k++) { const o = i * nL + k; I.push(o, o + 1, o + nL, o + 1, o + nL + 1, o + nL); }
        const g = new T.BufferGeometry(), nr = new Float32Array(P.length);
        for (let i = 1; i < nr.length; i += 3) nr[i] = 1;
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(nr, 3)); g.setAttribute('aR', new T.BufferAttribute(new Float32Array(A), 3)); g.setAttribute('aK', new T.BufferAttribute(new Float32Array(K), 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(I), 1));
        M.water.side = T.DoubleSide;
        addMesh(g, M.water, 'm20-river', I.length / 3, { noShadow: true, order: 2 });
        parts.river = { pts: RP.length, tris: I.length / 3, lengthM: Math.round(len) };
      } else { parts.river = { pts: 0, tris: 0 }; note.push('M20：取不到河道折線，河面帶未建立'); } }

    // ---------------------------------------------------------------- 6. M14 林帶樹冠（m14-bt-paint-cast）：只換這一個網格的材質（複製品，關閉時掛回原材質）；樹冠外緣加小葉團打破圓球輪廓（樹冠底不加、不加碰撞）
    const crown = { m: null, mat0: null, mat: null, leaf: null, li: -1, done: false, n: 0 };
    parts.crown = { swapped: false, clumps: 0, tris: 0 };
    const crownInit = () => { // M14 的群組在本檔建置之後才掛進場景：由 update 每 30 幀找一次，找到後只建一次
      if (crown.n++ % 30) return;
      const cm = api.scene.getObjectByName('m14-bt-paint-cast');
      if (!cm) return;
      crown.m = cm; crown.done = true;
      const s0 = cm.isMesh && !Array.isArray(cm.material) ? cm.material : null;
      if (s0 && (s0.isMeshStandardMaterial || s0.isMeshLambertMaterial || s0.isMeshPhongMaterial)) {
        const mt = s0.clone(); mt.name = 'm20-crown';
        mt.onBeforeCompile = (sh, r) => {
          if (typeof s0.onBeforeCompile === 'function') s0.onBeforeCompile(sh, r);
          const A = '#include <project_vertex>', B = '#include <color_fragment>', E = '#include <emissivemap_fragment>';
          if (!sh.vertexShader.includes(A) || !sh.fragmentShader.includes(B) || !sh.fragmentShader.includes(E)) { parts.crown.shader = '接點對不上，樹冠維持原樣'; return; }
          sh.vertexShader = `varying vec3 m20_pw;\n${sh.vertexShader.replace(A, `${A}\nm20_pw = (modelMatrix * vec4(transformed, 1.0)).xyz;`)}`;
          sh.fragmentShader = CROWN20.fp + sh.fragmentShader.replace(B, B + CROWN20.col).replace(E, E + CROWN20.emis);
        };
        mt.customProgramCacheKey = () => `m20-crown|${typeof s0.customProgramCacheKey === 'function' ? s0.customProgramCacheKey() : ''}`;
        crown.mat0 = s0; crown.mat = mt; own.push(mt); parts.crown.swapped = true; info.swapped.push(cm.name);
        if (applied && cm.material === s0) cm.material = mt; // M20 已開著時直接換上
        const g0 = cm.geometry, pa = g0.getAttribute('position'), na = g0.getAttribute('normal'), ca = g0.getAttribute('color');
        if (pa && na && ca) {
          cm.updateWorldMatrix(true, false);
          const e = cm.matrixWorld.elements, nv = pa.count, cs = ca.itemSize, cap = Math.floor(900 * QD), leafy = (i) => ca.getY(i) > ca.getX(i) * 1.1, P = [], N = [], C = [], I = [];
          let nl = 0;
          for (let i = 0; i < nv; i++) if (leafy(i)) nl++;
          for (let i = 0; i < nv; i++) {
            if (!leafy(i) || rnd(i, 71) * nl > cap) continue;
            const lx = pa.getX(i), ly = pa.getY(i), lz = pa.getZ(i), ax = na.getX(i), ay = na.getY(i), az = na.getZ(i), nn = unit([e[0] * ax + e[4] * ay + e[8] * az, e[1] * ax + e[5] * ay + e[9] * az, e[2] * ax + e[6] * ay + e[10] * az]);
            if (nn[1] < -0.35) continue;
            const rr = 0.3 + 0.45 * rnd(i, 73), off = rr * (0.3 + 0.9 * rnd(i, 75)), v = 0.85 + 0.45 * rnd(i, 77), b0 = P.length / 3;
            const wx = e[0] * lx + e[4] * ly + e[8] * lz + e[12] + nn[0] * off, wy = e[1] * lx + e[5] * ly + e[9] * lz + e[13] + nn[1] * off, wz = e[2] * lx + e[6] * ly + e[10] * lz + e[14] + nn[2] * off;
            for (let q = 0; q < 6; q++) {
              const o = OCT.v[q], j = rr * (0.6 + 0.8 * rnd(i + q, 79)), m = unit([nn[0] + o[0] * 0.7, nn[1] + o[1] * 0.7, nn[2] + o[2] * 0.7]);
              P.push(wx + o[0] * j, wy + o[1] * j * 0.7, wz + o[2] * j); N.push(m[0], m[1], m[2]); C.push(ca.getX(i) * v, ca.getY(i) * v, ca.getZ(i) * v); if (cs > 3) C.push(1);
            }
            for (const f of OCT.f) I.push(b0 + f[0], b0 + f[1], b0 + f[2]);
          }
          if (I.length) {
            const lf = crown.leaf = addMesh(geomOf([['position', P, 3], ['normal', N, 3], ['color', C, cs]], I), mt, 'm20-crown-leaf', I.length / 3, { items: I.length / 24 });
            crown.li = mine.length - 1; parts.crown.clumps = I.length / 24; parts.crown.tris = I.length / 3;
            group.add(lf); meshes.push(lf); made.length = 0; info.tris += lf.userData.tris; info.meshes = mine.length; // 補掛進 M18 的群組與清單（統計、卸除沿用）
          }
        }
      }
    };

    // ---------------------------------------------------------------- 掛進 M18 的群組與清單（可見面數統計、遠近隱藏、卸除時釋放都沿用 M18 的流程）
    if (!mine.length) throw new Error('M20 沒有長出任何幾何');
    for (const m of mine) { group.add(m); meshes.push(m); }
    made.length = 0; // 之後由 M18 的卸除流程釋放
    const hide = meshes.filter((m) => /^m18-(rk-cliff|rk-far|pl-far)$/.test(m.name)), reskin = meshes.filter((m) => m.name === 'm18-rk-slope').map((m) => ({ m, mat0: m.material }));
    // 草稿線：m3 的白色虛線分區界線、規劃中路線（半透明）的淺色底帶。M20 開啟時改用 layers 藏起來（不動 visible，圖層開關照常）；彩色路線本體、已建路線與標桿都留著
    const lines = [];
    api.scene.traverse((o) => { const mt = o.material; if (!mt || !mt.color || !(o.isLine || o.isLine2)) return; if ((!o.name && (mt.dashed || mt.isLineDashedMaterial) && mt.color.getHex() === 0xffffff) || (/^m3-route-.*-band$/.test(o.name) && mt.opacity < 0.9)) lines.push({ o, mask: o.layers.mask }); });
    info.hidden = hide.map((m) => m.name).concat(cones ? ['m3-trees（count＝0）'] : [], lines.length ? [`草稿線 ${lines.length} 條`] : []);
    info.swapped = ['m3-terrain', ...(M.near ? ['m8-near-terrain'] : []), ...gsw.map((s) => s.s.m.name), ...(M.solidB ? ssw.map((s) => s.s.m.name) : []), ...(M.solidA ? solA.map((t) => t.m.name) : []), ...reskin.map((t) => t.m.name), ...take19.map((t) => t.m.name), ...(crown.mat ? [crown.m.name] : [])];
    info.tris = mine.reduce((a, m) => a + m.userData.tris, 0); info.meshes = mine.length; info.buildMs = performance.now() - t0;

    // ---------------------------------------------------------------- 開／關與狀態
    let userOn = true, applied = false, failed = false, dead = false, shown = 0, frames = 0, hostOn = false, hostA = false, groundOn = false;
    // M21 第十四步（只在 road=21，grass=0 可關）：地表著色是畫在整張地形上的，不屬於林口樣段。樣段離鏡頭 470 m 整組隱藏時，只收掉樣段的幾何與錐樹替換，地表材質、草稿線留在 M20 的狀態，遠山與平原不再退回只有頂點色的平塗，也沒有整片變色。
    // KEEP 為 false 時（沒帶 road=21），地表照舊跟著 apply 一起開關，和 M20 原版逐項相同。
    const keepGround = () => KEEP && userOn && !failed && !dead && !hostA && api.exploring(); // hostA＝使用者切回 M17／M18；離開實景回鳥瞰時也照舊還原
    function terrain(on) {
      if (on === groundOn) return;
      groundOn = info.ground = on;
      tm.material = on ? M.far : far0;
      if (M.near) np.material = on ? M.near : near0;
      for (const l of lines) l.o.layers.mask = on ? 0 : l.mask;
    }
    if (KEEP) api.keep21 = keepGround; // m17-art 的河岸地表色跟著同一個判斷
    // M23（city=0 關閉）：樣段隱藏後，樹群、河面流紋、M19／M20 岩面浮雕改由「共用同一份幾何與材質的替身」接手，錐樹不再換回來。樣段顯示時替身不畫，林口一帶的面數與畫面不變。
    const keep23 = K23 ? new T.Group() : null; let keepOn = false;
    if (K23) {
      keep23.name = 'm20-keep'; keep23.visible = false;
      const px = (g, mat, name, o = {}) => { const m = new T.Mesh(g, mat); m.name = name; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = false; Object.assign(m, o); keep23.add(m); };
      for (const m of mine) if (/^m20-(grove-|river|relief)/.test(m.name)) px(m.geometry, m.material, `${m.name}-keep`, { renderOrder: m.renderOrder, receiveShadow: m.receiveShadow });
      for (const t of take19) px(t.m.geometry, M.relief, `${t.m.name}-keep`);
      if (keepExtra) px(keepExtra, M.tree, 'm20-grove-sample-keep');
      api.scene.add(keep23);
      info.keep23 = { meshes: keep23.children.length, tris: keep23.children.reduce((a, m) => a + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0) };
      api.m20kit = { inj, std, fp: fp20, lite, qual, NRM, RGH, tree: M.tree, near: M.near, far: M.far }; // m23-*：主城岩體沿用同一套岩面著色，和兩側山體接得上
    }
    const syncKeep = () => { if (!K23) return; const on = !applied && keepGround(); if (on !== keepOn) { keepOn = on; keep23.visible = on; } if (cones) cones.count = applied || on ? 0 : count0; };
    function apply(on) {
      applied = on;
      terrain(on || keepGround());
      for (const [list, mat] of [[gsw, M.ground], [ssw, M.solidB]]) if (mat) for (const s of list) { const from = on ? s.b0 : mat, to = on ? mat : s.b0; s.s.b = to; if (s.s.m.material === from) s.s.m.material = to; } // 只有正掛著 B 材質時才換；A（M17 原材質）與降級材質不動
      if (M.solidA) for (const t of solA) if (t.m.material === (on ? t.a : M.solidA)) t.m.material = on ? M.solidA : t.a; // 其餘分區的樹幹、岩與淺水帶：同樣只在掛著原材質時才換
      for (const t of reskin) t.m.material = on ? M.rock : t.mat0;
      for (const t of take19) t.m.material = on ? M.relief : t.mat0;
      for (const m of hide) m.visible = !on;
      if (crown.mat && crown.m.material === (on ? crown.mat0 : crown.mat)) crown.m.material = on ? crown.mat : crown.mat0;
      if (cones) cones.count = on ? 0 : count0;
      mine.forEach((m, i) => { m.visible = on && i < shown; });
      syncKeep();
      info.on = on; document.body.dataset.m20Mode = on ? 'on' : 'off';
    }
    function fail(msg) {
      if (failed || dead) return;
      failed = true; info.state = 'fail'; info.errors.push(String(msg).slice(0, 600)); document.body.dataset.m20 = 'fail';
      apply(false);
      note.push(`M20 大地形已停用，維持 ${base}：${String(msg).slice(0, 160)}`);
      console.error('[M20] 停用，退回同頁基準', msg);
      if (repaint) repaint();
    }
    function update(host) { // 每幀（M18 的 B 開著且樣段顯示時才會被呼叫）：分幀亮出，畫過幾幀沒有著色器錯誤才算 ok
      if (dead) return;
      hostOn = !!host; hostA = !host;
      if (!crown.done) crownInit();
      if (!failed && (failedMsg || (errs.length > errs0 && errs.slice(errs0).some((e) => /m20/.test(e))))) fail(failedMsg || errs[errs.length - 1]);
      const want = hostOn && userOn && !failed;
      if (want !== applied) apply(want);
      if (!applied) return;
      if (shown < mine.length) { shown = Math.min(mine.length, shown + 3); mine.forEach((m, i) => { m.visible = i < shown; }); }
      else if (info.state === 'loading' && ++frames >= 4) { info.state = 'ok'; document.body.dataset.m20 = 'ok'; if (repaint) repaint(); }
      if (crown.leaf) { let v = crown.li < shown && crown.m.material === crown.mat; for (let o = crown.m; o && v; o = o.parent) v = o.visible; crown.leaf.visible = v; } // 小葉團跟著原樹冠網格顯示
    }
    const set = (on) => { on = !!on; if (on !== userOn) { userOn = on; info.switches++; const want = hostOn && userOn && !failed; if (want !== applied) apply(want); } return userOn; };
    tm.onBeforeRender = () => { if (applied && !(m17.group.visible && group.visible)) apply(false); if (KEEP) { if (failedMsg && !failed) fail(failedMsg); const w = applied || keepGround(); if (w !== groundOn) { terrain(w); if (!api.exploring()) api.invalidate(); } syncKeep(); } }; // 鳥瞰只在有變動時重畫：剛離開實景的那一幀已用舊材質畫完，要再畫一次 // KEEP：直接從城門一側開頁、樣段從沒顯示過時，也由這裡掛上地表材質。以下是原本的說明：樣段整組隱藏（離開 470 m、進城）時 M18 不再呼叫 update：這裡把地表、錐樹還原，城鎮與其他區域照舊
    function paint({ ui, tag, bA, bB, folded }) {
      const on = userOn && !failed;
      ui.setAttribute('aria-label', 'M20 大地形整合 開／關');
      bA.textContent = '關'; bB.textContent = '開';
      bA.title = `關閉 M20：顯示同頁基準 ${base}（不動鏡頭與位置；要對照 M19 請另開不帶 land=20 的網址）`; bB.title = 'M20 大地形整合：地表岩面與崖腳、草甸河岸、樹群、河面（land=20）';
      tag.textContent = failed ? `M20 未啟用｜顯示 ${base}` : folded ? (on ? 'M20' : 'M20 關') : on ? 'M20 大地形整合｜開' : `M20 關｜同頁基準 ${base}`;
      tag.style.color = failed ? '#ffb4a8' : on ? '#c9f2b0' : '#bfe3ff';
      bB.disabled = failed; bB.style.opacity = failed ? '.4' : '1';
      bA.setAttribute('aria-pressed', String(!on)); bB.setAttribute('aria-pressed', String(on));
      bA.style.background = !on ? 'rgba(120,180,255,.35)' : 'transparent'; bB.style.background = on ? 'rgba(150,220,120,.35)' : 'transparent';
    }
    function drop() {
      if (dead) return;
      dead = true; apply(false); // 先標記再還原：keepGround 才會放手
      if (KEEP) delete api.keep21;
      if (K23) { keep23.removeFromParent(); delete api.m20kit; }
      delete tm.onBeforeRender;
      delete document.body.dataset.m20; delete document.body.dataset.m20Mode;
    }
    info.set = set; info.toggle = () => set(!userOn);
    const label = `\nM20 大地形整合（land=20）：地表著色換掛 ${info.swapped.length} 個網格｜新增 ${mine.length} 網格／${(info.tris / 1e3).toFixed(1)}k 面（浮雕 ${parts.relief.map((t) => `${t.id} ${(t.tris / 1e3).toFixed(1)}k@${t.cell} m`).join('、')}；崖腳岩 ${(BK.rock.tris / 1e3).toFixed(1)}k＋植被 ${(BK.plant.tris / 1e3).toFixed(1)}k；樹群 ${grove.cones} 處／${(grove.tris / 1e3).toFixed(1)}k 面，近 ${grove.hi}・中 ${grove.mid}・遠 ${grove.far}；河面 ${((parts.river.tris || 0) / 1e3).toFixed(1)}k；路緣 草叢 ${verge.tufts}・花簇 ${verge.flowers}・落葉 ${verge.litter}・零件 ${verge.kit}・盤根 ${verge.roots}；河岸谷地樹群 ${grove.riparian ? `${grove.riparian.groups} 群／${grove.riparian.trees} 棵` : '無'}）｜隱藏 ${info.hidden.join('、') || '無'}｜遮罩 ${MW}² ${info.mask.ms} ms｜建置 ${info.buildMs.toFixed(0)} ms（分段）`;
    return { update, set, paint, drop, fail, mode: () => (userOn && !failed ? 'M20' : 'M20off'), info, label };
  } catch (e) {
    for (const g of made) { try { g.dispose(); } catch (e2) { /* 已釋放 */ } }
    throw e; // 網址仍保留 land=20：重新載入會再試一次；畫面與狀態由 m18-art 標成未啟用
  }
}
