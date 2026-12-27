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
    // The slope directly under the exposed toe can be 30 m lower than
    // at the centre of the rock. Sink the entire skirt below the toe.
    let base=height(x,z);
    for(const [u,f] of outline) base=Math.min(base,height(x+half*u,z+front*f*depth));
    base-=near?9:18;
    const crown=[], split=.29+rand()*.27, rake=(rand()-.5)*.32;
    const shelf=.72+.18*rand();
    let prev,ledge;
    const courses=near
      ? [[0,1,.65],[split,.96,.94],[split+.025,shelf,.91],[.78,.79,1.04],[.92,.76,1.13],[1,.59,1.22]]
      : [[0,1,.72],[.69,.85,.91],[.94,.9,1.03],[1,.71,1.17]];
    for(const [index,[v,w,tone]] of courses.entries()){
      const seam=near && (index===1 || index===2);
      const row=outline.map(([u,f],j)=>{
        const t=seam?Math.min(.735,v+u*rake+.036*Math.sin(j+x)):v;
        const fracture=seam?.13*Math.sin(j*2+x):.06*Math.sin(v*7+j+x);
        return [
          x+u*half*w+t*skew+fracture*half,
          base+(top-base)*t+t*(u*half*dip+f*.51),
          z+front*depth*(f*w-t*.05+fracture*.52)
        ];
      });
      if(index===1) ledge=row;
      if(prev) for(let j=0;j<row.length-1;j++){
        const k=(j===0 || j===5) ? .64 : 1;
        const lip=near && index===2 && j>=1 && j<=4;
        face(prev[j],prev[j+1],row[j+1],row[j],lip&&rand()<.6?green:tint,tone*k*(.8+.36*rand()));
        // Narrow tapering seams cross the broad, exposed facets at an angle.
        if(near && index===3 && (j===2 || j===3)){
          const a=prev[j],b=row[j+1],c=row[j],f=front*.07;
          tri([a[0],a[1],a[2]+f],[b[0],b[1],b[2]+f],
            [a[0]*.95+c[0]*.05,a[1]*.95+c[1]*.05,a[2]*.95+c[2]*.05+f],0x353848,.83);
        }
      }
      prev=row;
    }
    const peak=[x+skew,top+.92,z];
    for(let j=0;j<prev.length;j++){
      const a=prev[j],b=prev[(j+1)%prev.length];
      tri(a,b,peak,green,.91+rand()*.23);
      if(j===1 || j===3) crown.push(a);
    }
    if(!near) return peak;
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

  function ridge(x,z,front,w,h,near){
    // Includes the canopy at a branch tip and the lateral shear of the rock.
    if(front>0 && x+w*1.65>=355 && x-w*1.65<=445) return;
    select(x,z);
    const depth=near?11:19;
    const top=height(x,z)+h;
    const count=near?3:2, peaks=[];
    for(let j=0;j<count;j++){
      const t=count===2?j-.5:j-1;
      const u=x+w*t*.7, f=z+front*(rand()-.5)*depth*.27;
      const y=top-h*(Math.abs(t)*.4+.35*rand());
      peaks.push(slab(u,f,front,w*(.45+rand()*.19),depth,y,near));
    }
    if(rand()<.78){
      for(const [u,y,f] of peaks){
        if(rand()<.28) continue;
        pine(u,Math.max(height(u,f),y)-.6,f,9+rand()*10,.34);
      }
    }
  }
  for(const {x,z,radius,h} of bluffs){
    ridge(x,z,1,radius,14+h*.85,true);
  }
  for(const front of [-1,1]){
    for(let x=0;x<length+55;x+=25+rand()*30){
      const w=18+rand()*17,h=36+rand()*53;
      const z=front>0?-125-rand()*28:365+rand()*29;
      ridge(x,z,front,w,h,false);
      if(front<0 && rand()<.75) ridge(x+11,337+rand()*8,front,14+rand()*7,h*.47,true);
    }
  }
  // The slope continues below the town, east of stone one. Stop where
  // the freight incline rises above the foot of the escarpment.
  for(let x=-385;x<0;x+=25+rand()*28){
    const z=367+rand()*35;
    ridge(x,z,-1,20+rand()*22,39+rand()*41,false);
  }
}
