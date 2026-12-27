// 公開版：主角用計畫共用的模型，原檔不改、不複製
export const PUBLIC = true;
const at = f => new URL('../../../shared/models/players/' + f, import.meta.url).href;
export const HERO = { high: [at('hero_kirito.glb'), 1486], low: [at('hero_kirito_low.glb'), 672] }; // 第二個數字是 KB，給載入進度用
export const NOTE = '非官方同人作品，沒有取得《刀劍神域》原作權利人授權，不收費、不營利。';
export const STATE = '公開試玩';
export const ABOUT = '';
export const HERO_CREDIT = '主角：計畫共用模型 docs/shared/models/players/hero_kirito（CC BY-SA 4.0，SAO 100 Floors Contributors），直接讀取原檔；js/hero.js 在載入後換成這一層的 17 根動作骨架';
