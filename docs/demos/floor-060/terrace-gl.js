"use strict";
// 尺度只供遊戲鏡頭和碰撞使用。靜態場景只在設計或季節變化時重建。
(() => {
const minus=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s), plus=(a,b)=>a.map((v,i)=>v+b[i]);
const norm=a=>mul(a,1/(Math.hypot(...a)||1));
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const up=[0,1,0];
function geometry(){
  let out=new Float32Array(65536),used=0,cover=0;
  const colors=new Map();
  // 天色只改少數窗格、錶針和雨中的花梗。保留待繪形狀及其所屬樓層，
  // 各時段只重填這組，不重送街區。造景期間把亂數取完，回到同一時段得到同一場景。
  const phases=[];
  function onSky(fn){phases.push([cover,fn])}
  function dusk(day,night,lit=null,threshold=.25){return {day,night,lit,threshold}}
  function skyLayer(){
    // 呼叫前主體已上傳。丟掉造街時的大片暫存，只留少量可改動構件。
    out=new Float32Array(65536);used=0;
    return env=>{
      used=0;
      for(const [mask,paint] of phases){cover=mask;paint(env)}
      cover=0;
      return out.subarray(0,used);
    };
  }
  function face(color,pts,mat=0){
    if(typeof color==="object"){
      onSky(env=>{
        const lit=env.night>color.threshold;
        face(lit?color.night:color.day,pts,lit?(color.lit??mat):mat);
      });
      return;
    }
    if(!colors.has(color))colors.set(color,rgb(color));
    const c=colors.get(color),a=pts[0];
    const n=norm(cross(minus(pts[1],a),minus(pts[2],a)));
    if(used+30*(pts.length-2)>out.length){
      const grown=new Float32Array(out.length*2);grown.set(out);out=grown;
    }
    for(let i=2;i<pts.length;i++)
      for(const p of [a,pts[i-1],pts[i]]){
        out[used++]=p[0];out[used++]=p[1];out[used++]=p[2];
        out[used++]=n[0];out[used++]=n[1];out[used++]=n[2];
        out[used++]=mat===61?p[3]:c[0];out[used++]=mat===61?p[4]:c[1];out[used++]=c[2];out[used++]=mat+cover;
      }
  }
  function strip(c,a,b,m,cap=true){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      face(c,[a[i],a[j],b[j],b[i]],m);
    }
    if(cap){face(c,a,m);face(c,b,m)}
  }
  function box(c,x,y,z,w,h,d,m=0){
    const f=t=>[[x-w/2,t,z-d/2],[x+w/2,t,z-d/2],[x+w/2,t,z+d/2],[x-w/2,t,z+d/2]];
    strip(c,f(y-h/2),f(y+h/2),m);
  }
  function axes(a,b){
    const t=norm(minus(b,a)),u=norm(cross(t,Math.abs(t[1])>.999?[0,0,1]:up));
    return [u,cross(t,u)];
  }
  function beam(c,a,b,w,d=w,m=1){
    const [u,v]=axes(a,b);
    const f=p=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j])=>plus(plus(p,mul(u,i*w/2)),mul(v,j*d/2)));
    strip(c,f(a),f(b),m);
  }
  const ring=(p,u,v,r,n)=>Array.from({length:n},(_,i)=>{
    const t=2*Math.PI*i/n;
    return plus(plus(p,mul(u,Math.cos(t)*r)),mul(v,Math.sin(t)*r));
  });
  function tube(c,a,b,r,s=r,n=10,m=0){
    const [u,v]=axes(a,b);
    strip(c,ring(a,u,v,Math.max(.0001,r),n),ring(b,u,v,Math.max(.0001,s),n),m);
  }
  function ball(c,x,y,z,w,h,d,m=0){
    const f=(k,r)=>ring([x,y+h*k,z],[w,0,0],[0,0,d],r,7);
    const a=f(-.84,.51),b=f(-.12,1),t=f(.55,.85),e=f(.96,.25);
    strip(c,a,b,m,false);strip(c,b,t,m,false);strip(c,t,e,m,false);face(c,a,m);face(c,e,m);
  }
  // 臉頰、眼睛和手部在近看時用橢球的連續法線。遠景仍走原低面數分支。
  function rounded(c,x,y,z,w,h,d,m=0){
    const start=used,n=w>.15?18:w>.036?10:8,rings=w>.15?10:6;
    let last;
    for(let i=0;i<=rings;i++){
      const a=(i/rings-.5)*Math.PI;
      const contour=ring([x,y+Math.sin(a)*h,z],[w,0,0],[0,0,d],Math.max(.002,Math.cos(a)),n);
      if(last)strip(c,last,contour,m,false);
      last=contour;
    }
    for(let i=start;i<used;i+=10){
      const nx=(out[i]-x)/(w*w),ny=(out[i+1]-y)/(h*h),nz=(out[i+2]-z)/(d*d);
      const len=Math.hypot(nx,ny,nz)||1;
      out[i+3]=nx/len;out[i+4]=ny/len;out[i+5]=nz/len;
    }
  }
  return {face,box,tube,beam,ball,rounded,onSky,dusk,skyLayer,roomCover:on=>{cover=on?100:0},vertices:()=>out.subarray(0,used)};
}
const vs=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 tint;
layout(location=3) in float material;
uniform vec3 eye, rightV, upV, ahead, lamp, offset;
uniform vec2 zoom,framing;
uniform bool depthOnly,skyPass,mirrorPass,roomView;
uniform bool windowMirror;
uniform vec4 panePlane;
uniform float flow,roll,stretch,mirrorLevel;
uniform vec4 bird;
uniform bool winged;
uniform float birdScale;
uniform vec4 posture,glance,footL,footR;
uniform int atWork;
uniform vec2 haul;
uniform vec4 paperWork;
uniform vec2 quayLamp;
uniform vec3 dye;
mat2 twist(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
out vec3 pos, N, albedo, uvz, stock;
flat out float M;
flat out float walker;
void main(){
 walker=0.;
 if(skyPass){
   vec2 uv=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
   pos=ahead+rightV*(uv.x-framing.x)/zoom.x+upV*(uv.y-framing.y)/zoom.y;
   gl_Position=vec4(uv,.999999,1.);return;
 }
 stock=position;pos=position;N=normal;albedo=tint;M=material;
 if(M>=100.){
   M-=100.;
   if(roomView&&!depthOnly){gl_Position=vec4(2.,2.,2.,1.);return;}
 }
 if(M>=70.&&M<=76.){
   // 以各自的肩、髖、膝與頸為軸。位置與法線同步，倒影和投影沿用同一姿勢。
   float side=M==72.||M==74.?-1.:1.;
   float stepAngle=posture.y*side;
   float rise=posture.z;
   if(M==74.||M==75.){
     if(atWork==3){stepAngle=0.;}
     else if(atWork==1){
       stepAngle=-1.05;
       if(pos.y<.41){
         mat2 lower=twist(-stepAngle);
         pos.yz=lower*(pos.yz-vec2(.41,0.))+vec2(.41,0.);
         N.yz=lower*N.yz;
       }
     }else if(pos.y<.36){
       mat2 knee=twist(max(0.,stepAngle)*.34);
       pos.yz=knee*(pos.yz-vec2(.355,0.))+vec2(.355,0.);
       N.yz=knee*N.yz;
     }
     mat2 hip=twist(stepAngle);
     pos.yz=hip*(pos.yz-vec2(.68,0.))+vec2(.68,0.);
     N.yz=hip*N.yz;
   }else{
     if(M==72.||M==73.){
       float lift=atWork==2?.325:atWork==1?.229+posture.w*.194:M==73.?posture.w:0.;
       if(atWork==3){lift=.325*posture.w;stepAngle*=1.-posture.w;}
       if(atWork==2)stepAngle=0.;
       mat2 elbow=twist(-lift*.92);
       if(pos.y<.813){
         pos.yz=elbow*(pos.yz-vec2(.81,.052))+vec2(.81,.052);
         N.yz=elbow*N.yz;
       }
       mat2 shoulder=twist(-stepAngle*.71-lift*1.16);
       pos.yz=shoulder*vec2(pos.y-1.101,pos.z)+vec2(1.101,0.);
       N.yz=shoulder*N.yz;
       mat2 wave=twist(atWork==0?lift*.43:0.);
       pos.xy=wave*(pos.xy-vec2(.207,1.10))+vec2(.207,1.10);
       N.xy=wave*N.xy;
     }
     if(M==71.||M==76.){
       if(M==76.)pos.y=1.406+(pos.y-1.406)*glance.x;
       mat2 nod=twist(glance.y),watch=twist(-glance.z);
       pos.yz=nod*(pos.yz-vec2(1.24,0.))+vec2(1.24,0.);N.yz=nod*N.yz;
       pos.xz=watch*pos.xz;N.xz=watch*N.xz;
     }
     float follow=clamp((pos.y-.55)*1.53,0.,1.);
     if(atWork==3&&(M==72.||M==73.))follow=mix(follow,1.,posture.w);
     pos.y+=rise*follow;
   }
   if(atWork==1)pos.y-=.27*(1.-cos(1.05));
   mat2 yaw=twist(-posture.x);
   pos.xz=yaw*pos.xz;N.xz=yaw*N.xz;
   pos*=glance.w;
   if(atWork==3&&(M==74.||M==75.)){
     vec4 foot=M==74.?footL:footR;
     vec3 shoe=position;
     shoe.xz=twist(-foot.w)*(shoe.xz-vec2(.119*side,.035));
     float contact=1.-smoothstep(.234,.712,position.y);
     pos=mix(pos,shoe*glance.w+foot.xyz,contact);
     N.xz=mix(N.xz,twist(-foot.w)*normal.xz,contact);
   }
   if(M==70.||M==72.||M==73.)albedo*=dye;
   walker=1.;stock=pos;M=0.;
 }
 if(winged){
   if(M==30.||M==31.){
     float d=M==30.?-1.:1.;
     vec3 joint=vec3(-.021,.192,d*.052);
     vec3 q=pos-joint;
     float a=bird.x*d,b=-bird.z*d;
     mat2 fold=mat2(cos(a),-sin(a),sin(a),cos(a));
     mat2 beat=mat2(cos(b),sin(b),-sin(b),cos(b));
     q.z*=1.-.265*bird.x;
     q.xz=fold*q.xz;N.xz=fold*N.xz;
     q.yz=beat*q.yz;N.yz=beat*N.yz;
     pos=joint+q;M=0.;
   }
   if(pos.y>.23)pos.x+=bird.w*(pos.y-.23);
   mat2 heading=mat2(cos(bird.y),sin(bird.y),-sin(bird.y),cos(bird.y));
   pos.xz=heading*pos.xz;N.xz=heading*N.xz;
   pos*=max(1.,birdScale);
 }
 if(stretch>0.)pos.y*=stretch;
 if(roll!=0.){
   mat2 wind=mat2(cos(roll),sin(roll),-sin(roll),cos(roll));
   pos.yz=wind*pos.yz;N.yz=wind*N.yz;
 }
 if(haul.x>0.){
   mat2 turn=twist(-haul.y);
   pos.xz=turn*pos.xz;N.xz=turn*N.xz;pos*=haul.x;
 }
 pos+=offset;
 // 木座留在原位。燈罩、兩道狹窗和指針一起繞銅環轉動，投影也走同一軸。
 if(M>=50.&&M<=52.){
   mat2 rot=twist(-quayLamp.x);
   vec2 hub=vec2(5.489,14.067);
   pos.xz=hub+rot*(pos.xz-hub);
   N.xz=rot*N.xz;
   M=M==50.?1.:M==51.?3.:52.;
 }
 if(M==53.){
   float t=abs(paperWork.w);
   float h=clamp((1.618-pos.y)/.171,0.,1.);
   float a=sign(paperWork.w)*smoothstep(0.,.17,t)*(1.-smoothstep(.74,1.,t))
          *(.921+.153*sin(17.1*t-4.7*h+pos.z));
   pos.z+=paperWork.y+.167*sin(a)*h;
   pos.y+=.167*(1.-cos(a))*h;
   N.yz=twist(a)*N.yz;M=2.;
 }
 // 曬紙窗。前板、內匣和把手齊動，沿雨棚的短料和試紙另走一條滑軌。
 if(M>=42.&&M<=45.){
   pos.x-=paperWork.x;
   M=M==42.?1.:M==43.?3.:M==45.?2.:0.;
 }else if(M==46.||M==47.||M==48.){
   if(M==48.){
     if(paperWork.z==0.){gl_Position=vec4(2.,2.,2.,1.);return;}
     if(paperWork.z<0.){pos.z=-20.01-pos.z;N.z=-N.z;}
     M=2.;
   }
   if(M==46.)M=1.;
   pos.z+=paperWork.y;
 }else if(M==49.){
   if(abs(paperWork.w)<.00001||depthOnly){gl_Position=vec4(2.,2.,2.,1.);return;}
   float splash=abs(paperWork.w);
   float delta=2.517-pos.y;
   float phase=floor(delta*8.)*.125;
   float a=mod(phase+splash*3.84,1.28)+(delta-phase);
   pos.z=-10.005+sign(paperWork.w)*(pos.z+10.005+.868*(a-delta)/1.113);
   pos.y=2.517-a;
   M=4.;
 }
 if(M==14.){
   vec2 hub=vec2(-16.32,19.55);
   float a=flow*.29;
   mat2 breeze=mat2(cos(a),sin(a),-sin(a),cos(a));
   pos.xy=hub+breeze*(pos.xy-hub);
   N.xy=breeze*N.xy;M=1.;
 }
 // 報時塔的 18 齒主輪帶動兩只 12 齒副輪。貨梯捲輪、載台、配重共用同一行程。
 if(M>=15.&&M<=21.){
   float travel=4.05*clamp(1.14*sin(flow*.381),-1.,1.);
   if(M<=18.){
     vec2 hub=M==15.?vec2(4.487,6.7):M==18.?vec2(18.53,-13.24):vec2(4.388,M==16.?7.508:5.892);
     float a=M==18.?-travel/1.92:flow*(M==15.?.36:-.54);
     mat2 wheel=mat2(cos(a),sin(a),-sin(a),cos(a));
     pos.yz=hub+wheel*(pos.yz-hub);N.yz=wheel*N.yz;
   }else if(pos.y<17.)pos.y+=M==21.?-travel:travel;
   M=M==19.?1.:3.;
 }
 if(M==57.||M==58.){
   // 料車和夾具在同一根軌道上。端部稍停再回程，腳下的軌道、兩側卸貨台固定。
   float side=sign(pos.x);
   float x=sin(flow*.531+side*.698);
   pos.x+=1.576*x*(1.5-.5*x*x);
   M=M==57.?1.:3.;
 }
if(M==59.){
   // 夾住的上緣不位移；向下的紙角依原場景風場擺動。
   float len=clamp(2.871-pos.y,0.,1.11);
   float b=.083*sin(flow*1.68+pos.z)+.027*sin(flow*3.13+pos.z*2.);
   pos.x+=b*len*len;
   pos.y+=b*b*len*len*.64;
   N.xy=twist(b*len*1.782)*N.xy;
   M=0.;
 }

 if(M==55.){
   float gust=sin(flow*2.06+pos.x*.9)+.47*sin(flow*4.07+pos.z*3.);
   pos.xz+=vec2(.011,.008)*gust;M=5.;
 }
 if(M==11.||M==12.||M==28.){
   float breeze=sin(flow*1.68+pos.x*1.6+pos.z)*.63+sin(flow*2.86+pos.x*.86+pos.y*3.1)*.37;
   float bend=M==28.?.076:M==11.?.049:.126;
   pos.xz+=vec2(.48,1.)*bend*breeze;
 }
 if(M==8.&&pos.z>10.&&pos.y<0.)pos.y+=.014*sin(pos.z*4.+pos.x*2.1+flow*2.);
 if(M==8.&&pos.x>12.&&pos.z<9.1&&pos.y>.52){
    float splash=max(0.,pos.y-.52);
    pos.y+=.04*sin(4.3*flow+pos.z*2.2)*splash;
    pos.x+=.023*sin(3.71*flow+pos.x*1.3)*splash;
 }
 vec3 q=pos-vec3(0.,2.,0.);
 vec3 side=normalize(cross(lamp,vec3(0,1,0)));
 vec3 ls=vec3(dot(q,side)/26.,dot(q,cross(side,lamp))/26.,-dot(q,lamp)/42.);
 uvz=ls*.5+.5;
 if(depthOnly){gl_Position=vec4(ls,1.);return;}
 vec3 projected=pos;
 if(mirrorPass){
   if(windowMirror)projected-=2.*dot(vec4(pos,1.),panePlane)*panePlane.xyz;
   else projected.y=2.*mirrorLevel-pos.y;
 }
 vec3 d=projected-eye;
 float z=dot(d,ahead);
 // 高空視角拉開最近裁切面，避免地磚與鋪面在遠距離爭用深度。
 float clip=eye.y>20.?z*1.020202-4.040404:z*1.0005-.1;
 gl_Position=vec4(vec2(dot(d,rightV),dot(d,upV))*zoom+z*framing,clip,z);
}`;
const fs=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 pos,N,albedo,uvz,stock;
flat in float M;
// 固定貼地鋪面、流動水面、其他材質共用一組頂點，分程序計算原有材質。
#ifdef WATER_FACES
#define M 8.
const bool onWater=true;
const bool onPaving=false;
#elif defined(PAVED_FACES)
#define M 13.
const bool onWater=false;
const bool onPaving=true;
#else
const bool onWater=false;
const bool onPaving=false;
#endif
flat in float walker;
uniform vec4 riverMotion;
uniform vec3 eye,lamp,fog,tone;
uniform bool depthOnly,skyPass,mirrorPass,mirrorReady;
uniform bool windowMirror;
uniform vec4 panePlane;
uniform vec3 skyTop;
uniform vec2 viewport;
#ifndef FULL_WALLS
uniform highp sampler2D underPane;
uniform bool transparentPass;
#endif
uniform sampler2D roundView;
uniform vec4 paneRegion;
uniform float paneGain;
uniform sampler2D reflection,writing;
uniform vec4 paperWork;
uniform vec2 quayLamp;
uniform float flow,mirrorLevel;
uniform bool sampleLight;
uniform float mist,dark,wet,streetBuilt,readingLamp;
uniform vec3 cartPath;
uniform sampler2DShadow maps,motionMap;
uniform bool softPass,roomView;
out vec4 frag;
float hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
uniform highp sampler2D surfaceCells;
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec2 q=textureLod(surfaceCells,(i+f+.5)*(1./1024.),0.).rg;
 return dot(q,vec2(256./257.,1./257.));
}

float padPrint(vec2 p,vec2 center,float angle){
  vec2 d=p-center;
  float c=cos(angle),s=sin(angle);
  vec2 m=abs(mat2(c,s,-s,c)*d);
  return length(max(vec2(0.),abs(m-vec2(.67,.139))-.048));
}
float lightAt(vec3 p){vec3 d=pos-p;return 1./(1.+dot(d,d)*1.5);}
// 河面光帶由燈位和視線投影。只沿波面拉長，不在螢幕上固定亮點。
float shimmer(vec3 p,vec3 ray,float ripple){
  vec3 d=p-pos;
  float h=max(.08,length(d.xz));
  vec2 delta=(ray.xz/max(.08,length(ray.xz)))-d.xz/h;
  float diff=ray.y-normalize(d).y;
  return exp2(-dot(delta,delta)*(138.+h*12.)-diff*diff*11.)*(.37+1.26*ripple)/(1.+h*.078);
}
void main(){
#ifndef FULL_WALLS
 if(depthOnly){if(M==28.)discard;frag=vec4(1.);return;}
#endif
 if(skyPass){
   vec3 ray=normalize(pos);
   if(mirrorPass){
     if(windowMirror)ray=reflect(ray,panePlane.xyz);
     else ray.y=-ray.y;
   }
   float height=clamp(ray.y,0.,1.);
   vec3 paint=mix(fog,skyTop,smoothstep(.015,.63,height));
   vec2 cloud=ray.xz/(height+.2)*1.43+vec2(.022*flow,0.);
   float dist=noise(cloud)*.51+noise(cloud*2.15)*.28+noise(cloud*4.8)*.137+noise(cloud*10.)*.076;
   float rim=smoothstep(.42,.74,dist+noise(cloud*24.)*.041+noise(cloud*42.)*.018-.027)*smoothstep(.0,.17,height);
   vec2 layers=cloud*vec2(.72,4.1);
   float veil=noise(layers)*.64+noise(layers*2.7)*.32+noise(layers*6.1)*.103;
   rim+=.31*max(0.,smoothstep(.52,.72,veil)-rim)*smoothstep(.03,.22,height);
   vec3 rimcol=mix(vec3(.99,.979,.911),vec3(1.,.714,.548),min(1.,dark*1.7));
   paint=mix(paint,rimcol,.8*rim*(1.-.92*dark));
   float alignment=max(.0,dot(ray,lamp));
   paint+=vec3(.79,.505,.28)*pow(alignment,9.)*(.45+.44*dark);
   paint+=vec3(1.,.884,.68)*pow(alignment,520.);
   if(dark>.7&&wet<.2){
     // 用視線方向分區取星點。靠近正東、正西轉身時仍是圓點。
     vec2 polar=vec2(atan(ray.z,ray.x),asin(min(.99999,height)))*vec2(64.935,65.);
     vec2 cell=floor(polar);
     vec2 grain=fract(polar)-.17-.66*vec2(hash(cell+7.),hash(cell*3.76+1.16));
     float radius=.047+.142*hash(cell*.41+9.5);
     float sparkle=step(.94,hash(cell))*smoothstep(.034,.18,height)*(1.-smoothstep(radius*.45,radius+.069,length(grain)));
     paint+=vec3(.884,.931,.995)*sparkle*(1.-.51*rim)*(.66+.18*sin(flow*1.3+cell.y));
   }
   frag=vec4(paint,softPass?0.:1.);return;
 }
#ifndef FULL_WALLS
 if(mirrorPass){
   if(windowMirror){if(dot(vec4(pos,1.),panePlane)<.001)discard;}
   else if(pos.y<mirrorLevel+.024)discard;
 }
 // 自宅透視剖開東牆和上層，仍可從真實窗洞看到備料間。保留門柱和整塊地板。
 if(roomView&&pos.x>8.56&&pos.y>.046)discard;
#endif
 vec3 v=eye-pos,n=normalize(dot(v,N)>0.?N:-N);
 if(M==56.){
   // 這塊藍玻璃留到不透明物畫完後才疊色。背街看得穿，身後的簷與車伕取自同一幀的鏡像。
   vec2 xy=(stock.xy-vec2(0.,1.751))/.797;
   float edge=length(xy);
   float fan=step(.83,edge);
   vec2 dir=normalize(xy+vec2(.000001));
   float section=atan(dir.y,dir.x)*1.9098593;
   float quadrant=sign(xy.x)+2.*sign(xy.y);
   float seed=mix(quadrant,floor(section)+6.,fan);
   float ridge=abs(fract(section)-.5)*2.;
   float thick=fan*smoothstep(.64,.93,ridge);
   vec2 bend=vec2(noise(xy*vec2(11.,1.3)),noise(xy*vec2(1.47,9.3)))-.5;
   vec2 shift=.015*bend+.009*vec2(sin(seed*17.),cos(seed*9.))-.019*thick*dir;
   vec2 image=gl_FragCoord.xy/viewport+shift;
   float fresnel=pow(1.-abs(dot(n,normalize(v))),3.);
   vec3 surroundings=windowMirror?texture(reflection,clamp(image,.003,.997)).rgb:fog;
   vec3 dye=mix(vec3(.043,.27,.57),vec3(.15,.682,.895),smoothstep(-.86,.92,xy.y+.22*xy.x+shift.y));
   dye+=vec3(.06,.07,.049)*sin(seed*4.26)+.027*(noise(xy*47.)-.5);
   vec3 glazing=mix(dye,surroundings*vec3(.55,.81,.98),.29+.31*fresnel);
   float line=dot(normalize(v),normalize(vec3(-.36,.84,.11)))+.012*bend.x;
   glazing+=vec3(.52,.79,.95)*(.26*(1.-smoothstep(.01,.042,abs(line)))+.19*thick);
   glazing+=.084*smoothstep(.69,1.,edge)*vec3(.67,.96,1.);
   float opacity=.701+.15*fresnel+.075*fan;
#ifndef FULL_WALLS
   if(transparentPass){
     vec4 back=texelFetch(underPane,ivec2(gl_FragCoord.xy),0);
     frag=vec4(mix(back.rgb,glazing,opacity),back.a*(1.-opacity));
     return;
   }
#endif
   frag=vec4(glazing,opacity);
   return;
 }
 float dl=max(dot(n,lamp),0.);
 vec2 st=abs(n.y)>.7?stock.xz:(abs(n.x)>.7?stock.zy:stock.xy);
 float contrast=noise(st*7.)*.07+noise(st*61.)*.07-.07;
 if(M==1.){
   vec2 g=abs(n.y)>.7?st:st.yx;
   float knot=noise(g*vec2(1.3,4.5));
   g.y+=.017*knot+.009*sin(8.*g.x+g.y*3.);
   contrast+=(noise(g*vec2(2.,61.))-.5)*.17+.135*(knot-.5);
   float detail=1.-smoothstep(.005,.039,fwidth(g.y));
   contrast+=detail*(.043*sin(g.y*272.+noise(g*6.)*5.)-.086*smoothstep(.82,1.,sin(g.y*214.+knot*8.)));
 }else if(M==2.||M==6.)contrast+=(noise(st*22.)-.5)*.15;
 float shadow=1.;
 if(all(lessThan(abs(uvz-.5),vec3(.495)))){
   shadow=0.;
   float bias=.00029+.00064*(1.-dl);
   for(int i=-1;i<=1;++i)for(int j=-1;j<=1;++j)
     shadow+=texture(maps,vec3(uvz.xy+vec2(float(i),float(j))/vec2(textureSize(maps,0)),uvz.z-bias))/9.;
   float movable=0.;
   for(int i=0;i<2;i++)for(int j=0;j<2;j++)
     movable+=texture(motionMap,vec3(uvz.xy+(vec2(i,j)-.5)*1.226/vec2(textureSize(motionMap,0)),uvz.z-1.38*bias))*.25;
   shadow=min(shadow,movable);
 }
 vec3 base=albedo*(1.+contrast);
 if(M==61.)base=texture(writing,albedo.xy).rgb;
 if(M==47.){
   vec2 fiber=vec2(stock.y+stock.z*.034,stock.z);
   float strand=noise(fiber*vec2(443.,48.))*.064+noise(fiber*vec2(62.,367.))*.087;
   base*=.94+strand;
   if(abs(paperWork.z)>.1){
     // 水沿紙纖擴散。以紙張局部座標取樣，換一面風時水線也換邊。
     vec2 uv=vec2((stock.z+10.005)*sign(paperWork.z)+.202,stock.y-1.411);
     float trace=abs(paperWork.w);
     float grow=trace>0.?smoothstep(.428,.914,trace):1.;
     float grain=.012*(noise(uv*78.)-.5)+.008*(noise(uv*229.)-.5);
     float span=length((uv+vec2(.019,-.013))*vec2(.95,.91))-(.038+.036*grow);
     span=min(span,length((uv-vec2(.027,-.04))*vec2(.98,.78))-.036*grow);
     span=min(span,length(uv-vec2(.057,-.068))-.021*grow);
     span=min(span,length(uv-vec2(.082,-.019))-.015*grow);
     span=min(span,length(uv-vec2(.093,-.042))-.009*grow);
     span+=grain;
     float bloom=1.-smoothstep(-.008,.009,span);
     float rim=1.-smoothstep(.001,.007,abs(span+.006));
     base=mix(base,vec3(.29,.59,.628)*(.89+strand),.52*bloom+.242*rim);
   }
 }
 if(onPaving&&n.y>.9){
   vec2 pavement=pos.xz*vec2(2.3,4.25);
   pavement.x+=.5*mod(floor(pavement.y),2.);
   vec2 uv=fract(pavement);
   vec2 gap=min(uv,1.-uv);
   float erosion=smoothstep(.008,.043,min(gap.x,gap.y)+noise(st*79.)*.021);
   float piece=hash(floor(pavement));
   float detail=1.-smoothstep(7.,26.,length(v));
   float edge=.76+.235*erosion+.079*smoothstep(.972,.998,uv.y);
   base*=mix(vec3(.85,.891,.928),vec3(1.112,1.052,.981),piece)*mix(1.,edge,detail);
   if(streetBuilt>.5&&pos.z>.3&&pos.z<9.12){
     // 各戶的銅線、窗紋、河道的雙回光共用磚縫。由道路一路轉進卸料棧橋。
     vec2 p=pos.xz;
     float dx=min(min(abs(p.x+15.22),abs(p.x+4.98)),min(abs(p.x),abs(p.x-6.)));
     float line=min(abs(p.y-5.773),abs(p.y-8.678));
     float crosspath=min(length(vec2(dx,max(p.y-5.773,0.))),length(vec2(p.x-7.,min(p.y-8.678,0.))));
     float g=min(line,crosspath);
     float mark=length(vec2(dx,p.y-5.773));
     float da=abs(p.y-5.773);
     float aa=clamp(length(fwidth(p))*.397,.003,.034);
     float tile=1.-smoothstep(.085-aa,.09+aa,g);
     float rail=1.-smoothstep(.014-aa,.015+aa,min(abs(g-.101),abs(g-.143)));
     vec2 motif=vec2(dx,p.y-5.773);
     float seed=abs(mark-.308-.061*cos(6.*atan(motif.y,motif.x)));
     vec3 bronze=vec3(.94,.711,.337),teal=vec3(.152,.438,.463);
     vec3 inlaid=mix(teal,vec3(.494,.775,.742),.22+.71*step(.85,hash(floor(p*vec2(4.2,5.)))));
     base=mix(base,inlaid,tile*.93);
     base=mix(base,bronze,rail*.93);
     if(mark<.605){
       float band=min(abs(mark-.525),abs(mark-.464));
       base=mix(base,mix(vec3(.935,.862,.715),teal,smoothstep(.4,.474,mark)),1.-smoothstep(.527-aa,.535+aa,mark));
       base=mix(base,teal,1.-smoothstep(.021-aa,.032+aa,seed));
       base=mix(base,bronze,1.-smoothstep(.017-aa,.018+aa,min(band,abs(mark-.229))));
       base=mix(base,teal,1.-smoothstep(.064-aa,.066+aa,length(vec2(dx-.105,da))));
     }
     float accent=abs(p.x-7.);
     if(accent<1.245&&p.y>7.31){
       vec2 q=vec2(p.x-7.,p.y-8.581);
       float ring=length(q),wave=abs(abs(q.y-.134*sin(q.x*5.88))-.146);
       base=mix(base,teal,1.-smoothstep(.708-aa,.733+aa,ring));
       base=mix(base,bronze,1.-smoothstep(.026-aa,.039+aa,min(abs(ring-.766),abs(ring-.641))));
       base=mix(base,vec3(.86,.939,.811),(1.-smoothstep(.031-aa,.049+aa,wave))*(1.-smoothstep(.5,.521,ring)));
     }
     if(cartPath.x>.02&&p.x> -1.24&&p.x<7.&&p.y>1.31&&p.y<8.51){
       // 後輪沿鋪面逐段擠出淺色水線，遇到磚縫時積深。直線、圓角與出彎沿用同一輪距。
       vec2 d=p-vec2(2.38,5.);
       float offset=p.x,along=p.y-1.44;
       if(d.y>0.){
         if(d.x<0.){offset=2.38-length(d);along=3.56+atan(d.y,-d.x)*2.38;}
         else{offset=7.38-p.y;along=7.298495+d.x;}
       }
       float granular=noise(p*74.41),dapple=noise(p*vec2(8.,6.));
       float k=abs(abs(offset)-.658)+.016*(granular-.5);
       float trail=smoothstep(-.12,.114,along)*(1.-smoothstep(cartPath.x-.046,cartPath.x+.024,along));
       float damp=(1.-smoothstep(.032,.063+dapple*.024,k))*trail;
       float rim=1.-smoothstep(.001,.012+aa,abs(k-.049));
       float shiver=.47+.53*abs(sin(along*25.+dapple*4.));
       vec3 tarmac=base*vec3(.47,.63,.67)+vec3(.003,.036,.041);
       base=mix(base,tarmac,damp*(.69+.23*dapple+.08*granular));
       base+=vec3(.193,.327,.348)*trail*rim*(.28+.72*dapple)*erosion*shiver;
       if(cartPath.y>.5){
         float pad=min(padPrint(p,vec2(.541,5.611),-.52),min(padPrint(p,vec2(1.786,6.251),-1.),padPrint(p,vec2(1.14,7.412),-1.345)));
         float pale=1.-smoothstep(.004,.027,pad+granular*.015);
         float pressed=1.-smoothstep(.005,.022,abs(pad-.014));
         base=mix(base,vec3(.87,.76,.5),.72*pale)*mix(1.,.67,pressed);
       }
     }
     base*=mix(1.,.82+.18*erosion,.42*detail);
   }
 }
 if(cartPath.z>.5&&abs(pos.x)<1.&&pos.z<1.32&&pos.z> -4.19&&n.y>.8&&pos.y<.09){
   float score=1.-smoothstep(.018,.058,abs(abs(pos.x)-.658));
   base*=1.-score*(.45+.13*noise(pos.xz*16.));
 }
 if(M==27.||M==28.){
   // 程式葉片分成樹心、受光小枝和邊緣，遠看保留亮暗層次。
   vec2 cluster=st*vec2(4.816,5.748);
   float blade=noise(cluster*1.67)*.57+noise(cluster*4.01)*.277+noise(cluster*8.18)*.179;
   base*=mix(vec3(.612,.668,.76),vec3(1.32,1.186,1.053),smoothstep(.212,.841,blade));
#ifndef FULL_WALLS
   if(M==28.&&blade<.473)discard;
#endif
   base*=.868+.177*max(0.,n.y);
 }
 if(M==25.){
   vec2 p=vec2(abs(n.x)>abs(n.z)?pos.z:pos.x,pos.y);
   p*=vec2(2.82,4.68);
   p.x+=.5*mod(floor(p.y),2.);
   vec2 uv=fract(p);float h=hash(floor(p));
   float edge=.953+.163*h;
   edge-=.211*(1.-smoothstep(.023,.071,min(uv.x,1.-uv.x)));
   edge+=.134*smoothstep(.818,.94,uv.y)-.212*(1.-smoothstep(.031,.216,uv.y));
   base*=mix(1.,edge,1.-smoothstep(.315,1.34,max(fwidth(p.x),fwidth(p.y))));
 }
 if(M==23.){
   vec2 p=pos.xz-vec2(5.83,.05);
   float a=atan(p.y,p.x),r=length(p);
   float woven=abs(r-.31-.074*cos(6.*a));
   float border=min(abs(r-.51),abs(r-.565));
   vec3 pattern=mix(vec3(.062,.427,.472),vec3(.97,.82,.53),smoothstep(.36,.6,r));
   base=mix(base,pattern,1.-smoothstep(.007,.024,min(woven,border)));
   base=mix(base,vec3(.955,.83,.59),(1.-smoothstep(.054,.073,length(vec2(abs(p.x)-.126,p.y)))));
   base*=.965+.039*sin(p.y*645.)+.057*noise(st*185.);
 }
 float horizontal=max(n.y,0.);
 float sheen=pow(max(dot(normalize(normalize(v)+lamp),n),0.),26.);
 vec3 col=base*(vec3(.70,.77,.86)*(.84+.18*horizontal)+vec3(.54,.43,.28)*shadow*dl)*tone;
 col+=vec3(1.,.91,.69)*sheen*shadow*(M==3.?.42:.047)*tone;
 if(M==3.){
   vec3 ray=reflect(-normalize(v),n);
   vec3 sky=mix(fog,skyTop,smoothstep(.02,.79,ray.y));
   vec3 bounce=mix(vec3(.276,.225,.143),sky,smoothstep(-.123,.08,ray.y));
   float edge=pow(1.-max(dot(normalize(v),n),0.),3.);
   col+=albedo*bounce*(.154+.25*edge)*(.52+.48*shadow);
   col+=vec3(.66,.69,.65)*pow(max(dot(ray,lamp),0.),86.)*shadow;
   // 水平的天光分界會隨視線走過金屬側邊。在重雨及背光側降低亮線。
   float horizon=1.-smoothstep(.02,.24,abs(ray.y-.063));
   float sunset=(1.-smoothstep(.29,.67,lamp.y))*(1.-wet*.78);
   vec3 warm=mix(vec3(.294,.47,.56)*tone,vec3(1.,.573,.246),sunset);
   float seam=smoothstep(.11,.86,noise(st*vec2(16.,3.)));
   col+=warm*(horizon*.263+edge*.152)*(.47+.51*seam)*(.438+.562*shadow);
 }
 bool home=abs(pos.x-6.)<2.49&&abs(pos.z)<2.48;
 if(!home)col=mix(col,col*.79+fog*(.09+.12*noise(st*1.5)),wet*horizontal);
 float glow=lightAt(vec3(-4.52,2.28,3.64))+lightAt(vec3(-8.56,2.3,3.64))+lightAt(vec3(-7.1,1.9,3.46))
   +lightAt(vec3(0,2.4,.55))+lightAt(vec3(6.,2.,2.9))+lightAt(vec3(-2.18,2.5,5.25));
 if(home){
   float level=max(0.,floor((pos.y-.02)/3.15)*3.15);
   float lampOn=level<.1?readingLamp:1.;
   glow+=lightAt(vec3(4.12,1.38+level,-.265))*.635*lampOn+lightAt(vec3(5.55,2.73+level,-.35))*.81;
   vec3 reading=pos-vec3(4.12,1.384+level,-.265);
   float shade=1.-smoothstep(.36,.79,length(reading.xz)+reading.y*.226);
   float taskLight=(.226+.498*dark)*lampOn*shade*smoothstep(-1.5,-.46,reading.y)*(1.-smoothstep(-.126,.08,reading.y));
   col+=taskLight*(base+.066)*vec3(.91,.596,.277)*(.386+.614*max(0.,dot(n,normalize(-reading+vec3(.01)))));
   col+=base*vec3(.18,.139,.087)*(.64+.36*dark);
   if(horizontal>.75){
     float y=pos.y-level;
     float oa=0.;
     if(abs(y-.12)<.02){
       vec2 legs=abs(pos.xz-vec2(4.15,-1.01))-vec2(.27,.85);
       oa+=.57*exp(-length(legs)*10.);
       oa+=.44*exp(-length(max(vec2(0.),abs(pos.xz-vec2(3.94,.525))-vec2(.242,.517)))*10.);
       oa+=.5*exp(-max(0.,length(pos.xz-vec2(4.304,-1.01))-.208)*9.);
       oa+=.24*exp((max(abs(pos.x-6.),abs(pos.z))-2.42)*7.);
     }
     if(abs(y-.92)<.011){
       oa=.64*exp(-length(pos.xz-vec2(4.418,-.235))*14.)+.55*exp(-length(pos.xz-vec2(3.97,-1.7))*8.);
       oa+=.52*exp(-length(pos.xz-vec2(4.12,-.265))*11.);
     }
     col*=1.-min(.67,oa);
   }
 }else if(pos.x>8.){
   glow+=lightAt(vec3(14.4,2.68,1.84))+lightAt(vec3(18.36,2.39,5.33))+lightAt(vec3(18.36,2.39,8.07));
   glow+=lightAt(vec3(9.217,2.56,5.25));
   if(pos.z>9.6)glow+=lightAt(vec3(8.173,2.947,16.791))+lightAt(vec3(14.461,2.462,10.416));
 }else if(pos.x< -11.)glow+=lightAt(vec3(-16.268,2.104,2.392))+lightAt(vec3(-14.207,2.104,2.392))+lightAt(vec3(-18.077,2.213,8.269));
 else glow+=lightAt(vec3(-10.671,2.56,5.25))+lightAt(vec3(3.765,2.56,5.25));
 if(pos.z>9.47&&pos.x<13.)glow+=lightAt(vec3(2.735,1.908,14.282))+lightAt(vec3(8.195,2.733,11.728));
 if(quayLamp.y>0.&&pos.z>10.&&pos.z<19.){
   vec2 delta=pos.xz-vec2(5.489,14.067);
   float d=dot(delta,vec2(sin(quayLamp.x),cos(quayLamp.x)));
   float facing=smoothstep(.74,.965,d/max(.04,length(delta)));
   float cone=.19+facing*1.795*smoothstep(.175,.927,length(delta));
   glow+=quayLamp.y*cone*lightAt(vec3(5.489,1.416,14.067));
 }
 if(streetBuilt>.5&&abs(pos.z+11.68)<4.&&abs(pos.x)<5.){
   float rim=1.-smoothstep(2.5,4.,max(abs(pos.z+11.68),abs(pos.x)-1.));
   glow+=rim*(lightAt(vec3(-1.878,2.,-11.767))+lightAt(vec3(1.908,2.,-11.618)));
 }
 if(pos.z< -12.5&&abs(pos.x)<3.5){
   glow+=lightAt(vec3(-1.632,3.244,-14.978))+lightAt(vec3(1.632,3.244,-14.978))+lightAt(vec3(0.,3.551,-18.282));
 }
if(streetBuilt>.5&&pos.z< -17.9&&abs(pos.x)<3.7&&pos.z> -25.8){
   float rim=smoothstep(-25.8,-23.3,pos.z)*(1.-smoothstep(-19.84,-17.9,pos.z))*(1.-smoothstep(2.52,3.7,abs(pos.x)));
   glow+=rim*.73*(lightAt(vec3(-2.283,3.221,-21.653))+lightAt(vec3(2.283,3.221,-21.653)));
   float brushed=1.-smoothstep(1.6,2.45,abs(pos.x));
   float shade=1.-.9*smoothstep(3.585,4.137,pos.y);
   glow+=rim*brushed*shade*.91*(lightAt(vec3(-.746,3.779,-23.429))+lightAt(vec3(.746,3.779,-23.429)));
   // 金屬槽內有檢視燈反光，影響局限於有水處和槽邊。
   float pool=1.-smoothstep(.83,1.16,length(pos.xz-vec2(0.,-22.743)));
   glow+=.212*pool*(1.-smoothstep(.1,.66,abs(pos.y-1.677)));
 }

 if(pos.z>20.9&&pos.z<26.&&abs(pos.x-7.596)<6.72){
   float nearest=clamp(round((pos.x-7.596)/1.901),-2.,2.);
   glow+=1.47*lightAt(vec3(7.596+nearest*1.901,2.778,23.705));
   if(pos.z<22.6&&pos.y<.845){
      float moss=(1.-smoothstep(-.26,.585,pos.y))*(.521+.36*noise(pos.xy*vec2(1.33,6.)));
      col=mix(col,col*vec3(.481,.727,.651),moss);
      col+=vec3(.063,.194,.175)*exp(-abs(pos.y+.205+.073*noise(pos.xz*5.))*21.);
   }
 }
 if(pos.z>10.25&&pos.z<17.445&&pos.x>6.1&&pos.x<14.8){
   // 院燈擦過吊具，側光沿接頭、捲輪和濕木的稜線分離材質。
   vec3 lift=normalize(vec3(-.74,-.24,.63));
   float edge=pow(max(0.,1.-abs(dot(n,normalize(v)))),1.68);
   float slab=.17+.51*max(0.,dot(lift,n))+.31*edge;
   col+=base*vec3(.196,.347,.436)*slab*dark;
   if(M==3.)col+=vec3(.307,.407,.394)*(.3+.7*dark)*slab*(.428+.57*edge);
 }
 if(pos.x< -3.2&&pos.x> -9.8&&pos.y<.86&&pos.z>2.89&&pos.z<5.724){
   float edge=exp(-length(pos.xz-vec2(-4.98,3.942))*.89);
   col+=vec3(.385,.206,.063)*edge*dark*(.59+.41*horizontal);
 }
// 公用備料間。夾燈向下洗亮樣窗，光在橫檔和兩側料架之前收掉。
 if(sampleLight&&pos.z< -3.22&&pos.z> -4.979&&abs(pos.x)<1.95&&pos.y>0.&&pos.y<2.715){
   vec3 lampFoot=vec3(abs(pos.x)-.492,2.626-pos.y,pos.z+4.925);
   float fall=smoothstep(-.065,.079,lampFoot.y);
   vec2 opening=lampFoot.xz*vec2(.851,1.57);
   float cone=1.-smoothstep(.09,.461+.78*max(lampFoot.y,0.),length(opening));
   float w=1.-smoothstep(1.173,1.883,abs(pos.x));
   float shoulder=1.-smoothstep(-4.338,-3.229,pos.z);
   glow+=fall*w*shoulder*(.78*cone+.174)/(1.+dot(lampFoot,lampFoot)*1.272);
 }

 col+=vec3(1.,.55,.19)*glow*(base+.18)*(.09+dark*.86);
 if(M==6.&&dark>.0){
   // 月光沿陶瓦的濕亮外沿移動。較陡的端面保留深色。
   vec3 reflected=reflect(-normalize(v),n);
   float nearRidge=smoothstep(3.8,6.75,pos.y);
   col+=vec3(.041,.116,.184)*dark*horizontal*nearRidge*(.75+.32*shadow);
   col+=vec3(.13,.18,.23)*dark*horizontal*pow(max(0.,dot(reflected,normalize(vec3(.46,.69,-.53)))),16.);
 }
 if(pos.x< -3.1 && pos.x> -9.9 && pos.z<4.6 && abs(pos.z)<4.6 && pos.y<5.5){
   float side=lightAt(vec3(-3.36,2.75,.09))+lightAt(vec3(-3.72,4.47,.32));
   col+=dark*vec3(.95,.51,.164)*(base+.118)*side*.94;
 }
 if(M==54.){
    float activeLamp=pos.y<3.15?readingLamp:1.;
    float rim=clamp(dot(n,normalize(v)),0.,1.);
    float roll=smoothstep(.055,.181,abs(mod(pos.y,3.15)-1.379));
    float warmth=.57+.31*rim+.056*noise(pos.xy*97.)-.124*roll;
    col=mix(base*vec3(.64,.628,.611)*tone,albedo*warmth+vec3(.066,.043,.013),activeLamp);
 }
 if(M==4.){
   // 薄紙燈罩的暖芯、小窗透出的室內色與鐘盤的背光分開處理。
   col=albedo*(.963+.029*dark)*(.915+.085*max(dot(n,normalize(v)),.0));
   if(abs(pos.x-18.786)<.02&&length(pos.yz-vec2(6.66,6.7))<.81)col*=.84;
 }
 if(M==27.||M==28.)col+=base*(.127+max(0.,dot(-n,lamp))*.16)*tone;
 if(M==29.){
   float veil=noise(vec2(pos.z*9.,pos.y*1.04+flow*3.9));
   float stream=noise(vec2(pos.z*27.,pos.y*2.77+flow*7.75));
   col=mix(col,vec3(.911,.976,.946)*tone,.088+.474*veil+.332*stream);
 }
 if(M==26.){
   float l=.59+.36*smoothstep(.08,.94,fract(pos.y*.486))+.038*sin(pos.x*7.+pos.z*13.);
   col=albedo*l+vec3(.172,.076,.031);
 }
 if(M==61.)col=base*(.88+.076*min(1.,glow)+.067*shadow)*(1.-.08*dark);
 if(M==22.){
   vec2 p=pos.xy-vec2(-6.50,4.883);
   float r=length(p),a=atan(p.y,p.x);
   vec3 pearl=mix(vec3(.10,.38,.55),vec3(.39,.74,.80),.5+.47*sin(a*8.)*sin(r*12.));
   vec3 fire=vec3(1.,.635,.205)+vec3(.075,.22,.20)*cos(8.*a)*cos(r*8.);
   col=mix(pearl,fire,dark+(.14+.26*dark)*(1.-r));
 }
 if(M==24.){
   vec2 gap=fract(st*vec2(3.69,1.03));
   col=mix(col,vec3(.16,.442,.435)*tone,.09);
   col+=vec3(.087,.072,.049)*(1.-smoothstep(.011,.037,min(gap.y,1.-gap.y)));
 }
 if(streetBuilt>.5&&pos.y<.1&&horizontal>.82){
   // 門檻與鋪面由銅燈投下暖斑，照明與柱腳遮蔽分開計算。
   vec2 stepFromDoor=pos.xz-vec2(-4.98,4.83);
   float footlight=.28*exp(-dot(stepFromDoor,stepFromDoor)*.71);
   float lampDistance=length(vec2(min(min(abs(pos.x+10.671),abs(pos.x+1.895)),min(abs(pos.x-3.765),abs(pos.x-9.217))),pos.z-5.25));
   footlight+=.33*exp(-lampDistance*lampDistance*.44);
   footlight+=.23*exp(-length(pos.xz-vec2(-7.34,4.9)));
   col+=vec3(.93,.535,.219)*dark*footlight*.79;
   col+=vec3(1.,.64,.29)*dark*.47*exp(-length(pos.xz-vec2(14.7,6.7))*.77);
   float border=length(max(abs(pos.xz-vec2(-2.81,1.34))-vec2(.49,1.09),vec2(0.)));
   float post=length(vec2(min(min(abs(pos.x+10.956),abs(pos.x+2.18)),min(abs(pos.x-3.48),abs(pos.x-8.932))),pos.z-5.25));
   col*=1.-max(.48*exp(-border*9.),.67*exp(-post*5.));
   vec2 foot=abs(pos.xz-vec2(-6.5,3.335))-vec2(2.8,.795);
   col*=1.-.26*exp(-length(max(foot,vec2(0.)))*4.);
   if(onPaving&&pos.z<9.51&&pos.z> -6.93){
     // 沿石板各自的磨平面接光。留住接縫和圓章，在前進與轉身時亮面逐塊改變。
     vec2 grid=pos.xz*vec2(2.3,4.25);grid.x+=.5*mod(floor(grid.y),2.);
     vec2 p=fract(grid);
     float polish=hash(floor(grid));
     float rim=smoothstep(.022,.09,min(min(p.x,1.-p.x),min(p.y,1.-p.y)));
     vec3 cut=normalize(n+vec3(.106*(polish-.5),0.,.108*(noise(st*3.7)-.5)));
     vec3 ray=reflect(-normalize(v),cut);
     float lobe=pow(max(0.,dot(ray,lamp)),19.);
     float skyBand=pow(1.-abs(normalize(v).y),2.);
     vec3 daylight=mix(vec3(.94,.553,.236),vec3(.825,.938,1.),smoothstep(.2,.67,lamp.y));
     float light=clamp(rim*(.58+.4*polish)*(.085+.406*wet+.206*skyBand),0.,1.);
     col=mix(col,skyTop,.61*light*skyBand);
     col+=daylight*light*lobe*shadow*(1.-.9*dark);
   }
 }
 if(onWater){
   vec2 p=pos.xz;
   float waterDetail=pos.y<-.23&&p.y>10.?1.-smoothstep(.022,.214,max(fwidth(p.x),fwidth(p.y))):1.;
   float density=mix(.31,1.,waterDetail);
   float swell=noise(p*vec2(3.,10.)+vec2(flow*.64,-flow*1.32))-.5;
   float swirl=noise(p*vec2(9.,7.)+vec2(-flow,flow*1.4))-.5;
   vec3 r=reflect(-normalize(v),normalize(n+vec3(swirl*.15,0.,swell*.34)));
   float crest=sin(29.*length(p-vec2(14.7,6.7))+swell*.8-flow*5.2);
   if(pos.z< -21.7&&pos.z> -23.71&&abs(pos.x)<1.04&&pos.y>1.6){
     float radius=length(pos.xz-vec2(0.,-22.438));
     float ripple=sin(41.*radius-flow*8.7+.24*swirl);
     crest=ripple*(1.-smoothstep(.34,1.26,radius));
     col+=vec3(.24,.31,.32)*(.42+.28*ripple)*(1.-smoothstep(.069,.24,radius));
   }
   if(p.y>10.1)crest=sin(22.*p.y+5.*swirl+p.x*.74+noise(p*.83)*6.+flow*2.3)*.5;
   col=mix(col*vec3(.71,1.,1.05),fog,.2+.38*smoothstep(.1,.65,r.y));
   col+=vec3(.64,.82,.93)*(.12*max(0.,crest)+.4*max(0.,swell))*(1.-.7*dark)*density;
   if(mirrorReady&&mirrorLevel<-.1&&pos.z>10.&&pos.y<0.){
     vec2 uv=gl_FragCoord.xy/viewport+vec2(swell*.011,swirl*.021+.012*crest)*density;
     vec3 ref=texture(reflection,clamp(uv,.002,.998)).rgb;
     float fresnel=pow(1.-abs(normalize(v).y),2.);
     col=mix(col*vec3(.66,.967,.99),ref,.36+.4*fresnel);
     float wake=length(vec2((pos.x-12.)*.74,pos.z-11.62));
     col+=vec3(.4,.52,.55)*exp(-wake*1.2)*(.54+.43*sin(19.*wake-flow*3.+noise(p*11.)*4.));
   }
   if(p.y>10.&&pos.y<-.23){
     float width=min(abs(p.y-10.12),abs(p.y-22.12));
     float reach=smoothstep(0.,4.92,width);
     float meander=noise(p*vec2(.532,.793)+.134*swell);
     float depth=clamp(reach*(.833+.327*meander),0.,1.);
     float froth=noise(p*vec2(1.393,5.2)+vec2(-flow*.294,.12*flow));
     float ridge=noise(p*vec2(3.743,12.86)-vec2(flow*.469,.137*flow)+swell*.16);
     float nearWave=waterDetail;
     float glint=pow(clamp(.475*ridge+.525*froth,0.,1.),11.);
     float cover=mix(.42,1.,shadow);
     // 青綠岸帶與藍色深槽。高處只見成群的波紋，近處保留短浪與受光的石灘。
     vec3 shallows=mix(vec3(.146,.682,.623),vec3(.026,.298,.482),depth);
     col=mix(col,shallows*tone,clamp(.508+.192*depth-.137*dark,.039,.76));
     col*=.79+.21*cover;
     float crestEdge=smoothstep(.843,.966,.7*ridge+.247*abs(crest)+.293*froth);
     col+=vec3(.672,.912,.932)*(glint*1.146+.121*crestEdge)*tone*(.19+.81*nearWave)*cover;
     // 石腳的吸光、水面地形與白色碎波互相留縫。溢流口沿三座舊閘排列。
     float shore=min(abs(p.y-10.351),abs(p.y-22.094));
     float margin=1.-smoothstep(.0,.476,shore);
     float stripe=abs(shore-.277-.116*swirl-.073*sin(p.x*2.387-flow*1.562));
     float wash=(1.-smoothstep(.018,.196,stripe))*(.24+.76*froth);
     float notch=max(0.,1.-abs(abs(p.x)-31.657)*.564);
     float spill=notch*(1.-smoothstep(1.132,1.906,abs(mod(p.y-10.109,4.04)-2.02)));
     float wrinkles=.39+ridge*.76+.33*swirl;
     col=mix(col,col*vec3(.351,.599,.631),.808*margin);
     col+=vec3(.551,.845,.857)*(.356*wash+.637*spill*wrinkles*wrinkles)*tone;
     if(riverMotion.w>.0){
       // 長邊沿 x，運材筏和岸邊小艇各自按幾何寬度收尖。
       vec2 q=p-riverMotion.xy;
       float top=abs(q.x);
       float widthAtBow=.908-.254*smoothstep(1.824,2.485,top);
       float hull=max(top-2.446,abs(q.y)-widthAtBow)+.052*swell;
       float b=min(min(abs(p.x+17.),abs(p.x+10.)),min(abs(p.x-.97),abs(p.x-17.46)));
       float skiff=max(b-2.139,abs(p.y-20.52)-.61+.458*pow(min(b/2.124,1.),2.4))+.034*swirl;
       float contact=min(hull,skiff);
       float shade=1.-smoothstep(-.106,.575,contact);
       float fringe=1.-smoothstep(.023,.16,abs(contact-.127-.044*crest));
       col*=1.-.53*shade;
       col+=tone*vec3(.376,.706,.78)*fringe*.316*wrinkles;
       // 貨筏停靠時漸收尾浪，掉頭則改在另一側，船頭沒有橫向白圈。
       float speed=abs(riverMotion.z),rear=-q.x*sign(riverMotion.z);
       float lengthScale=1.661+.393*min(8.,speed);
       float track=abs(q.y)-(.789+.224*rear+.094*swirl);
       float lift=abs(track+.068*sin(rear*6.83-flow*3.26)+.036*crest);
       float trail=(1.-smoothstep(.012,.297,lift))*(1.-smoothstep(2.377,2.377+lengthScale,rear));
       float wave=smoothstep(.717,1.911,rear)*smoothstep(.119,5.954,speed);
       col+=vec3(.71,.929,.92)*tone*wave*wrinkles*(.62*trail+.265*fringe);
     }
     float warm=smoothstep(.718,.979,froth+.151*swirl)*.131;
     col+=vec3(1.,.699,.372)*warm*(.328+.32*dark)*nearWave;
     if(dark>.01){
       vec3 specular=normalize(r+vec3(.122*swirl,.047*crest,.069*swell));
       float l=shimmer(vec3(8.173,2.947,16.791),specular,ridge)
              +shimmer(vec3(14.461,2.462,10.416),specular,froth)
              +shimmer(vec3(2.735,1.908,14.282),specular,ridge);
       if(quayLamp.y>0.){
         vec2 ray=pos.xz-vec2(5.489,14.067);
         float a=dot(ray,vec2(sin(quayLamp.x),cos(quayLamp.x)))/max(.01,length(ray));
         float light=shimmer(vec3(5.489,1.416,14.067),specular,froth);
         l+=quayLamp.y*(.093+2.145*smoothstep(.75,.944,a))*light;
       }
       for(int i=-2;i<=2;i++)l+=shimmer(vec3(7.596+float(i)*1.901,2.778,23.705),specular,ridge);
       float entrance=shimmer(vec3(25.438,5.239,16.187),specular,froth);
       col+=vec3(1.,.641,.29)*dark*(.153+.766*smoothstep(.38,.72,ridge))*(l*.89+entrance*2.53);
     }
   }
   col+=vec3(1.,.84,.62)*pow(max(0.,dot(r,lamp)),52.)*density*(pos.y<-.23&&pos.z>10.?shadow:1.);
 }
 if(M==9.||M==10.){
   vec3 r=reflect(-normalize(v),n);
   vec2 p=pos.xy-vec2(-7.34,1.99);
   if(M==10.)p=vec2(pos.z,pos.y-1.92);
   float w=noise(st*vec2(7.,3.))-.5;
   float ridge=.09+.055*sin(11.*r.x)+w*.048+.18*abs(r.x);
   float reflected=smoothstep(ridge-.014,ridge+.018,r.y);
   float glint=pow(max(0.,dot(r,normalize(vec3(.38,.45,1.)))),26.);
   float salt=smoothstep(.87,.995,noise(st*54.));
   if(M==9.){
     float rim=1.-.64*smoothstep(.79,1.04,length(p));
     vec3 blue=mix(vec3(.038,.247,.414),vec3(.255,.713,.866),.5+.45*p.y+w*.21);
     col=mix(blue,vec3(.06,.49,.75)+vec3(.04,.13,.21)*p.y,dark)*rim;
     col+=vec3(.21,.25,.25)*reflected*(1.-dark*.68)+vec3(.56,.74,.89)*glint;
     col+=dark*vec3(.93,.45,.09)*exp(-2.4*length(p-vec2(.21,-.63)+.18*r.xy));
     col+=vec3(.44,.55,.52)*(salt*.49+.22*exp(-abs(r.y-ridge)*57.));
// 老玻璃四片各有微小斜度。屋簷與走過的人留在玻璃上，窗緣保留原本的藍。
     if(!mirrorPass&&paneGain>.0&&pos.z>2.53){
       vec2 off=gl_FragCoord.xy/viewport;
       vec2 bend=.0062*vec2(sin(p.y*6.7+.9*w),cos(p.x*5.1+w))+.0022*sign(p)*vec2(1.,.68);
       vec2 sampleAt=off*paneRegion.xy+paneRegion.zw+bend;
       vec3 shop=texture(roundView,clamp(sampleAt,.002,.998)).rgb;
       float fresnel=1.-clamp(abs(dot(n,normalize(v))),0.,1.);
       float pane=paneGain*(1.-smoothstep(.901,1.021,length(p)));
       float power=.52+.21*fresnel+.06*(p.y+.2);
       vec3 tint=shop*vec3(.805,.94,1.07)+vec3(.023,.115,.15)*(.66-.32*dark);
       vec3 glass=mix(col,tint,power)+vec3(.3,.36,.378)*glint;
       col=mix(col,glass,pane);
     }

   }else{
     float pane=pos.y>4.?pos.z-.32:pos.z-sign(pos.z)*1.15;
     p.y=pos.y-(pos.y>4.?4.661:1.92);
     float curtains=smoothstep(.18,.45,abs(pane+.06*sin(p.y*4.)));
     float curtain=mix(.95,.65+.1*cos(p.x*36.+p.y*.44),curtains)+.09*w;
     float light=exp(-2.16*length(vec2(pane,p.y)+vec2(.15,.21)+.21*r.zy));
     col=mix(col*.8+reflected*vec3(.27,.32,.38),vec3(.16,.22,.32)+vec3(1.,.62,.195)*curtain*(.38+light),dark);
     col+=vec3(.14,.18,.22)*smoothstep(.1,.38,r.y);
   }
 }
 // 雨滴貼在玻璃座標。切換相機不改變雨痕，停動畫時維持原狀。
 if((M==9.||M==10.||M==7.||M==22.)&&wet>.1&&abs(n.y)<.72){
   vec2 uv=vec2(abs(n.x)>abs(n.z)?pos.z:pos.x,pos.y);
   vec2 fine=uv*vec2(37.,19.);
   float h=hash(floor(fine));
   vec2 bead=fract(fine)-vec2(.24+.51*h,.47+.2*sin(h*67.));
   float q=length(bead*vec2(1.,1.278));
   float aa=min(.14,.89*fwidth(q)+.006);
   float drop=(1.-smoothstep(.104-aa,.153+aa,q))*step(.68,h);
   float seed=hash(vec2(floor(uv.x*19.4),9.));
   vec2 beadPath=vec2(fract(uv.x*19.4)-.19-.56*seed,fract(uv.y*1.47+flow*(.17+.41*seed)+seed*9.));
   beadPath.x+=sin((uv.y+seed)*16.5)*.031;
   float trail=exp(-abs(beadPath.x)*23.-beadPath.y*5.4)*step(.61,seed);
   float visibility=1.-smoothstep(.57,1.4,fwidth(fine.x));
   col+=visibility*(vec3(.57,.739,.871)*(drop*max(.0,-bead.y*6.)+trail*.534)-vec3(.128,.121,.098)*drop);
 }
 if(onPaving&&n.y>.94&&(dark>.0||wet>.2)){
   // 依實際街燈和日落角度在微濕鋪面留下反光。
   vec3 vv=normalize(v);
   vec3 ray=reflect(-vv,n);
   float wetness=wet*.25+.35*dark;
   float gl=pow(max(0.,dot(ray,lamp)),14.)*wetness;
   float gleam=0.;
   for(int i=0;i<4;i++){
     float x=i==0?-10.671:i==1?-1.895:i==2?3.765:9.217;
     vec3 l=vec3(x,2.56,5.25)-pos;
     gleam+=pow(max(0.,dot(ray,normalize(l))),33.)*9./(6.+dot(l,l));
   }
   col+=vec3(.97,.63,.394)*(gl+dark*gleam)*(.31+.51*noise(pos.xz*17.));
   if(mirrorReady&&mirrorLevel>-.1){
     vec2 q=pos.xz;
     float sheen=smoothstep(.16,.81,.54*noise(q*1.86)+.35*noise(q*vec2(4.,12.))+.11*noise(q*47.));
     vec2 warp=vec2(noise(q*vec2(2.3,5.81))-.5,noise(q*15.3)-.5);
     vec2 uv=gl_FragCoord.xy/viewport+warp*vec2(.007,.022);
     vec3 ref=texture(reflection,clamp(uv,.002,.998)).rgb;
     ref=(ref*2.+texture(reflection,clamp(uv+vec2(.002,.011),.002,.998)).rgb+texture(reflection,clamp(uv-vec2(.002,.011),.002,.998)).rgb)*.25;
     float f=pow(1.-abs(vv.y),1.72);
     col=mix(col,ref*(.942+.055*sheen),(.16*dark+.225*wet)*(.188+.926*sheen)*(.275+.93*f));
     col+=max(vec3(0.),ref-.44)*(.36*dark+.234*wet)*(.15+.94*sheen);
   }
 }
// 西巷樣窗。玻璃本色由每片材料決定，表面留氣泡和小片反光，顏色不隨鏡頭旋轉。
 if(M==62.){
   vec2 q=abs(n.x)>.5?pos.zy:pos.xy;
   vec2 pits=q*58.;
   float bead=hash(floor(pits));
   float bubble=(1.-smoothstep(.035,.12,length(fract(pits)-vec2(.39,.52))))*step(.946,bead);
   float dune=noise(q*vec2(4.71,8.61))-.5;
   vec3 ray=reflect(-normalize(v),normalize(n+vec3(.012*dune,.023*dune,.018*dune)));
   float reflection=smoothstep(.071,.45,ray.y+.103*ray.z);
   float rim=1.-abs(dot(normalize(v),n));
   float streak=abs(ray.y-.098+.441*ray.z+.019*dune);
   vec3 colorGlass=base*(1.132+.248*dune+.131*noise(q*33.));
   vec3 daylight=mix(colorGlass*tone,skyTop,.106+.239*reflection+.181*rim*rim);
   vec3 backlight=colorGlass*vec3(1.255,.929,.731)*(.837+.169*sin(pos.y*4.248+pos.z*1.48))+.055;
   col=mix(daylight*(.874+.126*shadow),backlight,dark);
   col+=vec3(.55,.816,.895)*(.31*bubble+.365*(1.-smoothstep(.004,.038,streak)))*(.962-.534*dark);
 }
 if(streetBuilt>.5&&pos.x< -15.6&&pos.x> -23.81&&pos.z<5.86&&pos.z>1.19&&pos.y<3.329){
   float baseEdge=length(max(vec2(pos.x+19.75,abs(pos.z-3.556)-.867),vec2(0.)));
   float dx=pos.x+21.65;
   vec2 q=pos.zy-vec2(3.556,1.584);
   float spot=exp(-.21*(dx*dx+q.y*q.y)-.45*q.x*q.x);
   float tint=smoothstep(-.63,.89,sin(3.43*pos.z+.217*dx));
   vec3 brassLight=mix(vec3(.28,.72,.72),vec3(.99,.565,.25),tint);
   if(pos.y<.71&&horizontal>.718){
     // 石槽底部的接觸影、玻璃晝夜反光與水嘴下的小波紋。
     col*=1.-.31*exp(-baseEdge*9.);
     col+=brassLight*spot*(.059+.314*dark);
     if(onWater){
       float spill=length(vec2(pos.x+20.981,mod(q.x+.2045,.409)-.2045));
       float ripple=sin(spill*72.-flow*5.+noise(q*55.))*.5+.5;
       col+=vec3(.25,.414,.397)*tone*ripple*ripple*exp(-spill*6.35);
     }
   }
   if(M!=62.&&M!=4.){
     vec3 nearest=vec3(pos.x+21.076,pos.y-2.507,abs(q.x)-2.107);
     col+=vec3(1.,.614,.239)*dark*(.318*exp(-dot(nearest,nearest))+.039*spot);
   }
 }

 if(M==7.){
   vec3 r=reflect(-normalize(v),n);
   col=mix(col,vec3(.63,.9,1.),.15+.45*smoothstep(.02,.32,r.y+.13*sin(pos.x*3.)));
   col+=vec3(.91,.59,.22)*dark*.13;
   float line=abs(r.y-.035-.23*r.x+.08*r.x*r.x);
   col+=vec3(.18,.27,.28)*(1.-smoothstep(.004,.028,line))*.68;
   col+=vec3(.24,.3,.39)*pow(max(0.,dot(r,normalize(vec3(-.55,.23,1.)))),23.);
   col+=vec3(.20,.089,.018)*pow(max(0.,dot(r,normalize(vec3(.58,.36,1.)))),72.);
 }
 // 在簷下及散射光區補足接觸遮蔽。距離均以實際桌腳、花盆中心計算。
// 箱底、毛細管和壓邊接觸陰影。讀世界座標，不跟著玩家走。
 if(pos.z< -18.3&&pos.z> -23.5&&abs(pos.x)<2.4&&horizontal>.78&&pos.y<1.37){
   float bed=clamp(floor((abs(pos.x)+.797)/1.594),0.,1.);
   vec2 soil=vec2(abs(pos.x)-bed*1.594,pos.z+20.812+bed*.498);
   float cap=.47*exp(-abs(abs(pos.x)-.794)*27.)*(1.-smoothstep(-19.27,-19.08,pos.z));
   if(pos.y<1.07){
     float border=length(max(abs(soil)-vec2(.771,1.076),vec2(0.)));
     float moss=1.-smoothstep(.01,.26,border);
     col*=1.-.428*moss-.52*cap;
     float seep=(1.-smoothstep(.11,.214,abs(pos.z+19.159)))*(.53+.47*noise(pos.xz*5.7));
     if(M==2.)col*=vec3(1.)-vec3(.264,.122,.074)*seep;
   }else if(pos.y>1.246&&pos.y<1.26&&abs(soil.x)<.73&&abs(soil.y)<1.033){
     vec2 root=soil-vec2(.455,.51)*clamp(round((soil+vec2(.002,.001))/vec2(.455,.51)-vec2(0.,.5))+vec2(0.,.5),vec2(-1.,-1.5),vec2(1.,1.5));
     float grain=noise(pos.xz*67.)-.5;
     col*=1.+.376*grain-.51*exp(-dot(root,root)*33.);
   }
 }
 // 院側牆腳以雨水走向分色，老水痕留在兩端落管旁。
 if(pos.z< -26.05&&pos.z> -26.47&&abs(pos.x)<6.8&&pos.y<7.716&&pos.y>4.71){
   float edge=abs(abs(pos.x)-2.443);
   float stain=smoothstep(4.86,7.67,pos.y)*(.31+.69*noise(pos.xy*vec2(15.,1.3)));
   col*=1.-.427*exp(-edge*5.6)*stain-.414*smoothstep(7.239,7.769,pos.y);
 }

 if(horizontal>.8 && pos.x< -3.4 && pos.z>2.45){
   vec2 d=abs(pos.xz-vec2(-7.22,3.605))-vec2(.745,.244);
   float ao=abs(pos.y-.398)<.012?exp(-dot(d,d)*56.)*.46:0.;
   if(abs(pos.y-1.153)<.007){
     ao+=.63*exp(-length(pos.xz-vec2(-7.87,3.714))*6.);
     ao+=.59*exp(-length(pos.xz-vec2(-6.686,3.533))*12.);
     ao+=.37*exp(-length(max(abs(pos.xz-vec2(-7.212,3.673))-vec2(.313,.196),vec2(0.)))*25.);
   }
   if(abs(pos.y-.941)<.006)ao+=.6*exp(-length(pos.xz-vec2(-7.91,2.83))*7.);
   if(pos.y<.02)ao+=.55*exp(-length(pos.xz-vec2(-9.46,4.35))*3.);
   col*=1.-ao;
 }
 if(abs(n.z)>.95&&abs(pos.z-2.495)<.01&&abs(pos.x+6.5)<2.77)
   col*=.98-.32*exp(-abs(length(pos.xy-vec2(-7.34,1.99))-1.13)*10.);
 col*=.90+.1*smoothstep(.0,.32,pos.y);
 // 沿街共用的側光與陰影。保留原有居民代用人偶，只隨太陽方向和遮蔭調整入射光。
 if(walker>.5){
   vec3 ray=normalize(v);
   float grazing=1.-max(0.,dot(ray,n));
   float bounce=smoothstep(-.87,.47,dot(n,normalize(vec3(-.46,.23,-.83))));
   float sideLight=smoothstep(-.41,.87,dot(n,lamp));
   float diffuse=clamp(.748+.246*sideLight+.109*horizontal+.113*bounce,.689,1.16);
   float height=smoothstep(.14,.529,stock.y);
   col*=mix(vec3(.844,.887,.978),vec3(1.087,1.012,.926),.58*sideLight+.33*shadow)*diffuse;
   col+=height*(base+.064)*(.118*bounce*skyTop+vec3(.176,.105,.071)*grazing*sideLight)*(.87+.13*shadow);
 }
 // 棧橋的低處由河面回光，高處受斜陽和吊具角燈照亮，腳邊保留接觸暗部。
 if(pos.z>9.6&&pos.x>2.42&&pos.x<10.6){
   float shore=smoothstep(9.6,11.1,pos.z);
   float sunLow=1.-smoothstep(.55,.93,dark);
   if(walker>.5){
     vec3 look=normalize(v);
     float turn=1.-clamp(dot(look,n),.0,1.);
     float rim=.32*turn*turn+.149*max(0.,dot(n,normalize(vec3(.84,.68,.47))));
     float feet=smoothstep(.161,.654,pos.y);
     col+=feet*shore*((.22+.255*dark)*albedo*vec3(.64,.881,1.)
          +vec3(.081,.121,.164)*(.51-.41*n.y)
          +mix(vec3(.324,.596,.734),vec3(1.,.743,.448),sunLow)*rim);
   }else if(M==1.&&horizontal>.84&&pos.y<.223){
     vec3 ray=reflect(-normalize(v),n);
     float glaze=clamp(.36+.58*noise(pos.xz*vec2(1.233,18.16))-.37*noise(pos.xz*3.),.0,1.);
     float lobe=pow(max(.0,dot(ray,normalize(vec3(.92,.274,.268)))),14.);
     col=mix(col,.56*fog+vec3(.18,.236,.354),shore*glaze*(.266+.174*wet));
     col+=vec3(.94,.645,.357)*shore*glaze*lobe*(.385*sunLow+.072);
   }
 }
 if(M==29.&&pos.z< -22.2&&abs(pos.x)<.132&&pos.y<3.526){
   float sheet=.5+.5*sin(24.*pos.y+flow*36.+.9*sin(pos.y*3.+flow*4.));
   col=mix(col,vec3(.369,.733,.79)*tone,.26+.3*max(.0,n.x));
   col+=vec3(.208,.189,.162)*sheet*pow(max(0.,dot(n,normalize(v))),4.)*(1.-dark*.31);
 }
 float lampMask=0.;
 if(M==52.){
   vec2 uv=vec2(abs(stock.x-5.489)-.082,stock.y-1.422);
   float inner=1.-smoothstep(.19,1.,length(uv*vec2(15.,5.1)));
   float intensity=quayLamp.y*(.69+.229*inner);
   float grain=noise(stock.xy*vec2(162.,41.));
   col=albedo*(.117+intensity)*(.974+.052*grain)+.087*inner*intensity;
   lampMask=.47*intensity;
 }
 if(M==54.)lampMask=.414*(pos.y<3.15?readingLamp:1.);
 if(M==4.)lampMask=.47+.36*dark;
 if(M==26.)lampMask=.521*dark;
 if(M==22.)lampMask=.094+.83*dark;
 if(M==62.)lampMask=.064+.311*dark;
 if(M==9.)lampMask=.062+dark*.22;
 if(M==10.)lampMask=dark*.31;
 float distanceFog=1.-exp(-mist*mix(1.,.11,smoothstep(12.,24.,eye.y))*max(length(v)-5.,0.));
 if(roomView&&(pos.x<3.32||abs(pos.z)>2.68)){
   float fade=smoothstep(0.,5.,max(3.4-pos.x,max(pos.x-8.41,abs(pos.z)-2.53)));
   col=mix(col,mix(fog,vec3(.78,.84,.84),.159),.258*fade);
   lampMask*=1.-fade*.6;
 }
 col=mix(col,fog,distanceFog);
 frag=vec4(col+(col-vec3(.43))*.049,softPass?lampMask:1.);
}`;
// WebGL 驅動允許背景編譯時，保留可以離開的讀取面板，不在每一個 shader 上同步等待。
// 已經啟動的檢視共用一個 program；若環境被重建則重新準備。
// 將原 hash 的整數格只算一次，再沿原本的 Hermite 權重採樣。
// 兩通道合成 16 位。負座標與正座標在原點相鄰，遠距高頻紋理以 1024 格循環銜接。
let townLattice=null;
function latticeTexture(gl,alloc){
  const size=1024;
  if(!townLattice){
    const f=Math.fround,fract=t=>f(t-Math.floor(t));
    const r=f(.1031),g=f(.1030),b=f(.0973),add=f(33.33);
    const grid=new Uint8Array(size*size*2);
    for(let row=0,i=0;row<size;row++){
      const y=row>=size/2?row-size:row;
      const ay=fract(f(y*g));
      for(let col=0;col<size;col++){
        const x=col>=size/2?col-size:col;
        const ax=fract(f(x*r)),az=fract(f(x*b));
        const sum=f(f(f(ax*f(ay+add))+f(ay*f(az+add)))+f(az*f(ax+add)));
        const h=fract(f(f(f(ax+sum)+f(ay+sum))*f(az+sum)));
        const u=Math.round(h*65535);
        grid[i++]=u>>>8;grid[i++]=u&255;
      }
    }
    townLattice=grid;
  }
  const tex=alloc.createTexture(),target=gl.TEXTURE_2D;
  if(!tex)throw Error("材質取樣表無法建立");
  gl.activeTexture(gl.TEXTURE8);
  gl.bindTexture(target,tex);
  gl.texImage2D(target,0,gl.RG8,size,size,0,gl.RG,gl.UNSIGNED_BYTE,townLattice);
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.REPEAT);
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.REPEAT);
  gl.activeTexture(gl.TEXTURE0);
  return tex;
}

