// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M24 城內地形件的 three 包裝（只在 plan24 開啟時由 m3.js 載入）。human_reviewed: false
// buildMeshes(api)：開頁先用頂點色白盒材質掛上（m10-build 呼叫）；dress(api, ex, { art, street })：街景貼圖就緒後同一批網格換成正式材質，不另疊一層。
// 地面材質只有一個：遮罩貼圖 c24T（0.5 m 一格，R＝石板、G＝卵石、B＝草、A＝磨損）決定鋪面種類，邊界由雜訊打散。燈光與明暗由 m23-city 的 lit() 接在最後一步。
import { buildGeo } from './m24-geo.js';

const BOX = [-30, 534, -262, 262], RES = 0.5;
const WHITE = { ground: 0xd2c6a6, stone: 0xcdc2a8, plaster: 0xeadfc8, roof: 0xc56f47, paint: 0xffffff, glow: 0xffffff };

export function buildMeshes(api) {
  const T = api.THREE, g = buildGeo({ W1: api.W1, W2: api.W2, PLAN: api.M10.PLAN }), group = new T.Group(), zones = []; group.name = 'm24-plan';
  const mats = Object.fromEntries(Object.entries(WHITE).map(([k, c]) => [k, new (k === 'glow' ? T.MeshBasicMaterial : T.MeshLambertMaterial)({ name: `m24-white-${k}`, color: c, vertexColors: true })]));
  for (const [key, b] of Object.entries(g.buckets)) {
    const [k, zone] = key.split('|'), geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(b.p, 3)); geo.setAttribute('normal', new T.BufferAttribute(b.n, 3)); geo.setAttribute('color', new T.BufferAttribute(b.c, 3)); geo.setAttribute('uv', new T.BufferAttribute(b.uv, 2)); if (k === 'stone') geo.setAttribute('aW', new T.BufferAttribute(b.w, 4)); geo.setIndex(new T.BufferAttribute(b.i, 1)); geo.computeBoundingBox(); geo.computeBoundingSphere();
    const m = new T.Mesh(geo, mats[k]); m.name = `m24-${k}${zone ? `-${zone}` : ''}`; m.userData.k = k; m.receiveShadow = k !== 'glow'; m.castShadow = false; m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m); if (zone) zones.push(m);
  }
  const h = { group, zones, geo: g, state: 'white', tris: g.stat.tris };
  // 城牆內的平原街道上（步行眼高），城外遠處的樹群、溪流與沿路植被整片被城牆與屋群擋住：實測 88 個站位、6 個方位逐像素比對，差異在雜訊以內。
  // 用圖層關掉（不動各自的 visible 開關），一離開城牆範圍或升高就恢復。會投影的件不列入，陰影圖不受影響。
  // 工坊街（東北角）連東側遠坡的樹群 1、3、5 也看不到，在街上再多關這三群。
  let far = false, occ = null, hid = 0; const OCC1 = /^m20-grove-[135]-/, OCC = api.M10.PLAN.plain ? /^(m20-grove-[24678]-|m20-river|m21-water)/ : /^(m20-grove-[24678]-|m20-river|m21-water|m21-veg)/; // M26：平原自己有草花（同一批 m21-veg），不能關
  h.occlude = (on) => { // on：0 全開、1 平原街道、2 工坊街
    if (on === hid) return; if (occ) for (const o of occ) o.layers.enable(0); occ = [];
    if (on) api.scene.traverse((o) => { if (o.isMesh && !o.castShadow && (OCC.test(o.name) || (on === 2 && OCC1.test(o.name)))) { o.layers.disable(0); occ.push(o); } }); hid = on; h.hidden = occ.length; };
  h.update = (x, y, z) => { const [u, v] = api.W2.toC(x, -z); h.occlude(u > 5 && u < 246 && Math.abs(v) < 243 && y < api.W2.cityFloor(u) + 2.4 ? (u > 157 && u < 235 && v > 166 && v < 199 ? 2 : 1) : 0);
    // 離城 455 m 外的路段看不到城（m24-verify 逐點驗過），平台與擋牆整組不畫
    const cd = Math.hypot(Math.max(-u, 0, u - 520), Math.max(Math.abs(v) - 250, 0)); far = cd > (far ? 430 : 455) || api.M10.unseen(x, -z, y); group.visible = !far; if (h.water) { const P = api.M10.PLAN, low = u < 270 && y < api.W2.cityFloor(Math.min(u, 250)) + 2.6; if (!low || P.pools.some((q) => P.poolD(q, u, v) < 120) || P.canalD(u, v) < 9 || P.canals.some((c) => c.P.some((p) => Math.hypot(p[0] - u, p[1] - v) < 110)) || Math.hypot(P.basin.c[0] - u, P.basin.c[1] - v) < 120) h.water.layers.enable(0); else h.water.layers.disable(0); } /* M26：街上離水 110 m 外看不到水面（水面低於池緣 0.74 m 以上，又有屋群），少一個 draw call */ if (h.jets) h.jets.visible = !far && api.M10.PLAN.falls.some((f) => Math.hypot(f.c[0] - u, f.c[1] - v) < 130); if (far) return;
    for (const m of zones) { const b = m.geometry.boundingBox, d = Math.hypot(Math.max(b.min.x - x, 0, x - b.max.x), Math.max(b.min.y - y, 0, y - b.max.y), Math.max(b.min.z - z, 0, z - b.max.z)); m.visible = api.L25 ? d < 96 : d < (m.visible ? 62 : 50); } }; // M25：街上小物 74–95 m 以抖動漸顯，不整區跳出
  return h;
}

