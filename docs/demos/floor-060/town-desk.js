"use strict";
const TownDesk=(()=>{
  const T=Townfolk;
  let filter=-1;
  const command=(a,v,label,off=false)=>'<button type="button" data-people="'+a+'" data-value="'+v+'"'+(off?' disabled':'')+'>'+label+'</button>';
  function period(){
    const h=(new Date().getUTCHours()+8)%24;
    return h<6?3:h<9?0:h<17?1:h<19?2:3;
  }
  function ledger(t,slot,role=-1){
    const c=T.panel(t);
    const who=t.here.filter(r=>role===-1||r.kind===role);
    return `<div class="rollTotals"><strong>在鎮 ${c.total} / ${T.LIMIT}</strong>
      <span>${c.counts.map((n,i)=>T.roles[i]+" "+n).join("　")}</span><span>候位 ${c.waiting}</span></div>
      ${c.excess?'<p>另有 '+c.excess+' 份住宅需求，超出本鎮同時在鎮上限，未列入名單。</p>':''}
      <ol class="rollNames">${who.map(r=>{
        const a=T.where(r,slot);
        return '<li data-person="'+r.id+'"><strong>'+T.title(r)+'</strong><small>'+T.roles[r.kind]+' · '+(r.id===1?"私宅":T.areas[a.area]+" · "+T.verbs[a.verb])+'</small></li>'
      }).join("")}</ol>${who.length?"":"<p>目前沒有人。</p>"}
      ${t.wait.length?'<details><summary>城外候位 '+t.wait.length+' 人</summary><p>'+t.wait.map(r=>T.title(r)).join('、')+'</p></details>':""}`;
  }
  function roster({world}){
    const t=T.forWorld(world);
    return `<section class="townRoll"><div class="rollHead"><h1>今日在鎮</h1>
      <div class="rollTrip">${command("meet",0,"接下一班車",t.wait.length>0)}${command("send",0,"送一班車離鎮",!t.here.some(r=>r.id>100))}</div>
      </div><p>車站每班可接六名訪客與兩名過路人。客滿先在城外等候，離鎮時按抵達順序補位。</p>
      <nav aria-label="依身分查閱">${["全部",...T.roles].map((x,n)=>command("role",n-1,x).replace('data-people','aria-pressed="'+(filter===n-1)+'" data-people')).join("")}</nav>
      ${ledger(t,period(),filter)}</section>`;
  }
  // 只在現城受理。支援 Web Locks 的同源分頁會依序讀回最新名單，再受理下一班。
  function commit(action,value){
    if(!inTown()||desk!=="people")return;
    const traveller=state.id;
    function finish(msg){
      render(msg);
      const buttons=[...document.querySelectorAll('[data-people]')];
      (buttons.find(b=>b.dataset.people===action&&b.dataset.value===value&&!b.disabled)||document.querySelector(".notice"))?.focus({preventScroll:true});
    }
    if(action==="role"&&["-1","0","1","2"].includes(value)){filter=+value;finish();return}
    if(!["meet","send"].includes(action))return;
    const run=()=>{
      if(desk!=="people"||traveller!==state.id||!inTown())return;
      if(blocked){finish("無法寫入本機，這一班先留在原地。");return}
      try{
        if((localStorage.getItem(key)||"")!==last){state=read();state.id=traveller}
      }catch{finish("無法讀取名單，沒有更動。");return}
      if(!inTown()||blocked)return finish("城鎮紀錄已更動。");
      const t=T.forWorld(state.world);
      if(action==="meet"&&t.wait.length)return finish("請先讓候位中的旅人入鎮。");
      const events=action==="meet"?
        Array.from({length:8},(_,i)=>({type:"arrive",kind:i<6?1:2})):
        t.here.filter(r=>r.id>100).slice(0,8).map(r=>({type:"leave",id:r.id}));
      if(!events.length)return finish("這一班沒有來客要出發。");
      const before=t.here.length,prior=t.wait.length,copy=structuredClone(t),out=T.dispatch(t,t.rev,events);
      if(!out.ok)return finish("名單有更新，這班車稍後再走。");
      const notice=persist();
      if(blocked){state.world.townfolk=copy;return finish("名單儲存失敗，仍按原名單等待。")}
      const msg=action==="meet"?"抵達 "+(t.here.length-before)+" 人，候位 "+t.wait.length+" 人。":"送走 "+events.length+" 人，遞補 "+(prior-t.wait.length)+" 人。";
      finish(notice||msg);
    };
    if(navigator.locks?.request)return navigator.locks.request(key+".station",run).catch(()=>finish("車站暫無法核對名單。"));
    run();
  }
  return {render:roster,commit,ledger,period};
})();
