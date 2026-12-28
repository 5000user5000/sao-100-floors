// 第 61 层：圣米歇尔山修道院（2026-12-23 用户「我要把这个城堡打造超精细有电影质感 100%复刻外观 一看就震叹的那种 山也是」）
//   abbeykit.js＝搭墙、窗、扶壁、尖塔的工具；abbeyparts.js＝每一栋（照 1877 年平面图）；abbeybase.js＝山脚的挡土墙、台阶、门楼、岩石；abbeymat.js＝材质
//   两套：远看一整份（画 1 次、约 2 万面）、近看分 8 块（走近哪块就慢慢淡成精细版，不会突然跳）
import * as THREE from 'three';
import { makeKit } from './abbeykit.js';
import { PARTS } from './abbeyparts.js';
import { base, toWorld, treeAt, GATE, AVOID, abbeyLamps, lampPose } from './abbeybase.js';
import { MT, MT_TREES } from './mountain.js';
import { buildAbbeyMat } from './abbeymat.js';
import { GU, bakeCastleGreen, greenInfo, greenDepth, boardGLSL, scrub } from './castlegreen.js';
import { ABBEY, CASTLE, PHI_A, castleLocal, abbeyDist } from './layout.js';

// ---------- 天光表：把修道院分成一格一格（横 1.2 米、高 4.5 米），每格先算好「往上看得到多少天」----------
//   做法：远看那一份从上往下压成一张高度图（加上地面），每格往八个方向看过去，最高的东西挡到多高。只在开场算一次
//   存〔平均、往东、往上、往南〕四个数；材质那边照墙面朝向合起来用（abbeymat.js 的 abSkyVis）
function skyVolume(geo, ground) {
  const p = geo.attributes.position.array, am = geo.attributes.aAM.array, ix = geo.index.array, bb = geo.boundingBox, C = 1.2, LY = 4.5, y0 = 66, NY = 30, pad = 14;
  const x0 = bb.min.x - pad, z0 = bb.min.z - pad, NX = Math.ceil((bb.max.x - bb.min.x + 2 * pad) / C), NZ = Math.ceil((bb.max.z - bb.min.z + 2 * pad) / C), H = new Float32Array(NX * NZ);
  if (ground) {   // 地面每 5 格取一次，中间内插
    const S = 5, gx = Math.ceil(NX / S) + 2, gz = Math.ceil(NZ / S) + 2, g = new Float32Array(gx * gz);
    for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) { const [wx, wz] = toWorld(x0 + i * S * C, z0 + j * S * C); g[j * gx + i] = ground(wx, wz); }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const u = (i + 0.5) / S, v = (j + 0.5) / S, a = u | 0, c = v | 0, s = u - a, t = v - c, k = c * gx + a; H[j * NX + i] = (g[k] * (1 - s) + g[k + 1] * s) * (1 - t) + (g[k + gx] * (1 - s) + g[k + gx + 1] * s) * t; }
  }
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3; if (am[ix[t] * 4] >= 15) continue;   // 树叶不算
    const ax = (p[a] - x0) / C - 0.5, az = (p[a + 2] - z0) / C - 0.5, bx = (p[b] - x0) / C - 0.5, bz = (p[b + 2] - z0) / C - 0.5, cx = (p[c] - x0) / C - 0.5, cz = (p[c + 2] - z0) / C - 0.5, D = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(D) < 1e-6) continue;
    const i0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), i1 = Math.min(NX - 1, Math.floor(Math.max(ax, bx, cx))), j0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), j1 = Math.min(NZ - 1, Math.floor(Math.max(az, bz, cz)));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const u = ((i - ax) * (cz - az) - (cx - ax) * (j - az)) / D, v = ((bx - ax) * (j - az) - (i - ax) * (bz - az)) / D; if (u < 0 || v < 0 || u + v > 1) continue;
      const y = p[a + 1] + (p[b + 1] - p[a + 1]) * u + (p[c + 1] - p[a + 1]) * v, k = j * NX + i; if (y > H[k]) H[k] = y;
    }
  }
  const DIR = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]), ST = [1, 2, 3, 4.5, 7, 11, 18, 28], NC = NX * NZ, F = new Float32Array(NC * NY * 4), hs = new Float32Array(8), ds = ST.map((s) => s * C), bad = new Uint8Array(NC * NY);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const h0 = H[j * NX + i];
    for (const [dx, dz] of DIR) {
      let top = 0;
      for (let s = 0; s < 8; s++) { const a = Math.min(NX - 1, Math.max(0, Math.round(i + dx * ST[s]))), c = Math.min(NZ - 1, Math.max(0, Math.round(j + dz * ST[s]))); hs[s] = H[c * NX + a]; if (hs[s] > top) top = hs[s]; }
      for (let k = Math.max(0, Math.ceil((h0 - 1 - y0) / LY - 0.5)); k < NY; k++) {
        const y = y0 + (k + 0.5) * LY; let m = 0;
        if (top <= y) { const o = (k * NC + j * NX + i) * 4; F[o] += 0.125; F[o + 1] += dx / 4; F[o + 2] += 0.125; F[o + 3] += dz / 4; continue; }
        for (let s = 0; s < 8; s++) { const q = (hs[s] - y) / ds[s]; if (q > m) m = q; }
        const sn = m / Math.sqrt(1 + m * m), cs = 1 / Math.sqrt(1 + m * m), th = Math.atan(m), hz = 1 - (th / 2 + sn * cs / 2) / (Math.PI / 4), o = (k * NC + j * NX + i) * 4;
        F[o] += (1 - sn) / 8; F[o + 1] += dx * hz / 4; F[o + 2] += cs * cs / 8; F[o + 3] += dz * hz / 4;
      }
    }
    for (let k = 0; k < NY; k++) if (y0 + (k + 0.5) * LY < h0 - 1) bad[k * NC + j * NX + i] = 1;
  }
  // 房子里面的格子没有意义：拿外面隔壁格的数补上（四圈），不然墙面取样会沾到黑的
  for (let r = 0; r < 4; r++) {
    const add = [];
    for (let k = 0; k < NY; k++) for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) {
      const o = k * NC + j * NX + i; if (!bad[o]) continue; let n = 0, a = 0, b = 0, c = 0, d = 0;
      for (const q of [o - 1, o + 1, o - NX, o + NX]) if (!bad[q]) { n++; a += F[q * 4]; b += F[q * 4 + 1]; c += F[q * 4 + 2]; d += F[q * 4 + 3]; }
      if (n) add.push(o, a / n, b / n, c / n, d / n);
    }
    for (let q = 0; q < add.length; q += 5) { const o = add[q]; bad[o] = 0; for (let k = 0; k < 4; k++) F[o * 4 + k] = add[q + 1 + k]; }
  }
  const B = new Uint8Array(NC * NY * 4); for (let o = 0; o < NC * NY; o++) { B[o * 4] = F[o * 4] * 255; B[o * 4 + 1] = (F[o * 4 + 1] * 0.5 + 0.5) * 255; B[o * 4 + 2] = F[o * 4 + 2] * 255; B[o * 4 + 3] = (F[o * 4 + 3] * 0.5 + 0.5) * 255; }
  const tex = new THREE.Data3DTexture(B, NX, NZ, NY); tex.format = THREE.RGBAFormat; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; tex.onUpdate = () => { tex.image.data = null; tex.onUpdate = null; };
  return { tex, org: [x0, y0, z0], size: [NX * C, NY * LY, NZ * C], dim: [NX, NZ, NY] };
}

