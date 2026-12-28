// Floor 069 · MIT · AI-assisted · @luckystar7810
// 爆開冰晶柱：觀察頁（ice_burst_view.html）和走動頁（ice_burst_play.html）共用。
// 畫法：1. 背面的劍先畫到半解析度的圖，做模糊。2. 主柱內側貼上這張模糊圖。3. 用 stencil 標出外圍冰晶擋住的範圍，那裡不畫劍。4. 正面的劍。5. 冰晶由遠到近疊上去。
// 兵器：每根柱子一類（刀、槍、劍、斧各十種），開頁時算好位置。110 公尺外每把 2 個三角面，26～110 公尺照輪廓 10 面，更近逐把換成精細模型。越遠畫越少、越寬，避免閃爍。
// renderer 要開 stencil: true。
import * as THREE from 'three';
import { glb } from './f069_files.js';
// places：每根的 { x, z, ry, kind }，kind 是 blade、spear、sword、axe。每根在自己的座標系裡算，鏡頭和太陽先換算過去，所以不受朝向影響。
export const SUN = new THREE.Vector3(.62, .55, .42).normalize(), HAZE = { value: .0003 };  // HAZE：每公尺的霧
/** 陰天的程度，0 晴、1 陰。頁面寫 <html data-sky="overcast"> 就是陰天；沒寫的（冰柱檢查頁）維持晴天。 */
export const OVER = document.documentElement.dataset.sky === 'overcast' ? 1 : 0;
export const common = `
  uniform vec3 sun; uniform float hz; const float OVER = ${OVER.toFixed(1)};
  vec3 skyc(vec3 d){ float y = clamp(d.y, -1., 1.); vec3 c = mix(vec3(.46,.58,.72), vec3(.055,.17,.42), pow(max(y,0.),.6)); c = mix(c, vec3(.34,.46,.62), smoothstep(0.,-.25,y)); c += vec3(1.,.80,.56)*pow(max(dot(d,sun),0.),6.)*.30;
    vec3 g = mix(vec3(.255,.290,.330), vec3(.120,.145,.180), pow(max(y,0.),.55)) + .035*pow(max(dot(d,sun),0.),3.); g *= 1. + .10*sin(d.x*5.+2.*sin(d.z*3.1+1.))*sin(d.z*4.3+1.7*sin(d.x*2.3))*smoothstep(.02,.35,y); return mix(c, g, OVER); }
  vec3 haze(vec3 c, float dist, vec3 dir){ return mix(skyc(vec3(dir.x, max(dir.y,.0), dir.z)), c, exp(-dist*hz)); }`;
export const out = `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
`;
export function addSky(scene) { const U = { sun: { value: SUN }, hz: HAZE };
const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }`,
  fragmentShader: common + `varying vec3 d; void main(){ gl_FragColor = vec4(skyc(normalize(d)),1.); ${out} }` })); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); }
export function addFlatSnow(scene) { const U = { sun: { value: SUN }, hz: HAZE };
const snow = new THREE.Mesh(new THREE.CircleGeometry(1600, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: `varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: common + `varying vec3 w; void main(){ vec3 d = w-cameraPosition; float n = length(d), r = length(w.xz); vec3 c = mix(vec3(.16,.30,.52), vec3(.50,.58,.68), smoothstep(20.,170.,r)); gl_FragColor = vec4(haze(c,n,d/n),1.); ${out} }` })); scene.add(snow); }

