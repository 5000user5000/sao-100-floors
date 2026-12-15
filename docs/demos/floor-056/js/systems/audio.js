/**
 * 第 56 層 帕尼村與巨樹古道 — 程序化音效
 * 職責：風、蟲鳴、鋼鐵聲與原創搖籃曲
 * 來源：原單檔 index.html 第 4819–4946 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：LULU, V3, __yield, clamp, groundH, rng, rr, snake, spawnNote, sstep
 * 匯出（kernel 共享）：AU, SFX, audioInit, audioTick, playLullaby
 */

let kernel;
let now, LULLABY;


function audioInit(){
  if(kernel.AU.ctx){if(kernel.AU.ctx.state==="suspended")kernel.AU.ctx.resume();return}
  try{
    const ctx=kernel.AU.ctx=new (window.AudioContext||window.webkitAudioContext)();
    kernel.AU.master=ctx.createGain();kernel.AU.master.gain.value=.9;kernel.AU.master.connect(ctx.destination);
    const ir=ctx.createBuffer(2,ctx.sampleRate*2.6,ctx.sampleRate);
    for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);
      for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2.6)}
    kernel.AU.verb=ctx.createConvolver();kernel.AU.verb.buffer=ir;
    kernel.AU.verbGain=ctx.createGain();kernel.AU.verbGain.gain.value=.5;
    kernel.AU.verb.connect(kernel.AU.verbGain);kernel.AU.verbGain.connect(kernel.AU.master);
    const nb=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
    const nd=nb.getChannelData(0);let last=0;
    for(let i=0;i<nd.length;i++){const w=Math.random()*2-1;last=(last+.035*w)/1.035;nd[i]=last*3.2}
    kernel.AU.noise=nb;
    const wind=ctx.createBufferSource();wind.buffer=nb;wind.loop=true;
    kernel.AU.windFilter=ctx.createBiquadFilter();kernel.AU.windFilter.type="bandpass";
    kernel.AU.windFilter.frequency.value=420;kernel.AU.windFilter.Q.value=.55;
    kernel.AU.windGain=ctx.createGain();kernel.AU.windGain.gain.value=.14;
    wind.connect(kernel.AU.windFilter);kernel.AU.windFilter.connect(kernel.AU.windGain);kernel.AU.windGain.connect(kernel.AU.master);
    wind.start();
    const hiss=ctx.createBufferSource();hiss.buffer=nb;hiss.loop=true;hiss.playbackRate.value=1.7;
    const hf=ctx.createBiquadFilter();hf.type="highpass";hf.frequency.value=2600;
    kernel.AU.hissGain=ctx.createGain();kernel.AU.hissGain.gain.value=.012;
    hiss.connect(hf);hf.connect(kernel.AU.hissGain);kernel.AU.hissGain.connect(kernel.AU.master);hiss.start();
  }catch(e){kernel.AU.ctx=null}
}

function env(g,t,a,peak,dur){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);
  g.gain.exponentialRampToValueAtTime(.0001,t+dur)}

function tone(freq,t,dur,peak,type,verb,glide){
  if(!kernel.AU.ctx||!kernel.AU.on)return;const ctx=kernel.AU.ctx;
  const o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type||"sine";o.frequency.setValueAtTime(freq,t);
  if(glide)o.frequency.exponentialRampToValueAtTime(glide,t+dur);
  env(g,t,.012,peak,dur);o.connect(g);g.connect(kernel.AU.master);
  if(verb!==false)g.connect(kernel.AU.verb);
  o.start(t);o.stop(t+dur+.1);
}

function noiseHit(t,dur,peak,fType,f0,f1,q){
  if(!kernel.AU.ctx||!kernel.AU.on)return;const ctx=kernel.AU.ctx;
  const s=ctx.createBufferSource();s.buffer=kernel.AU.noise;s.loop=true;
  s.playbackRate.value=kernel.rr(.9,1.25);
  const f=ctx.createBiquadFilter();f.type=fType||"bandpass";f.Q.value=q||1;
  f.frequency.setValueAtTime(f0,t);
  if(f1)f.frequency.exponentialRampToValueAtTime(f1,t+dur);
  const g=ctx.createGain();env(g,t,.008,peak,dur);
  s.connect(f);f.connect(g);g.connect(kernel.AU.master);g.connect(kernel.AU.verb);
  s.start(t,kernel.rr(0,2));s.stop(t+dur+.1);
}