// ---------- 自己的太阳影子：太阳方向的正交镜头框住整座修道院，画一次深度；太阳方向变了才重画 ----------
//   全局影子（map.js 的 SHADOW）只盖镜头前面一块，从主街、湖上看过来城堡身上没有影子，所以自己留一张。画的只有远看那一整份（2 万多面；近看版搭完以后换成近看那 8 块，约 18 万面，见下面的 use）
function sunShadow(scene, mesh, SH) {
  const N = 2048, sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2), dir = new THREE.Vector3(), was = new THREE.Vector3(), c = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), bb = mesh.geometry.boundingBox;
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tGA: GU.tGA }, vertexShader: `attribute vec2 aAU; attribute vec4 aAM; attribute vec2 aAV; varying vec2 vU; varying float vC; void main() { vU = aAU; vC = aAM.x; vec3 transformed = position; ${boardGLSL('view')} gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0); }`,
    fragmentShader: `uniform sampler2D tGA; varying vec2 vU; varying float vC; void main() { if (vC > 14.5 && texture2D(tGA, vU / ${ABBEY.K.toFixed(3)} * vec2(1.0, 0.5)).a < 0.45) discard; gl_FragColor = vec4(1.0); }` });   // 树叶照叶子的形状镂空
  const m = new THREE.Mesh(mesh.geometry, mat); m.matrixAutoUpdate = false; m.matrix.copy(mesh.matrixWorld); m.frustumCulled = false; sc.add(m);
  const dt = new THREE.DepthTexture(N, N, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter;
  const rt = new THREE.WebGLRenderTarget(N, N, { format: THREE.RedFormat, depthTexture: dt, generateMipmaps: false }); let ren = null, sun = null, draws = 0;
  mesh.onBeforeRender = (r) => { ren = r; };   // 借画面用的那个 renderer
  return {
    // 影子改用近看版来画（一个太阳方向只画一次）：窗洞真的凹进去，洞里才有拱形的影子；用远看版的平墙画的话，凹面会被平墙挡住
    use(list) { sc.remove(m); for (const g of list) { const q = new THREE.Mesh(g, mat); q.matrixAutoUpdate = false; q.matrix.copy(mesh.matrixWorld); q.frustumCulled = false; sc.add(q); } draws = 0; },
    update() {
      if (!ren) return; if (!sun) { sun = scene.children.find((o) => o.isDirectionalLight); if (!sun) return; }
      dir.copy(sun.position).sub(sun.target.position).normalize(); if (draws && dir.distanceToSquared(was) < 1e-7) return; was.copy(dir);
      bb.getCenter(c).applyMatrix4(mesh.matrixWorld); cam.up.copy(up); cam.position.copy(c).addScaledVector(dir, 400); cam.lookAt(c); cam.updateMatrixWorld(true);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 1e9, f = -1e9;
      for (let i = 0; i < 8; i++) { v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(mesh.matrixWorld).applyMatrix4(cam.matrixWorldInverse); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); n = Math.min(n, -v.z); f = Math.max(f, -v.z); }
      const w = Math.max(x1 - x0, y1 - y0) + 4, mx = (x0 + x1) / 2, my = (y0 + y1) / 2; Object.assign(cam, { left: mx - w / 2, right: mx + w / 2, top: my + w / 2, bottom: my - w / 2, near: n - 4, far: f + 4 }); cam.updateProjectionMatrix();
      const t0 = ren.getRenderTarget(), ac = ren.autoClear, bg = ren.shadowMap.needsUpdate; ren.autoClear = true; ren.shadowMap.needsUpdate = false; ren.setRenderTarget(rt); ren.render(sc, cam); ren.setRenderTarget(t0); ren.autoClear = ac; ren.shadowMap.needsUpdate = bg;
      SH.uShM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      SH.uShT.value = dt; SH.uShK.value = 1 / w; SH.uShB.value = 0.22 / (f - n + 8); SH.uShOn.value = 1; draws++;
    },
    probe: () => ({ draws, on: SH.uShOn.value, texel: 1 / SH.uShK.value / N, dir: was.toArray().map((q) => +q.toFixed(3)) }),
  };
}

