// 第 38 層 M22 城外規劃粗稿 v0.3 產生器：底圖讀遊戲世界資料；田塊、農路、建物由固定種子的規則產生（僅供討論，不是實作）。
import { writeFileSync } from 'node:fs';
globalThis.location={search:'?road=21'};
const D='file:///E:/sao-100-floors/docs/demos/floor-038/';
const M8 = await import(D+'m8-world.js'), W2 = await import(D+'m2-world.js'), W1 = await import(D+'m1-world.js');
const V=process.env.V==='d'?{X0:-2760,N1:110,WM:680,HM:560,s:1.85,st:10,out:'M22_OUTSKIRTS_PLAN_03_DETAIL.svg',t:'城門前與主路近景'}:{X0:-3000,N1:300,WM:1500,HM:1300,s:0.8,st:20,out:'M22_OUTSKIRTS_PLAN_03.svg',t:'全區'};
const {X0,N1,WM,HM,s}=V, MW=WM*s, MH=HM*s, PW=400;
const X=(x)=>((x-X0)*s).toFixed(1), Y=(n)=>((N1-n)*s).toFixed(1), pt=(p)=>X(p[0])+','+Y(p[1]), line=(pts)=>pts.map(pt).join(' ');
let o=[]; const A=(t)=>o.push(t);
let seed=38; const rnd=()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const gy=(x,n)=>M8.groundY(x,n), fc=W2.fromC, g=fc(0,0), RV=W2.RV;
const toC=(x,n)=>{ const dx=x-W2.C.x0, dn=n-W2.C.n0; return [dx*W2.C.ux+dn*W2.C.un, dx*W2.C.vx+dn*W2.C.vn]; };
const inCity=(x,n)=>{ const [u,v]=toC(x,n); return u>-6&&u<560&&Math.abs(v)<262; };
// 平滑折線
const smooth=(P,k=6)=>{ if(P.length<3) return P; const out=[]; for(let i=0;i<P.length-1;i++){ const p0=P[Math.max(0,i-1)],p1=P[i],p2=P[i+1],p3=P[Math.min(P.length-1,i+2)]; for(let j=0;j<k;j++){ const t=j/k,t2=t*t,t3=t2*t; out.push([0.5*((2*p1[0])+(-p0[0]+p2[0])*t+(2*p0[0]-5*p1[0]+4*p2[0]-p3[0])*t2+(-p0[0]+3*p1[0]-3*p2[0]+p3[0])*t3),0.5*((2*p1[1])+(-p0[1]+p2[1])*t+(2*p0[1]-5*p1[1]+4*p2[1]-p3[1])*t2+(-p0[1]+3*p1[1]-3*p2[1]+p3[1])*t3)]); } } out.push(P[P.length-1]); return out; };
const dSeg=(p,a,b)=>{ const vx=b[0]-a[0],vy=b[1]-a[1],l=vx*vx+vy*vy||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vy)/l)); return Math.hypot(p[0]-a[0]-t*vx,p[1]-a[1]-t*vy); };
const dPoly=(p,P)=>{ let m=1e9; for(let i=0;i<P.length-1;i++) m=Math.min(m,dSeg(p,P[i],P[i+1])); return m; };
// 既有道路
const road=W2.M2PATH; let iRV=0,b0=1e9; road.pts.forEach((p,i)=>{const d=Math.hypot(p[0]-RV[0],p[1]-RV[1]); if(d<b0){b0=d;iRV=i;}});
const mainR=road.pts.slice(iRV).map(p=>[p[0],p[1]]);
const EX=['e1','e2','e13','e12','e11'].map(k=>M8.ROUTE[k].pts.map(p=>[p[0],p[1]]));
// 農路（樹狀；手定主幹與分枝，再平滑）：[名稱, 級別, 控制點]
const LANES=[
 ['城南農路',1,[[-2558,-229],[-2572,-300],[-2600,-390],[-2590,-480],[-2640,-570],[-2700,-650],[-2760,-760],[-2800,-860]]],
 ['西丘腳林道',2,[[-2600,-390],[-2655,-405],[-2690,-455],[-2700,-500]]],
 ['',2,[[-2590,-480],[-2525,-528],[-2460,-600],[-2425,-700],[-2390,-800],[-2380,-880]]],
 ['',3,[[-2640,-570],[-2580,-610],[-2540,-680],[-2545,-760]]],
 ['',3,[[-2700,-650],[-2790,-640],[-2870,-670],[-2930,-720]]],
 ['中農路',1,[[-2440,-265],[-2432,-330],[-2400,-400],[-2412,-480],[-2362,-560],[-2330,-650],[-2272,-740],[-2240,-805]]],
 ['',2,[[-2400,-400],[-2330,-412],[-2262,-440],[-2205,-432],[-2150,-470]]],
 ['',3,[[-2412,-480],[-2470,-500],[-2500,-470]]],
 ['',3,[[-2330,-650],[-2260,-640],[-2200,-670],[-2150,-650]]],
 ['果園小路',2,[[-2316,-276],[-2332,-232],[-2355,-195],[-2370,-150]]],
 ['岔口南路',1,[[-2100,-330],[-2112,-400],[-2082,-470],[-2100,-560],[-2052,-640],[-2020,-715]]],
 ['',2,[[-2082,-470],[-2005,-482],[-1935,-520],[-1885,-580]]],
 ['',3,[[-2100,-560],[-2160,-575],[-2200,-560]]],
 ['東坡林道',2,[[-1928,-239],[-1962,-182],[-2000,-122],[-2022,-66]]],
 ['',3,[[-1773,-121],[-1722,-182],[-1668,-236]]],
 ['葡萄坡小路',2,[[-2416,-162],[-2402,-110],[-2372,-62],[-2332,-22],[-2302,36]]],
 ['牆外菜圃路',2,[[-2496,-52],[-2462,-8],[-2422,50],[-2386,104]]],
 ['',3,[[-2372,-62],[-2420,-40],[-2440,-12]]],
 ['驛馬場路',2,[[-2590,-117],[-2625,-140],[-2660,-175],[-2672,-225]]], // 走線沿用 v0.2
].map(([name,lv,P])=>{ let Q=smooth(P); const k=Q.findIndex(p=>M8.groundY(p[0],p[1])<10.5); if(k>0) Q=Q.slice(0,Math.max(2,k-1)); return {name,lv,P:Q}; });
const MILL=LANES.find(l=>l.name==='中農路').P.slice(-1)[0];
const ALLR=[mainR,...EX,...LANES.map(l=>l.P)];
// 驛馬場（層主要求：8 與 11 之間）
const ST0=[-2578,-92]; // v0.2 的位置，只用來重現同一份田塊排列
const ST={ c:[-2552,-84], paddock:[[-2640,-122],[-2602,-98],[-2586,-142],[-2624,-166]], ring:[-2652,-196] }; // v0.3：靠近門前空地
// 田塊規則
const TYPES={ veg:['菜圃','#c6dba0','#5f7a2f'], orch:['果園','#f0cf7a','#a37a17'], vine:['葡萄架','#b9a6c9','#6c4f8a'], wheat:['麥田','#ecd98a','#9a8420'], hay:['牧草地','#cfe0a8','#6b8a3c'], past:['牧場','#a9d08e','#4f7d32'], fallow:['休耕地','#d6cfa6','#8a7f3a'], wood:['薪炭林／苗圃','#8fb58a','#3f6b3a'] };
const pick=(w)=>{ let t=0; for(const k in w) t+=w[k]; let r=rnd()*t; for(const k in w){ r-=w[k]; if(r<=0) return k; } };
const plots=[], bld=[];
const ok=(c,r)=>{ if(c[0]<-2980||c[0]>-1560||c[1]>280||c[1]<-980) return false; if(inCity(c[0],c[1])) return false;
  for(const q of [[0,0],[r,0],[-r,0],[0,r],[0,-r]]){ const h=gy(c[0]+q[0],c[1]+q[1]); if(h<9||h>70) return false; }
  for(const p of plots) if(Math.hypot(p.c[0]-c[0],p.c[1]-c[1])<(p.r+r)*0.92) return false;
  if(Math.hypot(c[0]-ST0[0],c[1]-ST0[1])<70||Math.hypot(c[0]+2625,c[1]+172)<62||Math.hypot(c[0]+2512,c[1]+48)<48) return false;
  return true; };
