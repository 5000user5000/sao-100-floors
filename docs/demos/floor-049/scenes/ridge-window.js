// Street-facing joinery and window gardens for the market neighbourhood.
// Local +Z always faces out. Low details stay within the 30 cm lot margin.
import {rng} from './hollow-layout.js';

const oak='#80502d', walnut='#41291e', gold='#d69a4a', iron='#3d3430';
const leaves=['#345c24','#6d8a29','#9cae3b','#527736'];
const blooms=['#fff7df','#ffecac','#ef9369','#fff9e9'];

export function buildWindowTrim(s,g,b,Y,warm,sink){
  const cx=(b.x0+b.x1)/2, w=b.x1-b.x0, sign=b.door==='s'?1:-1;
  const face=sign===1?b.z1:b.z0, upper=b.h>5.8;
  // Replay only the original layout rolls. All garden choices are independent.
  const layout=rng(b.seed);
  for(let i=0;i<4;i++) layout(); // plaster, pitch, tiles, cloth
  const shop=layout()<.68, side=layout()<.5?-1:1, display=side*w*.254;
  const random=rng(b.seed^0x4919);
  const p=(x,y,z)=>[cx+x,Y+y,face+sign*z];
  const box=(c,x,y,z,dx,dy,dz,a=0)=>s.box(c,...p(x,y,z),dx,dy,dz,0,0,a);
  const quad=(c,a,b,c1,d)=>sink.quad(a,b,c1,d,{hex:c});
  sink.at(cx,(b.z0+b.z1)/2);

  // Two facets meet on a raised central vein.
  function leaf(x,y,z,dx,dy){
    const a=p(x,y,z), tip=p(x+dx,y+dy,z+.019);
    const mid=p(x+dx*.48,y+dy*.48,z+.047);
    for(const k of [-1,1]){
      const edge=p(x+dx*.49+k*dy*.33,y+dy*.49-k*dx*.33,z+.014);
      const col=leaves[(k===1?2:0)+Math.floor(random()*2)];
      quad(col,a,edge,tip,mid);
    }
  }
  function flower(x,y,z,size){
    const shade=blooms[Math.floor(random()*blooms.length)];
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4, u=Math.sin(a)*size, v=Math.cos(a)*size;
      quad(shade,p(x,y,z),p(x+u*.62-v*.46,y+v*.62+u*.46,z+.004),
        p(x+u,y+v,z+.012),p(x+u*.62+v*.46,y+v*.62-u*.46,z+.006));
    }
    box('#eda932',x,y,z+.012,size*.57,size*.57,.018,.7);
  }

  function window(x,y,garden){
    const top=y+.77, sill=y-.8;
    box(oak,x,top,.109,1.75,.125,.23);
    box(walnut,x,top+.084,.133,1.86,.056,.25);
    box(gold,x,top-.034,.228,1.58,.022,.018);
    for(const d of [-1,1]){
      box(walnut,x+d*.708,y,.13,.092,1.45,.104);
      box(oak,x+d*.22,y,.149,.056,1.31,.047);
      // Slatted shutters with iron straps and brass hinge pins.
      const u=x+d*.94;
      box(walnut,u+d*.164,y,.081,.036,1.455,.085);
      box(oak,u,y,.079,.024,1.4,.035);
      for(const dy of [-.47,.47]){
        box(iron,u,y+dy,.115,.353,.073,.048);
        box(gold,u-d*.104,y+dy,.147,.041,.041,.021,.785);
      }
      box(oak,x+d*.637,sill-.161,.109,.095,.255,.166);
    }
    box(walnut,x,y+.11,.159,1.36,.064,.055);
    if(!garden) return;
    // The planter encloses the existing sill and its shallow flower cards.
    box(oak,x,sill-.016,.245,1.8,.248,.061);
    for(const dy of [-.119,.095]) box(walnut,x,sill+dy,.277,1.85,.045,.036);
    for(const dx of [-.76,0,.76]) box(gold,x+dx,sill-.011,.28,.044,.174,.024);
    for(let i=0;i<10;i++){
      const u=x+(i-4.5)*.168, h=sill+.11+random()*.045;
      leaf(u,h,.215,-.13,.1+random()*.142);
      leaf(u,h,.222,.115,.133+random()*.12);
      leaf(u,h,.237,.08*(i%2?1:-1),-.11-random()*.092);
      if(i%2===0 || i===9) flower(u,h+.099+random()*.067,.267,.075+random()*.025);
    }
  }

  window(-display,1.72,true);
  if(!shop) window(display,1.72,false);
  if(upper){
    window(-display,(b.h+3.12)/2,true);
    window(display,(b.h+3.12)/2,true);
  }

  // Recessed entrance with a glazed diamond, iron straps and a brass latch.
  box(walnut,0,2.383,.144,1.94,.16,.15);
  box(oak,0,2.498,.136,2.16,.098,.23);
  for(const d of [-1,1]){
    box(oak,d*.827,1.24,.133,.107,2.17,.115);
    for(const h of [.29,2.21]) box(walnut,d*.83,h,.143,.158,.148,.169);
  }
  for(const h of [.55,1.95]){
    box(iron,-.49,h,.143,.55,.091,.039);
    for(const dx of [-.68,-.28]) box(gold,dx,h,.17,.044,.044,.016,.785);
  }
  box(walnut,0,1.48,.142,.508,.508,.068,Math.PI/4);
  g.box(warm,...p(0,1.48,.182),.411,.411,.031,0,0,Math.PI/4);
  for(const d of [-1,1]) box(oak,0,1.48,.204,.029,.408,.026,d*.785);
  box(iron,.53,1.15,.207,.121,.243,.03);
  box(gold,.53,1.15,.237,.087,.087,.079,.785);

  // A backed planter on the blind corner, below the climbing foliage.
  const corner=-side*(w/2-.41);
  box('#994e34',corner,.311,.135,.622,.513,.253);
  box('#783923',corner,.069,.148,.545,.11,.258);
  box('#c27846',corner,.561,.143,.707,.111,.281);
  for(let i=0;i<8;i++){
    const u=corner+(random()-.5)*.47, h=.666+random()*.231;
    leaf(u,.596,.155,.168*(i%2?1:-1),h-.43);
    leaf(u,.596,.213,.105*(i%2?-1:1),h-.50);
    if(i%2) flower(u,h,.259,.086);
  }
}
