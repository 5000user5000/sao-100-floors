// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M33：其餘石紋與道路鋪面換材（pave=0 關閉；需要 stone 開著）。human_reviewed: false
// ★ 要換哪裡用哪一種鋪面：只改下面 PAVE_USE 那一行。樣式清單在 m33-gen.js（P1–P8），樣本圖 floors/floor-038/M33_PAVING_SWATCHES.jpg。
// 做的事：
//   1. 一張貼圖陣列 h33：第 0 層＝牆面 02 粗鑿方石（城牆），其後是用到的鋪面。鋪面每像素：R、G＝法線 xy，B＝明暗（÷平均），A＝石面高低（0＝縫底）。
//   2. m24-ground（城內地面，仍是一張網格一個材質）：每個位置屬於哪一區寫在 c24T 的 A 頻道，著色器先決定「這裡是哪一種」再取樣一次。
//   3. m13 工坊街鋪面、m21 下山道石路與洞內石板地、m21 石件、m22 城外房舍石材、m23 城牆／擋土牆／石件：各自的材質改取這裡的石紋。
// 舊圖 floor-001 的 castle_stone、cobble 不再出現在石頭與路面上；castle_stone 只剩 m25／m27 拿去做灰泥的大片髒污。
import { GLSL30, BASE, HOUSE, pack30 } from './m30-stone.js';
import { PAVES } from './m33-gen.js';

export const pave33 = (q) => q.get('pave') !== '0';
// 區域：[樣式, 平均色, 旋轉角度]。角度是城軸座標：0＝石塊長邊沿主道方向，90＝橫過主道。前 16 個可以用在城內地面，順序不要動（編號寫進貼圖）
export const PAVE_USE = {
  yard:   ['P5', '#aea28b', 0],  // 0 其餘零星鋪面（屋腳碎石、後院）
  main:   ['P2', '#bdb199', 90], // 1 主道
  walk:   ['P7', '#b3a78f', 0],  // 2 主道兩側店前步道
  square: ['P1', '#c1b59d', 0],  // 3 廣場、親水廣場、重要建築門前
  street: ['P3', '#b1a58d', 90], // 4 一般街道
  alley:  ['P5', '#ada18a', 0],  // 5 巷弄
  rich:   ['P4', '#bbae94', 0],  // 6 富人區（街道與庭園步道）
  craft:  ['P8', '#a99d87', 0],  // 7 工坊街與工坊區
  sill:   ['P7', '#a4987f', 0],  // 8 屋基四周與門前石
  park:   ['P6', '#b3a88f', 0],  // 9 公園步道、池邊
  cave:   ['P6', '#b0a58f', 0],  // 10 洞內平台
  lane:   ['P3', '#aba08a', 0],  // 11 洞內小路
  court:  ['P1', '#b5aa94', 0],  // 12 洞內公共空間（低台圓場、匠人頂）
  diagA:  ['P3', '#b1a58d', 0],  // 13–15 三條斜街：角度載入時依街道方向自動算
  diagB:  ['P3', '#b1a58d', 0],
  diagC:  ['P3', '#b1a58d', 0],
  road:   ['P8', '#aa9e88', 0],  // 16 城外與下山道石路
  tunnel: ['P6', '#a99f8b', 0],  // 17 下山道山洞裡的石板地
  deck:   ['P7', '#b3a891', 0],  // 18 下山道平台、涼亭等鋪面
};
export function force33(id) { if (!PAVES.some((p) => p.id === id)) return false; for (const u of Object.values(PAVE_USE)) u[0] = id; return true; } // 網址 pave=P1…P8：整座城暫時都用同一種，方便在現場比較
const KEYS = Object.keys(PAVE_USE), ID = Object.fromEntries(KEYS.map((k, i) => [k, i]));
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), hex = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)), f4 = (v) => v.toFixed(4), v3 = (c) => `vec3(${c.map(f4).join(', ')})`;
export const usedStyles = () => [...new Set(KEYS.map((k) => PAVE_USE[k][0]))].sort();
const CITY = '#d0c39f'; // 城牆 02 的底色（同 M30：天光偏藍，先補暖，背光面才不會變成冷灰）

