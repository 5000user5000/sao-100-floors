"use strict";
const version="0.5.20a", prefix="demo060.v04.";
let mode="story";
try{
  if(location.hash==="#trail")sessionStorage.setItem(prefix+"mode","story");
  else if(sessionStorage.getItem(prefix+"mode")==="town")mode="town";
}catch{}
let key=prefix+mode;
const demoPlazaSource="plaza.webp";
const paperSkin=createStoryPaper060(demoPlazaSource);
document.documentElement.style.setProperty("--demo-plaza",'url("'+demoPlazaSource+'")');
const sample=()=>decode({"id": "a", "schema": 3, "world": {"history": {"shop": "fixed", "keeper": "guild", "by": "a"}, "retreats": 1, "gates": 1, "rewards": 1}, "players": {"a": {"name": "禾青", "wood": 8, "coin": 13, "guild": false, "s": {"at": "end", "marks": 7, "light": 2, "ledger": true, "route": true, "shop": "fixed", "keeper": "guild", "bridge": 3, "shadow": 1, "cargo": 1, "relay": false, "fast": false, "boss": false, "cut": false, "delivery": "next", "beat": 2, "installed": true}, "slot": null, "mode": "now", "privateNote": null, "claimed": true, "helped": true, "friend": false}, "b": {"name": "北辰", "wood": 8, "coin": 10, "guild": false, "s": {"at": "plaza", "marks": 0, "light": 0}, "slot": null, "mode": "now", "privateNote": null, "claimed": false, "helped": false, "friend": false}, "c": {"name": "雨杉", "wood": 8, "coin": 10, "guild": false, "s": {"at": "plaza", "marks": 0, "light": 0}, "slot": null, "mode": "now", "privateNote": null, "claimed": false, "helped": false, "friend": false}}});
const initial=()=>mode==="town"?sample():fresh();
const temporary={},views={story:null,town:"city"};

