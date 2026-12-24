// 第 61 层：窗台花箱里的花、爬在墙上的常春藤（2026-12-24 第十批；以前花是一片片切出来的小菱形、颜色很荧光，藤是一团团折纸）
//   叶子和花用 flora.js 拍好的那张合图；这里只管「怎么摆」：弯弯的小面片前后叠几层，再用植物的光（floraLight）照
//   parts.js 照旧一扇窗一个、一团藤一个地画（实例），远近换级也照旧用 PART_DIST 的点阵慢慢换
import * as THREE from 'three';
import { floraLight, floraUniforms, UVR } from './flora.js';

const { sin, cos, min, max, hypot } = Math, clamp = (x, m) => min(m, max(-m, x));
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// 合图上要用到的几格；前五个的顺序＝map.js 的 FLOWER_HEX（红、粉、白、紫蓝、黄橙），实例的 aKind 就是这个号码
const RECTS = ['red', 'pink', 'daisy', 'blue', 'sun', 'trail', 'ivy', 'bark'];
const TRAIL = 5, IVY = 6, BARK = 7;

// ---- 搭面片 ----
// 每个点多带四个数 aWf＝(用哪一格：0 看实例、其他照上面的号码, 第几丛, 会摇多远（米）, 明暗)
function pen() {
  const P = [], N = [], U = [], W = [], I = [];
  return {
    P, N, U, W, I,
    // 一张弯的面片：fn(a, b) → [x, y, z]，a、b 都是 0~1；nx × ny 格；nrm(a, b) → 大概朝哪；wind(b)、shade(a, b)
    sheet(tile, gid, nx, ny, fn, nrm, wind, shade, uv = [0, 0, 1, 1]) {
      const k = P.length / 3;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        const a = i / nx, b = j / ny, n = nrm(a, b), l = hypot(...n) || 1; P.push(...fn(a, b)); N.push(n[0] / l, n[1] / l, n[2] / l); U.push(uv[0] + (uv[2] - uv[0]) * a, uv[1] + (uv[3] - uv[1]) * b); W.push(tile, gid, wind(b), shade(a, b));
      }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = k + j * (nx + 1) + i, r = q + nx + 1; if ((i + j) % 2) I.push(q, q + 1, r, q + 1, r + 1, r); else I.push(q, q + 1, r + 1, q, r + 1, r); }
    },
    done() {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aWf', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); return g;
    },
  };
}

