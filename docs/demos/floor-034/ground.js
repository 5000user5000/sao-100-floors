// 第 34 層 3D — 地面共用模組（微地形高度＋雙 tile shader 混合）
// ai_assisted: true | ai_role: 人類層主定生態狀態機與獵區拓撲，AI 協助實作，待層主逐字審校 | human_curator: @jacky013579
// 零自有二進位：高度為解析函數、材質增強為 onBeforeCompile 注入，不新增貼圖資產。
//
// groundHeightAt(x,z)：獵區微起伏（0–0.14m 丘狀，永遠 ≥0 故散佈件只會微埋不會浮空）。
// 鎮內（r<190）、城門走廊銜接段、傳送落點、溪流水面、五區地面盤外緣一律趨近 0，
// 地面盤頂點／獸道帶／散佈件／玩家／魔物／水鹿／幼獸共用同一函式，腳步高度一致。
// enhanceGroundMaterial(mat, opts)：同一張程序貼圖以 micro（原 tile）＋macro（旋轉
// 34°、約 6 倍尺度）＋detail（旋轉、2.63 倍頻）三層取樣依世界座標 value-noise
// 遮罩混合，破除 tile 方格接縫與重複圖案；同時以大尺度色斑 tint 與
// roughness 變化（濕暗處降粗糙反光）消除色塊平坦感。bump 由呼叫端以同貼圖設定。
// 第四輪：macro/detail 只當低頻色斑——取樣後壓縮對比並去飽和，否則 macro 會把
// 石粒/落葉/磚縫放大成巨型卵形圖案（野外卵石牆、廣場幽靈大磚的根因）；
// 近景顆粒依相機距離淡出，遠景不再噪點閃爍、近景不糊。

// C 區溪流折線（field.js 引用並 re-export；高度函式需避開水面）
export const STREAM_PTS = [[232, -248], [210, -228], [228, -202], [198, -184], [206, -158], [178, -140]];

const ZONE_DIRS = [[-0.72, -0.69], [0, -1], [0.72, -0.69], [-0.72, 0.72], [0.28, 0.96]]
  .map(([dx, dz]) => { const l = Math.hypot(dx, dz); return [dx / l, dz / l]; });
const GATE_ANGS = [-Math.PI / 2, -Math.PI * 3 / 4, Math.PI * 3 / 4];
const sstep = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function streamDist(x, z) {
  let best = 1e9;
  for (let i = 0; i < STREAM_PTS.length - 1; i++) {
    const [ax, az] = STREAM_PTS[i], [bx, bz] = STREAM_PTS[i + 1];
    const vx = bx - ax, vz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
    best = Math.min(best, Math.hypot(x - (ax + vx * t), z - (az + vz * t)));
  }
  return best;
}

export function groundHeightAt(x, z) {
  const r = Math.hypot(x, z);
  if (r < 190) return 0; // 鎮內與城門洞全平（碰撞/走廊稽核不受影響）
  let env = sstep(190, 224, r);
  // 五區地面盤（中心 r268、半徑 88）外緣收平，避免盤緣懸崖；盤外獸道亦隨之收平
  let dCenter = 1e9, dLanding = 1e9;
  for (const [ux, uz] of ZONE_DIRS) {
    dCenter = Math.min(dCenter, Math.hypot(x - ux * 268, z - uz * 268));
    dLanding = Math.min(dLanding, Math.hypot(x - ux * 228, z - uz * 228));
  }
  env *= 1 - sstep(66, 87, dCenter);
  env *= sstep(4.5, 12, dLanding); // 傳送落點平坦
  env *= sstep(5.5, 11, streamDist(x, z)); // 溪流水面與岸邊不隆起穿水
  for (const ang of GATE_ANGS) { // 城門銜接段（石板→泥土）保持平坦，碎板嵌入另行處理
    const dx = Math.cos(ang), dz = Math.sin(ang);
    const along = x * dx + z * dz, lat = Math.abs(-x * dz + z * dx);
    if (along > 178 && along < 222 && lat < 9)
      env *= Math.max(sstep(7, 9, lat), sstep(208, 222, along));
  }
  if (env <= 0.001) return 0;
  const n1 = 0.55 * Math.sin(x * 0.23 + z * 0.11 + 1.3)
    + 0.45 * Math.sin(-x * 0.14 + z * 0.29 + 4.1); // 波長約 20–27m 大丘
  const n2 = 0.6 * Math.sin(x * 0.47 - z * 0.31 + 2.2)
    + 0.4 * Math.sin(x * 0.36 + z * 0.52); // 波長約 10–13m 小丘
  const h = 0.062 + 0.048 * n1 + 0.028 * n2;
  return Math.min(0.14, Math.max(0, h)) * env;
}

/* 地面材質增強：雙 tile（micro+macro 旋轉不同尺度）＋detail 層＋色斑＋roughness 變化。
   opts: macroScale（macro 取樣倍率，越小尺度越大）、macroBlend、detailBlend、
   patchScale（色斑噪聲頻率 /m）、tintLo/tintHi（[r,g,b] 乘數）、roughVar、
   wetDrop（暗部降粗糙幅度，濕泥/苔蘚反光）、seed（區間錯開圖案）。 */
