/**
 * 第 047 層 — 共用觸控 HUD aincrad-hud 接入（Jimmy 2026-12-19 核准）
 * 職責：把 aincrad-hud/action-bridge 的 RFC-0004 動作轉成本層既有輸入狀態，
 * 不改移動/戰鬥邏輯：二段跳與空中衝刺仍走本層原跳躍函式（連按觸發），
 * 閃避鍵短按=閃避（空中=空中衝刺）、長按=衝刺（bridge scheme b）。
 * 共用模組相對 import 不複製（部署 docs/demos/floor-047/，js/ui 退四層到 docs/shared）。
 * fail-soft：?nohud 關閉；非觸控裝置不啟用（?hud=1 可強制，截圖/驗收用）；
 * 載入失敗保留原觸控 HUD。鍵盤不接 bindKeyboard，避免與既有鍵盤處理重複觸發。
 */
let kernel;
const CFG={"joyKind": "joyVec", "sprintFlag": "touchSprint", "camKind": "cam", "pitch": [-0.12, 1.15], "jump": "tryJump", "attack": "tryAttack", "burst": "switch", "burstLabel": ["切換", "Switch"], "promptId": "prompt", "promptTextId": "promptt"};
/** 純邏輯 adapter（可單元測試）：回傳 {dispatch,reset,state}。 */
export function makeAdapter(k,cfg,state={}){
  const axes={forward:0,back:0,left:0,right:0};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function writeJoy(){
    const x=axes.right-axes.left,y=axes.back-axes.forward;
    if(cfg.joyKind==='joy'){k.joy.x=x;k.joy.y=y;k.joy.on=Math.hypot(x,y)>.12;}
    else k.joyVec={x,y,m:Math.hypot(x,y)};
  }
  function clear(){for(const d in axes)axes[d]=0;writeJoy();k[cfg.sprintFlag]=false;}
  function call(name){const fn=k[name];if(typeof fn==='function'){fn();return 'accepted';}return 'unsupported';}
  function dodge(){
    const p=k.player||k.P||{};
    if(p.grounded===false)return call(cfg.jump); // 空中：原函式處理二段跳後空中衝刺
    if(typeof k.bossDodge==='function'){k.bossDodge();return 'accepted';}
    if(typeof globalThis.window!=='undefined'&&window.__boss&&window.__boss.dodge){window.__boss.dodge();return 'accepted';}
    return 'unsupported';
  }
  function burst(){
    if(cfg.burst==='heal')return call('useHeal');
    if(cfg.burst==='guard'){if(typeof k.bossGuard!=='function')return 'unsupported';k.bossGuard(true);setTimeout(()=>k.bossGuard(false),600);return 'accepted';}
    if(typeof globalThis.window!=='undefined'&&window.__boss&&window.__boss.switch){window.__boss.switch();return 'accepted';}
    return call(cfg.attack);
  }
  function dispatch(e){
    if(!e||!e.id)return 'unsupported';
    if(e.id.startsWith('move.')&&e.id!=='move.jump'&&e.id!=='move.sprint'){
      const d=e.id.slice(5);if(!(d in axes))return 'unsupported';
      axes[d]=e.phase==='start'?1:0;writeJoy();return 'accepted';
    }
    switch(e.id){
      case 'camera.look':{
        const dx=e.dx||0,dy=e.dy||0;
        if(cfg.camKind==='cam'){k.cam.yaw-=dx*.0052;k.cam.pitch=clamp(k.cam.pitch+dy*.0042,cfg.pitch[0],cfg.pitch[1]);k.cam.scenic=0;}
        else if(cfg.camKind==='camYaw'){k.camYaw-=dx*.0052;k.camPitch=clamp(k.camPitch+dy*.0042,cfg.pitch[0],cfg.pitch[1]);}
        else{k.P.camTheta-=dx*.0052;k.P.camPitch=clamp(k.P.camPitch+dy*.0042,cfg.pitch[0],cfg.pitch[1]);}
        return 'accepted';}
      case 'world.interact':return e.phase==='fire'?call('doInteract'):'unsupported';
      case 'move.jump':return e.phase==='start'?call(cfg.jump):'accepted';
      case 'combat.attack':case 'combat.skill':return e.phase==='fire'?call(cfg.attack):'unsupported';
      case 'combat.burst':return e.phase==='fire'?burst():'unsupported';
      case 'move.sprint':
        if(e.phase==='tap')return dodge();
        if(e.phase==='hold'){k[cfg.sprintFlag]=true;return 'accepted';}
        if(e.phase==='stop'){k[cfg.sprintFlag]=false;return 'accepted';}
        return 'unsupported';
      case 'ui.back':
        if(k.sharedMenuOpen&&typeof k.closeSharedMenu==='function'){k.closeSharedMenu();return 'accepted';}
        return 'unsupported';
      case 'ui.menu':
        if(typeof k.openSharedMenu==='function'){k.openSharedMenu('profile');return 'accepted';}
        return 'unsupported';
      case 'ui.edit':
        if(state.hud&&state.hud.editLayout){state.hud.editLayout(true);return 'accepted';}
        return 'unsupported';
      default:return 'unsupported';
    }
  }
  return {dispatch,reset:clear,state,axes};
}
export function register(context){kernel=context;kernel.sharedHud=null;}
export async function init(context){
  kernel=context;
  const q=new URLSearchParams(location.search);
  if(q.has('nohud'))return;
  const touch=matchMedia('(pointer:coarse)').matches||'ontouchstart' in window;
  if(!touch&&!q.has('hud'))return; // 桌面保留原操作；?hud=1 強制（驗收截圖）
  try{
    const [hudMod,bridgeMod]=await Promise.all([
      import('../../../../shared/aincrad-hud/hud.js'),
      import('../../../../shared/aincrad-hud/action-bridge.js'),
    ]);
    const state={};
    const adapter=makeAdapter(kernel,CFG,state);
    const bridge=bridgeMod.createActionBridge(adapter,{scheme:'b',holdMs:180,deadzone:.18});
    const hud=hudMod.createTouchHud({bridge});
    state.hud=hud;kernel.sharedHud=hud;
    document.body.classList.add('shared-hud'); // 隱藏原觸控層（css/shared-hud.css）
    hud.setSkills([{id:'slash',label:['劍技','Skill']},{id:'burst',label:CFG.burstLabel}]);
    hud.setWheel([
      {dir:'up',id:'combat.burst',label:CFG.burstLabel},
      {dir:'down',id:'world.interact',label:['互動','Interact']},
      {dir:'left',id:'ui.menu',label:['選單','Menu']},
      {dir:'right',id:'ui.edit',label:['調整按鍵','Edit layout']},
    ]);
    let interactOn=false;
    const tick=()=>{
      const p=kernel.player||kernel.P||{};const max=p.maxhp||p.maxHp||1000;
      hud.setHp(Math.max(0,p.hp??max),max);
      hud.setAnchor(innerWidth/2,innerHeight*.62);
      const el=document.getElementById(CFG.promptId);
      const label=document.getElementById(CFG.promptTextId)?.textContent?.trim();
      const show=!!(el&&label&&getComputedStyle(el).display!=='none'&&getComputedStyle(el).opacity!=='0');
      if(show&&!interactOn){hud.registerInteract({id:'floor',label:[label.slice(0,12),'Interact'],icon:'up'});interactOn=true;}
      else if(!show&&interactOn){hud.unregisterInteract('floor');interactOn=false;}
    };
    tick();setInterval(tick,300);
    console.info('[shared] aincrad-hud 已啟用（?nohud 可關，輪盤右=調整按鍵位置）');
  }catch(e){document.body.classList.remove('shared-hud');console.info('[shared] aincrad-hud 未就緒，保留原觸控 HUD',e);}
}