export async function createIceBursts(renderer, scene, cam, { data: D = './models/', showIce = true, weapons: W = './models/', places = [{ x: 0, z: 0, ry: 0, kind: 'sword' }] } = {}) {
const T = new THREE.TextureLoader(), json = u => fetch(u).then(r => r.json()), [lods, far0, shape, map, orm] = await Promise.all([glb(D + 'weapons_lod.glb'), json(D + 'weapons_far.json'), json(D + 'main.json'), T.loadAsync(W + 'trim_base.webp'), T.loadAsync(W + 'trim_orm.png')]), shapes = [...new Set(places.map(p => p.kind || 'sword'))], bursts = Object.fromEntries(await Promise.all(shapes.map(async k => [k, await glb(D + `burst_${k}.glb`)])));
for (const t of [map, orm]) { t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; } map.colorSpace = THREE.SRGBColorSpace;
// ---- 冰：主柱和外圍冰晶共用同一套顏色。body 是冰裡面的深色，shell 是晶面的反光和白霜，veil 是晶面蓋住裡面多少
const ice = `
  vec3 iceBody(float y, float sl, float facing){ return mix(vec3(.050,.200,.410), vec3(.110,.340,.580), clamp(y/330.*.8+.08,0.,1.)) * (.74+.50*sl) * mix(1.25,.85,facing); }
  vec4 iceShell(vec3 N, vec3 V, float y, float rnd, float ed, float dist, float size){
    float sl = dot(N,sun)*.5+.5, F = pow(1.-max(dot(N,V),0.),4.), lift = clamp(y/330.*.6+.15,0.,1.); vec3 R = reflect(-V,N);
    float lit = smoothstep(.30,1.02, sl+(rnd-.5)*.30);
    vec3 c = mix(mix(vec3(.12,.34,.60), vec3(.18,.44,.70), lift), mix(vec3(.62,.84,1.), vec3(.74,.92,1.05), lift), lit);
    c = mix(c, skyc(R), .10+.5*F) + vec3(1.,.93,.82)*pow(max(dot(R,sun),0.),30.)*.6;
    float w = max(.035, dist*.0008), e = 1.-smoothstep(w*.4, w*1.6, ed), glow = exp(-ed*.55/size)*.34;
    c = mix(c, vec3(.62,.82,.96), clamp(e*.7+glow,0.,1.));
    float veil = .16+.38*lit; veil = mix(veil, 1., .7*F); return vec4(c, max(max(veil, e*.8), glow)); }
`;
const local = common + `uniform vec3 camL;
`;
const iceV = `attribute vec3 _info, _kind, _edge; varying vec3 vW, vN, vI; varying float vK; varying vec4 vE; void main(){ vec4 w = vec4(position,1.); vW = w.xyz; vN = normal; vE = vec4(_edge, _kind.y); vI = _info; vK = _kind.x; gl_Position = projectionMatrix*modelViewMatrix*w; }`;
// 外圍冰晶伸進主晶裡的部分要裁掉，否則會浮在劍的後面
const f1 = x => Number(x).toFixed(4), cut = `
  float mainW(float t){ ${shape.profile.slice(1).map(([b, y], i) => { const [a, x] = shape.profile[i]; return `if (t <= ${f1(b)}) return mix(${f1(x)}, ${f1(y)}, clamp((t-${f1(a)})/${f1(b - a)},0.,1.));`; }).join(' ')} return 0.; }
  bool inMain(vec3 p){ float w = mainW((p.y-(${f1(shape.foot)}))/${f1(shape.length)}); float s = 0.; vec2 a, b; bool pos = true, neg = true;
    ${shape.poly.map((p, i) => { const n = shape.poly[(i + 1) % shape.poly.length]; return `a = vec2(${p.map(f1)})*w; b = vec2(${n.map(f1)})*w; s = (b.x-a.x)*(p.z-a.y)-(b.y-a.y)*(p.x-a.x); pos = pos && s > 0.; neg = neg && s < 0.;`; }).join('\n    ')}
    return pos || neg; }
`;

const behind = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
// ---- 劍：全部真實大小。越深越接近冰的顏色，距離由「離晶面多遠」和視角算
const swordF = local + ice + `uniform float inIce; varying vec3 vC, vN, vW, vO, vD;
  #ifdef TEX
    uniform sampler2D map, orm; varying vec2 vU;
  #endif
  void main(){ vec3 N = normalize(vN), d = vW-camL; float dist = length(d); vec3 V = -d/dist; if (dot(N,V)<0.) N = -N;
    vec3 C = vC; float steel = step(C.r, C.b);
  #ifdef TEX
    vec3 b0 = texture2D(map, vU).rgb; steel = step(.5, texture2D(orm, vU).b)*step(b0.r*.9, b0.b); C = vC*b0;
  #endif
    vec3 R = reflect(-V,N); vec3 c = C*(.35+.8*max(dot(N,sun),0.)) * mix(1.,.42,steel) + steel*(skyc(R)*.38 + pow(max(dot(R,sun),0.),14.)*1.1);
    c *= .22+1.15*vD.z; float f = dot(V,normalize(vO)), path = f > 0. ? vD.x/max(f,.22) : vD.x + 2.*vD.y*-f; float k = f > 0. ? exp(-path*.040) : exp(-path*.009);
    c = mix(c, mix(iceBody(vW.y,.5,.5), c*vec3(.45,.8,1.), .25), (1.-k)*inIce);
    gl_FragColor = vec4(haze(c,dist,-V),1.); ${out} }`;
// 遠處的兩種外形：strip 沿長度 6 個位置的左右邊界；quad 只有握把端和尖端。position = (第幾個位置, 左 0 右 1, 是不是 quad)
const ribbon = (n, q) => { const p = [], ix = []; for (let i = 0; i < n; i++) p.push(i, 0, q, i, 1, q); for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } return [new THREE.BufferAttribute(new Float32Array(p), 3), new THREE.BufferAttribute(new Uint16Array(ix), 1)]; }, STRIP = ribbon(6, 0), QUAD = ribbon(2, 1);
const inst = ([pos, ix], attrs) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', pos); g.setIndex(ix); for (const k in attrs) g.setAttribute(k, attrs[k]); return g; };
const S = 15, Q = new THREE.Vector3(), SLOPE = 33 * Math.PI / 180, STRANDS = 3, FILL = .66, KIND = {  // lane：並排間距；deep：離晶面再深多少；rare：出現機會較低的（短的，或特別顯眼的）
  blade: { lane: .235, deep: 0, rare: { 6: .5, 8: .5 } }, spear: { lane: .19, deep: 0, rare: { 6: .5 } }, sword: { lane: .25, deep: 0, rare: { 7: .5, 9: .6 } }, axe: { lane: .28, deep: .35, rare: { 9: .5, 2: .7 } } };
