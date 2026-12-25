// SAO 100 Floors — Floor 003：手機用的輕量後製（MIT）
// 場景畫進 HDR＋MSAA 畫布 → 四分之一尺寸取亮部 → 逐級縮小成柔光 → 從主光方向拉出體積光束 → 一次合成（銳化、泛光、光束、膠片曲線、調色、暗角、抖色）。
// 不讀深度，讓手機的磚塊式 GPU 不必把深度寫回記憶體。電腦高畫質仍用第一層的共用光影管線（S05）。
// 膠片曲線、S 曲線與暗部提亮沿用 S05（docs/demos/floor-001/aincrad-lighting.js，MIT），兩種畫質的色調才會一致。
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
export function createPhonePipeline(renderer, camera, { sunDir } = {}) {
  if (!renderer.capabilities.isWebGL2 || !(renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float'))) return null;
  const maxS = Math.min(renderer.capabilities.maxSamples || 0, 4), rt = (depth, samples = 0) => { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); t.texture.generateMipmaps = false; return t; };
  let main = rt(true, maxS); const q = rt(false), e = rt(false), s = rt(false), r1 = rt(false), r2 = rt(false);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), geo = new THREE.PlaneGeometry(2, 2);
  const pass = (fragmentShader, uniforms) => { const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false }); m.onBeforeCompile = () => { }; const o = new THREE.Mesh(geo, m); o.frustumCulled = false; const sc = new THREE.Scene(); sc.add(o); sc.matrixAutoUpdate = false; return { sc, u: uniforms, m }; };
  const T = (v) => ({ value: v }), uSun = T(new THREE.Vector3(0.5, 1.2, 0)); // xy 主光在畫面上的位置、z 強度
  // 亮部：保留超過門檻的顏色；alpha 記「天光」亮度，給光束用
  const pBright = pass(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 uT; uniform float uTh;
    void main() { vec3 a = vec3( 0.0 ); float l = 0.0;
      for ( int i = 0; i < 4; i ++ ) { vec3 c = min( texture2D( tA, vUv + uT * ( vec2( float( i & 1 ), float( i >> 1 ) ) * 2.0 - 1.0 ) ).rgb, vec3( 3.4 ) ); float m = max( c.r, max( c.g, c.b ) ); a += c * ( max( m - uTh, 0.0 ) / ( m + 0.4 ) ); l += dot( c, vec3( 0.3, 0.6, 0.1 ) ); }
      l *= 0.25; gl_FragColor = vec4( a * 0.25, smoothstep( 0.24, 1.05, l ) * l ); }`, { tA: T(null), uT: T(new THREE.Vector2()), uTh: T(0.95) });
  const pDown = pass(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 uT;
    void main() { vec4 c = texture2D( tA, vUv ) * 4.0; c += texture2D( tA, vUv + uT ) + texture2D( tA, vUv - uT ) + texture2D( tA, vUv + vec2( uT.x, - uT.y ) ) + texture2D( tA, vUv + vec2( - uT.x, uT.y ) ); gl_FragColor = c * 0.125; }`, { tA: T(null), uT: T(new THREE.Vector2()) });
  // 體積光束：兩次放射狀模糊，第二次把第一次的間隔補平
  const pRay = pass(`varying vec2 vUv; uniform sampler2D tA; uniform vec3 uSun; uniform float uLen; uniform float uFirst;
    void main() { vec2 d = ( uSun.xy - vUv ) * uLen; float n = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), a = 0.0, w = 0.0;
      for ( int i = 0; i < 8; i ++ ) { float t = ( float( i ) + n ) / 8.0; vec2 p = vUv + d * t; float k = ( 1.0 - 0.72 * t ) * step( abs( p.x - 0.5 ), 0.5 ) * step( p.y, 1.0 ); vec4 c = texture2D( tA, p ); a += ( uFirst > 0.5 ? c.a : c.r ) * k; w += k; }
      gl_FragColor = vec4( w > 0.0 ? a / w : 0.0 ); }`, { tA: T(null), uSun, uLen: T(0.4), uFirst: T(1) });
  const C = { tA: T(null), tQ: T(e.texture), tS: T(s.texture), tR: T(r2.texture), uT: T(new THREE.Vector2()), uTS: T(new THREE.Vector2()), uSun, uK: T(new THREE.Vector4(0.55, 0.4, 0.5, 1.12)), uWarn: T(0), uGrade: T(new THREE.Vector4(1, 1, 1, 0)), uClock: T(0) };
  const pMix = pass(`varying vec2 vUv; uniform sampler2D tA; uniform sampler2D tQ; uniform sampler2D tS; uniform sampler2D tR; uniform vec2 uT; uniform vec2 uTS; uniform vec3 uSun; uniform vec4 uK; uniform float uWarn; uniform vec4 uGrade; uniform float uClock;
    vec3 film( vec3 x ) { return clamp( ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ), 0.0, 1.0 ); }
    void main() {
      vec3 c = texture2D( tA, vUv ).rgb;
      if ( uK.y > 0.0 ) { vec3 b = ( texture2D( tA, vUv + vec2( uT.x, 0.0 ) ).rgb + texture2D( tA, vUv - vec2( uT.x, 0.0 ) ).rgb + texture2D( tA, vUv + vec2( 0.0, uT.y ) ).rgb + texture2D( tA, vUv - vec2( 0.0, uT.y ) ).rgb ) * 0.25; c = max( c + clamp( c - b, - 0.22 * c - 0.004, 0.22 * c + 0.004 ) * uK.y, vec3( 0.0 ) ); }
      vec3 g = texture2D( tQ, vUv ).rgb * 0.62 + ( texture2D( tS, vUv + uTS ).rgb + texture2D( tS, vUv - uTS ).rgb + texture2D( tS, vUv + vec2( uTS.x, - uTS.y ) ).rgb + texture2D( tS, vUv + vec2( - uTS.x, uTS.y ) ).rgb ) * 0.24;
      c += g * uK.x;
      if ( uSun.z > 0.0 ) c += vec3( 1.0, 0.90, 0.70 ) * ( texture2D( tR, vUv ).r * uSun.z * uK.z );
      c = film( c * uK.w );
      c = pow( c, vec3( 0.454545 ) );
      c = mix( c, c * c * ( 3.0 - 2.0 * c ), 0.26 );                       // S 曲線
      float l = dot( c, vec3( 0.3, 0.59, 0.11 ) );
      c = mix( vec3( l ), c, 1.08 );                                        // 飽和度
      c += mix( vec3( 0.006, 0.020, 0.022 ), vec3( 0.040, 0.008, 0.012 ), uWarn ) * ( 1.0 - c ); // 暗部偏青
      c *= mix( vec3( 0.965, 1.0, 1.0 ), vec3( 1.012, 1.0, 0.972 ), smoothstep( 0.22, 0.78, l ) ) * uGrade.rgb; // 亮部微暖
      c *= mix( vec3( 1.0 ), vec3( 1.05, 0.93, 0.91 ), uWarn );
      vec2 v = ( vUv - 0.5 ) * vec2( 1.0, 0.86 ); c *= 1.03 - ( 0.62 + uGrade.a ) * dot( v, v );
      c += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy + uClock * 5.588, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 255.0; // 抖色，消掉濃霧的色階
      gl_FragColor = vec4( clamp( c, 0.0, 1.0 ), 1.0 );
    }`, C);
  const size = new THREE.Vector2(), sun = new THREE.Vector3(), fw = new THREE.Vector3(), v4 = new THREE.Vector4(); let rays = true, bloom = true, last = 0;
  const run = (p, target) => { renderer.setRenderTarget(target); renderer.render(p.sc, cam); };
  function resize() {
    renderer.getDrawingBufferSize(size); const w = Math.max(4, size.x | 0), h = Math.max(4, size.y | 0); if (main.width === w && main.height === h) return;
    const d = (k) => [Math.max(2, Math.ceil(w / k)), Math.max(2, Math.ceil(h / k))]; main.setSize(w, h); q.setSize(...d(4)); e.setSize(...d(8)); s.setSize(...d(16)); r1.setSize(...d(8)); r2.setSize(...d(8));
  }
  const api = {
    get rays() { return rays; }, get samples() { return main.samples; }, uniforms: C, uSun, strength: 1, targets: { main, q, e, s, r1, r2 },
    configure({ samples = maxS, ray = true, glow = true, sharpen = 0.4 } = {}) { samples = Math.min(samples, maxS); if (main.samples !== samples) { main.dispose(); main = rt(true, samples); api.targets.main = main; } rays = ray; bloom = glow; C.uK.value.y = sharpen; },
    setMood(m) { api.warn = m === 'warning' ? 1 : 0; },
    render(scene) {
      resize(); const tone = renderer.toneMapping, sh = renderer.shadowMap.autoUpdate; renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(main); renderer.render(scene, camera); renderer.shadowMap.autoUpdate = false;
      const W = main.width, H = main.height; let k = 0;
      if (rays && sunDir && api.strength > 0.01) { sun.copy(sunDir()); camera.getWorldDirection(fw); const f = fw.dot(sun); k = api.strength * Math.min(1, Math.max(0, (f + 0.05) / 0.55)); if (k > 0.01) { sun.multiplyScalar(500).add(camera.position).project(camera); uSun.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5, k); } else k = 0; } if (!k) uSun.value.z = 0;
      if (bloom || k) { pBright.u.tA.value = main.texture; pBright.u.uT.value.set(1 / W, 1 / H); run(pBright, q); pDown.u.tA.value = q.texture; pDown.u.uT.value.set(1 / q.width, 1 / q.height); run(pDown, e); pDown.u.tA.value = e.texture; pDown.u.uT.value.set(1 / e.width, 1 / e.height); run(pDown, s); }
      if (k) { pRay.u.tA.value = e.texture; pRay.u.uLen.value = 0.42; pRay.u.uFirst.value = 1; run(pRay, r1); pRay.u.tA.value = r1.texture; pRay.u.uLen.value = 0.42 / 8; pRay.u.uFirst.value = 0; run(pRay, r2); }
      const t = performance.now(); C.uWarn.value += ((api.warn || 0) - C.uWarn.value) * Math.min(1, (t - last) / 600); last = t; C.uClock.value = (t * 0.06 | 0) % 64;
      C.tA.value = main.texture; C.uT.value.set(1 / W, 1 / H); C.uTS.value.set(0.75 / s.width, 0.75 / s.height); run(pMix, null);
      renderer.setRenderTarget(null); renderer.toneMapping = tone; renderer.shadowMap.autoUpdate = sh;
    },
    dispose() { for (const t of [main, q, e, s, r1, r2]) t.dispose(); },
  };
  // 自我檢查：少數手機的半精度＋MSAA 畫布解析會失敗（整片黑）。用一張小畫布試畫、非同步讀回，不擋住開場；不對就退回直接繪製
  api.selfTest = async () => { const t = rt(true, maxS), probe = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), px = new Uint8Array(4), copy = pass('varying vec2 vUv; uniform sampler2D tA; void main() { gl_FragColor = texture2D( tA, vUv ) * vec4( 0.5, 0.25, 1.0, 1.0 ); }', { tA: T(null) }), fill = pass('void main() { gl_FragColor = vec4( 1.0 ); }', {});
    try { t.setSize(16, 16); copy.u.tA.value = t.texture; const tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; run(fill, t); run(copy, probe); renderer.setRenderTarget(null); renderer.toneMapping = tone; await renderer.readRenderTargetPixelsAsync(probe, 1, 1, 1, 1, px); return Math.abs(px[0] - 128) < 12 && Math.abs(px[1] - 64) < 12 && px[2] > 240; }
    catch { return false; } finally { t.dispose(); probe.dispose(); copy.m.dispose(); fill.m.dispose(); } };
  return api;
}