// 每個畫布只擁有一份資源。只記錄建立與釋放，繪製仍直接使用原生 WebGL。
const programs=new Map(),unloaders=new Set();
function resources(gl){
  const live=new Map(),alloc={};
  for(const kind of ["Buffer","Texture","Framebuffer","Renderbuffer","Program","Shader"]){
    const create="create"+kind,del="delete"+kind;
    alloc[create]=(...args)=>{
      const obj=gl[create](...args);
      if(obj)live.set(obj,del);
      return obj;
    };
    alloc[del]=obj=>{if(live.delete(obj))gl[del](obj)};
  }
  alloc.dispose=()=>{
    if(!gl.isContextLost()){
      gl.useProgram(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindRenderbuffer(gl.RENDERBUFFER,null);
      gl.bindBuffer(gl.ARRAY_BUFFER,null);
      gl.activeTexture(gl.TEXTURE0);
      for(let i=0;i<4;i++)gl.disableVertexAttribArray(i);
    }
    for(const [obj,del] of live)gl[del](obj);
    live.clear();
  };
  return alloc;
}
function forget(canvas){
  const item=programs.get(canvas);
  if(!item)return;
  programs.delete(canvas);
  item.alloc.dispose();
  if(!item.gl.isContextLost())canvas.width=canvas.height=1;
  if(!programs.size)townLattice=null;
}
function dispose(){
  for(const leave of unloaders)leave();
  for(const canvas of programs.keys())forget(canvas);
}
// 返回快取保留原有場景；真正離頁或宿主換層時才卸載整層。
window.addEventListener("pagehide",e=>{if(!e.persisted)dispose()});
function prepare(canvas){
  let item=programs.get(canvas);
  if(item&&!item.gl.isContextLost())return item;
  if(item)forget(canvas);
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,preserveDrawingBuffer:true});
  if(!gl||gl.isContextLost())throw Error("WebGL 2");
  const alloc=resources(gl);
  try{
    item=compile(gl,alloc);
    programs.set(canvas,item);
    return item;
  }catch(error){
    alloc.dispose();
    throw error;
  }
}
function compile(gl,alloc){
  const program=alloc.createProgram(),parallel=gl.getExtension("KHR_parallel_shader_compile"),shaders=[];
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const s=alloc.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    gl.attachShader(program,s);shaders.push(s);
  }
  gl.linkProgram(program);
  function material(name){
    const part=alloc.createProgram(),s=alloc.createShader(gl.FRAGMENT_SHADER);
    if(!part||!s)throw Error("分區材質無法建立");
    gl.shaderSource(s,fs.replace("#version 300 es","#version 300 es\n#define "+name));
    gl.compileShader(s);gl.attachShader(part,shaders[0]);gl.attachShader(part,s);gl.linkProgram(part);
    return [part,s];
  }
  const [ripple,liquid]=material("WATER_FACES"),[street,paving]=material("PAVED_FACES");
  const finish=window.makeTerraceLight(gl,alloc);
  gl.flush();
  const lattice=latticeTexture(gl,alloc);
  return {gl,alloc,program,ripple,liquid,street,paving,shaders,finish,lattice,ready:()=>!parallel||gl.isContextLost()||
    gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR)&&gl.getProgramParameter(ripple,parallel.COMPLETION_STATUS_KHR)&&gl.getProgramParameter(street,parallel.COMPLETION_STATUS_KHR)};
}
// 這兩個選擇同時餵給投影及正常繪製。坐姿、推窗、推車都會改變輪廓。
const residentShape=a=>a.style+(a.near?4:0)+(a.sitting?8:0);
const residentMotion=a=>a.sitting?1:a.pushingWindow?3:a.pushing?2:0;
function shadowPose(){
  // 只記光源看得到的幾何輸入。複製數值，避免重用同一個姿勢陣列時漏掉原地變更。
  // 不比較攝影機和衣服顏色，也不把角度取到小數兩位。固定姿勢時可繼續重用深度。
  const previous=[];
  let count=0,dirty=false;
  function push(value){
    if(previous[count]!==value){
      previous[count]=value;
      dirty=true;
    }
    count++;
  }
  function vector(a){
    for(let j=0;j<a.length;j++)push(a[j]);
  }
  function changed(seconds,door,player,walkers,cart,windowShot,beacon,letter){
    count=0;
    dirty=false;
    push(seconds);push(door);push(beacon?.angle||0);
    push(letter?.slide||0);push(letter?.slot||0);push(letter?.wet||0);push(letter?.gust||0);
    push(!!player);if(player)vector(player);
    push(!!cart);
    if(cart){push(cart.x);push(cart.z);push(cart.yaw);push(cart.left);push(cart.right)}
    push(!!windowShot);
    if(windowShot){
      push(windowShot.a);vector(windowShot.body);
      push(windowShot.swing);vector(windowShot.tie);
      for(const rim of windowShot.rims)vector(rim);
    }
    push(walkers.length);
    for(let i=0;i<walkers.length;i++){
      const a=walkers[i];
      push(residentShape(a));push(residentMotion(a));
      vector(a.pos);vector(a.posture);vector(a.glance);
      if(a.pushingWindow){vector(a.left);vector(a.right)}
    }
    if(count!==previous.length){previous.length=count;dirty=true}
    return dirty;
  }
  return {changed,reset(){previous.length=0}};
}
function renderer(canvas){
  const item=prepare(canvas);
  try{
    return item.renderer??=buildRenderer(canvas,item);
  }catch(error){
    forget(canvas);
    throw error;
  }
}
function buildRenderer(canvas,item){
  const {gl,alloc,program,ripple,liquid,street,paving,shaders,finish}=item;
  const linked=gl.getProgramParameter(program,gl.LINK_STATUS);
  const why=linked?"":shaders.map(s=>gl.getShaderInfoLog(s)).join("\n")+"\n"+gl.getProgramInfoLog(program);
  alloc.deleteShader(shaders[1]);
  if(!linked){alloc.deleteShader(shaders[0]);alloc.deleteProgram(program);throw Error(why)}
  for(const [p,s]of [[ripple,liquid],[street,paving]]){
    const linked=gl.getProgramParameter(p,gl.LINK_STATUS);
    const why=linked?"":gl.getShaderInfoLog(s)+"\n"+gl.getProgramInfoLog(p);
    alloc.deleteShader(s);
    if(!linked){alloc.deleteProgram(p);throw Error("分區材質："+why)}
  }
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
  finish.resolve();
  // 固定面不需要鏡像切面、剖開或葉片裁邊時，先由深度決定可見性。
  // 暖機或第二個程式不適用時照原本方式繪製，不能拖住玩家或改變色彩與輪廓。
  let current=program,wall=null,queued=false,complete=false,wallEnv=null;
  const locations=new Map([[program,new Map()],[ripple,new Map()],[street,new Map()]]);
  const parallel=gl.getExtension("KHR_parallel_shader_compile");
  function use(p){
    if(current!==p){gl.useProgram(p);current=p}
  }
  function u(name){
    const uniforms=locations.get(current);
    if(!uniforms.has(name))uniforms.set(name,gl.getUniformLocation(current,name));
    return uniforms.get(name);
  }
  function startWalls(){
    if(queued)return;
    queued=true;
    wall=alloc.createProgram();
    const paint=alloc.createShader(gl.FRAGMENT_SHADER);
    if(!wall||!paint){
      if(wall)alloc.deleteProgram(wall);
      if(paint)alloc.deleteShader(paint);
      wall=null;return;
    }
    gl.shaderSource(paint,fs.replace("#version 300 es","#version 300 es\n#define FULL_WALLS"));
    gl.compileShader(paint);
    // 共享同一頂點程式，著色和材質仍由同一份原始碼提供。
    gl.attachShader(wall,shaders[0]);alloc.deleteShader(shaders[0]);
    gl.attachShader(wall,paint);alloc.deleteShader(paint);gl.linkProgram(wall);
  }
  function wallsReady(){
    if(!wall)return false;
    if(complete)return true;
    if(parallel&&!gl.getProgramParameter(wall,parallel.COMPLETION_STATUS_KHR))return false;
    if(!gl.getProgramParameter(wall,gl.LINK_STATUS)){
      alloc.deleteProgram(wall);wall=null;return false;
    }
    locations.set(wall,new Map());complete=true;
    use(wall);
    gl.uniform1i(u("reflection"),1);gl.uniform1i(u("roundView"),7);gl.uniform1i(u("surfaceCells"),8);
    gl.uniform1i(u("writing"),6);
    gl.uniform1i(u("motionMap"),2);
    use(program);
    return true;
  }
  const finishes=[ripple,street];
  for(const p of finishes){
    use(p);
    for(const [name,unit] of [["reflection",1],["motionMap",2],["underPane",3],["writing",6],["roundView",7],["surfaceCells",8]])gl.uniform1i(u(name),unit);
  }
  use(program);
  let byMaterial=false,passEnv=null;
  function materialPass(mirror,plane,shine=false,ref=false){
    for(const p of finishes){
      use(p);
      gl.uniform1i(u("mirrorPass"),+mirror);
      gl.uniform1i(u("windowMirror"),+!!plane);
      if(plane)gl.uniform4fv(u("panePlane"),plane);
      gl.uniform1i(u("softPass"),+shine);
      gl.uniform1i(u("mirrorReady"),+ref);
    }
    use(program);
  }
  const v3=(k,p)=>gl.uniform3fv(u(k),p);
  const pool=alloc.createFramebuffer(),ref=alloc.createTexture(),depth=alloc.createRenderbuffer();
  gl.uniform1i(u("reflection"),1);gl.uniform1i(u("roundView"),7);gl.uniform1i(u("surfaceCells"),8);
  gl.uniform1i(u("underPane"),3);
  Waymarks.type(gl,6,alloc);gl.uniform1i(u("writing"),6);
  gl.bindFramebuffer(gl.FRAMEBUFFER,pool);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,ref);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,ref,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,512,512);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  const reflective=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  gl.activeTexture(gl.TEXTURE0);
  const size=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),3072),activeSize=Math.min(size,2112);
  function shadowBoard(size,slot){
  const map=alloc.createTexture(),fb=alloc.createFramebuffer();
  gl.activeTexture(gl.TEXTURE0+slot);
  gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  for(const [k,val] of [[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])
    gl.texParameteri(gl.TEXTURE_2D,k,val);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,map,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("shadow");
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);
  return {map,fb};
  }
  const {map,fb}=shadowBoard(size,0),movingDepth=shadowBoard(activeSize,2);
  canvas.dataset.shadow=size+"x"+size;
  canvas.dataset.movingShadow=activeSize+"x"+activeSize;
  gl.uniform1i(u("motionMap"),2);
  const scene=alloc.createBuffer(),motion=alloc.createBuffer(),body=alloc.createBuffer(),wheel=alloc.createBuffer(),barge=alloc.createBuffer();
  const rig={},panels=[];
  let flight=null,flightShape=null,flightBuffer=null;
  let doorway=0;
  let river=false,signal=0,dark=0,wet=0;
  const movingPose=shadowPose();
  function upload(buf,mesh){
    const arr=mesh.vertices();
    for(let n=0;n<arr.length;n++)if(!Number.isFinite(arr[n]))throw Error("座標");
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW);buf.count=arr.length/10;
  }
  function draw(buf,at=[0,0,0]){
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===3?1:3,gl.FLOAT,false,40,i*12)}
    v3("offset",at);
    if(!byMaterial||!buf.bands){gl.drawArrays(gl.TRIANGLES,0,buf.count);return}
    const original=current;
    for(const [first,span,part] of buf.bands){
      use(part||original);
      gl.drawArrays(gl.TRIANGLES,first,span);
    }
    use(original);
  }
  const pawn=geometry();
  pawn.tube("#28665f",[0,.24,0],[0,1.26,0],.31,.19,12,1);
  pawn.ball("#f7e7c3",0,1.46,0,.22,.24,.22);
  pawn.tube("#ffe1a0",[0,1.23,0],[0,1.31,0],.24,.205);
  for(const x of [-.14,.14])pawn.box("#483c37",x,.15,0,.16,.30,.24);
  upload(body,pawn);
  const trim=alloc.createBuffer(),stems=alloc.createBuffer();
  let underSky,layoutChanges=0;
  // 圓窗與河面共用同一份低面數街景。保留主要輪廓，略去小於反射解析度的細節。
  // 以三角形面積的平方篩選，依實際密度調高門檻，避免按建造順序截斷後面的街區。
  const reflected=alloc.createBuffer();
  function bakeReflection(table){
    const count=table.length/30, maxFaces=30000;
    const weights=new Float32Array(count);
    for(let i=0,n=0;i<count;i++,n+=30){
      const ax=table[n+10]-table[n],ay=table[n+11]-table[n+1],az=table[n+12]-table[n+2];
      const bx=table[n+20]-table[n],by=table[n+21]-table[n+1],bz=table[n+22]-table[n+2];
      weights[i]=(ay*bz-az*by)**2+(az*bx-ax*bz)**2+(ax*by-ay*bx)**2;
    }
    let limit=count>maxFaces ? .0004 : 0, kept=count;
    while(kept>maxFaces){
      kept=0;
      for(let i=0;i<count;i++)if(weights[i]>=limit)kept++;
      if(kept>maxFaces)limit*=2;
    }
    const vertices=new Float32Array(kept*30);
    for(let i=0,j=0;i<count;i++){
      if(weights[i]<limit)continue;
      vertices.set(table.subarray(i*30,i*30+30),j);
      j+=30;
    }
    upload(reflected,{vertices:()=>vertices});
  }
  function split(table,fixed,moving){
    const batch=new Float32Array(table.length);
    // 固定面、石板、活動面、水面各併為一個批次。各批保留原三角形順序。
    function band(m){
      if(m===13)return 1;
      if(m===8)return 3;
      return m===11||m===12||m===28||m>=14&&m<=21||m>=30&&m<60?2:0;
    }
    const sizes=[0,0,0,0];
    for(let n=9;n<table.length;n+=30)sizes[band(table[n]%100)]+=30;
    const mid=sizes[0]+sizes[1],at=[0,sizes[0],mid,mid+sizes[2]];
    for(let n=0;n<table.length;){
      const start=n,k=band(table[n+9]%100);
      do{n+=30}while(n<table.length&&band(table[n+9]%100)===k);
      batch.set(table.subarray(start,n),at[k]);
      at[k]+=n-start;
    }
    function send(buf,vertices,first,count,part){
      upload(buf,{vertices:()=>vertices});
      buf.bands=count?[[0,first/10,null],[first/10,count/10,part]].filter(b=>b[1]):null;
    }
    send(fixed,batch.subarray(0,mid),sizes[0],sizes[1],street);
    send(moving,batch.subarray(mid),sizes[2],sizes[3],ripple);
    if(fixed===scene)bakeReflection(batch.subarray(0,mid));
  }
  function lighting(env){
    v3("skyTop",rgb(env.top));
    const {sun,sky,haze,light,rain,night}=env;
    v3("lamp",norm(sun));v3("fog",rgb(sky));v3("tone",light);
    gl.uniform1i(u("sampleLight"),+!!env.full);
    for(const [k,s] of [["mist",haze],["wet",+rain],["dark",night],["streetBuilt",+!!env.streetBuilt]])gl.uniform1f(u(k),s);
  }
  function bake(g,env){
    if(g){
      split(g.vertices(),scene,motion);
      underSky=g.skyLayer();
      canvas.dataset.layoutBuilds=++layoutChanges;
    }
    split(underSky(env),trim,stems);
    canvas.dataset.skyTriangles=(trim.count+stems.count)/3;
    dark=env.night;wet=+env.rain;movingPose.reset();
    river=env.full;signal=env.signal;
    // 同一份骨節、翼面及姿態進入深度、反射與主畫面。只在第一次到北塔時上傳。
    flight=env.flight||null;
    if(flight&&flightShape!==flight.mesh){
      flightShape=flight.mesh;
      const birdMesh=geometry();
      flightShape(birdMesh);flightBuffer??=alloc.createBuffer();upload(flightBuffer,birdMesh);
    }
    if(!flight)delete canvas.dataset.flight;
    if(!river)delete canvas.dataset.cargo;
    if(river&&!wheel.count){
      const mill=geometry(),craft=geometry();
      window.drawRiverWheel(mill);window.drawBarge(craft);
      for(const side of [-1,1]){
        const leaf=geometry(),buf=alloc.createBuffer();
        window.drawCourtPanel(leaf,side);
        upload(buf,leaf);
        panels.push({buf,side});
      }
      upload(wheel,mill);upload(barge,craft);
      for(const [name,mesh] of Object.entries(Slipway.rig(geometry))){
        rig[name]=alloc.createBuffer();upload(rig[name],mesh);
      }
    }
    passEnv=env;
    if(river){startWalls();wallEnv=env}
    lighting(env);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,size,size);
    gl.bindTexture(gl.TEXTURE_2D,null);gl.clear(gl.DEPTH_BUFFER_BIT);
    // 固定物的光照圖不能受上一個鏡位的動態時間影響。
    gl.uniform1f(u("flow"),0);
    gl.uniform1i(u("depthOnly"),1);draw(scene);draw(trim);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,map);
    gl.uniform1i(u("depthOnly"),0);
    canvas.dataset.triangles=(scene.count+motion.count+trim.count+stems.count+(flight?flightBuffer.count:0)+(river?wheel.count+barge.count+panels.reduce((n,p)=>n+p.buf.count,0)+Object.values(rig).reduce((n,b)=>n+b.count,0):0))/3;
  }
  let neighbors=[];
  const bodies=[];
  function drawNeighbors(){
    for(const a of neighbors){
      const slot=residentShape(a);
      if(!bodies[slot]){
        const buf=alloc.createBuffer();upload(buf,NeighborRig.mesh(geometry,a.style,a.near,a.sitting));bodies[slot]=buf;
      }
      v3("dye",a.dye);
      if(a.pushingWindow){
        gl.uniform4fv(u("footL"),a.left);gl.uniform4fv(u("footR"),a.right);
      }
      gl.uniform1i(u("atWork"),residentMotion(a));
      gl.uniform4fv(u("posture"),a.posture);gl.uniform4fv(u("glance"),a.glance);
      draw(bodies[slot],a.pos);
    }
    gl.uniform1i(u("atWork"),0);
  }
  // 車身與輪子各一份幾何，實景、河面倒影與移動陰影共用一個軸位。
  let cargoCart,rim,ride;
  function timber(q){
    if(!cargoCart){
      cargoCart=alloc.createBuffer();rim=alloc.createBuffer();
      const frame=geometry(),ring=geometry();
      TrailStreet.cart(frame,0,0,false,true);
      TrailStreet.wheel(ring,0,0,0,.351);
      upload(cargoCart,frame);upload(rim,ring);
    }
    const a=q.yaw,c=Math.cos(a),s=Math.sin(a),k=.634;
    gl.uniform2f(u("haul"),k,a);
    draw(cargoCart,[q.x,.008,q.z]);
    for(const v of [-1,1]){
      gl.uniform1f(u("roll"),v<0?q.left:q.right);
      const x=v*.658;
      for(const z of [-.281,.281])draw(rim,[q.x+c*x+s*z,.249,q.z-s*x+c*z]);
    }
    gl.uniform1f(u("roll"),0);
    gl.uniform2f(u("haul"),0,0);
  }
  // 輪心、車架、繩扣和陰影三個繪製途徑共用相同時刻，不在光照過程內推進時間。
  let windowParts,carriage;
  function windowCart(q){
    if(!windowParts)windowParts=["hauling","tyre","endKnot","glazing"].map(name=>{
      const buf=alloc.createBuffer(),mesh=geometry();
      TrailStreet[name](mesh);upload(buf,mesh);return buf;
    });
    const [bed,tire,tail]=windowParts;
    gl.uniform1f(u("roll"),q.a);draw(bed,q.body);
    gl.uniform1f(u("roll"),q.swing);draw(tail,q.tie);
    for(const [y,z,theta] of q.rims){
      gl.uniform1f(u("roll"),theta);
      for(const sign of [-1,1])draw(tire,[q.body[0]+1.037*sign,y,z]);
    }
    gl.uniform1f(u("roll"),0);
  }
  let bargePose=null;
  function living(seconds,player){
    draw(motion);draw(stems);
    if(player)draw(body,player);
    if(neighbors.length)drawNeighbors();
    if(ride)timber(ride);
    if(carriage)windowCart(carriage);
    if(flight){
      const bird=flight.sample(seconds);
      gl.uniform1i(u("winged"),1);gl.uniform1f(u("birdScale"),bird.scale);
      gl.uniform4f(u("bird"),bird.sweep,bird.yaw,bird.flap,bird.nod);
      draw(flightBuffer,bird.pos);
      gl.uniform1f(u("birdScale"),1);gl.uniform1i(u("winged"),0);
      if(canvas.dataset.flight!==bird.phase)canvas.dataset.flight=bird.phase;
    }
    if(river){
      for(const leaf of panels)draw(leaf.buf,[leaf.side*window.courtTravel(doorway),0,0]);
      gl.uniform1f(u("roll"),seconds*.479);
      draw(wheel,[12,1,11.62]);
      const cut=bargePose;
      gl.uniform1f(u("roll"),cut.roll);
      draw(barge,cut.boat);
      draw(rig.load,cut.load);
      gl.uniform1f(u("roll"),0.);
      gl.uniform1f(u("roll"),cut.meter.angle);
      draw(rig.indicator,cut.meter.pos);
      gl.uniform1f(u("roll"),0);
      draw(rig.trolley,cut.car);
      draw(rig.sling,cut.hook);
      gl.uniform1f(u("stretch"),cut.height);
      draw(rig.line,cut.rope);
      gl.uniform1f(u("stretch"),0.);
      const b=Slipway.riverBird(seconds,signal);
      gl.uniform1i(u("winged"),1);gl.uniform4f(u("bird"),b.sweep,b.yaw,b.flap,b.nod);
      draw(rig.bird,b.pos);
      gl.uniform1i(u("winged"),0);
      if(canvas.dataset.cargo!==cut.stage)canvas.dataset.cargo=cut.stage;
    }
  }
  // 反射沿用燈光、居民姿勢與視角，遠處細部及河上機具只在主視圖繪製。
  function paintReflection(){
    gl.clearColor(0,0,0,0);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    draw(reflected);draw(trim);
    if(neighbors.length)drawNeighbors();
    gl.uniform1i(u("skyPass"),1);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.uniform1i(u("skyPass"),0);
  }
  function paint(seconds,player,fullWalls=false){
    gl.clearColor(0,0,0,0);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    byMaterial=true;
    draw(scene);draw(trim);
    if(fullWalls)use(program);
    living(seconds,player);byMaterial=false;
    gl.uniform1i(u("skyPass"),1);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.uniform1i(u("skyPass"),0);
  }
