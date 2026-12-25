// SAO 100 Floors — Floor 003：地表、植被、霧與腳下影子（MIT）
// 都在顯示卡上算：草與蕨固定一批實例，跟著鏡頭循環擺放，CPU 不必每幀剔除；霧、螢光、落葉、雨也由頂點著色器推動。
// 貼圖以相對路徑引用倉庫既有素材，不複製（授權見 README §9）：
//   floor-074/world/textures 的林地與葉片圖集（該層自製，CC BY-SA 4.0）、floor-046/textures 的泥地與岩石（Poly Haven，CC0）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOOK, NOISE, uTime, uWind, patchMat, lite, upLit, translucent, fogAdd } from './look.js?v=1';

const F74 = '../floor-074/world/textures/', F46 = '../floor-046/textures/';
const URLS = { leaf: F74 + 'foliage_top.webp', plant: F74 + 'foliage_bottom.webp', soil: F74 + 'forest_a.webp', soilN: F74 + 'forest_n.webp', mud: F46 + 'mud_diff.webp', mudN: F46 + 'mud_nor.webp', rock: F46 + 'rock_diff.webp', rockN: F46 + 'rock_nor.webp' };
export function setTextureUrls(o) { Object.assign(URLS, o); }
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; // 自己的亂數序列：不動到樹木與碰撞的既有排列

// ------------------------------------------------------------------ 貼圖：讀不到檔案時改用簡單的畫布圖，場景仍可玩
const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
const flat = (rgb) => () => paint(4, 4, (g) => { g.fillStyle = rgb; g.fillRect(0, 0, 4, 4); });
const atlasFallback = (kind) => () => paint(1024, 512, (g) => { const r = rng(kind === 'leaf' ? 71 : 93); // 與圖集相同的格位：每格 256×256，左邊兩欄留空
  for (let c = 1; c < 4; c++) for (let row = 0; row < 2; row++) { const x0 = c * 256, y0 = row * 256; for (let i = 0; i < 260; i++) { g.save(); const hue = 78 + r() * 34, li = 16 + r() * 22; g.fillStyle = g.strokeStyle = `hsl(${hue},38%,${li}%)`;
    if (kind === 'leaf') { const a = r() * 6.283, d = Math.sqrt(r()) * 112; g.translate(x0 + 128 + Math.cos(a) * d, y0 + 128 + Math.sin(a) * d); g.rotate(r() * 6.283); g.beginPath(); g.ellipse(0, 0, 9 + r() * 5, 4 + r() * 2, 0, 0, 7); g.fill(); }
    else if (row === 1 && c === 3) { g.lineWidth = 2; const x = x0 + 20 + r() * 216; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (r() - 0.5) * 14, y0 + 60 + r() * 180); g.stroke(); }
    else if (i < 70) { g.lineWidth = 2 + r() * 2; const x = x0 + 40 + r() * 176, l = (r() - 0.5) * 90; g.beginPath(); g.moveTo(x, y0 + 256); g.quadraticCurveTo(x + l * 0.2, y0 + 140, x + l, y0 + 40 + r() * 110); g.stroke(); } g.restore(); } } });
const FALL = { leaf: atlasFallback('leaf'), plant: atlasFallback('plant'), soil: flat('#3d3a22'), soilN: flat('#8080ff'), mud: flat('#4a3f33'), mudN: flat('#8080ff'), rock: flat('#8d857a'), rockN: flat('#8080ff') };
const TEX = {}, waits = [], failed = []; let loadCount = 0;
export function texture(id) {
  if (TEX[id]) return TEX[id]; const srgb = !/N$/.test(id), t = TEX[id] = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.name = id;
  if (id === 'leaf' || id === 'plant') { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 2; }
  const job = new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => { const done = () => { t.image = im; t.needsUpdate = true; loadCount++; res(id); }; im.decode ? im.decode().then(done, done) : done(); }; im.onerror = () => { failed.push(id); t.image = FALL[id](); t.needsUpdate = true; res(id); }; im.src = URLS[id]; }); job.id = id; waits.push(job);
  return t;
}
const COPIES = {};
export function textureRep(id, x, y = x) { const k = id + x + '_' + y; if (COPIES[k]) return COPIES[k]; const src = texture(id), t = COPIES[k] = src.clone(); t.repeat.set(x, y); t.version = 0; waits.push(waits.find(w => w.id === id).then(() => { t.needsUpdate = true; })); return t; }
export const texturesReady = () => Promise.all(waits);
export const textureStatus = () => ({ loaded: loadCount, failed: [...failed], list: Object.values(TEX) });

// 圖集格位（四欄兩列，左一欄是樹皮條）
const cell = (c, r) => { const i = 0.004; return [c * 0.25 + i, (1 - r) * 0.5 + i, 0.25 - i * 2, 0.5 - i * 2]; };
export const CELL = { grass: cell(1, 0), dry: cell(2, 0), fern: cell(3, 0), blue: cell(1, 1), white: cell(2, 1), vine: cell(3, 1), leafA: cell(1, 0), leafB: cell(2, 0), leafC: cell(3, 0), cypress: cell(1, 1), spruce: cell(2, 1), olive: cell(3, 1) };

// ------------------------------------------------------------------ 地面：林地＋泥徑。小徑用解析式算距離，邊緣自然破碎，不必再疊一層透明帶子
const rot2 = (a) => `mat2( ${Math.cos(a).toFixed(4)}, ${Math.sin(a).toFixed(4)}, ${(-Math.sin(a)).toFixed(4)}, ${Math.cos(a).toFixed(4)} )`;
export const PATH_GLSL = `
  float f3Seg( vec2 p, vec2 a, vec2 b ) { vec2 d = b - a; return distance( p, a + d * clamp( dot( p - a, d ) / dot( d, d ), 0.0, 1.0 ) ); }
  float f3Path( vec2 p ) { float s = cos( p.y / 60.0 ) * 0.36667 - 0.08, m = abs( p.x - sin( p.y / 60.0 ) * 22.0 + p.y * 0.08 ) / sqrt( 1.0 + s * s ) + max( max( - 80.0 - p.y, p.y - 390.0 ), 0.0 );
    if ( p.y < - 70.0 ) m = min( m, min( f3Seg( p, vec2( -9.0, -80.0 ), vec2( -31.0, -104.0 ) ), f3Seg( p, vec2( -31.0, -104.0 ), vec2( -42.3, -122.4 ) ) ) + 0.35 ); return m; }`;
export const uWet = { value: 0 };
const wetSheen = `
      { vec3 vd = normalize( vFogWorld - cameraPosition ), nW = normalize( vec3( gN.x * 0.22, 1.0, gN.y * 0.22 ) ), rd = reflect( vd, nW ); float fr = 0.03 + 0.97 * pow( 1.0 - clamp( - dot( vd, nW ), 0.0, 1.0 ), 4.0 );
        totalEmissiveRadiance += f3FogCol( normalize( rd + vec3( 0.0, 0.12, 0.0 ) ) ) * ( fr * gWet * 0.60 );
        #if NUM_DIR_LIGHTS > 0
          totalEmissiveRadiance += directionalLights[ 0 ].color * ( f3Sun( vFogWorld ) * pow( max( dot( rd, fogSun.xyz ), 0.0 ), 60.0 ) * gWet * 0.28 );
        #endif
        totalEmissiveRadiance += f3Field( vFogWorld, normalize( rd * 0.4 + vec3( 0.0, 0.6, 0.0 ) ) ) * ( fr * gWet * 0.5 + 0.012 * gWet ); }`;
