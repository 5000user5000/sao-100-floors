// 同一口白氣：呼長、吸短，中間斷一下。不要拖到下一口（隔 .52 秒）。
// 每種都有一點中頻漏風聲，手機也聽得到；聲門、翅膀或袋子負責讓人認出是誰。
const vary = () => .93 + Math.random() * .14;
const breath = {
  // 鼻孔窄，哼一下。老野豬的嗓子更粗，呼到一半還會卡住。
  boar({ voice }, p) {
    voice({ pitches: [177 * p, 136, 96, 71], mouth: 640 * p, throat: true, volume: .74, seconds: .2 });
  },
  'old-boar'({ voice }, p) {
    voice({ pitches: [121 * p, 84, 89, 65], mouth: 395 * p, throat: 'coarse', volume: .89, seconds: .255,
      pressure: [[.02, 1], [.078, .73], [.107, .09], [.15, .85], [.255, 0]] });
  },
  // 獨牙：低哼底下還有一股從牙縫漏出來的尖風
  tusk({ voice, noise }, p) {
    voice({ pitches: [89 * p, 64, 48], mouth: 275 * p, throat: 'coarse', volume: 1.08, seconds: .29 });
    noise({ after: .05, pitch: 1580 * p, endPitch: 790, sharpness: 5, seconds: .21, volume: .43 });
  },
  // 狼：張嘴短喘，帶一點嗚咽
  wolf({ voice, noise }, p) {
    voice({ pitches: [309 * p, 261, 166], wave: 'triangle', mouth: 380, volume: .14, seconds: .159 });
    noise({ after: .11, pitch: 1460 * p, endPitch: 680, sharpness: 1.4, seconds: .11, volume: .27 });
  },
  // 狗頭人：「哈」一聲，張口到閉口
  kobold({ voice }, p) {
    voice({ after: .032, pitches: [224 * p, 187, 137, 119], mouth: 805, throat: true, volume: .88, seconds: .19 });
    voice({ after: .145, pitches: [136 * p, 109, 98], mouth: 380, throat: true, volume: .48, seconds: .115 });
  },
  // 翅膀失速，兩片先後慢下來
  wasp({ voice }, p) {
    for (const rate of [1, 1.05]) voice({ wave: 'sawtooth', pitches: [972 * p, 804, 595, 410, 335].map(f => f * rate),
      mouth: 1250, seconds: .32, volume: .165,
      pressure: [[.024, 1], [.09, .92], [.109, .04], [.16, .91], [.32, 0]] });
  },
  // 袋子癟下來時漏出兩顆大小不同的泡
  weed({ voice }, p) {
    for (const [after, pitch] of [[.042, 630], [.149, 396]]) {
      voice({ after, wave: 'sine', pitches: [pitch * p, pitch * 1.6], mouth: pitch * 1.25, seconds: .052, volume: .16 });
    }
  },
};

export const OPENED = {
  pant(source, kind, repeating = false) {
    const p = vary();
    // 第一次站不穩時才有洩力的滑音。旁邊已經在喘的怪物不再蓋過它。
    if (repeating) {
      source.noise({ pitch: 1080 * p, endPitch: 480, seconds: .26, volume: .24, sharpness: .84 });
      (breath[kind] ?? breath.boar)(source, p);
      return;
    }
    source.noise({ pitch: 2200 * p, endPitch: 340, seconds: .37, volume: .53, sharpness: .91,
      pressure: [[.02, .95], [.07, .56], [.115, .08], [.165, 1], [.27, .58], [.37, 0]] });
    // 同一個往下洩的尾音，留著各自的起音，不再像兩聲發力的短吼。
    const soft = { ...source, voice: v => source.voice({ ...v, volume: v.volume * .64 }) };
    (breath[kind] ?? breath.boar)(soft, p);
    if (kind !== 'wasp') source.voice({ after: .038, pitches: [594 * p, 509, 384, 302, 206, 117, 69], wave: 'triangle',
      mouth: 452, seconds: .383, volume: .36,
      pressure: [[.014, .92], [.07, .13], [.125, .96], [.268, .77], [.383, 0]] });
    source.noise({ after: .397 + Math.random() * .018, pitch: 970 * p, endPitch: 425, seconds: .093, volume: .13,
      pressure: [[.026, 1], [.093, 0]] });
  },
  // 疊在刀聲下面，低音先沉下去，接著從中間裂開。兩個短脆斷點，不留金屬尾音。
  crack({ voice, noise }) {
    const p = vary();
    voice({ pitches: [181 * p, 71, 43], wave: 'sine', mouth: 122, seconds: .218, volume: .64, strike: true });
    noise({ after: .019, pitch: 2420 * p, endPitch: 560, sharpness: .88, seconds: .038, volume: .72 });
    noise({ after: .167 * p, pitch: 2940, endPitch: 580, sharpness: .72, seconds: .118, volume: .88 });
    // 刀口過去後甲殼才迸開，碎片的短響留在小喇叭能放出的範圍。
    for (const [after, pitch] of [[.17, 1760], [.207, 2330], [.264, 1270]]) {
      voice({ after: after * p, pitches: [pitch, pitch * .69], wave: 'triangle',
        mouth: pitch, seconds: .083, volume: .24, strike: true });
    }
  },
  crash({ voice, noise }, kind) {
    const p = vary();
    voice({ pitches: [146 * p, 69, 42], wave: 'triangle', mouth: 150, seconds: .28, volume: .72, strike: true });
    noise({ filter: 'lowpass', pitch: 1270 * p, endPitch: 120, seconds: .179, volume: 1 });
    if (kind === 'tree') {
      // 樹幹空響，枝葉慢一拍落下
      voice({ pitches: [435 * p, 326, 308], wave: 'triangle', mouth: 408, seconds: .17, volume: .36, strike: true });
      noise({ after: .057, pitch: 860, endPitch: 350, sharpness: 2.3, seconds: .186, volume: .62 });
      for (const after of [.21, .37, .46]) noise({ after: after * p, pitch: 3400 * vary(), endPitch: 1270,
        seconds: .2, volume: .18 * (1 - after), sharpness: .9 });
    } else {
      // 硬石的尖角先響，碎石落地，越跳越快
      noise({ pitch: 3250 * p, endPitch: 1120, seconds: .063, volume: .86 });
      for (const after of [.13, .229, .296, .34]) {
        noise({ after: after * p, pitch: 2350 * vary(), endPitch: 650, sharpness: 2.9, seconds: .036, volume: .49 - after });
      }
    }
  },
};
