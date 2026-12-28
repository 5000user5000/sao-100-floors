// 彈反的亮圈：十三劍與四招連擊的圈怎麼畫，以及鏡頭不管轉到哪裡，圈都留在畫面裡。
// 平常招式的圈由正式 Demo 的庭院畫，cue 就是那一個；這裡只接手連擊與十三劍。圈貼上的那一刻就是彈反。
//   cues.draw(b)：每格規則走完之後；cues.keep()：鏡頭定位之後；cues.reset()：重來一場
import * as THREE from 'three';
import { CFG } from './rules/config.mjs';
import { aheadArt } from './rules/combat.mjs';
import { ahead, heavy13 } from './rules/finale.mjs';
import { max, min, smooth } from '../core/math.mjs';

// 圈在到位前幾秒開始出現
const RING = 0.9,
  // 平常的顏色、重的一劍、最後一劍
  GOLD = '#ffdf9e',
  HEAVY = '#ff9f8c',
  LAST = '#ffffff';

// 連擊的亮圈是每一串的第一劍；編號加 20 才不會和十三劍的重劍搞混
const NEXT = { art: (b, n) => aheadArt(b, n).map(h => ({ ...h, n: h.last ? 13 : 21 })), finale: ahead };

export function createCues({ cue, add, camera, cap, sfx }) {
  // 快劍的圈一個套一個提前畫出來，最裡面、最亮的是下一個落下的；later 是接在後面那兩劍
  const later = cue
      ? [1, 2].map(() =>
          Object.assign(add(new THREE.Mesh(cue.geometry, cue.material.clone())), { renderOrder: 4, name: 'ring-later' }),
        )
      : [],
    spot = new THREE.Vector3();
  // was：上一格她在做什麼；shone：已經閃過光的那一劍
  let was = '',
    shone = -1;
  const paint = (m, n, left, dim) => {
    const u = m.material.uniforms;
    m.visible = true;
    m.quaternion.copy(camera.quaternion);
    u.uC.value.set(n === 13 ? LAST : heavy13(n) ? HEAVY : GOLD);
    u.uR.value = 0.26 + max(0, left) * 1.8;
    u.uHit.value = left <= 0 ? 1 : 0;
    u.uA.value = smooth((RING - left) / 0.12) * dim;
  };
  const plain = () => cue?.material.uniforms.uC.value.set(GOLD);
  return {
    draw(b) {
      for (const m of later) m.visible = false;
      const art = b.state === 'art',
        list = NEXT[b.state]?.(b, 1 + later.length) ?? [];
      if (cue && list.length && b.target === 'player') {
        list.forEach(({ n, left }, i) => {
          const to = left - CFG.guard.cue;
          if (to >= RING) return;
          // 終末飛到頭頂時鏡頭往上看，圈照樣套在她身上（arts-shot.mjs）
          if (!i) cap.bones[art && b.air > 1.5 ? 'Chest' : 'Head'].getWorldPosition(cue.position);
          paint(i ? later[i - 1] : cue, n, to, i ? 0.55 : 1);
          const id = art ? b.teleId + 0.5 : b.fin.id;
          if (!i && to <= 0 && shone !== id) {
            shone = id;
            sfx('glint', { gain: 0.7 });
          }
        });
        // 離開連擊與十三劍，亮圈換回平常的顏色
      } else if (was !== b.state) plain();
      was = b.state;
    },
    // 鏡頭還沒轉到她時，圈貼在離她最近的畫面邊緣：照樣看得出什麼時候縮到底、她在哪一邊
    keep() {
      if (!cue?.visible) return;
      const tall = camera.aspect < 1,
        half = Math.tan((camera.fov * Math.PI) / 360),
        side = (tall ? 0.74 : 0.84) * half * camera.aspect,
        high = 0.6 * half,
        low = (tall ? 0.42 : 0.6) * half;
      cue.quaternion.copy(camera.quaternion);
      spot.copy(cue.position).applyMatrix4(camera.matrixWorldInverse.copy(camera.matrixWorld).invert());
      // 換成離鏡頭 1 公尺的平面。在背後的話，左右取遠的那一邊
      const near = spot.z > -0.5,
        deep = max(near ? 6 : -spot.z, 4),
        x = near ? Math.sign(spot.x || 1) * side : spot.x / -spot.z,
        y = near ? 0 : spot.y / -spot.z,
        qx = max(-side, min(side, x)),
        qy = max(-low, min(high, y));
      if (near || qx !== x || qy !== y) cue.position.set(qx * deep, qy * deep, -deep).applyMatrix4(camera.matrixWorld);
      for (const m of later) m.position.copy(cue.position);
    },
    reset() {
      shone = -1;
      plain();
    },
    dispose() {
      for (const m of later) m.material.dispose();
    },
  };
}