// ---------------------------------------------------------------- 貼圖
export function pack33(r) { // 鋪面：m29-gen 的結果（帶 mask）→ R、G 法線，B 明暗，A 石面高低
  const n = r.S * r.S, L = Float32Array.from({ length: 256 }, (_, i) => lin(i / 255)), o = new Uint8Array(n * 4); let m = 0; const y = (i) => 0.3 * L[r.col[i]] + 0.5 * L[r.col[i + 1]] + 0.2 * L[r.col[i + 2]];
  for (let i = 0; i < n * 4; i += 4) m += y(i) / n; for (let i = 0; i < n * 4; i += 4) { o[i] = r.nor[i]; o[i + 1] = r.nor[i + 1]; o[i + 2] = Math.max(0, Math.min(255, ((y(i) / m - 0.6) / 0.75) * 255 + 0.5)); o[i + 3] = r.col[i + 3]; } return o;
}
export { pack30 };
let job = null;
export function loadPave33(T, S = 2048, aniso = 8, lanes = 3) { // 排隊用 lanes 個背景工作算（每張 2048 要兩百多 MB 暫存，不能一次全開）
  if (job) return job; const t0 = performance.now(), ids = ['W02', ...usedStyles()], D = new Uint8Array(S * S * 4 * ids.length); let next = 0;
  const lane = () => new Promise((ok, no) => { let w; try { w = new Worker(new URL('./m33-worker.js', import.meta.url), { type: 'module' }); } catch (e) { no(e); return; } const end = (f, v) => { w.terminate(); f(v); }, go = () => { if (next >= ids.length) { end(ok); return; } const i = next++; w.onmessage = (e) => { if (e.data.error) { end(no, new Error(`M33 石紋 ${ids[i]}：${e.data.error}`)); return; } D.set(e.data.px, i * S * S * 4); go(); }; w.postMessage({ id: ids[i], S }); }; w.onerror = (e) => end(no, new Error(`M33 石紋產生失敗：${e.message || 'Worker 無法載入'}`)); go(); });
  job = Promise.all(Array.from({ length: Math.min(lanes, ids.length) }, lane)).then(() => { const t = new T.DataArrayTexture(D, S, S, ids.length); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.name = 'm33-stone'; t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; t.image.data = null; }; /* 上傳後放掉主記憶體那一份（2048 時約 150 MB）；繪圖環境遺失時本頁本來就要求重新載入，不會再上傳 */ return { tex: t, S, ids, ms: Math.round(performance.now() - t0) }; });
  job.catch(() => { job = null; }); return job;
}

