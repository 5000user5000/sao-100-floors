// ai_assisted: true · human_reviewed: true · MIT
// Real walking routes, rigs and follow camera. Only the canvas bitmap is
// omitted here. Chromium separately verifies the lettering and interaction.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';

const three=new URL('../../../docs/demos/floor-041/three.module.min.js',import.meta.url);
register('data:text/javascript,'+encodeURIComponent(`
  export async function resolve(name,ctx,next){
    return name==='three'?{url:${JSON.stringify(three.href)},shortCircuit:true}:next(name,ctx);
  }
`));
const T=await import('three');
const {wayfinder}=await import('../../../docs/demos/floor-054/signpost.js');
const {streetCamera,streetPivot}=await import('../../../docs/demos/floor-054/street-camera.js');
const {innSign}=await import('../../../docs/demos/floor-054/inn-front.js');
const {flowerSign}=await import('../../../docs/demos/floor-054/flower-cart.js');
const {createActor}=await import('../../../docs/demos/floor-054/actors.js');
const {createPromenade}=await import('../../../docs/demos/floor-054/promenade.js');
const {createFollowCamera}=await import('../../../docs/shared/camera/follow-camera.js');

test('花冠鋪至宮苑石階，路牌不遮住八名行人的眼睛和嘴部',t=>{
  const scene=new T.Scene(),street=new T.Group(),signs=new T.Group();
  scene.add(street,signs);
  const crowd=createPromenade(street);
  t.after(()=>crowd.dispose());
  const guests=street.children.filter(c=>c.name==='f054-guest');
  assert.equal(guests.length,8);
  const face=guests.map(g=>['Eyes','Mouth'].map(n=>g.getObjectByName(n)));
  const site={colliders:[]};
  const original=globalThis.document;
  try{
    globalThis.document={createElement:kind=>{assert.equal(kind,'canvas');return {}}};
    wayfinder(signs,site);
  }finally{
    if(original===undefined)delete globalThis.document;
    else globalThis.document=original;
  }
  assert.ok(signs.children.length>0,"Route signs must be present");
  // Solid envelopes include the relief on both faces and the wreath.
  const material=new T.MeshBasicMaterial({side:T.DoubleSide});
  for(const {x,y,z,radius,depth} of [flowerSign,innSign]){
    const disc=new T.CylinderGeometry(radius,radius,depth,64).rotateX(Math.PI/2);
    const panel=new T.Mesh(disc,material);
    panel.position.set(x,y,z);signs.add(panel);
  }
  signs.updateMatrixWorld(true);
  const arm=createFollowCamera({height:2.03,distance:6.15,follow:17,wallGap:.22});
  const aim=new T.Vector3(),screen=new T.Vector3(),ray=new T.Raycaster();
  const cam=new T.PerspectiveCamera(51,1100/620,.075,175);
  const p=new T.Vector3(0,0,10);
  let offered=false;
  for(const phase of ['preparation','welcome','home']){
    arm.reset();
    const counts=guests.map(()=>0);
    let hidden=0;
    // A full patrol in the plaza, then the approach and right turn.
    for(let i=0;i<390;i++){
      p.z=Math.max(-7,10-Math.max(i-320,0)*.45);
      const yaw=-Math.min(Math.PI/2,Math.max(i-360,0)*.09);
      crowd.update(i*.1,.1,p,[],phase);
      offered ||= crowd.offering;
      street.updateMatrixWorld(true);
      arm.update(streetPivot(p,yaw,cam.aspect),yaw,streetCamera(arm,p.z,cam.aspect,.155),.1);arm.apply(cam);cam.updateMatrixWorld();
      for(const [j,actor] of guests.entries()){
        if(!actor.visible)continue;
        for(const socket of face[j]){
          socket.getWorldPosition(aim);
          screen.copy(aim).project(cam);
          if(Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))>=1)continue;
          counts[j]++;
          ray.far=cam.position.distanceTo(aim);
          ray.set(cam.position,aim.sub(cam.position).normalize());
          if(ray.intersectObjects(signs.children,true).length)hidden++;
        }
      }
    }
    t.diagnostic(phase+' visible face samples '+counts.join('/')+', blocked '+hidden);
    assert.equal(counts.filter(n=>n>0).length,phase==='home'?2:8,'Every active walker must appear');
    assert.equal(hidden,0);
  }
  assert.ok(offered,"The guest should still receive a wreath beside the door");
  assert.equal(site.colliders.length,0,'No signpost on the approach or the compass');
});

