// SAO 100 Floors — Floor 003 art module v2 (MIT)
// 依 floors/floor-003/assets 概念插圖精緻化，並符合 TECH_STACK_AND_ENGINE_MANUAL：
// · Draw call 預算：角色／蜘蛛／Boss 各合併為單一 SkinnedMesh（頂點色＋逐頂點粗糙度／金屬度）；
//   場景靜態物件依材質合併；樹木／葉片／蕨類以實例化＋依霧距剔除＋遠景 LOD。
// · Shader 標準件：高度霧（ShaderChunk）、苔蘚、全域風場 uGlobalWind、角色紅光前搖 Fresnel 邊緣光／狀態色調。
// · three.js 擴充：ImprovedNoise、BufferGeometryUtils、RGBELoader、GLTFLoader＋MeshoptDecoder。
// 玩家為原創劍士造型（不使用原作角色外貌）；精靈騎士為通用頭盔造型。
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'; // r180+：RGBELoader 已更名
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { buildAutoSkinnedHumanoid } from '../../shared/models/rig-loader.js?v=1'; // 全塔共用 GLB 自動綁骨（S03）

const PERLIN = new ImprovedNoise();
let seed = 7331; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const uTime = { value: 0 };
export const uWind = { value: new THREE.Vector2(0, 0.6) }; // 全域風場 uGlobalWind（environment.yaml：北風 0.3–2.2 m/s → 吹向 +z）

// ------------------------------------------------------------------ height fog (ShaderChunk patch)
let fogPatched = false;
// F003 recipe — 劍氣撥霧：xz 圓心、半徑、強度 (w)。由 game.js 在揮劍/撥霧時寫入，20 s 後回聚。
export const fogHole = { value: new THREE.Vector4(0, 0, 0, 0) };
// 霧的方向性散射：朝太陽看偏暖偏亮、背光與低處偏冷綠；w＝強度（大廳為 0）
export const SUN_DIR = new THREE.Vector3(-42, 62, 34).normalize();
export const fogSun = { value: new THREE.Vector4(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z, 0) };
export function installHeightFog() {
  if (fogPatched) return; fogPatched = true;
  // 每個材質（含未打補丁者）都拿到同一個 fogHole uniform；未提供者預設為 0 = 無洞。
  THREE.Material.prototype.onBeforeCompile = function (sh) { sh.uniforms.fogHole = fogHole; sh.uniforms.fogSun = fogSun; };
  const C = THREE.ShaderChunk;
  // Sprite 的頂點著色器沒有 transformed；補一個中心點，否則命中閃光 Sprite 會編譯失敗而不顯示
  THREE.ShaderLib.sprite.vertexShader = THREE.ShaderLib.sprite.vertexShader.replace('#include <fog_vertex>', 'vec3 transformed = vec3( 0.0 );\n#include <fog_vertex>');
  C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\n varying vec3 vFogWorld;');
  C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', `vFogDepth = - mvPosition.z;
    vec4 fogWP = vec4( transformed, 1.0 );
    #ifdef USE_INSTANCING
      fogWP = instanceMatrix * fogWP;
    #endif
    vFogWorld = ( modelMatrix * fogWP ).xyz;`);
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', `varying float vFogDepth;
  varying vec3 vFogWorld;
  uniform vec4 fogHole;
  uniform vec4 fogSun;
  float fogHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
  float fogNoise( vec3 x ) { vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( mix( fogHash( i ), fogHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( fogHash( i + vec3( 0, 1, 0 ) ), fogHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
                mix( mix( fogHash( i + vec3( 0, 0, 1 ) ), fogHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( fogHash( i + vec3( 0, 1, 1 ) ), fogHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`);
  C.fog_fragment = `#ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogH = max( vFogWorld.y, 0.0 );
      // FBM 霧堤（兩階）
      vec3 fogQ = vFogWorld * vec3( 0.035, 0.12, 0.035 );
      float fogBank = 0.74 + 0.48 * ( 0.62 * fogNoise( fogQ ) + 0.38 * fogNoise( fogQ * 2.3 + 7.1 ) );
      float fogLayer = mix( 0.38, 0.82, exp( - fogH * 0.09 ) ) * fogBank;
      // 劍氣撥霧：扣掉視線穿過撥開圓柱的那一段（邊緣以 FBM 撕碎）
      float fogD = vFogDepth;
      if ( fogHole.w > 0.001 ) {
        vec2 fro = cameraPosition.xz, frd = vFogWorld.xz - fro; float fL = length( frd );
        if ( fL > 0.01 ) {
          frd /= fL; vec2 foc = fro - fogHole.xy;
          float fr = fogHole.z * ( 0.78 + 0.44 * fogNoise( vec3( vFogWorld.xz * 0.21, fogH * 0.3 ) ) );
          float fb = dot( foc, frd ), fh = fb * fb - ( dot( foc, foc ) - fr * fr );
          if ( fh > 0.0 ) { fh = sqrt( fh ); float t0 = max( - fb - fh, 0.0 ), t1 = min( - fb + fh, fL );
            fogD *= 1.0 - fogHole.w * clamp( ( t1 - t0 ) / fL, 0.0, 1.0 ); }
        }
      }
      float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fogD * fogD * fogLayer );
    #else
      float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
    #endif
    #ifdef FOG_ADD
      gl_FragColor.rgb *= 1.0 - fogFactor; // 加法混合的光（螢火、光柱、光暈）在霧裡只會變暗，不會把霧色再加一次
    #else
      vec3 fogDir = normalize( vFogWorld - cameraPosition );
      float fogS = max( dot( fogDir, fogSun.xyz ), 0.0 );
      vec3 fogCol = fogColor * mix( vec3( 1.0 ), mix( vec3( 0.60, 0.72, 0.66 ), vec3( 1.02, 1.03, 0.98 ), smoothstep( -0.25, 0.55, fogDir.y ) ), fogSun.w );
      fogCol += vec3( 0.62, 0.47, 0.25 ) * ( 0.45 * pow( fogS, 2.5 ) + 0.55 * pow( fogS, 10.0 ) ) * fogSun.w;
      gl_FragColor.rgb = mix( gl_FragColor.rgb, fogCol, fogFactor );
    #endif
  #endif`;
}

// ------------------------------------------------------------------ composable shader patches
const NOISE_GLSL = `
  float mHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
  float mNoise( vec3 x ) { vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( mix( mHash( i ), mHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( mHash( i + vec3( 0, 1, 0 ) ), mHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
                mix( mix( mHash( i + vec3( 0, 0, 1 ) ), mHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( mHash( i + vec3( 0, 1, 1 ) ), mHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
  float mFbm( vec3 p ) { return 0.55 * mNoise( p ) + 0.3 * mNoise( p * 2.1 ) + 0.15 * mNoise( p * 4.3 ); }`;
export const fogAdd = (mat) => { mat.defines = { ...(mat.defines || {}), FOG_ADD: '' }; return mat; };
// 去背貼圖的邊緣在縮小取樣時會混到透明黑，除回 alpha 還原葉色
const unbleed = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb /= max( diffuseColor.a, 0.25 );'); };
const upLit = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize( vNormal );'); }; // 葉片兩面同光：背面不翻轉法線，否則半數草叢會全黑
export function patchMat(mat, key, patches) {
  mat.onBeforeCompile = (sh) => { sh.uniforms.fogHole = fogHole; sh.uniforms.fogSun = fogSun; for (const p of patches) p(sh, mat); };
  mat.customProgramCacheKey = () => key;
  return mat;
}
const PATCH = {
  moss: ({ amount = 1, color = 0x66713f, low = 1.6, streak = 0.55 } = {}) => (sh, mat) => {
    mat.userData.moss = mat.userData.moss || { value: amount };
    sh.uniforms.uMoss = mat.userData.moss; sh.uniforms.uMossCol = { value: new THREE.Color(color) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMWP; varying vec3 vMWN;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 mwp = vec4( transformed, 1.0 ); vec3 mwn = objectNormal;
        #ifdef USE_INSTANCING
          mwp = instanceMatrix * mwp; mwn = mat3( instanceMatrix ) * mwn;
        #endif
        vMWP = ( modelMatrix * mwp ).xyz; vMWN = normalize( mat3( modelMatrix ) * mwn );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMWP; varying vec3 vMWN; uniform float uMoss; uniform vec3 uMossCol;' + NOISE_GLSL)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float mn = mFbm( vMWP * 0.9 );
        float mUp = smoothstep( 0.15, 0.75, vMWN.y + ( mn - 0.5 ) * 0.9 );
        float mLow = ( 1.0 - smoothstep( 0.0, ${low.toFixed(2)}, vMWP.y ) ) * smoothstep( 0.35, 0.6, mn );
        float mSide = smoothstep( ${(1 - streak).toFixed(2)}, 1.0, mNoise( vMWP * vec3( 1.3, 0.22, 1.3 ) ) ) * smoothstep( -0.2, 0.6, -vMWN.z + vMWN.x * 0.3 );
        float mossK = clamp( max( max( mUp, mLow ), mSide ) * uMoss, 0.0, 1.0 );
        diffuseColor.rgb = mix( diffuseColor.rgb, uMossCol * ( 0.62 + 0.75 * mFbm( vMWP * 4.0 ) ), mossK );`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 1.0, mossK );');
  },
  wind: ({ strength = 0.25 } = {}) => (sh) => {
    sh.uniforms.uTime = uTime; sh.uniforms.uWind = uWind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec2 uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 wbase = vec3( 0.0 );
        #ifdef USE_INSTANCING
          wbase = instanceMatrix[3].xyz;
        #endif
        float wk = max( position.y, 0.0 ) * ${strength.toFixed(3)};
        float wl = length( uWind );
        transformed.x += ( sin( uTime * 1.3 + wbase.x * 0.21 + wbase.z * 0.13 + position.y * 0.6 ) * ( 0.6 + wl * 0.4 ) + uWind.x * 0.5 ) * wk;
        transformed.z += ( cos( uTime * 1.07 + wbase.z * 0.19 + position.y * 0.5 ) * 0.6 * ( 0.6 + wl * 0.4 ) + uWind.y * 0.5 ) * wk;`);
  },
  pbrAttr: () => (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aPbr; varying vec2 vPbr;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vPbr = aPbr;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPbr;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = vPbr.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = vPbr.y;');
  },
  // 紅光前搖 Fresnel 邊緣光（Telegraph Rim Flash）＋狀態體表色調＋受擊閃白
  char: (U) => (sh) => {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform vec3 uTint; uniform float uFlash;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rimF = pow( 1.0 - clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0.0, 1.0 ), 2.2 );
        totalEmissiveRadiance += uRim * rimF * 2.2 + uTint * ( 0.22 + 0.78 * rimF ) + vec3( uFlash );`);
  },
};
export function charUniforms() { return { uRim: { value: new THREE.Color(0, 0, 0) }, uTint: { value: new THREE.Color(0, 0, 0) }, uFlash: { value: 0 } }; }
export const mossify = (mat, opts = {}) => patchMat(mat, 'moss_' + (opts.key || 'm'), [PATCH.moss(opts)]);
// F003 recipe — 柔邊光柱：依視角（掠射邊緣淡出）與離鏡頭距離淡出，避免光柱出現硬邊與穿臉
const softShaft = (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSN; varying vec3 vSV;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      vSN = normalize( normalMatrix * normal );
      vSV = - mvPosition.xyz;`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSN; varying vec3 vSV;')
    .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      float sEdge = abs( dot( normalize( vSN ), normalize( vSV ) ) );
      diffuseColor.a *= smoothstep( 0.05, 0.6, sEdge ) * smoothstep( 2.0, 9.0, length( vSV ) );`);
};
// 霧團 sprite 貼地淡出：依世界高度淡掉下緣，避免切進地面出現水平硬邊
export const softGround = (mat, key) => patchMat(mat, 'mist_' + key, [(sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vPY;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vPY = position.y;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPY;').replace('#include <map_particle_fragment>', `#include <map_particle_fragment>\n diffuseColor.a *= smoothstep( 0.0, ${(mat.size * 0.3).toFixed(2)}, vPY + ( 0.5 - gl_PointCoord.y ) * ${mat.size.toFixed(1)} );`);
}]);
const windify = (mat, opts = {}) => patchMat(mat, 'wind_' + (opts.key || 'w'), [PATCH.wind(opts), unbleed, ...(opts.up ? [upLit] : [])]);

// ------------------------------------------------------------------ canvas textures
function grassCanvas() { return canvas(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); let gs = 303; const r = () => ((gs = (gs * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 26; i++) { const x0 = 6 + r() * (w - 12), lean = (r() - 0.5) * 34, tall = h * (0.45 + r() * 0.55), wd = 2.5 + r() * 3.5, c = 70 + r() * 60;
    const gr = g.createLinearGradient(0, h, 0, h - tall); gr.addColorStop(0, `rgb(${c * 0.85 | 0},${c * 0.98 | 0},${c * 0.6 | 0})`); gr.addColorStop(1, `rgb(${c * 1.05 | 0},${c * 1.25 | 0},${c * 0.7 | 0})`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(x0 - wd, h); g.quadraticCurveTo(x0 + lean * 0.3, h - tall * 0.6, x0 + lean, h - tall); g.quadraticCurveTo(x0 + lean * 0.3 + wd * 0.4, h - tall * 0.6, x0 + wd, h); g.fill(); } }); }
function canvas(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d', { willReadFrequently: true }), w, h); return c; }
export function tex(c, rep = [1, 1], srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export const makeCanvas = canvas;
function normalFromHeight(hc, strength = 2.5) {
  const w = hc.width, h = hc.height, src = hc.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  return canvas(w, h, (g) => {
    const img = g.createImageData(w, h), d = img.data, H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
}
const barkCache = new Map();
// 裂片樹皮：直向拉長的裂片（Voronoi）＋纖維細紋。貼圖一格約 2 m × 1.3 m，像素接近正方，近看不會變成橫向蟲紋。
// 高度圖與法線全層共用一份，各色調只重算顏色。
let barkBase = null;
function barkHeight() {
  if (barkBase) return barkBase; const W = 512, Hh = 384, CX = 14, CY = 2, tab = new Float32Array(4096); { let k = 9176; for (let i = 0; i < 4096; i++) { k = (k * 16807) % 2147483647; tab[i] = k / 2147483647; } }
  const hs = (a, b, q) => tab[((a * 73) ^ (b * 1579) ^ (q * 283)) & 4095], md = (a, n) => ((a % n) + n) % n;
  const vn = (x, y, px, py, q) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), a = md(xi, px), b = md(xi + 1, px), c = md(yi, py), d = md(yi + 1, py), t = hs(a, c, q) + (hs(b, c, q) - hs(a, c, q)) * ux, e = hs(a, d, q) + (hs(b, d, q) - hs(a, d, q)) * ux; return t + (e - t) * uy; };
  const H = new Float32Array(W * Hh), id = new Float32Array(W * Hh);
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const uu = x / W, vv = y / Hh, u = uu * CX + (vn(uu * 14, vv * 9, 14, 9, 1) - 0.5) * 0.75 + (vn(uu * 40, vv * 24, 40, 24, 2) - 0.5) * 0.22, v = vv * CY + (vn(uu * 24, vv * 5, 24, 5, 3) - 0.5) * 0.6; let f1 = 9, f2 = 9, who = 0; const ci = Math.floor(u), cj = Math.floor(v);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = md(ci + i, CX), b = md(cj + j, CY), dx = ci + i + 0.5 + (hs(a, b, 11) - 0.5) * 0.7 - u, dy = cj + j + 0.5 + (hs(a, b, 12) - 0.5) * 0.9 - v, d = Math.sqrt(dx * dx + dy * dy); if (d < f1) { f2 = f1; f1 = d; who = hs(a, b, 13); } else if (d < f2) f2 = d; }
    let c = Math.min(1, Math.max(0, (f2 - f1 - 0.015) / 0.36)); c = Math.pow(c * c * (3 - 2 * c), 0.7); const fib = vn(uu * 110, vv * 8, 110, 8, 4) * 0.6 + vn(uu * 230, vv * 21, 230, 21, 5) * 0.4, chip = vn(uu * 30, vv * 18, 30, 18, 6);
    H[y * W + x] = c * (0.5 + who * 0.09 + fib * 0.24 + chip * 0.17) + (1 - c) * fib * 0.12; id[y * W + x] = who;
  }
  const hgt = canvas(W, Hh, (g) => { const img = g.createImageData(W, Hh), d = img.data; for (let i = 0; i < W * Hh; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.min(255, H[i] * 255); d[i * 4 + 3] = 255; } g.putImageData(img, 0, 0); });
  return (barkBase = { W, Hh, H, id, vn, normal: tex(normalFromHeight(hgt, 2.7), [2, 3], false) });
}
function barkTextures(tone = [118, 100, 84]) {
  const key = tone.join(','); if (barkCache.has(key)) return barkCache.get(key); const { W, Hh, H, id, vn, normal } = barkHeight();
  const col = canvas(W, Hh, (g) => { const img = g.createImageData(W, Hh), d = img.data;
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const i = y * W + x, h = H[i], w = id[i] - 0.5, n = vn(x / W * 7, y / Hh * 5, 7, 5, 21), li = vn(x / W * 26, y / Hh * 17, 26, 17, 22) * 0.7 + vn(x / W * 60, y / Hh * 44, 60, 44, 23) * 0.3, lic = Math.min(1, Math.max(0, (li - 0.62) / 0.1)) * Math.min(1, h * 2), k = (0.4 + h * 0.84) * (0.84 + n * 0.3);
      d[i * 4] = tone[0] * k * (1 + w * 0.1) * (1 + lic * 0.14); d[i * 4 + 1] = tone[1] * k * (1 + w * 0.06) * (1 + lic * 0.26); d[i * 4 + 2] = tone[2] * k * (1 - w * 0.1) * (1 + lic * 0.12); d[i * 4 + 3] = 255; }
    g.putImageData(img, 0, 0); });
  const out = { map: tex(col, [2, 3]), normalMap: normal }; barkCache.set(key, out); return out;
}
const leafCanvas = () => canvas(256, 256, (g, w, h) => {
  for (let i = 0; i < 520; i++) {
    const a = rnd() * 6.283, rr = Math.sqrt(rnd()) * 118, x = w / 2 + Math.cos(a) * rr, y = h / 2 + Math.sin(a) * rr * 0.86;
    g.fillStyle = `hsl(${92 + rnd() * 30},${30 + rnd() * 25}%,${22 + rnd() * 18}%)`;
    g.save(); g.translate(x, y); g.rotate(rnd() * 6.283); g.beginPath(); g.ellipse(0, 0, 4 + rnd() * 5, 2 + rnd() * 2.5, 0, 0, 6.283); g.fill(); g.restore();
  }
});
const strandCanvas = () => canvas(64, 256, (g, w, h) => {
  for (let i = 0; i < 46; i++) { const x = 6 + rnd() * (w - 12), len = h * (0.35 + rnd() * 0.65); g.strokeStyle = `rgba(${110 + rnd() * 40},${128 + rnd() * 40},${82 + rnd() * 30},${0.6 + rnd() * 0.4})`; g.lineWidth = 1 + rnd() * 2.2; g.beginPath(); g.moveTo(x, 0); let cx = x; for (let y = 0; y < len; y += 8) { cx += (rnd() - 0.5) * 3; g.lineTo(cx, y); } g.stroke(); }
});
const fernCanvas = () => canvas(128, 256, (g, w, h) => {
  g.strokeStyle = '#6d7f4c'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 6); g.stroke();
  for (let y = 12; y < h - 26; y += 9) { const v = y / h, L = 62 * Math.min(1, v * 1.7) * (v > 0.72 ? 1 - (v - 0.72) * 2.2 : 1); // 羽狀複葉：每側小葉獨立、尖端收束
    for (const sd of [-1, 1]) { g.fillStyle = `hsl(${84 + rnd() * 20},${24 + rnd() * 12}%,${34 + rnd() * 14}%)`; g.beginPath(); g.moveTo(w / 2, y + 4); g.quadraticCurveTo(w / 2 + sd * L * 0.5, y - 6, w / 2 + sd * L, y - 9); g.quadraticCurveTo(w / 2 + sd * L * 0.5, y + 3, w / 2, y + 8); g.fill(); } }
});
const groundCanvas = () => canvas(512, 512, (g, w, h) => {
  const img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = PERLIN.noise(x * 0.02, y * 0.02, 0.5) * 0.5 + PERLIN.noise(x * 0.08, y * 0.08, 2) * 0.3; const i = (y * w + x) * 4; d[i] = 58 + n * 30; d[i + 1] = 62 + n * 30; d[i + 2] = 42 + n * 18; d[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 6500; i++) { const r = rnd(); g.fillStyle = r < 0.4 ? `rgba(${92 + rnd() * 36},${74 + rnd() * 24},${50 + rnd() * 16},0.34)` : r < 0.75 ? `rgba(${66 + rnd() * 24},${78 + rnd() * 26},${48 + rnd() * 16},0.34)` : `rgba(${28 + rnd() * 20},${30 + rnd() * 18},${24 + rnd() * 12},0.4)`; g.save(); g.translate(rnd() * w, rnd() * h); g.rotate(rnd() * 6.3); g.beginPath(); g.ellipse(0, 0, 2 + rnd() * 6, 1 + rnd() * 3, 0, 0, 6.283); g.fill(); g.restore(); }
});
const dirtCanvas = () => canvas(256, 512, (g, w, h) => {
  const img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, e = Math.min(u, 1 - u) * 2; const n = PERLIN.noise(x * 0.04, y * 0.04, 4) * 0.5 + 0.5; const i = (y * w + x) * 4; d[i] = 82 + n * 30; d[i + 1] = 74 + n * 24; d[i + 2] = 60 + n * 18; d[i + 3] = 255 * Math.min(1, Math.max(0, (e - 0.08 + (n - 0.5) * 0.5) * 3.2)); }
  g.putImageData(img, 0, 0);
});
export const softDotTex = () => tex(canvas(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }));
export const shaftTex = () => tex(canvas(8, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#000'); gr.addColorStop(0.25, '#888'); gr.addColorStop(0.85, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), [1, 1], false);
const shingleCanvas = () => canvas(256, 128, (g, w, h) => { // 木瓦：錯縫三排
  g.fillStyle = '#5a4a3c'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r++) for (let i = -1; i < 9; i++) { const c = 150 + rnd() * 80; g.fillStyle = `rgb(${c},${c * 0.92},${c * 0.82})`; g.fillRect(i * 32 + (r % 2) * 16 + 1.5, r * 32, 29, 29 + rnd() * 3); g.fillStyle = 'rgba(30,20,14,.35)'; g.fillRect(i * 32 + (r % 2) * 16 + 1.5, r * 32, 29, 4); }
});
const clothCanvas = () => canvas(64, 128, (g, w, h) => { g.fillStyle = '#e9e2d2'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(70,45,25,.5)'; g.fillRect(5, 0, 4, h); g.fillRect(w - 9, 0, 4, h); g.beginPath(); g.arc(w / 2, h * 0.42, 13, 0, 6.283); g.lineWidth = 5; g.strokeStyle = 'rgba(70,45,25,.6)'; g.stroke(); g.fillRect(w / 2 - 2, h * 0.42, 4, 34); });
const patinaCanvas = () => canvas(128, 128, (g, w, h) => {
  const img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = PERLIN.noise(x * 0.07, y * 0.07, 9) * 0.5 + 0.5; const p = n > 0.55 ? (n - 0.55) * 2.2 : 0; const i = (y * w + x) * 4; d[i] = lerp(150, 90, p) * (0.8 + n * 0.3); d[i + 1] = lerp(112, 140, p) * (0.8 + n * 0.3); d[i + 2] = lerp(62, 112, p) * (0.8 + n * 0.3); d[i + 3] = 255; }
  g.putImageData(img, 0, 0);
});

// ------------------------------------------------------------------ organic geometry
export function organicTube(points, radius, { radial = 10, seg = 18, bump = 0.12, freq = 0.9, sd = 0, uRep = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const fr = curve.computeFrenetFrames(seg, false), len = curve.getLength();
  const pos = [], uv = [], idx = [], p = new THREE.Vector3(), dir = new THREE.Vector3();
  const rf = typeof radius === 'function' ? radius : () => radius;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg; curve.getPointAt(t, p); const N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      dir.set(0, 0, 0).addScaledVector(N, ca).addScaledVector(B, sa);
      const r0 = rf(t, a), n = PERLIN.noise(ca * 1.4 + sd, sa * 1.4 + sd * 0.7, t * len * freq * 0.35 + sd * 3.1), r = r0 * (1 + n * bump * 2);
      pos.push(p.x + dir.x * r, p.y + dir.y * r, p.z + dir.z * r);
      uv.push((j / radial) * uRep, (t * len) / Math.max(0.6, r0 * 6.283) * uRep);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const merge = (list) => mergeGeometries(list, false);
// colored, non-indexed merge for static batches (每個材質一個 draw call)
function prep(g, color = 0xffffff, m = null) {
  let x = g.index ? g.toNonIndexed() : g.clone(); if (m) x.applyMatrix4(m);
  const n = x.attributes.position.count;
  if (!x.attributes.normal) x.computeVertexNormals();
  if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  const c = color instanceof THREE.Color ? color : new THREE.Color(color), ca = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { ca[i * 3] = c.r; ca[i * 3 + 1] = c.g; ca[i * 3 + 2] = c.b; }
  x.setAttribute('color', new THREE.Float32BufferAttribute(ca, 3));
  for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) x.deleteAttribute(k);
  for (const k of Object.keys(x.morphAttributes)) delete x.morphAttributes[k];
  return x;
}
class Batch { constructor() { this.list = []; } add(g, color, m) { this.list.push(prep(g, color, m)); return this; } build(mat, { cast = true, receive = true } = {}) { if (!this.list.length) return null; const mesh = new THREE.Mesh(mergeGeometries(this.list, false), mat); mesh.castShadow = cast; mesh.receiveShadow = receive; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); return mesh; } }
function rootBundle(a, b, { count = 5, spread = 0.35, thick = 0.16, twist = 1.4, sd = 0, seg = 14, taper = 0.75 } = {}) {
  const axis = b.clone().sub(a), L = axis.length(); axis.normalize();
  const side = Math.abs(axis.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(axis, side).normalize(), w = new THREE.Vector3().crossVectors(axis, u).normalize();
  const out = [];
  for (let k = 0; k < count; k++) {
    const ph = (k / count) * 6.283 + sd, pts = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6, ang = ph + t * twist * 3.1415, s = spread * (0.75 + 0.25 * Math.sin(t * 3.1 + k)) * (1 - t * 0.25); pts.push(a.clone().addScaledVector(axis, L * t).addScaledVector(u, Math.cos(ang) * s).addScaledVector(w, Math.sin(ang) * s)); }
    const th = thick * (0.7 + 0.5 * ((k * 0.37 + sd) % 1));
    out.push(organicTube(pts, (t) => th * (1 - t * (1 - taper)), { radial: 7, seg, bump: 0.18, sd: sd + k * 1.7 }));
  }
  return merge(out);
}
function branchFan(base, dir, len, depth, thick, sd, out, tips, radial = 8) {
  const pts = [base.clone()]; const d = dir.clone().normalize();
  for (let i = 1; i <= 4; i++) { d.x += PERLIN.noise(sd + i, 1.3, 0) * 0.5; d.z += PERLIN.noise(sd, i * 1.7, 2) * 0.5; d.y += 0.08; d.normalize(); pts.push(pts[i - 1].clone().addScaledVector(d, len / 4)); }
  out.push(organicTube(pts, (t) => thick * (1 - t * 0.78), { radial: depth > 1 ? radial : Math.max(5, radial - 2), seg: 10, bump: 0.15, sd }));
  if (depth > 1) for (let k = 0; k < 2; k++) { const nd = d.clone().add(V((rnd() - 0.5) * 1.6, 0.25 + rnd() * 0.4, (rnd() - 0.5) * 1.6)); branchFan(pts[2 + k].clone(), nd, len * 0.55, depth - 1, thick * 0.45, sd + k * 3.3 + 1, out, tips, radial); }
  else tips.push(pts[4]);
}
// 碰撞半徑取自實際網格：掃描人身高度（0.1–2.2 m）內最外側的頂點，避免走進樹幹或鏡頭穿進樹裡看到內部
function maxRadius(geo, y0 = 0.1, y1 = 2.2) { const p = geo.attributes.position; let r = 0; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y >= y0 && y <= y1) r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i))); } return r; }
// 沿著管狀網格（巨樹板根、倒木）放一串碰撞圓：只要管身伸進人身高度就擋住，避免走進去看到內部
function tubeColliders(points, rf, M, addCollider, { bump = 0.16, step = 1.1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => p.clone().applyMatrix4(M)), false, 'centripetal'), sc = new THREE.Vector3().setFromMatrixScale(M).x, p = new THREE.Vector3();
  const n = Math.max(4, Math.ceil(curve.getLength() / step));
  for (let i = 0; i <= n; i++) {
    const t = i / n; curve.getPointAt(t, p); const rr = rf(t) * sc * (1 + bump * 2);
    const dy = p.y < 0 ? -p.y : p.y > 2.2 ? p.y - 2.2 : 0, hw = dy >= rr ? 0 : Math.sqrt(rr * rr - dy * dy);
    if (p.y + rr > 0.45 && hw > 0.15) addCollider({ x: p.x, z: p.z, r: hw + 0.05, h: p.y + rr, kind: 'root' });
  }
}
function forestTreeVariant(sd, H, lod = 0) {
  const parts = [], tips = [];
  const trunkPts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; trunkPts.push(V(PERLIN.noise(sd, t * 2, 0) * 1.2 * t, -0.6 + t * H, PERLIN.noise(t * 2, sd, 1) * 1.2 * t)); }
  const R = 0.85 + rnd() * 0.35;
  parts.push(organicTube(trunkPts, (t) => R * (1 - t * 0.62) + R * 1.3 * Math.exp(-t * 18), { radial: lod ? 7 : 12, seg: lod ? 10 : 26, bump: 0.13, sd, freq: 1.2, uRep: 2 }));
  const nR = lod ? 3 : 5 + Math.floor(rnd() * 3);
  for (let k = 0; k < nR; k++) {
    const a = (k / nR) * 6.283 + rnd() * 0.5, reach = 2.4 + rnd() * 2.2;
    parts.push(organicTube([V(Math.cos(a) * R * 0.5, 1.6, Math.sin(a) * R * 0.5), V(Math.cos(a) * R * 1.3, 0.7, Math.sin(a) * R * 1.3), V(Math.cos(a + 0.15) * reach * 0.65, 0.12, Math.sin(a + 0.15) * reach * 0.65), V(Math.cos(a + 0.25) * reach, -0.35, Math.sin(a + 0.25) * reach)], (t) => R * 0.45 * (1 - t * 0.85) + 0.05, { radial: lod ? 5 : 8, seg: lod ? 5 : 10, bump: 0.18, sd: sd + k }));
  }
  const nB = lod ? 3 : 4 + Math.floor(rnd() * 2);
  for (let k = 0; k < nB; k++) {
    const t = 0.48 + (k / nB) * 0.42, a = k * 2.4 + rnd(), base = V(PERLIN.noise(sd, t * 2, 0) * 1.2 * t, -0.6 + t * H, PERLIN.noise(t * 2, sd, 1) * 1.2 * t);
    branchFan(base, V(Math.cos(a), 0.55 + rnd() * 0.4, Math.sin(a)), 6 + rnd() * 4, lod ? 1 : 2, R * 0.42, sd + k * 5.1, parts, tips, lod ? 5 : 8);
  }
  tips.push(trunkPts[6].clone().add(V(0, 1, 0)));
  const trunkR = maxRadius(parts[0]);
  return { geo: merge(parts), tips, trunkR };
}

