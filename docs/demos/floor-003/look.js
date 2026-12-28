// SAO 100 Floors — Floor 003：光影模組（MIT）
// 全層共用的光影規則都在這裡：方向性高度霧、樹冠漏光、烘好的燈光場、動態點光名額、輕量材質。
// 設計目標是手機：每個像素少算程序雜訊（改查一張可無縫重複的雜訊貼圖），固定的燈不佔即時點光，
// 每一區的光源數量固定，換區時不必重新編譯著色器。
import * as THREE from 'three';

export const uTime = { value: 0 };
export const uWind = { value: new THREE.Vector2(0, 0.6) }; // 全域風場 uGlobalWind（environment.yaml：北風 0.3–2.2 m/s → 吹向 +z）
// F003 recipe — 劍氣撥霧：xz 圓心、半徑、強度 (w)。由 game.js 在揮劍/撥霧時寫入，20 s 後回聚。
export const fogHole = { value: new THREE.Vector4(0, 0, 0, 0) };
// 霧的方向性散射：朝太陽看偏暖偏亮、背光與低處偏冷綠；w＝強度（大廳為 0）。xyz 同時是目前這一區主光的方向
export const SUN_DIR = new THREE.Vector3(-42, 62, 34).normalize();
export const fogSun = { value: new THREE.Vector4(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z, 0) };

// ------------------------------------------------------------------ 雜訊與漏光貼圖（開場各產生一次）
const TAB = (() => { const t = new Float32Array(8192); let k = 911; for (let i = 0; i < 8192; i++) { k = (k * 16807) % 2147483647; t[i] = k / 2147483647; } return t; })();
// 四邊接得起來的格點雜訊，逐列計算；out 累加 w 倍
export function lattice(W, H, cx, cy, q, w = 1, out = new Float32Array(W * H)) {
  const ix = new Int32Array(W), fx = new Float32Array(W); for (let x = 0; x < W; x++) { const u = x / W * cx; ix[x] = u | 0; const f = u - ix[x]; fx[x] = f * f * (3 - 2 * f); }
  const r0 = new Float32Array(cx + 1), r1 = new Float32Array(cx + 1), row = (j, r) => { const b = (j % cy) * 131 + q * 977; for (let i = 0; i <= cx; i++) r[i] = TAB[(b + (i % cx) * 17) & 8191]; }; let last = -1;
  for (let y = 0; y < H; y++) { const v = y / H * cy, j = v | 0, g = v - j, fy = g * g * (3 - 2 * g), o = y * W; if (j !== last) { row(j, r0); row(j + 1, r1); last = j; }
    for (let x = 0; x < W; x++) { const i = ix[x], f = fx[x], t = r0[i] + (r0[i + 1] - r0[i]) * f, e = r1[i] + (r1[i + 1] - r1[i]) * f; out[o + x] += (t + (e - t) * fy) * w; } }
  return out;
}
function valueNoise(size, layers, seed) { // layers：[[橫向格數, 縱向格數, 權重], …]；結果拉滿 0–1
  const out = new Float32Array(size * size); layers.forEach(([cx, cy, w], i) => lattice(size, size, cx, cy, seed % 97 + i * 3, w, out));
  let lo = 1e9, hi = -1e9; for (let i = 0; i < out.length; i++) { const v = out[i]; if (v < lo) lo = v; if (v > hi) hi = v; } const s = 1 / (hi - lo); for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) * s; return out;
}
function dataTex(data, size, format, srgb = false) {
  const t = new THREE.DataTexture(data, size, size, format, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
}
// R：大塊雲霧　G：中等顆粒　B：斑塊　A：直向條紋（苔痕、光柱）
export const NOISE = (() => { const S = 256, c = [valueNoise(S, [[5, 5, 0.5], [11, 11, 0.28], [23, 23, 0.14], [47, 47, 0.08]], 911), valueNoise(S, [[13, 13, 0.42], [29, 29, 0.3], [61, 61, 0.18], [120, 120, 0.1]], 4177), valueNoise(S, [[7, 7, 0.6], [17, 17, 0.4]], 7321), valueNoise(S, [[26, 3, 0.5], [57, 7, 0.32], [110, 11, 0.18]], 1553)], d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = c[k][i] * 255; return dataTex(d, S, THREE.RGBAFormat); })();
// 樹冠漏光：葉隙的大塊亮斑＋許多太陽圓斑（針孔成像）；一格約 34 m
const COOKIE = (() => { const S = 512, n = valueNoise(S, [[6, 6, 0.46], [13, 13, 0.3], [31, 31, 0.24]], 6067), e = valueNoise(S, [[9, 9, 0.5], [40, 40, 0.5]], 215), f = new Float32Array(S * S); let k = 4243; const r = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 620; i++) { const cx = r() * S, cy = r() * S, R = 4 + Math.pow(r(), 2.2) * 15, p = 0.35 + r() * 0.65, q = 1 + r() * 0.5, R2 = Math.ceil(R * 1.5); if (n[((cy | 0) * S + (cx | 0))] < 0.3 + r() * 0.2) continue;
    for (let y = -R2; y <= R2; y++) for (let x = -R2; x <= R2; x++) { const d = Math.hypot(x, y * q) / R; if (d > 1.25) continue; const v = p * Math.min(1, Math.max(0, (1.25 - d) / 0.45)), j = (((cy + y + S) | 0) % S) * S + (((cx + x + S) | 0) % S); if (v > f[j]) f[j] = v; } }
  const d = new Uint8Array(S * S); for (let i = 0; i < S * S; i++) { const o = Math.min(1, Math.max(0, (n[i] + (e[i] - 0.5) * 0.22 - 0.56) / 0.13)), o2 = o * o * (3 - 2 * o); d[i] = Math.min(255, (Math.max(o2, f[i]) * 0.94 + 0.05) * 255); } return dataTex(d, S, THREE.RedFormat); })();

