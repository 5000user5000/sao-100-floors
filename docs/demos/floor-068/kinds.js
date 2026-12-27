// Who they were, and what they do with their hands now. Numbers only · MIT · AI-assisted · @5000user5000
import { t } from './words.js';

// Seconds and metres. `wind` is the warning, `cut` the part that hurts, `rest` what you are given back.
// `near`–`reach` is how far away you must be for it to be worth trying. `far` and `arc` are the shape of it, or `wide` for something straight.
// `then` is a second blow and how often it comes. `hold` keeps you where you are. A blow that says `parry: false` has to be walked away from.
export const blows = {
  // A quarryman's pick.
  chop: { look: ['raise', 'chop'], wind: 0.88, cut: 0.16, rest: 0.95, damage: 26, reach: 2.6, far: 2.25, arc: 0.6, step: 0.7 },
  swipe: { look: ['drawR', 'sweepL'], wind: 0.74, cut: 0.2, rest: 0.8, damage: 20, reach: 2.4, far: 2.3, arc: 1.3, step: 0.5 },
  // Something short and sharp.
  stab: { look: ['drawIn', 'stab'], wind: 0.6, cut: 0.14, rest: 0.72, damage: 17, near: 0.8, reach: 3, far: 2.2, wide: 0.55, step: 1.2, then: ['slash', 0.45] },
  slash: { look: ['drawR', 'sweepL'], wind: 0.5, cut: 0.16, rest: 0.8, damage: 15, reach: 2.1, far: 2, arc: 1.15, step: 0.6 },
  // Bare hands, too long.
  rake: { look: ['claw', 'rake'], wind: 0.7, cut: 0.17, rest: 0.9, damage: 21, reach: 2.6, far: 2.15, arc: 0.95, step: 0.9 },
  seize: { look: ['open', 'grab'], wind: 0.84, cut: 0.26, rest: 1.35, damage: 14, near: 1.2, reach: 3.4, far: 1.7, arc: 0.6, step: 1.7, parry: false, hold: true },
  // Along the ground.
  clutch: { look: ['drag', 'drag'], wind: 0.72, cut: 0.2, rest: 1.5, damage: 12, reach: 1.7, far: 1.55, arc: 0.9, step: 0.5, parry: false, hold: true },
  // Two hands on a very long sword.
  cleave: { look: ['raise', 'chop'], wind: 1.04, cut: 0.17, rest: 1.15, damage: 40, reach: 3.4, far: 3.1, arc: 0.42, step: 1, heavy: true },
  reap: { look: ['drawR', 'sweepL'], wind: 0.9, cut: 0.24, rest: 0.95, damage: 31, reach: 3.3, far: 3.05, arc: 1.4, step: 0.7, heavy: true, then: ['cleave', 0.35] },
  lunge: { look: ['drawIn', 'stab'], wind: 0.86, cut: 0.2, rest: 1.1, damage: 33, near: 2.6, reach: 5.2, far: 3.2, wide: 0.6, step: 2.8, heavy: true },
  // A halberd keeps you at the end of it.
  pierce: { look: ['drawIn', 'stab'], wind: 0.78, cut: 0.18, rest: 0.95, damage: 27, near: 1.4, reach: 4.2, far: 3.6, wide: 0.5, step: 1.1, then: ['pierce2', 0.4] },
  pierce2: { look: ['drawIn', 'stab'], wind: 0.52, cut: 0.18, rest: 1.05, damage: 24, reach: 4.4, far: 3.6, wide: 0.5, step: 1.2 },
  hook: { look: ['drawR', 'sweepL'], wind: 0.94, cut: 0.22, rest: 0.95, damage: 26, reach: 3, far: 3.1, arc: 1.25, step: 0.3, heavy: true },
  shove: { look: ['guard', 'grab'], wind: 0.6, cut: 0.14, rest: 0.8, damage: 9, reach: 1.7, far: 1.7, arc: 0.7, step: 0.8, parry: false, knock: 2.2 },
  // Teeth.
  bite: { clip: ['growl', 'bite'], wind: 0.62, cut: 0.2, rest: 0.85, damage: 20, reach: 2, far: 1.9, arc: 0.6, step: 0.8 },
  spring: { clip: ['growl', 'leap'], wind: 0.72, cut: 0.38, rest: 1.05, damage: 26, near: 2.2, reach: 5.6, far: 1.5, arc: 0.8, step: 4.6 },
  // Stone.
  pound: { look: ['raise', 'smash'], wind: 1.05, cut: 0.18, rest: 1.35, damage: 42, reach: 3.6, far: 3.4, arc: 0.55, step: 0.8, heavy: true, parry: false, ring: { to: 7.5, speed: 9, damage: 18 } },
  backhand: { look: ['drawR', 'sweepL'], wind: 0.86, cut: 0.24, rest: 0.95, damage: 32, reach: 3.5, far: 3.5, arc: 1.5, step: 0.5, heavy: true, then: ['backhand2', 0.55] },
  backhand2: { look: ['claw', 'rake'], wind: 0.62, cut: 0.2, rest: 1.15, damage: 30, reach: 4, far: 3.3, arc: 0.9, step: 1.1, heavy: true },
  dive: { look: ['raise', 'land'], wind: 0.9, cut: 0.62, rest: 1.5, damage: 40, near: 5, reach: 15, far: 2.3, arc: 4, leap: 3.4, heavy: true, parry: false, ring: { to: 5.5, speed: 8, damage: 14 } },
  // From a long way off.
  loose: { look: ['aim', 'loose'], wind: 1.5, cut: 0.1, rest: 1.5, damage: 24, near: 4, reach: 30, shot: true },
  toll: { look: ['ringUp', 'ringDown'], wind: 0.6, cut: 0.9, rest: 0.6, damage: 0, reach: 60, bell: true },
  // The gravedigger's axe, and his other way of getting about.
  fell: { look: ['raise', 'chop'], wind: 1.0, cut: 0.17, rest: 1.05, damage: 38, reach: 3.2, far: 2.9, arc: 0.45, step: 1, heavy: true, ring: { to: 4.6, speed: 9, damage: 12 } },
  mow: { look: ['drawR', 'sweepL'], wind: 0.88, cut: 0.26, rest: 0.9, damage: 30, reach: 3.1, far: 2.9, arc: 1.5, step: 0.8, heavy: true, then: ['mow2', 0.6] },
  mow2: { look: ['drawIn', 'sweepL'], wind: 0.6, cut: 0.24, rest: 1.1, damage: 28, reach: 3.6, far: 2.9, arc: 1.5, step: 1, heavy: true },
  dig: { look: ['raise', 'smash'], wind: 0.7, cut: 0.2, rest: 0.1, damage: 0, near: 3, reach: 16, far: 0, arc: 0, under: true },
  // One minute past midnight.
  salute: { look: ['guard', 'guard'], wind: 0.9, cut: 0.5, rest: 0.3, damage: 0, near: 2, reach: 4.6, far: 0, arc: 0, ward: true },
  answer: { look: ['drawR', 'sweepL'], wind: 0.34, cut: 0.2, rest: 0.9, damage: 34, reach: 9, far: 3.3, arc: 1.7, step: 1.6, heavy: true },
  rush: { look: ['drawIn', 'stab'], wind: 0.95, cut: 0.42, rest: 1.25, damage: 40, near: 4.2, reach: 11, far: 2.4, wide: 0.75, step: 7.2, heavy: true, lane: true },
};

