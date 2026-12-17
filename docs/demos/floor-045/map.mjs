// MIT · Floor 045 blockout · AI assisted. Metres, +Y up, -Z north.
export const R=2800, eye=1.62, cell=20, roofY=900;
export const places=[
 // name, waypoint x,z, initial yaw, land use
 ['轉移門廣場',550,-1250,0,'澄階上城 · 安全區'],
 ['穹頂市場',550,-1360,0,'玻璃穹頂與中央商街'],
 ['研磨工坊',850,-1150,0,'東岸工藝街'],
 ['千瀑花園',-350,-630,.15,'下園 · 三層八渠與花階步道'],
 ['花槽村',-1100,-900,0,'西岸染料花田'],
 ['分水庭',600,-550,0,'水閘與中城運河'],
 ['迷宮塔',0,196,0,'中央塔基 · 外徑 300 m · 塔頂 900 m'],
 ['舊引水廊',250,-200,0,'瀑後入口與引水拱廊'],
 ['高山水源',0,-1790,0,'北部源湖 · 山脊'],
 ['高地森林',-1650,-1100,0,'西北林道'],
 ['溪谷濕地',-900,850,0,'蘆葦灘與木棧道'],
 ['蘆灣渡口',-1100,1550,-1.57,'下游船埠'],
 ['下游湖泊',450,875,Math.PI,'南湖觀景岸'],
 ['水力遺跡',1500,650,0,'東側水工遺址'],
 ['外緣棧台',0,2775,Math.PI,'南端鋼環與雲海'],
 ['觀瀑迴廊',-1000,-873,0,'西岸玻璃棚 · 雙向石階'],
 ['乾街',-993,-899,1.12,'花槽村下緣 · 乾涸支槽'],
 ['西橋市',-100,-1250,1.57,'城河西埠 · 玻璃與花材轉運'],
 ['染織里',-500,-1080,1.57,'染坊街與曬布院'],
 ['花渠埠',-800,-900,1.57,'上行觀瀑迴廊 · 西行乾街'],
 ['水輪街',750,-1150,1.57,'工坊支渠與磨坊'],
 ['引花堰',-1000,-1000,3.14,'山崖上游 · 花園引水口'],
 ['中城河階',300,-650,1.57,'分水庭與花田之間的渡街']
];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};
export const distance=(x,z)=>Math.hypot(x,z);
// The old plateau remains available for side-by-side walks.
export const plateau=new URLSearchParams(globalThis.location?.search).get('village')==='high';
// Three garden shelves share one header and eight spillways. Each outlet drops
// on the same 20 m grid interval as its supporting masonry and walkable grade.
export const spillways=Array.from({length:8},(_,i)=>-605+i*50);
export const drops=[-800,-740,-680];
export const levels=plateau?[79,71,63,55.5]:[64.5,61.5,58.5,55.5];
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
 const channel=smooth((distance(x+1080,z+1240)-360)/140)*smooth((Math.max(abs(x+850)-270,abs(z+820)-44))/100);
 const floodplain=smooth((abs(x)-880)/220)+smooth((-z-1580)/120)*smooth((abs(x)-120)/500);
 y=y+Math.min(1,floodplain)*smooth((abs(z+1760)-20)/70)*city*west*channel*(hills+bank*(3+noise*2))*(1-smooth((distance(x,z)-2550)/240));
 // A rock spur carries the high leat. Its toe sits under the lowest cascade.
 const lip=(plateau?85:65)+30;
 // Approach the upper weir from the back on a climbing street rather than
 // crossing the cliff face. Keep the west bypass at its own original grade.
 const back=smooth((200-abs(x+1000))/60)*smooth((z+1320)/140)*smooth((-z-880)/20);
 const rise=clamp((-z-900)/280,0,1);
 y+=((lip-30)+rise*(30+220*.009)-y)*back;
 const shoulder=smooth((100-abs(x+1000))/20)*smooth((-z-920)/40)*smooth((z+1760)/40);
 const crest=lip+(-z-960)*.009;
 y+=(crest-y)*shoulder;
 // Level building benches on the central river terrace, sloping down to the cross street.
 const apron=smooth((x+130)/180)*smooth((1050-x)/150)*smooth((z+790)/60)*smooth((-z-550)/50);
 y+=(55+(-z-550)/180-y)*apron;
 // Ease the upper-city escarpment into the southern cross-street.
 const east=smooth((x+100)/160)*smooth((1360-x)/230);
 if(z>=-940&&z<=-560)y+=((85-30*clamp((z+940)/300,0,1))-y)*east;
 // The old village drains east to the shared head race. On either flank
 // a long incline bypasses the steepest parts of the planted terraces.
 if(z>=-1140&&z<=-580){
  const start=plateau?85:65;
  const n=clamp((z+900)/80,0,1);
  const foot=levels[3];
  const level=levels[0]+drops.reduce((h,a,i)=>h+(levels[i+1]-levels[i])*clamp((z-a)/20,0,1),0);
  const ramp=levels[0]+(foot-levels[0])*clamp((z+820)/180,0,1);
  const terrace=smooth((x+680)/40)*smooth((-x-220)/20);
  const target=z< -820?start+n*(levels[0]-start):ramp+(level-ramp)*terrace;
  const climb=clamp((-z-840)/260,0,1);
  const north=target+(85-target)*climb*smooth((x+620)/220);
  const bankY=levels[0]+(85-levels[0])*clamp((x+240)/240,0,1);
  const eastRamp=bankY+(foot-bankY)*clamp((z+840)/200,0,1);
  const basin=x> -240?Math.max(eastRamp+(85-eastRamp)*climb,north):north;
  const mix=smooth((60-x)/100)*smooth((-z-580)/40)*smooth((x+1320)/120)
   *smooth((z+1140)/120)*smooth((x+830)/120)+smooth((-x-710)/120)*smooth((z+920)/20)*smooth((-z-580)/40)*smooth((x+1320)/120);
  y+=(basin-y)*mix;
 }
 return y;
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
road(12,8,[550,-1790],1,0,[550,-1150],2,[850,-910],[1070,-720],[1060,-570],5,7,[165,-140],[186,32],[148,134],6);
road(12,0,[150,-1250],[-500,-1250],[-740,-900],4,9,[-2020,-295],[-1800,520],10,11,[-540,1840],[-290,2130],[0,2270],14);
road(7,4,[-1100,-840],[-800,-840],[-740,-820],[-740,-580],3,[-40,-550],5);
road(8,3,[-560,60],[-690,490],10,[-240,750],12,13,[1880,80],[1520,-510],[1060,-570]);
road(12,6,[0,590],12,[1160,1170],[1230,1820],[740,2220],[0,2270]);
road(9,6,[-220,130],[-560,60]);
road(10,13,[1030,300],[400,300],6);
for(const x of [150,250,350,450,550,650,750,850,950])road(x===550?12:7,[x,-1600],[x,-900]);
for(let z=-1550;z<=-950;z+=100)road(z===-1250?12:7,[110,z],[990,z]);
for(const z of [-920,-900,-790])road(7,[-1260,z],[z===-920?-1100:-940,z]);
road(9,[-1100,-920],[-1100,-775]);
road(10,11,[-640,1550],[-460,1500]);
// The east ramp joins the road from the upper city. Both stairways return to the village.
road(7,[-800,-900],[-800,-866],[-1000,-866],15);
for(const x of [-1036,-964])road(6,[x,-900],[x,-866]);
// North market street and southern carriage route form a loop through both banks.
export const avenues=[
 [[450,-1350],[150,-1350],[-100,-1350],[-360,-1350],[-500,-1250]],
 [[450,-1050],[150,-1050],[-100,-1080],[-500,-1080],[-740,-1080],[-800,-980],[-800,-900]],
 [[-100,-1350],[-100,-1080],[-40,-950],[150,-950]],
 [[-360,-1350],[-360,-1080],[-360,-940],[-500,-940],[-500,-1250]],
 [[-740,-900],[-500,-940]], [[-740,-1080],[-740,-900]],
 [[-800,-866],[-740,-820],[-740,-580]],
 [[-1100,-790],[-740,-790]], [[-1100,-900],[-1160,-900],[-1160,-790]],
 [[150,-950],[150,-650],[300,-650],[600,-650],[850,-650],[1060,-570]],
 [[550,-950],[550,-550]], [[850,-910],[850,-650]],
 [[300,-650],[300,-550]], [[600,-650],[600,-550]],
 [[-1100,-920],[-1100,-1180],[-1020,-1180],[-1020,-1000],[-1000,-1000],[-980,-1000],[-980,-1180],[-900,-1180],[-900,-900]],
 [[-100,-1150],[-360,-1150]], [[-230,-1350],[-230,-1080]],
 [[-740,-980],[-500,-980]], [[-620,-1080],[-620,-940]]
];
for(const path of avenues)road(8,...path);
// Join the terrace walks to the west landing, dye district and east bank.
export const gardenWalks=[
 [[-800,-840],[-680,-700]],
 [[-800,-866],[-800,-840],[-680,-840],[-680,-630],[-350,-630]],
 [[-740,-790],[-680,-790]], [[-680,-760],[-380,-760],[-240,-760]],
 [[-680,-700],[-380,-700],[-240,-700]],
 [[-380,-630],[-380,-700],[-380,-760],[-380,-840],[-360,-940]],
 [[-680,-840],[-380,-840],[-240,-840],[-100,-1080]],
 [[-240,-840],[-240,-760],[-240,-700],[-240,-630],[-350,-630]],
 [[-240,-630],[-40,-650],[150,-650]], [[-240,-840],[-40,-950]]
];
for(const path of gardenWalks)road(5,...path);
const river=(w,...pts)=>line(streams,w,pts);
export const lakes=[[0,-2100,510,257],[450,1510,640,465],[-690,1520,180,108],[-810,825,135,80]];
river(68,[0,-2100],[0,-1760],[40,-1590],[20,-1240],[-160,-970],[-180,-810],[-180,-720],[-270,-470],[-365,-210],[-420,80],[-750,560],[-810,825],[-435,1060],[205,1440]);
river(42,[0,-1760],[400,-1640],[700,-1590],[700,-940],[680,-800],[680,-555],[480,-310],[340,20],[650,530],[700,1300]);
river(24,[400,-1200],[70,-1200],[20,-1240]);
river(24,[400,-1200],[700,-1200]);
river(20,[400,-1640],[400,-1200]);
river(36,[-810,825],[-810,1280],[-690,1520],[250,1550]);
river(52,[430,1720],[410,2020],[90,2280],[-120,2640],[-120,2796]);
// Split along two contour collectors instead of radiating from a single point.
river(16,[-160,-970],[-240,-900],[-255,-820],[-405,-820]);
river(16,[-605,-820],[-405,-820]);
for(const x of spillways)river(10,[x,-820],[x,-710],[x,-600],[-270,-470]);
// Branches rejoin existing watercourses. Point order is upstream to downstream.
export const canals=[
 [[-1000,-1760],[-1200,-1760],[-1200,-1600],[-1200,-1390],[-1200,-1090],[-1200,-900],[-1200,-820],[-605,-820]],
 [[20,-1240],[-80,-1200],[-280,-1200],[-460,-1170],[-560,-1110],[-560,-980],[-605,-820]],
 [[400,-1200],[400,-910],[360,-810],[360,-710],[430,-610],[520,-550],[480,-310]],
 [[700,-1200],[800,-1200],[800,-1000],[700,-940]],
 [[20,-1240],[0,-880],[40,-760],[80,-600],[80,-550],[-40,-510],[-270,-470]],
 [[700,-940],[600,-574],[250,-220],[340,20]]
];
for(const path of canals)river(18,...path);
// High, gravity-fed water reaches the header behind the moving curtains.
// Catch basins on either side of the dry bays return to the southern collector.
export const flowerFeed=[[-1000,-1700],[-1000,-1080],[-1000,-954]];
river(14,[0,-1760],[-520,-1760],[-1000,-1760],flowerFeed[0],...flowerFeed.slice(1));
for(const sign of [-1,1]){
 river(9,[-1000,-954],[-1000+sign*70,-954]);
 const x=-1000+sign*82;
 river(6,[-1000+sign*76,-907],[x,-907],[x,-840],[x,-820]);
}
export function nearest(x,z,[a,b,c,d]){
 const t=clamp(((x-a)*(c-a)+(z-b)*(d-b))/((c-a)**2+(d-b)**2),0,1);
 return Math.hypot(x-a-t*(c-a),z-b-t*(d-b));
}
export const hits=(x,z,list,pad=0)=>list.some(e=>nearest(x,z,e)<e[4]/2+pad);
export const wet=(x,z,pad=0)=>lakes.some(([a,b,w,d])=>((x-a)/(w+pad))**2+((z-b)/(d+pad))**2<1)||hits(x,z,streams,pad);
export const bridge=(x,z)=>hits(x,z,roads);
export const villageFloor=(plateau?85:65)+.52;
export function gardenFloor(x,z){
 const u=x+1000,v=z+900;
 if(Math.abs(u)<=50&&v>=26&&v<=42)return villageFloor+14;
 if(u>50&&u<=190&&v>=30&&v<=38){
  const t=(190-u)/140;
  return (ground(-810,-866)+.52)*(1-t)+(villageFloor+14)*t;
 }
 if(Math.abs(Math.abs(u)-36)<=3&&v>=3&&v<26)
  return villageFloor+Math.floor((v-3)*80/23)*.175;
 if(Math.abs(u)<=63&&v>=-10&&v<=18)return villageFloor;
}
export const stairAxes=[-380,-240];
export const stairCount=i=>Math.ceil((levels[i]-levels[i+1])/.17);
export function height(x,z){
 if(z>=-800&&z<=-660&&stairAxes.some(a=>Math.abs(a-x)<=2.5)){
  const i=drops.findIndex(a=>z>=a&&z<a+20);
  if(i>=0){
   const n=stairCount(i);
   return levels[i]+.52-Math.floor((z-drops[i])*n/20)*(levels[i]-levels[i+1])/n;
  }
 }
 if(x>=-1063&&x<=-810&&z>=-910&&z<=-858){
  const y=gardenFloor(x,z);
  if(y!==undefined)return y;
 }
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
 // Prevent entering the sides of raised decks and stepping over their edges.
 const step=(x,z)=>canWalk(x,z)&&Math.abs(height(x,z)-height(p.x,p.z))<.72;
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25));
 for(let i=0;i<n;i++){
  if(step(p.x+dx/n,p.z))p.x+=dx/n;
  if(step(p.x,p.z+dz/n))p.z+=dz/n;
 }
}

