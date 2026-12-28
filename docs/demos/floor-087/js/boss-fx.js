// 守層戰的特效引擎：粒子、碎鋼、裂痕、地面刻紋、殼面（波牆、罩、錐）、拖尾、飛刃，各用一次繪製。招式怎麼用它們寫在 boss-show.js。
// 位置都由著色器依時間算，產生時才寫入一筆初始值；環狀使用，滿了就蓋掉最舊的。顏色是線性 HDR：約 1.05 以上才會起光暈。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { SUN_DIR } from './world.js';

const { abs, atan2, cos, exp, hypot, max, min, sin, sqrt, PI, random } = Math;
const TAIL = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
/** 三種混合共用一次繪製：w 是顏色的份量，a 是蓋掉底色的份量；a 為 0 就是發光。先轉色調再乘，沒有後製的低畫質才會對 */
// 低畫質沒有後製的色調映射，亮色會一個色版一個色版地爆掉（紅變黃、藍變青），這裡先壓亮度、過亮的往白走
const OUT = `
#ifdef LITE
{ float hi = max( col.r, max( col.g, col.b ) ), to = 1. - exp( - hi * 1.05 ); col = mix( col * to / max( hi, 1e-3 ), vec3( to ), .5 * smoothstep( .8, 3., hi ) ); }
#endif
gl_FragColor = vec4( col, 1. );\n${TAIL}\ngl_FragColor = vec4( gl_FragColor.rgb * w, a );`;
const BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, forceSinglePass: true };
const FLAT = { ...BLEND, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 };
const vec = (v) => `vec3( ${v.toArray().map((x) => x.toFixed(4)).join()} )`;
/** 摺鋼的反光：假天空、陽光與高光，不必跑整套材質 */
const STEEL = /* glsl */`
const vec3 S = ${vec(SUN_DIR)};
vec3 steel( vec3 N, vec3 V, vec3 base ) {
  vec3 R = reflect( - V, N ); float up = R.y * .5 + .5, nl = max( dot( N, S ), 0. );
  vec3 sky = mix( vec3( .20, .24, .32 ), mix( vec3( .80, .90, 1.05 ), vec3( .09, .22, .58 ), smoothstep( .52, .95, up ) ), smoothstep( .40, .54, up ) );
  return base * ( sky * ( .5 + .5 * pow( 1. - abs( dot( N, V ) ), 3. ) ) * 1.3 + vec3( .10, .14, .22 ) + vec3( 1., .945, .87 ) * ( nl * .85 + 5. * pow( max( dot( R, S ), 0. ), 48. ) ) );
}`;

/** 粒子的樣子 */
export const LOOK = { smoke: 0, spark: 1, ember: 2, flake: 3, poly: 4, star: 5, vapour: 6, bolt: 7, ring: 8 };
export const DECAL = { crack: 0, light: 1, shock: 2, furrow: 3, dust: 4 };
export const SHELL = { wall: 0, dome: 1, cone: 2, ball: 3, ring: 4 };

/** 載入時算一次的貼圖。第一張：R 到裂縫的距離、G 裂縫由中央往外的里程、B 可連續拼接的雜訊、A 較細的雜訊；第二張：裂開的每一塊鋼板的明暗 */
function crackTexture(S) {
  const d = new Uint8Array(S * S * 4), plate = new Uint8Array(S * S), R = new Float32Array(S * S).fill(1), G = new Float32Array(S * S), half = S / 2, reach = S / 20;
  let seed = 87;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const line = (ax, ay, bx, by, ga, gb) => {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
    for (let y = max(0, Math.floor(min(ay, by) - reach)); y <= min(S - 1, max(ay, by) + reach); y++) for (let x = max(0, Math.floor(min(ax, bx) - reach)); x <= min(S - 1, max(ax, bx) + reach); x++) {
      const t = min(1, max(0, ((x - ax) * dx + (y - ay) * dy) / l)), ex = x - ax - dx * t, ey = y - ay - dy * t, q = (ex * ex + ey * ey) / (reach * reach), i = y * S + x;
      if (q < R[i]) { R[i] = q; G[i] = ga + (gb - ga) * t; }
    }
  };
  // 主裂縫接近直線，相鄰兩條之間用直的短縫連起來，把鋼板切成一塊一塊；每塊記一個明暗，像被震歪的板子
  const RAYS = 13, RINGS = [.10, .22, .37, .54, .74], ray = Array.from({ length: RAYS }, (_, i) => ({ a: (i + (rnd() - .5) * .62) / RAYS * 2 * PI, end: .55 + rnd() * .42 })), web = ray.map((q) => { let a = q.a; return [[half, half], ...RINGS.map((e, k) => { a += (rnd() - .5) * .16; const d = (e + (rnd() - .5) * .05) * half; return d < q.end * half ? [half + cos(a) * d, half + sin(a) * d] : null; }), [half + cos(a) * q.end * half, half + sin(a) * q.end * half]]; });
  web.forEach((w, i) => {
    let was = w[0], g = 0;
    for (const p of w.slice(1)) { if (!p) continue; const to = hypot(p[0] - half, p[1] - half) / half, mx = (was[0] + p[0]) / 2 + (rnd() - .5) * 7, my = (was[1] + p[1]) / 2 + (rnd() - .5) * 7; line(was[0], was[1], mx, my, g, (g + to) / 2); line(mx, my, p[0], p[1], (g + to) / 2, to); was = p; g = to; }
    RINGS.forEach((e, k) => { const p = w[k + 1], q = web[(i + 1) % RAYS][k + 1]; if (p && q && rnd() < .80 - e * .55) { const t = .35 + rnd() * .3, mx = p[0] + (q[0] - p[0]) * t + (half - p[0]) * (rnd() - .4) * .14, my = p[1] + (q[1] - p[1]) * t + (half - p[1]) * (rnd() - .4) * .14; line(p[0], p[1], mx, my, e, e + .04); line(mx, my, q[0], q[1], e + .04, e); if (rnd() < .5) { const a = atan2(my - half, mx - half) + (rnd() - .5) * .5, l = half * (.07 + rnd() * .13); line(mx, my, mx + cos(a) * l, my + sin(a) * l, e + .04, min(.98, e + .22)); } } });
  });
  const shade = Float32Array.from({ length: RAYS * 6 }, rnd);
  // 五層格點雜訊疊兩種（粗的 B、細的 A）。每欄的格號與權重先算好，手機也要快
  const big = new Float32Array(S * S), fine = new Float32Array(S * S), li = new Int32Array(S * 2), lw = new Float32Array(S);
  [[5, .40, 0], [10, .26, 0], [20, .17, .5], [40, .11, .3], [80, .06, .2]].forEach(([n, kb, kf]) => {
    const g = Float32Array.from({ length: n * n }, rnd);
    for (let x = 0; x < S; x++) { const u = x / S * n, i = Math.floor(u), a = u - i; li[x * 2] = i; li[x * 2 + 1] = (i + 1) % n; lw[x] = a * a * (3 - 2 * a); }
    for (let y = 0, i = 0; y < S; y++) {
      const j0 = li[y * 2] * n, j1 = li[y * 2 + 1] * n, t = lw[y];
      for (let x = 0; x < S; x++, i++) { const p = li[x * 2], q = li[x * 2 + 1], s = lw[x], a = g[j0 + p] + (g[j0 + q] - g[j0 + p]) * s, b = g[j1 + p] + (g[j1 + q] - g[j1 + p]) * s, v = a + (b - a) * t; big[i] += v * kb; fine[i] += v * kf; }
    }
  });
  const unit = (v) => min(1, max(0, (v - .5) * 1.7 + .5)) * 255;
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    const ex = x - half, ey = y - half, rad = Math.sqrt(ex * ex + ey * ey) / half;
    if (rad < 1) {
      let an = atan2(ey, ex), c = RAYS - 1, k = 0; if (an < 0) an += 2 * PI;
      for (let j = 0; j < RAYS; j++) if (an >= ray[j].a) c = j;
      while (k < 5 && rad > RINGS[k]) k++;
      plate[i] = shade[c * 6 + k] * 255 * max(0, 1 - rad * .9);
    }
    d[i * 4] = Math.sqrt(R[i]) * 255; d[i * 4 + 1] = (R[i] < 1 ? G[i] : min(1, rad)) * 255; d[i * 4 + 2] = unit(big[i]); d[i * 4 + 3] = unit(fine[i]);
  }
  const make = (data, format) => { const t = new THREE.DataTexture(data, S, S, format); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  return [make(d, THREE.RGBAFormat), make(plate, THREE.RedFormat)];
}