const seed = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const innerR = Math.min(...shape.poly.map((p, i) => { const q = shape.poly[(i + 1) % shape.poly.length]; return Math.abs(p[0] * q[1] - p[1] * q[0]) / Math.hypot(q[0] - p[0], q[1] - p[1]); }));
const wide = y => { const t = (y - shape.foot) / shape.length, P = shape.profile; for (let i = 1; i < P.length; i++) if (t <= P[i][0]) return innerR * (P[i - 1][1] + (P[i][1] - P[i - 1][1]) * (t - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); return 0; };
/** 一類兵器排進主晶：沿螺旋往下頭尾相接，尖端（斧頭）朝下，從上面看是順時針。每把 15 個數：位置 3、尖端方向 3、朝外 3、縮放、第幾種、離晶面、螺旋半徑、亂數、區塊。 */
function arrange(kind) {
  const list = far0[kind], K = KIND[kind], rnd = seed(690 + list[0].key.length * 31 + kind.charCodeAt(1)), uni = (a, b) => a + (b - a) * rnd(), rows = [], top = shape.foot + shape.length * .9, R0 = y => wide(y) * .91 - K.deep;
  const turn = [], dy = .5; for (let y = top, a = 0; y > -4; y -= dy) { turn.push(a); a += dy / Math.tan(SLOPE) / Math.max(R0(y), 1); } const phi = y => { const i = Math.min(Math.max((top - y) / dy, 0), turn.length - 2), k = i | 0; return turn[k] + (turn[k + 1] - turn[k]) * (i - k); };
  const w = list.map((_, i) => K.rare[i] ?? 1), sum = w.reduce((a, b) => a + b), choose = () => { let x = rnd() * sum, i = 0; while ((x -= w[i]) > 0 && i < w.length - 1) i++; return i; };
  const half = y => Math.PI * R0(y) * Math.tan(SLOPE) / STRANDS * Math.cos(SLOPE) * FILL, lanes = Math.ceil(half(0) / K.lane);
  for (let layer = 0; layer < 2; layer++) for (let st = 0; st < STRANDS; st++) for (let k = -lanes; k <= lanes; k++) {
    for (let y = top - rnd() * 2; y > 0;) { const id = choose(), sc = uni(.95, 1.1), L = list[id].len * sc, yc = y - L * .5 * Math.sin(SLOPE); y -= (L + .05) * Math.sin(SLOPE); const off = k * K.lane + uni(-.05, .05), py = yc + off * Math.cos(SLOPE);
      if (Math.abs(off) > half(yc) || (layer && rnd() < .5) || py > top || py - L * .5 * Math.sin(SLOPE) < .1) continue;
      const r = R0(py) - layer * .9 + uni(-.18, .08); if (r < 1.2) continue; const a = 2 * Math.PI * st / STRANDS + layer * .35 + phi(yc) + off * Math.sin(SLOPE) / r, s = SLOPE + uni(-.07, .07), c = Math.cos(a), n = Math.sin(a);
      rows.push([c * r, py, n * r, -n * Math.cos(s), -Math.sin(s), c * Math.cos(s), c, 0, n, sc, id, wide(py) - r, r, rnd(), Math.floor((py - shape.foot) / 20) * 8 + Math.floor(((a % 6.283185) + 6.283185) % 6.283185 / 6.283185 * 8) % 8]); } }
  rows.sort((a, b) => a[14] - b[14] || a[13] - b[13]);  // 區塊內是亂序，遠處只畫前面一部分就等於均勻抽稀
  const raw = new Float32Array(rows.length * S); rows.forEach((r, i) => raw.set(r, i * S)); return raw;
}
function makeKind(kind) {
const raw = arrange(kind), list = far0[kind], N = raw.length / S, chunks = [];
const pack = ids => { const n = ids.length, A = { aP: new Float32Array(n * 4), aT: new Float32Array(n * 4), aOut: new Float32Array(n * 3), aIce: new Float32Array(n * 3) }; ids.forEach((i, j) => { const b = i * S; A.aP.set([raw[b], raw[b + 1], raw[b + 2], raw[b + 9]], j * 4); A.aT.set([raw[b + 3], raw[b + 4], raw[b + 5], raw[b + 10]], j * 4); A.aOut.set(raw.subarray(b + 6, b + 9), j * 3); A.aIce.set(raw.subarray(b + 11, b + 14), j * 3); }); for (const k in A) A[k] = new THREE.InstancedBufferAttribute(A[k], A[k].length / n); return A; };
for (let i = 0, from = 0; i < N; i++) if (i === N - 1 || raw[(i + 1) * S + 14] !== raw[i * S + 14]) { const n = i + 1 - from, box = new THREE.Box3(), mid = new THREE.Vector3();
  for (let b = from * S; b < (from + n) * S; b += S) { box.expandByPoint(Q.set(raw[b], raw[b + 1], raw[b + 2])); mid.x += raw[b + 6]; mid.z += raw[b + 8]; } const ball = box.getBoundingSphere(new THREE.Sphere()); ball.radius += 1.5;
  chunks.push({ from, n, attrs: pack(Array.from({ length: n }, (_, j) => from + j)), ball, out: mid.normalize() }); from = i + 1; }
const F = Math.min(FAR, N), farAll = inst(QUAD, pack(Array.from({ length: F }, (_, i) => Math.floor((i + .5) * N / F)))); farAll.instanceCount = F;
// 輪廓資料放進貼圖：每種兩列，第一列是高度、左、右、quad 用的數字，第二列是顏色
const px = new Float32Array(6 * list.length * 2 * 4); list.forEach((w, k) => { for (let i = 0; i < 6; i++) { px.set([w.y[i], w.l[i], w.r[i], w.half[i] ?? 0], (k * 12 + i) * 4); px.set([...w.c[i], 1], (k * 12 + 6 + i) * 4); } });
const tex = new THREE.DataTexture(px, 6, list.length * 2, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
const flat = list.map(w => { const g = new THREE.BufferGeometry(), p = [], c = []; for (let i = 0; i < 6; i++) { p.push(w.l[i], w.y[i], 0, w.r[i], w.y[i], 0); c.push(...w.c[i], ...w.c[i]); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Array.from({ length: 12 }, (_, i) => i % 2 ? [.35, 0, .94] : [-.35, 0, .94]).flat()), 3)); g.setIndex(STRIP[1]); return g; });
return { raw, N, chunks, farAll, tex, geos: list.map((w, i) => [lods.scene.getObjectByName(w.key + '_0').geometry, lods.scene.getObjectByName(w.key + '_1').geometry, flat[i]]) };
}
const FAR = 12000, kinds = {}, kindOf = k => kinds[k] ??= makeKind(k);
function makeIce(kind) {  // 每類的外圍冰晶位置有一點差別，主晶都一樣
const cg = bursts[kind].scene.getObjectByName('crystals').geometry, P = cg.attributes.position, parts0 = [], solids = [];
{ const id = cg.attributes._kind, ix = cg.index.array, parts = new Map();
  for (let i = 0; i < ix.length; i += 3) { const k = Math.round(id.getZ(ix[i])); if (!parts.has(k)) parts.set(k, { tri: [], c: new THREE.Vector3(), n: 0, k }); const p = parts.get(k); p.tri.push(ix[i], ix[i + 1], ix[i + 2]); for (let j = 0; j < 3; j++) p.c.add(new THREE.Vector3().fromBufferAttribute(P, ix[i + j])); p.n += 3; }
  parts0.push(...parts.values()); parts0.forEach(p => p.c.divideScalar(p.n));
  // 碰撞用：每根冰晶是凸的，記下各面的平面。只留碰得到人的（底部低於 14 公尺）
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const p of parts0) { const planes = [], box = new THREE.Box3(); for (let i = 0; i < p.tri.length; i += 3) { a.fromBufferAttribute(P, p.tri[i]); b.fromBufferAttribute(P, p.tri[i + 1]); c.fromBufferAttribute(P, p.tri[i + 2]); box.expandByPoint(a).expandByPoint(b).expandByPoint(c); const n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.lengthSq() < 1e-6) continue; n.normalize(); let w = n.dot(a); if (n.dot(p.c) > w) { n.negate(); w = -w; } planes.push(n.x, n.y, n.z, w); } if (box.min.y < 14) solids.push({ planes, box }); } }
return { cg, parts0, solids, main0: parts0.find(p => p.k === 0) };
}
const ices = {}, iceOf = k => ices[k] ??= makeIce(k);
const size = { res: { value: new THREE.Vector2() }, pxm: { value: 1 } }, CAPS = [20, 500, 2500], fr = new THREE.Frustum(), m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), drawn = { near: 0, far: 0, back: 0 }, NEAR_PILLAR = 430;