// 已安回的窗。只在街口看得到圓窗時，沿玻璃面映射同一組屋簷、招牌及居民。
  // 取出窗洞對應的視口，保留原本的水面、濕地及搬窗渲染目標。深度暫存可依序共用。
  const roundGlass=(()=>{
    const dim=512,limit=Math.min(4096,...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
    let board=null,map=null,disabled=false;
    const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
    const view=new Float32Array(4);
    function init(){
      if(board)return true;
      if(disabled)return false;
      board=alloc.createFramebuffer();map=alloc.createTexture();
      if(!board||!map){disabled=true;board=null;return false}
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D,map);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,dim,dim);
      for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
      for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,board);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,map,0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
      disabled=gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.activeTexture(gl.TEXTURE0);
      if(disabled){
        alloc.deleteFramebuffer(board);alloc.deleteTexture(map);board=map=null;
      }
      return !disabled;
    }
    function draw(eye,f,r,zx,zy,seconds,player){
      const dx=-7.34-eye[0],dy=1.99-eye[1],dz=2.538-eye[2],d=Math.hypot(dx,dy,dz);
      if(d>=14.1||dz>=-.16||-dz/d<.153)return 0;
      const toward=dx*f[0]+dy*f[1]+dz*f[2];
      if(toward<=.27)return 0;
      const v=cross(r,f);
      let minX=1,maxX=0,minY=1,maxY=0;
      for(const ax of [-1.08,1.08])for(const ay of [-1.08,1.08]){
        const t=.5/Math.max(.05,toward+ax*f[0]+ay*f[1]);
        const x=.5+zx*t*((dx+ax)*r[0]+(dy+ay)*r[1]+dz*r[2]);
        const y=.5+zy*t*((dx+ax)*v[0]+(dy+ay)*v[1]+dz*v[2]);
        minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
      }
      const w=Math.min(1,maxX)-Math.max(0,minX),h=Math.min(1,maxY)-Math.max(0,minY);
      const gain=smooth((14.1-d)*.269)*smooth((-dz-.16)*2)*smooth((-dz/d-.153)*4.78)*smooth((Math.min(w*canvas.width,h*canvas.height)-19)/47);
      if(!(gain>.001)||!init())return 0;
      const width=Math.round(Math.min(limit,dim/(w+.028))),height=Math.round(Math.min(limit,dim/(h+.028)));
      const x=Math.round((.014-Math.max(0,minX))*width),y=Math.round((.014-Math.max(0,minY))*height);
      view[0]=width/dim;view[1]=height/dim;view[2]=x/dim;view[3]=y/dim;
      gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,board);gl.viewport(x,y,width,height);
      gl.uniform1i(u("windowMirror"),1);gl.uniform4f(u("panePlane"),0,0,1,-2.538);
      materialPass(true,[0,0,1,-2.538]);
      gl.uniform1i(u("mirrorPass"),1);gl.uniform1i(u("mirrorReady"),0);
      paintReflection();
      gl.uniform1i(u("mirrorPass"),0);gl.uniform1i(u("windowMirror"),0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,map);gl.activeTexture(gl.TEXTURE0);
      return gain;
    }
    function bind(amount){
      gl.uniform1f(u("paneGain"),amount);
      if(amount>0)gl.uniform4fv(u("paneRegion"),view);
    }
    return {draw,bind};
  })();

  function render(eye,target,angle,player,seconds=0,roomView=false,walkers=[],opening=0,cart=null,goods=null,shift=null,deskLit=true,windowShot=null,paneVisible=false){
    carriage=windowShot;
    ride=cart;
    const beacon=goods?.beacon;
    if(beacon?.demo!==null&&beacon?.demo!==undefined)seconds=beacon.demo;
    let glow=0;
    if(beacon?.glass){
      const mode=beacon.light??(beacon.locked?StreetWork.get("beacon").glow(seconds+2.242):.072);
      glow=mode*(.319+.681*dark);
    }
    const letter=goods?.paper;
    doorway=opening;
    neighbors=walkers;
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const scale=typeof TownMenuModel!=="undefined"&&window.TownSystem?
      TownMenuModel.scale(TownSystem.quality(),w,h,devicePixelRatio):Math.max(1,Math.min(devicePixelRatio,2304/w,1440/h,2));
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    }
    const f=norm(minus(target,eye)),r=norm(cross(f,up)),zoom=1/Math.tan(angle/2);
