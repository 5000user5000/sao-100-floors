// MIT · ai_assisted: true · human_reviewed: false
import {creel} from './angling.js';
import {openBasket,simmer} from './life-core.js';
import {plate} from './life-art.js';
import {L} from './hud.js';

const names={
  dawn:['朝霞桂','Dawn laurel'], dusk:['暮星蘭','Dusk orchid'],
  fish:['鮮魚','Fresh fish'],soup:['朝霞花羹','Dawn nectar'],stew:['星降湖魚湯','Starfall chowder'],
  pearl:['珠鱗鯽','Pearl dace'],sun:['向陽鰷','Sunlit minnow'],veil:['紗鯉','Veil carp'],
  star:['星斑鱒','Star trout'],gold:['金花鱸','Golden perch'],red:['赤穗鯛','Redfin bream'],
  poor:['粗製','Rough'],normal:['普通','Regular'],good:['上等','Fine'],perfect:['極品','Perfect']
};
const name=id=>L(...names[id]);
const catchName=id=>{
  const [species,q='normal']=id.replace('054_fish_','').split('@');
  return species==='fish'?name('fish'):name(species)+' · '+name(q);
};
const titles={
  garden:['月桂花事','Wildflowers'],shop:['花冠鋪','Crown atelier'],
  market:['桂花攤','Laurel market'],inn:['餘溫旅店','Afterglow inn']
};
const caption=mode=>({
  garden:L('只摘盛開的兩枝，留住明天的花。','Take two open blooms. Leave the buds for tomorrow.'),
  shop:L('「花戴在左邊，換手的時候就不怕被劍擦到。」　朔姨','“Wear the flowers on your left, away from your sword.” — Shuo'),
  market:L('禾沫收新鮮花枝，花票只在這攤流通。','Hemo trades fresh flowers for tickets. Spend them here only.'),
  inn:L('親手下廚或請店家代煮，享用一碗可回滿 HP 和體力。','Cook or ask the innkeeper. Each bowl restores HP and stamina.')
})[mode];
const button=(job,text,disabled=false,cls='')=>`<button type="button" class="${cls}" data-job="${job}" ${disabled?'disabled':''}>${text}</button>`;

function choices(mode,b,id){
  const n=b.count(id);
  if(mode==='garden'){
    return `<p>${L('花籃','Basket')} × ${n}</p>${button('pick:'+id,L('採下兩枝','Pick two'))}`;
  }
  if(mode==='shop'){
    const owned=b.count('crown-'+id),worn=b.worn===id;
    return `<p>${owned?(worn?L('佩戴中','Worn'):L('已收藏','Collected')):name(id)+'　'+n+' / 2'}</p>`+
      (owned?button('wear:'+id,worn?L('摘下','Take off'):L('戴上','Put on')):
        button('weave:'+id,L('編織並戴上','Weave & wear'),n<2));
  }
  if(mode==='market'){
    const q=b.quote(id);
    return `<p>${L('持有','Owned')} × ${n}</p>`+button('buy:'+id,L('買入','Buy')+'　−'+q.buy,q.buy>b.tickets)+
      (id==='fish'?'':button('sell:'+id,L('賣出','Sell')+'　+'+q.sell,!n,'quiet'));
  }
  const soup=id==='soup',ready=soup?b.count('dawn'):b.fish.length;
  const ingredient=soup?name('dawn')+'　'+ready+' / 1':ready?
    `<select aria-label="${L('選擇魚獲，消耗一尾','Choose one fish')}">${b.fish.map(f=>`<option value="${f}">${catchName(f)} × ${b.count(f)}</option>`).join('')}</select>`:
    L('鮮魚或湖魚　0 / 1','Fish　0 / 1');
  return `<p>${ingredient}</p>`+button('cook:'+id,L('下廚','Cook'),!ready)+
    button('eat:'+id,L('享用','Eat')+' × '+n,!n,'quiet');
}

