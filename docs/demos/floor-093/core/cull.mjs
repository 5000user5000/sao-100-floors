// 只畫鏡頭裡的實例。一個網格裝了幾百棟房子、幾百棵樹時，three 只會整組判斷，背後的也照畫。
// 這裡每格挑出看得到的搬到前面，再設定要畫幾個；鏡頭沒動、看到的還是同一批，就什麼都不做。
// 只適用「每個實例只有位置（與顏色）」的網格；另外帶屬性的（花叢、蒸氣）不能用。
import * as THREE from 'three';

// 名稱 → 超過幾公尺就不畫。花燈遠了只看得到光暈，光暈是另外畫的
// 庭院沒有用：打鬥時鏡頭每格都在動，八百多個鍊環每格重挑重傳，量起來沒有比較快（2026-12-25）
const FAR = { houses: Infinity, 'flower-lamps': 75, trees: Infinity, chains: Infinity, sleepers: 90, 'slag-heaps': Infinity };

export function createCull(root) {
  const sets = [];
  root.traverse(o => {
    if (!o.isInstancedMesh || !(o.name in FAR) || o.count < 8) return;
    o.geometry.computeBoundingSphere();
    const ball = o.geometry.boundingSphere,
      n = o.count,
      from = o.instanceMatrix.array.slice(0, n * 16),
      tint = o.instanceColor?.array.slice(0, n * 3),
      at = new Float32Array(n * 4),
      m = new THREE.Matrix4(),
      p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      m.fromArray(from, i * 16);
      p.copy(ball.center).applyMatrix4(m);
      at.set([p.x, p.y, p.z, ball.radius * m.getMaxScaleOnAxis()], i * 4);
    }
    o.frustumCulled = false;
    sets.push({ o, n, from, tint, at, far: FAR[o.name], key: -1 });
  });
  const view = new THREE.Matrix4(),
    last = new THREE.Matrix4(),
    frustum = new THREE.Frustum(),
    planes = new Float32Array(24);
  let seen = false;
  return camera => {
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (seen && view.equals(last)) return;
    seen = true;
    last.copy(view);
    frustum.setFromProjectionMatrix(view);
    frustum.planes.forEach((q, i) => planes.set([q.normal.x, q.normal.y, q.normal.z, q.constant], i * 4));
    const { x: ex, y: ey, z: ez } = camera.position;
    for (const s of sets) {
      const { o, n, from, at, tint, far } = s,
        to = o.instanceMatrix.array,
        color = o.instanceColor?.array;
      let k = 0,
        key = 0;
      for (let i = 0; i < n; i++) {
        const j = i * 4,
          x = at[j],
          y = at[j + 1],
          z = at[j + 2],
          r = at[j + 3];
        if (far < Infinity && (x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2 > (far + r) ** 2) continue;
        let out = false;
        for (let q = 0; q < 24 && !out; q += 4) out = planes[q] * x + planes[q + 1] * y + planes[q + 2] * z + planes[q + 3] < -r;
        if (out) continue;
        // 先抄過去再比對：同一批的話，內容本來就一樣
        for (let e = 0, a = i * 16, b = k * 16; e < 16; e++) to[b + e] = from[a + e];
        if (tint) for (let e = 0; e < 3; e++) color[k * 3 + e] = tint[i * 3 + e];
        key = (key * 31 + i + 1) | 0;
        k++;
      }
      if (key === s.key && o.count === k) continue;
      s.key = key;
      o.count = k;
      o.visible = k > 0;
      for (const a of [o.instanceMatrix, tint && o.instanceColor]) {
        if (!a) continue;
        a.clearUpdateRanges();
        a.addUpdateRange(0, k * a.itemSize);
        a.needsUpdate = true;
      }
    }
  };
}
