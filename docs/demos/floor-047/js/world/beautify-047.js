/**
 * 第 47 層 回憶之丘與繁花之城 — 精緻化接線（2026-12-27，Jimmy 核准全面優化）
 * 職責：
 *  1) 合批接線：flushBatches 前先 flush 招牌圖集與藤蔓葉片全域池；
 *     buildNPCs 後套一般 NPC toon 著色 + 骨骼節點合併（npc-toon.js）。
 *  2) 遠景填充：引用 floor-001 env 套組半木構建築作不可進入的遠景街景
 *     （相對路徑引用、不複製 .glb；CC BY-SA 4.0 署名見本層 README）。
 *  3) env_fountain 粉白 preset 小噴泉（南門花園），不取代廣場主噴泉
 *     （主噴泉有支撐平台/水面動畫，位置不適合整件替換）。
 * 效能：GLB 延遲載入、失敗略過（fail-soft）；遠景建築不投陰影；
 *       無新 PointLight；?noenv 可關閉 env 引用。
 * 依賴（kernel 共享）：THREE, scene, groundH, colCircle, flushBatches,
 *       flushSigns, flushVineLeaves, buildNPCs, applyNpcToon
 * 匯出（kernel 共享）：beautifyStats（window.__beautify047 同步）
 */

let kernel;

/* 遠景半木構：放在城鎮外圍不可進入處，補天際線與街景圍合感。
   座標避開既有環繞房屋（|x|<=39、z<=58）與花道/丘/池塘。 */
const TUDOR = [
  { file: "env_tudor_shop_red.glb", x: -54, z: 42, ry: 2.55, h: 12 },
  { file: "env_tudor_tavern_blue.glb", x: 54, z: 42, ry: -2.55, h: 13 },
  { file: "env_tudor_tavern_blue.glb", x: -60, z: -8, ry: Math.PI / 2, h: 12 },
  { file: "env_tudor_shop_red.glb", x: 60, z: -4, ry: -Math.PI / 2, h: 11.5 },
  { file: "env_tudor_shop_red.glb", x: -24, z: 73, ry: Math.PI, h: 12 },
  { file: "env_tudor_tavern_blue.glb", x: 24, z: 73, ry: Math.PI, h: 12.5 },
];
const FOUNTAIN2 = { file: "env_fountain.glb", x: 7.5, z: 46, ry: 0.4, h: 3.4 };

async function loadEnv() {
  const stats = kernel.beautifyStats;
  let loadEnvGlb;
  try {
    ({ loadEnvGlb } = await import("../../../floor-001/env-model-loader.js"));
  } catch (e) {
    console.info("[beautify] env 載入器未就緒，略過遠景 GLB", e);
    stats.envReady = true;
    stats.envError = String(e && e.message || e);
    return;
  }
  const jobs = [];
  for (const it of TUDOR) {
    jobs.push(loadEnvGlb(it.file, {
      targetHeight: it.h, sinkY: 0.35, preset: "stone",
      castShadow: false, receiveShadow: true,
    }).then((res) => {
      if (!res) return;
      const gy = kernel.groundH ? kernel.groundH(it.x, it.z) : 0;
      res.group.position.set(it.x, gy, it.z);
      res.group.rotation.y = it.ry;
      res.group.name = "env-far:" + it.file;
      kernel.scene.add(res.group);
      if (kernel.colCircle) kernel.colCircle(it.x, it.z, 5.2, gy, gy + it.h);
      stats.envPlaced.push(it.file + "@" + it.x + "," + it.z);
    }).catch(() => {}));
  }
  jobs.push(loadEnvGlb(FOUNTAIN2.file, {
    targetHeight: FOUNTAIN2.h, sinkY: 0.06, preset: "marble",
    castShadow: true, receiveShadow: true,
  }).then((res) => {
    if (!res) return;
    /* 粉白 preset：marble 校準後再把材質色向粉白輕染（此 GLB 材質為本層專用快取） */
    res.group.traverse((n) => {
      if (!n.isMesh) return;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      for (const m of mats) {
        if (m && m.color) m.color.lerp(new kernel.THREE.Color(0xffd9e6), 0.45);
      }
    });
    const gy = kernel.groundH ? kernel.groundH(FOUNTAIN2.x, FOUNTAIN2.z) : 0;
    res.group.position.set(FOUNTAIN2.x, gy, FOUNTAIN2.z);
    res.group.rotation.y = FOUNTAIN2.ry;
    res.group.name = "env-fountain-pink";
    kernel.scene.add(res.group);
    if (kernel.colCircle) kernel.colCircle(FOUNTAIN2.x, FOUNTAIN2.z, 2.0, gy, gy + FOUNTAIN2.h);
    stats.envPlaced.push(FOUNTAIN2.file + "@" + FOUNTAIN2.x + "," + FOUNTAIN2.z);
  }).catch(() => {}));
  await Promise.allSettled(jobs);
  stats.envReady = true;
}

export function register(context) {
  kernel = context;
}

export async function init(context) {
  kernel = context;
  kernel.beautifyStats = {
    envReady: false, envPlaced: [], envError: null,
    npcToon: null, signs: null, vineLeaves: null, petalGround: null,
  };
  if (typeof window !== "undefined") window.__beautify047 = kernel.beautifyStats;

  /* 合批接線：招牌圖集 + 葉片池在批次 flush 時一併落地 */
  if (kernel.flushBatches && !kernel.flushBatches._beautify) {
    const origFlush = kernel.flushBatches;
    const wrapped = function (...args) {
      if (kernel.flushSigns) kernel.flushSigns();
      if (kernel.flushVineLeaves) kernel.flushVineLeaves();
      kernel.beautifyStats.signs = kernel.signCount || null;
      kernel.beautifyStats.vineLeaves = kernel.vineLeafCount || null;
      kernel.beautifyStats.petalGround = kernel.petalGroundCount || null;
      return origFlush.apply(this, args);
    };
    wrapped._beautify = true;
    kernel.flushBatches = wrapped;
  }

  /* NPC toon + 合併：buildNPCs 完成後立即套用（不碰 Boss/玩家） */
  if (kernel.buildNPCs && !kernel.buildNPCs._beautify) {
    const origBuild = kernel.buildNPCs;
    const wrapped = function (...args) {
      const r = origBuild.apply(this, args);
      if (kernel.applyNpcToon) {
        try { kernel.beautifyStats.npcToon = kernel.applyNpcToon(); }
        catch (e) { console.info("[beautify] NPC toon 套用失敗，保留原外觀", e); }
      }
      return r;
    };
    wrapped._beautify = true;
    kernel.buildNPCs = wrapped;
  }

  const noEnv = typeof location !== "undefined"
    && new URLSearchParams(location.search).has("noenv");
  if (noEnv) {
    kernel.beautifyStats.envReady = true;
  } else {
    /* 延遲載入避免擋首幀；逐件由載入器快取，同模型只下載一次 */
    setTimeout(() => { loadEnv(); }, 1800);
  }
}
