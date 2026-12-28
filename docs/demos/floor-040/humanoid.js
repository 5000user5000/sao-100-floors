// Floor 040. Decode the community GLBs once, share buffers, animate each actor independently.
import * as T from 'three';
import {getSmartGltfLoader} from '../floor-001/glb-rig-loader.js';
import {MeshoptSimplifier} from 'meshopt-simplifier';
import {box,shape,paint,lit} from './world.js';
import {scout} from './figures.js';
import {arts} from './encounter.mjs';
import {clamp} from './jaileum.mjs';

const roster=['player_swordsman.glb','ally_rapier_fencer.glb'];
const templates=[];
const ramp=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const sides=['Left','Right'];
const colors=[0x117c89,0xae4c31,0x705297,0x42734e,0x2a5379,0xbd822e];
export const height=i=>templates[i%2]?.height||1.94;

// Weld normal splits without welding UV seams. Skin weights are evaluated in bind space.
function simplify(mesh,H){
  mesh.updateWorldMatrix(true,false);
  const src=mesh.geometry,xyz=src.attributes.position,uv=src.attributes.uv;
  const pos=[],tex=[],table=new Map(),lookup=new Uint32Array(xyz.count);
  const v=new T.Vector3(),bounds=new T.Box3().setFromObject(mesh,true);
  const center=bounds.getCenter(new T.Vector3()),scale=H/(bounds.max.y-bounds.min.y);
  center.y=bounds.min.y;
  for(let i=0;i<xyz.count;i++){
    v.fromBufferAttribute(xyz,i);
    const u=uv.getX(i),w=uv.getY(i),key=[v.x,v.y,v.z,u,w].join(',');
    if(!table.has(key)){
      table.set(key,pos.length/3);
      v.applyMatrix4(mesh.matrixWorld).sub(center).multiplyScalar(scale);
      pos.push(v.x,v.y,v.z);tex.push(u,w);
    }
    lookup[i]=table.get(key);
  }
  const index=Uint32Array.from(src.index.array,i=>lookup[i]);
  return (target)=>{
    const [ids]=MeshoptSimplifier.simplify(index,new Float32Array(pos),3,Math.min(index.length,target*3),.04);
    const out=new T.BufferGeometry(),points=[],coords=[],remap=new Map();
    const triangles=Array.from(ids,i=>{
      if(!remap.has(i)){
        remap.set(i,points.length/3);points.push(pos[i*3],pos[i*3+1],pos[i*3+2]);coords.push(tex[i*2],tex[i*2+1]);
      }
      return remap.get(i);
    });
    out.setIndex(triangles);out.setAttribute('position',new T.Float32BufferAttribute(points,3));
    out.setAttribute('uv',new T.Float32BufferAttribute(coords,2));out.computeVertexNormals();
    return out;
  };
}

function skeleton(root,H,ally){
  const bones=[],nodes={},offsets={};
  function add(parent,name,x,y,z){
    const b=new T.Bone();b.name=name;nodes[name]=b;bones.push(b);
    const p=new T.Vector3(x*H,y*H,z*H);offsets[name]=p;
    b.position.copy(p);if(parent)b.position.sub(offsets[parent]);
    (nodes[parent]||root).add(b);
  }
  add(null,'Hips',0,.49,.02);add('Hips','Spine',0,.58,.02);
  add('Spine','Chest',0,.68,.015);add('Chest','Neck',0,.79,.012);
  add('Neck','Head',0,.832,.013);
  for(const [i,s] of sides.entries()){
    const k=i===0?1:-1;
    add('Chest',s+'Shoulder',k*.052,.755,.02);
    add(s+'Shoulder',s+'Arm',k*.102,.748,.02);
    add(s+'Arm',s+'ForeArm',k*(ally?.20:.171),ally?.636:.61,.024);
    add(s+'ForeArm',s+'Hand',k*(ally?.274:.237),ally?.54:.494,.028);
    add('Hips',s+'UpLeg',k*.055,.47,.022);
    add(s+'UpLeg',s+'Leg',k*(ally?.078:.088),.26,.032);
    add(s+'Leg',s+'Foot',k*(ally?.09:.102),.049,.008);
    add(s+'Foot',s+'ToeBase',k*.1,.022,.075);
  }
  return {bones,nodes};
}