function makePillar(place, index) {
const { raw, chunks, farAll, tex, geos } = kindOf(place.kind || 'sword'), { cg, parts0, solids, main0 } = iceOf(place.kind || 'sword');
const group = new THREE.Group(); group.position.set(place.x, 0, place.z); group.rotation.y = place.ry; scene.add(group); group.updateMatrixWorld(true);
const camL = new THREE.Vector3(), V = { sun: { value: SUN.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -place.ry) }, camL: { value: camL }, hz: HAZE }, ref = index + 1;  // 每根用自己的 stencil 編號
const iceM = new THREE.ShaderMaterial({ uniforms: V, vertexShader: iceV, transparent: true, depthWrite: false, fragmentShader: local + ice + cut + `varying vec3 vW, vN, vI; varying float vK; varying vec4 vE;
  void main(){ bool big = vK > .9; if (!big && inMain(vW)) discard;
    vec3 N = normalize(vN), d = vW-camL; float dist = length(d); vec3 V = -d/dist; float ed = min(min(vE.x,vE.y),min(vE.z,vE.w));
    vec4 s = iceShell(N, V, vW.y, vI.z, ed, dist, big ? 2.2 : 1.); vec3 c = s.rgb; float a = s.a;
    if (!big) { vec3 b = iceBody(vW.y, dot(N,sun)*.5+.5, max(dot(N,V),0.)); c = mix(b, c, a); c = mix(c, vec3(.62,.82,.96), smoothstep(.62,1.,vI.y)*.38); a = mix(.62, 1., a); }  // 外圍冰晶裡沒有劍，直接把裡面和晶面合成一層
    gl_FragColor = vec4(haze(c,dist,-V), a); ${out} }` });