test('主街全身構圖與北門內外過渡，保留原本的野外鏡頭',t=>{
  const actor=createActor('hero'),p=actor.root.position;
  t.after(()=>actor.dispose());
  p.set(0,0,10);actor.root.rotation.y=Math.PI;
  actor.update(.75,.15,{sheathed:true});
  actor.root.updateMatrixWorld(true);
  const body=actor.root.children.find(m=>m.isSkinnedMesh&&m!==actor.blade);
  assert.ok(body);
  // Use the actual posed mesh, not the character's collision capsule.
  const arm=createFollowCamera({height:2.03,distance:6.15,follow:17,wallGap:.22});
  for(const [w,h,fov] of [[1100,620,51],[390,844,66],[844,390,51]]){
    const cam=new T.PerspectiveCamera(fov,w/h,.075,175);
    const height=town=>{
      const pitch=streetCamera(arm,town?p.z:-21,cam.aspect,.155);
      arm.reset();arm.update(town?streetPivot(p,0,cam.aspect):p,0,pitch,.15);arm.apply(cam);cam.updateMatrixWorld();
      // Measure hair to boot. The grip protrudes higher than the hair
      // and is in the same skinned mesh, so guard its framing separately.
      if(town){
        const centre=(1+p.clone().project(cam).x)/2;
        assert.ok(centre>.38&&centre<.47,'Keep the gate visible beside the hero');
      }
      const indices=body.geometry.attributes.skinIndex;
      let top=1,bottom=0;
      const v=new T.Vector3();
      for(let i=0;i<body.geometry.attributes.position.count;i++){
        body.getVertexPosition(i,v).applyMatrix4(body.matrixWorld).project(cam);
        const y=(1-v.y)*.5;
        assert.ok(y>.25&&y<.86,'Keep the entire silhouette, including equipment, in frame');
        const joint=body.skeleton.bones[indices.getX(i)].name;
        if(joint==='Head')top=Math.min(top,y);
        if(joint.endsWith('Foot'))bottom=Math.max(bottom,y);
      }
      assert.ok(top>.32&&bottom<.86,'Keep boots and head inside the street view');
      return bottom-top;
    };
    const prev=height(false),current=height(true);
    t.diagnostic(w+' × '+h+' projected hero in pixels '+(prev*h).toFixed(1)+' → '+(current*h).toFixed(1));
    assert.ok(current>prev*1.1);
    if(w>h)assert.ok(current>=.33&&current<=.37);
  }
  for(const [x,z] of [[0,-14],[4,6],[-4,5],[0,-21]]){
    const q={x,y:0,z};
    assert.deepEqual(streetPivot(q,1.53,1.8),q,'Centre before doors and gate');
  }
  let previous=0;
  for(let z=-12;z>=-22;z-=.25){
    const pitch=streetCamera(arm,z,1100/620,.155);
    const {distance,height}=arm.options;
    if(previous)assert.ok(distance>=previous&&distance-previous<.06);
    previous=distance;
    if(z<=-21)assert.deepEqual([distance,height,pitch],[6.15,2.03,.155]);
  }
});

test('迎鯨的兩街先摘冠、再匯合，讓出湖階、路口和門檻，重讀不重放',t=>{
  function create(){
    const group=new T.Group();new T.Scene().add(group);
    const shadow=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial());
    shadow.name='迎賓街・掠影';group.add(shadow);
    const crowd=createPromenade(group);
    t.after(()=>{crowd.dispose();shadow.geometry.dispose();shadow.material.dispose()});
    const guests=group.children.filter(c=>c.name==='f054-guest');
    const p=new T.Vector3(0,0,10);
    const update=(time,phase='welcome',season='spring')=>crowd.update(time,.1,p,[],phase,time,season);
    return {group,guests,shadow,p,update};
  }
  const street=create(),{group,guests,shadow,p,update}=street;
  const before=()=>guests.map(g=>g.position.toArray());
  update(2,'preparation');
  assert.ok(!shadow.visible);
  const start=before();
  const pose=()=>guests.map(g=>g.getObjectByName('RightArm').rotation.x);
  update(1.4);
  assert.deepEqual(before(),start,'Hands go up before the first step');
  assert.ok(shadow.visible);
  assert.ok(pose().every(x=>x<-.9),'All eight lift their wreaths');
  let min=Infinity;
  for(let i=15;i<121;i++){
    update(i*.1);
    guests.forEach(({position:q,visible},j)=>{
      assert.ok(visible);
      assert.ok(Math.abs(q.x)>1.65,'Keep both sides off the centre stripe');
      if(q.x>0)assert.ok(Math.abs(q.z+7)>1.6,'Crossing stays clear to the east');
      for(const [x,z] of [[-4.55,4],[4.35,7],[6,-7],[-2,5.42],[3,-5],[-3,-15],[2,-18],[3.45,-16.8]])
        assert.ok(Math.hypot(x-q.x,z-q.z)>.8,'Clear of existing hosts and entrances');
      for(const other of guests.slice(j+1))min=Math.min(min,q.distanceTo(other.position));
    });
  }
  t.diagnostic('Min. visitor gap '+min.toFixed(2)+' m');
  assert.ok(min>.75);
  assert.ok(!shadow.visible);
  for(const [i,g] of guests.entries()){
    assert.ok(Math.abs(g.position.z+7)<Math.abs(start[i][2]+7));
  }
  const late=create();late.update(12);
  assert.deepEqual(before(),late.guests.map(g=>g.position.toArray()));
  assert.ok(!late.shadow.visible);
  for(const season of ['spring','summer','autumn','winter']){
    update(18,'welcome',season);
    assert.equal(guests.filter(g=>g.visible).length,8);
    for(const mesh of group.children.filter(n=>n.isInstancedMesh))
      assert.ok(mesh.count<=mesh.instanceMatrix.count);
  }
  for(let i=0;i<8;i++){
    p.copy(guests[i].position);update(19);
    for(const guest of guests)if(guest.visible)assert.ok(guest.position.distanceTo(p)>.53);
  }
  p.set(0,0,10);shadow.visible=true;update(20,'home');
  assert.ok(!shadow.visible,'The homecoming does not replay the first sighting');
  assert.ok(!group.getObjectByName('雙街・迎鯨帆').visible);
  assert.equal(guests.filter(g=>g.visible).length,2);
});
