// 糧路簿。每張收據和每一處料箱都有固定存檔鍵。只用遊戲內經過的秒數算補貨。
import { MAT,UP } from './data.js';
export const orders=[
 ['一袋少了三兩','沿著西路找出失重的那一段。','秤沒有壞。磨坊把每一袋的三兩麥留給了推車的人。尼洛在簿尾多添了一欄「腳力」。'],
 ['空車的回程','核對東路三張沒有貨重的回單。','空車上坐的是收割後回鄉的短工。最後一張回單背後，七個人按了七個手印。'],
 ['斷橋上的晚飯','沿斷橋兩岸找守橋人的值夜記錄。','南岸的湯鍋早已見底。北岸的回條卻寫著「收兩份」。原來有人每天都替下一班留一碗。'],
 ['最後一斗種麥','循北崖舊印找回春播的種麥帳。','最後一斗沒進塔。袋底縫著一張田契，明年第一茬麥仍要送回這片地。']
];
export const seals=[
 [-13,138,'西門短秤','用麻繩綁的第一張秤單，紙角還黏著三粒麥。'],
 [-76,114,'轍邊的秤砣','兩道車轍一樣深，少掉的重量一直都在車上。'],
 [-160,108,'磨坊飯票','票上寫著三兩粗麥，領票人是推車的老歐。'],
 [35,129,'空車牌','這塊牌沒有打孔，車把卻被七雙手磨亮了。'],
 [84,115,'歇腳的木凳','車夫把一段舊車軸鋸成了七個小木凳。'],
 [148,102,'歸鄉手印','紅泥指印一字排開，最後一枚只有半個拇指。'],
 [-182,83,'南岸湯勺','木柄上刻了兩道淺痕。'],
 [-207,57,'留飯竹筒','筒蓋內側結了白白的鹽霜。'],
 [-197,-38,'北岸值更牌','交班時刻往後推了一刻，剛好夠兩人一起吃完。'],
 [-106,-53,'雙斗封條','兩枚封蠟一新一舊，舊的印著一株幼芽。'],
 [-42,-103,'退倉單','退回一斗，理由欄只畫了三條田埂。'],
 [89,-81,'縫袋針','袋口的針腳刻意留了個能伸進手的缺口。']
].map(([x,z,name,note],i)=>({id:'d'+i,x,z,name,note,order:Math.floor(i/3)}));
export const bins=[[-28,118],[53,120],[-120,117],[112,101],[-175,99],[-207,74],[73,97],[-188,-43],[-119,-48],[-78,-54],[31,-68],[104,-77]]
.map(([x,z],i)=>{const mat=['tooth','shell','tooth','shell','tooth','shell','tooth','iron','shell','iron','iron','iron'][i];return {id:'b'+i,x,z,mat,name:MAT[mat]+'料箱'};});
export const gear=[
 ['wlv','平衡者長劍','每階攻擊力 +14%',5],
 ['vest','鉚釘護胸','每階受擊傷害減少 4%',3],
 ['boots','巡倉短靴','每階衝刺耗力減少 8%',3],
 ['band','搬運腕帶','每階扛袋時每秒多回復 3 點耐力',3]
];
const points=[...seals,...bins];
export function ledger(s={}){
  const next={};
  for(const b of bins)if(Number.isFinite(s?.next?.[b.id]))next[b.id]=s.next[b.id];
  const valid=['','forge',...points.map(p=>p.id),...orders.map((_,i)=>'o'+i),...gear.map(([k])=>'need-'+k)];
  const state={next,book:seals.filter(p=>s?.book?.includes?.(p.id)).map(p=>p.id),track:valid.includes(s?.track)?s.track:''};
  for(const [k] of gear.slice(1))state[k]=Number.isInteger(s?.[k])?Math.max(0,Math.min(3,s[k])):0;
  return state;
}
export const count=(G,i)=>seals.filter(p=>p.order===i&&G.book.book.includes(p.id)).length;
export const wait=(G,b)=>Math.max(0,Math.ceil((G.book.next[b.id]||0)-G.playT));
export function recipe(G,k){
  const lvl=k==='wlv'?G.p.wlv:G.book[k],max=gear.find(t=>t[0]===k)[3];
  if(lvl>=max)return null;
  if(k==='wlv')return UP[lvl]||{need:{iron:lvl,shell:lvl+1,tooth:3},col:900*lvl};
  const mat={vest:'shell',boots:'tooth',band:'iron'}[k];
  return {need:{[mat]:2+lvl,...(lvl===2?{[k==='vest'?'iron':'shell']:2}:{})},col:450*(lvl+1)};
}
export function enough(G,u){
  return !!u&&G.p.col>=u.col&&Object.entries(u.need).every(([m,n])=>G.p.mat[m]>=n);
}
export function improve(G,k,expected){
  const P=G.p,S=k==='wlv'?P:G.book,u=recipe(G,k);
  if(S[k]!==expected||!enough(G,u))return false;
  for(const [m,n] of Object.entries(u.need))P.mat[m]-=n;
  P.col-=u.col;S[k]++;
  if(G.book.track==='need-'+k)G.book.track='';
  G.save();return true;
}
export function goal(G){
  if(!G.book?.track||G.place!=='field')return null;
  const t=G.book.track,p=G.p.p,near=l=>l.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
  if(t[0]==='o')return near(seals.filter(s=>s.order===Number(t.slice(1))&&!G.book.book.includes(s.id)));
  if(t.startsWith('need-')){
    const u=recipe(G,t.slice(5));
    if(!u)return null;
    const todo=bins.filter(b=>G.p.mat[b.mat]<u.need[b.mat]);
    if(todo.length)return near(todo.filter(b=>!wait(G,b)))||todo.sort((a,b)=>wait(G,a)-wait(G,b))[0];
  }
  if(t==='forge'||t.startsWith('need-')){
    const {x,z}=G.npc.sig.root.position;return {x,z,name:'希格的鍛鏈坊'};
  }
  return points.find(q=>q.id===t);
}
export function take(G,p){
  const s=G.book;
  if(p.mat){
    if(wait(G,p))return false;
    G.p.mat[p.mat]+=2;s.next[p.id]=G.playT+150;
    G.ui.toast(MAT[p.mat]+' ×2　料箱 150 秒後補貨',3);
  }else{
    if(s.book.includes(p.id))return false;
    s.book.push(p.id);
    const done=count(G,p.order)===3;
    if(done){
      G.p.col+=1600;G.p.pot+=2;
      if(s.track==='o'+p.order)s.track='';
    }
    G.ui.toast(p.note+(done?'　委託完成，獲得 1,600 珂爾與藥水 ×2。':''),6);
  }
  if(s.track===p.id)s.track='';
  G.snd.play('get');G.ui.quest(G);G.save();return true;
}
export function* actions(G){
  for(const p of points){
    if((p.mat?wait(G,p):G.book.book.includes(p.id)))continue;
    yield {...p,r:2.5,l:(p.mat?'取料 · ':'拓印 · ')+p.name,f:()=>take(G,p)};
  }
}
export function page(ui,h,forge=false){
  const G=ui.G,s=G.book;
  const btn=(t,fn)=>h('button',{on:fn},t);
  const track=id=>{s.track=id;ui.quest(G);ui.close();G.save();};
  const cards=gear.map(([k,name,effect])=>{
    const lvl=k==='wlv'?G.p.wlv:s[k],u=recipe(G,k);
    const b=btn(forge?'強化':enough(G,u)?'找希格':'追蹤缺料',()=>{
      if(!forge)return track('need-'+k);
      if(improve(G,k,lvl)){G.snd.play('hammer');ui.forge(G);}
    });
    b.disabled=!u||(forge&&!enough(G,u));
    const cost=u?Object.entries(u.need).map(([m,n])=>MAT[m]+' '+G.p.mat[m]+'/'+n).join(' · ')+'　'+u.col+' 珂爾':'已達最高階';
    return h('section',{},h('strong',{},name+' +'+lvl),h('p',{},effect),h('small',{},cost),u?b:null);
  });
  const top=h('div',{cls:'waybar'},h('b',{},'拓印 '+s.book.length+' / 12　'+G.p.col.toLocaleString()+' 珂爾'),btn(forge?'離開':'回主線',()=>forge?ui.close():track('')));
  const log=orders.map(([name,hint,end],i)=>{
    const n=count(G,i);
    return h('section',{},h('strong',{},name+'　'+n+'/3'),h('p',{},n===3?end:hint),
      ...seals.filter(q=>q.order===i&&s.book.includes(q.id)).map(q=>h('small',{},q.name+'　'+q.note)),
      n===3?h('b',{},'已領取 1,600 珂爾與藥水 ×2'):btn(s.track==='o'+i?'停止追蹤':'追蹤委託',()=>track(s.track==='o'+i?'':'o'+i)));
  });
  return [top,...(forge?[]:[h('h3',{},'糧運委託'),h('div',{cls:'waycards'},log)]),h('h3',{},'鍛鏈坊 · 裝備強化'),h('div',{cls:'waycards'},cards)];
}