function skin(geo,H,ally){
  const {bones}=skeleton(new T.Group(),H,ally);
  const id=Object.fromEntries(bones.map((b,i)=>[b.name,i]));
  const points=geo.attributes.position,indices=[],weights=[];
  for(let i=0;i<points.count;i++){
    const x=points.getX(i)/H,y=points.getY(i)/H,z=points.getZ(i)/H;
    const ax=Math.abs(x),s=x>0?'Left':'Right';
    const blend=(a,b,t)=>{indices.push(id[a],id[b],0,0);weights.push(1-t,t,0,0)};
    const armLine=.086+(.723-y)*(ally?.598:.42);
    if(y>(ally?.477:.41)&&y<.79&&ax>armLine&&ax>.077&&z>-.068){
      const elbow=ally?.636:.61,wrist=ally?.54:.494;
      if(y<wrist+.023)blend(s+'ForeArm',s+'Hand',1-ramp(wrist-.023,wrist+.023,y));
      else if(y<elbow+.054)blend(s+'Arm',s+'ForeArm',1-ramp(elbow-.054,elbow+.054,y));
      else blend('Chest',s+'Arm',ramp(-.008,.036,ax-armLine)*(1-ramp(.744,.79,y)));
    }else if(y>.808)blend('Neck','Head',ramp(.808,.838,y));
    else if(y>.745)blend('Chest','Neck',ramp(.762,.808,y));
    else if(y>.59)blend('Spine','Chest',ramp(.59,.69,y));
    else if(y>.48)blend('Hips','Spine',ramp(.48,.59,y));
    else if(y>.31)blend('Hips',s+'UpLeg',(1-ramp(.35,.48,y))*ramp(0,.058,ax));
    else if(y>.09)blend(s+'UpLeg',s+'Leg',1-ramp(.207,.31,y));
    else blend(s+'Leg',s+'Foot',1-ramp(.033,.09,y));
  }
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  return geo;
}

export async function prepareActors(){
  const packed=document.getElementById('models040');
  const embedded=packed&&JSON.parse(packed.textContent);
  const base='../floor-001/models/';
  const request=async file=>{
    const r=await fetch(base+file,{signal:AbortSignal.timeout(15000)});
    if(!r.ok)throw new Error(file+' '+r.status);return r;
  };
  const names=embedded?Object.keys(embedded):(await (await request('manifest.json')).json()).enabled;
  await MeshoptSimplifier.ready;
  const results=await Promise.allSettled(roster.map(async (name,i)=>{
    if(!names.includes(name))return;
    const bytes=embedded?Uint8Array.from(atob(embedded[name]),c=>c.charCodeAt(0)).buffer:await (await request(name)).arrayBuffer();
    const gltf=await getSmartGltfLoader().parseAsync(bytes,base);
    const mesh=gltf.scene.getObjectByProperty('isMesh',true);
    if(!mesh||mesh.isSkinnedMesh)throw new Error('Unexpected rig in '+name);
    const H=i?1.62:1.72,build=simplify(mesh,H),mat=mesh.material;
    mat.side=T.FrontSide;mat.normalScale.setScalar(.66);mat.map.anisotropy=4;
    templates[i]={height:H,mat,main:skin(build(27800),H,i),crowd:skin(build(8500),H,i)};
    mesh.geometry.dispose();
  }));
  for(const r of results)if(r.status==='rejected')console.warn('使用備用模型',r.reason);
  if(packed)packed.remove();
}

