/**
 * 第 56 層 帕尼村與巨樹古道 — NPC 作息與村莊事件（世界大擴充）
 * 職責：13 位 NPC 開門進出建築、室內活動、夜間回家（露露夜井搖籃曲保留）、
 *       瞭望台敲鐘召喚村民/警報演出、商隊護送跟隨、室內對話情境句。
 * 依賴（kernel 共享）：EXP56, P, SFX, buildings, buildingAt, dampAngle, dialogue,
 *   expState, gatekeeper, groundH, lulu, night, npcs, rr, steerActor, stopActor,
 *   subtitle, toast, watchBell
 * 匯出（kernel 共享）：npcSchedule, updateVillageLife, ringBell, dialogueLinesFor,
 *   forceNpcIndoor, luluNightExit, escortState
 *
 * 接入點：dialogue.js 的 updateNPCRoutine 在露露夜間邏輯後呼叫 npcSchedule，
 * 回傳 true 表示本幀作息接管（進屋/室內/集合/護送），false 走原路線巡邏。
 */

let kernel;
let bellEvent = null;

const INDOOR_ACTION = {
  "露露":"pick", "守門人":"chat", "石匠":"chisel", "雲帆商隊領隊":"sort",
  "市集攤主":"sort", "井邊村民":"carry", "洗衣村民":"laundry", "年輕獵人":"inspect",
  "攻略組劍士":"inspect", "驛站馬伕":"carry", "聖龍聯合哨兵":"guard",
};
const WORK_BUILDING = {
  "石匠":"mason-shop", "雲帆商隊領隊":"station-hall", "驛站馬伕":"station-hall",
  "攻略組劍士":"council-lodge",
};

function buildingById(id){
  return (kernel.buildings||[]).find(b=>b.id===id) || null;
}
function homeOf(n){
  if(n.title.includes("東門哨位") || n.title.includes("換班巡邏")) return buildingById("council-lodge");
  if(n.title.includes("要塞前哨")) return null;               // 夜守要塞，不回家
  return buildingById(kernel.EXP56.npcHomes[n.name]);
}
function workOf(n){
  return buildingById(WORK_BUILDING[n.name]) || homeOf(n);
}
function insideBuilding(n){
  return kernel.buildingAt ? kernel.buildingAt(n.pos.x, n.pos.z, n.pos.y) : null;
}

function viaPoints(building, spotKind, reverse){
  const key = "via"+(spotKind||"main").replace(/^./,c=>c.toUpperCase());
  const arr = building && building.spots ? building.spots[key] : null;
  if(!arr || !arr.length) return [];
  return reverse ? arr.slice().reverse() : arr.slice();
}
function exitQueue(building, n, spotKind){
  return viaPoints(building, spotKind || n.sched.spotKind, true)
    .concat([building.spots.doorIn, building.spots.doorOut]);
}
function queueTo(n, points, then){
  n.sched.queue = points.slice();
  n.sched.then = then;
  n.sched.stuck = 0; n.sched.stuckFix = 0;
}
function goIndoor(n, building, spotKind, action, duration){
  if(!building){ n.sched.mode = "route"; return; }
  const prevSpotKind = n.sched.spotKind, prevMode = n.sched.mode;
  n.sched.building = building;
  n.sched.spotKind = spotKind || "main";
  n.sched.indoorAction = action || INDOOR_ACTION[n.name] || "idle";
  n.sched.duration = duration || 24;
  const here = insideBuilding(n);
  const via = viaPoints(building, n.sched.spotKind, false);
  const spot = building.spots[n.sched.spotKind];
  if(here === building && prevMode === "indoor" && prevSpotKind === n.sched.spotKind)
    queueTo(n, [spot], "indoor");
  else if(here === building)
    queueTo(n, viaPoints(building, prevSpotKind, true)
      .concat([building.spots.doorIn], via, [spot]), "indoor");
  else if(here) queueTo(n, exitQueue(here, n, prevSpotKind)
    .concat([building.spots.doorOut, building.spots.doorIn], via, [spot]), "indoor");
  else queueTo(n, [building.spots.doorOut, building.spots.doorIn].concat(via, [spot]), "indoor");
  n.sched.mode = "travel";
}
function goOutdoor(n, after){
  const here = insideBuilding(n) || n.sched.building;
  n.sched.afterOut = after || "route";
  if(here && insideBuilding(n)) queueTo(n, exitQueue(here, n), "outdoor");
  else { n.sched.mode = "route"; n.sched.timer = kernel.rr(50,100); return; }
  n.sched.mode = "travel";
}