// 提早编译（2026-12-24）：修道院的着色器最大（一支要编好几秒）。一开始就用假的数值、假的三角面先送去编，等真的建好时直接用同一支
//   🔴 K、center、northAxis、top 要跟下面真的那次一样（着色器文字里有这些数字）
export function earlyAbbey({ TK }) {
  const { K, Y } = ABBEY, ax = Math.cos(PHI_A), az = Math.sin(PHI_A), AM = buildAbbeyMat({ TK, K, center: [CASTLE.x, CASTLE.z], northAxis: [-ax, -az], top: Y + K * 33.5, dry: true }), G = new THREE.Group();
  for (const kind of ['far', 'near']) { const g = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['normal', 3], ['aAU', 2], ['aAM', 4], ['aAV', 2], ['aRO', 4], ...(kind === 'far' ? [['aAS', 1]] : [])]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * k), k)); const m = new THREE.Mesh(g, AM.make(kind)); m.receiveShadow = true; G.add(m); }
  return G;
}
export function buildAbbey({ scene, TK, uLitC, U: shared, NIGHT, LAMP_WARM, groundY, landY = groundY, hz, gateY, cityTrees = [] }) {   // landY＝画出来的山真的多高（三角面），种树用
  for (const t of cityTrees) { if (t.gone || Math.hypot(t.x - CASTLE.x, t.z - CASTLE.z) > 170) continue; const [f, s] = castleLocal(t.x, t.z); AVOID.push([-s, f, t.s]); }   // 城里原来的树：城堡脚下的树别种进它里面
  if (gateY) GATE.y = gateY;   // 门前平台多高（terrace.js 算出来的）
  const { K, Y, e0, z0 } = ABBEY, ax = Math.cos(PHI_A), az = Math.sin(PHI_A), G = new THREE.Group(), T = [-K * e0, Y, z0];
  G.position.set(CASTLE.x, 0, CASTLE.z); G.rotation.y = Math.atan2(ax, az); G.updateMatrixWorld(true); scene.add(G);   // 自己的 +z＝往主街（南）、+x＝东
  const AM = buildAbbeyMat({ TK, K, center: [CASTLE.x, CASTLE.z], northAxis: [-ax, -az], top: Y + K * 33.5, uLitC, shared, hz }), FN = [...PARTS, base], sec = [];
  const kf = makeKit(1); FN.forEach((f, i) => { kf.mark(i); f(kf); });
  const farMat = AM.make('far'), far = new THREE.Mesh(kf.geometry(K, T), farMat); far.castShadow = far.receiveShadow = true; far.customDepthMaterial = greenDepth(K); G.add(far); far.updateMatrixWorld(true);
  const tS = performance.now(), SKY = skyVolume(far.geometry, groundY); AM.SH.uAoT.value = SKY.tex; AM.SH.uAoO.value.set(...SKY.org); AM.SH.uAoS.value.set(...SKY.size); const skyMs = Math.round(performance.now() - tS), SUNSH = sunShadow(scene, far, AM.SH);
  // ---------- 山上的树和灌木（位置是烤山时挑好的）：分四块，看不到的那块不画；离城堡 95 米内的几十棵是真叶子版，其余是远看版 ----------
  const woods = [];
  if (groundY) for (const q of [0, 1, 2, 3]) {
    const k = makeKit(1); let n = 0; k.WOODS = true;
    for (let i = 0; i < MT_TREES.length; i += 6) {
      const x = MT.x0 + MT_TREES[i] / 10, z = MT.z0 + MT_TREES[i + 1] / 10, side = (x > CASTLE.x ? 1 : 0) + (z < -905 ? 2 : 0); if (side !== q) continue;
      const kind = ['bush', 'pine', 'oak'][MT_TREES[i + 4]], s = MT_TREES[i + 2] / 255; k.FAR = abbeyDist(x, z) > 95; treeAt(k, x, z, landY(x, z) - 0.9, kind === 'bush' ? 1.1 + 1.5 * s : kind === 'pine' ? 1.7 + 2.3 * s : 1.7 + 1.5 * s, (MT_TREES[i + 3] / 255) * 0.55, MT_TREES[i + 5] + i, kind); n++;
      for (let j = 0, m2 = kind === 'bush' ? 6 : 4; j < m2; j++) {   // 旁边再长几丛矮的，树冠互相挤着；太陡的石壁不长
        const h = (e) => { const v = Math.sin((i + j * 0.37) * 12.9898 + e * 78.233) * 43758.5453; return v - Math.floor(v); }, a = h(1) * 6.2832, d = 1.6 + 5.5 * h(2), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, y = landY(px, pz), sl = Math.hypot(groundY(px + 1.5, pz) - groundY(px - 1.5, pz), groundY(px, pz + 1.5) - groundY(px, pz - 1.5)) / 3; if (sl > 1.25 || abbeyDist(px, pz) < 27) continue;
        const [f, sd] = castleLocal(px, pz), r = 0.55 + 1.15 * h(3) ** 1.6; scrub(k, [(-sd) / K + e0, (y - (0.15 + 0.45 * Math.min(1, sl)) * r - Y) / K, (f - z0) / K], r / K, 0.1 + 0.55 * h(4), i + j * 31);
      }
    }
    if (n) { const m = new THREE.Mesh(k.geometry(K, T), AM.make('near')); m.receiveShadow = true; G.add(m); woods.push([n, k.tris()]); }
  }
  const wins = [];
  FN.forEach((f, i) => {
    const k = makeKit(0); f(k); const g = k.geometry(K, T), mat = AM.make('near', i), m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.visible = false; G.add(m);
    const c = g.boundingSphere.center.clone().applyMatrix4(G.matrixWorld), bx = g.boundingBox.clone(); sec.push({ name: f.name, m, mat, c, bx, k: 0, want: 0, tris: k.tris() });
    for (const [p, s, a] of k.wins) { const [wx, wz] = toWorld(p[0] * K + T[0], p[2] * K + T[2]); wins.push([wx, p[1] * K + Y, wz, Math.min(2.4, 0.7 + 0.42 * s * K), '#FFC27A']); void a; }
  });
  SUNSH.use(sec.map((q) => q.m.geometry));
  // ---------- 旗子：大门两座塔各挂一面长旗，塔顶、圆堡上插三角旗；会飘（跟街上灯柱的旗同一个样子：深蓝底金边、金色尖塔）----------
  const UT = { value: 0 }, flags = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d'), gold = '#D9A93F';
    c.fillStyle = '#16264F'; c.fillRect(0, 0, 512, 512); c.fillStyle = gold;
    c.fillRect(0, 0, 256, 14); c.fillRect(8, 0, 9, 512); c.fillRect(239, 0, 9, 512); c.fillRect(8, 470, 240, 9);
    const sp = (x, y, w, h) => { c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w, y - h * 0.4); c.lineTo(x, y - h); c.lineTo(x + w, y - h * 0.4); c.lineTo(x + w, y); c.fill(); };
    c.save(); c.scale(1, 0.32); c.lineWidth = 9; c.strokeStyle = gold; c.beginPath(); c.arc(128, 560, 88, 0, 7); c.stroke(); sp(128, 610, 15, 120); sp(90, 610, 12, 82); sp(166, 610, 12, 82); for (let k = 0; k < 3; k++) { c.beginPath(); for (let x = 62; x <= 194; x += 6) c.lineTo(x, 690 + k * 40 + 9 * Math.sin(x * 0.12 + k)); c.stroke(); } c.restore();
    c.fillStyle = '#8E1F2B'; c.fillRect(256, 0, 256, 256); c.fillStyle = gold; c.fillRect(256, 244, 256, 24); c.fillStyle = '#16264F'; c.fillRect(256, 268, 256, 244); c.fillStyle = 'rgba(0,0,0,0.06)'; for (let y = 0; y < 512; y += 3) c.fillRect(0, y, 512, 1);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const p = [], n = [], uv = [], ix = [], grid = (nu, nv, at, uvAt, nr) => { const i0 = p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...at(i / nu, j / nv)); n.push(...nr); uv.push(...uvAt(i / nu, j / nv)); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i0 + j * (nu + 1) + i; ix.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } };
    for (const s of [1, -1]) grid(4, 12, (u, v) => [s * 8.4 + (u - 0.5) * 2.2, 97.2 - v * 8.6 + (v > 0.99 ? Math.abs(u - 0.5) * -1.6 + 0.8 : 0), 53 + 4.42 + 0.1 * Math.sin(v * 5 + s)], (u, v) => [u * 0.5, 1 - v], [0, 0, 1]);
    for (const [x, f, y] of [[8.4, 53, 103.4], [-8.4, 53, 103.4], [80, 44, 107.6], [-81, 43, 97.8]]) { grid(10, 2, (u, v) => [x + 0.06 + u * 3.4, y + 3.3 - 0.55 * v * 2 * (1 - 0.8 * u) - 0.5 * u, f], (u, v) => [0.5 + u * 0.5, 1 - v], [0, 0, 1]); for (const [dx, dz] of [[0.07, 0], [0, 0.07]]) grid(1, 1, (u, v) => [x + dx * (u * 2 - 1), y - 1.5 + v * 5, f + dz * (u * 2 - 1)], () => [0.75, 0.499], [dz ? 1 : 0, 0, dx ? 1 : 0]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#FFB868', emissiveIntensity: 0, roughness: 0.9, side: THREE.DoubleSide });   // 夜里城墙的灯也照到旗子
    mat.onBeforeCompile = (sh) => { sh.uniforms.uT = UT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
  { float f = clamp((uv.x - 0.5) * 2.0, 0.0, 1.0); if (uv.x > 0.501) transformed.z += (sin(uT * 4.6 - f * 7.5 + position.x) * 0.3 + sin(uT * 7.3 - f * 12.0) * 0.1) * f; else transformed.z += (0.5 + 0.5 * sin(uT * 1.25 + position.x + uv.y * 2.5)) * 0.22 * (1.0 - uv.y); }`); };
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; G.add(m); return m;
  })();
  // 夜里的灯：门洞、门楼两边、大台阶一路
  const lamp = (x, f, y, r, how) => { const [wx, wz] = toWorld(x, f), [a, s] = lampPose(x, f, how), [qx, qz] = toWorld(x + Math.cos(a), f + Math.sin(a)); NIGHT.halos.push([wx, y, wz, r, LAMP_WARM, { k: 'abbey', s: s * K, yaw: Math.atan2(qz - wz, qx - wx) }]); };
  if (NIGHT) for (const [x, f, y, r, how] of abbeyLamps()) lamp(x, f, y, r, how);   // 灯笼本身在 abbeybase.js 的 lamps()

  // ---------- 走近换精细版：每块自己淡入淡出（点阵互补，见 props.js 的 fadeGLSL）----------
  const NEAR = [200, 260, 170, 300, 240, 170, 240, 95], FADE = 0.9, v = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0), inv = G.matrixWorld.clone().invert();
  let force = null, t0 = 0;
  function update(cam, now) {
    SUNSH.update(); UT.value = GU.uGT.value = now % 1000; flags.material.emissiveIntensity = 0.75 * AM.U.uCFlood.value; const dt = Math.min(0.1, Math.max(0, now - t0)); t0 = now; const jump = cam.position.distanceTo(last) > 45; last.copy(cam.position); v.copy(cam.position).applyMatrix4(inv);
    sec.forEach((s, i) => {
      const d = s.bx.distanceToPoint(v), D = NEAR[i]; s.want = force !== null ? force : d < (s.want ? D * 1.12 : D) ? 1 : 0;
      s.k = jump || force !== null ? s.want : Math.min(1, Math.max(0, s.k + (s.want ? dt : -dt) / FADE));
      s.mat.userData.uFd.value = s.k; farMat.userData.uSec.value[i] = s.k <= 0 ? 1 : 2 + s.k; s.m.visible = s.k > 0;
    });
  }
  const spireTop = Y + K * 78.4;
  return {
    green: (renderer, FL, half) => bakeCastleGreen(renderer, FL, { half }),   // 开场拍叶球、尖树的照片（要等 dress.js 把叶子大合图拍好）
    G, wins, U: AM.U, ready: AM.ready, textures: AM.textures(), update, spireTop, far, sec,
    probe: () => ({ green: greenInfo, sky: [skyMs, ...SKY.dim], sun: SUNSH.probe(), farTris: kf.tris(), nearTris: sec.map((s) => [s.name, s.tris]), near: sec.map((s) => +s.k.toFixed(2)), wins: wins.length, woods, flags: flags.geometry.index.count / 3, ok: [farMat, ...sec.map((s) => s.mat)].map((m) => !!m.userData.ok), spireTop, tex: AM.textures().map((t) => !!(t.image && t.image.width)) }),
    force: (x) => { force = x; },   // 检查用：全部精细（1）/ 全部远看（0）/ 照距离（null）
  };
}
