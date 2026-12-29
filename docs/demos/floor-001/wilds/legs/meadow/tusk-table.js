// 西北草原的獨牙。位置和地形共用，免得移了山頂沒移到牠。
export const SUMMIT = { along: 880, right: 198, hillRight: 178, rise: 16, radius: 108, shelf: 8, foot: 23, crown: 2 };

// 玩家半徑不跟野豬長大。模型、吻前與側身共用同一個實際倍率。
export const FRAME = { growth: 1.08, playerRadius: .30, margin: .15 };
const space = FRAME.playerRadius + FRAME.margin;
export const contact = gap => space + (gap - space) * FRAME.growth;

// 只補遠方剪影。150 m 處倍率為 1，往外逐漸趨近 1.8。
// 此處斜率最大，150 × .8 / 190 < 1；之後斜率遞減，倍率 / 距離始終隨走近增加。
export const silhouetteAt = metres => metres <= 150 ? 1 : 1.8 - .8 * Math.exp((150 - metres) / 190);

// 劍技打斷後，下幾次完整蓄力都撐住（不分招式）；回身也先刨地。
export const RUSH = {
  protectedRuns: 1, wind: 1.3, woundedWind: 1.05, roar: 1.15,
  pivot: .48, turnRate: 6.4, secondWind: 1.1, rest: 3.1, hitRest: 1.8,
};

// 自最後一擊起算的秒數
export const FALLING = { roll: .85, land: 1.36, birds: 1.82, quiet: 1.5, scatter: 3.65 };
