// ai_assisted: true · human_reviewed: false · MIT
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
  // Dry, inharmonic brass and glazed porcelain impacts. Keep these in the existing audio graph,
  // so the same user gesture, mute switch and visibility rules apply.
  const porcelain=new Set();
  function stopPorcelain(){
    for(const voice of porcelain)voice.stop();
    porcelain.clear();
  }
  function impact(modes,active){
    const now=ctx.currentTime;
    for(const [hz,peak,tail] of modes){
      const ring=ctx.createOscillator(),env=ctx.createGain();
      ring.frequency.value=hz;
      env.gain.setValueAtTime(.0001,now);
      env.gain.exponentialRampToValueAtTime(peak,now+.003);
      env.gain.exponentialRampToValueAtTime(.0001,now+tail);
      ring.connect(env);env.connect(bus);
      active?.add(ring);
      ring.onended=()=>{active?.delete(ring);ring.disconnect();env.disconnect()};
      ring.start(now);ring.stop(now+tail+.01);
    }
  }
  function unlock(){
    if(!window.AudioContext)return;
    if(!ctx) {
      ctx=new AudioContext();bus=ctx.createGain();bus.gain.value=.46;bus.connect(ctx.destination);
      sfx.preload();music.start();
    }
    if(ctx.state==='suspended'&&enabled&&!document.hidden)ctx.resume().catch(()=>{});
  }
  // Glass and porcelain share the same short impact envelope and mixer.
  function chimePane(){
    if(ctx&&enabled)impact([[1531,.11,1.65],[1534,.055,1.21],[2701,.03,.6],[4123,.018,.18]]);
  }
  return {unlock,chimePane,stopPorcelain, get muted(){return !enabled},
    toggle(){enabled=!enabled;unlock();if(ctx)bus.gain.setTargetAtTime(enabled?.46:0,ctx.currentTime,.04);return enabled},
    play(k){
      if(!ctx||!enabled)return;
      if(k==='change')return impact([[2970,.065,.205],[4810,.05,.129],[6740,.034,.075],[8294,.025,.04]]);
      if(k==='porcelain')return impact([[883,.102,.382],[2237,.084,.243],[3932,.044,.087],[6271,.019,.035]],porcelain);
      sfx.play(k);
    },
    update(zone,dt){if(ctx)music.update({zone,boss:zone==='boss'?1:0,inTown:zone==='town'},dt)},
    get playing(){return music.playing},
    pause(value){if(ctx){if(value)ctx.suspend().catch(()=>{});else unlock()}},
    close(){if(ctx){music.stop(0);ctx.close()}}
  };
}
