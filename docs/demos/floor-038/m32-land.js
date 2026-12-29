// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M32 重要建築與公會據點的畫面件（lm=0 關閉）。由 m135-city 建城時呼叫。human_reviewed: false
// 遠景版：14 棟＋3 據點合成一個網格，一次 draw call；看得到的才送，260 m 外改送扣掉細件的索引（同一批頂點，輪廓不動），初見點也是這一份。
// 近景版：走近時由背景工作生成，每棟一個網格、同一個材質；和遠景版在同一像素互補抖動，漸變帶與 M31 相同（高畫質 40–60 m）。
// 石牆取 M30 的石紋陣列（切石 01、亂石 04），鋪面取 M33 的鋪面陣列；屋瓦、木、灰泥沿用街景材質的貼圖。基座、台階、欄牆在 m32-plan.js，寫進 m24 的石材網格。
import { GLSL30 } from './m30-stone.js';
import { glsl33 } from './m33-stone.js';
import { PAL } from './m28-parts.js';
import { pack32, KIND as K } from './m32-pack.js';
import { padTop } from './m32-plan.js';

const LOAD = 22, KEEP = 26, RAMP = 500, THIN = [260, 275]; // 預載餘裕、釋放遲滯（m）、剛載入時的漸入（毫秒）、改送精簡索引的距離（含遲滯）

