// 第 38 層 M23 城內配置粗稿 v0.1 產生器（僅供討論，不是實作）。座標用城市座標：u＝由城門往洞內（公尺），v＝左右（面向洞內，右為正）。
import { writeFileSync } from 'node:fs';
globalThis.location={search:'?road=21'};
const D='file:///E:/sao-100-floors/docs/demos/floor-038/';
const W2 = await import(D+'m2-world.js'), M10 = await import(D+'m10-world.js');
const s=1.9, OX=20, OY=20, VW=270, UT=528, MW=OX*2+VW*2*s, MH=OY*2+(UT+10)*s, PW=520;
const X=(v)=>(OX+(v+VW)*s).toFixed(1), Y=(u)=>(OY+(UT-u)*s).toFixed(1), pt=(p)=>X(p[1])+','+Y(p[0]), line=(P)=>P.map(pt).join(' ');
let o=[]; const A=(t)=>o.push(t);
let seed=2338; const rnd=()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const smooth=(P,k=5)=>{ if(P.length<3) return P; const out=[]; for(let i=0;i<P.length-1;i++){ const p0=P[Math.max(0,i-1)],p1=P[i],p2=P[i+1],p3=P[Math.min(P.length-1,i+2)]; for(let j=0;j<k;j++){ const t=j/k,t2=t*t,t3=t2*t; out.push([0,1].map(a=>0.5*((2*p1[a])+(-p0[a]+p2[a])*t+(2*p0[a]-5*p1[a]+4*p2[a]-p3[a])*t2+(-p0[a]+3*p1[a]-3*p2[a]+p3[a])*t3))); } } out.push(P[P.length-1]); return out; };
const dSeg=(p,a,b)=>{ const vx=b[0]-a[0],vy=b[1]-a[1],l=vx*vx+vy*vy||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vy)/l)); return Math.hypot(p[0]-a[0]-t*vx,p[1]-a[1]-t*vy); };
const dPoly=(p,P)=>{ let m=1e9; for(let i=0;i<P.length-1;i++) m=Math.min(m,dSeg(p,P[i],P[i+1])); return m; };
const inPoly=(p,P)=>{ let c=false; for(let i=0,j=P.length-1;i<P.length;j=i++){ if(((P[i][1]>p[1])!==(P[j][1]>p[1]))&&(p[0]<(P[j][0]-P[i][0])*(p[1]-P[i][1])/(P[j][1]-P[i][1])+P[i][0])) c=!c; } return c; };
const hw=(u)=>u<250?250:W2.caveHW(u);
// ---------- 平原城區：街道 ----------
const ST=[ // [名稱, 半寬, 控制點(u,v)]
 ['主道（寬度保留）',4,[[0,0],[61,0],[110,6],[170,-6],[215,4],[252,0]]],
 ['',2.4,[[61,-20],[67,-60],[64,-100],[60,-160],[52,-228]]],
 ['',2.4,[[61,20],[52,95],[42,160],[55,230]]],
 ['',2.4,[[120,-236],[128,-170],[112,-100],[118,-40],[112,4]]],
 ['',2.4,[[112,6],[124,60],[110,130],[125,200],[118,238]]],
 ['',2.4,[[190,-232],[200,-150],[186,-80],[196,-4]]],
 ['',2.4,[[196,-2],[190,70],[204,140],[192,226]]],
 ['',2.2,[[64,-100],[90,-112],[112,-100],[150,-90],[186,-80],[242,-96]]],
 ['',2.2,[[60,-160],[100,-176],[128,-170],[165,-158],[200,-150],[243,-162]]],
 ['',2.2,[[52,95],[88,82],[124,60],[160,72],[190,70],[241,82]]],
 ['',2.2,[[42,160],[80,168],[117,166],[155,150],[204,140],[243,152]]],
 ['',2,[[16,-236],[20,-150],[15,-95]]], ['',2,[[16,236],[20,150],[15,95]]],
 ['',2,[[150,-90],[158,-45],[150,-8]]], ['',2,[[160,72],[152,35],[158,4]]],
 ['',2,[[90,-112],[84,-150],[100,-176]]], ['',2,[[88,82],[80,120],[80,168]]],
 ['',2,[[224,-232],[232,-200],[243,-162]]], ['',2,[[226,228],[234,190],[243,152]]],
].map(([name,h,P])=>({name,h,P:smooth(P)}));
// 巷弄：由次要街道垂直岔出的短巷
for(let k=0;k<400&&ST.length<58;k++){ const S0=ST[1+Math.floor(rnd()*10)], i=2+Math.floor(rnd()*(S0.P.length-4)), a=S0.P[i], b=S0.P[i+1], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1, sd=rnd()<0.5?1:-1, n=[-(b[1]-a[1])/l*sd,(b[0]-a[0])/l*sd], L=20+rnd()*22, bend=(rnd()-0.5)*10;
  const P=[a,[a[0]+n[0]*L*0.5+(b[0]-a[0])/l*bend,a[1]+n[1]*L*0.5+(b[1]-a[1])/l*bend],[a[0]+n[0]*L,a[1]+n[1]*L]]; const e=P[2]; if(e[0]<12||e[0]>244||Math.abs(e[1])>238) continue;
  let ok=true; for(const T of ST){ if(T===S0) continue; if(dPoly(P[1],T.P)<9||dPoly(e,T.P)<5&&T.h>2.1) { ok=false; break; } } if(!ok) continue; if(ST.some(T=>T.alley&&Math.hypot(T.P[0][0]-a[0],T.P[0][1]-a[1])<16)) continue;
  ST.push({name:'',h:1.2,alley:true,P:smooth(P,4)}); }
