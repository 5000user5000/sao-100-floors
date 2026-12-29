// F040 co-creation | AI assisted
// Local, offline HUD. Layout follows the Floor 001 town and shared Aincrad menu.
const paths={
  seal:'M12 2 20 12 12 22 4 12Z M12 7 16 12 12 17 8 12Z',
  menu:'M4 6h16M4 12h16M4 18h16',
  shop:'M4 7h16l1 14H3L4 7ZM8 10V6a4 4 0 0 1 8 0v4M9 15l3-3 3 3-3 3Z',
  audio:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  muted:'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  pause:'M8 5v14M16 5v14',
  flight:'M2 11 22 3l-7 18-4-7-9-3Zm9 3L22 3',
  profile:'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21a8 7 0 0 1 16 0Z',
  map:'M3 5 9 3l6 2 6-2v16l-6 2-6-2-6 2z M9 3v16m6-14v16',
  settings:'M10 2h4l1 3 2 1 3-.6 2 3.6-2 2v2l2 2-2 3.6-3-.6-2 1-1 3h-4l-1-3-2-1-3 .6L2 15l2-2v-2L2 9l2-3.6L7 6l2-1Z M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  skills:'M15 2 4 14h7l-1 8 10-13h-7Z',
  tower:'M3 21h18 M6 21 8 9 5 6V3h3v2h3V3h2v2h3V3h3v3l-3 3 2 12M8 9h8m-5 12v-5h2v5',
  weather:'M6 18h12a4 4 0 0 0 0-8 6 6 0 0 0-11-1 4.6 4.6 0 0 0-1 9ZM15 5a3 3 0 0 1 5 3',
  home:'M3 11l9-8 9 8M5 10v11h5v-7h4v7h5V10',
  guide:'M3 4h18v16H3Z M7 9h10M7 13h6',
  close:'M6 6l12 12M6 18 18 6',
  slash:'M3 18Q16 17 21 3 19 18 3 21ZM5 11l3-3M8 11 5 8',
  combo:'M2 14Q12 12 16 2M4 18Q17 14 20 4M8 21Q20 16 22 9',
  roll:'M5 8a8 8 0 1 1-1 8M3 4l1 6 6-2M8 15l5-5v5l4-4',
  swap:'M3 8h17l-4-4M21 16H4l4 4',
  parry:'M4 5l8-3 8 3v6q0 6-8 11-8-5-8-11ZM12 3v18',
  heal:'M9 4h6v5h5v6h-5v5H9v-5H4V9h5Z'
};
const $=id=>document.getElementById(id);
function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',paths[name]);svg.append(path);return svg;
}
export function showHealth({hp,max}){
  const text=Math.ceil(hp)+' / '+max;
  for(const id of ['life','fieldHP']){
    if($(id).textContent!==text)$(id).textContent=text;
  }
  $('hpFill').style.width=(100*hp/max)+'%';
}
export function soundIcon(on){
  const b=$('sound');
  b.replaceChildren(icon(on?'audio':'muted'));
  b.title=on?'關閉聲音':'開啟聲音';
  b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(on));
  $('audioSwitch').setAttribute('aria-checked',String(on));
}
export function skillButtons(){
  const hints=['按住可連續短擊','三連擊後有短暫硬直','翻滾避開攻擊','硬直時讓隊友接手','在命中前彈反','消耗一枚回復結晶'];
  document.querySelectorAll('[data-move]').forEach((b,i)=>{
    const [key,label]=b.textContent.split('　');
    const keycap=document.createElement('kbd'),text=document.createElement('span');
    keycap.textContent=key;text.textContent=label;
    b.dataset.label=label;b.title=label+' · '+hints[i];
    b.replaceChildren(icon(b.dataset.move),keycap,text);
    const line=document.createElement('div');line.className='line';
    const desc=document.createElement('div'),note=document.createElement('small');
    note.textContent=hints[i];desc.append(label,note);
    line.append(icon(b.dataset.move),desc,keycap.cloneNode(true));$('skillList').append(line);
  });
}
export function mountHud({onOpen,openMap,openShop,book,partyNames}){
  const sheet=$('mapSheet'),tabs=[...sheet.querySelectorAll('[data-page]')];
  const pages=['profile','skillPage','mapPage','shop','settings'];
  document.querySelectorAll('[data-glyph]').forEach(el=>el.replaceChildren(icon(el.dataset.glyph)));
  $('profileName').textContent=partyNames.player;$('partner').textContent=partyNames.ally;
  $('audioSwitch').onclick=()=>$('sound').click();
  $('audioSwitch').setAttribute('aria-checked',$('sound').getAttribute('aria-pressed'));
  for(const [id,cls] of [['showRadar','noRadar'],['showGuide','noGuide']]){
    const b=$(id);
    b.setAttribute('aria-checked','true');
    b.onclick=()=>b.setAttribute('aria-checked',String(!document.body.classList.toggle(cls)));
  }
  function select(i){
    if(!sheet.open)onOpen();
    const tab=tabs[i];
    sheet.dataset.current=tab.dataset.page;
    tabs.forEach((b,k)=>{
      b.setAttribute('aria-pressed',String(i===k));$(pages[k]).hidden=k!==i;
    });
    $('emblem').replaceChildren(icon(tab.dataset.page));
    const en=document.createElement('small');en.textContent=tab.dataset.en;
    $('pageTitle').replaceChildren(i===2?'樓層地圖':tab.textContent.trim(),en);
    $('pageNote').textContent=['監獄都市傑伊雷烏姆','迷宮練習','↑ 西　／　橘點為野怪　／　選擇地點直達','B 關閉商城　·　野外專用','設定在本次試玩期間有效'][i];
    $('currentZone').textContent=$('zone').textContent;
    $('stock').textContent=book.crystals+' 枚';
    if(i===2)openMap();
    if(tab.dataset.page==='shop')openShop();
    sheet.querySelector('.pageBody').scrollTop=0;
    if(!sheet.open)sheet.showModal();
    tab.focus({preventScroll:true});
  }
  tabs.forEach((tab,i)=>tab.onclick=()=>select(i));
  $('system').onclick=()=>select(0);
  $('places').onclick=()=>select(2);
  $('wallet').onclick=()=>select(3);
  $('closeMap').onclick=()=>sheet.close();
  $('train').onclick=()=>$('quick').click();
  $('launch').onclick=()=>{sheet.close();$('flight').click()};
  sheet.addEventListener('click',e=>{
    if(e.target===sheet)sheet.close();
    else if(e.target.closest('#quick,#models,#sky,#home'))sheet.close();
  },true);
  sheet.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='KeyF'&&sheet.dataset.current==='shop'){
      e.stopPropagation();e.preventDefault();
      if(!e.repeat)$('useDose').click();
      return;
    }
    if(e.code==='KeyM'||e.code==='KeyB'){
      e.stopPropagation();e.preventDefault();
      const index=e.code==='KeyM'?2:3;
      if(!e.repeat)sheet.dataset.current===tabs[index].dataset.page?sheet.close():select(index);
      return;
    }
    if(!e.target.closest('nav'))return;
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
      e.preventDefault();select((tabs.indexOf(e.target)+(e.code==='ArrowRight'||e.code==='ArrowDown'?1:tabs.length-1))%tabs.length);
    }
  });
}
let previous='',timer;
export function showArea(){
  const name=$('zone').textContent;
  if(name===previous)return;
  previous=name;$('location').textContent=name;
  const banner=$('zoneBanner');
  banner.classList.remove('arrive');clearTimeout(timer);
  if(document.body.classList.contains('fight'))return;
  void banner.offsetWidth;banner.classList.add('arrive');
  timer=setTimeout(()=>banner.classList.remove('arrive'),2200);
}
