// Floor 069 · MIT · AI-assisted · @luckystar7810
// 往第 70 層的冰晶座檯：六角冰柱拼成的平台、中央有凹槽的冰座、四座兵器巨石（gate_stones.py），和放入冰鑰後長出來的冰晶階梯。
// 座標：以座檯中心為原點，x 東、z 南。階梯的角度從正南起算，越往上角度越大。
import * as THREE from 'three';
import { glb } from './f069_files.js';
import { SUN, HAZE, common, out } from './ice_burst.js';
import { WILD, heightAt } from './f069_terrain.js';
import { MAPS } from './f069_ground.js';
import { seeded } from './f069_ice_arms.js';
const [GX, GZ] = WILD.gate, GY = WILD.gate[2], TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp;
// TOP 平台高；階梯每階高 .3、深 .52，半徑 10 公尺，一圈升高約 36 公尺，一路進到雲裡
const TOP = 1.5, FLAT = 12.6, STEP = { rise: .3, turn: .052, r0: 8.2, r1: 11.8, n: 1055 }, PER = TAU / STEP.turn, OPENING = Math.PI, KINDS = ['blade', 'spear', 'sword', 'axe'];
const rnd = seeded(7070), ho = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
// ---- 六角冰柱：Q 是中心到邊，格子用軸座標
const Q = .62, C = Q * 2 / Math.sqrt(3), hexAt = (x, z) => { const b = z / (1.5 * C), a = x / (2 * Q) - b / 2, c = -a - b; let i = Math.round(a), j = Math.round(b), k = Math.round(c); const da = Math.abs(i - a), db = Math.abs(j - b), dc = Math.abs(k - c); if (da > db && da > dc) i = -j - k; else if (db > dc) j = -i - k; return [i, j]; }, hexXZ = (i, j) => [2 * Q * (i + j / 2), 1.5 * C * j];
const cells = new Map(); for (let j = -20; j <= 20; j++) for (let i = -30; i <= 30; i++) { const [x, z] = hexXZ(i, j), r = Math.hypot(x, z); if (r > 19) continue; const lv = Math.ceil((r - FLAT + (ho(i, j) - .5) * .9) / 1.15), h = r < FLAT - .4 ? TOP - .035 * ho(i, j) : TOP - .28 * Math.max(0, lv) - .03 * ho(j, i); if (h > .12) cells.set(i * 100 + j, { x, z, h, id: ho(i + 5, j + 9) }); }
const cellH = (x, z) => { const [i, j] = hexAt(x, z); return cells.get(i * 100 + j)?.h ?? null; };

/** 收集三角面；每個頂點帶 (亮邊 0～1, 亂數, 先後次序) */
export class Soup { constructor() { this.p = []; this.a = []; } tri(a, b, c, e = [0, 0, 0], id = 0, o = 0) { this.p.push(...a, ...b, ...c); for (const q of e) this.a.push(q, id, o); }
  /** 一根六角冰晶：從 b 往 d 長，尖端是斜的 */
  crystal(b, d, len, rad, o = 0) { const D = new THREE.Vector3(...d).normalize(), U = new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).cross(D).normalize(), W = new THREE.Vector3().crossVectors(D, U), id = rnd(), n = 6, at = (k, t, s) => { const g = k / n * TAU, w = rad * s * (k % 2 ? 1 : .84); return [0, 1, 2].map(i => b[i] + D.getComponent(i) * len * t + (U.getComponent(i) * Math.cos(g) + W.getComponent(i) * Math.sin(g)) * w); }, cut = Array.from({ length: n + 1 }, (_, k) => .66 + .16 * ho(k % n, id * 99)), tip = at(0, 1, .12);
    for (let k = 0; k < n; k++) { const a = at(k, 0, .8), e = at(k + 1, 0, .8), f = at(k, cut[k], 1), g = at(k + 1, cut[k + 1], 1); this.tri(a, f, e, [0, 0, 0], id, o); this.tri(e, f, g, [0, 0, 0], id, o); this.tri(f, tip, g, [.6, .9, .6], id, o); } }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aI', new THREE.Float32BufferAttribute(this.a, 3)); g.computeBoundingSphere(); return new THREE.Mesh(g, mat); } }