const SQ=[ {n:'城門廣場（保留）',r:[7,61,-33,33]}, {n:'水池（保留）',r:[16,56,-84,-36],pool:true}, {n:'井亭小廣場',c:[115,-100],rad:13}, {n:'市場廣場',c:[124,60],rad:15}, {n:'樹蔭小廣場',c:[200,-150],rad:9}, {n:'樹蔭小廣場',c:[204,140],rad:9}, {n:'洞前廣場',c:[236,0],rad:20} ];
const inSq=(p,m=0)=>SQ.some(q=>q.r?(p[0]>q.r[0]-m&&p[0]<q.r[1]+m&&p[1]>q.r[2]-m&&p[1]<q.r[3]+m):Math.hypot(p[0]-q.c[0],p[1]-q.c[1])<q.rad+m);
// ---------- 洞內平台（盆地式）----------
const PF=[ // id, 高度, 多邊形(u,v), 名稱
 ['E',33,[[250,-60],[250,60],[263,70],[263,-70]],'入洞階（先上幾階）'],
 ['A',36,[[263,-98],[263,98],[300,104],[352,92],[352,-94],[305,-102]],'① 中央低台'],
 ['L1',46,[[258,-150],[262,-100],[305,-104],[350,-96],[346,-146],[300,-154]],'② 左二'],
 ['R1',46,[[258,150],[262,100],[300,106],[350,94],[346,150],[300,156]],'② 右二'],
 ['L2',56,[[262,-212],[258,-152],[300,-156],[344,-148],[342,-206],[300,-214]],'③ 左三'],
 ['R2',56,[[262,212],[258,152],[300,158],[344,152],[342,208],[300,214]],'③ 右三'],
 ['B',68,[[352,-204],[354,-96],[352,94],[354,206],[412,190],[414,-188]],'④ 橫台（全寬）'],
 ['C',82,[[414,-186],[412,188],[462,160],[464,-158]],'⑤ 上台'],
 ['D',96,[[464,-150],[462,152],[503,92],[505,-90]],'⑥ 匠人頂'],
];
const floorY=(u,v)=>{ if(u<60) return 12; if(u<250) return 12+18*(u-60)/190; let y=30; for(const [,h,P] of PF) if(inPoly([u,v],P)) y=h; return y; };
const COURT=[ {c:[308,0],ru:36,rv:46,n:'下城大廣場'}, {c:[383,0],ru:16,rv:44,n:'橫台中庭'}, {c:[437,-60],ru:13,rv:22,n:'鍛造場'}, {c:[484,0],ru:11,rv:26,n:'井口平台'} ];
const inCourt=(p,m=0)=>COURT.some(q=>((p[0]-q.c[0])/(q.ru+m))**2+((p[1]-q.c[1])/(q.rv+m))**2<1);
const CP=[ // 洞內小路與階梯（u,v）
 [[250,0],[263,0],[308,0],[352,0],[383,0],[414,0],[462,0],[484,0]],
 [[290,-98],[292,-128],[296,-152],[300,-190]], [[290,98],[292,128],[296,152],[300,190]],
 [[330,-96],[334,-120],[330,-150],[322,-180]], [[330,96],[334,120],[330,150],[322,180]],
 [[346,-125],[358,-128],[372,-120]], [[346,125],[358,128],[372,120]], [[342,-180],[356,-176],[370,-165]], [[342,180],[356,176],[370,165]],
 [[272,-70],[270,-96],[268,-125]], [[272,70],[270,96],[268,125]],
 [[383,-44],[380,-100],[386,-150],[380,-190]], [[383,44],[380,100],[386,150],[380,190]],
 [[412,-90],[420,-92],[432,-84]], [[412,95],[420,98],[432,90]], [[412,-150],[422,-148],[436,-135]], [[412,150],[422,148],[436,138]],
 [[437,-82],[440,-120],[446,-150]], [[437,60],[442,110],[448,146]], [[462,-60],[470,-60],[480,-48]], [[462,70],[470,68],[480,54]],
 [[484,-26],[488,-60],[494,-82]], [[484,26],[488,60],[494,84]],
].map(P=>smooth(P,4));
// ---------- 建物 ----------
const B=[]; const hit=(c,r)=>B.some(b=>Math.hypot(b.c[0]-c[0],b.c[1]-c[1])<(b.r+r)*0.74);
const rect=(c,t,w,d)=>{ const n=[-t[1],t[0]]; return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[c[0]+t[0]*a*w/2+n[0]*b*d/2,c[1]+t[1]*a*w/2+n[1]*b*d/2]); };
const resample=(P,st=1)=>{ const out=[P[0]]; let carry=0; for(let i=1;i<P.length;i++){ const a=P[i-1], b=P[i], l=Math.hypot(b[0]-a[0],b[1]-a[1]); let d=st-carry; while(d<=l){ out.push([a[0]+(b[0]-a[0])*d/l,a[1]+(b[1]-a[1])*d/l]); d+=st; } carry=l-(d-st); } return out; };
for(const S0 of ST){ const RP=resample(S0.P,1); for(const sd of [1,-1]) for(const row of (S0.alley?[0]:[0,1,2])){ let acc=0, next=1+rnd()*3;
  for(let i=1;i<RP.length;i++){ const a=RP[i-1], b=RP[i], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1; acc+=l; if(acc<next) continue; acc=0;
    const main=S0.h>=4, w=(main?9:6)+rnd()*(main?6:4.5), d=(main?10:6.5)+rnd()*3.5, t=[(b[0]-a[0])/l,(b[1]-a[1])/l], n=[-t[1]*sd,t[0]*sd];
    next=w+(rnd()<0.14?2.2:0.4); if(row===1&&rnd()<0.2) continue; if(row===2&&rnd()<0.5) continue; if(S0.alley&&rnd()<0.3) continue;
    const off=S0.h+0.4+d/2+row*(d+0.8+rnd()*0.8), c=[b[0]+n[0]*off,b[1]+n[1]*off], r=Math.hypot(w,d)/2;
    if(c[0]<11||c[0]>247||Math.abs(c[1])>241||inSq(c,r*0.72)||hit(c,r)) continue;
    let bad=false; for(const T of ST){ if(T===S0) continue; if(dPoly(c,T.P)<T.h+Math.min(w,d)/2+0.2){ bad=true; break; } } if(bad) continue;
    B.push({c,r,P:rect(c,t,w,d),zone:'plain',main,fl:main?(rnd()<0.5?3:2):(rnd()<0.25?3:2)}); } } }
