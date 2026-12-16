"use strict";
// 共 2。只管理這一幕的時間、字幕和聲音。劇情與存檔由原本的主線控制。
function windowPlay(room,canvas,draw,done){
  const R=WindowRide,max=Math.round(R.duration*R.fps);
  const screen=document.createElement("section");
  screen.className="windowPlay";screen.hidden=true;
  screen.setAttribute("aria-label","往北走的圓窗，開場演出");
  const button=(id,label,attr="")=>'<button type="button" data-film="'+id+'" '+attr+'>'+label+'</button>';
  screen.innerHTML=`
   <div class="reelHead"><small>第 060 層 <em>／</em> 轉移廣場<span>人偶走位示意</span></small>
     ${button("sound","音效關",'aria-pressed="false"')}${button("leave","略過",'aria-keyshortcuts="Escape"')}</div>
   <div class="reelCaption" aria-live="polite" aria-atomic="true" hidden>
     <img src="${demoPlazaSource}" width="1536" height="1024" alt="初遇插圖，小琉璃捧著一盆薄荷">
     <div><b></b><p></p></div>
   </div>
   <div class="reelFooter">
     ${button("play","暫停",'aria-keyshortcuts="Space"')}
     ${button("prev","‹",'aria-label="上一格" title="上一格"')}
     <input type="range" min="0" max="${max}" step="1" value="0" aria-label="開場進度，左右鍵逐格">
     ${button("next","›",'aria-label="下一格" title="下一格"')}<time></time>
   </div>`;
  room.append(screen);
  const find=q=>screen.querySelector(q),ctrl=id=>find('[data-film="'+id+'"]');
  const track=find("input"),caption=find(".reelCaption"),readout=find("time");
  let active=false,playing=false,clock=null,frame=0,t=0,stamp=-1,cue="",heard=0,manual=false;
  let enabled=false,channel=null,clacks=0;
  const silence=()=>{
    if(channel){try{channel.disconnect()}catch{}channel=null}
  };
  function bindSound(){
    if(!enabled)return;
    try{
      audio??=new AudioContext();
      if(audio.state==="suspended")audio.resume().catch(()=>{if(active)setSound(false)});
      if(!channel){
        channel=audio.createGain();channel.gain.value=.76*TownSystem.level("effects");channel.connect(audio.destination);
      }
    }catch{setSound(false)}
  }
  function setSound(ok){
    enabled=ok;
    ctrl("sound").textContent=ok?"音效開":"音效關";
    ctrl("sound").setAttribute("aria-pressed",String(ok));
    if(ok)bindSound();else silence();
  }
  function hit(second){
    if(!enabled||!channel||audio.state!=="running")return;
    const now=audio.currentTime;
    const pairs=second?[[134,.088,.157],[267,.034,.13],[654,.019,.127]]:
       [[162,.083,.148],[392,.036,.102],[713,.017,.072]];
    for(const [f,v,d] of pairs){
      const o=audio.createOscillator(),gain=audio.createGain();
      o.type="triangle";o.frequency.setValueAtTime(f,now);
      o.frequency.exponentialRampToValueAtTime(f*.68,now+d);
      gain.gain.setValueAtTime(.0001,now);
      gain.gain.exponentialRampToValueAtTime(v,now+.004);
      gain.gain.exponentialRampToValueAtTime(.0001,now+d);
      o.connect(gain).connect(channel);o.start(now);o.stop(now+d+.01);
    }
    screen.dataset.contacts=String(++clacks);screen.dataset.contactAt=t.toFixed(4);
  }
  function subtitle(q){
    const next=q.title?"title":q.line>=0?String(q.line):"";
    if(cue===next)return;
    cue=next;caption.hidden=!next;screen.dataset.cue=next;
    if(!next)return;
    const line=q.title?{speaker:"第 060 層",text:"築夢之城"}:firstMeeting[q.line];
    caption.classList.toggle("gesture",!!line.action);caption.classList.toggle("layerTitle",q.title);
    find("img").hidden=q.title;
    find(".reelCaption b").textContent=line.speaker||"小琉璃";
    const words=q.title?line.text:line.action||"「"+line.text+"」";
    const body=find(".reelCaption p");
    body.replaceChildren(...words.split(/(薄荷|先出發|已經|搬家|窗戶|住哪裡|還沒|想好|低頭|懷裡|輕輕|漂亮)/).map((s,i)=>{
      if(i%2===0)return s;
      const run=document.createElement("span");
      run.style.whiteSpace="nowrap";run.textContent=s;
      return run;
    }));
  }
  function paint(){
    if(!active)return;
    const q=R.sample(t,canvas.clientWidth/Math.max(canvas.clientHeight,1));
    draw(q);
    subtitle(q);
    const k=Math.round(t*R.fps);
    if(stamp===k)return;
    stamp=k;
    track.value=k;track.style.setProperty("--played",String(k/max));
    track.setAttribute("aria-valuetext",(k/R.fps).toFixed(2)+" 秒，"+k+" 格");
    readout.textContent=playing?"0:"+String(Math.floor(t)).padStart(2,"0"):"第 "+k+" 格";
    Object.assign(screen.dataset,{frame:k,time:t.toFixed(4),z:q.z.toFixed(5),front:q.rims[0][0].toFixed(5),
      rear:q.rims[1][0].toFixed(5),rope:q.swing.toFixed(5),pitch:q.a.toFixed(5)});
  }
  function animate(now){
    frame=0;if(!active||!playing)return;
    if(document.hidden||!room.open){pause();return}
    const prev=t;
    if(clock!==null)t=Math.min(R.duration,t+Math.max(0,Math.min(.1,(now-clock)/1000)));
    clock=now;
    for(const [i,when] of R.strikes.entries())if(prev<when&&t>=when)hit(i);
    const k=R.lines.findIndex((at,i)=>t>=at+.61&&t<R.lines[i+1]);
    if(k>=0&&prev<R.lines[k]+.61)heard|=1<<k;
    paint();
    if(t>=R.duration){exit(heard===63);return}
    frame=requestAnimationFrame(animate);
  }
  function pause(){
    if(!active)return;
    cancelAnimationFrame(frame);frame=0;playing=false;clock=null;stamp=-1;
    ctrl("play").textContent="繼續";screen.dataset.playing="false";
    silence();paint();
  }
  function resume(){
    if(!active||playing)return;
    if(t>=R.duration){t=0;heard=0}
    clock=null;stamp=-1;playing=true;screen.dataset.playing="true";
    ctrl("play").textContent="暫停";bindSound();paint();frame=requestAnimationFrame(animate);
  }
  function seek(k){
    if(!active)return;
    if(playing)pause();
    t=Math.min(max,Math.max(0,Math.round(k)))/R.fps;
    stamp=-1;paint();
  }
  function exit(complete=false,abandon=false){
    if(!active)return;
    releaseHead();active=false;playing=false;clock=null;
    cancelAnimationFrame(frame);frame=0;silence();
    screen.hidden=true;screen.dataset.playing="false";canvas.tabIndex=0;
    if(!abandon)done({complete,manual});
  }
  function begin(replay,still){
    if(active)return;
    t=0;stamp=-1;cue="reset";heard=0;clacks=0;manual=replay;
    screen.dataset.contacts="0";delete screen.dataset.contactAt;
    screen.dataset.mode=manual?"replay":"visit";
    ctrl("leave").textContent=manual?"回手帳":"略過";
    canvas.tabIndex=-1;active=true;screen.hidden=false;
    setSound(sound);
    if(still){pause();ctrl("play").textContent="播放"}else resume();
    ctrl("play").focus({preventScroll:true});
  }
  function keydown(e){
    if(!active)return;
    const k=e.key;
    if(k==="Escape"||k===" "||k==="ArrowRight"||k==="ArrowLeft"||k==="Home"||k==="End"){
      if(k===" "&&e.target.closest("button")&&e.target!==ctrl("play"))return;
      e.preventDefault();
      if(!e.repeat&&k==="Escape")exit();
      if(!e.repeat&&k===" ")(playing?pause():resume());
      if(k==="ArrowRight"||k==="ArrowLeft")seek(t*R.fps+(k==="ArrowRight"?1:-1));
      if(k==="Home"||k==="End")seek(k==="Home"?0:max);
    }
  }
  screen.addEventListener("click",e=>{
    e.stopPropagation();
    switch(e.target.closest("button")?.dataset.film){
      case "play":playing?pause():resume();break;
      case "sound":TownSystem.mute(enabled);setSound(!enabled);break;
      case "leave":exit();break;
      case "prev":seek(t*R.fps-1);break;
      case "next":seek(t*R.fps+1);break;
    }
  });
  track.addEventListener("input",()=>seek(track.valueAsNumber));
  // 短拖也從指腹中心讀格，起點落在把手內不必先移出它。原生滑桿保留鍵盤和讀屏。
  let finger=null;
  function moveHead(e){
    if(!active||finger!==e.pointerId)return;
    const r=track.getBoundingClientRect();
    const radius=parseFloat(getComputedStyle(track).getPropertyValue("--knob"))/2;
    const k=Math.round((e.clientX-r.left-radius)*max/Math.max(1,r.width-2*radius));
    if(k!==stamp)seek(k);
  }
  function releaseHead(e){
    if(finger===null||(e?.pointerId!==undefined&&finger!==e.pointerId))return;
    const id=finger;finger=null;
    if(track.hasPointerCapture(id))track.releasePointerCapture(id);
  }
  track.addEventListener("pointerdown",e=>{
    if(!active||!e.isPrimary||e.button!==0||finger!==null)return;
    e.preventDefault();
    if(playing)pause();
    track.focus({preventScroll:true});
    finger=e.pointerId;track.setPointerCapture(finger);moveHead(e);
  });
  track.addEventListener("pointermove",moveHead);
  track.addEventListener("pointerup",e=>{moveHead(e);releaseHead(e)});
  for(const type of ["lostpointercapture","pointercancel"])track.addEventListener(type,releaseHead);
  for(const type of ["resize","blur","pagehide"])window.addEventListener(type,releaseHead);
  return {active:()=>active,begin,keydown,paint,pause,exit};
}
