"use strict";
(()=>{
  const R=TrailRoute,room=document.createElement("dialog"),reduced=TownSystem.motion;
  room.id="journey";room.setAttribute("aria-label","築夢之城　3D 主線");
  const control=(id,t,attr="")=>'<button type="button" data-journey-btn="'+id+'" '+attr+'>'+t+'</button>';
  const moveButtons=[["w","▲","前進"],["left","◀","左轉"],["right","▶","右轉"],["s","▼","後退"]];
  room.innerHTML=`<canvas tabindex="0" aria-label="步行探索，WASD 移動，拖曳環視，方向鍵轉向，E 行動，Esc 返回"></canvas>
    <div class="hud">
      <div class="journeyHead"><button type="button" data-system aria-haspopup="dialog" aria-controls="window" aria-keyshortcuts="P">系統</button>${control("exit","回讀本")}${control("goal","西北舊街",'id="journeyTitle" aria-expanded="true"')}</div>
      <div class="goal"><strong></strong><small></small></div>
      <div class="mapBox">${control("map",'<svg viewBox="0 0 128 128" aria-hidden="true"></svg><i>北</i>','class="mini" aria-label="轉向目前的目的地"')}${control("view","一人稱",'aria-label="切換第一人稱、第三人稱與俯瞰"')}</div>
      <div class="pathWheel">${moveButtons.map(([k,t,a])=>'<button type="button" data-stride="'+k+'" aria-label="'+a+'">'+t+'</button>').join("")}</div>
      <div class="journeyAction">
       <div>${control("log","手帳")}${control("next","換目標",'hidden')}</div>
       ${control("here","看一看",'id="stepHere" aria-keyshortcuts="E"')}
      </div>
      <output class="townReading" aria-live="off"></output>
      <div class="talkBack" role="status" aria-live="polite"></div>
      <section class="journal" role="region" aria-label="旅程手帳" hidden>
        <div class="line"><span></span>${control("back","✕",'aria-label="回到街上"')}</div>
        <div class="event"></div><div class="choices3d"></div><small class="trailHint"></small>
      </section>
    </div>`;
  // 讀本與原本沙盤不需要第二張畫布。只在走進主線後掛入視窗。
  const el=q=>room.querySelector(q),btn=k=>el('[data-journey-btn="'+k+'"]');
  const canvas=el("canvas"),dialog=el(".journal"),hud=el(".hud"),notice=el(".talkBack");
  const held=new Map();
  const regions={old:TrailStreet.oldStreet,...TrailWorks,...TrailTower};
  const views=["first","third","above"],names3=["一人稱","三人稱","俯瞰"];
  let visual=null,area,cam,who,mode,selected,plan=[],drag,frame=0,clock=0,seconds=0;
  let help=true,doc=null,ambient=null,lastMark="",timer=0;
  let savedReturn=null,heard=false,settle=0;
  // 開場在原主線的畫布、景物和光照裡播放。看過的記號不進遊戲書籤。
  const parkShot=WindowRide.sample(WindowRide.duration);
  let introduced=false,returnScroll=0,staged=false;
  const opener=windowPlay(room,canvas,q=>{
    visual.render(q.eye,q.aim,q.angle,null,q.t,false,[q.driver],0,null,null,q.shift,true,q);
  },({manual,complete})=>{
    hud.hidden=false;
    if(staged){bake();staged=false}
    if(!manual&&story().at==="plaza"){
      // 鏡頭的落點就在原可到達目的地，這裡只接續視角，不派發任務。
      const goal=target();
      cam={...cam,x:goal.x,z:goal.z,view:"first"};
      Object.assign(cam,R.look(area,cam,goal));
      seconds=complete?WindowRide.duration:0;
      introduced=complete;
      memo();sync();draw();panel("speak");
    }else{
      dialog.scrollTop=returnScroll;draw();
      btn("opening")?.focus({preventScroll:true});
    }
  });
  function visit(){
    if(mode!=="live"||story().at!=="plaza"||blocked||last)return false;
    const k=key+".intro."+who;
    try{
      if(localStorage.getItem(k))return false;
      localStorage.setItem(k,"1");return true;
    }catch{return false}
  }
  function film(replay){
    if(opener.active()||!room.open)return;
    stop();say("");cancelAnimationFrame(frame);frame=0;
    returnScroll=dialog.scrollTop;hud.hidden=true;
    staged=story().at!=="plaza";
    if(staged){
      const g=TerraceGL.geometry(),sun={season:0,time:1,rain:false,stage:0,flash:0};
      const light=TerraceScene.light(sun);
      canvas.style.background="linear-gradient("+light.top+","+light.sky+" 60%)";
      TrailStreet.oldStreet(g,light,opening(),sun);visual.bake(g,light);
    }
    opener.begin(replay,reduced.matches);
  }
  const story=()=>me().s,targets=()=>area.targets(story());
  function target(){
    const list=targets();return list.find(t=>t.id===selected)||list[0];
  }
  function account(){return state.id===who&&me().mode===mode}
  function memo(){
    if(!room.open||!area||!account()||!target())return;
    const a={...cam,region:area.id,at:story().at,help,target:target().id,heard,introduced};
    try{sessionStorage.setItem(R.keyFor(who,mode),JSON.stringify(a))}catch{}
  }
  function say(text,ms=5400){
    notice.textContent=text||"";
    clearTimeout(timer);if(text)timer=setTimeout(()=>{notice.textContent=""},ms);
  }
  function point(goal=target()){
    if(!goal)return;
    Object.assign(cam,R.look(area,cam,goal));memo();
  }
  const areaName=()=>me().mode==="past"?"過往篇章":"當年・築夢鎮";
  function compose(){
    const s=story();
    const section=currentView(state);
    btn("goal").textContent=["builders","crown"].includes(area.id)?area.name:section.place;
    btn("goal").setAttribute("aria-expanded",help);
    el(".goal").hidden=btn("map").hidden=!help;
    const progress=s.at==="street"?" · "+[1,2,4].filter(n=>s.marks&n).length+" / 3":
      s.at==="hill"||s.at==="signal"?" · "+s.light+" / 2":"";
    const welcome={plaza:heard?"車伕剛說過北塔缺手。回來陪她吧。":"沿著街，跟上搬家的圓窗。",street:s.marks===7?"看看右手的圖冊。":"同一個門洞，留下三層舊痕。",atlas:"青石長苔的一頭，通往高處。",hill:s.light?"對面在等第二次回光。":"順著階梯，找草坡上的鎮徽。",reply:"兩盞燈亮了。看看她畫的窗。",
      yard:s.ledger&&s.route?"車軸和熱茶備妥。到車邊卸料。":"找車伕。兩旁的攤位可以略過。",
      frame:"讓夜班的人從街邊取料。",plan:"用最後一束木料，換一間工坊。",
      key:s.shop==="mobile"?"車篷搭好了。到公庫交鑰匙。":"工坊留下了。到公庫交鑰匙。",
      rota:"茶還熱著。問問賣茶的鄰居。",
      north:s.keeper==="local"?"街坊守小徑。到街口帶隊出發。":"天亮了。去街口趕第一班車。"
    };
    if(area.id==="bridge"){
      const t=crossingInfo(s);
      welcome.supply=t.lost?"空車回來。到東邊補運一捆。":"翼影在"+t.danger+"。"+t.support+"。";
      welcome.repair=!t.fixed&&!s.cut?"到東邊，跟著墨線裁料。":t.arrived+"已卸貨。到缺口接板。";
      welcome.climb="沿新橋過去，聽鳥后振翼。";
      welcome.retry="橋還在。這次先避開翼影。";
    }
    const side=s.shadow?"東":"西";
    welcome.boss=s.beat===0?"翼影在"+side+"側。先退到風屏。":
      s.beat===1?"換邊了，翼影在"+side+"。護送同伴上高臺。":"鳥后收翼！到雙環與同伴會合。";
    welcome.won=mode==="past"?"圖冊裡的鐘響了。世界紀錄不變。":"首次勝利，061 通道已開。";
    welcome.window="車伕把藍窗送回來了。";
    welcome.signal=s.light?"一下。窗裡還在等。":"走到對街，再舉一次燈。";
    welcome.end="一枝就夠了。根留在這裡。";
    el(".goal strong").textContent=(mode==="past"?"圖冊 · ":"")+section.title+progress;
    el(".goal small").textContent=welcome[s.at]||section.place;
    btn("next").hidden=targets().length<2;
    lastMark="";
  }
  function bake(){
    const g=TerraceGL.geometry();
    const s=story();
    const sun={season:0,time:1,rain:false,stage:0,flash:s.light||0};
    if(area.id==="builders")Object.assign(sun,{
      stage:s.at==="frame"?1:2,window:false,planted:false,siteVisit:true,
      time:s.at==="north"?0:s.at==="rota"?3:s.at==="key"?2:1
    });
    if(area.id==="bridge")Object.assign(sun,{time:1,flash:0});
    if(area.id==="crown")Object.assign(sun,{time:s.at==="won"?0:2,flash:0});
    if(area.id==="doorstep")Object.assign(sun,{stage:2,siteVisit:true,window:!!s.installed,
        planted:s.at==="end",time:s.at==="window"?2:3});
    ambient=TerraceScene.light(sun);
    canvas.style.background="linear-gradient("+ambient.top+","+ambient.sky+" 60%)";
    regions[area.id](g,ambient,s,sun);
    visual.bake(g,ambient);
    Object.assign(canvas.dataset,{region:area.id,at:s.at,era:mode,marks:s.marks||0,light:s.light||0,actor:who,shop:s.shop||"",keeper:s.keeper||"",time:ambient.time,ledger:!!s.ledger,tea:!!s.route,bridge:s.bridge??0,beat:s.beat??"",wingSide:s.shadow??"",load:s.delivery??"",cut:!!s.cut,installed:!!s.installed,planted:s.at==="end",ticket:!!s.showTicket});
    compose();
  }
  function miniature(goal){
    const {base,marks,repr}=TownMenuModel.chart(area,cam,targets(),goal);
    if(!lastMark)el(".mini svg").innerHTML=base+'<g></g>';
    if(lastMark!==repr)el(".mini g").innerHTML=marks;
    lastMark=repr;
  }
  function sync(){
    const goal=target();
    if(!goal)return;
    const ready=!!goal.fork||R.allowed(area,cam,goal);
    Object.assign(canvas.dataset,{target:goal.id,ready,walking:plan.length>0,view:cam.view,
       position:[cam.x,cam.z,area.floor(cam.x,cam.z)].map(x=>x.toFixed(2)).join(","),
       bearing:[cam.yaw,cam.pitch].map(n=>n.toFixed(3)).join(",")});
    if(help)miniature(goal);
    const action={cart:"跟上搬窗車",folio:"疊合圖冊",stairs:"循石階上坡",tracks:"查看車轍",lamp:"舉燈　"+(story().light+1)+" / 2",reply:"查看窗圖"};
    const label=plan.length?"停下腳步":ready?action[goal.id]||goal.action||"查看"+goal.name:"往"+goal.name+"　"+Math.max(1,Math.round(R.distance(cam,goal)))+" m";
    if(btn("here").textContent!==label)btn("here").textContent=label;
    btn("here").dataset.ready=ready;
    const title=names3[views.indexOf(cam.view)];
    if(btn("view").textContent!==title)btn("view").textContent=title;
  }
  function residents(){
    if(area.id==="bridge"&&story().at==="supply"){
      const {relay,fast}=crossingInfo(story());
      if(relay||fast)return [{id:2,near:true,style:relay?0:1,pos:[-5.927,.016,6.313],
        dye:[.921,.984,1.073],posture:[.927,0,.01*sinTime(1.82),.346+.186*sinTime(1.76)],
        glance:[sinTime(1.92)>.99?.096:1,.08*sinTime(2.011),-.13,1.05]}];
    }
    if(area.id==="crown"){
      const ready=story().beat===2,done=story().at==="won",x=done?2.447:1.513,z=-4.127;
      return [{id:3,near:true,style:2,pos:[x,R.rise(x,z),z],dye:[.91,.96,1.081],
         posture:[done?-.73:ready?-1.235:2.582,0,.008*sinTime(3),ready?.975+.093*sinTime(3.14):.224],
         glance:[sinTime(1.94)>.991?.1:1,.034*sinTime(1.03),.21*sinTime(1.18),1.057]}];
    }
    const p=area.id==="old"?[1.806,0,5.62,-.683]:
      area.id==="depot"?[2.087,.03,.22,-.66]:
      area.id==="builders"?(story().at==="rota"?[3.212,.019,3.132,-.555]:story().at==="north"?[7.014,.02,1.098,.525]:null):null;
    if(!p)return [];
    return [{id:2,near:true,style:story().at==="rota"?0:1,pos:p.slice(0,3),dye:[.69,.99,1.09],
      posture:[p[3],0,.013*sinTime(2.137),.173+.115*sinTime(1.861)],
      glance:[sinTime(2.031)>.991?.17:1,.03*sinTime(2.06),.122*sinTime(1.43),1.045]}];
  }
  const sinTime=k=>Math.sin(seconds*k);
  function draw(){
    if(!room.open)return;
    if(opener.active())return opener.paint();
    const settling=reduced.matches&&canvas.dataset.motion==="moving";
    if(reduced.matches)seconds=0;
    const ratio=canvas.clientWidth/canvas.clientHeight;
    const sin=Math.sin(cam.yaw),cos=Math.cos(cam.yaw),floor=area.floor(cam.x,cam.z);
    let eye=[cam.x,floor+1.58,cam.z],look=[cam.x+sin,eye[1]+Math.tan(cam.pitch),cam.z-cos];
    let avatar=null,angle=story().at==='plaza'?WindowRide.angleAt(ratio):ratio<.8?2*Math.atan(.585/Math.max(.381,ratio)):1.128;
    if(cam.view==="above"){
      const [a,b,c,d]=area.bounds,midX=(a+b)*.5,midZ=(c+d)*.5;
      const h=Math.max((d-c)*1.07,(b-a)*1.17/ratio);
      eye=[midX,h,midZ+h*.323];look=[midX,0,midZ];angle=1.071;
      avatar=[cam.x,floor,cam.z];
    }else if(cam.view==="third"){
      let d=.113;
      for(let z=.18;z<=3.501;z+=.097){
        const x=cam.x-sin*z,v=cam.z+cos*z;
        if(!area.pass(x,v)||area.floor(x,v)>floor+1.32)break;
        d=z;
      }
      eye=[cam.x-sin*d,floor+1.71+.369*d,cam.z+cos*d];
      look=[cam.x+sin,floor+1.31+Math.tan(cam.pitch)*.762,cam.z-cos];
      if(d>.591)avatar=[cam.x,floor,cam.z];
    }
    const group=residents();
    visual.render(eye,look,angle,avatar,seconds,false,group,0,null,null,null,true,area.id==="old"?parkShot:null);
    // 動轉靜，等上次已送出的畫格和深度更新走完，再停止更新。
    if(settling)settle=2;
    const tone=reduced.matches?"still":"moving";
    if(canvas.dataset.motion!==tone)canvas.dataset.motion=tone;
    TownSystem.observe(room,canvas,btn("goal").textContent);
  }
  function chooseGoal(id){
    const list=targets();
    selected=list.some(t=>t.id===id)?id:list[0].id;
    point();sync();draw();
  }
  function panel(kind){
    stop();
    const v=currentView(state),s=story(),goal=target();
    const logging=kind==="log",visible=!logging&&!heard&&s.at==="plaza";
    doc={kind,at:s.at,id:goal.id};
    const quote=s.at==="plaza"&&!logging&&!visible?"車伕說，等北塔忙完，就把窗送回來。":v.quote;
    const history=traces.map((line,i)=>s.marks&(1<<i)?line:"還沒讀到這一層。").map(t=>"<li>"+t+"</li>").join("");
    el(".journal .line span").textContent=areaName()+"　／　"+(["builders","crown"].includes(area.id)?area.name:v.place);
    const page=el(".event");
    const ordinary=!logging&&s.at!=="plaza";
    dialog.classList.toggle("storyPage",ordinary);
    if(ordinary){
      page.setAttribute("tabindex","0");page.setAttribute("aria-label","故事內文");
    }else{
      page.removeAttribute("tabindex");page.removeAttribute("aria-label");
    }
    dialog.classList.toggle("rideDecision",visible&&introduced);
    dialog.classList.toggle("plazaTalk",!logging&&s.at==="plaza"&&!(visible&&introduced));
    dialog.classList.toggle("plazaLog",logging&&s.at==="plaza");
    page.scrollTop=0;
    page.classList.toggle("flashback",s.at==="plaza");
    page.innerHTML="<h2>"+v.title+"</h2><p>"+v.text+"</p><blockquote>"+quote+"</blockquote>"+(logging&&s.at==="street"?"<ol>"+history+"</ol>":"");
    if(!logging&&!heard&&introduced&&s.at==="plaza"){
      page.classList.remove("flashback");
      page.innerHTML="<h2>"+v.title+"</h2>";
    }
    if(s.at==="window"&&s.showTicket){
      const ticket=document.querySelector("main .ticket");
      if(ticket)page.append(ticket.cloneNode(true));
    }
    const action=(i)=>'<button data-story-act="'+i+'">'+v.choices[i][0]+'</button>';
    el(".choices3d").innerHTML=logging?targets().filter(t=>!t.fork).map(t=>'<button data-point="'+t.id+'">轉向'+t.name+'　·　'+Math.round(R.distance(cam,t))+' m</button>').join(""):goal.choices.map(action).join("");
    if(mode==="past"&&s.at!=="end"&&logging)el(".choices3d").innerHTML+=action(v.choices.length-1);
    btn("opening")?.remove();
    if(logging)el(".choices3d").insertAdjacentHTML("afterend",control("opening","重看初遇　·　"+(reduced.matches?"逐格":"開場"),'class="replayRide"'));
    el(".trailHint").textContent=logging?"WASD 移動，拖曳環視，E 行動，Q 換目標。按上方地名可收合地圖和指引。按地圖只轉向，不代為行動。":"選擇才會繼續。關閉後仍在原地。";
    hud.classList.add("reading");dialog.hidden=false;dialog.scrollTop=0;
    btn("back").focus({preventScroll:true});
  }
  function dismiss(){
    dialog.hidden=true;hud.classList.remove("reading");doc=null;
    if(room.open){canvas.focus({preventScroll:true});kick()}
  }
  function releaseTrail(){
    visual=null;
    TerraceGL.forget(canvas);
  }
  function leave(){
    if(!room.open)return;
    opener.exit(false,true);hud.hidden=false;
    memo();stop();dismiss();cancelAnimationFrame(frame);frame=0;
    clearTimeout(timer);room.close();room.remove();releaseTrail();
    if(savedReturn?.isConnected)savedReturn.focus({preventScroll:true});
  }
  function use(i,fromLog=false){
    if(!room.open||!account())return;
    const goal=target(),s=story(),before=s.at,v=currentView(state);
    const quitPast=fromLog&&doc?.kind==="log"&&mode==="past"&&before!=="end"&&i===v.choices.length-1;
    if(!quitPast&&(!goal.choices.includes(i)||!R.allowed(area,cam,goal)))return;
    if(doc&&(doc.at!==before||doc.id!==goal.id))return;
    stop();dismiss();
    const result=act(i);
    if(before==="plaza"&&i===1)heard=true;
    if(!account()||!R.region(story())){
      leave();
      if(!account())return;
      render(result||"故事進度已交回讀本。",true);return;
    }
    const next=R.region(story());
    if(next.id!==area.id||!next.pass(cam.x,cam.z)){
      const view=cam.view;cam=R.origin(next,story());cam.view=view;
    }
    area=next;
    selected=targets()[0].id;
    bake();
    if(story().at!==before||selected!==goal.id){
      const face=R.look(area,cam,target());
      // 舊址同一個門洞內可以直接看下一道，不代表已經讀取。
      if(before==="street"&&story().at==="street"&&selected.startsWith("trace"))Object.assign(cam,face);
      if(before==="boss"&&story().at==="boss")Object.assign(cam,face);
      if(story().at==="won")Object.assign(cam,R.look(area,cam,{focus:[.248,4.747,-7.329]}));
    }
    memo();sync();draw();
    if(before==="window"&&i===1&&story().showTicket){say("");panel("speak");return}
    say(result||currentView(state).quote.replace(/<[^>]+>/g,""));
    canvas.focus({preventScroll:true});
  }
  function stop(){
    plan=[];drag=null;held.clear();
    for(const b of el(".pathWheel").children)b.classList.remove("on");
    if(room.open&&area)sync();
  }
  function trigger(){
    if(!room.open||doc)return;
    const goal=target();
    if(plan.length){stop();memo();say("停在這裡。",1500);return}
    if(goal.fork){panel("log");return}
    if(!R.allowed(area,cam,goal)){
      plan=R.path(area,cam,goal);
      if(!plan.length){say("從路口繞過去，再試一次。");return}
      say("");sync();kick();return;
    }
    if(goal.choices.length===1&&!goal.dialog)use(goal.choices[0]);
    else panel("speak");
  }
  function ui(k){
    if(!room.open)return;
    if(opener.active())return;
    if(k==="opening"&&doc?.kind==="log"){film(true);return}
    if(k==="back"){dismiss();return}
    if(doc)return;
    if(k==="exit"){leave();return}
    if(k==="here"){trigger();return}
    stop();say("");
    if(k==="goal"){help=!help;compose()}
    if(k==="view"){cam.view=views[(views.indexOf(cam.view)+1)%3];if(cam.view==="third")say("第三人稱為暫用人偶。",2400)}
    if(k==="log")return panel("log");
    if(k==="map")point();
    if(k==="next"){
      const list=targets();
      const index=list.findIndex(t=>t.id===selected);
      return chooseGoal(list[(index+1)%list.length].id);
    }
    memo();sync();draw();
  }
  function tick(t){
    frame=0;
    if(!room.open||document.hidden||opener.active()||TownSystem.active())return;
    const dt=Math.min(.071,Math.max(.001,(t-clock)/1000));clock=t;
    const distance=dt*4.128*(plan.length===1?R.limit(.43+R.distance(cam,plan[0])*.548,.43,1):1);
    // 某些瀏覽器在下一個更新畫格內先切換媒體查詢，稍後才送出 change。
    // 若此時直接結束排程，會把剛剛的振翼停在任意姿勢。
    let changed=reduced.matches&&(settle||seconds!==0||canvas.dataset.motion!=="still");
    if(settle>0)settle--;
    if(!reduced.matches)seconds+=dt;
    else seconds=0;
    if(plan.length){
      const p=plan[0],rest=R.distance(cam,p),dir=R.heading(cam,p);
      cam.yaw=R.wrap(cam.yaw+R.wrap(dir-cam.yaw)*Math.min(dt*7.2,1));
      cam.pitch+=(-.111-cam.pitch)*Math.min(1,dt*9);
      if(rest<=distance+.001){
        Object.assign(cam,p);plan.shift();
        if(!plan.length){
          if(cam.view==="above")cam.view="first";
          point();say("");
        }
      }else{
        // 接近站點時先把視線移向實物。最後一段逐漸減速，手動轉向立即取消指引。
        if(plan.length===1&&rest<1.426){
          const a=R.look(area,p,target()),q=(1-rest/1.426);
          cam.yaw=R.wrap(cam.yaw+R.wrap(a.yaw-cam.yaw)*q*q);
          cam.pitch+=q*q*(a.pitch-cam.pitch);
        }
        const dx=(p.x-cam.x)*distance/rest,dz=(p.z-cam.z)*distance/rest;
        R.move(area,cam,dx,dz);
      }
      changed=true;
    }
    if(held.size){
      const k=new Set(held.values());
      motion((+k.has("w"))-(+k.has("s")),(+k.has("d"))-(+k.has("a")),(+k.has("right"))-(+k.has("left")),dt);
      changed=true;
    }
    if(changed)sync();
    if(changed||!reduced.matches&&!doc)draw();
    if(settle||plan.length||held.size||!reduced.matches&&!doc)frame=requestAnimationFrame(tick);
  }
  function kick(){if(!frame&&!opener.active()){clock=performance.now();frame=requestAnimationFrame(tick)}}
  function motion(up,across,turn,dt){
    const prev=target();
    cam.yaw=R.wrap(cam.yaw+turn*dt*2.121);
    const d=3.621*dt/Math.max(1,Math.hypot(up,across)),sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw);
    if(up||across)R.move(area,cam,(up*sy+across*cy)*d,(across*sy-up*cy)*d);
    // 自由探索走到另一個目標前即能查看，不必先切換地圖。
    if(!R.allowed(area,cam,prev)){
      const nearby=targets().find(v=>!v.fork&&R.allowed(area,cam,v));
      if(nearby)selected=nearby.id;
    }
  }
  function start(k,token){
    if(doc||held.has(token))return;
    plan=[];say("");
    held.set(token,k);el('[data-stride="'+k+'"]')?.classList.add("on");
    motion(k==="w"?1:k==="s"?-1:0,k==="d"?1:k==="a"?-1:0,k==="right"?1:k==="left"?-1:0,.046);
    sync();draw();kick();
  }
  function end(token){
    const k=held.get(token);if(!k)return;
    held.delete(token);el('[data-stride="'+k+'"]')?.classList.remove("on");memo();
  }
  const waiting=document.createElement("dialog");
  waiting.id="streetArrival";waiting.setAttribute("aria-label","進入築夢鎮");
  waiting.innerHTML='<div><small>第 060 層　／　築夢之城</small><strong></strong><p role="status">正在準備街景</p><button type="button">回讀本</button></div>';
  let startFrame=0,visitId=0;
  function stopWaiting(entering=false){
    if(!waiting.open)return;
    cancelAnimationFrame(startFrame);startFrame=0;
    waiting.close();waiting.remove();
    if(entering!==true)releaseTrail();
  }
  waiting.addEventListener("cancel",e=>{e.preventDefault();stopWaiting()});
  waiting.querySelector("button").addEventListener("click",stopWaiting);
  window.addEventListener("storage",e=>{if(e.key===key||e.key===null)stopWaiting()});
  window.addEventListener("pagehide",stopWaiting);
  window.addEventListener("hashchange",()=>{if(location.hash!=="#trail")stopWaiting()});
  // 先讓地點、狀態和退出鍵上畫面。準備期間不觸碰初訪記號、書籤和選擇。
  function open(){
    if(document.querySelector("dialog[open]")||me().mode==="now"||!R.region(story()))return;
    // 只有本次登入能接回預熱結果，取消或卸載後不能讓遲到的回呼重開畫面。
    const id=++visitId;
    TownSystem.enter(()=>{if(id===visitId)prepare()},()=>{
      if(id===visitId&&!visual)TerraceGL.warm(canvas);
    }).finally(()=>{
      if(id===visitId&&!waiting.open&&!room.open)releaseTrail();
    });
  }
  function prepare(){
    if(visual){enter();return}
    const first=story().at==="plaza",id=state.id,mode=me().mode;
    waiting.classList.toggle("atPlaza",first);
    waiting.querySelector("strong").textContent=first?"轉移廣場":currentView(state).place;
    const status=waiting.querySelector("p");
    status.textContent="正在準備街景";
    document.body.append(waiting);waiting.showModal();
    let ready;
    function build(){
      if(!waiting.open)return;
      if(state.id!==id||me().mode!==mode){stopWaiting();return}
      try{
        ready??=TerraceGL.warm(canvas);
        if(!ready()){
          status.textContent="正在準備街上的光影";
          startFrame=requestAnimationFrame(build);return;
        }
      }catch(e){
        stopWaiting();showIssue(e);return;
      }
      stopWaiting(true);enter();
    }
    startFrame=requestAnimationFrame(()=>{startFrame=requestAnimationFrame(build)});
  }
  function showIssue(e){
    if(e.message!=="WebGL 2")console.error(e);
    openSheet("主線步行暫停","此處需 WebGL 2，仍可從原來的讀本遊玩。");
  }
  function enter(){
    if(document.querySelector("dialog[open]")||me().mode==="now"||!R.region(story())){releaseTrail();return}
    area=R.region(story());who=state.id;mode=me().mode;
    let saved=null;
    try{saved=JSON.parse(sessionStorage.getItem(R.keyFor(who,mode)))}catch{}
    cam=R.camera(area,story(),saved);
    const restore=saved?.region===area.id&&saved?.at===story().at;
    selected=restore&&targets().some(t=>t.id===saved.target)?saved.target:targets()[0].id;
    help=saved?.help!==false;heard=restore&&saved?.heard===true;
    introduced=restore&&saved?.introduced===true;hud.hidden=false;staged=false;
    plan=[];seconds=0;doc=null;dialog.hidden=true;hud.classList.remove("reading");
    savedReturn=document.activeElement;document.body.append(room);room.showModal();
    try{
      visual??=TerraceGL.renderer(canvas);
      bake();sync();memo();
      if(visit()&&!saved&&!reduced.matches){film(false);return}
      draw();
      say(reduced.matches?"060　築夢之城　·　已減少動態。手帳可逐格看初遇。":
        navigator.maxTouchPoints>0?"拖曳轉向，按地點帶路。到站後由你決定。":"WASD 步行　·　E 行動　·　Q 換目標",5300);
      canvas.focus({preventScroll:true});kick();
    }catch(e){
      leave();showIssue(e);
    }
  }
  document.addEventListener("click",e=>{if(e.target.closest("[data-journey]"))open()});
  room.addEventListener("click",e=>{
    const b=e.target.closest("button");
    if(!b||b.disabled)return;
    if(b.dataset.stride){
      if(!e.detail){start(b.dataset.stride,"keytap");end("keytap")}
      return;
    }
    if(b.dataset.point&&doc?.kind==="log"){dismiss();chooseGoal(b.dataset.point);return}
    if(b.dataset.storyAct!==undefined&&doc){use(+b.dataset.storyAct,doc.kind==="log");return}
    if(b.dataset.journeyBtn)ui(b.dataset.journeyBtn);
  });
  room.addEventListener("pointerdown",e=>{
    if(opener.active())return;
    if(doc||e.button!==0)return;
    const step=e.target.closest("[data-stride]");
    if(step){
      e.preventDefault();step.setPointerCapture(e.pointerId);start(step.dataset.stride,e.pointerId);
    }else if(e.target===canvas&&!drag){
      plan=[];canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:cam.yaw,pitch:cam.pitch};sync();
    }
  });
  room.addEventListener("pointermove",e=>{
    if(drag?.id!==e.pointerId)return;
    cam.yaw=R.wrap(drag.yaw+(drag.x-e.clientX)*.006);
    cam.pitch=R.limit(drag.pitch+(e.clientY-drag.y)*.005,-1.214,1.139);
    sync();draw();
  });
  for(const event of ["pointercancel","pointerup","lostpointercapture"])room.addEventListener(event,e=>{
    end(e.pointerId);
    if(drag?.id===e.pointerId){drag=null;memo()}
  });
  document.addEventListener("keydown",e=>{
    if(!room.open||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
    if(opener.active()){opener.keydown(e);return}
    const k=e.key.toLowerCase();
    if(doc){
      if(!e.repeat&&/^[1-9]$/.test(k)){
        e.preventDefault();el(".choices3d").children[+k-1]?.click();
      }
      return;
    }
    const keyName={arrowup:"w",arrowdown:"s",arrowleft:"left",arrowright:"right",w:"w",s:"s",a:"a",d:"d"}[k];
    if(keyName){e.preventDefault();if(!e.repeat)start(keyName,k);return}
    const action=({e:"here",q:"next",m:"goal",v:"view",j:"log",f:"map"})[k];
    if(action&&!e.repeat){e.preventDefault();ui(action)}
  });
  document.addEventListener("keyup",e=>{if(room.open)end(e.key.toLowerCase())});
  room.addEventListener("cancel",e=>{e.preventDefault();if(opener.active())opener.exit();else if(doc)dismiss();else leave()});
  const pause=()=>{if(room.open){if(opener.active()){opener.pause();return}stop();memo();cancelAnimationFrame(frame);frame=0}};
  window.addEventListener("resize",()=>{if(room.open)draw()});
  reduced.addEventListener("change",()=>{
    if(!room.open)return;
    if(opener.active()){if(reduced.matches)opener.pause();return}
    if(reduced.matches){seconds=0;draw();kick()}
    else if(!document.hidden&&!doc)kick();
  });
  window.addEventListener("blur",pause);
  window.addEventListener("focus",()=>{if(room.open)kick()});
  window.addEventListener("pagehide",pause);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();else if(room.open)kick()});
  window.addEventListener("storage",e=>{if(room.open&&e.key===key){opener.exit(false,true);stop();room.close();room.remove();cancelAnimationFrame(frame);frame=0;clearTimeout(timer);releaseTrail()}});
  function dispose(){
    visitId++;
    stopWaiting();
    if(room.open)leave();else releaseTrail();
  }
  TerraceGL.onDispose(dispose);
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();dispose()});
  window.addEventListener("hashchange",()=>{if(location.hash==="#trail")open()});
  TownSystem.connect({
    room,pause,allowed:()=>!opener.active()&&!doc,
    resume:()=>{if(room.open){sync();draw();kick()}},
    current:()=>({
      place:currentView(state).place,era:areaName(),route:target().name,sketch:()=>TownMenuModel.chart(area,cam,targets(),target()),
      tip:"轉向目的地後由你決定何時出發，不會代替你走路或選擇。",
      journal:()=>ui("log"),journalText:"查看旅程手帳",
      map:()=>{ui("map");canvas.focus({preventScroll:true})},mapText:"原地轉向"+target().name,home:leave
    })
  });
  document.addEventListener("DOMContentLoaded",()=>{if(location.hash==="#trail")open()},{once:true});
})();
