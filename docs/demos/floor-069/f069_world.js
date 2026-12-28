// Floor 069 · MIT · AI-assisted · @luckystar7810
// 第 69 層的世界：雪地、樓層邊緣、鐵鍊、地點。尺寸和座標照遊戲 repo 的 floors/floor-069/README.md（直徑 3.2 公里，原點是樓層中心）。
// 網頁座標：x = 東、z = 南（北是 -z）、y = 上，單位公尺。
import * as THREE from 'three';
import { SUN, HAZE, common, out } from './ice_burst.js';
import { MAPS, maskGlsl } from './f069_ground.js';
import { MAZE, mazeGlsl } from './f069_maze.js';
import { iceAt } from './f069_lake.js';
import { WILD, TERRAIN, heightAt, heightSpan, vertGlsl, fragGlsl, relief } from './f069_terrain.js';
export const R = 1600;
export const PILLARS = [['刀柱', 'blade'], ['槍柱', 'spear'], ['劍柱', 'sword'], ['斧柱', 'axe']].map(([name, kind], i) => [name, WILD.pillars[i][0], -WILD.pillars[i][1], kind]).map(([name, e, n, kind]) => ({ name, kind, x: e, z: -n, ry: Math.atan2(-e, n) }));  // 開口朝鎮中心
export const SITES = [{ name: '爐心鎮', x: 0, z: 0 }, { name: '冰晶座檯', x: WILD.gate[0], z: WILD.gate[1] }, { name: '狼洞', x: WILD.den.x, z: WILD.den.z }, { name: '白松林', x: 560, z: -600 }, { name: '冰裂谷', x: 560, z: 590 }, { name: '沉睡湖', x: -620, z: -640 }];

