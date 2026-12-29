// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M27 近景房屋套件：材質。human_reviewed: false
// 沒有新素材：檢視頁自行載入 floor-001/textures/pbr（CC0，M13 已使用）組成與街景同名同調的 m13-* 材質；接進城時直接用街景既有的那一份。
// 著色器以 m25-houses 的材質為底（同一份 GLSL），在固定接點補三種表面（玻璃、陶瓦、漆木）與牆面風化，並加上遠近互補抖動。接點不在時丟出錯誤，由呼叫端退回 m25。
const PBR = { plaster: ['#eadfc8', 0.8], castle_stone: ['#cdc2a8', 1], roof: ['#c56f47', 1], oak_wood: ['#9b6b43', 0.9], cobble: ['#b6aa92', 1] };

import { loadStone30 } from './m30-stone.js';
export async function loadSrc(T, base = import.meta.url, stone = false) {
  const tl = new T.TextureLoader(), out = {}, load = async (s, k) => { for (let i = 0; ; i++) try { return await get(s, k); } catch (e) { if (i > 2) throw e; await new Promise((r) => setTimeout(r, 400 * (i + 1))); } }, get = (s, k) => new Promise((ok, no) => tl.load(new URL(`../floor-001/textures/pbr/${s}_${k}.webp`, base).href, (t) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.flipY = false; t.colorSpace = k === 'diff' ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; ok(t); }, undefined, () => no(new Error(`貼圖載入失敗：${s}_${k}.webp`))));
  const avg = (img) => { const cv = document.createElement('canvas'); cv.width = cv.height = 16; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data, t = new T.Color(), a = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { t.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, T.SRGBColorSpace); a[0] += t.r / 256; a[1] += t.g / 256; a[2] += t.b / 256; } return a; };
  await Promise.all(Object.entries(PBR).map(async ([n, [h, ns]]) => { const [map, normalMap, roughnessMap] = await Promise.all(['diff', 'nor', 'rough'].map((k) => load(n, k))), m = new T.MeshStandardMaterial({ name: `m13-${n}`, map, normalMap, roughnessMap, roughness: 1 }), t = new T.Color(h), a = avg(map.image), f = (v, w) => T.MathUtils.clamp(v / Math.max(w, 0.03), 0.25, 3); m.normalScale.set(ns, -ns); m.color.setRGB(f(t.r, a[0]), f(t.g, a[1]), f(t.b, a[2])); out[m.name] = m; }));
  if (stone) try { out.m30 = await loadStone30(T); } catch (e) { console.warn('[M30] 石紋未啟用，沿用舊石牆', e); } // 石牆改用 M30 的四種石紋；灰泥的髒污仍取 castle_stone
  return out;
}