function noiseTex(T) { // 128² 週期雜訊（四個頻道各一組）
  const N = 128, px = new Uint8Array(N * N * 4), h = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  for (let c = 0; c < 4; c++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0, a = 0.5, f = 8 >> (c > 2 ? 1 : 0); for (let o = 0; o < 4; o++) { const u = (x / N) * f, w = (y / N) * f, i = Math.floor(u), j = Math.floor(w), s = (t) => t * t * (3 - 2 * t), p = s(u - i), q = s(w - j), k = (m, n) => h(((m % f) + f) % f, ((n % f) + f) % f, c * 9 + o); v += a * ((k(i, j) * (1 - p) + k(i + 1, j) * p) * (1 - q) + (k(i, j + 1) * (1 - p) + k(i + 1, j + 1) * p) * q); a *= 0.5; f *= 2; } px[(y * N + x) * 4 + c] = Math.round(255 * Math.min(1, v / 0.9375)); }
  const t = new T.DataTexture(px, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; t.name = 'c24N'; return t;
}
function maskTex(T, P, W2, M26, M33 = null) {
  const nu = Math.round((BOX[1] - BOX[0]) / RES), nv = Math.round((BOX[3] - BOX[2]) / RES), px = new Uint8Array(nu * nv * 4), put = (u, v, r, f) => { const i0 = Math.max(0, Math.floor((u - r - BOX[0]) / RES)), i1 = Math.min(nu, Math.ceil((u + r - BOX[0]) / RES)), j0 = Math.max(0, Math.floor((v - r - BOX[2]) / RES)), j1 = Math.min(nv, Math.ceil((v + r - BOX[2]) / RES)); for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const d = Math.hypot(BOX[0] + (i + 0.5) * RES - u, BOX[2] + (j + 0.5) * RES - v); if (d < r) f((j * nu + i) * 4, d); } };
  const mx = (o, c, v) => { if (px[o + c] < v) px[o + c] = v; }, fall = (d, h, s = 1.2) => Math.max(0, Math.min(1, (h - d) / s + 0.5)) * 255;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const u = BOX[0] + (i + 0.5) * RES, v = BOX[2] + (j + 0.5) * RES, o = (j * nu + i) * 4, cave = u > 250; px[o] = cave ? 118 : 0; px[o + 1] = cave ? 158 : 104; px[o + 2] = cave ? 0 : 84; if (!cave && P.inRect(u, v, [166, 229, 134, 230])) { px[o + 1] = 20; px[o + 2] = 220; } } // 平原空地＝夯土帶草；洞內＝磨損石板夾碎石
  for (const L of [...P.lots, ...P.fixed]) { const r = Math.hypot(L.w, L.d) / 2 + 1.6; put(L.c[0], L.c[1], r, (o) => { const i = (o / 4) % nu, j = Math.floor(o / 4 / nu), d = P.localD(L, BOX[0] + (i + 0.5) * RES, BOX[2] + (j + 0.5) * RES); mx(o, 1, fall(d, 0.7, 1) * 0.8); if (d < 1.6) px[o + 2] = Math.min(px[o + 2], 60 + 90 * Math.max(0, d - 0.6)); }); } // 屋腳一圈碎石
  const line = (pl, h, ch, val, s) => { for (const p of P.resample(pl, 0.7)) put(p[0], p[1], h + 1.6, (o, d) => { const a = fall(d, h, s) / 255; mx(o, ch, a * val); if (a > 0.3) px[o + 2] = Math.min(px[o + 2], 255 * (1 - a)); }); };
  if (M26) M26.paint24({ P, px, nu, nv, BOX, RES }); else P.streets.forEach((s, k) => { if (s.alley) line(s.P, 1.35, 1, 190, 1); else if (k) line(s.P, s.h + 0.3, 1, 255, 1); }); if (!M26) { const M = P.streets[0].P; line(M, 6.4, 1, 255, 1); for (const p of P.resample(M, 0.7)) put(p[0], p[1], 5.6, (o, d) => mx(o, 0, fall(d, 4, 0.9))); }
  for (const s of P.lanes) line(s.P, 1.7, 1, 235, 1);
  if (!M26) for (const q of P.squares) { if (q.r) { const [a, b, c, d] = q.r, m = q.pool ? 2.4 : 0; for (let u = a - m; u < b + m; u += RES) for (let v = c - m; v < d + m; v += RES) { const o = (Math.floor((v - BOX[2]) / RES) * nu + Math.floor((u - BOX[0]) / RES)) * 4; px[o] = 255; px[o + 2] = 0; } } else put(q.c[0], q.c[1], q.rad + 1.2, (o, d) => { mx(o, 0, fall(d, q.rad)); if (d < q.rad) px[o + 2] = 0; if (Math.abs(d - q.rad + 1.1) < 0.5) px[o] = 90; }); }
  for (const q of P.courts) put(q.c[0], q.c[1], Math.max(q.ru, q.rv) + 2, (o) => { const i = (o / 4) % nu, j = Math.floor(o / 4 / nu), e = Math.sqrt(((BOX[0] + (i + 0.5) * RES - q.c[0]) / q.ru) ** 2 + ((BOX[2] + (j + 0.5) * RES - q.c[1]) / q.rv) ** 2); if (e < 1.02) mx(o, 0, 255); if (Math.abs(e - 0.93) < 0.018) { px[o] = 70; px[o + 1] = 255; } });
  for (let o = 0; o < nu * nv; o++) px[o * 4 + 3] = 255; if (M33) M33.diag = M33.m.paint33(P, W2, px, nu, nv, BOX, RES); // M33：A 頻道改放鋪面區域編號
  const t = new T.DataTexture(px, nu, nv, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.name = 'c24T'; void W2; return t;
}

