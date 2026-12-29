// F040 co-creation | AI assisted. Reuse the Floor 001 PBR library without changing it.
import * as T from 'three';
import {createTownPBRMaterials} from '../floor-001/town-assets.js';
import {precinct} from './meadow.js';
import {door} from './jaileum.mjs';

const V = T.Vector3;
const paint = (color, extras={}) => new T.MeshStandardMaterial({color,...extras});
const lit = (color,glow=false) => {
  const material=new T.MeshBasicMaterial({color});
  material.userData.halo=glow;
  return material;
};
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
// Animate only instance matrices belonging to suspended props.
export function swayInstances(scene,time,wind){
  for(const b of scene.userData.sway||[]){
    const {mesh,base,i,anchor,weight,scratch}=b;
    if(!mesh.visible)continue;
    const angle=Math.sin(time*2.3+anchor.z*.23)*weight*wind;
    scratch.makeRotationX(angle);
    scratch.setPosition(anchor.x,anchor.y,anchor.z);
    scratch.multiply(base);mesh.setMatrixAt(i,scratch);mesh.instanceMatrix.needsUpdate=true;
  }
}
function batch(group){
  group.updateMatrixWorld(true);
  const cache=new Map();
  group.traverse(o=>{
    if(!o.isMesh || o.material.transparent || !o.visible) return;
    const kind=o.geometry.userData.cluster;
    const cell=kind==='far'?112:kind==='wall'?72:46;
    const {x,z}=o.position;
    const chunk=kind?kind+':'+Math.floor(x/cell)+':'+Math.floor(z/cell):'';
    const key=o.geometry.uuid+o.material.uuid+chunk;
    if(!cache.has(key)) cache.set(key,[]);
    cache.get(key).push(o);
  });
  for(const list of cache.values()){
    if(list.length<3&&!list[0].geometry.userData.cluster)continue;
    const a=list[0], out=new T.InstancedMesh(a.geometry,a.material,list.length);
    list.forEach((v,i)=>{
      out.setMatrixAt(i,v.matrixWorld);
      let parent=v;
      while(parent&&!parent.userData.swayWeight)parent=parent.parent;
      if(parent){
        const anchor=parent.getWorldPosition(new T.Vector3());
        const base=new T.Matrix4().makeTranslation(-anchor.x,-anchor.y,-anchor.z).multiply(v.matrixWorld);
        (group.userData.sway??=[]).push({mesh:out,i,anchor,base,weight:parent.userData.swayWeight,scratch:new T.Matrix4()});
      }
      v.removeFromParent();
    });
    out.castShadow=a.castShadow;out.receiveShadow=true;
    const kind=a.geometry.userData.cluster;
    if(kind){
      out.computeBoundingSphere();out.castShadow=kind==='wall';
      (group.userData.clusters??=[]).push({mesh:out,kind});
    }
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
export {put, shape, box, sphere, paint, lit, beam, tile, batch, createTownPBRMaterials};
export function buildWorld(scene,wind,m=createTownPBRMaterials(wind)){
  const root=new T.Group();scene.add(root);
  const gold=paint(0xd69e51,{metalness:.36,roughness:.36});
  const iron=m.wroughtIronMat;
  const stone=tile(m.labyrinthStoneMat,2,2);
  const glow=lit(0xffe5a1,true);
  let n=40;
  const rand=()=> (n=n*16807%2147483647)/2147483647;
  scene.background=new T.Color(0xffe6c8);
  scene.fog=new T.FogExp2(0xbcd5d5,.012);
  const air={flash:{value:0},day:{value:1},warm:{value:0},angle:{value:0},mist:{value:0},rain:{value:0},drift:{value:0}};
  const sky = new T.Mesh(new T.SphereGeometry(280,36,24),new T.ShaderMaterial({
    uniforms:air,
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`varying vec3 d;
    uniform float flash,mist, rain, drift, day, warm, angle;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.78,37.32)))*4321.37);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec3 v=normalize(d);
      float sun=max(0.,dot(v,normalize(vec3(-cos(angle),sin(angle),-.46))));
      vec3 c=mix(vec3(.85,.90,.84),vec3(.10,.34,.61),smoothstep(-.04,.68,v.y));
      c+=vec3(1.,.64,.26)*(pow(sun,14.)*.56+pow(sun,750.)*2.);
      vec2 q=v.xz/max(.08,v.y+.12)*2.8+drift;
      float cover=.62*noise(q)+.26*noise(q*2.7)+.12*noise(q*6.);
      c=mix(c,vec3(1.,.98,.9),smoothstep(.49,.78,cover)*smoothstep(-.04,.12,v.y));
      c=mix(c,vec3(.59,.73,.76),mist*.87);
      c=mix(c,vec3(.10,.16,.24)*(.7+cover),rain*.94);
      c=mix(c,vec3(1.,.36,.12),warm*(1.-rain)*.54*(1.-abs(v.y)));
      c=mix(vec3(.013,.022,.068)+c*.065,c,day);
      gl_FragColor=vec4(c+vec3(.68,.8,1.)*flash,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  scene.add(sky);
  const ambient=new T.HemisphereLight(0xd9f2ff,0x8991a5,1.7);
  scene.add(ambient);
  const sun=put(scene,new T.DirectionalLight(0xffedd6,2.45),-35,52,-30);
  scene.add(sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-36,right:36,bottom:-42,top:42,near:.5,far:155});
  sun.shadow.normalBias=.028;sun.shadow.bias=-.00018;
  const updateGate=precinct(scene,m,{swayInstances,put,shape,box,sphere,paint,lit,batch,tile,beam,iron,gold});
  const rune=lit(0x8bfaff,true);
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
  for(const [s,r] of [[-4,2.5],[door-1.6,2.9]]){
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
  batch(root);
  // Reuse one line buffer; wrap drops locally so the rain moves with the camera.
  const drops=new Float32Array(1200*6);
  const seeds=Array.from({length:drops.length/6},()=>[rand()*36-18,rand()*21,rand()*36-18]);
  const geo=new T.BufferGeometry();
  const attr=new T.BufferAttribute(drops,3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',attr);
  const shower=new T.LineSegments(geo,new T.LineBasicMaterial({
    color:0xc0e1ff,transparent:true,opacity:.5,depthWrite:false
  }));
  shower.frustumCulled=false;scene.add(shower);
  const driftGeo=new T.BufferGeometry(),haze=[];
  for(let i=0;i<310;i++)haze.push(rand()*48-24,rand()*15,rand()*48-24);
  driftGeo.setAttribute('position',new T.Float32BufferAttribute(haze,3));
  const drift=new T.Points(driftGeo,new T.PointsMaterial({size:.041,color:0xffe6bd,transparent:true,opacity:.5,depthWrite:false}));
  scene.add(drift);
  const vapor=document.createElement('canvas');vapor.width=vapor.height=64;
  const ctx=vapor.getContext('2d'),fog=ctx.createRadialGradient(32,32,0,32,32,32);
  fog.addColorStop(0,'#c4d3de');fog.addColorStop(1,'#c4d3de00');ctx.fillStyle=fog;ctx.fillRect(0,0,64,64);
  const mistMat=new T.SpriteMaterial({map:new T.CanvasTexture(vapor),transparent:true,depthWrite:false});
  const wisps=Array.from({length:6},()=>put(scene,new T.Sprite(mistMat),0,0,0));
  const wings=new T.InstancedMesh(new T.ConeGeometry(.17,.85,3),paint(0x1e2635),16),bird=new T.Object3D();scene.add(wings);
  const sandDust=new T.BufferGeometry(),dust=[];
  for(let i=0;i<42;i++)dust.push(rand()-.5,rand()*.38,rand()-.5);
  sandDust.setAttribute('position',new T.Float32BufferAttribute(dust,3));
  const motes=new T.Points(sandDust,new T.PointsMaterial({size:.06,color:0xedcf9c,transparent:true,depthWrite:false}));
  scene.add(motes);
  const fair=new T.Color(0xb0c5d0),storm=new T.Color(0x536779);
  return (time,p,w,traveler=p,locked=false)=>{
    drift.position.set(p.x+5*Math.sin(time*.19),p.y,-p.s);drift.rotation.y=time*.035;
    mistMat.opacity=.06+.31*w.mist;
    wisps.forEach((o,i)=>{o.scale.set(21,5,1);o.position.set(p.x+((i*17+time*w.wind)%50)-25,p.y+1,-p.s+5-i*7)});
    wings.frustumCulled=false;
    for(let i=0;i<16;i++){
      const k=i%2?1:-1,t=time*.47+(i>>1)*.39;
      bird.position.set(p.x+19*Math.cos(t)+k*.33,14+i*.35,-p.s-22*Math.sin(t));
      bird.rotation.set(0,t,k*(1.44+.56*Math.sin(t*19)));bird.updateMatrix();wings.setMatrixAt(i,bird.matrix);
    }
    wings.instanceMatrix.needsUpdate=true;
    motes.position.set(traveler.x,traveler.y,-traveler.s);motes.rotation.y=time*2;
    motes.visible=w.dust>0;motes.material.opacity=.48*w.dust;
    updateGate(time,traveler,locked,w.wind,w.rain,w.flags,p);
    veil.uniforms.clock.value=time;
    sky.position.set(p.x,p.y,-p.s);
    air.mist.value=w.mist;air.rain.value=w.rain;air.drift.value=time*.018;
    scene.fog.density=Math.max(.006,w.fog-.006);
    scene.fog.color.copy(fair).lerp(storm,w.rain);
    const outside=T.MathUtils.smoothstep(p.s,54,76);
    sun.intensity=w.sun*(.5+.5*outside);ambient.intensity=1.52+.36*outside-.45*w.rain;
    air.day.value=w.light;air.warm.value=w.warmth;air.angle.value=w.angle;
    scene.environmentIntensity=.14+.46*w.light;
    sun.intensity*=.13+.87*w.light;ambient.intensity*=.27+.73*w.light;
    sun.color.set(0xfff3dc).lerp(new T.Color(0xff9442),(5400-w.kelvin)/2300);
    scene.fog.color.multiplyScalar(.14+.86*w.light);
    air.flash.value=matchMedia('(prefers-reduced-motion: reduce)').matches?0:w.lightning;
    ambient.intensity+=air.flash.value*3;
    shower.visible=w.rain>.015;
    if(shower.visible){
      shower.material.opacity=w.rain*.52;
      shower.position.set(p.x,p.y,-p.s);
      const shelter=p.s>=196&&p.s<222&&Math.abs(p.x+62)<4;
      for(let i=0;i<seeds.length;i++){
        const [a,b,z]=seeds[i],h=(b+time*14)%21;
        const x=((a+18+time*3.6)%36)-18;
        const y=shelter&&Math.abs(x)<4&&Math.abs(z)<4?10:16-h;
        attr.setXYZ(i*2,x,y,z);attr.setXYZ(i*2+1,x+.075,y-.32,z);
      }
      attr.needsUpdate=true;
    }
    sun.position.x=p.x-54*Math.cos(w.angle);sun.position.y=12+45*Math.max(.1,Math.sin(w.angle));sun.target.position.x=p.x;
    sun.position.z=-p.s-30;sun.target.position.z=-p.s;
  };
}
