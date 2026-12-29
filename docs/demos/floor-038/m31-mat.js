// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M31 近景級與 m25 級的互補抖動（每棟一個開關值）。human_reviewed: false
// 同一像素：近景級畫 ign < q、m25 級畫 ign ≥ q；q＝距離漸變（m27 的 fadeMat）× 這棟的狀態值（0＝還沒載入，1＝可用，中間＝剛載入時的 0.5 秒漸入）。兩級加起來剛好蓋滿。
// 狀態值存在 64×64 的小貼圖，頂點用 a31（棟號）去讀，所以整城共用一個材質、換狀態只改一個位元組。
import { fadeMat, paneMat } from './m27-mat.js';
const VERT = '#include <project_vertex>\n\tvN31 = texelFetch(t31, ivec2(int(a31 + 0.5) & 63, int(a31 + 0.5) >> 6), 0).r;', HEAD = 'attribute float a31; uniform sampler2D t31; varying float vN31;\n', CUT = 'if (vD25 < 1.0 && ign25(gl_FragCoord.xy) >= vD25) discard;';
const Q0 = 'f27.z >= 0.0 ? f27.z : 1.0 - smoothstep(f27.x, f27.y, length(vViewPosition))', Q1 = `(${Q0}) * vN31`;
const need = (s, a, b) => { if (!s.includes(a)) throw new Error(`M31：著色器接點不見了：${a.slice(0, 50)}`); return s.replace(a, () => b); };

export function mats31(T, m25, S) { // S＝{ on, tex, fade }
  const f0 = m25.onBeforeCompile, k0 = m25.customProgramCacheKey; let raw = false; // raw：近景級正在借用 m25 的原始程式
  const vert = (sh) => { sh.uniforms.t31 = { value: S.tex }; sh.vertexShader = `${HEAD}${need(sh.vertexShader, '#include <project_vertex>', VERT)}`; };
  m25.onBeforeCompile = function (sh, r) { f0.call(this, sh, r); if (raw || !S.on) return; vert(sh); sh.uniforms.f27 = { value: S.fade }; sh.fragmentShader = `uniform vec4 f27; varying float vN31;\n${need(sh.fragmentShader, CUT, `${CUT}\n\tif (vN31 > 0.0 && ign25(gl_FragCoord.xy) < ${Q1}) discard;`)}`; };
  m25.customProgramCacheKey = function () { return `${k0.call(this)}${S.on ? '|n31' : ''}`; };
  const wrap = (m, name) => { const f = m.onBeforeCompile, k = m.customProgramCacheKey(); m.name = name; m.onBeforeCompile = (sh, r) => { raw = true; try { f.call(m, sh, r); } finally { raw = false; } vert(sh); sh.fragmentShader = `varying float vN31;\n${need(sh.fragmentShader, Q0, Q1)}`; }; m.customProgramCacheKey = () => `${k}|n31|${m25.customProgramCacheKey()}`; return m; };
  const near = wrap(fadeMat(T, m25, S.fade, 1, true), 'm31-near'), pane = wrap(paneMat(T, S.fade), 'm31-pane');
  for (const m of [m25, near, pane]) { const L = T.ShaderLib.standard; m.onBeforeCompile({ uniforms: {}, vertexShader: L.vertexShader, fragmentShader: L.fragmentShader }, null); } // 先空跑一次：接點對不上在這裡就丟例外，不會等到畫面上才壞
  return { near, pane, off() { const k = m25.customProgramCacheKey; m25.customProgramCacheKey = () => `${k.call(m25)}|off31`; m25.needsUpdate = true; } }; // off：S.on 已設 false，換一個快取鍵強迫重編成原本的 m25
}
