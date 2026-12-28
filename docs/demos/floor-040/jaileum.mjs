// F040 co-creation | AI assisted
// Looking towards the west gate: +s points west and +x north.
// Walls, terrain, collision, the radar and the paper map use the same survey.
export const gate=64,join=478,door=505;
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const city=[
  [-26,-15,-10,16],[15,26,-10,16],[-26,-21,20,44],[21,26,20,44],
  [-16,-4,20,42],[4,16,20,42],[-26,-16,44,64],[16,26,44,64],
  [-26,-5,61,66],[5,26,61,66]
];
export const furniture=[[-15,-11,47,50],[-15,-11,53,56],[-3,3,-5,-3],[-14,-10,10,14]];
export const prison=[
  [-74,-66,196,222],[-58,-50,196,222],[-74,-72,222,252],[-52,-50,222,252],
  [-74,-50,252,256],[-74,-66,220,224],[-58,-50,220,224],[-63,-61,250,252]
];
// The outer field has two loops, a blind cleft, and a separate prison spur.
export const cliffs=[
  [-116,-46,66,123],[46,116,66,123],[-46,-26,65,67],[26,46,65,67],[-24,28,109,145],
  [-116,-84,123,260],[-76,-38,123,155],[-47,9,168,260],
  [-81,-68,258,294],[-116,-82,260,320],
  [46,116,123,164],[23,75,151,190],[89,116,164,302],
  [25,72,205,229],[25,47,229,261],[62,74,246,295],
  [-54,47,279,304],[-116,-69,320,440],
  [-52,-9,322,366],[9,67,320,349],[80,116,302,440],
  [-68,31,382,402],[46,80,366,420],
  [-23,29,419,443],[-116,-57,440,489],[46,116,440,489],
  [-56,-16,466,510],[16,46,466,510]
];
export const trails=[
 [[0,3],[0,80],[0,96],[36,98],[36,148],[16,148],[16,270],[54,270],[54,312],[0,312],[0,374],[38,374],[38,450],[0,458],[0,502]],
 [[0,94],[-31,99],[-31,161],[-62,161],[-62,189],[-62,247]],
 [[-31,161],[16,161]],
 [[16,198],[81,198],[81,174]],
 [[81,198],[81,295],[77,298],[77,311],[54,312]],
 [[16,266],[-61,270],[-61,374],[0,374]],
 [[0,312],[-61,312]],[[54,312],[73,312],[73,359],[0,359]],
 [[-62,184],[-78,184],[-78,248],[-80,253]],
 [[38,410],[-39,410],[-39,453],[0,458]],
 [[0,18],[-18.5,18],[-18.5,43],[-8,43],[0,45]],
 [[0,18],[18.5,18],[18.5,43],[8,43],[0,45]]
];
// Centrelines are also used to paint worn ground underfoot.
export const ruinsX=-62;
export const walls=[...city,...furniture,...prison,...cliffs];
export function walkable(x,s,r=.44,locked=false){
  if(s< -9+r||s>door-1||Math.abs(x)>(s<66?26:95)-r)return false;
  if(s>=64-r&&s<66+r&&Math.abs(x)>5-r)return false;
  if(s>=466&&Math.abs(x)>16-r)return false;
  if(locked&&Math.abs(x-ruinsX)<4+r&&Math.abs(s-222)<.2+r)return false;
  return !walls.some(([a,b,c,d])=>x>a-r&&x<b+r&&s>c-r&&s<d+r);
}
// Tile indices address a shared, rotated PlaneGeometry. Its rows run toward
// increasing world Z, while the map uses s = -Z. Both LODs use these bounds.
export function terrainBounds(position,stride,col,row,cols,rows){
  const start=col+row*stride,end=start+cols+rows*stride;
  const x0=position.getX(start),x1=position.getX(end);
  const z0=position.getZ(start),z1=position.getZ(end);
  let low=Infinity,high=-Infinity;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const y=position.getY(start+j*stride+i);
    low=Math.min(low,y);high=Math.max(high,y);
  }
  return {cx:(x0+x1)/2,cy:(low+high)/2,cs:-(z0+z1)/2,
    radius:Math.hypot(x1-x0,high-low,z1-z0)/2+1e-5};
}

export function fieldY(x,s){
  const f=clamp((s-67)/25,0,1)*clamp((477-s)/32,0,1);
  const flat=clamp(Math.max(Math.abs(x+62)-13,Math.abs(s-225)-32)/12,0,1);
  return f*flat*(.52*Math.sin(x*.1+s*.08)+.4*Math.cos(x*.15-s*.057)
    +5.2*Math.exp(-((x-32)**2+(s-355)**2)/2100)+1.6*Math.sin(s*.056));
}
export function advance(p,dx,ds,locked=false){
  let {x,s}=p;
  const n=Math.max(1,Math.ceil(Math.hypot(dx,ds)/.22));
  for(let i=0;i<n;i++){
    if(walkable(x+dx/n,s,.44,locked))x+=dx/n;
    if(walkable(x,s+ds/n,.44,locked))s+=ds/n;
  }
  return {x,s,y:fieldY(x,s)};
}
export function district({x,s}){
  if(s<20)return '轉移門廣場';
  if(s<44)return Math.abs(x)>16?'舊監房後巷':'牢房商店街';
  if(s<=gate)return x< -6?'西門咖啡座':'西門廣場';
  if(s<102)return '寒風荒原';
  if(s>=462)return '迷宮塔前';
  if(s>=404)return '風蝕石林';
  if(s>=306)return '斷層迴路';
  if(s>=262)return '岩壁迷宮深處';
  if(x< -49&&x> -75&&s>195)return s>222?'露天囚室':'監獄遺跡長廊';
  if(x< -48&&s>163)return '野外監獄遺跡';
  if(x>74)return '北側裂谷';
  if(s>167)return '岩壁迷宮';
  return '荒原岔口';
}
export const places=[
 ['轉移門廣場',3],['牢房商店街',24,0,0,.06],['舊監房後巷',26,18.5,0,.12],
 ['西門咖啡座',47,-7,1.08,.15],['西門廣場',51,0,0,-.17],
 ['寒風荒原',76,0,0,.045],['荒原岔口',158,-31,1.44,.12],
 ['野外監獄遺跡',177,-62,0,-.08],['監獄遺跡長廊',204,-62,0,.08],
 ['露天囚室',228,-62,0,.025],['岩壁迷宮',175,16,0,0],
 ['北側裂谷',213,81,0,-.06],['迷宮塔前',479,0,0,-.26],
 ['塔內 23F 火炬廊','stairs'],['獄吏長關口','guard'],['典獄長王房','boss']
];

export function lensBlocked(x,s,y){
  return Math.abs(x)<5.05&&y>=5.79&&y<=8.3&&[20.8,40.7].some(center=>Math.abs(center-s)<1.36);
}

export function surface({x,s},rain=0){
  const slab=s<=66||(Math.abs(x+62)<12&&s>=196&&s<=252);
  const wet=rain>.25&&[[2,12],[-2,32],[0,50],[-62,233],[0,71]].some(([u,v])=>((x-u)/1.45)**2+((s-v)/.82)**2<1);
  const kind=wet?'water':s>60&&s<66?'iron':slab?'slab':s<125?'dust':'gravel';
  const friction=({water:.38,iron:.65,slab:.72,dust:.56,gravel:.61})[kind]*(1-.23*rain);
  return {kind,friction,speed:1+(friction-.72)*.28};
}
