// Selftest cases for camera3d.js. selftest.js calls selftestCamera(ok) once.
import {viewAngles, leanAt, LEAN_OUT} from './camera3d.js';

export function selftestCamera(ok){
  ok("[相機] 默認俯角不變", Math.abs(viewAngles(0).view - 0.2) < 1e-9 && viewAngles(0).arm === 0.2);
  ok("[相機] 抬頭到頂能看見 34° 仰角的柱頂", viewAngles(1.15).view < -0.6);
  ok("[相機] 抬頭時臂角不低於水平", viewAngles(1.15).arm === 0.02);
  ok("[相機] 低頭時臂角仍夾在 1.1", viewAngles(-0.9).arm === 1.1);
  // 趴欄杆：低頭時眼睛滑到自己頭上、再探出崖唇。只有場景把 brink 拉起來的地方才有，別處一律 0。
  ok("[相機] 平視和抬頭不探頭，街上（brink=0）怎麼低頭都不探頭",
    leanAt(0, 1) === 0 && leanAt(1.15, 1) === 0 && leanAt(-0.9, 0) === 0 && leanAt(-0.9, 0.5) === 0.5);
  ok("[相機] 愈低頭探愈出去，低到底整個探出去，中間不跳",
    leanAt(-0.9, 1) === 1 && (() => { let prev = 0;
      for (let k = 0; k <= 100; k++){ const v = leanAt(1.15 - k / 100 * 2.05, 1);
        if (v < prev - 1e-9 || v - prev > 0.08) return false; prev = v; } return true; })());
  ok("[相機] 探出去的 3.2 m 跨得過崖唇：站得最近時人離唇 1.8 m", LEAN_OUT > 1.8 + 1);
}