for(const L of LANES){ let acc=0, next=14+rnd()*10, side=rnd()<0.5?1:-1;
  for(let i=1;i<L.P.length;i++){ const a=L.P[i-1], b=L.P[i], sl=Math.hypot(b[0]-a[0],b[1]-a[1]); acc+=sl; if(acc<next) continue; acc=0;
    const d=Math.hypot(b[0]-g[0],b[1]-g[1]), dens=Math.max(0.18,Math.min(1,1.18-d/820));
    next=(17+rnd()*14)/Math.max(0.42,dens); if(rnd()>dens+0.12) { side=-side; continue; }
    for(const sd of (rnd()<dens*0.85?[side,-side]:[side])){
      const near=d<330, mid=d<640, w=(near?20:mid?28:38)+rnd()*(near?14:20), hh=(near?15:mid?20:28)+rnd()*(near?10:14);
      const tx=(b[0]-a[0])/sl, tn=(b[1]-a[1])/sl, nx=-tn*sd, nn=tx*sd, off=hh/2+5+rnd()*5, c=[b[0]+nx*off,b[1]+nn*off], r=Math.hypot(w,hh)/2*0.86;
      if(!ok(c,r)) continue; let bad=false; for(const R of ALLR){ if(R===L.P) continue; if(dPoly(c,R)<hh/2+5){ bad=true; break; } } if(bad) continue;
      const h=gy(c[0],c[1]); let type;
      if(h>19) type=d<470?pick({vine:5,orch:2,wood:1}):pick({wood:6,past:1.5,hay:1});
      else if(L.name.includes('林道')) type=pick({wood:5,hay:1,past:1});
      else if(near) type=pick({veg:4,orch:3,wheat:1.5,hay:0.8,past:0.7});
      else if(mid) type=pick({wheat:4,orch:2,hay:1.6,past:1.8,fallow:1.2,veg:1});
      else type=pick({past:4,wheat:2,fallow:2.4,hay:1.4,wood:1.2});
      const sk=(rnd()-0.5)*0.22, cs=Math.cos(sk), sn=Math.sin(sk), ax=tx*cs-tn*sn, an=tx*sn+tn*cs, bx=-an, bn=ax;
      const P=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[c[0]+ax*u*w/2*(0.92+rnd()*0.16)+bx*v*hh/2,c[1]+an*u*w/2+bn*v*hh/2*(0.92+rnd()*0.16)]);
      plots.push({c,r,type,P,d});
      if(rnd()<Math.max(0.22,Math.min(0.8,0.86-d/1150))&&type!=='fallow'){ const k=rnd()<0.5?-1:1, bp=[b[0]+nx*(4+rnd()*3)+tx*k*(w/2-6),b[1]+nn*(4+rnd()*3)+tn*k*(w/2-6)];
        const ind={veg:'農',orch:'農',vine:'工',wheat:'農',hay:'牧',past:'牧',wood:'林'}[type]; bld.push({p:bp,ind,type,d}); if(rnd()<Math.max(0,0.5-d/900)) bld.push({p:[bp[0]+tx*9,bp[1]+tn*9],ind:rnd()<0.6?ind:'農',type,d}); }
    } side=-side; } }
