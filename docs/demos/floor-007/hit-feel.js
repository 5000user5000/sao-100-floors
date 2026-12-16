// hit-feel.js — 命中頓幀與鏡頭震動（本地等效實作，借分級回饋概念）
// 關鍵約定：頓幀只縮放玩家/動物/粒子時間；boss.update 永遠吃 rawDt。
// boss 內部以傳入 dt 倒數自己的 hitstop，餵縮放 dt 會把 0.055s 拖成長凍結。
import { hitFeedback } from './combat-feel.js';

const KIND_MAP = Object.freeze({
  hit: 'light', skill: 'heavy', weakpoint: 'weakpoint', kill: 'kill',
  parried: 'parryNormal', parryPerfect: 'parryPerfect', hurt: 'heavy', land: 'heavy', whiff: 'whiff',
});

export function createHitFeel({ eco = false, reducedMotion = false, random = Math.random } = {}) {
  let stopSec = 0;
  let shakeAmp = 0;
  return {
    trigger(kind) {
      const fb = hitFeedback(KIND_MAP[kind] || kind, { eco, reducedMotion });
      stopSec = Math.max(stopSec, fb.hitstopMs / 1000);
      shakeAmp = Math.max(shakeAmp, fb.shake);
      return fb;
    },
    // 玩家/動物/粒子用：頓幀期間時間縮到 7%（provisional）
    scaleDt(rawDt) {
      if (stopSec <= 0) return rawDt;
      stopSec = Math.max(0, stopSec - rawDt);
      return rawDt * 0.07; // provisional
    },
    // boss 用：永遠原值，避免頓幀陷阱
    bossDt(rawDt) { return rawDt; },
    // render 前呼叫；相機位置每幀由 controls 重算，偏移不累積
    applyCamera(camera, rawDt) {
      if (!camera?.position || shakeAmp < 0.003) { shakeAmp = 0; return; }
      camera.position.x += (random() - 0.5) * shakeAmp * 0.2;
      camera.position.y += (random() - 0.5) * shakeAmp * 0.2;
      shakeAmp *= Math.exp(-7 * rawDt);
    },
    get stopping() { return stopSec > 0; },
    get shake() { return shakeAmp; },
    reset() { stopSec = 0; shakeAmp = 0; },
  };
}

// boss onEvent 接線輔助：事件名對到回饋種類，未知事件忽略
export function feelFromBossEvent(feel, type, data = {}) {
  if (type === 'hit') return feel.trigger(data.weakpoint ? 'weakpoint' : data.skill ? 'skill' : 'hit');
  if (type === 'parried') return feel.trigger(data.perfect ? 'parryPerfect' : 'parried');
  if (type === 'land') return feel.trigger('land');
  if (type === 'playerDamage') return feel.trigger('hurt');
  if (type === 'congratulations') return feel.trigger('kill');
  return null;
}
