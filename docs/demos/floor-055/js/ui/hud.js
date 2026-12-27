/**
 * 第 55 層 鋼鐵要塞格朗札姆 — HUD 與任務
 * 職責：血條、提示、任務介面
 * 來源：原單檔 index.html 第 3972–4033 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：$, angDiff, burst, clamp, dlgNPC, dmgNumber, dragon, dummies, initAudio, monsters, npcs, panelOpen, pc, player, rr, say, sfx, trail
 * 匯出（kernel 共享）：applyHit, damagePlayer, gainRep, quest, refreshHUD, setObjective, shake, startAttack, toast
 */

let kernel;
let toastT;


function setObjective(txt){kernel.$("objText").textContent=txt}

function toast(big,small,secs){
  kernel.$("toastBig").textContent=big;kernel.$("toastSmall").textContent=small||"";
  var el=kernel.$("toast");el.style.opacity="1";el.style.transform="translate(-50%,0)";
  clearTimeout(toastT);
  toastT=setTimeout(function(){el.style.opacity="0";el.style.transform="translate(-50%,-8px)"},(secs||3.4)*1000);
}

function refreshHUD(){
  var k=kernel.clamp(kernel.player.hp/kernel.player.maxHp,0,1);
  kernel.$("hpfill").style.width=(k*100)+"%";
  kernel.$("hpfill").style.background=k>0.5?"linear-gradient(180deg,#b8f59a,#58c94e 45%,#2f9e3e)":
    k>0.22?"linear-gradient(180deg,#ffe29a,#e8b23e 45%,#c78a1e)":
    "linear-gradient(180deg,#ffb09a,#e84b3c 45%,#a41f18)";
  kernel.$("hpnum").textContent=Math.max(0,Math.round(kernel.player.hp)).toLocaleString("en-US")+" / "+kernel.player.maxHp.toLocaleString("en-US");
  kernel.$("invHeal").textContent=kernel.player.heal;kernel.$("invIngot").textContent=kernel.player.ingot;
  kernel.$("invCol").textContent=kernel.player.col.toLocaleString("en-US");
  kernel.$("repK").textContent=kernel.player.repK;kernel.$("repD").textContent=kernel.player.repD;
}

function damagePlayer(amount,fromX,fromZ,source,soft){
  if(kernel.player.hp<=0||kernel.player.hurtCd>0&&!soft)return;
  kernel.player.hurtCd=soft?0.15:0.45;
  kernel.player.hp-=amount;
  kernel.dmgNumber(kernel.player.pos.x,kernel.player.pos.y+2.1,kernel.player.pos.z,amount,false);
  kernel.sfx("hurt");kernel.shake=Math.max(kernel.shake,soft?0.18:0.4);
  var dm=kernel.$("dmg");dm.style.transition="none";dm.style.opacity=soft?"0.55":"1";
  requestAnimationFrame(function(){dm.style.transition="opacity .6s";dm.style.opacity="0"});
  if(!soft&&fromX!==undefined){
    var dx=kernel.player.pos.x-fromX,dz=kernel.player.pos.z-fromZ,d=Math.hypot(dx,dz)||1;
    kernel.player.vel.x+=dx/d*5.5;kernel.player.vel.z+=dz/d*5.5;
  }
  if(kernel.player.hp<=0){
    kernel.player.hp=0;kernel.player.deadT=2.6;kernel.sfx("shatter");
    kernel.burst(kernel.player.pos.x,kernel.player.pos.y+1.2,kernel.player.pos.z,70,0x9fd4f0,5,3);
    kernel.pc.g.visible=false;
    kernel.toast("YOU DIED","……在原型裡不會真的死。轉移門廣場重生。",3);
  }
  kernel.refreshHUD();
}

function gainRep(k,d,why){
  kernel.player.repK+=k||0;kernel.player.repD+=d||0;kernel.refreshHUD();
  if(why)kernel.toast(why,(k?"血盟騎士團聲望 +"+k+"　":"")+(d?"神聖龍聯合聲望 +"+d:""),2.6);
}


/* combat */
function startAttack(){
  if(kernel.player.hp<=0||kernel.dlgNPC||kernel.panelOpen)return;
  kernel.initAudio();
  if(kernel.player.atkT>kernel.player.atkDur*0.32)return;
  kernel.player.combo=kernel.player.comboWin>0?(kernel.player.combo+1)%3:0;
  kernel.player.atkDur=[0.4,0.38,0.52][kernel.player.combo]/(kernel.weaponStats?.speedMul||1); /* 武器攻速 */
  kernel.player.atkT=kernel.player.atkDur;kernel.player.hitDone=false;kernel.player.comboWin=0.85;
  kernel.sfx(kernel.player.combo===2?"swing2":"swing");
  /* step into the strike */
  kernel.player.vel.x+=Math.sin(kernel.player.yaw)*(kernel.player.combo===2?4.4:2.6);
  kernel.player.vel.z+=Math.cos(kernel.player.yaw)*(kernel.player.combo===2?4.4:2.6);
  kernel.trail.visible=true;
  kernel.trail.material.uniforms.uCol.value.set(kernel.weaponStats?.trail??(kernel.player.combo===2?0xffc46a:0x7fc8f0)); /* 武器劍光 */
}

