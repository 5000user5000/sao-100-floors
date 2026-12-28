/**
 * 第 47 層 繁花之城 — 技能 1/2/3 共用攻擊特效橋接（2026-12-27）
 * 職責：動態 import 上游 shared/sword-trail（S33 劍光/斬痕）與 shared/feel
 * （S32 頓幀/震屏/FOV/手機震動），相對路徑引用不複製；載入失敗或 ?novfx 時
 * ready=false，各層自動降級回自製劍光與震屏，判定數值完全不經手。
 * 顏色分工：劍光主體＝武器 trail 色（begin 時寫入 colors.weapon），
 * 斬痕/命中粒子＝段數色（1 青 #7fd4e8／2 橙 #f0a83e／3 紫 #b18cff，對齊技能圖示）。
 * 效能：取代自製劍光不疊加；手機/低階用 level:'phone'（2 draw calls、無火花），
 * 桌機 'full'（3）；feel 0 draw calls；sample/mark/update 每幀零配置（暫存 V3 重用）。
 * 第 3 段冷卻 5 秒（gate），1/2 段無冷卻；冷卻在輸入當下起算（含排入佇列時）。
 */

export const SKILL3_COOLDOWN_MS = 5000;
export const SEG_COLORS = [0x7fd4e8, 0xf0a83e, 0xb18cff]; /* 青/橙/紫，對齊技能圖示 */
export const SEG_NAMES = ['水平斬', '斜斬', '垂直斬'];

/** 把任意輸入正規化成技能段數 1..3；無效值用 fallback（一般攻擊的下一段）。 */
export function normalizeSkill(n, fallback = 1) {
  const v = Number(n);
  if (v === 1 || v === 2 || v === 3) return v;
  const f = Number(fallback);
  return (f === 1 || f === 2 || f === 3) ? f : 1;
}

/** 第 3 段冷卻閘門（純邏輯，可 stub 測試）：tryUse 成功才起算冷卻。 */
export function createSkillGate(cdMs = SKILL3_COOLDOWN_MS, nowFn = () => performance.now()) {
  let until = 0;
  return {
    tryUse(seg) {
      if (normalizeSkill(seg) !== 3) return true;
      const now = nowFn();
      if (now < until) return false;
      until = now + cdMs;
      return true;
    },
    readyIn(seg) { return normalizeSkill(seg) === 3 ? Math.max(0, until - nowFn()) : 0; },
    reset() { until = 0; },
  };
}

let kernel;

