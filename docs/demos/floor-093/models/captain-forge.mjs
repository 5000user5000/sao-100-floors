// 團長盔甲的鍛造工具與材質（只給團長用；空甲那一套在 armour-kit.mjs）。
// 一片甲是一張有厚度的曲面。邊緣的亮線、旁邊的溝、中央的稜線、磨痕都由著色器照「離邊緣幾公尺」畫，
// 所以再細的線都是銳利的，不必靠一圈圓管。鋼面的裂紋與刮痕來自 textures/captain/steel.webp，每片錯開，看不出是同一張。
import * as THREE from 'three';
import { mix, smooth, clamp } from '../core/math.mjs';
import { PAINT, picture, drop } from './captain-paint.mjs';

const { sin, cos, PI, pow, abs, max, min, hypot, floor, round } = Math,
  FAR = 1, // 這一邊不描亮線：距離當成一公尺
  NONE = [0, 0, 0, 0];
export const STEEL = 1,
  UNDER = 0, // 內襯與皮革
  CLOTH = -1;
export const lin = hex => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
export const step = (a, b, x) => smooth((x - a) / (b - a)),
  // 尖角：在角度 c 附近升起，半寬 w
  cusp = (a, c, w, p = 1.35) => pow(max(0, 1 - abs(Math.atan2(sin(a - c), cos(a - c))) / w), p);

/* ---------- 環狀曲面：[高, 半寬, 前緣 z, 後緣 z]，由下往上。前後不對稱 ---------- */
export function hull(R, { n = 2.3, mid = 0.3 } = {}) {
  const at = y => {
    let i = 0;
    while (i < R.length - 2 && y > R[i + 1][0]) i++;
    const t = clamp((y - R[i][0]) / (R[i + 1][0] - R[i][0])),
      g = (k, c) => R[clamp(k, 0, R.length - 1)][c];
    return [1, 2, 3].map(c => {
      const [a, b, d, e] = [g(i - 1, c), g(i, c), g(i + 1, c), g(i + 2, c)];
      return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t);
    });
  };
  // a：方向，0 是正前方、正的往她的左邊；off：往外推多少
  const S = (a, y, off = 0) => {
    const [w, f, b] = at(y),
      z0 = (f + b) * mid,
      s = sin(a),
      c = cos(a),
      k = pow(pow(abs(s), n) + pow(abs(c), n), -1 / n);
    return [s * k * (w + off), y, z0 + c * k * ((c > 0 ? f - z0 : z0 - b) + off)];
  };
  // 正面看過去在 x 的位置，是哪個方向（back：背面）
  S.aim = (x, y, back = false) => {
    let lo = 0,
      hi = PI / 2;
    for (let i = 0; i < 18; i++) {
      const m = (lo + hi) / 2;
      if (S(m, y)[0] < abs(x)) lo = m;
      else hi = m;
    }
    return back ? PI - lo : lo;
  };
  return S;
}

