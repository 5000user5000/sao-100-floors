// 靴底、甲具和輪子。每一步用同一道濾波，頻率跟著重量移動。
const vary = () => .91 + Math.random() * .18;

export const ROAD = {
  moss({ noise }) {
    noise({ pitch: 380 * vary(), seconds: .155, volume: .32, sharpness: .64,
      sweep: [[.052, .52], [.084, 3.2], [.155, 1.4]],
      pressure: [[.022, 1], [.055, .28], [.09, .37], [.155, 0]] });
  },
  grass({ noise }) {
    noise({ pitch: 2360 * vary(), seconds: .136, volume: .28, sharpness: .59,
      sweep: [[.02, .76], [.053, .19], [.136, .1]],
      pressure: [[.006, .72], [.023, .43], [.048, 1], [.136, 0]] });
  },
  dodge({ noise }) {
    // 先滑步再帶起衣襬。軟起、兩次折返，和草步的短促起音、劍刃的高頻分開。
    const turn = .155 * vary();
    noise({ pitch: 730 * vary(), seconds: .32, volume: .94, sharpness: .49,
      sweep: [[.078, .41], [turn, 1.37], [.236, .57], [.32, .31]],
      pressure: [[.047, .55], [.08, .88], [.119, .31], [turn, .69], [.177, .45], [.22, .58], [.32, 0]] });
  },
  draw({ noise, voice }) {
    const pitch = 1890 * vary();
    noise({ pitch: 880, seconds: .195, volume: .47, sharpness: 1.1,
      sweep: [[.024, .67], [.084, 2.9], [.195, 4.6]],
      pressure: [[.006, 1], [.038, .25], [.096, .7], [.16, .39], [.195, 0]] });
    voice({ after: .135, pitches: [pitch, pitch * 1.018, pitch * 1.017], seconds: .165, volume: .106, wave: 'triangle', mouth: pitch, strike: true });
  },
  angry({ voice }) {
    const peak = .14 + Math.random() * .12;
    const second = .74 + Math.random() * .15;
    const pressure = [[.06, .16], [peak, 1], [peak + .04, .58], [peak + .08, .86], [.49, .09],
      [.62, .18], [second, .9], [second + .05, .54], [second + .09, 1], [1.2, 0]];
    const pitches = [168, 218, 247, 264, 273, 322, 361, 397, 450, 492].map(p => p * vary());
    voice({ pitches, seconds: 1.2, volume: .32, mouth: 1080, pressure });
  },
  trot({ noise }, detail) {
    const { stride = .62, weight = 1, axle = false } = detail ?? {};
    // playNoise 在包絡結束後保留 50 ms，連續兩輪之間把這段也算進去。
    noise({ filter: 'lowpass', pitch: 145, endPitch: 95, seconds: stride - .06, volume: .32 * weight });
    const sweep = [], pressure = [];
    for (const [part, force] of [[0, 1], [.19, .77], [.52, .91], [.75, .63]]) {
      const t = part * stride + Math.random() * .012;
      sweep.push([t, 1.7 * vary()], [t + .023, .64], [t + .06, .23]);
      pressure.push([t, 0], [t + .005, force], [t + .024, force * .46], [t + .061, 0]);
    }
    noise({ pitch: 840 * vary(), seconds: stride - .06, volume: 1.06 * weight, sweep, pressure, sharpness: .72 });
    if (axle) noise({ after: .14, pitch: 620 * vary(), sharpness: 8, seconds: .32, volume: 1.28 * weight,
      sweep: [[.05, 1.34], [.08, 1.26], [.16, 1.74], [.23, 1.42], [.32, .81]],
      pressure: [[.032, .32], [.084, .83], [.101, .08], [.156, 1], [.209, .21], [.234, .58], [.32, 0]] });
  },
};

// 黑幕裡負重一次；天亮後車速降下來才拉開蹄距，停穩不再響。
export function cartBeat(dark, speed, round) {
  if (!dark && speed < .18) return null;
  const weight = dark ? 1 : Math.min(1, speed);
  return { stride: .62 + .37 * (1 - weight), weight, axle: dark ? round === 2 : round === 0 };
}

// 只換原來那條循環的內容，近滴連同遠雨算進同一張緩衝。
// 用現有的噪音當亂數，不改其他聲音擲骰的順序。
export function rainSheet(audio, noise) {
  const rain = audio.createBuffer(1, 24000 * 13, 24000);
  const drops = rain.getChannelData(0);
  const air = noise.getChannelData(0);
  for (let i = 0; i < drops.length; i++) drops[i] = air[i % air.length] * .71;
  for (let i = 0; i < 177; i++) {
    const at = Math.floor((i + Math.abs(air[i]) % 1) * (drops.length - 940) / 177);
    const force = .34 + 1.9 * Math.abs(air[i + 200]);
    const pitch = .29 + Math.abs(air[i + 400]) * .6;
    for (let j = 0; j < 930; j++) {
      const envelope = Math.min(1, j / 8) * (1 - j / 930) ** 5;
      drops[at + j] += force * envelope * (air[(i * 300 + j) % air.length] + .48 * Math.sin(j * (pitch + j * .00046)));
    }
  }
  return rain;
}
