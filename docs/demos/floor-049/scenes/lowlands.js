import {cliffStone} from '../render/cliff-stone.js';
// Floor 049 · Whitelamp's watercourse, trade road and forest.
// ai_assisted: true · human_reviewed: false
import {blinds,falls,hunt,stream,width,pool,shore,bridges,crossingHeight,tracks,closeToPath,feederX,feederY,culvert,huntRim} from '../render/lowlands.js';
import {buildGrotto} from "./grotto.js";
import {roadZ} from "../render/terrain.js";
import {rng,nearSpan,onFooting} from './hollow-layout.js';

export function buildLowlands(T,terrain,B,fog=[],noiseTex){
  const ground=terrain.userData.apronY, rand=rng(49872), clock={value:0};
  const c=new T.Color();
  function batch(name,curtain=false){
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
      const mat=new T.MeshLambertMaterial(opts);
      if(curtain)Object.assign(mat,{transparent:true,depthWrite:false,forceSinglePass:true});
      mat.customProgramCacheKey=()=>curtain?'049-fall':'049-stream';
      mat.onBeforeCompile=shader=>{
        shader.uniforms.flowTime=clock;
        shader.vertexShader='varying vec2 flow;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nflow=uv;');
        shader.fragmentShader='uniform float flowTime; varying vec2 flow;\n'+shader.fragmentShader.replace('#include <color_fragment>',
          curtain?`#include <color_fragment>
          float u=flow.x, v=flow.y-flowTime*3.6;
          bool inside=u>2.;
          if(inside){u-=4.;v=flow.y-flowTime*9.;}
          float strand=u*(inside?103.:12.)+.76*sin(v*.92+u*6.)+.34*cos(v*1.9-u*3.);
          if(inside)strand+=1.3*sin(v*.37+u*32.)+.53*cos(v*1.8+u*118.);
          float lace=sin(strand+sin(strand*2.3+v*.6))*.23
                    +sin(strand*3.7-v*.87)*.14+sin(v*1.6+u*9.)*.13;
          float foam=smoothstep(-.20,.36,lace+.12*sin(3.2*v+strand*.35));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(2.36,2.68,2.75),foam);
          if(inside){
            float mist=.18*sin(47.*u+v*.4)+.23*cos(123.*u-v*.35);
            float spray=smoothstep(-.45,.56,lace+mist+.13*sin(v*4.4+u*510.));
            diffuseColor.rgb=mix(vec3(.39,.91,1.15),vec3(3.25,3.8,4.2),spray);
          }
          diffuseColor.a=(.45+.53*foam)*(1.-smoothstep(.74,1.,abs(u)));
          `:
          '#include <color_fragment>\nfloat a=flow.y-flowTime*2.8; float u=flow.x; float warp=sin(u*.74+a*.19)+.7*cos(u*.33-a*.56); float r=sin(a*1.27+warp*3.)+sin(a*2.13+u*.49+warp)+.6*cos(u*2.4-a*.38); diffuseColor.rgb*=.94+.07*r; diffuseColor.rgb+=vec3(.055,.085,.08)*smoothstep(1.7,2.6,r);');
      };
      fog.push(mat);
      const mesh=new T.Mesh(geo,mat);mesh.name=name;mesh.receiveShadow=false;terrain.add(mesh);
    }
    return {quad,finish};
  }
  buildGorge(T,terrain,B,fog,noiseTex);
  const water=batch('Mirror Pine outflow');
  const veil=batch('East falls spray',true);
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
  const radial=(i,r)=>{
    const a=i*Math.PI/32,d=shore(a)*r;
    return [falls.x+42*d*Math.cos(a),.11,falls.z+34*d*Math.sin(a),i*.3,r*16];
  };
  for(let i=0;i<64;i++)for(const [r,d,tone,next] of [[0,.7,0x165476,0x18869c],[.7,1.08,0x18869c,0x7ee4d6]])
    water.quad(radial(i,r),radial(i,d),radial(i+1,r),radial(i+1,d),tone,next);
  // Recess the shadow behind the arch so the moving surface continues into it.
  for(const [mouth,facing] of [[culvert.inlet,-1],[culvert.outlet,1]]){
    const cx=feederX(mouth), spring=feederY(mouth)+2;
    for(let i=-9;i<=9;i++){
      const rise=Math.sqrt(100-i*i);
      B.box(0x10191b,cx+i,spring+rise/2-3,mouth-facing,1.03,rise+6,1);
    }
    for(const side of [-1,1]){
      B.box(0x514944,cx+side*11,spring-4,mouth-3*facing,3.4,8,9);
      B.box(0x99856b,cx+side*11,spring-.4,mouth,3.9,.8,3.6);
    }
    for(let i=0;i<19;i++){
      const a=(i+.5)*Math.PI/19, x=cx+10.9*Math.cos(a), y=spring+10.9*Math.sin(a);
      B.box(0x443e39,x,y,mouth-3*facing,3.4,2.1,7,0,0,a);
      B.box([0x897967,0x746758,0x96846e][i%3],x,y,mouth+.6*facing,i===9?4:3.2,1.78,2.2,0,0,a);
    }
  }
  // Broken clusters anchor the intake in the slope, clear of the road.
  const gravel=rng(49058);
  for(const side of [-1,1]){
    for(let z=-315;z<culvert.inlet-2;z+=2+gravel()*4){
      if(z< -81 && gravel()<.54)continue;
      const r=.5+gravel()*(z> -76?2.4:1.45);
      const x=feederX(z)+side*(7.5+gravel()*3);
      B.rock(gravel()<.5?0x686653:0x797569,x,feederY(z)-r*.42,z,r,gravel()*6);
    }
  }
  let prev=null;
  let length=0;
  for(let z=-476;z<=119;z++){
    const x=feederX(z),y=feederY(z),plunge=(z>0 && z<34)||z>62;
    const w=plunge?(z<34?7.9:8.6+5.2*(z-63)/56):8.6;
    length+=Math.hypot(1,y-feederY(z-1))*(plunge ? .14 : .53);
    // Fold the core across the cliff and fan it out at each impact.
    const t=z<=33?z/33:(z-63)/56;
    const arc=plunge?Math.sin(Math.PI*t):0;
    const row=Array.from({length:21},(_,i)=>{
      const u=(i-10)/10;
      const fold=Math.sin(u*10+t*3)+.45*Math.sin(u*23-t*5);
      return [x+w*u+arc*(1.3*Math.sin(t*5)+u*t*3),y+.25+.13*Math.sin(i+z*.28),
        z+arc*(1.7+fold),i,length];
    });
    const tone=i=>!plunge?(z>=culvert.inlet-3 && z<culvert.outlet?0x18373b:
      Math.abs(i-10)>8?0x538c80:Math.abs(i-10)>5?0x397e77:0x266572):
      Math.sin(i*.96+t*3)>.15?0x72c8d9:0x318fa8;
    if(prev)for(let k=0;k<20;k++)
      water.quad(prev[k],prev[k+1],row[k],row[k+1],tone(k),tone(k+1));
    // A second sheet hugs the inside of the fall, visible from the cave.
    if(z>=113){
      const inner=([x,y,z,u])=>[x,y,z-.52,4+(u-10)/10,-y*1.8];
      for(let k=0;k<20;k++)veil.quad(inner(prev[k]),inner(prev[k+1]),inner(row[k]),inner(row[k+1]),0x74bdce);
    }
    prev=row;
  }
  // Preserve the downstream spray and woodland seeds after retiring 78 rocks.
  for(let i=0;i<156;i++)rand();
  // Separate jets leave the lip together, then follow different arcs.
  for(const [start,end] of [[0,33],[63,119]]){
    for(const [offset,radius,reach] of [[-8,3,5],[-3,5,8],[4,4.6,6],[9,2,9],[-6,1.2,11],[2,1.6,12]]){
      let last;
      for(let j=0;j<=48;j++){
        const t=j/48,z=start+(end-start)*t,y=feederY(z),arc=Math.sin(Math.PI*t);
        const spread=start===0 ? .82+.18*t:1+.62*t;
        const strip=Array.from({length:9},(_,i)=>{
          const u=i/4-1;
          return [feederX(z)+spread*(offset+u*radius)+arc*Math.sin(offset+t*6),
            y+.34,z+reach*arc+2*t+(.52-u*u)*arc,u,(feederY(start)-y)*.14+offset];
        });
        if(last)for(let k=0;k<8;k++)
          veil.quad(last[k],last[k+1],strip[k],strip[k+1],0xa5dee8);
        last=strip;
      }
    }
  }
  // Two thin spillways peel off over the exposed right bank.
  for(const [offset,fan,r] of [[6,23,2.1],[8,29,1.2]]){
    let last;
    for(let j=0;j<=48;j++){
      const t=j/48,z=63+56*t;
      const strip=[-1,0,1].map(u=>[feederX(z)+offset+fan*Math.sin(t*1.55)+r*u*(1+t),
        feederY(z)+.4,z+Math.sin(Math.PI*t)*27+14*t,u,offset+t*22]);
      if(last)for(let k=0;k<2;k++)veil.quad(last[k],last[k+1],strip[k],strip[k+1],0x99d7df);
      last=strip;
    }
  }
  // Low overlapping splash arcs instead of a row of foam spheres.
  for(const z of [119,33])for(let i=0;i<74;i++){
    const r=rand()*2.3+.6,x=feederX(z)+(rand()-.5)*(z===33?15:34),h=rand()*.54,d=z+rand()*7;
    const point=(u,t)=>[x+r*u*(1+t),feederY(d+t*r*2)+.36+(1-u*u)*(h+r*Math.sin(Math.PI*t))-t*.45,d+t*r*2,u,t+i];
    for(let j=0;j<4;j++)for(let k=-2;k<2;k++){
      const u=k/2,t=j/4;
      veil.quad(point(u,t),point(u+.5,t),point(u,t+.25),point(u+.5,t+.25),0xc4f4f5);
    }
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
  // A belt of mixed-height conifers follows the south bank. Keep clear
  // sight lines along paths and around the hunting blinds and bridge feet.
  const grove=rng(49179);
  for(let i=0;i<2400;i++){
    const x=-722+grove()*665,z=155+grove()*190;
    const patches=Math.sin(x/31+z/24)+.7*Math.cos(x/17-z/15);
    if(z<stream(x)+width(x)+10 || z<196 && x> -600 || pool(x,z)<1.38 ||
      onFooting(x,z,10)||nearSpan(x,z,19)||closeToPath(x,z,6)||
      Math.hypot(x-hunt.x,z-hunt.z)<33||blinds.some(([a,b])=>Math.hypot(x-a,z-b)<13))continue;
    const y=ground(x,z);
    if(y<0 || y>35 || Math.abs(ground(x+3,z)-y)>3 || Math.abs(ground(x,z+3)-y)>3)continue;
    if(patches<-.75 && z<288)continue;
    const h=8+grove()*11+2*patches,w=h*(.2+grove()*.13);
    B.cyl(x,y+h*.18,z,.22,h*.61,0x563a2b);
    B.cone(i%3?0x2d5839:0x416337,x,y+h*.41,z,w,h*.64);
    B.cone(i%3?0x547b3c:0x799643,x,y+h*.71,z,w*.76,h*.59);
  }
  // Clumps on the verge separate the exposed cliff from the freight road.
  // The tree line recedes at bridge approaches and on bare steep ground.
  const verge=rng(49896);
  for(let i=0;i<125;i++){
    const cx=-632+verge()*907,cz=-9-verge()*98;
    for(let k=0;k<12;k++){
      const x=cx+38*(verge()-.5),z=cz+32*(verge()-.5);
      if(z> -10 || Math.abs(x+680)<34 || Math.abs(z-roadZ(x))<12 ||
        nearSpan(x,z,22)||onFooting(x,z,10)||x>0 && z> -64)continue;
      const y=ground(x,z),h=5+verge()*13;
      if(Math.abs(y-ground(x,z+4))>4.7 || Math.abs(y-ground(x+3,z))>4)continue;
      B.cyl(x,y+.15*h,z,.24,h*.6,0x503924);
      B.cone(0x254c39,x,y+.38*h,z,.29*h,.71*h);
      B.cone(i%3?0x4d703d:0x6e8438,x,y+.68*h,z,.22*h,.65*h);
    }
  }
  // Broken foam crescents radiate out from the main impact.
  for(let j=0;j<4;j++){
    const ring=(i,u)=>{
      const a=i*Math.PI/48, r=9+j*4+u*.48+.61*Math.cos(7*a+j);
      return [falls.x-6+1.38*r*Math.cos(a),.18,122+r*Math.sin(a),u,i*.13+j];
    };
    for(let i=1;i<47;i++)if(Math.sin(i*.52+j*4)>.02){
      for(const u of [-1,0])veil.quad(ring(i,u),ring(i,u+1),ring(i+1,u),ring(i+1,u+1),0x92dadd);
    }
  }
  water.finish();
  veil.finish();
  const cave=buildGrotto(T,terrain,fog);
  const mist=buildSpray(T,terrain,fog);
  return {update(t,day){clock.value=t;mist(t,day);cave(t,day);}};
}

