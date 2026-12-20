/**
 * 第 47 層 回憶之丘與繁花之城 — 人物核心
 * 職責：7.5 頭身人物骨架與髮束/布條工具
 * 來源：原單檔 index.html 第 2127–2238 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：TAU, V3, _c, clamp, lerp, mulberry
 * 匯出（kernel 共享）：CC, bodyMat, cMix, cShade, charMat, clothStrip, css, hairMat, lockGeo, meshOf, paintVC, prepC, ringsGeo, sball
 */

let kernel;
let hairTex;


function CC(c){return c&&c.isColor?c.clone():new kernel.THREE.Color(c)}

function cShade(c,dl,ds){const x=kernel.CC(c);x.offsetHSL(0,ds||0,dl);return x}

function cMix(a,b,t){return kernel.CC(a).lerp(kernel.CC(b),t)}

function css(c,a){const x=kernel.CC(c);
  if(a===undefined)return "#"+x.getHexString();
  const s=x.clone().convertLinearToSRGB();
  return "rgba("+Math.round(kernel.clamp(s.r,0,1)*255)+","+Math.round(kernel.clamp(s.g,0,1)*255)+","+Math.round(kernel.clamp(s.b,0,1)*255)+","+a+")"}

function prepC(geo,m,color){ // 同 prepGeo，但保留既有頂點色（烘焙陰影/漸層）
  let g=geo.index?geo.toNonIndexed():geo.clone();
  for(const k of Object.keys(g.attributes))if(!["position","normal","uv","color"].includes(k))g.deleteAttribute(k);
  if(!g.attributes.uv)g.setAttribute("uv",new kernel.THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
  if(m)g.applyMatrix4(m);
  if(!g.attributes.color){kernel._c.set(color===undefined?0xffffff:color);
    const n=g.attributes.position.count,col=new Float32Array(n*3);
    for(let i=0;i<n;i++){col[i*3]=kernel._c.r;col[i*3+1]=kernel._c.g;col[i*3+2]=kernel._c.b}
    g.setAttribute("color",new kernel.THREE.BufferAttribute(col,3));}
  return g;
}

function meshOf(items,mat){
  const gs=items.filter(Boolean).map(([g,m,c])=>kernel.prepC(g,m,c));
  const mesh=new kernel.THREE.Mesh(kernel.THREE.BufferGeometryUtils.mergeGeometries(gs,false),mat||kernel.bodyMat);
  mesh.castShadow=true;mesh.receiveShadow=false;return mesh;
}

function paintVC(geo,fn){ // fn(x,y,z)->THREE.Color
  const p=geo.attributes.position,n=p.count,col=new Float32Array(n*3);
  for(let i=0;i<n;i++){const c=fn(p.getX(i),p.getY(i),p.getZ(i),i);
    col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b}
  geo.setAttribute("color",new kernel.THREE.BufferAttribute(col,3));return geo;
}

/* 環形放樣：rings=[{y,rx,rz,cx,cz,v}]，u=0.5 為正面(+Z)，接縫在背後。
   opts.deform(x,y,z,a,t)->[x,y,z]；opts.a0/a1 可做開口（外套前開）；opts.col(x,y,z,a,t)->Color */
function ringsGeo(rings,seg,opts){
  opts=opts||{};seg=seg||28;
  const a0=opts.a0!==undefined?opts.a0:-Math.PI, a1=opts.a1!==undefined?opts.a1:Math.PI;
  const P=[],U=[],I=[],COL=[];
  rings.forEach((r,j)=>{
    const t=rings.length>1?j/(rings.length-1):0;
    for(let i=0;i<=seg;i++){
      const a=kernel.lerp(a0,a1,i/seg);
      let x=Math.sin(a)*r.rx+(r.cx||0), z=Math.cos(a)*r.rz+(r.cz||0), y=r.y;
      if(opts.deform){const d=opts.deform(x,y,z,a,t,r);x=d[0];y=d[1];z=d[2]}
      P.push(x,y,z);
      U.push(opts.a0!==undefined?i/seg:(a/kernel.TAU+.5), r.v!==undefined?r.v:t);
      if(opts.col){const c=opts.col(x,y,z,a,t);COL.push(c.r,c.g,c.b)}
      if(j&&i<seg){const b=(j-1)*(seg+1)+i;
        if(rings[0].y<rings[rings.length-1].y)I.push(b,b+1,b+seg+1,b+1,b+seg+2,b+seg+1);
        else I.push(b,b+seg+1,b+1,b+1,b+seg+1,b+seg+2)}
    }
  });
  const g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.BufferAttribute(new Float32Array(P),3));
  g.setAttribute("uv",new kernel.THREE.BufferAttribute(new Float32Array(U),2));
  if(COL.length)g.setAttribute("color",new kernel.THREE.BufferAttribute(new Float32Array(COL),3));
  g.setIndex(I);g.computeVertexNormals();
  if(opts.a0===undefined){ // 背後接縫法線縫合
    const n=g.attributes.normal;
    for(let j=0;j<rings.length;j++){const i0=j*(seg+1),i1=i0+seg;
      const x=(n.getX(i0)+n.getX(i1))/2,y=(n.getY(i0)+n.getY(i1))/2,z=(n.getZ(i0)+n.getZ(i1))/2;
      const l=Math.hypot(x,y,z)||1;n.setXYZ(i0,x/l,y/l,z/l);n.setXYZ(i1,x/l,y/l,z/l);}
  }
  return g;
}

