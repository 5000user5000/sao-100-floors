// 出手的那一格，弧光照兵器尖端實際走的路畫（和主角同一套）；突刺畫一道短的刺光。空甲、花影與艾芮的木劍共用。
import * as THREE from 'three';
import { arcOf } from './strike-fx.mjs';

export function createSweep(arc) {
  const armed = new Set(),
    path = new Map(),
    tip = new THREE.Vector3();
  return {
    // 這個人出手了，下一次 step 畫出弧光
    arm: body => armed.add(body),
    // 每一格呼叫。e：{ f } 面向；long：握把到尖端多長
    step(body, e, long, { stab = false, half = 1.35, color = '#ff9c86', power = 0.85, ink = 0.35 } = {}) {
      const g = body.sword.group;
      g.updateWorldMatrix(true, false);
      tip.set(0, long, 0).applyMatrix4(g.matrixWorld);
      if (!path.has(body)) path.set(body, { end: tip.clone(), way: new THREE.Vector3() });
      // 打中時遊戲會頓一下，那一格刀沒有動：揮的方向用上一次真的有在動的
      const { end, way } = path.get(body);
      if (tip.distanceTo(end) > 0.08) way.copy(tip).sub(end);
      end.copy(tip);
      if (!armed.delete(body)) return;
      const at = { x: body.root.position.x, z: body.root.position.z, f: e.f },
        look = { color, ink, power };
      if (stab) arc.strikes.lance({ ...at, y: tip.y, reach: Math.hypot(tip.x - at.x, tip.z - at.z) + 0.25, width: 0.3, ...look });
      else if (way.lengthSq() > 0) arc.strikes.slash({ ...arcOf(at, tip, way), half, inner: 0.5, ...look });
    },
  };
}