// 花箱里的一丛花。本地座标：x＝沿箱子 -0.5~0.5（会乘箱子的宽）、y＝离箱口多高（米）、z＝往墙外（箱子前沿 0.16、背后 -0.16，再后面就是窗台和墙）
//   近看版：后排两丛高的、前排三丛矮的往外探，两绺藤从箱沿翻出来往下垂（52 面）；lite＝20 米外（16 面）
export function windowFlowers(lite = false) {
  const o = pen();
  // 一丛：底边中点 (x, y, z)，宽 w 高 h，往外倒 lean（正的＝往街上倒），脸转向哪边 yaw（左边的朝左、右边的朝右，从旁边看才不是一排纸板），左右两边往后弯
  const bush = (gid, x, y, z, w, h, lean, yaw, sh, nx, ny) => {
    const cy = cos(yaw), sy = sin(yaw);
    o.sheet(0, gid, nx, ny, (a, b) => { const p = (a - 0.5) * w, q = b * h, d = lean * h * b * b + (0.25 - (a - 0.5) ** 2) * w * 0.75 * (0.35 + 0.65 * b); return [x + p * cy + d * sy, y + q * (1 - 0.15 * lean), max(-0.145, z + d * cy - p * sy)]; },
      (a, b) => [(a - 0.5) * 1.1 + sy, 0.35 + 0.5 * b, 0.8 * cy], (b) => 0.004 + 0.012 * b, (a, b) => sh * (0.62 + 0.42 * b));
  };
  // 一绺垂藤：从箱口里翻过箱沿，贴着箱子前面往下垂
  const trail = (gid, x, w, len, ny, uv) => {
    const path = ny === 3 ? [[-len, 0.182], [-len * 0.45, 0.205], [-0.03, 0.187], [0.015, 0.12]] : [[-len, 0.185], [-len * 0.4, 0.2], [0.01, 0.15]];
    o.sheet(TRAIL, gid, 1, ny, (a, b) => { const p = path[Math.round(b * ny)]; return [x + (a - 0.5) * w, p[0], p[1]]; }, (a, b) => [(a - 0.5) * 0.7, 0.3 + 0.5 * b, 0.9], (b) => 0.03 * (1 - b) ** 1.5, (a, b) => 0.8 + 0.25 * (1 - b), uv);
  };
  if (!lite) {
    bush(1, -0.25, -0.08, -0.05, 0.54, 0.57, 0.06, -0.3, 0.84, 2, 2); bush(2, 0.24, -0.08, -0.045, 0.54, 0.54, 0.1, 0.32, 0.86, 2, 2);
    bush(3, -0.33, -0.09, 0.12, 0.42, 0.43, 0.2, -0.55, 1.03, 2, 2); bush(4, 0.34, -0.09, 0.12, 0.42, 0.44, 0.2, 0.55, 1.0, 2, 2); bush(5, 0.02, -0.1, 0.165, 0.43, 0.43, 0.18, 0.05, 1.05, 2, 2);
    trail(6, -0.3, 0.36, 0.52, 3, [0.0, 0, 0.62, 1]); trail(7, 0.27, 0.4, 0.46, 3, [0.36, 0, 1, 1]);
  } else {
    bush(1, -0.25, -0.08, -0.01, 0.56, 0.56, 0.12, -0.3, 0.92, 2, 1); bush(2, 0.24, -0.08, 0, 0.56, 0.53, 0.14, 0.32, 0.92, 2, 1); bush(5, 0.02, -0.095, 0.15, 0.6, 0.42, 0.2, 0.04, 1.03, 2, 1);
    trail(8, -0.02, 0.9, 0.48, 2, [0, 0, 1, 1]);
  }
  return o.done();
}

// ---- 材质 ----
// link＝{ FL 合图, time 风的时钟, self 夜里的底色 }：街上植物（dress.js）盖好以后才有，由 parts.js 的 setFlora 填进来
export function winFloraMaterial(ctx, link, PART_DIST, PART_COV_GLSL, ivy) {
  const mat = new THREE.MeshLambertMaterial({ alphaTest: 0.4, side: THREE.DoubleSide }), UF = floraUniforms(); UF.uFs.value = 0; UF.uFk.value.z = 0.5; mat.alphaToCoverage = true;
  const rects = RECTS.map((k) => { const [a, b, c, d] = UVR[k], t = k === 'sun' ? 0.07 : 0; return new THREE.Vector4(a + (c - a) * t, b, c - (c - a) * t, d - (d - b) * t * 1.6); });   // 万寿菊那格四周空一点，裁掉边才跟别的花一样满
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uPT: ctx.PARTS_U.uPT, uPK: ctx.PARTS_U.uPK, uWfR: { value: rects }, uWfT: link.time, uDSelf: link.self }); floraLight(sh, link.FL, UF);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aNL, aKind, aTr;\nattribute vec4 aWf;\nuniform vec4 uWfR[8];\nuniform float uWfT;\nvarying float vNL, vTr;\nvarying vec3 vPW3;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{ // 每丛自己的随机数（照位置算）：高矮、左右反过来、垂多长都不一样，一排花箱才不会一模一样
  float hI = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453), hG = fract(sin(hI * 91.7 + aWf.y * 13.31) * 43758.5453), hH = fract(hG * 57.31 + hI * 3.7);
  float tl = aWf.x < 0.5 ? aKind : aWf.x; vec4 rc = uWfR[int(tl + 0.5)]; vec2 q = uv;