const noiseG = `float hs(vec3 p){ p = fract(p*.3183+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float ns(vec3 p){ vec3 a = floor(p), f = p-a; f = f*f*(3.-2.*f); return mix(mix(mix(hs(a),hs(a+vec3(1,0,0)),f.x),mix(hs(a+vec3(0,1,0)),hs(a+vec3(1,1,0)),f.x),f.y),mix(mix(hs(a+vec3(0,0,1)),hs(a+vec3(1,0,1)),f.x),mix(hs(a+vec3(0,1,1)),hs(a+vec3(1,1,1)),f.x),f.y),f.z); }`;
/** 冰：不發光，看得到裡面的裂紋。grow 是已經長到第幾個，stair 是階梯（每階一個 instance）。 */
export function iceMat({ grow = null, stair = false } = {}) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { sun: { value: SUN }, hz: HAZE, grow: grow ?? { value: 1e6 } }, vertexShader: `attribute vec3 aI; uniform float grow; varying vec3 l, w, i; ${stair ? 'attribute vec4 iS;' : ''}
    void main(){ vec3 p = position; i = aI; ${stair ? `
      float k = clamp((grow-iS.z)/12.,0.,1.); k = k*k*(3.-2.*k); if (p.y < -.4) p.y *= iS.w; if (p.y > .02) p.y *= .45+fract(iS.w*7.3)*1.1;
      p = vec3(p.x, p.y, p.z)*k + vec3(0.,-1.6*(1.-k),0.); float r = ${((STEP.r0 + STEP.r1) / 2).toFixed(2)}+p.x, s = sin(iS.x), c = cos(iS.x); p = vec3(s*r+c*p.z, p.y+iS.y, c*r-s*p.z); i.y = fract(iS.w*3.7);` : `
      float k = clamp((grow-aI.z)/6.,0.,1.); p.y = mix(-.6, p.y, k*k*(3.-2.*k));`}
      l = mat3(modelMatrix)*p; w = l+modelMatrix[3].xyz; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: common + noiseG + `varying vec3 l, w, i;
    void main(){ vec3 d = w-cameraPosition; float n = length(d); vec3 V = -d/n, N = normalize(cross(dFdx(l),dFdy(l))); if (dot(N,V)<0.) N = -N; float near = 1.-smoothstep(12.,60.,n);
      N = normalize(N + near*.10*(vec3(ns(l*5.),ns(l*5.+9.),ns(l*5.+17.))-.5)); float L = max(dot(N,sun),0.), F = pow(1.-max(dot(N,V),0.),4.); vec3 R = refract(-V,N,.76), q = l+i.y*7.;
      // 往冰裡看三層：裂紋和氣泡越深越淡
      float vein = 0., milk = 0.; for (int k=0;k<3;k++){ float t = .10+float(k)*.45; vec3 s = q+R*t, dr = normalize(vec3(sin(float(k)*2.1+i.y*40.),.35-.4*float(k),cos(float(k)*2.7+i.y*23.))); float u = dot(s,dr)*(.9+.35*float(k))+(ns(s*2.2)-.5)*.10, a = abs(fract(u)-.5), g = smoothstep(.50,.66,ns(s*.8+floor(u)*3.7)); vein += (1.-smoothstep(.0,.010+.008*float(k),a))*g*(.95-.22*float(k)) + (1.-smoothstep(.0,.16,a))*g*.16; milk += ns(s*1.7+float(k)*5.)*.33; }
      vec3 c = mix(vec3(.035,.115,.190), vec3(.185,.320,.420), clamp(milk*1.5-.35+.30*(i.y-.5),0.,1.)); c += vec3(.24,.30,.33)*vein*(.20+.80*near); c *= .66+.34*N.y+.55*L; c = mix(c, skyc(reflect(-V,N))*1.15, .14+.55*F);
      float frost = smoothstep(.62,.95,N.y)*(.12+.88*smoothstep(.44,.60,ns(l*.42+3.)*.62+ns(l*1.9)*.26+ns(l*7.)*.12)); vec3 snow = vec3(.44,.50,.58)*(.72+.30*L); c = mix(c, snow, frost*.80); c = mix(c, vec3(.50,.60,.68), smoothstep(.93,.99,i.x)*.26*(1.-smoothstep(20.,70.,n)));
      c = haze(c,n,-V); ${stair ? 'c = mix(c, skyc(-V), smoothstep(215.,312.,l.y)*smoothstep(25.,110.,n));' : ''}   // 階梯頂端隱進雲裡
      gl_FragColor = vec4(c,1.); ${out} }` });
}
export const stoneMat = (frost = 1) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { sun: { value: SUN }, hz: HAZE, tRock: { value: MAPS.rock } }, vertexShader: `attribute vec4 color; varying vec3 l, w, N0, N1; varying float ao; void main(){ l = position; ao = color.r; N0 = normal; N1 = mat3(modelMatrix)*normal; vec4 q = modelMatrix*vec4(position,1.); w = q.xyz; gl_Position = projectionMatrix*viewMatrix*q; }`,
  fragmentShader: common + noiseG + `uniform sampler2D tRock; varying vec3 l, w, N0, N1; varying float ao;
    void main(){ vec3 d = w-cameraPosition; float n = length(d); vec3 V = -d/n, N = normalize(N1), b = pow(abs(normalize(N0)), vec3(4.)); b /= b.x+b.y+b.z; vec3 r1 = texture2D(tRock,l.zy/4.6).xyz*b.x+texture2D(tRock,l.xz/4.6).xyz*b.y+texture2D(tRock,l.xy/4.6).xyz*b.z, r2 = texture2D(tRock,l.zy/1.3+.3).xyz*b.x+texture2D(tRock,l.xz/1.3+.3).xyz*b.y+texture2D(tRock,l.xy/1.3+.3).xyz*b.z;
      float nr = 1.-smoothstep(15.,80.,n); N = normalize(N + vec3(r1.x-.5,(r1.y-.5)*.6,r1.y-.5)*1.1 + nr*vec3(r2.x-.5,(r2.y-.5)*.6,r2.y-.5)*.9); float L = max(dot(N,sun),0.), h = clamp(r1.z*.7+r2.z*.4,0.,1.);
      vec3 c = mix(vec3(.085,.093,.106), vec3(.300,.312,.330), h)*(.66+.62*ns(l*.55+4.))*(.86+.28*ns(l*vec3(2.6,.5,2.6))); c *= ((.62+.38*N.y)*mix(vec3(1.),vec3(1.15,1.25,1.4),OVER)+vec3(1.15)*L)*(1.-.75*ao);
      // 頂面積雪，腳下被冰爬上來
      float snow = smoothstep(.42,.72,normalize(N1).y+(h-.5)*.7); c = mix(c, vec3(.46,.52,.60)*(.72+.30*L), snow); float ice = (1.-smoothstep(${(.4 * frost).toFixed(2)},${(3.4 * frost).toFixed(2)},l.y+(ns(l*1.3)-.5)*${(3 * frost).toFixed(2)}))*.75; c = mix(c, mix(vec3(.10,.24,.34),vec3(.40,.52,.60),smoothstep(.35,.7,ns(l*vec3(3.,1.,3.)))) *(.7+.5*L), ice);
      gl_FragColor = vec4(haze(c,n,-V),1.); ${out} }` });

export async function addGate(scene) {
  const G = new THREE.Group(); G.name = 'gate'; G.position.set(GX, GY, GZ); scene.add(G); const ice = iceMat(), blocks = [];
  // 平台
  const S = new Soup(), hexP = (c, s, y) => Array.from({ length: 6 }, (_, k) => { const a = (k + .5) / 6 * TAU; return [c.x + Math.sin(a + Math.PI / 6) * C * s, y, c.z + Math.cos(a + Math.PI / 6) * C * s]; });
  for (const c of cells.values()) { const a = hexP(c, .93, c.h), b = hexP(c, 1, c.h - .06), side = Math.hypot(c.x, c.z) > FLAT - 2, e = side && hexP(c, 1, -.7), m = [c.x, c.h, c.z]; for (let k = 0; k < 6; k++) { const n = (k + 1) % 6; S.tri(m, a[k], a[n], [0, 1, 1], c.id); S.tri(a[k], b[k], a[n], [1, 1, 1], c.id); S.tri(a[n], b[k], b[n], [1, 1, 1], c.id); if (side) { S.tri(b[k], e[k], b[n], [0, 0, 0], c.id); S.tri(b[n], e[k], e[n], [0, 0, 0], c.id); } } }
  // 邊上的大冰晶：北側留出入口，巨石前面也留空
  for (let g = 0; g < 15; g++) { const th = g / 15 * TAU + .1, off = Math.abs(Math.atan2(Math.sin(th - OPENING), Math.cos(th - OPENING))), diag = Math.abs(((th / (Math.PI / 2)) % 1) - .5) * Math.PI / 2; if (off < .42 || diag < .2) continue; const r = 16.4 + rnd() * 1.4, x = Math.sin(th) * r, z = Math.cos(th) * r, big = 2.6 + rnd() * 3.2; blocks.push([x, z, .95]);
    for (let k = 0; k < 7; k++) { const a = rnd() * TAU, q = k ? .35 + rnd() * .8 : 0, l = k ? big * (.3 + rnd() * .45) : big; S.crystal([x + Math.sin(a) * q, -.5, z + Math.cos(a) * q], [Math.sin(a) * q * .5 + Math.sin(th) * .22, 1, Math.cos(a) * q * .5 + Math.cos(th) * .22], l + .5, .16 + l * .085); } }
  // 四座巨石，站在自己那根柱子的方向，平的一面對著北側入口；腳邊有小冰晶
  const file = await glb('./models/f069_prop_gate_stones.glb'), stone = stoneMat(), lods = [];
  KINDS.forEach((k, i) => { const [px, pz] = WILD.pillars[i], th = Math.PI / 4 * [3, 1, 7, 5][i], r = 21.5, x = Math.sin(th) * r, z = Math.cos(th) * r, y = heightAt(GX + x, GZ + z) - GY; const o = new THREE.Group(); for (const t of ['', '_far']) { const m = file.scene.getObjectByName(k + t), g = (m.isMesh ? m : m.children[0]).geometry; if (!g.attributes.normal) g.computeVertexNormals(); const q = new THREE.Mesh(g, stone); o.add(q); } o.position.set(x, y, z); o.rotation.set((ho(i, 1) - .5) * .07, [-.28, .28, -.28 + Math.PI, .28 + Math.PI][i], (ho(i, 2) - .5) * .09, 'YXZ'); o.scale.setScalar(1.12); G.add(o); lods.push(o); blocks.push([x, z, 1.7]); void px; void pz;
    for (let n = 0; n < 9; n++) { const a = rnd() * TAU, q = 1.1 + rnd() * 1.1, l = .5 + rnd() * 1.5; S.crystal([x + Math.sin(a) * q, y - .4, z + Math.cos(a) * q], [Math.sin(a) * .35, 1, Math.cos(a) * .35], l + .4, .09 + l * .10); } });
  // 冰座：六角、上寬下窄，中央一個四方的尖底凹槽
  { const H = TOP + 1.12, ring = (s, y) => Array.from({ length: 6 }, (_, k) => [Math.sin(k / 6 * TAU) * s, y, Math.cos(k / 6 * TAU) * s]), L = [ring(.86, TOP - .1), ring(.66, TOP + .30), ring(.60, TOP + .72), ring(.80, H - .10), ring(.76, H)]; for (let j = 0; j < 4; j++) for (let k = 0; k < 6; k++) { const n = (k + 1) % 6; S.tri(L[j][k], L[j + 1][k], L[j][n], [0, 0, 0], .3); S.tri(L[j][n], L[j + 1][k], L[j + 1][n], j === 3 ? [1, 1, 1] : [0, 0, 0], .3); }
    const sh = new THREE.Shape(L[4].map(v => new THREE.Vector2(v[0], v[2]))), sq = [[.31, 0], [0, .31], [-.31, 0], [0, -.31]]; sh.holes.push(new THREE.Path(sq.map(v => new THREE.Vector2(...v)))); const g = new THREE.ShapeGeometry(sh).toNonIndexed().attributes.position; for (let v = 0; v < g.count; v += 3) S.tri(...[0, 1, 2].map(k => [g.getX(v + k), H, g.getY(v + k)]), [0, 0, 0], .55);
    for (let k = 0; k < 4; k++) { const [a, b] = sq[k], [c, d] = sq[(k + 1) % 4]; S.tri([a, H, b], [0, H - .46, 0], [c, H, d], [.97, 0, .97], .05); } for (let n = 0; n < 11; n++) { const a = n / 11 * TAU + rnd() * .3, l = .22 + rnd() * .5; S.crystal([Math.sin(a) * .78, TOP - .1, Math.cos(a) * .78], [Math.sin(a) * .5, 1, Math.cos(a) * .5], l + .1, .05 + l * .13); } blocks.push([0, 0, .85]); }
  G.add(S.mesh(ice));
  // 四把冰鑰：同一塊尖晶切成四份，在凹槽裡拼起來
  const H = TOP + 1.12, veins = [], keys = KINDS.map((k, i) => { const s = new Soup(), a = i * Math.PI / 2, g = .012, P = (t, r, y) => [Math.sin(t) * r + Math.sin(a + Math.PI / 4) * g, y, Math.cos(t) * r + Math.cos(a + Math.PI / 4) * g], A = P(a, .27, 0), B = P(a + Math.PI / 2, .27, 0), T = P(0, 0, .52), D = P(0, 0, -.42), O = P(0, 0, 0); s.tri(A, T, B, [.97, .5, .97], .8); s.tri(A, B, D, [.97, .97, .5], .8); s.tri(O, T, A, [0, 0, 0], .8); s.tri(O, A, D, [0, 0, 0], .8); s.tri(O, B, T, [0, 0, 0], .8); s.tri(O, D, B, [0, 0, 0], .8); const m = s.mesh(ice); m.visible = false; G.add(m);
    // 冰鑰放進去後，從巨石腳下往中央長過來的一道冰脊
    const v = new Soup(), th = Math.PI / 4 * [3, 1, 7, 5][i], L = 19; for (let r = L; r > 1.25; r -= .34) { const y = (cellH(Math.sin(th) * r, Math.cos(th) * r) ?? 0) - .1, w = (ho(Math.round(r * 9), i) - .5) * .5, l = .16 + .34 * ho(i, Math.round(r * 7)); v.crystal([Math.sin(th) * r + Math.cos(th) * w, y, Math.cos(th) * r - Math.sin(th) * w], [(rnd() - .5) * .8 - Math.sin(th) * .5, .8, (rnd() - .5) * .8 - Math.cos(th) * .5], l + .1, .08 + l * .24, L - r); } const u = { value: -9 }, q = v.mesh(iceMat({ grow: u })); G.add(q); veins.push(u); return m; });
  // 階梯：每階一塊踏板，下面垂著冰晶，兩側有一小排冰晶當扶手
  const st = new Soup(), hw = STEP.turn * 10 * .56, x0 = -(STEP.r1 - STEP.r0) / 2, x1 = -x0, A = [[x0, 0, -hw * .82], [x1, 0, -hw * 1.16], [x1, 0, hw * 1.16], [x0, 0, hw * .82]], B = A.map(([x, , z]) => [x * 1.03, -.34, z * 1.04]), tip = [.2, -1, 0]; st.tri(A[0], A[2], A[1], [1, 1, 0]); st.tri(A[0], A[3], A[2], [1, 0, 1]); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; st.tri(A[k], A[n], B[k], [1, 1, 0]); st.tri(A[n], B[n], B[k], [1, 0, 0]); st.tri(B[k], B[n], tip); }
  for (const [x, l, r, z, lean] of [[x1 + .02, .95, .15, -.06, .25], [x1 - .08, .55, .11, .17, .1], [x0 - .02, .6, .11, .03, -.2]]) { const s = new Soup(); s.crystal([x, .03, z], [lean, 1, .12], l, r); st.p.push(...s.p); st.a.push(...s.a); }
  const sg = new THREE.InstancedBufferGeometry(), iS = new Float32Array(STEP.n * 4), grow = { value: -20 }; sg.setAttribute('position', new THREE.Float32BufferAttribute(st.p, 3)); sg.setAttribute('aI', new THREE.Float32BufferAttribute(st.a, 3)); for (let i = 0; i < STEP.n; i++) iS.set([(i + .5) * STEP.turn, TOP + STEP.rise * (i + 1), i, 1 + rnd() * 2.2], i * 4); sg.setAttribute('iS', new THREE.InstancedBufferAttribute(iS, 4)); sg.instanceCount = 0; const stair = new THREE.Mesh(sg, iceMat({ grow, stair: true })); stair.frustumCulled = false; stair.name = 'stair'; G.add(stair);

  // ---- 狀態：idle 沒放、placing 正在放、grow 階梯在長、open 長好了、back 收回去（只給試走頁重看用）
  let state = 'idle', t = 0, from = null; const KEY = 1.15, GROW = 9, solid = () => state === 'open' ? STEP.n : state === 'grow' ? Math.max(0, grow.value - 12) : 0;
  const local = p => [p.x - GX, p.z - GZ], stepAt = (dx, dz, y, up = .95) => { let a = Math.atan2(dx, dz); if (a < 0) a += TAU; const f = Math.floor(a / STEP.turn), k = Math.floor((y + up - TOP - STEP.rise * (f + 1)) / (STEP.rise * PER)), i = Math.floor(a / STEP.turn + Math.max(0, k) * PER); return { i, h: TOP + STEP.rise * (i + 1), ok: k >= 0 && i < solid() }; };
  const place = (m, i, k) => { const e = k * k * (3 - 2 * k), y0 = from.y + 1.25; m.visible = k > 0; m.position.set(THREE.MathUtils.lerp(from.x, 0, e), THREE.MathUtils.lerp(y0, H + .02, e) + Math.sin(e * Math.PI) * .75, THREE.MathUtils.lerp(from.z, 0, e)); m.rotation.y = (1 - e) * (3 + i); };
  return { group: G, x: GX, z: GZ, y: GY, TOP, STEP, get state() { return state; }, get steps() { return solid(); },
    near: p => Math.hypot(p.x - GX, p.z - GZ) < 2.7 && p.y - GY < TOP + 1, atTop: p => p.y - GY > TOP + STEP.rise * (STEP.n - 40) && Math.hypot(p.x - GX, p.z - GZ) < 14,
    /** 走到雲裡的程度，0～1 */
    cloud: p => Math.hypot(p.x - GX, p.z - GZ) < 14 ? THREE.MathUtils.smoothstep(p.y - GY, 262, 306) : 0,
    use(p) { if (!this.near(p)) return false; if (state === 'idle') { const [x, z] = local(p); from = { x, z, y: p.y - GY }; state = 'placing'; t = 0; } else if (state === 'open') { state = 'back'; t = 0; } else return false; return true; },
    /** 腳下的高度；不在座檯範圍就回傳 null */
    floor(x, z, y) { const dx = x - GX, dz = z - GZ, r = Math.hypot(dx, dz); if (r > 19) return null; const b = cellH(dx, dz); let h = b; if (r > STEP.r0 - .2 && r < STEP.r1 + .2) { const s = stepAt(dx, dz, y - GY); if (s.ok) h = Math.max(b, s.h); } return h === null ? null : GY + h; },
    /** 擋住巨石、冰晶、冰座和階梯側面；(sx, sz) 是移動前的位置 */
    push(p, sx, sz) { let [x, z] = local(p); const r = Math.hypot(x, z), y = p.y - GY; if (r > 26) return; const high = y > TOP + .95;
      if (!high) for (const [a, b, w] of blocks) { const d = Math.hypot(x - a, z - b), m = w + .38; if (d < m) { const k = m / Math.max(d, .001); x = a + (x - a) * k; z = b + (z - b) * k; } }
      const n = Math.hypot(x, z), set = to => { x *= to / n; z *= to / n; };
      if (high && r < 14) { set(clamp(n, STEP.r0 + .35, STEP.r1 - .35)); if (!stepAt(x, z, y).ok) [x, z] = [sx - GX, sz - GZ]; }
      else if (solid() && n > STEP.r0 - .4 && n < STEP.r1 + .4) { const s = stepAt(x, z, y, 5.2); if (s.ok && s.h - y > .95) set(n < (STEP.r0 + STEP.r1) / 2 ? STEP.r0 - .4 : STEP.r1 + .4); }
      p.x = GX + x; p.z = GZ + z; },
    /** 鏡頭有沒有卡進巨石或冰座 */
    inside(v) { const x = v.x - GX, z = v.z - GZ; if (Math.hypot(x, z) > 25 || v.y - GY > 15) return false; return blocks.some(([a, b, w]) => Math.hypot(x - a, z - b) < w + .1 && v.y - GY < (w > 1.5 ? 15 : w < .9 ? TOP + 1.2 : 2.6)); },
    /** 怪物上不了座檯 */
    keepOut(m) { const [x, z] = local(m), r = Math.hypot(x, z); if (r < 19.5 && r > .01) { m.x = GX + x / r * 19.5; m.z = GZ + z / r * 19.5; } for (const [a, b, w] of blocks) { const u = m.x - GX - a, v = m.z - GZ - b, d = Math.hypot(u, v); if (d < w + .8 && d > .01) { m.x = GX + a + u / d * (w + .8); m.z = GZ + b + v / d * (w + .8); } } },
    /** 測試和拍照用：直接跳到長好的樣子 */
    finish() { from ??= { x: 0, z: -2, y: TOP }; state = 'open'; keys.forEach((m, i) => place(m, i, 1)); veins.forEach(u => u.value = 40); grow.value = STEP.n + 20; },
    update(cam, dt, bird) { const far = Math.hypot(cam.x - GX, cam.z - GZ), near = far < 210; G.visible = bird || far < 950 || grow.value > 0; for (const o of lods) { o.children[0].visible = near && !bird; o.children[1].visible = !near || bird; }
      t += dt; if (state === 'placing') { keys.forEach((m, i) => { place(m, i, clamp((t - i * KEY) / .95, 0, 1)); veins[i].value = Math.max(-9, (t - i * KEY - .95) * 17); }); if (t > KEY * 4 + .9) { state = 'grow'; t = 0; } }
      else if (state === 'grow') { grow.value = (STEP.n + 20) * Math.min(1, t / GROW) ** 2; veins.forEach(u => u.value = Math.min(60, u.value + dt * 17)); if (t > GROW) state = 'open'; }
      else if (state === 'back') { const k = Math.min(1, t / 2.5); grow.value = (STEP.n + 20) * (1 - k) - 20 * k; veins.forEach(u => u.value = 40 * (1 - k) - 9 * k); if (k === 1) { state = 'idle'; keys.forEach(m => m.visible = false); } }
      sg.instanceCount = clamp(Math.ceil(grow.value), 0, STEP.n); stair.visible = sg.instanceCount > 0; } };
}
