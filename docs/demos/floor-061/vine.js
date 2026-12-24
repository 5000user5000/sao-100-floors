// 第 61 层：爬墙的常春藤（2026-12-24 第十四批重做；以前是一团团 1.15 米的圆垫子叠起来，看起来像充气的船锚、肉虫）
//   长法 growIvy：墙脚一根主茎往上爬 → 一路斜斜往上分叉 → 越往上越细越稀；只准往上，不准横着爬、不准往下拐，碰到窗就停或绕开
//   叶子 ivyPatch：一小簇约 0.8 米。近看版每片叶子都是一片真的五裂叶（着色器照叶子形状切，叶脉也是算的，贴多近都不糊）；
//        远看版同一簇、同样的位置，换成几张小的叶丛照片。两版都照同一个「密不密」一片片少掉，所以轮廓一样
import * as THREE from 'three';
import { PXK, PXK_GLSL } from './noise.js';
import { floraLight, floraUniforms, UVR } from './flora.js';

const { sin, cos, min, max, hypot, sqrt } = Math, clamp = (x, a, b) => min(b, max(a, x));
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const RAD = 0.4;   // 一簇的半径（米，大小 1 的时候）
const N_LEAF = 26, N_CARD = 5;

// ---- 一簇叶子的几何 ----
// 每个点：position＝这片叶子长在哪（簇自己的座标；四个角都一样，角由着色器照 uv 拉开）、uv＝叶子上的位置、normal＝叶子朝哪
//   aWf＝(哪一种：0 单片叶、1 叶丛照片、2 茎, 第几片 ÷ 总片数, 多大（米）, 自己的随机数)
export function ivyPatch(lite = false) {
  const P = [], N = [], U = [], W = [], I = [], R = rng(lite ? 77 : 41);
  const quad = (kind, c, n, ord, size, sd) => { const k = P.length / 3, l = hypot(...n) || 1; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { P.push(...c); N.push(n[0] / l, n[1] / l, n[2] / l); U.push(a, b); W.push(kind, ord, size, sd); } I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); };
  if (!lite) quad(1, [0, 0.02, 0.05], [0, 0.3, 1], 0.5, 0.62, 0.31);   // 垫在最里面的一张暗叶丛（只有密的簇才有）
  const n = lite ? N_CARD : N_LEAF;
  for (let i = 0; i < n; i++) {   // 从中间往外排（向日葵的排法再打散）：密度降低时外面的先掉
    const f = (i + 0.4) / n, r = RAD * sqrt(f) * (lite ? 0.78 : 1), a = i * 2.39996 + (R() - 0.5) * 0.9, x = cos(a) * r, y = sin(a) * r * 1.12;
    const z = lite ? 0.03 + 0.05 * (1 - f) + 0.012 * R() : 0.03 + 0.1 * (1 - f) * (0.55 + 0.45 * R());
    if (lite) quad(1, [x, y, z], [x * 1.4, 0.35 + y * 0.8, 1], f * 0.92, 0.5 - 0.12 * f + 0.06 * R(), R()); else quad(0, [x, y, z], [x * 1.3 + (R() - 0.5) * 0.75, 0.42 + (R() - 0.5) * 0.5, 1], f, 0.142 - 0.034 * f + 0.034 * (R() - 0.5), R());
  }
  // 茎：一小截两片斜面的管子，从这一簇连回上一簇
  { const k = P.length / 3; for (const b of [0, 1]) for (const a of [0, 0.5, 1]) { P.push(a * 2 - 1, b, 0); N.push((a - 0.5) * 1.8, 0.1, 0.7); U.push(a, b); W.push(2, 0, 0, 0.5); } for (let i = 0; i < 2; i++) I.push(k + i, k + i + 1, k + i + 3, k + i + 1, k + i + 4, k + i + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aWf', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); return g;
}
// 实例借用「颜色」和「料号」带东西：颜色 r＝明暗、g b＝茎往上一簇去的方向和长度（簇自己的座标）；料号＝密不密（0~20）× 1000 ＋ 茎多粗（毫米）
export const ivyStem = (shade, dx, dy, w, k) => ({ r: shade, g: dx, b: dy, kind: Math.round(clamp(k, 0, 1) * 20) * 1000 + Math.min(999, Math.round(w * 1000)) });

// ---- 藤怎么长 ----
// 从墙脚 (u0, g0) 长到大约 vm 高；room(u, v)＝那里离窗框、墙角还有几米（负的＝在窗里）
//   回 [{ u, v, s 大小, a 歪多少, du, dv 茎往上一簇去, w 茎粗, sh 明暗, k 密不密（0＝只有光茎）}, …]，最多 cap 簇
export function growIvy(R, u0, g0, vm, room, cap) {
  const out = [], H = max(1.2, vm - g0), Q = [], near = (u, v) => { let m = 9; for (const c of out) if (c.k > 0) m = min(m, hypot(c.u - u, (c.v - v) * 0.9)); return m; };
  Q.push({ u: u0, v: g0 - 0.15, pu: u0, pv: g0 - 0.15, a: (R() - 0.5) * 0.3, len: H, run: 0, w: 0.026 + 0.0035 * min(H, 8), lv: 0, side: R() < 0.5 ? -1 : 1, fk: 0.62 });
  while (Q.length && out.length < cap) {
    let bi = 0, bs = 1e9; Q.forEach((b, i) => { const s = b.v + b.lv * 0.55; if (s < bs) { bs = s; bi = i; } });   // 低的、粗的先长：簇数不够时，少掉的是最上面的细枝
    const b = Q.splice(bi, 1)[0], step = 0.27 + 0.05 * R(), aim = b.a * 0.86 + (R() - 0.5) * 0.42, lim = b.lv ? 0.98 : 0.6; let ok = null;
    for (const t of [0, 0.3, -0.3, 0.62, -0.62, 0.95, -0.95]) { const a = clamp(aim + t * b.side, -lim - 0.1, lim + 0.1), u = b.u + sin(a) * step, v = b.v + cos(a) * step, r = v < g0 + 0.4 && !b.lv ? max(0.2, room(u, v)) : room(u, v); if (r > (b.lv ? 0.1 : 0.15) && v < vm + 0.3) { ok = [a, u, v, r]; break; } }
    if (!ok) continue;   // 没路了就停在这里，不横着绕
    const [a, u, v, r] = ok, h = v - g0, hf = clamp(h / H, 0, 1), run = b.run + step, f = clamp(run / b.len, 0, 1), m = near(u, v);
    if (b.lv && m < 0.17) continue;   // 已经有叶子了：这根枝不用再长
    // 密不密：中下段最密、枝梢和最上面最稀；脚下那半米是光的老茎
    let k = clamp(1.22 - 0.62 * f * f - 0.55 * hf * hf - 0.1 * b.lv + (R() - 0.5) * 0.3, 0.12, 1); if (h < 0.5 || (h < 0.95 && R() < 0.65)) k = 0; else if (h < 1.3) k *= 0.75; const k0 = k; k *= clamp(0.55 + (r - 0.1) * 1.4, 0.55, 1);   // 靠近窗框、墙角的地方稀一点，边缘才是一片片叶子
    const s = min((0.72 + 0.42 * k) * (0.88 + 0.24 * R()), (r + 0.1) / RAD), leaf = k > 0 && s > 0.3 && m > 0.2;
    const put = (u1, v1, s1, k1, pu, pv, w1) => out.push({ u: u1, v: v1, s: s1, a: (R() - 0.5) * 0.5 + a * 0.35, du: pu - u1, dv: pv - v1, w: w1, sh: 0.8 + 0.34 * R() + 0.1 * hf, k: k1 });
    put(u, v, max(0.3, s), leaf ? k : 0, b.pu, b.pv, max(0.006, b.w * (1 - 0.8 * f)));
    // 中下段旁边再铺一簇，主茎两边才是一片叶子而不是一条绳
    if (leaf && k0 > 0.55) for (const sd of [-1, 1]) { if (R() < 0.16 || out.length >= cap) continue; const u2 = u + sd * (0.36 + 0.2 * R()), v2 = v + 0.06 + 0.2 * R(), r2 = room(u2, v2), s2 = min(0.62 + 0.36 * R(), (r2 + 0.08) / RAD); if (s2 > 0.34 && r2 > 0.03 && near(u2, v2) > 0.27) put(u2, v2, s2, k0 * (0.45 + 0.4 * R()), u, v, 0.008); }
    if (run < b.len) Q.push({ ...b, u, v, pu: u, pv: v, a, run, side: -b.side, fk: b.fk - step });
    if (b.fk <= step && b.lv < 3 && h > 0.6 && f < 0.88) {   // 分叉：一左一右轮流，斜斜往上（第一次分叉两边都长，主茎才会张开成一把扇子）
      const q = Q[Q.length - 1]; if (q && run < b.len) q.fk = (b.lv ? 0.55 : 0.42) + 0.4 * R();
      for (const sd of b.lv === 0 && h < 1.5 ? [b.side, -b.side] : [b.side]) Q.push({ u, v, pu: u, pv: v, a: clamp(a + sd * (0.5 + 0.42 * R()), -0.95, 0.95), len: max(0.8, (b.len - run) * (0.62 + 0.35 * R())), run: 0, w: b.w * 0.62 * (1 - 0.6 * f), lv: b.lv + 1, side: R() < 0.5 ? -1 : 1, fk: 0.5 + 0.4 * R() });
    }
  }
  return out;
}
// 更远的省面版：隔着挑几簇放大一点；离已经挑的太近才跳过，所以不会缺一块
export const farIvy = (list) => { const o = []; for (const c of list) if (c.k > 0.05 && !o.some((q) => hypot(q.u - c.u, q.v - c.v) < 0.2 + 0.2 * min(q.s, c.s))) o.push(c); return o; };

// ---- 材质 ----
// link＝{ FL 合图, time 风的时钟, self 夜里的底色 }：街上植物（dress.js）盖好以后才有，由 parts.js 的 setFlora 填进来
export function ivyMaterial(ctx, link, PART_DIST, PART_COV_GLSL) {
  const mat = new THREE.MeshLambertMaterial({ alphaTest: 0.4, side: THREE.DoubleSide }), UF = floraUniforms(); UF.uFs.value = 0; UF.uFk.value.set(0.7, 0.42, 0.75, 0.9); mat.alphaToCoverage = true;   // 贴着墙：背后没有光透过来，透光收小
  const v4 = (k) => new THREE.Vector4(...UVR[k]);
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uPT: ctx.PARTS_U.uPT, uPK: ctx.PARTS_U.uPK, uIvR: { value: [v4('ivy'), v4('bark')] }, uWfT: link.time, uDSelf: link.self, uPxK: PXK }); floraLight(sh, link.FL, UF);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aNL, aKind, aTr;\nattribute vec4 aWf;\nuniform vec4 uIvR[2];\nuniform float uWfT;\nvarying float vNL, vTr;\nvarying vec3 vPW3;\nvarying vec4 vLf;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (aWf.x < 1.5) { vec2 uq = normalize(vec2(instanceMatrix[0].y, instanceMatrix[1].y) + 1e-5); objectNormal.xy = vec2(uq.y, -uq.x) * normal.x + uq * normal.y; }')   // 叶子朝上是照真的上下，不跟着簇歪
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{ float hI = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453), hG = fract(aWf.w * 57.31 + hI * 7.7), hH = fract(hG * 91.7 + hI * 3.1);
  float dens = floor(aKind * 0.001 + 0.0005) / 20.0, wS = (aKind - floor(aKind * 0.001 + 0.0005) * 1000.0) * 0.001, iS = 1.0 / length(instanceMatrix[0].xyz), sh = instanceColor.r;
  vec4 rc = uIvR[0]; vec2 q = uv; vLf = vec4(0.0);
  if (aWf.x > 1.5) {   // 茎
    rc = uIvR[1]; q = mix(vec2(0.1, 0.05), vec2(0.3, 0.8), uv);
    vec2 d = instanceColor.gb, e = normalize(d + vec2(1e-5)), sd = vec2(-e.y, e.x); float w = wS * step(1e-3, dot(d, d)) * (1.0 + 0.2 * uv.y);
    transformed = vec3(d * position.y * 1.05 + sd * w * position.x, 0.006 + w * 1.3 * (1.0 - position.x * position.x)); if (w < 1e-4) transformed = vec3(0.0); vColor.rgb = vec3(0.9, 0.82, 0.72) * (0.7 + 0.4 * hI);
  } else {
    vec2 up = normalize(vec2(instanceMatrix[0].y, instanceMatrix[1].y) + 1e-5), rt = vec2(up.y, -up.x), c = position.xy; float an = atan(c.y, c.x), leaf = step(aWf.x, 0.5);
    c *= 0.86 + 0.3 * sin(an * 2.0 + hI * 6.28) + 0.22 * sin(an * 3.0 + hI * 41.0); c = hI > 0.5 ? vec2(-c.x, c.y) : c;   // 每一簇的样子都不同（远近两版同一条式子，轮廓才一样）
    float on = step(aWf.y, dens * 1.02 - 0.01) * step(0.01, dens), out1 = aWf.y / max(dens, 0.05), sz = aWf.z * iS * (0.86 + 0.34 * hG) * mix(leaf > 0.5 ? 0.8 : 0.5, 1.0, dens) * on, ro = (hH - 0.5) * mix(2.6, 1.5, leaf) + dot(c, rt) * 1.5 * leaf;
    vec2 dn = -up * cos(ro) + rt * sin(ro), sd = vec2(-dn.y, dn.x), k = leaf > 0.5 ? vec2(uv.x - 0.5, uv.y) : uv - 0.5;
    transformed.xy = c + (sd * k.x * (leaf > 0.5 ? 1.0 : 0.9 + 0.35 * hH) + dn * k.y) * sz;
    transformed.z = position.z * mix(0.35, 1.0, dens) + leaf * (uv.y * (0.1 + 0.3 * hG) + abs(k.x) * -0.12) * aWf.z;   // 叶尖离墙一点点，一片盖着下面一片
    float dp = clamp(position.z * 9.0, 0.0, 1.0);   // 越外面的越吃得到光，贴墙的暗
    vec3 tint = mix(vec3(0.82, 0.86, 0.98), vec3(1.16, 1.04, 0.8), clamp(hG * 0.75 + 0.35 * out1 * hH, 0.0, 1.0));
    vColor.rgb = tint * sh * (leaf > 0.5 ? mix(0.55, 1.12, dp) : (aWf.y > 0.49 && aWf.y < 0.51 && aWf.z > 0.61 ? 0.34 : 0.72)) * (0.8 + 0.4 * hH) * (leaf > 0.5 ? vec3(1.0) : vec3(1.38, 0.74, 1.15));   // 叶丛照片比单片叶绿一截，调到一样，换级才看不出来
    if (leaf > 0.5) vLf = vec4((uv.x - 0.5) * 2.0, uv.y, fract(hG * 13.7 + hH), 1.0);
    float ph = hI * 40.0 + aWf.w * 9.0, gu = 0.62 + 0.38 * sin(uWfT * 0.47 - instanceMatrix[3].x * 0.021 + instanceMatrix[3].z * 0.013);   // 跟街上的植物同一阵风；只往墙外飘
    transformed.z += (leaf > 0.5 ? uv.y * 0.012 : 0.004) * gu * (1.0 + sin(uWfT * 2.3 + ph));
  }
  vMapUv = mix(rc.xy, rc.zw, q); vNL = aNL; vTr = aTr; vPW3 = (modelMatrix * (instanceMatrix * vec4(transformed, 1.0))).xyz;
}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vNL, vTr;\nvarying vec3 vPW3;\nvarying vec4 vLf;\nuniform vec4 uDSelf;\nuniform vec4 uPT[' + PART_DIST.length + '];\nuniform float uPK;\n' + PXK_GLSL + PART_COV_GLSL)
      // 单片叶：五裂的常春藤叶（形状跟叶子照相馆 flora.js 的同一条式子）、浅色叶脉、边缘暗一圈；凹凸写进 fB（floraLight 拿去算光）
      .replace('#include <color_fragment>', `#include <color_fragment>
if (vLf.w > 0.5) {
  vec2 q = vec2(vLf.x * 0.5, vLf.y - 0.26); float r = length(q), a = abs(atan(q.x, q.y)), fw = fwidth(vLf.y) + fwidth(vLf.x) * 0.5, nk = 1.0 - smoothstep(0.03, 0.12, fw * uPxK);
  float R1 = 0.74 * (1.0 - 0.45 * smoothstep(0.0, 0.62, a)), R2 = 0.5 * (1.0 - 0.42 * smoothstep(0.0, 0.55, abs(a - 1.12))), R3 = 0.33 * (1.0 - 0.42 * smoothstep(0.0, 0.62, abs(a - 2.25))), ins = max(R1, max(R2, R3)) - r;
  vec3 dv = abs(sin(a - vec3(0.0, 1.12, 2.25))) * r; dv += step(cos(a - vec3(0.0, 1.12, 2.25)), vec3(0.0)); float vd = min(dv.x, min(dv.y, dv.z)), ve = (1.0 - smoothstep(0.004, 0.014 + fw * 0.5, vd)) * nk, br = smoothstep(0.8, 1.0, abs(fract(r * 12.0 + a * 1.2) - 0.5) * 2.0) * 0.35 * nk;
  vec3 g = mix(vec3(0.036, 0.084, 0.031), vec3(0.125, 0.225, 0.062), vLf.z * vLf.z); g = mix(g, vec3(0.13, 0.075, 0.03), step(0.955, fract(vLf.z * 7.13)) * 0.75);   // 老叶深、嫩叶亮、偶尔一片黄褐的
  g *= 0.86 + 0.3 * smoothstep(0.0, 0.3, vd) + 0.12 * (vLf.y - 0.5); g = mix(g, g * 1.55 + vec3(0.03, 0.042, 0.02), clamp(ve * 0.8 + br, 0.0, 1.0)); g *= 1.0 - 0.35 * smoothstep(0.06, 0.0, ins);
  diffuseColor = vec4(g * vColor.rgb, clamp(ins / max(fw, 1e-4) + 0.55, 0.0, 1.0));
  vec2 bn = vec2(vLf.x * 0.42 - sign(q.x) * 0.3 * (1.0 - smoothstep(0.0, 0.05, abs(q.x))), 0.25 - vLf.y * 0.5) * nk; fB = vec4(clamp(bn, -0.8, 0.8) * 0.5 + 0.5, 0.75, mix(0.55, 1.0, smoothstep(0.0, 0.55, vLf.y)));
}
{ vec4 tq = uPT[int(vTr + 0.5)]; float td = length(vViewPosition), tn = pIGN(gl_FragCoord.xy); if (tn >= pCov(td, tq.xy) || tn < pCov(td, tq.zw)) discard; }`)
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight - totalEmissiveRadiance, diffuseColor.rgb * uDSelf.rgb, uDSelf.a) + totalEmissiveRadiance;\n#include <opaque_fragment>');
    ctx.addNightGround(sh, 'vPW3', '0.85', 'diffuseColor.rgb', 0.5);
  };
  mat.customProgramCacheKey = () => 'vine-ivy-1';
  return mat;
}
