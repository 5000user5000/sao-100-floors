// Floor 049 · slate escarpments. ai_assisted: true · human_reviewed: false
// Grow each buttress from the existing hillside. Keep its toe behind the
// continuous slope collision line and leave the northern falls unobstructed.
export function buildCrags({select,mass,tri,pine,height,rand,length,bluffs}){
  const stone=[0x777c91,0x646e85,0x858494,0x71788a,0x686b80];
  const turf=[0x83993d,0x677f35,0x547545,0x93a649];
  const pick=a=>a[Math.floor(rand()*a.length)];
  const moss=[[0,.73,.48],[.46,1,.84],[.94,.7,1.1]];
  const face=(a,b,c,d,col,k)=>{
    tri(a,b,c,col,k);
    tri(a,c,d,col,k*(.91+.16*rand()));
  };
  // The narrow back edge runs into the slope. Folded faces hide the
  // junction between adjacent slabs, with a dark recess below each lip.
  function slab(x,z,front,half,depth,top,near){
    const tint=pick(stone), green=pick(turf);
    const skew=(rand()-.5)*half*.72, dip=(rand()-.5)*.85;
    const outline=[[-1,-.74],[-.94,.29+rand()*.32],[-.59,.72+rand()*.21],[rand()*.48-.26,1],
      [.68,.67+rand()*.24],[.97,.24+rand()*.31],[.88,-.81]];
    // Follow the slope under each corner. Bury the skirt, but keep the
    // visible face squat even where the ground falls away very rapidly.
    // Root each facet on rising terrain, even across a recessed gully.
    const flare=1.06+.19*Math.sin(x*.31)**2;
    const roots=outline.map(([u,f])=>{
      const px=x+half*u*flare;
      let pz=z+front*f*depth*flare;
      let y=height(px,pz);
      for(let k=0;k<18 && y<19;k++){
        pz-=front*6;
        y=height(px,pz);
      }
      return [pz,y];
    });
    const base=Math.max(Math.min(...roots.map(r=>r[1])),top-half*1.85);
    const crown=[], split=.29+rand()*.27, rake=(rand()-.5)*.32;
    const shelf=.73+.24*rand(), overhang=.88+rand()*.29;
    const apron=.66+.19*rand();
    let prev,ledge;
    const courses=near
      ? [[0,flare,.65],[split,1.04,.94],[split+.038,shelf,.91],[.81,overhang,1.04],[1,.81,1.13]]
      : [[0,flare,.72],[split,1.09,.85],[split+.04,shelf,.72],[apron,overhang,.96],[.92,overhang*.98,1.03],[1,.69,1.17]];
    for(const [index,[v,w,tone]] of courses.entries()){
      const seam=index===1 || index===2;
      const row=outline.map(([u,f],j)=>{
        const t=seam?Math.min(apron-.04,v+u*rake+.036*Math.sin(j+x)):v;
        const fracture=index===0?0:seam?.13*Math.sin(j*2+x):.06*Math.sin(v*7+j+x);
        const py=index===0?Math.min(base,roots[j][1])-12:base+(top-base)*t+t*(u*half*dip+f*.51);
        const pz=z+front*depth*(f*w-t*.05+fracture*.52);
        const exposed=Math.max(0,Math.min(1,(py-17)/32));
        return [
          x+u*half*w+t*skew+fracture*half,
          py,
          roots[j][0]+(pz-roots[j][0])*exposed
        ];
      });
      if(index===1) ledge=row;
      if(prev) for(let j=0;j<row.length-1;j++){
        const k=(j===0 || j===5) ? .64 : 1;
        const lip=index===2 && j>=1 && j<=4;
        face(prev[j],prev[j+1],row[j+1],row[j],lip&&Math.sin(x+j*1.7)>.61?green:tint,tone*k*(.8+.36*rand()));
        // Narrow tapering seams cross the broad, exposed facets at an angle.
        if(near && index===3 && (j===2 || j===3)){
          const a=prev[j],b=row[j+1],c=row[j],f=front*.07;
          tri([a[0],a[1],a[2]+f],[b[0],b[1],b[2]+f],
            [a[0]*.95+c[0]*.05,a[1]*.95+c[1]*.05,a[2]*.95+c[2]*.05+f],0x353848,.83);
        }
      }
      prev=row;
    }
    const broken=front>0 && x<320 && !near;
    const peak=[x+skew,top+(broken?half*.44:.92),z];
    for(let j=0;j<prev.length;j++){
      const a=prev[j],b=prev[(j+1)%prev.length];
      tri(a,b,peak,Math.sin(x*.12+j*.49)>.68 && dip<.08?green:tint,.91+rand()*.23);
      if(j===1 || j===3) crown.push(a);
    }
    if(!near){
      // Sparse shrubs rooted in the exposed bench between two rock courses.
      if(Math.sin(x*1.31+z)>.34){
        const [u,y,f]=ledge[3];
        mass(u,y-.58,f-front*1.55,2.8,2.6,1.92,moss,0x384f24,0x718239,6);
        mass(u+1.94,y-.44,f-front*1.85,1.64,1.73,1.23,moss,0x54622c,0x899444,5);
      }
      return peak;
    }
    const [lx,ly,lz]=ledge[3];
    if(rand()<.74){
      // Shrubs grow across the ledge with a darker understorey.
      const bush=[[0,.68,.64],[.42,1,.89],[1,.58,1.18]];
      for(let k=-1;k<=1;k++){
        const r=(k===0?1.75:.97)+rand()*.5;
        mass(lx+k*1.44,ly-.62+k*rake*half,lz-front*.43,r,r*1.16,r*.76,bush,
          k===0?0x527239:0x728640,pick(turf),5);
      }
      for(let j=0;j<4;j++){
        const size=.4+rand()*.32, count=4+Math.floor(rand()*7);
        for(let k=0;k<count;k++){
          const u=lx+(j-1.5)*.73+Math.sin(.78*k+j)*.26, y=ly-k*.59;
          const b=lz+front*(.82+k*.11),w=size*(1-.7*k/count);
          tri([u-w,y+.22,b],[u+w,y+.17,b],[u+.13,y-.93,b+front*.2],pick(turf),1.22);
        }
      }
    }
    // Trail small leaves down one of the leading joints. The topmost
    // cluster intersects the rim, with progressively narrower offshoots.
    const [cx,cy,cz]=pick(crown);
    mass(cx,cy-.46,cz,half*.32,1.36,depth*.27,moss,0x506b37,green,6);
    for(let j=0;j<3;j++){
      const count=2+Math.floor(5*rand());
      const dx=half*.13*(j-1);
      for(let k=0;k<count;k++){
        const u=cx+dx+.19*Math.sin(k*1.6+j),v=cy-k*.58;
        const f=cz+front*(depth*.12+.16*k),w=.46-k*.042;
        tri([u-w,v,f],[u+w,v+.1,f],[u+.15,v-.97,f+front*.21],pick(turf),1.06);
      }
    }
    return peak;
  }

  // Project a staggered group of blocks from a common shelf. A broad,
  // pitched shoulder carries shorter fragments above and below its lip.
  function shelfGroup(x,z,front,span,reach,rise,near){
    const rake=(rand()-.5)*.56;
    const n=near?2:3+Math.floor(rand()*3);
    const anchor=height(x,z);
    const direction=rand()<.5?-1:1;
    for(let i=0;i<n;i++){
      const offset=i===0?0:direction*(i%2?1:-1)*(.38+rand()*.7);
      const u=x+offset*span;
      const half=span*(i===0?1:.31+rand()*.46);
      const depth=reach*(i===0?1:.46+rand()*.61);
      const f=z+front*(i===0?0:reach*(rand()*1.35-.54));
      if(front>0 && u+half*1.6>351 && u-half*1.6<449)continue;
      const ground=height(u,f);
      const crown=anchor+rise*(i===0?1:rand()*1.42-.37)+offset*span*rake;
      const top=Math.min(ground+half*1.36,Math.max(ground+half*.14,crown));
      select(u,f);
      const [px,py,pz]=slab(u,f,front,half,depth,top,near);
      if(i!==0 && rand()<.16 && py>height(px,pz))
        pine(px,py-.8,pz,6+rand()*9,.34);
    }
  }

  // Local bluffs become overlapping aprons instead of a post at every
  // sample. Retain their original clearance from the north road.
  for(let i=0;i<bluffs.length;i+=2+Math.floor(rand()*3)){
    const {x,z,radius}=bluffs[i];
    shelfGroup(x,z,1,radius*(1.65+rand()),9+rand()*5,7+rand()*13,true);
  }
  for(const front of [-1,1]){
    for(let x=front>0?45:-348;x<length+35;){
      const span=32+rand()*47;
      // Pick a height on the actual hillside, leaving stretches of bare
      // wall between the low headlands and high, recessed shelves.
      const level=58+rand()*172;
      let z=front>0?-94:162;
      while(Math.abs(z)<510 && height(x,z)<level)z-=front*8;
      const depth=Math.min(22+rand()*29,front>0?(-z-78)*.53:(z-122)*.53);
      shelfGroup(x,z,front,span,depth,span*(.29+rand()*.57),false);
      if(rand()<.76){
        const dz=front*(depth*.9+rand()*19);
        shelfGroup(x+(rand()-.5)*span,z+dz,front,span*.81,depth*.68,span*.44,false);
      }
      x+=span*(1.09+rand()*1.34);
    }
  }
}
