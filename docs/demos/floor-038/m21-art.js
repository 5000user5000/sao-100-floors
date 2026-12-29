// AI-assisted（Claude Code）· 第 38 層 M21 下山道正式材質（只在 road=21 且網址帶 art 時，由 m8-explore.js 在 m21-build 之後載入）。
// 路面（主路石鋪、C 段土徑、三條岔路）由本檔畫成一個網格 m21-art-road，三角形取自 m21-ground；M14 在 road=21 不再鋪路。石與土在同一網格上以頂點權重混合，任何位置都只有一層路面。
// 做法：不改 m21-build 的幾何。把白盒網格（m21-blockout）的三角形依頂點色分成岩、石、鋪石、木、鐵、瓦六類，
//   以盒式投影（依面法線選平面）補 UV，換成 MeshStandardMaterial＋PBR 貼圖；頂點色改成相對於該類主色的明暗／色偏（苔＝偏綠）。
//   瀑布水幕換成會往下流的條紋半透明材質（程序紋理，時間位移）。
// 素材：沒有新增檔案。石、鋪石、木、鐵、瓦沿用 floor-001/textures/pbr（CC0，M13 已使用，見該目錄 CREDITS_CC0.json）；
//   岩面沿用本層 assets/m18/rock_face_03（CC0，見 assets/m18/CREDITS_CC0.json）。
// 失敗處理：任何貼圖載入失敗就整批放棄，原白盒網格保持不動，回傳 { state: 'fail' }。

import { groundOf } from './m21-ground.js';

const ROCK = [0.72, 0.65, 0.55], ROCK2 = [0.64, 0.58, 0.49], ROCK_IN = [0.55, 0.50, 0.43], MOSS = [0.36, 0.44, 0.28];
const CUT = [0.82, 0.78, 0.68], CUT2 = [0.74, 0.70, 0.60], STONE = [0.70, 0.66, 0.56], STONE2 = [0.60, 0.57, 0.49];
const PAVE = [[0.66, 0.63, 0.57], [0.60, 0.58, 0.53], [0.71, 0.67, 0.60], [0.56, 0.55, 0.51]];
const ASH = [0.84, 0.80, 0.71], ASH2 = [0.76, 0.72, 0.62], ASH3 = [0.71, 0.67, 0.57];
const ARC = [0.88, 0.85, 0.78], ARC2 = [0.80, 0.77, 0.69], ARC3 = [0.73, 0.70, 0.62]; // 遠方白色巨拱與殘柱（m21-vista-build）
const WOOD = [0.55, 0.41, 0.27], WOOD2 = [0.47, 0.34, 0.22], IRON = [0.22, 0.21, 0.2], WOODN = [0.63, 0.50, 0.35], WOODG = [0.50, 0.43, 0.34], WETST = [0.44, 0.45, 0.37], MUD = [0.64, 0.62, 0.60], ROOF = [0.46, 0.30, 0.22], ROOF2 = [0.52, 0.34, 0.25];

