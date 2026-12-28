// 野外的鐵箱：木身、鐵箍、半圓的蓋子。軸木林和鳴汽谷共用。
import { T } from './kit.js';

const { PI } = Math;
export function coffer() {
  const at = new T.Group(),
    lid = new T.Group(),
    iron = new T.MeshStandardMaterial({ color: 0x4a4d50, roughness: 0.48, metalness: 0.75 }),
    wood = new T.MeshStandardMaterial({ color: 0x5c4229, roughness: 0.85 }),
    brass = new T.MeshStandardMaterial({ color: 0xb88a42, roughness: 0.38, metalness: 0.8 }),
    block = (g, w, h, d, x, y, z, m) => {
      const b = new T.Mesh(new T.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      g.add(b);
    },
    dome = (r, l, m, x = 0) => {
      const d = new T.Mesh(new T.CylinderGeometry(r, r, l, 14, 1, false, 0, PI).rotateZ(PI / 2).scale(1, 0.72, 1), m);
      d.position.set(x, 0, 0.28);
      lid.add(d);
    };
  block(at, 0.92, 0.4, 0.56, 0, 0.23, 0, wood);
  for (const x of [-0.4, 0, 0.4]) block(at, 0.08, 0.43, 0.59, x, 0.235, 0, iron);
  for (const y of [0.05, 0.41]) block(at, 0.96, 0.06, 0.6, 0, y, 0, iron);
  lid.position.set(0, 0.44, -0.28);
  dome(0.28, 0.92, wood);
  for (const x of [-0.4, 0, 0.4]) dome(0.298, 0.08, iron, x);
  block(lid, 0.15, 0.16, 0.05, 0, -0.03, 0.57, brass);
  at.add(lid);
  at.scale.setScalar(1.25);
  return { at, lid };
}
