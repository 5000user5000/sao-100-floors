/**
 * 第 47 層 回憶之丘與繁花之城 — 互動系統
 * 職責：互動點、護送任務、靈魂之花事件
 * 來源：原單檔 index.html 第 4514–4643 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：$, ExpansionLogic, FOUNTAIN, GATE, INN, SHRINE, Snd, anim, bouquetMesh, burst, cam, choiceEl, dlgState, flashZone, groundH, makeLabel, npcs, openChoices, openDialogue, pathX, pick, player, quest, rr, setQuest, toast, updateHUD, warpTo
 * 匯出（kernel 共享）：bellCd, bloomEvent, nearestInteract, showBubble, startBloomEvent, wishCd
 */

let kernel;


function nearestInteract(){
  if(kernel.dlgState||kernel.choiceEl||kernel.loreOpen||kernel.exploreOpen||kernel.sharedMenuOpen||kernel.uiPanelOpen)return null;
  const p=kernel.player.pos;let best=null;
  // cand 第 6 參數 y＝互動點高度（室內/樓層點必傳）；未傳以該點地面高度計。
  // 垂直容差 |Δy|<1.8：旅館 2F 不再觸發 1F 門/櫃檯等跨樓層互動。
  function cand(x,z,r,label,fn,y){
    const ty=y===undefined?kernel.groundH(x,z):y;
    if(!kernel.ExpansionLogic.interactHeightOK(kernel.player.y,ty))return;
    const d=Math.hypot(p.x-x,p.z-z);
    if(d<=r&&(!best||d<best.d))best={d,label,fn};
  }
  if(kernel.player.sitting)return {d:0,label:"站起來",fn:()=>{kernel.player.sitting=null;kernel.Snd.ui()}};
  if(kernel.player.lying)return {d:0,label:"起身",fn:()=>{const L=kernel.player.lying;
    kernel.player.lying=null; // 移到床邊站起，避免卡在床體碰撞內
    kernel.player.pos.set(L.x+Math.cos(L.ry)*1.05,0,L.z-Math.sin(L.ry)*1.05);
    kernel.player.y=L.y;kernel.Snd.ui()}};
  for(const n of kernel.npcs){
    if(n.id==="rei"&&kernel.quest.stage===1&&Math.hypot(p.x-kernel.SHRINE.x,p.z-kernel.SHRINE.z)<9)continue;
    cand(n.pos.x,n.pos.z,2.7,"與 "+n.name+" 交談",()=>talkTo(n));
  }
  cand(-5.4,7.5,2.4,"買一束晨露波斯菊（120 Col）",buyFlower);
  cand(kernel.FOUNTAIN.x,kernel.FOUNTAIN.z+6.2,2.6,"對噴泉許願（10 Col）",wishFountain);
  cand(kernel.FOUNTAIN.x,kernel.FOUNTAIN.z-6.2,2.6,"對噴泉許願（10 Col）",wishFountain);
  cand(-20.6,-4,3.2,"敲響教堂鐘",ringBell);
  cand(kernel.GATE.x,kernel.GATE.z-4.6,3.4,"轉移門",openGate);
  cand(kernel.INN.x-7.4,kernel.INN.z,3,"在庭園旅館休息",restInn);
  if(kernel.quest.stage!==2&&!kernel.bloomEvent) /* 綻放中隱藏花床提示，防重複觸發 */
    cand(kernel.SHRINE.x,kernel.SHRINE.z+3.4,3.4,kernel.quest.stage>=3?"凝望靈魂之花":"白石花床",pneumaInteract);
  for(const b of kernel.anim.benches){
    if(Math.hypot(b.x+6.8,b.z-13.4)<1)continue;
    cand(b.x,b.z,1.7,"坐在長椅上看風景",()=>sitBench(b));
  }
  if(kernel.bossInteract)kernel.bossInteract(cand);
  cand(30.5,-44.5,3,"池畔蓮花",()=>{
    kernel.openDialogue("花田池塘","",[
      "蓮花開得正好，水面倒映著整片花田和遠處的迷宮塔。",
      "奧托說，池裡的魚是某個玩家放的，現在已經變成弗洛莉亞的吉祥物了。",
    ]);
  });
  if(kernel.expansionInteract)kernel.expansionInteract(cand); /* 世界擴充：門/特色玩法/探索 */
  return best;
}