// 類別：貼圖組、主色（頂點色除以它得到相對明暗）、目標平均反照率、每張貼圖涵蓋的公尺數、法線強度、暖色補光
const CLASSES = {
  rock: { set: ['m18', 'rock_face_03'], ref: ROCK, target: '#b5aa95', tile: 5.0, ns: 1.0, fill: 0.24, cols: [ROCK, ROCK2, ROCK_IN, MOSS], tri: true, env: 0.5, desat: 0.5, lumCal: true }, // 洞壁也照不到天空：環境反射減半
  // 整塊切石：庫內沒有無磚縫的石材貼圖，改用同一張岩面貼圖調亮、放大、壓低法線＝風化的整塊石料（與岩共用貼圖，不多載）
  ashlar: { set: ['m18', 'rock_face_03'], ref: ASH, target: '#c4b79f', tile: 3.2, ns: 0.45, fill: 0.2, cols: [ASH, ASH2, ASH3], tri: true, desat: 0.3, lumCal: true, cap: 8 },
  arc: { set: ['m18', 'rock_face_03'], ref: ARC, target: '#f0e8d6', tile: 26, ns: 0.25, fill: 0.46, cols: [ARC, ARC2, ARC3], tri: true, desat: 0.12, lumCal: true, soft: 0.4 }, // 暖白巨拱：背光面也要讀得出白（補光較強），遠看靠空氣透視
  floor: { set: ['pbr', 'cobble'], ref: [0.62, 0.60, 0.55], target: '#a99f8b', tile: 2.4, ns: 0.9, fill: 0.34, cols: [[0.62, 0.60, 0.55], [0.58, 0.56, 0.51]], offset: 2, env: 0.12, noRough: true }, // 洞內石板地（照不到日光，補光較強）
  stone: { set: ['pbr', 'castle_stone'], ref: CUT, target: '#cdc2a8', tile: 2.2, ns: 0.9, fill: 0.2, cols: [CUT, CUT2, STONE, STONE2, WETST] },
  pave: { set: ['pbr', 'cobble'], ref: PAVE[0], target: '#b3a891', tile: 2.4, ns: 0.9, fill: 0.08, cols: PAVE, offset: 4 },
  wood: { set: ['pbr', 'oak_wood'], ref: WOOD, target: '#96734f', tile: 1.4, ns: 0.8, fill: 0.2, cols: [WOOD, WOOD2, WOODN, WOODG], desat: 0.62, lumCal: true, cap: 8 },
  iron: { set: ['pbr', 'dark_iron'], ref: IRON, target: '#3a3d42', tile: 1.0, ns: 0.6, fill: 0.15, cols: [IRON], metal: 0.3 },
  dirt: { set: ['m18', 'forest_ground_04'], ref: [1, 1, 1], target: '#8a7a62', tile: 3.0, ns: 0.7, fill: 0.06, cols: [MUD] }, // 土：不單獨成網格，貼圖與校色供 road 混合用；白盒裡的潮土（洞口岩腳）也併進 road
  road: { set: ['pbr', 'cobble'], ref: [1, 1, 1], target: '#b6aa92', tile: 2.2, ns: 1.0, fill: 0.03, cols: [], offset: 2 }, // 主路與岔路：同一網格、同一材質，頂點屬性 aSoil 決定石鋪或土（石鋪數值同 M13／M14）
  roof: { set: ['pbr', 'roof'], ref: ROOF2, target: '#a85f3e', tile: 1.6, ns: 0.9, fill: 0.2, cols: [ROOF, ROOF2] },
};
const key = (r, g, b) => `${Math.round(r * 100)},${Math.round(g * 100)},${Math.round(b * 100)}`;
const LUT = new Map();
for (const [name, c] of Object.entries(CLASSES)) for (const k of c.cols) LUT.set(key(...k), name);

// 路面網格：mud＝白盒裡歸到「土」類的三角形（洞口岩腳的潮土），權重一律 1
function roadMesh(api, mat, mud = null) {
  const T = api.THREE, tris = groundOf(api).tris, nm = mud ? mud.p.length / 3 : 0, nv = tris.length * 3 + nm, p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), c = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), w = new Float32Array(nv), k = 1 / CLASSES.road.tile; let i = 0;
  const put = (x, y, z, soil, tone, nx = 0, ny = 1, nz = 0) => { p.set([x, y, z], i * 3); n.set([nx, ny, nz], i * 3); c.set(typeof tone === 'number' ? [tone, tone, tone] : tone, i * 3); uv.set([x * k, z * k], i * 2); w[i++] = soil; };
  for (const t of tris) for (let q = 0; q < 3; q++) put(t[q][0], t[q][2], -t[q][1], t[q][3], t[q][4]);
  for (let q = 0; q < nm; q++) put(mud.p[q * 3], mud.p[q * 3 + 1], mud.p[q * 3 + 2], 1, [mud.c[q * 3], mud.c[q * 3 + 1], mud.c[q * 3 + 2]], mud.n[q * 3], mud.n[q * 3 + 1], mud.n[q * 3 + 2]);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('aSoil', new T.BufferAttribute(w, 1)); g.computeBoundingSphere();
  const m = new T.Mesh(g, mat); m.name = 'm21-art-road'; m.castShadow = false; m.receiveShadow = true; return m;
}
function plainRoad(api, mat) { const m = roadMesh(api, mat), c = m.geometry.attributes.color, w = m.geometry.attributes.aSoil; for (let i = 0; i < c.count; i++) { const s = w.getX(i), t = c.getX(i); c.setXYZ(i, t * (0.64 - 0.18 * s), t * (0.6 - 0.22 * s), t * (0.51 - 0.25 * s)); } return m; }

