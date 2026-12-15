// MIT · AI-assisted · metres, Y up. Rectangles are [cx, cz, width, depth].
export const eye = 1.58, radius = .31, walk = 1.65, run = 3.9;
export const decks = [[0,3,6,30],[0,2,20,6],[0,-15,14,10],[0,19,16,6]];
export const streets = [[-12,-.5,4,33],[12,-.5,4,33]];
export const stairs = [[-8.5,-15,3,3],[8.5,-15,3,3]];
export const gates = [[-9,2,'花槽村支渠'],[9,2,'研磨工坊'],[0,-12.5,'市場總閘']];
export const columns = Array.from({length:12},(_,i)=>{
  const a=(i+.5)*Math.PI/6;
  return [6*Math.sin(a),6*Math.cos(a)-15,a];
});
export const rise = 1.2, steps = 8;
export function height(x,z){
  const u=Math.abs(x);
  if(u>=10)return rise*Math.min(1,Math.max(0,(-z-2)/10));
  if(u>7 && Math.abs(z+15)<=1.5)return rise*(u-7)/3;
  return 0;
}
const floors=[...decks,...streets,...stairs];
const walls=[...gates.map(([x,z])=>[x,z,.87,.87])];
const round=[[0,-15,.88],...columns.map(([x,z])=>[x,z,.34])];
export function obstacle(x,z,w,d){walls.push([x,z,w,d])}
function onDeck(x,z){
  return floors.some(([a,b,w,d])=>Math.abs(x-a)<=w/2 && Math.abs(z-b)<=d/2);
}
// Test a circular footprint against the union, so adjoining decks have no seams.
const ring=Array.from({length:16},(_,i)=>[radius*Math.cos(i*Math.PI/8),radius*Math.sin(i*Math.PI/8)]);
export function canStand(x,z){
  return ring.every(([a,b])=>onDeck(x+a,z+b))
    && !round.some(([a,b,r])=>(x-a)**2+(z-b)**2<(radius+r)**2)
    && !walls.some(([a,b,w,d])=>Math.max(0,Math.abs(x-a)-w/2)**2+
       Math.max(0,Math.abs(z-b)-d/2)**2<radius**2);
}
export function move(p,dx,dz){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.09));
  for(let i=0;i<n;i++){
    if(canStand(p.x+dx/n,p.z))p.x+=dx/n;
    if(canStand(p.x,p.z+dz/n))p.z+=dz/n;
  }
  p.y=eye+height(p.x,p.z);
}
