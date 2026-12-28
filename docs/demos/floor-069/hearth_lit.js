// Floor 069 · MIT · AI-assisted · @luckystar7810
// 爐心三個模型的材質步驟，hearth_viewer.html 和試走頁共用。遊戲載入時也要做同一步。
import * as THREE from 'three';
/** 爐火明暗的共用 uniform，1 是原本亮度。 */
export const flicker = { value: 1 };
/** 燈光圖乘上真正的底色貼圖。
 *  燈光圖沒有方向，所以再用法線對主要光源的夾角補回石面凹凸，並給金屬一點反光。
 *  more 可以再改 shader：{ key, edit(s) }，key 要能分辨不同的改法。 */
export function litByMap(m, more) {
  const lit = m.userData.lightMapInEmissive; if (!lit && !more) return;
  const from = lit && { value: new THREE.Vector3(...m.userData.lightFrom) }; if (lit) m.emissive.set(1, 1, 1);
  m.onBeforeCompile = s => {
    if (lit) { s.uniforms.uFlicker = flicker; s.uniforms.uFrom = from;
      s.fragmentShader = 'uniform float uFlicker; uniform vec3 uFrom;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 hv = normalize(vViewPosition), hl = normalize((viewMatrix * vec4(uFrom, 1.)).xyz + vViewPosition), hh = normalize(hl + hv);
        float relief = clamp((.45 + max(dot(normal, hl), 0.)) / (.45 + max(dot(nonPerturbedNormal, hl), 0.)), .35, 1.7);
        float sh = exp2(9. * (1. - roughnessFactor) + 1.), sp = min(pow(max(dot(normal, hh), 0.), sh) * (sh + 2.) / 8., 6.);
        totalEmissiveRadiance *= uFlicker * (diffuseColor.rgb * relief * (1. - .6 * metalnessFactor) + mix(vec3(.04), diffuseColor.rgb, metalnessFactor) * sp); }`); }
    more?.edit(s);
  };
  m.customProgramCacheKey = () => `hearth-lit-v3:${lit ? 1 : 0}:${more?.key || ''}`;
}