/* 沿佇列移動；卡住先繞廣場路點，仍卡住才微傳送到路點（計數供驗證揭露） */
function travel(n, dt){
  const q = n.sched.queue;
  if(!q.length){
    if(n.sched.then === "indoor"){
      n.sched.mode = "indoor";
      n.sched.wait = n.sched.duration;
      n.action = n.sched.indoorAction;
    }else if(n.sched.then === "outdoor"){
      if(n.sched.afterOut === "home") goIndoor(n, homeOf(n), "sleep", "idle", 9999);
      else if(n.sched.afterOut === "work") goIndoor(n, workOf(n), "work", null, kernel.rr(20,32));
      else { n.sched.mode = "route"; n.sched.timer = kernel.rr(55,105); n.wait = 0; }
    }else n.sched.mode = "route";
    return true;
  }
  const t = q[0];
  n.action = "walk";
  const d = kernel.steerActor(n, t.x, t.z, n.speed*1.08, dt,
    {radius:.38, height:n===kernel.lulu?1.25:1.82, stride:n===kernel.lulu?.52:.72});
  const b = insideBuilding(n);
  if(b) n.pos.y = b.floorY;
  if(d < .58){ q.shift(); n.sched.stuck = 0; return true; }
  if(n.moveSpeed < .09 && d > .8){
    n.sched.stuck += dt;
    if(n.sched.stuck > 3.4){
      n.sched.stuck = 0; n.sched.stuckFix++;
      if(n.sched.stuckFix === 1 && !insideBuilding(n)) q.unshift({x:-2, z:1.5});
      else{
        n.pos.x = t.x; n.pos.z = t.z;
        n.pos.y = b ? b.floorY : kernel.groundH(t.x, t.z);
        kernel.schedTeleports = (kernel.schedTeleports||0)+1;
        q.shift();
      }
    }
  }else n.sched.stuck = 0;
  return true;
}

function indoorStay(n, dt, night){
  const b = n.sched.building;
  kernel.stopActor(n, dt, {radius:.38, height:n===kernel.lulu?1.25:1.82});
  if(b) n.pos.y = b.floorY;
  n.action = night && n.sched.spotKind === "sleep" ? "idle" : n.sched.indoorAction;
  const face = b ? b.ry : n.yaw;
  n.yaw = kernel.dampAngle(n.yaw, face, 2.4, dt);
  n.sched.wait -= dt;
  if(night) return true;                       // 夜間待在家裡直到天亮
  if(n.sched.wait <= 0) goOutdoor(n, "route");
  return true;
}

/* 露露夜間若在屋內，先走門口路點出屋，再交回 dialogue 的夜井搖籃曲邏輯 */
function luluNightExit(n, dt){
  if(!n.sched) return false;
  if(n.sched.mode === "travel" && n.sched.then === "outdoor"){ travel(n, dt); return true; }
  const here = insideBuilding(n);
  if(!here) return false;
  n.sched.building = here;
  n.sched.afterOut = "route";
  queueTo(n, exitQueue(here, n), "outdoor");
  n.sched.mode = "travel";
  travel(n, dt);
  return true;
}

/* Gemini 二包夜間建築差異：
   驛站旅人圍茶（領隊+馬伕夜間在驛站大廳茶桌 chat）、
   糧倉巡邏守衛提燈（換班巡邏哨兵夜間繞糧倉巡邏）、石匠鋪熄爐（interiors）。 */