const nPlain=B.length;
for(const [id,h,P] of PF){ if(id==='E') continue; const us=P.map(p=>p[0]), vs=P.map(p=>p[1]);
  for(let u=Math.min(...us)+5;u<Math.max(...us)-3;u+=8.2) for(let v=Math.min(...vs)+5;v<Math.max(...vs)-3;v+=7.6){
    const c=[u+(rnd()-0.5)*3.4,v+(rnd()-0.5)*3.2]; if(!inPoly(c,P)||Math.abs(c[1])>hw(c[0])-7||inCourt(c,5)) continue; if(rnd()<0.13) continue;
    let bad=false; for(const Q of CP) if(dPoly(c,Q)<4.6){ bad=true; break; } if(bad) continue;
    for(const q of [[4.5,0],[-4.5,0],[0,4.5],[0,-4.5]]) if(!inPoly([c[0]+q[0],c[1]+q[1]],P)) bad=true; if(bad) continue;
    const w=5.4+rnd()*3.2, d=5.2+rnd()*2.6, r=Math.hypot(w,d)/2; if(hit(c,r)) continue; const a=(rnd()-0.5)*0.5;
    B.push({c,r,P:rect(c,[Math.cos(a),Math.sin(a)],w,d),zone:id,fl:rnd()<0.35?3:2}); } }
