// ai_assisted: true · human_reviewed: false · MIT
import {createActor} from './actors.js';
import {createFootwork,crossing} from './rescue.js';
import {L} from './hud.js';

// A crossing between the two beds. The helper needs the east-to-west lane,
// then runs north through the raised left leaf before lowering it from behind.
export function galleryRelay(g,has,ui,sfx,commit){
  const helper=createActor(has('teach')?'oak':'partner'),room=g.site;
  room.group.add(helper.root);
  const mark=createFootwork(room.group),q=helper.root.position;
  const lane=crossing(room.group,-3.8,'Gallery · partner lane',true);
  let stage='idle',time=0,z0=0;
  const moving=()=>stage!=='idle'&&stage!=='done';
  function reset(done){
    stage=done?'done':'idle';time=0;mark.hide();lane.hide();helper.root.visible=false;
  }
  function start(){
    if(moving())return;
    stage='yield';time=0;z0=g.p.z;
    mark.south(g.p.x,z0);lane.show(4.78);sfx.play('call');
    q.set(4.78,0,-10);helper.root.visible=true;
    ui.note(L('往南退一步，讓同伴通過（R 朝北後按 S）','Face north (R) and step back (S) to clear the lane'),2.6);
  }
  function cancel(){
    const blocked=stage==='cross'||stage==='run';
    reset(false);
    if(blocked)lane.brake();
    ui.note(blocked?L('你折回了劍路。同伴已停步，可以再喚一次。','Your partner stopped when you doubled back. Call again.'):L('起步太慢。可重試，或繞到左門自己拉閂。','Too late. Retry or loop around to the left gate.'),3);
  }
  function update(dt){
    if(!moving()){
      if(time>=.75)lane.hide();
      const p=g.p;
      const ready=stage==='idle'&&!room.machines.frames[0].wet&&p.z<1&&p.z>-13;
      helper.root.visible=ready;
      if(ready){
        time+=dt;
        q.set(4.78,0,-10);
        helper.root.rotation.y=-Math.PI/2+.16*Math.sin(time*1.4);
        helper.update(time,dt,{talk:p.z>-9&&time%4<1,sheathed:true});
      }
      return;
    }
    time+=dt;
    const p=g.p;
    if(stage==='yield'){
      if(p.z-z0>=.92&&p.z>-9.08){stage='cross';time=0;mark.hide()}
      else if(time>3)return cancel();
    }
    const west=stage==='cross',north=stage==='run';
    if(west){
      if(p.z<-9.38&&p.x<q.x+.45&&p.x>-4.15)return cancel();
      q.x=Math.max(-3.8,q.x-6.7*dt);lane.through((4.78-q.x)/8.58);
      if(q.x<=-3.8){stage='run';time=0;lane.clear()}
    }else if(north){
      if(time>.83)lane.hide();
      if(Math.abs(p.x-q.x)<.66&&Math.abs(p.z-q.z)<.75)return cancel();
      q.z=Math.max(-22.39,q.z-6.25*dt);
      if(q.z<=-22.39){stage='pull';time=0}
    }else if(stage==='pull'&&time>.49){
      stage='closing';time=0;
      if(!commit(()=>reset(true)))return cancel();
    }
    helper.root.rotation.y=west||stage==='yield'?-Math.PI/2:north?Math.PI:0;
    helper.update(time,dt,{speed:west||north?1:0,attack:stage==='pull'?time*1.45:0});
  }
  return {reset,start,update,moving,get stage(){return stage},dispose(){lane.dispose();mark.dispose();helper.dispose()}};
}
