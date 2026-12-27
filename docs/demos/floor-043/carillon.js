// 五枚刻紋到齊的那一刻：金、水、木、火、土依序響一聲，每響一聲對應的刻紋閃一下，然後塔門慢慢打開。
// 早市的笛子只吹得到第四聲，所以第五聲故意等久一點。
const { min, max } = Math;
// 音高：D4、E4、A4、F♯4、D5。
export const bells = [
  { id: 'metal', at: 0, hz: 293.66 },
  { id: 'water', at: 1.7, hz: 329.63 },
  { id: 'wood', at: 3.4, hz: 440 },
  { id: 'fire', at: 5.1, hz: 369.99 },
  { id: 'earth', at: 8.1, hz: 587.33 },
];
const DOOR = { at: 9.6, sec: 7.5 },
  smooth = (v) => ((v = min(1, max(0, v))), v * v * (3 - 2 * v));
// t 秒時門開了多少。
export const doorAt = (t) => smooth((t - DOOR.at) / DOOR.sec);
// host：strike(i) 刻紋閃一下、bell(hz) 出聲、unbar(k) 門開多少、creak() 門動起來、done()。
export function createCarillon(host) {
  let t = null,
    rung = 0,
    creaked = false,
    held = false;
  return {
    // 還沒響完以前，門先關著。
    get pending() {
      return held || t !== null;
    },
    hold() {
      held = true;
    },
    // wait 秒後開始，等結算的畫面收起來。
    play(wait = 0) {
      held = false;
      if (t === null) ((t = -wait), (rung = 0), (creaked = false));
    },
    update(dt) {
      if (t === null) return false;
      t += dt;
      while (rung < bells.length && t >= bells[rung].at) (host.strike(rung), host.bell(bells[rung].hz), rung++);
      if (t < 0) return false;
      if (t >= DOOR.at && !creaked) ((creaked = true), host.creak());
      host.unbar(doorAt(t));
      if (t > DOOR.at + DOOR.sec) ((t = null), host.done());
      return true;
    },
    // 中途離開步行模式，直接擺成開好的樣子。
    finish() {
      if (t === null && !held) return;
      t = null;
      held = false;
      host.unbar(1);
    },
  };
}