function granaryPatrol(n, dt){
  const b = buildingById("granary"); if(!b) return false;
  if(!n.patrolPts){
    n.patrolPts = [[-4.6,2.6],[4.6,2.6],[4.9,-2.2],[-4.9,-2.2]]
      .map(p=>b.local(p[0],p[1]));
    n.patrolI = 0;
  }
  const t = n.patrolPts[n.patrolI % n.patrolPts.length];
  n.action = "guard";
  const d = kernel.steerActor(n, t.x, t.z, n.speed*.92, dt,
    {radius:.38, height:1.82, stride:.72});
  if(d < .8) n.patrolI++;
  if(n.lanternProp) n.lanternProp.visible = true;
  return true;
}
function stationTea(n, dt){
  const b = buildingById("station-hall"); if(!b) return false;
  const here = insideBuilding(n);
  if(here === b && n.sched.mode === "indoor" && n.sched.spotKind === "main"){
    // 茶桌兩側座位（領隊左、馬伕右），不重疊
    const seat = b.local(n.name==="雲帆商隊領隊" ? -1.4 : 1.4, -2.9);
    const d = Math.hypot(seat.x-n.pos.x, seat.z-n.pos.z);
    if(d > .28){
      n.action = "walk";
      kernel.steerActor(n, seat.x, seat.z, n.speed*.8, dt,
        {radius:.38, height:1.82, stride:.72});
    }else{
      kernel.stopActor(n, dt, {radius:.38, height:1.82});
      n.action = "chat";
      const tea = b.local(0,-2.9);
      n.yaw = kernel.dampAngle(n.yaw, Math.atan2(tea.x-n.pos.x, tea.z-n.pos.z), 3, dt);
    }
    n.pos.y = b.floorY;
    return true;
  }
  if(n.sched.mode !== "travel" || n.sched.building !== b || n.sched.spotKind !== "main")
    goIndoor(n, b, "main", "chat", 9999);
  if(n.sched.mode === "travel") return travel(n, dt);
  return indoorStay(n, dt, true);
}
function npcSchedule(n, dt){
  if(!n.sched) return false;
  const night = kernel.night > .55;
  // 護送任務：商隊領隊跟隨玩家
  if(kernel.escortState && kernel.escortState.stage === "follow" && n.name === "雲帆商隊領隊"){
    const P = kernel.P;
    const d = Math.hypot(P.pos.x-n.pos.x, P.pos.z-n.pos.z);
    if(d > kernel.EXP56.escort.waitDist){
      kernel.stopActor(n, dt, {radius:.38, height:1.82});
      n.action = "chat";
    }else if(d > kernel.EXP56.escort.followDist){
      n.action = "walk";
      kernel.steerActor(n, P.pos.x, P.pos.z, Math.max(n.speed*1.7, 4.6), dt,
        {radius:.38, height:1.82, stride:.72, playerBlock:false});
    }else{
      kernel.stopActor(n, dt, {radius:.38, height:1.82});
      n.action = "idle";
      n.yaw = kernel.dampAngle(n.yaw, Math.atan2(P.pos.x-n.pos.x, P.pos.z-n.pos.z), 4, dt);
    }
    const b = insideBuilding(n); if(b) n.pos.y = b.floorY;
    return true;
  }
  // 鐘聲事件：集合廣場 / 警報回家
  if(bellEvent && n !== kernel.lulu){
    if(bellEvent.type === "gather"){
      if(n.sched.mode !== "gather"){
        const idx = kernel.npcs.indexOf(n);
        const a = idx/kernel.npcs.length*Math.PI*2;
        const spot = {x:-7+Math.cos(a)*4.2, z:1+Math.sin(a)*3.4};
        const here = insideBuilding(n);
        queueTo(n, here ? exitQueue(here, n).concat([spot]) : [spot], "gather");
        n.sched.mode = "travel";
      }
      if(n.sched.mode === "travel" && n.sched.then === "gather"){
        if(!n.sched.queue.length){ n.sched.mode = "gather"; }
        else return travel(n, dt);
      }
      if(n.sched.mode === "gather"){
        kernel.stopActor(n, dt, {radius:.38, height:1.82});
        n.action = "chat";
        n.yaw = kernel.dampAngle(n.yaw, Math.atan2(-7-n.pos.x, 1-n.pos.z), 3, dt);
        return true;
      }
    }else if(bellEvent.type === "alarm" && homeOf(n)){
      if(n.sched.mode !== "indoor" && n.sched.mode !== "travel")
        goIndoor(n, homeOf(n), "main", "inspect", 9999);
      if(n.sched.mode === "travel") return travel(n, dt);
      if(n.sched.mode === "indoor") return indoorStay(n, dt, true);
    }
  }
  if(night){
    if(n === kernel.lulu) return false;        // 露露夜井搖籃曲由 dialogue 原邏輯接管
    if(n.title.includes("要塞前哨")) return false;
    if(n.title.includes("換班巡邏")) return granaryPatrol(n, dt); // 糧倉巡邏提燈
    if(n.name==="雲帆商隊領隊" || n.name==="驛站馬伕") return stationTea(n, dt); // 驛站圍茶
    if(n.title.includes("東門哨位")){
      // 夜間守西門瞭望台下
      const d = Math.hypot(-33-n.pos.x, 7.4-n.pos.z);
      if(d > .7){
        n.action = "walk";
        kernel.steerActor(n, -33, 7.4, n.speed*1.1, dt, {radius:.38, height:1.82});
      }else{
        kernel.stopActor(n, dt, {radius:.38, height:1.82});
        n.action = "guard";
        n.yaw = kernel.dampAngle(n.yaw, -Math.PI/2, 3, dt);
      }
      return true;
    }
    const home = homeOf(n);
    if(!home) return false;
    if(n.sched.mode === "indoor" && n.sched.building === home) return indoorStay(n, dt, true);
    if(n.sched.mode !== "travel" || n.sched.building !== home)
      goIndoor(n, home, "sleep", "idle", 9999);
    if(n.sched.mode === "travel") return travel(n, dt);
    return indoorStay(n, dt, true);
  }
  // 白天：原路線巡邏 + 定時進建築活動
  if(n.sched.mode === "indoor"){
    if(n.sched.spotKind === "sleep"){ goOutdoor(n, "route"); return travel(n, dt); }
    return indoorStay(n, dt, false);
  }
  if(n.sched.mode === "travel") return travel(n, dt);
  if(n.sched.mode === "gather"){ n.sched.mode = "route"; n.sched.timer = kernel.rr(30,60); }
  n.sched.timer -= dt;
  if(n.sched.timer <= 0){
    const b = workOf(n);
    if(b) goIndoor(n, b, b === homeOf(n) ? "main" : "work", null, kernel.rr(20,32));
    else n.sched.timer = kernel.rr(50,90);
    if(n.sched.mode === "travel") return travel(n, dt);
  }
  return false;
}

