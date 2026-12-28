// Floor 049 · highland practice court. ai_assisted: true · human_reviewed: false
// Local rectangles [centre x, centre z, full width, full depth]. The north
// wicket serves the approach trail, two side gaps connect back to the fields.
const rails=[[-22,-16,-4,-16],[4,-16,22,-16],[-22,16,22,16]];
const butts=[-14,-7,0,7,14], stakes=[-9,-4,1,6];
for(const x of [-22,22])rails.push([x,-16,x,7],[x,12,x,16]);
export const trainingObstacles=[
  ...rails.map(([x,z,u,v])=>[(x+u)/2,(z+v)/2,Math.abs(x-u)+.42,Math.abs(z-v)+.42]),
  ...butts.map(x=>[x,13,2.48,1.84]),
  ...stakes.map(z=>[-14,z,2.18,1.23]),
  ...[-4,4].map(x=>[x,-16,.92,.92]),
  ...[-18,18].map(x=>[x,15,.65,.65]),
  ...[12.4,19.6].flatMap(x=>[-8,4].map(z=>[x,z,.6,.6])),
  [17.8,-2,1.95,8.5],[13.8,-6,3,1],[13.8,2,3,1]
];

export function buildTraining(T,terrain,part,ground){
  const oak=0x9c6033, beam=0x532f21, soot=0x362c31, brass=0xe0a343;
  const red=0xa53420, canvas=0xffdf9b, teal=0x236765;
  const pole=new T.CylinderGeometry(1,1,1,10);
  const disk=new T.CylinderGeometry(1,1,1,48);
  const pin=new T.OctahedronGeometry(1);
  const rot=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
  const up=new T.Vector3(0,1,0);
  function rod(c,a,b,r){
    const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),h=v.length();
    part(c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,h,r,
      new T.Quaternion().setFromUnitVectors(up,v.normalize()),pole);
  }
  // Ochre sand, two chalk lines and an eight-point brass sun at the centre.
  for(const [j,[r,c]] of [[9.6,0x906440],[9.28,0xe2b168],[9.11,0xb8874e],
    [7.85,canvas],[7.68,0xc59558],[1.67,red],[1.53,canvas],[1.38,0xb9854a]].entries())
    part(c,0,.012+j*.012,0,r,.022,r,null,disk);
  for(let j=0;j<48;j++){
    const a=j*Math.PI/24;
    part(j%6?0x8b603b:red,8.48*Math.sin(a),.061,8.48*Math.cos(a),.15,.025,j%6?.35:1,rot(0,a,0));
    if(j%6===0)part(canvas,.74*Math.sin(a),.122,.74*Math.cos(a),.215,.018,.61,rot(0,a,0),pin);
  }
  part(brass,0,.128,0,.42,.035,.42,null,disk);
  for(const [x,z,u,v] of rails){
    const n=Math.ceil(Math.hypot(x-u,z-v)/3.3);
    for(let j=0;j<=n;j++){
      const a=x+(u-x)*j/n,b=z+(v-z)*j/n;
      if(Math.abs(a)===4&&b===-16 || Math.abs(a)===22&&Math.abs(b)===16&&x===u)continue;
      part(beam,a,.52,b,.29,1.56,.29);
      part(soot,a,1.23,b,.33,.15,.33);
      part(brass,a,1.33,b,.32,.055,.32);
    }
    for(const y of [.45,1])part(oak,(x+u)/2,y,(z+v)/2,Math.abs(x-u)+.17,.19,Math.abs(z-v)+.17);
  }
  // Low gate banners face the approach. Keep the sightline under the lintel.
  function flag(x,z,c){
    part(beam,x,2.48,z,.31,5.36,.31);
    part(brass,x,5.31,z,.29,.49,.29,null,pin);
    part(oak,x,4.77,z,2.37,.13,.15);
    part(c,x,3.37,z-.23,1.78,2.78,.073);
    for(const s of [-1,1]){
      part(brass,x+s*.819,3.37,z-.23,.058,2.81,.097);
      part(c,x+s*.51,1.97,z-.23,.65,.68,.035,null,pin);
    }
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      part(canvas,x+.47*Math.sin(a),3.35+.47*Math.cos(a),z-.282,.09,.205,.032,rot(0,0,-a),pin);
    }
    part(brass,x,3.35,z-.3,.29,.06,.29,rot(Math.PI/2,0,0),pole);
  }
  for(const s of [-1,1]){
    flag(s*4,-16,red);flag(s*18,15,teal);
    part(0x867565,s*4,.33,-16,.85,.81,.85);
    part(soot,s*4,.78,-16,.92,.13,.92);
  }
  // Layered straw rounds on splayed timber easels.
  for(const x of butts){
    for(const s of [-1,1])rod(beam,[x+.92*s,-.09,12.47],[x+.38*s,2.61,13],.097);
    rod(oak,[x,-.08,13.83],[x,2.51,13],.103);
    part(oak,x,.84,12.68,2.27,.18,.43);
    for(const [i,[r,c]] of [[1.13,beam],[1.06,0xcb9036],[.96,canvas],[.79,soot],
      [.65,canvas],[.48,red],[.28,brass],[.13,red]].entries())
      part(c,x,1.86,12.94-i*.022,r,.36,r,rot(Math.PI/2,0,0),disk);
    for(let j=0;j<3;j++){
      const d=.2*j-.23,y=1.94+.18*Math.sin(x+j);
      rod(beam,[x+d,y,12.66],[x+d-.16,y+.09,11.94],.018);
      part(red,x+d-.15,y+.09,11.99,.065,.021,.11,null,pin);
    }
  }
  for(const z of stakes){
    part(beam,-14,1.08,z,.26,2.48,.26,null,pole);
    part(0x756052,-14,.15,z,.56,.35,.56,null,pole);
    for(let j=0;j<8;j++)part(j%2?0xba8543:0xd19e55,-14,1.24+.103*j,z,.33,.104,.33,null,pole);
    for(const y of [.47,1.25,1.88,2.25])part(soot,-14,y,z,.35,.084,.35,null,pole);
    rod(oak,[-15,1.38,z],[-13,1.38,z],.088);
  }
  // Open-sided red tile shelter, benches and six blunted practice blades.
  for(const x of [12.4,19.6])for(const z of [-8,4]){
    part(beam,x,1.5,z,.36,3.52,.36);
    part(0x8b8170,x,.26,z,.58,.65,.58);
    part(brass,x,2.88,z,.415,.15,.415);
  }
  for(const s of [-1,1]){
    part(oak,16+s*3.6,3.15,-2,.39,.32,13.9);
    for(let j=0;j<8;j++)
      part(j%2?0xab4a26:0x98391f,16+s*(j+.5)*.58,4.88-j*.22,-2,.68,.28,14,rot(0,0,-s*.35));
    for(const z of [-8.88,4.88])rod(beam,[16,4.83,z],[16+s*4.7,3.04,z],.16);
  }
  part(soot,16,5.06,-2,.42,.32,14.35);
  for(const z of [-6,2]){
    part(oak,13.8,.53,z,2.98,.18,.84);
    for(const x of [12.68,14.92])part(beam,x,.23,z,.29,.54,.71);
  }
  for(const z of [-6,2])part(beam,18,.91,z,.19,1.97,.22);
  for(const y of [.35,1.47])part(oak,18,y,-2,.44,.18,8.38);
  for(let j=0;j<6;j++){
    const z=-5.3+j*1.32;
    part(j%2?0xddad67:0xc08048,17.72,1.02,z,.145,1.49,.22);
    part(brass,17.72,1.78,z,.24,.126,.77);
    part(soot,17.72,2.03,z,.158,.41,.158);
    part(brass,17.72,2.28,z,.14,.15,.14,null,pin);
  }
  pole.dispose();disk.dispose();pin.dispose();
}