const terrain = (kind) => (sh) => { const pass = kind === 'pass';
  Object.assign(sh.uniforms, { tSoil: { value: texture('soil') }, tSoilN: { value: texture('soilN') }, tMud: { value: texture('mud') }, tMudN: { value: texture('mudN') }, uWet }); if (pass) Object.assign(sh.uniforms, { tRock: { value: texture('rock') }, tRockN: { value: texture('rockN') } });
  if (pass) { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTN; varying vec2 vTU;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vTN = normal; vTU = uv;'); }
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tSoil; uniform sampler2D tSoilN; uniform sampler2D tMud; uniform sampler2D tMudN; uniform float uWet; ${pass ? 'uniform sampler2D tRock; uniform sampler2D tRockN; varying vec3 vTN; varying vec2 vTU;' : ''} ${pass ? '' : PATH_GLSL}`)
    .replace('#include <map_fragment>', `
      vec2 gp = vFogWorld.xz; vec4 g1 = texture2D( uNoise, gp * 0.0171 ), g2 = texture2D( uNoise, gp * 0.113 + 0.31 );
      ${pass ? 'float gPath = 0.0;' : 'float gPath = 1.0 - smoothstep( 1.05, 2.25, f3Path( gp ) + ( g2.r - 0.5 ) * 1.7 + ( g2.g - 0.5 ) * 0.8 );'}
      vec2 gu = gp * 0.235, gv = ${rot2(0.62)} * gp * 0.087;
      vec3 sA = texture2D( tSoil, gu ).rgb, sB = texture2D( tSoil, gv ).rgb, soil = mix( sA, sB, 0.22 + 0.42 * g1.g );
      float sl = dot( soil, vec3( 0.3, 0.6, 0.1 ) ), mossy = smoothstep( 0.36, 0.66, g1.r * 0.55 + g2.r * 0.45 );
      soil = mix( soil * ${pass ? 'vec3( 0.86, 0.86, 0.72 )' : 'vec3( 0.80, 0.74, 0.62 )'}, ( sl * 1.35 + 0.012 ) * ${pass ? 'vec3( 0.86, 1.08, 0.46 )' : 'vec3( 0.66, 0.92, 0.36 )'}, ${pass ? '0.30 + 0.55 * mossy' : '0.12 + 0.62 * mossy'} );
      soil *= 0.62 + 0.76 * g2.g;
      vec3 mud = texture2D( tMud, gp * 0.29 ).rgb; mud *= vec3( 1.10, 0.98, 0.84 ) * ( 0.72 + 0.6 * g2.r );
      float gWet = clamp( gPath * smoothstep( 0.50, 0.64, g1.b * 0.42 + g2.b * 0.58 + uWet * 0.22 ) + uWet * 0.30 * ( 1.0 - gPath * 0.3 ), 0.0, 1.0 );
      vec3 gC = mix( soil, mud, gPath ); gC *= mix( 1.0, 0.50, gWet );
      vec3 gN = mix( texture2D( tSoilN, gu ).xyz, texture2D( tMudN, gp * 0.29 ).xyz, gPath ) * 2.0 - 1.0; gN.xy *= mix( 1.15, 0.3, gWet );
      ${pass ? `vec3 tn = normalize( vTN ); float steep = 1.0 - smoothstep( 0.60, 0.84, tn.y + ( g2.r - 0.5 ) * 0.5 ), strata = 0.80 + 0.34 * texture2D( uNoise, vec2( gp.x + gp.y, 0.0 ) * 0.004 + vec2( 0.0, vFogWorld.y * 0.045 ) ).g;
      vec3 rk = texture2D( tRock, vTU * 0.92 ).rgb * 0.62 + texture2D( tRock, vTU * 0.27 + 0.4 ).rgb * 0.42; float rl = dot( rk, vec3( 0.3, 0.6, 0.1 ) ); rk = mix( vec3( rl ), rk, 0.55 ) * vec3( 0.62, 0.62, 0.60 ) * strata * ( 0.55 + 0.75 * g1.g );
      float drip = smoothstep( 0.50, 0.80, texture2D( uNoise, vec2( ( gp.x + gp.y ) * 0.035, vFogWorld.y * 0.012 ) ).a ) * smoothstep( 26.0, 2.0, vFogWorld.y ); rk = mix( rk, rl * vec3( 0.42, 0.56, 0.26 ), drip * 0.72 ); rk *= mix( 0.50, 1.0, smoothstep( 0.0, 3.5, vFogWorld.y ) );
      gC = mix( gC, rk, steep ); gWet *= 1.0 - steep;` : ''}
      diffuseColor.rgb *= gC;`)
    .replace('#include <normal_fragment_maps>', pass ? `
      { vec3 rn = texture2D( tRockN, vTU * 0.92 ).xyz * 2.0 - 1.0; vec3 up = normalize( tn + vec3( gN.x, 0.0, gN.y ) * 0.55 ); vec3 tg = abs( tn.x ) > abs( tn.z ) ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 ); vec3 wl = normalize( tn + ( tg * rn.x + vec3( 0.0, 1.0, 0.0 ) * rn.y ) * 1.15 ); normal = normalize( ( viewMatrix * vec4( mix( up, wl, steep ), 0.0 ) ).xyz ); }`
      : 'normal = normalize( ( viewMatrix * vec4( normalize( vec3( gN.x, max( gN.z, 0.3 ), gN.y ) ), 0.0 ) ).xyz );')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + wetSheen);
};
export const groundMaterial = () => lite({ color: 0xffffff }, 'f3ground', [terrain('forest')]);
export const cliffMaterial = () => lite({ color: 0xffffff }, 'f3cliff', [terrain('pass')]);
// 小路帶子（隘口）：泥地貼圖用世界座標取樣，左右兩緣以雜訊撕碎
export const trackMaterial = () => lite({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }, 'f3track', [(sh) => { Object.assign(sh.uniforms, { tMud: { value: texture('mud') }, tMudN: { value: texture('mudN') }, uWet });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTU;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vTU = uv;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tMud; uniform sampler2D tMudN; uniform float uWet; varying vec2 vTU;')
    .replace('#include <map_fragment>', `vec2 gp = vFogWorld.xz; vec4 g1 = texture2D( uNoise, gp * 0.0171 ), g2 = texture2D( uNoise, gp * 0.113 + 0.31 ); float ed = min( vTU.x, 1.0 - vTU.x ) * 2.0;
      diffuseColor.a *= smoothstep( 0.10, 0.52, ed + ( g2.r - 0.5 ) * 0.62 + ( g2.g - 0.5 ) * 0.25 ); float gWet = clamp( smoothstep( 0.52, 0.66, g1.b * 0.42 + g2.b * 0.58 + uWet * 0.22 ) * smoothstep( 0.4, 0.8, ed ), 0.0, 1.0 );
      vec3 gN = texture2D( tMudN, gp * 0.29 ).xyz * 2.0 - 1.0; diffuseColor.rgb *= texture2D( tMud, gp * 0.29 ).rgb * vec3( 1.10, 0.98, 0.84 ) * ( 0.72 + 0.6 * g2.r ) * mix( 1.0, 0.5, gWet );`)
    .replace('#include <normal_fragment_maps>', 'normal = normalize( ( viewMatrix * vec4( normalize( vec3( gN.x, max( gN.z, 0.3 ), gN.y ) ), 0.0 ) ).xyz );')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + wetSheen); }]);

// 石板的潮濕反光（大廳與廣場）：積水處變暗、映出附近的火光與主光
export const wetStone = ({ wet = 0.7, scale = 0.06 } = {}) => (sh) => { sh.fragmentShader = sh.fragmentShader
  .replace('#include <map_fragment>', `#include <map_fragment>
      vec4 wn = texture2D( uNoise, vFogWorld.xz * ${scale.toFixed(3)} ), wm = texture2D( uNoise, vFogWorld.xz * 0.19 + 0.4 ); float gUp = smoothstep( 0.72, 0.95, inverseTransformDirection( normalize( vNormal ), viewMatrix ).y ), gWet = smoothstep( 0.40, 0.70, wn.b * 0.6 + wm.g * 0.4 ) * ${wet.toFixed(2)} * gUp; diffuseColor.rgb *= mix( 1.0, 0.55, gWet ) * ( 0.66 + 0.62 * wn.r );`)
  .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 vd = normalize( vFogWorld - cameraPosition ), nW = normalize( mix( vec3( 0.0, 1.0, 0.0 ), inverseTransformDirection( normal, viewMatrix ), 0.34 ) ), rd = reflect( vd, nW ); float fr = 0.04 + 0.96 * pow( 1.0 - clamp( - dot( vd, nW ), 0.0, 1.0 ), 4.0 );
        totalEmissiveRadiance += ( f3FogCol( rd ) * 0.5 + f3Field( vFogWorld + rd * 3.4, vec3( 0.0, 1.0, 0.0 ) ) * 0.9 + f3Field( vFogWorld + rd * 8.0, vec3( 0.0, 1.0, 0.0 ) ) * 0.7 ) * ( fr * ( 0.16 * gUp + gWet ) );
        #if NUM_DIR_LIGHTS > 0
          totalEmissiveRadiance += directionalLights[ 0 ].color * ( f3Sun( vFogWorld ) * pow( max( dot( rd, fogSun.xyz ), 0.0 ), 40.0 ) * ( 0.05 * gUp + gWet * 0.4 ) );
        #endif
      }`); };

