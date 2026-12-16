/**
 * 第 47 層 回憶之丘與繁花之城 — 程序化音效
 * 職責：合成音效與環境聲
 * 來源：原單檔 index.html 第 4230–4230 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：nightT
 * 匯出（kernel 共享）：Snd
 */

let kernel;


/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ---------- 程序化音效 ---------- */
kernel.Snd = {ctx:null,on:true,
  init(){if(this.ctx){if(this.ctx.state==="suspended")this.ctx.resume();return}
    try{this.ctx=new (window.AudioContext||window.webkitAudioContext)();
      this.master=this.ctx.createGain();this.master.gain.value=.8;
      const comp=this.ctx.createDynamicsCompressor();
      this.master.connect(comp);comp.connect(this.ctx.destination);
      // 殘響
      const len=this.ctx.sampleRate*2.4,buf=this.ctx.createBuffer(2,len,this.ctx.sampleRate);
      for(let c=0;c<2;c++){const d=buf.getChannelData(c);
        for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6)}
      this.verb=this.ctx.createConvolver();this.verb.buffer=buf;
      this.wet=this.ctx.createGain();this.wet.gain.value=.4;
      this.verb.connect(this.wet);this.wet.connect(this.master);
      this.ambient();
    }catch(e){}},
  env(g,t,a,d,peak){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);
    g.gain.exponentialRampToValueAtTime(.0001,t+a+d)},
  tone(f,type,a,d,peak,slide,verb){if(!this.ctx||!this.on)return;
    const t=this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain();
    o.type=type||"sine";o.frequency.setValueAtTime(f,t);
    if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,slide),t+a+d);
    this.env(g,t,a,d,peak);o.connect(g);g.connect(this.master);
    if(verb!==false)g.connect(this.verb);
    o.start(t);o.stop(t+a+d+.1)},
  noise(a,d,peak,f0,f1,q){if(!this.ctx||!this.on)return;
    const t=this.ctx.currentTime,len=this.ctx.sampleRate*(a+d+.1);
    const buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate),ch=buf.getChannelData(0);
    for(let i=0;i<len;i++)ch[i]=Math.random()*2-1;
    const src=this.ctx.createBufferSource();src.buffer=buf;
    const fl=this.ctx.createBiquadFilter();fl.type="bandpass";fl.Q.value=q||1;
    fl.frequency.setValueAtTime(f0,t);fl.frequency.exponentialRampToValueAtTime(f1,t+a+d);
    const g=this.ctx.createGain();this.env(g,t,a,d,peak);
    src.connect(fl);fl.connect(g);g.connect(this.master);g.connect(this.verb);
    src.start(t)},
  ambient(){ // 風 + 遠處鳥鳴 + 花田蟲鳴
    const ctx=this.ctx,len=ctx.sampleRate*4,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);
    let last=0;for(let i=0;i<len;i++){last=(last+.02*(Math.random()*2-1))/1.02;d[i]=last*3.2}
    const src=ctx.createBufferSource();src.buffer=buf;src.loop=true;
    const fl=ctx.createBiquadFilter();fl.type="lowpass";fl.frequency.value=420;
    this.windG=ctx.createGain();this.windG.gain.value=.12;
    src.connect(fl);fl.connect(this.windG);this.windG.connect(this.master);src.start();
    const lfo=ctx.createOscillator(),lg=ctx.createGain();
    lfo.frequency.value=.07;lg.gain.value=.06;lfo.connect(lg);lg.connect(this.windG.gain);lfo.start();
    const chirp=()=>{if(!this.on||kernel.nightT>.5){setTimeout(chirp,3000);return}
      const n=2+(Math.random()*4|0),base=2400+Math.random()*1600;
      for(let i=0;i<n;i++)setTimeout(()=>this.tone(base+Math.random()*700,"sine",.012,.14,.045,base*1.3),i*130+Math.random()*60);
      setTimeout(chirp,1800+Math.random()*5200)};
    setTimeout(chirp,900);
  },
  ui(){this.tone(1320,"sine",.005,.16,.12,1760)},
  talk(){this.tone(880+Math.random()*220,"sine",.004,.07,.035)},
  swing(n){this.noise(.02,.2,.34,900+n*300,3400+n*700,1.4);this.tone(220+n*90,"triangle",.01,.18,.06,90)},
  hit(crit){this.noise(.004,.14,.4,2400,700,.8);this.tone(crit?1560:980,"triangle",.004,.22,.16,420);
    if(crit)this.tone(2340,"sine",.004,.4,.12)},
  shatter(){for(let i=0;i<9;i++)setTimeout(()=>this.tone(1800+Math.random()*2600,"sine",.003,.5,.09),i*36);
    this.noise(.005,.5,.2,5200,1400,.6)},
  bell(){const f=196;
    [[1,.5,4.5],[2.02,.3,3.4],[2.74,.2,2.6],[3.76,.13,1.8],[5.4,.07,1.1],[8.9,.035,.6]].forEach(([m,p,d])=>
      this.tone(f*m,"sine",.004,d,p));
    this.noise(.003,.12,.1,3800,1200,2)},
  coin(){this.tone(2093,"sine",.004,.5,.14);setTimeout(()=>this.tone(2637,"sine",.004,.7,.1),70);
    setTimeout(()=>this.noise(.01,.3,.08,3000,900,1),240)},
  bloom(){[523.25,659.25,783.99,1046.5,1318.5,1568].forEach((f,i)=>
      setTimeout(()=>this.tone(f,"sine",.02,2.4,.13),i*190));
    this.noise(.4,2.2,.05,6000,9000,.5)},
  warp(){this.noise(.08,.7,.2,400,5200,1.2);this.tone(440,"sine",.05,.8,.1,1320)},
  hurt(){this.tone(160,"sawtooth",.005,.2,.12,80);this.noise(.004,.12,.18,700,240,1)},
  bite(){this.noise(.004,.1,.34,1500,300,1);this.tone(120,"triangle",.004,.16,.2,60)},
  pollen(){this.noise(.02,.3,.14,900,2600,1)},
  step(run){this.noise(.004,.07,run?.075:.045,340,150,.7)},
};
}