const markM = new THREE.ShaderMaterial({ vertexShader: iceV, fragmentShader: cut + `varying vec3 vW; varying float vK; void main(){ if (vK > .9 || inMain(vW)) discard; gl_FragColor = vec4(0.); }`, colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: ref, stencilZPass: THREE.ReplaceStencilOp });
// 主柱內側（背面）：冰裡面的深色＋模糊的背面劍，中間冰最厚的地方更糊
const insideMat = plain => new THREE.ShaderMaterial({ defines: plain ? { PLAIN: 1 } : {}, stencilWrite: plain, stencilRef: ref, stencilFunc: plain ? THREE.EqualStencilFunc : THREE.AlwaysStencilFunc, side: THREE.BackSide, uniforms: { ...V, behind: { value: behind.texture }, res: size.res, pxm: size.pxm }, vertexShader: iceV, fragmentShader: local + ice + `varying vec3 vW, vN, vI; uniform sampler2D behind; uniform vec2 res; uniform float pxm;
  void main(){ vec3 d = vW-camL; float dist = length(d); vec3 V = -d/dist, N = normalize(vN); float th = max(dot(N,-V),0.);
    vec3 c = iceBody(vW.y, dot(N,sun)*.5+.5, th);
    float blur = clamp(pxm/dist*mix(.05,.12,th), 1.2, 40.), lod = max(log2(blur)-1., 0.); vec2 uv = gl_FragCoord.xy/res, o = blur*.7/res; vec4 b = vec4(0.);
    for (int i=0;i<8;i++){ float a = float(i)*.7854; b += textureLod(behind, uv+vec2(cos(a),sin(a))*o*(mod(float(i),2.)>.5?1.:.5), lod); } b /= 8.;
  #ifndef PLAIN
    c = c*(1.-b.a*.72) + b.rgb*vec3(.34,.50,.66)*.72;
  #endif
    gl_FragColor = vec4(haze(c,dist,-V),1.); ${out} }` });
