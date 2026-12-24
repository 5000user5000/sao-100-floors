// 第 61 层 全层地图（规划稿 A：照原作动画 / 设定集）：把 layout.js 算出来的布局画成鸟瞰图
// 只有平移和缩放，不用 OrbitControls（转到正上方会卡住）。
import * as THREE from 'three';
import { buildSky } from './sky.js';
import { NG, addNight, buildLamps, PIER_GLASS_Y } from './lamp.js';   // 全城的灯：玻璃灯罩、光晕、照在东西上的光（2026-12-24）
import { buildGI } from './gi.js';   // 第十批：在电脑上用光线追踪先算好的光（窄巷暗、广场亮、石板把阳光弹到墙上）
import { planRoofs, buildRoofs } from './roof.js';   // 主岛每一栋的屋顶（2026-12-24 第十一批：一栋一个样）
import { buildAsunaHome } from './asuna_home.js';   // 第 9 段：亚丝娜家的室内
import { buildTerrace } from './terrace.js';
import { buildGateDress } from './gates.js';   // 水门、天阶的细部（2026-12-21）   // 路面挖平、真的梯级、挡土墙（2026-12-21）
import { buildTexKit, TK_GLSL } from './texkit.js';
import { buildIsletHut } from './islet.js';   // 针叶岛的原木小屋、小码头（2026-12-23）
import { buildWater, wetShore } from './water.js';   // 湖水（2026-12-24）
import { buildBoatKit, PAINTS } from './boats.js';   // 湖上的船（2026-12-23，全部自己搭）
import { buildHero } from './hero.js';       // 可以操作的角色：桐人、亚丝娜，第三人称镜头（2026-12-20）
import { TREES as XTREES, placeTrees, treeHit, treeTime, buildXmas } from './xmas.js';
import { buildCine } from './cine.js';       // 电影感的「空气」：环境反光、浮尘、花瓣、飞鸟（2026-12-20）
import { MT } from './mountain.js';
import { loadGround } from './groundbin.js';   // 先算好的地面（2026-12-24）
import { PXK, PXK_GLSL, bakeNoise, NZ_GLSL, earlyCompile } from './noise.js';   // 乱数花纹的小图
import { earlyFlora } from './flora.js'; import { earlyGreen } from './castlegreen.js'; import { earlySky } from './sky.js'; import { earlyWater } from './water.js'; import { earlyTree } from './fartree.js';
import { buildRockArch, ARCH_READY } from './rockarch.js';   // 夕暮沙滩的岩拱（2026-12-24）
import { buildShoreRocks } from './shore.js';   // 北岸崖面的岩块、崖脚的碎石（2026-12-24 第十三批）
import { buildCrags } from './crags.js';   // 崩落的大石头（2026-12-24）
import { buildMountain } from './mtmat.js';   // 山的岩面（2026-12-23）
import { abbeySolids, ringTopW, meshDropW } from './abbeybase.js';
import { gateMouth } from './props.js';   // 大门门洞里漫进来的光（跟城堡的墙共用）
import { buildAbbey, earlyAbbey } from './abbey.js';   // 城堡＝照真平面图盖的圣米歇尔山修道院（2026-12-23）
import { buildCastle } from './castle.js';   // 城堡：照圣米歇尔山修道院自己做（2026-12-20）
import { SAND_U, SAND_GLSL, sandTime, buildShore } from './sand.js';   // 沙滩和岸边（2026-12-24 第十二批）
import { grassGround } from './grass.js'; import { buildGrass, greenBanks, smoothDisc, discH, spotsOn, buildKnolls } from './hill.js';   // 草地：地面的草皮＋镜头附近真的草（2026-12-24）
import { buildDressing } from './dress.js';   // 街道上的植物和小物：树、花盆、藤、路灯、彩旗、长椅（2026-12-20，学第 41 层）
import { ORIEL, ORIEL_CLR, CORBEL_SP, buildParts, PART_DIST, PART_TIER, PART_COV_GLSL } from './parts.js';   // 房子的真零件（窗框、百叶、花箱、阳台、屋檐…）、主街壁灯的造型（2026-12-20 从这里搬出去）
import { wallIds, WALL_PAL_U, WALL_VS, WALL_DECL, WALL_FN, BAND_H, SHUT_CLOSED, SHUT_HALF } from './wall.js';   // 每栋外墙的身份（2026-12-24）
import { buildTrees } from './fartree.js';   // 岛上的树：近看是真的叶子（dress.js），远看是真树拍的照片板（2026-12-24）
import { SANTA_H, roofMap } from './santafly.js';   // 圣诞老人挑没被房子挡住的天空飞
import { RES, resDriver, RES_GLSL } from './res.js';   // 动态清晰度：走动时少画一点、停下来全精细（2026-12-24）
import { xpackPlan, buildXpack, roadBlocks, dodge } from './xpack.js';   // 圣诞市集：木摊、雪松、雪人、拱门（2026-12-24，共用素材包）
import { cellCut } from './leaf.js';   // 看不到的地面、路、墙不送显卡（2026-12-24）
import { depthFirst } from './depthfirst.js';   // 先画深度：被挡住的不用算颜色（2026-12-24）
import { copeEdges } from './stone.js';   // 压顶石的边角（2026-12-24）
import { makePave } from './pave.js';   // 脚下的石头：石板、卵石、梯级、广场、树坑（2026-12-24）
import { treeWalls } from './ground.js';   // 地面这一包：树分块、路面和铺石板地面的花纹（2026-12-20）
import { buildPeople, outfit, strideOf, PPL_READY, STILL } from './people.js';   // 行人：身体、脸、衣服、走路的姿势、脚下的影子（2026-12-24）
import {
  CEILING, FLOOR_C, FLOOR_EDGE, IC, PEAK, WG, CG, UG, E_GATE, AV_W, AV_LEN, PHI_A, CASTLE, PLAZA, PIER, PILLAR, PILLARS, CEIL, pillarR, ARCH, archRock, archWorld, DISTRICTS,
  islandH, islandT, ridgePZ, isletH, isletShoreR, groundH, inCity, westSlope, buildLayout, buildIslets, buildBoats, fbm, noise2, ridged, rng, smoothstep,
  CASTLE_FP, CASTLE_Y1, castleDist, abbeyDist, ABBEY, ISLETS,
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
EN['城堡裡面沒有開放，先帶你到大門口'] = 'The castle interior is closed. Taking you to the main gate';
const T = (s) => (LANG === 'en' && EN[s]) || s;
if (LANG === 'en') {
  document.documentElement.lang = 'en';
  for (const el of document.querySelectorAll('[data-en]')) el.textContent = el.dataset.en;
  for (const el of document.querySelectorAll('[data-en-label]')) el.setAttribute('aria-label', el.dataset.enLabel);
}

// 开启画面（index.html 里的 __boot）：每一段开始前叫一次，换文字、进度条往前走、让浏览器喘一口气
const BOOT = window.__boot || { step: () => new Promise((r) => setTimeout(r, 0)), tick: () => new Promise((r) => setTimeout(r, 0)), done() {}, log: [] };
const BOOT_SHADERS = async (text) => { const P = renderer.info.programs, t0 = performance.now(); if (!renderer.getContext().getExtension('KHR_parallel_shader_compile')) return; for (;;) { let n = 0; for (const p of P) if (!p.isReady()) n++; if (!n || performance.now() - t0 > 60000) break; const e = document.getElementById('bootTxt'); if (e) e.textContent = T(text) + ' ' + (P.length - n) + '／' + P.length; await new Promise((r) => setTimeout(r, 60)); } BOOT.log.push([Math.round(performance.now()), '着色器好了 ' + P.length + ' 支']); await BOOT.tick(); };
// ---------- 基本场景 ----------
const canvas = document.getElementById('view');
// 画质等级（第 7 段）：0＝跟以前一样；1＝泛光、暗角（手机默认）；2＝再加环境光遮蔽、湖面倒影（电脑默认）；?fx=0/1/2 硬指定
// 后处理要能画进半浮点的离屏图（WebGL2 的 EXT_color_buffer_float / half_float），不支持就退回 0
let FLOAT_OK = true;   // 能不能画进 32 位浮点图（AO 的「离镜头几米」小图要用；不行就用半浮点）
const LITE = window.__lite || 0;   // 上次载到一半崩掉 → 1、2＝越来越省（index.html「防崩」那段定的）
const FX_LEVEL = (() => {
  const q = params.get('fx'); if (LITE > 1) return 0;
  if (q !== null) return Math.max(0, Math.min(LITE ? 1 : 2, Math.round(Number(q)) || 0));
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    FLOAT_OK = !!(gl && gl.getExtension('EXT_color_buffer_float'));
    const ok = gl && (FLOAT_OK || gl.getExtension('EXT_color_buffer_half_float'));
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    if (!ok) return 0;
  } catch { return 0; }
  return matchMedia('(pointer: coarse)').matches ? 1 : 2;
})();
// 手机、平板（2026-12-24 用户「手机加载到一半一直崩」）：iPhone 的 Safari 一个网页能用的内存很少，超过就整页关掉重开。所以就算 ?fx=2（特效照最高的开），图也一律用一半大小
const PHONE = matchMedia('(pointer: coarse)').matches || params.get('phone') !== null, HALF = FX_LEVEL < 2 || PHONE;
// once：传给显卡以后程式这边就没人看的顶点资料（法线、颜色…），手机上传完就放掉（位置要留着，走路、点东西要查）；F32：本来就是那种阵列就直接用，不再复制一份
const once = (a) => (PHONE && a ? a.onUpload(function () { this.array = new this.array.constructor(0); }) : a), F32 = (a, n) => (a instanceof Float32Array ? new THREE.BufferAttribute(a, n) : new THREE.Float32BufferAttribute(a, n)), KEEP3 = !PHONE || params.get('live') !== null;
// SHADOW_EDGE：太阳影子只盖镜头前面一块，这块跟着镜头一格一格挪 → 边上 13% 慢慢淡掉，挪的时候远处的影子不会一整条突然出现 / 消失（2026-12-23）
{   // three 的物理材质每一种都占一格贴图放 dfgLUT（反光的小查表，16×16）；改成公式（Karis 的近似，差不到 1%），每种材质省一格（显卡一种材质最多 16 张）
  const C = THREE.ShaderChunk, P = 'lights_physical_pars_fragment', B = 'lights_fragment_begin', D = 'uniform sampler2D dfgLUT;', U = 'texture2D( dfgLUT, ';
  if (!C[P].includes(D) || !C[P].includes(U) || !C[B].includes(U)) console.warn('three 的反光小查表改名了，这一段没套上（少一格贴图位）');
  else { C[P] = C[P].replace(D, 'vec2 dfgQ( const in vec2 u ) { vec4 r = u.x * vec4( -1.0, -0.0275, -0.572, 0.022 ) + vec4( 1.0, 0.0425, 1.04, -0.04 ); float a = min( r.x * r.x, exp2( -9.28 * u.y ) ) * r.x + r.y; return vec2( -1.04, 1.04 ) * a + r.zw; }').split(U).join('dfgQ( '); C[B] = C[B].split(U).join('dfgQ( '); }
}
{ const k = 'shadowmap_pars_fragment', a = 'return mix( 1.0, shadow, shadowIntensity );', t = THREE.ShaderChunk[k]; if (!t.includes(a)) console.warn('three 的影子函数改了，边缘淡出没接上'); const ph = 'float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;'; if (!t.includes(ph)) console.warn('three 的影子取样改了，撒点没拿掉'); THREE.ShaderChunk[k] = t.split(ph).join('float phi = 0.7;').split(a).join('{ vec2 edS = min( shadowCoord.xy, 1.0 - shadowCoord.xy ); return mix( 1.0, shadow, shadowIntensity * smoothstep( 0.0, 0.13, min( edS.x, edS.y ) ) ); }'); }
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, outputBufferType: FX_LEVEL > 0 ? THREE.HalfFloatType : THREE.UnsignedByteType });
bakeNoise(renderer); const EARLY_SMALL = renderer.extensions.has('KHR_parallel_shader_compile') ? earlyCompile(renderer, [...earlyFlora(), ...earlySky(), ...earlyGreen(), ...earlyTree(), ...earlyWater(renderer, HALF)]) : null;   // 拍小图用的小着色器先编
const TK = buildTexKit({ half: HALF });   // 真石头、真木头的贴图和船的模组（2026-12-22 用户「看起来像乐高 我要精细然后有质感」）
renderer.info.autoReset = false;   // 一帧里画好几趟（倒影、场景、后处理）：每帧开头自己归零（FX.frameStart）
// 清晰度上限默认 1.55（手机省电）；拍图时可用 ?pr=2
renderer.setPixelRatio(Math.min(window.devicePixelRatio, Number(params.get('pr')) || (LITE ? 1.2 : 1.55)));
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
// 影子图自己先开好（2026-12-24）：three 会顺手配一张没人看的彩色图（一点 4 个字节，4096² 要 64 MB），这里彩色那层一点只占 1 个字节；手机小一号
{ const n = LITE ? 2048 : PHONE ? 3072 : 4096, t = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat }), d = new THREE.DepthTexture(n, n, PHONE ? THREE.UnsignedShortType : THREE.UnsignedIntType); d.name = 'sun.shadowMap'; d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; t.depthTexture = d; sun.shadow.mapSize.set(n, n); sun.shadow.map = t; }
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
  let half = 780, dirty = true, draws = 0, mode = null, dirOv = null, lv = 0;   // dirOv＝临时指定太阳方向（慢慢换时间时）
  // 把阴影盖的范围摆到 (cx, cz)、半边 h 米
  function fit(cx, cz, h) {
    const T = dirOv ? { dir: dirOv } : TIMES[state.time];
    L.set(...T.dir).normalize();
    rot.lookAt(L, O, UP); inv.copy(rot).transpose();   // 跟 three.js 的阴影镜头同一个朝向（从光那边看过来）
    const tex = (2 * h) / sun.shadow.mapSize.x;
    c.set(cx, 0, cz).applyMatrix4(inv); c.x = Math.round(c.x / tex) * tex; c.y = Math.round(c.y / tex) * tex; c.applyMatrix4(rot);
    sun.target.position.copy(c); sun.target.updateMatrixWorld();
    sun.position.set(c.x + T.dir[0] * 1800, c.y + T.dir[1] * 1800, c.z + T.dir[2] * 1800);
    Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h }); sun.shadow.camera.updateProjectionMatrix();
    half = h; dirty = true;
  }
  const api = {
    foot: false,   // 正在走路：影子盖的范围永远固定（换大小的那一下，全部影子的边会跳一下；城堡盖在高台上，以前走几步就换一次）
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
        const ft = api.foot; api.foot = false; if (ft) lv = 0; else if (alt > [90, 230, 1e9][lv]) lv = alt > 230 ? 2 : 1; else if (alt < [0, 70, 190][lv]) lv = alt < 70 ? 0 : 1; const h = [330, 480, 780][lv], ahead = h * 0.42;   // 高度一段一段算（走路时一直是 330）：范围一直变的话一格大小也跟着变，影子边会抖
        const cx = camera.position.x + fwd.x * ahead, cz = camera.position.z + fwd.z * ahead;
        if (mode !== 'follow' || Math.hypot(cx - last.x, cz - last.z) > h * 0.1 || Math.abs(h - half) > half * 0.15) { last.set(cx, 0, cz); fit(cx, cz, h); mode = 'follow'; }
      } else if (mode !== 'fixed') {
        if (atPlaza) fit(PLAZA.x, PLAZA.z, 160); else fit(IC.x, IC.z, 780);
        mode = 'fixed';
      }
      if (dirty) { renderer.shadowMap.needsUpdate = true; dirty = false; draws++; }
    },
    markDirty() { dirty = true; },   // 会投影子的东西重搭了（dress.js 的树、花盆、遮阳棚）：下一帧影子重画一次
    setDir(d) { dirOv = d; },   // 太阳方向临时换掉（切换白天 / 黄昏 / 夜晚、太阳慢慢转过去的时候用），null＝照平常
    probe: () => ({ half, draws, mode, cx: sun.target.position.x, cz: sun.target.position.z, auto: renderer.shadowMap.autoUpdate }),
  };
  return api;
})();
window.__shadowProbe = SHADOW.probe;

// 没有雾＝把雾推到无限远（不是 null）：材质只要编译一套，开网页快很多（2026-12-24 第十批）。大山、城堡自己的薄雾（USE_FOG 那段）照 fogFar 关掉
const noFog = () => new THREE.Fog(0xCFE0EE, 1e8, 2e8);
const TIMES = {
  // 2026-12-20 白天重调（对照第 41 层）：太阳压低到约 38 度（墙吃到光、影子变长）；半球光的地面色从暗橄榄绿改成暖杏色（背光的墙不再发绿发灰）；
  //   天空用蓝渐层；天花板改成明亮的高空薄云（ceilK＝再乘亮一点，白天换用 ceilTexDay）；fog＝贴地时的雾 [近, 远]（蓝色空气感）
  day: { sky: '#B9D2EA', sun: '#FFE6C4', sunI: 3.1, hs: '#CBDDF6', hg: '#F4D8B6', hi: 1.4, dir: [-0.25, 0.62, 0.75], water: '#1A79A6', refl: 0.1, ceil: '#FFFFFF', ceilK: 1.0, fog: [350, 4600], exp: 0.94,   // dir：从主街下坡那头偏西 25 度照上来（以前正西南：主街整条在西边那排楼的影子里、发蓝）；ceil 白色＝直接用 ceilTexDay 画好的蓝天白云
    grad: [[0, '#4F86C6'], [0.3, '#7FAEDD'], [0.44, '#AFCDEA'], [0.5, '#D8E7F2'], [0.56, '#C4D8E8'], [1, '#A9C2D8']] },   // 湖色 2026-12-19 照 41 层调饱和（以前 #5E9FB2 灰灰的）
  // 黄昏：照原作，太阳在东南边低低的（从广场朝东看，在右手边）
  // 2026-12-19 照原作转移门那张调亮调暖：太阳压低到约 5 度（影子更长）、光更橙；天空用渐层（grad）＋太阳光晕（glow：看得到的太阳贴着地平线）；湖面偏金色
  dusk: { sky: '#F2A66C', sun: '#FF9A40', sunI: 6.5, hs: '#9A98D0', hg: '#8C6A7E', hi: 2.0,   /* 2026-12-24：照原作转移门那张——晒到的是金橘、影子是紫的（四种调法各拍八个地方选的：影子偏紫，灯和夕阳才跳得出来） */ dir: [0.9, 0.09, 0.42], water: '#7A3E28', refl: 0.3, wr: 0.14, wm: 0.3, ceil: '#8C4038', exp: 1.18,
    grad: [[0, '#5A1E26'], [0.3, '#9A3A34'], [0.42, '#D9663E'], [0.47, '#F39A52'], [0.5, '#FFD58E'], [0.515, '#F6B070'], [0.6, '#C9764A'], [1, '#6A3A30']], glow: [0.9, 0.035, 0.42] },
  // 夜晚（2026-12-19 用户「2加」）：照原作夜里主街那张（Salemburg_at_night.png）——天是深藏青、有星星，山是更暗的剪影；
  //   城里靠暖黄的壁灯、窗灯照亮，月光只给一点冷色。moon＝看得到的月亮在哪个方向（远景从南往北看在左上；
  //   外圈天花板 450 m、离北边缘约 5 km，天只露出地平线上约 5 度，所以月亮要很低）
  //   2026-12-24：墙也吃街灯的光了（addNightGround 的 side），所以半球光从暖褐改成月光的灰蓝——灯旁边暖、没灯的地方冷
  //   天花板（上一层的底）用暗藏青：仰头看像夜里的云（原作夜景主街那张，山上面是夜空）
  night: { sky: '#1A2540', sun: '#86A9F2', sunI: 0.94, hs: '#4A609A', hg: '#444B66', hi: 1.7, dir: [-0.78, 0.6, -0.2], water: '#15233A', refl: 0.25, wr: 0.12, wm: 0.35, ceil: '#2A3452', exp: 1.3,
    grad: [[0, '#0F1526'], [0.3, '#151F38'], [0.44, '#1F2C4A'], [0.5, '#2D3D5E'], [0.53, '#1D2842'], [1, '#141A2A']], moon: [-0.42, 0.212, -0.9] },   // 星星见「夜晚的灯光」那段（starPts）
};
// 夜晚的假灯光要用的位置，各段代码画灯的时候顺手记下来，最后在「夜晚的灯光」那段一起做（见那里的说明）
//   halos：灯晕 [x, y, z, 世界大小 m, 颜色]；pools：贴在地上 / 墙上的光圈 [x, y, z, 法线 nx, ny, nz, 半径 m, 颜色]
//   glowMats：灯头的发光材质 [材质, 平时亮度, 夜里亮度]；lab：迷宫区两套各自的灯（切天花板时跟着换）
const NIGHT = { halos: [], pools: [], glowMats: [], lab: { low: { halos: [] }, high: { halos: [] } } };
const LAMP_WARM = '#FFB35C', GATE_CYAN = '#7FE3FF';
// 主岛地上的灯光：一张从上往下看的「夜灯光照图」（主岛 1280 m 见方，每格约 0.6 m），每盏灯在灯下画一团暖光（NIGHT.ground：[x, z, 半径, 颜色]）；
//   地形、路面的着色器按世界 x/z 取这张图，夜里照亮朝上的面（照在地面原本的颜色上，石板纹路照样看得到）。
//   🔴不用贴在地上的圆片：主街路面比旁边的地高 0.35 m、楼前还有 1.2 m 宽的一条地，平的圆片会浮在那条地上方，看起来像墙脚一块块半透明的板子
NIGHT.ground = [];
const NIGHT_GROUND = NG;   // 光场的小图（lamp.js）
NIGHT.fix = [];   // 灯的铁件摆在哪（dress.js 照远近换级）：{ k: 哪一种, x, y, z, yaw, s, v: 迷宫区哪一套 }
const NG_SIDE = 0.15;   // 墙：背着灯的那一面也沾到几成
NIGHT.zones = { plaza: [], low: [], high: [] };   // 主岛外面地上的灯光 [x, z, 半径, 颜色]：广场码头、迷宫岛两套
// wExpr：照多亮（默认 up＝只照朝上的面；真零件另给，见 PARTS 的材质）；albExpr：被照的颜色（默认就是本身的颜色）
// side＝竖着的面照多亮（给了才算）：只照朝着灯的那一面。墙、贴在墙上的真零件共用，夜里才不会墙是黑的、角石自己亮（2026-12-24 第十批）
function addNightGround(sh, posVar, wExpr = '1.0', albExpr = 'diffuseColor.rgb', wr = 0.12) { addNight(sh, posVar, wExpr, albExpr, wr); }
// 门洞里面（修道院的门楼底下，abbeybase.js 的 gate）：白天天光照不进去，越往里越暗（2026-12-23 检查：以前梯级白得发亮，旁边的墙是黑的）；夜里门洞里点着灯，照成暖的。路面、地形、梯级侧边的石头共用
//   gtD＝天光剩几成；太阳从门口斜斜照进来的那一块留四成多；gateMouth＝门口外面的亮地板反光进来（props.js，跟墙和木门同一条）；反光也跟着暗，不然梯级是蓝的（映着天）
function gateDim(sh, pos) {
  sh.uniforms.uGLamp = GLAMP;   // 跟城堡共用同一个开关（以前要等城堡建好才编得了）
  const a = Math.cos(PHI_A), b = Math.sin(PHI_A);
  sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\nuniform float uGLamp;\n' + gateMouth((CASTLE.x + a * 48.5).toFixed(2), (CASTLE.z + b * 48.5).toFixed(2)))
    .replace('#include <roughnessmap_fragment>', `float gtD = 1.0, gtF = 0.0;
{ vec2 gd = ${pos}.xz - vec2(${CASTLE.x.toFixed(2)}, ${CASTLE.z.toFixed(2)}); float gf = dot(gd, vec2(${a.toFixed(6)}, ${b.toFixed(6)}));
  if (gf > 43.0 && gf < 53.6 && ${pos}.y > 74.0 && ${pos}.y < 79.0 && abs(dot(gd, vec2(-${b.toFixed(6)}, ${a.toFixed(6)}))) < 5.6) { gtF = 52.5 - gf; gtD = 0.035 + 0.965 * pow(clamp((gf - 45.6) / 7.6, 0.0, 1.0), 2.4); diffuseColor.rgb *= gtD; } }
#include <roughnessmap_fragment>`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (gtD < 0.999) totalEmissiveRadiance += diffuseColor.rgb / gtD * vec3(1.0, 0.62, 0.27) * (1.0 - gtD) * (uNGOn + uGLamp * 0.8) * 0.11;`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
if (gtD < 0.999) {
  reflectedLight.directDiffuse *= mix(0.42, 1.0, gtD) / gtD;
  reflectedLight.indirectDiffuse += diffuseColor.rgb / gtD * gateMouth(max(gtF, 0.0), 0.0) * (1.0 - gtD);
  reflectedLight.indirectSpecular *= mix(0.1, 1.0, gtD); reflectedLight.directSpecular *= mix(0.3, 1.0, gtD);
}`);
}
// 扫描石材（texkit.js）做的石头也吃这张图：广场码头、迷宫岛的石头
// 站在水里的石头（广场、码头）：贴着水面一圈深绿的水苔，往上一截是湿的（2026-12-24 第十批）
const wetFoot = (mat) => {
  const p = mat.onBeforeCompile, k = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    p.call(mat, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nfloat wfK = 0.0;\nfloat wfH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat wfN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wfH(i), wfH(i + vec2(1.0, 0.0)), f.x), mix(wfH(i + vec2(0.0, 1.0)), wfH(i + vec2(1.0, 1.0)), f.x), f.y); }')
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
{ vec3 wP = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz; float a = wP.x + wP.z * 0.7, n = wfN(vec2(a * 1.3, wP.y * 2.0)) * 0.6 + wfN(vec2(a * 4.7, wP.y * 6.0)) * 0.4, al = 1.0 - smoothstep(0.1 + 0.28 * n, 0.24 + 0.5 * n, wP.y), wt = 1.0 - smoothstep(0.5 + 0.5 * n, 0.8 + 0.9 * n, wP.y);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.58, 0.58, 0.55), wt * 0.85); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.062, 0.028) * (0.6 + 0.9 * n), al * 0.85); roughnessFactor = mix(roughnessFactor, 0.34, wt * 0.8); wfK = wt;
  vec2 dq = vec2(wP.x - ${PIER.x0.toFixed(2)}, wP.z - ${PIER.z.toFixed(2)}); if (vTkN.y > 0.9 && abs(wP.y - ${PIER.y.toFixed(2)}) < 0.04 && dq.x > 0.0 && dq.x < ${(PIER.len + 1).toFixed(1)} && abs(dq.y) < ${(PIER.w / 2).toFixed(1)}) {
    vec2 sz = vec2(0.92, 1.46); float rw = floor(dq.x / sz.x), sx = dq.y / sz.y + 0.5 * mod(rw, 2.0) + 0.2 * wfH(vec2(rw, 3.0)); vec2 c = vec2(rw, floor(sx)), f = vec2(fract(dq.x / sz.x), fract(sx)), em = min(f, 1.0 - f) * sz, aw = fwidth(dq) + 1e-4;
    float fd = 1.0 - smoothstep(0.12, 0.5, max(aw.x, aw.y)), jt = (1.0 - smoothstep(0.008, 0.02 + aw.x, em.x) * smoothstep(0.008, 0.02 + aw.y, em.y)) * fd, r1 = wfH(c), r2 = wfH(c + 37.0), walk = 1.0 - smoothstep(2.0, 6.5, abs(dq.y + 0.8 * sin(dq.x * 0.13))), n2 = wfN(dq * 1.7), n3 = wfN(dq * 6.1);
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.86, 0.87, 0.89), vec3(1.12, 1.07, 0.98), r1) * (0.94 + 0.12 * r2), fd) * mix(vec3(1.0), vec3(1.09, 1.08, 1.06), walk) * (0.88 + 0.24 * n2);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.14, 0.12, 0.095), vec3(0.07, 0.092, 0.036), smoothstep(0.35, 0.7, n2 * 0.5 + n3 * 0.5) * (1.0 - 0.8 * walk)), jt * 0.75); float dmp = smoothstep(0.55, 0.8, wfN(dq * 0.45 + 9.0)) * (1.0 - 0.6 * walk); diffuseColor.rgb *= 1.0 - 0.3 * dmp; roughnessFactor = mix(roughnessFactor, 0.55, dmp * 0.8);
  } }`);
  };
  mat.customProgramCacheKey = () => k + '|wf'; return mat;
};
const nightLit = (mat) => { const p = mat.onBeforeCompile, k = mat.customProgramCacheKey(); mat.onBeforeCompile = (sh, r) => { p.call(mat, sh, r); addNightGround(sh, 'vTkP'); }; mat.customProgramCacheKey = () => k + '|ng'; return mat; };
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
  sp.scale.set(900, 900, 1); sp.visible = false; sp.layers.disableAll(); scene.add(sp);   // 第 1 层：湖面倒影里不画（不然倒影里又一个大太阳，加上泛光成一团白）
  return sp;
})();
const glowDir = new THREE.Vector3();
const R = rng(6161);

const CUT = cellCut({ renderer, camera, on: params.get('cut') !== '0' });   // ?cut=0＝关掉来比较
const DEPTH1 = depthFirst({ on: FX_LEVEL > 1 && params.get('df') !== '0' });   // ?df=0＝关掉来比较
await BOOT.step('正在畫城市的地圖…', 0.6);
const GI = buildGI({ renderer, sun, castle: CASTLE, params, half: HALF, moon: TIMES.night.dir });   // 先算好的光；要在任何材质第一次编译以前就有
// 边盖边编译：每盖好一区，就把新的材质送去显卡后台编译（那是另外几条线，主程式照样继续盖下一区）。以前全部盖完才开始编，白等十秒
const RT_E = new THREE.WebGLRenderTarget(8, 8), FOG_E = new THREE.Fog(0xCFE0EE, 1e8, 2e8), ENV_E = Object.assign(new THREE.Texture(), { isPMREMTexture: true, mapping: THREE.CubeReflectionMapping, mipmaps: Array.from({ length: 6 }, (_, i) => ({ width: 256 >> i, height: 256 >> i })) }), PARC = !!renderer.getContext().getExtension('KHR_parallel_shader_compile');
let earlyMs = 0; const sent = new Set(), skipped = new Set(), NOKIDS = [], EO = {}, okMat = new WeakSet();
// 试跑一次材质的「改着色器」函式（用假的着色器文字）：会不会用到还没盖好的东西
const probe = (mt) => { if (okMat.has(mt)) return true; const L = mt.isShaderMaterial ? mt : THREE.ShaderLib[{ MeshStandardMaterial: 'physical', MeshPhysicalMaterial: 'physical', MeshLambertMaterial: 'lambert', MeshPhongMaterial: 'phong', PointsMaterial: 'points', ShadowMaterial: 'shadow', SpriteMaterial: 'sprite', MeshDepthMaterial: 'depth', LineDashedMaterial: 'dashed' }[mt.type] || 'basic'], sh = { uniforms: {}, vertexShader: L.vertexShader, fragmentShader: L.fragmentShader, defines: {} }; try { mt.onBeforeCompile(sh, renderer); mt.customProgramCacheKey(); okMat.add(mt); return true; } catch (e) { if (!(window.__earlyErr = window.__earlyErr || new Set()).has(e.message)) { window.__earlyErr.add(e.message); } return false; } };
const EARLY = (root = scene) => {
  if (!PARC) return; const t0 = performance.now(), f0 = scene.fog, e0 = scene.environment; GI.attach(root); scene.fog = f0 || FOG_E; if (FX_LEVEL > 1 && !e0) scene.environment = ENV_E;
  // 一件一件送（同一种材质、同一种顶点资料只送一次）；要用到还没盖好的东西的材质（会丢 ReferenceError）先跳过，下一次再试
  root.traverse((o) => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return; for (const mt of Array.isArray(o.material) ? o.material : [o.material]) { const k = mt.uuid + (o.isInstancedMesh ? (o.instanceColor ? 'I' : 'i') : o.isBatchedMesh ? 'b' : '') + Object.keys(o.geometry.attributes).join(); if (sent.has(k)) continue; const b0 = mt.onBeforeCompile; let ok = true;
    if (b0 && !probe(mt)) ok = false; if (!ok) { skipped.add(mt.uuid); continue; } sent.add(k); EO.material = mt; EO.geometry = o.geometry; const kids = o.children; o.children = NOKIDS; if (FX_LEVEL === 0) renderer.compile(o, camera, scene); renderer.setRenderTarget(RT_E); renderer.compile(o, camera, scene); renderer.setRenderTarget(null); o.children = kids; } });
  scene.fog = f0; scene.environment = e0; earlyMs += performance.now() - t0;
};
const GROUND_P = params.get('live') ? Promise.resolve(null) : loadGround(['a', 'b'].map((k) => new URL('./textures/ground_' + k + '.bin', import.meta.url).href));   // 先开始下载；?live=1＝不用存档，现场算
const GLAMP = { value: 0 };   // 大门门洞里那盏灯开了没（城堡、修道院、铺路、地面共用）
const EARLY_ABBEY = PARC ? earlyAbbey({ TK }) : null; if (EARLY_ABBEY) { GI.attach(EARLY_ABBEY); EARLY(EARLY_ABBEY); }
const AIRK = { value: new THREE.Vector3(0.8, 0.8, 0.82) }, AIRV = { day: [0.8, 0.8, 0.82], dusk: [0.4, 0.25, 0.22], night: [0.5, 0.52, 0.6] };   // 远处的大柱子＝那边的天色再乘这个（黄昏是暖棕的剪影）
// ---------- 布局 ----------
const lay = buildLayout();
EARLY(); await BOOT.step('正在鋪路、砌石階…', 1.7);
let GROUND = await GROUND_P; lay.lazyPave = !!GROUND;   // 读不到就是 null，照旧现场算
let FOOT_LO = null, FOOT_I = 0; const FOOT_OUT = []; window.__foot = FOOT_OUT;   // FOOT_LO＝存档里的（照顺序一栋一个）
const TERR = buildTerrace(lay, true);   // 🔴一定要紧跟在排完布局后面：它会削薄压到路的房子、改房子的楼层，还给 islandH 挂钩子（后面所有东西都照修过的地面摆）
lay.terr = TERR;
// 占位（2026-12-23）：让给西边城墙的那三栋房子、三棵树（layout.js 的 takeOut，gone＝true）放回名单里原来的位置，只占号——不画、不挡路、不摆东西。
//   🔴 每栋房子、每棵树的样子都是照「第几号」抽的：直接拿掉的话，后面 782 栋房子、1267 棵树全部换样子。以后新写的东西要一栋栋走 lay.houses / allHouses / lay.trees 的，记得跳过 gone
if (lay.order) for (const k of ['houses', 'trees']) { const have = new Set(lay[k]); lay[k].splice(0, Infinity, ...lay.order[k].filter((o) => o.gone || have.has(o))); }
const HOUSE_N = lay.houses.filter((h) => !h.gone).length;   // 真的有几栋（画面角落那行字用）
// 一扇门都开不了的房子（2026-12-21 用户「处理」：量门口真正的地面以后，有 147 栋四面墙的门口都太高 / 太低）：
//   挑一间「门口地面最平、不顶着别的房子」的，把这栋的一楼地板挪去就它（地板＝门口最高那点 + 0.12 m），楼层数照新的高度重算。
//   要在下面任何东西读 h.floors / h.g0 之前、路面网格建好之前做（紧跟在 TERR 后面；这里的房子编号跟后面 allHouses 的编号一样）。判断门口的量法跟后面「门开在哪」（HOUSE_DM）那段一样
// 这栋的门开在哪几间（2026-12-24 从 HOUSE_DM 那段搬出来：排路边矮墙的开口、真的开门，两边要用同一套规矩）
//   P0(x, z)＝看得到的地面高；other(x, z)＝顶着别的房子；cover(wi, uc)＝门洞被墙头 / 石条 / 地面盖住多高（米，从一楼地板量；排矮墙开口的时候还没有网格，不给）
//   回传 list＝每扇门 { wi, bi, lo, uc, W2, br, cv }、how＝整栋都没抽到门时怎么挑的（1 挑最平的、2 将就、3 都被挡着，挑挡得最少的）
const GATE_TW = [-1, 1].map((sd) => [UG.x - Math.sin(PHI_A) * sd * (AV_W / 2 + 9) - Math.cos(PHI_A) * 2.5, UG.z + Math.cos(PHI_A) * sd * (AV_W / 2 + 9) - Math.sin(PHI_A) * 2.5]);   // 内城门的两座塔（半径 4.4 米，塔脚再宽一点；跟 RAMPARTS.towers 同一条式子）：门不开在塔肚子里
const DOOR_COVER = 0.3;   // 盖住不到这么高：门槛垫高盖过去；更高：这一间不开门
function pickDoors(h, seed, b0, P0, other, brOf, cover = null, onLo = null) {
  const c = Math.cos(h.yaw), sn = Math.sin(h.yaw), list = [], best = [], last = [], stuck = [], high = [];
  for (let wi = 0; wi < 4; wi++) {
    const W = wi < 2 ? h.w : h.d, half = wi < 2 ? h.d / 2 : h.w / 2, bays = Math.max(1, Math.floor((W - 1) / 2.7)), bw = (W - 1) / bays;
    for (let bi = 0; bi < Math.min(bays, 12); bi++) {
      const uc = -W / 2 + 0.5 + (bi + 0.5) * bw;
      const W2 = (u, n) => { const lx = wi < 2 ? u : (wi === 2 ? half + n : -(half + n)), lz = wi >= 2 ? u : (wi === 0 ? half + n : -(half + n)); return [h.x + lx * c - lz * sn, h.z + lx * sn + lz * c]; };
      const P = (u, n) => P0(...W2(u, n)) - b0;
      const a = P(uc, 0.4), far = P(uc, 1.1), l = P(uc - 0.6, 0.4), r = P(uc + 0.6, 0.4), hi = Math.max(a, l, r), lo = Math.min(a, far, l, r), d = { wi, bi, lo, uc, W2, br: 0, cv: 0, sc: 0 };
      if (onLo) onLo(wi, bi, lo, hi);
      const [fx, fz] = W2(uc, 1.6), br = brOf(wi, bi);
      if (br) { d.br = br; list.push(d); continue; }   // 石板桥接到门口
      if (other(fx, fz) || GATE_TW.some(([tx, tz]) => Math.hypot(fx - tx, fz - tz) < 5.6)) continue;                     // 门口 2.2 m 内不能顶着别的房子
      if (hi > 0.25 || lo < -1.0 || Math.max(P(uc, 2.2), P(uc, 3.4)) - a > 0.7) {   // 不是好位置（太高 / 太低 / 正对着挡土墙）：记下来，整栋都没有好位置时才用
        if (hi <= 0.25 && lo >= -2.2) { d.sc = (lo < -1.0 ? 200 : 0) + Math.abs(lo + 0.1); last.push(d); }
        else if (hi <= 0.4 && lo >= -1.0) high.push(d);
        continue;
      }
      if (fHashU(bi, 0, Math.floor(seed * 65536) >>> 0) % 65536 / 65536 <= 0.4) {   // 跟 fHash(bi, 0, seed, 0) 一样（那支在后面才有）
        if (cover) d.cv = cover(wi, uc);
        if (d.cv > DOOR_COVER) stuck.push(d); else list.push(d);
      } else { const ri = TERR.roadInfo(fx, fz); d.sc = Math.abs(lo + 0.1) + (ri && ri.edge < 3 ? 0 : 2); best.push(d); }
    }
  }
  // 被挡掉的那面墙如果一扇门都不剩：先换同一面墙旁边没被挡的那一间
  if (cover) for (const s of stuck) if (!list.some((d) => d.wi === s.wi)) for (const d of best.filter((q) => q.wi === s.wi).sort((p, q) => p.sc - q.sc)) if ((d.cv = cover(d.wi, d.uc)) <= DOOR_COVER) { list.push(d); break; }
  if (list.length) return { list, how: 0, stuck };
  // 一扇门都没有：挑一间门口最平、最靠路的；原来那扇是被挡掉的就先看同一面墙
  const w0 = stuck.length ? stuck[0].wi : -1, order = (A) => A.sort((p, q) => p.sc + (w0 >= 0 && p.wi !== w0 ? 1 : 0) - q.sc - (w0 >= 0 && q.wi !== w0 ? 1 : 0));
  for (const [A, how] of [[best, 1], [last, 2]]) for (const d of order(A)) { if (cover) d.cv = cover(d.wi, d.uc); if (d.cv <= DOOR_COVER) return { list: [d], how, stuck }; stuck.push(d); }
  if (!stuck.length) return { list, how: 0, stuck };
  for (const d of high) { d.cv = cover(d.wi, d.uc); stuck.push(d); }
  stuck.sort((p, q) => p.cv - q.cv); return { list: [stuck[0]], how: 3, stuck: stuck.slice(1) };
}
const DOOR_BR = new Map();   // 石板桥：房子编号 * 64 + 墙 * 16 + 第几间 → 桥多长（m）。房子在路的下坡、贴着挡土墙：门开在路面那么高，一块石板从路边搭到门口
// 「指纹」：路上一百多个点、一百多栋房子的位置。存档时记一份，打开时对一次，差超过 2 毫米就不用存档（表示地形改过、忘了重存）
const groundPrint = () => { const o = [], S = TERR.S, n = S.SX.length, H = lay.houses, m = H.length; for (let k = 0; k < 160; k++) { const i = Math.floor(((k + 0.5) * n) / 160); o.push(S.SX[i], S.SZ[i], S.SY[i]); } for (let k = 0; k < 120; k++) { const h = H[Math.floor(((k + 0.5) * m) / 120)]; o.push(h.x, h.z, h.base, h.top, h.g0 || 0, h.w, h.d, h.yaw); } let gone = 0; for (const h of H) if (h.gone || !h.floors) gone++; o.push(gone, n, m, DOOR_FIX.gaps.length, lay.trees.length); for (const g of DOOR_FIX.gaps.slice(0, 40)) o.push(g[0], g[1]); return o.map((v) => Math.round(v * 1e4) / 1e4); };
const DOOR_FIX = { bridges: 0, gaps: [], fixed: 0, relaxed: 0, relaxedList: [], blocked: 0, steep: 0, list: [], why: { wall: 0, slope: 0, far: 0, low: 0 }, left: [] };
{
  const surfY = (x, z) => { const ry = TERR.roadY(x, z); return ry !== null ? ry : islandH(x, z); };
  const blockedAt = (x, z, self) => lay.houses.some((o, k) => { if (k === self || !o.floors || o.gone) return false; if (Math.abs(o.x - x) > 30 || Math.abs(o.z - z) > 30) return false; const c = Math.cos(o.yaw), sn = Math.sin(o.yaw), dx = x - o.x, dz = z - o.z; return Math.abs(dx * c + dz * sn) < o.w / 2 + 0.6 && Math.abs(-dx * sn + dz * c) < o.d / 2 + 0.6; });
  lay.houses.forEach((h, i) => {
    if (!h.floors || h.kind === 'asuna' || h.gone) return;
    const b0 = h.base + houseFloors(h).g0, c = Math.cos(h.yaw), sn = Math.sin(h.yaw);
    let any = false, free = 0, best = null, nWall = 0, nSlope = 0;
    for (let wi = 0; wi < 4 && !any; wi++) {
      const W = wi < 2 ? h.w : h.d, half = wi < 2 ? h.d / 2 : h.w / 2, bays = Math.max(1, Math.floor((W - 1) / 2.7)), bw = (W - 1) / bays;
      for (let bi = 0; bi < Math.min(bays, 12); bi++) {
        const uc = -W / 2 + 0.5 + (bi + 0.5) * bw;
        const W2 = (u, n) => { const lx = wi < 2 ? u : (wi === 2 ? half + n : -(half + n)), lz = wi >= 2 ? u : (wi === 0 ? half + n : -(half + n)); return [h.x + lx * c - lz * sn, h.z + lx * sn + lz * c]; };
        const P = (u, n) => surfY(...W2(u, n));
        if (blockedAt(...W2(uc, 1.6), i)) continue;
        free++;
        const a = P(uc, 0.4), far = P(uc, 1.1), l = P(uc - 0.6, 0.4), r = P(uc + 0.6, 0.4), hi = Math.max(a, l, r), lo = Math.min(a, far, l, r);
        const wall = Math.max(P(uc, 2.2), P(uc, 3.4)) - a > 0.7; if (wall) nWall++;   // 门前 2~3.5 m 的地比门口高出 0.7 m 以上＝正对着挡土墙 / 上面那条路
        if (!wall && hi - b0 <= 0.25 && lo - b0 >= -1.0) { any = true; break; }
        if (hi - lo > 0.85) nSlope++;                       // 门口自己就太斜
        if (hi - lo > 2.0) continue;
        // 正对着墙、墙上面就是路：石板桥（门开在路面那么高）——比「门开在墙根底下的窄巷里」好
        if (wall) for (let d = 0.9; d <= 3.75; d += 0.35) {
          const q = W2(uc, d), ri = TERR.roadInfo(q[0], q[1]);
          if (!ri || ri.edge > 0.15 || !ri.R.hook) continue;
          if (ri.y - a > 0.7 && h.top - ri.y > 2.2) { const sc = 50 + Math.abs(ri.y + 0.03 - b0); if (!best || sc < best.sc) best = { sc, tier: 0.5, nb: ri.y + 0.03, at: W2(uc, 0.4), cam: W2(uc, d + 4.5), br: { key: i * 64 + wi * 16 + bi, len: d + 0.4, q } }; }
          break;
        }
        const tier = (wall ? 1 : 0) + (hi - lo > 0.85 ? 2 : 0);   // 0＝好位置；1＝正对着墙；2 / 3＝门口斜（台阶要搭超过 1 m）——只有没有好位置才用
        const ri = TERR.roadInfo(...W2(uc, 1.6)), sc = tier * 100 + Math.abs(hi + 0.12 - b0) + (ri && ri.edge < 3 ? 0 : 1.5);   // 少挪一点、靠路的优先
        if (!best || sc < best.sc) best = { sc, tier, nb: hi + 0.12, at: W2(uc, 0.4), cam: W2(uc, 5) };
      }
    }
    if (any) return;
    if (best && h.top - best.nb < 2.9) h.top = best.nb + 3.2;   // 房子太矮（地板挪上去以后不到一层楼高）：屋顶跟着抬
    if (best && best.br) { DOOR_BR.set(best.br.key, best.br.len); DOOR_FIX.gaps.push(best.br.q); DOOR_FIX.bridges++; }
    if (best && best.tier) DOOR_FIX.relaxed++;
    if (!best) {   // 挪多远都行（坡下的房子：能开门的地面比原来的一楼低一整层甚至几层，底下那层改当一楼、多几层楼）
      if (!free) DOOR_FIX.blocked++; else DOOR_FIX.steep++;
      DOOR_FIX.why[nSlope ? 'slope' : 'wall']++; DOOR_FIX.left.push([+h.x.toFixed(0), +h.z.toFixed(0), free, nWall, nSlope, best ? +(best.nb - b0).toFixed(1) : null]);
      return;
    }
    const nf = Math.max(1, Math.min(9, Math.round((h.top - best.nb) / 3.3 - 0.2)));
    if (h.base > best.nb - 0.3) h.base = best.nb - 0.3;
    h.floors = nf; h.g0 = best.nb - h.base;
    DOOR_FIX.fixed++; DOOR_FIX.list.push([...best.at, best.nb, ...best.cam, 0]); if (best.tier) DOOR_FIX.relaxedList.push([...best.at, best.nb, ...best.cam, best.tier]);
  });
  // 门正对着路、门前 1 m 内却横着一道路边矮墙（2026-12-24：以前只有石板桥的门会开口，别的门被矮墙盖住下半截）：那里也开口
  { const R0 = rng(6204);   // 6204：跟房子那段的 RF 同一串随机数（门开在哪几间照它抽）
    const level = (q, b0) => { const r = TERR.roadInfo(q[0], q[1]); return !!r && r.edge <= 0.15 && r.R.hook && Math.abs(r.y - b0) < 0.35; };   // 这一点是跟一楼地板差不多高的路
    lay.houses.forEach((h, i) => {
      const seed = Math.fround(R0()); if (!h.floors || h.kind === 'asuna' || h.gone) return; const b0 = h.base + houseFloors(h).g0; if (b0 - h.base < 2.5) return;   // 屋底没有低下去的，路边不会有矮墙
      const c = Math.cos(h.yaw), sn = Math.sin(h.yaw), side = [0, 1, 2, 3].some((wi) => [-0.35, 0, 0.35].some((t) => { const n = (wi < 2 ? h.d : h.w) / 2 + 0.9, u = t * (wi < 2 ? h.w : h.d), lx = wi < 2 ? u : wi === 2 ? n : -n, lz = wi === 0 ? n : wi === 1 ? -n : u; return level([h.x + lx * c - lz * sn, h.z + lx * sn + lz * c], b0); }));
      if (!side) return;                               // 先粗看四面墙外有没有贴着路，没有的不用细算
      for (const d of pickDoors(h, seed, b0, surfY, (x, z) => blockedAt(x, z, i), (wi, bi) => DOOR_BR.get(i * 64 + wi * 16 + bi) || 0).list) if (!d.br) for (let n = 0.3; n < 0.95; n += 0.1) { const q = d.W2(d.uc, n); if (level(q, b0)) { DOOR_FIX.gaps.push(q); DOOR_FIX.open = (DOOR_FIX.open || 0) + 1; break; } }
    }); }
  window.__doorFix = () => DOOR_FIX;
  window.__groundPrint = groundPrint(); if (GROUND) { const p = GROUND.meta.print, q = window.__groundPrint; if (p.length !== q.length || p.some((v, i) => Math.abs(v - q[i]) > 0.002)) { console.warn('先算好的地面跟现在的地形对不上，照旧现场算（要重跑 bake_ground.mjs）'); GROUND = null; } }
  if (GROUND) { TERR.restore(GROUND); FOOT_LO = GROUND.foot; } else TERR.remesh(DOOR_FIX.gaps);   // 路面、路边石的网格在这里才做（石板桥对着的矮墙要开口）
}
// 墙脚接到地面（2026-12-23 扫整座城：9 栋房子有一角悬在坡上，最多 2 米）：沿四面墙外 12 / 50 公分、每 0.6 米量一次看得到的地面，墙脚要低过它；一楼地板的高度不动
const FOOT_FIX = [];
const footDown = (h, gy) => {
  const c = Math.cos(h.yaw), sn = Math.sin(h.yaw); let lo = FOOT_LO ? FOOT_LO[FOOT_I++] : 1e9;
  if (!FOOT_LO) for (let wi = 0; wi < 4; wi++) { const W = wi < 2 ? h.w : h.d, m = Math.max(2, Math.ceil(W / 0.6)); for (let k = 0; k <= m; k++) for (const n of [0.12, 0.5]) { const u = -W / 2 + (W * k) / m, o = (wi < 2 ? h.d : h.w) / 2 + n, lx = wi < 2 ? u : wi === 2 ? o : -o, lz = wi === 0 ? o : wi === 1 ? -o : u; lo = Math.min(lo, gy(h.x + lx * c - lz * sn, h.z + lx * sn + lz * c)); } }
  FOOT_OUT.push(lo); const d = h.base - (lo - 0.45); if (d < 0.25) return;
  if (h.g0 !== undefined) h.g0 += d; h.base -= d; FOOT_FIX.push([+h.x.toFixed(1), +h.z.toFixed(1), +d.toFixed(2)]);
};
window.__footFix = () => FOOT_FIX;   // 检查用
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
const squareTaper = (rTop, rBot) => { const g = new THREE.CylinderGeometry(rTop, rBot, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0).toNonIndexed(); g.computeVertexNormals(); return g; };   // 方尖碑一样的方柱

// ---------- 广场用的小工具（2026-12-19 转移门广场做细） ----------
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
    if (part.vc) for (const v of part.vc) colr.push(v); else for (let i = 0; i < a.length / 3; i++) colr.push(c.r, c.g, c.b);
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
let terrRock = 0;   // 上色函数在露岩石的地方设成几成（0~1，记进 aRock：地面着色器画岩层、裂缝、凹凸；2026-12-21 岩峰做真实）
function terrainGeo(g, hFn, colorFn, post = null) {   // post(顶点)＝高度填好以后再修一次（山脊磨圆）
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, hFn(pos.getX(i), pos.getZ(i)));
  if (post) post(pos);
  g.computeVertexNormals();
  const nrm = g.attributes.normal, colors = new Float32Array(pos.count * 3), pave = new Float32Array(pos.count), rock = new Float32Array(pos.count), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    terrFlag = 0; terrRock = 0;
    colorFn(c, pos.getX(i), pos.getY(i), pos.getZ(i), nrm.getY(i));
    pave[i] = terrFlag; rock[i] = terrRock;
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('aPave', new THREE.BufferAttribute(pave, 1));
  g.setAttribute('aRock', new THREE.BufferAttribute(rock, 1));
  return g;
}
// 2026-12-20 白天近看（对照第 41 层）调色：草地、灌木调鲜（以前 #8EAE68 / #4A673C 一类偏灰；不到萤光绿）；
//   铺石板的地面从偏黄的米色改成浅灰花岗岩；裸岩从灰褐（#9A938A / #7C766F）改成偏冷的浅灰、只带一点暖——
//   城堡是蜂蜜色，背后的山要是也偏暖偏暗就糊在一起、还抢画面；冷灰的山加上远处的蓝雾，城堡才跳得出来
const PAVE = makePave(); Object.assign(PAVE.FACE.u_faceD, { value: TK.T.face_diff }); Object.assign(PAVE.FACE.u_faceN, { value: TK.T.face_nr }); PAVE.edgeMap(TERR, lay.houses.filter((h) => !h.gone), lay.trees);   // 路面、铺石板的地面的花纹和贴图（ground.js）
const C = {
  deep: col('#284F5C'), shallow: col('#86B3A2'), sand: col('#D8C39A'), pave: col('#CEC9BF'), lawn: col('#7DB152'), lawn2: col('#73A84E'),
  wild: col('#62923F'), rock: col('#918F8B'), rock2: col('#7B7C7F'), stone: col('#DAD2C2'), forest: col('#4E8444'), sandRock: col('#A47A5E'),
  scrub: col('#40703A'),   // 暗绿灌木林（原作岩壁脚下、城的缝里）
  weed: col('#3E6A57'),    // 浅水底的水草 / 石头
  rockHi: col('#A3A7AD'),  // 高处的岩石：再浅一点、偏蓝（山尖离得远，本来就该被空气冲淡）。🔴别再调亮：太阳 + 蓝天光一照，#A9A9A8 就白得像雪山
};
// 岩石的颜色：两种灰顺着噪声慢慢过渡（以前一刀切成两块）；越高越浅越蓝
const rockCol = (() => { const t = new THREE.Color(); return (x, y, z) => t.copy(C.rock).lerp(C.rock2, smoothstep(0.35, 0.65, fbm(x * 0.02, z * 0.02, 8))).lerp(C.rockHi, 0.55 * smoothstep(110, 300, y)); })();
// 公园（lay.parks）：一片鲜一点的草地（以前跟城里的空地一样是暗绿灌木）
const parkK = (x, z) => { let k = 0; for (const p of lay.parks) k = Math.max(k, 1 - smoothstep(p.r * 0.8, p.r + 8, Math.hypot(x - p.x, z - p.z))); return k; };
function islandColor(c, x, y, z, ny, lab = TERR.NAT) {
  if (y < -0.3) {
    c.copy(C.shallow).lerp(C.deep, Math.min(1, -y / 14));
    // 浅水底一块块深色的水草 / 石头（2026-12-19 学 41 层：浅水看得到水底的花纹）
    c.lerp(C.weed, 0.5 * smoothstep(0.52, 0.68, fbm(x * 0.035, z * 0.035, 17)) * (1 - smoothstep(2, 12, -y)));
    { const k = smoothstep(0.08, 0.26, 1 - ny) * smoothstep(-20, -6, y); if (k > 0) { c.lerp(rockCol(x, y, z), k); terrRock = k; } }   // 陡的岸：水下也是岩石（2026-12-23：以前浅蓝的湖底色沿着大三角形爬到水面上，露出一条浅蓝带）
    return;
  }
  if (y < 1.8) { c.copy(C.sand); const k = smoothstep(0.12, 0.3, 1 - ny); if (k > 0) { c.lerp(rockCol(x, y, z), k); terrRock = k; } return; }
  const abD = Math.hypot(x - CASTLE.x, z - CASTLE.z) > 200 ? 99 : abbeyDist(x, z);   // 200 米外一定大于 58：下面几条都用不到
  const abK = abD > 60 ? 0 : lab >= 0 ? (abD < 34 ? 1 : 0) : 1 - smoothstep(24, 50, abD + 16 * (fbm(x * 0.05, z * 0.05, 21) - 0.5));
  if (abK > 0.99) { terrFlag = 0; c.copy(rockCol(x, y, z)); terrRock = 1; return; }          // 修道院墙里面、外墙脚一圈都是岩石；往外 24 ~ 50 米岩石的比例慢慢变少
  const city = inCity(x, z);
  if (lab >= 0) { terrFlag = 1; c.copy(C.wild); return; }   // 路旁边的铺地：整块是石板（2026-12-22 地面跟路一整张网，见 groundmesh.js）
  const pk = city ? TERR.paveMask(x, z) : 0;   // 坡地里几成是石板：大片平地才铺，碎块已经并掉（terrace.js 的 paveMask）
  const steep = 1 - ny;
  if (city || westSlope(x, z)) {   // 城里没盖房子的空地、西边山坡：暗绿灌木林，陡处、高处露岩石（照原作）
    c.copy(C.scrub).lerp(C.forest, 0.5 * fbm(x * 0.03, z * 0.03, 6));
    if (city) c.lerp(C.lawn, 0.85 * parkK(x, z));
    terrRock = Math.max(smoothstep(80, 135, y), smoothstep(0.26, 0.5, steep));
    c.lerp(rockCol(x, y, z), terrRock);
    terrFlag = pk * (1 - smoothstep(0.09, 0.17, steep)) * (abK > 0 && abD < 34 ? 0 : 1); terrRock = Math.max(terrRock, abK);
    return;
  }
  // 城外：低处绿，高处和陡处是岩石（原作的山尖是光秃秃的灰岩）
  // 山脊北边是岩石山（2026-12-19 用户「北边都是山」）：一大半露岩石，剩下一块块灌木
  const north = smoothstep(-10, -60, ridgePZ(x, z));
  const rocky = Math.max(smoothstep(40, 95, y), smoothstep(0.22, 0.45, steep), north * (0.45 + 0.45 * smoothstep(0.35, 0.65, fbm(x * 0.025, z * 0.025, 12))));
  c.copy(C.wild).lerp(C.lawn2, fbm(x * 0.03, z * 0.03, 4));
  const shoreR = smoothstep(0.1, 0.26, steep) * smoothstep(12, 5, y), rk2 = Math.max(rocky, shoreR);   // 靠水的陡坡：岩石一路到水边
  c.lerp(rockCol(x, y, z), rk2); terrRock = Math.max(rk2, abK);
}
const GRASS_G = grassGround({ renderer, half: HALF, parks: lay.parks });   // 草皮贴图（开网页时自己拍）和画草地的公式
EARLY(); await BOOT.step('正在堆起岩峰…', 0.1);
const MTN = buildMountain({ TK });
const WET_U = { uT: { value: 0 }, uWetR: { value: 0.42 } };   // 岸边湿沙的时钟和反光（湖水每帧更新）
const terrainMat = addGroundDetail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); wetShore(terrainMat, WET_U);   // 加一层细细的深浅变化
// 离岛中心远到岸线 1.22~1.32 倍时压到湖底以下（方框的四边藏在湖底下面）
// 城堡两层平台里面：地面网格压到石砌基座下面（基座顶面就是广场地面；走路、摆东西照旧用 islandH）
//   上层往里 5 m 以内、贴着前庭那一条压到前庭高度——藏在上层基座里面，网格的斜面才不会从基座墙前面露出来
function castleMeshH(x, z, h) {   // 2026-12-23：外墙脚那圈岩石坡另外有细的网格（abbeybase.js），地形网格压低一点藏在下面
  if (!(h > CASTLE.y + 1)) return h; const d = abbeyDist(x, z); return d < 24 ? h - meshDropW(x, z, h) * smoothstep(24, 17, d) : h;
}
// 2026-12-23 岩峰的起伏：_local/abbey/mt_bake.py 让雨水冲出来的岩沟、岩脊（mountain.js，5 米一格）。只动看到的网格，layout.js 的地形、城的排法都不变
const cragH = (x, z, h) => (h > 95 ? h + MT.add(x, z) * smoothstep(13, 32, abbeyDist(x, z)) : h);   // 城堡脚下 13～32 米慢慢收平：那一圈盖着岩坡（abbeybase.js），地形鼓起来会从岩坡里冒出一块块直边的草
const bankCut = (x, z, h) => {   // 只有贴着水面的那一圈才算
  if (h > 0.6 || h < -1.4) return h; const t = islandT(x, z); if (t < 0.94 || t > 1.3) return h;
  const dx = IC.x - x, dz = IC.z - z, l = Math.hypot(dx, dz) || 1; let hi = -9; for (const d of [7.5, 5, 2.5]) { hi = Math.max(hi, TERR.islandH0(x + (dx / l) * d, z + (dz / l) * d)); if (hi > 3.2) break; }
  return h - 1.0 * smoothstep(1.8, 3.2, hi) * (1 - smoothstep(0.4, 0.6, h));
};
const landPost = (x, z, y) => { const h = bankCut(x, z, cragH(x, z, castleMeshH(x, z, y))), k = smoothstep(1.22, 1.32, islandT(x, z)); return h + (BED_Y - 0.5 - h) * k; };
const islandHFaded = (x, z) => landPost(x, z, TERR.topY(x, z));
// 2026-12-22 地面、路旁铺地、石墙是一整张切开的网（groundmesh.js）：这里给格子大小和「再加工」（城堡平台、岩峰、岸线），拿回来套颜色
// 分成一块块各自一个 mesh、共用同一组点：镜头外面的整块不画。[sx, sz, ox, oz]＝每块东西 sx 米、南北 sz 米，从 (ox, oz) 开始切
// 2026-12-23：以前一律正方形、从 0 开始切，主街镜头背后那几大块也跟着画 → 现在每一类各挑大小和起点（_local/r14/fc/ag_tri/ev5.mjs），块数 42 → 40，主街少画约 6 万面
function splitMeshes(g, mat, [sx, sz, ox, oz], opt = {}) {
  const I = g.index.array, P = g.attributes.position.array, B = new Map();
  for (let k = 0; k < I.length; k += 3) { const key = Math.floor((P[I[k] * 3] - ox) / sx) * 4096 + Math.floor((P[I[k] * 3 + 2] - oz) / sz); let l = B.get(key); if (!l) B.set(key, (l = [])); l.push(I[k], I[k + 1], I[k + 2]); }
  const out = [];
  for (const l of B.values()) {
    const s = new THREE.BufferGeometry(), b = new THREE.Box3(), v = new THREE.Vector3();
    for (const n in g.attributes) s.setAttribute(n, g.attributes[n]); s.setIndex(l);
    for (const i of l) b.expandByPoint(v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
    s.boundingBox = b; s.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(s, mat); m.receiveShadow = true; m.castShadow = !!opt.cast; scene.add(m); out.push(CUT.add(m));
  }
  return out;
}
EARLY(); await BOOT.step('正在整理島上的地面…', 0.3);
function bakedIsland(b) {   // 读存档的地面
  const t0 = performance.now(), g = new THREE.BufferGeometry(), idx = Array.from(b.isIdx); g.setAttribute('position', new THREE.BufferAttribute(b.isPos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(b.isCol, 3)); g.setAttribute('aPave', new THREE.BufferAttribute(b.isPave, 1)); g.setAttribute('aRock', new THREE.BufferAttribute(b.isRock, 1));
  window.__hillGreen = greenBanks(g, { fbm, colA: C.scrub, colB: C.forest });   // 平缓的坡改长草（hill.js）
  return { meshes: splitMeshes(g, terrainMat, [300, 300, 160, 160]), pos: b.isPos, idx, stats: b.meta.ground, ms: Math.round(performance.now() - t0), baked: true };
}
const ISLAND = GROUND ? bakedIsland(GROUND) : (() => {
  // 很陡的岸边（北岸）：水面穿过的那几格切成 1.25 米（2026-12-23 从湖上看：5 米一格，水边是一齿一齿的大三角）
  const steepShore = (x, z, w, d) => { const t = islandT(x + w / 2, z + d / 2); if (t < 0.97 || t > 1.36) return false; const c = islandHFaded(x + w / 2, z + d / 2); if (Math.abs(c) > 9) return false; let a = c, b = c; for (const u of [0, 0.5, 1]) for (const v of [0, 0.5, 1]) { const h = islandHFaded(x + w * u, z + d * v); if (h < a) a = h; if (h > b) b = h; } return a < 0.8 && b > -0.8 && b - a > 2; };
  const t0 = performance.now(), nx = 344, nz = 200, G = TERR.buildGround({ shore: steepShore, x0: -860, z0: -1250, dx: 1720 / nx, dz: 1000 / nz, nx, nz, hide: (x, z) => islandHFaded(x, z) < BED_Y - 0.15 }, landPost);
  {   // 2026-12-23：每条跨过水面的边，找出岸线真正经过的那一点，把离得近的格点搬过去（浪花线是照岸线公式算的，这样两条线才对得上）
    const P0 = G.pos, I0 = G.idx, best = new Map(), seen = new Set(), H0 = (x, z) => landPost(x, z, TERR.heightAs(TERR.NAT, x, z, TERR.islandH0(x, z))); let nS = 0;
    for (let i = 0; i < G.lab.length; i++) if (G.lab[i] === TERR.NAT && P0[i * 3 + 1] > -1.5 && P0[i * 3 + 1] < 3.5) { const h = H0(P0[i * 3], P0[i * 3 + 2]); if (h > 0 !== P0[i * 3 + 1] > 0) P0[i * 3 + 1] = h; }   // 水上水下跟算式相反的点先改正
    for (let k = 0; k < I0.length; k += 3) for (let q = 0; q < 3; q++) {
      const a = I0[k + q], b = I0[k + (q + 1) % 3], ya = P0[a * 3 + 1], yb = P0[b * 3 + 1]; if (ya > 0 === yb > 0 || G.lab[a] !== TERR.NAT || G.lab[b] !== TERR.NAT) continue; const id = a < b ? a * 4194304 + b : b * 4194304 + a; if (seen.has(id)) continue; seen.add(id);
      const xa = P0[a * 3], za = P0[a * 3 + 2], ex = P0[b * 3] - xa, ez = P0[b * 3 + 2] - za, fa = H0(xa, za), fb = H0(xa + ex, za + ez); let t = ya / (ya - yb);
      if (fa > 0 !== fb > 0) { let lo = 0, hi = 1; for (let r = 0; r < 11; r++) { const m = (lo + hi) / 2; if (H0(xa + ex * m, za + ez * m) > 0 === fa > 0) lo = m; else hi = m; } t = (lo + hi) / 2; }
      const v = t < 0.5 ? a : b, d = Math.min(t, 1 - t) * Math.hypot(ex, ez), o = best.get(v); if (!o || d < o[0]) best.set(v, [d, xa + ex * t, za + ez * t]);
    }
    for (const [v, [, x, z]] of best) { P0[v * 3] = x; P0[v * 3 + 1] = 0; P0[v * 3 + 2] = z; nS++; } G.stats.shoreSnap = nS;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3)); g.setIndex(G.idx); g.computeVertexNormals();
  const P = g.attributes.position, N = g.attributes.normal, n = P.count, cl = new Float32Array(n * 3), pave = new Float32Array(n), rock = new Float32Array(n), c = new THREE.Color();
  for (let i = 0; i < n; i++) { terrFlag = 0; terrRock = 0; islandColor(c, P.getX(i), P.getY(i), P.getZ(i), N.getY(i), G.lab[i]); pave[i] = terrFlag; rock[i] = terrRock; cl[i * 3] = c.r; cl[i * 3 + 1] = c.g; cl[i * 3 + 2] = c.b; }
  // 坡地里的石板 / 草照「连在一起的一整块」清理：紧挨着铺地、一样平的点跟着铺石板（边上才是自然的过渡）；广场里零星的小草块并成石板
  {
    const at = new Map(), key = (i) => Math.round(P.getX(i) * 50) * 4000000 + Math.round(P.getZ(i) * 50), par = new Int32Array(n).map((_, i) => i), find = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    const tip = new Uint8Array(n); for (const v of G.patch || []) tip[v] = 1;   // 路口尖角补的小片：只跟着旁边走，不影响旁边算石板还是草
    for (let i = 0; i < n; i++) if (G.lab[i] >= TERR.VERGE && !tip[i]) at.set(key(i), P.getY(i));
    for (let i = 0; i < n; i++) if (G.lab[i] === TERR.NAT) { const y = at.get(key(i)); if (y !== undefined && Math.abs(y - P.getY(i)) < 0.05 && N.getY(i) > 0.88) pave[i] = Math.max(pave[i], 0.8); }
    const steep = (i) => N.getY(i) < 0.9; for (let i = 0; i < n; i++) if (G.lab[i] === TERR.NAT && steep(i)) pave[i] = 0;   // 陡于 26 度：草坡，不铺石板
    const I = G.idx, area = new Float32Array(n), stp = new Float32Array(n), grass = (i) => G.lab[i] === TERR.NAT && pave[i] < 0.78;
    for (let k = 0; k < I.length; k += 3) { const a = I[k], b = I[k + 1], c2 = I[k + 2]; if (grass(a) && grass(b)) par[find(a)] = find(b); if (grass(b) && grass(c2)) par[find(b)] = find(c2); if (grass(a) && grass(c2)) par[find(a)] = find(c2); }
    for (let k = 0; k < I.length; k += 3) { const a = I[k], b = I[k + 1], c2 = I[k + 2], g0 = grass(a) ? a : grass(b) ? b : grass(c2) ? c2 : -1; if (g0 < 0) continue; const r = find(g0), s = Math.abs((P.getX(b) - P.getX(a)) * (P.getZ(c2) - P.getZ(a)) - (P.getX(c2) - P.getX(a)) * (P.getZ(b) - P.getZ(a))) / 2; area[r] += s; stp[r] += s * (1 - N.getY(g0)); }
    // 太窄的也清掉（形态学的「开」）：草地里离石板 1.3 m 以上的点算「草心」，从草心往外 1.9 m 内的草留着，其余（细条、尖角）铺石板；石板伸进草里的细条、尖角反过来变成草
    const mv = new Uint8Array(n); let nS = 0;
    for (let i = 0; i < n; i++) if (grass(i) && inCity(P.getX(i), P.getZ(i))) { const r = find(i), sl = stp[r] / (area[r] || 1); if ((area[r] < 160 && sl < 0.15) || (area[r] < 30 && sl < 0.28)) mv[i] = 1; }
    const isG = new Uint8Array(n), nat = new Uint8Array(n); const cty = new Uint8Array(n), nearC = new Set(), ck = (i, a = 0, b = 0) => (Math.floor(P.getX(i) / 8) + a) * 4096 + Math.floor(P.getZ(i) / 8) + b;
    // 2026-12-22 道路检查：城外 8 m 内的草也一起算（只当「草」看、不改成石板）。以前城的范围一刀切断：城边的窄草带被当成碎草并成石板，石板边跟着粗格子走成一排锯齿
    for (let i = 0; i < n; i++) if (G.lab[i] === TERR.NAT && inCity(P.getX(i), P.getZ(i))) { cty[i] = 1; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) nearC.add(ck(i, a, b)); }
    for (let i = 0; i < n; i++) { nat[i] = G.lab[i] === TERR.NAT && (cty[i] || (pave[i] <= 1.5 && nearC.has(ck(i)))) ? 1 : 0; isG[i] = nat[i] && (!cty[i] || (grass(i) && !mv[i])) ? 1 : 0; }
    const open = (inside, coreD, growD, anchor) => {   // 回传：inside 里面属于「够宽」的点
      const d = new Float32Array(n).fill(99), E = (a, b) => Math.hypot(P.getX(a) - P.getX(b), P.getZ(a) - P.getZ(b));
      const relax = (dist, seedOut, times) => { for (let t = 0; t < times; t++) for (let k = 0; k < I.length; k += 3) for (let q = 0; q < 3; q++) { const a = I[k + q], b = I[k + (q + 1) % 3]; if (!nat[a] || !nat[b]) continue; const w = E(a, b); if ((seedOut || inside[b]) && dist[a] + w < dist[b]) dist[b] = dist[a] + w; if ((seedOut || inside[a]) && dist[b] + w < dist[a]) dist[a] = dist[b] + w; } };
      for (let i = 0; i < n; i++) if (nat[i] && !inside[i]) d[i] = 0; relax(d, true, 3);
      const g = new Float32Array(n).fill(99); for (let i = 0; i < n; i++) if (inside[i] && (d[i] >= coreD || (anchor && anchor(i)))) g[i] = 0; relax(g, false, 3);
      const out = new Uint8Array(n); for (let i = 0; i < n; i++) out[i] = inside[i] && g[i] <= growD ? 1 : 0; return out;
    };
    const g2 = open(isG, 1.3, 1.9), pv0 = new Uint8Array(n); for (let i = 0; i < n; i++) pv0[i] = nat[i] && !g2[i] ? 1 : 0;
    const p2 = open(pv0, 1.2, 1.8, (i) => Math.abs((at.get(key(i)) ?? 1e9) - P.getY(i)) < 0.12);   // 紧挨着路旁铺地、一样高的石板不算细条（墙底下的不算挨着：以前墙外坡上孤零零留着一块石板）
    // 草地中间孤零零的一块石板（不挨着路旁铺地、不到 160 平方米）：变成草
    { const pr = new Int32Array(n).map((_, i) => i), fd = (i) => { while (pr[i] !== i) { pr[i] = pr[pr[i]]; i = pr[i]; } return i; }, ar = new Float32Array(n), an = new Uint8Array(n);
      for (let k = 0; k < I.length; k += 3) for (let q = 0; q < 3; q++) { const a = I[k + q], b = I[k + (q + 1) % 3]; if (p2[a] && p2[b]) pr[fd(a)] = fd(b); }
      for (let k = 0; k < I.length; k += 3) { const a = I[k], b = I[k + 1], c2 = I[k + 2]; if (p2[a]) ar[fd(a)] += Math.abs((P.getX(b) - P.getX(a)) * (P.getZ(c2) - P.getZ(a)) - (P.getX(c2) - P.getX(a)) * (P.getZ(b) - P.getZ(a))) / 2; }
      for (let i = 0; i < n; i++) if (p2[i] && Math.abs((at.get(key(i)) ?? 1e9) - P.getY(i)) < 0.12) an[fd(i)] = 1;
      for (let i = 0; i < n; i++) if (p2[i] && !an[fd(i)] && ar[fd(i)] < 160) p2[i] = 0; }
    for (let i = 0; i < n; i++) if (cty[i]) { if (p2[i]) { if (isG[i] || mv[i]) { nS++; rock[i] = 0; } pave[i] = 1; } else { pave[i] = 0; } }
    // 草和石板的交界修圆（2026-12-22 第三轮）：路旁的铺地、坡地当成一整张来算——「几成石板」跟旁边的点来回平均，边线变成顺的弧线，
    //   伸出去的细条、尖角、碎块自己就化掉了（以前只修坡地那一半，铺地那一半的边还是格子切出来的锯齿）。紧挨着路边的点不动
    {
      const wid = new Map(), w = new Int32Array(n).fill(-1); let m = 0; const val = [], pin = [], cnt = [];
      const roadAt = new Set(); for (let i = 0; i < n; i++) if (TERR.isRoadLab(G.lab[i])) roadAt.add(key(i));
      // 每个点周围的三角面一共多大：不到 0.25 平方米的是路边切出来的碎面，法线是歪的，不能拿来判断陡不陡（2026-12-22 第二轮检查：铺地上冒出一小块一小块绿草）
      const ringA = new Float32Array(n), eA = new THREE.Vector3(), eB = new THREE.Vector3(), eC = new THREE.Vector3(); for (let k = 0; k < I.length; k += 3) { eC.fromBufferAttribute(P, I[k]); const s = eA.fromBufferAttribute(P, I[k + 1]).sub(eC).cross(eB.fromBufferAttribute(P, I[k + 2]).sub(eC)).length() / 2; for (let q = 0; q < 3; q++) ringA[I[k + q]] += s; }
      for (let i = 0; i < n; i++) {
        if (tip[i] || TERR.isRoadLab(G.lab[i]) || !(nat[i] || G.lab[i] >= TERR.VERGE)) continue;
        const unk = G.lab[i] >= TERR.VERGE && ringA[i] < 0.25 && N.getY(i) < 0.6, v = N.getY(i) < (G.lab[i] >= TERR.VERGE ? 0.6 : 0.8) ? 0 : pave[i] > 1.5 ? 1 : pave[i], k = key(i) + ':' + Math.round(P.getY(i) * 12); let q = wid.get(k); if (q === undefined) { q = m++; wid.set(k, q); val.push(0); pin.push(0); cnt.push(0); }
        w[i] = q; if (!unk) { val[q] += v; cnt[q]++; } if (roadAt.has(key(i)) && G.lab[i] >= TERR.VERGE) pin[q] = 1;
      }
      let f = Float32Array.from(val, (v, i) => (cnt[i] ? v / cnt[i] : -1));
      for (let t = 0; t < 12; t++) {   // 碎面自己说不准是石板还是草：跟着旁边说得准的（旁边石板就石板、旁边草坡就草），一圈圈往里传；都没有的才当石板
        const sm = new Float32Array(m), ct = new Float32Array(m); let left = 0;
        for (let k = 0; k < I.length; k += 3) for (let q = 0; q < 3; q++) { const a = w[I[k + q]], b = w[I[k + (q + 1) % 3]]; if (a < 0 || b < 0 || a === b) continue; if (f[a] < 0 && f[b] >= 0) { sm[a] += f[b]; ct[a]++; } if (f[b] < 0 && f[a] >= 0) { sm[b] += f[a]; ct[b]++; } }
        for (let i = 0; i < m; i++) if (f[i] < 0) { if (ct[i]) f[i] = sm[i] / ct[i]; else left++; } if (!left) break;
      }
      for (let i = 0; i < m; i++) if (f[i] < 0) f[i] = 1; const f0 = f.slice();
      for (let t = 0; t < 7; t++) {
        const sm = new Float32Array(m), ct = new Float32Array(m); for (let k = 0; k < I.length; k += 3) for (let q = 0; q < 3; q++) { const a = w[I[k + q]], b = w[I[k + (q + 1) % 3]]; if (a < 0 || b < 0 || a === b) continue; const d = 1 / (0.3 + Math.hypot(P.getX(I[k + q]) - P.getX(I[k + (q + 1) % 3]), P.getZ(I[k + q]) - P.getZ(I[k + (q + 1) % 3]))); sm[a] += f[b] * d; ct[a] += d; sm[b] += f[a] * d; ct[b] += d; }
        for (let i = 0; i < m; i++) if (!pin[i] && ct[i]) f[i] = 0.4 * f[i] + (0.6 * sm[i]) / ct[i];
      }
      for (let i = 0; i < n; i++) if (w[i] >= 0 && pave[i] <= 1.5) pave[i] = Math.min(1, Math.max(0, (f[w[i]] - 0.5) * 1.9 + 0.5));   // 拉回清楚的边
      // 2026-12-23：路边孤零零剩下的一小片石板（不到 8 平方米、四周大半是草）改成草；石板里的一小片草（不到 4 平方米、不陡）改成石板
      {
        const T3 = []; for (let k = 0; k < I.length; k += 3) { const a = w[I[k]], b = w[I[k + 1]], c = w[I[k + 2]]; if (a >= 0 && b >= 0 && c >= 0 && a !== b && b !== c && a !== c && pave[I[k]] <= 1.5) T3.push(k); }
        const N3 = T3.length, st = new Uint8Array(N3), pr = new Int32Array(N3).map((_, i) => i), fd = (i) => { while (pr[i] !== i) { pr[i] = pr[pr[i]]; i = pr[i]; } return i; }, Ed = new Map(), per = new Float32Array(N3), oth = new Float32Array(N3), ar = new Float32Array(N3), flat = new Float32Array(N3);
        const el = (a, b) => Math.hypot(P.getX(a) - P.getX(b), P.getY(a) - P.getY(b), P.getZ(a) - P.getZ(b));
        for (let t = 0; t < N3; t++) { const k = T3[t], V = [I[k], I[k + 1], I[k + 2]]; st[t] = pave[V[0]] + pave[V[1]] + pave[V[2]] >= 1.5 ? 1 : 0; const s = eA.fromBufferAttribute(P, V[1]).sub(eC.fromBufferAttribute(P, V[0])).cross(eB.fromBufferAttribute(P, V[2]).sub(eC)); ar[t] = s.length() / 2; flat[t] = Math.abs(s.y) / 2; }
        for (let t = 0; t < N3; t++) { const k = T3[t]; for (let q = 0; q < 3; q++) { const i0 = I[k + q], i1 = I[k + (q + 1) % 3], a = w[i0], b = w[i1], e = a < b ? a * m + b : b * m + a, o = Ed.get(e), l = el(i0, i1); per[t] += l; if (o === undefined) { Ed.set(e, t); continue; } per[t] -= l; per[o] -= l; if (st[o] === st[t]) pr[fd(o)] = fd(t); else { oth[t] += l; oth[o] += l; } } }
        const cA = new Float32Array(N3), cO = new Float32Array(N3), cP = new Float32Array(N3), cF = new Float32Array(N3); for (let t = 0; t < N3; t++) { const r = fd(t); cA[r] += ar[t]; cO[r] += oth[t]; cP[r] += per[t]; cF[r] += flat[t]; }
        const flip = (t) => { const r = fd(t); return cO[r] > 0.15 && ((cO[r] >= 0.8 * cP[r] && (st[t] ? cA[r] < 8 : cA[r] < 4 && cF[r] > 0.88 * cA[r])) || (st[t] && cA[r] < 1.6 && cO[r] >= 0.3 * cP[r])); }, keep = [new Uint8Array(m), new Uint8Array(m)], to = new Int8Array(m).fill(-1); let nF = 0;
        for (let t = 0; t < N3; t++) if (!flip(t)) for (let q = 0; q < 3; q++) keep[st[t]][w[I[T3[t] + q]]] = 1;
        for (let t = 0; t < N3; t++) if (flip(t)) { nF++; for (let q = 0; q < 3; q++) { const a = w[I[T3[t] + q]]; if (!keep[st[t]][a]) to[a] = st[t] ? 0 : 1; } }
        for (let i = 0; i < n; i++) if (w[i] >= 0 && to[w[i]] >= 0 && pave[i] <= 1.5) pave[i] = to[w[i]];
        G.stats.paveFlip = nF;
        const has = [new Uint8Array(m), new Uint8Array(m)]; for (let t = 0; t < N3; t++) { const k = T3[t], s1 = pave[I[k]] + pave[I[k + 1]] + pave[I[k + 2]] >= 1.5 ? 1 : 0; for (let q = 0; q < 3; q++) has[s1][w[I[k + q]]] = 1; } let nC = 0;
        for (let i = 0; i < n; i++) if (w[i] >= 0 && pave[i] <= 1.5) { const a = w[i]; if (pave[i] > 0.4 && !has[1][a]) { pave[i] = 0.15; nC++; } else if (pave[i] < 0.6 && !has[0][a]) { pave[i] = 0.85; nC++; } } G.stats.paveChip = nC;
      }
      for (const [v, a, b, c2, wa, wb, wc] of G.patchRef || []) pave[v] = pave[a] * wa + pave[b] * wb + pave[c2] * wc;   // 路口尖角补的小片：石板还是草，跟着旁边的老铺地
    }
    G.stats.grassMerged = nS;
    {
      const id = new Map(), rp = new Int32Array(n).fill(-1); let m = 0; const v0 = [], c0 = []; for (let i = 0; i < n; i++) { if (!cty[i] || P.getY(i) > 95) continue; const k = key(i) + ':' + Math.round(P.getY(i) * 12); let q = id.get(k); if (q === undefined) { q = m++; id.set(k, q); v0.push(0); c0.push(0); } rp[i] = q; v0[q] += rock[i]; c0[q]++; }
      let f = Float32Array.from(v0, (v, i) => v / c0[i]); for (let t = 0; t < 3; t++) { const sm = new Float32Array(m), ct = new Float32Array(m); for (let k = 0; k < I.length; k += 3) for (let q = 0; q < 3; q++) { const a = rp[I[k + q]], b = rp[I[k + (q + 1) % 3]]; if (a < 0 || b < 0 || a === b) continue; sm[a] += f[b]; ct[a]++; sm[b] += f[a]; ct[b]++; } for (let i = 0; i < m; i++) if (ct[i]) f[i] = 0.4 * f[i] + (0.6 * sm[i]) / ct[i]; }
      for (let i = 0; i < n; i++) if (rp[i] >= 0 && G.lab[i] === TERR.NAT && P.getY(i) > 1.8) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = smoothstep(40, 56, abbeyDist(x, z)); if (k <= 0) continue; const r0 = rock[i], r1 = Math.min(f[rp[i]], 0.4), r2 = r0 + (r1 - r0) * k; if (Math.abs(r2 - r0) < 0.01) continue; rock[i] = r2;
        c.copy(C.scrub).lerp(C.forest, 0.5 * fbm(x * 0.03, z * 0.03, 6)).lerp(C.lawn, 0.85 * parkK(x, z)).lerp(rockCol(x, y, z), r2); cl[i * 3] = c.r; cl[i * 3 + 1] = c.g; cl[i * 3 + 2] = c.b;
      }
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('aPave', new THREE.BufferAttribute(pave, 1)); g.setAttribute('aRock', new THREE.BufferAttribute(rock, 1));
  window.__hillGreen = greenBanks(g, { fbm, colA: C.scrub, colB: C.forest });
  return { meshes: splitMeshes(g, terrainMat, [300, 300, 160, 160]), pos: P.array, idx: G.idx, stats: G.stats, ms: Math.round(performance.now() - t0) };   // 地形不投影子（省三角面）
})();
GROUND = null;   // 用完就放掉
window.__groundDump = () => { const g = ISLAND.meshes[0].geometry.attributes; return { foot: FOOT_OUT, pave: TERR.PM.g, pv: TERR.pv, wl: TERR.wl, wk: TERR.wk, OV: TERR.OV, parSegs: TERR.parSegs, stats: TERR.stats, print: window.__groundPrint, is: { pos: ISLAND.pos, idx: ISLAND.idx, col: g.color.array, pave: g.aPave.array, rock: g.aRock.array, stats: ISLAND.stats } }; };   // 存档用（bake_ground.mjs）
// 画出来的地面在 (x, z) 有多高（直接量地形网格的三角面，第一次用到才登记）：城堡脚下的网格压低过、大山加了岩沟，跟 layout.js 的地形差好几米
//   2026-12-23 检查：以前走路照 layout.js 的地形，人在岩坡、山坡上浮着 1～6 米
function landTop(x, z) {
  const P = ISLAND.pos, I = ISLAND.idx, S = 5, key = (i, j) => (i + 2048) * 4096 + j + 2048;
  if (!LAND_C) {
    LAND_C = new Map();
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; if (Math.max(P[a + 1], P[b + 1], P[c + 1]) < 66) continue;
      const i0 = Math.floor(Math.min(P[a], P[b], P[c]) / S), i1 = Math.floor(Math.max(P[a], P[b], P[c]) / S), j0 = Math.floor(Math.min(P[a + 2], P[b + 2], P[c + 2]) / S), j1 = Math.floor(Math.max(P[a + 2], P[b + 2], P[c + 2]) / S);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j), l = LAND_C.get(k); if (l) l.push(t); else LAND_C.set(k, [t]); }
    }
  }
  let y = -1e9;
  for (const t of LAND_C.get(key(Math.floor(x / S), Math.floor(z / S))) || []) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, bx = P[b] - P[a], bz = P[b + 2] - P[a + 2], cx = P[c] - P[a], cz = P[c + 2] - P[a + 2], D = bx * cz - cx * bz; if (Math.abs(D) < 1e-7) continue;
    const u = ((x - P[a]) * cz - cx * (z - P[a + 2])) / D, v = (bx * (z - P[a + 2]) - (x - P[a]) * bz) / D; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
    y = Math.max(y, P[a + 1] + (P[b + 1] - P[a + 1]) * u + (P[c + 1] - P[a + 1]) * v);
  }
  return y;
}
{   // 安全网（2026-12-23）
  const S = 20, x0 = -600, z0 = -1010, nx = 60, nz = 36, m = 2, gx = nx * m + 1, gz = nz * m + 1, h = new Float32Array(gx * gz), pos = [], idx = [], ok = [];
  for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) h[j * gx + i] = TERR.topY(x0 + (i * S) / m, z0 + (j * S) / m);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    let lo = 1e9; for (let b = -m; b <= m; b++) for (let a = -m; a <= m; a++) { const u = i * m + a, v = j * m + b; if (u >= 0 && v >= 0 && u < gx && v < gz) lo = Math.min(lo, h[v * gx + u]); }
    ok.push(lo > 1.4 && inCity(x0 + i * S, z0 + j * S) ? 1 : 0); pos.push(x0 + i * S, Math.max(0.4, lo - 2.5), z0 + j * S);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (ok[a] && ok[c] && ok[b]) idx.push(a, c, b); if (ok[b] && ok[c] && ok[d]) idx.push(b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const net = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#17140F' })); net.name = 'underlay'; scene.add(net); window.__underlay = { tris: idx.length / 3 };   // 检查用
}
window.__houseDist = (x, z) => TERR.houseDist(x, z);   // 检查用：离最近的房子多远（拍照工具别把镜头放进房子里）
window.__terrRoads = () => TERR.RD.map((R, k) => (R.skip ? null : { k, kind: R.rd.kind, name: R.rd.name || '', half: R.half, pts: Array.from({ length: R.i1 - R.i0 }, (_, j) => [+TERR.S.SX[R.i0 + j].toFixed(2), +TERR.S.SZ[R.i0 + j].toFixed(2), +TERR.S.SY[R.i0 + j].toFixed(2)]) })).filter(Boolean);   // 检查用：挖平以后真正铺出来的每条路（道路拍照检查 _local/road_audit）
{ const d = DEPTH1.geo(ISLAND.meshes[0], ISLAND.idx); if (d) CUT.add(d, { inner: true }); CUT.land(ISLAND.pos); } window.__cut = (k) => CUT.probe(k); window.__cut.R = CUT.recs;   // 检查用：__cut(0)＝整块画（逐点比有没有少画）   // 地面分二十几块画，先画深度的合成一次
window.__terr = () => ({ ...TERR.stats, groundMs: ISLAND.ms, groundTiles: ISLAND.meshes.length });   // 检查用

// 迷宫区两套（天花板 450 m / 1300 m，见 layout.js 的 CEIL）：单独的网格直接开关；
// 合在大批里的树、平台记下矩阵，换套时把另一套缩成 0（setCeil）
// 真正画出来的地面高度（照三角面，不是算式）：mesh 上 (cx, cz) 附近 R 米，回传 (x, z) => y
function landOf(mesh, cx, cz, R) {
  const p = mesh.geometry.attributes.position, ix = mesh.geometry.index ? mesh.geometry.index.array : null, n = (ix ? ix.length : p.count) / 3, T = [];
  for (let t = 0; t < n; t++) { const q = [0, 1, 2].map((k) => (ix ? ix[t * 3 + k] : t * 3 + k)), X = q.map((i) => p.getX(i)), Z = q.map((i) => p.getZ(i)); if (Math.min(...X) < cx + R && Math.max(...X) > cx - R && Math.min(...Z) < cz + R && Math.max(...Z) > cz - R) T.push([X, q.map((i) => p.getY(i)), Z]); }
  return (x, z) => {
    let y = -1e9; for (const [X, Y, Z] of T) { const D = (X[1] - X[0]) * (Z[2] - Z[0]) - (X[2] - X[0]) * (Z[1] - Z[0]); if (Math.abs(D) < 1e-7) continue; const u = ((x - X[0]) * (Z[2] - Z[0]) - (X[2] - X[0]) * (z - Z[0])) / D, v = ((X[1] - X[0]) * (z - Z[0]) - (x - X[0]) * (Z[1] - Z[0])) / D; if (u > -1e-4 && v > -1e-4 && u + v < 1.0001) y = Math.max(y, Y[0] + (Y[1] - Y[0]) * u + (Y[2] - Y[0]) * v); }
    return y > -1e8 ? y : null;
  };
}
// 离两座城门（连两边的塔，各当成一个长方块）多远；负的＝在墙肚子里
function gateD(x, z) {
  const r = (u, w, U, W) => { const a = Math.abs(u) - U, b = Math.abs(w) - W; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); }, c = Math.cos(PHI_A), q = Math.sin(PHI_A), X = x - UG.x, Z = z - UG.z;
  return Math.min(r(x - WG.x, z - WG.z - 2, 28.5, 7), r(-X * q + Z * c, X * c + Z * q, 21.8, 7));
}
const LAB = { v: 'low', meshes: { low: [], high: [] }, inst: { low: [], high: [] } };
const labInst = (v, im, i, m) => { if (v) LAB.inst[v].push([im, i, m.clone()]); };
const LAB_MOSS = new THREE.Color('#5E6E3E');   // 迷宫区岛上岩石的青苔（手游 SAOIF 迷宫区入口那片是长青苔的岩场）
const ISL_LOD = [];
for (const isl of islets) {
  const rad = isl.R * 1.45;
  const hRaw = (x, z) => { const h = isletH(isl, x, z), k = smoothstep(0.82, 1, Math.hypot(x - isl.x, z - isl.z) / rad); return h + (BED_Y - 0.5 - h) * k; };
  const hFn = (x, z) => { const h = hRaw(x, z); if (isl.id !== 'labyrinth' || h > 0.3 || h < -1.2) return h; let n = 0; for (let a = 0; a < 8; a++) if (hRaw(x + Math.cos(a * 0.7854) * 9, z + Math.sin(a * 0.7854) * 9) > 0.25 || hRaw(x + Math.cos(a * 0.7854) * 15, z + Math.sin(a * 0.7854) * 15) > 0.25) n++; return n === 8 ? 0.35 : h; };
  const toShore = (g, rings, segs) => {
    const p = g.attributes.position, at = (i, k) => 1 + (i - 1) * segs + k;
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), H = (r) => hRaw(isl.x + c * r, isl.z + q * r), R0 = (i) => (rad * i) / rings, hit = new Set(); let h1 = H(R0(rings));
      for (let i = rings - 1; i > 1; i--) { const h2 = h1, h0 = H(R0(i)); h1 = h0; if (h0 > 0 === h2 > 0) continue; let lo = R0(i), hi = R0(i + 1); for (let n = 0; n < 12; n++) { const m = (lo + hi) / 2; if (H(m) > 0 === h0 > 0) lo = m; else hi = m; } const r = (lo + hi) / 2, j = r - R0(i) < R0(i + 1) - r ? i : i + 1; if (hit.has(j) || j >= rings) continue; hit.add(j); p.setX(at(j, k), isl.x + c * r); p.setZ(at(j, k), isl.z + q * r); }
    }
    return g;
  };
  // 沙滩岛（2026-12-24）：哪里长沙丘草——沙丘背上一片片、树脚一圈；颜色混进草色，地形着色器和 sand.js 的草丛都照这个颜色认
  const veg = (x, y, z) => { let v = smoothstep(0.5, 0.68, noise2(x * 0.024, z * 0.024, 71) * 0.62 + noise2(x * 0.075, z * 0.075, 72) * 0.38) * smoothstep(3.2, 5.4, y); for (const t of isl.trees) { const d = Math.hypot(x - t.x, z - t.z); if (d < 1.9 * t.s) v = Math.max(v, 0.95 * (1 - smoothstep(0.7 * t.s, 1.9 * t.s, d))); } return v; };
  const dR = isl.kind === 'sand' ? 66 : Math.min(112, Math.max(24, Math.round(rad / (isl.kind === 'forest' ? 4 : 3.4)))), dS = isl.kind === 'sand' ? 216 : Math.min(330, Math.max(64, Math.round((Math.PI * 2 * rad) / (isl.kind === 'forest' ? 7 : 5.6)))), disc = toShore(discGeo(isl.x, isl.z, rad, dR, dS), dR, dS);
  const colF = (c, x, y, z, ny) => {
    if (y < -0.2) { c.copy(C.shallow).lerp(C.deep, Math.min(1, -y / 14)).lerp(C.sand, smoothstep(-9, -3.5, y)); return; }   // 水下 3.5 米以内还是沙子色：以前一下水就是蓝的，跟岸上的点连成的大三角形把蓝色拖到草坡上，一道道淡蓝条纹
    if (y < 1.4 || isl.kind === 'sand') { c.copy(C.sand).lerp(C.sandRock, isl.kind === 'sand' ? 0.15 * fbm(x * 0.05, z * 0.05, 2) : 0); if (isl.kind === 'sand') c.lerp(C.wild, 0.68 * veg(x, y, z)); return; }
    const steep = 1 - ny;
    c.copy(isl.kind === 'forest' ? C.forest : C.wild).lerp(C.lawn2, fbm(x * 0.04, z * 0.04, isl.seed) * 0.5);
    { const k = smoothstep(0.27, 0.46, steep); if (k > 0) { c.lerp(rockCol(x, y, z), k); terrRock = k; } }   // 2026-12-24：陡的地方是真的岩壁（以前只是草皮染灰）；高处照样长草
    if (isl.id === 'labyrinth') c.lerp(LAB_MOSS, 0.45 * smoothstep(0.35, 0.7, fbm(x * 0.035, z * 0.035, 9)) * (1 - smoothstep(0.55, 0.85, steep)));
  };
  // 2026-12-24：山脊是「折纸」一样的尖棱 → 磨圆（石板路、码头、小屋、迷宫柱脚下的平台、水边不动）
  const offP = (x, z, d) => (isl.v && labNear(isl.v, x, z, d)) || (isl.foot && Math.hypot(x - isl.foot.x, z - isl.foot.z) < isl.foot.rb + d) || isl.huts.some((h) => Math.hypot(x - h.x, z - h.z) < Math.max(h.w, h.d) * 0.75 + d);
  const round = isl.kind === 'sand' ? null : (p) => smoothDisc(p, dR, dS, (x, y, z) => { const k = smoothstep(2.5, 6, y); return k > 0 && !offP(x, z, 9) ? k : 0; });
  const m = new THREE.Mesh(terrainGeo(disc, hFn, colF, round), terrainMat); m.receiveShadow = true; scene.add(m); isl.land = m;
  // 山脊和坡上：半埋的石头、灌木（bush＝矮矮的圆树往下埋，跟树一起画、一起换远近）
  isl.bush = []; if (isl.kind !== 'sand') {
    const H = discH(disc.attributes.position, isl.x, isl.z, rad, dR, dS), big = isl.id === 'labyrinth', S = { x: isl.x, z: isl.z, R: isl.R * 0.97, seed: isl.seed * 3 + (isl.v === 'high' ? 1 : 0) }, near = (L, x, z, d) => L.some((t) => Math.hypot(t.x - x, t.z - z) < d);
    const list = spotsOn(S, H, big ? 130 : Math.round(isl.R * (isl.kind === 'forest' ? 0.14 : 0.36)), (x, z, y, cv, sl) => (offP(x, z, 7) || near(isl.trees, x, z, 3.4) ? 0 : 0.16 + 0.8 * smoothstep(0.15, 1.1, cv) + 0.35 * smoothstep(0.55, 0.95, sl)));
    isl.knoll = buildKnolls({ scene, mat: terrainMat, list, key: isl.id + (isl.v || ''), cast: big }); isl.topH = (x, z) => (Math.hypot(x - isl.x, z - isl.z) > rad * 0.8 || offP(x, z, 9) ? null : H(x, z)); if (isl.v && isl.knoll) LAB.meshes[isl.v].push(isl.knoll.m);
    for (const [x, z, , , , q] of spotsOn({ ...S, seed: S.seed + 50 }, H, big ? 120 : isl.kind === 'forest' ? 0 : Math.round(isl.R * 0.2), (x, z, y, cv, sl) => (sl > 0.95 || offP(x, z, 8) || near(isl.trees, x, z, 4.5) || near(isl.bush, x, z, 2.2) ? 0 : (0.1 + 0.7 * smoothstep(0.1, 0.9, cv)) * (0.35 + 1.3 * smoothstep(0.4, 0.7, noise2(x * 0.03, z * 0.03, 77)))))) isl.bush.push({ x, z, s: 0.62 + 0.85 * q, type: 'round', bush: 1 });
  }
  if (isl.v) LAB.meshes[isl.v].push(m);
  // 2026-12-23 大一点的岛：离岛边 650 米外换一份粗的（迷宫岛一份 3.2 万面，在城里每个镜头都整份画）；石阶路两边压低一点，免得粗地形盖住路
  if (rad > 140) {
    const f = new THREE.Mesh(terrainGeo(discGeo(isl.x, isl.z, rad, Math.round(rad / 21), Math.round((Math.PI * 2 * rad) / 45)), (x, z) => hFn(x, z) - (isl.v && labNear(isl.v, x, z, 16) ? 1.6 : 0), colF), terrainMat);
    f.receiveShadow = true; f.visible = false; scene.add(f); ISL_LOD.push([isl, m, f, rad + 650]);
  }
}

EARLY(); await BOOT.step('正在掛上天空…', 0.3);
// ---------- 湖、湖底、天花板、外圈支柱 ----------
const water = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_EDGE, 220).rotateX(-Math.PI / 2));   // 材质见下面 WATER（water.js）
water.position.set(FLOOR_C.x, 0, FLOOR_C.z); water.renderOrder = 2;
const bed = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_EDGE, 220).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#284F5C', roughness: 1 }));
bed.position.set(FLOOR_C.x, BED_Y, FLOOR_C.z);
scene.add(water, bed);
// 天、云、天花板（2026-12-24 第十批）：全部在 sky.js 用同一条公式画——天花板（上一层的底）颜色就是它背后的天，只多一点大梁的淡影，所以边看不出来了
const SKY = buildSky({ renderer, half: HALF, floor: FLOOR_C, noCloud: !!params.get('noclouds'),
  dirs: { day: { sun: TIMES.day.dir }, dusk: { sun: TIMES.dusk.glow, light: [0.9, 0.03, 0.42] }, night: { sun: TIMES.night.moon, key: TIMES.night.dir, keyK: 2.2 } } });
// 立体的圣诞老人（santa.js）：只有圣诞节那几天（或网址加 sleigh=1）才载
const SANTA3 = { o: null, on: false, load: async (frame) => { const S = await import('./santa.js'); await S.SANTA_READY; const o = await S.buildSanta({ half: FX_LEVEL < 2, frame }); if (!o.tris) return; o.obj.userData.noGI = true; o.obj.traverse((m) => m.layers.set(1)); SANTA3.o = o; } };
if (SKY.sleigh && SKY.sleigh.want() && !LITE) SANTA3.p = SANTA3.load(() => new Promise((r) => setTimeout(r, 0))).catch((e) => console.warn('立体的圣诞老人没载到，先用平的', e));
const ceilMat = SKY.ceilMat;
const ceiling = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_EDGE + 40, 160).rotateX(Math.PI / 2), ceilMat);
ceiling.position.set(FLOOR_C.x, CEILING, FLOOR_C.z); ceiling.renderOrder = 59;   // 排在别的实心东西后面画：被房子、山挡住的地方不用算
scene.add(ceiling);
let ceilTo = null, rimPoles = null;   // 换天花板高度（迷宫区换套时调）；外圈支柱
{
  // 外圈支柱：原作远景里是细细的浅色柱子（广场离西边缘只有约 450 m，深色粗柱子会像一圈铁笼）
  const steel = new THREE.MeshStandardMaterial({ color: '#CDBBA4', roughness: 0.86, metalness: 0 });   // 2026-12-24：真的石柱（以前是一条半透明的带子）
  // 原作远景里画面中看得到 6 根（正中间那根被山挡住）→ 一圈 22 根、第 0 根在正北（_local/count_rim_pillars.mjs 算的）
  const N = 22, rr = FLOOR_EDGE + 12;
  const pil = new THREE.InstancedMesh(new THREE.LatheGeometry([[1.5, 0], [1.5, 0.152], [1.24, 0.156], [1.2, 0.17], [1.02, 0.182], [0.97, 0.46], [1.1, 0.465], [1.1, 0.477], [0.95, 0.482], [0.9, 0.9], [1.4, 1]].map((q) => new THREE.Vector2(...q)), 14), steel, N);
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
    // 2026-12-20 改成浅色花岗岩大石板 + 卵石（以前 0.62 × 0.42 m 一样大的小砖，近看像浴室瓷砖）：花纹在 ground.js 的 makePave，
    //   照「沿路几米、离中线几米」排（aRoad，见下面「道路」那段），不再照世界座标——石板顺着路铺，主街中线才摆得了嵌石带和菱形嵌片
    Object.assign(sh.uniforms, PAVE.U, PAVE.FACE);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPW2;\nattribute vec4 aRoad;\nvarying vec4 vRoad;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPW2 = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRoad = aRoad;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPW2;\nvarying vec4 vRoad;\n' + PAVE.FDECL + PAVE.FRAG + '\n' + PAVE.STONE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + PAVE.ROAD)
      .replace('#include <roughnessmap_fragment>', PAVE.ROUGH)
      .replace('#include <normal_fragment_maps>', PAVE.NORMAL);
    addNightGround(sh, 'vPW2'); gateDim(sh, 'vPW2');
  };
  return m;
}

EARLY(); await BOOT.step('正在鋪石板…', 0.1);
// ---------- 道路 ----------
// 2026-12-21 起路面、梯级、转角平台、挡土墙的三角面都由 terrace.js 算（见那边的说明）：横着放平、陡的地方真的一级一级；
//   这里只负责套材质。aRoad＝[沿路走了几米, 离中线几米（左负右正）, 哪种路, 0]（最后一个以前是坡度、拿来画假的梯级，现在是真梯级就不用了）
{
  const g = new THREE.BufferGeometry(), pv = TERR.pv;
  g.setAttribute('position', F32(pv.pos, 3));
  g.setAttribute('color', once(F32(pv.col, 3)));
  { const W = pv.road, Q = pv.pos, I = pv.idx; for (let k = 0; k < I.length; k += 3) { const a = I[k], b = I[k + 1], c = I[k + 2]; if (W[a * 4 + 3] > -0.5 || W[b * 4 + 3] > -0.5 || W[c * 4 + 3] > -0.5) continue; const y0 = Math.min(Q[a * 3 + 1], Q[b * 3 + 1], Q[c * 3 + 1]), y1 = Math.max(Q[a * 3 + 1], Q[b * 3 + 1], Q[c * 3 + 1]); if (y1 - y0 < 0.03) continue; for (const q of [a, b, c]) if (Q[q * 3 + 1] > (y0 + y1) / 2) W[q * 4 + 3] = -2; } }
  g.setAttribute('aRoad', once(F32(pv.road, 4)));
  g.setIndex(pv.idx); g.computeVertexNormals(); once(g.attributes.normal); if (!KEEP3) pv.col = pv.road = null;
  splitMeshes(g, addPaving(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })), [300, 400, 120, 320]);   // 路面底下没有别的面了，不用再往前推
  // 石墙、路缘石、矮墙（实心的，terrace.js 用 extrude 挤出来）：材质在 ground.js 的 PAVE.wall（扫描石材 + 青苔、水痕）
  const wallN = (sh, p) => { addNightGround(sh, p); gateDim(sh, p); };   // 门洞里那几级的侧边也是这种石头（以前漏了，最上面一级后沿一条亮线）
  const wallMat2 = PAVE.wall(new THREE.MeshStandardMaterial({ color: '#C4BCAE', roughness: 0.93 }), wallN);
  const wallMat3 = PAVE.wall(new THREE.MeshStandardMaterial({ color: '#A39B8D', roughness: 0.93, side: THREE.DoubleSide }), wallN);   // 路缘石、垫底的石面：两面都画
  for (const [w, cast] of [[TERR.wl, true], [TERR.wk, false]]) {
    if (!cast) for (let k = 0; k < w.uv.length; k += 4) if (w.uv[k + 2] === 1 && w.uv[k + 3] === 1 && Math.abs(w.uv[k + 1] - 0.45) < 1e-3) w.pos[(k >> 2) * 3 + 1] -= 0.009;
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', F32(w.pos, 3)); wg.setAttribute('normal', once(F32(w.nor, 3))); wg.setAttribute('aWu', once(F32(cast ? copeEdges(w) : w.uv, 4))); wg.setIndex(w.idx); if (!KEEP3) w.nor = w.uv = null;
    splitMeshes(wg, cast ? wallMat2 : wallMat3, cast ? [470, 520, 360, 320] : [300, 700, 80, 280], { cast });
  }
}

EARLY(); await BOOT.step('正在蓋房子…', 0.9);
// ---------- 房子（一栋 = 一个盒子 + 一个屋顶，全部合批画） ----------
// ---------- 房子正面、屋顶的细节（2026-12-19 用户「主岛做细」；照原作夜里主街那张 Salemburg_at_night.png）----------
// 原作：三四层的石砌楼，又高又窄的窗（一半是圆拱顶）、浅色窗框窗台，有些窗台摆花箱；每层之间一道线脚、屋顶下一道檐口、墙角一块块角石；
//   一楼有门；黄昏有些窗户亮暖黄的灯。全部用着色器画（不加模型、不加绘制次数）：
//   每栋房子带 aFac（要不要画窗、几层楼、自己的随机数），顶点着色器从 instanceMatrix 量出这一面墙多宽多高，片元着色器排开间和窗。
//   离远了（一个像素超过约 0.2 m）细节换成平均深浅，免得满屏闪烁。
// uLit：有几成窗户亮灯（setTime 里设：白天 0、黄昏 0.6、夜晚 0.8）；uLitC：窗灯的颜色 × 亮度（🔴每个分量别超过约 0.9，1.5 会被冲成白色）
// uLitFar：远处（窗户小到看不清）整面墙平均亮多少。夜里远处换成一颗颗窗灯光点（见「夜晚的灯光」），这里就压低，不然整座城一片土黄
const facadeU = { uLit: { value: 0 }, uLitC: { value: new THREE.Vector3(0.75, 0.39, 0.135) }, uLitFar: { value: 0 } };
// 2026-12-20 白天近看（对照第 41 层）：uSkyC＝窗玻璃反出来的天空色（场景没有环境贴图，只能假；setTime 按时间换，见 SKY_REFL）；
//   uDayK＝白天才有的效果开几成（掠射边光、假的凸出影子）：白天 1、黄昏 0.5、夜晚 0
const SKY_REFL = { day: [0.27, 0.37, 0.5], dusk: [0.2, 0.1, 0.05], night: [0.012, 0.02, 0.04] };   // 线性色 × 亮度（白天偏白一点：斜着看的玻璃反的是亮的天，不是一块蓝漆）
facadeU.uSkyC = { value: new THREE.Vector3(...SKY_REFL.day) };
facadeU.uDayK = { value: 1 };
// 2026-12-20 凸出来的零件在墙上的影子（窗台、窗框、百叶、花箱、阳台、线脚、檐口）照太阳的方向画在墙上：
//   太阳的阴影图一格 0.15 m、而且查影子时先沿法线往外挪 0.8 m（normalBias，防墙面起条纹）→ 贴墙 0.8 m 以内的零件在墙上根本投不出影子（试过），只能画。
//   uSunW＝太阳在哪个方向（setTime 换）；fShd＝贴墙的方框 lo~hi、凸出 p m 的东西，会不会挡住 q 这一点的太阳（s＝往太阳走 1 m 离墙远，沿墙、往上各走多少）
facadeU.uSunW = { value: new THREE.Vector3(-0.66, 0.62, 0.42).normalize() };
const FSHD_GLSL = [
  'float fShd(vec2 q, vec2 lo, vec2 hi, float p, vec2 s) {',
  '  s.x = (s.x < 0.0 ? -1.0 : 1.0) * max(abs(s.x), 1e-3);',
  '  vec2 a = (lo - q) / s, b = (hi - q) / s, n0 = min(a, b), n1 = max(a, b);',
  '  return clamp((min(min(n1.x, n1.y), p) - max(max(n0.x, n0.y), 0.0)) / (0.2 * p), 0.0, 1.0);',   // 边上两成是半影
  '}',
].join('\n');
// 百叶、花箱（2026-12-20 用户「加」＝镇上房子也照 41 层加百叶窗、花箱）：真零件（PARTS）跟墙上画的共用同一组颜色和比例，近处远处才对得上
// 2026-12-20 改色（白石蓝瓦）：百叶三蓝一红，跟蓝灰屋顶呼应；花色提鲜（以前偏暗偏灰）
const SHUTTER_HEX = ['#34567C', '#4E6E90', '#2A4464', '#7C3A34'];            // 百叶：蓝、浅蓝、深蓝、暗红（每栋一种；太阳下会显得更艳，所以挑灰一点的）
const FLOWER_HEX = ['#D03A3B', '#D59BAD', '#E6E1D7', '#9599D5', '#EBA024'];   // 花箱里的花（每扇窗一种）：红、粉、白、紫蓝、黄橙＝植物合图里那几种花瓣的平均色
const SHUT_P = 0.75, FBOX_P = 0.55;   // 方窗几成有百叶（以前 0.4）、二楼以上几成有花箱（以前 0.3 → 0.45 → 0.55：原作「窗台花箱里花垂出来」）
const hexLin = (hx) => { const c = new THREE.Color(hx); return new THREE.Vector3(c.r, c.g, c.b); };   // 着色器要线性颜色
facadeU.uFlow = { value: FLOWER_HEX.map(hexLin) };
facadeU.uHLife = { value: new THREE.Vector2(1, 1) };   // 检查用开关：(画百叶, 画花箱)，平常都是 1（_local/hlife_check 拍开 / 关比较）
window.__hlifeToggle = (a, b) => facadeU.uHLife.value.set(a, b);
// 近处真零件（2026-12-19 第 2 段「整城做细」，见「房子的真零件」那段）：uPC＝上次重搭零件时镜头在哪（只拿来决定什么时候重搭）。
//   近的墙：画的窗框 / 窗台 / 花箱 / 线脚不画（换成真零件），玻璃和门照样画（夜里亮灯也照样）。每个像素照自己离镜头几米（uPT＝parts.js 的 PART_DIST）用点阵慢慢换；
//   uPK＝点阵有多硬：走路时 1，镜头停住约 1 秒收拢成清楚的分界（parts.js 的 settle），不会留一片小黑点
const PARTS_U = { uPC: { value: new THREE.Vector3(1e9, 0, 1e9) }, uPK: { value: 1 }, uPT: { value: PART_DIST.map((v) => new THREE.Vector4(...v)) } };
const PT_N = `uniform vec4 uPT[${PART_DIST.length}];\nuniform float uPK;\n${PART_COV_GLSL}\n`;
// 窗户排法用的整数随机数（JS 和着色器算出来一模一样，真零件才对得上画的窗）：k＝第几种（0 门 / 花箱 / 亮灯，1 拱窗，2 百叶，3 百叶颜色，4 花的颜色）
const FHASH_GLSL = [
  // fBox：x 落在 [a, b] 里的比例（一个像素宽 w 的方框平均）＝照像素宽柔化的「在不在里面」，远了不会闪
  'float fBox(float x, float a, float b, float w) { w = max(w, 1e-4); return clamp((min(x + 0.5 * w, b) - max(x - 0.5 * w, a)) / w, 0.0, 1.0); }',
  'uint fHashU(uint a, uint b, uint c) { uint h = a * 73856093u ^ b * 19349663u ^ c * 83492791u; h ^= h >> 13; h *= 1274126177u; h ^= h >> 16; return h; }',
  'float fHash(float a, float b, float seed, float k) { return float(fHashU(uint(max(a, 0.0)), uint(max(b, 0.0)), uint(seed * 65536.0) + uint(k) * 7919u) & 0xFFFFu) / 65536.0; }',
].join('\n');
function fHashU(a, b, c) {
  let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0; h = Math.imul(h, 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0;
}
const fHash = (a, b, seed, k) => (fHashU(Math.max(a, 0), Math.max(b, 0), (Math.floor(seed * 65536) + k * 7919) >>> 0) & 0xFFFF) / 65536;   // seed 要是 Float32 存过的值（跟着色器一样）
// 圣米歇尔山式的墙（2026-12-20，照维基共享资源 / Unsplash 的圣米歇尔山照片：大街两边一楼是粗花岗岩，楼上有木筋墙、整面灰木瓦片）：
//   aMsm 1＝整栋粗花岗岩石块；2＝木筋墙（一楼石头、楼上白灰墙 + 深色木架）；3＝楼上整面灰木瓦片（一楼石头）；0＝照旧
//   画在墙的底色上（窗、门、线脚、角石照旧画在上面）；离远了淡成平均色（一个像素 0.06~0.16 m）
// 墙、屋顶、烟囱共用的一张噪声图（2026-12-20，学第 41 层 world.js 的 noiseField：一张图供所有风化用；这里直接算成数据图，不经过画布）：
//   256²、四边接得上（能一直重复铺）、带逐级缩小图（离远了自己糊成平均，不闪）。
//   R、G＝细颗粒的坡度（拿去歪法线＝石头表面的小凹凸）；B、A＝两份互不相干的斑驳（大块风化、雨痕、花丛的形状都从这里取）
const WALL_NOISE = (() => {
  const N = 256, rn = rng(6301);
  const field = (octs) => {   // octs＝[[几格, 多重], …]：每一级是「几格 × 几格」的随机数，平滑插值，首尾相接
    const out = new Float32Array(N * N);
    for (const [P, amp] of octs) {
      const lat = new Float32Array(P * P), sc = P / N;
      for (let i = 0; i < P * P; i++) lat[i] = rn();
      for (let y = 0; y < N; y++) {
        const fy = y * sc, yi = Math.floor(fy), ty = fy - yi, sy = ty * ty * (3 - 2 * ty), ya = (yi % P) * P, yb = ((yi + 1) % P) * P;
        for (let x = 0; x < N; x++) {
          const fx = x * sc, xi = Math.floor(fx), tx = fx - xi, sx = tx * tx * (3 - 2 * tx), xa = xi % P, xb = (xi + 1) % P;
          out[y * N + x] += amp * ((lat[ya + xa] * (1 - sx) + lat[ya + xb] * sx) * (1 - sy) + (lat[yb + xa] * (1 - sx) + lat[yb + xb] * sx) * sy);
        }
      }
    }
    let lo = Infinity, hi = -Infinity;
    for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (let i = 0; i < N * N; i++) out[i] = (out[i] - lo) / (hi - lo);   // 拉满 0~1
    return out;
  };
  const SPOT = [[4, 1], [8, 0.75], [16, 0.55], [32, 0.4], [64, 0.28], [128, 0.2]];
  const hgt = field([[16, 0.5], [32, 0.8], [64, 1], [128, 0.9]]), fb = field(SPOT), fa = field(SPOT);
  const px = new Uint8Array(N * N * 4), cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = hgt[y * N + (x + 1) % N] - hgt[y * N + (x + N - 1) % N], dy = hgt[((y + 1) % N) * N + x] - hgt[((y + N - 1) % N) * N + x];
    px[i * 4] = cl(127.5 + dx * 520); px[i * 4 + 1] = cl(127.5 + dy * 520); px[i * 4 + 2] = cl(fb[i] * 255); px[i * 4 + 3] = cl(fa[i] * 255);
  }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  return t;
})();
const WALL_NOISE_U = { value: WALL_NOISE };
// 圣米歇尔山式的墙的画法。2026-12-20 改「暖白花岗岩」（对照第 41 层，用户说近看差太多）：
//   · 石缝从黑线改成浅灰蓝的灰缝；石块深浅收小、冷暖各不同（花岗岩有的偏暖、有的偏灰蓝）
//   · 石墙再分三种砌法（每栋固定一种，只是画法不同，JS 那边的种类不变）：粗面石块（四边斜下去，凹凸深）、细缝方石（凹凸浅）、楼上抹白灰（一楼照旧石块）
//   · 木筋墙的白灰提亮、墙角加一根角柱；灰木瓦片改成蓝灰石板挂瓦（以前是一大片深灰，把城压暗）
//   回传底色；bmp＝凹凸的坡度（沿墙 u、往上 v），facadeMaterial 拿去歪法线（太阳斜照才有起伏）；rgh＝粗糙度
// （2026-12-24：石块、木筋、挂瓦的画法搬到 wall.js 的 WALL_FN，花样多了很多）
// 2026-12-20 白天近看重做（对照第 41 层；用户说「墙和窗没质感」）。全部还是着色器画的，不加三角面、不加绘制次数：
//   · 墙：噪声图做大块风化、细颗粒、竖向雨痕；墙脚潮湿脏痕、贴地变暗、石座；线脚 / 檐口 / 窗台 / 阳台下面画一道影子（真零件不投影子，近处才不会比远处平）
//   · 石块真凹凸：msmWall 给的坡度 + 噪声图的细颗粒 → 歪法线（vWT、vWB＝这面墙「沿墙」「往上」两个方向，镜头座标）
//   · 窗：玻璃上深下浅的蓝（像反射天空）、一道斜高光、窗洞内侧的影子、四成窗有窗帘；玻璃光滑（粗糙度 0.16）+ 按掠射角加天空色（uSkyC）
//   · 门：每栋一种颜色（蓝绿、深蓝、墨绿、酒红、橡木），画木条、横档、门环、门上亮窗
//   · 掠射边光（学第 41 层 world.js 的 edgeLight）：只有白天（uDayK）
function facadeMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.82 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPxK = PXK; sh.uniforms.uLit = facadeU.uLit; sh.uniforms.uLitC = facadeU.uLitC; sh.uniforms.uLitFar = facadeU.uLitFar;
    sh.uniforms.uPal = WALL_PAL_U; sh.uniforms.uFlow = facadeU.uFlow; sh.uniforms.uHLife = facadeU.uHLife;
    sh.uniforms.uPT = PARTS_U.uPT; sh.uniforms.uPK = PARTS_U.uPK;
    sh.uniforms.uWN = WALL_NOISE_U; sh.uniforms.uSkyC = facadeU.uSkyC; sh.uniforms.uDayK = facadeU.uDayK; sh.uniforms.uSunW = facadeU.uSunW;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + WALL_VS + 'attribute float aMsm;\nvarying float vMsm;\nattribute vec3 aFac;\nattribute float aG0;\nattribute vec4 aGC;\nattribute vec4 aDM;\nvarying float vDM;\nvarying vec4 vF;\nvarying vec3 vFac;\n#define vReal vec2(step(0.5, vFac.x))\nvarying float vG0;\nvarying vec2 vGE;\nvarying vec3 vWT;\nvarying vec3 vWB;\nvarying vec2 vNo;\nvarying vec3 vSunL;\nuniform vec3 uSunW;')
      .replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'vec3 fSc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));',
        'vec3 fPm = position * fSc;',
        'float fSide = abs(normal.x) > 0.5 ? 1.0 : (abs(normal.z) > 0.5 ? 2.0 : 0.0);',   // 1＝朝 ±x 的墙、2＝朝 ±z 的墙、0＝顶和底
        'vF = vec4(fSide > 1.5 ? fPm.x : fPm.z, fPm.y, fSide > 1.5 ? fSc.x : fSc.z, fSc.y);',
        'vFac = vec3(aFac.x * step(0.5, fSide), aFac.y, aFac.z);',
        'vG0 = aG0; vMsm = aMsm; vWid = aWid;',
        // 这面墙「沿墙（u 变大的方向）」「往上」在镜头座标里朝哪（歪法线用）；vNo＝噪声图从哪里取起（每栋、每面墙错开，转角两面不会一样）
        'vWT = normalize(mat3(modelViewMatrix) * (mat3(instanceMatrix) * (fSide > 1.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0))));',
        'vWB = normalize(mat3(modelViewMatrix) * (mat3(instanceMatrix) * vec3(0.0, 1.0, 0.0)));',
        // 太阳在这面墙自己的座标里朝哪：(沿墙 u, 往上, 往墙外)；画窗台、花箱、阳台、檐口的影子用（见下面的 fShd）
        'vSunL = vec3(dot(uSunW, normalize(mat3(instanceMatrix) * (fSide > 1.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0)))), uSunW.y, dot(uSunW, normalize(mat3(instanceMatrix) * normal)));',
        'vNo = vec2(aFac.z * 91.7 + fSide * 17.3 + (normal.x + normal.z) * 7.1, aFac.z * 37.3);',
        // 这面墙两头（u 最小、最大那头）的地面离一楼地板多高：aGC＝四个墙角（本地 -x-z、+x-z、-x+z、+x+z）
        'vGE = fSide > 1.5 ? (position.z < 0.0 ? aGC.xy : aGC.zw) : (position.x < 0.0 ? aGC.xz : aGC.yw);',
        'vDM = fSide > 1.5 ? (position.z < 0.0 ? aDM.y : aDM.x) : (position.x < 0.0 ? aDM.w : aDM.z);',   // 这面墙哪几间是门（HOUSE_DM；墙的编号跟真零件的 wi 一样：0 +z、1 -z、2 +x、3 -x）
      ].join('\n'));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vF;\nvarying float vMsm;\nvarying vec3 vFac;\n#define vReal vec2(step(0.5, vFac.x))\nvarying float vG0;\nvarying vec2 vGE;\nvarying float vDM;\nvarying vec3 vWT;\nvarying vec3 vWB;\nvarying vec2 vNo;\n' + PT_N + PXK_GLSL + 'uniform float uLit;\nuniform vec3 uLitC;\nuniform float uLitFar;\nuniform vec3 uFlow[5];\nuniform vec2 uHLife;\nuniform sampler2D uWN;\nuniform vec3 uSkyC;\nuniform float uDayK;\nvarying vec3 vSunL;\n' + FHASH_GLSL + '\n' + FSHD_GLSL + '\n' + WALL_DECL + WALL_FN)
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        'float rD = length(vViewPosition), rN = pIGN(gl_FragCoord.xy); vec2 rR = vReal * vec2(rN < pCov(rD, uPT[' + PART_TIER.near + '].xy) ? 1.0 : 0.0, rN < pCov(rD, uPT[' + PART_TIER.band + '].xy) ? 1.0 : 0.0);',   // 1＝这个像素交给真零件（近的窗框那套、线脚那套）
        'vec3 fSpl = vec3(0.0); float fLit = 0.0, fGlass = 0.0, fRgh = -1.0, fGm = 0.0, fRs = 1.0, fTk = 1.0; vec2 fBmp = vec2(0.0); vec3 fRoom = vec3(0.0), fRefl = vec3(0.0), fEm = vec3(0.0);',   // fGlass＝这一点是不是玻璃（反光用）；fRgh＝粗糙度（<0＝照材质的）；fBmp＝凹凸坡度
        // 噪声图先取好（要在 if 外面取：if 里面显卡算不准该用哪一级缩小图）：大块（约 21 m 重复一次）、颗粒（1.5 m）、花丛（0.43 m）、竖向雨痕（横 2.3 m、竖 32 m）
        'vec2 fNuv = vF.xy + vNo;',
        'vec4 fNA = texture2D(uWN, fNuv * 0.047), fNG = texture2D(uWN, fNuv * 0.67), fNF = texture2D(uWN, fNuv * 2.3);',
        'float fNS = texture2D(uWN, vec2(fNuv.x * 0.43, fNuv.y * 0.031) + 0.37).a, fND = texture2D(uWN, vec2(fNuv.x * 0.61 + (fNA.a - 0.5) * 0.25, fNuv.y * 0.12) + 0.61).b, fDz = smoothstep(0.42, 0.68, texture2D(uWN, vec2(fNuv.x * 0.173, 0.37)).b);',   // fND＝细一点的竖痕（线脚下面挂的脏水痕）
        'if (vFac.x > 0.5) {',
        // 跟 JS 的 houseFloors 一样：v、H 从一楼地板（离底 vG0）量起，每层 FH；v < 0 是坡下的地下室楼层（层号 < 0）
        '  float W = vF.z, H = vF.w - vG0, u = vF.x, v = vF.y - vG0, seed = vFac.z;',
        '  float nf = max(1.0, vFac.y), FH = H / (nf + 0.2);',                      // 每层多高（顶上留一点给檐口）
        '  float bays = max(1.0, floor((W - 1.0) / 2.7));',                         // 一面墙几开间（两边各留 0.5 m 给角石）
        '  float bw = (W - 1.0) / bays, bu = (u + W * 0.5 - 0.5) / bw, bi = floor(bu), bx = (fract(bu) - 0.5) * bw;',
        '  float inB = step(0.0, bu) * step(bu, bays);',
        '  float gB = mix(vGE.x, vGE.y, clamp((0.5 + (bi + 0.5) * bw) / W, 0.0, 1.0));',   // 这一间门口的地面离一楼地板多高（坡下是负的）
        '  float fl = min(floor(v / FH), nf - 1.0), fv = v - fl * FH;',
        '  float pu = fwidth(u), pv = fwidth(v), px = max(pu, pv), pxF = px * uPxK;',                // 一个像素几米（沿墙、上下）
        // 远近（2026-12-19 用户「我要远一点也可以看到细节」）：各照自己的大小淡成平均——窗框 / 窗台 / 花箱最小先淡，线脚、角石其次；
        //   窗和门约 1 m 宽，边缘照像素宽柔化（fBox），留到一个像素约 0.9 m（以前 0.12~0.3 m 就整面淡掉、150~250 m 外全是平墙）
        '  float near = 1.0 - smoothstep(0.08, 0.2, pxF), nearB = 1.0 - smoothstep(0.15, 0.35, pxF), nearQ = 1.0 - smoothstep(0.2, 0.45, pxF);',
        // 2026-12-22 用户「我要远处也看得到细节 不要一坨」：窗留到一个像素约 2 m（约 1.5 公里）；farK＝0~1 有多远（约 190~500 m），
        //   exU / exV＝远了把窗往两边、往上下各画大一点（近处搭了真窗框的墙不放大，不然对不上）
        '  float nearW = 1.0 - smoothstep(1.3, 2.4, pxF), farK = smoothstep(0.2, 0.55, pxF) * (1.0 - rR.x), vf = smoothstep(0.65, 1.15, pxF);',   // vf＝约 600 m~1 公里外：一栋只剩十来个像素，要收掉碎的、把白墙和深屋顶分清楚
        '  float exU = (1.0 - rR.x) * smoothstep(0.2, 0.55, pu * uPxK) * min(pu * uPxK, 1.3), exV = (1.0 - rR.x) * smoothstep(0.2, 0.55, pv * uPxK) * min(pv * uPxK, 1.3);',
        // 亮着的窗：还是一个像素 0.12~0.3 m 就交给远处的窗灯光点（光点会发光晕；墙上画的亮窗亮度 <0.9 过不了泛光门槛，夜里主街中间会少一片光晕）
        '  float nearL = 1.0 - smoothstep(0.3, 0.7, min(px, 2.2 * pv) * uPxK);',
        '  float cell = fHash(bi, fl, seed, 0.0);',                                 // 跟 JS 的 fHash 一样（真零件要对得上）
        '  float arch = step(0.5, fHash(0.0, 0.0, seed, 1.0));',                    // 一半的房子是圆拱窗
        '  float g = 1.0 - step(0.5, abs(fl));',                                   // 一楼（地下室不算）
        // 第 3 段：阳台＝二楼以上一成多的窗改成落地窗（跟 JS 的 wallParts 一样）
        '  float balc = (1.0 - g) * step(fHash(bi, fl, seed, 5.0), 0.12);',
        '  float door = g * inB * mod(floor((vDM + 0.5) / exp2(clamp(bi, 0.0, 11.0))), 2.0);',    // 一楼四成开间是门（门口地面低过 0.8 m 就改成窗；0.8 m 以内真零件搭台阶）
        '  float ww = mix(mix(0.5, 0.62, door), 0.55, balc), y0 = mix(mix(FH * 0.3, 0.0, door), 0.08, balc), y1 = FH * mix(0.84, 0.74, door);',
        '  ww += 0.24 * exU; y0 -= 0.2 * exV * (1.0 - door) * (1.0 - balc); y1 += 0.08 * exV * (1.0 - door);',
        '  float yc = y1 - ww * arch;',                                             // 拱的圆心高
        '  float inW = min(1.0, inB * step(abs(bx), ww) * step(y0, fv) * step(fv, yc) + inB * arch * step(length(vec2(bx, fv - yc)), ww) * step(yc, fv));',
        '  float fw = ww + 0.1;',
        '  float inF = min(1.0, inB * step(abs(bx), fw) * step(y0 - 0.1, fv) * step(fv, yc + 0.1 * (1.0 - arch)) + inB * arch * step(length(vec2(bx, fv - yc)), fw) * step(yc, fv));',
        '  float sill = (1.0 - door) * (1.0 - balc) * inB * step(abs(bx), ww + 0.18) * step(y0 - 0.14, fv) * step(fv, y0);',
        // 花箱（2026-12-20 照 41 层：三成 → FBOX_P；照像素宽柔化，远一点也看得到）：木箱 + 上面一丛花（跟真零件一样大、一样高）
        // 太贴地的窗 / 花箱（LOW_WIN）：aDM 的高位；只管每一间最底下那扇（fT 跟 JS 同一条式子；两个位都是 1＝上面那层也不画）
        '  float lwF = fl - ceil((gB + 0.2 - FH * 0.3) / FH), lwE = clamp(bi, 0.0, ' + (LOW_BIT - 1) + '.0) + ' + LOW_BIT + '.0;',
        '  float lwA = mod(floor((vDM + 0.5) / exp2(lwE)), 2.0), lwC = mod(floor((vDM + 0.5) / exp2(lwE + ' + LOW_BIT + '.0)), 2.0);',
        '  float noWin = inB * lwA * (1.0 - step(0.5, abs(lwF - 0.5 * lwC) - 0.5 * lwC)), noFB = inB * lwC * (1.0 - step(0.5, abs(lwF)));',
        '  float hasFB = (1.0 - g) * (1.0 - balc) * step(cell, ' + FBOX_P.toFixed(4) + ') * inB * (1.0 - noFB);',
        '  float fbox = hasFB * fBox(bx, -ww - 0.06, ww + 0.06, pu) * fBox(fv, y0 - 0.42, y0 - 0.2, pv);',   // 木箱
        '  float fbF = hasFB * fBox(bx, -ww * 0.95, ww * 0.95, pu) * fBox(fv, y0 - 0.24, y0 + 0.15, pv);',   // 花（盖住窗台、窗底一点点）
        // 百叶（2026-12-20 照 41 层：方窗四成 → SHUT_P；近处是真零件、远处画在墙上；位置跟真零件一样：窗框外 0.12~0.54 m、窗底到窗顶）
        '  float hasSh = (1.0 - door) * (1.0 - arch) * inB * (1.0 - step(' + SHUT_P.toFixed(4) + ', fHash(bi, fl, seed, 2.0)));',
        '  float shCl = step(fHash(bi, fl, seed, 44.0), ' + SHUT_CLOSED.toFixed(4) + '), shHf = (1.0 - shCl) * step(fHash(bi * 2.0 + step(0.0, bx), fl, seed, 43.0), ' + SHUT_HALF.toFixed(4) + ');   // 关着的、半掩的（parts.js 同一条）',
        '  float shut = hasSh * fBox(abs(bx), mix(mix(ww + 0.12 * (1.0 - farK), ww - 0.16, shHf), 0.0, shCl), mix(mix(ww + mix(0.54, 0.36, farK), ww + 0.12, shHf), ww + 0.1, shCl), pu) * fBox(fv, y0, y1, pv);',
        // 地下室的窗：露出门口地面不到半米的不画
        '  float keep = 1.0 - max(step(fl, -0.5) * step(fl * FH + FH * 0.84, gB + 0.5), (1.0 - door) * max(noWin, step(fl * FH + y0, gB + 0.2)));',   // 2026-12-21：窗台低过地面 0.2 m 以内的窗也不画（靠山那面埋在土里的窗）
        '  inW *= keep; inF *= keep; sill *= keep; fbox *= keep * uHLife.y; fbF *= keep * uHLife.y; shut *= keep * uHLife.x;',
        // 柔化过的窗（远处用；近处跟 inW 一样）：长方形那段 + 拱窗上面的半圆
        //   （两段是相加，不是取大的：拱脚那条线上两段各占半个像素，取大的只剩一半 → 深色玻璃上横着一条墙色的细线）
        '  float inWa = keep * inB * min(1.0, fBox(bx, -ww, ww, pu) * fBox(fv, y0, yc, pv) + arch * (1.0 - smoothstep(ww - 0.5 * px, ww + 0.5 * px, length(vec2(bx, fv - yc)))) * fBox(fv, yc, yc + ww + px, pv));',
        '  float timb = step(1.5, vMsm) * step(vMsm, 2.5), bSt = float(WB(13, 3)), bdH = bSt < 0.5 ? 0.2 : (bSt < 1.5 ? 0.12 : (bSt < 2.5 ? 0.3 : 0.0)), band = (1.0 - g) * step(fv, bdH - 1e-3) * (1.0 - timb * step(0.5, fl)) + step(H - 0.55, v);',            // 每层一道线脚、屋顶下的檐口
        // 这面墙搭了真零件：画的窗框、窗台、花箱（近）和线脚、檐口（中）就不画了
        '  inF *= 1.0 - rR.x; sill *= 1.0 - rR.x; fbox *= 1.0 - rR.x; fbF *= 1.0 - rR.x; shut *= 1.0 - rR.x; band *= 1.0 - rR.y;',
        // 墙角的角石：一长一短、跟石块同高（一排 0.44 m）；木筋墙、石板挂瓦的楼上没有角石
        '  float qw = mix(0.3, 0.5, step(0.5, fract(v / 0.88)));',
        '  float quoin = float(WB(15, 1)) * step(W * 0.5 - qw, abs(u)) * max(1.0 - step(1.5, vMsm), 1.0 - step(0.5, fl));',
        '  vec3 inst = diffuseColor.rgb;',                                           // 这栋的石头色（窗框、线脚、角石照它配，跟真零件一样）
        '  vec2 bmp = vec2(0.0); float rgh = 0.86;',
        '  wTrim = vMsm > 0.5 ? uPal[8 + WA(13, 7)] : inst * 1.08;',
        'if (vMsm > 0.5) diffuseColor.rgb = wWall(inst, u, v, fl, fv, bx, ww, y0, y1, pu, pv, px, seed, W * 0.5 - abs(u), bw, bi, bays, hasSh, balc, inB, nf, FH, v - mix(vGE.x, vGE.y, clamp(u / W + 0.5, 0.0, 1.0)), inverseTransformDirection(normalize(vNormal), viewMatrix).z, arch, fNA, fNG, fNF, fND, bmp, rgh);',   // 每栋照身份证画（wall.js）
        '  float nearG = 1.0 - smoothstep(0.03, 0.12, px);',                         // 细颗粒看得到的距离
        '  bmp += ((fNF.rg - 0.5) * 0.4 + (fNG.rg - 0.5) * 0.22) * nearG * (vMsm > 0.5 ? clamp(wTk * 1.25, 0.3, 1.0) : 1.0);',          // 石头表面的小凹凸（要细、要浅：太粗太深的话太阳贴着墙照会像爆米花涂料）
        // 风化（学第 41 层 world.js / scenery.js 的斑驳）：大块深浅 + 竖向雨痕 + 细颗粒；局部泛黄、局部偏冷；
        //   墙脚一米多潮湿发青灰（高低不齐）、贴地半米变暗（接地）、越低越暗一点
        '  float hg = v - mix(vGE.x, vGE.y, clamp(u / W + 0.5, 0.0, 1.0));',         // 这一点离脚下的地面多高
        '  vec3 wall = diffuseColor.rgb * (1.0 + (fNA.b - 0.5) * 0.26 + (fNS - 0.5) * 0.16 + (fNG.a - 0.5) * 0.12 * nearG);',
        '  wall *= mix(vec3(1.0), vec3(1.035, 1.0, 0.93), smoothstep(0.5, 0.78, fNA.a) * 0.8);',
        '  wall *= mix(vec3(1.0), vec3(0.93, 0.97, 1.03), smoothstep(0.5, 0.78, 1.0 - fNA.a) * 0.5);',
        '  wall *= mix(vec3(1.035, 1.0, 0.94), vec3(0.955, 0.985, 1.01), fHash(3.0, 1.0, seed, 41.0));',   // 每栋冷暖差一点点
        '  { float wS = smoothstep(0.52, 0.6, fNA.b) * (1.0 - smoothstep(0.6, 0.72, fNA.b)); wall *= 1.0 - 0.085 * wS * (0.6 + 0.8 * fNG.b); }',   // 水渍干了留下的一圈
        '  float damp = (1.0 - smoothstep(0.1, 1.1 + fNA.a * 0.9, hg)) * smoothstep(0.3, 0.6, fNG.b * 0.45 + fNA.b * 0.55 + 0.1);',
        '  wall *= mix(vec3(1.0), vec3(0.66, 0.71, 0.69), damp * 0.7);',
        '  { float ms = smoothstep(0.47, 0.66, fNG.b * 0.5 + fNF.b * 0.28 + fNA.a * 0.34) * (1.0 - smoothstep(0.05, 0.75 + 0.9 * fNA.b, hg)); wall = mix(wall, vec3(0.115, 0.135, 0.052) * (0.7 + 0.6 * fNF.a), ms * 0.5); }',   // 墙脚一层薄薄的青苔
        '  wall *= (0.8 + 0.2 * smoothstep(-0.05, 0.45, hg)) * (0.94 + 0.06 * smoothstep(0.0, 8.0, hg));',
        // 石座：一楼地板往上 0.62 m 以下深一点，顶上一道亮边
        '  wall *= (1.0 - 0.09 * (1.0 - step(0.62, v)) * nearB) * (1.0 + 0.07 * fBox(v, 0.62, 0.69, pv) * nearB);',
        '  { float nk = (1.0 - uDayK) * step(0.5, vMsm), lw = dot(wall, vec3(0.3, 0.6, 0.1)), li = dot(wTrim, vec3(0.3, 0.6, 0.1)); wall = mix(wall, vec3(lw) * vec3(0.98, 1.0, 1.02), 0.45 * nk) * (1.0 + 0.2 * nk); wTrim = mix(wTrim, vec3(li), 0.4 * nk); }',
        '  vec3 base = wall, col = base;',
        '  vec3 trim = wTrim * (1.0 + (fNA.b - 0.5) * 0.1 + (fNG.a - 0.5) * 0.08 * nearG);',   // 线脚、角石、窗框的白石（带一点风化）
        '  float qSeam = max(1.0 - smoothstep(0.012, 0.012 + pv * 1.5, (0.5 - abs(fract(v / 0.44) - 0.5)) * 0.44), fBox(abs(u), W * 0.5 - qw - 0.012, W * 0.5 - qw + 0.012, pu));',
        '  col = mix(col, trim, max(band * nearB, quoin * nearQ));',
        '  col = mix(col, trim * vec3(0.72, 0.76, 0.83), quoin * qSeam * near * 0.85);',   // 角石之间的灰缝
        // 凸出来的东西下面画一道影子（2026-12-20：真零件不投影子，以前搭了真零件的墙把这道影子关掉，近处反而比远处平）：
        //   每层线脚下面、檐口下面、窗台下面、真阳台下面（阳台只有近处才搭）；白天最深，黄昏夜晚淡一点
        '  float bandUp = step(0.0, fl) * step(fl, nf - 1.5) * (bSt > 2.5 && timb < 0.5 ? 0.0 : 1.0);',                      // 上面那层有线脚
        '  float shd = bandUp * (1.0 - smoothstep(0.0, 0.2, FH - fv)) * 0.3;',
        '  float dCn = H - 0.66 - v, dS = y0 - 0.14 - fv, dBl = FH - 0.22 - fv;',    // 离檐口底、窗台底、楼上阳台底多远
        '  shd = max(shd, step(0.0, dCn) * (1.0 - smoothstep(0.0, 0.45, dCn)) * 0.38);',
        '  float hasSill = (1.0 - door) * (1.0 - balc) * inB * keep;',
        '  shd = max(shd, hasSill * fBox(bx, -ww - 0.2, ww + 0.2, pu) * step(0.0, dS) * (1.0 - smoothstep(0.0, 0.2, dS)) * 0.3);',
        '  shd = max(shd, rR.x * bandUp * inB * step(fHash(bi, fl + 1.0, seed, 5.0), 0.12) * fBox(bx, -1.0, 1.0, pu) * step(0.0, dBl) * (1.0 - smoothstep(0.0, 0.75, dBl)) * 0.4);',
        // 2026-12-20 太阳照得到的墙：上面那几道柔的影子淡一点，另外照太阳方向画实的影子（fShd：窗台、窗框、窗楣、百叶、花箱、楼上的阳台、线脚、檐口和檐沟），
        //   位置、凸出多少都跟真零件（parts.js 的 wallParts）一样；背光的墙只有柔的那几道。sD＝往太阳走、离墙 1 m 远时沿墙和往上各走多少
        '  float sLit = smoothstep(0.04, 0.2, vSunL.z) * uDayK;',
        '  vec2 sD = vec2(clamp(vSunL.x / max(vSunL.z, 0.2), -1.6, 1.6), max(vSunL.y / max(vSunL.z, 0.2), 0.06)), sQ = vec2(bx, fv);',
        '  float hsB = max(bandUp * smoothstep(-pv, pv, fv - FH + mix(0.08, 0.24, timb * g * rR.y) * sD.y), smoothstep(-pv, pv, v - min(H - 0.55 - 0.22 * sD.y, mix(1e3, H - 0.02 - 0.41 * sD.y, rR.y))) * step(v, H - 0.66));',
        '  float hsN = hasSill * fShd(sQ, vec2(-ww - 0.2, y0 - 0.14), vec2(ww + 0.2, y0), 0.2, sD);',
        '  hsN = max(hsN, inB * keep * fShd(sQ, vec2(-ww - 0.12, y0 - 0.1), vec2(ww + 0.12, mix(y1 + 0.12, yc, arch)), 0.12, sD));',
        '  hsN = max(hsN, inB * keep * (1.0 - arch) * fShd(sQ, vec2(-ww - 0.26, y1 + 0.12), vec2(ww + 0.26, y1 + 0.24), 0.2, sD));',
        '  hsN = max(hsN, hasSh * (1.0 - max(shCl, shHf)) * keep * uHLife.x * max(fShd(sQ, vec2(ww + 0.12, y0), vec2(ww + 0.54, y1), 0.055, sD), fShd(sQ, vec2(-ww - 0.54, y0), vec2(-ww - 0.12, y1), 0.055, sD)));',
        '  hsN = max(hsN, hasFB * keep * uHLife.y * fShd(sQ, vec2(-ww - 0.06, y0 - 0.42), vec2(ww + 0.06, y0 - 0.14), 0.33, sD));',
        '  float hsBal = rR.x * bandUp * inB * step(fHash(bi, fl + 1.0, seed, 5.0), 0.12) * fShd(sQ, vec2(-0.95, FH - 0.06), vec2(0.95, FH + 0.06), 0.8, sD);',
        // 檐口下面那排托石的影子（隔 CORBEL_SP 一块，跟 parts.js 的 wallFine 一样排）；旁边那一块的影子也会落过来
        '  float cN = max(2.0, floor((W - 0.3) / ' + CORBEL_SP.toFixed(3) + ' + 0.5)), cS = (W - 0.3) / (cN - 1.0), cU = (fract((u + W * 0.5 - 0.15) / cS + 0.5) - 0.5) * cS;',
        '  vec2 cQ = vec2(cU, v - H + 0.55);',
        '  float hsC = rR.x * step(-0.9, cQ.y) * max(fShd(cQ, vec2(-0.075, -0.24), vec2(0.075, 0.0), 0.2, sD), fShd(cQ - vec2(sign(sD.x) * cS, 0.0), vec2(-0.075, -0.24), vec2(0.075, 0.0), 0.2, sD));',
        '  float h5 = fHash(bi, fl, seed, 5.0), isOr = rR.x * inB * step(0.5, fl) * step(gB + ' + ORIEL_CLR.toFixed(2) + ', fl * FH + 0.3) * step(' + ORIEL[0].toFixed(4) + ' + 1e-5, h5) * step(h5, ' + ORIEL[1].toFixed(4) + ');',
        '  hsC = max(hsC, isOr * fShd(sQ, vec2(-0.98, 0.25), vec2(0.98, FH * 0.84 + 0.1), 0.72, sD));',
        '  float hood = rR.x * inB * door * step(fHash(bi, fl, seed, 23.0), 0.49999) * (1.0 - (1.0 - arch) * step(fHash(0.0, 0.0, seed, 20.0), 0.49999)), yHd = mix(y1 + 0.5, yc + ww * 1.2 + 0.2, arch);',
        // 雨棚的影子跟着真的那个降低 / 放平 / 不装（同 parts.js 的 hoodFit、hoodCeil；2026-12-23）
        '  float h5U = fHash(bi, 1.0, seed, 5.0), hM = nf < 1.5 ? H - 0.835 : FH - max(mix(0.02, 0.2, timb), h5U <= 0.12 ? 0.32 : (h5U <= ' + ORIEL[1].toFixed(4) + ' && FH + 0.3 >= gB + ' + ORIEL_CLR.toFixed(2) + ' ? 0.165 : 0.0));',
        '  float hT = min(0.4466, (hM - 0.078 - yHd + mix(0.19, 0.08, arch)) / mix(0.26, 0.18, arch)); hood *= step(0.2, hT); yHd = min(yHd, hM - 0.045 - 0.42 * hT) - 0.41 * hT;',
        '  hsC = max(hsC, hood * fShd(sQ, vec2(-ww - 0.48, yHd - 0.057), vec2(ww + 0.48, yHd + 0.083), 0.8, sD));',
        '  col *= 1.0 - shd * nearB * (0.55 + 0.45 * uDayK) * (1.0 - 0.45 * sLit);',
        '  col *= mix(vec3(1.0), vec3(0.45, 0.5, 0.6), sLit * max(max(max(hsB, hsBal), hsC) * nearB, hsN * near));',   // 影子偏蓝（只剩天光）。量过截图的像素：晒到的白墙约 (221, 214, 203)、真影子里的墙约 (165, 168, 172)，这个比例画出来差不多（稍深一点，细影子才看得到）        // 线脚、檐口下面挂的脏水痕（一绺一绺往下淡掉）；窗框外面一圈淡淡的暗（凹凸交界积灰，窗才像嵌在墙里）
        '  { float dz = max(bandUp * (1.0 - smoothstep(0.0, 0.5 + 2.0 * fDz, FH - fv)), step(0.0, dCn) * (1.0 - smoothstep(0.0, 1.8 + 1.2 * fNA.b, dCn))); col *= mix(vec3(1.0), vec3(0.6, 0.62, 0.58), nearB * dz * (0.42 * fDz * smoothstep(0.42, 0.76, fND) + 0.14 * fNS)); }',
        '  float top = yc + ww * arch;',                                             // 窗顶（拱窗是拱顶）
        '  float dFr = arch > 0.5 && fv > yc ? length(vec2(bx, fv - yc)) - ww * 1.2 : max(abs(bx) - fw, max(y0 - 0.1 - fv, fv - top - 0.1));',      // 离窗框外沿多远
        '  col *= 1.0 - 0.12 * inB * keep * near * step(0.0, dFr) * (1.0 - smoothstep(0.0, 0.2, dFr));',
        // 窗台两头往下流的雨痕
        '  float rs = hasSill * smoothstep(ww - 0.25, ww + 0.1, abs(bx)) * fBox(abs(bx), -1.0, ww + 0.22, pu) * step(0.0, dS) * (1.0 - smoothstep(0.1, 1.1, dS)) * smoothstep(0.35, 0.7, fNS + fNG.b * 0.3);',
        '  col *= mix(vec3(1.0), vec3(0.6, 0.61, 0.57), min(1.0, rs * 1.25) * 0.72 * nearB);',
        '  col = mix(col, trim * 1.04, max(inF, sill) * near);',                     // 窗框、窗台（＝石头色 × 1.12，跟真零件一样）
        // 窗玻璃：下深上浅的蓝（像反射天空），每扇深浅不同；四成有窗帘（两边拉开）、一成多拉下半截卷帘；一道斜高光
        // 2026-12-22：玻璃退到墙后面 rcD 米（视差：顺着视线往里走，算落在玻璃的哪一点＝wq）；落到窗洞外面的就是看到侧壁（rev）。门不退（近处有真门板）
        '  vec3 eV = normalize(vViewPosition);',
        '  float rcD = 0.2 * (1.0 - door) * near;',
        '  vec2 wq = vec2(bx, fv) - vec2(dot(eV, normalize(vWT)), dot(eV, normalize(vWB))) / max(dot(eV, normalize(vNormal)), 0.16) * rcD;',
        '  float radW = length(vec2(wq.x, wq.y - yc));',
        '  float inI = min(1.0, fBox(wq.x, -ww, ww, pu) * fBox(wq.y, y0, yc, pv) + arch * (1.0 - smoothstep(ww - 0.5 * px, ww + 0.5 * px, radW)) * fBox(wq.y, yc, yc + ww + px, pv));',
        '  inI = mix(inI, 1.0, door);',
        '  vec3 rvS = wq.x * vSunL.x < 0.0 ? vec3(0.86, 0.84, 0.8) : vec3(0.55, 0.59, 0.66), rev = trim * (wq.y < y0 ? vec3(0.95) : (wq.y > yc && radW > ww ? mix(rvS, vec3(0.42, 0.45, 0.5), smoothstep(0.0, 0.8, (wq.y - yc) / max(radW, 0.01))) : (wq.y > y1 ? vec3(0.42, 0.45, 0.5) : rvS)));',
        '  float gy = clamp((wq.y - y0) / max(top - y0, 0.01), 0.0, 1.0);',
        '  float wr = fHash(bi, fl, seed, 15.0), wr2 = fHash(bi, fl, seed, 17.0);',
        '  vec3 gl = mix(vec3(0.006, 0.018, 0.05), vec3(0.032, 0.09, 0.15), gy * gy * (3.0 - 2.0 * gy)) * (0.7 + 0.6 * wr);',
        '  float cEdge = ww * mix(0.82, 0.08, gy * gy), yBl = y0 + (top - y0) * 0.62;',
        '  float cur = (1.0 - door) * max(step(wr2, 0.4) * smoothstep(cEdge - pu, cEdge + pu, abs(wq.x)), step(0.4, wr2) * step(wr2, 0.54) * smoothstep(yBl - pv, yBl + pv, wq.y));',
        '  gl = mix(gl, vec3(0.46, 0.44, 0.39) * (1.0 - 0.2 * near + 0.2 * near * sin(wq.x * 64.0)) * (0.65 + 0.35 * gy) + gl * 0.35, cur);',
        '  float dg = wq.x + (wq.y - y0) * 0.5 - (wr - 0.5) * 0.7;',
        '  gl += vec3(0.06, 0.09, 0.12) * (fBox(dg, -0.17, -0.06, px) * 0.7 + fBox(dg, 0.02, 0.055, px) * 0.45) * near;',
        // 窗棂：中间一根竖的、两根横的（阳台落地窗三根）。2026-12-20 近处也用画的（以前近处换成三四根小盒子：两千多扇窗白白多七万个三角面），白的、细一点（4 cm）
        '  float hWin = max(yc - y0, 0.01), nDv = mix(3.0, 4.0, balc), mq = (wq.y - y0) / hWin * nDv, mr = floor(mq + 0.5);',
        '  float mul = max(fBox(abs(wq.x), -1.0, 0.024, pu) * step(wq.y, mix(yc, yc + ww, arch)), fBox(abs(mq - mr) * hWin / nDv, -1.0, 0.02, pv) * step(0.5, mr) * step(mr, nDv - 0.5));',
        '  mul *= (1.0 - door) * near;',
        'if (inWa > 0.001) {   // 玻璃后面的房间、玻璃映出来的街景（墙自己的座标：x 往右、y 往上、z 往外）',
        '  vec3 gT = normalize(vWT), gB2 = normalize(vWB), gN = normalize(vNormal), dI = vec3(-dot(eV, gT), -dot(eV, gB2), -dot(eV, gN));',
        '  float pr = floor(mq), pc = step(0.0, wq.x); vec2 tl = (vec2(fHash(bi * 3.0 + pc, fl * 5.0 + pr, seed, 31.0), fHash(bi * 3.0 + pc, fl * 5.0 + pr, seed, 33.0)) - 0.5) * 0.085 * near + (vec2(wr, wr2) - 0.5) * 0.05;',
        '  vec2 wob = vec2(sin(wq.x * 5.3 + wq.y * 3.1 + wr * 40.0), sin(wq.y * 4.4 - wq.x * 2.6 + wr2 * 40.0)) * 0.014 * near;   // 老玻璃不平：映像微微弯',
        '  vec3 nG = normalize(vec3(tl + wob, 1.0)), rG = reflect(dI, nG);',
        '  float fz = 0.115 + 0.885 * pow(1.0 - clamp(-dot(dI, nG), 0.0, 1.0), 5.0), az = atan(rG.x, max(rG.z, 0.02)) * 1.9 + seed * 3.0, el = rG.y / max(length(rG.xz), 0.05), seg = az * 0.65, hs = fHash(floor(seg), 2.0, seed, 35.0);',
        '  float skl = max(0.1, (10.5 + 4.0 * hs - v) / (9.0 + 9.0 * fHash(1.0, 2.0, seed, 36.0))) + 0.16 * (1.0 - 2.0 * abs(fract(seg) - 0.5)), isSky = smoothstep(-0.03, 0.03, el - skl), cl = textureLod(uWN, vec2(az * 0.11, el * 0.16) + 0.3, 2.0).b;',
        '  vec3 rSky = uSkyC * (1.9 - 0.7 * clamp(el * 0.4, 0.0, 1.0)) * (0.8 + 0.9 * smoothstep(0.5, 0.72, cl));',
        '  float wA = abs(fract(seg * 3.0) - 0.5), wB = abs(fract(el * 2.7 + 0.2 + hs) - 0.5), wnd = smoothstep(0.215, 0.145, wA) * smoothstep(0.31, 0.22, wB) * near, wfr = max(smoothstep(0.29, 0.22, wA) * smoothstep(0.4, 0.31, wB) * near - wnd, 0.0);   // 对面的窗：约一米宽、白窗框，边缘被老玻璃揉软',
        '  float gdK = smoothstep(-0.02, 0.07, el + hg / (9.0 + 9.0 * fHash(1.0, 2.0, seed, 36.0))); wnd *= gdK; wfr *= gdK;   // 1＝对面的房子、0＝街上的石板地',
        '  vec3 rHs = mix(vec3(0.3, 0.28, 0.25), vSunL.z > 0.0 ? vec3(0.15, 0.165, 0.19) : vec3(0.4, 0.37, 0.31), gdK) * uDayK * (0.75 + 0.5 * hs * gdK) * (1.0 - 0.42 * wnd + 0.18 * wfr) * (0.86 + 0.28 * textureLod(uWN, vec2(az * 0.6, el * 1.3), 1.0).a) + uSkyC * 0.12;',
        '  fRefl = mix(rHs, rSky, isSky) * fz;',
        '  if (near > 0.01) {',
        '    float rw = max(bw * 0.5 - 0.12, ww + 0.1), rd = 2.4 + 2.0 * wr2, yT2 = FH - 0.22; vec3 dR = vec3(dI.xy, max(-dI.z, 0.05)), p0 = vec3(wq, 0.0);',
        '    vec3 tt = vec3(((dR.x > 0.0 ? rw : -rw) - p0.x) / (abs(dR.x) > 1e-4 ? dR.x : 1e-4), ((dR.y > 0.0 ? yT2 : 0.06) - p0.y) / (abs(dR.y) > 1e-4 ? dR.y : 1e-4), rd / dR.z); float tm = max(0.0, min(tt.x, min(tt.y, tt.z))); vec3 q = p0 + dR * tm;',
        '    vec3 rc = wr < 0.45 ? vec3(0.42, 0.37, 0.28) : (wr < 0.72 ? vec3(0.22, 0.24, 0.2) : vec3(0.31, 0.2, 0.15));',
        '    if (tt.y <= tt.x && tt.y <= tt.z) rc = dR.y > 0.0 ? vec3(0.5, 0.48, 0.44) : vec3(0.24, 0.14, 0.075) * (0.78 + 0.44 * step(0.5, fract(q.x * 3.1)));',
        '    else { float hx = tt.z <= tt.x ? q.x : q.z - rd * 0.5; rc *= q.y < 0.85 ? 0.55 : 1.0; rc = mix(rc, vec3(0.1, 0.07, 0.04), step(abs(hx - (wr - 0.5) * 1.6), 0.34) * step(abs(q.y - 1.65), 0.26)); rc = mix(rc, vec3(0.07, 0.04, 0.022), step(0.5, wr2) * step(abs(hx + (wr2 - 0.5) * 2.2), 0.5) * step(q.y, 1.95)); }',
        '    vec2 sp = q.xy + vSunL.xy * q.z / max(vSunL.z, 0.03);',
        '    float sPt = sLit * step(abs(sp.x), ww) * step(y0, sp.y) * step(sp.y, y1) * step(0.03, abs(sp.x)) * step(0.03, abs(fract((sp.y - y0) / hWin * nDv + 0.5) - 0.5) * hWin / nDv);',
        '    fRoom = rc * (mix(uSkyC, vec3(dot(uSkyC, vec3(0.3, 0.6, 0.1))), 0.6) * 1.05 * mix(0.55, 1.0, smoothstep(0.0, 0.5, q.z)) / (1.0 + q.z * q.z * 0.3) + vec3(1.0, 0.86, 0.68) * 0.7 * sPt) * vec3(0.95, 0.96, 0.93) * near * (1.0 - 0.94 * cur);',
        '    vec3 lp = q - vec3(0.0, FH - 0.75, rd * 0.45); fRs = mix(1.0, clamp((rc.r + rc.g + rc.b) * 3.0 / (1.0 + dot(lp, lp) * 0.75), 0.3, 2.1), near * (1.0 - cur));',
        '  }',
        '  gl = mix(vec3(0.004, 0.006, 0.008), vec3(0.4, 0.38, 0.33) * (0.72 + 0.14 * near * (sin(wq.x * 57.0 + wr * 9.0) + 0.6 * sin(wq.x * 101.0 + wq.y * 1.7))) * (0.62 + 0.38 * gy), cur);',
        '}',
        // 门：每栋一种颜色（蓝绿 30%、深蓝 22%、墨绿 16%、酒红 16%、橡木 16%）；一条条竖木板（每条深浅不同）、上下两道横档、黄铜门环和门把；
        //   门上一截亮窗（方门是横的一条、拱门是半圆扇形窗）
        '  vec3 dCol = uPal[30 + WB(0, 15)];',   // 门的颜色：身份证（wall.js），近处真门板同一组
        '  float pk = bx / 0.155 + 0.5, yT = mix(y1 - 0.42, yc, arch);',             // yT＝门板顶（上面是亮窗）
        '  vec3 dr = dCol * (0.86 + 0.28 * fHash(floor(pk) + 8.0, 3.0, seed, 18.0));',
        '  dr *= 1.0 - 0.5 * (1.0 - smoothstep(0.005, 0.005 + pu * 1.5, (0.5 - abs(fract(pk) - 0.5)) * 0.155)) * near;',
        '  dr *= 1.0 + 0.18 * max(fBox(fv, 0.1, 0.24, pv), fBox(fv, yT - 0.2, yT - 0.06, pv)) * near;',
        '  float brass = 0.0;',
        '  float trn = door * step(yT, fv), rad = length(vec2(bx, fv - yc));',
        '  float tbar = trn * near * max(fBox(fv, yT - 1.0, yT + 0.06, pv), mix(fBox(abs(bx), -1.0, 0.025, pu), fBox(abs(fract(atan(fv - yc, bx) / 1.0472 + 0.5) - 0.5) * 1.0472 * rad, -1.0, 0.022, px), arch));',
        '  float isGl = max(1.0 - door, trn);',                                      // 这一点是玻璃（窗，或门上的亮窗）
        '  if (trn > 0.5 && near > 0.01) { float ty9 = clamp((fv - yT) / max(y1 - yT, 0.1), 0.0, 1.0), dg9 = fract((bx * 0.9 + fv * 0.6) * 0.9 + wr); fRoom = mix(vec3(0.17, 0.125, 0.08), vec3(0.075, 0.075, 0.078), ty9) * uDayK * near * (0.5 + 0.5 * smoothstep(0.0, 0.5, abs(bx + (wr - 0.5) * 0.6))); fRefl += uSkyC * near * (0.3 * smoothstep(0.3, 0.95, ty9 + 0.16 * sin(bx * 4.0 + wr * 9.0)) + 0.26 * smoothstep(0.0, 0.03, dg9) * smoothstep(0.2, 0.17, dg9)); }',
        '  vec3 opn = mix(mix(dr, gl, isGl), trim * 1.04, max(mul, tbar));',
        // 窗洞内侧的影子（假装玻璃凹进去）：顶上深、两边浅
        '  float dT = mix(y1 - wq.y, wq.y > yc ? ww - radW : 1.0, arch);',
        '  opn *= 1.0 - 0.6 * max(1.0 - smoothstep(0.0, 0.17, dT), 0.75 * (1.0 - smoothstep(0.0, 0.08, ww - abs(wq.x)))) * near;',
        // 太阳照进窗洞：顶框、侧框的影子落在玻璃上（窗棂、窗帘看得出来）
        '  vec2 wS = wq + sD * rcD;',
        '  opn *= mix(vec3(1.0), vec3(0.55, 0.6, 0.7), sLit * near * (1.0 - door) * max(step(ww, abs(wS.x)), max(step(y1, wS.y), arch * step(yc, wS.y) * step(ww, length(vec2(wS.x, wS.y - yc))))));',
        '  opn = mix(rev, opn, inI);',
        '  col = mix(col, opn, inWa);',
        // 百叶：每栋一种颜色（跟真零件一样 fHash(0, 0, seed, 3)）；近处画一片片横的百叶片（上半片亮、片缝暗）和两边的边框
        '  vec3 shC = uPal[20 + WB(7, 15)];',
        '  float slat = fract(fv / 0.09), sE = abs(abs(bx) - ww - 0.33);',           // sE＝离这扇百叶的中线多远（半宽 0.21）
        '  shC *= 1.0 + near * mix(0.1, 0.24 * step(0.45, slat) - 0.3 * step(slat, 0.16), step(sE, 0.165));',
        '  col = mix(col, shC, shut);',
        // 花箱：木箱（跟真零件一样 #6B4A32）、上面一丛花（花色跟真零件一样 fHash(bi, fl, seed, 4)）；
        //   近处照噪声图分成一团团花和叶子，顶上高高低低、有几绺垂到木箱前面（原作：花垂出来）；远了是平均色
        '  vec3 flC = uFlow[int(min(floor(fHash(bi, fl, seed, 4.0) * 5.0), 4.0))];',
        '  vec3 leafC = vec3(0.045, 0.14, 0.026) * (0.7 + 0.6 * fNF.a); float fbP = smoothstep(y0 - 0.18, y0 - 0.06, fv);',
        '  vec3 bloom = mix(leafC, flC * (0.82 + 0.36 * fNG.b), mix(mix(0.08, 0.76, fbP), smoothstep(mix(0.74, 0.36, fbP), mix(0.82, 0.46, fbP), fNF.b), near));',
        '  float fbX = hasFB * keep * uHLife.y * (1.0 - rR.x) * near * fBox(bx, -ww * 0.98, ww * 0.98, pu);',
        '  float fbE = fbX * max(step(y0 - 0.27 - 0.3 * smoothstep(0.45, 0.8, fNF.a), fv) * step(fv, y0 - 0.2), step(y0 + 0.14, fv) * step(fv, y0 + 0.15 + 0.13 * smoothstep(0.35, 0.7, fNF.b)));',
        '  col = mix(col, (WB(11, 3) == 1 ? uPal[20 + WB(7, 15)] : WB(11, 3) == 2 ? uPal[30 + WB(0, 15)] : vec3(0.147, 0.069, 0.032)) * (0.85 + 0.3 * fNG.a), fbox);',
        '  col = mix(col, bloom, max(fbF, fbE));',
        '  diffuseColor.rgb = mix(mix(base * 0.93, vec3(0.03, 0.07, 0.13), 0.09), col, nearW * mix(1.0, 0.62, vf));',   // 再远：窗户约占两成墙面，平均暗一点、带一点玻璃的蓝
        // 远处的分界：屋檐底下一道影子（至少一个多像素宽）、墙角一道暗边、越靠近地面越暗（房子挤在一起，底下照不到天）、每栋深浅冷暖不同
        '  float hv = fHash(2.0, 7.0, seed, 27.0), hv2 = fHash(3.0, 7.0, seed, 28.0);',
        '  diffuseColor.rgb *= 1.0 - farK * (1.0 - rR.y) * mix(0.55, 0.42, vf) * (1.0 - smoothstep(0.25, 0.7 + 1.5 * pv, H - v));',
        '  diffuseColor.rgb *= 1.0 - farK * mix(0.3, 0.12, vf) * (1.0 - smoothstep(0.35 * pu, 1.15 * pu, W * 0.5 - abs(u)));',
        '  diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.5, 0.55, 0.64), vec3(1.0), smoothstep(-0.5, 7.5, hg)), farK * mix(0.85, 0.4, vf));',
        '  diffuseColor.rgb *= 1.0 + 0.1 * vf;',
        '  diffuseColor.rgb *= 1.0 + farK * ((hv - 0.5) * 0.2 + vec3(0.05, 0.0, -0.06) * (hv2 - 0.5) * 2.0);',
        // 窗里的灯（2026-12-24）：wl＝什么颜色的灯、wb＝多亮、wm＝怎么亮（桌灯在一角 / 昏暗 / 整间亮 / 窗帘拉上）；跟远处的光点（winLook）同一套随机数
        '  if (uLit > 0.0 && cell <= uLit && nearL > 0.0 && keep > 0.001) {',
        '  float litW = step(cell, uLit) * (1.0 - door), wl = fHash(bi, fl, seed, 42.0), wb = fHash(bi, fl, seed, 43.0), wm = fHash(bi, fl, seed, 44.0), hO = max(top - y0, 0.1);',
        '  vec3 wT = wl < 0.38 ? vec3(1.12, 0.74, 0.42) : (wl < 0.76 ? vec3(1.0) : (wl < 0.92 ? vec3(0.95, 1.2, 1.8) : vec3(0.84, 1.36, 3.0)));',
        '  float wK = 0.5 + 0.95 * wb * wb, sX = wr > 0.5 ? 1.0 : -1.0, desk = step(wm, 0.26), dimW = step(0.26, wm) * step(wm, 0.46), shutC = step(0.84, wm);',
        '  vec2 lP = mix(vec2((wr2 - 0.5) * ww * 1.2, y0 + hO * 0.9), vec2(sX * ww * 0.55, y0 + hO * 0.3), desk); float ld = dot((wq - lP) * vec2(1.0, 0.8), (wq - lP) * vec2(1.0, 0.8));',
        '  float eS = mix(mix(0.62 + 1.25 * exp(-ld / 0.5), 0.42 + 0.7 * exp(-ld / 0.6), dimW), 0.27 + 2.3 * exp(-ld / 0.055) + 0.5 * exp(-ld / 0.35), desk);',
        '  float cuv = max(cur, shutC), fold = 0.72 + 0.28 * sin(wq.x * 46.0 + wr * 20.0 + 0.7 * sin(wq.y * 3.0 + wr2 * 9.0)) * near;',
        '  eS *= mix(1.0, 0.85 * fold * (0.75 + 0.45 * smoothstep(0.0, 1.0, gy)), cuv); wT = mix(wT, wT * vec3(1.05, 0.8, 0.55), cuv); wT *= mix(vec3(1.0), vec3(1.5, 0.98, 0.5), dimW * (1.0 - desk));   // 光透过布：暗一点、橙一点、看得到褶子',
        '  { float who = step(fHash(bi, fl, seed, 45.0), 0.09) * step(0.46, wm) * (1.0 - cuv), hx = wq.x - sX * ww * 0.35, hy = wq.y - 1.62; float sil = max(1.0 - smoothstep(0.1, 0.125, length(vec2(hx, hy * 0.85))), (1.0 - smoothstep(0.17, 0.2, abs(hx) + max(hy + 0.28, 0.0) * 0.9)) * step(hy, -0.1)); eS *= 1.0 - 0.8 * who * sil; }   // 少数几扇窗后面站着一个人',
        '  fEm = wT * (wK * eS * (1.0 + 1.1 * smoothstep(0.07, 0.28, min(px, 2.2 * pv) * uPxK))); fLit = (1.0 - fbF) * litW * inWa * nearL * (1.0 - 0.82 * mul) * mix(0.35, 1.0, inI);',
        '  { float tl = step(cell, uLit) * trn * (1.0 - tbar) * inWa * nearL; fEm = mix(fEm, vec3(1.05, 0.76, 0.46) * (0.3 + 0.4 * wb) * (0.55 + 0.9 * smoothstep(yT, yT + 0.7, fv)), step(0.5, trn)); fLit = max(fLit, tl); fRs = mix(fRs, 1.0, step(0.5, trn)); }   // 门上的小窗：走廊里点着灯',
        '  { vec2 sd2 = vec2(max(abs(bx) - ww, 0.0) / max(bw * 0.5 - ww, 0.2), fv < y0 ? (y0 - fv) / clamp(y0, 0.3, 0.72) : max(fv - top, 0.0) / max(FH - top, 0.3)); float sQ1 = clamp(1.0 - length(sd2), 0.0, 1.0), sp = sQ1 * sQ1 * sQ1 * mix(0.36, 0.52, smoothstep(0.0, 0.4, y0 - fv)); fSpl = wT * (litW * keep * inB * nearL * (1.0 - inWa) * wK * (0.35 + 0.65 * step(0.46, wm)) * sp * 1.5); }   // 窗光洒在窗台、窗框、下面的墙上',
        '  }',
        '  fEm = mix(vec3(1.0), fEm, nearL); fLit += uLitFar * (1.0 - nearL);',   // 亮窗上窗棂是一格格的暗线（以前靠真的窗棂挡）
        '  float opening = inWa * nearW;',
        '  fGm = (1.0 - fbF) * opening * inI * isGl * (1.0 - max(mul, tbar)); fGlass = fGm * (1.0 - 0.7 * cur) * (0.4 + 0.6 * gy);',
        '  fTk = (1.0 - max(opening, max(shut, max(fbox, fbF)))) * mix(1.0, wTk, step(0.5, vMsm));',   // 石头纹只贴墙，不贴窗棂、门、百叶、花箱
        '  fRgh = mix(mix(rgh, 0.6, shut), mix(mix(0.5, 0.32, brass), mix(0.36, 0.16, uDayK), isGl), opening * (1.0 - fbF));',   // 玻璃光滑、门是半亮的漆、黄铜更亮
        '  fBmp = bmp * (1.0 - max(max(inWa, max(inF, sill) * near), max(max(band, quoin), max(shut, fbF)))) + fGlass * (vec2(wr, wr2) - 0.5) * 0.08;',   // 每扇玻璃歪一点点（老玻璃不平，反光各不同）
        '}',
      ].join('\n'))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (fRgh >= 0.0) roughnessFactor = fRgh;\nfloat fNLh = (vF.w - vG0) / (max(1.0, vFac.y) + 0.2), fNLw = clamp((fNLh * 2.3 - (vF.y - vG0)) / (fNLh * 1.4), 0.0, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal - fBmp.x * normalize(vWT) - fBmp.y * normalize(vWB));')
      // 亮着的窗照旧；玻璃按掠射角加天空色（假反光：正对着看只有一点，斜着看整片天色）；亮灯的窗不加
      .replace('#include <emissivemap_fragment>', [
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance += uLitC * (fEm * fLit * fRs + diffuseColor.rgb * fSpl);',
        'float fNV = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);',
        'totalEmissiveRadiance += (fRefl * (1.0 - 0.6 * min(1.0, fLit * 2.0)) + fRoom * (1.0 - min(1.0, fLit * 2.0))) * fGm;',
      ].join('\n'))
      // 掠射边光（学第 41 层 world.js 的 edgeLight）：整面补一点点冷色、斜着看的墙边补暖色，白墙才透亮
      .replace('#include <opaque_fragment>', 'outgoingLight += mix(vec3(0.009, 0.017, 0.032), vec3(0.075, 0.061, 0.037), pow(1.0 - fNV, 3.0)) * uDayK * min(vec3(1.0), diffuseColor.rgb * 1.6);\n#include <opaque_fragment>');
    addNightGround(sh, '(cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz)', '(1.0 - 0.8 * fGm)', 'diffuseColor.rgb', NG_SIDE);   // 街灯照在墙上（离得越远越暗、被别的房子挡住就没有）
  };
  return m;
}
// 屋顶：一排排石板瓦（原作从亚丝娜家窗口看出去那片屋顶）；每排错半块、每块深浅不同，每排下缘一道暗线；离远了淡掉
// 2026-12-20 改蓝灰石板瓦（对照第 41 层近看）：瓦小一点（一排高 0.27 m、一片宽 0.38 m）、行线更清楚；每片瓦下缘暗、上缘亮，深浅冷暖各不同、
//   各歪一点点（太阳照上去反光不一样）；顺着坡往下的雨痕；屋脊、斜脊盖一道浅色的脊瓦，两坡顶两头的边压一道浅色石条，屋檐一道暗边。
//   hip＝1 四坡顶（有四条斜脊）、0 两坡顶（两头有压边）
function roofMaterial(hip = 0) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, flatShading: true, side: THREE.DoubleSide, shadowSide: THREE.BackSide });   // 两面都画：屋檐底下（檐沟 55 米内才生）从街上往上看不会看穿到天；影子照旧只用背面
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWN = WALL_NOISE_U; sh.uniforms.uDayK = facadeU.uDayK; sh.uniforms.uHip = { value: hip }; sh.uniforms.uPT = PARTS_U.uPT; sh.uniforms.uPK = PARTS_U.uPK;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRW;\nvarying vec3 vRN;\nvarying vec3 vRL;\nvarying vec3 vRS;\nvarying float vRF;')
      .replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'vec4 rWp = instanceMatrix * vec4(transformed, 1.0);',
        'vRW = (modelMatrix * rWp).xyz;',
        'vRN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);',
        // vRL＝屋顶自己的座标（底 1×1、高 1）；vRS＝实际多宽多高多深；vRF＝1 是四坡顶两头的三角坡（朝 ±x）
        'vRL = position; vRS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));',
        'vRF = step(abs(normal.z), abs(normal.x));',
      ].join('\n'));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'varying vec3 vRW;',
        'varying vec3 vRN;',
        'varying vec3 vRL;',
        'varying vec3 vRS;',
        'varying float vRF;',
        'uniform sampler2D uWN;',
        'uniform float uDayK;',
        'uniform float uHip;', PT_N,
        'float rBx(float x, float a, float b, float w) { w = max(w, 1e-4); return clamp((min(x + 0.5 * w, b) - max(x - 0.5 * w, a)) / w, 0.0, 1.0); }',
        'float rHash(vec2 p) { p = mod(p, 289.0); return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        // 一层石板花纹：s＝放大几倍（1＝一排 0.27 m 的真石板）；pa、py＝一个像素沿屋檐、往上各几米
        'vec3 rTile(float along, float y, float s, float pa, float py) {',
        '  float row = floor(y / (0.27 * s)), uu = along / (0.38 * s) + 0.5 * mod(row, 2.0) + 0.37 * rHash(vec2(row, 3.0)); vec2 f = fract(vec2(uu, y / (0.27 * s))), w = vec2(pa / (0.38 * s), py / (0.27 * s));',
        '  float lv = 1.0 - smoothstep(0.1, 0.1 + w.y * 1.5, f.y), lu = 1.0 - smoothstep(0.03, 0.03 + w.x * 1.5, min(f.x, 1.0 - f.x));',
        '  vec2 id = mod(vec2(floor(uu), row), 289.0); float t1 = rHash(id), t2 = rHash(id + 57.0);',
        '  return (0.84 + 0.3 * t1 * t1) * mix(vec3(1.04, 0.99, 1.02), vec3(0.95, 1.01, 1.02), t2) * mix(0.9, 1.07, smoothstep(0.1, 1.0, f.y)) * mix(1.0, 0.6, max(lv, lu * 0.6)); }',
        'float rNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
        '  return mix(mix(rHash(i), rHash(i + vec2(1.0, 0.0)), f.x), mix(rHash(i + vec2(0.0, 1.0)), rHash(i + vec2(1.0, 1.0)), f.x), f.y); }',
      ].join('\n'))
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        'vec3 rJit = vec3(0.0); float rRgh = 0.62;',                                  // 每片瓦歪多少（世界座标）、粗糙度
        '{',
        '  vec3 n = normalize(vRN);',
        '  vec2 t = normalize(vec2(-n.z, n.x) + vec2(1e-5, 0.0));',
        '  float along = dot(vRW.xz, t);',                                           // 沿屋檐方向几米
        '  float row = floor(vRW.y / 0.27);',
        '  float uu = along / 0.38 + 0.5 * mod(row, 2.0) + 0.37 * rHash(vec2(row, 3.0)), vv = vRW.y / 0.27;',
        '  vec2 f = fract(vec2(uu, vv)), w = fwidth(vec2(uu, vv));',
        '  float lv = 1.0 - smoothstep(0.1, 0.1 + w.y * 1.5, f.y);',                 // 每排下缘一道暗线（瓦的厚度）
        '  float hl = (1.0 - smoothstep(0.24, 0.24 + w.y * 1.5, f.y)) * (1.0 - lv);',   // 暗线上面一道亮边（下一排瓦的上缘露出来接到光）
        '  float lu = 1.0 - smoothstep(0.03, 0.03 + w.x * 1.5, min(f.x, 1.0 - f.x));',
        '  float fade = 1.0 - smoothstep(0.25, 0.6, max(w.x, w.y));',
        '  vec2 id = mod(vec2(floor(uu), row), 289.0);',
        '  float t1 = rHash(id), t2 = rHash(id + 57.0);',
        '  vec3 tile = (0.89 + 0.2 * t1 * t1) * mix(vec3(1.04, 0.99, 1.02), vec3(0.95, 1.01, 1.02), t2) * mix(0.9, 1.07, smoothstep(0.1, 1.0, f.y));',   // 深浅、偏紫 / 偏青各不同；下缘暗、上缘亮
        '  tile *= mix(1.0, 0.56, max(lv, lu * 0.7)) * (1.0 + 0.16 * hl);',
        // 2026-12-22 远了不要变成一整片单色：花纹跟着距离一倍一倍放大（真石板淡掉以后换大两倍、四倍…的，两层之间慢慢换），约 1.2 公里外才收掉
        '  float pA = fwidth(along), pY = fwidth(vRW.y), lodF = max(0.0, log2(max(pA / 0.38, pY / 0.27) / 0.25)), l0 = floor(lodF);',
        '  vec3 tFar = mix(rTile(along, vRW.y, exp2(l0), pA, pY), rTile(along, vRW.y, exp2(l0 + 1.0), pA, pY), smoothstep(0.55, 1.0, fract(lodF)));',
        '  tFar = mix(vec3(0.95), tFar, 0.95 * (1.0 - smoothstep(0.45, 0.95, max(pA, pY))));',
        '  diffuseColor.rgb *= mix(tFar, tile, fade);',
        '  rJit = (t.x * vec3(1.0, 0.0, 0.0) + t.y * vec3(0.0, 0.0, 1.0)) * (t1 - 0.5) * 0.16 * fade + vec3(0.0, (t2 - 0.5) * 0.16 * fade, 0.0);',
        '  rRgh = mix(0.62, mix(0.48, 0.74, t2), fade);',
        // 石板旧了（2026-12-20「灰色深浅不一」）：约 2 m 一块的青苔、约 5 m 一片的雨水锈痕（偏暗）；每像素超过约 1.2~5 m 就淡掉（远处不闪）
        //   青苔只染一点点灰绿（以前偏黄，会把蓝灰染浑）；再加顺着坡往下流的雨痕、细颗粒（噪声图）
        '  float px = fwidth(vRW.x) + fwidth(vRW.z), kb = 1.0 - smoothstep(1.2, 5.0, px);',
        '  float b1 = rNoise(vRW.xz * 0.45 + vRW.y * 0.3), b2 = rNoise(vRW.xz * 0.21 - vRW.y * 0.17 + 31.0);',
        '  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.94, 1.08, 0.8), smoothstep(0.64, 0.88, b1) * 0.42 * kb);',
        '  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.86, 0.86, 0.87), smoothstep(0.55, 0.85, b2) * 0.5 * kb);',
        '  vec4 rn = texture2D(uWN, vec2(along * 0.37, vRW.y * 0.045)), rg = texture2D(uWN, vec2(along, vRW.y) * 0.71);',
        '  diffuseColor.rgb *= 1.0 + (rn.b - 0.5) * 0.3 * kb + (rg.a - 0.5) * 0.16 * fade;',
        '  diffuseColor.rgb *= mix(1.0, t1 > 0.965 ? 1.5 : (t1 < 0.05 ? 0.68 : 1.0), fade);',   // 换过的新瓦、特别旧的瓦
        '  { float yy = vRL.y, sh2 = 0.5 - 0.5 * n.z, dm = rNoise(vRW.xz * 0.16 + 7.0), kMs = smoothstep(0.48, 0.8, dm * 0.62 + 0.24 * (1.0 - yy) + 0.2 * sh2),',   // 哪里容易长：背阴（朝北）、靠近檐口、几栋房子一片
        '      c1 = rNoise(vec2(along, vRW.y * 1.4) * 2.3), c2 = rNoise(vec2(along, vRW.y * 1.4) * 7.1 + 13.0), jn = max(lv, lu * 0.7) * fade, c3 = rNoise(vec2(along, vRW.y * 1.4) * 38.0 + 5.0), nr9 = 1.0 - smoothstep(0.008, 0.03, px), ms = smoothstep(0.6 - 0.02 * nr9, 0.72 - 0.05 * nr9, c1 * 0.55 + c2 * 0.33 + jn * 0.22 + (kMs - 0.5) * 0.42 + (c3 - 0.5) * 0.16 * nr9) * kb * mix(0.55, 1.0, fade);',
        '    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.05, 0.062, 0.02), vec3(0.135, 0.15, 0.052), c2 * 0.8 + 0.25 * rg.a) * (1.0 + (c3 - 0.5) * 0.9 * nr9), ms * 0.82); rJit += vec3(0.0, 0.22 * (c2 - 0.5), 0.0) * ms * fade; rRgh = mix(rRgh, 0.95, ms);',
        '    float lk = 1.0 - smoothstep(0.03, 0.12, px), l1 = smoothstep(0.86, 0.92, rNoise(vec2(along, vRW.y * 1.3) * 11.0 + 51.0) * 0.72 + 0.36 * rg.b) * lk; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.34, 0.34, 0.28), vec3(0.32, 0.25, 0.1), step(0.5, t2)), l1 * 0.5); }',   // 地衣：指甲到巴掌大的浅色小斑

        // 屋脊、斜脊的脊瓦（浅色，一节 0.45 m），两坡顶两头的压边石条，屋檐一道暗边
        '  float sLen = length(vec2(vRS.y, mix(0.5 * vRS.z, 0.25 * vRS.x, vRF)));',   // 这面坡从檐到脊沿坡多长
        '  float dR = (1.0 - vRL.y) * sLen + vRF * 1e3;',                            // 离屋脊多远（两头的三角坡顶上是尖的，没有屋脊）
        '  float dH = mix((0.5 - 0.25 * vRL.y - abs(vRL.x)) * vRS.x, (0.5 - 0.5 * vRL.y - abs(vRL.z)) * vRS.z, vRF);',   // 四坡顶：离斜脊多远
        '  float dV = (0.5 - abs(vRL.x)) * vRS.x;',                                  // 两坡顶：离两头的边多远
        '  float pw = max(px, 1e-3), kc = 1.0 - smoothstep(1.4, 3.2, px);',
        '  float cap = max(1.0 - smoothstep(0.17, 0.17 + pw, dR), uHip * (1.0 - smoothstep(0.15, 0.15 + pw, dH)));',
        '  float capJ = 1.0 - smoothstep(0.02, 0.02 + pw, abs(fract((dR < 0.3 ? along : vRW.y * 1.6) / 0.45) - 0.5) * 0.45);',
        '  float verge = (1.0 - uHip) * (1.0 - smoothstep(0.16, 0.16 + pw, dV));',
        '  vec3 capC = diffuseColor.rgb * mix(1.5, 1.9, smoothstep(0.6, 1.4, px)) + vec3(0.035, 0.04, 0.05);',
        '  diffuseColor.rgb = mix(diffuseColor.rgb, capC * (1.0 - 0.3 * capJ) * (0.86 + 0.28 * rg.b), cap * kc);',
        '  diffuseColor.rgb *= 1.0 + 0.3 * smoothstep(0.55, 0.8, rn.a) * (1.0 - smoothstep(0.2, 2.2, dR)) * kc * (1.0 - cap);',   // 屋脊往下的浅色雨痕（铅皮氧化流下来的）
        '  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.6, 0.56) * (0.9 + 0.2 * rg.b), verge * kc * (1.0 - cap));',
        '  diffuseColor.rgb *= 1.0 - 0.36 * kc * (1.0 - smoothstep(0.0, 0.12 + 0.8 * pw, vRL.y * sLen));',
        // 画的老虎窗（近处换成真的，几米见 parts.js 的 PART_DIST[PART_TIER.roofL]）：大小、排法跟 parts.js 的 roofParts 一样——墙色的小屋身 + 小尖顶 + 深蓝窗，旁边一道影子；远了画大一点点
        '  float rh = vRS.y, kD = (pIGN(gl_FragCoord.xy) < pCov(length(vViewPosition), uPT[' + PART_TIER.roofL + '].xy) ? 0.0 : 1.0) * (1.0 - vRF) * step(3.2, rh) * (1.0 - smoothstep(0.95, 1.5, px));',
        '  if (kD > 0.01) {',
        '    float nD = uHip > 0.5 ? clamp(floor((vRS.x * 0.86 - 1.0) / 3.4), 1.0, 3.0) : clamp(floor((vRS.x - 1.5) / 3.2), 1.0, 4.0);',
        '    float spD = nD > 1.5 ? (uHip > 0.5 ? min(vRS.x * 0.5, (nD - 1.0) * 3.4) : min(vRS.x - 3.0, (nD - 1.0) * 3.2)) / (nD - 1.0) : 1e3;',
        '    float lx = vRL.x * vRS.x, jD = clamp(floor(lx / spD + 0.5 * (nD - 1.0) + 0.5), 0.0, nD - 1.0), qx = lx - (jD - 0.5 * (nD - 1.0)) * spD, qy = (vRL.y - 0.28) * rh;',
        '    float pH = fwidth(lx), pV = fwidth(vRL.y * rh), eD = 0.3 * min(px, 1.0), hw = 0.75 + eD, ax = abs(qx);',
        '    float body = rBx(ax, -1.0, hw, pH) * rBx(qy, 0.0, 1.4, pV), gab = rBx(ax, -1.0, 2.19 + eD - qy, pH) * rBx(qy, 1.4, 2.19 + eD, pV);',
        '    float slab = rBx(ax, 2.19 + eD - qy, 2.5 + 1.3 * eD - qy + 0.4 * pV, pH) * rBx(qy, 1.1, 2.6 + eD, pV);',
        '    float shd = rBx(qx, hw, hw + 0.7, pH) * rBx(qy, -0.1, 1.2, pV);',
        '    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.55, max(shd, slab) * kD);',
        '    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.68, 0.63), max(body, gab) * kD);',
        '    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.055, 0.11), rBx(ax, -1.0, 0.4 + 0.6 * eD, pH) * rBx(qy, 0.26, 1.16 + 0.5 * eD, pV) * kD);',
        '    rJit *= 1.0 - max(body, gab) * kD;',
        '  }',
        '  rJit *= 1.0 - max(cap, verge);',
        '}',
      ].join('\n'))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rRgh;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * rJit);')
      // 掠射边光（跟墙一样，学第 41 层 world.js 的 edgeLight）
      .replace('#include <opaque_fragment>', 'outgoingLight += mix(vec3(0.009, 0.017, 0.032), vec3(0.075, 0.061, 0.037), pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0)) * uDayK * min(vec3(1.0), diffuseColor.rgb * 1.6);\n#include <opaque_fragment>');
  };
  return m;
}
// 地面：加一层细细的深浅变化（近看不会是一整块平的颜色）；两种大小的噪声，离远了各自淡掉
function addGroundDetail(m) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, PAVE.U, TK.uni('face'), TK.uni('cliff'), MTN.U, GRASS_G.U, SAND_U);   // 卵石贴图（ground.js）、沙子用的石头面（texkit.js）
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTW;\nattribute float aPave;\nvarying float vPave;\nattribute float aRock;\nvarying float vRock;\nvarying vec3 vTN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvTW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvPave = aPave;\nvRock = aRock;\nvTN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'varying vec3 vTW;',
        'varying float vPave;',
        'varying float vRock;', 'varying vec3 vTN;',
        '#define FROST_GRK grK', '#define FROST_RK mtK',   // 给积雪用（gi.js）：这一点几成是草地、几成是岩石
        'float tRk = 0.0; vec2 tq = vec2(0.0);',   // 这一点几成是岩石、岩石表面的凹凸（法线那段用）
        NZ_GLSL, 'float tHash(vec2 p) { return nzH(p); }', 'float tNoise(vec2 p) { return nzN(p); }',   // 乱数花纹：查小图（noise.js）
        'float tN3(vec3 p) { float z = floor(p.z), f = p.z - z; f = f * f * (3.0 - 2.0 * f); const vec2 o = vec2(37.0, 17.0); return mix(nzN(p.xy + z * o), nzN(p.xy + (z + 1.0) * o), f); }',   // 立体的花纹：上下两层平面花纹混起来
        TK.decl('face'), PAVE.FRAG, PAVE.STONE1, TK.decl('cliff'), TK_GLSL, MTN.DECL, GRASS_G.DECL, SAND_GLSL.DECL,
      ].join('\n'))
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        '{',
        '  float px = fwidth(vTW.x) + fwidth(vTW.z);',
        '  float k1 = 1.0 - smoothstep(0.4, 1.6, px), k2 = 1.0 - smoothstep(2.0, 8.0, px);',
        '  tq = vTW.xz + vTW.y * 0.7;',   // 坐标加进高度（2026-12-21 道路拍照检查：陡坡上花纹被竖着拉成条纹）：平地 y 几乎不变，没差
        '  float nn = (tNoise(tq * 0.9) - 0.5) * 0.18 * k1 + (tNoise(tq * 0.12 + 7.0) - 0.5) * 0.14 * k2;',
        '  diffuseColor.rgb *= 1.0 + nn;',
        // 2026-12-20 大块色差（几十米一块；远看也在）：草地、灌木一块偏黄绿一块偏蓝绿，岩石一块暖一块冷——以前整片山一个颜色，像刷了漆
        '  float bg = tNoise(vTW.xz * 0.021 + 31.0), bg2 = tNoise(vTW.xz * 0.006 + 5.0);',
        '  diffuseColor.rgb *= mix(vec3(1.07, 1.03, 0.9), vec3(0.93, 0.99, 1.07), bg) * (0.93 + 0.14 * bg2);',
        '}',
        // 2026-12-21 石板铺到哪：vPave 0~1 是「几成」（terrace.js 的 paveK），加噪声切一条不规则但清楚的边；> 1.5 是城堡平台（整块，颜色照顶点的）
        'float tPk = 1.0, stK = 0.0;',
        'if (vPave < 1.5) {',
        '  float pxE = fwidth(vTW.x) + fwidth(vTW.z);',
        '  float nE = tNoise(vTW.xz * 0.55 + 17.0) * 0.6 + tNoise(vTW.xz * 2.3 + 5.0) * 0.4;',
        '  float vqE = vPave + (nE - 0.5) * 0.3 + (tNoise(vTW.xz * 8.0 + 3.0) - 0.5) * 0.06 * (1.0 - smoothstep(0.03, 0.15, pxE)), wqE = max(0.008, min(fwidth(vqE) * 1.5, 0.035 + pxE * 0.25));',   // 2026-12-23：交界带固定约两个像素宽（以前渐变缓的地方糊成一公尺多），草尖参差压在石板边上
        '  tPk = smoothstep(0.5 - wqE, 0.5 + wqE, vqE);',  '  { vec3 fK = cross(dFdx(vTW), dFdy(vTW)); stK = smoothstep(0.3, 0.42, 1.0 - abs(fK.y) / max(length(fK), 1e-9)) * (1.0 - smoothstep(9.0, 13.0, vTW.y)); tPk *= 1.0 - stK; }',
        '  vec3 pvC = vec3(0.626, 0.592, 0.529) * (0.96 + 0.08 * tNoise(vTW.xz * 0.05));',
        '  diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.22 * smoothstep(0.25, 0.5, vPave + (nE - 0.5) * 0.3) * (1.0 - tPk)), pvC, tPk);',   // 石板边外一圈泥土色（压暗）
        '}',
        PAVE.terrain('vTW', 'tPk'),
        // 沙滩（2026-12-22）：r − g＞0 是沙、＜0 是草，中间那一大片渐变切成有草簇的边；沙子贴石头面的颗粒 + 风吹的细波纹，近水一圈湿的深一点
        'float rkN = tNoise(vTW.xz * 0.055 + 3.0) * 0.5 + tNoise(vTW.xz * 0.21 + 7.0) * 0.27 + tNoise(vTW.xz * 0.9) * 0.14 + tNoise(vTW.xz * 3.3 + 1.0) * 0.09, rkLo = 1.0 - smoothstep(82.0, 100.0, vTW.y), rkV = clamp(vRock, 0.0, 1.0), rkS = rkV; vec3 gwX = dFdx(vTW), gwY = dFdy(vTW); { vec3 f9 = cross(gwX, gwY); float s9 = 1.0 - abs(f9.y) / max(length(f9), 1e-9); rkS = max(rkS, max(smoothstep(0.2, 0.36, s9) * (1.0 - smoothstep(2.4, 4.0, vTW.y)), smoothstep(0.3, 0.42, s9) * (1.0 - smoothstep(9.0, 13.0, vTW.y))) * step(vPave * (1.0 - stK), 0.01)); }   // 水边照这个三角面真的多陡算',
        'float rkQ = rkS + (rkN - 0.5) * 0.6 + (tNoise(1.0 - normalize(vTN).y > 0.2 ? vec2(abs(vTN.x) > abs(vTN.z) ? vTW.z : vTW.x, vTW.y) * 9.0 : vTW.xz * 11.0) - 0.5) * 0.1 * (1.0 - smoothstep(0.02, 0.12, fwidth(vTW.x) + fwidth(vTW.z))), rkW = clamp(fwidth(rkQ) * 0.9, 0.008, 0.05), rkE = mix(rkV, smoothstep(0.37 - rkW, 0.37 + rkW, rkQ), rkLo);   // rkE＝切过边的「是不是岩石」（82 米以下）',
        'if (rkV > 0.02 && rkE < 0.99) diffuseColor.rgb = mix(diffuseColor.rgb, clamp((diffuseColor.rgb - vec3(0.262, 0.254, 0.247) * rkV) / max(1.0 - rkV, 0.35), vec3(0.02), vec3(0.75)), rkLo * (1.0 - tPk));   // 不是岩石的那边：把混进来的灰色减掉，还原成沙、草自己的颜色',
        'float sdK = (1.0 - tPk) * (1.0 - mix(smoothstep(0.02, 0.2, vRock), rkE, rkLo)) * (1.0 - smoothstep(9.0, 14.0, vTW.y - 14.0 * step(length(vTW.xz - vec2(-1700.0, -150.0)), 246.0))) * step(vPave, 1.5);',   // 沙滩岛的丘顶有 14 米高，也要画沙
        'vec2 sdx = dFdx(vTW.xz), sdy = dFdy(vTW.xz);',
        ...SAND_GLSL.COLOR,   // 沙子（2026-12-24 第十二批，在 sand.js）
        // 草地（2026-12-24 重画，在 grass.js）：草皮贴图、深浅、枯草、三叶草、露土、小路、公园的割草条纹；石板缝的青苔
        ...GRASS_G.COLOR.slice(0, -2),   // 最后两行（石板缝的青苔）pave.js 自己画了
        // 2026-12-21 岩石（vRock＝几成）：岩层（斜斜的一层层深浅 + 层与层之间的暗缝）、陡面上雨水冲的竖痕、缓的岩台上浅色碎石和青苔草、冷暖色块；
        //   凹凸（tRkB）交给法线那段。gN＝这个三角面自己朝哪（不用顶点的平滑法线）：陡不陡照它算，一块块岩面才分得清
        // 2026-12-21 道路拍照检查：陡坡是一个个大三角面，角上一个是草、一个是岩石，颜色从上到下糊成灰绿渐变（像刚挖开的土）→ 照这个三角面自己的陡度直接算几成岩石，底色换成岩石色
        // 2026-12-22：陡不陡照平滑的法线算，只有高山（90 m 以上）才照单个三角面——城里照三角面算会变成一块块半透明的灰片
                        'tRk = rkE * (1.0 - tPk);', MTN.PRE,
        MTN.COLOR,   // 全部岩石（大山、城里露出来的、岸边、小岛）都在 mtmat.js ＋ crag.js 画（2026-12-24：以前小岛和岸边是另一套比较粗的）
        '{ float rw = mtK * rkLo; if (rw > 0.01 && vTW.y < 4.2) { vec2 w9 = vec2(abs(vTN.x) > abs(vTN.z) ? vTW.z : vTW.x, vTW.y), q9 = w9 * vec2(1.4, 1.6); float wn = tNoise(q9 * 0.55) * 0.5 + tNoise(q9 * 2.3 + 7.0) * 0.3 + tNoise(w9 * 7.0 + 3.0) * 0.2, y9 = vTW.y - 0.9 * (wn - 0.5) + 0.62 * step(1.5, vRock) * step(vRock, 2.5), al = 1.0 - smoothstep(0.22, 0.62, y9), wt = 1.0 - smoothstep(1.0, 1.55, y9), pk = smoothstep(0.85, 1.2, y9) * (1.0 - smoothstep(1.35, 2.0, y9)), p9 = fwidth(vTW.y) + fwidth(vTW.x);',
        '  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.56, 0.555, 0.54), wt * rw); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.44, 0.425, 0.38) * (0.65 + 0.6 * tNoise(w9 * 27.0)), pk * rw * 0.7 * mix(0.35, smoothstep(0.5, 0.66, tNoise(w9 * 5.0) * 0.6 + tNoise(w9 * 17.0) * 0.4), 1.0 - smoothstep(0.05, 0.3, p9 * uPxK)));',
        '  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.055, 0.07, 0.026), vec3(0.12, 0.14, 0.045), wn) * (0.6 + 0.8 * tNoise(w9 * vec2(17.0, 5.0))), al * 0.9 * rw); mtWet = wt * rw; } }',   // 岩石泡水的地方
      ].join('\n'))
      .replace('#include <roughnessmap_fragment>', PAVE.ROUGH + '\nroughnessFactor = mix(mix(roughnessFactor, 0.88, mtK), 0.34, mtWet);')
      // 岩石：法线往「这个三角面自己的方向」靠六成半（一块块有棱有角，不是磨圆的泥堆），再加凹凸
      .replace('#include <normal_fragment_maps>', [
        '{ vec3 fN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));',
        '  if (dot(fN, normal) < 0.0) fN = -fN;',
        '  normal = normalize(mix(normal, fN, 0.65 * tRk * smoothstep(95.0, 135.0, vTW.y))); }',
        
        PAVE.NORMAL, MTN.NORMAL,
      ].join('\n'))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + MTN.LIGHT)
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n' + MTN.HAZE);
    addNightGround(sh, 'vTW'); gateDim(sh, 'vTW');
  };
  return m;
}

// 原作：米黄、米白的石砌连排楼，石板蓝灰四坡顶；亚丝娜家是暖杏色
// 2026-12-20 提亮成暖白花岗岩（0~3；最亮不超过 #EBE7DF＝项目规定的底色上限，再白在太阳下会冲成一片）；石板屋顶改蓝灰
const WALL_TONES = ['#E6E0D3', '#DED6C6', '#E8E3D9', '#D8CEBB', '#E9C9A4', '#8C6B4D'];   // 4 亚丝娜家 5 木屋
const ROOF_TONES = ['#D6CDBD', '#4E5C70', '#9A6450', '#5D897C', '#6E5240'];             // 0 平顶 1 石板 2 赤陶 3 铜绿 4 木瓦
const allHouses = [...lay.houses];
// 主岛的房子照圣米歇尔山小镇的样子（2026-12-20）：用户先说「可以参考这个城堡模型周围屋子的建法」（那时选了只改城堡附近），
//   接着发圣米歇尔山的照片「我的主岛就要像圣米歇尔山修道院这样的风格 只是现在背后有山 然后要有主街」、「全部屋子都换」
//   → 主岛全部房子（主街两排也换；排法、右边前两间两层照旧）：很陡的深色石板两坡顶（约 52 度，屋脊沿 w）+ 好几个老虎窗 + 山墙那头高高的烟囱、石墙色
//   亚丝娜家本身照旧（原作的家、有室内）；小岛上的木屋、码头、平台不算主岛
//   不改房子资料本身（layout_same_check 比的是 layout.js 的输出），另外记一份名单
// 2026-12-20 改「暖白花岗岩」（设定：白墙在阳光下亮得几乎刺眼；以前是 #CDBFA6 一类灰米色，整座城发闷）：
//   大多是暖白，夹一两种偏蜂蜜、偏灰的（每栋再随机 ±2% 亮度；最亮那种加完也不超过 #EBE7DF）
const MSM_WALL = ['#E6E2D9', '#E2DCD0', '#E4DFD5', '#DCD5C7', '#E0DBD1', '#E5E0D3', '#DAD0BE', '#D9D7D1'];
const MSM_HOUSES = new Set(lay.houses.filter((h) => h.floors && !h.v && (h.kind === 'house' || h.kind === 'avenue')));
// 主岛的屋顶：九种形状、五种瓦、小圆塔、老虎窗、烟囱，每栋长什么样都在 roof.js 决定（2026-12-24 用户「屋子太统一了 基本屋顶都一样」）
const msmKind = (i) => { const r = fHash(i, 17, 0, 7); return r < 0.7 ? 1 : r < 0.92 ? 2 : 3; };   // 哪种墙：1 石块、2 木筋、3 楼上石板挂瓦（墙那段的 HOUSE_MSM 同一条）
const ROOF_PL = planRoofs({ houses: lay.houses, isMsm: (h) => MSM_HOUSES.has(h), asuna: lay.asuna, wallType: msmKind });
// 屋顶多高：亚丝娜家、小木屋是四坡顶；其他问 roof.js（最高那条屋脊离墙顶几米）
const roofH = (h) => (h.kind === 'cabin' ? 3.15 : MSM_HOUSES.has(h) ? ROOF_PL.H(h) : Math.min(h.w, h.d) * 0.38 + 1);
// 一栋楼怎么分层（墙的着色器、真零件、壁灯、远处窗灯都照这个，2026-12-19 用户「遮阳棚都贴着路的吗」后改）：
//   g0＝一楼的地板离房子底多高：layout.js 的底＝地基最低那个角再往下 0.8 m、顶＝最高那个角 + 层数 × 3.4，
//     一楼从「最高那个角 + 0.05 m」开始（门不会埋进地里），坡下那头露出来的是地下室楼层（层号 < 0，有窗没门）。
//     坡下的门：门口地面低 0.8 m 以内搭台阶（原作主街也有通到门口的小楼梯），再低就改成窗，见 facadeMaterial 的 gB
//     🔴以前一楼从底开始算：每扇门都至少埋进地里 0.8 m（画在墙上看不出，搭了遮阳棚才露馅），陡坡上还会一层拉到 6 m 多
//   FH＝每层多高
function houseFloors(h) {
  if (!h.floors) return { g0: 0, FH: Math.max(0.1, h.top - h.base) };
  if (h.g0 !== undefined) return { g0: h.g0, FH: (h.top - h.base - h.g0) / (h.floors + 0.2) };   // terrace.js 重新落地过的：一楼地板对齐门口那条路
  const g0 = Math.max(0, h.top - h.floors * 3.4 - h.base + 0.05);
  return { g0, FH: (h.top - h.base - g0) / (h.floors + 0.2) };
}
let WID = null, HOUSE_FAC = null, HOUSE_COL = null;   // 墙的 aFac、颜色（房子那段填，真零件那段用）
// 门开在哪（2026-12-21 用户「有些屋子有雨棚没有门 有些门的楼梯没连上地面」）：以前门开不开、台阶搭多深，都拿「墙两头的地面高连一条直线」估门口的地面；
//   路挖平以后门口真正的地面跟这条直线对不上——估高了台阶够不到地、估低了门被埋掉只剩门楣。现在每一间都量门口真正的地面：
//   HOUSE_DM＝每面墙哪几间是门（第 bi 位是 1＝门；墙的着色器 aDM、真零件、摆花盆的都读它），HOUSE_DR＝那一间门口的地面离一楼地板多高（负的＝低下去，搭台阶）
const DOOR_MAXB = 12, DOOR_PTS = [];   // DOOR_PTS＝每扇门门口的 [x, z]（路灯要让开）
const doorBridge = (hi, wi, bi) => DOOR_BR.get(hi * 64 + wi * 16 + bi) || 0;
const nearOtherHouse = (x, z, self) => allHouses.some((o, k) => { if (k === self || !o.floors || o.gone) return false; if (Math.abs(o.x - x) > 30 || Math.abs(o.z - z) > 30) return false; const c = Math.cos(o.yaw), sn = Math.sin(o.yaw), dx = x - o.x, dz = z - o.z; return Math.abs(dx * c + dz * sn) < o.w / 2 + 0.6 && Math.abs(-dx * sn + dz * c) < o.d / 2 + 0.6; });   // (x, z) 是不是顶着别的房子（留 0.6 m）
let HOUSE_DM = null, HOUSE_DR = null, HOUSE_DS = null;   // HOUSE_DS＝门槛石要多高（没被盖住的是 0.06）
const doorSill = (hi, wi, bi) => HOUSE_DS[(hi * 4 + wi) * DOOR_MAXB + bi];
// 门洞（左右各 0.72 m、门面外 3～40 公分、2 m 以下）被路面、地面、矮墙、路边石的三角面盖住多高（2026-12-24 照片检查：门底被斜地、石条、墙头吃掉）
//   只登记碰到门洞的那几格（2 m 一格）里的三角面，一次算完丢掉
function doorCovers(boxes) {   // boxes＝[[x, z], …] 每个可能开门的门口；回传 (h, b0, wi, uc) → 米
  let on = new Uint8Array(1 << 20), head = new Int32Array(1 << 20).fill(-1), nx = [], tr = []; const ck = (i, j) => (i & 1023) * 1024 + (j & 1023), G = [[TERR.pv.pos, TERR.pv.idx], [TERR.wl.pos, TERR.wl.idx], [TERR.wk.pos, TERR.wk.idx], [ISLAND.pos, ISLAND.idx]];
  for (const [x, z] of boxes) for (const a of [-0.8, 0.8]) for (const b of [-0.8, 0.8]) on[ck(Math.floor((x + a) / 2), Math.floor((z + b) / 2))] = 1;
  G.forEach(([P, I]) => {
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = P[a], bx = P[b], cx = P[c], az = P[a + 2], bz = P[b + 2], cz = P[c + 2];
      const i0 = Math.floor((ax < bx ? (ax < cx ? ax : cx) : bx < cx ? bx : cx) / 2), i1 = Math.floor((ax > bx ? (ax > cx ? ax : cx) : bx > cx ? bx : cx) / 2), j0 = Math.floor((az < bz ? (az < cz ? az : cz) : bz < cz ? bz : cz) / 2), j1 = Math.floor((az > bz ? (az > cz ? az : cz) : bz > cz ? bz : cz) / 2);
      let k0 = -1; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = ck(i, j); if (!on[k]) continue; if (k0 < 0) { k0 = tr.length; tr.push(ax, P[a + 1], az, bx, P[b + 1], bz, cx, P[c + 1], cz); } nx.push(head[k], k0); head[k] = nx.length - 2; }
    }
  });
  const cut = (A, k, s, lim) => { const o = []; for (let i = 0; i < A.length; i++) { const p = A[i], q = A[(i + 1) % A.length], a = s * p[k] - lim, b = s * q[k] - lim; if (a <= 0) o.push(p); if ((a < 0 && b > 0) || (a > 0 && b < 0)) { const t = a / (a - b); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]); } } return o; };
  const free = () => { on = head = nx = tr = null; }; return Object.assign((h, b0, wi, uc) => {
    const c = Math.cos(h.yaw), sn = Math.sin(h.yaw), half = wi < 2 ? h.d / 2 : h.w / 2, sg = wi === 0 || wi === 2 ? 1 : -1, seen = new Set(); let top = -9;
    const loc = (o) => { const dx = tr[o] - h.x, dz = tr[o + 2] - h.z, lx = dx * c + dz * sn, lz = -dx * sn + dz * c; return wi < 2 ? [lx - uc, lz * sg - half, tr[o + 1] - b0] : [lz - uc, lx * sg - half, tr[o + 1] - b0]; };   // [沿墙离门中线, 离墙面往外, 比一楼地板高]
    const lx = wi < 2 ? uc : sg * (half + 0.2), lz = wi < 2 ? sg * (half + 0.2) : uc, x = h.x + lx * c - lz * sn, z = h.z + lx * sn + lz * c, out = (i, m) => { const a = tr[i] - m, b = tr[i + 3] - m, e = tr[i + 6] - m; return (a > 0.78 && b > 0.78 && e > 0.78) || (a < -0.78 && b < -0.78 && e < -0.78); };
    for (const a of [-0.8, 0.8]) for (const b of [-0.8, 0.8]) { const k = ck(Math.floor((x + a) / 2), Math.floor((z + b) / 2)); if (seen.has(k)) continue; seen.add(k);
      for (let e = head[k]; e >= 0; e = nx[e]) {
        if (out(nx[e + 1], x) || out(nx[e + 1] + 2, z)) continue;
        let A = [loc(nx[e + 1]), loc(nx[e + 1] + 3), loc(nx[e + 1] + 6)]; if (Math.max(A[0][2], A[1][2], A[2][2]) <= top) continue;
        for (const [q, s, lim] of [[0, 1, 0.72], [0, -1, 0.72], [1, 1, 0.4], [1, -1, -0.03], [2, 1, 2]]) { A = cut(A, q, s, lim); if (A.length < 3) break; }
        if (A.length > 2) for (const p of A) if (p[2] > top) top = p[2];
      } }
    return top;
  }, { free });
}
const doorIs = (hi, wi, bi) => bi < DOOR_MAXB && Math.floor(HOUSE_DM[hi * 4 + wi] / 2 ** bi) % 2 === 1;
const doorDrop = (hi, wi, bi) => HOUSE_DR[(hi * 4 + wi) * DOOR_MAXB + bi];
// 太贴地的窗和花箱（2026-12-23）：以前只看「墙两头的地面高连一条直线」，坡鼓起来的地方花箱碰到草、窗台埋进土里 → 现在量窗下真正看到的地面：
//   1＝花箱（连垂下来的花）会碰到地：不放花箱；3＝窗台 / 阳台底会碰到地：整扇窗不画。真零件（parts.js）、墙上画的（aDM 的高位）、远处的窗灯都读它
const LOW_WIN = new Map(), LOW_BIT = 6;   // LOW_BIT：aDM 第 0~5 位是门、6~11 位是「窗不画」、12~17 位是「花箱不放」（一面墙最多 5 间）
const lowKey = (hi, wi, bi, fl) => ((hi * 4 + wi) * 16 + bi) * 16 + fl + 8, lowWin = (hi, wi, bi, fl) => LOW_WIN.get(lowKey(hi, wi, bi, fl)) || 0;
const wallGL = (hi, wi) => { const k = hi * 4; return wi === 0 ? [HOUSE_GC[k + 2], HOUSE_GC[k + 3]] : wi === 1 ? [HOUSE_GC[k], HOUSE_GC[k + 1]] : wi === 2 ? [HOUSE_GC[k + 1], HOUSE_GC[k + 3]] : [HOUSE_GC[k], HOUSE_GC[k + 2]]; };
const bayGB = (hi, wi, bi, W, bw) => { const [a, b] = wallGL(hi, wi), t = Math.min(1, Math.max(0, (0.5 + (bi + 0.5) * bw) / W)); return a * (1 - t) + b * t; };   // 跟着色器的 gB 一样
let HOUSE_G0 = null, HOUSE_GC = null;     // 每栋的 g0、四个墙角的地面高（墙的着色器用；房子那段填）
const HOUSE_ROOF = [];                    // 尖顶房子的屋顶颜色（同上）
let ROOFS = null, HOUSE_CHIMS = [];                     // 每根烟囱 [x, 底 y, z, 高, 朝向, 宽 x, 宽 z]（房子那段填；真零件给近处的烟囱搭帽沿和陶管）
for (const isl of islets) for (const h of isl.huts) {
  const y = isletH(isl, h.x, h.z);
  if (h.kind === 'dock') allHouses.push({ ...h, gone: true, base: -1, top: 1.2, roof: 'flat', roofTone: 4, wallTone: 5 });
  else if (h.kind === 'platform') allHouses.push({ ...h, gone: true, v: isl.v, base: y - 3, top: y + 1.2, roof: 'flat', roofTone: 0, wallTone: 1 });
  else { const o = { ...h, base: y - 1.5, top: y + 6.5, roof: 'hip', roofTone: 4, wallTone: 5 }; footDown(o, (a, b) => isletH(isl, a, b)); allHouses.push(o); }
}
{
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler(), cc = new THREE.Color();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  for (const h of lay.houses) if (h.floors && !h.gone && h.kind !== 'asuna') footDown(h, (x, z) => { const ry = TERR.roadY(x, z); return ry !== null ? ry : Math.min(islandH(x, z), islandHFaded(x, z)); });   // 照真正画出来的地：95 米以上的岩石有雨水冲出来的沟，比排房子用的地低
  const hips = allHouses.filter((h) => h.roof !== 'flat'), flats = allHouses.filter((h) => h.roof === 'flat');
  // 墙：每栋带 aFac＝[要不要画窗（有层数的才画；码头、平台、木屋不画）, 几层楼, 自己的随机数]
  const wallGeo = boxGeo.clone(), RF = rng(6204);
  // aFac.x：0＝不画窗、1＝画窗（原作主街一楼也是普通的门窗，没有店面）；真零件要用同一个（Float32 存过的）随机数
  HOUSE_FAC = new Float32Array(allHouses.flatMap((h) => [h.floors && !h.gone ? 1 : 0, h.floors || 1, RF()]));
  wallGeo.setAttribute('aFac', new THREE.InstancedBufferAttribute(HOUSE_FAC, 3));
  // aMsm：圣米歇尔山式的墙（0 照旧；1 石块 70%、2 木筋墙 22%、3 楼上石板挂瓦 8%）
  //   2026-12-20 从 55 / 25 / 20 改：第 3 种以前是整面深灰木瓦片，跟白石蓝瓦不搭、把城压暗 → 压到 8% 并改成蓝灰石板色（见 MSM_WALL_GLSL）
  window.__walls = () => { const c = (k) => { const o = {}; WID.info.forEach((p, i) => { if (!p.old && !allHouses[i].gone) o[p[k]] = (o[p[k]] || 0) + 1; }); return o; }, H = allHouses; let near = 0, same = 0; for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) { if (H[i].gone || H[j].gone || Math.abs(H[i].x - H[j].x) > 30 || Math.abs(H[i].z - H[j].z) > 30) continue; if (Math.hypot(H[i].x - H[j].x, H[i].z - H[j].z) - Math.hypot(H[i].w, H[i].d) / 2 - Math.hypot(H[j].w, H[j].d) / 2 > 1) continue; near++; if (WID.info[i].mat === WID.info[j].mat && WID.col[i] === WID.col[j]) same++; } return { mat: c('mat'), shut: c('shut'), door: c('door'), dst: c('dst'), lin: c('lin'), near, same }; };   // 检查用（_local/castle_check.cjs）
  WID = wallIds({ allHouses, MSM_HOUSES, fHash, HOUSE_FAC });   // 2026-12-24：每栋一张身份证（wall.js），相邻的一定不一样
  const HOUSE_MSM = WID.msm; wallGeo.setAttribute('aWid', new THREE.InstancedBufferAttribute(WID.A, 2));
  wallGeo.setAttribute('aMsm', new THREE.InstancedBufferAttribute(HOUSE_MSM, 1));
  window.__msm = () => {   // 检查用（_local/castle_check.cjs）：名单几栋、陡四坡顶几栋、主岛没换的几栋（只该剩亚丝娜家）、三种墙各几栋
    const left = lay.houses.filter((h) => !MSM_HOUSES.has(h)), types = [0, 0, 0, 0];
    for (const v of HOUSE_MSM) types[v]++;
    const lum = [], tint = [], t = new THREE.Color(); for (const p of ROOF_PL.plans) if (p) { t.set(p.tone); const L = 0.2126 * t.r + 0.7152 * t.g + 0.0722 * t.b; lum.push(L); tint.push((t.b - t.r) / Math.max(1e-6, L)); }   // 屋顶颜色的亮度、冷暖
    const pq = (v, k) => { const w = [...v].sort((x, y) => x - y); return w[Math.floor(k * (w.length - 1))]; };
    return { msm: MSM_HOUSES.size, mainLeft: left.length, mainLeftKinds: [...new Set(left.map((h) => h.kind))].join(','), types, roofs: lum.length, roofLum: [pq(lum, 0.1), pq(lum, 0.9)], roofTint: [pq(tint, 0.1), pq(tint, 0.9)] };
  };
  HOUSE_G0 = new Float32Array(allHouses.map((h) => houseFloors(h).g0));
  wallGeo.setAttribute('aG0', new THREE.InstancedBufferAttribute(HOUSE_G0, 1));
  HOUSE_GC = new Float32Array(allHouses.length * 4);   // 四个墙角的地面离一楼地板多高（跟 layout.js 一样的四个角：-x-z、+x-z、-x+z、+x+z）
  allHouses.forEach((h, i) => {
    if (!h.floors) return;
    const G = h.base + HOUSE_G0[i], c = Math.cos(h.yaw), sn = Math.sin(h.yaw);
    // 2026-12-21：墙角的地面高＝墙角那一点、沿两面墙各往里走三分之一处，三个里面最高的（墙中间鼓起来的土也算进去，窗才不会半截埋在土里）
    const gAtL = (a, b) => islandH(h.x + a * c - b * sn, h.z + a * sn + b * c);
    [[-h.w / 2, -h.d / 2], [h.w / 2, -h.d / 2], [-h.w / 2, h.d / 2], [h.w / 2, h.d / 2]].forEach(([a, b], k) => { HOUSE_GC[i * 4 + k] = Math.max(gAtL(a, b), gAtL(a / 3, b), gAtL(a, b / 3)) - G; });
  });
  wallGeo.setAttribute('aGC', new THREE.InstancedBufferAttribute(HOUSE_GC, 4));
  HOUSE_DM = new Float32Array(allHouses.length * 4); HOUSE_DR = new Float32Array(allHouses.length * 4 * DOOR_MAXB); const LOW_HI = new Float32Array(HOUSE_DR.length);   // LOW_HI＝每一间前面三点最高的地面（下面找太贴地的窗时先粗筛）
  HOUSE_DS = new Float32Array(allHouses.length * 4 * DOOR_MAXB).fill(0.06);
  {
    const surfY = (x, z) => { const ry = TERR.roadY(x, z); return ry !== null ? ry : islandH(x, z); };   // 看得到的地面（路面比底下的地高 0.35）
    const st = { doors: 0, houses: 0, fallback: 0, none: 0, steps: 0, sills: 0, moved: [], list: [] };
    const boxes = []; for (const h of allHouses) if (h.floors && !h.gone) for (let wi = 0; wi < 4; wi++) { const W = wi < 2 ? h.w : h.d, sg = wi === 0 || wi === 2 ? 1 : -1, n = sg * ((wi < 2 ? h.d : h.w) / 2 + 0.2), bays = Math.max(1, Math.floor((W - 1) / 2.7)), c = Math.cos(h.yaw), sn = Math.sin(h.yaw); for (let bi = 0; bi < Math.min(bays, DOOR_MAXB); bi++) { const u = -W / 2 + 0.5 + (bi + 0.5) * (W - 1) / bays, lx = wi < 2 ? u : n, lz = wi < 2 ? n : u; boxes.push([h.x + lx * c - lz * sn, h.z + lx * sn + lz * c]); } }
    const cover = doorCovers(boxes);
    allHouses.forEach((h, i) => {
      if (!h.floors || h.gone) return;
      const seed = HOUSE_FAC[i * 3 + 2], b0 = h.base + HOUSE_G0[i];
      const r = pickDoors(h, seed, b0, surfY, (x, z) => nearOtherHouse(x, z, i), (wi, bi) => doorBridge(i, wi, bi), (wi, uc) => cover(h, b0, wi, uc), (wi, bi, lo, hi) => {
          HOUSE_DR[(i * 4 + wi) * DOOR_MAXB + bi] = lo; LOW_HI[(i * 4 + wi) * DOOR_MAXB + bi] = hi;
        });
      for (const d of r.list) {
        const k = (i * 4 + d.wi) * DOOR_MAXB + d.bi; HOUSE_DM[i * 4 + d.wi] += 2 ** d.bi;
        if (d.br) { HOUSE_DR[k] = 0; st.bridges = (st.bridges || 0) + 1; st.list.push([...d.W2(d.uc, 0.4), b0, ...d.W2(d.uc, d.br + 4), 0]); continue; }
        if (d.cv > 0.03) { HOUSE_DS[k] = Math.min(0.42, Math.max(0.06, d.cv + 0.035)); st.sills++; }   // 门底被地面 / 石条盖住一点点：门槛石垫高，盖过它
        st.list.push([...d.W2(d.uc, 0.4), b0, ...d.W2(d.uc, 5), d.lo]); if (d.lo < -0.12) st.steps++;
      }
      st.houses++; st.doors += r.list.length; for (const d of r.stuck) st.moved.push([i, d.wi, d.bi, +d.cv.toFixed(2)]);
      if (r.how) st.fallback++; if (r.how > 1) st.relaxed = (st.relaxed || 0) + 1;   // 一扇门都没抽到的房子：挑一间门口最平、最靠路的开门
      if (!r.list.length) { st.none++; (st.noneAt || (st.noneAt = [])).push([Math.round(h.x), Math.round(h.z)]); }
    });
    cover.free();
    const DM2 = Float32Array.from(HOUSE_DM);   // 着色器读的那份：门 + 太贴地的窗、花箱（只看每一间最底下那扇，fT 跟着色器同一条式子）
    allHouses.forEach((h, i) => {
      if (!h.floors || h.gone) return;
      const seed = HOUSE_FAC[i * 3 + 2], { g0, FH } = houseFloors(h), b0 = h.base + g0, c = Math.cos(h.yaw), sn = Math.sin(h.yaw);
      for (let wi = 0; wi < 4; wi++) {
        const W = wi < 2 ? h.w : h.d, half = wi < 2 ? h.d / 2 : h.w / 2, bays = Math.max(1, Math.floor((W - 1) / 2.7)), bw = (W - 1) / bays; if (bays > LOW_BIT) continue;
        for (let bi = 0; bi < bays; bi++) {
          const fT = Math.ceil((bayGB(i, wi, bi, W, bw) + 0.2 - FH * 0.3) / FH), ki = (i * 4 + wi) * DOOR_MAXB + bi, near = Math.max(LOW_HI[ki], bi > 0 ? LOW_HI[ki - 1] : -99, bi < bays - 1 ? LOW_HI[ki + 1] : -99);
          if (fT >= h.floors || near < fT * FH - 1.1 || (fT === 0 && doorIs(i, wi, bi))) continue;
          if (near < fT * FH + FH * 0.3 - 0.9 && !(fT !== 0 && (fHash(bi, fT, seed, 0) <= FBOX_P || fHash(bi, fT, seed, 5) <= 0.12))) continue;   // 这一间和左右两间前面都低很多：不用细量（开网页省时间）
          const uc = -W / 2 + 0.5 + (bi + 0.5) * bw;
          const top = (hw, ns) => { let g = -1e9; for (let k = -2; k <= 2; k++) for (const n of ns) { const u = uc + (hw * k) / 2, lx = wi < 2 ? u : wi === 2 ? half + n : -(half + n), lz = wi >= 2 ? u : wi === 0 ? half + n : -(half + n); g = Math.max(g, islandHFaded(h.x + lx * c - lz * sn, h.z + lx * sn + lz * c)); } return g - b0; };
          const bad = (fl) => { const balc = fl !== 0 && fHash(bi, fl, seed, 5) <= 0.12, v = fl * FH + (balc ? 0.08 : FH * 0.3); if (top(balc ? 0.95 : 0.72, balc ? [0.06, 0.42, 0.8] : [0.05, 0.2, 0.4]) > v - 0.16) return 3; return fl !== 0 && !balc && fHash(bi, fl, seed, 0) <= FBOX_P && top(0.56, [0.06, 0.33]) > v - 0.2 - 0.68 * (0.92 + 0.3 * fHash(bi, fl, seed, 22)) ? 1 : 0; };
          const s = bad(fT), two = s === 3 && fT + 1 < h.floors && !(fT + 1 === 0 && doorIs(i, wi, bi)) && bad(fT + 1) === 3;   // two：贴着山崖的，上面那层也埋着（两个位都是 1）
          if (s) { LOW_WIN.set(lowKey(i, wi, bi, fT), s); if (two) LOW_WIN.set(lowKey(i, wi, bi, fT + 1), 3); DM2[i * 4 + wi] += (s === 3 ? 2 ** (bi + LOW_BIT) : 0) + (s === 1 || two ? 2 ** (bi + 2 * LOW_BIT) : 0); }
        }
      }
    });
    wallGeo.setAttribute('aDM', new THREE.InstancedBufferAttribute(DM2, 4));
    window.__doorStats = () => ({ doors: st.doors, houses: st.houses, fallback: st.fallback, relaxed: st.relaxed || 0, none: st.none, noneAt: st.noneAt || [], steps: st.steps, sills: st.sills, moved: st.moved });
    for (const d of st.list) DOOR_PTS.push([d[0], d[1]]);
    window.__doorList = () => st.list;   // 检查用（_local/door_shots.cjs）：每扇门 [门口 x, z, 地板高, 机位 x, z, 门口地面比地板低多少]
  }
  const walls = new THREE.InstancedMesh(wallGeo, TK.apply(facadeMaterial(), { set: 'face', T: 2.2, amp: 0.5, hue: 0.1, bump: 0.5, near: 0.06, mask: 'fTk' }), allHouses.length);
  const nMsm = hips.filter((h) => MSM_HOUSES.has(h)).length, roofs = new THREE.InstancedMesh(hipGeo(), roofMaterial(1), hips.length - nMsm);   // 只剩亚丝娜家、小木屋是旧的四坡顶
  const slabs = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), flats.length);
  allHouses.forEach((h, i) => {
    q.setFromEuler(e.set(0, -h.yaw, 0)); p.set(h.x, h.base, h.z); if (h.gone) s.set(0, 0, 0); else s.set(h.w, h.top - h.base, h.d);   // 占位的：缩成 0 不画
    walls.setMatrixAt(i, m.compose(p, q, s)); labInst(h.v, walls, i, m); walls.setColorAt(i, cc.set(MSM_HOUSES.has(h) ? WID.col[i] : WALL_TONES[h.wallTone]).offsetHSL(0, 0, (R() - 0.5) * 0.04));
  });
  const hiOf = new Map(allHouses.map((h, i) => [h, i]));
  const roofCol = [], cw = new THREE.Color();   // 每栋尖顶房子的屋顶颜色（照 hips 的顺序；R() 一栋抽一次，跟以前一样，后面用 R() 的东西不会变）
  let iN = 0;
  hips.forEach((h) => {
    q.setFromEuler(e.set(0, -h.yaw, 0)); p.set(h.x, h.top, h.z); s.set(h.w + 0.6, roofH(h), h.d + 0.6);
    const msm = MSM_HOUSES.has(h);
    const lt = (R() - 0.5) * 0.06; if (msm) cc.set(ROOF_PL.of(hiOf.get(h)).tone); else cc.set(ROOF_TONES[h.roofTone]).offsetHSL(0, 0, lt);   // R() 照样抽一次（后面用 R() 的东西不会变）
    roofCol.push(cc.r, cc.g, cc.b);
    if (!msm) { roofs.setMatrixAt(iN, m.compose(p, q, s)); roofs.setColorAt(iN++, cc); }
  });
  flats.forEach((h, i) => {
    q.setFromEuler(e.set(0, -h.yaw, 0)); p.set(h.x, h.top, h.z); s.set(h.w + 0.3, 0.8, h.d + 0.3);
    const col = cc.set(ROOF_TONES[h.roofTone]).offsetHSL(0, 0, (R() - 0.5) * 0.04);   // R() 照样抽（后面用 R() 的东西不会变）
    if (MSM_HOUSES.has(h)) {   // 主岛的由 roof.js 盖：平顶那块缩成 0 不画
      slabs.setMatrixAt(i, m.compose(p, q, s.set(0, 0, 0))); slabs.setColorAt(i, col);
      cc.set(ROOF_PL.of(hiOf.get(h)).tone); HOUSE_ROOF[hiOf.get(h)] = [cc.r, cc.g, cc.b];
      return;
    }
    if (h.gone) s.set(0, 0, 0); slabs.setMatrixAt(i, m.compose(p, q, s)); labInst(h.v, slabs, i, m); slabs.setColorAt(i, col);
  });
  slabs.visible = flats.some((h) => !MSM_HOUSES.has(h) && !h.gone);
  for (const im of [walls, roofs, slabs]) { im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }
  DEPTH1.add(walls);
  HOUSE_COL = walls.instanceColor.array;   // 每栋墙的颜色（线性色），真零件照它配色
  // 尖顶房子的屋顶颜色（老虎窗的小屋顶照它配色）：HOUSE_ROOF[房子序号] = [r, g, b]
  hips.forEach((h, i) => { HOUSE_ROOF[hiOf.get(h)] = roofCol.slice(i * 3, i * 3 + 3); });
  // 烟囱：主岛的在 roof.js；这里只剩亚丝娜家（RC 照以前的次序抽，她家的烟囱不会动）
  const RC = rng(6203), chims = [];
  for (const h of hips) {
    if (!h.floors || RC() > 0.6) continue;
    const ox = (RC() - 0.5) * 0.5 * h.w, oz = (RC() - 0.5) * 0.5 * h.d, c = Math.cos(h.yaw), sn = Math.sin(h.yaw);
    if (!MSM_HOUSES.has(h)) chims.push([h.x + ox * c - oz * sn, h.top - 0.5, h.z + ox * sn + oz * c, roofH(h) * 0.8 + 1.4, h.yaw, 0.9, 0.9]);
  }
  // 2026-12-20 烟囱改白石 + 深色帽（以前整根灰褐 #8E7E6C）：帽、帽下面凸出来的一道石条和它的影子、一排排石缝、顶上熏黑的烟痕都画在着色器里
  //   （不另外加一个盒子：全城两千多根烟囱，三角面已经贴着上限）
  const chimMat = new THREE.MeshStandardMaterial({ color: '#D8D1C4', roughness: 0.9 });
  chimMat.onBeforeCompile = (sh) => {
    sh.uniforms.uWN = WALL_NOISE_U;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vCh;')
      .replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        // vCh＝(沿这一面横着几米, 离底几米, 整根多高, 这个面是不是朝上)
        'vec3 cSc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));',
        'vCh = vec4(abs(normal.x) > 0.5 ? position.z * cSc.z : position.x * cSc.x, position.y * cSc.y, cSc.y, step(0.5, normal.y));',
      ].join('\n'));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vCh;\nuniform sampler2D uWN;')
      .replace('#include <color_fragment>', [
        '#include <color_fragment>',
        '{',
        '  float dTop = vCh.z - vCh.y, pc = fwidth(vCh.y) + 1e-4, kc = 1.0 - smoothstep(0.08, 0.3, pc);',   // 离顶多远；离远了细线淡掉
        '  vec4 cn = texture2D(uWN, vCh.xy * 0.53 + vCh.z * 0.37);',
        '  vec3 st = diffuseColor.rgb * (0.9 + 0.2 * cn.b);',
        '  float rw = fract(vCh.y / 0.3), seam = 1.0 - smoothstep(0.04, 0.04 + pc / 0.3 * 1.5, min(rw, 1.0 - rw));',
        '  st *= 1.0 - 0.2 * seam * kc;',                                            // 一排排石缝（浅灰，不是黑线）
        '  st *= 1.0 - 0.34 * (1.0 - smoothstep(0.3, 1.5, dTop)) * (0.55 + 0.9 * cn.a);',   // 顶上一截熏黑
        '  st *= 1.0 + 0.1 * step(0.2, dTop) * step(dTop, 0.34) - 0.3 * step(0.34, dTop) * (1.0 - smoothstep(0.34, 0.5, dTop));',   // 帽下的石条、石条下面的影子
        '  diffuseColor.rgb = mix(st, vec3(0.045, 0.052, 0.066), max(step(dTop, 0.2), vCh.w));',   // 深色的帽（约 #3A3F48）
        '}',
      ].join('\n'));
  };
  const chim = new THREE.InstancedMesh(boxGeo, chimMat, chims.length);
  chims.forEach(([x, y, z, hh, yaw, sx, sz], i) => { q.setFromEuler(e.set(0, -yaw, 0)); p.set(x, y, z); s.set(sx, hh, sz); chim.setMatrixAt(i, m.compose(p, q, s)); });
  chim.castShadow = true; chim.computeBoundingSphere(); if (chims.length) scene.add(chim);
  HOUSE_CHIMS = chims;
  // 山墙跟墙同一种料、同一个颜色：石头照墙色、木筋墙白灰、石板挂瓦蓝灰（跟 MSM_WALL_GLSL 一样）
  ROOFS = buildRoofs({ PL: ROOF_PL, half: HALF, U: { uWN: WALL_NOISE_U, uDayK: facadeU.uDayK, uSkyC: facadeU.uSkyC, uLit: facadeU.uLit, uLitC: facadeU.uLitC, uPK: PARTS_U.uPK },
    wallOf: (i) => WID.gable(i, HOUSE_COL) });   // 山墙跟墙同一种料、同一个颜色（wall.js）
  scene.add(ROOFS.mesh); { const A = ROOFS.mesh.geometry.attributes, k = A.aK.array, c = A.aC.array; DEPTH1.add(ROOFS.mesh, { minArea: 0.45, keep: (i) => c[i * 4 + 3] === 0 && k[i * 4] !== 12 && k[i * 4] !== 19 }); }
}

EARLY(); await BOOT.step('正在裝門窗和陽台…', 0.25);
// ---------- 房子的真零件（2026-12-19 第 2 段「整城做细」：用户选 B＝整座城都要像第 41 层那么细，「你想办法」让浏览器跑得动）----------
// 全城一千八百多栋都搭模型的话约 30 万个零件，手机一定卡 → 只在镜头附近搭：近处搭窗框、窗台、百叶、花箱、门、阳台，中等距离搭屋檐、屋脊、烟囱帽，
//   再远只搭线脚、檐口，更远照旧是画的（facadeMaterial）。位置跟墙上画的窗一一对上（同一套开间排法、同一个随机数 fHash）。
// 2026-12-20 白天近看重做时整段搬到 parts.js（做法、每种零件的说明都在那边）；这里只留它要用的资料。
const PARTS_SKIP = new Map();   // 第 9 段：哪栋哪面墙（hi*4+wi）→ [[沿墙 u 从, 到, 第几层], …] 这几格不搭真零件（亚丝娜家的门、外窗；HOME 填）
const AWN_BAYS = new Set();   // 挂了条纹遮阳棚的那几间（房子*64 + 墙*16 + 第几间；dress.js 填）：不搭小雨棚、上面不做凸窗
const PARTS = buildParts({ TK, WID, scene, AWN_BAYS, allHouses, houseFloors, roofH, MSM_HOUSES, ROOF_PL, HOUSE_FAC, HOUSE_COL, HOUSE_GC, doorIs, doorDrop, doorSill, doorBridge, roadInfo: TERR.roadInfo, nearOther: nearOtherHouse, gnd: islandH, gndV: islandHFaded, lowWin, HOUSE_ROOF, chims: HOUSE_CHIMS, fHash, SHUTTER_HEX, FLOWER_HEX, SHUT_P, FBOX_P,
  PARTS_U, PARTS_SKIP, NIGHT, LAMP_WARM, SHADOW, addNightGround, NG_SIDE, facadeU, WALL_NOISE_U });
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
//   · 2026-12-24 换成 people.js：男女老少 9 种衣服、10 种头，全部人一起 1 次绘制 + 脚下影子 1 次；镜头外的不画；踩地的脚不滑
//   · 白天人多、黄昏七成、夜里三成多（原作夜里主街只有几个人）；夜里也读夜灯光照图（跟真零件一样），不然人在路灯下是黑影
//   · ?nopeople=1：不放行人（对照、检查用）
await PPL_READY;   // 行人的形状档（一开网页就先在背景拿了，通常早就好了）
const PEOPLE = (() => {
  const R_DRAW = 120, CAP = 700;
  const LANE = { avenue: 6, street: 0.5, lakeside: 1.5 }, GAP = { avenue: 9, street: 22, lakeside: 25 };   // 车道最远离中线多远、平均几米一个人
  const SHOW = { day: 1, dusk: 0.7, night: 0.35 };
  const off = !!params.get('nopeople');
  const RP = rng(6401), pick = (a) => a[Math.floor(RP() * a.length)], RA = rng(6402);
  // 2026-12-20 衣服颜色（以前 9 种全是暗色，白天在白石街上像一个个黑影）：加白、蓝、酒红、金、灰蓝，暗褐去掉一半；数量照旧是 9 / 5 种
  //   （挑颜色用的随机数个数不变，每个人站在哪、往哪走照旧）
  const TOPS = ['#E4DFD4', '#2F5E93', '#8E2F2B', '#D2AB4C', '#6E86B0', '#3E6A45', '#2F4466', '#C9B98F', '#7A3B2E'].map((x) => new THREE.Color(x));
  const BOTS = ['#3A3028', '#2E2E36', '#8A8270', '#5C5A52', '#2B3A4A'].map((x) => new THREE.Color(x));
  const HAIRS = ['#2A1E16', '#4A3020', '#7A5530', '#C9A560', '#1A1A1A', '#8A3A20'].map((x) => new THREE.Color(x));
  const ACCS = ['#2B4F96', '#7A2A2E', '#3A3F4A', '#E0DACC', '#4A6A4A', '#8A6A3E', '#C9A14A'].map((x) => new THREE.Color(x));   // 帽子、披风的颜色
  // 近看版 → 中 → 远 几米换（两版用点阵淡接）；FAR_IN：102 米以内完全显出来，到 R_DRAW 完全看不到；TURN：转身一秒几弧度；FINE_MAX：近看版同时最多几个（多的用中的）
  const PHONE = FX_LEVEL < 2, FD = PHONE ? [8, 12] : [13, 18.5], MD = PHONE ? [22, 28] : [32, 40], SHD = PHONE ? [13, 18] : [30, 42], FAR_IN = 102, TURN = 3.2, FINE_MAX = PHONE ? 5 : 14;
  const sunV = new THREE.Vector3(), PB = buildPeople({ half: HALF, night: addNightGround, sunDir: () => sunV.copy(sun.position).sub(sun.target.position) });
  scene.add(PB.mesh, PB.shadow);   // 都在第 1 层：倒影里不画（第 7 段）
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
      yL[k] = TERR.topY(P[k][0] + tz * half * 0.97, P[k][1] - tx * half * 0.97);
      yR[k] = TERR.topY(P[k][0] - tz * half * 0.97, P[k][1] + tx * half * 0.97);
      cum[k] = k ? cum[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]) : 0;
    }
    if (cum[n - 1] > 6) roads.push({ kind: rd.kind, P, n, half, nx, nz, yL, yR, cum, len: cum[n - 1] });
  }
  const people = [], still = [];   // still：站着不动的人（转移门广场、码头；下面 stand 加）
  // 照 people.js 的配色和体型穿衣服；sc＝身高倍数、go＝现在走多快（0 站着 ~ 1 正常走）
  function dress(p, n, o = {}) { const sc = p.sc; Object.assign(p, outfit(p.type, rng(64030 + n * 37), { hat: p.opt % 2 === 1, cloak: p.opt > 1, ...o })); p.hs *= sc; p.sc = p.hs * p.kh; p.v *= p.pace; p.ph /= 6.283; p.go = 1; p.oo = p.pu = 0; return p; }
  function stand(x, y, z, yaw, type, opt, top, bot) { const st = STILL[still.length] || {}, q = still[still.length - 1]; type = st.type ?? type; if (st.w) opt = 0; if (st.by && q) { const [f, l, t] = st.by, c = Math.cos(q.ys), s = Math.sin(q.ys); x = q.x + s * f + c * l; z = q.z + c * f - s * l; y = q.y; yaw = q.ys + t; } still.push(dress({ type, opt, x, y, z, ys: yaw, v: 1, sc: 0.97 + 0.05 * (still.length % 3) / 2, ph: 0 }, 900 + still.length, st.w ? st : { top, bot })); }
  for (const rd of roads) {
    const cnt = Math.max(1, Math.round(rd.len / GAP[rd.kind])), lane = Math.min(LANE[rd.kind], rd.half - 0.4);
    for (let i = 0; i < cnt; i++) {
      people.push({
        rd, s: 1 + RP() * (rd.len - 2), k: 0, dir: RP() < 0.5 ? 1 : -1, v: 1.0 + RP() * 0.5, o: (RP() * 2 - 1) * lane,
        ph: RP() * 6.283, show: RP(), type: RP() < 0.3 ? 1 : 0, sc: 0.92 + RP() * 0.16, top: pick(TOPS), bot: pick(RP() < 0.5 ? BOTS : TOPS), hair: pick(HAIRS),
        x: 0, y: 0, z: 0, yaw: 0,
        // 帽子、披风（另一个种子：上面那串随机数的个数不能变）：两成多戴帽子、一成半披披风
        acc: ACCS[Math.floor(RA() * ACCS.length)], opt: (RA() < 0.24 ? 1 : 0) + (RA() < 0.16 ? 2 : 0),
      });
      dress(people[people.length - 1], people.length);
    }
  }
  const stats = { total: people.length, drawn: 0, maxD: 0 }; let shown = 0;   // shown＝这一帧画了几个人（两版叠着淡的算一个）
  const draw = [], ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  let last = performance.now(), frame = 0;
  function place(p) {   // 算这个人现在站在哪、面朝哪（路面带子上插值）
    const rd = p.rd, k = p.k, po0 = p.o + p.oo, po = rd.ob ? dodge(rd, p.s, po0) : po0, f = Math.min(1, Math.max(0, (p.s - rd.cum[k]) / (rd.cum[k + 1] - rd.cum[k] || 1))), P = rd.P;
    const ax = P[k][0] + po * rd.nx[k], az = P[k][1] + po * rd.nz[k], bx = P[k + 1][0] + po * rd.nx[k + 1], bz = P[k + 1][1] + po * rd.nz[k + 1];
    const u = (po / rd.half + 1) / 2;
    p.x = ax + (bx - ax) * f; p.z = az + (bz - az) * f;
    p.y = (rd.yL[k] + (rd.yR[k] - rd.yL[k]) * u) * (1 - f) + (rd.yL[k + 1] + (rd.yR[k + 1] - rd.yL[k + 1]) * u) * f;
    p.yaw = Math.atan2((bx - ax) * p.dir, (bz - az) * p.dir);
    if (rd.ob) { const dp = (dodge(rd, p.s + 0.3 * p.dir, po0) - po) / 0.3; if (dp) { const L = Math.hypot(bx - ax, bz - az) || 1; p.yaw = Math.atan2(((bx - ax) / L) * p.dir + rd.nx[k] * dp, ((bz - az) / L) * p.dir + rd.nz[k] * dp); } }   // 绕过去的时候身体也跟着转
  }
  function update(cam) {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    const frac = off ? -1 : SHOW[state.time] ?? 1, R2 = R_DRAW * R_DRAW, T = (now / 1000) % 3600; draw.length = 0;
    stats.maxD = 0; frame++;
    for (const p of people) {
      const rd = p.rd, sp = p.v * p.go;
      p.s += p.dir * sp * dt;
      if (p.s > rd.len - 0.5) { p.s = rd.len - 0.5; p.dir = -1; } else if (p.s < 0.5) { p.s = 0.5; p.dir = 1; }
      while (p.k < rd.n - 2 && rd.cum[p.k + 1] < p.s) p.k++;
      while (p.k > 0 && rd.cum[p.k] > p.s) p.k--;
      p.ph = (p.ph + (sp * dt) / strideOf(p)) % 1;   // 走多远、步子就走到哪：踩在地上的脚不会滑
      if (p.show >= frac) continue;
      place(p);
      const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > R2 || draw.length > 130) { p.go = 1; continue; }
      p.y = TERR.topY(p.x, p.z); p.frame = frame; shown++;   // 真的要画的才照地面算准（路边内插在斜着切过坡的路上会差到 1 m，2026-12-19 城改缓坡后 people_check 抓到）
      p.d = Math.sqrt(d2); stats.maxD = Math.max(stats.maxD, p.d);
      // 走到路尽头：先慢下来、站着转过身、再起步（以前一边倒着滑一边转）
      const seen = p.lastF === frame - 1; p.lastF = frame; let dy2 = p.yaw - (seen ? p.ys : p.yaw); dy2 -= Math.round(dy2 / (2 * Math.PI)) * 2 * Math.PI; p.ys = (seen ? p.ys : p.yaw) + Math.max(-TURN * dt, Math.min(TURN * dt, dy2));
      const left = p.dir > 0 ? rd.len - 0.5 - p.s : p.s - 0.5, want = Math.abs(dy2) > 0.6 ? 0 : left < 0.7 ? 0.35 : 1; p.go = seen ? p.go + Math.max(-2.6 * dt, Math.min(1.8 * dt, want - p.go)) : 1;
      p.wk = Math.min(1, p.go * 1.25 * Math.min(1, p.v * 2)); draw.push(p);
    }
    // 两个人快撞上了就各让一步（以前会直接穿过去）；让开的距离不超过自己这条路能走的宽度
    for (let i = 0; i < draw.length; i++) { const a = draw[i]; if (a.d > 45) continue; for (let j = i + 1; j < draw.length; j++) { const b = draw[j]; if (b.rd !== a.rd || b.d > 60) continue; const ds = Math.abs(a.s - b.s); if (ds > 3) continue; const df = a.o + a.oo - b.o - b.oo, need = 0.85 * (1 - ss(1.3, 3, ds)); if (Math.abs(df) < need) { const h = ((df > 0 || (df === 0 && i < j) ? 1 : -1) * (need - Math.abs(df))) / 2; a.pu += h; b.pu -= h; } } }
    // 让开镜头：站在路上的时候，走过来的人先往旁边走一步（一秒最多横着走 0.6 米）；选好哪一边就不换
    for (const p of draw) {
      if (p.d > 6 || Math.abs(cam.y - p.y - 1.5) > 1.2) { p.av = 0; continue; } const rd = p.rd, nx = rd.nx[p.k], nz = rd.nz[p.k], dx = cam.x - p.x, dz = cam.z - p.z, lat = dx * nx + dz * nz, al = Math.abs(dx * nz - dz * nx); if (al > 4.5 || Math.abs(lat) > 1.3) { if (al > 4.5) p.av = 0; continue; }
      const W = Math.max(0.3, rd.half - 0.45), v = p.o + p.oo, a = v + lat + 1.3, b = v + lat - 1.3, okA = a <= W, okB = b >= -W; if (!p.av) p.av = okA && (!okB || lat <= 0) ? 1 : okB ? -1 : W - (v + lat) > v + lat + W ? 1 : -1;
      const to = Math.max(-W, Math.min(W, p.av > 0 ? a : b)) - v; p.pu += Math.max(-0.2, Math.min(0.2, to)); if (!p.pu) p.pu = 1e-6;
    }
    for (const p of draw) { const W = p.av ? Math.max(0.3, p.rd.half - 0.45) : Math.max(Math.min(LANE[p.rd.kind], p.rd.half - 0.4), Math.abs(p.o + p.oo)), v = p.oo + p.pu * Math.min(1, dt * 3) - (p.pu ? 0 : p.oo * Math.min(1, dt * 0.35)); p.oo = Math.max(-W - p.o, Math.min(W - p.o, v)); p.pu = 0; }
    for (const p of still) { p.d = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z); if (p.d < 280) { p.wk = 0; draw.push(p); } }
    draw.sort((a, b) => a.d - b.d); PB.begin(); PB.shade(state.time === 'day' ? 0.66 : state.time === 'dusk' ? 0.5 : 0.16);
    for (const p of draw) {
      const nq = Math.hypot(p.x - cam.x, Math.max(0, Math.abs(cam.y - p.y - 0.9) - 0.9), p.z - cam.z), nT = nq < (p.nT === 0 ? 1.15 : 0.95) ? 0 : 1, near = p.nF === frame - 1 ? p.nK + Math.max(-4 * dt, Math.min(4 * dt, nT - p.nK)) : nT, far = p.rd ? 1 - ss(FAR_IN, R_DRAW - 1, p.d) : 1 - ss(240, 278, p.d);   // 贴到脸上就淡掉（2026-12-23：以前后脑勺会塞满整个画面）
      p.nT = nT; p.nK = near; p.nF = frame; const c2 = Math.min(near, far), c1 = Math.min(c2, 1 - ss(MD[0], MD[1], p.d)), c0 = PB.fine < FINE_MAX ? Math.min(c1, 1 - ss(FD[0], FD[1], p.d)) : 0, sh = c2 * (1 - ss(SHD[0], SHD[1], p.d));
      const gx = sh > 0.01 && p.rd ? (TERR.topY(p.x + 0.7, p.z) - TERR.topY(p.x - 0.7, p.z)) / 1.4 : 0, gz = sh > 0.01 && p.rd ? (TERR.topY(p.x, p.z + 0.7) - TERR.topY(p.x, p.z - 0.7)) / 1.4 : 0;
      PB.put(p, p.x, p.y, p.z, p.ys, p.ph, p.wk, T, c0, c1, c2, gx, gz, sh);
    }
    PB.end(); stats.drawn = shown; shown = 0; stats.fine = PB.fine;
  }
  // 检查用（_local/people_check.cjs）：上一帧真的画出来的人站在哪（直接拿 update 算好的位置）
  const sample = () => people.filter((p) => !off && p.frame === frame)
    .map((p) => ({ i: people.indexOf(p), x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3), kind: p.rd.kind, o: +p.o.toFixed(2), half: p.rd.half }));
  return { R_DRAW, stats, update, sample, people, stand, still, probe: PB, block: (L) => { for (const rd of roads) rd.ob = roadBlocks(rd, L); } };
})();
window.__peopleProbe = () => ({ ...PEOPLE.stats, rDraw: PEOPLE.R_DRAW });
window.__peopleSample = PEOPLE.sample; window.__peopleAll = () => PEOPLE.people; window.__peopleStill = Object.assign(() => PEOPLE.still, { PB: PEOPLE.probe });   // 检查用（_local/house41/person.cjs 拍近照）

EARLY(); await BOOT.step('正在種樹…', 0.5);
// ---------- 树 ----------
let treeCount = 0, TREE_SWAP = null, TREES = null, PITS = null; const TREE_WALLS = treeWalls(TERR.wl);   // 树旁边的墙：叶子别穿过去
{
  // 树根、树干别从墙里穿出来（2026-12-23 整座城检查：精细版的树根伸出去 0.29 倍树冠，种在挡土墙、矮墙边上的就从墙面冒出一截；有的树干贴在房子外墙上）：
  //   离墙、离房子太近的往旁边空的地方挪一点（同一层地），挪不开就缩小，再不行就不种（占位）。号码不动，别的树样子照旧
  {
    const S = [...TERR.parSegs], CS = 6, cell = new Map(), ck = (i, j) => i * 8192 + j; for (const L of TERR.wallLines) for (let k = 1; k < L.length; k++) S.push([L[k - 1][0], L[k - 1][1], L[k][0], L[k][1]]);
    S.forEach((s, i) => { const n = Math.max(1, Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / 3)); for (let k = 0; k <= n; k++) { const q = ck(Math.floor((s[0] + ((s[2] - s[0]) * k) / n) / CS), Math.floor((s[1] + ((s[3] - s[1]) * k) / n) / CS)); let l = cell.get(q); if (!l) cell.set(q, (l = new Set())); l.add(i); } });
    const wallD = (x, z) => { let d = 9; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const i of cell.get(ck(Math.floor(x / CS) + u, Math.floor(z / CS) + v)) || []) { const s = S[i], ex = s[2] - s[0], ez = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * ex + (z - s[1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(x - s[0] - ex * t, z - s[1] - ez * t)); } return d; };
    // 湖边城墙（厚 3.2 米）、湖边的塔（塔脚往外张 1 米）：以前有树长在塔肚子里，只露出一团叶子
    const rampD = (x, z) => { let d = 9; for (const { a, b } of lay.wall) { if (Math.abs(a[0] - x) > 24 || Math.abs(a[1] - z) > 24) continue; const ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) - 1.6); } for (const t of lay.towers) d = Math.min(d, Math.hypot(t.x - x, t.z - z) - t.r - 1); return Math.min(d, gateD(x, z)); };
    const doorCell = new Map(); for (const d of DOOR_PTS) { const q = ck(Math.floor(d[0] / 8), Math.floor(d[1] / 8)); let l = doorCell.get(q); if (!l) doorCell.set(q, (l = [])); l.push(d); }
    const doorD = (x, z) => { let d = 99; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const p of doorCell.get(ck(Math.floor(x / 8) + u, Math.floor(z / 8) + v)) || []) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d; };
    // 树冠（圆树 1.25 倍宽、0.7～2.1 倍高）碰到比树脚高的路面
    const thruRoad = (x, z, s, con) => { if (con || wallD(x, z) > 1.5 * s) return false; const y = islandH(x, z); for (let a = 0; a < 12; a++) for (const f of [0.55, 0.95, 1.2, 1.42]) { const r = TERR.roadInfo(x + Math.cos(a * 0.5236) * f * s, z + Math.sin(a * 0.5236) * f * s); if (r && r.edge < 0.1 && r.y - y > 0.45 * s && r.y - y < (1.45 + 0.75 * Math.sqrt(Math.max(0, 1 - (f / 1.5) ** 2))) * s) return true; } return false; };
    const bad = (x, z, s, con) => doorD(x, z) < (con ? 1.1 * s + 0.3 : 0.3 * s + 0.9) || thruRoad(x, z, s, con) || wallD(x, z) < 0.29 * s + 0.5 || TERR.houseDist(x, z) < 0.2 * s + 0.55 || rampD(x, z) < Math.max(0.29 * s + 0.35, (con ? 1.25 : 1.45) * s - 3.0); let nM = 0, nS = 0, nG = 0;
    for (const t of lay.trees) {
      if (t.gone || Math.abs(t.x) > 760 || !bad(t.x, t.z, t.s, t.type === 'conifer')) continue; const y = islandH(t.x, t.z); let hit = null;
      for (const k of [1, 0.85, 0.7]) { for (let r = k < 1 ? 0 : 0.4; r <= (rampD(t.x, t.z) < 6 || doorD(t.x, t.z) < 6 || thruRoad(t.x, t.z, t.s, t.type === 'conifer') ? 8 : 3.6) && !hit; r += 0.4) for (let a = 0; a < 16; a++) { const x = t.x + Math.cos(a * 0.3927) * r, z = t.z + Math.sin(a * 0.3927) * r, R = TERR.roadInfo(x, z); if (bad(x, z, t.s * k, t.type === 'conifer') || (R && R.edge < 0.8) || Math.abs(islandH(x, z) - y) > 0.5 + 0.9 * r) continue; hit = [x, z, t.s * k, k]; break; } if (hit) break; }
      if (hit) { t.x = hit[0]; t.z = hit[1]; t.s = hit[2]; if (hit[3] < 1) nS++; else nM++; } else { t.gone = true; nG++; }
    }
    let cM = 0, cS = 0, cK = 0;
    for (const t of lay.trees) {
      const con = t.type === 'conifer', need = (s) => (con ? 0.62 : 0.95) * s - 0.25; if (t.gone || Math.abs(t.x) > 760) continue; const d0 = TERR.houseDist(t.x, t.z); if (d0 >= need(t.s)) continue; const y = islandH(t.x, t.z); let hit = null;
      for (const k of [1, 0.88, 0.76, 0.66]) { for (let r = 0; r <= 3.6 && !hit; r += 0.45) for (let a = 0; a < (r ? 16 : 1); a++) { const x = t.x + Math.cos(a * 0.3927) * r, z = t.z + Math.sin(a * 0.3927) * r, R = TERR.roadInfo(x, z); if (TERR.houseDist(x, z) < need(t.s * k) || bad(x, z, t.s * k, con) || (r && ((R && R.edge < 0.8) || Math.abs(islandH(x, z) - y) > 0.5 + 0.9 * r || lay.trees.some((o) => o !== t && !o.gone && Math.hypot(o.x - x, o.z - z) < 0.55 * (o.s + t.s * k))))) continue; hit = [x, z, t.s * k, k]; break; } if (hit) break; }
      if (hit) { if (hit[3] < 1) cS++; else cM++; t.x = hit[0]; t.z = hit[1]; t.s = hit[2]; } else { cK++; const k = Math.max(0.66, Math.min(1, (d0 + 0.25) / (con ? 0.62 : 0.95) / t.s)); if (!bad(t.x, t.z, t.s * k, con)) t.s *= k; }
    }
    window.__treeNudge = { moved: nM, shrunk: nS, gone: nG, crown: [cM, cS, cK] };   // 检查用；crown＝树冠：挪开几棵、缩小几棵、只能将就几棵
  }
  // 树脚下真正画出来的地有多高（2026-12-23：以前照算式的高度摆，陡坡上网格比算式低、最多差两米多，树根和树干底露在半空）：只登记树脚那几格的三角面，一次走完
  //   迷宫区有 low / high 两套地叠在同一个位置：每一套各查各的（混在一起只认最高的那片，另一套的树会浮到半空）
  const landFor = (V) => {
    let id = new Int16Array(2048 * 2048); const S = 4, O = 1024, M = 2048, at = new Map(), C = [null], key = (x, z) => (Math.floor(x / S) + O) * M + Math.floor(z / S) + O;
    for (const L of [V ? [] : lay.trees, ...islets.filter((i) => (i.v || '') === V).flatMap((i) => [i.trees, i.bush])]) for (const t of L) if (!t.gone) for (let a = -1; a < 8; a++) { const r = a < 0 ? 0 : 0.27 * t.s, k = key(t.x + Math.cos(a * 0.7854) * r, t.z + Math.sin(a * 0.7854) * r); if (!id[k]) { id[k] = C.length; at.set(k, C.length); C.push([]); } }
    const put = (P, I) => { for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = P[a], bx = P[b], cx = P[c], az = P[a + 2], bz = P[b + 2], cz = P[c + 2], x1 = Math.floor(Math.max(ax, bx, cx) / S) + O, z0 = Math.floor(Math.min(az, bz, cz) / S) + O, z1 = Math.floor(Math.max(az, bz, cz) / S) + O; for (let i = Math.floor(Math.min(ax, bx, cx) / S) + O; i <= x1; i++) for (let j = z0; j <= z1; j++) { const n = id[i * M + j]; if (n) C[n].push(ax, P[a + 1], az, bx, P[b + 1], bz, cx, P[c + 1], cz); } } };
    if (!V) put(ISLAND.pos, ISLAND.idx); for (const i of islets) if ((i.v || '') === V) put(i.land.geometry.attributes.position.array, i.land.geometry.index.array);
    id = null; const f = (x, z) => { let y = null; const T = C[at.get(key(x, z)) || 0] || []; for (let o = 0; o < T.length; o += 9) { const bx = T[o + 3] - T[o], bz = T[o + 5] - T[o + 2], cx = T[o + 6] - T[o], cz = T[o + 8] - T[o + 2], d = bx * cz - cx * bz; if (Math.abs(d) < 1e-7) continue; const u = ((x - T[o]) * cz - cx * (z - T[o + 2])) / d, w = (bx * (z - T[o + 2]) - (x - T[o]) * bz) / d; if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue; const h = T[o + 1] + (T[o + 4] - T[o + 1]) * u + (T[o + 7] - T[o + 1]) * w; if (y === null || h > y) y = h; } return y; }; f.free = () => { C.length = 0; at.clear(); }; return f;
  }, LANDS = { '': landFor(''), low: landFor('low'), high: landFor('high') }, land = LANDS[''];
  // 斜坡上的树往下坐（2026-12-23：树根在下坡那边离地一米、悬在空中）：树根那一圈最低的那边也要碰到地，最多坐 0.28 倍树冠；95 米以上照真正画出来的岩石
  const treeG = (x, z) => (abbeyDist(x, z) > 26 ? islandHFaded(x, z) : islandH(x, z)), treeY = (t, H) => { const y = H(t.x, t.z), r = 0.27 * t.s, G = []; let lo = y; for (let a = 0; a < 8; a++) { const h = H(t.x + Math.cos(a * 0.7854) * r, t.z + Math.sin(a * 0.7854) * r); G.push(h); lo = Math.min(lo, h); } const d = y - lo; return { y: d < 0.12 ? y : y - Math.min(d, 0.28 * t.s), foot: [y, ...G] }; };   // foot＝树脚正中间和一圈 8 个方向的地面高：dress.js 照它把树根、树干底接到地上
  const trees = [...lay.trees.map((t) => ({ ...t, ...treeY(t, (x, z) => land(x, z) ?? treeG(x, z)) }))];
  {   // 2026-12-24：随机抽点有几处「路边一堵绿墙」。站在路上（眼睛 1.7 米高）往旁边看，树冠刚好在眼睛高度的
    let nLow = 0, nHigh = 0; const hv = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
    const G = 12, RG = new Map(), gk = (x, z) => Math.floor(x / G) * 8192 + Math.floor(z / G); for (const R of TERR.RD) if (!R.skip) for (let i = R.i0; i < R.i1; i++) { const x = TERR.S.SX[i], z = TERR.S.SZ[i], k = gk(x, z); let l = RG.get(k); if (!l) RG.set(k, (l = [])); l.push(x, z, TERR.S.SY[i], R.half); }   // 全部路的中线
    for (const t of trees) {
      if (t.gone || t.v || Math.abs(t.x) > 760 || t.y > 110) continue; const con = t.type === 'conifer', R0 = (con ? 0.86 : 1.06) * t.s; let ry = null, bd = R0 + 11;
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const l = RG.get(gk(t.x + a * G, t.z + b * G)); if (l) for (let i = 0; i < l.length; i += 4) { const d = Math.hypot(l[i] - t.x, l[i + 1] - t.z) - l[i + 3]; if (d < bd) { bd = d; ry = l[i + 2]; } } }
      if (ry === null) continue; const eye = ry + 1.7, H = con ? 3.67 : 2.58, lo = t.y + (con ? 0.15 : 0.62) * t.s, top = t.y + H * t.s, k = hv(t.x, t.z);
      if (t.y < ry - 1.6 && lo < eye + 0.3 && top > eye + 0.2) { if (bd > R0 + 6 && k > 0.55) continue; const s = (eye - 0.75 + 0.9 * k - t.y) / H; if (s >= t.s * 0.4 && s >= 1.3) { t.s = Math.min(t.s, s); nLow++; } }   // 坡下的：树顶修到比眼睛低，看得出去
      else if (Math.abs(t.y - ry) <= 1.6 && lo < eye + 1.2) { if (!con && k < 0.6) { t.hi = 1; nHigh++; } else if (con && k < 0.5 && t.s > 2.6) { t.s *= 0.62 + 0.3 * k; nLow++; } }
    }
    window.__leafTrees = { nLow, nHigh };   // 检查用
  }
  // 迷宫区的树避开石板路和码头（labNear）
  const hutI = islets.find((i) => i.id === 'conifer'), hutC = hutI.huts.find((h) => h.kind === 'cabin'), hutD = hutI.huts.find((h) => h.kind === 'dock');
  const onPath = (isl, t) => { if (isl !== hutI) return false; const c = Math.cos(hutC.yaw), n = Math.sin(hutC.yaw), a = (t.x - hutC.x) * c + (t.z - hutC.z) * n, b = -(t.x - hutC.x) * n + (t.z - hutC.z) * c, d = -(hutD.x - hutC.x) * n + (hutD.z - hutC.z) * c; return b < 2 && b > d - 6 && Math.abs(a) < 1.5 + 0.45 * t.s; };   // 小屋 → 码头那条踏脚石路
  const inArch = (t) => archRock(t.x, t.z, 1 + 0.35 * t.s);   // 岩拱和洞底下那条沙路
  let nPath = 0; for (const isl of islets) for (const t of isl.trees) if (onPath(isl, t) || inArch(t)) { t.gone = true; nPath++; } window.__treePath = nPath;
  for (const isl of islets) for (const t of isl.trees) if (!(isl.v && (labNear(isl.v, t.x, t.z, 8) || isl.huts.some((h) => h.kind === 'platform' && Math.hypot(t.x - h.x, t.z - h.z) < 32)))) trees.push({ ...t, ...treeY(t, (a, b) => LANDS[isl.v || ''](a, b) ?? isletH(isl, a, b)), v: isl.v });
  for (const isl of islets) for (const t of isl.bush) { const q = treeY(t, (a, b) => LANDS[isl.v || ''](a, b) ?? isletH(isl, a, b)); trees.push({ ...t, ...q, y: q.y - 1.12 * t.s, v: isl.v }); }   // 灌木：排在最后面，前面的树编号不变
  for (const k in LANDS) LANDS[k].free();   // 树都摆好了：这几张查地面高度的表用不到了（24 MB 以上）
  treeCount = trees.filter((t) => !t.gone).length;
  // 石板路、铺石板的空地上不该直接长针叶树（2026-12-24 裁判挑的）：换成有石圈树坑的阔叶街树。名单里原来的号码留着占位（gone），新的接在圆树名单最后面，别的树样子、颜色都不变
  let nCv = 0; const cv = [], con0 = trees.filter((t) => t.type === 'conifer');
  for (const t of con0) {
    if (t.gone || t.v || Math.abs(t.x) > 760) continue; const r = 0.5 * t.s; let pv = TERR.paveK(t.x, t.z) > 0.5 ? 2 : 0; for (let a = 0; a < 8; a++) if (TERR.paveK(t.x + Math.cos(a * 0.7854) * r, t.z + Math.sin(a * 0.7854) * r) > 0.5) pv++; if (pv < 5) continue;
    const s = Math.min(3.5, Math.max(2.3, t.s * 0.92), Math.max(1.7, (TERR.houseDist(t.x, t.z) + 0.25) / 0.95)); cv.push({ ...t, type: 'round', s, cv: 1 }); t.gone = true; nCv++;
  }
  window.__treeCv = () => cv.map((t) => [t.gone ? 0 : 1, +t.x.toFixed(1), +t.y.toFixed(1), +t.z.toFixed(1), +t.s.toFixed(2)]);   // 检查用
  PITS = PAVE.buildPits(scene); PITS.n = PAVE.pitsFor(PITS, trees, TERR);
  cv.forEach((t, i) => { const one = (v) => { const L = []; L[600 + i] = v; return PAVE.pitsFor(PITS, L, TERR); }; if (one(t)) return; t.s = Math.min(t.s, 1.9); if (!one(t)) t.gone = true; });   // 围不下石圈的地方（贴着墙、在路中间）就不种
  const round = [...trees.filter((t) => t.type === 'round'), ...cv], con = con0;
  // 第 9 段：树做细一点（原作岛上山坡有圆冠的树、细长的深绿针叶树）
  //   圆树：一根树干 + 树冠三团（大的一团 + 两团小的偏在旁边、高低不一，每棵转个角度）；以前只有一个多面球、没有树干
  //   针叶树：一根树干 + 两层圆锥（下面胖、上面瘦），以前一个圆锥
  //   三角面：一棵圆树 80 + 2×20 + 树干 12，全层约多十万面（预算 120 万）
  // 2026-12-20 按格子分块（程序在 ground.js）：以前全部的树合在 4 个 InstancedMesh 里，从不被裁掉——站在主街上，背后、山后面的树也一直画（约 25 万面）。
  //   现在每 100 m 一块、各自一个合并好的网格：画面外的整块不画；离镜头 300 m 以外的块换成面数少的替身（一棵圆树 132 → 36 面、针叶树 26 → 10 面）。
  //   颜色调鲜、树冠从下到上由暗到亮（顶点色）。迷宫区两套的树各自成块，换套时在 TREES.update 里开关（不再登记 labInst）
  TREES = buildTrees({ scene, round, con, walls: TREE_WALLS, houseDist: TERR.houseDist });
  // 镜头附近的树由 dress.js 换成叶片卡的树冠（TREE_SWAP.hide 把这里那一棵藏起来、走远了再还原，flush 传给显卡）：圆树第 i 棵＝round[i]、针叶树第 j 棵＝con[j]
  TREE_SWAP = TREES.swap;
}
window.__paveProbe = () => ({ pits: PITS.list.length, now: PITS.now(), tris: PITS.tris, no: PITS.no || [], edgeMs: PAVE.edge().ms, list: PITS.list.map((t) => [+t.x.toFixed(1), +t.y.toFixed(1), +t.z.toFixed(1), +t.R.toFixed(2), t.sq]) });
window.__treeProbe = () => ({ ...TREES.stats });   // 检查用：分了几块、现在几块用近的 / 远的、藏了几棵

EARLY(); await BOOT.step('正在砌城牆…', 0.1);
// ---------- 临湖城墙、塔楼、水门 ----------
const slateMat = new THREE.MeshStandardMaterial({ color: '#555D6B', roughness: 0.7, flatShading: true });
// 湖边城墙、塔楼、城门、水门：2026-12-20 起照圣米歇尔山的城墙（高石墙 + 垛口、湖边的塔矮胖平顶带城齿），
//   交给 castle.js 跟城堡一起画（同一种石头：石缝、风化、暖色）；这里只留位置和夜里的灯。走路撞墙照旧用 lay.wall / lay.towers
// 城墙北边的两头（2026-12-23 从湖上看：墙直直切断、悬在山岩前面）：两头各加一座圆塔，墙在塔里拐个弯、朝山里走到整道墙埋进岩石
const RAMP_ENDS = (() => {
  const W = lay.wall, cut = new Set(), D2 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), walls = [], towers = []; let k = 0, g = 0; for (let i = 0; i + 1 < W.length; i++) { const d = D2(W[i].b, W[i + 1].a); if (d > g) { g = d; k = i; } }
  for (const sd of [0, 1]) {   // 0：第 k 段的尾巴；1：第 k + 1 段的头。p → q：沿着墙走到头
    let i = k + sd, q = sd ? W[i].a : W[i].b; const T = lay.towers.find((t) => D2([t.x, t.z], q) < 30);
    if (T) { const at = [T.x, T.z]; if (sd) while (D2(W[i].a, at) > 0.01) cut.add(i++); else { while (D2(W[i].a, at) > 0.01) cut.add(i--); cut.add(i--); } q = at; }   // 30 米内已经有塔：墙只到那座塔（不再多盖一座挨着）
    const p = sd ? W[i].b : W[i].a, l = D2(p, q), ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l; let n = [uz, -ux]; if (islandH(q[0] + n[0] * 10, q[1] + n[1] * 10) < islandH(q[0] - n[0] * 10, q[1] - n[1] * 10)) n = [-n[0], -n[1]];
    const top = Math.max(islandH(...p), islandH(...q)) + 9, lowAt = (d) => Math.min(...[-2, 0, 2].map((e) => islandH(q[0] + n[0] * d + ux * e, q[1] + n[1] * d + uz * e))); let L = 6; while (L < 34 && lowAt(L) < top + 1.2) L++;
    walls.push({ a: q, b: [q[0] + n[0] * L, q[1] + n[1] * L], top, out: [ux, uz] }); if (!T) towers.push({ x: q[0], z: q[1], r: 4.6, h: top + 4 - Math.max(0, islandH(...q)) });
  }
  return { walls, towers, cut, k };
})();
// 从北边的缺口开始排一圈（castle.js 照顺序切成四份；以前从半路开始排，有一份横跨整座岛，站在哪里都在画）
const RAMPARTS = { wall: [RAMP_ENDS.walls[1], ...lay.wall.filter((_, i) => i > RAMP_ENDS.k && !RAMP_ENDS.cut.has(i)), ...lay.wall.filter((_, i) => i <= RAMP_ENDS.k && !RAMP_ENDS.cut.has(i)), RAMP_ENDS.walls[0]], ground: islandH, IC, gates: [],
  towers: [...lay.towers, ...RAMP_ENDS.towers, { x: WG.x - 22, z: WG.z + 2, r: 6.5, h: 24, gate: true }, { x: WG.x + 22, z: WG.z + 2, r: 6.5, h: 24, gate: true }] };
{ // 城门：主街尽头那道拱门（动画夜景），两边各一座塔，后面是天阶
  const yaw = PHI_A + Math.PI / 2, px = -Math.sin(PHI_A), pz = Math.cos(PHI_A);
  RAMPARTS.gates.push({ args: [AV_W + 14, 19, 11, 11, 3.5, 0.9, 9], x: UG.x, y: E_GATE - 1, z: UG.z, ry: -yaw });
  for (const sd of [-1, 1]) RAMPARTS.towers.push({ x: UG.x + px * sd * (AV_W / 2 + 9) - Math.cos(PHI_A) * 2.5, z: UG.z + pz * sd * (AV_W / 2 + 9) - Math.sin(PHI_A) * 2.5, r: 4.4, h: 24, gate: true });   // 2026-12-22：细一点、往山上挪 2.5 m（以前塔脚压在旁边的小巷上，路被挡掉一大半）
  // 夜晚（原作夜景：主街尽头的城门洞里透出一大团暖光）：门洞里一团大光晕、门洞地上一圈光；朝主街那面门洞两边各一盏壁灯
  const dx = Math.cos(PHI_A), dz = Math.sin(PHI_A), yb = E_GATE - 1;   // (dx, dz)＝朝山下（主街）那面
  NIGHT.halos.push([UG.x, E_GATE + 7.5, UG.z, 0, LAMP_WARM, { k: 'glow' }]);
}
{ // 水门：一整面带马蹄尖拱门洞的城门楼
  RAMPARTS.gates.push({ args: [36, 21, 9, 12, 3.5, 0.9, 14], x: WG.x, y: 1.2, z: WG.z + 2, ry: 0 });
  // 夜晚：朝湖那面门洞两边各一盏壁灯，门洞里一团光（渡船从这里进城）
  NIGHT.halos.push([WG.x, 10.5, WG.z + 1.5, 0, LAMP_WARM, { k: 'glow' }]);
}
// 夜里城墙整面打着灯，墙脚的草地却全黑，交界像剪纸 → 沿墙脚地上铺一条淡淡的暖光
for (const { a, b } of lay.wall) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 6)); for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; NIGHT.ground.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 9, '#C48E52']); } }
for (const t of lay.towers) NIGHT.ground.push([t.x, t.z, t.r + 7, '#C48E52']);
const GATE_DRESS = buildGateDress({ wetFoot, TK, scene, WG, islandH, TERR, NIGHT, LAMP_WARM, flat: PAVE.flat, UG, PHI_A, AV_W, E_GATE });   // 水门的城垛、门饰、闸门、码头大台阶；天阶的石灯柱

EARLY(); await BOOT.step('正在蓋城堡…', 0.9);
// ---------- 城堡・尖塔群（主街尽头、背靠岩峰） ----------
// 2026-12-19 用户「现在的城堡像是挖掉山来盖的 我要的是盖在山上 不要挖那么明显 要壮观」：两层平台（layout.js 的 CASTLE_FP）：下层前庭 77 m、上层 106 m
// 2026-12-20 用户「现在城堡做精细」→「你刚刚发的中间城堡的模型了自己复制画一份啊」：照圣米歇尔山修道院自己用程序做，程序在 castle.js
//   （以前是白色方块楼 + 圆柱尖塔，没有窗户，夜里用随机光点当窗灯）
let LAND_C = null;   // landTop 的登记表（下面）
const CASTLE_OBJ = buildCastle({ uGLamp: GLAMP, TK, flat: PAVE.flat, scene, CASTLE, FP: CASTLE_FP, Y1: CASTLE_Y1, PHI_A, NIGHT, LAMP_WARM, FHASH_GLSL, fHash, uLitC: facadeU.uLitC, archPanel, ramparts: RAMPARTS });
const ABBEY_OBJ = buildAbbey({ scene, TK, uLitC: facadeU.uLitC, U: CASTLE_OBJ.U, NIGHT, LAMP_WARM, groundY: (x, z) => islandHFaded(x, z), landY: (x, z) => { const y = islandHFaded(x, z), t = landTop(x, z); return t > -1e8 ? Math.min(y, t) : y; }, hz: MTN.U.uHz, gateY: TERR.stats.gateY, cityTrees: lay.trees });   // 修道院本体（远看一整份、走近分块换精细版）
{   // 修道院：透空石栏杆（11）、叶子（15 以上）会挖洞，不放；换近远的时候那一块先不放
  const ok = (g) => { const a = g.attributes.aAM.array; return (i) => { const c = a[i * 4]; return c < 10.5 || (c > 11.5 && c < 14.5); }; }, sc = Math.cbrt(Math.abs(ABBEY_OBJ.G.matrixWorld.determinant()));
  DEPTH1.add(ABBEY_OBJ.far, { minArea: 0.8, scale: sc, keep: ok(ABBEY_OBJ.far.geometry), sec: ABBEY_OBJ.far.material.userData.uSec });
  for (const q of ABBEY_OBJ.sec) DEPTH1.add(q.m, { minArea: 0.5, scale: sc, keep: ok(q.m.geometry), when: () => q.k >= 1 });
}
const CRAGS = buildCrags({ scene, mat: terrainMat, landY: (x, z) => { const y = islandHFaded(x, z), t = landTop(x, z); return t > -1e8 ? Math.min(y, t) : y; } }); window.__crags = CRAGS.probe; const SHOREROCK = params.get('noshorerock') ? null : buildShoreRocks({ scene, mat: terrainMat }); window.__shoreRock = SHOREROCK && SHOREROCK.probe;
window.__abbey = ABBEY_OBJ; window.__mtn = MTN.probe;
GATE_DRESS.flood.u = CASTLE_OBJ.U.uCFlood;   // 水门的石柱、旗子跟城墙同一盏灯
window.__castle = CASTLE_OBJ.probe;   // 检查用：城堡几个面、几个光点、贴图载好了没

EARLY(); await BOOT.step('正在鋪轉移門廣場…', 0.15);
// ---------- 转移门广场（西边湖上）、等船码头、路灯 ----------
// 广场的零件先按「原点、大门朝北（-z）」摆好，合并以后整块转 -90 度（北 → 东）再搬到 PLAZA
const plazaToWorld = (lx, lz) => [PLAZA.x - lz, PLAZA.z + lx];   // 跟 rotateY(-90°) 一样：本地北（-z）→ 世界东（+x）
{
  const Y = PLAZA.y;
  const plazaStone = wetFoot(TK.apply(new THREE.MeshStandardMaterial({ color: '#CDBFA8', roughness: 0.85 }), { set: 'stone', T: 3.4, cyl: [PLAZA.x, PLAZA.z, PLAZA.r], hue: 0.35 }));
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(PLAZA.r, PLAZA.r + 0.8, Y + 6, 96, 1, true), plazaStone);
  drum.position.set(PLAZA.x, (Y - 6) / 2 + 0.01, PLAZA.z); drum.castShadow = drum.receiveShadow = true; scene.add(drum);
  // 地面：一圈圈同心排的石砖（原作：每圈一块块砖错缝排；转移门石台那一圈颜色深、外沿一道深色圆环；最外一圈是大块石板）
  //   2026-12-20 改成在着色器里画（ground.js 的 PAVE.plaza；排法、每圈多宽、石台那圈深色、最外一圈大石板都照旧）：
  //   以前画在一张 2048 的贴图上，一米只有 25 个像素，走近了缝是糊的、石板是平的一块色；现在跟路面同一套石头（深浅、倒角、裂纹、污斑），
  //   石台外沿那道深色圆环换成主街那种蓝灰嵌石。颜色从偏黄的米色（#D8CBB3）改成暖白花岗岩，比拱廊的石头（#CDBFA8）亮一级
  const top = new THREE.Mesh(new THREE.CircleGeometry(PLAZA.r, 128).rotateX(-Math.PI / 2), PAVE.plaza(new THREE.MeshStandardMaterial({ color: '#D3CCBF', roughness: 0.8 }), PLAZA.x, PLAZA.z, PLAZA.r));
  top.position.set(PLAZA.x, Y + 0.02, PLAZA.z); top.receiveShadow = true; scene.add(top);

  // ======== 2026-12-19 用户「转移们广场先做细」：照原作动画转移门那张 + 设定稿线稿 ========
  // 零件分三种材质合并：带颜色的石头（柱子、底座、尖饰、碑）、砖墙（大门门框、拱廊墙、码头；砖缝按世界坐标画）、深色（碑文、女儿墙小孔）
  const stoneMatP = nightLit(TK.apply(PAVE.grain(new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: true, roughness: 0.85 })), { set: 'face', T: 1.15, org: [PLAZA.x, PLAZA.z], hue: 0.3, amp: 0.72, q8: true }));   // 2026-12-20 加一点石头的质感（深浅、雨痕、颗粒；造型和颜色不动）
  const brickMatP = wetFoot(nightLit(TK.apply(new THREE.MeshStandardMaterial({ color: '#CDBCA2', roughness: 0.88 }), { set: 'stone', T: 2.9, org: [PLAZA.x, PLAZA.z], hue: 0.35, top: 'face', Ttop: 3.1 })));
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
  const neckGeo = latheRib([[0.86, -0.3], [1.22, -0.02], [1.26, 0.15], [1.26, 0.35], [1.05, 0.5], [1.18, 0.65], [1.2, 0.8], [0.86, 1.05]], 32);   // 上下两头往里收、插进柱身和瓜棱里（2026-12-23：以前凹槽那里看得穿）
  const melonGeo = latheRib([[1.05, 0], [1.6, 0.5], [2.2, 1.4], [2.35, 2.0], [2.0, 2.9], [1.45, 3.4]], 64, 16, 0.09, false);
  const bellGeo = latheRib([[1.0, -0.3], [1.52, -0.02], [1.75, 0.35], [2.75, 0.8]], 32);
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
    const yA = Y + 24.6, yTop = Y + 31.0, yE = Y + 15.6, xe = GX - 0.95, ho = 4.9;
    const hs = horseshoePts(ho, Y + 16.2, 6.4, 1.4, 18);   // 最宽 12.8 m，尖顶约离地 28.5 m（e＝1.4：设定稿的门洞顶是明显的尖）
    brick.push({ geo: gateFrameGeo(2 * GX, yA, yTop, xe, yE, ho, hs, GD), pos: [0, 0, gz] });
    for (const s of [-1, 1]) { const xo = xe + 0.05; for (const [xi, y, h, d, c] of [[ho - 0.32, 0.12, 0.42, 0.55, TONE.light], [ho + 0.05, -0.18, 0.3, 0.2, TONE.main], [ho + 0.75, -0.44, 0.26, -0.15, TONE.light], [ho + 1.6, -0.66, 0.22, -0.55, TONE.main]]) SB(xo - xi, h, GD + d, [s * (xo + xi) / 2, yE + y - h, gz], c); }
    SB(2 * GX + 0.6, 0.3, GD + 0.5, [0, yTop - 1.6, gz], TONE.light);           // 圆花饰下面一道线脚
    for (let k = 0; k < 19; k++) {                                              // 一排圆花饰（前后两面）
      const x = -GX + 1.5 + ((2 * GX - 3) * k) / 18;
      for (const sz of [-1, 1]) stone.push({ geo: discG, pos: [x, yTop - 0.72, gz + sz * (GD / 2 + 0.06)], col: TONE.light });
    }
    SB(2 * GX + 1.2, 0.5, GD + 0.9, [0, yTop, gz]);                             // 檐口
  }

  // ---- 两边弧形拱廊（原作动画转移门那张 + 设定稿）：横纹方座 → 上细下粗的方柱 → 柱头；柱子上面一面砖墙，开钥匙孔形（圆顶马蹄）门洞；
  //      墙顶：一排小托架 → 檐口 → 带一排小方孔的女儿墙 → 压顶；每根柱子正上方一根砖砌方墩冒出女儿墙，顶上瓶形尖饰；柱子之间靠里摆蘑菇形系船柱
  const ra = PLAZA.r - 1.4, WD = 1.6, yW0 = Y + 9.0, yW1 = Y + 15.0;   // 拱洞里不吊灯（2026-12-19 用户「原作的广场拱廊上是没有灯的」）
  const taperGeo = squareTaper(0.46, 0.86);
  const bollardGeo = latheRib([[0, 0], [0.32, 0], [0.3, 0.12], [0.22, 0.2], [0.2, 0.6], [0.3, 0.68], [0.4, 0.74], [0.4, 0.84], [0.25, 0.92], [0, 0.95]], 12);
  // 从大门一边离门 21° 的地方开始（第一根柱子离门柱约 4.6 m：原作两张、设定稿都是紧挨着门柱开始），整圈绕到大门另一边
  //   （2026-12-19 用户「移动门那边要围到完」：以前只有大门两边各一段，背面朝西那半圈空着）
  for (const [a0, a1] of [[-1.2, Math.PI + 1.2]]) {
    const n = Math.round(((a1 - a0) * ra) / 8.5);
    const P = (k) => { const a = a0 + ((a1 - a0) * k) / n; return [Math.cos(a) * ra, Math.sin(a) * ra, a]; };
    for (let k = 0; k <= n; k++) {
      const [x, z, a] = P(k), ry = -(a + Math.PI / 2);   // 方柱的面朝着广场中心
      let y = Y;
      for (const [w, h, col] of [[2.3, 0.5, TONE.dark], [1.95, 0.3, TONE.main], [2.1, 0.22, TONE.light], [1.75, 0.5, TONE.main], [1.95, 0.2, TONE.light]]) { const bd = y === Y ? 0.12 : 0; SB(w, h + bd, w, [x, y - bd, z], col, ry); y += h; }
      stone.push({ geo: taperGeo, pos: [x, y, z], scale: [1, yW0 - 0.75 - y, 1], ry, col: TONE.main });
      SB(1.45, 0.3, 1.45, [x, yW0 - 0.75, z], TONE.light, ry); SB(1.8, 0.24, 1.8, [x, yW0 - 0.45, z], TONE.main, ry);   // 柱头
      { const e = k === 0 ? 1 : k === n ? -1 : 0, w = e ? 2.45 : 3.3, o = e * 0.42, tx = Math.cos(a + Math.PI / 2) * o, tz = Math.sin(a + Math.PI / 2) * o; SB(w - 0.3, 0.12, 2.3, [x + tx, yW0 - 0.21, z + tz], TONE.main, ry); SB(w, 0.16, 2.56, [x + tx, yW0 - 0.1, z + tz], TONE.light, ry); }   // 托住拱脚的石板
      SB(1.34, Y + 17.9 - yW0 - 0.05, WD + 0.72, [x, yW0 + 0.05, z], TONE.main, ry); SB(1.6, 0.22, WD + 0.96, [x, Y + 17.42, z], TONE.main, ry);   // 石柱身、帽石下面一道线脚
      SB(1.85, 0.3, WD + 1.12, [x, Y + 17.9, z], TONE.light, ry);
      stone.push({ geo: urnGeo, pos: [x, Y + 18.2, z], scale: [0.62, 0.62, 0.62], col: TONE.light });
      if (k === n) continue;
      const [xb, zb] = P(k + 1), L = Math.hypot(xb - x, zb - z), mx = (x + xb) / 2, mz = (z + zb) / 2, ryw = -Math.atan2(zb - z, xb - x);
      const hoA = (L - 3.0) / 2, hsA = horseshoePts(hoA, yW0 + 0.7, hoA * 1.16, 0, 12);
      brick.push({ geo: arcadePanelGeo(L - 1.2, yW0, yW1, hoA, hsA, WD), pos: [mx, 0, mz], ry: ryw });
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
    // 2026-12-24 改用街上行人同一套（people.js；站着不动，会呼吸、转头看看）：每三个里一个女的，有几个戴帽子、披披风
    let pn = 0;
    const person = (x, z, yaw, cloth, low, y0 = Y) => {
      const j = pn++, [wx, wz] = plazaToWorld(x, z); PEOPLE.stand(wx, y0, wz, yaw - Math.PI / 2, j % 3 === 1 ? 1 : 0, (j % 4 === 2 ? 1 : 0) + (j % 5 === 0 ? 2 : 0), cloth, low);
    };
    for (const [x, z, yaw, cl, lo] of [
      [8.7, 3.5, -0.4, '#23252D', '#1C1D22'], [10.6, 5.2, 2.7, '#EDE7DC', '#E4DDD0'],   // 石台右边两个人（原作）
      [16.9, -12.4, 3.14, '#6B4A38', '#3A3030'], [-15.6, 8.1, -2.0, '#4F5F52', '#383C36'],
      [-8.0, -16.7, 3.9, '#3E5466', '#2E3238'], [-5, 23, 0.5, '#7A2E2E', '#3A2A2A'],
      [-26.3, -6.4, 4.47, '#8A7A5A', '#4A4038'], [14.3, -22.9, 2.56, '#5A5A6E', '#33343C'],
    ]) person(x, z, yaw, cl, lo);
    for (const [x, z, yaw, cl] of [[-6.6, -61, 0, '#4A3E58'], [-5.3, -62.2, 2.9, '#B89A6A'], [9.1, -72, 1.571, '#2F4A48']]) person(x, z, yaw, cl, '#2A2A2E', PIER.y);   // 码头上等船的人
  }

  // ---- 等船码头：大拱门往前（本地 -z）伸出去 PIER.len 米，宽 PIER.w；两边一道矮石沿（码头面铺砖）
  {
    const X = PIER.w / 2, L = PIER.len, Z0 = -PLAZA.r + 2, Y = PIER.y, zc = Z0 - L / 2, bx = (w, h, d, pos) => brick.push({ geo: UBc, pos, scale: [w, h, d] }), CC = new Map();
    const chBox = (w, h, d, b) => {   // 倒角的石块：六个面、十二条斜边、八个小角（44 个三角形）
      const key = [w, h, d, b].map((v) => v.toFixed(3)).join(); if (CC.has(key)) return CC.get(key);
      const S = [w / 2, h / 2, d / 2], C = [], pt = (c, k) => [0, 1, 2].map((q) => c[q] * (S[q] - (q === k ? 0 : b))), T = [], tri = (a, e, f) => { const n = [(e[1] - a[1]) * (f[2] - a[2]) - (e[2] - a[2]) * (f[1] - a[1]), (e[2] - a[2]) * (f[0] - a[0]) - (e[0] - a[0]) * (f[2] - a[2]), (e[0] - a[0]) * (f[1] - a[1]) - (e[1] - a[1]) * (f[0] - a[0])]; T.push(...a, ...(n[0] * a[0] + n[1] * a[1] + n[2] * a[2] > 0 ? [...e, ...f] : [...f, ...e])); }, quad = (a, e, f, g) => { tri(a, e, f); tri(a, f, g); };
      for (let i = 0; i < 8; i++) C.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
      for (let k = 0; k < 3; k++) for (const sg of [-1, 1]) { const u = (k + 1) % 3, v = (k + 2) % 3, at = (a, e) => { const c = [0, 0, 0]; c[k] = sg; c[u] = a; c[v] = e; return c; }; quad(pt(at(-1, -1), k), pt(at(1, -1), k), pt(at(1, 1), k), pt(at(-1, 1), k)); }
      for (let k = 0; k < 3; k++) for (const a of [-1, 1]) for (const e of [-1, 1]) { const u = (k + 1) % 3, v = (k + 2) % 3, at = (m) => { const c = [0, 0, 0]; c[k] = m; c[u] = a; c[v] = e; return c; }; quad(pt(at(-1), u), pt(at(1), u), pt(at(1), v), pt(at(-1), v)); }
      for (const c of C) tri(pt(c, 0), pt(c, 1), pt(c, 2));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); g.computeVertexNormals(); CC.set(key, g); return g;
    };
    const TN = [TONE.main, TONE.light, '#D6CAB5', '#C8B99F'], ST = (w, h, d, pos, i, b = 0.035) => stone.push({ geo: chBox(w, h, d, b), pos, scale: [1, 1, 1], col: TN[Math.floor(fHash(i, 3, 7, 61) * 4)] });
    // 泡在水里的石台、里面的肚子、码头面（两边留 0.9 米给压顶石）
    bx(PIER.w, 2, L, [0, -0.5, zc]); bx(PIER.w - 1.4, Y - 0.38 + 1.5, L - 0.7, [0, (Y - 0.38 - 1.5) / 2, zc + 0.35]); bx(PIER.w - 1.8, 0.4, L - 0.9, [0, Y - 0.2, zc + 0.45]); for (const sx of [-1, 1]) bx(0.4, Y - 0.88, 0.4, [sx * (X - 0.7), 0.5 + (Y - 0.88) / 2, Z0 - L + 0.7]);
    // 一面墙：n 格扁拱，跟原来的墙面齐（墙上的系船铁环才贴得住：拱顶做低，铁环那个高度是整面石头），拱里面往里挖 0.7 米；拱脚中间的石墩凸出 6 公分
    const wall = (len, n, place, ry) => {
      const bw = 1.1, sp = len / n, H = Y - 0.58 - 0.5, W = sp - bw, s = new THREE.Shape();
      s.moveTo(-sp / 2, 0); s.lineTo(-W / 2, 0); s.lineTo(-W / 2, 0.3); s.absellipse(0, 0.3, W / 2, 0.62, Math.PI, 0, true); s.lineTo(W / 2, 0); s.lineTo(sp / 2, 0); s.lineTo(sp / 2, H); s.lineTo(-sp / 2, H); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -0.35); if (ry) g.rotateY(Math.PI / 2);
      for (let k = 0; k < n; k++) place(-len / 2 + (k + 0.5) * sp, 0.5, 0.35, (pos) => brick.push({ geo: g, pos }));
      for (let k = 0; k <= n; k++) { const e = k === 0 || k === n, w = e ? bw / 2 + 0.06 : bw - 0.16, t = -len / 2 + k * sp + (k === 0 ? bw / 4 - 0.03 : k === n ? 0.03 - bw / 4 : 0); place(t, 0.5 + 0.36, 0.09, (pos) => brick.push({ geo: ry ? chBox(0.3, 0.72, w, 0.03) : chBox(w, 0.714, 0.3, 0.03), pos })); }
    };
    for (const sx of [-1, 1]) wall(L, 10, (t, y, d, f) => f([sx * (X - d), y, zc + t]), true);
    wall(PIER.w, 4, (t, y, d, f) => f([t, y, Z0 - L + d]), false);
    // 石线、压顶石、矮石沿（一块块，缝 2 公分；每块颜色差一点点）
    bx(PIER.w + 0.08, 0.17, L + 0.04, [0, Y - 0.495, zc]);
    const nb = Math.round(L / 2.4), bl = L / nb; let q = 0;
    for (const sx of [-1, 1]) for (let k = 0; k < nb; k++) { const z = Z0 - (k + 0.5) * bl; ST(1.02, 0.42, bl - 0.02, [sx * (X - 0.4), Y - 0.2, z], q++); ST(0.6, 0.7, bl - 0.02, [sx * (X - 0.3), Y + 0.35, z], q++, 0.06); }
    const ne = Math.round((PIER.w - 2.0) / 2.3), be = (PIER.w - 1.82) / ne; for (let k = 0; k < ne; k++) ST(be - 0.02, 0.42, 1.0, [-(PIER.w - 1.82) / 2 + (k + 0.5) * be, Y - 0.2, Z0 - L + 0.4], q++);
  }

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
    const tx = Math.cos(h.yaw), tz = Math.sin(h.yaw), wiF = -tz * fx + tx * fz > 0 ? 0 : 1, sdP = fHash(wiF, 5, HOUSE_FAC[lay.houses.indexOf(h) * 3 + 2], 26) < 0.5 ? -1 : 1;   // 沿墙方向＝房子本地 x；wiF：哪面墙朝街；sdP：落水管在哪一侧（跟 parts.js 同一条规则）
    const ub = bays > 1 ? -h.w / 2 + 0.5 + kb * bw : -sdP * Math.max(0, h.w / 2 - 0.62);   // 只有一间宽：挂在窗的旁边、没有落水管的那一侧（以前正好挡在窗前）
    const x = h.x + (fx / fl) * (h.d / 2 + 0.45) + tx * ub, z = h.z + (fz / fl) * (h.d / 2 + 0.45) + tz * ub;
    const hf = houseFloors(h);
    wallLamps.push([x, h.base + hf.g0 + hf.FH + 0.9, z, fx / fl, fz / fl]);   // 二楼地板上面 0.9 m（跟着一楼地板走；以前是离地 4.6 m）   // 最后两个＝从墙朝街的方向
  }
  // ---- 夜晚的假灯光：记下每盏灯的灯晕、地上 / 墙上的光圈（在「夜晚的灯光」那段一起画）
  for (const [x, y, z] of lamps) { NIGHT.halos.push([x, y + PIER_GLASS_Y, z, 5.6, LAMP_WARM, { k: 'pier', zone: 'plaza' }]); NIGHT.fix.push({ k: 'pier', x, y, z, yaw: 0, s: 1 }); }
  for (const [x, y, z, nx, nz] of wallLamps) { const yaw = Math.atan2(nz, nx); NIGHT.halos.push([x, y, z, 2.7, LAMP_WARM, { k: 'wall', yaw }]); NIGHT.fix.push({ k: 'wall', x, y, z, yaw, s: 1 }); }
  // 转移门（原作：转移门启动时发蓝白色的光）：四根方尖碑尖上各一团淡青色的光、石台外面那道深色圆环发亮
  for (const [lx, lz, s] of [[-5.7, 4.0, 1.0], [5.7, 4.0, 1.0], [-4.6, 1.2, 0.92], [4.6, 1.2, 0.92]]) {
    const [x, z] = plazaToWorld(lx * MS, lz * MS);
    NIGHT.halos.push([x, Y + 6.61 * s * MS + 0.1, z, 2.2, GATE_CYAN, { k: 'cyan' }]);
  }
  NIGHT.ring = [PLAZA.x, Y + 0.12, PLAZA.z, 7.2];
}

EARLY(); await BOOT.step('正在立起迷宮柱…', 0.75);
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
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPC = { value: new THREE.Vector2(P.x, P.z) };
    sh.uniforms.uPG = { value: new THREE.Vector3(P.ground, Hv, Math.max(18, Hv * 0.05)) };   // 地面高、柱高、青苔长到多高
    sh.uniforms.uPB = { value: new THREE.Vector3(N, course, band) };
    sh.uniforms.uMoss = { value: new THREE.Color('#5F6A3C') };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPW;\nuniform vec2 uPC;\nuniform vec3 uPG;\nuniform vec3 uPB;\nuniform vec3 uMoss;\nvec3 pNw = vec3(0.0); float pRg = 0.0;\nfloat pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat pNz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(pHash(i), pHash(i + vec2(1.0, 0.0)), f.x), mix(pHash(i + vec2(0.0, 1.0)), pHash(i + vec2(1.0, 1.0)), f.x), f.y); }')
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
        // 第十批：石头的倒角、每块歪一点点；大横纹＝凸出来的石檐（bd＝离那条线几米，正的在上面）
        '  float rD = length(d), bw2 = 6.2831853 * rD / uPB.x, cell2 = pHash(vec2(mod(floor(uu), uPB.x), row + 71.0)); vec3 tA = vec3(-d.y, 0.0, d.x) / rD, uA = vec3(0.0, 1.0, 0.0);',
        '  vec2 em = vec2(min(f.x, 1.0 - f.x) * bw2, min(f.y, 1.0 - f.y) * uPB.y), bev = vec2(f.x < 0.5 ? -1.0 : 1.0, f.y < 0.5 ? -1.0 : 1.0) * (1.0 - smoothstep(vec2(0.04), vec2(0.42), em)) * 0.6 * fade;',
        '  pNw = tA * bev.x + uA * bev.y + (tA * (cell - 0.5) + uA * (cell2 - 0.5)) * 0.2 * fade;',
        '  float bd = (bf < 0.5 ? bf : bf - 1.0) * uPB.z, kB = 1.0 - smoothstep(0.35, 1.4, fwidth(h)), lip = 1.0 - smoothstep(0.55, 0.8, abs(bd));',
        '  pNw = mix(pNw, uA * (bd > 0.0 ? 0.95 : -0.75) * smoothstep(0.12, 0.5, abs(bd)), lip * kB);',
        '  float ang = ua / uPB.x * 6.2831853 * rD, n1 = pNz(vec2(ang * 0.16, h * 0.11)), n2 = pNz(vec2(ang * 0.55, h * 0.4)), n3 = pNz(vec2(ang * 0.9, h * 0.035 + floor(bv) * 7.0)), n4 = pNz(vec2(ang * 2.6, h * 2.1));',
        '  float und = step(bd, 0.0) * step(0.62, -bd), run = 1.0 - bf;   // 石檐底下',
        '  float moss = smoothstep(0.42, 0.7, n2 * 0.5 + n4 * 0.22 + 0.62 * (1.0 - smoothstep(0.0, uPG.z * (0.5 + 1.3 * n3), h)) - 0.12);',
        '  moss = max(moss * 0.95, smoothstep(0.5, 0.75, n1 * 0.6 + n4 * 0.4) * lip * step(0.0, bd) * kB * 0.8);',
        '  vec3 col = diffuseColor.rgb * mix(1.0, 0.88 + 0.24 * cell, fade) * bt * st;',
        '  col *= mix(1.0, 0.7, max(lu, lv) * fade);',
        '  col *= mix(1.0, 0.78, band * (1.0 - 0.6 * kB));',
        '  col *= mix(1.0, 0.86 + 0.28 * n1, 0.75) * mix(vec3(1.0), mix(vec3(1.04, 1.0, 0.93), vec3(0.93, 0.98, 1.03), cell2), fade * 0.8);   // 大块深浅、每块冷暖不同',
        '  col *= 1.0 - 0.42 * kB * smoothstep(3.4, 0.62, -bd) * und;   // 石檐底下的影子',
        '  col *= mix(vec3(1.0), vec3(0.6, 0.62, 0.6), smoothstep(0.52, 0.78, n3) * smoothstep(0.1, 0.75, bf) * 0.55 * (1.0 - lip * kB));   // 从石檐往下流的雨水痕（靠近上面那道檐最重）',
        '  col *= mix(vec3(1.0), vec3(1.16, 1.14, 1.08), smoothstep(0.7, 0.86, n4 * 0.5 + n2 * 0.5) * fade * 0.6);   // 露出来的新石面',
        '  col = mix(col, uMoss * (0.55 + 0.75 * n4), moss * 0.72); pRg = 0.08 * (cell - 0.5) + 0.06 * moss;',
        '  col *= mix(1.0, 0.22, slit * fade);',
        '  diffuseColor.rgb = col;',
        '}',
      ].join('\n'));
  };
  { const o = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { o.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * pNw);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + pRg, 0.4, 1.0);'); }; }
  m.customProgramCacheKey = () => 'pillar2-' + P.v;
  return TK.apply(m, { set: 'face', T: 11, cyl: [P.x, P.z, P.r], hue: 0.3, bump: 1.0 });   // 石头面的颗粒和裂纹（石缝、横纹照旧用上面画的）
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
const labStoneMat = nightLit(TK.apply(new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: true, roughness: 0.92 }), { set: 'face', T: 2.6, org: [PILLAR.x, PILLAR.z], hue: 0.3 }));
const LAB_FINE = [];   // [哪一套, 网格, x, z]：石板、压顶、灯的小零件，镜头离 650 米内才画
function buildLabBase(v) {
  const L = labPath(v), { P, isl, a, rb, at } = L, G = P.ground, parts = [], fine = [], heads = [];
  const UBx = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), ry = -(a + Math.PI / 2);   // ry：宽边沿着柱脚一圈、深度朝着柱子（跟整队平台一样）
  const box = (w, h, d, [x, z], y, col, r = ry) => parts.push({ geo: UBx, pos: [x, y, z], scale: [w, h, d], ry: r, col });
  const DS = '#7A6A5C', DL = '#95846F', DD = '#5E5248', DOOR = '#15110E', PATH = '#A39684', CURB = '#8A7D6C';
  const NL = NIGHT.lab[v];   // 夜晚的灯晕、光圈（这一套的）
  const lampAt = ([x, z], y, hgt = 4.2) => {
    for (const [w, y0, h, col] of [[0.66, 0, 0.42, CURB], [0.48, 0.42, 0.2, DL], [0.2, 0.62, hgt - 0.62, DD], [0.4, hgt - 0.1, 0.1, DD]]) (w === 0.2 ? parts : fine).push({ geo: UBx, pos: [x, y + y0, z], scale: [w, h, w], col });
    { const yc = y + hgt + 0.46; NIGHT.halos.push([x, yc, z, 2.6, LAMP_WARM, { k: 'lab', yaw: -ry, v, zone: v }]); NIGHT.fix.push({ k: 'lab', x, y: yc, z, yaw: -ry, s: 1, v }); }
  };
  // 门楼：背后埋进柱脚喇叭口里（喇叭口在柱脚附近很陡，往里 18 m 就有 30 m 高），正面贴着整队平台的里边
  const r0 = rb - 18, r1 = rb + 10, W = 26, HG = 24, Y0 = G + 2;   // Y0＝整队平台顶面（跟下面的 Yp 一样）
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
  for (let k = 0; k < 3; k++) box(16.2 - k * 1.2, 0.4, 3.6 - k * 1.2, at(r1 + (3.6 - k * 1.2) / 2, 0), Y0 + k * 0.4, DL);   // 三级台阶
  for (const sd of [-1, 1]) {                                                                          // 门口两盏火盆
    const [bx, bz] = at(r1 + 3, sd * 8.6);
    box(1.6, 0.3, 1.6, [bx, bz], Y0, DL); box(1.05, 1.35, 1.05, [bx, bz], Y0 + 0.3, DS); box(1.35, 0.18, 1.35, [bx, bz], Y0 + 1.65, DL); parts.push({ geo: new THREE.CylinderGeometry(0.95, 0.5, 0.5, 12).translate(0, 0.25, 0), pos: [bx, Y0 + 1.83, bz], col: '#2E2A28' });   // 石座 + 铁盆（以前是一根方柱顶着一颗菱形）
    NIGHT.halos.push([bx, Y0 + 3.4, bz, 6, '#FF9A48', { k: 'fire', v, zone: v }]);   // 火盆的光比路灯大、偏橘；火焰在 lamp.js（顺着视线一层层算的）
  }
  // 整队平台（2026-12-23 改成跟门楼同一种石头：以前是一整块白色的光板，平台前面也没有台阶上去）
  const fbox = (w, h, d, [x, z], y, col, r = ry) => fine.push({ geo: UBx, pos: [x, y, z], scale: [w, h, d], ry: r, col });   // 细的那一份：离 650 米内才画（LAB_FINE）
  const Yp = G + 2, rj = rng(v === 'low' ? 6203 : 6204), tone = (hex, k) => '#' + [1, 3, 5].map((q) => Math.min(255, Math.round(parseInt(hex.slice(q, q + 2), 16) * k)).toString(16).padStart(2, '0')).join('');
  box(34, Yp - 0.1 - (G - 3), 24, at(rb + 22, 0), G - 3, DS); box(34.7, 0.34, 24.7, at(rb + 22, 0), Yp - 0.42, DL);
  for (let i = 0; i < 14; i++) for (let j = 0; j < 10; j++) box(34.4 / 14 - 0.05, 0.09, 24.4 / 10 - 0.05, at(rb + 22 - 12.2 + (24.4 / 10) * (j + 0.5), -17.2 + (34.4 / 14) * (i + 0.5)), Yp - 0.1 + 0.015 * rj(), tone(PATH, 0.9 + 0.2 * rj()));
  for (let k = 0; k < 5; k++) box(9.6 - k * 0.25, Yp - 0.34 - 0.33 * k - (G - 1.5), 0.5, at(rb + 34.4 + 0.5 * k + 0.25, 0), G - 1.5, tone(DL, 0.95 + 0.1 * rj()));   // 上平台的台阶
  for (const sd of [-1, 1]) box(0.8, Yp + 0.1 - (G - 1.5), 2.7, at(rb + 34.4 + 1.35, sd * 5.1), G - 1.5, DS);
  // 真正画出来的地（小岛的网格一格 4.5 × 8 米，跟算出来的高低差到一米）：以前石阶照算出来的高度铺，有几段被草盖住，看起来像断掉
  const GY = (() => {
    const g = LAB.meshes[v][0].geometry, p = g.attributes.position, ix = g.index ? g.index.array : null, n = (ix ? ix.length : p.count) / 3, T = [];
    for (let t = 0; t < n; t++) { const [i, j, k] = [0, 1, 2].map((q) => (ix ? ix[t * 3 + q] : t * 3 + q)); if (labNear(v, (p.getX(i) + p.getX(j) + p.getX(k)) / 3, (p.getZ(i) + p.getZ(j) + p.getZ(k)) / 3, 13)) T.push([i, j, k].flatMap((q) => [p.getX(q), p.getY(q), p.getZ(q)])); }
    return (x, z, y0) => { for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of T) { const d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(d) < 1e-7) continue; const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / d, w = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / d; if (u >= -1e-4 && w >= -1e-4 && u + w <= 1.0001) return ay + (by - ay) * u + (cy - ay) * w; } return y0; };
  })();
  const NP = L.pts.length, HS = L.pts.map(([x, z, h], i) => {   // 每一点：整条路那么宽里最高、最低的地
    const q = L.pts[Math.min(NP - 1, i + 2)], o = L.pts[Math.max(0, i - 2)], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, nx = -(q[1] - o[1]) / l, nz = (q[0] - o[0]) / l; let hi = h, lo = h;
    for (const t of [-4, -2, 0, 2, 4]) { const y = GY(x + nx * t, z + nz * t, h); hi = Math.max(hi, y); lo = Math.min(lo, y); } return [hi, lo];
  });
  // 石板路：一级一级（每级最多高 0.42 m、最长 3 m），每级铺五块石板，两边矮石；每 26 m 一盏路灯，左右轮流
  let i0 = 0, since = 0, side = 1;
  for (let i = 1; i < NP; i++) {
    const A = L.pts[i0], B = L.pts[i], len = Math.hypot(B[0] - A[0], B[1] - A[1]); let hi = -1e9, lo = 1e9; for (let k = i0; k <= i; k++) { hi = Math.max(hi, HS[k][0]); lo = Math.min(lo, HS[k][1]); }
    if (len < 3 && hi - Math.min(HS[i0][0], HS[i][0]) < 0.42 && i < NP - 1) continue;
    const yaw = Math.atan2(B[1] - A[1], B[0] - A[0]), top = hi + 0.16, bot = lo - 1, mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], sx = -Math.sin(yaw), sz = Math.cos(yaw);
    box(len + 0.3, top - 0.03 - bot, 7, mid, bot, tone(PATH, 0.9), -yaw);
    for (let k = 0, t = -3.5; k < 5; k++) { const w = k === 4 ? 3.5 - t : 1.4 + 0.4 * (rj() - 0.5); fbox(len + 0.24, 0.1, w - 0.05, [mid[0] + sx * (t + w / 2), mid[1] + sz * (t + w / 2)], top - 0.08 + 0.02 * rj(), tone(PATH, 0.88 + 0.22 * rj()), -yaw); t += w; }
    for (const sd of [-1, 1]) { box(len + 0.3, top - bot + 0.2, 0.6, [mid[0] + sx * 3.8 * sd, mid[1] + sz * 3.8 * sd], bot, tone(CURB, 0.92 + 0.16 * rj()), -yaw); fbox(len + 0.34, 0.14, 0.74, [mid[0] + sx * 3.8 * sd, mid[1] + sz * 3.8 * sd], top + 0.2, tone(DL, 0.95 + 0.1 * rj()), -yaw); }
    since += len;
    if (since >= 26) { since = 0; side = -side; const q = [mid[0] + sx * 4.8 * side, mid[1] + sz * 4.8 * side], gy = GY(q[0], q[1], lo); lampAt(q, gy - 0.1, Math.max(4, top + 3.9 - gy)); }
    i0 = i;
  }
  // 码头：从岸边伸出去 30 m，铺石板、两边一道边石、系船柱，尽头两盏灯（城里的船从这里上岛）
  if (L.shore) {
    const [dx, dz] = L.dir, yaw = Math.atan2(dz, dx), Q = (t, o) => [L.shore[0] + dx * t - dz * o, L.shore[1] + dz * t + dx * o], CY = new THREE.CylinderGeometry(1, 1.08, 1, 10).translate(0, 0.5, 0), cyl = (r, h, [x, z], y, col) => fine.push({ geo: CY, pos: [x, y, z], scale: [r, h, r], col });
    box(32, 4.05, 6.5, Q(13, 0), -3, tone('#9A8B77', 0.9), -yaw);
    for (let i = 0; i < 20; i++) for (let j = 0, t = -2.9; j < 4; j++) { const w = j === 3 ? 2.9 - t : 1.45 + 0.4 * (rj() - 0.5); fbox(1.55, 0.1, w - 0.04, Q(-3 + 1.6 * (i + 0.5), t + w / 2), 1.02 + 0.015 * rj(), tone('#9A8B77', 0.88 + 0.22 * rj()), -yaw); t += w; }
    for (const sd of [-1, 1]) for (let i = 0; i < 16; i++) fbox(1.95, 0.3, 0.42, Q(-3 + 2 * (i + 0.5), sd * 3.08), 0.98, tone(CURB, 0.9 + 0.2 * rj()), -yaw);
    fbox(0.42, 0.3, 6.5, Q(28.8, 0), 0.98, tone(CURB, 1.02), -yaw);
    for (const t of [6, 14, 22, 27]) for (const sd of [-1, 1]) { const q = Q(t, 2.55 * sd); cyl(0.3, 0.14, q, 1.1, DD); cyl(0.2, 0.62, q, 1.2, DD); cyl(0.3, 0.15, q, 1.78, tone(DD, 1.25)); }   // 系船柱
    for (const sd of [-1, 1]) lampAt(Q(28.1, 2.4 * sd), 1.1, 4.2);
  }
  // 岛上的大石头（一半带青苔），不放在平台、路、码头上
  // 2026-12-23 重做：以前是十二面的积木，中心固定比地面高一点、没管斜坡，下坡那边整块悬空；现在跟着坡面斜放、四周都埋进土里，650 米内换有切面和青苔的那份
  const Rb = rng(v === 'low' ? 6201 : 6202), icoF = new THREE.IcosahedronGeometry(1, 4).attributes.position.array, icoN = new THREE.IcosahedronGeometry(1, 0).attributes.position.array, rocks = [];
  const LT = (() => { const g = LAB.meshes[v][0].geometry, p = g.attributes.position, ix = g.index ? g.index.array : null, n = (ix ? ix.length : p.count) / 3, o = new Float32Array(n * 9); for (let t = 0; t < n * 3; t++) { const q = ix ? ix[t] : t; o[t * 3] = p.getX(q); o[t * 3 + 1] = p.getY(q); o[t * 3 + 2] = p.getZ(q); } return o; })();
  const landAt = (x, z, R) => {   // (x, z) 附近 R 米真正画出来的地面高度
    const T = []; for (let o = 0; o < LT.length; o += 9) if (Math.min(LT[o], LT[o + 3], LT[o + 6]) < x + R && Math.max(LT[o], LT[o + 3], LT[o + 6]) > x - R && Math.min(LT[o + 2], LT[o + 5], LT[o + 8]) < z + R && Math.max(LT[o + 2], LT[o + 5], LT[o + 8]) > z - R) T.push(o);
    return (px, pz) => { for (const o of T) { const ax = LT[o], az = LT[o + 2], bx = LT[o + 3] - ax, bz = LT[o + 5] - az, cx = LT[o + 6] - ax, cz = LT[o + 8] - az, d = bx * cz - cx * bz; if (Math.abs(d) < 1e-7) continue; const u = ((px - ax) * cz - cx * (pz - az)) / d, w = (bx * (pz - az) - (px - ax) * bz) / d; if (u >= -1e-4 && w >= -1e-4 && u + w <= 1.0001) return LT[o + 1] + (LT[o + 4] - LT[o + 1]) * u + (LT[o + 7] - LT[o + 1]) * w; } return isletH(isl, px, pz); };
  };
  const boulder = (IP, k, x, y, z, sx, sy, sz, gx, gz, rot, moss, size) => {   // 一块石头：圆球切掉八个面、再加一点起伏；gx, gz＝坡度
    const r2 = rng(9100 + k), CUT = Array.from({ length: 8 }, () => { const a = r2() * 6.283, u = r2() * 1.7 - 0.7, q = Math.sqrt(Math.max(0, 1 - u * u)); return [Math.cos(a) * q, u, Math.sin(a) * q, 0.7 + 0.2 * r2()]; }), f = [r2() * 6, r2() * 6, r2() * 6], c = Math.cos(rot), n = Math.sin(rot);
    const at3 = (d) => { const l = Math.hypot(...d), q = d.map((t) => t / l); let R = 1; for (const [a, b, e, h] of CUT) { const t = q[0] * a + q[1] * b + q[2] * e; if (t * R > h) R = h / t; } R *= size * (1 + 0.05 * Math.sin(q[0] * 5.3 + f[0]) * Math.sin(q[1] * 4.7 + f[1]) + 0.035 * Math.sin(q[2] * 9.1 + f[2] + q[0] * 6)); const X = q[0] * R * sx, Z = q[2] * R * sz, wx = X * c + Z * n, wz = -X * n + Z * c; return [x + wx, y + q[1] * R * sy + gx * wx + gz * wz, z + wz]; };
    const N = IP.length / 3, P2 = new Float32Array(N * 3), N2 = new Float32Array(N * 3), V2 = new Float32Array(N * 3), c0 = new THREE.Color(moss ? '#88847B' : '#969189'), c1 = new THREE.Color('#64703C'), cc = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const d = [IP[i * 3], IP[i * 3 + 1], IP[i * 3 + 2]], h = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], a = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]], la = Math.hypot(...a), t1 = a.map((q) => q / la), t2 = [d[1] * t1[2] - d[2] * t1[1], d[2] * t1[0] - d[0] * t1[2], d[0] * t1[1] - d[1] * t1[0]], E = 0.05, mix = (t, s) => at3(d.map((q, m) => q + t[m] * E * s));
      const p = at3(d), a0 = mix(t1, -1), a1 = mix(t1, 1), b0 = mix(t2, -1), b1 = mix(t2, 1), u = a1.map((q, m) => q - a0[m]), w = b1.map((q, m) => q - b0[m]); let nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...nn) || 1; nn = nn.map((q) => q / l);
      if (nn[0] * (p[0] - x) + nn[1] * (p[1] - y) + nn[2] * (p[2] - z) < 0) nn = nn.map((q) => -q);
      P2.set(p, i * 3); N2.set(nn, i * 3); const m = smoothstep(0.45, 0.85, nn[1] + 0.18 * Math.sin(p[0] * 1.7 + f[0]) * Math.sin(p[2] * 2.1 + f[1])) * (moss ? 0.9 : 0.35), dk = 0.68 + 0.32 * smoothstep(-0.05, 0.35, (p[1] - y - gx * (p[0] - x) - gz * (p[2] - z)) / sy);
      cc.copy(c0).lerp(c1, m).multiplyScalar(dk); V2.set([cc.r, cc.g, cc.b], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P2, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N2, 3)); return { geo: g, pos: [0, 0, 0], vc: V2 };
  };
  for (let k = 0, n = 0; k < 900 && n < 48; k++) {
    const ang = Rb() * Math.PI * 2, rr = Math.sqrt(Rb()) * isl.R * 1.1, x = isl.x + Math.cos(ang) * rr, z = isl.z + Math.sin(ang) * rr, h = isletH(isl, x, z);
    if (h < 0.2 || h > G - 3 || Math.hypot(x - P.x, z - P.z) < rb + 45 || labNear(v, x, z, 10)) continue;
    const s = 1.5 + Rb() * 4.5, sx = s * (1 + Rb() * 0.6), sz = s * (1 + Rb() * 0.6), rot = Rb() * 6.28, moss = Rb() >= 0.5, land = landAt(x, z, sx + sz), D = s * 0.9, y0 = land(x, z), gx = (land(x + D, z) - land(x - D, z)) / (2 * D), gz = (land(x, z + D) - land(x, z - D)) / (2 * D);
    let lo = 0; for (let i = 0; i < 16; i++) { const a = i * 0.3927, u = Math.cos(a) * sx * 0.95, w = Math.sin(a) * sz * 0.95, wx = u * Math.cos(rot) + w * Math.sin(rot), wz = -u * Math.sin(rot) + w * Math.cos(rot); lo = Math.min(lo, land(x + wx, z + wz) - y0 - gx * wx - gz * wz); }   // 坡面不平：最凹的地方再往下坐
    const y = y0 + Math.max(lo, -s * 0.35) - s * 0.06; parts.push(boulder(icoN, k, x, y, z, sx, s * 0.72, sz, gx, gz, rot, moss, 0.9)); rocks.push(boulder(icoF, k, x, y, z, sx, s * 0.72, sz, gx, gz, rot, moss, 1));
    n++;
  }
  const mesh = new THREE.Mesh(mergeColored(parts), labStoneMat); mesh.castShadow = mesh.receiveShadow = true;
  { const f = new THREE.Mesh(mergeColored(fine), labStoneMat); f.castShadow = f.receiveShadow = true; f.visible = false; f.geometry.computeBoundingSphere(); scene.add(f); LAB_FINE.push([v, f, f.geometry.boundingSphere.center, f.geometry.boundingSphere.radius]); }
  { const f = new THREE.Mesh(mergeColored(rocks), labStoneMat); f.castShadow = f.receiveShadow = true; f.visible = false; f.geometry.computeBoundingSphere(); scene.add(f); LAB_FINE.push([v, f, f.geometry.boundingSphere.center, f.geometry.boundingSphere.radius]); }
  for (const q of [mesh, ...LAB_FINE.filter((e) => e[0] === v).map((e) => e[1])]) for (const k of ['normal', 'color']) once(q.geometry.attributes[k]);
  scene.add(mesh);
  return [mesh];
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
  const pillar = new THREE.Mesh(geo, airTop(pillarMaterial(P), P.ceil));   // 柱顶化在天光里（天花板已经融进天，不能一刀切）
  pillar.position.set(P.x, 0, P.z); pillar.castShadow = pillar.receiveShadow = true; scene.add(pillar);
  LAB.meshes[v].push(pillar, ...buildLabBase(v));
  }
}

// ---------- 夕暮沙滩的天然岩拱（参考手游 SAOIF；2026-12-24 重做，在 rockarch.js） ----------
await ARCH_READY; const ROCKARCH = buildRockArch({ TK, ARCH }); scene.add(ROCKARCH.obj);

EARLY(); await BOOT.step('正在放船…', 0.35);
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
  addRoute(new THREE.Vector3(PIER.x0 + PIER.len + 10, 0.7, PIER.z), new THREE.Vector3(-900, 0.7, -100), new THREE.Vector3(WG.x - 30, 0.7, WG.z + 30), '渡船', '#FFE2A8', 0.4);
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
const ISLET_HUT = (() => { const isl = islets.find((i) => i.id === 'conifer'), of = (k) => isl.huts.find((h) => h.kind === k), cab = of('cabin'), LH = landOf(isl.land, cab.x, cab.z, 75), H = (x, z) => LH(x, z) ?? isletH(isl, x, z); return buildIsletHut({ scene, TK, NIGHT, LAMP_WARM, cab, dock: of('dock'), top: H(cab.x, cab.z) + 6.5, H }); })();
const BOATS = (() => {
  // 2026-12-23 用户「你看看41层的船怎么做 我要全部模组都精细过他 比他好看」：船全部自己搭（boats.js）——
  //   单桅三角帆船、带遮阳篷的渡船、两种划桨小船，每艘漆色不同；靠岸的船用缆绳拴在木桩 / 墙上的铁环上
  //   每种四级（近看 1.3~2.8 万面、中 1~3 千、远 200~500、很远一百），全部一次绘制（BatchedMesh），镜头外的不画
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
  // 停在湖上的船离航线太近就往旁边挪（2026-12-23 检查：渡船每一趟都从一艘停着的帆船身上穿过去）；靠码头的、航线两头 60 米内的不动
  for (const b of fleet) if (b.kind === 'moored') for (const f of [ferry, hire]) for (let it = 0; it < 6; it++) {
    let d = 1e9, at = null; for (let k = 0; k <= 400; k++) { const p = f.curve.getPointAt(k / 400), e = Math.hypot(p.x - b.x, p.z - b.z); if (e < d) { d = e; at = p; } }
    if (d > 13 || [0, 1].some((e) => { const p = f.curve.getPointAt(e); return Math.hypot(p.x - b.x, p.z - b.z) < 60; })) break; const l = d || 1; b.x += ((b.x - at.x) / l) * (13.5 - d); b.z += ((b.z - at.z) / l) * (13.5 - d);
  }
  // 掉头时往湖里让一让（2026-12-23 检查：渡船船头长 9 米，原地转一圈船头会插进水门旁边的草坡）：两头各算一次——往水深的那边让，让几米整圈才碰不到岸和码头
  const landY = (x, z) => { const q = GATE_DRESS.quayDeck(x, z); return Math.max(groundH(x, z), q === null ? -99 : q, Math.abs(x - PIER.x0 - PIER.len / 2) < PIER.len / 2 && Math.abs(z - PIER.z) < PIER.w / 2 ? PIER.y : -99); };
  for (const f of [ferry, hire]) f.give = [0, 1].map((e) => {
    const P = f.curve.getPointAt(e), T = f.curve.getTangentAt(e ? 0.999 : 0.001), y0 = Math.atan2(T.x, T.z); let gx = 0, gz = 0, d = 0;
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, h = Math.max(-6, Math.min(4, landY(P.x + Math.cos(a) * 11, P.z + Math.sin(a) * 11))); gx -= Math.cos(a) * h; gz -= Math.sin(a) * h; }
    const L = Math.hypot(gx, gz) || 1; gx /= L; gz /= L;
    const hit = (go) => { for (let i = 3; i <= 33; i++) { const q = (i / 36) * Math.PI, s = Math.sin(q) * go, c = Math.cos(y0 + q), n = Math.sin(y0 + q); for (let j = 0; j <= 10; j++) for (const w of [-1.4, 1.4]) { const lz = (j - 4.7) * f.s, lx = w * f.s * (j > 7 ? (10.5 - j) / 3.5 : 1); if (landY(P.x + gx * s + lx * c + lz * n, P.z + gz * s - lx * n + lz * c) > -0.7) return true; } } return false; };
    while (d < 16 && hit(d)) d += 0.5; return [gx * d, gz * d];
  });
  const moving = fleet.filter((f) => f.kind !== 'moored');
  const BK = buildBoatKit(TK), hireBoat = hire, ferryBoat = ferry;
  const kindOf = (f, i) => (f === ferryBoat ? 'ferry' : f.sail ? 'sail' : i % 2 || f === hireBoat ? 'skiffA' : 'skiffB');
  // 靠码头的船：船身贴着码头边停（护舷垫刚好碰到墙）；划桨船原来缩成 0.75 倍，人站旁边太小，放大到 0.95
  const extra = [];   // 木桩、墙上的铁环：{ kind, x, y, z, ry }
  const lines = [];   // 缆绳：{ f 哪艘, a 岸上那头 [x, y, z], l 船上那头（船自己的座标） }
  fleet.forEach((f, i) => {
    f.k = kindOf(f, i); if (!f.sail) f.s = 0.95;
    if (f.kind !== 'moored') return;
    const sk = f.k !== 'sail', bow = sk ? [0, 0.72, 2.75] : [0, 1.12, 3.98], hb = sk ? 0.86 : 1.22;
    if (Math.abs(f.z - PIER.z) < PIER.w && f.x > PIER.x0 && f.x < PIER.x0 + PIER.len) {
      const sd = Math.sign(f.z - PIER.z), wz = PIER.z + sd * PIER.w / 2; f.yaw = Math.PI / 2; f.z = wz + sd * (hb * f.s + 0.2);
      const st = sk ? [sd > 0 ? 0.42 : -0.42, 0.7, -2.5] : [sd > 0 ? 0.66 : -0.66, 0.97, -3.6];   // 船头朝东（+x）时，船自己的 +x 是世界的 −z：靠墙那边
      for (const [dx, l] of [[(sk ? 3.6 : 4.9) * f.s, bow], [-(sk ? 3.3 : 4.5) * f.s, st]]) { extra.push({ kind: 'ring', x: f.x + dx, y: 1.75, z: wz, ry: sd > 0 ? 0 : Math.PI }); lines.push({ f, a: [f.x + dx, 1.64, wz + sd * 0.1], l }); }
    } else {
      const d = (bow[2] + 1.15) * f.s, px = f.x + Math.sin(f.yaw) * d + Math.cos(f.yaw) * 0.35, pz = f.z + Math.cos(f.yaw) * d - Math.sin(f.yaw) * 0.35;
      extra.push({ kind: 'pile', x: px, y: 0, z: pz, ry: i }); lines.push({ f, a: [px - Math.sin(f.yaw) * 0.16, 1.06, pz - Math.cos(f.yaw) * 0.16], l: bow });
    }
  });
  for (const [x, z] of (GATE_DRESS.quay || { piles: [] }).piles) extra.push({ kind: 'pile', x, y: 0.2, z, ry: x });   // 大台阶两边水里的系船桩
  const used = new Set([...fleet.map((f) => f.k), ...extra.map((e) => e.kind), 'line']), GL = [...used].map((k) => [k, BK.geo[k]]), allG = GL.flatMap(([, g]) => g);
  const ships = new THREE.BatchedMesh(fleet.length + extra.length + lines.length + 8, allG.reduce((n, g) => n + g.attributes.position.count, 0), allG.reduce((n, g) => n + g.index.count, 0), BK.mat), gid = {}, tc = new THREE.Color();
  for (const [k, g] of GL) gid[k] = g.map((o) => ships.addGeometry(o));
  // 多近换哪一级（米）：大船 34 / 110 / 320、小船 24 / 80 / 220、木桩铁环 14 / 50 / 120
  const LODD = { sail: [34, 110, 320], ferry: [40, 120, 340], skiffA: [24, 80, 220], skiffB: [24, 80, 220], pile: [14, 50, 120], ring: [10, 30, 80], line: [14, 40, 90] };
  const lodOf = (k, d2) => { const D = LODD[k]; return d2 < D[0] * D[0] ? 0 : d2 < D[1] * D[1] ? 1 : d2 < D[2] * D[2] ? 2 : 3; };
  // 换级：新的一级慢慢显出来、旧的一级借一个备用位子慢慢消失（颜色的第 4 格＝淡到几成，见 props.js 的 fadeGLSL）；细的换粗要多走一成（站在边界上不会来回闪）
  const SPARE = [], FADES = [], c4 = new THREE.Vector4(), lastC = new THREE.Vector3(), BFADE = 0.9; let quick = true;
  const setLod = (o, k, d2) => {
    let l = lodOf(k, d2); if (o.lod === l) return; if (o.lod < l && lodOf(k, d2 * 0.82) <= o.lod) return;
    const old = o.lod; ships.setGeometryIdAt(o.inst, gid[k][l]); o.lod = l; if (quick || d2 > 170 * 170 || o.fade || !SPARE.length) return;
    const sp = SPARE.pop(); ships.setGeometryIdAt(sp, gid[k][old]); ships.setVisibleAt(sp, true); o.fade = { o, sp, t: performance.now() / 1000 }; FADES.push(o.fade);
  };
  const stepFades = () => {
    const now = performance.now() / 1000;
    for (let i = FADES.length - 1; i >= 0; i--) {
      const f = FADES[i], e = (now - f.t) / BFADE, c = f.o.paint; c4.set(c.r, c.g, c.b, e >= 1 ? 1 : Math.max(0, Math.min(0.998, e))); ships.setColorAt(f.o.inst, c4);
      if (e >= 1) { ships.setVisibleAt(f.sp, false); SPARE.push(f.sp); f.o.fade = null; FADES.splice(i, 1); } else { c4.w += 2; ships.setColorAt(f.sp, c4); ships.getMatrixAt(f.o.inst, m); ships.setMatrixAt(f.sp, m); }
    }
  };
  fleet.forEach((f, i) => { f.inst = ships.addInstance(gid[f.k][3]); f.lod = 3; ships.setColorAt(f.inst, f.paint = new THREE.Color(PAINTS[f === ferryBoat ? 0 : (i * 5 + 1) % PAINTS.length])); });
  for (const e of [...extra, ...lines]) { e.inst = ships.addInstance(gid[e.kind || 'line'][3]); e.lod = 3; ships.setColorAt(e.inst, e.paint = new THREE.Color('#FFFFFF')); }
  for (let i = 0; i < 8; i++) { const sp = ships.addInstance(gid.line[3]); ships.setVisibleAt(sp, false); SPARE.push(sp); }
  for (const e of extra) ships.setMatrixAt(e.inst, new THREE.Matrix4().makeRotationY(e.ry).setPosition(e.x, e.y, e.z));
  ships.frustumCulled = false; ships.sortObjects = false; ships.name = 'boats'; scene.add(ships);
  // 尾浪：船尾一条散开的白沫＋两边斜着往外的一排排短浪，样子在 water.js（WAKE_FS）
  const wake = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 10, 24).rotateX(-Math.PI / 2).translate(0, 0, 0.5),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, visible: false }), moving.length);   // 材质由 WATER 装上
  wake.renderOrder = 3; wake.layers.set(1);
  wake.instanceMatrix.setUsage(THREE.DynamicDrawUsage); wake.frustumCulled = false; scene.add(wake);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), sc = new THREE.Vector3(), p = new THREE.Vector3(), tan = new THREE.Vector3();
  const t0 = performance.now();
  let tSim = null, seaAt = null;   // tSim＝检查用：指定一个时间（秒）；seaAt＝那里的水面多高、多斜（WATER 建好后接上）
  let wasMoor = null; const vA = new THREE.Vector3(), vX = new THREE.Vector3(), vY = new THREE.Vector3(), vZ = new THREE.Vector3();
  function place(f, t) {
    let x = f.x, z = f.z, yaw = f.yaw, heel = 0, go = 0, spd = 0;   // spd＝现在是全速的几成（白浪长短用）
    if (f.kind === 'loop') {
      const a = f.a0 + f.w * t;
      x = f.cx + Math.cos(a) * f.r; z = f.cz + Math.sin(a) * f.r;
      const vx = -Math.sin(a) * Math.sign(f.w), vz = Math.cos(a) * Math.sign(f.w);
      yaw = Math.atan2(vx, vz); heel = -0.08; go = spd = 1;   // 帆往右舷张开，船就往右舷歪
    } else if (f.kind === 'route') {
      const run = f.L / f.v, u = (t + f.t0) % f.T;   // 一趟：停 wait → 去 run → 停 wait → 回 run
      const A = Math.min(0.2, (f.v * 5) / f.L), ez = (q2) => { const k = 1 / (1 - A); spd = Math.min(1, q2 / A, (1 - q2) / A); return q2 < A ? (k * q2 * q2) / (2 * A) : q2 > 1 - A ? 1 - (k * (1 - q2) * (1 - q2)) / (2 * A) : k * (q2 - A / 2); };   // 前后各约 5 秒加速、减速
      const tu = (w) => { const q2 = Math.min(1, Math.max(0, (w - 4) / Math.min(14, f.wait - 8))); return q2 * q2 * (3 - 2 * q2) * Math.PI; };   // 停 4 秒以后开始掉头
      let s, turn = 0, end = -1;
      if (u < f.wait) { s = 0; end = 0; turn = Math.PI - tu(u); }
      else if (u < f.wait + run) { s = ez((u - f.wait) / run); go = 1; }
      else if (u < 2 * f.wait + run) { s = 1; end = 1; turn = tu(u - f.wait - run); }
      else { s = 1 - ez((u - 2 * f.wait - run) / run); go = 1; turn = Math.PI; }
      f.curve.getPointAt(s, p); f.curve.getTangentAt(Math.min(0.999, Math.max(0.001, s)), tan);
      x = p.x; z = p.z; yaw = Math.atan2(tan.x, tan.z) + turn;   // 回程时船头朝回去的方向
      if (end >= 0 && f.give) { const k = Math.sin(turn); x += f.give[end][0] * k; z += f.give[end][1] * k; }
      if (f.sail) heel = -0.035;
    }
    f.cur = { x, z, yaw, go, spd };
    const near = (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 < 500 * 500, H = seaAt && near ? seaAt(x, z, f.s * (f.sail ? 8 : 5.4)) : null, sy = Math.sin(yaw), cy = Math.cos(yaw);   // H＝[水面多高, 往 x 斜多少, 往 z 斜多少]
    e.set(0.014 * Math.sin(t * 1.1 + f.ph * 2) - (H ? Math.atan(H[1] * sy + H[2] * cy) : 0), yaw, heel + 0.024 * Math.sin(t * 0.9 + f.ph) + (H ? Math.atan(H[1] * cy - H[2] * sy) : 0));   // 照浪的斜度摇，再加一点点自己的晃
    q.setFromEuler(e);
    m.compose(p.set(x, H ? H[0] : 0.08 * Math.sin(t * 1.3 + f.ph), z), q, sc.set(f.s, f.s, f.s));
    return m;
  }
  function update() {
    const t = tSim !== null ? tSim : (performance.now() - t0) / 1000;
    let wi = 0;
    const now = wasMoor === null ? 'day' : state.time;   // 第一次更新时 state 还没建好
    BK.mat.userData.sail.value = now === 'night' ? 0.01 : now === 'dusk' ? 0.07 : 0.14;
    BK.mat.userData.lamp.value = now === 'night' ? 1.5 : now === 'dusk' ? 1.0 : 0.25;
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    let nearMoor = false;
    quick = wasMoor === null || tSim !== null || lastC.distanceToSquared(camera.position) > 2000; lastC.copy(camera.position);   // 刚开场、镜头一下子跳很远：直接换，不淡
    fleet.forEach((f) => {
      place(f, t);
      ships.setMatrixAt(f.inst, m);
      const d2 = (f.cur.x - cx) ** 2 + (f.cur.z - cz) ** 2 + cy ** 2; setLod(f, f.k, d2);
      if (f.kind === 'moored' && d2 < 100 * 100) { nearMoor = true; for (const l of lines) if (l.f === f) l.b = (l.b || new THREE.Vector3()).set(...l.l).applyMatrix4(m); }
      if (f.kind !== 'moored') {
        const c = f.cur, L = 30 * f.s * Math.max(0.001, c.spd), Wd = 21 * f.s;
        c.wakeL = L;
        // 白浪从船尾（船身中心往后 3.5 m）往后拖
        const aft = f.sail ? 3.5 : 2.4;
        m.compose(p.set(c.x - Math.sin(c.yaw) * aft * f.s, 0.06, c.z - Math.cos(c.yaw) * aft * f.s), q.setFromEuler(e.set(0, c.yaw + Math.PI, 0)), sc.set(Wd, 1, L));
        wake.setMatrixAt(wi++, m);
      }
    });
    wake.instanceMatrix.needsUpdate = true;
    // 缆绳跟着船晃（100 m 外就不更新、也不画）；木桩铁环换级
    if (nearMoor !== wasMoor || nearMoor) {
      for (const e of extra) setLod(e, e.kind, (e.x - cx) ** 2 + (e.z - cz) ** 2 + (e.y - cy) ** 2);
      for (const l of lines) {
        const d2 = (l.a[0] - cx) ** 2 + (l.a[2] - cz) ** 2 + (l.a[1] - cy) ** 2, on = !!l.b && d2 < 90 * 90; if (l.on !== on) { ships.setVisibleAt(l.inst, on); l.on = on; } if (!on) continue;
        setLod(l, 'line', d2); vA.set(...l.a); vZ.copy(l.b).sub(vA); vX.set(vZ.z, 0, -vZ.x).normalize(); vY.copy(vZ).cross(vX).normalize(); ships.setMatrixAt(l.inst, m.makeBasis(vX, vY, vZ).setPosition(vA));
      }
      wasMoor = nearMoor;
    }
    if (FADES.length) stepFades();
  }
  update();
  return {
    update, mesh: ships, wake, set sea(f) { seaAt = f; },
    // 检查用（_local/boats_check.cjs）：在时间 t 秒时每艘会动的船在哪里、朝哪里、开不开
    probe(t) { const keep = tSim; tSim = t; update(); const out = fleet.map((f) => ({ k: f.k, kind: f.kind, sail: f.sail, s: f.s, ...f.cur })); tSim = keep; update(); return out; },
    setTime(t) { tSim = t; },
    now: () => fleet.map((f) => ({ k: f.k, kind: f.kind, sail: f.sail, s: f.s, ...f.cur })),   // 现在每艘在哪（素材图鉴跟著拍）
    info: () => ({ total: fleet.length, loop: fleet.filter((f) => f.kind === 'loop').length, route: 2, ferryL: ferry.L, hireL: hire.L, ferryT: ferry.T, hireT: hire.T }),
  };
})();
window.__boatsProbe = (t) => BOATS.probe(t);
window.__boatsInfo = () => BOATS.info();
window.__boatsSetTime = (t) => BOATS.setTime(t);
window.__seaHot = (M) => WATER.hot(M);   // 改海的时候用：不用重开网页

EARLY(); await BOOT.step('正在點燈…', 0.1);
// ---------- 夜晚的灯光（2026-12-19 用户「2加」：加夜晚；照原作夜里主街那张 Salemburg_at_night.png）----------
// 不用真的点光源（几百盏会卡死），全部是假的，只在夜晚显示（都放在 nightGroup 里）：
//   ① 灯晕：每盏灯一团面朝镜头的光（Points，一次绘制）。离远了最小缩到 uMinPx 个像素，远处满山的灯就是一颗颗光点（原作夜景）
//   ② 光圈：灯下地面、壁灯后面的墙上各贴一片加亮的圆片（AdditiveBlending，InstancedMesh 一次绘制）
//   ③ 远处的窗灯：每栋楼亮着的窗各一颗小光点，只在远处显示；近处墙上画的窗自己会亮（facadeMaterial 的 uLit），两边交接的距离一样
//   ④ 转移门：石台外面那道深色圆环发淡青色的光
//   另外城里的横街、湖滨街每 30 m 一根路灯（白天也在，夜里才亮）
const nightGroup = new THREE.Group(); nightGroup.visible = false; scene.add(nightGroup);
const NIGHT_U = { uVH: { value: 1 }, uFog: { value: new THREE.Vector2(1e8, 2e8) } };   // 画面高几个像素、雾从多远到多远（每帧更新）
const POOL_GAIN = 0.42, HALO_GAIN = 0.72;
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
  const n = list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), nrm = new Float32Array(n * 2), c = new THREE.Color();
  list.forEach(([x, y, z, s, hex, nn], i) => { pos.set([x, y, z], i * 3); if (nn) nrm.set(nn, i * 2); if (Array.isArray(hex)) col.set(hex, i * 3); else { c.set(hex).convertLinearToSRGB(); col.set([c.r, c.g, c.b], i * 3); } size[i] = s; });   // 这个着色器不做色彩转换，颜色直接用屏幕上的值
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); g.setAttribute('aNrm', new THREE.BufferAttribute(nrm, 2));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uPxK: PXK, uVH: NIGHT_U.uVH, uFog: NIGHT_U.uFog, uMinPx: { value: minPx }, uFade: { value: new THREE.Vector2(...fade) }, uGain: { value: gain } },
    vertexShader: [
      'attribute vec3 aCol;', 'attribute float aSize;', 'attribute vec2 aNrm;',
      'uniform float uVH, uMinPx, uGain, uPxK;', 'uniform vec2 uFade, uFog;',
      'varying vec3 vCol;', 'varying float vDot;',
      'void main() {',
      '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
      '  float dist = max(-mv.z, 0.1);',
      '  float px = aSize * projectionMatrix[1][1] * uVH * 0.5 / dist;',          // 这团光在画面上几个像素宽（移轴镜头的投影矩阵已经算进去）
      '  float ps = clamp(px, uMinPx, 400.0) * uPxK; gl_PointSize = max(ps, 1.6);',   // uVH＝全精细时多高；走动时画面小一点，点也跟着小
      '  float mpp = 2.0 * dist / (projectionMatrix[1][1] * uVH);',               // 一个像素代表几米
      '  float a = uFade.y > 0.0 ? smoothstep(uFade.x, uFade.y, mpp) : 1.0;',
      '  a *= 1.0 - smoothstep(uFog.x, uFog.y, dist);',                            // 跟着雾淡掉
      '  a *= uFade.y > 0.0 ? 1.0 : 1.0 - 0.85 * smoothstep(0.16, 0.5, px / uVH);',   // 一团光占到画面高度六分之一以上就慢慢淡（2026-12-23：走过城门拱洞时，头顶那盏灯的光团会糊住整个画面）
      '  float mid = uFade.y > 0.0 ? 0.0 : smoothstep(45.0, 120.0, dist) * (1.0 - smoothstep(280.0, 520.0, dist));',
      '  a *= (1.0 - 0.5 * mid) * min(1.0, px / uMinPx);',                                             // 比最小点还小：撑成最小点，但调暗一点
      '  if (dot(aNrm, aNrm) > 0.5) { vec2 tc = cameraPosition.xz - (modelMatrix * vec4(position, 1.0)).xz; a *= smoothstep(0.02, 0.5, dot(aNrm, tc) / max(length(tc), 1.0)); }',   // 斜着看的窗：看得到的光本来就少
      '  a *= min(1.0, (ps * ps) / 2.56);',
      '  vCol = aCol * a * uGain * mix(vec3(1.0), vec3(1.0, 0.86, 0.66), mid);',
      '  vDot = 1.0 - smoothstep(uMinPx * 1.5, uMinPx * 5.0, px);',              // 只有几个像素大：画成实心光点（不然取到的都是柔光外圈很暗的部分，远处的灯看不见）
      '  gl_Position = projectionMatrix * vec4(mv.xyz * (1.0 - min(0.3, 0.3 * aSize / dist)), 1.0);',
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
  list.forEach(([x, y, z, nx, ny, nz, r, hex, k9 = 1], i) => {   // k9＝这一片亮几成
    q.setFromUnitVectors(Z, nv.set(nx, ny, nz).normalize());
    im.setMatrixAt(i, m.compose(p.set(x, y, z), q, s.set(2 * r, 2 * r, 1)));
    im.setColorAt(i, c.set(hex).multiplyScalar(gain * k9));
  });
  im.count = list.length; im.renderOrder = 3; im.computeBoundingSphere();
  return im;
}
// 城里的路灯：横街、湖滨街每 30 m 一根（左右轮流），立在路边往里 0.6 m（路上没有树、也不会插进房子）
{
  const lampPts = [];
  // 2026-12-22 道路检查：以前灯要避开路口、门口时沿「一小段直线」往前挪，路一弯灯就跑到路中间、草坡上（307 盏里 17 盏）。
  //   现在沿着路按米数挪（前后都找，挑最近的），再照真正的路边（TERR.roadInfo）移到「路边往里 0.6 m」；前后 13.5 m 都没有合适的地方就试对面，还是没有才不立
  const lampAt = (rd, cum, s, side) => {
    const P = rd.pts, n = P.length; if (s < 1 || s > cum[n - 1] - 1) return null; let k = 1; while (k < n - 1 && cum[k] < s) k++;
    const a = P[k - 1], b = P[k], L = cum[k] - cum[k - 1] || 1, u = (s - cum[k - 1]) / L, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, cx = a[0] + (b[0] - a[0]) * u, cz = a[1] + (b[1] - a[1]) * u;
    let off = rd.width / 2 - 0.6, x = 0, z = 0, ok = false;
    for (let q = 0; q < 5 && !ok; q++) {   // 照真正的路边左右移（路口张开、街尾收圆的地方，路比标准宽度宽 / 窄）
      x = cx - tz * off * side; z = cz + tx * off * side; const r = TERR.roadInfo(x, z); if (!r || r.R.rd !== rd) return null;
      const e = r.edge + 0.6; if (Math.abs(e) < 0.12) ok = true; else if ((off -= e) < 0.6) return null;
    }
    if (!ok) return null;
    const mx = cx - tz * (off + 1.9) * side, mz = cz + tx * (off + 1.9) * side;
    for (const dt of [0, -1.8, 1.8]) { const r = TERR.roadInfo(mx + tx * dt, mz + tz * dt); if (r && r.edge <= 1.3 && r.R.rd !== rd) return null; }   // 石阶 / 巷子接进来的口上、口的前后 1.8 m 不立（2026-12-21「楼梯的接口你全部拍照检查」）
    if (DOOR_PTS.some((d) => Math.hypot(d[0] - x, d[1] - z) < 2.6)) return null;   // 门口 2.6 m 内也不立灯
    return lampPts.some((p) => Math.hypot(p[0] - x, p[2] - z) < 9) ? null : [x, z];
  };
  let lampSkip = 0;
  for (const rd of lay.roads) {
    if (rd.kind !== 'street' && rd.kind !== 'lakeside') continue;
    const cum = [0]; for (let k = 1; k < rd.pts.length; k++) cum.push(cum[k - 1] + Math.hypot(rd.pts[k][0] - rd.pts[k - 1][0], rd.pts[k][1] - rd.pts[k - 1][1]));
    let since = 12, side = 1;
    for (let k = 1; k < rd.pts.length; k++) {
      const L = cum[k] - cum[k - 1]; if (!L) continue;
      for (let t = 0; t < L; t += 1) {
        if ((since += 1) < 30) continue;
        since = 0; side = -side; let c = null;
        for (let q = 0; q < 38 && !c; q++) c = lampAt(rd, cum, cum[k - 1] + t + (q % 2 ? 1 : -1) * Math.ceil((q % 19) / 2) * 1.5, q < 19 ? side : -side);
        if (c) lampPts.push([c[0], TERR.topY(c[0], c[1]), c[1]]); else lampSkip++;
      }
    }
  }
  NIGHT.lampSkip = lampSkip;
  const streetLampMat = new THREE.MeshStandardMaterial({ color: '#C98A4A', emissive: '#FFA348', emissiveIntensity: 0.6 });
  NIGHT.glowMats.push([streetLampMat, 0.6, 1.2]);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, 4.2, 6).translate(0, 2.1, 0), slateMat, lampPts.length);
  const heads = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.55), streetLampMat, lampPts.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), hs = new THREE.Vector3(0.42, 0.62, 0.42);
  lampPts.forEach(([x, y, z], i) => {
    posts.setMatrixAt(i, m.compose(p.set(x, y, z), q, one)); heads.setMatrixAt(i, m.compose(p.set(x, y + 4.5, z), q, hs));
    NIGHT.halos.push([x, y + 4.5, z, 3.4, LAMP_WARM, { k: 'street', s: 1.18, yaw: i * 2.1 }]);
  });
  for (const im of [posts, heads]) { im.castShadow = true; im.computeBoundingSphere(); scene.add(im); }
  NIGHT.streetLamps = lampPts.length;
  NIGHT.streetLampOld = { pts: lampPts, meshes: [posts, heads] };   // dress.js 把造型换成新的铸铁灯（位置、夜灯照这里的）；?nodress=1 时照旧画这两个
}
// ③ 远处的窗灯：照 facadeMaterial 一样排开间（两边各留 0.5 m、约 2.7 m 一间）、一样分层（每层多高照 houseFloors，窗中心在这层 0.57 高；坡下的地下室楼层没加）
const winList = [], WIN_G = [];   // WIN_G＝照得到门前地面的亮门、亮窗（lamp.js 的 winGround 用）
// 一扇窗的光：[光点几米, 颜色]。照墙上那一扇的灯（facadeMaterial 的「窗里的灯」）：烛光橙、暖黄、偏白，亮的、暗的、只有一盏桌灯
function winLook(b, fl, seed) {
  const l = fHash(b, fl, seed, 42), q = fHash(b, fl, seed, 43), k = fHash(b, fl, seed, 44), c = l < 0.38 ? [1, 0.32, 0.055] : l < 0.76 ? [1, 0.43, 0.11] : l < 0.92 ? [1, 0.57, 0.24] : [0.92, 0.72, 0.46], g = (0.4 + 1.0 * q * q) * (k < 0.26 ? 0.6 : k < 0.46 ? 0.65 : 1.15);
  return [0.9 + 0.75 * Math.sqrt(g), c.map((v) => v * Math.min(3.0, 0.45 + 2.0 * g))];
}
{
  const RW = rng(6301); let hi = -1;
  for (const h of lay.houses) {
    hi++;
    if (!h.floors) continue;
    const { g0, FH } = houseFloors(h), c = Math.cos(h.yaw), sn = Math.sin(h.yaw);
    for (const [ax, W] of [[0, h.w], [1, h.d]]) for (const sd of [-1, 1]) {
      const bays = Math.max(1, Math.floor((W - 1) / 2.7)), bw = (W - 1) / bays;
      for (let b = 0; b < bays && !h.gone; b++) for (let fl = 0; fl < 1; fl++) {   // 一楼的门和窗
        const s9 = HOUSE_FAC[hi * 3 + 2], cl = fHash(b, fl, s9, 0); if (cl > 0.8) continue; const wi = ax * 2 + (sd > 0 ? 0 : 1), dr = fl === 0 && doorIs(hi, wi, b); if (!dr && lowWin(hi, wi, b, fl) > 1) continue;
        const u = -W / 2 + 0.5 + (b + 0.5) * bw, hx = ax === 0 ? u : (sd * h.w) / 2, hz = ax === 0 ? (sd * h.d) / 2 : u, nx = ax === 0 ? -sd * sn : sd * c, nz = ax === 0 ? sd * c : sd * sn, x = h.x + hx * c - hz * sn, z = h.z + hx * sn + hz * c;
        const y = TERR.topY(x + nx * 0.9, z + nz * 0.9), wy = h.base + g0 + fl * FH + FH * (dr ? 0.62 : 0.55), wh = wy - y; if (wh < 0.5 || wh > 7.5) continue; const wb = fHash(b, fl, s9, 43), wm = fHash(b, fl, s9, 44);
        WIN_G.push({ x, z, nx, nz, w: dr ? 0.75 : 0.5, h: Math.max(0.9, Math.min(wh, 5.5)), y, I: (dr ? 12 : 9 * (0.6 + 0.8 * wb * wb) * (wm < 0.46 ? 0.6 : 1)) * (cl > 0.6 ? 0.7 : 1) });
      }
      for (let fl = 0; fl < h.floors; fl++) for (let b = 0; b < bays; b++) {
        const sd9 = HOUSE_FAC[hi * 3 + 2]; if (h.gone || fHash(b, fl, sd9, 0) > 0.8 || (fl === 0 && doorIs(hi, ax * 2 + (sd > 0 ? 0 : 1), b))) continue;   // 八成的窗亮：跟墙上画的是同一批（facadeMaterial 的 cell）
        { const wi = ax * 2 + (sd > 0 ? 0 : 1), y0 = fl * FH + (fl !== 0 && fHash(b, fl, HOUSE_FAC[hi * 3 + 2], 5) <= 0.12 ? 0.08 : FH * 0.3); if (lowWin(hi, wi, b, fl) > 1 || (y0 < bayGB(hi, wi, b, W, bw) + 0.2 && !(fl === 0 && doorIs(hi, wi, b)))) continue; }   // 埋在土里、墙上没画的窗：以前那里还是有一颗光点
        const u = -W / 2 + 0.5 + (b + 0.5) * bw, lx = ax === 0 ? u : sd * (h.w / 2 + 0.3), lz = ax === 0 ? sd * (h.d / 2 + 0.3) : u;
        winList.push([h.x + lx * c - lz * sn, h.base + g0 + fl * FH + FH * 0.57, h.z + lx * sn + lz * c, ...winLook(b, fl, sd9), ax === 0 ? [-sn * sd, c * sd] : [c * sd, sn * sd]]);
      }
    }
  }
  const vary = (w, i) => { const q = fHash(i % 977, i >> 5, 0.37, 43), l = fHash(i % 977, i >> 5, 0.37, 42), g = 0.5 + 0.75 * q; return [w[0], w[1], w[2], w[3] * (0.8 + 0.35 * q), [g, g * (0.36 + 0.14 * l), g * (0.08 + 0.12 * l)]]; };
  ABBEY_OBJ.wins.forEach((w, i) => winList.push(Array.isArray(w[4]) ? w : vary(w, i)));   // 修道院的窗
  for (const w of CASTLE_OBJ.wins) winList.push(w);   // 城堡亮着的窗（castle.js 算好，跟着色器同一套随机数）
  nightGroup.add(glowPoints(winList, { minPx: 2.0, fade: [0.3, 0.7], gain: 1.1 }));   // 接手距离跟墙上画的亮窗一样（facadeMaterial 的 nearL）
}
// 街道上的植物和小物（dress.js）：要在下面这行之前建——主街新路灯的灯晕、地上的暖光要先登记进 NIGHT.halos / NIGHT.ground；?nodress=1 关掉
EARLY(); await BOOT.step('正在擺花、掛旗子…', 0.6);
// 圣诞市集：摆在哪、挡哪里、几盏灯，开页时就算好；东西本身等画面稳了才在背后载（xpackGo）
const XPLAN = xpackPlan({ WG, PHI_A, PLAZA, topY: (x, z) => TERR.topY(x, z), half: FX_LEVEL < 2, none: LITE > 0, trees: LITE < 2 }); let XPACK = null, XLOST = false; for (const q of XPLAN.lamps) NIGHT.halos.push(q); PEOPLE.block(XPLAN.block);
for (const q of XPLAN.folk) { STILL.push(q.w); PEOPLE.stand(q.x, q.y, q.z, q.yaw, q.w.type, 0, '#6B4A38', '#3A3030'); }
const DRESS = buildDressing({ renderer, half: HALF, labV: () => LAB.v, gateD, scene, AWN_BAYS, forgetParts: PARTS.forget, lay, params, allHouses, houseFloors, HOUSE_FAC, HOUSE_GC, doorIs, doorDrop, DOOR_PTS, fHash, NIGHT, LAMP_WARM, addNightGround, SHADOW, streetLamps: NIGHT.streetLampOld, TK, quay: GATE_DRESS.quay, treeSwap: TREE_SWAP, treeWalls: TREE_WALLS, roadInfo: TERR.roadInfo });
PITS.n2 = PAVE.pitsFor(PITS, DRESS.bareTrees().map(([x, z]) => ({ x, z, s: 2.5, foot: [TERR.topY(x, z), ...Array.from({ length: 8 }, (_, i) => TERR.topY(x + Math.cos(i * 0.7854) * 0.675, z + Math.sin(i * 0.7854) * 0.675))] })), TERR); PAVE.freeEdge();   // 铺石的边界表：树坑都摆好就用不到了
SANTA_H.fn = roofMap(allHouses.filter((h) => !h.gone && h.w && h.top !== undefined).map((h) => ({ x: h.x, z: h.z, w: h.w, d: h.d, yaw: h.yaw, top: h.top, roof: roofH(h) })).concat([[UG, E_GATE + 21], [WG, 24]].map(([g, y]) => ({ x: g.x, z: g.z, w: AV_W + 34, d: 14, yaw: PHI_A + Math.PI / 2, top: y, roof: 0 }))), [[CASTLE.x, CASTLE.z, 62, CASTLE_Y1 + 30], [CASTLE.x, CASTLE.z, 16, CASTLE_Y1 + 78]]);
// 大圣诞树：位置和地上的光先登记（灯光图开页时就要算），树本身等画面稳了才在背后载
if (LITE < 2) placeTrees({ PLAZA, WG, PHI_A, groundH, NIGHT, warm: LAMP_WARM }); let XMAS = null;
const SNOW_LAMPS = NIGHT.halos.filter((h) => h[5] && h[5].k !== 'cyan');   // 雪花飘到灯旁边会被照亮
const CINEFX = buildCine({ scene, camera, renderer, params, fxLevel: FX_LEVEL, castle: [CASTLE.x, CASTLE_Y1 + 55, CASTLE.z], plaza: [PLAZA.x + 260, 60, PLAZA.z], lamps: () => SNOW_LAMPS });
window.__cineProbe = CINEFX.probe;
water.userData.noGI = true;   // 先算好的光；湖面自己有倒影，不接。?nogi＝关掉来比较
PARTS.setFlora(DRESS.flora, DRESS.U);   // 花箱和爬墙藤用同一张植物合图
ABBEY_OBJ.green(renderer, DRESS.flora, HALF);   // 城堡四周的叶子：从同一张大合图拍
window.__dressSpots = DRESS.spots; window.__dressBy = DRESS.byKind; window.__dressForce = DRESS.force; window.__dressHold = DRESS.hold; window.__dressMade = DRESS.made;   // 检查用：每种小东西摆在哪
window.__dressProbe = DRESS.probe;   // 检查用：摆了几样、现在几个三角面、重搭几次
for (const h of NIGHT.halos) if (!h[5]) h[5] = { k: 'glow' };
const LAMPS = buildLamps({ scene, renderer, NIGHT, houses: allHouses, main: [IC.x - 640, IC.z - 640, 1280], labV: () => LAB.v, depth: FX_LEVEL > 1, off: !!params.get('nolamps'), wins: WIN_G });
window.__lamps = LAMPS;
// 星星、星河：2026-12-24 起画在天空里（sky.js 的 stars）
{ // 转移门的圆环
  const [x, y, z, r] = NIGHT.ring;
  nightGroup.add(glowDecals([[x, y, z, 0, 1, 0, r, GATE_CYAN]], RING_TEX, 0.55));
}
// 测试用（_local/night_check.py）：夜晚的东西有没有开、各有几个
window.__nightProbe = () => ({
  time: state.time, on: nightGroup.visible, uLit: facadeU.uLit.value,
  halos: NIGHT.halos.length, pools: NIGHT.pools.length, ground: NIGHT.ground.length, groundOn: NIGHT_GROUND.uNGOn.value, wins: winList.length, streetLamps: NIGHT.streetLamps,
  glow: NIGHT.glowMats.map(([mm]) => mm.emissiveIntensity),
});

EARLY(); await BOOT.step('正在寫路牌…', 0.1);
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
  const cls = d.id === 'beach' || d.id === 'conifer' ? 'new' : /^(plaza|pier|labyrinth)$/.test(d.id) ? 'isl' : '';   // 绿＝补充提案、蓝＝别的岛、金＝本城
  addLabel(d.name, d.x, y, d.z, ['island'], cls);
}
addLabel('賽爾姆堡', IC.x, 300, IC.z, ['floor']);
addLabel('轉移門廣場', PLAZA.x, 20, PLAZA.z, ['floor'], 'small isl');
addLabel('迷宮區', PILLAR.x, CEILING * 0.6, PILLAR.z, ['floor'], 'isl');
addLabel('夕暮沙灘', ARCH.x - 120, 40, ARCH.z, ['floor'], 'new');
addLabel('針葉島', 900, 90, -240, ['floor'], 'new');
for (const r of routeMids) addLabel(r.text, r.x, 4, r.z, ['floor', 'island'], 'route');
// 斜看不标标签（2026-12-20 用户「斜看的时候不要标标签」）：以前斜看有 转移门广场 / 迷宫区 / 岩峰 / 城堡・尖塔群 / 亚丝娜的家 / 水门，都拿掉了
window.__labels = () => labels.map((l) => ({ text: l.el.textContent, views: [...l.views] }));   // 检查用（_local/ui_check.cjs ⑦：没有一个标签设定在斜看出现）

const tmp = new THREE.Vector3();
let labelFrame = 0;
// 标签互相让位：按顺序摆，撞到前面摆好的就试 上 / 下 / 右 / 左，挪开的标签不画指针
function updateLabels() {
  const placed = window.__uiBoxes ? window.__uiBoxes() : [], measure = labelFrame++ % 60 === 0;   // __uiBoxes：旗、钟、窗和门占的地方
  const hit = (b) => placed.some((o) => o.x0 < b.x1 && b.x0 < o.x1 && o.y0 < b.y1 && b.y0 < o.y1);
  for (const l of labels) {
    if (!l.views.includes(state.view)) { l.el.style.display = 'none'; continue; }
    tmp.copy(l.p).project(camera);
    if (tmp.z > 1 || tmp.x < -1.1 || tmp.x > 1.1 || tmp.y < -1.1 || tmp.y > 1.1) { l.el.style.display = 'none'; continue; }
    l.el.style.display = '';
    if (measure || !l.w) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
    const sx = (tmp.x * 0.5 + 0.5) * innerWidth, sy = (-tmp.y * 0.5 + 0.5) * innerHeight;
    const lift = l.el.classList.contains('route') ? 0 : 26, hw = Math.max(0, l.w / 2 - 16), tries = [];   // 一根针往上抬，撞到就再抬高一层、或往左右挪半块（针永远是直的）
    for (let k = 0; k < 6; k++) for (const dx of lift ? [0, hw, -hw] : [0]) tries.push([dx, -(lift + k * (l.h + 6))]);
    let pick = tries[0], box = null;
    for (const t of tries) {
      const b = { x0: sx + t[0] - l.w / 2 - 3, x1: sx + t[0] + l.w / 2 + 3, y0: sy + t[1] - l.h - 6, y1: sy + t[1] - 4 };
      if (!hit(b) && b.x0 >= 0 && b.x1 <= innerWidth) { pick = t; box = b; break; }   // 名字要整个在画面里，不切一半
    }
    if (!box) { l.el.style.display = 'none'; continue; }   // 真的没位置就先收起来，不叠在别人上面
    placed.push(box);
    l.el.classList.toggle('moved', pick !== tries[0]);
    l.el.style.left = (sx + pick[0]).toFixed(1) + 'px';
    l.el.style.top = (sy + pick[1]).toFixed(1) + 'px';
    if (l.ph !== pick[1]) { l.ph = pick[1]; l.el.style.setProperty('--h', -pick[1] + 'px'); l.el.style.zIndex = 400 + Math.round(pick[1]); } if (l.pd !== pick[0]) { l.pd = pick[0]; l.el.style.setProperty('--dx', pick[0] + 'px'); }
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
  scaleEl.querySelector('span').textContent = LANG === 'en' ? (m >= 1000 ? `${m / 1000} km` : `${m} m`) : m >= 1000 ? `${m / 1000} 公里` : `${m} 公尺`;
}

// ---------- 迷宫区换套：v＝'low'（天花板 450 m）或 'high'（1300 m） ----------
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
function setCeil(v) {
  LAB.v = v;   // 夜里的灯也换那一套（lamp.js 自己看 LAB.v）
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
  facadeU.uLit.value = name === 'dusk' ? 0.6 : name === 'night' ? 0.8 : 0;   // 黄昏六成、夜晚八成的窗户亮灯（2026-12-21 用户给的表；以前 0.16 / 0.5）
  // 窗灯颜色：夜里偏琥珀（原作）；0.9 那版被冲成米白色。远处平均亮度：黄昏照旧（亮窗比例 × 0.12），夜里压低（远处有光点）
  if (name === 'night') facadeU.uLitC.value.set(0.56, 0.27, 0.075); else facadeU.uLitC.value.set(0.75, 0.39, 0.135);
  facadeU.uLitFar.value = facadeU.uLit.value * (name === 'night' ? 0.03 : 0.12);
  facadeU.uSkyC.value.set(...SKY_REFL[name]); facadeU.uDayK.value = name === 'day' ? 1 : name === 'dusk' ? 0.5 : 0;   // 玻璃反出来的天空色；白天才有的边光、假影子
  facadeU.uSunW.value.set(...T.dir).normalize();   // 墙上画的零件影子照太阳的方向（FSHD_GLSL）
  CASTLE_OBJ.setTime(name);   // 城堡的窗灯、金色天使夜里亮
  hemi.intensity = T.hi * CINEFX.setTime(name, CLOUDS.env(name), sun.color, hemi.color);   // 环境反光、浮尘、花瓣、鸟
  treeTime(name);
  GI.setTime(name);           // 先算好的光：白天 / 黄昏各有一份弹过来的光，夜里只剩天光的明暗
  DRESS.setTime(name);        // 街上的花、树、旗：各时间的色调
  nightGroup.visible = name === 'night' && !params.get('nolamps');   // ?nolamps=1：检查用，只看窗灯（_local/night_check.py）
  LAMPS.setTime(name, T.dir);   // 灯：黄昏先点起来（光晕淡）、夜里全亮、白天只剩灯芯和玻璃
  for (const [mm, dayI, nightI] of NIGHT.glowMats) mm.emissiveIntensity = name === 'night' ? nightI : dayI;
  document.getElementById('timeBtn').textContent = TIME_LABEL[TIME_NEXT[name]]; window.dispatchEvent(new CustomEvent('f61time', { detail: name }));   // 按钮上写「按了会变成什么」
  const fg = (VIEWS[state.view] && VIEWS[state.view].fog) || T.fog || [1400, 5600];
  scene.fog = LOW_VIEWS.includes(state.view) ? new THREE.Fog(T.sky, fg[0], fg[1]) : noFog();
  const gd = T.glow || T.moon;   // 看得到的太阳 / 月亮
  sunGlow.visible = !!gd && LOW_VIEWS.includes(state.view);
  sunGlow.material.map = T.moon ? MOON_TEX : SUN_TEX; sunGlow.scale.setScalar(T.moon ? 620 : 900);
  if (gd) glowDir.set(...gd).normalize();
  SHADOW.reset(); CLOUDS.setTime(name); WATER.setTime(name); sandTime(name, T.dir); ROCKARCH.time(name);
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
// 步行 / 飞行时按视角按钮：先离开步行再换（2026-12-19 jeffery0103 在 PR #606 回报：以前只换视角，「島・鳥瞰」和「步行」两个按钮一起亮、
//   其实还在步行；鸟瞰把 camera.near 设成 5，步行时 5 m 内的墙和屋檐被切掉，看起来像镜头穿进房子）
document.querySelectorAll('#views button[data-view]').forEach((b) => b.addEventListener('click', () => { if (WALK.on) WALK.exit(); setView(b.dataset.view, true); }));   // true＝时间照现在的，不跟着换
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

EARLY(); await BOOT.step('正在找落腳的地方…', 0.1);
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
const HERO = buildHero({ scene, camera, params, lang: LANG, night: addNightGround, moon: TIMES.night.dir });   // 步行时跟在身后看的角色（?hero=0 关掉）
window.__heroProbe = HERO.probe;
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
  for (const h of allHouses) { if (h.gone) continue; const r = Math.hypot(h.w, h.d) / 2 + 1; addTo(h.x - r, h.z - r, h.x + r, h.z + r, { t: 0, h }); }
  for (const o of abbeySolids()) {   // 修道院的外墙、挡土墙、大门两座圆塔、门洞（2026-12-23：以前人可以直接穿过去）
    if (o[0] === 2) { addTo(o[1] - o[3] - 1, o[2] - o[3] - 1, o[1] + o[3] + 1, o[2] + o[3] + 1, { t: 2, x: o[1], z: o[2], r: o[3] }); continue; }
    const n = Math.max(1, Math.ceil(Math.hypot(o[3] - o[1], o[4] - o[2]) / G)), at = (k) => [o[1] + ((o[3] - o[1]) * k) / n, o[2] + ((o[4] - o[2]) * k) / n];   // 长的切成 20 m 一段（不然斜的那种会登记到一大片格子）
    for (let k = 0; k < n; k++) { const a = at(k), b = at(k + 1), m = o[5] + 1; addTo(Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m, { t: 1, a, b, r: o[5] }); }
  }
  for (const [x0, z0, x1, z1] of TERR.parSegs) addTo(Math.min(x0, x1) - 1, Math.min(z0, z1) - 1, Math.max(x0, x1) + 1, Math.max(z0, z1) + 1, { t: 1, a: [x0, z0], b: [x1, z1], r: 0.2 });   // 路边的矮墙、天阶的栏杆墙（2026-12-21：以前走路能穿过去）
  for (const s of RAMPARTS.wall) addTo(Math.min(s.a[0], s.b[0]) - 3, Math.min(s.a[1], s.b[1]) - 3, Math.max(s.a[0], s.b[0]) + 3, Math.max(s.a[1], s.b[1]) + 3, { t: 1, a: s.a, b: s.b, r: 1.6 });
  for (const t of [...lay.towers, ...RAMP_ENDS.towers, { x: WG.x - 22, z: WG.z + 2, r: 6.5 }, { x: WG.x + 22, z: WG.z + 2, r: 6.5 }]) addTo(t.x - t.r - 1, t.z - t.r - 1, t.x + t.r + 1, t.z + t.r + 1, { t: 2, x: t.x, z: t.z, r: t.r });
  // 树（2026-12-24）：树干挡人；针叶树的枝一直长到地面，连枝叶一起挡（靠路、靠房子的收小，不堵路）
  for (const [L, cone] of [[TREE_SWAP.round, false], [TREE_SWAP.con, true]]) for (const t of L) {
    if (t.gone || t.v) continue; const r0 = (cone ? 0.07 : 0.1) * t.s; let r = r0; if (cone) { const R = TERR.roadInfo(t.x, t.z), H = Math.abs(t.x) < 760 ? TERR.houseDist(t.x, t.z) : 9; r = Math.max(r0, Math.min(0.5 * t.s, R ? R.edge - 0.3 : 9, H - 1.1)); }
    addTo(t.x - r - 1, t.z - r - 1, t.x + r + 1, t.z + r + 1, { t: 2, x: t.x, z: t.z, r }); if ((cone ? r > 1.2 : t.s > 3) && (window.__treesFor = window.__treesFor || []).length < 8 && window.__treesFor.filter((q) => q[0] === +cone).length < 4) window.__treesFor.push([+cone, t.x, t.z, t.s]);   // 检查用：走过去会不会穿过树
  }
  for (const o of XPLAN.solids) {   // 圣诞市集的木摊、雪松、拱门柱脚……
    if (o[0] === 2) addTo(o[1] - o[3] - 1, o[2] - o[3] - 1, o[1] + o[3] + 1, o[2] + o[3] + 1, { t: 2, x: o[1], z: o[2], r: o[3], xm: 1 });
    else { const m = o[5] + 1; addTo(Math.min(o[1], o[3]) - m, Math.min(o[2], o[4]) - m, Math.max(o[1], o[3]) + m, Math.max(o[2], o[4]) + m, { t: 1, a: [o[1], o[2]], b: [o[3], o[4]], r: o[5], xm: 1 }); }
  }
  // 平台（盖在湖上、走得上去）：广场圆台、码头（码头从广场边往东伸出去，跟「广场」那段 plazaToWorld 一样）
  const deckAt = (x, z) => {
    if (STAIR_DECK) { const d = STAIR_DECK(x, z); if (d !== null) return d; }   // 亚丝娜家门前的平台和台阶
    { const d = GATE_DRESS.quayDeck(x, z); if (d !== null) return d; }           // 水门前的平台、码头台、下到水里的大台阶
    if (Math.hypot(x - PLAZA.x, z - PLAZA.z) <= PLAZA.r - 0.5) return PLAZA.y;
    if (x >= PLAZA.x + PLAZA.r - 3 && x <= PLAZA.x + PLAZA.r - 2 + PIER.len - 0.5 && Math.abs(z - PLAZA.z) <= PIER.w / 2 - 0.8) return PIER.y;
    return null;
  };
  const groundAt = (x, z) => {
    const d = deckAt(x, z); if (d !== null) return d;
    for (const q of islets) if (q.topH && (!q.v || q.v === LAB.v) && Math.abs(x - q.x) < q.R * 1.2 && Math.abs(z - q.z) < q.R * 1.2) { const y = q.topH(x, z); if (y !== null && y > 3) return y; }
    const g = Math.max(0, groundH(x, z)), road = TERR.onRoad(x, z), r = ringTopW(x, z);   // ringTopW：城堡脚下的岩坡比地形高半米到一米多，不算它脚会埋进草里
    if (!road && (g > 95 || (g > 66 && abbeyDist(x, z) < 26))) { const y = landTop(x, z); if (y > -1e8) return Math.max(y, r); }   // 城堡脚下、大山上：踩在看得到的那层地面上
    return Math.max(g + (road ? 0.35 : 0), r);
  };
  const dry = (x, z) => deckAt(x, z) !== null || groundH(x, z) > 0.3;   // 湖面是 0
  // 撞到就推出去（推最浅的那一边＝贴着墙滑）；跑两遍，墙角夹着也推得出去
  function collide(x, z) {
    for (let it = 0; it < 2; it++) for (const o of cells.get(Math.floor(x / G) + ',' + Math.floor(z / G)) || []) {
      if (o.xm && XLOST) continue;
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
  // (x, z) 有没有压在房子 / 城墙 / 塔楼里（留 0.3 m）：推墙推完再查一次——两栋房子只隔 0.6 m（比人宽 0.7 m 还窄）时，
  //   推出这栋又推进那栋，推两次推不干净，以前就卡进墙缝里（2026-12-19 walk_check 乱走抓到）
  function clearOf(x, z, RAD = 0.35) { if (treeHit(x, z, RAD)) return false; if (ROCKARCH.hit(x, z, RAD)) return false;
    for (const o of cells.get(Math.floor(x / G) + ',' + Math.floor(z / G)) || []) {
      if (o.xm && XLOST) continue;
      if (o.t === 0) {
        const h = o.h, c = Math.cos(h.yaw), s = Math.sin(h.yaw), dx = x - h.x, dz = z - h.z;
        if (Math.abs(dx * c + dz * s) < h.w / 2 + RAD - 0.05 && Math.abs(-dx * s + dz * c) < h.d / 2 + RAD - 0.05) return false;
      } else if (o.t === 1) {
        const vx = o.b[0] - o.a[0], vz = o.b[1] - o.a[1], L2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((x - o.a[0]) * vx + (z - o.a[1]) * vz) / L2));
        if (Math.hypot(x - o.a[0] - vx * t, z - o.a[1] - vz * t) < o.r + RAD - 0.05) return false;
      } else if (Math.hypot(x - o.x, z - o.z) < o.r + RAD - 0.05) return false;
    }
    return true;
  }
  // 城堡围起来、走不出来的那一片（2026-12-23 检查：鸟瞰点一下城堡、或飞到城堡上空按 F，人会站进空心的墙里面，四面是墙走不出来）
  //   从方框四边和大门口往里灌水（1 米一格），灌不到的＝封起来的。第一次用到才算
  const GATE_SPOT = [CASTLE.x + Math.cos(PHI_A) * 66, CASTLE.z + Math.sin(PHI_A) * 66];   // 大门前的天阶上
  let SHUT = null;
  function shut(x, z) {
    const n = 280, x0 = CASTLE.x - n / 2, z0 = CASTLE.z - n / 2, i0 = Math.floor(x - x0), j0 = Math.floor(z - z0);
    if (i0 < 1 || j0 < 1 || i0 >= n - 1 || j0 >= n - 1 || abbeyDist(x, z) > 45) return false;
    if (!SHUT) {
      const g = (SHUT = new Uint8Array(n * n)), q = [], put = (i, j) => { if (i < 0 || j < 0 || i >= n || j >= n || g[j * n + i]) return; const a = x0 + i + 0.5, b = z0 + j + 0.5; if (!dry(a, b) || !clearOf(a, b)) { g[j * n + i] = 2; return; } g[j * n + i] = 1; q.push(i, j); };
      for (let k = 0; k < n; k++) { put(k, 0); put(k, n - 1); put(0, k); put(n - 1, k); } put(Math.floor(GATE_SPOT[0] - x0), Math.floor(GATE_SPOT[1] - z0));
      while (q.length) { const j = q.pop(), i = q.pop(); put(i + 1, j); put(i - 1, j); put(i, j + 1); put(i, j - 1); }
    }
    // 旁边九格里有一格灌得到、而且直直走过去不撞墙＝走得出去
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { if (SHUT[j * n + i] !== 1) continue; const a = x0 + i + 0.5, b = z0 + j + 0.5; let ok = true; for (let k = 1; k <= 5 && ok; k++) ok = clearOf(x + ((a - x) * k) / 5, z + ((b - z) * k) / 5); if (ok) return false; }
    return true;
  }
  const tip = (t) => { const el = document.getElementById('toast'); if (!el) return; el.textContent = T(t); el.classList.add('show'); clearTimeout(tip.k); tip.k = setTimeout(() => el.classList.remove('show'), 2800); };
  const toGate = () => { enter([...GATE_SPOT, yawTo(...GATE_SPOT, CASTLE.x, CASTLE.z), undefined, 0.34], 'walk'); tip('城堡裡面沒有開放，先帶你到大門口'); };
  // 离 (x, z) 最近、能站的地方（不在湖里、不在墙里）：一圈圈往外找（每 2 m 一圈、每圈 24 个方向），maxR 内找不到回 null
  function standAt(x, z, maxR = 80) {
    if (shut(x, z)) return GATE_SPOT.slice();
    for (let r = 0; r <= maxR; r += 2) {
      for (let k = 0, n = r ? 24 : 1; k < n; k++) {
        const a = (k / n) * Math.PI * 2, cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
        if (!dry(cx, cz)) continue;
        const [px, pz] = collide(cx, cz);
        if (Math.hypot(px - cx, pz - cz) < 0.01 && dry(px, pz) && !shut(px, pz)) return [px, pz];
      }
    }
    return null;
  }
  // 太陡走不上去（2026-12-23 检查：从街上往挡土墙走，人先埋进墙里、再一下子被抬到 6～10 米高的墙顶）：一小步跳高 0.7 米以上，或前面半米升高 1.1 米以上（约 66 度）
  const tooSteep = (x, z) => { const dx = x - pos.x, dz = z - pos.y, L = Math.hypot(dx, dz); if (L < 1e-6) return false; const y = groundAt(pos.x, pos.y), k = Math.max(1, 0.5 / L); return groundAt(x, z) - y > 0.7 || groundAt(pos.x + dx * k, pos.y + dz * k) - y > 1.1; };
  // 被陡坡挡住时沿着墙脚滑：走的方向去掉「往上」那一份
  const along = (mx, mz) => { const L = Math.hypot(mx, mz) || 1, x = pos.x + (mx / L) * 0.45, z = pos.y + (mz / L) * 0.45, e = 0.4, gx = groundAt(x + e, z) - groundAt(x - e, z), gz = groundAt(x, z + e) - groundAt(x, z - e), g = Math.hypot(gx, gz); if (g < 0.3) return null; const tx = -gz / g, tz = gx / g, k = mx * tx + mz * tz; return Math.abs(k) < L * 0.08 ? null : [tx * k, tz * k]; };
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
      flyY = Math.min(ceilY(), Math.max(Math.max(groundAt(pos.x, pos.y), cragH(pos.x, pos.y, groundH(pos.x, pos.y))) + 1, flyY));   // 2026-12-21：岩峰上看得到的岩块比走路用的地面高几米，飞行不准钻进去
      eyeY = flyY;
    } else {
      if (len > 0.01) {
        const sp = (keys.has('shift') ? RUN : SPEED) * dt, nS = Math.max(1, Math.ceil(sp / 0.31)), fx = -Math.sin(yaw), fz = -Math.cos(yaw);   // 每小步最多 31 厘米（一秒 60 格时跑步刚好一步）：以前电脑慢的时候一步 1 米多，会直接穿过墙
        const mx = ((fx * f + rx * s) * sp) / nS, mz = ((fz * f + rz * s) * sp) / nS;
        // 湖里不去：整步走不过去就试试只走 x 或只走 z（贴着岸边滑）
        for (let kS = 0; kS < nS; kS++) for (let q = 0, go = [[mx, mz], [mx, 0], [0, mz]]; q < go.length; q++) {
          const [ax, az] = go[q], [nx, nz] = INDOOR ? INDOOR.collide(pos.x + ax, pos.y + az) : collide(pos.x + ax, pos.y + az);   // 屋里：室内墙和家具挡路
          // 屋外：不进湖、推完不能还压在墙里（本来就压着的话照走，才出得来）
          if (INDOOR ? INDOOR.free(nx, nz) : dry(nx, nz) && (clearOf(nx, nz) || !clearOf(pos.x, pos.y))) { if (!INDOOR && tooSteep(nx, nz)) { if (!q) { const t = along(mx, mz); if (t) go.splice(1, 0, t); } continue; } pos.set(nx, nz); break; }
        }
      }
      eyeY += ((INDOOR ? INDOOR.floorY : groundAt(pos.x, pos.y)) + EYE - eyeY) * Math.min(1, dt * 10);
    }
    camera.position.set(pos.x, eyeY, pos.y);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    // 有角色时：镜头从眼睛改到角色身后（屋里、飞行时照旧第一人称）
    SHADOW.foot = mode === 'walk'; HERO.place({ x: pos.x, y: eyeY - EYE, z: pos.y, yaw, pitch, third: mode === 'walk' && !INDOOR, run: keys.has('shift'), dt, clearOf, groundAt });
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
    if (document.pointerLockElement) document.exitPointerLock();   // 离开步行顺便放开滑鼠
    setMode('walk');
    document.body.classList.remove('walking');
    setView(before && VIEWS[before.view] ? before.view : 'island', true);
  }
  // 飞行 ↔ 步行：落地时落在脚下最近能站的地方（找不到就接着飞）
  function toggleFly() {
    if (INDOOR) return;   // 屋里不能飞
    if (!on) { enter([camera.position.x, camera.position.z, yaw, camera.position.y], 'fly'); return; }
    if (mode === 'walk') { flyY = eyeY; setMode('fly'); return; }
    if (shut(pos.x, pos.y)) { toGate(); return; }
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
    window.dispatchEvent(new CustomEvent('f61go', { detail: d.id }));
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
    if (shut(x, z)) { toGate(); return; }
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
    if (k === 'escape') {   // 锁着滑鼠时 Esc 只放开滑鼠（浏览器自己会放开；有的浏览器还会把这次 Esc 传进来），再按一次才离开步行
      const ML = window.__mouseLock;
      if (ML && (ML.locked() || ML.justReleased())) { ML.release(); return; }
      exit(); return;
    }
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
    enter, exit, travel, goto, toggleFly, standAt, shut, clearOf, dry, groundAt, deckAt,
    // 直接站到 (x, z)、朝 yw；y＝地板高度（null＝那里的地面）——进出亚丝娜家用
    teleport(x, z, yw, y, pt = 0) { pos.set(x, z); yaw = yw; pitch = pt; eyeY = (y === null ? groundAt(x, z) : y) + EYE; step(0); },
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
// 镜头附近真的草（grass.js）：哪里是草照画出来的地面那张网（石板几成、岩石几成、颜色），避开房子、墙、路、平台、花盆、树干、门口
const GRASS = buildGrass({
  scene, camera, renderer, flora: DRESS.flora, clock: DRESS.U ? DRESS.U.uDTime : { value: 0 }, half: FX_LEVEL < 2, small: HALF, params, terr: TERR, night: addNightGround,
  lands: [{ geo: ISLAND.meshes[0].geometry, idx: ISLAND.idx }, ...islets.filter((i) => i.kind !== 'sand').map((i) => ({ mesh: i.land, geo: i.land.geometry, isle: { x: i.x, z: i.z, R: i.R * 1.45 }, thin: i.kind === 'forest', lab: i.v || null }))],
  solid: (x, z) => !WALK.clearOf(x, z, 0.09) || TERR.houseDist(x, z) < 0.04,
  deck: (x, z, y) => { const d = WALK.deckAt(x, z); return d !== null && d > y - 0.3; },
  avoid: (x, z, y) => !!(LAB.v && Math.hypot(x - PILLARS[LAB.v].x, z - PILLARS[LAB.v].z) < 460 && labNear(LAB.v, x, z, 4.3)),
  feet: DRESS.feet ? [...DRESS.feet(), ...lay.trees.filter((t) => !t.gone).map((t) => [t.x, t.z, 0, 0.3, 0.3]), ...islets.flatMap((i) => [...i.trees.map((t) => [t.x, t.z, 0, 0.35, 0.35]), ...i.bush.map((t) => [t.x, t.z, 0, 0.55 * t.s, 0.55 * t.s])])] : [], doors: DOOR_PTS,
});
// 沙滩、岸边（sand.js）：沙丘草、贝壳海草石头漂木、脚印、贴地的影子
const SHORE = (() => {
  const wob = (a, b, n, w, s) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n, e = Math.sin(t * Math.PI) * w, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = (Math.sin(t * 7.1 + s) + 0.5 * Math.sin(t * 17.3 + s * 2)) * e; return [x - ((b[1] - a[1]) / l) * q, z + ((b[0] - a[0]) / l) * q]; });
  const trailsOf = (isl) => {   // 沙滩岛：沿着水边走半圈、从南岸翻过沙丘走到岩拱、树下绕一圈
    if (isl.kind !== 'sand') return []; const ring = (a0, a1, f, n) => Array.from({ length: n + 1 }, (_, k) => { const a = a0 + ((a1 - a0) * k) / n, r = isletShoreR(isl, a) * (f + 0.012 * Math.sin(a * 9) + 0.007 * Math.sin(a * 23)); return [isl.x + Math.cos(a) * r, isl.z + Math.sin(a) * r]; });
    const S = ring(1.75, 1.75, 0.93, 1)[0]; return [ring(0.35, 2.9, 0.925, 160), ring(3.6, 5.6, 0.94, 130), wob(archWorld(-3, 66), archWorld(-1, -62), 60, 3, 1), wob([-1764, -118], [-1772, -40], 34, 5, 3), wob([-1600, -196], [-1655, -96], 40, 8, 5), wob([-1600, -200], [-1612, -262], 24, 4, 2)];
  };
  const shoreWalk = (x0, x1, y0) => {   // 主岛城墙外：沿着沙滩走（高出水面 y0 米那一条）
    const out = []; for (let x = x0; x <= x1; x += 5) { let lo = -480, hi = -120; if (groundH(x, lo) < y0) continue; for (let n = 0; n < 14; n++) { const m = (lo + hi) / 2; if (groundH(x, m) > y0) lo = m; else hi = m; } out.push([x, lo + 0.7 * Math.sin(x * 0.11)]); } return out;
  };
  const at = ISLAND.meshes[0].geometry.attributes, land = (g) => ({ P: g.attributes.position.array, I: g.index.array, C: g.attributes.color.array, pv: g.attributes.aPave.array, rk: g.attributes.aRock.array });
  return buildShore({
    scene, camera, clock: DRESS.U ? DRESS.U.uDTime : null, half: FX_LEVEL < 2, params, night: addNightGround, free: (x, z) => WALK.clearOf(x, z, 0.12),
    lands: [{ key: 'main', seed: 4101, P: at.position.array, I: ISLAND.idx, C: at.color.array, pv: at.aPave.array, rk: at.aRock.array, yMax: 3.6, trails: [shoreWalk(-190, -52, 1.5), shoreWalk(34, 210, 1.6)], foot: (() => {
        const F = []; for (const w of RAMPARTS.wall) { const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L]; let n = w.out || [u[1], -u[0]]; if (!w.out && n[0] * ((w.a[0] + w.b[0]) / 2 - IC.x) + n[1] * ((w.a[1] + w.b[1]) / 2 - IC.z) < 0) n = [-n[0], -n[1]]; for (let d = 0.4; d < L; d += 1.3) { const x = w.a[0] + u[0] * d + n[0] * 1.6, z = w.a[1] + u[1] * d + n[1] * 1.6; if (Math.hypot(x - WG.x, z - WG.z) > 27) F.push([x, z, n[0], n[1]]); } }
        for (const t of RAMPARTS.towers) if (!t.gate) for (let a = 0, N = Math.round((t.r + 1) * 4.8); a < N; a++) { const c = Math.cos((a / N) * 6.2832), q = Math.sin((a / N) * 6.2832); if (c * (t.x - IC.x) + q * (t.z - IC.z) > -0.25 * Math.hypot(t.x - IC.x, t.z - IC.z)) F.push([t.x + c * (t.r + 1), t.z + q * (t.r + 1), c, q]); } return F;
      })() },   // foot＝城墙脚
      ...islets.filter((i) => !i.v).map((i, k) => ({ key: i.id, seed: 4200 + k, ...land(i.land.geometry), yMax: i.kind === 'sand' ? 1e9 : 3.4, isle: i.kind === 'sand', trees: i.kind === 'sand' ? i.trees.filter((t) => !t.gone) : [], trails: trailsOf(i), vis: () => i.land.visible }))],
  });
})();
window.__shore = SHORE;   // 检查用
window.__grass = GRASS;   // 检查用：现在画几丛、在哪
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
    scene.fog = noFog(); ceiling.visible = false; sunGlow.visible = false; nightGroup.visible = false;
    FX.pause(true); WATER.U.uReflK.value = 0; WATER.disc(); CLOUDS.mesh.visible = false; SHADOW.full();   // 第 7 段：照片不要暗角、AO、倒影、云；阴影盖整座岛
    renderer.setPixelRatio(1); renderer.setSize(PW, PH, false);
    MTN.sun(sun.position, sun.target.position); ABBEY_OBJ.update(camera, performance.now() / 1000);   // 城堡、大山自己的那张影子也要换成白天的方向（以前黄昏 / 夜晚第一次开地图，照片里城堡的影子朝另一边）
    renderer.render(scene, cam);
    FX.pause(false); WATER.fan();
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
  const photo = () => dlg.classList.contains('photo'), LIM = () => (photo() ? [0, 0, PW, PH] : [...toPx(-2750, -3470), ...toPx(2750, 2030)]);   // 可以拖到哪里：照片＝那张照片；航海图＝整层
  const fitScale = () => { const [a, b, c, d] = LIM(); return photo() ? Math.min(view.clientWidth / PW, view.clientHeight / PH) : Math.min(view.clientWidth / (c - a), view.clientHeight / (d - b)); };
  function apply() {
    const f = fitScale(); s = Math.max(f, Math.min(f * 20, s));
    // 不让地图整个拖出视窗外
    const L = LIM(), w = (L[2] - L[0]) * s, h = (L[3] - L[1]) * s, vw = view.clientWidth, vh = view.clientHeight;
    tx = (w <= vw ? (vw - w) / 2 : Math.min(0, Math.max(vw - w, tx + L[0] * s))) - L[0] * s;
    ty = (h <= vh ? (vh - h) / 2 : Math.min(0, Math.max(vh - h, ty + L[1] * s))) - L[1] * s;
    inner.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
    for (const el of marks.children) el.style.transform = `translate(-50%, -50%) scale(${1 / s})` + (el.dataset.dy ? ` translateY(${el.dataset.dy})` : '');   // dy：往下挪（画面上的像素，不跟着缩放）
    placeMe(); window.dispatchEvent(new CustomEvent('f61map', { detail: { s, tx, ty } }));   // 界面照这个摆名字、比例尺、右上角小图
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
    dlg.showModal(); dlg.focus();   // 不要一打开就框住 1 号
    if (!made) snapshot();
    s = fitScale(); tx = ty = 0; apply();
    locate();   // 一打开就看得到自己在哪（没走路时是镜头对着的地方，也就是整座岛）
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
    open, close, apply() { if (dlg.open) apply(); }, update() { if (dlg.open) placeMe(); },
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
// 步行 / 飞行时点画面锁定滑鼠（2026-12-19 jeffery0103 在 PR #606 的建议，比较像一般桌机游戏）：
//   用滑鼠点一下（没拖动）就锁住，移动滑鼠＝转头；Esc 先放开滑鼠，再按一次 Esc 才离开步行。手机（触控）和按住拖动照旧
const MOUSE_LOCK = (() => {
  let tap = null, releasedAt = -1e9;
  const locked = () => document.pointerLockElement === canvas;
  canvas.addEventListener('pointerdown', (e) => { tap = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
  canvas.addEventListener('pointerup', (e) => {
    const t = tap; tap = null;
    if (!t || !WALK.on || locked() || document.body.classList.contains('clean')) return;
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) >= 6 || performance.now() - t.t >= 400) return;   // 拖动、按久了不算
    try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* 浏览器不给锁就照旧拖动 */ }
  });
  document.addEventListener('mousemove', (e) => { if (locked() && WALK.on) WALK.look(e.movementX, e.movementY); });
  document.addEventListener('pointerlockchange', () => { if (!locked()) releasedAt = performance.now(); document.body.classList.toggle('mouselock', locked()); });
  return { locked, justReleased: () => performance.now() - releasedAt < 400, release() { if (locked()) document.exitPointerLock(); } };
})();
window.__mouseLock = MOUSE_LOCK;
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (WALK.on) return;   // 步行时不缩放
  const off = camera.position.clone().sub(state.target).multiplyScalar(Math.exp(e.deltaY * 0.001));
  const len = off.length(); if (len < 40) off.setLength(40); if (len > 11000) off.setLength(11000);
  camera.position.copy(state.target).add(off);
}, { passive: false });
addEventListener('resize', () => { applyLens(); renderer.setSize(innerWidth, innerHeight, false); });

EARLY(); await BOOT.step('正在調光…', 0.2);
// ---------- 贴地画质（2026-12-19 第 7 段，对照第 41 层）：后处理、湖面倒影和波光、云 ----------
// 后处理用 three.js r187 自带的那套（建 renderer 时 outputBufferType: HalfFloatType）：整个画面先画进一张高精度离屏图
//   （4 倍多重采样抗锯齿），跑完下面这个「效果」，three.js 自己再做 ACES 色调映射、转 sRGB 画到画面上。效果里做三件事：
//   ① 环境光遮蔽（AO，只有 FX_LEVEL 2）：半大小；从深度图算出每一点的位置和朝向，在周围转一圈取 8 个点，被挡住多少就暗多少
//      （墙脚、屋檐下、窄巷子、窗洞变暗，立体感出来）。半径贴地 2 m、鸟瞰 6 m；远处淡掉（远处深度不准，会花）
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
  // 白天的调色（对照第 41 层）：AO 暗的地方偏蓝、暗部偏蓝紫、亮部偏暖、彩度加一点、暗角减轻；黄昏和夜晚都是中性值（不变）
  // 2026-12-24 洗片：con＝[对比, 以多亮为中心, 亮部收多少, 暗部抬多少]、gb＝[荧光绿收几成, 塑料蓝收几成]、ae＝自动曝光 [目标亮度, 补几成, 最少几倍, 最多几倍]（试色工具 _local/r14/tools/grade.py 的 film）
  const GRADE = {
    day: { ao: [0.9, 0.95, 1.0], sh: [0.94, 1.0, 1.07], hi: [1.07, 1.0, 0.9], sat: 1.07, vig: 0.25, con: [1.1, 0.2, 0.06, 1], gb: [0.7, 0.5], ae: [0.215, 0.42, 0.92, 1.55] },
    dusk: { ao: [1, 1, 1], sh: [0.95, 0.99, 1.08], hi: [1.04, 1.0, 0.95], sat: 1.04, vig: 0.34, con: [1.05, 0.18, 0, 1], gb: [0.35, 0], ae: [0.16, 0.45, 0.95, 1.5] },
    night: { ao: [1, 1, 1], sh: [0.97, 1.0, 1.05], hi: [1.03, 1.0, 0.96], sat: 1.02, vig: 0.34, con: [1.04, 0.18, 0, 1], gb: [0.6, 0], ae: [0.03, 0.2, 1.0, 1.18], pk: 1 },
  };
  const BLOOM = { day: [1.5, 0.07], dusk: [1.3, 0.08], night: [0.6, 0.26] };
  // 电影感（2026-12-20 用户「我要的是电影级的特效质感」）：只有 FX_LEVEL 2（电脑）才开；?cine=0 整包关掉（对照用）
  //   rays＝光柱 [多亮的地方算光源（色调映射之前）, 强度]：从太阳 / 月亮在画面上的位置往外拉，被房子、拱门挡住的地方留下一道道暗条
  //   dof＝景深 [强度, 最多糊几个像素（按 1080 高算）]：对焦在画面中间那一点（慢慢跟过去），离对焦点越远越糊；净景 / 取景时加倍
  //   grain＝胶片颗粒；ca＝画面边上红蓝错开一点点（镜头色散）；streak＝很亮的灯横向拉出一道光（宽银幕镜头的样子）
  const CINE_ON = FX_LEVEL > 1 && params.get('cine') !== '0';
  const CINE = {
    day: { rays: [1.25, 0.2], dof: [0.3, 4.5], grain: 0.022, ca: 0.0004, streak: 0.0 },
    dusk: { rays: [0.95, 0.55], dof: [0.38, 5], grain: 0.03, ca: 0.0005, streak: 0.05 },
    night: { rays: [0.4, 0.3], dof: [0.38, 5], grain: 0.04, ca: 0.0005, streak: 0.09 },
  };
  let dofBoost = 1;   // 净景 / 取景时调大（FX.dof(k)）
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
  const aoA = mkRT(), aoB = mkRT(), haloRT = mkRT();
  const uS = { value: new THREE.Vector2(1, 1) }, uSm = { value: new THREE.Vector2(1, 1) }, uShp = { value: 0 };   // 场景画在左下角几成的一块里（res.js）
  const zMat = mat(/* glsl */`
    #include <packing>
    uniform sampler2D tDepth; uniform float uNear, uFar; uniform vec2 uS;
    varying vec2 vUv;
    void main() {
      float d = texture2D(tDepth, vUv * uS).r;
      gl_FragColor = vec4(d >= 0.99999 ? -1e6 : perspectiveDepthToViewZ(d, uNear, uFar), 0.0, 0.0, 1.0);   // 天空记成 -100 万米
    }`, { tDepth: { value: null }, uNear: { value: 1 }, uFar: { value: 2 }, uS });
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
    uniform sampler2D tColor; uniform vec2 uTexel, uS; uniform float uTh;
    varying vec2 vUv;
    void main() {
      vec3 c = 0.25 * (texture2D(tColor, (vUv + uTexel * vec2(-1.0, -1.0)) * uS).rgb + texture2D(tColor, (vUv + uTexel * vec2(1.0, -1.0)) * uS).rgb
                     + texture2D(tColor, (vUv + uTexel * vec2(-1.0, 1.0)) * uS).rgb + texture2D(tColor, (vUv + uTexel * vec2(1.0, 1.0)) * uS).rgb);
      c = min(max(c, vec3(0.0)), vec3(6.0e4));   // 坏掉的点当成 0，不发光（不然一个点会抹成一大团紫色）
      float l = max(c.r, max(c.g, c.b)), k = uTh * 0.5;
      float soft = clamp(l - uTh + k, 0.0, 2.0 * k); soft = soft * soft / (4.0 * k + 1e-4);
      gl_FragColor = vec4(min(c * max(soft, l - uTh) / max(l, 1e-4), vec3(6.0)), 1.0);   // 软门槛（不会一下子跳亮）；太亮的压住（不然一个像素炸成一大片）
    }`, { tColor: { value: null }, uTexel: { value: new THREE.Vector2() }, uTh: { value: 1 }, uS });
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
  // ---- 电影感：光柱、对焦 ----
  // 光柱：1/4 大小。每个像素朝太阳在画面上的位置走 28 步，把路上「又远又亮」的地方加起来（越远的越不算）；
  //   近处的房子、拱门挡在中间 → 那一条就暗，亮的地方从缝里漏出来成一道道光
  const raysRT = mkRT(), focusA = mkRT(), focusB = mkRT();
  let focusCur = focusA, focusPrev = focusB;
  const raySrcRT = mkRT(), raySrcMat = mat(/* glsl */`
    uniform sampler2D tColor, tZ; uniform vec2 uPx, uS; uniform float uTh, uFar0; varying vec2 vUv;
    vec3 one(vec2 q) { float dist = -texture2D(tZ, q).r; vec3 c = max(texture2D(tColor, q * uS).rgb, vec3(0.0)); float l = max(c.r, max(c.g, c.b)); return min(c, vec3(5.0)) * max(0.0, l - uTh) / max(l, 1e-3) * smoothstep(uFar0, uFar0 * 2.5, dist); }
    void main() { gl_FragColor = vec4(0.25 * (one(vUv + uPx * vec2(-1.0, -1.0)) + one(vUv + uPx * vec2(1.0, -1.0)) + one(vUv + uPx * vec2(-1.0, 1.0)) + one(vUv + uPx)), 1.0); }`, { tColor: { value: null }, tZ: { value: zRT.texture }, uPx: { value: new THREE.Vector2() }, uTh: { value: 1 }, uFar0: { value: 120 }, uS });   // 光柱的光从哪来：又远又亮的地方（1/4 大小）
  const raysMat = mat(/* glsl */`
    uniform sampler2D tSrc; uniform vec2 uSun; uniform float uAspect;
    varying vec2 vUv;
    void main() {
      vec2 d = uSun - vUv; d.x *= uAspect; float len = length(d); d.x /= uAspect;
      vec2 stepv = d * min(1.0, 0.75 / max(len, 1e-3)) / 28.0;   // 最多走画面高度的四分之三
      float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      vec2 uv = vUv + stepv * jit; vec3 acc = vec3(0.0); float w = 1.0;
      for (int i = 0; i < 28; i++) {
        vec2 q = clamp(uv, vec2(0.001), vec2(0.999));
        acc += texture2D(tSrc, q).rgb * w;
        w *= 0.955; uv += stepv;
      }
      gl_FragColor = vec4(acc / 28.0, 1.0);
    }`, { tSrc: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1 } });
  // 对焦：一张 1×1 的小图记着「现在对焦在几米」，每帧往画面中间偏下那一点的距离靠过去一点（慢慢跟焦，不会一跳一跳）
  const focusMat = mat(/* glsl */`
    uniform sampler2D tZ, tPrev; uniform float uK;
    void main() {
      float z = 0.0;
      for (int i = 0; i < 5; i++) z += clamp(-texture2D(tZ, vec2(0.5, 0.46) + vec2(float(i - 2) * 0.02, 0.0)).r, 1.5, 400.0);
      float prev = texture2D(tPrev, vec2(0.5)).r;
      float f = mix(prev, z / 5.0, uK);
      gl_FragColor = vec4(f, f, f, 1.0);
    }`, { tZ: { value: zRT.texture }, tPrev: { value: null }, uK: { value: 1 } });
  let focusInit = false;
  const sunV = new THREE.Vector3(), camF = new THREE.Vector3();
  // ---- 自动曝光（2026-12-24 第十批：先算好的光让窄巷变暗，像电影摄影机一样慢慢适应）：画面上 12×8 个点、中间算重一点，取对数平均 → 离目标多远补几成；跟前一帧慢慢混 ----
  let expA = mkRT(), expB = mkRT(), expAt = 0; const aeOn = params.get('ae') !== '0';
  const expMat = mat(/* glsl */`
    uniform sampler2D tColor, tPrev; uniform vec4 uKey; uniform vec2 uS; uniform float uK; varying vec2 vUv;
    void main() {
      float s = 0.0, w = 0.0;
      for (int j = 0; j < 8; j++) for (int i = 0; i < 12; i++) { vec2 p = (vec2(float(i), float(j)) + 0.5) / vec2(12.0, 8.0), q = p - 0.5; float g = exp(-dot(q, q) * 4.0); s += g * log(clamp(dot(texture2D(tColor, p * uS).rgb, vec3(0.2126, 0.7152, 0.0722)), 0.003, 2.5)); w += g; }
      gl_FragColor = vec4(mix(texture2D(tPrev, vec2(0.5)).r, clamp(pow(uKey.x / exp(s / w), uKey.y), uKey.z, uKey.w), uK), 0.0, 0.0, 1.0);
    }`, { tColor: { value: null }, tPrev: { value: null }, uKey: { value: new THREE.Vector4(0.2, 0, 1, 1) }, uK: { value: 1 }, uS });
  // ---- ③ 合成 ----
  const compMat = mat(/* glsl */`
    uniform sampler2D tColor, tAO, tBloom, tZ, tRays, tFocus, tStreak; uniform vec4 uCon; uniform vec2 uGB; uniform sampler2D tExp; uniform float uAE; uniform float uAO, uBloom, uVig, uSat, uRays, uDof, uDofPx, uGrain, uCA, uStreak, uT; uniform vec3 uAOTint, uShT, uHiT, uRayC; uniform vec2 uRes;
    varying vec2 vUv;${RES_GLSL}
    // 照真镜头的算法（跟 1/距离 的差成正比）：对焦在几米外的近物时背景糊得多；对焦在远处时几十米外的东西都清楚，只有贴脸的才糊
    uniform float uPurk; uniform float uDofFar; uniform sampler2D tHalo; uniform float uHalo;
    #define CA2(q) (0.5 * (TC((q) + p2) + TC((q) + vec2(p2.x, -p2.y))))
    float coc(float z, float zf) { return clamp(uDof * 8.0 * abs(1.0 / max(z, 0.5) - 1.0 / zf), 0.0, 1.4) * (z > zf ? uDofFar : 0.4); }   // 近处只糊四成（2026-12-24 随机抽点：墙、地、人糊得看不清）
    void main() {
      vec2 q0 = vUv - 0.5;
      vec3 c = uShp > 0.001 ? upc(vUv) : TC(vUv);
      if (uCA > 0.0 && dot(q0, q0) > 0.1) {   // 镜头色散：越靠画面边上，红、蓝两色错开越多（中间不动；看不出来的地方不算，省显卡）
        vec2 off = q0 * (dot(q0, q0) - 0.1) * uCA * 4.8;
        vec2 p2 = 0.5 / (uRes * uS); vec3 m0 = CA2(vUv); c.r = max(0.0, c.r + CA2(vUv + off).r - m0.r); c.b = max(0.0, c.b + CA2(vUv - off).b - m0.b);   // 先抹平一格再错开：换级用的点阵不会变成一片紫（2026-12-24）
      }
      if (uDof > 0.0) {   // 景深
        float zf = texture2D(tFocus, vec2(0.5)).r, zc = min(-texture2D(tZ, vUv).r, 4000.0);
        float rad = coc(zc, zf) * uDofPx;
        if (rad > 0.7) {
          vec2 px = 1.0 / uRes; vec3 acc = c; float ws = 1.0;
          float a0 = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          for (int i = 0; i < 14; i++) {
            float a = a0 + float(i) * 2.3999632, r = sqrt((float(i) + 0.5) / 14.0) * rad;
            vec2 uv = vUv + vec2(cos(a), sin(a)) * r * px;
            float zs = min(-texture2D(tZ, uv).r, 4000.0);
            float w = (zs < zc - 0.4 && coc(zs, zf) * uDofPx < 0.7) ? 0.04 : 1.0;   // 前面清楚的东西不要糊进后面
            acc += TC(uv) * w; ws += w;
          }
          c = acc / ws;
        }
      }
      float ao = mix(1.0, texture2D(tAO, vUv).r, uAO);
      c *= mix(uAOTint, vec3(1.0), ao) * ao;
      c += texture2D(tBloom, vUv).rgb * uBloom;
      if (uHalo > 0.5) c += texture2D(tHalo, vUv).rgb;   // 灯的光晕（lamp.js）
      if (uRays > 0.0) {   // 光柱（1/4 大小的图，取 4 点抹匀）
        vec2 rp = 2.0 / uRes;
        vec3 ry = texture2D(tRays, vUv + rp * vec2(1.0, 1.0)).rgb + texture2D(tRays, vUv + rp * vec2(-1.0, 1.0)).rgb + texture2D(tRays, vUv + rp * vec2(1.0, -1.0)).rgb + texture2D(tRays, vUv + rp * vec2(-1.0, -1.0)).rgb;
        c += ry * 0.25 * uRays * uRayC;
      }
      if (uStreak > 0.0) {   // 横向拉丝：很亮的灯往左右拉出一道淡蓝的光
        vec3 st = vec3(0.0); float sx = 6.0 / uRes.x;
        for (int i = -6; i <= 6; i++) st += texture2D(tStreak, vUv + vec2(float(i) * sx * 2.2, 0.0)).rgb * (1.0 - abs(float(i)) / 7.0);
        c += st * (uStreak / 7.0) * vec3(0.55, 0.75, 1.0);
      }
      if (uAE > 0.5) c *= texture2D(tExp, vec2(0.5)).r;
      { float l0 = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-5), t = log2(l0 / uCon.y), t2 = t * uCon.x; t2 = t > 0.0 ? t2 / (1.0 + uCon.z * t) : max(t2, t2 * uCon.w); c *= uCon.y * exp2(t2) / l0; }   // S 形对比
      float L = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c *= mix(uShT, uHiT, smoothstep(0.05, 0.6, L));
      { float g = clamp((c.g - max(c.r, c.b)) / max(c.g, 1e-4), 0.0, 1.0) * uGB.x; c = vec3(c.r + c.g * g * 0.42, c.g * (1.0 - g * 0.22), c.b + c.g * g * 0.06); }   // 荧光绿 → 橄榄绿
      { float b = clamp((c.b - max(c.r, c.g)) / max(c.b, 1e-4), 0.0, 1.0) * uGB.y; c = vec3(c.r + c.b * b * 0.12, c.g + c.b * b * 0.08, c.b * (1.0 - b * 0.3)); }   // 塑料蓝 → 青蓝
      if (uPurk > 0.0) { float lp = dot(c, vec3(0.2126, 0.7152, 0.0722)), gk = smoothstep(0.0, 0.3, (c.g - max(c.r, c.b)) / max(c.g, 1e-4)), pk = uPurk * gk * (1.0 - 0.75 * smoothstep(0.03, 0.2, lp)); c = mix(c, lp * vec3(0.66, 0.99, 1.34), pk * 0.7); }   // 月光下看不出绿色：暗处收成蓝灰，灯照暖的不动
      float L2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = max(vec3(0.0), L2 + (c - L2) * uSat);
      if (uGrain > 0.0) {   // 胶片颗粒：每帧换一张，暗的地方明显一点、亮的地方几乎没有
        vec3 g3 = fract(vec3(gl_FragCoord.xy + 7.0 * floor(uT * 24.0), floor(uT * 24.0) + 1.0) * vec3(0.1031, 0.1030, 0.0973)); g3 += dot(g3, g3.yzx + 33.33); float n = fract((g3.x + g3.y) * g3.z) - 0.5;
        c += c * n * uGrain * 2.0 + n * uGrain * 0.06;
        c = max(c, vec3(0.0));
      }
      vec2 q = vUv - 0.5;
      c *= 1.0 - uVig * smoothstep(0.12, 0.5, dot(q, q));
      gl_FragColor = vec4(c, 1.0);
    }`, { uS, uSm, uShp, tZ: { value: zRT.texture }, tRays: { value: raysRT.texture }, tFocus: { value: null }, tStreak: { value: null }, tHalo: { value: null }, uHalo: { value: 0 }, uRays: { value: 0 }, uDof: { value: 0 }, uDofPx: { value: 5 }, uDofFar: { value: 0 }, uPurk: { value: 0 }, uGrain: { value: 0 }, uCA: { value: 0 }, uStreak: { value: 0 }, uT: { value: 0 }, uRayC: { value: new THREE.Vector3(1, 1, 1) }, uRes: { value: new THREE.Vector2(4, 4) },
      tColor: { value: null }, tAO: { value: null }, tBloom: { value: null }, uAO: { value: 0 }, uBloom: { value: 0 }, uVig: { value: 0.32 }, uSat: { value: 1 }, uCon: { value: new THREE.Vector4(1, 0.18, 0, 1) }, uGB: { value: new THREE.Vector2(0, 0) }, tExp: { value: null }, uAE: { value: 0 }, uAOTint: { value: new THREE.Vector3(1, 1, 1) }, uShT: { value: new THREE.Vector3(1, 1, 1) }, uHiT: { value: new THREE.Vector3(1, 1, 1) } });
  const auto = params.get('fx') === null, drv = resDriver({ camera });   // 没用 ?fx= 硬指定画质时才会自动调
  let W = 4, H = 4, depthTex = null;
  const stat = { c0: 0, t0: 0, scene: 0, tris: 0, marked: false };   // 每帧：画倒影前后、画场景后各记一次绘制次数（统计只算场景那一趟，跟以前的预算一样比）
  let mixO = null;
  const effect = {
    enabled: true, needsSwap: true, needsDepthTexture: aoOn || CINE_ON,
    setSize(w, h) {
      W = w; H = h; RES.s = 1; drv.reset();   // 换画面大小：场景那张图的范围会自动回到整张
      const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
      aoA.setSize(hw, hh); aoB.setSize(hw, hh); zRT.setSize(hw, hh); haloRT.setSize(hw, hh);
      down.forEach((r, i) => r.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
      up.forEach((r, i) => r.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
      raysRT.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); raySrcRT.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); expA.setSize(1, 1); expB.setSize(1, 1); expAt = 0; focusA.setSize(1, 1); focusB.setSize(1, 1);
    },
    setDepthTexture(t) { depthTex = t; },
    render(r, writeBuffer, readBuffer) {
      { const v = readBuffer.viewport; uS.value.set(v.z / W, v.w / H); uSm.value.set((v.z - 0.5) / W, (v.w - 0.5) / H); uShp.value = Math.min(0.55, (1 - v.z / W) * 1.5); }
      const info = r.info.render;
      stat.scene = info.calls - stat.c0; stat.tris = info.triangles - stat.t0 - DEPTH1.tris; stat.marked = true;   // 先画深度的那几份另外算（window.__depth1）
      const low = camLow();
      const cine = CINE_ON && !!depthTex, CN = CINE[state.time];
      if ((aoOn || cine) && depthTex) {
        zMat.uniforms.tDepth.value = depthTex; zMat.uniforms.uNear.value = camera.near; zMat.uniforms.uFar.value = camera.far;
        pass(zMat, zRT);
      }
      let raysK = 0;
      if (cine) {
        // 对焦：往画面中间那一点慢慢靠
        [focusCur, focusPrev] = [focusPrev, focusCur];
        focusMat.uniforms.tPrev.value = focusPrev.texture; focusMat.uniforms.uK.value = focusInit ? 0.07 : 1; focusInit = true;
        pass(focusMat, focusCur);
        // 光柱：太阳 / 月亮在画面上的位置（背对着就不画）
        const TT = TIMES[state.time], sd = TT.glow || TT.moon || TT.dir;
        sunV.set(sd[0], sd[1], sd[2]).normalize(); camera.getWorldDirection(camF);
        const facing = sunV.dot(camF);
        if (low && facing > 0.05) {
          raysK = CN.rays[1] * Math.min(1, (facing - 0.05) / 0.3);
          sunV.multiplyScalar(1e5).add(camera.position).project(camera);
          raysMat.uniforms.uSun.value.set(sunV.x * 0.5 + 0.5, sunV.y * 0.5 + 0.5);
          raySrcMat.uniforms.tColor.value = readBuffer.texture; raySrcMat.uniforms.uTh.value = CN.rays[0] / (r.toneMappingExposure || 1); raySrcMat.uniforms.uPx.value.set(1 / W, 1 / H); pass(raySrcMat, raySrcRT); raysMat.uniforms.tSrc.value = raySrcRT.texture; raysMat.uniforms.uAspect.value = W / H;
          pass(raysMat, raysRT);
        }
      }
      if (aoOn && depthTex) {
        aoMat.uniforms.uProj.value.copy(camera.projectionMatrix);
        aoMat.uniforms.uRes.value.set(zRT.width, zRT.height);
        aoMat.uniforms.uR.value = low ? 2 : 6;
        aoMat.uniforms.uF0.value = low ? 250 : 2600; aoMat.uniforms.uF1.value = low ? 450 : 4200;
        pass(aoMat, aoA);
        blurMat.uniforms.tAO.value = aoA.texture; blurMat.uniforms.uDir.value.set(1 / aoA.width, 0); pass(blurMat, aoB);
        blurMat.uniforms.tAO.value = aoB.texture; blurMat.uniforms.uDir.value.set(0, 1 / aoA.height); pass(blurMat, aoA);
      }
      const MX = mixO && mixO.e < 1 ? mixO : null, mx = (a, b) => (MX ? a + (b - a) * MX.e : b);   // 慢慢换时间中：从旧时间的数字走到新时间的
      const B0 = BLOOM[state.time], BA = MX ? BLOOM[MX.from] : B0, [th, bk] = [mx(BA[0], B0[0]), mx(BA[1], B0[1])];
      preMat.uniforms.tColor.value = readBuffer.texture; preMat.uniforms.uTexel.value.set(0.5 / W, 0.5 / H); preMat.uniforms.uTh.value = th / (r.toneMappingExposure || 1);
      pass(preMat, down[0]);
      for (let i = 1; i < 4; i++) { downMat.uniforms.t.value = down[i - 1].texture; downMat.uniforms.uTexel.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); pass(downMat, down[i]); }
      for (let i = 2; i >= 0; i--) {
        const src = i === 2 ? down[3] : up[i + 1];
        upMat.uniforms.t.value = src.texture; upMat.uniforms.tAdd.value = down[i].texture; upMat.uniforms.uTexel.value.set(1 / src.width, 1 / src.height); pass(upMat, up[i]);
      }
      compMat.uniforms.uHalo.value = cine && LAMPS.halo(r, camera, zRT.texture, haloRT, haloRT.width, haloRT.height) ? 1 : 0; compMat.uniforms.tHalo.value = haloRT.texture;
      compMat.uniforms.tColor.value = readBuffer.texture; compMat.uniforms.tAO.value = aoA.texture; compMat.uniforms.uAO.value = aoOn && depthTex ? 1 : 0;
      compMat.uniforms.tBloom.value = up[0].texture; compMat.uniforms.uBloom.value = bloomOn ? bk : 0; const G1 = GRADE[state.time], GA = MX ? GRADE[MX.from] : G1, G = MX ? { vig: mx(GA.vig, G1.vig), sat: mx(GA.sat, G1.sat), ae: G1.ae.map((v, i) => mx(GA.ae[i], v)), con: G1.con.map((v, i) => mx(GA.con[i], v)), gb: G1.gb.map((v, i) => mx(GA.gb[i], v)), pk: mx(GA.pk || 0, G1.pk || 0), ao: G1.ao.map((v, i) => mx(GA.ao[i], v)), sh: G1.sh.map((v, i) => mx(GA.sh[i], v)), hi: G1.hi.map((v, i) => mx(GA.hi[i], v)) } : G1;
      compMat.uniforms.uVig.value = vigOn ? G.vig : 0; compMat.uniforms.uSat.value = G.sat; compMat.uniforms.uCon.value.set(...G.con); compMat.uniforms.uGB.value.set(...G.gb); compMat.uniforms.uPurk.value = G.pk || 0;
      compMat.uniforms.uAOTint.value.set(...G.ao); compMat.uniforms.uShT.value.set(...G.sh); compMat.uniforms.uHiT.value.set(...G.hi);
      const U = compMat.uniforms;
      if (aeOn) { const t = performance.now(), e = expMat.uniforms; [expA, expB] = [expB, expA]; e.tColor.value = readBuffer.texture; e.tPrev.value = expB.texture; e.uKey.value.set(...G.ae); e.uK.value = !expAt || t - expAt > 1500 ? 1 : 1 - Math.exp(-(t - expAt) * 0.0022); expAt = t; pass(expMat, expA); U.tExp.value = expA.texture; }
      U.uAE.value = aeOn && U.tExp.value ? 1 : 0;
      U.uRays.value = raysK; U.uRayC.value.set(sun.color.r, sun.color.g, sun.color.b);
      U.uDof.value = cine && low ? CN.dof[0] * dofBoost : 0; U.uDofPx.value = CN.dof[1] * dofBoost * H / 1080; U.uDofFar.value = dofBoost > 1 ? 1 : 0; U.tFocus.value = focusCur.texture;
      const CA_ = MX ? CINE[MX.from] : CN;
      U.uGrain.value = cine ? mx(CA_.grain, CN.grain) : 0; U.uCA.value = cine ? mx(CA_.ca, CN.ca) : 0; U.uStreak.value = cine && bloomOn ? mx(CA_.streak, CN.streak) : 0; U.tStreak.value = up[1].texture;
      U.uT.value = (performance.now() * 0.001) % 100; U.uRes.value.set(W, H);
      pass(compMat, writeBuffer);
      const s = window.__resLock || (auto && window.__mapReady ? drv.next(performance.now(), window.__fxFakeDt) : 1), nx = Math.max(1, Math.round(W * s)), ny = Math.max(1, Math.round(H * s));   // __resLock：检查用，锁在几成
      readBuffer.viewport.set(0, 0, nx, ny); readBuffer.scissor.set(0, 0, nx, ny); readBuffer.scissorTest = nx < W; RES.s = nx / W;
    },
  };
  if (on) renderer.setEffects([effect]);
  // 太慢先少画一点点（res.js）；已经降到底、连续 4 秒还是一秒不到 22 格 → 才关阴影细节（AO），再不行才关湖面倒影。连续 6 秒都很顺 → 一样一样开回来（2026-12-24；以前关了就不再开）
  //   （有 60 帧上限时量不出还剩多少余力，只能在掉到 60 以下时才发现）
  let slowSince = 0, fastSince = 0, readyAt = 0, ema = 1 / 60, lastF = 0;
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
      if (ema > 1 / 22 && (drv.floor || window.__fxFakeDt)) {
        fastSince = 0; if (!slowSince) slowSince = now;
        else if (now - slowSince > 4000) {
          if (aoOn) { aoOn = false; this.degraded.push('ao'); } else if (WATER.on && WATER.active) { WATER.on = false; this.degraded.push('water'); }
          slowSince = 0;
        }
      } else {
        slowSince = 0;
        if (this.degraded.length && ema < 1 / 34 && RES.s > 0.9) { if (!fastSince) fastSince = now; else if (now - fastSince > 6000) { fastSince = 0; if (this.degraded.pop() === 'water') WATER.on = true; else aoOn = true; } } else fastSince = 0;
      }
    },
    // 拍地图照片时关掉（正交镜头 AO 算不对；照片也不要暗角）
    pause(v) { effect.enabled = !v; if (v) { RES.s = 1; drv.reset(); } },
    get res() { return { s: +RES.s.toFixed(3), moving: drv.moving, ms: +drv.ms.toFixed(1) }; },
    mix(o) { mixO = o; },   // 慢慢换时间用：{ from: 旧时间, e: 0~1 }；null＝没有在换
    cine: CINE_ON,
    // 开场预热：光柱那个着色器平常要等第一次面向太阳才编译（warm_check 抓到：步行朝西、切广场各现场编译 1 套）→ 先画一次
    warm() { if (CINE_ON) { LAMPS.U.uLpHalo.value = 1; LAMPS.halo(renderer, camera, zRT.texture, haloRT, 8, 8); LAMPS.U.uLpHalo.value = 0; LAMPS.setTime(state.time); raySrcMat.uniforms.tColor.value = zRT.texture; pass(raySrcMat, raySrcRT); raysMat.uniforms.tSrc.value = raySrcRT.texture; pass(raysMat, raysRT); focusMat.uniforms.tPrev.value = focusB.texture; pass(focusMat, focusA); renderer.setRenderTarget(null); } },
    dof(k) { dofBoost = k; },   // 净景 / 取景时把景深调大（1＝平常）
    frameStart() { renderer.info.reset(); stat.marked = false; },
    afterReflection() { stat.c0 = renderer.info.render.calls; stat.t0 = renderer.info.render.triangles; },
    sceneStats() { const i = renderer.info.render; return stat.marked ? { calls: stat.scene, triangles: stat.tris, all: i.calls } : { calls: i.calls - stat.c0, triangles: i.triangles - stat.t0, all: i.calls }; },
  };
})();

// 湖水：颜色、波纹、光路、泡沫都在 water.js；这里管倒影那一趟和接线
// 湖面倒影（FX_LEVEL 2、贴地视角才画）：把镜头对湖面（y = 0）翻到湖面底下，往上画一张 1/3 大小的图
//   （斜切近平面：湖面以下的东西不画；真零件、行人在第 1 层，倒影里不画，省时间），湖面的着色器照反射的方向去读这张图
EARLY(); await BOOT.step('正在放水…', 0.4);
const WATER = (() => {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });   // 有缩小版：水皱的地方直接读糊一点的
  const RECT = [[FLOOR_C.x - FLOOR_EDGE, FLOOR_C.z - FLOOR_EDGE, 2 * FLOOR_EDGE, 2 * FLOOR_EDGE], [-860, -1250, 1720, 1000], [PLAZA.x - 75, PLAZA.z - 110, 220, 220]];   // 水深图的三个范围：整层、主岛、广场和码头
  const SEA_OPT = { renderer, half: HALF, rects: RECT, tRefl: rt.texture, disc: water.geometry,
    terrain: (v) => [...ISLAND.meshes, ...islets.filter((i) => !i.v || i.v === v).map((i) => i.land)],
    solids() {   // 站在水里的石头东西（码头、广场、水门台阶）：只挑碰得到水面、又在后两个范围里的
      const out = [], land = new Set([...ISLAND.meshes, ...islets.map((i) => i.land)]), bx = new THREE.Box3(), skip = new Set([water, bed, BOATS.mesh]);
      scene.traverse((o) => {
        if (!o.isMesh || o.isBatchedMesh || o.isSkinnedMesh || skip.has(o) || land.has(o) || o.material === terrainMat || !o.geometry.attributes.position || Array.isArray(o.material) || o.material.transparent || !o.layers.isEnabled(0)) return;
        if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); bx.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); bx.copy(o.geometry.boundingBox); }
        o.updateWorldMatrix(true, false); bx.applyMatrix4(o.matrixWorld); if (bx.min.y > 0.2 || bx.max.y < 0.2) return;
        if (RECT.slice(1).some((r) => bx.max.x > r[0] && bx.min.x < r[0] + r[2] && bx.max.z > r[1] && bx.min.z < r[1] + r[3])) out.push(o);
      });
      return out;
    } };
  let LAKE = buildWater(SEA_OPT); const U = LAKE.U;
  water.frustumCulled = false; BOATS.sea = (x, z, len) => LAKE.wave(x, z, -groundH(x, z), len);   // 船跟着浪摇
  water.material = LAKE.mat; BOATS.wake.material = LAKE.wake;   // 星星太小太暗，水里照不出来（以前倒影里一条条白的）
  const vc = new THREE.PerspectiveCamera(); vc.layers.set(0); vc.layers.enable(3);   // 第 3 层＝只给倒影看的灯光晕（lamp.js）
  const rotM = new THREE.Matrix4(), look = new THREE.Vector3(), tgt = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), N = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3();
  const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  let lastT = performance.now(), active = false, seen = true, seenN = 0;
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
    disc() { LAKE.flat(water, true); }, fan() { LAKE.flat(water, false); },   // 拍俯视照片：用整片圆盘
    hot(M) { LAKE.mat.dispose(); LAKE = M.buildWater(SEA_OPT); for (const k in U) delete U[k]; Object.assign(U, LAKE.U); water.material = LAKE.mat; BOATS.wake.material = LAKE.wake; CLOUDS.dressSea(); this.setTime(state.time); },   // 改海的时候用：不用重开网页就换新的 water.js
    setTime(name) { LAKE.setTime(name, TIMES[name]); },   // 换时段：湖水的颜色、光路、风、泡沫
    warm() {   // 准备好之前：拍水深图；倒影画布先开到真的大小、清一次（画面大小变了，render 里照样会重开）
      const db = renderer.getDrawingBufferSize(new THREE.Vector2());
      rt.setSize(Math.max(1, Math.round(db.x / 3)), Math.max(1, Math.round(db.y / 3)));
      renderer.setRenderTarget(rt); renderer.clear(); renderer.setRenderTarget(null); { const v = LAB.v === 'high' ? 'high' : 'low'; LAKE.shore(v); LAKE.shore(v === 'high' ? 'low' : 'high'); LAKE.shore(v); }   // 两套迷宫区的岸线图都先拍好（以前第一次去广场才拍，顿一下）
    },
    fans() { return LAKE.fans; },
    render() {
      U.uWLK.value = NIGHT_GROUND.uNGOn.value; if (U.uWLK.value > 0) LAMPS.waterLights(U.uWL.value, camera.position);   // 离镜头最近的八盏岸边的灯
      const now = performance.now(); U.uT.value += Math.min(0.1, (now - lastT) / 1000); lastT = now; WET_U.uT.value = U.uT.value; if (U.uWetR) WET_U.uWetR.value = U.uWetR.value;
      camera.updateMatrixWorld(); LAKE.shore(LAB.v === 'high' ? 'high' : 'low');   // 迷宫区换套时换水深图
      const low = camLow() && camera.position.y > 0.3 && camera.position.y < 900; if (!low) seen = true; else if (FX_LEVEL > 1 || seenN++ % 12 === 0) seen = lakeInView();
      LAKE.tick(water, camera, seen);   // 水面的网格跟着镜头、这一刻的浪（看不到湖就不算）
      active = this.on && FX_LEVEL > 1 && low && seen;
      U.uReflK.value = active ? 1 : 0;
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
      NIGHT_U.uVH.value = h; PXK.value = 1;   // 夜里的灯晕按画面高度算大小
      water.visible = false;
      const shN = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false;   // 影子图留给正常那一趟重画：倒影的镜头看不到树、花盆、遮阳棚，让它先画的话街上的树影会整片不见（2026-12-23）
      renderer.setRenderTarget(rt); renderer.render(scene, vc); renderer.setRenderTarget(null); renderer.shadowMap.needsUpdate = shN;
      water.visible = true; NIGHT_U.uVH.value = vh; PXK.value = RES.s;
    },
  };
})();

// 天空（2026-12-24 第十批，公式都在 sky.js）：天球 CLOUDS.mesh 永远在最远处；贴地的视角才显示（俯视的两个视角照旧用渐层背景）
const CLOUDS = (() => {
  const m = SKY.dome; m.visible = false; scene.add(m);
  // 太阳、月亮的圆盘在湖面倒影里调暗（不然倒影里又一个大太阳，加上泛光成一团白）
  m.onBeforeRender = ceiling.onBeforeRender = (r, sc, cam) => { SKY.U.uDiscK.value = cam === camera ? 1 : 0.12; };
  // 湖最远那一圈：慢慢融进地平线的光里（以前湖边是一条硬线，外面一堵白墙）
  const dressSea = () => { const sea = water.material, has = (q) => { if (!sea.fragmentShader.includes(q)) console.warn('湖水的着色器改了，天水之间的过渡没接上：' + q.slice(0, 40)); return q; };
  Object.assign(sea.uniforms, SKY.U);
  { const a0 = sea.fragmentShader.indexOf('vec3 skyAt(vec3 R) {'), a1 = sea.fragmentShader.indexOf(String.fromCharCode(10), a0); if (a0 < 0) console.warn('湖水的 skyAt 不见了');
    else sea.fragmentShader = sea.fragmentShader.slice(0, a0) + SKY.BASE_GLSL + 'vec3 skyAt(vec3 R) { return skyBase(normalize(vec3(R.x, max(R.y, 0.0), R.z))); }' + sea.fragmentShader.slice(a1); }
  sea.fragmentShader = sea.fragmentShader.replace(has('  gl_FragColor = vec4(max(col, 0.0), alpha);'), `  { float hk = smoothstep(0.3, 1.0, length(a - vec2(${FLOOR_C.x.toFixed(1)}, ${FLOOR_C.z.toFixed(1)})) / ${FLOOR_EDGE.toFixed(1)}) * smoothstep(400.0, 2300.0, d); hk = max(hk, smoothstep(0.945, 0.998, length(a - vec2(${FLOOR_C.x.toFixed(1)}, ${FLOOR_C.z.toFixed(1)})) / ${FLOOR_EDGE.toFixed(1)})); col = mix(col, skyBase(normalize(vec3(-V.x, 0.0, -V.z))), pow(hk, 1.4) * 0.9); alpha = mix(alpha, 1.0, hk); }
  gl_FragColor = vec4(max(col, 0.0), alpha);`);
  sea.needsUpdate = true; }; dressSea();
  // 外圈支柱和顶上那圈环：隔着两公里多的空气，越远、越往上越淡，最后化在天光里
  airTop(rimPoles.material, null); rimPoles.material.depthWrite = false;   // 半透明的，不能挡住后面的星星和雪橇
  const base = new THREE.Color(), b2 = new THREE.Color(), noC = !!params.get('noclouds'); let last = performance.now(), fade = null;
  // 环境反光图的亮度对齐以前的渐层图（量过平均亮度），整座城的明暗不会因为换了天就变
  const ENVK = { day: 1.25, dusk: 1.35, night: 0.5 };
  return {
    mesh: m, dressSea,
    get on() { return m.visible && !noC; },
    env(name) { if (FX_LEVEL < 2) return null; const g = TIMES[name].grad, c = col(g[g.length - 1][1]); return SKY.env(name, [c.r, c.g, c.b], ENVK[name]); },
    setTime(name) { fade = null; SKY.setTime(name); AIRK.value.set(...(AIRV[name] || AIRV.day)); },
    mix(from, e) { fade = [from, e]; const p = AIRV[from] || AIRV.day, q = AIRV[state.time] || AIRV.day; AIRK.value.set(p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e, p[2] + (q[2] - p[2]) * e); },
    update() {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (fade) SKY.mix(fade[0], state.time, fade[1]);
      SKY.U.uRib.value.z = CEIL[LAB.v]; SKY.update(dt, camera, IC.x, IC.z);
      m.visible = camLow() && camera.position.y < CEIL[LAB.v];
      const bg = m.visible ? null : skyTex[state.time]; if (scene.background !== bg) scene.background = bg;   // 天球盖住整个画面，背景就不用再画一次
      if (scene.fog && m.visible) { base.set(TIMES[state.time].sky); if (fade) base.lerpColors(b2.set(TIMES[fade[0]].sky), base, fade[1]); SKY.fog(scene.fog.color, camera, base); }   // 雾：朝哪边看就用那边地平线的颜色
    },
  };
})();
window.__skyProbe = () => SKY.probe();
// 顶到天花板的东西（外圈支柱、迷宫区大柱子）：天花板融进天里以后，柱顶会像被一刀切掉 → 越靠近顶越透明，化在天光里。
//   ceil＝柱子多高（null＝外圈支柱：跟着天花板的高度走，而且隔着两公里多的空气，整根都淡）
function airTop(m, ceil) {
  const p0 = m.onBeforeCompile, k0 = m.customProgramCacheKey.bind(m)(), NL = String.fromCharCode(10), uH = ceil === null ? SKY.U.uRib : { value: new THREE.Vector4(0, 0, ceil, 0) }; m.transparent = true;
  m.onBeforeCompile = (sh, r) => {
    p0.call(m, sh, r); sh.uniforms.uAirH = uH; sh.uniforms.uAirK = AIRK;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + NL + 'varying vec3 vSkP;').replace('#include <project_vertex>', ['#include <project_vertex>', '{ vec4 sk = vec4(transformed, 1.0);', '#ifdef USE_INSTANCING', 'sk = instanceMatrix * sk;', '#endif', 'vSkP = (modelMatrix * sk).xyz; }'].join(NL));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + NL + 'varying vec3 vSkP; uniform vec4 uAirH; uniform vec3 uAirK;').replace('#include <dithering_fragment>', ['#include <dithering_fragment>', '{ float skD = length(vSkP - cameraPosition), skH = vSkP.y / max(uAirH.z, 1.0);',
      ceil === null ? 'float fr = smoothstep(420.0, 2600.0, skD), rq = fract(vSkP.y / 46.0); gl_FragColor.rgb *= 1.0 - (0.34 - 0.2 * fr) * smoothstep(0.0, 0.02, rq) * (1.0 - smoothstep(0.035, 0.06, rq)); gl_FragColor.a = (cameraPosition.y < 0.0 ? 0.5 : 1.0) * mix(0.95, 0.52, fr) * smoothstep(mix(0.0, 14.0, fr), mix(40.0, 150.0, fr), vSkP.y) * (1.0 - smoothstep(0.42, 0.97, skH)) * (1.0 - uAirH.w); }' : 'float skF = smoothstep(500.0, 3000.0, skD);' + NL + '#ifdef USE_FOG' + NL + 'gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * uAirK, 0.8 * skF * step(fogFar, 5e7));' + NL + '#endif' + NL + 'gl_FragColor.a *= 1.0 - smoothstep(mix(0.5, 0.62, skF), 0.985, skH); }'].join(NL));
  };
  if (ceil === null) { const q0 = m.onBeforeCompile; m.depthWrite = false; m.onBeforeCompile = (sh, r) => { q0(sh, r);   // 柱身的直沟（法线左右摆；两公里外看不到就收掉）
    sh.vertexShader = sh.vertexShader.replace('varying vec3 vSkP;', 'varying vec3 vSkP, vPl;').replace('vSkP = (modelMatrix * sk).xyz; }', 'vSkP = (modelMatrix * sk).xyz; vPl = transformed; }');
    sh.fragmentShader = sh.fragmentShader.replace('varying vec3 vSkP;', 'varying vec3 vSkP, vPl;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>' + NL + '{ float pa = atan(vPl.z, vPl.x); normal = normalize(normal + (viewMatrix * vec4(-sin(pa), 0.0, cos(pa), 0.0)).xyz * cos(pa * 18.0) * 0.6 * (1.0 - smoothstep(500.0, 1500.0, length(vSkP - cameraPosition)))); }'); }; }
  m.customProgramCacheKey = () => k0 + (ceil === null ? '|air0' : '|air1');
  return m;
}
window.__depth1 = () => DEPTH1.probe();
window.__fxProbe = () => ({ res: FX.res, level: FX.level, ao: FX.ao, degraded: FX.degraded, water: WATER.active, clouds: CLOUDS.on, shadow: SHADOW.probe(), ...FX.sceneStats() });

EARLY(); await BOOT.step('正在布置亞絲娜的家…', 0.1);
// ---------- 亚丝娜的家：可以走进去（2026-12-19 第 9 段；室内照原作设定集，见 asuna_home.js）----------
// 室内盖在外面那栋「亚丝娜的家」二楼里面：落地窗朝山下（四个方向挑离岩峰最远的那面），窗户开的洞看出去就是真的城
//   （外墙单面，从里面看不到）；阳台伸出外墙，外面看得到
// 步行走到房子旁边 3 m 内 → 出现「进入亚丝娜的家」按钮（或按 E）→ 站进门里；屋里走到门口那一圈、或按 E / 按钮「离开」→ 站回门外
// 屋里：挡路的是室内墙和家具（INDOOR.collide），地板是二楼高度；不能飞；数字键 / 地图快速移动会先出门
// 镜头离房子 70 m 以外不画室内（省二十几次绘制）
const HOME = (() => {
  const h = lay.asuna, hf = houseFloors(h), fy = h.base + hf.g0 + hf.FH + 0.03;   // 二楼地板
  const home = buildAsunaHome(THREE, TK, { renderer, half: FX_LEVEL < 2, flora: () => DRESS.flora, scene });
  // 落地窗（本地 -z）朝哪（2026-12-19 改，用户「Asuna家的窗口看出去能看到前面的两间屋子」）：照原作窗外那张——
  //   近处有两三栋邻居、屋顶跟窗户差不多高，越过屋顶看得到远处的城；窗前不能一出去就是墙。
  //   layout.js 已经挑好窗户朝哪（lay.asuna.win：房子四条轴线里最朝山下那条），窗前左右 35 度、8~75 m 只留最近两栋（用户「原著从窗口看出去的屋子比较少一点」）
  //   → 这里直接朝那面。下面四个方向照样量（检查用；没有 win 时才用分数挑）：
  //     near＝五条视线（左右各 20 度、几乎平着：每米往下 0.04 m）有几条在 10 m 内就碰到墙；free＝平均看出去多远；
  //     nb＝左右 60 度、6~45 m 里屋脊在眼睛下 7 m 到上 3 m 的邻居几栋（原作那两栋在画面左右两边）；cone＝左右 35 度、8~75 m 里几栋
  //   分数＝free + 15·min(3, nb) − 300·near + 20·away（away＝背对岩峰几成，只用来分高下）
  //   🔴以前：只挑最开阔那面（城还是陡坡时朝湖那面全空、看不到邻居）；更早只挑背对岩峰那面（窗前 4 m 就是墙）
  const blocked = (x, z, y) => groundH(x, z) > y || lay.houses.some((o) => {
    if (o === h || o.gone || y > o.top + 3) return false;
    const c = Math.cos(o.yaw), s = Math.sin(o.yaw), dx = x - o.x, dz = z - o.z;
    return Math.abs(dx * c + dz * s) < o.w / 2 && Math.abs(-dx * s + dz * c) < o.d / 2;
  });
  let th = -h.yaw, best = -1e9;
  const views = [], nbs = [], nears = [], scores = [], cones = []; let view = 0, winK = -1;   // 每一面：平均看出去多远、邻居几栋、几条 10 m 内碰墙、分数、正前方几栋（检查用）
  const eyeY = fy + 1.6, ridgeOf = (o) => o.top + roofH(o);   // 屋脊高（跟上面屋顶的算法一样）
  for (let k = 0; k < 4; k++) {
    const t = -h.yaw + (k * Math.PI) / 2, ct = Math.cos(t), st = Math.sin(t), dx = -st, dz = -ct;   // 本地 -z 在世界的方向
    const ox = h.x - 1.5 * ct - 4.9 * st, oz = h.z + 1.5 * st - 4.9 * ct;                          // 落地窗外（本地 -1.5, -4.9）
    let free = 0, near = 0;
    for (const a of [-0.35, -0.17, 0, 0.17, 0.35]) {
      const ca = Math.cos(a), sa = Math.sin(a), rx = dx * ca - dz * sa, rz = dx * sa + dz * ca;
      let d = 1;
      while (d < 150 && !blocked(ox + rx * d, oz + rz * d, eyeY - d * 0.04)) d++;
      free += d; if (d <= 10) near++;
    }
    let nb = 0, cone = 0;
    for (const o of lay.houses) {
      if (o === h || o.gone) continue;
      const vx = o.x - ox, vz = o.z - oz, d = Math.hypot(vx, vz), cs = (vx * dx + vz * dz) / d;
      const ux = o.x - h.x, uz = o.z - h.z, du = Math.hypot(ux, uz);
      if (du >= 8 && du <= 75 && (ux * dx + uz * dz) / du >= 0.819) cone++;
      if (d < 6 || d > 45 || cs < 0.5) continue;
      const dr = ridgeOf(o) - eyeY;
      if (dr > -7 && dr < 3) nb++;
    }
    const away = (dx * (h.x - PEAK.x) + dz * (h.z - PEAK.z)) / Math.hypot(h.x - PEAK.x, h.z - PEAK.z);
    const score = free / 5 + 15 * Math.min(3, nb) - 300 * near + 20 * away;
    views.push(free / 5); nbs.push(nb); nears.push(near); scores.push(score); cones.push(cone);
    if (score > best) { best = score; th = t; view = free / 5; }
  }
  if (h.win) {   // 朝 layout 清出来那面
    let db = -2;
    for (let k = 0; k < 4; k++) { const t = -h.yaw + (k * Math.PI) / 2, d = -Math.sin(t) * h.win.x - Math.cos(t) * h.win.z; if (d > db) { db = d; winK = k; } }
    th = -h.yaw + (winK * Math.PI) / 2; view = views[winK];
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
    for (let i = 0; i < B.length; i += PARTS.N) if (Math.hypot(B[i + 12] - wx, B[i + 14] - wz) < 0.9 && B[i + 13] > fy && B[i + 13] < fy + 2.6) n++;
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
    WALK.teleport(x, z, yawOf(home.spawn.dir), fy, home.spawn.pitch || 0);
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
      if (home.group.visible) home.tick(camera, !!INDOOR);   // 形状走近了才一点一点做；镜头在屋里才画屋里
      if (INDOOR) {
        if (!WALK.on) { leave(false); return; }
        const [lx, lz] = toLocal(camera.position.x, camera.position.z);
        if (Math.hypot(lx - home.exit.x, lz - home.exit.z) < home.exit.r) leave();
        else btn.classList.add('show');
        return;
      }
      const near = WALK.on && WALK.mode === 'walk' && wallDist(WALK.pos[0], WALK.pos[1]) < 3;   // 量人站的地方，不是镜头（镜头在人后面 3 米多）
      if (near !== btn.classList.contains('show')) { btn.classList.toggle('show', near); if (near) label(false); }
    },
    probe() {
      const [lx, lz] = toLocal(camera.position.x, camera.position.z);
      return { indoor: !!INDOOR, views, view, nbs, nears, scores, cones, winK, winDir: [-Math.sin(th), -Math.cos(th)], lx, lz,
        ext: { NS: EXT.NS, SD: EXT.SD, HX: EXT.HX, LZ: [EXT.LZ0, EXT.LZ1], landL: EXT.land, footL: EXT.foot, lampI: EXT.MATS.lamp.emissiveIntensity, doorParts: partsNear(OPENINGS[0]), winParts: partsNear(OPENINGS[1]) }, eye: camera.position.y, fy, bounds: home.bounds, colliders: home.colliders, exit: home.exit, visible: home.group.visible, btn: btn.classList.contains('show') ? btn.textContent : '' };
    },
  };
})();
window.__homeProbe = () => HOME.probe(); window.__homeIn = () => HOME.home.probe();   // __homeIn：检查用，室内做好没、几个面、现在画哪几间
window.__homeToLocal = (x, z) => HOME.toLocal(x, z);
window.__homeYawTo = (lx, lz) => { const [x, z] = HOME.toWorld(lx, lz), c = camera.position; return Math.atan2(-(x - c.x), -(z - c.z)); };   // 检查用：从现在的位置朝室内某一点的 yaw
window.__homeWalkTo = (lx, lz) => { const [x, z] = HOME.toWorld(lx, lz); WALK.teleport(x, z, WALK.pos[2], INDOOR ? HOME.fy : null); };   // 拍图用：站到室内某一点（本地座标）
window.__homeToWorld = (lx, lz) => HOME.toWorld(lx, lz);   // 拍图用：室内本地座标 → 世界座标

// ---------- V 键：轮流切换预设的好看取景点（2026-12-19 第 9 段，对照第 41 层的 V）----------
// 每一个：[名字, 'walk' / 'fly', 站的 x, z, 看的 x, y, z, （飞的话）眼睛高度]；步行的会找最近能站的地方、眼睛＝地面 + 1.7
// 看的点决定朝哪、抬头低头多少；切过去时上方中间跳出名字 2 秒
const VIEWPOINTS = [
  ['碼頭・隔湖看城', 'walk', PLAZA.x + PLAZA.r + PIER.len - 8, PLAZA.z, -100, 60, -720],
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
  ['夕暮沙灘・岩拱', 'walk', ...archWorld(-3, 58), ...((q) => [q[0], 11, q[1]])(archWorld(9, 0))],   // 站在沙滩上，照原作的构图：岩拱在左、从洞里和右边看得到城，夕阳在右
  ['城門上空・往下看主街', 'fly', -30, -620, -5, 10, -320, 50],
];
Object.assign(EN, {
  '碼頭・隔湖看城': 'Pier · the castle across the lake', '轉移門廣場': 'Teleport Gate Plaza', '主街・往城堡': 'Main Street toward the castle', '城門下': 'Under the Upper Gate',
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
    if (o.gone || y > o.top + 4) return false;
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
      if (!h.floors || h.kind === 'asuna' || h.gone) continue;   // 小屋、码头、平台没有窗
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
      if (h.kind === 'asuna' || h.gone || !ROOF_PL.hasDormer(hi)) continue;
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
  // 街上的小东西：主街上离中段最近、而且镜头左右晃到的地方都空的那一个；从路中间那一侧看
  const street = (kind, dist, h, ref = [-10, -430]) => {
    const L = (DRESS.spots()[kind] || []).slice().sort((a, b) => (a[0] - ref[0]) ** 2 + (a[2] - ref[1]) ** 2 - (b[0] - ref[0]) ** 2 - (b[2] - ref[1]) ** 2), ax = (UG.x - WG.x) / AV_LEN, az = (UG.z - WG.z) / AV_LEN; let first = null;
    for (const [x, y, z] of L.slice(0, 40)) {
      const s = (x - WG.x) * ax + (z - WG.z) * az, [nx, nz] = norm(WG.x + ax * s - x, WG.z + az * s - z), o = { mode: 'sway', target: [x, y + h, z], n: [nx, nz], dist }; first = first || o;
      if ([-0.45, 0, 0.45].every((ang) => { const c = Math.cos(ang), q = Math.sin(ang), dx = nx * c - nz * q, dz = nx * q + nz * c; return [0.5, 1].every((f) => clear(x + dx * dist * f, y + h + 1, z + dz * dist * f)); })) return o;
    }
    return first || orbit([0, 60, -500], 200, 80);
  };
  // 街边的树：找一个方向，镜头在 8.5 m 外左右晃到的地方都没有别的树、别的房子
  const streetTree = (kind) => {
    const L = DRESS.probe(true).treeList || [];
    for (const [x, z, k] of L) {
      if (k !== kind) continue; const y = islandH(x, z);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, ok = [-0.45, -0.2, 0, 0.2, 0.45].every((d) => [0.45, 0.75, 1].every((f) => {
          const px = x + Math.cos(a + d) * 8.5 * f, pz = z + Math.sin(a + d) * 8.5 * f;
          return clear(px, y + 3.9, pz) && Math.abs(gH(px, pz) - y) < 1.6 && !L.some((o) => (o[0] !== x || o[1] !== z) && Math.hypot(o[0] - px, o[1] - pz) < 3.6) && !lay.trees.some((o) => !o.gone && Math.hypot(o.x - px, o.z - pz) < o.s + 1);
        }));
        if (ok) return { mode: 'sway', target: [x, y + 2.9, z], n: [Math.cos(a), Math.sin(a)], dist: 8.5 };
      }
    }
    return null;
  };
  const PIER_END = () => [PLAZA.x + PLAZA.r + PIER.len - 8, PLAZA.z];
  // 一棵树：岛上（离岛中心 700 m 内）周围最空的那棵，绕一圈 8 个位置镜头都是空的（🔴以前挑最密那片里的，镜头钻进旁边的树冠，满屏一片绿）
  function treeShot(type, kr, kh) {
    const ts = lay.trees.filter((o) => !o.gone && o.type === type && Math.hypot(o.x - IC.x, o.z - IC.z) < 700).map((t) => {
      let m = 1e9; for (const o of lay.trees) if (o !== t && !o.gone) m = Math.min(m, (o.x - t.x) ** 2 + (o.z - t.z) ** 2);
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
    { id: 'house', cat: '建築', name: '民房', en: 'Town house', desc: '城裡最多的房子：白牆、四坡屋頂，三到六層；整城一千六百多棟，高矮、屋頂顏色各不同。遠處牆上的窗是畫的，走近了換成真的窗框（見「零件」）。',
      pick: () => { const h = nearest(allHouses.filter((o) => !o.gone && o.floors >= 4 && o.roof === 'hip' && o.kind !== 'asuna'), 60, -430); return orbit([h.x, h.top - 4, h.z], 30, 12); } },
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
    { id: 'st_lamp', cat: '街上', name: '鑄鐵路燈', en: 'Cast-iron street lamp', desc: '八角燈座、帶凹槽的燈柱、一圈小金冠的燈籠；掛藍底金徽長旗和吊花籃。', pick: () => street('lampAv', 5.2, 3.2) },
    { id: 'st_bench', cat: '街上', name: '長椅', en: 'Park bench', desc: '弧形椅背的木條長椅，鑄鐵捲花扶手，每條木條都有銅螺絲。', pick: () => street('bench', 3.0, 0.55) },
    { id: 'st_pots', cat: '街上', name: '白石花箱和石甕', en: 'Planters & urns', desc: '白石花箱四面嵌藍琺瑯板、金菱花；石甕有一瓣瓣凸稜和捲耳。', pick: () => street('small', 4.6, 1.5) },
    { id: 'st_trough', cat: '街上', name: '長花槽', en: 'Flower trough', desc: '白石花槽，三格藍琺瑯板帶金框，滿滿一排花。', pick: () => street('trough', 3.4, 0.6) },
    { id: 'st_barrels', cat: '街上', name: '木桶和木箱', en: 'Barrels & crates', desc: '一片片桶板拼成的木桶、帶鉚釘的鐵箍；木箱裡裝滿蘋果。', pick: () => street('barrels', 3.4, 0.5) },
    { id: 'st_cafe', cat: '街上', name: '露天咖啡座', en: 'Café table', desc: '大理石圓桌、曲木椅、藍白陽傘；桌上有茶具和草莓蛋糕。', pick: () => street('cafe', 4.4, 1.1) },
    ...(XTREES.length ? [{ id: 'xmastree', cat: '街上', name: '聖誕樹', en: 'Christmas tree', desc: '大廣場、水門口、主街各一棵，最高的十六公尺：一千顆小燈、兩百多顆彩球、紅緞帶，樹頂一顆星，樹下堆著禮物。', time: 'night',
      pick: () => { const t = XTREES[0], n = norm(-0.995, 0.1); return { mode: 'sway', target: [t.x, t.y + 8, t.z], n, dist: 24 }; } }] : []),   // 从雪橇、火盆那一侧看，左右晃都碰不到中间的转移门
    ...(XPLAN.items.length ? [{ id: 'snowman', cat: '街上', name: '雪人', en: 'Snowman', desc: '戴帽子、圍紅圍巾的雪人：廣場兩個、水門口一個。', credit: 'winter-christmas-pack · Km · CC BY-SA 4.0',
      pick: () => { const q = XPLAN.items.filter((o) => o.k === 'man'), m = q.find((o) => o.zone === 'street') || q[0]; return { mode: 'sway', target: [m.x, m.y + 0.95 * m.s, m.z], n: [Math.sin(m.yaw), Math.cos(m.yaw)], dist: 4 }; } }] : []),
    { id: 'tree', cat: '自然', name: '圓樹', en: 'Round tree', desc: '街邊的闊葉樹：樹幹、抓地的樹根、一根根枝，樹冠一團團葉片，會隨風擺。',
      pick: () => streetTree('linden') || treeShot('round', 4, 0.8) },
    { id: 'conifer', cat: '自然', name: '針葉樹', en: 'Conifer', desc: '細長的深綠針葉樹：一根樹幹加上下兩層圓錐。',
      pick: () => treeShot('conifer', 5, 1.2) },
    { id: 'arch', cat: '自然', name: '夕暮沙灘的岩拱', en: 'Rock arch', desc: '西邊沙灘上的天然岩拱。', pick: () => orbit([ARCH.x, 12, ARCH.z], 84, 9, { spin: 0.06 }) },
    { id: 'peak', cat: '自然', name: '岩峰', en: 'Rock Peak', desc: '城堡後面的岩峰，島上最高的地方。', pick: () => orbit([PEAK.x, gH(PEAK.x, PEAK.z) - 90, PEAK.z], 540, 50, { spin: 0.05 }) },
    { id: 'islet', cat: '自然', name: '湖上的小島', en: 'Islet', desc: '湖上散著的小島，有的上面有小屋和樹。',
      pick: () => { const isl = islets.filter((i) => !i.v).sort((a, b) => (b.huts || []).length - (a.huts || []).length || b.R - a.R)[0];   // 小屋最多那座（最大那座是岩拱的沙滩，跟「岩拱」重复）
        return orbit([isl.x, 4, isl.z], isl.R * 2.4, isl.R * 0.5, { spin: 0.08 }); } },
    { id: 'sail', cat: '湖上', name: '帆船', en: 'Sailboat', desc: '湖上繞圈的單桅帆船：一條條疊起來的船板、繩梯、帆上繡城徽，每艘漆色不同；後面拖一道白浪。', pick: () => follow(boat((b) => b.kind === 'loop' && b.sail), 16, 6) },
    { id: 'ferry', cat: '湖上', name: '渡船', en: 'Ferry', desc: '碼頭到水門的渡船：條紋遮陽篷、軟墊長椅、繩欄杆、四盞燈；沿航線來回，兩頭各停二十五秒。', pick: () => follow(boat((b) => b.kind === 'route' && b.s > 1), 26, 9) },
    { id: 'rowboat', cat: '湖上', name: '租的小船', en: 'Rental boat', desc: '水門港到針葉島的划槳小船：看得到肋骨、船槳、野餐籃和水桶。', pick: () => follow(boat((b) => b.kind === 'route' && b.s < 1), 12, 5) },
    { id: 'people', cat: '人', name: '行人', en: 'Pedestrian', desc: '主街、橫街、湖濱街上走來走去的人；夜裡少一點。', pick: () => follow(walker(), 6, 1.2, { spin: 0.2 }) },
    { id: 'living', cat: '室內', name: '亞絲娜的家・客廳', en: 'Living room', desc: '照原作設定集：壁爐、白色扶手椅、綠地毯、拱頂落地窗和弧形天花板。', pick: room([1.0, 1.6, 0.8], [-3.5, 1.2, -3.0]) },
    { id: 'window2', cat: '室內', name: '落地窗和陽台', en: 'French window & balcony', desc: '白紗窗簾拉在兩邊，看出去是湖。', pick: room([-0.2, 1.6, -1.2], [-1.5, 1.5, -4.6]) },
    { id: 'kitchen', cat: '室內', name: '廚房', en: 'Kitchen', desc: '黑鐵烤爐、深綠下櫃、白瓷磚中間一排綠花磚、紅磚柱。', pick: room([2.0, 1.6, 0.6], [4.6, 1.2, -3.6]) },
    { id: 'bedroom', cat: '室內', name: '臥室', en: 'Bedroom', desc: '四柱木床、床頭小燈、天花板一根根木樑。', pick: room([0.0, 1.6, 1.8], [-4.0, 0.8, 3.2]) },
    { id: 'clouds', cat: '天空', name: '黃昏的雲', en: 'Dusk clouds', desc: '湖面上一層層會慢慢飄的雲，黃昏被夕陽照成橘紅色。', time: 'dusk',
      pick: () => { const [x, z] = PIER_END(); return fixed([x, PIER.y + 1.7, z], [x + 500, 130, z + 130]); } },
  ];
  const CAT_EN = { 建築: 'Buildings', 零件: 'Details', 街上: 'On the street', 自然: 'Nature', 湖上: 'On the lake', 人: 'People', 室內: 'Interior', 天空: 'Sky' };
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
    infoB.textContent = label(it); infoP.textContent = [LANG === 'en' ? (window.__gde && window.__gde[it.id]) || '' : it.desc, it.credit ? 'Model: ' + it.credit : ''].filter(Boolean).join(' ');   // credit＝外部模组的作者和授权（CC BY 要署名；不参加搜索）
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
      inTree: lay.trees.some((o) => { if (o.gone) return false; const c = camera.position; return Math.hypot(c.x - o.x, c.z - o.z) < o.s * 0.9 && c.y < islandH(o.x, o.z) + o.s * (o.type === 'conifer' ? 3.5 : 1.9); }),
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

await BOOT.step('正在上色…', 0.9);
// ---------- 启动 ----------
setView(VIEWS[params.get('view')] ? params.get('view') : 'oblique');   // 一打开默认斜看（2026-12-19 用户「一进网页我要默认就是斜看」）；?view= 指定别的
if (TIMES[params.get('time')]) setTime(params.get('time')); else if (!params.get('view')) setTime('night');   // 一打开就是夜晚（2026-12-24 用户「现在进页面我要默认夜晚」）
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
  scene.fog = LAB.v === 'high' ? new THREE.Fog(TIMES[state.time].sky, 3000, 14000) : new THREE.Fog(TIMES[state.time].sky, ...(TIMES[state.time].fog || [1400, 5600]));   // 广场附近照广场视角的雾
  sunGlow.visible = !!(TIMES[state.time].glow || TIMES[state.time].moon) && c[1] < CEIL[LAB.v] - 20;
}
// 检查用（_local/stair_shots.cjs）：不重开网页，直接把镜头挪到别处拍下一张
window.__camGo = (c, lk, fov) => { if (fov) { state.fov = fov; applyLens(); } state.target.set(...lk); camera.position.set(...c); camera.lookAt(state.target); };
// ?walk=1：一打开就步行（有 cam / look 的话从那里、朝那个方向开始；fov 照样可以指定）
if (params.get('walk') || params.get('fly')) {
  const c = camera.position, t = state.target, hasCam = params.get('cam') && params.get('look');
  WALK.enter(hasCam ? [c.x, c.z, Math.atan2(-(t.x - c.x), -(t.z - c.z)), c.y] : null, params.get('fly') ? 'fly' : 'walk');
  if (params.get('fov')) { state.fov = Number(params.get('fov')); applyLens(); }
}
if (params.get('nolabels')) for (const id of ['labels', 'flag', 'clock', 'sill', 'help', 'helpBtn', 'bigname', 'hint', 'scale', 'scrim', 'joy', 'vert', 'homeBtn']) { const el = document.getElementById(id); if (el) el.style.visibility = 'hidden'; }
const statsEl = document.getElementById('stats');
let frames = 0, readyFrames = 0, shadersReady = false;
// 等所有着色器编译完再报「准备好」：浏览器刚启动时着色器是在后台编译的，还没编完的物体 three.js 会先跳过不画
// （2026-12-19 拍图时偶尔天花板全黑、广场地砖不见，就是抢在编译完之前拍了）
window.__bootR = renderer; BOOT.log.push([Math.round(performance.now()), '边盖边编译：送了 ' + renderer.info.programs.length + ' 支，花 ' + Math.round(earlyMs) + ' 毫秒']); RT_E.dispose(); GI.attach(scene); const giReady = GI.load(); window.__gi = GI;   // 全城受光的材质都接上先算好的光（一定要在下面的预先编译之前）
// 藏着的东西（夜晚那组灯、另一套迷宫区、太阳 / 月亮光晕）也一起先编译：短暂设成看得见、编译完马上还原
//   （项目优化指南 docs/guides/web3d-optimization-guide.md 第 2 条；不然第一次切到夜晚、切视角会顿一下）
{
  const lateG = HOME.home.inside, lateP = lateG.parent; lateG.removeFromParent();   // 亚丝娜家室内（着色器最大，一支要编译 4 秒）：不挡着开网页，开好以后在背景慢慢编译（见下面的 late）
  if (SANTA3.o) { SANTA3.on = true; scene.add(SANTA3.o.obj); SANTA3.o.all(); }   // 赶上了：跟整座城一起编译、一起先传进显卡（这时每个点都丢掉，看不见）
  const hidden = [];
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  // 真的画的时候用哪几套就编译哪几套（2026-12-20 重写；以前只编译「直接画到画面、有雾」那套，
  //   从斜看第一次切到岛视角要现场编译 16 套，第一次点视角按钮会顿一下）：
  //   ① 开了后处理（FX_LEVEL > 0）时场景先画到画布外的图、最后才统一做色调映射，材质要的是「没有色调映射」那套（湖面倒影也是画到画布外）
  //      ——compileAsync 照「当下接着哪张图」决定，所以先接上一张 8×8 的小图再编译；没开后处理时才编译直接画到画面那套
  //   ② 贴地视角有雾、岛 / 远景这种高空视角没雾：共用一套（2026-12-24；没雾＝雾推到无限远）
  //   compileAsync 当场就把要编译的东西收集好了，雾、小图马上换回来不影响
  const fog0 = scene.fog, rt8 = new THREE.WebGLRenderTarget(8, 8), jobs = [giReady];   // 光的图也等它载完、合成好（载不到也会往下走）
  for (const f of [fog0 || noFog()]) {   // 有雾、没雾共用一套（见 noFog）
    scene.fog = f;
    if (FX_LEVEL === 0) jobs.push(renderer.compileAsync(scene, camera));
    renderer.setRenderTarget(rt8); jobs.push(renderer.compileAsync(scene, camera)); renderer.setRenderTarget(null);
  }
  scene.fog = fog0;
  await BOOT_SHADERS('正在上色…'); if (EARLY_SMALL) EARLY_SMALL(); if (EARLY_ABBEY) for (const o of EARLY_ABBEY.children) { o.material.dispose(); o.geometry.dispose(); }
  // 城堡的共用贴图（castle.js）也要载完、先传给显卡，才算准备好（不然第一次看到城堡才传）
  jobs.push(CASTLE_OBJ.ready.then(() => { for (const t of CASTLE_OBJ.textures) renderer.initTexture(t); }));
  jobs.push(MTN.ready.then(() => { for (const t of MTN.textures) renderer.initTexture(t); }));
  jobs.push(ABBEY_OBJ.ready.then(() => { for (const t of ABBEY_OBJ.textures) renderer.initTexture(t); }));
  jobs.push(DRESS.ready.then(() => { for (const t of DRESS.textures) renderer.initTexture(t); }));   // 街上植物、旗子的那张合图
  jobs.push(TK.ready.then(() => {   // 船的材质有雾、没雾两套都先编译好（warm_check ②抓到过：第一次切到看全岛会现场编译）
    for (const t of TK.textures()) renderer.initTexture(t);
    if (!BOATS.mesh) return null;
    const f0 = scene.fog, rt = new THREE.WebGLRenderTarget(8, 8), w = [];
    for (const f of [fog0 || noFog()]) { scene.fog = f; if (FX_LEVEL === 0) w.push(renderer.compileAsync(BOATS.mesh, camera, scene)); renderer.setRenderTarget(rt); w.push(renderer.compileAsync(BOATS.mesh, camera, scene)); renderer.setRenderTarget(null); }
    scene.fog = f0; return Promise.all(w).then(() => rt.dispose());
  }));     // 真石头、船的贴图（texkit.js）
  jobs.push(PAVE.ready.then(() => { for (const t of PAVE.textures) renderer.initTexture(t); }));     // 路面的卵石贴图（ground.js）
  window.__lateReady = false; const late = () => { const rt = new THREE.WebGLRenderTarget(8, 8), r0 = renderer.getRenderTarget(), w = []; if (FX_LEVEL === 0) w.push(renderer.compileAsync(lateG, camera, scene)); renderer.setRenderTarget(rt); w.push(renderer.compileAsync(lateG, camera, scene)); renderer.setRenderTarget(r0); const end = () => { rt.dispose(); window.__lateReady = true; }; Promise.all(w).then(end, end); };
  // 没赶上的（网路慢）：画面都稳了以后在背后编译、一件一件传进显卡，好了才接上
  const santa3 = async () => { try {
    if (SANTA3.on || !SANTA3.p) return; await SANTA3.p; const o = SANTA3.o, frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (!o) return; SANTA3.on = true;
    const rt = new THREE.WebGLRenderTarget(8, 8), r0 = renderer.getRenderTarget(), w = []; if (FX_LEVEL === 0) w.push(renderer.compileAsync(o.obj, camera, scene)); renderer.setRenderTarget(rt); w.push(renderer.compileAsync(o.obj, camera, scene)); renderer.setRenderTarget(r0); await Promise.all(w); rt.dispose();
    o.obj.visible = false; scene.add(o.obj); for (let i = 0; o.warm(i); i++) await frame(); SKY.sleigh.solid(o); window.__santa3 = o;
  } catch (e) { console.warn('立体的圣诞老人没载到，先用平的', e); } };
  // 影子用的着色器先编译：three 画影子时不管雾，所以要在「没有雾」的状态下编译，配方才对得上
  const deepCompile = (q) => { const f = scene.fog; scene.fog = null; try { return renderer.compileAsync(q, camera, scene); } finally { scene.fog = f; } };
  // 后来才放进场景的东西：一格画一件到 8×8 的小图上（不管看不看得到），顶点资料先传给显卡；最后连影子一起画一次。不然第一次走到那里会顿半秒
  const preheat = async (root) => {
    const rt = new THREE.WebGLRenderTarget(8, 8), next = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))), L = []; root.traverse((m) => { if (m.isMesh || m.isPoints) L.push(m); });
    const draw = (ms, shadow) => {
      const back = [], lights = [], r0 = renderer.getRenderTarget(), mask = camera.layers.mask, n0 = renderer.shadowMap.needsUpdate;
      for (const m of ms) { for (let q = m; q && q !== scene; q = q.parent) { const v = q.visible; back.push(() => { q.visible = v; }); q.visible = true; } const c = m.frustumCulled; m.frustumCulled = false; m.layers.enable(30); back.push(() => { m.frustumCulled = c; m.layers.disable(30); }); }
      scene.traverse((o) => { if (o.isLight) { o.layers.enable(30); lights.push(o); } });
      try { camera.layers.set(30); renderer.shadowMap.needsUpdate = shadow; renderer.setRenderTarget(rt); renderer.render(scene, camera); }
      finally { renderer.setRenderTarget(r0); renderer.shadowMap.needsUpdate = n0; camera.layers.mask = mask; for (const l of lights) l.layers.disable(30); while (back.length) back.pop()(); }
    };
    for (const m of L) { draw([m], false); await next(); }
    draw(L.filter((m) => m.castShadow), true); SHADOW.markDirty(); rt.dispose();   // 影子图刚才只画了这几件 → 下一格整张重画
  };
  // 大圣诞树：背后载、背后编译，好了才放进场景
  const xmasGo = async () => { try {
    const o = await buildXmas({ groundH, vh: NIGHT_U.uVH, fog: NIGHT_U.uFog, half: FX_LEVEL < 2 }); GI.attach(o.obj); o.update(0, camera.position); const rt = new THREE.WebGLRenderTarget(8, 8), r0 = renderer.getRenderTarget(), w = [], vis = []; o.obj.traverse((m) => { vis.push([m, m.visible]); m.visible = true; for (const k of ['map']) if (m.material && m.material[k]) renderer.initTexture(m.material[k]); });
    if (FX_LEVEL === 0) w.push(renderer.compileAsync(o.obj, camera, scene)); renderer.setRenderTarget(rt); w.push(renderer.compileAsync(o.obj, camera, scene)); { let q = null; o.obj.traverse((m) => { if (!q && m.customDepthMaterial) { q = Object.create(m); q.material = m.customDepthMaterial; } }); if (q) w.push(deepCompile(q)); } renderer.setRenderTarget(r0); for (const [m, v] of vis) m.visible = v; await Promise.all(w); rt.dispose();
    scene.add(o.obj); XMAS = o; o.snap(); SHADOW.markDirty(); await preheat(o.obj); window.__xmas = o;
  } catch (e) { XTREES.off = true; console.warn('圣诞树没载到', e); } };
  const go = () => { shadersReady = true; if (LITE < 2) setTimeout(xmasGo, 1300); setTimeout(late, 1500); setTimeout(santa3, 3500); }; Promise.all(jobs).then(go, go);
  // 圣诞市集：画面稳了以后先在背后编译，再一件一件载、一件一件淡进来
  const xpackGo = async () => { try {
    const o = await buildXpack({ renderer, plan: XPLAN, topY: (x, z, zone) => (zone === 'plaza' ? PLAZA.y + 0.02 : TERR.topY(x, z)), night: addNightGround, half: FX_LEVEL < 2, small: HALF }), vs = []; GI.attach(o.group); o.group.traverse((m) => { vs.push([m, m.visible]); m.visible = true; });
    const rt = new THREE.WebGLRenderTarget(8, 8), r0 = renderer.getRenderTarget(), w = []; if (FX_LEVEL === 0) w.push(renderer.compileAsync(o.group, camera, scene)); renderer.setRenderTarget(rt); w.push(renderer.compileAsync(o.group, camera, scene), deepCompile(o.deep)); renderer.setRenderTarget(r0); for (const [m, v] of vs) m.visible = v; await Promise.all(w); rt.dispose();
    o.onChange = () => SHADOW.markDirty(); scene.add(o.group); XPACK = o; window.__xpack = o; await o.start(camera.position); await preheat(o.group); window.__heated = true;
  } catch (e) { XLOST = true; console.warn('圣诞市集没载到', e); } };
  if (!LITE) Promise.all(jobs).then(() => setTimeout(xpackGo, 2200));
  // 再在一张 8×8 的小画布上画一次：藏着的东西（夜晚那组约 2 万个灯点、光圈）的顶点资料也先传给显卡（第一次切夜晚少卡一下）
  //   这一次不按镜头裁掉看不到的东西：镜头背后、左右两边的房子 / 湖面也一起传上显卡，画到画布外（湖面倒影）用的着色器也一起编译
  //   （2026-12-20 步行时第一次往西转头卡 0.5 秒：那一帧才传 44 份顶点资料、编译 3 套着色器；走路检查按 W 正好碰上就只走 4 m）
  //   影子图也一起画一次：所有会投影子的东西（同样不裁）都画进去，影子用的深度材质先编译好；画完标记下一帧重画（藏着的东西不能留下影子）
  const fanW = WATER.fans().map((g) => { const w = new THREE.Mesh(g, water.material); scene.add(w); return w; });   // 近处的水面网格也跟着下面那一趟先传给显卡
  const culled = [];
  scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
  if (PHONE) scene.traverse((o) => { if (o.isMesh && !o.isBatchedMesh && !o.isInstancedMesh && o.geometry) for (const k of ['aAU', 'aAV', 'aRO', 'aCU', 'aCW', 'aCF', 'aCG']) once(o.geometry.attributes[k]); });   // 城堡的贴图座标那些
  await BOOT.step('正在把石頭搬進城…', 1.5);
  {   // 一批一批画（用第 30 号图层挑这一批）：每批的顶点资料大约 10 MB，画完让浏览器喘口气
    const L30 = [], lights = []; scene.traverse((o) => { if (o.isLight) lights.push(o); if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { let b = 0; const g = o.geometry; if (g) { for (const k in g.attributes) { const a = g.attributes[k]; b += (a.data ? a.data.array : a.array).byteLength / (a.data ? 4 : 1); } if (g.index) b += g.index.array.byteLength; } if (o.instanceMatrix) b += o.instanceMatrix.array.byteLength; L30.push([o, b]); } });
    const mask = camera.layers.mask; for (const l of lights) l.layers.enable(30);
    for (let i = 0; i < L30.length;) {
      const now = []; let b = 0; while (i < L30.length && (now.length === 0 || (b + L30[i][1] < 1e7 && now.length < 24))) { b += L30[i][1]; now.push(L30[i][0]); i++; }
      for (const o of now) o.layers.enable(30); camera.layers.set(30); renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(rt8); renderer.render(scene, camera); renderer.setRenderTarget(null); camera.layers.mask = mask; for (const o of now) o.layers.disable(30);
      await BOOT.tick();
    }
    for (const l of lights) l.layers.disable(30); rt8.dispose();
  }
  for (const o of culled) o.frustumCulled = true; for (const w of fanW) w.removeFromParent();
  await BOOT.step('正在量湖有多深…', 0.2);
  WATER.warm();   // 湖面倒影的画布也先开到真的大小（以前第一次看到湖才开）
  for (const o of hidden) o.visible = false;
  if (SANTA3.on) { SANTA3.o.warm(99); SKY.sleigh.solid(SANTA3.o); window.__santa3 = SANTA3.o; }
  lateP.add(lateG);
  SHADOW.reset();   // compileAsync 当场就把要编译的东西收集好了，这里马上还原不影响
  // 各时间的天空渐层也先画好、先传给显卡（以前第一次切到黄昏 / 夜晚才现画）
  //   全景渐层图第一次当背景时，three 要先转成方盒、再编译画背景的着色器 → 先换上去、在 8×8 小图上各画一次
  //   （用真的场景：画背景的着色器跟着场景有没有影子走，空场景编出来的对不上；这次照常裁掉看不到的东西，只多画两次小图）
  //   （2026-12-20 以前第一次切到广场视角（换成黄昏）才现场转、现场编译 2 套）
  await BOOT.step('正在畫三個時間的天空…', 0.1);
  const bg0 = scene.background, rtS = new THREE.WebGLRenderTarget(8, 8);
  for (const [name, T] of Object.entries(TIMES)) if (T.grad) {
    if (!skyTex[name]) skyTex[name] = skyGradient(T.grad, T.glow);
    renderer.initTexture(skyTex[name]);
    scene.background = skyTex[name]; renderer.setRenderTarget(rtS); renderer.render(scene, camera); renderer.setRenderTarget(null); await BOOT.tick();
  }
  scene.background = bg0; rtS.dispose();
  await BOOT.step('正在讓天光照進來…', 0.1);
  if (FX_LEVEL > 1) for (const n of Object.keys(TIMES)) { CINEFX.warm({ [n]: CLOUDS.env(n) }); await BOOT.tick(); }   // 一个时间一个时间做
  SKY.freeEnv(); await BOOT.step('正在擦亮鏡頭…', 0.6); FX.warm();   // 三个时间的环境反光图先做好
  for (const t of [WALL_NOISE]) renderer.initTexture(t);   // WALL_NOISE＝墙、屋顶的噪声图（房子那段）
}
if (FX_LEVEL > 1) scene.traverse((o) => { if (o.isMesh && o.renderOrder === 0 && !o.material.transparent && /^(parts|dress|people|trees|boats)/.test(o.name)) o.renderOrder = -20; });
await BOOT.step('馬上就好…', 0.4);
renderer.setAnimationLoop(() => {
  FX.frameStart(); FX.watch(performance.now());   // 太慢自动降级
  if (sunGlow.visible) sunGlow.position.copy(camera.position).addScaledVector(glowDir, 7000);
  WALK.update();  // 步行 / 飞行：先走一步、再按新的位置搭零件、放行人
  MAP.update();                    // 地图开着的话，红点跟着走
  HOME.update();                   // 亚丝娜家：门口按钮、进出、离远了不画室内
  GALLERY.update();                // 素材图鉴：绕著那件东西转 / 跟著船和人
  PARTS.update(camera);   // 镜头走远了就重搭附近房子的真零件
  ROOFS.update(camera);   // 走近的屋顶现做脊瓦、檐沟、檐口的瓦
  HERO.tick(WALK.on); FX.dof(HERO.shown ? 0.4 : 1);   // 不在步行了就把角色收起来；有角色时景深调弱（角色在近处，背景不能糊成一片）
  CINEFX.update(camLow());         // 浮尘、花瓣、鸟：跟着镜头
  MTN.sun(sun.position, sun.target.position);
  ABBEY_OBJ.update(camera, performance.now() / 1000);   // 修道院：走近的那几块慢慢换精细版
  if (XMAS) XMAS.update(performance.now() / 1000, camera.position);   // 圣诞树：换远近、小灯轻轻闪
  GI.update(performance.now());    // 先算好的光：图载好后淡进来、跟着时间变
  LAMPS.update(camera.position, performance.now() / 1000, scene.fog);   // 灯：近的用细一点的玻璃、火苗的时钟
  if (XPACK) XPACK.update(camera.position);   // 圣诞市集：远近、淡进淡出
  PITS.update(camera.position); DRESS.update(camera.position);   // 街上的植物和小物：同样只搭镜头附近的；风的时钟
  PEOPLE.update(camera.position);  // 行人往前走、只画镜头附近的
  TREES.update(camera.position, LAB.v);   // 树：远的块换成替身；迷宫区两套只显示现在那一套
  SHADOW.update();                 // 阴影：要重画才重画（贴地时跟着镜头走）
  BOATS.update();                  // 湖上的船（第 8 段）
  ISLET_HUT.update(camera.position);
  SHORE.update();                  // 沙滩、岸边的草和小东西
  GRASS.update();                  // 附近的草：近的先长、远的变矮
  for (const [q, m, f, r] of ISL_LOD) { const on = !q.v || q.v === LAB.v, d = Math.hypot(camera.position.x - q.x, camera.position.y, camera.position.z - q.z); m.visible = on && d < r; f.visible = on && d >= r; }
  for (const q of islets) if (q.knoll) q.knoll.m.visible = (!q.v || q.v === LAB.v) && Math.hypot(camera.position.x - q.x, camera.position.y, camera.position.z - q.z) < q.R + 420;   // 小岛上的石头：远了不画
  for (const [v, m, c, r] of LAB_FINE) m.visible = v === LAB.v && camera.position.distanceTo(c) < r + 650;
  CLOUDS.update();
  PXK.value = RES.s;   // 走动时少画几成（照像素大小换精细度的地方都乘它）
  if (nightGroup.visible) {   // 夜晚的灯晕要知道画面多高、雾从哪里开始
    NIGHT_U.uVH.value = renderer.domElement.height;
    if (scene.fog) NIGHT_U.uFog.value.set(scene.fog.near, scene.fog.far); else NIGHT_U.uFog.value.set(1e8, 2e8);
  }
  DEPTH1.update(); WATER.render(); FX.afterReflection();   // 湖面倒影先画（贴地才画）
  renderer.render(scene, camera);
  updateLabels();
  updateScale();
  if (++frames % 30 === 1) {
    const info = FX.sceneStats();   // 只算场景那一趟（倒影、后处理另算 all）
    statsEl.innerHTML = LANG === 'en' ? `Houses ${HOUSE_N} · Trees ${treeCount}<br>This view: ${info.calls} draw calls · ${(info.triangles / 1e6).toFixed(2)} M triangles`
      : `房屋 ${HOUSE_N} 棟｜樹 ${treeCount} 棵<br>本畫面：繪製 ${info.calls} 次（含倒影・後製 ${info.all}）｜三角面 ${(info.triangles / 10000).toFixed(1)} 萬`;
    window.__mapStats = { houses: HOUSE_N, trees: treeCount, calls: info.calls, triangles: info.triangles, callsAll: info.all, view: state.view };
  }
  if (shadersReady && ++readyFrames === 6) { window.__mapReady = true; BOOT.done(); }
});
window.__map = { setView, setTime };
// 界面（ui.js）要用的：换时间、离开走路、换到第几个取景点、现在站在哪朝哪（没走路时＝镜头在哪、对着哪）
window.__ui = {
  setTime, leave: () => WALK.exit(), vista: (i) => VP.go(i), mapApply: () => MAP.apply(),
  pose() { const c = camera.position, t = state.target; if (WALK.on) { const [x, z, yaw] = WALK.pos; return { on: true, x, z, yaw, tx: x, tz: z }; } return { on: false, x: c.x, z: c.z, yaw: Math.hypot(t.x - c.x, t.z - c.z) < 1 ? 0 : Math.atan2(c.x - t.x, c.z - t.z), tx: t.x, tz: t.z }; },
};
// 检查用（道路拍照检查 _local/road_audit）：画面上这一点是哪个物体——名字链、几何属性、材质颜色
window.__pickObj = (cx, cy) => {
  const r = renderer.domElement.getBoundingClientRect(), rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
  return rc.intersectObjects(scene.children, true).slice(0, 3).map((o) => {
    const n = []; for (let ob = o.object; ob; ob = ob.parent) n.push(ob.name || ob.type);
    const m = Array.isArray(o.object.material) ? o.object.material[0] : o.object.material;
    return { d: +o.distance.toFixed(1), p: o.point.toArray().map((v) => +v.toFixed(1)), chain: n.join(' < '), attrs: Object.keys(o.object.geometry.attributes).join(','), tris: (o.object.geometry.index ? o.object.geometry.index.count : o.object.geometry.attributes.position.count) / 3, col: m && m.color ? m.color.getHexString() : '', ud: JSON.stringify(o.object.userData).slice(0, 80) };
  });
};
