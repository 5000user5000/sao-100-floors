// The guardian's sounds, all made on the spot: the bells and what is left of them, its shell and hammer, the logs, the water
// of the chamber, and a sign of its own before every attack. Nothing here is read back by the rules.
import { toMap, walls, waters } from './chamber-plan.js';

const bells = [196,174.6,130.8];
// The partials of a bell are not whole multiples; the high ones carry it on the small loudspeaker of a phone. Two close together beat slowly while they fade.
const partials = [[.5,.05,7],[.503,.03,7],[1,.09,4.2],[1.004,.04,5],[1.19,.05,3],[1.5,.04,2.4],[2,.045,2.2],[2.66,.04,1.6],[4.07,.03,1.1]];
const [cx,cy] = toMap([0,0]), [west,south,east,north] = walls.chamber, carries = 30; // metres the water is heard outside

// Every attack has its own beat and its own matter, so that it is known without looking. Steps of 1/60 s in the state of the
// guardian: a beat is played when its step comes, so a warning that is broken off falls silent by itself.
export const signs = {
  // Metal, three clacks going up; the bright fourth says when to parry.
  strike:[[1,'clack',0],[14,'clack',1],[28,'clack',2],[42,'glint']],
  // Dry plates, one quick rattle going down.
  sweep:Array.from({length:11},(_,i) => [1+i*5,'plate',i/10]),
  // Hollow wood, knocking twice and waiting.
  drift:[1,10,33,42,65,74].map((at,i) => [at,'wood',i/5]),
  // A singing tone that swells, higher and sooner each time.
  ring:[1,28,50,68,82,93,102].map((at,i) => [at,'hum',i/6]),
  // Only water, breath after breath, longer than any other sign.
  flow:[1,48,95,140,180,215,243].map((at,i) => [at,'swell',i/6]),
  // Stamping in the shallows, like a gallop that starts.
  charge:[1,22,38,50,59,66].map((at,i) => [at,'stamp',i/5])
};
const turns = {
  wake:[[1,'groan',1],[70,'plate',.3],[80,'plate',.6],[92,'plate',.9]],
  shift:[[1,'groan',.8],[45,'grind'],[95,'grind'],[150,'rise']],
  dead:[[1,'groan',.7],[50,'plate',.4],[62,'plate',.7],[78,'plate',1],[110,'fall'],[135,'knell']]
};
// The blows themselves, after their warning. The logs, the ring and the wall of water have events of their own.
const blows = {
  strike:[...signs.strike,[54,'swing'],[61,'thud']],
  sweep:[...signs.sweep,[66,'swing']],
  rush:Array.from({length:26},(_,i) => [1+i*9,'stamp',1])
};
const score = {...signs,...turns,...blows};

