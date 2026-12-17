// Floor 007 grand casino system (provisional values, maintainer ruling pending).
// Direction a: deterministic income covers ~74% of gear price; tables are judgement shortcuts.
export const LOTS=[{id:'ping',name:'平潮',p:.65,odds:1.4},{id:'zhang',name:'漲潮',p:.50,odds:1.9},{id:'an',name:'暗潮',p:.30,odds:3.2}];
export const GEAR=[{id:'cloak',name:'抗火披風',price:800},{id:'sword',name:'破勢劍',price:1500},{id:'crystal',name:'回復水晶',price:300}];
export const DETERMINISTIC=[{id:'tutorial',name:'潮汐教學局',amount:100},{id:'chamber',name:'密室查扣',amount:300},{id:'arena_quest',name:'鬥技場委託',amount:400},{id:'explore',name:'探索潮汐碎片',amount:300},{id:'life',name:'生活技能委託',amount:300},{id:'broker',name:'情報販子委託',amount:300}]; // total 1700 / gear 2300 = 73.9%
export const INFO_COST=10, INFO_BONUS=.10, DAILY_INFO_CAP=10, DAILY_WAGER_CAP=2000;
export function expected(lot,bonus=0){return (lot.p+bonus)*lot.odds}
export function createCasino({getChips,onChips,onStatus,grantGear,rng=Math.random}={}){
 let infoLot=null,infoUsed=0,wagered=0,played=0,owned=new Set(),claimed=new Set();
 const pay=d=>onChips&&onChips(d);
 function buyInfo(){ if(infoUsed>=DAILY_INFO_CAP) return {ok:false,msg:'今日情報局數已達上限，明日再來。'};
   if(getChips()<INFO_COST) return {ok:false,msg:'籌碼不足買情報。'};
   pay(-INFO_COST); infoUsed++; infoLot=LOTS[Math.floor(rng()*3)].id;
   return {ok:true,lot:infoLot,msg:`情報：本局${LOTS.find(l=>l.id===infoLot).name}勝率 +10%，改選它才有小幅正期望。`}; }
 function playTide(lotId,bet){ const lot=LOTS.find(l=>l.id===lotId); if(!lot||bet<=0) return {ok:false,msg:'選籤與注碼無效。'};
   if(wagered+bet>DAILY_WAGER_CAP) return {ok:false,msg:'今日注碼上限已達，溫遲鳴勸你收手。'};
   if(getChips()<bet) return {ok:false,msg:'籌碼不足，生活技能保底回桌。'};
   pay(-bet); wagered+=bet; played++;
   const bonus=infoLot===lotId?INFO_BONUS:0, win=rng()<Math.min(.95,lot.p+bonus);
   const payout=win?Math.floor(bet*lot.odds):0; if(payout)pay(payout); infoLot=null;
   return {ok:true,win,payout,msg:win?`${lot.name}中籤，回收 ${payout} VC。`:`${lot.name}落潮，損失 ${bet} VC。`+(played%10===0?' 休息一下。':'')}; }
 function dice(bet,stopAt){ // rhythm stop: gold zone 0.45-0.55 skill window
   if(getChips()<bet) return {ok:false,msg:'籌碼不足。'}; pay(-bet); wagered+=bet;
   const gold=stopAt>=.45&&stopAt<=.55, near=stopAt>=.35&&stopAt<=.65;
   const payout=gold?bet*2:near?Math.floor(bet*1.2):0; if(payout)pay(payout);
   return {ok:true,win:payout>bet,payout,msg:gold?'骰子停金區，雙倍回收。':near?'骰子近金區，小額回收。':'骰子落偏，損失注碼。'}; }
 function blackjack(bet,action){ // basic-strategy simplified: stand on hard 17+
   if(getChips()<bet) return {ok:false,msg:'籌碼不足。'}; pay(-bet); wagered+=bet;
   const player=12+Math.floor(rng()*10), dealer=12+Math.floor(rng()*10);
   const correct=(player>=17&&action==='stand')||(player<17&&action==='hit');
   const win=correct&&player<=21&&(dealer>21||player>=dealer-2);
   const payout=win?Math.floor(bet*1.9):0; if(payout)pay(payout);
   return {ok:true,win,payout,player,dealer,msg:`21點 你${player} 莊${dealer}，${win?'策略正確回收 '+payout+' VC。':'落敗，基本策略再練。'}`}; }
 function claimDeterministic(id){ const s=DETERMINISTIC.find(x=>x.id===id); if(!s||claimed.has(id))return{ok:false,msg:'已領或不存在。'};
   claimed.add(id); pay(s.amount); return {ok:true,amount:s.amount,msg:`${s.name} +${s.amount} VC（確定收入打底）。`}; }
 function buyGear(id){ const g=GEAR.find(x=>x.id===id); if(!g||owned.has(id))return{ok:false,msg:'已持有或不存在。'};
   if(getChips()<g.price)return{ok:false,msg:`${g.name}需要 ${g.price} VC。`};
   pay(-g.price); owned.add(id); grantGear&&grantGear(id);
   return {ok:true,msg:`兌換${g.name}。`,bossReady:owned.has('cloak')&&owned.has('sword')}; }
 let panel=null,onKey=null;
 function closePanel(){ if(onKey&&typeof document!=='undefined'){document.removeEventListener('keydown',onKey);onKey=null;} panel?.remove(); panel=null; }
 function isOpen(){ return Boolean(panel&&panel.isConnected!==false); }
 function togglePanel(){ if(isOpen())closePanel(); else openPanel(); }
 function openPanel(){ if(typeof document==='undefined')return;
   closePanel();
   document.querySelector('#casinoPanel')?.remove();
   const p=document.createElement('section'); p.id='casinoPanel'; panel=p;
   p.setAttribute('role','dialog'); p.setAttribute('aria-label','巨大賭場');
   p.style.cssText='position:fixed;inset:auto 12px calc(12px + env(safe-area-inset-bottom)) 12px;z-index:60;background:#10201cee;color:#f4f3d6;border-radius:16px;padding:0 16px 16px;max-height:72vh;overflow:auto;pointer-events:auto;touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch';
   p.innerHTML=`<style>#casinoPanel button{min-height:44px;padding:8px 12px;margin:4px;touch-action:manipulation}</style><div style="position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:12px;background:#10201c;padding:12px 0"><h2 style="margin:0">🏮 巨大賭場・溫遲鳴</h2><button id="cCloseTop" type="button" aria-label="關閉賭場" style="flex:0 0 auto;font-weight:700">✕ 關閉</button></div><p>籌碼 <b id="cBal">${getChips()}</b> VC｜確定收入打底 1700／裝備 2300（74%）｜情報揭露 +10% 籤，改選才有正期望｜每日情報 ${DAILY_INFO_CAP} 局、注碼上限 ${DAILY_WAGER_CAP} VC（provisional）</p>
   <div>${LOTS.map(l=>`<button data-lot="${l.id}">${l.name} ${l.p*100}% ×${l.odds}</button>`).join('')}</div>
   <p>注碼 <button data-bet="20">20</button><button data-bet="50">50</button><button data-bet="100">100</button> <b id="cBet">50</b></p>
   <button id="cInfo">買情報 10 VC</button><button id="cDice">骰子節奏（隨機停點示範）</button><button id="cBj">21點・停牌</button><button id="cClose" type="button">收手（關閉）</button>
   <p id="cMsg">每局獨立，機率公開。先領確定收入，再讀情報下注。</p>
   <h3>確定收入</h3>${DETERMINISTIC.map(s=>`<button data-claim="${s.id}">${s.name} +${s.amount}</button>`).join('')}
   <h3>兌換櫃</h3>${GEAR.map(g=>`<button data-gear="${g.id}">${g.name} ${g.price}</button>`).join('')}<p id="cGate">未集齊抗火裝，Boss 打不贏。</p>`;
   document.body.append(p); let bet=50; const msg=t=>{p.querySelector('#cMsg').textContent=t;p.querySelector('#cBal').textContent=getChips();onStatus&&onStatus(t)};
   p.querySelectorAll('[data-bet]').forEach(b=>b.onclick=()=>{bet=+b.dataset.bet;p.querySelector('#cBet').textContent=bet});
   p.querySelectorAll('[data-lot]').forEach(b=>b.onclick=()=>msg(playTide(b.dataset.lot,bet).msg));
   p.querySelector('#cInfo').onclick=()=>msg(buyInfo().msg);
   p.querySelector('#cDice').onclick=()=>msg(dice(bet,rng()).msg);
   p.querySelector('#cBj').onclick=()=>msg(blackjack(bet,'stand').msg);
   p.querySelectorAll('[data-claim]').forEach(b=>b.onclick=()=>msg(claimDeterministic(b.dataset.claim).msg));
   p.querySelectorAll('[data-gear]').forEach(b=>b.onclick=()=>{const r=buyGear(b.dataset.gear);msg(r.msg);if(r.bossReady)p.querySelector('#cGate').textContent='✅ 抗火裝集齊，可挑戰火龍。'});
   p.querySelector('#cClose').onclick=closePanel;
   p.querySelector('#cCloseTop').onclick=closePanel;
   onKey=e=>{if(e.key==='Escape'&&isOpen()){e.preventDefault?.();e.stopPropagation?.();closePanel();}};
   document.addEventListener('keydown',onKey); }
 return {buyInfo,playTide,dice,blackjack,claimDeterministic,buyGear,openPanel,closePanel,togglePanel,isOpen,getState:()=>({infoUsed,wagered,played,owned:[...owned],claimed:[...claimed]})};
}
