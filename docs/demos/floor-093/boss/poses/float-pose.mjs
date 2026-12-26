// 被櫻滅打離地面的玩家：身體往後仰，手腳鬆開，隨著每一劍晃一下
import { pose } from '../../core/poses.mjs';
import { cos, min, sin } from '../../core/math.mjs';

export const floatPose = (p, t) => {
  const k = min(1, (p.air ?? 0) / 1.2),
    s = sin(t * 5);
  return pose({
    hy: 0, lean: -0.42 * k, side: 0.1 * s, twist: 0.2 * cos(t * 3.3), nod: -0.3 * k, rx: -0.5, ry: 1.2 + 0.05 * s, rz: 0.12,
    dx: -0.6, dy: -0.4, dz: 0.5, lx: 0.5, ly: 1.24 - 0.05 * s, lz: 0.1, lfx: 0.14, lfy: 0.2, lfz: 0.24 + 0.06 * s, rfx: -0.14,
    rfy: 0.12, rfz: -0.1 - 0.06 * s, air: 1, open: 0,
  });
};