// ---------- 繪圖 ----------
A(`<rect x="0" y="0" width="${MW}" height="${MH}" fill="#8b8a80"/>`);
A(`<polygon points="${line([[0,-250],[0,250],[250,250],[250,-250]])}" fill="#ece3cf"/>`);
const cave=[]; for(let u=250;u<=520;u+=6) cave.push([u,-hw(u)]); for(let u=520;u>=250;u-=6) cave.push([u,hw(u)]);
A(`<polygon points="${line(cave)}" fill="#5f5b57"/>`);
const hc=(h)=>({33:'#d8cfbb',36:'#e6dcc0',46:'#d9c9a2',56:'#cbb486',68:'#bfa06f',82:'#ad8a5a',96:'#967347'})[h];
for(const [id,h,P,n] of PF) A(`<polygon points="${line(P)}" fill="${hc(h)}" stroke="#5a4526" stroke-width="1.6"/>`);
for(const q of SQ){ if(q.r) A(`<rect x="${X(q.r[2])}" y="${Y(q.r[1])}" width="${((q.r[3]-q.r[2])*s).toFixed(1)}" height="${((q.r[1]-q.r[0])*s).toFixed(1)}" fill="${q.pool?'#9fd3e6':'#f6efdc'}" stroke="#8a6d3b" stroke-width="1.2"/>`); else A(`<circle cx="${X(q.c[1])}" cy="${Y(q.c[0])}" r="${(q.rad*s).toFixed(1)}" fill="#f6efdc" stroke="#8a6d3b" stroke-width="1.2"/>`); }
for(const q of COURT) A(`<ellipse cx="${X(q.c[1])}" cy="${Y(q.c[0])}" rx="${(q.rv*s).toFixed(1)}" ry="${(q.ru*s).toFixed(1)}" fill="#f6efdc" fill-opacity="0.85" stroke="#8a6d3b" stroke-width="1.2" stroke-dasharray="4 3"/>`);
for(const S0 of ST) A(`<polyline points="${line(S0.P)}" fill="none" stroke="${S0.h>=4?'#fffdf6':'#f7f1e2'}" stroke-width="${(S0.h*2*s).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`);
for(const Q of CP) A(`<polyline points="${line(Q)}" fill="none" stroke="#fff7e0" stroke-width="${(2.6*s).toFixed(1)}" stroke-linecap="round" stroke-dasharray="${(1.2*s).toFixed(1)} ${(1.0*s).toFixed(1)}"/>`);
const bc=(b)=>b.zone==='plain'?(b.main?'#c9744c':b.fl===3?'#b9603f':'#d98f63'):({A:'#c98a5a',L1:'#b9794c',R1:'#b9794c',L2:'#a86a40',R2:'#a86a40',B:'#9c5f3c',C:'#8a5136',D:'#74432f'})[b.zone];
for(const b of B) A(`<polygon points="${line(b.P)}" fill="${bc(b)}" stroke="#4a2a1e" stroke-width="0.5"/>`);
A(`<polygon points="${line([[0,-250],[0,250],[250,250],[250,-250]])}" fill="none" stroke="#5c4c34" stroke-width="4"/>`);
A(`<rect x="${X(-5)}" y="${Y(3)}" width="${(10*s).toFixed(1)}" height="${(6*s).toFixed(1)}" fill="#1f2d3d"/>`);
const lab=(u,v,t,cls='lab',anc='middle')=>A(`<text x="${X(v)}" y="${Y(u)}" text-anchor="${anc}" class="${cls}">${t}</text>`);
lab(-8,0,'外城門','key'); lab(34,0,'城門廣場','sq'); lab(36,-60,'水池','sq'); lab(124,60,'市場','sq'); lab(115,-100,'井亭','sq'); lab(236,0,'洞前廣場','sq');
for(const q of COURT) lab(q.c[0]-2,q.c[1],q.n,'sq');
for(const [id,h,P,n] of PF){ if(id==='E'||id==='A'||id==='B') continue; const c=P.reduce((a,p)=>[a[0]+p[0]/P.length,a[1]+p[1]/P.length],[0,0]); lab(c[0],c[1],n+' +'+(h-30)+' m','pf'); }
lab(340,-60,'① 中央低台 +6 m','pf'); lab(404,-140,'④ 橫台 +38 m','pf'); lab(257,0,'入洞階 +3 m','pf');
lab(170,-205,'西北住宅群','dist'); lab(165,205,'東北住宅群','dist'); lab(85,-200,'工坊街（M13 沿用）','dist'); lab(82,205,'倉庫與車馬','dist'); lab(150,30,'主道商店街','dist');
lab(322,-182,'老街','dist'); lab(322,182,'老街','dist'); lab(396,120,'考古與拓本坊','dist'); lab(396,-120,'武器店街','dist'); lab(448,95,'研究修復','dist'); lab(448,-118,'鍛造','dist'); lab(494,48,'挖掘工坊','dist');
// 比例尺
A(`<g transform="translate(${MW-150},${MH-30})"><rect x="-8" y="-20" width="140" height="40" fill="#fff" fill-opacity="0.9" stroke="#999"/><line x1="0" y1="0" x2="${50*s}" y2="0" stroke="#222" stroke-width="3"/><text x="0" y="15" class="sm">0</text><text x="${50*s-16}" y="15" class="sm">50 m</text></g>`);
// ---------- 右側面板：剖面與說明 ----------
const px=MW+20; let py=34; A(`<rect x="${MW}" y="0" width="${PW}" height="${MH}" fill="#fbfaf6"/>`);
A(`<text x="${px}" y="${py}" class="ttl">第 38 層｜科里基昂城內配置粗稿 v0.1</text>`); py+=22;
A(`<text x="${px}" y="${py}" class="sm">城牆、城門、廣場、水池、洞口與洞寬取自遊戲資料；街道、建築群、洞內平台全為提案</text>`); py+=18;
A(`<text x="${px}" y="${py}" class="sm">建物 ${B.length} 棟（平原 ${nPlain}、洞內 ${B.length-nPlain}）；現況全城 259 棟</text>`); py+=30;
const sec=(title,pts,x0,y0,w,h,xr,lbl)=>{ A(`<text x="${x0}" y="${y0-8}" class="lab">${title}</text><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#fff" stroke="#bbb"/>`); const sx=(x)=>x0+(x-xr[0])/(xr[1]-xr[0])*w, sy=(y)=>y0+h-8-(y-10)/(110-10)*(h-18);
  A(`<polyline points="${pts.map(p=>sx(p[0]).toFixed(1)+','+sy(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="#7a5a2c" stroke-width="2.4"/>`); for(const [x,y,t] of lbl) A(`<text x="${sx(x).toFixed(1)}" y="${(sy(y)-6).toFixed(1)}" text-anchor="middle" class="sm">${t}</text>`); return [sx,sy]; };
{ const pts=[]; for(let v=-214;v<=214;v+=2) pts.push([v,floorY(305,v)]); const [sx,sy]=sec('橫剖面（在入洞後約 55 m 處，面向洞內）｜對照層主示意圖',pts,px,py+10,PW-40,150,[-225,225],[[0,36,'① 中央低台'],[-125,46,'②'],[125,46,'②'],[-182,56,'③'],[182,56,'③']]);
  A(`<polyline points="${[-214,-150,-80,0,80,150,214].map(v=>sx(v).toFixed(1)+','+sy(36+ (1-(v/230)**2)*70).toFixed(1)).join(' ')}" fill="none" stroke="#999" stroke-dasharray="4 4"/><text x="${sx(0)}" y="${sy(104)-4}" text-anchor="middle" class="sm" fill="#777">洞頂（示意）</text>`); py+=190; }
{ const pts=[]; for(let u=0;u<=506;u+=2) pts.push([u,floorY(u,0)]); const cur=[]; for(let u=0;u<=506;u+=2) cur.push([u,u<292?W2.cityFloor(u,0):Math.min(142,44+14*Math.floor((u-292)/30))]);
  const x0=px,y0=py+10,w=PW-40,h=170, sx=(x)=>x0+x/506*w, sy=(y)=>y0+h-8-(y-10)/(145-10)*(h-18);
  A(`<text x="${x0}" y="${y0-8}" class="lab">縱剖面（沿主道中線，城門 → 洞底）</text><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#fff" stroke="#bbb"/>`);
  A(`<polyline points="${cur.map(p=>sx(p[0]).toFixed(1)+','+sy(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="#bbb" stroke-width="1.6" stroke-dasharray="5 4"/>`);
  A(`<polyline points="${pts.map(p=>sx(p[0]).toFixed(1)+','+sy(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="#7a5a2c" stroke-width="2.4"/>`);
  for(const [u,y,t] of [[30,12,'城門'],[250,30,'洞口'],[308,36,'①'],[383,68,'④'],[437,82,'⑤'],[484,96,'⑥']]) A(`<text x="${sx(u).toFixed(1)}" y="${(sy(y)-6).toFixed(1)}" text-anchor="middle" class="sm">${t}</text>`);
  A(`<text x="${x0+8}" y="${y0+16}" class="sm" fill="#888">灰虛線＝現況七層整齊階梯（最高 +112 m）；棕線＝提案（最高 +66 m）</text>`); py+=210; }
