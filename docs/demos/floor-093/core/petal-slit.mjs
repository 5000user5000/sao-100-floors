// 花瓣讓開一道縫：第 6 具空甲（zones/avenue.mjs）與艾芮的三劍（quest/gate.mjs）共用。
// 縫通過「斬線」與「玩家的眼睛」，怎麼畫在正式 Demo 的 scene/petals.mjs；團長的落櫻斬在她自己的庭院裡，做法相同。
import { AMOUNT } from './petal-amount.mjs';
import { sin, cos, atan2, min, max, mix, ease } from './math.mjs';
const MANY = { low: 6000, mid: 8000, high: 10500 }; // 看得出縫的花瓣量

export function createSlit({ U, camera }) {
  let dense = 0;
  return {
    reset() {
      dense = 0;
    },
    // n：這裡本來要畫幾片。who：花瓣圍著誰；cut：{ ang, open, fade } 讓開的縫，沒有就是 null；many：要不要變密。回傳要畫幾片
    // more：比平常再多幾倍，教的時候要看得清楚
    step(dt, n, { who, cut, many, density, quick = 7, more = 1 }) {
      dense += ((many ? 1 : 0) - dense) * ease(many ? quick : 1.6, dt);
      if (who) {
        const a = atan2(camera.position.x - who.x, camera.position.z - who.z),
          rx = cos(a),
          rz = -sin(a);
        U.uB.value.set(who.x, 0, who.z);
        U.uYaw.value = a;
        if (cut) {
          U.uAng.value = cut.ang;
          U.uP.value.set(who.x, 1.35, who.z);
          U.uD.value.set(rx * cos(cut.ang), sin(cut.ang), rz * cos(cut.ang));
          U.uOpen.value = min(1, cut.open);
          U.uFade.value = cut.fade ?? 1;
        }
      }
      return mix(n, max(n, AMOUNT * more * (MANY[density] ?? MANY.mid)), dense);
    },
  };
}