export async function dress(api, ex, { art }) {
  const T = api.THREE, h = api.m24, P = api.M10.PLAN, W2 = api.W2, src = art.src, t0 = performance.now(), breathe = () => new Promise((r) => setTimeout(r, 0));
  const S = src['m13-castle_stone'], Cb = src['m13-pave_cobble'], Fl = src['m13-pave_stone']; if (!S || !Cb || !Fl || !Cb.map || !Fl.map) throw new Error('缺少街景石材或鋪面貼圖');
  const o0 = W2.fromC(0, 0), oU = W2.fromC(1, 0), oV = W2.fromC(0, 1), M26 = P.plain ? await import('./m26-build.js') : null, M33 = api.pave33 ? await api.pave33 : null, mask = maskTex(T, P, W2, M26, M33); await breathe(); const noise = noiseTex(T); await breathe();
  const U = { c24T: { value: mask }, c24N: { value: noise }, c24F: { value: Fl.map }, c24C: { value: Cb.map }, c24FN: { value: Fl.normalMap }, c24CN: { value: Cb.normalMap }, c24K: { value: Fl.color.clone() }, c24L: { value: Cb.color.clone() }, c24O: { value: new T.Vector4(o0[0], -o0[1], 0, 0) }, c24A: { value: new T.Vector4(oU[0] - o0[0], -(oU[1] - o0[1]), oV[0] - o0[0], -(oV[1] - o0[1])) } };
  const m = new T.MeshStandardMaterial({ name: 'm24-ground', roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = `varying vec3 vG24;\n${sh.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\n\tvG24 = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `uniform sampler2D c24T, c24N, c24F, c24C, c24FN, c24CN; uniform vec4 c24O, c24A; uniform vec3 c24K, c24L; varying vec3 vG24; vec2 q24; float wf24, wc24, wg24;\n${sh.fragmentShader}`.replace('#include <map_fragment>', `
  vec2 e24 = vG24.xz - c24O.xy; q24 = vec2(dot(e24, c24A.xy), dot(e24, c24A.zw)); float cd24 = length(vViewPosition);
  vec4 n1 = texture2D(c24N, q24 * 0.043), n2 = texture2D(c24N, q24 * 0.21 + 0.3), n3 = texture2D(c24N, q24 * 0.0083 + 0.6);
  vec4 t24 = texture2D(c24T, (q24 + (n2.rg - 0.5) * 0.7 - vec2(${BOX[0].toFixed(1)}, ${BOX[2].toFixed(1)})) / vec2(${(BOX[1] - BOX[0]).toFixed(1)}, ${(BOX[3] - BOX[2]).toFixed(1)}));
  float j24 = (n2.b - 0.5) * 0.42 + (n1.g - 0.5) * 0.34;
  wf24 = smoothstep(0.40, 0.58, t24.r + j24 * (1.0 - abs(t24.r * 2.0 - 1.0) * 0.7)); wc24 = (1.0 - wf24) * smoothstep(0.34, 0.60, t24.g + j24 * 0.9); wg24 = (1.0 - wf24) * (1.0 - wc24) * smoothstep(0.34, 0.62, t24.b + j24 * 1.1);
  vec3 fA = texture2D(c24F, q24 / 2.5).rgb, fB = texture2D(c24F, q24.yx / 3.1 + 0.37).rgb, cA = texture2D(c24C, q24 / 2.2).rgb;
  vec3 fl24 = mix(fA, fB, smoothstep(0.42, 0.58, n1.r)) * c24K * mix(vec3(0.93, 0.90, 0.84), vec3(1.06, 1.03, 0.97), n3.r); fl24 = mix(vec3(dot(fl24, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.10, 1.0, 0.82), fl24, 0.45) * (0.80 + 0.36 * n1.b);
  vec3 co24 = cA * c24L * mix(vec3(0.94, 0.88, 0.80), vec3(1.05, 1.0, 0.93), n3.g) * (0.78 + 0.40 * n1.a);
  vec3 ea24 = mix(vec3(0.36, 0.285, 0.19), vec3(0.52, 0.43, 0.30), n1.r * 0.6 + n2.g * 0.4) * (0.86 + 0.28 * n2.a);
  vec3 gr24 = mix(vec3(0.15, 0.21, 0.07), vec3(0.33, 0.37, 0.14), n2.r * 0.55 + n1.b * 0.45) * (0.8 + 0.4 * n2.b);
  diffuseColor.rgb = ea24 * (1.0 - wf24 - wc24 - wg24) + fl24 * wf24 + co24 * wc24 + gr24 * wg24;
`).replace('#include <normal_fragment_maps>', `{ float fd24 = 1.0 - smoothstep(18.0, 60.0, length(vViewPosition)); if (fd24 > 0.0) { vec2 b24 = (texture2D(c24FN, q24 / 2.5).xy - 0.5) * wf24 + (texture2D(c24CN, q24 / 2.2).xy - 0.5) * wc24; vec3 w24 = vec3(b24.x * c24A.x + b24.y * c24A.z, 0.0, b24.x * c24A.y + b24.y * c24A.w); normal = normalize(normal + (viewMatrix * vec4(w24, 0.0)).xyz * 1.3 * fd24); } }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vec3(0.10, 0.094, 0.082);'); };
  m.customProgramCacheKey = () => 'm24-ground'; if (M26) { M26.groundMat(T, m, P); const quad = M26.poolQuad(api, P), treeLod = M26.treeLod(api, art.group); window.__m26 = { ...window.__m26, state: 'art', quad, treeLod }; await breathe(); }
  if (M33) { M33.m.groundMat33(T, m, M33.s, { plain: !!M26, box: BOX, res: RES }); h.axis33 = { c24O: U.c24O, c24A: U.c24A }; window.__m33.done.ground = M33.diag; } // M33：石鋪的部分換成新鋪面
  const paint = new T.MeshStandardMaterial({ name: 'm24-paint', vertexColors: true, roughness: 0.82, metalness: 0 }); paint.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vec3(0.22, 0.207, 0.185);'); }; paint.customProgramCacheKey = () => 'm24-paint';
  const mats = { ground: m, stone: S, plaster: src['m13-plaster'] || S, roof: src['m13-roof'] || S, paint, glow: art.mats.glow }, old = new Set();
  const zoneM = api.L25 ? (await import('./m25-cull.js')).fade(paint, 74, 95) : null;
  for (const o of h.group.children) { old.add(o.material); o.material = zoneM && h.zones.includes(o) && o.userData.k === 'paint' ? zoneM : mats[o.userData.k]; } for (const x of old) x.dispose();
  h.state = 'art'; h.mats = mats; h.ms = Math.round(performance.now() - t0); ex.forceShadow(); return h;
}