// Recolour the local costumes in the material, keeping the shared textures unmodified.
function outfit(base,H,index){
  const mat=base.clone(),color=new T.Color(colors[index]);
  mat.customProgramCacheKey=()=>String(H);
  mat.onBeforeCompile=shader=>{
    shader.uniforms.trim={value:color};
    shader.vertexShader='varying vec3 rest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest=position/'+H.toFixed(2)+';');
    shader.fragmentShader='varying vec3 rest;uniform vec3 trim;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec3 c=diffuseColor.rgb;
      float value=dot(c,vec3(.299,.587,.114));
      float warm=smoothstep(.035,.135,c.r-c.b);
      float cloth=1.-smoothstep(.765,.82,rest.y);
      float accent=smoothstep(.02,.12,c.r-c.g);
      vec3 dyed=trim*(.35+value*2.)+c*.38;
      float mask=clamp((1.-smoothstep(.055,.28,value))*.86+accent,0.,1.);
      c=mix(c,dyed,mask*cloth*smoothstep(.11,.32,rest.y));
      float hair=smoothstep(.785,.86,rest.y)*(1.-warm)*(1.-smoothstep(.07,.28,value));
      c=mix(c,vec3(.115,.062,.16)+value*1.4,hair*.7);
      ${index%2?`float locks=max(smoothstep(.924,.95,rest.y),max(smoothstep(.032,.058,abs(rest.x)),1.-smoothstep(.012,.034,rest.z)));
      float fringe=smoothstep(.11,.23,c.r-c.b)*(1.-smoothstep(.32,.58,c.b));
      locks=max(locks,fringe);
      float crown=smoothstep(.785,.809,rest.y);
      c=mix(c,vec3(.022,.064,.17)+vec3(.30,.51,.84)*value,locks*crown);
      c=mix(c,vec3(.04,.09,.20)+.18*value,cloth*smoothstep(.38,.69,value)*.96);
      if((rest.z<-.049&&rest.y>.545)||(abs(rest.x)<.097&&abs(rest.x)>.038&&rest.z>.082&&rest.y>.605&&rest.y<.8&&accent>.44))c=vec3(.022,.064,.17)+vec3(.30,.51,.84)*value;`:
      `c=mix(c,vec3(.025,.033,.045)+.12*value,smoothstep(.174,.205,abs(rest.x))*(1.-smoothstep(.48,.523,rest.y)));`}
      diffuseColor.rgb=c;
      `).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor*=.42;`);
  };
  return mat;
}