const insideM = insideMat(false), plainM = insideMat(true); plainM.uniforms = insideM.uniforms;
const swU = { ...V, inIce: { value: showIce ? 1 : 0 }, pxm: size.pxm }, swOpt = back => ({ stencilWrite: !back, stencilRef: ref, stencilFunc: THREE.NotEqualStencilFunc, side: THREE.DoubleSide, uniforms: swU, fragmentShader: swordF });
const cull = back => `if (inIce > .5 && dot(normalize(camL-o), aOut) ${back ? '>=' : '<'} 0.) gl_Position = vec4(2.,2.,2.,1.);`;
const nearMat = textured => new THREE.ShaderMaterial({ ...swOpt(false), defines: textured ? { TEX: 1 } : {}, uniforms: { ...swU, map: { value: map }, orm: { value: orm } }, vertexShader: `uniform float inIce; uniform vec3 camL; attribute vec4 color; attribute vec3 aOut, aIce; varying vec3 vC, vN, vW, vO, vD;
  #ifdef TEX
    varying vec2 vU;
  #endif
  void main(){
  #ifdef TEX
    vU = uv;
  #endif
     vec4 w = instanceMatrix*vec4(position,1.); vW = w.xyz; vN = mat3(instanceMatrix)*normal; vC = color.rgb; vO = aOut; vD = aIce; gl_Position = projectionMatrix*modelViewMatrix*w; vec3 o = instanceMatrix[3].xyz; ${cull(false)} }` }), texM = nearMat(true), nearM = nearMat(false);