// ------------------------------------------------------------------ loaders (data: URLs decoded in-page so single-file builds work)
function bufferFrom(url) {
  if (url.startsWith('data:')) { const b = atob(url.slice(url.indexOf(',') + 1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return Promise.resolve(u.buffer); }
  return fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
}
export function loadHdrEnvironment(renderer, scene, url, intensity = 0.55) {
  return bufferFrom(url).then((buf) => {
    const d = new HDRLoader().parse(buf);
    const hdr = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type);
    Object.assign(hdr, { colorSpace: THREE.LinearSRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, flipY: true, mapping: THREE.EquirectangularReflectionMapping }); hdr.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(hdr).texture; scene.environmentIntensity = intensity; hdr.dispose(); pm.dispose(); return true;
  }).catch(() => false);
}
const weaponCache = new Map();
function loadSwordGlb(url, len = 1.05) {
  if (!weaponCache.has(url)) weaponCache.set(url, new Promise((res) => {
    try { const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
      bufferFrom(url).then(buf => L.parse(buf, '', (gl) => {
        const o = gl.scene, size = new THREE.Box3().setFromObject(o).getSize(V(0, 0, 0));
        const longAxis = size.y >= size.x && size.y >= size.z ? 'y' : size.x >= size.z ? 'x' : 'z';
        if (longAxis === 'x') o.rotation.z = Math.PI / 2; if (longAxis === 'z') o.rotation.x = Math.PI / 2;
        const wrap = new THREE.Group(); wrap.add(o); res({ wrap, size: Math.max(size.x, size.y, size.z) }); }, () => res(null))).catch(() => res(null)); } catch { res(null); }
  }));
  return weaponCache.get(url).then(r => { if (!r) return null; const w = r.wrap.clone(true); w.scale.setScalar(len / r.size); const b = new THREE.Box3().setFromObject(w); w.position.y = -b.min.y - 0.12;
    w.traverse(m => { if (m.isMesh) { m.castShadow = true; m.material = m.material.clone(); } }); const g = new THREE.Group(); g.add(w); return g; });
}
// 單手曲刀（本層原創）：漸寬彎刃＋血槽＋刃紋亮邊、葉形雙叉護手、編織柄與獸首柄頭。握把在原點、刀身朝 +y
function sabreMesh(len = 1.24) {
  const L = len - 0.13, N = 30, pos = [], col = [], idx = [], bend = (t) => 0.2 * Math.pow(t, 1.9), wide = (t) => (0.03 + 0.017 * Math.sin(Math.min(1, t * 1.18) * Math.PI * 0.9) * (t < 0.86 ? 1 : 1 - (t - 0.86) * 2.2)) * (t > 0.9 ? Math.max(0.02, (1 - t) / 0.1) : 1);
  // 斷面六點：刀背、血槽上下緣、刃面、刃口（兩側對稱）
  const prof = [[-1, 0, 0.0075], [-0.62, 0, 0.0085], [-0.36, 0, 0.0045], [-0.08, 0, 0.0078], [0.62, 0, 0.0052], [1, 0, 0.0005]], tint = [0xaeb6bf, 0xc4ccd3, 0x7f8790, 0xcfd6dc, 0xdfe5ea, 0xffffff].map(c => new THREE.Color(c));
  for (const sd of [1, -1]) { const base = pos.length / 3;
    for (let i = 0; i <= N; i++) { const t = i / N, x0 = bend(t), w = wide(t), th = t > 0.9 ? Math.max(0.1, (1 - t) / 0.1) : 1; prof.forEach(([u, , h], k) => { pos.push(-(x0 - 0.01) - u * w, 0.105 + t * L, sd * h * th); const c = tint[k]; col.push(c.r, c.g, c.b); }); }
    const M = prof.length; for (let i = 0; i < N; i++) for (let k = 0; k < M - 1; k++) { const a = base + i * M + k, b = a + M; if (sd > 0) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); blade.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); blade.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); blade.setIndex(idx); blade.computeVertexNormals();
  const b = new Batch(), gold = 0xc79a45, dark = 0x2e2119, T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), R = (x, y, z) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z));
  { const g = blade.toNonIndexed(), keep = g.attributes.color.clone(); b.add(g, 0xffffff); b.list[b.list.length - 1].setAttribute('color', keep); }
  for (const s of [-1, 1]) { // 護手：兩片葉形叉臂
    b.add(organicTube([V(0, 0.1, 0), V(s * 0.05, 0.099, 0), V(s * 0.095, s > 0 ? 0.1 : 0.114, 0), V(s * 0.13, s > 0 ? 0.072 : 0.155, 0)], (t) => 0.0145 * (1 - t * 0.72) + 0.002, { radial: 8, seg: 16, bump: 0 }), gold);
    b.add(new THREE.SphereGeometry(0.0095, 8, 6), 0xe3c071, T(s * 0.131, s > 0 ? 0.071 : 0.156, 0)); }
  b.add(new THREE.CylinderGeometry(0.021, 0.027, 0.03, 12), gold, T(0, 0.1, 0)); b.add(new THREE.OctahedronGeometry(0.013, 0), 0xb8452f, T(0, 0.1, 0.024)); b.add(new THREE.OctahedronGeometry(0.013, 0), 0xb8452f, T(0, 0.1, -0.024));
  { const g = new THREE.CylinderGeometry(0.0175, 0.0195, 0.18, 12, 8); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.pow(Math.max(0, -p.getY(i)) / 0.09, 2) * 0.012); g.computeVertexNormals(); b.add(g, dark, T(0, 0, 0)); }
  for (let i = 0; i < 9; i++) { const y = 0.078 - i * 0.0195, x = Math.pow(Math.max(0, -y) / 0.09, 2) * 0.012; b.add(new THREE.TorusGeometry(0.0198, 0.0028, 4, 14), i % 2 ? 0x7a5630 : 0x5a3d22, T(x, y, 0).multiply(R(Math.PI / 2 + 0.42, 0, 0))); }
  b.add(organicTube([V(0.012, -0.088, 0), V(0.016, -0.108, 0), V(0.03, -0.124, 0), V(0.05, -0.126, 0)], (t) => 0.02 * (1 - t * 0.62), { radial: 8, seg: 8, bump: 0 }), gold); b.add(new THREE.SphereGeometry(0.0095, 8, 6), 0xe3c071, T(0.052, -0.126, 0)); b.add(new THREE.SphereGeometry(0.007, 6, 5), 0xb8452f, T(0.03, -0.112, 0.013)); b.add(new THREE.SphereGeometry(0.007, 6, 5), 0xb8452f, T(0.03, -0.112, -0.013));
  return b.build(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.92, roughness: 0.24, side: THREE.DoubleSide }));
}
// procedural blades (fallback): grip at origin, blade along +y
function proceduralWeapon(kind, len = 1.05) {
  if (kind === 'curved') return sabreMesh(len);
  const b = new Batch(), steel = kind === 'rapier' ? 0xe2e5df : 0xd6dbdf, trim = kind === 'curved' ? 0xc9a24e : kind === 'rapier' ? 0xc8ccd4 : 0x9a8a6a, L = len - 0.12;
  const blade = new THREE.Shape();
  if (kind === 'curved') { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([0.11 * t * t, t * L]); }
    blade.moveTo(-0.03, 0); for (const [x, y] of pts) blade.lineTo(x - 0.03 + (y > L * 0.92 ? (y - L * 0.92) * 0.6 : 0), y); for (let i = 12; i >= 0; i--) { const [x, y] = pts[i]; blade.lineTo(x + 0.035 - (i === 12 ? 0.03 : 0), y); } blade.closePath(); }
  else { const w = kind === 'rapier' ? 0.012 : 0.034; blade.moveTo(-w, 0); blade.lineTo(-w * 0.9, L * 0.86); blade.lineTo(0, L); blade.lineTo(w * 0.9, L * 0.86); blade.lineTo(w, 0); blade.closePath(); }
  b.add(new THREE.ExtrudeGeometry(blade, { depth: 0.007, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }), steel, new THREE.Matrix4().makeTranslation(0, 0.1, -0.0035));
  if (kind === 'rapier') { const cup = new THREE.SphereGeometry(0.06, 12, 6, 0, 6.283, 0, 1.3); b.add(cup, trim, new THREE.Matrix4().makeTranslation(0, 0.1, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI))); b.add(new THREE.TorusGeometry(0.07, 0.007, 4, 16, Math.PI), trim, new THREE.Matrix4().makeTranslation(0, 0.02, 0.03).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2))); }
  else b.add(organicTube([V(-0.13, 0.12, 0), V(-0.05, 0.095, 0), V(0.05, 0.095, 0), V(0.13, 0.12, 0)], 0.018, { radial: 6, seg: 6, bump: 0 }), trim);
  b.add(new THREE.CylinderGeometry(0.019, 0.022, 0.19, 8, 1), 0x3b2818);
  b.add(new THREE.SphereGeometry(0.03, 8, 6), trim, new THREE.Matrix4().makeTranslation(0, -0.11, 0));
  return b.build(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.95, roughness: 0.22 }));
}
// a swappable weapon: starts procedural, upgrades to the shared floor-001 GLB when it loads
export function weaponModel(kind, url = null, len = 1.05) {
  const group = new THREE.Group(), info = { source: 'procedural', onChange: null };
  const proc = proceduralWeapon(kind, len); group.add(proc);
  if (url) loadSwordGlb(url, len).then(o => { if (!o) return; group.remove(proc); group.add(o); info.source = 'glb'; info.onChange?.(); }).catch(() => { });
  return { group, info, len };
}

