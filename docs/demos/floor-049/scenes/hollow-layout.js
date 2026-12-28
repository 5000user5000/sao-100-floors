// Owner: hollow builder. Pure layout for the two places of scene "white-lamp-hollow" (no THREE, no DOM).
// Myujen and its outer farms occupy the south ridge. The high road continues to the north station.
// Sizes that floors/floor-049 states in prose but environment.yaml does not carry live here, each with its source.
import {village} from '../render/lowlands.js';
export const crossing = {east:-250, startZ:596, west:-250, z:-338, y:480.6};
export function archWeights(length){
  const spans=1+2*Math.floor(length/290);
  const widths=Array.from({length:spans},(_,i)=>1-.32*Math.abs((2*i+1)/spans-1));
  // Keep the first support on bare rock below the lowest retaining wall
  // and the second on the valley floor. Preserve the four river/north sites.
  if(spans===7){
    const scale=widths.reduce((a,b)=>a+b,0)/length;
    const total=widths[0]+widths[1]+widths[2];
    widths[0]=173*scale;
    widths[1]=103*scale;
    widths[2]=total-widths[0]-widths[1];
  }
  return widths;
}
const run=crossing.west-crossing.east, fall=crossing.z-crossing.startZ;
const weights=archWeights(Math.hypot(run,fall)), sum=weights.reduce((a,b)=>a+b);
export const feet=weights.slice(1).map((_,i)=>{
  const t=weights.slice(0,i+1).reduce((a,b)=>a+b)/sum;
  return {x:crossing.east+t*run,z:crossing.startZ+t*fall};
});
export function onFooting(x,z,pad=0){
  if(Math.abs(x-freightLine.x)<4.3+pad && Math.abs(z-freightLine.foot)<2.65+pad)return true;
  if(x<crossing.east-14-pad || x>crossing.west+14+pad)return false;
  const angle=Math.atan2(fall,run), c=Math.cos(angle),s=Math.sin(angle);
  return feet.some(p=>Math.abs((x-p.x)*c+(z-p.z)*s)<13.5+pad &&
    Math.abs((x-p.x)*s-(z-p.z)*c)<11.1+pad);
}
export const freightLine = {x:150, head:510, foot:70};
export function nearSpan(x,z,margin=16){
  const {east,startZ,west,z:end}=crossing;
  const t=Math.min(1,Math.max(0,(startZ-z)/(startZ-end)));
  return Math.hypot(x-east-(west-east)*t,z-startZ-(end-startZ)*t)<margin;
}
export const ridgeZ = {rail: 596, edge: 612, front: 654, street0: 656, street1: 670, southFront: 672, deckEnd: 852};
export const stationLots=[[-23,-17,20,12,8],[24,-13,16,12,6],[28,-33,23,14,8],[-18,-40,13,13,12]];
export function onHighRoad(x,z){
  return z!=null && ((Math.abs(x-crossing.east)<=6 && z>=crossing.z && z<=crossing.startZ)
    || (x>=-728 && x<=240 && z>=-644 && z<=crossing.z));
}
export const training={kind:'training',x:320,z:808};
export const orchard={x:288,z:763};
export const flax={x:-800,z:790};
export const southGate = {z:ridgeZ.deckEnd-21, arrival:ridgeZ.deckEnd-4};
export const LAYOUT = {
  households: 60,           // README "白燈窪": 約六十戶
  townLen: 1300,            // README "邁延": 鎮區沿脊延伸約 1.3 km
  ribs: 12,                 // README / environment.yaml: 穹頂市集由十二根鉚接鋼肋撐起染色玻璃天頂
  terraces: 19,             // README "邁延梯丘": 十九級梯田
  ceilingAboveRidge: 360,   // environment.yaml sky_dome_ceiling_height_m (measured from the ridge line)
  trigger: 4,               // m: walking this close to an NPC opens the dialogue
  rearm: 7.5                // m: walk this far away before the same NPC can open it again
};

