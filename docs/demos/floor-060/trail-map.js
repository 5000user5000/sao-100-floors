"use strict";
// 主線沿用讀本的選項與個人進度。這裡只處理地點、腳下高度、視距、指引與可走路線。
const TrailRoute=(()=>{
  const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const heading=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
  // x 為東、-z 為北。站位和注視物分開，操作者不用走進桌子或車輪。
  function site(id,name,x,z,focus,choices,radius=1.22){
    return {id,name,x,z,focus,choices,radius};
  }
  const oldBlocks=[
    [-1.38,.83,4.93,6.92],             // 搬窗車
    [1.44,2.21,5.19,5.91],             // 車伕
    [-8.48,-4.529,-1.02,.556],         // 三疊門檻及榫框
    [-4.247,-2.516,-.813,.124],        // 攤開的圖冊
    [.227,3.166,-2.28,-1.046],         // 東邊車隊
    [-9.939,-9.223,-9.996,-9.153],     // 界樁
    [-8.739,-6.513,-11.18,-9.672],     // 圖架
    [-9.19,-6.49,3.783,5.265],         // 木料堆
    [3.33,4.63,1.78,4.09],             // 吊秤
    [-5.91,-4.888,7.571,8.279],[4.845,5.928,7.571,8.279]
  ];
  function oldFloor(x,z){
    if(z>=-3.1)return 0;
    return Math.min(1.68,(-3.1-z)*.4);
  }
  function oldPass(x,z){
    const lane=x>=-10.612&&x<=5.987&&z>=-2.583&&z<=12.92;
    const stair=x>=-9.899&&x<=-7.607&&z>=-7.57&&z<=-2.577;
    const top=x>=-11.337&&x<=-6.464&&z>=-11.62&&z<=-7.387;
    return (lane||stair||top)&&!oldBlocks.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d);
  }
  function oldTargets(s){
    if(s.at==="plaza")return [
      site("cart","搬窗的車",-.393,8.976,[-.01,1.06,6.129],[0,1],1.656)
    ];
    if(s.at==="street"){
      const names=["杉木門檻","舊木門檻","青石門檻"];
      const marks=[];
      for(let i=0;i<3;i++)if(!(s.marks&(1<<i))){
        marks.push(site("trace"+i,names[i],-5.28-i*1.214,2.234,[-5.975-i*.517,.678-i*.131,.027+i*.198],[marks.length],.784));
      }
      return marks.length?marks:[site("folio","租地圖冊",-3.36,1.298,[-3.36,1.076,-.369],[0])];
    }
    if(s.at==="atlas")return [
      site("stairs","西北石階",-8.652,-2.106,[-8.637,1.718,-7.627],[1],1.094),
      site("tracks","東邊車轍",1.479,.579,[1.671,1.26,-1.494],[0])
    ];
    if(s.at==="hill")return [site("lamp","鎮徽界樁",-9.298,-7.649,[-9.529,2.812,-9.449],[0],.932)];
    if(s.at==="reply")return [site("reply","初張草圖",-7.659,-8.211,[-7.553,2.876,-10.32],[0],1)];
    return [];
  }
  const old={
    id:"old",name:"西北舊街",pass:oldPass,floor:oldFloor,targets:oldTargets,
    bounds:[-12,7,-12,14],
    start:s=>s.at==="plaza"?[0,12.16]:s.at==="street"?[-2.206,6.124]:s.at==="atlas"?[-3.369,1.316]:[-8.648,-2.904],
    roads:[[[.1,12.88],[.1,8.36],[-2.635,7.112],[-3.875,2.117],[-8.685,1.65],[-8.685,-8.658]],[[1.427,.449],[-3.875,2.117]]]
  };
  // 商路見聞可跳過。卸料只問一次，車軸與熱茶不變成通行條件。
  const stop=(id,name,x,z,focus,choices,action,dialog=false,r=1.036)=>
    ({...site(id,name,x,z,focus,choices,r),action,dialog});
  const outside=(list,x,z)=>!list.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d);
  const yardBarriers=[
    [-1.57,1.57,-.928,1.56],[1.68,2.58,-.43,.62],
    [-5.18,-2.733,-.91,1.857],[2.76,5.18,-.91,1.857],
    [-6.732,-5.248,3.183,6.241],[5.218,6.752,3.183,6.241],
    [-4.94,-4.186,6.485,7.199],[4.186,4.94,6.485,7.199]
  ];
  const depot={
    id:"depot",name:"東倉",floor:()=>0,bounds:[-7.6,7.6,-1.5,10.27],
    pass:(x,z)=>x>=-6.725&&x<=6.725&&z>=-.704&&z<=9.886&&outside(yardBarriers,x,z),
    start:()=>[0,8.28],roads:[[[-4,3.138],[0,3.138],[4,3.138]],[[0,1.885],[0,9.2]]],
    targets:s=>s.at!=="yard"?[]:[
      stop("timber","雲帆車隊",0,3.741,[.35,1.348,.29],[0],"和車伕商量",true),
      stop("ledger","西邊的帳冊",-3.96,3.004,[-3.96,1.069,1.124],[1],s.ledger?"再看備軸":"翻看 049 帳冊"),
      stop("tea","東邊的茶攤",3.96,3.004,[3.96,1.123,1.124],[2],s.route?"再問車伕":"回想 055 商路")
    ]
  };
  // 工地與成屋用同一對地基。站在街邊可規劃兩扇門，拿到公庫鑰匙也不能越過家門。
  const yardLots=[
    [-10.74,-3.115,-7,4.448],[-6.29,-3.852,3.83,5.121],
    [-3.405,-2.509,2.359,3.205],[-2.5,2.49,-7,1.09],[2.104,3.797,-7,2.808],
    [3.983,6.642,-7,2.579],[6.706,10.862,-7,1.445],
    [3.094,3.867,4.863,5.62],[8.548,9.326,4.863,5.62],
    [.84,1.863,1.09,1.923],[2.735,3.662,2.79,3.503],[6.554,7.463,1.445,2.673]
  ];
  function buildTargets(s){
    switch(s.at){
      case "frame":return [stop("threshold","兩副屋架",-3.356,8.728,[-2.763,1.827,1],[0,1],"試排兩扇門",true,1.283)];
      case "plan":return [stop("chalk","墨斗與木料",5.289,4.37,[5.186,1.173,1.829],[0,1],"決定工坊位置",true)];
      case "key":return [stop("keys","公用備料間",.021,3.711,[.021,1.547,.534],[0,1],"交出第二把鑰匙",true)];
      case "rota":return [stop("rota","賣茶的鄰居",2.161,4.663,[3.228,1.527,3.152],[0],"問她能不能接班",true,.779)];
      case "north":return [stop("sent","北行車隊",8.53,4.198,[8.531,1.46,.371],[0],s.shop==="fixed"?"帶上預製板":"推篷車上路",true)];
      default:return [];
    }
  }
  const builders={
    id:"builders",name:"背風坪",floor:()=>0,bounds:[-11,11,-5.9,10.19],
    pass:(x,z)=>x>=-10.612&&x<=10.738&&z>=1.126&&z<=9.103&&outside(yardLots,x,z),
    start:s=>s.at==="frame"?[-8.601,8.42]:s.at==="plan"?[-3.356,8.728]:
      s.at==="key"?[5.289,4.37]:s.at==="rota"?[.021,3.711]:[1.879,6.48],
    roads:[[[-10.45,6.96],[10.526,6.96]],[[-4.931,5.274],[-4.931,6.96]],[[0,1.244],[0,6.96]],[[5.24,2.976],[5.24,6.96]],[[8.13,2.27],[8.13,6.96]]],
    targets:buildTargets
  };
  // 棧道地面隨已修段數延伸。未鋪的跨距只有遠景，禁止步行或由鏡頭存點跨越。
  const span=3.12,apron=2.21,frontier=n=>apron-span*n;
  const slope=(x,z)=>limit(apron-z,0,3*span)*.157;
  const landingObstacles=[
    [-5.63,-2.447,2.116,3.899],[2.447,5.63,2.116,3.899],
    [-6.752,-5.24,6.17,9.113],[5.162,6.74,6.02,9.402],
    [-3.815,-2.792,8.665,10.937],[2.792,3.815,8.665,10.937]
  ];
  const decision=(name,z,focus)=>({...site("choice",name,0,z,focus,[],.21),fork:true,action:name});
  function delivery(s){
    const plan=crossingInfo(s),n=s.bridge;
    if(s.at==="supply"&&!plan.lost){
      const stations=[decision("選補給臺",6.225,[s.shadow?1.584:-1.584,1.887,-1.382])];
      for(const i of [0,1]){
        const x=i?4.051:-4.051,shading=i===s.shadow;
        stations.push(stop(i?"east":"west",plan.names[i]+(shading?" · 翼影":""),x,5.82,
          [x,shading?2.183:1.653,2.748],[i],"送往"+plan.names[i]+(shading?" · 翼影":""),false,.954));
      }
      if(plan.relay||plan.fast)stations.push(stop("cooperate",plan.relay?"街坊小徑":"公會早班",
        -4.111,7.638,[-5.962,1.313,7.652],[2],plan.relay?"請街坊接力":"趕公會早班"));
      return stations;
    }
    if(s.at==="supply"||s.at==="repair"&&!plan.fixed&&!s.cut){
      const lost=s.at==="supply";
      return [stop(lost?"store":"saw",lost?"備用木料":"隨車墨斗",4,7.749,
        [5.837,1.004,7.707],[0],lost?"徒步補運":"就地裁料",false,.88)];
    }
    if(s.at==="repair"){
      const z=frontier(n);
      return [stop("deck"+n,"第"+(n+1)+"段缺口",0,z+1.116,[0,slope(0,z)+.284,z-.919],[0],plan.fixed?"鋪上預製板":"接好橋板",false,.881)];
    }
    if(s.at==="climb"||s.at==="retry")return [stop("tower","塔門",0,frontier(3)+.889,[0,3.539,-10.312],[0],
       s.at==="retry"?"重新登塔":"登塔迎戰",true,.926)];
    return [];
  }
  function bridge(s){
    const n=s.bridge;
    return {
      id:"bridge",name:"北塔棧道",floor:slope,bounds:[-7.57,7.57,-9.03,11.5],
      pass:(x,z)=>((Math.abs(x)<=6.456&&z>=apron+.282&&z<=10.534&&outside(landingObstacles,x,z))||
         (Math.abs(x)<=1.152&&z>=frontier(n)+.305&&z<=apron+.523)),
      start:()=>s.at==="repair"?[0,5.126]:[0,9.059],
      roads:[[[-5.48,7.65],[5.428,7.65]],[[-4.051,3.948],[-4.051,7.65]],[[4.051,3.948],[4.051,7.65]],
        [[0,10.026],[0,frontier(n)+.336]]],targets:delivery
    };
  }
  const rise=(x,z)=>limit(3.244-z,0,3.994)*.346;
  const ramparts=[[-2.997,-1.421,-.917,3.392],[1.421,2.997,-.917,3.392],[1.042,3.175,-4.728,-3.19]];
  function challenge(s){
    if(s.at==="won")return [stop("bells","鐘下的備件",1.765,-.937,[1.607,3.287,-4.999],[0],"把備件交給車伕",true,.737)];
    if(s.at!=="boss")return [];
    const late=s.beat>0,together=s.beat===2;
    const watch=together?[.264,3.016,-5.853]:[s.shadow?2.756:-2.756,late?3.511:2.836,late?-4.913:.516];
    const stations=[decision(together?"選擇會合處":"看翼影，選站位",late?-1.222:5.217,watch)];
    for(const i of [0,1]){
      const d=i?1:-1,side=i?"東":"西";
      stations.push(stop(i?"leeEast":"leeWest",side+(late?"側高臺":"側風屏"),d*4.197,late?-2.186:4.984,
          watch,[i],late?"移到"+side+"臺":"退到"+side+"側",false,1.059));
    }
    stations.push(stop("rally",together?"同伴身旁":"塔心",together?.239:0,together?-1.552:1.291,
        watch,[2],"合力反擊",false,.978));
    return stations;
  }
  const crown={
    id:"crown",name:"北塔鐘臺",floor:rise,bounds:[-7.31,7.31,-8.213,8.247],
    pass:(x,z)=>Math.abs(x)<(z>-.94&&z<3.39?5.396:5.955)&&z>=-5.888&&z<=7.239&&outside(ramparts,x,z),
    start:s=>s.at==="won"?[.239,-1.552]:s.beat===0?[0,6.322]:s.beat===1?[-4.197,4.984]:[4.197,-2.186],
    roads:[[[-4.197,-3.936],[-4.197,4.984],[4.197,4.984],[4.197,-3.936]],[[0,-5.428],[0,7.188]],[[-4.197,-2.186],[4.197,-2.186]]],
    targets:challenge
  };
  function returnTargets(s){
    if(s.at==="window")return [stop("glass","原來的藍窗",-7.217,6.859,[-7.272,1.691,3.311],[0,1],"安窗或翻貨籤",true,1.015)];
    if(s.at==="signal")return [stop("answer","街對面",-7.241,8.913,[-7.331,1.972,2.753],[0],"舉燈　"+(s.light+1)+" / 2",false,.584)];
    if(s.at==="end")return [stop("mint","薄荷窗台",-7.531,6.246,[-7.531,1.424,2.95],[0,1],"聽她說完",true,.994)];
    return [];
  }
  const doorstep={...builders,id:"doorstep",name:"背風坪新街",targets:returnTargets,
    start:s=>s.at==="window"?[-2.33,8.677]:s.at==="signal"?[-7.217,6.859]:[-7.241,8.913]};
  function region(s){
    if(oldTargets(s).length)return old;
    if(s.at==="yard")return depot;
    if(buildTargets(s).length)return builders;
    if(["supply","repair","climb","retry"].includes(s.at))return bridge(s);
    if(s.at==="boss"||s.at==="won")return crown;
    return returnTargets(s).length?doorstep:null;
  }
  function clear(area,a,b){
    const steps=Math.max(1,Math.ceil(distance(a,b)/.084));
    for(let i=1;i<=steps;i++){
      const t=i/steps;
      if(!area.pass(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;
    }
    return true;
  }
  function allowed(area,cam,goal){
    return !!goal&&distance(cam,goal)<=goal.radius&&clear(area,cam,goal);
  }
  function look(area,cam,goal){
    const [x,y,z]=goal.focus;
    const dist=Math.max(.38,Math.hypot(x-cam.x,z-cam.z));
    return {yaw:heading(cam,{x,z}),pitch:limit(Math.atan2(y-1.51-area.floor(cam.x,cam.z),dist),-1.082,.449)};
  }
  function origin(area,s){
    const [x,z]=area.start(s),p={x,z,view:"first",yaw:0,pitch:0};
    return {...p,...look(area,p,area.targets(s)[0])};
  }
  // 每次只算到選定的一站。等距格網四鄰尋路，移除能直達的拐點。最後一段也做穿牆檢查。
  function path(area,start,end){
    if(!area.pass(start.x,start.z)||!area.pass(end.x,end.z))return [];
    if(clear(area,start,end))return [{x:end.x,z:end.z}];
    const directions=[[0,-1],[1,0],[-1,0],[0,1]],unit=.3125;
    const queue=[{x:start.x,z:start.z,i:0,j:0,from:null}],seen=new Set(["0/0"]);
    for(let n=0;n<queue.length&&n<18200;n++){
      const p=queue[n];
      if(distance(p,end)<1.53&&clear(area,p,end)){
        const raw=[{x:end.x,z:end.z}];
        for(let t=p;t;t=t.from)raw.push({x:t.x,z:t.z});
        let j=raw.length-1;
        const out=[];
        while(j){
          let k=0;
          while(k<j&&!clear(area,raw[j],raw[k]))k++;
          if(k===j)return [];
          out.push(raw[k]);j=k;
        }
        return out;
      }
      for(const [dx,dz] of directions){
        const i=p.i+dx,j=p.j+dz,k=i+"/"+j;
        if(seen.has(k))continue;
        const x=start.x+i*unit,z=start.z+j*unit;
        if(!area.pass(x,z)||!clear(area,p,{x,z}))continue;
        seen.add(k);queue.push({x,z,i,j,from:p});
      }
    }
    return [];
  }
  function move(area,cam,dx,dz){
    const n=Math.ceil(Math.hypot(dx,dz)/.067);
    for(let i=0;i<n;i++){
      if(area.pass(cam.x+dx/n,cam.z))cam.x+=dx/n;
      if(area.pass(cam.x,cam.z+dz/n))cam.z+=dz/n;
    }
  }
  // 只有相機紀錄，狀態已換頁就丟棄。不允許由傳入的資料指定互動或加獎。
  const keyFor=(id,mode)=>"demo.trail060."+key+"."+id+"."+mode;
  function camera(area,s,last){
    if(last&&last.region===area.id&&last.at===s.at&&
       ["x","z","yaw","pitch"].every(k=>Number.isFinite(last[k]))&&
       ["first","third","above"].includes(last.view)&&
       Math.abs(last.yaw)<=Math.PI+.001&&Math.abs(last.pitch)<=1.24&&area.pass(last.x,last.z)){
      const {x,z,yaw,pitch,view}=last;
      return {x,z,yaw,pitch,view};
    }
    return origin(area,s);
  }
  return {limit,wrap,distance,heading,site,region,oldBlocks,clear,allowed,look,origin,path,move,camera,keyFor,apron,span,frontier,slope,rise};
})();