/* 髮束：沿曲線的尖尾髮片（三頂點截面：暗邊-亮脊-暗邊），根深→高光帶→髮尾 */
function lockGeo(pts,w0,cols,opts){
  opts=opts||{};
  const curve=new kernel.THREE.CatmullRomCurve3(pts.map(p=>Array.isArray(p)?new kernel.V3(...p):p));
  const N=opts.seg||10,P=[],U=[],I=[],COL=[];
  let nrm=(opts.nrm||new kernel.V3(0,0,1)).clone().normalize();
  const tan=new kernel.V3(),wid=new kernel.V3(),p=new kernel.V3();
  for(let i=0;i<=N;i++){
    const t=i/N;curve.getPoint(t,p);curve.getTangent(t,tan);
    nrm=nrm.clone().sub(tan.clone().multiplyScalar(nrm.dot(tan)));
    if(nrm.lengthSq()<.001)nrm=new kernel.V3(0,0,1).sub(tan.clone().multiplyScalar(tan.z));
    nrm.normalize();
    wid.crossVectors(tan,nrm).normalize();
    const prof=opts.flat? (1-Math.pow(t,2.4)) :
      Math.min(1,.35+t*2.6)*(1-Math.pow(kernel.clamp((t-.18)/.82,0,1),1.7));
    const w=Math.max(.0006,w0*prof), ridge=w*(opts.ridge!==undefined?opts.ridge:.42);
    const hi=Math.exp(-Math.pow((t-.65)/.17,2)); // 天使環於髮束 65%（Gemini）
    let base=cols[0].clone().lerp(cols[1],Math.pow(t,.8));
    if(cols[2])base.lerp(cols[2],hi*(opts.hiAmt!==undefined?opts.hiAmt:.32)); // 天使環 mix 白 0.32
    const edge=base.clone().multiplyScalar(.55), mid=base.clone().multiplyScalar(1.06);
    const L=p.clone().addScaledVector(wid,-w), C2=p.clone().addScaledVector(nrm,ridge),
          Rp=p.clone().addScaledVector(wid,w);
    P.push(L.x,L.y,L.z,C2.x,C2.y,C2.z,Rp.x,Rp.y,Rp.z);
    COL.push(edge.r,edge.g,edge.b,mid.r,mid.g,mid.b,edge.r,edge.g,edge.b);
    U.push(0,t,.5,t,1,t);
    if(i){const b=(i-1)*3;I.push(b,b+3,b+1,b+1,b+3,b+4,b+1,b+4,b+2,b+2,b+4,b+5)}
  }
  const g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.BufferAttribute(new Float32Array(P),3));
  g.setAttribute("uv",new kernel.THREE.BufferAttribute(new Float32Array(U),2));
  g.setAttribute("color",new kernel.THREE.BufferAttribute(new Float32Array(COL),3));
  g.setIndex(I);g.computeVertexNormals();return g;
}

