// MIT · ai_assisted: true · human_reviewed: false
// S37 runs the camera, entrance, shutter, poses, image preview and download.
// Only photo doubles move. The live actors, save and combat rig keep their state.
import * as THREE from 'three';
import {createGroupPhoto} from '../../shared/group-photo/group-photo.js';
import {createActor} from './actors.js';
import {portraitStyle} from './photo-style.js';

function standIn(scene, id, outfit, at, ball) {
  const actor=createActor(id), object=actor.root;
  if(id==='hero')actor.equip(outfit);
  if(ball)object.traverse(part=>part.layers.enable(1));
  scene.add(object);
  const play=(time,dt,speed=0)=>actor.update(time,dt,{speed,sheathed:true});
  return {
    object, where:()=>at,
    place({x,y,z,heading}){
      object.position.set(x,y,z);
      object.rotation.y=heading;
    },
    walk({time,dt,speed}){play(time,dt,speed)},
    pose(pose,step){
      play(step.time,step.dt);
      actor.pose(pose,step);
    },
    face:weights=>actor.face(weights),
    opacity(value){object.visible=value>.01},
    leave:actor.dispose,
    release:actor.dispose
  };
}

function element(parent,tag,className,text){
  const node=document.createElement(tag);
  node.className=className;
  if(text)node.textContent=text;
  parent.append(node);
  return node;
}

