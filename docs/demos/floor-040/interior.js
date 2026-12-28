// F040 co-creation | AI assisted
import {proceduralAudio} from './score.mjs';
import {showHealth} from './hud.js';
import {partyNames} from './plaza.mjs';
import * as T from 'three';
import {SaoAudioEngine} from '../floor-001/audio-engine.js';
import {clamp} from './jaileum.mjs';
import {swayInstances} from './world.js';
import {actor} from './humanoid.js';
import {warned,attacks,limit,costs,arts,swordPhase,encounter,step,input,threatened,gap,heading,wrap,landings,stairMove,stairTarget,stairsHeight,pillars} from './encounter.mjs';
import {stairwell,chamber,guardian,effects} from './vault.js';


const $=id=>document.getElementById(id);
const bindings={KeyJ:'slash',KeyE:'combo',Space:'roll',KeyQ:'swap',KeyF:'heal',KeyR:'parry'};
const zones={stairs:'塔內 23F · 火炬廊',guard:'獄吏長關口',hall:'整備廳',boss:'典獄長王房',cleared:'上層通道'};
const hint='J 或左鍵短擊，E 三連擊。\n看到紅色扇形時，按 R 彈反、空白鍵翻滾，或按 Q 請 '+partyNames.ally+' 接手。連擊硬直時仍可切換。\n站定可回耐，失衡時用 J 處決，隊友倒地時靠近按 Q 救援。F 使用回復結晶。';
const approach=(a,b,d)=>a+Math.sign(b-a)*Math.min(Math.abs(b-a),d);
const format=n=>Math.max(0,n).toFixed(1)+'s';

