"use strict";
// 同一份本機世界，角色切換是體驗工具，沒有伺服器身分認證。
const names={a:"禾青",b:"北辰",c:"雨杉"};
const memories=["屋簷下的雨聲","門後的木頭香","廚房的燈"];
const finished=s=>["won","window","signal","end"].includes(s.at);
const fresh=()=>({
  id:"a",schema:3,world:{history:null,retreats:0,gates:0,rewards:0},
  players:Object.fromEntries(Object.entries(names).map(([id,name])=>[id,{
    name,wood:8,coin:10,guild:false,s:opening(),slot:null,mode:"live",
    privateNote:null,claimed:false,helped:false,friend:false
  }]))
});
function context(data){
  const {world,id,players}=data;
  return {world,id,players,player:players[id]};
}
function claim(data){
  const {world:w,id,player:p,players}=context(data);
  if(w.history||p.mode!=="live"||p.s.at!=="won")return false;
  w.history={shop:p.s.shop,keeper:p.s.keeper,by:id};
  w.retreats++;w.gates++;w.rewards++;
  p.claimed=true;p.coin+=3;
  for(const other of Object.values(players))if(other!==p)other.mode="now";
  return true;
}
function decode(data){
  if(!data.schema&&validStory(data.s)){
    if(!finished(data.s)&&finished(data.slot||{}))throw Error();
    const old=data;
    data=fresh();const p=data.players.a;
    p.s=old.s;p.slot=old.slot??null;
    if(finished(p.s)){
      const at=p.s.at;p.s.at="won";claim(data);p.s.at=at;p.helped=at==="end";
    }
  }
  const {world:w,players:ps}=data;
  if(data.schema!==3||!Object.hasOwn(names,data.id)||Object.keys(ps).length!==3)throw Error();
  const done=w.history!==null;
  if([w.retreats,w.gates,w.rewards].some(n=>n!==Number(done)))throw Error();
  if(done&&(!Object.hasOwn(names,w.history.by)||!["fixed","mobile"].includes(w.history.shop)||!["local","guild"].includes(w.history.keeper)))throw Error();
  for(const [id,name] of Object.entries(names)){
    const p=ps[id];
    if(p.name!==name||!validStory(p.s)||(p.slot!==null&&!validStory(p.slot)))throw Error();
    if(!["live","now","past"].includes(p.mode)||(!done&&(p.mode!=="live"||finished(p.s)||p.slot&&finished(p.slot))))throw Error();
    if(done&&p.mode==="live"&&(!finished(p.s)||w.history.by!==id))throw Error();
    if(p.claimed!==(w.history?.by===id)||![null,0,1,2].includes(p.privateNote))throw Error();
    if(![p.coin,p.wood].every(x=>Number.isSafeInteger(x)&&x>=0)||![p.helped,p.friend,p.guild].every(x=>typeof x==="boolean"))throw Error();
  }
  if(window.Wild&&!Wild.valid(w,ps)||window.City&&!City.valid(w,ps)||
    window.Townfolk&&!Townfolk.validSave(w,ps)||window.StreetWork&&!StreetWork.validSave(w,ps))throw Error();
  return data;
}
function liveView(data){
  const {world:w,player:p,players:ps}=context(data),h=w.history;
  const work=u=>(u.city?.work??0)+(u.wild?.work??0);
  const contributors=Object.values(ps).filter(u=>work(u)>0).map(u=>u.name+" "+work(u)+" 次").join("、");
  return {place:"舊址圖冊亭",scene:"final",step:5,title:"今天的築夢鎮",
    text:names[h.by]+"和大家接通棧道後，臨時街撤了一次。"+(h.shop==="fixed"?"工坊留在鎮上教徒。":"工坊跟車隊上路。")+(h.keeper==="local"?"街坊輪值守庫。":"庫門由公會掌鑰。")+
    (contributors?" 累計共建　"+contributors+"。":" 舊屋的位置，如今有一座圖冊亭。"),
    quote:"「"+(p.friend?"老朋友，":"")+p.name+"，"+(p.privateNote===null?"你想從哪裡認出自己的家？":"我記得，你說過，家就是"+memories[p.privateNote]+"。")+
      (p.helped?"那兩下回光，我也記得。":"")+(work(p)?"你幫過鎮上 "+work(p)+" 次。":"")+"」",
    choices:[
      [(p.s.at==="end"?"重讀":p.s.at==="plaza"?"走進":"接續")+"舊址圖冊・過往篇章",()=>{if(p.s.at==="end")p.s=opening();p.mode="past";return "過往篇章只記故事進度。現城不會改變。"}],
      ["和小琉璃說句悄悄話",()=>{privateChat();return "只會記在你的這一頁。"}],
      ["查閱全鎮紀事",()=>"真實撤街 "+w.retreats+" 次　／　061 開通 "+w.gates+" 次　／　首勝獎勵 "+w.rewards+" 次"]
    ]};
}
function currentView(data){
  const {player:p,world:w}=context(data);
  if(p.mode==="now")return liveView(data);
  const v=chapter(p.s);
  if(p.s.at==="end")v.choices.unshift(["回到當前共建城鎮",()=>{p.mode="now"}]);
  if(p.mode==="past"){
    if(p.s.at==="won"){v.title="圖冊裡的鐘聲";v.text="那年，鳥后敗退，第 061 層開通。圖冊記下這一天，現城的門與獎勵都維持原樣。"}
    if(p.s.at!=="end")v.choices.push(["先回現城，保留這一頁",()=>{p.mode="now"}]);
  }
  return v;
}
function afterChoice(data,previous){
  const {player:p,world:w}=context(data);
  if(previous==="boss"&&p.s.at==="won"&&claim(data))return "首次通關。鎮民送來 3 枚紀念幣。";
  if(p.mode==="live"&&p.s.at==="end"&&previous==="signal")p.helped=true;
  if(p.mode==="past"&&p.s.at==="won"&&previous==="boss")return "這是過往的一頁，沒有再次發獎。";
}
