/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 程序化音效
 * 職責：風、鋼鐵、鐘聲合成音效
 * 來源：原單檔 index.html 第 3853–3886 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：rr
 * 匯出（kernel 共享）：initAudio, sfx, soundOn, windGain
 */

let kernel;
let AC;


function initAudio(){
  if(AC){if(AC.state==="suspended")AC.resume();return}
  try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return}
  var len=AC.sampleRate*3,buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0),last=0;
  for(var i=0;i<len;i++){var w=Math.random()*2-1;last=(last+0.02*w)/1.02;d[i]=last*3.2;}
  var src=AC.createBufferSource();src.buffer=buf;src.loop=true;
  var f=AC.createBiquadFilter();f.type="lowpass";f.frequency.value=420;
  kernel.windGain=AC.createGain();kernel.windGain.gain.value=0.12;
  src.connect(f);f.connect(kernel.windGain);kernel.windGain.connect(AC.destination);src.start();
  var lfo=AC.createOscillator(),lg=AC.createGain();
  lfo.frequency.value=0.07;lg.gain.value=190;lfo.connect(lg);lg.connect(f.frequency);lfo.start();
}

function tone(freq,dur,type,vol,slide,delay){
  if(!AC||!kernel.soundOn)return;
  var t0=AC.currentTime+(delay||0);
  var o=AC.createOscillator(),g=AC.createGain();
  o.type=type||"sine";o.frequency.setValueAtTime(freq,t0);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,slide),t0+dur);
  g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol||0.15,t0+0.012);
  g.gain.exponentialRampToValueAtTime(0.0008,t0+dur);
  o.connect(g);g.connect(AC.destination);o.start(t0);o.stop(t0+dur+0.05);
}

function noiseHit(dur,freq,vol,type,delay){
  if(!AC||!kernel.soundOn)return;
  var t0=AC.currentTime+(delay||0);
  var len=Math.ceil(AC.sampleRate*dur),buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);
  for(var i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  var s=AC.createBufferSource();s.buffer=buf;
  var f=AC.createBiquadFilter();f.type=type||"bandpass";f.frequency.value=freq;f.Q.value=1.1;
  var g=AC.createGain();g.gain.value=vol;
  s.connect(f);f.connect(g);g.connect(AC.destination);s.start(t0);
}

function sfx(name){
  if(!AC||!kernel.soundOn)return;
  if(name==="swing"){noiseHit(0.16,2600,0.16,"bandpass");tone(1400,0.14,"sine",0.045,420);}
  else if(name==="swing2"){noiseHit(0.18,1900,0.18,"bandpass");tone(900,0.16,"sine",0.05,300);}
  else if(name==="hit"){noiseHit(0.12,3400,0.24,"highpass");tone(2100,0.3,"triangle",0.1,1500);tone(3150,0.22,"sine",0.06,2400);}
  else if(name==="crit"){kernel.sfx("hit");tone(4200,0.5,"sine",0.1,3200);tone(5600,0.4,"sine",0.06,4400,0.03);}
  else if(name==="shatter"){for(var i=0;i<9;i++)tone(kernel.rr(2400,6200),0.5,"sine",0.055,kernel.rr(1200,2400),i*0.035);
    noiseHit(0.4,5200,0.14,"highpass");}
  else if(name==="hurt"){tone(160,0.22,"sawtooth",0.1,80);noiseHit(0.14,500,0.16,"lowpass");}
  else if(name==="alert")tone(880,0.14,"triangle",0.07,880);
  else if(name==="roar"){tone(92,0.8,"sawtooth",0.13,58);tone(138,0.7,"square",0.05,74);noiseHit(0.7,300,0.12,"lowpass");}
  else if(name==="howl"){tone(420,0.9,"sine",0.09,760);tone(760,0.7,"sine",0.07,520,0.55);}
  else if(name==="dragon"){tone(64,1.5,"sawtooth",0.17,44);tone(96,1.3,"sawtooth",0.1,58);
    tone(192,1.1,"square",0.045,110);noiseHit(1.2,240,0.16,"lowpass");}
  else if(name==="breath"){noiseHit(1.9,1400,0.2,"bandpass");noiseHit(1.9,4200,0.1,"highpass",0.05);}
  else if(name==="slam"){tone(58,0.5,"sine",0.24,34);noiseHit(0.4,220,0.2,"lowpass");}
  else if(name==="sting")noiseHit(0.14,3200,0.12,"bandpass");
  else if(name==="swingE")noiseHit(0.16,1200,0.1,"bandpass");
  else if(name==="chime"){tone(1568,0.7,"sine",0.09);tone(2093,0.8,"sine",0.07,null,0.07);tone(2637,0.9,"sine",0.05,null,0.14);}
  else if(name==="gate"){tone(52,1.4,"sawtooth",0.07,40);noiseHit(1.2,180,0.1,"lowpass");
    for(var j=0;j<6;j++)noiseHit(0.08,900,0.06,"bandpass",j*0.2);}
  else if(name==="teleport"){for(var k=0;k<12;k++)tone(600+k*260,0.7,"sine",0.06,1200+k*420,k*0.06);
    noiseHit(1.4,3000,0.08,"highpass",0.1);}
  else if(name==="heal"){tone(1046,0.6,"sine",0.08);tone(1568,0.8,"sine",0.07,null,0.09);}
  else if(name==="step")noiseHit(0.07,300,0.05,"lowpass");
  else if(name==="dummy"){noiseHit(0.1,700,0.16,"bandpass");tone(190,0.16,"triangle",0.08,120);}
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.initAudio = initAudio;
  kernel.sfx = sfx;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ audio: synthesized wind, steel, chimes ============ */
AC = null;
kernel.soundOn = true;
kernel.windGain = null;
}