// ------------------------------------------------------------------ culled instancing (依距離剔除＋LOD，一種幾何一個 draw call)
class Culled {
  constructor(parent, geo, mat, mats, { cast = false, receive = true } = {}) {
    this.mats = mats; this.xz = new Float32Array(mats.length * 2); mats.forEach((m, i) => { this.xz[i * 2] = m.elements[12]; this.xz[i * 2 + 1] = m.elements[14]; });
    this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, mats.length)); this.mesh.count = 0; this.mesh.castShadow = cast; this.mesh.receiveShadow = receive;
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); this.mesh.matrixAutoUpdate = false; parent.add(this.mesh);
  }
  update(cx, cz, r0, r1) {
    let n = 0; const a0 = r0 * r0, a1 = r1 * r1, xz = this.xz;
    for (let i = 0; i < this.mats.length; i++) { const dx = xz[i * 2] - cx, dz = xz[i * 2 + 1] - cz, d = dx * dx + dz * dz; if (d >= a0 && d < a1) this.mesh.setMatrixAt(n++, this.mats[i]); }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.boundingSphere.set(V(cx, 20, cz), r1 + 40); this.mesh.visible = n > 0;
  }
}

// ================================================================== FOREST + ZUMFUT
export function buildForest({ forest, pbr, pathX, CLEARING, addCollider, tier = 'high', clear = [] }) {
  installHeightFog();
  const perf = tier === 'performance';
  const bark = barkTextures([126, 106, 88]), barkDark = barkTextures([92, 80, 70]);
  const M = {
    bark: mossify(new THREE.MeshStandardMaterial({ ...bark, roughness: 0.93, normalScale: new THREE.Vector2(1.4, 1.4) }), { amount: 1, key: 'bark' }),
    baobab: mossify(new THREE.MeshStandardMaterial({ map: bark.map.clone(), normalMap: bark.normalMap.clone(), color: 0xf0c39a, roughness: 0.9, normalScale: new THREE.Vector2(1.6, 1.6) }), { amount: 0.75, low: 4.5, key: 'baobab' }),
    root: mossify(new THREE.MeshStandardMaterial({ ...barkDark, roughness: 0.95 }), { amount: 1.2, low: 2.2, key: 'root' }),
    leaf: windify(new THREE.MeshStandardMaterial({ map: tex(leafCanvas()), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, color: 0xc4d1b0 }), { strength: 0.05, key: 'leaf', up: true }),
    strand: windify(new THREE.MeshStandardMaterial({ map: tex(strandCanvas()), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1 }), { strength: -0.12, key: 'strand' }),
    fern: windify(new THREE.MeshStandardMaterial({ map: tex(fernCanvas()), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }), { strength: 0.16, key: 'fern', up: true }),
    grass: patchMat(new THREE.MeshStandardMaterial({ map: tex(grassCanvas()), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.95, color: 0xc2cca4 }), 'grass', [PATCH.wind({ strength: 0.32 }), unbleed, upLit]), // 草葉兩面同光（法線朝上）
    ground: new THREE.MeshStandardMaterial({ map: tex(groundCanvas(), [170, 140]), roughness: 0.97 }),
    dirt: new THREE.MeshStandardMaterial({ map: tex(dirtCanvas(), [1, 1]), transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }),
    wood: new THREE.MeshStandardMaterial({ ...pbr('oak_wood', [1, 1]), color: new THREE.Color(1.7, 4.4, 5.8), vertexColors: true, roughness: 0.82 }), // 校掉木紋貼圖的偏紅
    stone: mossify(new THREE.MeshStandardMaterial({ ...pbr('castle_stone', [1, 1]), vertexColors: true, roughness: 0.9 }), { amount: 0.8, low: 0.8, key: 'stone' }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    bronze: new THREE.MeshStandardMaterial({ map: tex(patinaCanvas()), vertexColors: true, metalness: 0.85, roughness: 0.38 }),
    shaft: patchMat(fogAdd(new THREE.MeshBasicMaterial({ color: 0xffe6b4, alphaMap: shaftTex(), transparent: true, opacity: 0.075, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), 'shaftSoft', [softShaft]),
    rock: mossify(new THREE.MeshStandardMaterial({ ...pbr('castle_stone', [0.6, 0.6]), color: 0xb8b4a8, roughness: 0.95 }), { amount: 1.1, low: 0.3, key: 'rock' }),
    tent: new THREE.MeshStandardMaterial({ color: 0x3b3350, roughness: 0.9, side: THREE.DoubleSide }),
    roof: new THREE.MeshStandardMaterial({ map: tex(shingleCanvas(), [10, 1]), vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
    cloth: new THREE.MeshStandardMaterial({ map: tex(clothCanvas()), vertexColors: true, roughness: 1, side: THREE.DoubleSide }),
  };
  const WOOD = new Batch(), STONE = new Batch(), GLOW = new Batch(), BAOBAB = new Batch(), ROOTS = new Batch(), BARK = new Batch(), TENT = new Batch(), SHAFT = new Batch(), ROOF = new Batch(), CLOTH = new Batch();
  const WIN = new THREE.Color(2.6, 1.55, 0.62), LAMP = new THREE.Color(3.2, 1.9, 0.75), ROPE = 0xc9b48c, DOOR = 0x6e5236;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), up = V(0, 1, 0);
  const at = (p, rotY = 0, s = 1) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(up, rotY), V(s, s, s));
  const TR = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

  // 天幕：純霧色的大球，讓背景跟著霧的方向性散射變化（取代單色背景）
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, depthWrite: false })); sky.renderOrder = -10; sky.frustumCulled = false; forest.add(sky);

  // ground + path ribbon
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(760, 620), M.ground); ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 150); ground.receiveShadow = true; forest.add(ground);
  { const pos = [], uv = [], idx = []; let n = 0;
    for (let z = -78; z <= 392; z += 2) { const x = pathX(z); pos.push(x - 2.2, 0.025, z, x + 2.2, 0.025, z); uv.push(0, z / 4.4, 1, z / 4.4); if (n) idx.push(n * 2 - 2, n * 2 - 1, n * 2, n * 2 - 1, n * 2 + 1, n * 2); n++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { const ia = g.index.array; for (let i = 0; i < ia.length; i += 3) { const t = ia[i + 1]; ia[i + 1] = ia[i + 2]; ia[i + 2] = t; } g.computeVertexNormals(); }
    const path = new THREE.Mesh(g, M.dirt); path.receiveShadow = true; forest.add(path); }

  // ---------- ZUMFUT (插圖 01)
  const baobabs = [{ x: 0, z: -110, s: 1 }, { x: -54, z: -142, s: 0.9 }, { x: 52, z: -146, s: 0.94 }];
  const winArch = (() => { const s = new THREE.Shape(); s.moveTo(-0.55, 0); s.lineTo(-0.55, 1.05); s.absarc(0, 1.05, 0.55, Math.PI, 0, true); s.lineTo(0.55, 0); s.closePath(); return new THREE.ShapeGeometry(s, 6); })();
  const frameArch = (() => { const s = new THREE.Shape(); s.moveTo(-0.78, -0.18); s.lineTo(-0.78, 1.05); s.absarc(0, 1.05, 0.78, Math.PI, 0, true); s.lineTo(0.78, -0.18); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, -0.18); return g; })();
  const doorArch = winArch.clone().scale(1.6, 1.55, 1);
  const lanternPos = [], lanternLights = [];
  for (const [bi, b] of baobabs.entries()) {
    const sd = bi * 9.7 + 2;
    const prof = (t) => { const y = t * 60; return (y < 3 ? 17 - y * 0.4 : 15.2 + Math.sin(t * 3.4) * 0.6) * (1 - Math.max(0, t - 0.72) * 2.3); };
    const surf = (t, a) => prof(t) * (1 + PERLIN.noise(Math.cos(a) * 1.4 + sd, Math.sin(a) * 1.4 + sd * 0.7, t * 60 * 0.9 * 0.35 + sd * 3.1) * 0.12);
    const B = at(V(b.x, 0, b.z), 0, b.s);
    const trunk = organicTube([V(0, -1, 0), V(0.6, 20, 0.3), V(-0.4, 40, 0.2), V(0, 60, 0)], (t) => prof(t), { radial: perf ? 28 : 40, seg: perf ? 30 : 46, bump: 0.06, sd, uRep: 8 });
    BAOBAB.add(trunk, 0xffffff, B);
    addCollider({ x: b.x, z: b.z, r: maxRadius(trunk, 0.1, 3) * b.s + 0.2 });
    for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283 + sd, reach = 24 + rnd() * 6;
      const rp = [V(Math.cos(a - 0.1) * 13.6, 17 + (k % 3) * 2.5, Math.sin(a - 0.1) * 13.6), V(Math.cos(a - 0.04) * 14.8, 9.5, Math.sin(a - 0.04) * 14.8), V(Math.cos(a) * 17, 3.6, Math.sin(a) * 17), V(Math.cos(a + 0.08) * 20.5, 0.6, Math.sin(a + 0.08) * 20.5), V(Math.cos(a + 0.12) * reach, -0.6, Math.sin(a + 0.12) * reach)], rrf = (t) => 2.7 * Math.min(1, 0.25 + t * 2.6) * (1 - t * 0.8) + 0.2; // 板根從樹幹高處漸漸隆起
      ROOTS.add(organicTube(rp, rrf, { radial: 12, seg: 16, bump: 0.16, sd: sd + k, uRep: 2 }), 0xffffff, B); tubeColliders(rp, rrf, B, addCollider, { bump: 0.16, step: 1.2 }); }
    const crownTips = [], crownParts = [];
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + sd; branchFan(V(Math.cos(a) * 3, 52, Math.sin(a) * 3), V(Math.cos(a), 1.1, Math.sin(a)), 22 + rnd() * 6, 2, 2.6, sd + k * 2, crownParts, crownTips); }
    for (const g of crownParts) BAOBAB.add(g, 0xffffff, B);
    b.leafMats = []; for (const tp of crownTips) for (let k = 0; k < 9; k++) { const ls = 4.2 + rnd() * 3; b.leafMats.push(new THREE.Matrix4().compose(V(b.x + (tp.x + (rnd() - 0.5) * 13) * b.s, (tp.y + (rnd() - 0.4) * 7) * b.s, b.z + (tp.z + (rnd() - 0.5) * 13) * b.s), q.setFromEuler(new THREE.Euler(rnd() * 0.6, rnd() * 6.28, rnd() * 0.6)), V(ls, ls * 0.72, ls))); }
    const place = (y, a, off) => { const r = surf(y / 60, a) * b.s + off; return new THREE.Matrix4().compose(V(b.x + Math.cos(a) * r, y * b.s, b.z + Math.sin(a) * r), q.setFromAxisAngle(up, Math.PI / 2 - a), sc); };
    for (let i = 0; i < 46; i++) { const y = 10 + rnd() * 38, a = rnd() * 6.283; GLOW.add(winArch, rnd() < 0.72 ? WIN : new THREE.Color(0.16, 0.1, 0.07), place(y, a, 0.42)); WOOD.add(frameArch, 0xffffff, place(y, a, 0.3)); } // 發光面要在木框前面，否則整扇窗被框蓋住
    for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + (k - 1) * 0.55 + (bi === 1 ? 0.8 : bi === 2 ? -0.8 : 0); WOOD.add(doorArch, DOOR, place(0.05, a, 0.12)); }
    for (let k = 0; k < 7; k++) {
      const y = 12 + k * 5.4 + rnd() * 1.5, a0 = rnd() * 6.283, arc = 0.9 + rnd() * 0.9, r = prof(y / 60) * b.s;
      WOOD.add(new THREE.CylinderGeometry(r + 2.5, r + 2.5, 0.32, 24, 1, false, a0, arc), 0xffffff, TR(b.x, y * b.s, b.z));
      const railG = new THREE.TorusGeometry(r + 2.38, 0.06, 4, 28, arc); railG.rotateX(-Math.PI / 2); railG.rotateY(a0 - Math.PI / 2);
      WOOD.add(railG, 0xffffff, TR(b.x, y * b.s + 1.05, b.z));
      for (let s = 0; s <= 6; s++) { const a = Math.PI / 2 - (a0 + (s / 6) * arc); WOOD.add(new THREE.BoxGeometry(0.12, 1.1, 0.12), 0xffffff, TR(b.x + Math.cos(a) * (r + 2.38), y * b.s + 0.55, b.z + Math.sin(a) * (r + 2.38))); }
      for (let s = 0; s <= 2; s++) { const a = Math.PI / 2 - (a0 + (s / 2) * arc); WOOD.add(organicTube([V(b.x + Math.cos(a) * (r - 0.2), y * b.s - 2.6, b.z + Math.sin(a) * (r - 0.2)), V(b.x + Math.cos(a) * (r + 2.2), y * b.s - 0.2, b.z + Math.sin(a) * (r + 2.2))], 0.13, { radial: 5, seg: 2, bump: 0 })); }
      { // 每層木廊加木瓦屋簷、門與布幔（插圖 01 的層層樹屋）
        const span = arc * 0.72, s0 = a0 + (arc - span) / 2, ry = y * b.s + 3.1;
        const roof = new THREE.CylinderGeometry(r + 0.1, r + 2.9, 1.5, 18, 3, true, s0, span); { const rp = roof.attributes.position; for (let i = 0; i < rp.count; i++) rp.setY(i, rp.getY(i) + Math.sin(rp.getX(i) * 5 + rp.getZ(i) * 3) * 0.05); }
        ROOF.add(roof, k % 2 ? 0xa5633f : 0x8f6a45, TR(b.x, ry + 0.7, b.z));
        for (let e = 0; e <= 3; e++) { const a = Math.PI / 2 - (s0 + (e / 3) * span); WOOD.add(new THREE.CylinderGeometry(0.09, 0.11, 3.1, 6), 0xb08a62, TR(b.x + Math.cos(a) * (r + 2.3), y * b.s + 1.55, b.z + Math.sin(a) * (r + 2.3))); }
        const ac = Math.PI / 2 - (s0 + span / 2); WOOD.add(doorArch, DOOR, place(y + 0.2, ac, 0.16)); GLOW.add(winArch, WIN, place(y + 0.9, ac + 0.16, 0.16)); GLOW.add(winArch, WIN, place(y + 0.9, ac - 0.16, 0.16));
        const cl = new THREE.PlaneGeometry(1.1, 2.4); CLOTH.add(cl, [0xb0503c, 0x4f7a6a, 0xc79a4b][k % 3], new THREE.Matrix4().compose(V(b.x + Math.cos(ac + 0.3) * (r + 2.55), y * b.s - 1.3, b.z + Math.sin(ac + 0.3) * (r + 2.55)), q.setFromAxisAngle(up, Math.PI / 2 - ac - 0.3), sc));
      }
      const am = Math.PI / 2 - (a0 + arc / 2); lanternPos.push(V(b.x + Math.cos(am) * (r + 2.2), y * b.s + 1.9, b.z + Math.sin(am) * (r + 2.2)));
    }
    for (let k = 0; k < 64; k++) { const a = Math.PI * 0.12 + (k / 64) * Math.PI * 0.76 + (bi === 1 ? 0.6 : bi === 2 ? -0.6 : 0), r = 26.5 * b.s + (rnd() - 0.5) * 0.3; if (bi === 1 && Math.abs(a - 0.969) < 0.15) continue; /* 升降籃入口 */ STONE.add(new THREE.BoxGeometry(1.5 + rnd() * 0.6, 0.55 + rnd() * 0.2, 0.9), 0xffffff, at(V(b.x + Math.cos(a) * r, 0.28, b.z + Math.sin(a) * r), Math.PI / 2 - a)); if (k % 3 === 0) STONE.add(new THREE.BoxGeometry(1.4, 0.5, 0.85), 0xe8e2d8, at(V(b.x + Math.cos(a) * r, 0.82, b.z + Math.sin(a) * r), Math.PI / 2 - a)); }
    const pl = new THREE.PointLight(0xffa858, 22, 34, 2); pl.position.set(b.x, 3.2, b.z + 19.8 * b.s); forest.add(pl); lanternLights.push(pl);
  }
  // rope bridges + lanterns
  for (const [ia, ib] of [[0, 1], [0, 2], [1, 2]]) for (let lvl = 0; lvl < 2; lvl++) {
    const A = baobabs[ia], Bt = baobabs[ib], y = (20 + lvl * 14 + ia * 2) * Math.min(A.s, Bt.s), dirAB = V(Bt.x - A.x, 0, Bt.z - A.z).normalize();
    const pa = V(A.x, y, A.z).addScaledVector(dirAB, 15.6 * A.s + 2.2), pb = V(Bt.x, y, Bt.z).addScaledVector(dirAB, -(15.6 * Bt.s + 2.2));
    const span = pa.distanceTo(pb), sag = span * 0.06, n = Math.floor(span / 0.62), perp = V(-dirAB.z, 0, dirAB.x);
    const cp = (t, dy = 0, side = 0) => { const p = pa.clone().lerp(pb, t); p.y -= Math.sin(t * Math.PI) * sag - dy; return p.addScaledVector(perp, side); };
    for (let i = 0; i <= n; i++) { const t = i / n, p = cp(t); m4.lookAt(p, cp(Math.min(1, t + 0.01)), up); q.setFromRotationMatrix(m4); WOOD.add(new THREE.BoxGeometry(2.0, 0.09, 0.5), 0xffffff, new THREE.Matrix4().compose(p, q, sc)); }
    for (const side of [-0.95, 0.95]) { const pts = []; for (let i = 0; i <= 12; i++) pts.push(cp(i / 12, 1.05, side)); WOOD.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.04, 4), ROPE); }
    for (let k = 1; k <= 2; k++) lanternPos.push(cp(k / 3, -1.4, 0));
    for (const [T, p] of [[A, pa], [Bt, pb]]) { const d = new THREE.Object3D(); d.position.copy(p).add(V(0, -0.15, 0)); d.lookAt(T.x, d.position.y, T.z); d.updateMatrix(); WOOD.add(new THREE.BoxGeometry(3.4, 0.3, 3.4), 0xffffff, d.matrix); }
  }
  const hangLanterns = () => { for (const p of lanternPos) { GLOW.add(new THREE.BoxGeometry(0.34, 0.46, 0.34), LAMP, TR(p.x, p.y, p.z)); WOOD.add(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4), ROPE, TR(p.x, p.y + 0.65, p.z)); }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(lanternPos.flatMap(p => [p.x, p.y, p.z]), 3)); // 霧中光暈
    forest.add(new THREE.Points(hg, fogAdd(new THREE.PointsMaterial({ map: softDotTex(), color: new THREE.Color(0.85, 0.46, 0.16), size: 4.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })))); };
  if (!perf) lanternPos.filter((_, i) => i % 6 === 0).slice(0, 3).forEach(p => { const l = new THREE.PointLight(0xffb26a, 7, 14, 2); l.position.copy(p).add(V(0, -0.3, 0)); forest.add(l); lanternLights.push(l); });
  // 樹根廣場：路燈、攤位、貨箱與木桶
  const onPath = (z) => pathX(z);
  for (const [z, sd] of [[-72, 1], [-64, -1], [-54, 1], [-44, -1], [-34, 1], [-24, -1], [-13, 1], [-2, -1]]) { const x = onPath(z) + sd * 3.4; // 進森林前的最後幾盞燈
    WOOD.add(new THREE.CylinderGeometry(0.09, 0.13, 3.2, 7), 0x9a7a58, TR(x, 1.6, z)); WOOD.add(new THREE.BoxGeometry(0.95, 0.1, 0.1), 0x9a7a58, TR(x - sd * 0.4, 3.1, z)); lanternPos.push(V(x - sd * 0.78, 2.4, z)); addCollider({ x, z, r: 0.22, h: 3 }); }
  for (const [x, z, ry, col] of [[-13, -76, 0.7, 0xb0503c], [13.5, -75, -0.7, 0x4f7a6a], [-17, -64, 1.2, 0xc79a4b], [18, -63, -1.2, 0xb0503c]]) { const M0 = at(V(x, 0, z), ry), L = (g, c, X, Y, Z, B0 = WOOD) => B0.add(g, c, M0.clone().multiply(TR(X, Y, Z)));
    L(new THREE.BoxGeometry(3.6, 0.12, 1.3), 0xc09a6c, 0, 1.0, 0); L(new THREE.BoxGeometry(3.5, 0.9, 0.08), 0x9a7650, 0, 0.5, 0.6);
    for (const px of [-1.75, 1.75]) for (const pz of [-0.9, 0.75]) L(new THREE.CylinderGeometry(0.06, 0.07, pz < 0 ? 2.9 : 2.5, 6), 0xa07f58, px, pz < 0 ? 1.45 : 1.25, pz);
    const aw = new THREE.PlaneGeometry(4.1, 2.2, 8, 1); aw.rotateX(-Math.PI / 2 + 0.22); L(aw, col, 0, 2.72, 0, ROOF);
    if (z > -70) for (let i = 0; i < 7; i++) L(new THREE.SphereGeometry(0.13 + rnd() * 0.06, 7, 5), [0xb5482f, 0xd0a04a, 0x7c9a4c][i % 3], -1.4 + i * 0.46, 1.16, (rnd() - 0.5) * 0.7);
    L(new THREE.BoxGeometry(0.8, 0.7, 0.8), 0xb28d61, 2.5, 0.35, 0.2); L(new THREE.CylinderGeometry(0.36, 0.33, 0.95, 12), 0x8f6b47, -2.5, 0.48, 0.1);
    lanternPos.push(V(x, 2.35, z)); addCollider({ x, z, r: 1.9, h: 2.5 }); }
  hangLanterns();
  // teleport gate (轉移門)
  const gate = { pos: V(0, 0, -80) };
  STONE.add(new THREE.CylinderGeometry(4.2, 4.6, 0.6, 32), 0xffffff, TR(0, 0.3, -80));
  STONE.add(new THREE.TorusGeometry(2.7, 0.26, 8, 40), 0xffffff, TR(0, 3.3, -80));
  GLOW.add(new THREE.TorusGeometry(2.42, 0.06, 6, 64), new THREE.Color(0.8, 2.2, 2.6), TR(0, 3.3, -80));
  const gl = new THREE.PointLight(0x8ee8ff, 14, 16, 2); gl.position.set(0, 3.3, -80); forest.add(gl); gate.light = gl;

  // ---------- forest trees: 3 near variants + 1 far LOD, culled by fog distance
  const variants = [0, 1, 2].map(i => forestTreeVariant(11 + i * 7.3, 30 + i * 4));
  const lowTree = forestTreeVariant(91, 33, 1);
  const N = perf ? 380 : 620;
  const trunkMats = [[], [], []], allTrunks = [], leafMats = [], strandMats = [], fernMats = [], rockMats = [];
  let placed = 0, guard = 0;
  while (placed < N && guard++ < 20000) {
    const x = (rnd() - 0.5) * 700, z = -40 + rnd() * 430;
    if ((z < 10 && Math.abs(x) < 130) || Math.abs(x - pathX(z)) < 7 || Math.hypot(x - CLEARING.x, z - CLEARING.z) < 26 || clear.some(c => Math.hypot(x - c.x, z - c.z) < c.r)) continue;
    const vi = placed % 3, s = 0.75 + rnd() * 0.5;
    const tm = new THREE.Matrix4().compose(V(x, 0, z), q.setFromAxisAngle(up, rnd() * 6.283), V(s, s * (0.9 + rnd() * 0.25), s));
    trunkMats[vi].push(tm); allTrunks.push(tm);
    for (const tp of variants[vi].tips) { if (rnd() < 0.12) continue; const p = tp.clone().applyMatrix4(tm), k = 2.6 + rnd() * 1.6; leafMats.push(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.7, rnd() * 6.28, (rnd() - 0.5) * 0.7)), V(k, k * 0.75, k)));
      if (rnd() < 0.35 && Math.abs(x - pathX(z)) < 70) { const sp = p.clone(); sp.y -= 0.4; strandMats.push(new THREE.Matrix4().compose(sp, new THREE.Quaternion().setFromAxisAngle(up, rnd() * 6.28), V(1, 1.4 + rnd() * 1.6, 1))); } }
    addCollider({ x, z, r: variants[vi].trunkR * s + 0.12, kind: 'tree' }); placed++;
  }
  for (let i = 0; i < (perf ? 70 : 120); i++) { const a = Math.PI + 0.1 + rnd() * (Math.PI - 0.2) , r = 88 + rnd() * 75, x = Math.cos(a) * r * 1.15, z = -128 + Math.sin(a) * r, s = 1 + rnd() * 0.8; // 樹城背後的林牆
    const tm = new THREE.Matrix4().compose(V(x, 0, z), q.setFromAxisAngle(up, rnd() * 6.283), V(s, s * 1.15, s)); allTrunks.push(tm); trunkMats[i % 3].push(tm);
    for (const tp of variants[i % 3].tips) { if (rnd() < 0.3) continue; const k = 3.6 + rnd() * 2; leafMats.push(new THREE.Matrix4().compose(tp.clone().applyMatrix4(tm), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.7, rnd() * 6.28, (rnd() - 0.5) * 0.7)), V(k, k * 0.75, k))); } }
  for (const b of baobabs) leafMats.push(...b.leafMats);
  const leafGeo = merge([0, 1, 2].map(k => { const p = new THREE.PlaneGeometry(2, 2); p.rotateY(k * Math.PI / 3); p.rotateX((k - 1) * 0.35); return p; }));
  { // F003 recipe — 球面樹冠法線：卡片法線改指向樹冠球心外側，光照像一團葉球而非一片片紙
    const p = leafGeo.attributes.position, n = leafGeo.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) + 0.55, p.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); } n.needsUpdate = true; }
  // bell trees + brackets (插圖 02)
  const bellShape = [[0, 0.62], [0.08, 0.61], [0.15, 0.56], [0.19, 0.46], [0.21, 0.3], [0.25, 0.14], [0.34, 0.04], [0.37, 0]].map(([r, y]) => new THREE.Vector2(r, y));
  const bells = [70, 170, 270].map((z, i) => {
    const side = i % 2 ? 1 : -1, tx = pathX(z) + side * 5.4, dir = -side;
    const tv = forestTreeVariant(40 + i * 3.7, 30); BARK.add(tv.geo, 0xffffff, at(V(tx, 0, z), 0, 1.15));
    for (const tp of tv.tips) leafMats.push(new THREE.Matrix4().compose(tp.clone().multiplyScalar(1.15).add(V(tx, 0, z)), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd())), V(3.4, 2.6, 3.4)));
    addCollider({ x: tx, z, r: tv.trunkR * 1.15 + 0.12 });
    const T = (x, y, zz) => TR(tx + x, y, z + zz);
    WOOD.add(new THREE.BoxGeometry(0.34, 1.8, 0.3), 0xffffff, T(dir * 1.15, 3.2, 0));
    WOOD.add(new THREE.BoxGeometry(1.9, 0.3, 0.3), 0xffffff, T(dir * 1.95, 3.95, 0));
    WOOD.add(new THREE.BoxGeometry(1.2, 0.2, 0.22), 0xffffff, T(dir * 1.65, 3.35, 0).multiply(new THREE.Matrix4().makeRotationZ(dir * 0.62)));
    WOOD.add(new THREE.TorusGeometry(0.12, 0.045, 6, 12), ROPE, T(dir * 2.55, 3.95, 0).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)));
    for (let k = 0; k < 3; k++) WOOD.add(new THREE.CylinderGeometry(0.28 - k * 0.04, 0.3 - k * 0.04, 0.06, 14, 1, false, 0, Math.PI), 0x9a7a58, T(-dir * 1.2, 1.0 + k * 0.32, 0.25 - k * 0.12).multiply(new THREE.Matrix4().makeRotationY(dir > 0 ? Math.PI : 0)));
    const pivot = new THREE.Group(); pivot.position.set(tx + dir * 2.55, 3.85, z); forest.add(pivot);
    const bb = new Batch();
    bb.add(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 5), new THREE.Color(0.55, 0.5, 0.42), TR(0, -0.28, 0));
    bb.add(new THREE.LatheGeometry(bellShape, 24), 0xffffff, TR(0, -1.14, 0));
    bb.add(new THREE.TorusGeometry(0.36, 0.035, 6, 24), 0xffffff, TR(0, -1.12, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
    bb.add(new THREE.SphereGeometry(0.07, 8, 6), new THREE.Color(0.2, 0.2, 0.2), TR(0, -1.1, 0));
    pivot.add(bb.build(M.bronze)); pivot.visible = false;
    const bx = tx + dir * 2.55;
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.62, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.8, 0.8), toneMapped: false, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(bx, 0.06, z); forest.add(ring);
    return { x: bx, z, bell: pivot, ring, hung: false, hold: 0, swing: 0 };
  });
  // ground cover — F003 recipe：風吹草叢（instanced，沿小徑兩側，受 uWind 推動）
  const grassMats = [];
  for (let i = 0; i < (perf ? 1600 : 3600); i++) { const z = -82 + rnd() * 466, side = rnd() < 0.5 ? -1 : 1, x = pathX(z) + side * (2.2 + Math.pow(rnd(), 1.3) * 16), s = 0.55 + rnd() * 0.6;
    if (Math.hypot(x - CLEARING.x, z - CLEARING.z) < 6 || Math.hypot(x, z + 69) < 15.5 + rnd() * 2) continue; grassMats.push(new THREE.Matrix4().compose(V(x, 0, z), new THREE.Quaternion().setFromAxisAngle(up, rnd() * 6.28), V(s, s * (0.8 + rnd() * 0.6), s))); }
  const blade = new THREE.PlaneGeometry(0.9, 0.75, 1, 3); blade.translate(0, 0.375, 0); { const p = blade.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, y * y * 0.25); } }
  const grassGeo = merge([0, 1, 2].map(k => { const b = blade.clone(); b.rotateY(k * Math.PI / 3); return b; }));
  { const p = grassGeo.attributes.position, n = grassGeo.attributes.normal; for (let i = 0; i < p.count; i++) n.setXYZ(i, 0, 1, 0); n.needsUpdate = true; }
  for (let i = 0; i < (perf ? 1100 : 2200); i++) { const z = -30 + rnd() * 420, x = pathX(z) + (rnd() < 0.5 ? -1 : 1) * (3.6 + Math.pow(rnd(), 1.6) * 30), s = 0.38 + rnd() * 0.5; fernMats.push(new THREE.Matrix4().compose(V(x, 0, z), new THREE.Quaternion().setFromAxisAngle(up, rnd() * 6.28), V(s, s, s))); }
  const frond = new THREE.PlaneGeometry(0.42, 1.25, 1, 3); frond.translate(0, 0.62, 0); { const p = frond.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, y * y * 0.35); } }
  const fernGeo = merge([0, 1, 2, 3, 4, 5].map(k => { const f = frond.clone(); f.rotateX(-0.55); f.rotateY((k / 6) * 6.283); return f; }));
  const rockGeo = new THREE.IcosahedronGeometry(1, 3); { const p = rockGeo.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); v.multiplyScalar(1 + PERLIN.noise(v.x * 1.7, v.y * 1.7, v.z * 1.7) * 0.35); v.y = Math.max(v.y, -0.3) * 0.62; p.setXYZ(i, v.x, v.y, v.z); } rockGeo.computeVertexNormals(); }
  for (let i = 0; i < 160; i++) { const z = -10 + rnd() * 400, x = pathX(z) + (rnd() < 0.5 ? -1 : 1) * (3.2 + rnd() * 40), s = 0.4 + rnd() * 1.4; rockMats.push(new THREE.Matrix4().compose(V(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * 6.28, 0)), V(s * (1 + rnd()), s, s))); if (s > 1.2) addCollider({ x, z, r: s * 1.1, h: s * 0.8, kind: 'rock' }); }
  for (let i = 0; i < 22; i++) { const z = 20 + rnd() * 360, x = pathX(z) + (rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 22), L = 5 + rnd() * 6; const lp = [V(-L / 2, 0.45, 0), V(0, 0.55, 0.2), V(L / 2, 0.4, 0)], lrf = (t) => 0.5 - t * 0.12, LM = at(V(x, 0, z), rnd() * 6.28); ROOTS.add(organicTube(lp, lrf, { radial: 10, seg: 8, sd: i }), 0xffffff, LM); tubeColliders(lp, lrf, LM, addCollider, { bump: 0.12, step: 0.9 }); }
  // shafts, tents
  const shaftGeo = new THREE.CylinderGeometry(1.0, 4.4, 36, 14, 1, true); shaftGeo.translate(0, 18, 0);
  const shaftQ = new THREE.Quaternion().setFromUnitVectors(up, SUN_DIR.clone().lerp(up, 0.35).normalize()); // 光柱對齊太陽方向
  for (let i = 0; i < 26; i++) { const z = 6 + i * 15 + rnd() * 10, x = pathX(z) + (rnd() - 0.5) * 22; SHAFT.add(shaftGeo, 0xffffff, new THREE.Matrix4().compose(V(x, 0, z), shaftQ, sc)); }
  for (let k = 0; k < 3; k++) { const a = 2.4 + k * 0.5, x = CLEARING.x + Math.cos(a) * 27, z = CLEARING.z + Math.sin(a) * 27; TENT.add(new THREE.ConeGeometry(2.6, 3.4, 8, 1, true), 0xffffff, TR(x, 1.7, z)); GLOW.add(new THREE.SphereGeometry(0.16, 8, 6), new THREE.Color(1.2, 1.4, 3.0), TR(x + 2.2, 1.6, z)); }
  // build static batches: one draw call per material
  const add = (mesh) => { if (mesh) forest.add(mesh); return mesh; };
  add(BAOBAB.build(M.baobab)); add(ROOTS.build(M.root)); add(BARK.build(M.bark)); add(WOOD.build(M.wood)); add(STONE.build(M.stone)); add(GLOW.build(M.glow, { cast: false })); add(TENT.build(M.tent)); add(ROOF.build(M.roof)); add(CLOTH.build(M.cloth, { cast: false })); add(SHAFT.build(M.shaft, { cast: false, receive: false }));
  // culled instance sets
  const strandGeo = (() => { const a = new THREE.PlaneGeometry(0.9, 3.2); a.translate(0, -1.6, 0); const b = a.clone(); b.rotateY(Math.PI / 2); return merge([a, b]); })();
  const C = {
    near: variants.map((v, i) => new Culled(forest, v.geo, M.bark, trunkMats[i], { cast: true })),
    far: new Culled(forest, lowTree.geo, M.bark, allTrunks, { cast: false }),
    leafNear: new Culled(forest, leafGeo, M.leaf, leafMats, { cast: !perf }),
    leafFar: new Culled(forest, leafGeo, M.leaf, leafMats, { cast: false }),
    strand: new Culled(forest, strandGeo, M.strand, strandMats),
    fern: new Culled(forest, fernGeo, M.fern, fernMats),
    grass: new Culled(forest, grassGeo, M.grass, grassMats),
    rock: new Culled(forest, rockGeo, M.rock, rockMats, { cast: true }),
  };
  let lastCull = { x: 1e9, z: 1e9, r: 0, t: 0 };
  function cull(px, pz, R, now) {
    if (Math.hypot(px - lastCull.x, pz - lastCull.z) < 3 && Math.abs(R - lastCull.r) < 6 && now - lastCull.t < 1.5) return;
    lastCull = { x: px, z: pz, r: R, t: now };
    const NEAR = Math.min(R, perf ? 40 : 55);
    C.near.forEach(c => c.update(px, pz, 0, NEAR)); C.far.update(px, pz, NEAR, R);
    C.leafNear.update(px, pz, 0, NEAR); C.leafFar.update(px, pz, NEAR, R);
    C.strand.update(px, pz, 0, Math.min(R, 45)); C.fern.update(px, pz, 0, Math.min(R, perf ? 32 : 48)); C.grass.update(px, pz, 0, Math.min(R, perf ? 22 : 34)); C.rock.update(px, pz, 0, Math.min(R, 90));
  }
  // particles: fireflies, ground mist, falling leaves, drizzle (weather_cycle), birds over Zumfut
  const dot = softDotTex();
  const ffN = 300, ffGeo = new THREE.BufferGeometry(), ffPos = new Float32Array(ffN * 3); for (let i = 0; i < ffN; i++) { const z = rnd() * 390; ffPos.set([pathX(z) + (rnd() - 0.5) * 60, 0.6 + rnd() * 3.5, z], i * 3); }
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  forest.add(new THREE.Points(ffGeo, fogAdd(new THREE.PointsMaterial({ map: dot, color: new THREE.Color(1.6, 2.3, 0.8), size: 0.32, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))));
  const mistN = perf ? 600 : 1000, mistGeo = new THREE.BufferGeometry(), mistPos = new Float32Array(mistN * 3);
  for (let i = 0; i < mistN; i++) mistPos.set([(rnd() - 0.5) * 120, 0.3 + Math.pow(rnd(), 2) * 6, (rnd() - 0.5) * 120], i * 3);
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = softGround(new THREE.PointsMaterial({ map: dot, color: 0xe9eeea, size: 11, transparent: true, opacity: 0.26, depthWrite: false }), 'forest');
  const mist = new THREE.Points(mistGeo, mistMat); forest.add(mist);
  const lfN = 240, lfGeo = new THREE.BufferGeometry(), lfPos = new Float32Array(lfN * 3); for (let i = 0; i < lfN; i++) lfPos.set([(rnd() - 0.5) * 70, rnd() * 18, (rnd() - 0.5) * 70], i * 3);
  lfGeo.setAttribute('position', new THREE.BufferAttribute(lfPos, 3));
  const leaves = new THREE.Points(lfGeo, new THREE.PointsMaterial({ color: 0x9a8a4a, size: 0.16, transparent: true, opacity: 0.85 })); forest.add(leaves);
  const rnN = 700, rnGeo = new THREE.BufferGeometry(), rnPos = new Float32Array(rnN * 3); for (let i = 0; i < rnN; i++) rnPos.set([(rnd() - 0.5) * 40, rnd() * 16, (rnd() - 0.5) * 40], i * 3);
  rnGeo.setAttribute('position', new THREE.BufferAttribute(rnPos, 3));
  const rain = new THREE.Points(rnGeo, new THREE.PointsMaterial({ color: 0xc8d6dc, size: 0.06, transparent: true, opacity: 0.6, depthWrite: false })); rain.visible = false; forest.add(rain);
  const birdGeo = new THREE.BufferGeometry(); birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, -0.6, 0.1, -0.1, 0, 0, -0.1, 0, 0, 0.25, 0.6, 0.1, -0.1, 0, 0, -0.1], 3)); birdGeo.computeVertexNormals();
  const birds = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color: 0x2a2a28, side: THREE.DoubleSide }), 14); birds.frustumCulled = false; birds.matrixAutoUpdate = false; forest.add(birds);
  // spirit tree portal (stage 2 → 3)
  const spirit = new THREE.Group(); spirit.position.set(CLEARING.x - 4, 0, CLEARING.z + 17);
  const sv = forestTreeVariant(77, 24);
  spirit.add(new THREE.Mesh(sv.geo, new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normalMap, color: 0x9fb4bd, emissive: 0x2f6f7a, emissiveIntensity: 0.55, roughness: 0.7 })));
  // 靈樹的光門：柔邊光環＋緩慢旋轉的光絲（不是一片實心圓）
  const portalTex = tex(canvas(256, 256, (g, w) => { const c = w / 2, gr = g.createRadialGradient(c, c, 0, c, c, c); for (const [t, a] of [[0, 0.5], [0.35, 0.26], [0.7, 0.32], [0.84, 1], [0.92, 0.36], [1, 0]]) gr.addColorStop(t, `rgba(255,255,255,${a})`); g.fillStyle = gr; g.fillRect(0, 0, w, w); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (let k = 0; k < 26; k++) { g.beginPath(); const a0 = k * 0.7, tw = 1.1 + rnd() * 0.9; for (let i = 0; i <= 26; i++) { const t = i / 26, r = c * (0.08 + t * 0.76), a = a0 + t * tw; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.strokeStyle = `rgba(255,255,255,${0.05 + rnd() * 0.14})`; g.lineWidth = 1 + rnd() * 3.5; g.stroke(); } }));
  const portal = new THREE.Mesh(new THREE.CircleGeometry(2.05, 48), new THREE.MeshBasicMaterial({ map: portalTex, color: new THREE.Color(0.34, 1.05, 1.25), toneMapped: false, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  portal.position.set(0, 2.4, -2.9); spirit.add(portal);
  const spiritLight = new THREE.PointLight(0x7fe3ff, 0, 24, 2); spiritLight.position.set(0, 3, -4); spirit.add(spiritLight);
  spirit.visible = false; forest.add(spirit); addCollider({ x: spirit.position.x, z: spirit.position.z, r: Math.max(2.4, sv.trunkR + 0.12) });

  const weather = { state: 'canopy_dappled' };
  function setWeather(state) { weather.state = state; rain.visible = state === 'drizzle_under_canopy'; M.dirt.roughness = rain.visible ? 0.35 : 0.9; M.ground.roughness = rain.visible ? 0.62 : 0.97; }
  function update(dt, now, player, vis) {
    uTime.value = now; sky.position.set(player.x, 0, player.z);
    cull(player.x, player.z, Math.max(50, Math.min(260, vis * 2.4 + 20)), now);
    mist.position.set(player.x, 0, player.z); mistMat.opacity = Math.min(0.42, Math.max(0.05, 0.42 - (vis - 15) * 0.0045));
    const wx = uWind.value.x, wz = uWind.value.y;
    for (let i = 0; i < mistN; i++) { let z = mistPos[i * 3 + 2] + dt * (0.2 + wz * 0.3); if (z > 60) z -= 120; mistPos[i * 3 + 2] = z; mistPos[i * 3] += (Math.sin(now * 0.12 + i) * 0.45 + wx * 0.3) * dt; }
    mistGeo.attributes.position.needsUpdate = true;
    for (let i = 0; i < ffN; i++) ffPos[i * 3 + 1] = 0.6 + (Math.sin(now * 0.7 + i * 1.3) + 1) * 1.7;
    ffGeo.attributes.position.needsUpdate = true;
    leaves.position.set(player.x, 0, player.z);
    for (let i = 0; i < lfN; i++) { let y = lfPos[i * 3 + 1] - dt * (0.5 + (i % 5) * 0.12); if (y < 0) y += 18; lfPos[i * 3 + 1] = y; lfPos[i * 3] += (Math.sin(now * 1.6 + i) * 0.6 + wx) * dt; let z = lfPos[i * 3 + 2] + wz * dt * 0.8; if (z > 35) z -= 70; lfPos[i * 3 + 2] = z; }
    lfGeo.attributes.position.needsUpdate = true;
    if (rain.visible) { rain.position.set(player.x, 0, player.z); for (let i = 0; i < rnN; i++) { let y = rnPos[i * 3 + 1] - dt * 7; if (y < 0) y += 16; rnPos[i * 3 + 1] = y; } rnGeo.attributes.position.needsUpdate = true; }
    lanternLights.forEach((l, i) => { l.userData.base ??= l.intensity; l.intensity = l.userData.base * (0.88 + Math.sin(now * 7 + i) * 0.08 + Math.sin(now * 17 + i * 2) * 0.04); });
    birds.visible = player.z < 40;
    if (birds.visible) { for (let i = 0; i < 14; i++) { const a = now * 0.18 + i * 0.45, r = 34 + (i % 4) * 6, y = 78 + Math.sin(now * 0.7 + i) * 3; m4.compose(V(Math.cos(a) * r, y, -125 + Math.sin(a) * r * 0.7), q.setFromEuler(new THREE.Euler(0, -a, Math.sin(now * 9 + i) * 0.5)), sc); birds.setMatrixAt(i, m4); } birds.instanceMatrix.needsUpdate = true; }
  }
  return { baobabs, lanternLights, gate, bells, spirit, portal, spiritLight, update, setWeather, weather, M };
}

// ================================================================== SKINNED CHARACTERS (one draw call each)
function skinnedFromParts(rootBone, bones, parts, material) {
  const holder = new THREE.Group(); holder.add(rootBone); holder.updateMatrixWorld(true);
  const geos = [];
  for (const p of parts) {
    let g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), bi = bones.indexOf(p.bone);
    if (p.weights) { const lp = new THREE.Vector3(); for (let i = 0; i < n; i++) { lp.fromBufferAttribute(g.attributes.position, i); if (p.m) lp.applyMatrix4(p.m); p.weights(lp).forEach(([b, w], k) => { si[i * 4 + k] = bones.indexOf(b); sw[i * 4 + k] = w; }); } }
    else for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; }
    if (p.m) g.applyMatrix4(p.m);
    g.applyMatrix4(p.bone.matrixWorld);
    g = prep(g, p.color ?? 0xffffff);
    const pb = new Float32Array(n * 2), [r, m] = p.pbr || [0.75, 0.04]; for (let i = 0; i < n; i++) { pb[i * 2] = r; pb[i * 2 + 1] = m; }
    g.setAttribute('aPbr', new THREE.Float32BufferAttribute(pb, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    geos.push(g);
  }
  const mesh = new THREE.SkinnedMesh(mergeGeometries(geos, false), material);
  mesh.add(rootBone); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
function bone(name, parent, x, y, z, list) { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); if (parent) parent.add(b); list.push(b); return b; }
// bake current pose into a world-space, non-indexed geometry (多邊形碎裂／Switch 殘影)
export function bakePose(mesh) {
  const src = mesh.geometry, pos = src.attributes.position, n = pos.count, out = new Float32Array(n * 3), v = new THREE.Vector3();
  mesh.updateMatrixWorld(true); mesh.skeleton.update();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); mesh.applyBoneTransform(i, v); v.applyMatrix4(mesh.matrixWorld); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  if (src.attributes.color) g.setAttribute('color', src.attributes.color.clone());
  if (src.index) g.setIndex(src.index.clone());
  g.computeVertexNormals(); return g;
}
function charMaterial(opts = {}) {
  const U = charUniforms();
  const mat = patchMat(new THREE.MeshStandardMaterial({ vertexColors: true, ...opts }), opts.map ? 'charvm' : 'charv', [PATCH.pbrAttr(), PATCH.char(U)]);
  mat.userData.U = U; return mat;
}
const STYLES = {
  // 原創劍士（玩家）：石板藍棉甲外套、皮革胸甲、單側肩甲、灰綠兜帽短斗篷、深棕短髮
  swordsman: { coat: 0x3f4d63, coat2: 0x334054, leather: 0x6a4a30, steel: 0xa7afb9, cloak: 0x56634d, hair: 0x5a3220, skin: 0xe2bb98, helm: false, hood: true, skirt: 0.62, height: 1.74 },
  darkKnight: { coat: 0x2d2638, coat2: 0x241f2d, leather: 0x3a2f45, steel: 0xb9bcc9, cloak: 0x3b2350, skin: 0x8a6a5c, helm: 0x40384f, plume: 0x8f7fc0, hood: false, skirt: 0.7, height: 1.82 },
  forestKnight: { coat: 0xcfd3c4, coat2: 0xb7bea9, leather: 0x7a6a44, steel: 0xd6c48a, cloak: 0x3f6a3c, skin: 0xe8d3bd, helm: 0xd9dccf, plume: 0x88b56a, hood: false, skirt: 0.7, height: 1.84 },
};
function swordMesh(steel, trim) {
  const b = new Batch();
  const s = new THREE.Shape(); s.moveTo(-0.035, 0); s.lineTo(-0.032, 0.82); s.lineTo(0, 0.95); s.lineTo(0.032, 0.82); s.lineTo(0.035, 0); s.closePath();
  b.add(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.005, bevelSegments: 1 }), steel, new THREE.Matrix4().makeTranslation(0, 0.1, -0.004));
  b.add(organicTube([V(-0.13, 0.12, 0), V(-0.05, 0.095, 0), V(0.05, 0.095, 0), V(0.13, 0.12, 0)], 0.018, { radial: 6, seg: 6, bump: 0 }), trim);
  b.add(new THREE.CylinderGeometry(0.019, 0.022, 0.19, 8, 1), 0x3b2818);
  b.add(new THREE.SphereGeometry(0.03, 8, 6), trim, new THREE.Matrix4().makeTranslation(0, -0.11, 0));
  const m = b.build(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.95, roughness: 0.22 })); return m;
}
// ---- 原創劍士精緻化：雕塑頭模（7.5 頭身）＋程序化臉部貼圖＋分層髮束
const HEAD = { RX: 0.08, RY: 0.107, RZ: 0.089 };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const gauss = (a, b, sa, sb) => Math.exp(-(a * a) / (sa * sa) - (b * b) / (sb * sb));
function headGeo(inflate = 0) {
  const g = new THREE.SphereGeometry(1, 36, 26), p = g.attributes.position;
  const RX = HEAD.RX + inflate, RY = HEAD.RY + inflate * 1.1, RZ = HEAD.RZ + inflate;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const lon = Math.atan2(x, z), jaw = sstep(-0.05, -0.95, y);
    let w = 1 - 0.27 * Math.pow(jaw, 1.2) + 0.03 * gauss(y + 0.1, 0, 0.22, 1) - 0.05 * sstep(0.45, 1, y) * Math.abs(Math.sin(lon)); x *= w;
    if (z > 0 && !inflate) {
      z = Math.pow(z, 0.86); z -= jaw * jaw * 0.12 * z;
      z += 0.028 * gauss(lon, y - 0.16, 0.6, 0.14) - 0.02 * gauss(Math.abs(lon) - 0.4, y - 0.02, 0.2, 0.14) + 0.022 * gauss(Math.abs(lon) - 0.68, y + 0.24, 0.3, 0.22)
        + 0.095 * gauss(lon, y + 0.3, 0.13, 0.14) + 0.04 * gauss(lon, y + 0.1, 0.1, 0.3) + 0.03 * gauss(lon, y + 0.58, 0.22, 0.1) + 0.03 * gauss(lon, y + 0.88, 0.3, 0.14);
    } else if (z > 0) { z = Math.pow(z, 0.9); z -= jaw * jaw * 0.12 * z; } else z *= 1.05;
    if (y < -0.93) y = -0.93 + (y + 0.93) * 0.72;
    p.setXYZ(i, x * RX, y * RY, z * RZ);
  }
  g.computeVertexNormals(); return g;
}
// 頭皮殼：沿真實髮際線切開（額頭留白、鬢角下探、後腦覆蓋到頸）
function scalpGeo() {
  const g = headGeo(0.008), p = g.attributes.position, idx = g.index.array, keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { x += p.getX(idx[i + j]) / 3; y += p.getY(idx[i + j]) / 3; z += p.getZ(idx[i + j]) / 3; }
    const lon = Math.atan2(x, z), c = Math.cos(lon); let thr = c > 0 ? 0.004 + 0.06 * Math.pow(c, 1.4) : 0.004 - 0.085 * (-c);
    if (Math.abs(Math.abs(lon) - 1.25) < 0.22) thr -= 0.03;
    if (y > thr) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  g.setIndex(keep); return g;
}
const headSurf = (lon, y, lift = 0.01) => { const t = Math.max(-1, Math.min(1, y / HEAD.RY)), r = Math.sqrt(1 - t * t); return V(Math.sin(lon) * r * (HEAD.RX + lift), y, Math.cos(lon) * r * (HEAD.RZ + lift)); };
function faceTexture(skinHex, hairHex, irisHex = 0x4a6b55) {
  const W = 512, H = 256, cx = W * 0.25, hex = (n) => '#' + new THREE.Color(n).getHexString();
  const U = (lon) => cx + lon / (Math.PI * 2) * W, Vv = (y) => H * Math.acos(Math.max(-1, Math.min(1, y))) / Math.PI; // canvas 頂端 = 頭頂（flipY）
  const blob = (g, x, y, rx, ry, col, a) => { g.save(); g.translate(x, y); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); const c = new THREE.Color(col); gr.addColorStop(0, `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},${a})`); gr.addColorStop(1, `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},0)`); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore(); };
  const c = canvas(W, H, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, H); const sk = new THREE.Color(skinHex);
    gr.addColorStop(0, hex(sk.clone().lerp(new THREE.Color(1, 1, 1), 0.08))); gr.addColorStop(0.5, hex(sk)); gr.addColorStop(1, hex(sk.clone().lerp(new THREE.Color(0xb47a5c), 0.3))); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    blob(g, cx + W * 0.5, H * 0.55, 110, 120, 0x9a6a52, 0.22);                         // 後腦轉暗
    blob(g, cx, Vv(0.55), 60, 26, 0xffffff, 0.16);                                      // 額頭高光
    for (const sx of [-1, 1]) {
      blob(g, U(sx * 0.62), Vv(-0.28), 26, 16, 0xd77a6a, 0.22);                          // 腮紅
      blob(g, U(sx * 0.4), Vv(0.05), 20, 9, 0x8a5a48, 0.25);                             // 眼窩
      // 眉毛
      g.strokeStyle = hex(new THREE.Color(hairHex).multiplyScalar(0.8)); g.lineCap = 'round'; g.lineWidth = 3.4;
      g.beginPath(); g.moveTo(U(sx * 0.2), Vv(0.24)); g.quadraticCurveTo(U(sx * 0.42), Vv(0.31), U(sx * 0.62), Vv(0.22)); g.stroke();
      // 眼睛：眼白、虹膜、瞳孔、高光、上睫線
      const ex = U(sx * 0.4), ey = Vv(0.04);
      g.fillStyle = '#f2ece4'; g.beginPath(); g.ellipse(ex, ey, 9.5, 4.6, 0, 0, 7); g.fill();
      g.fillStyle = hex(irisHex); g.beginPath(); g.arc(ex + sx * 0.6, ey + 0.3, 4.2, 0, 7); g.fill();
      g.fillStyle = '#141414'; g.beginPath(); g.arc(ex + sx * 0.6, ey + 0.3, 1.9, 0, 7); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ex + sx * 0.6 - 1.3, ey - 1.1, 1.1, 0, 7); g.fill();
      g.strokeStyle = '#2a1a14'; g.lineWidth = 2.2; g.beginPath(); g.ellipse(ex, ey + 0.6, 10, 5.4, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    }
    blob(g, cx, Vv(-0.33), 9, 5, 0x7a4a3a, 0.35);                                        // 鼻下陰影
    g.strokeStyle = 'rgba(150,80,70,.85)'; g.lineWidth = 2.2; g.lineCap = 'round';                // 嘴
    g.beginPath(); g.moveTo(cx - 10, Vv(-0.56)); g.quadraticCurveTo(cx, Vv(-0.6), cx + 10, Vv(-0.56)); g.stroke();
    blob(g, cx, Vv(-0.62), 10, 4, 0xc07a6a, 0.35);
    blob(g, cx, Vv(-0.9), 30, 8, 0x9a6a52, 0.3);                                         // 下巴陰影
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function makeHumanoid(preset = 'swordsman', { swordUrl = null } = {}) {
  const S = STYLES[preset] || STYLES.swordsman, bones = [], parts = [];
  const fine = !S.helm; // 原創劍士：7.5 頭身雕塑頭模；騎士維持頭盔
  const root = bone('root', null, 0, 0, 0, bones), hips = bone('hips', root, 0, 0.95, 0, bones), torso = bone('torso', hips, 0, 0, 0, bones), head = bone('head', torso, 0, fine ? 0.713 : 0.79, 0, bones);
  const arms = [], elbows = [], legs = [], knees = [], panels = [];
  for (const sx of [-1, 1]) { const sh = bone('sh', torso, sx * 0.235, 0.5, 0, bones); arms.push(sh); elbows.push(bone('el', sh, 0, -0.3, 0, bones)); const hp = bone('hip', hips, sx * 0.095, 0, 0, bones); legs.push(hp); knees.push(bone('kn', hp, 0, -0.43, 0, bones)); }
  for (let k = 0; k < 4; k++) { const p = bone('panel', hips, 0, 0.05, 0, bones); p.rotation.order = 'YXZ'; p.rotation.y = k * Math.PI / 2 + Math.PI / 4; panels.push(p); }
  const L = S.hood ? 0.85 : 1.15;
  const cape0 = bone('cape0', torso, 0, 0.55, -0.15, bones), cape1 = bone('cape1', cape0, 0, -L / 3, 0, bones), cape2 = bone('cape2', cape1, 0, -L / 3, 0, bones);
  const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  const P = (geo, b, color, pbr, m) => parts.push({ geo, bone: b, color, pbr, m });
  const rough = [0.85, 0.02], leatherP = [0.7, 0.05], steelP = [0.3, 0.9], skinP = [0.6, 0];
  const chest = new THREE.LatheGeometry([[0.001, 0], [0.17, 0.02], [0.155, 0.14], [0.17, 0.3], [0.205, 0.44], [0.2, 0.52], [0.13, 0.6], [0.06, 0.62]].map(([r, y]) => new THREE.Vector2(r, y)), 14); chest.scale(1, 1, 0.78);
  P(chest, torso, S.coat, rough);
  const plate = new THREE.SphereGeometry(0.2, 14, 8, -1.3, 2.6, 0.55, 1.2); plate.scale(1, 1.05, 0.85); P(plate, torso, S.helm ? S.steel : S.leather, S.helm ? steelP : leatherP, T(0, 0.38, 0.015));
  const belt = new THREE.TorusGeometry(0.168, 0.028, 5, 18); belt.rotateX(Math.PI / 2); belt.scale(1, 1, 0.78); P(belt, torso, S.leather, leatherP, T(0, 0.06, 0));
  P(new THREE.BoxGeometry(0.06, 0.05, 0.02), torso, S.steel, steelP, T(0, 0.06, 0.135));
  for (const sx of [-1, 1]) P(new THREE.BoxGeometry(0.07, 0.09, 0.05), torso, S.leather, leatherP, T(sx * 0.13, 0, 0.08).multiply(new THREE.Matrix4().makeRotationY(sx * 0.6)));
  for (let k = 0; k < 4; k++) { const g = new THREE.CylinderGeometry(0.19, 0.29, S.skirt, 7, 2, true, -Math.PI / 4 + 0.03, Math.PI / 2 - 0.06); g.scale(1, 1, 0.85); const gb = g.clone(); gb.scale(0.97, 1, 0.97); const ia = gb.index.array; for (let i = 0; i < ia.length; i += 3) { const t = ia[i + 1]; ia[i + 1] = ia[i + 2]; ia[i + 2] = t; } gb.computeVertexNormals(); const c = k % 2 ? S.coat2 : S.coat; P(g, panels[k], c, rough, T(0, -S.skirt / 2, 0)); P(gb, panels[k], c, rough, T(0, -S.skirt / 2, 0)); }
  P(new THREE.CylinderGeometry(0.048, 0.06, fine ? 0.12 : 0.1, 10), torso, S.skin, skinP, T(0, fine ? 0.63 : 0.66, 0));
  if (fine) { const sk = headGeo(-0.003); P(sk, head, S.skin, skinP); } else { const skull = new THREE.SphereGeometry(0.11, 18, 14); skull.scale(0.92, 1.12, 1); P(skull, head, S.skin, skinP); }
  if (S.helm) {
    const hg = new THREE.SphereGeometry(0.128, 18, 12, 0, 6.283, 0, 2.0); hg.scale(0.95, 1.12, 1.05); P(hg, head, S.helm, steelP, T(0, 0.01, 0));
    P(new THREE.BoxGeometry(0.16, 0.018, 0.02), head, 0x17181d, [0.5, 0.2], T(0, 0.02, 0.125));
    P(new THREE.BoxGeometry(0.02, 0.07, 0.24), head, S.helm, steelP, T(0, 0.13, -0.01));
    P(new THREE.ConeGeometry(0.04, 0.34, 7), head, S.plume, [1, 0], T(0, 0.2, -0.14).multiply(new THREE.Matrix4().makeRotationX(-1.9)));
  } else {
    // 分層髮型：頭皮殼 → 頭頂旋向後掃 → 側分瀏海 → 鬢角 → 後頸髮尾（各束為漸細管，深淺兩色交錯）
    const hairA = S.hair, hairB = new THREE.Color(S.hair).multiplyScalar(1.28).getHex(), HP = [0.72, 0];
    P(scalpGeo(), head, hairA, HP);
    const lock = (A, B, r0, col, bend = V(0, 0, 0)) => { const M = A.clone().lerp(B, 0.5).add(bend); P(organicTube([A, M, B], (t) => r0 * (1 - t * 0.85), { radial: 6, seg: 7, bump: 0 }), head, col, HP); };
    for (let k = 0; k < 9; k++) { const lon = -2.6 + k * 0.65 + 0.1; lock(headSurf(lon * 0.15, HEAD.RY * 0.97, -0.002), headSurf(lon, HEAD.RY * 0.05, 0.014), 0.024, k % 2 ? hairA : hairB, V(0, 0.008, 0)); }
    const fr = [[-0.75, 0.62, -0.05], [-0.45, 0.5, 0.02], [-0.15, 0.4, 0.12], [0.12, 0.38, 0.2], [0.38, 0.44, 0.32], [0.62, 0.52, 0.45], [0.85, 0.62, 0.55]];
    fr.forEach(([lon, yEnd, drift], k) => lock(headSurf(lon * 0.4 - 0.25, HEAD.RY * 0.92, 0.006), headSurf(lon + drift, HEAD.RY * yEnd * 0.9, 0.012), 0.024, k % 2 ? hairB : hairA, V(0, 0.012, 0.018)));
    for (const sx of [-1, 1]) { lock(headSurf(sx * 1.1, HEAD.RY * 0.6, 0.006), headSurf(sx * 1.28, -HEAD.RY * 0.32, 0.01), 0.022, hairA); lock(headSurf(sx * 1.55, HEAD.RY * 0.7, 0.006), headSurf(sx * 1.7, -HEAD.RY * 0.2, 0.012), 0.024, hairB); }
    for (let k = 0; k < 6; k++) { const lon = Math.PI + (k - 2.5) * 0.32; lock(headSurf(lon, HEAD.RY * 0.55, 0.006), headSurf(lon * 1.0, -HEAD.RY * 0.85, 0.02), 0.028, k % 2 ? hairA : hairB, V(0, 0, -0.012)); }
    // 耳朵
    for (const sx of [-1, 1]) { const ear = new THREE.SphereGeometry(0.022, 8, 6); ear.scale(0.45, 1, 0.75); P(ear, head, S.skin, skinP, T(sx * HEAD.RX * 0.96, -0.005, -0.004)); }
  }
  const mantle = fine ? new THREE.SphereGeometry(0.25, 18, 6, 0, 6.283, 0.5, 0.68) : new THREE.SphereGeometry(0.25, 14, 6, 0, 6.283, 0, 1.15); mantle.scale(1, 0.7, 0.85); P(mantle, torso, S.cloak, [0.95, 0], T(0, fine ? 0.46 : 0.5, 0));
  if (fine) { const mi = mantle.clone(); mi.scale(0.97, 1, 0.97); const ia = mi.index.array; for (let i = 0; i < ia.length; i += 3) { const t = ia[i + 1]; ia[i + 1] = ia[i + 2]; ia[i + 2] = t; } mi.computeVertexNormals(); P(mi, torso, new THREE.Color(S.cloak).multiplyScalar(0.8), [0.95, 0], T(0, 0.46, 0)); }
  if (S.hood) P(new THREE.TorusGeometry(0.12, 0.06, 6, 12, Math.PI * 1.3), torso, S.cloak, [0.95, 0], T(0, fine ? 0.6 : 0.64, fine ? -0.11 : -0.08).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.5, 0, Math.PI * 0.85 + 0.6))));
  // cape: two-sided plane weighted along three chained bones
  const capeGeo = new THREE.PlaneGeometry(0.5, L, 3, 9); capeGeo.translate(0, -L / 2, 0); const capeBack = capeGeo.clone(); capeBack.rotateY(Math.PI); capeBack.translate(0, 0, -0.004);
  const capeW = (lp) => { const s = Math.min(2.999, Math.max(0, -lp.y / (L / 3))), i = Math.floor(s), f = s - i, bs = [cape0, cape1, cape2]; return i < 2 ? [[bs[i], 1 - f], [bs[i + 1], f]] : [[cape2, 1]]; };
  for (const g of [capeGeo, capeBack]) parts.push({ geo: g, bone: cape0, color: S.cloak, pbr: [0.95, 0], weights: capeW });
  for (const [i, sx] of [-1, 1].entries()) {
    P(new THREE.CapsuleGeometry(0.055, 0.2, 3, 8), arms[i], S.coat, rough, T(0, -0.14, 0));
    if (sx < 0 || S.helm) { const pd = new THREE.SphereGeometry(0.1, 12, 8, 0, 6.283, 0, 1.4); pd.scale(1.05, 0.8, 1); P(pd, arms[i], S.steel, steelP, T(0, 0.02, 0)); }
    P(new THREE.CapsuleGeometry(0.047, 0.19, 3, 8), elbows[i], S.coat, rough, T(0, -0.13, 0));
    P(new THREE.CylinderGeometry(0.056, 0.05, 0.13, 8), elbows[i], S.leather, leatherP, T(0, -0.16, 0));
    const hand = new THREE.SphereGeometry(0.043, 8, 6); hand.scale(0.9, 1.15, 0.8); P(hand, elbows[i], S.leather, leatherP, T(0, -0.29, 0));
    P(new THREE.CapsuleGeometry(0.072, 0.3, 3, 8), legs[i], S.coat2, rough, T(0, -0.2, 0));
    P(new THREE.CapsuleGeometry(0.058, 0.3, 3, 8), knees[i], S.coat2, rough, T(0, -0.2, 0));
    P(new THREE.CylinderGeometry(0.068, 0.072, 0.26, 8), knees[i], S.leather, leatherP, T(0, -0.3, 0));
    P(new THREE.BoxGeometry(0.1, 0.07, 0.24), knees[i], S.leather, leatherP, T(0, -0.44, 0.05));
    if (S.helm) P(new THREE.CylinderGeometry(0.066, 0.06, 0.22, 8), knees[i], S.steel, steelP, T(0, -0.18, 0));
  }
  P(new THREE.BoxGeometry(0.07, 0.85, 0.03), torso, S.leather, leatherP, T(0.08, 0.3, -0.19).multiply(new THREE.Matrix4().makeRotationZ(0.55)));
  if (fine) { // 分層服裝：立領、前襟翻領、斜背帶（劍帶）與扣環、袖口、靴口、護膝、下擺內襯
    const collar = new THREE.CylinderGeometry(0.075, 0.1, 0.075, 14, 1, true, Math.PI * 0.62, Math.PI * 1.76); P(collar, torso, S.coat2, rough, T(0, 0.6, -0.006));
    const collarIn = collar.clone(); collarIn.scale(0.96, 1, 0.96); { const ia = collarIn.index.array; for (let i = 0; i < ia.length; i += 3) { const t = ia[i + 1]; ia[i + 1] = ia[i + 2]; ia[i + 2] = t; } } collarIn.computeVertexNormals(); P(collarIn, torso, S.coat2, rough, T(0, 0.6, -0.006));
    P(new THREE.BoxGeometry(0.045, 0.62, 0.018), torso, S.leather, leatherP, T(-0.02, 0.32, 0.158).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.08, 0, -0.62))));
    P(new THREE.TorusGeometry(0.022, 0.007, 5, 10), torso, S.steel, steelP, T(-0.04, 0.34, 0.172));
    for (let k = 0; k < 3; k++) P(new THREE.SphereGeometry(0.009, 6, 4), torso, S.steel, steelP, T(0.075, 0.2 + k * 0.08, 0.15));
    const hem = new THREE.CylinderGeometry(0.235, 0.31, 0.06, 18, 1, true); P(hem, hips, S.leather, leatherP, T(0, -S.skirt + 0.06, 0).multiply(new THREE.Matrix4().makeScale(1, 1, 0.85)));
    for (const [i, sx] of [-1, 1].entries()) {
      P(new THREE.TorusGeometry(0.055, 0.012, 5, 12), elbows[i], S.coat2, rough, T(0, -0.225, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
      P(new THREE.TorusGeometry(0.073, 0.014, 5, 12), knees[i], S.leather, leatherP, T(0, -0.17, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
      const kp = new THREE.SphereGeometry(0.055, 10, 6, 0, Math.PI * 2, 0, 1.3); kp.scale(1, 1.1, 0.7); P(kp, knees[i], S.leather, leatherP, T(0, -0.02, 0.05).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
      P(new THREE.BoxGeometry(0.03, 0.05, 0.02), legs[i], S.steel, steelP, T(sx * 0.07, -0.05, 0.05));
    }
  }
  const mat = charMaterial();
  const body = skinnedFromParts(root, bones, parts, mat);
  if (fine) { // 臉部貼圖：獨立網格掛在 head 骨上，共用受擊閃白／邊緣光 uniforms
    const fm = patchMat(new THREE.MeshStandardMaterial({ map: faceTexture(S.skin, S.hair), roughness: 0.62 }), 'charface', [PATCH.char(mat.userData.U)]);
    const face = new THREE.Mesh(headGeo(0), fm); face.castShadow = true; face.receiveShadow = true; head.add(face);
  }
  const g = new THREE.Group(); g.add(body); g.scale.setScalar(S.height / (fine ? 1.79 : 1.74));
  const sword = new THREE.Group(); const sw = swordMesh(S.helm ? S.steel : 0xd6dbdf, S.helm ? S.steel : 0x9a8a6a); sword.add(sw);
  sword.position.y = -0.3; sword.rotation.x = Math.PI / 2; elbows[1].add(sword);
  if (swordUrl && !S.helm) loadSwordGlb(swordUrl).then(obj => { if (!obj) return; sword.remove(sw); sword.add(obj); sword.userData.glb = true; }).catch(() => {});
  let tipLen = 1.0;
  return { g, body, mat, U: mat.userData.U, hips, torso, head, legs, knees, arms, elbows, sword, panels, cape: [cape0, cape1, cape2],
    setGlow(k) { sword.traverse(o => { if (o.isMesh && o.material.emissive) o.material.emissive.setRGB(1.6 * k, 1.0 * k, 0.25 * k); }); },
    setWeapon(group, len = 1.05) { sword.clear(); sword.add(group); tipLen = len - 0.05; },
    swordTip(out) { sword.updateWorldMatrix(true, false); return out.set(0, tipLen, 0).applyMatrix4(sword.matrixWorld); },
    swordBase(out) { return out.set(0, 0.2, 0).applyMatrix4(sword.matrixWorld); } };
}
export function animateHumanoid(h, speed, t, swing = 0, style = 0) {
  if (h.glbRig) { const dt = Math.min(0.1, Math.max(0, t - (h._lt || t))); h._lt = t; h._wp += dt * (1.6 + speed * 1.15) * (speed > 0.15 ? 1 : 0);
    h.glbRig.updatePose({ speed, walkPhase: h._wp, time: t, combatReady: true, attackType: swing > 0 ? (style === 3 ? 'parry' : style === 1 ? 'skill' : 'attack') : null, attackProg: swing }); return; }
  const w = Math.min(speed / 6, 1.3), ph = t * (5.5 + speed * 1.15), s = Math.sin(ph);
  h.legs[0].rotation.x = s * 0.62 * w; h.legs[1].rotation.x = -s * 0.62 * w;
  h.knees[0].rotation.x = Math.max(0, -Math.cos(ph)) * 0.95 * w + 0.05; h.knees[1].rotation.x = Math.max(0, Math.cos(ph)) * 0.95 * w + 0.05;
  h.hips.position.y = 0.95 - Math.abs(Math.cos(ph)) * 0.035 * w;
  h.torso.rotation.set(0.06 * w, s * 0.12 * w, 0);
  h.arms[0].rotation.set(-s * 0.55 * w, 0, -0.12); h.elbows[0].rotation.x = -0.3 - w * 0.4;
  if (swing > 0) {
    const k = Math.sin(swing * Math.PI), e = swing;
    if (style === 1) { h.arms[1].rotation.set(-2.7 + e * 3.3, 0, 0.1); h.elbows[1].rotation.x = -0.6 + k * 0.5; h.torso.rotation.x = -0.15 + e * 0.45; }
    else if (style === 2) { h.arms[1].rotation.set(-1.45, 0, 1.4 - e * 2.9); h.elbows[1].rotation.x = -0.25; h.torso.rotation.y = 0.6 - e * 1.2; }
    else if (style === 4) { h.arms[1].rotation.set(-1.55 + k * 0.1, 0, 0.15 - k * 0.1); h.elbows[1].rotation.x = -1.2 + k * 1.15; h.torso.rotation.y = -0.35 + k * 0.5; }
    else if (style === 3) { h.arms[1].rotation.set(-1.25, 0, 0.95); h.elbows[1].rotation.x = -1.15; h.torso.rotation.y = -0.3; h.arms[0].rotation.set(-0.9, 0, -0.4); }
    else { h.arms[1].rotation.set(-1.3 - k * 0.7, 0, -1.0 + e * 2.1); h.elbows[1].rotation.x = -0.4 + k * 0.3; h.torso.rotation.y = -0.4 + e * 0.8; }
    if (style !== 3) { h.arms[0].rotation.set(-0.5, 0, -0.5); h.legs[0].rotation.x = -0.35; h.legs[1].rotation.x = 0.3; h.knees[0].rotation.x = 0.35; h.knees[1].rotation.x = 0.2; }
  } else { h.arms[1].rotation.set(s * 0.5 * w - 0.35, 0, 0.12); h.elbows[1].rotation.x = -0.55 - w * 0.3; }
  h.panels.forEach((p, i) => { p.rotation.x = -(0.06 + 0.2 * w * Math.abs(Math.sin(ph + i * 1.57)) + (swing > 0 ? 0.12 : 0)); });
  const wind = uWind.value.length();
  h.cape[0].rotation.x = 0.08 + w * 0.42 + wind * 0.05; h.cape[1].rotation.x = 0.06 + w * 0.22 + Math.sin(t * 6) * 0.05 * (0.4 + w); h.cape[2].rotation.x = 0.05 + w * 0.18 + Math.sin(t * 6 + 1.2) * 0.07 * (0.4 + w);
}

// ------------------------------------------------------------------ Coppice spider (插圖 02)
// ------------------------------------------------------------------ 共用生物模型（ACL／docs/shared/models）
// 來源：monster_armored_cave_spider、monster_dark_elf_swordswoman（CC BY-SA 4.0，作者待查）。
// 本層只放減面版（models/README.md），載入失敗或尚未載入時回退原本的程序模型。
const CREATURE_URLS = { spider: './models/spider_f003.glb', darkElf: './models/dark_elf_f003.glb' };
export function setCreatureUrls(o) { Object.assign(CREATURE_URLS, o); }
let spiderTpl = null, elfBuf = null, creaturesReady = null;
const parseGlb = (buf) => new Promise((res, rej) => { const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); L.parse(buf.slice(0), '', res, rej); });
export function preloadCreatures() {
  if (creaturesReady) return creaturesReady;
  creaturesReady = Promise.all([
    bufferFrom(CREATURE_URLS.spider).then(parseGlb).then(gl => { spiderTpl = buildSpiderTemplate(gl); }).catch(() => { }),
    bufferFrom(CREATURE_URLS.darkElf).then(buf => { elfBuf = buf; }).catch(() => { }),
  ]).then(() => ({ spider: !!spiderTpl, darkElf: !!elfBuf }));
  return creaturesReady;
}
export const creatureStatus = () => ({ spider: !!spiderTpl, darkElf: !!elfBuf });
// 靜態蜘蛛網格 → 自動切出 8 條腿並綁到髖骨，讓腿能交替擺動（原檔沒有骨架）
const SPIDER_W = 4.6; // 與原程序蜘蛛的展腳寬度相同
function buildSpiderTemplate(gl) {
  let mesh = null; gl.scene.updateMatrixWorld(true); gl.scene.traverse(n => { if (n.isMesh && !mesh) mesh = n; });
  const geo = mesh.geometry.clone();
  // meshopt 量化後的屬性是正規化整數，先轉成 Float32，否則套用縮放時會被夾在 [-1,1]
  for (const [k, at] of Object.entries(geo.attributes)) { if (at.array instanceof Float32Array && !at.isInterleavedBufferAttribute) continue;
    const f = new Float32Array(at.count * at.itemSize); for (let i = 0; i < at.count; i++) for (let c = 0; c < at.itemSize; c++) f[i * at.itemSize + c] = at.getComponent(i, c);
    geo.setAttribute(k, new THREE.BufferAttribute(f, at.itemSize)); }
  geo.applyMatrix4(mesh.matrixWorld); geo.computeBoundingBox();
  const b = geo.boundingBox, sz = b.getSize(V(0, 0, 0)), k = SPIDER_W / Math.max(sz.x, sz.z);
  geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.scale(k, k, k); geo.computeBoundingBox();
  const bb = geo.boundingBox, W = bb.max.x - bb.min.x, D = bb.max.z - bb.min.z, H = bb.max.y;
  const ex = W * 0.17, ez = D * 0.40, hipY = H * 0.5, p = geo.attributes.position, n = p.count;
  const ell = (x, z) => Math.hypot(x / ex, z / ez);
  // 8 條腿的方位：取遠端頂點的角度，做 1D 環狀 k-means
  let cent = [0.35, 0.8, 1.25, 1.75].flatMap(a => [a, Math.PI - a]);
  const far = []; for (let i = 0; i < n; i++) { const x = p.getX(i), z = p.getZ(i); if (ell(x, z) > 2.2) far.push(Math.atan2(z, x)); }
  const ad = (a, c) => { let d = a - c; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  for (let it = 0; it < 12; it++) { const sx = new Float64Array(8), sy = new Float64Array(8), cnt = new Float64Array(8);
    for (const a of far) { let bi = 0, bd = 9; for (let j = 0; j < 8; j++) { const d = Math.abs(ad(a, cent[j])); if (d < bd) { bd = d; bi = j; } } sx[bi] += Math.cos(a); sy[bi] += Math.sin(a); cnt[bi]++; }
    cent = cent.map((c, j) => cnt[j] ? Math.atan2(sy[j], sx[j]) : c); }
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const x = p.getX(i), z = p.getZ(i), e = ell(x, z), a = Math.atan2(z, x); let bi = 0, bd = 9; for (let j = 0; j < 8; j++) { const d = Math.abs(ad(a, cent[j])); if (d < bd) { bd = d; bi = j; } }
    const t = Math.min(1, Math.max(0, (e - 0.95) / 0.45)), w = t * t * (3 - 2 * t); si[i * 4] = 2 + bi; si[i * 4 + 1] = 1; sw[i * 4] = w; sw[i * 4 + 1] = 1 - w; }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  const hips = cent.map(a => ({ a, x: Math.cos(a) * ex * 1.02, z: Math.sin(a) * ez * 1.02 }));
  return { geo, material: mesh.material, hips, hipY, H };
}
function spiderFromTemplate() {
  const T = spiderTpl, bones = [], root = bone('root', null, 0, 0, 0, bones), body = bone('body', root, 0, T.hipY, 0, bones);
  const legs = T.hips.map((h, j) => { const bn = bone('leg' + j, body, h.x, 0, h.z, bones); const dir = V(Math.cos(h.a), 0, Math.sin(h.a));
    const side = h.x >= 0 ? 1 : -1, order = Math.round(((Math.sin(h.a) + 1) / 2) * 3); return { bn, axis: V(-dir.z, 0, dir.x), phase: (order % 2 ? Math.PI : 0) + (side > 0 ? 0 : Math.PI) }; });
  // 骨架原點設在髖部：把幾何的綁定位置交給 bind()，頂點不必搬移
  const U = charUniforms(), mat = patchMat(T.material.clone(), 'charglb', [PATCH.char(U)]);
  const mesh = new THREE.SkinnedMesh(T.geo, mat); mesh.add(root); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = true; mesh.frustumCulled = false;
  const g = new THREE.Group(); g.add(mesh); const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), up = V(0, 1, 0);
  return { g, body: mesh, U, glb: true,
    animate(ph, speed) { const w = Math.min(1, speed / 3) * 0.9 + 0.1 * Math.min(1, speed);
      for (const L of legs) { const s = Math.sin(ph + L.phase); qa.setFromAxisAngle(up, s * 0.22 * w); qb.setFromAxisAngle(L.axis, -Math.max(0, Math.cos(ph + L.phase)) * 0.22 * w); L.bn.quaternion.copy(qa).multiply(qb); }
      body.position.y = T.hipY + Math.abs(Math.sin(ph * 2)) * 0.05 * w; body.rotation.z = Math.sin(ph) * 0.03 * w; } };
}
// 黑暗精靈騎士：共用 GLB 經全塔 rig-loader 自動綁 11 骨，介面與程序人形相同（g／body／U）
function elfKnightFromBuffer(height = 1.8) {
  return parseGlb(elfBuf).then(gl => {
    const model = gl.scene; model.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(model), size = box.getSize(V(0, 0, 0)), center = box.getCenter(V(0, 0, 0));
    const rig = buildAutoSkinnedHumanoid(model, box, size, center, height, 'ally', { frustumCulled: false });
    let body = null; rig.group.traverse(o => { if (o.isSkinnedMesh && !body) body = o; });
    const U = charUniforms(); rig.group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.material = patchMat(o.material.clone(), 'charglb', [PATCH.char(U)]); } });
    const sword = new THREE.Group(); sword.add(swordMesh(0xb9bcc9, 0x8f7fc0)); (rig.rightHandSocket || rig.bones.rightForeArm).add(sword); sword.rotation.x = Math.PI / 2; const tip = 1.0;
    const g = new THREE.Group(); g.add(rig.group);
    return { g, body, U, glbRig: rig, sword, _wp: 0, _lt: 0,
      setGlow(k) { sword.traverse(o => { if (o.isMesh && o.material.emissive) o.material.emissive.setRGB(1.6 * k, 1.0 * k, 0.25 * k); }); },
      swordTip(out) { sword.updateWorldMatrix(true, false); return out.set(0, tip, 0).applyMatrix4(sword.matrixWorld); },
      swordBase(out) { return out.set(0, 0.2, 0).applyMatrix4(sword.matrixWorld); } };
  });
}
const elfPool = [];
export function prepareElfKnights(count = 2, height = 1.82) {
  if (!elfBuf) return Promise.resolve(0);
  return Promise.all(Array.from({ length: count }, () => elfKnightFromBuffer(height).then(h => { elfPool.push(h); }).catch(() => { }))).then(() => elfPool.length);
}
export function takeElfKnight() { return elfPool.pop() || null; }
export function releaseElfKnight(h) { if (h && h.glbRig && !elfPool.includes(h)) { h.g.parent?.remove(h.g); h.g.visible = true; elfPool.push(h); } }
export function makeSpiderModel() {
  if (spiderTpl) { try { return spiderFromTemplate(); } catch (e) { console.warn('spider GLB fallback', e); } }
  const bones = [], parts = [];
  const root = bone('root', null, 0, 0, 0, bones), body = bone('body', root, 0, 1.55, 0, bones), abd = bone('abd', body, 0, 0.35, -1.25, bones);
  const furC = canvas(128, 128, (g, w, h) => { g.fillStyle = '#c8c2b8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.strokeStyle = `rgba(${150 + rnd() * 100},${146 + rnd() * 100},${140 + rnd() * 100},${0.35 + rnd() * 0.4})`; g.lineWidth = 1; const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 4, y + 3 + rnd() * 5); g.stroke(); } });
  const abG = new THREE.SphereGeometry(1, 22, 16); { const p = abG.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); v.multiplyScalar(1 + PERLIN.noise(v.x * 2.2, v.y * 2.2, v.z * 2.2) * 0.12); p.setXYZ(i, v.x, v.y, v.z); } abG.computeVertexNormals(); abG.scale(0.82, 0.7, 1.1); }
  parts.push({ geo: abG, bone: abd, color: 0x6a655e, pbr: [0.92, 0] });
  const ceph = new THREE.SphereGeometry(0.62, 18, 12); ceph.scale(1, 0.7, 1.15); parts.push({ geo: ceph, bone: body, color: 0x3c3935, pbr: [0.45, 0.15], m: new THREE.Matrix4().makeTranslation(0, 0, 0.35) });
  [[-0.12, 0.22, 1.0, 0.07], [0.12, 0.22, 1.0, 0.07], [-0.24, 0.17, 0.92, 0.045], [0.24, 0.17, 0.92, 0.045], [-0.06, 0.3, 0.94, 0.04], [0.06, 0.3, 0.94, 0.04]].forEach(([x, y, z, r]) => parts.push({ geo: new THREE.SphereGeometry(r, 6, 4), bone: body, color: new THREE.Color(0.6, 0.05, 0.03), pbr: [0.2, 0], m: new THREE.Matrix4().makeTranslation(x, y, z) }));
  for (const sx of [-1, 1]) parts.push({ geo: organicTube([V(sx * 0.12, -0.05, 0.95), V(sx * 0.14, -0.3, 1.12), V(sx * 0.07, -0.48, 1.05)], (t) => 0.08 * (1 - t * 0.8), { radial: 6, seg: 6, bump: 0 }), bone: body, color: 0x2e2b28, pbr: [0.45, 0.15] });
  const legs = [];
  for (let k = 0; k < 8; k++) {
    const side = k < 4 ? 1 : -1, idx = k % 4, a = (idx - 1.5) * 0.42;
    const coxa = bone('coxa', body, side * 0.45, 0, 0.35 + (1.5 - idx) * 0.18, bones); coxa.rotation.order = 'YXZ'; coxa.rotation.y = side * (Math.PI / 2) - side * a;
    const femLen = 1.7 + (idx === 0 || idx === 3 ? 0.35 : 0), tibLen = 2.2 + (idx === 0 ? 0.3 : 0);
    const knee = bone('knee', coxa, 0, 0.95, femLen, bones);
    parts.push({ geo: organicTube([V(0, 0, 0), V(0, 0.55, femLen * 0.45), V(0, 0.95, femLen)], (t) => 0.085 * (1 - t * 0.35), { radial: 6, seg: 7, bump: 0.08, sd: k }), bone: coxa, color: 0x47433f, pbr: [0.55, 0.1] });
    parts.push({ geo: organicTube([V(0, 0, 0), V(0, -0.9, tibLen * 0.32), V(0, -2.5, tibLen * 0.5)], (t) => 0.06 * (1 - t * 0.7), { radial: 5, seg: 7, bump: 0.08, sd: k + 9 }), bone: knee, color: 0x47433f, pbr: [0.55, 0.1] });
    legs.push({ coxa, knee, base: coxa.rotation.y, phase: (idx % 2 === 0 ? 0 : Math.PI) + (side > 0 ? 0 : Math.PI) });
  }
  const mat = charMaterial({ map: tex(furC, [3, 3]) });
  const mesh = skinnedFromParts(root, bones, parts, mat);
  const g = new THREE.Group(); g.add(mesh);
  return { g, body: mesh, U: mat.userData.U,
    animate(ph, speed) { const w = Math.min(1, speed / 3); for (const L of legs) { const s = Math.sin(ph + L.phase); L.coxa.rotation.y = L.base + s * 0.28 * w; L.coxa.rotation.x = -Math.max(0, Math.cos(ph + L.phase)) * 0.35 * w; L.knee.rotation.x = Math.max(0, Math.cos(ph + L.phase)) * 0.2 * w; } body.position.y = 1.55 + Math.sin(ph * 2) * 0.05 * w; abd.rotation.x = Math.sin(ph) * 0.05; } };
}