// ---- 地形高度：大形在高度圖裡（f069_terrain.js），這裡再加上順風的小雪丘。JS 和 GLSL 各一份，算法要完全一樣
const DRIFT = [8, 3.4, .42], TOWN = [125, 200], DEN = [WILD.den.x - Math.sin(WILD.den.yaw) * 16, WILD.den.z - Math.cos(WILD.den.yaw) * 16];  // DRIFT：[x 波長, z 波長, 高度]；鎮上和狼洞裡沒有雪丘
const hash = (x, z) => { let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; h = (h ^ (h >>> 16)) >>> 0; return (h & 65535) / 65535; };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const LAKE = WILD.lake;
export function groundH(x, z) { const h = snowH(x, z); return h < LAKE.y && Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r * 1.3 ? LAKE.y : h; }   // 湖上站在冰面
function snowH(x, z) { const k = sst(...TOWN, Math.hypot(x, z)) * sst(34, 60, Math.hypot(x - DEN[0], z - DEN[1])); return heightAt(x, z) + (k ? k * DRIFT[2] * (noise(x / DRIFT[0], z / DRIFT[1]) - .5) : 0); }
const f = x => Number(x).toFixed(4), glsl = `
  float hsh(ivec2 p){ uint h = uint(p.x)*374761393u + uint(p.y)*668265263u; h = (h^(h>>13u))*1274126177u; h = h^(h>>16u); return float(h&65535u)/65535.; }
  vec3 nse(vec2 p){ vec2 i = floor(p), f = p-i, u = f*f*f*(f*(f*6.-15.)+10.), du = 30.*f*f*(f*(f-2.)+1.); ivec2 q = ivec2(i); float a = hsh(q), b = hsh(q+ivec2(1,0)), c = hsh(q+ivec2(0,1)), d = hsh(q+ivec2(1,1)), k = a-b-c+d; return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y-.5, du*vec2(b-a+k*u.y, c-a+k*u.x)); }  // 高度、對 x 和 z 的斜率
  vec2 P(int i){ ${PILLARS.map((p, i) => `if (i == ${i}) return vec2(${f(p.x)}, ${f(p.z)});`).join(' ')} return vec2(0.); }
  float drifty(vec2 p){ return smoothstep(${f(TOWN[0])},${f(TOWN[1])},length(p))*smoothstep(34.,60.,distance(p,vec2(${f(DEN[0])},${f(DEN[1])}))); }
  vec3 drift(vec2 p){ return ${f(DRIFT[2])}*nse(p/vec2(${f(DRIFT[0])},${f(DRIFT[1])}))*vec3(1.,${f(1 / DRIFT[0])},${f(1 / DRIFT[1])}); }
`;
// 狼洞上方的山坡。高度圖在洞的位置挖低了，這裡用 den_lid.json 記著的原本山坡蓋回去；太低、會擋到洞裡的地方不蓋
const LID = await fetch(new URL('./ground/den_lid.json', import.meta.url)).then(r => r.json()), [U0, DU, NU] = LID.u, [V0, DV, NV] = LID.v, dC = Math.cos(WILD.den.yaw), dS = Math.sin(WILD.den.yaw), CEIL = WILD.den.y + 9.9;
const lidCell = (x, z) => { const X = x - WILD.den.x, Z = z - WILD.den.z, u = (X * dC - Z * dS - U0) / DU, v = (X * dS + Z * dC - V0) / DV, i = Math.floor(u), j = Math.floor(v); return i < 0 || j < 0 || i >= NU - 1 || j >= NV - 1 ? null : [j * NU + i, u - i, v - j]; }, lidOn = o => [o, o + 1, o + NU, o + NU + 1].every(k => LID.h[k] > CEIL) && [o, o + 1, o + NU, o + NU + 1].some(k => LID.f[k] < 9);
/** 站在 y 這個高度時腳下的山坡：人在洞頂上方就用蓋子的高度，其他地方和 groundH 一樣。 */
export function hillH(x, z, y) { if (y > CEIL - 1.5) { const c = lidCell(x, z); if (c && lidOn(c[0])) { const [o, f, g] = c, h = LID.h; return (h[o] * (1 - f) + h[o + 1] * f) * (1 - g) + (h[o + NU] * (1 - f) + h[o + NU + 1] * f) * g; } } return groundH(x, z); }
function lidShape() { const p = [], a = [], ix = []; for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const o = j * NU + i, u = U0 + i * DU, v = V0 + j * DV, gx = LID.gx[o], gz = LID.gz[o]; p.push(WILD.den.x + u * dC + v * dS, LID.h[o] + .06, WILD.den.z - u * dS + v * dC); a.push(gx, gz, Math.min(1, Math.max(0, (Math.hypot(gx, gz) - .7) / .45))); if (i < NU - 1 && j < NV - 1 && lidOn(o)) ix.push(o, o + NU, o + 1, o + 1, o + NU, o + NU + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(ix); g.computeBoundingSphere(); return g; }
export function addSnow(scene) {
  // 地面切成方塊，近處細、遠處粗（四元樹）。格點固定在地上，不會跟著人滑動，跑步時遠山才不會變形（檢查：test_morph.mjs）
  // FAR[i]：第 i 級用到多遠；NEAR[i] 開始慢慢過渡到下一級，到 FAR[i] 時和下一級完全重合，所以沒有接縫。必須 NEAR[i+1] ≥ FAR[i] + 2.83 × 第 i 級邊長
  const GRID = 32, ROOT = 416, FAR = [26, 75, 180, 480, 1150, 1e9], NEAR = [14, 64, 150, 340, 790, 9e8], TOP = FAR.length - 1, MAXN = 1400;
  const make = lid => new THREE.ShaderMaterial({ uniforms: { sun: { value: SUN }, hz: HAZE, ctr: { value: new THREE.Vector3() }, far: { value: FAR }, near: { value: NEAR }, tSnow: { value: MAPS.snow }, tMask: { value: MAPS.mask }, tRock: { value: MAPS.rock }, tMaze: { value: MAZE.tex }, ...TERRAIN }, vertexShader: lid ? `attribute vec3 aL; varying vec3 w, vL; void main(){ w = position; vL = aL; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }` : glsl + vertGlsl + `uniform vec3 ctr; uniform float far[6], near[6]; attribute vec4 tile; varying vec3 w;
      float hgt(vec2 p){ float r = length(vec3(p-ctr.xy, ctr.z)), k = 1.-smoothstep(90.,170.,r); return land(p) + (k > 0. ? k*drifty(p)*drift(p).x : 0.); }
      void main(){ vec2 g = position.xz, p = tile.xy+g*tile.z, o = mod(g,2.)*tile.z; int l = int(tile.w+.5); float k = smoothstep(near[l], far[l], length(vec3(p-ctr.xy, ctr.z))), y = k < 1. ? hgt(p) : 0.; if (k > 0.) y = mix(y, o == vec2(0.) ? hgt(p) : .5*(hgt(p-o)+hgt(p+o)), k);
      w = vec3(p.x, y, p.y); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: common + glsl + maskGlsl + mazeGlsl + fragGlsl + `uniform sampler2D tRock; varying vec3 w; ${lid ? 'varying vec3 vL;' : ''}
    void main(){ vec2 p = w.xz; float rr = length(p); if (rr > ${f(R - 6)} || (abs(p.x) < 2.2 && p.y > -6.3 && p.y < 0.)) discard;  // 塔中央留洞給往第 68 層的樓梯
      vec3 d = w-cameraPosition; float n = length(d); vec3 V = -d/n; float px = n*.0009; vec4 land = ${lid ? 'vec4(vL.xy, 0., vL.z)' : 'slopeAt(p)'};
      vec2 s = land.xy + drifty(p)*drift(p).yz*1.3*(1.-smoothstep(60.,260.,n));
      // 風刻的雪紋（貼圖，由 town_ground.py 產生）：三種大小疊在一起，角度錯開，才看不出重複。mipmap 會自動把遠處的細節磨平
      vec3 g1 = texture2D(tSnow, p/8.3).xyz, g2 = texture2D(tSnow, mat2(.94,.34,-.34,.94)*p/3.1+.37).xyz, g3 = texture2D(tSnow, mat2(.97,-.24,.24,.97)*p/37.+.61).xyz; vec3 ms = maskAt(p);
      float patchy = smoothstep(-.18,.28,nse(p/46.+5.).x), grainy = 1.-smoothstep(.004,.02,px);
      // 路邊和門口的雪被踩過：紋路變得細碎，顏色也髒一點
      float trod = max(ms.y, (1.-smoothstep(.1,2.4,-ms.x+(g2.z-.5)*1.6))*.75)*smoothstep(-.1,.35,g1.z);
      // 松林迷宮：路中間被踩實，樹牆底下照不到光
      vec2 mz = mazeAt(p); float rag = (g2.z-.5)*2.2+(g3.z-.5)*2.6, lane = mz.y*smoothstep(1.0,2.6,mz.x+rag), shady = mz.y*(1.-smoothstep(-2.4,1.1,mz.x+rag*.5)); trod = max(trod, lane*smoothstep(-.1,.35,g1.z));
      vec2 k1 = -(g1.xy*2.-1.), k2 = -(g2.xy*2.-1.)*mat2(.94,.34,-.34,.94), k3 = -(g3.xy*2.-1.); s += k1*(.50+.70*patchy)*(1.-.6*trod) + k2*(.24+.8*trod) + k3*(.5+.6*patchy); float hollow = (g1.z-.5)*.5*(1.-trod)+(g2.z-.5)*(.22+.5*trod)+(g3.z-.5)*.6;
      vec3 N = normalize(vec3(-s.x*1.5, 1., -s.y*1.5)); float L = max((dot(N,sun)+.06)/1.06, 0.);
      // 柱子的影子：沿太陽反方向拉長，越遠越細、越柔
      float sh = 0., near = 0.; vec2 sd = -normalize(sun.xz); float len = 330.*length(sun.xz)/sun.y; for (int i=0;i<4;i++){ vec2 o = p-P(i); float t = dot(o,sd)/len, e = abs(dot(o,vec2(-sd.y,sd.x))), wd = mix(52.,3.,smoothstep(0.,.42,t))*(1.-.55*smoothstep(.3,1.,t)) + 12.*(1.-smoothstep(.0,.5,t)), soft = 2.+34.*max(t,0.); sh = max(sh, (1.-smoothstep(wd-soft*.5, wd+soft, e))*smoothstep(-.12,.02,t)*(1.-smoothstep(.86,1.02,t))); near = max(near, 1.-smoothstep(40.,150.,length(o))); }
      sh *= 1.-.75*OVER; vec3 c0 = vec3(.72,.80,.90)*(mix(vec3(.17,.29,.52), vec3(.20,.24,.30), OVER)*(.70+.30*N.y) + mix(vec3(1.00,.86,.70)*1.12, vec3(.22,.24,.27), OVER)*pow(L,1.35)*(1.-.82*sh)); c0 *= mix(vec3(1.), vec3(1.40,1.35,1.25), OVER); c0 *= 1.+.26*hollow+.05*patchy; c0 *= 1.+.20*clamp(land.z,-1.,.6); c0 *= clamp(1.-dot(land.xy, normalize(sun.xz))*.62, .58, 1.22); c0 *= mix(vec3(1.), vec3(.84,.83,.83), trod*.8); c0 *= mix(vec3(1.), vec3(.42,.47,.54), shady) * (1.-.20*mz.y) * (1.-.16*lane); c0 = mix(c0, c0*vec3(.52,.74,.98), near*.65);
      c0 = mix(c0, vec3(.022,.066,.098), step(distance(p,vec2(${f(LAKE.x)},${f(LAKE.z)})),${f(LAKE.r * 1.3)})*smoothstep(${f(LAKE.y)},${f(LAKE.y - 2.4)},w.y));   // 湖底
      // 陡坡露出岩石：縫裡和岩棚上還留著雪
      if (land.w > .02) { float side = smoothstep(.35,.65, abs(land.x)/(abs(land.x)+abs(land.y)+.001)); vec2 fa = vec2(p.x, w.y*1.1+p.y*.25), fb = vec2(p.y+31., w.y*1.1+p.x*.25); vec3 rk = mix(texture2D(tRock, fa/12.).xyz, texture2D(tRock, fb/12.).xyz, side), r2 = mix(texture2D(tRock, fa.yx/41.+.4).xyz, texture2D(tRock, fb.yx/41.+.4).xyz, side); float show = smoothstep(.34,.62, land.w*1.15 + (rk.z-.5)*.55 + (r2.z-.5)*.5); vec3 Nr = normalize(vec3(-land.x-(rk.x*2.-1.)*-1.1-(r2.x*2.-1.)*-.8, .8, -land.y-(rk.y*2.-1.)*-1.1-(r2.y*2.-1.)*-.8)); float Lr = max(dot(Nr,sun),0.);
        vec3 stone = mix(vec3(.030,.036,.046), vec3(.105,.118,.140), clamp(rk.z*.7+r2.z*.4,0.,1.)); stone *= mix(vec3(.9,1.1,1.5), vec3(1.15,1.25,1.4), OVER)*(.45+.35*Nr.y) + mix(vec3(2.4,2.1,1.7), vec3(1.1), OVER)*Lr; c0 = mix(c0, stone, show); }
      // 逆光時雪面的亮邊，和近處零星的冰晶閃光
      c0 += vec3(.9,.8,.66)*pow(max(dot(-V,sun),0.),5.)*.10*(1.-sh)*(1.-OVER); vec2 cell = p*26.; ivec2 id = ivec2(floor(cell)); float h1 = hsh(id), h2 = hsh(id+7919), h3 = hsh(id+104729); vec3 G = normalize(vec3(h1-.5,.55,h2-.5)); float dotp = 1.-smoothstep(.12,.42,length(fract(cell)-.5));
      c0 += vec3(1.,.97,.9)*step(.93,h3)*dotp*pow(max(dot(reflect(-V,G),sun),0.),60.)*2.2*(1.-smoothstep(.004,.016,px))*(1.-sh)*(1.-.8*OVER);
      gl_FragColor = vec4(haze(c0,n,-V),1.); ${out} }` });
  const mat = make(false), lid = make(true); { const s = new THREE.Mesh(lidShape(), lid); s.name = 'den_lid'; scene.add(s); }
  const geo = new THREE.InstancedBufferGeometry(), tiles = new THREE.InstancedBufferAttribute(new Float32Array(MAXN * 4), 4).setUsage(THREE.DynamicDrawUsage); { const pos = [], ix = [], W = GRID + 1; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) pos.push(i, 0, j); for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { const a = j * W + i; ix.push(a, a + W, a + W + 1, a, a + W + 1, a + 1); } geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('tile', tiles); geo.setIndex(ix); }
  const ground = new THREE.Mesh(geo, mat); ground.frustumCulled = false; ground.name = 'snow'; scene.add(ground);
  const spans = new Map(), span = (x, z, s) => { const k = `${x},${z},${s}`; let v = spans.get(k); if (!v) spans.set(k, v = heightSpan(x, z, s)); return v; }, frustum = new THREE.Frustum(), box = new THREE.Box3(), M4 = new THREE.Matrix4();
  // 樓層邊緣：一圈雪堤，外側往下是冰和鋼的斷面，看得出這是一塊浮空的圓盤
  const edge = new THREE.Mesh(new THREE.LatheGeometry([[R - 26, -1.4], [R - 17, 1.2], [R - 9, 3.6], [R - 3, 4.4], [R, 3.4], [R + 1, -6], [R - 2, -9], [R - 2, -30], [R + 3, -32], [R + 3, -46], [R - 14, -50], [R - 60, -72]].map(a => new THREE.Vector2(...a)), 256), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { sun: { value: SUN }, hz: HAZE }, vertexShader: `varying vec3 w, nn; void main(){ w = position; nn = normal; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: common + glsl + `varying vec3 w, nn; void main(){ vec3 d = w-cameraPosition; float n = length(d); vec3 V = -d/n, N = normalize(nn); if (dot(N,V)<0.) N = -N; float a = atan(w.z,w.x)*${f(R)}; vec3 g = nse(vec2(a/9.,w.y/3.)); float L = max(dot(normalize(N+vec3(g.y,0.,g.z)*.10),sun),0.);
      vec3 snowc = vec3(.72,.80,.90)*(vec3(.17,.29,.52)+vec3(1.00,.86,.70)*pow(L,1.35)*1.12), icec = mix(vec3(.10,.30,.52), vec3(.45,.68,.86), L+g.x*.5), steel = vec3(.085,.105,.135)*(1.+2.*L)*(1.-.5*step(.94,fract(a/24.)))*(1.+.3*g.x);
      vec3 c = mix(mix(steel, icec, smoothstep(-31.,-29.,w.y)), snowc, smoothstep(-5.,0.,w.y+g.x*4.)); gl_FragColor = vec4(haze(c,n,-V),1.); ${out} }` })); edge.frustumCulled = false; scene.add(edge);
  // up：從高空看整層時當成人在那麼高，格子就會自動變粗
  return { ground, update(c, cam, up = 0) { mat.uniforms.ctr.value.set(c.x, c.z, up); if (cam) { cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); } let n = 0;
    const visit = (x, z, s, l) => { const gap = (a, b) => Math.max(0, Math.abs(a - b) - s / 2); if (Math.hypot(gap(x, 0), gap(z, 0)) > R) return; if (cam) { const [lo, hi] = span(x, z, s); box.min.set(x - s / 2, lo, z - s / 2); box.max.set(x + s / 2, hi, z + s / 2); if (!frustum.intersectsBox(box)) return; }
      if (l && Math.hypot(gap(x, c.x), gap(z, c.z), up) < FAR[l - 1]) { const q = s / 4; for (const [i, j] of [[-q, -q], [q, -q], [-q, q], [q, q]]) visit(x + i, z + j, s / 2, l - 1); } else if (n < MAXN) tiles.setXYZW(n++, x - s / 2, z - s / 2, s / GRID, l); };
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) visit((i - 3.5) * ROOT, (j - 3.5) * ROOT, ROOT, TOP); geo.instanceCount = n; tiles.clearUpdateRanges(); tiles.addUpdateRange(0, n * 4); tiles.needsUpdate = true; } };
}