export function rng(seed){
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rect = (x0, x1, z0, z1) => ({x0, x1, z0, z1});
const hit = (a, b, m = 0) => a.x0 - m < b.x1 && a.x1 + m > b.x0 && a.z0 - m < b.z1 && a.z1 + m > b.z0;

/** The original pillar sites still define the quest shadow, independently of the village. */
export function hollowLots(pillars, seed = 4905){
  const r=rng(seed),rad=pillars[0].radius;
  const {x0:hx0,x1:hx1,z0:hz0,z1:hz1,x:xc}=village;
  const depot = rect(xc + 10, xc + 36, hz0 + 14, hz0 + 28), inn = rect(xc - 48, xc - 20, hz0 + 36, hz0 + 56);
  const lane = rect(xc - 9, xc + 9, hz0 - 20, hz0 + 70);                        // gate lane and the open ground in front of the depot
  const keep = [depot, inn, lane, rect(xc-4,xc+4,hz0+60,hz1),rect(hx0,hx1,hz0+61,hz0+65)];
  const houses = [];
  for (let n = 0; n < 60000 && houses.length < LAYOUT.households; n++){
    const w = 5.5 + r() * 3.5, d = 4.5 + r() * 2.5, x0 = hx0 + 6 + r() * (hx1 - hx0 - 12 - w), z0 = hz0 + 2 + r() * (hz1 - hz0 - 4 - d);
    const b = rect(x0, x0 + w, z0, z0 + d);
    if (pillars.some(p => Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.z0 - p.z, 0, p.z - b.z1)) < rad + 5)) continue;
    if (keep.some(k => hit(b, k, 3)) || houses.some(h => hit(b, h, 3.2))) continue;
    // the door faces the open ground in the middle of the village
    const dx = xc - (b.x0 + b.x1) / 2, dz = hz0 + 40 - (b.z0 + b.z1) / 2;
    houses.push({...b, h: 2.5 + r() * 0.7, slope: r() < 0.5 ? 'x' : 'z', flip: r() < 0.5, door: Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'e' : 'w') : (dz > 0 ? 's' : 'n'), seed: (r() * 1e9) | 0});
  }
  return {xc, hx0, hx1, hz0, hz1, depot, inn, houses, gate: {x: xc, z: hz0 - 10}};
}

/** The ridge street (all numbers are world metres; z grows to the south, the valley is to the north).
 *  `gateX` is the street's EAST end, where the transfer gate stands: README "轉移門立在東端的脊口" and
 *  "東端接脊上貨運坡道", so every caller passes terrain.rampHeadX() -- the head of the cargo ramp. */
