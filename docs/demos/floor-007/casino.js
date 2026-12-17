// Floor 007 grand casino system (provisional values, maintainer ruling pending).
// Direction a: deterministic income covers ~74% of gear price; tables are judgement shortcuts.
// Fixes (2026-12-17 review): shared wager guard on every table, claim gating hook,
// persistent progress with daily reset, select-then-confirm tide bets, playable
// rhythm-stop dice, modal panel with focus handling. Odds and prices unchanged.
export const LOTS=[{id:'ping',name:'平潮',p:.65,odds:1.4},{id:'zhang',name:'漲潮',p:.50,odds:1.9},{id:'an',name:'暗潮',p:.30,odds:3.2}];
export const GEAR=[{id:'cloak',name:'抗火披風',price:800},{id:'sword',name:'破勢劍',price:1500},{id:'crystal',name:'回復水晶',price:300}];
export const DETERMINISTIC=[{id:'tutorial',name:'潮汐教學局',amount:100},{id:'chamber',name:'密室查扣',amount:300},{id:'arena_quest',name:'鬥技場委託',amount:400},{id:'explore',name:'探索潮汐碎片',amount:300},{id:'life',name:'生活技能委託',amount:300},{id:'broker',name:'情報販子委託',amount:300}]; // total 1700 / gear 2300 = 73.9%
export const INFO_COST=10, INFO_BONUS=.10, DAILY_INFO_CAP=10, DAILY_WAGER_CAP=2000;
export const SAVE_KEY='floor007-casino-v1';
export function expected(lot,bonus=0){return (lot.p+bonus)*lot.odds}
const today=()=>new Date().toISOString().slice(0,10);
function defaultStorage(){ try{ return typeof localStorage!=='undefined'?localStorage:null; }catch{ return null; } }
export function createCasino({getChips,onChips,onStatus,grantGear,rng=Math.random,canClaim,storage=defaultStorage()}={}){
 let infoLot=null,infoUsed=0,wagered=0,played=0,owned=new Set(),claimed=new Set(),unlocked=new Set(),saveDate=today();
 const pay=d=>onChips&&onChips(d);
 function save(){ if(!storage)return; try{ storage.setItem(SAVE_KEY,JSON.stringify({date:saveDate,infoUsed,wagered,played,owned:[...owned],claimed:[...claimed],unlocked:[...unlocked],balance:getChips()})); }catch{} }
 function restore(){ if(!storage)return; let s=null; try{ s=JSON.parse(storage.getItem(SAVE_KEY)||'null'); }catch{} if(!s)return;
   owned=new Set(s.owned||[]); claimed=new Set(s.claimed||[]); unlocked=new Set(s.unlocked||[]);
   if(s.date===saveDate){ infoUsed=s.infoUsed||0; wagered=s.wagered||0; played=s.played||0; }
   // Host resets chips to its starting amount on reload; reconcile to the saved
   // balance so claimed income cannot be farmed by refreshing the page.
   if(Number.isFinite(s.balance)&&getChips()!==s.balance) pay(s.balance-getChips());
   owned.forEach(id=>grantGear&&grantGear(id)); }
 restore();
 function resetSave(){ infoLot=null;infoUsed=0;wagered=0;played=0;owned=new Set();claimed=new Set();unlocked=new Set();saveDate=today();
   if(storage){ try{storage.removeItem(SAVE_KEY);}catch{} } }
 function unlockClaim(id){ if(DETERMINISTIC.some(x=>x.id===id)){ unlocked.add(id); save(); } }
 function claimUnlocked(id){
   if(unlocked.has(id)) return true;
   if(typeof canClaim==='function') return Boolean(canClaim(id));
   // Default demo rule: the tutorial payout unlocks after engaging with a table
   // (buying info or playing once); the rest stay claimable until the host wires
   // real quest flags through canClaim/unlockClaim.
   if(id==='tutorial') return infoUsed>0||played>0;
   return true; }
 function wagerGuard(bet){ if(!Number.isFinite(bet)||bet<=0) return '注碼無效。';
   if(wagered+bet>DAILY_WAGER_CAP) return '今日注碼上限已達，溫遲鳴勸你收手。';
   if(getChips()<bet) return '籌碼不足，生活技能保底回桌。'; return null; }
 function buyInfo(){ if(infoLot) return {ok:false,lot:infoLot,msg:`情報已在手：本局${LOTS.find(l=>l.id===infoLot).name}勝率 +10%，先用掉再買。`};
   if(infoUsed>=DAILY_INFO_CAP) return {ok:false,msg:'今日情報局數已達上限，明日再來。'};
   if(getChips()<INFO_COST) return {ok:false,msg:'籌碼不足買情報。'};
   pay(-INFO_COST); infoUsed++; infoLot=LOTS[Math.floor(rng()*3)].id; save();
   return {ok:true,lot:infoLot,msg:`情報：本局${LOTS.find(l=>l.id===infoLot).name}勝率 +10%，改選它才有小幅正期望。`}; }
 function playTide(lotId,bet){ const lot=LOTS.find(l=>l.id===lotId); if(!lot) return {ok:false,msg:'選籤無效。'};
   const err=wagerGuard(bet); if(err) return {ok:false,msg:err};
   pay(-bet); wagered+=bet; played++;
   const bonus=infoLot===lotId?INFO_BONUS:0, win=rng()<Math.min(.95,lot.p+bonus);
   const payout=win?Math.floor(bet*lot.odds):0; if(payout)pay(payout); infoLot=null; save();
   return {ok:true,win,payout,msg:win?`${lot.name}中籤，回收 ${payout} VC。`:`${lot.name}落潮，損失 ${bet} VC。`+(played%10===0?' 休息一下。':'')}; }
 function dice(bet,stopAt){ // rhythm stop: gold zone 0.45-0.55 skill window
   const err=wagerGuard(bet); if(err) return {ok:false,msg:err};
   if(!Number.isFinite(stopAt)||stopAt<0||stopAt>1) return {ok:false,msg:'停點無效。'};
   pay(-bet); wagered+=bet; played++;
   const gold=stopAt>=.45&&stopAt<=.55, near=stopAt>=.35&&stopAt<=.65;
   const payout=gold?bet*2:near?Math.floor(bet*1.2):0; if(payout)pay(payout); save();
   return {ok:true,win:payout>bet,payout,msg:gold?'骰子停金區，雙倍回收。':near?'骰子近金區，小額回收。':'骰子落偏，損失注碼。'}; }
 function blackjack(bet,action){ // basic-strategy simplified: stand on hard 17+
   const err=wagerGuard(bet); if(err) return {ok:false,msg:err};
   if(action!=='hit'&&action!=='stand') return {ok:false,msg:'動作無效，請選要牌或停牌。'};
   pay(-bet); wagered+=bet; played++;
   const player=12+Math.floor(rng()*10), dealer=12+Math.floor(rng()*10);
   const correct=(player>=17&&action==='stand')||(player<17&&action==='hit');
   const win=correct&&player<=21&&(dealer>21||player>=dealer-2);
   const payout=win?Math.floor(bet*1.9):0; if(payout)pay(payout); save();
   return {ok:true,win,payout,player,dealer,msg:`21點 你${player} 莊${dealer}，${win?'策略正確回收 '+payout+' VC。':'落敗，基本策略再練。'}`}; }
 function claimDeterministic(id){ const s=DETERMINISTIC.find(x=>x.id===id); if(!s||claimed.has(id))return{ok:false,msg:'已領或不存在。'};
   if(!claimUnlocked(id))return{ok:false,locked:true,msg:`${s.name}尚未解鎖，先完成對應委託。`};
   claimed.add(id); pay(s.amount); save(); return {ok:true,amount:s.amount,msg:`${s.name} +${s.amount} VC（確定收入打底）。`}; }
 function buyGear(id){ const g=GEAR.find(x=>x.id===id); if(!g||owned.has(id))return{ok:false,msg:'已持有或不存在。'};
   if(getChips()<g.price)return{ok:false,msg:`${g.name}需要 ${g.price} VC。`};
   pay(-g.price); owned.add(id); grantGear&&grantGear(id); save();
   return {ok:true,msg:`兌換${g.name}。`,bossReady:owned.has('cloak')&&owned.has('sword')}; }
 let panel=null,backdrop=null,onKey=null,diceTimer=null;
 function closePanel(){ if(onKey&&typeof document!=='undefined'){document.removeEventListener('keydown',onKey);onKey=null;}
   if(diceTimer&&typeof cancelAnimationFrame!=='undefined')cancelAnimationFrame(diceTimer); diceTimer=null;
   backdrop?.remove(); backdrop=null; panel?.remove(); panel=null; }
 function isOpen(){ return Boolean(panel&&panel.isConnected!==false); }
 function togglePanel(){ if(isOpen())closePanel(); else openPanel(); }
 function openPanel(){ if(typeof document==='undefined')return;
   document.exitPointerLock?.(); // 桌機步行鎖鼠時開面板先釋放游標，否則點不到按鈕
   closePanel();
   document.querySelector('#casinoPanel')?.remove(); document.querySelector('#casinoBackdrop')?.remove();
   backdrop=document.createElement('div'); backdrop.id='casinoBackdrop';
   backdrop.style.cssText='position:fixed;inset:0;z-index:59;background:rgba(6,14,12,.55)';
   backdrop.onclick=closePanel; document.body.append(backdrop);
   const p=document.createElement('section'); p.id='casinoPanel'; panel=p;
   p.setAttribute('role','dialog'); p.setAttribute('aria-modal','true'); p.setAttribute('aria-label','巨大賭場');
   p.style.cssText='position:fixed;inset:auto 12px calc(12px + env(safe-area-inset-bottom)) 12px;z-index:60;background:#10201cee;color:#f4f3d6;border-radius:16px;padding:0 16px 16px;max-height:72vh;overflow:auto;pointer-events:auto;touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch';
   p.innerHTML=`<style>#casinoPanel button{min-height:44px;padding:8px 12px;margin:4px;touch-action:manipulation}#casinoPanel button[aria-pressed="true"]{outline:3px solid #ffd60a;font-weight:700}#casinoPanel button[data-info="1"]{box-shadow:inset 0 0 0 2px #7be0a3}#casinoPanel button:disabled{opacity:.45}</style><div style="position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:12px;background:#10201c;padding:12px 0"><h2 style="margin:0">🏮 巨大賭場・溫遲鳴</h2><button id="cCloseTop" type="button" aria-label="關閉賭場" style="flex:0 0 auto;font-weight:700">✕ 關閉</button></div><p>籌碼 <b id="cBal">${getChips()}</b> VC｜確定收入打底 1700／抗火套裝 2300（74%，回復水晶另計 300）｜情報揭露 +10% 籤，改選才有正期望｜每日情報 ${DAILY_INFO_CAP} 局、注碼上限 ${DAILY_WAGER_CAP} VC（provisional）</p>
   <div>${LOTS.map(l=>`<button data-lot="${l.id}" aria-pressed="false">${l.name} ${l.p*100}% ×${l.odds}</button>`).join('')}</div>
   <p>注碼 ${[20,50,100].map(v=>`<button data-bet="${v}" aria-pressed="${v===50}">${v}</button>`).join('')} <button id="cPlay" type="button">確認下注</button></p>
   <button id="cInfo">買情報 10 VC</button><button id="cDice">骰子節奏：開始</button><span id="cDicePos" aria-live="polite"></span><button data-bj="hit">21點・要牌</button><button data-bj="stand">21點・停牌</button><button id="cClose" type="button">收手（關閉）</button>
   <p id="cMsg">每局獨立，機率公開。先選籤與注碼，再按確認下注。</p>
   <h3>確定收入</h3>${DETERMINISTIC.map(s=>`<button data-claim="${s.id}">${s.name} +${s.amount}</button>`).join('')}
   <h3>兌換櫃</h3>${GEAR.map(g=>`<button data-gear="${g.id}">${g.name} ${g.price}</button>`).join('')}<p id="cGate">${owned.has('cloak')&&owned.has('sword')?'✅ 抗火裝集齊，可挑戰火龍。':'未集齊抗火裝，Boss 打不贏。'}</p>`;
   document.body.append(p); let bet=50,selectedLot=null,dicePos=null,diceStart=0;
   const msg=t=>{p.querySelector('#cMsg').textContent=t;p.querySelector('#cBal').textContent=getChips();onStatus&&onStatus(t);refresh()};
   const refresh=()=>{ p.querySelectorAll('[data-lot]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.lot===selectedLot));b.dataset.info=infoLot===b.dataset.lot?'1':'';});
     p.querySelectorAll('[data-bet]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.bet===bet)));
     p.querySelectorAll('[data-claim]').forEach(b=>{const done=claimed.has(b.dataset.claim),locked=!done&&!claimUnlocked(b.dataset.claim);b.disabled=done||locked;b.textContent=`${DETERMINISTIC.find(s=>s.id===b.dataset.claim).name} +${DETERMINISTIC.find(s=>s.id===b.dataset.claim).amount}${done?'（已領）':locked?'（未解鎖）':''}`;});
     p.querySelectorAll('[data-gear]').forEach(b=>{b.disabled=owned.has(b.dataset.gear);}); };
   p.addEventListener('click',e=>{ if(e.target.closest('button')) e.target.closest('button').blur(); });
   p.querySelectorAll('[data-bet]').forEach(b=>b.onclick=()=>{bet=+b.dataset.bet;refresh();});
   p.querySelectorAll('[data-lot]').forEach(b=>b.onclick=()=>{selectedLot=b.dataset.lot;refresh();});
   p.querySelector('#cPlay').onclick=()=>{ if(!selectedLot){msg('先選一支籤，再確認下注。');return;} msg(playTide(selectedLot,bet).msg); };
   p.querySelector('#cInfo').onclick=()=>msg(buyInfo().msg);
   p.querySelector('#cDice').onclick=e=>{ const btn=e.currentTarget,pos=p.querySelector('#cDicePos');
     if(dicePos===null){ dicePos=0; diceStart=performance.now(); btn.textContent='骰子節奏：停！';
       const tick=t=>{ if(dicePos===null)return; dicePos=((t-diceStart)/900)%2; if(dicePos>1)dicePos=2-dicePos;
         pos.textContent=`指針 ${dicePos.toFixed(2)}（金區 0.45–0.55）`; diceTimer=requestAnimationFrame(tick); };
       diceTimer=requestAnimationFrame(tick); }
     else{ const stopAt=dicePos; dicePos=null; if(diceTimer)cancelAnimationFrame(diceTimer); diceTimer=null;
       btn.textContent='骰子節奏：開始'; pos.textContent=''; msg(dice(bet,stopAt).msg); } };
   p.querySelectorAll('[data-bj]').forEach(b=>b.onclick=()=>msg(blackjack(bet,b.dataset.bj).msg));
   p.querySelectorAll('[data-claim]').forEach(b=>b.onclick=()=>msg(claimDeterministic(b.dataset.claim).msg));
   p.querySelectorAll('[data-gear]').forEach(b=>b.onclick=()=>{const r=buyGear(b.dataset.gear);msg(r.msg);if(r.bossReady)p.querySelector('#cGate').textContent='✅ 抗火裝集齊，可挑戰火龍。';});
   p.querySelector('#cClose').onclick=closePanel;
   p.querySelector('#cCloseTop').onclick=closePanel;
   onKey=e=>{if(e.key==='Escape'&&isOpen()){e.preventDefault?.();e.stopPropagation?.();closePanel();}};
   document.addEventListener('keydown',onKey); refresh(); p.querySelector('#cCloseTop').focus(); }
 return {buyInfo,playTide,dice,blackjack,claimDeterministic,unlockClaim,buyGear,openPanel,closePanel,togglePanel,isOpen,resetSave,getState:()=>({infoLot,infoUsed,wagered,played,owned:[...owned],claimed:[...claimed],unlocked:[...unlocked],date:saveDate})};
}