const $=id=>document.getElementById(id);
let sound=false,audio,warning="",last="",blocked=false;
const me=()=>state.players[state.id];
function read(){
  try{
    last=localStorage.getItem(key)||"";
    if(!last)return initial();
    return decode(JSON.parse(last));
  }catch{blocked=true;warning="無法讀取，原檔保留。本次只暫存於記憶體。";return initial()}
}
let state=read();
// 各頁各自保留扮演身分。只有遊戲資料跨頁共用。
let actorKey=key+".traveler";
function rememberActor(){
  try{sessionStorage.setItem(actorKey,state.id)}catch{}
}
try{
  const saved=sessionStorage.getItem(actorKey);
  if(Object.hasOwn(names,saved))state.id=saved;
  rememberActor();
}catch{}
function persist(){
  if(blocked)return;
  try{
    if((localStorage.getItem(key)||"")!==last){const id=state.id;state=read();state.id=id;$("sheet").close();return "另一分頁剛更新，已載入最新進度，請重試。"}
    const next=JSON.stringify(state);
    localStorage.setItem(key,next);last=next;
  }catch{blocked=true;warning="瀏覽器限制儲存。本次只暫存於記憶體。"}
}
function chime(high=false,lost=false){
  if(!sound||!TownSystem.level("effects"))return;
  try{
    audio??=new AudioContext();
    const t=audio.currentTime;
    (lost?[330,220]:high?[659,880]:[392]).forEach((frequency,i)=>{
      const o=audio.createOscillator(),g=audio.createGain(),a=t+i*.23;
      o.frequency.value=frequency;o.connect(g).connect(audio.destination);
      g.gain.setValueAtTime(.0001,a);g.gain.exponentialRampToValueAtTime(.065*TownSystem.level("effects"),a+.015);
      g.gain.exponentialRampToValueAtTime(.0001,a+.55);o.start(a);o.stop(a+.6);
    });
  }catch{sound=false;$("sound").textContent="無音效"}
}
function towerPanel(s){
  const {names,shadow,supply,repair,lost,local,support,fixed,item}=crossingInfo(s);
  const battle=s.at==="boss",open=supply&&!lost;
  const lanes=names.map((name,i)=>{
    const risk=i===shadow;
    const label=repair?(risk?"已收料":"待命"):battle?(s.beat===2?"收翼":risk?"翼影":"空隙"):
      s.bridge===3?"接通":risk?"翼影":lost?"剛失貨":"暢通";
    const css=repair&&risk?"received":label==="翼影"?"risk":label==="暢通"?"clear":"quiet";
    const text=name+" · "+label;
    return open?`<button class="lane ${css}" data-act="${i}" aria-label="圖上出車，${text}">${text}</button>`:
      `<span class="lane ${css}">${text}</span>`;
  });
  const stock=lost?"空車":s.bridge===3?"全段通行":item;
  const info=[fixed?"固定工坊":"移動工坊",stock,local?"街坊"+support:"公會"+support];
  const strip=`<div class="haul"><span>${info[0]} · ${stock}</span><span>${info[2]}</span></div>`;
  return {lanes:'<div class="lanes">'+lanes.join("")+'</div>',strip,
    alt:"北塔棧道，已修通 "+(s.bridge||0)+" 段，"+info.join("，"),open,shadow};
}
function draw(message="",focus=false){
  const p=me(),s=p.s,v=currentView(state),past=p.mode==="past",now=p.mode==="now";
  $("traveler").textContent="旅人・"+p.name;
  $("sheet").open&&$("sheet").querySelector("form button").focus();
  $("local").textContent="v"+version+"　·　"+(warning||"本機自動保存　／　機制原型");
  if(!now)desk=null;
  if(desk){showDesk(message);return}
  const panel=v.scene==="tower"?towerPanel(s):null;
  const route=!now&&TrailRoute.region(s);
  const stamp=(past?"過往篇章":now?"現城":"築夢鎮")+"　／　"+(v.scene==="plaza"?"鋼鐵要塞":"功能示意圖");
  const choices=v.choices.map(([name],i)=>{
    const path=s.at==="boss"?" dodge":panel?.open&&i<2?(i===panel.shadow?" danger":" safe"):"";
    return `<button class="choice${path}" data-act="${i}"><small>${i+1}</small>${name}</button>`;
  }).join("");
  $("book").innerHTML=(now?hub():"")+`<article class="spread${panel?" tower":v.scene==="plaza"?" meeting":""}"><figure>
    <div class="art" role="${panel?'group':'img'}" aria-label="${panel?.alt||v.place}">${v.scene==="plaza"?'<img src="'+demoPlazaSource+'" width="1536" height="1024" alt="銀白短髮的小琉璃雙手捧著薄荷，車伕載著藍色圓窗走過鋼拱下的街道。">':paperSkin.paint(v.scene,now?{...state.world.history,installed:true,light:2}:s)}${panel?.lanes||""}</div>${panel?.strip||""}
    <figcaption class="sceneBar"><span class="place">${route&&past?"過往篇章 · ":"◇　"}${v.place}</span>${route?'<button class="trail-enter" data-journey type="button">走進主線　3D ›</button>':now?'<button class="trail-enter" data-street-enter type="button">街坊手帳　3D ›</button>':"<small>"+stamp+"</small>"}</figcaption>
    </figure><section class="copy"><div class="kicker">${past?"過往篇章":now?"舊街的新日子":"拆城那天"}　／　${["壹　找地","貳　蓋家","參　交鑰匙","肆　上塔","伍　回鎮"][v.step-1]}</div>
    <h1>${v.title}</h1><p tabindex="-1">${v.text}</p><blockquote>${v.quote}</blockquote>
    ${!now&&s.at==="window"&&s.showTicket?`<aside class="ticket" aria-label="琉璃汐城舊貨籤">
      <strong>第 058 層　琉璃汐城</strong><br>海鹽結晶群青玻璃　／　圓窗一扇
      <div>中立商會　·　黃銅天平火漆印</div>
      <small>背面用鉛筆補了一行字。「再裝回去時，這一面朝街。」</small>
    </aside>`:""}
    <div class="status" role="status">${typeof message==="string"?message:"　"}</div><div class="choices">${choices}</div>
    <div class="steps" aria-hidden="true">${[1,2,3,4,5].map(n=>'<i class="'+(n===v.step?'now':n<v.step?'on':'')+'"></i>').join("")}</div>
    </section></article>`;
  if(focus&&!$("sheet").open){
    const target=s.at==="boss"?".copy p":panel?.open?".choice.safe":".choice";
    document.querySelector(target)?.focus();
  }
}
function act(i){
  if(desk)return;
  const before=me().s.at,option=currentView(state).choices[i];
  if(!option)return;
  const result=option[1](),msg=afterChoice(state,before)||result;
  const s=me().s;
  chime(s.light===2&&["reply","end"].includes(s.at)||before==="repair"&&s.at!=="repair",before==="supply"&&s.at==="supply"&&!s.cargo);
  const notice=persist();
  // 追上車伕只增加一則回話，不替旅人選路，也不重建剛讀完的初遇。
  if(!notice&&!blocked&&before==="plaza"&&i===1&&s.at==="plaza"){
    const feedback=document.querySelector(".meeting .status");
    if(feedback){
      feedback.textContent=msg;
      const replies=feedback.nextElementSibling;
      // 車伕回答後仍能看見回去陪她的路，特大字時先保留訊息開頭。
      const full=replies.getBoundingClientRect().bottom-feedback.getBoundingClientRect().top;
      if(full+18<=innerHeight)replies.scrollIntoView({block:"nearest"});
      else feedback.scrollIntoView({block:"start"});
      return msg;
    }
  }
  render(notice||msg,!document.querySelector("#journey[open]"));
  return notice||msg||warning||"";
}
function openSheet(title,body){
  $("paper").innerHTML='<h2 id="sheetTitle">'+title+'</h2>'+body;
  if(!$("sheet").open)$("sheet").showModal();
}
function streetAlbum(){
  if(!StreetWork.open(state))return "";
  const sheets=StreetWork.list().map(job=>{
    const row=me().orders?.[job.id];
    if(row?.step!=="done")return "";
    return "<li><b>"+job.owner+"　／　"+job.titles[row.plan]+"</b><br>"+job.title+"</li>";
  }).join("");
  return sheets?'<section id="streetAlbum"><h3>'+me().name+'的街坊圖樣</h3><ul>'+sheets+'</ul></section>':"";
}
function tool(name){
  const p=me(),s=p.s;
  switch(name){
    case "switch":openSheet("同一座城，三位旅人",'<p>本機模擬，使用同一瀏覽器的人可以切換角色。沒有登入或加密保護。</p>'+Object.keys(names).map(id=>'<button data-who="'+id+'">'+names[id]+(state.id===id?"・目前":"")+'</button>').join(""));break;
    case "album":
      openSheet("小琉璃的圖冊",'<p>轉移廣場 → 西北舊街 → 背風坪 → 東倉 → 北塔 → 回家</p><ol>'+traces.map((t,i)=>"<li>"+(s.marks&(1<<i)?t:"還沒拓印的門檻")+"</li>").join("")+'</ol><p>回光　'+(s.light||0)+' / 2</p><p>'+(s.shop==="fixed"?"固定工坊":s.shop?"移動工坊":"工坊尚未放樣")+"　"+(s.keeper==="local"?"居民輪值":s.keeper?"公會掌鑰":"")+'</p>'+streetAlbum());break;
    case "sound":TownSystem.mute(sound);chime(true);break;
    case "save":if(p.mode==="now")return openSheet("現城已自動保存","共建成果隨操作保存。書籤只記故事，讀取不會回退城鎮。");if(p.slot)return openSheet("替換書籤？","<p>原位置在"+chapter(p.slot).place+"。</p><button data-tool='write'>改記在這裡</button>");
    case "write":p.slot=structuredClone(s);$("sheet").close();render(persist()||"已在"+chapter(s).place+"夾好書籤。");break;
    case "load":openSheet("讀取書籤",p.slot?"<p>回到"+chapter(p.slot).place+"，只取代個人故事進度。城鎮不回退。</p><button data-tool='restore'>回到這一頁</button>":"還沒放書籤，先按「存檔」。");break;
    case "restore":if(p.slot){p.s=structuredClone(p.slot);p.mode=state.world.history?"past":"live";$("sheet").close();render(persist()||"書籤停在這一頁。")}break;
  }
}
function privateChat(){
  openSheet(me().name+"的悄悄話",'<p>「你想從哪裡認出自己的家？」</p>'+memories.map((m,i)=>'<button data-note="'+i+'">'+m+'</button>').join(""));
}
window.addEventListener("storage",e=>{
  if(e.key!==key||blocked)return;
  const id=state.id;state=read();state.id=id;$("sheet").close();
  const draft=document.querySelector('#terrace[open] canvas[data-draft="true"]');
  render("另一頁更新了城鎮，已保留你的角色。"+(draft?"未確認的草圖已撤回，沒有扣料。":""));
});
document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b||b.disabled)return;
  if(b.dataset.who){desk=null;state.id=b.dataset.who;rememberActor();$("sheet").close();render(persist()||("換成"+me().name+"的旅程。"));return}
  if(b.dataset.note!==undefined){me().privateNote=+b.dataset.note;me().friend=true;$("sheet").close();render(persist()||"小琉璃輕輕點了頭。");return}
  if(["desk","city","wild","people"].some(k=>Object.hasOwn(b.dataset,k))){deskAction(b);return}
  if(b.dataset.tool)tool(b.dataset.tool);
  else if(b.dataset.act!==undefined)act(+b.dataset.act);
});
document.addEventListener("keydown",e=>{
  if(!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!document.querySelector("dialog[open]")&&/^[1-9]$/.test(e.key))act(+e.key-1);
});

