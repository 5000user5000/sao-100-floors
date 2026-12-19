"use strict";
(() => {
  const gl3=TerraceGL, scene=TerraceScene, room=document.createElement("dialog");
  const settings={eye:1.58,speed:3.3,firstAngle:1.08,hours:[6,9,17,19],offset:8,defaultView:"front"};
  const directionNames=["北","東北","東","東南","南","西南","西","西北"];
  const clamp=(v,a,b)=>Math.min(Math.max(v,a),b);
  const session=new Map(),held=WalkInput.create(move);
  const stars=Array.from({length:80},(_,i)=>{
    const x=((i+1)*47.529)%100,y=((i*i+3)*23.131)%55;
    return "radial-gradient(circle at "+x+"% "+y+"%,#fdf8dfbd 0 "+(.36+i%3*.21)+"px,transparent 1.35px)";
  }).join(",");
  const control=(id,text)=>'<button type="button" data-walk="'+id+'">'+text+'</button>';
  const buttons=arr=>arr.map(row=>control(...row)).join("");
  room.id="terrace";room.setAttribute("aria-label","背風坪 3D 試走");
  room.innerHTML=`<div class="air">
    <canvas tabindex="0" aria-label="背風坪，拖移轉向，WASD 步行，方向鍵前進、後退及轉身"></canvas>
    <div class="rain"></div>
    <div id="sills" hidden>${buttons([["blueDoor","藍窗私宅"],["public","公用備料間"],["entry","我的家"],["market","建材行"],["shop","工坊"],["bell","報時塔"]])}</div>
    <output class="townReading" aria-live="off"></output>
    <div class="over"><button class="tag" type="button" data-system aria-label="系統選單" aria-keyshortcuts="P" aria-haspopup="dialog" aria-controls="window"><b>背風坪</b><span id="windRose" aria-hidden="true"></span><small id="era"></small><span class="townCog">系統</span></button>
    <div class="tools">${buttons([["bazaar","市集"],["design","設計"],["time","採光"],["flow","暫停"],["fold","收合"],["close","回故事"]])}</div></div>
    <aside id="drawing" hidden>
      <strong>設計預覽</strong><span id="baseTime"></span>
      <div>${buttons([["season","換季"],["rain","晴雨"],["reset","回到當下"]])}</div>
      <p id="owner"></p>
      <div>${buttons([["draft","加一層"],["cut","剖面"],["accept","確認改建"]])}</div>
      <small id="lot"></small>
      ${control("done","收起圖紙")}
    </aside>
    <p id="walkMessage" role="status"></p>
    <div id="knock" hidden><button type="button" data-walk="latch" aria-keyshortcuts="E" hidden>推開採光院矮門</button><button type="button" data-walk="hello" id="greet" aria-keyshortcuts="E"></button><button type="button" data-walk="another" aria-label="換一位街坊" aria-keyshortcuts="Q">換人</button></div>
    <section id="smallTalk" aria-label="街坊交談" hidden>
      <strong></strong><p aria-live="polite"></p>
      <div>${buttons([["more","再聽一句"],["bye","道別"]])}</div>
    </section>
    <div class="compass">${buttons([["left","左轉"],["up","前進"],["down","後退"],["right","右轉"]])}</div>
    <div class="viewStrip">
    <div class="routes" id="freeViewpoints">${buttons([["front","門廊"],["detail","窗前"],["closeup","斜看"],["corner","街角"],["inside","自宅"],["beacon","舉燈"]])}</div>
    <div class="angles">${buttons([["first","一人稱"],["third","三人稱"],["above","俯瞰"],["quay","河岸"]])}</div>
    </div>
    <button id="quiet" data-walk="quiet" aria-label="隱藏或恢復介面">⛶</button>
  </div>`;
  document.body.append(room);
  const el=sel=>room.querySelector(sel),btn=id=>el('[data-walk="'+id+'"]'),canvas=el("canvas");
  let renderer,s,bookId,base,cam,down,raf=0,clock,lastZone,sceneKey,layoutKey;
  const calm=TownSystem.motion;
  let ticker=0,refresh=0;
  const say=t=>{
    const message=el("#walkMessage");
    if(message.textContent===t)return;
    const parts=t.split("　·　");
    if(parts.length!==2){message.textContent=t;return}
    const join=document.createElement("span");
    join.textContent="　·　";
    message.replaceChildren(parts[0],join,parts[1]);
  };
  const guide=()=>navigator.maxTouchPoints>0?"拖曳環視　·　長按下方按鈕移動":"拖曳轉向　·　WASD 步行　·　方向鍵轉身";
  const presets={
    blueDoor:[-4.98,6.14,0,.014],public:[0,3.7,0,-.031],detail:[-6.624,5.31,-.255,.031],marker:[-2.95,6.02,0,-.16],front:[-5.98,9.42,-.08,.139],closeup:[-.24,9.38,-.658,-.153],
    quay:[3.138,11.718,1.825,-.016],corner:[9.03,8.62,1.282,.271],inside:[7.016,-1.80,-1.934,-.135],
    market:[-14.946,6.68,0,.146],shop:[14.42,4.52,.0,.178],bell:[13.491,3.532,2.13,.444],
    above:[-.32,7.11,0,-.85],entry:[6,6.94,0,0]
  };
  function worldTime(){
    // 離線共同時鐘試排。取相同系統時間，不寫回世界、旅人、地籍或風季。
    const h=(new Date().getUTCHours()+settings.offset)%24;
    const period=settings.hours.findLastIndex(n=>n<=h);
    return period<0?3:period;
  }
  function phase(){
    const p=me(),a=p.s.at;
    if(inTown())return "now";
    if(p.mode==="live"&&["plaza","street","atlas"].includes(a))return "sample";
    return p.mode==="past"?"past":"story";
  }
  function status(){
    const p=me(),a=p.s.at;
    const demo=s.era==="sample",town=s.era==="now";
    s.stage=demo||town?3:["plaza","street","atlas","hill","reply","yard"].includes(a)?0:a==="frame"?1:2;
    s.window=town||demo||["signal","end"].includes(a);
    s.realSignal=!demo&&!town&&(a==="hill"||a==="signal");
    s.flash=town||demo?0:s.realSignal||a==="reply"||a==="end"?p.s.light:0;
    base=town?TerraceLot.inspect(state):null;
    s.house=base?structuredClone(base):{h:1,hue:178,material:0,shape:0};
  }
  function saveCamera(){
    if(!cam)return;
    const data={...cam,deskLit:s.deskLit,levels:s.house.h,court:!!s.court};
    session.set(bookId,data);
    try{sessionStorage.setItem("demo.walk060.v51."+bookId,JSON.stringify(data))}catch{}
  }
  function restoreCamera(){
    let data=session.get(bookId);
    if(!data)try{data=JSON.parse(sessionStorage.getItem("demo.walk060.v51."+bookId))}catch{}
    s.deskLit=data?.deskLit!==false;
    s.court=s.stage===3&&data?.court===true;
    if(!data||!["first","third","above","closeup","room"].includes(data.view)||
      !["x","z","yaw","pitch"].every(k=>Number.isFinite(data[k]))||Math.abs(data.pitch)>1.4||Math.abs(data.yaw)>10000||!canStand(data.x,data.z,Number.isInteger(data.floor)?clamp(data.floor,0,s.house.h-1):0))return false;
    cam={...data,mapYaw:Number.isFinite(data.mapYaw)?data.mapYaw:0,floor:Number.isInteger(data.floor)?clamp(data.floor,0,s.house.h-1):0};
    if(!insideHome())cam.floor=0;
    else if(data.levels>s.house.h||data.floor>=s.house.h)settleOnLanding(data.floor);
    return true;
  }
  function walkTo(place){
    // 直式從同一條街稍退半步。工坊由水池西側斜進，保留圖桌和木輪兩端。
    const upright=canvas.clientWidth/canvas.clientHeight<.80;
    const narrow={market:[-15.22,7.54,0,.097],shop:[12.46,6.20,.351,.128],quay:[3.625,10.639,2.079,-.086]};
    const wideQuay=place==="quay"&&canvas.clientWidth/canvas.clientHeight>1.84;
    const [x,z,yaw,pitch]=wideQuay?[3.091,11.693,1.984,-.123]:place==="corner"&&s.stage!==3?[-2.62,7.55,1.205,-.045]:upright&&narrow[place]||presets[place];
    cam={x,z,yaw,pitch,mapYaw:0,floor:0,view:place==="inside"?"room":place==="closeup"?"closeup":place==="above"?"above":"first"};

    if(place==="closeup"&&s.goods?.bench==="tree")cam.z=8.645;
    lastZone="";saveCamera();
  }
  // 建物界線含實體工作台，北巷可由兩側通行。人物半徑另計。
  const barriers=[
    [18.50,22.50,4.50,8.90],[11.2,17.6,-4.8,-1.1],[11.2,13.61,-1.1,2.50],[15.25,17.6,-1.1,2.50],
    [-15.542,-14.902,.264,1.172],[-19.43,-11.09,-4.78,.24],[-19.36,-16.62,1.44,2.67],[-13.9,-11.14,1.44,2.67],[-20.87,-18.08,4.24,8.81],
    [-21,-2.08,-12.78,-7.03],[2.10,22.5,-12.78,-7.03],
    [-8.94,-7.98,-4.91,-2.77],[-2.99,-2.67,-3.74,-3.46],[3.18,3.45,-4.35,-4.05],
    [-2.07,2.07,-5.25,-5.04],[-2.12,-.98,.0,.54],[.98,2.12,.0,.54]
  ];
  const privateFootprint=(x,z)=>x> -9.57&&x< -3.42&&z> -2.79&&z<2.94;
  const porch=(x,z)=>x> -9.57&&x< -3.42&&z>=2.94&&z<5.30;
  function canStand(x,z,floor=cam?.floor||0){
    if(s.goods&&(StreetFittings.block(s.goods,x,z)||StreetFittings.inCart(s.cart,x,z)))return false;
    if(z>9.47){
      if(s.stage===3&&x>-7.67&&x< -4.33&&z<11.204)return true;
      // 只從兩根繫纜柱之間走進碼頭。右側保留機具的行程，左側有護欄。
      if(s.stage!==3||z>13.68||x<3.051||x>7.876)return false;
      if(z<10.43&&(x<6.334||x>7.667))return false;
      if(z>12.95&&x<3.54)return false;
      if(x>7.738&&Math.abs(z-12.437)<.498)return false;
      return true;
    }
    if(s.stage===3){
      if((Math.abs(z-3.322)<.244&&Math.abs(Math.abs(x+10.264)-.874)<.248)||(Math.abs(z-4.243)<.244&&Math.abs(Math.abs(x-10.195)-.874)<.248))return false;
      if(x< -19.43||x>21.89||z< -17.926)return false;
      if(z< -14.427&&(!s.court||((s.aperture??1)<1&&Math.abs(x)+.197>window.courtTravel(s.aperture))))return false;
      if(z< -14.401&&Math.abs(x)>1.042)return false;
      if(z< -12.46&&Math.abs(x)>1.894)return false;
      if(z> -5.167&&z<.114&&x>17.8){
        if(z< -2.615&&(x<19.074||x>21.488))return false;
        if(Math.abs(z+.807)<.365&&[18.208,20.556].some(u=>Math.abs(u-x)<.346))return false;
      }
      for(const [a,b] of [[-11.19,-4.421],[11.238,-4.394],[-1.627,-6.743],[1.626,-6.742]])if(Math.hypot(x-a,z-b)<.295)return false;
      if(Math.hypot(x-14.7,z-6.7)<1.86)return false;
      if(z>2.54&&z<3.39&&(Math.abs(x+16.987)<.501||Math.abs(x+13.457)<.501))return false;
      if(z>9.141&&[-12.278,-3.774,.386,1.44,17.344].some(k=>Math.abs(x-k)<.395))return false;
      if(barriers.some(([w,e,n,t])=>x>w-.23&&x<e+.23&&z>n-.23&&z<t+.23))return false;
    }else if(x< -9.88||x>9.83||z< -4.74)return false;
    if(z>4.88&&z<5.57&&[-10.956,-2.18,3.48,8.932].some(a=>Math.abs(x-a)<.3))return false;
    if(Math.hypot(x+9.46,z-4.35)<.51)return false;
    if(Math.abs(x+2.95)<.475&&Math.abs(z-2.78)<.438)return false;
    if(!s.stage)return true;
    if(z<2.73&&z>-.15&&(Math.abs(x+2.81)<.688||Math.abs(x-2.94)<.69))return false;
    if(privateFootprint(x,z))return false;
    if(x< -6&&x> -8.36&&z<4.257&&z>2.57)return false;
    if(z<2.677&&z>1.612&&x> -3.519&&x< -2.538)return false;
    if(z>3.58&&z<4.28&&[-9,-4].some(a=>Math.abs(x-a)<.33))return false;
    if(Math.abs(x)<2.32&&z<.28&&z> -5.48&&(Math.abs(x)>1.025||s.stage===1))return false;
    if(x>3.23&&x<8.77&&Math.abs(z)<2.78){
      if(s.stage!==3)return false;
      if(z>2.19)return Math.abs(x-6)<.505;
      if(!floor){
        // 一樓茶桌、座椅與行李限定於窗側。二樓以上的步行仍按梯井與床側淨寬。
        if(x<6.444&&z< -1.821)return false;
        if(s.house.h===1){
          if(x<6.696&&z<-.37&&z> -1.713)return false;
          if(x>7.347&&z>1.447||x>7.28&&z< -1.805)return false;
        }else if(x<5.81&&z< -1.116)return false;
        if(x<5.37&&z>1.588)return false;
      }
      return x>4.73&&x<8.108&&z> -2.165;
    }
    return true;
  }
  function insideHome(){
    return cam.x>3.5&&cam.x<8.5&&Math.abs(cam.z)<2.49&&s.stage===3;
  }
  function onStair(){
    return insideHome()&&cam.x>7.28&&Math.abs(cam.z)<1.501;
  }
  // 草圖未儲存時，撤回或重開不會把高樓梯井誤當作下方梯段。
  function settleOnLanding(floor){
    if(!insideHome()||floor<s.house.h&&!(onStair()&&floor>=s.house.h-1))return false;
    cam.floor=s.house.h-1;cam.x=6;cam.z=-1.8;saveCamera();
    return true;
  }
  function ground(){
    if(s.stage===3){
      if(cam.z>9.47&&cam.x>0)return .15*clamp((cam.z-9.47)/.784,0,1);
      if(cam.z< -12.647)return .134+.138*clamp(Math.floor((-cam.z-12.647)/.382),0,4);
      if(cam.x< -11.1&&cam.z<2.799&&cam.z>0)return .075;
      if(cam.x>11.24&&cam.x<17.468&&cam.z<2.319&&cam.z> -1.21)return .113;
    }
    if(s.stage>=2&&Math.abs(cam.x)<1.971&&cam.z<0&&cam.z> -5.16)return .075;
    if(insideHome()){
      const level=clamp(cam.floor||0,0,s.house.h-1);
      if(cam.x>7.28&&s.house.h>1&&Math.abs(cam.z)<=1.5)
        return .12+(Math.min(level,s.house.h-2)+clamp((1.5-cam.z)/3,0,1))*3.15;
      return .12+level*3.15;
    }
    if(s.stage>=2&&cam.x< -3.66&&cam.x> -9.32){
      if(cam.z<4.139&&cam.z>2.48)return .399;
      if(Math.abs(cam.x+4.98)<.965&&cam.z>4.13&&cam.z<4.92)return .128*Math.ceil((4.92-cam.z)/.264);
    }
    return 0;
  }
  // 依相同鏡頭投影入口，繞行俯瞰時標記不會留在舊位置。
  function mapTurn(ratio){
    return s.stage===3?(ratio<.82?1.536:-.107):0;
  }
  function entrances(eye,look,angle){
    const diff=(a,b)=>a.map((n,i)=>n-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
    const unit=a=>a.map(v=>v/Math.hypot(...a));
    const n=unit(diff(look,eye)),r=unit([-n[2],0,n[0]]);
    const u=[-r[2]*n[1],r[2]*n[0]-r[0]*n[2],r[0]*n[1]];
    const scale=canvas.clientHeight/2/Math.tan(angle*.5);
    const narrow=canvas.clientWidth<591&&canvas.clientHeight>canvas.clientWidth*1.18;
    const pins=[];
    // 直式把街名移到兩側，用端點標出原投影。旋轉後對齊同一扇門。
    const anchor=(k,hidden,x,y,px,py)=>{
      let line=el("#guide-"+k);
      if(!line&&!hidden){
        line=document.createElement("i");line.id="guide-"+k;line.className="sillTrace";
        line.setAttribute("aria-hidden","true");el("#sills").prepend(line);
      }
      if(!line)return;
      line.hidden=hidden;
      if(hidden)return;
      const dx=px-x,dy=py-y;
      const rule="left:"+x+"px;top:"+y+"px;width:"+Math.hypot(dx,dy)+"px;transform:rotate("+Math.atan2(dy,dx)+"rad)";
      if(line.getAttribute("style")!==rule)line.setAttribute("style",rule);
    };
    for(const [k,x,y,z] of [["blueDoor",-5,2.9,3.7],["entry",6,2.8,2.9],["public",0,2.9,.7],["market",-15.22,3.25,2.74],["shop",14.42,2.85,2.25],["bell",18.82,6.66,6.7]]){
      const b=btn(k);
      b.hidden=s.stage!==3&&!["blueDoor","public"].includes(k);
      if(b.hidden){anchor(k,true);continue}
      const v=diff([x,y,z],eye),d=dot(v,n);
      const left=canvas.clientWidth/2+dot(v,r)*scale/d;
      let top=canvas.clientHeight/2-dot(v,u)*scale/d;
      pins.push({b,k,left,top});
    }
    if(!pins.length)return;
    // 入口在畫面上的實際位置不變，只有文字尋找空位。兩個相鄰標記太近便各移一半。
    const w=canvas.clientWidth,h=canvas.clientHeight,short=h<=495;
    const observing=!!canvas.closest(".townObserve");
    function arrange(group,axis,min,max,stride){
      if(!group.length)return;
      group.sort((a,b)=>a[axis]-b[axis]||a.k.localeCompare(b.k));
      const blocks=[];
      for(let i=0;i<group.length;i++){
        const block={sum:group[i][axis]-stride*i,count:1};
        while(blocks.length&&block.sum/block.count<blocks.at(-1).sum/blocks.at(-1).count){
          const left=blocks.pop();block.sum+=left.sum;block.count+=left.count;
        }
        blocks.push(block);
      }
      let n=0;
      for(const {sum,count} of blocks){
        const origin=clamp(sum/count,min,max-stride*(group.length-1));
        for(let k=0;k<count;k++)group[n].label=origin+stride*n++;
      }
    }
    function place({b,k,left,top},x,y){
      b.style.left=x+"px";b.style.top=y+"px";
      anchor(k,Math.hypot(x-left,y-top)<31,left,top,x,y);
    }
    if(short&&w<510){
      // 在分割畫面替兩行字保留一整排，避開下方方向盤、視角列和觸控提示。
      pins.sort((a,b)=>a.left-b.left||a.top-b.top);
      const y=clamp(h*.392,123,h-174);
      pins.forEach((pin,i)=>place(pin,w*(i+.5)/pins.length,y));
    }else if(narrow||w<620&&!short){
      pins.sort((a,b)=>a.left-b.left||a.top-b.top);
      const split=Math.ceil(pins.length/2);
      const min=observing?158:126,max=Math.max(min+94,h-(w<354?215:195));
      for(let i=0;i<2;i++){
        const group=pins.slice(split*i,split*(i+1));
        arrange(group,"top",min,max,47);
        for(const pin of group)place(pin,i?w-52:52,pin.label);
      }
    }else{
      const stride=short?88:109;
      const minX=short?Math.min(59,w*.097):68;
      const minY=short?(w<590?124:observing?124:105):151,maxY=h-(short?129:161);
      const spread=Math.min(stride,(w-2*minX)/Math.max(1,pins.length-1));
      arrange(pins,"left",minX,w-minX,spread);
      for(const pin of pins){
        // 正面時從屋簷上方指向門，繞到側面則將靠近鏡頭的一半引至街道下方。
        const dy=pin.top-h*.5;
        const shift=dy>(short?38:91)?1:-1;
        const y=clamp(pin.top+shift*(short?60:82),minY,pin.label<166?h-166:maxY);
        place(pin,pin.label,y);
      }
    }
  }
  function clearSight(pos){
    // 眼前的店櫃、牆和私人範圍都不允許隔空交談。
    const dx=pos[0]-cam.x,dz=pos[2]-cam.z;
    const n=Math.ceil(Math.hypot(dx,dz)/.12);
    for(let i=1;i<n;i++)if(!canStand(cam.x+i*dx/n,cam.z+i*dz/n,0))return false;
    return true;
  }
  const setData=(k,v)=>{if(canvas.dataset[k]!==String(v))canvas.dataset[k]=v};
  function nearLatch(){
    return s.stage===3&&!s.court&&!s.openingGate&&!s.chat&&!s.cut&&!s.inspectDraft&&
      ["first","third"].includes(cam.view)&&cam.z< -12.183&&Math.abs(cam.x)<1.56;
  }
  function visibleNeighbors(angle,ratio,observer=cam,sight=null){
    let selected=null,list=[],groups=null;
    s.bodies=[];
    if(s.stage===3&&s.town&&!s.cut&&!s.inspectDraft&&cam.view!=="room"&&!insideHome()){
      const frozen=s.chat?s.speakingAt:s.seconds;
      const people=Neighbors.actors(s.town,s.period,frozen,cam);
      if(s.goods)StreetFittings.cast(s.town,people,s.goods,s.cart,s.rolling);
      s.bodies=people;
      const frame=Neighbors.focus(s.town,people,observer,angle,ratio,s.seconds,s.chat,clearSight,s.pointed,sight);
      s.reachable=frame.reachable;
      if(!s.reachable.includes(s.pointed))s.pointed=0;
      list=frame.walkers;selected=frame.chosen;groups=frame.groups;
    }
    const gate=nearLatch();
    if(s.openingGate)selected=null;
    s.nearest=gate?0:selected?.id||0;
    const button=btn("hello");
    const enabled=!!selected&&!s.chat&&!gate;
    if(btn("latch").hidden===gate)btn("latch").hidden=!gate;
    if(button.hidden===enabled)button.hidden=!enabled;
    setData("courtyard",s.openingGate?"opening":s.court?"open":"shut");
    const panel=el("#knock");
    const canRead=readingSeat.show((s.era==="sample"||s.era==="now")&&!s.draft&&!s.cut&&!s.inspectDraft&&
      insideHome()&&!cam.floor&&!onStair()&&cam.z<1.508&&
      (cam.x<6.451||cam.z< -1.46&&cam.x<7.239)&&["first","third"].includes(cam.view)&&
      !s.study&&!s.chat&&!journal.active()&&el("#drawing").hidden);
    if(panel.hidden===(enabled||gate||canRead))panel.hidden=!(enabled||gate||canRead);
    const cycle=enabled&&s.reachable.length>1;
    if(btn("another").hidden===cycle)btn("another").hidden=!cycle;
    if(enabled){
      const r=Townfolk.has(s.town,s.nearest);
      const text=(navigator.maxTouchPoints>0?"":"E　")+"問候 "+Townfolk.title(r);
      if(button.textContent!==text)button.textContent=text;
    }
    setData("people",s.town?.here.length||0);
    setData("near",groups?.near.map(p=>p.id).join(",")||"");
    setData("middle",groups?.mid.map(p=>p.id).join(",")||"");
    setData("asleep",groups?.asleep.length??s.town?.here.length??0);
    setData("greeting",s.chat||s.nearest);
    return list;
  }
  function chat(k){
    if(!s.town||s.cut||s.inspectDraft||!el("#drawing").hidden||room.classList.contains("still"))return;
    if(k==="another"&&!s.chat&&s.nearest&&s.reachable.length>1){
      s.pointed=s.reachable[(s.reachable.indexOf(s.nearest)+1)%s.reachable.length];
      view();return;
    }
    if(k==="bye"&&s.chat){
      s.chat=0;el("#smallTalk").hidden=true;
      view();canvas.focus({preventScroll:true});return;
    }
    if(k==="hello"){
      if(!s.nearest||s.chat)return;
      clear();s.chat=s.nearest;s.speakingAt=s.seconds;s.lens=null;
    }
    if(!s.chat||!["hello","more"].includes(k))return;
    const actor=Townfolk.has(s.town,s.chat);
    if(!actor)return;
    const now=s.era==="now",notes=now?(me().neighbors??={}):s.demoNotes;
    const n=notes[s.chat]||0;
    const text=Townfolk.dialogue(actor,n,now?state.world.history:null);
    notes[s.chat]=Math.min(n+1,2);
    if(now){
      // 正式問候要記住對方所屬的名單。只看街道、試擺或收圖時不替舊檔建立名單。
      Townfolk.forWorld(state.world);
      const msg=persist();
      if(msg){exit();render(msg);return}
    }
    el("#smallTalk").hidden=false;
    el("#smallTalk strong").textContent=Townfolk.title(actor)+"　·　"+(now?me().name+"的交談":"沙盤走訪");
    el("#smallTalk p").textContent=text;
    btn("more").hidden=n===2;
    (n===2?btn("bye"):btn("more")).focus({preventScroll:true});
    view();
  }
  let finishFrame=0;
  function watchSurfaces(){
    if(finishFrame||canvas.dataset.surfaces!=="loading"||s.moving||
       s.stage!==3||cam.view==="room"||s.cut||s.inspectDraft||TownSystem.active())return;
    const ticket=s,program=renderer;
    function poll(){
      finishFrame=0;
      if(!room.open||ticket!==s||program!==renderer||!program||s.moving||
         canvas.dataset.surfaces!=="loading"||cam.view==="room"||s.cut||s.inspectDraft||TownSystem.active())return;
      if(program.wallSettled()){view(true);return}
      finishFrame=requestAnimationFrame(poll);
    }
    finishFrame=requestAnimationFrame(poll);
  }
  function view(ambientOnly=false){
    if(!room.open||!renderer)return;
    const {x,z,yaw,pitch,view:mode}=cam,fy=ground(),sin=Math.sin(yaw),cos=Math.cos(yaw);
    const ratio=canvas.clientWidth/canvas.clientHeight;
    let eye=[x,fy+settings.eye,z],look=[x+sin,eye[1]+Math.tan(pitch),z-cos];
    let avatar=null,angle=ratio<.78?1.609:settings.firstAngle;
    if(insideHome())angle=ratio<.78?1.48:1.09;
    else if(s.stage===3&&x>3&&z>5.8)angle=ratio<.78?1.62:1.17;
    if(s.stage===3&&x< -10.05&&z>3){
      const open=clamp((z-3.0)/2.36,0,1)*clamp((-10.05-x)/2.78,0,1);
      angle+=open*(ratio<.78?clamp(2*Math.atan(.847/ratio)-angle,.31,.634):.123);
    }
    // 原先水平移到陶瓦攤時，市集視角會先縮回，交談對象的鞋跟被裁掉。
    // 同一側商店共用視角，離開騎樓或轉向街口再平順鬆開。
    if(mode==="first"&&s.stage===3&&x< -9.76&&z>4.72&&z<9.28&&cos>.42){
      const row=clamp((-9.76-x)/1.17,0,1)*clamp((x+18.69)/1.67,0,1);
      const cross=clamp((z-4.72)/1.49,0,1)*clamp((9.28-z)/1.97,0,1);
      const k=row*cross*clamp((cos-.42)/.51,0,1);
      angle+=Math.max(0,1.255-angle)*k*k*(3-2*k);
    }
    if(s.stage===3&&ratio<.78){
      const shop=clamp((x-10.3)/1.3,0,1)*clamp((18.4-x)/1.56,0,1)*clamp((z-2.3)/2.1,0,1)*clamp((8.35-z)/1.86,0,1);
      const wharf=clamp((z-9.28)/1.211,0,1)*clamp((7.34-x)/1.77,0,1)*clamp(x-1.79,0,1);
      angle+=shop*clamp(2*Math.atan(.822/ratio)-angle,0,.63)+wharf*clamp(2*Math.atan(.608/ratio)-angle,-.179,.46);
    }
    if(mode==="first"&&s.stage===3&&ratio<.78&&z>7.28&&z<10.91&&x< -3.42&&x> -8.6){
      // 門廊兩邊留出柱腳。回頭與行走逐步恢復平常的視野。
      const porch=clamp((cos-.69)/.29,0,1)*clamp(1.68-Math.abs(x+6)*.73,0,1)*clamp((z-7.28)*.63,0,1)*clamp((10.91-z)*.78,0,1);
      angle+=porch*clamp(2*Math.atan(.639/ratio)-angle,0,.385);
    }
    if(s.inspectDraft&&!s.cut){
      eye=[6,2.49,9.37];look=[6,s.house.h*1.53,0];angle=ratio<.7?1.72:1.24;
    }else if(mode==="above"||s.cut){
      const design=s.cut>0,full=!design&&s.stage===3,portrait=ratio<.82;
      const center=design?[6,.12+3.15*(s.cut-1),0]:full?[portrait?-.19:1.32,1.95,portrait?.756:-.57]:[0,0,1.6];
      const turn=(cam.mapYaw||0)+(full?mapTurn(ratio):0);
      let d=design?7.85*Math.max(1,.99/ratio):full?
        Math.max(portrait?33:25.7,(portrait?25.95:35.4)/ratio):21.4*Math.max(1,.99/ratio);
      // 高塔在廣角邊緣容易被放大裁掉。拉遠並縮窄視角，保留可旋轉的入口投影。
      const zoom=full?(portrait?1.65:1.91):1;
      d*=zoom;
      const tilt=full?(portrait?.974:1.057):.46;
      eye=[center[0]-Math.sin(turn)*d*tilt,center[1]+d,center[2]+Math.cos(turn)*d*tilt];look=center;
      angle=design?.879:2*Math.atan(Math.tan(1.105/2)/zoom);
      if(!design)avatar=[x,fy,z];
    }else if(mode==="room"){
      // 從書桌另一側看進去，同時看得到主窗、工作面和前景。畫面寬度隨房間寬深調整。
      if(ratio<.86){
        eye=[10.74,5.16,-2.087];look=[5.642,1.06,.231];
        angle=2*Math.atan(Math.max(.441,1.785/(5.37*ratio)));
      }else{
        const off=5.45;
        eye=[8.55+off,4.971+(off-4)*.50,-1.832];look=[6,1.313,.126];angle=2*Math.atan(Math.max(2.72/(off+1.5),2.69/(off*ratio)));
      }
    }else if(mode==="closeup"){
      eye=[x,3.83,z];
      look=[x+sin,eye[1]+Math.tan(pitch-(ratio<.8?-.011:.062)),z-cos];
      angle=ratio<.8?1.551:1.103;
    }else if(mode==="third"){
      let d=.24;
      for(let i=.3;i<=3.75;i+=.15){
        if(insideHome()&&i>2.13)break;
        if(insideHome()&&s.house.h>1){
          const backX=x-sin*i,backZ=z+cos*i;
          const overStair=backX>7.22&&Math.abs(backZ)<1.55;
          if(onStair()!==overStair||onStair()&&(i>.69||backZ< -1.32||backZ>1.32))break;
        }
        const bx=x-sin*i,bz=z+cos*i;
        if(!Neighbors.clear(bx,bz,s.bodies||[],x,z,.37))break;
        if(!canStand(bx,bz)){
          // 朝河岸站立時可讓相機越過低欄。棧橋門、吊軌、樹和水車仍會擋住鏡頭。
          if(bz<9.46||bx>5.73&&bx<15.4||Math.abs(bx-1.44)<1.19||Math.abs(bx+10)<1.19||z>9.47)break;
        }
        d=i;
      }
      eye=[x-sin*d,fy+1.74+d*.43,z+cos*d];look=[x+sin,fy+1.19+Math.tan(pitch),z-cos];avatar=d<.68?null:[x,fy,z];
    }
    const reading=readingSeat.lens(ratio);
    setData("study",reading?.name||"");
    setData("tableLight",s.deskLit?"on":"off");
    if(reading){({eye,look,angle}=reading);avatar=null}
    const benchView=journal.lens(ratio);
// 正面橫景略留出兩旁人行道。只以玩家所在位置、朝向和平板寬高過渡，不追著人物晃動。
    if(!reading&&!benchView&&s.stage===3&&mode==="first"&&!s.cut&&!s.inspectDraft&&!s.chat&&
       ratio>.98&&cos>.68&&x>-8.89&&x< -3.77&&z>6.61&&z<11.83){
      const rise=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
      const side=rise((x+8.89)*.56)*rise((-3.77-x)*.56);
      const depth=rise((z-6.61)*.46)*rise((11.83-z)*.51);
      const turn=rise((cos-.68)*3.67)*rise((.583-Math.abs(pitch-.094))*2.81);
      const w=side*depth*turn*rise((ratio-.98)*1.93);
      angle+=(.2-.025*rise((ratio-1.63)*2.17))*w;
      look[1]=eye[1]+Math.tan(pitch-(.032-.011*rise((ratio-1.63)*2.17))*w);
    }

    if(benchView){({eye,look,angle}=benchView);avatar=null}
// 棧橋兩側的框線、鞋尖與工作臺。視線只隨玩家的朝向及距離緩入緩出，
    // 不跟人物走，不搬動玩家，不改存檔、互動距離或碰撞。與圖桌和委託取景互斥。
    if(mode==="first"&&s.stage===3&&z>6.32&&z<13.57&&x>2.73&&x<8.65&&!s.chat&&!s.cut&&!s.inspectDraft&&!reading&&!benchView){
      const soft=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
      const wide=soft((ratio-1.57)/.41),short=soft((463-canvas.clientHeight)/171);
      const horizontal=soft((ratio-.78)/.48),portrait=1-soft((ratio-.54)/.28);
      const level=soft((.96-Math.abs(pitch+.04))/.61);
      if(z>9.67&&x<5.72&&sin>.59){
        // 同一處觀景點從窄版轉橫版，或拿著舊存檔由橫轉直，皆能留住前景。
        const axis=soft((sin-.59)/.31)*level;
        const dock=soft((z-9.67)/1.61)*soft((13.57-z)/1.61)*soft((5.72-x)/1.9);
        const amount=axis*dock,k=amount*horizontal;
        // 靠岸觀察位讓封樣落在兩位街坊之間。轉身時平順釋放，不隨木筏晃。
        // 直式由側面退半步。沿橋向右走時，先把鏡頭送回，再接原來的護欄視角。
        const corner=soft((sin-.59)/.248)*level*soft((x-2.779)/.834)*soft((5.14-x)/1.34);
        const inlet=.712*soft((ratio-.73)/.671);
        const first=corner*soft((z-9.675)/.945)*soft((12.391-inlet-z)/(1.769-inlet));
        const crossing=amount*portrait*soft((z-10.626)/1.765);
        const low=short*soft((pitch+.13)/.137);
        angle+=k*(.083+.066*wide+.042*short)+.15*crossing-.024*first;
        const frame=soft((z-9.81)/.73)*soft((13.53-z)/1.68)*soft((5.72-x)/1.875)*axis;
        const near=soft((z-10.802)/.802);
        angle+=frame*Math.max(0,2*Math.atan((.614+.162*near)/ratio)-angle);
        eye[0]-=.24*first;
        eye[2]+=.25*first-.234*crossing;
        // 橫屏站位轉直時原本會裁掉靠左手肘。依站位、橫向視幅及朝向逐步回正。
        const edge=axis*((1+.182*soft((ratio-.5)/.42))*(1-soft((ratio-1.103)/.435)))*near*soft((4.662-x)/1.54)*soft((13.41-z)/1.704);
        const startYaw=yaw-.095*first-.171*edge*soft((-cos-.012)/.575);
        look=[eye[0]+Math.sin(startYaw),eye[1]+Math.tan(pitch-k*(.089-.038*wide+.024*short+.098*low*wide)),eye[2]-Math.cos(startYaw)];
      }
      // 屋前步出後的穿欄口。等進入開放街面才留半步，以免後退時鞋尖和岸緣被按鈕壓住。
      if(z<12.51&&x>5.57&&cos<-.63){
        const along=soft((z-6.32)/2.49)*soft((12.51-z)/2.498);
        const across=soft((x-5.57)/.92)*soft((8.65-x)/1.085);
        const weight=level*along*across*soft((-cos-.63)/.301);
        const slope=soft((z-8.816)/1.194);
        const back=weight*(.474+.493*slope);
        eye[2]-=back;
        angle+=weight*(.179+.054*short+.069*slope+portrait*clamp(2*Math.atan(.727/ratio)-1.62-.179,0,.422));
        look=[x+sin,eye[1]+Math.tan(pitch-weight*(.057+.027*short+.028*slope)),eye[2]-cos];
      }
    }

    // 岔路正前方是育苗與曬紙的穿堂。能看穿落貨架，轉身逐步對回腳下座標。
    if(!benchView&&mode==="first"&&s.stage===3&&!s.chat&&!s.cut&&!s.inspectDraft&&z< -5.01&&cos>.72){
      const sign=x<0?-10.264:10.195;
      const dx=sign-x;
      const across=clamp((1.24-Math.abs(dx))/.55,0,1);
      const facing=clamp((cos-.72)/.26,0,1)*clamp((1.12-Math.abs(pitch))/.62,0,1);
      const align=facing*across;
      const distance=6.89+z;
      const back=align*Math.max(0,(ratio<.8?1.949:1.687)-distance);
      if(back>0){
        eye[0]+=dx*clamp(back,.0,.72);
        eye[2]+=back;
        const ease=clamp(back/.713,0,1);
        const tilt=clamp(pitch-.019,-.039,.124)*ease*ease*(3-2*ease);
        look=[eye[0]+sin,eye[1]+Math.tan(pitch-tilt),eye[2]-cos];
      }
    }
    // 沿著看樣的廊道抬頭看天平，轉身時靠走道留出餘地。混合連續取景，
    // 不改旅人座標、朝向、人物動作、碰撞以及人物與旅人的實際距離。
    if(mode==="first"&&s.stage===3&&!s.chat&&!s.cut&&!s.inspectDraft&&!reading&&!benchView&&
       z>.57&&z<8.16&&x< -11.64&&x> -18.76){
      const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
      const focus=ease((1.08-Math.abs(pitch))/.632);
      const row=ease((3.19-Math.abs(x+15.222))/2.29);
      const aisle=row*focus*ease((z-.57)/.88)*ease((8.16-z)/1.041);
      const front=ease((cos+.139)/1.069),turn=ease((cos+1)/.971);
      const reach=ease((7.67-z)/3.927);
      const thin=1-ease((ratio-.61)/.36),wide=ease((ratio-1.29)/.73);
      const short=ease((509-canvas.clientHeight)/132)*ease((ratio-1.188)/.542);
      const between=ease((2.813-Math.abs(x+15.222))/2.105);
      const close=between*ease((2.49+.756*thin-z)/(1.332+.521*thin));
      const centered=between*(.848+.058*wide);
      const offset=(x+15.222)*centered*reach;
      const siding=3.663+.244*(z-2.52)+.376*ease(sin);
      const straight=5.423-.249*wide+1.046*thin+.269*(z-2.52)-close*(1.561+.759*thin);
      const depth=siding+(straight-siding)*front;
      // 柔和的最大值。接近檯面可再往前看封樣和抽屜，不把視線鎖在原地。
      const push=(depth-z+Math.hypot(depth-z,.363))*.5;
      eye[2]+=push*aisle*turn;
      eye[0]-=offset*aisle*front;
      const edge=ease((3.041-z)/.484);
      eye[1]+=(settings.eye+.075*edge-eye[1])*aisle*turn;
      const incline=.089-.042*thin-.137*short+.026*wide+close*(.233+.017*thin);
      const adjust=(.103*turn+front*(incline-.103))*aisle;
      look=[eye[0]+sin,eye[1]+Math.tan(pitch-adjust),eye[2]-cos];
      const fit=1.545-.554*thin+.105*wide;
      const span=Math.min(2.249,Math.max(1.277+.145*short,2*Math.atan(fit/ratio)));
      const sideSpan=1.334+.037*short+.648*thin;
      const lens=sideSpan+(span-sideSpan)*ease((cos+.133)/1.09);
      angle+=Math.max(0,lens-angle)*aisle*ease((cos+1)/1.423)*(.643+.357*reach);
    }
if(mode==="first"&&s.stage===3&&!s.cut&&!s.chat&&!reading&&!benchView&&!s.inspectDraft&&
       sin<-.18&&x< -13.42&&z>1.12&&z<5.08){
      const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
      const degree=ease((1.027-Math.abs(pitch))/.66);
      const north=ease((-sin-.18)/.789)*degree*ease((cos+.952)/.848);
      const broad=ease((ratio-.678)/.578),strip=ease((ratio-1.59)/.56);
      // 朝西轉身，先沿門面的開敞側退一小步。保留若棠的交談距離與試色所的櫃前空隙。
      const bay=ease((x+16.635)/1.137)*ease((z-1.191)/1.039)*ease((4.569-z)/1.558);
      const clear=ease((z-1.41)/.995)*ease((-x-13.42)/.95);
      const move=clamp((-13.531-eye[0])*.969,0,1.357-.321*strip)*bay*north*clear*broad;
      eye[0]+=move;look[0]+=move;
      // 材料架外側沿石道看樣窗。雙腳不移，轉去看側牆或重新抬頭時逐漸恢復原視線。
      const near=ease((-x-16.68)/2.656);
      const yard=near*ease((z-2.63)/.613)*ease((4.697-z)/.877);
      const windowView=yard*degree*ease((-sin-.223)/.765);
      if(windowView>0){
        const side=windowView*ease((-sin-.636)/.343);
        eye[0]+=(.728+.096*strip)*windowView;
        eye[2]+=(3.493-eye[2])*.868*side;
        const nod=clamp(pitch-.011,-.099,.151);
        look=[eye[0]+sin,eye[1]+Math.tan(pitch-nod*side),eye[2]-cos];
        angle+=Math.max(0,1.391+.067*strip+.546*(1-broad)-angle)*windowView;
      }
    }

    // 接近矮門時把視線留在把手和銅軌上。仍可自由環視。離開不改實際朝向和存檔。
    if(!benchView&&mode==="first"&&!s.chat&&s.stage===3&&z< -12.23&&z> -16.385&&Math.abs(x)<1.91&&cos>.31&&!s.cut&&!s.inspectDraft){
      const align=clamp((cos-.31)/.59,0,1)*clamp(1.55-Math.abs(pitch+.04)*2,0,1);
      const approach=clamp((-12.23-z)/2.22,0,1),release=clamp((z+16.385)/1.94,0,1);
      const weight=approach*release*align;
      eye[2]+=1.43*weight;
      look=[x+sin,eye[1]+Math.tan(pitch-.469*weight),eye[2]-cos];
    }
    // 實際的眼睛有時在腳跟後方。畫面依取景位置保留人物，能否對談仍看腳下。
    const sight=mode==="first"&&!reading&&!benchView&&!s.chat&&(x!==eye[0]||z!==eye[2])?{x:eye[0],z:eye[2]}:null;
    let residents=visibleNeighbors(angle,ratio,benchView?.viewer,sight);
    if(s.chat){
      const active=s.bodies.find(a=>a.id===s.chat);
      if(active){
        const portrait=ratio<.8;
        if(!s.lens||s.lens.portrait!==portrait)
          s.lens={...Neighbors.lens(active,s.bodies,cam,portrait,canStand),portrait};
        const {d,dx,dz}=s.lens,[cx,cy,cz]=active.pos;
        const side=canvas.clientHeight<496&&ratio>1.1?Math.min(.86,ratio*.33,d*.42):0;
        const close=clamp((1.93-d)/1.21,0,1);
        eye=[cx+dx*d,cy+1.472,cz+dz*d];
        look=[cx+dz*side,cy+(portrait?.95:1.025)+.23*close,cz-dx*side];
        angle=clamp(2*Math.atan((portrait?1.57:1.17)*(1-.45*close)/d),.435,1.573);avatar=null;
        // 鏡頭靠近前排後依新距離重新調配名額，讓真正近看的居民都有臉部表情。
        const lensCam={view:"first",x:eye[0],z:eye[2],pitch:0,yaw:Math.atan2(look[0]-eye[0],eye[2]-look[2])};
        const framed=Neighbors.focus(s.town,s.bodies,lensCam,angle,ratio,s.seconds,s.chat,()=>false);
        residents=framed.walkers;
        const face=residents.find(a=>a.id===s.chat);
        if(face)face.posture[0]=Math.atan2(dx,dz)-face.glance[2];
        setData("near",framed.groups.near.map(p=>p.id).join(","));
        setData("middle",framed.groups.mid.map(p=>p.id).join(","));
        setData("asleep",framed.groups.asleep.length);
      }
    }
    const opening=s.openingGate?s.aperture:s.court?1:0;
    setData("gateTravel",(s.openingGate?Math.min(opening,.999):opening).toFixed(3));
    if(!s.moving)for(const person of residents)person.glance[0]=1;
    renderer.render(eye,look,angle,avatar,s.seconds,mode==="room"&&!s.cut&&!s.inspectDraft,residents,opening,s.cart,s.goods,benchView?.shift,s.deskLit,null,s.stage===3&&s.window&&!s.cut&&!s.inspectDraft&&!benchView);
    if(ambientOnly===true)return;
    watchSurfaces();
    canvas.dataset.bearing=[yaw,pitch,cam.mapYaw||0].map(n=>n.toFixed(4)).join(",");
    canvas.dataset.flow=s.moving?"playing":"paused";
    el("#sills").hidden=mode!=="above"||s.cut||s.inspectDraft||s.stage<2||journal.active();
    if(!el("#sills").hidden)entrances(eye,look,angle);
    const zone=insideHome()?"旅人的家":s.stage<2?"背風坪界樁":z< -5.03?"北巷":
      z>9.47?(x<0?"沿河露臺":"運材棧橋"):x< -10.9?"建材行":x>13.47&&z>3.51&&z<3.984?"報時塔":x>10.9&&x<=16.5&&(z<4.81||x<12.73&&z<=6.39)?"工坊":x>16.5?"報時塔":x>10.9?"水池廣場":
      Math.abs(x)<1.14&&z<1.25?"公用備料間":porch(x,z)?"私宅門廊":z<7.1&&z>2.45&&x>3.5&&x<8.6?"自宅門前":"石階街口";
    room.classList.toggle("wet",s.rain&&!s.cut&&(mode==="above"||s.inspectDraft||
      !(insideHome()||zone==="公用備料間"&&z<0||zone==="工坊"&&z<1.85||zone==="建材行"&&z<2.64&&z>0)));
    const streetHint=zone==="北巷"?zone+(Math.abs(x)>2.1?(x>0?"東":"西"):"石階"):zone;
    if((lastZone!==streetHint||mode==="above")&&!(s.openingGate&&mode!=="above"&&z< -12.183)){
      lastZone=mode==="above"?"俯瞰":streetHint;
      say(mode==="above"&&!el("#sills").hidden?"點地標到門前　·　向左或向右拖曳轉向":({"沿河露臺":"背後是藍窗　·　向東沿河走可見運材棧橋","運材棧橋":"木板坡道通往街角　·　東側是吊架和水車","北巷":Math.abs(x)>2.1?(x>0?"← 往西沿雙葉走　·　石階上是採光院":"沿雙葉往東 →　·　石階上是採光院"):"沿石階到採光院　·　兩側街口都能回河岸","建材行":"沿騎樓看樣品　·　右轉沿雙葉道到採光院","工坊":"木輪和工作桌之間　·　工坊入口","報時塔":"沿著河岸往西走　·　回藍窗門前","水池廣場":"東面是報時塔　·　往北進工坊，南側沿河","私宅門廊":"小琉璃的家　·　請留在門外","旅人的家":"我的家　·　圖桌旁的窗，望向備料間","公用備料間":"往採光院請先回街上，沿住宅兩側雙葉道繞行","自宅門前":"我的家　·　沿門洞走入","背風坪界樁":"界樁在左前方　·　看兩下回光"})[zone]||guide());
    }
    canvas.dataset.position=[x.toFixed(2),z.toFixed(2),fy.toFixed(2)].join(",");
    canvas.dataset.zone=zone;canvas.dataset.view=s.cut?"cut":mode;
    const direction=mode==="above"?cam.mapYaw+mapTurn(ratio):yaw;
    const wind=el("#windRose");
    wind.style.setProperty("--turn",(-direction).toFixed(3)+"rad");
    const point=directionNames[(Math.round(direction*4/Math.PI)%8+8)%8];
    if(wind.textContent!==point)wind.textContent=point;
    el(".tag b").textContent=mode==="above"?"背風坪":zone==="石階街口"?"背風坪":zone;
    journal.update();
    atlas.tick(direction);
    TownSystem.observe(room,canvas,zone);
  }
  function labels(){
    const live=s.era==="now",demo=s.era==="sample",period=scene.periods[s.time][0];
    el("#era").textContent=({sample:"沙盤試走",now:"現城",past:"圖冊過往",story:"故事當年"})[s.era]+" · "+(s.preview?"預覽 ":"")+scene.seasons[s.season]+" · "+period+(s.rain?"雨":"晴");
    el("#baseTime").textContent="共用時段　"+scene.periods[worldTime()][0]+"　／　預覽不改時間";
    btn("time").textContent=period+" ↻";
    btn("flow").textContent=s.moving?"暫停":"播放";
    btn("flow").setAttribute("aria-label",s.moving?"暫停環境動態":"播放環境動態");
    btn("quay").textContent=s.returnSpot?"回原位":"河岸";
    btn("quay").hidden=s.stage!==3;
    btn("bazaar").hidden=s.stage!==3;
    btn("close").textContent=mode==="town"?"回建鎮":live?"回現城":"回故事";
    btn("rain").textContent=s.rain?"轉晴":"下雨";
    btn("season").textContent=scene.seasons[s.season]+"季 ↻";
    btn("first").setAttribute("aria-label","第一人稱");btn("third").setAttribute("aria-label","第三人稱");
    btn("detail").disabled=s.stage<2;
    btn("inside").disabled=s.stage!==3;
    btn("inside").textContent=cam.view==="room"?"入屋":"自宅";
    btn("beacon").disabled=!s.realSignal&&!demo&&!live;
    btn("beacon").textContent="舉燈 "+s.flash+" / 2";
    el("#owner").textContent=s.stage===3?(live?me().name+"的家":"沙盤住宅")+"　"+s.house.h+" 層"+(s.draft?" · 草圖":""):"當年街景　／　不可改建";
    btn("draft").disabled=s.stage!==3||!s.draft&&s.house.h>=City.PLAN.zones[0].limit;
    btn("draft").textContent=s.draft?"撤回草圖":"加一層";
    btn("cut").disabled=s.stage!==3;btn("cut").textContent=s.cut?"剖面 "+s.cut+" 樓":"樓層剖面";
    btn("accept").hidden=!live;btn("accept").disabled=!s.draft||blocked;
    el("#lot").textContent=demo?"只看樣屋，不寫進故事。":live?"木料 "+me().wood+"　"+(s.draft?"改建需 "+s.house.h+" 木，確認才扣料。":"預覽不扣料。"):"離開圖紙後回到當時光線。";
    for(const k of ["first","third","above"])btn(k).setAttribute("aria-pressed",(!s.cut&&cam.view===k)||s.cut&&k==="above"?"true":"false");
    Object.assign(canvas.dataset,{draft:!!s.draft,stage:s.stage,levels:s.stage===3?s.house.h:0,era:s.era,light:s.time,season:s.season,cut:s.cut});
  }
  function bake(){
    const layout=JSON.stringify([s.stage,s.window,s.season,s.cut,s.house,s.goods]);
    const next=JSON.stringify([layout,s.time,s.rain,s.flash,!!s.court]);
    if(sceneKey===next){labels();view();return}
    const env=scene.light(s),geo=layoutKey===layout?null:gl3.geometry();
    const sky=s.rain?"":s.time===3?stars+",":"radial-gradient(ellipse at 21% 18%,#ffffe684,transparent 29%),radial-gradient(ellipse 32% 5% at 80% 10%,#fffce76e,transparent),";
    canvas.style.background=sky+"linear-gradient("+env.top+","+env.sky+" 53%, "+env.sky+")";
    room.classList.toggle("wet",s.rain);if(geo)scene.street(geo,env,s);
    renderer??=gl3.renderer(canvas);
    renderer.bake(geo,env);layoutKey=layout;sceneKey=next;labels();view();
  }
  function clear(){
    held.clear();padHold.clear();inputClocks.clear();cancelAnimationFrame(raf);raf=0;down=null;saveCamera();
  }
  let slideFrame=0;
  function drawSlidingDoor(){
    cancelAnimationFrame(slideFrame);
    const opened=performance.now();
    s.openingGate=true;
    say("矮門開啟中，請稍候。");
    const tickDoor=t=>{
      if(!room.open||!s.openingGate)return;
      const u=calm.matches?1:clamp((t-opened)/440,0,1);
      s.aperture=u*u*(3-2*u);
      if(u===1){
        s.court=true;s.openingGate=false;slideFrame=0;
        saveCamera();
      }
      view();
      if(u<1)slideFrame=requestAnimationFrame(tickDoor);
      else if(cam.z< -12.183&&Math.abs(cam.x)<1.56&&!s.cut&&!s.chat&&["first","third"].includes(cam.view))
        say("矮門已開。沿石板走，盡頭是育苗臺。");
    };
    tickDoor(opened);
  }
  function releaseStreet(){
    renderer=null;sceneKey=layoutKey=null;
    gl3.forget(canvas);
  }
  function exit(){
    cancelAnimationFrame(finishFrame);finishFrame=0;
    atlas.reset();
    readingSeat.leave(false);
    journal.suspend(true);
    cancelAnimationFrame(slideFrame);slideFrame=0;
    clear();clearInterval(clock);cancelAnimationFrame(ticker);ticker=0;
    room.close();releaseStreet();TownSystem.release();document.documentElement.classList.remove("walking");
  }
  // 環境時間只推動風、水與運材，與共用時鐘及世界進度分離。
  function riverTick(t){
    if(!room.open||!s.moving)return;
    if(!document.hidden&&!TownSystem.active()&&t>refresh){
      s.seconds+=Math.min(.1,Math.max(0,t-refresh)/1000);
      refresh=t;
      if(!held.size&&!s.cut&&!journal.locked())view(true);
    }
    ticker=requestAnimationFrame(riverTick);
  }
  function waterMotion(on){
    s.moving=on;cancelAnimationFrame(ticker);refresh=performance.now();
    if(on)ticker=requestAnimationFrame(riverTick);
    journal.motion();
    labels();view();
  }
  calm.addEventListener("change",e=>{if(room.open)waterMotion(!e.matches)});
  function foldStops(folded){
    const b=btn("fold");
    if(folded&&el(".routes").contains(document.activeElement))b.focus({preventScroll:true});
    b.textContent=folded?"展開":"收合";
    b.setAttribute("aria-expanded",String(!folded));
    b.setAttribute("aria-controls","freeViewpoints");
    b.setAttribute("aria-label",b.textContent+"六個快捷地點");
    b.setAttribute("aria-keyshortcuts","M");
    room.classList.toggle("folded",folded);
  }
  function open(){
    if(room.open)return;
    foldStops(false);
    s={era:phase(),who:state.id,seconds:0,moving:!calm.matches,season:0,rain:false,time:worldTime(),preview:false,cut:0,selected:1,draft:false};
    if(s.era==="sample"){s.time=1;s.preview=true}
    status();
    s.goods=s.era==="now"?StreetFittings.works(state,""):null;
    bookId=key+"."+s.who+"."+s.era;lastZone="";
    // 只看街道不新建共用名單。舊檔第一次收圖時，也只寫入這次的街坊委託。
    s.town=s.era==="now"?Townfolk.forWorld(structuredClone(state.world)):s.era==="sample"?Townfolk.create():null;
    s.period=s.era==="sample"?1:worldTime();
    s.chat=0;s.demoNotes={};el("#smallTalk").hidden=true;
    if(!restoreCamera())walkTo(s.stage===0?"marker":settings.defaultView);
    el("#quiet").setAttribute("aria-pressed","false");
    el("#drawing").hidden=true;room.classList.remove("still");
    room.showModal();document.documentElement.classList.add("walking");
    try{
      if(!renderer)gl3.warm(canvas);
      journal.start();
      bake();canvas.focus({preventScroll:true});
      refresh=performance.now();if(s.moving)ticker=requestAnimationFrame(riverTick);
      clock=setInterval(()=>{
        if(s.chat||TownSystem.active())return;
        const before=s.period;
        if(s.era!=="sample")s.period=worldTime();
        if(!s.preview&&worldTime()!==s.time){s.time=worldTime();bake()}
        else if(before!==s.period)view();
      },15000);
    }catch(e){
      exit();
      const unavailable=e?.message==="WebGL 2";
      if(unavailable)console.warn(e);else console.error("060 背風坪畫面未能建立",e);
      const message=unavailable?"這裡需要 WebGL 2。":"街景沒有載好。可先回讀本，重新開啟後再試。";
      openSheet("背風坪試走暫停",message+"原本的故事、圖冊與城鎮仍可使用。");
    }
  }
  function confirmBuild(){
    if(!inTown()||s.who!==state.id||!s.draft||blocked)return;
    const result=TerraceLot.prepare(state,base,s.house.h);
    if(!result.ok){el("#lot").textContent=result.msg;say(result.msg);return}
    try{
      if((localStorage.getItem(key)||"")!==last){
        exit();const id=state.id;state=read();state.id=id;render("住宅有新進度，請重新預覽。");return;
      }
      const next=JSON.stringify(result.next);localStorage.setItem(key,next);last=next;state=result.next;
    }catch{say("寫入失敗，沒有扣料。請檢查瀏覽器儲存權限。");return}
    status();s.draft=false;s.inspectDraft=false;s.cut=0;el("#drawing").hidden=true;render(result.msg);bake();say(result.msg);
  }
  function action(k){
    if(atlas.active()||readingSeat.act(k)||journal.intercept(k))return;
    if(k==="close"){exit();return}
    if(k==="latch"){
      if(!nearLatch()||!el("#drawing").hidden)return;
      clear();drawSlidingDoor();canvas.focus({preventScroll:true});return;
    }
    if(["hello","more","bye","another"].includes(k)){chat(k);return}
    if(s.chat)return;
    if(k==="fold"){foldStops(!room.classList.contains("folded"));return}
    if(k==="bazaar")k="market";
    if(k==="quiet"){
      const hide=room.classList.toggle("still");
      el("#quiet").setAttribute("aria-pressed",hide);return;
    }
    if(k==="design"||k==="done"){
      el("#drawing").hidden=k==="done"||!el("#drawing").hidden;
      view();return;
    }
    if(k==="flow"){waterMotion(!s.moving);say(s.moving?"風車、貨梯與河面恢復動作。":"已暫停動態，仍可步行與轉向。");return}
    if(k==="quay"&&s.stage===3){
      s.inspectDraft=false;s.cut=0;
      const back=s.returnSpot;
      if(back){
        s.returnSpot=null;cam=back;settleOnLanding(cam.floor);lastZone="";saveCamera();
      }else{s.returnSpot={...cam};walkTo("quay")}
      bake();canvas.focus({preventScroll:true});
      if(!back)say(s.moving?"水車旁的吊架　·　跟著樣板去檢料":"按播放看吊料　·　再按回原位返回");
      else say("已回到原位　·　沿用先前的視角");
      return;
    }
    if(k==="accept"){confirmBuild();return}
    if(k==="beacon"){
      if(s.realSignal){
        if(desk||me().s.at!=="hill"&&me().s.at!=="signal")return;
        act(0);status();
      }else if(s.era==="sample"||s.era==="now"){
        s.flash=s.flash===2?1:s.flash+1;chime(s.flash===2);
      }else return;
      bake();say(s.flash===2?"兩點回光，對面也看見了。":"亮了一下。還差一下。");return;
    }
    if(["first","third","above"].includes(k)){
      s.inspectDraft=false;s.cut=0;
      if(cam.view==="closeup"&&k!=="above")cam.pitch=0;
      cam.view=k;lastZone="";saveCamera();bake();
      if(k==="third")say("試走使用暫用人偶，外型尚未定案。");
      return;
    }
    if(Object.hasOwn(presets,k)){
      s.returnSpot=null;
      if(["inside","entry","bell","shop","market"].includes(k)&&s.stage!==3)return;
      if(k==="front"&&s.stage===0)k="marker";
      s.inspectDraft=false;s.cut=0;
      if(k==="inside"&&cam.view==="room"){cam.view="first";lastZone="";saveCamera()}
      else walkTo(k);
      bake();canvas.focus({preventScroll:true});
      if(cam.view==="room")say("自宅剖視　·　按入屋或移動，回到圖桌前");
      return;
    }
    if(k==="time"){s.time=(s.time+1)%4;s.preview=true}
    if(k==="season"){s.season=(s.season+1)%4;s.preview=true}
    if(k==="rain"){s.rain=!s.rain;s.preview=true}
    if(k==="reset")Object.assign(s,{time:worldTime(),season:0,rain:false,preview:false});
    let landed=false;
    if(k==="draft"&&s.stage===3){
      s.draft=!s.draft;s.house.h+=s.draft?1:-1;s.cut=0;s.selected=1;
      s.inspectDraft=s.draft;
      if(!s.draft)landed=settleOnLanding(cam.floor);
    }
    if(k==="cut"&&s.stage===3){
      if(!s.cut)s.cut=clamp(s.selected,1,s.house.h);
      else s.cut=(s.cut+1)%(s.house.h+1);
      s.selected=s.cut||1;
    }
    bake();
    if(k==="draft"||k==="cut")say(s.cut?"剖面　·　再按切到下一層":s.inspectDraft?"試看完工後的街景，位置不變":landed?"撤回加層　·　已回 "+s.house.h+" 樓平台":"已回原位");
  }
  const dirs={arrowleft:"left",arrowright:"right",arrowup:"up",arrowdown:"down",w:"up",s:"down",a:"a",d:"d"};
  function move(dt,actions){
    if(!room.open||!held.size)return;
    s.inspectDraft=false;
    if(cam.view==="room"&&!s.cut){cam.view="first";lastZone="";labels()}
    const d=k=>+actions.has(k),step=dt*settings.speed,f=d("up")-d("down"),r=d("d")-d("a");
    const bearing=s.cut||cam.view==="above"?"mapYaw":"yaw";
    cam[bearing]=WalkInput.turn(cam[bearing],(d("right")-d("left"))*dt*1.72);
    if((f||r)&&!s.cut){
      if(cam.view==="closeup"){cam.view="first";cam.pitch=0;labels()}
      const old=[cam.x,cam.z];
      let hitHome=false;
      // 較慢的顯示器也應走到同一個門檻，不能因末步過大而整步退回。
      const parts=Math.max(1,Math.ceil(step*Math.hypot(f,r)/.045));
      const stride=step/(parts*Math.hypot(f,r));
      for(let j=0;j<parts;j++){
        const yaw=cam.view==="above"?cam.mapYaw+mapTurn(canvas.clientWidth/canvas.clientHeight):cam.yaw;
        const sn=Math.sin(yaw),cs=Math.cos(yaw),x=cam.x+stride*(sn*f+cs*r),z=cam.z+stride*(-cs*f+sn*r);
        const stairs=insideHome()&&s.house.h>1;
        const crossesRail=stairs&&Math.abs(cam.z)<1.56&&((x>7.28)!==(cam.x>7.28));
        if(s.stage&&porch(cam.x,cam.z)&&privateFootprint(x,z))hitHome=true;
        if(!crossesRail&&canStand(x,cam.z)&&Neighbors.clear(x,cam.z,s.bodies,cam.x,cam.z))cam.x=x;
        const upstairs=insideHome()&&cam.floor>0;
        const deadEnd=stairs&&cam.x>7.28&&((cam.floor===s.house.h-1&&cam.z>=1.5&&z<1.5)||(!upstairs&&cam.z<=-1.5&&z> -1.5));
        if(!deadEnd&&!(upstairs&&z>2.07)&&canStand(cam.x,z)&&Neighbors.clear(cam.x,z,s.bodies,cam.x,cam.z)){
          if(stairs&&cam.x>7.28){
            if(cam.z> -1.5&&z<=-1.5)cam.floor=Math.min((cam.floor||0)+1,s.house.h-1);
            if(cam.z<=-1.5&&z> -1.5)cam.floor=Math.max((cam.floor||0)-1,0);
          }
          cam.z=z;
        }
      }
      if(old[0]!==cam.x||old[1]!==cam.z){
        if(/無法通行|私宅請止步/.test(el("#walkMessage").textContent))lastZone="";
      }else if(nearLatch())say("腳邊有一道矮門，推開就能進去。");
      else if(s.openingGate&&cam.z< -12.183)say("矮門開啟中，請稍候。");
      else say(hitHome?"私宅請止步　·　右側是公用備料間":"前方無法通行，請轉向或回街角。");
    }
    view();
  }
  function tick(t){
    if(!room.open||!held.size){raf=0;saveCamera();return}
    held.advance(t);
    raf=requestAnimationFrame(tick);
  }
  const padHold=new Set();
// 長按仍然從輸入送達後的第一個動畫畫格開始走。放手若卡在內部繪製後，
  // 依同一來源兩個事件的時間差結算，避免把排隊時間算進按住的時間。
  const inputClocks=new Map();
  function validEventTime(e,now){
    const t=e?.timeStamp;
    return Number.isFinite(t)&&t>0&&t<=now+1&&t>=now-3000?t:null;
  }
  function begin(source,k,event){
    const now=performance.now(),clock=inputClocks.get(source);
    if(!clock||clock.key!==k)inputClocks.set(source,{key:k,now,stamp:validEventTime(event,now)});
    held.begin(source,k,now);
    if(!raf)raf=requestAnimationFrame(tick);
  }

  document.addEventListener("keydown",e=>{
    if(!room.open||e.altKey||e.metaKey||e.ctrlKey)return;
    const key=e.key.toLowerCase();
    // 關一層就停下。桌面 Escape 和手勢返回分流，避免按一次同時離開手帳與 3D。
    if(key==="escape"&&!e.isComposing&&(!document.querySelector("dialog[open]:not(#terrace)")||room.contains(e.target))){
      e.preventDefault();
      if(!e.repeat)backOne();
      return;
    }
    if(atlas.keyboard(e,key)||readingSeat.keyboard(e,key)||!s.chat&&journal.keyboard(e,key))return;
    if(s.chat){
      if(!e.repeat&&key==="e")chat(btn("more").hidden?"bye":"more");
      return;
    }
    if(!e.repeat&&key==="h"&&el("#drawing").hidden){action("quiet");return}
    if(!e.repeat&&key==="m"&&el("#drawing").hidden&&!room.classList.contains("still")){action("fold");return}
    if(!e.repeat&&key==="e"){action(nearLatch()?"latch":!btn("study").hidden?"study":"hello");return}
    if(!e.repeat&&key==="q"){chat("another");return}
    const k=dirs[key];
    if(k){e.preventDefault();if(!e.repeat)begin(e.key.toLowerCase(),k,e)}
  });
  // 快速點放後可能在下一畫格之前重整。最後一個方向鍵放開時就保存實際座標。
function endMove(source,released=true,event){
    const now=performance.now(),clock=inputClocks.get(source),t=validEventTime(event,now);
    inputClocks.delete(source);
    const end=clock&&clock.stamp!==null&&t!==null&&t>=clock.stamp
      ?Math.min(now,clock.now+(t-clock.stamp)):now;
    if(held.end(source,end,released)&&!held.size){
      cancelAnimationFrame(raf);raf=0;saveCamera();
    }
  }

  document.addEventListener("keyup",e=>{if(room.open)endMove(e.key.toLowerCase(),true,e)});
  room.addEventListener("click",e=>{
    const k=e.target.closest("[data-walk]")?.dataset.walk;
    if(!k)return;
    if(["left","right","up","down"].includes(k)){
      if(!e.detail&&!journal.pointer()){begin("once",k);endMove("once")}return;
    }
    action(k);
  });
  room.addEventListener("pointerdown",e=>{
    if(s.study||atlas.active())return;
    const d=e.target.closest(".compass [data-walk]");
    if((d||e.target===canvas)&&journal.pointer())return;
    if(d){d.setPointerCapture(e.pointerId);padHold.add(e.pointerId);begin(e.pointerId,d.dataset.walk,e)}
    if(e.target===canvas&&!down&&!s.chat){canvas.setPointerCapture(e.pointerId);down=[e.clientX,e.clientY,s.cut||cam.view==="above"?cam.mapYaw:cam.yaw,cam.pitch,e.pointerId]}
  });
  // 每個接觸點只解除自己持有的動作。轉頭放手後，另一指和鍵盤都能繼續走。
  for(const k of ["pointercancel","pointerup","lostpointercapture"])room.addEventListener(k,e=>{
    padHold.delete(e.pointerId);endMove(e.pointerId,k==="pointerup",e);
    if(down&&down[4]===e.pointerId){down=null;saveCamera()}
  });
  // 左指在方向盤上滑過另一鍵時換向，右指可持續環視。離開方向盤即停止。
  room.addEventListener("pointermove",e=>{
    if(!padHold.has(e.pointerId))return;
    const r=el(".compass").getBoundingClientRect();
    const dx=(e.clientX-r.left)/r.width-.5,dy=(e.clientY-r.top)/r.height-.5;
    const d=Math.hypot(dx,dy);
    if(d<.104||d>.728){endMove(e.pointerId,false);return}
    const k=Math.abs(dx)>Math.abs(dy)?(dx<0?"left":"right"):(dy<0?"up":"down");
    begin(e.pointerId,k,e);
  });
  canvas.addEventListener("pointermove",e=>{
    if(!down||down[4]!==e.pointerId)return;
    s.inspectDraft=false;
    if(s.cut||cam.view==="above"){cam.mapYaw=down[2]+(down[0]-e.clientX)*.005;view();return}
    if(cam.view==="room"){cam.view="first";lastZone="";labels()}
    cam.yaw=down[2]+(down[0]-e.clientX)*.005;
    cam.pitch=clamp(down[3]+(e.clientY-down[1])*.004,-1.05,1.08);view();
  });
  function backOne(){
    if(atlas.close()||readingSeat.leave())return;
    if(s.chat)chat("bye");
    else if(!journal.back())exit();
  }
  room.addEventListener("cancel",e=>{e.preventDefault();backOne()});
  for(const event of ["blur","pagehide"])window.addEventListener(event,()=>{if(room.open){clear();journal.interrupt()}});
  document.addEventListener("visibilitychange",()=>{if(room.open&&document.hidden){clear();journal.interrupt()}});
  window.addEventListener("resize",()=>{if(room.open)view()});
  window.addEventListener("storage",e=>{if(room.open&&e.key===key)exit()});
  function dispose(){if(room.open)exit();else releaseStreet()}
  gl3.onDispose(dispose);
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();dispose()});
  const readingSeat=WindowSeat.create({room,el,btn,canvas,get:()=>({s,cam}),clear,save:saveCamera,view,bake});
  const journal=StreetJournal.create({room,canvas,get:()=>({s,cam}),stop:clear,bake,draw:view,save:saveCamera,
    pass:canStand,jump:walkTo,labels,change:action,leave:exit});
  const atlas=WardMap.create({room,el,canvas,get:()=>({s,cam}),clear,pass:canStand,move:action,
    ready:()=>!journal.active()&&!journal.locked()&&!(s.house.h>1&&onStair())&&!s.openingGate,
    idle:()=>!held.size&&!down&&!padHold.size});
  document.addEventListener("click",e=>{
    if(!e.target.closest("[data-street-enter]")||!inTown()||room.open)return;
    open();if(room.open)journal.page();
  });
  TownSystem.connect({
    room,pause:clear,resume:()=>{refresh=performance.now();view()},
    allowed:()=>!atlas.active()&&!s.chat&&!s.study&&!s.openingGate&&el("#orderBook").hidden&&!journal.locked()&&!el(".air").inert,
    river:()=>cam&&!s.cut&&!insideHome()?Math.hypot(Math.max(0,10.4-cam.z),Math.max(0,Math.abs(cam.x)-13.9)):Infinity,
    current:()=>{
      const chart=el("[data-ward=open]"),list=el('[data-work="list"]');
      const guide=!(chart.hidden||chart.disabled||room.classList.contains("still"));
      return {place:canvas.dataset.zone,era:el("#era").textContent.split(" · ")[0],
        route:el("#wayClue").hidden?"":el("#wayClue span").textContent,
        tip:guide?"在小街圖選地標，確認後沿路標步行。":"完整街景的一樓可開圖。請先收起面板並回到街道。",
        atlas:guide?atlas.snapshot:null,map:guide?()=>chart.click():null,mapText:"打開背風坪小街圖",
        journal:list.disabled||list.hidden?null:()=>journal.page(),journalText:"查看街坊手帳",home:exit};
    }
  });
  $("walk").addEventListener("click",open);
  if(location.hash==="#walk")open();
})();
