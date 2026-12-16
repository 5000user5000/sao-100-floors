"use strict";
// 街坊手帳只處理行程、視角和互動。委託條件由 StreetWork 決定，沿用背風坪的步行面與同一份世界。
const StreetJournal=(()=>{
  const S=StreetWork,F=StreetFittings,R=TrailRoute;
  function create(host){
    const {room,canvas,stop,pass,bake,draw,save,jump,labels}=host;
    const get=k=>room.querySelector(k),air=get(".air"),keyButton=(key,name,extra="")=>
      '<button type="button" data-work="'+key+'" '+extra+'>'+name+'</button>';
    get(".tools").insertAdjacentHTML("afterbegin",keyButton("list","手帳",'aria-keyshortcuts="J" hidden'));
    air.insertAdjacentHTML("beforeend",`<section id="orderHint" hidden>
      <b></b><span></span><small></small></section>
      <section id="orderKeys" hidden>${keyButton("look","對準",'aria-keyshortcuts="F"')}${keyButton("go","帶路",'aria-keyshortcuts="E"')}</section>`);
    room.insertAdjacentHTML("beforeend",'<section id="orderBook" aria-labelledby="orderPage" hidden><div class="folio"></div></section>');
    const fold=get('[data-walk="fold"]');
    const panel=get("#orderBook"),inside=get(".folio"),listKey=get('[data-work="list"]');
    const hint=get("#orderHint"),keys=get("#orderKeys"),primary=get('[data-work="go"]');
    const face=get('[data-work="look"]'),text=(el,t)=>{if(el.textContent!==t)el.textContent=t};
    const put=(k,v)=>{if(canvas.dataset[k]!==String(v))canvas.dataset[k]=v};
    const at=()=>host.get(),available=()=>room.open&&at().s?.era==="now"&&S.open(state);
    let order="",story=null,mask="",session=null,muted=false,notice="",itinerary=null,ride=null,focusSeat=null;
    let stepped=false,raf=0,oldFocus=null,trace=[],proof="",motionAt=0;
    let gauge=0,device=null;
    function panelShow(page,caption,title,body,actions,back="收起"){
      stop();
      if(panel.hidden)oldFocus=document.activeElement;
      air.inert=true;mask=page;panel.dataset.page=page;
      inside.innerHTML='<header><span>'+caption+'</span>'+keyButton("back",back,'aria-keyshortcuts="Escape"')+
        '</header><h2 id="orderPage" tabindex="-1">'+title+'</h2>'+body+
        '<div class="orderReply" role="status"></div><footer>'+actions+'</footer>';
      panel.hidden=false;inside.scrollTop=0;
      get("#orderPage").focus({preventScroll:true});
    }
    function closePanel(){
      if(panel.hidden)return;
      device?.dispose();device=null;
      panel.hidden=true;inside.replaceChildren();air.inert=false;mask="";delete panel.dataset.page;delete canvas.dataset.gauge;
      const fallback=oldFocus?.isConnected&&oldFocus.getClientRects().length?oldFocus:canvas;
      fallback.focus({preventScroll:true});oldFocus=null;
    }
    function refresh(){
      const {s}=at();
      s.goods=S.open(state)&&s.era==="now"?F.works(state,order):null;
      story=order?S.scene(state,order):null;
      s.rolling=false;
      s.cart=order==="seat"&&story&&story.step!=="done"?story.project.path(story.project.distance(story.step)):null;
      room.classList.toggle("onOrder",!!story);
      listKey.hidden=!available();
      listKey.textContent=story?"手帳":"委託";
      updateFold();
      if(!story){
        for(const k of ["atWork","following","riding","seen","approach","stopPoint","wheels","orderClue","passing"])delete canvas.dataset[k];
      }
      listKey.disabled=!!(s.cut||s.draft||s.chat||!get("#drawing").hidden);
      if(story){
        s.preview=true;
        s.rain=story.project.weather==="rain";
        s.time=story.project.time??(story.project.weather==="night"?3:1);
      }
      put("order",order);put("orderStep",story?.step||"");
      put("drawingPlan",story?.plan||"");put("seat",s.goods?.bench||"");
      put("letter",s.goods?.paper?.letter?s.goods.paper.plan:"");
      put("beacon",s.goods?.beacon?.installed?s.goods.beacon.plan:"");
      put("seats",s.goods?.bench==="tree"?1:s.goods?.second?2:s.goods?.bench?1:0);
      put("installed",S.open(state)?S.list().filter(p=>S.installed(state.world,p.id)).map(p=>p.id).join(","):"");
      update();
    }
    function start(){
      order="";session=null;notice="";proof="";focusSeat=null;trace=[];muted=false;
      room.classList.remove("walkingRoute","onRide");
      refresh();
    }
    function page(){
      if(!available()||listKey.disabled)return;
      interrupt();
      let entries="";
      for(const job of S.list()){
        const v=S.scene(state,job.id),done=v.step==="done";
        const label=done?"已收圖":v.step==="start"?"可接":"續做";
        const sub=done?job.titles[v.plan]:v.step==="start"?job.intro:v.goal.name+"　／　"+v.action;
        entries+=keyButton("choose-"+job.id,'<span>'+job.owner+'　／　'+job.site+'<i>'+label+'</i></span><b>'+job.title+'</b><small>'+sub+'</small>');
      }
      const here=order?keyButton("suspend","先放下這一件"):"";
      panelShow("index",me().name+"　／　現城 · 街坊委託","街口留下的幾張紙",
        '<p>翻開只看路，走到街坊面前再接。試作時段不改鎮上的鐘。</p><div class="commissions">'+entries+'</div>',
        here+keyButton("home","回到街口"),"回街上");
    }
    function aim(){
      if(!story)return;
      const {cam}=at(),p=story.goal,site=near();
      if(cam.view==="room"||cam.view==="closeup"||cam.view==="above")cam.view="first";
      const subject=site?p:{focus:[p.x,1.21,p.z]};
      const eye=subject.focus;
      cam.yaw=Math.atan2(eye[0]-cam.x,cam.z-eye[2]);
      cam.pitch=R.limit(Math.atan2(eye[1]-1.58,Math.max(.23,Math.hypot(eye[0]-cam.x,eye[2]-cam.z))),-1.069,.517);
      labels();draw();save();
    }
    function choose(id){
      if(!available()||mask!=="index"||!S.get(id))return;
      const {s,cam}=at();
      interrupt();closePanel();stop();
      session??={time:s.time,season:s.season,rain:s.rain,preview:s.preview};
      order=id;muted=false;notice="";proof="";trace=[];
      s.inspectDraft=false;s.pointed=0;
      refresh();
      if(!pass(cam.x,cam.z,cam.floor))jump("front");
      bake();aim();canvas.focus({preventScroll:true});
    }
    function suspend(closing=false){
      interrupt();closePanel();
      if(!session){if(closing){story=null;order=""}return}
      const {s,cam}=at();
      Object.assign(s,session);session=null;order="";muted=false;proof="";notice="";focusSeat=null;
      refresh();
      if(closing)return;
      if(!pass(cam.x,cam.z,cam.floor))jump("front");
      labels();bake();save();
      canvas.focus({preventScroll:true});
    }
    function near(){
      if(!story)return false;
      const {cam}=at(),g=story.goal;
      if(!S.nearby(cam,g))return false;
      return R.clear({pass:(x,z)=>pass(x,z,0)},cam,g);
    }
    function updateFold(){
      const hidden=story?muted:room.classList.contains("folded");
      text(fold,hidden?"展開":"收合");
      fold.setAttribute("aria-expanded",String(!hidden));
      fold.setAttribute("aria-controls",story?"orderHint":"freeViewpoints");
      fold.setAttribute("aria-label",fold.textContent+(story?"委託提示":"六個快捷地點"));
    }
    function update(){
      if(!room.open)return;
      const {cam,s}=at();
      listKey.disabled=!!(s.cut||s.draft||s.chat||!get("#drawing").hidden);
      hint.hidden=!story||muted&&!ride;keys.hidden=!story;
      if(!story)return;
      if(fold.getAttribute("aria-expanded")!==String(!muted))updateFold();
      const here=near(),g=story.goal,n=R.distance(cam,g),delta=R.wrap(R.heading(cam,g)-cam.yaw);
      const dir=Math.abs(delta)>2.5?"回頭":delta<-.38?"往左":delta>.38?"往右":"前方";
      const done=story.step==="done";
      const stage=story.step==="start"?"未接":done?"已收圖":(story.project.steps.indexOf(story.step)+1)+" / "+(story.project.steps.length-1);
      text(hint.querySelector("b"),story.project.title+"　"+stage);
      const where=here?g.name:dir+"　"+g.name+"　"+n.toFixed(1)+" m";
      text(hint.querySelector("span"),ride?ride.caption:where);
      text(hint.querySelector("small"),notice||(!here?"帶路只到站。也能沿街自己走。":story.heading));
      text(primary,itinerary?"停下":ride?(stepped?"看下一段":"放慢看"):!here?"帶路":story.action);
      face.hidden=!!itinerary||!!ride;
      put("atWork",here);put("following",!!itinerary);put("riding",ride?.effect||"");
      put("stopPoint",g.x+","+g.z);put("approach",n.toFixed(2));put("seen",proof);
      put("wheels",s.cart?[s.cart.x,s.cart.z,s.cart.yaw,s.cart.left,s.cart.right].map(a=>a.toFixed(3)).join(","):"");
      put("orderClue",!muted);put("passing",!!focusSeat);
    }
    function interrupt(){
      device?.pause?.();
      if(raf)cancelAnimationFrame(raf);
      raf=0;
      const {s}=at();
      if(itinerary){
        itinerary=null;save();room.classList.remove("walkingRoute");notice="停在這裡，隨時可以接著走。";
      }
      if(ride){
        ride=null;stepped=false;s.rolling=false;focusSeat=null;proof="";
        room.classList.remove("onRide");
        refresh();notice="剛才的步驟還沒記下，可以再試一次。";
      }
      if(story&&room.open){draw();update()}
    }
    function stopRoute(){
      if(!itinerary)return;
      interrupt();
    }
    function guide(){
      if(!story||ride)return;
      if(itinerary){interrupt();return}
      const {s,cam}=at();
      if(cam.floor){notice="先下樓，或從手帳回街口。";update();return}
      stop();notice="";
      const goal=story.goal;
      const {route,can:passable}=F.route(s,cam,goal,pass);
      if(!route.length){notice="這邊過不去。換個方向，或從手帳回街口。";update();return}
      if(cam.view==="room"||cam.view==="closeup")cam.view="first";
      itinerary=route;muted=false;room.classList.add("walkingRoute");labels();
      let then=performance.now(),stuck=0,rerouted=false;
      const walk=t=>{
        if(!itinerary||!room.open)return;
        const quick=!s.moving;
        let travel=quick?90:Math.min(.154,Math.max(.001,(t-then)*.00438));
        const was={x:cam.x,z:cam.z};then=t;
        while(travel>.00001&&itinerary.length){
          const target=itinerary[0],d=R.distance(cam,target);
          if(d<.0001){itinerary.shift();continue}
          const step=Math.min(travel,d,.045),x=cam.x+step*(target.x-cam.x)/d,z=cam.z+step*(target.z-cam.z)/d;
          if(!passable(x,z))break;
          cam.yaw=R.heading(cam,target);cam.pitch=-.12;cam.x=x;cam.z=z;
          travel-=step;
          if(step>=d-.0001)itinerary.shift();
        }
        if(!itinerary.length){
          itinerary=null;raf=0;room.classList.remove("walkingRoute");notice="";aim();update();return;
        }
        if(R.distance(was,cam)<.00001)stuck++;else stuck=0;
        if(stuck>7||quick){
          const rested={x:cam.x,z:cam.z};
          const path=F.route(s,cam,goal,pass).route;
          if(!rerouted&&path.length&&R.distance(rested,goal)>.02){
            rerouted=true;itinerary=path;stuck=0;
          }else{interrupt();notice="這裡暫時走不過去，退開一步再帶路。";update();return}
        }
        draw();update();raf=requestAnimationFrame(walk);
      };
      walk(then);canvas.focus({preventScroll:true});
    }
    function tap(soundName){
      if(!sound||!soundName||!TownSystem.level("effects"))return;
      try{
        audio??=new AudioContext();
        if(audio.state==="suspended")audio.resume().catch(()=>{});
        const tick=audio.currentTime,wood=soundName==="wood",sheet=soundName==="paper";
        const bell=soundName==="bell";
        const pattern=wood?[0,.135,.393]:sheet?[0,.061,.092]:bell?[0]:[0,.09];
        for(const [i,delay] of pattern.entries()){
          const t=tick+delay;
          for(const [ratio,gain] of [[1,.029],[2.34,.013],[3.27,.007]]){
            const osc=audio.createOscillator(),amp=audio.createGain();
            const freq=(bell?659:sheet?876:wood?183:246)*(i===1?.863:1)*ratio;
            osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(freq*(bell?.989:.75),t+.036);
            amp.gain.setValueAtTime(.00001,t);
            amp.gain.exponentialRampToValueAtTime((sheet?gain*.28:gain)*TownSystem.level("effects"),t+.003);
            amp.gain.exponentialRampToValueAtTime(.00001,t+(sheet?.059:wood?.174:bell?.328:.086));
            osc.connect(amp).connect(audio.destination);osc.start(t);osc.stop(t+(bell?.355:.195));
          }
        }
      }catch{} // 瀏覽器禁止音訊時，保留所有文字和動作。
    }
    const clamp=n=>Math.max(0,Math.min(1,n));
    function frameView(ratio,eye,at,span,cam){
      // 把構圖中心放到手帳上方，橫式放到左邊。天空和深度遮蔽沿同一個偏移。
      const rect=canvas.getBoundingClientRect(),panel=inside.getBoundingClientRect();
      const side=rect.height<496&&rect.width>=510;
      const px=side?clamp((panel.left-rect.left)/(2*rect.width)):.5;
      const py=side?.484:Math.max(.19,clamp((panel.top-rect.top)/(2*rect.height)));
      const angle=ratio<.85?Math.min(1.835,span*1.538):span;
      // 主體直面鏡頭。移動投影中心，不用橫向扭轉視線把人物塞到畫面一角。
      const vx=at[0]-eye[0],vy=at[1]-eye[1],vz=at[2]-eye[2];
      const pitch=Math.atan2(vy,Math.hypot(vx,vz)),yaw=Math.atan2(vx,-vz);
      const shift=[2*px-1,1-2*py];
      return {eye,look:at,angle,shift,viewer:{...cam,x:eye[0],z:eye[2],yaw,pitch,view:"first"}};
    }
    function lens(ratio){
      const {cam,s}=at();
      if(device)return device.lens(ratio);
      if(mask==="story"&&story&&!focusSeat){
        const floor=cam.z>10.42?.15:0;
        let subject=story.goal.focus;
        let eye=[cam.x,1.553+floor,cam.z];
        if(order==="beacon"&&["start","sign"].includes(story.step))eye=[5.471,1.713,12.341];
        if(order==="letter"&&story.step==="start")eye=[-15.443,1.661,5.002];
        if(order==="seat"&&story.step==="name"){
          eye=[-1.94,.636,4.719];
          return frameView(ratio,eye,subject,.766,cam);
        }
        if(order==="seat"&&["first","second"].includes(story.step)){
          if(story.plan==="tree"){
            eye=[story.step==="first"?-1.338:1.773,1.421,7.271];
            subject=[.386,story.step==="first"?.18:.571,9.265];
          }else{
            const x=story.step==="first"?-1.565:1.56;
            eye=[x*.47,1.366,2.371];subject=[x,.318,.49];
          }
        }
        return frameView(ratio,eye,subject,1.119,cam);
      }
      if(mask==="gauge"&&s.goods?.gauge){
        const {x,z,dx,dz}=story.project.gauge(1);
        const side=canvas.clientHeight<496&&canvas.clientWidth>=510;
        const angle=ratio<.82?1.36:1.063;
        const shift=side?1.863:0;
        const u=x+dx*shift,v=z+dz*shift;
        const eye=[u-2.17*dz,2.44,v+2.17*dx];
        const look=[u,side?.041:ratio<.82?-1.59:-1.47,v];
        return {eye,look,angle,viewer:{...cam,x:eye[0],z:eye[2],view:"first",yaw:Math.atan2(dz,dx)}};
      }
      if(!ride&&!focusSeat)return null;
      const seat=focusSeat,truck=s.cart;
      if(!truck)return null;
      const eye=seat?[seat[0],1.174,seat[1]+(seat[2]?.107:-.107)]:[cam.x,1.526,cam.z];
      const look=seat&&!ride?[seat[2]?1.016:2.448,.746,seat[2]?5.897:7.456]:[truck.x,.647,truck.z];
      const angle=ratio<.8?2.019:1.212;
      const viewer={...cam,x:eye[0],z:eye[2],view:"first",yaw:Math.atan2(look[0]-eye[0],eye[2]-look[2])};
      return {eye,look,angle,viewer};
    }
    function frame(t){
      if(!ride||!room.open)return;
      const {s}=at(),r=ride,k=story.project;
      const delta=t-motionAt;motionAt=t;
      if(!s.moving)stepped=true;
      if(!stepped)r.p=Math.min(1,r.p+Math.max(0,Math.min(delta,65))/r.ms);
      const q=r.a+(r.b-r.a)*r.p;
      s.cart=k.path(q);s.rolling=!stepped&&r.p<1;
      const name=q<.306?"前輪離開門廊":q<.61?"後輪沿著內側轉彎":"板車直行，座位還在車道外";
      r.caption=name;
      notice=stepped?"按下一段，比較輪子的位置。":"看著木料車就好。按一下分段看。";
      if(r.last!==name){trace.push(name);r.last=name;tap("tap")}
      put("trailCount",trace.length);draw();update();
      if(r.p<1){
        raf=stepped?0:requestAnimationFrame(frame);
        return;
      }
      room.classList.remove("onRide");
      ride=null;raf=0;stepped=false;s.rolling=false;notice="";
      if(r.effect==="sit"){
        proof="passed";draw();update();detail();return;
      }
      commit(r.result);
    }
    function journey(effect,result=null){
      const {s}=at();stop();closePanel();
      const [a,b]=story.project.sequence[effect];
      ride={a,b,effect,result,p:0,ms:effect==="depart"?2040:effect==="corner"?3270:5370};
      room.classList.add("onRide");trace=[];stepped=!s.moving;motionAt=performance.now();
      if(effect==="sit")focusSeat=story.project.seat(story.plan);
      frame(motionAt);primary.focus({preventScroll:true});
    }
    function stepRide(){
      if(!ride)return;
      cancelAnimationFrame(raf);raf=0;
      if(stepped){
        const count=ride.effect==="sit"?5:3;
        ride.p=Math.min(1,(Math.floor(ride.p*count+1e-5)+1)/count);
      }
      stepped=true;frame(performance.now());
    }
    function place(n){
      if(mask!=="gauge"||!near())return;
      gauge=Math.min(Math.max(0,n),2);
      const {s}=at();
      s.goods.gauge=story.project.gauge(gauge);
      put("gauge",gauge);
      const readout=get("#placement");
      text(readout,["車道中央","沿著外輪","朝樹退一步"][gauge]);
      get('[data-work="inward"]').disabled=!gauge;
      get('[data-work="outward"]').disabled=gauge===2;
      if(document.activeElement?.disabled)get('[data-work="measure"]').focus({preventScroll:true});
      notice="";text(get(".orderReply"),"");bake();tap("tap");
    }
    function measure(){
      if(mask!=="gauge"||!near())return;
      const marker=at().s.goods.gauge;
      const r=S.prepare(state,order,F.fits(marker)?"clear":"pinch",at().cam);
      if(!r.ok){
        reply(gauge===1?"凳腳踩在外輪的水線上。再往樹邊挪。":r.msg);return;
      }
      commit(r);
    }
    function submit(code,witness){
      if(!device||mask!=="tool"||!near())return;
      const result=S.prepare(state,order,code,at().cam,witness);
      if(!result.ok){reply(result.msg);return}
      commit(result);
    }
    function detail(){
      if(!story||!near())return;
      if(story.tool&&(order==="letter"||order==="beacon")){
        const {s,cam}=at();
        device=(order==="letter"?LetterTools:BeaconTools).create({get,draw,frameView,put,tap,story,canvas,cam,s,show:panelShow,button:keyButton,submit,back});
        device.start();return;
      }
      const done=story.step==="done";
      if(order==="seat"&&story.step==="tracks"){
        panelShow("gauge",story.project.owner+"　／　試放短木",story.heading,
          '<p>沿三對腳印試放。短木是凳面，箭頭指向膝蓋。<br><strong id="placement" aria-live="polite"></strong></p>',
          keyButton("inward","往車道",'aria-keyshortcuts="ArrowLeft"')+
          keyButton("outward","往樹邊",'aria-keyshortcuts="ArrowRight"')+keyButton("measure","試這裡",'aria-keyshortcuts="E"'));
        place(0);return;
      }
      const extra=proof==="passed"?"<p>車輪已過。你低頭看，兩隻腳還安安穩穩踩在地上。</p>":"";
      const actions=done?keyButton("index","翻別頁")+keyButton("suspend","回街上"):
        story.choices.map(r=>keyButton("act-"+r.code,r.label)).join("");
      panelShow("story",story.project.owner+"　／　"+story.goal.name,story.heading,
        "<p>"+story.line+"</p>"+extra+(story.publicWork?"<small>現城已有成品。這次只記在你的圖冊。</small>":""),actions);
      draw();
    }
    function proceed(){
      if(!story||!panel.hidden)return;
      if(ride){stepRide();return}
      if(itinerary||!near()){guide();return}
      aim();notice="";
      if(order==="seat"&&story.step==="trial"&&proof!=="passed"){journey("sit");return}
      detail();
    }
    function reply(msg){
      const box=get(".orderReply");
      notice=msg;
      if(box){box.textContent=msg;box.scrollIntoView({block:"nearest"});if(mask==="story")draw()}
      update();
    }
    function commit(result){
      if(!available()||!near()||!result?.ok)return;
      if(blocked){reply("這一頁無法保存。保留原本的進度，請先確認瀏覽器儲存。");return}
      try{
        if((localStorage.getItem(key)||"")!==last){
          host.leave();
          const id=state.id;state=read();state.id=id;
          render("另一頁剛更新了街道，請重開手帳。");return;
        }
        const next=JSON.stringify(result.next);
        decode(JSON.parse(next));
        localStorage.setItem(key,next);
        last=next;state=result.next;
      }catch{reply("這一步沒能寫下來。原進度保留，請再試。");return}
      closePanel();stop();proof="";focusSeat=null;
      notice=result.msg||"";
      refresh();
      render(notice);bake();save();
      if(result.effect==="tap"||result.effect==="paper")tap(result.effect);
      if(order==="seat"&&story.step==="wheels"&&state.world.history.shop==="fixed"){
        tap("wood");notice="聽，門廊後頭是木槌的三下敲擊。";
      }
      if(!pass(at().cam.x,at().cam.z,at().cam.floor))jump("front");
      aim();update();canvas.focus({preventScroll:true});
    }
    function decide(code){
      if(mask!=="story"||!near())return;
      const r=S.prepare(state,order,code,at().cam,proof);
      if(!r.ok){reply(r.msg);return}
      if(story.project.sequence?.[r.effect])journey(r.effect,r);else commit(r);
    }
    function act(value){
      if(!available())return;
      if(value==="back"){back();return}
      if(device){device.press(value);return}
      if(mask==="gauge"){
        if(value==="inward"||value==="outward")place(gauge+(value==="outward"?1:-1));
        else if(value==="measure")measure();
        return;
      }
      if(value==="list"||value==="index"){page();return}
      if(value.startsWith("choose-")){choose(value.slice(7));return}
      if(value==="home"){
        if(mask!=="index")return;
        closePanel();jump("front");labels();draw();update();canvas.focus({preventScroll:true});return;
      }
      if(!story)return;
      if(value==="suspend"){suspend();return}
      if(value==="go"){proceed();return}
      if(value==="look"){if(!ride)aim();return}
      if(value.startsWith("act-"))decide(value.slice(4));
    }
    function back(){
      if(mask){
        const trying=mask==="gauge",wasTest=!!device||mask==="story";
        closePanel();
        if(wasTest){notice="";draw();update()}
        if(trying&&at().s.goods){delete at().s.goods.gauge;notice="";bake()}
        if(focusSeat){focusSeat=null;proof="";draw();update()}
        return true;
      }
      if(ride||itinerary){interrupt();return true}
      if(order){suspend();return true}
      return false;
    }
    function keyboard(e,k){
      if(!available())return false;
      if(mask){
        if(device&&(["arrowleft","arrowright","arrowup","arrowdown","e"].includes(k))){
          if(!e.repeat)device.key(k);
          e.preventDefault();return true;
        }
        if(mask==="gauge"&&["arrowleft","arrowright","e"].includes(k)){
          e.preventDefault();
          if(!e.repeat){if(k==="e")measure();else place(gauge+(k==="arrowright"?1:-1))}
          return true;
        }
        if(!e.repeat&&/^[1-3]$/.test(k)){
          const options=inside.querySelectorAll(mask==="index"?".commissions button":"footer button");
          if(options[+k-1]){e.preventDefault();options[+k-1].click()}
        }
        return true;
      }
      if(room.classList.contains("still")&&(k==="j"||story&&["m","e","v","f"].includes(k))){
        if(!e.repeat)host.change("quiet");
        e.preventDefault();return true;
      }
      if(k==="j"){e.preventDefault();if(!e.repeat)page();return true}
      if(!story)return false;
      if(k==="e"||k==="f"||k==="m"){
        if(!e.repeat){
          if(k==="m"&&!ride){muted=!muted;update()}
          else if(k==="f"&&!ride)aim();
          else if(k==="e")proceed();
        }
        e.preventDefault();return true;
      }
      if(ride)return true;
      if(["arrowup","arrowdown","arrowleft","arrowright","w","a","s","d"].includes(k))stopRoute();
      if(k==="v"&&!e.repeat){stopRoute();host.change(({first:"third",third:"above",above:"first"})[at().cam.view]||"first")}
      return k==="q"||k==="v";
    }
    function intercept(k){
      if(mask)return true;
      if(!story||k==="close")return false;
      if(ride)return true;
      if(k==="fold"){muted=!muted;update();return true}
      if(["first","third","above","quiet"].includes(k)){stopRoute();return false}
      return true;
    }
    // 滑過觀景區後，部分觸控瀏覽器會省略下一次短按產生的 click。只接完整的單指按放，
    // 同一個可按的鍵、離指仍在鍵內、無捲動，才觸發原有操作一次。鍵盤和滑鼠走原路。
    let finger=null;
    panel.addEventListener("touchstart",e=>{
      finger=null;
      const b=e.target.closest("footer [data-work]");
      if(mask!=="tool"||!b||b.disabled||e.touches.length!==1)return;
      const p=e.touches[0];
      finger={b,x:p.clientX,y:p.clientY,id:p.identifier,top:inside.scrollTop};
    },{passive:true});
    panel.addEventListener("touchmove",e=>{
      const p=e.touches[0];
      if(finger&&(e.touches.length!==1||Math.hypot(p.clientX-finger.x,p.clientY-finger.y)>11))finger=null;
    },{passive:true});
    panel.addEventListener("touchcancel",()=>{finger=null},{passive:true});
    panel.addEventListener("touchend",e=>{
      const f=finger;finger=null;
      if(!f||!e.cancelable||e.touches.length||e.changedTouches.length!==1)return;
      const p=e.changedTouches[0];
      if(f.id!==p.identifier||!f.b.isConnected||f.b.disabled||mask!=="tool")return;
      e.preventDefault();
      if(inside.scrollTop===f.top&&Math.hypot(f.x-p.clientX,f.y-p.clientY)<=11&&
         f.b.contains(document.elementFromPoint(p.clientX,p.clientY)))f.b.click();
    },{passive:false});
    room.addEventListener("click",e=>{
      const b=e.target.closest("[data-work]");
      if(b&&!b.disabled){e.preventDefault();act(b.dataset.work)}
    });
    return {start,suspend,page,update,lens,back,keyboard,intercept,interrupt,stopRoute,
      motion:()=>device?.motion?.(),
      pointer:()=>{if(mask||ride)return true;if(itinerary)stopRoute();return false},
      active:()=>!!story,locked:()=>!!(ride||itinerary||mask)};
  }
  return {create};
})();
