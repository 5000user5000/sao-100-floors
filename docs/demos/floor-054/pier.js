// MIT · ai_assisted: true · human_reviewed: true
import {cast,lakeFish,creel} from './angling.js';
import {L,$} from './hud.js';

export function fishingPier(practice,climate,seed){
  const bag=creel(practice);
  return function fish(close){
    const box=document.createElement('dialog'),hud=$('#hud'),prev=hud.hidden;
    hud.hidden=true;box.id='casting';
    box.innerHTML=`<svg viewBox="0 0 960 540" aria-hidden="true" preserveAspectRatio="none">
      <path stroke="#392730" stroke-width="8"/><path stroke="#e0ab62" stroke-width="4"/><path stroke="#fff4ca" stroke-width="1.4"/>
      <g><ellipse rx="24" ry="6" stroke="#ddffff" stroke-width="2"/><ellipse cy="-6" rx="6" ry="10" fill="#ff7844" stroke="white" stroke-width="2"/><path d="M-5 -4H5" stroke="#193353" stroke-width="4"/></g></svg>
      <section><small></small><strong></strong><div><i></i></div><span></span><br>
      <button type="button"></button><button type="button">Esc　${L('收竿','Leave')}</button></section>`;
    document.body.append(box);box.showModal();
    const [rod,gold,line]=box.querySelectorAll('path'),bob=box.querySelector('g');
    const [retry,quit]=box.querySelectorAll('button'),bar=box.querySelector('i');
    const status=box.querySelector('span'),title=box.querySelector('strong'),label=box.querySelector('small');
    const events=new AbortController();
    let game,climateAtCast,ticket,school,xp,last=0,raf,pressed='',settled=false,credit='',closed=false;
    let lastList='',distance=0;
    function preview(d){
      // The S24 reel changes line length after the strike. Keep the
      // eligibility list tied to the original cast, not to the fish's run.
      const list=school.filter(f=>d>=(f.minCast||0));
      const names=list.map(f=>L(f.name,f.en)).join(' · ');
      if(lastList!==names){
        lastList=names;
        label.textContent=L('星降湖　／　','STARFALL LAKE　／　')+names;
        box.dataset.school=list.map(f=>f.id).join(' ');
      }
    }
    function requestTicket(){
      // Issue when the lure hits the water, not on entering the dialog.
      // Keep this promise even if two input events arrive in one frame.
      return ticket??=bag.issue().catch(()=>null);
    }
    function discard(){
      ticket?.then(id=>id&&bag.cancel(id)).catch(()=>{ /* No reward on cancel. */ });
      ticket=null;
    }
    function begin(){
      climateAtCast=climate();
      ticket=null;pressed='';distance=0;
      xp='…';school=lakeFish(climateAtCast);
      bag.balance().then(n=>{xp=n}).catch(()=>{xp='—'});
      game=cast(climateAtCast,seed??(Math.random()*0xffffffff>>>0));settled=false;credit='';
      preview(1);
      retry.textContent=L('輔助上岸','Assist');
      box.focus();
    }
    function leave(){
      if(closed)return;
      if(!settled)discard();
      closed=true;events.abort();cancelAnimationFrame(raf);game.abort();hud.hidden=prev;
      box.close();box.remove();close();
    }
    function finish(){
      settled=true;
      const r=game.result(),f=school.find(x=>x.id===r.species);
      const reasons={snap:L('魚線斷了','Line broke'),slack:L('線太鬆，魚脫鉤了','Too loose'),spooked:L('搶提三次，魚跑了','Spooked'),missed:L('錯過揚竿','Missed')};
      const grade={poor:L('粗糙','Poor'),normal:L('普通','Normal'),good:L('良好','Good'),perfect:L('極品','Perfect')};
      title.textContent=f?L(f.name,f.en)+'　'+r.size+' cm　'+grade[r.quality]:reasons[r.reason]||L('脫鉤','Escaped');
      retry.textContent=L('再下竿','Cast again');
      if(!f){discard();return}
      retry.disabled=true;
      credit=L('收線中…','Landing…');
      requestTicket().then(async id=>{
        if(!id)throw Error('No cast ticket');
        const ok=await bag.land(id,r);
        credit=ok?(r.status==='skipped'?L('輔助完成','Assist'):L('收進魚簍','Landed'))+
          L('　熟練度 ','　XP ')+(await bag.balance()):L('此竿已結算或失效','Already landed or expired');
      }).catch(()=>{credit=L('魚簍無法儲存','Creel unavailable')}).finally(()=>{retry.disabled=false});
    }
    function step(now){
      if(closed)return;
      const dt=last&&document.hasFocus()&&!document.hidden?Math.min(.1,(now-last)/1000):0;
      last=now;
      const s=game.step(dt),pull=s.phase==='fight',reel=pull&&s.tension>.77;
      if(!distance&&s.distance>0){
        distance=s.distance;
        preview(distance);requestTicket();
      }
      if(s.phase==='cast')preview(Math.max(1,s.aimDistance));
      if(game.done&&!settled)finish();
      if(!game.done){
        title.textContent=({ready:L('按住空白鍵蓄力，放開拋竿','Hold Space, release to cast'),cast:L('放開拋竿','Release to cast'),
          wait:s.spooks?L('提早了，再等浮標沉下','Too soon · wait for a deep dip'):L('輕顫是試咬，等浮標沉下','Ignore nibbles · wait for a deep dip'),
          bite:L('揚竿！按空白鍵','Strike! Press Space'),fight:reel||s.mode==='dart'?L('放手，讓牠游','Release now'):L('按住空白鍵收線','Hold Space to reel')})[s.phase];
      }
      const meter=pull?s.tension:s.power;
      bar.style.width=Math.min(100,meter*100)+'%';bar.style.background=reel?'#ff8564':'#66ecd9';
      status.textContent=game.done?credit:((s.phase==='ready'?L('近拋 1 m 起','Near cast · 1 m min'):
        (s.phase==='cast'?Math.max(1,s.aimDistance):s.distance).toFixed(1)+' m')+'　'+(pull?L('張力 ','Tension ')+Math.round(s.tension*100)+'%':L('熟練度 ','XP ')+xp));
      const bend=pull?s.tension*110:0,x=650-bend*.35,y=145+bend-s.power*(s.phase==='cast'?90:0);
      const bx=475+Math.sin(s.time*(pull?4:1))*(pull?56:9),by=297-s.distance*2+24*s.bobber;
      for(const a of [rod,gold])a.setAttribute('d',`M905 559 Q720 ${150-bend*.25} ${x} ${y}`);
      line.setAttribute('d',`M${x} ${y} Q${bx+50} ${(y+by)/2+42-bend*.46} ${bx} ${by}`);
      bob.setAttribute('transform',`translate(${bx} ${by})`);
      box.querySelector('svg').style.opacity=game.done?0:1;
      box.dataset.phase=s.phase;box.dataset.result=game.result().reason||game.result().status;box.dataset.mode=s.mode||'';
      box.dataset.bob=s.bobber;box.dataset.tension=s.tension;box.dataset.distance=s.distance;
      raf=requestAnimationFrame(step);
    }
    function pause(){
      last=0;
      if(pressed){
        if(game.phase==='cast')begin();
        else game.release();
      }
      pressed='';
    }
    window.addEventListener('blur',pause,{signal:events.signal});
    document.addEventListener('visibilitychange',pause,{signal:events.signal});
    retry.onclick=()=>{
      if(settled){begin();return}
      if(!game.done){
        game.autoComplete();pressed='';
        preview(distance||game.state.distance);
        finish();
      }
    };
    quit.onclick=leave;box.oncancel=e=>{e.preventDefault();leave()};
    box.onkeydown=box.onkeyup=e=>{
      e.stopPropagation();
      if(e.code!=='Space')return;
      e.preventDefault();if(e.repeat)return;
      if(e.type==='keydown'){pressed='Space';game.press()}
      else if(pressed){game.release();pressed=''}
    };
    box.onpointerdown=e=>{if(e.button===0&&!e.target.closest('section')){box.setPointerCapture(e.pointerId);pressed='mouse';game.press()}};
    box.onpointerup=box.onpointercancel=()=>{if(pressed==='mouse'){game.release();pressed=''}};
    begin();raf=requestAnimationFrame(step);
  };
}
