// F040 co-creation | AI assisted. Reuse the Floor 001 PBR library without changing it.
import * as T from 'three';
import {createTownPBRMaterials, buildOrganicOakTree,
  buildLabyrinthCitadel, buildStreetLamp, buildMossyBoulder} from '../floor-001/town-assets.js';
import {buildMeadow} from './meadow.js';
import {fork,join,profile,crossing,door} from './routes.mjs';

const V = T.Vector3;
const paint = (color, extras={}) => new T.MeshStandardMaterial({color,...extras});
const lit = color => new T.MeshBasicMaterial({color});
function put(root,obj,x,y,z) {
  obj.position.set(x,y,z);
  root.add(obj);
  return obj;
}
function shape(root,geometry,material,...pos){
  const mesh = put(root,new T.Mesh(geometry,material),...pos);
  mesh.receiveShadow = mesh.castShadow = true;
  return mesh;
}
const cube = new T.BoxGeometry();
const orb = new T.SphereGeometry(1,16,12);
function box(root,m,x,y,z,w,h,d){
  const o = shape(root,cube,m,x,y,z);
  o.scale.set(w,h,d);
  return o;
}
function sphere(root,m,x,y,z,w,h,d){
  const o = shape(root,orb,m,x,y,z);
  o.scale.set(w,h,d);
  return o;
}
function beam(root,mat,a,b,r){
  const v = b.clone().sub(a);
  const middle = a.clone().lerp(b,.5);
  const o = box(root,mat,...middle.toArray(),r,r,v.length+.04);
  o.quaternion.setFromUnitVectors(new V(0,0,1),v.normalize());
  return o;
}
// Batch repeated solids, leaves and rail sections by geometry and material.
function batch(group){
  group.updateMatrixWorld(true);
  const cache=new Map();
  group.traverse(o=>{
    if(!o.isMesh || o.material.transparent || !o.visible) return;
    const key=o.geometry.uuid+o.material.uuid;
    if(!cache.has(key)) cache.set(key,[]);
    cache.get(key).push(o);
  });
  for(const list of cache.values()){
    if(list.length<3)continue;
    const a=list[0], out=new T.InstancedMesh(a.geometry,a.material,list.length);
    list.forEach((v,i)=>{out.setMatrixAt(i,v.matrixWorld);v.removeFromParent()});
    out.castShadow=a.castShadow;out.receiveShadow=true;
    group.add(out);
  }
}
function tile(base,x,y) {
  const m=base.clone();
  for(const name of ['map','normalMap']) if(m[name]){
    m[name]=m[name].clone();
    m[name].repeat.set(x,y);
    m[name].needsUpdate=true;
  }
  return m;
}
function strip(root,mat,start,end,edge){
  const pos=[],uv=[],faces=[];
  const count=Math.ceil((end-start)*2);
  for(let i=0;i<=count;i++){
    const s=start+(end-start)*i/count;
    for(const side of [-1,1]){
      const [x,y]=edge(s,side);
      pos.push(x,y,-s);uv.push((side+1)/2,i/count);
    }
    const j=i*2;
    if(i)faces.push(j-2,j-1,j,j,j-1,j+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(faces);g.computeVertexNormals();
  return shape(root,g,mat,0,0,0);
}
// Floor 040 owns its narrow plaza lots. The facade faces local -Z.
function plazaHouse(m,h,slate){
  const g=new T.Group(),wood=m.oakWoodMat,roof=slate?m.slateRoofMat:m.terracottaMat;
  const glass=m.windowGlassMat||m.warmLanternMat||m.brassMat;
  const cloth=slate?m.awningAzureMat:m.awningCrimsonMat;
  box(g,m.limestoneMat,0,1.75,0,8.6,3.5,6.6);
  box(g,m.tudorMat,0,(3.5+h)/2,0,9,h-3.5,7);
  for(const y of [3.48,h])box(g,wood,0,y,0,9.22,.28,7.24);
  for(const x of [-4.38,-1.46,1.46,4.38]){
    box(g,wood,x,(3.5+h)/2,-3.51,.21,h-3.5,.22);
    box(g,wood,x*.95,1.74,-3.31,.24,3.48,.26);
  }
  for(const side of [-1,1]){
    box(g,roof,0,h+1.1,side*1.94,9.68,.26,4.78).rotation.x=side*.56;
    for(let i=0;i<10;i++){
      box(g,m.tudorMat,side*4.43,h+i*.24,0,.15,.26,6.94-i*.69);
    }
    box(g,wood,side*4.55,h+1.22,0,.18,2.56,.18);
    box(g,wood,side*2.94,4.24,-3.6,2.28,.16,.6);
    box(g,glass,side*2.94,1.93,-3.33,1.92,1.52,.12);
    box(g,wood,side*2.94,1.93,-3.41,.1,1.6,.1);
  }
  box(g,wood,0,h+2.42,0,9.75,.22,.26);
  box(g,m.limestoneMat,2.83,h+1.67,1,.84,3.45,.86);
  box(g,wood,2.83,h+3.4,1,1.04,.22,1.04);
  for(const x of [-2.94,0,2.94]){
    const y=(h+3.5)/2;
    box(g,wood,x,y,-3.54,1.8,2.42,.18);
    box(g,glass,x,y,-3.65,1.51,2.12,.1);
    box(g,wood,x,y,-3.74,.09,2.17,.09);
    box(g,wood,x,y+.21,-3.74,1.55,.09,.09);
  }
  box(g,wood,0,1.35,-3.35,1.83,2.7,.19);
  box(g,cloth||roof,0,3.03,-3.96,2.85,.13,1.68).rotation.x=-.32;
  for(const y of [.48,2.21])box(g,m.wroughtIronMat,0,y,-3.47,1.77,.12,.06);
  sphere(g,m.brassMat,.58,1.33,-3.52,.09,.09,.09);
  return g;
}
export {put, shape, box, sphere, paint, lit, beam, tile, batch, createTownPBRMaterials};
export function buildWorld(scene,wind,m=createTownPBRMaterials(wind)){
  const root=new T.Group();scene.add(root);
  const gold=paint(0xd69e51,{metalness:.36,roughness:.36});
  const iron=m.wroughtIronMat;
  const stone=tile(m.labyrinthStoneMat,2,2);
  const glow=lit(0xffe5a1);
  let n=40;
  const rand=()=> (n=n*16807%2147483647)/2147483647;
  scene.background=new T.Color(0xffe6c8);
  scene.fog=new T.FogExp2(0xbcd5d5,.012);
  const air={mist:{value:0},rain:{value:0},drift:{value:0}};
  const sky = new T.Mesh(new T.SphereGeometry(280,36,24),new T.ShaderMaterial({
    uniforms:air,
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`varying vec3 d;
    uniform float mist, rain, drift;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.78,37.32)))*4321.37);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec3 v=normalize(d);
      float sun=max(0.,dot(v,normalize(vec3(-.55,.39,-1.))));
      vec3 c=mix(vec3(.85,.90,.84),vec3(.10,.34,.61),smoothstep(-.04,.68,v.y));
      c+=vec3(1.,.64,.26)*(pow(sun,14.)*.56+pow(sun,750.)*2.);
      vec2 q=v.xz/max(.08,v.y+.12)*2.8+drift;
      float cover=.62*noise(q)+.26*noise(q*2.7)+.12*noise(q*6.);
      c=mix(c,vec3(1.,.98,.9),smoothstep(.49,.78,cover)*smoothstep(-.04,.12,v.y));
      c=mix(c,vec3(.59,.73,.76),mist*.87);
      c=mix(c,vec3(.10,.16,.24)*(.7+cover),rain*.94);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  scene.add(sky);
  const ambient=new T.HemisphereLight(0xd9f2ff,0xa9a38a,1.7);
  scene.add(ambient);
  const sun=put(scene,new T.DirectionalLight(0xffe1b0,2.45),-35,52,-30);
  scene.add(sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-36,right:36,bottom:-42,top:42,near:.5,far:155});
  sun.shadow.normalBias=.028;sun.shadow.bias=-.00018;
  // Scaled cutaway at the open edge. A structural spine joins the two floors.
  const steel=paint(0x405467),skyStone=paint(0x8a999b),pale=paint(0xe4d7b6);
  const halo=lit(0xffcc7b),ice=lit(0x84edff);
  const cap=put(root,new T.Group(),0,0,-(door+18));
  function tier(r,y,h,material,lower=r){
    const part=shape(cap,new T.CylinderGeometry(r,lower,h,72),material,0,y,0);
    part.castShadow=false;return part;
  }
  tier(door+70,65,6,steel,door+66);
  for(let r=343;r<door+66;r+=34){
    tier(r,61,2.4,steel,r-1.5);
    tier(r-.7,59.75,.2,halo);
  }
  for(const [r,y] of [[309,61],[278,60],[248,59],[216,58],[191,57],[168,48],[140,47],[111,46],[84,46],[61,46],[38,45],[23,42]]){
    tier(r,y,2.4,steel,r-1.5);
    tier(r-.7,y-1.25,.2,halo);
    tier(r-1.2,y-1.7,.8,skyStone,r-2.1);
  }
  for(let j=0;j<56;j++){
    const unit=put(cap,new T.Group(),0,0,0);unit.rotation.y=j*Math.PI/28;
    box(unit,steel,0,56,(door+224)/2,2.1,3.6,door-96).castShadow=false;
    const strut=box(unit,steel,0,45.6,88,1.8,3.6,155);strut.castShadow=false;
    for(const r of [36,59,82,109,138]){
      box(unit,skyStone,0,43.6,r,2.4,1.7,3).castShadow=false;
      box(unit,halo,0,42.7,r,1.4,.16,1.2).castShadow=false;
    }
  }
  tier(9,31,62,skyStone,13);
  for(const y of [12,21,32,39]){
    const r=15-y*.095;
    tier(r,y,1.3,steel,r-.6);tier(r,y+.81,.25,halo);
  }
  for(let i=0;i<24;i++){
    const pier=put(cap,new T.Group(),0,0,0);pier.rotation.y=Math.PI*i/12;
    box(pier,pale,0,24,11,1,42,1.9).rotation.x=-.082;
    box(pier,ice,0,26.5,11.87,.28,7,.34).rotation.x=-.082;
    beam(pier,steel,new V(0,31,10),new V(0,44,28),1.65);
    beam(pier,pale,new V(0,25,11),new V(0,41,19),.88);
  }
  // The landing pad stays flush with the plaza stones.
  for(const [radius,width,material] of [[3.8,.13,gold],[3.57,.035,ice],[3.4,.05,gold],[2.3,.043,ice]]){
    shape(root,new T.RingGeometry(radius-width,radius,96),material,0,.018,-3).rotation.x=-Math.PI/2;
  }
  for(let i=0;i<48;i++){
    const band=put(root,new T.Group(),0,.028,-3);band.rotation.y=i*Math.PI/24;
    box(band,i%4?gold:ice,0,0,3.09,i%4?.045:.14,.018,i%4?.17:.49);
    if(i%4===0)box(band,gold,0,.01,2.65,.22,.016,.22).rotation.y=.785;
  }
  const grass=tile(m.boulderMat,14,30);
  grass.color.set(0x829e64);
  const sand=tile(m.boulderMat,2,14);sand.color.set(0xc5b297);
  box(root,grass,0,-4.25,-door/2,320,2,door+150);
  for(const [s,len] of [[4,36],[join+18,36]]){
    box(root,tile(m.plazaCobbleMat,6,9),0,-2,-s,34,4,len);
    for(const side of [-1,1])box(root,stone,side*9.6,.31,-s,1,.62,len);
  }
  // A tilted road and a stream bed have separate meshes and collision surfaces.
  for(const lane of ['creek','bridge']){
    const high=lane==='bridge';
    const edge=(s,side)=>{const p=profile(s,lane);return [p.x+side*p.width,p.y]};
    strip(root,high?tile(m.plazaCobbleMat,1.3,16):sand,fork,join,edge);
    for(const side of [-1,1]){
      const point=(s,h)=>{const [x,y]=edge(s,side);return new V(x,y+h,-s)};
      const sideMat=high?stone:grass;
      const wall=strip(root,sideMat,fork,join,(s,k)=>{
        const [x,y]=edge(s,side);
        return [x,k===side?(high?y-.75:-3.3):y];
      });
      wall.material.side=T.DoubleSide;
      if(!high)continue;
      for(let s=fork+6;s<join-6;s+=2){
        beam(root,stone,point(s,-.13),point(s+2,-.13),.36);
        beam(root,iron,point(s,.84),point(s+2,.84),.09);
        const pt=point(s,.36);
        box(root,iron,...pt.toArray(),.14,1.05,.14);
        if(s%4===0) sphere(root,gold,pt.x,pt.y+.57,-s,.12,.12,.12);
      }
    }
    if(high){
      const under=strip(root,stone,fork,join,(s,k)=>{const [x,y]=edge(s,k);return [x,y-.75]});
      under.material.side=T.DoubleSide;
    }
  }
  for(const offset of [10,18,26,42,50,58]){
    const s=fork+offset;
    const {x,y}=profile(s,'bridge');
    box(root,stone,x,(y-4)/2,-s,2.1,y+3,2.4);
    box(root,iron,x,y-1.05,-s,3.8,.55,2.8);
  }
  const waterMat=paint(0x418c91,{roughness:.21,metalness:.14,transparent:true,opacity:.9});
  const water=strip(root,waterMat,fork,join,(s,k)=>{
    const p=profile(s,'creek');return [p.x+p.width+2.25+k*3,p.y+.017];
  });
  water.castShadow=false;
  const ripples=[];
  const foam=lit(0xa9e2d9);
  for(let i=0;i<125;i++){
    const s=fork+7+rand()*55,p=profile(s,'creek');
    const ripple=box(scene,foam,p.x+4+rand()*4,p.y+.04,-s,.08+rand()*.58,.012,.026);
    ripple.castShadow=false;ripples.push(ripple);
  }
  for(const k of [-1,1]){
    box(root,stone,k*3.4,1.82,-crossing,1.25,10,1.6);
    box(root,iron,k*3.4,6.8,-crossing,1.53,.6,2);
  }
  box(root,stone,0,7.23,-crossing,8.1,.55,2);
  // Canvas awnings mark the two trades along the outer edges of the landing.
  const oak=paint(0x704328),edgeWood=paint(0xbb8149),cream=paint(0xffe3ab);
  const produce=[0xe1a134,0xaac54c,0xa83129,0x8a4e98].map(c=>paint(c));
  const fruit=new T.IcosahedronGeometry(.104,1);
  for(const side of [-1,1]){
    const fabric=paint(side<0?0xb94d36:0x2c8481);
    for(const s of [7,15.8]){
      const stand=put(root,new T.Group(),8.45*side,0,-s);
      stand.rotation.y=-side*Math.PI/2;
      for(const k of [-1,1]){
        box(stand,oak,1.76*k,1.38,.39,.10,2.76,.10);
        beam(stand,edgeWood,new V(k*1.76,1.96,.43),new V(k*1.76,2.86,-.61),.089);
        box(stand,gold,1.76*k,2.32,.39,.135,.075,.135);
      }
      for(let i=-4;i<=4;i++){
        const cloth=i%2?cream:fabric;
        const roof=box(stand,cloth,i*.458,2.84,-.33,.462,.068,2.57);
        roof.rotation.x=.29;
        box(stand,cloth,i*.458,2.34,.905,.46,.28,.05);
        box(stand,gold,i*.458,2.21,.938,.46,.027,.015);
      }
      box(stand,oak,0,.474,0,3.5,.926,.86);
      for(const y of [.16,.49,.82])box(stand,edgeWood,0,y,.45,3.48,.286,.065);
      for(let k=0;k<4;k++){
        const bin=put(stand,new T.Group(),(k-1.5)*.844,1.01,0);
        bin.rotation.x=.16;
        box(bin,oak,0,0,0,.816,.18,.846);
        box(bin,edgeWood,0,.086,.418,.815,.16,.052);
        for(let j=0;j<13;j++){
          const n=j%9,top=j>=9;
          shape(bin,fruit,produce[(k+(side>0?1:0))%4],top?j%2*.21-.105:n%3*.21-.21,
            top?.33:.17,top?Math.floor((j-9)/2)*.21-.105:Math.floor(n/3)*.21-.21);
        }
      }
    }
  }
  // Buildings face the plaza; the approach narrows between two guild banners.
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const house=plazaHouse(m,7.6+rand()*2.3,i%2===1);
      put(root,house,side*13.5,0,4-10*i).rotation.y=side*Math.PI/2;
    }
    for(const s of [-5,5,16,join+3,join+12]){
      put(root,buildStreetLamp(m),side*8.65,0,-s).rotation.y=side===1?Math.PI:0;
    }
    const flag=paint(side<0?0x9f422f:0x146068,{side:T.DoubleSide});
    for(const s of [9,21,join+6]){
      const x=side*(s===21?7.4:9);
      box(root,iron,x,4,-s,.15,8,.15);
      box(root,gold,x,7.4,-s,2.3,.1,.1);
      box(root,flag,x,5.65,-s,1.75,3.4,.07);
      box(root,gold,x,5.7,-s+.05,.82,.82,.05).rotation.z=.785;
      box(root,flag,x,5.7,-s+.09,.56,.56,.045).rotation.z=.785;
      sphere(root,gold,x,8,-s,.16,.2,.16);
    }
    for(const s of [11,20]){
      const x=side*(s===11?7.6:6.7);
      box(root,stone,x,1.6,-s,.9,3.2,.9);
      box(root,gold,x,3.16,-s,1.06,.14,1.06);
      shape(root,new T.OctahedronGeometry(.47),ice,x,3.96,-s).scale.y=1.57;
    }
  }
  const tower=put(root,buildLabyrinthCitadel(m),0,0,-(door+17));
  tower.rotation.y=Math.PI;
  const rune=lit(0x95f7fd);
  for(const part of tower.children){
    if(part.geometry?.parameters.arc===Math.PI)part.material=gold;
  }
  // Fluted jambs with a pair of lanterns frame the lower gate.
  for(const side of [-1,1]){
    const x=4.23*side;
    box(root,iron,x,4.5,-door-.5,1.14,9,1.24);
    for(const y of [.4,1.5,6.7,8.8]){
      box(root,stone,x,y,-door-.5,1.6,.58,1.58);
      box(root,gold,x,y+.3,-door-.5,1.7,.09,1.66);
    }
    box(root,gold,x,4.08,-door+.15,.36,4.53,.13);
    box(root,rune,x,4.08,-door+.25,.074,4.53,.13);
    const gem=shape(root,new T.OctahedronGeometry(.47),rune,x,4.08,-door+.38);
    gem.scale.y=2.12;
    box(root,gold,x,4.08,-door+.24,1,1,.1).rotation.z=Math.PI/4;
  }
  const veil=new T.ShaderMaterial({
    uniforms:{clock:{value:0}},side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float clock;
      void main(){
        float r=length(v);
        float wave=sin(r*32.-clock*1.6+sin(v.y*6.+clock)*1.8);
        float glow=pow(r,6.)+.15*wave+.14*sin(15.*v.x+clock+wave);
        vec3 col=mix(vec3(.005,.06,.13),vec3(.19,1.,1.),clamp(glow+.19,0.,1.));
        gl_FragColor=vec4(col,.90);
        #include <colorspace_fragment>
      }`
  });
  for(const [s,r] of [[-4,2.5],[door,2.9]]){
    for(const [rad,mat] of [[r+.3,iron],[r,gold],[r-.2,rune]])
      shape(root,new T.TorusGeometry(rad,mat===iron?.32:.065,10,80),mat,0,2.25,-s);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      box(root,glow,r*Math.cos(a),2.25+r*Math.sin(a),-s+.23,.2,.2,.1).rotation.z=a+.78;
    }
    const gate=shape(root,new T.CircleGeometry(r-.2,80),veil,0,2.25,-s);
    gate.castShadow=false;
    gate.receiveShadow=false;
  }
  // Break up the silhouette of the valley with several layers of wooded cliffs.
  const ridge=new T.DodecahedronGeometry(1,0);
  const shale=[0x65796e,0x78817c,0x626e72,0x576e6d].map(color=>paint(color,{flatShading:true}));
  const rocks=Array.from({length:5},(_,i)=>buildMossyBoulder(m,i+5));
  const trees=Array.from({length:4},(_,i)=>buildOrganicOakTree(m,i+9));
  for(const side of [-1,1]){
    for(let i=0;i<54;i++){
      const s=i<10?rand()*30-15:fork+rand()*109, x=side*(23+rand()*26);
      const h=rand()*10+(Math.abs(x)-20)*.64;
      const b=shape(root,ridge,shale[i%4],x,-4,-s);
      b.scale.set(6.4,h+7,7.2);
      b.rotation.y=rand()*3;
    }
    for(let i=0;i<24;i++){
      const s=i<5?i*6-9:fork+(i-5)*6;
      const x=side*(17+rand()*5);
      const tree=put(root,trees[i%4].clone(),x,-3.3,-s);
      tree.scale.setScalar(1.7+rand()*1.6);
      tree.rotation.y=rand()*6;
    }
    for(let i=0;i<35;i++){
      const s=fork+9+rand()*50;
      const p=profile(s,'creek');
      const x=p.x+side*(side<0?6.8:10)+side*rand()*1.6;
      const bridge=profile(s,'bridge');
      if(Math.abs(x-bridge.x)<bridge.width+4 && bridge.y<4)continue;
      const b=put(root,rocks[i%5].clone(),x,p.y-1.3,-s);
      b.scale.set(1,1+rand()*1.7,1.45);
    }
  }
  const grassGeo=new T.ConeGeometry(.047,.52,4);
  const reeds=new T.InstancedMesh(grassGeo,paint(0x91ae59),2400);
  const stub=new T.Object3D();
  for(let i=0;i<2400;i++){
    const s=fork+rand()*(join-fork),p=profile(s,'creek');
    stub.position.set(p.x-(p.width-rand()*.73),p.y+.12,-s);
    stub.rotation.set(rand()-.5,rand()*6,rand()-.5);
    stub.scale.setScalar(.32+rand());
    stub.updateMatrix();reeds.setMatrixAt(i,stub.matrix);
  }
  root.add(reeds);
  // Tiny blossoms on the two banks, batch by petal colour.
  const petal=new T.IcosahedronGeometry(.069,0);
  const blooms=[0xffcf45,0xf1ece4,0x9d7bc6].map(c=>paint(c));
  for(let i=0;i<125;i++){
    const s=fork+8+rand()*53,p=profile(s,'creek'),x=p.x-p.width+rand()*.74;
    for(let k=0;k<3;k++)shape(root,petal,blooms[i%3],x+rand()*.25,p.y+.20+rand()*.15,-s+rand()*.32);
  }
  batch(root);
  const meadow=buildMeadow(scene,wind,{put,shape,box,sphere,beam,paint,lit,batch,stone,iron,gold,oak,cream});
  // Reuse one line buffer; wrap drops locally so the rain moves with the camera.
  const drops=new Float32Array(780*6);
  const seeds=Array.from({length:drops.length/6},()=>[rand()*36-18,rand()*21,rand()*36-18]);
  const geo=new T.BufferGeometry();
  const attr=new T.BufferAttribute(drops,3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',attr);
  const shower=new T.LineSegments(geo,new T.LineBasicMaterial({
    color:0xc0e1ff,transparent:true,opacity:.5,depthWrite:false
  }));
  shower.frustumCulled=false;scene.add(shower);
  const fair=new T.Color(0xc7dddd),storm=new T.Color(0x536779);
  const damp=new T.Color(0x879490),dry=sand.color.clone();
  return (time,p,w)=>{
    meadow(time,p);
    veil.uniforms.clock.value=time;
    sky.position.set(p.x,p.y,-p.s);
    air.mist.value=w.mist;air.rain.value=w.rain;air.drift.value=time*.018;
    scene.fog.density=Math.max(.006,w.fog-.006);
    scene.fog.color.copy(fair).lerp(storm,w.rain);
    sun.intensity=w.sun;ambient.intensity=1.89-.55*w.rain;
    sand.color.copy(dry).lerp(damp,w.rain);
    waterMat.roughness=.21+.42*w.rain;
    shower.visible=w.rain>.015;
    if(shower.visible){
      shower.material.opacity=w.rain*.52;
      shower.position.set(p.x,p.y,-p.s);
      const shelter=p.lane==='creek'&&Math.abs(p.s-crossing)<4;
      for(let i=0;i<seeds.length;i++){
        const [a,b,z]=seeds[i],h=(b+time*14)%21;
        const x=((a+18+time*3.6)%36)-18;
        const y=shelter&&Math.abs(x)<4&&Math.abs(z)<4?10:16-h;
        attr.setXYZ(i*2,x,y,z);attr.setXYZ(i*2+1,x+.075,y-.32,z);
      }
      attr.needsUpdate=true;
    }
    sun.position.x=p.x-35;sun.target.position.x=p.x;
    sun.position.z=-p.s-30;sun.target.position.z=-p.s;
    for(const [i,r] of ripples.entries())r.scale.x=.18+.15*Math.sin(time*2+i);
  };
}
