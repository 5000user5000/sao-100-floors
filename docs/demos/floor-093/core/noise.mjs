// 雜訊與世界座標貼圖：霜紋、岩紋、水光都從這裡拿。
// 以前每個像素現算（一次 n2 要四個 sin），一個畫面要算上千萬次；改成查一張 256×256 的小圖，畫面一樣，手機省最多。
import * as THREE from 'three';

const CELLS = 64, // 圖上有幾格亂數，超過就重複
  PER = 4; // 每格幾個像素

let map = null;
function draw() {
  let seed = 93017;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    v = Float32Array.from({ length: CELLS * CELLS }, rnd),
    at = (x, y) => v[(y % CELLS) * CELLS + (x % CELLS)],
    N = CELLS * PER,
    d = new Uint16Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const px = (x + 0.5) / PER,
        py = (y + 0.5) / PER,
        i = Math.floor(px),
        j = Math.floor(py),
        s = px - i,
        t = py - j,
        a = s * s * (3 - 2 * s),
        b = t * t * (3 - 2 * t),
        low = at(i, j) + (at(i + 1, j) - at(i, j)) * a,
        high = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * a;
      d[y * N + x] = THREE.DataUtils.toHalfFloat(low + (high - low) * b);
    }
  const t = new THREE.DataTexture(d, N, N, THREE.RedFormat, THREE.HalfFloatType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
// 用到 n2 的材質，uniforms 都要帶 uN2
export const uN2 = {
  get value() {
    return (map ??= draw());
  },
};
export const N2 =
  'uniform sampler2D uN2; float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n2(vec2 p){ return textureLod(uN2, p * .015625, 0.).r; }';
export const NOISE = 'uniform float uT; varying vec3 vW; ' + N2;

// 依世界座標貼圖：看這個面朝哪邊，就從那個方向貼。岩石、城牆、實例化的東西都不用自己排 UV。
// p：世界座標 ÷ 一張圖幾公尺；n：世界座標的法線。交界處的模糊程度自己算，不然會有一條線。
export const SKIN = `uniform sampler2D uSkin; vec3 skin(vec3 p, vec3 n){ vec3 a = abs(n), dx = dFdx(p), dy = dFdy(p); if (a.y > max(a.x, a.z)) return textureGrad(uSkin, p.xz, dx.xz, dy.xz).rgb; if (a.x > a.z) return textureGrad(uSkin, p.zy, dx.zy, dy.zy).rgb; return textureGrad(uSkin, p.xy, dx.xy, dy.xy).rgb; }
  vec3 dent(vec3 n, float h, float k){ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1); return normalize(abs(det) * n - k * sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); } `;
