import { winded, deflect } from './contact.js';

const vary = () => .93 + Math.random() * .14;

// 受傷留在身體這一側。撞擊後是漏氣和悶哼，狼咬另帶一小段扯緊的衣料。
export function hurt({ noise, voice }, { pitch = 1, bite, thud } = {}) {
  const breath = .129 * vary();
  noise({ texture: winded, rate: vary(), filter: 'lowpass', pitch: 400 * pitch, seconds: .34, volume: 1.46,
    sweep: [[.043, .48], [.074, 5.7], [.18, 4.5], [.34, 1.3]],
    pressure: [[.009, 1.64], [.04, .97], [.055, .21], [breath, .89], [.195, .67], [.34, 0]] });
  if (bite) noise({ after: .067 * vary(), pitch: 1220 * pitch, endPitch: 540, seconds: .078, volume: bite * 1.53, sharpness: .82,
    pressure: [[.017, .48], [.029, .31], [.052, 1], [.078, 0]] });
  if (thud) voice({ pitches: [116, 48], seconds: .23, wave: 'sine', volume: thud, mouth: 110, strike: true });
}

// 不另疊一對播放器：用共同的抵劍聲取代每種原有的第一層。北狼仍然只出腳聲。
function resist(noise, after, volume = .68) {
  noise({ after, texture: deflect, rate: vary(), filter: 'lowpass', pitch: 5900, seconds: .31, volume,
    sweep: [[.056, .29], [.102, 1.13], [.31, .58]],
    pressure: [[.002, 1], [.033, .63], [.085, .88], [.116, 1], [.21, .79], [.31, 0]] });
}

export const BRACE = {
  huff({ noise, voice }) {
    resist(noise, .126);
    voice({ after: .155, pitches: [118, 137 * vary(), 79, 65], seconds: .19, volume: .82, mouth: 430, throat: true });
  },
  stomp({ noise, voice }) {
    resist(noise, .23);
    voice({ after: .23, pitches: [104, 42], seconds: .19, volume: .4, wave: 'sine', mouth: 105, strike: true });
    voice({ after: .45, pitches: [96, 74 * vary(), 62], seconds: .72, volume: .92, mouth: 290, throat: true });
  },
  snarl({ noise, voice }) {
    resist(noise, .211);
    voice({ after: .221, pitches: [78, 90, 84, 119, 101 * vary(), 163, 172, 130], seconds: .44, volume: .9, mouth: 590, throat: 'coarse',
      pressure: [[.03, 1], [.11, .61], [.16, 1], [.22, .19], [.25, .69], [.33, 1], [.44, 0]] });
  },
  huh({ noise, voice }) {
    resist(noise, .13);
    voice({ after: .154, pitches: [133, 182 * vary(), 126, 92], seconds: .17, volume: .81, mouth: 565, throat: true });
  },
  clack({ noise, voice }) {
    resist(noise, .169);
    const pitch = 480 * vary();
    voice({ after: .169, pitches: [pitch, pitch * .93], seconds: .093, volume: .38,
      wave: 'triangle', mouth: pitch, strike: true });
    noise({ after: .204, pitch: 1740, endPitch: 390, seconds: .096, volume: 1.16, sharpness: 1.1 });
  },
  whirr({ noise }) {
    resist(noise, .13);
    noise({ after: .13, pitch: 940 * vary(), endPitch: 3060, seconds: .21, volume: .78, sharpness: .94,
      pressure: [[.023, .53], [.056, .31], [.083, .87], [.118, .12], [.147, 1], [.21, 0]] });
  },
  gurgle({ noise }) {
    const lift = 10 ** (3 / 20); // 抵劍、乾莖與回掃一起提高 3 dB
    resist(noise, .13, .56 * lift);
    // 莖被壓彎時乾裂，鬆開時一把細葉反掃；不再用滑音。
    const spring = .148 * vary();
    noise({ after: .13, pitch: 3410 * vary(), endPitch: 960, seconds: .14, volume: .82 * lift, sharpness: .74,
      pressure: [[.01, .69], [.027, .15], [.033, .89], [.047, .19], [.062, .72], [.085, .25], [.093, .57], [.14, 0]] });
    noise({ after: .13 + spring, pitch: 1540 * vary(), endPitch: 5650, seconds: .17, volume: .79 * lift, sharpness: .73,
      pressure: [[.012, .81], [.03, .23], [.052, .76], [.085, .11], [.091, .41], [.17, 0]] });
  },
};

export function plantPaws({ noise }) {
  const second = .139 * vary();
  noise({ after: .13, pitch: 2150 * vary(), seconds: .24, volume: .93, sharpness: .55,
    sweep: [[.08, .19], [second, .85], [.24, .24]],
    pressure: [[.012, .92], [.09, 0], [second - .016, 0], [second, .72], [.24, 0]] });
}
