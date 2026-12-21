// MIT · AI-assisted. Stable IDs, world metres, positive yaw around Y.
import {blocks,height} from './map.mjs';
export const floorY=215.52;
export const fixtures=[];
for(const side of [-1,1]){
 const add=(kind,name,n,x,z,w,d,tint)=>{
  const id=(side<0?'west':'east')+'-'+kind+'-'+n;
  const label=(side<0?'西':'東')+'側 · '+name+' '+String(n).padStart(2,'0');
  fixtures.push({id,label,kind,side,x:550+x*side,z:-1250+z,w,d,tint});
 };
 [10,-10,-51,-108,-177].forEach((z,i)=>add('tree','花台',i+1,12,z,3,3));
 for(let i=0;i<5;i++)add('lamp','街燈',i+1,8.95,-12-18*i,.5,.5);
 for(let i=0;i<18;i++)add('fruit','果攤',i+1,21,-18.5-13.6*Math.floor(i/3)+4*(i%3-1),1.35,2.8,
  [0xe97663,0xe5b148,0x9abb74][i%3]);
}
export const initial=f=>({x:f.x,y:height(f.x,f.z),z:f.z,yaw:0,scale:1});
export const unchanged=(f,p)=>p.x===f.x&&p.z===f.z&&p.y===height(f.x,f.z)&&!p.yaw&&p.scale===1;
export function footprint(f,p){
 const a=p.yaw*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
 return [(f.w*c+f.d*s)*p.scale/2,(f.d*c+f.w*s)*p.scale/2];
}
export function allowed(f,p,self,obstacles=blocks){
 if(![p.x,p.y,p.z,p.yaw,p.scale].every(Number.isFinite)||p.scale<.5||p.scale>1.5||Math.abs(p.yaw)>180)return false;
 const base=height(p.x,p.z);
 if(p.y<base||p.y>base+12)return false;
 const [w,d]=footprint(f,p);
 // Keep the centre promenade, spawn points and edges clear.
 if(Math.abs(p.x-550)-w<5||Math.abs(p.x-550)+w>46||p.z-d< -1443||p.z+d> -1231)return false;
 return !obstacles.some(b=>b!==self&&Math.abs(p.x-b[0])<w+b[2]&&Math.abs(p.z-b[1])<d+b[3]);
}
