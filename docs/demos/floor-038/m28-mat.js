// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M28 重要建築：共用材質（每種一個，所有建築共用）。human_reviewed: false
// 沒有新素材：石、木、鋪石、灰泥法線取自 floor-001/textures/pbr（CC0，本層 M13 起已使用）；切石砌縫、風化、水痕是著色器程序圖樣。
// 頂點色＝想要的反照率（線性）；貼圖先除以自身平均色，只貢獻紋理。aX＝(離地高, 粗糙度, 金屬度)。
const N = `
varying vec3 vX28; varying vec3 vP28; varying vec3 vN28; varying vec3 vU28; varying vec3 vV28;
float h28(vec2 p) { p = mod(p, 311.0); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n28(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h28(i), h28(i + vec2(1.0, 0.0)), f.x), mix(h28(i + vec2(0.0, 1.0)), h28(i + vec2(1.0, 1.0)), f.x), f.y); }
`;
const WEATHER = `
	{ vec2 w = abs(vN28.y) > 0.7 ? vP28.xz : vec2(abs(vN28.x) > abs(vN28.z) ? vP28.z : vP28.x, vP28.y); float a = n28(w * 0.45), b = n28(w * 2.1 + 7.0), d = n28(w * 9.0);
	  diffuseColor.rgb *= 0.90 + 0.16 * a + 0.05 * b + 0.05 * d;
	  float st = n28(vec2(w.x * 3.1, w.y * 0.20)) * n28(vec2(w.x * 8.0 + 3.0, w.y * 0.4)); diffuseColor.rgb *= 1.0 - WS * smoothstep(0.34, 0.66, st) * step(abs(vN28.y), 0.7);
	  float lo = 1.0 - smoothstep(0.0, 1.5, vX28.x + (b - 0.5) * 0.9); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.80, 0.77, 0.70), lo * 0.8); }`;

