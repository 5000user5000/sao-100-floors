import * as T from '../floor-041/three.module.min.js';

// 四種廣場動物的配方。身體的體素雕塑最耗時，與其餘部位一起在背景執行緒完成。
export const herd = {
  shibaDog: async () => (await import('./props/shiba-dog.js')).createShibaDogAsset(T, { detail: 'low', seed: 4320 }),
  tabbyCat: async () => (await import('./props/tabby-cat.js')).createTabbyCatAsset({ detail: 'low', seed: 4321 }),
  cityPigeon: async () => (await import('./props/city-pigeon.js')).createCityPigeonAsset(T, { detail: 'low', seed: 4322 }),
  redSquirrel: async () => (await import('./props/red-squirrel.js')).createRedSquirrelAsset(T, { detail: 'low', seed: 4323 }),
};