export function createLife({practice,onCrown=()=>{},onMeal=()=>{}}){
  const bag=creel(practice);
  let box,b,mode,close,raf,work,busy=false,writing=false,wear='',version=0;
  const q=s=>box.querySelector(s);
  function update(data){
    b=data;wear=b.worn;onCrown(wear);
  }
  openBasket(bag).then(data=>{if(!version)update(data)}).catch(()=>{ /* Report unavailable storage on interaction. */ });
  function cancel(){
    cancelAnimationFrame(raf);
    b?.gather.cancel();work?.abort();work=null;
  }
  function leave(force=false){
    if(!box||writing&&!force)return;
    version++;cancel();
    window.removeEventListener('blur',pause);
    document.removeEventListener('visibilitychange',pause);
    box.close();box.remove();box=null;busy=false;
    const done=close;close=null;done?.();
  }
  function pause(){
    // A focus loss must not leave a held burner on, or harvest by waiting in the background.
    if(writing)return;
    work?.release();
    if(b?.gather.active)draw(L('採集已中斷，花還留在枝頭。','Interrupted. The flowers are still here.'));
  }
  function note(s){q('output').textContent=s}
  function draw(message='',focus=''){
    cancel();
    const items=mode==='inn'?['soup','stew']:mode==='market'?['dawn','dusk','fish']:['dawn','dusk'];
    const count=mode==='market'?L('花票','Tickets')+' × '+b.tickets:
      L('採集','Gather')+' '+b.xp('gather')+'　'+L('編花','Weave')+' '+b.xp('weave')+'　'+L('料理','Cook')+' '+b.xp('cook');
    q('main').innerHTML=`<div class="life-row">${items.map(id=>{
      const label=mode==='shop'?L(id==='dawn'?'朝霞花冠':'暮星花冠',id==='dawn'?'Dawn crown':'Dusk crown'):name(id);
      return `<article>${plate(id,mode)}<h3>${label}</h3>${choices(mode,b,id)}</article>`;
    }).join('')}</div>
    <div class="life-count">${count}</div>`;
    note(message||caption(mode));
    if(mode==='garden')cool();
    const target=focus&&q('[data-job="'+focus+'"]:enabled');
    (target||q('main button:enabled')||q('[data-job="exit"]')).focus({preventScroll:true});
  }
  function cool(){
    let more=false;
    for(const id of ['dawn','dusk']){
      const btn=q('[data-job="pick:'+id+'"]'),time=Math.ceil((b.readyAt[id]-Date.now())/1000);
      btn.disabled=time>0;
      const s=time>0?L('再等 ','Ready in ')+time+' s':L('採下兩枝','Pick two');
      if(btn.textContent!==s)btn.textContent=s;
      more||=time>0;
    }
    if(more)raf=requestAnimationFrame(cool);
  }
  function error(){
    cancel();
    q('main').innerHTML='';
    note(L('無法存取花籃。請檢查瀏覽器的本機儲存設定。','Basket unavailable. Check your local storage settings.'));
    q('[data-job="exit"]').focus();
  }
  async function settle(job,options={}){
    cancelAnimationFrame(raf);work=null;writing=true;
    const stamp=version,[action,id]=job.split(':');
    try{
      const result=await b.apply(job,options);
      if(stamp!==version)return;
      if(result?.event?.effect?.heal)onMeal(id);
      const data=await openBasket(bag);
      if(stamp!==version)return;
      update(data);
      const text={
        pick:name(id)+' × 2　'+L('已放進花籃','added to basket'),
        eat:L('窗外一聲鯨鳴，碗裡剩下最後一點湯。HP 與體力已回滿。','A whale calls as you finish the last spoonful. HP and stamina restored.'),
        cook:name(id)+'　'+(result?.quality?name(result.quality):''),
        weave:L('花冠戴好了，去湖邊拍張照吧。','Crown on. How about a lakeside portrait?'),
        wear:wear?L('已戴上花冠','Crown equipped'):L('已收好花冠','Crown stored'),
        buy:name(id)+' +1',sell:name(id)+' −1'
      }[action];
      draw(result?text:L('花籃有變動，已重新查看。請再試一次。','Basket changed. Please try again.'),
        action==='weave'?'wear:'+id:action==='cook'?'eat:'+id:job);
    }catch{if(stamp===version)error()}
    finally{if(stamp===version)writing=false}
  }
  function pick(id){
    if(!b.gather.start(id).ok)return;
    cancelAnimationFrame(raf);
    note(L('避開花苞，輕輕折下花枝。','Gently cut the stems clear of the buds.'));
    q('main').innerHTML=`${plate(id,mode)}<progress aria-label="${L('採花','Pick')}" max="1" value="0"></progress>${button('back',L('取消採集','Cancel'))}`;
    q('main button').focus();
    function grow(){
      q('progress').value=b.gather.progress();
      if(b.gather.progress()>=1)settle('pick:'+id);
      else raf=requestAnimationFrame(grow);
    }
    grow();
  }
  function cook(id){
    const catchId=q('select')?.value;
    work=simmer(id);
    q('main').innerHTML=`${plate(id,mode)}
      <div class="life-meter"><i></i><b></b></div>
      <div class="life-stove">${button('fire','')}${button('assist',L('請店家代煮','Ask the cook'),false,'quiet')}${button('back',L('取消','Cancel'),false,'quiet')}</div>`;
    const fire=q('[data-job="fire"]');
    let last=performance.now(),phase='',heated=false;
    function drawHeat(){
      if(!work||writing)return;
      const now=performance.now(),s=work.step(Math.min(.3,(now-last)/1000));last=now;
      if(work.done){
        const meal=work.result();
        if(meal.status==='fail')draw(L('火候過頭，食材已退回。','Overcooked. Ingredients returned.'));
        else settle('cook:'+id,{catchId,meal});
        return;
      }
      const chop=s.phase==='chop',heat=s.phase==='heat';
      if(phase!==s.phase){
        note(chop?(id==='stew'?catchName(catchId):name('dawn'))+' × 1　·　'+L('均勻切三刀。','Make three even cuts.'):heat?
          L('按住加火，放開降溫。指針留在青色區內 0.8 秒。','Hold to heat, release to cool. Stay in the mint zone for 0.8 s.'):
          L('趁熱盛起，指針越靠近青色區中央越好。','Serve hot. Aim for the middle of the mint zone.'));
        phase=s.phase;
      }
      const txt=chop?L('切料','Chop')+'　'+s.chops+'/3':heat?L('按住加火','Hold to heat'):L('起鍋','Serve');
      if(fire.textContent!==txt)fire.textContent=txt;
      q('.life-meter i').hidden=chop;
      q('.life-meter b').style.left=(chop?s.chops/3:heat?s.heat:Math.min(1,s.doneness/.28))*100+'%';
      raf=requestAnimationFrame(drawHeat);
    }
    fire.onpointerdown=e=>{
      heated=work?.phase==='heat';
      if(e.button!==0||!heated)return;
      fire.setPointerCapture(e.pointerId);work.press();
    };
    fire.onlostpointercapture=fire.onpointerup=()=>work?.release();
    fire.onkeydown=e=>{
      if(!['Space','Enter','NumpadEnter'].includes(e.code))return;
      if(e.repeat){e.preventDefault();return}
      if(work?.phase==='heat'){e.preventDefault();work.press()}
    };
    fire.onkeyup=fire.onblur=()=>work?.release();
    fire.onclick=e=>{
      if(e.detail&&heated)return;
      if(work?.phase==='chop'){work.press();work.release()}
      else if(work?.phase==='serve')work.choose({serve:true});
    };
    fire.focus();drawHeat();
  }
  function click(e){
    const job=e.target.closest('button')?.dataset.job;
    if(!job||writing||e.detail>1)return;
    const [action,id]=job.split(':');
    if(action==='exit')leave();
    else if(action==='back')draw();
    else if(action==='assist')work?.autoComplete();
    else if(action==='cook')cook(id);
    else if(action==='pick')pick(id);
    else if(action!=='fire')settle(job);
  }
  async function open(place,done){
    if(busy)return;
    const stamp=++version;
    busy=true;mode=place;close=done;
    box=document.createElement('dialog');box.id='laurel-life';box.dataset.place=place;
    box.setAttribute('aria-labelledby','life-name');
    box.innerHTML=`<header><small>FLOOR 054　 /　 LAUREL CITY</small>
      <h2 id="life-name">${L(...titles[mode])}</h2>
      ${button('exit',L('離開　Esc','Leave　Esc'),'','quiet')}</header>
      <output aria-live="polite">…</output><main></main>
      <footer>${L('花車與星降湖採花　·　花冠鋪編花　·　桂花攤買賣　·　旅店料理','Pick at the cart or lake　·　Weave at the florist　·　Trade at the stall　·　Cook at the inn')}</footer>`;
    document.body.append(box);
    box.oncancel=e=>{e.preventDefault();leave()};
    box.onkeydown=e=>{
      if(e.repeat&&['Space','Enter','NumpadEnter'].includes(e.code))e.preventDefault();
      if(e.key!=='Tab')return;
      const nodes=[...box.querySelectorAll('button:enabled,select')];
      const first=nodes[0],last=nodes.at(-1);
      if(e.shiftKey&&e.target===first){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&e.target===last){e.preventDefault();first.focus()}
    };
    box.onclick=click;box.showModal();
    window.addEventListener('blur',pause);
    document.addEventListener('visibilitychange',pause);
    try{
      const data=await openBasket(bag);
      if(stamp===version){update(data);draw()}
    }catch{if(stamp===version)error()}
  }
  return {bag,open,get crown(){return wear},get busy(){return busy},destroy(){leave(true);version++}};
}