export function interior({quest,renderScene,environment,health,renderer,camera,mats,keys,menu,exit,town,score,book}){
  const heldSkills=new Set();
  const rooms={},audio=proceduralAudio(new SaoAudioEngine()),panel=$('panel');
  let zone='',room,f,clock=0,auto=false,hold=false,ending=0;
  let pathIndex=1,visited=new Set(),position,other,walk=0;
  let yaw=0,tilt=.48,radius=6.1,dragged=false;
  let report='',flash=0,sounding=false;
  let proficiency=350;
  const loadout=()=>('單手直劍　'+proficiency+' / 1000　·　三連擊門檻 '+arts.combo.threshold+'\n'+hint)+'\n自由練習　·　開場結晶 ×'+book.crystals+'　·　切換冷卻 5.2 秒';
  const player=actor(),ally=actor(1);
  const foot=new T.Vector3();
  const pointer=$('action'),legend=document.querySelector('footer');
  const regular=legend.textContent;
  const fighting=()=>zone==='guard'||zone==='boss';
  function syncAudio(enabled){
    sounding=enabled;
    score.enable(enabled&&!(zone&&panel.open));
    if(!zone){score.set('plaza');audio.setMuted(true);town.setMuted(!enabled);return}
    town.setMuted(true);
    // Let the battle engine initialize its own effects bus along with its context.
    if(enabled)audio.init();
    audio.setMuted(!enabled);
    score.set(zone,fighting()?f.enemy.phase:1);
  }
  function message(s){
    clearTimeout(flash);$('notice').textContent=s;
    flash=setTimeout(()=>$('notice').textContent='',1450);
  }
  let mission=false;
  function enter(next,main=mission){
    mission=!!next&&main;
    keys.clear();heldSkills.clear();hold=false;auto=false;ending=0;dragged=false;
    $('victory').hidden=true;zone=next;yaw=0;tilt=next==='stairs'?.23:.48;radius=6.1;
    clearTimeout(flash);$('notice').textContent='';
    document.body.classList.toggle('inside',!!zone);
    $('places').disabled=!!zone;
    document.body.classList.toggle('fight',fighting());
    // Outdoor regeneration uses fractions. Carry the displayed HP into integer combat.
    if(!zone)health.hp=health.max;
    else if(fighting())health.hp=Math.ceil(health.hp);
    showHealth(health);
    document.querySelector('header small').textContent=zone?'AINCRAD　 /　迷宮攻略':'AINCRAD　 /　第 40 層';
    legend.textContent=zone?'W A S D　移動　　E　互動／導引　　拖曳　轉向　　Q　重設鏡頭':regular;
    if(!zone){syncAudio(sounding);exit();return}
    $('zone').textContent=(mission?'主線 · ':'練習 · ')+zones[zone];
    $('mark').hidden=true;
    $('impact').style.opacity='0';
    const id=zone==='stairs'?'stairs':zone==='guard'||zone==='hall'?'small':'large';
    if(!rooms[id]){
      const space=id==='stairs'?stairwell(mats):chamber(mats,id==='small');
      if(id!=='stairs'){
        space.foe=guardian(space.scene,id==='small');
        space.fx=effects(space.scene);
      }
      space.scene.environment=environment;space.scene.environmentIntensity=.28;
      rooms[id]=space;
    }
    room=rooms[id];room.scene.add(player.root,ally.root);ally.root.rotation.z=0;
    if(zone==='stairs'){
      visited=new Set();pathIndex=1;
      position={x:-12,y:0,z:12,yaw:Math.PI};
      other={x:-13,y:0,z:13,yaw:Math.PI};
      $('goal').textContent='塔內 23F · 火炬廊';
    }else{
      room.foe.root.visible=fighting();room.gate.visible=zone!=='cleared';room.portal.visible=zone==='cleared';
      if(fighting()){
        room.foe.fracture(0);f=encounter(zone==='guard','',proficiency,health);
        f.hero.aimAssist=$('assistAim').checked;
        f.hero.potions=book.crystals;
        audio.setPhase(1);
        $('segments').innerHTML='<span><i></i></span>'.repeat(f.guard?1:5);
        $('foeTitle').textContent=f.guard?'冷酷的獄吏長':'典獄長布拉肯';
      }else{
        position={x:0,y:0,z:zone==='hall'?3:0,yaw:Math.PI};
        other={x:-2,y:0,z:position.z+.8,yaw:Math.PI};
        room.fx.update(3,{...f,cover:0,result:'win'});
      }
    }
    syncAudio(sounding);
  }
  function quick(){
    menu('迷宮區','進入迷宮會保留目前 HP。重試本場或返回廣場可補滿 HP。',[
      ['塔內 23F · 火炬廊',()=>enter('stairs')],
      ['練習戰鬥 · 冷酷的獄吏長',()=>start(false)],
      ['直接挑戰 · 典獄長布拉肯',()=>start(true)],
      ['取消',()=>{}]
    ]);
  }
  function start(boss){
    menu(boss?'典獄長布拉肯　／　五條血':'冷酷的獄吏長　／　切換練習',
      (boss?'典獄長轉動腳跟時還有一次追擊。等它停頓再連擊。':'擊破獄吏長即可進入整備廳，進入王房會保留剩餘 HP 並補充結晶。')+'\n\n'+loadout(),[
        [boss?'推開王房大門':'迎戰獄吏長',()=>enter(boss?'boss':'guard')],
        ['稍後再戰',()=>{}]
      ]);
  }
  function retry(){
    health.hp=health.max;
    enter(zone);
  }
  function pause(){
    if(panel.open||!zone)return;
    heldSkills.clear();hold=false;auto=false;score.enable(false);
    menu('暫停探索',fighting()?loadout():'已暫停，返回廣場會結束本次迷宮探索。',[
      ['繼續',()=>syncAudio(sounding)],
      ...(!fighting()||!f.result?[['自由鏡頭',()=>$('flight').click()]]:[]),
      ...(fighting()?[['重試本場',retry]]:[]),
      ['返回廣場',()=>enter('')]
    ]);
  }
  function nextPoint(){
    if(zone==='stairs'){
      const [x,z]=landings[pathIndex];return {x,z};
    }
    return {x:0,z:zone==='hall'?-5.2:-18};
  }
  function interact(){
    if(!zone||panel.open||fighting())return;
    if(zone==='stairs' && gap(position,{x:12,z:-20})<3){start(false);return}
    if(zone==='hall'&&gap(position,nextPoint())<3){start(true);return}
    if(zone==='cleared'&&gap(position,nextPoint())<3){
      const summary=mission?'斷鎖通行 · 主線完成':'王房練習結算';
      menu('第 040 層突破','通往第 041 層的道路已開啟。\n'+report+'\n\n'+summary+'\n此試作到出口為止。',[
        ['返回廣場',()=>enter('')],['再次挑戰典獄長',()=>enter('boss')]
      ]);return;
    }
    auto=!auto;dragged=false;
  }
  const dir=()=>{
    const key=(a,b)=>+(keys.has(a)||keys.has(b));
    const forward=key('KeyS','ArrowDown')-key('KeyW','ArrowUp');
    const side=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft');
    const n=Math.hypot(forward,side)||1;
    return {x:(side*Math.cos(yaw)+forward*Math.sin(yaw))/n,z:(forward*Math.cos(yaw)-side*Math.sin(yaw))/n};
  };
  function explore(dt){
    const p=position,dest=nextPoint(),dist=gap(p,dest),direction=dir();
    let {x,z}=direction;
    if(auto){
      x=(dest.x-p.x)/(dist||1);z=(dest.z-p.z)/(dist||1);
      if(!dragged&&dist>.3)yaw+=wrap(Math.atan2(-x,-z)-yaw)*Math.min(1,dt*5.2);
    }
    const speed=auto?Math.min(dt*6.6,dist):dt*(keys.has('ShiftLeft')?8:5);
    const ox=p.x,oz=p.z;
    if(zone==='stairs')stairMove(p,x*speed,z*speed);
    else{
      const bound=zone==='hall'?6.3:19;
      p.x+=x*speed;p.z+=z*speed;
      const k=Math.min(1,bound/(Math.hypot(p.x,p.z)||1));p.x*=k;p.z*=k;
      if(zone==='cleared'){
        for(const c of pillars)if(gap(p,c)<1.33){p.x=ox;p.z=oz}
      }
    }
    const d=Math.hypot(p.x-ox,p.z-oz);
    score.footstep(d>.001,zone==='stairs'?'iron':'slab');
    if(d>.0001){
      p.yaw+=wrap(Math.atan2(p.x-ox,p.z-oz)-p.yaw)*Math.min(1,dt*14);
      walk+=d*1.9;
    }
    if(zone==='stairs'){
      const target=stairTarget(p);
      if(target>pathIndex&&sounding&&!visited.has(target-1))audio.playSwitchCue();
      for(let i=pathIndex;i<target;i++)visited.add(i);
      pathIndex=target;
      room.update(p,visited);
    }
    if(auto&&gap(p,nextPoint())<.25&&(zone!=='stairs'||pathIndex===5)){
      auto=false;interact();
    }
    const delta=gap(p,other),following=delta>1.95;
    if(following){
      const angle=Math.atan2(p.x-other.x,p.z-other.z);
      other.yaw=angle;
      const step=Math.min(delta-1.8,dt*8.5);
      const dx=Math.sin(angle)*step,dz=Math.cos(angle)*step;
      if(zone==='stairs'){
        const old={...other};stairMove(other,dx,dz);
        if(gap(old,other)<.001||delta>5)Object.assign(other,{x:ox,z:oz,y:stairsHeight(ox,oz)});
      }else{other.x+=dx;other.z+=dz}
    }
    for(const [obj,pos,moving] of [[player,p,d>.001],[ally,other,following]]){
      obj.root.position.set(pos.x,pos.y,pos.z);obj.root.rotation.y=pos.yaw;
      obj.pose(clock,walk,+moving);
    }
    const target=nextPoint(),near=gap(p,target)<3;
    const door=zone!=='stairs'||pathIndex===5;
    $('goal').textContent=zone==='stairs'?'監廊　'+Math.round(p.y)+' m':zone==='hall'?'整備完成 · 補給已補滿':'第 041 層出口已開啟';
    $('detail').textContent=zone==='stairs'&&!door?'沿鐵橋自由移動，或按 E 前往獄吏長關口。':zone==='hall'?'前往大門，與 '+partyNames.ally+' 進入王房。':zone==='cleared'?'走入青色光環，結算本次攻略。':'前往監廊盡頭的獄吏長關口。';
    pointer.textContent='E　'+(auto?'停止導引':door&&near?(zone==='stairs'?'進入獄吏長關口':zone==='hall'?'挑戰守層王':'穿越出口'):'跟隨導引');
    $('height').textContent='距目標 '+Math.round(gap(p,target))+' m';
    const c=$('radar').getContext('2d');
    c.clearRect(0,0,340,340);c.save();c.translate(170,170);
    const scale=zone==='stairs'?7:zone==='hall'?16:6;
    if(zone==='stairs'){
      c.beginPath();for(const [x,z] of landings)c.lineTo(x*scale,z*scale);
      c.strokeStyle='#89b7bf';c.lineWidth=16;c.stroke();
    }
    for(const [u,col,r] of [[target,'#ffca66',17],[other,'#f78459',7],[p,'#ffffff',10]]){
      c.beginPath();c.arc(u.x*scale,u.z*scale,r,0,2*Math.PI);c.fillStyle=col;c.fill();
    }
    c.translate(p.x*scale,p.z*scale);c.rotate(yaw);
    c.fillStyle='#f3ffff';c.beginPath();c.moveTo(0,-27);c.lineTo(10,0);c.lineTo(-10,0);c.fill();c.restore();
    aim(p,tilt,radius,false);
  }
  function aim(p,angle,dist,battle){
    if(battle){
      // Centre the combatants vertically, even as the warden closes the gap.
      const limit=innerHeight<=420?.21:.32;
      if(!dragged)angle=Math.min(angle,limit+.14*Math.max(0,1-gap(f.hero,f.enemy)/9));
      if(innerWidth<innerHeight)dist=Math.max(dist,zone==='boss'?11:7);
    }
    const y=(p.y||0)+(battle?(zone==='boss'?(innerHeight<=420?3.68:2.95):1.85):1.18);
    foot.set(p.x,y,p.z);
    const flat=heading(yaw);
    let length=dist*Math.cos(angle);
    if(zone==='stairs'){
      // Keep the camera on the player's side of the gallery walls.
      for(let k=.65;k<length;k+=.25){
        const x=p.x+flat.x*k,z=p.z+flat.z*k;
        if(Math.abs(x)>16||z>15.3||z< -22){
          length=k-.25;break;
        }
      }
    }else{
      // The fabric hangs 1.5 m in front of the wall. Keep the lens inside it.
      const bound=zone==='guard'||zone==='hall'?6.75:19.65;
      for(let k=.15;k<length;k+=.15){
        const x=p.x+flat.x*k,z=p.z+flat.z*k;
        if(Math.hypot(x,z)>bound||bound>10&&pillars.some(c=>Math.hypot(c.x-x,c.z-z)<1.27)){
          length=k-.15;break;
        }
      }
    }
    const squeeze=battle?Math.max(0,dist*Math.cos(angle)-length):0;
    foot.x-=flat.x*squeeze*.32;foot.z-=flat.z*squeeze*.32;
    camera.position.set(p.x+flat.x*length,y+Math.sin(angle)*dist+squeeze*.64,p.z+flat.z*length);
    camera.lookAt(foot);
  }
  function doMove(name){
    if(!fighting()||panel.open||f.result)return;
    input(f,name,dir());
  }
  function updateFight(dt){
    if(!f.result){
      for(const name of heldSkills)doMove(name);
      if(hold||keys.has('KeyJ'))doMove('slash');
      step(f,dt,dir());proficiency=f.hero.proficiency;
    }
    const {hero:h,enemy:e,ally:a}=f;
    for(const event of f.events){
      const {type,value,x,z}=event;
      if(type==='win'||type==='loss'){
        hold=false;ending=type==='win'?3:1.25;
        if(type==='win'){
          $('victory').hidden=false;
          $('lastAttack').textContent='Last Attack · '+partyNames[event.lastAttack]+(f.guard?'':'　／　稱號「斷鎖者」');
        }
        if(type==='win'){room.fx.burst(x,z,78);audio.playPolygonShatter();audio.playVictoryChord()}
      }
      if(type==='sweep'){room.fx.sweep(e,true);audio.playSlash(true)}
      if(type==='parry')audio.playSkillCharge();
      if(type==='snag')message('鎖鏈卡柱　·　破綻 2.6 秒');
      if(type==='stagger'){audio.playParryClang();message('重拳撞柱　·　破綻 2.1 秒')}
      if(type==='deflect'){audio.playParryClang();message('彈反成功　·　露出破綻')}
      if(type==='wind')audio.playSkillCharge();
      if(type==='down')message('失衡　·　靠近按 J 處決');
      if(type==='execute'){room.fx.burst(x,z,42);audio.playHit(true);message('處決　−150')}
      if(type==='fallen')message('隊友倒地　·　靠近後按 Q 救援');
      if(type==='rescue')message('隊友重新加入戰鬥');
      if(type==='hit'||type==='counter'||type==='assist'){
        room.fx.sweep(type==='hit'?h:a,false);room.fx.burst(x,z,11);audio.playHit(value>20);
      }
      if(type==='hurt'){audio.playHit(true);message('受擊　−'+value+' HP')}
      if(type==='swap'){audio.playSwitchCue();message('切換！　'+partyNames.ally+' 進場')}
      if(type==='block'){audio.playParryClang();message('接替成功　·　反擊窗口')}
      if(type==='phase'){audio.setPhase(2);audio.playPhase2Unsheathe();message(value===2?'轉身追擊　·　留意第二擊':'最後階段　·　收招節奏交替')}
      if(type==='heal'){message('回復　＋'+value+' HP');audio.playCrystalHeal()}
      if(type==='miss')message('未命中，靠近並面向敵人');
      if(type==='slash'||type==='combo')audio.playSkillCharge();
      if(type==='hit'||type==='miss')audio.playSlash();
    }
    f.events.length=0;
    score.set(f.result?'hall':zone,e.phase,e.mode==='rest');
    room.foe.root.visible=e.hp>0||ending>1.8;
    for(const [rig,u] of [[player,h],[ally,a],[room.foe,e]]){
      rig.root.position.set(u.x,0,u.z);rig.root.rotation.y=u.yaw;
    }
    if(!f.hitstop||!+$('force').value){
      player.pose(clock,h.stride,h.pace,h);
      ally.pose(clock,a.stride,a.pace,{guard:f.cover>0,move:a.attack?'slash':'',age:.42-a.attack});
      ally.root.rotation.z=a.hp?0:1.45;
      if(!f.result)room.foe.pose(e,clock);
    }
    if(f.result==='win')room.foe.fracture(clamp((3-ending)/1.2,0,1));
    room.fx.update(dt,f);
    room.key.position.set(h.x,6,h.z+1);
    const dist=gap(e,h);
    if(!dragged&&dist>.1)yaw+=wrap(Math.atan2(h.x-e.x,h.z-e.z)-yaw)*Math.min(1,dt*5);
    const near=zone==='guard';
    aim(h,clamp(tilt,.26,.89),clamp(radius+(near?.5:3.4),5,12),true);
    if(!f.result&&f.shake&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const power=f.shake*Number($('force').value)/100;
      camera.translateX(power*Math.sin(clock*143));camera.translateY(power*.55*Math.cos(clock*181));
    }
    const warning=warned(e);
    const tell=$('tell');
    $('balance').hidden=near;$('balance').max=limit(e);$('balance').value=e.posture;
    tell.textContent=f.result==='win'?'擊破':f.result==='loss'?'隊伍撤退':
      e.mode==='down'?(e.executed?'倒地':'J 處決')+' '+format(e.left):warning?(attacks[e.mode]?.name||(e.mode==='turn'?'轉身追擊':'抬肩橫掃'))+'　'+format(e.left)+'　'+(f.cover?partyNames.ally+' 掩護':threatened(f)?'翻滾或切換':'範圍外'):
      e.mode==='rest'?'收招停頓　'+format(e.left)+'　傷害 ×1.35':'接近中　'+dist.toFixed(1)+' m';
    tell.style.color=warning?'#ffbe87':'#a0f2ef';
    $('foeTitle').textContent=near?'冷酷的獄吏長':'典獄長布拉肯';
    $('phase').textContent=near?'MID BOSS':'PHASE '+['','I','II','III'][e.phase];
    $('bossLife').textContent=e.hp+' / '+e.max;
    $('segments').querySelectorAll('i').forEach((el,i)=>el.style.width=clamp(100*e.hp/(e.max/(near?1:5))-i*100,0,100)+'%');
    showHealth(health);
    const phase=swordPhase(h);
    $('allyLife').textContent=a.hp?partyNames.ally+' '+a.hp:(gap(h,a)<=2.8?'Q 救援':'救援 '+Math.ceil(gap(h,a))+'m');
    $('energy').value=h.stamina;
    const state=h.fatigue?'力竭':h.roll?'翻滾中':h.parry?'彈反中':phase==='硬直'?'硬直'+(h.swapCD?'':' · 可切換'):
      phase==='預備'?'劍技預備':phase?arts[h.move].label+' '+h.hit+'/'+arts[h.move].hits.length:h.lock?'收招中':'可行動';
    $('stance').textContent=state+(f.cover?' · 掩護 '+format(f.cover):'');
    $('skillLevel').textContent='單手直劍　'+h.proficiency+' / 1000';
    $('impact').style.opacity=h.flash*3;
    for(const b of document.querySelectorAll('[data-move]')){
      const name=b.dataset.move;
      const cd=name==='swap'&&!a.hp?0:h[name+'CD']||0;
      b.classList.toggle('cool',cd>0||h.stamina<(costs[name]||0)||name==='heal'&&!h.potions||name!=='swap'&&(h.lock>0||h.roll>0));
      const value=cd>0?format(cd):name==='swap'&&!a.hp?'救援':b.dataset.label+(name==='heal'?' ×'+h.potions:'');
      if(b.lastElementChild.textContent!==value)b.lastElementChild.textContent=value;
      b.classList.toggle('active',h.move===name||!!(name==='roll'&&h.roll||name==='parry'&&h.parry||name==='swap'&&f.cover));
    }
    if(ending>0&&(ending-=dt)<=0){
      const boss=zone==='boss';
      report='用時 '+Math.round(f.clock)+' 秒　·　切換 '+f.switches+' 次　·　剩餘 '+h.hp+' HP';
      if(f.result==='loss'){
        menu('隊伍撤退','體力耗盡。可在紅色扇形即將消失時翻滾，或在硬直時按 Q 叫隊友接替。',[
          ['重試本場',retry],['返回廣場',()=>enter('')]
        ]);
      }else if(boss){
        const best=book.clearTime(f.clock,f.lastAttack);
        report+='\nLast Attack · '+partyNames[book.lastAttack]+'　'+book.reward;
        report+='\n'+(best?'新紀錄！　':'')+'王房最佳 '+book.best.toFixed(1)+' 秒';
        if(mission)quest.advance('cleared');
        enter('cleared');message('守層王擊破　·　出口已開啟');
      }else{
        if(mission)quest.advance('guard');
        enter('hall');message('獄吏長已解除　·　進入整備廳');
      }
    }
  }
  for(const b of document.querySelectorAll('[data-move]')){

    b.onpointerdown=ev=>{
      b.setPointerCapture(ev.pointerId);
      if(['slash','combo','parry','roll'].includes(b.dataset.move))heldSkills.add(b.dataset.move);
      doMove(b.dataset.move);
    };
    b.onpointercancel=b.onlostpointercapture=()=>heldSkills.delete(b.dataset.move);
    b.onclick=ev=>{if(!ev.detail)doMove(b.dataset.move)};
  }
  $('quick').onclick=quick;
  panel.addEventListener('cancel',ev=>{
    if(zone&&fighting()&&f.result)ev.preventDefault();
  });
  panel.addEventListener('close',()=>{if(zone&&!panel.open)syncAudio(sounding)});
  addEventListener('blur',()=>{if(!document.body.classList.contains('flying')&&fighting()&&!panel.open&&!f.result)pause()});
  return {
    get active(){return !!zone},
    get scene(){return room?.scene},
    get finished(){return fighting()&&!!f?.result},
    get fighting(){return fighting()},
    enter,interact,pause,syncAudio,
    suspend(on){
      heldSkills.clear();
      hold=false;
      if(audio.ctx&&audio.ctx.state!=='closed'){
        if(on)audio.ctx.suspend().catch(()=>{});
        else if(sounding)audio.ctx.resume().catch(()=>{});
      }
    },
    moveKey(){auto=false},
    key(code){
      if(code==='Escape'){if(!fighting()||!f.result)pause();return}
      if(fighting()){doMove(bindings[code]);return}
      if(code==='KeyE')interact();
      if(code==='KeyQ'){
        const dest=nextPoint();yaw=Math.atan2(position.x-dest.x,position.z-dest.z);dragged=false;
      }
    },
    left(on){hold=on;if(on)doMove('slash')},
    drag(dx,dy){yaw-=dx*.006;dragged=true;tilt=clamp(tilt+dy*.005,.2,1.05)},
    release(){if(fighting())dragged=false},
    zoom(d){radius=clamp(radius+d*.005,3,9)},
    draw(dt){
      if(!panel.open){
        clock+=dt;
        if(fighting())updateFight(dt);else explore(dt);
      }
      for(const group of room.scene.children)if(group.userData.sway)swayInstances(group,clock,1.5);
      score.listen(camera,true);
      renderScene(room.scene);
    }
  };
}
