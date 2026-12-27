// 全層的配色（層主 2026-12-24 給的參考圖：靛紫星夜、覆霜的石街、發藍光的彩窗、淡紫的櫻花）。四張地圖都從這裡拿，不要在場景裡另外寫顏色。
// 主色是靛，陪襯是紫，亮的只有兩種：晶燈與極光的冰青、櫻花的淡紫粉。暖色只留給鍛造區的爐火，和打贏團長之後的窗。
// 團長的光環、劍與翼不在這裡，維持原樣。
export const GL = {
  // 著色器用的線性色
  cool: 'vec3(.12, .50, .96)', // 極光映在地面與鋼上的青
  deep: 'vec3(.46, .26, 1.)', // 同上，紫的那一頭
  rimA: 'vec3(.08, .27, .62)',
  rimB: 'vec3(.27, .17, .66)', // 黑鋼的輪廓光
  frost: 'vec3(.46, .56, .80)', // 霜
  veilA: 'vec3(.10, .70, .84)',
  veilB: 'vec3(.46, .27, 1.)', // 頭頂的光幕：下緣、上緣
};
export const LAMP = { core: '#d6efff', light: '#a4ceff', off: '#3c4a50' }; // 晶燈
export const DUST = ['#8fd8ff', '#6f8dff', '#a77bff', '#ff9fd0', '#ffffff']; // 天幕下的星塵：細根外面那層晶體的光點
// 櫻花：受光面偏白偏紫，背光面深一點
export const BLOOM = {
  top: [246, 226, 244], low: [206, 152, 190], glow: '#d2b2e2',
  own: 0.3, // 花的圖自己的顏色留幾成
  shade: [
    [0.7, 0.56, 0.76],
    [1.18, 1.13, 1.2],
  ],
};
// 路旁積到腳踝的霜瓣
export const DRIFT = { base: '#a6a8c4', petal: [226, 194, 216], frost: [230, 236, 250], dark: [92, 90, 124] };

// 天空：星星與銀河調亮，極光退一步，天頂轉靛紫。只改樓層自己的設定檔允許的欄位，不碰共用天空
export function dressSky(preset) {
  const p = structuredClone(preset),
    night = { zenith: '#0b0a30', horizon: '#262566' };
  p.atmosphere.gradient = {
    mix: 0.62, day: { zenith: '#10123c', horizon: '#2a2f66' }, dusk: { zenith: '#0e0d36', horizon: '#292a66' },
    night,
  };
  p.stars = { brightness: 2.4, milkyWay: 0.7 }; // 共用天空的銀河是真實的灰褐色，藍紫的星塵由 build.mjs 的 starDust 掛在天幕下
  Object.assign(p.clouds, { coverage: 0.05, color: '#3d4480' });
  Object.assign(p.fog, { color: '#141a3c' });
  Object.assign(p.specials.aurora, { intensity: 0.62, colorA: '#45c4d2', colorB: '#8c62ff' });
  return p;
}