function render(message="",focus=false){
  draw(message,focus);
  paperSkin.decorate(currentView(state),me().s);
  const town=mode==="town";
  $("storyMode").setAttribute("aria-pressed",String(!town));
  $("townMode").setAttribute("aria-pressed",String(town));
  const art=document.querySelector(".art img")?"機制原型":desk?"地圖為示意":"場景為示意";
  $("legend").textContent=(town?"通關示範城":"故事旅程")+" · "+(warning||"分開存檔")+" · "+art;
}
function enterMode(){
  desk=inTown()?views[mode]:null;
  render();
}
function changeMode(next){
  if(next===mode||document.querySelector('dialog[open]'))return;
  if(!["story","town"].includes(next))return;
  if(next==="town"&&location.hash==="#trail"){
    try{history.replaceState(null,"",location.href.split("#")[0])}
    catch{location.hash=""}
  }
  views[mode]=desk;
  if(blocked)temporary[mode]={state,warning};
  mode=next;
  key=prefix+mode;
  actorKey=key+".traveler";
  blocked=false;
  last=warning="";
  if(temporary[mode]){
    ({state,warning}=temporary[mode]);blocked=true;
  }else{
    state=read();
    try{
      const actor=sessionStorage.getItem(actorKey);
      if(Object.hasOwn(names,actor))state.id=actor;
    }catch{}
    rememberActor();
  }
  try{sessionStorage.setItem(prefix+"mode",mode)}catch{}
  enterMode();
  window.scrollTo(0,0);
}
$("storyMode").onclick=()=>changeMode("story");
$("townMode").onclick=()=>changeMode("town");
window.addEventListener("hashchange",()=>{if(location.hash==="#trail")changeMode("story")});
enterMode();
