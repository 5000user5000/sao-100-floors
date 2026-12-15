/**
 * 第 47 層 回憶之丘與繁花之城 — 共享核心 context（kernel）
 * 職責：模組之間共享狀態的唯一通道。跨模組變數都掛在 kernel 上，
 * 模組內變數留在模組內。每個模組檔頭都列了它讀/寫哪些 kernel 變數。
 * renderFrame 是共用光影管線（floor-001 aincrad-lighting）的接入點：
 * 管線可用時走電影級光影，否則退回原本的 composer / 直接渲染。
 */
export function createKernel(THREE) {
  const kernel = {
    THREE,
    cinemaPipeline: null,
    renderFrame() {
      if (kernel.cinemaPipeline) {
        try {
          const night = (kernel.nightT ?? kernel.night ?? 0) > 0.5;
          kernel.cinemaPipeline.setMood(night ? 'dusk' : 'afternoon');
          kernel.cinemaPipeline.render(kernel.scene);
          return;
        } catch (e) {
          console.warn('[floor-047] aincrad-lighting 渲染失敗，降級直繪', e);
          kernel.cinemaPipeline = null;
        }
      }
      if (kernel.composer && kernel.useBloom) kernel.composer.render();
      else kernel.renderer.render(kernel.scene, kernel.camera);
    },
  };
  return kernel;
}
