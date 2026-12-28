import { slices } from './contact.js';
import { ROAD } from './road.js';
import { CALLS } from './breath.js';
import { BRACE, hurt, plantPaws } from './brace.js';
import { OPENED } from './opening.js';
// 每一種聲音怎麼發。每個函式收到 { noise(選項), voice(選項) }，選項裡的 after 是晚幾秒開始。
const between = (low, high) => low + Math.random() * (high - low);
const repeat = (count, visit) => {
  for (let i = 0; i < count; i++) visit(i);
};

const STEP_ON = {
  wood: { filter: 'lowpass', pitch: 520, endPitch: 160, seconds: 0.07, volume: 0.34 },
  water: { pitch: 620, endPitch: 1300, seconds: 0.2, volume: 0.26, sharpness: 0.6 },
  dirt: { pitch: 395, endPitch: 210, seconds: .095, volume: .23, sharpness: .7 },
  litter: { pitch: 760, endPitch: 225, seconds: .09, volume: .21, sharpness: .8 },
  leaves: { pitch: 1150, endPitch: 340, seconds: .085, volume: .19, sharpness: .7 },
  mud: { pitch: 500, endPitch: 160, seconds: 0.13, volume: 0.3, sharpness: 0.8 },
  road: { pitch: 900, endPitch: 420, seconds: 0.08, volume: 0.21, sharpness: 0.5 },
};

import { FEEL } from '../fight/feel.js';

function impact({ noise, voice }, { surface, index, ratio = 1, gain = 1, last = false }) {
  const sound = FEEL.sound[surface];
  const pitch = sound.pitches[index] * ratio;
  const metal = surface === 'metal';
  const fur = surface === 'fur';
  if (fur && !last) {
    const speed = (pitch / 510) ** .42;
    noise({ texture: slices[index], rate: speed, pitch: pitch * 1.4, seconds: .195, volume: gain * sound.noise, sharpness: .85,
      sweep: [[.009, 6.6], [.035, 4.6], [.049, 4.1], [.055, .61], [.084, .86], [.118, 2.32], [.152, 1.31], [.195, .57]],
      pressure: [[.006, .98], [.032, 1.03], [.058, 1.05], [.08, .76], [.092, 1.07], [.138, .71], [.195, 0]] });
    voice({ pitches: [pitch, pitch * .36, pitch * .19, pitch * .13], seconds: sound.lasts,
      volume: gain * sound.ring, wave: 'triangle', mouth: pitch * .46,
      pressure: [[.018, .13], [.042, 1.28], [.079, .46], [sound.lasts, 0]] });
    return;
  }
  noise({ filter: fur ? 'lowpass' : 'bandpass', pitch: pitch * 1.4, endPitch: sound.end * ratio, seconds: metal ? .05 : sound.lasts, volume: gain * sound.noise });
  voice({ pitches: [pitch, pitch * (metal ? .98 : fur ? .32 : .81)], seconds: sound.lasts, volume: gain * sound.ring, wave: metal ? 'square' : 'triangle', mouth: pitch, strike: true });
  if (last) voice({ pitches: [145, 58], seconds: .18, volume: FEEL.sound.thump, wave: 'sine', mouth: 115, strike: true });
  if (!fur) voice({ after: .012, pitches: [pitch * 1.53, pitch * 1.51], seconds: sound.lasts * .6, volume: gain * sound.ring * .5, wave: 'triangle', mouth: pitch * 1.5, strike: true });
}

