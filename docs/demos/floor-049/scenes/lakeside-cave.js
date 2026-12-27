// Floor 049 · lakeside cave. ai_assisted: true · human_reviewed: false
// All vertices are local to the cave site. The landmark batch owns the mesh.
export function buildCave(T,terrain,part,ground){
  let seed=491140;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const rotation=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
  const stone=new T.DodecahedronGeometry(1), leaf=new T.IcosahedronGeometry(1);
  const prism=new T.CylinderGeometry(.67,1,1,6), point=new T.ConeGeometry(.67,1,6);
  const shale=[0x565465,0x696472,0x787580,0x4c4e60,0x565366];
  const moss=[0x728d35,0x496630,0x819e42,0x34532e];

  // Shared sections form a continuous outer ridge, arch and dark inner vault.
  // A low, straight spring line leaves the walking corridor completely clear.
  const section=(z,w,h,base,rough)=>{
    const ring=[[-w,base,z],[-w,h*.35,z]];
    for(let i=0;i<=12;i++){
      const a=Math.PI*i/12;
      const u=-Math.cos(a)*(w+random()*rough);
      ring.push([u,h*(.54+.46*Math.sin(a))+rough*random(),z+random()*.56]);
    }
    ring.push([w,h*.35,z],[w,base,z]);
    return ring;
  };
  const seam=new T.BufferGeometry();
  const face=new T.Float32BufferAttribute(new Float32Array(18),3);
  seam.setAttribute('position',face);
  function join(a,b,palette){
    for(let i=0;i<a.length-1;i++){
      face.array.set([...a[i],...a[i+1],...b[i],...b[i],...a[i+1],...b[i+1]]);
      part(palette[Math.floor(random()*palette.length)],0,0,0,1,1,1,null,seam);
    }
  }
  const mouth=section(0,6.6,10,-3,.6);
  let ring=mouth;
  for(let i=1;i<6;i++){
    const next=section(i*3.35,6.5+random()*.8,8.7+random()*1.5,-3,.56);
    join(ring,next,i===1?[0x373649,0x333544]:[0x202133,0x171a2a,0x282435]);
    ring=next;
  }
  part(0x181727,0,5,18,18,18,3.4);
  ring=mouth;
  for(const [z,w,h] of [[-1,10,14],[1,18,18],[6,23,22],[14,25,26],[23,24,24],[31,22,18],[36,18,12]]){
    const next=section(z,w,h,-6,1);
    join(ring,next,shale);
    ring=next;
  }
  part(0x474960,0,4,34,36,19,4);

  // Broken horizontal beds, turf shelves and curtains of hanging leaves.
  for(const side of [-1,1]){
    for(let row=0;row<5;row++){
      const x=side*(9.9+row*3.04),z=.2+row*1.32;
      const layers=4+(row%3);
      for(let j=0;j<layers;j++){
        const y=ground(x,z)*.4+2.44*j;
        const w=3.7+random()*1.22;
        part(shale[(row+j)%5],x,y,z,w,2.12,3.6,rotation(.05,-.15*side,.09*side),stone);
        if(j===layers-1 || random()<.35){
          for(let n=0;n<6;n++){
            const dx=x+side*(n-2.5)*.88;
            part(moss[n%4],dx,y+1.3,z-1.8,1.25,.49+random()*.53,1.32,rotation(.1,n,0),leaf);
          }
          for(let n=0;n<8;n++){
            const dx=x+(random()-.5)*3.5;
            const count=2+Math.floor(random()*8);
            for(let l=0;l<count;l++)
              part(moss[l%4],dx+.12*Math.sin(l),y+1.21-l*.36,z-3.23,.26,.35,.27,null,leaf);
          }
        }
      }
    }
    for(let i=0;i<17;i++){
      const x=side*(.6+i*.64),z=-.95+random()*.38;
      const y=14-4.9*(x/10)**2;
      part(moss[i%4],x,y,z,1.29,.67+random()*.59,1.17,null,leaf);
    }
  }

  // Warm amber veins on the walls and a cool crystal cluster in the recess.
  function cluster(x,y,z,count,scale,cool){
    part(cool?0x254763:0x754533,x,y,z,1.12*scale,.64*scale,.94*scale,null,stone);
    for(let j=0;j<count;j++){
      const dx=x+.58*scale*Math.sin(j*3.71),dz=z+.48*scale*Math.cos(j*2.3);
      const size=scale*(.14+.13*random()),h=scale*(.66+1.48*random());
      const q=rotation(.27*Math.cos(j),j*.73,.34*Math.sin(j));
      const dir=new T.Vector3(0,1,0).applyQuaternion(q);
      function facet(col,d,len,geo){
        part(col,dx+d*dir.x,y+d*dir.y,dz+d*dir.z,size,len,size,q,geo);
      }
      facet(cool?0x2594b7:0xe37d21,h*.5,h,prism);
      facet(cool?0x99ffff:0xffe898,h+size,size*2,point);
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const z=i*3.3+.48, x=side*6.46;
      part(0x393142,x,.72,z,1.34,1.5,1.52,rotation(.1,i,.06),stone);
      cluster(x,1.49,z,8,.85,i%2===1);
    }
    for(let i=0;i<9;i++){
      const z=2+i*1.57;
      part(0x373240,side*(2+2.6*random()),8.48,z,.66,2+random()*2,.71,rotation(Math.PI,0,0),point);
    }
  }
  cluster(.4,.48,16.55,12,1.95,true);
  for(const g of [stone,leaf,prism,point,seam])g.dispose();
}
