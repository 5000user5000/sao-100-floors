import { T } from './kit.js';
import { gate } from './layout.js';

// 四圈陰影。每圈一張圖，由近而遠一圈比一圈寬，拼在同一張貼圖的四格裡。
// 範圍一律跟著鏡頭，走到哪裡都有影子，不看目前是哪個機位。
// 只有鏡頭離開中心夠遠、太陽轉向或街景改變的那一圈才重畫。
const RINGS = [
  // 半徑、鏡頭可離開中心多遠、往太陽方向退多遠（公尺）。
  { reach: 27, slack: 3, back: 420 },
  { reach: 92, slack: 11, back: 520 },
  { reach: 330, slack: 40, back: 900 },
  { reach: 1250, slack: 150, back: 2400 },
];
// 著色器共用這份陣列。內容改了，全部材質下一幀都讀到新值。
const matrices = new Float32Array(16 * RINGS.length),
  // 每圈一組：深度退讓、一格寬度換算成深度、是否畫過。
  traits = new Float32Array(4 * RINGS.length),
  grid = new Float32Array([2048, 0.5]);
export const umbraUniforms = {
  umbra: { value: matrices },
  umbraTrait: { value: traits },
  umbraGrid: { value: grid },
};
// q 是第零圈的陰影座標。任何一圈都由它換算，頂點著色器不必多傳資料。
export const umbraGLSL = `
uniform mat4 umbra[4];
uniform vec4 umbraTrait[4];
uniform vec2 umbraGrid;
int umbraRing(vec3 q0,float spare,out vec3 q){
  for(int k=0;k<4;k++){
    q=(umbra[k]*vec4(q0,1.)).xyz;
    if(umbraTrait[k].z>.5&&max(abs(q.x-.5),abs(q.y-.5))<.5-spare&&q.z<1.)return k;
  }
  return -1;
}
ivec2 umbraCorner(int k){return ivec2(k&1,k>>1)*int(umbraGrid.x);}`;
const receive = `
${umbraGLSL}
float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
  vec3 q0=shadowCoord.xyz/shadowCoord.w,q;
  vec3 gx=dFdx(q0),gy=dFdy(q0);
  // 兩圈相接處用雜點交錯，看不出一條界線。
  float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  int k=umbraRing(q0,.006+.05*grain,q);
  if(k<0)return 1.;
  gx=mat3(umbra[k])*gx;gy=mat3(umbra[k])*gy;
  // 順著受光面的斜率修正取樣深度，斜照的地面和牆不會出現條紋。
  float det=gx.x*gy.y-gx.y*gy.x;
  vec2 tilt=abs(det)>1.e-14?vec2(gy.y*gx.z-gx.y*gy.z,gx.x*gy.z-gy.x*gx.z)/det:vec2(0.);
  float cell=umbraTrait[k].y,n=umbraGrid.x;
  tilt=clamp(tilt/n,vec2(-3.*cell),vec2(3.*cell));
  vec2 at=q.xy*n-.5,f=fract(at);
  ivec2 base=ivec2(floor(at)),corner=umbraCorner(k),top=ivec2(int(n)-1);
  float ref=q.z-umbraTrait[k].x,sum=0.;
  // 枝葉層層相疊，同一個像素要算好幾遍，而且本來就細碎，取四格內插便足夠。
  #ifdef USE_ALPHATEST
  #define UMBRA_FROM 0
  #define UMBRA_TO 2
  #else
  #define UMBRA_FROM -1
  #define UMBRA_TO 3
  #endif
  for(int j=UMBRA_FROM;j<UMBRA_TO;j++)for(int i=UMBRA_FROM;i<UMBRA_TO;i++){
    #ifdef USE_ALPHATEST
    vec2 w=vec2(i<1?1.-f.x:f.x,j<1?1.-f.y:f.y)*9.;
    #else
    vec2 w=vec2(i<0?1.-f.x:i>1?f.x:1.,j<0?1.-f.y:j>1?f.y:1.);
    #endif
    ivec2 s=clamp(base+ivec2(i,j),ivec2(0),top);
    float z=ref+min(0.,dot(tilt,vec2(i,j)-f));
    sum+=w.x*w.y*step(z,unpackRGBAToDepth(texelFetch(shadowMap,corner+s,0)));
  }
  #ifdef USE_ALPHATEST
  sum/=9.;
  #endif
  float shade=sum/9.;
  // 最外圈的邊緣漸漸淡出。
  if(k==3){vec2 e=abs(q.xy-.5);shade=mix(shade,1.,smoothstep(.40,.45,max(e.x,e.y)));}
  return mix(1.,shade,shadowIntensity);
}
`;
{
  const { ShaderChunk: chunk, ShaderLib: lib } = T,
    pars = chunk.shadowmap_pars_fragment,
    from = pars.indexOf('float getShadow('),
    next = pars.indexOf('vec2 cubeToUV', from);
  // getShadow 整段換掉，點光源那一段照舊。
  chunk.shadowmap_pars_fragment = pars.slice(0, from) + receive + '\n' + pars.slice(next);
  for (const name of ['physical', 'standard', 'lambert', 'phong', 'shadow', 'toon']) if (lib[name]) Object.assign(lib[name].uniforms, umbraUniforms);
}