${ivy ? `
  float sh = instanceColor.r * aWf.w;
  if (aWf.x > 6.5) {   // 木头茎：从这一团的中心连到上一团
    vec2 d = instanceColor.gb, e = normalize(d + vec2(1e-5)), sd = vec2(-e.y, e.x); float w = aKind * 0.001 * step(1e-3, dot(d, d)) * (1.0 + 0.35 * uv.y);
    transformed = vec3(d * position.y * 1.04 + sd * w * position.x + sd * sin(position.y * 3.1416) * 0.03 * (hG - 0.5), 0.012 + w * 1.3 * (1.0 - position.x * position.x)); if (w < 1e-4) transformed = vec3(0.0); vColor.rgb = vec3(0.95, 0.86, 0.76) * (0.75 + 0.4 * hG);
  } else {
    if (aWf.x > 5.5) { float an = atan(position.y, position.x), k = 0.94 + 0.2 * sin(an * 2.0 + hI * 6.28) + 0.13 * sin(an * 3.0 + hI * 41.0); transformed.xy *= k; }   // 每团的轮廓都不一样（不然一颗颗圆球）；远近两版同一条式子
    if (hG > 0.5) q.x = aWf.x < 5.5 ? 1.48 - q.x : 1.0 - q.x;
    if (aWf.x < 5.5) { transformed.y = (transformed.y + 0.1) * (0.35 + 0.95 * hH) - 0.1; if (hI < 0.45) transformed = vec3(0.0, 0.0, 0.05); }   // 嫩枝：一半多的团才有，长短不一
    vColor.rgb = mix(vec3(0.8, 0.75, 0.92), vec3(1.14, 0.92, 0.84), clamp((sh - 0.5) * 1.3, 0.0, 1.0)) * sh;   // 暗处偏蓝绿、嫩叶偏黄
  }` : `
  if (hG > 0.5) q.x = aWf.x < 0.5 ? 1.0 - q.x : (aWf.y < 6.5 ? 0.62 : aWf.y < 7.5 ? 1.36 : 1.0) - q.x;
  if (aWf.x < 0.5) { transformed.y = -0.08 + (transformed.y + 0.08) * (0.86 + 0.3 * hH) * (0.94 + 0.12 * hI); if (hI < 0.34 && abs(aWf.y - 3.0 - step(0.17, hI)) < 0.5) transformed = vec3(0.0); }   // 高高低低；三成的花箱前面少一丛（露出叶子和木箱）
  else { transformed.y = transformed.y > -0.05 ? transformed.y : transformed.y * (0.42 + 0.85 * hH); }
  vColor.rgb = (aWf.x < 0.5 ? mix(vec3(0.96, 0.98, 1.02), vec3(1.05, 1.0, 0.94), hG) : vec3(0.86, 0.78, 0.9)) * aWf.w * (0.92 + 0.16 * hI);`}
  vMapUv = mix(rc.xy, rc.zw, clamp(q, 0.0, 1.0));
  float ph = hI * 40.0 + aWf.y * 1.7, gu = 0.62 + 0.38 * sin(uWfT * 0.47 - instanceMatrix[3].x * 0.021 + instanceMatrix[3].z * 0.013);   // 阵风跟街上的植物同一阵
  transformed.x += aWf.z * gu * (sin(uWfT * 1.7 + ph) + 0.35 * sin(uWfT * 3.9 + ph * 1.7)); transformed.z += aWf.z * gu * (0.5 + 0.5 * sin(uWfT * 1.3 + ph * 1.3));   // 只往墙外飘，不会插进墙里
  vNL = aNL; vTr = aTr; vPW3 = (modelMatrix * (instanceMatrix * vec4(transformed, 1.0))).xyz;
}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vNL, vTr;\nvarying vec3 vPW3;\nuniform vec4 uDSelf;\nuniform vec4 uPT[' + PART_DIST.length + '];\nuniform float uPK;\n' + PART_COV_GLSL)
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ vec4 tq = uPT[int(vTr + 0.5)]; float td = length(vViewPosition), tn = pIGN(gl_FragCoord.xy); if (tn >= pCov(td, tq.xy) || tn < pCov(td, tq.zw)) discard; }')
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight - totalEmissiveRadiance, diffuseColor.rgb * uDSelf.rgb, uDSelf.a) + totalEmissiveRadiance;\n#include <opaque_fragment>');   // 跟街上的花同一套（dress.js）：夜里的底色
    ctx.addNightGround(sh, 'vPW3', '0.85', 'diffuseColor.rgb', 0.5);
  };
  mat.customProgramCacheKey = () => 'winflora-1' + (ivy ? 'i' : 'f');
  return mat;
}
