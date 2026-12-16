/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 天空
 * 職責：晴雪藍天天穹與低垂太陽（Gemini 配色，本地 fallback）
 * 來源：原單檔 index.html 第 264–289 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：V3, scene
 * 匯出（kernel 共享）：skyUni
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


/* sky dome with lead-grey clouds + low sun */
kernel.skyUni = {uTop:{value:new kernel.THREE.Color(0x1f6bc1)},uMid:{value:new kernel.THREE.Color(0x63a8e8)},uBot:{value:new kernel.THREE.Color(0xdff2ff)},
 uSunDir:{value:new kernel.V3(0.55,0.34,0.35).normalize()},uSunCol:{value:new kernel.THREE.Color(0xffd9a6)},uNight:{value:0},uTime:{value:0}};

sky = new kernel.THREE.Mesh(new kernel.THREE.SphereGeometry(760,32,18),new kernel.THREE.ShaderMaterial({side:kernel.THREE.BackSide,depthWrite:false,fog:false,uniforms:kernel.skyUni,
vertexShader:"varying vec3 vW;void main(){vW=normalize(position);vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p.xyww;}",
fragmentShader:[
"varying vec3 vW;uniform vec3 uTop,uMid,uBot,uSunDir,uSunCol;uniform float uNight,uTime;",
"float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
"float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}",
"float fbm(vec2 p){float v=0.0,a=0.55;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.13+vec2(17.3,9.1);a*=0.5;}return v;}",
"void main(){vec3 d=normalize(vW);float h=d.y;",
"vec3 col=mix(uBot,uMid,smoothstep(-0.04,0.16,h));col=mix(col,uTop,smoothstep(0.12,0.62,h));",
"float sd=max(dot(d,uSunDir),0.0);",
"col+=uSunCol*(pow(sd,240.0)*1.6+pow(sd,18.0)*0.38+pow(sd,3.0)*0.13)*(1.0-uNight*0.92);",
"vec2 cuv=d.xz/(abs(h)+0.22)*1.15+vec2(uTime*0.006,uTime*0.002);",
"float cl=fbm(cuv*1.6);float cl2=fbm(cuv*4.2+3.7);",
"float cover=smoothstep(0.52,0.82,cl*0.75+cl2*0.35)*smoothstep(0.005,0.14,h);",
"vec3 cloudCol=mix(vec3(0.62,0.72,0.86),vec3(1.0,1.0,1.0),cl2);",
"cloudCol+=uSunCol*pow(sd,4.0)*0.30*(1.0-uNight);",
"cloudCol=mix(cloudCol,vec3(0.07,0.09,0.13),uNight*0.85);",
"col=mix(col,cloudCol,cover*0.82);",
"vec3 sp=floor(d*420.0);float st=step(0.9985,hash(sp.xy+sp.z*7.0));",
"col+=vec3(0.85,0.9,1.0)*st*uNight*smoothstep(0.05,0.3,h)*(1.0-cover);",
"float md=max(dot(d,normalize(vec3(-0.5,0.52,-0.35))),0.0);",
"col+=vec3(0.82,0.88,0.98)*(pow(md,900.0)*1.5+pow(md,60.0)*0.16)*uNight;",
"gl_FragColor=vec4(col,1.0);}"].join("\n")}));

sky.frustumCulled=false;
kernel.scene.add(sky);
}
