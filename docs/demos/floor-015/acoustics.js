// ai_assisted: true · human_reviewed: false
import { field } from './disc/field.js';
import { decode } from './tide-score.js';

export const PLACES = {
  pant:[.12,.81], breath:[1.05,1.05], huff:[2.22,.97], winded:[3.31,2.71],
  fold:[6.14,.93], strap:[7.19,1.03], hem:[8.34,.77], sheath:[9.23,1.22],
  dive:[10.93,4.66], iron:[15.71,2.65], quench:[18.48,4.08], cable:[22.68,3.75],
  timber:[26.55,4.21], thunder:[30.88,8.52], market:[39.52,12.03]
};

const clamp = n => Math.max(0,Math.min(1,n));
const dist = (p,q) => Math.hypot(q.x-p.x,q.z-p.z,(q.elev ?? q.y ?? p.y)-p.y);

function touches(c,x,y,z) {
  if (y < (c.minY ?? c.y0) || y > (c.maxY ?? c.y1)) return false;
  const dx=x-c.x, dz=z-c.z;
  if (c.hx != null) {
    return Math.abs(dx*c._cos-dz*c._sin) <= c.hx+.12 &&
           Math.abs(dx*c._sin+dz*c._cos) <= c.hz+.12;
  }
  const u=(c.x2 ?? c.x)-c.x, v=(c.z2 ?? c.z)-c.z;
  const t=clamp((dx*u+dz*v)/(u*u+v*v || 1));
  return (dx-u*t)**2+(dz-v*t)**2 <= (c.r+.12)**2;
}

// Reuse the two collision grids. Ignore the listener and emitter's own
// footprints. The upper bound keeps the cost independent of map size.
export function blocked(p,q,grid,outer=field.cols) {
  const n=Math.min(96,Math.ceil(Math.hypot(q.x-p.x,q.z-p.z)*2.5));
  for (let i=2;i<=n-2;i++) {
    const t=i/n, x=p.x+(q.x-p.x)*t, z=p.z+(q.z-p.z)*t;
    const y=p.y+1.42+((q.elev ?? q.y ?? p.y)-p.y)*t;
    const core=grid?.get(((Math.floor(x/16)+512)<<10)|(Math.floor(z/16)+512));
    if (core) for (const c of core) if (touches(c,x,y,z)) return true;
    const out=outer.get(Math.floor(x/4)*8192+Math.floor(z/4));
    if (out) for (const c of out) if (touches(c,x,y,z)) return true;
  }
  return false;
}

export function behindPillar(p,b,pillars) {
  const dx=b.x-p.x, dz=b.z-p.z;
  return pillars?.some(c => {
    if (!c.intact) return false;
    const t=((c.x-p.x)*dx+(c.z-p.z)*dz)/(dx*dx+dz*dz || 1);
    return t>0 && t<1 && Math.hypot(c.x-p.x-t*dx,c.z-p.z-t*dz)<c.r;
  });
}

// Attack warnings keep a minimum level and more high frequencies than scenery.
export function locate(listener, source, camera, wall=false) {
  const dx = source.x-listener.x, dz = source.z-listener.z;
  const d = Math.hypot(dx,dz), m = camera.matrixWorld.elements;
  const dot = (dx*m[0]+dz*m[2]) / Math.max(1,d);
  return {
    pan: Math.max(-.83,Math.min(.83,dot)),
    gain: Math.max(.47,(wall ? .72:1)/(1+.035*Math.max(0,d-5))),
    cutoff: wall ? 3600 : Math.max(5100,19000/(1+.034*d))
  };
}

export class Acoustics {
  constructor(mix, ambience) {
    this.mix=mix;
    this.ctx=mix.ctx;
    this.ambience=ambience;
    this.active=new Map();
    this.reset();
    this.ready=mix.localOnly ? Promise.resolve() : decode(this.ctx,'places',mix.abort.signal).then(buffer=>{
      if (!mix.closed) this.bank=buffer;
    }).catch(()=>{}); // Optional detail. Core foley and the warning lane stay live.
  }

  reset() {
    for (const id of this.active.keys()) this.stop(id);
    this.next={};
    this.runStart=null;
    this.broken=false;
    this.openUntil=0;
    this.nextBoss=0;
    this.yorin=false;
    this.mix.music.intensity(0,1,false);
  }

  stop(id) {
    const v=this.active.get(id);
    if (!v) return;
    this.active.delete(id);
    v.g.gain.setTargetAtTime(0,this.ctx.currentTime,.035);
    v.src.stop(this.ctx.currentTime+.18);
  }

  // One voice per emitter. Fast footsteps, multi-hit moves and phase changes
  // cannot queue up overlapping breaths or forge cycles.
  play(id,key,level,delay,ambient=false,pitch=1) {
    const ctx=this.ctx, mix=this.mix, now=ctx.currentTime;
    if (!this.bank || mix.voices.size>=32 || mix.closed || ctx.state!=='running' || now<this.next[id] || this.active.has(id)) return;
    const src=ctx.createBufferSource(), g=ctx.createGain();
    const pan=ctx.createStereoPanner?.(), filter=ctx.createBiquadFilter();
    filter.type='lowpass';
    filter.frequency.value=18000;
    filter.Q.value=-3;
    src.buffer=this.bank;
    src.playbackRate.value=pitch*(.96+Math.random()*.08);
    src.connect(filter).connect(g);
    const out=pan ? g.connect(pan) : g;
    out.connect(ambient ? this.ambience : mix.out);
    if (!ambient) out.connect(mix.echo);
    g.gain.value=ambient ? 0 : level;
    const voice={src,g,group:ambient?'place':'body',filter,pan,level};
    this.active.set(id,voice);
    mix.voices.add(voice);
    this.next[id]=now+delay;
    src.onended=()=>{
      if (this.active.get(id)===voice) this.active.delete(id);
      mix.voices.delete(voice);
      src.disconnect(); filter.disconnect(); g.disconnect(); pan?.disconnect();
    };
    if (key==='dive') {
      g.gain.value=0;
      g.gain.setTargetAtTime(level,now,.03);
    }
    src.start(now,...PLACES[key]);
    return voice;
  }