export function createPortrait({renderer,scene,camera,ball=false,hero,english=()=>false,
  onKeep,onMetrics,renderStill,afterStill}){
  const L=(zh,en)=>english()?en:zh;
  const teams=[
    ['partner','zhou','小雨與舟','Rain & Zhou','候鯨舞伴','Dance partners'],
    ['partner','oak','小雨與樫','Rain & Oak','花冠門的約定','Crown Gate'],
    ['oak','zhou','樫與舟','Oak & Zhou','盾與劍','Shield & sword']
  ];
  let shutterWait=0;
  let modal=null, session=null, closing=false, lens=null, showCaption=null;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const canvas=renderer.domElement;

  function finish(){
    const current=session;
    session=showCaption=null;
    current?.dispose();
    if(lens){
      camera.position.copy(lens.position);
      camera.quaternion.copy(lens.quaternion);
      camera.fov=lens.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      lens=null;
    }
    if(!modal)return;
    modal.close();
    modal.remove();
    modal=null;
    canvas.focus({preventScroll:true});
  }
  function back(){
    if(!session)return finish();
    // The shared camera encodes the PNG asynchronously. Wait for it before
    // requesting the exit animation, otherwise a late preview can reopen.
    if(session.phase==='shoot'){if(closing)return finish();closing=true;return}
    if(session.phase!=='leave')session.close();
  }
  function label(at,team,shot){
    const text={
      wave:L('向鯨群揮手','Wave to the pod'),heart:L('雙手許願','Make a wish'),
      salute:L('撫胸禮','Hand over heart'),cheer:L('勝利歡呼','Three cheers')
    };
    return [at.title,L(team[2],team[3]),text[shot.pose]].join('  ·  ');
  }

  function captionPreview(at,team){
    const preview=modal.querySelector('.gp-preview:not([data-ready])');
    if(!preview)return;
    if(closing){back();return}
    preview.dataset.ready='true';
    preview.removeAttribute('role');
    preview.removeAttribute('aria-label');
    const card=preview.querySelector('.gp-card'),row=preview.querySelector('.gp-row');
    const shot=session.last, title=label(at,team,shot);
    const caption=element(card,'div','starfin-caption',title);
    card.insertBefore(caption,row);
    card.querySelector('img').alt=title;
    if(onKeep){
      const keep=element(row,'button','starfin-keep',L('收入旅店相簿','Keep in album'));
      keep.onclick=async()=>{
        if(keep.disabled)return;
        keep.disabled=true;
        keep.textContent=L('收藏中…','Saving…');
        try{
          const result=await onKeep(shot.blob,title);
          keep.textContent=result||L('已收藏','Saved');
        }catch{
          keep.disabled=false;
          keep.textContent=L('無法收藏，重試','Retry saving');
        }
      };
    }
    row.querySelector('[data-gp=save]').focus({preventScroll:true});
  }

  async function take(at,team){
    const saved=new Map();
    for(const obj of [hero?.root,...(at.hide||[])]){
      if(obj&&!saved.has(obj)){saved.set(obj,obj.visible);obj.visible=false}
    }
    const poses=(at.victory?['cheer','salute','heart','wave']:ball?['heart','wave','salute','cheer']:['wave','heart','salute','cheer'])
      .map(id=>({id,raise:id==='cheer'?.28:.08}));
    const actor=id=>standIn(scene,id,{crown:at.crown||'',cuffs:!!at.cuffs},at,ball);
    const leader=actor('hero');
    leader.place(at);
    lens=camera.clone();
    const {x,y,z,heading}=at;
    // A broader key than the standard portrait spotlight, so the outside
    // faces stay legible against the ballroom windows even at sunset.
    const fill=new THREE.PointLight(0xffead5,ball?6:4,5.8,1.5);
    fill.position.set(x+2.75*Math.sin(heading),y+2.2,z+2.75*Math.cos(heading));
    scene.add(fill);
    session=createGroupPhoto({
      THREE,renderer,scene,camera,leader,poses,root:modal,key:null,
      labels:{save:L('下載照片','Download PNG'),again:L('換姿勢','Next pose'),close:L('關閉','Close'),
        half:L('半身特寫','Portrait'),full:L('全身與風景','Full view')},
      companions:()=>team.slice(0,2),
      loadCompanion:async id=>actor(id),
      ground:()=>y,
      landmarks:ball?[{at:[x-12*Math.sin(heading),z-12*Math.cos(heading)]}]:[],
      defaults:{side:.73,back:.18,inward:11,offstage:1.64,chest:1.26,halfFov:ball?52:35,
        enter:reduced.matches?.08:1.12,settle:reduced.matches?.025:.20,
        // Always keep at least one update in push after a reframe (max dt .16).
        push:reduced.matches?.18:.58,hold:.22},
      quality:{get pixelRatio(){return Math.min(2,2560/innerWidth,1600/innerHeight)}},
      faceLight:false,
      watermark:{title:'FLOOR 054',floor:at.title},
      hideForShot:()=>()=>{
        fill.removeFromParent();
        fill.dispose();
        for(const [obj,visible] of saved)obj.visible=visible;
      },
      render(){
        renderer.info.reset();
        if(renderStill)renderStill();else renderer.render(scene,camera);
        const {calls,triangles}=renderer.info.render;
        onMetrics?.({calls,triangles});
      }
    });
    showCaption=()=>captionPreview(at,team);
    await session.open();
  }
  function open({x,y=0,z,heading=0,...options}){
    if(modal)return false;
    const at={x,y,z,heading,...options};
    closing=false;
    modal=element(document.body,'dialog','portrait54');
    element(modal,'style','',portraitStyle);
    modal.setAttribute('aria-label',L('紀念合照','Group photo'));
    modal.oncancel=e=>{e.preventDefault();back()};
    // Focus stays inside the native modal, including while the camera moves.
    modal.onkeydown=e=>{
      if(e.repeat&&['Enter','NumpadEnter','Space'].includes(e.code))e.preventDefault();
      if(e.key!=='Tab')return;
      const buttons=[...modal.querySelectorAll('button:enabled')];
      if(!buttons.length){e.preventDefault();return}
      const pos=buttons.indexOf(document.activeElement);
      if(pos<0||pos===(e.shiftKey?0:buttons.length-1)){
        e.preventDefault();
        buttons[e.shiftKey?buttons.length-1:0].focus();
      }
    };
    const pane=element(modal,'section','starfin-pick');
    const close=element(pane,'button','starfin-close','×');
    close.setAttribute('aria-label',L('關閉','Close'));
    close.onclick=back;
    element(pane,'div','starfin-place','054   /   '+at.title);
    element(pane,'h2','',at.victory?L('討伐紀念合照','Victory portrait'):L('邀誰一起入鏡？','Who’s joining you?'));
    for(const team of teams){
      const invite=element(pane,'button','starfin-invite');
      invite.dataset.party=team.slice(0,2).join('-');
      element(invite,'span','',L(team[2],team[3]));
      element(invite,'small','',L(team[4],team[5]));
      invite.onclick=()=>{
        pane.remove();
        modal.classList.add('starfin-shoot');
        modal.focus({preventScroll:true});
        take(at,team).catch(error=>{console.warn('F054 · portrait',error);finish()});
      };
    }
    element(pane,'div','starfin-tip',L('同伴就位後自動拍攝　·　Esc 返回','Automatic shutter  ·  Esc to return'));
    modal.showModal();
    pane.querySelector('.starfin-invite').focus({preventScroll:true});
    return true;
  }
  function update(dt){
    if(!session)return;
    const before=session.phase;
    session.update(Math.min(.16,dt));
    // The shared PNG encoder is asynchronous. Do not trap the player
    // in the shutter animation if the browser cannot allocate its canvas.
    shutterWait=session.phase==='shoot'?shutterWait+dt:0;
    if(shutterWait>12){
      console.warn('F054 · photo capture timed out');
      shutterWait=0;finish();return;
    }
    if(!session.busy)return finish();
    if(before!=='shoot'&&session.phase==='shoot')afterStill?.();
    if(session.phase==='preview')showCaption();
  }
  return {open,update,dispose:finish,get busy(){return !!modal},
    get staticView(){return !!modal&&(!session||session.phase==="preview")}
  };
}