// Frontage bands, in metres. The map and the scene share the very same parcels.
// name, limits, spacing, eaves, roof, storeys
export const quarters=[
 ['橋市',-374,-42,-1372,-1030,27,0xecd4a2,0x237e7a,3],
 ['河倉',-42,110,-1380,-942,32,0xd4b493,0x41646f,2],
 ['染織',-787,-374,-1300,-910,31,0xe6c298,0xaa573d,2],
 ['花圃',-908,-787,-1120,-842,29,0xf4dea6,0x548576,1],
 ['磨坊',710,979,-1320,-926,31,0xd5bc9c,0x41646f,3],
 ['河階',95,899,-741,-560,33,0xefd7b3,0x217878,2],
 ['中城',102,953,-910,-790,32,0xe4b896,0x9e5646,2]
];
export const lots=[];
for(const [id,[name,left,right,top,bottom,pitch,wall,roof,floors]] of quarters.entries()){
 for(let x=left+pitch/2;x<right-9;x+=pitch)for(let z=top+pitch/2;z<bottom-9;z+=pitch){
  const key=Math.abs(Math.floor(x*73+z*29));
  if(key%7===0||wet(x,z,14)||hits(x,z,roads,13)||!hits(x,z,roads,61))continue;
  if(places.some(([,a,b])=>distance(x-a,z-b)<22))continue;
  const w=id===1?19:14+key%4,d=id===1?18:12+key%5;
  const corners=[-1,1].flatMap(s=>[-1,1].map(t=>ground(x+s*w/2,z+t*d/2)));
  if(Math.max(...corners)-Math.min(...corners)>3.2)continue;
  const face=roads.reduce((a,b)=>nearest(x,z,a)<nearest(x,z,b)?a:b);
  const [a,b,c,e]=face;
  const side=Math.abs(c-a)>=Math.abs(e-b)?(b>z?0:2):(a>x?1:3);
  lots.push({id,name,x,z,w,d,y:Math.max(...corners),base:Math.min(...corners),wall,roof,side,
   floors:floors+(key%4===1?1:0),key});
 }
}