export function umbra(renderer, world, light, casters) {
  const { shadow } = light,
    size = Math.min(renderer.capabilities.maxTextureSize, 4096) / 2;
  shadow.mapSize.set(size, size);
  shadow._frameExtents.set(2, 2);
  shadow.normalBias = 0.02;
  shadow.autoUpdate = false;
  grid[0] = size;
  const rings = RINGS.map((r, k) => {
    const camera = new T.OrthographicCamera(-r.reach, r.reach, r.reach, -r.reach, 0.5, r.back * 2);
    camera.updateProjectionMatrix();
    return { ...r, k, camera, at: new T.Vector3(1e9, 0, 0), sun: new T.Vector3(), key: '', view: new T.Matrix4(), frustum: new T.Frustum(), age: 0 };
  });
  const sun = new T.Vector3(),
    center = new T.Vector3(),
    snapped = new T.Vector3(),
    side = new T.Vector3(),
    up = new T.Vector3(),
    vp = new T.Matrix4(),
    inverse = new T.Matrix4(),
    toUnit = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  // 陰影單獨畫一輪。這時場景裡只列太陽，畫陰影圖時才換上整個世界，主畫面不受影響。
  const booth = new T.Scene(),
    blank = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  booth.matrixWorldAutoUpdate = false;
  let drawing = rings[1];
  shadow.updateMatrices = () => {
    shadow.camera = drawing.camera;
    shadow.getFrustum = () => drawing.frustum;
    shadow.matrix.copy(rings[0].view);
    booth.children = [world];
  };
  const aim = (ring) => {
    const { camera, reach, back } = ring;
    // 對齊到整格，鏡頭移動時影子邊緣不會抖動。
    camera.up.set(0, 1, 0);
    camera.position.copy(center).add(sun);
    camera.lookAt(center);
    side.setFromMatrixColumn(camera.matrix.compose(camera.position, camera.quaternion, camera.scale), 0);
    up.setFromMatrixColumn(camera.matrix, 1);
    const cell = (2 * reach) / size,
      snap = (v) => Math.round(snapped.dot(v) / cell) * cell - snapped.dot(v);
    snapped.copy(center);
    const [a, b] = [snap(side), snap(up)];
    snapped.addScaledVector(side, a).addScaledVector(up, b);
    camera.position.copy(snapped).addScaledVector(sun, back);
    camera.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    ring.frustum.setFromProjectionMatrix(vp);
    ring.view.multiplyMatrices(toUnit, vp);
  };
  const publish = () => {
    inverse.copy(rings[0].view).invert();
    for (const ring of rings) {
      vp.multiplyMatrices(ring.view, inverse).toArray(matrices, ring.k * 16);
      const range = ring.back * 2,
        cell = (2 * ring.reach) / size;
      traits.set([(0.012 + cell * 0.55) / range, cell / range, +(ring.age > 0), 0], ring.k * 4);
    }
    shadow.matrix.copy(rings[0].view);
  };
  function paint(ring) {
    drawing = ring;
    // 一格以下的東西投不出影子，遠圈因此只剩房屋、大樹和地形。
    casters.forEach((c) => c.shade(ring.frustum, ring.k, ((2 * ring.reach) / size) * 0.8));
    shadow._viewports[0].set(ring.k & 1, ring.k >> 1, 1, 1);
    const { map } = shadow;
    if (map) {
      map.scissor.set((ring.k & 1) * size, (ring.k >> 1) * size, size, size);
      map.scissorTest = true;
    }
    booth.children = [light];
    shadow.needsUpdate = true;
    renderer.setRenderTarget(blank);
    renderer.render(booth, eye);
    ring.age++;
  }
  let eye = null,
    lamp = false,
    behind = false,
    speed = 0,
    then = 0;
  const was = new T.Vector3();
  return {
    rings,
    // 還有幾圈等著補畫。
    get behind() {
      return behind;
    },
    // key 改變代表街景或光線換過，四圈都要重畫。pulse 改變時只重畫最近一圈，用在隨風擺動的花影。
    // 回傳這次畫了幾圈。
    refresh(camera, key, pulse = 0, detail = 0, calm = false) {
      if (!renderer.shadowMap.enabled) return 0;
      sun.copy(light.position).sub(light.target.position).normalize();
      center.copy(camera.position);
      // 從高處看城裡時，影子落在地上，中心也放在地面附近。
      if (Math.hypot(center.x, center.z) < gate + 20) center.y = Math.min(center.y, 6);
      // 走得越快，容許的位移越大，重畫的次數不會跟著速度暴增。停下來再補齊細節。
      const now = performance.now(),
        gap = (now - then) / 1000;
      speed = gap > 0 && gap < 0.6 ? speed * 0.8 + (0.2 * was.distanceTo(center)) / gap : 0;
      then = now;
      was.copy(center);
      const ease = 1 + Math.min(1.6, speed / 10);
      const due = rings.filter(
        (r) =>
          !r.age || r.key !== key || (r.k < 3 && speed < 1 && r.detail !== detail) || r.sun.dot(sun) < 0.99999 || r.at.distanceTo(center) > r.slack * ease || (!r.k && r.pulse !== pulse),
      );
      const stale = () => rings.some((r) => r.k < 3 && r.detail !== detail);
      behind = stale();
      if (!due.length) return 0;
      // 換了場景一次畫齊。走動途中每幀最多一圈，近的優先。
      // calm 表示正在走動，遠處景物陸續出現也照這個規則。
      const all = due.some((r) => !r.age || (!calm && r.key !== key)),
        list = all ? due : due.slice(0, 1);
      eye = camera;
      const before = renderer.getRenderTarget(),
        auto = renderer.shadowMap.autoUpdate;
      if (!lamp) {
        // 渲染器畫陰影時沿用上一輪的燈光。先空畫一次登記太陽，第一圈才用得上預先編好的著色器。
        lamp = true;
        booth.children = [light];
        shadow.needsUpdate = false;
        renderer.setRenderTarget(blank);
        renderer.render(booth, camera);
      }
      renderer.shadowMap.autoUpdate = true;
      try {
        for (const ring of list) {
          ring.key = key;
          ring.detail = detail;
          ring.pulse = pulse;
          ring.sun.copy(sun);
          ring.at.copy(center);
          aim(ring);
          paint(ring);
        }
      } finally {
        shadow.needsUpdate = false;
        renderer.shadowMap.autoUpdate = auto;
        renderer.setRenderTarget(before);
        booth.children = [];
        casters.forEach((c) => c.lit());
      }
      publish();
      behind = due.length > list.length || stale();
      return list.length;
    },
  };
}
