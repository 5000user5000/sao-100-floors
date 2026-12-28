// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M30 主城石紋：四種石牆的貼圖、每棟該用哪一種、著色器片段（stone=0 關閉）。human_reviewed: false
// 石紋由 m29-gen.js 產生（層主選 01／04／07／08，其餘樣式保留在那裡）。四種疊成一張貼圖陣列，所有房屋共用一個取樣器，換石種不多一次 draw call。
//   貼圖每像素：R、G＝法線 xy，B＝明暗（÷平均，0.6–1.35），A＝冷暖（紅藍比，0.85–1.25）。只存「相對平均」的變化，顏色由頂點色（BASE 或加染後的 col）決定。
//   每棟只帶兩個數：石種 st（0–3）與灰泥髒污 dt（0–15），塞在 aC 第四欄原本沒用到的低 4 位元（種類 ×16＋低位）：石面放 st、灰泥放 dt。
// m25（遠景級）、m27（近景級）、m13 工坊街、m23 石材（只有院牆與渠壁）、m28（重要建築）都從這裡取，遠近兩級的石紋、位置、剝落因此完全相同。
import { plan24 } from './m24-flag.js';
export const stone30 = (q) => q.get('stone') !== '0' && plan24(q); // 主網址預設開；真正啟用還要 lod25 成功（見 m3.js）
export const ORDER = ['01', '04', '07', '08'], ST = { ashlar: 0, rubble: 1, white: 2, honey: 3 }, TILE30 = 4;
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), hex = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
export const BASE = ['#d1c7af', '#cbc0a8', '#e8e3d6', '#d7c196'].map(hex); // 各石紋自己的平均色（1024 實測）
export const HOUSE = BASE.map((c, i) => { const w = [[1.09, 1.01, 0.84], [1.09, 1.01, 0.84], [1.05, 1.02, 0.93], [1.06, 1, 0.86]][i]; return c.map((v, k) => Math.min(1, v * w[k])); }); // 用在房屋上的底色：城內天光偏藍，背光面會讓暖灰石變冷灰，先補暖到接近樣本頁看到的顏色
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), arr = (c) => (Array.isArray(c) ? c : [c.r, c.g, c.b]), clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------------------------------------------------------------- 每棟的石種與髒污
// B：m135-city 交給 m25-houses 的建物（或 m27-spec.makeB 的結果）。o.alley＝門開在巷弄、o.rich＝富人區內、o.nearRich＝富人區外圍、o.main＝離主道中線幾公尺、o.lock＝不抽白刷（檢視頁指定牆面時）
export function skin30(B, o = {}) {
  const cls = B.look || B.cls, lot = (B.s && B.s.lot) || {}, type = lot.type || B.type || '', { rn } = B, house = cls === 'house', m = rn(52), big = cls === 'civic' || cls === 'belfry' || cls === 'stage';
  const mat = big || cls === 'ind' ? 'stone' : house ? (m < 0.2 ? 'stone' : m < 0.42 ? 'mix' : 'plaster') : 'plaster', k = { mat, st: ST.rubble, dt: 0 };
  if (big) k.st = o.rich ? ST.honey : ST.ashlar; else if (cls !== 'ind') {
    if (type === 'villa') { k.mat = 'stone'; k.st = ST.honey; } else if (o.alley && !o.lock && rn(3301) < 0.15) { k.mat = 'stone'; k.st = ST.white; } else if (mat === 'stone') k.st = ST.ashlar; }
  const t = clamp(((o.main ?? 110) - 14) / 150, 0, 1); let d = 0.08 + 0.74 * t + (o.alley ? 0.12 : 0) + 0.3 * (rn(3302) - 0.5); if (type === 'main') d = 0.04; if (big) d = 0; if (o.rich) d = Math.min(d, 0.05); else if (o.nearRich) d = Math.min(d, 0.16); // 越靠近主道越乾淨；富人區偏乾淨
  k.dt = Math.round(15 * clamp(d, 0, 1)); k.base = HOUSE[k.st]; k.col = mix(k.base, arr(B.wall), big ? 0.3 : k.st === ST.white ? 0.06 : 0.1); return k; // col＝牆身石色（混一點該戶原本的牆色）、base＝石基
}
export const soft30 = (c, k = 0.14) => { const [r, g, b] = arr(c), y = 0.2126 * r + 0.7152 * g + 0.0722 * b, f = (v) => v + (y - v) * k; return { r: f(r), g: f(g), b: f(b) }; }; // 店舖牆色略降飽和
// 頂樓矮一截時補的那排窗：h＝牆高（離地）。原本的排法遇到「放不下整扇窗」就整層留白；這裡沿用同一條窗台線，放不下時窗台略降、窗高縮到最少 0.9 m
export function lowRow(h) { let n = 0; for (let y = 1.2; y + 1.9 < h; y += 2.9) n++; if (!n) return null; const y = Math.min(1.2 + 2.9 * n, h - 1.32); return y - (1.2 + 2.9 * (n - 1) + 1.35) < 0.45 ? null : { y, h: Math.min(1.35, h - y - 0.42) }; }
// 工坊大門：寬高與門心（m27 近景級與 m25 遠景級共用）；fi＝該面牆長、fl＝基地面寬、h＝牆高
export const gate30 = (fi, fl, h) => { const nd = clamp(Math.floor(fl / 9), 1, 4), at = Array.from({ length: nd }, (_, i) => (fi * (i + 0.5)) / nd); return { at, w: clamp((Math.min(...at.map((d) => Math.min(d, fi - d))) - 0.85) * 2, 1.8, 3), h: Math.min(3.4, h - 1.1) }; };