function talkTo(n){
  n.talking=true;
  const lines=typeof n.lines==="function"?n.lines():n.lines;
  kernel.openDialogue(n.name,n.title,lines,()=>{
    n.talking=false;
    if(n.id==="rei"&&kernel.quest.stage===0){
      kernel.quest.stage=1;
      kernel.setQuest("靈魂之花","護送玲音前往北邊回憶之丘丘頂");
      kernel.toast("玲音加入了隊伍","PARTY");
      kernel.Snd.ui();
    }else if(kernel.quest.stage===0){
      /* 與岳等居民聊完也要推進目標文字（實玩回報：聊兩次目標不變），指向主線玲音 */
      kernel.setQuest("花之庭園","噴泉邊望著北邊的少女玲音，好像有話想說");
      if(!kernel._questHinted){kernel._questHinted=true;
        kernel.toast("主線目標更新：與玲音交談","QUEST");}
    }
  },n);
}

function buyFlower(){
  if(kernel.player.col<120){kernel.toast("Col 不足","");return}
  kernel.player.col-=120;kernel.player.hasFlower="晨露波斯菊";
  kernel.bouquetMesh.visible=true;
  kernel.$("flowerchip").style.display="flex";kernel.$("flowername").textContent="晨露波斯菊";
  kernel.updateHUD();kernel.Snd.coin();
  kernel.burst(kernel.player.pos.x,kernel.player.y+1.4,kernel.player.pos.z,20,0xffb7cf,1.8,.9,-1,1);
  kernel.toast("獲得「晨露波斯菊」花束","ITEM GET");
}

function wishFountain(){
  if(kernel.wishCd>0){kernel.toast("願望已經收下了，明天再來吧","FOUNTAIN");return}
  if(kernel.player.col<10){kernel.toast("Col 不足","");return}
  kernel.player.col-=10;kernel.wishCd=45;kernel.player.buff=90;kernel.updateHUD();kernel.Snd.coin();
  kernel.burst(kernel.FOUNTAIN.x+kernel.rr(-1,1),1.6,kernel.FOUNTAIN.z+kernel.rr(-1,1),42,0xffe6a8,2.6,1.2,-1.5,2.4);
  kernel.player.hp=Math.min(kernel.player.maxhp,kernel.player.hp+900);kernel.updateHUD();
  kernel.toast("花神的祝福：HP 回復・劍技威力提升","BLESSING");
}

function ringBell(){
  if(kernel.bellCd>0)return;
  kernel.bellCd=3.2;kernel.anim.bellSwing=1;kernel.Snd.bell();
  setTimeout(()=>{kernel.Snd.bell();kernel.anim.bellSwing=1},1250);
  setTimeout(()=>{kernel.Snd.bell();kernel.anim.bellSwing=.9},2500);
  kernel.toast("鐘聲傳遍了整座繁花之城","CHAPEL BELL");
  kernel.anim.birdScatter=6;
  for(const n of kernel.npcs)if(Math.hypot(n.pos.x-kernel.player.pos.x,n.pos.z-kernel.player.pos.z)<26)
    kernel.showBubble(n,kernel.pick(["鐘聲……","今天的鐘聲真清亮。","有人敲鐘了呢。","花瓣都跟著震起來了。"]),2.6);
}

function openGate(){
  kernel.openChoices("弗洛莉亞轉移門",[
    ["回憶之丘・丘腳","HILL OF MEMORIES",()=>kernel.warpTo(kernel.pathX(-30),-28,Math.PI)],
    ["花田池塘","POND",()=>kernel.warpTo(29,-43,2.4)],
    ["巨大花森林・花門","BOSS GATE",()=>kernel.warpTo(0,-114,Math.PI)],
    ["婚禮教堂","CHAPEL",()=>kernel.warpTo(-17,-4,-Math.PI/2)],
    ["庭園旅館","GARDEN INN",()=>kernel.warpTo(17.5,-2,Math.PI/2)],
    ["第 55 層 格朗札姆","GRANZAM",()=>{location.href="../floor-055/"}],
    ["第 56 層 帕尼村","PANI",()=>{location.href="../floor-056/"}],
  ]);
}