// 在兩次繪圖間沿用同一份船位。窄幅取樣速度僅用來縮短尾流，遊戲時間及演出順序照舊。
    let riverState=null;
    if(river){
      const frame=bargePose=Slipway.cycle(seconds);
      const last=Slipway.cycle(seconds-1/60),next=Slipway.cycle(seconds+1/60);
      riverState=[frame.boat[0],frame.boat[2]+.201*Math.sin(frame.roll),(next.boat[0]-last.boat[0])*30,1];
    }

    function bindView(){
      if(riverState)gl.uniform4fv(u("riverMotion"),riverState);
      else gl.uniform4f(u("riverMotion"),0,0,0,0);
      gl.uniform2f(u("quayLamp"),beacon?.angle||0,glow);
      if(letter)gl.uniform4f(u("paperWork"),letter.slide,letter.slot,letter.wet,letter.gust);
      else gl.uniform4f(u("paperWork"),0,0,0,0);
      const distance=goods?.trail===2?11.545:(cart?.d||0);
      gl.uniform3f(u("cartPath"),distance,goods?.trail===2?1:0,goods?.mobile?1:0);
      v3("eye",eye);v3("ahead",f);v3("rightV",r);v3("upV",cross(r,f));
      gl.uniform2f(u("zoom"),zoom*h/w,zoom);
      gl.uniform2f(u("framing"),shift?.[0]??0,shift?.[1]??0);
      gl.uniform2f(u("viewport"),canvas.width,canvas.height);
      gl.uniform1f(u("flow"),seconds);
      gl.uniform1f(u("readingLamp"),deskLit?1:0);
      gl.uniform1i(u("roomView"),roomView?1:0);
    }
    bindView();
    if(movingPose.changed(seconds,doorway,player,neighbors,ride,carriage,beacon,letter)){
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,movingDepth.fb);gl.viewport(0,0,activeSize,activeSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniform1i(u("depthOnly"),1);living(seconds,player);
      gl.uniform1i(u("depthOnly"),0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindTexture(gl.TEXTURE_2D,movingDepth.map);gl.activeTexture(gl.TEXTURE0);
    }
    const waterView=eye[1]>14||eye[2]>1&&f[2]>-.64||eye[2]>14.1;
    // 廣場沒有河面。沿用同一個鏡像緩衝區，隨車架傾角及視線所在側換反射平面。
    const facing=carriage&&reflective&&Math.hypot(eye[0]-carriage.body[0],eye[2]-carriage.z)<14.58;
    gl.uniform1i(u("windowMirror"),facing?1:0);
    if(facing)gl.uniform4fv(u("panePlane"),WindowRide.plane(carriage,eye));
    const needWater=!carriage&&reflective&&(waterView||!roomView&&(dark>0||wet>.2)&&eye[2]>.45);
    for(const material of finishes){
      use(material);
      if(passEnv)lighting(passEnv);
      bindView();
      gl.uniform1f(u("mirrorLevel"),waterView?-.35:0);
    }
    passEnv=null;use(program);
    gl.uniform1f(u("mirrorLevel"),waterView?-.35:0);
    gl.uniform1i(u("mirrorReady"),0);
    if(needWater||facing){
      materialPass(true,facing?WindowRide.plane(carriage,eye):null);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,pool);gl.viewport(0,0,512,512);
      gl.uniform1i(u("mirrorPass"),1);paintReflection();
      gl.uniform1i(u("mirrorPass"),0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindTexture(gl.TEXTURE_2D,ref);gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(u("mirrorReady"),needWater?1:0);
    }
    const house=paneVisible&&reflective&&!roomView&&!carriage&&!flight&&window.TownSystem?.quality()!=="smooth"?
      roundGlass.draw(eye,f,r,zoom*h/w,zoom,seconds,player):0;
    if(house>0)gl.uniform1i(u("mirrorReady"),needWater?1:0);
    roundGlass.bind(house);
    gl.viewport(0,0,canvas.width,canvas.height);
    const ready=finish.begin(canvas.width,canvas.height);
    gl.uniform1i(u("softPass"),ready?1:0);
    materialPass(false,null,ready,needWater);
    const fullWalls=river&&!carriage&&!flight&&!roomView&&wallsReady();
    if(fullWalls){
      use(wall);
      if(wallEnv){lighting(wallEnv);wallEnv=null}
      bindView();
      roundGlass.bind(house);
      gl.uniform1i(u("mirrorReady"),needWater?1:0);
      gl.uniform1f(u("mirrorLevel"),waterView?-.35:0);
      gl.uniform1i(u("softPass"),ready?1:0);
    }
    const surface=fullWalls?"solid":!queued?"single":!wall?"fallback":complete?"cut":"loading";
    if(canvas.dataset.surfaces!==surface)canvas.dataset.surfaces=surface;
    paint(seconds,player,fullWalls);
    if(carriage){
      // 有多重取樣時先讀同一格的底色，單取樣與直接繪製仍由硬體混合。
      const behind=ready&&finish.background();
      gl.uniform1i(u("transparentPass"),+behind);
      if(!behind)gl.enable(gl.BLEND);
      gl.depthMask(false);
      // 亮度通道不混進玻璃的透光比例。
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,ready?gl.ONE_MINUS_SRC_ALPHA:gl.ONE);
      gl.uniform1f(u("roll"),carriage.a);draw(windowParts[3],carriage.body);gl.uniform1f(u("roll"),0);
      gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1i(u("transparentPass"),0);
    }
    if(ready){
      finish.end(zoom*h/w,zoom,eye[1]>20,dark,wet,program,shift,!!carriage);
      gl.uniform1i(u("softPass"),0);
    }
    if(canvas.dataset.lighting!==finish.mode())canvas.dataset.lighting=finish.mode();
    if(gl.getError()!==gl.NO_ERROR)throw Error("3D 繪製中斷");
  }
  // 背景編譯若已結束，低動態畫面也要補上完整外牆。查詢不切換程式，不重新烘圖。
  const wallSettled=()=>!wall||complete||!parallel||gl.isContextLost()||
    gl.getProgramParameter(wall,parallel.COMPLETION_STATUS_KHR);
  return {bake,render,wallSettled,dispose(){if(programs.get(canvas)===item)forget(canvas)}};
}
window.TerraceGL={geometry,renderer,shadowPose,warm:canvas=>prepare(canvas).ready,forget,dispose,onDispose:fn=>unloaders.add(fn)};
})();
