// 效能分級（floor-007）：純邏輯，不碰 DOM／WebGL，方便單元測試。
// 分級門檻與降檔級距全為 provisional，待實機 p95 量測後再校準。
//
// tier 三級：
// - eco：?eco=1 明示，或低階裝置（短邊 <480 且核心 <=4，沿用 lighting.js 既有判定）。
// - mobile：觸控裝置短邊 <820（手機與小平板），預設降像素比、陰影與後處理成本，
//   但保留共用天空／PBR／共用模型，畫面成立感優先於 eco 全關。
// - desktop：其餘維持現行畫質；?eco=0 明示覆寫，一律 desktop（沿用既有語意）。
export function detectPerfTier({
  search = '',
  width = 0,
  height = 0,
  coarsePointer = false,
  hardwareConcurrency = 8,
} = {}) {
  const ecoParam = new URLSearchParams(search).get('eco');
  const shortSide = Math.min(width, height);
  const lowEnd = shortSide < 480 && (hardwareConcurrency || 8) <= 4;
  let tier = 'desktop';
  if (ecoParam === '1' || (ecoParam !== '0' && lowEnd)) tier = 'eco';
  else if (ecoParam !== '0' && coarsePointer && shortSide < 820) tier = 'mobile';
  return {
    tier,
    eco: tier === 'eco',
    mobile: tier === 'mobile',
    // provisional：mobile 1.25、eco 沿用既有 1.25、desktop 沿用既有 1.55。
    pixelCap: tier === 'desktop' ? 1.55 : 1.25,
    // provisional：mobile 陰影 1024，其餘沿用既有 2048。
    shadowSize: tier === 'mobile' ? 1024 : 2048,
    // provisional：mobile 後處理 RT 不開 MSAA（samples 0），AO 8 點；
    // desktop 沿用既有 samples 4、AO 14 點（窄觸控視窗的既有降級在 lighting.js 保留）。
    coastSamples: tier === 'mobile' ? 0 : 4,
    aoTaps: tier === 'mobile' ? 8 : 14,
    provisional: true,
  };
}

// FPS 逐級降檔狀態機：只降不升，避免畫質抖動。
// 暖機幀不計（首幀建場景與 shader 編譯不代表穩態）；異常長幀（切分頁）忽略；
// 連續兩個量測窗中位幀時間都超門檻才降一級，降檔後冷卻再量下一輪。
export function createFpsDowngrader({
  maxLevel = 3,
  warmupFrames = 180,
  windowFrames = 60,
  slowWindowsNeeded = 2,
  thresholdMs = 26, // provisional：中位幀時間 >26ms（約低於 38fps）視為撐不住
  cooldownFrames = 300,
  ignoreAboveMs = 250,
} = {}) {
  let level = 0;
  let seen = 0;
  let cooldown = 0;
  let slowWindows = 0;
  let samples = [];
  let lastMedianMs = null;
  return {
    get level() { return level; },
    get medianMs() { return lastMedianMs; },
    // 回傳新 level（有降檔）或 null（無變化）。
    feed(frameMs) {
      if (!Number.isFinite(frameMs) || frameMs <= 0 || frameMs > ignoreAboveMs) return null;
      seen += 1;
      if (seen <= warmupFrames) return null;
      if (cooldown > 0) { cooldown -= 1; return null; }
      if (level >= maxLevel) return null;
      samples.push(frameMs);
      if (samples.length < windowFrames) return null;
      const sorted = [...samples].sort((a, b) => a - b);
      lastMedianMs = sorted[Math.floor(sorted.length / 2)];
      samples = [];
      if (lastMedianMs <= thresholdMs) { slowWindows = 0; return null; }
      slowWindows += 1;
      if (slowWindows < slowWindowsNeeded) return null;
      slowWindows = 0;
      cooldown = cooldownFrames;
      level += 1;
      return level;
    },
  };
}
