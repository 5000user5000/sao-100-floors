// AI 協作，未人工審閱。以地形高程沿反射方向測山影，不增加鏡面攝影機。
import { crestShader } from '../../../src/water/crest.mjs'
import * as T from 'three'
import { pigment } from '../pigment/weights.mjs'
import { size, extent, step } from '../../../terrain/height.mjs'
export function waterMaterial(ctx, uniforms) {
  const terrain = Uint16Array.from(ctx.raw, (v) =>
    T.DataUtils.toHalfFloat(0.01 * v),
  )
  const map = new T.DataTexture(
    terrain,
    size,
    size,
    T.RedFormat,
    T.HalfFloatType,
  )
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  const material = new T.ShaderMaterial({
    uniforms: {
      ...uniforms,
      reliefMap: { value: map },
      sunlight: { value: ctx.sunlight },
    },
    polygonOffset: true,
    polygonOffsetFactor: -0.35,
    polygonOffsetUnits: -1,
    vertexShader: `
      attribute vec4 current;
      attribute vec3 pigment;
      varying vec3 basinColor;
      varying vec4 flow;
      varying vec3 p;
      void main(){
        flow=current;p=position;basinColor=pigment;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 p;
      varying vec4 flow;
      varying vec3 basinColor;
      uniform vec2 landing;
      uniform sampler2D reliefMap,grain;
      uniform vec3 sunlight,haze;
      uniform float time,density;
      ${crestShader}
      float heightAt(vec2 v){return texture2D(reliefMap,(v+${extent + step / 2}.0)/${step * size}.0).r;}
      vec3 reflection(vec3 r,float d){
        float h=max(0.,r.y),sun=max(0.,dot(r,sunlight));
        vec3 sky=mix(vec3(.72,.99,1.16),vec3(.045,.222,.50),1.-exp(-5.8*h));
        float cloud=texture2D(grain,.154*r.xz/max(.057,h)+.00011*p.xz+.0004*time).r;
        sky=mix(sky,vec3(1.2,1.31,1.43),smoothstep(.48,.68,cloud)*.57);
        vec3 farField=mix(vec3(.18,.31,.34),sky,smoothstep(.04,.54,h));
        if(d>640.)return farField;
        float obstacle=-1.,hit=0.,dist=3.,coverage=0.;
        for(int i=0;i<14;i++){
          vec3 q=p+r*dist;
          float wall=(heightAt(q.xz)-q.y)/dist;
          obstacle=max(obstacle,wall);
          float visible=smoothstep(-.034,.083,wall)*(1.-coverage);
          hit+=visible*dist;
          coverage+=visible;
          dist*=1.545;
        }
        vec3 cliff=mix(vec3(.048,.088,.072),vec3(.18,.215,.178),smoothstep(-.16,.68,obstacle));
        cliff=mix(cliff,vec3(.34,.47,.52),min(.60,hit*.00062));
        vec3 reflected=mix(sky+vec3(1.,.87,.6)*(.42*pow(sun,12.)+5.*pow(sun,330.)),cliff,smoothstep(-.065,.074,obstacle));
        if(p.z>landing.y&&p.z<landing.y+600.&&r.z<-.05&&p.y< -105.){
          float reach=(landing.y-p.z)/r.z;
          vec3 pt=p+r*reach;
          pt=p+r*(reach-(pt.y+120.)*.22/r.z);
          float mask=(1.-smoothstep(27.,39.,abs(pt.x-landing.x)))*(1.-smoothstep(98.,112.,pt.y));
          reflected=mix(reflected,vec3(.61,.81,.92),.85*mask);
        }
        return mix(reflected,farField,smoothstep(470.,640.,d));
      }
      void main(){
        float depth=flow.z;
        if(depth<=.004)discard;
        vec3 V=cameraPosition-p;
        float d=length(V);V/=d;
        vec2 uv=p.xz;
        float speed=length(flow.xy);
        vec2 drift=(.54*flow.xy+vec2(.067,-.012))*time;
        float phase=fract(time*.095);
        vec2 shift=flow.xy*6.;
        vec2 a=uv-phase*shift, b=uv-fract(phase+.5)*shift;
        float crossFade=abs(phase*2.-1.);
        vec4 n=mix(texture2D(grain,a*.072),texture2D(grain,b*.072),crossFade);
        vec2 chop=texture2D(grain,(uv-drift)*vec2(.034,.062)).rg-.5;
        vec2 ripples=texture2D(grain,(uv.yx+.52*drift)*vec2(.12,.053)+.017*n.rg).rg-.5;
        vec2 slope=(chop*.17+ripples*.105+(n.rg-.5)*speed*.16)*(.95-.62*smoothstep(35.,240.,d));
        float radius=length((uv-landing)*vec2(.58,1.));
        float churn=1.-smoothstep(6.,42.,radius+12.*(n.r-.5));
        slope*=.63; slope+=churn*(n.gb-.5)*.34;
        vec3 N=normalize(vec3(slope.x,1.,slope.y));
        vec3 R=reflect(-V,N);
        float fresnel=pow(1.-clamp(dot(V,N),0.,1.),4.);
        float stria=texture2D(grain,uv*.009).r;
        vec3 bed=mix(vec3(.116,.12,.084),vec3(.38,.34,.25),n.g);
        vec3 tint=basinColor*(.64+.57*stria);
        tint=mix(tint,vec3(.004,.018,.037)+basinColor*.22,smoothstep(1.,9.,depth));
        float fleck=smoothstep(.53,.8,n.g+chop.x*.41)*smoothstep(.06,.56,depth);
        vec3 water=mix(bed*(1.+.44*fleck),tint,1.-exp(-1.32*depth));
        float lit=smoothstep(-.3,4.,p.y+30.*sunlight.y-heightAt(uv+30.*sunlight.xz));
        water*=mix(.56,1.1,lit);
        vec3 color=mix(water,reflection(R,d),.10+.56*fresnel);
        float foam=(1.-smoothstep(.02,.55,depth+.23*n.r))*(.06+.33*n.g);
        foam+=churn*(.42+.47*n.r+.38*ripples.y)+speed*smoothstep(.71,.98,n.g+.23*chop.y)*.061;
        foam+=.28*churn*sin(radius*2.-time*3.2+15.*n.r);
        color=mix(color,vec3(.85,1.14,1.23),clamp(foam,0.,1.));
        color=crestWater(color,p);
        color=mix(color,haze,1.-exp(-pow(density*d,2.)));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  material.addEventListener('dispose', () => map.dispose())
  return material
}

export function surface(root, material, faces) {
  const batches = new Map()
  for (let i = 0; i < faces.length; i += 3) {
    const p = faces[i],
      k = Math.floor(p.x / 512) + 32 * Math.floor(p.z / 512)
    let b = batches.get(k)
    if (!b) {
      b = { pos: [], flow: [], ix: [], indices: new Map() }
      batches.set(k, b)
    }
    for (let j = i; j < i + 3; j++) {
      const v = faces[j]
      let k = b.indices.get(v)
      if (k === undefined) {
        k = b.pos.length / 3
        b.indices.set(v, k)
        b.pos.push(v.x, v.y, v.z)
        b.flow.push(v.u, v.v, v.y - v.bed, v.d)
      }
      b.ix.push(k)
    }
  }
  for (const [k, b] of batches) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3))
    g.setAttribute('current', new T.Float32BufferAttribute(b.flow, 4))
    g.setAttribute('pigment', pigment(b.pos, 'surface'))
    g.setIndex(b.ix)
    const mesh = new T.Mesh(g, material)
    mesh.name = '岩岸與水面 ' + k
    root.add(mesh)
  }
}
