/**
 * 第 56 層 帕尼村與巨樹古道 — 渲染器與場景
 * 職責：WebGLRenderer、scene、camera、PMREM 環境光
 * 來源：原單檔 index.html 第 682–702 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：（無）
 * 匯出（kernel 共享）：PR, SOFTWARE, camera, canvas, renderer, scene
 */

let kernel;


/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* ══════════ renderer / scene / atmosphere ══════════ */
kernel.canvas = document.getElementById("c");

kernel.SOFTWARE = (function(){try{
  const c=document.createElement("canvas"),gl=c.getContext("webgl2")||c.getContext("webgl");
  if(!gl)return true;
  const ext=gl.getExtension("WEBGL_debug_renderer_info");
  const name=ext?String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)):"";
  return /swiftshader|software|llvmpipe|basic render/i.test(name);
}catch(e){return false}})();

kernel.renderer = new kernel.THREE.WebGLRenderer({canvas: kernel.canvas,antialias:!kernel.SOFTWARE,powerPreference:"high-performance"});

kernel.renderer.shadowMap.enabled=!kernel.SOFTWARE;
kernel.renderer.shadowMap.type=kernel.THREE.PCFShadowMap;

kernel.renderer.shadowMap.autoUpdate=false;
kernel.renderer.shadowMap.needsUpdate=true;

kernel.renderer.toneMapping=kernel.THREE.ACESFilmicToneMapping;
kernel.renderer.toneMappingExposure=1.12;

kernel.PR = kernel.SOFTWARE?.34:Math.min(devicePixelRatio||1,1.75);

kernel.renderer.setPixelRatio(kernel.PR);

kernel.scene = new kernel.THREE.Scene();

kernel.scene.fog=new kernel.THREE.Fog(0x93a2b0,58,265);

kernel.camera = new kernel.THREE.PerspectiveCamera(54,1,.1,1400);

kernel.camera.position.set(10,7,24);


/* PMREM environment from a tiny gradient world (cold sky, warm bounce, sun card) */
(function(){
  if(kernel.SOFTWARE)return;
  const es=new kernel.THREE.Scene();
  const sky=new kernel.THREE.Mesh(new kernel.THREE.SphereGeometry(50,16,12),new kernel.THREE.ShaderMaterial({
    side:kernel.THREE.BackSide,
    vertexShader:"varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:`varying vec3 v;void main(){float h=normalize(v).y;
      vec3 c=mix(vec3(.30,.26,.20),vec3(.62,.68,.74),smoothstep(-.25,.12,h));
      c=mix(c,vec3(.36,.45,.58),smoothstep(.1,.85,h));
      gl_FragColor=vec4(c,1.);}`}));
  es.add(sky);
  const sun=new kernel.THREE.Mesh(new kernel.THREE.PlaneGeometry(16,16),
    new kernel.THREE.MeshBasicMaterial({color:new kernel.THREE.Color(5.2,3.6,2.0)}));
  sun.position.set(-34,17,13);sun.lookAt(0,0,0);es.add(sun);
  const warm=new kernel.THREE.Mesh(new kernel.THREE.PlaneGeometry(20,7),
    new kernel.THREE.MeshBasicMaterial({color:new kernel.THREE.Color(1.1,.62,.3)}));
  warm.position.set(8,3,26);warm.lookAt(0,2,0);es.add(warm);
  const pm=new kernel.THREE.PMREMGenerator(kernel.renderer);
  kernel.scene.environment=pm.fromScene(es,.04).texture;
  kernel.scene.environmentIntensity=.5;
})();
}