/* ---------- 把所有甲片收成一個網格 ---------- */
export class Forge {
  constructor(index, detail = 1) {
    Object.assign(this, { index, detail, count: 0, P: [], N: [], C: [], E: [], O: [], F: [], S: [], W: [], I: [] });
  }
  cells(n, least = 2) {
    return this.detail === 1 ? n : max(least, round(n * this.detail));
  }
  put(p, n, c, e, o, w, f = NONE) {
    this.P.push(...p);
    this.N.push(...n);
    this.C.push(...c);
    this.E.push(...e);
    this.O.push(...o);
    this.F.push(...f);
    for (let k = 0; k < 4; k++) {
      this.S.push(w[k] ? this.index[w[k][0]] : 0);
      this.W.push(w[k] ? w[k][1] : 0);
    }
    return this.P.length / 3 - 1;
  }
  /* 一片甲。f(u, v) → [x, y, z]，v = 0 是上緣。
     bone：骨頭名稱，或 (x, y, z, u, v) → [[骨頭, 比例]…]
     on：哪幾邊有亮邊與厚度，l 左（u = 0）r 右 t 上 b 下；keel：稜線在哪個 u；
     art(u, v, [x, y, z]) → [x, y, 哪一種紋飾]，x y 從 0 到 1：1 胸紋、2 葉紋、3 鱗甲（x y 是公尺）、4 下襬刺繡、5 素面布的滾邊與菱花織紋、6 磨掉徽記的痕跡、9 舊的鋼色（劍鞘）；trim：亮邊有幾成是櫻花色
     ao(u, v)：被上一片壓住的地方暗；nick：邊緣缺口多深（公尺）；out：曲面的中心，用來判斷哪一面朝外 */
  sheet(nu, nv, f, bone, o = {}) {
    const {
        wrap = false,
        on = wrap ? 'tb' : 'lrtb',
        keel = null,
        kind = STEEL,
        tint = [1, 1, 1],
        ao = null,
        out = [0, null, 0],
        thick = 0.0024,
        nick = 0,
        m = null,
        cloth = null,
        seed = null,
        art = null,
        trim = 0,
        exact = false, // 格數照給的，手機也不增減（有折線的甲片已經很省）
      } = o,
      id = seed ?? (++this.count * 0.618034) % 1;
    if (!exact) {
      nu = this.cells(nu, 3);
      nv = this.cells(nv, 1);
      if (keel !== null && nu % 2) nu++;
    }
    const v3 = new THREE.Vector3(),
      G = Array.from({ length: nv + 1 }, (_, j) =>
        Array.from({ length: nu + 1 }, (_, i) => {
          const p = f(i / nu, j / nv);
          return m
            ? v3
                .set(...p)
                .applyMatrix4(m)
                .toArray()
            : p;
        }),
      ),
      sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
      cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      len = a => hypot(a[0], a[1], a[2]),
      c0 =
        m && o.out
          ? v3
              .set(out[0], out[1] ?? 0, out[2])
              .applyMatrix4(m)
              .toArray()
          : out;
    let turn = 0;
    const N = G.map((row, j) =>
      row.map((p, i) => {
        const a = wrap ? row[(i + 1) % nu === 0 && i + 1 > nu ? 1 : i === nu ? 1 : i + 1] : row[min(nu, i + 1)],
          b = wrap ? row[i === 0 ? nu - 1 : i - 1] : row[max(0, i - 1)],
          c = G[min(nv, j + 1)][i],
          d = G[max(0, j - 1)][i];
        let n = cross(sub(a, b), sub(c, d)),
          l = len(n);
        if (l < 1e-10) {
          // 收成一點的尖端：借上一列的方向
          const k = j ? j - 1 : j + 1;
          n = cross(sub(G[k][min(nu, i + 1)], G[k][max(0, i - 1)]), sub(G[min(nv, k + 1)][i], G[max(0, k - 1)][i]));
          l = len(n) || 1;
        }
        n = [n[0] / l, n[1] / l, n[2] / l];
        turn += n[0] * (p[0] - c0[0]) + (c0[1] === null ? 0 : n[1] * (p[1] - c0[1])) + n[2] * (p[2] - c0[2]);
        return n;
      }),
    );
    const flip = turn < 0;
    if (flip) for (const row of N) for (const n of row) for (let k = 0; k < 3; k++) n[k] *= -1;
    // 沿著列、沿著欄走了多長
    const across = G.map(row => row.reduce((s, p, i) => [...s, i ? s[i - 1] + len(sub(p, row[i - 1])) : 0], [])),
      down = G.map(r => r.map(() => 0));
    for (let j = 1; j <= nv; j++) for (let i = 0; i <= nu; i++) down[j][i] = down[j - 1][i] + len(sub(G[j][i], G[j - 1][i]));
    const base = this.P.length / 3,
      col = (u, v) => (typeof tint === 'function' ? tint(u, v) : tint),
      weigh = (p, u, v) => (typeof bone === 'string' ? [[bone, 1]] : bone(...p, u, v));
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = i / nu,
          v = j / nv,
          w = across[j][nu],
          h = down[nv][i],
          a = across[j][i],
          d = down[j][i],
          side = min(on.includes('l') ? a : FAR, on.includes('r') ? w - a : FAR),
          ends = min(on.includes('t') ? d : FAR, on.includes('b') ? h - d : FAR),
          mid = keel === null ? FAR : [keel].flat().reduce((m, k) => min(m, abs(a - w * k)), FAR),
          e = cloth ? [min(a, w - a), h - d, across[nv][i] + id * 9, cloth(u, v)] : [side, ends, FAR, mid];
        this.put(
          G[j][i],
          N[j][i],
          col(u, v),
          e,
          [ao ? ao(u, v) : 1, id, kind, typeof nick === 'function' ? nick(u, v) : nick],
          weigh(G[j][i], u, v),
          art ? [...art(u, v, G[j][i]), trim] : [0, 0, 0, trim],
        );
      }
    const W = nu + 1;
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = base + j * W + i,
          b = a + 1,
          c = a + W,
          d = c + 1;
        if (flip) this.I.push(a, d, b, a, c, d);
        else this.I.push(a, b, d, a, d, c);
      }
    // 厚度：沿著亮邊往裡折一小段
    if (thick && !cloth) {
      const lip = (n, at, inner) => {
        let prev = -1;
        for (let k = 0; k <= n; k++) {
          const [j, i, u, v] = at(k),
            p = G[j][i],
            q = sub(p, inner(k)),
            l = len(q) || 1,
            nn = [q[0] / l, q[1] / l, q[2] / l],
            w = weigh(p, u, v),
            c = col(u, v),
            r = [p[0] - N[j][i][0] * thick, p[1] - N[j][i][1] * thick, p[2] - N[j][i][2] * thick],
            x = this.put(p, nn, c, [0, 0, FAR, FAR], [1, id, kind, 0], w, [0, 0, 0, trim]);
          this.put(r, nn, c, [0.002, 0.002, FAR, FAR], [0.7, id, kind, 0], w, [0, 0, 0, trim]);
          if (prev >= 0) this.I.push(prev, prev + 1, x, x, prev + 1, x + 1, prev, x, prev + 1, x, x + 1, prev + 1);
          prev = x;
        }
      };
      if (on.includes('b'))
        lip(
          nu,
          k => [nv, k, k / nu, 1],
          k => G[nv - 1][k],
        );
      if (on.includes('t'))
        lip(
          nu,
          k => [0, k, k / nu, 0],
          k => G[1][k],
        );
      if (on.includes('l'))
        lip(
          nv,
          k => [k, 0, 0, k / nv],
          k => G[k][1],
        );
      if (on.includes('r'))
        lip(
          nv,
          k => [k, nu, 1, k / nv],
          k => G[k][nu - 1],
        );
    }
    return this;
  }
  // 沿著點走的管子：皮帶、指節、劍鞘口。r 可以是 t → 半徑；flat：上下壓扁多少
  pipe(pts, r, bone, { sides = 6, seg = pts.length * 3, flat = 1, up = null, ...o } = {}) {
    const c = new THREE.CatmullRomCurve3(
        pts.map(p => new THREE.Vector3(...p)),
        false,
        'centripetal',
      ),
      n = this.cells(seg, 2),
      F = c.computeFrenetFrames(n, false),
      R = typeof r === 'function' ? r : () => r,
      mid = c.getPointAt(0.5);
    const rows = Array.from({ length: n + 1 }, (_, j) => {
      const p = c.getPointAt(j / n),
        t = c.getTangentAt(j / n);
      let x = F.normals[j].clone(),
        y = F.binormals[j].clone();
      if (up) {
        y = new THREE.Vector3(...up).addScaledVector(t, -t.dot(new THREE.Vector3(...up))).normalize();
        x = y.clone().cross(t);
      }
      return { p, x, y, r: R(j / n) };
    });
    const old = this.detail;
    this.detail = 1;
    // 每一列以自己的中心判斷朝外：直接把法線方向交給 sheet 的 out 不夠，改用中段的中心
    this.sheet(
      max(old < 1 ? 5 : 3, sides),
      n,
      (u, v) => {
        const q = rows[min(n, round(v * n))],
          a = u * PI * 2;
        return q.p
          .clone()
          .addScaledVector(q.x, cos(a) * q.r)
          .addScaledVector(q.y, sin(a) * q.r * flat)
          .toArray();
      },
      bone,
      { wrap: true, on: '', out: [mid.x, mid.y, mid.z], ...o },
    );
    this.detail = old;
    return this;
  }
  build(material, skeleton, bindMatrix) {
    const g = new THREE.BufferGeometry(),
      f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.P, 3));
    g.setAttribute('normal', f(this.N, 3));
    g.setAttribute('color', f(this.C, 3));
    g.setAttribute('aE', f(this.E, 4));
    g.setAttribute('aO', f(this.O, 4));
    g.setAttribute('aF', f(this.F, 4));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.S, 4));
    g.setAttribute('skinWeight', f(this.W, 4));
    // 外面的鋼先畫，再畫布，最後才是內襯：被蓋住的地方在算顏色之前就被深度擋掉
    const order = [[], [], []];
    for (let i = 0; i < this.I.length; i += 3) {
      const kind = this.O[this.I[i] * 4 + 2];
      order[kind > 0.5 ? 0 : kind < -0.5 ? 1 : 2].push(this.I[i], this.I[i + 1], this.I[i + 2]);
    }
    g.setIndex(order.flat());
    const mesh = new THREE.SkinnedMesh(g, material);
    mesh.bind(skeleton, bindMatrix);
    mesh.frustumCulled = false;
    return mesh;
  }
}

