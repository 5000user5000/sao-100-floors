import { writeFileSync } from 'node:fs';
globalThis.location={search:'?road=21'};
const D='file:///E:/sao-100-floors/docs/demos/floor-038/';
const M8 = await import(D+'m8-world.js'), W2 = await import(D+'m2-world.js'), W1 = await import(D+'m1-world.js');
const V=process.env.V==='d'?{X0:-2700,N1:120,WM:620,HM:520,s:2.0,st:10,out:'M22_OUTSKIRTS_PLAN_01_DETAIL.svg',t:'主路近景（初見點到外城門）'}:{X0:-3000,N1:300,WM:1500,HM:1300,s:0.8,st:20,out:'M22_OUTSKIRTS_PLAN_01.svg',t:'全區'};
const X0=V.X0, N1=V.N1, WM=V.WM, HM=V.HM, s=V.s, MW=WM*s, MH=HM*s, PW=400;
const X=(x)=>((x-X0)*s).toFixed(1), Y=(n)=>((N1-n)*s).toFixed(1), pt=(p)=>X(p[0])+','+Y(p[1]);
const line=(pts)=>pts.map(pt).join(' ');
let o=[];
const A=(t)=>o.push(t);
// 地形色塊
const st=V.st; const band=(h)=>h<3?'#8fc3d6':h<16?'#dfe9c3':h<45?'#cfdcb0':h<110?'#b9c39a':h<220?'#a3a58c':'#8d8c7f';
A('<g shape-rendering="crispEdges">');
for(let n=N1;n>N1-HM;n-=st){ let run=null; for(let x=X0;x<=X0+WM;x+=st){ const c=x<X0+WM?band(M8.groundY(x+st/2,n-st/2)):null; if(run&&run.c===c) run.w+=st; else { if(run) A(`<rect x="${X(run.x)}" y="${Y(n)}" width="${(run.w*s).toFixed(1)}" height="${(st*s).toFixed(1)}" fill="${run.c}"/>`); run=c?{x,c,w:st}:null; } } }
A('</g>');
const inB=(p)=>p[0]>X0-60&&p[0]<X0+WM+60&&p[1]<N1+60&&p[1]>N1-HM-60;
// 河
const riv=W1.RIVER.pts.filter(inB);
if(riv.length>1) A(`<polyline points="${line(riv)}" fill="none" stroke="#5aa7c7" stroke-width="${46*s}" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>`);
if(riv.length>1) A(`<polyline points="${line(riv)}" fill="none" stroke="#9fd3e6" stroke-width="${22*s}" stroke-linecap="round" stroke-linejoin="round"/>`);
// 城
const fc=W2.fromC, cw=W2.CITY.wallV, cu=W2.CAVE.u0, cd=W2.CAVE.depth, ch=W2.CAVE.hw;
A(`<polygon points="${line([fc(0,-cw),fc(0,cw),fc(cu,cw),fc(cu,-cw)])}" fill="#e9dcc3" stroke="#7a6a50" stroke-width="3"/>`);
A(`<polygon points="${line([fc(cu,-ch),fc(cu,ch),fc(cu+cd,ch*0.7),fc(cu+cd,-ch*0.7)])}" fill="#6f6a66" stroke="#4a4642" stroke-width="2" opacity="0.75"/>`);
// 規劃區
const zone=(pts,fill,stroke,dash)=>A(`<polygon points="${line(pts)}" fill="${fill}" fill-opacity="0.72" stroke="${stroke}" stroke-width="1.6" ${dash?'stroke-dasharray="6 4"':''}/>`);
const Z={
 vine:[[-2335,-88],[-2235,-72],[-2245,-12],[-2345,-22]],
 orch:[[-2420,-187],[-2312,-142],[-2292,-236],[-2402,-252]],
 wheatA:[[-2535,-302],[-2335,-300],[-2322,-420],[-2545,-440]],
 wheatB:[[-2290,-335],[-2150,-365],[-2168,-470],[-2300,-452]],
 past:[[-2785,-520],[-2580,-502],[-2562,-662],[-2795,-682]],
 veg:[[-2472,8],[-2402,78],[-2362,40],[-2432,-30]],
 hay:[[-2660,-335],[-2585,-325],[-2578,-420],[-2662,-430]],
};
zone(Z.vine,'#b9a6c9','#6c4f8a'); zone(Z.orch,'#f0cf7a','#a37a17'); zone(Z.wheatA,'#ecd98a','#9a8420'); zone(Z.wheatB,'#d9cf9a','#8a7f3a',true);
zone(Z.past,'#a9d08e','#4f7d32'); zone(Z.veg,'#c6dba0','#5f7a2f'); zone(Z.hay,'#cfe0a8','#6b8a3c',true);
// 視線走廊
const RV=W2.RV, g=fc(0,0);
A(`<polygon points="${pt(RV)} ${pt(fc(60,-250))} ${pt(fc(60,250))}" fill="#ffffff" fill-opacity="0.22" stroke="#c0392b" stroke-width="1.2" stroke-dasharray="3 5"/>`);
// 引水溝（提案）
let rb=W1.RIVER.pts[0],bd=1e9; for(const p of W1.RIVER.pts){const d=Math.hypot(p[0]+2290,p[1]+800); if(d<bd){bd=d;rb=p;}}
const ditch=[[-2262,48],[-2292,-45],[-2368,-141],[-2395,-268],[-2312,-380],[-2300,-560],rb];
A(`<polyline points="${line(ditch)}" fill="none" stroke="#2f86b3" stroke-width="2.4" stroke-dasharray="9 4"/>`);
// 路
const road=W2.M2PATH; let iRV=0,b=1e9; road.pts.forEach((p,i)=>{const d=Math.hypot(p[0]-RV[0],p[1]-RV[1]); if(d<b){b=d;iRV=i;}});
const rl=(pts,w,c,d)=>A(`<polyline points="${line(pts.filter(inB))}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${d?`stroke-dasharray="${d}"`:''}/>`);
for(const k of ['e1','e2','e13','e12','e11']) { rl(M8.ROUTE[k].pts,5,'#fff'); rl(M8.ROUTE[k].pts,2.6,'#9b7b4f'); }
rl(road.pts,8,'#fff'); rl(road.pts.slice(0,iRV+1),4.4,'#8a8a8a'); rl(road.pts.slice(iRV),4.8,'#b5651d');
// 里程刻度
const L0=road.len[iRV]; let nx=100; const ticks=[];
for(let i=iRV+1;i<road.pts.length;i++){ if(road.len[i]-L0>=nx){ ticks.push([road.pts[i],nx]); nx+=100; } }
const lenGate=(()=>{let bi=0,bd2=1e9; road.pts.forEach((p,i)=>{const d=Math.hypot(p[0]-g[0],p[1]-g[1]); if(d<bd2){bd2=d;bi=i;}}); return road.len[bi]-L0;})();
for(const [p,m] of ticks){ A(`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="3.2" fill="#fff" stroke="#b5651d" stroke-width="1.5"/>`); A(`<text x="${(+X(p[0])+6).toFixed(1)}" y="${(+Y(p[1])-5).toFixed(1)}" class="sm" fill="#7a3f0c">+${m}</text>`); }
// 圖示
const dot=(p,r,f,st2='#333')=>A(`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="${r}" fill="${f}" stroke="${st2}" stroke-width="1"/>`);
const house=(p,c='#b5533c')=>A(`<rect x="${(+X(p[0])-7).toFixed(1)}" y="${(+Y(p[1])-6).toFixed(1)}" width="14" height="12" fill="${c}" stroke="#4a2a1e" stroke-width="1"/>`);
const num=(p,n,dx=0,dy=0)=>{ const x=+X(p[0])+dx,y=+Y(p[1])+dy; A(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10.5" fill="#1f2d3d"/><text x="${x.toFixed(1)}" y="${(y+4).toFixed(1)}" text-anchor="middle" class="num">${n}</text>`); };
const lab=(p,t,dx=0,dy=0,cls='lab')=>A(`<text x="${(+X(p[0])+dx).toFixed(1)}" y="${(+Y(p[1])+dy).toFixed(1)}" class="${cls}">${t}</text>`);
// 絲柏簇（不等距 3、2、4、1）
const cyp=[[-2538,-128],[-2541,-118],[-2536,-108],[-2504,-92],[-2507,-82],[-2534,-58],[-2538,-48],[-2535,-38],[-2541,-30],[-2500,-40]];
for(const p of cyp) dot(p,Math.max(3.4,2.6*s),'#2f5d3a','#17301d');
// 郊野段矮垣殘段
for(const sg of [[[-2215,-112],[-2240,-116]],[[-2262,-121],[-2300,-125]],[[-2345,-146],[-2362,-153]]]) A(`<polyline points="${line(sg)}" fill="none" stroke="#5b5b5b" stroke-width="3"/>`);
// 木柵、田埂石垣
A(`<polygon points="${line(Z.past)}" fill="none" stroke="#7b4a21" stroke-width="2.2" stroke-dasharray="2 4"/>`);
for(const k of ['wheatA','orch']) A(`<polygon points="${line(Z[k])}" fill="none" stroke="#6d6d6d" stroke-width="2.4" stroke-dasharray="14 6 3 6"/>`);
// 建物與設施
const F={ market:[-2512,-48], shrine:[-2548,-162], orchHut:[-2368,-240], farm:[-2462,-462], barn:[-2438,-470], thresh:[-2405,-455], herd:[-2672,-498], junction:[-2100,-330], mill:[-2044,-764], wash:[-1830,-405], stone:[-2625,-98], culvert:[-2368,-141], hayS:[-2625,-385] };
A(`<circle cx="${X(F.market[0])}" cy="${Y(F.market[1])}" r="${30*s}" fill="#f4e6c8" stroke="#8a6d3b" stroke-width="1.6"/>`);
house(F.orchHut); house(F.farm); house(F.barn,'#8c6239'); house(F.herd,'#8c6239'); house(F.mill,'#6b7f99'); house(F.junction,'#c98a4b');
dot(F.shrine,5,'#fff'); dot(F.thresh,8,'#e8d9a0','#8a7f3a'); dot(F.stone,5,'#bdbdbd'); dot(F.culvert,4,'#fff','#2f86b3'); dot(F.wash,5,'#9fd3e6'); dot(F.hayS,5,'#d9b84a');
// 既有地標
dot(RV,6,'#c0392b','#fff'); lab(RV,'初見科里基昂（M21 753 m）',10,-10,'key');
dot(g,6,'#1f2d3d','#fff'); lab(g,'外城門',-52,-10,'key');
lab(fc(125,0),'科里基昂・平原城區',-70,4,'city'); lab(fc(cu+cd*0.5,0),'洞城',-16,4,'cityw');
lab([-2100,-330],'西南岔口',12,18,'key'); lab([-1806,-387],'下游渡口',10,-10,'key');
lab([-2880,-330],'西丘',0,0,'hill'); lab([-2130,40],'山嘴（M21 下山道）',0,0,'hill'); lab([-2150,-640],'厄利達諾斯河',0,0,'riv');
// 編號
num([-2260,-108],1,0,-16); num([-2290,-45],2); num([-2360,-195],3); num([-2435,-365],4); num([-2225,-405],5); num([-2680,-590],6); num([-2415,28],7);
num(F.market,8,-26,6); num([-2520,-88],9,24,0); num(F.shrine,10,-18,10); num(F.stone,11,-16,-4); num(F.junction,12,-4,-20); num(F.mill,13,18,0); num(F.wash,14,18,8); num([-2625,-365],15,0,-4); num([-2305,-470],16,-20,0);
// 區段標
lab([-2265,-152],'A 郊野',0,0,'seg'); lab([-2470,-118],'B 城郊田野',0,0,'seg'); lab([-2488,-72],'C 城門前',0,0,'seg');
// 比例尺與指北
{ const U=s>1?50:100, bw=2*U*s; A(`<g transform="translate(${MW-bw-40},${MH-40})"><rect x="-10" y="-22" width="${bw+50}" height="46" fill="#fff" fill-opacity="0.85" stroke="#999"/><line x1="0" y1="0" x2="${bw}" y2="0" stroke="#222" stroke-width="3"/><line x1="0" y1="-5" x2="0" y2="5" stroke="#222" stroke-width="2"/><line x1="${bw/2}" y1="-5" x2="${bw/2}" y2="5" stroke="#222" stroke-width="2"/><line x1="${bw}" y1="-5" x2="${bw}" y2="5" stroke="#222" stroke-width="2"/><text x="0" y="17" class="sm">0</text><text x="${bw/2-8}" y="17" class="sm">${U}</text><text x="${bw-14}" y="17" class="sm">${2*U} m</text></g>`); }
A(`<g transform="translate(${MW-40},50)"><polygon points="0,-28 9,8 0,2 -9,8" fill="#222"/><text x="0" y="24" text-anchor="middle" class="lab">N</text></g>`);
A(`<rect x="12" y="12" width="640" height="54" fill="#fff" fill-opacity="0.9" stroke="#999"/><text x="24" y="36" class="ttl">第 38 層｜科里基昂城外規劃粗稿 v0.1｜${V.t}</text><text x="24" y="56" class="sm">初見點到外城門約 ${Math.round(lenGate)} m；底圖取自遊戲世界資料（地形、河、路、城牆），彩色區塊與編號全為提案</text>`);
// 圖例面板
const items=[
['A','郊野（初見後 0–約 150 m）','矮垣殘段、里程石、野花草坡；下坡看城，不放高物'],
['B','城郊田野（約 150–400 m）','路兩側不對稱：北坡葡萄、南側果園，田埂石垣與木柵'],
['C','城門前（約 400 m–城門 524 m）','絲柏不等距成簇、門前空地與無人攤棚'],
['1','矮垣殘段＋里程石','沿用規則化套件，人跡程度接近 1'],
['2','葡萄架梯田','向陽緩坡，三四階矮石坎，木架'],
['3','果園','檸檬或橄欖，行距略亂；果農小屋、梯子、籃'],
['4','麥田＋打穀場','農舍、穀倉、圓形曬場、草垛'],
['5','休耕地／第二塊田（候選）','隔年輪作，色調較灰綠，讓田不全是同一色'],
['6','牧場','木柵圍欄、牧人小屋、飲水槽；首發不放牲畜'],
['7','牆外菜圃與晾曬場','貼城牆的小畦、晾衣架、柴堆'],
['8','門前空地','無人攤棚 2–3、拴馬樁、告示牌、水槽、長凳'],
['9','絲柏簇','3、2、4、1 棵，不等距，留出城門正面'],
['10','路邊小祠','轉彎處，古文明石龕，呼應沿路遺跡'],
['11','修城石料堆','牆腳切石、木架、滑車；城仍有人維護的痕跡'],
['12','岔口茶棚','西南岔口：路標、石燈、無人茶棚與推車'],
['13','河畔水車磨坊（候選）','離主路遠，從城門前平原可遠望'],
['14','渡口洗衣埠（候選）','石階、晾竿、小舟'],
['15','草垛場／採草地（候選）','西丘腳，牧場與麥田之間'],
['16','引水溝（藍虛線）','山腳到田再到河；主路下做石涵洞'],
];
let py=92; A(`<rect x="${MW}" y="0" width="${PW}" height="${MH}" fill="#fbfaf6"/><line x1="${MW}" y1="0" x2="${MW}" y2="${MH}" stroke="#999"/>`);
A(`<text x="${MW+18}" y="34" class="ttl">圖例與提案</text><text x="${MW+18}" y="56" class="sm">紅虛線三角＝初見視線走廊，內部物件不高於約 3 m</text><text x="${MW+18}" y="72" class="sm">橘線＝主路（初見後）；棕線＝既有支線；+100＝初見後里程</text>`);
for(const [n,t,d] of items){ const seg=/[ABC]/.test(n); A(`<circle cx="${MW+28}" cy="${py+6}" r="10.5" fill="${seg?'#b5651d':'#1f2d3d'}"/><text x="${MW+28}" y="${py+10}" text-anchor="middle" class="num">${n}</text><text x="${MW+46}" y="${py+4}" class="lab">${t}</text><text x="${MW+46}" y="${py+20}" class="sm">${d}</text>`); py+=44; }
A(`<text x="${MW+18}" y="${py+16}" class="lab">想請層主在圖上標的</text>`);
['哪幾塊要、哪幾塊不要，位置要不要挪','主路兩側近處（10 m 內）要多滿','13–15 這種離路遠的要不要做','田野之間要不要加可走的小徑'].forEach((t,i)=>A(`<text x="${MW+24}" y="${py+38+i*18}" class="sm">・${t}</text>`));
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${MW+PW}" height="${MH}" viewBox="0 0 ${MW+PW} ${MH}" font-family="'Microsoft JhengHei','Noto Sans TC',sans-serif">
<style>.ttl{font-size:18px;font-weight:700;fill:#1f2d3d}.lab{font-size:13px;font-weight:700;fill:#1f2d3d}.sm{font-size:11.5px;fill:#444}.num{font-size:11px;font-weight:700;fill:#fff}.key{font-size:13px;font-weight:700;fill:#1f2d3d;paint-order:stroke;stroke:#fff;stroke-width:3px}.city{font-size:14px;font-weight:700;fill:#5a4a30}.cityw{font-size:13px;font-weight:700;fill:#fff}.hill{font-size:13px;fill:#5d5d50;font-style:italic;paint-order:stroke;stroke:#fff;stroke-width:3px}.riv{font-size:13px;fill:#1f6f93;font-style:italic;paint-order:stroke;stroke:#fff;stroke-width:3px}.seg{font-size:14px;font-weight:700;fill:#7a3f0c;paint-order:stroke;stroke:#fff;stroke-width:3.5px}</style>
<rect width="${MW+PW}" height="${MH}" fill="#fff"/>
${o.join('\n')}
</svg>`;
writeFileSync('E:/sao-100-floors/floors/floor-038/'+V.out, svg);
console.log('bytes',svg.length,'gate m',Math.round(lenGate));
for(const k in Z){ const c=Z[k].reduce((a,p)=>[a[0]+p[0]/4,a[1]+p[1]/4],[0,0]); console.log(k, Z[k].map(p=>Math.round(M8.groundY(p[0],p[1]))).join(','), 'c', Math.round(M8.groundY(c[0],c[1]))); }
for(const k in F) console.log(k, Math.round(M8.groundY(F[k][0],F[k][1])));