function restInn(){
  kernel.player.hp=kernel.player.maxhp;kernel.updateHUD();kernel.Snd.ui();
  kernel.burst(kernel.player.pos.x,kernel.player.y+1.4,kernel.player.pos.z,34,0xa8e8b8,2,1.2,.8,1.4);
  kernel.openDialogue("庭園旅館","",[
    "花茶的香氣、溫室的暖意、遠處隱約的鐘聲。HP 完全回復了。",
    "瑪莉安在櫃檯後揮揮手：「路上小心，花田裡的捕蠅草可不認熟客。」",
  ],null,null,{autoClose:{x:kernel.player.pos.x,z:kernel.player.pos.z}});
}

function sitBench(b){
  kernel.player.sitting=b;
  kernel.player.pos.set(b.x+Math.sin(b.ry)*.05,0,b.z+Math.cos(b.ry)*.05);
  kernel.player.yaw=b.ry;kernel.player.y=kernel.groundH(b.x,b.z);kernel.player.vel.set(0,0,0);
  kernel.cam.yaw=b.ry+Math.PI+.5;kernel.cam.pitch=.14;kernel.cam.dist=6.4;
  kernel.Snd.ui();
  kernel.toast("花瓣落在肩膀上，時間慢了下來","",2200);
}

function pneumaInteract(){
  if(kernel.quest.stage===2||kernel.bloomEvent)return; /* 綻放進行中防重複觸發 */
  if(kernel.quest.stage>=3){
    kernel.openDialogue("靈魂之花","PNEUMA FLOWER",[
      "花還開著，淡淡地發著光。據說它會一直開到下一個主人帶著思念走上來為止。",
      "失去的還能挽回——在艾恩葛朗特，這是多麼奢侈的一句話。",
    ]);return;
  }
  if(kernel.quest.stage===0){
    kernel.openDialogue("白石花床","HILL OF MEMORIES",[
      "白色石床的凹槽裡，一株花苞靜靜睡著，怎麼碰都沒有反應。",
      "靈魂之花只為失去使魔的主人綻放——三天之內，而且主人必須親自在場。",
      "弗洛莉亞的噴泉廣場，好像有個一直望著這座丘的少女。",
    ]);return;
  }
  const rei=kernel.anim.rei;
  if(Math.hypot(rei.pos.x-kernel.SHRINE.x,rei.pos.z-kernel.SHRINE.z)>10){
    kernel.toast("等玲音跟上來——花只為主人綻放","PNEUMA FLOWER");return;
  }
  kernel.startBloomEvent();
}

function startBloomEvent(){
  kernel.quest.stage=2;
  kernel.setQuest("靈魂之花","見證綻放");
  kernel.bloomEvent={t:0,phase:0};
  kernel.anim.pneuma.target=1;
  kernel.Snd.bloom();
  const y=kernel.anim.pneuma.y;
  kernel.burst(kernel.SHRINE.x,y+2.6,kernel.SHRINE.z,90,0xffc4dc,3.6,2.2,.6,2.6);
  kernel.burst(kernel.SHRINE.x,y+2.6,kernel.SHRINE.z,50,0xffe6a8,2.4,2.6,.4,3.2);
  kernel.flashZone("靈魂之花","PNEUMA FLOWER");
}

function showBubble(n,text,secs){
  if(!n.bubbleEl)n.bubbleEl=kernel.makeLabel("bubble");
  n.bubbleEl.textContent=text;n.bubbleT=secs||3;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.nearestInteract = nearestInteract;
  kernel.startBloomEvent = startBloomEvent;
  kernel.showBubble = showBubble;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ---------- 互動 ---------- */
kernel.bellCd = 0;
kernel.wishCd = 0;

kernel.bloomEvent = null;
}
