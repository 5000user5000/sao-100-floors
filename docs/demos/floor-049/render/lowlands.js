// Floor 049 · lower valley. Shared by terrain, scenery, navigation and atlas.
// ai_assisted: true · human_reviewed: false
export const village={x:-460,z:130,x0:-561,x1:-359,z0:82,z1:178};
export const falls={x:-680,z:136};
export const hunt={x:-387,z:271};
export const blinds=[[-410,266],[-547,270],[-191,193]];
export const landing={x:-382,z:70};
export const trade=[[-630,128],[-622,81],[-573,62],[-505,58],[-460,65],[-410,58],[-359,59],[-311,79],[-269,91],[-216,88],[-158,58],[-100,52],[-64,42],[-30,23],[-8,-4],[0,-33]];
export const huntLoop=[[-583,264],[-533,237],[-482,251],[-427,243],[-387,271],[-342,238],[-284,228],[-221,234],[-216,185],[-168,169],[-103,116],[-54,110],[6,91],[16,56],[16,30]];
export const spurs=[
  [[-460,65],[-460,90]],
  [[-311,79],[-313,126],[-314,207],[-342,238]],
  [[-622,81],[-606,151],[-606,194],[-600,206],[-583,264]],
  [[-583,264],[-506,297],[-419,303],[-387,271],[-309,291],[-239,249],[-168,169]],
  [[-100,52],[-102,62],[-102,107],[-103,116]],
  [[-410,58],[-398,69],[-390,70]]
];
export const tracks=[trade,huntLoop,...spurs];
export const bridges=[-606,-314,-102];
const banks=[[-704,136],[-680,136],[-640,149],[-605,173],[-572,196],[-528,207],[-474,201],[-439,213],[-384,206],[-345,194],[-312,169],[-277,146],[-242,140],[-196,129],[-156,104],[-101,84],[-64,64],[-39,45],[-8,30],[16,24],[32,24]];
export function stream(x){
  let i=1;
  while(i<banks.length-1 && x>banks[i][0])i++;
  const [a,b]=banks[i-1],[u,v]=banks[i];
  const t=Math.max(0,Math.min(1,(x-a)/(u-a)));
  return b+(v-b)*t;
}
export const width=x=>6.5+1.2*Math.sin(x/14)+.8*Math.sin(x/7);
export const pool=(x,z)=>Math.hypot((x-falls.x)/42,(z-falls.z)/34);
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
// A hanging stream above the ramp. The final 120 metres spill in two drops.
export const feederX=z=>-680+Math.max(0,Math.min(1,-z/390))*(9+10*Math.sin((z+480)/46));
export function feederY(z){
  if(z< -380)return 484-3*smooth((z+465)/85);
  if(z< -105)return 481-47*smooth((z+380)/275);
  if(z<0)return 434-6*smooth((z+105)/105);
  if(z<33)return 428-270*(z/33)**1.63;
  if(z<63)return 158-10*(z-33)/30;
  return 148-148*Math.min(1,(z-63)/56)**1.75;
}
export function lowlandHeight(x,z,h){
  if(x< -600 && z< -65 && z> -484){
    const d=Math.abs(x-feederX(z)), k=smooth((z+484)/55)*smooth((-z-65)/46)*smooth((49-d)/29);
    const y=feederY(z)-1.85+6*smooth((d-4)/10);
    h+=(y-h)*k;
  }
  // Ease into the original western channel below the first ford.
  if(x>=-48 && x<48 && z>0 && z<85){
    const d=Math.abs(z-stream(x)),f=smooth((x+48)/22)*smooth((48-x)/18)*smooth((16-d)/7);
    h+=(-1.5-h)*f;
    if(x>=-26)return h;
  }
  if(x< -827 || x>=20 || z< -14 || z>395)return h;
  // Keep the upper freight ramp and the cultivated southern rim intact.
  const plain=smooth((x+827)/103)*smooth((20-x)/46)*smooth((z+14)/62)*smooth((395-z)/72);
  const d=Math.abs(z-stream(x));
  const meadow=smooth((z-190)/52)*(5+3*Math.sin(x/17+z/22)+1.65*Math.cos(x/13-z/12));
  const ground=.9+.22*Math.sin(x/22+z/12)+meadow;
  const pad=smooth((x+585)/20)*smooth((-335-x)/20)*smooth((z-46)/10)*smooth((190-z)/10);
  const bank=Math.min((d-width(x))/6,(pool(x,z)-1)*3);
  const bed=-2.2+(ground+2.2)*smooth((bank+.66)/1.66);
  const y=ground+(.92-ground)*pad;
  const wanted=bank<1 ? bed : y;
  h+=(wanted-h)*plain;
  if(z>=26 && z<=120 && x< -608){
    const d=Math.abs(x-feederX(z)), k=smooth((z-26)/7)*smooth((120-z)/9)*smooth((42-d)/26);
    h+=(feederY(z)-4+9*smooth((d-6)/12)-h)*k;
  }
  return h;
}
export function deepWater(x,z){
  if(x<0 && z>160 && blinds.some(([a,b])=>Math.abs(Math.abs(x-a)-2.5)<.4 && Math.abs(Math.abs(z-b)-2.5)<.4))return true;
  if(Math.abs(x-landing.x)<7.2 && Math.abs(z-landing.z)<5.8)return true;
  if(x< -732 || x>12 || z<0 || z>233)return false;
  return pool(x,z)<.94 || (x>=-680 && Math.abs(z-stream(x))<width(x)-1 &&
    !bridges.some(a=>Math.abs(x-a)<=2.65));
}
export function crossingHeight(x,z){
  for(const a of bridges){
    const d=Math.abs(z-stream(a));
    if(Math.abs(x-a)<3 && d<22)return 1.12+1.22*Math.cos(d*Math.PI/44);
  }
  return -Infinity;
}
export const inVillage=(x,z)=>z!=null && x>=village.x0-18 && x<=village.x1+18 && z>=50 && z<=village.z1+8;
export function closeToPath(x,z,r){
  for(const line of tracks)for(let i=1;i<line.length;i++){
    const [a,b]=line[i-1],[u,v]=line[i],dx=u-a,dz=v-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    if((a+t*dx-x)**2+(b+t*dz-z)**2<r*r)return true;
  }
  return false;
}
