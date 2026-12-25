// 城裡的鋼製小物：鍛造區的家當、跨街的桁架與暖管。k 是城牆那一組 kit()，全部併進同一個網格。
import * as THREE from 'three';
import { at } from '../core/build.mjs';
import { sin, cos, PI, hypot, atan2 } from '../core/math.mjs';
import { GEAR } from './castle-map.mjs';

// 鍛造區的家當。全部併進城牆那個網格，不多一次繪製
export function gearUp(k) {
  const ring = (r, thick, x, y, z, ry = 0, rx = PI / 2) =>
    k.list.push({ g: new THREE.TorusGeometry(r, thick, 6, 14).rotateX(rx), m: at(x, y, z, 0, ry) });
  const MAKE = {
    // 淬火槽：厚鋼板的長槽，架在兩隻腳上
    trough(x, z, f) {
      const [c, s] = [cos(f), sin(f)],
        put = (w, h, d, X, y, Z) => k.box(w, h, d, x + X * c + Z * s, y, z - X * s + Z * c, f);
      for (const e of [-1, 1]) {
        put(0.18, 0.3, 0.8, e * 0.75, 0, 0);
        put(2, 0.5, 0.08, 0, 0.3, e * 0.4);
        put(0.08, 0.5, 0.8, e * 0.98, 0.3, 0);
      }
      put(1.9, 0.38, 0.74, 0, 0.3, 0);
    },
    // 鋼錠：一層直、一層橫
    ingots(x, z, f) {
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4 - (j > 2 ? 2 : 0); i++) {
          const q = (i - 1.5) * 0.3,
            a = f + (j % 2 ? PI / 2 : 0);
          k.box(0.22, 0.17, 1.15, x + q * cos(a), j * 0.18, z - q * sin(a), a);
        }
    },
    // 煤箱：三面擋板，煤堆在中間
    coal(x, z, f) {
      k.box(2.3, 0.85, 0.1, x + sin(f) * -0.85, 0, z - cos(f) * 0.85, f);
      for (const e of [-1, 1]) k.box(0.1, 0.7, 1.7, x + e * 1.1 * cos(f), 0, z - e * 1.1 * sin(f), f);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          r = 0.16 + (i % 5) * 0.19;
        k.list.push({
          g: new THREE.DodecahedronGeometry(0.2 + (i % 3) * 0.06, 0),
          m: at(x + cos(a) * r, 0.42 - r * 0.32 + (i % 2) * 0.1, z + sin(a) * r * 0.8, i, i * 2, i * 3),
        });
      }
    },
    // 工具架：兩根柱、一根橫桿，掛著鎚子與鉗子
    rack(x, z) {
      for (const e of [-1, 1]) k.box(0.12, 1.9, 0.12, x + e * 1.05, 0, z);
      k.box(2.3, 0.1, 0.14, x, 1.72, z);
      k.box(2.3, 0.08, 0.3, x, 0.42, z);
      for (let i = 0; i < 6; i++) {
        const X = x - 0.85 + i * 0.34,
          long = 0.62 + (i % 3) * 0.12;
        k.box(0.04, long, 0.04, X, 1.66 - long, z + 0.1);
        if (i % 2) k.box(0.24, 0.12, 0.12, X, 1.62 - long, z + 0.1);
        else for (const e of [-1, 1]) k.box(0.03, 0.26, 0.03, X + e * 0.05, 1.46 - long, z + 0.1, 0, e * 0.2);
      }
    },
    // 盤起來的鎖鏈與鋼索
    coil(x, z, i) {
      for (let j = 0; j < 4; j++) ring(0.46 - (j % 2) * 0.04, 0.085, x, 0.09 + j * 0.16, z, i + j);
    },
    // 風箱：木板夾著皮，管口朝高爐
    bellows(x, z, f) {
      for (let j = 0; j < 4; j++) k.box(1.5 - j * 0.12, 0.09, 1 - j * 0.1, x, 0.35 + j * 0.2, z, f, (j - 1.5) * 0.07);
      k.box(1.3, 0.6, 0.72, x, 0.38, z, f);
      k.box(0.7, 0.35, 0.5, x, 0, z, f);
      k.tube(0.13, 0.07, 1, x - cos(f) * 1.05, 0.35, z + sin(f) * 1.05, 7);
    },
    barrel(x, z) {
      k.tube(0.34, 0.34, 0.95, x, 0, z, 10);
      for (const y of [0.16, 0.74]) ring(0.36, 0.03, x, y, z);
    },
  };
  for (const [what, x, z, f] of GEAR) MAKE[what](x, z, f);
}
// 跨街的桁架：上下兩根弦、斜撐，暖管靠在旁邊，接頭處加套環
export function span(k, x, z, axis, y) {
  const half = 7,
    ry = axis === 'x' ? 0 : PI / 2,
    bar = (w, h, d, along, up, off = 0, rz = 0) =>
      k.list.push({
        g: new THREE.BoxGeometry(w, h, d),
        m: at(axis === 'x' ? x + along : x + off, y + up, axis === 'x' ? z + off : z - along, 0, ry, rz),
      });
  for (const up of [0, 0.9]) bar(half * 2, 0.15, 0.15, 0, up);
  const n = 8,
    step = (half * 2) / n;
  for (let i = 0; i < n; i++)
    bar(hypot(step, 0.9), 0.08, 0.08, -half + (i + 0.5) * step, 0.45, 0, (i % 2 ? -1 : 1) * atan2(0.9, step));
  const pipe = (r, long, along) =>
    k.list.push({
      g: new THREE.CylinderGeometry(r, r, long, 9).rotateZ(PI / 2),
      m: at(axis === 'x' ? x + along : x + 0.34, y + 0.42, axis === 'x' ? z + 0.34 : z - along, 0, ry),
    });
  pipe(0.17, half * 2, 0);
  for (let i = -2; i <= 2; i++) pipe(0.23, 0.26, i * 2.9);
}