export function createBossSound(line) {
  let context, noise, noiseOf, out, bus, water, state = 'sleep', last = 0, health = 0, quiet = 0, next = 0, murmur = 0;

  function open() {
    const ctx = line();
    if (!ctx) { cut(); return null; }
    if (ctx.state !== 'running') return null;
    if (ctx !== context) {
      cut();
      context = ctx;
      out = ctx.createDynamicsCompressor();
      out.connect(ctx.destination);
      bus = channel(1);
      murmur = ctx.currentTime+4;
      next = 0;
      if (noiseOf !== ctx) {
        noiseOf = ctx;
        noise = ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = 2*Math.random()-1;
      }
    }
    return ctx;
  }
  function channel(level) {
    const gain = context.createGain();
    gain.gain.value = level;
    gain.connect(out);
    return gain;
  }
  // At once, for a line that was switched off: what is left must not go on when it is switched on again.
  function cut() {
    if (!context) return;
    out.disconnect();
    still(0);
    context = out = bus = null;
  }
  function still(after) {
    water?.sources.forEach(s => s.stop(context.currentTime+after));
    water = null;
  }
  function fade(gain) { gain.gain.setTargetAtTime(0,context.currentTime,.06); }

  function shape(source, to, level, at, rise, decay) {
    const t = context.currentTime+at, gain = context.createGain();
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(level,t+rise);
    gain.gain.exponentialRampToValueAtTime(.0001,t+rise+decay);
    source.connect(gain).connect(bus);
    to.start(t);
    to.stop(t+rise+decay+.05);
  }
  function glide(param, [from,to = from], at, length) {
    const t = context.currentTime+at;
    param.setValueAtTime(from,t);
    if (to !== from) param.exponentialRampToValueAtTime(to,t+length);
  }
  function tone(hz, level, decay, {at = 0, rise = .006, type = 'sine'} = {}) {
    const osc = context.createOscillator();
    osc.type = type;
    glide(osc.frequency,[hz].flat(),at,rise+decay);
    shape(osc,osc,level,at,rise,decay);
  }
  function hiss(kind, hz, level, rise, decay, {at = 0, q = 1} = {}) {
    const source = context.createBufferSource(), filter = context.createBiquadFilter();
    source.buffer = noise;
    source.loop = true;
    filter.type = kind;
    filter.Q.value = q;
    glide(filter.frequency,[hz].flat(),at,rise+decay);
    source.connect(filter);
    shape(filter,source,level,at,rise,decay);
  }
  function ringing(hz, level, {rise = .006, long = 1} = {}) {
    for (const [k,share,decay] of partials) tone(hz*k,share*level,decay*long,{rise});
  }

  // ---------- one beat each, `k` goes from 0 to 1 over a warning ----------

  const beats = {
    clack(i) {
      tone(620*1.26**i,.2,.13,{type:'triangle'});
      tone(1490*1.26**i,.09,.1);
      hiss('highpass',2600,.025,.002,.02);
    },
    glint() {
      tone(2350,.09,.3);
      tone(3520,.045,.22);
    },
    plate(k) { hiss('bandpass',[1250-700*k,900-520*k],.6+.2*k,.004,.06,{q:2}); },
    wood(k) {
      tone([250,185],.2+.1*k,.1,{type:'triangle'});
      tone(505,.15,.07);
      hiss('bandpass',760,.1,.002,.03,{q:3});
    },
    hum(k) {
      const hz = 233*2**(k*.75), long = .34-.24*k;
      tone([hz*.94,hz],.1+.07*k,long*.35,{rise:long});
      tone([hz*1.89,hz*2.01],.035+.03*k,long*.35,{rise:long});
    },
    swell(k) {
      hiss('bandpass',[330+260*k,700+700*k],.14+.2*k,.5-.2*k,.5,{q:.8});
      hiss('lowpass',170,.16+.14*k,.4,.6);
    },
    stamp(k) {
      tone([175,62],.3+.12*k,.15);
      tone([420,180],.18,.09,{type:'triangle'});
      hiss('bandpass',1150,.16+.12*k,.008,.11);
    },
    swing() { hiss('bandpass',[380,1250],.22,.09,.16,{q:1.4}); },
    thud() {
      tone([130,44],.34,.4);
      hiss('lowpass',900,.2,.003,.16);
    },
    groan(k) {
      tone([118*k,61*k],.14,1.3,{rise:.18,type:'triangle'});
      tone([121*k,64*k],.1,1.2,{rise:.2,type:'triangle'});
      hiss('bandpass',[420*k,210*k],.12,.2,1,{q:4});
    },
    grind() {
      hiss('bandpass',[260,340],.3,.25,.6,{q:6});
      tone([92,104],.09,.6,{rise:.25,type:'sawtooth'});
    },
    rise() {
      hiss('bandpass',[380,900],.17,.7,1.3,{q:.7});
      hiss('lowpass',200,.2,.5,1.5);
    },
    fall() {
      tone([88,36],.34,1.2);
      hiss('lowpass',[700,160],.26,.01,1);
    },
    knell() { ringing(98,.8,{rise:.03,long:1.15}); }
  };
  function knock() {
    tone([210,120],.26,.16,{type:'triangle'});
    tone(470,.14,.08);
    hiss('bandpass',620,.16,.002,.06,{q:2});
  }
  function reel() {
    [[1180,.09,.8],[1771,.06,.6],[2510,.04,.45]].forEach(([hz,level,decay]) => tone(hz,level,decay));
    tone([150,58],.2,.7,{rise:.05,type:'triangle'});
  }
  // A dull knock on the shell; on the open gills it is wet and goes down.
  function hurt(open) {
    if (open) {
      tone([410,170],.13,.2,{type:'triangle'});
      hiss('bandpass',[1500,600],.14,.004,.16);
    } else {
      tone([300,255],.09,.09,{type:'triangle'});
      tone(930,.03,.07);
    }
  }

  return {
    // The three bells sound lower one after the other.
    bell(i) {
      if (!open()) return;
      ringing(bells[i] ?? 146.8,1);
      hiss('highpass',3200,.03,.003,.12);
    },
    slam() {
      if (!open()) return;
      tone(52,.32,1.1);
      tone(38,.25,1.6,{at:.02,type:'triangle'});
      tone([360,140],.16,.3,{type:'triangle'});
      hiss('lowpass',900,.26,.01,.9);
    },
    flow() {
      if (!open()) return;
      hiss('bandpass',600,.3,.5,3.5);
      hiss('lowpass',180,.2,.3,3);
    },
    splash() {
      if (open()) hiss('bandpass',1400,.22,.01,.45);
    },
    // After every step of the rules: the signs before the attacks, blows on the guardian, its change and its death.
    follow(boss) {
      const heard = open(), lost = boss.health < health;
      health = boss.health;
      if (boss.state !== state) {
        // Back to sleep: the hero has fallen or left, and the fight must not sound on behind him.
        if (heard && boss.state === 'sleep') { fade(bus); bus = channel(1); }
        state = boss.state;
        last = 0;
      }
      const from = last;
      last = boss.t;
      if (quiet) quiet--;
      if (!heard) return;
      for (const [at,name,k] of score[state] ?? []) if (at > from && at <= boss.t) beats[name](k);
      for (const e of boss.events) {
        if (e.kind === 'reel') reel();
        else if (e.kind === 'bell' && state !== 'shift') knock();
      }
      if (lost && !quiet) { quiet = 5; hurt(boss.open); }
    },
    // Each frame, with the place of the player: the water of the chamber, and the bells that still hum while nobody fights.
    room(x, z, level) {
      const u = x-cx, v = -z-cy, away = Math.hypot(Math.max(west-u,0,u-east),Math.max(south-v,0,v-north));
      const ctx = open();
      if (!ctx || ctx.currentTime < next) return;
      const now = ctx.currentTime, near = Math.max(0,1-away/carries);
      next = now+.12;
      if (!near) {
        if (water) { fade(water.gain); still(.5); }
        return;
      }
      if (!water) {
        const gain = channel(0), filters = [['bandpass',.6],['lowpass',.5]].map(([type,q]) => {
          const filter = ctx.createBiquadFilter();
          filter.type = type;
          filter.Q.value = q;
          filter.connect(gain);
          return filter;
        });
        const sources = filters.map((filter,i) => {
          const source = ctx.createBufferSource();
          source.buffer = noise;
          source.loop = true;
          source.playbackRate.value = i ? .5 : .83;
          source.connect(filter);
          source.start(now);
          return source;
        });
        filters[1].frequency.value = 140;
        water = {gain,sources,filter:filters[0]};
      }
      // It laps slowly, and runs louder and lower once it has risen.
      const high = Math.max(0,Math.min(1,(level-waters[0])/(waters[1]-waters[0]))), lap = .5+.3*Math.sin(now*.9)+.2*Math.sin(now*2.3);
      water.gain.gain.setTargetAtTime(near*near*(.03+.025*high)*(.7+.6*lap),now,.2);
      water.filter.frequency.setTargetAtTime(520-120*high+150*lap,now,.3);
      if (now < murmur) return;
      murmur = now+14+10*Math.random();
      // Never while it fights: there the bells count down to the ring.
      if (near === 1 && (state === 'sleep' || state === 'dead')) ringing(bells[Math.floor(Math.random()*3)]/2,.3,{rise:.9});
    },
    // When the chamber is put away.
    stop() {
      if (!context) return;
      if (!line() || context.state !== 'running') return cut();
      fade(bus);
      if (water) { fade(water.gain); still(.5); }
      context = out = bus = null;
    }
  };
}
