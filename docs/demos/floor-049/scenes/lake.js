// Floor 049 · spring lake. ai_assisted: true · human_reviewed: false
import {lakeRadius,lake as centre,shore} from '../render/basin.js';
import {randomStream} from '../render/ravine.js';

export function buildLake(T,terrain,part,ground){
  const {x,z}=centre,level=centre.base+4,base=terrain.userData.apronY(x,z);
  const radius=(u,v)=>lakeRadius(x+u,z+v);
  const rand=randomStream(491164), clock={value:0};
  // Sample the actual rendered basin for a thin, irregular foam line.
  // The mesh extends just under the dry banks, without a visible rim.
  const geo=new T.BufferGeometry(), points=[], depths=[], faces=[];
  const step=3, halfX=46, halfZ=36, stride=halfX*2+1;
  for(let j=-halfZ;j<=halfZ;j++) for(let i=-halfX;i<=halfX;i++){
    const u=i*step,v=j*step,n=depths.length;
    points.push(u,0,v);
    depths.push(level-base-ground(u,v));
    if(i>-halfX && j>-halfZ && radius(u-step/2,v-step/2)<1.12)
      faces.push(n-stride-1,n-1,n-stride,n-stride,n-1,n);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('basinDepth',new T.Float32BufferAttribute(depths,1));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const material=new T.MeshLambertMaterial();
  material.customProgramCacheKey=()=>'049-lake-1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.lakeTime=clock;
    shader.vertexShader='attribute float basinDepth; varying vec4 vLake;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vLake=vec4(position.xz,basinDepth,abs(normalize(cameraPosition-(modelMatrix*vec4(position,1.)).xyz).y));');
    shader.fragmentShader='uniform float lakeTime; varying vec4 vLake;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=vLake.xy;
        float t=lakeTime;
        float roll=sin(p.x*.41+p.y*.28+t*.73)+sin(p.y*.77-p.x*.32-t*.91);
        float d=vLake.z+.073*roll;
        float ripples=sin(p.y*5.6+roll*1.3+t*1.6+sin(p.x*1.3-t));
        float facets=sin(p.x*1.69-p.y*3.7+roll-t*1.17);
        float fade=1.-smoothstep(.26,1.2,length(fwidth(p)));
        float sun=pow(max(0.,.53*ripples+.47*facets),7.)*fade;
        float shallows=1.-smoothstep(.05,3.85,d+.21*roll);
        vec3 water=mix(vec3(.009,.136,.258),vec3(.043,.59,.54),shallows);
        water=mix(water,vec3(.39,.76,.56),1.-smoothstep(.0,.68,d));
        float glancing=1.-vLake.w;
        water+=vec3(.045,.083,.105)*glancing;
        float foam=1.-smoothstep(.035,.11,abs(d-.12));
        diffuseColor.rgb=water*(1.+.056*roll+.068*fade*ripples)
          +vec3(.59,.84,.86)*(.45*foam+sun);
      `);
  };
  const lake=new T.Mesh(geo,material);
  lake.name='Spring lake';
  lake.position.set(x,level,z);
  lake.receiveShadow=true;
  terrain.add(lake);

  // Tiny shoreline plants bake into the surrounding landmark batch.
  const stone=new T.DodecahedronGeometry(1), blade=new T.ConeGeometry(.5,1,3,1,true);
  const seed=new T.OctahedronGeometry(1);
  const rot=(rx,ry,rz)=>new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz));
  for(let patch=0;patch<67;patch++){
    const [ux,vz]=shore((patch+rand()*.72)*Math.PI*2/67);
    const reeds=rand()<.62;
    for(let j=0;j<8;j++){
      const u=ux-x+(rand()-.5)*7,v=vz-z+(rand()-.5)*7;
      if(Math.abs(u+20)<14 && v< -44)continue;
      const y=ground(u,v);
      if(y+base<level-.6 || y+base>level+.55) continue;
      if(!reeds){
        const r=.15+rand()**3*.9;
        part([0x676054,0x968e7d,0xb5a881][j%3],u,y,v,r,r*.65,r*.9,rot(.3,j,.1),stone);
        continue;
      }
      const h=1+rand()*.76;
      for(let k=0;k<6;k++){
        const dx=.21*Math.cos(k*2.4),dz=.21*Math.sin(k*2.4), len=h*(.56+.42*rand());
        part([0x678128,0x96a639,0xb6ae53][k%3],u+dx,y+.46*len,v+dz,.112,len,.105,rot(dz*1.3,0,-dx*1.3),blade);
      }
      if(j%2) {
        part(0x91833d,u,y+h*.48,v,.042,h,.042);
        part(0x9d5725,u,y+h,v,.058,.19,.058,null,seed);
      }
    }
  }
  // A small pine island breaks up the water without occupying the jetty approach.
  const fir=new T.ConeGeometry(1,1,8);
  for(let j=0;j<31;j++){
    const a=j*2.4,r=Math.sqrt(j/31),u=28+15*Math.cos(a)*r,v=12+11*Math.sin(a)*r;
    const y=level-base;
    part(j%3?0x70725a:0x666674,u,y-1,v,6,3.3+3*(1-r),5,rot(.2,j,.08),stone);
    if(j%3===0 || r>.89) continue;
    const h=6+rand()*8;
    part(0x513729,u,y+3.4,v,.42,5,.42);
    for(let k=0;k<3;k++)part([0x1a513e,0x326239,0x608437][k],u,y+4+h*(.25+.22*k),v,h*(.26-.05*k),h*.63,h*(.26-.05*k),null,fir);
  }
  fir.dispose();
  stone.dispose(); blade.dispose(); seed.dispose();
  return {material,update(t){clock.value=document.body.classList.contains('still') ? 0 : t;}};
}