// ---- 鐵鍊：四根柱子圍一圈，再各拉一條到鎮上空的大鐵環。每條都自然下垂
const TIE = 238, HUB = 156, SAG = { side: 82, hub: 34 }, LINK = { len: 9, wide: 5.4, wire: .72 };
class Stadium extends THREE.Curve { getPoint(t, v = new THREE.Vector3()) { const b = LINK.wide / 2 - LINK.wire, a = LINK.len / 2 - LINK.wire - b, per = 4 * a + 2 * Math.PI * b; let s = (t % 1) * per; if (s < 2 * a) return v.set(b, s - a, 0); s -= 2 * a; if (s < Math.PI * b) return v.set(Math.cos(s / b) * b, a + Math.sin(s / b) * b, 0); s -= Math.PI * b; if (s < 2 * a) return v.set(-b, a - s, 0); s -= 2 * a; return v.set(-Math.cos(s / b) * b, -a - Math.sin(s / b) * b, 0); } }
// clear：鎮中心這個半徑內不畫，留給爐心模型自己的鐵圈和鐵鍊
export function addChains(scene, shape, size, clear = 0) {
  const W = t => { const pr = shape.profile; for (let i = 1; i < pr.length; i++) if (t <= pr[i][0]) return pr[i - 1][1] + (pr[i][1] - pr[i - 1][1]) * (t - pr[i - 1][0]) / (pr[i][0] - pr[i - 1][0]); return 0; };
  const v3 = (...a) => new THREE.Vector3(...a), pitch = LINK.len - 4 * LINK.wire, links = [], X = v3(), Y = v3(), Z = v3(), curves = [];
  // 冰柱在某高度的外框（世界座標），往外推一點讓鐵鍊貼著冰面
  const hoop = (p, y, tilt) => { const k = W((y - shape.foot) / shape.length), c = Math.cos(p.ry), n = Math.sin(p.ry); return shape.poly.map(([x, z]) => { const r = Math.hypot(x, z), e = (r * k + 1.2) / r; return v3(p.x + (x * c + z * n) * e, y + tilt * x / 30, p.z + (-x * n + z * c) * e); }); };
  const lay = (pts, closed, sway) => { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1])); const len = cum.at(-1), n = closed ? Math.round(len / pitch / 2) * 2 : Math.round(len / pitch), at = (s, o) => { let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; return o.lerpVectors(pts[i - 1], pts[i], (s - cum[i - 1]) / (cum[i] - cum[i - 1])); };
    for (let i = 0; i < n; i++) { const s = (i + .5) / n * len, c = at(s, v3()), a = at(Math.max(0, s - pitch / 2), v3()), b = at(Math.min(len, s + pitch / 2), v3()); Y.subVectors(b, a).normalize(); X.crossVectors(Y, Math.abs(Y.y) > .95 ? v3(1, 0, 0) : v3(0, 1, 0)).normalize(); Z.crossVectors(X, Y); const roll = (i % 2 ? Math.PI / 4 : -Math.PI / 4), x = X.clone().multiplyScalar(Math.cos(roll)).addScaledVector(Z, Math.sin(roll)), z = v3().crossVectors(x, Y); links.push({ m: new THREE.Matrix4().makeBasis(x, Y, z).setPosition(c), p: c, sw: sway ? Math.sin(Math.PI * (i + .5) / n) : 0 }); if (Math.hypot(c.x, c.z) < clear) links.pop(); } };
  const hang = (a, b, sag) => { const pts = []; for (let i = 0; i <= 160; i++) { const t = i / 160, q = v3().lerpVectors(a, b, t); q.y -= 4 * sag * t * (1 - t); pts.push(q); } curves.push({ a, b, sag, low: Math.min(...pts.map(q => q.y)) }); lay(pts, false, true); };
  const rad = W((TIE - shape.foot) / shape.length) * 31, tie = (p, tx, tz, y) => { const dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz); return v3(p.x + dx / l * rad, y, p.z + dz / l * rad); };
  for (const p of PILLARS) for (const [y, t] of [[TIE, 1.5], [TIE + 6.5, -1.2]]) { const h = hoop(p, y, t); h.push(h[0].clone()); lay(h, true, false); }
  PILLARS.forEach((p, i) => { const q = PILLARS[(i + 1) % 4]; hang(tie(p, q.x, q.z, TIE), tie(q, p.x, p.z, TIE), SAG.side); const l = Math.hypot(p.x, p.z); hang(tie(p, 0, 0, TIE + 6.5), v3(p.x / l * 15, HUB, p.z / l * 15), SAG.hub); });
  const mat = new THREE.ShaderMaterial({ uniforms: { sun: { value: SUN }, hz: HAZE, time: { value: 0 }, pxm: size.pxm }, vertexShader: `uniform float time, pxm; attribute float aSw; varying vec3 vW, vN; void main(){ mat4 M = instanceMatrix; vec3 o = M[3].xyz; vN = mat3(M)*normal; vec4 w = M*vec4(position,1.); w.xyz += vN*max(0., .6*distance(cameraPosition,o)/pxm-${f(LINK.wire)}); w.xyz += vec3(sin(time*.42+o.z*.004), .35*sin(time*.61+o.x*.005), cos(time*.37+o.x*.004))*2.2*aSw; vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: common + glsl + `varying vec3 vW, vN; void main(){ vec3 N = normalize(vN), d = vW-cameraPosition; float n = length(d); vec3 V = -d/n, R = reflect(-V,N); float g = nse(vW.xz*1.7+vW.y).x, L = max(dot(N,sun),0.);
      vec3 c = vec3(.060,.068,.080)*(1.+.7*g) + vec3(.20,.18,.15)*L + skyc(R)*.09 + vec3(1.,.85,.65)*pow(max(dot(R,sun),0.),22.)*.35; c = mix(c, vec3(.075,.042,.026)*(1.+1.5*L), smoothstep(.16,.40,nse(vW.xz*.6+vW.y*.8+3.).x)*.7);
      c = mix(c, vec3(.55,.66,.80)*(.55+.6*L), smoothstep(.45,.85,N.y+g*.7)*.85); gl_FragColor = vec4(haze(c,n,-V),1.); ${out} }` });
  // 近的鍊環用圓一點的模型，遠的用簡單的
  const path = new Stadium(), sets = [[20, 7], [10, 4]].map(([a, b]) => { const im = new THREE.InstancedMesh(new THREE.TubeGeometry(path, a, LINK.wire, b, true), mat, links.length); im.geometry.setAttribute('aSw', new THREE.InstancedBufferAttribute(new Float32Array(links.length), 1)); im.frustumCulled = false; scene.add(im); return im; });
  const hub = new THREE.InstancedMesh(new THREE.TorusGeometry(14, 1.5, 10, 64).rotateX(Math.PI / 2), mat, 1); hub.setMatrixAt(0, new THREE.Matrix4().setPosition(0, HUB, 0)); hub.geometry.setAttribute('aSw', new THREE.InstancedBufferAttribute(new Float32Array(1), 1)); hub.frustumCulled = false; if (!clear) scene.add(hub);
  const last = v3(1e9, 0, 0);
  return { curves, links: links.length, update(c, t) { mat.uniforms.time.value = t; if (last.distanceTo(c) < 15) return; last.copy(c); const n = [0, 0]; for (const l of links) { const k = l.p.distanceTo(c) < 190 ? 0 : 1, s = sets[k]; l.m.toArray(s.instanceMatrix.array, n[k] * 16); s.geometry.attributes.aSw.array[n[k]++] = l.sw; } sets.forEach((s, k) => { s.count = n[k]; s.visible = n[k] > 0; s.instanceMatrix.needsUpdate = s.geometry.attributes.aSw.needsUpdate = true; }); } };
}

// ---- 地圖：右上角小地圖，按 M 放大，放大時點一下就傳送過去
const withLake = v => { const c = v.getContext('2d'), k = v.width / 3328; c.fillStyle = '#9fc3d8'; c.beginPath(); for (let i = 0; i < 90; i++) { const a = i / 90 * 6.2832, r = LAKE.r * (1 + .10 * Math.sin(2 * a + .6) + .07 * Math.sin(3 * a + 2)); c.lineTo((LAKE.x + Math.cos(a) * r + 1664) * k, (LAKE.z + Math.sin(a) * r + 1664) * k); } c.fill(); c.fillStyle = '#1f4257'; for (let x = -450; x < 450; x += 4) for (let z = -450; z < 450; z += 4) if (iceAt(LAKE.x + x, LAKE.z + z) < 0) c.fillRect((LAKE.x + x + 1664) * k, (LAKE.z + z + 1664) * k, 4 * k + .5, 4 * k + .5); c.fillStyle = '#dbe6f0'; c.beginPath(); c.arc((PILLARS[3].x + 1664) * k, (PILLARS[3].z + 1664) * k, 92 * k, 0, 7); c.fill(); return v; };
// 地圖上的松林：林緣（f069_wild.json 的 forest.edge）東北側點上小樹點，避開刀柱腳
function withForest(cv) { const c = cv.getContext('2d'), k = cv.width / 3328, P = (x, z) => [(x + 1664) * k, (z + 1664) * k], area = new Path2D(); WILD.forest.edge.forEach(([x, z], i) => area[i ? 'lineTo' : 'moveTo'](...P(x, z))); area.lineTo(...P(1664, -1664)); area.closePath(); c.save(); c.fillStyle = 'rgba(62,88,92,.62)'; const q = Math.max(1.6, 13 * k); for (let i = 0; i < 9000; i++) { const a = Math.sin(i * 12.9898) * 43758.5453, b = Math.sin(i * 78.233) * 12543.123, x = -600 + (a - Math.floor(a)) * 2110, z = -1510 + (b - Math.floor(b)) * 1490; if (Math.hypot(x, z) > 1505 || Math.hypot(x - 870, z + 870) < 130 || !c.isPointInPath(area, ...P(x, z))) continue; const [u, v] = P(x, z); c.fillRect(u - q / 2, v - q / 2, q, q); } c.restore(); return cv; }
let base; export function drawMap(cv, p, yaw, big) { const s = cv.width, c = cv.getContext('2d'), k = s / (R * 2 + 160), X = x => s / 2 + x * k, u = s / (big ? 720 : 200); c.clearRect(0, 0, s, s); c.beginPath(); c.arc(s / 2, s / 2, R * k, 0, 7); c.save(); c.clip(); c.drawImage(base ??= withForest(withLake(relief())), s / 2 - 1664 * k, s / 2 - 1664 * k, 3328 * k, 3328 * k); c.restore(); c.lineWidth = 2.5 * u; c.strokeStyle = '#2c4a68'; c.stroke();
  c.strokeStyle = '#59636e'; c.lineWidth = 1.6 * u; c.setLineDash([4 * u, 2 * u]); c.beginPath(); PILLARS.forEach((a, i) => { const b = PILLARS[(i + 1) % 4]; c.moveTo(X(a.x), X(a.z)); c.lineTo(X(b.x), X(b.z)); c.moveTo(X(a.x), X(a.z)); c.lineTo(X(0), X(0)); }); c.stroke(); c.setLineDash([]);
  // 迷宮裡走近過的地標：方塊石碑、三角石像、菱形冰晶
  for (const m of MAZE.marks) if (MAZE.found.has(m.name)) { const q = (big ? 5.5 : 5) * u, a = X(m.x), b = X(m.z); c.beginPath(); if (m.kind === 'stele') c.rect(a - q * .7, b - q, q * 1.4, q * 2); else if (m.kind === 'statue') { c.moveTo(a, b - q * 1.2); c.lineTo(a + q, b + q); c.lineTo(a - q, b + q); } else { c.moveTo(a, b - q * 1.3); c.lineTo(a + q, b); c.lineTo(a, b + q * 1.3); c.lineTo(a - q, b); } c.closePath(); c.fillStyle = m.kind === 'crystal' ? '#5fc4f0' : m.kind === 'statue' ? '#5b6470' : '#2f3741'; c.fill(); c.lineWidth = 1.4 * u; c.strokeStyle = '#fff'; c.stroke(); }
  c.textAlign = 'center'; c.font = `${(big ? 15 : 11) * u}px "Microsoft JhengHei",sans-serif`; for (const a of [...PILLARS, ...SITES]) { const col = PILLARS.includes(a); c.beginPath(); c.arc(X(a.x), X(a.z), (col ? 7 : 4) * u, 0, 7); c.fillStyle = col ? '#3f9fd8' : '#b0622e'; c.fill(); c.lineWidth = 1.2 * u; c.strokeStyle = '#fff'; c.stroke(); const y = X(a.z) + (a.z >= 0 ? (big ? 24 : 19) : -11) * u; c.lineWidth = 3 * u; c.strokeStyle = '#e6eef6'; c.strokeText(a.name, X(a.x), y); c.fillStyle = '#12304f'; c.fillText(a.name, X(a.x), y); }
  if (big) { c.fillText('北', s / 2, 18 * u); c.fillText('直徑 3.2 公里', s / 2, s - 46 * u); }
  c.save(); c.translate(X(p.x), X(p.z)); c.rotate(-yaw); c.beginPath(); c.moveTo(0, -8 * u); c.lineTo(5 * u, 6 * u); c.lineTo(0, 3 * u); c.lineTo(-5 * u, 6 * u); c.closePath(); c.fillStyle = '#d8322a'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = u; c.stroke(); c.restore(); }
export const mapToWorld = (cv, ev) => { const b = cv.getBoundingClientRect(), k = (R * 2 + 160) / b.width; return [(ev.clientX - b.left - b.width / 2) * k, (ev.clientY - b.top - b.height / 2) * k]; };
