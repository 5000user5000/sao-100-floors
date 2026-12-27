import {rng} from './hollow-layout.js';

// Evergreen cushions, flowering tips and ivy on the outward lip of the terraces.
// Sample the actual front edge so the curtains follow every bend in the wall.
export function buildFlora(T,group,band,edge,fogMats,levels,parcel,sample){
  const random=rng(491073), p=[], c=[], indices=[], tint=new T.Color();

  function vertex(x,y,z,light){
    p.push(x,y,z);
    c.push(tint.r*light,tint.g*light,tint.b*light);
    return p.length/3-1;
  }
  function cushion(x,y,z,r,h){
    const start=vertex(x,y+h,z,1.6);
    vertex(x,y-h,z,.33);
    const phase=random()*6.28;
    for(let i=0;i<5;i++){
      const a=phase+i*Math.PI*.4, s=r*(.88+.24*random());
      vertex(x+s*Math.cos(a),y+h*(random()-.4)*.47,z+.72*s*Math.sin(a),.69+.4*random());
      const j=start+2+i, n=start+2+(i+1)%5;
      indices.push(start,n,j,start+1,j,n);
    }
  }
  function trail(k,x,y,length){
    const bend=random()-.5;
    tint.setHex(random()<.5 ? 0x649332 : 0x819b33);
    for(let i=0;i<=5;i++){
      const t=i/5, dx=x+bend*t+.11*Math.sin(i*2);
      const z=edge(k,dx)-.34, w=(.32+.18*random())*(1-.86*t);
      const j=vertex(dx-w,y-length*t,z,.55+random()*.5);
      vertex(dx+w,y-length*t-.12,z-.09,1.16);
      if(i) indices.push(j-2,j-1,j,j,j-1,j+1);
      if(i===5) continue;
      const side=i%2?1:-1;
      const tip=vertex(dx+side*1.72*w,y-length*t-.39,z-.27,1.58);
      indices.push(j,j+1,tip);
    }
  }
  const foliage=[0x427334,0x688b29,0x96ab38,0x526e27];
  // Leave wide openings of bare masonry. A patch costs 80–113 triangles.
  const spacing=Math.max(1,(band.x1-band.x0)/980);
  for(let k=0;k<band.steps;k++){
    const y=levels[k];
    for(let x=band.x0+6+random()*50;x<band.x1-6;x+=spacing*(29+random()*53)){
      const scale=.68+random()*.69;
      const flowers=random()<.48;
      const petals=random()<.74 ? 0xfff3d8 : 0xff9e71;
      for(let i=-2;i<=2;i++){
        const dx=x+(i+random()*.36)*1.24*scale, z=edge(k,dx)+.08;
        const r=scale*(1.49-.24*Math.abs(i)+random()*.32);
        const h=r*(.42+.32*random());
        tint.setHex(foliage[Math.floor(random()*foliage.length)]);
        cushion(dx,y+.22,z,r,h);
        if(flowers && Math.abs(i)<2){
          tint.setHex(petals);
          for(let f=0;f<3;f++){
            const a=f*2.1+random(), s=.13+random()*.14;
            const px=dx+.34*r*Math.cos(a), pz=z+.25*r*Math.sin(a), py=y+.22+.8*h;
            const j=vertex(px-s,py,pz,1);
            vertex(px+s,py,pz,1);
            vertex(px,py+s,pz+s,1.42);
            vertex(px,py-s,pz-s,.84);
            indices.push(j,j+2,j+1,j,j+1,j+3);
          }
        }
      }
      const count=random()<.44?3:2;
      for(let i=0;i<count;i++) trail(k,x+1.3*(i-.8)+random()*.6,y+.27,scale*(1.2+random()*2.6));
    }
  }
  // Rock ribs emerge through several courses. The trees grow on their shoulders.
  const rockRand=rng(49023);
  // Broken shelves with a flatter, mossy crown over a dark fissured foot.
  function shelf(x,y,z,r,h){
    const sides=8, phase=rockRand()*.8, stone=tint.clone();
    let prev;
    for(const [lift,width,shade] of [[-1,1,.46],[-.27,.95,.8],[.08,.82,.98],[.18,.59,1.21],[.2,0,1.32]]){
      const start=p.length/3;
      if(lift>.1)tint.copy(stone).lerp(new T.Color(0x869539),.48);
      for(let l=0;l<sides;l++){
        const a=l*Math.PI*2/sides+phase, d=r*width*(.83+.29*rockRand());
        vertex(x+d*Math.cos(a),y+h*(lift+width*.13*rockRand()),z+.77*d*Math.sin(a),shade*(.76+.43*rockRand()));
        if(prev!==undefined){
          const m=(l+1)%sides;
          indices.push(prev+l,start+l,prev+m,prev+m,start+l,start+m);
        }
      }
      prev=start;
    }
  }
  for(let x=band.x0+42;x<band.x1-24;x+=87+rockRand()*61){
    for(let start=1+Math.floor(rockRand()*3);start<band.steps-1;start+=5+Math.floor(rockRand()*5)){
      const span=2+Math.floor(rockRand()*4), centre=x+rockRand()*38-19;
      for(let j=0;j<span && j+start<band.steps;j++){
        const k=j+start, y=levels[k];
        const w=9+10*Math.sin(Math.PI*(j+.5)/span);
        for(let n=-2;n<=2;n++){
          const dx=centre+(n+rockRand()*.45)*w*.46+3*j;
          const z=edge(k,dx), h=3+rockRand()*5;
          tint.setHex([0x796b63,0x8d8175,0x686172,0xa69483][Math.floor(rockRand()*4)]);
          shelf(dx,y,z+.7,w*.49,h+7);
          if(rockRand()<.18)continue;
          const size=1.25+rockRand()*1.95;
          for(let b=0;b<6;b++){
            const angle=b*2.4;
            tint.setHex(foliage[Math.floor(rockRand()*4)]);
            cushion(dx+size*Math.sin(angle),y+(h+7)*.17+size*(.74-b*.13),
              z+size*Math.cos(angle),size*(.72+rockRand()*.55),size*.85);
          }
        }
      }
    }
  }
  // Short hand-laid return walls divide the largest fields. Follow the
  // same curved grid as the crop, including the sloping ground by the rail.
  const masonry=rng(490104), grass=rng(490301);
  function verge(px,y,z,side){
    for(let i=0;i<3;i++){
      const dx=px+side*(.45+.76*grass()), dz=z+grass()-.5;
      const h=.32+.42*grass(), w=.12+.15*grass();
      tint.setHex(foliage[Math.floor(grass()*4)]);
      cushion(dx,y+.19,dz,w*1.7,h*.72);
      for(let j=0;j<3;j++){
        const n=vertex(dx-w*.38,y-.06,dz+.09*j,.46);
        vertex(dx+w*.38,y-.06,dz+.09*j,.52);
        vertex(dx+w*(2*grass()-1),y+h+.23*grass(),dz+.31*grass(),1.7);
        indices.push(n,n+1,n+2);
      }
      if(grass()<.24){
        tint.setHex(grass()<.72 ? 0xfff6d4 : 0xffb537);
        cushion(dx,y+h+.035,dz,.085,.063);
      }
    }
  }
  for(let k=0;k<9;k++){
    const lo=band.x0+6, hi=band.x1-6;
    for(let id=Math.ceil(parcel(k,lo));id<parcel(k,hi);id++){
      let a=lo, b=hi;
      for(let q=0;q<14;q++){
        const mid=(a+b)/2;
        if(parcel(k,mid)<id)a=mid;else b=mid;
      }
      const x=(a+b)/2;
      const count=Math.max(4,Math.ceil((sample(k,x,1)[2]-sample(k,x,0)[2])/1.2));
      for(let l=0;l<count;l++){
        const u=l/count, v=(l+.99)/count;
        const width=.48+.19*masonry(), h=.38+.15*masonry();
        if(k===0){
          const [px,y,z]=sample(k,x,(u+v)/2);
          for(const side of [-1,1])verge(px,y,z,side);
        }
        const start=p.length/3;
        tint.setHex([0x869635,0x889938,0x768235,0x819238][Math.floor(masonry()*4)]);
        for(const t of [u,v]){
          const [px,y,z]=sample(k,x,t);
          for(const side of [-1,1]){
            vertex(px+side*width,y-.42,z,.47);
            vertex(px+side*width*.95,y+h,z,.99);
          }
        }
        for(const [i,j,m,n] of [[0,1,4,5],[2,6,3,7],[1,3,5,7],[0,2,1,3],[4,5,6,7]])
          indices.push(start+i,start+j,start+m,start+m,start+j,start+n);
        if(masonry()<.26 || l===0){
          const [px,y,z]=sample(k,x,u);
          for(let j=0;j<4;j++){
            tint.setHex(foliage[Math.floor(masonry()*4)]);
            cushion(px+1.34*(masonry()-.5),y+.73,z+1.4*(masonry()-.5),.45+masonry()*.61,.46+.52*masonry());
          }
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const material=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide});
  material.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec3 ledge;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nledge=position;');
    sh.fragmentShader='varying vec3 ledge;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 cell=floor(ledge*vec3(4.,6.,4.));
      float mottling=fract(sin(dot(cell,vec3(21.3,45.6,13.8)))*7823.);
      diffuseColor.rgb*=.74+.64*mottling;
    `);
  };
  fogMats.push(material);
  const mesh=new T.Mesh(geo,material);
  mesh.name='Terrace wildflowers and trailing ivy';
  group.add(mesh);
}
