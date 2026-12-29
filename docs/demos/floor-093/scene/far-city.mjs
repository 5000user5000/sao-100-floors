// 從櫻花山看到的守誓騎士城：積霜的屋頂、暖廳的尖塔、高爐的煙囪、一整圈城牆，窗光和街燈排出街道的樣子；再過去是櫻並木道。
// 原本山腳回頭只有一片平板的牆，礦口平台（高五十公尺）往下看什麼都沒有。
// 只有外形：建築一次畫完，燈火一次。場景的霧在一百多公尺外就把東西全吃掉，所以這裡不用它，只借它的顏色自己算遠近。
// 房子照街道讓開，不是城裡真的那幾棟。
import * as THREE from 'three';
import { CITY, SHAPES, LAMPS, TREES, FURNACE, PORTAL, LOOK } from './castle-map.mjs';
import { NOISE, uN2 } from '../core/noise.mjs';
import { merge, at } from '../core/build.mjs';
import { sin, cos, PI, hypot, abs, max, floor, hash } from '../core/math.mjs';

const rgb = (r, g, b) => new THREE.Color().setRGB(r, g, b),
  // 夜裡與天亮：石牆、鋼、屋瓦、櫻花、積霜；haze 是最遠的地方有幾成變成霧色
  TONE = {
    night: {
      wall: rgb(0.05, 0.075, 0.14),
      steel: rgb(0.046, 0.08, 0.215),
      tile: rgb(0.1, 0.15, 0.27),
      bloom: rgb(0.62, 0.36, 0.6),
      snow: 'vec3(.44, .6, .94)', haze: 0.42,
    },
    dawn: {
      wall: rgb(0.17, 0.13, 0.145),
      steel: rgb(0.2, 0.17, 0.25),
      tile: rgb(0.2, 0.16, 0.18),
      bloom: rgb(0, 0, 0),
      snow: 'vec3(.74, .62, .6)', haze: 0.6,
    },
  };
// 著色器分得出這是什麼：寫在 uv 裡，合併的時候會跟著走
const [HOUSE, RING, BLOOM] = [0, 1, 2];
const inStreet = (x, z, m) =>
  SHAPES.some(s => (s.r ? hypot(x - s.x, z - s.z) < s.r + m : x > s.x0 - m && x < s.x1 + m && z > s.z0 - m && z < s.z1 + m));

