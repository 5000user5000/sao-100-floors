/**
 * 第 56 層 帕尼村與巨樹古道 — 共享核心 context（kernel）
 * 職責：模組之間共享狀態的唯一通道。跨模組變數都掛在 kernel 上，
 * 模組內變數留在模組內。每個模組檔頭都列了它讀/寫哪些 kernel 變數。
 * renderFrame 是共用光影管線（floor-001 aincrad-lighting）的接入點：
 * 管線可用時走電影級光影，否則退回原本的 composer / 直接渲染。
 */
export function createKernel(THREE) {
  const kernel = {
    THREE,
    cinemaPipeline: null,
    qualityDegraded: false,
    renderFrame() {
      /* 自適應降級關 Bloom（或 useBloom 已關）時繞過 cinemaPipeline 直繪，
         否則管線內建 Bloom 讓降級無效；旗標回復後自動切回管線（不銷毀管線）。 */
      const degraded = kernel.qualityDegraded || kernel.useBloom === false;
      if (kernel.cinemaPipeline && !degraded) {
        try {
          const night = (kernel.nightT ?? kernel.night ?? 0) > 0.5;
          kernel.cinemaPipeline.setMood(night ? 'dusk' : 'afternoon');
          kernel.cinemaPipeline.render(kernel.scene);
          return;
        } catch (e) {
          console.warn('[floor-056] aincrad-lighting 渲染失敗，降級直繪', e);
          kernel.cinemaPipeline = null;
        }
      }
      if (!degraded && kernel.composer && kernel.useBloom) kernel.composer.render();
      else kernel.renderer.render(kernel.scene, kernel.camera);
    },
  };
  return kernel;
}
