// 守誓騎士城的場景：黑鋼的尖拱城。青色晶燈、窗台上的粉色花燈；窗內沒有火光，全城只有鍛造區有爐火。
import * as THREE from 'three';
import {
  V, at, merge, limb, kit, canvas, instances, materials, paving, halos, masonry, metric, tiled, shrubs, cherries, auroraRiver,
  starDust, walkable, NOISE, uN2,
} from '../core/build.mjs';
import { sin, cos, PI, max, abs, hypot, atan2, mix, smooth, lehmer, hash, slots, closest } from '../core/math.mjs';
import { createFarHill } from './far-hill.mjs';
import { LAMP } from '../core/look.mjs';
import { stones } from '../core/stone.mjs';
import { quality } from '../core/env.mjs';
import { buildHall } from './warm-hall.mjs';
import { raiseHouses } from './castle-houses.mjs';
import { gearUp, span } from './castle-gear.mjs';
import {
  CITY, SHAPES, BLOCKS, TOMBS, VOWS, PORTAL, ANVIL, FURNACE, LAMPS, TREES, STREET, LANE, LOOK, SPANS,
} from './castle-map.mjs';

// dawn：打贏團長之後的城（environment.yaml 的 flag_f093_boss_cleared）：晶燈與花燈熄滅，櫻花落盡，窗裡有火光
export function buildCastle({ env, dawn = false }) {
  const scene = new THREE.Group();
  scene.name = 'castle';
  const mats = materials({ env }),
    { std, uT, uDim, uFocus } = mats,
    rnd = lehmer(93320),
    rr = (a, b) => a + rnd() * (b - a),
    put = o => (scene.add(o), o),
    area = walkable(SHAPES, BLOCKS);
  const black = mats.seeThrough(mats.black()),
    plate = mats.seeThrough(mats.black({ skin: 'plate' })),
    land = mats.soil('frost');

  /* ---------- 地面 ---------- */
  const slabs = paving(rnd),
    road = mats.ice(slabs),
    strips = [],
    quad = (x0, x1, z0, z1, along) => {
      const w = x1 - x0,
        d = z1 - z0,
        g = new THREE.PlaneGeometry(w, d).rotateX(-PI / 2).translate((x0 + x1) / 2, 0.03, (z0 + z1) / 2),
        u = g.attributes.uv,
        p = g.attributes.position;
      for (let i = 0; i < u.count; i++)
        along === 'x' ? u.setXY(i, p.getZ(i) / 11, p.getX(i) / 14) : u.setXY(i, p.getX(i) / 11, p.getZ(i) / 14);
      strips.push({ g });
    };
  quad(-STREET - 0.6, STREET + 0.6, 346, 526);
  quad(-STREET - 0.6, STREET + 0.6, 114, 294);
  for (const e of [-1, 1]) quad(e < 0 ? -9.2 : STREET + 0.6, e < 0 ? -STREET - 0.6 : 9.2, 125.4, 134.4);
  quad(-112, -26, 320 - LANE - 0.6, 320 + LANE + 0.6, 'x');
  quad(26, 101, 320 - LANE - 0.6, 320 + LANE + 0.6, 'x');
  quad(89.4, 100.6, 214, 314.4);
  quad(-204, -148, 316, 324, 'x');
  quad(-31.6, -21.4, 274, 306);
  quad(-21.8, -6, 219, 227, 'x');
  for (const [x, z, r] of [
    [0, 320, 31],
    [-128, 320, 23],
    [95, 198, 23],
    [-29, 266, 14.5],
    [0, 536, 12.6],
  ]) {
    const g = new THREE.CircleGeometry(r, 48).rotateX(-PI / 2).translate(x, 0.025, z),
      u = g.attributes.uv,
      p = g.attributes.position;
    for (let i = 0; i < u.count; i++) {
      const d = hypot(p.getX(i) - x, p.getZ(i) - z);
      u.setXY(i, p.getX(i) / 11, p.getZ(i) / 14);
      void d;
    }
    strips.push({ g });
  }
  {
    const g = new THREE.PlaneGeometry(31, 17.4).rotateX(-PI / 2).translate(48.5, LOOK + 0.03, 502.8),
      u = g.attributes.uv,
      p = g.attributes.position;
    for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 11, p.getZ(i) / 14);
    strips.push({ g });
  }
  {
    const o = put(new THREE.Mesh(merge(strips), road));
    o.name = 'streets';
  }
  {
    const g = new THREE.CircleGeometry(228, 72).rotateX(-PI / 2).translate(0, 0, 320),
      o = put(new THREE.Mesh(g, land));
    o.name = 'ground';
  }
  // 城外的地：東、北、西三面往外緩升，擋住地平線下方，不然從城門會看到外緣真實時間的天空；西北方看得到櫻花山
  {
    const g = new THREE.RingGeometry(224, 1500, 72, 8, -PI * 0.12, PI * 1.24).rotateX(-PI / 2).translate(0, 0, 320),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, -0.35 + max(0, hypot(p.getX(i), p.getZ(i) - 320) - 250) * 0.035);
    g.computeVertexNormals();
    const o = put(new THREE.Mesh(g, land));
    o.name = 'outland';
    put(createFarHill({ dawn }));
  }
  // 廣場的圖紋：兩圈銀線與十二道刻線（十二騎士）
  {
    const l = [
      { g: new THREE.RingGeometry(28.6, 28.9, 72) },
      { g: new THREE.RingGeometry(9.2, 9.5, 64) },
      { g: new THREE.RingGeometry(9.9, 10, 64) },
    ];
    for (let i = 0; i < 12; i++)
      l.push({ g: new THREE.PlaneGeometry(0.14, 17.5).translate(0, 19.4, 0).rotateZ((i / 12) * PI * 2) });
    const o = put(
      new THREE.Mesh(
        merge(l)
          .rotateX(-PI / 2)
          .translate(0, 0.045, 320),
        std('#7f93a8', { metalness: 0.8, roughness: 0.45, envMap: env, emissive: '#26407a', emissiveIntensity: 0.6 }),
      ),
    );
    o.name = 'plaza-inlay';
  }

  // 房屋與花燈在 castle-houses.mjs。亂數接著用同一串，搬出去之後城裡每一棟都還在原位
  const { lanterns, plan, taken } = raiseHouses({ mats, env, dawn, rnd, area, put });

  /* ---------- 城牆、城門、望台 ---------- */
  const k = kit(),
    W = 44,
    ringW = (PI * 2 * CITY.r) / W + 0.6;
  for (let i = 0; i < W; i++) {
    const a = ((i + 0.5) / W) * PI * 2,
      x = cos(a) * CITY.r,
      z = 320 + sin(a) * CITY.r,
      s = sin(a),
      south = s > 0.955,
      north = s < -0.955;
    if (abs(x) < 16 || (x < -190 && abs(z - 320) < 16)) continue;
    const h = south ? LOOK + 0.1 : 15;
    void north;
    k.box(ringW, h, 4, x, 0, z, PI / 2 - a);
    k.box(ringW, 0.7, 5, x, h, z, PI / 2 - a);
    for (let j = 0; j < 5; j++) {
      const t = ((j - 2) * ringW) / 5.4;
      k.box(1.6, 1.1, 0.6, x - sin(a) * t + cos(a) * 1.9, h + 0.7, z + cos(a) * t + sin(a) * 1.9, PI / 2 - a);
    }
    if (i % 4 === 0 && !south) {
      k.tube(4.6, 4.2, 21, x, 0, z, 8);
      k.spire(5.2, 9, x, 21, z, 8);
    }
  }
  for (const [z, s] of [
    [518, 1],
    [122, -1],
  ]) {
    // 南門與北門：同一個樣子，北門與櫻並木道看到的那座同寬
    for (const e of [-1, 1]) {
      k.box(22, s > 0 ? LOOK + 0.1 : 15, 4, e * 18.6, 0, z);
      k.box(22, 0.7, 5, e * 18.6, s > 0 ? LOOK + 0.1 : 15, z);
      for (let j = 0; j < 5; j++) k.box(1.6, 1.1, 0.6, e * (11 + j * 4), (s > 0 ? LOOK : 14.9) + 0.8, z + s * 1.9);
      k.box(4.6, 21, 7, e * 6.6, 0, z);
      k.box(5.6, 1.1, 8, e * 6.6, 20.4, z);
      k.spire(3.6, 10, e * 6.6, 21.5, z);
      for (const f of [-1, 1]) k.box(0.6, 19, 0.6, e * 6.6 + f * 2.2, 0, z - s * 3.5);
      k.box(0.35, 8.6, 3.6, e * 4.1, 0, z + s * 3.4);
      for (const y of [1, 4.2, 7.4]) k.box(0.5, 0.3, 3.6, e * 4.05, y, z + s * 3.4);
    }
    k.box(9, 7, 4, 0, 11.6, z);
    k.spire(2.2, 6, 0, 18.6, z);
    k.arch(9.4, 12.6, 0.9, 5, 0, 0, z);
    k.arch(7.6, 11.4, 0.4, 5.6, 0, 0, z);
  }
  // 西側門：礦工出入的窄門，外面是渣堆
  for (const e of [-1, 1]) {
    k.box(4, 15, 24, -198, 0, 320 + e * 16.6);
    k.box(5, 0.7, 24, -198, 15, 320 + e * 16.6);
    k.box(6, 18, 3.4, -198, 0, 320 + e * 5.2);
    k.spire(2.8, 7, -198, 18, 320 + e * 5.2);
  }
  k.box(4, 8, 8, -198, 7.6, 320);
  k.arch(7.4, 8.4, 0.8, 4.6, -198, 0, 320, PI / 2);
  k.arch(6.2, 7.6, 0.3, 5.2, -198, 0, 320, PI / 2);
  // 望台：坡道一側有矮牆，平台外緣是城垛
  {
    const g = new THREE.BufferGeometry(),
      y = LOOK,
      p = [8, 0, 494, 33, y, 494, 33, y, 500, 8, 0, 500, 8, 0, 494, 33, 0, 494, 33, y, 494, 8, 0, 500, 33, y, 500, 33, 0, 500];
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute(
        p.flatMap((v, i) => (i % 3 === 0 ? [p[i] / 5, p[i + 2] / 5] : [])),
        2,
      ),
    );
    g.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5, 7, 9, 8]);
    g.computeVertexNormals();
    k.list.push({ g });
    k.box(31, LOOK, 18, 48.5, 0, 503);
    for (let x = 9; x < 33; x += 3) for (const z of [493.8, 500.2]) k.box(0.16, 1.05, 0.16, x, (LOOK * (x - 8)) / 25, z);
    for (const z of [493.8, 500.2])
      k.list.push({
        g: new THREE.BoxGeometry(hypot(25, LOOK), 0.1, 0.12),
        m: at(20.5, LOOK / 2 + 1.05, z, 0, 0, atan2(LOOK, 25)),
      });
    for (let x = 33.5; x < 64; x += 2.5) {
      k.box(0.14, 1.05, 0.14, x, LOOK, 493.7);
      k.box(1.5, 1.15, 0.5, x + 0.5, LOOK, 511.6);
    }
    k.box(31, 0.1, 0.14, 48.5, LOOK + 1.05, 493.7);
    k.box(0.4, 1.1, 18, 64.2, LOOK, 503);
  }
  // 南門外的平台：階梯出口的亭子與外圍的護欄
  {
    for (const e of [-1, 1])
      for (const z of [541, 547]) {
        k.box(0.8, 5.4, 0.8, e * 3, 0, z);
        k.spire(0.7, 2, e * 3, 5.4, z);
      }
    k.arch(6.8, 7, 0.6, 0.7, 0, 0, 541);
    k.arch(6.8, 7, 0.6, 0.7, 0, 0, 547);
    k.box(5.2, 0.3, 7, 0, 0, 544.4);
    for (let i = 0; i < 90; i++) {
      const a = PI * 0.2 + (i / 89) * PI * 0.6,
        x = cos(a) * 236,
        z = 320 + sin(a) * 236;
      k.box(0.24, 1.5, 0.24, x, 0, z, -a);
      if (i < 89) {
        k.box(5.1, 0.14, 0.14, cos(a + 0.0106) * 236, 1.3, 320 + sin(a + 0.0106) * 236, PI / 2 - a - 0.0106);
        k.box(5.1, 0.1, 0.1, cos(a + 0.0106) * 236, 0.7, 320 + sin(a + 0.0106) * 236, PI / 2 - a - 0.0106);
      }
    }
  }
  {
    const g = new THREE.RingGeometry(200, 238, 72, 1, PI * 1.1, PI * 0.8).rotateX(-PI / 2).translate(0, 0.01, 320),
      o = put(new THREE.Mesh(g, land));
    o.name = 'rim';
  }

  /* ---------- 燈架 ---------- */
  for (const [x, z] of LAMPS) {
    k.box(0.46, 0.3, 0.46, x, 0, z);
    k.box(0.15, 3.4, 0.15, x, 0.3, z);
    k.arch(0.72, 1.05, 0.07, 0.1, x, 3.5, z);
    k.spire(0.16, 0.5, x, 4.5, z);
    k.box(0.5, 0.07, 0.5, x, 3.46, z);
  }
  const crystal = new THREE.OctahedronGeometry(0.17).scale(1, 1.75, 1),
    cyan = new THREE.MeshBasicMaterial({ color: dawn ? LAMP.off : LAMP.core });
  put(
    instances(
      crystal,
      cyan,
      [
        ...LAMPS.map(([x, z]) => at(x, 3.9, z)),
        ...[-1, 1].flatMap(e =>
          [
            [518, 1],
            [122, -1],
          ].map(([z, s]) => at(e * 6.6, 5.6, z - s * 3.9, 0, 0, 0, 2.2)),
        ),
      ],
      'street-lamps',
    ),
  );
  if (!dawn) {
    const tall = [-1, 1].flatMap(e =>
      [
        [518, 1],
        [122, -1],
      ].map(([z, s]) => [e * 6.6, z - s * 3.9]),
    );
    put(
      halos({
        mats,
        name: 'lamp-glow',
        list: [
          ...LAMPS.map(([x, z]) => [x, 3.9, z, 1.9, LAMP.light, 0.8]),
          ...tall.map(([x, z]) => [x, 5.6, z, 3.4, LAMP.light, 0.7]),
          ...lanterns.map(([x, y, z]) => [x, y + 0.3, z, 0.62, '#ff9cc0', 0.5]),
        ],
      }),
    );
    put(
      halos({
        mats,
        flat: true, name: 'lamp-pools',
        list: LAMPS.map(([x, z]) => [x * (abs(x) < 6 ? 0.82 : 1), 0.055, z, 4.6, LAMP.light, 0.34]),
      }),
    );
  }
  const pool = [0, 1, 2].map(() => {
      const l = new THREE.PointLight(LAMP.light, 0, 15, 1.7);
      put(l);
      return l;
    }),
    near = slots(pool.length); // 離人最近的幾盞燈

  /* ---------- 轉移門：十二根柱齒的石環，門框積著厚霜；第一次有人靠近才亮 ---------- */
  {
    const k = kit(),
      { wall } = stones();
    k.tube(6.4, 6.1, 0.22, PORTAL.x, 0, PORTAL.z, 24);
    k.tube(5.3, 5, 0.22, PORTAL.x, 0.2, PORTAL.z, 24);
    for (const e of [-1, 1]) {
      const x = e * 3.4;
      k.box(1.5, 6.4, 1.6, x, 0.4, PORTAL.z);
      // 柱腳、腰線、柱頭：一階一階往外推
      for (const [w, h, y] of [
        [2.3, 0.4, 0.4],
        [2, 0.5, 0.8],
        [1.75, 0.22, 3.5],
        [1.9, 0.3, 6.1],
        [2.15, 0.34, 6.4],
      ])
        k.box(w, h, w + 0.1, x, y, PORTAL.z);
      for (const f of [-1, 1]) for (const d of [-1, 1]) k.box(0.28, 5.2, 0.28, x + f * 0.72, 1.3, PORTAL.z + d * 0.78);
      k.spire(1.25, 3.2, x, 6.7, PORTAL.z);
      for (const f of [-1, 1]) for (const d of [-1, 1]) k.spire(0.3, 1.3, x + f * 0.8, 6.7, PORTAL.z + d * 0.8);
    }
    k.arch(8.2, 8.6, 0.8, 1.1, 0, 0.4, PORTAL.z);
    k.arch(6.4, 7.2, 0.2, 1.4, 0, 0.4, PORTAL.z);
    k.arch(7.3, 7.9, 0.16, 1.5, 0, 0.4, PORTAL.z);
    k.spire(0.42, 1.9, 0, 8.7, PORTAL.z);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2;
      k.box(0.5, 0.34, 0.9, sin(a) * 5.7, 0.2, PORTAL.z + cos(a) * 5.7, a);
    }
    put(
      new THREE.Mesh(
        metric(merge(k.list), 2.4),
        mats.seeThrough(masonry({ mats, env, map: wall && tiled(wall), frost: 0.95, tag: 'g', glow: 0.7 })),
      ),
    ).name = 'gate-stone';
  }
  const uGate = { value: 0 },
    veil = put(
      new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 7).translate(0, 3.9, PORTAL.z),
        new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
          uniforms: { uT, uN2, uK: uGate },
          vertexShader:
            'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader:
            NOISE.replace('varying vec3 vW;', '') +
            'uniform float uK; varying vec2 vUv; void main(){ vec2 p = (vUv - vec2(.5, .42)) * vec2(5.6, 7.); float r = length(p * vec2(1., .82)), w = r * 1.3 - uT * .45; vec2 q = mat2(cos(w), -sin(w), sin(w), cos(w)) * p; float n = n2(q * 1.5 + 9.) * .6 + n2(q * 3.7 + 31.) * .4, edge = smoothstep(2.65, 2.3, r), k = smoothstep(2.7 - uK * 3.2, 3.1 - uK * 3.2, r); gl_FragColor = vec4(mix(vec3(.2, .7, .95), vec3(.75, .95, 1.), n * n) * (n * n * 1.1 + smoothstep(.5, 0., abs(r - 2.45)) * .5) * edge * k * uK, 1.); }',
        }),
      ),
    );
  veil.name = 'transfer-gate';
  const gateLight = new THREE.PointLight('#a5e4ff', 0, 26, 1.5);
  gateLight.position.set(0, 4, 322);
  put(gateLight);

  /* ---------- 鍛造區：全城唯一的火 ---------- */
  {
    const { x, z } = FURNACE;
    k.box(7, 7, 8, x - 1, 0, z);
    k.box(5, 5, 6, x - 1, 7, z);
    k.tube(1.9, 1.3, 15, x - 2, 9, z, 8);
    k.box(3, 1, 3, x - 2, 23.6, z);
    k.arch(5, 5.6, 0.7, 1.4, x + 2.6, 0, z, PI / 2);
    for (const e of [-1, 1]) {
      k.tube(0.5, 0.5, 6, x + 1, 0, z + e * 4.6, 8);
      k.tube(0.32, 0.32, 9, x - 1, 4, z + e * 4.6, 8);
    }
    k.box(1, 0.42, 0.78, ANVIL.x, 0, ANVIL.z);
    k.box(0.46, 0.2, 0.4, ANVIL.x, 0.42, ANVIL.z);
    k.box(1.4, 0.24, 0.46, ANVIL.x, 0.62, ANVIL.z);
    k.box(0.6, 0.16, 0.3, ANVIL.x + 0.95, 0.68, ANVIL.z);
    {
      const hot = put(
        new THREE.Mesh(
          new THREE.TorusGeometry(0.12, 0.035, 8, 16)
            .scale(1, 1.35, 1)
            .rotateX(PI / 2)
            .translate(ANVIL.x, 0.9, ANVIL.z),
          new THREE.MeshStandardMaterial({
            color: '#3a3f48', metalness: 0.8, roughness: 0.5, envMap: env, emissive: '#ff5a1c',
            emissiveIntensity: dawn ? 0 : 2.2,
          }),
        ),
      );
      hot.name = 'hot-link';
    }
    k.box(3.6, 1, 2, -126, 0, 336);
    k.box(3.2, 0.1, 1.6, -126, 1, 336);
    for (const e of [-1, 1]) {
      k.box(0.5, 8, 0.5, -120 + e * 7, 0, 303.5);
    }
    k.box(15, 0.5, 0.5, -120, 7.6, 303.5);
    const link = new THREE.TorusGeometry(0.17, 0.055, 5, 8),
      L = [];
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 16; j++)
        L.push(at(-126.4 + i * 1.17, 7.4 - j * 0.27 * (0.8 + 0.2 * hash(i)), 303.5, 0, ((j % 2) * PI) / 2, 0, V(0.8, 1.15, 0.8)));
    put(instances(link, mats.std('#59636f', { metalness: 0.85, roughness: 0.45, envMap: env }), L, 'chains'));
  }
  gearUp(k);
  for (const [x, z, axis, y] of SPANS) span(k, x, z, axis, y);
  const fire = put(
    new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 4.2).rotateY(PI / 2).translate(FURNACE.x + 2.6, 2.1, FURNACE.z),
      new THREE.ShaderMaterial({
        transparent: true, uniforms: { uT, uN2 },
        vertexShader:
          'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader:
          NOISE.replace('varying vec3 vW;', '') +
          'varying vec2 vUv; void main(){ vec2 p = vUv; float n = n2(vec2(p.x * 5., p.y * 4. - uT * 1.7)) * .6 + n2(vec2(p.x * 11., p.y * 9. - uT * 3.)) * .4, top = 1. - p.y, w = smoothstep(.5, .28 * sqrt(top) + .12, abs(p.x - .5)), h = smoothstep(.12, .75, n * .7 + top * .8 - .25) * w; gl_FragColor = vec4(mix(vec3(.32, .03, .01), vec3(1.7, .75, .2), h * h) + vec3(1., .85, .5) * pow(h, 6.) * .7, w); }',
      }),
    ),
  );
  fire.name = 'forge-fire';
  const ember = new THREE.PointLight('#ff8a3c', 130, 34, 1.6);
  ember.position.set(FURNACE.x + 5, 3, FURNACE.z);
  put(ember);

  /* ---------- 墓園：十二座碑、碑後的鎖鏈、守墓人的石屋（沒有人） ---------- */
  const face = carved =>
    canvas(256, 512, (g, w, h) => {
      g.fillStyle = '#4d5562';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        const v = rr(60, 110) | 0;
        g.fillStyle = `rgba(${v},${v + 6},${v + 14},.3)`;
        g.fillRect(rr(0, w), rr(0, h), rr(2, 16), rr(1, 5));
      }
      g.strokeStyle = '#a9b7c6';
      g.lineWidth = 5;
      g.strokeRect(22, 22, w - 44, h - 44);
      if (carved) {
        g.fillStyle = '#d7e4ee';
        g.font = '600 44px "Songti TC", serif';
        g.textAlign = 'center';
        [...'花開一日'].forEach((c, i) => g.fillText(c, 168, 130 + i * 78));
        [...'便守一日'].forEach((c, i) => g.fillText(c, 88, 130 + i * 78));
      }
    });
  for (const carved of [true, false]) {
    const q = kit(),
      face0 = [];
    for (const t of TOMBS.filter(t => t.carved === carved)) {
      const ry = atan2(95 - t.x, 198 - t.z);
      k.box(1.9, 0.35, 1.1, t.x, 0, t.z, ry);
      k.box(1.3, 2.1, 0.34, t.x, 0.35, t.z, ry);
      k.spire(0.85, 0.7, t.x, 2.45, t.z, 4);
      face0.push({ g: new THREE.PlaneGeometry(1.1, 1.95).translate(0, 1.38, 0.18), m: at(t.x, 0, t.z, 0, ry) });
    }
    void q;
    const m = std('#ffffff', { map: face(carved), roughness: 0.7, emissive: '#3d6f74', emissiveIntensity: 0.12 }),
      o = put(new THREE.Mesh(merge(face0), m));
    o.name = carved ? 'tombs-carved' : 'tombs-blank';
  }
  {
    for (let i = 0; i < 12; i++) {
      const t = TOMBS[i],
        a = t.a,
        x = 95 + cos(a) * 20.5,
        z = 198 + sin(a) * 20.5;
      k.box(0.3, 1.2, 0.3, x, 0, z);
      k.spire(0.3, 0.5, x, 1.2, z);
    }
  }

  /* ---------- 北門的誓詞板：四條誓約刻在門塔正面，由右往左。立下的那一條會亮，違誓變暗紅 ---------- */
  for (const v of VOWS) {
    k.box(2.05, 2.5, 0.14, v.x, 0.42, 125.56);
    k.box(2.3, 0.16, 0.3, v.x, 0.3, 125.6);
    k.arch(2.4, 3.9, 0.16, 0.3, v.x, 0.3, 125.6);
  }
  const vows = (() => {
    const W = 512,
      H = 640,
      map = canvas(W, H, g => {
        g.clearRect(0, 0, W, H);
        g.fillStyle = g.strokeStyle = '#fff';
        g.font = '600 66px "Songti TC", "Noto Serif TC", serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        ['不背擊', '不以眾凌寡', '不追退者', '信念不可動搖'].forEach((s, i) => {
          const x = W - 64 - i * 128;
          [...s].forEach((c, j) => g.fillText(c, x, 104 + j * 86));
          g.beginPath();
          g.moveTo(x, 22);
          g.lineTo(x + 11, 40);
          g.lineTo(x, 58);
          g.lineTo(x - 11, 40);
          g.fill();
          if (i) {
            g.globalAlpha = 0.4;
            g.fillRect(x + 63, 26, 2, H - 60);
            g.globalAlpha = 1;
          }
        });
      });
    const l = [];
    for (const v of VOWS)
      for (let i = 0; i < 4; i++) {
        const g = new THREE.PlaneGeometry(0.46, 2.3),
          u = g.attributes.uv;
        for (let j = 0; j < 4; j++) u.setX(j, 1 - (i + 1 - u.getX(j)) / 4);
        l.push({ g, m: at(v.x + 0.69 - i * 0.46, 1.68, 125.64) });
      }
    const g = merge(l),
      n = g.attributes.position.count,
      color = new THREE.BufferAttribute(new Float32Array(n * 3), 3),
      base = [0.2, 0.245, 0.3],
      hot = [0.5, 1.7, 1.5],
      hurt = [0.75, 0.1, 0.09];
    g.setAttribute('color', color);
    const o = put(
      new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false })),
    );
    o.name = 'vows';
    return (id, k = 1, broken = false) => {
      for (let i = 0; i < n; i++) {
        const c = Math.floor(i / 4) % 4 === id ? base.map((b, j) => b + ((broken ? hurt : hot)[j] - b) * k) : base;
        color.setXYZ(i, ...c);
      }
      color.needsUpdate = true;
    };
  })();
  vows(-1);

  const steel = put(k.mesh(plate, 'steel'));
  steel.frustumCulled = false;
  // 街邊的矮叢：貼著房子，不擋路
  {
    const l = [],
      tuck = (x, z, s) => !area.inside(x, z, 0.05) && l.push([x, 0, z, s]);
    for (const [z0, z1] of [
      [134, 292],
      [346, 500],
    ])
      for (const e of [-1, 1]) for (let z = z0 + rnd() * 5; z < z1; z += rr(4.5, 10)) tuck(e * rr(6.35, 6.75), z, rr(0.7, 1.35));
    for (const [x0, x1] of [
      [-104, -32],
      [32, 88],
    ])
      for (const e of [-1, 1])
        for (let x = x0 + rnd() * 5; x < x1; x += rr(5, 11)) tuck(x, 320 + e * rr(5.35, 5.75), rr(0.7, 1.3));
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * PI * 2 + rnd() * 0.1;
      tuck(cos(a) * 30.5, 320 + sin(a) * 30.5, rr(0.8, 1.5));
    }
    if (!dawn) put(shrubs({ mats, rnd, list: l }));
  }
  put(buildHall({ mats, env, dawn, black }));
  const trees = cherries({ mats, rnd, kinds: 3, low: quality.low });
  for (const [x, z, s] of TREES) trees.grow(x, z, s, 9);
  trees.build(scene);
  trees.setBloom('mid');

  /* ---------- 南門外平台的邊緣：黑鋼護欄、從邊緣垂下去的主根（在南城牆望台看得到） ---------- */
  {
    const k = kit(),
      R = 226,
      A = i => PI / 2 + (i / 46 - 0.5) * 2.3;
    for (let i = 0; i <= 46; i++) {
      const a = A(i),
        x = cos(a) * R,
        z = 320 + sin(a) * R,
        tall = i % 6 === 0;
      if (abs(x) < 7) continue;
      k.box(tall ? 0.7 : 0.28, tall ? 3.6 : 1.5, tall ? 0.7 : 0.28, x, 0, z, -a);
      if (tall) k.spire(0.55, 1.5, x, 3.6, z);
      if (i < 46) {
        const b = A(i + 1),
          X = cos(b) * R,
          Z = 320 + sin(b) * R;
        if (abs(X) >= 7)
          for (const y of [0.62, 1.28]) k.box(hypot(X - x, Z - z), 0.1, 0.12, (x + X) / 2, y, (z + Z) / 2, -atan2(Z - z, X - x));
      }
    }
    const rail = put(k.mesh(black, 'edge-rail'));
    rail.frustumCulled = false;
    const roots = [
      [24, 1.15, 1],
      [40, 1.6, 2],
      [57, 1.2, 3],
      [78, 1.4, 4],
      [-21, 1.2, 5],
      [-43, 1.6, 6],
      [-72, 1.3, 7],
    ].flatMap(([x, w, n]) =>
      Array.from({ length: 5 }, (_, i) => {
        const q = (i / 5) * PI * 2 + n,
          r = i ? w * 0.42 : w * 0.8,
          X = x + (i ? cos(q) * w * 1.5 : 0),
          zc = 320 + Math.sqrt(228 * 228 - X * X),
          tw = (k, a) => (i ? cos(q + k * 2.4) * w * a : 0),
          up = i ? max(0, sin(q)) * w * 0.9 : 0;
        return {
          g: limb(
            [
              V(X * 0.93 + tw(0, 2), -0.9, zc - 20 - i * 1.5),
              V(X * 0.965 + tw(1, 1.6), w * 0.8 + 1 + up, zc - 11),
              V(X + tw(2, 1.1), w * 1.1 + 2.2 + up, zc - 3),
              V(X + tw(3, 1), -w * 0.8, zc + 2.2 + up * 0.5),
              V(X + tw(4, 1.6), -15, zc + 3.5 + up),
              V(X + tw(5, 3), -30 - n * 3 - i * 4, zc + 6),
            ],
            r,
            r * 0.3,
            30,
            8,
            n * 3 + i,
          ),
        };
      }),
    );
    const bark = canvas(128, 256, (g, w, h) => {
      g.fillStyle = '#6e5a52';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 240; i++) {
        const v = rr(30, 120) | 0;
        g.strokeStyle = `rgba(${v + 14},${v},${v - 4},.5)`;
        g.lineWidth = rr(1, 4);
        const y = rr(0, h),
          x = rr(0, w);
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x + 30, y + rr(-9, 9), x + 60, y + rr(-9, 9), x + rr(50, 120), y + rr(-7, 7));
        g.stroke();
      }
    });
    bark.repeat.set(9, 2);
    const o = put(
      new THREE.Mesh(
        merge(roots),
        std('#d8c6be', {
          map: bark, bumpMap: bark, bumpScale: 5, roughness: 0.9, envMap: env, envMapIntensity: 0.9, emissive: '#2c3a40',
          emissiveMap: bark, emissiveIntensity: 0.8,
        }),
      ),
    );
    o.name = 'edge-roots';
    o.frustumCulled = false;
  }

  /* ---------- 雲海、遠處的北方巨櫻、光幕 ---------- */
  {
    const o = put(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2600, 1500).rotateX(-PI / 2).translate(0, -46, 1290),
        new THREE.ShaderMaterial({
          uniforms: { uT, uN2, uDim },
          vertexShader:
            'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
          fragmentShader:
            NOISE.replace('varying vec3 vW;', '') +
            'varying vec3 vP; void main(){ vec2 p = vP.xz * .012; float n = n2(p + uT * .012) * .5 + n2(p * 2.3 - uT * .017) * .3 + n2(p * 5.) * .2, d = smoothstep(1100., 100., length(vP.xz - cameraPosition.xz)); vec3 c = mix(vec3(.07, .11, .16), vec3(.42, .52, .64), smoothstep(.3, .75, n)); c += vec3(.06, .3, .26) * smoothstep(.5, .8, n) * .5; gl_FragColor = vec4(mix(vec3(.06, .11, .17), c, d), 1.); }',
        }),
      ),
    );
    o.name = 'cloud-sea';
    o.frustumCulled = false;
  }
  if (!dawn)
    put(
      starDust({
        mats,
        rnd,
        path: t => [sin(t * 5.2 + 0.6) * 40 - 4, 176 - 60 * (t - 0.42) ** 2, 620 - t ** 1.25 * 1080],
        wide: 66, power: 1.7,
        count: quality.low ? 3600 : 8200,
        clouds: quality.low ? 5 : 8,
      }),
    );
  if (!dawn)
    put(
      auroraRiver({
        mats,
        from: 560, to: -560, squeeze: 0.16,
        bands: [
          [-150, 58, 62, 0.62],
          [-74, 66, 56, 0.6],
          [84, 64, 58, 0.62],
          [156, 56, 62, 0.62],
        ],
      }),
    );

  return {
    scene,
    area,
    mats,
    houses: taken.length,
    plan,
    kindle: v => {
      uGate.value = v;
    },
    vows,
    get gate() {
      return uGate.value;
    },
    limit: area.limit, stand: area.stand, ground: area.stand,
    setBloom: k => trees.setBloom(dawn ? 'bare' : k),
    props: [
      ...TREES.map(([x, z, s]) => ({ x, z, r: 0.5 * s, kind: 'tree' })),
      ...LAMPS.map(([x, z]) => ({ x, z, r: 0.15, kind: 'steel' })),
      ...TOMBS.map(t => ({ x: t.x, z: t.z, r: 0.45, kind: 'stone' })),
      { ...ANVIL, r: 0.6, kind: 'steel' },
      { x: PORTAL.x - 3.4, z: PORTAL.z, r: 0.9, kind: 'steel' },
      { x: PORTAL.x + 3.4, z: PORTAL.z, r: 0.9, kind: 'steel' },
    ],
    fog: () => 0.0085,
    petals: p =>
      dawn
        ? 120
        : 900 + 2600 * smooth(1 - (hypot(p.x, p.z - 320) - 18) / 40) + 2400 * smooth(1 - (hypot(p.x - 95, p.z - 198) - 12) / 24),
    eye(E, p, T, y) {
      const k = area.reach(p.x, p.z, E.x, E.z);
      if (k < 1) {
        E.x = p.x + (E.x - p.x) * k;
        E.z = p.z + (E.z - p.z) * k;
        E.y = y + (E.y - y) * mix(0.8, 1, k) + (1 - k) * 0.9;
      }
      if (E.y < area.stand(E.x, E.z) + 0.6) E.y = area.stand(E.x, E.z) + 0.6;
    },
    update({ clock, p, dim, focus }) {
      uT.value = clock;
      uDim.value = dawn ? dim * 0.05 : dim;
      uFocus.value.copy(focus);
      gateLight.intensity = uGate.value * 40;
      ember.intensity = 118 + sin(clock * 9.1) * 9 + sin(clock * 14.7) * 7;
      closest(near, LAMPS, l => hypot(l[0] - p.x, l[1] - p.z));
      for (let i = 0; i < pool.length; i++) {
        const { d, q } = near[i];
        pool[i].position.set(q[0] + (p.x - q[0]) * 0.12, 3.7, q[1] + (p.z - q[1]) * 0.12);
        pool[i].intensity = dawn ? 0 : 17 * smooth((28 - d) / 12);
      }
    },
  };
}
