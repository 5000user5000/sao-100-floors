import * as T from 'three';
import {gate,fork,extent,meadowY,mill,pond,lakes,mirror,bell,beacon,piers,spires,trails,pillars040,clamp} from './routes.mjs';

const radius=134, span=fork-gate;

// Keep the hill surface, path paint, radar and player height on one coordinate grid.
function grassland(root,rand){
  const canvas=document.createElement('canvas');
  const unit=6,w=canvas.width=2*radius*unit,h=canvas.height=span*unit;
  const c=canvas.getContext('2d');
  c.fillStyle='#89ac53';c.fillRect(0,0,w,h);
  for(let i=0;i<810;i++){
    const x=rand()*w,y=rand()*h,r=rand()*98+16;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,i%2?'#d7bf5866':'#19604488');g.addColorStop(1,'#84a64600');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  for(const [x,s,size,tint] of [[bell.x,bell.s,57,'#e7a239'],[0,383,72,'#c17b51'],[60,256,37,'#e3cf96']]){
    const u=(x+radius)*unit,v=(fork-s)*unit,r=size*unit;
    const g=c.createRadialGradient(u,v,r*.27,u,v,r);
    g.addColorStop(0,tint);g.addColorStop(1,tint+'00');
    c.fillStyle=g;c.fillRect(u-r,v-r,2*r,2*r);
  }
  c.lineCap=c.lineJoin='round';
  for(const [i,path] of trails.entries()){
    c.beginPath();
    for(const [x,s] of path)c.lineTo((x+radius)*unit,(fork-s)*unit);
    for(const [width,color] of [[55,'#95804f44'],[48,'#9d8b5c80'],[40,'#bfa36e'],[27,'#d3b785']]){
      c.lineWidth=width*unit/10*(i===0?1:.65);c.strokeStyle=color;c.stroke();
    }
  }
  const data=c.getImageData(0,0,w,h);
  for(let i=0;i<data.data.length;i+=4){
    const n=(rand()+rand()-1)*38;
    for(let j=0;j<3;j++)data.data[i+j]+=n;
  }
  c.putImageData(data,0,0);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const geo=new T.PlaneGeometry(2*radius,span,2*radius,span);
  geo.rotateX(-Math.PI/2);geo.translate(0,0,-(fork+gate)*.5);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),s=-pos.getZ(i),edge=Math.max(0,Math.abs(x)-extent(s)-2);
    pos.setY(i,meadowY(x,s)+Math.min(10,edge*.38)*(1+.18*Math.sin(x*.23+s*.19))*clamp(Math.min(s-gate,fork-s)/13,0,1));
  }
  geo.computeVertexNormals();
  const field=new T.Mesh(geo,new T.MeshStandardMaterial({map,roughness:.96}));
  field.receiveShadow=true;root.add(field);
}

