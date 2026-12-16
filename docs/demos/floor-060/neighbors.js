"use strict";
// 在鎮名單與個人鏡頭分開。每個路段保留固定通道，室內與遠處只更新作息。
const Neighbors=(()=>{
  const T=Townfolk,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  // x、地坪、z、朝向、活動寬度。四個街坊不站在門洞、舉燈點或棧橋出入口。
  const anchor=[null,null,[-15.859,.075,2.22,.28,.22],[6.139,.15,11.031,-1.26,.104],
    [13.969,.113,1.68,.48,.076],[12.24,.006,8.21,1.304,.329]];
  const dyes=[[1,1,1],[1.21,.85,.72],[.65,1.04,1.2],[.97,.71,1.14],[.8,.95,.66],[1.19,.96,.6]];
  const lanes=[null,[-12.7,3.94,-.50,1.25], [7.39,11.28,-1.77,1.01],
    [10.71,3.41,-.62,1.30], [-7.45,8.43,1.54,1.48],[-8.11,-6.063,1.57,1.55],
    [18.76,3.134,-1.54,1.08]];
  function placement(r,slot,i){
    const area=T.where(r,slot).area;
    if(r.id===1||area>=7)return null;
    if(r.id<=5&&r.area===null)return anchor[r.id];
    const lane=lanes[area];
    if(!lane)return null;
    if(area===1){
      if(i>=16)return null;
      // 第一位取樣者側身站在陶瓦櫃旁，避開雙葉招牌和建材行正面接待線。
      if(i===0)return [-12.021,0,3.303,-1.917,.083];
      const z=[3.889,4.975,6.022,8.256][Math.floor(i/4)];
      return [[-11.665,-12.942,-14.198,i>=12?-16.344:-15.666][i%4],0,z,-.76*(i%3-1),.18];
    }
    // 看潮的人站在兩邊，讓出料捆正對量尺的視線，也讓出上橋轉身的位置。
    if(area===2)return [[7.723,.15,13.183,1.95,.045],[7.721,.15,10.785,-1.5,.043]][i]||null;
    if(area===3)return i<6?[[11.043,12.28,15.81,11.053,12.165,17.12][i],0,i<3?3.84:5.565,.43,.278]:null;
    if(area===4){
      // 站在花架外側等人，不擋藍窗、門階和市集通往水池的橫向步道。
      if(!i)return [-3.965,0,5.976,1.57,.452];
      return i<9?[lane[0]+i*1.618,0,7.908+(i%2)*.136,1.57,.46]:null;
    }
    if(area===5){
      // 北巷的等候點分列在北牆下，沿牆小幅走動。石階正前方與兩個轉角各留出視距。
      if(i>=10)return null;
      const side=i%2===0?-1:1;
      return [side*(3.11+Math.floor(i/2)*1.234),0,-6.668,-side*.665,.207];
    }
    return i<4?[17.702+i*1.11,0,3.09,.44,.287]:null;
  }
  function actors(t,slot,seconds,player=null){
    const counts=new Uint16Array(T.areas.length),items=[];
    for(const r of t.here){
      const loc=T.where(r,slot),index=r.id<=5&&r.area===null?0:counts[loc.area]++;
      const site=placement(r,slot,index);
      if(!site)continue;
      const [x,y,z,heading,span]=site,pace=seconds*(span>.5?1.297:.96)+r.id*1.626;
      const phase=Math.sin(pace),turn=Math.cos(pace),walk=span>.42;
      // 有短暫停步的往返。腳步隨位移，不用畫面幀數計速。
      const stride=walk?clamp(phase*1.19,-1,1):phase;
      const headingNow=walk?Math.PI/2+Math.PI*(.5-.5*clamp(turn*2,-1,1)):heading+turn*.169;
      let px=x+span*stride,pz=z,yielding=false;
      if(player){
        // 留出旅人的肩寬。走動的人在自己的路段讓一步，不把路過的人推進攤位。
        const dx=px-player.x,dz=pz-player.z;
        if(Math.hypot(dx,dz)<.526){
          const offset=Math.sqrt(.526*.526-dz*dz);
          const sign=x>=player.x?1:-1;
          const tryX=player.x+sign*offset;
          if(Math.abs(tryX-x)<span+.05)px=tryX;
          else pz=player.z+(dz<0?-1:1)*Math.sqrt(.526*.526-dx*dx);
          yielding=true;
        }
      }
      items.push({id:r.id,kind:r.kind,style:(r.id-2)%4,dye:dyes[Math.floor((r.id-2)/4)%dyes.length],activity:loc.verb,
        pier:loc.area===2&&site!==anchor[r.id]?index:-1,
        bay:loc.area===4&&site!==anchor[r.id]?index:-1,stall:loc.area===1&&site!==anchor[r.id]?index:-1,pos:[px,y,pz],heading:headingNow,walk:walk&&!yielding&&Math.abs(stride)<1?turn:0});
    }
    return items;
  }
  function focus(t,items,cam,angle,ratio,seconds,chat,clearSight,pointed=0,sight=null){
    const map=cam.view==="above",live=cam.view==="first"||cam.view==="third";
    const left=Math.atan(Math.tan(angle*.5)*ratio);
    let chosen=null,best=Infinity;
    const reachable=[];
    for(const a of items){
      const dx=a.pos[0]-cam.x,dz=a.pos[2]-cam.z;
      const range=Math.hypot(dx,dz);
      // 退開看樣或矮門時，依實際鏡頭算可見範圍，互動及視線仍從角色出發。
      const ex=sight?a.pos[0]-sight.x:dx,ez=sight?a.pos[2]-sight.z:dz;
      a.distance=sight?Math.hypot(ex,ez):range;
      const theta=Math.atan2(dx,-dz)-cam.yaw;
      const offset=Math.abs(Math.atan2(Math.sin(theta),Math.cos(theta)));
      const gaze=sight?Math.atan2(ex,-ez)-cam.yaw:0;
      const inLens=sight?Math.abs(Math.atan2(Math.sin(gaze),Math.cos(gaze))):offset;
      a.visible=map||a.distance>.38&&inLens<left+.51/Math.max(a.distance,.5)+(cam.view==="third"?.55:0);
      if(a.visible&&live&&range>.38&&range<=5.64&&offset<Math.min(.72,left+.01)&&Math.abs(cam.pitch)<.72){
        const score=range+offset*4.8-(a.id===chat?12:a.id<=5&&range<4.94?1.68:0);
        if(clearSight(a.pos)){
          reachable.push(a.id);
          if(score<best){chosen=a;best=score}
        }
      }
    }
    if(pointed&&reachable.includes(pointed))chosen=items.find(r=>r.id===pointed);
    const groups=T.lod(t,items,chat||chosen?.id);
    const walkers=[];
    const animate=(a,near)=>{
      const t=seconds+a.id*.82,secret=chat===a.id;
      const angle=Math.atan2(cam.x-a.pos[0],cam.z-a.pos[2])-a.heading;
      const watch=Math.atan2(Math.sin(angle),Math.cos(angle));
      const range=sight?Math.hypot(cam.x-a.pos[0],cam.z-a.pos[2]):a.distance;
      const follows=!a.pushing&&near&&live&&(secret||range<2.3&&!chat||a===chosen&&range<2.6&&!chat);
      const gaze=follows?clamp(watch,-.69,.69):.11*Math.sin(t);
      const work=(!a.walk&&(a.activity===2||a.activity===6))?.43+.13*Math.cos(t*1.702):0;
      const breath=.017*Math.sin(t*2.286);
      const swing=secret?0:.46*Math.sin(t*7.5)*a.walk;
      const wave=secret?.843+.107*Math.sin(t*4.12):work;
      const nod=secret?.053*Math.cos(t*4.32):follows?-.051:.046*Math.cos(t);
      a.near=near;
      a.posture=[a.heading+(follows&&!a.sitting?(watch-gaze)*clamp((5.6-range)/2,0,1):0),swing,breath,wave];
      const lookingDown=a.sitting&&a.activity===6&&!secret;
      a.glance=[Math.sin(t*1.915)>.995?.11:1,lookingDown?.173+nod*.54:nod,lookingDown?0:gaze,[.967,1.054,.994,1.036][a.style]];
      walkers.push(a);
    };
    for(const a of groups.near)animate(a,true);
    for(const a of groups.mid)animate(a,false);
    return {walkers,chosen,groups,reachable};
  }
  function clear(x,z,others,oldX,oldZ,radius=.51){
    for(const a of others){
      const d=(a.pos[0]-x)**2+(a.pos[2]-z)**2;
      if(d<radius**2&&d<(a.pos[0]-oldX)**2+(a.pos[2]-oldZ)**2)return false;
    }
    return true;
  }
  // 環繞交談者尋找沒有遮臉的鏡位，門框、攤位、其他居民都保留。鏡位只在交談開始時計算。
  function lens(actor,others,cam,portrait,walkable){
    const [cx,cy,cz]=actor.pos,front=Math.atan2(cam.x-cx,cam.z-cz);
    const ideal=portrait?2.6:2.16;
    let best=null;
    for(const d of [ideal,1.82,1.49,1.221,.944,.728]){
      for(const bend of [0,.225,-.225,.45,-.45,.675,-.675,.9,-.9,1.125,-1.125,1.35,-1.35]){
        const cost=(ideal-d)*.57+Math.abs(bend);
        if(best&&best.cost<=cost)continue;
        const yaw=front+bend,dx=Math.sin(yaw),dz=Math.cos(yaw);
        let blocked=false;
        for(const b of others){
          if(b.id===actor.id)continue;
          const x=b.pos[0]-cx,z=b.pos[2]-cz,t=x*dx+z*dz;
          if(t>0&&t<d+.42&&Math.abs(x*dz-z*dx)<.595){blocked=true;break}
        }
        if(blocked)continue;
        for(let t=d;t>0;t-=.078){
          if(!walkable(cx+t*dx,cz+t*dz,0)){blocked=true;break}
        }
        if(!blocked)best={cost,d,dx,dz};
      }
    }
    return best||{d:Math.min(.665,Math.hypot(cam.x-cx,cam.z-cz)),dx:Math.sin(front),dz:Math.cos(front)};
  }
  return {actors,focus,clear,lens};
})();
