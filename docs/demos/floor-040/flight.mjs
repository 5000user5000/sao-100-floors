// Camera coordinates are independent of player collision and combat state.
import {clamp,door} from './jaileum.mjs';

export function flightPose(position,direction,inside){
  return {
    x:position.x,y:position.y,s:-position.z,inside,
    yaw:Math.atan2(-direction.x,-direction.z),
    elevation:Math.asin(clamp(direction.y,-1,1)),
    speed:inside?4:12
  };
}

export function turnView(view,dx,dy){
  view.yaw-=dx*.005;
  view.elevation=clamp(view.elevation-dy*.005,-Math.PI/2+.001,Math.PI/2-.001);
}

export function fly(view,keys,dt){
  const down=(...list)=>Number(list.some(code=>keys.has(code)));
  const forward=down('KeyW','ArrowUp')-down('KeyS','ArrowDown');
  const right=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
  const up=down('KeyE','Space')-down('KeyQ','KeyC');
  const cos=Math.cos(view.yaw),sin=Math.sin(view.yaw);
  const flat=forward*Math.cos(view.elevation);
  const dx=right*cos-flat*sin,ds=flat*cos+right*sin;
  const dy=up+forward*Math.sin(view.elevation);
  const speed=view.speed*(down('ShiftLeft','ShiftRight')?3:1);
  const distance=speed*dt/Math.max(1,Math.hypot(dx,dy,ds));
  const bound=view.inside?46:175;
  view.x=clamp(view.x+dx*distance,-bound,bound);
  view.s=clamp(view.s+ds*distance,view.inside?-46:-58,view.inside?46:door+55);
  view.y=clamp(view.y+dy*distance,view.inside?-5:-3,view.inside?40:96);
  return speed;
}
