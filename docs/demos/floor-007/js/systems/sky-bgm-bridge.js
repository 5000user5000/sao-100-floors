// sky-bgm-bridge.js — 共用 BGM fail-soft 接入（相對引用不複製）
// 注意：上游 floor-007 已有 initSharedSky，本模組不初始化天空，避免雙重初始化；
// 常夏 preset 見 config SKY_PRESET_007，供上游天空覆寫參考。
// 匯出：initBgm({onStatus})，相容舊名 initSkyBgm（只做 BGM）
export async function initBgm({ onStatus = () => {} } = {}) {
  const state = { sky: 'upstream-initSharedSky', bgm: 'fallback' };
  try { // 共用 BGM：town/plains/combat/boss 相對引用 floor-001 音軌
    const { BgmCrossfader } = await import('../../../shared/audio/bgm-player.js');
    const bgm = new BgmCrossfader({ tracks: {
      town: '../floor-001/audio/floor-001-town-beginnings.ogg',
      plains: '../floor-001/audio/floor-001-emerald-plains.ogg',
      combat: '../floor-001/audio/floor-001-field-combat.ogg',
      boss: '../floor-001/audio/floor-001-boss-illfang.ogg',
    } });
    state.bgm = 'shared'; state.bgmPlayer = bgm;
    state.playBgm = (name, fade = 1800) => bgm.play?.(name, { fadeInMs: fade });
    state.unlockBgm = () => bgm.unlock?.();
  } catch { onStatus('共用 BGM 載入失敗，沿用既有 soundscape（fail-soft）'); }
  return state;
}
export const initSkyBgm = initBgm;
