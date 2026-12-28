/**
 * 共用天空橋接（Shared Sky Bridge）— 與社群全塔共用天空同步（RFC #305 / PR #308）
 * 職責：載入 docs/shared/sky/ 共用模組（塔鐘現實時間 JST、真實太陽/月相、
 *       BSC5 星表旋轉鏡像、流星雨、大氣散射 LUT）作為三層天空底座，
 *       以本層 js/sky-preset.json 覆寫色調/天氣/天象。
 * 我們的新增內容（共用 schema 尚不支援，留在樓層內）：
 *       - zones 分區天氣覆寫（55 三氣候、56 峽谷霧/巨樹區）— sky-system overlay
 *       - 巨樹林間光束 shafts（56）— sky-system overlay
 *       - 花瓣雲/花瓣天氣（47 實例雲+粒子）、搖籃曲大月亮（moon.scale 1.45）
 *       - 鋼鐵底盤同心環 → 對應 schema dome.seams（投影面板接縫）
 * Fail-soft：共用模組未合併/載入失敗/逾時 → 退回本地 sky-system.js，
 *       場景照常運作。?sky=local 強制本地版（對照測試）。
 * 相容：nightT 由共用模組 lighting.night 推導，BGM 晝夜/NPC 作息/
 *       白龍夜行/露露搖籃曲介面不變；toggleNight 改為塔鐘預覽時刻切換。
 */

let kernel = null;

export const SHARED_SKY_PATHS = {
  render: "../../../../shared/sky/sky-render.js",
  core: "../../../../shared/sky/sky-core.js",
};

/** 太陽高度 y → 夜晚程度（與共用模組 nightOf 同式，供測試與 fallback）。 */
export function nightFromSunY(y) {
  const t = Math.min(1, Math.max(0, (y + 0.16) / 0.22));
  return 1 - t * t * (3 - 2 * t);
}

/** zones 權重（與 sky-system overlay 同式）。 */
export function zoneWeight(pos, z) {
  const d = Math.hypot(pos.x - z.x, pos.z - z.z);
  const t = Math.min(1, Math.max(0, (d - z.r * 0.55) / (z.r * 0.45)));
  return 1 - t * t * (3 - 2 * t);
}

function playerPos() {
  return (kernel.player && kernel.player.pos) || (kernel.P && kernel.P.pos) || { x: 0, y: 0, z: 0 };
}

export function register(context) { kernel = context; }

export async function init(context) {
  kernel = context;
  const search = typeof location !== "undefined" ? location.search : "";
  if (/[?&]sky=local\b/.test(search)) return; // 強制本地版對照
  try {
    const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error("shared sky timeout")), 3000));
    const [render, core, preset] = await Promise.race([
      Promise.all([
        import(SHARED_SKY_PATHS.render),
        import(SHARED_SKY_PATHS.core),
        fetch(new URL("../sky-preset.json", import.meta.url)).then(r => {
          if (!r.ok) throw new Error("preset fetch " + r.status);
          return r.json();
        }),
      ]),
      timeout,
    ]);
    const errs = core.validatePreset ? core.validatePreset(preset) : [];
    if (errs.length) console.warn("[sky-bridge] preset", errs.join("; "));
    /* 星表載入加逾時：原本無上限，慢主機時整層 init 卡在這裡（loading 不動） */
    await Promise.race([render.loadStarData(), new Promise((_, rej) => setTimeout(() => rej(new Error("star data timeout")), 3000))]);
    const low = kernel.SOFTWARE || kernel.LOWPOWER ||
      (typeof navigator !== "undefined" && /Android|iPhone|iPad/i.test(navigator.userAgent || ""));
    const sky = new render.AincradSky({
      renderer: kernel.renderer, scene: kernel.scene, camera: kernel.camera,
      preset, quality: low ? "mobile" : "auto",
    });
    const clock = new core.AincradClock();
    const q = new URLSearchParams(search);
    if (q.has("time")) { const h = parseFloat(q.get("time")); if (Number.isFinite(h)) clock.setHours(h); }

    // 本地天穹讓位；zones/shafts overlay 由 sky-system shared 模式續行
    if (kernel.__localSkyDome) kernel.__localSkyDome.visible = false;
    kernel.__skySharedActive = true;
    kernel.SkyShared = { sky, clock, preset, sync: () => clock.sync() };
    kernel.__sharedToggleNight = () => {
      const toNight = (kernel.nightT || 0) <= 0.5;
      clock.setHours(toNight ? 21.35 : 9.7); // 預覽時刻（塔鐘本體不變，sync() 回現實）
      if (kernel.toast) kernel.toast(toNight ? "夜幕降臨（預覽時刻）" : "晨光回到大地（預覽時刻）", "", 2100);
      if (kernel.Snd && kernel.Snd.ui) kernel.Snd.ui();
      else if (kernel.sfx) kernel.sfx("chime");
    };

    const { SKY_PRESET } = await import("../sky-preset.js").catch(() => ({ SKY_PRESET: {} }));
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      sky.update(clock.tick(dt), dt);
      const pos = playerPos();
      sky.applyLighting({ sun: kernel.sun, hemi: kernel.hemi, fog: kernel.scene && kernel.scene.fog,
                          distance: 140, target: kernel.sun ? kernel.sun.target.position : undefined });
      if (kernel.sun && kernel.sun.userData) // 既有 loop 以 userData.off 跟隨玩家定位太陽
        kernel.sun.userData.off = (kernel.sun.userData.off || new kernel.V3())
          .copy(sky.lighting.keyDir).multiplyScalar(95);
      // zones 天氣強度覆寫（55 西雪原雪更密、東峽谷轉弱）
      if (sky.weatherUniforms && preset.weather && preset.weather.type === "snow") {
        let inten = preset.weather.intensity;
        for (const z of SKY_PRESET.zones || []) {
          const w = zoneWeight(pos, z);
          if (w > 0 && z.cover != null) inten = inten * (1 - w) + Math.min(1, z.cover) * w;
        }
        sky.weatherUniforms.uWIntensity.value = inten;
      }
      kernel.__sharedNight = sky.lighting.night;
      /* overlay 後跑：zones/雪原霧插值與 HUD 時鐘覆蓋共用底座的霧值 */
      if (kernel.SkySystem) kernel.SkySystem.frame();
      kernel.nightT = sky.lighting.night; kernel.nightTarget = sky.lighting.night;
      const d = sky.describe ? sky.describe() : {};
      kernel.skyHour = d.domeTime ? parseFloat(d.domeTime) + parseFloat(d.domeTime.slice(3)) / 60 : kernel.skyHour;
      kernel.skyNight = sky.lighting.night;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    console.info("[sky-bridge] shared sky active, floor", preset.floor);
  } catch (e) {
    kernel.__skySharedActive = false;
    console.info("[sky-bridge] shared sky unavailable, local sky-system fallback:", e && e.message);
  }
}
