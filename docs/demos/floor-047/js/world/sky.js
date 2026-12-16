/**
 * 第 47 層 回憶之丘與繁花之城 — 天空與遠景
 * 職責：天空、雲、遠景山巒
 * 來源：原單檔 index.html 第 707–751 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：M, SPH, TAU, V3, _mark, mulberry, prepGeo, rr, scene
 * 匯出（kernel 共享）：cloudData, cloudMesh, skyUni
 */

let kernel;
let sky;


/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* ---------- 天空、雲、遠景 ---------- */
kernel.skyUni = {uTop:{value:new kernel.THREE.Color(0x2e86de)},uMid:{value:new kernel.THREE.Color(0x8ec3e8)},
  uBot:{value:new kernel.THREE.Color(0xf2ddc0)},uSunDir:{value:new kernel.V3(.55,.62,.35).normalize()},
  uSunCol:{value:new kernel.THREE.Color(0xffe3b0)},uNight:{value:0},uTime:{value:0}};

sky = new kernel.THREE.Mesh(new kernel.THREE.SphereGeometry(720,32,18),new kernel.THREE.ShaderMaterial({
  side:kernel.THREE.BackSide,depthWrite:false,fog:false,uniforms:kernel.skyUni,
  vertexShader:"varying vec3 v;void main(){v=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}",
  fragmentShader:`
    varying vec3 v;uniform vec3 uTop,uMid,uBot,uSunDir,uSunCol;uniform float uNight,uTime;
    float hash(vec3 p){p=fract(p*vec3(443.897,441.423,437.195));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
    void main(){vec3 d=normalize(v);float h=d.y;
      vec3 c=h>.12?mix(uMid,uTop,pow(smoothstep(.12,.75,h),.8)):mix(uBot,uMid,smoothstep(-.06,.12,h));
      float s=max(dot(d,uSunDir),0.);
      c+=uSunCol*(pow(s,340.)*3.2+pow(s,24.)*.34+pow(s,5.)*.13);
      // 星空
      if(uNight>.01&&h>.02){vec3 sp=floor(d*220.);float st=hash(sp);
        float star=step(.9975,st)*(0.55+0.45*sin(uTime*2.4+st*80.));
        c+=vec3(.9,.94,1.)*star*uNight*smoothstep(.02,.25,h);
        vec3 sp2=floor(d*90.+7.);float st2=hash(sp2);
        c+=vec3(1.,.92,.8)*step(.996,st2)*uNight*.8*smoothstep(.02,.3,h);
        // 月亮
        vec3 md=normalize(vec3(-.48,.58,-.42));float m=dot(d,md);
        c+=vec3(.92,.95,1.)*(smoothstep(.9993,.99965,m)*1.6+pow(max(m,0.),60.)*.16)*uNight;}
      gl_FragColor=vec4(c,1.);}`}));

sky.frustumCulled=false;
 sky.renderOrder=-10;
 kernel.scene.add(sky);

// 蓬鬆雲（多球合併、實例漂移）

 kernel.cloudData = [];

{
  const parts=[];const R=kernel.mulberry(201);
  for(let i=0;i<15;i++){const a=R()*kernel.TAU,d=R()*9,r=2.6+R()*4.4;
    parts.push([kernel.SPH(r,11,8),kernel.M(Math.cos(a)*d*1.7,(R()-.5)*2.2-Math.abs(d)*.12,Math.sin(a)*d,0,0,0,1,.55,1),0xffffff])}
  const g=kernel.THREE.BufferGeometryUtils.mergeGeometries(parts.map(([a,b,c])=>kernel.prepGeo(a,b,c)),false);
  const m=new kernel.THREE.MeshStandardMaterial({color:0xfffdf5,roughness:1,flatShading:false,transparent:true,opacity:.94,emissive:0xb8c4e0,emissiveIntensity:.18});
  kernel.cloudMesh=new kernel.THREE.InstancedMesh(g,m,26);
  for(let i=0;i<26;i++)kernel.cloudData.push({x:kernel.rr(-330,330),y:kernel.rr(72,128),z:kernel.rr(-360,190),s:kernel.rr(1.5,4.2),v:kernel.rr(.5,1.4),ry:kernel.rr(0,kernel.TAU)});
  kernel.cloudMesh.instanceMatrix.setUsage(kernel.THREE.DynamicDrawUsage);
  kernel.scene.add(kernel.cloudMesh);
}

// 艾恩葛朗特上一層底盤（遠方天際剪影）+ 迷宮塔
{
  const ceil=new kernel.THREE.Mesh(new kernel.THREE.CylinderGeometry(560,585,26,48,1,true),
    new kernel.THREE.MeshStandardMaterial({color:0x8fa3b4,roughness:1,side:kernel.THREE.BackSide,fog:true}));
  ceil.position.set(0,205,-30);kernel.scene.add(ceil);
}


kernel._mark("sky");
}