// ---------------------------------------------------------------- 貼圖：四個 Worker 同時算，回來疊成一張陣列
export function pack30(r) { // m29-gen 的結果 → 上面說的 RGBA
  const n = r.S * r.S, L = Float32Array.from({ length: 256 }, (_, i) => lin(i / 255)), m = [0, 0, 0], o = new Uint8Array(n * 4); for (let i = 0; i < n * 4; i += 4) for (let c = 0; c < 3; c++) m[c] += L[r.col[i + c]] / n;
  for (let i = 0; i < n * 4; i += 4) { const a = L[r.col[i]] / m[0], b = L[r.col[i + 1]] / m[1], c = L[r.col[i + 2]] / m[2]; o[i] = r.nor[i]; o[i + 1] = r.nor[i + 1]; o[i + 2] = clamp(((0.3 * a + 0.5 * b + 0.2 * c - 0.6) / 0.75) * 255 + 0.5, 0, 255); o[i + 3] = clamp(((a / c - 0.85) / 0.4) * 255 + 0.5, 0, 255); } return o;
}
const jobs = new Map();
export function loadStone30(T, S = 2048, aniso = 8) { // 同一頁只算一次。回傳 { tex, S, ms }
  if (jobs.has(S)) return jobs.get(S); const t0 = performance.now(), one = (id) => new Promise((ok, no) => { let w; try { w = new Worker(new URL('./m30-worker.js', import.meta.url), { type: 'module' }); } catch (e) { no(e); return; } const end = (f, v) => { w.terminate(); f(v); }; w.onmessage = (e) => (e.data.error ? end(no, new Error(`M30 石紋 ${id}：${e.data.error}`)) : end(ok, e.data.px)); w.onerror = (e) => end(no, new Error(`M30 石紋 ${id} 產生失敗：${e.message || 'Worker 無法載入'}`)); w.postMessage({ id, S }); });
  const p = Promise.all(ORDER.map(one)).then((L) => { const D = new Uint8Array(S * S * 4 * L.length); L.forEach((a, i) => D.set(a, i * S * S * 4)); const t = new T.DataArrayTexture(D, S, S, L.length); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.name = 'm30-stone'; t.needsUpdate = true; return { tex: t, S, ms: Math.round(performance.now() - t0) }; });
  jobs.set(S, p); p.catch(() => jobs.delete(S)); return p;
}

