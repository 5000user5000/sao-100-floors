/**
 * 第 47 層 回憶之丘與繁花之城 — 上游共用模組接入（相對路徑 import，不複製檔案）
 * 職責：載入專案共用的 LINK START 登入、SAO VFX、floor-001 光影管線。
 * 路徑以部署位置 docs/demos/floor-047/ 為準：
 *   登入  ../../../../shared/link-start-login.js   （docs/shared/）
 *   VFX   ../../../../sao-vfx.js                   （docs/）
 *   光影  ../../../floor-001/aincrad-lighting.js   （docs/demos/floor-001/）
 * 全部動態 import + 失敗降級：共用模組不在時場景照常運作，只少了該效果。
 * 參數開關：?nolinkstart 跳過登入、?novfx 跳過 VFX、?lighting=legacy 用原本渲染。
 */
export async function loadSharedModules(kernel, { floorNumber, floorTitle, lightingOnly = false }) {
  const q = new URLSearchParams(location.search);
  if (!lightingOnly) {
    if (!q.has('nolinkstart') && !q.has('shot')) {
      /* 實玩回報：登入遮罩蓋住開始鈕、ID 輸入框自動聚焦吃掉任意鍵，
         只有 Tab+Enter 進得去。本層橋接：遮罩期間點擊（輸入框外）或
         任意鍵（輸入框內只認 Enter/Space/Esc，保留打字）都觸發登入/跳過，
         完成後直接走同一 startGame，不再疊第二張開始卡。 */
      const advanceLogin = () => {
        const btn = document.querySelector('.sao-ls-login.show #sao-ls-submit') ||
          document.querySelector('.sao-ls-overlay.active .sao-ls-skip');
        if (btn) btn.click();
      };
      const onKey = e => {
        if (!document.querySelector('.sao-ls-overlay.active')) return;
        const t = e.target;
        const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
        if (typing && !['Enter', 'Space', 'Escape', 'Tab'].includes(e.code)) return;
        if (['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'].includes(e.code)) return;
        /* capture 攔截必須 stopPropagation，否則遊戲 keydown 同步收到：
           按 W 跳過登入的同時 startGame 在遮罩後先開始、角色先移動 */
        e.preventDefault(); e.stopPropagation();
        if (e.code === 'Escape') { /* Esc 是跳過，不是送出登入 */
          const skip = document.querySelector('.sao-ls-overlay.active .sao-ls-skip');
          if (skip) { skip.click(); return; }
        }
        advanceLogin();
      };
      const onPointer = e => {
        if (!document.querySelector('.sao-ls-overlay.active')) return;
        if (e.target && e.target.closest && e.target.closest('input,textarea')) return; /* 點輸入框是打字 */
        if (e.target && e.target.closest && e.target.closest('.sao-ls-skip,#sao-ls-submit')) return; /* SKIP/送出鈕走原生 click，別被橋接改成送出 */
        e.stopPropagation();
        advanceLogin();
      };
      const detach = () => {
        removeEventListener('keydown', onKey, true);
        removeEventListener('pointerdown', onPointer, true);
      };
      addEventListener('keydown', onKey, true);
      addEventListener('pointerdown', onPointer, true);
      try {
        const { launchLinkStartLogin } = await import('../../../../shared/link-start-login.js');
        launchLinkStartLogin({ floorNumber, floorTitle, allowCustomId: true, onComplete: () => {
          detach();
          if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
          /* 模組尚未 init 完就跳過時先掛 pending，loop init 後補啟動（防 started 被覆寫） */
          if (kernel.startGame && kernel.started === false) kernel.startGame();
          else kernel.pendingStart = true;
        } });
      } catch (e) { detach(); console.info('[shared] link-start-login 未就緒，略過登入過場', e); }
    }
    if (!q.has('novfx')) {
      try {
        const { initSaoVfx } = await import('../../../../sao-vfx.js');
        initSaoVfx();
      } catch (e) { console.info('[shared] sao-vfx 未就緒，略過', e); }
    }
    return;
  }
  // 光影管線：軟體渲染（無頭/低階）與 legacy 模式不啟用，維持原畫面與效能。
  if (q.get('lighting') === 'legacy' || kernel.SOFT) return;
  try {
    const { createAincradCinemaPipeline } = await import('../../../floor-001/aincrad-lighting.js');
    kernel.cinemaPipeline = createAincradCinemaPipeline(kernel.renderer, kernel.camera);
    if (kernel.cinemaPipeline) console.info('[shared] aincrad-lighting 電影級光影管線已啟用（?lighting=legacy 可退回）');
  } catch (e) { console.info('[shared] aincrad-lighting 未就緒，維持原渲染', e); }
}
