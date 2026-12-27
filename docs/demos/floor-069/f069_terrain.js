// Floor 069 · MIT · AI-assisted · @luckystar7810
// 第 69 層的地形高度。資料是 terrain.py 產生的 height.png；人物、怪物、樹站的高度（groundH）和畫面用的是同一份。
import * as THREE from 'three';
const D = './ground/', N = 1024, SIZE = 3328, CELL = SIZE / N, LO = -40, HI = 260;
export const WILD = await fetch(new URL('./f069_wild.json', import.meta.url)).then(r => r.json());
export const GORGE = await fetch(new URL(D + 'gorge.json', import.meta.url)).then(r => r.json());
const bits = await Promise.all([0, 1, 2, 3].map(i => fetch(new URL(`${D}height_${i}.webp`, import.meta.url)).then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))));   // 高度圖切成 4 段，每張不超過 500 KB
const cv = new OffscreenCanvas(N, N), cx = cv.getContext('2d', { willReadFrequently: true }); bits.forEach((b, i) => cx.drawImage(b, 0, i * 256)); const px = cx.getImageData(0, 0, N, N).data, H = new Float32Array(N * N);
for (let i = 0; i < N * N; i++) H[i] = LO + (px[i * 4] * 256 + px[i * 4 + 1]) / 65535 * (HI - LO);
// 磨平過的高度：只用來算哪裡低凹
const half = (a, n) => { const m = n / 2, o = new Float32Array(m * m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const i = y * 2 * n + x * 2; o[y * m + x] = (a[i] + a[i + 1] + a[i + n] + a[i + n + 1]) / 4; } return o; }, H1 = half(H, N), H2 = half(H1, N / 2), H3 = half(H2, N / 4);
const raw = (a, n) => { const t = new THREE.DataTexture(a, n, n, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t; };
/** 平滑的高度（三次 B 樣條，16 格）；GLSL 的 hAt 算法相同。 */
export function heightAt(x, z) { const u = Math.min(N - 3, Math.max(1, (x + SIZE / 2) / CELL - .5)), v = Math.min(N - 3, Math.max(1, (z + SIZE / 2) / CELL - .5)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
  const a0 = (1 - f) ** 3 / 6, a1 = (3 * f * f * f - 6 * f * f + 4) / 6, a3 = f * f * f / 6, a2 = 1 - a0 - a1 - a3, b0 = (1 - g) ** 3 / 6, b1 = (3 * g * g * g - 6 * g * g + 4) / 6, b3 = g * g * g / 6, b2 = 1 - b0 - b1 - b3, row = k => { const o = (j + k) * N + i; return a0 * H[o - 1] + a1 * H[o] + a2 * H[o + 1] + a3 * H[o + 2]; };
  return b0 * row(-1) + b1 * row(0) + b2 * row(1) + b3 * row(2); }
// 坡度、低凹程度、露出岩石的程度：給畫面算明暗
const slope = new Uint16Array(N * N * 4), F = THREE.DataUtils.toHalfFloat, at = (x, y) => H[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))];
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = (a, b, c, e, f, g) => (a - b + 4 * (c - e) + f - g) / 12 / CELL, i = (y * N + x) * 4;
  slope[i] = F(d(at(x + 1, y - 1), at(x - 1, y - 1), at(x + 1, y), at(x - 1, y), at(x + 1, y + 1), at(x - 1, y + 1))); slope[i + 1] = F(d(at(x - 1, y + 1), at(x - 1, y - 1), at(x, y + 1), at(x, y - 1), at(x + 1, y + 1), at(x + 1, y - 1)));
  const m = N / 8, u = (x + .5) / 8 - .5, v = (y + .5) / 8 - .5, a = Math.max(0, Math.floor(u)), b = Math.max(0, Math.floor(v)), a1 = Math.min(m - 1, a + 1), b1 = Math.min(m - 1, b + 1), s = Math.max(0, u - a), t = Math.max(0, v - b); const wide = (H3[b * m + a] * (1 - s) + H3[b * m + a1] * s) * (1 - t) + (H3[b1 * m + a] * (1 - s) + H3[b1 * m + a1] * s) * t; slope[i + 2] = F(Math.max(-1, Math.min(1, (H[y * N + x] - wide) / 5))); slope[i + 3] = F(px[i + 2] / 255); }
const tSlope = new THREE.DataTexture(slope, N, N, THREE.RGBAFormat, THREE.HalfFloatType); tSlope.magFilter = THREE.LinearFilter; tSlope.minFilter = THREE.LinearMipmapLinearFilter; tSlope.generateMipmaps = true; tSlope.anisotropy = 8; tSlope.needsUpdate = true;
export const TERRAIN = { h0: { value: raw(H, N) }, tSlope: { value: tSlope } };
export const vertGlsl = `uniform highp sampler2D h0;
  vec4 bw(float f){ float a = (1.-f)*(1.-f)*(1.-f)/6., b = (3.*f*f*f-6.*f*f+4.)/6., d = f*f*f/6.; return vec4(a, b, 1.-a-b-d, d); }
  float hAt(highp sampler2D t, float n, vec2 p){ vec2 q = clamp((p/${SIZE.toFixed(1)}+.5)*n-.5, vec2(1.), vec2(n-3.)), i = floor(q), f = q-i; vec4 a = bw(f.x), b = bw(f.y); ivec2 o = ivec2(i); float s = 0.; for (int k=0;k<4;k++) s += b[k]*dot(a, vec4(texelFetch(t,o+ivec2(-1,k-1),0).r, texelFetch(t,o+ivec2(0,k-1),0).r, texelFetch(t,o+ivec2(1,k-1),0).r, texelFetch(t,o+ivec2(2,k-1),0).r)); return s; }
  float land(vec2 p){ return hAt(h0, ${N}., p); }`;
/** 一塊正方形地（中心 x、z，邊長 s）的最低和最高，用來判斷鏡頭看不看得到。 */
export function heightSpan(x, z, s) { const a = v => Math.min(N - 1, Math.max(0, v)), i0 = a(Math.floor((x - s / 2 + SIZE / 2) / CELL) - 2), i1 = a(Math.ceil((x + s / 2 + SIZE / 2) / CELL) + 2), j0 = a(Math.floor((z - s / 2 + SIZE / 2) / CELL) - 2), j1 = a(Math.ceil((z + s / 2 + SIZE / 2) / CELL) + 2); let lo = 1e9, hi = -1e9; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const h = H[j * N + i]; if (h < lo) lo = h; if (h > hi) hi = h; } return [lo - .5, hi + .5]; }
export const fragGlsl = `uniform sampler2D tSlope; vec4 slopeAt(vec2 p){ return texture2D(tSlope, p/${SIZE.toFixed(1)}+.5); }`;
/** 地圖的底圖：從上面看的山坡明暗。 */
export function relief(size) { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), f = THREE.DataUtils.fromHalfFloat; for (let i = 0; i < N * N * 4; i += 4) { const x = f(slope[i]), z = f(slope[i + 1]), l = Math.max(0, (-x * .62 + .55 - z * .42 * -1) / Math.hypot(x, 1, z)), k = .60 + .42 * l + f(slope[i + 2]) * .10, b = f(slope[i + 3]) * .6; im.data[i] = 214 * k * (1 - b) + 60 * b; im.data[i + 1] = 226 * k * (1 - b) + 68 * b; im.data[i + 2] = 240 * k * (1 - b) + 80 * b; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return c; }
