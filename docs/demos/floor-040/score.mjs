// Original F040 score. An event is [MIDI pitch, gain, duration (s), voice].
const harmonies=[
  [50,57,62,66],[45,52,61,64],[47,54,59,62],[43,50,59,62],
  [50,57,62,66],[42,49,57,61],[43,50,59,62],[45,52,61,64]
];
const phrases=[
  [74,0,69,71,78,0,76,0],[73,0,0,69,76,0,0,0],
  [71,0,74,76,78,0,81,0],[79,0,78,0,74,0,0,0],
  [66,69,74,0,78,0,76,0],[73,0,69,0,66,0,0,0],
  [67,0,71,0,74,76,79,0],[76,0,73,0,69,0,0,0]
];
const minor=[38,38,34,36,38,41,43,33];
const pulse=[0,1,2,1,3,2,1,2];
export const bpm=zone=>zone==='guard'||zone==='boss'?128:zone==='stairs'?72:96;
export function notesAt(zone,index,phase=1,rest=false){
  const bar=Math.floor(index/8)%32,i=index%8,notes=[];
  const play=(n,v,d,type='pluck')=>notes.push([n,v,d,type]);
  if(zone==='stairs'){
    if(i===0)play(38,.067,2.4,'bow');
    if(i===3||i===6)play(i===3?57:50,.03,1.1);
    if(bar%2&&i===5)play(81,.012,1.2,'bell');
  }else if(zone==='boss'||zone==='guard'){
    const root=minor[bar%8];
    const off=[0,7,12,7,0,12,19,7][i];
    play(root+off,.043,.21,'bow');
    if(!rest&&(i===0||i===4||phase>=2&&i===3||phase===3&&i===7))
      play(35,.10,.22,'drum');
    if(phase>=2&&(i===0||i===5))play(root+19,.046,.56,'reed');
    if(phase===3&&i%2)play(root+24,.032,.18);
  }else if(zone==='cleared'){
    if(bar===0&&i<5)play([62,66,69,74,81][i],.083,1.9,'bell');
  }else if(['town','bridge','creek'].includes(zone)){
    const chord=harmonies[bar%8];
    if(i===0)play(chord[0]-12,zone==='creek'?.11:.074,2.15,'bow');
    if(i%2===0||zone!=='bridge')play(chord[pulse[i]]+(zone==='creek'?0:12),.044,.73);
    const tune=phrases[bar%8][i];
    if(tune&&bar>=8&&bar<24)
      play(tune+(zone==='creek'?-12:0),.043,phrases[bar%8][i+1]?.30:.59,'reed');
    if(bar>=16&&i===4)play(chord[3]+12,.022,1.2,'bell');
  }
  return notes;
}