// 手定聚落與特定設施
const HAM=[ ['城南聚落',[-2478,-306],[['農',-10,0],['農',6,8],['工',14,-6],['農',-2,-14],['牧',-18,-12],['工',22,8]]], ['岔口聚落',[-2100,-330],[['工',-14,10],['工',10,12],['農',16,-8],['牧',-10,-14]]], ['河畔',[MILL[0]-6,MILL[1]+10],[['工',0,0],['農',-16,10],['林',12,12]]] ];
for(const [,c,L] of HAM) for(const [ind,dx,dn] of L) bld.push({p:[c[0]+dx,c[1]+dn],ind,ham:true,d:Math.hypot(c[0]-g[0],c[1]-g[1])});
{ // 移除壓到新驛馬場的田塊與其建物
  const hit=(c)=>Math.hypot(c[0]-ST.c[0],c[1]-ST.c[1])<34||Math.hypot(c[0]+2613,c[1]+132)<40||Math.hypot(c[0]-ST.ring[0],c[1]-ST.ring[1])<30;
  for(let i=plots.length-1;i>=0;i--) if(hit(plots[i].c)) plots.splice(i,1); for(let i=bld.length-1;i>=0;i--) if(hit(bld[i].p)) bld.splice(i,1); }
let s2=3803; const r2=()=>{ s2|=0; s2=s2+0x6D2B79F5|0; let t=Math.imul(s2^s2>>>15,1|s2); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const inTri=(p,a,b,c)=>{ const sg=(p1,p2,p3)=>(p1[0]-p3[0])*(p2[1]-p3[1])-(p2[0]-p3[0])*(p1[1]-p3[1]); const d1=sg(p,a,b),d2=sg(p,b,c),d3=sg(p,c,a); return !((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0)); };
const CORR=[RV,fc(60,-250),fc(60,250)];
const clear=(c)=>{ let m=1e9; for(const p of plots) m=Math.min(m,Math.hypot(p.c[0]-c[0],p.c[1]-c[1])-p.r); for(const b of bld) m=Math.min(m,Math.hypot(b.p[0]-c[0],b.p[1]-c[1])-6); for(const Rr of ALLR) m=Math.min(m,dPoly(c,Rr)-4); m=Math.min(m,Math.hypot(c[0]-ST.c[0],c[1]-ST.c[1])-45,Math.hypot(c[0]+2613,c[1]+132)-40); return m; };
const groves=[], trees=[];
for(let k=0;k<2600&&groves.length<5;k++){ const c=[-2950+r2()*1350,-940+r2()*1100], h=gy(c[0],c[1]); if(h<10.5||h>40||inCity(c[0],c[1])||inTri(c,...CORR)) continue;
  const d=Math.hypot(c[0]-g[0],c[1]-g[1]); if(d<260||d>1000) continue; const r=42+r2()*36, cl=clear(c); if(cl<r*0.8) continue;
  let okk=true; for(const q of [[r,0],[-r,0],[0,r],[0,-r]]){ const hh=gy(c[0]+q[0],c[1]+q[1]); if(hh<10.5||hh>60) okk=false; } if(!okk) continue;
  if(groves.some(G=>Math.hypot(G.c[0]-c[0],G.c[1]-c[1])<G.r+r+170)) continue; const ph=r2()*6.28, e=0.7+r2()*0.5;
  groves.push({c,r,P:Array.from({length:22},(_,i)=>{ const a=i/22*6.283, rr=Math.min(r,cl+r*0.2)*(0.78+0.28*Math.sin(a*3+ph)+0.12*Math.sin(a*5+ph*2)); return [c[0]+Math.cos(a)*rr*e,c[1]+Math.sin(a)*rr/e]; })}); }
for(let k=0;k<4000&&trees.length<46;k++){ const c=[-2950+r2()*1350,-940+r2()*1180], h=gy(c[0],c[1]); if(h<10.5||h>55||inCity(c[0],c[1])) continue; const d=Math.hypot(c[0]-g[0],c[1]-g[1]); if(d<70) continue;
  if(clear(c)<5||groves.some(G=>Math.hypot(G.c[0]-c[0],G.c[1]-c[1])<G.r+25)) continue; if(inTri(c,...CORR)&&r2()<0.7) continue; if(trees.some(t=>Math.hypot(t[0]-c[0],t[1]-c[1])<55)) continue;
  trees.push(c); if(r2()<0.28) trees.push([c[0]+9+r2()*6,c[1]+5-r2()*10]); }
// ---------- 繪圖 ----------
const st=V.st, band=(h)=>h<3?'#8fc3d6':h<16?'#e3ecca':h<45?'#d2deb5':h<110?'#bcc59e':h<220?'#a5a78f':'#8f8e82';
A('<g shape-rendering="crispEdges">');
for(let n=N1;n>N1-HM;n-=st){ let run=null; for(let x=X0;x<=X0+WM;x+=st){ const c=x<X0+WM?band(gy(x+st/2,n-st/2)):null; if(run&&run.c===c) run.w+=st; else { if(run) A(`<rect x="${X(run.x)}" y="${Y(n)}" width="${(run.w*s).toFixed(1)}" height="${(st*s).toFixed(1)}" fill="${run.c}"/>`); run=c?{x,c,w:st}:null; } } }
A('</g>');
const inB=(p)=>p[0]>X0-80&&p[0]<X0+WM+80&&p[1]<N1+80&&p[1]>N1-HM-80;
const riv=W1.RIVER.pts.filter(inB); if(riv.length>1) A(`<polyline points="${line(riv)}" fill="none" stroke="#9fd3e6" stroke-width="${22*s}" stroke-linecap="round" stroke-linejoin="round"/>`);
const cw=W2.CITY.wallV, cu=W2.CAVE.u0, cd=W2.CAVE.depth, ch=W2.CAVE.hw;
A(`<polygon points="${line([fc(0,-cw),fc(0,cw),fc(cu,cw),fc(cu,-cw)])}" fill="#e9dcc3" stroke="#7a6a50" stroke-width="3"/>`);
A(`<polygon points="${line([fc(cu,-ch),fc(cu,ch),fc(cu+cd,ch*0.7),fc(cu+cd,-ch*0.7)])}" fill="#6f6a66" stroke="#4a4642" stroke-width="2" opacity="0.75"/>`);
A(`<polygon points="${pt(RV)} ${pt(fc(60,-250))} ${pt(fc(60,250))}" fill="#ffffff" fill-opacity="0.16" stroke="#c0392b" stroke-width="1.1" stroke-dasharray="3 5"/>`);
for(const G of groves) A(`<polygon points="${line(G.P)}" fill="#4f8a55" fill-opacity="0.82" stroke="#2c5a34" stroke-width="1.3"/>`);
for(const p of plots){ const T=TYPES[p.type]; A(`<polygon points="${line(p.P)}" fill="${T[1]}" fill-opacity="0.85" stroke="${T[2]}" stroke-width="1.1"/>`); }
// 驛馬場
A(`<polygon points="${line(ST.paddock)}" fill="#d9c7a0" fill-opacity="0.9" stroke="#7b4a21" stroke-width="2" stroke-dasharray="2 3"/>`);
A(`<ellipse cx="${X(ST.ring[0])}" cy="${Y(ST.ring[1])}" rx="${24*s}" ry="${15*s}" fill="#e2d2ae" stroke="#7b4a21" stroke-width="1.6" stroke-dasharray="2 3"/>`);
// 引水溝
let rb=W1.RIVER.pts[0],bd=1e9; for(const p of W1.RIVER.pts){const d=Math.hypot(p[0]+2300,p[1]+830); if(d<bd){bd=d;rb=p;}}
A(`<polyline points="${line(smooth([[-2262,48],[-2292,-45],[-2368,-141],[-2392,-268],[-2372,-360],[-2300,-470],[-2302,-600],[-2290,-740],rb]))}" fill="none" stroke="#2f86b3" stroke-width="2" stroke-dasharray="8 4"/>`);
// 道路
const rl=(pts,w,c,dd)=>A(`<polyline points="${line(pts.filter(inB))}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${dd?`stroke-dasharray="${dd}"`:''}/>`);
for(const L of LANES){ const w=L.lv===1?3:L.lv===2?2.2:1.5; rl(L.P,w+2,'#fff'); rl(L.P,w,'#c08a3e',L.lv===3?'5 3':''); }
for(const R of EX){ rl(R,5.5,'#fff'); rl(R,3,'#9b7b4f'); }
rl(road.pts,8,'#fff'); rl(road.pts.slice(0,iRV+1),4.4,'#8a8a8a'); rl(mainR,4.8,'#b5651d');
const L0=road.len[iRV]; let nx2=100; for(let i=iRV+1;i<road.pts.length;i++){ if(road.len[i]-L0>=nx2&&nx2<=500){ const p=road.pts[i]; A(`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="3" fill="#fff" stroke="#b5651d" stroke-width="1.5"/><text x="${(+X(p[0])+6).toFixed(1)}" y="${(+Y(p[1])-5).toFixed(1)}" class="sm" fill="#7a3f0c">+${nx2}</text>`); nx2+=100; } }
for(const t of trees) if(inB(t)) A(`<circle cx="${X(t[0])}" cy="${Y(t[1])}" r="${Math.max(3,2.6*s).toFixed(1)}" fill="#3f7a48" stroke="#fff" stroke-width="0.8"/>`);
// 建物
const IC={農:'#b5533c',林:'#2f6b3a',牧:'#8c6239',工:'#6c4f8a',驛:'#1f5f99'};
const bsz=Math.max(7,4.2*s);
const house=(p,ind,k=1)=>A(`<rect x="${(+X(p[0])-bsz*k/2).toFixed(1)}" y="${(+Y(p[1])-bsz*k/2).toFixed(1)}" width="${(bsz*k).toFixed(1)}" height="${(bsz*k).toFixed(1)}" fill="${IC[ind]}" stroke="#fff" stroke-width="0.9"/>`);
for(const b of bld) if(inB(b.p)) house(b.p,b.ind,b.ham?1.15:1);
// 驛馬場建物：馬廄長屋、車棚、候車亭、草料棚
for(const [dx,dn,k] of [[0,0,1.7],[10,-16,1.2],[-14,-14,1.2],[14,12,1],[-22,6,1.1]]) house([ST.c[0]+dx,ST.c[1]+dn],'驛',k);
// 絲柏簇、門前空地、小祠、石料堆
A(`<circle cx="${X(-2512)}" cy="${Y(-48)}" r="${26*s}" fill="#f4e6c8" stroke="#8a6d3b" stroke-width="1.6"/>`);
const dot=(p,r,f,sc='#333')=>A(`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="${r}" fill="${f}" stroke="${sc}" stroke-width="1"/>`);
for(const p of [[-2538,-128],[-2541,-118],[-2536,-108],[-2504,-92],[-2507,-82],[-2534,-58],[-2538,-48],[-2535,-38],[-2541,-30],[-2500,-40]]) dot(p,Math.max(3.2,2.4*s),'#2f5d3a','#17301d');
dot([-2548,-162],5,'#fff'); dot([-2676,-118],5,'#bdbdbd');
for(const sg of [[[-2215,-112],[-2240,-116]],[[-2262,-121],[-2300,-125]],[[-2345,-146],[-2362,-153]]]) A(`<polyline points="${line(sg)}" fill="none" stroke="#5b5b5b" stroke-width="3"/>`);
// 標註
const num=(p,n,dx=0,dy=0)=>{ const x=+X(p[0])+dx,y=+Y(p[1])+dy; A(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10.5" fill="#1f2d3d" stroke="#fff" stroke-width="1.2"/><text x="${x.toFixed(1)}" y="${(y+4).toFixed(1)}" text-anchor="middle" class="num">${n}</text>`); };
const lab=(p,t,dx=0,dy=0,cls='lab')=>A(`<text x="${(+X(p[0])+dx).toFixed(1)}" y="${(+Y(p[1])+dy).toFixed(1)}" class="${cls}">${t}</text>`);
dot(RV,6,'#c0392b','#fff'); lab(RV,'初見點',10,-10,'key'); dot(g,6,'#1f2d3d','#fff'); lab(g,'外城門',-52,-10,'key');
lab(fc(125,0),'科里基昂・平原城區',-70,4,'city'); lab([-2100,-330],'西南岔口',12,20,'key'); lab([-1806,-387],'下游渡口',10,-10,'key');
lab([-2890,-330],'西丘',0,0,'hill'); lab([-2130,40],'山嘴（M21 下山道）',0,0,'hill'); lab([-2130,-655],'厄利達諾斯河',0,0,'riv');
num(ST.c,1,-26,-20); num([-2512,-48],2,20,-14); num([-2520,-88],3,26,0); num([-2548,-162],4,-16,12); num([-2676,-118],5,-18,-6);
num([-2478,-306],6,0,-28); num([-2100,-330],7,-6,-24); num(MILL,8,24,6); num([-2690,-470],9,-22,0); num([-2015,-80],10,18,0); num([-2340,-40],11,22,-12); num([-2300,-480],12,16,0);
for(const L of LANES) if(L.name&&L.lv===1){ const m=L.P[Math.floor(L.P.length*0.55)]; lab(m,L.name,8,4,'lane'); }
// 比例尺、指北、標題
{ const U=s>1?50:100, bw=2*U*s; A(`<g transform="translate(${MW-bw-40},${MH-40})"><rect x="-10" y="-22" width="${bw+50}" height="46" fill="#fff" fill-opacity="0.85" stroke="#999"/><line x1="0" y1="0" x2="${bw}" y2="0" stroke="#222" stroke-width="3"/><line x1="0" y1="-5" x2="0" y2="5" stroke="#222" stroke-width="2"/><line x1="${bw/2}" y1="-5" x2="${bw/2}" y2="5" stroke="#222" stroke-width="2"/><line x1="${bw}" y1="-5" x2="${bw}" y2="5" stroke="#222" stroke-width="2"/><text x="0" y="17" class="sm">0</text><text x="${bw/2-8}" y="17" class="sm">${U}</text><text x="${bw-14}" y="17" class="sm">${2*U} m</text></g>`); }
A(`<g transform="translate(${MW-40},50)"><polygon points="0,-28 9,8 0,2 -9,8" fill="#222"/><text x="0" y="24" text-anchor="middle" class="lab">N</text></g>`);
const cnt={}; for(const p of plots) cnt[p.type]=(cnt[p.type]||0)+1; const bc={}; for(const b of bld) bc[b.ind]=(bc[b.ind]||0)+1;
const ring=(r0,r1)=>[plots.filter(p=>p.d>=r0&&p.d<r1).length, bld.filter(b=>b.d>=r0&&b.d<r1).length];
A(`<rect x="12" y="12" width="660" height="54" fill="#fff" fill-opacity="0.92" stroke="#999"/><text x="24" y="36" class="ttl">第 38 層｜科里基昂城外規劃粗稿 v0.3｜${V.t}</text><text x="24" y="56" class="sm">底圖取自遊戲世界資料；田塊 ${plots.length} 塊、建物 ${bld.length+5} 棟、農路 ${LANES.length} 條皆為提案（固定種子規則產生，可重出）</text>`);
// 圖例
let py=84; A(`<rect x="${MW}" y="0" width="${PW}" height="${MH}" fill="#fbfaf6"/><line x1="${MW}" y1="0" x2="${MW}" y2="${MH}" stroke="#999"/><text x="${MW+18}" y="34" class="ttl">圖例</text><text x="${MW+18}" y="54" class="sm">橘粗線＝主路；棕線＝既有支線；黃褐細線＝新農路（樹狀）</text><text x="${MW+18}" y="70" class="sm">紅虛線＝初見視線走廊；藍虛線＝引水溝</text>`);
A(`<text x="${MW+18}" y="${py+12}" class="lab">田塊（數量）</text>`); py+=22; let i=0;
for(const k in TYPES){ const T=TYPES[k], x=MW+18+(i%2)*185, y=py+Math.floor(i/2)*22; A(`<rect x="${x}" y="${y}" width="20" height="13" fill="${T[1]}" stroke="${T[2]}"/><text x="${x+27}" y="${y+11}" class="sm">${T[0]}　${cnt[k]||0}</text>`); i++; } py+=Math.ceil(i/2)*22+12;
A(`<ellipse cx="${MW+28}" cy="${py+6}" rx="11" ry="7" fill="#4f8a55" stroke="#2c5a34"/><text x="${MW+46}" y="${py+10}" class="sm">小樹林　${groves.length} 片</text><circle cx="${MW+212}" cy="${py+6}" r="4" fill="#3f7a48" stroke="#fff"/><text x="${MW+224}" y="${py+10}" class="sm">單樹（示意）　${trees.length}</text>`); py+=26;
A(`<text x="${MW+18}" y="${py+12}" class="lab">建物（數量）</text>`); py+=22; i=0;
for(const [k,t] of [['農','農舍、穀倉、工具棚'],['牧','牧人小屋、畜欄、草料棚'],['林','伐木工寮、木料棚、炭窯'],['工','榨油、釀酒、磨坊、鐵匠'],['驛','驛馬場']]){ A(`<rect x="${MW+18}" y="${py+i*20}" width="13" height="13" fill="${IC[k]}"/><text x="${MW+38}" y="${py+i*20+11}" class="sm">${t}　${k==='驛'?5:(bc[k]||0)}</text>`); i++; } py+=i*20+12;
const R3=[ring(0,330),ring(330,640),ring(640,9999)];
A(`<text x="${MW+18}" y="${py+12}" class="lab">密度（離城門距離）</text>`); py+=20;
[['330 m 內',R3[0]],['330–640 m',R3[1]],['640 m 以外',R3[2]]].forEach(([t,r],j)=>A(`<text x="${MW+24}" y="${py+12+j*17}" class="sm">${t}：田塊 ${r[0]}、建物 ${r[1]}</text>`)); py+=17*3+14;
const items=[['1','驛馬場（v0.3 靠近門前空地）','馬廄長屋、車棚、候車亭、草料棚、圍場與調馬圈'],['2','門前空地','無人攤棚、拴馬樁、告示牌、水槽'],['3','絲柏簇','3、2、4、1 棵，不等距'],['4','路邊小祠','轉彎處石龕'],['5','修城石料堆','牆腳切石、木架、滑車'],['6','城南聚落','農舍、榨油坊、畜欄，五六棟成群'],['7','岔口聚落','茶棚、車馬店、鐵匠鋪'],['8','河畔磨坊','水車磨坊、漁寮、木料碼頭'],['9','西丘腳林業','伐木工寮、木料棚、炭窯、苗圃'],['10','東坡林業','山嘴腳薪炭林與鋸木架'],['11','葡萄坡','向陽坡梯田與釀酒坊'],['12','引水溝','山腳經田到河，主路下石涵洞']];
for(const [n,t,d] of items){ A(`<circle cx="${MW+28}" cy="${py+6}" r="10.5" fill="#1f2d3d"/><text x="${MW+28}" y="${py+10}" text-anchor="middle" class="num">${n}</text><text x="${MW+46}" y="${py+4}" class="lab">${t}</text><text x="${MW+46}" y="${py+19}" class="sm">${d}</text>`); py+=37; }
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${MW+PW}" height="${MH}" viewBox="0 0 ${MW+PW} ${MH}" font-family="'Microsoft JhengHei','Noto Sans TC',sans-serif">
<style>.ttl{font-size:18px;font-weight:700;fill:#1f2d3d}.lab{font-size:13px;font-weight:700;fill:#1f2d3d}.sm{font-size:11.5px;fill:#444}.num{font-size:11px;font-weight:700;fill:#fff}.key{font-size:13px;font-weight:700;fill:#1f2d3d;paint-order:stroke;stroke:#fff;stroke-width:3px}.city{font-size:14px;font-weight:700;fill:#5a4a30}.hill{font-size:13px;fill:#5d5d50;font-style:italic;paint-order:stroke;stroke:#fff;stroke-width:3px}.riv{font-size:13px;fill:#1f6f93;font-style:italic;paint-order:stroke;stroke:#fff;stroke-width:3px}.lane{font-size:11.5px;fill:#7a5216;paint-order:stroke;stroke:#fff;stroke-width:3px}</style>
<rect width="${MW+PW}" height="${MH}" fill="#fff"/>
${o.join('\n')}
</svg>`;
writeFileSync('E:/sao-100-floors/floors/floor-038/'+V.out, svg);
console.log('groves',groves.map(G=>G.c.map(Math.round)+' r'+Math.round(G.r)).join(' | '),'trees',trees.length);
console.log(V.out,'plots',plots.length,JSON.stringify(cnt),'bld',bld.length+5,JSON.stringify(bc),'rings',JSON.stringify(R3),'legend end y',py,'MH',MH);
