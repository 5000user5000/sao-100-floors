// F040 co-creation | AI assisted
import {goods,potion,purchase,drink} from './shop.mjs';

const $=id=>document.getElementById(id);
const money=n=>n.toLocaleString('en-US')+' Col';
// Faceted silhouettes for the four local items, also available in the offline build.
const drawings={
  potion:'<path fill="#a5d3da" d="M19 5h10v10l9 9v12l-7 7H17l-7-7V24l9-9Z"/><path fill="#ba374b" d="M13 26l12-2 10 3v8l-5 5H18l-5-5Z"/><path fill="#f5676c" d="M13 26l12-2-4 16h-3l-5-5Z"/><path fill="#bd8545" d="M18 4h12v7H18Z"/><path stroke="#fff" d="M16 24l5-5m-5 10v4"/>',
  bracer:'<path fill="#667c97" d="M8 13 30 4l10 28-19 11Z"/><path fill="#9dafbf" d="M13 12 23 8l12 27-10 5Z"/><path fill="#405573" d="m17 29 19-10 2 5-19 10Z"/><path fill="#edb85c" d="M6 12 30 2l2 5L9 17Zm12 27 22-12 2 6-21 11ZM19 23l3-6 7 2-2 7Z"/>',
  vest:'<path fill="#98553a" d="m7 10 10-6q7 12 14 0l10 6-6 10 3 21-14 3-14-3 3-21Z"/><path fill="#cc8550" d="m7 10 10-6 7 12v28l-14-3 3-21Z"/><path fill="#593f3a" d="m11 30 13 2 13-2v6l-13 2-13-2Z"/><path fill="#ffcf79" d="m7 10 10-6-6 14Zm24-6 10 6-4 8ZM20 31h8v7h-8Z"/><path stroke="#ffda8a" d="m20 18 8 4m-8 0 8-4m-8 6 8 4m-8 0 8-4"/>',
  boots:'<path fill="#33696d" d="M18 6h20l-5 20 3 14-30 1v-7l12-8Z"/><path fill="#65acaa" d="M18 6h11l-4 23-14 10-5-5 12-8Z"/><path fill="#e6b762" d="M16 4h24v6H16Zm1 17 17-4v5l-17 4Zm-3 7 6-3 6 11-6 1Z"/><path fill="#283950" d="m5 37 32-2v7H5Z"/>'
};

export function mountShop(h,save){
  const st=h.stats,bag=st.bag;
  let selected=goods[0];
  const rows=goods.map(item=>{
    const row=document.createElement('button');
    row.dataset.item=item.id;
    row.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true">'+drawings[item.id]+'</svg>'+
      '<span><b>'+item.name+'</b><small>'+item.effect+'</small></span><strong></strong>';
    row.onclick=()=>{selected=item;render()};
    $('wares').append(row);
    return row;
  });
  function render(message=''){
    $('shopBalance').textContent=money(st.col);
    goods.forEach((item,i)=>{
      const row=rows[i];
      row.setAttribute('aria-pressed',String(item===selected));
      const owned=bag[item.id]===item.limit;
      row.classList.toggle('owned',owned);
      row.lastChild.textContent=owned?(item.limit===1?'已裝備':'已裝滿'):money(item.price);
    });
    const {name,id,price,limit,kind}=selected;
    const full=bag[id]>=limit,due=price-st.col;
    $('chosenItem').textContent=name+'　·　'+kind;
    $('afterPurchase').textContent=full?(limit===1?'已生效，無須重購':'最多攜帶 '+limit+' 瓶'):
      due>0?'還差 '+money(due):'購買後餘額 '+money(-due);
    $('buy').disabled=full||due>0;
    $('buy').textContent=full?(limit===1?'已裝備':'已裝滿'):due>0?'餘額不足':'購買　'+money(price);
    $('bagStatus').textContent='HP '+Math.ceil(h.hp)+' / '+h.max+'　·　回復藥 '+bag.potion+' / '+potion.limit;
    $('useDose').disabled=!bag.potion||h.hp>=h.max;
    $('shopMessage').textContent=message||(due>0&&!full?'到寒風荒原擊敗野怪可獲得 Col。':'裝備買入即生效，僅適用於野外。');
  }
  function use(){
    const healed=drink(h);
    if(!healed)return !bag.potion?'沒有回復藥，按 B 進入商城':'HP 已滿，未消耗回復藥';
    const saved=save();
    return '回復 '+Number(healed.toFixed(1))+' HP，剩下 '+bag.potion+' 瓶。'+(saved?'':'進度僅限本次遊玩。');
  }
  $('useDose').onclick=()=>render(use());
  $('buy').onclick=()=>{
    if(!purchase(st,selected.id))return render();
    const saved=save();
    render((selected.limit===1?'已裝備':'已購入')+selected.name+'，扣除 '+money(selected.price)+'。'+(saved?'':'進度僅限本次遊玩。'));
  };
  return {open:()=>render(),use};
}