  point(v,pos,level,cutoff) {
    const now=this.ctx.currentTime;
    v.pan?.pan.setTargetAtTime(pos.pan,now,.06);
    v.g.gain.setTargetAtTime(v.level*level,now,.095);
    v.filter.frequency.setTargetAtTime(cutoff,now,.1);
  }

  hero(id,running=false) {
    const now=this.ctx.currentTime;
    this.yorin=id==='swordswoman';
    if (!this.yorin) {
      this.stop('breath'); this.stop('cloth'); this.stop('gear');
      this.runStart=null;
      return;
    }
    if (running) {
      this.runStart ??= now;
      if (now-this.runStart>2.4) this.play('breath','breath',.16,2.65);
    } else if (this.runStart!==null) {
      if (now-this.runStart>1.1 && !this.active.has('breath')) {
        this.next.breath=0;
        this.play('breath','winded',.21,3);
      }
      this.runStart=null;
    }
  }

  motion(kind) {
    if (!this.yorin) return;
    const step=kind==='step', roll=kind==='roll';
    this.play('cloth',roll?'fold':step?'hem':'strap',step ? .17:.33,step?1.38:.63);
    if (roll || step) this.play('gear','sheath',step ? .085:.19,step?2.25:1.24);
    if (!step) this.play('breath',roll?'pant':'huff',roll ? .22:.18,1.52+Math.random()*.75,false,roll?1:1.12);
  }

  world(w,places,wind,rain,inside) {
    const p=w.playerPos, camera=w.camera;
    this.grid=w._colGrid;
    const speed=Math.hypot(w.playerVel.x,w.playerVel.z);
    this.hero(w.state.character,w.onGround && !w.ridingCage && w.dodgeTimer<=0 && speed>9.2);
    this.mix.music.intensity(w.comboHits,w.state.hp/w.state.hpMax,false);
    if (!this.bank) return;
    const emit=(id,key,q,radius,level,delay,pitch=1)=>{
      const d=dist(p,q);
      if (d>=radius) { this.stop(id); return; }
      const v=this.active.get(id) || this.play(id,key,level,delay,true,pitch);
      if (!v) return;
      const wall=blocked(p,q,this.grid);
      const pos=locate(p,q,camera,wall);
      this.point(v,pos,(1-d/radius)**1.55*(wall ? .41:1)*(inside ? .36:1),wall?1250:16500/(1+.095*d));
    };
    const nearer=(a,b)=>dist(p,a)<dist(p,b)?a:b;
    emit('crowd','market',nearer(places.plaza,places.west_bazaar),35,.31,12.6);
    const quench=this.forging===2;
    const working=this.active.has('forge');
    emit('forge',quench?'quench':'iron',places.smithy,31,quench ? .22:.56,4.6+Math.random()*2.7);
    if (!working && this.active.has('forge')) this.forging=quench?0:(this.forging||0)+1;
    const bridge=nearer(places.cableway_w,places.cliffline);
    emit('bridge',Math.random()<.5?'cable':'timber',bridge,36,.12+wind*.017,12-wind*.4,.77+wind*.024);
    if (rain && !inside) {
      if (!this.next.storm) this.next.storm=this.ctx.currentTime+2.5;
      const storm=this.play('storm','thunder',.43,22+Math.random()*29,true,.89);
      if (storm) this.point(storm,{pan:Math.random()*1.36-.68},1,3200);
    } else {
      this.stop('storm'); this.next.storm=0;
    }
  }

  boss(p,b,camera,pillars,hero,hits) {
    const now=this.ctx.currentTime;
    if (now<this.nextBoss) return;
    this.nextBoss=now+.08;
    this.hero(hero);
    const pos=this.mix.pos=locate(p,b,camera,behindPillar(p,b,pillars));
    if (b.saltBroken && !this.broken) this.openUntil=now+3.2;
    this.broken=b.saltBroken;
    const opening=now<this.openUntil || b.state==='stagger' || b.state==='claw_stuck';
    this.mix.music.intensity(hits,p.hp/p.hpMax,opening);
    // Start the bow wave as Crassus accelerates, before it fully submerges.
    // The submerged portion alone lasts less than one second.
    const plunging=b.attackType==='dive_burst' && b.state==='windup' && b.timer<.8*b.windup;
    if ((plunging || b.under) && b.hp>0) {
      const dive=this.active.get('dive') || this.play('dive','dive',.48,4);
      if (dive) this.point(dive,pos,pos.gain,Math.min(1700,pos.cutoff*.22));
    } else {
      this.stop('dive'); this.next.dive=0;
      if (b.hp>0 && b.hp/b.hpMax<=.23 && b.state!=='windup' && !(now<this.next.rasp)) {
        this.mix.cue('rasp',{...pos,gain:pos.gain*.57,group:'rasp'});
        this.next.rasp=now+4+Math.random()*2.4;
      }
    }
  }
}
