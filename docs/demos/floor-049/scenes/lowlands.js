// Floor 049 · Whitelamp's watercourse, trade road and forest.
// ai_assisted: true · human_reviewed: false
import {blinds,falls,hunt,stream,width,pool,bridges,crossingHeight,tracks,closeToPath,feederX,feederY} from '../render/lowlands.js';
import {rng,nearSpan,onFooting} from './hollow-layout.js';

export function buildLowlands(T,terrain,B,fog=[]){
  const ground=terrain.userData.apronY, rand=rng(49872), clock={value:0};
  const c=new T.Color();
  function batch(name,water){
    const pos=[],colors=[],uv=[];
    function vertex([x,y,z,u=0,v=0],color){
      c.setHex(color); pos.push(x,y,z);colors.push(c.r,c.g,c.b);uv.push(u,v);
    }
    function quad(a,b,d,e,col,tint=col){
      for(const p of [a,b,d,d,b,e])vertex(p,p===a||p===d?col:tint);
    }
    function finish(){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.computeVertexNormals();
      const opts={vertexColors:true,side:T.DoubleSide};
      const mat=water?new T.MeshBasicMaterial(opts):new T.MeshLambertMaterial(opts);
      if(water)mat.onBeforeCompile=shader=>{
        shader.uniforms.flowTime=clock;
        shader.vertexShader='varying vec2 flow;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nflow=uv;');
        shader.fragmentShader='uniform float flowTime; varying vec2 flow;\n'+shader.fragmentShader.replace('#include <color_fragment>',
          '#include <color_fragment>\nfloat a=flow.y-flowTime*2.8; float r=sin(a*1.6+sin(flow.x*4.0+a*.39)*1.8)+sin(a*2.71+flow.x*1.36); diffuseColor.rgb+=vec3(.11,.17,.18)*smoothstep(1.28,1.96,r);');
      };
      fog.push(mat);
      const mesh=new T.Mesh(geo,mat);mesh.name=name;mesh.receiveShadow=!water;terrain.add(mesh);
    }
    return {quad,finish};
  }
  const water=batch('Mirror Pine outflow',true);
  // The terrain material now draws the paths. Only the trade road carries lamps.
  const path=tracks[0];
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i],dx=u-x,dz=v-z,len=Math.hypot(dx,dz);
    for(let j=0;j<len;j+=19){
      const a=x+dx*j/len+dz*4.7/len,b=z+dz*j/len-dx*4.7/len,y=ground(a,b);
      B.cyl(a,y+1.67,b,.12,3.6,0x513320);
      B.box(0x7e5531,a,y+3.32,b,1.6,.19,.21);
      B.box(i%3?0xffcb6c:0x88e1dc,a+.58,y+2.8,b,.54,.8,.54);
      for(const h of [2.34,3.22])B.box(0x45353a,a+.58,y+h,b,.68,.13,.68);
    }
  }
  // Deep green centre, two seams of shallows, pale foam caught on the banks.
  let prev;
  for(let x=falls.x;x<=40;x+=2){
    const row=[-1.7,-.99,-.73,0,.73,.99,1.7].map(f=>{
      const z=stream(x)+f*width(x);
      // The valley stream shares one water level. Bank samples must never lift its centre.
      return [x,.085,z,f*6,x];
    });
    const tones=[0x86e4d2,0x69cfbe,0x2b9d9f,0x12627b,0x2b9d9f,0x69cfbe,0x86e4d2];
    if(prev)for(let k=0;k<6;k++)water.quad(prev[k],prev[k+1],row[k],row[k+1],tones[k],tones[k+1]);
    prev=row;
  }
  const radial=(i,r)=>[falls.x+42*r*Math.cos(i*.09817477),.11,falls.z+34*r*Math.sin(i*.09817477),i*.3,r*16];
  for(let i=0;i<64;i++)for(const [r,d,tone,next] of [[0,.7,0x165476,0x18869c],[.7,1.08,0x18869c,0x7ee4d6]])
    water.quad(radial(i,r),radial(i,d),radial(i+1,r),radial(i+1,d),tone,next);
  // Above the ramp the stream runs in a stone flume, then breaks over two shelves.
  prev=null;
  let length=0;
  for(let z=-476;z<=119;z++){
    const x=feederX(z),y=feederY(z),plunge=(z>0 && z<34)||z>62;
    const w=plunge?11+1.2*Math.sin(z/9):8.6;
    length+=Math.hypot(1,y-feederY(z-1));
    const row=Array.from({length:21},(_,i)=>[x+w*(i-10)/10,y+.25+.13*Math.sin(i+z*.28),z,i,plunge?length*.11:length*.53]);
    if(prev)for(let k=0;k<20;k++){
      const tint=plunge?[0x97ddeb,0xe1fbff,0x73badb,0xb9f5ff,0x8bd4ef][k%5]:k===0||k===19?0x9befe3:0x308fa7;
      water.quad(prev[k],prev[k+1],row[k],row[k+1],tint);
    }
    prev=row;
    if(z>=-110 && z<=0 && z%4===0){
      B.box(0x5f5856,x,y-2.1,z,21,4,4.35);
      for(const s of [-1,1])B.box(0xb69d7b,x+s*9.25,y+.1,z,1.42,2.4,4.36);
      if(z%24===0 && Math.abs(z+33)>10){
        const h=y-ground(x,z);
        if(h>2)B.box(0x786d63,x,y-h*.5-1,z,12,h+2,5);
      }
    }
    if(z>0 && z%3===0)for(const s of [-1,1]){
      const r=5+rand()*7;
      B.rock(rand()<.45?0x736d69:0x535666,x+s*(w+r*.78),y-r*.68,z,r,z);
    }
  }
  for(const [z,y] of [[119,.32],[33,158.3]])for(let i=0;i<74;i++){
    const r=rand()*1.7+.5;
    B.ball(i%3?0xc4f4f5:0x78cada,falls.x+(rand()-.5)*25,y+rand()*.54,z+rand()*7,r);
  }
  for(const x of bridges){
    const z=stream(x);
    for(let j=-21.5;j<22;j++){
      const y=crossingHeight(x,z+j);
      B.box(j%3===.5?0x825332:0x9f7148,x,y-.17,z+j,6,.34,1.04,.08*Math.sin(j*.072));
    }
    for(const s of [-1,1])for(let j=-21;j<=21;j+=3){
      const px=x+s*2.89,y=crossingHeight(x,z+j);
      B.cyl(px,y-.65,z+j,.14,3.9,0x593c2c);
      if(j<21)B.rod([px,y+1,z+j],[px,crossingHeight(x,z+j+3)+1,z+j+3],.1,0x653e25);
    }
  }
  // Hunting lodges face the clearings. Retain a continuous open centre on both loops.
  for(const [x,z] of blinds){
    const y=ground(x,z)+5.3;
    B.box(0x9c6a40,x,y,z,6,.45,6);
    for(const dx of [-2.5,2.5])for(const dz of [-2.5,2.5]){
      const base=ground(x+dx,z+dz)-1;
      B.cyl(x+dx,(base+y+3)/2,z+dz,.2,y+3-base,0x634027);
    }
    for(const s of [-1,1]){
      B.box(0x874329,x+s*1.8,y+3.68,z,4,.34,7.2,0,0,-s*.46);
      B.box(0x71452e,x+s*2.7,y+1,z,.17,.19,5.6);
    }
    for(let j=0;j<14;j++)B.box(0xb49769,x,y-j*.39,z+3.1,1.45,.13,.18);
    for(const s of [-1,1])B.cyl(x+s*.69,y-2.8,z+3.1,.09,6.9,0x53332a);
  }
  for(let i=0;i<1850;i++){
    const x=-756+rand()*770,z=54+rand()*292;
    if(x>-580 && x< -333 && z<191 || z<140 && x< -618 || pool(x,z)<1.29 ||
      onFooting(x,z,8)||nearSpan(x,z,16)||Math.abs(z-stream(x))<width(x)+5 || closeToPath(x,z,6))continue;
    const y=ground(x,z),h=6+rand()*13;
    if(y>26 || blinds.some(([a,b])=>Math.hypot(x-a,z-b)<9) || Math.hypot(x-hunt.x,z-hunt.z)<28 || Math.sin(x*.036+Math.cos(z/9))+Math.cos(z*.09)<-.5)continue;
    B.cyl(x,y+h*.2,z,h*.023,h*.64,0x583f32);
    for(let k=0;k<3;k++)B.cone([0x254c36,0x396534,0x69883a][k],x,y+h*(.47+.18*k),z,h*(.23-.036*k),h*.52);
  }
  water.finish();
  return {update(t){clock.value=t;}};
}
