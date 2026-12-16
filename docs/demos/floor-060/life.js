"use strict";
// 只有現城接受共建操作，過往篇章不能發送城鎮指令。
const activities={city:City,wild:Wild,people:TownDesk};
let desk=null;
function inTown(){
  return !!state.world.history&&me().mode==="now";
}
function hub(){
  return '<nav class="hub" aria-label="城鎮活動">'+
    [[null,"圖冊亭"],["city","安家與議事"],["wild","探索與前哨"],["people","在鎮名單"]].map(([key,name])=>
      '<button data-desk="'+(key||"")+'" aria-pressed="'+(desk===key)+'">'+name+'</button>').join("")+
    (desk?'<button type="button" data-street-enter>街坊手帳</button>':'')+
    '<span>'+me().name+'　木料 '+me().wood+'　銀幣 '+me().coin+(me().guild?'　◆ 公會成員':'')+'</span></nav>';
}
function showDesk(message){
  const body=activities[desk].render(context(state));
  $("book").innerHTML=hub()+'<div class="notice" role="status" tabindex="-1"></div>'+body;
  document.querySelector(".notice").textContent=message||(desk==="people"?"按身分查居民和來客。在鎮總數含全區、室內及畫面以外，真人另計。":desk==="city"?"從「我的家」開始設計，或選一塊地，先留路再分地。":"在圖上選一站，採集木料。營旗是可以搭前哨的地方。");
}
function deskAction(button){
  if(!inTown())return;
  const d=button.dataset;
  if("desk" in d){
    if(d.desk&&!Object.hasOwn(activities,d.desk))return;
    desk=d.desk||null;
    render();
    document.querySelector(".hub [aria-pressed=true]")?.focus();
    return;
  }
  if(!desk||!d[desk])return;
  const value=d.value??"",action=d[desk];
  if(desk==="people"){TownDesk.commit(action,value);return}
  const msg=activities[desk].act(context(state),action,value);
  render(persist()||msg);
  const next=[...document.querySelectorAll("button[data-"+desk+"]:enabled")].find(b=>b.dataset[desk]===action&&(b.dataset.value??"")===value);
  (next||document.querySelector(".notice"))?.focus({preventScroll:true});
}
