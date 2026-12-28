// 遠處的草地格子可能比整個台頂還大。用與腳底同一份地高留住岩層的輪廓。
import * as THREE from 'three';
import { hash, smoothstep } from '../../lib/math.js';
import { groundHeight } from '../../terrain/land.js';

// 四公尺一塊的細砂與碎石：烘在一張可縮小的紋理裡，不另畫石頭或改地高。
function gravel() {
  const n = 256;
  const pixels = new Uint8Array(n * n * 4);
  const paint = (x, y, value) => {
    const k = ((y & 255) * n + (x & 255)) * 4;
    pixels[k] = pixels[k + 1] = pixels[k + 2] = value;
    pixels[k + 3] = 255;
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) paint(x, y, 134 + hash(x, y, 42) * 109);
  }
  for (let i = 0; i < 770; i++) {
    const x = Math.floor(n * hash(i, 43)), y = Math.floor(n * hash(i, 44));
    const r = 1 + 4 * hash(i, 45) ** 4, tilt = hash(i, 46) - .5;
    const stone = 105 + hash(i, 47) * 112;
    for (let v = -4; v <= 4; v++) {
      for (let u = -5; u <= 5; u++) {
        if ((u + tilt * v) ** 2 + 2 * v * v > r * r) continue;
        paint(x + u, y + v, stone - 36 * v / r);
      }
    }
  }
  const map = new THREE.DataTexture(pixels, n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function createShelf(scene, home) {
  const points = [], colors = [], uv = [], faces = [];
  const step = 2, half = 9, row = 2 * half + 1;
  const cx = Math.round(home.x / step) * step, cy = Math.round(home.y / step) * step;
  for (let j = -half; j <= half; j++) {
    for (let i = -half; i <= half; i++) {
      const x = cx + i * step, y = cy + j * step;
      const r = Math.hypot(x - home.x, y - home.y);
      const grain = hash(i, j, 41);
      const edge = smoothstep(10 + grain * 3, 16, r);
      points.push(x, groundHeight(x, y) + .035 - edge * 5, -y);
      uv.push(i * step / 4, j * step / 4);
      const tone = (.98 + grain * .32) * (1 - .4 * edge);
      colors.push(.36 * tone, .29 * tone, .20 * tone);
      if (i === -half || j === -half) continue;
      const k = points.length / 3 - 1;
      faces.push(k - row - 1, k - row, k, k - row - 1, k, k - 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, map: gravel() }));
  mesh.name = 'tusk-shelf';
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