export function ridgeLots(gateX, seed = 4906){
  const r = rng(seed), X0 = gateX, X1 = gateX + LAYOUT.townLen, xc = gateX + LAYOUT.townLen / 2;
  // rail: the balcony run is cantilevered 16 m past the cliff rim (setting: steel railings, "外掛桁架" hung trusses) so a person at the rail sees the valley floor below, not only the wall
  const Z = ridgeZ;
  const dome = {x: xc, z: 731, R: 28};
  const reserved = {
    register: rect(xc - 100, xc - 80, 642, 654),
    tea: rect(xc + 100, xc + 128, 614, 634),
    inn: rect(xc + 150, xc + 176, 630, 654),
    oil: rect(xc + 180, xc + 204, 672, 694),
    gateMouth: rect(X0 - 4, X0 + 34, 596, 656),     // README: "一出門就能看見整條谷": nothing stands between the transfer gate and the rail
    teaYard: rect(xc + 96, xc + 132, 634, 656),     // the way from the street to the teahouse stays open
    // README "脊上的重封服務，本身也要看濾片" + "東端接脊上貨運坡道（貨從轉移門下來的地方）": the re-waxing yard is the
    // first thing cargo meets inside the gate. South side, because the north side of the street is the balcony run.
    wax: rect(X0 + 72, X0 + 128, 672, 700),
    // README "刻緣編號就是脊上商會聯盟的成員編號": the alliance keeps a house on the street, east of the market like the Register.
    guild: rect(X0 + 352, X0 + 382, 642, 654)
  };
  // Offsets are relative to the market meridian. The same centre lines
  // drive paving and clearances, including the passages to the balconies.
  const roads = [];
  function lane(width, ...points){
    roads.push({width, points:points.map(([u,z])=>[xc+u,z])});
  }
  lane(12,[-650,663],[-620,663],[-575,658],[-532,661],[-488,677],[-458,679],
    [-423,671],[-376,653],[-353,651],[-321,663],[-277,663],[-241,676],[-209,675],
    [-185,670],[-143,653],[-120,656],[-104,663],[-72,663],[-42,674],[0,666],
    [48,669],[76,654],[104,655],[145,663],[212,663],[260,678],[310,672],
    [356,656],[398,653],[468,661],[580,689],[640,674]);
  function avenueZ(x){
    const line=roads[0].points;
    for(let i=1;i<line.length;i++){
      const [a,b]=line[i-1], [u,v]=line[i];
      if(x<=u) return b+(v-b)*Math.max(0,(x-a)/(u-a));
    }
    return line[line.length-1][1];
  }
  lane(9,[-628,663],[-600,711],[-539,730],[-475,722],[-433,690],[-423,671]);
  // Farm lanes split from the outer courts and return to the neighbourhoods.
  lane(6,[491,733],[516,751],[566,750],[601,757],[626,784],[627,815],[593,817]);
  lane(6,[426,750],[456,790],[518,800],[545,817],[548,817.5]);
  lane(5,[516,751],[509,772],[518,800]);
  lane(6,[566,750],[572,773],[570,792]);
  lane(6,[-600,711],[-633,747],[-630,791],[-621,839],[-515,842],[-468,827],[-461,757],[-475,722]);
  lane(8,[-475,722],[-408,734],[-356,768],[-288,773],[-233,739],[-185,733],[-125,745],[-66,731]);
  lane(9,[-320,663],[-310,712],[-288,773]);
  lane(8,[-423,671],[-370,707],[-310,712],[-244,694],[-209,675]);
  lane(10,[-185,670],[-185,733],[-155,783],[-103,809],[-54,804],[0,798],[62,814],[120,804],[165,768],[160,717],[145,663]);
  lane(8,[-120,656],[-125,745],[-103,809]);
  lane(13,[0,Z.deckEnd],[0,798],[0,784]);
  lane(9,[0,611],[0,663],[0,674]);
  lane(9,[-125,745],[-73,783],[-47,778]);
  lane(9,[47,778],[86,763],[120,804]);
  lane(11,[66,731],[110,726],[160,717],[255,738],[318,729],[360,699],[398,653]);
  lane(8,[76,654],[92,695],[110,726],[86,763]);
  lane(8,[230,669],[255,738],[298,782],[369,783],[426,750],[491,733],[532,676]);
  lane(9,[369,783],[360,699],[429,697],[491,733],[563,733],[580,689]);
  for(const u of [-620,-423,-209,-120,76,230,310,468])
    lane(7,[u,avenueZ(xc+u)],[u,633],[u+(u<0?-9:8),607]);
  lane(6,[-640,609],[-423,612],[-325,621],[-218,607],[-129,614],[0,611],[84,607],[145,607],[236,609],[316,614],[476,607],[630,612]);
  const courts = [[0,731,69],[-539,730,17],[-310,712,18],[-185,733,16],[160,717,15],[360,699,21],[491,733,14]]
    .map(([u,z,radius])=>({x:xc+u,z,radius}));
  const segments=roads.flatMap(({width,points})=>points.slice(1).map(([x,z],i)=>{
    const [a,b]=points[i], dx=x-a, dz=z-b;
    return {a,b,dx,dz,len2:dx*dx+dz*dz,radius:width/2};
  }));
  function clearance(x,z){
    let gap=Infinity, facing=0, nearest;
    function check(px,pz,radius){
      const d=Math.hypot(px-x,pz-z)-radius;
      if(d<gap){ gap=d; facing=pz-z; nearest=[px,pz]; }
    }
    for(const q of courts) check(q.x,q.z,q.radius);
    for(const {a,b,dx,dz,len2,radius} of segments){
      const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/len2));
      check(a+t*dx,b+t*dz,radius);
    }
    return {gap,facing,nearest};
  }
  const houses=[], keep=[...Object.values(reserved),rect(218,393,744,846),rect(-886,-708,742,844),rect(xc-24,xc+24,southGate.z-2,southGate.z+2)];
  // The three workshop seeds also select the smith, herbalist and bakery facades.
  const trades=[177721790,564492336,432782740];
  function lot(u,z){
    const x=xc+u, w=9+r()*6, d=9+r()*4, b=rect(x-w/2,x+w/2,z-d/2,z+d/2);
    if(b.x0<X0+9 || b.x1>X1-9 || b.z0<616 || b.z1>Z.deckEnd-8) return;
    const {gap,facing}=clearance(x,z);
    if(gap<Math.hypot(w,d)/2+1 || gap>23 || keep.some(q=>hit(q,b,4))) return;
    const seed=Math.abs(u)<145 && trades.length ? trades.shift() : (r()*1e9)|0;
    houses.push({...b,h:4.8+r()*3.8,door:facing>0?'s':'n',seed});
    keep.push(b);
  }
  // Fill the inner neighbourhood first, then the smaller workshops and outlying homes.
  for(const [span,target] of [[180,69],[380,115],[630,155]]){
    for(let i=0;i<2200 && houses.length<target;i++) lot((2*r()-1)*span,621+r()*211);
  }
  const walks=[];
  for(const b of houses){
    const x=(b.x0+b.x1)/2, dir=b.door==='s'?1:-1;
    const z=dir===1?b.z1:b.z0, step=z+dir*2;
    const {nearest}=clearance(x,step);
    const path=[[x,z],[x,step],nearest];
    walks.push({width:2.6,points:path});
    const [tx,tz]=nearest;
    for(let i=0;i<8;i++){
      const u=i/8, px=x+(tx-x)*u, pz=step+(tz-step)*u;
      keep.push(rect(px-1.5,px+1.5,pz-1.5,pz+1.5));
    }
  }
  const gardens=[];
  for(let i=0;i<1400 && gardens.length<210;i++){
    const span=i<450?215:634;
    const x=xc+(r()*2-1)*span, z=620+r()*222, radius=2.1+r()*2.5;
    const b=rect(x-radius,x+radius,z-radius,z+radius);
    if(clearance(x,z).gap<radius+2 || keep.some(q=>hit(q,b,2))) continue;
    gardens.push({x,z,radius}); keep.push(b);
  }
  const stalls=[];
  for(const side of [-1,1]) for(let row=0;row<5;row++) for(const file of [11,17]){
    stalls.push({x:xc+side*(file-Math.abs(row-1.5)*2),z:dome.z+[-18,-9,0,15,21][row],covered:true,seed:(r()*1e9)|0});
  }
  // Four market courts with open cardinal aisles, plus a wider middle ring.
  for(const [radius,count] of [[35,7],[42,8],[51,10],[58,11]]){
    for(let quadrant=0;quadrant<4;quadrant++) for(let i=0;i<count;i++){
      const a=quadrant*Math.PI/2+.19+i*(Math.PI/2-.38)/(count-1);
      stalls.push({x:xc+radius*Math.cos(a),z:dome.z+radius*Math.sin(a),seed:(r()*1e9)|0});
    }
  }
  return {X0,X1,Z,xc,dome,reserved,houses,stalls,roads,walks,courts,gardens,avenueZ};
}

