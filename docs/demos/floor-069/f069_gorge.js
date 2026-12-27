// Floor 069 · MIT · AI-assisted · @luckystar7810
// 冰裂谷：通往槍柱唯一的路。谷底和台地在高度圖裡（terrain.py），這裡做兩側的冰壁、壁上的長槍，和「不能穿牆、不能從崖邊掉下去」。
import * as THREE from 'three';
import { SUN, HAZE, common, out } from './ice_burst.js';
import { WILD, GORGE, heightAt } from './f069_terrain.js';
import { addArms, KINDS, seeded } from './f069_ice_arms.js';
// 外框重新取點：每 1.8 公尺一點，out 是朝谷外的方向，H 是那裡的崖高
const [px, pz] = WILD.pillars[1], LIP = 11, W = (() => { const P = GORGE.poly, q = [], cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); let k = 1; for (let s = 0; s < cum.at(-1); s += 1.8) { while (cum[k] < s) k++; const t = (s - cum[k - 1]) / (cum[k] - cum[k - 1]); q.push({ s, x: P[k - 1][0] + (P[k][0] - P[k - 1][0]) * t, z: P[k - 1][1] + (P[k][1] - P[k - 1][1]) * t }); }
  let area = 0; q.forEach((a, i) => { const b = q[(i + 1) % q.length]; area += a.x * b.z - b.x * a.z; }); const sg = area > 0 ? 1 : -1;
  q.forEach((a, i) => { const b = q[Math.max(0, i - 2)], c = q[Math.min(q.length - 1, i + 2)], l = Math.hypot(c.x - b.x, c.z - b.z); a.nx = sg * (c.z - b.z) / l; a.nz = -sg * (c.x - b.x) / l; a.lo = heightAt(a.x - a.nx * 2, a.z - a.nz * 2); a.hi = heightAt(a.x + a.nx * LIP, a.z + a.nz * LIP); a.H = Math.max(0, a.hi - a.lo); }); return q; })();
