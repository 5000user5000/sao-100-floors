// Floor 049 · Solar reliquary. ai_assisted: true · human_reviewed: false
// The caller supplies the room shell and batches the geometry in room space.
export function buildHall(T,part){
  const tau=Math.PI*2;
  const gold=0xffca61, brass=0xb8772c, iron=0x332d38, slate=0x555367;
  const cream=0xd3baa0, blue=0x16375b, jade=0x36b6bd;
  const shapes=[];
  const keep=g=>{shapes.push(g);return g;};
  const cylinder=n=>keep(new T.CylinderGeometry(1,1,1,n));
  const round=cylinder(64), drum=cylinder(12), pin=cylinder(8);
  const rock=keep(new T.DodecahedronGeometry(1));
  const crystal=keep(new T.CylinderGeometry(.68,1,1,5));
  const point=keep(new T.ConeGeometry(.68,1,5));
  const rot=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
  const disc=(col,r,y,h)=>part(col,0,y,0,r,h,r,null,round);
  // Three interlocking gear tracks surround a low, walkable stone dial.
  disc(slate,4.2,.01,.04);
  disc(brass,4.09,.029,.018);
  disc(iron,3.97,.036,.018);
  disc(0x756151,3.5,.041,.018);
  disc(gold,3.35,.046,.018);
  disc(0x283846,3.25,.052,.018);
  disc(brass,1.48,.063,.018);
  disc(iron,1.31,.071,.018);
  disc(gold,1.16,.08,.018);
  disc(0xbe7025,.96,.091,.016);
  disc(0xffdf77,.8,.1,.018);
  function spoke(a,r,y,w,h,d,col){
    part(col,Math.sin(a)*r,y,Math.cos(a)*r,w,h,d,rot(0,a,0));
  }
  for(let i=0;i<64;i++){
    const a=i*tau/64;
    spoke(a,3.74,.053,.132,.026,i%4?.24:.46,i%4?brass:gold);
    if(i%2)continue;
    spoke(a,1.39,.079,.124,.03,.34,brass);
    if(i%4)continue;
    const long=i%8===0,outer=long?3.11:2.53;
    // Slender tapering lozenges form the rays of the sun.
    for(let j=0;j<6;j++){
      const t=(j+.5)/6;
      spoke(a,1.52+(outer-1.52)*t,.075,.4*(1-t)+.04,.024,(outer-1.52)/6+.004,j<3?gold:brass);
    }
    if(!long)spoke(a,2.98,.076,.17,.027,.24,jade);
  }
  for(let i=0;i<4;i++){
    const a=tau*i/4;
    for(const sign of [-1,1]){
      const u=sign*.49;
      part(brass,Math.sin(a)*7.98+Math.cos(a)*u,.012,Math.cos(a)*7.98-Math.sin(a)*u,
        .073,.022,7.6,rot(0,a,0));
    }
    for(let j=0;j<4;j++)spoke(a,4.62+j*1.95,.025,.46,.034,.12,gold);
  }
  // Broken drums, exposed bronze dowels and short fluted pilasters.
  for(let i=0;i<4;i++){
    const x=i%2?8:-8,z=i<2?8:-8, count=[3,6,5,2][i];
    const angle=Math.atan2(-x,-z), sn=Math.sin(angle), cs=Math.cos(angle);
    const at=(col,u,y,v,w,h,d,q,g)=>part(col,x+u*cs+v*sn,y,z-u*sn+v*cs,w,h,d,q,g);
    const block=(col,u,y,v,w,h,d)=>at(col,u,y,v,w,h,d,rot(0,angle,0));
    const band=(r,y,h,col)=>at(col,0,y,0,r,h,r,null,drum);
    block(slate,0,.21,0,4.32,.42,4.32);
    block(cream,0,.52,0,3.82,.21,3.82);
    band(1.88,.78,.34,iron);
    band(1.73,.98,.11,gold);
    band(1.51,1.14,.28,brass);
    for(let j=0;j<count;j++){
      const y=1.78+j*.99;
      band(1.23,y,.97,j%2?0x9b8b84:0xb2a092);
      for(let k=0;k<12;k++){
        const a=tau*k/12;
        at(0x746962,1.21*Math.sin(a),y,1.21*Math.cos(a),.091,.92,.091,null,pin);
      }
    }
    const top=1.28+count*.99;
    if(count>4){
      band(1.38,top,.21,brass);
      band(1.59,top+.23,.28,cream);
      band(1.73,top+.45,.18,iron);
      band(1.75,top+.57,.081,gold);
      // Folded blue pennant, gold binding and a small sun seal facing the dial.
      block(brass,0,top-.15,1.55,2.72,.11,.15);
      for(let j=-5;j<=5;j++){
        const fold=1.55+.064*Math.cos(j*1.65), h=3.98-Math.abs(j)*.16;
        block(Math.abs(j)===5?gold:j%2?blue:0x204671,j*.18,top-.15-h*.5,fold,.194,h,.064);
        block(brass,j*.18,top-.15-h,fold,.19,.11,.081);
      }
      const face=rot(0,angle,0).multiply(rot(Math.PI/2,0,0));
      at(gold,0,top-1.51,1.69,.37,.065,.37,face,drum);
      for(let k=0;k<12;k++){
        const a=tau*k/12;
        at(gold,.55*Math.sin(a),top-1.51+.55*Math.cos(a),1.7,.066,.227,.05,rot(0,angle,-a));
      }
    }else{
      for(let j=0;j<7;j++){
        const a=tau*j/7;
        at(0x99877c,.76*Math.cos(a),top,.76*Math.sin(a),.62,.18+.21*Math.sin(a+1)**2,.5,rot(.1,a,.08),rock);
      }
      at(brass,0,top+.26,0,.21,.69,.21,null,pin);
    }
    for(const side of [-1,1]){
      const u=side*2.45,v=.68;
      at(0x474759,u,.29,v,.82,.58,.88,rot(.1,i,.3),rock);
      for(let j=0;j<6;j++){
        const a=j*2.4+i, h=.64+.87*Math.sin(a+2)**2,r=.13+.05*Math.cos(a);
        const q=rot(.31*Math.cos(a),a,.33*Math.sin(a)),axis=new T.Vector3(0,1,0).applyQuaternion(q);
        const px=x+(u+.45*Math.sin(a))*cs+v*sn,pz=z-(u+.45*Math.sin(a))*sn+v*cs;
        const facet=(col,d,len,g)=>part(col,px+axis.x*d,.45+axis.y*d,pz+axis.z*d,r,len,r,q,g);
        facet(j%2?jade:0x218ba4,h*.5,h,crystal);
        facet(0x98f8ed,h+r,2*r,point);
      }
    }
  }
  for(const shape of shapes)shape.dispose();
}