function ringBell(type){
  bellEvent = {type:type, t: type==="gather" ? 42 : 36};
  if(kernel.watchBell){ kernel.watchBell.swingT = 7; kernel.watchBell.rings++; }
  if(kernel.SFX){
    kernel.SFX.bell(true);
    setTimeout(()=>kernel.SFX && kernel.SFX.bell(true), 950);
    setTimeout(()=>kernel.SFX && kernel.SFX.bell(false), 1900);
  }
  kernel.npcs.forEach(n=>{ if(n.sched && n !== kernel.lulu) n.sched.mode = "route"; });
  if(type === "gather"){
    kernel.toast("警鐘召喚 · 村民往廣場集合", 4);
    kernel.subtitle("守門人", "鐘響了——都到廣場來，聽聽劍士要說什麼。", 4.4);
  }else{
    kernel.toast("警報 · 村民回家避難，哨兵守門", 4.4);
    kernel.subtitle("守門人", "警報！關門、熄燈，別出聲——峽谷那邊有動靜。", 4.6);
    if(kernel.snake && kernel.snake.dead === 0) kernel.snake.roarT = Math.max(kernel.snake.roarT||0, .8);
  }
  return bellEvent;
}

function updateVillageLife(dt){
  // 巡邏提燈只在夜間亮（白天收起）
  const guard = (kernel.npcs||[]).find(v=>v.title.includes("換班巡邏"));
  if(guard && guard.lanternProp) guard.lanternProp.visible = kernel.night>.55;
  if(bellEvent){
    bellEvent.t -= dt;
    if(bellEvent.t <= 0){
      bellEvent = null;
      kernel.npcs.forEach(n=>{
        if(!n.sched) return;
        if(n.sched.mode === "gather"){ n.sched.mode = "route"; n.sched.timer = kernel.rr(35,70); }
        else if(n.sched.mode === "indoor" && kernel.night <= .55 && n.sched.duration > 9000)
          goOutdoor(n, "route");
      });
      kernel.toast("鐘聲散去 · 帕尼村恢復日常", 3.2);
    }
  }
}