/* ---------- 材質 ---------- */
export function forgeMaterial(env, { low = false } = {}) {
  const steel = picture(PAINT.steel, { half: low, repeat: true }),
    cloth = picture(PAINT.cloth, { half: low, repeat: true }),
    ornament = picture(PAINT.ornament, { half: low, fill: '#000000', data: true }),
    U = {
      uT: { value: 0 }, uSteel: { value: steel }, uCloth: { value: cloth }, uArt: { value: ornament },
      uInk: { value: new THREE.Color('#cb8798') }, // 櫻花色的金屬：比頭髮深一階、飽和一點，兩種粉才不會糊在一起
      uFrost: { value: 0.2 }, // 朝上的面積多少霜
      uLift: { value: 0.07 }, // 暗處抬多少，夜裡才看得見甲片
      uRim: { value: 0.42 }, // 光環從背後照出來的輪廓光
    },
    m = new THREE.MeshStandardMaterial({
      vertexColors: true, metalness: 1, roughness: 0.5, envMap: env, envMapIntensity: 1.2, side: THREE.DoubleSide,
    });
  if (low) m.defines.LOW = 1;
  m.onBeforeCompile = q => {
    Object.assign(q.uniforms, U);
    q.vertexShader = q.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 aE, aO, aF; varying vec4 vE, vO, vF; varying vec3 vRaw, vB; uniform float uT;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vE = aE; vO = aO; vF = aF; vRaw = position; vB = normal;
        if (aO.z < -.5) { float s = aO.w; transformed.x += (sin(uT * 1.1 + position.y * 5. + position.z * 9.) * .05 + sin(uT * 2.3 + position.y * 11.) * .016) * s; transformed.z += (sin(uT * .9 + position.y * 4. + position.x * 8.) * .05 - .015) * s; }`,
      );
    q.fragmentShader = q.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      #define VEIN_ON step(.5, vO.z)      // 反天使的發光紋路只長在金屬上（boss/fx/ascend.mjs）
      varying vec3 vRaw; varying vec3 vB; varying vec4 vE, vO, vF; uniform sampler2D uSteel, uCloth, uArt; uniform vec3 uInk; uniform float uT, uFrost, uLift, uRim;
      // 紋飾圖上的一點離線條多遠：正的在線裡面。範圍外是 -1。x 會循環的（下襬）用連續的座標求導數，接縫才不會糊
      float artAt(vec2 q, float kind){
        if (q.y < 0. || q.y > 1. || (kind < 3.5 && (q.x < 0. || q.x > 1.))) return -1.;
        vec2 size = kind < 1.5 ? vec2(.5, .5) : kind < 2.5 ? vec2(.33, .5) : vec2(.5, .5), from = kind < 1.5 ? vec2(0., .5) : kind < 2.5 ? vec2(.5, .5) : vec2(0.);
        vec2 p = from + (vec2(fract(q.x), q.y) * .996 + .002) * size;
        return texture2DGradEXT(uArt, p, dFdx(q) * size, dFdy(q) * size).r * 2. - 1.;
      }
      float hs(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float ns(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hs(i), hs(i + vec3(1,0,0)), f.x), mix(hs(i + vec3(0,1,0)), hs(i + vec3(1,1,0)), f.x), f.y), mix(mix(hs(i + vec3(0,0,1)), hs(i + vec3(1,0,1)), f.x), mix(hs(i + vec3(0,1,1)), hs(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(fract(sin(i * 127.1) * 43758.5), fract(sin((i + 1.) * 127.1) * 43758.5), f); }
      // 三個方向各貼一次，依法線混合：甲片不必攤平，也不會拉長
      float wrap3(sampler2D t, vec3 p, vec3 w, float blur){
      #ifdef LOW
        return w.x > max(w.y, w.z) ? texture2D(t, p.zy, blur).r : w.y > w.z ? texture2D(t, p.xz, blur).r : texture2D(t, p.xy, blur).r;
      #else
        return texture2D(t, p.zy, blur).r * w.x + texture2D(t, p.xz, blur).r * w.y + texture2D(t, p.xy, blur).r * w.z;
      #endif
      }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      {
        bool metal = vO.z > .5, cloth = vO.z < -.5, behind = !gl_FrontFacing;
        float away = length(vViewPosition), near = 1. - smoothstep(4., 11., away);
        vec3 tw = pow(abs(vB), vec3(5.)); tw /= max(1e-4, tw.x + tw.y + tw.z);
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
        if (metal) {
          vec3 tp = vRaw * 2.05 + vO.y * vec3(7.13, 3.71, 5.37);
          float fine = wrap3(uSteel, tp, tw, .6), wide = wrap3(uSteel, tp, tw, 4.5), grain = fine - wide;
          // 邊緣的缺口：沿著邊走，偶爾少一小塊
          float along = dot(vRaw, vec3(41., 67., 53.)) + vO.y * 40., cut = vO.w * max(0., n1(along * 1.1) - .74) * 3.85, d = min(vE.x - cut, vE.y);
          if (d < 0.) discard;
          float px = fwidth(d), w = .0008 + px * .62, edge = (1. - smoothstep(w, w * 1.7, d)) * min(1., .003 / (.0009 + px)), groove = smoothstep(w * 1.4, w * 2.2, d) * (1. - smoothstep(w * 2.2, w * 2.2 + .0045, d)), wear = 1. - smoothstep(0., .016, d);
          float kx = fwidth(vE.w), kw = .0004 + kx * .55, keel = (1. - smoothstep(kw, kw * 2., vE.w)) * min(1., .002 / (.0006 + kx)), crest = 1. - smoothstep(0., .011, vE.w);
          float tone = clamp(wide / .18, .5, 1.9), scar = clamp(grain / .09, -1.4, 1.6);
          float worn = step(8.5, vF.z); // 兩支劍鞘維持原本發黑的銀，不跟著鎧甲換色
          vec3 c = vColor.rgb * mix(mix(vec3(.0075, .0092, .0175), vec3(.036, .031, .036), worn), mix(vec3(.031, .037, .064), vec3(.122, .109, .118), worn), smoothstep(.62, 1.6, tone)) * (1. + .3 * scar * mix(.4, 1., near));
          c = mix(c, mix(vec3(.085, .10, .155), vec3(.215, .197, .209), worn), wear * smoothstep(.75, 1.35, tone + scar * .3) * .5); c = mix(c, mix(vec3(.10, .118, .18), vec3(.225, .207, .219), worn), crest * .34);
          // 櫻花色的鑲嵌：線條浮起來一點，外圍壓一道暗溝，才像嵌進鋼裡
          float d0 = vF.z > .5 && vF.z < 2.5 ? artAt(vF.xy, vF.z) : -1., aw = clamp(fwidth(d0) * .8, .02, .6), ink = d0 > -.99 ? smoothstep(-aw, aw, d0) * (1. - smoothstep(.9, 1.6, fwidth(d0))) : 0., bed = d0 > -.99 ? smoothstep(-.55, -.08, d0) * (1. - ink) : 0.;
          // 徽記被銼掉的地方：一塊橢圓，留著同一個方向的銼痕，比較亮、不反光
          float filed = 0.;
          if (vF.z > 5.5 && vF.z < 6.5 && dot(vF.xy, vF.xy) < 1.) { filed = smoothstep(1., .62, length(vF.xy) + n1(vF.x * 7. + vF.y * 5.) * .22) * near; float rasp = n1(dot(vF.xy, vec2(46., 15.))) * .6 + n1(dot(vF.xy, vec2(118., 41.))) * .4; c = mix(c, vec3(.085, .098, .145) * (.45 + rasp), filed * .55); }
          c *= 1. - .5 * groove; c = mix(c, mix(vec3(.15, .175, .26), vec3(.335, .315, .328), worn) * (.7 + .5 * smoothstep(.6, 1.4, tone)), max(edge * (1. - vF.w), keel * .6));
          // 主要的甲片有兩道櫻花色的邊：外緣一道、裡面再一道細的
          float trim = max(edge, (1. - smoothstep(w * .6, w * 1.3, abs(d - .0062))) * .75 * step(.6, vF.w) * min(1., .0016 / (.0006 + px))) * vF.w; ink = max(ink, trim); c *= 1. - .6 * bed;
          vec3 cherry = uInk * mix(.5, 1.12, smoothstep(-.05, .42, max(d0, trim * .3))) * (.8 + .3 * smoothstep(.6, 1.4, tone)); c = mix(c, cherry, ink);
          float shade = mix(.1, 1., vO.x); c *= shade;
          float fr = smoothstep(.55, 1.02, wn.y + (tone - 1.) * .3) * smoothstep(.85, 1.35, tone + scar * .25) * uFrost; c = mix(c, vec3(.42, .5, .58), fr * .6);
          diffuseColor.rgb = c; metalnessFactor = mix(mix(.72, .62, worn), .3, ink) * (1. - fr * .8); roughnessFactor = clamp(mix(mix(.4, .52, worn), .36, ink) - (tone - 1.) * .12 - scar * .03 + fr * .35 + filed * .2 + (1. - vO.x) * .2, .22, .9);
          // 裂紋與刮痕有深淺
          float h = (-smoothstep(.35, 1.3, -scar) * .0006 + (d0 > -.99 ? smoothstep(-.3, .25, d0) * .0011 : 0.)) * near; vec3 ax = dFdx(-vViewPosition), ay = dFdy(-vViewPosition), r1 = cross(ay, normal), r2 = cross(normal, ax); float det = dot(ax, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
          if (behind) { diffuseColor.rgb = vec3(.008, .009, .012); metalnessFactor = 0.; roughnessFactor = 1.; rim = 0.; }
          vec3 glow = mix(vec3(.09, .7, .54), vec3(.42, .3, .9), smoothstep(-.4, .9, sin(vRaw.y * 4.2 + vRaw.x * 3. + uT * .5)) * .3);
          totalEmissiveRadiance += (glow * .34 + vec3(.17, .19, .23)) * rim * uRim * vO.x + diffuseColor.rgb * uLift * mix(1.6, 2.1, ink);
        } else if (cloth) {
          // 下襬破成一條一條，破口結霜
          float s = vE.z, tear = n1(s * 9.) * .05 + pow(n1(s * 31. + 7.), 2.) * .045 + n1(s * 120.) * .008, hem = vE.y - tear + .012, side = vE.x - n1(vRaw.y * 130. + vO.y * 30.) * .0014 - pow(n1(vRaw.y * 19. + vO.y * 70.), 9.) * .022;
          if (hem < 0. || side < 0.) discard;
          vec3 tp = vRaw * 3.1 + vO.y * vec3(3.1, 7.7, 5.3); float fine = wrap3(uCloth, tp, tw, 0.), wide = wrap3(uCloth, tp, tw, 4.), vein = clamp((fine - wide) / .1, -1., 2.);
          float low = 1. - smoothstep(0., .16, hem), torn = (1. - smoothstep(.0006, .0032, min(hem, side * 2.4 + .0012))) * near;
          // 正面那條淺色的布：圖上的紋路太像石頭，收掉大半，換成斜紋的織線
          float plain = step(4.5, vF.z), twill = plain * (.5 + .5 * sin((vRaw.x * .8 + vRaw.y) * 1900.)) * (1. - smoothstep(1.2, 3.2, away));
          vec3 c = vColor.rgb * (behind ? vec3(1.) : vec3(mix(clamp(wide / .18, .6, 1.5), .94, plain * .8))) * (1. + (.34 + .5 * low) * vein * (1. - .78 * plain) - twill * .16) * mix(mix(.42, .3, plain), 1.12, vE.w);
          c = mix(c, vec3(.2, .185, .245), clamp(torn * .7 + low * smoothstep(.55, 1.6, vein) * .6, 0., .8));
          if (behind) c = mix(vec3(.23, .125, .145), vec3(.3, .28, .36), torn * .6) * mix(.35, 1., vE.w);
          // 下襬的刺繡、素面布的滾邊：同一種櫻花色，但是絲線，暗一點、沒有反光
          float thread = 0.;
          if (!behind && vF.z > 3.5) {
            if (vF.z < 4.5) { float d1 = artAt(vec2(s / .2, (vE.y - .05) / .2), 4.), tw1 = clamp(fwidth(d1) * .8, .03, .6); thread = d1 > -.99 ? smoothstep(-tw1, tw1, d1) : 0.; }
            // 中央一列菱花：越往下越密，破掉的下襬自然斷掉
            if (vF.z > 4.5) { vec2 q = vec2(vRaw.x, abs(fract(vE.y / .062) - .5) * .062); float ring = abs(vRaw.x) / .62 + q.y, dw = fwidth(ring) * .8 + .0002, dia = 1. - smoothstep(.0011, .0011 + dw, abs(ring - .0185)), core = 1. - smoothstep(.0052, .0052 + dw, abs(vRaw.x) + q.y); thread = max(dia, core) * .8 * min(1., .0032 / (.0008 + dw)); }
            float line = min(side, hem), lw = fwidth(line); thread = max(thread, smoothstep(.0085 + lw, .0085, abs(line - .0125) + .0065) * .85);
          }
          c = mix(c, uInk * vec3(.62, .55, .6) * (.75 + .4 * clamp(vein + .5, 0., 1.)) * mix(.6, 1.1, vE.w), thread);
          diffuseColor.rgb = c * mix(.3, 1., vO.x); metalnessFactor = 0.; roughnessFactor = .94;
          totalEmissiveRadiance += vec3(.1, .1, .14) * rim * uRim + diffuseColor.rgb * uLift * 1.4;
        } else {
          float n = ns(vRaw * vec3(60., 160., 60.)) * .5 + ns(vRaw * 22.) * .5; diffuseColor.rgb = vColor.rgb * mix(.55, 1.35, n) * mix(.35, 1., vO.x); metalnessFactor = 0.; roughnessFactor = .8;
          // 鱗甲：一片壓一片，每片下緣一道亮
          if (vF.z > 2.5 && vF.z < 3.5) {
            vec2 g0 = vF.xy / vec2(.0105, .0078); float row = floor(g0.y), k1 = 1. - smoothstep(.35, 1.1, fwidth(g0.y)); vec2 q = vec2(fract(g0.x + mod(row, 2.) * .5) - .5, fract(g0.y)); float r = length(vec2(q.x * 1.5, (1. - q.y) * .92)), lipS = smoothstep(.12, .0, abs(r - .78)) * step(.02, q.y);
            diffuseColor.rgb = mix(vec3(.016, .019, .032), mix(vec3(.007, .008, .014), vec3(.03, .036, .06), smoothstep(.2, .8, 1. - r)) + vec3(.09, .11, .17) * lipS, k1) * mix(.4, 1., vO.x); metalnessFactor = .6; roughnessFactor = .42;
          }
          totalEmissiveRadiance += vec3(.08, .09, .11) * rim * uRim + diffuseColor.rgb * uLift;
        }
      }`,
      );
  };
  m.customProgramCacheKey = () => `captain-forge-ink${low ? '-low' : ''}`;
  return {
    m,
    U,
    dispose() {
      m.dispose();
      drop(steel);
      drop(cloth);
      drop(ornament);
    },
  };
}