export const VOICES = {
  wash: ({ noise }) => {
    noise({ pitch: 245, endPitch: 860, seconds: .37, volume: .38, sharpness: .55 });
    noise({ after: .18, pitch: 1700, endPitch: 310, seconds: between(.45, .78), volume: .19 });
  },
  mooring: ({ noise, voice }) => {
    noise({ pitch: 510, endPitch: 1350, sharpness: 2, volume: .16, seconds: .31 });
    voice({ after: .28, pitches: [157, between(240, 320), 207], mouth: 850, roughness: 39, volume: .14, seconds: .33 });
    noise({ after: .62, pitch: 1280, endPitch: 430, sharpness: 2, volume: .19, seconds: .18 });
  },
  twig: ({ noise }) => {
    noise({ pitch: 1550, endPitch: 380, volume: .34, seconds: .052 });
    noise({ after: .085, pitch: 3150, endPitch: 840, volume: .09, seconds: .36 });
  },
  grit: ({ noise }) => repeat(3, i =>
    noise({ after: .052 + i * between(.025, .045), pitch: between(1800, 3600), endPitch: 680, volume: .09, seconds: .043 })),

  step: ({ noise }, surface) => {
    if (surface === 'paws') return plantPaws({ noise });
    if (surface === 'moss') return ROAD.moss({ noise });
    const step = STEP_ON[surface];
    if (!step) return ROAD.grass({ noise });
    noise({ ...step, pitch: step.pitch * between(0.9, 1.1), volume: step.volume * between(0.9, 1.1) });
    if (surface === 'dirt') noise({ after: .033, pitch: between(1150, 1600), endPitch: 430, volume: .085, seconds: .096 });
    if (surface === 'road') noise({ pitch: 2600, endPitch: 1270, volume: .15, seconds: .032 });
    if (surface === 'mud') noise({ after: .09, pitch: 250, endPitch: 840, volume: .17, seconds: .115 });
    if (surface === 'leaves') repeat(3 + Math.floor(Math.random() * 3), i => noise({
      after: .012 + i * between(.022, .05), pitch: between(3200, 5600), endPitch: 1700, volume: between(.06, .15), seconds: between(.03, .06), sharpness: .9,
    }));
    if (surface === 'litter') repeat(3, i => noise({
      after: .019 + i * between(.031, .046), pitch: between(2350, 3800), endPitch: 950, volume: .14, seconds: .068,
    }));
  },
  cork: ({ noise, voice }) => {
    voice({ after: .16, pitches: [420, 980], seconds: .05, volume: .3, wave: 'sine', mouth: 900, strike: true });
    noise({ after: .16, pitch: 1500, endPitch: 600, seconds: .05, volume: .16 });
  },
  gulp: ({ voice }) => repeat(3, i => voice({ after: .1 + i * .3, pitches: [150, 250, 120], seconds: .11, volume: .24, wave: 'sine', mouth: 420 })),
  // 火堆：木頭劈啪一聲，有時連著兩三下
  crackle: ({ noise }) => repeat(1 + Math.floor(Math.random() * 2.6), i => noise({ after: i * between(.02, .09), pitch: between(1300, 4200), endPitch: 500, seconds: between(.012, .04), volume: between(.07, .3), sharpness: 1.4 })),
  hit: hurt,
  ...BRACE,
  ...OPENED,

  // 野豬
  // 獨牙：漏風的短哼、緊接著長長一聲。坡下聽不到擦牙和鼻音的高頻。
  tusk: ({ voice, noise }, action) => {
    if (action === 'roar') {
      voice({ pitches: [65, 172, 126, 54], mouth: 710, volume: .92, roughness: 36, seconds: 1.08 });
      noise({ pitch: 1420, endPitch: 240, seconds: .85, volume: .46 });
    } else if (action === 'fall' || action === 'rush') {
      const fall = action === 'fall';
      repeat(fall ? 2 : 5, i => {
        noise({ after: i * .135, filter: 'lowpass', pitch: fall ? 240 : 320, endPitch: 65, seconds: fall ? .55 : .13, volume: .85 });
        voice({ after: i * .135, wave: 'sine', pitches: [105, 44], seconds: .16, volume: .42, mouth: 175 });
      });
    } else if (action === 'grind' || action === 'pant') {
      repeat(2, i => noise({ after: i * .23, pitch: action === 'pant' ? 700 : 1700, endPitch: 320, seconds: .22, volume: .48 }));
    } else {
      if (action === 'far') {
        voice({ pitches: [88, 77], mouth: 290, volume: .4, throat: 'coarse', seconds: .18 }); // 短哼，隔一下，長長一聲：和畫面上那句一樣
        voice({ after: .42, pitches: [77, 88, 84, 79], mouth: 290, volume: .46, throat: 'coarse', seconds: .58 });
        return;
      }
      const call = action === 'wind' ? [77, 130, 189, 224] : [77, 94, 53];
      repeat(2, i => {
        const after = i * .3, seconds = i ? .76 : .18;
        voice({ after, pitches: i ? call : [95, 65], mouth: 520, volume: .62, roughness: 23, seconds });
        noise({ after, seconds, pitch: 980, endPitch: 350, volume: .28 });
      });
    }
  },
  ...CALLS,
  root: ({ noise, voice }) => {
    noise({ pitch: 420, endPitch: 180, seconds: 0.22, volume: 0.35 });
    voice({ after: 0.1, pitches: [90, 70], seconds: 0.16, volume: 0.25, mouth: 350, roughness: 30 });
  },
  snort: ({ noise, voice }) => {
    noise({ pitch: 460, endPitch: 1890, seconds: .28, volume: .51, sharpness: .9, pressure: [[.15, .48], [.24, 1], [.28, 0]] });
    voice({ after: 0.3, pitches: [80, 124, 161, 236, 275], seconds: .55, volume: .47, mouth: 680, roughness: 32, pressure: [[.09, .29], [.49, 1], [.55, 0]] });
  },
  charge: ({ noise, voice }) => {
    voice({ pitches: [150, 210, 120], seconds: 0.6, volume: 0.5, mouth: 520, roughness: 48 });
    repeat(9, i => noise({ after: i * 0.13, filter: 'lowpass', pitch: 160, endPitch: 60, seconds: 0.09, volume: 0.8 }));
  },

  // 打鬥（fight/fight.js）。揮、砍、碎的聲音照第 28 層的寫法（@clktease）
  swish: ({ noise }, pitch = 1) => noise({ pitch: 700 * pitch, endPitch: 2600 * pitch, seconds: 0.2 / pitch, volume: 0.5, sharpness: 1.4 }),
  draw: ROAD.draw,
  dodge: ROAD.dodge,
  skill: ({ voice }, id = 0) => {
    const pitch = [523, 659, 784][id];
    voice({ pitches: [pitch, pitch], seconds: 0.45, volume: 0.2, wave: 'triangle', mouth: pitch, strike: true });
    voice({ after: 0.06, pitches: [pitch * 1.5, pitch * 1.5], seconds: 0.35, volume: 0.1, wave: 'triangle', mouth: pitch * 1.5, strike: true });
  },
  cut: impact,
  shatter: ({ voice }) => {
    voice({ pitches: [1480, 2200], seconds: 0.5, volume: 0.22, wave: 'triangle', mouth: 1900, strike: true });
    repeat(4, i => voice({ after: i * 0.06, pitches: [1800 + i * 420, 1800 + i * 420], seconds: 0.25, volume: 0.1, wave: 'sine', mouth: 1800 + i * 420, strike: true }));
  },
  // 打不動：刀卡在原處，力道傳回劍柄就斷。材質只改鈍響的厚薄，不借命中的刃擦或金屬尾音。
  clang({ noise, voice }, { surface, index, ratio = 1, gain = 1 }) {
    const pitch = { fur: 130, shell: 145, metal: 158 }[surface] * [.94, 1, 1.06][index] * ratio;
    const force = .8 + .2 * gain;
    noise({ filter: 'lowpass', pitch: pitch * 10, seconds: .055, volume: 1.42 * force,
      sweep: [[.014, .86], [.03, .31], [.055, .14]],
      pressure: [[.002, 1], [.013, .71], [.032, .25], [.055, 0]] });
    voice({ wave: 'triangle', pitches: [pitch, pitch * .74, pitch * .67], mouth: pitch, seconds: .083, volume: .425 * force,
      pressure: [[.004, 1], [.026, .74], [.053, .32], [.083, 0]] });
  },

  // 狼、蟲、蜂
  rumble: ({ noise }) => noise({ filter: 'lowpass', pitch: 90, endPitch: 150, seconds: 1, volume: 1.6 }),
  burst: ({ noise }) => noise({ filter: 'lowpass', pitch: 700, endPitch: 120, seconds: 0.45, volume: 1.2 }),
  angry: ROAD.angry,

  // 城裡：打皮革的槌子、山羊、石頭放下
  tap: ({ noise, voice }) => {
    noise({ filter: 'lowpass', pitch: 1400, endPitch: 300, seconds: 0.05, volume: 0.5 });
    voice({ pitches: [210, 150], seconds: 0.07, volume: 0.22, mouth: 700 });
  },
  bleat: ({ voice }) => voice({ pitches: [410, 470, 455, 390], seconds: between(0.5, 0.9), volume: 0.24, mouth: 1150, roughness: 19 }),
  // 坐在車上聽到的：四個蹄子一輪，加上輪子
  trot: ROAD.trot,
  thud: ({ noise }) => noise({ filter: 'lowpass', pitch: 260, endPitch: 70, seconds: 0.2, volume: 1.1 }),

  // 林子裡會走路的草、泥炭田的沼蟹、渡口
  rustle: ({ noise }) =>
    repeat(3, i =>
      noise({ after: i * between(0.11, 0.2), pitch: between(1500, 2600), endPitch: 900, seconds: 0.12, volume: 0.1, sharpness: 0.7 }),
    ),
  hiss: ({ noise, voice }) => {
    noise({ pitch: 2600, endPitch: 4200, seconds: .9, volume: .38, sharpness: 1.2, pressure: [[.13, .18], [.78, 1], [.9, 0]] });
    voice({ after: 0.1, pitches: [120, 165, 245, 340], seconds: .8, volume: .29, mouth: 720, roughness: 22 });
  },
  // 小株的：短短一聲，尾巴往上
  peep: ({ voice }) =>
    voice({ pitches: [between(620, 760), between(880, 1040)], seconds: 0.09, volume: 0.09, wave: 'triangle', mouth: 1500 }),
  lash: ({ noise }) => {
    noise({ pitch: 1200, endPitch: 4200, seconds: 0.09, volume: 0.6, sharpness: 0.9 });
    noise({ after: 0.09, filter: 'lowpass', pitch: 900, endPitch: 200, seconds: 0.08, volume: 0.7 });
  },
  // 沼地和谷口
  whirl: ({ noise }) =>
    repeat(4, i =>
      noise({ after: i * 0.13, pitch: 700 + 160 * i, endPitch: 1300 + 200 * i, seconds: 0.12, volume: 0.24, sharpness: 1.4 }),
    ),
  frog: ({ voice }) =>
    repeat(1 + Math.floor(Math.random() * 3), i =>
      voice({
        after: i * 0.24,
        pitches: [between(190, 260), between(150, 190)],
        seconds: 0.17,
        volume: 0.13,
        mouth: 900,
        roughness: 58,
      }),
    ),
  squeak: ({ voice }) =>
    voice({ pitches: [between(1300, 1700), between(1700, 2100)], seconds: 0.08, volume: 0.035, wave: 'triangle', mouth: 2600 }),
  heron: ({ voice }) =>
    repeat(2, i => voice({ after: i * 0.34, pitches: [340, 270, 210], seconds: 0.26, volume: 0.3, mouth: 1100, roughness: 46 })),
  moo: ({ voice }) =>
    voice({
      pitches: [between(118, 138), 168, 160, between(104, 120)],
      seconds: between(1.3, 2.1),
      volume: 0.34,
      mouth: 430,
      roughness: 9,
    }),
  cowbell: ({ voice, noise }) => {
    const pitch = between(560, 760);
    repeat(1 + Math.floor(Math.random() * 3), i => {
      const after = i * between(.22, .4);
      noise({ after, pitch: 2850, endPitch: 1020, seconds: .032, volume: .21, sharpness: 1.6 });
      for (const [multiple, volume] of [
        [1, 0.13],
        [1.51, 0.08],
        [2.66, 0.04],
      ])
        voice({
          after,
          pitches: [pitch * multiple, pitch * multiple * 0.995],
          seconds: 0.34,
          volume,
          wave: 'triangle',
          mouth: 1280,
          strike: true,
        });
    });
  },
  churn: ({ noise, voice }) => {
    noise({ filter: 'lowpass', pitch: 620, endPitch: 240, seconds: 0.22, volume: 0.35 });
    voice({ after: 0.12, pitches: [130, 95], seconds: 0.1, volume: 0.18, mouth: 420 });
  },
  purr: ({ voice }) => voice({ pitches: [54, 58, 54], seconds: 1.6, volume: 0.1, mouth: 260, roughness: 26 }),
  plop: ({ voice }) => voice({ pitches: [260, 420], seconds: 0.07, volume: 0.1, wave: 'sine', mouth: 600 }),
  // 屋裡有人在說話：聽不清楚說什麼，只聽得出有幾個音、句尾往下掉
  murmur: ({ voice }, { high = false } = {}) => {
    const pitch = high ? between(210, 260) : between(105, 150);
    const syllables = 3 + Math.floor(Math.random() * 4);
    repeat(syllables, i => {
      const falls = 1 - 0.2 * (i / syllables);
      const at = pitch * falls * between(0.94, 1.1);
      voice({
        after: i * between(0.17, 0.21),
        pitches: [at, at * between(0.9, 1.06)],
        seconds: between(0.12, 0.19),
        volume: 0.09,
        mouth: between(420, 760),
      });
    });
  },
  // 兩三個人一起笑
  laugh: ({ voice }) =>
    repeat(4 + Math.floor(Math.random() * 3), i =>
      voice({ after: i * 0.15, pitches: [between(230, 290), between(170, 210)], seconds: 0.1, volume: 0.09 - 0.01 * i, mouth: 820 }),
    ),
  // 對著岩壁喊；回來的比較小、比較低，尾巴拖長
  shout: ({ voice }, { syllables = 3, isEcho = false } = {}) =>
    repeat(syllables, i => {
      const pitch = (isEcho ? 205 : 250) * between(0.95, 1.12);
      voice({
        after: i * (isEcho ? 0.3 : 0.22),
        pitches: [pitch, pitch * 1.08, pitch * 0.86],
        seconds: isEcho ? 0.42 : 0.24,
        volume: isEcho ? 0.34 - 0.05 * i : 0.4,
        mouth: isEcho ? 520 : 820,
      });
    }),
  // 一排木片互相碰，一路響過去
  clappers: ({ voice, noise }) =>
    repeat(4 + Math.floor(Math.random() * 4), i => {
      const pitch = between(620, 1150);
      voice({ after: i * between(0.07, 0.13), pitches: [pitch, pitch * 0.82], seconds: 0.07, volume: 0.2, wave: 'triangle', mouth: 1500 });
      noise({ after: i * 0.1, pitch: 2200, endPitch: 900, seconds: 0.03, volume: 0.12 });
    }),
  bray: ({ voice, noise }) =>
    repeat(3, i => {
      noise({ after: i * 0.62, pitch: 900, endPitch: 1500, seconds: 0.26, volume: 0.16, sharpness: 1.2 });
      voice({ after: i * 0.62 + 0.27, pitches: [250, 330, 190], seconds: 0.36, volume: 0.36, mouth: 760, roughness: 31 });
    }),
  // 有洞的牆：風過去，像有人壓低聲音說一句話。每次長短不同
  whisper: ({ noise }) =>
    repeat(3 + Math.floor(Math.random() * 4), i => {
      const mouth = between(700, 2100);
      noise({ after: i * between(0.16, 0.26), pitch: mouth, endPitch: mouth * between(0.6, 1.5), seconds: between(0.12, 0.3), volume: 0.16, sharpness: 5 });
    }),
  // 很深的地方有水在走
  underground: ({ noise, voice }) => {
    noise({ filter: 'lowpass', pitch: 170, endPitch: 240, seconds: 2.4, volume: 0.5 });
    repeat(3, i => voice({ after: 0.3 + i * between(0.4, 0.7), pitches: [between(170, 230), between(250, 330)], seconds: 0.12, volume: 0.07, wave: 'sine', mouth: 500 }));
  },
  // 燕子在洞口吵架
  twitter: ({ voice }) =>
    repeat(4 + Math.floor(Math.random() * 6), i => {
      const pitch = between(3000, 4700);
      voice({ after: i * between(0.05, 0.09), pitches: [pitch, pitch * between(0.75, 1.3)], seconds: 0.045, volume: 0.045, wave: 'sine', mouth: 5200 });
    }),
  // 很大的鋼：敲一下，響很久，低的留到最後
  girder: ({ voice, noise }) => {
    noise({ filter: 'lowpass', pitch: 500, endPitch: 90, seconds: 0.25, volume: 0.7 });
    for (const [pitch, seconds, volume] of [[41, 7, 0.5], [67, 5.5, 0.3], [113, 4, 0.16], [181, 2.6, 0.08], [297, 1.6, 0.04]])
      voice({ pitches: [pitch, pitch * 0.995], seconds, volume, wave: 'sine', mouth: pitch * 3 });
  },
  // 泥球在乾地上滾
  rolling: ({ noise }) => repeat(3, i => noise({ after: i * 0.24, filter: 'lowpass', pitch: 300, endPitch: 170, seconds: 0.26, volume: 0.3 })),
  // 甲蟲的殼：喀、喀
  tick: ({ noise }) => repeat(2, i => noise({ after: i * 0.11, pitch: 2600, endPitch: 1400, seconds: 0.03, volume: 0.22, sharpness: 2 })),
  // 地精：一小串又快又尖的嘀咕
  chitter: ({ voice }) =>
    repeat(4 + Math.floor(Math.random() * 4), i => {
      const pitch = between(420, 700);
      voice({ after: i * 0.085, pitches: [pitch, pitch * between(0.8, 1.35)], seconds: 0.07, volume: 0.13, mouth: 1500, roughness: 24 });
    }),
  // 風車的葉片轉過去：布鼓一下，木頭吱一聲
  sail: ({ noise, voice }) => {
    noise({ filter: 'lowpass', pitch: 340, endPitch: 120, seconds: 0.7, volume: 0.32 });
    voice({ after: 0.35, pitches: [between(120, 150), between(165, 190), 130], seconds: 0.6, volume: 0.07, mouth: 600, roughness: 22 });
  },
  bark: ({ voice }) =>
    repeat(1 + Math.floor(Math.random() * 2), i =>
      voice({ after: i * 0.34, pitches: [310, 420, 220], seconds: 0.13, volume: 0.3, mouth: 780, roughness: 46 }),
    ),
  creak: ({ voice }) =>
    voice({
      pitches: [between(170, 210), between(230, 270), between(180, 200)],
      seconds: between(0.3, 0.55),
      volume: 0.12,
      mouth: 800,
      roughness: 34,
    }),
  splash: ({ noise }) => noise({ pitch: 700, endPitch: 1500, seconds: 0.4, volume: 0.22, sharpness: 0.5 }),
  'ship-bell': ({ voice }) => {
    for (const [multiple, volume] of [
      [1, 0.3],
      [2.4, 0.12],
      [3.9, 0.05],
    ])
      voice({ pitches: [740 * multiple, 738 * multiple], seconds: 2.4 / multiple ** 0.5, volume, wave: 'sine', mouth: 5000 });
  },
  // 敲空心的木頭，三下；裡面有東西回敲兩下
  knock: ({ voice, noise }, { count = 3, pitch = 150 } = {}) =>
    repeat(count, i => {
      voice({ after: i * 0.26, pitches: [pitch, pitch * 0.72], seconds: 0.16, volume: 0.5, wave: 'sine', mouth: 500 });
      noise({ after: i * 0.26, filter: 'lowpass', pitch: 900, endPitch: 200, seconds: 0.04, volume: 0.5 });
    }),

  // 背景
  // 先撥草，再聽到兩道錯開的拍翅，飛高後只剩羽尖的沙聲。
  wingbeats: ({ noise }) => {
    for (const [i, after] of [0, .066, .15, .214, .31, .39, .49, .66].entries()) {
      noise({ after, pitch: i % 2 ? 2100 : 1250, endPitch: 420 + 60 * i, sharpness: .68,
        seconds: .115, volume: .22 - .021 * i, pressure: [[.026, 1], [.063, .5], [.115, 0]] });
    }
  },
  bird: ({ voice }) => {
    const pitch = between(2300, 3600);
    repeat(2 + Math.floor(Math.random() * 3), i =>
      voice({
        after: i * 0.13,
        pitches: [pitch, pitch * between(1.1, 1.3), pitch * 0.92],
        seconds: 0.09,
        volume: 0.075,
        wave: 'sine',
        mouth: pitch,
      }),
    );
  },
  cricket: ({ voice }) => {
    const pitch = between(3250, 4780), gap = between(.042, .083);
    repeat(Math.floor(between(2, 7)), i => voice({
      after: i * gap, pitches: [pitch, pitch * between(.955, 1.01)], seconds: gap * .6,
      volume: between(.024, .045), wave: 'sine', mouth: pitch,
    }));
  },
};