A(`<text x="${px}" y="${py}" class="lab">平原城區</text>`); py+=18;
for(const t of ['主道由城門到洞口，寬度保留，沿線是兩三層樓的商店街','其餘街道縮窄到約 4–5 m，走向略彎；巷弄約 2.5 m','建築貼著街邊成排、背後再一排，群與群之間才是路','城門廣場與水池保留；另加市場、井亭、樹蔭、洞前幾個小廣場','工坊街（已認可的 M13）沿用，移到西南街區']){ A(`<text x="${px+6}" y="${py}" class="sm">・${t}</text>`); py+=17; } py+=12;
A(`<text x="${px}" y="${py}" class="lab">洞城</text>`); py+=18;
for(const t of ['入洞先上幾階（+3 m）到洞前，再上到中央低台（+6 m）','中央低台是最大的平整空間；左右各兩階往洞壁升高（+16、+26 m）','往內是橫跨全寬的橫台（+38 m），再上台（+52 m）、匠人頂（+66 m）','高度由七層減為六種，但每種拆成好幾塊，之間靠小路與階梯相連','洞內放武器店、鍛造、考古、拓本、挖掘相關的工坊與店舖','虛線橢圓＝保留的平整公共空間（之後可加攤販、大樹）']){ A(`<text x="${px+6}" y="${py}" class="sm">・${t}</text>`); py+=17; } py+=12;
A(`<text x="${px}" y="${py}" class="lab">洞內高度色階</text>`); py+=10; [[36,'① +6'],[46,'② +16'],[56,'③ +26'],[68,'④ +38'],[82,'⑤ +52'],[96,'⑥ +66']].forEach(([h,t],i)=>{ A(`<rect x="${px+i*78}" y="${py}" width="70" height="16" fill="${hc(h)}" stroke="#5a4526"/><text x="${px+i*78+35}" y="${py+30}" text-anchor="middle" class="sm">${t} m</text>`); });
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${MW+PW}" height="${MH}" viewBox="0 0 ${MW+PW} ${MH}" font-family="'Microsoft JhengHei','Noto Sans TC',sans-serif">
<style>.ttl{font-size:17px;font-weight:700;fill:#1f2d3d}.lab{font-size:13px;font-weight:700;fill:#1f2d3d}.sm{font-size:11.5px;fill:#444}.key{font-size:13px;font-weight:700;fill:#fff;paint-order:stroke;stroke:#1f2d3d;stroke-width:3px}.sq{font-size:11px;fill:#6b5327;paint-order:stroke;stroke:#fff;stroke-width:2.5px}.pf{font-size:11.5px;font-weight:700;fill:#3b2a10;paint-order:stroke;stroke:#fff;stroke-width:3px}.dist{font-size:12.5px;font-weight:700;fill:#1f2d3d;paint-order:stroke;stroke:#fff;stroke-width:3.5px}</style>
${o.join('\n')}
</svg>`;
writeFileSync('E:/sao-100-floors/floors/floor-038/M23_CITY_PLAN_01.svg', svg);
const fp=B.filter(b=>b.zone==='plain').reduce((a,b)=>a+0,0);
console.log('buildings',B.length,'plain',nPlain,'cave',B.length-nPlain,'streets',ST.length,'alleys',ST.filter(t=>t.alley).length,'size',MW+PW,MH,'py',py);