// `poise` is how much they can take before they lose their footing. `pace` is walking and running. `cold` and `jagged` are what a wound from them leaves in you.
const husk = { hp: 58, poise: 15, radius: 0.36, tall: 1.68, pace: [1.25, 3], turn: 4.2, material: 'ash', ash: 0.96, keep: 2.9, plates: [1, 2], level: 66 };
const plate = { model: 'knight', hp: 168, poise: 62, radius: 0.5, tall: 2.05, pace: [1.3, 2.9], turn: 2.9, material: 'steel', ash: 0.34, keep: 3.5, plates: [3, 4], level: 69, steady: true, gift: ['bronze', 0.3] };
export const kinds = {
  kneeler: { ...husk, name: t('跪著的人', 'One of the Kneeling'), blows: [['rake', 3], ['seize', 1]] },
  quarryman: { ...husk, model: 'smith', hp: 72, poise: 22, name: t('採石工', 'Quarryman'), holds: 'pick', blows: [['chop', 3], ['swipe', 2]], level: 67 },
  reaper: { ...husk, model: 'ranger', name: t('刈灰人', 'Ash Reaper'), holds: 'sickle', pace: [1.5, 3.8], turn: 5, jagged: true, blows: [['stab', 3], ['slash', 2]], level: 67 },
  knifeman: { ...husk, model: 'ranger', hp: 50, name: t('門後的人', 'The One behind the Door'), holds: 'dagger', pace: [1.6, 4.2], turn: 5.4, jagged: true, blows: [['stab', 4], ['slash', 1]], level: 67 },
  hanged: { ...husk, model: 'ranger', hp: 54, name: t('梁上的人', 'The One in the Rafters'), pace: [1.5, 3.7], blows: [['rake', 3], ['seize', 1]], cold: true, level: 68 },
  clinger: { ...husk, model: 'smith', hp: 46, name: t('橋緣的手', 'Hands at the Edge'), blows: [['rake', 2], ['seize', 1]], cold: true, level: 67 },
  crawler: { ...husk, model: 'merchant', hp: 44, poise: 10, tall: 0.7, radius: 0.5, low: true, name: t('水裡的人', 'The One in the Water'), pace: [0.8, 1.7], turn: 2.6, keep: 1.4, blows: [['clutch', 1]], cold: true, level: 67 },
  weeper: { ...husk, model: 'merchant', hp: 96, poise: 26, name: t('學哭的東西', 'Something that Learned to Cry'), ash: 1, dust: 0x6f7480, pace: [1.4, 4.4], turn: 5, deaf: true, size: 1.24, tall: 2.1, blows: [['rake', 3], ['seize', 2]], cold: true, plates: [4, 5], level: 69 },
  diner: { ...husk, model: 'merchant', hp: 88, poise: 24, name: t('同桌的人', 'A Guest at the Table'), holds: 'dagger', blows: [['stab', 3], ['rake', 1]], plates: [2, 3], level: 68 },
  bones: { ...husk, model: 'skeleton', hp: 52, poise: 13, name: t('沒有名字的骨頭', 'Nameless Bones'), material: 'bone', ash: 0.25, radius: 0.34, tall: 1.72, pace: [1.4, 3.4], blows: [['slash', 3], ['stab', 2]], jagged: true, level: 68 },
  archer: { ...husk, model: 'ranger', hp: 48, name: t('屋脊弩手', 'Ridge Crossbowman'), holds: 'crossbow', grip: 1.5, far: true, keep: 11, pace: [1.3, 3.2], blows: [['loose', 1], ['shove', 1]], level: 68 },
  ringer: { ...husk, model: 'merchant', hp: 60, name: t('搖鈴人', 'The Ringer'), holds: 'bell', bell: true, far: true, keep: 9, pace: [1.4, 3.6], blows: [['shove', 1]], plates: [3, 4], level: 68 },
  hound: { model: 'wolf', beast: true, name: t('灰犬', 'Ash Hound'), hp: 46, poise: 14, radius: 0.44, tall: 1.05, pace: [1.8, 6.2], turn: 6, material: 'fur', ash: 0.9, dust: 0x4d5057, keep: 3.8, plates: [1, 2], level: 67, jagged: true, blows: [['bite', 3], ['spring', 3]] },
  statue: { ...plate, name: t('活著的守衛像', 'The Living Guardian'), hp: 210, poise: 74, material: 'stone', ash: 1, dust: 0xb7b0a2, holds: 'greatsword', blows: [['cleave', 3], ['reap', 3], ['lunge', 2]], plates: [6, 7], level: 70, gift: ['bronze', 1] },
  armour: { ...plate, name: t('空著的盔甲', 'An Empty Suit'), hp: 176, ash: 0, holds: 'greatsword', pace: [1.5, 3.3], blows: [['cleave', 2], ['reap', 3], ['lunge', 2]], plates: [5, 6], level: 70, gift: ['bronze', 1] },
  halberdier: { ...plate, name: t('守鐘人', 'Bell Warden'), holds: 'halberd', blows: [['pierce', 4], ['hook', 2], ['shove', 1]] },
  warden: { ...plate, name: t('執更守鐘人', 'Warden of the Watch'), holds: 'greatsword', blows: [['reap', 3], ['cleave', 2], ['lunge', 2]] },
  gargoyle: { model: 'golem', name: t('滴水石獸', 'Gutter Beast'), size: 0.72, hp: 190, poise: 70, radius: 0.62, tall: 2.1, pace: [1.3, 3], turn: 3, material: 'stone', ash: 0.55, keep: 3.8, plates: [5, 6], level: 70, steady: true, blows: [['backhand', 3], ['pound', 2], ['dive', 2]] },
  mimic: { model: 'spider', thing: true, name: t('名冊庫的鐵箱', 'The Strongbox'), size: 1.35, hp: 150, poise: 48, radius: 0.72, tall: 1.4, pace: [1.6, 4.6], turn: 4.6, material: 'steel', ash: 0.4, keep: 2.6, plates: [8, 9], level: 70, jagged: true, blows: [['bite', 3], ['spring', 2]], gift: ['bronze', 1] },
  // Three with names. They do not get up again.
  belfry: { model: 'golem', great: 2, flag: 'f068_golem', name: t('鐘樓石像', 'The Belfry Colossus'), size: 1.06, hp: 760, poise: 130, radius: 1, tall: 3.05, pace: [1.5, 3.3], turn: 2.5, material: 'stone', ash: 0.4, keep: 4, plates: [14, 14], level: 71, steady: true, wrath: 0.5, blows: [['backhand', 4], ['pound', 3], ['dive', 3]], gift: ['bronze', 1, 2] },
  digger: { ...plate, great: 2, flag: 'f068_digger', name: t('掘墓人', 'The Gravedigger'), size: 1.12, hp: 680, poise: 110, radius: 0.62, tall: 2.3, ash: 0.86, dust: 0x9a917f, material: 'bone', holds: 'axe', grip: 2.3, pace: [1.5, 3.4], turn: 3, keep: 3.4, wrath: 0.55, cold: true, blows: [['mow', 4], ['fell', 3], ['dig', 3]], plates: [14, 14], level: 71, gift: ['bronze', 1, 2] },
  captain: { ...plate, great: 2, flag: 'f068_captain', name: t('守鐘隊長・葛雷', 'Grey, Captain of the Watch'), size: 1.06, hp: 720, poise: 120, radius: 0.5, tall: 2.2, ash: 0.12, holds: 'greatsword', pace: [1.6, 3.8], turn: 3.4, keep: 3.8, wrath: 0.5, blows: [['reap', 3], ['cleave', 3], ['rush', 3], ['salute', 2]], plates: [18, 18], level: 72, gift: ['bronze', 1, 2] },
  // It only looks like somewhere to rest.
  falsefire: { ...husk, model: 'smith', hp: 120, poise: 30, name: t('不暖的火', 'A Fire that Is Not Warm'), ash: 0.9, ember: 0.9, size: 1.12, tall: 1.9, deaf: true, pace: [1.4, 3.6], blows: [['rake', 3], ['seize', 2]], plates: [7, 7], level: 69, gift: ['oil', 1, 2] },
};
