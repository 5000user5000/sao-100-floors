// 暖廳：全城最高的房子，冷夜裡醒著的人都到這裡來。位置與大小照 floors/floor-093/map.yaml 的 warm-hall：(-30, -232)，24 × 40 公尺。
// 南端是半圈八角形，五扇彩窗朝著廣場：一棵帶著根的櫻樹。上面是尖塔。門在東側，朝北大街。
// 裡面點的是晶燈，不是火；打贏團長之後才換成火光。
import * as THREE from 'three';
import { at, merge, kit, halos, masonry, tiled } from '../core/build.mjs';
import { sin, cos, PI, hypot, atan2 } from '../core/math.mjs';
import { stones } from '../core/stone.mjs';

export const HALL = { x: -30, z: 243, r: 9.5, len: 30, wide: 8 };
// 蓋房子時要讓開的範圍：[x, z, 半徑]
export const HALL_KEEP = [
  [-30, 243, 13],
  [-30, 228, 12],
  [-30, 216, 11],
];
const H = 16.5, // 牆高
  FACES = [0, 1, -1, 2, -2].map(i => (i * PI) / 4), // 彩窗的方向：0 是正南
  WIN = { w: 5.7, h: 8.55, y: 3.6 };

export function buildHall({ mats, env, dawn, black }) {
  const root = new THREE.Group(),
    { x: X, z: Z, r: R } = HALL,
    a = R * cos(PI / 8), // 中心到牆面
    side = 2 * R * sin(PI / 8),
    { wall, roof, glass } = stones(),
    walls = [],
    tiles = [],
    panes = [],
    k = kit(); // 黑鋼的骨架：扶壁、窗框、尖頂
  root.name = 'warm-hall';
  // 平面：貼圖照公尺算，一張 3.2 公尺
  const slab = (w, h, x, y, z, ry, list = walls, unit = 3.2) => {
      const g = new THREE.PlaneGeometry(w, h),
        u = g.attributes.uv,
        p = g.attributes.position;
      for (let i = 0; i < u.count; i++) u.setXY(i, (p.getX(i) + x + z) / unit, (p.getY(i) + y) / unit);
      list.push({ g, m: at(x, y, z, 0, ry) });
    },
    tri = (w, h, x, y, z, ry) => {
      const g = new THREE.ShapeGeometry(
          new THREE.Shape(
            [
              [-w / 2, 0],
              [w / 2, 0],
              [0, h],
            ].map(([a, b]) => new THREE.Vector2(a, b)),
          ),
        ),
        u = g.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 3.2, u.getY(i) / 3.2);
      walls.push({ g, m: at(x, y, z, 0, ry) });
    },
    // 朝外 d 公尺、方向 q 的點
    out = (q, d) => [X + sin(q) * d, Z + cos(q) * d];
  const window_ = (w, h, x, y, z, q, k0 = 1) => {
    panes.push({ g: new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), m: at(x, y, z, 0, q), c: new THREE.Color(k0, k0, k0) });
  };
  // 南端：八角形的五面，每面一扇彩窗
  for (const q of FACES) {
    const [x, z] = out(q, a),
      [x1, z1] = out(q, a + 0.16),
      [x2, z2] = out(q, a + 0.3);
    slab(side + 0.1, H, x, H / 2, z, q);
    window_(WIN.w, WIN.h, x1, WIN.y, z1, q);
    k.arch(WIN.w + 1, WIN.h + 0.9, 0.55, 0.9, x2, WIN.y - 0.3, z2, q);
    k.box(WIN.w + 1.3, 0.35, 1.1, x2, WIN.y - 0.55, z2, q);
    k.box(side + 0.9, 0.6, 1.2, x2, H - 0.3, z2, q);
    k.box(side + 0.6, 1.1, 0.9, x2, 0, z2, q);
    // 窗上的小山牆
    tri(side - 0.6, 5.4, x, H + 0.3, z, q);
    k.arch(1.7, 2.4, 0.22, 0.5, x1, H + 1, z1, q);
    window_(1.3, 2, ...[x1, H + 1.05, z1], q, 0.8);
    k.spire(0.34, 1.9, x1, H + 5.5, z1);
    for (const s of [-1, 1]) {
      const L = hypot(side / 2 - 0.3, 5.4),
        e = atan2(5.4, side / 2 - 0.3);
      k.list.push({
        g: new THREE.BoxGeometry(L + 0.5, 0.34, 0.9),
        m: at(x1, H + 3, z1, 0, q).multiply(at((s * side) / 4 - s * 0.15, 0, 0, 0, 0, -s * e)),
      });
    }
  }
  // 每個角一根扶壁，頂上是小尖塔
  for (let i = -5; i <= 5; i += 2) {
    const q = (i * PI) / 8,
      [x, z] = out(q, R + 0.35);
    k.box(1.25, H * 0.55, 2.4, x, 0, z, q);
    k.box(1.05, H + 1.6, 1.5, x, 0, z, q);
    k.box(1.4, 0.4, 1.9, x, H + 1.3, z, q);
    k.box(0.8, 2.6, 0.8, x, H + 1.6, z, q);
    k.spire(0.75, 5, x, H + 4.2, z);
  }
  k.tube(R + 2, R + 1.7, 0.45, X, 0, Z, 8);
  // 八角屋頂、塔身、尖頂
  const eight = (g, y) => tiles.push({ g: g.rotateY(PI / 8), m: at(X, y, Z) }),
    lean = (r0, r1, h) => {
      const g = new THREE.CylinderGeometry(r1, r0, h, 8, 1, true),
        u = g.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * ((r0 * 6.1) / 4.4), (u.getY(i) * h) / 4.4);
      return g.translate(0, h / 2, 0);
    };
  eight(lean(R + 0.4, 3.7, 9.5), H);
  const T = H + 8.4;
  for (let i = 0; i < 8; i++) {
    const q = (i * PI) / 4,
      [x, z] = out(q, 3.5),
      [x1, z1] = out(q, 3.62),
      [cx, cz] = out(q + PI / 8, 3.95);
    slab(2.95, 13, x, T + 6.5, z, q);
    window_(1.15, 6.4, x1, T + 3.6, z1, q, 0.62);
    k.arch(1.7, 7, 0.24, 0.4, x1, T + 3.4, z1, q);
    k.box(0.62, 13.6, 0.62, cx, T, cz, q);
    k.spire(0.5, 4.6, cx, T + 13.6, cz);
    k.box(3.2, 0.5, 0.7, x1, T + 12.8, z1, q);
  }
  eight(lean(4.1, 0.12, 25), T + 13.2);
  k.tube(0.1, 0.05, 3.2, X, T + 37.4, Z, 6);
  k.box(1.1, 0.1, 0.1, X, T + 39.4, Z);
  // 後面的大廳：兩側各四扇窗，東側正中是門
  const N0 = Z - 5,
    L = HALL.len,
    W = HALL.wide,
    mid = N0 - L / 2;
  for (const s of [-1, 1]) {
    slab(L, H - 1.5, X + s * W, (H - 1.5) / 2, mid, (s * PI) / 2);
    for (let i = 0; i < 5; i++) {
      const z = N0 - 3 - i * 6,
        door = s > 0 && i === 2;
      if (!door) {
        window_(3.5, 5.25, X + s * (W + 0.14), 5.4, z, (s * PI) / 2, 0.8);
        k.arch(4.3, 6, 0.4, 0.7, X + s * (W + 0.2), 5.1, z, (s * PI) / 2);
        k.box(0.9, 0.3, 4.6, X + s * (W + 0.3), 4.9, z);
      }
      k.box(2.2, H - 4, 1, X + s * (W + 0.9), 0, z - 3);
      k.box(1.3, H - 0.5, 0.9, X + s * (W + 0.5), 0, z - 3);
      k.spire(0.6, 3.6, X + s * (W + 0.5), H - 0.5, z - 3);
    }
    k.box(1.1, 0.5, L, X + s * (W + 0.2), H - 1.8, mid);
    k.box(0.9, 1, L, X + s * (W + 0.2), 0, mid);
    // 斜屋頂
    const rise = 9.5,
      len = hypot(W + 0.8, rise),
      g = new THREE.PlaneGeometry(L + 1, len),
      u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) * L) / 4.4, (u.getY(i) * len) / 4.4);
    tiles.push({
      g,
      m: at(X + (s * (W + 0.8)) / 2, H - 1.5 + rise / 2, mid, 0, (s * PI) / 2).multiply(at(0, 0, 0, -atan2(W + 0.8, rise))),
    });
  }
  slab(W * 2, H - 1.5, X, (H - 1.5) / 2, N0 - L, PI);
  tri(W * 2, 9.5, X, H - 1.5, N0 - L, PI);
  k.box(0.5, 0.7, L + 1, X, H + 7.8, mid);
  {
    const z = N0 - 15,
      x = X + W + 0.25;
    k.arch(5.4, 8.6, 0.7, 1.6, x, 0, z, PI / 2);
    k.arch(4.2, 7.4, 0.45, 2, x, 0, z, PI / 2);
    k.box(0.4, 6.2, 3.4, x - 0.3, 0, z);
    for (const e of [-1, 1]) for (const y of [1.2, 3.4, 5.4]) k.box(0.5, 0.22, 1.5, x, y, z + e * 0.82);
    k.box(3.2, 0.2, 7, x + 1.5, 0, z);
    k.box(2, 0.42, 6, x + 1, 0, z);
  }
  // 兩側的小塔
  for (const s of [-1, 1]) {
    const x = X + s * 9.2,
      z = Z - 6.4;
    k.tube(1.9, 1.7, 25, x, 0, z, 8);
    k.tube(2.1, 2.1, 0.6, x, 25, z, 8);
    const g = new THREE.CylinderGeometry(0.06, 2.1, 10, 8, 1, true).translate(0, 5, 0),
      u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 3, u.getY(i) * 2.3);
    tiles.push({ g, m: at(x, 25.6, z) });
    for (const q of [-0.6, 0, 0.6]) window_(0.6, 2.6, x + sin(q) * 1.92, 19, z + cos(q) * 1.92, q, 0.5);
  }

  /* ---------- 材質 ---------- */
  const add = (list, m, name) => {
    const o = new THREE.Mesh(merge(list), m);
    o.name = name;
    root.add(o);
    return o;
  };
  add(walls, masonry({ mats, env, map: wall && tiled(wall), frost: 0.5 }), 'hall-walls');
  add(tiles, masonry({ mats, env, map: roof && tiled(roof), frost: 0.8, tag: 'r' }), 'hall-roof');
  const steel = k.mesh(black, 'hall-steel');
  root.add(steel);
  // 彩窗自己發光；打贏之後裡面換成火光。窗和映在地上的光是同一張貼圖
  const pane = glass ? tiled(glass) : null;
  add(
    panes,
    new THREE.MeshBasicMaterial({ map: pane, color: dawn ? '#ffd2a0' : glass ? '#ffffff' : '#3a5cc8', vertexColors: true }),
    'hall-glass',
  );
  // 彩窗映在地上的光，加上窗前的光暈
  const glow = [];
  for (const q of FACES.slice(0, 3)) {
    const [x, z] = out(q, a + 1.6);
    glow.push([x, WIN.y + 4.4, z, 8.5, dawn ? '#ff9a4a' : '#3a5cff', 0.3]);
  }
  root.add(halos({ mats, list: glow, name: 'hall-glow' }));
  if (glass && !dawn) {
    const l = FACES.slice(0, 3).map(q => {
        const [x, z] = out(q, a + 9);
        return { g: new THREE.PlaneGeometry(7.5, 13).rotateX(-PI / 2), m: at(x, 0.07, z, 0, q) };
      }),
      m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3,
        polygonOffsetUnits: -6, uniforms: { map: { value: pane }, uDim: mats.uDim },
        vertexShader:
          'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        // 遠一點的地方比較糊、比較淡：越靠近牆越清楚
        fragmentShader:
          'uniform sampler2D map; uniform float uDim; varying vec2 vUv; void main(){ vec3 c = texture2D(map, vec2(vUv.x, 1. - vUv.y), 3.2).rgb; vec2 e = smoothstep(vec2(0.), vec2(.22, .3), vUv) * smoothstep(vec2(0.), vec2(.22, .12), 1. - vUv); gl_FragColor = vec4(c * c * e.x * e.y * .42 * mix(.4, 1., uDim), 1.); }',
      });
    add(l, m, 'hall-light');
  }
  return root;
}