// 遠處的平面兵器：形狀從 shapes 貼圖讀。寬度不小於約一個像素，長度不變
const farMat = back => new THREE.ShaderMaterial({ ...swOpt(back), uniforms: { ...swU, shapes: { value: tex } }, vertexShader: `uniform float inIce, pxm; uniform vec3 camL; uniform sampler2D shapes; attribute vec4 aP, aT; attribute vec3 aOut, aIce; varying vec3 vC, vN, vW, vO, vD;
  vec4 S(int i, int row){ return texelFetch(shapes, ivec2(i, int(aT.w+.5)*2+row), 0); }
  void main(){ vec3 o = aP.xyz, Y = normalize(aT.xyz), X = normalize(cross(Y,aOut)), Z = cross(X,Y); float px = distance(camL,o)/pxm, side = position.y*2.-1., y, hw, cx; int i = int(position.x+.5);
    if (position.z > .5) { bool tip = i == 1; y = S(tip ? 5 : 0, 0).x; hw = S(tip ? 1 : 0, 0).w; cx = S(tip ? 3 : 2, 0).w; vC = S(tip ? 4 : 1, 1).rgb; } else { vec4 s = S(i, 0); y = s.x; hw = (s.z-s.y)*.5; cx = (s.z+s.y)*.5; vC = S(i, 1).rgb; }
    hw = max(hw, .5*px); vW = o + (X*(cx+side*hw) + Y*y)*aP.w; vN = normalize(Z + X*side*.35); vC = mix(vC, mix(vC, vec3(.42,.52,.62), .8), smoothstep(.03,.08,px)); vO = aOut; vD = aIce; gl_Position = projectionMatrix*modelViewMatrix*vec4(vW,1.); ${cull(back)} }` });
const farF = farMat(false), farB = farMat(true);
const geo = tri => { const g = new THREE.BufferGeometry(); for (const k in cg.attributes) g.setAttribute(k, cg.attributes[k]); g.setIndex(new THREE.BufferAttribute(new Uint32Array(tri), 1)); return g; }, cgeo = geo(cg.index.array), mgeo = geo(main0.tri), order = parts0.map(p => ({ ...p }));
const add = (g, mt, rank, vis = showIce) => { const o = new THREE.Mesh(g, mt); o.visible = vis; o.userData.rank = rank; group.add(o); return o; }, plainMeshes = [add(cgeo, iceM, 6), add(mgeo, insideM, 1), add(cgeo, markM, 2), add(mgeo, plainM, 3)], far = add(farAll, farF, 4, false); far.frustumCulled = false;
const cells = chunks.map(h => { const fg = inst(STRIP, h.attrs), fq = inst(QUAD, h.attrs), bg = inst(QUAD, h.attrs), front = add(fg, farF, 4, false), back = add(bg, farB, 4, false); front.frustumCulled = back.frustumCulled = false; back.layers.set(1); return { ...h, fg, fq, bg, front, back }; });
const near = geos.map(gs => CAPS.map((cap, l) => { const g = gs[l].clone(), im = new THREE.InstancedMesh(g, l ? nearM : texM, cap); im.renderOrder = 4; im.frustumCulled = false; for (const a of ['aOut', 'aIce']) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3)); group.add(im); return { im, g, cap, n: 0 }; }));
for (const a of near) for (const t of a) { t.im.userData.rank = 4; t.im.visible = false; }
function sortIce() { for (const p of order) p.d = p.k === 0 ? Math.hypot(camL.x, camL.z) : Math.hypot(camL.x - p.c.x, camL.z - p.c.z); order.sort((a, b) => b.d - a.d); const ix = cgeo.index; let j = 0; for (const p of order) { ix.array.set(p.tri, j); j += p.tri.length; } ix.needsUpdate = true; }
function pick() {
  group.worldToLocal(camL.copy(cam.position)); fr.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(group.matrixWorld)); for (const a of near) for (const t of a) t.n = 0; const c = camL, close = Math.hypot(c.x, c.y > 330 ? c.y - 330 : 0, c.z) < NEAR_PILLAR; far.visible = !close; if (!close) drawn.far += farAll.instanceCount;
  for (const h of cells) { const seen = close && fr.intersectsSphere(h.ball); h.front.visible = h.back.visible = false; if (!seen) continue; const dist = h.ball.center.distanceTo(c) - h.ball.radius;
    const face = Q.set(c.x - h.ball.center.x, 0, c.z - h.ball.center.z).normalize().dot(h.out), f = !showIce || face > -.62, b = showIce && face < .62;
    const n = Math.ceil(h.n * THREE.MathUtils.clamp(110 / Math.max(dist, 1), .25, 1)); h.fg.instanceCount = h.fq.instanceCount = n; h.front.geometry = dist > 110 ? h.fq : h.fg; h.bg.instanceCount = Math.ceil(n * .6); if (b) { h.back.visible = true; drawn.back += h.bg.instanceCount; } if (!f) continue;
    if (dist > 26) { h.front.visible = true; drawn.far += n; continue; }
    for (let i = h.from; i < h.from + h.n; i++) { const r = i * S, e = Math.hypot(c.x - raw[r], c.y - raw[r + 1], c.z - raw[r + 2]), a = near[raw[r + 10]]; let l = e < 5 ? 0 : e < 22 ? 1 : 2; while (l < 3 && a[l].n >= a[l].cap) l++; if (l > 2) continue; const t = a[l];
      Y.set(raw[r + 3], raw[r + 4], raw[r + 5]).normalize(); X.crossVectors(Y, Z.set(raw[r + 6], raw[r + 7], raw[r + 8])).normalize(); Z.crossVectors(X, Y); m.makeBasis(X, Y, Z).scale(Q.setScalar(raw[r + 9])).setPosition(raw[r], raw[r + 1], raw[r + 2]); m.toArray(t.im.instanceMatrix.array, t.n * 16);
      t.g.attributes.aOut.array.set(raw.subarray(r + 6, r + 9), t.n * 3); t.g.attributes.aIce.array.set(raw.subarray(r + 11, r + 14), t.n * 3); t.n++; } }
  for (const a of near) for (const t of a) { t.im.count = t.n; t.im.visible = t.n > 0; drawn.near += t.n; if (t.n) for (const at of [t.im.instanceMatrix, t.g.attributes.aOut, t.g.attributes.aIce]) { at.clearUpdateRanges(); at.addUpdateRange(0, t.n * at.itemSize); at.needsUpdate = true; } } }