// ---------------------------------------------------------------- 著色器片段。使用端把 uniforms 併入 { h30: { value: tex } }
// st30(公尺座標, 石種, 座標的 x／y 導數, 輸出切線空間法線) → 明暗×冷暖（平均 1）；v 向上。pl30＝灰泥的髒污與剝落遮罩（x＝露石、y＝灰泥破口的暗邊）
export const GLSL30 = `
uniform highp sampler2DArray h30;
vec3 st30(vec2 m, float k, vec2 dx, vec2 dy, out vec3 n) { vec4 t = textureGrad(h30, vec3(m * 0.25, k), dx * 0.25, dy * 0.25); n.xy = t.rg * 2.0 - 1.0; n.z = sqrt(max(0.05, 1.0 - dot(n.xy, n.xy))); float h = sqrt(0.85 + 0.4 * t.a); return (0.6 + 0.75 * t.b) * vec3(h, 1.0, 1.0 / h); }
float q30(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n30(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q); return mix(mix(q30(i), q30(i + vec2(1.0, 0.0)), q.x), mix(q30(i + vec2(0.0, 1.0)), q30(i + 1.0), q.x), q.y); }
vec2 pl30(vec2 u, float sd, float dr, float px) { float a = n30(u * vec2(0.55, 0.42) + sd * 31.0), b = n30(u * 2.7 + sd * 17.0), d = mix(n30(u * 11.0), 0.5, clamp(px * 14.0, 0.0, 1.0)), lo = 1.0 - smoothstep(0.3, 2.1, u.y + (a - 0.5) * 1.6), w = a * 0.66 + b * 0.28 + d * 0.06 + 0.12 * lo - 0.10 * fract(sd * 7.0), th = mix(0.90, 0.70, dr), e = 0.0075 + min(0.12, px * 0.7), ed = smoothstep(th - e, th + e, w); return vec2(ed, smoothstep(th - 0.0225 - e, th - 0.0075, w) - ed); }
`;
const v3 = (c) => `vec3(${c.map((v) => v.toFixed(4)).join(', ')})`;
export const RUBBLE30 = v3(HOUSE[1]); // 灰泥剝落處露出的亂石底色

// m13 工坊街：原本的石材材質換成 04 亂石；uv 沿用（每單位 1.8 m、v 向下）
export function streetMat30(T, m, tex) {
  const c = m.clone(), f = m.onBeforeCompile, ck = m.customProgramCacheKey; c.name = 'm13-castle_stone30'; c.userData = { ...m.userData }; delete c.userData.c23; c.color.setRGB(...HOUSE[1]); c.roughnessMap = null; c.roughness = 0.93;
  c.onBeforeCompile = function (s, r) { f.call(m, s, r); s.uniforms.h30 = { value: tex }; const a = '#include <map_fragment>', b = '#include <normal_fragment_maps>'; if (!s.fragmentShader.includes(a) || !s.fragmentShader.includes(b)) throw new Error('M30：街景石材著色器接點不見了');
    s.fragmentShader = `${GLSL30}\nvec3 n30s;\n${s.fragmentShader.replace(a, '{ vec2 p = vMapUv * vec2(1.8, -1.8); diffuseColor.rgb *= st30(p, 1.0, dFdx(p), dFdy(p), n30s); }').replace(b, 'normal = normalize(tbn * vec3(n30s.x, -n30s.y, n30s.z));')}`; };
  c.customProgramCacheKey = () => `${ck.call(m)}|s30`; return c;
}
// m23 石材（城牆、擋土牆、院牆共用一個材質）：只有頂點 aW.w 帶了 8×(石種＋1) 的面才換新石紋，其餘照舊
// 編碼在 m26-geo.js 的 mark30（該檔刻意不匯入本檔）；兩邊的石種編號要一致
export function wallMat30(sh, tex) { // 在 m23-stone 的 onBeforeCompile 最後呼叫
  sh.uniforms.h30 = { value: tex }; const need = (a, b) => { if (!sh.fragmentShader.includes(a)) throw new Error('M30：城牆石材著色器接點不見了'); sh.fragmentShader = sh.fragmentShader.replace(a, () => b); }, rel = BASE.map((c) => v3(c.map((v, i) => v / hex('#cdc2a8')[i])));
  need('float k23 = 0.0;', `float k23 = 0.0; float k30 = -1.0; vec3 n30s = vec3(0.0, 0.0, 1.0);\n${GLSL30}`);
  need('  diffuseColor.rgb *= st;', `  k30 = floor((vW23.w + 0.5) / 8.0) - 1.0; { vec3 s = st30(p23, max(k30, 0.0), dFdx(p23), dFdy(p23), n30s); if (k30 > -0.5) { vec3 t = k30 < 0.5 ? ${rel[0]} : k30 < 1.5 ? ${rel[1]} : k30 < 2.5 ? ${rel[2]} : ${rel[3]}; s *= AV * t * (0.92 + 0.16 * na.b); st = mix(s, s * vec3(0.62, 0.66, 0.48), clamp(vW23.z, 0.0, 1.0) * smoothstep(0.34, 0.66, nc.b * 0.45 + nb.a * 0.55) * 0.75); } }\n  diffuseColor.rgb *= st;`);
  need('#include <emissivemap_fragment>', '#ifdef USE_NORMALMAP_TANGENTSPACE\n\tif (k30 > -0.5) normal = normalize(tbn * n30s);\n#endif\n#include <emissivemap_fragment>');
}
