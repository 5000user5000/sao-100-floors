// HP 歸零：碎成發光的多邊形碎片，沒有流血（世界觀規定）。哪一張地圖會死人，就由哪一張接上；櫻並木道的空甲與花影不取人性命，所以沒有
import * as THREE from 'three';
import { sin, cos, max, PI, smooth, hash } from './math.mjs';
const COUNT = 120,
  LAST = 1.9; // 幾秒散完

export function createShatter(parent) {
  const mesh = new THREE.InstancedMesh(
      new THREE.TetrahedronGeometry(0.062),
      new THREE.MeshBasicMaterial({ color: '#2f9fd6', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
      COUNT,
    ),
    one = new THREE.Object3D(),
    bits = Array.from({ length: COUNT }, (_, i) => {
      const h = k => hash(i, k);
      return {
        x: (h(1) - 0.5) * 0.55, y: 0.15 + h(2) * 1.6, z: (h(3) - 0.5) * 0.4, a: h(4) * PI * 2, v: 0.4 + h(5) * 1.5,
        up: 0.5 + h(6) * 1.5, s: 0.5 + h(7) * 1.3, r: h(8) * 6,
      };
    });
  let at = null;
  mesh.name = 'shards';
  mesh.frustumCulled = mesh.visible = false;
  parent.add(mesh);
  const clear = () => {
    at = null;
    mesh.visible = false;
  };
  return {
    clear,
    burst(x, y, z) {
      at = { t: 0, x, y, z };
    },
    update(dt, calm) {
      if (!at) return;
      const k = (at.t += dt),
        w = max(0, k - 0.12);
      if (k > LAST) return clear();
      mesh.visible = true;
      mesh.material.opacity = (calm ? 0.5 : 0.8) * smooth(k / 0.12) * (1 - smooth((k - 0.9) / 1));
      bits.forEach((s, i) => {
        one.position.set(at.x + s.x + sin(s.a) * s.v * w, at.y + s.y + s.up * w * 0.8, at.z + s.z + cos(s.a) * s.v * w);
        one.rotation.set(s.r + k * 3, s.r * 2 + k * 2, 0);
        one.scale.setScalar(s.s * (1 - 0.5 * smooth(k / LAST)));
        one.updateMatrix();
        mesh.setMatrixAt(i, one.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