// ------------------------------------------------------------------ 環繞鏡頭的草、蕨、花與灌木
export const uPlayer = { value: new THREE.Vector3() };
// 壓低草叢的圓：前三格是銅鈴的站位圈，其餘給攻擊預警用，危險範圍才不會被草蓋住（xz、半徑、強度）
export const FLAT = 8;
export const uFlat = { value: Array.from({ length: FLAT }, () => new THREE.Vector4(0, 0, 0, 0)) };
const FLAT_GLSL = `uniform vec4 uFlat[ ${FLAT} ];
    float f3Flat( vec2 p ) { float m = 1.0; for ( int i = 0; i < ${FLAT}; i ++ ) m = min( m, 1.0 - uFlat[ i ].w * ( 1.0 - smoothstep( uFlat[ i ].z, uFlat[ i ].z + 0.9, distance( p, uFlat[ i ].xy ) ) ) ); return m; }`;
const scatterVert = (clear) => (sh, uRing, uRoom) => {
  Object.assign(sh.uniforms, { uRing, uRoom, uPlayer, uWind, uFlat });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
    attribute vec4 aBase; attribute vec4 aSize; attribute vec4 aUv; uniform vec4 uRing; uniform vec2 uRoom; uniform vec3 uPlayer; uniform vec2 uWind; uniform sampler2D uNoise; uniform float uClock; varying vec4 vPlant; ${PATH_GLSL} ${FLAT_GLSL}
    float f3Room( vec2 p, float w ) { ${clear} }`)
    .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = aUv.xy + uv * aUv.zw;')
    .replace('#include <begin_vertex>', `
      vec2 rw = uRing.xy + mod( aBase.xy - uRing.xy + uRing.z * 0.5, uRing.z ) - uRing.z * 0.5; float rh = uRing.z * 0.5;
      vec4 rn = textureLod( uNoise, rw * 0.0135, 0.0 ); float rk = smoothstep( 1.0, 0.80, length( rw - uRing.xy ) / rh ) * f3Room( rw, ( rn.g - 0.5 ) * 2.0 );
      rk *= step( aBase.w, uRing.w * mix( 0.45, 1.25, rn.r ) ); vec2 cd = rw - ( cameraPosition.xz - modelMatrix[ 3 ].xz ); rk *= smoothstep( aSize.w * 0.45, aSize.w, length( cd ) ) * mix( 0.13, 1.0, f3Flat( rw ) );
      float rs = rk < 0.12 ? 0.0 : rk * aSize.z, ca = cos( aBase.z ), sa = sin( aBase.z ); vec3 lp = vec3( position.x * aSize.x, position.y * aSize.y, position.z * aSize.x ) * rs;
      vec3 transformed = vec3( lp.x * ca - lp.z * sa, lp.y, lp.x * sa + lp.z * ca ); float by = position.y * position.y, wl = length( uWind );
      vec2 bend = vec2( sin( uClock * 1.7 + rw.x * 0.45 + rw.y * 0.31 ), cos( uClock * 1.35 + rw.y * 0.52 ) ) * ( 0.035 + wl * 0.035 ) + uWind * 0.05;
      vec2 pd = rw - uPlayer.xz; float pl = length( pd ); bend += pd / max( pl, 0.05 ) * smoothstep( 1.15, 0.25, pl ) * 0.55; // 走過去時草會被撥開
      transformed.xz += bend * by * aSize.y * rs; transformed.y -= ( dot( bend, bend ) * by * 0.5 + 0.05 ) * aSize.y * rs; transformed.xz += rw;
      vPlant = vec4( position.y, 0.78 + 0.44 * fract( aBase.w * 13.7 ), rn.b, 0.0 );`)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize( vec3( normal.x * cos( aBase.z ) - normal.z * sin( aBase.z ), normal.y, normal.x * sin( aBase.z ) + normal.z * cos( aBase.z ) ) );\n#ifdef USE_TANGENT\n vec3 objectTangent = vec3( tangent.xyz );\n#endif');
};
const plantFrag = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPlant;').replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.a *= ( 1.0 + min( vFogDepth * 0.03, 0.9 ) ) * smoothstep( -0.02, 0.13, vPlant.x + 0.03 ); diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ), diffuseColor.rgb, 0.80 ) * mix( 0.24, 1.06, smoothstep( 0.0, 0.62, vPlant.x ) ) * vPlant.y * mix( vec3( 0.50, 0.66, 0.54 ), vec3( 0.80, 0.80, 0.54 ), vPlant.z );`); }; // 根部壓暗，看起來像長在土裡
export function scatter(parent, { geo, tex, count, size, kinds, clear, gap = [1.5, 3], alphaTest = 0.36, seed = 11, glow = 0.55 }) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]);
  const r = rng(seed), n = Math.ceil(Math.sqrt(count)), N = n * n, base = new Float32Array(N * 4), sz = new Float32Array(N * 4), uv = new Float32Array(N * 4), sum = kinds.reduce((a, k) => a + k.p, 0), st = size / n;
  const order = Array.from({ length: N }, (_, i) => i); for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (let i = 0; i < N; i++) { const c = order[i]; let q = r() * sum, k = kinds[0]; for (const t of kinds) { if ((q -= t.p) <= 0) { k = t; break; } } const s = 0.72 + r() * 0.56;
    base.set([(c % n + r()) * st, (Math.floor(c / n) + r()) * st, r() * 6.283, (i + 0.5) / N], i * 4); sz.set([k.w, k.h * (0.82 + r() * 0.4), s, k.near ?? 0.7], i * 4); uv.set(k.uv || [0, 0, 1, 1], i * 4); }
  g.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 4)); g.setAttribute('aSize', new THREE.InstancedBufferAttribute(sz, 4)); g.setAttribute('aUv', new THREE.InstancedBufferAttribute(uv, 4)); g.instanceCount = N;
  const uRing = { value: new THREE.Vector4(0, 0, size, 1) }, uRoom = { value: new THREE.Vector2(...gap) }, vert = scatterVert(clear);
  const m = lite({ map: texture(tex), alphaTest, side: THREE.DoubleSide, alphaToCoverage: true }, 'f3plant', [(sh) => vert(sh, uRing, uRoom), plantFrag, upLit, translucent(glow)]);
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; parent.add(mesh);
  return { mesh, uRing, N, setDensity(k) { g.instanceCount = Math.max(1, Math.ceil(N * Math.min(1, k))); }, center(x, z) { uRing.value.x = x; uRing.value.y = z; } };
}
// 十字草片：底邊在 0、高 1、寬 1
export function tuftGeo(quads = 2, seg = 2, lean = 0.16) { const list = []; for (let k = 0; k < quads; k++) { const p = new THREE.PlaneGeometry(1, 1, 1, seg); p.translate(0, 0.5, 0); const a = p.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, a.getY(i) * a.getY(i) * lean); p.rotateY(k * Math.PI / quads + 0.3); const n = p.attributes.normal; for (let i = 0; i < n.count; i++) { const v = V(n.getX(i) * 0.4, 1, n.getZ(i) * 0.4).normalize(); n.setXYZ(i, v.x, v.y, v.z); } list.push(p); } return mergeGeometries(list, false); }
// 固定位置的植物（隘口）：一般實例網格用的同款材質；cellGeo 把幾何的 UV 對到圖集某一格
export function cellGeo(geo, c) { const u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, c[0] + u.getX(i) * c[2], c[1] + u.getY(i) * c[3]); return geo; }
export const plantMaterial = ({ key = 'plantfix', color = 0xffffff } = {}) => lite({ map: texture('plant'), alphaTest: 0.36, side: THREE.DoubleSide, alphaToCoverage: true, color }, 'f3' + key, [(sh) => { Object.assign(sh.uniforms, { uWind, uPlayer, uFlat });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uWind; uniform vec3 uPlayer; uniform float uClock; varying vec4 vPlant; ' + FLAT_GLSL).replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 pb = ( modelMatrix * vec4( instanceMatrix[ 3 ].xyz, 1.0 ) ).xyz; float ph = fract( sin( dot( pb.xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), py = position.y * position.y;
      vec2 pw = vec2( sin( uClock * 1.7 + pb.x * 0.45 + pb.z * 0.31 ), cos( uClock * 1.35 + pb.z * 0.52 ) ) * ( 0.035 + length( uWind ) * 0.035 ) + uWind * 0.05, pd = pb.xz - uPlayer.xz; float pl = length( pd ); pw += pd / max( pl, 0.05 ) * smoothstep( 1.15, 0.25, pl ) * 0.5; transformed.xz += pw * py; transformed *= mix( 0.16, 1.0, f3Flat( pb.xz ) ); vPlant = vec4( position.y, 0.78 + 0.44 * ph, fract( ph * 7.1 ), 0.0 );`); }, plantFrag, upLit, translucent(0.55)]);
// 葉團：多片葉簇卡片圍成球，法線朝外，內側壓暗；一團約 1 個單位半徑
export function puffGeo({ cards = 7, seed = 3, cells = [CELL.leafB, CELL.leafA, CELL.olive], flatY = 0.72, card = 1.35, dome = false } = {}) {
  const r = rng(seed), list = []; for (let k = 0; k < cards; k++) { const p = new THREE.PlaneGeometry(card, card), t = (k + 0.5) / cards, y = dome ? 0.1 + t * 0.8 : 1 - 2 * t, a = k * 2.39996 + r() * 0.5, q = Math.sqrt(Math.max(0, 1 - y * y)), d = V(Math.cos(a) * q, y, Math.sin(a) * q), c = cells[k % cells.length], u = p.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, c[0] + u.getX(i) * c[2], c[1] + u.getY(i) * c[3]);
    const m = new THREE.Matrix4().lookAt(V(0, 0, 0), d.clone().multiplyScalar(-1).add(V((r() - 0.5) * 1.1, (r() - 0.5) * 0.9 + 0.35, (r() - 0.5) * 1.1)), V(Math.sin(k * 2.1), Math.cos(k * 2.1), 0.2)); p.applyMatrix4(m); p.translate(d.x * 0.52, d.y * 0.52 * flatY, d.z * 0.52);
    const pp = p.attributes.position, n = p.attributes.normal, col = new Float32Array(pp.count * 3); for (let i = 0; i < pp.count; i++) { const v = V(pp.getX(i), pp.getY(i) + 0.38, pp.getZ(i)), L = v.length(); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); const s = Math.min(1.12, 0.42 + 0.62 * Math.min(1.1, L)) * (0.82 + 0.26 * Math.max(-0.6, v.y)); col.set([s, s, s], i * 3); } p.setAttribute('color', new THREE.BufferAttribute(col, 3)); list.push(p); }
  return mergeGeometries(list, false);
}
// 樹葉材質：每團依位置換一點色相與明暗，不必另外存實例顏色
export function leafMaterial({ sway = 0.05, color = 0xffffff, glow = 0.75, alphaTest = 0.34 } = {}) {
  return lite({ map: texture('leaf'), alphaTest, side: THREE.DoubleSide, alphaToCoverage: true, vertexColors: true, color }, 'f3leaf', [(sh) => { Object.assign(sh.uniforms, { uWind, uSway: { value: sway } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uWind; uniform float uSway; uniform float uClock; varying vec3 vLeaf;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 lb = vec3( 0.0 );
      #ifdef USE_INSTANCING
        lb = instanceMatrix[ 3 ].xyz;
      #endif
      float lh = fract( sin( dot( lb.xz, vec2( 12.9898, 78.233 ) ) + lb.y ) * 43758.5453 ), lw = length( uWind );
      transformed += vec3( sin( uClock * 1.25 + lb.x * 0.21 + position.y * 1.7 + position.z ), 0.45 * sin( uClock * 1.9 + lb.z * 0.3 + position.x * 2.0 ), cos( uClock * 1.05 + lb.z * 0.19 + position.x ) ) * ( uSway * ( 0.5 + lw * 0.5 ) );
      vLeaf = mix( vec3( 0.50, 0.66, 0.54 ), vec3( 0.90, 0.92, 0.60 ), lh ) * ( 0.78 + 0.4 * fract( lh * 7.3 ) );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= 1.0 + min( vFogDepth * 0.02, 0.8 ); diffuseColor.rgb *= vLeaf;'); }, upLit, translucent(glow)]);
}
// 垂藤與松蘿
export const vineMaterial = () => lite({ map: texture('plant'), alphaTest: 0.36, side: THREE.DoubleSide, alphaToCoverage: true, color: 0xc4cba4 }, 'f3vine', [(sh) => { Object.assign(sh.uniforms, { uWind }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uWind; uniform float uClock;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 vb = instanceMatrix[ 3 ].xyz; float vk = - position.y * ( 0.05 + 0.03 * length( uWind ) ); transformed.x += sin( uClock * 0.9 + vb.x * 0.4 + position.y ) * vk; transformed.z += cos( uClock * 0.77 + vb.z * 0.4 + position.y * 0.8 ) * vk;`); }, upLit, translucent(0.5)]);
export function vineGeo() { const c = CELL.vine, list = []; for (let k = 0; k < 2; k++) { const p = new THREE.PlaneGeometry(1.5, 3, 1, 3), u = p.attributes.uv, n = p.attributes.normal; p.translate(0, -1.5, 0); for (let i = 0; i < u.count; i++) { u.setXY(i, c[0] + u.getX(i) * c[2], c[1] + u.getY(i) * c[3]); } p.rotateY(k * Math.PI / 2); for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.5, 0.86, n.getZ(i) * 0.5); list.push(p); } return mergeGeometries(list, false); }