// ---------------------------------------------------------------- 著色器共用段
// pv33(公尺座標, 區域編號, x／y 導數, 輸出法線) → 顏色；A＝石面高低。st33：城牆 02（格式同 st30）
export function glsl33() {
  const L = ['W02', ...usedStyles()], tile = (s) => PAVES.find((p) => p.id === s).tile; for (const k of KEYS) if (!PAVES.some((p) => p.id === PAVE_USE[k][0])) throw new Error(`M33：${k} 指定了不存在的鋪面 ${PAVE_USE[k][0]}`);
  return `
uniform highp sampler2DArray h33;
const vec4 P33[${KEYS.length}] = vec4[](${KEYS.map((k) => { const [s, , a] = PAVE_USE[k], r = (a * Math.PI) / 180; return `vec4(${L.indexOf(s)}.0, ${f4(1 / tile(s))}, ${f4(Math.cos(r))}, ${f4(Math.sin(r))})`; }).join(', ')});
const vec3 C33[${KEYS.length}] = vec3[](${KEYS.map((k) => v3(hex(PAVE_USE[k][1]).map((v, i) => v * [1.05, 1, 0.88][i]))).join(', ')});
vec4 pv33(vec2 m, int k, vec2 dx, vec2 dy, out vec3 n) { vec4 u = P33[k]; mat2 r = mat2(u.z, -u.w, u.w, u.z) * 1.0; vec4 t = textureGrad(h33, vec3(r * m * u.y, u.x), r * dx * u.y, r * dy * u.y); vec2 q = t.rg * 2.0 - 1.0; n.xy = q * r; n.z = sqrt(max(0.05, 1.0 - dot(q, q))); return vec4(C33[k] * (0.6 + 0.75 * t.b), t.a); }
vec3 st33(vec2 m, vec2 dx, vec2 dy, out vec3 n) { vec4 t = textureGrad(h33, vec3(m * 0.25, 0.0), dx * 0.25, dy * 0.25); n.xy = t.rg * 2.0 - 1.0; n.z = sqrt(max(0.05, 1.0 - dot(n.xy, n.xy))); float h = sqrt(0.85 + 0.4 * t.a); return (0.6 + 0.75 * t.b) * vec3(h, 1.0, 1.0 / h); }
// 整塊的條石（壓頂、踏步、緣石、立柱）：只有每 1.15 m 一道橫縫，沒有砌縫。x＝沿長邊的公尺數
vec3 cp33(float x, float w) { float c = floor(x / 1.15), f = abs(x - (c + 0.5) * 1.15), l = smoothstep(0.571 - w, 0.571 + w * 0.5, f) * (1.0 - smoothstep(0.03, 0.12, w)), h = fract(sin(mod(c, 251.0) * 12.9898) * 43758.5453); return vec3((0.965 + 0.07 * h) * (1.0 - 0.26 * l)); }
`;
}
const blank = (T) => { const f = (a, n) => { const t = new T.DataTexture(new Uint8Array(a), 1, 1, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; t.name = n; return t; }; return blank.t || (blank.t = { map: f([255, 255, 255, 255], 'm33-white'), nor: f([128, 128, 255, 255], 'm33-flat') }); }; // 佔位貼圖：讓 three 仍產生 uv 與切線空間，但不再取舊圖
const bare = (T, m) => { const b = blank(T); m.map = b.map; m.normalMap = b.nor; m.roughnessMap = null; m.roughness = 0.93; return m; };
const patch = (s, a, b) => { if (!s.fragmentShader.includes(a)) throw new Error(`M33：著色器接點不見了（${a.slice(0, 40)}）`); s.fragmentShader = s.fragmentShader.replace(a, () => b); };
const safe = (s, name, fn) => { const fs = s.fragmentShader; try { fn(); } catch (e) { s.fragmentShader = fs; if (window.__m33) Object.assign(window.__m33, { state: 'part', error: `${name}：${e.message}` }); console.warn(`[M33] ${name}的鋪面未啟用，沿用舊鋪面`, e); } }; // 別的檔案改了著色器、接點對不上時，只退掉這一塊，不讓整片地面畫不出來
const NMAP ='#include <normal_fragment_maps>', NOUT = '#ifdef USE_NORMALMAP_TANGENTSPACE\n\tnormal = normalize(tbn * n33);\n#endif';

// ---------------------------------------------------------------- 1. m23-stone：城牆、擋土牆、護欄、樹穴、水池、石件
// 每個面的石種在 aW.w：64＋8×(石種＋1)＋原值（編碼在 m33-mark.js）；M30 的院牆與明渠是 8×(石種＋1)＋原值。0–3＝01／04／07／08、4＝02、5＝整塊條石；沒帶的一律 04
export function wallMat33(T, stone, S30, S33, uNA) {
  bare(T, stone); stone.name = 'm23-stone33'; stone.color.setRGB(1, 1, 1); const G = glsl33();
  stone.onBeforeCompile = (s) => { Object.assign(s.uniforms, { c23N: uNA, h30: { value: S30.tex }, h33: { value: S33.tex } });
    s.vertexShader = `attribute vec4 aW; varying vec4 vW23;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvW23 = aW;');
    s.fragmentShader = `uniform sampler2D c23N; varying vec4 vW23; vec3 n33 = vec3(0.0, 0.0, 1.0);\n${GLSL30}${G}\n${s.fragmentShader}`;
    patch(s, '#include <map_fragment>', `{ vec2 p = vMapUv * 1.8, dx = dFdx(p), dy = dFdy(p); vec4 na = texture2D(c23N, p * 0.0131 + 0.1), nb = texture2D(c23N, p * 0.059 + 0.43), nc = texture2D(c23N, p * 0.29 + 0.17);
  float w = vW23.w > 63.0 ? vW23.w - 64.0 : vW23.w, k = floor((w + 0.5) / 8.0) - 1.0; vec3 st;
  if (k < -0.5) k = 1.0;
  if (k > 4.5) st = ${v3(hex('#c4b896'))} * cp33(p.x, length(vec2(dx.x, dy.x)) + 0.006) * (0.96 + 0.08 * nc.b);
  else if (k > 3.5) st = ${v3(hex(CITY))} * st33(p, dx, dy, n33);
  else st = st30(p, k, dx, dy, n33) * (k < 0.5 ? ${v3(HOUSE[0])} : k < 1.5 ? ${v3(HOUSE[1])} : k < 2.5 ? ${v3(HOUSE[2])} : ${v3(HOUSE[3])});
  st *= (0.93 + 0.14 * na.b) * (0.97 + 0.06 * nb.b) * mix(vec3(1.02, 1.0, 0.965), vec3(0.985, 1.0, 1.02), smoothstep(0.3, 0.7, na.a));
  float sk = smoothstep(0.50, 0.76, texture2D(c23N, vec2(p.x * 0.083, p.y * 0.0047) + 0.23).b * 0.6 + texture2D(c23N, vec2(p.x * 0.31, p.y * 0.013) + 0.6).a * 0.4);
  st *= 1.0 - 0.18 * sk * min(vW23.y, 1.0) * smoothstep(0.35, 0.65, na.a * 0.5 + nb.b * 0.5) - 0.24 * max(0.0, vW23.y - 1.0) * (0.45 + 0.75 * nc.b);
  st = mix(st, st * vec3(0.66, 0.70, 0.52), clamp(vW23.z, 0.0, 1.0) * smoothstep(0.34, 0.66, nc.b * 0.45 + nb.a * 0.55) * 0.65);
  diffuseColor.rgb *= st; }`);
    patch(s, NMAP, NOUT); patch(s, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vec3(0.20, 0.188, 0.168);'); };
  stone.customProgramCacheKey = () => 'm23-stone33'; return stone;
}
export function unmark33(g) { const a = g.attributes.aW; if (!a) return; for (let i = 0; i < a.count; i++) if (a.getW(i) > 63) { const w = a.getW(i) - 64; a.setW(i, w - 8 * Math.floor(w / 8)); } a.needsUpdate = true; } // 石紋算不出來：拿掉 M33 的石種，舊材質才讀得懂

// ---------------------------------------------------------------- 2. m24-ground：城內地面
export function paint33(P, W2, px, nu, nv, BOX, RES) { // 把區域編號寫進 c24T 的 A 頻道（取用時不做內插）
  const set = (u0, u1, v0, v1, f) => { const i0 = Math.max(0, Math.floor((u0 - BOX[0]) / RES)), i1 = Math.min(nu, Math.ceil((u1 - BOX[0]) / RES)), j0 = Math.max(0, Math.floor((v0 - BOX[2]) / RES)), j1 = Math.min(nv, Math.ceil((v1 - BOX[2]) / RES)); for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const k = f(BOX[0] + (i + 0.5) * RES, BOX[2] + (j + 0.5) * RES); if (k !== undefined) px[(j * nu + i) * 4 + 3] = k; } };
  const inR = (u, v, r) => u > r[0] && u < r[1] && v > r[2] && v < r[3], line = (s, w, id) => { for (const p of P.resample(s.P, 0.7)) set(p[0] - w, p[0] + w, p[1] - w, p[1] + w, (u, v) => (Math.hypot(u - p[0], v - p[1]) < w ? id : undefined)); };
  set(BOX[0], BOX[1], BOX[2], BOX[3], (u, v) => (u > 250 ? ID.cave : u < 3 ? ID.main : P.plain && u > 140 && u < 246 && v > 100 ? ID.craft : ID.yard));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) if (BOX[0] + (i + 0.5) * RES < 3 && Math.abs(BOX[2] + (j + 0.5) * RES) < 6) { const o = (j * nu + i) * 4; px[o] = 255; px[o + 1] = px[o + 2] = 0; } // 城門口甬道：原本石鋪與土斑駁相間，新石板下像補丁，改成鋪滿
  const D = P.plain ? P.data : null, rich = D && D.rich.r, craft = (u, v) => u > 140 && u < 246 && v > 100; // 工坊區：工坊前小廣場以東北，含工坊街
  if (D) { set(...rich, () => ID.rich); for (const g of P.greens) set(...g.r, () => ID.park); for (const q of P.pools) set(q.r[0] - 6, q.r[1] + 6, q.r[2] - 6, q.r[3] + 6, () => (q.id === 'main' ? ID.square : ID.park)); }
  const diag = []; for (const s of [...P.streets].reverse()) { if (s === P.streets[0]) continue; const a = s.P[0], b = s.P[s.P.length - 1], an = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, off = Math.abs(((an % 90) + 90) % 90 - 45); let id = s.alley ? ID.alley : ID.street; if (!s.alley && off < 32 && diag.length < 3) { id = ID.diagA + diag.length; const k = ['diagA', 'diagB', 'diagC'][diag.length]; PAVE_USE[k] = [PAVE_USE[k][0], PAVE_USE[k][1], Math.round((an + 90) * 10) / 10]; diag.push(s.name); }
    const w = s.h + 1.1; for (const p of P.resample(s.P, 0.7)) set(p[0] - w, p[0] + w, p[1] - w, p[1] + w, (u, v) => { if (Math.hypot(u - p[0], v - p[1]) >= w) return undefined; if (s.alley) return id; return rich && inR(u, v, rich) ? ID.rich : craft(u, v) && id < ID.diagA ? ID.craft : id; }); }
  set(0, 249.8, -12.4, 12.4, (u, v) => (Math.abs(v) < 8 ? ID.main : u > 61 && u < 214.5 ? ID.walk : undefined));
  for (const q of P.squares) if (q.r) set(...q.r, () => ID.square); else set(q.c[0] - q.rad, q.c[0] + q.rad, q.c[1] - q.rad, q.c[1] + q.rad, (u, v) => (Math.hypot(u - q.c[0], v - q.c[1]) < q.rad ? ID.square : undefined));
  if (D) for (const r of [...D.pub, ...(D.front || []).map((q) => q.r)]) set(...r, () => ID.square);
  for (const s of P.lanes) line(s, s.h + 0.5, ID.lane);
  for (const q of P.courts) set(q.c[0] - q.ru - 1, q.c[0] + q.ru + 1, q.c[1] - q.rv - 1, q.c[1] + q.rv + 1, (u, v) => (((u - q.c[0]) / q.ru) ** 2 + ((v - q.c[1]) / q.rv) ** 2 < 1.03 ? ID.court : undefined));
  return diag;
}
export function groundMat33(T, m, S33, { plain, box, res }) { // 接在 m24-build（與 m26-build 的 groundMat）之後；只換石鋪的部分，草、土、菜圃不動
  const f = m.onBeforeCompile, ck = m.customProgramCacheKey(), G = glsl33();
  m.onBeforeCompile = function (s, r) { f.call(m, s, r); s.uniforms.h33 = { value: S33.tex }; safe(s, '城內地面', () => { const cut =(a, b, t) => { const i = s.fragmentShader.indexOf(a), j = s.fragmentShader.indexOf(b, i + 1); if (i < 0 || j < 0) throw new Error(`M33：地面著色器接點不見了（${a.slice(0, 30)}）`); s.fragmentShader = s.fragmentShader.slice(0, i) + t + s.fragmentShader.slice(j); };
    cut('vec3 fA = texture2D(c24F', 'vec3 ea24', `vec4 z33 = vec4(0.0); float e33, ov33 = 0.0; int k33 = zn33(q24, e33);
${plain ? `  if (q24.x > 0.05 && q24.x < 249.9 && abs(q24.y) < 249.5) { z33 = texture2D(c26T, (q24 - vec2(0.0, -250.0)) / vec2(252.0, 500.0)); float m33 = max(z33.g, z33.b), w = clamp(fwidth(m33), 0.02, 0.5); ov33 = smoothstep(0.5 - w, 0.5 + w, m33); if (z33.b > 0.5) { k33 = ${ID.sill}; e33 = 1.0; } else if (z33.g > 0.5) { k33 = ${ID.square}; e33 = 1.0; } }
` : ''}  vec4 s33 = pv33(q24, k33, dFdx(q24), dFdy(q24), n33); float nr33 = 1.0 - smoothstep(14.0, 45.0, cd24);
  float wp33 = clamp(wf24 + wc24, 0.0, 1.0); wp33 = max(smoothstep(0.30, 0.70, wp33 + (s33.a - 0.75) * 0.9 * wp33 * (1.0 - wp33) * 4.0 * nr33), ov33);
  float ln33 = 1.0 - smoothstep(0.02, 0.055, min(e33, 1.6 * min(abs(z33.b - 0.5), z33.b > 0.5 ? 1.0 : abs(z33.g - 0.5)))); // 兩種鋪面的交界、屋基與廣場外緣：一道細縫
  wf24 = wp33; wc24 = 0.0; wg24 = (1.0 - wp33) * smoothstep(0.34, 0.62, t24.b + j24 * 1.1);
  vec3 fl24 = s33.rgb * mix(vec3(0.965, 0.96, 0.95), vec3(1.03, 1.02, 1.0), n3.r) * (0.94 + 0.12 * n1.b) * (0.985 + 0.03 * n2.a) * (1.0 - 0.30 * ln33 * nr33), co24 = vec3(0.0);
  `);
    if (plain) { cut('{ vec3 a = texture2D(c24F, q24 / 4.4', '{ float row = abs(', ''); }
    cut('vec2 b24 = (texture2D(c24FN', 'vec3 w24', 'vec2 b24 = n33.xy * 0.62 * wf24; ');
    s.fragmentShader = `vec3 n33 = vec3(0.0, 0.0, 1.0);\n${G}${s.fragmentShader}`; const a = 'void main() {'; patch(s, a, `int id33(ivec2 i) { return int(texelFetch(c24T, clamp(i, ivec2(0), textureSize(c24T, 0) - 1), 0).a * 255.0 + 0.5); }
int zn33(vec2 q, out float e) { vec2 p = (q - vec2(${box[0].toFixed(1)}, ${box[2].toFixed(1)})) * ${(1 / res).toFixed(1)} - 0.5; ivec2 i = ivec2(floor(p)); vec2 f = fract(p); int a = id33(i), b = id33(i + ivec2(1, 0)), c = id33(i + ivec2(0, 1)), d = id33(i + 1); e = 1.0; if (a == b && a == c && a == d) return a;
  vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y); float A = w.x + (b == a ? w.y : 0.0) + (c == a ? w.z : 0.0) + (d == a ? w.w : 0.0), B = w.y + (c == b ? w.z : 0.0) + (d == b ? w.w : 0.0), C = w.z + (d == c ? w.w : 0.0), D = w.w; int k = a; float t = A; if (b != a && B > t) { t = B; k = b; } if (c != a && c != b && C > t) { t = C; k = c; } if (d != a && d != b && d != c && D > t) { t = D; k = d; } e = 2.0 * t - 1.0; return k; } // 四格投票：邊界是平滑的線，不是鋸齒
${a}`); }); };
  m.customProgramCacheKey = () => `${ck}|p33`; return m;
}

// ---------------------------------------------------------------- 3. m13 工坊街鋪面（卵石道、廣場石板、緣石）
export function streetPave33(T, m, S33, U, stone) { // U＝c24O、c24A（世界座標→城軸）
  const c = bare(T, m.clone()), G = glsl33(); c.name = `${m.name}33`; c.color.setRGB(1, 1, 1); c.userData = { ...m.userData }; delete c.userData.c23;
  c.onBeforeCompile = (s) => { Object.assign(s.uniforms, { h33: { value: S33.tex }, c24O: U.c24O, c24A: U.c24A }); s.vertexShader = `varying vec3 vP33;\n${s.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\n\tvP33 = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = `uniform vec4 c24O, c24A; varying vec3 vP33; vec3 n33 = vec3(0.0, 0.0, 1.0); vec2 q33;\n${G}\n${s.fragmentShader}`; // 緣石與街心排水石是 0.5–0.7 m 寬的長條（位置同 m13-street 的鋪面段），用整塊條石
    patch(s, '#include <map_fragment>', `{ vec2 e = vP33.xz - c24O.xy; q33 = vec2(dot(e, c24A.xy), dot(e, c24A.zw)); vec2 dx = dFdx(q33), dy = dFdy(q33); ${stone ? `if (q33.x > 160.9 && q33.x < 232.1 && (abs(q33.y - 175.5) < 0.37 || abs(q33.y - 171.75) < 0.27 || abs(q33.y - 179.25) < 0.27)) diffuseColor.rgb *= C33[${ID.craft}] * 1.08 * cp33(q33.x, length(vec2(dx.x, dy.x)) + 0.006); else ` : ''}diffuseColor.rgb *= pv33(q33, ${stone ? ID.square : ID.craft}, dx, dy, n33).rgb; }`);
    patch(s, NMAP, '{ vec3 w = vec3(n33.x * c24A.x + n33.y * c24A.z, 0.0, n33.x * c24A.y + n33.y * c24A.w); normal = normalize(normal + (viewMatrix * vec4(w, 0.0)).xyz * 0.8); }'); };
  c.customProgramCacheKey = () => `m13-pave33${stone ? 's' : ''}`; return c;
}

// ---------------------------------------------------------------- 4. m21 下山道與 m22 城外
// 石路（石鋪與土混合的那個材質）：在 m21-art 的 onBeforeCompile 之後呼叫
export function roadShader33(s, S33) { s.uniforms.h33 = { value: S33.tex }; safe(s, '下山道石路', () => { s.fragmentShader = `vec3 n33 = vec3(0.0, 0.0, 1.0);\n${glsl33()}\n${s.fragmentShader}`;
  patch(s, 'vec4 rdS = texture2D(map, vMapUv);', `vec2 r33 = vec2(vRd.x, vRd.y); vec4 rdS = pv33(r33, ${ID.road}, dFdx(r33), dFdy(r33), n33); rdS.rgb *= 0.95 + 0.10 * rdN(vRd * 0.13);`);
  patch(s, 'rdJ = 1.0 - smoothstep(0.18, 0.5, dot(rdS.rgb, vec3(0.299, 0.587, 0.114)));', 'rdJ = 1.0 - smoothstep(0.15, 0.85, rdS.a);');
  if (s.fragmentShader.includes('mix( texture2D( normalMap, vNormalMapUv ), texture2D( m21DN')) s.fragmentShader = s.fragmentShader.replaceAll('mix( texture2D( normalMap, vNormalMapUv ), texture2D( m21DN', 'mix( vec4(n33 * 0.5 + 0.5, 1.0), texture2D( m21DN'); }); }
// 其他材質：mode＝'pave'（use＝區域名稱，uv×tile＝公尺）或 'stone'（04 亂石；頂點屬性 aK33：0＝04、1＝平放的石面用鋪面 use、2＝整塊條石）
export function wrap33(T, m, S30, S33, { mode, use = 'deck', tile, kind = false }) {
  const f = m.onBeforeCompile, ck = m.customProgramCacheKey(), G = glsl33(), t = tile.toFixed(3); bare(T, m); m.color.setRGB(1, 1, 1);
  m.onBeforeCompile = function (s, r) { f.call(m, s, r); s.uniforms.h33 = { value: S33.tex }; if (mode === 'stone') s.uniforms.h30 = { value: S30.tex }; if (kind) s.vertexShader = `attribute float aK33; varying float vK33;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvK33 = aK33;');
    s.fragmentShader = `${kind ? 'varying float vK33;\n' : ''}vec3 n33 = vec3(0.0, 0.0, 1.0);\n${mode === 'stone' ? GLSL30 : ''}${G}\n${s.fragmentShader}`; const pv = `pv33(p, ${ID[use]}, dx, dy, n33).rgb`, st = `st30(p, 1.0, dx, dy, n33) * ${v3(HOUSE[1])}`;
    patch(s, '#include <map_fragment>', `{ vec2 p = vMapUv * ${t}, dx = dFdx(p), dy = dFdy(p); diffuseColor.rgb *= ${mode === 'pave' ? pv : kind ? `vK33 > 1.5 ? ${v3(hex('#c4b896'))} * cp33(p.x, length(vec2(dx.x, dy.x)) + 0.006) : vK33 > 0.5 ? ${pv} : ${st}` : st}; }`); patch(s, NMAP, NOUT); };
  m.customProgramCacheKey = () => `${ck}|w33${mode}${use}${kind ? 'k' : ''}${t}`; m.needsUpdate = true; return m;
}
