// ai_assisted: true · human_reviewed: false
// Bind-space details stay on a moving sleeve or claw. Filter the weave with
// screen derivatives so threads disappear before they alias in the distance.
const fitted = new WeakSet();
export function finish(material, kind = 'cloth') {
  if (!material?.isMeshStandardMaterial || fitted.has(material)) return;
  fitted.add(material);
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-brine-' + kind;
  material.onBeforeCompile = (s,renderer) => {
    before.call(material,s,renderer);
    s.vertexShader = 'varying vec3 vRest;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = 'varying vec3 vRest;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\n'+(kind==='shell' ? CHITIN : kind==='hair' ? SILK : TWILL));
  };
  material.needsUpdate = true;
}

const SILK = /* glsl */`
{
  float velvet = pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
  diffuseColor.rgb += vec3(.011,.017,.028)*velvet;
  roughnessFactor = mix(roughnessFactor,.51,velvet*.32);
}`;
const TWILL = /* glsl */`
{
  vec2 thread = vec2(vRest.x+.61*vRest.z,vRest.y-.42*vRest.z);
  float zoom = 1.-smoothstep(.001,.006,length(fwidth(thread)));
  float spin = sin(dot(thread,vec2(768.,-460.)));
  float weft = spin*cos(dot(thread,vec2(390.,735.)));
  float folds = sin(dot(thread,vec2(52.,17.))+sin(thread.y*38.));
  float soft = (1.-metalnessFactor)*smoothstep(.30,.75,roughnessFactor);
  float dark = 1.-smoothstep(.16,.53,max(diffuseColor.r,diffuseColor.g));
  float nap = soft*dark;
  float rim = pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
  diffuseColor.rgb *= 1.+nap*(.17*zoom*weft+.07*folds);
  diffuseColor.rgb += vec3(.045,.051,.063)*rim*nap;
  roughnessFactor = clamp(roughnessFactor+.085*zoom*weft*nap
    +metalnessFactor*(.065*zoom*spin+.047*folds),.16,1.);
}`;
const CHITIN = /* glsl */`
{
  vec2 p = vec2(vRest.x+.51*vRest.y,vRest.z-.67*vRest.y);
  float zoom = 1.-smoothstep(.03,.10,length(fwidth(p)));
  float ridge = sin(24.*p.x + 4.*sin(p.y*6.)+sin(p.x*13.));
  vec3 q = fract(vRest*vec3(5.23,8.45,3.41));
  q += dot(q,q.yzx+19.31);
  float grit = fract((q.x+q.y)*q.z)-.5;
  float pearl = smoothstep(.24,.72,diffuseColor.r);
  float rim = pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),2.);
  diffuseColor.rgb *= mix(vec3(.67,.77,.82),vec3(1.11,1.04,.91),pearl);
  diffuseColor.rgb *= 1.+zoom*(.16*grit+.11*ridge);
  diffuseColor.rgb += rim*vec3(.02,.055,.063);
  roughnessFactor = clamp(.24+.34*pearl+.25*roughnessFactor+zoom*(.09*grit+.05*ridge),.24,.86);
  metalnessFactor *= .46;
}`;