/* 室內對話情境句：跟進建築可對話，守門人小屋給搖籃曲線索 */
function dialogueLinesFor(n){
  const b = insideBuilding(n);
  if(!b) return null;
  const base = Array.isArray(n.lines) ? n.lines : (kernel.night>.55 ? n.lines.night : n.lines.day);
  let head = null;
  const night = kernel.night>.55;
  if(night && b.kind === "station")
    head = "夜裡驛站圍茶最暖。茶是五十五層的，故事是五十七層的——坐下喝一杯，再談護送。";
  else if(night && b.kind === "mason")
    head = "爐子熄了，石頭也要睡。夜裡鑿石，聲音會傳到峽谷去——別吵醒牠。";
  else if(night && b.kind === "granary")
    head = "夜裡糧倉有哨兵提燈巡邏。你若聽見腳步聲，別慌，那是自己人。";
  else if(b.kind === "gatekeeper"){
    head = "進來坐，壁爐還熱著。露露的搖籃曲不是哄睡的歌——是她媽媽教她「讓大蛇做夢」的調子。夜裡在井邊聽完三段，再對著井口哼，峽谷的呼吸就會慢下來。";
    if(kernel.expState && !kernel.expState.clueLullaby){
      kernel.expState.clueLullaby = true;
      setTimeout(()=>kernel.toast("取得線索 · 搖籃曲的聽法（井邊聽歌）", 4), 600);
    }
  }
  else if(b.kind === "mason") head = "鋪子裡小心腳邊的石粉。想試鑿石像？牆邊那尊坯子，照節奏敲給我看。";
  else if(b.kind === "granary") head = "糧倉裡說話小聲點，麥子聽得見。箱子要搬去門外貨車，搬滿五箱有工錢。";
  else if(b.kind === "station") head = "驛站大廳裡暖和吧？櫃台能買賣，委託板上掛著護送任務。";
  else if(b.kind === "lodge") head = "宿舍裡別大聲，攻略組輪班睡覺。地圖桌上的兩條路，還在吵。";
  else head = "（屋裡有壁爐的暖意）你跟進來啦？坐一下吧，外面風大。";
  return [head].concat(base.slice(0,2));
}

function forceNpcIndoor(name){
  const n = kernel.npcs.find(v=>v.name===name);
  if(!n || !n.sched) return null;
  goIndoor(n, workOf(n) || homeOf(n), "work", null, 30);
  return n;
}

export function register(context) {
  kernel = context;
  kernel.npcSchedule = npcSchedule;
  kernel.updateVillageLife = updateVillageLife;
  kernel.ringBell = ringBell;
  kernel.dialogueLinesFor = dialogueLinesFor;
  kernel.forceNpcIndoor = forceNpcIndoor;
  kernel.luluNightExit = luluNightExit;
  kernel.escortState = null;
  kernel.schedTeleports = 0;
}

export async function init(context) {
  kernel = context;
  kernel.npcs.forEach((n, i)=>{
    n.sched = {mode:"route", timer:16+i*6.5, queue:[], then:null, building:null,
      spotKind:"main", indoorAction:INDOOR_ACTION[n.name]||"idle",
      duration:24, wait:0, stuck:0, stuckFix:0, afterOut:"route"};
  });
  // 糧倉巡邏守衛提燈（掛右手，夜間顯示）
  const guard = kernel.npcs.find(v=>v.title.includes("換班巡邏"));
  if(guard && kernel.limbSeg){
    const lg = new kernel.THREE.Group();
    lg.add(kernel.limbSeg(c=>{
      c.put(kernel.TOR(.07,.01),kernel.STEELD,0,.14,0,{});
      c.put(kernel.CONE(.11,.09,8),kernel.STEELD,0,.08,0,{});
      c.put(kernel.CYL(.07,.058,.15,8),0xffb95a,0,-.02,0,{});
      c.put(kernel.CYL(.075,.05,.04,8),kernel.STEELD,0,-.11,0,{});}));
    lg.position.set(0,-.5,.08); lg.visible = false;
    guard.armR.el.add(lg); guard.lanternProp = lg;
  }
}
