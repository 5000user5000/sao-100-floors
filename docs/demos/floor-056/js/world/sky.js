/**
 * 第 56 層 帕尼村與巨樹古道 — 天空
 * 職責：鉛灰雲層天穹、太陽、月亮與星星
 * 來源：原單檔 index.html 第 725–773 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：SOFTWARE, V3, scene
 * 匯出（kernel 共享）：hemi, rim, skyU, sun
 */

let kernel;
let skyMesh;


/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* sky dome: lead-grey FBM cloud deck, sun break in the west, stars at night */
kernel.skyU = {uNight:{value:0},uTime:{value:0},uSunDir:{value:new kernel.V3(-.72,.30,.28).normalize()}};

skyMesh = new kernel.THREE.Mesh(new kernel.THREE.SphereGeometry(640,40,24),new kernel.THREE.ShaderMaterial({
  side:kernel.THREE.BackSide,depthWrite:false,fog:false,uniforms:kernel.skyU,
  vertexShader:"varying vec3 v;void main(){v=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}",
  fragmentShader:`
    varying vec3 v;uniform float uNight,uTime;uniform vec3 uSunDir;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<${kernel.SOFTWARE?3:6};i++){s+=a*noise(p);p=p*2.07+vec2(13.7,7.3);a*=.52;}return s;}
    void main(){
      vec3 d=normalize(v);float h=d.y;
      vec3 day=mix(vec3(.66,.70,.74),vec3(.40,.48,.59),smoothstep(-.02,.5,h));
      day=mix(day,vec3(.28,.36,.48),smoothstep(.45,.95,h));
      vec3 night=mix(vec3(.10,.14,.20),vec3(.035,.06,.11),smoothstep(-.02,.55,h));
      vec3 col=mix(day,night,uNight);
      float sun=max(dot(d,uSunDir),0.);
      // cloud deck projected on a ceiling plane
      vec2 cp=d.xz/max(h+.14,.06)*1.35+vec2(uTime*.006,uTime*.0022);
      float cl=fbm(cp), cl2=fbm(cp*2.6+4.7);
      float cover=smoothstep(.34,.72,cl*.78+cl2*.34)*smoothstep(-.03,.13,h);
      vec3 cloudDay=mix(vec3(.36,.40,.46),vec3(.78,.79,.80),pow(cl2,1.4));
      cloudDay+=vec3(1.,.62,.34)*pow(sun,5.)*.55;               // lit rims toward the break
      cloudDay-=vec3(.10,.10,.11)*smoothstep(.6,.95,cl);        // lead bellies
      vec3 cloudNight=mix(vec3(.05,.07,.11),vec3(.13,.17,.24),cl2);
      col=mix(col,mix(cloudDay,cloudNight,uNight),cover*.92);
      // the sun itself, low in the west, half veiled
      vec3 sunCol=vec3(1.,.66,.38)*pow(sun,22.)*1.5+vec3(1.,.8,.55)*pow(sun,340.)*4.2
                 +vec3(.95,.6,.36)*pow(sun,4.)*.30;
      col+=sunCol*(1.-uNight)*(1.-cover*.72);
      // moon + stars
      vec3 md=normalize(vec3(.55,.62,-.42));
      float m=max(dot(d,md),0.);
      col+=uNight*(vec3(.75,.85,1.)*pow(m,900.)*3.4+vec3(.35,.45,.65)*pow(m,26.)*.35)*(1.-cover*.8);
      vec2 sp=d.xz/max(h+.3,.1)*90.;
      float st=step(.9975,hash(floor(sp)))*smoothstep(.04,.3,h);
      col+=uNight*st*(1.-cover)*vec3(.8,.88,1.)*(0.6+0.4*sin(uTime*2.4+hash(floor(sp)+7.)*40.));
      col=mix(col,mix(vec3(.58,.63,.69),vec3(.05,.08,.13),uNight),smoothstep(.10,-.06,h));
      gl_FragColor=vec4(col,1.);
    }`}));

skyMesh.frustumCulled=false;
skyMesh.renderOrder=-10;
kernel.scene.add(skyMesh);


kernel.hemi = new kernel.THREE.HemisphereLight(0xaebfd0,0x4c4336,.62);
kernel.scene.add(kernel.hemi);

kernel.sun = new kernel.THREE.DirectionalLight(0xffd7a8,2.9);

kernel.sun.castShadow=true;
kernel.sun.shadow.mapSize.set(kernel.SOFTWARE?1024:2048,kernel.SOFTWARE?1024:2048);

Object.assign(kernel.sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:4,far:220});

kernel.sun.shadow.bias=-0.0004;
kernel.sun.shadow.normalBias=.05;

kernel.scene.add(kernel.sun,kernel.sun.target);

kernel.rim = new kernel.THREE.DirectionalLight(0x8fb4d8,.5);
kernel.rim.position.set(60,40,-70);
kernel.scene.add(kernel.rim);
}
