"use strict";
// 河道兩端的石拱、纜繩和水位刻度。橋僅為本地景觀，不開新出口。
window.drawTowpath=function(g,env){
  const {box,tube,beam,face,ball,lantern}=g;
  const stone="#ac9d86",sand="#e8d0a7",iron="#234353",pine="#854d32",gold="#d1a253",jade="#308081",oak="#b87544",light="#ffefc7";
  const pair=[-1,1];
  for(const dir of pair){
    const x=dir<0?-27.322:27.219,z=16.187;
    // 街面接兩側臺地。跨中保留整條水路，拱下留下驗潮石。
    box(stone,x,3.193,z,3.64,.413,14.221,2);
    for(const k of pair){
      const u=x+1.781*k;
      const p=(t,r,a)=>[u+a*k,.081+r*.38*Math.sin(t),z+r*Math.cos(t)];
      for(let j=0;j<32;j++){
        const angle=j*Math.PI/32,next=(j+1)*Math.PI/32;
        face(stone,[p(angle,6.67,0),p(next,6.67,0),[u,3.182,p(next,6.67,0)[2]],[u,3.182,p(angle,6.67,0)[2]]],2);
        face(j%2?"#c6af8a":sand,[p(angle+.002,6.148,.041),p(next-.002,6.148,.041),p(next-.002,6.812,.041),p(angle+.002,6.812,.041)],2);
        beam(iron,p(angle,6.113,.044),p(next,6.113,.044),.101,.136,3);
        if(k>0)face(stone,[p(angle,6.138,.02),p(next,6.138,.02),p(next,6.138,-3.586),p(angle,6.138,-3.586)],2);
      }
      for(let i=-5;i<=5;i++){
        const v=z+i*1.367;
        box(iron,u,3.806,v,.123,.928,.125,3);
        tube(gold,[u,4.26,v],[u,4.363,v],.116,.061,8,3);
        if(i<5)for(const b of pair)beam(jade,[u,3.474,v+.684+b*.684],[u,4.142,v+.684-b*.684],.056,.064,3);
        if(i%3===0){
          box(iron,u,4.564,v,.061,1.024,.066,3);
          tube("#ffdf9d",[u,5.022,v],[u,5.439,v],.177,.237,9,4);
          tube(iron,[u,5.442,v],[u,5.633,v],.279,.039,9,3);
        }
      }
      box(jade,u,4.218,z,.164,.12,13.807,3);
      box(gold,u,3.348,z,.198,.105,14.648,3);
    }
    for(const a of pair){
      const v=z+7.04*a;
      box(stone,x,1.016,v,4.152,4.616,1.73,2);
      box(sand,x,3.197,v,4.23,.419,1.865,2);
      for(let j=0;j<4;j++){
        box(iron,x+dir*1.883,1.382+j*.58,v,.504,.212,1.813,3);
        box(j%2?stone:sand,x-dir*2.074,-.106+j*.521,v,.163,.52,1.561,2);
      }
      box(iron,x-dir*2.145,.883,v,.073,2.295,.319,3);
      for(let j=0;j<12;j++)box(light,x-dir*2.195,.004+j*.177,v,.045,.037,j%3?.169:.263,3);
      // 兩端石徑都連接各自的台地，沒有懸在水面的孤立拱橋。
      for(let j=0;j<8;j++){
        const y=3.303-(a<0?.065:.32)*j;
        box(sand,x,y-.247,v+a*(.876+j*.395),3.695,.518,.423,2);
        for(const k of pair)box(iron,x+k*1.811,y+.193,v+a*(.876+j*.395),.185,.847,.454,3);
      }
    }
  }
  // 一側繫放平底小艇，另一側是曬木浮架。兩者不占運材船的航線。
  function skiff(x,z,i){
    const v=(t,dir,h)=>[x+t*(2.035+.211*h),-.419+.324*h+.149*t*t,z+dir*(.58+.147*h)*(1-.73*Math.pow(Math.abs(t),2.4))];
    for(const dir of pair){
      for(let j=0;j<10;j++){
        const a=j*.2-1,b=a+.2;
        face([jade,pine,"#405e77"][i],[v(a,dir,0),v(b,dir,0),v(b,dir,1),v(a,dir,1)],1);
        beam(gold,v(a,dir,1),v(b,dir,1),.071,.056,3);
        if(dir>0)face(oak,[v(a,-1,.363),v(b,-1,.363),v(b,1,.363),v(a,1,.363)],1);
      }
      face(pine,[v(dir,-1,0),v(dir,-1,1),v(dir,1,1),v(dir,1,0)],1);

      const tether=v(dir,1,1);
      beam("#eecb8d",tether,[x+dir*2.211,1.144,22.017],.033,.041);
      box(iron,x+dir*2.211,.421,22.016,.163,1.67,.16,3);
    }
// 艇板在船體內只鋪一次。篷面、側撐與護角都用同一條船舷的實際端點。
    for(let j=0;j<3;j++){
      const t=(j-1)*.392,point=v(t,1,1),width=point[2]-z;
      box(j%2?pine:oak,point[0],point[1]+.02,z,.304,.072,width*1.894,1);
      for(const a of pair){
        const end=z+a*(width-.119);
        box(iron,point[0],point[1]+.067,end,.114,.031,.132,3);
        box(gold,point[0],point[1]+.092,end,.045,.021,.051,3);
      }
    }
    for(const a of pair){
      for(const b of pair){
        const at=(f,h)=>{const p=v(f*a,b,h);p[2]+=b*.017;return p};
        const A=at(.846,1),B=at(.976,1),U=at(.846,.741),V=at(.976,.741);
        face(jade,[A,U,V,B],3);
        beam(iron,A,U,.078,.051,3);
      }
      const q=v(.678*a,-1,1);
      const side=q[2]-.18;
      tube(pine,[q[0],q[1]+.096,q[2]],[q[0],-.213,side],.021,.024,7,1);
      tube("#805239",[q[0],-.253,side],[q[0],-.033,side],.092,.079,8,1);
      tube(light,[q[0],-.14,side],[q[0],-.112,side],.097,.093,8,1);
    }
    const canvas=i===2||x>10;
    if(canvas){
      const fill=i===2?"#b66541":"#2c786f";
      function canopy(t,a,k=0){
        const phi=a*Math.PI/12;
        return [x+t,.242+(.648+k)*Math.cos(phi),z+(.607+k)*Math.sin(phi)];
      }
      for(const t of [-.937,0,.937])for(let j=-6;j<6;j++)beam(pine,canopy(t,j),canopy(t,j+1),.044,.041,1);
      for(const dir of pair){
        for(const t of [-.937,.937]){
          const a=v(t/2.246,dir,1);
          beam(iron,a,canopy(t,dir*6),.063,.059,3);
          beam(gold,canopy(t,dir*6),canopy(t,dir*5),.071,.066,3);
        }
        beam(iron,canopy(-1,dir*6),canopy(1,dir*6),.068,.066,3);
      }
      for(let j=-6;j<6;j++){
        const axis=[-1,-.889,-.671,-.411,-.116,.116,.411,.671,.889,1];
        for(let k=0;k<axis.length-1;k++){
          const at=(m,n)=>canopy(axis[m],n,.014+(m%2)*.011);
          face(k%2?fill:light,[at(k,j),at(k+1,j),at(k+1,j+1),at(k,j+1)],0);
        }
      }
      // 索環不穿篷布，和繫岸綁帶分開。
      for(const t of [-.941,.941]){
        for(let j=-6;j<6;j++)beam(iron,canopy(t,j,.035),canopy(t,j+1,.035),.027,.03,3);
      }
      for(const dir of pair){
        const a=v(.534*dir,-1,1);
        beam(oak,a,[x+.931*dir,.078,z-.407],.062,.045,1);
      }
    }else{
      // 無篷艇有折放的漁簍，底面跟著座板落座，麻索纏過木箍。
      const center=x-.881,base=v(-.392,1,1)[1]+.055;
      for(let j=0;j<11;j++){
        const low=base+j*.038;
        const r=.282+.072*Math.sin(.392*j);
        tube(j%3?"#b38146":"#825132",[center,low,z],[center,low+.037,z],r,r-.013,12,1);
      }
      tube(iron,[center,base+.415,z],[center,base+.442,z],.233,.229,12,3);
      for(const a of pair)beam(pine,[center+.297*a,.04,z],[center+.201*a,.476,z],.031,.064,1);
      beam(oak,[center-.223,.472,z],[center+.223,.472,z],.042,.073,1);
    }

    beam(pine,[x-1.197,.056,z+.388],[x+1.316,.095,z+.621],.043);
    beam(oak,[x-1.372,.038,z+.382],[x-.946,.068,z+.414],.159,.052);
    if(i===1){
      tube(iron,[x+1.458,.004,z],[x+1.458,1.167,z],.046,.037,8,3);
      lantern(x+1.456,.866,z,1.163);
    }
  }
  for(const [x,i] of [[-17,2],[-10,0],[.97,1],[17.46,0]])skiff(x,20.52,i);
  for(const x of [-16.96,-1.71,16.28,20.31]){
    box(pine,x,-.059,11.274,.143,.172,2.74,1);
    for(const d of pair){
      tube(pine,[x+d*.842,-.714,12.361],[x+d*.842,.671,12.361],.099,.092,9,1);
      tube(gold,[x+d*.842,.566,12.361],[x+d*.842,.669,12.361],.117,.118,9,3);
      beam(light,[x+d*.842,.461,12.361],[x+d*.497,.021,10.211],.035,.041);
    }
    for(let i=-3;i<=3;i++)tube(i%2?pine:oak,[x+i*.212,-.193,10.536],[x+i*.212,-.193,12.622+(i%3)*.078],.106,.106,10,1);
    for(const v of [10.847,12.021])box(jade,x,-.033,v,1.675,.128,.154,1);
  }
  // 橋側水位與兩段溢流，泡沫、日光和水輪採同一環境時間。
  for(const dir of pair){
    const p=dir*34.314;
    box("#809891",p,1.528,16.153,1.966,5.297,13.448,2);
    for(const z of [10.132,14.216,18.222,22.185]){
      box(stone,p-dir*1.146,2.103,z,.974,6.271,.802,2);
      box(sand,p-dir*1.146,5.272,z,1.111,.229,1.096,2);
      tube(iron,[p-dir*1.138,5.45,z],[p-dir*1.138,6.53,z],.079,.049,7,3);
      box("#ffcb87",p-dir*1.138,6.678,z,.238,.352,.24,4);
    }
    for(const z of [12.146,16.267,20.166])for(let i=0;i<19;i++){
      const u=z+(i-9)*.157;
      const pt=(d,h,k)=>[p-dir*d,h,u+k*.154];
      const steps=[[.76,4.245],[1.497,4.005],[1.98,3.345],[2.251,2.476],[2.472,1.103],[2.55,-.407]];
      for(let j=0;j<steps.length-1;j++)face(i%3?"#77c6c8":"#cee7df",[pt(...steps[j],0),pt(...steps[j],1),pt(...steps[j+1],1),pt(...steps[j+1],0)],29);
      if(i%2)ball("#b3e5dc",p-dir*2.635,-.27,u,.429,.283,.327,8);
    }
  }
};
