"use strict";
// 站在岸上試燈，也能借貨筏的視線回頭看。鏡頭、倒影和吊具讀同一段行程。
const BeaconTools=(()=>{
  const blend=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
  const clamp=x=>Math.max(0,Math.min(1,x));
  const scale=(t,a,b)=>{const k=clamp((t-a)/(b-a));return k*k*(3-2*k)};
  function create(ctx){
    const {get,draw,put,tap,story,canvas,cam,s,show,button,submit,back}=ctx;
    const kit=story.project,c=s.goods.beacon,find=story.tool==="find",sail=story.tool==="sail";
    const keys=kit.keyTimes,end=keys.length-1,done=story.step==="done";
    const heading=kit.head,first=[2.735,1.908,14.282],clock=[14.7,5.932,6.7];
    let pos=find?0:sail?0:2,tested=0,ready=false,lastResult="",playing=false,sealed=false;
    let elapsed=sail||find?keys[0]:keys[1],started=0,request=0,closed=false;
    let surface=null,drag=null,lastBell=-1,stamp="";
    const control=code=>get('#orderBook [data-work="'+code+'"]');
    const note=msg=>{const r=get(".orderReply");if(r)r.textContent=msg};
    const enter=getter=>getter=="left"?"ArrowLeft":getter=="right"?"ArrowRight":"E";
    const pick=(key,label)=>button(key,label,'aria-keyshortcuts="'+enter(key)+'"');
    const status=["過彎前，找岸上的老燈","兩道小窗朝筏上發亮","繫纜柱在身旁掠過","吊架扣住貨捆",
      "青邊木樣升起","木樣運到量尺上方","沿著刻度放下","木樣落穩，吊索已鬆"];
    function focus(){
      const b=[control("left"),control("right"),control("check")];
      if(b.some(row=>row.disabled&&row===document.activeElement))
        (b[2].disabled?b.find(row=>!row.disabled):b[2])?.focus({preventScroll:true});
    }
    function labels(){
      if(closed)return;
      const model=[pos,tested,ready,lastResult,playing,sealed,s.moving,elapsed>keys[0]].join("/");
      if(model===stamp)return;
      stamp=model;
      const a=control("left"),b=control("right"),check=control("check");
      let reading="";
      if(sail){
        a.disabled=playing||pos===0;
        b.disabled=playing||pos===end;
        a.textContent=pos===end?"再走一趟":"前一段";
        b.textContent="下一段";
        check.disabled=!s.moving&&pos<end;
        check.textContent=pos===end?(done?"回到岸上":"去交班"):playing?"先停下":!s.moving?"逐段看":elapsed>keys[0]?"繼續看":"隨筏走";
        reading=(pos+1)+" / "+keys.length+"　"+status[pos];
      }else{
        a.disabled=pos===0;b.disabled=pos===2;
        a.textContent=find?"往高處":"往左轉";b.textContent=find?"往低處":"往右轉";
        check.textContent=find?"就是它":ready?"鎖緊銅銷":"試一次";
        reading=find?["高處亮著的圓盤","繩盤上方的燈罩","腳邊搖晃的金光"][pos]:
          kit.lanes[pos]+"　／　"+(ready?"兩道都亮":lastResult||"待試");
      }
      focus();
      const info=get("#stationReadout");
      if(info&&info.textContent!==reading)info.textContent=reading;
      put("trying",story.tool);
      put("lightStop",pos);put("lightTests",tested);put("lightReady",ready);
      put("sailing",playing);put("moored",sealed);
    }
    function render(){
      if(closed)return;
      c.demo=kit.seconds(elapsed);
      if(!sail&&!find)c.angle=kit.angles[pos];
      if(sail){
        let n=0;
        while(n<end&&elapsed>=keys[n+1]-.0001)n++;
        if(n!==pos||pos===end&&!sealed){
          pos=n;
          if((!playing&&pos===1)||pos===6)tap(pos===6?"tap":"bell");
        }
        sealed=pos===end;
      }
      put("lookClock",elapsed.toFixed(3));
      put("lampBearing",c.angle.toFixed(3));
      put("signal",c.glass?(c.light??kit.glow(elapsed)).toFixed(2):"");
      labels();draw();
    }
    function start(){
      const text=find?"阿澤指的是固定在近岸，能照到繩盤的那一盞。":
        sail?"看一趟進彎、靠岸和卸貨。能暫停，也可逐段看。":
        "想像自己站在筏頭，讓光照向剛入彎的地方。轉一格再試。";
      show("tool",kit.owner+"　／　運材棧橋",story.heading,
        "<p>"+text+'</p><strong id="stationReadout" aria-live="polite"></strong>',
        pick("left","向左")+pick("right","向右")+pick("check","確認"));
      surface=document.createElement("div");surface.setAttribute("aria-hidden","true");
      surface.className="postGesture";
      get("#orderBook").prepend(surface);
      surface.addEventListener("pointerdown",e=>{
        if(closed||drag||e.button!==0||!e.isPrimary)return;
        surface.setPointerCapture(e.pointerId);
        drag={x:e.clientX,y:e.clientY,id:e.pointerId,w:canvas.clientWidth,h:canvas.clientHeight};
      });
      for(const k of ["pointerup","pointercancel","lostpointercapture"])surface.addEventListener(k,e=>{
        if(!drag||e.pointerId!==drag.id)return;
        const p=drag;drag=null;
        if(e.type!=="pointerup"||p.w!==canvas.clientWidth||p.h!==canvas.clientHeight)return;
        const dx=e.clientX-p.x,dy=e.clientY-p.y;
        if(find&&Math.abs(dy)>=28&&Math.abs(dy)>1.3*Math.abs(dx))press(dy>0?"right":"left");
        else if(Math.abs(dx)>=28&&Math.abs(dx)>1.3*Math.abs(dy))press(dx>0?"right":"left");
      });
      render();
    }
    function pause(){
      if(!playing)return;
      playing=false;cancelAnimationFrame(request);request=0;
      note("停在這裡。可以往回看。");labels();
    }
    function tick(now){
      if(!playing||closed)return;
      if(!s.moving||document.hidden){pause();return}
      const dt=Math.min(.083,Math.max(0,(now-started)/1000));
      started=now;
      // 入彎時先讓觀察者認出固定燈，再沿同一位置追著吊具。所有繪圖和燈拍一起變速。
      const rate=.313+.687*scale(elapsed,1.685,3.117);
      elapsed=Math.min(keys[end],elapsed+dt*rate);
      if(elapsed>=keys[end]){request=0;playing=false}
      for(const n of [.679,1.413,2.993,3.727])if(lastBell<n&&elapsed>=n){
        if(n>elapsed-dt-.001)tap("bell");
        lastBell=n;
      }
      render();
      if(playing)request=requestAnimationFrame(tick);
    }
    function advance(key){
      if(key==="check"){
        if(playing){pause();return}
        if(sealed){
          if(done)back();else submit("land","unloaded");
          return;
        }
        if(!s.moving)return;
        note("");playing=true;started=performance.now();labels();
        request=requestAnimationFrame(tick);return;
      }
      if(playing||!(key==="left"||key==="right"))return;
      const i=pos===end&&key==="left"?0:pos+(key==="right"?1:-1);
      if(i<0||i>end)return;
      elapsed=keys[i];lastBell=elapsed-.001;note("");render();
    }
    function press(key){
      if(closed||drag)return;
      if(sail){advance(key);return}
      if(key==="left"||key==="right"){
        const i=pos+(key==="right"?1:-1);
        if(i<0||i>2)return;
        pos=i;ready=false;lastResult="";c.light=null;
        note("");tap(find?"paper":"tap");render();return;
      }
      if(key!=="check")return;
      if(find){
        if(pos===1){submit("locate","upright");return}
        note(pos===0?"那是報時塔，還隔著兩條街。往低處看。":"水一動，它就散了。沿著亮痕往上找。");
      }else{
        if(ready){submit("fix","tested");return}
        const boat=Slipway.cycle(c.demo).boat;
        const t=kit.test(boat,tested,pos);
        ready=t.ready;tested=t.tried;
        c.light=1;
        lastResult=t.lit?"正對筏頭":"只見背板";
        note(!t.lit?(pos===2?"在筏上只看得到背面。往來路轉。":"被側板擋住了。試試再往上游轉。"):
          ready?"兩道窗都看得見。鎖住銅環就能去看回程。":"這裡看得到。換個方向再比一次，再回來鎖緊。");
        tap(t.lit?"bell":"tap");render();
      }
    }
    function key(k){
      const v=({arrowleft:"left",arrowright:"right",e:"check"})[k]||(find&&({arrowup:"left",arrowdown:"right"})[k]);
      if(!v)return false;
      press(v);return true;
    }
    function lens(ratio){
      const t=elapsed,trip=Slipway.cycle(kit.seconds(t)),boat=trip.boat;
      let eye,at,span;
      if(find){
        // 一條視線向東看高塔，一條順著岸燈看，最後轉向水面。
        eye=[-.932,1.553,16.187];
        // 鏡像和燈罩共用座標，沿視線求出鏡像落在河面的實際位置。
        const level=-.35;
        const reflected=blend(eye,[first[0],2*level-first[1],first[2]],(eye[1]-level)/(eye[1]+first[1]-2*level));
        at=[clock,first,reflected][pos];
        span=[.693,.789,.924][pos];
      }else if(!sail){
        // 貨捆在甲板中線，站在外側偏前的位置看兩道窗。
        eye=[boat[0]+.014,1.324,boat[2]-.364];
        at=heading;span=.791;
      }else{
        // 藉貨筏入彎，經過圓燈後把視線留給吊架。貨物落臺，鏡位繞到檢料臺後方。
        const follow=scale(t,1.18,3.644),swing=scale(t,4.301,12.58);
        // 越過引路燈就逐漸留在岸外，不讓取景點跟著船身橫穿燈座。
        const u=boat[0]-1.022;
        const stern=[u<2.636?u:2.636+.941*Math.tanh((u-2.636)/.941),2.156+boat[1],boat[2]+1.422];
        const start=blend(stern,[4.212,2.429,17.78],follow);
        eye=blend(start,[5.252,2.319,12.451],swing);
        const fixed=blend(first,heading,scale(t,.566,1.263));
        at=blend(fixed,[trip.load[0],trip.load[1]+.276,trip.load[2]],scale(t,1.571,3.636));
        span=.993+.145*follow-.349*swing;
      }
      return ctx.frameView(ratio,eye,at,span,cam);
    }
    function dispose(){
      closed=true;playing=false;drag=null;
      cancelAnimationFrame(request);surface?.remove();surface=null;
      c.light=null;c.demo=null;c.angle=kit.angles[c.locked?0:2];
      for(const k of ["trying","lightStop","lightTests","lightReady","sailing","moored","lookClock","lampBearing","signal"])
        delete canvas.dataset[k];
    }
    function motion(){
      if(!s.moving&&playing)pause();
      labels();
    }
    return {start,press,key,lens,pause,motion,dispose};
  }
  return {create};
})();
