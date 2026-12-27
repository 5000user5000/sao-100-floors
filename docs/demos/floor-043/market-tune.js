// 早市的笛聲。塔頂的頭目還在時只吹前四聲，留一拍空白。打完守層戰以後才吹完整五聲。
import { bells } from './carillon.js';
import { spots } from './story.js';

const { hypot, max } = Math;
const TEMPO = 0.62,
  FAR = 46;
export const phrase = (whole) => bells.slice(0, whole ? 5 : 4).map((o, i) => ({ hz: o.hz, at: i * TEMPO, len: i === (whole ? 4 : 3) ? 1.3 : 0.55 }));
// host：flute(hz, len, gain)、whole()、quiet()。
export function createMarket(host) {
  const stall = spots.get('hazel');
  let wait = 3,
    t = 0,
    notes = [];
  return {
    update(dt, at) {
      const near = max(0, 1 - hypot(stall.x - at.x, stall.z - at.z) / FAR);
      if (!near || at.y > 20 || host.quiet()) return void ((notes = []), (wait = max(wait, 2)));
      if (!notes.length) {
        if ((wait -= dt) > 0) return;
        notes = phrase(host.whole());
        t = 0;
        wait = 16;
      }
      t += dt;
      while (notes.length && t >= notes[0].at) {
        const { hz, len } = notes.shift();
        host.flute(hz, len, 0.15 + 0.6 * near ** 2);
      }
    },
  };
}
