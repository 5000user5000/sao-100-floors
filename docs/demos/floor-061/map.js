// 第 61 层 全层地图（规划稿 A：照原作动画 / 设定集）：把 layout.js 算出来的布局画成鸟瞰图
// 只有平移和缩放，不用 OrbitControls（转到正上方会卡住）。
import * as THREE from 'three';
import { buildAsunaHome } from './asuna_home.js';   // 第 9 段：亚丝娜家的室内
import {
  CEILING, FLOOR_C, FLOOR_EDGE, IC, PEAK, WG, CG, UG, E_GATE, AV_W, AV_LEN, PHI_A, CASTLE, PLAZA, PIER, PILLAR, PILLARS, CEIL, pillarR, ARCH, DISTRICTS,
  islandH, islandT, ridgePZ, isletH, isletShoreR, groundH, inCity, westSlope, buildLayout, buildIslets, buildBoats, fbm, rng, smoothstep,
} from './layout.js';

const BED_Y = -27;   // 湖底高度
const params = new URLSearchParams(location.search);
// 中英切换（2026-12-19 第 6 段，对照第 41 层的 ?lang=en）：?lang=en 换成英文；网页上的固定文字写在 index.html 的 data-en，程序里的文字用 T()
const LANG = params.get('lang') === 'en' ? 'en' : 'zh';
const EN = {
  '賽爾姆堡': 'Selmburg', '轉移門廣場': 'Teleport Gate Plaza', '等船碼頭': 'Ferry Pier', '水門': 'Water Gate', '湖濱街': 'Lakeside Street',
  '主街': 'Main Street', '城門・天階': 'Upper Gate · Grand Stair', '城堡・尖塔群': 'Castle · Spires', '亞絲娜的家': "Asuna's House", '岩峰': 'Rock Peak',
  '迷宮區': 'Labyrinth', '夕暮沙灘・岩拱': 'Dusk Beach · Rock Arch', '夕暮沙灘': 'Dusk Beach', '針葉島': 'Conifer Isle', '渡船': 'Ferry', '租小船': 'Boat hire',
  '白天': 'Day', '黃昏': 'Dusk', '夜晚': 'Night',
};
const T = (s) => (LANG === 'en' && EN[s]) || s;
if (LANG === 'en') {
  document.documentElement.lang = 'en';
  for (const el of document.querySelectorAll('[data-en]')) el.textContent = el.dataset.en;
  for (const el of document.querySelectorAll('[data-en-label]')) el.setAttribute('aria-label', el.dataset.enLabel);
}

// ---------- 基本场景 ----------
const canvas = document.getElementById('view');
// 画质等级（第 7 段）：0＝跟以前一样；1＝泛光、暗角（手机默认）；2＝再加环境光遮蔽、湖面倒影（电脑默认）；?fx=0/1/2 硬指定
// 后处理要能画进半浮点的离屏图（WebGL2 的 EXT_color_buffer_float / half_float），不支持就退回 0
let FLOAT_OK = true;   // 能不能画进 32 位浮点图（AO 的「离镜头几米」小图要用；不行就用半浮点）
const FX_LEVEL = (() => {
  const q = params.get('fx');
  if (q !== null) return Math.max(0, Math.min(2, Math.round(Number(q)) || 0));
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    FLOAT_OK = !!(gl && gl.getExtension('EXT_color_buffer_float'));
    const ok = gl && (FLOAT_OK || gl.getExtension('EXT_color_buffer_half_float'));
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    if (!ok) return 0;
  } catch { return 0; }
  return matchMedia('(pointer: coarse)').matches ? 1 : 2;
})();
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, outputBufferType: FX_LEVEL > 0 ? THREE.HalfFloatType : THREE.UnsignedByteType });
renderer.info.autoReset = false;   // 一帧里画好几趟（倒影、场景、后处理）：每帧开头自己归零（FX.frameStart）
// 清晰度上限默认 1.55（手机省电）；拍图时可用 ?pr=2
renderer.setPixelRatio(Math.min(window.devicePixelRatio, Number(params.get('pr')) || 1.55));
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
// 🔴直接写 PCFShadowMap：r187 已经拿掉 PCFSoft，第一次画阴影时才偷偷换成 PCF。第 7 段阴影改成「需要才画」以后，开场编译时还是 PCFSoft，
// 编出来的着色器用普通采样器读阴影图（阴影图是带比较的深度图）→ 房子、地面、湖面整片画不出来（GL_INVALID_OPERATION: Mismatch between texture format and sampler type）
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 5, 30000);
camera.layers.enable(1);   // 第 1 层：真零件、行人（湖面倒影的镜头只看第 0 层，不画它们）
const hemi = new THREE.HemisphereLight(0xdce7f1, 0x5b6b52, 1.1);
const sun = new THREE.DirectionalLight(0xfff2de, 2.7);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -780, right: 780, top: 780, bottom: -780, near: 10, far: 4200 });
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.8;
sun.target.position.set(IC.x, 0, IC.z);
scene.add(hemi, sun, sun.target);
// 阴影：只在需要时重画；步行 / 飞行时跟着镜头走（2026-12-19 第 7 段，对照第 41 层）
// 以前每一帧都重画整张 4096² 阴影图（盖整座岛 ±780 m、一格 0.38 m）：太阳、房子都不动，等于一直白画。
// 现在 shadowMap.autoUpdate = false，只在这些时候重画：换时间 / 视角（setTime）、迷宫区换套（setCeil）、贴地时镜头走开一段、拍地图照片
//   · 步行 / 飞行 / 带 cam 的贴地视角（state.view＝'custom'）：只盖镜头前面一块（贴地 ±300 m、一格 0.15 m，清楚两倍半）；
//     飞得越高盖得越大（最多跟鸟瞰一样 ±780 m）；中心对到阴影图的格子上（光看过去的平面里取整），重画那一下影子边不会抖
//   · 其他视角：照旧（setTime 摆好的：广场 / 拱门盖广场 ±160 m，别的盖整座岛）
// 会动的东西（行人）不投影子，所以不用每帧重画
const SHADOW = (() => {
  renderer.shadowMap.autoUpdate = false;
  const rot = new THREE.Matrix4(), inv = new THREE.Matrix4(), c = new THREE.Vector3(), fwd = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0);
  const UP = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3(), L = new THREE.Vector3();
  let half = 780, dirty = true, draws = 0, mode = null;
  // 把阴影盖的范围摆到 (cx, cz)、半边 h 米
  function fit(cx, cz, h) {
    const T = TIMES[state.time];
    L.set(...T.dir).normalize();
    rot.lookAt(L, O, UP); inv.copy(rot).transpose();   // 跟 three.js 的阴影镜头同一个朝向（从光那边看过来）
    const tex = (2 * h) / sun.shadow.mapSize.x;
    c.set(cx, 0, cz).applyMatrix4(inv); c.x = Math.round(c.x / tex) * tex; c.y = Math.round(c.y / tex) * tex; c.applyMatrix4(rot);
    sun.target.position.copy(c); sun.target.updateMatrixWorld();
    sun.position.set(c.x + T.dir[0] * 1800, c.y + T.dir[1] * 1800, c.z + T.dir[2] * 1800);
    Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h }); sun.shadow.camera.updateProjectionMatrix();
    half = h; dirty = true;
  }
  return {
    reset() { last.set(1e9, 0, 0); mode = null; dirty = true; },   // setTime / setCeil 调：下一帧重新摆、重画
    full() { fit(IC.x, IC.z, 780); mode = null; renderer.shadowMap.needsUpdate = true; },   // 拍地图照片用：盖整座岛
    update() {
      // 跟着镜头：步行 / 飞行，或镜头离地不到 200 m（带 cam= 的贴地机位、鸟瞰拉得很近）；广场 / 拱门照旧盖广场（那两个视角要最清楚的影子）
      const v = state.view, atPlaza = v === 'plaza' || v === 'gate';
      const alt = Math.max(0, camera.position.y - Math.max(0, groundH(camera.position.x, camera.position.z)));
      if (!atPlaza && (v === 'custom' || alt < 200)) {
        camera.getWorldDirection(fwd); fwd.y = 0;
        if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
        fwd.normalize();
        const h = Math.min(780, 300 + alt * 1.5), ahead = h * 0.6;
        const cx = camera.position.x + fwd.x * ahead, cz = camera.position.z + fwd.z * ahead;
        if (mode !== 'follow' || Math.hypot(cx - last.x, cz - last.z) > h * 0.1 || Math.abs(h - half) > half * 0.15) { last.set(cx, 0, cz); fit(cx, cz, h); mode = 'follow'; }
      } else if (mode !== 'fixed') {
        if (atPlaza) fit(PLAZA.x, PLAZA.z, 160); else fit(IC.x, IC.z, 780);
        mode = 'fixed';
      }
      if (dirty) { renderer.shadowMap.needsUpdate = true; dirty = false; draws++; }
    },
    probe: () => ({ half, draws, mode, cx: sun.target.position.x, cz: sun.target.position.z, auto: renderer.shadowMap.autoUpdate }),
  };
})();
window.__shadowProbe = SHADOW.probe;

const TIMES = {
  day: { sky: '#BCD2E1', sun: '#FFF2DE', sunI: 2.7, hs: '#DCE7F1', hg: '#5B6B52', hi: 1.1, dir: [-0.35, 0.85, 0.42], water: '#5E9FB2', refl: 0.1, ceil: '#9A97A2' },
  // 黄昏：照原作，太阳在东南边低低的（从广场朝东看，在右手边）
  // 2026-12-19 照原作转移门那张调亮调暖：太阳压低到约 5 度（影子更长）、光更橙；天空用渐层（grad）＋太阳光晕（glow：看得到的太阳贴着地平线）；湖面偏金色
  dusk: { sky: '#F2A66C', sun: '#FFB46E', sunI: 3.4, hs: '#F6B48E', hg: '#6A3E3A', hi: 1.25, dir: [0.9, 0.09, 0.42], water: '#7A3E28', refl: 0.3, wr: 0.14, wm: 0.3, ceil: '#8C4038', exp: 1.18,
    grad: [[0, '#5A1E26'], [0.3, '#9A3A34'], [0.42, '#D9663E'], [0.47, '#F39A52'], [0.5, '#FFD58E'], [0.515, '#F6B070'], [0.6, '#C9764A'], [1, '#6A3A30']], glow: [0.9, 0.035, 0.42] },
  // 夜晚（2026-12-19 用户「2加」）：照原作夜里主街那张（Salemburg_at_night.png）——天是深藏青、有星星，山是更暗的剪影；
  //   城里靠暖黄的壁灯、窗灯照亮，月光只给一点冷色。moon＝看得到的月亮在哪个方向（远景从南往北看在左上；
  //   外圈天花板 450 m、离北边缘约 5 km，天只露出地平线上约 5 度，所以月亮要很低）
  //   城里的光大多是灯：半球光的「地面色」用暖褐（灯光照在石板路上再反上来），月光弱
  //   天花板（上一层的底）用暗藏青：仰头看像夜里的云（原作夜景主街那张，山上面是夜空）
  night: { sky: '#1A2540', sun: '#8FA6D8', sunI: 0.32, hs: '#5A5262', hg: '#7A5634', hi: 1.05, dir: [-0.3, 0.55, -0.78], water: '#15233A', refl: 0.25, wr: 0.12, wm: 0.35, ceil: '#2A3452', exp: 1.3,
    grad: [[0, '#0F1526'], [0.3, '#151F38'], [0.44, '#1F2C4A'], [0.5, '#2D3D5E'], [0.53, '#1D2842'], [1, '#141A2A']], moon: [-0.42, 0.045, -0.9] },   // 星星见「夜晚的灯光」那段（starPts）
};
// 夜晚的假灯光要用的位置，各段代码画灯的时候顺手记下来，最后在「夜晚的灯光」那段一起做（见那里的说明）
//   halos：灯晕 [x, y, z, 世界大小 m, 颜色]；pools：贴在地上 / 墙上的光圈 [x, y, z, 法线 nx, ny, nz, 半径 m, 颜色]
//   glowMats：灯头的发光材质 [材质, 平时亮度, 夜里亮度]；lab：迷宫区两套各自的灯（切天花板时跟着换）
const NIGHT = { halos: [], pools: [], glowMats: [], lab: { low: { halos: [], pools: [] }, high: { halos: [], pools: [] } } };
const LAMP_WARM = '#FFB35C', GATE_CYAN = '#7FE3FF';
// 主岛地上的灯光：一张从上往下看的「夜灯光照图」（主岛 1280 m 见方，每格约 0.6 m），每盏灯在灯下画一团暖光（NIGHT.ground：[x, z, 半径, 颜色]）；
//   地形、路面的着色器按世界 x/z 取这张图，夜里照亮朝上的面（照在地面原本的颜色上，石板纹路照样看得到）。
//   🔴不用贴在地上的圆片：主街路面比旁边的地高 0.35 m、楼前还有 1.2 m 宽的一条地，平的圆片会浮在那条地上方，看起来像墙脚一块块半透明的板子
NIGHT.ground = [];
const NIGHT_GROUND = { uNGMap: { value: null }, uNGOn: { value: 0 }, uNGRect: { value: new THREE.Vector3(IC.x - 640, IC.z - 640, 1280) } };
// wExpr：照多亮（默认 up＝只照朝上的面；真零件另给，见 PARTS 的材质）；albExpr：被照的颜色（默认就是本身的颜色）
function addNightGround(sh, posVar, wExpr = 'up', albExpr = 'diffuseColor.rgb') {
  Object.assign(sh.uniforms, NIGHT_GROUND);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform sampler2D uNGMap;\nuniform float uNGOn;\nuniform vec3 uNGRect;')
    .replace('#include <emissivemap_fragment>', [
      '#include <emissivemap_fragment>',
      'if (uNGOn > 0.5) {',
      `  vec2 ngUv = (${posVar}.xz - uNGRect.xy) / uNGRect.z;`,
      '  float up = smoothstep(0.3, 0.7, inverseTransformDirection(normal, viewMatrix).y);',   // 只照朝上的面
      '  if (ngUv.x > 0.0 && ngUv.x < 1.0 && ngUv.y > 0.0 && ngUv.y < 1.0) totalEmissiveRadiance += (' + albExpr + ') * texture2D(uNGMap, vec2(ngUv.x, 1.0 - ngUv.y)).rgb * 2.2 * (' + wExpr + ');',
      '}',
    ].join('\n'));
}
const col = (hex) => new THREE.Color(hex);
// 天空渐层（贴成全景背景）：stops＝[[从上往下的位置 0~1（0.5＝地平线）, 颜色], …]；glowDir＝太阳那个方向再亮一圈
function skyGradient(stops, glowDir) {
  const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), lg = g.createLinearGradient(0, 0, 0, H);
  for (const [v, c] of stops) lg.addColorStop(v, c);
  g.fillStyle = lg; g.fillRect(0, 0, W, H);
  if (glowDir) {
    const d = new THREE.Vector3(...glowDir).normalize();
    const sx = (Math.atan2(d.z, d.x) / (2 * Math.PI) + 0.5) * W, sy = (0.5 - Math.asin(d.y) / Math.PI) * H;   // 跟 three.js 全景贴图的 equirectUv 一样
    for (const ox of [-W, 0, W]) {   // 左右接缝那边也画一份
      const rg = g.createRadialGradient(sx + ox, sy, 0, sx + ox, sy, 190);
      rg.addColorStop(0, 'rgba(255,240,200,0.95)'); rg.addColorStop(0.25, 'rgba(255,200,120,0.55)'); rg.addColorStop(1, 'rgba(255,170,90,0)');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
    }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
const skyTex = {};   // 每个时间的天空渐层，用到才画
// 太阳光晕：一张加亮的圆形贴图，每一帧放在镜头朝太阳方向 7 km 处（像天上的东西，跟着镜头走）；前面的柱子、房子会挡住它
const glowTex = (stops) => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d'), rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [v, c] of stops) rg.addColorStop(v, c);
  g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const SUN_TEX = glowTex([[0, 'rgba(255,250,232,1)'], [0.1, 'rgba(255,238,195,1)'], [0.28, 'rgba(255,192,112,0.45)'], [1, 'rgba(255,150,80,0)']]);
// 月亮（夜晚）：一个边缘清楚的小圆盘 + 一圈淡淡的冷色光晕；跟太阳光晕共用同一张贴片，换贴图和大小
const MOON_TEX = glowTex([[0, 'rgba(240,244,255,1)'], [0.075, 'rgba(232,238,255,1)'], [0.09, 'rgba(170,190,235,0.32)'], [0.3, 'rgba(110,135,200,0.1)'], [1, 'rgba(80,100,170,0)']]);
const sunGlow = (() => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SUN_TEX, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
  sp.scale.set(900, 900, 1); sp.visible = false; sp.layers.set(1); scene.add(sp);   // 第 1 层：湖面倒影里不画（不然倒影里又一个大太阳，加上泛光成一团白）
  return sp;
})();
const glowDir = new THREE.Vector3();
const R = rng(6161);

// ---------- 布局 ----------
const lay = buildLayout();
const islets = buildIslets();
const boats = buildBoats();

// ---------- 小工具：把很多零件合成一个网格（省绘制次数） ----------
function mergeParts(parts) {
  const pos = [], nor = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    g.applyMatrix4(m.compose(p.set(...part.pos), q.setFromEuler(e.set(part.rx || 0, part.ry || 0, part.rz || 0)), s.set(...(part.scale || [1, 1, 1]))));
    if (!g.attributes.normal) g.computeVertexNormals();
    const a = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < a.length; i++) { pos.push(a[i]); nor.push(n[i]); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}
// 马蹄尖拱门洞的墙板：宽 W 高 H，从底边挖一个宽 ow、高 oh、尖顶再高 peak 的门洞（bulge＝马蹄往外鼓多少）
function archPanel(W, H, ow, oh, peak, bulge, depth) {
  const s = new THREE.Shape(), hw = W / 2, ho = ow / 2;
  s.moveTo(-hw, 0); s.lineTo(-ho, 0); s.lineTo(-ho, oh * 0.55);
  s.bezierCurveTo(-ho - bulge, oh * 0.8, -ho * 0.5, oh + peak * 0.6, 0, oh + peak);
  s.bezierCurveTo(ho * 0.5, oh + peak * 0.6, ho + bulge, oh * 0.8, ho, oh * 0.55);
  s.lineTo(ho, 0); s.lineTo(hw, 0); s.lineTo(hw, H); s.lineTo(-hw, H); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  return g;
}
// 四坡屋顶（底面 1×1、高 1，屋脊在中间一段）
function hipGeo() {
  const A = [-0.5, 0, -0.5], B = [0.5, 0, -0.5], C = [0.5, 0, 0.5], D = [-0.5, 0, 0.5], E = [-0.25, 1, 0], F = [0.25, 1, 0];
  const tri = [A, E, F, A, F, B, D, C, F, D, F, E, A, D, E, B, F, C];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3));
  g.computeVertexNormals();
  return g;
}
const squareTaper = (rTop, rBot) => new THREE.CylinderGeometry(rTop, rBot, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0);   // 方尖碑一样的方柱

// ---------- 广场用的小工具（2026-12-19 转移门广场做细） ----------
// 砖墙材质：砖缝按世界坐标画（墙面用「沿墙方向 + 高度」，朝上的面用 x/z），远处砖缝自动淡掉（免得闪）
function brickMaterial(color, bw, bh) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.88 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBrick = { value: new THREE.Vector2(bw, bh) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBW;\nvarying vec3 vBN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvBW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvBN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBW;\nvarying vec3 vBN;\nuniform vec2 uBrick;\nfloat bHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        '{',
        '  vec3 n = normalize(vBN);',
        '  vec2 t = normalize(vec2(-n.z, n.x) + vec2(1e-5, 0.0));',
        '  vec2 q = abs(n.y) > 0.6 ? vBW.xz : vec2(dot(vBW.xz, t), vBW.y);',
        '  float row = floor(q.y / uBrick.y);',
        '  float uu = q.x / uBrick.x + 0.5 * mod(row, 2.0), vv = q.y / uBrick.y;',
        '  vec2 f = fract(vec2(uu, vv)), w = fwidth(vec2(uu, vv));',
        '  float lu = 1.0 - smoothstep(0.05, 0.05 + w.x * 1.5, min(f.x, 1.0 - f.x));',
        '  float lv = 1.0 - smoothstep(0.09, 0.09 + w.y * 1.5, min(f.y, 1.0 - f.y));',
        '  float fade = 1.0 - smoothstep(0.25, 0.6, max(w.x, w.y));',
        '  float tone = 0.93 + 0.14 * bHash(vec2(floor(uu), row));',
        '  diffuseColor.rgb *= mix(mix(1.0, tone, fade), 0.74, max(lu, lv) * fade);',
        '}',
      ].join('\n'));
  };
  return m;
}
// 旋转体：profile＝[[半径, 高], …]；ribs＝几道竖棱，amp＝凹进去多深（占半径的比例）；
// flute＝true 是竖槽（棱是尖的、槽是圆的，柱身用），false 是瓜棱（一瓣瓣鼓起来，柱头用）
function latheRib(profile, seg, ribs = 0, amp = 0, flute = true) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  if (ribs) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), s = Math.abs(Math.sin((ribs * Math.atan2(x, z)) / 2));
      const k = flute ? 1 - amp * s : 1 - amp * (1 - s);
      p.setX(i, x * k); p.setZ(i, z * k);
    }
  }
  g.computeVertexNormals();
  if (!ribs) {   // 光面的旋转体：接缝那一列（第一列和最后一列同一个位置）法线取平均，免得看到一条竖线
    const n = g.attributes.normal, np = profile.length;
    for (let j = 0; j < np; j++) {
      const a = j, b = seg * np + j, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1;
      n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
    }
  }
  return g;
}
// 马蹄拱门洞的边：从左起拱点 (-ho, ys) 往外鼓（最宽处半宽 Rw，比 ho 宽）、绕过顶、回到右起拱点 (ho, ys)
// e＝0 是圆顶（拱廊），e＞0 是尖顶（大门：左右两段圆弧的圆心各往对面挪 e）
function horseshoePts(ho, ys, Rw, e, n = 14) {
  const Rl = Rw + e, yc = ys + Math.sqrt(Math.max(0, Rl * Rl - (ho + e) * (ho + e)));
  let a0 = Math.atan2(ys - yc, -ho - e); if (a0 < 0) a0 += Math.PI * 2;   // 左起拱点相对左圆心 (e, yc) 的角度
  const aTop = Math.acos(-e / Rl);                                        // 顶点（x＝0）
  const left = [];
  for (let k = 0; k <= n; k++) { const a = a0 + ((aTop - a0) * k) / n; left.push([e + Rl * Math.cos(a), yc + Rl * Math.sin(a)]); }
  const right = left.slice(0, -1).reverse().map(([x, y]) => [-x, y]);
  return { pts: [...left, ...right], yc, apex: yc + Math.sqrt(Rl * Rl - e * e) };
}
// 大门门框（设定稿）：宽 W，从 yA 到 yTop；门洞两边的「耳朵」往下垂到 yE（x 在 ho~xe 之间）；hs＝horseshoePts 的结果
function gateFrameGeo(W, yA, yTop, xe, yE, ho, hs, depth) {
  const s = new THREE.Shape();
  s.moveTo(-W / 2, yA); s.lineTo(-xe, yA); s.lineTo(-xe, yE); s.lineTo(-ho, yE);
  for (const [x, y] of hs.pts) s.lineTo(x, y);
  s.lineTo(ho, yE); s.lineTo(xe, yE); s.lineTo(xe, yA); s.lineTo(W / 2, yA); s.lineTo(W / 2, yTop); s.lineTo(-W / 2, yTop); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}
// 拱廊的一段墙：宽 L，从 y0 到 yTop，底下开一个钥匙孔门洞（下面窄 2·ho，上面圆顶马蹄）
function arcadePanelGeo(L, y0, yTop, ho, hs, depth) {
  const s = new THREE.Shape();
  s.moveTo(-L / 2, y0); s.lineTo(-ho, y0);
  for (const [x, y] of hs.pts) s.lineTo(x, y);
  s.lineTo(ho, y0); s.lineTo(L / 2, y0); s.lineTo(L / 2, yTop); s.lineTo(-L / 2, yTop); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}
// 跟 mergeParts 一样，但每个零件可以带一个颜色（part.col），合并成顶点颜色（材质要开 vertexColors）
function mergeColored(parts) {
  const pos = [], nor = [], colr = [], c = new THREE.Color();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    g.applyMatrix4(m.compose(p.set(...part.pos), q.setFromEuler(e.set(part.rx || 0, part.ry || 0, part.rz || 0)), s.set(...(part.scale || [1, 1, 1]))));
    if (!g.attributes.normal) g.computeVertexNormals();
    c.set(part.col || '#FFFFFF');
    const a = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < a.length; i++) { pos.push(a[i]); nor.push(n[i]); }
    for (let i = 0; i < a.length / 3; i++) colr.push(c.r, c.g, c.b);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  return out;
}

// ---------- 地形 ----------
function planeGeo(cx, cz, w, h, segW, segH) {
  return new THREE.PlaneGeometry(w, h, segW, segH).rotateX(-Math.PI / 2).translate(cx, 0, cz);
}
function discGeo(cx, cz, radius, rings, segs) {
  const pos = [cx, 0, cz], idx = [];
  for (let i = 1; i <= rings; i++) {
    const r = (radius * i) / rings;
    for (let k = 0; k < segs; k++) { const a = (k / segs) * Math.PI * 2; pos.push(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r); }
  }
  for (let k = 0; k < segs; k++) idx.push(0, 1 + ((k + 1) % segs), 1 + k);
  for (let i = 1; i < rings; i++) {
    const a0 = 1 + (i - 1) * segs, a1 = 1 + i * segs;
    for (let k = 0; k < segs; k++) { const k1 = (k + 1) % segs; idx.push(a0 + k, a0 + k1, a1 + k, a1 + k, a0 + k1, a1 + k1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
let terrFlag = 0;   // 上色函数在铺石板的地方设成 1（terrainGeo 记进 aPave，地面着色器画石块）
function terrainGeo(g, hFn, colorFn) {
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, hFn(pos.getX(i), pos.getZ(i)));
  g.computeVertexNormals();
  const nrm = g.attributes.normal, colors = new Float32Array(pos.count * 3), pave = new Float32Array(pos.count), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    terrFlag = 0;
    colorFn(c, pos.getX(i), pos.getY(i), pos.getZ(i), nrm.getY(i));
    pave[i] = terrFlag;
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('aPave', new THREE.BufferAttribute(pave, 1));
  return g;
}
const C = {
  deep: col('#284F5C'), shallow: col('#86B3A2'), sand: col('#D8C39A'), pave: col('#C6B89E'), lawn: col('#8EAE68'), lawn2: col('#7A9E58'),
  wild: col('#6A8C4C'), rock: col('#9A938A'), rock2: col('#7C766F'), stone: col('#DAD2C2'), forest: col('#58804A'), sandRock: col('#A47A5E'),
  scrub: col('#4A673C'),   // 暗绿灌木林（原作岩壁脚下、城的缝里）
};
function islandColor(c, x, y, z, ny) {
  if (y < -0.3) { c.copy(C.shallow).lerp(C.deep, Math.min(1, -y / 14)); return; }
  if (y < 1.8) { c.copy(C.sand); return; }
  if (Math.hypot(x - CASTLE.x, z - CASTLE.z) < CASTLE.r + 1) { terrFlag = 1; c.copy(C.stone); return; }
  const city = inCity(x, z);
  if (city && lay.pavedAt(x, z)) { terrFlag = 1; c.copy(C.pave).lerp(C.lawn, 0.3 * fbm(x * 0.05, z * 0.05, 3)); return; }   // 只有房子和路旁边铺石板
  const steep = 1 - ny;
  if (city || westSlope(x, z)) {   // 城里没盖房子的空地、西边山坡：暗绿灌木林，陡处、高处露岩石（照原作）
    c.copy(C.scrub).lerp(C.forest, 0.5 * fbm(x * 0.03, z * 0.03, 6));
    c.lerp(fbm(x * 0.02, z * 0.02, 8) > 0.5 ? C.rock : C.rock2, Math.max(smoothstep(80, 135, y), smoothstep(0.3, 0.55, steep)));
    return;
  }
  // 城外：低处绿，高处和陡处是岩石（原作的山尖是光秃秃的灰岩）
  // 山脊北边是岩石山（2026-12-19 用户「北边都是山」）：一大半露岩石，剩下一块块灌木
  const north = smoothstep(-10, -60, ridgePZ(x, z));
  const rocky = Math.max(smoothstep(40, 95, y), smoothstep(0.22, 0.45, steep), north * (0.45 + 0.45 * smoothstep(0.35, 0.65, fbm(x * 0.025, z * 0.025, 12))));
  c.copy(C.wild).lerp(C.lawn2, fbm(x * 0.03, z * 0.03, 4));
  c.lerp(fbm(x * 0.02, z * 0.02, 8) > 0.5 ? C.rock : C.rock2, rocky);
}
const terrainMat = addGroundDetail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));   // 加一层细细的深浅变化
// 离岛中心远到岸线 1.22~1.32 倍时压到湖底以下（方框的四边藏在湖底下面）
const islandHFaded = (x, z) => { const h = islandH(x, z), k = smoothstep(1.22, 1.32, islandT(x, z)); return h + (BED_Y - 0.5 - h) * k; };
const island = new THREE.Mesh(terrainGeo(planeGeo(0, -750, 1720, 1000, 410, 238), islandHFaded, islandColor), terrainMat);
island.receiveShadow = true;   // 地形不投影子（省一半三角面）
scene.add(island);

// 迷宫区两套（天花板 450 m / 1300 m，见 layout.js 的 CEIL）：单独的网格直接开关；
// 合在大批里的树、平台记下矩阵，换套时把另一套缩成 0（setCeil）
const LAB = { v: 'low', meshes: { low: [], high: [] }, inst: { low: [], high: [] } };
const labInst = (v, im, i, m) => { if (v) LAB.inst[v].push([im, i, m.clone()]); };
const LAB_MOSS = new THREE.Color('#5E6E3E');   // 迷宫区岛上岩石的青苔（手游 SAOIF 迷宫区入口那片是长青苔的岩场）
for (const isl of islets) {
  const rad = isl.R * 1.45;
  const hFn = (x, z) => { const h = isletH(isl, x, z), k = smoothstep(0.82, 1, Math.hypot(x - isl.x, z - isl.z) / rad); return h + (BED_Y - 0.5 - h) * k; };
  const disc = discGeo(isl.x, isl.z, rad, Math.min(80, Math.max(20, Math.round(rad / 4.5))), Math.min(200, Math.max(48, Math.round((Math.PI * 2 * rad) / 8))));
  const g = terrainGeo(disc, hFn, (c, x, y, z, ny) => {
    if (y < -0.2) { c.copy(C.shallow).lerp(C.deep, Math.min(1, -y / 14)); return; }
    if (y < 1.4 || isl.kind === 'sand') { c.copy(C.sand).lerp(C.sandRock, isl.kind === 'sand' ? 0.15 * fbm(x * 0.05, z * 0.05, 2) : 0); return; }
    const steep = 1 - ny;
    c.copy(isl.kind === 'forest' ? C.forest : C.wild).lerp(C.lawn2, fbm(x * 0.04, z * 0.04, isl.seed) * 0.5);
    if (isl.kind === 'rock') c.lerp(C.rock2, Math.max(smoothstep(0.25, 0.55, steep), smoothstep(isl.H * 0.3, isl.H * 0.8, y)));
    if (isl.id === 'labyrinth') c.lerp(LAB_MOSS, 0.45 * smoothstep(0.35, 0.7, fbm(x * 0.035, z * 0.035, 9)) * (1 - smoothstep(0.55, 0.85, steep)));
  });
  const m = new THREE.Mesh(g, terrainMat); m.receiveShadow = true; scene.add(m);
  if (isl.v) LAB.meshes[isl.v].push(m);
}

// ---------- 湖、湖底、天花板、外圈支柱 ----------
const waterMat = new THREE.MeshStandardMaterial({ color: TIMES.day.water, roughness: 0.22, metalness: 0.05, transparent: true, opacity: 0.82 });
const water = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_EDGE, 220).rotateX(-Math.PI / 2), waterMat);
water.position.set(FLOOR_C.x, 0, FLOOR_C.z); water.renderOrder = 2;
const bed = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_EDGE, 220).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#284F5C', roughness: 1 }));
bed.position.set(FLOOR_C.x, BED_Y, FLOOR_C.z);
scene.add(water, bed);
// 湖面小波纹（法线贴图，整数频率的几道正弦波叠起来＝可以无缝拼接）：夕阳低低地照在波纹上，闪出一片碎金光（原作）；
// 远处贴图自动糊成平的，就不闪了。一块约 17 m；22 道方向、粗细都不一样的波（越细的越矮），重复看不出来
// （第一版只有 9 道波、一块 8.7 m：远景里近处湖面一格一格像沙丘，2026-12-19 改的）
{
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N), Rw = rng(2611);
  const waves = Array.from({ length: 22 }, () => {
    const fx = Math.round((Rw() - 0.5) * 48), fy = Math.round(1 + Rw() * 23), f = Math.hypot(fx, fy);
    return { fx, fy, a: (0.6 + Rw() * 0.8) / f, p: Rw() * 2 * Math.PI };
  });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let dx = 0, dy = 0;
    for (const w of waves) { const c = w.a * Math.cos((2 * Math.PI * (w.fx * i + w.fy * j)) / N + w.p); dx += c * w.fx; dy += c * w.fy; }
    const nx = -dx * 0.065, ny = -dy * 0.065, l = Math.hypot(nx, ny, 1), o = (j * N + i) * 4;   // 坡度平均约 0.15
    img.data[o] = (nx / l * 0.5 + 0.5) * 255; img.data[o + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[o + 2] = (0.5 / l + 0.5) * 255; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(300, 300); t.anisotropy = 8;   // 法线贴图别设 sRGB
  waterMat.normalMap = t; waterMat.normalScale.set(0.45, 0.45);   // 调淡：只在反射太阳的地方闪，别的地方看不出纹
}
// 天花板＝上一层的底，用噪声画一点云纹（俯视的两个视角会藏起来，不然挡住）
const ceilTex = (() => {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const v = 150 + 105 * (fbm(i * 0.03, j * 0.03, 77, 5) - 0.5) * 2;
    const o = (j * N + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.max(60, Math.min(255, v)); img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(3, 3);   // 镜像拼接：噪声图左右不连续，普通平铺会在天花板上留下几条直线接缝
  return t;
})();
const ceilMat = new THREE.MeshBasicMaterial({ color: TIMES.day.ceil, map: ceilTex, side: THREE.DoubleSide });   // 不吃光照：天花板朝下、太阳照不到
const ceiling = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_EDGE + 40, 160).rotateX(Math.PI / 2), ceilMat);
ceiling.position.set(FLOOR_C.x, CEILING, FLOOR_C.z);
scene.add(ceiling);
let ceilTo = null, rimPoles = null;   // 换天花板高度（迷宫区换套时调）；外圈支柱
{
  // 外圈支柱：原作远景里是细细的浅色柱子（广场离西边缘只有约 450 m，深色粗柱子会像一圈铁笼）
  const steel = new THREE.MeshStandardMaterial({ color: '#C2A493', roughness: 0.8, metalness: 0.05 });
  // 原作远景里画面中看得到 6 根（正中间那根被山挡住）→ 一圈 22 根、第 0 根在正北（_local/count_rim_pillars.mjs 算的）
  const N = 22, rr = FLOOR_EDGE + 12;
  const pil = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, 0.5, 0), steel, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(9, CEILING + 70, 9), p = new THREE.Vector3();
  // 整圈偏 0.063 弧度：远景镜头里正中间那根正好躲在山尖后面（山尖偏西 80 m）
  for (let k = 0; k < N; k++) { const a = -Math.PI / 2 - 0.063 + (k / N) * Math.PI * 2; pil.setMatrixAt(k, m.compose(p.set(FLOOR_C.x + Math.cos(a) * rr, -70, FLOOR_C.z + Math.sin(a) * rr), q, s)); }
  pil.computeBoundingSphere(); scene.add(pil);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(rr + 10, rr + 10, 30, 200, 1, true), steel);
  rim.material = steel; rim.position.set(FLOOR_C.x, CEILING - 15, FLOOR_C.z); scene.add(rim);
  // 天花板、外圈支柱、上面那圈环一起搬到高度 h
  rimPoles = pil;
  ceilTo = (h, poles = true) => {
    pil.visible = poles;
    ceiling.position.y = h; rim.position.y = h - 15; s.set(9, h + 70, 9);
    for (let k = 0; k < N; k++) { pil.getMatrixAt(k, m); p.setFromMatrixPosition(m); pil.setMatrixAt(k, m.compose(p, q, s)); }
    pil.instanceMatrix.needsUpdate = true; pil.computeBoundingSphere();
  };
}

// 路面：一块块错缝石板（原作主街是石板路；跟地面铺石板那里同一种花纹），离远了淡掉
function addPaving(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPW2;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPW2 = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPW2;\nfloat pvHash(vec2 p) { p = mod(p, 289.0); return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        '{',
        '  vec2 q = vPW2.xz / vec2(0.62, 0.42);',
        '  float row = floor(q.y);',
        '  q.x += 0.5 * mod(row, 2.0);',
        '  vec2 f = fract(q), w = fwidth(q);',
        '  float lj = 1.0 - smoothstep(0.06, 0.06 + w.x * 1.5, min(f.x, 1.0 - f.x));',
        '  float lk = 1.0 - smoothstep(0.08, 0.08 + w.y * 1.5, min(f.y, 1.0 - f.y));',
        '  float fade = 1.0 - smoothstep(0.25, 0.6, max(w.x, w.y));',
        '  float tone = 0.88 + 0.24 * pvHash(floor(q) + vec2(13.0, 7.0));',
        '  diffuseColor.rgb *= mix(1.0, tone * mix(1.0, 0.72, max(lj, lk)), fade);',
        '}',
      ].join('\n'));
    addNightGround(sh, 'vPW2');
  };
  return m;
}

// ---------- 道路 ----------
{
  const pos = [], colr = [], idx = [], c = new THREE.Color();
  const kindCol = { avenue: '#E4D8BE', street: '#D8CCB2', lakeside: '#DED1B4', stair: '#CDBFA3', grandstair: '#EAE0CB' };
  for (const rd of lay.roads) {
    c.set(kindCol[rd.kind] || '#D8CBAA');
    const pts = rd.pts, half = rd.width / 2, base = pos.length / 3;
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k], q = pts[Math.min(k + 1, pts.length - 1)], o = pts[Math.max(k - 1, 0)];
      let tx = q[0] - o[0], tz = q[1] - o[1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      for (const s of [-1, 1]) {
        const x = p[0] - tz * half * s, z = p[1] + tx * half * s;
        pos.push(x, islandH(x, z) + 0.35, z); colr.push(c.r, c.g, c.b);
      }
      if (k > 0) { const a = base + (k - 1) * 2, b = base + k * 2; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, addPaving(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  m.receiveShadow = true; scene.add(m);
}

// ---------- 房子（一栋 = 一个盒子 + 一个屋顶，全部合批画） ----------
// ---------- 房子正面、屋顶的细节（2026-12-19 用户「主岛做细」；照原作夜里主街那张 Salemburg_at_night.png）----------
// 原作：三四层的石砌楼，又高又窄的窗（一半是圆拱顶）、浅色窗框窗台，有些窗台摆花箱；每层之间一道线脚、屋顶下一道檐口、墙角一块块角石；
//   一楼有门；黄昏有些窗户亮暖黄的灯。全部用着色器画（不加模型、不加绘制次数）：
//   每栋房子带 aFac（要不要画窗、几层楼、自己的随机数），顶点着色器从 instanceMatrix 量出这一面墙多宽多高，片元着色器排开间和窗。
//   离远了（一个像素超过约 0.2 m）细节换成平均深浅，免得满屏闪烁。
// uLit：有几成窗户亮灯（setTime 里设：白天 0、黄昏 0.16、夜晚 0.5）；uLitC：窗灯的颜色 × 亮度（🔴每个分量别超过约 0.9，1.5 会被冲成白色）
// uLitFar：远处（窗户小到看不清）整面墙平均亮多少。夜里远处换成一颗颗窗灯光点（见「夜晚的灯光」），这里就压低，不然整座城一片土黄
const facadeU = { uLit: { value: 0 }, uLitC: { value: new THREE.Vector3(0.75, 0.39, 0.135) }, uLitFar: { value: 0 } };
// 近处真零件（2026-12-19 第 2 段「整城做细」，见「房子的真零件」那段）：uPC＝上次重搭零件时镜头在哪；uRR＝(真窗框半径², 真线脚半径²)。
//   离 uPC 够近、而且朝着 uPC 的那面墙，画的窗框 / 窗台 / 花箱 / 线脚就不画了（换成真零件），玻璃和门照样画（夜里亮灯也照样）
const PARTS_U = { uPC: { value: new THREE.Vector3(1e9, 0, 1e9) }, uRR: { value: new THREE.Vector2(100 * 100, 220 * 220) } };
// 窗户排法用的整数随机数（JS 和着色器算出来一模一样，真零件才对得上画的窗）：k＝第几种（0 门 / 花箱 / 亮灯，1 拱窗，2 百叶，3 百叶颜色，4 花的颜色）
const FHASH_GLSL = [
  'uint fHashU(uint a, uint b, uint c) { uint h = a * 73856093u ^ b * 19349663u ^ c * 83492791u; h ^= h >> 13; h *= 1274126177u; h ^= h >> 16; return h; }',
  'float fHash(float a, float b, float seed, float k) { return float(fHashU(uint(max(a, 0.0)), uint(max(b, 0.0)), uint(seed * 65536.0) + uint(k) * 7919u) & 0xFFFFu) / 65536.0; }',
].join('\n');
function fHashU(a, b, c) {
  let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0; h = Math.imul(h, 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0;
}
const fHash = (a, b, seed, k) => (fHashU(Math.max(a, 0), Math.max(b, 0), (Math.floor(seed * 65536) + k * 7919) >>> 0) & 0xFFFF) / 65536;   // seed 要是 Float32 存过的值（跟着色器一样）
function facadeMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.82 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLit = facadeU.uLit; sh.uniforms.uLitC = facadeU.uLitC; sh.uniforms.uLitFar = facadeU.uLitFar;
    sh.uniforms.uPC = PARTS_U.uPC; sh.uniforms.uRR = PARTS_U.uRR;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aFac;\nattribute float aG0;\nattribute vec4 aGC;\nvarying vec4 vF;\nvarying vec3 vFac;\nvarying vec2 vReal;\nvarying float vG0;\nvarying vec2 vGE;\nuniform vec3 uPC;\nuniform vec2 uRR;')
      .replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'vec3 fSc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));',
        'vec3 fPm = position * fSc;',
        'float fSide = abs(normal.x) > 0.5 ? 1.0 : (abs(normal.z) > 0.5 ? 2.0 : 0.0);',   // 1＝朝 ±x 的墙、2＝朝 ±z 的墙、0＝顶和底
        'vF = vec4(fSide > 1.5 ? fPm.x : fPm.z, fPm.y, fSide > 1.5 ? fSc.x : fSc.z, fSc.y);',
        'vFac = vec3(aFac.x * step(0.5, fSide), aFac.y, aFac.z);',
        'vG0 = aG0;',
        // 这面墙两头（u 最小、最大那头）的地面离一楼地板多高：aGC＝四个墙角（本地 -x-z、+x-z、-x+z、+x+z）
        'vGE = fSide > 1.5 ? (position.z < 0.0 ? aGC.xy : aGC.zw) : (position.x < 0.0 ? aGC.xz : aGC.yw);',
        // 这面墙有没有搭真零件：跟 JS 那边（rebuildParts）一模一样的判断——房子中心离 uPC 多远、墙是不是朝着 uPC
        '{',
        '  vec3 fC = instanceMatrix[3].xyz + vec3(0.0, fSc.y * 0.5, 0.0);',
        '  vec3 fN = normalize(mat3(instanceMatrix) * normal);',
        '  vec2 wc = instanceMatrix[3].xz + fN.xz * (fSide > 1.5 ? fSc.z : fSc.x) * 0.5;',
        '  vec3 dd = uPC - fC; float d2 = dot(dd, dd);',
        '  vReal = vec2(step(d2, uRR.x), step(d2, uRR.y)) * step(0.0, dot(uPC.xz - wc, fN.xz)) * step(0.5, vFac.x);',   // vFac.x 是 0 / 1
        '}',
      ].join('\n'));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vF;\nvarying vec3 vFac;\nvarying vec2 vReal;\nvarying float vG0;\nvarying vec2 vGE;\nuniform float uLit;\nuniform vec3 uLitC;\nuniform float uLitFar;\n' + FHASH_GLSL)
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        'float fLit = 0.0;',
        'if (vFac.x > 0.5) {',
        // 跟 JS 的 houseFloors 一样：v、H 从一楼地板（离底 vG0）量起，每层 FH；v < 0 是坡下的地下室楼层（层号 < 0）
        '  float W = vF.z, H = vF.w - vG0, u = vF.x, v = vF.y - vG0, seed = vFac.z;',
        '  float nf = max(1.0, vFac.y), FH = H / (nf + 0.2);',                      // 每层多高（顶上留一点给檐口）
        '  float bays = max(1.0, floor((W - 1.0) / 2.7));',                         // 一面墙几开间（两边各留 0.5 m 给角石）
        '  float bw = (W - 1.0) / bays, bu = (u + W * 0.5 - 0.5) / bw, bi = floor(bu), bx = (fract(bu) - 0.5) * bw;',
        '  float inB = step(0.0, bu) * step(bu, bays);',
        '  float gB = mix(vGE.x, vGE.y, clamp((0.5 + (bi + 0.5) * bw) / W, 0.0, 1.0));',   // 这一间门口的地面离一楼地板多高（坡下是负的）
        '  float fl = min(floor(v / FH), nf - 1.0), fv = v - fl * FH;',
        '  float px = max(fwidth(u), fwidth(v));',                                  // 一个像素几米
        '  float near = 1.0 - smoothstep(0.12, 0.3, px);',
        '  float cell = fHash(bi, fl, seed, 0.0);',                                 // 跟 JS 的 fHash 一样（真零件要对得上）
        '  float arch = step(0.5, fHash(0.0, 0.0, seed, 1.0));',                    // 一半的房子是圆拱窗
        '  float g = 1.0 - step(0.5, abs(fl));',                                   // 一楼（地下室不算）
        // 第 3 段：阳台＝二楼以上一成多的窗改成落地窗（跟 JS 的 wallParts 一样）
        '  float balc = (1.0 - g) * step(fHash(bi, fl, seed, 5.0), 0.12);',
        '  float door = g * step(cell, 0.4) * step(-gB, 0.8);',    // 一楼四成开间是门（门口地面低过 0.8 m 就改成窗；0.8 m 以内真零件搭台阶）
        '  float ww = mix(mix(0.5, 0.62, door), 0.55, balc), y0 = mix(mix(FH * 0.3, 0.0, door), 0.08, balc), y1 = FH * mix(0.84, 0.74, door);',
        '  float yc = y1 - ww * arch;',                                             // 拱的圆心高
        '  float inW = min(1.0, inB * step(abs(bx), ww) * step(y0, fv) * step(fv, yc) + inB * arch * step(length(vec2(bx, fv - yc)), ww) * step(yc, fv));',
        '  float fw = ww + 0.1;',
        '  float inF = min(1.0, inB * step(abs(bx), fw) * step(y0 - 0.1, fv) * step(fv, yc + 0.1 * (1.0 - arch)) + inB * arch * step(length(vec2(bx, fv - yc)), fw) * step(yc, fv));',
        '  float sill = (1.0 - door) * (1.0 - balc) * inB * step(abs(bx), ww + 0.18) * step(y0 - 0.14, fv) * step(fv, y0);',
        '  float fbox = (1.0 - g) * (1.0 - balc) * step(cell, 0.3) * inB * step(abs(bx), ww + 0.06) * step(y0 - 0.42, fv) * step(fv, y0 - 0.14);',   // 花箱
        // 地下室的窗：露出门口地面不到半米的不画
        '  float keep = 1.0 - step(fl, -0.5) * step(fl * FH + FH * 0.84, gB + 0.5);',
        '  inW *= keep; inF *= keep; sill *= keep; fbox *= keep;',
        '  float band = (1.0 - g) * step(fv, 0.2) + step(H - 0.55, v);',            // 每层一道线脚、屋顶下的檐口
        // 这面墙搭了真零件：画的窗框、窗台、花箱（近）和线脚、檐口（中）就不画了
        '  inF *= 1.0 - vReal.x; sill *= 1.0 - vReal.x; fbox *= 1.0 - vReal.x; band *= 1.0 - vReal.y;',
        '  float quoin = step(W * 0.5 - 0.45, abs(u)) * mix(0.6, 1.0, step(0.5, fract(v / 1.2)));',   // 墙角的角石，一大一小
        '  vec3 base = diffuseColor.rgb, col = base;',
        '  col = mix(col, base * 1.08, max(band, quoin * 0.8));',
        '  float shade = ((1.0 - g) * step(0.2, fv) * step(fv, 0.27) + step(H - 0.66, v) * step(v, H - 0.55)) * (1.0 - vReal.y);',   // 线脚、檐口下面一道阴影（像凸出来；真线脚有真影子）
        '  col = mix(col, base * 0.8, shade);',
        '  col = mix(col, base * 1.12, max(inF, sill));',
        '  col = mix(col, door > 0.5 ? vec3(0.27, 0.19, 0.14) : vec3(0.16, 0.19, 0.24), inW);',   // 门是深木色、窗是深色玻璃
        '  vec3 flower = mix(vec3(0.33, 0.45, 0.22), vec3(0.78, 0.26, 0.22), step(0.6, fract(bx * 3.1 + cell * 50.0)));',
        '  col = mix(col, flower, fbox);',
        '  diffuseColor.rgb = mix(base * 0.88, col, near);',                        // 远处：窗户约占两成墙面，平均暗一点
        '  fLit = step(cell, uLit) * (1.0 - door) * inW * near + uLitFar * (1.0 - near);',
        '}',
      ].join('\n'))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uLitC * fLit;');
  };
  return m;
}
// 屋顶：一排排石板瓦（原作从亚丝娜家窗口看出去那片屋顶）；每排错半块、每块深浅不同，每排下缘一道暗线；离远了淡掉
function roofMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRW;\nvarying vec3 vRN;')
      .replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'vec4 rWp = instanceMatrix * vec4(transformed, 1.0);',
        'vRW = (modelMatrix * rWp).xyz;',
        'vRN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);',
      ].join('\n'));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRW;\nvarying vec3 vRN;')
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        '{',
        '  vec3 n = normalize(vRN);',
        '  vec2 t = normalize(vec2(-n.z, n.x) + vec2(1e-5, 0.0));',
        '  float row = floor(vRW.y / 0.34);',
        '  float uu = dot(vRW.xz, t) / 0.48 + 0.5 * mod(row, 2.0), vv = vRW.y / 0.34;',
        '  vec2 f = fract(vec2(uu, vv)), w = fwidth(vec2(uu, vv));',
        '  float lv = 1.0 - smoothstep(0.1, 0.1 + w.y * 1.5, f.y);',
        '  float lu = 1.0 - smoothstep(0.04, 0.04 + w.x * 1.5, min(f.x, 1.0 - f.x));',
        '  float fade = 1.0 - smoothstep(0.25, 0.6, max(w.x, w.y));',
        '  float tone = 0.9 + 0.2 * fract(sin(dot(mod(vec2(floor(uu), row), 289.0), vec2(127.1, 311.7))) * 43758.5453);',
        '  diffuseColor.rgb *= mix(1.0, tone * mix(1.0, 0.72, max(lv, lu * 0.6)), fade);',
        '}',
      ].join('\n'));
  };
  return m;
}
// 地面：加一层细细的深浅变化（近看不会是一整块平的颜色）；两种大小的噪声，离远了各自淡掉
function addGroundDetail(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTW;\nattribute float aPave;\nvarying float vPave;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvTW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvPave = aPave;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'varying vec3 vTW;',
        'varying float vPave;',
        'float tHash(vec2 p) { p = mod(p, 289.0); return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'float tNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
        '  return mix(mix(tHash(i), tHash(i + vec2(1.0, 0.0)), f.x), mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), f.x), f.y); }',
      ].join('\n'))
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        '{',
        '  float px = fwidth(vTW.x) + fwidth(vTW.z);',
        '  float k1 = 1.0 - smoothstep(0.4, 1.6, px), k2 = 1.0 - smoothstep(2.0, 8.0, px);',
        '  float nn = (tNoise(vTW.xz * 0.9) - 0.5) * 0.18 * k1 + (tNoise(vTW.xz * 0.12 + 7.0) - 0.5) * 0.14 * k2;',
        '  diffuseColor.rgb *= 1.0 + nn;',
        '}',
        'if (vPave > 0.01) {',   // 铺石板的地方：一块块错缝石块
        '  vec2 q = vTW.xz / vec2(0.62, 0.42);',
        '  float row = floor(q.y);',
        '  q.x += 0.5 * mod(row, 2.0);',
        '  vec2 f = fract(q), w = fwidth(q);',
        '  float lj = 1.0 - smoothstep(0.06, 0.06 + w.x * 1.5, min(f.x, 1.0 - f.x));',
        '  float lk = 1.0 - smoothstep(0.08, 0.08 + w.y * 1.5, min(f.y, 1.0 - f.y));',
        '  float fade = 1.0 - smoothstep(0.25, 0.6, max(w.x, w.y));',
        '  float tone = 0.88 + 0.24 * tHash(floor(q) + vec2(13.0, 7.0));',
        '  diffuseColor.rgb *= mix(1.0, tone * mix(1.0, 0.72, max(lj, lk)), fade * vPave);',
        '}',
      ].join('\n'));
    addNightGround(sh, 'vTW');
  };
  return m;
}

// 原作：米黄、米白的石砌连排楼，石板蓝灰四坡顶；亚丝娜家是暖杏色
const WALL_TONES = ['#E6DCC8', '#DCCFB6', '#EDE5D4', '#D2C2A6', '#E9C9A4', '#8C6B4D'];   // 4 亚丝娜家 5 木屋
const ROOF_TONES = ['#D6CDBD', '#59606E', '#9A6450', '#5D897C', '#6E5240'];             // 0 平顶 1 石板 2 赤陶 3 铜绿 4 木瓦
const allHouses = [...lay.houses];
// 一栋楼怎么分层（墙的着色器、真零件、壁灯、远处窗灯都照这个，2026-12-19 用户「遮阳棚都贴着路的吗」后改）：
//   g0＝一楼的地板离房子底多高：layout.js 的底＝地基最低那个角再往下 0.8 m、顶＝最高那个角 + 层数 × 3.4，
//     一楼从「最高那个角 + 0.05 m」开始（门不会埋进地里），坡下那头露出来的是地下室楼层（层号 < 0，有窗没门）。
//     坡下的门：门口地面低 0.8 m 以内搭台阶（原作主街也有通到门口的小楼梯），再低就改成窗，见 facadeMaterial 的 gB
//     🔴以前一楼从底开始算：每扇门都至少埋进地里 0.8 m（画在墙上看不出，搭了遮阳棚才露馅），陡坡上还会一层拉到 6 m 多
//   FH＝每层多高
function houseFloors(h) {
  if (!h.floors) return { g0: 0, FH: Math.max(0.1, h.top - h.base) };
  const g0 = Math.max(0, h.top - h.floors * 3.4 - h.base + 0.05);
  return { g0, FH: (h.top - h.base - g0) / (h.floors + 0.2) };
}
let HOUSE_FAC = null, HOUSE_COL = null;   // 墙的 aFac、颜色（房子那段填，真零件那段用）
let HOUSE_G0 = null, HOUSE_GC = null;     // 每栋的 g0、四个墙角的地面高（墙的着色器用；房子那段填）
const HOUSE_ROOF = [];                    // 尖顶房子的屋顶颜色（同上）
for (const isl of islets) for (const h of isl.huts) {
  const y = isletH(isl, h.x, h.z);
  if (h.kind === 'dock') allHouses.push({ ...h, base: -1, top: 1.2, roof: 'flat', roofTone: 4, wallTone: 5 });
  else if (h.kind === 'platform') allHouses.push({ ...h, v: isl.v, base: y - 3, top: y + 1.2, roof: 'flat', roofTone: 0, wallTone: 1 });
  else allHouses.push({ ...h, base: y - 1.5, top: y + 6.5, roof: 'hip', roofTone: 4, wallTone: 5 });
}
{
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler(), cc = new THREE.Color();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const hips = allHouses.filter((h) => h.roof !== 'flat'), flats = allHouses.filter((h) => h.roof === 'flat');
  // 墙：每栋带 aFac＝[要不要画窗（有层数的才画；码头、平台、木屋不画）, 几层楼, 自己的随机数]
  const wallGeo = boxGeo.clone(), RF = rng(6204);
  // aFac.x：0＝不画窗、1＝画窗（原作主街一楼也是普通的门窗，没有店面）；真零件要用同一个（Float32 存过的）随机数
  HOUSE_FAC = new Float32Array(allHouses.flatMap((h) => [h.floors ? 1 : 0, h.floors || 1, RF()]));
  wallGeo.setAttribute('aFac', new THREE.InstancedBufferAttribute(HOUSE_FAC, 3));
  HOUSE_G0 = new Float32Array(allHouses.map((h) => houseFloors(h).g0));
  wallGeo.setAttribute('aG0', new THREE.InstancedBufferAttribute(HOUSE_G0, 1));
  HOUSE_GC = new Float32Array(allHouses.length * 4);   // 四个墙角的地面离一楼地板多高（跟 layout.js 一样的四个角：-x-z、+x-z、-x+z、+x+z）
  allHouses.forEach((h, i) => {
    if (!h.floors) return;
    const G = h.base + HOUSE_G0[i], c = Math.cos(h.yaw), sn = Math.sin(h.yaw);
    [[-h.w / 2, -h.d / 2], [h.w / 2, -h.d / 2], [-h.w / 2, h.d / 2], [h.w / 2, h.d / 2]].forEach(([a, b], k) => { HOUSE_GC[i * 4 + k] = islandH(h.x + a * c - b * sn, h.z + a * sn + b * c) - G; });
  });
  wallGeo.setAttribute('aGC', new THREE.InstancedBufferAttribute(HOUSE_GC, 4));
  const walls = new THREE.InstancedMesh(wallGeo, facadeMaterial(), allHouses.length);
  const roofs = new THREE.InstancedMesh(hipGeo(), roofMaterial(), hips.length);
  const slabs = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), flats.length);
  allHouses.forEach((h, i) => {
    q.setFromEuler(e.set(0, -h.yaw, 0)); p.set(h.x, h.base, h.z); s.set(h.w, h.top - h.base, h.d);
    walls.setMatrixAt(i, m.compose(p, q, s)); labInst(h.v, walls, i, m); walls.setColorAt(i, cc.set(WALL_TONES[h.wallTone]).offsetHSL(0, 0, (R() - 0.5) * 0.04));
  });
  hips.forEach((h, i) => {
    q.setFromEuler(e.set(0, -h.yaw, 0)); p.set(h.x, h.top, h.z); s.set(h.w + 0.6, Math.min(h.w, h.d) * 0.38 + 1, h.d + 0.6);
    roofs.setMatrixAt(i, m.compose(p, q, s)); roofs.setColorAt(i, cc.set(ROOF_TONES[h.roofTone]).offsetHSL(0, 0, (R() - 0.5) * 0.06));
  });
  flats.forEach((h, i) => {
    q.setFromEuler(e.set(0, -h.yaw, 0)); p.set(h.x, h.top, h.z); s.set(h.w + 0.3, 0.8, h.d + 0.3);
    slabs.setMatrixAt(i, m.compose(p, q, s)); labInst(h.v, slabs, i, m); slabs.setColorAt(i, cc.set(ROOF_TONES[h.roofTone]).offsetHSL(0, 0, (R() - 0.5) * 0.04));
  });
  for (const im of [walls, roofs, slabs]) { im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }
  HOUSE_COL = walls.instanceColor.array;   // 每栋墙的颜色（线性色），真零件照它配色
  // 尖顶房子的屋顶颜色（老虎窗的小屋顶照它配色）：HOUSE_ROOF[房子序号] = [r, g, b]
  const hiOf = new Map(allHouses.map((h, i) => [h, i]));
  hips.forEach((h, i) => { HOUSE_ROOF[hiOf.get(h)] = Array.from(roofs.instanceColor.array.subarray(i * 3, i * 3 + 3)); });
  // 烟囱：六成的尖顶房子有一根，在屋顶中间那一半范围里随便一点，冒出屋脊约 1.4 m（原作从亚丝娜家窗口看出去，屋顶上有烟囱）
  const RC = rng(6203), chims = [];
  for (const h of hips) {
    if (!h.floors || RC() > 0.6) continue;
    const ox = (RC() - 0.5) * 0.5 * h.w, oz = (RC() - 0.5) * 0.5 * h.d, c = Math.cos(h.yaw), sn = Math.sin(h.yaw), rh = Math.min(h.w, h.d) * 0.38 + 1;
    chims.push([h.x + ox * c - oz * sn, h.top - 0.5, h.z + ox * sn + oz * c, rh * 0.8 + 1.4, h.yaw]);
  }
  const chim = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({ color: '#8E7E6C', roughness: 0.9 }), chims.length);
  chims.forEach(([x, y, z, hh, yaw], i) => { q.setFromEuler(e.set(0, -yaw, 0)); p.set(x, y, z); s.set(0.9, hh, 0.9); chim.setMatrixAt(i, m.compose(p, q, s)); });
  chim.castShadow = true; chim.computeBoundingSphere(); scene.add(chim);
}

// ---------- 房子的真零件（2026-12-19 第 2 段「整城做细」：用户选 B＝整座城都要像第 41 层那么细，「你想办法」让浏览器跑得动）----------
// 全城 1773 栋都搭模型的话约 30 万个零件，手机一定卡 → 分三级，只在镜头附近搭：
//   近（房子中心离镜头 < R_NEAR）：朝着镜头的墙搭真零件——窗框（方窗：两边框 + 顶框 + 窗楣；拱窗：两边框 + 半圆拱框 + 拱心石）、
//       窗台、花箱 + 花、百叶（方窗四成有，一对打开贴在墙上）、门框
//   中（< R_BAND）：只搭每层的线脚、屋顶下的檐口（细长盒子）
//   远：照旧是画的（facadeMaterial）
// 位置跟墙上画的窗一一对上：同一套排法（两边各留 0.5 m、约 2.7 m 一开间、每层 H / (层数 + 0.2)）、同一个随机数 fHash。
// 墙那边（facadeMaterial）用一样的判断把画的窗框、窗台、花箱、线脚关掉，玻璃和门照样画（夜里亮灯也照样）。
// 镜头走了 MOVE 米以上才重搭（rebuildParts）；零件只有三种网格（盒子、半圆拱框、花），各一次绘制；不投影子（省一半），接影子。
const PARTS_SKIP = new Map();   // 第 9 段：哪栋哪面墙（hi*4+wi）→ [[沿墙 u 从, 到, 第几层], …] 这几格不搭真零件（亚丝娜家的门、外窗；HOME 填）
const PARTS = (() => {
  const R_NEAR = 80, R_BAND = 220, R_ROOF = 140, MOVE = 15, GS = 50;   // R_ROOF：老虎窗搭到多远（第 3 段）
  PARTS_U.uRR.value.set(R_NEAR * R_NEAR, R_BAND * R_BAND);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  // 夜里：零件也照地面那张夜灯光照图（墙上的光圈被零件挡住，不照的话一楼的门框、台阶、百叶黑成一块块剪影；第 3 段做店面时发现的）。
  //   aNL＝这个零件吃多少路灯光：一楼 1、往上慢慢变 0（灯挂在 4.6 m）、老虎窗 0；朝上的面全吃，侧面、底面吃一半多
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aNL;\nvarying float vNL;\nvarying vec3 vPW3;')
      .replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'vNL = aNL;',
        'vec4 pwN = vec4(transformed, 1.0);',
        '#ifdef USE_INSTANCING',
        'pwN = instanceMatrix * pwN;',
        '#endif',
        'vPW3 = (modelMatrix * pwN).xyz;',
      ].join('\n'));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNL;\nvarying vec3 vPW3;');
    // 深色的（百叶、铁栏杆）颜色乘灯光还是黑：按多深补亮，补到亮度约 0.12 为止、最多 3 倍（0.25、4 倍时深蓝被补成薄荷绿）
    addNightGround(sh, 'vPW3', 'vNL * (0.55 + 0.45 * up)', 'diffuseColor.rgb * clamp(0.12 / max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.01), 1.0, 3.0)');
  };
  // 半圆拱框：内半径 1、外半径 1.2（窗洞半宽 0.5 → 框宽 0.1），z 从 0（贴墙）到 1（往外）；没有背面（贴着墙看不到）
  const archGeo = (() => {
    const N = 10, pos = [], idx = [];
    for (let k = 0; k <= N; k++) {
      const a = (Math.PI * k) / N, cx = Math.cos(a), cy = Math.sin(a);
      pos.push(cx, cy, 1, cx * 1.2, cy * 1.2, 1, cx, cy, 0, cx * 1.2, cy * 1.2, 0);   // 内前、外前、内后、外后
    }
    for (let k = 0; k < N; k++) {
      const a = k * 4, b = a + 4;
      idx.push(a, a + 1, b + 1, a, b + 1, b);              // 正面
      idx.push(a + 1, a + 3, b + 3, a + 1, b + 3, b + 1);  // 外圈
      idx.push(a, b, b + 2, a, b + 2, a + 2);              // 内圈
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const ng = g.toNonIndexed(); ng.computeVertexNormals();
    return ng;
  })();
  const CAP = { box: 70000, arch: 8000, flower: 6000 };
  const mk = (geo, n) => {
    const nl = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); nl.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aNL', nl);
    const im = new THREE.InstancedMesh(geo, mat, n);
    im.setColorAt(0, new THREE.Color(1, 1, 1)); im.count = 0; im.frustumCulled = false; im.receiveShadow = true;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    im.layers.set(1);   // 倒影里不画（第 7 段）
    scene.add(im); return im;
  };
  const meshes = { box: mk(new THREE.BoxGeometry(1, 1, 1), CAP.box), arch: mk(archGeo, CAP.arch), flower: mk(new THREE.IcosahedronGeometry(0.5, 0), CAP.flower) };
  const SHUTTER = ['#4E6B5A', '#5B6E86', '#7A5236', '#8A3E36'].map((x) => new THREE.Color(x));   // 百叶：墨绿、灰蓝、栗色、暗红（每栋一种）
  const WOOD = new THREE.Color('#6B4A32'), FLOWERS = ['#B8433A', '#C8604A', '#D88AA0', '#E2C25A', '#5E8B48'].map((x) => new THREE.Color(x));
  const IRON = new THREE.Color('#2C2C32'), STONE = new THREE.Color('#A39C8E');   // 阳台铁栏杆、门口石头台阶
  const WALL_ANG = [0, Math.PI, Math.PI / 2, -Math.PI / 2];   // 四面墙：+z、-z、+x、-x（盒子的 z 轴朝墙外）
  // 一面墙的零件（算一次记下来）：每个零件 16 个数的矩阵 + 3 个数的颜色 + 1 个数的 aNL（夜里吃多少路灯光）＝ 20 个数
  const cache = new Map();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), cc = new THREE.Color();
  const q2 = new THREE.Quaternion(), e2 = new THREE.Euler();
  function wallParts(hi, wi) {
    const key = hi * 4 + wi;
    if (cache.has(key)) return cache.get(key);
    const skip = PARTS_SKIP.get(key);
    const h = allHouses[hi], seed = HOUSE_FAC[hi * 3 + 2], nf = h.floors, { g0, FH } = houseFloors(h), H = h.top - h.base - g0, b0 = h.base + g0;
    const flB = (fl) => fl * FH;                                     // 第 fl 层的地板离一楼地板多高（地下室 fl < 0）
    const flMin = Math.floor(-g0 / FH);                              // 最底下那层（坡下的地下室）
    const k4 = hi * 4, [gL, gR] = wi === 0 ? [HOUSE_GC[k4 + 2], HOUSE_GC[k4 + 3]] : wi === 1 ? [HOUSE_GC[k4], HOUSE_GC[k4 + 1]] : wi === 2 ? [HOUSE_GC[k4 + 1], HOUSE_GC[k4 + 3]] : [HOUSE_GC[k4], HOUSE_GC[k4 + 2]];
    const W = wi < 2 ? h.w : h.d, half = wi < 2 ? h.d / 2 : h.w / 2;
    const c = Math.cos(h.yaw), sn = Math.sin(h.yaw);
    const yawW = -h.yaw + WALL_ANG[wi];
    q.setFromEuler(e.set(0, yawW, 0));
    const out = { near: { box: [], arch: [], flower: [] }, band: [] };
    const wallC = new THREE.Color(HOUSE_COL[hi * 3], HOUSE_COL[hi * 3 + 1], HOUSE_COL[hi * 3 + 2]);
    const frameC = wallC.clone().multiplyScalar(1.12), bandC = wallC.clone().multiplyScalar(1.08);   // 跟画的窗框（×1.12）、线脚（×1.08）一样
    // u：沿墙（跟着色器的 u 一样：+z/-z 墙是房子本地 x，+x/-x 墙是本地 z）；v：离一楼地板多高（地下室是负的）；n：离墙面往外多远（零件中心）
    const put = (list, u, v, n, sx, sy, sz, col) => {
      const lx = wi === 0 || wi === 1 ? u : (wi === 2 ? half + n : -(half + n)), lz = wi === 2 || wi === 3 ? u : (wi === 0 ? half + n : -(half + n));
      m4.compose(pv.set(h.x + lx * c - lz * sn, b0 + v, h.z + lx * sn + lz * c), q, sv.set(sx, sy, sz));
      list.push(...m4.elements, col.r, col.g, col.b, Math.min(1, Math.max(0, (FH * 1.6 - v) / (FH * 0.8))));   // aNL：0.8 层以下 1、1.6 层以上 0
    };
    const arch = fHash(0, 0, seed, 1) >= 0.5, shutC = SHUTTER[Math.floor(fHash(0, 0, seed, 3) * SHUTTER.length)];
    const bays = Math.max(1, Math.floor((W - 1) / 2.7)), bw = (W - 1) / bays;
    const B = out.near.box;
    const gAt = (bi) => { const t = Math.min(1, Math.max(0, (0.5 + (bi + 0.5) * bw) / W)); return gL * (1 - t) + gR * t; };   // 跟着色器的 gB 一样
    // 台阶：门底在 v0，门口地面低 D m；每级高约 0.2 m、深 0.3 m，最上面一级跟门底平（最多 4 级＝伸出去 1.2 m）
    let nStairs = 0;
    const steps = (uc, v0, D, wid) => {
      if (D <= 0.12) return;
      nStairs++;
      const n = Math.ceil(D / 0.2), rise = D / n, bot = v0 - D - 0.3;
      for (let i = 0; i < n; i++) { const tp = v0 - i * rise; put(B, uc, (tp + bot) / 2, 0.02 + (i + 0.5) * 0.3, wid, tp - bot, 0.3, STONE); }
    };
    let nBalc = 0, nShut = 0;
    for (let fl = flMin; fl < nf; fl++) for (let bi = 0; bi < bays; bi++) {
      const cell = fHash(bi, fl, seed, 0), g = fl === 0;
      if (fl < 0 && flB(fl) + FH * 0.84 < gAt(bi) + 0.5) continue;                                                   // 地下室的窗：跟着色器的 keep 一样
      const balc = !g && fHash(bi, fl, seed, 5) <= 0.12, door = g && cell <= 0.4 && -gAt(bi) <= 0.8;                                        // 阳台：落地窗 + 小阳台（跟着色器一样）
      if (balc) nBalc++;
      const ww = door ? 0.62 : balc ? 0.55 : 0.5, y0 = flB(fl) + (door ? 0 : balc ? 0.08 : FH * 0.3), y1 = flB(fl) + FH * (door ? 0.74 : 0.84), yc = y1 - (arch ? ww : 0);
      const uc = -W / 2 + 0.5 + (bi + 0.5) * bw, fb = door || balc ? y0 : y0 - 0.1;
      if (skip && skip.some(([u0, u1, f]) => f === fl && uc + 1.05 > u0 && uc - 1.05 < u1)) continue;   // 这格让给别的东西（窗框、百叶、花箱最宽到 uc ± 1.05）
      for (const s of [-1, 1]) put(B, uc + s * (ww + 0.05), (fb + yc) / 2, 0.05, 0.1, yc - fb, 0.1, frameC);   // 两边框
      if (door) steps(uc, 0, -gAt(bi), 2 * ww + 0.5);                                                          // 门口低下去就搭台阶
      if (arch) {
        put(out.near.arch, uc, yc, 0.004, ww, ww, 0.1, frameC);                                                 // 半圆拱框
        put(B, uc, yc + ww * 1.2 - 0.06, 0.07, 0.22, 0.3, 0.14, frameC);                                       // 拱心石
      } else {
        put(B, uc, y1 + 0.05, 0.05, 2 * (ww + 0.1), 0.1, 0.1, frameC);                                         // 顶框
        put(B, uc, y1 + 0.17, 0.09, 2 * ww + 0.5, 0.14, 0.18, frameC);                                         // 窗楣（往外凸一点）
      }
      if (!door) {
        if (!balc) put(B, uc, y0 - 0.07, 0.09, 2 * (ww + 0.18), 0.14, 0.18, frameC);                           // 窗台
        // 窗棂（原作的窗是一格格的）：中间一根竖的、两根横的（拱窗的横棂在拱脚下面）；比框细、贴着玻璃，夜里亮窗上看得到一格格的暗线
        put(B, uc, (y0 + yc) / 2, 0.02, 0.05, yc - y0, 0.04, frameC);
        for (const t of balc ? [1 / 4, 1 / 2, 3 / 4] : [1 / 3, 2 / 3]) put(B, uc, y0 + (yc - y0) * t, 0.02, 2 * ww, 0.05, 0.04, frameC);
      }
      if (balc) {   // 小阳台：石板（往外 0.8 m）+ 铁栏杆（扶手、两边、前面 9 根细栏柱），栏杆高 0.95 m
        const bwid = 2 * ww + 0.8, fy = flB(fl) + 0.06;
        put(B, uc, fy - 0.06, 0.4, bwid, 0.12, 0.8, frameC);
        put(B, uc, fy - 0.2, 0.36, bwid - 0.1, 0.16, 0.7, bandC);                                              // 石板下面一道托
        put(B, uc, fy + 0.95, 0.77, bwid, 0.05, 0.05, IRON);
        for (const s of [-1, 1]) put(B, uc + s * (bwid / 2 - 0.025), fy + 0.95, 0.4, 0.05, 0.05, 0.8, IRON);
        for (let k = 0; k < 9; k++) put(B, uc + (k / 8 - 0.5) * (bwid - 0.1), fy + 0.475, 0.77, 0.025, 0.95, 0.025, IRON);
        for (const s of [-1, 1]) for (const t of [0.3, 0.6]) put(B, uc + s * (bwid / 2 - 0.025), fy + 0.475, 0.8 * t, 0.025, 0.95, 0.025, IRON);
      }
      if (!g && !balc && cell <= 0.3) {                                                                         // 花箱 + 花（跟画的一样：二楼以上三成）
        put(B, uc, y0 - 0.28, 0.17, 2 * (ww + 0.06), 0.28, 0.32, WOOD);
        put(out.near.flower, uc, y0 - 0.1, 0.17, 2 * ww * 0.95, 0.34, 0.3, FLOWERS[Math.floor(fHash(bi, fl, seed, 4) * FLOWERS.length)]);
      }
      if (!door && !arch && fHash(bi, fl, seed, 2) < 0.4) {                                                    // 百叶：一对打开、贴在窗两边的墙上
        nShut++;
        for (const s of [-1, 1]) put(B, uc + s * (ww + 0.1 + 0.21 + 0.02), (y0 + y1) / 2, 0.03, 0.42, y1 - y0, 0.05, shutC);
      }
    }
    for (let fl = flMin + 1; fl < nf; fl++) if (fl !== 0) put(out.band, 0, flB(fl) + 0.1, 0.04, W + 0.16, 0.2, 0.08, bandC);       // 每层的线脚（两头多伸出去，包住墙角）
    put(out.band, 0, H - 0.275, 0.11, W + 0.44, 0.55, 0.22, bandC);                                            // 檐口
    put(out.band, 0, H - 0.605, 0.05, W + 0.2, 0.11, 0.1, bandC);                                              // 檐口下面一道小台阶
    const res = { box: new Float32Array(out.near.box), arch: new Float32Array(out.near.arch), flower: new Float32Array(out.near.flower), band: new Float32Array(out.band), nBalc, nStairs, nShut, isArch: arch };
    cache.set(key, res);
    return res;
  }
  // 老虎窗（第 3 段）：尖顶房子前后两面屋顶（四坡顶的 ±z 两面）各开 1~3 个；小屋身（墙色）+ 小尖顶（屋顶色，转 45 度的方块，下半截埋在屋身里）+ 窗框 + 玻璃。
  //   屋顶跟房子那段一样：底 (w+0.6)×(d+0.6)、高 rh＝min(w,d)×0.38+1、屋脊在中间；老虎窗正面站在坡上 28% 高的地方，屋身往屋里伸到坡面盖过它为止
  const roofCache = new Map();
  function roofParts(hi) {
    if (roofCache.has(hi)) return roofCache.get(hi);
    const h = allHouses[hi], out = [], rh = Math.min(h.w, h.d) * 0.38 + 1, Wr = h.w + 0.6, Dr = h.d + 0.6, k = rh / (Dr / 2);   // k＝坡度（每往里 1 m 高多少）
    const c = Math.cos(h.yaw), sn = Math.sin(h.yaw), wallC = new THREE.Color(HOUSE_COL[hi * 3], HOUSE_COL[hi * 3 + 1], HOUSE_COL[hi * 3 + 2]);
    const roofC = new THREE.Color(...HOUSE_ROOF[hi]), frameC = wallC.clone().multiplyScalar(1.12), GLASS = new THREE.Color('#2A303A');
    const t = 0.28, ys = h.top + t * rh, zs = (0.5 - 0.5 * t) * Dr, Dd = Math.min(zs - 0.3, Math.max(2.2, 2.4 / k));   // 屋身往里伸多深：背后那头要埋进坡里
    const n = Math.max(1, Math.min(3, Math.floor((Wr * (0.5 - 0.25 * t) * 2 - 1) / 3.4)));
    if (rh < 3.2 || Dd < 1.6 || !h.floors) { roofCache.set(hi, null); return null; }
    for (const s of [-1, 1]) {
      q.setFromEuler(e.set(0, -h.yaw + (s > 0 ? 0 : Math.PI), 0));
      const at = (lx, y, lzOut, sx, sy, sz, col, rz = 0) => {   // lzOut：离屋脊往外多远（沿这面坡的外方向）
        const lz = s * lzOut;
        m4.compose(pv.set(h.x + lx * c - lz * sn, y, h.z + lx * sn + lz * c), rz ? q2.setFromEuler(e2.set(0, -h.yaw + (s > 0 ? 0 : Math.PI), rz, 'YXZ')) : q, sv.set(sx, sy, sz));
        out.push(...m4.elements, col.r, col.g, col.b, 0);   // 屋顶上的不吃路灯光
      };
      for (let j = 0; j < n; j++) {
        const lx = n === 1 ? 0 : (j / (n - 1) - 0.5) * Math.min(Wr * 0.5, (n - 1) * 3.4);
        at(lx, ys + 0.6, zs - Dd / 2, 1.5, 1.6, Dd, wallC);                                          // 屋身（下面 0.2 m 埋在坡里）
        at(lx, ys + 1.4, zs - Dd / 2 + 0.15, 1.12, 1.12, Dd + 0.3, roofC, Math.PI / 4);             // 小尖顶（转 45 度的方块，上半截露出来）
        at(lx, ys + 0.7, zs + 0.03, 1.0, 1.1, 0.06, frameC);                                         // 窗框
        at(lx, ys + 0.7, zs + 0.05, 0.76, 0.86, 0.04, GLASS);                                        // 玻璃
        at(lx, ys + 0.7, zs + 0.075, 0.05, 0.86, 0.02, frameC);                                      // 窗棂
      }
    }
    const res = new Float32Array(out);
    roofCache.set(hi, res);
    return res;
  }
  // 房子按 50 m 一格分格（只要有层数、会画窗的）
  const grid = new Map();
  allHouses.forEach((h, i) => {
    if (!HOUSE_FAC[i * 3]) return;
    const k = `${Math.floor(h.x / GS)},${Math.floor(h.z / GS)}`;
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(i);
  });
  const stats = { walls: 0, bandWalls: 0, roofs: 0, balconies: 0, stairs: 0, box: 0, arch: 0, flower: 0, over: 0, maxD: 0, rebuilds: 0 };
  function append(im, arr, name) {
    const n = arr.length / 20, at = stats[name];
    if (at + n > CAP[name]) { stats.over += n; return; }
    const M = im.instanceMatrix.array, C = im.instanceColor.array, NL = im.geometry.attributes.aNL.array;
    for (let k = 0; k < n; k++) {
      M.set(arr.subarray(k * 20, k * 20 + 16), (at + k) * 16);
      C.set(arr.subarray(k * 20 + 16, k * 20 + 19), (at + k) * 3);
      NL[at + k] = arr[k * 20 + 19];
    }
    stats[name] = at + n;
  }
  function rebuild(pc) {
    const t0 = performance.now();
    PARTS_U.uPC.value.copy(pc);
    Object.assign(stats, { walls: 0, bandWalls: 0, roofs: 0, balconies: 0, stairs: 0, box: 0, arch: 0, flower: 0, over: 0, maxD: 0 }); stats.rebuilds++;
    const RN2 = R_NEAR * R_NEAR, RB2 = R_BAND * R_BAND, RR2 = R_ROOF * R_ROOF, gx = Math.floor(pc.x / GS), gz = Math.floor(pc.z / GS), r = Math.ceil(R_BAND / GS);
    for (let i = gx - r; i <= gx + r; i++) for (let j = gz - r; j <= gz + r; j++) {
      const list = grid.get(`${i},${j}`);
      if (!list) continue;
      for (const hi of list) {
        const h = allHouses[hi], dx = pc.x - h.x, dy = pc.y - (h.base + (h.top - h.base) / 2), dz = pc.z - h.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > RB2) continue;
        stats.maxD = Math.max(stats.maxD, Math.sqrt(d2));   // 搭了零件的房子最远离多远（检查用：不能超过 R_BAND）
        if (d2 <= RR2 && HOUSE_ROOF[hi]) { const rp = roofParts(hi); if (rp) { append(meshes.box, rp, 'box'); stats.roofs++; } }   // 老虎窗
        const c = Math.cos(h.yaw), sn = Math.sin(h.yaw);
        for (let wi = 0; wi < 4; wi++) {
          // 墙外的方向（世界）、墙面中心：跟 facadeMaterial 里的判断一样
          const lx = wi === 2 ? 1 : wi === 3 ? -1 : 0, lz = wi === 0 ? 1 : wi === 1 ? -1 : 0, nx = lx * c - lz * sn, nz = lx * sn + lz * c, half = wi < 2 ? h.d / 2 : h.w / 2;
          if ((pc.x - (h.x + nx * half)) * nx + (pc.z - (h.z + nz * half)) * nz < 0) continue;
          const P = wallParts(hi, wi);
          append(meshes.box, P.band, 'box'); stats.bandWalls++;
          if (d2 <= RN2) {
            append(meshes.box, P.box, 'box'); append(meshes.arch, P.arch, 'arch'); append(meshes.flower, P.flower, 'flower');
            stats.walls++; stats.balconies += P.nBalc; stats.stairs += P.nStairs;
          }
        }
      }
    }
    for (const name of ['box', 'arch', 'flower']) {
      const im = meshes[name]; im.count = stats[name];
      for (const a of [im.instanceMatrix, im.instanceColor, im.geometry.attributes.aNL]) { a.clearUpdateRanges(); a.addUpdateRange(0, stats[name] * a.itemSize); a.needsUpdate = true; }
    }
    stats.ms = +(performance.now() - t0).toFixed(1);   // 重搭一次花了几毫秒（第一次要算零件，比较久）
  }
  return {
    R_NEAR, R_BAND, stats, meshes, rebuild, wallParts, roofParts,   // wallParts / roofParts：素材图鉴找墙用
    forget(hi) { for (let wi = 0; wi < 4; wi++) cache.delete(hi * 4 + wi); },   // 那栋的墙零件重算（PARTS_SKIP 改了以后）
    update(cam) { if (cam.distanceToSquared(PARTS_U.uPC.value) > MOVE * MOVE) rebuild(cam); },
  };
})();
// 测试用（_local/lod_check.cjs）：零件有几个、上次在哪重搭、半径多少
window.__partsProbe = () => ({ ...PARTS.stats, pc: PARTS_U.uPC.value.toArray().map((v) => +v.toFixed(1)), rNear: PARTS.R_NEAR, rBand: PARTS.R_BAND });
// 测重搭有多快：往旁边挪 20 m 重搭一次、再挪回来重搭一次（第二次零件都算过了＝平常走路时的情况），回 [挪过去, 挪回来] 各几毫秒
window.__partsBench = () => {
  const pc = PARTS_U.uPC.value.clone(), t = [];
  for (const dx of [20, 0]) { PARTS.rebuild(pc.clone().setX(pc.x + dx)); t.push(PARTS.stats.ms); }
  return t;
};

// ---------- 行人（2026-12-19 第 4 段：用户「第4段先只做行人」；原作主街夜景里有几个人在街上走）----------
// 做法：
//   · 人沿着路走：主街、横街、湖滨街（台阶巷、天阶不走），走到这段路的尽头就掉头；每人一条固定的「车道」（离中线多远）：
//     主街 6 m 以内、湖滨街 1.5 m、横街 0.5 m（_local/people_lanes.mjs 量的：再往外会撞到伸进路边的墙、门口台阶）
//   · 脚踩在路面上：路面是「道路」那段把路两边（地面 + 0.35 m）连成的带子，人的高度照同一条带子插值
//   · 全城几百个人每帧都往前走（很便宜），但只画镜头 R_DRAW 米以内的（项目优化指南第 3 条：小东西 75~120 m 外不画）
//   · 两种身形（穿裤子 / 穿长袍）各一个 InstancedMesh＝2 次绘制；走路时腿、手臂在顶点着色器里前后摆
//   · 白天人多、黄昏七成、夜里三成多（原作夜里主街只有几个人）；夜里也读夜灯光照图（跟真零件一样），不然人在路灯下是黑影
//   · ?nopeople=1：不放行人（对照、检查用）
const PEOPLE = (() => {
  const R_DRAW = 120, CAP = 700;
  const LANE = { avenue: 6, street: 0.5, lakeside: 1.5 }, GAP = { avenue: 9, street: 22, lakeside: 25 };   // 车道最远离中线多远、平均几米一个人
  const SHOW = { day: 1, dusk: 0.7, night: 0.35 };
  const off = !!params.get('nopeople');
  const RP = rng(6401), pick = (a) => a[Math.floor(RP() * a.length)];
  const TOPS = ['#7A3B2E', '#3E5C3A', '#2F4466', '#8A6A3E', '#5A4A6A', '#C9B98F', '#6B4A32', '#4A4F55', '#9A8F7A'].map((x) => new THREE.Color(x));
  const BOTS = ['#3A3028', '#2E2E36', '#4A3B2A', '#5C5A52', '#2B3A4A'].map((x) => new THREE.Color(x));
  const HAIRS = ['#2A1E16', '#4A3020', '#7A5530', '#C9A560', '#1A1A1A', '#8A3A20'].map((x) => new THREE.Color(x));
  // 一个人的模型：脚底在原点、面朝 +z、高约 1.7 m。aPart：0 不动、1/2 左右腿（绕 0.84 m 高的胯摆）、3/4 左右手臂（绕 1.4 m 高的肩摆）
  //   aTint：0 用 aCol（皮肤、鞋）、1 上衣、2 裤子 / 长袍、3 头发（后三种每人不同，放在 instance 属性里）
  function personGeo(robe) {
    const SKIN = new THREE.Color('#E2B48C'), SHOE = new THREE.Color('#3A2A1E'), W = new THREE.Color(1, 1, 1), parts = [];
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    if (!robe) {
      for (const [sx, pt] of [[-1, 1], [1, 2]]) {
        parts.push([box(0.13, 0.78, 0.15), [sx * 0.085, 0.47, 0], pt, 2]);          // 腿
        parts.push([box(0.13, 0.08, 0.24), [sx * 0.085, 0.04, 0.03], pt, 0, SHOE]);  // 鞋
      }
    } else {
      parts.push([new THREE.CylinderGeometry(0.19, 0.29, 0.86, 8), [0, 0.47, 0], 0, 2]);   // 长袍下摆
      for (const sx of [-1, 1]) parts.push([box(0.12, 0.06, 0.2), [sx * 0.09, 0.03, 0.07], 0, 0, SHOE]);
    }
    parts.push([box(0.36, 0.58, 0.22), [0, 1.13, 0], 0, 1]);                         // 身体
    for (const [sx, pt] of [[-1, 3], [1, 4]]) {
      parts.push([box(0.09, 0.56, 0.11), [sx * 0.23, 1.14, 0], pt, 1]);             // 手臂
      parts.push([box(0.08, 0.09, 0.09), [sx * 0.23, 0.82, 0], pt, 0, SKIN]);       // 手
    }
    parts.push([box(0.09, 0.08, 0.09), [0, 1.455, 0], 0, 0, SKIN]);                  // 脖子
    parts.push([new THREE.IcosahedronGeometry(0.115, 1), [0, 1.58, 0], 0, 0, SKIN]);   // 头
    parts.push([new THREE.SphereGeometry(0.125, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.55).rotateX(-0.5), [0, 1.585, -0.012], 0, 3]);   // 头发（盖住头顶，往后仰：前面露出额头和眼睛、后面盖到脖子；不仰的话像戴墨镜）
    const pos = [], nor = [], aPart = [], aTint = [], aCol = [];
    for (const [geo, [x, y, z], pt, tint, col] of parts) {
      const g = (geo.index ? geo.toNonIndexed() : geo).translate(x, y, z), a = g.attributes.position.array, n = g.attributes.normal.array, c = col || W;
      for (let i = 0; i < a.length; i += 3) { pos.push(a[i], a[i + 1], a[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); aPart.push(pt); aTint.push(tint); aCol.push(c.r, c.g, c.b); }
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('aPart', new THREE.Float32BufferAttribute(aPart, 1));
    out.setAttribute('aTint', new THREE.Float32BufferAttribute(aTint, 1));
    out.setAttribute('aCol', new THREE.Float32BufferAttribute(aCol, 3));
    for (const [name, size] of [['aWalk', 1], ['aTop', 3], ['aBot', 3], ['aHair', 3]]) {
      const at = new THREE.InstancedBufferAttribute(new Float32Array(CAP * size), size); at.setUsage(THREE.DynamicDrawUsage); out.setAttribute(name, at);
    }
    return out;
  }
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aPart;\nattribute float aTint;\nattribute vec3 aCol;\nattribute float aWalk;\nattribute vec3 aTop;\nattribute vec3 aBot;\nattribute vec3 aHair;\nvarying vec3 vPCol;\nvarying vec3 vPW4;')
      .replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'vPCol = aTint < 0.5 ? aCol : (aTint < 1.5 ? aTop : (aTint < 2.5 ? aBot : aHair));',
        '{',   // 走路：腿前后摆 ±0.5 弧度、手臂跟同一边的腿反着摆
        '  float sw = 0.0, py = 0.0;',
        '  if (aPart > 0.5 && aPart < 2.5) { sw = 0.5 * sin(aWalk) * (aPart < 1.5 ? 1.0 : -1.0); py = 0.84; }',
        '  else if (aPart > 2.5) { sw = -0.4 * sin(aWalk) * (aPart < 3.5 ? 1.0 : -1.0); py = 1.4; }',
        '  float cs = cos(sw), sn = sin(sw), yy = transformed.y - py;',
        '  transformed.yz = vec2(py + yy * cs - transformed.z * sn, yy * sn + transformed.z * cs);',
        '}',
        'vec4 pwP = vec4(transformed, 1.0);',
        '#ifdef USE_INSTANCING',
        'pwP = instanceMatrix * pwP;',
        '#endif',
        'vPW4 = (modelMatrix * pwP).xyz;',
      ].join('\n'));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPCol;\nvarying vec3 vPW4;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vPCol;');
    // 夜里照地面那张夜灯光照图（深色衣服补亮，跟真零件一样）
    addNightGround(sh, 'vPW4', '0.55 + 0.45 * up', 'diffuseColor.rgb * clamp(0.12 / max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.01), 1.0, 3.0)');
  };
  const meshes = [personGeo(false), personGeo(true)].map((g) => {
    const im = new THREE.InstancedMesh(g, mat, CAP);
    im.count = 0; im.visible = false; im.frustumCulled = false; im.receiveShadow = true;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.layers.set(1);   // 倒影里不画（第 7 段）
    scene.add(im); return im;
  });
  // 路：每个点的法线（跟「道路」那段一样：路面边缘＝点 ± 半宽 × (−tz, tx)）、两边路面高、累计长度
  const roads = [];
  for (const rd of lay.roads) {
    if (!(rd.kind in LANE) || rd.pts.length < 2) continue;
    const P = rd.pts, n = P.length, half = rd.width / 2;
    const nx = new Float32Array(n), nz = new Float32Array(n), yL = new Float32Array(n), yR = new Float32Array(n), cum = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const q = P[Math.min(k + 1, n - 1)], o = P[Math.max(k - 1, 0)];
      let tx = q[0] - o[0], tz = q[1] - o[1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
      nx[k] = -tz; nz[k] = tx;
      yL[k] = islandH(P[k][0] + tz * half, P[k][1] - tx * half) + 0.35;
      yR[k] = islandH(P[k][0] - tz * half, P[k][1] + tx * half) + 0.35;
      cum[k] = k ? cum[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]) : 0;
    }
    if (cum[n - 1] > 6) roads.push({ kind: rd.kind, P, n, half, nx, nz, yL, yR, cum, len: cum[n - 1] });
  }
  const people = [];
  for (const rd of roads) {
    const cnt = Math.max(1, Math.round(rd.len / GAP[rd.kind])), lane = Math.min(LANE[rd.kind], rd.half - 0.4);
    for (let i = 0; i < cnt; i++) {
      people.push({
        rd, s: 1 + RP() * (rd.len - 2), k: 0, dir: RP() < 0.5 ? 1 : -1, v: 1.0 + RP() * 0.5, o: (RP() * 2 - 1) * lane,
        ph: RP() * 6.283, show: RP(), type: RP() < 0.3 ? 1 : 0, sc: 0.92 + RP() * 0.16, top: pick(TOPS), bot: pick(RP() < 0.5 ? BOTS : TOPS), hair: pick(HAIRS),
        x: 0, y: 0, z: 0, yaw: 0,
      });
    }
  }
  const stats = { total: people.length, drawn: 0, maxD: 0 };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  let last = performance.now();
  function place(p) {   // 算这个人现在站在哪、面朝哪（路面带子上插值）
    const rd = p.rd, k = p.k, f = Math.min(1, Math.max(0, (p.s - rd.cum[k]) / (rd.cum[k + 1] - rd.cum[k] || 1))), P = rd.P;
    const ax = P[k][0] + p.o * rd.nx[k], az = P[k][1] + p.o * rd.nz[k], bx = P[k + 1][0] + p.o * rd.nx[k + 1], bz = P[k + 1][1] + p.o * rd.nz[k + 1];
    const u = (p.o / rd.half + 1) / 2;
    p.x = ax + (bx - ax) * f; p.z = az + (bz - az) * f;
    p.y = (rd.yL[k] + (rd.yR[k] - rd.yL[k]) * u) * (1 - f) + (rd.yL[k + 1] + (rd.yR[k + 1] - rd.yL[k + 1]) * u) * f;
    p.yaw = Math.atan2((bx - ax) * p.dir, (bz - az) * p.dir);
  }
  function update(cam) {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (off) return;
    const frac = SHOW[state.time] ?? 1, cnt = [0, 0], R2 = R_DRAW * R_DRAW;
    stats.maxD = 0;
    for (const p of people) {
      const rd = p.rd;
      p.s += p.dir * p.v * dt;
      if (p.s > rd.len - 0.5) { p.s = rd.len - 0.5; p.dir = -1; } else if (p.s < 0.5) { p.s = 0.5; p.dir = 1; }
      while (p.k < rd.n - 2 && rd.cum[p.k + 1] < p.s) p.k++;
      while (p.k > 0 && rd.cum[p.k] > p.s) p.k--;
      p.ph += p.v * dt * 4.5;   // 步子：每秒约 1.9 步（1.3 m/s 走路）
      if (p.show >= frac) continue;
      place(p);
      const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > R2 || cnt[p.type] >= CAP) continue;
      stats.maxD = Math.max(stats.maxD, Math.sqrt(d2));
      const im = meshes[p.type], i = cnt[p.type]++, A = im.geometry.attributes;
      im.setMatrixAt(i, m4.compose(pv.set(p.x, p.y + 0.03 * Math.abs(Math.cos(p.ph)), p.z), q.setFromEuler(e.set(0, p.yaw, 0)), sv.set(p.sc, p.sc, p.sc)));
      A.aWalk.array[i] = p.ph;
      p.top.toArray(A.aTop.array, i * 3); p.bot.toArray(A.aBot.array, i * 3); p.hair.toArray(A.aHair.array, i * 3);
    }
    meshes.forEach((im, t) => {
      im.count = cnt[t]; im.visible = cnt[t] > 0;
      if (!cnt[t]) return;
      const A = im.geometry.attributes;
      for (const a of [im.instanceMatrix, A.aWalk, A.aTop, A.aBot, A.aHair]) { a.clearUpdateRanges(); a.addUpdateRange(0, cnt[t] * a.itemSize); a.needsUpdate = true; }
    });
    stats.drawn = cnt[0] + cnt[1];
  }
  // 检查用（_local/people_check.cjs）：现在画出来的人站在哪
  const sample = () => people.filter((p) => !off && p.show < (SHOW[state.time] ?? 1)).map((p) => { place(p); return p; })
    .filter((p) => { const c = camera.position; return (p.x - c.x) ** 2 + (p.y - c.y) ** 2 + (p.z - c.z) ** 2 <= R_DRAW * R_DRAW; })
    .map((p) => ({ i: people.indexOf(p), x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3), kind: p.rd.kind, o: +p.o.toFixed(2), half: p.rd.half }));
  return { R_DRAW, stats, update, sample, people };
})();
window.__peopleProbe = () => ({ ...PEOPLE.stats, rDraw: PEOPLE.R_DRAW });
window.__peopleSample = PEOPLE.sample;

// ---------- 树 ----------
let treeCount = 0;
{
  const trees = [...lay.trees.map((t) => ({ ...t, y: islandH(t.x, t.z) }))];
  // 迷宫区的树避开石板路和码头（labNear）
  for (const isl of islets) for (const t of isl.trees) if (!(isl.v && labNear(isl.v, t.x, t.z, 7))) trees.push({ ...t, y: isletH(isl, t.x, t.z), v: isl.v });
  treeCount = trees.length;
  const round = trees.filter((t) => t.type === 'round'), con = trees.filter((t) => t.type === 'conifer');
  // 第 9 段：树做细一点（原作岛上山坡有圆冠的树、细长的深绿针叶树）
  //   圆树：一根树干 + 树冠三团（大的一团 + 两团小的偏在旁边、高低不一，每棵转个角度）；以前只有一个多面球、没有树干
  //   针叶树：一根树干 + 两层圆锥（下面胖、上面瘦），以前一个圆锥
  //   三角面：一棵圆树 80 + 2×20 + 树干 12，全层约多十万面（预算 120 万）
  const leafMat = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5B4330', roughness: 0.95 });
  const rMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), leafMat, round.length);
  const rMesh2 = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), leafMat, round.length * 2);
  const cMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0), leafMat, con.length * 2);
  const tMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.7, 1, 6).translate(0, 0.5, 0), trunkMat, round.length + con.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), cc = new THREE.Color(), e = new THREE.Euler();
  const greens = ['#5E8B48', '#6E9A52', '#557F44', '#789F56'], dark = ['#3E6A49', '#4A7752', '#36603F'], darkR = ['#45703F', '#3B6238', '#517A47'];
  const RT = rng(6197);
  let ti = 0;
  const trunk = (t, x, y, z, w, h) => { tMesh.setMatrixAt(ti, m.compose(p.set(x, y, z), q.identity(), s.set(w, h, w))); labInst(t.v, tMesh, ti, m); ti++; };
  round.forEach((t, i) => {
    const col = cc.set(t.dark ? darkR[i % 3] : greens[i % 4]).clone();
    q.setFromEuler(e.set(0, RT() * 6.28, 0));
    p.set(t.x, t.y + t.s * 0.95, t.z); s.set(t.s, t.s * 0.85, t.s); rMesh.setMatrixAt(i, m.compose(p, q, s)); labInst(t.v, rMesh, i, m); rMesh.setColorAt(i, col);
    for (let k = 0; k < 2; k++) {   // 两团小的：偏在旁边、高低不一
      const a = RT() * 6.28, r = t.s * (0.45 + RT() * 0.25), sc = t.s * (0.5 + RT() * 0.2);
      q.setFromEuler(e.set(RT(), RT() * 6.28, RT()));
      p.set(t.x + Math.cos(a) * r, t.y + t.s * (0.8 + RT() * 0.5), t.z + Math.sin(a) * r); s.set(sc, sc * 0.85, sc);
      rMesh2.setMatrixAt(i * 2 + k, m.compose(p, q, s)); labInst(t.v, rMesh2, i * 2 + k, m); rMesh2.setColorAt(i * 2 + k, cc.copy(col).multiplyScalar(0.9 + RT() * 0.2));
    }
    q.identity(); trunk(t, t.x, t.y - 0.3, t.z, t.s * 0.13, t.s * 0.75);
  });
  con.forEach((t, i) => {
    const col = cc.set(dark[i % 3]).clone();
    q.setFromEuler(e.set(0, RT() * 6.28, 0));
    p.set(t.x, t.y + t.s * 0.35, t.z); s.set(t.s * 0.72, t.s * 2.1, t.s * 0.72); cMesh.setMatrixAt(i * 2, m.compose(p, q, s)); labInst(t.v, cMesh, i * 2, m); cMesh.setColorAt(i * 2, col);
    p.set(t.x, t.y + t.s * 1.5, t.z); s.set(t.s * 0.5, t.s * 1.9, t.s * 0.5); cMesh.setMatrixAt(i * 2 + 1, m.compose(p, q, s)); labInst(t.v, cMesh, i * 2 + 1, m); cMesh.setColorAt(i * 2 + 1, cc.copy(col).multiplyScalar(1.08));
    q.identity(); trunk(t, t.x, t.y - 0.4, t.z, t.s * 0.09, t.s * 0.6);
  });
  for (const im of [rMesh, rMesh2, cMesh, tMesh]) { im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }
}

// ---------- 临湖城墙、塔楼、水门 ----------
const stoneMat = new THREE.MeshStandardMaterial({ color: '#DCD3C2', roughness: 0.85 });
const whiteMat = new THREE.MeshStandardMaterial({ color: '#EEE9DE', roughness: 0.8 });
const slateMat = new THREE.MeshStandardMaterial({ color: '#555D6B', roughness: 0.7, flatShading: true });
function placeSegments(segs, height, thick, ground = islandH) {
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), stoneMat, segs.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  segs.forEach(({ a, b }, i) => {
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ys = [ground(a[0], a[1]), ground(b[0], b[1]), ground(mx, mz)], lo = Math.min(...ys), hi = Math.max(...ys);
    q.setFromEuler(e.set(0, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0));
    im.setMatrixAt(i, m.compose(p.set(mx, Math.min(lo, 0) - 2, mz), q, s.set(len + 0.5, hi - Math.min(lo, 0) + 2 + height, thick)));
  });
  im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im);
}
function placeTowers(list, ground = islandH) {
  const body = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 14).translate(0, 0.5, 0), stoneMat, list.length);
  const cap = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 14).translate(0, 0.5, 0), slateMat, list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  list.forEach((t, i) => {
    const g = Math.max(0, ground(t.x, t.z));
    body.setMatrixAt(i, m.compose(p.set(t.x, g - 3, t.z), q, s.set(t.r, t.h + 3, t.r)));
    cap.setMatrixAt(i, m.compose(p.set(t.x, g + t.h, t.z), q, s.set(t.r * 1.2, t.r * (t.capH || 1.6), t.r * 1.2)));
  });
  for (const im of [body, cap]) { im.castShadow = true; im.computeBoundingSphere(); scene.add(im); }
}
placeSegments(lay.wall, 9, 3.2);
placeTowers([...lay.towers, { x: WG.x - 22, z: WG.z + 2, r: 6.5, h: 24 }, { x: WG.x + 22, z: WG.z + 2, r: 6.5, h: 24 }]);
{ // 城门：主街尽头那道拱门（动画夜景），两边各一座塔，后面是天阶
  const yaw = PHI_A + Math.PI / 2, px = -Math.sin(PHI_A), pz = Math.cos(PHI_A);
  const ug = new THREE.Mesh(archPanel(AV_W + 14, 19, 11, 11, 3.5, 0.9, 9), stoneMat);
  ug.position.set(UG.x, E_GATE - 1, UG.z); ug.rotation.y = -yaw; ug.castShadow = ug.receiveShadow = true; scene.add(ug);
  placeTowers([-1, 1].map((sd) => ({ x: UG.x + px * sd * (AV_W / 2 + 9), z: UG.z + pz * sd * (AV_W / 2 + 9), r: 5.5, h: 24 })));
  // 夜晚（原作夜景：主街尽头的城门洞里透出一大团暖光）：门洞里一团大光晕、门洞地上一圈光；朝主街那面门洞两边各一盏壁灯
  const dx = Math.cos(PHI_A), dz = Math.sin(PHI_A), yb = E_GATE - 1;   // (dx, dz)＝朝山下（主街）那面
  NIGHT.halos.push([UG.x, yb + 7, UG.z, 13, LAMP_WARM]);
  NIGHT.ground.push([UG.x, UG.z, 12, LAMP_WARM]);
  for (const sd of [-1, 1]) {
    const x = UG.x + dx * 4.95 + px * sd * 8.6, z = UG.z + dz * 4.95 + pz * sd * 8.6;
    NIGHT.halos.push([x, yb + 7.5, z, 2.8, LAMP_WARM]);
    NIGHT.pools.push([x - dx * 0.39, yb + 7, z - dz * 0.39, dx, 0, dz, 4, LAMP_WARM]);
  }
}
{ // 水门：一整面带马蹄尖拱门洞的城门楼
  const gate = new THREE.Mesh(archPanel(36, 21, 9, 12, 3.5, 0.9, 14), stoneMat);
  gate.position.set(WG.x, 1.2, WG.z + 2); gate.castShadow = gate.receiveShadow = true; scene.add(gate);
  // 夜晚：朝湖那面门洞两边各一盏壁灯，门洞里一团光（渡船从这里进城）
  for (const sd of [-1, 1]) {
    NIGHT.halos.push([WG.x + sd * 7.2, 10.2, WG.z + 9.45, 3, LAMP_WARM]);
    NIGHT.pools.push([WG.x + sd * 7.2, 9.7, WG.z + 9.06, 0, 0, 1, 4.2, LAMP_WARM]);
  }
  NIGHT.halos.push([WG.x, 8, WG.z + 2, 9, LAMP_WARM]);
}

// ---------- 城堡・尖塔群（主街尽头、半山腰） ----------
{
  const yaw = PHI_A + Math.PI / 2;   // 长边朝着主街
  const ax = Math.cos(PHI_A), az = Math.sin(PHI_A), px = -az, pz = ax;   // 主街方向、横向
  const at = (f, sdx) => [CASTLE.x + ax * f + px * sdx, CASTLE.z + az * f + pz * sdx];
  const Y = CASTLE.y;
  // 平台挡土墙
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(CASTLE.r + 1, CASTLE.r + 5, 46, 72, 1, true), stoneMat);
  drum.position.set(CASTLE.x, Y - 23 + 0.4, CASTLE.z); drum.castShadow = drum.receiveShadow = true; scene.add(drum);
  // 外墙一圈（大门那面开口）
  const segs = [], N = 60;
  for (let k = 0; k < N; k++) {
    const a0 = (k / N) * Math.PI * 2, a1 = ((k + 1) / N) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin((a0 + a1) / 2 - PHI_A), Math.cos((a0 + a1) / 2 - PHI_A))) < 0.13) continue;
    const r = CASTLE.r - 1.5;
    segs.push({ a: [CASTLE.x + Math.cos(a0) * r, CASTLE.z + Math.sin(a0) * r], b: [CASTLE.x + Math.cos(a1) * r, CASTLE.z + Math.sin(a1) * r] });
  }
  placeSegments(segs, 9, 2.6);
  const ring = [0.4, 1.3, 2.2, 3.1, 4.0, 4.9, 5.8].map((da) => ({ x: CASTLE.x + Math.cos(PHI_A + da) * (CASTLE.r - 1.5), z: CASTLE.z + Math.sin(PHI_A + da) * (CASTLE.r - 1.5), r: 4.5, h: 16 }));
  placeTowers(ring);
  // 白色石头：主楼、两翼、大门楼、白塔和四座细尖塔；屋顶和尖顶是石板色
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), cyl = new THREE.CylinderGeometry(1, 1, 1, 20).translate(0, 0.5, 0), cone = new THREE.ConeGeometry(1, 1, 20).translate(0, 0.5, 0);
  const W = [], S = [];
  const blk = (f, sd, w, d, h) => { const [x, z] = at(f, sd); W.push({ geo: box, pos: [x, Y - 2, z], ry: -yaw, scale: [w, h + 2, d] }); S.push({ geo: hipGeo(), pos: [x, Y + h, z], ry: -yaw, scale: [w + 1, Math.min(w, d) * 0.45, d + 1] }); };
  blk(-12, 0, 44, 20, 24);    // 主楼
  blk(2, -24, 14, 26, 18);    // 两翼
  blk(2, 24, 14, 26, 18);
  blk(22, 0, 16, 10, 14);     // 大门楼
  const spire = (f, sd, r, h, capH) => { const [x, z] = at(f, sd); W.push({ geo: cyl, pos: [x, Y - 2, z], scale: [r, h + 2, r] }); S.push({ geo: cone, pos: [x, Y + h, z], scale: [r * 1.25, capH, r * 1.25] }); };
  spire(-14, 0, 7, 62, 24);   // 白塔（中央）
  spire(-26, -16, 3.2, 38, 14); spire(-26, 16, 3.2, 38, 14); spire(0, -14, 3, 32, 12); spire(0, 14, 3, 32, 12);
  const wm = new THREE.Mesh(mergeParts(W), whiteMat), sm = new THREE.Mesh(mergeParts(S), slateMat);
  for (const mm of [wm, sm]) { mm.castShadow = mm.receiveShadow = true; scene.add(mm); }
  // 夜晚：城堡的窗灯（原作夜景：山腰的城堡上星星点点的灯）。城堡没有画窗户，所以用灯晕当亮着的窗（近看远看都在）
  //   主楼、两翼、大门楼的前后两面，每 5 m 一层、每 3.2 m 一扇，三成亮；白塔朝四面各一列窄窗
  const RCw = rng(6302);
  for (const [f, sd, w, d, h] of [[-12, 0, 44, 20, 24], [2, -24, 14, 26, 18], [2, 24, 14, 26, 18], [22, 0, 16, 10, 14]]) {
    for (let y = 4; y < h - 2; y += 5) for (let t = -w / 2 + 2; t <= w / 2 - 2 + 0.01; t += 3.2) for (const side of [-1, 1]) {
      if (RCw() > 0.3) continue;
      const [x, z] = at(f + side * (d / 2 + 0.3), sd + t);
      NIGHT.halos.push([x, Y + y, z, 1.5, '#FFC27A']);
    }
  }
  for (let y = 20; y < 60; y += 7) for (const [ux, uz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    if (RCw() > 0.5) continue;
    const [x, z] = at(-14 + ux * 7.3, uz * 7.3);
    NIGHT.halos.push([x, Y + y, z, 1.4, '#FFC27A']);
  }
}

// ---------- 转移门广场（西边湖上）、等船码头、路灯 ----------
// 广场的零件先按「原点、大门朝北（-z）」摆好，合并以后整块转 -90 度（北 → 东）再搬到 PLAZA
const plazaToWorld = (lx, lz) => [PLAZA.x - lz, PLAZA.z + lx];   // 跟 rotateY(-90°) 一样：本地北（-z）→ 世界东（+x）
{
  const Y = PLAZA.y;
  const plazaStone = new THREE.MeshStandardMaterial({ color: '#CDBFA8', roughness: 0.85 });
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(PLAZA.r, PLAZA.r + 0.8, Y + 6, 96, 1, true), plazaStone);
  drum.position.set(PLAZA.x, (Y - 6) / 2 + 0.01, PLAZA.z); drum.castShadow = drum.receiveShadow = true; scene.add(drum);
  // 地面：一圈圈同心排的石砖（原作：每圈一块块砖错缝排；转移门石台那一圈颜色深、外沿一道深色圆环；最外一圈是大块石板）
  const cv = document.createElement('canvas'); cv.width = cv.height = 2048;
  const x2 = cv.getContext('2d'), C0 = 1024, PPM = 1024 / PLAZA.r;   // PPM＝每米几像素
  const RT = rng(6101);
  x2.fillStyle = '#8F7D66'; x2.fillRect(0, 0, 2048, 2048);           // 先涂砖缝的颜色，砖一块块盖上去
  const tile = (r0, r1, a0, a1, col) => { x2.fillStyle = col; x2.beginPath(); x2.arc(C0, C0, r1 * PPM, a0, a1); x2.arc(C0, C0, r0 * PPM, a1, a0, true); x2.closePath(); x2.fill(); };
  const shade = (base, k) => '#' + new THREE.Color(base).multiplyScalar(k).getHexString();
  const gap = 0.06;   // 砖缝宽（米）
  for (let r = 0.6; r < PLAZA.r - 1.6; r += 0.95) {
    const r1 = Math.min(r + 0.95, PLAZA.r - 1.6), rm = (r + r1) / 2, inner = r < 6;   // 石台那一圈深色（半径 6.3 m，原作约 6 m）
    const n = Math.max(6, Math.round((2 * Math.PI * rm) / 1.3)), off = RT() * 2 * Math.PI, ga = gap / rm;
    for (let k = 0; k < n; k++) {
      const a0 = off + (2 * Math.PI * k) / n, a1 = off + (2 * Math.PI * (k + 1)) / n;
      tile(r + gap / 2, r1 - gap / 2, a0 + ga / 2, a1 - ga / 2, shade(inner ? '#B9A78D' : '#D8CBB3', 0.92 + RT() * 0.14));
    }
  }
  x2.strokeStyle = '#8A7760'; x2.lineWidth = 0.35 * PPM; x2.beginPath(); x2.arc(C0, C0, 6.3 * PPM, 0, Math.PI * 2); x2.stroke();
  {
    const r0 = PLAZA.r - 1.6, n = Math.round((2 * Math.PI * r0) / 2.4), ga = gap / r0;
    for (let k = 0; k < n; k++) { const a0 = (2 * Math.PI * k) / n, a1 = (2 * Math.PI * (k + 1)) / n; tile(r0 + gap / 2, PLAZA.r, a0 + ga / 2, a1 - ga / 2, shade('#CFC1A7', 0.93 + RT() * 0.1)); }
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const top = new THREE.Mesh(new THREE.CircleGeometry(PLAZA.r, 128).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  top.position.set(PLAZA.x, Y + 0.02, PLAZA.z); top.receiveShadow = true; scene.add(top);

  // ======== 2026-12-19 用户「转移们广场先做细」：照原作动画转移门那张 + 设定稿线稿 ========
  // 零件分三种材质合并：带颜色的石头（柱子、底座、尖饰、碑）、砖墙（大门门框、拱廊墙、码头；砖缝按世界坐标画）、深色（碑文、女儿墙小孔）
  const stoneMatP = new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: true, roughness: 0.85 });
  const brickMatP = brickMaterial('#CDBCA2', 1.1, 0.42);
  const TONE = { main: '#CDBFA8', dark: '#B3A288', light: '#DFD5C3', deep: '#9C8A70' };
  const stone = [], brick = [], dark = [];
  const UB = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), UBc = new THREE.BoxGeometry(1, 1, 1);
  const SB = (w, h, d, pos, col = TONE.main, ry = 0) => stone.push({ geo: UB, pos, scale: [w, h, d], col, ry });
  const urnGeo = latheRib([[0, 0], [0.5, 0], [0.55, 0.22], [0.32, 0.42], [0.7, 0.85], [0.78, 1.1], [0.6, 1.42], [0.22, 1.6], [0.3, 1.75], [0.1, 2.1], [0, 2.7]], 16);
  const discG = new THREE.CylinderGeometry(0.42, 0.42, 0.2, 14).rotateX(Math.PI / 2);   // 圆花饰 / 圆章（朝 z）

  // 底座外圈一道线脚
  { const band = new THREE.Mesh(new THREE.CylinderGeometry(PLAZA.r + 0.35, PLAZA.r + 0.35, 0.5, 96, 1, true), plazaStone);
    band.position.set(PLAZA.x, Y - 0.25, PLAZA.z); band.receiveShadow = true; scene.add(band); }

  // ---- 大门（设定稿）：方座 → 竖槽柱身 → 细颈 → 瓜棱柱头 → 喇叭托 → 方托盘；托盘上一块砖砌门框（尖顶马蹄门洞，两边「耳朵」垂到柱头下面），
  //      门框顶上一排圆花饰 + 檐口；两根柱子正上方各一根砖砌方墩，顶上瓶形尖饰
  const gz = -PLAZA.r + 4, GX = 9.4, GD = 2.6;
  const fluteGeo = latheRib([[1.36, 0], [1.3, 7], [1.12, 14.8]], 60, 20, 0.07, true);
  const neckGeo = latheRib([[1.12, 0], [1.26, 0.15], [1.26, 0.35], [1.05, 0.5], [1.18, 0.65], [1.18, 0.8]], 32);
  const melonGeo = latheRib([[1.05, 0], [1.6, 0.5], [2.2, 1.4], [2.35, 2.0], [2.0, 2.9], [1.45, 3.4]], 64, 16, 0.09, false);
  const bellGeo = latheRib([[1.4, 0], [1.75, 0.35], [2.75, 0.8]], 32);
  for (const sx of [-GX, GX]) {
    SB(3.9, 1.2, 3.9, [sx, Y, gz], TONE.dark);            // 方座（两层 + 一道线脚）
    SB(3.4, 2.4, 3.4, [sx, Y + 1.2, gz]);
    SB(3.7, 0.3, 3.7, [sx, Y + 3.6, gz], TONE.light);
    stone.push({ geo: fluteGeo, pos: [sx, Y + 3.9, gz], col: TONE.main });     // 竖槽柱身 3.9 → 18.7
    stone.push({ geo: neckGeo, pos: [sx, Y + 18.7, gz], col: TONE.light });    // 细颈 → 19.5
    stone.push({ geo: melonGeo, pos: [sx, Y + 19.5, gz], col: TONE.main });    // 瓜棱柱头 → 22.9
    stone.push({ geo: bellGeo, pos: [sx, Y + 22.9, gz], col: TONE.light });    // 喇叭托 → 23.7
    SB(6.2, 0.9, 6.2, [sx, Y + 23.7, gz]);                 // 方托盘 → 24.6
    brick.push({ geo: UB, pos: [sx, Y + 24.6, gz], scale: [1.9, 8.2, GD + 0.2] });   // 方墩 → 32.8（冒出门框顶约 1.8 m，照设定稿）
    SB(2.4, 0.45, GD + 0.6, [sx, Y + 32.8, gz], TONE.light);
    stone.push({ geo: urnGeo, pos: [sx, Y + 33.25, gz], col: TONE.light });    // 瓶形尖饰
  }
  {
    const yA = Y + 24.6, yTop = Y + 31.0, yE = Y + 15.6, xe = GX - 1.3, ho = 4.9;
    const hs = horseshoePts(ho, Y + 16.2, 6.4, 1.4, 18);   // 最宽 12.8 m，尖顶约离地 28.5 m（e＝1.4：设定稿的门洞顶是明显的尖）
    brick.push({ geo: gateFrameGeo(2 * GX, yA, yTop, xe, yE, ho, hs, GD), pos: [0, 0, gz] });
    SB(2 * GX + 0.6, 0.3, GD + 0.5, [0, yTop - 1.6, gz], TONE.light);           // 圆花饰下面一道线脚
    for (let k = 0; k < 19; k++) {                                              // 一排圆花饰（前后两面）
      const x = -GX + 1.5 + ((2 * GX - 3) * k) / 18;
      for (const sz of [-1, 1]) stone.push({ geo: discG, pos: [x, yTop - 0.72, gz + sz * (GD / 2 + 0.06)], col: TONE.light });
    }
    SB(2 * GX + 1.2, 0.5, GD + 0.9, [0, yTop, gz]);                             // 檐口
  }

  // ---- 两边弧形拱廊（原作动画转移门那张 + 设定稿）：横纹方座 → 上细下粗的方柱 → 柱头；柱子上面一面砖墙，开钥匙孔形（圆顶马蹄）门洞；
  //      墙顶：一排小托架 → 檐口 → 带一排小方孔的女儿墙 → 压顶；每根柱子正上方一根砖砌方墩冒出女儿墙，顶上瓶形尖饰；柱子之间靠里摆蘑菇形系船柱
  const ra = PLAZA.r - 1.4, WD = 1.6, yW0 = Y + 9.0, yW1 = Y + 15.0, archLamps = [];   // archLamps：拱洞里吊的灯（广场本地坐标）
  const taperGeo = squareTaper(0.46, 0.86);
  const bollardGeo = latheRib([[0, 0], [0.32, 0], [0.3, 0.12], [0.22, 0.2], [0.2, 0.6], [0.3, 0.68], [0.4, 0.74], [0.4, 0.84], [0.25, 0.92], [0, 0.95]], 12);
  // 两边各从离大门 21° 的地方开始（第一根柱子离门柱约 4.6 m）：原作两张、设定稿都是紧挨着门柱开始（以前从 36° 开始，空了 14 m）
  for (const [a0, a1] of [[-1.2, 0.75], [Math.PI - 0.75, Math.PI + 1.2]]) {
    const n = Math.round(((a1 - a0) * ra) / 8.5);
    const P = (k) => { const a = a0 + ((a1 - a0) * k) / n; return [Math.cos(a) * ra, Math.sin(a) * ra, a]; };
    for (let k = 0; k <= n; k++) {
      const [x, z, a] = P(k), ry = -(a + Math.PI / 2);   // 方柱的面朝着广场中心
      let y = Y;
      for (const [w, h, col] of [[2.3, 0.5, TONE.dark], [1.95, 0.3, TONE.main], [2.1, 0.22, TONE.light], [1.75, 0.5, TONE.main], [1.95, 0.2, TONE.light]]) { SB(w, h, w, [x, y, z], col, ry); y += h; }
      stone.push({ geo: taperGeo, pos: [x, y, z], scale: [1, yW0 - 0.75 - y, 1], ry, col: TONE.main });
      SB(1.5, 0.35, 1.5, [x, yW0 - 0.75, z], TONE.light, ry); SB(1.85, 0.4, 1.85, [x, yW0 - 0.4, z], TONE.main, ry);   // 柱头
      brick.push({ geo: UB, pos: [x, yW0, z], scale: [1.5, Y + 17.9 - yW0, WD + 0.3], ry });                        // 方墩（砖）
      SB(1.85, 0.3, WD + 0.65, [x, Y + 17.9, z], TONE.light, ry);
      stone.push({ geo: urnGeo, pos: [x, Y + 18.2, z], scale: [0.62, 0.62, 0.62], col: TONE.light });
      if (k === n) continue;
      const [xb, zb] = P(k + 1), L = Math.hypot(xb - x, zb - z), mx = (x + xb) / 2, mz = (z + zb) / 2, ryw = -Math.atan2(zb - z, xb - x);
      const hoA = (L - 3.0) / 2, hsA = horseshoePts(hoA, yW0 + 0.7, hoA * 1.16, 0, 12);
      brick.push({ geo: arcadePanelGeo(L - 1.2, yW0, yW1, hoA, hsA, WD), pos: [mx, 0, mz], ry: ryw });
      // 夜晚：每个拱洞顶上吊一盏灯（铁链 1.6 m，白天看是一盏不亮的灯）
      dark.push({ geo: UBc, pos: [mx, hsA.apex - 0.8, mz], scale: [0.05, 1.6, 0.05] });
      archLamps.push([mx, hsA.apex - 2.0, mz]);
      const tx = (xb - x) / L, tz = (zb - z) / L, nx = -tz, nz = tx;
      const nC = Math.max(3, Math.round((L - 1.6) / 0.75));
      for (let c = 0; c < nC; c++) {
        const f = (c + 0.5) / nC - 0.5, cx = mx + tx * f * (L - 1.6), cz = mz + tz * f * (L - 1.6);
        for (const sd of [-1, 1]) {
          SB(0.32, 0.38, 0.3, [cx + nx * sd * (WD / 2 + 0.12), yW1 - 0.38, cz + nz * sd * (WD / 2 + 0.12)], TONE.light, ryw);   // 小托架
        }
      }
      // 墙顶（设定稿）：檐口 → 一圈圆花饰的矮墙 → 镂空小栏杆（原作里那排「小方孔」就是栏杆柱子之间的空隙）→ 扶手，每段中间一个小圆顶
      SB(L, 0.4, WD + 0.6, [mx, yW1, mz], TONE.main, ryw);                                       // 檐口 15.0 → 15.4
      brick.push({ geo: UB, pos: [mx, yW1 + 0.4, mz], scale: [L, 0.9, WD - 0.1], ry: ryw });     // 圆花饰那一圈矮墙 → 16.3
      const nR = Math.max(4, Math.round((L - 1.4) / 0.62));
      for (let c = 0; c < nR; c++) {
        const f = (c + 0.5) / nR - 0.5, cx = mx + tx * f * (L - 1.4), cz = mz + tz * f * (L - 1.4);
        for (const sd of [-1, 1]) stone.push({ geo: discG, pos: [cx + nx * sd * ((WD - 0.1) / 2 + 0.03), yW1 + 0.85, cz + nz * sd * ((WD - 0.1) / 2 + 0.03)], scale: [0.5, 0.5, 0.5], ry: ryw, col: TONE.light });
      }
      SB(L, 0.16, WD + 0.1, [mx, yW1 + 1.3, mz], TONE.light, ryw);                              // 栏杆底座 → 16.46
      const nP = Math.max(5, Math.round((L - 1.2) / 0.55));
      for (let c = 0; c <= nP; c++) {                                                           // 栏杆柱子（薄片，横穿墙厚）
        const f = c / nP - 0.5;
        SB(0.16, 0.55, WD - 0.3, [mx + tx * f * (L - 1.2), yW1 + 1.46, mz + tz * f * (L - 1.2)], TONE.main, ryw);
      }
      SB(L, 0.13, WD - 0.2, [mx, yW1 + 2.01, mz], TONE.light, ryw);                             // 扶手 → 17.14
      stone.push({ geo: urnGeo, pos: [mx, yW1 + 2.14, mz], scale: [0.3, 0.3, 0.3], col: TONE.light });   // 小圆顶
      const br = (ra - 2.4) / ra;
      stone.push({ geo: bollardGeo, pos: [mx * br, Y, mz * br], col: TONE.dark });               // 系船柱
    }
  }
  // 广场背面（离码头那半边、拱廊没盖到的地方）也摆一排系船柱
  for (let k = 0; k < 14; k++) { const a = Math.PI * (0.1 + 0.8 * (k / 13)); stone.push({ geo: bollardGeo, pos: [Math.cos(a) * (PLAZA.r - 1), Y, Math.sin(a) * (PLAZA.r - 1)], col: TONE.dark }); }

  // ---- 转移门石台（原作动画 + 设定稿）：两级台阶的底座；顶面斜的碑（刻着碑文，面朝西边＝站在广场里朝大门看的那面），
  //      碑后两角小方柱带尖饰、中间一道矮栏；左右各两根方尖碑（方座正面一个圆章 → 三层台阶 → 碑身 → 小尖顶）；台面上两个卷草花纹
  const iMon = stone.length;   // 石台从这里开始（最后整个缩成一半）
  SB(13.2, 0.42, 10.6, [0, Y, 0], TONE.dark);
  SB(11.6, 0.42, 9.0, [0, Y + 0.42, 0]);
  SB(10.4, 0.14, 7.8, [0, Y + 0.84, 0], TONE.light);
  const yD = Y + 0.98;
  {
    const tab = new THREE.Shape();   // 碑的侧面（x＝朝西的前后方向，y＝高）
    tab.moveTo(-1.8, 0); tab.lineTo(1.9, 0); tab.lineTo(1.9, 0.55); tab.lineTo(-0.2, 3.25); tab.lineTo(-1.8, 3.25); tab.closePath();
    const tabGeo = new THREE.ExtrudeGeometry(tab, { depth: 6.6, bevelEnabled: false }).translate(0, 0, -3.3).rotateY(-Math.PI / 2);
    stone.push({ geo: tabGeo, pos: [0, yD, 0], col: TONE.light });
    // 碑文：斜面上四行淡淡刻上去的小字（一条条细长块，贴着斜面，颜色只比碑深一点；原作不是黑字）
    const sl = Math.hypot(2.1, 2.7), rxS = Math.atan2(-2.1, 2.7), nY = 2.1 / sl, nZ = 2.7 / sl;
    [[0.3, 5.0], [0.46, 4.1], [0.6, 3.1], [0.76, 4.4]].forEach(([t, w]) => {
      stone.push({ geo: UBc, pos: [0, yD + 0.55 + 2.7 * t + nY * 0.02, 1.9 - 2.1 * t + nZ * 0.02], scale: [w, 0.08, 0.04], rx: rxS, col: TONE.deep });
    });
    stone.push({ geo: UBc, pos: [0, yD + 0.55 + 2.7 * 0.92 + nY * 0.02, 1.9 - 2.1 * 0.92 + nZ * 0.02], scale: [5.6, 0.05, 0.04], rx: rxS, col: TONE.deep });   // 上边一道细线
    for (const sx of [-3.05, 3.05]) {
      SB(0.5, 3.6, 0.5, [sx, yD, -1.55], TONE.main); SB(0.72, 0.22, 0.72, [sx, yD + 3.6, -1.55], TONE.light);
      stone.push({ geo: urnGeo, pos: [sx, yD + 3.82, -1.55], scale: [0.42, 0.42, 0.42], col: TONE.light });
    }
    SB(5.6, 0.35, 0.3, [0, yD + 3.25, -1.55], TONE.main);   // 碑后一道矮栏
    // 卷草花纹（台面前两角，深色细线圈）
    const curl = new THREE.TorusGeometry(0.5, 0.05, 5, 18, Math.PI * 1.6).rotateX(-Math.PI / 2);
    for (const sx of [-1, 1]) {
      stone.push({ geo: curl, pos: [sx * 3.6, yD + 0.01, 2.6], ry: sx > 0 ? 0.6 : -2.2, col: TONE.deep });
      stone.push({ geo: curl, pos: [sx * 4.2, yD + 0.01, 3.1], scale: [0.55, 1, 0.55], ry: sx > 0 ? 2.4 : 0.4, col: TONE.deep });
    }
    const obShaft = squareTaper(0.21, 0.43), obTip = new THREE.CylinderGeometry(0, 0.21, 0.55, 4).rotateY(Math.PI / 4).translate(0, 0.275, 0);
    const obel = (x, z, s) => {
      SB(1.5 * s, 1.5 * s, 1.5 * s, [x, Y, z], TONE.main);
      stone.push({ geo: discG, pos: [x, Y + 0.78 * s, z + 0.76 * s], scale: [0.95 * s, 0.95 * s, 0.4], col: TONE.dark });   // 正面圆章
      let y = Y + 1.5 * s;
      for (const [w, h] of [[1.3, 0.28], [1.12, 0.28], [0.95, 0.3]]) { SB(w * s, h * s, w * s, [x, y, z], TONE.light); y += h * s; }
      stone.push({ geo: obShaft, pos: [x, y, z], scale: [s, 3.7 * s, s], col: TONE.main });
      stone.push({ geo: obTip, pos: [x, y + 3.7 * s, z], scale: [s, s, s], col: TONE.light });
    };
    obel(-5.7, 4.0, 1.0); obel(5.7, 4.0, 1.0); obel(-4.6, 1.2, 0.92); obel(4.6, 1.2, 0.92);
  }
  // 石台整个缩成一半（2026-12-19 用户「转送这边也跟原著不一样」）：原作广场那张，石台右边两个人跟石台差不多远，
  //   拿人的身高当尺子量，碑约 3 m 宽、2 m 高，方尖碑约 3 m 高——以前做的（碑 6.6 m 宽、方尖碑 6.6 m 高）是原作的两倍大
  const MS = 0.5;
  for (let i = iMon; i < stone.length; i++) {
    const e = stone[i];
    e.pos = [e.pos[0] * MS, Y + (e.pos[1] - Y) * MS, e.pos[2] * MS];
    e.scale = (e.scale || [1, 1, 1]).map((v) => v * MS);
  }

  // ---- 广场上的人（看大小用；原作转移门那张石台右边有两个人、设定稿里也画了几个）：身高约 1.7 m 的简单小人
  {
    const headG = new THREE.SphereGeometry(0.12, 10, 8), torsoG = new THREE.CylinderGeometry(0.16, 0.2, 0.62, 10);
    const person = (x, z, yaw, cloth, low, y0 = Y) => {
      const c = Math.cos(yaw), sn = Math.sin(yaw), at = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];   // 本地 → 广场坐标（跟 ry＝yaw 一样）
      for (const sx of [-0.1, 0.1]) { const [px, pz] = at(sx, 0); stone.push({ geo: UBc, pos: [px, y0 + 0.41, pz], scale: [0.13, 0.82, 0.16], ry: yaw, col: low }); }   // 两条腿
      stone.push({ geo: torsoG, pos: [x, y0 + 1.13, z], col: cloth });                                                                                           // 身体
      for (const sx of [-0.25, 0.25]) { const [px, pz] = at(sx, 0); stone.push({ geo: UBc, pos: [px, y0 + 1.1, pz], scale: [0.09, 0.58, 0.11], ry: yaw, col: cloth }); }   // 两只手
      stone.push({ geo: headG, pos: [x, y0 + 1.58, z], col: '#E2BE9C' });                                                                                       // 头
    };
    for (const [x, z, yaw, cl, lo] of [
      [8.7, 3.5, -0.4, '#23252D', '#1C1D22'], [10.6, 5.2, 2.7, '#EDE7DC', '#E4DDD0'],   // 石台右边两个人（原作）
      [-14, 9, 1.1, '#6B4A38', '#3A3030'], [-15.6, 8.1, -2.0, '#4F5F52', '#383C36'],
      [6.5, 19, 2.9, '#3E5466', '#2E3238'], [-5, 23, 0.5, '#7A2E2E', '#3A2A2A'],
      [-22, -14, 1.9, '#8A7A5A', '#4A4038'], [24, -17, -1.3, '#5A5A6E', '#33343C'],
    ]) person(x, z, yaw, cl, lo);
    for (const [x, z, yaw, cl] of [[-6.6, -61, 0, '#4A3E58'], [-5.3, -62.2, 2.9, '#B89A6A'], [3.2, -72, 1.4, '#2F4A48']]) person(x, z, yaw, cl, '#2A2A2E', PIER.y);   // 码头上等船的人
  }

  // ---- 等船码头：大拱门往前（本地 -z）伸出去 PIER.len 米，宽 PIER.w；两边一道矮石沿（码头面铺砖）
  brick.push({ geo: UBc, pos: [0, (PIER.y - 1.5) / 2, -PLAZA.r + 2 - PIER.len / 2], scale: [PIER.w, PIER.y + 1.5, PIER.len] });
  for (const sx of [-1, 1]) SB(0.6, 0.7, PIER.len, [sx * (PIER.w / 2 - 0.3), PIER.y, -PLAZA.r + 2 - PIER.len / 2], TONE.light);

  for (const [g, mat] of [[mergeColored(stone), stoneMatP], [mergeParts(brick), brickMatP], [mergeParts(dark), slateMat]]) {
    g.rotateY(-Math.PI / 2);
    const mm = new THREE.Mesh(g, mat); mm.position.set(PLAZA.x, 0, PLAZA.z); mm.castShadow = mm.receiveShadow = true; scene.add(mm);
  }
  // 路灯：码头左手边（朝东看＝北侧）4 盏等船灯，排在码头后半段（照原作）
  const lamps = [];
  for (let k = 0; k < 4; k++) { const [x, z] = plazaToWorld(-(PIER.w / 2 - 1), -PLAZA.r + 2 - 18 - k * 9.5); lamps.push([x, PIER.y, z]); }
  // 主街：动画夜景里的灯是挂在楼面上的壁灯——每栋主街楼正面中间一盏，离地约 4.6 米（横街缺口那里就没有）
  const wallLamps = [];
  const ax = -Math.cos(PHI_A), az = -Math.sin(PHI_A);
  for (const h of lay.houses) {
    if (h.kind !== 'avenue') continue;
    const s = (h.x - WG.x) * ax + (h.z - WG.z) * az, fx = WG.x + ax * s - h.x, fz = WG.z + az * s - h.z, fl = Math.hypot(fx, fz);
    // 挂在离墙中间最近的「两扇窗之间」（跟 facadeMaterial 一样排开间；以前挂在墙正中间，常常挡在窗户前面）
    const bays = Math.max(1, Math.floor((h.w - 1) / 2.7)), bw = (h.w - 1) / bays, kb = Math.min(bays, Math.max(0, Math.round((h.w / 2 - 0.5) / bw)));
    const ub = bays > 1 ? -h.w / 2 + 0.5 + kb * bw : 0, tx = Math.cos(h.yaw), tz = Math.sin(h.yaw);   // 沿墙方向＝房子本地 x
    const x = h.x + (fx / fl) * (h.d / 2 + 0.45) + tx * ub, z = h.z + (fz / fl) * (h.d / 2 + 0.45) + tz * ub;
    const hf = houseFloors(h);
    wallLamps.push([x, h.base + hf.g0 + hf.FH + 0.9, z, fx / fl, fz / fl]);   // 二楼地板上面 0.9 m（跟着一楼地板走；以前是离地 4.6 m）   // 最后两个＝从墙朝街的方向
  }
  const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 7, 6).translate(0, 3.5, 0), slateMat, lamps.length);
  const lanternMat = new THREE.MeshStandardMaterial({ color: '#C98A4A', emissive: '#FFA348', emissiveIntensity: 1.1 });   // 暖黄（以前太亮，被冲成白色）
  NIGHT.glowMats.push([lanternMat, 1.1, 1.2]);   // 夜里 2.4 会被冲成白色的菱形
  const lantern = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.55), lanternMat, lamps.length + wallLamps.length + archLamps.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const spear = new THREE.Vector3(0.7, 1.9, 0.7);   // 码头灯头：细长的枪尖（原作）
  lamps.forEach(([x, y, z], i) => { post.setMatrixAt(i, m.compose(p.set(x, y, z), q, one)); lantern.setMatrixAt(i, m.compose(p.set(x, y + 7.8, z), q, spear)); });
  const wl = new THREE.Vector3(0.3, 0.45, 0.3);   // 壁灯灯罩：小一点、长一点（以前 1.1 m 的菱形飘在半空）
  wallLamps.forEach(([x, y, z], i) => lantern.setMatrixAt(lamps.length + i, m.compose(p.set(x, y, z), q, wl)));
  const al = new THREE.Vector3(0.5, 0.75, 0.5);   // 拱洞吊灯
  archLamps.forEach(([lx, y, lz], i) => { const [x, z] = plazaToWorld(lx, lz); lantern.setMatrixAt(lamps.length + wallLamps.length + i, m.compose(p.set(x, y, z), q, al)); });

  // ---- 夜晚的假灯光：记下每盏灯的灯晕、地上 / 墙上的光圈（在「夜晚的灯光」那段一起画）
  for (const [x, y, z] of lamps) { NIGHT.halos.push([x, y + 7.8, z, 4.2, LAMP_WARM]); NIGHT.pools.push([x, y + 0.1, z, 0, 1, 0, 7, LAMP_WARM]); }
  for (const [x, y, z, nx, nz] of wallLamps) {
    NIGHT.halos.push([x, y, z, 3.4, LAMP_WARM]);
    NIGHT.pools.push([x - nx * 0.39, y - 0.8, z - nz * 0.39, nx, 0, nz, 4.4, LAMP_WARM]);   // 灯后面墙上一圈亮（离墙 6 cm）
    NIGHT.ground.push([x + nx * 3.0, z + nz * 3.0, 7.5, LAMP_WARM]);                   // 灯前面地上一圈亮，照到路中间（原作整条路都是暖黄的）
  }
  for (const [lx, y, lz] of archLamps) {
    const [x, z] = plazaToWorld(lx, lz), [fx, fz] = plazaToWorld(lx * 0.94, lz * 0.94);
    NIGHT.halos.push([x, y, z, 3.6, LAMP_WARM]);
    NIGHT.pools.push([fx, Y + 0.1, fz, 0, 1, 0, 6, LAMP_WARM]);
  }
  // 转移门（原作：转移门启动时发蓝白色的光）：四根方尖碑尖上各一团淡青色的光、石台外面那道深色圆环发亮
  for (const [lx, lz, s] of [[-5.7, 4.0, 1.0], [5.7, 4.0, 1.0], [-4.6, 1.2, 0.92], [4.6, 1.2, 0.92]]) {
    const [x, z] = plazaToWorld(lx * MS, lz * MS);
    NIGHT.halos.push([x, Y + 6.61 * s * MS + 0.1, z, 2.2, GATE_CYAN]);
  }
  NIGHT.ring = [PLAZA.x, Y + 0.12, PLAZA.z, 7.2];
  // 壁灯的铁架：从墙伸出来一根横杆（灯挂在下面）+ 灯上一顶小帽
  const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), slateMat, wallLamps.length * 2), qa = new THREE.Quaternion(), UPV = new THREE.Vector3(0, 1, 0);
  wallLamps.forEach(([x, y, z, nx, nz], i) => {
    qa.setFromAxisAngle(UPV, Math.atan2(-nz, nx));   // 盒子的 x 轴朝着街
    arm.setMatrixAt(i * 2, m.compose(p.set(x - nx * 0.25, y + 0.62, z - nz * 0.25), qa, new THREE.Vector3(0.6, 0.07, 0.07)));
    arm.setMatrixAt(i * 2 + 1, m.compose(p.set(x, y + 0.45, z), qa, new THREE.Vector3(0.34, 0.12, 0.34)));
  });
  arm.computeBoundingSphere(); scene.add(arm);
  for (const im of [post, lantern]) { im.computeBoundingSphere(); scene.add(im); }
}

// ---------- 迷宫区：第二大的山岛上，一根顶到天花板的大柱子 ----------
// 柱身材质（2026-12-19 用户「现在迷宫区做细」）：照原作，柱身是一层层砌上去的大石块——
//   ① 石块：一圈整数块（接缝对得齐），上下层错半块，每块深浅不同；离远了石缝自动变淡（fwidth），只剩深浅
//   ② 大横纹：每 band 米一道深色细缝、每段深浅不同（原作远远看得到柱身一道道横纹）
//   ③ 雨水痕：一列列竖的淡暗纹  ④ 箭孔：少数石块中间一道深色竖缝
//   ⑤ 柱脚往上一截长青苔（手游 SAOIF 迷宫区入口那片是长青苔的岩场）
//   石块大小跟着柱子高度走（两套天花板各自看起来一样）：大横纹＝柱高 / 28，一层石块＝大横纹 / 4，石块宽＝两层高
function pillarMaterial(P) {
  const Hv = P.ceil - P.ground, band = Hv / 28, course = band / 4, N = Math.round((2 * Math.PI * P.r) / (2 * course));
  const m = new THREE.MeshStandardMaterial({ color: '#A89482', roughness: 0.92 });
  m.customProgramCacheKey = () => 'pillar-' + P.v;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPC = { value: new THREE.Vector2(P.x, P.z) };
    sh.uniforms.uPG = { value: new THREE.Vector3(P.ground, Hv, Math.max(18, Hv * 0.05)) };   // 地面高、柱高、青苔长到多高
    sh.uniforms.uPB = { value: new THREE.Vector3(N, course, band) };
    sh.uniforms.uMoss = { value: new THREE.Color('#5F6A3C') };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPW;\nuniform vec2 uPC;\nuniform vec3 uPG;\nuniform vec3 uPB;\nuniform vec3 uMoss;\nfloat pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        '{',
        '  vec2 d = vPW.xz - uPC;',
        '  float h = vPW.y - uPG.x, row = floor(h / uPB.y);',
        '  float ua = atan(d.y, d.x) / 6.2831853 * uPB.x, ub = atan(-d.y, -d.x) / 6.2831853 * uPB.x;   // ub：接缝换到另一边，只拿来算 fwidth（不然接缝那一列算出来特别大）',
        '  float uu = ua + 0.5 * mod(row, 2.0), vv = h / uPB.y;',
        '  vec2 f = fract(vec2(uu, vv)), w = vec2(min(fwidth(ua), fwidth(ub)), fwidth(vv));',
        '  float lu = 1.0 - smoothstep(0.03, 0.03 + w.x * 1.5, min(f.x, 1.0 - f.x));',
        '  float lv = 1.0 - smoothstep(0.06, 0.06 + w.y * 1.5, min(f.y, 1.0 - f.y));',
        '  float fade = 1.0 - smoothstep(0.06, 0.16, max(w.x, w.y));   // 一层石块不到约 10 个像素高就淡掉（原作远看柱身是光滑的、只有大横纹）',
        '  float cell = pHash(vec2(mod(floor(uu), uPB.x), row));',
        '  float bv = h / uPB.z, bf = fract(bv), bw = fwidth(bv);',
        '  float band = 1.0 - smoothstep(0.03, 0.03 + bw * 1.5, min(bf, 1.0 - bf));',
        '  float bt = 0.94 + 0.12 * pHash(vec2(floor(bv), 3.0));',
        '  float st = 1.0 - 0.07 * smoothstep(0.55, 1.0, pHash(vec2(mod(floor(ua * 0.5), uPB.x), 11.0))) * (1.0 - bf);',
        '  float slit = step(cell, 0.06) * step(1.5, row) * (1.0 - step(0.5, abs(mod(row, 6.0) - 3.0))) *   // 箭孔只在每 6 层的第 3 层（排成一排排）\n' + '       (1.0 - step(0.1, abs(f.x - 0.5))) * (1.0 - step(0.32, abs(f.y - 0.5)));',
        '  float moss = (1.0 - smoothstep(0.0, uPG.z, h)) * (0.45 + 0.55 * pHash(vec2(floor(uu * 3.0), floor(vv * 3.0))));',
        '  vec3 col = diffuseColor.rgb * mix(1.0, 0.88 + 0.24 * cell, fade) * bt * st;',
        '  col *= mix(1.0, 0.7, max(lu, lv) * fade);',
        '  col *= mix(1.0, 0.78, band);',
        '  col = mix(col, uMoss, moss * 0.6);',
        '  col *= mix(1.0, 0.22, slit * fade);',
        '  diffuseColor.rgb = col;',
        '}',
      ].join('\n'));
  };
  return m;
}

// 迷宫区的石板路（两套天花板各一条，算一次记下来）：从整队平台外沿朝城那边下山到岸边，轻轻弯一下。
//   pts＝路中线上每一级的点 [x, z, 地面高]；shore＝到岸边那一点（码头从这里伸出去）；树和大石头都避开它
// （记在函数自己身上，不用 const：种树那段在文件里比这里靠前就会先叫到它）
function labPath(v) {
  const memo = labPath.memo || (labPath.memo = {});
  if (memo[v]) return memo[v];
  const P = PILLARS[v], isl = islets.find((i) => i.id === 'labyrinth' && i.v === v);
  const a = Math.atan2(IC.z - P.z, IC.x - P.x), ca = Math.cos(a), sa = Math.sin(a), rb = pillarR(P.ground, a, P);
  const at = (r, t) => [P.x + ca * r - sa * t, P.z + sa * r + ca * t];   // r＝离柱子中心多远（朝城那边），t＝横着偏多少
  const off = (s) => 16 * Math.sin(s / 60) * Math.min(1, s / 40);       // 路横着弯多少（s＝从平台外沿走了多远）
  const pts = [];
  let shore = null;
  for (let s = 0; s < 1200; s += 0.5) {
    const [x, z] = at(rb + 34 + s, off(s)), h = isletH(isl, x, z);
    if (h < 0.7) { shore = [x, z]; break; }
    pts.push([x, z, h]);
  }
  const last = pts[pts.length - 1], dx = shore ? shore[0] - last[0] : ca, dz = shore ? shore[1] - last[1] : sa, dl = Math.hypot(dx, dz) || 1;
  return (memo[v] = { P, isl, a, ca, sa, rb, at, pts, shore, dir: [dx / dl, dz / dl] });
}
// 点 (x, z) 离迷宫区的路（含码头）近不近
function labNear(v, x, z, dist) {
  const L = labPath(v);
  for (let i = 0; i < L.pts.length; i += 4) if (Math.hypot(x - L.pts[i][0], z - L.pts[i][1]) < dist) return true;
  if (L.shore) for (let s = 0; s <= 32; s += 4) if (Math.hypot(x - L.shore[0] - L.dir[0] * s, z - L.shore[1] - L.dir[1] * s) < dist) return true;
  return false;
}
// 柱脚的东西（两套天花板各一份，切视角时换）：迷宫区入口门楼 + 台阶 + 两盏火盆、石板路 + 路边矮石 + 路灯、码头、岛上的大石头
//   门楼用比城里深的石头（迷宫区跟城不是同一种石头）；门洞是尖拱，里面黑的
const labStoneMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: true, roughness: 0.92 });
const labLampMat = new THREE.MeshStandardMaterial({ color: '#FFE2A8', emissive: '#FFC870', emissiveIntensity: 1.6 });
NIGHT.glowMats.push([labLampMat, 1.6, 1.8]);
function buildLabBase(v) {
  const L = labPath(v), { P, isl, a, rb, at } = L, G = P.ground, parts = [], heads = [];
  const UBx = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), ry = -(a + Math.PI / 2);   // ry：宽边沿着柱脚一圈、深度朝着柱子（跟整队平台一样）
  const box = (w, h, d, [x, z], y, col, r = ry) => parts.push({ geo: UBx, pos: [x, y, z], scale: [w, h, d], ry: r, col });
  const DS = '#7A6A5C', DL = '#95846F', DD = '#5E5248', DOOR = '#15110E', PATH = '#A39684', CURB = '#8A7D6C';
  const NL = NIGHT.lab[v];   // 夜晚的灯晕、光圈（这一套的）
  const lampAt = ([x, z], y, hgt = 4.2, poolDy = 0.36) => {   // poolDy：地面比 y 高多少（路灯立在路边、比路面低 0.25 m；码头灯就立在码头面上）
    parts.push({ geo: UBx, pos: [x, y, z], scale: [0.35, hgt, 0.35], col: DD }); heads.push([x, y + hgt + 0.45, z]);
    NL.halos.push([x, y + hgt + 0.45, z, 2.6, LAMP_WARM]); NL.pools.push([x, y + poolDy, z, 0, 1, 0, 5.5, LAMP_WARM]);
  };
  // 门楼：背后埋进柱脚喇叭口里（喇叭口在柱脚附近很陡，往里 18 m 就有 30 m 高），正面贴着整队平台的里边
  const r0 = rb - 18, r1 = rb + 10, W = 26, HG = 24, Y0 = G + 1.2;   // Y0＝整队平台顶面
  box(W, HG + 2, r1 - r0, at((r0 + r1) / 2, 0), G - 2, DS);
  box(W + 1.6, 1.4, r1 - r0 + 1.6, at((r0 + r1) / 2, 0), G + HG - 0.2, DL);                            // 檐口
  for (let k = 0; k < 7; k++) box(2, 1.6, 2, at(r1 - 0.2, -W / 2 + 1.6 + k * ((W - 3.2) / 6)), G + HG + 1.2, DS);   // 城垛
  const cap = new THREE.ConeGeometry(2.6, 3.4, 4).rotateY(Math.PI / 4).translate(0, 1.7, 0);
  for (const sd of [-1, 1]) {                                                                          // 两边扶壁小塔
    const [cx, cz] = at(r1 + 0.4, sd * (W / 2 - 1.4));
    box(3.4, HG + 5, 3.4, [cx, cz], G - 2, DD);
    parts.push({ geo: cap, pos: [cx, G + HG + 3, cz], ry, col: DL });
  }
  const arch = (w, hs, ha) => {   // 尖拱（下面直、上面两段弧收成尖）
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, hs);
    s.quadraticCurveTo(-w / 2, hs + (ha - hs) * 0.8, 0, ha); s.quadraticCurveTo(w / 2, hs + (ha - hs) * 0.8, w / 2, hs); s.lineTo(w / 2, 0); s.closePath(); return s;
  };
  const fr = arch(13, 12, 19.5); fr.holes.push(arch(9.4, 11, 16.6));
  {
    const [x, z] = at(r1 + 1.2, 0), [xd, zd] = at(r1 + 0.35, 0);
    parts.push({ geo: new THREE.ExtrudeGeometry(fr, { depth: 1.2, bevelEnabled: false, curveSegments: 10 }), pos: [x, Y0 + 1.2, z], ry, col: DL });      // 门框（往柱子那边挤 1.2 m）
    parts.push({ geo: new THREE.ExtrudeGeometry(arch(9.4, 11, 16.6), { depth: 0.3, bevelEnabled: false, curveSegments: 10 }), pos: [xd, Y0 + 1.2, zd], ry, col: DOOR });   // 门洞里黑的
  }
  for (let k = 0; k < 3; k++) box(15 - k * 1.2, 0.4, 3.6 - k * 1.2, at(r1 + (3.6 - k * 1.2) / 2, 0), Y0 + k * 0.4, DL);   // 三级台阶
  for (const sd of [-1, 1]) {                                                                          // 门口两盏火盆
    const [bx, bz] = at(r1 + 3, sd * 8.6);
    box(1.3, 2.2, 1.3, [bx, bz], Y0, DD);
    heads.push([bx, Y0 + 2.7, bz]);
    NL.halos.push([bx, Y0 + 2.9, bz, 4.5, '#FF9A48']); NL.pools.push([bx, Y0 + 0.1, bz, 0, 1, 0, 9, '#FF9A48']);   // 火盆的光比路灯大、偏橘
  }
  // 石板路：一级一级（每级最多高 0.45 m、最长 3 m），两边矮石；每 26 m 一盏路灯，左右轮流
  let [xp, zp, hp] = L.pts[0], since = 0, side = 1;
  for (let i = 1; i < L.pts.length; i++) {
    const [x, z, h] = L.pts[i];
    const len = Math.hypot(x - xp, z - zp);
    if (len < 3 && Math.abs(h - hp) < 0.45 && i < L.pts.length - 1) continue;
    const yaw = Math.atan2(z - zp, x - xp), top = Math.max(h, hp) + 0.25, bot = Math.min(h, hp) - 1.5, mid = [(x + xp) / 2, (z + zp) / 2];
    box(len + 0.3, top - bot, 7, mid, bot, PATH, -yaw);
    for (const sd of [-1, 1]) box(len + 0.3, top - bot + 0.35, 0.6, [mid[0] - Math.sin(yaw) * 3.8 * sd, mid[1] + Math.cos(yaw) * 3.8 * sd], bot, CURB, -yaw);
    since += len;
    if (since >= 26) { since = 0; side = -side; lampAt([mid[0] - Math.sin(yaw) * 4.8 * side, mid[1] + Math.cos(yaw) * 4.8 * side], top - 0.25); }
    xp = x; zp = z; hp = h;
  }
  // 码头：从岸边伸出去 30 m，两边系船柱，尽头两盏灯（城里的船从这里上岛）
  if (L.shore) {
    const [dx, dz] = L.dir, yaw = Math.atan2(dz, dx), c = [L.shore[0] + dx * 13, L.shore[1] + dz * 13];
    box(32, 4.1, 6.5, c, -3, '#8E7F6B', -yaw);
    for (const t of [6, 14, 22, 28]) for (const sd of [-1, 1]) box(0.6, 0.9, 0.6, [L.shore[0] + dx * t - dz * 2.8 * sd, L.shore[1] + dz * t + dx * 2.8 * sd], 1.1, DD);
    for (const sd of [-1, 1]) lampAt([L.shore[0] + dx * 28.5 - dz * 2.6 * sd, L.shore[1] + dz * 28.5 + dx * 2.6 * sd], 1.1, 4.2, 0.1);
  }
  // 岛上的大石头（一半带青苔），不放在平台、路、码头上
  const Rb = rng(v === 'low' ? 6201 : 6202), dode = new THREE.DodecahedronGeometry(1, 0);
  for (let k = 0, n = 0; k < 900 && n < 48; k++) {
    const ang = Rb() * Math.PI * 2, rr = Math.sqrt(Rb()) * isl.R * 1.1, x = isl.x + Math.cos(ang) * rr, z = isl.z + Math.sin(ang) * rr, h = isletH(isl, x, z);
    if (h < 0.2 || h > G - 3 || Math.hypot(x - P.x, z - P.z) < rb + 45 || labNear(v, x, z, 10)) continue;
    const s = 1.5 + Rb() * 4.5;
    parts.push({ geo: dode, pos: [x, h + s * 0.2, z], scale: [s * (1 + Rb() * 0.6), s * 0.7, s * (1 + Rb() * 0.6)], ry: Rb() * 6.28, col: Rb() < 0.5 ? '#8A7B6A' : '#6E7448' });
    n++;
  }
  const mesh = new THREE.Mesh(mergeColored(parts), labStoneMat); mesh.castShadow = mesh.receiveShadow = true;
  const oct = new THREE.OctahedronGeometry(0.55);
  const lamps = new THREE.Mesh(mergeColored(heads.map((p) => ({ geo: oct, pos: p }))), labLampMat);
  scene.add(mesh, lamps);
  return [mesh, lamps];
}
{
  // 照设定稿线稿（用户「注意迷宫区的形状」）：上下几乎一样粗的直柱子顶到天花板，柱脚往南张开
  // 尺寸在 layout.js 的 PILLARS / pillarR（岛上的平台、不长树的范围也用它）；两套天花板各一根，切视角时换
  for (const v of ['low', 'high']) {
  const P = PILLARS[v], pts = [], SEG = 72;
  for (let y = P.yb; y <= P.ceil + 6; y += 6) pts.push(new THREE.Vector2(P.r, y));
  const geo = new THREE.LatheGeometry(pts, SEG), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {   // 每个点按方向重算半径（柱脚南边张得多）
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), r = Math.hypot(x, z) || 1, rr = pillarR(Math.min(y, P.ceil), Math.atan2(z, x), P);
    pos.setXYZ(i, (x / r) * rr, y, (z / r) * rr);
  }
  geo.computeVertexNormals();
  // 接缝那一列（第一列和最后一列是同一个位置）的法线取平均，不然看得到一条竖线
  const nrm = geo.attributes.normal, np = pts.length;
  for (let j = 0; j < np; j++) {
    const a = j, b = SEG * np + j, nx = nrm.getX(a) + nrm.getX(b), ny = nrm.getY(a) + nrm.getY(b), nz = nrm.getZ(a) + nrm.getZ(b), l = Math.hypot(nx, ny, nz) || 1;
    nrm.setXYZ(a, nx / l, ny / l, nz / l); nrm.setXYZ(b, nx / l, ny / l, nz / l);
  }
  const pillar = new THREE.Mesh(geo, pillarMaterial(P));
  pillar.position.set(P.x, 0, P.z); pillar.castShadow = pillar.receiveShadow = true; scene.add(pillar);
  LAB.meshes[v].push(pillar, ...buildLabBase(v));
  }
}

// ---------- 夕暮沙滩的天然岩拱（参考手游 SAOIF） ----------
{
  const rockMat = new THREE.MeshStandardMaterial({ color: '#9C7058', roughness: 0.95, flatShading: true });
  const arch = new THREE.Mesh(new THREE.TorusGeometry(ARCH.span / 2, 7, 7, 26, Math.PI), rockMat);
  arch.scale.set(1, ARCH.h / (ARCH.span / 2), 1.7);
  arch.position.set(ARCH.x, groundH(ARCH.x, ARCH.z) - 4, ARCH.z); arch.rotation.y = -ARCH.yaw; arch.castShadow = true; scene.add(arch);
  for (const sx of [-1, 1]) {
    const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(10, 0), rockMat);
    lump.position.set(ARCH.x + Math.cos(ARCH.yaw) * ARCH.span / 2 * sx, 0, ARCH.z + Math.sin(ARCH.yaw) * ARCH.span / 2 * sx); lump.scale.set(1, 0.8, 1.3); scene.add(lump);
  }
}

// ---------- 船的航线：等船码头 → 水门（渡船）、水门港 → 针叶岛（租小船） ----------
const routeGroups = { thin: new THREE.Group(), thick: new THREE.Group() };
const routeMids = [];
const ROUTES = [];   // 每条航线的曲线（第 8 段：渡船、租船照着开）
function addRoute(st, mid, en, text, color, labelAt = 0.55) {
  const curve = new THREE.QuadraticBezierCurve3(st, mid, en), L = curve.getLength();
  for (const [grp, dashLen, gap, width] of [['thin', 8, 8, 2.4], ['thick', 30, 26, 12]]) {
    const n = Math.floor(L / (dashLen + gap));
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color }), n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(dashLen, 1, width), p = new THREE.Vector3();
    for (let k = 0; k < n; k++) {
      const u0 = (k * (dashLen + gap)) / L, u1 = Math.min(1, u0 + dashLen / L), a = curve.getPointAt(u0), b = curve.getPointAt(u1);
      im.setMatrixAt(k, m.compose(p.set((a.x + b.x) / 2, 0.7, (a.z + b.z) / 2), q.setFromEuler(e.set(0, -Math.atan2(b.z - a.z, b.x - a.x), 0)), s));
    }
    im.computeBoundingSphere(); im.renderOrder = 3; routeGroups[grp].add(im);
  }
  const lp = curve.getPointAt(labelAt);
  routeMids.push({ text, x: lp.x, z: lp.z });
  ROUTES.push({ text, curve });
}
{
  // 渡船：从码头头上出发，绕到主岛西南、开进水门港（不穿过岛和夕暮沙滩）
  addRoute(new THREE.Vector3(PIER.x0 + PIER.len + 10, 0.7, PIER.z), new THREE.Vector3(-900, 0.7, -100), new THREE.Vector3(WG.x - 30, 0.7, WG.z + 24), '渡船', '#FFE2A8', 0.4);
  const isl = islets.find((i) => i.id === 'conifer');
  const dock = isl.huts.find((h) => h.kind === 'dock');
  const st = new THREE.Vector3(WG.x + 30, 0.7, WG.z + 24), en = new THREE.Vector3(dock.x - 8, 0.7, dock.z + 6);
  addRoute(st, st.clone().lerp(en, 0.5).add(new THREE.Vector3(0, 0, 90)), en, '租小船', '#9FE3D0');
  scene.add(routeGroups.thin, routeGroups.thick);
}

// ---------- 船（第 8 段：会动了）----------
// 原作远景（Selmburg.png）湖上有好几艘白帆小船；本层规划稿有等船码头 → 水门的渡船、水门港 → 针叶岛的租船
//   · 湖上的 18 艘帆船：各自在原来的位置附近慢慢绕一个大圈（半径 40~180 m、每秒 2~4 m），船身朝前进方向、帆被风吹得往一边歪一点
//     （圈上每一点都先确认是深水、离广场 / 码头 / 水门港远；放不下就缩小，太小就停着）
//   · 渡船：沿「渡船」那条航线（码头头上 → 绕到主岛西南 → 水门港）来回开（每秒 7 m，两头各停 25 秒），船大一号
//   · 租的小船（没帆）：沿「租小船」那条航线去针叶岛再回来（每秒 2.5 m，两头各停 40 秒）
//   · 码头、水门港靠着的小船：原地轻轻上下摇
//   · 开着的船后面拖一道 V 字白浪（贴在湖面上、倒影里不画）
// 船不投影子（以前会投，但湖面本来就不接影子；船一动影子就对不上，阴影图又不每帧重画）
const BOATS = (() => {
  const hullMat = new THREE.MeshStandardMaterial({ color: '#5E4636', roughness: 0.8 });
  const sailMat = new THREE.MeshStandardMaterial({ color: '#F2EDE2', roughness: 0.9, side: THREE.DoubleSide });
  const sailGeo = new THREE.BufferGeometry(); sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.2, -2.6, 0, 9.5, 0.2, 0, 1.2, 2.8], 3)); sailGeo.computeVertexNormals();
  const R = rng(6188);
  const deep = (x, z) => groundH(x, z) < -3 && Math.hypot(x - FLOOR_C.x, z - FLOOR_C.z) < FLOOR_EDGE - 150 && Math.hypot(x - PLAZA.x, z - PLAZA.z) > 150 && Math.hypot(x - WG.x, z - WG.z) > 150;
  const fleet = [];
  for (const b of boats) {
    const lake = b.sail && Math.hypot(b.x - PLAZA.x, b.z - PLAZA.z) > 160 && Math.hypot(b.x - WG.x, b.z - WG.z) > 120;
    const f = { s: b.s, sail: b.sail, x: b.x, z: b.z, yaw: -b.yaw, ph: R() * 6.28, kind: 'moored' };
    if (lake) {
      let r = 60 + R() * 120;
      const a0 = R() * Math.PI * 2, dir = R() < 0.5 ? 1 : -1, v = 2 + R() * 2;
      while (r >= 40) {
        const cx = b.x - Math.cos(a0) * r, cz = b.z - Math.sin(a0) * r;
        let ok = true;
        for (let k = 0; k < 24 && ok; k++) { const a = (k / 24) * Math.PI * 2; ok = deep(cx + Math.cos(a) * r, cz + Math.sin(a) * r); }
        if (ok) { Object.assign(f, { kind: 'loop', cx, cz, r, a0, w: (dir * v) / r, v }); break; }
        r *= 0.7;
      }
    }
    fleet.push(f);
  }
  const route = (text) => ROUTES.find((r) => r.text === text).curve;
  const ferry = { s: 1.7, sail: true, kind: 'route', curve: route('渡船'), v: 7, wait: 25, ph: 1.3, t0: 40 };
  const hire = { s: 0.7, sail: false, kind: 'route', curve: route('租小船'), v: 2.5, wait: 40, ph: 2.1, t0: 0 };
  for (const f of [ferry, hire]) { f.L = f.curve.getLength(); f.T = 2 * (f.L / f.v + f.wait); fleet.push(f); }
  const nSail = fleet.filter((f) => f.sail).length, moving = fleet.filter((f) => f.kind !== 'moored');
  const hull = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 1.4, 7).translate(0, 0.4, 0), hullMat, fleet.length);
  const sail = new THREE.InstancedMesh(sailGeo, sailMat, nSail);
  const mast = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.12, 9.5, 5).translate(0, 5, 0), hullMat, nSail);
  // V 字白浪：一张贴图（船尾在上面中间）：两边各三道细细的、有点抖的浪往后斜开，船尾一团碎泡沫，越往后越淡、整张糊一点
  //   （第一版两条又亮又长的直线，像雷射光）
  const wakeTex = (() => {
    const W = 128, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), Rw = rng(6189);
    g.filter = 'blur(1.2px)';
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
      for (let y = 2; y < H; y += 3) {
        const f = y / H, a = (0.55 - k * 0.15) * Math.pow(1 - f, 1.8);
        const x = W / 2 + sx * (5 + f * (W / 2 - 10) - k * 5 * f) + (Rw() - 0.5) * 2;
        g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; g.fillRect(x - 1.2, y, 2.4, 3);
      }
    }
    for (let i = 0; i < 260; i++) {   // 船尾泡沫：前面密、往后稀
      const f = Math.pow(Rw(), 2) * 0.55, y = f * H, x = W / 2 + (Rw() - 0.5) * (10 + f * 40);
      g.fillStyle = `rgba(255,255,255,${(0.35 * (1 - f / 0.55)).toFixed(3)})`; g.beginPath(); g.arc(x, y, 1 + Rw() * 2, 0, Math.PI * 2); g.fill();
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const wake = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5),
    new THREE.MeshBasicMaterial({ map: wakeTex, transparent: true, depthWrite: false, opacity: 0.5 }), moving.length);
  wake.renderOrder = 3; wake.layers.set(1);
  for (const im of [hull, sail, mast, wake]) { im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; scene.add(im); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), sc = new THREE.Vector3(), p = new THREE.Vector3(), tan = new THREE.Vector3();
  const t0 = performance.now();
  let tSim = null;   // 检查用：指定一个时间（秒）
  function place(f, t) {
    let x = f.x, z = f.z, yaw = f.yaw, heel = 0, go = 0;
    if (f.kind === 'loop') {
      const a = f.a0 + f.w * t;
      x = f.cx + Math.cos(a) * f.r; z = f.cz + Math.sin(a) * f.r;
      const vx = -Math.sin(a) * Math.sign(f.w), vz = Math.cos(a) * Math.sign(f.w);
      yaw = Math.atan2(vx, vz); heel = 0.09 * Math.sign(f.w); go = 1;
    } else if (f.kind === 'route') {
      const run = f.L / f.v, u = (t + f.t0) % f.T;   // 一趟：停 wait → 去 run → 停 wait → 回 run
      let s, back = false;
      if (u < f.wait) s = 0;
      else if (u < f.wait + run) { s = (u - f.wait) / run; go = 1; }
      else if (u < 2 * f.wait + run) s = 1;
      else { s = 1 - (u - 2 * f.wait - run) / run; go = 1; back = true; }
      f.curve.getPointAt(s, p); f.curve.getTangentAt(Math.min(0.999, Math.max(0.001, s)), tan);
      if (back || (!go && s === 1)) tan.negate();   // 回程、停在终点时船头朝回去的方向
      x = p.x; z = p.z; yaw = Math.atan2(tan.x, tan.z);
      if (f.sail) heel = 0.07;
    }
    f.cur = { x, z, yaw, go };
    e.set(0.025 * Math.sin(t * 1.1 + f.ph * 2), yaw, heel + 0.04 * Math.sin(t * 0.9 + f.ph));   // 前后、左右轻轻摇
    q.setFromEuler(e);
    m.compose(p.set(x, 0.08 * Math.sin(t * 1.3 + f.ph), z), q, sc.set(f.s, f.s, f.s));
    return m;
  }
  function update() {
    const t = tSim !== null ? tSim : (performance.now() - t0) / 1000;
    let si = 0, wi = 0;
    fleet.forEach((f, i) => {
      place(f, t);
      hull.setMatrixAt(i, m);
      if (f.sail) { sail.setMatrixAt(si, m); mast.setMatrixAt(si, m); si++; }
      if (f.kind !== 'moored') {
        const c = f.cur, L = 15 * f.s * (c.go ? 1 : 0.001), Wd = 8 * f.s;
        c.wakeL = L;
        // 白浪从船尾（船身中心往后 3.5 m）往后拖
        m.compose(p.set(c.x - Math.sin(c.yaw) * 3.5 * f.s, 0.06, c.z - Math.cos(c.yaw) * 3.5 * f.s), q.setFromEuler(e.set(0, c.yaw + Math.PI, 0)), sc.set(Wd, 1, L));
        wake.setMatrixAt(wi++, m);
      }
    });
    for (const im of [hull, sail, mast, wake]) im.instanceMatrix.needsUpdate = true;
  }
  update();
  return {
    update,
    // 检查用（_local/boats_check.cjs）：在时间 t 秒时每艘会动的船在哪里、朝哪里、开不开
    probe(t) { const keep = tSim; tSim = t; update(); const out = fleet.map((f) => ({ kind: f.kind, sail: f.sail, s: f.s, ...f.cur })); tSim = keep; update(); return out; },
    setTime(t) { tSim = t; },
    now: () => fleet.map((f) => ({ kind: f.kind, sail: f.sail, s: f.s, ...f.cur })),   // 现在每艘在哪（素材图鉴跟著拍）
    info: () => ({ total: fleet.length, loop: fleet.filter((f) => f.kind === 'loop').length, route: 2, ferryL: ferry.L, hireL: hire.L, ferryT: ferry.T, hireT: hire.T }),
  };
})();
window.__boatsProbe = (t) => BOATS.probe(t);
window.__boatsInfo = () => BOATS.info();
window.__boatsSetTime = (t) => BOATS.setTime(t);

// ---------- 夜晚的灯光（2026-12-19 用户「2加」：加夜晚；照原作夜里主街那张 Salemburg_at_night.png）----------
// 不用真的点光源（几百盏会卡死），全部是假的，只在夜晚显示（都放在 nightGroup 里）：
//   ① 灯晕：每盏灯一团面朝镜头的光（Points，一次绘制）。离远了最小缩到 uMinPx 个像素，远处满山的灯就是一颗颗光点（原作夜景）
//   ② 光圈：灯下地面、壁灯后面的墙上各贴一片加亮的圆片（AdditiveBlending，InstancedMesh 一次绘制）
//   ③ 远处的窗灯：每栋楼亮着的窗各一颗小光点，只在远处显示；近处墙上画的窗自己会亮（facadeMaterial 的 uLit），两边交接的距离一样
//   ④ 转移门：石台外面那道深色圆环发淡青色的光
//   另外城里的横街、湖滨街每 30 m 一根路灯（白天也在，夜里才亮）
const nightGroup = new THREE.Group(); nightGroup.visible = false; scene.add(nightGroup);
const NIGHT_U = { uVH: { value: 1 }, uFog: { value: new THREE.Vector2(1e8, 2e8) } };   // 画面高几个像素、雾从多远到多远（每帧更新）
const POOL_GAIN = 0.42, HALO_GAIN = 0.85;
// 圆形发光贴图（贴在地上、墙上的光圈用；灯晕在着色器里自己画）：kind＝'pool' 中间亮、边缘柔柔地没掉；数字＝一道圆环（亮在半径那么多的地方）
function nightTex(kind) {
  const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d'), img = g.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const r = Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) / (N / 2);
    const a = r >= 1 ? 0
      : typeof kind === 'number' ? Math.exp(-(((r - kind) / 0.07) ** 2)) * 0.9 + Math.exp(-(((r - kind) / 0.2) ** 2)) * 0.25
      : (1 - r * r) ** 2.2;
    const o = (j * N + i) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = 255; img.data[o + 3] = Math.min(255, a * 255);
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const POOL_TEX = nightTex('pool'), RING_TEX = nightTex(0.875);
// ① 灯晕 / ③ 窗灯：list＝[[x, y, z, 世界大小 m, 颜色], …]；fade＝[a, b]：一个像素代表的米数在 a~b 之间时从无到有（只在远处显示）
function glowPoints(list, { minPx = 2.5, fade = [0, 0], gain = HALO_GAIN } = {}) {
  const n = list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), c = new THREE.Color();
  list.forEach(([x, y, z, s, hex], i) => { pos.set([x, y, z], i * 3); c.set(hex).convertLinearToSRGB(); col.set([c.r, c.g, c.b], i * 3); size[i] = s; });   // 这个着色器不做色彩转换，颜色直接用屏幕上的值
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uVH: NIGHT_U.uVH, uFog: NIGHT_U.uFog, uMinPx: { value: minPx }, uFade: { value: new THREE.Vector2(...fade) }, uGain: { value: gain } },
    vertexShader: [
      'attribute vec3 aCol;', 'attribute float aSize;',
      'uniform float uVH, uMinPx, uGain;', 'uniform vec2 uFade, uFog;',
      'varying vec3 vCol;', 'varying float vDot;',
      'void main() {',
      '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
      '  float dist = max(-mv.z, 0.1);',
      '  float px = aSize * projectionMatrix[1][1] * uVH * 0.5 / dist;',          // 这团光在画面上几个像素宽（移轴镜头的投影矩阵已经算进去）
      '  gl_PointSize = clamp(px, uMinPx, 400.0);',
      '  float mpp = 2.0 * dist / (projectionMatrix[1][1] * uVH);',               // 一个像素代表几米
      '  float a = uFade.y > 0.0 ? smoothstep(uFade.x, uFade.y, mpp) : 1.0;',
      '  a *= 1.0 - smoothstep(uFog.x, uFog.y, dist);',                            // 跟着雾淡掉
      '  a *= min(1.0, px / uMinPx);',                                             // 比最小点还小：撑成最小点，但调暗一点
      '  vCol = aCol * a * uGain;',
      '  vDot = 1.0 - smoothstep(uMinPx * 1.5, uMinPx * 5.0, px);',              // 只有几个像素大：画成实心光点（不然取到的都是柔光外圈很暗的部分，远处的灯看不见）
      '  gl_Position = projectionMatrix * mv;',
      '}',
    ].join('\n'),
    fragmentShader: [
      'varying vec3 vCol;', 'varying float vDot;',
      'void main() {',
      '  float r = length(gl_PointCoord - 0.5) * 2.0;',
      '  if (r > 1.0) discard;',
      '  float halo = exp(-r * r / 0.012) * 0.5 + (1.0 - r) * (1.0 - r) * 0.6;',   // 一点亮芯 + 往外慢慢淡
      '  float dt = 1.0 - smoothstep(0.55, 1.0, r);',
      '  gl_FragColor = vec4(vCol * mix(halo, dt, vDot), 1.0);',
      '}',
    ].join('\n'),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, mat); pts.renderOrder = 4;
  return pts;
}
// ② 光圈：list＝[[x, y, z, 法线 nx, ny, nz, 半径 m, 颜色], …]
function glowDecals(list, tex = POOL_TEX, gain = POOL_GAIN) {
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });   // 🔴别加 polygonOffset：斜着看墙时，藏在房子里的那半片光圈会透出墙脚（像半透明方块）；光圈自己离地 0.1 m 就不闪
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, Math.max(1, list.length));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), nv = new THREE.Vector3(), c = new THREE.Color();
  list.forEach(([x, y, z, nx, ny, nz, r, hex], i) => {
    q.setFromUnitVectors(Z, nv.set(nx, ny, nz).normalize());
    im.setMatrixAt(i, m.compose(p.set(x, y, z), q, s.set(2 * r, 2 * r, 1)));
    im.setColorAt(i, c.set(hex).multiplyScalar(gain));
  });
  im.count = list.length; im.renderOrder = 3; im.computeBoundingSphere();
  return im;
}
// 城里的路灯：横街、湖滨街每 30 m 一根（左右轮流），立在路边往里 0.6 m（路上没有树、也不会插进房子）
{
  const lampPts = [];
  for (const rd of lay.roads) {
    if (rd.kind !== 'street' && rd.kind !== 'lakeside') continue;
    let since = 12, side = 1;
    for (let k = 1; k < rd.pts.length; k++) {
      const a = rd.pts[k - 1], b = rd.pts[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!L) continue;
      for (let t = 0; t < L; t += 1) {
        if ((since += 1) < 30) continue;
        since = 0; side = -side;
        const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, off = rd.width / 2 - 0.6;
        const x = a[0] + tx * t - tz * off * side, z = a[1] + tz * t + tx * off * side;
        lampPts.push([x, islandH(x, z) + 0.35, z]);
      }
    }
  }
  const streetLampMat = new THREE.MeshStandardMaterial({ color: '#C98A4A', emissive: '#FFA348', emissiveIntensity: 0.6 });
  NIGHT.glowMats.push([streetLampMat, 0.6, 1.2]);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, 4.2, 6).translate(0, 2.1, 0), slateMat, lampPts.length);
  const heads = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.55), streetLampMat, lampPts.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), hs = new THREE.Vector3(0.42, 0.62, 0.42);
  lampPts.forEach(([x, y, z], i) => {
    posts.setMatrixAt(i, m.compose(p.set(x, y, z), q, one)); heads.setMatrixAt(i, m.compose(p.set(x, y + 4.5, z), q, hs));
    NIGHT.halos.push([x, y + 4.5, z, 3.2, LAMP_WARM]); NIGHT.ground.push([x, z, 7, LAMP_WARM]);
  });
  for (const im of [posts, heads]) { im.castShadow = true; im.computeBoundingSphere(); scene.add(im); }
  NIGHT.streetLamps = lampPts.length;
}
// ③ 远处的窗灯：照 facadeMaterial 一样排开间（两边各留 0.5 m、约 2.7 m 一间）、一样分层（每层多高照 houseFloors，窗中心在这层 0.57 高；坡下的地下室楼层没加）
const winList = [];
{
  const RW = rng(6301);
  for (const h of lay.houses) {
    if (!h.floors) continue;
    const { g0, FH } = houseFloors(h), c = Math.cos(h.yaw), sn = Math.sin(h.yaw);
    for (const [ax, W] of [[0, h.w], [1, h.d]]) for (const sd of [-1, 1]) {
      const bays = Math.max(1, Math.floor((W - 1) / 2.7)), bw = (W - 1) / bays;
      for (let fl = 0; fl < h.floors; fl++) for (let b = 0; b < bays; b++) {
        if (RW() > 0.45 || (fl === 0 && RW() < 0.4)) continue;   // 四成多的窗亮；一楼四成开间是门
        const u = -W / 2 + 0.5 + (b + 0.5) * bw, lx = ax === 0 ? u : sd * (h.w / 2 + 0.3), lz = ax === 0 ? sd * (h.d / 2 + 0.3) : u;
        winList.push([h.x + lx * c - lz * sn, h.base + g0 + fl * FH + FH * 0.57, h.z + lx * sn + lz * c, 1.4, '#FFB766']);
      }
    }
  }
  nightGroup.add(glowPoints(winList, { minPx: 2.0, fade: [0.12, 0.3], gain: 1.1 }));
}
nightGroup.add(glowPoints(NIGHT.halos), glowDecals(NIGHT.pools));
{ // 主岛的夜灯光照图（说明见 NIGHT_GROUND）：每盏灯一团径向渐层，叠加（lighter）
  const N = 2048, [x0, z0, S] = NIGHT_GROUND.uNGRect.value.toArray(), ppm = N / S, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d'), c = new THREE.Color();
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'lighter';
  for (const [x, z, r, hex] of NIGHT.ground) {
    const px = (x - x0) * ppm, py = (z - z0) * ppm, rg = g.createRadialGradient(px, py, 0, px, py, r * ppm), [R8, G8, B8] = c.set(hex).getStyle(THREE.SRGBColorSpace).match(/\d+/g);
    for (const [t, a] of [[0, 0.5], [0.3, 0.4], [0.55, 0.22], [0.8, 0.07], [1, 0]]) rg.addColorStop(t, `rgba(${R8},${G8},${B8},${a})`);
    g.fillStyle = rg; g.fillRect(px - r * ppm, py - r * ppm, 2 * r * ppm, 2 * r * ppm);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  NIGHT_GROUND.uNGMap.value = t;
}
// 星星（原作夜景天上满是小星星）：一颗颗 1~2 个像素的点，放在镜头周围 20 km 的大球上、跟着镜头走（不会靠近）。
//   天空背景是全景贴图，画在贴图上的星星会被放大成一团团糊糊的光（2026-12-19 第一版），所以改用点。
//   只撒在地平线上 0~27 度（再往上全被天花板挡住）；地平线附近有雾气，淡一点
const starPts = (() => {
  const Rs = rng(6105), n = 3000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), RAD = 20000;
  for (let k = 0; k < n; k++) {
    const se = Rs() * 0.45, ce = Math.sqrt(1 - se * se), az = Rs() * Math.PI * 2;
    pos.set([Math.cos(az) * ce * RAD, se * RAD, Math.sin(az) * ce * RAD], k * 3);
    const b = (0.25 + 0.75 * Rs() ** 2.5) * smoothstep(0.004, 0.05, se), warm = Rs() < 0.25;
    col.set(warm ? [b, b * 0.93, b * 0.82] : [b * 0.88, b * 0.92, b], k * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  p.frustumCulled = false; nightGroup.add(p);
  return p;
})();
{ // 转移门的圆环
  const [x, y, z, r] = NIGHT.ring;
  nightGroup.add(glowDecals([[x, y, z, 0, 1, 0, r, GATE_CYAN]], RING_TEX, 0.55));
}
for (const v of ['low', 'high']) {   // 迷宫区两套各自的灯（切天花板时跟着 LAB.meshes 一起换）
  const objs = [glowPoints(NIGHT.lab[v].halos), glowDecals(NIGHT.lab[v].pools)];
  nightGroup.add(...objs); LAB.meshes[v].push(...objs);
}
// 测试用（_local/night_check.py）：夜晚的东西有没有开、各有几个
window.__nightProbe = () => ({
  time: state.time, on: nightGroup.visible, uLit: facadeU.uLit.value,
  halos: NIGHT.halos.length, pools: NIGHT.pools.length, ground: NIGHT.ground.length, groundOn: NIGHT_GROUND.uNGOn.value, wins: winList.length, streetLamps: NIGHT.streetLamps,
  glow: NIGHT.glowMats.map(([mm]) => mm.emissiveIntensity),
});

// ---------- 标签 ----------
const labelsEl = document.getElementById('labels');
const labels = [];
function addLabel(text, x, y, z, views, cls = '') {
  const el = document.createElement('div'); el.className = 'lb ' + cls; el.textContent = T(text); labelsEl.appendChild(el);
  labels.push({ el, p: new THREE.Vector3(x, y, z), views });
}
for (const d of DISTRICTS) {
  const g = groundH(d.x, d.z);
  const y = d.id === 'labyrinth' ? CEILING * 0.55 : d.id === 'peak' ? g + 20 : Math.max(4, g) + 16;
  const cls = d.id === 'beach' || d.id === 'conifer' ? 'new' : '';
  addLabel(d.name, d.x, y, d.z, ['island'], cls);
}
addLabel('賽爾姆堡', IC.x, 300, IC.z, ['floor']);
addLabel('轉移門廣場', PLAZA.x, 20, PLAZA.z, ['floor', 'oblique'], 'small');
addLabel('迷宮區', PILLAR.x, CEILING * 0.6, PILLAR.z, ['floor', 'oblique']);
addLabel('夕暮沙灘', ARCH.x - 120, 40, ARCH.z, ['floor'], 'new');
addLabel('針葉島', 900, 90, -240, ['floor'], 'new');
for (const r of routeMids) addLabel(r.text, r.x, 4, r.z, ['floor', 'island'], 'route');
addLabel('岩峰', PEAK.x, islandH(PEAK.x, PEAK.z) + 18, PEAK.z, ['oblique']);
addLabel('城堡・尖塔群', CASTLE.x, CASTLE.y + 96, CASTLE.z, ['oblique']);
addLabel('亞絲娜的家', lay.asuna.x, lay.asuna.top + 12, lay.asuna.z, ['oblique'], 'small');
addLabel('水門', WG.x, 32, WG.z, ['oblique'], 'small');

const tmp = new THREE.Vector3();
let labelFrame = 0;
// 标签互相让位：按顺序摆，撞到前面摆好的就试 上 / 下 / 右 / 左，挪开的标签不画指针
function updateLabels() {
  const placed = [], measure = labelFrame++ % 60 === 0;
  const hit = (b) => placed.some((o) => o.x0 < b.x1 && b.x0 < o.x1 && o.y0 < b.y1 && b.y0 < o.y1);
  for (const l of labels) {
    if (!l.views.includes(state.view)) { l.el.style.display = 'none'; continue; }
    tmp.copy(l.p).project(camera);
    if (tmp.z > 1 || tmp.x < -1.1 || tmp.x > 1.1 || tmp.y < -1.1 || tmp.y > 1.1) { l.el.style.display = 'none'; continue; }
    l.el.style.display = '';
    if (measure || !l.w) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
    const sx = (tmp.x * 0.5 + 0.5) * innerWidth, sy = (-tmp.y * 0.5 + 0.5) * innerHeight;
    const tries = [[0, 0], [0, -(l.h + 4)], [0, l.h + 14], [l.w / 2 + 14, l.h / 2], [-(l.w / 2 + 14), l.h / 2], [0, -2 * (l.h + 4)]];
    let pick = tries[0], box = null;
    for (const t of tries) {
      const b = { x0: sx + t[0] - l.w / 2 - 3, x1: sx + t[0] + l.w / 2 + 3, y0: sy + t[1] - l.h - 6, y1: sy + t[1] - 4 };
      if (!hit(b)) { pick = t; box = b; break; }
    }
    if (!box) box = { x0: sx - l.w / 2, x1: sx + l.w / 2, y0: sy - l.h - 6, y1: sy - 4 };
    placed.push(box);
    l.el.classList.toggle('moved', pick !== tries[0]);
    l.el.style.left = (sx + pick[0]).toFixed(1) + 'px';
    l.el.style.top = (sy + pick[1]).toFixed(1) + 'px';
  }
}
// 比例尺：按画面中心那一点算「一个像素是几米」
const scaleEl = document.getElementById('scale');
function updateScale() {
  if (state.view !== 'island' && state.view !== 'floor') { scaleEl.style.display = 'none'; return; }
  const dist = camera.position.distanceTo(state.target);
  const mpp = (2 * dist * Math.tan(THREE.MathUtils.degToRad(state.fov / 2))) / innerHeight;
  const m = [20, 50, 100, 200, 500, 1000, 2000].find((v) => v / mpp >= 70) ?? 2000;
  scaleEl.style.display = '';
  scaleEl.querySelector('i').style.width = (m / mpp).toFixed(0) + 'px';
  scaleEl.querySelector('span').textContent = m >= 1000 ? `${m / 1000} km` : `${m} m`;
}

// ---------- 迷宫区换套：v＝'low'（天花板 450 m）或 'high'（1300 m） ----------
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
function setCeil(v) {
  LAB.v = v;
  for (const k of ['low', 'high']) {
    for (const o of LAB.meshes[k]) o.visible = k === v;
    for (const [im, i, mm] of LAB.inst[k]) { im.setMatrixAt(i, k === v ? mm : ZERO); im.instanceMatrix.needsUpdate = true; }
  }
  // 外圈支柱：原作从转移门广场往东看，一根都看不到（2026-12-19 用户「这个方向的边缘的柱子太多了」）→ 1300 m 那套（广场、拱门视角）不显示
  ceilTo(CEIL[v], v === 'low');
  SHADOW.reset();   // 迷宫区换了一套：阴影重画
}
// 测试用（_local/switch_ceil_test.cjs）：现在用哪一套、天花板多高、看得见几根迷宫柱、合批里的树和平台有没有换对
window.__ceilProbe = () => {
  const m = new THREE.Matrix4(), other = LAB.v === 'low' ? 'high' : 'low';
  const shown = (list) => list.filter(([im, i]) => { im.getMatrixAt(i, m); return m.determinant() !== 0; }).length;
  return {
    v: LAB.v, ceil: ceiling.position.y, poles: rimPoles.visible,
    lens: camera.view && camera.view.enabled ? +(camera.view.offsetY === 0 ? camera.view.fullHeight / camera.view.height / 2 : 1 - camera.view.fullHeight / camera.view.height / 2).toFixed(3) : 0.5,
    pillars: [...LAB.meshes.low, ...LAB.meshes.high].filter((o) => o.visible && o.geometry.type === 'LatheGeometry').length,
    inst: `${shown(LAB.inst[LAB.v])}/${LAB.inst[LAB.v].length} 显示，另一套 ${shown(LAB.inst[other])}/${LAB.inst[other].length}`,
    instOk: shown(LAB.inst[LAB.v]) === LAB.inst[LAB.v].length && shown(LAB.inst[other]) === 0,
  };
};

// ---------- 视角、时间、平移缩放 ----------
const VIEWS = {
  island: { target: [40, 0, -620], pos: [40, 2450, 180], fov: 32, time: 'day' },   // 北边的大山体也要整个入镜
  floor: { target: [FLOOR_C.x, 0, FLOOR_C.z], pos: [FLOOR_C.x, 9300, FLOOR_C.z + 1600], fov: 32, time: 'day' },
  // 照原作远景：从南边快到边缘的地方往北看，岛在正中间、占画面不到一半
  oblique: { target: [0, 58, -720], pos: [0, 30, 1580], fov: 35, time: 'dusk', fog: [2000, 9000] },        // 照动画那个远景的角度
  // 照原作转移门那张：站在石台后面约 30 m、高约 10 m，朝东微微往下看（地平线在画面上面三分之一）
  //   移轴（2026-12-19）：相机放平、地平线放在画面从上往下 27.7% 的地方（跟以前往下看 8° 的构图一样，但门柱、拱廊的柱子都笔直，跟原作一样）
  plaza: { target: [PLAZA.x - 30 + 1000, PLAZA.y + 10, PLAZA.z], pos: [PLAZA.x - 30, PLAZA.y + 10, PLAZA.z], fov: 35, shift: 0.277, time: 'dusk', fog: [3000, 14000] },
  // 照原作大拱门那张（和设定集两张）：站在石台旁边、低低地仰看大拱门，拱门里是岛、柱子和顶上那块斜石块
  // 照原作「大拱门里的岛和迷宫区」：站在石台和大门中间（离大门约 30 m）、人眼高度，往上仰约 21 度——门框整个入镜、两边看得到拱廊、岛在门洞里、太阳在右边
  //   2026-12-19 改移轴：原作这张门柱笔直、门洞里的岛和柱子很大＝从远一点的地方用长焦拍、相机放平、地平线压在画面下面 87%。
  //   站在石台后面（离大门约 51 m）、离地 8 m；以前贴近大门（30 m）用广角往上仰，门柱往里斜、岛变得很小
  gate: { target: [PLAZA.x - 15 + 1000, PLAZA.y + 8, PLAZA.z], pos: [PLAZA.x - 15, PLAZA.y + 8, PLAZA.z], fov: 34.6, shift: 0.87, time: 'dusk', fog: [3000, 14000] },
};
const LOW_VIEWS = ['oblique', 'plaza', 'gate', 'custom'];
const VIEW_CEIL = { plaza: 'high', gate: 'high' };   // 从转移门广场看迷宫区的视角用天花板 1300 m 那套，其他 450 m
const state = { view: 'island', time: 'day', target: new THREE.Vector3(), fov: 32, shift: 0.5 };
// 「移轴」镜头（2026-12-19）：相机放平、只把画面往上（或往下）挪，竖的线还是竖的——原作的背景都是这样画的
//   （拱门那张地平线压在画面下面 87% 的地方，门柱照样笔直；普通镜头往上仰的话门柱会往里斜、远处的岛变得很小）。
//   state.shift＝地平线（镜头正前方）在画面从上往下的位置，0.5＝普通镜头；state.fov＝画面本身的上下视角。
//   做法：算一个更大的画面（中心＝镜头正前方），只取最上面（或最下面）那一截给屏幕（setViewOffset）
function applyLens() {
  const a = innerWidth / innerHeight, sh = state.shift, k = 2 * Math.max(sh, 1 - sh);   // k＝大画面是屏幕的几倍高
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(k * Math.tan(THREE.MathUtils.degToRad(state.fov / 2))));
  camera.aspect = a / k;
  if (sh === 0.5) camera.clearViewOffset();
  else camera.setViewOffset(innerWidth, innerHeight * k, 0, sh > 0.5 ? 0 : innerHeight * (k - 1), innerWidth, innerHeight);
  camera.updateProjectionMatrix();
}
function setTime(name) {
  const T = TIMES[name]; state.time = name;
  if (T.grad) { if (!skyTex[name]) skyTex[name] = skyGradient(T.grad, T.glow); scene.background = skyTex[name]; } else scene.background = new THREE.Color(T.sky);
  renderer.toneMappingExposure = T.exp || 1;
  sun.color.set(T.sun); sun.intensity = T.sunI;
  hemi.color.set(T.hs); hemi.groundColor.set(T.hg); hemi.intensity = T.hi;
  const atPlaza = state.view === 'plaza' || state.view === 'gate';
  const sc = atPlaza ? PLAZA : IC, se = atPlaza ? 160 : 780;
  sun.target.position.set(sc.x, 0, sc.z);
  sun.position.set(sc.x + T.dir[0] * 1800, T.dir[1] * 1800, sc.z + T.dir[2] * 1800);
  Object.assign(sun.shadow.camera, { left: -se, right: se, top: se, bottom: -se }); sun.shadow.camera.updateProjectionMatrix();
  waterMat.color.set(T.water); waterMat.emissive.set(T.sky).multiplyScalar(T.refl);   // 假的天空反光
  waterMat.roughness = T.wr || 0.22;   // 黄昏湖面更光滑，太阳的碎金光更亮
  waterMat.metalness = T.wm || 0.05;   // 黄昏湖面自己的颜色淡一点、多反光（真的水主要是反光；不然波纹在整片湖面照出明暗，像沙丘）
  ceilMat.color.set(T.ceil);
  facadeU.uLit.value = name === 'dusk' ? 0.16 : name === 'night' ? 0.5 : 0;   // 黄昏一成多、夜晚一半的窗户亮灯
  // 窗灯颜色：夜里偏琥珀（原作）；0.9 那版被冲成米白色。远处平均亮度：黄昏照旧（亮窗比例 × 0.12），夜里压低（远处有光点）
  if (name === 'night') facadeU.uLitC.value.set(0.56, 0.27, 0.075); else facadeU.uLitC.value.set(0.75, 0.39, 0.135);
  facadeU.uLitFar.value = facadeU.uLit.value * (name === 'night' ? 0.03 : 0.12);
  nightGroup.visible = name === 'night' && !params.get('nolamps');   // ?nolamps=1：检查用，只看窗灯（_local/night_check.py）
  NIGHT_GROUND.uNGOn.value = nightGroup.visible ? 1 : 0;
  for (const [mm, dayI, nightI] of NIGHT.glowMats) mm.emissiveIntensity = name === 'night' ? nightI : dayI;
  document.getElementById('timeBtn').textContent = TIME_LABEL[TIME_NEXT[name]];   // 按钮上写「按了会变成什么」
  const fg = (VIEWS[state.view] && VIEWS[state.view].fog) || [1400, 5600];
  scene.fog = LOW_VIEWS.includes(state.view) ? new THREE.Fog(T.sky, fg[0], fg[1]) : null;
  const gd = T.glow || T.moon;   // 看得到的太阳 / 月亮
  sunGlow.visible = !!gd && LOW_VIEWS.includes(state.view);
  sunGlow.material.map = T.moon ? MOON_TEX : SUN_TEX; sunGlow.scale.setScalar(T.moon ? 620 : 900);
  if (gd) glowDir.set(...gd).normalize();
  SHADOW.reset(); CLOUDS.setTime(name);
}
const TIME_NEXT = { day: 'dusk', dusk: 'night', night: 'day' }, TIME_LABEL = { day: T('白天'), dusk: T('黃昏'), night: T('夜晚') };
function setView(name, keepTime = false) {
  const V = VIEWS[name]; state.view = name;
  state.fov = V.fov; state.shift = V.shift || 0.5; camera.near = name === 'plaza' || name === 'gate' ? 0.5 : 5; applyLens();
  state.target.set(...V.target); camera.position.set(...V.pos); camera.lookAt(state.target);
  routeGroups.thin.visible = name === 'island'; routeGroups.thick.visible = name === 'floor';
  ceiling.visible = LOW_VIEWS.includes(name);
  setCeil(VIEW_CEIL[name] || 'low');
  for (const b of document.querySelectorAll('#views button[data-view]')) b.classList.toggle('on', b.dataset.view === name);
  setTime(keepTime ? state.time : V.time);
}
document.querySelectorAll('#views button[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
document.getElementById('timeBtn').addEventListener('click', () => setTime(TIME_NEXT[state.time]));   // 白天 → 黄昏 → 夜晚 → 白天

const places = document.getElementById('places');
for (const d of DISTRICTS) {
  const b = document.createElement('button'); b.innerHTML = `<i>${d.no}</i><span>${T(d.name)}</span>`;   // span：手机窄屏只留号码
  b.addEventListener('click', () => {
    if (WALK.on) { WALK.travel(d); return; }   // 步行 / 飞行时直接站到那里（第 6 段）
    const y = Math.max(0, groundH(d.x, d.z));
    setView('island', true);
    state.target.set(d.x, y, d.z); camera.position.set(d.x, y + 360, d.z + 210); camera.lookAt(state.target);
  });
  places.appendChild(b);
}

// ---------- 步行 / 飞行模式（2026-12-19 第 5 段步行；第 6 段加飞行、平台、快速移动，对照第 41 层补齐）----------
// 步行：WASD / 方向键走路（8 m/s）、Shift 跑（18 m/s）、拖动转头；手机左下角摇杆、拖动画面转头
//   · 第 41 层走 10.2、快走 18 m/s；第 61 层的城更大（主街就 330 m），第 5 段的 4 / 10 m/s 太慢
//   · 眼睛＝地面 + 1.7 m（路面再 + 0.35 m），平滑跟着走（上台阶、上下路面不会一顿一顿）
//   · 房子、临湖城墙、塔楼挡住，不能穿墙（人身半径 0.35 m，撞到就推出去、贴着墙滑）；湖里走不进去
//   · 平台：转移门广场（半径 40 m、顶面 PLAZA.y）、等船码头（往东伸 50 m、宽 20 m、顶面 PIER.y）盖在湖上，地面算平台的高度
// 飞行（F 键 / 「飞行」按钮）：往镜头看的方向飞（14 m/s，Shift 40 m/s），空格 / E 往上、Q 往下（手机右边 ↑ ↓ 按钮）；
//   不挡墙；不低于地面 + 1 m、不高过天花板下 30 m。再按 F 落地：落在离脚下最近、能站的地方
// 快速移动：地点按钮、数字键 1~9 / 0（第 10 个）、地图上点一下：步行 / 飞行时直接站到那里（下面 SPAWN），平常是鸟瞰过去
// 🔴不用 OrbitControls（转到正上方 / 正下方会卡住）：自己记 yaw / pitch，每帧用 Euler('YXZ') 设镜头方向
// ?walk=1 一打开就步行（主街下面、水门旁边朝城堡）；?fly=1 一打开就飞；带 cam / look / camg=1 就从那里开始；?joy=1 电脑上也显示摇杆（检查用）
let STAIR_DECK = null, EXT = null;   // 亚丝娜家门前的平台和台阶（走得上去）、外观零件（HOME 填）
let INDOOR = null;   // 在亚丝娜家里面时＝HOME 给的 { floorY, collide }（第 9 段）
const WALK = (() => {
  const EYE = 1.7, RAD = 0.35, SPEED = 8, RUN = 18, FLY = 14, FLY_FAST = 40, LOOK = 0.005;
  const keys = new Set(), joy = { x: 0, y: 0 }, pos = new THREE.Vector2();
  let on = false, mode = 'walk', yaw = 0, pitch = 0, eyeY = 0, flyY = 0, vert = 0, last = performance.now(), hits = 0, before = null;
  const MOVE_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' ', 'e', 'q'];
  // 挡路的东西按 20 m 分格：房子（转过的长方形）、城墙（线段，厚 3.2 m）、塔楼（圆）
  const G = 20, cells = new Map();
  const addTo = (x0, z0, x1, z1, o) => {
    for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (let j = Math.floor(z0 / G); j <= Math.floor(z1 / G); j++) {
      const k = i + ',' + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o);
    }
  };
  for (const h of allHouses) { const r = Math.hypot(h.w, h.d) / 2 + 1; addTo(h.x - r, h.z - r, h.x + r, h.z + r, { t: 0, h }); }
  for (const s of lay.wall) addTo(Math.min(s.a[0], s.b[0]) - 3, Math.min(s.a[1], s.b[1]) - 3, Math.max(s.a[0], s.b[0]) + 3, Math.max(s.a[1], s.b[1]) + 3, { t: 1, a: s.a, b: s.b, r: 1.6 });
  for (const t of [...lay.towers, { x: WG.x - 22, z: WG.z + 2, r: 6.5 }, { x: WG.x + 22, z: WG.z + 2, r: 6.5 }]) addTo(t.x - t.r - 1, t.z - t.r - 1, t.x + t.r + 1, t.z + t.r + 1, { t: 2, x: t.x, z: t.z, r: t.r });
  // 平台（盖在湖上、走得上去）：广场圆台、码头（码头从广场边往东伸出去，跟「广场」那段 plazaToWorld 一样）
  const deckAt = (x, z) => {
    if (STAIR_DECK) { const d = STAIR_DECK(x, z); if (d !== null) return d; }   // 亚丝娜家门前的平台和台阶
    if (Math.hypot(x - PLAZA.x, z - PLAZA.z) <= PLAZA.r - 0.5) return PLAZA.y;
    if (x >= PLAZA.x + PLAZA.r - 3 && x <= PLAZA.x + PLAZA.r - 2 + PIER.len - 0.5 && Math.abs(z - PLAZA.z) <= PIER.w / 2 - 0.8) return PIER.y;
    return null;
  };
  const groundAt = (x, z) => { const d = deckAt(x, z); return d !== null ? d : Math.max(0, groundH(x, z)) + (lay.pavedAt(x, z) ? 0.35 : 0); };
  const dry = (x, z) => deckAt(x, z) !== null || groundH(x, z) > 0.3;   // 湖面是 0
  // 撞到就推出去（推最浅的那一边＝贴着墙滑）；跑两遍，墙角夹着也推得出去
  function collide(x, z) {
    for (let it = 0; it < 2; it++) for (const o of cells.get(Math.floor(x / G) + ',' + Math.floor(z / G)) || []) {
      if (o.t === 0) {
        const h = o.h, c = Math.cos(h.yaw), s = Math.sin(h.yaw), dx = x - h.x, dz = z - h.z;
        let lx = dx * c + dz * s, lz = -dx * s + dz * c;   // 房子本地（世界 = (lx c − lz s, lx s + lz c)，跟 map.js 别处一样）
        const ex = h.w / 2 + RAD - Math.abs(lx), ez = h.d / 2 + RAD - Math.abs(lz);
        if (ex <= 0 || ez <= 0) continue;
        if (ex < ez) lx += Math.sign(lx || 1) * ex; else lz += Math.sign(lz || 1) * ez;
        x = h.x + lx * c - lz * s; z = h.z + lx * s + lz * c; hits++;
      } else if (o.t === 1) {
        const vx = o.b[0] - o.a[0], vz = o.b[1] - o.a[1], L2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((x - o.a[0]) * vx + (z - o.a[1]) * vz) / L2));
        const px = o.a[0] + vx * t, pz = o.a[1] + vz * t, d = Math.hypot(x - px, z - pz), need = o.r + RAD;
        if (d >= need) continue;
        const k = d > 1e-6 ? need / d : 0; x = px + (x - px) * k; z = pz + (z - pz) * k; hits++;
      } else {
        const d = Math.hypot(x - o.x, z - o.z), need = o.r + RAD;
        if (d >= need) continue;
        const k = d > 1e-6 ? need / d : 0; x = o.x + (x - o.x) * k; z = o.z + (z - o.z) * k; hits++;
      }
    }
    return [x, z];
  }
  // 离 (x, z) 最近、能站的地方（不在湖里、不在墙里）：一圈圈往外找（每 2 m 一圈、每圈 24 个方向），maxR 内找不到回 null
  function standAt(x, z, maxR = 80) {
    for (let r = 0; r <= maxR; r += 2) {
      for (let k = 0, n = r ? 24 : 1; k < n; k++) {
        const a = (k / n) * Math.PI * 2, cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
        if (!dry(cx, cz)) continue;
        const [px, pz] = collide(cx, cz);
        if (Math.hypot(px - cx, pz - cz) < 0.01 && dry(px, pz)) return [px, pz];
      }
    }
    return null;
  }
  const yawTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));   // 从 (x, z) 朝 (tx, tz) 看的 yaw
  const ceilY = () => CEIL[LAB.v] - 30;
  function step(dt) {
    let f = 0, s = 0, u = vert;
    if (keys.has('w') || keys.has('arrowup')) f += 1;
    if (keys.has('s') || keys.has('arrowdown')) f -= 1;
    if (keys.has('d') || keys.has('arrowright')) s += 1;
    if (keys.has('a') || keys.has('arrowleft')) s -= 1;
    if (keys.has(' ') || keys.has('e')) u += 1;
    if (keys.has('q')) u -= 1;
    f -= joy.y; s += joy.x;
    const len = Math.hypot(f, s);
    if (len > 1) { f /= len; s /= len; }
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    if (mode === 'fly') {   // 往镜头看的方向飞（往上看就往上飞），不挡墙
      const sp = (keys.has('shift') ? FLY_FAST : FLY) * dt, cp = Math.cos(pitch);
      pos.x += (-Math.sin(yaw) * cp * f + rx * s) * sp; pos.y += (-Math.cos(yaw) * cp * f + rz * s) * sp;
      flyY += (Math.sin(pitch) * f + Math.max(-1, Math.min(1, u))) * sp;
      flyY = Math.min(ceilY(), Math.max(groundAt(pos.x, pos.y) + 1, flyY));
      eyeY = flyY;
    } else {
      if (len > 0.01) {
        const sp = (keys.has('shift') ? RUN : SPEED) * dt, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        const mx = (fx * f + rx * s) * sp, mz = (fz * f + rz * s) * sp;
        // 湖里不去：整步走不过去就试试只走 x 或只走 z（贴着岸边滑）
        for (const [ax, az] of [[mx, mz], [mx, 0], [0, mz]]) {
          const [nx, nz] = INDOOR ? INDOOR.collide(pos.x + ax, pos.y + az) : collide(pos.x + ax, pos.y + az);   // 屋里：室内墙和家具挡路
          if (INDOOR ? INDOOR.free(nx, nz) : dry(nx, nz)) { pos.set(nx, nz); break; }
        }
      }
      eyeY += ((INDOOR ? INDOOR.floorY : groundAt(pos.x, pos.y)) + EYE - eyeY) * Math.min(1, dt * 10);
    }
    camera.position.set(pos.x, eyeY, pos.y);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    state.target.set(pos.x - Math.sin(yaw) * 10, eyeY, pos.y - Math.cos(yaw) * 10);   // 标签、比例尺那边用得到
  }
  function setMode(m) {
    mode = m;
    document.getElementById('walkBtn').classList.toggle('on', on && m === 'walk');
    document.getElementById('flyBtn').classList.toggle('on', on && m === 'fly');
    document.body.classList.toggle('flying', on && m === 'fly');
  }
  // 进步行 / 飞行：at＝[x, z, yaw]（不给就站在主街下面、水门旁边，朝城堡）
  function enter(at, m = 'walk') {
    if (!on) {
      before = { view: state.view };
      state.view = 'custom'; state.fov = 70; state.shift = 0.5; camera.near = 0.1; applyLens();
      routeGroups.thin.visible = routeGroups.thick.visible = false;
      ceiling.visible = true; setCeil('low'); setTime(state.time);
      for (const b of document.querySelectorAll('#views button[data-view]')) b.classList.remove('on');
      document.body.classList.add('walking');
    }
    let x, z, yw;
    if (at) { x = at[0]; z = at[1]; yw = at[2]; }
    else {
      const P = lay.roads.find((r) => r.kind === 'avenue').pts, k = Math.min(4, P.length - 2);
      x = P[k][0]; z = P[k][1]; yw = yawTo(P[k][0], P[k][1], P[k + 1][0], P[k + 1][1]);
    }
    if (m === 'walk') { const st = standAt(x, z) || [x, z]; [x, z] = st; }
    on = true; pos.set(x, z); yaw = yw; pitch = at && at[4] !== undefined ? at[4] : m === 'fly' ? -0.25 : 0.04; hits = 0;   // at[4]＝抬头多少（快速移动到城堡用）
    eyeY = groundAt(x, z) + EYE; flyY = Math.max(eyeY, at && at[3] !== undefined ? at[3] : eyeY + (m === 'fly' ? 30 : 0));
    if (m === 'fly') eyeY = flyY;
    setMode(m);
    last = performance.now(); step(0);
  }
  function exit() {
    if (!on) return;
    if (INDOOR) HOME.leave(false);
    on = false; keys.clear(); joy.x = joy.y = 0; vert = 0; setJoyKnob(0, 0);
    setMode('walk');
    document.body.classList.remove('walking');
    setView(before && VIEWS[before.view] ? before.view : 'island', true);
  }
  // 飞行 ↔ 步行：落地时落在脚下最近能站的地方（找不到就接着飞）
  function toggleFly() {
    if (INDOOR) return;   // 屋里不能飞
    if (!on) { enter([camera.position.x, camera.position.z, yaw, camera.position.y], 'fly'); return; }
    if (mode === 'walk') { flyY = eyeY; setMode('fly'); return; }
    const st = standAt(pos.x, pos.y, 120);
    if (!st) return;
    pos.set(st[0], st[1]); eyeY = flyY; pitch = Math.max(-0.4, Math.min(0.4, pitch)); setMode('walk');   // eyeY 从现在的高度平滑降落
  }
  // 快速移动：步行 / 飞行时站到那个地点（平常鸟瞰过去，在地点按钮那边）。SPAWN＝特别指定站哪里、朝哪里看
  const SPAWN = {
    plaza: () => [PLAZA.x - 16, PLAZA.z, yawTo(0, 0, 1, 0)],                                   // 广场西边，朝东看大拱门
    pier: () => [PLAZA.x + PLAZA.r + PIER.len - 8, PLAZA.z, yawTo(0, 0, 1, 0)],                // 码头尽头，朝东看湖和城
    'water-gate': () => null,                                                                   // 跟 ?walk=1 一样：主街下面
    gate: () => [UG.x - (UG.x - WG.x) * 0.06, UG.z - (UG.z - WG.z) * 0.06, yawTo(UG.x, UG.z, CG.x, CG.z)],   // 城门前面朝城堡（往下 6%）
    // 城堡：站在天阶半中间、抬头看整座城堡和尖塔（天阶最上面一段很陡，站在那里只看得到眼前的坡面；走进城堡里又离主楼太近，满屏白墙）
    castle: () => { const x = UG.x + (CG.x - UG.x) * 0.5, z = UG.z + (CG.z - UG.z) * 0.5; return [x, z, yawTo(x, z, CASTLE.x, CASTLE.z), null, 0.5]; },
    asuna: () => (lay.asuna ? [lay.asuna.x, lay.asuna.z, null, lay.asuna] : null),           // 亚丝娜家门口（下面找最近能站的、朝房子看）
  };
  function travel(d) {
    if (INDOOR) HOME.leave(false);   // 先出门
    const sp = SPAWN[d.id] ? SPAWN[d.id]() : [d.x, d.z, null];
    if (sp === null) { enter(null, 'walk'); return true; }
    let [x, z, yw] = sp;
    const st = standAt(x, z, 80);
    if (!st) { enter([d.x, d.z, yawTo(d.x, d.z, IC.x, IC.z), Math.max(0, groundH(d.x, d.z)) + 40], 'fly'); return false; }   // 没地方站：飞在上面
    if (yw === null) {   // 朝哪里看：亚丝娜家朝房子；其他的朝岛中心（离岛中心 200 m 内就朝外看）
      const h = sp[3];
      if (h) yw = yawTo(st[0], st[1], h.x, h.z);
      else yw = Math.hypot(st[0] - IC.x, st[1] - IC.z) > 200 ? yawTo(st[0], st[1], IC.x, IC.z) : yawTo(IC.x, IC.z, st[0], st[1]);
    }
    enter([st[0], st[1], yw, undefined, sp[4]], 'walk');
    return true;
  }
  // 地图上点一下：步行 / 飞行时去那里（能站就站、站不了就飞在上面）
  function goto(x, z) {
    if (INDOOR) HOME.leave(false);
    const st = standAt(x, z, 30);
    if (st) enter([st[0], st[1], on ? yaw : yawTo(st[0], st[1], IC.x, IC.z)], 'walk');
    else enter([x, z, on ? yaw : yawTo(x, z, IC.x, IC.z), Math.max(0, groundH(x, z)) + 40], 'fly');
  }
  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, select, textarea, dialog')) return;
    const k = e.key.toLowerCase();
    if (k === 'f' && !e.ctrlKey && !e.metaKey) { toggleFly(); return; }
    if (/^[0-9]$/.test(k)) {   // 数字键：第 1~9、0＝第 10 个地点（步行 / 飞行时站过去；平常跟按地点按钮一样鸟瞰过去）
      const d = DISTRICTS[k === '0' ? 9 : Number(k) - 1];
      if (d) { if (on) travel(d); else document.querySelectorAll('#places button')[DISTRICTS.indexOf(d)]?.click(); }
      return;
    }
    if (!on) return;
    if (k === 'escape') { exit(); return; }
    if (MOVE_KEYS.includes(k)) { keys.add(k); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => { keys.clear(); vert = 0; });   // 切到别的视窗时别一直往前走
  // 摇杆（手机）：拖小圆点，离中心 46 px 算推到底
  const joyEl = document.getElementById('joy'), knob = joyEl.querySelector('i');
  if (matchMedia('(pointer: coarse)').matches || params.get('joy')) document.body.classList.add('touch');
  function setJoyKnob(x, y) { knob.style.transform = `translate(${x * 46}px, ${y * 46}px)`; }
  let joyId = null;
  const joyMove = (e) => {
    const r = joyEl.getBoundingClientRect(), ox = e.clientX - (r.left + r.width / 2), oy = e.clientY - (r.top + r.height / 2), d = Math.hypot(ox, oy), k = d > 46 ? 46 / d : 1;
    joy.x = (ox * k) / 46; joy.y = (oy * k) / 46; setJoyKnob(joy.x, joy.y);
  };
  joyEl.addEventListener('pointerdown', (e) => { joyId = e.pointerId; joyEl.setPointerCapture(e.pointerId); joyMove(e); e.preventDefault(); });
  joyEl.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) joyMove(e); });
  const joyUp = (e) => { if (e.pointerId !== joyId) return; joyId = null; joy.x = joy.y = 0; setJoyKnob(0, 0); };
  joyEl.addEventListener('pointerup', joyUp); joyEl.addEventListener('pointercancel', joyUp);
  // 飞行时手机右边的 ↑ ↓（按住）
  for (const b of document.querySelectorAll('#vert button')) {
    const v = Number(b.value);
    b.addEventListener('pointerdown', (e) => { vert = v; b.setPointerCapture(e.pointerId); e.preventDefault(); });
    for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => { vert = 0; });
  }
  document.getElementById('walkBtn').addEventListener('click', () => (on && mode === 'walk' ? exit() : on ? toggleFly() : enter()));
  document.getElementById('flyBtn').addEventListener('click', () => toggleFly());   // 飞着再按＝降落（手机没有 F 键）；要离开按「步行」或 Esc
  return {
    get on() { return on; },
    get mode() { return mode; },
    get pos() { return [pos.x, pos.y, yaw]; },
    enter, exit, travel, goto, toggleFly, standAt,
    // 直接站到 (x, z)、朝 yw；y＝地板高度（null＝那里的地面）——进出亚丝娜家用
    teleport(x, z, yw, y) { pos.set(x, z); yaw = yw; pitch = 0; eyeY = (y === null ? groundAt(x, z) : y) + EYE; step(0); },
    look(dx, dy) { yaw -= dx * LOOK; pitch = Math.max(-1.3, Math.min(1.3, pitch - dy * LOOK)); },
    update() { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; if (on) step(dt); },
    // 检查用（_local/walk_check.cjs、ui_check.cjs）：用固定的 1/60 秒一步模拟，不靠真的时间
    test({ keys: ks = [], ms = 1000, joy: j = null, yaw: yw = null, pitch: pt = null, vert: vt = 0, at = null } = {}) {
      if (at) { pos.set(at[0], at[1]); flyY = eyeY = at[2]; setMode('fly'); }   // at＝[x, z, 高度]：先瞬移到那里飞着（检查落地用）
      if (yw !== null) yaw = yw;
      if (pt !== null) pitch = pt;
      const save = [...keys]; keys.clear(); ks.forEach((k) => keys.add(k));
      if (j) { joy.x = j[0]; joy.y = j[1]; }
      vert = vt;
      const trace = [];
      for (let i = 0, n = Math.round(ms / (1000 / 60)); i < n; i++) { step(1 / 60); trace.push([+pos.x.toFixed(3), +pos.y.toFixed(3), +eyeY.toFixed(3)]); }
      keys.clear(); save.forEach((k) => keys.add(k)); if (j) { joy.x = joy.y = 0; }
      vert = 0;
      return { trace, hits, mode };
    },
    probe: () => ({ on, mode, indoor: !!INDOOR, x: pos.x, z: pos.y, eye: camera.position.y, ground: groundAt(pos.x, pos.y), deck: deckAt(pos.x, pos.y), yaw, pitch, near: camera.near, hits, keys: [...keys], joy: { ...joy } }),
  };
})();
window.__walkProbe = WALK.probe;
window.__walkTest = (o) => WALK.test(o);

// ---------- 地图、净景（2026-12-19 第 6 段，对照第 41 层的「九区地图」「净景」）----------
// 地图：第一次打开时从正上方拍一张整层的照片（正交镜头、白天、没有天花板和雾），之后都用这张。
//   上面放地点名字（点了快速移动）、红点＝自己在哪（步行 / 飞行时带一个朝向的小三角；平常是镜头对着的地方）；
//   地图上点一下：步行 / 飞行时去那里，平常鸟瞰过去。拖动平移、滚轮 / 双指缩放（全图 ~ 12 倍）、「定位」「全图」「−」「+」；M 键开关、Esc 关
// 净景：H 键或按钮把界面都收起来（手机的摇杆、↑↓ 留着）；再按 H、或在画面上点一下（没拖动）就回来
const MAP = (() => {
  const B = { x0: -2400, x1: 2550, z0: -1500, z1: 200 };   // 地图范围（米）：西边转移门广场到东边迷宫区
  const PW = 4096, PH = Math.round((PW * (B.z1 - B.z0)) / (B.x1 - B.x0));   // 照片多大（约 1.2 m 一个像素）
  const dlg = document.getElementById('mapDlg'), view = document.getElementById('mapView'), inner = document.getElementById('mapInner');
  const cv = document.getElementById('mapCv'), marks = document.getElementById('mapMarks'), me = document.getElementById('mapMe');
  cv.width = PW; cv.height = PH; cv.style.width = PW + 'px'; cv.style.height = PH + 'px';
  inner.style.width = PW + 'px'; inner.style.height = PH + 'px';
  let made = false, s = 1, tx = 0, ty = 0;
  const toPx = (x, z) => [((x - B.x0) / (B.x1 - B.x0)) * PW, ((z - B.z0) / (B.z1 - B.z0)) * PH];
  const toWorld = (px, py) => [B.x0 + (px / PW) * (B.x1 - B.x0), B.z0 + (py / PH) * (B.z1 - B.z0)];
  // 从正上方拍一张：暂时改成白天、关掉天花板 / 雾 / 夜灯 / 太阳光晕，画面改成照片那么大，拍完都还原
  function snapshot() {
    const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, hw = (B.x1 - B.x0) / 2, hh = (B.z1 - B.z0) / 2;
    const cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 1, 6000);
    cam.up.set(0, 0, -1); cam.position.set(cx, 3000, cz); cam.lookAt(cx, 0, cz); cam.updateMatrixWorld();   // 画面上方＝北（-z）
    const keep = { time: state.time, ceil: ceiling.visible, pr: renderer.getPixelRatio() };
    setTime('day');
    scene.fog = null; ceiling.visible = false; sunGlow.visible = false; nightGroup.visible = false;
    FX.pause(true); WATER.U.uReflK.value = 0; waterMat.emissiveIntensity = 1; CLOUDS.mesh.visible = false; SHADOW.full();   // 第 7 段：照片不要暗角、AO、倒影、云；阴影盖整座岛
    renderer.setPixelRatio(1); renderer.setSize(PW, PH, false);
    renderer.render(scene, cam);
    FX.pause(false);
    cv.getContext('2d').drawImage(renderer.domElement, 0, 0, PW, PH);
    renderer.setPixelRatio(keep.pr); renderer.setSize(innerWidth, innerHeight, false);
    setTime(keep.time); ceiling.visible = keep.ceil;
    if (WALK.on) setCeil('low');
    made = true;
  }
  // 地点名字（点了快速移动 / 鸟瞰过去）
  DISTRICTS.forEach((d, i) => {
    const b = document.createElement('button'); b.className = 'mk'; b.innerHTML = `<i>${d.no}</i>${T(d.name)}`;
    if (d.id === 'pier') b.dataset.dy = '115%';   // 码头离广场只有 60 m，全图时两个名字叠在一起：码头的往下挪一行
    const [px, py] = toPx(d.x, d.z); b.style.left = px + 'px'; b.style.top = py + 'px';
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); close(); if (WALK.on) WALK.travel(d); else document.querySelectorAll('#places button')[i]?.click(); });
    marks.appendChild(b);
  });
  const fitScale = () => Math.min(view.clientWidth / PW, view.clientHeight / PH);
  function apply() {
    const f = fitScale(); s = Math.max(f, Math.min(f * 12, s));
    // 不让地图整个拖出视窗外
    const w = PW * s, h = PH * s, vw = view.clientWidth, vh = view.clientHeight;
    tx = w <= vw ? (vw - w) / 2 : Math.min(0, Math.max(vw - w, tx));
    ty = h <= vh ? (vh - h) / 2 : Math.min(0, Math.max(vh - h, ty));
    inner.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
    for (const el of marks.children) el.style.transform = `translate(-50%, -50%) scale(${1 / s})` + (el.dataset.dy ? ` translateY(${el.dataset.dy})` : '');   // dy：往下挪（画面上的像素，不跟着缩放）
    placeMe();
  }
  function placeMe() {   // 红点：步行 / 飞行时是自己，平常是镜头对着的地方
    const [x, z, yw] = WALK.on ? WALK.pos : [state.target.x, state.target.z, null];
    const [px, py] = toPx(x, z);
    me.style.left = px + 'px'; me.style.top = py + 'px';
    me.style.transform = `translate(-50%, -50%) scale(${1 / s})` + (yw === null ? '' : ` rotate(${-yw}rad)`);   // yaw 0＝朝北（画面上方）
    me.classList.toggle('dir', yw !== null);
  }
  function zoomAt(k, cx, cy) {
    const s0 = s; s = s * k; apply();
    const r = s / s0; tx = cx - (cx - tx) * r; ty = cy - (cy - ty) * r; apply();
  }
  function centerOn(x, z, sc) {
    s = sc; const [px, py] = toPx(x, z);
    tx = view.clientWidth / 2 - px * s; ty = view.clientHeight / 2 - py * s; apply();
  }
  const locate = () => { const [x, z] = WALK.on ? WALK.pos : [state.target.x, state.target.z]; centerOn(x, z, fitScale() * 5); };
  function open() {
    if (dlg.open) return;
    dlg.showModal();
    if (!made) snapshot();
    s = fitScale(); tx = ty = 0; apply();
    if (WALK.on) locate();
  }
  function close() { if (dlg.open) dlg.close(); }
  // 拖动平移、点一下去那里、双指缩放
  const ptrs = new Map(); let down = null, pinch = null;
  view.addEventListener('pointerdown', (e) => {
    view.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 1) down = { x: e.clientX, y: e.clientY, tx, ty, moved: false };
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s }; down = null; }
  });
  view.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], r = view.getBoundingClientRect();
      zoomAt((pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1])) / pinch.d / s, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top);
    } else if (down) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (Math.hypot(dx, dy) > 5) down.moved = true;
      tx = down.tx + dx; ty = down.ty + dy; apply();
    }
  });
  const up = (e) => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (down && !down.moved && e.type === 'pointerup') {   // 点一下：去那里
      const r = view.getBoundingClientRect(), [x, z] = toWorld((e.clientX - r.left - tx) / s, (e.clientY - r.top - ty) / s);
      close();
      if (WALK.on) WALK.goto(x, z);
      else { setView('island', true); const y = Math.max(0, groundH(x, z)); state.target.set(x, y, z); camera.position.set(x, y + 360, z + 210); camera.lookAt(state.target); }
    }
    if (!ptrs.size) down = null;
  };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  view.addEventListener('wheel', (e) => { e.preventDefault(); const r = view.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  document.getElementById('mapBtn').addEventListener('click', open);
  document.getElementById('mapClose').addEventListener('click', close);
  document.getElementById('mapLocate').addEventListener('click', locate);
  document.getElementById('mapFit').addEventListener('click', () => { s = fitScale(); apply(); });
  for (const b of document.querySelectorAll('#mapBar button[data-z]')) b.addEventListener('click', () => zoomAt(Number(b.dataset.z), view.clientWidth / 2, view.clientHeight / 2));
  addEventListener('resize', () => { if (dlg.open) apply(); });
  // 净景
  const setClean = (v) => document.body.classList.toggle('clean', v);
  document.getElementById('cleanBtn').addEventListener('click', () => setClean(true));
  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'm' && !e.ctrlKey && !e.metaKey) { if (dlg.open) close(); else open(); }
    else if (k === 'h' && !e.ctrlKey && !e.metaKey && !dlg.open) setClean(!document.body.classList.contains('clean'));
  });
  let tap = null;   // 净景时在画面上点一下（没拖动）就回来
  canvas.addEventListener('pointerdown', (e) => { tap = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (tap && document.body.classList.contains('clean') && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 6 && performance.now() - tap.t < 400) setClean(false);
    tap = null;
  });
  return {
    open, close, update() { if (dlg.open) placeMe(); },
    // 检查用（_local/ui_check.cjs）：世界坐标在视窗里的哪个像素、照片拍了没有、红点在哪
    probe: () => ({ open: dlg.open, made, scale: s, fit: fitScale(), me: (() => { const r = me.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })() }),
    worldToClient(x, z) { const r = view.getBoundingClientRect(), [px, py] = toPx(x, z); return [r.left + tx + px * s, r.top + ty + py * s]; },
    snapStats() { const d = cv.getContext('2d').getImageData(0, 0, PW, PH).data; let n = 0, sum = 0, sum2 = 0; for (let i = 0; i < d.length; i += 4 * 97) { const v = d[i] + d[i + 1] + d[i + 2]; sum += v; sum2 += v * v; n++; } const m = sum / n; return { mean: m / 3, sd: Math.sqrt(sum2 / n - m * m) / 3 }; },
  };
})();
window.__mapProbe = MAP.probe;
window.__mapWorldToClient = (x, z) => MAP.worldToClient(x, z);
window.__mapSnapStats = () => MAP.snapStats();

let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); });
canvas.addEventListener('pointerup', () => { drag = null; canvas.classList.remove('drag'); });
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY };
  if (WALK.on) { WALK.look(dx, dy); return; }   // 步行时拖动＝转头
  const dist = camera.position.distanceTo(state.target);
  const scale = (2 * dist * Math.tan(THREE.MathUtils.degToRad(state.fov / 2))) / innerHeight;
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
  const fwd = new THREE.Vector3(0, 1, 0).cross(right).normalize();   // 画面往上 = 地面往前
  const move = right.multiplyScalar(-dx * scale).add(fwd.multiplyScalar(dy * scale));
  camera.position.add(move); state.target.add(move);
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (WALK.on) return;   // 步行时不缩放
  const off = camera.position.clone().sub(state.target).multiplyScalar(Math.exp(e.deltaY * 0.001));
  const len = off.length(); if (len < 40) off.setLength(40); if (len > 11000) off.setLength(11000);
  camera.position.copy(state.target).add(off);
}, { passive: false });
addEventListener('resize', () => { applyLens(); renderer.setSize(innerWidth, innerHeight, false); });

// ---------- 贴地画质（2026-12-19 第 7 段，对照第 41 层）：后处理、湖面倒影和波光、云 ----------
// 后处理用 three.js r187 自带的那套（建 renderer 时 outputBufferType: HalfFloatType）：整个画面先画进一张高精度离屏图
//   （4 倍多重采样抗锯齿），跑完下面这个「效果」，three.js 自己再做 ACES 色调映射、转 sRGB 画到画面上。效果里做三件事：
//   ① 环境光遮蔽（AO，只有 FX_LEVEL 2）：半大小；从深度图算出每一点的位置和朝向，在周围转一圈取 8 个点，被挡住多少就暗多少
//      （墙脚、屋檐下、窄巷子、窗洞变暗，白模的立体感出来）。半径贴地 2 m、鸟瞰 6 m；远处淡掉（远处深度不准，会花）
//      然后横、竖各模糊一次（只跟深度差不多的点平均，房子边缘不会糊到天空上）
//   ② 泛光：比门槛亮的地方（路灯、亮窗、夕阳、湖面的碎金光）缩小成 1/2 → 1/4 → 1/8 → 1/16，一路模糊再一路放大加回来
//   ③ 合成：颜色 × AO + 泛光，四个角稍微暗一点（暗角）
// FX_LEVEL：0＝全关（跟以前一样直接画到画面上）；1＝泛光、暗角（手机默认）；2＝再加 AO、湖面倒影（电脑默认）。?fx=0/1/2 可以硬指定
// 贴地吗：贴地的视角，或镜头离地不到 250 m（带 cam= 的贴地机位 state.view 还是 island）
const camLow = () => LOW_VIEWS.includes(state.view) || camera.position.y - Math.max(0, groundH(camera.position.x, camera.position.z)) < 250;
const FX = (() => {
  const on = FX_LEVEL > 0;
  let aoOn = FX_LEVEL > 1 && params.get('ao') !== '0';
  const vigOn = params.get('vig') !== '0', bloomOn = params.get('bloom') !== '0';   // ?vig=0 / ?bloom=0：单独关掉暗角 / 泛光（检查拿来对比）   // 太慢时自动关掉（FX.watch）；?ao=0 测速用：深度照样存、只是不算 AO
  // 每个时间的泛光：[门槛（亮度，色调映射之前）, 强度]
  const BLOOM = { day: [1.8, 0.04], dusk: [1.3, 0.08], night: [0.6, 0.26] };
  const fsGeo = new THREE.BufferGeometry();
  fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
  fsGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(fsGeo); quad.frustumCulled = false;
  const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(quad, fsCam); };
  const rtOpt = { type: THREE.HalfFloatType, depthBuffer: false };
  const mkRT = () => new THREE.WebGLRenderTarget(4, 4, rtOpt);
  // ---- ① AO ----
  // 先把深度图缩成半大小、换成「离镜头几米」（viewZ，负数）存进一张单通道浮点小图，AO 和模糊都只读这张小图
  //   （第一版每个像素从全尺寸深度图读二三十次，鸟瞰从 461 掉到 254 帧/秒；读小图、位置用公式算，省很多）
  const zRT = new THREE.WebGLRenderTarget(4, 4, { type: FLOAT_OK ? THREE.FloatType : THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const aoA = mkRT(), aoB = mkRT();
  const zMat = mat(/* glsl */`
    #include <packing>
    uniform sampler2D tDepth; uniform float uNear, uFar;
    varying vec2 vUv;
    void main() {
      float d = texture2D(tDepth, vUv).r;
      gl_FragColor = vec4(d >= 0.99999 ? -1e6 : perspectiveDepthToViewZ(d, uNear, uFar), 0.0, 0.0, 1.0);   // 天空记成 -100 万米
    }`, { tDepth: { value: null }, uNear: { value: 1 }, uFar: { value: 2 } });
  const aoMat = mat(/* glsl */`
    uniform sampler2D tZ; uniform mat4 uProj; uniform vec2 uRes; uniform float uR, uK, uF0, uF1;
    varying vec2 vUv;
    // 画面位置 uv + 离镜头 z → 镜头座标里的位置（透视投影反过来算；移轴的偏移在 uProj[2][0]、uProj[2][1]）
    vec3 P(vec2 uv) { float z = texture2D(tZ, uv).r; return vec3(-z * (uv.x * 2.0 - 1.0 + uProj[2][0]) / uProj[0][0], -z * (uv.y * 2.0 - 1.0 + uProj[2][1]) / uProj[1][1], z); }
    void main() {
      vec3 p = P(vUv); float dist = -p.z;
      if (dist > uF1) { gl_FragColor = vec4(1.0); return; }   // 天空、远处
      vec2 px = 1.0 / uRes;
      // 朝向：左右、上下各挑深度比较接近的那一边算（房子边缘不会算歪）
      vec3 pl = P(vUv - vec2(px.x, 0.0)), pr = P(vUv + vec2(px.x, 0.0)), pd = P(vUv - vec2(0.0, px.y)), pu = P(vUv + vec2(0.0, px.y));
      vec3 dx = abs(pr.z - p.z) < abs(p.z - pl.z) ? pr - p : p - pl;
      vec3 dy = abs(pu.z - p.z) < abs(p.z - pd.z) ? pu - p : p - pd;
      vec3 n = normalize(cross(dx, dy));
      float rPx = uR * uProj[1][1] * 0.5 * uRes.y / dist;   // 半径在（半大小的）画面上是几个像素
      if (rPx < 1.0) { gl_FragColor = vec4(1.0); return; }
      rPx = min(rPx, 45.0);
      float ang = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));   // 每个像素转一个角度（再模糊掉）
      float occ = 0.0, R2 = uR * uR;
      for (int i = 0; i < 8; i++) {
        float t = (float(i) + 0.5) / 8.0, a = ang + float(i) * 2.3999632;
        vec3 v = P(vUv + vec2(cos(a), sin(a)) * (rPx * t) * px) - p;
        float vv = dot(v, v);
        occ += max(0.0, dot(v, n) / (sqrt(vv) + 1e-4) - 0.12) * max(0.0, 1.0 - vv / R2);   // 那一点在「头顶」方向多少 × 越远越不算
      }
      float ao = clamp(1.0 - uK * occ / 8.0, 0.0, 1.0);
      ao = mix(ao, 1.0, smoothstep(uF0, uF1, dist));
      gl_FragColor = vec4(ao, ao, ao, 1.0);
    }`, { tZ: { value: zRT.texture }, uProj: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uR: { value: 2 }, uK: { value: 2 }, uF0: { value: 250 }, uF1: { value: 450 } });
  const blurMat = mat(/* glsl */`
    uniform sampler2D tAO, tZ; uniform vec2 uDir;
    varying vec2 vUv;
    void main() {
      float z0 = texture2D(tZ, vUv).r, s = 0.0, w = 0.0;
      for (int i = -3; i <= 3; i++) {
        vec2 uv = vUv + uDir * float(i);
        float wi = exp(-abs(texture2D(tZ, uv).r - z0) / (0.02 * abs(z0) + 0.05)) * (1.0 - abs(float(i)) / 4.5);   // 深度差很多的不平均（不会糊过房子边缘）
        s += texture2D(tAO, uv).r * wi; w += wi;
      }
      float a = s / max(w, 1e-4); gl_FragColor = vec4(a, a, a, 1.0);
    }`, { tAO: { value: null }, tZ: { value: zRT.texture }, uDir: { value: new THREE.Vector2() } });
  // ---- ② 泛光 ----
  const down = [mkRT(), mkRT(), mkRT(), mkRT()], up = [mkRT(), mkRT(), mkRT()];   // down：1/2 1/4 1/8 1/16；up：1/2 1/4 1/8
  const preMat = mat(/* glsl */`
    uniform sampler2D tColor; uniform vec2 uTexel; uniform float uTh;
    varying vec2 vUv;
    void main() {
      vec3 c = 0.25 * (texture2D(tColor, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tColor, vUv + uTexel * vec2(1.0, -1.0)).rgb
                     + texture2D(tColor, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tColor, vUv + uTexel * vec2(1.0, 1.0)).rgb);
      float l = max(c.r, max(c.g, c.b)), k = uTh * 0.5;
      float soft = clamp(l - uTh + k, 0.0, 2.0 * k); soft = soft * soft / (4.0 * k + 1e-4);
      gl_FragColor = vec4(min(c * max(soft, l - uTh) / max(l, 1e-4), vec3(6.0)), 1.0);   // 软门槛（不会一下子跳亮）；太亮的压住（不然一个像素炸成一大片）
    }`, { tColor: { value: null }, uTexel: { value: new THREE.Vector2() }, uTh: { value: 1 } });
  const downMat = mat(/* glsl */`
    uniform sampler2D t; uniform vec2 uTexel; varying vec2 vUv;
    void main() {
      vec3 s = texture2D(t, vUv).rgb * 4.0 + texture2D(t, vUv - uTexel).rgb + texture2D(t, vUv + uTexel).rgb
             + texture2D(t, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture2D(t, vUv - vec2(uTexel.x, -uTexel.y)).rgb;
      gl_FragColor = vec4(s / 8.0, 1.0);
    }`, { t: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const upMat = mat(/* glsl */`
    uniform sampler2D t, tAdd; uniform vec2 uTexel; varying vec2 vUv;
    void main() {
      vec2 h = uTexel; vec3 s = vec3(0.0);
      s += texture2D(t, vUv + vec2(-2.0 * h.x, 0.0)).rgb + texture2D(t, vUv + vec2(2.0 * h.x, 0.0)).rgb;
      s += texture2D(t, vUv + vec2(0.0, -2.0 * h.y)).rgb + texture2D(t, vUv + vec2(0.0, 2.0 * h.y)).rgb;
      s += 2.0 * (texture2D(t, vUv + h).rgb + texture2D(t, vUv - h).rgb + texture2D(t, vUv + vec2(h.x, -h.y)).rgb + texture2D(t, vUv - vec2(h.x, -h.y)).rgb);
      gl_FragColor = vec4(s / 12.0 + texture2D(tAdd, vUv).rgb, 1.0);
    }`, { t: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() } });
  // ---- ③ 合成 ----
  const compMat = mat(/* glsl */`
    uniform sampler2D tColor, tAO, tBloom; uniform float uAO, uBloom, uVig;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tColor, vUv).rgb;
      c *= mix(1.0, texture2D(tAO, vUv).r, uAO);
      c += texture2D(tBloom, vUv).rgb * uBloom;
      vec2 q = vUv - 0.5;
      c *= 1.0 - uVig * smoothstep(0.12, 0.5, dot(q, q));
      gl_FragColor = vec4(c, 1.0);
    }`, { tColor: { value: null }, tAO: { value: null }, tBloom: { value: null }, uAO: { value: 0 }, uBloom: { value: 0 }, uVig: { value: 0.32 } });
  let W = 4, H = 4, depthTex = null;
  const stat = { c0: 0, t0: 0, scene: 0, tris: 0, marked: false };   // 每帧：画倒影前后、画场景后各记一次绘制次数（统计只算场景那一趟，跟以前的预算一样比）
  const effect = {
    enabled: true, needsSwap: true, needsDepthTexture: aoOn,
    setSize(w, h) {
      W = w; H = h;
      const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
      aoA.setSize(hw, hh); aoB.setSize(hw, hh); zRT.setSize(hw, hh);
      down.forEach((r, i) => r.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
      up.forEach((r, i) => r.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
    },
    setDepthTexture(t) { depthTex = t; },
    render(r, writeBuffer, readBuffer) {
      const info = r.info.render;
      stat.scene = info.calls - stat.c0; stat.tris = info.triangles - stat.t0; stat.marked = true;
      const low = camLow();
      if (aoOn && depthTex) {
        zMat.uniforms.tDepth.value = depthTex; zMat.uniforms.uNear.value = camera.near; zMat.uniforms.uFar.value = camera.far;
        pass(zMat, zRT);
        aoMat.uniforms.uProj.value.copy(camera.projectionMatrix);
        aoMat.uniforms.uRes.value.set(zRT.width, zRT.height);
        aoMat.uniforms.uR.value = low ? 2 : 6;
        aoMat.uniforms.uF0.value = low ? 250 : 2600; aoMat.uniforms.uF1.value = low ? 450 : 4200;
        pass(aoMat, aoA);
        blurMat.uniforms.tAO.value = aoA.texture; blurMat.uniforms.uDir.value.set(1 / aoA.width, 0); pass(blurMat, aoB);
        blurMat.uniforms.tAO.value = aoB.texture; blurMat.uniforms.uDir.value.set(0, 1 / aoA.height); pass(blurMat, aoA);
      }
      const [th, bk] = BLOOM[state.time];
      preMat.uniforms.tColor.value = readBuffer.texture; preMat.uniforms.uTexel.value.set(0.5 / W, 0.5 / H); preMat.uniforms.uTh.value = th / (r.toneMappingExposure || 1);
      pass(preMat, down[0]);
      for (let i = 1; i < 4; i++) { downMat.uniforms.t.value = down[i - 1].texture; downMat.uniforms.uTexel.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); pass(downMat, down[i]); }
      for (let i = 2; i >= 0; i--) {
        const src = i === 2 ? down[3] : up[i + 1];
        upMat.uniforms.t.value = src.texture; upMat.uniforms.tAdd.value = down[i].texture; upMat.uniforms.uTexel.value.set(1 / src.width, 1 / src.height); pass(upMat, up[i]);
      }
      compMat.uniforms.tColor.value = readBuffer.texture; compMat.uniforms.tAO.value = aoA.texture; compMat.uniforms.uAO.value = aoOn && depthTex ? 1 : 0;
      compMat.uniforms.tBloom.value = up[0].texture; compMat.uniforms.uBloom.value = bloomOn ? bk : 0; compMat.uniforms.uVig.value = vigOn ? 0.32 : 0;
      pass(compMat, writeBuffer);
    },
  };
  if (on) renderer.setEffects([effect]);
  // 太慢就自动降级（没用 ?fx= 硬指定时）：准备好 3 秒以后，连续 3 秒平均不到 45 帧/秒 → 先关 AO，再关湖面倒影；泛光、暗角留着
  //   （有 60 帧上限时量不出还剩多少余力，只能在掉到 60 以下时才发现）
  const auto = params.get('fx') === null;
  let slowSince = 0, readyAt = 0, ema = 1 / 60, lastF = 0;
  return {
    level: FX_LEVEL, stat,
    get ao() { return aoOn; },
    degraded: [],
    watch(now) {
      if (!auto || !window.__mapReady) { lastF = now; return; }
      if (!readyAt) readyAt = now;
      const dt = window.__fxFakeDt || Math.min(0.25, (now - (lastF || now)) / 1000); lastF = now;   // __fxFakeDt：检查用，假装每帧这么慢
      ema += (dt - ema) * 0.05;
      if (now - readyAt < 3000 || document.hidden) { slowSince = 0; return; }
      if (ema > 1 / 45) {
        if (!slowSince) slowSince = now;
        else if (now - slowSince > 3000) {
          if (aoOn) { aoOn = false; this.degraded.push('ao'); } else if (WATER.on) { WATER.on = false; this.degraded.push('water'); }
          slowSince = 0;
        }
      } else slowSince = 0;
    },
    // 拍地图照片时关掉（正交镜头 AO 算不对；照片也不要暗角）
    pause(v) { effect.enabled = !v; },
    frameStart() { renderer.info.reset(); stat.marked = false; },
    afterReflection() { stat.c0 = renderer.info.render.calls; stat.t0 = renderer.info.render.triangles; },
    sceneStats() { const i = renderer.info.render; return stat.marked ? { calls: stat.scene, triangles: stat.tris, all: i.calls } : { calls: i.calls - stat.c0, triangles: i.triangles - stat.t0, all: i.calls }; },
  };
})();

// 湖面倒影（FX_LEVEL 2、贴地视角才画）：把镜头对湖面（y = 0）翻到湖面底下，往上画一张 1/3 大小的图
//   （斜切近平面：湖面以下的东西不画；真零件、行人在第 1 层，倒影里不画，省时间），湖面的着色器按画面位置读这张图、被波纹扭一扭，
//   再按菲涅耳（越斜着看越像镜子；低头看脚下几乎是透明的水）混进去。原作：夕阳下湖面一片碎金光、远处岛的倒影淡淡的
// 波光：法线贴图两层、往不同方向慢慢漂（以前是静止的）
const WATER = (() => {
  const U = { tRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflK: { value: 0 }, uT: { value: 0 } };
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  U.tRefl.value = rt.texture;
  const vc = new THREE.PerspectiveCamera(); vc.layers.set(0);
  const rotM = new THREE.Matrix4(), look = new THREE.Vector3(), tgt = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), N = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3();
  const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const prev = waterMat.onBeforeCompile;
  waterMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'uniform mat4 uReflMat;\nvarying vec4 vRefl;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vRefl = uReflMat * modelMatrix * vec4(transformed, 1.0);');
    sh.fragmentShader = 'uniform sampler2D tRefl;\nuniform float uReflK, uT;\nvarying vec4 vRefl;\n' + sh.fragmentShader
      .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
        // 两层波纹往不同方向漂（一块 17 m 的贴图，每秒漂约 0.2 m）；第二层转个角度、密一点，叠起来就不会一格一格重复
        'vec3 mapN = normalize(texture2D( normalMap, vNormalMapUv + uT * vec2(0.011, 0.006) ).xyz * 2.0 - 1.0 + texture2D( normalMap, mat2(0.8, -0.6, 0.6, 0.8) * vNormalMapUv * 1.37 + uT * vec2(-0.008, 0.012) ).xyz * 2.0 - 1.0);')
      .replace('#include <opaque_fragment>', `
        if (uReflK > 0.0) {
          vec3 V = normalize(vViewPosition);
          float fr = 0.02 + 0.98 * pow(1.0 - clamp(dot(V, normal), 0.0, 1.0), 5.0);
          // 波纹扭一扭（只用波纹改掉的那一点法线，不然整片倒影会偏）；远处的波纹把倒影上下抹开成一条条（原作远处湖面是碎金光、倒影很淡）
          float far = clamp(length(vViewPosition) / 600.0, 0.0, 1.0);
          vec2 ruv = vRefl.xy / vRefl.w + (normal - nonPerturbedNormal).xy * (0.25 + 0.35 * far);
          vec2 sp = vec2(0.0, 0.003 + 0.012 * far);
          vec3 rc = (2.0 * texture2D(tRefl, ruv).rgb + texture2D(tRefl, ruv + sp).rgb + texture2D(tRefl, ruv - sp).rgb
                   + texture2D(tRefl, ruv + 2.0 * sp).rgb + texture2D(tRefl, ruv - 2.0 * sp).rgb) / 6.0;
          float k = fr * uReflK * 0.8;
          outgoingLight = mix(outgoingLight, rc + outgoingLight * 0.15, k);
          diffuseColor.a = mix(diffuseColor.a, 1.0, k);
        }
        #include <opaque_fragment>`);
    if (prev) prev(sh);
  };
  waterMat.needsUpdate = true;
  let lastT = performance.now(), active = false;
  // 湖面看不看得到（不管有没有被房子挡住）：画面左到右 9 个方向 × 比水平低 0.2°~75° 的 7 条视线，落在画面里的打到湖面高度，
  //   打中的地方有一处是湖就算看得到。主街往城堡看、横街里，视线都落在岛上 → 不画倒影（省一整趟画面）
  const fwd = new THREE.Vector3(), ndc = new THREE.Vector3(), DEPS = [0.003, 0.01, 0.035, 0.1, 0.35, 0.8, 1.3];
  function lakeInView() {
    const cp = camera.position;
    camera.getWorldDirection(fwd);
    const a0 = Math.atan2(fwd.x, fwd.z), hf = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    for (let k = 0; k <= 8; k++) {
      const a = a0 + (-1 + k * 0.25) * hf, sa = Math.sin(a), ca = Math.cos(a);
      for (const dep of DEPS) {
        const d = cp.y / Math.tan(dep);   // 落在湖面高度的地方离多远（水平）
        if (d > 6000) continue;
        ndc.set(cp.x + sa * d, 0, cp.z + ca * d).project(camera);
        if (ndc.z > 1 || Math.abs(ndc.x) > 1.05 || Math.abs(ndc.y) > 1.05) continue;   // 不在画面里
        const x = cp.x + sa * d, z = cp.z + ca * d;
        if (Math.hypot(x - FLOOR_C.x, z - FLOOR_C.z) >= FLOOR_EDGE || groundH(x, z) >= 0.3) continue;
        // 被地形挡住了吗（主街往城堡看：视线越过山会落到岛北边的湖，但山挡着）：沿视线取 16 个点，地面高过视线就算挡住
        let hidden = false;
        for (let j = 1; j < 16 && !hidden; j++) { const f = j / 16; if (groundH(cp.x + sa * d * f, cp.z + ca * d * f) > cp.y * (1 - f) + 0.5) hidden = true; }
        if (!hidden) return true;
      }
    }
    return false;
  }
  return {
    U, on: true,
    get active() { return active; },
    render() {
      const now = performance.now(); U.uT.value += Math.min(0.1, (now - lastT) / 1000); lastT = now;
      active = this.on && FX_LEVEL > 1 && camLow() && camera.position.y > 0.3 && camera.position.y < 900 && lakeInView();
      U.uReflK.value = active ? 1 : 0;
      waterMat.emissiveIntensity = active ? 0.35 : 1;   // 有真的倒影，假的天空反光就调淡
      if (!active) return;
      const db = renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(1, Math.round(db.x / 3)), h = Math.max(1, Math.round(db.y / 3));
      if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      // 镜子里的镜头（three.js Reflector 的做法）：位置、看的点、头顶方向都对湖面翻过来，再用 lookAt 摆正
      camera.updateMatrixWorld();
      rotM.extractRotation(camera.matrixWorld);
      look.set(0, 0, -1).applyMatrix4(rotM).add(camera.position);
      vc.position.set(camera.position.x, -camera.position.y, camera.position.z);
      tgt.set(look.x, -look.y, look.z);
      vc.up.set(0, 1, 0).applyMatrix4(rotM); vc.up.y = -vc.up.y;
      vc.lookAt(tgt); vc.far = camera.far; vc.updateMatrixWorld();
      vc.projectionMatrix.copy(camera.projectionMatrix);
      U.uReflMat.value.copy(BIAS).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
      // 斜切近平面（Lengyel）：把近平面换成湖面，湖面以下的东西不进镜子
      plane.setFromNormalAndCoplanarPoint(N, O).applyMatrix4(vc.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = vc.projectionMatrix.elements;
      q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      clip.multiplyScalar(2 / clip.dot(q));
      e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
      vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
      const vh = NIGHT_U.uVH.value;
      NIGHT_U.uVH.value = h;   // 夜里的灯晕按画面高度算大小
      water.visible = false;
      renderer.setRenderTarget(rt); renderer.render(scene, vc); renderer.setRenderTarget(null);
      water.visible = true; NIGHT_U.uVH.value = vh;
    },
  };
})();

// 云：原作远景里层的外面、地平线上一条条横的云（黄昏是红橙色、太阳那边的云边被照亮；白天白灰、夜里暗蓝）
// 一圈很大的圆筒（半径 FLOOR_EDGE + 1600 m，在这一层的外面），从湖面下一点到天花板高度的 2.2 倍（从城里经过层边缘和天花板之间的缝
//   看出去，远处的云可以比天花板高）；贴一张横向拉长的噪声云图（左右接得上），慢慢往旁边飘
// 只在贴地的视角显示（俯视的两个视角藏起来，跟天花板一样）；天花板会挡住上面那段（本来就该只从层和天花板之间的缝看得到）
const CLOUDS = (() => {
  const CW = 1024, CH = 160, cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(CW, CH);
  const nz = (x, y) => fbm(x, y, 4242, 5);
  for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
    const u = i / CW, v = j / CH;   // v：0＝上面、1＝下面
    // 横着拉长（x 方向频率低）；左右接缝：两份噪声按位置交叉混合
    const fx = 0.012, fy = 0.08, n = nz(i * fx, j * fy) * (1 - u) + nz((i - CW) * fx, j * fy) * u;
    const band = Math.exp(-((v - 0.86) ** 2) / 0.004) + 0.7 * Math.exp(-((v - 0.62) ** 2) / 0.01) + 0.35 * Math.exp(-((v - 0.36) ** 2) / 0.012);   // 地平线上一条厚的、半空两条薄的
    const a = Math.max(0, Math.min(1, (n - 0.4) * 3.5)) * Math.min(1, band);
    const shade = 0.72 + 0.28 * Math.max(0, Math.min(1, (nz(i * 0.04 + 50, j * 0.15) - 0.3) * 2));
    const o = (j * CW + i) * 4;
    img.data[o] = img.data[o + 1] = img.data[o + 2] = shade * 255; img.data[o + 3] = a * 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
  const COL = {
    day: { top: '#F4F6F9', bot: '#C9D2DC', sun: '#FFF6E6', sunK: 0.25, op: 0.8 },
    dusk: { top: '#6A2C3E', bot: '#A9463A', sun: '#FFC27A', sunK: 1.3, op: 0.92 },
    night: { top: '#222C44', bot: '#2E3956', sun: '#8FA6D8', sunK: 0.2, op: 0.6 },
  };
  const U = { map: { value: tex }, uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunK: { value: 0 }, uOp: { value: 1 }, uOff: { value: 0 }, uDir: { value: new THREE.Vector2(1, 0) } };
  const R = FLOOR_EDGE + 1600, Y0 = -160;
  const geo = new THREE.CylinderGeometry(R, R, 1, 96, 1, true).translate(0, 0.5, 0);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec2 vXZ;
      void main() { vUv = uv; vXZ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform vec3 uTop, uBot, uSun; uniform float uSunK, uOp, uOff; uniform vec2 uDir;
      varying vec2 vUv; varying vec2 vXZ;
      void main() {
        vec4 t = texture2D(map, vec2(vUv.x * 3.0 + uOff, vUv.y));   // 圆筒的 uv.y 上面是 1；画布贴图翻过来以后上面那行也是 1
        float s = pow(max(dot(normalize(vXZ), uDir), 0.0), 6.0);   // 太阳那个方向
        vec3 c = mix(uBot, uTop, smoothstep(0.1, 0.8, vUv.y)) * t.r;
        c += uSun * uSunK * s * (0.35 + 0.65 * (1.0 - t.a));   // 云边（薄的地方）被太阳照亮
        gl_FragColor = vec4(c, t.a * uOp);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.position.set(FLOOR_C.x, Y0, FLOOR_C.z); m.renderOrder = -1; m.frustumCulled = false; m.visible = false;
  scene.add(m);
  let last = performance.now();
  return {
    mesh: m,
    setTime(name) {
      const c = COL[name]; U.uTop.value.set(c.top); U.uBot.value.set(c.bot); U.uSun.value.set(c.sun); U.uSunK.value = c.sunK; U.uOp.value = c.op;
      const d = TIMES[name].glow || TIMES[name].moon || TIMES[name].dir; U.uDir.value.set(d[0], d[2]).normalize();
    },
    update() {
      const now = performance.now(); U.uOff.value = (U.uOff.value + Math.min(0.1, (now - last) / 1000) * 0.0004) % 1; last = now;   // 慢慢飘（约 40 分钟一圈）
      m.visible = camLow() && camera.position.y < CEIL[LAB.v] && !params.get('noclouds');   // ?noclouds=1：检查用
      m.scale.y = CEIL[LAB.v] * 2.2 - Y0;   // 天花板换高度跟着换
    },
  };
})();
window.__fxProbe = () => ({ level: FX.level, ao: FX.ao, degraded: FX.degraded, water: WATER.active, clouds: CLOUDS.mesh.visible, shadow: SHADOW.probe(), ...FX.sceneStats() });

// ---------- 亚丝娜的家：可以走进去（2026-12-19 第 9 段；室内照原作设定集，见 asuna_home.js）----------
// 室内盖在外面那栋「亚丝娜的家」二楼里面：落地窗朝山下（四个方向挑离岩峰最远的那面），窗户开的洞看出去就是真的城
//   （外墙单面，从里面看不到）；阳台伸出外墙，外面看得到
// 步行走到房子旁边 3 m 内 → 出现「进入亚丝娜的家」按钮（或按 E）→ 站进门里；屋里走到门口那一圈、或按 E / 按钮「离开」→ 站回门外
// 屋里：挡路的是室内墙和家具（INDOOR.collide），地板是二楼高度；不能飞；数字键 / 地图快速移动会先出门
// 镜头离房子 70 m 以外不画室内（省二十几次绘制）
const HOME = (() => {
  const h = lay.asuna, hf = houseFloors(h), fy = h.base + hf.g0 + hf.FH + 0.03;   // 二楼地板
  const home = buildAsunaHome(THREE);
  // 落地窗（本地 -z）朝哪：四个方向各从窗外往外看五条视线（左右各 20 度，每米往下 0.15 m），量走多远会碰到别的房子或山坡，
  //   挑最开阔的那面（原作一出阳台就是湖）；一样开阔才看哪面背对岩峰。
  //   🔴以前只挑背对岩峰的那面：窗前 4 m 就是邻居的墙，湖只露出一角（12-19 拍图发现；现在朝湖那面五条都看出去 150 m）
  const blocked = (x, z, y) => groundH(x, z) > y || lay.houses.some((o) => {
    if (o === h || y > o.top + 3) return false;
    const c = Math.cos(o.yaw), s = Math.sin(o.yaw), dx = x - o.x, dz = z - o.z;
    return Math.abs(dx * c + dz * s) < o.w / 2 && Math.abs(-dx * s + dz * c) < o.d / 2;
  });
  let th = -h.yaw, best = -1e9;
  const views = []; let view = 0;   // 每一面平均看出去多远；选中那面的（检查用）
  for (let k = 0; k < 4; k++) {
    const t = -h.yaw + (k * Math.PI) / 2, ct = Math.cos(t), st = Math.sin(t), dx = -st, dz = -ct;   // 本地 -z 在世界的方向
    const ox = h.x - 1.5 * ct - 4.9 * st, oz = h.z + 1.5 * st - 4.9 * ct;                          // 落地窗外（本地 -1.5, -4.9）
    let free = 0;
    for (const a of [-0.35, -0.17, 0, 0.17, 0.35]) {
      const ca = Math.cos(a), sa = Math.sin(a), rx = dx * ca - dz * sa, rz = dx * sa + dz * ca;
      let d = 1;
      while (d < 150 && !blocked(ox + rx * d, oz + rz * d, fy + 1.6 - d * 0.15)) d++;
      free += d;
    }
    const away = (dx * (h.x - PEAK.x) + dz * (h.z - PEAK.z)) / Math.hypot(h.x - PEAK.x, h.z - PEAK.z);
    views.push(free / 5);
    if (free + away > best) { best = free + away; th = t; view = free / 5; }   // 开阔为主（五条加起来最多 750 m），背对岩峰（-1~1）只用来分高下
  }
  const ct = Math.cos(th), st = Math.sin(th);
  const toWorld = (lx, lz) => [h.x + lx * ct + lz * st, h.z - lx * st + lz * ct];
  const toLocal = (x, z) => { const dx = x - h.x, dz = z - h.z; return [dx * ct - dz * st, dx * st + dz * ct]; };
  home.group.position.set(h.x, fy, h.z); home.group.rotation.y = th; home.group.updateMatrixWorld(true);
  scene.add(home.group);
  // ---- 外观（2026-12-19，照原作设定集那张外观）：门前石平台 + 台阶 + 铁栏杆（栏杆板上交叉斜条）、深绿木门 + 门框 + 小三角楣、
  //   门两边各一盏壁灯（夜里亮）、阳台那扇落地窗外面补一扇外窗、窗上一片蓝紫色小遮阳篷
  //   原作的门在一楼、比街高约一米；这栋盖在坡上、室内在二楼，门外地面低 3.7 m → 平台高一些，台阶往上坡那边下去（约十二级）
  //   外墙上画的窗会跟门、外窗叠在一起 → 门和外窗后面各补一块墙色板盖住（只盖二楼那一条，不盖线脚），外墙真零件在这两格不搭（PARTS_SKIP）
  const hi = allHouses.indexOf(h);
  const ca = Math.abs(Math.cos(th + h.yaw)), sa = Math.abs(Math.sin(th + h.yaw));
  const HX = ca * h.w / 2 + sa * h.d / 2, HZ = sa * h.w / 2 + ca * h.d / 2;   // 外墙在本地 x＝±HX、z＝±HZ
  const gL = (lx, lz) => { const [x, z] = toWorld(lx, lz); return Math.max(0, groundH(x, z)); };
  const DZ = home.door.z, LX0 = HX, LX1 = HX + 1.4, LZ0 = DZ - 0.8, LZ1 = DZ + 0.8, RISE = 0.18, RUN = 0.27;
  // 台阶往哪边下：两边各试，几级就碰到地面，挑少的
  const tryDir = (dir) => {
    for (let i = 0; i < 40; i++) { const z = (dir > 0 ? LZ1 : LZ0) + dir * (i + 0.5) * RUN; if (fy - (i + 1) * RISE <= Math.max(gL(LX0 + 0.3, z), gL(LX1 - 0.3, z)) + 0.05) return i; }
    return 40;
  };
  const nUp = tryDir(1), nDn = tryDir(-1), SD = nUp <= nDn ? 1 : -1, NS = Math.min(nUp, nDn), SZ = SD > 0 ? LZ1 : LZ0;
  // 走得上去：平台＝二楼地板高；台阶＝一路斜下去，不低于地面
  STAIR_DECK = (x, z) => {
    const [lx, lz] = toLocal(x, z);
    if (lx < LX0 || lx > LX1) return null;
    if (lz >= LZ0 && lz <= LZ1) return fy;
    const s = (lz - SZ) * SD;
    if (s < 0 || s > NS * RUN) return null;
    return Math.max(gL(lx, lz), fy - (s / RUN) * RISE);
  };
  const WX0 = -2.4, WX1 = -0.6, wcx = (WX0 + WX1) / 2, wwd = WX1 - WX0, WTOP = 2.45;   // 外窗（跟室内落地窗对齐）
  // 外墙上的开口（门、外窗）：在哪面墙、沿墙 u 在哪；外墙真零件让开的范围 skip；补墙板要盖的范围（沿墙从开口中心走 a 到 b，室内本地）
  //   补墙板要把让开那几格「墙上画的窗」整格盖住（窗最宽 ±0.62，盖到 ±0.75）：🔴以前只盖开口两边，隔壁格画的窗露出一小条竖线
  //   格子排法跟 PARTS 的 wallParts 一样：两边各留 0.5 m、约 2.7 m 一格
  const wallOf = (ilx, ilz) => {
    const [x, z] = toWorld(ilx, ilz), c = Math.cos(h.yaw), s = Math.sin(h.yaw), dx = x - h.x, dz = z - h.z, hx = dx * c + dz * s, hz = -dx * s + dz * c;
    return Math.abs(Math.abs(hz) - h.d / 2) < Math.abs(Math.abs(hx) - h.w / 2) ? [hz > 0 ? 0 : 1, hx] : [hx > 0 ? 2 : 3, hz];
  };
  const bayCenters = (wi) => { const W = wi < 2 ? h.w : h.d, n = Math.max(1, Math.floor((W - 1) / 2.7)), bw = (W - 1) / n; return Array.from({ length: n }, (_, bi) => -W / 2 + 0.5 + (bi + 0.5) * bw); };
  function opening(ilx, ilz, along, open) {
    const [wi, u] = wallOf(ilx, ilz), [, u1] = wallOf(ilx + along[0], ilz + along[1]), sg = Math.sign(u1 - u) || 1, W = wi < 2 ? h.w : h.d;
    const skip = [u - open - 0.4, u + open + 0.4];
    let lo = u - open - 0.3, hi = u + open + 0.3;
    for (const uc of bayCenters(wi)) if (uc + 1.05 > skip[0] && uc - 1.05 < skip[1]) { lo = Math.min(lo, uc - 0.75); hi = Math.max(hi, uc + 0.75); }
    lo = Math.max(lo, -W / 2 + 0.05); hi = Math.min(hi, W / 2 - 0.05);
    const a = (lo - u) * sg, b = (hi - u) * sg;
    return { ilx, ilz, wi, u, skip, lo, hi, from: Math.min(a, b), to: Math.max(a, b) };
  }
  const OPENINGS = [opening(HX, DZ, [0, 1], 1.0), opening(wcx, -HZ, [1, 0], wwd / 2 + 0.3)];   // 门（连壁灯 ±1.0）、外窗（连遮阳篷）
  {
    const P = { stone: [], trim: [], iron: [], door: [], lamp: [], glass: [], awning: [], wall: [] };
    const BOX = new THREE.BoxGeometry(1, 1, 1), PL = new THREE.PlaneGeometry(1, 1);
    const box = (list, sx, sy, sz, x, y, z, o = {}) => list.push({ geo: BOX, pos: [x, y, z], scale: [sx, sy, sz], ...o });   // y＝中心
    const gmin = (lx0, lx1, lz0, lz1) => Math.min(gL(lx0, lz0), gL(lx1, lz0), gL(lx0, lz1), gL(lx1, lz1), gL((lx0 + lx1) / 2, (lz0 + lz1) / 2));
    // 平台（石砌、一直到地面）+ 上面一块稍大的盖板
    const pb = gmin(LX0, LX1, LZ0, LZ1) - 0.4;
    box(P.stone, LX1 - LX0, fy - pb, LZ1 - LZ0, (LX0 + LX1) / 2, (fy + pb) / 2, (LZ0 + LZ1) / 2);
    box(P.trim, LX1 - LX0 + 0.08, 0.08, LZ1 - LZ0 + 0.08, (LX0 + LX1) / 2 + 0.04, fy - 0.04, (LZ0 + LZ1) / 2);
    // 台阶
    for (let i = 0; i < NS; i++) {
      const za = SZ + SD * i * RUN, zb = SZ + SD * (i + 1) * RUN, top = fy - (i + 1) * RISE, bot = gmin(LX0, LX1, Math.min(za, zb), Math.max(za, zb)) - 0.4;
      box(P.stone, LX1 - LX0, top - bot, RUN, (LX0 + LX1) / 2, (top + bot) / 2, (za + zb) / 2);
    }
    // 铁栏杆：平台外缘、平台另一头各一块（上下横杆 + 交叉斜条 + 两头柱子）；台阶外缘一条跟著斜的扶手 + 柱子
    //   斜条先竖著、再绕 x（沿 z 的板）或绕 z（沿 x 的板）倒下去（mergeParts 的旋转是先 Y 后 X：先转方向再倒，会变成绕自己转、斜条成了横的）
    const RX = LX1 - 0.03, FAR = SD > 0 ? LZ0 + 0.03 : LZ1 - 0.03;
    const panel = (alongZ, c0, a0, a1) => {
      const len = a1 - a0, mid = (a0 + a1) / 2, tilt = Math.PI / 2 - Math.atan2(0.87, len), diag = Math.hypot(len, 0.87);
      const at = (u) => (alongZ ? [c0, u] : [u, c0]);
      const [mx, mz] = at(mid);
      for (const y of [fy + 0.08, fy + 0.95]) box(P.iron, alongZ ? 0.04 : len, 0.04, alongZ ? len : 0.04, mx, y, mz);
      for (const sg of [1, -1]) box(P.iron, 0.025, diag, 0.025, mx, fy + 0.515, mz, alongZ ? { rx: sg * tilt } : { rz: sg * tilt });
      for (const u of [a0, a1]) { const [x, z] = at(u); box(P.iron, 0.05, 0.95, 0.05, x, fy + 0.475, z); }
    };
    panel(true, RX, LZ0 + 0.03, LZ1 - 0.03);
    panel(false, FAR, LX0 + 0.05, RX);
    if (NS > 0) {
      const z0 = SZ, z1 = SZ + SD * NS * RUN, y0 = fy + 0.95, y1 = fy - NS * RISE + 0.95, L = Math.hypot(z1 - z0, y1 - y0);
      box(P.iron, 0.045, 0.045, L, RX, (y0 + y1) / 2, (z0 + z1) / 2, { rx: SD * Math.atan2(y0 - y1, Math.abs(z1 - z0)) });
      for (let i = 2; i < NS; i += 3) { const top = fy - (i + 1) * RISE, z = SZ + SD * (i + 0.5) * RUN; box(P.iron, 0.04, 0.95, 0.04, RX, top + 0.475, z); }
    }
    // 门：墙色板（盖住墙上画的窗）→ 门框、三角楣 → 深绿门板（只朝外一面：从屋里看不到）
    const wallTop = fy + houseFloors(h).FH - 0.25;
    { const o = OPENINGS[0]; P.wall.push({ geo: PL, pos: [HX + 0.012, (fy + 0.2 + wallTop) / 2, DZ + (o.from + o.to) / 2], scale: [o.to - o.from, wallTop - fy - 0.2, 1], ry: Math.PI / 2 }); }
    P.door.push({ geo: PL, pos: [HX + 0.025, fy + 1.075, DZ], scale: [1.0, 2.15, 1], ry: Math.PI / 2 });
    for (const s of [-1, 1]) box(P.trim, 0.12, 2.3, 0.12, HX + 0.06, fy + 1.15, DZ + s * 0.56);
    box(P.trim, 0.14, 0.12, 1.36, HX + 0.07, fy + 2.3, DZ);
    const tri = new THREE.Shape(); tri.moveTo(-0.78, 0); tri.lineTo(0.78, 0); tri.lineTo(0, 0.36); tri.closePath();
    P.trim.push({ geo: new THREE.ExtrudeGeometry(tri, { depth: 0.16, bevelEnabled: false }).translate(0, 0, -0.08), pos: [HX + 0.09, fy + 2.36, DZ], ry: Math.PI / 2 });
    // 壁灯：门两边各一盏（铁托架 + 灯罩 + 发光的灯）
    for (const s of [-1, 1]) {
      const z = DZ + s * 0.9;
      box(P.iron, 0.24, 0.03, 0.03, HX + 0.12, fy + 2.0, z);
      box(P.lamp, 0.15, 0.24, 0.15, HX + 0.22, fy + 1.86, z);
      box(P.iron, 0.2, 0.04, 0.2, HX + 0.22, fy + 2.0, z);
    }
    // 阳台那扇落地窗外面：墙色板 → 窗框 → 玻璃（只朝外，夜里亮）→ 蓝紫色小遮阳篷（斜板 + 前面一条垂边）
    { const o = OPENINGS[1]; P.wall.push({ geo: PL, pos: [wcx + (o.from + o.to) / 2, (fy + 0.2 + wallTop) / 2, -HZ - 0.012], scale: [o.to - o.from, wallTop - fy - 0.2, 1], ry: Math.PI }); }
    P.glass.push({ geo: PL, pos: [wcx, fy + WTOP / 2, -HZ - 0.022], scale: [wwd, WTOP, 1], ry: Math.PI });
    for (const x of [WX0 - 0.05, wcx, WX1 + 0.05]) box(P.trim, 0.1, WTOP, 0.1, x, fy + WTOP / 2, -HZ - 0.05);
    box(P.trim, wwd + 0.3, 0.12, 0.12, wcx, fy + WTOP + 0.06, -HZ - 0.06);
    box(P.awning, wwd + 0.5, 0.04, 0.78, wcx, fy + WTOP + 0.3, -HZ - 0.36, { rx: -0.42 });
    box(P.awning, wwd + 0.5, 0.2, 0.03, wcx, fy + WTOP + 0.04, -HZ - 0.72);
    const wc = new THREE.Color(HOUSE_COL[hi * 3], HOUSE_COL[hi * 3 + 1], HOUSE_COL[hi * 3 + 2]);
    const MATS = {
      stone: new THREE.MeshStandardMaterial({ color: '#D8CDB8', roughness: 0.9 }), trim: new THREE.MeshStandardMaterial({ color: '#EEE9DE', roughness: 0.8 }),
      iron: new THREE.MeshStandardMaterial({ color: '#26282C', roughness: 0.6, metalness: 0.3 }), door: new THREE.MeshStandardMaterial({ color: '#2F5F55', roughness: 0.7 }),
      lamp: new THREE.MeshStandardMaterial({ color: '#4A3E2A', emissive: '#FFC979', emissiveIntensity: 0.2 }),
      glass: new THREE.MeshStandardMaterial({ color: '#2C3540', roughness: 0.25, metalness: 0.2, emissive: '#F2BE78', emissiveIntensity: 0 }),
      awning: new THREE.MeshStandardMaterial({ color: '#4B4E86', roughness: 0.9 }), wall: new THREE.MeshStandardMaterial({ color: wc, roughness: 0.95 }),
    };
    NIGHT.glowMats.push([MATS.lamp, 0.2, 1.6], [MATS.glass, 0, 0.55]);   // 夜里：壁灯亮、屋里的灯从窗透出来
    const ext = new THREE.Group(); ext.position.set(h.x, 0, h.z); ext.rotation.y = th;
    for (const [k, list] of Object.entries(P)) {
      if (!list.length) continue;
      const m = new THREE.Mesh(mergeParts(list), MATS[k]); m.castShadow = k === 'stone' || k === 'awning'; m.receiveShadow = true; ext.add(m);
    }
    scene.add(ext); ext.updateMatrixWorld(true);
    EXT = { ext, MATS, NS, SD, HX, HZ, LZ0, LZ1, land: [(LX0 + LX1) / 2, DZ], foot: [(LX0 + LX1) / 2, SZ + SD * (NS * RUN + 1.2)] };
  }
  // 外墙真零件在门、外窗那两格不搭（PARTS_SKIP：哪栋哪面墙 → [沿墙 u 从哪, 到哪, 第几层]）
  for (const o of OPENINGS) { const key = hi * 4 + o.wi; PARTS_SKIP.set(key, [...(PARTS_SKIP.get(key) || []), [o.skip[0], o.skip[1], 1]]); }
  PARTS.forget(hi);
  // 检查用：门、外窗那两格附近（水平 0.9 m 内、二楼地板到 2.6 m 高）还有几个外墙零件（应该 0）
  const partsNear = (o) => {
    const B = PARTS.wallParts(hi, o.wi).box, [wx, wz] = toWorld(o.ilx, o.ilz);
    let n = 0;
    for (let i = 0; i < B.length; i += 20) if (Math.hypot(B[i + 12] - wx, B[i + 14] - wz) < 0.9 && B[i + 13] > fy && B[i + 13] < fy + 2.6) n++;
    return n;
  };
  const RAD = 0.3, [X0, Z0, X1, Z1] = home.bounds;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const indoor = {
    floorY: fy,
    // 外墙：夹在室内范围里（贴着墙滑）
    collide(x, z) { const [lx, lz] = toLocal(x, z); return toWorld(clamp(lx, X0 + RAD, X1 - RAD), clamp(lz, Z0 + RAD, Z1 - RAD)); },
    // 室内墙、家具：落脚处（留 RAD）碰到就不能走；WALK 会改试只走 x / 只走 z，都不行就站着
    //   🔴别改回「把人推出去」：缝比人窄时推出这件又推进那件，会卡进家具里（12-19 乱走 2700 步有 294 步在家具里）
    free(x, z) { const [lx, lz] = toLocal(x, z); return !home.colliders.some(([a, b, c, d]) => lx > a - RAD && lx < c + RAD && lz > b - RAD && lz < d + RAD); },
  };
  const btn = document.getElementById('homeBtn');
  const label = (inside) => { btn.textContent = inside ? (LANG === 'en' ? 'Leave (E)' : '離開（E）') : (LANG === 'en' ? "Enter Asuna's House (E)" : '進入亞絲娜的家（E）'); };
  // 离房子外墙多远（水平）
  const wallDist = (x, z) => {
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw), dx = x - h.x, dz = z - h.z;
    const ax = Math.abs(dx * c + dz * s) - h.w / 2, az = Math.abs(-dx * s + dz * c) - h.d / 2;
    return Math.hypot(Math.max(0, ax), Math.max(0, az));
  };
  const yawOf = ([dx, dz]) => { const wx = dx * ct + dz * st, wz = -dx * st + dz * ct; return Math.atan2(-wx, -wz); };   // 本地方向 → WALK 的 yaw
  function enter() {
    if (!WALK.on || WALK.mode !== 'walk' || INDOOR) return false;
    INDOOR = indoor;
    const [x, z] = toWorld(home.spawn.x, home.spawn.z);
    WALK.teleport(x, z, yawOf(home.spawn.dir), fy);
    PARTS.rebuild(camera.position);   // 镜头在屋里：四面外墙都背对镜头，亚丝娜家自己的外墙零件就不搭（不然门外搭的窗框、百叶挡在室内窗外）
    document.body.classList.add('indoor'); label(true);
    return true;
  }
  // 出门：站到门外（本地 +x 那面外墙再往外 2 m，找最近能站的地方），面朝外
  function leave(place = true) {
    if (!INDOOR) return false;
    INDOOR = null;
    document.body.classList.remove('indoor'); label(false);
    if (place) {
      const [ox, oz] = toWorld(EXT.land[0], EXT.land[1]);   // 站到门前平台上、面朝台阶
      WALK.teleport(ox, oz, yawOf([0, EXT.SD]), null);
    }
    PARTS.rebuild(camera.position);   // 出门：外墙零件搭回来
    return true;
  }
  btn.addEventListener('click', () => { if (INDOOR) leave(); else enter(); });
  addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'e' || e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest('input, select, textarea, dialog'))) return;
    if (INDOOR) leave(); else if (btn.classList.contains('show')) enter();
  });
  let lastTime = null;
  return {
    toLocal, toWorld, fy, home, enter, leave,
    update() {
      if (state.time !== lastTime) { lastTime = state.time; home.setTime(state.time); }
      home.group.visible = !!INDOOR || camera.position.distanceTo(home.group.position) < 70;
      if (INDOOR) {
        if (!WALK.on) { leave(false); return; }
        const [lx, lz] = toLocal(camera.position.x, camera.position.z);
        if (Math.hypot(lx - home.exit.x, lz - home.exit.z) < home.exit.r) leave();
        else btn.classList.add('show');
        return;
      }
      const near = WALK.on && WALK.mode === 'walk' && wallDist(camera.position.x, camera.position.z) < 3;
      if (near !== btn.classList.contains('show')) { btn.classList.toggle('show', near); if (near) label(false); }
    },
    probe() {
      const [lx, lz] = toLocal(camera.position.x, camera.position.z);
      return { indoor: !!INDOOR, views, view, lx, lz,
        ext: { NS: EXT.NS, SD: EXT.SD, HX: EXT.HX, LZ: [EXT.LZ0, EXT.LZ1], landL: EXT.land, footL: EXT.foot, lampI: EXT.MATS.lamp.emissiveIntensity, doorParts: partsNear(OPENINGS[0]), winParts: partsNear(OPENINGS[1]) }, eye: camera.position.y, fy, bounds: home.bounds, colliders: home.colliders, exit: home.exit, visible: home.group.visible, btn: btn.classList.contains('show') ? btn.textContent : '' };
    },
  };
})();
window.__homeProbe = () => HOME.probe();
window.__homeToLocal = (x, z) => HOME.toLocal(x, z);
window.__homeYawTo = (lx, lz) => { const [x, z] = HOME.toWorld(lx, lz), c = camera.position; return Math.atan2(-(x - c.x), -(z - c.z)); };   // 检查用：从现在的位置朝室内某一点的 yaw
window.__homeWalkTo = (lx, lz) => { const [x, z] = HOME.toWorld(lx, lz); WALK.teleport(x, z, WALK.pos[2], INDOOR ? HOME.fy : null); };   // 拍图用：站到室内某一点（本地座标）
window.__homeToWorld = (lx, lz) => HOME.toWorld(lx, lz);   // 拍图用：室内本地座标 → 世界座标

// ---------- V 键：轮流切换预设的好看取景点（2026-12-19 第 9 段，对照第 41 层的 V）----------
// 每一个：[名字, 'walk' / 'fly', 站的 x, z, 看的 x, y, z, （飞的话）眼睛高度]；步行的会找最近能站的地方、眼睛＝地面 + 1.7
// 看的点决定朝哪、抬头低头多少；切过去时上方中间跳出名字 2 秒
const VIEWPOINTS = [
  ['碼頭・夕陽與湖心城', 'walk', PLAZA.x + PLAZA.r + PIER.len - 8, PLAZA.z, -100, 60, -720],
  ['轉移門廣場', 'walk', PLAZA.x - 16, PLAZA.z, PLAZA.x + 400, 20, PLAZA.z],
  ['主街・往城堡', 'walk', -8, -400, -30, 40, -600],
  ['城門下', 'walk', -28.6, -582.7, -42, 60, -716],
  ['城門上空・看城堡', 'fly', UG.x + (UG.x - CG.x) * 0.25, UG.z + (UG.z - CG.z) * 0.25, CASTLE.x, CASTLE.y + 25, CASTLE.z, 45],   // 站在天阶中间仰头会被最上面那段陡坡挡住
  // 亚丝娜家：飞在落地窗外 19 m、比二楼地板高 2.5 m，看阳台那面（门口贴着墙仰头只看到一片墙）
  (() => { const [x, z] = HOME.toWorld(-1.5, -19), [lx, lz] = HOME.toWorld(-1.5, -4); return ['亞絲娜的家・陽台', 'fly', x, z, lx, HOME.fy + 2, lz, HOME.fy + 2.5 - Math.max(0, groundH(x, z))]; })(),
  ['湖濱街', 'walk', 296.3, -367.8, 200, 10, -340],
  ['湖上看城', 'fly', 150, -60, 0, 60, -520, 8],
  ['岩峰上看城和湖', 'fly', PEAK.x + 20, PEAK.z + 60, 0, 0, -300, 80],   // 离地 80 m（天花板 450 m，飞不高过 420）
  ['往迷宮區', 'fly', 1500, -560, 2120, 260, -560, 40],
  ['夕暮沙灘・岩拱', 'fly', ARCH.x - 40, ARCH.z - 40, ARCH.x, 12, ARCH.z, 6],   // 拱门两边是湖：站不住，飞在湖上 6 m、从西北边 55 m 外看（夕阳从拱门里透过来）
  ['城門上空・往下看主街', 'fly', -30, -620, -5, 10, -320, 50],
];
Object.assign(EN, {
  '碼頭・夕陽與湖心城': 'Pier · sunset over the lake castle', '轉移門廣場': 'Teleport Gate Plaza', '主街・往城堡': 'Main Street toward the castle', '城門下': 'Under the Upper Gate',
  '城門上空・看城堡': 'The castle from above the Upper Gate', '亞絲娜的家・陽台': "Asuna's House · balcony side", '湖濱街': 'Lakeside Street', '湖上看城': 'The city from the lake',
  '岩峰上看城和湖': 'From the Rock Peak', '往迷宮區': 'Toward the Labyrinth', '夕暮沙灘・岩拱': 'Dusk Beach · Rock Arch', '城門上空・往下看主街': 'Main Street from above the Upper Gate',
});
const VP = (() => {
  let k = -1, timer = 0;
  const toast = document.getElementById('toast');
  function go(i) {
    k = ((i % VIEWPOINTS.length) + VIEWPOINTS.length) % VIEWPOINTS.length;
    const [name, mode, x, z, lx, ly, lz, fy] = VIEWPOINTS[k];
    if (INDOOR) HOME.leave(false);
    const yaw = Math.atan2(-(lx - x), -(lz - z));
    if (mode === 'walk') {
      const stp = WALK.standAt(x, z, 60) || [x, z];
      const eye = Math.max(0, groundH(stp[0], stp[1])) + 1.7, pitch = Math.atan2(ly - eye, Math.hypot(lx - stp[0], lz - stp[1]));
      WALK.enter([stp[0], stp[1], Math.atan2(-(lx - stp[0]), -(lz - stp[1])), undefined, pitch], 'walk');
    } else {
      const y = Math.max(0, groundH(x, z)) + fy, pitch = Math.atan2(ly - y, Math.hypot(lx - x, lz - z));
      WALK.enter([x, z, yaw, y, pitch], 'fly');
    }
    toast.textContent = `${k + 1} / ${VIEWPOINTS.length}　${T(name)}`;
    toast.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => toast.classList.remove('show'), 2000);
  }
  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, select, textarea, dialog')) return;
    if (e.key.toLowerCase() === 'v' && !e.ctrlKey && !e.metaKey) go(k + (e.shiftKey ? -1 : 1));   // Shift + V 往回
  });
  return { go, get k() { return k; } };
})();
window.__vpGo = (i) => VP.go(i);

// ---------- 素材图鉴（2026-12-19 第 9 段，对照第 41 层的 showcase）----------
// 第 41 层是把每个模型单独摆在台子上看（它的模型本来就拆成一件件）；第 61 层的东西都直接盖在城里，
//   所以图鉴做成「在城里看实物」：点一项，镜头飞到城里一件真的东西旁边，慢慢绕著转（船跟著开、行人跟著走、亚丝娜家看室内）。
//   好处：图鉴跟地图永远一致，不用另外维护一份模型。
// G 键或「图鉴」按钮开关；[ ] 上一项 / 下一项；拖动、滚轮就停下自动转（照平常那样拖著看）；Esc 关掉、回到原来的视角和时间
// ?gallery=1 一打开就开图鉴；?gallery=<id> 直接看那一项（拍图、检查用）
const GALLERY = (() => {
  const panel = document.getElementById('gallery'), list = document.getElementById('galList'), search = document.getElementById('galSearch');
  const infoB = document.querySelector('#galInfo b'), infoP = document.querySelector('#galInfo p');
  const gH = (x, z) => Math.max(0, groundH(x, z));
  const inHouse = (x, z, y) => allHouses.some((o) => {
    if (y > o.top + 4) return false;
    const c = Math.cos(o.yaw), s = Math.sin(o.yaw), dx = x - o.x, dz = z - o.z;
    return Math.abs(dx * c + dz * s) < o.w / 2 + 0.5 && Math.abs(-dx * s + dz * c) < o.d / 2 + 0.5;
  });
  const clear = (x, y, z) => y > gH(x, z) + 1.5 && !inHouse(x, z, y);
  const norm = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
  const nearest = (arr, x, z) => arr.reduce((b, o) => ((o.x - x) ** 2 + (o.z - z) ** 2 < (b.x - x) ** 2 + (b.z - z) ** 2 ? o : b));
  // 镜头的三种走法：orbit＝绕著一个点转；sway＝站在墙前左右慢慢晃；fixed＝不动；follow＝绕著会动的东西（船、人）转
  const orbit = (target, r, h, o = {}) => ({ mode: 'orbit', target, r, h, ...o });
  const fixed = (cam, look) => ({ mode: 'fixed', cam, look });
  const follow = (fn, r, h, o = {}) => ({ mode: 'follow', fn, r, h, ...o });
  // 找一面墙：从主街那一带由近到远，合 pred 的墙、墙前 dist m 的镜头位置是空的（不在别的房子里、不在地下）
  function wallShot(pred, dy, dist, ref = [10, -430]) {
    const order = allHouses.map((h, hi) => [hi, (h.x - ref[0]) ** 2 + (h.z - ref[1]) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, 200);
    for (const [hi] of order) {
      const h = allHouses[hi];
      if (!h.floors || h.kind === 'asuna') continue;   // 小屋、码头、平台没有窗
      const c = Math.cos(h.yaw), sn = Math.sin(h.yaw), { g0, FH } = houseFloors(h);
      for (let wi = 0; wi < 4; wi++) {
        const P = PARTS.wallParts(hi, wi);
        if (!pred(P)) continue;
        const lx = wi === 2 ? 1 : wi === 3 ? -1 : 0, lz = wi === 0 ? 1 : wi === 1 ? -1 : 0, nx = lx * c - lz * sn, nz = lx * sn + lz * c, half = wi < 2 ? h.d / 2 : h.w / 2;
        const wx = h.x + nx * half, wz = h.z + nz * half, ty = h.base + g0 + FH * dy;
        // 镜头会左右晃 ±0.45 弧度：正前方和两边晃到的地方都要空（🔴以前只查正前方，晃到边上钻进隔壁房子）
        const ok = [-0.45, 0, 0.45].every((ang) => { const c2 = Math.cos(ang), s2 = Math.sin(ang), dx = nx * c2 - nz * s2, dz = nx * s2 + nz * c2; return [0.35, 0.7, 1].every((f) => clear(wx + dx * dist * f, ty + 1, wz + dz * dist * f)); });
        if (ok) return { mode: 'sway', target: [wx, ty, wz], n: [nx, nz], dist, hi, wi };
      }
    }
    return orbit([0, 60, -500], 200, 80);   // 找不到（不该发生）：看整座城
  }
  // 老虎窗：尖顶房子前后两面屋顶上；从那面斜上方看
  function dormerShot(ref = [10, -430]) {
    const order = allHouses.map((h, hi) => [hi, (h.x - ref[0]) ** 2 + (h.z - ref[1]) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, 200);
    for (const [hi] of order) {
      const h = allHouses[hi];
      if (!HOUSE_ROOF[hi] || h.kind === 'asuna' || !PARTS.roofParts(hi)) continue;
      for (const sg of [1, -1]) {
        const nx = -Math.sin(h.yaw) * sg, nz = Math.cos(h.yaw) * sg, d = h.d / 2 + 14;
        const cam = [h.x + nx * d, h.top + 9, h.z + nz * d];
        if (clear(...[cam[0], cam[1], cam[2]])) return fixed(cam, [h.x + nx * h.d * 0.2, h.top + 1.5, h.z + nz * h.d * 0.2]);
      }
    }
    return orbit([0, 60, -500], 200, 80);
  }
  // 船：BOATS.now() 第 i 艘现在在哪
  const boat = (pred) => { const i = BOATS.now().findIndex(pred); return () => { const b = BOATS.now()[i]; return b ? [b.x, 1.6, b.z] : null; }; };
  // 行人：主街上、夜里也在的那种（show 小），离主街中段最近的
  const walker = () => {
    PEOPLE.sample();   // 让每个人先摆到现在的位置
    const cand = PEOPLE.people.filter((p) => p.rd.kind === 'avenue' && p.show < 0.3 && p.x !== undefined);
    if (!cand.length) return () => null;
    const p = nearest(cand, -10, -420);
    return () => [p.x, p.y + 1.1, p.z];
  };
  // 室内：亚丝娜家的本地座标（x 右、z 前、y 离二楼地板多高）
  const room = (c, l) => () => { const [cx, cz] = HOME.toWorld(c[0], c[2]), [lx, lz] = HOME.toWorld(l[0], l[2]); return fixed([cx, HOME.fy + c[1], cz], [lx, HOME.fy + l[1], lz]); };
  const PIER_END = () => [PLAZA.x + PLAZA.r + PIER.len - 8, PLAZA.z];
  // 一棵树：岛上（离岛中心 700 m 内）周围最空的那棵，绕一圈 8 个位置镜头都是空的（🔴以前挑最密那片里的，镜头钻进旁边的树冠，满屏一片绿）
  function treeShot(type, kr, kh) {
    const ts = lay.trees.filter((o) => o.type === type && Math.hypot(o.x - IC.x, o.z - IC.z) < 700).map((t) => {
      let m = 1e9; for (const o of lay.trees) if (o !== t) m = Math.min(m, (o.x - t.x) ** 2 + (o.z - t.z) ** 2);
      return [t, Math.sqrt(m)];
    }).sort((a, b) => b[1] - a[1]);
    for (const [t, gap] of ts) {
      const y = islandH(t.x, t.z), r = t.s * kr, h = t.s * kh;
      if (gap < r * 0.6) break;
      let ok = true; for (let i = 0; i < 8 && ok; i++) { const a = (i / 8) * Math.PI * 2, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r; ok = clear(x, Math.max(y + t.s * 0.8 + h, gH(x, z) + 2), z); }
      if (ok) return orbit([t.x, y + t.s * 0.8, t.z], r, h);
    }
    const t = ts[0][0], y = islandH(t.x, t.z); return orbit([t.x, y + t.s * 0.8, t.z], t.s * kr, t.s * kh);
  }
  const ITEMS = [
    { id: 'house', cat: '建築', name: '民房', en: 'Town house', desc: '城裡最多的房子：白牆、四坡屋頂，三到六層；整城一千七百多棟，高矮、屋頂顏色各不同。遠處牆上的窗是畫的，走近了換成真的窗框（見「零件」）。',
      pick: () => { const h = nearest(allHouses.filter((o) => o.floors >= 4 && o.roof === 'hip' && o.kind !== 'asuna'), 60, -430); return orbit([h.x, h.top - 4, h.z], 30, 12); } },
    { id: 'asuna', cat: '建築', name: '亞絲娜的家', en: "Asuna's House", desc: '原作亞絲娜在賽爾姆堡的家。朝湖那面二樓有陽台；可以走進去（步行到門口按 E），室內在「室內」那一類。',
      pick: () => { const h = lay.asuna; return orbit([h.x, h.top - 5, h.z], 34, 9); } },
    { id: 'castle', cat: '建築', name: '城堡', en: 'Castle', desc: '島頂上的城堡，從主街盡頭的城門、天階上去。', pick: () => orbit([CASTLE.x, CASTLE.y + 30, CASTLE.z], 190, 60, { spin: 0.07 }) },
    { id: 'gate', cat: '建築', name: '城門', en: 'Upper Gate', desc: '主街盡頭往城堡的城門，後面接天階。',
      pick: () => { const g = gH(UG.x, UG.z), d = norm(UG.x - CG.x, UG.z - CG.z); return fixed([UG.x + d[0] * 48, gH(UG.x + d[0] * 48, UG.z + d[1] * 48) + 9, UG.z + d[1] * 48], [UG.x, g + 12, UG.z]); } },
    { id: 'watergate', cat: '建築', name: '水門', en: 'Water Gate', desc: '主街下面、臨湖城牆上的水門；碼頭的渡船開到這裡。',
      pick: () => { const d = norm(WG.x - IC.x, WG.z - IC.z); return fixed([WG.x + d[0] * 110, 16, WG.z + d[1] * 110], [WG.x, 9, WG.z]); } },
    { id: 'wall', cat: '建築', name: '臨湖城牆和塔樓', en: 'Lakeside wall & towers', desc: '沿著湖岸一圈的白石城牆，每隔約六十米一座圓塔、石板尖頂。',
      pick: () => { const t = nearest(lay.towers, WG.x + 180, WG.z), d = norm(t.x - IC.x, t.z - IC.z); return fixed([t.x + d[0] * 85, 22, t.z + d[1] * 85], [t.x, 10, t.z]); } },
    { id: 'plaza', cat: '建築', name: '轉移門廣場', en: 'Teleport Gate Plaza', desc: '湖上的圓形廣場：中間是轉移門，外圈拱廊；碼頭從這裡出發。', pick: () => orbit([PLAZA.x, (PLAZA.y || 0) + 6, PLAZA.z], PLAZA.r * 1.3, 30, { spin: 0.07 }) },
    { id: 'pier', cat: '建築', name: '碼頭', en: 'Pier', desc: '廣場往湖心城伸出去的長碼頭；渡船在盡頭靠岸。', pick: () => { const [x, z] = PIER_END(); return orbit([x, 2, z], 55, 16); } },
    { id: 'labyrinth', cat: '建築', name: '迷宮區', en: 'Labyrinth', desc: '東邊小島上的迷宮區：一根頂到上一層的巨柱。', pick: () => orbit([PILLAR.x, 170, PILLAR.z], 560, 60, { spin: 0.05 }) },
    { id: 'window', cat: '零件', name: '方窗：窗框、窗楣、窗台、百葉、花箱', en: 'Square windows: frames, lintels, sills, shutters, flower boxes', desc: '鏡頭附近的房子才搭真零件（八十米內）；百葉一對打開貼在牆上，每棟一種顏色。', pick: () => wallShot((P) => !P.isArch && P.nShut > 0 && P.flower.length > 0, 1.5, 11) },
    { id: 'archwin', cat: '零件', name: '拱窗：半圓拱框、拱心石', en: 'Arched windows', desc: '一半的房子是拱窗，拱頂中間一塊拱心石。', pick: () => wallShot((P) => P.isArch, 1.5, 11) },
    { id: 'balcony', cat: '零件', name: '小陽台：石板、鐵欄杆', en: 'Small balconies', desc: '二樓以上一成多的窗是落地窗加小陽台。', pick: () => wallShot((P) => P.nBalc > 0, 1.6, 13) },
    { id: 'stairs', cat: '零件', name: '門口台階', en: 'Doorsteps', desc: '坡道上門口比路高的，搭幾級石台階到門底。', pick: () => wallShot((P) => P.nStairs > 0, 0.3, 9) },
    { id: 'dormer', cat: '零件', name: '老虎窗', en: 'Dormers', desc: '尖頂房子前後兩面屋頂上開一到三個小窗。', pick: () => dormerShot() },
    { id: 'lamps', cat: '零件', name: '壁燈和路燈（夜裡）', en: 'Wall & street lamps (night)', desc: '夜裡主街兩邊牆上的燈、路燈，照在地上一圈圈的光。', time: 'night',
      pick: () => fixed([-4, gH(-4, -342) + 12, -342], [-37, gH(-37, -660) + 72, -660]) },
    { id: 'tree', cat: '自然', name: '圓樹', en: 'Round tree', desc: '一根樹幹加三團樹冠（一大兩小、高低不一）。',
      pick: () => treeShot('round', 4, 0.8) },
    { id: 'conifer', cat: '自然', name: '針葉樹', en: 'Conifer', desc: '細長的深綠針葉樹：一根樹幹加上下兩層圓錐。',
      pick: () => treeShot('conifer', 5, 1.2) },
    { id: 'arch', cat: '自然', name: '夕暮沙灘的岩拱', en: 'Rock arch', desc: '西邊沙灘上的天然岩拱。', pick: () => orbit([ARCH.x, 14, ARCH.z], 85, 10, { spin: 0.08 }) },
    { id: 'peak', cat: '自然', name: '岩峰', en: 'Rock Peak', desc: '城堡後面的岩峰，島上最高的地方。', pick: () => orbit([PEAK.x, gH(PEAK.x, PEAK.z) - 90, PEAK.z], 540, 50, { spin: 0.05 }) },
    { id: 'islet', cat: '自然', name: '湖上的小島', en: 'Islet', desc: '湖上散著的小島，有的上面有小屋和樹。',
      pick: () => { const isl = islets.filter((i) => !i.v).sort((a, b) => (b.huts || []).length - (a.huts || []).length || b.R - a.R)[0];   // 小屋最多那座（最大那座是岩拱的沙滩，跟「岩拱」重复）
        return orbit([isl.x, 4, isl.z], isl.R * 2.4, isl.R * 0.5, { spin: 0.08 }); } },
    { id: 'sail', cat: '湖上', name: '帆船', en: 'Sailboat', desc: '湖上繞圈的白帆小船，後面拖一道白浪。', pick: () => follow(boat((b) => b.kind === 'loop' && b.sail), 16, 6) },
    { id: 'ferry', cat: '湖上', name: '渡船', en: 'Ferry', desc: '碼頭到水門的渡船，沿航線來回，兩頭各停二十五秒。', pick: () => follow(boat((b) => b.kind === 'route' && b.s > 1), 26, 9) },
    { id: 'rowboat', cat: '湖上', name: '租的小船', en: 'Rental boat', desc: '水門港到針葉島的小船，沒有帆。', pick: () => follow(boat((b) => b.kind === 'route' && b.s < 1), 12, 5) },
    { id: 'people', cat: '人', name: '行人', en: 'Pedestrian', desc: '主街、橫街、湖濱街上走來走去的人；夜裡少一點。', pick: () => follow(walker(), 6, 1.2, { spin: 0.2 }) },
    { id: 'living', cat: '室內', name: '亞絲娜的家・客廳', en: 'Living room', desc: '照原作設定集：壁爐、白色扶手椅、綠地毯、拱頂落地窗和弧形天花板。', pick: room([1.0, 1.6, 0.8], [-3.5, 1.2, -3.0]) },
    { id: 'window2', cat: '室內', name: '落地窗和陽台', en: 'French window & balcony', desc: '白紗窗簾拉在兩邊，看出去是湖。', pick: room([-0.2, 1.6, -1.2], [-1.5, 1.5, -4.6]) },
    { id: 'kitchen', cat: '室內', name: '廚房', en: 'Kitchen', desc: '黑鐵烤爐、深綠下櫃、白瓷磚中間一排綠花磚、紅磚柱。', pick: room([2.0, 1.6, 0.6], [4.6, 1.2, -3.6]) },
    { id: 'bedroom', cat: '室內', name: '臥室', en: 'Bedroom', desc: '四柱木床、床頭小燈、天花板一根根木樑。', pick: room([0.0, 1.6, 1.8], [-4.0, 0.8, 3.2]) },
    { id: 'clouds', cat: '天空', name: '黃昏的雲', en: 'Dusk clouds', desc: '天花板下一圈會慢慢飄的雲，黃昏是暗紅色。', time: 'dusk',
      pick: () => { const [x, z] = PIER_END(); return fixed([x, 2, z], [x + 500, 230, z]); } },
  ];
  const CAT_EN = { 建築: 'Buildings', 零件: 'Details', 自然: 'Nature', 湖上: 'On the lake', 人: 'People', 室內: 'Interior', 天空: 'Sky' };
  const label = (it) => (LANG === 'en' ? it.en : it.name);
  // 清单
  const buttons = [];
  let cat = null, heads = [];
  ITEMS.forEach((it, i) => {
    if (it.cat !== cat) { cat = it.cat; const h = document.createElement('h3'); h.textContent = LANG === 'en' ? CAT_EN[cat] : cat; h.dataset.cat = cat; list.appendChild(h); heads.push(h); }
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label(it); b.addEventListener('click', () => show(i));
    list.appendChild(b); buttons.push(b);
  });
  document.getElementById('galCount').textContent = `${ITEMS.length}`;
  search.placeholder = LANG === 'en' ? 'Search' : '搜尋素材';
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase(), seen = new Set();
    ITEMS.forEach((it, i) => { const hit = !q || [it.name, it.en, it.cat, CAT_EN[it.cat], it.id, it.desc].join(' ').toLowerCase().includes(q); buttons[i].hidden = !hit; if (hit) seen.add(it.cat); });
    for (const h of heads) h.hidden = !seen.has(h.dataset.cat);
  });
  let k = -1, auto = true, a = 0, t = 0, shot = null, prevView = 'island', baseTime = 'day', last = performance.now();
  function open() { panel.hidden = false; document.body.classList.add('gallery'); document.getElementById('galBtn').classList.add('on'); baseTime = state.time; }
  function close() {
    panel.hidden = true; document.body.classList.remove('gallery'); document.getElementById('galBtn').classList.remove('on');
    if (k >= 0) { k = -1; shot = null; setView(prevView, true); setTime(baseTime); }
    for (const b of buttons) b.classList.remove('on');
  }
  function show(i) {
    i = ((i % ITEMS.length) + ITEMS.length) % ITEMS.length;
    const it = ITEMS[i];
    if (panel.hidden) open();
    if (k < 0) prevView = VIEWS[state.view] && !WALK.on ? state.view : 'island';
    if (WALK.on) WALK.exit();   // 步行 / 飞行先离开（在亚丝娜家里面也会先出门）
    k = i; shot = it.pick(); auto = true; t = 0; a = 0.7;
    state.view = 'custom'; state.fov = 50; state.shift = 0.5; camera.near = 0.1; applyLens();
    routeGroups.thin.visible = routeGroups.thick.visible = false; ceiling.visible = true; setCeil('low');
    for (const b of document.querySelectorAll('#views button[data-view]')) b.classList.remove('on');
    setTime(it.time || baseTime);
    if (shot.mode === 'fixed') { camera.position.set(...shot.cam); state.target.set(...shot.look); camera.lookAt(state.target); }
    else step(0);
    buttons.forEach((b, j) => b.classList.toggle('on', j === i)); buttons[i].scrollIntoView({ block: 'nearest' });
    infoB.textContent = label(it); infoP.textContent = LANG === 'en' ? '' : it.desc;
    return true;
  }
  function step(dt) {
    if (!shot || shot.mode === 'fixed') return;
    t += dt;
    if (shot.mode === 'sway') {   // 站在墙前，左右慢慢晃 ±25 度
      const ang = Math.sin(t * 0.35) * 0.45, [nx, nz] = shot.n, c = Math.cos(ang), s = Math.sin(ang), dx = nx * c - nz * s, dz = nx * s + nz * c;
      const [x, y, z] = shot.target;
      camera.position.set(x + dx * shot.dist, y + 1, z + dz * shot.dist); state.target.set(x, y, z); camera.lookAt(state.target);
      return;
    }
    const tg = shot.mode === 'follow' ? shot.fn() : shot.target;
    if (!tg) return;
    a += dt * (shot.spin ?? 0.15);
    const x = tg[0] + Math.cos(a) * shot.r, z = tg[2] + Math.sin(a) * shot.r, y = Math.max(tg[1] + shot.h, gH(x, z) + 2);
    camera.position.set(x, y, z); state.target.set(tg[0], tg[1], tg[2]); camera.lookAt(state.target);
  }
  document.getElementById('galBtn').addEventListener('click', () => (panel.hidden ? open() : close()));
  document.getElementById('galClose').addEventListener('click', close);
  // 自己拖、滚轮：停下自动转，照平常那样看
  canvas.addEventListener('pointerdown', () => { if (k >= 0) auto = false; });
  canvas.addEventListener('wheel', () => { if (k >= 0) auto = false; }, { passive: true });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest('input, select, textarea, dialog'))) return;
    const key = e.key.toLowerCase();
    if (key === 'g') { if (panel.hidden) open(); else close(); }
    else if (panel.hidden) return;
    else if (key === ']') show(k + 1);
    else if (key === '[') show(k < 0 ? ITEMS.length - 1 : k - 1);
    else if (key === 'escape' && !WALK.on) close();
  });
  const want = params.get('gallery');
  if (want) { const go = () => { if (!window.__mapReady) { setTimeout(go, 100); return; } open(); const i = ITEMS.findIndex((it) => it.id === want); if (i >= 0) show(i); }; go(); }
  return {
    ITEMS, show, open, close,
    update() { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; if (k >= 0 && auto) step(dt); },
    probe: () => ({ open: !panel.hidden, k, id: k >= 0 ? ITEMS[k].id : null, mode: shot && shot.mode, n: ITEMS.length, auto, view: state.view, time: state.time,
      cam: camera.position.toArray(), target: state.target.toArray(), shown: buttons.filter((b) => !b.hidden).length, camInHouse: inHouse(camera.position.x, camera.position.z, camera.position.y),
      ground: gH(camera.position.x, camera.position.z), wall: shot && shot.hi !== undefined ? [shot.hi, shot.wi] : null,
      inTree: lay.trees.some((o) => { const c = camera.position; return Math.hypot(c.x - o.x, c.z - o.z) < o.s * 0.9 && c.y < islandH(o.x, o.z) + o.s * (o.type === 'conifer' ? 3.5 : 1.9); }),
      swayOk: shot && shot.mode === 'sway' ? [-0.45, 0, 0.45].every((ang) => { const [nx, nz] = shot.n, c = Math.cos(ang), s = Math.sin(ang), [x, y, z] = shot.target; return clear(x + (nx * c - nz * s) * shot.dist, y + 1, z + (nx * s + nz * c) * shot.dist); }) : null }),
  };
})();
window.__galleryProbe = () => GALLERY.probe();
window.__galleryShow = (id) => GALLERY.show(GALLERY.ITEMS.findIndex((it) => it.id === id));
window.__galleryIds = () => GALLERY.ITEMS.map((it) => it.id);   // 检查用

// ---------- 鸟瞰点一下就去那里（2026-12-19 用户「鸟瞰我要跟41层一样点击就可以直接到那个地方」，学第 41 层的做法）----------
// 「岛・鸟瞰」「全层・总览」时在画面上点一下（没拖动：移动 < 6 px、按下 < 400 ms）：从镜头往那一点打一条线，找它碰到地面
//   （湖面＝0）的地方，站过去——跟地图对话框点一下一样（WALK.goto：能站就站著，湖上、陡坡就飞在上面）
// 拖动照旧是平移地图；净景时点一下照旧是回来；点到标签、按钮不算（事件不在画布上）
const AERIAL = (() => {
  const VIEWS_OK = ['island', 'floor'];
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), p = new THREE.Vector3();
  const surf = (x, z) => Math.max(0, groundH(x, z));
  // 画面上 (cx, cy) 那一点对到的地面（世界座标）；对不到（往天上看）回 null
  function pick(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    if (d.y > -1e-4) return null;
    // 先跳到 600 m 高（比岩峰、天花板都高）那个平面，再每 3 m 往前走，第一次低于地面就二分找准
    let t0 = o.y > 600 ? (600 - o.y) / d.y : 0, t1 = t0;
    for (let i = 0; i < 8000; i++) {
      t1 = t0 + 3;
      ray.ray.at(t1, p);
      if (p.y <= surf(p.x, p.z)) break;
      t0 = t1;
      if (i === 7999) return null;
    }
    for (let i = 0; i < 24; i++) { const tm = (t0 + t1) / 2; ray.ray.at(tm, p); if (p.y <= surf(p.x, p.z)) t1 = tm; else t0 = tm; }
    ray.ray.at(t1, p);
    return [p.x, p.z];
  }
  let down = null, last = null;
  // 按下那一刻就记住是不是净景（地图那边放开时会先把净景关掉，放开时再看就看不出来了）
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now(), clean: document.body.classList.contains('clean') }; });
  canvas.addEventListener('pointerup', (e) => {
    const d = down; down = null;
    if (!d || d.clean || WALK.on || !VIEWS_OK.includes(state.view)) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) >= 6 || performance.now() - d.t >= 400) return;   // 拖动、按久了不算
    const at = pick(e.clientX, e.clientY);
    if (!at) return;
    last = at;
    WALK.goto(at[0], at[1]);
  });
  return { pick, get last() { return last; } };
})();
window.__aerialPick = (cx, cy) => AERIAL.pick(cx, cy);
window.__aerialLast = () => AERIAL.last;
// 检查用：世界座标在画面上哪个像素
window.__toScreen = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera), r = canvas.getBoundingClientRect(); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; };

// ---------- 启动 ----------
setView(VIEWS[params.get('view')] ? params.get('view') : 'oblique');   // 一打开默认斜看（2026-12-19 用户「一进网页我要默认就是斜看」）；?view= 指定别的
if (TIMES[params.get('time')]) setTime(params.get('time'));
// 对照原作用：?cam=x,y,z&look=x,y,z&fov=32 指定机位（camg=1：y 当成离地面多高）；?nolabels=1 不显示标签和面板
if (params.get('cam') && params.get('look')) {
  const c = params.get('cam').split(',').map(Number), lk = params.get('look').split(',').map(Number);
  if (params.get('camg')) { c[1] += Math.max(0, groundH(c[0], c[2])); lk[1] += Math.max(0, groundH(lk[0], lk[2])); }
  if (params.get('fov')) state.fov = Number(params.get('fov'));
  state.shift = Number(params.get('shift')) || 0.5;   // ?shift=0.87：移轴，地平线放在画面从上往下 87% 的地方（look 要跟 cam 一样高＝相机放平）
  camera.near = 0.5; applyLens();   // 贴地拍时脚下的地面别被切掉
  state.target.set(...lk); camera.position.set(...c); camera.lookAt(state.target);
  // 站在转移门广场附近（离广场 400 m 以内、不高过广场 200 m）就用天花板 1300 m 那套；?ceilv=low / high 可以硬指定
  const cv = params.get('ceilv');
  setCeil(cv === 'low' || cv === 'high' ? cv : Math.hypot(c[0] - PLAZA.x, c[2] - PLAZA.z) < 400 && c[1] < PLAZA.y + 200 ? 'high' : 'low');
  ceiling.visible = c[1] < CEIL[LAB.v] - 20;
  scene.fog = LAB.v === 'high' ? new THREE.Fog(TIMES[state.time].sky, 3000, 14000) : new THREE.Fog(TIMES[state.time].sky, 1400, 5600);   // 广场附近照广场视角的雾
  sunGlow.visible = !!(TIMES[state.time].glow || TIMES[state.time].moon) && c[1] < CEIL[LAB.v] - 20;
}
// ?walk=1：一打开就步行（有 cam / look 的话从那里、朝那个方向开始；fov 照样可以指定）
if (params.get('walk') || params.get('fly')) {
  const c = camera.position, t = state.target, hasCam = params.get('cam') && params.get('look');
  WALK.enter(hasCam ? [c.x, c.z, Math.atan2(-(t.x - c.x), -(t.z - c.z)), c.y] : null, params.get('fly') ? 'fly' : 'walk');
  if (params.get('fov')) { state.fov = Number(params.get('fov')); applyLens(); }
}
if (params.get('nolabels')) for (const id of ['labels', 'title', 'note', 'views', 'stats', 'places', 'scale', 'walkHelp', 'joy', 'vert', 'homeBtn']) document.getElementById(id).style.visibility = 'hidden';
const statsEl = document.getElementById('stats');
let frames = 0, readyFrames = 0, shadersReady = false;
// 等所有着色器编译完再报「准备好」：浏览器刚启动时着色器是在后台编译的，还没编完的物体 three.js 会先跳过不画
// （2026-12-19 拍图时偶尔天花板全黑、广场地砖不见，就是抢在编译完之前拍了）
// 藏着的东西（夜晚那组灯、另一套迷宫区、太阳 / 月亮光晕）也一起先编译：短暂设成看得见、编译完马上还原
//   （项目优化指南 docs/guides/web3d-optimization-guide.md 第 2 条；不然第一次切到夜晚、切视角会顿一下）
{
  const hidden = [];
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  renderer.compileAsync(scene, camera).then(() => { shadersReady = true; }, () => { shadersReady = true; });
  // 再在一张 8×8 的小画布上画一次：藏着的东西（夜晚那组约 2 万个灯点、光圈）的顶点资料也先传给显卡（第一次切夜晚少卡一下）
  const rt = new THREE.WebGLRenderTarget(8, 8);
  renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); rt.dispose();
  for (const o of hidden) o.visible = false;   // compileAsync 当场就把要编译的东西收集好了，这里马上还原不影响
  // 各时间的天空渐层也先画好、先传给显卡（以前第一次切到黄昏 / 夜晚才现画）
  for (const [name, T] of Object.entries(TIMES)) if (T.grad) { if (!skyTex[name]) skyTex[name] = skyGradient(T.grad, T.glow); renderer.initTexture(skyTex[name]); }
  for (const t of [MOON_TEX, SUN_TEX]) renderer.initTexture(t);
}
renderer.setAnimationLoop(() => {
  FX.frameStart(); FX.watch(performance.now());   // 太慢自动降级
  if (sunGlow.visible) sunGlow.position.copy(camera.position).addScaledVector(glowDir, 7000);
  WALK.update();                   // 步行 / 飞行：先走一步、再按新的位置搭零件、放行人
  MAP.update();                    // 地图开着的话，红点跟着走
  HOME.update();                   // 亚丝娜家：门口按钮、进出、离远了不画室内
  GALLERY.update();                // 素材图鉴：绕著那件东西转 / 跟著船和人
  PARTS.update(camera.position);   // 镜头走远了就重搭附近房子的真零件
  PEOPLE.update(camera.position);  // 行人往前走、只画镜头附近的
  SHADOW.update();                 // 阴影：要重画才重画（贴地时跟着镜头走）
  BOATS.update();                  // 湖上的船（第 8 段）
  CLOUDS.update();
  if (nightGroup.visible) {   // 夜晚的灯晕要知道画面多高、雾从哪里开始
    NIGHT_U.uVH.value = renderer.domElement.height;
    starPts.position.copy(camera.position);
    if (scene.fog) NIGHT_U.uFog.value.set(scene.fog.near, scene.fog.far); else NIGHT_U.uFog.value.set(1e8, 2e8);
  }
  WATER.render(); FX.afterReflection();   // 湖面倒影先画（贴地才画）
  renderer.render(scene, camera);
  updateLabels();
  updateScale();
  if (++frames % 30 === 1) {
    const info = FX.sceneStats();   // 只算场景那一趟（倒影、后处理另算 all）
    statsEl.innerHTML = LANG === 'en' ? `Houses ${lay.houses.length} · Trees ${treeCount}<br>This view: ${info.calls} draw calls · ${(info.triangles / 1e6).toFixed(2)} M triangles`
      : `房屋 ${lay.houses.length} 棟｜樹 ${treeCount} 棵<br>本畫面：繪製 ${info.calls} 次（含倒影・後製 ${info.all}）｜三角面 ${(info.triangles / 10000).toFixed(1)} 萬`;
    window.__mapStats = { houses: lay.houses.length, trees: treeCount, calls: info.calls, triangles: info.triangles, callsAll: info.all, view: state.view };
  }
  if (shadersReady && ++readyFrames === 6) window.__mapReady = true;
});
window.__map = { setView, setTime };