/** 環狀的實例緩衝：n 筆、每筆 fields 個 vec4。只上傳這一幀寫過的那一段 */
function ring(geo, n, fields) {
  const stride = fields * 4, data = new Float32Array(n * stride), buf = new THREE.InstancedInterleavedBuffer(data, stride).setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < fields; i++) geo.setAttribute(`i${i}`, new THREE.InterleavedBufferAttribute(buf, 4, i * 4));
  geo.instanceCount = n;
  let head = 0, from = 0, count = 0;
  return {
    data, n, clear() { data.fill(0); head = from = count = 0; buf.clearUpdateRanges(); buf.needsUpdate = true; },
    /** 下一筆的起點（以浮點數計） */
    next() { const o = head * stride; if (!count) from = head; head = (head + 1) % n; count++; return o; },
    flush() {
      if (!count) return;
      if (count >= n) buf.addUpdateRange(0, n * stride);
      else if (from + count <= n) buf.addUpdateRange(from * stride, count * stride);
      else { buf.addUpdateRange(from * stride, (n - from) * stride); buf.addUpdateRange(0, (from + count - n) * stride); }
      buf.needsUpdate = true;
      count = 0;
    }
  };
}
const instanced = (verts, index, extra = {}) => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  if (index) g.setIndex(index);
  for (const [k, [a, n]] of Object.entries(extra)) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  return g;
};