/* 布條（圍巾尾/緞帶/裙襬飾帶）：同髮束骨架但平寬、微波浪 */
function clothStrip(pts,w0,colA,colB,opts){
  opts=Object.assign({flat:true,ridge:.12,hiAmt:0},opts||{});
  return kernel.lockGeo(pts,w0,[kernel.CC(colA),kernel.CC(colB||colA),null],opts);
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.CC = CC;
  kernel.cShade = cShade;
  kernel.cMix = cMix;
  kernel.css = css;
  kernel.prepC = prepC;
  kernel.meshOf = meshOf;
  kernel.paintVC = paintVC;
  kernel.ringsGeo = ringsGeo;
  kernel.lockGeo = lockGeo;
  kernel.clothStrip = clothStrip;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ---------- 程序化人物（AAA 動畫風：7.5 頭身 / 雕塑頭模 / 繪製臉部 / 分層髮束 / 分層服裝） ----------
   路線：SAO 是動畫風世界，不走真人臉（風格衝突比低面數更破功），走 3A 動畫人物：
   真實比例骨架（身高 1.75m、頭長 0.233m）、五官起伏頭模＋貼合曲面的高解析臉部繪製
   （虹膜纖維/高光/睫毛/眉/鼻影/唇/腮紅＋眨眼）、三層髮束（髮蓋/瀏海/動態長髮，次級擺動）、
   服裝幾何分層＋Canvas PBR 紋理（領口/馬甲/外套飾條/裙褶陰影/蕾絲）、手指分節、腳踝關節。 */
kernel.charMat = new kernel.THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0}); // 布 0.85/0
/* Gemini 服裝 PBR 表（roughness/metalness）：布/皮/呢/鋼甲/黃銅/寶石 */
kernel.garmentMats = {
  cloth:  new kernel.THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0,side:kernel.THREE.DoubleSide}),
  leather:new kernel.THREE.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.06}),
  wool:   new kernel.THREE.MeshStandardMaterial({vertexColors:true,roughness:.80,metalness:0,side:kernel.THREE.DoubleSide}),
  steel:  new kernel.THREE.MeshStandardMaterial({vertexColors:true,roughness:.24,metalness:.86}),
  brass:  new kernel.THREE.MeshStandardMaterial({vertexColors:true,roughness:.22,metalness:.90}),
  gem:    new kernel.THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.12,metalness:.10,emissive:0xffffff,emissiveIntensity:.35}),
};

kernel.bodyMat = new kernel.THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.72,metalness:0, // 皮膚 rough 0.72／metal 0，無噪點
  sheen:.22,sheenRoughness:.6,sheenColor:new kernel.THREE.Color(0xffdcc6),envMapIntensity:.45,side:kernel.THREE.DoubleSide});

hairTex = (()=>{const c=document.createElement("canvas");c.width=128;c.height=256;
  const g=c.getContext("2d");g.fillStyle="#f2f2f2";g.fillRect(0,0,128,256);
  const R=kernel.mulberry(777);
  for(let i=0;i<340;i++){const x=R()*128,d=R();
    g.strokeStyle=d>.62?"rgba(255,255,255,.85)":"rgba(28,20,30,"+(.18+R()*.4)+")";
    g.lineWidth=.6+R()*1.6;g.beginPath();g.moveTo(x,-6);
    g.bezierCurveTo(x+ (R()-.5)*9,70,x+(R()-.5)*9,170,x+(R()-.5)*6,262);g.stroke()}
  const t=new kernel.THREE.CanvasTexture(c);t.colorSpace=kernel.THREE.SRGBColorSpace;
  t.wrapS=t.wrapT=kernel.THREE.RepeatWrapping;t.anisotropy=4;return t})();

kernel.hairMat = new kernel.THREE.MeshPhysicalMaterial({vertexColors:true,map:hairTex,roughness:.52,metalness:.08,side:kernel.THREE.DoubleSide, // 髮 rough 0.48–0.55／metal 0.08
  sheen:.45,sheenRoughness:.45,sheenColor:new kernel.THREE.Color(0xfff0e0),envMapIntensity:.55});

kernel.sball = (r,w,h)=>new kernel.THREE.SphereGeometry(r,w||20,h||15);
}