export function buildMeadow(scene,wind,{put,shape,box,sphere,beam,paint,lit,batch,stone,iron,gold,oak,cream}){
  const root=new T.Group();scene.add(root);
  let seed=4017;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  grassland(root,rand);
  const tile=paint(0x2e6270),blue=paint(0x247984),brick=paint(0x945735);
  const lamp=lit(0xffe3a0),fine=lit(0x9bf6f4);
  const base=(x,s)=>put(root,new T.Group(),x,meadowY(x,s),-s);
  const drum=(g,mat,y,r,b,h,n=16)=>shape(g,new T.CylinderGeometry(r,b,h,n),mat,0,y,0);
  const barn=base(mill.x,mill.s);
  barn.rotation.y=.48;
  drum(barn,stone,.72,4.35,4.5,3.45);
  drum(barn,cream,7.25,2.68,4.15,10.4);
  for(const y of [2.18,6,11.75,12.3])drum(barn,oak,y,4.75-y*.14,4.77-y*.14,.25);
  drum(barn,tile,14.44,.09,3.99,4.22);
  drum(barn,gold,16.68,.19,.22,.91);
  for(let i=0;i<12;i++){
    const unit=put(barn,new T.Group(),0,0,0);unit.rotation.y=i*Math.PI/6;
    box(unit,oak,0,7.22,3.39,.16,10.15,.16).rotation.x=-.14;
    if(i%2===1){
      box(unit,oak,0,8.4,3.22,1.05,1.75,.29);
      box(unit,lamp,0,8.4,3.4,.68,1.37,.07);
      box(unit,oak,0,8.4,3.47,.075,1.45,.07);
      box(unit,oak,0,8.4,3.47,.83,.1,.07);
    }
  }
  box(barn,oak,0,1.48,4.18,1.96,3.3,.36);
  for(const y of [.5,2.48])box(barn,iron,0,y,4.4,1.93,.13,.08);
  const wheel=put(scene,new T.Group(),mill.x+Math.sin(.48)*4.76,barn.position.y+10.3,-mill.s+Math.cos(.48)*4.76);
  wheel.rotation.order='YXZ';wheel.rotation.y=.48;
  sphere(wheel,gold,0,0,.15,.64,.64,.56);
  for(let i=0;i<4;i++){
    const blade=put(wheel,new T.Group(),0,0,0);blade.rotation.z=i*Math.PI/2;
    box(blade,oak,0,4.18,0,.21,8.36,.24);
    box(blade,cream,-.85,5.07,0,1.58,6.45,.11);
    box(blade,blue,-.85,7.83,.065,1.58,.61,.03);
    box(blade,oak,-1.65,5.08,.01,.09,6.55,.14);
    for(let k=0;k<=6;k++)box(blade,oak,-.82,1.87+1.07*k,.08,1.72,.065,.06);
  }

  // The water meets a shallow, flat bank at a radius of thirteen metres.
  const lake=shape(root,new T.CircleGeometry(pond.r,90),paint(0x3496ac,{metalness:.08,roughness:.27}),pond.x,-.55,-pond.s);
  lake.rotation.x=-Math.PI/2;lake.castShadow=false;
  const waves=new T.Group();scene.add(waves);
  const wake=lit(0xa2ede7);
  for(let i=0;i<90;i++){
    const a=rand()*6.28,r=Math.sqrt(rand())*11.7;
    box(waves,wake,Math.sin(a)*r,rand()*.018,Math.cos(a)*r,.14+rand()*.74,.012,.041).castShadow=false;
  }
  batch(waves);waves.position.set(pond.x,-.51,-pond.s);
  const leaf=paint(0x537935),lily=paint(0xffabc5);
  for(let i=0;i<54;i++){
    const a=rand()*2.86+1.4,r=10.3+rand()*2.4;
    const x=pond.x+Math.sin(a)*r,z=-pond.s+Math.cos(a)*r;
    sphere(root,leaf,x,-.5,z,.32,.025,.29);
    if(i%4===0)sphere(root,lily,x,-.42,z,.114,.083,.114);
  }
  const rush=paint(0x769541),reedTip=paint(0x854c25),bank=paint(0x747e76);
  for(const a of [-1.28,-.88,1.08,1.76,2.55,3.02,3.96]){
    const x=pond.x+Math.sin(a)*12.25,z=-pond.s+Math.cos(a)*12.25;
    for(let i=0;i<5;i++){
      const h=.35+.42*Math.sin(i*12+a)**2;
      sphere(root,bank,x+Math.cos(i*4)*1.08,-.65,z+Math.sin(i*4)*.86,h*1.3,h,h);
    }
    for(let i=0;i<21;i++){
      const u=a+.07+i*.008,r=11.6+Math.cos(i*7)*.57,h=.6+Math.sin(i*9)**2*.62;
      const xx=pond.x+Math.sin(u)*r,zz=-pond.s+Math.cos(u)*r;
      box(root,rush,xx,-.6+h*.5,zz,.036,h,.036);
      if(i%3===0)sphere(root,reedTip,xx,-.6+h,zz,.063,.175,.063);
    }
  }
  for(let i=0;i<4;i++){
    const [x,s]=pillars040[i],y=meadowY(x,s),top=i<2?11.4:9.9;
    box(root,stone,x,(top+y-1)/2,-s,1.6,top-y+1,1.65);
    for(const h of [y+.28,top-.32]){
      box(root,stone,x,h,-s,2,.49,2);
      box(root,gold,x,h+.254,-s,1.91,.072,1.91);
    }
    box(root,fine,x,top-1.62,-s+.839,.085,1.47,.065);
    if(i%2===0){
      for(let j=0;j<15;j++){
        const a=(j+.5)*Math.PI/15;
        const piece=box(root,j===7?gold:stone,x+4+4*Math.cos(a),top+4*Math.sin(a),-s,.849,j===7?1.95:1.48,1.61);
        piece.rotation.z=a-Math.PI*.5;
      }
      for(const k of [-1,1])box(root,brick,x+4+3.3*k,top+.39,-s+.94,.73,3.65,.05);
    }
  }

  // Tree line follows the playable hills. Reuse geometry across the entire perimeter.
  const cone=new T.ConeGeometry(1,1,8),rock=new T.IcosahedronGeometry(1,0);
  const pine=[0x184839,0x356541,0x478951,0x62884b].map(c=>paint(c));
  const crag=paint(0x67756d);
  for(const k of [-1,1]){
    for(let i=0;i<390;i++){
      const s=gate+rand()*span,x=(extent(s)+3+rand()*13)*k,y=meadowY(x,s);
      const h=rand()*8+5;
      box(root,oak,x,y+h*.26,-s,.42,h*.7,.42);
      for(let j=0;j<3;j++){
        const r=h*(.25-j*.047);
        shape(root,cone,pine[(i+j)%4],x,y+h*(.43+.19*j),-s).scale.set(r,h*.62,r);
      }
    }
    for(let i=0;i<238;i++){
      const s=gate+rand()*span,x=k*(extent(s)+2.5+rand()*4);
      const b=shape(root,rock,crag,x,meadowY(x,s),-s);b.scale.set(1+rand()*2,1.2+rand()*4,2+rand()*3);
      b.rotation.y=rand()*3;
    }
  }
  const segments=trails.flatMap(path=>path.slice(1).map(([x,s],i)=>[...path[i],x-path[i][0],s-path[i][1]]));
  function onTrail(x,s){
    return segments.some(([a,b,u,v])=>{
      const t=clamp(((x-a)*u+(s-b)*v)/(u*u+v*v),0,1);
      return (x-a-t*u)**2+(s-b-t*v)**2<5;
    });
  }
  // The copper bell and the lake beacon share a masonry plinth and a tiled spire.
  for(const site of [bell,beacon]){
    const g=base(site.x,site.s),isBell=site===bell;
    const r=site.r-.45,h=isBell?12:17;
    drum(g,stone,.6,r,r+.3,2.6);
    drum(g,cream,h/2,r*.68,r*.93,h);
    for(const y of [2,h*.55,h-.45,h])drum(g,brick,y,r*.96,r,.34);
    for(let i=0;i<8;i++){
      const side=put(g,new T.Group(),0,0,0);side.rotation.y=i*Math.PI/4;
      box(side,oak,0,h+2.4,r*.76,.32,4.8,.32);
      box(side,gold,0,h+1,r*.76,.46,.24,.46);
      box(side,tile,0,h*.77,r*.765,.85,2.7,.23).rotation.x=-.25*r/h;
      box(side,lamp,0,h*.77,r*.765+.12,.52,2.26,.1).rotation.x=-.25*r/h;
    }
    if(isBell){
      drum(g,gold,h+2.65,.76,1.25,2.85);
      drum(g,gold,h+1.25,1.24,1.64,.48);
      sphere(g,iron,0,h+.97,0,.36,.36,.36);
    }else{
      sphere(g,fine,0,h+2.3,0,1.65,2,1.65);
    }
    drum(g,oak,h+4.7,r,r,.46,8);
    drum(g,isBell?brick:tile,h+7.65,.08,r*1.21,5.7,8);
    drum(g,gold,h+10.5,.06,.25,2);
  }
  const autumn=[0xd2501f,0xe48823,0xeeb834,0xffd468].map(c=>paint(c));
  for(let i=0;i<64;i++){
    const a=i*2.4,r=13+rand()*31,x=bell.x+Math.sin(a)*r,s=bell.s+Math.cos(a)*r;
    if(onTrail(x,s)||Math.abs(x)>extent(s)-2||Math.abs(x+33+(s-173)*.84)<6&&s<bell.s)continue;
    const g=base(x,s),h=3+rand()*3;
    box(g,oak,0,h*.48,0,.49,h+.6,.51);
    for(let j=0;j<5;j++){
      const u=j*1.57,b=shape(g,rock,autumn[(i+j)%4],Math.cos(u)*1.55,h+(j===4?2:0),Math.sin(u)*1.45);
      b.scale.set(2+rand(),1.7+rand(),2.25);b.rotation.y=u;
    }
  }
  const pool=shape(root,new T.CircleGeometry(mirror.r,110),paint(0x1ca6a6,{roughness:.24}),mirror.x,-.55,-mirror.s);
  pool.rotation.x=-Math.PI/2;pool.castShadow=false;
  const ripples=new T.Group();scene.add(ripples);
  for(let i=0;i<165;i++){
    const a=rand()*Math.PI*2,r=Math.sqrt(rand())*(mirror.r-1.6);
    box(ripples,wake,Math.sin(a)*r,rand()*.02,Math.cos(a)*r,.3+rand()*1.6,.012,.055).castShadow=false;
  }
  batch(ripples);
  for(let i=0;i<24;i++){
    const a=i*.27,r=22+rand(),x=mirror.x+Math.cos(a)*r,s=mirror.s+Math.sin(a)*r;
    const b=shape(root,rock,bank,x,-.86,-s);
    b.scale.set(1+rand(),rand()*2,1+rand());b.rotation.y=a;
  }
  // Five open arches leave all three northbound trails unobstructed.
  const limestone=paint(0xc5b799),sandstone=paint(0x9b8872);
  for(const [i,{x,s}] of piers.entries()){
    const g=base(x,s);
    box(g,stone,0,5,0,4,11,4);
    for(const y of [.55,9.8,10.5]){
      box(g,limestone,0,y,0,4.55,.72,4.55);
      box(g,brick,0,y+.38,0,4.6,.11,4.6);
    }
    box(g,tile,0,7,2.04,2.2,5.4,.08);
    box(g,gold,0,7,2.13,1.16,1.16,.09).rotation.z=Math.PI/4;
    if(i===piers.length-1)continue;
    for(let j=0;j<23;j++){
      const a=(j+.5)*Math.PI/23;
      box(g,j===11?gold:j%2?limestone:sandstone,9+9*Math.cos(a),10.8+9*Math.sin(a),0,
        1.39,j===11?3:2.28,j===11?4.38:j%2?4.16:4.06).rotation.z=a-Math.PI/2;
    }
    box(g,stone,9,21,0,18,1.95,4.48);
    box(g,limestone,9,22,0,18,.46,4.55);
    for(const k of [-1,1])box(g,brick,9,22.7,k*2,18,1,.52);
  }
  const ochre=[0x8f462d,0xbe6742,0xe8a76a,0xab5935].map(c=>paint(c));
  for(const {x,s,r,h} of spires){
    const g=base(x,s);
    for(let j=0;j<7;j++){
      const size=r*(1-j*.067);
      const ledge=drum(g,ochre[j%4],(j+.5)*h/7-1,size*.93,size,h/7+.32,8);
      ledge.rotation.y=Math.sin(x+j)*.24;
      ledge.position.x=Math.sin(s+j*.7)*r*.061;
    }
  }
  for(let i=0;i<145;i++){
    const x=(9+rand()*42)*(i%2?1:-1),s=365+rand()*35;
    if(Math.abs(x)>extent(s)||onTrail(x,s))continue;
    const b=shape(root,rock,ochre[i%4],x,meadowY(x,s),-s),r=.2+rand()*.85;
    b.scale.set(1.3*r,r*.78,r);b.rotation.y=i*1.3;
  }
  const floret=new T.IcosahedronGeometry(.078,0);
  const petals=[0xffb636,0xfff6cc,0xa686f2,0xff8871].map(c=>paint(c));
  const blade=new T.ConeGeometry(.051,.38,3);
  const greens=[paint(0x80a237),paint(0xb0c45a)];
  for(let i=0;i<1570;i++){
    const s0=gate+rand()*span,x0=(rand()*2-1)*extent(s0);
    for(let j=0;j<14;j++){
      const x=x0+rand()*6-3,s=s0+rand()*6-3;
      if(s<=gate||s>=fork||onTrail(x,s)||lakes.some(l=>Math.hypot(x-l.x,s-l.s)<l.r))continue;
      const y=meadowY(x,s),h=.22+rand()*.25;
      const stem=shape(root,blade,greens[j%2],x,y+h*.43,-s);
      stem.scale.y=h/.38;stem.rotation.z=rand()*.54-.27;stem.castShadow=false;
      if(i%3===0&&j%2===0)shape(root,floret,petals[Math.floor(i/3)%4],x,y+h*.84,-s).castShadow=false;
    }
  }
  batch(root);
  return (t,p)=>{
    ripples.position.set(mirror.x+.33*Math.cos(t*.69),-.51,-mirror.s+.41*Math.sin(t*.43));
    ripples.visible=Math.abs(p.s-mirror.s)<185;
    wheel.rotation.z=.42+wind.value*.36;
    waves.position.x=pond.x+Math.sin(t*.74)*.31;
    waves.position.z=-pond.s+Math.sin(t*.49)*.43;
    root.visible=wheel.visible=waves.visible=p.s<fork+67;
  };
}
