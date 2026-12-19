// 第 032 層山地與大氣 · AI 協作，原版已由層主審閱。
import * as T from 'three'
import {ground} from './relief/grid.mjs'
import {noise,paint} from './relief/surface.mjs'
import {closure} from './relief/rim.mjs'

function skyDome(root,uniforms){
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        vec4 pos=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=pos.xyww;
      }`,
    fragmentShader:`
      uniform sampler2D mineral;
      uniform float reliefTime;
      uniform float aerial;
      uniform vec3 sunlight;
      varying vec3 ray;
      void main(){
        vec3 D=normalize(ray);
        float altitude=max(D.y,0.),mu=max(0.,dot(D,sunlight));
        vec3 horizon=vec3(.72,.99,1.16);
        vec3 zenith=vec3(.045,.222,.50);
        vec3 color=mix(horizon,zenith,1.-exp(-5.8*altitude));
        color+=vec3(1.,.72,.42)*(.29*pow(mu,6.)+.83*pow(mu,100.)+5.*pow(mu,1400.)+15.*smoothstep(.99991,.99996,mu));
        vec2 plane=(D.xz/max(.057,abs(D.y)))*.154;
        vec2 uv=plane+vec2(.00043,.00009)*reliefTime+cameraPosition.xz*.00011;
        vec4 vapor=texture2D(mineral,uv);
        vec4 vapor2=texture2D(mineral,uv*3.43+vapor.r*.074);
        float wisps=texture2D(mineral,uv*8.12+.094*vapor2.r).r;
        float cover=.71*vapor.r+.22*vapor2.r+.07*wisps;
        float density=smoothstep(.473,.64,cover)*smoothstep(.03,.29,abs(D.y));
        vec3 cloud=mix(vec3(1.86,1.79,1.61),vec3(.42,.58,.81),smoothstep(.50,.78,cover));
        cloud+=.57*pow(mu,8.);
        color=mix(color,cloud,density*.93);
        vec3 below=mix(horizon,mix(vec3(.21,.435,.605),vec3(.71,.89,1.05),smoothstep(.31,.69,cover)),smoothstep(0.,.41,-D.y));
        color=mix(color,below,smoothstep(-.01,.09,-D.y));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const sky=new T.Mesh(new T.SphereGeometry(1,32,18),material)
  sky.frustumCulled=false;sky.renderOrder=900;sky.name='大氣與雲海'
  root.add(sky)
  return ()=>{sky.geometry.dispose();material.dispose();root.remove(sky)}
}
export function install(ctx){
  const {scene}=ctx
  const previous=scene.fog
  const fog=new T.FogExp2(0xc9dfe8,.000455)
  scene.fog=fog
  const root=new T.Group()
  root.name='虹瀑群峰 · 地表';scene.add(root)
  const uniforms={mineral:{value:noise(ctx.rng(32017))},reliefTime:{value:0},aerial:{value:0},sunlight:{value:ctx.sunlight}}
  const material=paint(ctx,uniforms)
  const terrain=ground(ctx,root,material)
  const shut=closure(root,terrain.edge,uniforms)
  const closeSky=skyDome(root,uniforms)
  function update(frame){
    const {t,eye,mode}=frame
    const altitude=mode==='walk'?0:Math.max(0,eye.y-160)
    const aerial=T.MathUtils.smoothstep(altitude,120,1920)
    uniforms.reliefTime.value=t;uniforms.aerial.value=aerial
    fog.density=.000455/(1+altitude*.0034+.000002*altitude**2)
    terrain.update(frame)
  }
  function dispose(){
    terrain.dispose();shut();closeSky()
    uniforms.mineral.value.dispose();material.dispose()
    scene.remove(root)
    if(scene.fog===fog)scene.fog=previous
  }
  return {update,dispose,prepare:terrain.prepare,ready:terrain.ready,stats:terrain.stats}
}
