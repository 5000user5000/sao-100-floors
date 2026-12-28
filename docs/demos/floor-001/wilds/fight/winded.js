// 四足獸每種一組三口，順序同 sound/winded.mp3。第一口有鼻噴，後兩口交替。
// period：兩口之間的底速；length：錄下來的一口有多長。單位都是秒。
import { hash } from '../lib/math.js';

const lungs = {
  boar:      { slot: 0,  period: .48, length: .43 },
  wolf:      { slot: 3,  period: .39, length: .36 },
  'old-boar': { slot: 6,  period: .54, length: .49 },
  kobold:    { period: .52, length: .51 },
  wasp:      { period: .46, length: .51 },
  weed:      { period: .61, length: .51 },
  tusk:      { slot: 9,  period: .64, length: .54 },
};

export function winded(foe) {
  const { slot, period, length } = lungs[foe.kind] ?? lungs.boar;
  const salt = { kobold: 9, wasp: 12, weed: 15, tusk: 18 }[foe.kind] ?? slot;
  const seed = hash(Math.round((foe.body?.seed ?? foe.seed ?? 0) * 1e7), foe.index ?? 0, salt);
  const turn = foe.breathTurn = (foe.breathTurn ?? 0) + 1;
  const dice = i => hash(Math.floor(seed * 1e8), turn, i);
  const pace = period * (.88 + .24 * dice(0));
  const pitch = .96 + .045 * seed + .035 * dice(1);
  let next = .045 + .08 * dice(2), n = 0, last = 0;
  const other = Math.floor(2 * dice(3));
  return {
    // 每格走一次，卡格不補播。胸口先吸飽，再下沉，換氣時回升。
    update(dt, left = Infinity) {
      next -= dt;
      if (next <= 0 && left >= .095) {
        const hitch = dice(10 + n * 3) < .15 ? .046 : 0;
        last = pace * (.88 + .1 * Math.min(n, 3) + .08 * (dice(11 + n * 3) - .5)) + hitch;
        next += last;
        if (next <= 0) next = last;
        const take = n ? 1 + (n + other) % 2 : 0;
        const rate = pitch + .045 * (dice(12 + n * 3) - .5);
        this.note = { offset: slot === undefined ? null : .66 * (slot + take), rate, seconds: Math.min(length / rate, next, left), index: n++ };
        return true;
      }
      return false;
    },
    get lift() {
      if (!n) return Math.max(0, 1 - next / .12);
      return Math.cos(Math.PI * 2 * Math.max(0, next / last));
    },
  };
}