// ------------------------------------------------------------------ 每個材質都會拿到的 uniform
const EMPTY_FIELD = (() => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; })();
export const LOOK = {
  fogHole, fogSun, uNoise: { value: NOISE }, uCookie: { value: COOKIE }, uClock: uTime,
  uSunK: { value: new THREE.Vector4(1, 1 / 34, 1.5, 1) },   // x 漏光強度　y 每公尺貼圖比例　z 亮斑增益　w=1 代表樹城一帶天空較開
  uSunPool: { value: new THREE.Vector4(0, 0, 0, 0) },       // 洞窟與大廳：主光只照亮一圈（xz 圓心、w 半徑；0＝整片）
  uField: { value: EMPTY_FIELD }, uFieldRect: { value: new THREE.Vector4(0, 0, 0, 0) },
  uFieldWarm: { value: new THREE.Color(1, 0.56, 0.24) }, uFieldCool: { value: new THREE.Color(0.35, 0.85, 1) }, uFieldK: { value: 1 },
  uBeam: { value: new THREE.Color(2.3, 1.9, 1.4) },          // 主光顏色×強度，給霧幕畫光束
};
const PARS = `
  uniform vec4 fogHole; uniform vec4 fogSun; uniform sampler2D uNoise; uniform float uClock;
  vec3 f3FogCol( vec3 d ) { // 霧色：朝主光偏暖偏亮，低處與背光偏冷
    float s = max( dot( d, fogSun.xyz ), 0.0 );
    vec3 c = fogColor * mix( vec3( 1.0 ), mix( vec3( 0.52, 0.66, 0.60 ), vec3( 1.04, 1.05, 1.0 ), smoothstep( -0.25, 0.5, d.y ) ), fogSun.w );
    return c + vec3( 0.58, 0.48, 0.30 ) * ( 0.32 * pow( s, 2.5 ) + 0.46 * pow( s, 9.0 ) ) * fogSun.w;
  }
  #if defined( LAMBERT ) || defined( STANDARD ) || defined( PHONG ) || defined( F3_SUN )
    uniform sampler2D uCookie; uniform vec4 uSunK; uniform vec4 uSunPool;
    uniform sampler2D uField; uniform vec4 uFieldRect; uniform vec3 uFieldWarm; uniform vec3 uFieldCool; uniform float uFieldK; uniform vec3 uBeam;
    float f3Sun( vec3 p ) { // 主光遮罩：沿光的方向投影到地面再查漏光貼圖，樹幹、人物、地面會落在同一塊光斑裡
      vec2 g = p.xz - fogSun.xz * ( p.y / max( fogSun.y, 0.25 ) ); float m = 1.0;
      if ( uSunK.x > 0.0 ) {
        vec2 sway = vec2( sin( uClock * 0.71 + g.y * 0.23 ), cos( uClock * 0.57 + g.x * 0.19 ) ) * 0.13;
        float c = texture2D( uCookie, ( g + sway ) * uSunK.y ).r * uSunK.z, k = uSunK.x * mix( 1.0, mix( 0.42, 1.0, smoothstep( -46.0, 0.0, p.z ) ), uSunK.w );
        m = mix( 1.0, c, k );
      }
      if ( uSunPool.w > 0.0 ) { float R = uSunPool.w * ( 1.0 - p.y * 0.036 ); m *= 1.0 - smoothstep( R * 0.42, R, distance( g, uSunPool.xy ) ); }
      return m;
    }
    float f3SunSoft( vec3 p ) { // 給霧幕用：取漏光貼圖的模糊層，光束邊緣柔和，不會看到圓斑
      vec2 g = p.xz - fogSun.xz * ( p.y / max( fogSun.y, 0.25 ) ); float m = uSunK.x > 0.0 ? mix( 1.0, ( 0.62 * textureLod( uCookie, g * uSunK.y, 3.6 ).r + 0.38 * textureLod( uCookie, g * uSunK.y * 0.41 + 0.17, 2.6 ).r ) * uSunK.z * 1.25, uSunK.x ) : 1.0;
      if ( uSunPool.w > 0.0 ) { float R = uSunPool.w * ( 1.0 - p.y * 0.036 ); m *= 1.0 - smoothstep( R * 0.42, R, distance( g, uSunPool.xy ) ); } return m;
    }
    vec3 f3Field( vec3 p, vec3 n ) { // 烘好的燈光場：r 暖光強度、g 冷光強度、b 燈高、a 水平距離
      vec2 uv = ( p.xz + n.xz * 0.9 - uFieldRect.xy ) * uFieldRect.zw;
      if ( uFieldRect.z <= 0.0 || uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 ) return vec3( 0.0 );
      vec4 f = textureLod( uField, uv, 0.0 ); float dy = f.b - p.y, a2 = f.a * f.a, L2 = a2 + dy * dy + 0.05, L = sqrt( L2 );
      float nl = clamp( n.y * dy / L + length( n.xz ) * f.a / L * 0.66 + 0.14, 0.0, 1.0 ), fl = 1.0 + 0.05 * sin( uClock * 8.3 + p.x * 0.7 ) + 0.035 * sin( uClock * 19.0 + p.z * 0.9 );
      return ( f.r * fl * uFieldWarm + f.g * uFieldCool ) * ( nl * uFieldK / ( L2 + 0.5 ) );
    }
  #endif`;