export function land32(T, api, plan, mats, S30, band) {
  const info = window.__m32 = { ...window.__m32, state: 'loading', band, near: { loaded: 0, drawn: 0, n: 0, max: 0, late: 0, errors: 0 }, far: {} }, t0 = performance.now(), sites = plan.sites, uS = new Float32Array(32), group = new T.Group(); group.name = 'm32-land'; group.matrixAutoUpdate = false;
  const pave = api.pave33 && api.M10.PLAN.k33 ? glsl33() : null, fade = new T.Vector2(...(band || [1, 2])), hasPave = { value: 0 }, dummy = new T.DataArrayTexture(new Uint8Array([128, 128, 136, 255]), 1, 1, 1); dummy.needsUpdate = true;
  const mat = material(T, mats, S30, { uS, fade, pave, hasPave, dummy }); if (pave) api.pave33.then((r) => { if (r) { mat.userData.h33.value = r.s.tex; hasPave.value = 1; } });

  // ---------------------------------------------------------------- 遠景版：全部合成一份
  const parts = sites.map((S, i) => { S.hid = i; const e = padTop(S).map(([a, b, c, d]) => [[[a, 0.004, d], [b, 0.004, d], [b, 0.004, c], [a, 0.004, c]], 'pave', PAL.pave]); return pack32(S.K, { org: S.org, ry: S.ry, hid: i, extra: e, thin: true }); });
  for (const S of sites) { S.tris = S.K.tris; S.K = null; S.F = S.X = S.base = null; } // 生成用的暫存不留
  const nv = parts.reduce((a, d) => a + d.P.length / 3, 0), nf = parts.reduce((a, d) => a + d.I.length, 0), nj = parts.reduce((a, d) => a + d.J.length, 0), at = { position: new Float32Array(nv * 3), normal: new Int8Array(nv * 4), uv: new Float32Array(nv * 2), aC: new Uint8Array(nv * 4), aX: new Uint8Array(nv * 4) }, IX = new Uint32Array(nf * 2 + nj); let v = 0, a = 0, b = nf;
  parts.forEach((d, i) => { const S = sites[i]; for (const [k, s, z] of [['position', d.P, 3], ['normal', d.N, 4], ['uv', d.U, 2], ['aC', d.C, 4], ['aX', d.X, 4]]) at[k].set(s, v * z); for (let q = 0; q < d.I.length; q++) IX[a + q] = d.I[q] + v; for (let q = 0; q < d.J.length; q++) IX[b + q] = d.J[q] + v; S.full = [a, d.I.length]; S.thin = [b, d.J.length]; a += d.I.length; b += d.J.length; v += d.P.length / 3; const B = d.box; S.box = B; S.sph = new T.Sphere(new T.Vector3((B[0] + B[1]) / 2, (B[2] + B[3]) / 2, (B[4] + B[5]) / 2), Math.hypot(B[1] - B[0], B[3] - B[2], B[5] - B[4]) / 2); S.lv = -1; });
  const geo = geometry(at), ix = new T.BufferAttribute(IX, 1), dyn = nf + nj; ix.setUsage(T.DynamicDrawUsage); geo.setIndex(ix); geo.setDrawRange(0, nf); geo.computeBoundingSphere(); const far = new T.Mesh(geo, mat); far.name = 'm32-far'; far.frustumCulled = false; far.receiveShadow = far.castShadow = true; far.matrixAutoUpdate = false; far.userData.own26 = true; group.add(far); let dr = [0, nf];
  far.onBeforeShadow = () => geo.setDrawRange(nf, nj); far.onAfterShadow = () => geo.setDrawRange(...dr); // 投影一律用精簡版整份；只在陰影圖重畫時送出
  function geometry(o) { const g = new T.BufferGeometry(); for (const [k, z, n] of [['position', 3, false], ['normal', 4, true], ['uv', 2, false], ['aC', 4, true], ['aX', 4, false]]) g.setAttribute(k, new T.BufferAttribute(o[k], z, n)); return g; }

  // ---------------------------------------------------------------- 近景版：分批載入
  const [R0, R1] = band || [0, 0]; let W = null, busy = false; const cam = new T.Vector3(1e9, 0, 0), fr = new T.Frustum(), PM = new T.Matrix4(), inbox = [];
  for (const S of sites) { S.st = 0; S.a = 0; S.dist = 1e9; S.mesh = null; }
  if (band) try { W = new Worker(new URL('./m32-worker.js', import.meta.url), { type: 'module' }); W.onmessage = (e) => { const m = e.data; if (m.ready) { info.worker = true; return; } busy = false; const S = sites[m.hid]; if (!S) { W = null; return; } if (m.error) { S.st = 9; info.near.errors++; console.warn('[M32] 近景版生成失敗，這棟留在遠景版', S.key, m.error); return; } if (S.st === 1) { S.st = 2; inbox.push([S, m.d]); info.near.n++; info.near.max = Math.max(info.near.max, Math.round(m.d.ms)); } }; W.onerror = (e) => { console.warn('[M32] 背景生成無法啟動，只用遠景版', e.message || e); W = null; busy = false; info.worker = false; }; W.postMessage({ init: import.meta.resolve('three') }); } catch (e) { W = null; }
  function insert(S, d) { const g = geometry({ position: d.P, normal: d.N, uv: d.U, aC: d.C, aX: d.X }); g.setIndex(new T.BufferAttribute(d.I, 1)); g.boundingSphere = new T.Sphere(S.sph.center.clone(), S.sph.radius + 1); const m = new T.Mesh(g, mat); m.name = `m32-near-${S.key}`; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; m.userData.own26 = true; m.visible = false; group.add(m); S.mesh = m; S.ntris = d.tris; S.st = 3; info.near.loaded++; if (S.dist > R1) S.a = 1; else { S.a = 0.004; S.t0 = performance.now(); info.near.late++; } uS[S.hid] = S.a; }
  function release(S) { if (S.mesh) { S.mesh.removeFromParent(); S.mesh.geometry.dispose(); S.mesh = null; info.near.loaded--; } S.st = 0; S.a = 0; uS[S.hid] = 0; }

  let sig = ''; const opt = { thin: THIN }; // 驗證用：可改換級距離，比對兩份索引的差異
  function update(c, gone, hidden) { // 每幀：c＝本幀相機；gone＝整座城看不到；hidden(S)＝被洞口岩體擋住
    const p = c.position; cam.copy(p); PM.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); fr.setFromProjectionMatrix(PM); let s = '', drawn = 0; const want = [];
    if (inbox.length) insert(...inbox.shift());
    for (const S of sites) { const B = S.box, dx = Math.max(B[0] - p.x, 0, p.x - B[1]), dy = Math.max(B[2] - p.y, 0, p.y - B[3]), dz = Math.max(B[4] - p.z, 0, p.z - B[5]), d = S.dist = Math.hypot(dx, dy, dz), vis = !gone && fr.intersectsSphere(S.sph) && !(hidden && hidden(S));
      if (band) { if (d < R1 + LOAD) { if (!S.st) want.push(S); } else if (S.st === 3 && d > R1 + LOAD + KEEP) release(S); if (S.a > 0 && S.a < 1) { S.a = Math.min(1, Math.max(0.004, (performance.now() - S.t0) / RAMP)); uS[S.hid] = S.a; } if (S.mesh) { S.mesh.visible = vis && d < R1; if (S.mesh.visible) drawn++; } }
      const reach = d + S.sph.radius * 2; S.lv = !vis || (S.a === 1 && reach < R0) ? 0 : d > (S.lv === 2 ? opt.thin[0] : opt.thin[1]) ? 2 : 1; s += S.lv; } // 整棟都在近景範圍內時，遠景版一個像素也不會畫，直接不送
    if (want.length && W && info.worker && !busy) { want.sort((x, y) => x.dist - y.dist); const S = want[0]; busy = true; S.st = 1; W.postMessage({ o: { id: S.id, params: S.params, org: S.org, ry: S.ry, hid: S.hid, extra: [] } }); }
    if (s !== sig) { sig = s; let w = dyn; for (const S of sites) if (S.lv) { const [q, n] = S.lv === 2 ? S.thin : S.full; IX.copyWithin(w, q, q + n); w += n; } const n = w - dyn; if (n) { ix.clearUpdateRanges(); ix.addUpdateRange(dyn, n); ix.needsUpdate = true; } dr = [dyn, n]; geo.setDrawRange(...dr); far.visible = true; info.far.drawn = Math.round(n / 3); }
    info.near.drawn = drawn; }
  async function settle() { // 其他美術定案後：接上城內明暗、預編譯；著色器編不過就帶 lm=0 重載
    try { if (api.lit23) api.lit23(mat); mat.needsUpdate = true; await api.renderer.compileAsync(api.scene, api.camera).catch(() => {}); await new Promise((r) => setTimeout(r, 120)); const bad = api.renderer.info.programs.filter((q) => q.diagnostics && q.diagnostics.runnable === false && /m32/.test(q.cacheKey)); if (bad.length) throw new Error(`著色器編譯失敗：${String(bad[0].diagnostics.fragmentShader.log || bad[0].diagnostics.vertexShader.log || bad[0].diagnostics.programLog).slice(0, 300)}`); info.state = 'ok'; }
    catch (e) { fallback32(e); } }
  Object.assign(info.far, { tris: nf / 3, thin: nj / 3, verts: nv, ms: Math.round(performance.now() - t0) }); info.sites.forEach((q, i) => { q.far = parts[i].I.length / 3; });
  const L = { group, update, settle, sites, mat, fade, uS, opt, ready: () => !W || !band || (!busy && !inbox.length && !sites.some((S) => (!S.st && S.dist < R1 + LOAD) || (S.a > 0 && S.a < 1))) }; Object.defineProperty(info, 'debug', { value: L, enumerable: false }); return L;
}
export function fallback32(e) { const why = String(e && e.message ? e.message : e); window.__m32 = { ...window.__m32, state: 'fail', error: why }; console.warn('[M32] 重要建築未能啟用，改回佔位建築重新載入', e); try { if (sessionStorage.getItem('m32-fail')) return; sessionStorage.setItem('m32-fail', why); const u = new URL(location.href); u.searchParams.set('lm', '0'); location.replace(u); } catch { /* 無法存取時只留紀錄 */ } }