// A continuous folded rock face. Its centre stays behind the water, while
// the wings turn back into the mountain and the lower west bank fans out.
function buildGorge(T,terrain,B,fog,noiseTex){
  const rand=rng(49772),pos=[],colors=[],color=new T.Color();
  const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  function face(a,b,c,tint,light){
    color.setHex(tint).multiplyScalar(light);
    for(const p of [a,b,c]){
      pos.push(p[0],p[1],p[2]);
      colors.push(color.r,color.g,color.b);
    }
  }
  // Sculpt the continuous wall itself. Each inclined joint bounds a broad
  // face; neighbouring faces meet along the deeper of their two shoulders.
  // Distance from stream, elevation, half width/height, relief, shear, dip.
  const west=[
    [37,328,31,72,38,-.14,.42], [87,307,43,86,30,.22,-.36],
    [54,255,37,62,44,.26,-.52], [29,206,18,49,24,-.19,.61],
    [93,188,50,68,41,-.24,.23], [53,136,29,55,29,.09,.67],
    [34,92,20,44,21,.18,-.43]
  ];
  const east=[
    [59,351,39,67,32,.18,-.31], [33,287,21,80,34,-.12,.55],
    [77,245,38,70,48,-.28,-.41], [42,208,28,62,36,.27,.38],
    [24,161,16,43,22,-.13,-.48], [61,123,32,55,27,-.12,.41],
    [35,71,19,46,17,.14,.29]
  ];
  function sculpt(p,side,t){
    const y=p[1],d=p[4];
    const trim=ease((d-17)/22)*ease((t-1)/5)*ease((55-t)/9);
    if(!trim)return p;
    let relief=0;
    for(const [cx,cy,w,h,depth,lean,dip] of side<0?west:east){
      const u=(d-cx-lean*(y-cy))/w, v=(y-cy+dip*(d-cx))/h;
      // Unequal bevels and a clipped corner avoid a row of flat caps.
      const edge=Math.max(u,-u*.87,v,-v*.91,.71*u+.68*v,-.67*u+.79*v);
      const plane=.98-.17*u+.12*v-.24*Math.abs(u+.18*v);
      relief=Math.max(relief,depth*Math.min(plane,(1-edge)*2.65));
    }
    // Keep the vertical stream visible from the flanks. Break up the
    // diagonal creases with a shallow, continuous weathered edge.
    const erosion=1.3*Math.sin(.24*d+.13*y)+.8*Math.sin(.33*y-.18*d);
    return [p[0],y,p[2]+trim*Math.max(0,relief+erosion)];
  }
  const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
  // Refine the existing wall grid only inside the waterfall cut. Unmoved
  // boundary vertices keep the mouth, cascade, pool and road unchanged.
  function wallPatch(a,b,c,d,side,j,tone,value){
    const cols=2,rows=j<=22?3:1;
    let prev;
    for(let r=0;r<=rows;r++){
      const v=r/rows, lo=mix(a,c,v), hi=mix(b,d,v), row=[];
      for(let k=0;k<=cols;k++){
        row.push(sculpt(mix(lo,hi,k/cols),side,j-1+v));
      }
      if(prev)for(let k=0;k<cols;k++){
        face(prev[k],prev[k+1],row[k],tone,value);
        face(prev[k+1],row[k+1],row[k],tone,value);
      }
      prev=row;
    }
  }
  for(const side of [-1,1]){
    let last;
    for(let j=-3;j<=65;j++){
      const z=j<0?0:j<=22?33*j/22:j<=30?33+(j-22)*30/8:63+56*Math.min(1,(j-30)/32);
      const y=j<0?culvert.lip+j*2:j>62?-(j-62)*13:feederY(z);
      const row=[];
      for(let i=0;i<=34;i++){
        const u=i/34,span=side<0?185:122-59*ease(z/115);
        const d=u*span, bank=ease((d-5)/22),edge=ease((u-.6)/.4);
        const phase=d*.052+z*.079*side;
        const ridge=Math.sin(phase)+.45*Math.cos(phase*2.3+z*.1);
        const seam=Math.sin(y*.063-d*.10*side+ridge*.49)+.47*Math.cos(d*.14+y*.082);
        const x=feederX(z)+side*d;
        const tilt=side<0?-.55:.23-.95*ease((y-155)/254);
        // Raise two uneven shoulders beyond the spill lip. Sink the
        // rear strip before the freight road so no flat cap meets the sky.
        const crest=ease((y-323)/102);
        const notch=ease((d-7)/27)*(1-ease((d-44)/88));
        const crown=notch*crest*((side<0?37:26)+5*Math.sin(d/13+side));
        const h=y+bank*(ridge*8+tilt*d+2*seam+rand()*1.6)-edge*98+crown
          -(j===-3?148:0)-(1-bank)*crest*3;
        let front=z-4+bank*(12+8*ridge+2*seam+rand()*2)
          +bank*(side<0?22:4)*ease((z-69)/37)-edge*(z+31)
          -bank*ease((y-300)/128)*19;
        // Fold the east spur into the hillside before the trade road.
        if(side>0){
          front-=ease((x+655)/36)*Math.max(0,front-34);
          front-=ease((z-63)/28)*ease((d-9)/14)*6;
        }
        front+=crest*(notch*18+2);
        row.push([x,h,j<0?Math.min(front,-2)+j*5:front,seam,d]);
      }
      if(last)for(let i=0;i<34;i++){
        // Leave a notch only in the centre of the two banks.
        if(j>=61 && i<(side<0?1:3))continue;
        const a=last[i],b=last[i+1],c=row[i],d=row[i+1];
        const pitch=Math.abs(c[1]-a[1])/(.4+Math.abs(c[2]-a[2]));
        const turf=i>4 && c[2]>a[2] && c[1]<290 && (pitch<.65 ||
          (side<0 && pitch<2.3 && c[1]<88 && c[3]>.05));
        const tone=turf?0x91ac52:i<3?0x52636c:
          c[3]>1?0xada293:c[3]<-.76?0x84848e:0x98979e;
        const value=(.98+rand()*.19)*(1-.45*ease((i-18)/12));
        if(j>=2 && j<=55){
          wallPatch(a,b,c,d,side,j,turf?tone:0x997358,value);
        }else{
          face(a,b,c,tone,value);
          face(b,d,c,tone,value*.94);
        }
        if(turf && side<0 && c[1]>4 && c[2]>26 && rand()<.22){
          const h=4+rand()*8;
          B.cyl(c[0],c[1]+h*.22,c[2],.17,h*.66,0x584035);
          for(let k=0;k<3;k++)B.cone([0x24483d,0x3f633e,0x698840][k],c[0],c[1]+h*(.43+.21*k),c[2],h*(.24-.035*k),h*.56);
        }
      }
      last=row;
    }
  }

  // Interleaved benches tie the waterfall buttresses into the long rims.
  // Trace each cross-section against the actual triangulated ground.
  const ground=terrain.userData.apronY;
  function rim(count,point){
    let prev;
    for(let i=0;i<=count;i++){
      const u=i/count,fade=ease(i/8)*ease((count-i)/8);
      const bend=5*Math.sin(i*.26)+3*Math.sin(i*.55+.4)+1.7*Math.cos(i*1.13);
      const crest=point(u,0),foot=point(u,1);
      const row=[];
      for(let k=0;k<=24;k++){
        const t=k/24;
        const [cx,cz]=point(u,t);
        const bulge=fade*Math.sin(Math.PI*t);
        const fold=Math.sin(i*.18+4*t)+.48*Math.cos(i*.39-6*t)+.25*Math.sin(i*.93+t);
        const d=bulge*(.155+.057*fold+.003*bend);
        const x=cx+(foot[0]-crest[0])*d,z=cz+(foot[1]-crest[1])*d;
        const y=ground(cx,cz)+bulge*(12+3*fold)+rand()*.75-4;
        const vein=Math.sin(.074*y+.27*i+fold);
        const tint=vein>.79?0x92877c:vein<-.47?0x62616a:0x767176;
        row.push([x,y,z,tint]);
      }
      if(prev)for(let j=0;j<row.length-1;j++){
        const slope=Math.abs(row[j][1]-row[j+1][1]);
        const tint=slope<2.6?0x758349:row[j][3],shade=.76+rand()*.35;
        face(prev[j],prev[j+1],row[j],tint,shade);
        face(row[j],prev[j+1],row[j+1],tint,shade*.94);
      }
      prev=row;
    }
  }
  rim(143,(u,t)=>{
    const x=-606+456*u;
    const brow=roadZ(x)+14+4*Math.cos(x/19);
    const z=brow+(28+7*Math.sin(x/26)+4*Math.sin(x/11)-brow)*t;
    return [x,z];
  });
  rim(130,(u,t)=>{
    const x=-615+413*u;
    const [foot,top]=huntRim(x);
    return [x,top+(foot+10-top)*t];
  });
  rim(53,(u,t)=>{
    const z=105+192*u;
    const bend=ease((z-154)/106)*87+51*ease((z-154)/183);
    return [-830+bend+73*t+6*Math.sin(z/13),z];
  });

  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  fog.push(mat);
  const mesh=new T.Mesh(geo,mat);
  mat.onBeforeCompile=shader=>cliffStone(shader,'max(1.-smoothstep(.48,.9,abs(faceN.y)),smoothstep(.035,.09,vColor.r-vColor.b))',noiseTex);
  mat.customProgramCacheKey=()=> '049-gorge-stone';
  mesh.name='Folded gorge';terrain.add(mesh);
}

