"use strict";
// 兩個現場操作共用入口的攝影機、靜音、減少動態及回到原位。試紙和試拉都不會自動交件。
const LetterTools=(()=>{
  function create(ctx){
    const {get,draw,put,tap,story,canvas,cam,s,show,button,submit,back}=ctx;
    const kit=story.project,c=s.goods.paper,testing=story.tool==="rain",done=story.step==="done";
    let sheet=kit.sample(),timer=0,moving=false,closed=false,grips=0,open=false;
    let surface=null,contact=null;
    const direction=sign=>sign===1?"石階 → 巷口":"巷口 → 石階",positions=["靠石階","窗正中","靠巷口"];
    const control=k=>get('#orderBook [data-work="'+k+'"]');
    const note=txt=>{const a=get(".orderReply");if(a)a.textContent=txt};
    function update(){
      if(closed)return;
      let progress="",action="";
      if(testing){
        const scored=sheet.checked===3;
        progress=positions[sheet.place]+"　／　"+(scored?"兩面都乾":sheet.wet?"紙邊濕了":direction(sheet.dir));
        action=scored?"收下乾紙":sheet.wet?"換試紙":sheet.checked?"試反向":"試一次";
        control("left").disabled=sheet.place===0;
        control("right").disabled=sheet.place===2;
        put("paperSite",sheet.place);put("paperSides",sheet.checked);put("stain",sheet.wet);
      }else{
        const tested=grips===3&&!open;
        progress=(open?"木匣已拉開":"木匣已收回")+"　／　"+(done?"朱印還在":(grips&1?"上已試":"上未試")+"　"+(grips&2?"下已試":"下未試"));
        action=open?"推回去":done?"回到窗前":tested?"收下試紙":"等試拉";
        for(const [key,label] of [["high","上"],["low","下"]]){
          control(key).textContent="拉"+label+"把手";
          control(key).disabled=open;
        }
        control("check").disabled=!(open||done||tested);
        put("grips",grips);put("drawer",open?"open":"shut");
      }
      const cue=get("#stationReadout");
      if(cue)cue.textContent=progress;
      control("check").textContent=action;
      if(document.activeElement?.disabled)(control("check").disabled?control(grips&1?"low":"high"):control("check")).focus({preventScroll:true});
      put("trying",story.tool);put("adjusting",moving);
    }
    function start(){
      const head=testing?"左右拖紙或按鍵移夾。點紙試兩面風。":done?"點把手拉開或推回，信仍然封著。":"點上、下把手各拉一次，再推回去。";
      const left=testing?button("left","往左移",'aria-keyshortcuts="ArrowLeft"'):button("high","高把手拉",'aria-keyshortcuts="ArrowUp"');
      const right=testing?button("right","往右移",'aria-keyshortcuts="ArrowRight"'):button("low","低把手拉",'aria-keyshortcuts="ArrowDown"');
      show("tool",kit.owner+"　／　北巷 · 曬紙窗",story.heading,
        '<p>'+head+'</p><strong id="stationReadout" aria-live="polite"></strong>',
        left+right+button("check","試一次",'aria-keyshortcuts="E"'));
      surface=document.createElement("div");surface.className="postGesture";surface.setAttribute("aria-hidden","true");
      const host=get("#orderBook");host.prepend(surface);
      surface.addEventListener("pointerdown",grab);
      surface.addEventListener("pointermove",drag);
      for(const name of ["pointerup","pointercancel","lostpointercapture"])surface.addEventListener(name,release);
      if(testing)c.slot=kit.siteOffset(sheet.place);
      update();draw();
    }
    function action(ms,paint,end){
      if(closed||moving)return;
      moving=true;put("adjusting",true);
      const began=performance.now();
      function frame(now){
        if(closed)return;
        const t=s.moving?Math.min(1,(now-began)/ms):1;
        paint(t);draw();
        if(t>=1){
          moving=false;timer=0;end();
          update();draw();return;
        }
        timer=requestAnimationFrame(frame);
      }
      frame(began);
    }
    function shift(n){
      const next=sheet.place+n;
      if(next<0||next>2)return;
      const first=c.slot,target=kit.siteOffset(next);
      sheet={...kit.sample(),place:next};
      c.wet=0;c.gust=0;note("");tap("paper");
      action(270,t=>{c.slot=first+(target-first)*t*t*(3-2*t)},()=>{c.slot=target});
    }
    function rain(){
      if(sheet.checked===3){submit("bring","dry");return}
      if(sheet.wet){
        c.wet=0;c.gust=0;sheet={...kit.sample(),place:sheet.place};
        note("夾上另一張白紙。可以先換個位置。");update();draw();tap("paper");return;
      }
      const dir=sheet.dir,out=kit.measure(sheet);
      note("風來了，"+direction(dir)+"。");tap("paper");
      action(840,t=>{
        c.gust=dir*Math.max(.001,t);
        if(out.wet&&t>.477)c.wet=dir;
      },()=>{
        sheet=out;c.gust=0;
        if(sheet.wet)note((dir>0?"左":"右")+"角留下水點。挪一格，會自動換張紙。");
        else if(sheet.checked===3)note("沒有水痕。兩角的綠葉紋都還摸得出來。");
        else note("這一面沒淋濕。再等風轉過來。");
      });
    }
    function pull(flag){
      const opening=!open,from=c.slide,to=opening?kit.travel(story.plan):0;
      note("");tap("tap");
      get("#stationReadout").textContent=opening?"正在拉開木匣…":"正在推回木匣…";
      control("check").disabled=true;
      action(439,t=>{
        c.slide=from+(to-from)*t*t*(3-2*t);
        put("drawDepth",c.slide.toFixed(3));
      },()=>{
        c.slide=to;
        if(opening)grips|=flag;
        open=opening;
        note(done?(open?"信角露出一小截紅色，封口完好。":"小紅牌留在前面，告訴人有信。"):
          open?"綠葉紋還在。這道把手能拉到同一張白紙。":
          grips===3?"兩道把手都能取到紙。木匣也收好了。":"再換另一道把手拉一次。");
      });
    }
    function press(k){
      if(closed||moving||contact)return;
      if(testing){
        if(k==="left"||k==="right")shift(k==="left"?-1:1);
        if(k==="check")rain();
      }else{
        if((k==="high"||k==="low")&&!open)pull(k==="high"?1:2);
        if(k==="check"){
          if(open)pull(0);
          else if(done)back();
          else if(grips===3)submit("return","tested");
          else note("握住"+(grips===1?"低":grips===2?"高":"其中一個")+"把手拉開，看看匣子裡的白紙。");
        }
      }
    }
    function key(k){
      const selection=testing?{arrowleft:"left",arrowright:"right"}:{arrowup:"high",arrowdown:"low"};
      const cmd=k==="e"?"check":selection[k];
      if(!cmd)return false;
      press(cmd);return true;
    }
    function lens(ratio){
      // 朝東看，鏡頭的右方正好是巷口。取景留給試紙和把手，不讓答題區蓋住操作位置。
      const side=canvas.clientHeight<496&&canvas.clientWidth>=510;
      const angle=testing?(ratio<.85?1.84:1.163):(ratio<.85?1.64:1.087);
      const dx=testing?1.245:1.198,base=testing?1.397:1.104;
      const x=testing?.428:.644,y=testing?1.666:1.909;
      const d=Math.hypot(dx,y-base),multiplier=Math.tan(angle*.5);
      const pan=side?d*multiplier*Math.min(400/canvas.clientHeight,ratio*.49):0;
      const z=-10.005+(testing?c.slot*(ratio<.85?.85:side?.794:.32):0)+pan;
      const pitch=Math.atan2(base-y,dx)-Math.atan(multiplier*(side?0:ratio<.85?.366:.297));
      const eye=[x,y,z],look=[x+1,y+Math.tan(pitch),z];
      return {eye,look,angle,viewer:{...cam,x,z,yaw:Math.PI/2,view:"first"}};
    }
    // 跟隨實際鏡位投影。只在試紙或把手上接手勢，空白處的碰觸不會替玩家交件。
    function project(x,y,z){
      const rect=canvas.getBoundingClientRect();
      const {eye,look,angle}=lens(rect.width/rect.height);
      const pitch=Math.atan2(look[1]-eye[1],look[0]-eye[0]);
      const cs=Math.cos(pitch),sn=Math.sin(pitch);
      const d=(x-eye[0])*cs+(y-eye[1])*sn;
      const k=rect.height/(2*d*Math.tan(angle*.5));
      return {x:rect.left+rect.width/2+(z-eye[2])*k,y:rect.top+rect.height/2-((y-eye[1])*cs-(x-eye[0])*sn)*k,k};
    }
    function grab(e){
      if(closed||moving||contact||e.button!==0||e.isPrimary===false)return;
      const hit=(a,width,height)=>Math.abs(e.clientX-a.x)<Math.max(22,width*a.k)&&Math.abs(e.clientY-a.y)<Math.max(22,height*a.k);
      const a=testing?project(1.672,1.421,-10.005+c.slot):null;
      let handle="";
      if(testing){
        if(!hit(a,.323,.279))return;
      }else{
        const hi=project(1.823-c.slide,1.086,-10.005),lo=project(1.823-c.slide,.757,-10.005);
        const first=Math.abs(e.clientY-hi.y)<Math.abs(e.clientY-lo.y);
        if(!hit(first?hi:lo,.278,.098))return;
        handle=first?"high":"low";
      }
      e.preventDefault();surface.setPointerCapture(e.pointerId);
      contact={id:e.pointerId,x:e.clientX,y:e.clientY,slot:c.slot,handle,w:canvas.clientWidth,h:canvas.clientHeight};
    }
    function drag(e){
      if(!contact||e.pointerId!==contact.id||!testing||moving)return;
      const dist=e.clientX-contact.x;
      if(Math.abs(dist)<6)return;
      c.slot=Math.min(kit.siteOffset(2),Math.max(kit.siteOffset(0),contact.slot+Math.min(1,Math.max(-1,dist/89))*kit.siteOffset(2)));
      draw();
    }
    function release(e){
      if(!contact||e.pointerId!==contact.id)return;
      const p=contact;contact=null;
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      if(e.type!=="pointerup"||canvas.clientWidth!==p.w||canvas.clientHeight!==p.h||moving){
        if(testing&&!moving){c.slot=p.slot;draw()}
        return;
      }
      if(testing){
        if(Math.abs(dx)>23&&Math.abs(dx)>Math.abs(dy)){
          if(sheet.place+Math.sign(dx)>=0&&sheet.place+Math.sign(dx)<=2){shift(Math.sign(dx));return}
        }
        c.slot=p.slot;draw();
        if(Math.hypot(dx,dy)<12&&sheet.checked!==3)rain();
      }else if(Math.hypot(dx,dy)<24){
        if(open)pull(0);
        else press(p.handle);
      }
    }
    function dispose(){
      surface?.remove();surface=null;contact=null;
      closed=true;cancelAnimationFrame(timer);timer=0;
      c.slide=0;c.gust=0;c.slot=0;c.wet=0;
      for(const k of ["paperSite","paperSides","stain","grips","drawer","trying","adjusting","drawDepth"])
        delete canvas.dataset[k];
    }
    return {start,press,key,lens,dispose};
  }
  return {create};
})();
