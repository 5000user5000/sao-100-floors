"use strict";
// 本層在官方選單外只保留介面偏好與當下控制權。劇情、私有書籤和公共歷史仍由原遊戲讀寫。
window.TownSystem=(()=>{
  const M=typeof TownMenuModel!=="undefined"?TownMenuModel:null;
  const root=document.documentElement,panel=$("window"),storageKey=prefix+"settings";
  const os=matchMedia("(prefers-reduced-motion: reduce)");
  const hooks=[],motionListeners=new Set(),intro=new Set();
  let prefs=load(),persistent=true,widget=null,owner=null,previous=null,login=null,blockedByError=false;
  let subPage="",booted=false,lastQuiet=os.matches||prefs.quiet;
  function load(){
    try{return M.normalize(JSON.parse(localStorage.getItem(storageKey)))}catch{return M?.normalize(null)||{muted:true,quality:"auto"}}
  }
  const motion={
    get matches(){return os.matches||!!prefs.quiet},
    addEventListener(type,f){if(type==="change")motionListeners.add(f)}
  };
  const active=()=>panel.open||!!login||blockedByError;
  const level=k=>prefs.muted?0:prefs[k]/100;
  const place=()=>hooks.find(c=>c.room.open);
  function motionChanged(){
    const q=motion.matches;
    root.classList.toggle("noFlashes",q);
    if(q===lastQuiet)return;
    lastQuiet=q;
    if(q&&login)login.skip?.click();
    for(const f of motionListeners)f({matches:q});
  }
  os.addEventListener("change",motionChanged);
  function apply(){
    sound=!prefs.muted;
    $("sound").textContent="音效・"+(sound?"開":"關");
    root.classList.toggle("townObserve",!!prefs.show);
    root.classList.toggle("townNoRadar",!prefs.radar);
    root.dataset.townQuality=prefs.quality;
    motionChanged();
    if(panel.open)window.AincradMenu060.syncSettings(panel,prefs);
    updateAmbient();
  }
  function change(k,v){
    if(!M||!Object.hasOwn(M.defaults,k))return;
    prefs=M.normalize({...prefs,[k]:v});
    try{localStorage.setItem(storageKey,JSON.stringify(prefs));persistent=true}catch{persistent=false}
    apply();
    if(panel.open)widget.mode(hint());
  }
  const hint=()=>!persistent?"本頁暫存":motion.matches?"低動態　·　本機":"本機偏好";
  function problem(label){
    if(blockedByError)return;
    console.error("060 共用介面無法使用",label);
    blockedByError=true;
    const fault=$("systemFault");
    fault.querySelector("p").textContent="無法讀取"+label+"。請確認共用模組已載入再重試。原有進度會保留。";
    fault.showModal();
    fault.querySelector("button").focus();
  }
  $("systemFault").addEventListener("cancel",e=>e.preventDefault());
  $("systemFault").querySelector("button").addEventListener("click",()=>location.reload());
  function available(){
    if(blockedByError)return false;
    const menu=window.AincradMenu060;
    if(!M)problem("本層偏好模組");
    else if(!menu||!["createMenu","settingsPanel","syncSettings","paintVolume"].every(k=>typeof menu[k]==="function"))problem("官方系統選單");
    else if(typeof window.AincradLogin060?.launchLinkStartLogin!=="function")problem("官方 LINK START");
    else if(!getComputedStyle(panel).getPropertyValue("--orb").trim()||!getComputedStyle(panel).getPropertyValue("--town-menu").trim())problem("共用選單樣式");
    return !blockedByError;
  }
  function connect(h){hooks.push(h)}
  function boot(){
    if(booted||!available())return;
    booted=true;
    widget=window.AincradMenu060.createMenu(panel,M.tabs,"060");
    apply();
  }
  panel.classList.add("ac-menu");
  document.addEventListener("DOMContentLoaded",boot,{once:true});
  function focus(e){
    if(e?.isConnected&&e.getClientRects().length)e.focus({preventScroll:true});
  }
  function restoreControls(){
    const held=login;
    if(!held)return;
    for(const el of held.inert)el.inert=false;
    root.classList.remove("inFlight");
    login=null;
    focus(held.focus);
  }
  const afterRemoval=el=>new Promise(resolve=>{
    if(!el.isConnected){resolve();return}
    const watch=new MutationObserver(()=>{
      if(el.isConnected)return;
      watch.disconnect();resolve();
    });
    watch.observe(document.body,{childList:true});
  });
  function cancel(){
    if(!login)return;
    login.aborted=true;
    login.skip?.click();
  }
  // 不同頁的旅人共用公有歷史，只有正在登入的那位可以接回本次街景。
  async function enter(prepare,warmScene){
    if(active()||document.querySelector("dialog[open]")||!available())return;
    const id=state.id,player=me(),who=player.mode;
    let seen=intro.has(id),saved=false;
    try{saved=!!sessionStorage.getItem(TrailRoute.keyFor(id,who))}catch{}
    try{seen=seen||!!localStorage.getItem(key+".intro."+id)}catch{}
    const route=M.landing({mode:who,at:player.s.at,saved,blocked,started:!!last,seen,
      outer:window.Floor060Entry?.loginPlayed===true,skip:prefs.skip,quiet:motion.matches});
    if(route==="return"){prepare();return}
    if(route==="link"){
      const session=login={focus:document.activeElement,inert:[],skip:null,aborted:false};
      root.classList.add("inFlight");
      for(const el of document.body.children)if(!el.inert&&el.tagName!=="SCRIPT"){
        el.inert=true;session.inert.push(el);
      }
      let error=null,overlay;
      try{
        const finish=window.AincradLogin060.launchLinkStartLogin({
          floorNumber:60,floorTitle:"築夢之城",floorSubtitle:"FLOOR 060 // THE CITY OF DREAMS",
          allowCustomId:false,playerId:player.name||"旅人",muted:prefs.muted||!prefs.effects
        });
        overlay=document.querySelector(".sao-ls-overlay");
        session.skip=overlay.querySelector(".sao-ls-skip");
        overlay.setAttribute("aria-modal","true");
        overlay.setAttribute("aria-label","築夢之城　LINK START");
        session.skip.setAttribute("aria-label","略過登入動畫");
        overlay.dataset.demoAuth="accept";
        session.skip.focus({preventScroll:true});
        // 先讓登入畫面真正呈現，僅向原主線畫布送出程式編譯。繪製與進場仍由 prepare 接手。
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          if(login!==session||session.aborted||!overlay.isConnected||document.hidden)return;
          if(id!==state.id||player!==me()||who!==me().mode)return;
          try{warmScene?.()}catch{/* 原有準備頁會再檢查可用性並保留回讀本。 */}
        }));
        await finish;
        // 官方回傳結果後只能等淡出，轉向時不讓同一觸碰傳到下一幕。
        overlay.dataset.demoAuth="leaving";
        // 官方先回傳結果，淡出後才移除節點與音訊。只在兩者完成之後交棒一次。
        await afterRemoval(overlay);
      }catch(e){error=e;session.skip?.click();overlay?.remove()}
      finally{restoreControls()}
      if(error){problem("LINK START 過場");return}
      // 按返回也會讓官方結束這次動畫。只記在原旅人、原分頁，不把離場當成抵達廣場。
      intro.add(id);
      if(session.aborted||state.id!==id||me()!==player||me().mode!==who||me().s.at!=="plaza")return;
    }else intro.add(id);
    // 準備頁取消不寫檔，真正抵達才由原本 visit() 寫入初遇。
    prepare(route);
  }
  window.addEventListener("hashchange",cancel);
  window.addEventListener("pagehide",cancel);
  const element=(tag,cls,value)=>{
    const line=document.createElement(tag);
    line.className=cls;
    if(value!=null)line.textContent=String(value);
    return line;
  };
  function bookGuide(){
    const p=me();
    if(p.mode==="now")return null;
    const area=TrailRoute.region(p.s);
    if(!area)return null;
    let restored=null;
    try{restored=JSON.parse(sessionStorage.getItem(TrailRoute.keyFor(state.id,p.mode)))}catch{}
    const cam=TrailRoute.camera(area,p.s,restored),sites=area.targets(p.s);
    const here=restored?.region===area.id&&restored?.at===p.s.at;
    const goal=here&&sites.find(t=>t.id===restored.target)||sites[0];
    if(!goal)return null;
    return TownMenuModel.chart(area,cam,sites,goal);
  }
  function locationMap(c){
    let svg=c.atlas?.();
    const host=element("div","townAtlas");
    if(!svg){
      const sketch=c.sketch?.();
      if(!sketch)return null;
      svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
      svg.setAttribute("viewBox","0 0 128 128");
      svg.setAttribute("role","img");
      svg.setAttribute("aria-label","上方為北。白色是腳下位置，金色是目的地。");
      // 圖層只含固定標記和路網計算值。玩家姓名與決策僅寫文字節點。
      svg.innerHTML=sketch.base+sketch.marks;
      host.classList.add("road");
    }
    host.append(svg,element("span","",c.atlas?"北在上方　·　藍箭頭是你":"北在上方　·　白箭頭是你"));
    return host;
  }
  function bookPage(){
    const now=me().mode==="now",go=document.querySelector(now?"[data-street-enter]":"[data-journey]");
    return {era:now?"現城讀本":me().mode==="past"?"圖冊過往":"故事讀本",
      sketch:bookGuide,journal:()=>tool("album"),journalText:"翻開小琉璃的圖冊",
      map:go?()=>go.click():null,mapText:now?"進入現城街坊手帳":"走進主線，查看路標",
      tip:go?"進入 3D 後可在原地轉向、查看目的地。":"此頁沒有步行路線。回到故事或街坊後可查看。",
      home:()=>{if(desk){desk=null;render()}focus($("traveler"));window.scrollTo({top:0,behavior:"instant"})}
    };
  }
  function page(id){
    if(!widget)return;
    const menu=window.AincradMenu060;
    subPage=id==="help"||id==="tools"?id:"";
    const head=id==="help"?["操作手冊","CONTROLS"]:id==="tools"?["觀測工具","OBSERVE"]:M.tabs[id];
    if(!head)return;
    const onSettings=id==="settings";
    widget.render({id,heading:head,nav:!subPage,hasBack:!!subPage,
      html:onSettings?menu.settingsPanel(prefs):"",info:onSettings?hint():"060　·　築夢之城",animate:!motion.matches});
    const body=panel.querySelector("#body-panel");
    body.scrollTop=0;
    if(onSettings){
      const exit=body.querySelector('[data-action="home"]');
      exit.lastChild.textContent="回到本機讀本";
      menu.syncSettings(panel,prefs);
      if(os.matches)body.append(element("p","townNote","裝置已開啟減少動態，將沿用系統的低動態偏好。"));
      return;
    }
    const p=me(),view=currentView(state),c=owner?owner.current():bookPage();
    const data=M.entries({player:p,view,orders:StreetWork.list(),house:TerraceLot.inspect(state),
      privateSlot:p.slot?chapter(p.slot).place:"",place:c.place,era:c.era,route:c.route});
    const canvas=owner?.room.querySelector("canvas"),readings=canvas?.dataset;
    const where=c.place||view.place;
    const tone=c.era+"　／　"+where;
    body.append(element("p","townStrip",tone));
    const list=element("dl","townEntries");
    const fields=rows=>{for(const [name,value] of rows){
      list.append(element("dt","",name),element("dd","",value));
    }};
    const action=(key,label)=>{
      const b=element("button","townGo",label+"　›");
      b.type="button";b.dataset.action=key;body.append(b);
    };
    body.append(list);
    if(Object.hasOwn(data,id)){
      fields(data[id]);
      if(id==="journal"&&c.journal)action("read",c.journalText);
    }else if(id==="map"){
      const chart=locationMap(c);
      if(chart)body.insertBefore(chart,list);
      fields([[c.route?"目的地":"帶路",c.route||c.tip]]);
      if(c.map)action("navigate",c.mapText);
      if(c.route)body.append(element("p","townNote",c.tip));
    }else if(id==="tools"){
      const screen=canvas?canvas.width+" × "+canvas.height:"尚未進入 3D";
      fields([["本機版",version],["當下位置",readings?.position||where],["渲染尺寸",screen],
        ["裝置視窗",window.innerWidth+" × "+window.innerHeight],["目前畫質",menu.quality[prefs.quality]],
        ["動態",motion.matches?"減少":"一般"],["音效",prefs.muted?"靜音":prefs.effects+"%　／　環境 "+prefs.ambient+"%"]]);
      body.append(element("p","townNote","讀取開啟這一頁時的現況。沒有連線或同步其他旅人的資料。"));
    }else{
      fields([["系統選單","點系統或按 P。Esc 回上層，街景會留在原處。"],
        ["轉移廣場","進入 3D 主線，點地點帶路，抵達後再決定怎麼做。"],
        ["移動","WASD 步行，左右鍵轉身。手機可拖曳環視，按住方向鈕移動。"],
        ["背風坪","在完整街景按 G 開圖，E 互動，M 收合路標。室內可使用圖紙查看樓層。"],
        ["聲音","開啟音效後，水岸可聽到水聲。靜音涵蓋登入與街景。"],
        ["本機旅程","切換旅人不會搬走街坊。回讀本可查自己的圖冊與書籤。"]]);
    }
    if(subPage)focus(panel.querySelector(".back"));
  }
  function open(button){
    if(active()||!booted)return;
    const scene=place();
    const top=document.querySelector("dialog[open]");
    if((top&&scene?.room!==top)||(scene&&!scene.allowed()))return;
    previous=button||document.activeElement;
    owner=scene||null;
    owner?.pause();
    page("profile");
    panel.showModal();
    focus(panel.querySelector('[data-action="profile"]'));
    updateAmbient();
  }
  function close(action=""){
    if(!panel.open)return;
    const next=owner,trigger=previous;
    owner=previous=null;subPage="";
    panel.close();
    panel.querySelector("#body-panel").replaceChildren();
    if(next?.room.open)next.resume();
    focus(trigger?.getClientRects().length?trigger:next?.room.querySelector("canvas"));
    if(action){
      const context=next?.room.open?next.current():bookPage();
      const act=action==="home"?context.home:action==="read"?context.journal:context.map;
      act?.();
      if(action==="home"&&["#walk","#trail"].includes(location.hash)){
        // 只在明確選「回到本機讀本」時收回捷徑。遊玩中重新整理仍沿用試走／旅程入口。
        try{history.replaceState(history.state,"",location.href.split("#")[0])}
        catch{location.replace("#book")}
      }
    }
    updateAmbient();
  }
  function back(){
    if(subPage){
      const remember=subPage;
      page("settings");
      const button=panel.querySelector('[data-action="'+remember+'"]');
      button.focus();button.scrollIntoView({block:"nearest"});return;
    }
    close();
  }
  panel.addEventListener("cancel",e=>{e.preventDefault();back()});
  panel.addEventListener("input",e=>{
    const k=e.target.dataset.level;
    if(!["effects","ambient"].includes(k))return;
    window.AincradMenu060.paintVolume(e.target);
    change(k,Number(e.target.value));
  });
  panel.addEventListener("click",e=>{
    const action=e.target.closest("button")?.dataset.action;
    if(!action)return;
    if(action==="back"){back();return}
    if(action==="close"){close();return}
    if(["home","read","navigate"].includes(action)){close(action);return}
    if(action.startsWith("toggle-")){
      const k=action.slice(7);
      change(k,!prefs[k]);
      if(k==="muted")chime(true);
    }else if(action.startsWith("quality-"))change("quality",action.slice(8));
    else page(action);
  });
  window.addEventListener("storage",e=>{
    if(e.key===key||e.key===null){
      cancel();
      if(panel.open)close();
    }
    if(e.key===storageKey||e.key===null){
      prefs=load();apply();
      if(panel.open&&panel.dataset.page==="settings"){
        for(const input of panel.querySelectorAll("[data-level]")){
          input.value=prefs[input.dataset.level];window.AincradMenu060.paintVolume(input);
        }
      }
    }
  });
  document.addEventListener("click",e=>{
    const button=e.target.closest("[data-system]");
    if(button){e.preventDefault();open(button)}
  });
  // 使用原生 dialog 的 Tab、方向鍵、空白與 Enter，阻擋底層行走和數字選擇。
  function intercept(e){
    const down=e.type==="keydown",plain=!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.isComposing;
    const k=e.key.toLowerCase();
    if(login){
      e.stopImmediatePropagation();
      if(plain&&k==="escape"){e.preventDefault();if(down&&!e.repeat)login.skip?.click()}
      else if(plain&&k==="tab"){e.preventDefault();focus(login.skip)}
      else if(!login.skip?.contains(e.target)&&plain)e.preventDefault();
      return;
    }
    if(active()){
      e.stopImmediatePropagation();
      if(panel.open&&plain&&(k==="escape"||k==="p")){
        e.preventDefault();
        if(down&&!e.repeat)back();
      }
      return;
    }
    if(plain&&down&&k==="p"&&!e.repeat&&!e.target.closest?.("input,select,textarea,[contenteditable]")){
      open();
      if(panel.open){e.preventDefault();e.stopImmediatePropagation()}
    }
  }
  for(const type of ["keydown","keyup"])window.addEventListener(type,intercept,true);
  // 流水是本層合成音，不新增媒體或外部請求。只有已解鎖音訊、靠近水岸且可操作時運作。
  let unlocked=false,brook=null,volume=-1;
  function release(){
    if(!brook)return;
    const {noise,lfo,bus,depth,filter}=brook;
    noise.stop();lfo.stop();
    for(const item of [noise,lfo,bus,depth,filter])item.disconnect();
    volume=-1;brook=null;
  }
  function updateAmbient(){
    const h=place();
    if(document.hidden||!unlocked||!h?.river||active()||!level("ambient")){release();return}
    const distance=h.river();
    if(!Number.isFinite(distance)||distance>=7){release();return}
    const next=level("ambient")*(1-Math.max(0,distance)/7);
    if(brook&&Math.abs(next-volume)<.01)return;
    try{
      audio??=new AudioContext();
      if(!brook){
        if(audio.state==="suspended")audio.resume().catch(()=>release());
        const noise=audio.createBufferSource(),filter=audio.createBiquadFilter(),bus=audio.createGain();
        const lfo=audio.createOscillator(),depth=audio.createGain();
        const buffer=audio.createBuffer(1,Math.round(2.6*audio.sampleRate),audio.sampleRate);
        const samples=buffer.getChannelData(0);
        let seed=1731;
        for(let i=0;i<samples.length;i++){
          seed=(Math.imul(seed,1664525)+1013904223)>>>0;
          samples[i]=seed/2147483648-1;
        }
        noise.buffer=buffer;noise.loop=true;
        filter.type="bandpass";filter.frequency.value=596;filter.Q.value=.55;
        lfo.type="sine";lfo.frequency.value=.216;depth.gain.value=155;
        lfo.connect(depth).connect(filter.frequency);
        bus.gain.value=0;noise.connect(filter).connect(bus).connect(audio.destination);
        noise.start();lfo.start();
        brook={noise,lfo,bus,depth,filter};
      }
      volume=next;
      brook.bus.gain.setTargetAtTime(next*.094,audio.currentTime,.18);
    }catch{release()}
  }
  function observe(room,canvas,location){
    if(prefs.show){
      const read=room.querySelector(".townReading"),s=canvas.dataset;
      const message=location+"　"+(s.position||"").replaceAll(","," · ")+"　"+canvas.width+" × "+canvas.height;
      if(read&&read.textContent!==message)read.textContent=message;
    }
    if(room.id==="terrace"&&level("ambient"))updateAmbient();
  }
  const unlock=()=>{
    unlocked=true;
    if(audio?.state==="suspended"&&!prefs.muted)audio.resume().catch(()=>{});
    updateAmbient();
  };
  window.addEventListener("pointerup",unlock,true);
  window.addEventListener("keydown",e=>{if(!e.repeat)unlock()},true);
  window.addEventListener("blur",release);
  window.addEventListener("focus",updateAmbient);
  window.addEventListener("pagehide",release);
  document.addEventListener("visibilitychange",updateAmbient);
  apply();
  return Object.freeze({motion,connect,enter,active,level,observe,release,
    mute:value=>change("muted",value),quality:()=>prefs.quality});
})();