/** Pure. Where the nineteen terraces actually sit: on the cliff face north of the street, falling away from the ridge edge.
    Terrain comes in as `T` so this file still imports nothing. The 3D scene builds the steps from it and the atlas draws the band from it,
    so the map and the ground can no longer disagree about which side of the town they are on. */
export function terraceBand(rl, spec, T){
  const TOP = 455, BOT = 300, mid = (rl.X0 + rl.X1) / 2;   // 455: clear of the gallery's hung trusses (they reach deck Y-24).
  // BOT 300 sits inside the upper half with room to spare: the crest here is ~478 and the ground below ~91, so half is ~284.
  // Direct noon comes almost straight down (74.8 deg at the peak, ~43 deg at each end of the 35 minutes), so the top of the
  // face catches it and the foot never does; the bare band below that line is this floor's shadow line, read from the valley.
  const zOf = y => { for (let z = rl.Z.rail - 14; z > 380; z -= 0.5) if (T.valleyHeight(mid, z, spec) <= y) return z; return 440; };
  // East of about x = -530 there is no face to terrace: the cargo ramp fills the space up to ridge height, so the terraces
  // start where the cliff starts. Found from the terrain, not hard-coded, so it follows the ramp.
  const zBot = zOf(BOT);
  let x0 = rl.X0;
  while (x0 < rl.X1 - 100 && T.valleyHeight(x0, zBot + T.terraceInset(x0), spec) > BOT + 10) x0 += 10;
  return {x0, x1: rl.X1, TOP, BOT, zTop: zOf(TOP), zBot, zOf, steps: LAYOUT.terraces};
}
