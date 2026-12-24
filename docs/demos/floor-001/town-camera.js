// 城鎮的鏡頭：不穿牆，窄巷裡從上方看下來，主角一直在畫面裡。
// 防穿牆由共用模組 S21 負責，這裡只決定擋鏡頭的形狀和要抬高多少。不匯入 three.js，node 可直接測試。
import { clearDistance, createFollowCamera } from '../../shared/camera/follow-camera.js';

const HEIGHT = 1.9;
const CLOSE = 0.9;       // 背靠著牆時越過肩膀往前看，比突然從頭頂看下來自然
const NEED = 2.4;        // 非得抬高不可時，至少要這麼遠
const STEEPEST = 1.5;    // 房子之間只容一人的窄縫裡，橫著看時幾乎從正上方看下來
const UPWARD = 9;        // 往上試幾次
const LEVEL = 0.05;
const LEAD = 3.5;

// 只擋鏡頭、不擋人的部分，數字量自模型：南門樓通道的頂，黑鐵宮大殿的牆、正面、敞開的門扇和石碑。
const both = (x0, x1, z0, z1, top) => [{ min: [x0, -1, z0], max: [x1, top, z1] }, { min: [-x1, -1, z0], max: [-x0, top, z1] }];
export const HALLS = [
  { min: [-2.2, 4.2, 22.7], max: [2.2, 14, 27.9] },
  ...both(17.8, 22, -76, -32, 23),
  ...both(4.9, 20, -34.2, -31.4, 23),
  ...both(6.2, 20, -31.4, -29.9, 15),
  ...both(4.6, 5.7, -37.9, -33, 11.5),
  { min: [-22, -1, -80], max: [22, 23, -71.5] },
  { min: [-11.5, -1, -71.5], max: [11.5, 11.5, -66.2] },
];
const ease = (rate, dt) => -Math.expm1(-rate * dt);

// 碰撞資料有 top（高度，公尺）的才會擋鏡頭。樹和小東西沒有 top：從旁邊經過時鏡頭不該彈一下。
export function blockersFrom(colliders, extra = []) {
  const boxes = [...extra], capsules = [];
  for (const c of colliders) {
    if (!c.top) continue;
    const hx = c.halfX ?? c.spanX, hz = c.halfZ ?? c.spanZ;   // span：人碰到的是圓，擋鏡頭的是方的
    if (hx !== undefined) boxes.push({ min: [c.x - hx, -1, c.z - hz], max: [c.x + hx, c.top, c.z + hz] });
    for (const { from, out, side } of c.eaves ?? []) boxes.push({ min: [c.x - hx - out, from, c.z - hz - side], max: [c.x + hx + out, c.top, c.z + hz + side] });
    for (const { x, z } of c.lamps ?? []) boxes.push({ min: [x - 0.2, 1.95, z - 0.2], max: [x + 0.2, 2.6, z + 0.2] });
    if (hx === undefined) {
      const radius = c.view ?? c.r;   // view：看得穿的外圈不算，例如噴泉的水池
      capsules.push({ a: [c.x, 0, c.z], b: [c.x, Math.max(0.1, c.top - radius), c.z], radius });
    }
  }
  return { boxes, capsules };
}

export function createTownCamera(floorUnder = () => -Infinity) {
  const arm = createFollowCamera({ height: HEIGHT, follow: 12, easeOut: 5, minDistance: 0.4, wallGap: 0.15, probeRadius: 0.1 });
  const seen = { yaw: 0, pitch: 0, lift: 0, reach: 0 };
  let fresh = true;
  const dirAt = (yaw, pitch) => ({ x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) });
  // 夠遠就用玩家自己的角度。擋住時先試著放平（雨棚下），再一點一點往上找，都不行就選最遠的。
  function liftFor(pivot, yaw, pitch, distance) {
    const room = Math.max(0, STEEPEST - pitch), level = LEVEL - pitch;
    const tries = [0, ...level < -0.05 ? [level] : [], ...Array.from({ length: UPWARD }, (_, i) => room * (i + 1) / UPWARD)];
    let best = 0, far = -1;
    for (const lift of tries) {
      const need = Math.min(lift > 0.5 ? NEED : CLOSE, distance);
      const free = clearDistance(pivot, dirAt(yaw, pitch + lift), distance, arm.options);
      // 已經抬高時，要多出一截空間才放下來，免得在門檻上來回跳。
      if (free >= need + (lift < seen.lift - 0.02 ? 0.3 : 0)) return { lift, free };
      if (free > far + 0.05) { far = free; best = lift; }
    }
    return { lift: best, free: far };
  }
  return {
    state: arm.state,
    setBlockers({ boxes, capsules }) { arm.setOptions({ boxes, capsules }); },
    reset() { fresh = true; arm.reset(); },
    update(hero, yaw, pitch, distance, dt) {
      if (fresh) { Object.assign(seen, { yaw, pitch, lift: 0, reach: distance }); arm.state.pivot = null; arm.state.arm = distance; }
      const turn = ease(20, dt);
      seen.yaw += (yaw - seen.yaw) * turn;
      seen.pitch += (pitch - seen.pitch) * turn;
      // 往上看時鏡頭會變低，不可以低過地面。
      const back = dirAt(seen.yaw, seen.pitch), top = hero.y + HEIGHT;
      const low = floorUnder(hero.x + back.x * distance, hero.z + back.z * distance);
      const tilt = Math.max(seen.pitch, Math.asin(Math.max(-1, Math.min(1, (low - top) / distance))));
      // 鏡頭跟著的點比主角慢一點。進巷子前就先抬高，等那個點也出了巷子才放下。
      const here = arm.state.pivot ?? { x: hero.x, y: top, z: hero.z };
      const ahead = { x: here.x + (hero.x - here.x) * LEAD, y: top, z: here.z + (hero.z - here.z) * LEAD };
      const now = liftFor(here, seen.yaw, tilt, distance), soon = liftFor(ahead, seen.yaw, tilt, distance);
      const { lift: want, free } = Math.abs(soon.lift) > Math.abs(now.lift) ? soon : now;
      seen.lift = fresh ? want : seen.lift + (want - seen.lift) * ease(Math.abs(want) > Math.abs(seen.lift) ? 10 : 5, dt);
      // 抬高的同時先縮短，牆靠過來時才不會一下子掉到主角頭上。
      const reach = want ? Math.min(distance, free) : distance;
      seen.reach = fresh ? reach : seen.reach + (reach - seen.reach) * ease(reach < seen.reach ? 10 : 5, dt);
      arm.setOptions({ distance: seen.reach });
      fresh = false;
      return arm.update(hero, seen.yaw, tilt + seen.lift, dt);
    },
  };
}
