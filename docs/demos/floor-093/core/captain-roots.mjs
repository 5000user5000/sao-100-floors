// 團長背後拖著的三條主根。形狀和正式 Demo 的 models/captain.mjs（buildRoots）一樣，只是換一個算法：
// 原本每一圈都重新建立函式與陣列，每格產生 70 KB 垃圾，佔整個庭院的兩成，瀏覽器要常常停下來清（2026-12-25）。
// 這裡把不隨時間變的先算好，其餘都寫進同一塊記憶體。
import { Vector3 } from 'three';
import { cos, exp, floor, max, min, mix, PI, sin, smooth } from './math.mjs';

const RINGS = 22, // 一條分幾段
  AROUND = 8, // 一圈幾個點
  SIDE = [0.1, -0.55, 0.6], // 拖在地上的那一端：往旁邊、往後幾公尺
  LEN = [1.7, 1.5, 1.35],
  RAD = [0.055, 0.036, 0.034];

// Catmull-Rom 曲線在 t 的位置，四個控制點各佔多少
const share = t => {
  const a = t * t,
    b = a * t;
  return [0.5 * (2 * a - t - b), 0.5 * (2 - 5 * a + 3 * b), 0.5 * (t + 4 * a - 3 * b), 0.5 * (b - a)];
};
// 每一圈固定的部分：用哪四個控制點、各佔多少（位置四個、方向四個）
const FROM = [],
  AT = [],
  WAY = [];
for (let j = 0; j <= RINGS; j++) {
  const x = (j / RINGS) * 4,
    i = min(3, floor(x)),
    u = x - i,
    [near, far] = [share(max(0, u - 0.05)), share(min(1, u + 0.05))];
  FROM.push([i - 1, i, i + 1, i + 2].map(k => min(4, max(0, k)) * 3));
  AT.push(share(u));
  WAY.push(far.map((w, k) => w - near[k]));
}
// 每一點固定的部分：在圈上的方向、離中心多遠
const COS = [],
  SIN = [],
  FAT = RAD.map(() => new Float64Array((RINGS + 1) * AROUND));
for (let h = 0; h < AROUND; h++) {
  const a = (h / (AROUND - 1)) * PI * 2;
  COS.push(cos(a));
  SIN.push(sin(a));
  RAD.forEach((r, n) => {
    for (let j = 0; j <= RINGS; j++) {
      const v = j / RINGS;
      FAT[n][j * AROUND + h] =
        r * (1 + 0.12 * sin(v * 19 + n * 3) + 0.5 * smooth((v - 0.75) * 4)) * (1 + 0.16 * sin(a * 3 + v * 9));
    }
  });
}

// roots：buildCaptain() 做好的主根。換掉它的 update 與 reset，其他不動
export function swiftRoots(roots) {
  const { mesh } = roots,
    { position: P, normal: W } = mesh.geometry.attributes,
    pos = P.array,
    nor = W.array,
    ends = RAD.map(() => new Vector3()),
    pts = new Float64Array(15),
    want = new Vector3(),
    gap = new Vector3();
  let fresh = true;
  const put = (k, x, y, z) => {
    pts[k * 3] = x;
    pts[k * 3 + 1] = y;
    pts[k * 3 + 2] = z;
  };
  roots.reset = () => {
    fresh = true;
  };
  // slots：三條根接在背甲的哪裡（世界座標）；count：現在還連著幾條
  roots.update = (slots, root, count, dt, t) => {
    mesh.geometry.setDrawRange(0, count * RINGS * (AROUND - 1) * 6);
    mesh.visible = count > 0;
    if (!count) return;
    const f = root.rotation.y,
      ground = root.position.y,
      bx = -sin(f),
      bz = -cos(f);
    for (let r = 0; r < count; r++) {
      const s = slots[r],
        a = ends[r],
        off = 0.2 + 0.05 * r;
      want.set(root.position.x + bx * LEN[r] + cos(f) * SIDE[r], 0, root.position.z + bz * LEN[r] - sin(f) * SIDE[r]);
      // 拖在地上的那一端慢半拍才跟上，最多落後 0.35 公尺
      if (fresh) a.copy(want);
      else {
        const d = gap.subVectors(a, want).length();
        if (d > 0.35) a.copy(want).addScaledVector(gap, 0.35 / d);
        a.lerp(want, 1 - exp(-dt * 1.2));
      }
      put(0, s.x, s.y, s.z);
      put(1, s.x + bx * off, s.y + 0.02 - 0.03 * r, s.z + bz * off);
      put(2, s.x + (a.x - s.x) * 0.45 + bx * 0.06, mix(s.y, ground, 0.62), s.z + (a.z - s.z) * 0.45 + bz * 0.06);
      put(3, s.x + (a.x - s.x) * 0.78, ground + 0.1 + 0.015 * sin(t * 0.9 + r), s.z + (a.z - s.z) * 0.78);
      put(4, a.x, ground - 0.12, a.z);
      for (let j = 0; j <= RINGS; j++) {
        const [i0, i1, i2, i3] = FROM[j],
          [a0, a1, a2, a3] = AT[j],
          [w0, w1, w2, w3] = WAY[j],
          x = pts[i0] * a0 + pts[i1] * a1 + pts[i2] * a2 + pts[i3] * a3,
          y = pts[i0 + 1] * a0 + pts[i1 + 1] * a1 + pts[i2 + 1] * a2 + pts[i3 + 1] * a3,
          z = pts[i0 + 2] * a0 + pts[i1 + 2] * a1 + pts[i2 + 2] * a2 + pts[i3 + 2] * a3;
        // 根往哪裡長（t），以及和它垂直的兩個方向（n、b）
        let tx = pts[i0] * w0 + pts[i1] * w1 + pts[i2] * w2 + pts[i3] * w3,
          ty = pts[i0 + 1] * w0 + pts[i1 + 1] * w1 + pts[i2 + 1] * w2 + pts[i3 + 1] * w3,
          tz = pts[i0 + 2] * w0 + pts[i1 + 2] * w1 + pts[i2 + 2] * w2 + pts[i3 + 2] * w3;
        const long = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
        tx /= long;
        ty /= long;
        tz /= long;
        const flat = Math.sqrt(tx * tx + tz * tz) || 1,
          nx = tz / flat,
          nz = -tx / flat,
          b0 = ty * nz,
          b1 = tz * nx - tx * nz,
          b2 = -ty * nx;
        for (let h = 0; h < AROUND; h++) {
          const o = ((r * (RINGS + 1) + j) * AROUND + h) * 3,
            fat = FAT[r][j * AROUND + h],
            u = nx * COS[h] + b0 * SIN[h],
            v = b1 * SIN[h],
            w = nz * COS[h] + b2 * SIN[h];
          nor[o] = u;
          nor[o + 1] = v;
          nor[o + 2] = w;
          pos[o] = x + u * fat;
          pos[o + 1] = y + v * fat;
          pos[o + 2] = z + w * fat;
        }
      }
    }
    fresh = false;
    P.needsUpdate = W.needsUpdate = true;
  };
  return roots;
}
