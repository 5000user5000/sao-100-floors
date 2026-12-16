"use strict";
// 《往北走的圓窗》可調鏡位。時鐘由外部餵入，拖動、正常播放和逐格取景共用姿態。
const WindowRide=(()=>{
  const duration=24.8,fps=30,begin=.73,brake=5.29,halt=6.46;
  const x=-.307,start=10.38,park=5.902,wheel=.394,base=.443,axis=.373;
  const seam={z:8.245,half:.069,height:.035},ground=-.002;
  const strap=[-1.082,1.763,.306],rail=[.606,.824,.898];
  const lines=[8.72,10.94,12.98,15.18,17.88,20.37,23.39];
  const bound=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(v,a,b)=>a+(b-a)*v;
  const ease=(t,a,b)=>{const k=bound((t-a)/(b-a),0,1);return k*k*(3-2*k)};
  // 軸距為車架內的距離。輪緣觸到凸緣前，輪心不抬高。
  const reach=Math.sqrt(wheel*wheel-(wheel-seam.height)**2);
  function rest(z){
    const d=Math.max(0,Math.abs(z-seam.z)-seam.half);
    return ground+(d>=reach?wheel:seam.height+Math.sqrt(wheel*wheel-d*d));
  }
  function rolling(z){
    const a=seam.z+seam.half,b=seam.z-seam.half;
    // 凸緣兩側各繞接觸點滾一小段弧長，平段取路程，轉軸在 ±X 軸。
    const delta=d=>wheel*Math.asin(d/wheel)-d;
    const up=delta(reach)-delta(bound(z-a,0,reach));
    const down=delta(bound(b-z,0,reach));
    return (z-start-up-down)/wheel;
  }
  const full=1.72,rate=(start-park)/(brake-full+(full-begin+halt-brake)*.5);
  function travel(t){
    if(t<=begin)return 0;
    if(t<full)return rate*.5*(t-begin)**2/(full-begin);
    if(t<brake)return rate*(t-(begin+full)*.5);
    if(t<halt)return start-park-rate*.5*(halt-t)**2/(halt-brake);
    return start-park;
  }
  function axle(t){
    const d=travel(t),z=start-d;
    let a=0,f,b,fz,bz;
    for(let i=0;i<4;i++){
      fz=z-Math.cos(a)*base;bz=2*z-fz;
      f=rest(fz);b=rest(bz);
      a=Math.asin((f-b)/(2*base));
    }
    const h=.5*(f+b),s=Math.sin(a),c=Math.cos(a);
    const body=[x,h-c*axis,z-s*axis];
    const anchor=([u,v,w])=>[x+u,body[1]+v*c-w*s,body[2]+v*s+w*c];
    const rims=[[f,fz,rolling(fz)+base/wheel],[b,bz,rolling(bz)-base/wheel]];
    return {d,z,a,body,rims,tie:anchor(strap),bar:anchor(rail)};
  }
  const strikes=[-1,1].map((_,i)=>{
    let a=0,b=halt;
    for(let k=0;k<37;k++){
      const m=(a+b)*.5;
      if(axle(m).rims[i][1]>seam.z+seam.half+reach)a=m;
      else b=m;
    }
    return b;
  });
  // 反應從兩軸各自第一次接上起算。束繩末端約 67 公分，阻尼擺會在停車後漸止。
  function swing(t){
    const pulse=(at,v,f=3.87)=>{
      const u=t-at;
      return u<=0?0:v*Math.sin(u*f)*Math.exp(-1.035*u);
    };
    const ramp=(at,v)=>t<at?0:v*(1-(Math.cos(3.74*(t-at))+.264*Math.sin(3.74*(t-at)))*Math.exp(-.987*(t-at)));
    return (ramp(begin,-.092)-ramp(full,-.092)+ramp(brake,.081)-ramp(halt,.081)
        +pulse(strikes[0],.153)-pulse(strikes[1],.134))*(1-ease(t,12,15));
  }
  // 沿用車伕走位人偶。先推至停車處，放手才從右邊繞出。
  const height=1.045,palm=[.8630809513317218,.35377476359364085];
  function bearing(t,q){
    const grip=1-ease(t,halt+.04,halt+.49);
    const north=ease(t,7.99,9.98),east=ease(t,7.1,9.03);
    const px=mix(east,x+rail[0],1.806),pz=mix(north,mix(grip,park+1.252,q.bar[2]+palm[1]),5.62);
    const yaw=Math.PI-ease(t,6.89,7.55)*1.501+ease(t,7.99,8.97)*1.501+ease(t,9.43,10.48)*(Math.PI-.683);
    return {px,pz,yaw,grip};
  }
  // 直段按實際車程排落腳點。轉身時改以世界座標定住支撐腳，另一腳才離地。
  const stride=12,turn=[6.82,7.15,7.47,7.78,8.05,8.3,8.54,8.785,9.045,9.29,9.56,9.82,10.07,10.31,10.57];
  const rests=Array.from({length:stride},(_,i)=>{
    const d=(start-park)*i/stride;
    let a=begin,b=halt;
    for(let k=0;k<34;k++){const t=(a+b)*.5;if(travel(t)<d)a=t;else b=t}
    return bearing(b,axle(b));
  }).concat(turn.map(t=>bearing(t,axle(t))));
  const placements=[-1,1].map(side=>rests.map(({px,pz,yaw})=>{
    const sx=.119*side*height,sz=.035*height;
    const ox=px+sx*Math.cos(yaw)+sz*Math.sin(yaw),oz=pz-sx*Math.sin(yaw)+sz*Math.cos(yaw);
    return [ox,ground+(Math.abs(oz-seam.z)<seam.half+.143?seam.height:0),oz,yaw];
  }));
  function phase(t,q){
    if(t<=turn[0])return stride*q.d/(start-park);
    const i=turn.findIndex(next=>next>t);
    return i<0?rests.length-1:stride+i-1+(t-turn[i-1])/(turn[i]-turn[i-1]);
  }
  function step(k,index,b){
    const n=Math.round(k),end=rests.length-1;
    const at=i=>placements[index][bound(i,0,end)];
    const land=(n%2)===index;
    const a=land?at(n):at(n-1),c=land?at(n):at(n+1);
    const v=land?0:ease(k,Math.max(0,n-.5),Math.min(end,n+.5));
    const lift=Math.sin(Math.PI*v)*.092;
    return [mix(v,a[0],c[0])-b.px,mix(v,a[1],c[1])+lift,mix(v,a[2],c[2])-b.pz,mix(v,a[3],c[3])];
  }
  function porter(t,q){
    const b=bearing(t,q),{px,pz,yaw,grip}=b;
    const k=phase(t,q),left=step(k,0,b),right=step(k,1,b);
    const sway=((left[0]-right[0])*Math.sin(yaw)+(left[2]-right[2])*Math.cos(yaw))*.74;
    // 掌心相對腕、肩兩個轉軸的位置取自原人偶。握住時只把車把的高差帶到手臂。
    const rise=(q.bar[1]-palm[0])/height;
    if(t>=turn.at(-1)){
      const relax=ease(t,turn.at(-1),12.31);
      return {id:2,near:true,style:1,pos:[1.806,0,5.62],dye:[.69,.99,1.09],
        posture:[-.683,0,(.012+.001*relax)*Math.sin(2.137*t),relax*(.173+.115*Math.sin(1.861*t))],
        glance:[Math.sin(2.031*t)>.991?.17:1,.03*Math.sin(2.06*t),.122*Math.sin(1.43*t),height]};
    }
    return {id:2,near:true,style:1,pushingWindow:true,pos:[px,0,pz],dye:[.69,.99,1.09],left,right,
      posture:[yaw,sway,mix(grip,.012*Math.sin(2.137*t),rise),grip],
      glance:[Math.sin(t*2.031)>.991?.17:1,-.073*grip+.03*Math.sin(t*2.06),.122*Math.sin(t*1.43),height]};
  }
  function plane(q,eye){
    const y=-Math.sin(q.a),z=Math.cos(q.a),d=-q.body[1]*y-q.body[2]*z;
    const sign=(eye[1]*y+eye[2]*z+d)>=0?1:-1;
    return [0,sign*y,sign*z,sign*d];
  }
  function angleAt(ratio){return 2*Math.atan(Math.max(.684/Math.max(.36,ratio),0.82))}
  function lens(t,q,ratio){
    const close=ease(t,1.13,2.81)*(1-ease(t,4.04,6.84)),settled=ease(t,6.48,10.8);
    const follow=ease(t,1.4,7.95),broad=ease(ratio,.61,1.42),wide=ease(ratio,1.571,2.064),short=1-broad;
    const at=(a,b,c)=>mix(settled,mix(close,a,b),c);
    const ox=at(-.884-.739*follow,-2.97-.217*broad,-.393);
    const oz=at(13.22-3.834*follow,q.z+1.124,8.976);
    const eye=[ox,at(1.739,.687,1.58),oz];
    const aim=[at(-.093-.131*follow,-1.205,-.01),at(1.517,.611+.18*broad,1.13),at(q.z+.179,q.z+.065*broad,6.129)];
    const end=angleAt(ratio),release=1-settled,start=1-ease(t,1.53,2.96);
    const slope=at(.463+.425/ratio,.505+.326/ratio,Math.tan(end/2));
    const reserve=broad*(1-wide)*release;
    const angle=2*Math.atan(slope*(1+reserve*(.207*start+.075*close+.035)+(.181*start+.19+.007*close)*wide*release+.114*short*start+.212*short*ease(t,6.59,8.49)*(1-ease(t,9.12,11.18))));
    const lift=(.044*(1-settled)+.108*reserve*start+(.151-.132*close+.128*settled+.115*start)*wide)*release;
    // 低機位越過輪軸時向車把一側回看，直幅保住前後輪和整個步幅。
    // 距離及高度仍沿舊鏡軌走。回到對白以前完全收回，不改寬幅和交棒時的朝向。
    const reveal=ease(t,1.29,2.28)*(1-ease(t,4.81,6.62))*(1-ease(ratio,.49,1.12));
    if(!reveal)return {eye,aim,angle,shift:[0,lift]};
    const dx=aim[0]-eye[0],dz=aim[2]-eye[2];
    const sweep=.207*reveal*Math.hypot(dx,aim[1]-eye[1],dz)/Math.hypot(dx,dz);
    const open=1+(.16+.115*(1-ease(ratio,.337,.46)))*reveal;
    aim[0]-=dz*sweep;
    aim[2]+=dx*sweep;
    return {eye,aim,angle:2*Math.atan(Math.tan(angle/2)*open),shift:[0,lift]};
  }
  function sample(time,ratio=1.54){
    const t=bound(Number.isFinite(time)?time:0,0,duration);
    const q=axle(t);
    return {...q,t,swing:swing(t),driver:porter(t,q),...lens(t,q,bound(ratio,.33,3.3)),
       line:lines.findIndex((a,i)=>t>=a&&t<lines[i+1]),title:t>=lines.at(-1)};
  }
  function still(frame,ratio){return sample(Math.round(frame)/fps,ratio)}
  return {sample,still,plane,angleAt,travel,lines,duration,fps,park,halt,start,wheel,axis,base,seam,ground,strap,rail,strikes};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=WindowRide;