let installed = false;
export function installLook() {
  if (installed) return; installed = true;
  // 沒打補丁的材質也要拿到同一組 uniform
  THREE.Material.prototype.onBeforeCompile = function (sh) { Object.assign(sh.uniforms, LOOK); };
  const C = THREE.ShaderChunk, sub = (k, a, b) => { if (!C[k].includes(a)) throw new Error('f003 look: ' + k); C[k] = C[k].replace(a, b); };
  // Sprite 的頂點著色器沒有 transformed；補一個中心點，否則命中閃光 Sprite 會編譯失敗而不顯示
  THREE.ShaderLib.sprite.vertexShader = THREE.ShaderLib.sprite.vertexShader.replace('#include <fog_vertex>', 'vec3 transformed = vec3( 0.0 );\n#include <fog_vertex>');
  sub('fog_pars_vertex', 'varying float vFogDepth;', 'varying float vFogDepth;\n varying vec3 vFogWorld;');
  sub('fog_vertex', 'vFogDepth = - mvPosition.z;', `vFogDepth = - mvPosition.z;
    vec4 fogWP = vec4( transformed, 1.0 );
    #ifdef USE_INSTANCING
      fogWP = instanceMatrix * fogWP;
    #endif
    vFogWorld = ( modelMatrix * fogWP ).xyz;`);
  sub('fog_pars_fragment', 'varying float vFogDepth;', 'varying float vFogDepth;\n  varying vec3 vFogWorld;');
  // uniform fogColor 在 chunk 開頭宣告，函式放在最後
  C.fog_pars_fragment = C.fog_pars_fragment.replace(/#endif\s*$/, PARS + '\n#endif');
  C.fog_fragment = `#ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogH = max( vFogWorld.y, 0.0 );
      // 霧堤：一次取樣拿到兩階雜訊，隨風緩慢移動
      vec4 fogN = texture2D( uNoise, vFogWorld.xz * 0.0052 + fogH * vec2( 0.012, 0.017 ) + uClock * vec2( 0.0006, 0.0017 ) );
      float fogLayer = mix( 0.36, 0.84, exp( - fogH * 0.09 ) ) * ( 0.70 + 0.56 * ( 0.66 * fogN.r + 0.34 * fogN.g ) );
      // 劍氣撥霧：扣掉視線穿過撥開圓柱的那一段（邊緣以雜訊撕碎）
      float fogD = vFogDepth;
      if ( fogHole.w > 0.001 ) {
        vec2 fro = cameraPosition.xz, frd = vFogWorld.xz - fro; float fL = length( frd );
        if ( fL > 0.01 ) {
          frd /= fL; vec2 foc = fro - fogHole.xy;
          float fr = fogHole.z * ( 0.78 + 0.44 * textureLod( uNoise, vFogWorld.xz * 0.032 + fogH * 0.05, 0.0 ).g );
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
      gl_FragColor.rgb = mix( gl_FragColor.rgb, f3FogCol( normalize( vFogWorld - cameraPosition ) ), fogFactor );
    #endif
  #endif`;
  sub('lights_fragment_begin', 'getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
		#ifdef USE_FOG
		directLight.color *= f3Sun( vFogWorld );
		#endif`);
  sub('lights_fragment_begin', 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', `vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#ifdef USE_FOG
	irradiance += f3Field( vFogWorld, inverseTransformDirection( geometryNormal, viewMatrix ) );
	#endif`);
}
export const fogAdd = (mat) => { mat.defines = { ...(mat.defines || {}), FOG_ADD: '' }; return mat; };

// ------------------------------------------------------------------ 材質補丁
// 場景表面一律用 Lambert：不查環境貼圖與反射表，手機每個像素少十幾次取樣；濕地與金屬的亮面另外處理
const LITE_KEYS = ['name', 'map', 'normalMap', 'normalScale', 'color', 'alphaMap', 'alphaTest', 'alphaToCoverage', 'side', 'transparent', 'opacity', 'depthWrite', 'depthTest', 'vertexColors', 'emissive', 'emissiveIntensity', 'emissiveMap', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'blending', 'fog', 'toneMapped'];
const noEnv = (sh) => { sh.vertexShader = '#undef USE_ENVMAP\n' + sh.vertexShader; sh.fragmentShader = '#undef USE_ENVMAP\n' + sh.fragmentShader; };
export function patchMat(mat, key, patches = []) {
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, LOOK); for (const p of patches) p(sh, mat); if (mat.isMeshLambertMaterial) noEnv(sh); };
  mat.customProgramCacheKey = () => key; if (mat.transparent && mat.side === THREE.DoubleSide) mat.forceSinglePass = true; return mat; // 半透明雙面預設會畫兩次，薄片不需要
}
export function lite(params, key = 'lite', patches = []) { const o = {}; for (const k of LITE_KEYS) if (params[k] !== undefined) o[k] = params[k]; return patchMat(new THREE.MeshLambertMaterial(o), key, patches); }

// 去背貼圖的邊緣在縮小取樣時會混到透明黑，除回 alpha 還原葉色
export const unbleed = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb /= max( diffuseColor.a, 0.25 );'); };
export const upLit = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize( vNormal );'); }; // 葉片兩面同光：背面不翻轉法線，否則半數草叢會全黑
// 葉子透光：逆著太陽看時葉面會亮起來（受同一張漏光貼圖遮罩）
export const translucent = (k = 0.6) => (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    #if defined( USE_FOG ) && NUM_DIR_LIGHTS > 0
      { float tl = max( dot( normalize( vFogWorld - cameraPosition ), fogSun.xyz ), 0.0 );
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 1.08, 1.12, 0.62 ) * directionalLights[ 0 ].color * ( f3Sun( vFogWorld ) * ( 0.10 + 0.9 * tl * tl ) * ${(k * 0.318).toFixed(4)} ); }
    #endif`); };

export const PATCH = {
  // 苔蘚與地衣：朝上的面、近地處與背陽側長苔；兩次取樣完成（原本每個像素要算七次 3D 雜訊）
  moss: ({ amount = 1, color = 0x59672f, low = 1.6, streak = 0.55, lichen = 0.3, ground = 1 } = {}) => (sh, mat) => {
    mat.userData.moss = mat.userData.moss || { value: amount };
    sh.uniforms.uMoss = mat.userData.moss; sh.uniforms.uMossCol = { value: new THREE.Color(color) }; sh.uniforms.uMossP = { value: new THREE.Vector4(low, 1 - streak, lichen, ground ? 1 : 0) }; // 數值放 uniform，各種苔面共用同一支著色器
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMWP; varying vec3 vMWN;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 mwp = vec4( transformed, 1.0 ); vec3 mwn = objectNormal;
        #ifdef USE_INSTANCING
          mwp = instanceMatrix * mwp; mwn = mat3( instanceMatrix ) * mwn;
        #endif
        vMWP = ( modelMatrix * mwp ).xyz; vMWN = normalize( mat3( modelMatrix ) * mwn );`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMWP; varying vec3 vMWN; uniform float uMoss; uniform vec3 uMossCol; uniform vec4 uMossP;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec4 mA = texture2D( uNoise, vMWP.xy * vec2( 0.115, 0.095 ) + vMWP.z * vec2( 0.081, 0.033 ) );
        vec4 mB = texture2D( uNoise, vMWP.zy * vec2( 0.31, 0.25 ) + vMWP.x * vec2( 0.21, -0.09 ) );
        float mn = 0.58 * mA.r + 0.42 * mB.g, mf = 0.5 * mB.r + 0.5 * mB.g;
        float mUp = smoothstep( 0.12, 0.7, vMWN.y + ( mn - 0.5 ) * 1.1 );
        float mLow = ( 1.0 - smoothstep( 0.0, uMossP.x, vMWP.y ) ) * smoothstep( 0.32, 0.6, mn );
        float mSide = smoothstep( uMossP.y, uMossP.y * 0.3 + 0.82, mA.a * 0.6 + mB.b * 0.4 ) * smoothstep( -0.3, 0.6, vMWN.z * 0.6 - vMWN.x * 0.4 );
        float mossK = clamp( max( max( mUp, mLow ), mSide ) * uMoss, 0.0, 1.0 );
        float liK = smoothstep( 0.62, 0.8, mA.b * 0.55 + mB.g * 0.45 ) * uMossP.z;
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ) * vec3( 1.5, 1.62, 1.36 ) + 0.03, liK );
        diffuseColor.rgb = mix( diffuseColor.rgb, uMossCol * ( 0.34 + 1.25 * mf * mf ) + diffuseColor.rgb * 0.12, mossK );
        diffuseColor.rgb *= mix( 1.0 - 0.58 * uMossP.w, 1.0, smoothstep( -0.15, 1.0, vMWP.y + ( mn - 0.5 ) * 0.5 ) );`)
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
  // 刀身：高光壓在柔光門檻附近，劍刃會閃但不會整把發白
  steel: () => (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight /= 1.0 + 0.92 * max( max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) ) - 0.62, 0.0 );\n #include <opaque_fragment>'); },
  // 舊木：原貼圖偏紅，取明暗後重新上灰棕色，頂點色才會照原意顯示
  oldwood: () => (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float wl = dot( diffuseColor.rgb, vec3( 0.74, 0.22, 0.04 ) ); diffuseColor.rgb = wl * vec3( 3.05, 2.62, 2.14 ); }'); },
  desat: (k = 0.62) => (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.34, 0.58, 0.08 ) ) ), diffuseColor.rgb, ${k.toFixed(2)} );`); },
  // 讀取 bakeGlow 寫好的頂點暖光
  lamp: () => (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #ifdef USE_FOG
        reflectedLight.indirectDiffuse += diffuseColor.rgb * uFieldWarm * ( vGlow * ( 1.0 + 0.06 * sin( uClock * 7.3 + vFogWorld.y * 1.7 + vFogWorld.x ) ) );
      #endif`);
  },
  // 紅光前搖 Fresnel 邊緣光（Telegraph Rim Flash）＋狀態體表色調＋受擊閃白；平時加一層霧色邊光，讓人物從霧裡浮出來
  char: (U, rim = 0.5) => (sh) => {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform vec3 uTint; uniform float uFlash;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rimF = pow( 1.0 - clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0.0, 1.0 ), 2.2 );
        totalEmissiveRadiance += uRim * rimF * 1.6 + uTint * ( 0.22 + 0.78 * rimF ) + vec3( uFlash );
        #ifdef USE_FOG
          { vec3 rd = normalize( vFogWorld - cameraPosition ); totalEmissiveRadiance += f3FogCol( rd ) * ( diffuseColor.rgb * 0.6 + 0.06 ) * rimF * ${rim.toFixed(2)} * smoothstep( -0.5, 0.6, inverseTransformDirection( normal, viewMatrix ).y + 0.35 ); }
        #endif`);
  },
};
export function charUniforms() { return { uRim: { value: new THREE.Color(0, 0, 0) }, uTint: { value: new THREE.Color(0, 0, 0) }, uFlash: { value: 0 } }; }
export const mossify = (mat, opts = {}) => patchMat(mat, opts.lamp ? 'mossL' : 'moss', [PATCH.moss(opts), ...(opts.lamp ? [PATCH.lamp()] : [])]);