export async function dressRoad21(api, group) {
  const T = api.THREE, t0 = performance.now(), info = { state: 'loading', classes: {}, textures: 0, ms: 0 };
  const src = group.children.find((m) => m.name === 'm21-blockout'), fall = group.children.find((m) => m.name === 'm21-fall');
  if (!src) return { state: 'fail', error: '找不到 m21-blockout' };
  const here = (p) => new URL(p, import.meta.url).href, tl = new T.TextureLoader();
  const path = ([where, set], kind) => (where === 'm18' ? here(`./assets/m18/${set}_${kind === 'nor' ? 'nor_gl' : kind}.webp`) : here(`../floor-001/textures/pbr/${set}_${kind}.webp`));
  const qs = new URLSearchParams(location.search).get('q17'), qual = ['high', 'mid', 'low'].includes(qs) ? qs : 'high'; // 沿用 M17／M18 的畫質參數：low 只取顏色貼圖、mid 不取粗糙度
  info.quality = qual;
  const aniso = qual === 'high' ? Math.min(8, api.renderer && api.renderer.capabilities ? api.renderer.capabilities.getMaxAnisotropy() : 4) : qual === 'mid' ? 4 : 2;
  const load = (url, srgb) => new Promise((res, rej) => tl.load(url, (t) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = aniso; res(t); }, undefined, () => rej(new Error(`載入失敗：${url.split('/').pop()}`))));
  const memo = new Map(), loadOnce = (url, srgb) => { if (!memo.has(url)) memo.set(url, load(url, srgb)); return memo.get(url); };
  let tex;
  try {
    tex = await Promise.all(Object.values(CLASSES).map((c) => Promise.all([loadOnce(path(c.set, 'diff'), true), qual !== 'low' ? loadOnce(path(c.set, 'nor'), false) : null, qual === 'high' ? loadOnce(path(c.set, 'rough'), false) : null])));
  } catch (e) { group.add(plainRoad(api, src.material)); return { state: 'fail', error: String(e.message || e) }; } // 路面只有本檔在畫：貼圖失敗時至少留下頂點色的路
  info.textures = memo.size;

  const avgLinear = (image) => { // 貼圖平均色（線性），用來把材質色校到目標反照率
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 16;
      const c2 = cv.getContext('2d', { willReadFrequently: true }); c2.drawImage(image, 0, 0, 16, 16);
      const d = c2.getImageData(0, 0, 16, 16).data, t = new T.Color(); let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { t.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, T.SRGBColorSpace); r += t.r; g += t.g; b += t.b; }
      return [r / 256, g / 256, b / 256];
    } catch (e) { return null; }
  };
  // 著色器接點：暖色間接光（同 M13，背光面不沉成深藍）；tri＝三平面混合（貼圖與法線依世界座標三向取樣，斜面不再有盒式投影的接縫與拉伸）
  const shaderOn = (m, k, tri, tile, desat, soft, mean) => { // soft：貼圖明暗對比（相對於平均亮度 mean）縮成幾成，遠景大量體用
    const f = new T.Vector3(k, k * 0.94, k * 0.84), uS = 1 / tile;
    m.onBeforeCompile = (s) => {
      s.uniforms.m21Fill = { value: f }; s.uniforms.m21S = { value: uS };
      let fs = `uniform vec3 m21Fill;\n${s.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * m21Fill;');
      if (tri) {
        s.vertexShader = `varying vec3 vM21P;\nvarying vec3 vM21N;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvec4 m21p = vec4(transformed, 1.0); vec3 m21n = objectNormal;\n#ifdef USE_INSTANCING\n\tm21p = instanceMatrix * m21p; m21n = mat3(instanceMatrix) * m21n;\n#endif\n\tvM21P = (modelMatrix * m21p).xyz;\n\tvM21N = normalize(mat3(modelMatrix) * m21n);'); // 實例化模組（m21-kit）也依世界座標取樣，同一種模組不會貼出同一塊紋路
        fs = `uniform float m21S;\nvarying vec3 vM21P;\nvarying vec3 vM21N;\nvec3 m21W() { vec3 w = pow(abs(normalize(vM21N)), vec3(4.0)); return w / (w.x + w.y + w.z); }\n${fs}`;
        fs = fs.replace('#include <map_fragment>', `#ifdef USE_MAP
\tvec3 m21w = m21W();
\tvec4 m21t = texture2D(map, vM21P.zy * m21S) * m21w.x + texture2D(map, vM21P.xz * m21S) * m21w.y + texture2D(map, vM21P.xy * m21S) * m21w.z;
\tm21t.rgb = mix(vec3(dot(m21t.rgb, vec3(0.299, 0.587, 0.114))), m21t.rgb, ${(desat ?? 1).toFixed(2)});\n${soft !== undefined ? `\tm21t.rgb = mix(vec3(${(mean ?? 0.3).toFixed(4)}), m21t.rgb, ${soft.toFixed(2)});\n` : ''}\tdiffuseColor *= m21t;
#endif`);
        fs = fs.replace('#include <normal_fragment_maps>', `#ifdef USE_NORMALMAP
\t{ vec3 n0 = normalize(vM21N) * faceDirection, w = m21W();
\t  vec3 tX = texture2D(normalMap, vM21P.zy * m21S).xyz * 2.0 - 1.0, tY = texture2D(normalMap, vM21P.xz * m21S).xyz * 2.0 - 1.0, tZ = texture2D(normalMap, vM21P.xy * m21S).xyz * 2.0 - 1.0;
\t  tX.xy *= normalScale; tY.xy *= normalScale; tZ.xy *= normalScale;
\t  tX = vec3(tX.xy + n0.zy, abs(tX.z) * n0.x); tY = vec3(tY.xy + n0.xz, abs(tY.z) * n0.y); tZ = vec3(tZ.xy + n0.xy, abs(tZ.z) * n0.z);
\t  vec3 wn = normalize(tX.zyx * w.x + tY.xzy * w.y + tZ.xyz * w.z);
\t  normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }
#endif`);
      }
      else if (desat !== undefined) fs = fs.replace('#include <map_fragment>', `#ifdef USE_MAP\n\tvec4 m21t = texture2D(map, vMapUv);\n\tm21t.rgb = mix(vec3(dot(m21t.rgb, vec3(0.299, 0.587, 0.114))), m21t.rgb, ${desat.toFixed(2)});\n\tdiffuseColor *= m21t;\n#endif`);
      s.fragmentShader = fs;
    };
    m.customProgramCacheKey = () => `m21sh${k}${tri ? 't' : ''}${desat ?? ''}${soft !== undefined ? `s${soft}` : ''}`;
  };
  const mats = {};
  Object.entries(CLASSES).forEach(([name, c], i) => {
    const [diff, nor, rough] = tex[i], m = new T.MeshStandardMaterial({ name: `m21-${name}`, vertexColors: true, map: diff, normalMap: nor || null, roughnessMap: rough || null, roughness: rough ? 1 : 0.9, metalness: c.metal || 0, side: T.DoubleSide });
    m.normalScale.set(c.ns, c.ns);
    const tg = new T.Color(c.target), a0 = avgLinear(diff.image), a = a0 && c.lumCal ? (() => { const L = 0.299 * a0[0] + 0.587 * a0[1] + 0.114 * a0[2]; return a0.map((v) => L + (v - L) * c.desat); })() : a0; // lumCal：以去飽和後的平均色校色（不讓原貼圖的色偏被反向放大）
    const cap = c.cap || 3; // 深色貼圖校到亮的目標色時，上限 3 會把三個分量一起截平而偏紫；整石與木材放寬
    if (a) m.color.setRGB(Math.min(cap, tg.r / Math.max(a[0], 0.03)), Math.min(cap, tg.g / Math.max(a[1], 0.03)), Math.min(cap, tg.b / Math.max(a[2], 0.03)));
    if (c.env !== undefined) m.envMapIntensity = c.env; // 洞內照不到天空：環境反射（天空藍）壓低
    if (c.noRough) { m.roughnessMap = null; m.roughness = 0.95; }
    if (c.offset) { m.polygonOffset = true; m.polygonOffsetFactor = -c.offset; m.polygonOffsetUnits = -2 * c.offset; }
    if (c.fill || c.tri) shaderOn(m, c.fill || 0, !!c.tri, c.tile, c.desat, c.soft, a0 ? 0.299 * a0[0] + 0.587 * a0[1] + 0.114 * a0[2] : 0.3);
    mats[name] = m;
  });

  const P33 = api.pave33 ? await api.pave33 : null; if (P33) { // M33（pave=0 關閉）：石件換 04、洞內石板地與平台換新鋪面；路面在下一段的著色器裡換
    P33.m.wrap33(T, mats.stone, P33.s30, P33.s, { mode: 'stone', use: 'deck', tile: CLASSES.stone.tile, kind: true }); P33.m.wrap33(T, mats.floor, P33.s30, P33.s, { mode: 'pave', use: 'tunnel', tile: CLASSES.floor.tile }); P33.m.wrap33(T, mats.pave, P33.s30, P33.s, { mode: 'pave', use: 'deck', tile: CLASSES.pave.tile });
    mats.road.color.setRGB(1, 1, 1); mats.road.roughnessMap = null; mats.road.roughness = 0.94; window.__m33.done.road = true; }

  { // 路面混合：石鋪 → 土。aSoil 0／1 時完全是石或土；中間值依石縫（石縫先被土填滿）與兩階雜訊翻轉，交界是一塊塊露出的鋪石，不是一條直線
    const m = mats.road, d = mats.dirt, u = { m21D: { value: d.map }, m21DN: { value: d.normalMap }, m21DC: { value: new T.Vector3(d.color.r / m.color.r, d.color.g / m.color.g, d.color.b / m.color.b) } }, k = CLASSES.road.tile / CLASSES.dirt.tile, f0 = m.onBeforeCompile;
    m.onBeforeCompile = (s) => { f0(s); Object.assign(s.uniforms, u);
      s.vertexShader = `attribute float aSoil;\nvarying float vSoil;\nvarying vec2 vRd;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvSoil = aSoil; vRd = position.xz;');
      s.fragmentShader = `uniform sampler2D m21D;\n#ifdef USE_NORMALMAP\nuniform sampler2D m21DN;\n#endif\nuniform vec3 m21DC;\nvarying float vSoil;\nvarying vec2 vRd;\nfloat m21K = 0.0;
float rdH(vec2 p) { p = mod(p, 289.0); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float rdN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rdH(i), rdH(i + vec2(1.0, 0.0)), f.x), mix(rdH(i + vec2(0.0, 1.0)), rdH(i + vec2(1.0, 1.0)), f.x), f.y); }
${s.fragmentShader}`
        .replace('#include <map_fragment>', `#ifdef USE_MAP
	vec4 rdS = texture2D(map, vMapUv); vec3 rdD = texture2D(m21D, vMapUv * ${k.toFixed(5)}).rgb * m21DC;
	float rdB = 4.0 * vSoil * (1.0 - vSoil), rdJ = 1.0 - smoothstep(0.18, 0.5, dot(rdS.rgb, vec3(0.299, 0.587, 0.114)));
	float rdT = vSoil + rdB * (0.95 * (rdN(vRd * 0.9) - 0.5) + 0.45 * (rdN(vRd * 3.1) - 0.5) + 0.22 * (rdJ - 0.4));
	m21K = smoothstep(0.4, 0.6, rdT);
	diffuseColor.rgb *= mix(rdS.rgb, rdD, m21K);