// Floor 040 synthesizes its own effects. Do not preload Floor 001's
// optional, document-relative Ogg bank in the browser or offline bundle.
export function proceduralAudio(engine){
  if(engine.bgm?.trackUrls)engine.bgm.trackUrls={};
  if(engine.sfx)engine.sfx={attach(){},preloadGroup(){},play(){return false}};
  return engine;
}
export class Score{
  constructor(){
    this.zone='town';this.phase=1;this.rest=false;this.lastStep=0;
    this.timer=null;this.index=0;this.next=0;this.volume=.64;
  }
  start(ctx){
    if(!ctx||this.timer!==null)return;
    this.ctx=ctx;
    this.bus=ctx.createGain();this.bus.gain.value=0;
    this.bus.connect(ctx.destination);
    this.rain=ctx.createGain();this.rain.gain.value=0;this.rain.connect(this.bus);
    const buf=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
    const data=buf.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=2*Math.random()-1;
    this.noise=buf;
    this.hiss=ctx.createBufferSource();this.hiss.buffer=buf;this.hiss.loop=true;
    const filter=ctx.createBiquadFilter();filter.frequency.value=3800;
    this.hiss.connect(filter).connect(this.rain);this.hiss.start();
    this.next=ctx.currentTime+.03;
    this.timer=setInterval(()=>this.pump(),45);
  }
  set(zone,phase=1,rest=false){
    const outdoors=s=>['town','bridge','creek'].includes(s);
    if(zone!==this.zone){
      if(!(outdoors(zone)&&outdoors(this.zone))){
        this.index=0;this.next=(this.ctx?.currentTime||0)+.04;
      }
      this.zone=zone;
      if(this.rain&&!outdoors(zone))this.rain.gain.setTargetAtTime(0,this.ctx.currentTime,.08);
    }
    this.phase=phase;this.rest=rest;
  }
  enable(on){
    this.on=on;
    if(this.bus)this.bus.gain.setTargetAtTime(on?this.volume:0,this.ctx.currentTime,.035);
  }
  weather(w){
    if(!this.on||!this.ctx)return;
    const t=this.ctx.currentTime;
    this.rain.gain.setTargetAtTime(w.rain*.074,t,.25);
    if(w.rain>.78&&t>=(this.thunder||0)){
      this.rumble(122,.56,2.4);
      this.thunder=t+11+Math.random()*6;
    }
  }
  rumble(hz,gain,duration){
    const ctx=this.ctx,t=ctx.currentTime,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    src.buffer=this.noise;filter.frequency.value=hz;
    const g=ctx.createGain();g.gain.value=.0001;
    g.gain.linearRampToValueAtTime(gain,t+duration*.09);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    src.connect(filter).connect(g).connect(this.bus);src.start(t);src.stop(t+duration);
  }
  rivets(lane){
    if(!this.on||!this.ctx)return;
    [74,81,78,76,74].forEach((note,i)=>{
      this.tone(this.ctx.currentTime+.15*i,note-(lane==='creek'?12:0),.071,.52,'bell');
    });
  }
  wildlife(kind,distance){
    if(!this.on||!this.ctx||distance>=10)return;
    const now=this.ctx.currentTime;
    if(now<(this.nextCall||0))return;
    const kobold=kind===2;
    const gain=(1-distance/10)*.18;
    this.rumble(kobold?390:244,gain,kobold?.58:.31);
    if(!kobold)this.rumble(135,gain*.62,.42);
    this.nextCall=now+(kobold?7:5);
  }
  footstep(walking){
    if(!walking||!this.on||!this.ctx||this.ctx.currentTime<this.lastStep+.31)return;
    this.lastStep=this.ctx.currentTime;
    const wet=this.zone==='creek';
    this.rumble(wet?2200:790,wet?.14:.23,.135);
    if(this.zone==='stairs')this.tone(this.lastStep+.095,55,.029,.29,'bell');
  }
  tone(t,n,v,d,voice){
    const ctx=this.ctx,hz=440*2**((n-69)/12);
    const partials=voice==='bell'?[[1,1],[2.01,.36],[3.98,.11]]:
      voice==='bow'?[[1,1],[2.002,.39],[3,.16]]:[[1,1]];
    for(const [ratio,gain] of partials){
      const osc=ctx.createOscillator(),g=ctx.createGain();
      osc.type=voice==='pluck'||voice==='reed'?'triangle':'sine';
      osc.frequency.setValueAtTime(hz*ratio,t);
      if(voice==='drum')osc.frequency.exponentialRampToValueAtTime(32,t+d*.6);
      const swell=voice==='bow'||voice==='reed';
      g.gain.setValueAtTime(.0001,t);
      g.gain.linearRampToValueAtTime(v*gain,t+(swell?.05:.007));
      if(swell)g.gain.linearRampToValueAtTime(v*gain*.75,t+d*.64);
      g.gain.exponentialRampToValueAtTime(.0001,t+d);
      osc.connect(g).connect(this.bus);
      osc.start(t);osc.stop(t+d+.01);
    }
  }
  pump(){
    if(!this.on)return;
    const now=this.ctx.currentTime;
    if(this.next<now)this.next=now+.012;
    while(this.next<now+.15){
      for(const args of notesAt(this.zone,this.index,this.phase,this.rest))this.tone(this.next,...args);
      this.next+=30/bpm(this.zone);
      this.index=(this.index+1)%256;
    }
  }
}