const box = W.reduce((b, a) => [Math.min(b[0], a.x), Math.max(b[1], a.x), Math.min(b[2], a.z), Math.max(b[3], a.z)], [1e9, -1e9, 1e9, -1e9]);
/** 離冰壁多遠：d 負的是在谷裡，正的是在崖上；a 是最近的那一點。離得遠就回傳 null。 */
export function wallAt(x, z) { if (x < box[0] - 20 || x > box[1] + 20 || z < box[2] - 20 || z > box[3] + 20) return null; let best = 1e9, a = null; for (const w of W) { const d = (w.x - x) ** 2 + (w.z - z) ** 2; if (d < best) { best = d; a = w; } } return best > 900 ? null : { a, d: (x - a.x) * a.nx + (z - a.z) * a.nz }; }
/** 把 p 擋在冰壁外；r 是身體半徑。 */
export function gorgePush(p, r = .6) { const w = wallAt(p.x, p.z); if (!w || w.a.H < 2.2) return; const { a, d } = w, keep = LIP * Math.min(1, a.H / 12), in_ = r + .9; let to = null; if (d < keep * .5) { if (d > -in_) to = -in_; } else if (d < keep) to = keep; if (to !== null) { p.x += a.nx * (to - d); p.z += a.nz * (to - d); } }
/** 鏡頭會不會在冰壁裡。 */
export const inWall = v => { const w = wallAt(v.x, v.z); return !!w && w.a.H > 2.2 && w.d > -.9 && w.d < LIP && v.y < w.a.hi + .3; };
export async function addGorge(scene) {
  const rnd = seeded(870), cols = [], ROW = 15, h1 = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }, pos = [], ix = [], info = [];
  // 冰壁：直的裂面一塊一塊錯開，上半往谷裡傾，頂端往外接到台地的雪
  W.forEach((a, i) => { const k = Math.min(1, a.H / 12), slab = Math.floor(a.s / 5.4 + h1(Math.floor(a.s / 13), 3) * .8); for (let j = 0; j <= ROW + 2; j++) { const t = Math.min(1, j / ROW), shelf = h1(slab, Math.floor(t * 3.2 + h1(slab, 9))), o = j <= ROW ? k * ((shelf - .5) * 2.3 + (h1(i, j) - .5) * .7 - 1.3 * Math.sin(t * Math.PI * .8) + (t > .9 ? .5 : 0)) : [LIP * k + .5, LIP * k + 5][j - ROW - 1], y = j <= ROW ? a.lo - 1.6 + (a.hi - a.lo + 1.6) * t + (j && j < ROW ? (h1(i + 9, j) - .5) * .9 : 0) : [a.hi + .12 * k, a.hi - 2.2][j - ROW - 1]; pos.push(a.x + a.nx * o, y, a.z + a.nz * o); info.push(t, a.H); } });
  const n = ROW + 3; for (let i = 0; i + 1 < W.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j, b = a + n; if (Math.max(W[i].H, W[i + 1].H) < .8) continue; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aI', new THREE.Float32BufferAttribute(info, 2)); g.setIndex(ix); g.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { sun: { value: SUN }, hz: HAZE }, vertexShader: `attribute vec2 aI; varying vec2 i; varying vec3 w; void main(){ i = aI; w = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: common + `varying vec2 i; varying vec3 w; float hs(vec3 p){ p = fract(p*.3183+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float ns(vec3 p){ vec3 a = floor(p), f = p-a; f = f*f*(3.-2.*f); return mix(mix(mix(hs(a),hs(a+vec3(1,0,0)),f.x),mix(hs(a+vec3(0,1,0)),hs(a+vec3(1,1,0)),f.x),f.y),mix(mix(hs(a+vec3(0,0,1)),hs(a+vec3(1,0,1)),f.x),mix(hs(a+vec3(0,1,1)),hs(a+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){ vec3 d = w-cameraPosition; float n = length(d); vec3 V = -d/n, N = normalize(cross(dFdx(w),dFdy(w))); if (dot(N,V)<0.) N = -N; float near = 1.-smoothstep(25.,90.,n);
        vec3 q = w*vec3(.55,.13,.55); float a = ns(q), b = ns(w*vec3(2.1,.7,2.1)+7.), e = ns(w*6.+3.); N = normalize(N + near*.35*vec3(b-.5,(e-.5)*.6,a-.5));
        float L = max(dot(N,sun),0.), F = pow(1.-max(dot(N,V),0.),4.), open = mix(.38,1.,smoothstep(0.,1.,i.x));
        // 越往下越深藍；一層層的是歷年的雪壓成的冰
        float lay = ns(vec3(w.y*1.3+a*2.2, 3., w.x*.03)), vein = 1.-smoothstep(.0,.045,abs(ns(w*vec3(.33,.10,.33)+21.)-.5));
        vec3 c = mix(vec3(.045,.150,.255), vec3(.225,.400,.520), smoothstep(-.1,1.,i.x*.75+a*.45)); c = mix(c, vec3(.34,.47,.57), smoothstep(.55,.78,lay)*.42); c = mix(c, vec3(.52,.66,.76), vein*.55); c *= (.62+.45*N.y+.55*L)*open*(.86+.28*b); c = mix(c, skyc(reflect(-V,N))*open, .10+.5*F);
        float snow = smoothstep(.45,.72,N.y+(b-.5)*.35)*step(.01,i.x); snow = max(snow, smoothstep(.90,.99,i.x+(a-.5)*.10)); c = mix(c, vec3(.40,.455,.53)*(.66+.26*N.y+.2*L)*mix(.55,1.,smoothstep(.2,1.,i.x)), snow);
        gl_FragColor = vec4(haze(c,n,-V),1.); ${out} }` });
  const wall = new THREE.Mesh(g, mat); wall.name = 'gorge'; scene.add(wall);
  // 插在冰壁和谷底的長槍，槍尖大多朝著柱子
  const list = [], X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), put = (x, y, z, d, s = 1) => { Y.set(...d).normalize(); X.set(rnd() - .5, rnd() - .5, rnd() - .5).cross(Y).normalize(); Z.crossVectors(X, Y); list.push({ name: 'spear_' + KINDS.spear[rnd() * KINDS.spear.length | 0], m: new THREE.Matrix4().makeBasis(X, Y, Z).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z) }); };
  for (const a of W) { if (a.H < 9) continue; const canyon = Math.hypot(a.x - px, a.z - pz) > WILD.gorge.bowl + 6; if (rnd() < (canyon ? .42 : .16)) { const t = .05 + rnd() ** 1.8 * .55; put(a.x + a.nx * .1, a.lo + a.H * t, a.z + a.nz * .1, [-a.nx + (rnd() - .5) * .9, .15 + rnd() * .9, -a.nz + (rnd() - .5) * .9]); } if (rnd() < (canyon ? .20 : .10)) { const e = 1.6 + rnd() * 1.4, x = a.x - a.nx * e, z = a.z - a.nz * e; put(x, heightAt(x, z) - .3, z, [(rnd() - .5) * 1.1, 1, (rnd() - .5) * 1.1]); } }
  const arms = await addArms(scene, list), c = [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2];
  return { line: GORGE.line, spears: list.length, update(p) { arms.visible = Math.hypot(p.x - c[0], p.z - c[1]) < 560; } };
}