// ------------------------------------------------------------------ 遠樹：開場把三種樹各拍一張，遠處改畫面向鏡頭的卡片（一棵 2 個三角面）
export function impostorSet(renderer, scene, models, { w = 256, h = 512, H = 46 } = {}) { // models：Object3D[]，各自站在原點
  const n = models.length, rt = new THREE.WebGLRenderTarget(w * n, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4 });
  const half = H * w / h / 2, cam = new THREE.OrthographicCamera(-half * n, half * n, H, 0, 1, 200), grp = new THREE.Group(), at = V(0, 0, -6000); grp.position.copy(at); models.forEach((m, i) => { m.position.x = (i - (n - 1) / 2) * half * 2; grp.add(m); }); scene.add(grp); grp.updateMatrixWorld(true);
  const keep = scene.children.filter(c => c !== grp && !c.isLight).map(c => [c, c.visible]), bg = scene.background, dens = scene.fog.density, k = LOOK.uSunK.value.x, fk = LOOK.uFieldRect.value.z, tone = renderer.toneMapping, col = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(), au = renderer.shadowMap.autoUpdate;
  try { for (const [c] of keep) c.visible = false; scene.background = null; scene.fog.density = 1e-6; LOOK.uSunK.value.x = 0.35; LOOK.uFieldRect.value.z = 0; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0x000000, 0); // 三棵並排一次拍完：多重取樣畫布解析後內容會被丟棄，不能分次畫
    cam.position.set(at.x, at.y - 0.4, at.z + 60); cam.lookAt(at.x, at.y - 0.4, at.z); cam.updateMatrixWorld(); renderer.setRenderTarget(rt); renderer.render(scene, cam);
  } finally { renderer.setRenderTarget(null); renderer.setClearColor(col, a); for (const [c, v] of keep) c.visible = v; scene.background = bg; scene.fog.density = dens; LOOK.uSunK.value.x = k; LOOK.uFieldRect.value.z = fk; renderer.toneMapping = tone; renderer.shadowMap.autoUpdate = au; scene.remove(grp); }
  return { tex: rt.texture, rt, n, H, half };
}
export function impostorMaterial(n = 3) { const uImp = { value: null }; const m = patchMat(new THREE.MeshBasicMaterial({ alphaTest: 0.4, side: THREE.DoubleSide, alphaToCoverage: true }), 'f3impostor', [(sh) => { sh.uniforms.uImp = uImp;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vIU; varying float vIL;').replace('#include <begin_vertex>', `
      vec3 ib = instanceMatrix[ 3 ].xyz; float is = length( instanceMatrix[ 0 ].xyz ), iy = length( instanceMatrix[ 1 ].xyz ), ih = fract( sin( dot( ib.xz, vec2( 41.3, 289.1 ) ) ) * 7919.7 ); vec2 fd = normalize( cameraPosition.xz - ib.xz );
      float iv = floor( ih * ${n.toFixed(1)} ), fl = fract( ih * 53.0 ) < 0.5 ? - 1.0 : 1.0; vIU = vec2( ( iv + 0.5 + position.x * fl * 0.996 ) / ${n.toFixed(1)}, position.y ); vIL = 0.82 + 0.3 * fract( ih * 17.0 );
      vec3 iw = vec3( fd.y * position.x * 23.0 * is, position.y * 46.0 * iy - 0.4, - fd.x * position.x * 23.0 * is ); vec3 transformed = transpose( mat3( instanceMatrix ) ) * iw / vec3( is * is, iy * iy, is * is );`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vIU; varying float vIL; uniform sampler2D uImp;').replace('#include <map_fragment>', 'vec4 im = texture2D( uImp, vIU ); diffuseColor = vec4( im.rgb / max( im.a, 0.02 ) * vIL, im.a * 1.25 );'); }]); m.userData.set = (t) => { uImp.value = t; }; return m; }
export const impostorGeo = () => { const p = new THREE.PlaneGeometry(1, 1); p.translate(0, 0.5, 0); return p; };

// ------------------------------------------------------------------ 地霧：十幾片大而柔的霧幕取代上千顆霧點（重疊少、看得出流動與層次）
export function mistCards(parent, { count = 14, size = 78, y = 1.7, tall = 5.2, wide = 21, alpha = 1, indoor = false, seed = 29, drift = 0.55, near = [2.5, 10] } = {}) {
  const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); const r = rng(seed), b = new Float32Array(count * 4), c = new Float32Array(count * 4), n = Math.ceil(Math.sqrt(count));
  for (let i = 0; i < count; i++) { b.set([((i % n) + r()) / n, (Math.floor(i / n) + r()) / n, r(), r()], i * 4); c.set([0.75 + r() * 0.6, 0.7 + r() * 0.7, r(), r()], i * 4); }
  g.setAttribute('aBase', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('aSize', new THREE.InstancedBufferAttribute(c, 4)); g.instanceCount = count;
  const uMist = { value: new THREE.Vector4(0, 0, size, alpha) }, uTintM = { value: new THREE.Color(1, 1, 1) }, uCard = { value: new THREE.Vector4(wide, tall, y, drift) }, uNear = { value: new THREE.Vector2(...near) };
  const base = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); base.defines = { F3_SUN: '' };
  const m = patchMat(base, indoor ? 'f3mistIn' : 'f3mist', [(sh) => { Object.assign(sh.uniforms, { uMist, uTintM, uCard, uNear, uWind });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBase; attribute vec4 aSize; uniform vec4 uMist; uniform vec4 uCard; uniform vec2 uNear; uniform float uClock; uniform vec2 uWind; varying vec4 vMist;').replace('#include <begin_vertex>', `
      vec2 mo = aBase.xy * uMist.z + ( vec2( 0.16, 0.42 ) + uWind * 0.35 ) * uClock * uCard.w; vec2 mw = uMist.xy + mod( mo - uMist.xy + uMist.z * 0.5, uMist.z ) - uMist.z * 0.5, mf = cameraPosition.xz - modelMatrix[ 3 ].xz - mw; float md = length( mf ); mf /= max( md, 0.1 );
      float ww = uCard.x * aSize.x, wh = uCard.y * aSize.y; vec3 transformed = vec3( mw.x + mf.y * position.x * ww, uCard.z * ( 0.7 + 0.6 * aBase.z ) + position.y * wh, mw.y - mf.x * position.x * ww );
      vMist = vec4( uv, aBase.w, smoothstep( uNear.x, uNear.y, md ) * ( 1.0 - smoothstep( 0.36, 0.5, md / uMist.z ) ) );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uMist; uniform vec3 uTintM; varying vec4 vMist;').replace('#include <fog_fragment>', `
      vec2 q = vMist.xy; vec4 a = texture2D( uNoise, q * vec2( 0.42, 0.16 ) + vMist.z * 7.3 + uClock * vec2( 0.006, 0.0012 ) ), b2 = texture2D( uNoise, q * vec2( 0.95, 0.42 ) + vMist.z * 3.1 - uClock * vec2( 0.009, 0.002 ) );
      float s = smoothstep( 0.0, 0.34, q.x ) * smoothstep( 1.0, 0.66, q.x ) * smoothstep( 1.0, 0.42, q.y ) * smoothstep( 0.0, 1.35, vFogWorld.y );
      float mk = smoothstep( 0.30, 0.82, a.r * 0.62 + b2.g * 0.38 ), sb = f3SunSoft( vFogWorld ); // 漏光沿主光方向投在霧幕上，自然形成斜斜的光束
      ${indoor ? 'gl_FragColor = vec4( uTintM * ( fogColor * 1.6 + 0.012 + f3Field( vFogWorld, vec3( 0.0, 1.0, 0.0 ) ) * 0.30 + uBeam * sb * 0.10 ), clamp( mk * s * vMist.w * uMist.w, 0.0, 1.0 ) );'
      : `gl_FragColor = vec4( f3FogCol( normalize( vFogWorld - cameraPosition ) ) * uTintM + uBeam * vec3( 1.0, 0.9, 0.66 ) * smoothstep( 0.55, 1.25, sb ) * 0.075, clamp( mk * s * vMist.w * uMist.w * ( 1.0 + 0.35 * smoothstep( 0.55, 1.25, sb ) ), 0.0, 1.0 ) );`}`); }]);
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 4; parent.add(mesh);
  return { mesh, count, uMist, tint: uTintM.value, set(x, z, k) { uMist.value.x = x; uMist.value.y = z; uMist.value.w = k; }, setCount(k) { g.instanceCount = Math.max(1, Math.round(count * k)); } };
}

// 火焰：朝向鏡頭的卡片，形狀與外圈光暈都由雜訊即時算出；火把、營火、爐火共用
export function flames(parent, list) { // list：[x, y, z, 高度]
  const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); const a = new Float32Array(list.length * 4); list.forEach((f, i) => a.set([f[0], f[1], f[2], f[3] ?? 1], i * 4)); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = list.length;
  const uFire = { value: 1 }, m = patchMat(fogAdd(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })), 'f3flame', [(sh) => { sh.uniforms.uFire = uFire;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAt; varying vec3 vFl;').replace('#include <begin_vertex>', `
      vec2 ff = cameraPosition.xz - modelMatrix[ 3 ].xz - aAt.xz; ff /= max( length( ff ), 0.01 ); vec3 transformed = aAt.xyz + vec3( ff.y * position.x * 2.6, ( position.y + 0.32 ) * 2.6, - ff.x * position.x * 2.6 ) * aAt.w; vFl = vec3( uv, fract( aAt.x * 1.37 + aAt.z * 2.11 ) );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFl; uniform float uFire;').replace('#include <map_fragment>', `
      vec2 fp = vec2( ( vFl.x - 0.5 ) * 2.6, ( vFl.y - 0.18 ) * 2.6 ); float ft = uClock * 0.62 + vFl.z * 9.0, fy = clamp( fp.y, 0.0, 1.4 );
      float fn = texture2D( uNoise, vec2( fp.x * 0.16 + vFl.z, fp.y * 0.11 - ft ) ).g, fm = texture2D( uNoise, vec2( fp.x * 0.07 - vFl.z, fp.y * 0.055 - ft * 0.6 ) ).r;
      float fx = abs( fp.x + ( fm - 0.5 ) * 0.62 * fy ), fw = 0.27 * sqrt( clamp( fy * 5.0 + 0.12, 0.0, 1.0 ) ) * max( 1.0 - fy * ( 0.82 + 0.36 * fm ), 0.0 );
      float fb = ( 1.0 - smoothstep( fw * 0.18, fw + 0.001, fx + ( fn - 0.45 ) * 0.42 * ( 0.25 + fy ) ) ) * smoothstep( 0.0, 0.03, fw ) * smoothstep( -0.06, 0.02, fp.y ), halo = exp( - dot( fp - vec2( 0.0, 0.34 ), fp - vec2( 0.0, 0.34 ) ) * 3.6 );
      vec3 fc = mix( vec3( 2.5, 0.60, 0.08 ), vec3( 3.6, 2.35, 0.95 ), smoothstep( 0.25, 0.9, fb * ( 1.15 - fy * 0.62 ) ) ); diffuseColor = vec4( ( fc * fb + vec3( 0.62, 0.24, 0.05 ) * max( halo - 0.03, 0.0 ) * ( 0.82 + 0.3 * fm ) ) * uFire, 1.0 );`); }]);
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 5; parent.add(o); return { mesh: o, uFire };
}

// ------------------------------------------------------------------ 浮塵、螢火、落葉、雨：位置都在頂點著色器推算
export function motes(parent, { count = 260, size = 46, tall = 5, px = 0.16, color = [1.5, 1.3, 0.8], kind = 'mote', seed = 41, fall = 0 } = {}) {
  const g = new THREE.BufferGeometry(), r = rng(seed), p = new Float32Array(count * 3), a = new Float32Array(count); for (let i = 0; i < count; i++) { p.set([r() * size, r() * tall, r() * size], i * 3); a[i] = r(); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 1));
  const uAt = { value: new THREE.Vector4(0, 0, size, 1) }, leaf = kind === 'leaf', opt = leaf ? { color: 0xffffff, size: px, transparent: true, depthWrite: false } : { color: new THREE.Color(...color), size: px, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const m = new THREE.PointsMaterial(opt); if (!leaf) fogAdd(m); patchMat(m, 'f3mote_' + kind, [(sh) => { Object.assign(sh.uniforms, { uAt, uWind, uDrop: { value: new THREE.Vector2(fall, tall) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aR; uniform vec4 uAt; uniform vec2 uDrop; uniform float uClock; uniform vec2 uWind; uniform sampler2D uCookie; uniform vec4 uSunK; uniform vec4 fogSun; varying vec3 vMo;').replace('#include <begin_vertex>', `
      vec3 mp = position; ${leaf ? 'mp.y = mod( mp.y - uClock * uDrop.x * ( 0.7 + 0.6 * aR ), uDrop.y );' : ''} mp.xz += uWind * uClock * ${leaf ? '0.7' : '0.16'} + vec2( sin( uClock * ( 0.3 + aR ) + aR * 40.0 ), cos( uClock * ( 0.24 + aR * 0.8 ) + aR * 70.0 ) ) * ${leaf ? '0.7' : '0.5'};
      ${leaf ? '' : 'mp.y += sin( uClock * 0.6 + aR * 60.0 ) * 0.5;'} mp.xz = uAt.xy + mod( mp.xz - uAt.xy + uAt.z * 0.5, uAt.z ) - uAt.z * 0.5; vec3 transformed = mp;
      float ed = 1.0 - smoothstep( 0.40, 0.5, distance( mp.xz, uAt.xy ) / uAt.z ), tw = ${kind === 'fly' ? 'pow( 0.5 + 0.5 * sin( uClock * ( 0.9 + aR * 1.6 ) + aR * 90.0 ), 3.0 )' : leaf ? '1.0' : '( uSunK.x > 0.0 ? 0.12 + 1.3 * textureLod( uCookie, ( mp.xz - fogSun.xz * mp.y / max( fogSun.y, 0.25 ) ) * uSunK.y, 0.0 ).r : 0.6 + 0.4 * sin( uClock + aR * 50.0 ) )'};
      ed *= smoothstep( 1.2, 3.2, distance( mp + modelMatrix[ 3 ].xyz, cameraPosition ) ); vMo = vec3( ed * tw * uAt.w, aR, uClock * ( 1.5 + aR * 2.0 ) + aR * 30.0 );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMo;').replace('#include <map_particle_fragment>', leaf ? `vec2 pc = gl_PointCoord - 0.5; float ca = cos( vMo.z ), sa = sin( vMo.z ); pc = vec2( pc.x * ca - pc.y * sa, ( pc.x * sa + pc.y * ca ) * ( 1.8 + 1.6 * abs( sin( vMo.z * 0.7 ) ) ) ); if ( length( pc ) > 0.48 || vMo.x < 0.02 ) discard; diffuseColor.rgb = mix( vec3( 0.30, 0.20, 0.07 ), vec3( 0.26, 0.30, 0.08 ), vMo.y ) * ( 0.7 + 0.9 * fract( vMo.y * 9.0 ) ); diffuseColor.a *= vMo.x;`
      : 'float pr = length( gl_PointCoord - 0.5 ) * 2.0; diffuseColor.a *= pow( max( 1.0 - pr, 0.0 ), 1.7 ) * vMo.x; if ( diffuseColor.a < 0.004 ) discard;'); }]);
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 5; parent.add(o); return { mesh: o, uAt, set(x, z, k = 1) { uAt.value.x = x; uAt.value.y = z; uAt.value.w = k; } };
}
export function rainLines(parent, { count = 420, size = 26, tall = 13 } = {}) {
  const r = rng(57), p = new Float32Array(count * 6), a = new Float32Array(count * 4); for (let i = 0; i < count; i++) { const x = r() * size, y = r() * tall, z = r() * size, q = r(); p.set([x, y, z, x, y, z], i * 6); a.set([0, q, 1, q], i * 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 2)); const uAt = { value: new THREE.Vector4(0, 0, size, 1) };
  const m = patchMat(new THREE.LineBasicMaterial({ color: 0xd2e0e2, transparent: true, opacity: 0.5, depthWrite: false }), 'f3rain', [(sh) => { Object.assign(sh.uniforms, { uAt, uWind }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aR; uniform vec4 uAt; uniform float uClock; uniform vec2 uWind; varying float vRa;').replace('#include <begin_vertex>', `
      float ry = mod( position.y - uClock * ( 8.0 + aR.y * 3.0 ), ${tall.toFixed(1)} ); vec2 rx = uAt.xy + mod( position.xz - uAt.xy + uAt.z * 0.5, uAt.z ) - uAt.z * 0.5; vec3 transformed = vec3( rx.x, ry + aR.x * ( 0.42 + aR.y * 0.3 ), rx.y ); transformed.xz += uWind * ( ry * -0.05 - aR.x * 0.02 ); vRa = ( 1.0 - aR.x ) * ( 1.0 - smoothstep( 0.34, 0.5, distance( rx, uAt.xy ) / uAt.z ) );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRa;').replace('#include <logdepthbuf_fragment>', '#include <logdepthbuf_fragment>\n diffuseColor.a *= vRa;'); }]);
  const o = new THREE.LineSegments(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.visible = false; o.renderOrder = 6; parent.add(o); return { mesh: o, set(x, z) { uAt.value.x = x; uAt.value.y = z; } };
}

// ------------------------------------------------------------------ 樹腳、石頭與道具的接地陰影（柔邊暗斑，一次畫完）
export const contactMaterial = () => patchMat(new THREE.MeshBasicMaterial({ color: 0x050604, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 'f3contact', [(sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCo;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vCo = position.xz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCo;').replace('#include <map_fragment>', 'float cr = 1.0 - min( length( vCo ), 1.0 ); diffuseColor.a *= cr * cr * ( 3.0 - 2.0 * cr ) * 0.78;'); }]);
export const contactGeo = () => { const p = new THREE.PlaneGeometry(2, 2); p.rotateX(-Math.PI / 2); return p; };

// ------------------------------------------------------------------ 人物影子（手機檔）：把模型沿主光壓到地面，邊緣清楚又不必每幀重畫陰影貼圖
const uPlane = { value: 0 }, uShade = { value: 0.62 };
let flatMat = null;
function planarMaterial() {
  if (flatMat) return flatMat; flatMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -30, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp }); flatMat.defines = { F3_SUN: '' };
  return patchMat(flatMat, 'f3planar', [(sh) => { Object.assign(sh.uniforms, { uPlane, uShade });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPlane; uniform vec4 fogSun; varying float vPl;').replace('#include <project_vertex>', `
      vec4 plW = modelMatrix * vec4( transformed, 1.0 ); float plH = max( plW.y - uPlane, 0.0 ); plW.xz -= fogSun.xz / max( fogSun.y, 0.42 ) * plH; plW.y = uPlane + 0.02; vPl = plH; vec4 mvPosition = viewMatrix * plW; gl_Position = projectionMatrix * mvPosition;`).replace('#include <fog_vertex>', '#include <fog_vertex>\n vFogWorld = plW.xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uShade; varying float vPl;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a = uShade * clamp( 0.22 + 0.9 * f3Sun( vFogWorld ), 0.0, 1.0 );'); }]);
}
// 角色管理：遠處換低面數、霧裡看不到時整組不更新不繪製；planar 時再加上壓在地面的影子
const LOWS = new Map(), noop = function () { };
const lowOf = (geo, cells) => { const n = geo.attributes.position.count, k = n + '_' + (geo.index?.count || 0) + '_' + cells; let ix = LOWS.get(k); if (!ix) { ix = lowIndex(geo, cells); LOWS.set(k, ix); } const g = new THREE.BufferGeometry(); for (const a of Object.keys(geo.attributes)) g.setAttribute(a, geo.attributes[a]); g.setIndex(ix); if (!geo.boundingSphere) geo.computeBoundingSphere(); g.boundingSphere = geo.boundingSphere; g.boundingBox = geo.boundingBox; return g; };
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
export function createCast({ planar = true, near = 11 } = {}) {
  const list = new Set(), seen = new WeakSet(), mat = planar ? planarMaterial() : null, w = V(0, 0, 0);
  function attach(m) {
    const e = { m, s: null, hi: m.geometry, lo: null, on: true, near }; if (m.isSkinnedMesh) { m.geometry.boundingSphere || m.geometry.computeBoundingSphere(); e.near = near * Math.max(1, m.geometry.boundingSphere.radius * m.getWorldScale(w).y / 0.95); } if (tris(m.geometry) > 2400) e.lo = lowOf(m.geometry, m.isSkinnedMesh ? 46 : 40);
    if (planar) { const g = e.lo || m.geometry, s = m.isSkinnedMesh ? new THREE.SkinnedMesh(g, mat) : new THREE.Mesh(g, mat); if (m.isSkinnedMesh) { s.bindMode = m.bindMode; s.bind(m.skeleton, m.bindMatrix); } s.matrixAutoUpdate = false; s.frustumCulled = false; s.castShadow = s.receiveShadow = false; s.renderOrder = 1; s.userData.planar = true; s.raycast = noop; m.add(s); m.castShadow = false; e.s = s; }
    if (m.isSkinnedMesh) { const up = m.updateMatrixWorld; m.updateMatrixWorld = function (f) { if (e.on) up.call(this, f); }; } // 看不到的角色不必每幀算骨架
    list.add(e);
  }
  return { list,
    scan(root) { root.traverse(o => { if (o.isMesh && (o.castShadow || o.isSkinnedMesh) && !o.userData.planar && !seen.has(o) && !o.isInstancedMesh) { seen.add(o); if (o.isSkinnedMesh || !o.material?.transparent) attach(o); } }); },
    update(at, plane, strength, hide, range = 20) { uPlane.value = plane; uShade.value = strength;
      for (const e of list) { if (!e.m.parent) { list.delete(e); continue; } w.setFromMatrixPosition(e.m.matrixWorld); const d = Math.hypot(w.x - at.x, w.z - at.z);
        if (e.m.isSkinnedMesh) { const g = rootPos(e.m), q = Math.hypot(g.x - at.x, g.z - at.z), on = q < hide; if (on !== e.on) { e.on = on; e.m.visible = on; } if (!on) continue; const geo = e.lo && q > e.near ? e.lo : e.hi; if (e.m.geometry !== geo) e.m.geometry = geo; }
        if (e.s) e.s.visible = strength > 0.02 && d < range && w.y < plane + 9; } } };
}
// 角色被隱藏時骨架的世界矩陣不更新，所以沿著父節點自己算位置
const rp = V(0, 0, 0);
function rootPos(m) { rp.set(0, 0, 0); for (let q = m.parent; q && !q.isScene; q = q.parent) rp.multiply(q.scale).applyQuaternion(q.quaternion).add(q.position); return rp; }

// ------------------------------------------------------------------ 遠處與影子用的低面數索引：把同一格內的頂點併到同一點，去掉退化三角形
export function lowIndex(geo, cells = 46) {
  geo.computeBoundingBox(); const b = geo.boundingBox, s = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) / cells, p = geo.attributes.position, map = new Map(), rep = new Uint32Array(p.count);
  for (let i = 0; i < p.count; i++) { const k = (((p.getX(i) - b.min.x) / s) | 0) + 128 * ((((p.getY(i) - b.min.y) / s) | 0) + 128 * (((p.getZ(i) - b.min.z) / s) | 0)); if (!map.has(k)) map.set(k, i); rep[i] = map.get(k); }
  const ix = geo.index, n = ix ? ix.count : p.count, out = [], at = (i) => rep[ix ? ix.getX(i) : i], dup = new Set(); for (let i = 0; i < n; i += 3) { const a = at(i), c = at(i + 1), d = at(i + 2); if (a === c || c === d || a === d) continue; const lo = Math.min(a, c, d), hi = Math.max(a, c, d), q = lo + (a + c + d - lo - hi) * 131072 + hi * 17179869184; if (dup.has(q)) continue; dup.add(q); out.push(a, c, d); }
  return new THREE.BufferAttribute(p.count > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1);
}

// 霧裡的微光：發光菌類的光暈，直立一張、貼地一張。吃的霧只有實物的一半，隔著霧仍看得到下一叢在哪
export function glowCards(parent, list, { color = [0.34, 1.3, 1.08], size = 2.4, disc = 3.6 } = {}) { // list：[x, z, 大小]
  const n = list.length, g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 8); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv);
  list.forEach(([x, z, k = 1], i) => { a.set([x, z, k, 0], i * 8); a.set([x, z, k, 1], i * 8 + 4); }); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n * 2;
  const uGlow = { value: new THREE.Vector3(...color) }, uGlowS = { value: new THREE.Vector2(size, disc) };
  const m = patchMat(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }), 'f3glow', [(sh) => { Object.assign(sh.uniforms, { uGlow, uGlowS });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAt; uniform vec2 uGlowS; varying vec4 vGl;').replace('#include <begin_vertex>', `
      vec2 gf = cameraPosition.xz - modelMatrix[ 3 ].xz - aAt.xy; gf /= max( length( gf ), 0.01 ); vec2 gs = position.xy * aAt.z; vGl = vec4( uv * 2.0 - 1.0, aAt.w, fract( aAt.x * 0.37 + aAt.y * 0.11 ) );
      vec3 transformed = aAt.w > 0.5 ? vec3( aAt.x + gs.x * uGlowS.y, 0.07, aAt.y - gs.y * uGlowS.y ) : vec3( aAt.x + gf.y * gs.x * uGlowS.x, 0.45 * aAt.z + gs.y * uGlowS.x, aAt.y - gf.x * gs.x * uGlowS.x );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uGlow; varying vec4 vGl;').replace('#include <map_fragment>', `
      float gd = dot( vGl.xy, vGl.xy ), ge = exp( - gd * 3.4 ) * ( 1.0 - smoothstep( 0.55, 1.0, gd ) ); diffuseColor = vec4( uGlow * ge * ( vGl.z > 0.5 ? 0.42 : 0.74 ) * ( 0.84 + 0.16 * sin( uClock * 1.1 + vGl.w * 6.283 ) ), 1.0 );`).replace('#include <fog_fragment>', `
      #ifdef USE_FOG
        float gdi = distance( vFogWorld, cameraPosition ), gfd = gdi * fogDensity * 0.42; gl_FragColor.rgb *= exp( - gfd * gfd ) * mix( 0.42, 1.0, smoothstep( 3.0, 15.0, gdi ) ); // 近處收斂，看得清菇的形狀
      #endif`); }]);
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 5; parent.add(o); return o;
}

// 揮劍劈開的霧：霧團從身前往外翻，約一秒散掉。平時不畫
export function mistBurst(parent, count = 11) {
  const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1), r = rng(97), a = new Float32Array(count * 4); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv);
  for (let i = 0; i < count; i++) a.set([(i + 0.5) / count * 2 - 1, r(), r(), r()], i * 4); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = count;
  const uBurst = { value: new THREE.Vector4(0, 0, 0, 1) };
  const m = patchMat(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), 'f3burst', [(sh) => { sh.uniforms.uBurst = uBurst;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSeed; uniform vec4 uBurst; varying vec4 vBu;').replace('#include <begin_vertex>', `
      float bt = uBurst.w, be = 1.0 - ( 1.0 - bt ) * ( 1.0 - bt ), ba = uBurst.z + aSeed.x * 1.35, br = mix( 1.9, 6.4 + 2.6 * aSeed.w, be ); vec2 bd = vec2( sin( ba ), cos( ba ) );
      vec3 bc = vec3( uBurst.x + bd.x * br, 0.35 + aSeed.y * 1.5 + be * 0.7, uBurst.y + bd.y * br ); vec2 bf = cameraPosition.xz - modelMatrix[ 3 ].xz - bc.xz; bf /= max( length( bf ), 0.01 );
      float bs = mix( 1.0, 3.6, be ) * ( 0.8 + 0.5 * aSeed.z ), bw = aSeed.z * 6.283 + be * 1.6, bq = cos( bw ), bz = sin( bw ); vec2 bp = vec2( position.x * bq - position.y * bz, position.x * bz + position.y * bq ) * bs; vBu = vec4( uv, aSeed.z, bt );
      vec3 transformed = bc + vec3( bf.y * bp.x, bp.y * 0.72, - bf.x * bp.x );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vBu;').replace('#include <fog_fragment>', `
      vec2 bu = vBu.xy * 2.0 - 1.0; float bn = texture2D( uNoise, vBu.xy * 0.42 + vBu.z * 5.1 + vBu.w * 0.06 ).r, bl = smoothstep( 1.0, 0.1, length( bu ) + ( 0.5 - bn ) * 0.75 );
      gl_FragColor = vec4( f3FogCol( normalize( vFogWorld - cameraPosition ) ) * 1.1, bl * 0.62 * smoothstep( 0.0, 0.10, vBu.w ) * ( 1.0 - vBu.w ) * ( 1.0 - vBu.w * 0.4 ) );`); }]);
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 6; o.visible = false; parent.add(o);
  return { mesh: o, fire(x, z, yaw) { uBurst.value.set(x, z, yaw, 0); o.visible = true; }, update(dt) { if (!o.visible) return; uBurst.value.w += dt / 1.15; if (uBurst.value.w >= 1) { uBurst.value.w = 1; o.visible = false; } } };
}