#endif`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = mix(roughnessFactor, 0.95, m21K);')
        .replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', `mix( texture2D( normalMap, vNormalMapUv ), texture2D( m21DN, vNormalMapUv * ${k.toFixed(5)} ), m21K )`)); if (P33) P33.m.roadShader33(s, P33.s); };
    m.side = T.FrontSide; // 路肩朝外斜下，從路上看是背面；雙面材質加深度偏移會讓背面透到路緣上，變成沿路的黑色細線
    m.customProgramCacheKey = () => (P33 ? 'm21-road33' : 'm21-road'); }

  group.userData.artMat = (name) => { const s = mats[name], m = s.clone(); m.onBeforeCompile = s.onBeforeCompile; m.customProgramCacheKey = s.customProgramCacheKey; m.name = `${s.name}-kit`; return m; }; // 給 m21-kit 用的同款材質

  // ---- 依顏色分類、補 UV、頂點色改成相對值
  const g = src.geometry, P = g.attributes.position.array, C = g.attributes.color.array, N = g.attributes.normal.array, nt = P.length / 9;
  const out = {}, rest = { p: [], c: [], n: [] };
  const grain = g.userData.grain || []; let gi = 0; // 木構件的紋理方向（貼圖木紋沿 u 軸），每根各自錯開取樣位置
  const cr = (a, q) => [a[1] * q[2] - a[2] * q[1], a[2] * q[0] - a[0] * q[2], a[0] * q[1] - a[1] * q[0]];
  for (const name of Object.keys(CLASSES)) out[name] = { p: [], c: [], n: [], uv: [] };
  for (let t = 0; t < nt; t++) {
    const o = t * 9, cls = LUT.get(key(C[o], C[o + 1], C[o + 2]));
    if (!cls) { for (let i = 0; i < 9; i++) { rest.p.push(P[o + i]); rest.c.push(C[o + i]); rest.n.push(N[o + i]); } continue; }
    const D = out[cls], c = CLASSES[cls], s = 1 / c.tile;
    const ax = P[o + 3] - P[o], ay = P[o + 4] - P[o + 1], az = P[o + 5] - P[o + 2], bx = P[o + 6] - P[o], by = P[o + 7] - P[o + 1], bz = P[o + 8] - P[o + 2];
    const fx = Math.abs(ay * bz - az * by), fy = Math.abs(az * bx - ax * bz), fz = Math.abs(ax * by - ay * bx); // 面法線（取絕對值選投影平面）
    while (gi < grain.length && grain[gi][1] <= t) gi++;
    const gr = cls === 'wood' && gi < grain.length && t >= grain[gi][0] ? grain[gi][2] : null;
    if (P33 && cls === 'stone') { const A = Math.hypot(fx, fy, fz), mx = Math.max(Math.hypot(ax, ay, az), Math.hypot(bx, by, bz), Math.hypot(bx - ax, by - ay, bz - az)), flat = fy >= fx && fy >= fz, th = A / Math.max(mx, 1e-6), q = flat ? (th > 0.5 ? 1 : 2) : th < 0.3 ? 2 : 0; (D.k33 ||= []).push(q, q, q); } // M33：大片平放的石面＝地坪，細窄的面＝整塊條石，其餘＝04
    let gv = null; if (gr) { const nf = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx], l0 = Math.hypot(...nf) || 1, w = cr(nf.map((q) => q / l0), gr), l = Math.hypot(...w); gv = l > 0.5 ? w.map((q) => q / l) : [gr[1], gr[2], gr[0]]; } // 端面（法線沿木紋）取任一垂直方向
    for (let v = 0; v < 3; v++) {
      const x = P[o + v * 3], y = P[o + v * 3 + 1], z = P[o + v * 3 + 2];
      D.p.push(x, y, z); D.n.push(N[o + v * 3], N[o + v * 3 + 1], N[o + v * 3 + 2]);
      if (gr) D.uv.push((x * gr[0] + y * gr[1] + z * gr[2]) * s * 0.6 + gi * 0.37, (x * gv[0] + y * gv[1] + z * gv[2]) * s + gi * 0.231); else if (fy >= fx && fy >= fz) D.uv.push(x * s, z * s); else if (fx >= fz) D.uv.push(z * s, y * s); else D.uv.push(x * s, y * s);
      D.c.push(Math.min(1.6, C[o + v * 3] / c.ref[0]), Math.min(1.6, C[o + v * 3 + 1] / c.ref[1]), Math.min(1.6, C[o + v * 3 + 2] / c.ref[2]));
    }
  }
  const make = (D, mat, name) => {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(D.p, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(D.n, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(D.c, 3));
    if (D.uv) geo.setAttribute('uv', new T.Float32BufferAttribute(D.uv, 2));
    if (D.k33) geo.setAttribute('aK33', new T.Float32BufferAttribute(D.k33, 1));
    geo.computeBoundingSphere();
    const m = new T.Mesh(geo, mat); m.name = name; m.castShadow = true; m.receiveShadow = true;
    return m;
  };
  const added = [];
  for (const [name, D] of Object.entries(out)) if (D.p.length && name !== 'dirt' && name !== 'road') { const m = make(D, mats[name], `m21-art-${name}`); if (name === 'pave') m.castShadow = false; added.push(m); info.classes[name] = D.p.length / 9; }
  { // 路面：主路（石鋪＋土徑）與三條岔路全在這一個網格，三角形直接取自 m21-ground（高度查詢也用同一份）。同一個位置只有這一層
    const m = roadMesh(api, mats.road, out.dirt); added.push(m); info.classes.road = m.geometry.attributes.position.count / 3;
  }
  if (rest.p.length) { added.push(make(rest, src.material, 'm21-art-rest')); info.classes.rest = rest.p.length / 9; }
  group.remove(src); g.dispose();
  group.add(...added);

  // ---- 瀑布：程序條紋紋理（直向水絲＋白沫），依時間往下流
  if (fall) {
    const S = 128, H = 256, d = new Uint8Array(S * H * 4);
    const col = []; for (let x = 0; x < S; x++) col.push(0.55 + 0.45 * Math.abs(Math.sin(x * 0.37) * Math.sin(x * 0.11 + 1.3)));
    for (let y = 0; y < H; y++) for (let x = 0; x < S; x++) {
      const k = (y * S + x) * 4, streak = col[x] * (0.75 + 0.25 * Math.sin((y / H) * Math.PI * 6 + x * 0.9)), foam = Math.random() < 0.04 ? 0.25 : 0;
      const v = Math.min(1, streak + foam);
      d[k] = 225 + 30 * v; d[k + 1] = 238 + 17 * v; d[k + 2] = 245 + 10 * v; d[k + 3] = 110 + 140 * v;
    }
    const st = new T.DataTexture(d, S, H, T.RGBAFormat); st.wrapS = st.wrapT = T.RepeatWrapping; st.magFilter = T.LinearFilter; st.minFilter = T.LinearMipmapLinearFilter; st.generateMipmaps = true; st.colorSpace = T.SRGBColorSpace; st.needsUpdate = true;
    const fg = fall.geometry, fp = fg.attributes.position.array, uv = new Float32Array((fp.length / 3) * 2);
    for (let t = 0; t < fp.length / 9; t++) {
      const o = t * 9, ax = fp[o + 3] - fp[o], ay = fp[o + 4] - fp[o + 1], az = fp[o + 5] - fp[o + 2], bx = fp[o + 6] - fp[o], by = fp[o + 7] - fp[o + 1], bz = fp[o + 8] - fp[o + 2];
      const fx = Math.abs(ay * bz - az * by), fy = Math.abs(az * bx - ax * bz), fz = Math.abs(ax * by - ay * bx);
      for (let v = 0; v < 3; v++) { const x = fp[o + v * 3], y = fp[o + v * 3 + 1], z = fp[o + v * 3 + 2], q = (t * 3 + v) * 2;
        if (fy >= fx && fy >= fz) { uv[q] = x / 6; uv[q + 1] = z / 6; } else if (fx >= fz) { uv[q] = z / 6; uv[q + 1] = y / 14; } else { uv[q] = x / 6; uv[q + 1] = y / 14; } }
    }
    fg.setAttribute('uv', new T.BufferAttribute(uv, 2));
    const fm = new T.MeshBasicMaterial({ name: 'm21-fall-flow', vertexColors: true, map: st, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false });
    fall.material.dispose(); fall.material = fm;
    fall.onBeforeRender = () => { st.offset.y = (performance.now() / 1000) * 0.55 % 1; };
    info.fall = 'flow';
  }
  info.state = 'ok'; info.ms = Math.round(performance.now() - t0);
  return info;
}