// Shared soft sprite, animated ballistically at both impacts. Match the
// daylight mix because point sprites do not respond to the scene lights.
function buildSpray(T,terrain,fog){
  const rand=rng(49118),count=320,xyz=new Float32Array(count*3);
  const seeds=Array.from({length:count},(_,i)=>[i<230?119:33,rand(),rand(),rand(),rand()]);
  const pixels=new Uint8Array(32*32*4);
  for(let i=0;i<1024;i++){
    const r=Math.hypot(i%32-15.5,Math.floor(i/32)-15.5)/16;
    pixels.set([255,255,255,Math.floor(255*Math.max(0,1-r*r)**3)],4*i);
  }
  const map=new T.DataTexture(pixels,32,32);
  map.magFilter=T.LinearFilter;map.needsUpdate=true;
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(xyz,3);
  pos.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',pos);
  const mat=new T.PointsMaterial({map,size:11,transparent:true,depthWrite:false,opacity:.105});
  const points=new T.Points(geo,mat);
  points.name='Impact mist';geo.boundingSphere=new T.Sphere(new T.Vector3(falls.x,81,80),112);
  terrain.add(points);fog.push(mat);
  return (time,day=0)=>{
    mat.color.setRGB(.72,.92,1).multiplyScalar(.011+.97*day);
    for(let i=0;i<count;i++){
      const [z,a,b,c,d]=seeds[i],t=(a+time*(.31+.36*b))%1;
      const width=z===119?34:15;
      pos.setXYZ(i,feederX(z)+(c-.5)*(width+t*9),feederY(z)-1+4*t*(1-t)*(2+b*b*10),
        z+1+d*6+t*7);
    }
    pos.needsUpdate=true;
  };
}
