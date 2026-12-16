"use strict";
// 北向的小街圖取自一樓實景。圓環是索引，圖內標記才是門前的實際位置。
const WardMap=(()=>{
  const {places,network,delta}=WardPath;
  function create({room,el,get,canvas,clear,pass,move,ready,idle}){
    const air=el(".air"),pad=el(".compass");
    const button=(key,name,attrs="")=>'<button type="button" data-ward="'+key+'" '+attrs+'>'+name+'</button>';
    pad.insertAdjacentHTML("beforeend",button("open","<span>圖</span>",'aria-label="打開小街圖" aria-keyshortcuts="G" aria-controls="wardMap" aria-expanded="false" hidden'));
    const key=el("[data-ward=open]"),dial=el("[data-ward=open] span");
    el(".tag").insertAdjacentHTML("beforeend",'<small id="wayClue" hidden><i></i><span></span></small>');
    const clue=el("#wayClue"),arrow=el("#wayClue i"),word=el("#wayClue span");
    const xy=[[50,9],[80,14],[90,49],[81,85],[50,91],[19,85],[10,49],[20,14]];
    room.insertAdjacentHTML("beforeend",`<section id="wardMap" role="dialog" aria-modal="true" aria-labelledby="wardHead" hidden>
      <div class="chart">
        <div class="atlasRing">
          <svg viewBox="-24 -21 48 40" role="img" aria-label="圖面上方為北，深藍箭頭是你，金線是路">
            <rect x="-24" y="-21" width="48" height="40" rx="4" fill="#cce0c7"/>
            <path d="M-24 9.5H24V19H-24Z" fill="#66adb8"/>
            <path d="M-24 12Q-20 11 -15 12T-6 12 M-16 15Q-12 14 -7 15T1 15 M10 13Q14 12 18 13T25 13 M6 16L15 16" fill="none" stroke="#d5f4ec" stroke-width=".28"/>
            <path d="M-19.6 -6.9H-2V-12.4H-1V-18H1V-12.4H2V-6.9H22V9.6H-19.6Z" fill="#fcf0cf"/>
            <path d="M-20.6 -12.8H-2V-7H-20.6ZM2 -12.8H22V-7H2Z" fill="#aab9aa"/>
            <path d="M-19.4 -4.7H-11.1V2.6H-19.4ZM11.2 -4.7H17.6V2.5H11.2ZM18.6 4.5H22V8.9H18.6Z" fill="#ba8566"/>
            <path d="M-9.51 -2.74H-3.4V2.89H-9.5Z" fill="#417491"/>
            <path d="M-2.1 -4.9H2.1V.35H-2.1Z M3.33 -2.75H8.68V2.77H3.33Z" fill="#5c9283"/>
            <path d="M-6.7 9.2V11H-4.3V9.2 M6.4 9V10.5H3.1V13.4H7.86V10.5H7.67V9" fill="#bc9569"/>
            <circle cx="14.7" cy="6.7" r="1.86" fill="#67acb9"/>
            <path d="M-15.2 6.1H12 M-10.32 6.1V-5.97H10.15V6.1 M0 -5.97V-14.4 M6 3V6.2L7 8.7V11.4" stroke="#dec888" stroke-width=".43" stroke-dasharray=".65 .6" fill="none"/>
            <defs>
              <pattern id="wTiles" width="1.9" height="1.8" patternUnits="userSpaceOnUse">
                <path d="M0 0H1.9 M.95 0V1.8" fill="none" stroke="#ebcaa7" stroke-width=".112"/>
              </pattern>
              <pattern id="wRoofs" width=".86" height="1.62" patternUnits="userSpaceOnUse">
                <path d="M0 0V1.62" stroke="#ffe9c9" stroke-width=".13"/>
              </pattern>
            </defs>
            <g stroke="#f9f2d9" stroke-width=".22" stroke-linejoin="round">
              <path d="M-20 -7H-2V-12.79H-20Z M2 -7H22V-12.79H2Z" fill="#91ad9b"/>
              <path d="M-20 -8.44H-4.66L-2.42 -10.34H-18.02Z M2.24 -11.7L6.4 -8.57H21.45L17.4 -11.7Z" fill="#769484"/>
              <path d="M-19.6 9.38H-11.45L-11.36 3.88H-19.6ZM-9.15 4.12H2.15V9.45H-9.15Z M3 4H8.91V9.33H3Z M11.6 4.93H17.9V9.43H11.6Z" fill="url(#wTiles)"/>
              <path d="M-19.3 -4.69L-17.23 -2.8H-13.29L-11.1 -4.69V.07L-13.29 -2.8H-17.23L-19.3 .07Z" fill="#936453"/>
              <path d="M-19.29 -.41H-11.2V1.4H-19.29Z M11.2 .01H17.5V1.65H11.2Z" fill="url(#wRoofs)"/>
              <path d="M11.2 -4.7H17.6V-2.23H11.2Z" fill="#986554"/>
              <path d="M-9.58 -2.75H-3.36L-6.53 .05H-9.58Z M-2.1 -4.89H2.1V-2.29H-2.1Z M3.39 -2.75H8.68L6.03 .14H3.39Z" fill="#315971"/>
              <path d="M-9.5 -2.75V2.89L-6.44 .01L-3.4 2.89V-2.75L-6.44 .01Z M3.38 -2.72V2.67L5.97 0 8.68 2.67V-2.72L5.97 0Z" fill="url(#wRoofs)"/>
              <path d="M-2.1 .11H2.18V.61H-2.1Z M-8.7 2.81H-4.1V3.44H-8.7Z M4.1 2.75H7.7V3.43H4.1Z" fill="#cc9d64"/>
              <circle cx="20" cy="6.8" r="1.61" fill="#427c80"/>
              <path d="M20 5.2L21.48 6.81L20 8.36L18.5 6.81Z" fill="#34646c"/>
              <circle cx="20" cy="6.8" r=".48" fill="#d7ab66"/>
              <circle cx="14.7" cy="6.7" r="1.03" fill="#9ad0cd"/>
              <path d="M-15 9.46H3V10H-15Z M8 9.46H22V10H8Z" fill="#cba370"/>
              <path d="M-1.8 -12.81H1.7 M-1.6 -13.43H1.61 M-1.28 -14.07H1.3" stroke="#996d48"/>
            </g>
            <g fill="#537e63" stroke="#ecf2d0" stroke-width=".13">
              ${[[-12,9],[-9,4.4],[-2.35,3.32],[2.39,3.33],[8.93,5.19],[17.49,8.89],[-19,8.47],[-9.92,-8.16],[8.61,-7.89],[3.41,-13.17],[-3.32,-13.17]].map(([x,z])=>'<circle cx="'+x+'" cy="'+z+'" r=".68"/><circle cx="'+(x+.27)+'" cy="'+(z-.34)+'" r=".46" fill="#87a365"/>').join("")}
            </g>
            <path d="M-1 -14.38H1" stroke="#8b552e" stroke-width=".67"/>
            <g fill="#224b5e" stroke="#fff7e2" stroke-width=".24">${places.map(p=>'<circle cx="'+p.x+'" cy="'+p.z+'" r=".71"/>').join("")}</g>
            <polyline id="wBorder" fill="none" stroke="#73532f" stroke-width="1.24" stroke-linecap="round" stroke-linejoin="round"/>
            <polyline id="wLine" fill="none" stroke="#ffda66" stroke-width=".67" stroke-linejoin="round"/>
            <circle id="wGoal" r="1.36" fill="#f4ae55" stroke="#903f2f" stroke-width=".42"/>
            <g id="wYou"><circle r="1.95" fill="#fffdf2"/><path d="M0 -2.37L1.55 1.57L0 .88L-1.55 1.57Z" fill="#0e4160"/></g>
            <g fill="#245767"><path d="M20 -19l1.14 3.88L20 -16l-1.14 .88Z"/><text x="15.68" y="-15.65" font-size="2.7">北</text></g>
          </svg>
          ${places.map((p,i)=>button(p.id,p.label,'style="left:'+xy[i][0]+'%;top:'+xy[i][1]+'%" aria-label="'+(i+1)+'　'+p.title+'" aria-keyshortcuts="'+(i+1)+'"')).join("")}
        </div>
        <div class="mapSteps">
          <header><span id="wardHead">背風坪　小街圖</span>${button("exit","關圖",'aria-keyshortcuts="Escape"')}</header>
          <div aria-live="polite"><b id="wardStop"></b><small id="wardNote"></small></div>
          <footer>${button("pin","步行指引")}${button("jump","到門前")}${button("unset","撤指引")}</footer>
        </div>
      </div>
    </section>`);
    const panel=el("#wardMap"),select=k=>panel.querySelector('[data-ward="'+k+'"]');
    let roads=null,picked=null,showing=null,marks=[],way=[],last=null,yaw=0;
    const set=(e,v)=>{if(e.textContent!==v)e.textContent=v};
    function free(){
      if(!room.open||!ready()||air.inert)return false;
      const {s,cam}=get();
      return s.stage===3&&!s.study&&!s.chat&&!s.cut&&!s.draft&&!s.inspectDraft&&!cam.floor&&el("#drawing").hidden;
    }
    function path(a,b){
      roads??=network((x,z)=>pass(x,z,0));
      return roads.plan(a,b);
    }
    function choose(p,focus){
      const {cam,s}=get();
      picked=p;
      marks=path(cam,p);
      const line=[cam,...marks].map(q=>q.x.toFixed(3)+","+q.z.toFixed(3)).join(" ");
      for(const id of ["#wLine","#wBorder"])el(id).setAttribute("points",marks.length?line:"");
      el("#wGoal").setAttribute("cx",p.x);el("#wGoal").setAttribute("cy",p.z);
      for(const v of places)select(v.id).setAttribute("aria-pressed",String(p===v));
      const d=marks.reduce((sum,b,i)=>sum+delta(i?marks[i-1]:cam,b),0);
      const near=marks.length&&d<=.94;
      set(el("#wardStop"),p.title+(near?"　已到":marks.length?"　約 "+Math.ceil(d)+" m":""));
      set(el("#wardNote"),marks.length?p.tip:"這裡暫時走不通，請先回到街上。");
      select("pin").disabled=!marks.length||near;
      select("jump").hidden=!p.jump;
      set(select("jump"),p.id==="quay"?(s.returnSpot?"回原位":"到河岸"):"到門前");
      select("unset").hidden=!showing;
      if(focus)select(p.id).focus({preventScroll:true});
    }
    function open(){
      if(!panel.hidden||!free()||!idle()||room.classList.contains("still"))return;
      clear();roads=null;
      const {cam}=get();
      panel.hidden=false;air.inert=true;
      key.setAttribute("aria-expanded","true");
      el("#wYou").setAttribute("transform","translate("+cam.x+" "+cam.z+") rotate("+yaw*180/Math.PI+")");
      choose(showing||places[0],true);
    }
    function close(focus=true){
      if(panel.hidden)return false;
      panel.hidden=true;air.inert=false;
      key.setAttribute("aria-expanded","false");
      if(focus)canvas.focus({preventScroll:true});
      return true;
    }
    function hide(){
      clue.hidden=true;
      set(dial,"圖");key.style.removeProperty("--way");key.classList.remove("pointing");
      if(canvas.dataset.toward)delete canvas.dataset.toward;
    }
    function forget(){
      showing=null;last=null;way=[];roads=null;hide();
    }
    function tick(direction){
      yaw=direction;
      if(!panel.hidden)return;
      const active=free();
      if(key.hidden===active)key.hidden=!active;
      if(!active||!showing){if(!clue.hidden)hide();return}
      const {cam}=get(),p=showing;
      if(!last||delta(last,cam)>.14){
        if(!way.length||!last||delta(last,cam)>1.32){
          roads=null;way=path(cam,p);
        }else{
          // 只略過下一段確實朝得到、也走得到的轉角。轉頭或鏡頭縮放不更改玩家位置。
          if(way.length>1&&delta(way[0],cam)<1.35&&roads.open(cam,way[1]))way.shift();
          if(!roads.open(cam,way[0]))way=path(cam,p);
        }
        last={x:cam.x,z:cam.z};
      }
      const arrived=way.length===1&&delta(cam,p)<.94;
      const b=way[0],a=b?Math.atan2(b.x-cam.x,cam.z-b.z)-direction:0;
      clue.hidden=false;
      const length=way.reduce((sum,q,i)=>sum+delta(i?way[i-1]:cam,q),0);
      const next=way.length>1?" · "+Math.max(1,Math.ceil(delta(cam,b)))+" m 後轉":"";
      const val=p.label+(arrived?"　已到":!b?"　回街上":" "+Math.ceil(length)+" m"+next);
      set(word,val);set(dial,arrived?"到":b?"↑":"圖");
      key.classList.toggle("pointing",!!b&&!arrived);
      key.style.setProperty("--way",!arrived&&b?a.toFixed(3)+"rad":"0rad");
      arrow.style.transform="rotate("+a.toFixed(3)+"rad)";
      arrow.hidden=arrived||!b;
      canvas.dataset.toward=p.id;
    }
    function act(k){
      if(k==="open"){open();return}
      if(panel.hidden)return;
      const p=places.find(p=>p.id===k);
      if(p){choose(p,true);return}
      if(k==="pin"&&marks.length&&!select("pin").disabled){
        showing=picked;way=marks.slice();
        const {cam}=get();last={x:cam.x,z:cam.z};
      }else if(k==="unset")forget();
      else if(k==="jump"&&picked.jump){
        const id=picked.jump;
        forget();close();move(id);return;
      }else if(k!=="exit")return;
      close();tick(yaw);
    }
    pad.addEventListener("click",e=>{if(key.contains(e.target))act("open")});
    panel.addEventListener("click",e=>{
      const b=e.target.closest("[data-ward]");
      if(b&&!b.disabled)act(b.dataset.ward);
      else if(e.target===panel)act("exit");
    });
    function keyboard(e,k){
      if(k==="g"&&(!panel.hidden||free())){
        e.preventDefault();if(!e.repeat)act(panel.hidden?"open":"exit");return true;
      }
      if(panel.hidden)return false;
      const di=k==="arrowright"||k==="arrowdown"?1:k==="arrowleft"||k==="arrowup"?-1:0;
      if(/^[1-8]$/.test(k)||di){
        e.preventDefault();
        if(!e.repeat)choose(places[di?(picked.i+8+di)%8:+k-1],true);
      }
      return true;
    }
    // 顯示實際的方位和已標定路線。無須打開小街圖、重設焦點或先選一個地標。
    function snapshot(){
      const copy=el(".atlasRing svg").cloneNode(true),{cam}=get();
      copy.querySelector("#wYou").setAttribute("transform","translate("+cam.x+" "+cam.z+") rotate("+yaw*180/Math.PI+")");
      if(showing){
        const points=[cam,...way].map(q=>q.x.toFixed(3)+","+q.z.toFixed(3)).join(" ");
        for(const node of copy.querySelectorAll("polyline"))node.setAttribute("points",points);
        const mark=copy.querySelector("#wGoal");
        mark.setAttribute("cx",showing.x);mark.setAttribute("cy",showing.z);
      }else for(const node of copy.querySelectorAll("#wGoal,polyline"))node.remove();
      for(const node of copy.querySelectorAll("[id]"))node.id="preview-"+node.id;
      for(const node of copy.querySelectorAll('[fill^="url(#"]'))node.setAttribute("fill",node.getAttribute("fill").replace("url(#","url(#preview-"));
      return copy;
    }
    return {snapshot,tick,keyboard,close,reset:()=>{close(false);forget()},active:()=>!panel.hidden};
  }
  return {create};
})();
