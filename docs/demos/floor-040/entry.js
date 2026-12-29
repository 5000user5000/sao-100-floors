// A standalone Floor 040 take on the Floor 001 launch, using the field renderer.
import {partyNames} from './plaza.mjs';
import * as T from 'three';

const $=id=>document.getElementById(id);
const sat=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=sat(x);return x*x*(3-2*x)};
const senses=[
  ['TOUCH','觸覺接駁','#18adf5',880],['SIGHT','視覺同步','#06c797',988],
  ['HEARING','聽覺連結','#fc5775',1175],['TASTE','味覺校準','#efac1b',1319],
  ['SMELL','嗅覺載入','#996af1',1568]
];
const landingAt=4.65, end=landingAt+2.4;

function dispose(group){
  group.removeFromParent();
  const assets=new Set();
  group.traverse(o=>{if(o.isMesh)assets.add(o.geometry).add(o.material);if(o.isInstancedMesh)o.dispose()});
  for(const item of assets)item.dispose();
}

// Position is a function of elapsed time so a slow device follows the same flight.
function lightTunnel(){
  const scene=new T.Scene(),eye=new T.PerspectiveCamera(48,1,.08,195);
  scene.background=new T.Color(0xf4faff);
  scene.fog=new T.Fog(0xf8fcff,10,105);
  const colors=[...senses.map(s=>s[2]),'#226cf4','#63d6fa','#87aaff'];
  const prism=new T.BoxGeometry(1,1,1),tints=[];
  for(let i=0;i<prism.attributes.position.count;i++){
    const k=[.53,.87,1,.46,.94,1][Math.floor(i/4)];
    tints.push(k,k,k);
  }
  prism.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  const count=440,bars=new T.InstancedMesh(prism,
    new T.MeshBasicMaterial({transparent:true,opacity:.72,vertexColors:true,depthWrite:false,toneMapped:false}),count);
  const rings=new T.InstancedMesh(new T.TorusGeometry(7,.045,5,96),
    new T.MeshBasicMaterial({color:0x64b6e0,transparent:true,opacity:.43,depthWrite:false,toneMapped:false}),13);
  scene.add(bars,rings);
  bars.frustumCulled=rings.frustumCulled=false;
  const dummy=new T.Object3D();
  // Sample outwards from the optical centre only during the rapid part of the dive.
  const buffer=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const lens=new T.Scene(),quadCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const shader=new T.ShaderMaterial({
    uniforms:{picture:{value:buffer.texture},velocity:{value:0}},
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 coord;
      uniform sampler2D picture;uniform float velocity;
      void main(){
        vec2 ray=coord-.5, delta=ray*length(ray)*velocity;
        vec3 light=vec3(0.);
        for(int i=0;i<6;i++){
          vec2 p=coord-float(i)*.043*delta;
          light+=texture2D(picture,p).rgb;
        }
        light/=6.;
        light.r=mix(light.r,texture2D(picture,coord+.024*delta).r,.34);
        light.b=mix(light.b,texture2D(picture,coord-.024*delta).b,.34);
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
      }`
  });
  lens.add(new T.Mesh(new T.PlaneGeometry(2,2),shader));
  let seed=406;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const data=Array.from({length:count},(_,i)=>{
    bars.setColorAt(i,new T.Color(colors[i%colors.length]));
    const angle=random()*Math.PI*2,r=4.6+random()**1.32*21;
    return {x:r*Math.cos(angle),y:r*Math.sin(angle),angle,start:random()*165,
      w:.09+random()**2*.88,len:2+random()*14,rate:.68+random()*.52};
  });
  return {
    draw(renderer,t,aspect){
      const u=sat((t-2.33)/1.55),speed=u**2.4,travel=13*t+157*u**3.4;
      eye.aspect=aspect;eye.fov=48+speed*61;
      eye.rotation.z=.035*Math.sin(t*1.6)+.18*speed;eye.updateProjectionMatrix();
      for(const [i,a] of data.entries()){
        const z=((a.start+travel*a.rate)%165)-132;
        dummy.position.set(a.x,a.y,z);
        dummy.rotation.set(0,0,a.angle);
        dummy.scale.set(a.w,.12+a.w*.56,a.len*(1+speed*2.1));
        dummy.updateMatrix();bars.setMatrixAt(i,dummy.matrix);
      }
      for(let i=0;i<rings.count;i++){
        dummy.position.set(0,0,(i*12+travel)%156-149);
        dummy.rotation.set(.06*Math.sin(i),.07*Math.cos(i),0);
        dummy.scale.setScalar(1+(i%3)*.13);dummy.updateMatrix();rings.setMatrixAt(i,dummy.matrix);
      }
      bars.instanceMatrix.needsUpdate=rings.instanceMatrix.needsUpdate=true;
      const canvas=renderer.domElement,scale=Math.min(1,1280/Math.max(canvas.width,canvas.height));
      buffer.setSize(Math.max(1,Math.round(canvas.width*scale)),Math.max(1,Math.round(canvas.height*scale)));
      shader.uniforms.velocity.value=speed;
      renderer.setRenderTarget(buffer);renderer.render(scene,eye);
      renderer.setRenderTarget(null);renderer.render(lens,quadCamera);
    },
    release(){dispose(scene);dispose(lens);buffer.dispose()}
  };
}

function gateLight(scene){
  const group=new T.Group();scene.add(group);group.position.set(0,.045,-3);
  const glow=()=>new T.MeshBasicMaterial({color:0x72eaff,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false});
  const shaft=new T.Mesh(new T.CylinderGeometry(1.28,1.28,15,48,1,true),glow());
  shaft.position.y=7.5;group.add(shaft);
  const hoops=new T.InstancedMesh(new T.TorusGeometry(1,.022,5,80),glow(),4);
  const shards=new T.InstancedMesh(new T.OctahedronGeometry(1),glow(),82);
  const obj=new T.Object3D();
  group.add(hoops,shards);
  hoops.frustumCulled=shards.frustumCulled=false;
  return {
    draw(t){
      const a=1-ease((t-.4)/1.6);
      shaft.material.opacity=.16*a;hoops.material.opacity=.76*a;shards.material.opacity=.84*a;
      for(let i=0;i<4;i++){
        const r=.8+i*.25+t*.55;
        obj.position.set(0,i<2?.02:i===2?t*2.8:Math.max(0,3.4-t*2.3),0);
        obj.rotation.set(Math.PI/2,0,0);obj.scale.setScalar(i<2?r:1.26);
        obj.updateMatrix();hoops.setMatrixAt(i,obj.matrix);
      }
      for(let i=0;i<shards.count;i++){
        const angle=i*2.4+t*.52,r=.75+(i%7)*.14;
        obj.position.set(r*Math.sin(angle),((i*.41+t*(1.4+i%5))%6),r*Math.cos(angle));
        obj.rotation.set(0,t+i,0);obj.scale.set(.035,i%4===0?.58:.065,.035);
        obj.updateMatrix();shards.setMatrixAt(i,obj.matrix);
      }
      hoops.instanceMatrix.needsUpdate=shards.instanceMatrix.needsUpdate=true;
    },
    release:()=>dispose(group)
  };
}

function chime(ctx,freq){
  if(!ctx)return;
  const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
  osc.frequency.value=freq;gain.gain.setValueAtTime(0,now);
  gain.gain.linearRampToValueAtTime(.058,now+.012);
  gain.gain.exponentialRampToValueAtTime(.0001,now+.38);
  osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(now+.4);
}

function rush(ctx){
  if(!ctx)return;
  const n=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*1.55),ctx.sampleRate);
  const samples=n.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  const src=ctx.createBufferSource(),pass=ctx.createBiquadFilter(),volume=ctx.createGain();
  const time=ctx.currentTime;
  src.buffer=n;pass.type='bandpass';pass.Q.value=.86;
  pass.frequency.setValueAtTime(240,time);
  pass.frequency.exponentialRampToValueAtTime(4200,time+1.18);
  volume.gain.setValueAtTime(0,time);
  volume.gain.linearRampToValueAtTime(.145,time+1.09);
  volume.gain.linearRampToValueAtTime(0,time+1.51);
  src.connect(pass).connect(volume).connect(ctx.destination);src.start();
  return src;
}

export function entrance({renderer,scene,camera,audio,finish}){
  const root=$('entry'),optics=$('optics'),skip=$('skipEntry'),volume=$('entrySound');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let stage='title',started=0,enabled=true,tunnel,gate,played=0,sweep;
  const rows=senses.map(([key,zh,tone])=>{
    const row=document.createElement('div');
    row.style.setProperty('--tone',tone);
    row.innerHTML='<i></i><b>'+key+'</b><span>'+zh+'</span><em>OK</em>';
    $('calibrate').append(row);return row;
  });
  function initAudio(){
    if(!enabled)return;
    try{audio.init()}catch{enabled=false}
  }
  function done(boss=false){
    if(stage==='done')return;
    stage='done';tunnel?.release();gate?.release();tunnel=gate=null;sweep?.stop();
    renderer.domElement.style.filter='';
    root.remove();document.body.classList.remove('entering');
    finish(enabled,boss);
  }
  function start(){
    if(stage!=='title')return;
    initAudio();
    if(reduced){done();return}
    stage=root.dataset.stage='link';
    $('front').hidden=true;skip.hidden=false;optics.hidden=false;
    skip.focus({preventScroll:true,focusVisible:false});
    tunnel=lightTunnel();started=performance.now();
  }
  $('linkStart').onclick=start;
  $('toBoss').onclick=()=>{initAudio();done(true)};
  skip.onclick=()=>done();
  volume.onclick=()=>{
    enabled=!enabled;
    if(!enabled)sweep?.stop();
    volume.setAttribute('aria-pressed',enabled);volume.textContent=enabled?'音效開啟':'音效關閉';
    if(stage!=='title'){initAudio();audio.setMuted(!enabled)}
  };
  function project(t){
    const white=ease((t-3.42)/.47);
    if(white<1)tunnel.draw(renderer,t,camera.aspect);
    optics.style.backgroundColor='rgba(249,252,255,'+white+')';
    $('calibrate').style.opacity=1-ease((t-1.36)/.19);
    for(const [i,row] of rows.entries()){
      const f=ease((t-.22-i*.215)/.17);
      row.style.opacity=f;row.style.transform='translateY('+(1-f)*12+'px)';
    }
    $('account').style.opacity=ease((t-1.44)/.16)-ease((t-2.4)/.18);
    $('accountName').textContent=partyNames.player.slice(0,Math.max(0,Math.floor((t-1.51)*19)));
    $('accountMask').textContent='••••••••'.slice(0,Math.max(0,Math.floor((t-1.82)*25)));
    if(t>2.15){$('auth').textContent='AUTHENTICATED　/　FLOOR 040';$('auth').style.color='#008563'}
    $('dive').style.opacity=ease((t-2.47)/.19)-ease((t-3.23)/.26);
    $('dive').style.transform='scale('+(.83+.24*ease((t-2.42)/.8)+.72*ease((t-3.19)/.4))+')';
    $('welcome').style.opacity=ease((t-3.59)/.31);
    const cue=t>=2.45?7:t>=2.15?6:Math.min(5,Math.max(0,1+Math.floor((t-.24)/.215)));
    if(cue>played){
      if(enabled){
        if(cue===7){audio.playLinkStart();sweep=rush(audio.ctx)}
        else chime(audio.ctx,cue===6?1976:senses[cue-1][3]);
      }
      played=cue;
    }
  }
  return {
    resume(ms){if(started)started+=ms},
    get active(){return stage!=='done'},
    key(e){
      if(e.repeat)return;
      if(e.code==='Escape'){if(stage==='title')initAudio();done()}
      else if(e.code==='Enter'&&!e.target.closest('button'))start();
    },
    // While linking, only draw the light tunnel. Resume the live field on arrival.
    project(now){
      if(stage==='title'||stage==='done')return false;
      const t=Math.max(0,(now-started)/1000);
      if(t>=end){done();return false}
      if(t<landingAt){project(t);return true}
      if(stage==='link'){
        tunnel.release();tunnel=null;gate=gateLight(scene);
        stage=root.dataset.stage='landing';$('arrival').hidden=false;
        if(enabled)audio.playTeleportArrive();
      }
      return false;
    },
    shot(now,aim){
      if(stage==='title'){
        const phase=reduced?0:Math.sin(now*.00021);
        scene.fog.density=.0049;
        camera.position.set(-5+phase*2,5.2+phase,-43.7);
        camera.lookAt(0,8.55,-64);
        return;
      }
      const t=(now-started)/1000-landingAt,u=1-(1-sat(t/2.4))**2;
      gate.draw(t);
      optics.style.opacity=1-ease(t/.64);
      renderer.domElement.style.filter=t<.82?'blur('+(1-ease(t/.82))*9+'px)':'';
      $('arrival').style.opacity=ease((t-.25)/.42)-ease((t-1.76)/.64);
      camera.position.lerpVectors(new T.Vector3(1.3,1.05,.8),camera.position,u);
      camera.lookAt(0,aim.y+(1-u)*1.4,aim.z-(1-u)*7);
    }
  };
}
