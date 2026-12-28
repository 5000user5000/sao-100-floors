// 洛棠、貝蘭、荷妲、塔維的近看細節：髮絲反光，布料經緯和皮革顆粒。做法和主角（avatar.js）共用，走遠自己淡掉
import { grain, BUMP, hairLook } from './avatar.js';
export function folkLook(model) {
  const M = {}; model.traverse(o => { if (o.isMesh) M[o.name] = o; }); if (!M.Hair || !M.Body) return;
  hairLook(M.Hair); M.Hair.castShadow = false; // 底下的頭本來就有影子
  const e = M.Body.skeleton.boneInverses[0].elements, K = { value: Math.hypot(e[0], e[1], e[2]) }, tex = { value: grain() }, m = M.Body.material = M.Body.material.clone();
  m.customProgramCacheKey = () => 'folkBody'; m.onBeforeCompile = s => {
    s.uniforms.avK = K; s.uniforms.avT = tex; s.vertexShader = 'uniform float avK; varying vec3 avP,avN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\navP=position*avK; avN=normal;'); s.fragmentShader = 'varying vec3 avP,avN; uniform sampler2D avT;\n' + BUMP + '\n' + s.fragmentShader
      // 皮膚不加紋路：偏紅、偏亮、不金屬的地方算皮膚
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      vec3 fkC=diffuseColor.rgb; float fkSkin=smoothstep(.34,.52,fkC.r)*smoothstep(1.18,1.42,fkC.r/max(fkC.g,.01))*smoothstep(1.05,1.25,fkC.g/max(fkC.b,.01)); float avCloth=smoothstep(.62,.80,roughnessFactor)*(1.-metalnessFactor)*(1.-fkSkin),avLea=(1.-smoothstep(.62,.80,roughnessFactor))*(1.-metalnessFactor)*(1.-fkSkin); vec3 avG=avTri(avT,avP*vec3(40.),normalize(avN)); vec3 fkW=fwidth(avP); float avH=(mix(avG.g,avG.r,avCloth/max(avCloth+avLea,.001))-.62)*(1.-smoothstep(.16,.42,max(fkW.x,max(fkW.y,fkW.z))*640.)); // 紋路細過畫素就收掉，不出摩爾紋
      diffuseColor.rgb*=1.+avH*(avCloth*.34+avLea*.20); roughnessFactor=clamp(roughnessFactor-avH*avLea*.22,.08,1.);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=avBump(-vViewPosition,normal,avH*(avCloth*.00028+avLea*.00012));');
  };
}
