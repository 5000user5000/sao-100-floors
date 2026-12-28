// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M23 主城與山洞美術（開關見 m23-flag.js；city=0 關閉）。由 m13-walk 在 M14 疊加件掛好後載入。human_reviewed: false
// 介面：dressCity(api, ex, { art, city, street }) → 狀態物件（window.__m23）。做的事：
//   1. 岩體：m23-rock.js 的洞口岩體＋洞內岩殼，著色沿用 M20 的地表岩面（api.m20kit），洞口一帶提亮成偏白石灰岩，往兩翼漸變回灰褐帶苔。
//   2. 城牆、城門樓、檢查點、引水道：m23-wall.js（規則產生變化）；石材沿用 M13 城牆貼圖，在著色器內打散重複、加色調起伏、灰縫深淺、雨痕與牆基潮痕。
//   3. 城區貼圖 c23T（0.5 m 一格）：R＝屋腳接觸陰影與短日影、G＝燈火亮度、B＝燈火高度、A＝地面高度。城內與洞內所有材質共用一次取樣：
//      屋群落地、洞口亮→洞底暗、燈火周圍亮，全在這裡完成；沒有新增光源，也不重畫陰影圖。
//   4. 藏起被取代的舊件：M14 的 mo／cs／mr／wl／gt／aq 分區、m3-old-city（白盒岩額與城牆）、m10-water。離開實景回鳥瞰時白盒照常顯示。
// 不改碰撞、走線、揭景、地塊表與階地地形。任何一步失敗都不換裝，維持 M14 的樣子。
import { buildRock, rockCheck } from './m23-rock.js';
import { buildWalls } from './m23-wall.js';
import { createWaterMaterial } from '../../shared/water/water-material.js';

const BOX = [-30, 534, -262, 262], RES = 0.5, HY = [8, 168]; // 貼圖範圍（城軸 u0,u1,v0,v1）、格距、高度編碼範圍