import { GLSL30, ST, loadStone30 } from './m30-stone.js';
// stone：true＝自己產生 M30 石紋、{ tex }＝沿用城裡已載入的那一份、false＝舊石牆
export async function materials28(T, { aniso = 8, base = import.meta.url, stone = true } = {}) {
  const tl = new T.TextureLoader(), once = (s, k) => new Promise((ok, no) => tl.load(new URL(`../floor-001/textures/pbr/${s}_${k}.webp`, base).href, (t) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = k === 'diff' ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = aniso; ok(t); }, undefined, () => no(new Error(`貼圖載入失敗：${s}_${k}`)))), load = async (s, k) => { for (let i = 0; ; i++) try { return await once(s, k); } catch (e) { if (i >= 3) throw e; await new Promise((r) => setTimeout(r, 300 * 2 ** i)); } }; // 本機伺服器忙時偶爾拒絕連線：最多重試三次
  const avg = (img) => { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data, q = new T.Color(), s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { q.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, T.SRGBColorSpace); s[0] += q.r; s[1] += q.g; s[2] += q.b; } return s.map((v) => v / 256); };
  const [sd, sn, cd, cn, wd, wn, pn, rd, rn] = await Promise.all([load('castle_stone', 'diff'), load('castle_stone', 'nor'), load('cobble', 'diff'), load('cobble', 'nor'), load('oak_wood', 'diff'), load('oak_wood', 'nor'), load('plaster', 'nor'), load('roof', 'diff'), load('roof', 'nor')]);
  const lum = (img) => { const a = avg(img); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }, out = {};
  const make = (name, { map = null, nor = null, ns = 1, rough = 0.9, side = T.FrontSide, soft = 1, weather = 0, extra = '', nextra = '', rextra = '', fill = 0.1, env = 1 }) => {
    const m = new T.MeshStandardMaterial({ name: `m28-${name}`, vertexColors: true, map, normalMap: nor, roughness: rough, metalness: 0, side, shadowSide: T.DoubleSide, envMapIntensity: env }); m.normalScale.set(ns, ns); const L = map ? lum(map.image) : 1;
    m.onBeforeCompile = (s) => {
      s.vertexShader = `attribute vec3 aX;\nvarying vec3 vX28; varying vec3 vP28; varying vec3 vN28; varying vec3 vU28; varying vec3 vV28;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvX28 = aX; vP28 = position; vN28 = normal; vec3 a28 = abs(normal); vU28 = normalMatrix * (a28.x > a28.z && a28.y <= 0.7 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0)); vV28 = normalMatrix * (a28.y > 0.7 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0));');
      // 貼圖只取明暗（去色，除以平均亮度），顏色全由頂點色決定，才能與街景的石灰岩色調一致
      const mp = map ? `\n\tfloat t28 = dot(texture2D(map, vMapUv).rgb, vec3(0.2126, 0.7152, 0.0722)) / ${L.toFixed(4)}; diffuseColor.rgb *= mix(1.0, clamp(t28, 0.0, 2.2), ${soft.toFixed(2)});` : '';
      s.fragmentShader = (N + s.fragmentShader).replace('#include <map_fragment>', mp).replace('#include <color_fragment>', `#include <color_fragment>\n${extra}${weather ? WEATHER.replace('WS', weather.toFixed(2)) : ''}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rextra}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${nextra}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.94, 0.84) * ${fill.toFixed(3)};`); // 與街景相同的暖色間接光
    };
    m.customProgramCacheKey = () => `m28-${name}`; out[name] = m; return m;
  };
  // 切石：每皮 0.46 m、塊長 0.9–1.3 m、縫 12 mm；逐塊明暗與色偏
  const BLK = `
	vec2 q28 = vP28.xy; if (abs(vN28.x) > abs(vN28.z)) q28 = vP28.zy; if (abs(vN28.y) > 0.7) q28 = vP28.xz; float r28 = floor(q28.y / 0.46), k28 = 0.92 + 0.36 * h28(vec2(r28, 3.0)), o28 = h28(vec2(r28, 9.0)); vec2 c28 = vec2(q28.x / k28 + o28, q28.y / 0.46), i28 = floor(c28), f28 = fract(c28); vec2 e28 = min(f28, 1.0 - f28) * vec2(k28, 0.46), fw28 = max(vec2(fwidth(q28.x), fwidth(q28.y)), 1e-4);
	float j28 = 1.0 - smoothstep(0.006, 0.014 + max(fw28.x, fw28.y), min(e28.x, e28.y)), fd28 = clamp(0.03 / max(fw28.x, fw28.y), 0.0, 1.0); j28 *= fd28;`;
  let s30 = null; if (stone) try { s30 = stone.tex ? stone : await loadStone30(T); } catch (e) { console.warn('[M30] 石紋未啟用，沿用舊石牆', e); }
  // M30：切石＝01 整齊方石、亂石＝04；顏色仍由頂點色決定。uv 是公尺÷tile（同 m28-kit 的 TILE）。st 可換成 07／08（例如宅邸區的建物）
  const S30 = (name, tile, st, rough) => { make(name, { nor: pn, ns: 1, rough, weather: 0.12, extra: `\t{ vec2 p = vNormalMapUv * ${tile.toFixed(2)}; diffuseColor.rgb *= st30(p, ${st.toFixed(1)}, dFdx(p), dFdy(p), n30s); }`, nextra: '\tnormal = normalize(tbn * n30s);' }); const m = out[name], f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); s.uniforms.h30 = { value: s30.tex }; s.fragmentShader = `${GLSL30}\nvec3 n30s;\n${s.fragmentShader}`; }; m.customProgramCacheKey = () => `m28-${name}-s30-${st}`; };
  if (s30) { S30('ashlar', 1, ST.ashlar, 0.88); S30('rubble', 2.6, ST.rubble, 0.93); } else make('ashlar', { map: sd, soft: 0.16, nor: pn, ns: 0.6, rough: 0.88, weather: 0.16, extra: `${BLK}\n\t{ float a = h28(i28 + 0.5), b = h28(i28 + 7.5); diffuseColor.rgb *= 0.88 + 0.22 * a; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.97, 0.86), b * 0.7); diffuseColor.rgb *= 1.0 - 0.42 * j28; }`, nextra: '\n\t{ vec2 b = (step(vec2(0.5), f28) * 2.0 - 1.0) * (1.0 - smoothstep(vec2(0.0), vec2(0.03), e28)) * fd28; normal = normalize(normal + 0.45 * (normalize(vU28) * b.x + normalize(vV28) * b.y)); }' });
  if (!s30) make('rubble', { map: sd, soft: 0.6, nor: sn, ns: 0.9, rough: 0.92, weather: 0.12 });
  make('plaster', { nor: pn, ns: 0.7, rough: 0.9, weather: 0.13 });
  make('roof', { map: rd, soft: 0.22, nor: rn, ns: 0.25, rough: 0.82, extra: '\n\t{ float a = n28(vP28.xz * 0.7 + vP28.y), b = n28(vP28.xz * 5.0); diffuseColor.rgb *= 0.84 + 0.24 * a; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.27, 0.19), 0.35 * smoothstep(0.62, 0.9, b * 0.6 + a * 0.5)); }' });
  make('wood', { map: wd, soft: 0.55, nor: wn, ns: 0.6, rough: 0.72 });
  make('paint', { rough: 1, side: T.DoubleSide, rextra: '\n\troughnessFactor = vX28.y;' });
  out.paint.metalness = 1; { const f = out.paint.onBeforeCompile; out.paint.onBeforeCompile = (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n\tmetalnessFactor = vX28.z;'); }; }
  make('glass', { rough: 0.12, fill: 0.02, env: 1.5, extra: '\n\t{ float a = n28(vP28.xz * 1.7 + vP28.y * 1.3); diffuseColor.rgb *= 0.75 + 0.6 * a; }' });
  make('leaf', { rough: 0.85, side: T.DoubleSide, fill: 0.14, env: 0.5 });
  make('pave', { map: cd, soft: 0.6, nor: cn, ns: 0.8, rough: 0.9, extra: '\n\tdiffuseColor.rgb *= 0.88 + 0.22 * n28(vP28.xz * 0.6);' });
  out.pave.polygonOffset = true; out.pave.polygonOffsetFactor = -1; out.pave.polygonOffsetUnits = -2;
  return out;
}