export function enhanceGroundMaterial(mat, opts = {}) {
  const o = Object.assign({
    macroScale: 0.16, macroBlend: 0.45, detailBlend: 0.16, patchScale: 0.034,
    tintLo: [0.86, 0.88, 0.82], tintHi: [1.1, 1.08, 1.0],
    roughVar: 0.16, wetDrop: 0, seed: 0
  }, opts);
  mat.onBeforeCompile = shader => {
    shader.uniforms.uMacroScale = { value: o.macroScale };
    shader.uniforms.uMacroBlend = { value: o.macroBlend };
    shader.uniforms.uDetailBlend = { value: o.detailBlend };
    shader.uniforms.uPatchScale = { value: o.patchScale };
    shader.uniforms.uTintLo = { value: o.tintLo };
    shader.uniforms.uTintHi = { value: o.tintHi };
    shader.uniforms.uRoughVar = { value: o.roughVar };
    shader.uniforms.uWetDrop = { value: o.wetDrop };
    shader.uniforms.uSeed = { value: o.seed };
    shader.vertexShader = "varying vec3 vGroundWorld;\n" + shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
       vec4 gwp = vec4(transformed, 1.0);
       #ifdef USE_INSTANCING
         gwp = instanceMatrix * gwp;
       #endif
       vGroundWorld = (modelMatrix * gwp).xyz;`);
    shader.fragmentShader = `
      varying vec3 vGroundWorld;
      uniform float uMacroScale, uMacroBlend, uDetailBlend, uPatchScale;
      uniform float uRoughVar, uWetDrop, uSeed;
      uniform vec3 uTintLo, uTintHi;
      float gHash(vec2 p) { // 無 sin 的便宜雜湊（軟體渲染/低階 GPU 友善）
        vec2 q = fract(p * vec2(123.34, 456.21));
        q += dot(q, q + 45.32);
        return fract(q.x * q.y);
      }
      float gNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x),
                   mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y);
      }
      float gFbm(vec2 p) { return gNoise(p) * 0.62 + gNoise(p * 2.13 + 7.7) * 0.38; }
      float gPatch = 0.5; float gLum = 0.5;
    ` + shader.fragmentShader
      .replace("#include <map_fragment>", `
        #ifdef USE_MAP
          vec4 microTex = texture2D(map, vMapUv);
          mat2 gRot = mat2(0.82, -0.57, 0.57, 0.82);
          mat2 gRot2 = mat2(0.62, 0.78, -0.78, 0.62); // 第二旋轉角，破單一斜向重複
          vec4 macroTex = texture2D(map, gRot * (vMapUv * uMacroScale) + uSeed);
          vec4 macroTex2 = texture2D(map, gRot2 * (vMapUv * uMacroScale * 1.61) + uSeed * 2.3);
          vec4 detailTex = texture2D(map, gRot * (vMapUv * 2.63) + uSeed * 1.7);
          gPatch = gFbm(vGroundWorld.xz * uPatchScale + uSeed * 3.1);
          float gPatch2 = gFbm(vGroundWorld.xz * uPatchScale * 3.7 + uSeed * 5.3);
          float gMask = smoothstep(0.26, 0.78, gPatch * 0.72 + gPatch2 * 0.28);
          // macro 兩取樣平均＋對比壓縮＋去飽和：只留大尺度明暗/色溫，不留可辨識圖案
          vec3 gMacro = (macroTex.rgb + macroTex2.rgb) * 0.5;
          float gMacroLum = dot(gMacro, vec3(0.333));
          // 只去飽和＋微壓暗，不往 0.5 拉（暗區 A/E/C 會被洗白，v1 實測）
          gMacro = mix(vec3(gMacroLum), gMacro, 0.5) * 0.94;
          float gDetailLum = dot(detailTex.rgb, vec3(0.333));
          vec3 gDetail = mix(vec3(gDetailLum), detailTex.rgb, 0.82);
          vec3 gCol = mix(microTex.rgb, gMacro, uMacroBlend * (0.3 + 0.7 * gMask));
          gCol = mix(gCol, gDetail, uDetailBlend * (0.55 + 0.7 * gPatch2));
          gLum = dot(gCol, vec3(0.333));
          gCol *= mix(uTintLo, uTintHi, gPatch);
          // 中尺度磨損斑（約 4–7m）：踩踏/積塵的明暗起伏，破大面積均勻色塊
          float gWear = gFbm(vGroundWorld.xz * 0.17 + uSeed * 4.7);
          gCol *= 0.95 + gWear * 0.1;
          // 近景細顆粒：世界座標高頻噪聲打散貼圖放大後的糊面；依距離淡出防遠景閃爍
          float gDist = length(vGroundWorld - cameraPosition);
          float gNear = 1.0 - smoothstep(16.0, 46.0, gDist);
          float gGrain = gNoise(vGroundWorld.xz * 2.9 + uSeed) * 0.6
            + gNoise(vGroundWorld.xz * 7.3 + uSeed * 2.0) * 0.4;
          gCol *= 1.0 + (gGrain - 0.5) * (0.05 + 0.11 * gNear);
          // 色斑邊緣微飽和差：乾處偏暖、濕處偏冷，破單色平坦
          gCol *= mix(vec3(0.97, 1.0, 1.03), vec3(1.04, 1.0, 0.94), gPatch2);
          diffuseColor *= vec4(gCol, microTex.a);
        #endif`)
      .replace("#include <roughnessmap_fragment>", `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (gPatch - 0.5) * uRoughVar
          - uWetDrop * (1.0 - smoothstep(0.28, 0.6, gLum)), 0.06, 1.0);`);
  };
  mat.customProgramCacheKey = () =>
    `ground4-${o.macroScale}-${o.macroBlend}-${o.detailBlend}-${o.patchScale}-${o.wetDrop}-${o.seed}`;
  return mat;
}