export function register(context) {
  kernel = context;
  const gate = createSkillGate();
  const colors = {
    weapon: { color: '#7fd4e8', inner: 0.3 },
    seg1: { color: '#7fd4e8', inner: 0.3 },
    seg2: { color: '#f0a83e', inner: 0.3 },
    seg3: { color: '#b18cff', inner: 0.3 },
  };
  let fx = null, feel = null, hitStopFn = null, active = false;
  let point = null, along = null; /* 命中暫存 V3，init 後建立、之後重用 */
  const view = { x: 0, y: 0, z: 0, roll: 0, fov: 0 };
  kernel.skillVfx = {
    ready: false, feelReady: false, level: 'full', seg: 1, gate, view, segColors: SEG_COLORS, _colors: colors,
    drawCalls() { return fx ? fx.drawCalls : 0; },
    cooldownMs() { return gate.readyIn(3); },
    /* 起手：記段數、武器色寫入劍光主體色（colors 物件被 shared 模組即時讀取） */
    begin(seg, weaponColor) {
      this.seg = normalizeSkill(seg);
      if (typeof weaponColor === 'number') colors.weapon.color = '#' + (weaponColor >>> 0).toString(16).padStart(6, '0');
      else if (typeof weaponColor === 'string' && weaponColor) colors.weapon.color = weaponColor;
      if (fx && active) fx.end(0); /* 連段換帶，上一刀淡出不被吃掉 */
      active = true;
    },
    /* 揮劍每幀：劍基/劍尖世界座標（Vector3）餵共用劍光，取代自製緞帶/弧光 */
    sample(base, tip) { if (fx && active) fx.sample(base, tip, 'weapon', { hand: 0 }); },
    end() { if (fx && active) fx.end(0); active = false; },
    /**
     * 命中：段數色斬痕＋feel 頓幀/震屏/FOV。回傳 feel 是否接手，
     * false 時呼叫端走原本自製 shake/hitstop 降級（不疊加）。
     */
    hit(x, y, z, yaw, seg, opts = {}) {
      const s = normalizeSkill(seg, this.seg);
      if (fx && point) {
        point.set(x, y, z);
        along.set(Math.sin(yaw), 0.25, Math.cos(yaw)).normalize();
        fx.mark(point, along, !!(opts.heavy || s === 3 || opts.crit), 'seg' + s, along);
      }
      if (!feel || !hitStopFn) return false;
      const heavy = !!(opts.heavy || s === 3);
      feel.landed({ heavy, crit: !!opts.crit, last: s === 3 });
      const frames = hitStopFn({ heavy, crit: !!opts.crit, last: s === 3, skill: true });
      kernel.hitstopT = Math.max(kernel.hitstopT || 0, frames / 60);
      return true;
    },
    /* 每幀一次：推進劍光淡出與 feel，view 供相機套偏移/roll/FOV 收縮 */
    update(dt) {
      if (fx) fx.update(dt);
      if (feel) { const v = feel.step(dt); view.x = v.x; view.y = v.y; view.z = v.z; view.roll = v.roll; view.fov = v.fov; }
      return view;
    },
    _attach(fxMod, feelMod) { fx = fxMod; feel = feelMod; },
  };
  kernel.skillVfx._setHitStop = fn => { hitStopFn = fn; };
  kernel.skillVfx._setTemps = (p, a) => { point = p; along = a; };
}

export async function init(context) {
  kernel = context;
  const sv = kernel.skillVfx;
  sv._setTemps(new kernel.V3(), new kernel.V3());
  if (new URLSearchParams(location.search).has('novfx')) return; /* 沿用既有開關：全程自製降級 */
  const phone = (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches)
    || innerWidth < 820 || kernel.LOWPOWER || kernel.SOFT || kernel.SOFTWARE;
  sv.level = phone ? 'phone' : 'full';
  const reduced = !!kernel.reduced
    || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  /* 動態 import 不擋場景初始化（不 await）；任一失敗只少該效果（allSettled 分開降級） */
  void (async () => {
  const [trailR, feelR] = await Promise.allSettled([
    import('../../../../shared/sword-trail/sword-trail.js'),
    import('../../../../shared/feel/feel.js'),
  ]);
  let fx = null, feel = null;
  if (trailR.status === 'fulfilled' && kernel.scene && kernel.camera) {
    try {
      fx = trailR.value.createSwordTrail({
        THREE: kernel.THREE, scene: kernel.scene, camera: kernel.camera,
        colors: sv._colors, /* 與 begin() 共用同一物件，武器色寫入即時生效 */
        level: sv.level,
      });
    } catch (e) { console.info('[skill-vfx] sword-trail 建立失敗，降級自製劍光', e); fx = null; }
  } else console.info('[skill-vfx] sword-trail 未就緒，降級自製劍光');
  if (feelR.status === 'fulfilled') {
    try {
      feel = feelR.value.createFeel({ vibrate: feelR.value.browserVibrate(), reducedMotion: reduced });
      sv._setHitStop(feelR.value.hitStop);
    } catch (e) { console.info('[skill-vfx] feel 建立失敗，降級自製震屏', e); feel = null; }
  } else console.info('[skill-vfx] feel 未就緒，降級自製震屏');
  sv._attach(fx, feel);
  sv.ready = !!fx;       /* 劍光就緒才取代自製劍光 */
  sv.feelReady = !!feel; /* feel 就緒才取代自製 shake/hitstop */
  if (fx) console.info('[skill-vfx] 共用劍光已接（' + sv.level + '，' + fx.drawCalls + ' draw calls）' + (feel ? '＋feel 頓幀/震屏/FOV' : ''));
  })();
}
