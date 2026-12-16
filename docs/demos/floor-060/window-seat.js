"use strict";
// 自宅的圖桌。鏡頭只在室內，到門邊也不越過門檻，不改探索用的座標。
window.WindowSeat=(()=>{
  const shots=[
    ["board","看圖",[5.307,1.54,-.625],[4.137,1.154,-.962],1.11,1.794],
    ["sill","西窗",[4.611,1.64,.656],[-.52,1.61,1.902],1.067,1.639],
    ["landing","門邊",[6.15,1.594,1.011],[6.268,1.61,9.862],1.051,1.502]
  ];
  const tips=["桌上圖樣　／　藍窗與屋架","西窗　／　備料間就在花台後面","門邊　／　順著銅線，看向棧橋"];
  const light=["晨曦","白晝","黃昏","夜間"];
  function create({room,canvas,el,btn,get,save,clear,view,bake}){
    const table=document.createElement("section");
    table.id="tableViews";table.hidden=true;
    table.setAttribute("aria-label","旅人的圖桌");
    table.innerHTML=`<header>
      <span id="studyHint" aria-live="polite"></span><div>
      <button type="button" data-walk="studyTime" aria-keyshortcuts="T"></button>
      <button type="button" data-walk="studyLamp" aria-keyshortcuts="L"></button></div>
      </header><div role="group" aria-label="圖桌視角">
      ${shots.map(([name,title],n)=>'<button type="button" data-walk="study-'+name+'" aria-keyshortcuts="'+(n+1)+'">'+title+'</button>').join("")}
      <button type="button" data-walk="studyUp" aria-keyshortcuts="Escape">起身</button>
    </div>`;
    el(".air").append(table);
    const trigger=document.createElement("button");
    trigger.type="button";trigger.dataset.walk="study";trigger.hidden=true;
    trigger.setAttribute("aria-keyshortcuts","E");
    trigger.textContent=(navigator.maxTouchPoints>0?"":"E　")+"坐到圖桌前";
    el("#knock").append(trigger);
    function show(available){
      const c=!!available;
      if(trigger.hidden===c)trigger.hidden=!c;
      return c;
    }
    function labels(){
      const {s}=get(),k=s.study.index;
      el("#studyHint").textContent=tips[k];
      btn("studyLamp").textContent=s.deskLit?"熄桌燈":"點桌燈";
      btn("studyLamp").setAttribute("aria-pressed",String(s.deskLit));
      btn("studyTime").textContent=light[s.time]+" ↻";
      btn("studyTime").setAttribute("aria-label","預看時段，目前"+light[s.time]);
      shots.forEach(([key],j)=>btn("study-"+key).setAttribute("aria-pressed",String(k===j)));
    }
    function enter(){
      const {s}=get();
      if(s.study||trigger.hidden||el("#knock").hidden||!el("#drawing").hidden)return;
      clear();
      s.study={index:0,light:s.time,preview:s.preview};
      s.preview=true;
      room.classList.remove("still");
      el("#quiet").setAttribute("aria-pressed","false");
      table.hidden=false;room.classList.add("at-desk");
      labels();view();canvas.focus({preventScroll:true});
    }
    function leave(paint=true){
      const {s}=get(),old=s.study;
      if(!old)return false;
      s.time=old.light;s.preview=old.preview;s.study=null;
      table.hidden=true;room.classList.remove("at-desk","still");
      el("#quiet").setAttribute("aria-pressed","false");
      if(paint){bake();canvas.focus({preventScroll:true})}
      return true;
    }
    function act(value){
      const {s}=get();
      if(value==="study"){enter();return true}
      if(!s.study||value==="quiet"||value==="close")return false;
      if(value==="studyUp")return leave();
      if(value==="studyTime"){
        s.time=(s.time+1)%light.length;labels();bake();return true;
      }
      const index=shots.findIndex(([key])=>"study-"+key===value);
      if(index>=0)s.study.index=index;
      else if(value==="studyLamp"){s.deskLit=!s.deskLit;save()}
      else return true;
      labels();view();
      return true;
    }
    function keyboard(e,key){
      const {s}=get();
      if(!s.study)return false;
      if(key==="h")return false;
      if(["w","a","s","d","arrowup","arrowdown"].includes(key)){
        if(!e.repeat)leave();
        return false;
      }
      const n=["1","2","3"].indexOf(key);
      const di=key==="arrowleft"?-1:key==="arrowright"?1:0;
      const i=n>=0?n:(s.study.index+shots.length+di)%shots.length;
      const value=n>=0||di?"study-"+shots[i][0]:({l:"studyLamp",e:"studyUp",t:"studyTime"})[key];
      if(value){e.preventDefault();if(!e.repeat)act(value)}
      return !!value;
    }
    function lens(ratio){
      const {s}=get();
      if(!s.study)return null;
      const [name,,eye,look,wide,thin]=shots[s.study.index];
      const h=Math.max(0,Math.min(1,(1.11-ratio)/.638));
      const t=name==="board"?Math.max(0,Math.min(1,(.865-ratio)/.4)):0;
      const join=(a,b)=>a.map((c,i)=>c+(b[i]-c)*t);
      const framing=name==="board"?2*Math.atan((1.02-.357*t)/Math.max(.37,ratio)):0;
      const angle=Math.max(wide+(thin-wide)*h+.076*t,framing);
      return {name,eye:join(eye,[5.806,1.838,-1.136]),look:join(look,[4.117,1.166,-1.063]),angle};
    }
    return {show,act,keyboard,lens,leave};
  }
  return {create};
})();
