// 第 34 層 3D 哨站鎮 — 配樂串流（引用已合併 floors/ 音檔，不複製進 demo 目錄）
// ai_assisted: true | human_curator: @jacky013579
const TRACKS = {
  town: "../../../floors/floor-034/audio/01-waystation-town.ogg",
  field: "../../../floors/floor-034/audio/02-beast-roads-field.ogg"
};
export function createTownAudio(onStatus) {
  const els = {};
  let current = null, started = false, muted = false, volume = 0.55;
  for (const [key, src] of Object.entries(TRACKS)) {
    const a = new Audio(src);
    a.loop = true; a.preload = key === "town" ? "auto" : "metadata"; a.volume = 0;
    a.addEventListener("error", () => onStatus && onStatus("配樂載入失敗：" + src));
    els[key] = a;
  }
  function fade(el, to, ms = 1600) {
    const from = el.volume, t0 = performance.now();
    (function step(t) {
      const k = Math.max(0, Math.min(1, (t - t0) / ms));
      el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) requestAnimationFrame(step);
      else if (to === 0) el.pause();
    })(t0);
  }
  return {
    tracks: TRACKS,
    get started() { return started; },
    get muted() { return muted; },
    get current() { return current; },
    async start() {
      started = true;
      await this.play("town");
    },
    async play(key) {
      if (current === key && !els[key].paused) return;
      const prev = current;
      current = key;
      try {
        await els[key].play();
        fade(els[key], muted ? 0 : volume);
        if (prev && prev !== key) fade(els[prev], 0);
        onStatus && onStatus(key === "town" ? "♪《哨站鎮的早晨》" : "♪《獸道獵場》");
      } catch (e) {
        onStatus && onStatus("配樂需使用者互動後播放（瀏覽器自動播放限制）");
      }
    },
    toggleMute() {
      muted = !muted;
      if (current) fade(els[current], muted ? 0 : volume, 400);
      return muted;
    },
    setVolume(v) {
      volume = Math.max(0, Math.min(1, v));
      if (current && !muted) els[current].volume = volume;
    },
    // 供驗證：兩首音檔路徑是否可達（HEAD/Range 由瀏覽器處理）
    async probe() {
      const out = {};
      for (const [key, src] of Object.entries(TRACKS)) {
        try {
          const r = await fetch(src, { method: "HEAD" });
          out[key] = r.status;
        } catch (e) { out[key] = String(e); }
      }
      return out;
    }
  };
}
