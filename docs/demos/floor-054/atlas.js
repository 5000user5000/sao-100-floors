// ai_assisted: true · human_reviewed: false · MIT
import {trailLabel} from './terrain.js';
import {L,$} from './hud.js';

// A route map, independent of the world scale of the individual scenes.
// Only floor progress and observations are drawn, never a teleport.
export function routeMap(g,journal,ui,objective,walk){
  const {has,world:w}=journal;
  const current=g.zone!=='outside'?g.zone:g.p.z<-21?'field':g.p.z<-11?'north':'town';
  const seen=new Set(['town',current,...g.explored,...(Array.isArray(w.visits)?w.visits:[])]);
  if(journal.briefed||w.firstDance)seen.add('north');
  if(has('sample')||journal.complete)seen.add('field');
  if(w.lift||journal.complete)seen.add('tower');
  if(journal.complete)seen.add('boss');
  const nodes={
    boss:[183,22,L('王街盡頭','Kingsway')],tower:[183,58,L('王冠迴廊','Gallery')],
    field:[183,94,L('雲崖花徑','Cliffside')],north:[183,130,L('北門','Gate')],
    town:[183,202,L('月桂城','City')],shop:[57,202,L('花冠鋪','Florist')],
    inn:[314,202,L('餘溫旅店','Inn')],lake:[314,130,L('星降湖','Lake')],
    ball:[57,130,L('舞廳','Ballroom')]
  };
  if(w.firstDance)seen.add('ball');
  const lines=[['boss','tower'],['tower','field'],['field','north'],['north','town'],['town','shop'],['town','inn'],['town','lake'],['lake','north'],['north','ball']];
  const objectiveNode=({rain:'north',arch:'field',gallery:'tower',lift:'tower',brake:'tower',relay:'tower',bronze:'boss',toGate:'north',toPlaza:'town',street:'town',return:'town'})[objective.id];
  const path=lines.map(([a,b])=>{
    const [x,y]=nodes[a],[u,v]=nodes[b];
    const lit=seen.has(a)&&seen.has(b)&&(a!=='lake'||w.lakeCrossed);
    return '<path d="M'+x+' '+y+' L'+(b==='lake'?'314 171 ':'')+u+' '+v+'" stroke="'+(b==='lake'?'#5acfee':lit?'#ffcf85':'#7793a2')+'" stroke-dasharray="'+(lit?'none':'3 4')+'"/>';
  }).join('');
  const stops=Object.entries(nodes).map(([id,[x,y,label]])=>{
    const now=id===current,lit=seen.has(id),left=['shop','inn','lake','ball'].includes(id);
    // Move the two junction labels and the recruit off the east-west paths.
    const dy=id==='inn'?17:left||id==='town'||id==='north'?-10:4;
    const mark=objectiveNode===id?'<path d="M11 0l6 -6 6 6 -6 6Z" fill="#ffc349" stroke="#fff4bf"/><text x="28" y="-9" fill="#ffde94">'+(id==='north'&&objective.id==='rain'?L('小雨','Rain'):'')+'</text>':'';
    return '<g transform="translate('+x+' '+y+')">'+mark+'<circle r="'+(now?7:4)+'" stroke="'+(now?'white':'#e7ca90')+'" fill="'+(now?'#22cfc3':lit?'#f9ca7e':'#192f45')+'"/><text x="'+(left?0:-13)+'" y="'+dy+'" text-anchor="'+(left?'middle':'end')+'" fill="'+(now?'#91fff3':lit?'#ffd694':'#cee1e7')+'">'+label+'</text></g>';
  }).join('');
  const tasks=[objective.text];
  if(!journal.coatComplete)tasks.push(L('長衣　','Coat · ')+(g.zone==='outside'&&objective.side?.text||(!has('receipt')?L('在花冠鋪找朔姨','Shuo at the florist'):!has('short')?L('桂花攤找禾沫','Hemo'):!has('long')?L('掛燈亭找柏岑','Baicen'):L('交票給朔姨','Return tickets'))));
  if(!has('pocket'))tasks.push(L('手套　','Glove · ')+(has('lining')?L('把樣片交給朔姨','Show Shuo the sample'):L('野外東側的湖畔花庭','East of the cliff path')));
  if(!has('sheet'))tasks.push(L('床單　','Sheet · ')+(has('folded')?L('交木栓給禾沫','Return the latch to Hemo'):w.laundry?L('到旅店外側南窗','Outside the inn’s south window'):L('出北門後靠左','West past the gate')));
  if(w.firstDance)tasks.push(L('雙月　','Moons · ')+(has('moons')?L('畫上多了一雙小腳印','Little prints on the drawing'):
    has('glint')?L('在釣台按 C 往身後看','Press C at the pier to look back'):
    has('sketch')?L('到星降湖釣台看倒影','Follow the reflection from the pier'):L('看看花冠鋪的編花檯','Check the florist’s workbench')));
  if(seen.has('lake'))tasks.push(L('星降湖　空鉤觀鯨／拋竿釣魚','Lake · Whale watch / Cast a line'));
  if(has('receipt')||journal.coatComplete)tasks.push(L('守燈小徑　','Lantern path · ')+(has('split')?L('改衣後走大路','Main road after tailoring'):!has('shared')?L('需選輪穿','Share the coat first'):!has('sample')?L('先開花冠門','Open the arch first'):L('掛燈亭可通迴廊','Lanterns → Gallery')));
  ui.say(L('月桂城與星降湖','Laurel City & Starfall Lake'),tasks.join('\n'),[[L('收起地圖　M','Close map  M')],...(walk?[[trailLabel(g,journal),walk]]:[])],L('行跡　／　青色所在區　金點已造訪　◆ 目標','ATLAS   /   CYAN · HERE     GOLD · VISITED   ◆ GOAL'));
  $('#text').insertAdjacentHTML('beforebegin','<div id="atlas"><svg viewBox="0 0 370 222" role="img" aria-label="'+nodes[current][2]+'"><path fill="#17384c" d="M269 4 Q238 27 296 60 T348 149 L370 151 V4Z"/><g stroke-width="2" fill="none">'+path+'</g>'+stops+'<path fill="#d9c39a" d="M34 28l-7 17 7-4 7 4Z"/><text x="29" y="22" fill="#d9c39a">N</text></svg></div>');
}