// ---------------------------------------------------------------- 材質：一個程式畫全部（近景與遠景同一個，由棟號的最高位元分辨）
function material(T, src, S30, { uS, fade, pave, hasPave, dummy }) {
  const tx = (k) => { const m = src[`m13-${k}`]; if (!m || !m.map || !m.normalMap) throw new Error(`M32：缺少街景材質 m13-${k}`); return m; }, MR = tx('roof'), MP = tx('plaster'), MW = tx('oak_wood'), lum = (h) => { const c = new T.Color(h); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };
  const m = new T.MeshStandardMaterial({ name: 'm32-land', roughness: 0.9, metalness: 0, side: T.DoubleSide }), U = { h30: { value: S30.tex }, l32R: { value: MR.map }, l32RN: { value: MR.normalMap }, l32P: { value: MP.normalMap }, l32W: { value: MW.map }, l32WN: { value: MW.normalMap }, l32r: { value: MR.color.clone() }, l32w: { value: MW.color.clone() }, l32S: { value: uS }, l32F: { value: fade }, l32H: hasPave }; if (pave) U.h33 = { value: dummy }; m.userData.h33 = U.h33 || {};
  const need = (s, a, b) => { if (!s.includes(a)) throw new Error(`M32：著色器接點不見了：${a}`); return s.replace(a, () => b); };
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.vertexShader = need(`attribute vec4 aC, aX; varying vec3 vH32; varying vec2 vU32; flat varying vec2 vK32; varying vec3 vX32; varying vec3 vN32;\n${sh.vertexShader}`, '#include <project_vertex>', `#include <project_vertex>
	vH32 = aC.rgb * aC.rgb; vU32 = uv; vK32 = vec2(floor(aC.a * 255.0 + 0.5), aX.w); vX32 = vec3(aX.x / 51.0 - 1.0, aX.yz / 255.0); vN32 = normal;`);
    let f = `uniform sampler2D l32R, l32RN, l32P, l32W, l32WN; uniform vec3 l32r, l32w; uniform float l32S[32]; uniform vec2 l32F; uniform float l32H; varying vec3 vH32; varying vec2 vU32; flat varying vec2 vK32; varying vec3 vX32; varying vec3 vN32; vec3 n32 = vec3(0.0, 0.0, 1.0); vec2 d32x, d32y; float r32 = 0.9, m32 = 0.0;
float ign32(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
${GLSL30}${pave || ''}
vec3 tn32(sampler2D t, vec2 s, vec2 dx, vec2 dy, float k) { vec3 n = textureGrad(t, s, dx, dy).xyz * 2.0 - 1.0; n.xy *= vec2(k, -k); return n; }
${sh.fragmentShader}`;
    f = need(f, '#include <map_fragment>', `
	{ int id = int(vK32.y + 0.5); bool nr = id > 127; if (nr) id -= 128; float q = l32S[id] * (1.0 - smoothstep(l32F.x, l32F.y, length(vViewPosition))), g = ign32(gl_FragCoord.xy); if (nr ? g >= q : g < q) discard; // 兩級同一像素只畫一個
	int k = int(vK32.x + 0.5); vec2 u = vU32; vec3 c = vH32; d32x = dFdx(u); d32y = dFdy(u); r32 = vX32.y; float ws = 0.0; bool wall = abs(vN32.y) < 0.7;
	if (k <= ${K.rubble}) { vec3 n; c *= st30(u, float(k), d32x, d32y, n) * vec3(1.05, 1.0, 0.90); n32 = n; r32 = 0.92; ws = 0.12; }
	else if (k == ${K.plaster}) { vec2 e = vec2(1.0, -1.0) * 0.4167; n32 = tn32(l32P, u * e, d32x * e, d32y * e, 0.7); d32x *= e; d32y *= e; r32 = 0.9; ws = 0.13; }
	else if (k == ${K.roof}) { float sc = nr ? 0.625 : 0.19; vec2 e = vec2(1.0, -1.0) * sc; vec2 dx = d32x * e, dy = d32y * e; vec3 tx = textureGrad(l32R, u * e, dx, dy).rgb * l32r; float t = dot(tx, vec3(0.2126, 0.7152, 0.0722)) / ${lum('#c56f47').toFixed(4)}; n32 = tn32(l32RN, u * e, dx, dy, nr ? 0.25 : 1.3); d32x = dx; d32y = dy; r32 = 0.82; float a = n30(u * 0.7 + vH32.r * 9.0), b = n30(u * 5.0); // 近景有立體筒瓦；遠景版改用全城屋頂同一張瓦圖、同一個比例
		if (nr) { c *= mix(1.0, clamp(t, 0.0, 2.2), 0.22) * (0.84 + 0.24 * a); c = mix(c, vec3(0.30, 0.27, 0.19), 0.15 * smoothstep(0.62, 0.9, b * 0.6 + a * 0.5)); } else c *= mix(1.0, clamp(t, 0.0, 2.2), 0.82) * (0.86 + 0.2 * a); }
	else if (k == ${K.wood}) { vec2 e = vec2(1.0, -1.0) * 0.7692; vec2 dx = d32x * e, dy = d32y * e; float t = dot(textureGrad(l32W, u * e, dx, dy).rgb * l32w, vec3(0.2126, 0.7152, 0.0722)) / ${lum('#9b6b43').toFixed(4)}; c *= mix(1.0, clamp(t, 0.0, 2.2), 0.55); n32 = tn32(l32WN, u * e, dx, dy, 0.6); d32x = dx; d32y = dy; r32 = 0.72; }
	else if (k == ${K.paint}) { m32 = vX32.z; }
	else if (k == ${K.glass}) { vec3 vd = normalize(vViewPosition); float fr = pow(1.0 - clamp(abs(dot(vd, normalize(vNormal))), 0.0, 1.0), 3.0); c *= 0.75 + 0.6 * n30(u * 1.7); c = mix(c, vec3(0.22, 0.28, 0.33), 0.12 + 0.55 * fr); r32 = 0.16; }
	else if (k == ${K.leaf}) { r32 = 0.85; }
	else { vec3 n; ${pave ? 'if (l32H > 0.5) { vec4 t = pv33(u, 3, d32x, d32y, n); c = t.rgb; } else' : ''} { c *= st30(u, 0.0, d32x, d32y, n); } n32 = n; r32 = 0.92; }
	if (ws > 0.0) { float a = n30(u * 0.45), b = n30(u * 2.1 + 7.0); c *= 0.92 + 0.14 * a + 0.05 * b; if (wall) { float s = n30(vec2(u.x * 3.1, u.y * 0.20)) * n30(vec2(u.x * 8.0 + 3.0, u.y * 0.4)); c *= 1.0 - ws * smoothstep(0.34, 0.66, s); c *= mix(vec3(1.0), vec3(0.80, 0.77, 0.70), 0.8 * (1.0 - smoothstep(0.0, 1.5, vX32.x + (b - 0.5) * 0.9))); } }
	diffuseColor.rgb = c; }`);
    f = need(f, '#include <normal_fragment_maps>', `{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), N = normal, a1 = cross(q1, N), a0 = cross(N, q0), tt = a1 * d32x.x + a0 * d32y.x, bb = a1 * d32x.y + a0 * d32y.y; float de = max(dot(tt, tt), dot(bb, bb)), k0 = de == 0.0 ? 0.0 : inversesqrt(de); normal = normalize(tt * (n32.x * k0) + bb * (n32.y * k0) + N * max(n32.z, 0.2)); }`);
    f = need(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = r32;'); f = need(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = m32;');
    sh.fragmentShader = need(f, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vec3(0.2, 0.188, 0.168);'); };
  m.customProgramCacheKey = () => `m32-land${pave ? 'p' : ''}`;
  { const L = T.ShaderLib.standard; m.onBeforeCompile({ uniforms: {}, vertexShader: L.vertexShader, fragmentShader: L.fragmentShader }); } // 先空跑：接點對不上就在建城時丟例外，由 m135-city 換回佔位
  return m;
}