// gap：西側門兩旁各幾公尺的牆不畫，那一段櫻花山自己蓋，有細節
export function createFarCity({ dawn = false, low = false, gap = 0 }) {
  const T = TONE[dawn ? 'dawn' : 'night'],
    list = [],
    dots = [], // [x, y, z, 大小, 顏色]
    add = (g, m, c, kind = HOUSE) => {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(kind), 2));
      list.push({ g, m, c });
    },
    box = (w, h, d, x, y, z, ry, c, kind) =>
      add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), at(x, y, z, 0, ry), c, kind),
    cone = (r, h, x, y, z, c, n = 6) => add(new THREE.ConeGeometry(r, h, n).translate(0, h / 2, 0), at(x, y, z), c),
    tube = (r0, r1, h, x, y, z, c, n = 8, kind = HOUSE) =>
      add(new THREE.CylinderGeometry(r1, r0, h, n, 1, true).translate(0, h / 2, 0), at(x, y, z), c, kind),
    // 雙坡屋頂：屋脊沿著長邊
    gable = (w, h, d, x, y, z, ry) => {
      const [a, b] = [w / 2, d / 2],
        [s0, s1, n1, n0] = [
          [-a, 0, b],
          [a, 0, b],
          [a, 0, -b],
          [-a, 0, -b],
        ],
        [r0, r1] = [
          [-a, h, 0],
          [a, h, 0],
        ],
        g = new THREE.BufferGeometry(),
        P = [s0, s1, r1, s0, r1, r0, n1, n0, r0, n1, r0, r1, s1, n1, r1, n0, s0, r0].flat();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.computeVertexNormals();
      add(g, at(x, y, z, 0, ry), T.tile);
    };
  const PINK = [1, 0.5, 0.66],
    BLUE = [0.4, 0.62, 1],
    GOLD = [1, 0.62, 0.28],
    window = (x, y, z, i) => dots.push([x, y, z, 1.5 + hash(i, 5), dawn ? GOLD : hash(i, 9) < 0.42 ? PINK : BLUE]);

  // 房子：一棵棵種樹那樣試，和街道、別的房子都不重疊
  const homes = [];
  for (let i = 0; i < 1500 && homes.length < (low ? 130 : 230); i++) {
    const a = hash(i, 1) * PI * 2,
      r = Math.sqrt(hash(i, 2)) * (CITY.r - 14),
      x = cos(a) * r,
      z = CITY.z + sin(a) * r,
      w = 9 + hash(i, 3) * 6,
      d = 7.5 + hash(i, 4) * 3;
    if (inStreet(x, z, 5.5) || hypot(x + 30, z - 234) < 25 || hypot(x - FURNACE.x, z - FURNACE.z) < 13) continue;
    if (homes.some(([X, Z, R]) => hypot(X - x, Z - z) < (R + w) * 0.56)) continue;
    homes.push([x, z, w]);
    const h = 8 + hash(i, 6) * 7,
      top = 4 + hash(i, 10) * 3.5,
      // 靠街的房子面向街，其他的朝著城中心
      ry = floor(hash(i, 7) * 2) * (PI / 2) + (hash(i, 8) - 0.5) * 0.5;
    box(w, h, d, x, 0, z, ry, T.wall);
    gable(w + 0.8, top, d + 1, x, h, z, ry);
    if (hash(i, 11) < 0.16) {
      tube(1.6, 1.5, h + 8, x + w * 0.3, 0, z, T.wall, 6);
      cone(2.1, 6.5, x + w * 0.3, h + 8, z, T.tile);
    }
    for (let j = 0; j < 4; j++) {
      if (hash(i, 20 + j) > 0.72) continue;
      // 牆上的多半被前一排的屋頂擋住，所以閣樓的老虎窗也亮著
      const u = (hash(i, 30 + j) - 0.5) * w * 0.8,
        roof = j < 2 ? 0.2 + 0.3 * hash(i, 40 + j) : 0,
        v = (j % 2 ? 1 : -1) * ((d / 2 + 0.5) * (1 - roof) + 0.6);
      window(
        x + u * cos(ry) + v * sin(ry),
        roof ? h + top * roof + 0.6 : h * (0.45 + 0.4 * hash(i, 40 + j)),
        z - u * sin(ry) + v * cos(ry),
        i * 7 + j,
      );
    }
  }
  // 暖廳：全城最高的房子，彩窗朝南
  box(17, 16.5, 34, -30, 0, 232, 0, T.wall);
  gable(35, 11, 18, -30, 16.5, 232, PI / 2);
  tube(9.5, 9.5, 16.5, -30, 0, 249, T.wall);
  cone(10.4, 13, -30, 16.5, 249, T.tile, 8);
  for (const [x, z, h] of [
    [-38.6, 216, 27],
    [-21.4, 216, 27],
    [-30, 214, 36],
  ]) {
    tube(2.6, 2.3, h, x, 0, z, T.wall);
    cone(3.3, 12, x, h, z, T.tile);
  }
  for (let i = 0; i < 5; i++) dots.push([-37 + i * 3.5, 9, 259, 3.4, dawn ? GOLD : [0.62, 0.42, 1]]);
  // 高爐與煙囪：全城唯一的火
  box(8, 12, 10, FURNACE.x, 0, FURNACE.z, 0, T.steel);
  tube(2.2, 1.5, 24, FURNACE.x - 1, 0, FURNACE.z, T.steel);
  if (!dawn) dots.push([FURNACE.x - 1, 25, FURNACE.z, 9, [1, 0.42, 0.14]], [FURNACE.x + 5, 9, FURNACE.z, 16, [0.5, 0.17, 0.05]]);
  // 街燈；轉移門的藍光
  if (!dawn) {
    for (const [x, z] of LAMPS) dots.push([x, 4, z, 2.1, [0.5, 0.9, 1]]);
    dots.push([PORTAL.x, 9, PORTAL.z, 30, [0.07, 0.17, 0.3]]);
  }
  const puff = (x, y, z, s) =>
    add(new THREE.IcosahedronGeometry(1, 0).scale(s, s * 0.62, s), at(x, y, z, 0, hash(x, z) * 6), T.bloom, BLOOM);
  // 打贏之後花落盡了，遠遠的只剩枝條，看不到
  if (!dawn) {
    for (const [x, z, s] of TREES) puff(x, 5.4 * s, z, 4.6 * s);
    // 並木道：兩排櫻樹往北
    for (let z = 108, i = 0; z > -230; z -= low ? 11 : 6, i++)
      for (const e of [-1, 1])
        puff(
          e * (6 + hash(i, e + 3) * 5),
          5.2 + hash(i, e + 6) * 2.6,
          z + (hash(i, e + 12) - 0.5) * 7,
          2.8 + hash(i, e + 9) * 3.2,
        );
  }

  // 城牆：一段段接成一圈，牆垛、塔樓。南邊較低，是望台那一段
  const N = 88,
    long = (PI * 2 * CITY.r) / N;
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * PI * 2,
      [x, z] = [cos(a) * CITY.r, CITY.z + sin(a) * CITY.r],
      h = sin(a) > 0.955 ? LOOK : 15;
    if (x > 150 || (x < 0 && abs(z - CITY.z) < gap)) continue;
    box(long + 0.3, h, 4, x, 0, z, PI / 2 - a, T.steel, RING);
    if (!low || i % 2)
      for (let j = 0; j < 4; j++) {
        const t = (j - 1.5) * long * 0.25;
        box(1.7, 1.2, 0.7, x - sin(a) * t + cos(a) * 1.7, h, z + cos(a) * t + sin(a) * 1.7, PI / 2 - a, T.steel, RING);
      }
    if (i % 8 === 1 && h > 10) {
      tube(4.6, 4.2, 21, x, 0, z, T.steel, 8, RING);
      cone(5.2, 9, x, 21, z, T.tile, 8);
    }
  }
  for (const z of [122, 518])
    for (const e of [-1, 1]) {
      box(5, 21, 7, e * 6.6, 0, z, 0, T.steel, RING);
      cone(3.6, 10, e * 6.6, 21, z, T.tile, 4);
    }

  const root = new THREE.Group(),
    uHaze = { value: new THREE.Color() },
    uPx = { value: 1 },
    stone = new THREE.Mesh(
      merge(list),
      new THREE.ShaderMaterial({
        vertexColors: true, uniforms: { uN2, uHaze },
        vertexShader:
          'varying vec3 vW, vN, vC; varying float vK; void main(){ vW = position; vN = normal; vC = color; vK = uv.x; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
        // 光從北邊天上的極光來；朝上的面積霜；城牆與塔每三公尺一道接縫；城裡的燈把低處映亮一點
        fragmentShader:
          NOISE +
          `uniform vec3 uHaze; varying vec3 vN, vC; varying float vK; void main(){ float ring = step(abs(vK - 1.), .5), pink = step(1.5, vK); vec3 n = normalize(vN); float far = length(cameraPosition - vW), a = n2(vW.xz * .3 + vW.y * .2), b = n2(vW.xz * 1.1 + vW.y);
          vec3 k = vC * (.62 + .4 * n.y + .5 * max(0., dot(n, normalize(vec3(-.35, .1, -1.)))) + .3 * (a - .5));
          k *= mix(1., .35 + 1.1 * b, pink);
          k = mix(k, ${T.snow}, (1. - pink) * smoothstep(.3, .9, n.y) * smoothstep(.3, .62, a * .65 + b * .35) * .78);
          float seam = abs(fract(vW.y / 3.) - .5), line = fwidth(vW.y / 3.); k += ${T.snow} * .3 * smoothstep(.5 - max(.03, line), .5, seam) * smoothstep(.35, .0, line) * step(abs(n.y), .3) * ring;
          k += ${dawn ? 'vec3(0.)' : 'vec3(.03, .07, .13)'} * exp(-vW.y * .1) * step(length(vW.xz - vec2(0., ${CITY.z.toFixed(1)})), 196.);
          gl_FragColor = vec4(mix(k, uHaze, smoothstep(60., 900., far) * ${T.haze.toFixed(2)} * (1. - ring * .3)), 1.); }`,
      }),
    ),
    lights = new THREE.Points(
      new THREE.BufferGeometry(),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx },
        vertexShader:
          'attribute vec3 aC; attribute float aS; uniform float uPx; varying vec3 vC; void main(){ vC = aC; vec4 v = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = max(3.6, aS * 2.1 * clamp(420. / -v.z, .8, 2.4)) * uPx; }',
        fragmentShader:
          'varying vec3 vC; void main(){ float r = length(gl_PointCoord * 2. - 1.), a = smoothstep(1., .0, r); gl_FragColor = vec4(vC * (a * a * 1.3 + exp(-r * r * 9.) * 2.2) * step(r, 1.), 1.); }',
      }),
    ),
    put = (k, list, n) => lights.geometry.setAttribute(k, new THREE.Float32BufferAttribute(list, n));
  put(
    'position',
    dots.flatMap(d => d.slice(0, 3)),
    3,
  );
  put(
    'aC',
    dots.flatMap(d => d[4]),
    3,
  );
  put(
    'aS',
    dots.map(d => d[3]),
    1,
  );
  // 點的大小跟著畫面高度，手機和 4K 看起來一樣
  lights.onBeforeRender = r => (uPx.value = max(0.8, r.domElement.height / 720));
  // 霧色跟著天空走，每格照抄
  stone.onBeforeRender = (r, scene) => scene.fog && uHaze.value.copy(scene.fog.color);
  stone.name = 'far-city';
  lights.name = 'far-city-lights';
  root.add(stone, lights);
  return root;
}
