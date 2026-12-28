import {scores} from './scores.js';
import {createSceneMusic} from '../../shared/audio/synth/scene-music.mjs';
import {createSharedSfx} from '../../shared/audio/sfx-player.js';

export async function soundtrack(){
  let ctx, bus, enabled=true;
  const music=createSceneMusic(()=>ctx,scores,{out:()=>bus,trackOf:(_,s)=>s.zone,defaultFade:1.25});
  const map={
    ui:'ui-button-click.ogg',quest:'quest-update.ogg',gain:'item-pickup.ogg',
    cut:'combat-slash-steel.ogg',hit:'combat-hit.ogg',parry:'combat-parry-clang.ogg',
    dodge:'combat-dodge.ogg',call:'combat-switch-dash.ogg',tell:'combat-attack-tell.ogg',
    hurt:'combat-impact-blunt.ogg',wheel:'craft-quench-steam.ogg',win:'sys-level-up.ogg',
    seat:'craft-anvil-strike.ogg',shatter:'sys-polygon-shatter.ogg'
  };
  for(const k of ['stone','wood','metal']) map[k]={files:[1,2,3].map(i=>'footstep-'+k+'-0'+i+'.ogg'),gain:.28};
  const sfx=createSharedSfx({map,getContext:()=>ctx,getDestination:()=>bus,isEnabled:()=>enabled});
  function unlock(){
    if(!window.AudioContext)return;
    if(!ctx) {
      ctx=new AudioContext();bus=ctx.createGain();bus.gain.value=.46;bus.connect(ctx.destination);
      sfx.preload();music.start();
    }
    if(ctx.state==='suspended'&&enabled&&!document.hidden)ctx.resume().catch(()=>{});
  }
  return {unlock, get muted(){return !enabled},
    toggle(){enabled=!enabled;unlock();if(ctx)bus.gain.setTargetAtTime(enabled?.46:0,ctx.currentTime,.04);return enabled},
    play(k){if(ctx&&enabled)sfx.play(k)},
    update(zone,dt){if(ctx)music.update({zone,boss:zone==='boss'?1:0,inTown:zone==='town'},dt)},
    get playing(){return music.playing},
    pause(value){if(ctx){if(value)ctx.suspend().catch(()=>{});else unlock()}},
    close(){if(ctx){music.stop(0);ctx.close()}}
  };
}
