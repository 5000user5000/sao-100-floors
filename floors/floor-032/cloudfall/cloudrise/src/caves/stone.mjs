// AI 協作，未人工審閱。沉積層、溶蝕紋、潮濕苔面和水波。採用地表相同的噪聲貼圖產生器。
import * as T from 'three'
import { mist } from '../../../src/caves/horizon.mjs'
import { noise } from '../relief/surface.mjs'
export function materials(ctx) {
  const tex = noise(ctx.rng(321611)),
    time = { value: 0 }
  const walker = { value: new T.Vector3() }
  // 出入口混合光線時，遠景仍須在載入邊緣之前漸變為洞霧色。
  // 深入後逐步推遠霧幕，保留洞廳視距。作用範圍限地底岩層與河水。
  const reach = { value: new T.Vector4() }
  function fade(shader) {
    shader.uniforms.caveReach = reach
    shader.fragmentShader =
      mist +
      'uniform vec4 caveReach;\n' +
      shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `
      #include <fog_fragment>
      float reach = min(length(wp.xz-cameraPosition.xz),length(wp.xz-caveReach.xy));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,caveMist(wp),smoothstep(caveReach.z,caveReach.w,reach));
    `,
      )
  }
  const rock = new T.MeshStandardMaterial({
    roughness: 0.89,
    side: T.DoubleSide,
  })
  rock.onBeforeCompile = (shader) => {
    shader.uniforms.stone = { value: tex }
    shader.uniforms.walker = walker
    shader.vertexShader =
      'attribute vec3 cave,pigment; varying vec3 metric,wp,wn,mineral;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    metric=cave; mineral=pigment; wp=position; wn=normal;
   `,
      )
    shader.fragmentShader =
      `
    uniform sampler2D stone;
    uniform vec3 walker;
    varying vec3 metric,wp,wn,mineral;
    vec4 fault(vec3 p,vec3 w){
      return texture2D(stone,p.yz)*w.x+texture2D(stone,p.xz)*w.y+texture2D(stone,p.xy)*w.z;
    }
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    vec3 N=normalize(wn);
    vec3 w=N*N;w*=w;w/=max(.001,dot(w,vec3(1.)));
    vec3 P=wp;
    vec4 basin=fault(P/96.,w);
    P.y+=.14*dot(P.xz,vec2(.74,.31))+.92*basin.r+.47*sin(.086*P.z+.041*P.x)+.16*basin.g;
    vec4 band=fault(P*vec3(.028,.133,.028),w);
    vec4 cut=fault(P*.25,w);
    vec4 grit=fault(P*.93,w);
    vec4 dust=texture2D(stone,P.xz*1.71);

    vec4 wash=texture2D(stone,wp.xz*.00354);
    float height=P.y+.03*cut.g;
    float fissure=smoothstep(.018,.13,abs(fract(height*1.11+band.r*.44)-.5))*.39+.61;
    float quartz=smoothstep(.78,.93,.68*band.g+.4*cut.g)*smoothstep(.5,.7,basin.g);
    float wet=smoothstep(.42,.75,basin.g*.5+cut.r*.52+.18*band.g);
    float grain=.21+.34*(grit.r+grit.g)+.33*(cut.b+cut.g)+.40*(band.g-.5);
    float route=1.-smoothstep(2.4,4.3,metric.x+(cut.r-.52)*1.6+.58*(band.g-.5));
    float lichen=smoothstep(.53,.66,.36*basin.r+.38*band.r+.33*cut.g+.11*(grit.g-.4))*(1.-route);
    vec3 slate=mix(vec3(.036,.058,.075),vec3(.245,.19,.146),smoothstep(.24,.84,basin.r*.61+band.r*.52));
    slate*=mix(fissure,1.,w.y*.84);
    slate=mix(slate,vec3(.26,.34,.32),quartz);
    slate=mix(slate,vec3(.044,.133,.078),lichen*.74);
    vec3 path=mix(vec3(.127,.092,.065),vec3(.34,.27,.18),.34*cut.r+.45*band.g+.18*grit.r);
    slate=mix(slate,path,route*.89);
    float pebble=smoothstep(.24,.58,dust.g+.22*(dust.b-.5));
    slate*=mix(1.,.76+.43*pebble,1.-smoothstep(2.,34.,length(cameraPosition-wp)));
    float patina=clamp(.63+1.04*(basin.r-.31)+.32*(band.g-.43),.32,1.4);
    float iron=1.-smoothstep(100.,600.,length(wp.xz-vec2(-1750.,-1000.)));
    float ice=1.-smoothstep(26.,340.,length(wp.xz-vec2(-1970.,1080.)));
    float mine=mineral.b, lake=mineral.g, root=mineral.r;
    float glint=smoothstep(.43,.72,band.g+.42*(cut.g-.47));
    slate=mix(slate,vec3(.32,.135,.057)*(.57+1.16*band.g),iron*.71);
    slate=mix(slate,vec3(.41,.58,.62)*(.44+.94*cut.g),ice*glint);
    // 岩層深淺沿既有裂隙和粗糙度變化。通行面保留較高明度，苔色集中在路外。
    vec3 copper=mix(vec3(.19,.061,.029),vec3(.57,.216,.056),glint);
    vec3 indigo=mix(vec3(.048,.092,.26),vec3(.236,.131,.49),glint);
    vec3 moss=mix(vec3(.26,.143,.06),vec3(.147,.22,.064),max(lichen,.58*glint)*(1.-route));
    vec3 vein=mine*copper+lake*indigo+root*moss;
    slate=mix(slate,vein*(.36+1.2*cut.g)*mix(fissure,1.,w.y),.8-.24*route-.27*ice);
    vec3 soil=slate*grain*patina*mix(1.,.62,wet);
    float depth=length(wp-cameraPosition);
    float melt=smoothstep(.55,.92,basin.g+.22*band.r);
    vec3 pool=mix(vec3(.14,.46,.56),vec3(.068,.29,.21),wash.g);
    float occlusion=clamp(metric.y,.22,1.28);
    float glow=(.12+.88*melt)*occlusion;
    vec3 tint=mix(vec3(.58,.37,.18),pool,smoothstep(.2,.67,wash.r));
    float sparkle=smoothstep(.73,.93,.68*cut.g+.32*grit.g)*smoothstep(.58,.82,basin.r);
    float near=1./(1.+.014*depth*depth);
    vec3 offset=wp-walker;
    float footprint=1.-.73*exp(-dot(offset,offset)*5.)-.18*exp(-dot(offset,offset));
    soil*=footprint;
    float crystal=smoothstep(.65,.82,mix(cut.g,band.g,.6))*.29*glint;
    totalEmissiveRadiance+=crystal*(iron*vec3(.72,.24,.053)+ice*vec3(.22,.73,.83)+mine*vec3(.36,.16,.04));

    diffuseColor.rgb=soil*occlusion;
    totalEmissiveRadiance+=soil*(tint*glow*1.94+vec3(1.18,.71,.38)*near*.24+.07);
    totalEmissiveRadiance+=pool*(.24*quartz+.105*sparkle)*glow*metric.z;
    float bump=.021*band.g+.008*cut.g+.0021*grit.r+.0015*grit.g+.016*fissure+.0014*dust.g;
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
     vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition);
     vec3 tx=cross(sy,normal),ty=cross(normal,sx);
     float det=dot(sx,tx);
     vec3 grad=dFdx(bump)*tx+dFdy(bump)*ty;
     normal=normalize(normal+clamp(grad*sign(det)/max(abs(det),1.e-9),-.46,.46)*(1.-smoothstep(3.,76.,depth)));
     roughnessFactor=mix(.94,.47,wet);
    `,
        )
    fade(shader)
  }
  const water = new T.MeshStandardMaterial({
    roughness: 0.23,
    metalness: 0.26,
    color: 0x519f99,
  })
  water.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { stone: { value: tex }, clockCave: time })
    shader.vertexShader =
      'attribute float depth; attribute vec3 pigment; varying float column; varying vec3 wp,mineral;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    column=depth; mineral=pigment; wp=position;
   `,
      )
    shader.fragmentShader =
      'uniform sampler2D stone; uniform float clockCave; varying float column; varying vec3 wp,mineral;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    vec2 st=wp.xz;
    vec4 wake=texture2D(stone,st*.057+vec2(-.007,.016)*clockCave);
    vec4 curl=texture2D(stone,st.yx*.132+vec2(.01,.013)*clockCave);
    vec4 shelf=texture2D(stone,st*.012+wake.r*.014);
    float ripple=.035*wake.r+.012*curl.r+.008*curl.g;
    float fresnel=pow(1.-abs(normalize(cameraPosition-wp).y),3.);
    float rim=1.-smoothstep(.04,.38,column+.11*curl.r-.12*wake.g);
    vec3 body=mix(vec3(.046,.282,.212),vec3(.003,.039,.069),smoothstep(.03,3.2,column));
    vec3 reflection=mix(vec3(.028,.063,.091),vec3(.064,.224,.233),shelf.g);
    body=mix(body,mix(vec3(.16,.24,.58),vec3(.032,.033,.177),smoothstep(.03,3.2,column)),mineral.g);
    reflection=mix(reflection,mix(vec3(.053,.09,.185),vec3(.252,.20,.55),shelf.g),mineral.g);
    diffuseColor.rgb=mix(body,reflection,fresnel)*(.65+.54*wake.r);
    totalEmissiveRadiance+=diffuseColor.rgb*(.45+.54*shelf.r)+rim*.34*vec3(.24,.59,.55)*curl.r;
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
     normal=normalize(normal+mat3(viewMatrix)*vec3(wake.g-.47,0.,curl.g-.49)*.32);
     roughnessFactor=.18+.1*wake.r;
   `,
        )
    fade(shader)
  }
  return {
    reach,
    rock,
    walker,
    water,
    time,
    dispose() {
      tex.dispose()
      rock.dispose()
      water.dispose()
    },
  }
}
// 僅對附近實際載入的入口裁除地表。與格網沿同一邊界切開，未改動高度資料。
export function aperture(ctx, gates) {
  const surface = ctx.scene.children
    .find((p) => p.name === '虹瀑群峰 · 地表')
    ?.children.find((m) => m.name.startsWith('山脈 '))?.material
  if (!surface) throw Error('缺少 M11 地表')
  const prev = surface.onBeforeCompile
  const masks = gates.map(
    ({ x, z, u, v, len }) =>
      new T.Vector4(
        Math.min(x, x + u * len) - 8 * Math.abs(v),
        Math.min(z, z + v * len) - 8 * Math.abs(u),
        Math.max(x, x + u * len) + 8 * Math.abs(v),
        Math.max(z, z + v * len) + 8 * Math.abs(u),
      ),
  )
  const rect = { value: new T.Vector4() },
    other = { value: new T.Vector4() }
  surface.onBeforeCompile = (shader) => {
    prev(shader)
    shader.uniforms.caveCut = rect
    shader.uniforms.pairedCut = other
    shader.fragmentShader =
      'uniform vec4 caveCut,pairedCut;\n' +
      shader.fragmentShader.replace(
        'vec3 p=reliefPos;',
        `
      vec3 p=reliefPos;
      if(p.x>pairedCut.x&&p.z>pairedCut.y&&p.x<pairedCut.z&&p.z<pairedCut.w)discard;
      if(p.x>caveCut.x&&p.z>caveCut.y&&p.x<caveCut.z&&p.z<caveCut.w)discard;
    `,
      )
  }
  surface.needsUpdate = true
  return {
    select(i) {
      if (i === 2 || i === 3) other.value.copy(masks[5 - i])
      else other.value.set(0, 0, 0, 0)
      if (i === -1) rect.value.set(0, 0, 0, 0)
      else rect.value.copy(masks[i])
    },
    dispose() {
      surface.onBeforeCompile = prev
      surface.needsUpdate = true
    },
  }
}