function applyHit(){
  var range=3.1*(kernel.weaponStats?.rangeMul||1),arc=1.25,hitAny=false; /* 武器距離 */
  var base=[1500,1650,2400][kernel.player.combo]*(kernel.player.atkMul||1)*(kernel.weaponStats?.dmgMul||1); /* Buff × 武器單發 */
  function inArc(x,z,r){
    var dx=x-kernel.player.pos.x,dz=z-kernel.player.pos.z,d=Math.hypot(dx,dz);
    return d<range+(r||0)&&Math.abs(kernel.angDiff(kernel.player.yaw,Math.atan2(dx,dz)))<arc;
  }
  kernel.monsters.forEach(function(m){
    if(m.dead>0||!inArc(m.x,m.z,0.6))return;
    var crit=Math.random()<0.18;
    var dmg=base*kernel.rr(0.88,1.14)*(crit?1.65:1)*(m.rig.kind==="scorp"?(kernel.weaponStats?.bonus?.armored||1):1); /* 戰錘破甲 */
    m.hp-=dmg;m.stagger=kernel.weaponStats?.staggerMul||1;m.state="chase";hitAny=true;
    kernel.dmgNumber(m.x,2.2,m.z,dmg,crit);
    kernel.burst(m.x,1.3,m.z,crit?22:13,m.rig.kind==="scorp"?0xe8c48a:0xbfe4f6,4.5,2);
    var dx=m.x-kernel.player.pos.x,dz=m.z-kernel.player.pos.z,d=Math.hypot(dx,dz)||1;
    m.x+=dx/d*(kernel.player.combo===2?1.5:0.7);m.z+=dz/d*(kernel.player.combo===2?1.5:0.7);
    kernel.sfx(crit?"crit":"hit");kernel.shake=Math.max(kernel.shake,crit?0.3:0.16);
    if(m.hp<=0){
      m.dead=26;m.rig.g.visible=false;kernel.sfx("shatter");
      kernel.burst(m.x,1.3,m.z,64,0x9fd4f0,6,3.5);
      var col=Math.round(kernel.rr(1800,3400));kernel.player.col+=col;
      kernel.toast("擊破　"+m.def.name,"獲得 "+m.def.xp+"　·　"+col.toLocaleString("en-US")+" 柯爾",2.4);
      kernel.refreshHUD();
    }
  });
  if(kernel.dragon.dead<=0&&inArc(kernel.dragon.x,kernel.dragon.z,3.4)){
    var crit2=Math.random()<0.15,dmg2=base*kernel.rr(0.85,1.1)*(crit2?1.6:1);
    kernel.dragon.hp-=dmg2;hitAny=true;
    if(kernel.dragon.state==="sleep"||kernel.dragon.state==="idle"){kernel.dragon.state="wake";kernel.dragon.t=1.0;kernel.sfx("dragon");}
    if(kernel.player.combo===2)kernel.dragon.stagger=0.7;
    kernel.dmgNumber(kernel.dragon.x,4.4,kernel.dragon.z,dmg2,crit2);
    kernel.burst(kernel.player.pos.x+Math.sin(kernel.player.yaw)*2.4,1.8,kernel.player.pos.z+Math.cos(kernel.player.yaw)*2.4,18,0xcfeaf8,5,2);
    kernel.sfx(crit2?"crit":"hit");kernel.shake=Math.max(kernel.shake,0.24);
    if(kernel.dragon.hp<=0){
      kernel.dragon.dead=90;kernel.dragon.rig.g.visible=false;kernel.dragon.col.off=true;kernel.sfx("shatter");kernel.sfx("dragon");
      kernel.burst(kernel.dragon.x,3.4,kernel.dragon.z,160,0xbfe6fa,9,5);
      kernel.player.ingot+=2;kernel.player.col+=48000;
      kernel.toast("白龍 X'rphan　討伐完成","水晶錠 ×2　·　48,000 柯爾　·　拿去 48 層琳達斯吧。",5);
      kernel.gainRep(3,1);
      kernel.setObjective("白龍已退。帶著水晶錠回城，或從轉移門前往 56 層帕尼村完成護衛委託。");
      kernel.refreshHUD();
    }
  }
  kernel.dummies.forEach(function(dm){
    if(!inArc(dm.x,dm.z,0.2))return;
    dm.wob=1;hitAny=true;kernel.sfx("dummy");
    kernel.dmgNumber(dm.x,2.4,dm.z,base*kernel.rr(0.9,1.1),kernel.player.combo===2);
    kernel.burst(dm.x,1.7,dm.z,10,0xe8d29a,3.4,1.5);
    if(!kernel.quest.trained){kernel.quest.trained=true;
      setTimeout(function(){kernel.say(kernel.npcs[4].label,"腳步對了。第三劍別貪，收得回來才算你的。",3.6)},500);}
  });
  return hitAny;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.setObjective = setObjective;
  kernel.toast = toast;
  kernel.refreshHUD = refreshHUD;
  kernel.damagePlayer = damagePlayer;
  kernel.gainRep = gainRep;
  kernel.startAttack = startAttack;
  kernel.applyHit = applyHit;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ HUD / toast / quest ============ */
kernel.quest = {stage:0,supply:false,board:false,supplyTaken:false};

toastT = null;

kernel.shake = 0;
}
