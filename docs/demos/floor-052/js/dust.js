// 頂面的薄霜與麥粉：接在共用材質（fabric.js）後面。懸穀城不下大雪，只有霜和漏出來的麥粉
import * as THREE from 'three';
import { fabric, pbr } from './fabric.js';
export { fabric, pbr };
export function dusting(m, noiseTex, amt = 1, relief = 1) {
  if (!amt) return m; const before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m) + 'dust' + amt + relief; m.customProgramCacheKey = () => key; const A = amt.toFixed(2);
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); s.uniforms.uN = { value: noiseTex }; if (relief !== 1) s.fragmentShader = s.fragmentShader.replace('normal,fabRelief)', `normal,fabRelief*${relief.toFixed(2)})`);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWn;').replace('#include <project_vertex>', 'vec4 wp_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp_=instanceMatrix*wp_;\n#endif\nvWp=(modelMatrix*wp_).xyz; vec3 wn_=objectNormal;\n#ifdef USE_INSTANCING\nwn_=mat3(instanceMatrix)*wn_;\n#endif\nvWn=mat3(modelMatrix)*wn_;\n#include <project_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp,vWn; uniform sampler2D uN;').replace('#include <alphamap_fragment>', `vec4 nn=texture2D(uN,(vWp.xz+vWp.y*vec2(.71,.43))*.11),nq=texture2D(uN,(vWp.xz+vWp.y*vec2(1.31,.83))*.47); float up_=normalize(vWn).y; float gSn=smoothstep(.50,.95,up_+(nn.a-.5)*.8+(nq.a-.5)*.5)*${A}; vec3 fl=mix(vec3(.60,.65,.70),vec3(.56,.47,.31),smoothstep(.48,.62,nn.r)); diffuseColor.rgb=mix(diffuseColor.rgb,fl*(.86+.24*nn.a),gSn); float streak=texture2D(uN,vec2((vWp.x+vWp.z)*.62,vWp.y*.035)).a; diffuseColor.rgb*=1.-.30*smoothstep(.52,.78,streak)*(1.-abs(up_));`)
      .replace('#include <metalnessmap_fragment>', 'roughnessFactor=mix(roughnessFactor,.92,gSn);\n#include <metalnessmap_fragment>\nmetalnessFactor*=1.-gSn;').replace('#include <clearcoat_normal_fragment_begin>', 'normal=normalize(normal+(viewMatrix*vec4(nq.a-.5,0.,nn.a-.5,0.)).xyz*gSn*.35);\n#include <clearcoat_normal_fragment_begin>');
  }; return m;
}
// 鍛打的舊鋼：槌痕、鏽水、磨亮的邊，全用世界座標算
export function steel(N) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .62 }); m.customProgramCacheKey = () => 'steel'; m.onBeforeCompile = s => { s.uniforms.uM = { value: N }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 stAt,stUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nstAt=(modelMatrix*vec4(position,1.)).xyz; stUp=mat3(modelMatrix)*normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 stAt,stUp; uniform sampler2D uM;').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 su=abs(normalize(stUp)); vec2 sp=su.y>.7?stAt.xz:su.x>.7?stAt.zy:stAt.xy; vec4 h1=texture2D(uM,sp*.19),h2=texture2D(uM,sp*.9+.3),h3=texture2D(uM,sp*vec2(.55,.05)+.6); float rust=smoothstep(.50,.76,h1.r*.55+h3.a*.55); diffuseColor.rgb*=.72+.5*h2.a; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.085,.035)*(.6+.9*h2.a),rust*.62);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness*(.72+.6*h2.a)+rust*.34,.2,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*(1.-rust*.85);').replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(h2.a-.5,texture2D(uM,sp*.9+.8).a-.5,h2.r-.5,0.)).xyz*.30);'); }; return m;
}
// 窗玻璃：每扇窗自己決定亮不亮（頂點色存亂數，1＝永遠亮）；沒亮的映著天空
export const paneLit = { value: .42 };
export function pane(N) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .1, emissive: '#ffa448', emissiveIntensity: 1 }); m.customProgramCacheKey = () => 'pane'; m.onBeforeCompile = s => { s.uniforms.uLit = paneLit; s.uniforms.uM = { value: N }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 pnAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\npnAt=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 pnAt; uniform float uLit; uniform sampler2D uM;').replace('#include <color_fragment>', 'float lit=vColor.r>.985?1.:smoothstep(vColor.r-.04,vColor.r+.04,uLit); float wv=texture2D(uM,vec2(pnAt.x+pnAt.z,pnAt.y)*.21).a,fl=texture2D(uM,vec2(pnAt.x+pnAt.z,pnAt.y*.6)*.09+.4).r; diffuseColor.rgb=mix(vec3(.030,.040,.052)*(.6+.9*wv),vec3(.10,.06,.03),lit);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=lit*(.28+1.05*smoothstep(.25,.75,fl*.7+wv*.4));').replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(wv-.5,fl-.5,wv-.5,0.)).xyz*.06);'); }; return m;
}
// 麥粒與麻布袋：一顆一顆的細粒、編織紋
export function kernels(N, own = false, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: !own, roughness: .88, ...o }); m.customProgramCacheKey = () => own ? 'grainO' : 'grain'; m.onBeforeCompile = s => { s.uniforms.uM = { value: N }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 gA,gU;').replace('#include <begin_vertex>', '#include <begin_vertex>\ngA=(modelMatrix*vec4(position,1.)).xyz; gU=mat3(modelMatrix)*normal;'.replace(own ? /\(modelMatrix\*vec4\(position,1\.\)\)\.xyz; gU=mat3\(modelMatrix\)\*normal/ : '~', 'position*1.; gU=vec3(normal.x,0.,normal.z)'));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 gA,gU; uniform sampler2D uM; vec2 gH(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5); }
      vec3 gC(vec2 p){ vec2 i=floor(p),f=fract(p); float b=9.; vec2 o=vec2(0.); float id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)),h=gH(i+g); vec2 d=g+h*.8-f; float a=h.x*6.3; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d; d.x*=.55; float q=dot(d,d); if(q<b){ b=q; o=d; id=h.y; } } return vec3(o,b+id*0.)+vec3(0.,0.,id*10.); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 gu=normalize(gU); vec2 gp=gu.y>.45?gA.xz:vec2(gA.x+gA.z,gA.y); float gd=1.-smoothstep(5.,16.,length(vViewPosition)); vec3 gk=gu.y>.45||gd<=0.?gC(gp*26.):vec3(0.); float gi=floor(gk.z/10.*10.)/10.,gb=gk.z-floor(gk.z/10.)*10.; float broad=texture2D(uM,gp*.23).r; diffuseColor.rgb*=.78+.42*broad;
      vec2 wv=gp*62.; float weave=.5+.5*sin(wv.x)*sin(wv.y); vec2 gT=vec2(0.); if(gu.y>.45){ diffuseColor.rgb*=mix(1.,.62+.5*fract(gk.z*.37)+.25*(1.-smoothstep(.0,.22,gb)),gd); gT=gk.xy*gd*1.1; } else { diffuseColor.rgb*=mix(1.,.80+.30*weave,gd); gT=vec2(cos(wv.x)*sin(wv.y),sin(wv.x)*cos(wv.y))*gd*.35; }`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal-(viewMatrix*vec4(gT.x,0.,gT.y,0.)).xyz);'); }; return m;
}
// 人物打光：正面補一點天光，輪廓一道邊光，站在陰影裡臉也看得清楚
export const figU = { uFf: { value: new THREE.Color(.3, .32, .36) }, uFr: { value: new THREE.Color(.5, .55, .62) } };
const figPut = (s, k) => { Object.assign(s.uniforms, figU); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uFf,uFr;').replace('#include <opaque_fragment>', `{ vec3 fv=normalize(vViewPosition); float fr=pow(1.-clamp(dot(normal,fv),0.,1.),3.2),ff=.35+.65*clamp(dot(normal,normalize(vec3(-.38,.52,.76))),0.,1.); outgoingLight+=diffuseColor.rgb*uFf*ff*1.22*${k.toFixed(2)}+uFr*fr*(.35+.65*clamp(normal.y*.7+.4,0.,1.))*(diffuseColor.rgb*.88+.084)*${k.toFixed(2)}; }\n#include <opaque_fragment>`); };
export function figure(m, k = 1) { if (!m || m.userData.fig || !m.isMeshStandardMaterial) return m; m.userData.fig = k; m.onBeforeCompile = s => figPut(s, k); m.customProgramCacheKey = () => 'fig' + k; m.needsUpdate = true; return m; }
// 臉有自己的著色器，補光接在它後面，臉和脖子的亮度才會一致
export function figureFace(m, k = 1) { const f = m.onBeforeCompile, c = m.customProgramCacheKey(); m.onBeforeCompile = s => { f(s); figPut(s, k); }; m.customProgramCacheKey = () => c + 'fig' + k; return m; }