function playLullaby(){
  if(!kernel.AU.ctx)return;const t0=now()+.15,beat=.62;
  kernel.AU.lullabyEnd=t0+48*beat;kernel.AU.noteQueue=[];
  LULLABY.forEach(n=>{
    const t=t0+n[0]*beat,f=440*Math.pow(2,(n[1]-69)/12);
    if(kernel.AU.on){
      tone(f,t,2.4,.17,"sine");tone(f*3,t,.7,.035,"sine");tone(f*2,t,1.1,.05,"sine");
      tone(f/2,t,2.8,.05,"triangle");
    }
    kernel.AU.noteQueue.push(t);
  });
  [[0,50,57,62],[12,47,54,62],[24,45,52,57],[36,50,57,62]].forEach(ch=>{
    const t=t0+ch[0]*beat;
    ch.slice(1).forEach(m=>{const f=440*Math.pow(2,(m-69)/12);
      if(kernel.AU.on){tone(f,t,7.6,.045,"triangle");tone(f*2,t,7,.014,"sine")}})});
}

function audioTick(time,night,playerPos){
  if(!kernel.AU.ctx)return;
  const gust=.5+.5*Math.sin(time*.23)+.3*Math.sin(time*.071+2);
  const canyon=kernel.sstep(-30,-55,playerPos.x);
  kernel.AU.windGain.gain.value=kernel.AU.on?(.07+gust*.085+canyon*.09):0;
  kernel.AU.windFilter.frequency.value=340+gust*330+canyon*260;
  kernel.AU.hissGain.gain.value=kernel.AU.on?(.006+gust*.012):0;
  const dSnake=playerPos.distanceTo(kernel.snake.headPos);
  const crickets=night>.55&&dSnake>40&&kernel.snake.dead===0?1:(night>.55&&kernel.snake.dead>0?1:0);
  if(kernel.AU.on&&crickets&&time>kernel.AU.nextChirp){
    kernel.AU.nextChirp=time+kernel.rr(.14,.6);
    kernel.SFX.chirp(.028*night*kernel.clamp((dSnake-36)/30,.15,1));
  }
  if(kernel.AU.on&&night<.35&&time>kernel.AU.nextBird){kernel.AU.nextBird=time+kernel.rr(3,9);if(dSnake>44)kernel.SFX.bird()}
  while(kernel.AU.noteQueue.length&&now()>=kernel.AU.noteQueue[0]){
    kernel.AU.noteQueue.shift();
    kernel.spawnNote(new kernel.V3(kernel.LULU.x,kernel.groundH(kernel.LULU.x,kernel.LULU.z)+1.5,kernel.LULU.z));
    if(kernel.rng()>.5)kernel.spawnNote(kernel.snake.headPos.clone().add(new kernel.V3(kernel.rr(-2,2),1.6,kernel.rr(-2,2))));
  }
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.audioInit = audioInit;
  kernel.playLullaby = playLullaby;
  kernel.audioTick = audioTick;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ══════════ procedural audio: wind, crickets, steel, an original lullaby ══════════ */
kernel.AU = {ctx:null,on:true,windGain:null,windFilter:null,nextChirp:0,nextBird:0,lullabyEnd:0,noteQueue:[]};

now = ()=>kernel.AU.ctx?kernel.AU.ctx.currentTime:0;

kernel.SFX = {
  swoosh(heavy){noiseHit(now(),heavy?.34:.24,heavy?.5:.34,"bandpass",heavy?900:1500,heavy?240:420,1.6);
    tone(heavy?196:262,now(),.22,.05,"triangle",true,heavy?130:175)},
  clang(big){const t=now();[big?392:587,big?587:880,big?987:1318,1568,2093].forEach((f,i)=>
      tone(f*kernel.rr(.995,1.005),t,1.1-i*.16,(big?.22:.15)/(i+1),"triangle"));
    noiseHit(t,.12,.4,"highpass",3200,null,.7)},
  straw(){noiseHit(now(),.2,.42,"bandpass",900,300,.8);tone(98,now(),.18,.16,"sine",true,70)},
  step(run){noiseHit(now(),.09,run?.14:.08,"lowpass",run?520:400,null,.6)},
  land(){noiseHit(now(),.16,.3,"lowpass",340,null,.6);tone(72,now(),.2,.14,"sine",true,54)},
  jump(){noiseHit(now(),.14,.1,"bandpass",500,900,.8)},
  airdash(){const t=now();noiseHit(t,.34,.3,"bandpass",2400,520,1.1);
    noiseHit(t,.2,.14,"highpass",3600,null,.7);tone(1046,t,.3,.06,"sine",true,1568);
    tone(1568,t+.05,.34,.045,"sine",true,2093)},
  dashDenied(){const t=now();tone(233,t,.17,.075,"triangle",true,174);
    noiseHit(t,.1,.06,"bandpass",620,340,1.4)},
  creak(){const t=now();tone(64,t,1.5,.13,"sawtooth",true,47);tone(96,t+.1,1.2,.06,"sawtooth",true,71);
    noiseHit(t,1.3,.07,"bandpass",300,180,2.4)},
  roar(){const t=now();tone(55,t,1.7,.4,"sawtooth",true,38);tone(82.5,t+.05,1.5,.22,"sawtooth",true,57);
    tone(110,t+.1,1.2,.12,"square",true,74);noiseHit(t,1.6,.3,"lowpass",700,180,.7)},
  shatter(){const t=now();for(let i=0;i<16;i++)tone(kernel.rr(1400,4200),t+kernel.rr(0,.5),kernel.rr(.4,1.1),.07,"sine");
    noiseHit(t,.5,.3,"highpass",2400,null,.6);tone(523,t+.15,1.6,.12,"sine");tone(784,t+.3,1.8,.1,"sine")},
  ui(){tone(880,now(),.35,.09,"sine");tone(1318,now()+.06,.45,.07,"sine")},
  hurt(big){noiseHit(now(),big?.28:.18,big?.42:.28,"lowpass",big?420:620,null,.7);
    tone(big?82:110,now(),.28,.18,"sine",true,big?55:76)},
  alert(){tone(1174,now(),.18,.055,"sine");tone(1568,now()+.07,.22,.045,"sine")},
  bark(){const t=now();tone(196,t,.13,.13,"sawtooth",true,130);
    noiseHit(t,.12,.16,"bandpass",760,380,1.2)},
  pickup(){tone(784,now(),.3,.08,"sine");tone(1174,now()+.07,.42,.07,"sine");
    tone(1568,now()+.14,.55,.05,"sine")},
  chirp(vol){const t=now();for(let i=0;i<4;i++)tone(4300+kernel.rr(-200,300),t+i*.07,.05,vol,"sine",false)},
  bird(){const t=now(),f=kernel.rr(2200,3100);
    tone(f,t,.14,.05,"sine",true,f*1.24);tone(f*1.12,t+.18,.11,.045,"sine",true,f*.94);
    if(kernel.rng()>.5)tone(f*1.3,t+.36,.16,.04,"sine",true,f*1.05)},
};

/* 「鐵甲大蛇也會睡」— original pentatonic music-box lullaby, D major */
LULLABY = [[0,74],[1,71],[2,69],[3,71],[4,74],[6,76],[7,74],[8,71],[9,69],[10,66],
  [12,69],[13,71],[14,74],[15,71],[16,69],[18,66],[19,64],[20,66],[21,69],[22,62],
  [24,74],[25,76],[26,78],[27,76],[28,74],[30,71],[31,74],[32,71],[33,69],[34,71],
  [36,69],[37,66],[38,64],[39,66],[40,62],[44,69],[45,66],[46,62]];


await kernel.__yield();
}