return { group, camL, count: raw.length / S, sortIce, pick, solids, x: place.x, z: place.z, ry: place.ry,
  setRank(rank) { group.traverse(o => { if (o.isMesh) o.renderOrder = rank * 10 + o.userData.rank; }); },
  toLocal(x, z) { const c = Math.cos(place.ry), n = Math.sin(place.ry), dx = x - place.x, dz = z - place.z; return [dx * c - dz * n, dx * n + dz * c]; },
  toWorld(x, z) { const c = Math.cos(place.ry), n = Math.sin(place.ry); return [place.x + x * c + z * n, place.z - x * n + z * c]; } };
}
const pillars = places.map(makePillar), last = new THREE.Vector3(1e9, 0, 0), lastQ = new THREE.Quaternion(), total = pillars.reduce((a, p) => a + p.count, 0);
// 遠的柱子先畫，近的後畫
function refresh() { cam.updateMatrixWorld(); drawn.near = drawn.far = drawn.back = 0; for (const p of pillars) { p.pick(); p.sortIce(); } [...pillars].sort((a, b) => Math.hypot(b.camL.x, b.camL.z) - Math.hypot(a.camL.x, a.camL.z)).forEach((p, i) => { if (p.rank !== i) p.setRank(p.rank = i); }); }
function draw() { for (const p of pillars) p.group.worldToLocal(p.camL.copy(cam.position)); const s = renderer.getDrawingBufferSize(size.res.value); size.pxm.value = s.y / (2 * Math.tan(cam.fov * Math.PI / 360));
  if (showIce) { behind.setSize(s.x >> 1, s.y >> 1); cam.layers.set(1); renderer.setRenderTarget(behind); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); cam.layers.set(0); } renderer.render(scene, cam); }
return { sun: SUN, pillars, shape, size, drawn, total, draw,
  update() { if (last.distanceTo(cam.position) > .5 || lastQ.angleTo(cam.quaternion) > .03) { last.copy(cam.position); lastQ.copy(cam.quaternion); refresh(); } },
  // 量時間：readPixels 逼 GPU 畫完
  bench() { const gl = renderer.getContext(), px = new Uint8Array(4); renderer.info.autoReset = false; const once = () => { const t = performance.now(); renderer.info.reset(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; }, med = () => Array.from({ length: 60 }, once).sort((a, b) => a - b)[30];
    const t = performance.now(); for (let i = 0; i < 20; i++) refresh(); const cpu = (performance.now() - t) / 20; med(); return { frame_ms: +med().toFixed(2), pick_ms: +cpu.toFixed(2), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, drawn: { ...drawn }, total }; } };
}
