import {partyNames} from './plaza.mjs';
import * as T from 'three';
import {actor,height as actorHeight} from './humanoid.js';
import {beast} from './figures.js';
import {guardian} from './vault.js';
import {clamp} from './jaileum.mjs';

const $=id=>document.getElementById(id);
const catalogue=[
 ['PLAYER   /   01',partyNames.player,'單手直劍　·　青綠與金色飾帶',1.72,()=>actor(0)],
 ['PLAYER   /   02',partyNames.ally,'細劍　·　赤銅色飾帶',1.62,()=>actor(1)],
 ['FIELD   /   01','狗頭人','監獄遺跡　·　犬首與鐵領',1.83,()=>beast('kobold')],
 ['FIELD   /   02','史萊姆','監獄長廊　·　軟體怪物',1.92,()=>beast('slime')],
 ['LABYRINTH   /   01','冷酷的獄吏長','獄吏長關口　·　鐵面具與暗紅護甲',5.1,s=>guardian(s,true)],
 ['BOSS   /   01','典獄長布拉肯','典獄長王房　·　環形背甲與重拳',6.9,s=>guardian(s,false)]
];
export function gallery(renderer,exit){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.03,90);
  const rigs=[],dial=new T.Group();scene.add(dial);
  const dome=new T.HemisphereLight(0xe8f9ff,0xab8e70,2.0);scene.add(dome);
  for(const [x,y,z,color,power] of [[3,5,4,0xffe3b1,2.36],[-3,2,-2,0x60e8ff,3.8],[-3,3,3,0x91b7fa,1.12]]){
    const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l);
  }
  const bg=document.createElement('canvas');bg.width=bg.height=512;
  const ctx=bg.getContext('2d'),gradient=ctx.createRadialGradient(256,228,0,256,256,334);
  gradient.addColorStop(0,'#507186');gradient.addColorStop(.56,'#1b3244');gradient.addColorStop(1,'#07131f');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,512,512);
  const tex=new T.CanvasTexture(bg);tex.colorSpace=T.SRGBColorSpace;scene.background=tex;
  const base=new T.Mesh(new T.CylinderGeometry(.79,.83,.074,72),new T.MeshStandardMaterial({color:0x213748,metalness:.27}));
  base.position.y=-.04;scene.add(base);
  for(const r of [.5,.72,.77]){
    const ring=new T.Mesh(new T.RingGeometry(r-.004,r,90),new T.MeshBasicMaterial({color:r===.72?0xffcc71:0x6eaeb3}));
    ring.rotation.x=-Math.PI/2;scene.add(ring);
  }
  let demo=false,index=-1,rig,angle=0,tilt=.11,zoom=1,walking=false,clock=0;
  function show(i=0){
    if(rig)rig.root.visible=false;
    index=(i+catalogue.length)%catalogue.length;
    const [kind,name,traits,height,create]=catalogue[index];
    if(!rigs[index]){
      const model=create(dial);dial.add(model.root);model.root.scale.multiplyScalar(1/(index<2?actorHeight(index):height));rigs[index]=model;
    }
    rig=rigs[index];rig.root.visible=true;
    angle=index>=2&&index<4?-.81:-.34;tilt=.11;zoom=1;
    $('kind').textContent=kind+'   ·   '+(index+1)+' / '+catalogue.length;
    demo=false;$('demo').hidden=index>1;
    $('demo').textContent=index===0?'三連擊':'彈反';
    $('subject').textContent=name;$('traits').textContent=traits;
    $('modelStatus').hidden=index>1;
    document.body.classList.add('showcase');clock=0;
  }
  function close(){index=-1;document.body.classList.remove('showcase');exit()}
  $('back').onclick=close;
  $('prev').onclick=()=>show(index-1);$('next').onclick=()=>show(index+1);
  $('demo').onclick=()=>{
    demo=!demo;clock=0;
    $('demo').textContent=demo?'收起':index===0?'三連擊':'彈反';
    if(demo){walking=false;$('pose').textContent='行走'}
  };
  $('pose').onclick=()=>{if(demo)$('demo').click();walking=!walking;$('pose').textContent=walking?'站立':'行走'};
  return {
    get active(){return index>=0},show,close,
    key(k){if(k==='Escape'||k==='KeyV')close();if(k==='ArrowRight')show(index+1);if(k==='ArrowLeft')show(index-1);if(k==='Space')$('pose').click()},
    drag(x,y){angle+=x*.012;tilt=clamp(tilt+y*.006,-.1,1.18)},
    zoom(d){zoom=clamp(zoom+d*.0008,.5,1.55)},
    draw(dt){
      clock+=dt;dial.rotation.y=angle;
      camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
      const wide=index===2||index===3;
      const dist=zoom*(demo?1.40:1)*Math.max(wide?2.62:2.32,(wide?2.84:1.68)/camera.aspect);
      const focus=demo?.63:.48;
      camera.position.set(0,focus+Math.sin(tilt)*dist,Math.cos(tilt)*dist);camera.lookAt(0,focus,0);
      if(index<2&&demo){
        const age=clock%2.15;
        rig.pose(clock,0,0,index?{guard:age<1.12}:{age,move:age<1.65?'combo':''});
      }else if(index<4)rig.pose(clock,clock*6,+walking);
      else rig.pose({mode:'chase',stride:clock*5,pace:+walking,phase:1,flash:0},clock);
      renderer.render(scene,camera);
    }
  };
}