export function actor(index=0){
  const ally=index%2===1,template=templates[index%2];
  if(!template)return scout(index?colors[index]:undefined);
  const H=template.height,root=new T.Group(),pivot=new T.Group();
  root.add(pivot);
  const {bones,nodes:b}=skeleton(pivot,H,ally),sockets={};
  const mesh=new T.SkinnedMesh(index>1?template.crowd:template.main,outfit(template.mat,H,index));
  mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;
  pivot.add(mesh);root.updateMatrixWorld(true);mesh.bind(new T.Skeleton(bones));
  function socket(parent,name,x,y,z){
    const obj=new T.Group();obj.name=name;obj.position.set(x*H,y*H,z*H);
    b[parent].add(obj);sockets[name]=obj;return obj;
  }
  const hand=socket('RightHand','socket_weapon_r',ally?-.022:-.019,ally?-.02:-.034,.012);
  socket('LeftHand','socket_weapon_l',.02,-.03,.012);
  const back=socket('Chest','socket_back_sheath',0,-.044,-.131);
  const hip=socket('Hips','socket_hip_sheath',.141,0,.018);
  const cape=socket('Chest','socket_cape_root',0,.067,-.103);
  const trim=paint(colors[index]),gold=paint(0xefbd68,{metalness:.25}),dark=paint(0x112335);
  const steel=paint(0xb9dcf0,{metalness:.27,roughness:.29,emissive:0x71efff,emissiveIntensity:0});
  const sheath=ally?hip:back;
  if(ally)hip.rotation.x=1.14;else back.rotation.z=-.63;
  const w=ally?.041:.064;
  box(sheath,dark,0,-.125,0,w,.95,.041);
  for(const y of [-.59,.24,.34])box(sheath,gold,0,y,0,w+.011,.024,.054);
  const sword=new T.Group(),blade=new T.Group();sword.add(blade);
  box(sword,dark,0,.02,0,.035,.25,.035);
  for(let i=0;i<4;i++)box(sword,gold,0,-.055+i*.052,0,.039,.009,.04);
  box(sword,gold,0,.144,0,ally?.15:.255,.024,.056);
  const gem=shape(sword,new T.OctahedronGeometry(.035),lit(0x8afaff),0,-.119,0);
  gem.scale.y=1.4;
  box(blade,steel,0,.592,0,w*.72,.88,.019);
  shape(blade,new T.ConeGeometry(w*.37,.11,4),steel,0,1.083,0);
  // Folded cowl and brass brooch use neck space, independent of the animated hem.
  const fabric=paint(ally?0x283c60:colors[index]);
  for(let i=0;i<3;i++){
    const fold=shape(b.Neck,new T.CylinderGeometry(.117-i*.007,.129-i*.007,.047,24),i===0?dark:fabric,0,-.024+i*.027,.012);
    fold.rotation.z=.095*(i-1);fold.scale.z=1.05;
  }
  shape(b.Neck,new T.OctahedronGeometry(.022),gold,.071,-.012,.116);
  if(index===3){
    const felt=paint(0x976431);
    shape(b.Head,new T.CylinderGeometry(.149,.18,.097,24),felt,0,H*.153,-.026);
    shape(b.Head,new T.CylinderGeometry(.235,.236,.017,32),felt,0,H*.128,-.026);
    shape(b.Head,new T.CylinderGeometry(.171,.18,.027,24),trim,0,H*.14,-.026);
    shape(b.Head,new T.OctahedronGeometry(.025),gold,.105,H*.141,.115);
  }
  const pin=shape(cape,new T.OctahedronGeometry(.045),gold,0,0,0);
  pin.scale.z=.42;
  for(const k of [-1,1]){
    const tail=box(cape,trim,k*.036,-.172,0,.065,.35,.013);tail.rotation.z=k*.11;
    box(cape,gold,k*.055,-.32,-.009,.065,.012,.012).rotation.z=k*.11;
  }
  const shade=shape(root,new T.CircleGeometry(.299,28),new T.MeshBasicMaterial({color:0x0e1629,transparent:true,opacity:.29,depthWrite:false}),0,.024,0);
  shade.rotation.x=-Math.PI/2;shade.castShadow=false;
  // Let the skinned silhouette cast shadows, not every buckle and seam.
  const trimShadow=o=>{if(o.isMesh&&!o.isSkinnedMesh)o.castShadow=false};
  root.traverse(trimShadow);sword.traverse(trimShadow);
  return {root,sockets,pose(t,stride,walk,combat=null,wind=0,greeting=0){
    const h=combat,active=!!h,breathe=Math.sin(t*2.2+index)*.009;
    const gait=Math.sin(stride)*walk;
    const roll=h?.roll?1-h.roll/.38:0;
    pivot.rotation.x=2*Math.PI*roll;
    const half=H*.47;
    pivot.position.set(0,half*(1-Math.cos(pivot.rotation.x))-.29*Math.sin(roll*Math.PI),-half*Math.sin(pivot.rotation.x));
    b.Hips.position.y=H*(.49+.013*walk*Math.abs(Math.sin(stride)));
    b.Hips.rotation.y=.068*gait;
    b.Spine.rotation.set(.06*walk+breathe+.53*Math.sin(roll*Math.PI),-.09*gait,0);
    b.Chest.rotation.set(.038*walk+breathe,0,0);
    b.Head.rotation.set(-.08*walk-breathe,.063*Math.sin(t*.74+index)*(1-walk),0);
    cape.rotation.x=.18+.35*walk+.043*Math.sin(t*3+wind)+Math.min(.14,wind*.015);
    for(const [i,side] of sides.entries()){
      const k=i===0?1:-1,raised=Math.max(0,k*Math.cos(stride))*walk;
      b[side+'UpLeg'].rotation.x=.405*k*gait-.24*raised-1.18*Math.sin(roll*Math.PI);
      b[side+'Leg'].rotation.x=.59*raised+1.5*Math.sin(roll*Math.PI);
      b[side+'Foot'].rotation.x=-.27*k*gait-.21*raised;
      b[side+'Arm'].rotation.set(-.32*k*gait-.035,0,-k*(ally?.61:.35));
      b[side+'ForeArm'].rotation.set(-.17-.11*walk,0,0);
    }
    if(greeting){
      b.Head.rotation.x+=greeting*.13;
      b.LeftArm.rotation.x-=greeting*.47;
      b.LeftForeArm.rotation.x-=greeting*.84;
    }
    const parent=active?hand:sheath;
    if(sword.parent!==parent)parent.add(sword);
    sword.position.set(0,active?0:.49,0);
    sword.rotation.set(active?1.73:0,0,active?-.1:Math.PI);
    blade.visible=active;
    if(active){
      const combo=h.move==='combo',age=h.age||0;
      const move=h.move==='slash'||combo;
      const end=arts[h.move]?.hits.at(-1)??0;
      const guard=h.guard||h.parry>0;
      const charge=move?clamp(age/arts[h.move].charge,0,1):0;
      const cut=move?charge*clamp(1-(age-end)/.28,0,1):0;
      const arc=combo?Math.cos((age-.105)*Math.PI/.291):Math.cos((age-.07)*Math.PI/.26);
      b.Chest.rotation.y=cut*arc*.46+(guard?-.24:0);
      b.RightArm.rotation.set(-.42-.77*cut-(guard?.43:0),.08+arc*cut*.77,.19);
      b.RightForeArm.rotation.x=-.39-.29*cut;
      sword.rotation.x=1.93+.51*cut+(guard?.65:0);
      sword.rotation.z=.16+cut*.94*arc;
      steel.emissiveIntensity=cut*1.9;
    }
  }};
}