// ------------------------------------------------------------------ 燈：場景裡放 Lamp 節點，真正的點光只有固定幾盞
// Lamp 的用法和 PointLight 一樣（color／intensity／distance／position／visible），但自己不發光，也不會改變著色器的光源數。
const LAMPS = new Set();
export class Lamp extends THREE.Object3D {
  constructor(color = 0xffffff, intensity = 1, distance = 12, decay = 2) { super(); this.isLamp = true; this.color = new THREE.Color(color); this.intensity = intensity; this.distance = distance; this.decay = decay; this.baked = false; this.weight = 1; this.castShadow = false; LAMPS.add(this); }
  dispose() { LAMPS.delete(this); }
}
// 每幀挑出對玩家最有感的幾盞燈，分配給固定的點光；換燈時先淡出再淡入，不會突然跳亮
export function createLightRig(scene, count) {
  const slots = Array.from({ length: count }, () => { const l = new THREE.PointLight(0xffffff, 0, 10, 2); scene.add(l); return { l, lamp: null, k: 0 }; }), best = [], w = new THREE.Vector3();
  const shown = (o) => { for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p === scene) return true; } return false; };
  return { slots, get active() { return slots.filter(s => s.lamp).length; },
    update(at, dt) {
      best.length = 0;
      for (const L of LAMPS) { if (L.baked || !(L.intensity > 0.02)) continue; const e = L.matrixWorld.elements, dx = e[12] - at.x, dy = e[13] - at.y, dz = e[14] - at.z, d2 = dx * dx + dy * dy + dz * dz, far = L.distance + 24; if (d2 > far * far || !shown(L)) continue;
        const s = L.intensity * (L.color.r * 0.3 + L.color.g * 0.6 + L.color.b * 0.1 + 0.05) * L.weight * Math.min(1, L.distance / 12) / (d2 + 6); let i = best.length; if (i >= count && s <= best[i - 1].s) continue; if (i < count) best.push({ L, s }); else i = count - 1, best[i] = { L, s }; for (; i > 0 && best[i - 1].s < best[i].s; i--) { const t = best[i]; best[i] = best[i - 1]; best[i - 1] = t; } }
      for (const S of slots) { const keep = S.lamp && best.some(b => b.L === S.lamp); if (S.lamp && !keep) { S.k -= dt * 7; if (S.k <= 0) { S.lamp = null; S.k = 0; } } else if (keep) S.k = Math.min(1, S.k + dt * 5); }
      for (const b of best) { if (slots.some(S => S.lamp === b.L)) continue; const S = slots.find(s => !s.lamp); if (S) { S.lamp = b.L; S.k = Math.min(1, dt * 5 + 0.2); } }
      for (const S of slots) { const L = S.lamp, l = S.l; if (!L) { l.intensity = 0; continue; } l.position.copy(w.setFromMatrixPosition(L.matrixWorld)); l.color.copy(L.color); l.intensity = L.intensity * S.k; l.distance = L.distance; l.decay = L.decay; }
    } };
}
// 固定燈烘成俯視圖：每個點記下暖光、冷光的總量，以及加權後的燈高與距離；著色時一次取樣就能還原光池與牆上的光斑
export function bakeField(lamps, [x0, z0, x1, z1], res = 192) { // lamps：{ x, y, z, i, cool?, range? }
  const W = res, H = Math.max(16, Math.round(res * (z1 - z0) / (x1 - x0))), n = W * H, warm = new Float32Array(n), cool = new Float32Array(n), hh = new Float32Array(n), dd = new Float32Array(n), sw = new Float32Array(n), sx = (x1 - x0) / W, sz = (z1 - z0) / H;
  for (const L of lamps) { const R = L.range ?? 14, a = Math.max(0, Math.floor((L.x - R - x0) / sx)), b = Math.min(W - 1, Math.ceil((L.x + R - x0) / sx)), c = Math.max(0, Math.floor((L.z - R - z0) / sz)), d = Math.min(H - 1, Math.ceil((L.z + R - z0) / sz));
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const dx = x0 + (i + 0.5) * sx - L.x, dz = z0 + (j + 0.5) * sz - L.z, q = Math.hypot(dx, dz); if (q >= R) continue; const u = 1 - Math.pow(q / R, 4), v = L.i / (q * q + 0.5) * u * u, k = j * W + i; if (L.cool) cool[k] += v; else warm[k] += v; hh[k] += v * L.y; dd[k] += v * q; sw[k] += v; } }
  const out = new Uint16Array(n * 4), F = THREE.DataUtils.toHalfFloat; let my = 0, mw = 0; for (let k = 0; k < n; k++) { my += hh[k]; mw += sw[k]; } my = mw ? my / mw : 2;
  for (let k = 0; k < n; k++) { const s = sw[k], a = s > 1e-5 ? dd[k] / s : 14, q = a * a + 0.5; out[k * 4] = F(warm[k] * q); out[k * 4 + 1] = F(cool[k] * q); out[k * 4 + 2] = F(s > 1e-5 ? hh[k] / s : my); out[k * 4 + 3] = F(a); } // 存「強度」而不是照度，燈的正下方才不會出現尖峰
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { tex: t, rect: new THREE.Vector4(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)) };
}
// 高處的燈籠與窗戶：把暖光寫進附近木廊、樹皮與屋瓦的頂點，燈一多也不增加繪製成本
export function bakeGlow(meshes, sources, range = 7) { // sources：[x, y, z, 強度]
  const cell = new Map(), key = (x, z) => Math.floor(x / range) * 73856 + Math.floor(z / range); for (const S of sources) { const k = key(S[0], S[2]); (cell.get(k) || cell.set(k, []).get(k)).push(S); }
  for (const m of meshes) { if (!m) continue; const g = m.geometry, p = g.attributes.position.array, n = g.attributes.normal.array, c = p.length / 3, out = new Float32Array(c);
    for (let i = 0; i < c; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; let e = 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = cell.get(key(x + a * range, z + b * range)); if (!L) continue; for (const S of L) { const dx = S[0] - x, dy = S[1] - y, dz = S[2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > range * range) continue; const d = Math.sqrt(d2) + 1e-3, w = 1 - d / range; e += S[3] * w * w * (0.3 + 0.7 * Math.max(0, (dx * n[i * 3] + dy * n[i * 3 + 1] + dz * n[i * 3 + 2]) / d)) / (d2 + 0.7); } }
      out[i] = Math.min(6, e); }
    g.setAttribute('aGlow', new THREE.BufferAttribute(out, 1)); }
}
export function useField(f, { warm = 0xffb87a, cool = 0x8fe6ff, ox = 0, oz = 0 } = {}) { // ox／oz：這一區在世界中的位移
  LOOK.uField.value = f ? f.tex : EMPTY_FIELD; if (f) LOOK.uFieldRect.value.set(f.rect.x + ox, f.rect.y + oz, f.rect.z, f.rect.w); else LOOK.uFieldRect.value.set(0, 0, 0, 0);
  LOOK.uFieldWarm.value.set(warm); LOOK.uFieldCool.value.set(cool);
}