// ------------------------------------------------------------------ Nerius the Evil Treant (插圖 04)
// 多面體沒有索引，直接算法線會是平面著色；把同位置頂點的法線平均
function smoothNormals(g) {
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, acc = new Map(), key = (i) => `${Math.round(p.getX(i) * 1e3)},${Math.round(p.getY(i) * 1e3)},${Math.round(p.getZ(i) * 1e3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), v = acc.get(k) || V(0, 0, 0); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); acc.set(k, v); }
  for (const v of acc.values()) v.normalize(); for (let i = 0; i < p.count; i++) { const v = acc.get(key(i)); n.setXYZ(i, v.x, v.y, v.z); } return g;
}
// style：nerius＝守層 Boss（枯、紅節瘤）；indolent＝野外 Boss 怠惰樹人（厚苔、滿頭枝葉、半睜的琥珀眼、肩上鳥巢與菌菇）
export function makeTreant({ style = 'nerius' } = {}) {
  const lazy = style === 'indolent', bark = (() => { const b = barkTextures(lazy ? [132, 114, 84] : [112, 98, 84]), c = {}; for (const k of ['map', 'normalMap']) { c[k] = b[k].clone(); c[k].repeat.set(3, 5); c[k].needsUpdate = true; } return c; })(); // 裂片縮小，近看才像樹皮不像鱗片
  const U = charUniforms(), uPeel = { value: 0 };
  const vein = (sh) => { sh.uniforms.uPeel = uPeel; // 第三階段：樹皮剝落，裂縫透出暗紅
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; uniform float uPeel;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n float vn = mFbm( vLP * vec3( 1.9, 0.9, 1.9 ) + 3.0 ); float vk = ( 1.0 - smoothstep( 0.0, 0.016, abs( vn - 0.5 ) ) ) * uPeel; float bare = smoothstep( 0.52, 0.6, mFbm( vLP * 0.8 + 9.0 ) ) * uPeel; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.20, 0.085, 0.06 ), bare * 0.8 );')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3( 1.1, 0.09, 0.04 ) * vk;'); };
  const barkM = patchMat(new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normalMap, roughness: 0.92, normalScale: new THREE.Vector2(1.6, 1.6) }), lazy ? 'treantlazy' : 'treant', [PATCH.moss(lazy ? { amount: 1.05, low: 1.6, color: 0x6c7a3c } : { amount: 0.42, low: 0.6, color: 0x5a6440 }), PATCH.char(U), vein]);
  const bones = [], parts = [], glow = [], moss = [];
  const root = bone('root', null, 0, 0, 0, bones), hips = bone('hips', root, 0, 3.6, 0, bones), torso = bone('torso', hips, 0, 0, 0, bones);
  const B = (geo, b) => parts.push({ geo, bone: b });
  // 肌肉團塊：表面起伏的橢球，蓋住根束接縫（肩、胸、髖、頭）
  const lump = (x, y, z, sx, sy, sz, sd, amp = 0.3) => { const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); const n = PERLIN.noise(v.x * 1.7 + sd, v.y * 1.1, v.z * 1.7) * amp - Math.abs(PERLIN.noise(v.x * 5 + sd, v.y * 1.8, v.z * 5)) * amp * 0.8; v.multiplyScalar(1 + n); p.setXYZ(i, v.x * sx + x, v.y * sy + y, v.z * sz + z); }
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 1.5); return smoothNormals(g); };
  // 不規則根束：每條粗細、扭轉、起伏都不同，避免麻花繩感
  const gnarl = (a, b, count, spread, thick, sd, taper = 0.75, seg = 14) => { const ax = b.clone().sub(a), L = ax.length(); ax.normalize(); const u = new THREE.Vector3().crossVectors(ax, Math.abs(ax.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), w = new THREE.Vector3().crossVectors(ax, u).normalize(), out = [];
    for (let k = 0; k < count; k++) { const r = (n) => { const x = Math.sin(sd * 12.9 + k * 78.2 + n * 37.7) * 43758.5; return x - Math.floor(x); }, ph = (k / count) * 6.283 + r(1) * 0.7, tw = (r(2) - 0.35) * 2.6, th = thick * (0.5 + r(3) * 0.95), rs = spread * (0.6 + r(4) * 0.5), pts = [];
      for (let i = 0; i <= 7; i++) { const q = i / 7, an = ph + q * tw + Math.sin(q * 5 + r(5) * 6) * 0.25, s = rs * (1 + Math.sin(q * 3.14) * 0.22) * (1 - q * (1 - taper) * 0.6); pts.push(a.clone().addScaledVector(ax, L * (q * 1.06 - 0.03)).addScaledVector(u, Math.cos(an) * s).addScaledVector(w, Math.sin(an) * s)); }
      out.push(organicTube(pts, (q) => th * (1 - q * (1 - taper)) * (1 + Math.sin(q * 9 + r(6) * 6) * 0.12), { radial: 8, seg, bump: 0.3, freq: 1.4, sd: sd + k * 1.7 })); }
    return merge(out); };
  const legs = [], knees = [];
  for (const sx of [-1, 1]) {
    const hip = bone('hip', hips, sx * 1.0, 0, 0, bones), kn = bone('kn', hip, sx * 0.35, -1.9, 0.25, bones);
    B(gnarl(V(0, 0.4, 0), V(sx * 0.35, -1.95, 0.25), 9, 0.52, 0.36, sx * 2 + 3), hip); B(lump(sx * 0.1, -0.35, 0.05, 0.78, 1.15, 0.78, sx * 3), hip);
    B(lump(0, 0, 0.08, 0.62, 0.55, 0.62, sx * 5), kn); B(gnarl(V(0, 0.1, 0), V(sx * 0.2, -1.75, -0.2), 9, 0.46, 0.32, sx * 3 + 6, 1.1), kn);
    const toes = []; for (let k = 0; k < 9; k++) { const a = -1.9 + k * 0.47 + (sx > 0 ? 0.2 : -0.2), L = 1.9 + rnd() * 1.1; toes.push(organicTube([V(sx * 0.2 + Math.sin(a) * 0.2, -1.0, -0.2 + Math.cos(a) * 0.2), V(sx * 0.2 + Math.sin(a) * 0.75, -1.62, -0.2 + Math.cos(a) * 0.75), V(sx * 0.2 + Math.sin(a + 0.15) * L * 0.6, -1.7, -0.2 + Math.cos(a + 0.15) * L * 0.6), V(sx * 0.2 + Math.sin(a - 0.1) * L, -1.86, -0.2 + Math.cos(a - 0.1) * L)], (t) => 0.27 * (1 - t * 0.88), { radial: 7, seg: 10, bump: 0.25, sd: k + sx })); }
    B(merge(toes), kn); legs.push(hip); knees.push(kn);
  }
  // 軀幹：倒三角、駝背；胸前的根束往兩肩張開
  B(lump(0, 0.35, 0.05, 1.15, 0.85, 0.85, 4), torso); B(lump(0, lazy ? 1.35 : 1.5, lazy ? 0.45 : 0.2, lazy ? 1.62 : 1.0, lazy ? 1.4 : 1.25, lazy ? 1.35 : 0.85, 7), torso); B(lump(0, 2.75, 0.25, 1.75, 1.0, 1.1, 9, 0.38), torso);
  B(gnarl(V(0, -0.3, 0), V(0, 2.9, 0.35), 13, 0.98, 0.34, 5, 1.05, 16), torso);
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) { const y0 = 0.9 + k * 0.42; B(organicTube([V(sx * 0.15, y0, 1.0 - k * 0.04), V(sx * 0.85, y0 + 0.75, 1.15), V(sx * 1.6, 2.75 + k * 0.14, 0.75), V(sx * 2.05, 3.0 + k * 0.05, 0.1 - k * 0.12)], (t) => 0.24 - t * 0.06, { radial: 8, seg: 14, bump: 0.28, sd: k * 2 + sx }), torso); }
  for (let k = 0; k < 7; k++) { const x = -1.5 + k * 0.5; B(organicTube([V(x, 2.9, -0.5), V(x * 1.05, 3.6, -0.85), V(x * 1.2 + 0.1, 4.2 + (k % 3) * 0.3, -1.25 - (k % 2) * 0.3)], (t) => 0.17 * (1 - t * 0.92), { radial: 6, seg: 9, bump: 0.2, sd: k + 30 }), torso); } // 背上的斷枝
  const arms = [], elbows = [];
  for (const sx of [-1, 1]) {
    const sh = bone('sh', torso, sx * 1.85, 2.95, 0.25, bones), el = bone('el', sh, sx * 0.4, -2.6, 0.35, bones);
    B(lump(sx * 0.05, 0.05, 0, 0.92, 0.85, 0.88, sx * 11, 0.4), sh); B(gnarl(V(0, 0, 0), V(sx * 0.4, -2.65, 0.35), 8, 0.4, 0.31, sx * 4 + 9, 0.85), sh);
    B(lump(0, 0, 0, 0.5, 0.5, 0.5, sx * 13), el); B(lump(sx * 0.05, -1.05, 0.2, 0.55, 1.0, 0.55, sx * 15), el); B(gnarl(V(0, 0.1, 0), V(sx * 0.1, -2.45, 0.5), 8, 0.4, 0.27, sx * 5 + 12, 0.8), el);
    const claws = []; for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.42, w = k === 0 ? 0.8 : 1; claws.push(organicTube([V(sx * 0.1 + Math.sin(a) * 0.18, -2.15, 0.45), V(sx * 0.1 + Math.sin(a) * 0.62, -2.85 * w, 0.62), V(sx * 0.1 + Math.sin(a) * 0.98, -3.5 * w, 1.0), V(sx * 0.1 + Math.sin(a) * 0.9, -3.95 * w, 1.7)], (t) => 0.2 * (1 - t * 0.95) * (1 + Math.sin(t * 9.4) * 0.14), { radial: 8, seg: 14, bump: 0.18, sd: k * 2 + sx })); }
    B(merge(claws), el);
    const spk = []; for (let k = 0; k < 7; k++) { const y = 0.45 - k * 0.42, L = 0.7 + ((k * 7) % 5) * 0.13; spk.push(organicTube([V(sx * 0.3, y, -0.1), V(sx * (0.6 + L * 0.3), y + L * 0.45, -0.3), V(sx * (0.65 + L * 0.7), y + L * 1.05, -0.35 - (k % 3) * 0.2)], (t) => 0.12 * (1 - t * 0.92), { radial: 6, seg: 8, sd: k })); }
    B(merge(spk), sh);
    for (let k = 0; k < 7; k++) { const p = new THREE.PlaneGeometry(0.45, 1.3); p.translate(0, -0.6, 0); p.rotateY(rnd() * 3); moss.push({ geo: p, bone: sh, m: new THREE.Matrix4().makeTranslation(sx * 0.1 + (rnd() - 0.5) * 0.9, 0.1 - k * 0.36, (rnd() - 0.5) * 0.8) }); }
    arms.push(sh); elbows.push(el);
  }
  // 頭：壓低前伸，眼窩與裂口；樹冠環抱暗紅節瘤
  const head = bone('head', torso, 0, 3.25, 1.0, bones), crown = bone('crown', head, 0, 0.62, 0.0, bones);
  B(gnarl(V(0, -0.7, -0.75), V(0, 0.25, 0.05), 7, 0.5, 0.3, 12, 0.9), head); B(lump(0, 0.2, 0.12, 0.66, 0.66, 0.68, 17, 0.35), head);
  B(organicTube([V(-0.6, 0.42, 0.45), V(0, 0.56, 0.86), V(0.6, 0.42, 0.45)], () => 0.15, { radial: 8, seg: 12, bump: 0.35, sd: 2 }), head); // 眉脊
  B(organicTube([V(-0.52, -0.28, 0.4), V(0, -0.46, 0.82), V(0.52, -0.28, 0.4)], () => 0.17, { radial: 8, seg: 12, bump: 0.35, sd: 6 }), head); // 下顎
  for (let k = 0; k < 8; k++) { const x = -0.4 + k * 0.115; B(new THREE.ConeGeometry(0.04, 0.22 + (k % 3) * 0.05, 5).rotateX(k % 2 ? Math.PI : 0).translate(x, k % 2 ? 0.02 : -0.22, 0.86 - Math.abs(x) * 0.55), head); }
  const ant = [], tips = []; for (let k = 0; k < 11; k++) { const a = (k / 11) * 6.283 + 0.1; branchFan(V(Math.cos(a) * 0.5, -0.3, Math.sin(a) * 0.46), V(Math.cos(a) * 1.5, 0.95, Math.sin(a) * 1.05 - 0.15), 1.9 + rnd() * 0.9, 2, 0.15, k * 1.3 + 4, ant, tips, 6); }
  B(merge(ant), crown);
  for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283 + 0.4, c = Math.cos(a), d = Math.sin(a); B(organicTube([V(c * 0.6, -0.35, d * 0.55), V(c * 0.72, 0.15, d * 0.68), V(c * 0.5, 0.62, d * 0.46), V(c * 0.12, 0.86 + (k % 2) * 0.12, d * 0.1)], (t) => 0.11 * (1 - t * 0.6), { radial: 6, seg: 10, bump: 0.25, sd: k + 70 }), crown); } // 包住節瘤的枝籠
  for (const sx of [-1, 1]) { const e = new THREE.SphereGeometry(0.075, 8, 6); e.scale(1.7, lazy ? 0.3 : 0.6, 0.5); e.rotateZ(sx * (lazy ? -0.2 : 0.3)); glow.push({ geo: e, bone: head, color: lazy ? new THREE.Color(2.3, 1.5, 0.45) : new THREE.Color(2.6, 1.0, 0.6), m: new THREE.Matrix4().makeTranslation(sx * 0.25, 0.27, 0.76) }); }
  const cg = new THREE.IcosahedronGeometry(0.5, 4); { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); v.multiplyScalar(1 + PERLIN.noise(v.x * 5, v.y * 5, v.z * 5) * 0.35); p.setXYZ(i, v.x, v.y, v.z); } smoothNormals(cg); }
  glow.push({ geo: cg, bone: crown, color: 0xffffff, m: new THREE.Matrix4().makeTranslation(0, 0.22, 0) });
  const leaves = [], shroom = [];
  if (lazy) { // 樹冠枝葉、背上的小灌木、肩頭鳥巢與菌菇
    const card = () => { const l = [0, 1, 2].map(k => { const p = new THREE.PlaneGeometry(2, 2); p.rotateY(k * Math.PI / 3); p.rotateX((k - 1) * 0.35); return p; }), m = merge(l), p = m.attributes.position, n = m.attributes.normal, v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) + 0.55, p.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return m; }, q = new THREE.Quaternion();
    const leaf = (b, x, y, z, k, c) => leaves.push({ geo: card(), bone: b, color: c, m: new THREE.Matrix4().compose(V(x, y, z), q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.8, rnd() * 6, (rnd() - 0.5) * 0.8)), V(k, k * 0.74, k)) });
    for (const tp of tips) leaf(crown, tp.x * 0.86, tp.y * 0.86, tp.z * 0.86, 0.85 + rnd() * 0.55, [0xb7c48c, 0xa4b57a, 0xc9c27e][(rnd() * 3) | 0]); for (let k = 0; k < 9; k++) leaf(crown, (rnd() - 0.5) * 1.6, 0.5 + rnd() * 0.9, (rnd() - 0.5) * 1.6, 0.8 + rnd() * 0.4, 0xaaba80);
    for (let k = 0; k < 7; k++) leaf(torso, -1.4 + k * 0.46, 3.7 + (k % 3) * 0.25, -0.9 - (k % 2) * 0.3, 0.6 + rnd() * 0.4, 0xa4b57a); for (const a of arms) leaf(a, 0, 0.8, -0.1, 0.62, 0xb7c48c);
    const cap = new THREE.SphereGeometry(1, 12, 6, 0, 6.283, 0, 1.55), st = new THREE.CylinderGeometry(0.3, 0.36, 1, 7); for (let k = 0; k < 13; k++) { const L = k % 2 ? arms[0] : arms[1], a = rnd() * 6.283, r = 0.35 + rnd() * 0.3, h = 0.62 + rnd() * 0.08, z = 0.1 + rnd() * 0.16; shroom.push({ geo: cap, bone: L, color: [0xb0603c, 0xc88a4e, 0xd8c09a][k % 3], m: new THREE.Matrix4().compose(V(Math.cos(a) * r, h + z * 0.7, Math.sin(a) * r), new THREE.Quaternion(), V(z, z * 0.7, z)) }, { geo: st, bone: L, color: 0xe6d8ba, m: new THREE.Matrix4().compose(V(Math.cos(a) * r, h, Math.sin(a) * r), new THREE.Quaternion(), V(z * 0.8, z * 1.7, z * 0.8)) }); }
    for (let k = 0; k < 16; k++) shroom.push({ geo: new THREE.TorusGeometry(0.34 + rnd() * 0.08, 0.035, 5, 14, 4 + rnd() * 2), bone: torso, color: [0x8a6a42, 0x745634][k % 2], m: new THREE.Matrix4().compose(V(1.25, 3.86 + k * 0.012, 0.35), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.3, rnd() * 6)), V(1, 1, 1)) }); for (let k = 0; k < 3; k++) { const e = new THREE.SphereGeometry(0.11, 10, 8); e.scale(0.85, 1.15, 0.85); shroom.push({ geo: e, bone: torso, color: 0xcfe0e4, m: new THREE.Matrix4().makeTranslation(1.17 + k * 0.09, 3.93, 0.28 + (k % 2) * 0.14) }); }
  }
  const body = skinnedFromParts(root, bones, parts, barkM);
  const g = new THREE.Group(); g.add(body);
  // extra skinned meshes sharing the skeleton (core/eyes glow, hanging moss)
  const extra = (list, m) => { const geos = list.map(p => { let x = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone(); if (p.m) x.applyMatrix4(p.m); x.applyMatrix4(p.bone.matrixWorld); x = prep(x, p.color ?? 0xffffff); const n = x.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), bi = bones.indexOf(p.bone); for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; } x.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); x.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); return x; });
    const sm = new THREE.SkinnedMesh(mergeGeometries(geos, false), m); sm.bind(body.skeleton, body.bindMatrix); sm.frustumCulled = false; g.add(sm); return sm; };
  const coreMat = patchMat(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.5, 0.14, 0.1), toneMapped: false }), 'nerknot', [(sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;' + NOISE_GLSL).replace('#include <color_fragment>', '#include <color_fragment>\n float kn = mFbm( vLP * 5.0 ); diffuseColor.rgb *= mix( 0.12, 1.5, smoothstep( 0.36, 0.66, kn ) );'); }]);
  extra(glow, coreMat);
  const strandM = windify(new THREE.MeshStandardMaterial({ map: tex(strandCanvas()), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, color: 0x57543f }), { strength: -0.1, key: 'tstrand' });
  extra(moss, strandM).castShadow = true;
  if (lazy) { extra(leaves, windify(new THREE.MeshStandardMaterial({ map: tex(leafCanvas()), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, vertexColors: true }), { strength: 0.03, key: 'tleaf', up: true })).castShadow = true; extra(shroom, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })).castShadow = true; coreMat.color.setRGB(0.9, 0.5, 0.1); }
  const coreLight = new THREE.PointLight(0xff4a30, 8, 16, 2); coreLight.position.set(0, 1.5, 1.2); crown.add(coreLight);
  g.scale.setScalar(1.12);
  return { g, body, U, uPeel, hips, legs, knees, arms, elbows, crown, head, torso, coreMat, coreLight, barkM };
}

// ================================================================== BOSS HALL (插圖 04 背景) — merged per material
export function buildHall({ hall, pbr, arena, tier = 'high' }) {
  installHeightFog();
  const perf = tier === 'performance', R = arena + 1;
  const stoneM = mossify(new THREE.MeshStandardMaterial({ ...pbr('castle_stone', [1, 1]), vertexColors: true, roughness: 0.9, color: 0xb0a698 }), { amount: 0.45, low: 0.5, key: 'hallstone', color: 0x4f5d36 });
  const wallM = mossify(new THREE.MeshStandardMaterial({ ...pbr('castle_stone', [26, 7]), roughness: 0.9, color: 0xb0a698, side: THREE.BackSide }), { amount: 0.35, low: 0.5, key: 'hallwall', color: 0x4f5d36 });
  const floorM = new THREE.MeshStandardMaterial({ ...pbr('cobble', [14, 14]), roughness: 0.85, color: 0xb3aa9a });
  const ironM = new THREE.MeshStandardMaterial({ ...pbr('dark_iron', [1, 5]), vertexColors: true, metalness: 0.85, roughness: 0.5, color: 0x8a6a55 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 4, 64), floorM); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; hall.add(floor);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R + 3.2, R + 3.2, 24, 64, 1, true), wallM); wall.position.y = 12; wall.receiveShadow = true; hall.add(wall);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R + 3.2, 40, 12, 0, 6.283, 0, Math.PI / 2), wallM); dome.scale.y = 0.32; dome.position.y = 20; hall.add(dome);
  const ST = new Batch(), IR = new Batch(), up = V(0, 1, 0), q = new THREE.Quaternion(), TR = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  const bays = 16;
  for (let i = 0; i < bays; i++) {
    const a = (i / bays) * 6.283, a2 = ((i + 0.5) / bays) * 6.283, rr = R + 0.6;
    ST.add(new THREE.BoxGeometry(1.5, 7.4, 1.5).translate(0, 3.7, 0), 0xffffff, new THREE.Matrix4().compose(V(Math.cos(a) * rr, 0, Math.sin(a) * rr), q.setFromAxisAngle(up, -a), V(1, 1, 1)));
    const span = 2 * rr * Math.sin(Math.PI / bays) - 1.5, half = span / 2;
    ST.add(new THREE.TorusGeometry(1, 0.36, 6, 14, Math.PI), 0xffffff, new THREE.Matrix4().compose(V(Math.cos(a2) * rr, 7.4, Math.sin(a2) * rr), q.setFromAxisAngle(up, Math.PI / 2 - a2), V(half, half * 0.9, 1)));
    ST.add(new THREE.PlaneGeometry(1, 7.2).translate(0, 3.6, 0), 0x17161a, new THREE.Matrix4().compose(V(Math.cos(a2) * (rr + 1.9), 0, Math.sin(a2) * (rr + 1.9)), q.setFromAxisAngle(up, -Math.PI / 2 - a2), V(span, 1, 1)));
    for (let k = 0; k < 7; k++) { const ab = a + ((k + 0.5) / 7) * (6.283 / bays); ST.add(new THREE.CylinderGeometry(0.1, 0.13, 1.1, 6), 0xffffff, TR(Math.cos(ab) * (rr - 0.2), 11.4, Math.sin(ab) * (rr - 0.2))); }
  }
  const ledge = new THREE.TorusGeometry(R + 0.1, 0.45, 6, 64); ledge.rotateX(Math.PI / 2); ledge.scale(1, 0.6, 1); ST.add(ledge, 0xffffff, TR(0, 10.6, 0));
  const rail = new THREE.TorusGeometry(R - 0.2, 0.12, 5, 64); rail.rotateX(Math.PI / 2); ST.add(rail, 0xffffff, TR(0, 12.05, 0));
  const PX = 0, PZ = -14;
  IR.add(new THREE.CylinderGeometry(1.9, 2.1, 22, 24), 0xffffff, TR(PX, 11, PZ));
  let row = 0; for (let y = 1; y < 21; y += 1.4, row++) for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283 + (row % 2 ? 0.2 : 0); IR.add(new THREE.SphereGeometry(0.07, 5, 3), 0xffffff, TR(PX + Math.cos(a) * 1.98, y, PZ + Math.sin(a) * 1.98)); }
  for (let y = 2; y < 21; y += 4.5) { const band = new THREE.TorusGeometry(2.04, 0.12, 5, 28); band.rotateX(Math.PI / 2); IR.add(band, 0xffffff, TR(PX, y, PZ)); }
  const rootM = mossify(new THREE.MeshStandardMaterial({ ...barkTextures([70, 60, 52]), roughness: 0.95 }), { amount: 0.6, key: 'hallroot', low: 0.4 });
  const wraps = [];
  for (let k = 0; k < 6; k++) { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, a = k * 1.05 + t * 4.2; pts.push(V(PX + Math.cos(a) * (2.25 + Math.sin(t * 9 + k) * 0.08), t * 19, PZ + Math.sin(a) * 2.25)); } wraps.push(organicTube(pts, (t) => 0.32 * (1 - t * 0.6), { radial: 8, seg: 40, sd: k })); }
  for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283, L = 6 + rnd() * 7; wraps.push(organicTube([V(PX + Math.cos(a) * 2.2, 1.2, PZ + Math.sin(a) * 2.2), V(PX + Math.cos(a) * 3.4, 0.2, PZ + Math.sin(a) * 3.4), V(PX + Math.cos(a + 0.2) * L * 0.7, 0.05, PZ + Math.sin(a + 0.2) * L * 0.7), V(PX + Math.cos(a + 0.35) * L, -0.2, PZ + Math.sin(a + 0.35) * L)], (t) => 0.4 * (1 - t * 0.85), { radial: 8, seg: 14, sd: k + 20 })); }
  // 鋼柱頂端與穹頂垂下的枯根（插圖 04）
  for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283 + 0.2, L = 9 + rnd() * 10; wraps.push(organicTube([V(PX + Math.cos(a) * 2, 17, PZ + Math.sin(a) * 2), V(PX + Math.cos(a) * 4, 20, PZ + Math.sin(a) * 4), V(PX + Math.cos(a + 0.1) * L * 0.75, 20.6 + rnd(), PZ + Math.sin(a + 0.1) * L * 0.75), V(PX + Math.cos(a + 0.2) * L, 17 - rnd() * 3, PZ + Math.sin(a + 0.2) * L)], (t) => 0.42 * (1 - t * 0.9), { radial: 7, seg: 16, sd: k + 40 })); }
  for (let k = 0; k < (perf ? 14 : 26); k++) { const a = rnd() * 6.283, r = 6 + rnd() * 18, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 25 - r * 0.12, L = 3 + rnd() * 6; wraps.push(organicTube([V(x, y, z), V(x + 0.3, y - L * 0.4, z - 0.2), V(x - 0.2, y - L * 0.75, z + 0.3), V(x + 0.15, y - L, z)], (t) => 0.13 * (1 - t * 0.9), { radial: 5, seg: 9, sd: k + 60 })); }
  // 六處石板破口：軟泥、翻起的碎石、樹根與發光菌（boss.md §2）
  const GL = new Batch(), MUD = new Batch(), breaches = [];
  for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.5, d = k % 2 ? 17 : 11, x = Math.cos(a) * d, z = Math.sin(a) * d, r = 2.5 + rnd() * 0.8; breaches.push({ x, z, r });
    const disc = new THREE.CircleGeometry(r, 26); { const p = disc.attributes.position; for (let i = 1; i < p.count; i++) { const aa = Math.atan2(p.getY(i), p.getX(i)), rr = r * (0.82 + PERLIN.noise(Math.cos(aa) * 1.6 + k * 4, Math.sin(aa) * 1.6, 2) * 0.35); p.setXY(i, Math.cos(aa) * rr, Math.sin(aa) * rr); } } disc.rotateX(-Math.PI / 2); MUD.add(disc, 0xffffff, TR(x, 0.03, z));
    for (let i = 0; i < 12; i++) { const b = (i / 12) * 6.283 + rnd() * 0.3, br = r * (0.86 + rnd() * 0.2), slab = new THREE.BoxGeometry(0.5 + rnd() * 0.6, 0.16 + rnd() * 0.12, 0.4 + rnd() * 0.4); slab.rotateX((rnd() - 0.5) * 0.9); slab.rotateZ((rnd() - 0.5) * 0.9); slab.rotateY(rnd() * 3); ST.add(slab, 0xd8d0c4, TR(x + Math.cos(b) * br, 0.08, z + Math.sin(b) * br)); }
    for (let i = 0; i < 5; i++) { const b = rnd() * 6.283, c = b + 1.6 + rnd() * 1.8, h = 0.25 + rnd() * 0.35; wraps.push(organicTube([V(x + Math.cos(b) * r * 0.9, -0.12, z + Math.sin(b) * r * 0.9), V(x + Math.cos(b) * r * 0.4, h, z + Math.sin(b) * r * 0.4), V(x + Math.cos(c) * r * 0.4, h * 0.7, z + Math.sin(c) * r * 0.4), V(x + Math.cos(c) * r * 1.1, -0.12, z + Math.sin(c) * r * 1.1)], (t) => 0.15 + 0.05 * Math.sin(t * 6), { radial: 7, seg: 12, sd: k * 5 + i })); }
    for (let i = 0; i < 9; i++) { const b = rnd() * 6.283, rr = r * (0.55 + rnd() * 0.5), h = 0.1 + rnd() * 0.16, cap = new THREE.SphereGeometry(0.07 + rnd() * 0.06, 8, 4, 0, 6.283, 0, 1.6); GL.add(cap, new THREE.Color(0.25, 1.05, 0.8), TR(x + Math.cos(b) * rr, h, z + Math.sin(b) * rr)); }
  }
  hall.add(GL.build(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), { cast: false, receive: false }));
  hall.add(MUD.build(new THREE.MeshStandardMaterial({ map: tex(groundCanvas(), [2, 2]), vertexColors: true, color: 0x9a8a78, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false }));
  const wm = new THREE.Mesh(merge(wraps), rootM); wm.castShadow = wm.receiveShadow = true; hall.add(wm);
  // sconces: iron static + instanced flames + limited point lights（手冊：同屏陰影點光 ≤4；此處皆不投影）
  const torches = [], flamePos = [];
  for (let i = 0; i < bays; i += 2) {
    const a = (i / bays) * 6.283, rr = R - 0.2, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    IR.add(new THREE.CylinderGeometry(0.1, 0.06, 0.6, 6), 0xffffff, TR(x, 4.4, z));
    IR.add(new THREE.CylinderGeometry(0.22, 0.12, 0.25, 8), 0xffffff, TR(x, 4.75, z));
    flamePos.push(V(x, 5.15, z));
    let light = null; if (!perf || i % 4 === 0) { light = new THREE.PointLight(0xff9a40, 26, 24, 2); light.position.set(Math.cos(a) * (rr - 1), 5.3, Math.sin(a) * (rr - 1)); hall.add(light); }
    torches.push({ light, phase: rnd() * 6 });
  }
  hall.add(ST.build(stoneM)); hall.add(IR.build(ironM));
  const flames = new THREE.InstancedMesh(new THREE.ConeGeometry(0.2, 0.62, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.7, 0.5), toneMapped: false }), flamePos.length); flames.matrixAutoUpdate = false; flames.computeBoundingSphere(); hall.add(flames);
  const crack = new THREE.SpotLight(0xe8e2d4, 420, 44, 0.34, 0.75, 1.6); crack.position.set(4, 21.5, 2); crack.target.position.set(0, 0, 0);
  crack.castShadow = true; crack.shadow.mapSize.set(perf ? 512 : 1024, perf ? 512 : 1024); hall.add(crack, crack.target);
  // 穹頂裂縫的光柱與飄塵
  const cone = new THREE.CylinderGeometry(0.9, 6.2, 22, 20, 1, true); cone.translate(0, -11, 0);
  const beam = new THREE.Mesh(cone, patchMat(fogAdd(new THREE.MeshBasicMaterial({ color: 0xdfe6d2, alphaMap: shaftTex(), transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), 'shaftSoft', [softShaft])); beam.position.copy(crack.position); beam.quaternion.setFromUnitVectors(V(0, -1, 0), crack.position.clone().negate().normalize()); hall.add(beam);
  const duN = 260, duP = new Float32Array(duN * 3), duG = new THREE.BufferGeometry(); for (let i = 0; i < duN; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 20; duP.set([Math.cos(a) * r, rnd() * 14, Math.sin(a) * r], i * 3); } duG.setAttribute('position', new THREE.BufferAttribute(duP, 3));
  hall.add(new THREE.Points(duG, fogAdd(new THREE.PointsMaterial({ map: softDotTex(), color: new THREE.Color(0.7, 0.66, 0.5), size: 0.13, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))));
  const rim = new THREE.PointLight(0xa8c4b8, 260, 46, 1.8); rim.position.set(-9, 13, -19); hall.add(rim); // 背後冷光：把黑樹皮的輪廓從牆面分出來
  const poisonLight = new THREE.PointLight(0x7dff5a, 0, 30, 2); poisonLight.position.y = 2; hall.add(poisonLight);
  const hazeTex = tex(canvas(256, 256, (g, w, h) => { const img = g.createImageData(w, h), d = img.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = PERLIN.noise(x * 0.03, y * 0.03, 1.1) * 0.6 + PERLIN.noise(x * 0.08, y * 0.08, 5) * 0.4; const i = (y * w + x) * 4; d[i] = 170; d[i + 1] = 205; d[i + 2] = 150; d[i + 3] = Math.max(0, n + 0.12) * 230; } g.putImageData(img, 0, 0); }), [3, 3]);
  const hazeM = new THREE.MeshBasicMaterial({ map: hazeTex, transparent: true, opacity: 0.14, depthWrite: false });
  const hazes = [0.12, 0.5].map((y) => { const m = new THREE.Mesh(new THREE.CircleGeometry(R + 3, 40), hazeM); m.rotation.x = -Math.PI / 2; m.position.y = y; hall.add(m); return m; });
  const m4 = new THREE.Matrix4(), sc = V(1, 1, 1), qi = new THREE.Quaternion();
  let expo = 1;
  function update(dt, now) {
    uTime.value = now;
    torches.forEach((T, i) => { const f = 0.85 + Math.sin(now * 13 + T.phase) * 0.08 + Math.sin(now * 29 + T.phase * 2) * 0.05; m4.compose(flamePos[i], qi, sc.set(1, f, 1)); flames.setMatrixAt(i, m4); if (T.light) T.light.intensity = 24 * f * expo; });
    flames.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < duN; i++) { duP[i * 3] += Math.sin(now * 0.3 + i) * 0.08 * dt; let y = duP[i * 3 + 1] - dt * 0.09; if (y < 0) y += 14; duP[i * 3 + 1] = y; } duG.attributes.position.needsUpdate = true;
    hazes[0].rotation.z += dt * 0.02; hazes[1].rotation.z -= dt * 0.015; hazeM.opacity = 0.13 + Math.sin(now * 0.5) * 0.03;
  }
  return { torches, crack, poisonLight, rootM, breaches, update, setExposure(k) { expo = k; crack.intensity = 420 * k; rim.intensity = 260 * k; } };
}

// ------------------------------------------------------------------ 給 people.js／places.js／foes.js 共用的零件
export { PERLIN, NOISE_GLSL, PATCH, Batch, Culled, merge, prep, barkTextures, normalFromHeight, rootBundle, branchFan, forestTreeVariant, maxRadius, tubeColliders, smoothNormals, skinnedFromParts, bone, charMaterial,
  swordMesh, windify, softShaft, bufferFrom, parseGlb, leafCanvas, strandCanvas, fernCanvas, grassCanvas, groundCanvas, dirtCanvas, patinaCanvas, clothCanvas, shingleCanvas, spiderReady };
function spiderReady() { return !!spiderTpl; }
