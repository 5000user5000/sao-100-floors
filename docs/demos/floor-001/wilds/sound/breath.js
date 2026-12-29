// 每次聲門閉合都可能早晚一點、漏掉一點氣。以 100 Hz 為基準，
// 兩秒的氣柱共用，每聲從不同位置起，嘴形仍由 playVoice 濾波。
const coarseColumns = new WeakMap();
const nasalColumns = new WeakMap();
export function throat(audio, coarse) {
  const columns = coarse ? coarseColumns : nasalColumns;
  if (!columns.has(audio)) {
    const buffer = audio.createBuffer(1, 48000, 24000);
    const data = buffer.getChannelData(0);
    let i = 0;
    while (i < data.length) {
      const period = Math.round(240 + (Math.random() - .5) * (coarse ? 72 : 26));
      const force = .35 + Math.random() * .65;
      for (let j = 0; j < period && i < data.length; j++) {
        const open = Math.min(1, j / ((coarse ? .6 : .38) * period));
        data[i++] = force * (6 * open * open * (1 - open) - (coarse ? .3 : .19) + (coarse ? .34 : .22) * (Math.random() - .5));
      }
    }
    columns.set(audio, buffer);
  }
  const source = audio.createBufferSource();
  source.buffer = columns.get(audio);
  source.loop = true;
  return source;
}

const vary = () => .93 + Math.random() * .14;

export const CALLS = {
  grunt({ voice, noise }) {
    const gap = .28 * vary();
    noise({ pitch: 870 * vary(), endPitch: 580, seconds: .18, volume: .16, sharpness: .64 });
    voice({ after: .034, pitches: [86, 129, 118 * vary(), 91, 74], seconds: .185, volume: 1, mouth: 420, throat: true });
    voice({ after: gap, pitches: [110 * vary(), 138, 112], seconds: .115, volume: .95, mouth: 510, throat: true });
  },
  squeal({ voice, noise }) {
    const peak = 1120 * vary();
    const split = .14 + Math.random() * .085;
    voice({ pitches: [455, 760 * vary(), peak, peak * .96, peak, 811, 860 * vary(), 535], seconds: .34, volume: .31, mouth: 1830, throat: true,
      pressure: [[.045, .8], [.08, 1], [split - .025, .68], [split, .12], [split + .015, .89], [.34, 0]] });
    noise({ after: split, pitch: 2070 * vary(), endPitch: 410, seconds: .25, volume: .31, sharpness: 1.2 });
  },
  growl({ voice, noise }) {
    const pitches = [72, 102, 137, 178, 204, 140, 167, 204, 220, 258, 282, 295].map(f => f * vary());
    const pressure = [[.1, .64], [.32, .97], [.39, .59], [.5, 1], [.71, .04], [.79, .02],
      [.91, .88], [1.02, .6], [1.12, 1], [1.28, .64], [1.4, .78], [1.7, 0]];
    voice({ pitches, seconds: 1.7, volume: 1.18, mouth: 710, pressure, throat: 'coarse' });
    noise({ pitch: 540, endPitch: 2180, seconds: 1.7, volume: .32, sharpness: 1.1, pressure });
  },
};