export async function dressCity(api, ex, { art, city, street }) {
  const T = api.THREE, { W1, W2, M8, M10 } = api, { clamp, lerp, ss, fbm, rnd } = W1, { fromC, CAVE } = W2, t0 = performance.now(), q = api.query;
  const info = { state: 'loading', tris: {}, ms: 0, note: [] };
  let tick = performance.now(); const breathe = async () => { if (performance.now() - tick > 9) { await new Promise((r) => setTimeout(r, 0)); tick = performance.now(); } };
  for (let i = 0; i < 480 && !(window.__m20 && window.__m20.state === 'fail') && !(api.m20kit && api.m18kit && api.m18kit.tex && api.m18kit.tex.uNA); i++) await new Promise((r) => setTimeout(r, 250));
  const K = api.m20kit, uNA = api.m18kit && api.m18kit.tex && api.m18kit.tex.uNA; if (!K || !uNA) throw new Error('M20 地表著色未就緒，岩體無法接上兩側山體');
  const D = { W1, W2, M8, M10 }, chk = rockCheck(D); if (chk.bad.length) throw new Error(`洞口岩體不符合遮擋條件：${chk.bad[0]}`);
  info.mouth = { need: +chk.need.toFixed(1), minTop: +chk.minTop.toFixed(1), maxIn: +chk.maxIn.toFixed(1) };
  const rock = buildRock(D, K.lite ? 0.8 : 1); await breathe(); const wall = buildWalls(D); await breathe();
  const src = art.src, own = [], group = new T.Group(); group.name = 'm23-city';

  // ---------------------------------------------------------------- 1. 城區貼圖
  const nu = Math.round((BOX[1] - BOX[0]) / RES), nv = Math.round((BOX[3] - BOX[2]) / RES), AO = new Float32Array(nu * nv).fill(1), LI = new Float32Array(nu * nv), LH = new Float32Array(nu * nv), GY = new Float32Array(nu * nv);
  const o0 = fromC(0, 0), oU = fromC(1, 0), oV = fromC(0, 1), U = [oU[0] - o0[0], -(oU[1] - o0[1])], V = [oV[0] - o0[0], -(oV[1] - o0[1])]; // 世界 xz 平面上的城軸
  const uv = (x, z) => { const dx = x - o0[0], dz = z + o0[1]; return [dx * U[0] + dz * U[1], dx * V[0] + dz * V[1]]; };
  const sd = api.sun.position.clone().sub(api.sun.target.position).normalize(), sh = Math.max(0.2, sd.y), sU = -(sd.x * U[0] + sd.z * U[1]) / sh, sV = -(sd.x * V[0] + sd.z * V[1]) / sh; // 每 1 m 高的影子位移
  const each = (u0, u1, v0, v1, f) => { const i0 = clamp(Math.floor((u0 - BOX[0]) / RES), 0, nu), i1 = clamp(Math.ceil((u1 - BOX[0]) / RES), 0, nu), j0 = clamp(Math.floor((v0 - BOX[2]) / RES), 0, nv), j1 = clamp(Math.ceil((v1 - BOX[2]) / RES), 0, nv); for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) f(j * nu + i, BOX[0] + (i + 0.5) * RES, BOX[2] + (j + 0.5) * RES); };
  const rectD = (u, v, r) => Math.hypot(Math.max(r[0] - u, 0, u - r[1]), Math.max(r[2] - v, 0, v - r[3]));
  const PL = M10.PLAN || null; // M24 城內配置
  const dropL = (L, h, sun) => each(L.u0 - 7, L.u1 + 7, L.v0 - 7, L.v1 + 7, (o, u, v) => { const d = Math.max(0, PL.localD(L, u, v)); let a = 1 - (0.36 * Math.exp(-d / 0.7) + 0.13 * Math.exp(-d / 3)); if (sun) { let m = 9; for (let s = 1; s <= 3; s++) { const t = (h * s) / 3; m = Math.min(m, PL.localD(L, u - sU * t, v - sV * t)); } a *= 1 - 0.30 * (1 - ss(m / 0.9)); } if (AO[o] * a < 0.46) a = Math.min(1, Math.max(a, 0.46 / AO[o])); AO[o] *= a; }); // 可轉向的建物；屋群密，疊加有下限，巷弄不會全黑
  const drop = (r, h, sun, k = 1) => each(r[0] - 11, r[1] + 11, r[2] - 11, r[3] + 11, (o, u, v) => { const d = rectD(u, v, r); let a = 1 - k * (0.4 * Math.exp(-d / 0.8) + 0.17 * Math.exp(-d / 3.6)); if (sun) { let m = 9; for (let s = 1; s <= 4; s++) { const t = (h * s) / 4; m = Math.min(m, rectD(u - sU * t, v - sV * t, r)); } a *= 1 - 0.36 * (1 - ss(m / 0.9)); } AO[o] *= a; });
  for (const s of M10.SOL) { if (s.kind === 'rock') continue; const sun = s.tier === null || s.tier === undefined; if (s.lot) { dropL(s.lot.body32 || s.lot /* M32：重要建築照屋身算 */, s.h + (s.roof || 0) * 0.5, sun); await breathe(); continue; } if (s.kind === 'tree') { const u = (s.u0 + s.u1) / 2, v = (s.v0 + s.v1) / 2, R = s.cr ? s.cr * 0.9 : 3 + 1.2 * s.tone; each(u - 9, u + 9, v - 9, v + 9, (o, a, b) => { AO[o] *= 1 - 0.42 * (1 - ss((Math.hypot(a - u - sU * s.h * 0.6, b - v - sV * s.h * 0.6) - R * 0.7) / (R * 0.8))); }); continue; } drop([s.u0, s.u1, s.v0, s.v1], s.h + (s.roof || 0) * 0.5, sun, s.kind === 'pier' || s.kind === 'stall' ? 0.7 : 1); await breathe(); }
  for (const s of [-1, 1]) { drop([-3.3, 3.3, Math.min(s * 5.4, s * 250), Math.max(s * 5.4, s * 250)], 9, true, 0.9); drop([-6.3, 6.3, Math.min(s * 5.85, s * 17.3), Math.max(s * 5.85, s * 17.3)], 16, true, 0.9); drop([0, 250, Math.min(s * 246.7, s * 253.3), Math.max(s * 246.7, s * 253.3)], 9, true, 0.9); await breathe(); }
  for (let k = 0; k < M10.TN; k++) { const f = M10.tierFront(k), L = W2.caveHW(f); each(f - 9, f, -L, L, (o, u) => { AO[o] *= 1 - 0.34 * Math.exp(-(f - 0.3 - u) / 1.1) - 0.12 * Math.exp(-(f - u) / 4); }); }
  if (PL) for (const e of PL.edges) { if (e.a[0] < 250 && e.b[0] < 250) continue; const c0 = Math.min(e.a[0], e.b[0]), c1 = Math.max(e.a[0], e.b[0]), c2 = Math.min(e.a[1], e.b[1]), c3 = Math.max(e.a[1], e.b[1]); each(c0 - 7, c1 + 7, c2 - 7, c3 + 7, (o, u, v) => { const dx = (e.b[0] - e.a[0]) / e.l, dy = (e.b[1] - e.a[1]) / e.l, s = (u - e.a[0]) * dx + (v - e.a[1]) * dy, d = (u - e.a[0]) * e.n[0] + (v - e.a[1]) * e.n[1]; if (s < 0 || s > e.l || d < 0 || d > 7 || PL.baseY(u, v) > e.r.y - 1) return; AO[o] *= 1 - 0.32 * Math.exp(-d / 1.1) - 0.1 * Math.exp(-d / 4); }); } // M24：擋牆腳
  await breathe();
  each(BOX[0], BOX[1], BOX[2], BOX[3], (o, u, v) => { // 洞壁腳
    if (u > CAVE.u0) { const d = W2.caveHW(u) - Math.abs(v); if (d < 14) AO[o] *= 1 - 0.4 * Math.exp(-Math.max(0, d) / 4); } });
  await breathe();
  for (let j = 0; j < nv; j += 2) { for (let i = 0; i < nu; i += 2) { const u = BOX[0] + (i + 1) * RES, v = BOX[2] + (j + 1) * RES, g = u < 0 ? 12 : M10.groundUV(u, clamp(v, -249, 249)); for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) if (i + a < nu && j + b < nv) GY[(j + b) * nu + i + a] = g; } await breathe(); }
  const lamp = (u, v, y, pw, R) => each(u - R, u + R, v - R, v + R, (o, a, b) => { const d = Math.hypot(a - u, b - v) / R; if (d >= 1) return; const w = pw * (1 - d) * (1 - d) / (1 + 2.2 * d); LH[o] = (LH[o] * LI[o] + y * w) / (LI[o] + w); LI[o] += w; });
  const lamps = [...art.lamps, ...wall.lamps, ...(PL && api.m24 ? api.m24.geo.lamps.map((l) => l.p) : [])]; info.lamps = lamps.length;
  for (const p of lamps) { const [u, v] = uv(p[0], p[2]); lamp(u, v, p[1] - 0.8, u > CAVE.u0 ? 0.55 : 0.7, u > CAVE.u0 ? 12 : 7.5); } await breathe();
  for (const s of M10.SOL) if (s.tier !== null && s.tier !== undefined && (s.kind === 'shop' || s.kind === 'named' || s.kind === 'house')) { const h = rnd(Math.round(s.u0), Math.round(s.v0)); if (s.kind === 'house' && h < 0.45) continue; if (s.lot) { const L = s.lot; lamp(L.front[0] + L.out[0] * 0.5, L.front[1] + L.out[1] * 0.5, s.g + 1.9, 0.30 + 0.2 * h, 7); continue; } for (let v = s.v0 + 2.5; v < s.v1; v += 7) lamp(s.u0 - 0.4, v, s.g + 1.9, 0.34 + 0.2 * h, 7.5); } // 洞內臨街門窗透出的光
  const px = new Uint8Array(nu * nv * 4), eH = (y) => Math.round(255 * clamp((y - HY[0]) / (HY[1] - HY[0]), 0, 1));
  for (let o = 0; o < nu * nv; o++) { px[o * 4] = Math.round(255 * clamp(AO[o], 0.3, 1)); px[o * 4 + 1] = Math.round(255 * Math.min(1, LI[o] / 1.5)); px[o * 4 + 2] = eH(LI[o] > 0 ? LH[o] : GY[o] + 2); px[o * 4 + 3] = eH(GY[o]); }
  const tex = new T.DataTexture(px, nu, nv, T.RGBAFormat); tex.minFilter = tex.magFilter = T.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true; tex.name = 'c23T'; own.push(tex);
  const UC = { c23T: { value: tex }, c23O: { value: new T.Vector4(o0[0], -o0[1], 0, 0) }, c23A: { value: new T.Vector4(U[0], U[1], V[0], V[1]) } };

  // ---------------------------------------------------------------- 2. 共用光照片段：掛在城內與洞內所有材質的最後一步
  const LIGHT = (fill, glow, wall, terr) => `{ vec2 e23 = C23P.xz - c23O.xy; float u23 = dot(e23, c23A.xy), v23 = dot(e23, c23A.zw);
  if (u23 > ${(BOX[0] + 1).toFixed(1)} && u23 < ${(BOX[1] - 1).toFixed(1)} && abs(v23) < ${(BOX[3] - 1).toFixed(1)}) {
    vec4 t23 = texture2D(c23T, vec2((u23 - ${BOX[0].toFixed(1)}) / ${(BOX[1] - BOX[0]).toFixed(1)}, (v23 - ${BOX[2].toFixed(1)}) / ${(BOX[3] - BOX[2]).toFixed(1)}));
    float hs23 = ${(HY[1] - HY[0]).toFixed(1)}, y23 = C23P.y - ${HY[0].toFixed(1)}, h23 = y23 - t23.a * hs23;
    float ao23 = mix(t23.r, 1.0, ${wall ? 'max(smoothstep(0.0, 9.0, h23), 1.0 - vA23.z)' : '0.4 * smoothstep(0.12, 0.45, h23) + 0.6 * smoothstep(0.3, 3.4, h23)'});
    float in23 = ${wall ? wall : '(1.0 - smoothstep(236.0, 252.0, abs(v23)))'}; float cw23 = smoothstep(244.0, 276.0, u23) * in23, dk23 = mix(1.0, mix(1.0, 1.14, smoothstep(236.0, 252.0, u23)) * mix(1.0, 0.31, smoothstep(256.0, 440.0, u23)), in23);
    float dl23 = y23 - t23.b * hs23; dl23 /= dl23 > 0.0 ? 4.6 : 3.4; float li23 = t23.g * 1.5 * in23 * exp(-dl23 * dl23) * mix(0.10, 1.0, smoothstep(246.0, 330.0, u23));
    outgoingLight += diffuseColor.rgb * vec3(${fill.map((v) => v.toFixed(3)).join(', ')}) * max(cw23, smoothstep(-9.0, -5.0, u23) * (1.0 - smoothstep(3.0, 9.0, u23)) * (1.0 - smoothstep(5.8, 7.5, abs(v23))));
    outgoingLight *= ao23 * dk23 * mix(vec3(1.0), vec3(1.16, 1.0, 0.80), cw23);
    outgoingLight += diffuseColor.rgb * vec3(1.0, 0.60, 0.27) * li23 * 1.05${wall ? ' * 0.8' : ''};${glow ? `\n    outgoingLight += diffuseColor.rgb * ${glow} * cw23 * 0.95;` : ''}
  } ${terr ? `
  { float bw23 = (1.0 - smoothstep(292.0, 420.0, abs(v23))) * smoothstep(205.0, 262.0, u23) * (1.0 - smoothstep(380.0, 520.0, u23)) * (1.0 - smoothstep(1.02, 1.16, outgoingLight.g / max(outgoingLight.r, 0.001)));
    float bl23 = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)); outgoingLight = mix(outgoingLight, bl23 * vec3(1.56, 1.47, 1.30), bw23 * 0.62); }` : ''} }
#include <opaque_fragment>`;
  const lit = (m, { fill = [0, 0, 0], wall: w = '', terr = false } = {}) => { // wall＝洞內權重的著色器變數（岩體用）；terr＝山體地表：緊鄰洞口岩體的一圈露岩一起提白，交界才不是硬切
    if (!m || m.userData.c23) return m;
    const f = m.onBeforeCompile, ck = m.customProgramCacheKey(), glow = m.userData.glow23 || '', body = LIGHT(fill, glow, w, terr); m.userData.c23 = true;
    m.onBeforeCompile = (sh2, r) => { f.call(m, sh2, r); Object.assign(sh2.uniforms, UC);
      if (!sh2.fragmentShader.includes('#include <opaque_fragment>')) return;
      let P = 'vWp'; if (!/varying vec3 vWp;/.test(sh2.fragmentShader)) { P = 'vC23'; sh2.vertexShader = `varying vec3 vC23;\n${sh2.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\n\t{ vec4 w23 = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n\tw23 = instanceMatrix * w23;\n#endif\n\tvC23 = (modelMatrix * w23).xyz; }'); }
      sh2.fragmentShader = `uniform sampler2D c23T; uniform vec4 c23O, c23A;\n${P === 'vC23' ? 'varying vec3 vC23;\n' : ''}${sh2.fragmentShader.replace('#include <opaque_fragment>', body.replaceAll('C23P', P))}`; };
    m.customProgramCacheKey = () => `${ck}|c23${w ? 'w' : ''}${terr ? 't' : ''}${fill[0]}`; m.needsUpdate = true; return m;
  };

  api.lit23 = lit; // M31：近景級的店面玻璃沿用同一套洞內明暗（牆與瓦借用 m25 的材質程式，自動帶上）

  // ---------------------------------------------------------------- 3. 岩體
  const VDIR = [V[0], V[1]];
  const rockMat = K.inj(K.std('m23-rock', { roughness: 0.92, side: T.DoubleSide }), `m23-rock-${K.qual}`, {
    vp: 'attribute vec3 color; attribute vec4 aA; varying vec3 m20_b; varying vec4 vA23;', vb: 'm20_b = color; vA23 = aA;', fp: `${K.fp}varying vec3 m20_b; varying vec4 vA23;`,
    map: `
float camD = length(vViewPosition);
vec3 gN = normalize(vWn);
vec3 g20; float r20; float rw20;
vec3 s20; if (vA23.z > 0.99) { s20 = m20_haze(m20_rock(vWp, gN, camD, 0.2, g20, r20), camD) * vec3(1.07, 1.0, 0.90); rw20 = 1.0; } else s20 = m20_surface(vWp, gN, m20_b, camD, g20, r20, rw20) * vec3(1.07, 1.0, 0.90);
float al23 = dot(vWp.xz, vec2(${VDIR[0].toFixed(5)}, ${VDIR[1].toFixed(5)})), be23 = vWp.y + dot(vWp.xz, vec2(0.11, -0.07));
vec4 a23 = texture2D(uNA, vec2(al23 * 0.0021, be23 * 0.0046) + 0.31), b23 = texture2D(uNA, vec2(al23 * 0.0031 + be23 * 0.0012, be23 * 0.021) + 0.12), c23n = texture2D(uNA, vec2(al23 * 0.017, vWp.y * 0.013) + 0.57);
float be2 = be23 + (c23n.b - 0.5) * 9.0 + (a23.a - 0.5) * 20.0; vec4 d23 = texture2D(uNA, vec2(be2 * 0.0071, be2 * 0.0017 + 0.33));
vec3 li23c = mix(vec3(0.68, 0.64, 0.545), vec3(0.95, 0.905, 0.80), smoothstep(0.22, 0.78, a23.b * 0.45 + d23.b * 0.55));
li23c = mix(li23c, vec3(0.52, 0.51, 0.475), smoothstep(0.52, 0.82, d23.a) * 0.6);
li23c = mix(li23c, vec3(0.74, 0.58, 0.38), smoothstep(0.52, 0.84, a23.a * 0.6 + b23.a * 0.4) * 0.5);
float lr23 = clamp(dot(s20, vec3(0.2126, 0.7152, 0.0722)) / 0.42, 0.45, 1.5);
li23c *= mix(1.0, lr23, 0.55) * (0.90 + 0.20 * b23.b);
float q23 = be2 / 11.5 + (b23.a - 0.5) * 0.9, w23b = fract(q23), th23 = fract(sin(floor(q23) * 12.9898) * 43758.5453);
float ln23 = (smoothstep(0.86, 0.97, w23b) - smoothstep(0.97, 1.0, w23b)) * (0.35 + 0.65 * th23) * smoothstep(0.30, 0.55, c23n.a + (a23.b - 0.5) * 0.5);
li23c *= (1.0 - 0.46 * ln23 * (1.0 - 0.6 * vA23.z)) * (0.90 + 0.17 * th23) * mix(0.66, 1.0, smoothstep(-0.45, 0.12, gN.y)) * mix(1.0, 1.10, smoothstep(0.15, 0.6, gN.y));
float sk23 = smoothstep(0.54, 0.80, texture2D(uNA, vec2(al23 * 0.043 + (c23n.b - 0.5) * 0.05, vWp.y * 0.0021) + 0.7).b * 0.65 + c23n.a * 0.35) * (1.0 - smoothstep(0.35, 0.75, gN.y));
li23c *= mix(vec3(1.0), vec3(0.56, 0.55, 0.50), sk23 * 0.66);
float mo23 = max(smoothstep(0.30, 0.75, gN.y + (c23n.b - 0.5) * 0.7) * smoothstep(0.40, 0.62, c23n.a), sk23 * smoothstep(0.60, 0.78, a23.a) * 0.5);
li23c = mix(li23c, mix(vec3(0.24, 0.29, 0.11), vec3(0.40, 0.42, 0.19), c23n.b), mo23 * 0.62);
float wL23 = smoothstep(0.22, 0.78, vA23.x + (a23.b - 0.5) * 0.5 + (c23n.a - 0.5) * 0.22) * mix(1.0, 0.35, (1.0 - rw20) * step(vA23.z, 0.5));
vec3 c23c = mix(s20, m20_haze(li23c, camD), wL23);
c23c = mix(c23c, c23c * vec3(0.78, 0.70, 0.60), vA23.z * 0.55);
diffuseColor.rgb = c23c * mix(1.0, vA23.y, 0.9) * mix(1.0, 0.86, vA23.w * smoothstep(0.4, 0.7, c23n.b));
vec3 m17N = m17Bend(gN, g20, 1.0);
float m17R = r20;
`, nrm: K.NRM, rough: K.RGH, emis: 'totalEmissiveRadiance += diffuseColor.rgb * vec3(0.265, 0.235, 0.185) * mix(0.35, 1.0, wL23);' });
  own.push(rockMat);
  { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(rock.p, 3)); g.setIndex(new T.BufferAttribute(rock.i, 1)); g.computeVertexNormals(); g.setAttribute('aA', new T.BufferAttribute(rock.a, 4));
    const N = g.attributes.normal.array, C = new Float32Array(rock.p.length);
    for (let i = 0; i < rock.p.length; i += 3) { const ny = Math.max(0.2, Math.abs(N[i + 1])), c = api.colorAt(rock.p[i], -rock.p[i + 2], rock.p[i + 1], -N[i] / ny, N[i + 2] / ny); C.set(c, i); }
    g.setAttribute('color', new T.BufferAttribute(C, 3)); g.computeBoundingSphere();
    const m = new T.Mesh(g, lit(rockMat, { wall: 'vA23.z' })); m.name = 'm23-rock'; m.renderOrder = 1; /* 最後畫不透明件：被屋群擋住的岩面不必著色 */ m.castShadow = true; m.receiveShadow = true; group.add(m); info.tris.rock = rock.stats.tris; }
  await breathe();

  // ---------------------------------------------------------------- 4. 城牆石材
  const s0 = src['m13-castle_stone']; if (!s0 || !s0.map) throw new Error('缺少街景石材 m13-castle_stone');
  const avg = (() => { try { const cv = document.createElement('canvas'); cv.width = cv.height = 16; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(s0.map.image, 0, 0, 16, 16); const d = c.getImageData(0, 0, 16, 16).data, t = new T.Color(), a = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { t.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, T.SRGBColorSpace); a[0] += t.r / 256; a[1] += t.g / 256; a[2] += t.b / 256; } return a; } catch (e) { return [0.4, 0.38, 0.32]; } })();
  let S30 = null, M30 = null; if (api.stone30) try { S30 = await api.stone30; M30 = await import('./m30-stone.js'); } catch (e) { S30 = null; } // M30（stone=0 關閉）：城牆、擋土牆不變，只有院牆與明渠的面換石紋
  const stone = s0.clone(); stone.name = 'm23-stone'; stone.normalScale.set(0.8, 0.8); own.push(stone);
  const NRMC = T.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'mix( texture2D( normalMap, vNormalMapUv ), texture2D( normalMap, vNormalMapUv * 0.617 + vec2(0.37, 0.71) ), k23 )');
  stone.onBeforeCompile = (sh2) => { sh2.uniforms.c23N = uNA;
    sh2.vertexShader = `attribute vec4 aW; varying vec4 vW23;\n${sh2.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvW23 = aW;');
    sh2.fragmentShader = `uniform sampler2D c23N; varying vec4 vW23; float k23 = 0.0;\n${sh2.fragmentShader}`.replace('#include <map_fragment>', `#ifdef USE_MAP
  vec2 p23 = vMapUv * 1.8; const vec3 AV = vec3(${avg.map((v) => v.toFixed(4)).join(', ')}); const vec3 LW = vec3(0.2126, 0.7152, 0.0722);
  vec4 na = texture2D(c23N, p23 * 0.0131 + 0.1), nb = texture2D(c23N, p23 * 0.059 + 0.43), nc = texture2D(c23N, p23 * 0.29 + 0.17);
  k23 = smoothstep(0.40, 0.60, nb.b * 0.65 + na.a * 0.35);
  vec3 st = mix(texture2D(map, vMapUv).rgb, texture2D(map, vMapUv * 0.617 + vec2(0.37, 0.71)).rgb, k23);
  st = mix(vec3(dot(st, LW)) * AV / dot(AV, LW), st, 0.42);
  st = max(vec3(0.0), AV + (st - AV) * mix(0.50, 1.28, clamp(0.55 * vW23.w + 0.6 * nb.a - 0.05, 0.0, 1.0)));
  st *= (0.80 + 0.40 * na.b) * (0.92 + 0.16 * nb.b) * mix(vec3(1.05, 1.0, 0.92), vec3(0.95, 1.0, 1.06), smoothstep(0.3, 0.7, na.a));
  vec2 gd = vec2(p23.x / 0.92, p23.y / 0.46); gd.x += 0.5 * mod(floor(gd.y), 2.0); vec2 gi = mod(floor(gd), 289.0); float hr = fract(sin(dot(gi, vec2(12.9898, 78.233))) * 43758.5453), nr = 1.0 - smoothstep(60.0, 190.0, length(vViewPosition));
  st = mix(st, AV * (hr > 0.5 ? 1.26 : 0.80) + (st - AV) * 0.8, step(0.90, abs(hr * 2.0 - 1.0)) * smoothstep(0.42, 0.62, nb.b) * 0.55 * nr);
  float pm = texture2D(c23N, (floor(gd) + 0.5) * vec2(0.92, 0.46) * 0.047 + 0.71).b * 0.7 + texture2D(c23N, (floor(gd) + 0.5) * vec2(0.92, 0.46) * 0.0119 + 0.27).a * 0.3;
  st = mix(st, AV * 1.20 + (st - AV) * 0.62, max(clamp(vW23.x, 0.0, 1.0) * 0.6, smoothstep(0.605, 0.625, pm) * 0.5)); // block-stepped mended patches
  float sk = smoothstep(0.50, 0.76, texture2D(c23N, vec2(p23.x * 0.083, p23.y * 0.0047) + 0.23).b * 0.6 + texture2D(c23N, vec2(p23.x * 0.31, p23.y * 0.013) + 0.6).a * 0.4);
  st *= 1.0 - 0.26 * sk * min(vW23.y, 1.0) * smoothstep(0.35, 0.65, na.a * 0.5 + nb.b * 0.5) - 0.30 * max(0.0, vW23.y - 1.0) * (0.45 + 0.75 * nc.b);
  st = mix(st, st * vec3(0.60, 0.64, 0.46), clamp(vW23.z, 0.0, 1.0) * smoothstep(0.34, 0.66, nc.b * 0.45 + nb.a * 0.55) * 0.75);
  diffuseColor.rgb *= st;
#endif`).replace('#include <normal_fragment_maps>', NRMC).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vec3(0.20, 0.188, 0.168);'); if (S30) M30.wallMat30(sh2, S30.tex); };
  stone.customProgramCacheKey = () => (S30 ? 'm23-stone30' : 'm23-stone');
  const S33 = api.pave33 ? await api.pave33 : null; if (S33) S33.m.wallMat33(T, stone, S33.s30, S33.s, uNA); // M33（pave=0 關閉）：城牆 02、擋土牆與護欄 04、其餘石件 01／04，不再取舊圖
  else if (PL && PL.k33) { const { unmark33 } = await import('./m33-stone.js'), w = wall.buckets.stone && wall.buckets.stone.w; if (w) for (let i = 3; i < w.length; i += 4) if (w[i] > 63) { const v = w[i] - 64; w[i] = v - 8 * Math.floor(v / 8); } if (api.m24) for (const m of api.m24.group.children) if (m.userData.k === 'stone') unmark33(m.geometry); } // M33 石紋算不出來：拿掉標記，沿用舊石紋
  const paint = new T.MeshStandardMaterial({ name: 'm23-paint', vertexColors: true, roughness: 0.8, metalness: 0 }); own.push(paint);
  paint.onBeforeCompile = (sh2) => { sh2.fragmentShader = sh2.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vec3(0.18, 0.17, 0.15);'); }; paint.customProgramCacheKey = () => 'm23-paint';
  const MATS = { stone: lit(stone), paint: lit(paint), roof: src['m13-roof'] || paint, glow: art.mats.glow };
  for (const [k, b] of Object.entries(wall.buckets)) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.BufferAttribute(b.n, 3)); g.setAttribute('color', new T.BufferAttribute(b.c, 3)); g.setAttribute('uv', new T.BufferAttribute(b.uv, 2)); if (k === 'stone') g.setAttribute('aW', new T.BufferAttribute(b.w, 4)); g.setIndex(new T.BufferAttribute(b.i, 1)); g.computeBoundingSphere(); const m = new T.Mesh(g, MATS[k]); m.name = `m23-wall-${k}`; m.receiveShadow = k !== 'glow'; m.castShadow = k === 'stone'; group.add(m); info.tris[k] = b.i.length / 3; }
  await breathe();

  // ---------------------------------------------------------------- 5. 植被：崖頂與岩階的灌叢、幾棵樹、城牆攀藤（同一個網格，沿用 M20 樹群材質）
  { const P = [], N = [], C = [], S = [], I = [], ICO = new T.IcosahedronGeometry(1, 0), ip = ICO.attributes.position; const vk = new Map(), vs = [], ix = []; for (let i = 0; i < ip.count; i++) { const k = [ip.getX(i), ip.getY(i), ip.getZ(i)].map((v) => v.toFixed(3)).join(); if (!vk.has(k)) { vk.set(k, vs.length); vs.push([ip.getX(i), ip.getY(i), ip.getZ(i)]); } ix.push(vk.get(k)); } ICO.dispose();
    const blob = (x, y, z, rx, ry, sd2, col) => { const b = P.length / 3; vs.forEach((v, i) => { const j = 0.74 + 0.5 * rnd(sd2 + i * 3, i + 5), k = 0.55 + 0.45 * (v[1] * 0.5 + 0.5) + 0.2 * (rnd(i, sd2) - 0.5); P.push(x + v[0] * rx * j, y + v[1] * ry * j, z + v[2] * rx * j); const l = Math.hypot(v[0], v[1] + 0.5, v[2]) || 1; N.push(v[0] / l, (v[1] + 0.5) / l, v[2] / l); C.push(col[0] * k, col[1] * k, col[2] * k); S.push(0); }); for (const i of ix) I.push(b + i); };
    for (const s of rock.shrubs) { const p = fromC(s.u, s.v), r = rnd(s.seed, 3), col = r < 0.3 ? [0.24, 0.29, 0.13] : r < 0.7 ? [0.15, 0.25, 0.08] : [0.21, 0.31, 0.10], n = s.tree ? 4 : 2; for (let k = 0; k < n; k++) { const a = 6.28 * rnd(s.seed + k, 7), d = s.s * (s.tree ? 0.55 : 0.8) * (k ? 1 : 0); blob(p[0] + Math.cos(a) * d, s.y + s.s * (s.tree ? 0.9 + 0.45 * k : 0.12), -p[1] + Math.sin(a) * d, s.s * (0.75 + 0.35 * rnd(k, s.seed)), s.s * (s.tree ? 0.85 : 0.52), s.seed + k * 17, col); } }
    let nl = 0; for (const v of wall.ivy) { // 攀藤：由牆腳往上、上緣參差；葉片朝外微翹
      const m = Math.round(26 * v.w * Math.min(v.h, 6) / 2.2); for (let i = 0; i < m; i++) { const t = Math.pow(rnd(v.seed + i, 1), 0.8), a = (rnd(i, v.seed + 2) - 0.5) * 2, lim = (0.4 + 0.6 * fbm(a * 2.2 + v.seed, 3.1)) * (1 - 0.45 * a * a), y = v.y0 + t * v.h; if (t > lim * 1.35 || y > v.top) continue; const w = v.w * (1 - 0.35 * t) * a + 0.5 * (fbm(t * 5, v.seed + 1.7) - 0.5), s = 0.13 + 0.17 * rnd(i, v.seed + 5), th = 6.28 * rnd(i, v.seed + 6), b = P.length / 3, sh3 = 0.5 + 0.7 * rnd(i, v.seed + 8), out = v.b + 0.04 + 0.12 * rnd(i, 9);
        const o1 = v.F(v.a, 0, 0), o2 = v.F(v.a, 0, 1), n0 = [o2[0] - o1[0], 0.35, o2[2] - o1[2]]; for (const [c0, c1] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const x = (c0 * Math.cos(th) - c1 * Math.sin(th)) * s, h = (c0 * Math.sin(th) + c1 * Math.cos(th)) * s * 1.2, q2 = v.F(v.a + w + x, y + h, out + 0.05 * c1); P.push(...q2); N.push(...n0); C.push(0.13 * sh3, 0.25 * sh3, 0.07 * sh3); S.push(0.01); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); nl++; } }
    const g = new T.BufferGeometry(); for (const [n, a, k] of [['position', P, 3], ['normal', N, 3], ['aC', C, 3], ['aS', S, 1]]) g.setAttribute(n, new T.BufferAttribute(new Float32Array(a), k)); g.setIndex(new T.BufferAttribute(new Uint32Array(I), 1)); g.computeBoundingSphere(); const m = new T.Mesh(g, K.tree); m.name = 'm23-veg'; m.receiveShadow = true; m.castShadow = false; group.add(m); info.tris.veg = I.length / 3; info.ivyLeaves = nl; }
  await breathe();

  // ---------------------------------------------------------------- 6. 引水道水面（共用水面 S35）與三段小瀑布（M21 瀑布的分束水幕，縮小）
  const phone = K.lite, water = createWaterMaterial(T, { preset: 'grotto', phone, deep: [0.02, 0.13, 0.15], shallow: [0.07, 0.23, 0.21], foam: [0.5, 0.62, 0.6], sky: [0.42, 0.58, 0.68], depthFull: 0.8, foamDepth: 0.1, waveScale: 0.5, waveSpeed: 1.3, waveHeight: 0.01, ripple: 0.07, fresnel: 0.5, glint: 700, alpha: [0.72, 0.94] }); own.push(water.material);
  const FV = M10.AQ.pts[0][1], ROOFY = 47.3; // 小瀑布：自岩面水口落到岩肩水潭、溢過岩肩、落進水槽；槽尾落入水池
  { const P = [], Dp = [], I = [], add = (u, y, v, d) => { const p = fromC(u, v); P.push(p[0], y, -p[1]); Dp.push(d); return P.length / 3 - 1; };
    const pts = wall.chan; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dv = (b[1] - a[1]) / L, du = (b[0] - a[0]) / L, n = Math.ceil(L / 6), s1 = i === 1 ? 7.4 : -0.6; let pr = null; for (let k = 0; k <= n; k++) { const s = lerp(s1, L + 0.6, k / n), t = s / L, y = lerp(a[2], b[2], clamp(t, 0, 1)) + 0.12, w = 1.0, r = [-1, -0.5, 0, 0.5, 1].map((o) => add(a[0] + du * s - dv * o * w, y, a[1] + dv * s + du * o * w, Math.abs(o) > 0.9 ? 0.16 : 0.5)); if (pr) for (let j = 0; j < 4; j++) I.push(pr[j], r[j], pr[j + 1], pr[j + 1], r[j], r[j + 1]); pr = r; } }
    if (PL && PL.plain) { const w = PL.waterMesh(), b = P.length / 3; for (const e of w.v) add(...e); for (const k of w.i) I.push(b + k); } // M26：平原的水池、明渠、噴水池併進同一個水面網格
    { const r = [[247.2, -2.7], [247.2, 2.7], [241.2, 2.7], [241.2, -2.7]].map(([u, o]) => add(u, ROOFY, FV + o, 0.6)); I.push(r[0], r[1], r[2], r[0], r[2], r[3]); const e = [add(241.3, ROOFY, FV - 0.55, 0.3), add(241.3, ROOFY, FV + 0.55, 0.3), add(234.9, ROOFY - 0.1, FV + 0.55, 0.3), add(234.9, ROOFY - 0.1, FV - 0.55, 0.3)]; I.push(e[0], e[1], e[2], e[0], e[2], e[3]); } // 接水石槽與溢流口
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('depth', new T.Float32BufferAttribute(Dp, 1)); g.setIndex(I); g.computeBoundingSphere(); water.material.side = T.DoubleSide; const m = new T.Mesh(g, water.material); m.name = 'm23-aq-water'; group.add(m); if (PL && PL.plain) api.m24.water = m; info.tris.water = I.length / 3; }
  let fallMat = null; { let f0 = null; for (let i = 0; i < 120 && !f0; i++) { const o = api.scene.getObjectByName('m21-water-fall'); f0 = o && o.material && o.material.isShaderMaterial ? o.material : null; if (!f0) { if (window.__m21 && window.__m21.pass2 && window.__m21.pass2.water && window.__m21.pass2.water.state === 'fail') break; await new Promise((r) => setTimeout(r, 250)); } }
    if (f0) { fallMat = f0.clone(); fallMat.name = 'm23-fall'; own.push(fallMat); } else info.note.push('找不到 M21 瀑布材質，小瀑布未建'); }
  if (fallMat) { let cutI = -1; const P = [], A = [], L = [], I = [], uF = rock.uF, loV = Math.max(W2.frontBase(FV), 30);
    const ribbon = (y1, y0, hw0, hw1, path, layer, NV, NU, seed) => { const b = P.length / 3; for (let i = 0; i <= NV; i++) { const f = Math.pow(i / NV, 1.25), y = lerp(y1, y0, f), hw = lerp(hw0, hw1, Math.pow(f, 0.8)); for (let j = 0; j <= NU; j++) { const z = (j / NU) * 2 - 1, p = path(f, y, z * hw); P.push(p[0], p[1], p[2]); A.push(z * hw * 2.1 + seed, Math.sqrt(Math.max(0, (y1 - y) / 4.9)) * 1.25, z, f); L.push(layer); } } for (let i = 0; i < NV; i++) for (let j = 0; j < NU; j++) { const a = b + i * (NU + 1) + j, c = a + NU + 1; I.push(a, c, a + 1, a + 1, c, c + 1); } };
    const W = (u, y, v) => { const p = fromC(u, v); return [p[0], y, -p[1]]; };
    let um = 1e9; const y1 = 97, wallU = (y, o) => uF(FV + o, Math.max(y, loV + 0.5)); const track = []; for (let i = 0; i <= 40; i++) { const y = lerp(y1, ROOFY, i / 40); um = Math.min(um + 0.0, wallU(y, 0), wallU(y, -1.2), wallU(y, 1.2)); track.push(um); } // 水不會往回穿進岩壁：取沿途最外緣
    const tr = (f) => { const k = clamp(((y1 - lerp(y1, ROOFY, f)) / (y1 - ROOFY)) * 40, 0, 39.99), i = Math.floor(k); return lerp(track[i], track[i + 1], k - i); };
    ribbon(y1, ROOFY, 0.75, 1.75, (f, y, o) => W(Math.min(tr(f), 249) - 0.35 - 1.5 * Math.sqrt(f), y, FV + o), 0, 26, 6, 0); if (!phone) ribbon(y1, ROOFY, 0.7, 1.5, (f, y, o) => W(Math.min(tr(f), 249) - 0.12 - 1.2 * Math.sqrt(f), y, FV + o), 1, 26, 5, 7);
    const c1 = lerp(M10.AQ.pts[0][2], M10.AQ.pts[1][2], 8.6 / 31);
    if (PL && PL.plain) { ribbon(ROOFY - 0.1, PL.mainPool.y + 0.02, 0.55, 1.5, (f, y, o) => W(234.9 - 2.2 * Math.sqrt(f), y, FV + o), 0, 20, 6, 3); if (!phone) ribbon(ROOFY - 0.1, PL.mainPool.y + 0.02, 0.5, 1.25, (f, y, o) => W(234.7 - 1.9 * Math.sqrt(f), y, FV + o), 1, 20, 5, 9); // M26：岩肩溢流直接落進主蓄水池
      cutI = I.length; /* 以下是噴水池與公園的細水柱：另成一個網格，走到 130 m 內才畫 */ PL.falls.forEach((q, i) => ribbon(q.y1, q.y0, q.w0, q.w1, (f, y, o) => W(q.c[0] + q.t[0] * (0.1 + q.out * Math.sqrt(f)) - q.t[1] * o, y, q.c[1] + q.t[1] * (0.1 + q.out * Math.sqrt(f)) + q.t[0] * o), 0, 8, 4, 13 + i)); }
    else { ribbon(ROOFY - 0.1, c1 + 0.1, 0.5, 0.8, (f, y, o) => W(234.9 - 0.9 * Math.sqrt(f), y, FV + o), 0, 12, 5, 3);
    const e = M10.AQ.pts[2], py = W2.cityFloor(36) + 0.62; ribbon(e[2] + 0.14, py, 0.85, 1.15, (f, y, o) => { const a = M10.AQ.pts[1], l = Math.hypot(e[0] - a[0], e[1] - a[1]), du = (e[0] - a[0]) / l, dv = (e[1] - a[1]) / l, s = 0.6 + 1.5 * Math.sqrt(f); return W(e[0] + du * s - dv * o, y, e[1] + dv * s + du * o); }, 0, 14, 6, 11); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aF', new T.Float32BufferAttribute(A, 4)); g.setAttribute('aL', new T.Float32BufferAttribute(L, 1)); if (cutI < 0) cutI = I.length; g.setIndex(I.slice(0, cutI)); if (cutI < I.length) { const nv0 = I.slice(0, cutI).reduce((a, q) => Math.max(a, q), 0) + 1; g.setAttribute('position', new T.Float32BufferAttribute(P.slice(0, nv0 * 3), 3)); g.setAttribute('aF', new T.Float32BufferAttribute(A.slice(0, nv0 * 4), 4)); g.setAttribute('aL', new T.Float32BufferAttribute(L.slice(0, nv0), 1)); } g.computeBoundingSphere(); const m = new T.Mesh(g, fallMat); m.name = 'm23-aq-fall'; group.add(m); info.tris.fall = I.length / 3;
    if (cutI < I.length) { const j = Uint32Array.from(I.slice(cutI)), k0 = j.reduce((a, q) => Math.min(a, q), 1e9), g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(P.slice(k0 * 3), 3)); g2.setAttribute('aF', new T.Float32BufferAttribute(A.slice(k0 * 4), 4)); g2.setAttribute('aL', new T.Float32BufferAttribute(L.slice(k0), 1)); g2.setIndex(new T.BufferAttribute(j.map((q) => q - k0), 1)); g2.computeBoundingSphere(); const o = new T.Mesh(g2, fallMat); o.name = 'm23-aq-jets'; group.add(o); api.m24.jets = o; } }
  { const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null, sunV = new T.Vector3(), sky = new T.Color(0.42, 0.58, 0.68), arg = { sun: sunV, night: 0, sky, paused: false }; let last = null; // 看不到水時不推進
    const tk = () => { const now = performance.now(), dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000); last = now; if (dt < 0.0005) return; arg.paused = document.body.classList.contains('still'); sunV.copy(api.sun.position).sub(api.sun.target.position); const k = mq && mq.matches ? 0.15 : 1; water.update(dt * k, arg); if (fallMat && !arg.paused) fallMat.uniforms.uTime.value += dt * k; };
    for (const m of group.children) if (/^m23-aq-/.test(m.name)) { m.receiveShadow = m.castShadow = false; m.onBeforeRender = tk; } }

  // ---------------------------------------------------------------- 7. 一次換裝：掛上新件、藏舊件、城內材質接上共用光照
  for (const m of group.children) { m.matrixAutoUpdate = false; m.updateMatrix(); }
  const tm = ex.town.mesh, m10 = new T.MeshLambertMaterial({ name: 'm23-town', vertexColors: true, side: T.DoubleSide }); own.push(m10); // 階梯、劇場、攤棚底座：補上和全城量體相同的暖色間接光，不再發藍
  m10.onBeforeCompile = (sh2) => { sh2.fragmentShader = sh2.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vec3(0.2, 0.188, 0.168);'); }; m10.customProgramCacheKey = () => 'm23-town';
  if (S30) { const { fade } = await import('./m25-cull.js'), { STREET25: R } = await import('./m25-street.js'), nm = M30.streetMat30(T, src['m13-castle_stone'], S30.tex), sm = fade(nm, ...R.fade), fr = fade(nm, ...R.far); let n = 0; street.group.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && /^m13-castle_stone(25)?$/.test(o.material.name)) { o.material = !/25$/.test(o.material.name) ? nm : /^m13-s-/.test(o.name) ? fr : sm; n++; } }); window.__m30 = { ...window.__m30, state: 'ok', street: n }; } // M30：工坊街（房屋與街道家具）的石材換成 04；漸顯距離與原本相同
  if (S33 && api.m24 && api.m24.axis33) { const L = new Map(); let n = 0; street.group.traverse((o) => { if (!o.isMesh || Array.isArray(o.material) || !/^m13-pave_(cobble|stone)$/.test(o.material.name)) return; if (!L.has(o.material)) L.set(o.material, S33.m.streetPave33(T, o.material, S33.s, api.m24.axis33, /stone$/.test(o.material.name))); o.material = L.get(o.material); n++; }); window.__m33.done.street = n; window.__m33.done.city = true; } // M33：工坊街鋪面
  const seen = new Set(); for (const root of [art.group, city, street.group]) root.traverse((o) => { for (const m of [].concat(o.material || [])) if (m && !seen.has(m) && /^(m13-(plaster|castle_stone|roof|oak_wood|dark_iron|paint|gloss|sign|pave_)|m14-(paint|water)|m135-proc)/.test(m.name)) { seen.add(m); lit(m, /pave_/.test(m.name) ? { fill: [0.24, 0.215, 0.18] } : {}); } });
  for (const m of art.group.children) if (/^m14-(rt|cl)-stone$/.test(m.name)) m.material = MATS.stone; // 階地擋牆與石欄：同一套石材變化（沒有 aW 屬性時取預設值）
  if (PL && api.m24 && api.m24.mats) { const g = api.m24; lit(g.mats.ground, { fill: [0.17, 0.152, 0.128] }); for (const m of g.group.children) { if (m.userData.k === 'stone') m.material = MATS.stone; else if (m.userData.k !== 'glow') lit(m.material); } window.__m24 = { ...window.__m24, state: 'ok' }; if (PL.plain) window.__m26 = { ...window.__m26, state: 'ok' }; } // M24：平台、擋牆、鋪面接上同一套洞內明暗與燈火
  lit(K.near, { terr: true }); lit(K.far, { terr: true }); lit(m10); if (tm) tm.material = m10;
  { const small = group.children.filter((m) => /^m23-(wall-(paint|glow)|aq-)/.test(m.name)), set = (far) => { for (const m of small) m.visible = !far; }; city.userData.onFar = set; const st = ex.st, [cu, cv] = W2.toC(st.mode === 'fly' ? st.fx : st.x, st.mode === 'fly' ? st.fn : st.n); set(Math.hypot(Math.max(-cu, 0, cu - 250), Math.max(-250 - cv, 0, cv - 250)) > 445); } // 離城 460 m 外不畫檢查點、燈具與水（該處看不到城）
  art.group.add(group); info.hidden = [];
  for (const m of art.group.children) if (/^m14-(mo|cs|mr|wl|gt|aq)-/.test(m.name)) { m.visible = false; info.hidden.push(m.name); }
  if (ex.town.water) { ex.town.water.visible = false; info.hidden.push('m10-water'); }
  api.city23on = true; const oc = api.structures.oldCity; if (oc && api.exploring()) oc.visible = false;
  try { api.renderer.compile(api.scene, api.camera); } catch (e) { /* 預編譯失敗不影響執行 */ }
  info.patched = seen.size + 3; info.wall = wall.stat; info.rock = rock.stats; info.map = [nu, nv]; info.sunShift = [+sU.toFixed(3), +sV.toFixed(3)]; info.ms = Math.round(performance.now() - t0); info.state = 'ok'; info.group = undefined;
  return info;
}