// 狼嚎的音高：從喉嚨裡慢慢抬上去，停住，再滑下來。[進行到幾成, 基音的倍數]
export const HOWL_CONTOUR = [
  [0, 0.62],
  [0.1, 0.8],
  [0.22, 1.42],
  [0.34, 1.58],
  [0.66, 1.52],
  [0.84, 1.22],
  [1, 0.78],
];

// 鐘的泛音：[倍數, 音量, 幾秒消失]
export const BELL_PARTIALS = [
  [0.5, 0.25, 5.5],
  [1, 0.34, 4.4],
  [1.19, 0.16, 3.4],
  [1.5, 0.12, 2.6],
  [2, 0.16, 2.4],
  [2.74, 0.07, 1.4],
  [3.8, 0.04, 0.8],
];
export const BELL_PITCH = 392;

// 廣場樂隊白天奏的曲子。原創，三拍子。[比第一個音高幾個半音, 第幾拍, 幾拍長]
export const PLAZA_TUNE = [
  [0, 0, 1],
  [4, 1, 0.5],
  [2, 1.5, 0.5],
  [7, 2, 1],
  [9, 3, 1.5],
  [7, 4.5, 0.5],
  [4, 5, 1],
  [5, 6, 1],
  [2, 7, 0.5],
  [4, 7.5, 0.5],
  [-1, 8, 1],
  [0, 9, 2],
];

// 報時曲：整座城的每個村鎮，整點都響同一支。原創，七個音。[比第一個音高幾個半音, 第幾拍]
export const HOUR_TUNE = [
  [0, 0],
  [5, 1],
  [3, 2],
  [7, 2.5],
  [5, 4],
  [-2, 5],
  [0, 6],
];
export const TUNE_BEAT = 0.62;
// 同一支曲子，每座的嗓子不同：pitch 第一個音；wood 木頭聲有多重；share 泛音留多久
export const TOWN_BELLS = {
  town: { pitch: 220, wood: 0, share: 1.25, loudWithin: 420 },
  horunka: { pitch: 523, wood: 0.5, share: 0.55, loudWithin: 130 },
  'horunka-dull': { pitch: 494, wood: 0.8, share: 0.3, loudWithin: 100 }, // 皮套的襯裡忘在裡面
  medai: { pitch: 740, wood: 0.1, share: 0.7, loudWithin: 140 }, // 一口船鐘
  tolbana: { pitch: 440, wood: 0.05, share: 1.0, loudWithin: 230 }, // 風敲的鐘
  valley: { pitch: 587, wood: 0.35, share: 0.22, loudWithin: 120 }, // 五個牛鈴，短短的、有點扁
};
