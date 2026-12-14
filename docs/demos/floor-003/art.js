// SAO 100 Floors — Floor 003 art module (MIT)
// 依 floors/floor-003/assets 概念插圖精緻化：有機樹幹／板根／苔蘚著色、林冠葉片卡、懸垂苔、
// 茲姆福特樹屋城（拱窗、陽台、吊橋、燈籠、石砌台地）、指標鈴、原創劍士、精靈騎士、灌木蜘蛛、
// 邪惡樹人・涅里烏斯、枯根之廳（拱廊＋鉚釘鐵柱）。
// 使用的 three.js 擴充：ImprovedNoise、BufferGeometryUtils、RGBELoader、GLTFLoader＋MeshoptDecoder，
// 以及自訂 ShaderChunk（高度霧＋霧堤雜訊）與 onBeforeCompile（苔蘚、風吹）。
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const PERLIN = new ImprovedNoise();
let seed = 7331; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const uTime = { value: 0 };

// ------------------------------------------------------------------ height fog (ShaderChunk patch)
let fogPatched = false;
export function installHeightFog() {
  if (fogPatched) return; fogPatched = true;
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\n varying vec3 vFogWorld;');
  C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', `vFogDepth = - mvPosition.z;
    vec4 fogWP = vec4( transformed, 1.0 );
    #ifdef USE_INSTANCING
      fogWP = instanceMatrix * fogWP;
    #endif
    vFogWorld = ( modelMatrix * fogWP ).xyz;`);
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', `varying float vFogDepth;
  varying vec3 vFogWorld;
  float fogHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
  float fogNoise( vec3 x ) { vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( mix( fogHash( i ), fogHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( fogHash( i + vec3( 0, 1, 0 ) ), fogHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
                mix( mix( fogHash( i + vec3( 0, 0, 1 ) ), fogHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( fogHash( i + vec3( 0, 1, 1 ) ), fogHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`);
  C.fog_fragment = `#ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogH = max( vFogWorld.y, 0.0 );
      float fogBank = 0.8 + 0.36 * fogNoise( vFogWorld * vec3( 0.035, 0.12, 0.035 ) );
      float fogLayer = mix( 0.38, 0.82, exp( - fogH * 0.09 ) ) * fogBank;
      float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth * fogLayer );
    #else
      float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
    #endif
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
  #endif`;
}

// ------------------------------------------------------------------ shader helpers
const NOISE_GLSL = `
  float mHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
  float mNoise( vec3 x ) { vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( mix( mHash( i ), mHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( mHash( i + vec3( 0, 1, 0 ) ), mHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
                mix( mix( mHash( i + vec3( 0, 0, 1 ) ), mHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( mHash( i + vec3( 0, 1, 1 ) ), mHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
  float mFbm( vec3 p ) { return 0.55 * mNoise( p ) + 0.3 * mNoise( p * 2.1 ) + 0.15 * mNoise( p * 4.3 ); }`;
// Moss on upward faces, damp streaks on one side and near the ground (概念圖：樹幹上的苔與地衣)
export function mossify(mat, { amount = 1, color = 0x5b7a37, low = 1.6, streak = 0.55, key = 'm' } = {}) {
  mat.userData.moss = { value: amount };
  mat.onBeforeCompile = (sh) => {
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
        vec3 mossC = uMossCol * ( 0.62 + 0.75 * mFbm( vMWP * 4.0 ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, mossC, mossK );`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 1.0, mossK );');
  };
  mat.customProgramCacheKey = () => 'moss_' + key;
  return mat;
}
// Wind sway for foliage, ferns and moss strands
export function windify(mat, { strength = 0.25, key = 'w' } = {}) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev && prev.call(mat, sh, r);
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 wbase = vec3( 0.0 );
        #ifdef USE_INSTANCING
          wbase = instanceMatrix[3].xyz;
        #endif
        float wk = max( position.y, 0.0 ) * ${strength.toFixed(3)};
        transformed.x += sin( uTime * 1.3 + wbase.x * 0.21 + wbase.z * 0.13 + position.y * 0.6 ) * wk;
        transformed.z += cos( uTime * 1.07 + wbase.z * 0.19 + position.y * 0.5 ) * wk * 0.6;`);
  };
  mat.customProgramCacheKey = () => 'wind_' + key;
  return mat;
}

// ------------------------------------------------------------------ canvas textures
function canvas(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d', { willReadFrequently: true }), w, h); return c; }
function tex(c, rep = [1, 1], srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function normalFromHeight(hc, strength = 2.5) {
  const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  return canvas(w, h, (g) => {
    const img = g.createImageData(w, h), d = img.data, H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
}
function barkTextures(tone = [118, 100, 84]) {
  const W = 256, Hh = 512;
  const hgt = canvas(W, Hh, (g) => {
    const img = g.createImageData(W, Hh), d = img.data;
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const u = x / W, v = y / Hh;
      const warp = PERLIN.noise(Math.cos(u * 6.283) * 2, Math.sin(u * 6.283) * 2, v * 6) * 0.08;
      const ridge = Math.abs(Math.sin((u + warp) * 6.283 * 7 + PERLIN.noise(u * 9, v * 3, 1.7) * 2.2));
      const plates = 0.5 + 0.5 * PERLIN.noise(Math.cos(u * 6.283) * 3, Math.sin(u * 6.283) * 3, v * 14);
      const hv = Math.pow(ridge, 0.55) * 0.75 + plates * 0.25, i = (y * W + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = hv * 255; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  const col = canvas(W, Hh, (g) => {
    const s = hgt.getContext('2d').getImageData(0, 0, W, Hh).data, img = g.createImageData(W, Hh), d = img.data;
    for (let i = 0; i < W * Hh; i++) {
      const h = s[i * 4] / 255, x = i % W, y = (i / W) | 0, n = PERLIN.noise(x * 0.05, y * 0.02, 3.3) * 0.5 + 0.5;
      const k = 0.35 + h * 0.75, lic = PERLIN.noise(x * 0.09, y * 0.05, 8.1) > 0.33 ? 1 : 0;
      d[i * 4] = tone[0] * k * (0.85 + n * 0.3) * (lic ? 1.15 : 1); d[i * 4 + 1] = tone[1] * k * (0.85 + n * 0.3) * (lic ? 1.28 : 1); d[i * 4 + 2] = tone[2] * k * (0.85 + n * 0.25) * (lic ? 1.1 : 1); d[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  return { map: tex(col, [2, 3]), normalMap: tex(normalFromHeight(hgt, 3.2), [2, 3], false) };
}
const leafCanvas = (hue = 0) => canvas(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 520; i++) {
    const r = Math.hypot(rnd() - 0.5, rnd() - 0.5); const a = rnd() * 6.283, rr = Math.sqrt(rnd()) * 118;
    const x = w / 2 + Math.cos(a) * rr, y = h / 2 + Math.sin(a) * rr * 0.86;
    const L = 30 + rnd() * 26 + r * 8, gC = 95 + rnd() * 70;
    g.fillStyle = `hsl(${92 + hue + rnd() * 30},${30 + rnd() * 25}%,${L * 0.5 + 8}%)`;
    g.save(); g.translate(x, y); g.rotate(rnd() * 6.283); g.beginPath(); g.ellipse(0, 0, 4 + rnd() * 5, 2 + rnd() * 2.5, 0, 0, 6.283); g.fill(); g.restore();
    if (gC < 0) g.fill();
  }
});
const strandCanvas = () => canvas(64, 256, (g, w, h) => {
  for (let i = 0; i < 46; i++) { const x = 6 + rnd() * (w - 12), len = h * (0.35 + rnd() * 0.65); g.strokeStyle = `rgba(${110 + rnd() * 40},${128 + rnd() * 40},${82 + rnd() * 30},${0.6 + rnd() * 0.4})`; g.lineWidth = 1 + rnd() * 2.2; g.beginPath(); g.moveTo(x, 0); let cx = x; for (let y = 0; y < len; y += 8) { cx += (rnd() - 0.5) * 3; g.lineTo(cx, y); } g.stroke(); }
});
const fernCanvas = () => canvas(128, 256, (g, w, h) => {
  g.strokeStyle = '#3f5b2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, h); g.quadraticCurveTo(w / 2 + 6, h / 2, w / 2 - 4, 6); g.stroke();
  for (let y = 14; y < h - 10; y += 7) { const k = Math.sin((y / h) * Math.PI) * (0.6 + 0.4 * (1 - y / h)); const L = 54 * k; for (const s of [-1, 1]) { g.fillStyle = `hsl(${95 + rnd() * 18},${38 + rnd() * 14}%,${24 + rnd() * 12}%)`; g.beginPath(); g.ellipse(w / 2 + s * L / 2, y, L / 2, 3.2, s * 0.35, 0, 6.283); g.fill(); } }
});
const groundCanvas = () => canvas(512, 512, (g, w, h) => {
  g.fillStyle = '#3d4a2f'; g.fillRect(0, 0, w, h);
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = PERLIN.noise(x * 0.02, y * 0.02, 0.5) * 0.5 + PERLIN.noise(x * 0.08, y * 0.08, 2) * 0.3; const i = (y * w + x) * 4; d[i] = 58 + n * 30; d[i + 1] = 62 + n * 30; d[i + 2] = 42 + n * 18; }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 6500; i++) { const r = rnd(); g.fillStyle = r < 0.4 ? `rgba(${92 + rnd() * 36},${74 + rnd() * 24},${48 + rnd() * 16},0.6)` : r < 0.75 ? `rgba(${60 + rnd() * 30},${88 + rnd() * 40},${42 + rnd() * 20},0.6)` : `rgba(${28 + rnd() * 20},${30 + rnd() * 18},${22 + rnd() * 12},0.55)`; g.save(); g.translate(rnd() * w, rnd() * h); g.rotate(rnd() * 6.3); g.beginPath(); g.ellipse(0, 0, 2 + rnd() * 6, 1 + rnd() * 3, 0, 0, 6.283); g.fill(); g.restore(); }
});
const dirtCanvas = () => canvas(256, 512, (g, w, h) => {
  const img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, e = Math.min(u, 1 - u) * 2; const n = PERLIN.noise(x * 0.04, y * 0.04, 4) * 0.5 + 0.5; const i = (y * w + x) * 4; d[i] = 96 + n * 40; d[i + 1] = 82 + n * 30; d[i + 2] = 64 + n * 22; d[i + 3] = 255 * Math.min(1, Math.max(0, (e - 0.08 + (n - 0.5) * 0.5) * 3.2)); }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${120 + rnd() * 40},${110 + rnd() * 30},${95 + rnd() * 25},0.85)`; g.beginPath(); g.arc(w * (0.2 + rnd() * 0.6), rnd() * h, 1 + rnd() * 3, 0, 6.283); g.fill(); }
});
const softDot = () => canvas(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
const shaftCanvas = () => canvas(8, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#000'); gr.addColorStop(0.25, '#888'); gr.addColorStop(0.85, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const patinaCanvas = () => canvas(128, 128, (g, w, h) => {
  const img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = PERLIN.noise(x * 0.07, y * 0.07, 9) * 0.5 + 0.5; const p = n > 0.55 ? (n - 0.55) * 2.2 : 0; const i = (y * w + x) * 4; d[i] = lerp(150, 90, p) * (0.8 + n * 0.3); d[i + 1] = lerp(112, 140, p) * (0.8 + n * 0.3); d[i + 2] = lerp(62, 112, p) * (0.8 + n * 0.3); d[i + 3] = 255; }
  g.putImageData(img, 0, 0);
});

// ------------------------------------------------------------------ organic geometry
// A tube along a curve with radius(t, angle) — used for trunks, roots, branches, limbs and claws.
export function organicTube(points, radius, { radial = 10, seg = 18, bump = 0.12, freq = 0.9, sd = 0, uRep = 1, cap = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const fr = curve.computeFrenetFrames(seg, false), len = curve.getLength();
  const pos = [], nrm = [], uv = [], idx = [], p = new THREE.Vector3(), dir = new THREE.Vector3();
  const rf = typeof radius === 'function' ? radius : () => radius;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg; curve.getPointAt(t, p); const N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      dir.set(0, 0, 0).addScaledVector(N, ca).addScaledVector(B, sa);
      const r0 = rf(t, a); const n = PERLIN.noise(ca * 1.4 + sd, sa * 1.4 + sd * 0.7, t * len * freq * 0.35 + sd * 3.1);
      const r = r0 * (1 + n * bump * 2);
      pos.push(p.x + dir.x * r, p.y + dir.y * r, p.z + dir.z * r); nrm.push(dir.x, dir.y, dir.z);
      uv.push((j / radial) * uRep, (t * len) / Math.max(0.6, r0 * 6.283) * uRep);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const merge = (list) => mergeGeometries(list.map(g => { const x = g.index ? g : g; if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2)); return x; }), false);
// twisted bundle of roots between two points (treant limbs, iron-pillar roots)
function rootBundle(a, b, { count = 5, spread = 0.35, thick = 0.16, twist = 1.4, sd = 0, seg = 14, taper = 0.75 } = {}) {
  const axis = b.clone().sub(a), L = axis.length(); axis.normalize();
  const side = Math.abs(axis.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(axis, side).normalize(), w = new THREE.Vector3().crossVectors(axis, u).normalize();
  const out = [];
  for (let k = 0; k < count; k++) {
    const ph = (k / count) * 6.283 + sd, pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, ang = ph + t * twist * 6.283 / 2, s = spread * (0.75 + 0.25 * Math.sin(t * 3.1 + k)) * (1 - t * 0.25);
      pts.push(a.clone().addScaledVector(axis, L * t).addScaledVector(u, Math.cos(ang) * s).addScaledVector(w, Math.sin(ang) * s));
    }
    const th = thick * (0.7 + 0.5 * ((k * 0.37 + sd) % 1));
    out.push(organicTube(pts, (t) => th * (1 - t * (1 - taper)), { radial: 7, seg, bump: 0.18, sd: sd + k * 1.7 }));
  }
  return merge(out);
}
function branchFan(base, dir, len, depth, thick, sd, out, tips) {
  const pts = [base.clone()]; const d = dir.clone().normalize();
  for (let i = 1; i <= 4; i++) { const t = i / 4; d.x += (PERLIN.noise(sd + i, 1.3, 0) * 0.5); d.z += PERLIN.noise(sd, i * 1.7, 2) * 0.5; d.y += 0.08; d.normalize(); pts.push(pts[i - 1].clone().addScaledVector(d, len / 4)); }
  out.push(organicTube(pts, (t) => thick * (1 - t * 0.78), { radial: depth > 1 ? 8 : 6, seg: 10, bump: 0.15, sd }));
  const tip = pts[4];
  if (depth > 1) for (let k = 0; k < 2; k++) { const nd = d.clone().add(V((rnd() - 0.5) * 1.6, 0.25 + rnd() * 0.4, (rnd() - 0.5) * 1.6)); branchFan(pts[2 + k].clone(), nd, len * 0.55, depth - 1, thick * 0.45, sd + k * 3.3 + 1, out, tips); }
  else tips.push(tip);
}

// forest tree variant: trunk with root flare + roots + branches; returns geometry and leaf-tip points
function forestTreeVariant(sd, H) {
  const parts = [], tips = [];
  const trunkPts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; trunkPts.push(V(PERLIN.noise(sd, t * 2, 0) * 1.2 * t, -0.6 + t * H, PERLIN.noise(t * 2, sd, 1) * 1.2 * t)); }
  const R = 0.85 + rnd() * 0.35;
  parts.push(organicTube(trunkPts, (t) => R * (1 - t * 0.62) + R * 1.3 * Math.exp(-t * 18), { radial: 12, seg: 26, bump: 0.13, sd, freq: 1.2, uRep: 2 }));
  const nR = 5 + Math.floor(rnd() * 3);
  for (let k = 0; k < nR; k++) {
    const a = (k / nR) * 6.283 + rnd() * 0.5, reach = 2.4 + rnd() * 2.2;
    const pts = [V(Math.cos(a) * R * 0.5, 1.6, Math.sin(a) * R * 0.5), V(Math.cos(a) * R * 1.3, 0.7, Math.sin(a) * R * 1.3), V(Math.cos(a + 0.15) * reach * 0.65, 0.12, Math.sin(a + 0.15) * reach * 0.65), V(Math.cos(a + 0.25) * reach, -0.35, Math.sin(a + 0.25) * reach)];
    parts.push(organicTube(pts, (t) => R * 0.45 * (1 - t * 0.85) + 0.05, { radial: 8, seg: 10, bump: 0.18, sd: sd + k }));
  }
  const nB = 4 + Math.floor(rnd() * 2);
  for (let k = 0; k < nB; k++) {
    const t = 0.48 + (k / nB) * 0.42, a = k * 2.4 + rnd(), base = V(PERLIN.noise(sd, t * 2, 0) * 1.2 * t, -0.6 + t * H, PERLIN.noise(t * 2, sd, 1) * 1.2 * t);
    branchFan(base, V(Math.cos(a), 0.55 + rnd() * 0.4, Math.sin(a)), 6 + rnd() * 4, 2, R * 0.42, sd + k * 5.1, parts, tips);
  }
  tips.push(trunkPts[6].clone().add(V(0, 1, 0)));
  return { geo: merge(parts), tips };
}

// data: URLs are decoded in-page (no fetch), so single-file builds work too
function bufferFrom(url) {
  if (url.startsWith('data:')) { const b = atob(url.slice(url.indexOf(',') + 1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return Promise.resolve(u.buffer); }
  return fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
}
// ------------------------------------------------------------------ HDR environment (RGBELoader)
export function loadHdrEnvironment(renderer, scene, url, intensity = 0.55) {
  return bufferFrom(url).then((buf) => {
    const d = new RGBELoader().parse(buf);
    const hdr = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type);
    Object.assign(hdr, { colorSpace: THREE.LinearSRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, flipY: true, mapping: THREE.EquirectangularReflectionMapping }); hdr.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(hdr).texture; scene.environmentIntensity = intensity; hdr.dispose(); pm.dispose(); return true;
  }).catch(() => false);
}

// ------------------------------------------------------------------ chunked instancing (per-chunk frustum culling incl. shadow pass)
function chunkedInstances(parent, geo, mat, mats, { chunk = 70, cast = true, receive = true } = {}) {
  const buckets = new Map();
  for (const m of mats) { const e = m.elements, k = `${Math.floor(e[12] / chunk)},${Math.floor(e[14] / chunk)}`; (buckets.get(k) || buckets.set(k, []).get(k)).push(m); }
  const meshes = [];
  for (const list of buckets.values()) { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = cast; im.receiveShadow = receive; im.computeBoundingSphere(); parent.add(im); meshes.push(im); }
  return meshes;
}

// ================================================================== FOREST + ZUMFUT
export function buildForest({ forest, pbr, pathX, CLEARING, addCollider, mobile }) {
  installHeightFog();
  const updaters = [];
  const bark = barkTextures([126, 106, 88]);
  const barkDark = barkTextures([92, 80, 70]);
  const M = {
    bark: mossify(new THREE.MeshStandardMaterial({ ...bark, roughness: 0.93, normalScale: new THREE.Vector2(1.4, 1.4) }), { amount: 1, key: 'bark' }),
    baobab: mossify(new THREE.MeshStandardMaterial({ map: bark.map.clone(), normalMap: bark.normalMap.clone(), color: 0xd8c0aa, roughness: 0.9, normalScale: new THREE.Vector2(1.6, 1.6) }), { amount: 0.75, low: 4.5, key: 'baobab' }),
    root: mossify(new THREE.MeshStandardMaterial({ ...barkDark, roughness: 0.95 }), { amount: 1.2, low: 2.2, key: 'root' }),
    leaf: windify(new THREE.MeshStandardMaterial({ map: tex(leafCanvas()), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, color: 0xc4d1b0 }), { strength: 0.05, key: 'leaf' }),
    strand: windify(new THREE.MeshStandardMaterial({ map: tex(strandCanvas()), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1 }), { strength: -0.12, key: 'strand' }),
    fern: windify(new THREE.MeshStandardMaterial({ map: tex(fernCanvas()), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }), { strength: 0.16, key: 'fern' }),
    ground: new THREE.MeshStandardMaterial({ map: tex(groundCanvas(), [170, 140]), roughness: 0.97 }),
    dirt: new THREE.MeshStandardMaterial({ map: tex(dirtCanvas(), [1, 40]), transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 }),
    wood: new THREE.MeshStandardMaterial({ ...pbr('oak_wood', [1, 1]), roughness: 0.82 }),
    stone: mossify(new THREE.MeshStandardMaterial({ ...pbr('castle_stone', [1, 1]), roughness: 0.9 }), { amount: 0.8, low: 0.8, key: 'stone' }),
    rope: new THREE.MeshStandardMaterial({ color: 0x9c8562, roughness: 1 }),
    window: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.55, 0.62), toneMapped: false }),
    lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.9, 0.75), toneMapped: false }),
    iron: new THREE.MeshStandardMaterial({ color: 0x2e2c2a, metalness: 0.8, roughness: 0.55 }),
    bronze: new THREE.MeshStandardMaterial({ map: tex(patinaCanvas()), metalness: 0.85, roughness: 0.38 }),
    shaft: new THREE.MeshBasicMaterial({ color: 0xfff2d2, alphaMap: tex(shaftCanvas(), [1, 1], false), transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    rock: mossify(new THREE.MeshStandardMaterial({ ...pbr('castle_stone', [0.6, 0.6]), color: 0xb8b4a8, roughness: 0.95 }), { amount: 1.1, low: 0.3, key: 'rock' }),
  };

  // ground + path ribbon
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(760, 620), M.ground); ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 150); ground.receiveShadow = true; forest.add(ground);
  { const pos = [], uv = [], idx = []; let n = 0;
    for (let z = -78; z <= 392; z += 2) { const x = pathX(z); pos.push(x - 2.2, 0.025, z, x + 2.2, 0.025, z); uv.push(0, z / 12, 1, z / 12); if (n) idx.push(n * 2 - 2, n * 2 - 1, n * 2, n * 2 - 1, n * 2 + 1, n * 2); n++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { const ia = g.index.array; for (let i = 0; i < ia.length; i += 3) { const tmp = ia[i + 1]; ia[i + 1] = ia[i + 2]; ia[i + 2] = tmp; } g.computeVertexNormals(); }
    M.dirt.map.repeat.set(1, 1); const path = new THREE.Mesh(g, M.dirt); path.receiveShadow = true; forest.add(path); }

  // ---------- ZUMFUT: three hollow baobab towns (插圖 01)
  const baobabs = [{ x: 0, z: -110, s: 1 }, { x: -54, z: -142, s: 0.9 }, { x: 52, z: -146, s: 0.94 }];
  const winArch = (() => { const s = new THREE.Shape(); s.moveTo(-0.55, 0); s.lineTo(-0.55, 1.05); s.absarc(0, 1.05, 0.55, Math.PI, 0, true); s.lineTo(0.55, 0); s.closePath(); return new THREE.ShapeGeometry(s, 8); })();
  const frameArch = (() => { const s = new THREE.Shape(); s.moveTo(-0.78, -0.18); s.lineTo(-0.78, 1.05); s.absarc(0, 1.05, 0.78, Math.PI, 0, true); s.lineTo(0.78, -0.18); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 8 }); g.translate(0, 0, -0.18); return g; })();
  const doorArch = winArch.clone().scale(1.6, 1.55, 1);
  const winM = [], frameM = [], doorM = [], lanternPos = [], plankM = [], postM = [];
  const lanternLights = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), up = V(0, 1, 0);
  const balconyAnchors = [];
  for (const [bi, b] of baobabs.entries()) {
    const sd = bi * 9.7 + 2;
    const prof = (t) => { const y = t * 60; return (y < 3 ? 17 - y * 0.4 : 15.2 + Math.sin(t * 3.4) * 0.6) * (1 - Math.max(0, t - 0.72) * 2.3) ; };
    const surf = (t, a) => prof(t) * (1 + PERLIN.noise(Math.cos(a) * 1.4 + sd, Math.sin(a) * 1.4 + sd * 0.7, t * 60 * 0.9 * 0.35 + sd * 3.1) * 0.06 * 2);
    const trunk = organicTube([V(0, -1, 0), V(0.6, 20, 0.3), V(-0.4, 40, 0.2), V(0, 60, 0)], (t) => prof(t), { radial: 40, seg: 46, bump: 0.06, sd, uRep: 8 });
    const tm = new THREE.Mesh(trunk, M.baobab); tm.scale.setScalar(b.s); tm.position.set(b.x, 0, b.z); tm.castShadow = tm.receiveShadow = true; forest.add(tm);
    addCollider({ x: b.x, z: b.z, r: 17.4 * b.s });
    // buttress roots (插圖：巨大板根伸入石砌台地)
    const roots = [];
    for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283 + sd, reach = 24 + rnd() * 6;
      roots.push(organicTube([V(Math.cos(a) * 12, 9, Math.sin(a) * 12), V(Math.cos(a) * 16.5, 3.4, Math.sin(a) * 16.5), V(Math.cos(a + 0.08) * 20.5, 0.6, Math.sin(a + 0.08) * 20.5), V(Math.cos(a + 0.12) * reach, -0.6, Math.sin(a + 0.12) * reach)], (t) => 2.6 * (1 - t * 0.82) + 0.2, { radial: 12, seg: 16, bump: 0.16, sd: sd + k, uRep: 2 })); }
    const rm = new THREE.Mesh(merge(roots), M.root); rm.scale.setScalar(b.s); rm.position.set(b.x, 0, b.z); rm.castShadow = rm.receiveShadow = true; forest.add(rm);
    // crown limbs
    const crownParts = [], crownTips = [];
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + sd; branchFan(V(Math.cos(a) * 3, 52, Math.sin(a) * 3), V(Math.cos(a), 1.1, Math.sin(a)), 22 + rnd() * 6, 2, 2.6, sd + k * 2, crownParts, crownTips); }
    const cm = new THREE.Mesh(merge(crownParts), M.baobab); cm.scale.setScalar(b.s); cm.position.set(b.x, 0, b.z); cm.castShadow = true; forest.add(cm);
    const leafMats = []; for (const tp of crownTips) for (let k = 0; k < 3; k++) { m4.compose(V(b.x + (tp.x + (rnd() - 0.5) * 6) * b.s, (tp.y + (rnd() - 0.5) * 4) * b.s, b.z + (tp.z + (rnd() - 0.5) * 6) * b.s), q.setFromEuler(new THREE.Euler(rnd() * 0.6, rnd() * 6.28, rnd() * 0.6)), sc.set(3.2, 2.4, 3.2)); leafMats.push(m4.clone()); }
    b.leafMats = leafMats; sc.set(1, 1, 1);
    // windows / doors at the real bark surface
    const place = (list, y, a, off = 0.08) => { const t = y / 60, r = surf(t, a) * b.s + off; m4.compose(V(b.x + Math.cos(a) * r, y * b.s, b.z + Math.sin(a) * r), q.setFromAxisAngle(up, Math.PI / 2 - a), sc); list.push(m4.clone()); };
    for (let i = 0; i < 46; i++) { const y = 10 + rnd() * 38, a = rnd() * 6.283; if (Math.abs(Math.sin(a)) > 0.95 && y < 14) continue; place(winM, y, a, 0.12); place(frameM, y, a, 0.1); }
    for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + (k - 1) * 0.55 + (bi ? Math.PI * (bi === 1 ? 0.25 : -0.25) : 0); place(doorM, 0.2 / b.s * 0 + 0.05, a, 0.12); }
    // balconies (wooden decks wrapping the trunk) + railings + brackets
    for (let k = 0; k < 7; k++) {
      const y = 12 + k * 5.4 + rnd() * 1.5, a0 = rnd() * 6.283, arc = 0.9 + rnd() * 0.9, t = y / 60, r = prof(t) * b.s;
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(r + 2.5, r + 2.5, 0.32, 28, 1, false, a0, arc), M.wood); deck.position.set(b.x, y * b.s, b.z); deck.castShadow = deck.receiveShadow = true; forest.add(deck);
      const railG = new THREE.TorusGeometry(r + 2.38, 0.06, 5, 32, arc); railG.rotateX(Math.PI / 2);
      const rail = new THREE.Mesh(railG, M.wood); rail.rotation.y = -a0; rail.position.set(b.x, y * b.s + 1.05, b.z); forest.add(rail);
      for (let s = 0; s <= 6; s++) { const a = a0 + (s / 6) * arc; m4.compose(V(b.x + Math.cos(a) * (r + 2.38), y * b.s + 0.55, b.z + Math.sin(a) * (r + 2.38)), q.identity(), sc); postM.push(m4.clone()); }
      for (let s = 0; s <= 2; s++) { const a = a0 + (s / 2) * arc; const br = organicTube([V(b.x + Math.cos(a) * (r - 0.2), y * b.s - 2.6, b.z + Math.sin(a) * (r - 0.2)), V(b.x + Math.cos(a) * (r + 2.2), y * b.s - 0.2, b.z + Math.sin(a) * (r + 2.2))], 0.13, { radial: 5, seg: 2, bump: 0 }); const bm = new THREE.Mesh(br, M.wood); forest.add(bm); }
      const am = a0 + arc / 2; lanternPos.push(V(b.x + Math.cos(am) * (r + 2.2), y * b.s + 1.9, b.z + Math.sin(am) * (r + 2.2)));
      balconyAnchors.push({ tree: bi, y: y * b.s, a0, arc, r: r + 2.4, cx: b.x, cz: b.z });
    }
    // stone terrace wall + steps at the base (插圖：台地石牆)
    const stones = [];
    for (let k = 0; k < 70; k++) { const a = Math.PI * 0.12 + (k / 70) * Math.PI * 0.76 + (bi === 1 ? 0.6 : bi === 2 ? -0.6 : 0), r = 26.5 * b.s + (rnd() - 0.5) * 0.3; const bx = new THREE.BoxGeometry(1.5 + rnd() * 0.6, 0.55 + rnd() * 0.2, 0.9); bx.rotateY(Math.PI / 2 - a); bx.translate(b.x + Math.cos(a) * r, 0.28 + (k % 2) * 0.52 * 0 + Math.floor(k / 35) * 0, b.z + Math.sin(a) * r); stones.push(bx); if (k % 3 === 0) { const t2 = bx.clone(); t2.translate(0, 0.55, 0); stones.push(t2); } }
    const sw = new THREE.Mesh(merge(stones), M.stone); sw.castShadow = sw.receiveShadow = true; forest.add(sw);
    const pl = new THREE.PointLight(0xffa858, 22, 34, 2); pl.position.set(b.x, 3.2, b.z + (17.8 + 2) * b.s); forest.add(pl); lanternLights.push(pl);
    b.surf = surf;
  }
  const inst = (geo, mat, mats, cast = true) => chunkedInstances(forest, geo, mat, mats, { cast, chunk: 90 });
  inst(winArch, M.window, winM, false); inst(frameArch, M.wood, frameM); inst(doorArch, new THREE.MeshStandardMaterial({ color: 0x5d3f26, roughness: 0.8, map: M.wood.map }), doorM);
  inst(new THREE.BoxGeometry(0.12, 1.1, 0.12), M.wood, postM);
  // rope bridges between trees (catenary) + lanterns hanging under them
  const pairs = [[0, 1], [0, 2], [1, 2]];
  for (const [ia, ib] of pairs) for (let lvl = 0; lvl < 2; lvl++) {
    const A = baobabs[ia], B = baobabs[ib], y = (20 + lvl * 14 + ia * 2) * Math.min(A.s, B.s);
    const dirAB = V(B.x - A.x, 0, B.z - A.z).normalize();
    const pa = V(A.x, y, A.z).addScaledVector(dirAB, 15.6 * A.s + 2.2), pb = V(B.x, y, B.z).addScaledVector(dirAB, -(15.6 * B.s + 2.2));
    const span = pa.distanceTo(pb), sag = span * 0.06, n = Math.floor(span / 0.62);
    const curvePt = (t, dy = 0, side = 0) => { const p = pa.clone().lerp(pb, t); p.y -= Math.sin(t * Math.PI) * sag - dy; const perp = V(-dirAB.z, 0, dirAB.x); return p.addScaledVector(perp, side); };
    for (let i = 0; i <= n; i++) { const t = i / n, p = curvePt(t); const look = curvePt(Math.min(1, t + 0.01)); m4.lookAt(p, look, up); q.setFromRotationMatrix(m4); m4.compose(p, q, sc); plankM.push(m4.clone()); }
    for (const side of [-0.95, 0.95]) { const pts = []; for (let i = 0; i <= 12; i++) pts.push(curvePt(i / 12, 1.05, side)); forest.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.04, 4), M.rope)); }
    for (let k = 1; k <= 2; k++) lanternPos.push(curvePt(k / 3, -1.4, 0));
    // small deck where the bridge meets the trunk
    for (const [T, p] of [[A, pa], [B, pb]]) { const d = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 3.4), M.wood); d.position.copy(p).add(V(0, -0.15, 0)); d.lookAt(T.x, d.position.y, T.z); d.castShadow = true; forest.add(d); }
  }
  inst(new THREE.BoxGeometry(2.0, 0.09, 0.5), M.wood, plankM);
  // lanterns: emissive cages + a few real lights
  const lantern = merge([new THREE.BoxGeometry(0.34, 0.46, 0.34), new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4).translate(0, 0.65, 0)]);
  const lanMats = lanternPos.map(p => { m4.compose(p, q.identity(), sc); return m4.clone(); });
  inst(lantern, M.lamp, lanMats, false);
  lanternPos.filter((_, i) => i % (mobile ? 6 : 3) === 0).forEach(p => { const l = new THREE.PointLight(0xffb26a, 7, 14, 2); l.position.copy(p).add(V(0, -0.3, 0)); forest.add(l); lanternLights.push(l); });
  // teleport gate (stone ring + light)
  const gate = new THREE.Group(); gate.position.set(0, 0, -80); forest.add(gate);
  { const base = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.6, 32), M.stone); base.position.y = 0.3; base.receiveShadow = true; gate.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.26, 10, 48), M.stone); ring.position.y = 3.3; ring.castShadow = true; gate.add(ring);
    const glow = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.06, 6, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 2.2, 2.6), toneMapped: false })); glow.position.y = 3.3; gate.add(glow); gate.userData.glow = glow;
    const gl = new THREE.PointLight(0x8ee8ff, 14, 16, 2); gl.position.y = 3.3; gate.add(gl); }

  // ---------- forest trees (instanced variants, chunked)
  const variants = [0, 1, 2].map(i => forestTreeVariant(11 + i * 7.3, 30 + i * 4));
  const N = mobile ? 380 : 620;
  const trunkMats = [[], [], []], leafMats = [], strandMats = [], fernMats = [], rockMats = [];
  let placed = 0, guard = 0;
  while (placed < N && guard++ < 20000) {
    const x = (rnd() - 0.5) * 700, z = -40 + rnd() * 430;
    if (z < 10 && Math.abs(x) < 130) continue;
    if (Math.abs(x - pathX(z)) < 7) continue;
    if (Math.hypot(x - CLEARING.x, z - CLEARING.z) < 26) continue;
    const vi = placed % 3, s = 0.75 + rnd() * 0.5, ry = rnd() * 6.283;
    m4.compose(V(x, 0, z), q.setFromAxisAngle(up, ry), sc.set(s, s * (0.9 + rnd() * 0.25), s)); trunkMats[vi].push(m4.clone());
    const tm = m4.clone();
    for (const tp of variants[vi].tips) { if (rnd() < 0.12) continue; const p = tp.clone().applyMatrix4(tm); const k = 2.6 + rnd() * 1.6; const mm = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.7, rnd() * 6.28, (rnd() - 0.5) * 0.7)), V(k, k * 0.75, k)); leafMats.push(mm);
      if (rnd() < 0.35 && Math.abs(x - pathX(z)) < 70) { const sp = p.clone(); sp.y -= 0.4; strandMats.push(new THREE.Matrix4().compose(sp, new THREE.Quaternion().setFromAxisAngle(up, rnd() * 6.28), V(1, 1.4 + rnd() * 1.6, 1))); } }
    addCollider({ x, z, r: 1.25 * s }); placed++;
  }
  sc.set(1, 1, 1);
  variants.forEach((v, i) => inst(v.geo, M.bark, trunkMats[i]));
  // leaf cluster geometry: three crossed cards
  const leafGeo = merge([0, 1, 2].map(k => { const p = new THREE.PlaneGeometry(2, 2); p.rotateY(k * Math.PI / 3); p.rotateX((k - 1) * 0.35); return p; }));
  inst(leafGeo, M.leaf, leafMats);
  const strandGeo = new THREE.PlaneGeometry(0.9, 3.2); strandGeo.translate(0, -1.6, 0); const sg2 = strandGeo.clone().rotateY(Math.PI / 2);
  inst(merge([strandGeo, sg2]), M.strand, strandMats, false);
  // ground cover: ferns near the path, rocks, fallen logs
  for (let i = 0; i < (mobile ? 1100 : 2200); i++) { const z = -20 + rnd() * 410, side = rnd() < 0.5 ? -1 : 1, x = pathX(z) + side * (3.6 + Math.pow(rnd(), 1.6) * 30); const s = 0.38 + rnd() * 0.5; fernMats.push(new THREE.Matrix4().compose(V(x, 0, z), new THREE.Quaternion().setFromAxisAngle(up, rnd() * 6.28), V(s, s, s))); }
  const frond = new THREE.PlaneGeometry(0.42, 1.25, 1, 3); frond.translate(0, 0.62, 0); { const p = frond.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, y * y * 0.35); } }
  const fernGeo = merge([0, 1, 2, 3, 4, 5].map(k => { const f = frond.clone(); f.rotateX(-0.55); f.rotateY((k / 6) * 6.283); return f; }));
  inst(fernGeo, M.fern, fernMats, false);
  const rockGeo = new THREE.IcosahedronGeometry(1, 3); { const p = rockGeo.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); const n = 1 + PERLIN.noise(v.x * 1.7, v.y * 1.7, v.z * 1.7) * 0.35; v.multiplyScalar(n); v.y = Math.max(v.y, -0.3) * 0.62; p.setXYZ(i, v.x, v.y, v.z); } rockGeo.computeVertexNormals(); }
  for (let i = 0; i < 160; i++) { const z = -10 + rnd() * 400, x = pathX(z) + (rnd() < 0.5 ? -1 : 1) * (3.2 + rnd() * 40); const s = 0.4 + rnd() * 1.4; rockMats.push(new THREE.Matrix4().compose(V(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * 6.28, 0)), V(s * (1 + rnd()), s, s))); if (s > 1.2) addCollider({ x, z, r: s * 1.1 }); }
  inst(rockGeo, M.rock, rockMats);
  for (let i = 0; i < 22; i++) { const z = 20 + rnd() * 360, x = pathX(z) + (rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 22), a = rnd() * 6.28, L = 5 + rnd() * 6; const log = new THREE.Mesh(organicTube([V(-L / 2, 0.45, 0), V(0, 0.55, 0.2), V(L / 2, 0.4, 0)], (t) => 0.5 - t * 0.12, { radial: 10, seg: 8, sd: i }), M.root); log.position.set(x, 0, z); log.rotation.y = a; log.castShadow = log.receiveShadow = true; forest.add(log); }

  // canopy light shafts + dust motes
  const shaftGeo = new THREE.CylinderGeometry(1.0, 4.4, 36, 16, 1, true); shaftGeo.translate(0, 18, 0);
  for (let i = 0; i < 18; i++) { const z = 6 + i * 22 + rnd() * 10, x = pathX(z) + (rnd() - 0.5) * 22; const s = new THREE.Mesh(shaftGeo, M.shaft); s.position.set(x, 0, z); s.rotation.set(-0.12, 0, 0.15); forest.add(s); }
  const dot = tex(softDot());
  const ffN = 300, ffGeo = new THREE.BufferGeometry(), ffPos = new Float32Array(ffN * 3); for (let i = 0; i < ffN; i++) { const z = rnd() * 390; ffPos.set([pathX(z) + (rnd() - 0.5) * 60, 0.6 + rnd() * 3.5, z], i * 3); }
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  forest.add(new THREE.Points(ffGeo, new THREE.PointsMaterial({ map: dot, color: new THREE.Color(1.6, 2.3, 0.8), size: 0.32, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
  // ground mist sprites around the player (drifting banks)
  const mistN = mobile ? 700 : 1100, mistGeo = new THREE.BufferGeometry(), mistPos = new Float32Array(mistN * 3);
  for (let i = 0; i < mistN; i++) mistPos.set([(rnd() - 0.5) * 120, 0.3 + Math.pow(rnd(), 2) * 6, (rnd() - 0.5) * 120], i * 3);
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = new THREE.PointsMaterial({ map: dot, color: 0xe9eeea, size: 11, transparent: true, opacity: 0.26, depthWrite: false });
  const mist = new THREE.Points(mistGeo, mistMat); forest.add(mist);
  // falling leaves
  const lfN = 240, lfGeo = new THREE.BufferGeometry(), lfPos = new Float32Array(lfN * 3); for (let i = 0; i < lfN; i++) lfPos.set([(rnd() - 0.5) * 70, rnd() * 18, (rnd() - 0.5) * 70], i * 3);
  lfGeo.setAttribute('position', new THREE.BufferAttribute(lfPos, 3));
  const leaves = new THREE.Points(lfGeo, new THREE.PointsMaterial({ color: 0x9a8a4a, size: 0.16, transparent: true, opacity: 0.85 })); forest.add(leaves);

  // ---------- marker bells on bracket posts (插圖 02)
  const bellShape = [[0, 0.62], [0.08, 0.61], [0.15, 0.56], [0.19, 0.46], [0.21, 0.3], [0.25, 0.14], [0.34, 0.04], [0.37, 0]].map(([r, y]) => new THREE.Vector2(r, y));
  const bellGeo = new THREE.LatheGeometry(bellShape, 28); bellGeo.translate(0, -0.62, 0);
  const lipGeo = new THREE.TorusGeometry(0.36, 0.035, 6, 28); lipGeo.rotateX(Math.PI / 2); lipGeo.translate(0, -0.6, 0);
  const bells = [70, 170, 270].map((z, i) => {
    const side = i % 2 ? 1 : -1, tx = pathX(z) + side * 5.4, dir = -side;
    const tv = forestTreeVariant(40 + i * 3.7, 30);
    const tree = new THREE.Mesh(tv.geo, M.bark); tree.position.set(tx, 0, z); tree.scale.setScalar(1.15); tree.castShadow = tree.receiveShadow = true; forest.add(tree);
    const lm = tv.tips.map(tp => { const p = tp.clone().multiplyScalar(1.15).add(tree.position); return new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd())), V(3.4, 2.6, 3.4)); });
    inst(leafGeo, M.leaf, lm);
    addCollider({ x: tx, z, r: 1.6 });
    const g = new THREE.Group(); g.position.set(tx, 0, z); forest.add(g);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.8, 0.3), M.wood); post.position.set(dir * 1.15, 3.2, 0); post.castShadow = true; g.add(post);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 0.3), M.wood); beam.position.set(dir * 1.95, 3.95, 0); beam.castShadow = true; g.add(beam);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 0.22), M.wood); brace.position.set(dir * 1.65, 3.35, 0); brace.rotation.z = dir * 0.62; g.add(brace);
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.045, 6, 12), M.rope); knot.position.set(dir * 2.55, 3.95, 0); knot.rotation.y = Math.PI / 2; g.add(knot);
    for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.28 - k * 0.04, 0.3 - k * 0.04, 0.06, 14, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x8a6b4a, roughness: 0.9 })); f.position.set(-dir * 1.2, 1.0 + k * 0.32, 0.25 - k * 0.12); f.rotation.y = dir > 0 ? Math.PI : 0; g.add(f); }
    const pivot = new THREE.Group(); pivot.position.set(dir * 2.55, 3.85, 0); g.add(pivot);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 5), M.rope); rope.position.y = -0.28; pivot.add(rope);
    const bm = new THREE.Mesh(bellGeo, M.bronze); bm.position.y = -0.52; bm.castShadow = true; pivot.add(bm);
    const lip = new THREE.Mesh(lipGeo, M.bronze); lip.position.y = -0.52; pivot.add(lip);
    const clap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), M.iron); clap.position.y = -1.1; pivot.add(clap);
    pivot.visible = false;
    const bx = tx + dir * 2.55;
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.62, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.8, 0.8), toneMapped: false, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(bx, 0.06, z); forest.add(ring);
    return { x: bx, z, bell: pivot, ring, hung: false, hold: 0, swing: 0 };
  });

  // ---------- elf tents at the clearing edge (插圖 03 的黑暗精靈營地氣氛) + spirit tree
  const tentM = new THREE.MeshStandardMaterial({ color: 0x3b3350, roughness: 0.9, side: THREE.DoubleSide });
  for (let k = 0; k < 3; k++) { const a = 2.4 + k * 0.5, x = CLEARING.x + Math.cos(a) * 27, z = CLEARING.z + Math.sin(a) * 27; const t = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.4, 8, 1, true), tentM); t.position.set(x, 1.7, z); t.castShadow = true; forest.add(t); const lmp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.4, 3.0), toneMapped: false })); lmp.position.set(x + 2.2, 1.6, z); forest.add(lmp); }
  const spirit = new THREE.Group(); spirit.position.set(CLEARING.x - 4, 0, CLEARING.z + 17);
  const spMat = new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normalMap, color: 0x9fb4bd, emissive: 0x2f6f7a, emissiveIntensity: 0.55, roughness: 0.7 });
  const sv = forestTreeVariant(77, 24); const st = new THREE.Mesh(sv.geo, spMat); st.castShadow = true; spirit.add(st);
  const portal = new THREE.Mesh(new THREE.CircleGeometry(1.9, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.0, 2.4), toneMapped: false, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
  portal.position.set(0, 2.4, -2.9); spirit.add(portal);
  const spiritLight = new THREE.PointLight(0x7fe3ff, 0, 24, 2); spiritLight.position.set(0, 3, -4); spirit.add(spiritLight);
  spirit.visible = false; forest.add(spirit); addCollider({ x: spirit.position.x, z: spirit.position.z, r: 2.4 });

  function update(dt, now, player, vis) {
    uTime.value = now;
    mist.position.set(player.x, 0, player.z); mistMat.opacity = Math.min(0.42, Math.max(0.05, 0.42 - (vis - 15) * 0.0045));
    for (let i = 0; i < mistN; i++) { let z = mistPos[i * 3 + 2] + dt * 0.35; if (z > 60) z -= 120; mistPos[i * 3 + 2] = z; mistPos[i * 3] += Math.sin(now * 0.12 + i) * dt * 0.45; }
    mistGeo.attributes.position.needsUpdate = true;
    for (let i = 0; i < ffN; i++) ffPos[i * 3 + 1] = 0.6 + (Math.sin(now * 0.7 + i * 1.3) + 1) * 1.7;
    ffGeo.attributes.position.needsUpdate = true;
    leaves.position.set(player.x, 0, player.z);
    for (let i = 0; i < lfN; i++) { let y = lfPos[i * 3 + 1] - dt * (0.5 + (i % 5) * 0.12); if (y < 0) y += 18; lfPos[i * 3 + 1] = y; lfPos[i * 3] += Math.sin(now * 1.6 + i) * dt * 0.6; }
    lfGeo.attributes.position.needsUpdate = true;
    lanternLights.forEach((l, i) => { l.intensity = l.userData.base ?? (l.userData.base = l.intensity); l.intensity = l.userData.base * (0.88 + Math.sin(now * 7 + i) * 0.08 + Math.sin(now * 17 + i * 2) * 0.04); });
    gate.userData.glow.rotation.z += dt * 0.6;
  }
  return { baobabs, lanternLights, gate, bells, spirit, portal, spiritLight, update, M };
}

// ================================================================== CHARACTERS
const STYLES = {
  // 原創劍士（玩家）：石板藍棉甲外套、皮革胸甲、單側肩甲、灰綠兜帽短斗篷、赤褐短髮
  swordsman: { coat: 0x3f4d63, coat2: 0x334054, leather: 0x6a4a30, steel: 0xa7afb9, cloak: 0x56634d, hair: 0x5a3220, skin: 0xe2bb98, helm: false, cape: true, hood: true, skirt: 0.62, height: 1.74 },
  darkKnight: { coat: 0x2d2638, coat2: 0x241f2d, leather: 0x3a2f45, steel: 0xb9bcc9, cloak: 0x3b2350, hair: 0, skin: 0x8a6a5c, helm: 0x40384f, plume: 0x8f7fc0, cape: true, hood: false, skirt: 0.7, height: 1.82 },
  forestKnight: { coat: 0xcfd3c4, coat2: 0xb7bea9, leather: 0x7a6a44, steel: 0xd6c48a, cloak: 0x3f6a3c, hair: 0, skin: 0xe8d3bd, helm: 0xd9dccf, plume: 0x88b56a, cape: true, hood: false, skirt: 0.7, height: 1.84 },
};
function swordGroup(steel = 0xd8dde6, trim = 0x8a8f99) {
  const g = new THREE.Group();
  const s = new THREE.Shape(); s.moveTo(-0.035, 0); s.lineTo(-0.032, 0.82); s.lineTo(0, 0.95); s.lineTo(0.032, 0.82); s.lineTo(0.035, 0); s.closePath();
  const bladeG = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.006, bevelSegments: 1 }); bladeG.translate(0, 0.1, -0.003);
  const blade = new THREE.Mesh(bladeG, new THREE.MeshStandardMaterial({ color: steel, metalness: 1, roughness: 0.16, envMapIntensity: 1.4 })); g.add(blade);
  const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.6, 0.016), new THREE.MeshStandardMaterial({ color: 0x8c949e, metalness: 1, roughness: 0.3 })); fuller.position.y = 0.45; g.add(fuller);
  const guard = new THREE.Mesh(organicTube([V(-0.13, 0.12, 0), V(-0.05, 0.095, 0), V(0.05, 0.095, 0), V(0.13, 0.12, 0)], 0.018, { radial: 6, seg: 6, bump: 0 }), new THREE.MeshStandardMaterial({ color: trim, metalness: 0.9, roughness: 0.35 })); g.add(guard);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.19, 8, 6), new THREE.MeshStandardMaterial({ color: 0x3b2818, roughness: 0.85 })); grip.position.y = 0.0; g.add(grip);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), guard.material); pommel.position.y = -0.11; g.add(pommel);
  return g;
}
export function makeHumanoid(preset = 'swordsman', { swordUrl = null } = {}) {
  const S = STYLES[preset] || STYLES.swordsman;
  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65, metalness: 0.08, ...o });
  const steelM = mat(S.steel, { metalness: 0.9, roughness: 0.3 }), coatM = mat(S.coat, { roughness: 0.85 }), coat2M = mat(S.coat2, { roughness: 0.9 }), leatherM = mat(S.leather, { roughness: 0.7 }), skinM = mat(S.skin, { roughness: 0.6 });
  const g = new THREE.Group(), hips = new THREE.Group(); hips.position.y = 0.95; g.add(hips);
  const torso = new THREE.Group(); hips.add(torso);
  const chestProfile = [[0.001, 0], [0.17, 0.02], [0.155, 0.14], [0.17, 0.3], [0.205, 0.44], [0.2, 0.52], [0.13, 0.6], [0.06, 0.62]].map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(chestProfile, 16), coatM); body.scale.z = 0.78; torso.add(body);
  const plate = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10, -1.3, 2.6, 0.55, 1.2), S.helm ? steelM : leatherM); plate.position.set(0, 0.38, 0.015); plate.scale.set(1, 1.05, 0.85); torso.add(plate);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.028, 6, 22), leatherM); belt.rotation.x = Math.PI / 2; belt.position.y = 0.06; belt.scale.y = 0.78; torso.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.02), steelM); buckle.position.set(0, 0.06, 0.135); torso.add(buckle);
  for (const sx of [-1, 1]) { const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.05), leatherM); pouch.position.set(sx * 0.13, 0.0, 0.08); pouch.rotation.y = sx * 0.6; torso.add(pouch); }
  // coat skirt panels (flap with motion)
  const panels = [];
  for (let k = 0; k < 4; k++) { const piv = new THREE.Group(); piv.rotation.order = 'YXZ'; piv.position.y = 0.05; piv.rotation.y = k * Math.PI / 2 + Math.PI / 4; hips.add(piv); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.29, S.skirt, 8, 3, true, -Math.PI / 4 + 0.03, Math.PI / 2 - 0.06), k % 2 ? coat2M : coatM); p.material.side = THREE.DoubleSide; p.position.y = -S.skirt / 2; p.scale.z = 0.85; piv.add(p); panels.push(piv); }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 10), skinM); neck.position.y = 0.66; torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.79; torso.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), skinM); skull.scale.set(0.92, 1.12, 1); head.add(skull);
  if (S.helm) {
    const helmM = mat(S.helm, { metalness: 0.85, roughness: 0.3 });
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.128, 20, 14, 0, 6.283, 0, 2.0), helmM); helm.scale.set(0.95, 1.12, 1.05); helm.position.y = 0.01; head.add(helm);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.02), mat(0x0b0b10)); visor.position.set(0, 0.02, 0.125); head.add(visor);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.24), helmM); crest.position.set(0, 0.13, -0.01); head.add(crest);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.34, 8), mat(S.plume, { roughness: 1 })); plume.position.set(0, 0.2, -0.14); plume.rotation.x = -1.9; head.add(plume);
  } else {
    const hairM = mat(S.hair, { roughness: 0.75 });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 12, 0, 6.283, 0, 1.75), hairM); cap.scale.set(0.98, 1.1, 1.06); cap.rotation.x = -0.32; cap.position.set(0, 0.025, -0.01); head.add(cap);
    for (let k = 0; k < 13; k++) { const a = -1.8 + k * 0.3, tuft = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 5), hairM); tuft.position.set(Math.sin(a) * 0.1, 0.06 - Math.abs(a) * 0.02, Math.cos(a) * 0.09); tuft.rotation.set(1.9, 0, -a * 0.6); head.add(tuft); }
    for (const sx of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), mat(0x2a3a44)); eye.position.set(sx * 0.037, 0.0, 0.1); head.add(eye); }
  }
  // cloak / hood mantle
  let capeM = null;
  if (S.cape) {
    const cloakM = mat(S.cloak, { roughness: 0.95, side: THREE.DoubleSide });
    const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 8, 0, 6.283, 0, 1.15), cloakM); mantle.position.y = 0.5; mantle.scale.set(1, 0.7, 0.85); torso.add(mantle);
    if (S.hood) { const hood = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.06, 8, 16, Math.PI * 1.3), cloakM); hood.position.set(0, 0.64, -0.08); hood.rotation.set(0.5, 0, Math.PI * 0.85 + 0.6); torso.add(hood); }
    const capeGeo = new THREE.PlaneGeometry(0.5, S.hood ? 0.85 : 1.15, 4, 8); capeGeo.translate(0, -(S.hood ? 0.85 : 1.15) / 2, 0);
    capeM = new THREE.Mesh(capeGeo, cloakM); capeM.position.set(0, 0.55, -0.15); torso.add(capeM);
    capeM.userData.base = capeGeo.attributes.position.array.slice();
  }
  // limbs: shoulder→elbow, hip→knee
  const arms = [], elbows = [], legs = [], knees = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 0.235, 0.5, 0); torso.add(sh);
    const ua = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.2, 4, 10), coatM); ua.position.y = -0.14; sh.add(ua);
    if (sx < 0 || S.helm) { const pd = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10, 0, 6.283, 0, 1.4), steelM); pd.scale.set(1.05, 0.8, 1); pd.position.y = 0.02; sh.add(pd); }
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    const fa = new THREE.Mesh(new THREE.CapsuleGeometry(0.047, 0.19, 4, 10), coatM); fa.position.y = -0.13; el.add(fa);
    const brac = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.05, 0.13, 10), leatherM); brac.position.y = -0.16; el.add(brac);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.043, 10, 8), leatherM); hand.position.y = -0.29; hand.scale.set(0.9, 1.15, 0.8); el.add(hand);
    arms.push(sh); elbows.push(el);
    const hp = new THREE.Group(); hp.position.set(sx * 0.095, 0, 0); hips.add(hp);
    const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.3, 4, 10), coat2M); th.position.y = -0.2; hp.add(th);
    const kn = new THREE.Group(); kn.position.y = -0.43; hp.add(kn);
    const sn = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.3, 4, 10), coat2M); sn.position.y = -0.2; kn.add(sn);
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.26, 10), leatherM); boot.position.y = -0.3; kn.add(boot);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.24), leatherM); foot.position.set(0, -0.44, 0.05); kn.add(foot);
    if (S.helm) { const gr = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.06, 0.22, 10), steelM); gr.position.y = -0.18; kn.add(gr); }
    legs.push(hp); knees.push(kn);
  }
  const sword = new THREE.Group(); const sw = swordGroup(S.helm ? S.steel : 0xd8dde6, S.helm ? S.steel : 0x9a8a6a); sword.add(sw);
  sword.position.y = -0.3; sword.rotation.x = Math.PI / 2; elbows[1].add(sword);
  if (swordUrl && !S.helm) loadSwordGlb(swordUrl).then(obj => { if (!obj) return; sword.remove(sw); sword.add(obj); sword.userData.glb = true; }).catch(() => {});
  // back sheath
  const sheath = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.85, 0.03), leatherM); sheath.position.set(0.08, 0.3, -0.19); sheath.rotation.z = 0.55; torso.add(sheath);
  g.scale.setScalar(S.height / 1.74);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const glowMats = []; sword.traverse(o => { if (o.isMesh && o.material.metalness > 0.8) glowMats.push(o.material); });
  return { g, hips, torso, legs, knees, arms, elbows, sword, capeM, panels, head,
    setGlow(k) { sword.traverse(o => { if (o.isMesh && o.material.emissive) o.material.emissive.setRGB(1.6 * k, 1.0 * k, 0.25 * k); }); } };
}
let swordCache = null;
function loadSwordGlb(url) {
  if (!swordCache) swordCache = new Promise((res) => {
    try { const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
      bufferFrom(url).then(buf => L.parse(buf, '', (gl) => { const o = gl.scene; const box = new THREE.Box3().setFromObject(o), size = box.getSize(V(0, 0, 0)); const s = 1.05 / Math.max(size.x, size.y, size.z); o.scale.setScalar(s);
        const b2 = new THREE.Box3().setFromObject(o); const longAxis = size.y >= size.x && size.y >= size.z ? 'y' : size.x >= size.z ? 'x' : 'z';
        if (longAxis === 'x') o.rotation.z = Math.PI / 2; if (longAxis === 'z') o.rotation.x = Math.PI / 2;
        const wrap = new THREE.Group(); wrap.add(o); const b3 = new THREE.Box3().setFromObject(wrap); wrap.position.y = -b3.min.y - 0.12;
        wrap.traverse(m => { if (m.isMesh) { m.castShadow = true; if (m.material) m.material = m.material.clone(); } }); res(wrap); }, () => res(null))).catch(() => res(null)); } catch { res(null); }
  });
  return swordCache.then(o => o ? o.clone(true) : null);
}
// gait with knee bend, arm counter-swing, attack poses, cape/skirt flutter
export function animateHumanoid(h, speed, t, swing = 0, style = 0) {
  const w = Math.min(speed / 6, 1.3), ph = t * (5.5 + speed * 1.15);
  const s = Math.sin(ph);
  h.legs[0].rotation.x = s * 0.62 * w; h.legs[1].rotation.x = -s * 0.62 * w;
  h.knees[0].rotation.x = Math.max(0, -Math.cos(ph)) * 0.95 * w + 0.05; h.knees[1].rotation.x = Math.max(0, Math.cos(ph)) * 0.95 * w + 0.05;
  h.hips.position.y = 0.95 - Math.abs(Math.cos(ph)) * 0.035 * w;
  h.torso.rotation.x = 0.06 * w; h.torso.rotation.y = s * 0.12 * w;
  h.arms[0].rotation.set(-s * 0.55 * w, 0, -0.12); h.elbows[0].rotation.x = -0.3 - w * 0.4;
  if (swing > 0) {
    const k = Math.sin(swing * Math.PI), e = swing;
    if (style === 1) { h.arms[1].rotation.set(-2.7 + e * 3.3, 0, 0.1); h.elbows[1].rotation.x = -0.6 + k * 0.5; h.torso.rotation.x = -0.15 + e * 0.45; }
    else if (style === 2) { h.arms[1].rotation.set(-1.45, 0, 1.4 - e * 2.9); h.elbows[1].rotation.x = -0.25; h.torso.rotation.y = 0.6 - e * 1.2; }
    else { h.arms[1].rotation.set(-1.3 - k * 0.7, 0, -1.0 + e * 2.1); h.elbows[1].rotation.x = -0.4 + k * 0.3; h.torso.rotation.y = -0.4 + e * 0.8; }
    h.arms[0].rotation.set(-0.5, 0, -0.5); h.legs[0].rotation.x = -0.35; h.legs[1].rotation.x = 0.3; h.knees[0].rotation.x = 0.35; h.knees[1].rotation.x = 0.2;
  } else { h.arms[1].rotation.set(s * 0.5 * w - 0.35, 0, 0.12); h.elbows[1].rotation.x = -0.55 - w * 0.3; }
  if (h.panels) h.panels.forEach((p, i) => { p.rotation.x = -(0.06 + 0.2 * w * Math.abs(Math.sin(ph + i * 1.57)) + (swing > 0 ? 0.12 : 0)); });
  if (h.capeM) { const a = h.capeM.geometry.attributes.position, b = h.capeM.userData.base; for (let i = 0; i < a.count; i++) { const y = b[i * 3 + 1], x = b[i * 3]; a.setZ(i, b[i * 3 + 2] - y * y * (0.12 + w * 0.55) + Math.sin(t * 6 + x * 6 + y * 4) * 0.025 * (-y) * (0.4 + w)); } a.needsUpdate = true; }
}

// ------------------------------------------------------------------ Coppice spider (插圖 02 霧中巨蛛)
export function makeSpiderModel() {
  const furCanvas = canvas(128, 128, (g, w, h) => { g.fillStyle = '#4a4744'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.strokeStyle = `rgba(${90 + rnd() * 70},${88 + rnd() * 64},${82 + rnd() * 60},${0.35 + rnd() * 0.4})`; g.lineWidth = 1; const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 4, y + 3 + rnd() * 5); g.stroke(); } });
  const furM = new THREE.MeshStandardMaterial({ map: tex(furCanvas, [3, 3]), roughness: 0.92, color: 0xb6b0a8 });
  const chitin = new THREE.MeshStandardMaterial({ color: 0x3a3733, roughness: 0.45, metalness: 0.15 });
  const g = new THREE.Group(), body = new THREE.Group(); body.position.y = 1.55; g.add(body);
  const abG = new THREE.SphereGeometry(1, 28, 20); { const p = abG.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); v.multiplyScalar(1 + PERLIN.noise(v.x * 2.2, v.y * 2.2, v.z * 2.2) * 0.12); p.setXYZ(i, v.x, v.y, v.z); } abG.computeVertexNormals(); }
  const abdomen = new THREE.Mesh(abG, furM.clone()); abdomen.scale.set(0.82, 0.7, 1.1); abdomen.position.set(0, 0.35, -1.25); body.add(abdomen);
  const ceph = new THREE.Mesh(new THREE.SphereGeometry(0.62, 22, 16), chitin.clone()); ceph.scale.set(1, 0.7, 1.15); ceph.position.set(0, 0, 0.35); body.add(ceph);
  const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 0.45, 0.3), toneMapped: false });
  [[-0.12, 0.22, 1.0, 0.07], [0.12, 0.22, 1.0, 0.07], [-0.24, 0.17, 0.92, 0.045], [0.24, 0.17, 0.92, 0.045], [-0.06, 0.3, 0.94, 0.04], [0.06, 0.3, 0.94, 0.04]].forEach(([x, y, z, r]) => { const e = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), eyeM); e.position.set(x, y, z); body.add(e); });
  for (const sx of [-1, 1]) { const f = new THREE.Mesh(organicTube([V(sx * 0.12, -0.05, 0.95), V(sx * 0.14, -0.3, 1.12), V(sx * 0.07, -0.48, 1.05)], (t) => 0.08 * (1 - t * 0.8), { radial: 6, seg: 6, bump: 0 }), chitin); body.add(f); }
  const legs = [];
  const legM = chitin.clone(); legM.color.set(0x4a4642);
  for (let k = 0; k < 8; k++) {
    const side = k < 4 ? 1 : -1, idx = k % 4, a = (idx - 1.5) * 0.42;
    const coxa = new THREE.Group(); coxa.rotation.order = 'YXZ'; coxa.position.set(side * 0.45, 0, 0.35 + (1.5 - idx) * 0.18); coxa.rotation.y = side * (Math.PI / 2) - side * a; body.add(coxa);
    const femLen = 1.7 + (idx === 0 || idx === 3 ? 0.35 : 0), tibLen = 2.2 + (idx === 0 ? 0.3 : 0);
    const femur = new THREE.Mesh(organicTube([V(0, 0, 0), V(0, 0.55, femLen * 0.45), V(0, 0.95, femLen)], (t) => 0.085 * (1 - t * 0.35), { radial: 7, seg: 8, bump: 0.08, sd: k }), legM); coxa.add(femur);
    const knee = new THREE.Group(); knee.position.set(0, 0.95, femLen); coxa.add(knee);
    const tibia = new THREE.Mesh(organicTube([V(0, 0, 0), V(0, -0.9, tibLen * 0.32), V(0, -2.5, tibLen * 0.5)], (t) => 0.06 * (1 - t * 0.7), { radial: 6, seg: 8, bump: 0.08, sd: k + 9 }), legM); knee.add(tibia);
    legs.push({ coxa, knee, side, base: coxa.rotation.y, phase: (idx % 2 === 0 ? 0 : Math.PI) + (side > 0 ? 0 : Math.PI) });
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, body, legs, abdomenMat: abdomen.material,
    animate(ph, speed) { const w = Math.min(1, speed / 3); for (const L of legs) { const s = Math.sin(ph + L.phase); L.coxa.rotation.y = L.base + s * 0.28 * w; L.coxa.rotation.x = -Math.max(0, Math.cos(ph + L.phase)) * 0.35 * w; L.knee.rotation.x = Math.max(0, Math.cos(ph + L.phase)) * 0.2 * w; } body.position.y = 1.55 + Math.sin(ph * 2) * 0.05 * w; abdomen.rotation.x = Math.sin(ph) * 0.05; },
    setFlash(k) { abdomen.material.emissive.setScalar(k); } };
}

// ------------------------------------------------------------------ Nerius the Evil Treant (插圖 04)
export function makeTreant() {
  const bark = barkTextures([84, 72, 62]);
  const barkM = mossify(new THREE.MeshStandardMaterial({ ...bark, roughness: 0.92, normalScale: new THREE.Vector2(1.6, 1.6) }), { amount: 0.85, low: 0.6, key: 'treant', color: 0x5f7b3b });
  barkM.map.repeat.set(1, 2); barkM.normalMap.repeat.set(1, 2);
  const g = new THREE.Group(), hips = new THREE.Group(); hips.position.y = 3.6; g.add(hips);
  const add = (parent, geo) => { const m = new THREE.Mesh(geo, barkM); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  // legs: thigh + shin bundles with root toes
  const legs = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sx * 0.9, 0, 0); hips.add(hip);
    add(hip, rootBundle(V(0, 0.2, 0), V(sx * 0.35, -1.9, 0.25), { count: 7, spread: 0.55, thick: 0.32, sd: sx * 2 }));
    const kn = new THREE.Group(); kn.position.set(sx * 0.35, -1.9, 0.25); hip.add(kn);
    add(kn, rootBundle(V(0, 0, 0), V(sx * 0.2, -1.75, -0.2), { count: 7, spread: 0.46, thick: 0.28, sd: sx * 3 + 1 }));
    const toes = []; for (let k = 0; k < 6; k++) { const a = -1.3 + k * 0.52 + (sx > 0 ? 0.2 : -0.2); toes.push(organicTube([V(sx * 0.2, -1.6, -0.2), V(sx * 0.2 + Math.sin(a) * 0.7, -1.78, -0.2 + Math.cos(a) * 0.7), V(sx * 0.2 + Math.sin(a) * 1.5, -1.72, -0.2 + Math.cos(a) * 1.5), V(sx * 0.2 + Math.sin(a) * 2.1, -1.8, -0.2 + Math.cos(a) * 2.2)], (t) => 0.16 * (1 - t * 0.85), { radial: 6, seg: 8, sd: k + sx })); }
    add(kn, merge(toes)); legs.push(hip);
  }
  // torso: hunched trunk of twisted roots, broad chest
  const torso = new THREE.Group(); hips.add(torso);
  add(torso, rootBundle(V(0, -0.2, 0), V(0, 3.3, 0.55), { count: 12, spread: 1.15, thick: 0.46, twist: 0.9, sd: 5, seg: 16 }));
  add(torso, organicTube([V(0, -0.2, 0), V(0, 1.4, 0.2), V(0, 3.0, 0.45)], (t) => 1.0 + Math.sin(t * Math.PI) * 0.45, { radial: 14, seg: 14, bump: 0.22, sd: 9 }));
  add(torso, rootBundle(V(-1.8, 3.05, 0.3), V(1.8, 3.05, 0.3), { count: 7, spread: 0.45, thick: 0.34, twist: 0.5, sd: 3 }));
  const arms = [];
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * 1.75, 3.0, 0.3); torso.add(sh);
    add(sh, rootBundle(V(0, 0, 0), V(sx * 0.4, -2.6, 0.35), { count: 6, spread: 0.38, thick: 0.26, sd: sx * 4 }));
    const el = new THREE.Group(); el.position.set(sx * 0.4, -2.6, 0.35); sh.add(el);
    add(el, rootBundle(V(0, 0, 0), V(sx * 0.1, -2.4, 0.5), { count: 6, spread: 0.3, thick: 0.21, sd: sx * 5 + 2, taper: 0.6 }));
    const claws = []; for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.3; claws.push(organicTube([V(sx * 0.1, -2.3, 0.5), V(sx * 0.1 + Math.sin(a) * 0.4, -3.0, 0.65 + Math.cos(a) * 0.1), V(sx * 0.1 + Math.sin(a) * 0.55, -3.7, 0.95), V(sx * 0.1 + Math.sin(a) * 0.5, -4.15, 1.4)], (t) => 0.11 * (1 - t * 0.92), { radial: 6, seg: 10, sd: k * 2 + sx })); }
    add(el, merge(claws));
    const spikes = []; for (let k = 0; k < 4; k++) spikes.push(organicTube([V(sx * 0.25, -0.5 - k * 0.5, 0.1), V(sx * (0.6 + k * 0.05), -0.2 - k * 0.5, -0.2), V(sx * (0.85 + k * 0.1), 0.2 - k * 0.45, -0.35)], (t) => 0.07 * (1 - t * 0.9), { radial: 5, seg: 6, sd: k }));
    add(sh, merge(spikes));
    sh.rotation.z = sx * 0.35; arms.push(sh);
  }
  // head: knotted face + antler crown with the red core (節瘤)
  const headG = new THREE.Group(); headG.position.set(0, 3.55, 0.75); torso.add(headG);
  add(headG, rootBundle(V(0, -0.5, -0.1), V(0, 0.9, 0.15), { count: 8, spread: 0.5, thick: 0.26, sd: 12 }));
  const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.4, 0.25), toneMapped: false });
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), eyeM); e.scale.set(1.6, 0.6, 0.5); e.position.set(sx * 0.2, 0.35, 0.48); headG.add(e); }
  const crown = new THREE.Group(); crown.position.set(0, 0.85, 0.1); headG.add(crown);
  const ant = [], tips = [];
  for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283; branchFan(V(Math.cos(a) * 0.35, 0, Math.sin(a) * 0.3), V(Math.cos(a) * 0.9, 1.4, Math.sin(a) * 0.6), 1.9 + rnd() * 0.6, 2, 0.1, k * 1.3 + 4, ant, tips); }
  add(crown, merge(ant));
  const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.35, 0.25), toneMapped: false });
  const cg = new THREE.IcosahedronGeometry(0.42, 2); { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); v.multiplyScalar(1 + PERLIN.noise(v.x * 5, v.y * 5, v.z * 5) * 0.25); p.setXYZ(i, v.x, v.y, v.z); } cg.computeVertexNormals(); }
  const core = new THREE.Mesh(cg, coreMat); core.position.set(0, 0.45, 0.05); crown.add(core);
  const coreLight = new THREE.PointLight(0xff3020, 30, 20, 2); coreLight.position.copy(core.position); crown.add(coreLight);
  // hanging moss strands on the arms
  const strandM = windify(new THREE.MeshStandardMaterial({ map: tex(strandCanvas()), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, color: 0x8a9a6a }), { strength: -0.1, key: 'tstrand' });
  for (const sh of arms) for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 1.2).translate(0, -0.6, 0), strandM); p.position.set((rnd() - 0.5) * 0.4, -0.6 - k * 0.5, (rnd() - 0.5) * 0.4); p.rotation.y = rnd() * 3; sh.add(p); }
  g.scale.setScalar(1.12);
  return { g, legs, arms, crown, core, coreMat, coreLight, barkM, torso };
}

// ================================================================== BOSS HALL (插圖 04 背景)
export function buildHall({ hall, pbr, arena, mobile }) {
  installHeightFog();
  const R = arena + 1;
  const stoneM = mossify(new THREE.MeshStandardMaterial({ ...pbr('castle_stone', [1, 1]), roughness: 0.9, color: 0xb0a698 }), { amount: 0.45, low: 0.5, key: 'hallstone', color: 0x4f5d36 });
  const floorM = new THREE.MeshStandardMaterial({ ...pbr('cobble', [14, 14]), roughness: 0.85, color: 0xb3aa9a });
  const ironM = new THREE.MeshStandardMaterial({ ...pbr('dark_iron', [1, 5]), metalness: 0.85, roughness: 0.5, color: 0x8a6a55 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 4, 72), floorM); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; hall.add(floor);
  const wallM = stoneM.clone(); wallM.side = THREE.BackSide; wallM.onBeforeCompile = stoneM.onBeforeCompile; wallM.customProgramCacheKey = stoneM.customProgramCacheKey;
  Object.assign(wallM, pbr('castle_stone', [26, 7]));
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R + 3.2, R + 3.2, 24, 72, 1, true), wallM); wall.position.y = 12; wall.receiveShadow = true; hall.add(wall);
  const domeM = wallM.clone(); domeM.onBeforeCompile = stoneM.onBeforeCompile; domeM.customProgramCacheKey = stoneM.customProgramCacheKey;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R + 3.2, 48, 16, 0, 6.283, 0, Math.PI / 2), domeM); dome.scale.y = 0.32; dome.position.y = 20; hall.add(dome);
  // arcade: pillars + arches + dark recesses, gallery balustrade above (插圖：拱廊兩層)
  const bays = 16, pil = [], arches = [], recess = [], balus = [];
  const archG = new THREE.TorusGeometry(1, 0.36, 8, 18, Math.PI); const pillarG = new THREE.BoxGeometry(1.5, 7.4, 1.5); pillarG.translate(0, 3.7, 0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0);
  for (let i = 0; i < bays; i++) {
    const a = (i / bays) * 6.283, a2 = ((i + 0.5) / bays) * 6.283, rr = R + 0.6;
    m4.compose(V(Math.cos(a) * rr, 0, Math.sin(a) * rr), q.setFromAxisAngle(up, -a), V(1, 1, 1)); pil.push(m4.clone());
    const span = 2 * rr * Math.sin(Math.PI / bays) - 1.5, half = span / 2;
    m4.compose(V(Math.cos(a2) * rr, 7.4, Math.sin(a2) * rr), q.setFromAxisAngle(up, Math.PI / 2 - a2), V(half, half * 0.9, 1)); arches.push(m4.clone());
    m4.compose(V(Math.cos(a2) * (rr + 1.9), 0, Math.sin(a2) * (rr + 1.9)), q.setFromAxisAngle(up, Math.PI / 2 - a2), V(span, 1, 1)); recess.push(m4.clone());
    for (let k = 0; k < 7; k++) { const ab = a + ((k + 0.5) / 7) * (6.283 / bays); m4.compose(V(Math.cos(ab) * (rr - 0.2), 11.4, Math.sin(ab) * (rr - 0.2)), q.identity(), V(1, 1, 1)); balus.push(m4.clone()); }
  }
  const IM = (geo, mat, list, cast = true) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = cast; im.receiveShadow = true; hall.add(im); return im; };
  IM(pillarG, stoneM, pil); IM(archG, stoneM, arches);
  const recG = new THREE.PlaneGeometry(1, 7.2); recG.translate(0, 3.6, 0); IM(recG, new THREE.MeshStandardMaterial({ color: 0x0d0b09, roughness: 1 }), recess, false);
  const ledge = new THREE.Mesh(new THREE.TorusGeometry(R + 0.1, 0.45, 6, 72), stoneM); ledge.rotation.x = Math.PI / 2; ledge.position.y = 10.6; ledge.scale.z = 0.6; hall.add(ledge);
  IM(new THREE.CylinderGeometry(0.1, 0.13, 1.1, 8).translate(0, 0, 0), stoneM, balus, false);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(R - 0.2, 0.12, 5, 72), stoneM); rail.rotation.x = Math.PI / 2; rail.position.y = 12.05; hall.add(rail);
  // central riveted iron pillar wrapped by roots (插圖：鉚釘鐵柱與纏繞的樹根)
  const pillar = new THREE.Group(); pillar.position.set(0, 0, -14); hall.add(pillar);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 22, 24), ironM); core.position.y = 11; core.castShadow = core.receiveShadow = true; pillar.add(core);
  const rivets = []; for (let y = 1; y < 21; y += 1.4) for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283 + (y % 2.8 ? 0.2 : 0); rivets.push(new THREE.Matrix4().compose(V(Math.cos(a) * 1.98, y, Math.sin(a) * 1.98), q.identity(), V(1, 1, 1))); }
  { const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), ironM, rivets.length); rivets.forEach((m, i) => im.setMatrixAt(i, m)); pillar.add(im); }
  for (let y = 2; y < 21; y += 4.5) { const band = new THREE.Mesh(new THREE.TorusGeometry(2.04, 0.12, 6, 32), ironM); band.rotation.x = Math.PI / 2; band.position.y = y; pillar.add(band); }
  const rootM = mossify(new THREE.MeshStandardMaterial({ ...barkTextures([70, 60, 52]), roughness: 0.95 }), { amount: 0.6, key: 'hallroot', low: 0.4 });
  const wraps = [];
  for (let k = 0; k < 6; k++) { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, a = k * 1.05 + t * 4.2; pts.push(V(Math.cos(a) * (2.25 + Math.sin(t * 9 + k) * 0.08), t * 19, Math.sin(a) * (2.25))); } wraps.push(organicTube(pts, (t) => 0.32 * (1 - t * 0.6), { radial: 8, seg: 40, sd: k })); }
  for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283, L = 6 + rnd() * 7; wraps.push(organicTube([V(Math.cos(a) * 2.2, 1.2, Math.sin(a) * 2.2), V(Math.cos(a) * 3.4, 0.2, Math.sin(a) * 3.4), V(Math.cos(a + 0.2) * L * 0.7, 0.05, Math.sin(a + 0.2) * L * 0.7), V(Math.cos(a + 0.35) * L, -0.2, Math.sin(a + 0.35) * L)], (t) => 0.4 * (1 - t * 0.85), { radial: 8, seg: 14, sd: k + 20 })); }
  const wm = new THREE.Mesh(merge(wraps), rootM); wm.castShadow = wm.receiveShadow = true; pillar.add(wm);
  // wall sconces on every other pillar
  const torches = [];
  const flameM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.7, 0.5), toneMapped: false });
  for (let i = 0; i < bays; i += 2) {
    const a = (i / bays) * 6.283, rr = R - 0.2;
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 0.6, 6), ironM); br.position.set(Math.cos(a) * rr, 4.4, Math.sin(a) * rr); hall.add(br);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.25, 8), ironM); cup.position.set(Math.cos(a) * rr, 4.75, Math.sin(a) * rr); hall.add(cup);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.62, 8), flameM); flame.position.set(Math.cos(a) * rr, 5.15, Math.sin(a) * rr); hall.add(flame);
    let light = null; if (!mobile || i % 4 === 0) { light = new THREE.PointLight(0xff9a40, 26, 24, 2); light.position.set(Math.cos(a) * (rr - 1), 5.3, Math.sin(a) * (rr - 1)); hall.add(light); }
    torches.push({ flame, light, phase: rnd() * 6 });
  }
  const shaftM = new THREE.MeshBasicMaterial({ color: 0xe8e2d4, alphaMap: tex(shaftCanvas(), [1, 1], false), transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const crack = new THREE.SpotLight(0xe8e2d4, 70, 40, 0.34, 0.75, 1.6); crack.position.set(4, 21.5, 2); crack.target.position.set(0, 0, 0);
  crack.castShadow = true; crack.shadow.mapSize.set(mobile ? 512 : 1024, mobile ? 512 : 1024); hall.add(crack, crack.target);
  const poisonLight = new THREE.PointLight(0x7dff5a, 0, 30, 2); poisonLight.position.y = 2; hall.add(poisonLight);
  // green ground haze: two counter-rotating noise discs hugging the floor (插圖：地面綠色毒霧)
  const hazeTex = tex(canvas(256, 256, (g, w, h) => { const img = g.createImageData(w, h), d = img.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = PERLIN.noise(x * 0.03, y * 0.03, 1.1) * 0.6 + PERLIN.noise(x * 0.08, y * 0.08, 5) * 0.4; const i = (y * w + x) * 4; d[i] = 170; d[i + 1] = 205; d[i + 2] = 150; d[i + 3] = Math.max(0, n + 0.12) * 230; } g.putImageData(img, 0, 0); }), [3, 3]);
  const hazeM = new THREE.MeshBasicMaterial({ map: hazeTex, transparent: true, opacity: 0.22, depthWrite: false });
  const hazes = [0.12, 0.5].map((y, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(R + 3, 48), hazeM); m.rotation.x = -Math.PI / 2; m.position.y = y; hall.add(m); return m; });
  function update(dt, now) {
    uTime.value = now;
    torches.forEach(T => { const f = 0.85 + Math.sin(now * 13 + T.phase) * 0.08 + Math.sin(now * 29 + T.phase * 2) * 0.05; T.flame.scale.set(1, f, 1); if (T.light) T.light.intensity = 24 * f; });
    hazes[0].rotation.z += dt * 0.02; hazes[1].rotation.z -= dt * 0.015; hazeM.opacity = 0.2 + Math.sin(now * 0.5) * 0.04;
  }
  return { torches, crack, poisonLight, update };
}
