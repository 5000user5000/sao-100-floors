// F040 co-creation | AI assisted
import * as T from 'three';
import {city,prison,cliffs,fieldY,terrainBounds,trails,walkable,door} from './jaileum.mjs';

// All scenery is original geometry. Local +s goes through the west gate.
export function precinct(scene,m,h){
  const {put,shape,box,sphere,paint,lit,batch,tile,beam,iron,gold}=h;
  const root=new T.Group();scene.add(root);
  let seed=714;
  const rng=()=> (seed=seed*16807%2147483647)/2147483647;
  const pi=Math.PI;
  const group=(p,x,y,z,a=0)=>{const g=put(p,new T.Group(),x,y,z);g.rotation.y=a;return g};
  const masonry=(base,x,y,color)=>{const o=tile(base,x,y);o.color.set(color);return o};
  const wall=masonry(m.labyrinthStoneMat,5,5,0xa4afba);
  const brick=masonry(m.labyrinthStoneMat,2,3,0x8993a3);
  const trim=masonry(m.limestoneMat,1,1,0xd3cfbf);
  const plaza=masonry(m.plazaCobbleMat,19,26,0x949eac);
  const black=paint(0x0e1720),rim=paint(0x384457),linen=paint(0xe2cea5);
  const banner=paint(0x822c39),green=paint(0x126366),wood=paint(0x654534);
  const hot=lit(0xffd38a,true),cold=lit(0x86efff),brass=paint(0xad7e4d);
  const disc=new T.CylinderGeometry(1,1,1,24);
  const ring=new T.TorusGeometry(1,.14,6,24);
  const round=(g,mat,x,y,z,r,height)=>shape(g,disc,mat,x,y,z).scale.set(r,height,r);
  const hoop=(g,mat,x,y,z,r)=>shape(g,ring,mat,x,y,z).scale.setScalar(r);
  const panel=(g,txt,x,y,z,w,bg='#222a34')=>{
    const c=document.createElement('canvas');c.width=512;c.height=120;
    const a=c.getContext('2d');a.fillStyle=bg;a.fillRect(0,0,512,120);
    a.strokeStyle='#d0a36c';a.lineWidth=4;a.strokeRect(6,6,500,108);
    a.fillStyle='#ffe1a3';a.font='bold 60px Georgia,serif';a.textAlign='center';a.textBaseline='middle';
    a.fillText(txt,256,62,467);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    shape(g,new T.PlaneGeometry(w,w*120/512),new T.MeshBasicMaterial({map:tex}),x,y,z);
  };
  function lamp(g,x,y,z){
    box(g,iron,x,y+.4,z-.23,.12,.1,.64);
    g=group(g,x,y+.4,z);g.userData.swayWeight=.037;x=z=0;y=-.4;
    box(g,hot,x,y,z,.26,.57,.26);
    for(const k of [-1,1]){
      box(g,black,x,y+k*.32,z,.43,.09,.42);
      box(g,iron,x+k*.125,y,z+.135,.03,.6,.03);
    }
  }
  function bars(g,x,y,z,w,h,step=.42){
    const n=Math.round(w/step);
    for(let j=0;j<=n;j++)box(g,iron,x+(j/n-.5)*w,y+h/2,z,.084,h,.095);
    for(const u of [.12,.79])box(g,rim,x,y+h*u,z+.04,w+.09,.13,.13);
  }
  function arch(g,x,y,z,r,d){
    for(let i=0;i<19;i++){
      const a=pi*(i+.5)/19;
      box(g,i===9?brass:trim,x+r*Math.cos(a),y+r*Math.sin(a),z,r*.19,i===9?r*.29:r*.19,d).rotation.z=a-pi/2;
    }
  }
  function standard(g,x,y,z,mat){
    box(g,brass,x,y+3.22,z,2.55,.14,.2);
    g=group(g,x,y+3.2,z);g.userData.swayWeight=.016;x=z=0;y=-3.2;
    box(g,mat,x,y,z,2.18,6.4,.08);
    for(const u of [-1,1])box(g,brass,x+u*.96,y,z+.07,.035,6.4,.04);
    hoop(g,gold,x,y+1.1,z+.1,.54);
    box(g,gold,x,y-.65,z+.11,.14,2.53,.12);
    for(const u of [-1.74,-1.28])box(g,gold,x+.22,y+u,z+.1,.45,.15,.12);
    for(let i=0;i<9;i++)box(g,mat,x+.24*(i-4),y-3.19,z,.25,1.45-.34*Math.abs(i-4),.08);
  }
  function cells(x,s,a,n,rows,shops=false){
    const g=group(root,x,0,-s,a);
    for(let j=0;j<rows;j++){
      const y=j*3.85;
      for(let k=0;k<n;k++){
        const dx=(k-(n-1)/2)*4;
        box(g,brick,dx,y+1.92,-.3,4,3.85,.6);
        box(g,black,dx,y+1.37,.01,2.25,2.78,.15);
        if(rng()<.29)box(g,litWindow,dx,y+1.55,.096,2.03,1.96,.02);
        bars(g,dx,y+.07,.14,2.1,2.68);
        box(g,trim,dx-1.85,y+1.9,.15,.47,3.8,.64);
        box(g,trim,dx,y+2.89,.14,2.56,.23,.38);
        if(j===0&&k%2===0)lamp(g,dx-1.82,y+2.46,.82);
        if(shops&&j===0){
          const color=(k%2)?green:banner;
          for(let u=-3;u<=3;u++){
            box(g,u%3===0?linen:color,dx+u*.46,3.27,.79,.47,.07,1.55).rotation.x=.32;
            box(g,u%3===0?linen:color,dx+u*.46,2.91,1.52,.47,.29,.055);
          }
          panel(g,['INN','BAKERY','CAFE','TRADER','LODGE','INN'][k%6],dx,2.45,.23,1.84);
        }
      }
      box(g,trim,0,y+3.81,.12,4*n,.24,1.17);
      if(j>0){
        box(g,rim,0,y,.59,4*n,.24,1.63);
        bars(g,0,y,1.34,4*n,1.18,.65);
      }
    }
  }
  const litWindow=lit(0xca8e50);
  box(root,plaza,0,-.22,-28,55,.44,78);
  for(const [x,s,r] of [[0,5,14],[0,52,8]]){
    for(const k of [-1,1]){
      box(root,rim,x+k*r,.008,-s,.28,.016,2*r);
      box(root,rim,x,.008,-s+k*r,2*r,.016,.28);
      for(const a of [-1,1])box(root,brass,x+k*r,.016,-s+a*r,.81,.036,.81).rotation.y=pi/4;
    }
  }
  // A continuous 22 m perimeter, with a single egress at the west plaza.
  for(const k of [-1,1]){
    box(root,wall,k*27,10.98,-27,2.2,22,79);
    box(root,trim,k*27,22,-27,2.6,.43,79);
    for(let i=0;i<10;i++)box(root,brick,k*26,11,-(-8+i*8),2.7,23.5,2);
    cells(14.94*k,3,-k*pi/2,6,3);
    cells(20.94*k,32,-k*pi/2,6,2);
    cells(15.94*k,52,-k*pi/2,4,3,true);
    cells(3.94*k,31,-k*pi/2,5,3,true);
    cells(16.06*k,31,k*pi/2,5,2);
    cells(10*k,19.94,0,3,3,true);
    cells(10*k,42.06,pi,3,3);
    standard(root,k*13.5,7,-19.1,green);
  }
  box(root,wall,0,11,10.25,56,22,2.5);
  cells(0,-8.94,pi,7,3);
  for(const [a,b,c,d] of city){
    const ht=c===20&&Math.abs(a+b)>35?8:12;
    box(root,wall,(a+b)/2,ht/2,-(c+d)/2,b-a,ht,d-c);
    box(root,rim,(a+b)/2,ht,-(c+d)/2,b-a+.24,.3,d-c+.24);
  }
  // An overhead iron walk joins the old cell blocks above the square.
  for(const s of [20.8,40.7]){
    const g=group(root,0,0,-s);
    box(g,iron,0,6.4,0,9.6,.45,1.8);
    bars(g,0,6.55,.86,8.7,1.47);
    arch(g,0,2.32,0,4.22,1.45);
    for(const k of [-1,1])lamp(g,k*3.42,3,1.12);
  }
  panel(root,'J A I L E U M',0,6.2,-19.62,5.36);
  for(const k of [-1,1])standard(root,k*5.97,8.78,-19.08,banner);
  // Terrace tables and striped umbrellas by the west gate.
  const stripePanel=new T.CylinderGeometry(.16,1.79,.62,1,1,true,0,pi/6);
  for(const s of [48.5,54.5]){
    round(root,wood,-13,.86,-s,1.06,.1);round(root,iron,-13,.43,-s,.14,.87);
    round(root,brass,-13,1.88,-s,.047,2.2);
    for(let i=0;i<12;i++)shape(root,stripePanel,i%2?linen:green,-13,2.98,-s).rotation.y=i*pi/6;
    for(const k of [-1,1]){
      round(root,wood,-13+1.38*k,.52,-s,.37,.12);
      round(root,iron,-13+1.38*k,.25,-s,.12,.51);
      round(root,linen,-13+.67*k,1,-s,.084,.2);
      round(root,linen,-13, .94,-s+.66*k,.21,.04);
      sphere(root,brass,-13,1.02,-s+.66*k,.16,.1,.13);
    }
  }
  // Instrument stands in the corner, with three instrument silhouettes.
  box(root,wood,-12,.14,-12,4,.28,4);
  for(let i=0;i<3;i++){
    const g=group(root,-13.22+i*1.21,.31,-11.84,.52-i*.3);
    round(g,iron,0,.45,0,.044,.9);round(g,iron,0,.04,0,.24,.06);
    if(i<2){
      const size=i?.66:1;
      const obj=group(g,0,i?.5:.09,0);obj.scale.setScalar(size);
      for(const [y,w] of [[.31,.34],[.72,.27]])sphere(obj,brass,0,y,0,w,.31,.14);
      box(obj,black,0,1.08,.1,.095,1.24,.085);
      for(const k of [-1,1])box(obj,linen,.035*k,.8,.16,.012,1.31,.01);
    }else{
      round(g,black,0,.92,0,.067,1.04);
      for(let n=0;n<6;n++)round(g,gold,0,.64+.11*n,0,.087,.029);
    }
  }
  function grille(x,s,w,h){
    const g=new T.Group();bars(g,0,0,0,w,h,.38);
    for(let i=0;i<=w;i++)box(g,brass,i-w/2,.27,.06,.12,.42,.14);
    batch(g);scene.add(g);g.position.set(x,h*.62,-s);return g;
  }
  const west=grille(0,64,10,11),trap=grille(-62,222,8,7);
  const gate=group(root,0,0,-64);
  for(const k of [-1,1]){
    box(gate,wall,k*16.4,11,0,22.7,22,4);
    box(gate,brick,k*7.66,12,0,5.3,24,6.8);
    for(let z of [-1,1]){
      const g=group(gate,0,0,0,z===1?0:pi);
      standard(g,k*7.55,11,3.51,banner);
      lamp(g,k*5.5,3.2,3.89);
      for(let j=0;j<4;j++)bars(g,k*7.5,17+j*1.39,3.51,3,1.14);
    }
  }
  box(gate,wall,0,16.1,0,10.15,11.8,4);
  arch(gate,0,5,0,5.33,5.26);panel(gate,'WEST GATE',0,12.5,2.16,6);
  for(let k=-13;k<=13;k++)box(gate,trim,k*2,22.48,0,1.15,1.25,4.2);
  for(let j=0;j<4;j++)bars(gate,0,14.52+j*1.47,2.15,8,1.3);
  // Broken basalt ribs, with an inset irregular crown above the collision footprint.
  const basalt=[0xa4a0a3,0x9e9a9c,0x888497,0xb1a6a0].map(c=>masonry(m.boulderMat,2,3,c));
  for(const b of basalt)b.normalScale?.set(.44,.44);
  const ridge=new T.DodecahedronGeometry(1,0);
  const far=ridge.clone(),smallStone=new T.OctahedronGeometry(1),grass=new T.BoxGeometry();
  ridge.userData.cluster='wall';far.userData.cluster='far';
  smallStone.userData.cluster='scree';grass.userData.cluster='grass';
  const pillar=new T.CylinderGeometry(.82,1,1,7);
  pillar.userData.cluster='wall';
  const sand=masonry(m.boulderMat,58,112,0xb0a490);
  sand.vertexColors=true;
  // Fine-grained dust rather than a repeated boulder normal on the footpath.
  const grain=document.createElement('canvas');grain.width=grain.height=512;
  const ctx=grain.getContext('2d'),dust=ctx.createImageData(512,512);
  for(let i=0;i<dust.data.length;i+=4){
    const a=181+rng()*56;
    dust.data.set([a,a,a,255],i);
  }
  ctx.putImageData(dust,0,0);
  sand.map=new T.CanvasTexture(grain);sand.map.colorSpace=T.SRGBColorSpace;
  sand.map.wrapS=sand.map.wrapT=T.RepeatWrapping;sand.map.repeat.set(88,138);
  sand.normalScale?.set(.16,.16);sand.color.set(0x9e9ea5);

  const terrain=new T.PlaneGeometry(440,690,330,504);terrain.rotateX(-pi/2);terrain.translate(0,0,-267);
  const v=terrain.attributes.position,tint=[];
  const segments=trails.flatMap(path=>path.slice(1).map(([x,y],i)=>{
    const [a,b]=path[i];return [a,b,x-a,y-b,1/((x-a)**2+(y-b)**2)];
  }));
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),s=-v.getZ(i);
    v.setY(i,fieldY(x,s)-.055);
    let dist=22;
    if(s>64&&Math.abs(x)<93)for(const [a,b,u,v,r] of segments){
      const t=T.MathUtils.clamp(((x-a)*u+(s-b)*v)*r,0,1);
      dist=Math.min(dist,(x-a-u*t)**2+(s-b-v*t)**2);
    }
    const k=1-T.MathUtils.smoothstep(dist,1,15),n=.64+.21*Math.sin(x*.08+s*.11)+.21*rng();
    tint.push(n+.76*k,n+.49*k,n+.24*k);
  }
  terrain.setAttribute('color',new T.Float32BufferAttribute(tint,3));terrain.computeVertexNormals();
  // Reuse the surveyed vertices. Distant tiles retain every perimeter sample.
  const tiles=[],width=331;
  function tileGeometry(x,z,step){
    const geo=new T.BufferGeometry(),ids=[];
    for(const [k,attr] of Object.entries(terrain.attributes))geo.setAttribute(k,attr);
    for(let i=x;i<x+55;i+=step)for(let j=z;j<z+56;j+=step){
      const u=Math.min(i+step,x+55),v=Math.min(j+step,z+56);
      const a=i+j*width,b=i+v*width,c=u+v*width,d=u+j*width;
      if(step===1||u-i<2||v-j<2){ids.push(a,b,d,b,c,d);continue}
      const boundary=[];
      for(let k=j;k<v;k+=i===x?1:step)boundary.push(i+k*width);
      for(let k=i;k<u;k+=v===z+56?1:step)boundary.push(k+v*width);
      for(let k=v;k>j;k-=u===x+55?1:step)boundary.push(u+k*width);
      for(let k=u;k>i;k-=j===z?1:step)boundary.push(k+j*width);
      const centre=Math.floor((i+u)/2)+Math.floor((j+v)/2)*width;
      boundary.forEach((id,n)=>ids.push(centre,id,boundary[(n+1)%boundary.length]));
    }
    geo.setIndex(ids);return geo;
  }
  for(let x=0;x<330;x+=55)for(let z=0;z<504;z+=56){
    const {cx,cy,cs,radius}=terrainBounds(v,width,x,z,55,56);
    const levels=[tileGeometry(x,z,1),tileGeometry(x,z,4)];
    for(const geo of levels)geo.boundingSphere=new T.Sphere(new T.Vector3(cx,cy,-cs),radius);
    const patch=shape(root,levels[0],sand,0,0,0);patch.castShadow=false;
    tiles.push({cx,cs,levels,patch});
  }
  for(const [a,b,c,d] of cliffs){
    const w=b-a,l=d-c,x=(a+b)/2,s=(c+d)/2;
    const h=8+rng()*10;
    box(root,basalt[2],x,h/2-4.5,-s,w-.8,h+2,l-.8);
    for(let k=0;k<2*(w+l);k+=2.5+rng()*2.8){
      let u=k%(w+l),sign=k<w+l?1:-1;
      const xx=x+sign*(u<w?u-w/2:w/2-1.82),ss=s+sign*(u<w?1.82-l/2:u-w-l/2);
      const y=h-3+5*rng()+3*Math.sin(k/9);
      const rock=shape(root,pillar,basalt[Math.floor(rng()*4)],Math.min(b-2,Math.max(a+2,xx)),y/2-2,-Math.min(d-2,Math.max(c+2,ss)));
      rock.scale.set(2.1+rng()*.47,y+5,2.1+rng()*.47);
      rock.rotation.y=rng()*6;rock.rotation.z=(rng()-.5)*.085;
      shape(root,ridge,basalt[1],rock.position.x,y+.1,rock.position.z).scale.set(2,1.3,2);
    }
  }
  // Talus and tilted slabs break up the straight edges of the rock columns.
  for(const [a,b,c,d] of cliffs){
    if(d-c<5)continue;
    for(let k=0;k<2*(b-a+d-c);k+=1.9+rng()*3.4){
      const u=k%(b-a+d-c),sign=k<b-a+d-c?1:-1;
      const side=u>b-a;
      const x=(a+b)/2+sign*(side?(b-a)/2-1.45:u-(b-a)/2);
      const s=(c+d)/2+sign*(side?u-b+a-(d-c)/2:1.4-(d-c)/2);
      const obj=shape(root,ridge,basalt[Math.floor(rng()*4)],x,fieldY(x,s)+rng()*3.4,-s);
      obj.scale.set(side?1.7:2.3,1+rng()*4.2,side?2.3:1.7);
      obj.rotation.set(.18*rng(),.5*rng(),-.17*rng());
    }
  }
  // Weathered trail markers sit beside, not on, the shared centreline.
  for(const [x,s,a,name] of [[0,106,0,'← 監獄遺跡　迷宮塔 →'],[-56,165,pi/2,'監獄遺跡 →'],[18,194,0,'迷宮塔  ↑'],[23,274,0,'迷宮塔  →'],[48,315,0,'←  迷宮塔'],[5,378,0,'迷宮塔  →'],[33,455,0,'←  迷宮塔']]){
    const g=group(root,x,fieldY(x,s),-s,a);
    box(g,wood,0,1.48,0,.2,3,.2);box(g,wood,0,2.12,0,3.56,.9,.17);
    panel(g,name,0,2.12,.095,3.42);
    lamp(g,0,3.05,.2);
  }
  // Angular caps break up the rows of eroded rock.
  for(const [a,b,c,d] of cliffs){
    if(d-c<6)continue;
    for(let x=a+4;x<b;x+=7)for(let s=c+4;s<d;s+=8){
      const y=6+4*Math.sin(x/15+s/17)+rng()*7;
      const o=shape(root,ridge,basalt[Math.floor(rng()*4)],Math.min(x,b-4),y*.35,-Math.min(s,d-4));
      o.scale.set(4.52,y*.83,4.45);o.rotation.y=rng()*pi;
    }
  }
  // Distant silhouette and small scree deposits.
  for(let i=0;i<270;i++){
    const s=rng()*600-30,k=i%2?1:-1;
    const r=shape(root,far,basalt[1],k*(124+rng()*74),-5,-s);
    r.scale.set(13+rng()*13,26+rng()*46,18+rng()*22);
    r.rotation.z=k*rng()*.47;
  }
  for(let i=0;i<3600;i++){
    const x=rng()*182-91,s=70+rng()*408;
    if(!walkable(x,s,0)||Math.abs(x+62)<14&&s>194&&s<256)continue;
    const y=fieldY(x,s),r=.05+rng()**4*.49;
    const pebble=shape(root,smallStone,basalt[2],x,y-.035,-s);pebble.scale.set(r,r*.6,r*.86);
    if(r<.12)pebble.userData.swayWeight=.09;
    if(i%4===1)for(let j=-2;j<=2;j++){
      const o=shape(root,grass,wood,x+j*.054,y+.08,-s+j*.047);o.scale.set(.015,.17+rng()*.3,.015);
      o.userData.swayWeight=.047;
      o.rotation.z=-j*.37;o.rotation.x=(rng()-.5)*.8;
    }
  }
  // Opaque spandrels above the rounded entrance.
  const infill=new T.Shape();
  infill.moveTo(-5.05,10.35);infill.lineTo(-5.05,5);
  infill.absarc(0,5,5.05,pi,0,true);infill.lineTo(5.05,10.35);infill.closePath();
  shape(gate,new T.ExtrudeGeometry(infill,{depth:3.8,bevelEnabled:false}),brick,0,0,-1.9);
  // Westward spur. 20 x 30 m open court, 12 m walls and an operable release.
  box(root,plaza,-62,-.16,-224,24,.32,64);
  for(const [a,b,c,d] of prison.slice(0,-1)){
    const h=c===196?8.5:12;
    box(root,wall,(a+b)/2,h/2,-(c+d)/2,b-a,h,d-c);
    for(let x=a+.6;x<b;x+=1.3)for(let s=c+.6;s<d;s+=1.3)
      if(rng()<.58)box(root,brick,x,h,-s,1.32,.25+rng()*2.1,1.32).rotation.z=rng()*.23;
  }
  // Abandoned workbench, tally marks and prison tunics beside the walkway.
  for(const [x,s] of [[-65.6,201],[-71.6,239],[-52.4,227]]){
    const k=x<-62?1:-1;
    const props=group(root,x,0,-s,k*pi/2);
    for(let i=0;i<5;i++)box(props,linen,i*.11,1.65,.1,.021,i===4?.54:.34,.025).rotation.z=i===4?1.32:.12;
    for(let i=0;i<9;i++){
      const link=shape(props,ring,iron,-.85,2.4-i*.16,.19);link.scale.set(.073,.115,.073);link.rotation.y=(i%2)*1.2;
    }
    box(props,wood,1.8,.61,.47,1.5,.12,.83).rotation.z=-.24;
    for(const z of [.17,.77])box(props,wood,1.21,.38,z,.09,.75,.09);
    box(props,linen,1.65,1.82,.18,.65,1.08,.08);
    box(props,linen,1.65,2.18,.18,1.18,.34,.08);
    for(let i=0;i<4;i++)box(props,rim,1.65,1.48+i*.22,.24,.64,.082,.02);
  }
  const jail=group(root,-62,0,-196);
  arch(jail,0,4,0,4.18,2.2);
  for(const k of [-1,1]){
    standard(jail,k*5.75,5.23,.33,banner);
    for(let j=0;j<5;j++){
      const g=group(jail,k*3.97,0,-3-4.65*j,-k*pi/2);
      box(g,black,0,2,.02,3.5,4,.22);bars(g,0,0,.2,3.36,4);
      lamp(g,-2,3.7,.56);
      box(g,brick,-2,4,.12,.61,8,.62);
    }
    const wall=group(jail,k*9.96,0,-41,-k*pi/2);
    for(let j=-2;j<=2;j++){
      const u=j*5.8;
      for(const y of [2.8,7.2]){
        box(wall,black,u,y,.055,3.62,3.37,.16);
        bars(wall,u,y-1.69,.25,3.57,3.38);
        box(wall,trim,u,y-1.77,.2,4.02,.24,.52);
      }
      box(wall,brick,u-2.67,5.8,.1,.72,11.6,.54);
      lamp(wall,u-2.69,2.6,.76);
    }
  }
  for(let j=0;j<6;j++)box(jail,wood,0,6.65,-j*4,9,.44,.44).rotation.y=rng()*.045;
  box(jail,wall,0,9.5,-26,9,5,2);
  panel(jail,'BLOCK  •  IV',0,7.8,-24.91,5.44);
  for(let i=-2;i<=2;i++){
    box(jail,black,i*3.8,7.6,-55.84,2.4,5,.19);
    bars(jail,i*3.8,5.1,-55.63,2.3,5);
  }
  box(jail,iron,0,1.24,-55.3,1.55,2.48,.9);
  const arm=group(scene,-62,1.14,-250.79);
  box(arm,brass,0,.48,0,.16,1.3,.16);
  box(arm,cold,0,1.12,0,.76,.24,.27);
  hoop(jail,cold,0,2.96,-55.17,.42);
  const lampLight=put(scene,new T.PointLight(0xffbc71,54,11),-62,4,-214);
  // Stacked cell rings and suspended braces carry the labyrinth tower up to the next floor.
  const portcullis=grille(0,door-2.8,8,8);
  const tower=group(root,0,0,-(door+22));
  const drum=masonry(m.labyrinthStoneMat,32,5,0x8c96a5);
  for(let j=0;j<10;j++){
    const y=10*j;
    round(tower,drum,0,y+5,0,22,10.1);round(tower,rim,0,y+9.7,0,23.4,1.1);
    round(tower,brass,0,y+9,0,23,.2);
    for(let i=0;i<32;i++){
      const a=pi*i/16,g=group(tower,22*Math.sin(a),y,22*Math.cos(a),a);
      if(i===0&&j<2)continue;
      if(i%4===0)box(g,brick,0,5,.3,2,10,3);
      else{
        box(g,black,0,5,0,1.48,5,.32);
        for(const k of [-1,1])box(g,(i+j)%3?rim:hot,k*.32,5,.18,.17,4.78,.06);
      }
    }
  }
  round(tower,wall,0,101,0,98,3);
  // Approximately three steel bays per ten open spans, not a literal pixel quota.
  const silhouettes=paint(0x283742),pine=paint(0x253f3c),vent=lit(0xfb8242);
  for(let i=0;i<20;i++){
    if(i%10>=3)continue;
    const truss=group(tower,0,0,0,i*pi/10);
    for(const y of [90,98])box(truss,iron,0,y,52,1.4,1.6,89);
    for(let j=0;j<10;j++){
      box(truss,iron,0,94,13+8.7*j,1,1,12).rotation.x=(j%2?1:-1)*.76;
      box(truss,brass,0,89,13+8.7*j,1.7,.47,1.7);
    }
  }
  const conifer=new T.ConeGeometry(1,1,6);
  for(const k of [-1,1])for(let i=0;i<5;i++){
    const frame=group(root,72*k,0,-92-83*i);
    box(frame,silhouettes,0,34,0,5,74,5);
    for(let j=0;j<7;j++){
      box(frame,iron,0,j*10,0,6,1,6);
      for(const u of [-1,1])sphere(frame,brass,-k*3,j*10,u*2,.27,.27,.27);
    }
    for(let j=0;j<10;j++){
      const bay=group(frame,0,68,-j*8);
      box(bay,silhouettes,0,0,0,4,.9,8.4);
      box(bay,iron,0,-3,0,.9,.84,10).rotation.x=(j%2?1:-1)*.65;
      shape(frame,conifer,pine,k*(18+j%3*5),12,-j*8).scale.set(4,19+j%5,4);
      box(frame,vent,-k*5,4,-j*8,.5,1,5).rotation.y=.23*j;
    }
  }
  for(const k of [-1,1]){
    box(tower,brick,7*k,10,22,5.5,20,6);
    standard(tower,7*k,12,25.14,banner);
    const chain=group(tower,k*8,17,24);chain.userData.swayWeight=.007;
    for(let j=0;j<24;j++){
      const link=shape(chain,ring,iron,k*j*.88,.028*j*j,-j*.08);
      link.scale.set(.81,.5,.51);link.rotation.z=k*.052*j;link.rotation.x=(j%2)*1.05;
    }
  }
  arch(tower,0,5,24,4.58,2.65);
  box(tower,black,0,4,22.92,8.52,8,.5);
  panel(tower,'LABYRINTH',0,11.36,23.7,7.5);
  const plazaGlow=put(scene,new T.PointLight(0xffba73,68,13),-10,4,-51);
  put(scene,new T.PointLight(0xffbc7c,64,11),0,4,-20);
  const dry=[plaza.roughness,sand.roughness];
  const wet=paint(0x7699aa,{roughness:.055,metalness:.67,transparent:true,opacity:0,depthWrite:false});
  const puddles=group(scene,0,0,0);
  for(const [x,s] of [[2,12],[-2,32],[0,50],[-62,233],[0,71]]){
    const o=shape(puddles,disc,wet,x,fieldY(x,s)+.023,-s);
    o.scale.set(1.45,.004,.82);o.castShadow=false;
  }
  const drip=new T.InstancedMesh(new T.SphereGeometry(1,5,4),cold,48);
  puddles.add(drip);const drop=new T.Object3D();
  batch(root);
  const distantRock=new T.OctahedronGeometry(1);
  for(const block of root.userData.clusters||[])block.full=block.mesh.geometry;
  return (time,p,locked,wind,rain,flags={},eye=p)=>{
    portcullis.position.y=flags.tower?8:0;
    lampLight.color.set(flags.key?0x58ffff:0xffbc71);
    wet.opacity=rain*.7;puddles.visible=rain>.025;
    plaza.roughness=dry[0]*(1-.72*rain);sand.roughness=dry[1]*(1-.38*rain);
    if(puddles.visible)for(let i=0;i<48;i++){
      drop.position.set(i%2?3.72:-3.72,(i*1.7-time*6%5+5)%5,-21-i*.4);
      drop.scale.set(.014,.092,.014);drop.updateMatrix();drip.setMatrixAt(i,drop.matrix);
    }
    drip.instanceMatrix.needsUpdate=puddles.visible;
    for(const {cx,cs,levels,patch} of tiles){
      const dist=Math.hypot(eye.x-cx,eye.s-cs);
      patch.visible=dist<280;patch.geometry=levels[dist>99?1:0];
    }
    for(const {mesh,kind,full} of root.userData.clusters||[]){
      const sphere=mesh.boundingSphere;
      const dist=Math.hypot(eye.x-sphere.center.x,eye.s+sphere.center.z)-sphere.radius;
      mesh.visible=dist<({far:238,wall:150,scree:46,grass:38})[kind];
      if(kind==='far'||full===ridge)mesh.geometry=dist>82?distantRock:full;
      mesh.castShadow=kind==='wall'&&dist<47;
    }
    h.swayInstances(root,time,wind);
    west.position.y=1+7*(1-T.MathUtils.smoothstep(Math.abs(p.s-64),4,16));
    trap.position.y=locked?0:6.19;
    arm.rotation.x=locked?.78:2.34;
    plazaGlow.intensity=64+4*Math.cos(time*2);
    lampLight.intensity=(flags.key?120:48)+6*Math.sin(time*4);
  };
}
