// MIT · Floor 045 blockout · AI assisted. Metres, +Y up, -Z north.
export const R=2800, eye=1.62, cell=20, roofY=300;
export const places=[
 // name, waypoint x,z, initial yaw, land use
 ['轉移門廣場',550,-1250,0,'澄階上城 · 安全區'],
 ['穹頂市場',550,-1360,0,'玻璃穹頂與中央商街'],
 ['研磨工坊',850,-1150,0,'東岸工藝街'],
 ['千瀑花園',-350,-630,0,'梯田花圃與瀑布群'],
 ['花槽村',-1100,-900,0,'西岸染料花田'],
 ['分水庭',600,-550,0,'水閘與中城運河'],
 ['迷宮塔',0,196,0,'中央塔基 · 外徑 300 m'],
 ['舊引水廊',250,-200,0,'瀑後入口與引水拱廊'],
 ['高山水源',0,-1790,0,'北部源湖 · 山脊'],
 ['高地森林',-1650,-1100,0,'西北林道'],
 ['溪谷濕地',-900,850,0,'蘆葦灘與木棧道'],
 ['蘆灣渡口',-1100,1550,-1.57,'下游船埠'],
 ['下游湖泊',450,875,Math.PI,'南湖觀景岸'],
 ['水力遺跡',1500,650,0,'東側水工遺址'],
 ['外緣棧台',0,2775,Math.PI,'南端鋼環與雲海']
];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};
export const distance=(x,z)=>Math.hypot(x,z);
// The old plateau remains available for side-by-side walks.
export const plateau=new URLSearchParams(globalThis.location?.search).get('village')==='high';
const bands=[[-2800,161],[-2400,150],[-1820,150],[-1600,85],[-900,85],[-800,80],[-760,56],[-550,55],[-200,35],[220,35],[850,20],[1020,10],[2020,10],[2800,4]];
function terrain(x,z){
 let y=bands[0][1];
 for(let i=1;i<bands.length;i++){
  let [a,h]=bands[i-1],[b,k]=bands[i];
  if(z<=b){y=h+(k-h)*clamp((z-a)/(b-a),0,1);break}
 }
 const {sin,cos,abs}=Math;
 const flank=smooth((abs(x)-1050)/1150),north=smooth((-z-1770)/700);
 const noise=sin(x/165)*cos(z/119)+.42*sin((x+z)/57)+.22*cos((x-z)/31);
 const ridge=Math.max(flank,north*smooth((distance(x*.55,z+2100)-267)/245));
 const city=smooth((Math.max(abs(x-550)-450,abs(z+1250)-372))/150);
 const west=smooth((distance(x+1100,z+900)-180)/320);
 const hills=(40+noise*16+26*cos((x+z)/390))*ridge;
 const bank=smooth((abs(x)-600)/620);
 // Blend the western valley back into the northern highlands and lower gardens.
 const valley=smooth((-x-180)/420)*smooth((x+1640)/320);
 const villageY=z<=-1000?85-20*clamp((z+1340)/340,0,1)
  :z<=-900?65:65-9*clamp((z+900)/140,0,1);
 if(!plateau && z>=-1600 && z<=-760)y+=(villageY-y)*valley;
 const channel=smooth((distance(x+1080,z+1240)-360)/140);
 return y+city*west*channel*(hills+bank*(3+noise*2))*(1-smooth((distance(x,z)-2550)/240));
}
// Use the same triangles for rendering, road placement and walking.
const grid=new Map();
function node(x,z){
 const id=x+z*10000;
 if(!grid.has(id))grid.set(id,terrain(x,z));
 return grid.get(id);
}
export function ground(x,z){
 const a=Math.floor(x/cell)*cell,b=Math.floor(z/cell)*cell;
 const u=(x-a)/cell,v=(z-b)/cell;
 const l=node(a,b),r=node(a+cell,b+cell);
 return (1-Math.max(u,v))*l+Math.min(u,v)*r+Math.abs(u-v)*(u>v?node(a+cell,b):node(a,b+cell));
}
export const roads=[],streams=[];
function line(list,w,pts){
 for(let i=1;i<pts.length;i++)list.push([...pts[i-1],...pts[i],w]);
}
const road=(w,...p)=>line(roads,w,p.map(i=>Array.isArray(i)?i:places[i].slice(1,3)));
road(16,8,[550,-1790],1,0,[550,-1150],2,[850,-910],[1070,-720],[1060,-570],5,7,[165,-140],[186,32],[148,134],6);
road(12,0,[150,-1250],[-500,-1250],[-740,-900],4,9,[-2020,-295],[-1800,520],10,11,[-540,1840],[-290,2130],[0,2270],14);
road(10,4,[-780,-840],[-740,-580],3,[-40,-550],5);
road(10,3,[-560,60],[-690,490],10,[-240,750],12,13,[1880,80],[1520,-510],[1060,-570]);
road(12,6,[0,590],12,[1160,1170],[1230,1820],[740,2220],[0,2270]);
road(9,6,[-220,130],[-560,60]);
road(10,13,[1030,300],[400,300],6);
for(const x of [150,250,350,450,550,650,750,850,950])road(x===550?18:9,[x,-1600],[x,-900]);
for(let z=-1550;z<=-950;z+=100)road(z===-1250?18:9,[110,z],[990,z]);
for(const z of [-1010,-900,-790])road(7,[-1260,z],[-940,z]);
road(9,[-1100,-1040],[-1100,-775]);
road(10,11,[-640,1550],[-460,1500]);
const river=(w,...pts)=>line(streams,w,pts);
export const lakes=[[0,-2100,510,257],[450,1510,640,465],[-690,1520,180,108],[-810,825,135,80]];
river(68,[0,-2100],[0,-1760],[40,-1590],[20,-1240],[-160,-970],[-180,-810],[-180,-720],[-270,-470],[-365,-210],[-420,80],[-750,560],[-810,825],[-435,1060],[205,1440]);
river(42,[0,-1760],[400,-1640],[700,-1590],[700,-940],[680,-800],[680,-555],[480,-310],[340,20],[650,530],[700,1300]);
river(24,[20,-1240],[70,-1200],[700,-1200]);
river(20,[400,-1640],[400,-1200]);
river(36,[-810,825],[-810,1280],[-690,1520],[250,1550]);
river(52,[430,1720],[410,2020],[90,2280],[-120,2640],[-120,2796]);
for(let x=-605;x<=-255;x+=50)river(16,[-160,-970],[x,-812],[x,-710],[-270,-470]);
// Branches rejoin existing watercourses. Point order is upstream to downstream.
export const canals=[
 [[0,-1760],[-940,-1640],[-1100,-924],[-605,-812]],
 [[700,-940],[600,-574],[250,-220],[340,20]]
];
for(const path of canals)river(18,...path);
export function nearest(x,z,[a,b,c,d]){
 const t=clamp(((x-a)*(c-a)+(z-b)*(d-b))/((c-a)**2+(d-b)**2),0,1);
 return Math.hypot(x-a-t*(c-a),z-b-t*(d-b));
}
export const hits=(x,z,list,pad=0)=>list.some(e=>nearest(x,z,e)<e[4]/2+pad);
export const wet=(x,z,pad=0)=>lakes.some(([a,b,w,d])=>((x-a)/(w+pad))**2+((z-b)/(d+pad))**2<1)||hits(x,z,streams,pad);
export const bridge=(x,z)=>hits(x,z,roads);
export function height(x,z){
 if(Math.abs(x-550)<=46&&z>=-1443&&z<=-1231)return 85.52;
 return ground(x,z)+(bridge(x,z) ? .52 : 0);
}
export const blocks=[];
export function clearBlocks(){blocks.length=0;bins.clear()}
// Include player clearance in every touched cell, also across negative coordinates.
const bins=new Map(), bin=v=>Math.floor(v/64), clearance=.31;
export function block(x,z,w,d){
 const item=[x,z,w/2,d/2];
 blocks.push(item);
 indexBlock(item);
 return item;
}
export function moveBlock(item,x,z,w,d){
 for(const list of bins.values()){
  const i=list.indexOf(item);
  if(i>=0)list.splice(i,1);
 }
 item.splice(0,4,x,z,w,d);
 indexBlock(item);
}
function indexBlock(item){
 const [x,z,hw,hd]=item,w=hw*2,d=hd*2;
 for(let i=bin(x-w/2-clearance);i<=bin(x+w/2+clearance);i++){
  for(let j=bin(z-d/2-clearance);j<=bin(z+d/2+clearance);j++){
   const key=i+','+j;
   if(!bins.has(key))bins.set(key,[]);
   bins.get(key).push(item);
  }
 }
}
export function canWalk(x,z){
 if(distance(x,z)>R-3||distance(x,z)<151)return false;
 if(wet(x,z)&&!bridge(x,z))return false;
 return !bins.get(bin(x)+","+bin(z))?.some(item=>{
  const [a,b,w,d]=item;
  if(item.bottom!==undefined&&item.bottom>=height(x,z)+eye+.2)return false;
  return Math.abs(x-a)<w+clearance&&Math.abs(z-b)<d+clearance;
 });
}
export function walk(p,dx,dz){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25));
 for(let i=0;i<n;i++){
  if(canWalk(p.x+dx/n,p.z))p.x+=dx/n;
  if(canWalk(p.x,p.z+dz/n))p.z+=dz/n;
 }
}
