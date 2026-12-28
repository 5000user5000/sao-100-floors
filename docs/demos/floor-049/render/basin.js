// Floor 049 spring basin. Coordinates are shared by the mesh, the water,
// paths and the foot controller. ai_assisted: true · human_reviewed: false
export const lake={kind:'lake',x:-568,z:-512,base:480};
// x decreases eastward. Approach from the lake's southeast shore.
export const cave={kind:'cave',x:lake.x-40,z:lake.z+110};
export const labyrinth={x:cave.x,z:lake.z+44,y:lake.base-16};
const lobe=a=>1+.069*Math.sin(3*a+.34)+.044*Math.cos(5*a-.8)+.031*Math.sin(7*a);
export function shore(a,r=1){
  const scale=lobe(a)*r;
  return [lake.x+100*scale*Math.cos(a),lake.z+74*scale*Math.sin(a)];
}
export function lakeRadius(x,z){
  const u=(x-lake.x)/100,v=(z-lake.z)/74;
  return Math.hypot(u,v)/lobe(Math.atan2(v,u));
}
function smooth(a,b,v){
  const t=Math.min(1,Math.max(0,(v-a)/(b-a)));
  return t*t*(3-2*t);
}
export function basinHeight(x,z,h){
  const u=x-lake.x,v=z-lake.z;
  if(Math.abs(u)>185 || v< -145 || v>192)return h;
  h-=lake.base;
  const d=lakeRadius(x,z);
  const shoreY=d<1 ? 4*smooth(.72,1.05,d)/smooth(.72,1.05,1) : 4+2*smooth(.98,1.18,d);
  const pad=1-smooth(6,16,Math.abs(u+20));
  const slope=1-smooth(-82,-70,v);
  const carve=(1-smooth(1.22,1.55,d))*smooth(-136,-101,v);
  h+=(shoreY-h)*carve;
  h+=(6-h)*pad*slope*smooth(-108,-91,v);
  const shelf=(1-smooth(27,48,Math.abs(x-cave.x)))*smooth(75,94,v)*(1-smooth(130,156,v));
  h+=(6-h)*shelf;
  // Carry the rock behind the rear wall up into the existing cliff.
  const buttress=(1-smooth(24,39,Math.abs(x-cave.x)))*smooth(127,155,v)*(1-smooth(161,192,v));
  return lake.base+h+buttress*Math.max(0,34-h);
}
export const onJetty=(x,z)=>Math.abs(x-lake.x+20)<=1.72 && z>=lake.z-83 && z<=lake.z-49.2;
export function basinBlock(x,z){
  if(Math.abs(x-lake.x)>140 || Math.abs(z-lake.z)>180)return false;
  if(onJetty(x,z))return false;
  if(lakeRadius(x,z)<1.025)return true;
  const u=Math.abs(x-cave.x),v=z-cave.z;
  return v>=-3 && v<=66 && u<26 && (u>4.7 || v>14);
}