// fade＝Vector4(近, 遠, 手動值（<0＝依距離）, 0)。side 1＝近景級（近處出現）、-1＝遠景級（同一像素互補，兩級加起來剛好蓋滿，不會透也不會疊）
export function fadeMat(T, m25, fade, side, rich) {
  const m = new T.MeshStandardMaterial({ name: `m27-${side > 0 ? 'near' : 'far'}${rich ? '-rich' : ''}`, roughness: 0.9, metalness: 0, side: T.DoubleSide }), need = (s, a, b) => { if (!s.includes(a)) throw new Error(`M27：m25 著色器接點不見了：${a.slice(0, 50)}`); return s.replace(a, () => b); };
  m.onBeforeCompile = (sh, r) => {
    m25.onBeforeCompile(sh, r); sh.uniforms.f27 = { value: fade };
    sh.vertexShader = need(sh.vertexShader, 'vD25 = 1.0 - smoothstep(h25D.x, h25D.y, distance(instanceMatrix[3].xyz, cameraPosition)); if (vD25 <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);', '');
    let f = need(sh.fragmentShader, 'if (vD25 < 1.0 && ign25(gl_FragCoord.xy) >= vD25) discard;', `{ float q27 = f27.z >= 0.0 ? f27.z : 1.0 - smoothstep(f27.x, f27.y, length(vViewPosition)); if (${side > 0 ? 'ign25(gl_FragCoord.xy) >= q27' : 'ign25(gl_FragCoord.xy) < q27'}) discard; }`);
    f = `uniform vec4 f27;\nfloat h27(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nfloat n27(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q); return mix(mix(h27(i), h27(i + vec2(1.0, 0.0)), q.x), mix(h27(i + vec2(0.0, 1.0)), h27(i + 1.0), q.x), q.y); }\n${f}`;
    if (rich) f = need(f, 'diffuseColor.rgb = c; }', `
	if (k == 0) { float a = n27(u * 5.0 + sd * 19.0 + vH25.r * 41.0), b = n27(u * 31.0); c *= 0.91 + 0.11 * a + 0.07 * b; }
	else if (k == 1) { float a = n27(u * vec2(0.55, 0.42) + sd * 31.0), b = n27(u * 2.7 + sd * 17.0), d = n27(u * 11.0), lo = 1.0 - smoothstep(0.3, 2.1, u.y + (a - 0.5) * 1.6), tp = smoothstep(4.0, 7.0, u.y);
		float st = n27(vec2(u.x * 3.4 + sd * 9.0, u.y * 0.22)) * n27(vec2(u.x * 9.0, u.y * 0.35 + 4.0)); c *= 1.0 - ${m25.userData.s30 ? '0.14 * (0.25 + 0.75 * sb / 15.0)' : '0.12'} * smoothstep(0.30, 0.62, st) - 0.07 * (b - 0.5);
${m25.userData.s30 ? '}' : `		float w = a * 0.66 + b * 0.28 + d * 0.06 + 0.12 * lo - 0.10 * fract(sd * 7.0), ed = smoothstep(0.715, 0.73, w), ri = smoothstep(0.70, 0.715, w) - ed; vec2 s = u * 0.37 * fl + sd; vec2 dx = dFdx(u) * 0.37 * fl, dy = dFdy(u) * 0.37 * fl; vec3 sto = textureGrad(h25S, s, dx, dy).rgb * h25s * 0.9; sto = mix(vec3(dot(sto, vec3(0.3, 0.5, 0.2))) * vec3(1.05, 1.0, 0.88), sto, 0.4);
		c = mix(c, sto, ed); c *= 1.0 - 0.22 * ri; if (ed > 0.5) { n25 = textureGrad(h25SN, s, dx, dy).xyz * 2.0 - 1.0; n25.xy *= vec2(1.1, -1.1); d25x = dx; d25y = dy; }
}`}
	else if (k == 2) { float a = n27(u * 0.6 + sd * 13.0), b = n27(u * 3.1); c *= ${m25.userData.s30 ? '0.96 + 0.08' : '0.90 + 0.20'} * a; c = mix(c, c * vec3(0.72, 0.78, 0.55), ${m25.userData.s30 ? '0.28' : '0.55'} * smoothstep(0.55, 0.8, a * 0.5 + b * 0.5) * (1.0 - smoothstep(0.0, 1.4, u.y))); }
	else if (k == 13) { vec2 p = u * vec2(W, H); float cu = sd > 0.42 ? smoothstep(0.10 + 0.12 * sd, 0.06 + 0.12 * sd, abs(abs(p.x - W * 0.5) - W * 0.36)) * (0.75 + 0.25 * sin(p.x * 70.0)) : 0.0; vec3 vd = normalize(vViewPosition), nn = normalize(vNormal); float fr = pow(1.0 - clamp(abs(dot(vd, nn)), 0.0, 1.0), 3.0);
		vec3 rf = reflect(-vd, nn), g = vec3(0.030, 0.038, 0.044); g = mix(g, vec3(0.055, 0.05, 0.04), smoothstep(0.35, 0.0, p.y)); g = mix(g, vec3(0.42, 0.39, 0.33), cu * 0.6); g = mix(g, vec3(1.0, 0.72, 0.36) * mix(0.6, 1.0, u.y) * (1.0 - 0.2 * cu), lit * 0.9); g *= mix(0.55, 1.0, smoothstep(0.0, 0.2, H - p.y));
		float sk = 0.10 + 0.75 * fr, wv = n27(p * 2.2 + rf.xz * 3.0); g += vec3(0.42, 0.56, 0.70) * sk * mix(0.45, 1.0, wv) * (1.0 - 0.8 * lit) * 0.55; c = g * (H > 0.6 ? 1.0 : 1.0) * mix(vec3(1.0), vH25, 0.5); g25 = lit; e25 = vec3(1.0, 0.62, 0.26) * lit * 0.30; r25 = 0.12;
		if (lit > 0.5 && vH25.b < 0.35) { float f = smoothstep(1.05, 0.25, u.y + abs(u.x - 0.5) + 0.7 * n27(vec2(u.x * 7.0, u.y * 3.0)) - 0.25); c = mix(vec3(0.03, 0.015, 0.01), mix(vec3(0.75, 0.10, 0.01), vec3(1.0, 0.50, 0.10), f), f); e25 = c * 1.4 * f; } }
	else if (k == 12) { vec2 p = u * vec2(W, H); float sy = mod(p.y, 0.44), ro = floor(p.y / 0.44), sx = 0.15 + 0.07 * h27(vec2(ro, sd * 9.0)), id = floor(p.x / sx), q = h27(vec2(id, ro) + sd * 37.0), th = 0.12 + 0.20 * h27(vec2(id + 3.0, ro * 7.0 + sd)), hw = 0.32 + 0.14 * q, x = abs(fract(p.x / sx) - 0.5);
		vec3 bg = vec3(0.16, 0.10, 0.055) * (0.75 + 0.35 * n27(vec2(p.x * 9.0, p.y * 1.5))), ic = mix(mix(vec3(0.50, 0.24, 0.12), vec3(0.62, 0.50, 0.28), h27(vec2(q, 2.0))), mix(vec3(0.16, 0.30, 0.34), vec3(0.24, 0.32, 0.16), h27(vec2(q, 5.0))), step(0.55, h27(vec2(q, 8.0))));
		float it = step(x, hw * mix(1.0, 0.45, step(th * 0.72, sy - 0.04) * step(0.5, q))) * step(0.04, sy) * step(sy, 0.04 + th) * step(0.18, q); c = mix(bg, ic * (0.7 + 0.5 * (0.5 - x)), it); c = mix(c, vec3(0.30, 0.19, 0.10), step(sy, 0.04)); c *= mix(0.55, 1.0, smoothstep(0.0, 0.16, 0.44 - sy)); float gl = exp(-1.6 * abs(p.y - H * 0.72)) * 0.8 + 0.45; c *= gl; e25 = c * vec3(1.0, 0.78, 0.48) * 0.9; g25 = 0.35; r25 = 0.9; }
	else if (k == 14) { float a = n27(u * vec2(3.0, 5.0) + vH25.r * 57.0), b = n27(u * 23.0 + vH25.g * 91.0); c *= 0.80 + 0.26 * a + 0.12 * b; float li = smoothstep(0.62, 0.78, n27(vH25.rg * 313.0 + u * 5.0)); c = mix(c, vec3(0.42, 0.40, 0.30), li * 0.38); r25 = 0.86; }
	else if (k == 15) { float a = n27(u * vec2(26.0, 2.2) + sd * 40.0), b = n27(u * 7.0 + sd * 11.0); c *= 0.88 + 0.22 * a; c *= 1.0 + 0.22 * smoothstep(0.80, 0.95, b * 0.7 + a * 0.4); r25 = 0.68; }
	diffuseColor.rgb = c; }`);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `m27-${side}-${rich ? 1 : 0}${m25.userData.s30 ? 's' : ''}`; m.userData.glow23 = 'g25'; return m;
}

export function paneMat(T, fade) { // 店面玻璃：整批一個透明網格，跟著近景級一起抖動漸顯
  const m = new T.MeshStandardMaterial({ name: 'm27-pane', color: '#cfe0e6', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: T.DoubleSide });
  m.onBeforeCompile = (sh) => { sh.uniforms.f27 = { value: fade }; sh.fragmentShader = `uniform vec4 f27;\n${sh.fragmentShader.replace('#include <map_fragment>', '{ float q27 = f27.z >= 0.0 ? f27.z : 1.0 - smoothstep(f27.x, f27.y, length(vViewPosition)); if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= q27) discard; }\n\tdiffuseColor.a = mix(0.10, 0.75, pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normalize(vNormal))), 0.0, 1.0), 3.0));')}`; };
  m.customProgramCacheKey = () => 'm27-pane'; return m;
}
