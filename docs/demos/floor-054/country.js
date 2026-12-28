// MIT · ai_assisted: true · human_reviewed: true
// East, elevation, south (metres). Keep the data table aligned with map.yaml.
export const radius=2350;
export const places={
 landing:[-1440,0,1030,'落肩階','Landing'],
 hall:[-830,8,520,'月桂城','Laurel City'],
 pegs:[-150,22,-120,'掛燈亭','Lanterns'],
 lake:[30,-12,420,'星降湖','Starfall Lake'],
 fields:[500,51,-530,'雲崖花徑','Cloud Ridge'],
 shed:[1010,33,300,'湖畔花庭','Rosebank'],
 tower:[1170,64,-1280,'王冠迴廊','Crown Gallery'],
 press:[1170,286,-1280,'王街盡頭','Kingsway']
};
const {hypot,sin,cos,PI,abs,min,max}=Math;
export const clamp=(a,l,h)=>max(l,min(h,a));
const roads=[
 ['hall','lake',-43],['landing','hall',-60],['lake','pegs',-56],
 ['hall','pegs',-91],['pegs','fields',84],['fields','shed',-86],
 ['fields','tower',86],['tower','press',0],['pegs','tower',-154]
];
function path(a,b,bow){
 const [x,y,z]=places[a],[u,v,w]=places[b],dx=u-x,dz=w-z,len=hypot(dx,dz);
 const n=len?Math.ceil(len/4):520, ps=[], spiral=a==='tower';
 let length=0;
 for(let i=0;i<=n;i++){
  const s=i/n,t=i===0||i===n?0:sin(PI*s);
  // Peel the shortcut away before the first pair of gateposts.
  const h=a==='pegs'&&b==='tower'
   ?bow*t-95*sin(3*PI*s)*Math.exp(-5*t*t)
   :bow*t*t*(.75+.24*cos(PI*3*s));
  let px=x+dx*s,pz=z+dz*s,py=y+(v-y)*s;
  if(spiral){
   // The apron and landing share a centre. Ramp to a two-turn helical stair.
   const ramp=u=>u<-.025?0:u>.025?u:(u+.025)**2/.1;
   const f=(ramp(s-.07)-ramp(s-.93))/.86;
   const edge=min(s,1-s),r=56*(edge-ramp(edge-.07))/.07;
   px+=r*cos(4*PI*f);pz-=r*sin(4*PI*f);py=y+(v-y)*f;
  }else{
   px-=h*dz/len;pz+=h*dx/len;py+=t*t*(4+5*cos(PI*4*s));
   const edge=(s<.5?y:v),b=clamp((min(s,1-s)*len-14)/27,0,1);
   py=edge+(py-edge)*b*b*(3-2*b);
  }
  if(i){const q=ps[i-1];length+=hypot(px-q.x,py-q.y,pz-q.z)}
  ps.push({x:px,y:py,z:pz,d:length});
 }
 for(let i=0;i<=n;i++){
  const before=ps[max(i-1,0)],after=ps[min(i+1,n)];
  const yaw=Math.atan2(after.x-before.x,after.z-before.z);
  ps[i].yaw=yaw;
 }
 return {a,b,ps,length,spiral};
}
export const links=roads.map(row=>path(...row));
export function pose(path,d,offset=0){
 const ps=path.ps;
 d=clamp(d,0,path.length);
 let a=0,b=ps.length-1;
 while(b>a+1){const m=(a+b)>>1;if(ps[m].d<=d)a=m;else b=m}
 const l=ps[a],r=ps[b],f=(d-l.d)/(r.d-l.d);
 const yaw=l.yaw+Math.atan2(sin(r.yaw-l.yaw),cos(r.yaw-l.yaw))*f;
 return {x:l.x+(r.x-l.x)*f+cos(yaw)*offset,y:l.y+(r.y-l.y)*f,
  z:l.z+(r.z-l.z)*f-sin(yaw)*offset,yaw};
}
export function canWalk(id,j){
 if(!links[id])return false;
 if(id===6)return j.has('sample');
 if(id===7)return j.has('sample')&&((j.world.lift&&j.world.brake)||j.has('cleared'));
 if(id===8)return j.has('sample')&&j.has('shared');
 return true;
}
export function here(g,legOnly){
 if(g.zone==='lake')return 'lake';
 if(legOnly)return 'hall';
 if(g.zone==='tower')return 'tower';
 if(g.zone==='boss')return 'press';
 return g.zone==='outside'?(g.p.z < -56?'tower':g.p.z < -21?'fields':g.p.z < -11?'pegs':'hall'):'hall';
}
export function door(key,j){
 if(key==='tower')return j.has('sample')?['tower','entry']:null;
 if(key==='press')return j.has('cleared')?['boss','clear']:canWalk(7,j)?['tower','door']:null;
 return {hall:['outside','home'],pegs:['outside','north'],fields:['outside','rail'],
  lake:['lake','pier']}[key]??null;
}
export function exits(place,j,legOnly=false){
 return links.map((road,id)=>({id,forward:place===road.a,key:place===road.a?road.b:road.a,
   open:canWalk(id,j)})).filter(q=>(q.id===0||!legOnly)&&[links[q.id].a,links[q.id].b].includes(place));
}
export function travel(id,forward){
 const road=links[id];
 return {id,d:forward?0:road.length,offset:0,sign:forward?1:-1};
}
export function advance(state,along,across=0){
 const road=links[state.id];
 state.d=clamp(state.d+along,0,road.length);
 // Collision with the stone curb occurs before any post or bridge edge.
 const w=road.spiral?2.48:3.47;
 state.offset=clamp(state.offset+across,-w,w);
 return pose(road,state.d,state.offset);
}
export function endpoint(state,margin=3){
 const r=links[state.id];
 return state.d<=margin?r.a:state.d>=r.length-margin?r.b:null;
}
export function loadTrail(record,home,j,leg){
 const road=links[record?.id];
 if(!road||!Number.isInteger(record.id)||record.home!==home||!canWalk(record.id,j)||leg&&record.id!==0||
 !Number.isFinite(record.d)||!Number.isFinite(record.offset)||record.d<0||record.d>road.length||
 ![1,-1].includes(record.sign)||abs(record.offset)>(road.spiral?2.48:3.47))return null;
 return {id:record.id,d:record.d,offset:record.offset,sign:record.sign};
}