/** lite：手機與低畫質。粒子約三分之一，也不做煙的立體感 */
export function createBossFx({ group, floor, lite, calm }) {
  const [tex, plates] = crackTexture(512), uT = { value: 0 }, uN = { value: tex }, uP = { value: plates }, uY = { value: floor }, uH = { value: 800 }, uS = { value: new THREE.Vector2() }, uA = { value: Array.from({ length: 5 }, () => new THREE.Vector3()) };
  const meshes = [], size = new THREE.Vector2(), V = new THREE.Vector3(), W = new THREE.Vector3(), glow = lite ? .62 : 1, many = lite ? .34 : 1;
  const mesh = (geo, material, order) => { const m = new THREE.Mesh(geo, material); m.frustumCulled = false; m.visible = false; m.renderOrder = order; m.raycast = () => {}; group.add(m); meshes.push(m); return m; };
  const shader = (o) => new THREE.ShaderMaterial({ defines: lite ? { LITE: 1 } : {}, ...o, uniforms: { uT, uN, uP, uY, uH, uS, uA, ...o.uniforms } });
  const QUAD = [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], QI = [0, 1, 2, 2, 1, 3];

  // ---- 粒子
  const pg = instanced(QUAD, QI), pr = ring(pg, lite ? 900 : 2600, 5);
  const pm = mesh(pg, shader({
    ...BLEND,
    vertexShader: /* glsl */`
      attribute vec4 i0, i1, i2, i3, i4; uniform float uT, uY, uH; uniform vec3 uA[5]; varying vec2 q; varying vec4 c, m; varying float soft;
      vec3 turn( vec3 p, vec3 w ) { float a = length( w ); if ( a < 1e-4 ) return p; vec3 k = w / a; return p * cos( a ) + cross( k, p ) * sin( a ) + k * dot( k, p ) * ( 1. - cos( a ) ); }
      vec3 suck( float u ) { return turn( i0.xyz, i1.xyz * u * u ) * ( 1. - u * u ); }
      void main() {
        float s = uT - i0.w, u = s / max( i1.w, 1e-3 ), look = i4.x;
        gl_Position = vec4( 2., 2., 2., 1. );
        if ( i1.w <= 0. || u < 0. || u >= 1. ) return;
        vec3 p, v; int an = int( i4.w + .5 );
        if ( an > 0 ) { p = suck( u ); v = ( suck( min( 1., u + .02 ) ) - p ) / ( .02 * i1.w ); p += uA[ an - 1 ]; }      // 收束到一個會動的點
        else if ( look > 6.5 && look < 7.5 ) { p = i0.xyz; v = i1.xyz; }
        else {
          float k = max( i3.z, .01 ), e = exp( - k * s );
          p = i0.xyz + i1.xyz * ( 1. - e ) / k; p.y -= .5 * i3.w * s * s;
          v = i1.xyz * e; v.y -= i3.w * s;
          if ( look < .5 ) p += vec3( sin( s * 1.3 + i4.z * 40. ), .4 * sin( s * 1.7 + i4.z * 23. ), cos( s * 1.1 + i4.z * 31. ) ) * .22 * min( s, 1.5 );
          float low = uY + ( look < .5 ? .10 * i3.y : .03 );
          if ( p.y < low ) { p.y = look < .5 ? low : low + ( low - p.y ) * .30; v.y *= -.30; }
        }
        float g = 1. - ( 1. - u ) * ( 1. - u ), r = mix( i3.x, i3.y, g ), k2 = 1.;
        vec4 e = viewMatrix * vec4( p, 1. );
        float d = max( - e.z, .05 ), px = r * projectionMatrix[ 1 ][ 1 ] * uH / d;
        if ( look > .5 && px < 1.1 ) { k2 = px / 1.1; r *= 1.1 / px; }                   // 遠處的火花不能小於一個像素，不然會閃
        if ( look < .5 || look > 5.5 ) r = min( r, d * .42 ); else if ( look > 4.5 ) r = min( r, d * .55 );                            // 煙霧離鏡頭再近也不蓋滿畫面
        vec2 x = position.xy; vec3 o = vec3( 0. );
        if ( i4.y > 0. ) {
          vec3 a = ( viewMatrix * vec4( v, 0. ) ).xyz * i4.y; vec2 n = a.xy - e.xy * a.z / min( e.z, -.05 ); float l = length( n );
          n = l > 1e-4 ? n / l : vec2( 0., 1. );
          o = a * ( x.y - 1. ) * .5 + vec3( vec2( n.y, - n.x ) * x.x * r + n * x.y * r, 0. );
          if ( e.z + o.z > -.2 ) o.z = -.2 - e.z;
        } else { float w = i4.z * 6.2832 + ( look < .5 ? ( i4.z - .5 ) * 1.2 : ( i4.z - .5 ) * 14. ) * s, cs = cos( w ), sn = sin( w ); if ( look > 4.5 ) { cs = 1.; sn = 0.; } vec2 z = x; if ( look > 2.5 && look < 4.5 ) z.x *= .25 + .75 * abs( cos( s * ( 5. + 9. * i4.z ) + i4.z * 30. ) ); o.xy = mat2( cs, sn, - sn, cs ) * z * r; }
        e.xyz += o;
        gl_Position = projectionMatrix * e;
        q = x; m = vec4( look, i4.z, u, cos( s * ( 5. + 9. * i4.z ) + i4.z * 30. ) );
        vec3 wp = p + ( vec4( o, 0. ) * viewMatrix ).xyz;
        soft = clamp( ( wp.y - uY ) / max( .12, r * .5 ), 0., 1. );
        c = i2; c.rgb *= k2;
        float near = look < .5 || look > 5.5 && look < 6.5 ? smoothstep( .6, 4., d ) : look > 3.5 && look < 4.5 ? smoothstep( .8, 3.4, d ) : smoothstep( .15, 1.2, d );
        c.a *= near; if ( look > .5 ) c.rgb *= near;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uN; uniform vec2 uS; uniform float uT; varying vec2 q; varying vec4 c, m; varying float soft;
      void main() {
        float look = m.x, sd = m.y, u = m.z, r = length( q ), w = 0., a = 0.; vec3 col = c.rgb;
        if ( look < .5 ) {
          if ( r > 1. ) discard;
          vec2 k = q * .15 + vec2( sd * 7.31, sd * 3.17 ) + vec2( 0., u * .035 ); float n = texture2D( uN, k ).b;
          vec2 z = q * vec2( 1., 1. + .9 * fract( sd * 5.3 ) ) + ( vec2( n, texture2D( uN, k.yx + .37 ).b ) - .5 ) * .9; float body = max( 0., 1. - dot( z, z ) ), dens = smoothstep( .22 + .40 * u, 1.05 + .20 * u, body * .72 + n * .60 ) * smoothstep( 0., .7, body ) * smoothstep( 1., .75, r );
          #ifdef LITE
          float lit = clamp( .55 + dot( q, uS ) * .5, 0., 1. );
          #else
          float lit = clamp( .52 + ( n - texture2D( uN, k + uS * .03 ).b ) * 1.5 + dot( q, uS ) * .34, 0., 1. );
          #endif
          col *= mix( vec3( .36, .44, .60 ), vec3( 1.12, 1.11, 1.09 ), lit );
          a = w = dens * c.a * soft * smoothstep( 0., .06, u ) * ( 1. - smoothstep( .55, 1., u ) );
        } else if ( look < 1.5 ) {
          float y = q.y * .5 + .5, i = exp( - q.x * q.x * 5. ) * smoothstep( 0., .85, y ) * smoothstep( 1., .93, y ); w = i * ( 1. - u * u ); col = mix( col, vec3( max( col.r, max( col.g, col.b ) ) ), pow( i, 5. ) * .55 * ( 1. - u ) );
        } else if ( look < 2.5 ) {
          if ( r > 1. ) discard; w = ( exp( - r * r * 5. ) - .006 ) * ( .62 + .38 * sin( u * 46. + sd * 40. ) ) * smoothstep( 0., .08, u ) * ( 1. - u * u );
        } else if ( look < 3.5 ) {
          if ( abs( q.x ) * 1.5 + abs( q.y ) > 1. ) discard; float g = abs( m.w ); col *= .26 + .5 * g + 2.6 * pow( g, 14. ); w = a = 1. - smoothstep( .8, 1., u );
        } else if ( look < 4.5 ) {
          float t = max( abs( q.x ) * .866 + q.y * .5, - q.y ) - .5; if ( t > 0. ) discard; float e = smoothstep( -.12, -.02, t ); w = ( .18 + .5 * pow( abs( m.w ), 6. ) + .9 * e ) * smoothstep( 0., .05, u ) * ( 1. - u ); a = min( .55 * w, .8 );
        } else if ( look < 5.5 ) {
          vec2 z = abs( q ); float k = 1. - u; w = ( exp( - r * r * 22. ) * 1.2 + max( 0., 1. - r ) * .045 + exp( - z.y * 34. ) * pow( max( 0., 1. - z.x ), 2. ) + .55 * exp( - z.x * 34. ) * pow( max( 0., 1. - z.y ), 2. ) ) * k * k * step( r, 1. );
        } else if ( look < 6.5 ) {
          float y = q.y * .5 + .5, n = texture2D( uN, vec2( q.x * .09 + sd * 5., y * .5 + sd - u * .2 ) ).b; a = w = ( 1. - q.x * q.x ) * smoothstep( 0., .5, y ) * smoothstep( 1., .7, y ) * smoothstep( .3, .75, n ) * c.a * ( 1. - u ) * smoothstep( 0., .1, u );
        } else if ( look < 7.5 ) {
          float y = q.y * .5 + .5, f = floor( u * 5. ), x = ( texture2D( uN, vec2( y * .22 + sd * 9. + f * .37, sd + f * .13 ) ).a - .5 ) * 1.7 * sin( y * 3.14 ); w = ( .035 / ( abs( q.x - x ) + .03 ) - .04 ) * sin( y * 3.14 ) * ( 1. - u ) * ( .5 + .5 * step( .3, fract( u * 5. + sd ) ) );
        } else { if ( r > 1. ) discard; w = ( smoothstep( .80, .96, r ) * smoothstep( 1., .97, r ) + .10 * smoothstep( .2, .95, r ) ) * ( 1. - u ) * ( 1. - u ); }
        if ( w + a < .003 ) discard;
        if ( look < 2.6 || look > 3.4 ) w *= look > .5 && look < 6. || look > 6.6 ? ${glow.toFixed(2)} : 1.;
        ${OUT}
      }`
  }), 8);
  pm.onBeforeRender = (r) => { uH.value = (r.getRenderTarget()?.height ?? r.getDrawingBufferSize(size).y) / 2; };
  let partEnd = 0;
  /** 一顆粒子。c 是 [r, g, b]，k 亮度，a 蓋住底色的程度（發光的填 0）；drag 每秒阻力、grav 重力、stretch 依速度拉長幾秒的路徑。anchor 1–5 時 x、y、z 是相對那個點的位移，vx、vy、vz 是繞著轉的軸與角度 */
  function put(look, x, y, z, vx, vy, vz, life, c, k, a, s0, s1, drag = 0, grav = 0, stretch = 0, delay = 0, anchor = 0) {
    const o = pr.next(), d = pr.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = uT.value + delay;
    d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life;
    d[o + 8] = c[0] * k; d[o + 9] = c[1] * k; d[o + 10] = c[2] * k; d[o + 11] = a;
    d[o + 12] = s0; d[o + 13] = s1; d[o + 14] = drag; d[o + 15] = grav;
    d[o + 16] = look; d[o + 17] = stretch; d[o + 18] = random(); d[o + 19] = anchor;
    partEnd = max(partEnd, uT.value + delay + life);
  }

  // ---- 碎鋼：真的有面、有反光，落地彈一下再躺平
  const splint = [], chip = (a, b, c) => splint.push(...a, ...b, ...c);
  { const a = [-1, .02, .16], b = [-.35, .30, -.50], c = [-.05, .22, .62], d = [1, -.10, -.08], e = [.12, -.30, .02], f = [.42, .16, -.40]; chip(a, c, b); chip(b, c, f); chip(c, d, f); chip(a, b, e); chip(a, e, c); chip(b, f, e); chip(f, d, e); chip(c, e, d); }
  const dg = instanced(splint), dr = ring(dg, lite ? 70 : 220, 4);
  const dm = mesh(dg, shader({
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 i0, i1, i2, i3; uniform float uT, uY; varying vec3 vW; varying vec4 h; varying vec3 loc;
      void main() {
        float s = uT - i0.w, life = i1.w; gl_Position = vec4( 2., 2., 2., 1. );
        if ( life <= 0. || s < 0. || s > life ) return;
        float g = 17., rest = uY + i2.z * .35, h0 = max( 0., i0.y - rest ), tg = ( i1.y + sqrt( max( 0., i1.y * i1.y + 2. * g * h0 ) ) ) / g, v2 = .34 * ( g * tg - i1.y ), t2 = 2. * v2 / g;
        vec3 p = i0.xyz; float a = min( s, tg ), b = clamp( s - tg, 0., t2 ), c = clamp( s - tg - t2, 0., .5 );
        p.xz += i1.xz * ( a + .52 * b + .30 * ( c - c * c ) );
        p.y = s < tg ? i0.y + i1.y * s - .5 * g * s * s : rest + max( 0., v2 * b - .5 * g * b * b );
        float w = i3.y * ( a + .6 * b ), end = floor( i3.y * ( tg + .6 * t2 ) / 3.14159 + .5 ) * 3.14159; w = mix( w, end, smoothstep( tg, tg + t2 + .05, s ) );      // 停下來時一定躺平
        float cw = cos( w ), sw = sin( w ), cy = cos( i3.x ), sy = sin( i3.x );
        vec3 q = position * i2.xyz.xzy * smoothstep( 0., .05, s ) * ( 1. - smoothstep( life - .7, life, s ) ); loc = position;
        q.yz = mat2( cw, sw, - sw, cw ) * q.yz; q.xz = mat2( cy, - sy, sy, cy ) * q.xz;
        q *= smoothstep( .8, 3., distance( p, cameraPosition ) ); vW = p + q; h = vec4( i2.w * exp( - s * 1.5 ), i3.z, i3.w, s ); gl_Position = projectionMatrix * viewMatrix * vec4( vW, 1. );
      }`,
    fragmentShader: /* glsl */`
      ${STEEL}
      varying vec3 vW, loc; varying vec4 h;
      void main() {
        vec3 V = normalize( cameraPosition - vW ), N = normalize( cross( dFdx( vW ), dFdy( vW ) ) ); if ( dot( N, V ) < 0. ) N = - N;
        vec3 col = steel( N, V, vec3( .46, .50, .57 ) * h.z );
        col += mix( vec3( .20, .75, 2.6 ), vec3( 3.2, 1.05, .16 ), h.y ) * h.x * smoothstep( .62, 1.05, abs( loc.x ) + abs( loc.z ) * .5 );
        gl_FragColor = vec4( col, 1. );
        ${TAIL}
      }`
  }), 0);
  dm.material.transparent = false;
  let debrisEnd = 0;
  /** 一片碎鋼：長寬厚 l、w、t；heat 斷口的餘熱，warm 1 為琥珀、0 為冷藍 */
  function shard(x, y, z, vx, vy, vz, l, w, t, heat, warm, life = 3.5, tone = 1) {
    const o = dr.next(), d = dr.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = uT.value; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life;
    d[o + 8] = l; d[o + 9] = w; d[o + 10] = t; d[o + 11] = heat; d[o + 12] = random() * 6.28; d[o + 13] = (random() < .5 ? -1 : 1) * (4 + random() * 11) / (1 + l); d[o + 14] = warm; d[o + 15] = tone;
    debrisEnd = max(debrisEnd, uT.value + life);
  }

  // ---- 地面的痕跡
  const cg = instanced([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], [0, 2, 1, 2, 3, 1]), cr = ring(cg, lite ? 28 : 56, 4);
  const cm = mesh(cg, shader({
    ...FLAT,
    vertexShader: /* glsl */`
      attribute vec4 i0, i1, i2, i3; uniform float uT; varying vec2 q; varying vec4 k, c, g; varying vec2 sun;
      void main() {
        float s = uT - i1.x; gl_Position = vec4( 2., 2., 2., 1. );
        if ( i1.y <= 0. || s < 0. || s > i1.y ) return;
        float cs = cos( i0.w ), sn = sin( i0.w ); vec2 e = vec2( i3.x, i3.y ); q = position.xz;
        vec2 p = q * e; p = vec2( p.x * cs + p.y * sn, - p.x * sn + p.y * cs );
        sun = vec2( ${SUN_DIR.x.toFixed(4)} * cs - ${SUN_DIR.z.toFixed(4)} * sn, ${SUN_DIR.x.toFixed(4)} * sn + ${SUN_DIR.z.toFixed(4)} * cs );
        k = vec4( i1.z, i1.w, s, s / i1.y ); c = i2; g = i3; gl_Position = projectionMatrix * viewMatrix * vec4( i0.x + p.x, i0.y + .035, i0.z + p.y, 1. );
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uN, uP; varying vec2 q; varying vec4 k, c, g; varying vec2 sun;
      float hiOf( vec3 v ) { return max( v.r, max( v.g, v.b ) ); }
      void main() {
        float kind = k.x, sd = k.y, s = k.z, u = k.w, r = length( q ), w = 0., a = 0.; vec3 col = vec3( 0. ); float out2 = 1. - smoothstep( .72, 1., u );
        if ( kind < .5 ) {
          if ( r > 1. ) discard;
          vec2 t = q * .5 + .5;
          #ifdef LITE
          vec4 j = vec4( .5 ); float push = .35;
          #else
          vec4 j = texture2D( uN, q * g.x * .34 + sd ); float push = 1.; t += ( vec2( j.a, texture2D( uN, q.yx * g.x * .34 + sd * 3. ).a ) - .5 ) * .055 / ( g.x + .6 );
          #endif
          vec4 n = texture2D( uN, t );      // 取樣點抖一抖，裂縫的邊才會崩得不整齊
          float grown = smoothstep( .10, 0., n.g - s * g.z ), wide = ( .15 / g.x + .030 ) * ( .55 + .9 * j.b ) * ( 1. - n.g * .92 ), aa = fwidth( n.r ) * .8 + .004;
          float line = ( 1. - smoothstep( wide, wide + aa, n.r ) ) * grown, near = 1. - smoothstep( .0, .75, n.r ), lip = clamp( ( texture2D( uN, t + sun * .006 ).r - n.r ) * 3., -1., 1. ) * near * grown;
          float cool = exp( - s / c.a * ( .5 + n.g * 2. ) ), hot = ( 1. - smoothstep( wide * .30, wide * .72, n.r ) ) * grown * 1.35 + exp( - n.r * ( 6. + g.x * .7 ) ) * .20 * grown * step( n.r, .995 );
          float soot = smoothstep( 1., .1, r + ( texture2D( uN, q * .23 + sd ).b - .5 ) * .9 ) * g.w * .30, tilt = ( texture2D( uP, t ).r - .34 * ( 1. - r ) ) * smoothstep( r - .05, r + .08, s * g.z * .9 ) * smoothstep( 1., .55, r );
          a = max( line * .92, max( soot, max( - lip, - tilt * .9 ) * .55 * push ) ); col = vec3( .014, .018, .028 ) * a;
          float up = max( max( lip, 0. ) * .42, max( tilt, 0. ) * .30 ) * ( 1. - line ) * push; a = max( a, up * .8 ); col += vec3( .92, .96, 1.04 ) * up;
          vec3 e = mix( c.rgb, vec3( max( c.r, max( c.g, c.b ) ) ), line * cool * cool * .55 ) * hot * cool * ${glow.toFixed(2)}; a = max( a, min( hot * cool, 1. ) * .4 ); col += e; col *= out2; a *= out2; w = 1.;
        } else if ( kind < 1.5 ) { if ( r > 1. ) discard; w = pow( 1. - r, 2. ) * pow( 1. - u, 2. ) * smoothstep( 0., .04, u ); col = c.rgb * ${glow.toFixed(2)};
          #ifdef LITE
          w *= .5; a = min( w * hiOf( col ), 1. ) * .8;      // 亮地板上只加不蓋會變成一片黃
          #endif
        }
        else if ( kind < 2.5 ) {
          if ( r > 1. ) discard; float f = 1. - pow( 1. - u, 2.6 ), n = texture2D( uN, q * .8 + sd ).b, d = ( r - f * .92 ) * g.x, th = ( .35 + .035 * g.x ) * ( 1.1 - u * .5 );
          float b = exp( - d * d / ( th * th ) ), tail = smoothstep( -4. * th, 0., d ) * step( d, 0. ); w = 1.; float e = ( 1. - u ) * ( 1. - u );
          #ifdef LITE
          e *= .5;
          #endif
          a = tail * ( .15 + .5 * n ) * e * .5 * c.a; col = vec3( .55, .60, .68 ) * a + c.rgb * b * ( .35 + .9 * n ) * e * ${glow.toFixed(2)};
          #ifdef LITE
          a = max( a, min( b * e * hiOf( c.rgb ), 1. ) * .8 );
          #endif
        } else if ( kind < 3.5 ) {
          float n = texture2D( uN, vec2( q.x * .16, q.y * g.y * .045 ) + sd ).a, n2 = texture2D( uN, vec2( q.x * .4, q.y * g.y * .02 ) + sd * 3. ).b, x = abs( q.x + ( n2 - .5 ) * .5 ), e = smoothstep( 1., .72, abs( q.y ) ) * out2;
          float cut = smoothstep( .26, .14, x + ( n - .5 ) * .40 ), core = smoothstep( .13, .0, x + ( n - .5 ) * .30 ), wide = smoothstep( .95, .3, x + ( n - .5 ) * .9 ), cool = exp( - s / c.a * ( .5 + 2.2 * x ) ), lip = smoothstep( .16, .0, abs( x - .33 + ( n - .5 ) * .34 ) );
          a = max( cut * .86, wide * .30 ) * e; col = vec3( .02, .025, .04 ) * a + vec3( .8, .85, .95 ) * lip * .34 * e + c.rgb * ( core * ( .5 + n ) + cut * .05 * n + lip * .05 ) * cool * e * ${glow.toFixed(2)}; w = 1.; a = max( a, lip * .3 * e );
        } else { if ( r > 1. ) discard; float n = texture2D( uN, q * .3 + sd ).b; a = smoothstep( 1., .2, r + ( n - .5 ) * 1.1 ) * c.a * out2 * smoothstep( 0., .1, u ); w = 1.; col = c.rgb * a; }
        if ( a + max( col.r, max( col.g, col.b ) ) * w < .003 ) discard;
        ${OUT}
      }`
  }), 3);
  let decalEnd = 0;
  /** 地面痕跡。heat 為餘熱維持幾秒；sx、sz 是半長；grow 裂縫每秒長出幾成 */
  function decal(kind, x, z, sx, sz, rot, life, c, k = 1, heat = 1, grow = 5, soot = 1, delay = 0) {
    if (calm() && (kind === DECAL.shock || kind === DECAL.light)) k *= .4;      // 減少動態：不要整片地板一閃
    const o = cr.next(), d = cr.data;
    d[o] = x; d[o + 1] = floor; d[o + 2] = z; d[o + 3] = rot; d[o + 4] = uT.value + delay; d[o + 5] = life; d[o + 6] = kind; d[o + 7] = random();
    d[o + 8] = c[0] * k; d[o + 9] = c[1] * k; d[o + 10] = c[2] * k; d[o + 11] = heat; d[o + 12] = sx; d[o + 13] = sz; d[o + 14] = grow; d[o + 15] = soot;
    decalEnd = max(decalEnd, uT.value + delay + life);
  }

  // ---- 地面刻紋：預警的細節層，刻進鋼板、由下往上透光；同一次繪製也畫範圍邊緣的薄光幕
  const MARKS = 12, RIM = 96, sv = [-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], si = [0, 2, 1, 2, 3, 1], st = [0, 0, 0, 0];
  for (let i = 0; i <= RIM; i++) { sv.push(i / RIM, 0, 0, i / RIM, 1, 0); st.push(1, 1); if (i < RIM) { const o = 4 + i * 2; si.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
  const sg = instanced(sv, si, { rim: [st, 1] }), sd = [0, 1, 2, 3].map((i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4).setUsage(THREE.DynamicDrawUsage); sg.setAttribute(`i${i}`, a); return a; });
  const sm = mesh(sg, shader({
    ...FLAT,
    vertexShader: /* glsl */`
      attribute float rim; attribute vec4 i0, i1, i2, i3; varying vec3 p; varying vec4 s1, s2, s3; varying float edge; varying vec2 wp;
      void main() {
        s1 = i1; s2 = i2; s3 = i3; edge = rim; float R = i1.x, H = i1.y; vec2 q; float y = .05;
        if ( rim < .5 ) { q = i1.z < .5 ? position.xz * R * 1.02 : i1.z < 1.5 ? vec2( position.x * H * 1.03, position.z * R * 1.01 ) : position.xz * ( R + H + .4 ); p = vec3( q, 0. ); }
        else {
          float u = position.x, along;
          if ( i1.z < .5 ) {
            if ( H > 3.14 ) { float a = ( u * 2. - 1. ) * 3.14159265; q = vec2( sin( a ), cos( a ) ) * R; along = a * R; }
            else if ( u < .125 ) { q = vec2( - sin( H ), cos( H ) ) * R * u * 8.; along = R * u * 8. - R; } else if ( u > .875 ) { q = vec2( sin( H ), cos( H ) ) * R * ( 1. - u ) * 8.; along = R * ( u - .875 ) * 8.; }
            else { float a = ( ( u - .125 ) / .75 * 2. - 1. ) * H; q = vec2( sin( a ), cos( a ) ) * R; along = a * R; }
          } else if ( i1.z < 1.5 ) { float f = u * 4., e = fract( f ) * 2. - 1.; q = f < 1. ? vec2( - H, e * R ) : f < 2. ? vec2( e * H, R ) : f < 3. ? vec2( H, - e * R ) : vec2( - e * H, - R ); if ( u > .999 ) q = vec2( - H, - R ); along = f < 1. ? e * R : f < 2. ? e * H : f < 3. ? - e * R : - e * H; }
          else { q = vec2( 0. ); along = 0.; }
          y += position.y * i3.z; p = vec3( along, position.y, 1. );
        }
        float cs = cos( i0.w ), sn = sin( i0.w );
        vec3 at = i0.xyz + vec3( q.x * cs + q.y * sn, y, - q.x * sn + q.y * cs );
        wp = at.xz; gl_Position = projectionMatrix * viewMatrix * vec4( at, 1. );
      }`,
    // p：地面為（橫、朝前）公尺；s1：半徑或半長、半角或半寬、形狀、進度；s2：顏色與濃淡；s3：閃光、經過秒數、光幕高、流向
    fragmentShader: /* glsl */`
      uniform sampler2D uN; varying vec3 p; varying vec4 s1, s2, s3; varying float edge; varying vec2 wp;
      float seg( vec2 q, vec2 a, vec2 b ) { vec2 d = b - a; return length( q - a - d * clamp( dot( q - a, d ) / dot( d, d ), 0., 1. ) ); }
      float px;
      /** 線：寬度不小於一個像素，變寬時照比例變淡 */
      float ln( float d, float w ) { float k = max( w, px * .75 ); return ( 1. - smoothstep( k - px * .5, k + px * .75, abs( d ) ) ) * min( 1., w / k * 1.6 ); }
      void main() {
        float R = s1.x, H = s1.y, T = s3.y, fl = s3.x, w = 1., a = 0.; vec3 C = s2.rgb, col = vec3( 0. );
        if ( edge > .5 ) {
          float v = clamp( p.y, 0., 1. ), n = texture2D( uN, wp * .07 + v * .05 - T * .07 ).a, mote = smoothstep( .60, .84, texture2D( uN, wp * .19 + vec2( v * .10 - T * .13, v * .10 ) ).a );      // 用世界座標取雜訊，繞一圈才不會有接縫
          float i = pow( 1. - v, 2.6 ) * ( .16 + .70 * smoothstep( .35, .8, n ) ) + mote * ( 1. - v ) * .45 + ( 1. - smoothstep( 0., .06, v ) ) * .30;
          col = C * i * ( .55 + .5 * s1.w + 1.4 * fl ) * s2.a * .50; a = ( 1. - exp( - i * 1.1 ) ) * .62 * s2.a;
          float near = smoothstep( .8, 3.2, 1. / gl_FragCoord.w ); col *= near; a *= near;                                  // 第三人稱的鏡頭會穿過光幕，貼近時淡掉，才不會整片粉紅
        } else {
          vec2 z = p.xy; px = max( length( fwidth( z ) ) * .7, .002 ); float r = length( z ), b, go, lit, art = 0., soft = 0.;
          if ( s1.z < .5 ) {
            float th = atan( z.x, z.y ); b = R - r;
            if ( H < 3.14 ) { vec2 e = vec2( sin( H ), cos( H ) ), m = vec2( abs( z.x ), z.y ); float sde = length( m - e * clamp( dot( m, e ), 0., R ) ); b = min( b, abs( th ) <= H ? sde : - sde ); }
            if ( b < -px ) discard;
            if ( s3.w > .5 ) {                                                                    // 吸力：一條條光往尖端流
              float lane = th * 26., id = floor( lane ), h = texture2D( uN, vec2( id * .137, .31 ) ).b, f = fract( r * .085 + T * ( .55 + .8 * h ) + h * 7. ), x = abs( fract( lane ) - .5 ) * r / 26.;
              art = pow( f, 4. ) * 1.5 * smoothstep( 1., .86, f ) * smoothstep( .34, .0, x ) * smoothstep( 1.2, 4., r ) * step( .35, h ) * .75 + ln( abs( fract( r * .22 + T * .9 ) - .5 ) / .22, .035 ) * .22; lit = .8; go = 0.;
            } else {
              float band = min( R * .66, 5.2 ), n = max( 8., floor( R * 3.2 ) ), sec = 6.2831853 / n, q = abs( mod( th + sec * .5, sec ) - sec * .5 ); vec2 f = r * vec2( sin( q ), cos( q ) ), h = vec2( sin( sec * .5 ), cos( sec * .5 ) );
              float r1 = R - .36, r2 = R - band * .42, r3 = R - band;
              art = ln( seg( f, vec2( 0., r1 ), h * r2 ), .028 ) + .8 * ln( seg( f, vec2( 0., r2 ), h * r1 ), .018 ) + .8 * ln( seg( f, vec2( 0., r3 ), h * r2 ), .022 ) + .5 * ln( seg( f, vec2( 0., r2 ), vec2( 0., r3 ) ), .014 ) + .6 * ln( r - r3, .018 );
              float run = pow( fract( r * .30 - T * .85 ), 7. ); art *= .75 + 1.8 * run;
              art += ln( abs( fract( th * R * .8 ) - .5 ) / .8 / max( .4, 1. ), .022 ) * step( b, .30 ) * step( .15, b ) * .8;
              go = s1.w * R; lit = smoothstep( go + px, go - .5, r );
              soft = exp( - abs( r - go ) * ( r < go ? 1.3 : 9. ) ) * step( .001, s1.w ) * .30; art += 1.2 * ln( r - go, .04 ) * step( s1.w, .985 );
            }
          } else if ( s1.z < 1.5 ) {
            float x = abs( z.x ), y = z.y + R; b = min( H - x, min( y, 2. * R - y ) ); if ( b < - px ) discard;
            float c = fract( ( y - x * .75 ) * .28 ) / .28, c2 = fract( ( y + x * .75 ) * .14 + .5 ) / .14;
            art = ln( min( c, 3.571 - c ), .030 ) + .5 * ln( min( c2, 7.143 - c2 ), .016 ) + .7 * ln( x - H * .52, .018 ) + .5 * ln( x, .014 );
            float run = pow( fract( ( y - x * .75 ) * .07 - T * 1.1 ), 5. ); art *= .65 + 2.2 * run; go = s1.w * 2. * R; lit = smoothstep( go + px, go - 2., y ); soft = exp( - abs( y - go ) * ( y < go ? .5 : 6. ) ) * .34; art += 1.2 * ln( y - go, .06 ) * step( s1.w, .985 );
          } else {
            float t = r - R; b = H - abs( t ); if ( b < - px ) discard; float th = atan( z.x, z.y ), n = 48., q = abs( fract( th / 6.2831853 * n ) - .5 ) * 2.;
            art = ln( ( t - ( q - .5 ) * H * 1.5 ) * .8, .035 ) + .5 * ln( ( t + ( q - .5 ) * H * 1.5 ) * .8, .02 ); lit = 1.; soft = smoothstep( - H, H, t ) * .30;
          }
          float in2 = smoothstep( - px, px, b ), rim = ln( b - .07, .045 ) + .65 * ln( b - .34, .016 ), groove = exp( - abs( b - .08 ) * 7. ), glow = exp( - max( b, 0. ) * 1.5 );
          float line = rim * ( 1. + fl * 1.5 ) + art * ( .30 + .70 * lit ) * ( 1. + 2.2 * fl );
          float e = line * .80 + glow * .13 + soft * .34 + fl * .09;
          a = clamp( max( groove * .40 + lit * .08, 1. - exp( - e * 1.5 ) ), 0., .92 ) * in2 * s2.a * ( 1. - .45 * s3.w );      // 光蓋掉底色而不是疊上去：亮地上紅還是紅，不會變成粉色；線的兩側壓暗，像刻進鋼板
          col = ( C * e + vec3( 1. ) * max( C.r, C.b ) * ( rim * .08 + fl * min( line, 1. ) * .30 ) ) * in2 * s2.a;
        }
        col *= ${lite ? '.6' : '1.'};
        if ( a + max( col.r, max( col.g, col.b ) ) < .004 ) discard;
        ${OUT}
      }`
  }), 4);
  let marks = 0;
  /** 每幀重寫一次的刻紋。shape 0 圓或扇形（R 半徑、H 半角）、1 直線（半長、半寬，x、z 是中心）、2 環（半徑、半寬） */
  function mark(shape, x, z, facing, R, H, c, k, progress, flash, age, high = 1, flow = 0) {
    if (marks >= MARKS || k <= .01) return;
    sd[0].setXYZW(marks, x, floor, z, facing); sd[1].setXYZW(marks, R, H, shape, progress); sd[2].setXYZW(marks, c[0], c[1], c[2], k); sd[3].setXYZW(marks, flash, age, high, flow);
    marks++;
  }

  // ---- 殼面：波牆、衝擊罩、風錐、壓縮球、空中的音環，同一片網格彎成不同形狀
  const U = lite ? 64 : 96, VN = 8, hv = [], hi = [];
  for (let j = 0; j <= VN; j++) for (let i = 0; i <= U; i++) { hv.push(i / U, j / VN, i % 2); if (j < VN && i < U) { const o = j * (U + 1) + i; hi.push(o, o + 1, o + U + 1, o + U + 1, o + 1, o + U + 2); } }
  const SHELLS = 14, hg = instanced(hv, hi), hd = [0, 1, 2, 3].map((i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(SHELLS * 4), 4).setUsage(THREE.DynamicDrawUsage); hg.setAttribute(`i${i}`, a); return a; });
  const hm = mesh(hg, shader({
    ...BLEND,
    vertexShader: /* glsl */`
      attribute vec4 i0, i1, i2, i3; uniform float uT; varying vec3 vW, vN; varying vec4 c, k; varying vec2 g;
      void main() {
        float kind = i0.w, a = position.x * 6.2831853, v = position.y, fold = position.z, r0 = i2.x, r1 = i2.y, len = i1.w; vec3 Y = i1.xyz, X = abs( Y.y ) > .99 ? vec3( 1., 0., 0. ) : normalize( cross( vec3( 0., 1., 0. ), Y ) ), Z = cross( X, Y ); vec3 d = X * sin( a ) + Z * cos( a ), o, n = d;
        if ( kind < .5 ) { float z = ( fold - .5 ) * min( r0 * .05, .55 ); o = d * ( r0 + z - v * v * .55 ) + Y * v * len * ( .78 + .44 * fold ); n = normalize( d + ( X * cos( a ) - Z * sin( a ) ) * ( fold - .5 ) * 1.6 ); }      // 摺出稜線的紙牆
        else if ( kind < 1.5 ) { o = d * r0 * ( 1. + ( .05 + .10 * fold ) * v * v ) + Y * v * len * r0 * ( .16 + .42 * fold * fold ); n = normalize( d + ( X * cos( a ) - Z * sin( a ) ) * ( fold - .5 ) * 1.6 ); }      // 往外翻的碎浪
        else if ( kind < 2.5 ) { o = d * mix( r0, r1, v ) + Y * len * v; n = d; }
        else if ( kind < 3.5 ) { float e = ( v - .5 ) * 3.14159; n = d * cos( e ) + Y * sin( e ); o = n * r0; }
        else { o = d * mix( r0, r1, v ); n = Y; }
        vW = i0.xyz + o; vN = n; g = vec2( position.x, v ); c = i3; k = vec4( kind, i2.zw, r0 ); gl_Position = projectionMatrix * viewMatrix * vec4( vW, 1. );
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uN; uniform float uT, uY; varying vec3 vW, vN; varying vec4 c, k; varying vec2 g;
      void main() {
        float kind = k.x, ph = k.y, w = 1., a = 0., v = g.y; vec3 V = cameraPosition - vW; float d = length( V ); V /= d;
        vec3 N = normalize( cross( dFdx( vW ), dFdy( vW ) ) ); float f = 1. - abs( dot( kind < .5 || kind > .5 && kind < 1.5 ? N : normalize( vN ), V ) ), near = smoothstep( .3, 3., d ); vec3 col = vec3( 0. );
        if ( kind < .5 ) {
          vec2 z = vW.xz; float n = texture2D( uN, z * .045 + v * .16 - ph * .12 ).b, s = texture2D( uN, z * .16 + v * .03 - ph * .06 ).a, m = clamp( v, 0., 1. ), fa = fract( g.x * ${U}. ), fw = fwidth( g.x * ${U}. ), hh = max( fwidth( v ) * 1.2, .012 );
          float crest = smoothstep( 1. - hh * 2.2, 1. - hh, m ), halo = pow( m, 14. ), foot = pow( 1. - m, 4. ), face = mod( floor( g.x * ${U}. ), 2. ), crease = 1. - smoothstep( .0, .02 + fw * 1.4, min( fa, 1. - fa ) ), band = pow( .5 + .5 * sin( m * 19. - ph * 11. ), 10. );
          float body = .07 + .22 * face + .34 * pow( f, 2. ) + .40 * smoothstep( .48, .82, s ) * ( 1. - m * .7 ) + .16 * band + crease * .5;
          body *= mix( .55, 1., n ) * ( 1. - .35 * m ) * ( 1. - .7 * foot );
          vec3 R = vec3( 3.0, .22, .07 ); float ft = foot * ( .45 + .9 * n );
          col = c.rgb * ( body * .62 + halo * .55 + crest * 1.3 ) + vec3( 1.5, 1.8, 2.1 ) * crest + R * ft * .62; a = clamp( ( 1. - exp( - body * .9 ) ) * .75 + crest * .6 + halo * .3 + ( 1. - exp( - ft * 1.6 ) ) * .8, 0., .86 );
          col *= c.a * mix( .30, 1., near ); a *= c.a * mix( .30, 1., near );
        } else if ( kind < 1.5 ) {
          float n = texture2D( uN, vec2( g.x * 6., v * .16 - ph * .35 ) ).b, n2 = texture2D( uN, vec2( g.x * 17., v * .06 - ph * .2 ) ).a, m = clamp( v, 0., 1. ), up = pow( 1. - m, 1.4 ), face = mod( floor( g.x * ${U}. ), 2. );
          float e = ( .22 + .30 * face + .9 * smoothstep( .45, .85, n * .6 + n2 * .5 ) ) * up * smoothstep( .15 + .6 * m, .55 + .5 * m, n + .3 * ( 1. - m ) ); col = c.rgb * e * c.a * near; a = min( e * .7, .8 ) * c.a * near;      // 貼地的那圈最濃，往上撕成一條條
        } else if ( kind < 2.5 ) {
          float n = texture2D( uN, vec2( g.x * 4., v * .10 + ph * .32 ) ).a, n2 = texture2D( uN, vec2( g.x * 9., v * .05 + ph * .5 ) ).b, e = smoothstep( .52, .86, n * .55 + n2 * .5 ) * smoothstep( 0., .25, v ) * smoothstep( 1., .55, v ) * ( .35 + .65 * f ); col = c.rgb * e * c.a * near; a = e * .30 * c.a * near * k.z;
        } else if ( kind < 3.5 ) {
          float n = texture2D( uN, vec2( g.x * 2. + v * .7, v * .6 + ph * .7 ) ).b, n2 = texture2D( uN, vec2( g.x * 3. - v * .5, v * .9 - ph ) ).a, e = pow( f, 3. ) * 1.1 + pow( 1. - abs( n - n2 ) * 1.7, 9. ) * ( .30 + .5 * f ) + pow( 1. - f, 4. ) * .25; col = c.rgb * e * c.a * near; a = c.a * near * k.z * ( .25 + .5 * f );
        } else {
          float x = v * 2. - 1., n = texture2D( uN, vec2( g.x * 4., ph * .3 ) ).b, e = ( exp( - x * x * 14. ) + .30 * exp( - x * x * 3. ) ) * ( .55 + .7 * n ) * smoothstep( 1., .8, abs( x ) ); col = c.rgb * e * c.a * near; a = e * .12 * c.a * near;
        }
        col *= ${glow.toFixed(2)};
        if ( a + max( col.r, max( col.g, col.b ) ) < .004 ) discard;
        ${OUT}
      }`
  }), 5);
  let shells = 0;
  /** 每幀重寫一次的殼面。axis 是單位向量；r0、r1 兩端半徑，len 高度或長度；phase 流動；solid 蓋住底色的程度 */
  function shell(kind, x, y, z, ax, ay, az, len, r0, r1, c, k, phase = uT.value, solid = 1) {
    if (shells >= SHELLS || k <= .004) return;
    hd[0].setXYZW(shells, x, y, z, kind); hd[1].setXYZW(shells, ax, ay, az, len); hd[2].setXYZW(shells, r0, r1, phase, solid); hd[3].setXYZW(shells, c[0], c[1], c[2], k);
    shells++;
  }
  const booms = Array.from({ length: 10 }, () => ({ t: 9, life: 1, o: null }));
  /** 自己會長大、淡掉的殼面：{ kind, at, axis, len, from, to, band, c, k, life, delay, pow } */
  function boom(o) { const b = booms.reduce((a, x) => (x.t / x.life > a.t / a.life ? x : a)); b.o = o; b.t = -(o.delay ?? 0); b.life = o.life; }

  // ---- 拖尾：每條一串取樣點，由著色器攤成面向鏡頭的帶子
  const LINES = 16, K = lite ? 12 : 22, tv = LINES * K * 2, tg = new THREE.BufferGeometry(), tp = new THREE.BufferAttribute(new Float32Array(tv * 3), 3), td = new THREE.BufferAttribute(new Float32Array(tv * 4), 4), tc = new THREE.BufferAttribute(new Float32Array(tv * 4), 4), ti = [];
  for (const a of [tp, td, tc]) a.setUsage(THREE.DynamicDrawUsage);
  for (let l = 0; l < LINES; l++) for (let i = 0; i < K - 1; i++) { const o = (l * K + i) * 2; ti.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  tg.setAttribute('position', tp); tg.setAttribute('dir', td); tg.setAttribute('col', tc); tg.setIndex(ti);
  const tm = mesh(tg, shader({
    ...BLEND,
    vertexShader: 'attribute vec4 dir, col; varying vec4 c; varying vec2 q; void main(){ vec3 e = position - cameraPosition; float d = length( e ); vec3 n = cross( dir.xyz, e ); float l = length( n ); q = vec2( dir.w > 0. ? 1. : -1., col.w ); c = vec4( col.rgb, smoothstep( .4, 2.5, d ) ); vec3 p = position + ( l > 1e-5 ? n / l : vec3( 0. ) ) * dir.w; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. ); }',
    fragmentShader: `uniform sampler2D uN; uniform float uT; varying vec4 c; varying vec2 q; void main(){ float x = abs( q.x ), k = 1. - q.y, n = texture2D( uN, vec2( q.x * .12, q.y * .35 - uT * .6 ) ).b, e = exp( - x * x * 5. ) * k, core = exp( - x * x * 60. ) * k * k, w = ( e * ( .25 + .75 * smoothstep( .25 + q.y * .3, .8, n ) ) * .8 + core * 1.4 ) * c.a, a = e * .10; vec3 col = mix( c.rgb, vec3( max( c.r, max( c.g, c.b ) ) ), core * .6 ) * ${glow.toFixed(2)}; if ( w < .003 ) discard; ${OUT} }`
  }), 6);
  const lines = Array.from({ length: LINES }, () => ({ pts: new Float32Array(K * 4), n: 0, head: 0, wide: .3, ttl: .4, c: [1, 1, 1], live: false, on: false }));
  const trail = {
    /** 開一條新的拖尾；沒有空位時回傳 -1 */
    open(c, wide, ttl) { const i = lines.findIndex((l) => !l.live); if (i < 0) return -1; Object.assign(lines[i], { n: 0, head: 0, wide, ttl, c, live: true, on: true }); return i; },
    push(i, p) { const l = lines[i]; if (!l?.on) return; const o = l.head * 4, q = l.pts; q[o] = p.x; q[o + 1] = p.y; q[o + 2] = p.z; q[o + 3] = uT.value; l.head = (l.head + 1) % K; l.n = min(K, l.n + 1); },
    /** 停止取樣，剩下的部分自己淡掉 */
    close(i) { if (lines[i]) lines[i].on = false; }
  };
  function drawTrails() {
    let any = false;
    const X = tp.array, D = td.array, C = tc.array;
    for (let l = 0; l < LINES; l++) {
      const a = lines[l], base = l * K * 2;
      if (!a.live && !a.dirty) continue;
      let alive = 0;
      for (let i = 0; i < K; i++) {
        const o = (base + i * 2), s = ((a.head - 1 - min(i, a.n - 1)) % K + K) % K * 4, e = ((a.head - 1 - min(i + 1, a.n - 1)) % K + K) % K * 4, f = ((a.head - 1 - max(0, min(i - 1, a.n - 1))) % K + K) % K * 4;
        const age = a.n ? min(1, (uT.value - a.pts[s + 3]) / a.ttl) : 1, w = a.live && a.n > 1 ? a.wide * (1 - age) ** .7 : 0;
        if (age < 1) alive++;
        for (let h = 0; h < 2; h++) {
          const j = o + h;
          X[j * 3] = a.pts[s]; X[j * 3 + 1] = a.pts[s + 1]; X[j * 3 + 2] = a.pts[s + 2];
          D[j * 4] = a.pts[f] - a.pts[e]; D[j * 4 + 1] = a.pts[f + 1] - a.pts[e + 1]; D[j * 4 + 2] = a.pts[f + 2] - a.pts[e + 2]; D[j * 4 + 3] = h ? w : -w;
          C[j * 4] = a.c[0]; C[j * 4 + 1] = a.c[1]; C[j * 4 + 2] = a.c[2]; C[j * 4 + 3] = age;
        }
      }
      a.dirty = a.live;
      if (!alive && !a.on) a.live = false;
      any = true;
    }
    tm.visible = any;
    if (any) tp.needsUpdate = td.needsUpdate = tc.needsUpdate = true;
  }

  // ---- 飛刃：由背上射向高空，再打著旋落下，插在地上低鳴後碎開
  const LANCES = 14, L = 4.4, lv = [];
  { const tri = (a, b, c) => lv.push(...a, ...b, ...c), quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); }, rim = (y, w, t) => [[w, y, 0], [0, y, t], [-w, y, 0], [0, y, -t]];
    const cut = [rim(.55, .11, .035), rim(1.15, .20, .05), rim(1.35, .085, .07), rim(2.9, .06, .055), rim(3.2, .11, .05)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri([0, 0, 0], cut[0][i], cut[0][j]); for (let k = 0; k < cut.length - 1; k++) quad(cut[k][i], cut[k + 1][i], cut[k + 1][j], cut[k][j]); tri(cut[4][i], [0, L, 0], cut[4][j]); }
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, c = cos(a), s = sin(a), p = (r, y, o = 0) => [c * r - s * o, y, s * r + c * o]; quad(p(.05, 1.9), p(.05, 2.7), p(.34, 3.75, .03), p(.20, 2.55, .05)); } }      // 矛頭、細桿、尾端四片收攏的摺翼
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lv, 3));
  const heat = new THREE.InstancedBufferAttribute(new Float32Array(LANCES), 1), lm = new THREE.InstancedMesh(lg, shader({
    side: THREE.DoubleSide,
    vertexShader: 'attribute float heat; varying vec3 vW; varying float h, y; void main(){ vec4 p = instanceMatrix * vec4( position, 1. ); vW = p.xyz; h = heat; y = position.y; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `${STEEL} uniform float uT; varying vec3 vW; varying float h, y; void main(){ vec3 V = normalize( cameraPosition - vW ), N = normalize( cross( dFdx( vW ), dFdy( vW ) ) ); if ( dot( N, V ) < 0. ) N = - N; vec3 col = steel( N, V, vec3( .50, .54, .62 ) * ( y > 1.2 && y < 2.9 ? .55 : 1. ) ) + vec3( .22, .85, 2.9 ) * h * ( .03 + .45 * pow( 1. - abs( dot( N, V ) ), 2.5 ) + .55 * smoothstep( 1.0, 0., y ) + .9 * smoothstep( .05, .0, abs( y - 1.25 ) ) + .5 * smoothstep( 2.1, 2.7, y ) ) * ${glow.toFixed(2)}; gl_FragColor = vec4( col, 1. );\n${TAIL} }`
  }), LANCES);
  lg.setAttribute('heat', heat);
  Object.assign(lm, { frustumCulled: false, visible: false, castShadow: false });
  group.add(lm);
  const lances = [], M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), Qs = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  function lance(o) { if (lances.length < LANCES) lances.push({ from: new THREE.Vector3(), t: 0, line: -1, state: 0, spin: random() * 6, side: (random() < .5 ? -1 : 1) * (.35 + .3 * random()), ...o }); }
  /** o：{ get(out) 刀尖現在的位置, x, z, launch, hit, tilt, onLaunch, onHit, onBreak } 秒數都從出招算起 */
  function drawLances(dt, eye, view) {
    let n = 0;
    for (let i = lances.length - 1; i >= 0; i--) {
      const a = lances[i], t = a.t += dt, fall = .42, stay = 1.7;
      if (t < a.launch) continue;
      if (!a.state) { a.state = 1; a.get(a.from); a.line = trail.open([.30, 1.05, 3.0], .34, .34); a.onLaunch?.(a.from); }
      let hot = 1.3;
      if (t < a.hit - fall) {                                       // 上升：很快離開視野
        const k = (t - a.launch) / max(.12, a.hit - fall - a.launch), e = 1 - (1 - min(1, k)) ** 2;
        V.copy(a.from); V.x += (a.x - a.from.x) * .25 * e; V.z += (a.z - a.from.z) * .25 * e; V.y += 27 * e;
        W.set((a.x - a.from.x) * .1, 12, (a.z - a.from.z) * .1).normalize().negate();
      } else {
        if (a.state === 1) {
          a.state = 2; trail.close(a.line);
          const gx = a.x - eye.x, gz = a.z - eye.z;                  // 落點就在眼前時往前挪一點，仍在紅圈裡；不然整個畫面只剩一根柱子
          if (hypot(gx, gz) < 1.7) { const h = view ? atan2(-view.matrixWorld.elements[8], -view.matrixWorld.elements[10]) + a.side : 0; a.x = eye.x + sin(h) * 2.1; a.z = eye.z + cos(h) * 2.1; }
          a.line = trail.open([.30, 1.05, 3.0], .40, .30); }
        const k = min(1, (t - a.hit + fall) / fall), h = 30 * (1 - k) * (1 - .35 * k);
        W.set(sin(a.tilt), 3.2, cos(a.tilt)).normalize();
        V.set(a.x, floor - .55, a.z).addScaledVector(W, h);
      }
      const stuck = t >= a.hit;
      if (stuck) {
        if (a.state === 2) { a.state = 3; trail.close(a.line); a.onHit?.(a.x, a.z); if (eye && hypot(eye.x - a.x, eye.z - a.z) < 2.8) a.t = a.hit + stay - .22; }      // 插在眼前會擋住視線，馬上碎掉
        const s = a.t - a.hit; hot = .25 + 1.5 * exp(-s * 4) + max(0, s - stay + .5) * 3 + .12 * sin(s * 30);
        if (s >= stay) { a.onBreak?.(a.x, a.z, W); lances.splice(i, 1); continue; }
        V.addScaledVector(W, .035 * sin(s * 70) * exp(-s * 5));
        Qt.setFromUnitVectors(up, W);
      } else { trail.push(a.line, V); Qt.setFromUnitVectors(up, W); }
      Qs.setFromAxisAngle(up, a.spin + (stuck ? a.hit : t) * 17);
      heat.setX(n, hot);
      lm.setMatrixAt(n++, M.compose(V, Qt.multiply(Qs), one));
    }
    lm.count = n; lm.visible = n > 0;
    if (n) lm.instanceMatrix.needsUpdate = heat.needsUpdate = true;
  }

  const api = {
    put, shard, decal, mark, shell, boom, trail, lance, many, lite, anchors: uA.value, tex,
    get t() { return uT.value; }, get quiet() { return calm(); },
    /** 依畫質與減少動態設定決定要產生幾顆 */
    count(n) { const k = n * many * (calm() ? .5 : 1); return Math.floor(k) + (random() < k % 1 ? 1 : 0); },
    begin() { marks = shells = 0; },
    end(dt, camera, eye) {
      uT.value += dt;
      drawLances(dt, eye, camera);
      drawTrails();
      for (const b of booms) {
        if (b.t >= b.life) continue;
        b.t += dt;
        if (b.t < 0 || b.t >= b.life) continue;
        const o = b.o, u = b.t / b.life, e = 1 - (1 - u) ** (o.pow ?? 2.4), r = o.from + (o.to - o.from) * e, A = o.axis;
        shell(o.kind, o.at.x, o.at.y, o.at.z, A ? A.x : 0, A ? A.y : 1, A ? A.z : 0, (o.len ?? 1) * (o.rise ? e : 1), o.kind === SHELL.ring ? max(.01, r - (o.band ?? 1)) : r, r + (o.kind === SHELL.ring ? (o.band ?? 1) : 0), o.c, o.k * (1 - u) ** 1.6 * (calm() ? .45 : 1), uT.value, o.solid ?? 1);
      }
      sg.instanceCount = marks; sm.visible = marks > 0; if (marks) for (const a of sd) a.needsUpdate = true;
      hg.instanceCount = shells; hm.visible = shells > 0; if (shells) for (const a of hd) a.needsUpdate = true;
      pr.flush(); dr.flush(); cr.flush();
      pm.visible = uT.value < partEnd; dm.visible = uT.value < debrisEnd; cm.visible = uT.value < decalEnd;
      if (camera) { V.copy(SUN_DIR).transformDirection(camera.matrixWorldInverse); uS.value.set(V.x, V.y); }
    },
    clear() { pr.clear(); dr.clear(); cr.clear(); partEnd = debrisEnd = decalEnd = 0; lances.length = 0; for (const l of lines) { l.live = l.on = false; } for (const b of booms) b.t = b.life = 1; marks = shells = 0; },
    dropLances() { for (const a of lances) trail.close(a.line); lances.length = 0; },
    dispose() { for (const m of meshes) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); } lg.dispose(); lm.material.dispose(); lm.dispose(); lm.removeFromParent(); tex.dispose(); plates.dispose(); }
  };
  return api;
}
