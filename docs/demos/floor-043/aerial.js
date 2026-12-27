import { T } from './kit.js';
import { dusk } from './sky.js';
import { umbraGLSL, umbraUniforms } from './umbra.js';

// 空氣與石面。半解析度一次算好兩件事：
// 陽光穿過枝葉和屋簷的光束，沿視線查陰影圖得來。
// 石板路的倒影，在畫面深度裡沿反射方向步進。
const LIT = {
  // 光束濃度、可見距離、石面反光。只列出適用的機位。
  shop: [1, 62, 1],
  F03: [1.5, 46, 0],
  W03: [1.25, 40, 0],
};
export function aerial(renderer, scene, shared, full, reading) {
  const [raw, target] = [0, 1].map(
    () =>
      new T.WebGLRenderTarget(1, 1, {
        type: T.HalfFloatType,
        depthBuffer: false,
        minFilter: T.NearestFilter,
        magFilter: T.NearestFilter,
      }),
  );
  const screen = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    ...shared,
    ...umbraUniforms,
    shade: { value: null },
    toShade: { value: new T.Matrix4() },
    eyeToWorld: { value: new T.Matrix4() },
    projection: { value: new T.Matrix4() },
    beam: { value: 0 },
    span: { value: 60 },
    gloss: { value: 0 },
    toSun: { value: new T.Vector3() },
    sheen: { value: new T.Color() },
    nightfall: dusk,
  };
  const material = new T.ShaderMaterial({
    name: 'aerial',
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: full,
    fragmentShader: `#include <packing>
 uniform sampler2D beauty,surface,shade;uniform float streetPass,horizonY,beam,span,gloss,nightfall;
 uniform vec2 pixel,clip,viewSlope;uniform mat4 toShade,eyeToWorld,projection;uniform vec3 toSun,sheen;
 varying vec2 p;
 ${reading}
 ${umbraGLSL}
 // 相鄰四格各錯開四分之一步，合成時四格平均，顆粒正好抵銷。
 float cell(vec2 q){ivec2 s=ivec2(q)&1;return .125+.25*float(s.x^s.y)+.5*float(s.y);}
 float grit(vec2 q){
   vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
   #define G(o) fract(sin(dot(i+o,vec2(127.1,311.7)))*43758.5453)
   return mix(mix(G(vec2(0,0)),G(vec2(1,0)),f.x),mix(G(vec2(0,1)),G(vec2(1,1)),f.x),f.y);
 }
 vec3 eyePoint(vec2 uv,float dist){return vec3((uv*2.-1.)*viewSlope,-1.)*dist;}
 void main(){
   float d=depth(p),jitter=cell(gl_FragCoord.xy);
   vec3 at=eyePoint(p,d);
   vec4 result=vec4(0.);
   if(beam>0.){
     float len=min(length(at),span);
     vec3 ray=normalize(at)*len;
     vec4 a=toShade*eyeToWorld*vec4(0.,0.,0.,1.),b=toShade*eyeToWorld*vec4(ray,1.);
     float sum=0.,weight=0.;
     for(int i=0;i<12;i++){
       float t=(float(i)+jitter)/12.;t*=t;
       float w=2.*sqrt(t)*exp(-t*len*.017);
       vec4 s=mix(a,b,t);
       vec3 q;
       int k=umbraRing(s.xyz/s.w,.01,q);
       // 陰影圖以外當作一半受光，邊界不會切出一條線。
       sum+=w*(k<0?.62:step(q.z-umbraTrait[k].x-umbraTrait[k].y,unpackRGBAToDepth(texelFetch(shade,umbraCorner(k)+ivec2(q.xy*umbraGrid.x),0))));
       weight+=w;
     }
     result.a=sum/weight*(1.-exp(-len*.021));
   }
   if(gloss>0.&&d<120.){
     vec3 world=(eyeToWorld*vec4(at,1.)).xyz;
     vec3 n=cross(dFdx(at),dFdy(at));
     n=normalize(n);
     vec3 up=normalize(vec3(eyeToWorld[0].y,eyeToWorld[1].y,eyeToWorld[2].y));
     if(world.y>-.12&&world.y<.13&&abs(dot(n,up))>.93){
       // 每塊石板的起伏把倒影拉長。低處積著一層薄水，倒影較清楚。
       float puddle=smoothstep(.42,.70,grit(world.xz*.23)*.62+grit(world.xz*.71+9.)*.38);
       vec2 rough=(vec2(grit(world.xz*6.1),grit(world.xz*6.7+31.))-.5)*mix(.055,.014,puddle);
       // 遠處一塊石板不到一個像素，細起伏只會變成雜點，改成平順的面。
       rough*=1.-smoothstep(5.,17.,d);
       rough+=(vec2(jitter,cell(gl_FragCoord.yx+vec2(1.,0.)))-.5)*mix(.05,.012,puddle)*(1.-.75*smoothstep(8.,26.,d));
       vec3 v=normalize(at),bump=normalize(up+transpose(mat3(eyeToWorld))*vec3(rough.x,0.,rough.y));
       vec3 r=reflect(v,bump);
       if(dot(r,up)<.02)r=normalize(r+up*(.03-dot(r,up)));
       float t=.12+.2*jitter,before=0.,hit=0.;
       vec2 uv=p;
       for(int i=0;i<26;i++){
         vec3 s=at+r*t;
         if(s.z>-.05)break;
         vec4 c=projection*vec4(s,1.);
         uv=c.xy/c.w*.5+.5;
         if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))break;
         float gap=-s.z-depth(uv);
         if(gap>.02&&gap<.35+t*.16){
           float lo=before,hi=t;
           for(int k=0;k<4;k++){
             float m=.5*(lo+hi);vec3 w=at+r*m;vec4 e=projection*vec4(w,1.);
             vec2 q=e.xy/e.w*.5+.5;
             if(-w.z-depth(q)>.02){hi=m;uv=q;}else lo=m;
           }
           hit=1.;break;
         }
         before=t;t*=1.27;t+=.05;
       }
       vec2 rim=smoothstep(vec2(0.),vec2(.09,.05),uv)*smoothstep(vec2(0.),vec2(.09,.03),1.-uv);
       vec3 found=hit>.5?mix(sheen,min(radiance(uv),vec3(1.7)),rim.x*rim.y):sheen;
       float facing=clamp(-dot(v,up),0.,1.);
       float fresnel=.045+.955*pow(1.-facing,5.);
       float wet=mix(mix(.16,.34,puddle),mix(.52,.92,puddle),nightfall)*gloss;
       wet*=1.-smoothstep(60.,118.,d);
       vec3 dry=radiance(p);
       result.rgb=(found-dry*.72)*fresnel*wet;
       // 濕石板吸光，顏色比乾的深，倒影才襯得出來。
       result.rgb-=dry*nightfall*mix(.10,.42,puddle)*gloss*(1.-smoothstep(60.,118.,d));
       if(any(isnan(result.rgb))||any(isinf(result.rgb)))result.rgb=vec3(0.);
     }
   }
   gl_FragColor=result;
 }`,
  });
  // 四格輪流錯開的取樣，用一二一的權重剛好平均乾淨。深度差太多的鄰點不混入，輪廓不糊。
  const smooth = new T.ShaderMaterial({
    name: 'aerial-smooth',
    uniforms: { ...shared, raw: { value: raw.texture } },
    depthTest: false,
    depthWrite: false,
    vertexShader: full,
    fragmentShader: `uniform sampler2D beauty,surface,raw;uniform float streetPass,horizonY;uniform vec2 pixel,clip;varying vec2 p;
 ${reading}
 void main(){
   ivec2 at=ivec2(gl_FragCoord.xy),far=textureSize(raw,0)-1;
   float d=depth(p),total=0.;vec4 sum=vec4(0.);
   for(int i=0;i<9;i++){
     ivec2 o=ivec2(i%3-1,i/3-1);
     float w=float((2-abs(o.x))*(2-abs(o.y)))/(.04+abs(depth(p+vec2(o)*pixel*2.)-d)/d);
     sum+=w*texelFetch(raw,clamp(at+o,ivec2(0),far),0);total+=w;
   }
   gl_FragColor=sum/total;
 }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  screen.add(quad);
  const each = (run) =>
    [material, smooth].map((m) => {
      quad.material = m;
      return run(screen, lens);
    });
  const sun = scene.children.find((o) => o.isDirectionalLight);
  return {
    texture: target.texture,
    each,
    used: (id) => !!LIT[id],
    // 回傳光束顏色的濃度。這個機位用不到時整道工序跳過。
    draw(camera, id, w, h) {
      const row = LIT[id];
      if (!row || !sun.shadow.map) return 0;
      if (target.width !== w || target.height !== h) for (const t of [raw, target]) t.setSize(w, h);
      uniforms.shade.value = sun.shadow.map.texture;
      uniforms.toShade.value.copy(sun.shadow.matrix);
      uniforms.eyeToWorld.value.copy(camera.matrixWorld);
      uniforms.projection.value.copy(camera.projectionMatrix);
      [uniforms.beam.value, uniforms.span.value, uniforms.gloss.value] = row;
      uniforms.toSun.value.copy(sun.position).sub(sun.target.position).normalize();
      // 反射不到畫面內的東西時映出霧色。換了天空也會跟著變。
      if (scene.fog) uniforms.sheen.value.copy(scene.fog.color);
      quad.material = material;
      renderer.setRenderTarget(raw);
      renderer.render(screen, lens);
      quad.material = smooth;
      renderer.setRenderTarget(target);
      renderer.render(screen, lens);
      return row[0];
    },
    sun: uniforms.toSun.value,
    tint: sun.color,
  };
}
