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
// Use the same scalloped shoreline for the bed, water mesh and swim boundary.
export const shore=a=>1+.073*Math.sin(3*a+.7)+.042*Math.cos(5*a-.4)+.026*Math.sin(8*a);
export function pool(x,z){
  const u=(x-falls.x)/42,v=(z-falls.z)/34;
  return Math.hypot(u,v)/shore(Math.atan2(v,u));
}
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
// Keep the terrain and exposed rock on the same hunting-ground contour.
export function huntRim(x){
  const bay=42*(1-smooth(Math.abs(x+415)/104))-16*(1-smooth(Math.abs(x+272)/51))
    +21*(1-smooth(Math.abs(x+553)/48));
  const foot=323+bay+5*Math.sin(x/17);
  return [foot,foot+76+17*Math.cos(x/31)+9*Math.sin(x/13)];
}
// The stream descends beneath the freight road before the two drops.
export const culvert={inlet:-58,outlet:-10,lip:388};
// The upper fall lands on the east side of a sloping saddle. The river
// curls back across it before the broad lower chute reaches the pool.
const baseFeederX=z=>z>0?falls.x+12*smooth(z/40)-17*smooth((z-42)/24)-3*smooth((z-70)/49):falls.x+Math.max(0,Math.min(1,-z/390))*(9+10*Math.sin((z+480)/46));
// Ease the bends out at the lake and the masonry intake.
export function feederX(z){
  const bend=smooth((-z-63)/48)*smooth((z+430)/64);
  return baseFeederX(z)+bend*(8*Math.sin(z/31)+3.7*Math.sin(z/14));
}
export function feederY(z){
  if(z< -380)return 484-3*smooth((z+465)/85);
  if(z< -176)return 481-47*smooth((z+380)/204);
  if(z<0)return 434-42*smooth((z+176)/118)-4*smooth((z+58)/58);
  if(z<33)return culvert.lip-(culvert.lip-158)*(z/33)**1.63;
  if(z<63)return 158-10*(z-33)/30;
  return 148-148*Math.min(1,(z-63)/56)**1.75;
}
// The only opening faces downstream, underneath the lower curtain.
export const grotto={x:feederX(119),mouth:115,back:94};
export function grottoPath(x,z){
  return (Math.abs(x-grotto.x)<=3.3 && z>=grotto.back+2 && z<=140)
    || (x>=grotto.x && x<=-632 && Math.abs(z-137)<=3);
}
export function grottoFloor(z){
  return -.19+1.58*smooth((126-z)/16);
}
export function lowlandHeight(x,z,h){
  if(x< -600 && z<culvert.inlet+7 && z> -484){
    const d=Math.abs(x-feederX(z)), k=smooth((z+484)/55)*smooth((culvert.inlet+7-z)/7)*smooth((49-d)/29);
    const y=feederY(z)-2+6*smooth((d-5)/10);
    h+=(y-h)*k;
  }
  // Ease into the original western channel below the first ford.
  if(x>=-48 && x<48 && z>0 && z<85){
    const d=Math.abs(z-stream(x)),f=smooth((x+48)/22)*smooth((48-x)/18)*smooth((16-d)/7);
    h+=(-1.5-h)*f;
    if(x>=-26)return h;
  }
  if(x< -936 || x>=20 || z< -18 || z>477)return h;
  // Curve the three walls independently. Fade the cuts before the ford,
  // freight ramp and mill flume, keeping the settled floor at its old grade.
  const reach=smooth((-x-60)/165);
  const north=reach*smooth((Math.abs(x+680)-22)/60);
  // The two rims close around the plunge pool. The southern bend starts
  // past the ford, outside the shore path and the hunting loop.
  const bend=smooth((z-154)/183);
  const headland=87*smooth((z-161)/105)+51*bend;
  const w=26+17*Math.sin(z/27)+8*Math.cos(z/11)+4*Math.sin(z/6);
  const footW=-738+headland-.46*w;
  const flank=smooth((x-footW+97+w)/(97+w));
  // Alternate narrow spurs with broader coves; avoid a constant-width
  // escarpment. The crest stops short of the freight road and town benches.
  const scallop=Math.sin(x/32)+.52*Math.sin(x/14+.8)+.24*Math.cos(x/7);
  const footN=48-north*(14+8*scallop);
  const shoulder=reach*(1-smooth((-x-615)/98));
  const [huntFoot,huntTop]=huntRim(x);
  const footS=323+shoulder*(huntFoot-323);
  const topS=395+shoulder*(huntTop-395);
  const northSlope=smooth((z+14)/(footN+14+26*(1-flank)));
  const southSlope=smooth((topS-z)/(topS-footS));
  const plain=flank*smooth((20-x)/46)*northSlope*southSlope;
  const d=Math.abs(z-stream(x));
  const meadow=smooth((z-190)/52)*(5+3*Math.sin(x/17+z/22)+1.65*Math.cos(x/13-z/12));
  const ground=.9+.22*Math.sin(x/22+z/12)+meadow;
  const pad=smooth((x+585)/20)*smooth((-335-x)/20)*smooth((z-46)/10)*smooth((190-z)/10);
  const bank=Math.min((d-width(x))/6,(pool(x,z)-1)*3);
  const bed=-2.2+(ground+2.2)*smooth((bank+.66)/1.66);
  const y=ground+(.92-ground)*pad;
  const wanted=bank<1 ? bed : y;
  h+=(wanted-h)*plain;
  // Interlocking shelves taper out at the foot and crest. The same
  // relief feeds the visible mesh and the collision slope.
  if(plain>0 && plain<1 && x< -90){
    const fold=Math.sin(x/17+z/21)+.51*Math.sin(x/7-z/14)+.32*Math.cos(z/6+x/9);
    const end=flank*(1-flank);
    const rim=north*northSlope*(1-northSlope)+shoulder*southSlope*(1-southSlope);
    h+=reach*(end+rim*flank)*(47*fold+21*Math.sin(z/9+x/32));
  }
  if(z>0 && z<140 && x> -860 && x< -560){
    const dx=x-feederX(z),d=Math.abs(dx);
    const span=dx<0?148+12*Math.sin(z/17):47+54*(1-smooth(z/58));
    const wing=smooth(z/12)*smooth((120-z)/13)*smooth((span-d)/(span-14));
    // Long inclined folds run diagonally across both drops, with a lower,
    // wider shoulder on the woodland side. Keep the channel below the water.
    const fold=14*Math.sin(dx/18+z/16)+7*Math.cos(dx/9-z/13);
    const rise=smooth((d-7)/20);
    const shelf=feederY(z)-7+rise*(19+fold+(dx>0?12:0));
    h+=(shelf-h)*wing;
    if(dx< -25){
      const foot=Math.hypot((dx+85)/77,(z-87)/52);
      h+=Math.max(0,48*smooth(1-foot)-h)*smooth((-dx-25)/32);
    }
  }
  // Keep the road deck intact between the two cuts.
  if(z> -22 && z<12 && Math.abs(x-falls.x)<54){
    const d=Math.abs(x-feederX(z));
    const bank=smooth((d-9)/11);
    const join=smooth((z-culvert.outlet+10)/8)*smooth((12-z)/10)*(1-smooth((d-22)/32));
    h+=(feederY(z)-3+bank*(17+4*Math.sin(x*.32+z*.13))-h)*join;
  }
  // Cut below the cave shell, including one grid cell of clearance for
  // the interpolated terrain. The chamber has its own floor and ceiling.
  if(z>78 && z<144 && Math.abs(x-grotto.x)<19){
    const cut=smooth((z-78)/10)*smooth((144-z)/14)*smooth((19-Math.abs(x-grotto.x))/9);
    h+=(-3-h)*cut;
  }
  return h;
}
export function deepWater(x,z){
  if(grottoPath(x,z))return false;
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
