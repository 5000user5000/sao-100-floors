// 樓層外緣的雲海（README「南城牆望台」）。底下一層霧，上面一排排立著的雲堆，近的擋住遠的，慢慢往旁邊飄。用在南門外的平台與眠櫻庭的北緣。
// 從望台和護欄邊幾乎是平著看出去，把圖鋪在水平面上會被壓成一條條，像水面，所以用立著的。
// 雲堆的圖是 tools/land-tex/cloud.py 算出來的，只有明暗與輪廓，顏色在這裡上。沒有載到圖就只剩那層霧。
import * as THREE from 'three';
import { NOISE, uN2 } from '../core/build.mjs';
import { tile } from '../core/tile.mjs';
import { sin, cos, hash } from '../core/math.mjs';

// 顏色：暗部、中間、亮部、遠方的霧；最後兩個是極光映在雲上的光。夜裡與天亮各一套
const NIGHT = [
    [0.045, 0.06, 0.11],
    [0.16, 0.215, 0.335],
    [0.47, 0.58, 0.76],
    [0.078, 0.1, 0.165],
    [0, 0.11, 0.125],
    [0.075, 0.04, 0.16],
  ],
  DAWN = [
    [0.2, 0.16, 0.2],
    [0.52, 0.4, 0.4],
    [1, 0.82, 0.66],
    [0.5, 0.4, 0.37],
    [0, 0, 0],
    [0, 0, 0],
  ],
  NAMES = ['dark', 'mid', 'lit', 'haze', 'glowA', 'glowB'],
  vec = a => `vec3(${a.map(v => v.toFixed(3)).join(', ')})`,
  // uMood：x 天亮了多少，y 天色收暗了多少（團長把極光收走的時候）
  palette = night =>
    NAMES.map((n, i) => `vec3 ${n} = mix(${vec(night[i])}, ${vec(DAWN[i])}, uMood.x) * (1. - .88 * uMood.y);`).join(' '),
  // 南門外：離平台多遠、這一排幾朵。由遠到近排好，半透明的疊起來才對
  SOUTH = [
    [2350, 11],
    [1750, 11],
    [1280, 11],
    [930, 11],
    [670, 11],
    [480, 11],
    [345, 10],
    [245, 10],
    [170, 9],
    [112, 8],
    [66, 8],
    [30, 6],
  ];

// 以 (x, z) 為圓心，從 edge 公尺外開始，朝 turn（0 是南）左右各張開 half 弧度。
// base：雲底的高度；wide：離 d 公尺的雲一朵多寬；mist：底下要不要鋪霧，far 是霧鋪到多遠
export function createCloudSea({
  uT,
  low = false,
  dawn = false,
  x = 0,
  z = 320,
  edge = 222,
  far = 2660,
  base = -58,
  half = 1.3,
  turn = 0,
  rows = SOUTH,
  mist = true,
  night = NIGHT,
  wide = d => 62 + d * 0.21,
  uMood = { value: new THREE.Vector2(dawn ? 1 : 0, 0) },
}) {
  const root = new THREE.Group(),
    colors = palette(night),
    f = v => v.toFixed(2);
  root.name = 'cloud-sea';
  // 霧：越遠越亮，接到地平線
  if (mist) {
    const P = [],
      I = [],
      N = 40;
    for (const [r, y] of [
      [edge - 8, base - 30],
      [edge + 6, base],
      [far, base],
    ])
      for (let j = 0; j <= N; j++) {
        const a = turn + (j / N - 0.5) * 2 * half;
        P.push(x + sin(a) * r, y, z + cos(a) * r);
      }
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < N; j++) {
        const k = i * (N + 1) + j,
          n = k + N + 1;
        I.push(k, n, k + 1, k + 1, n, n + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    root.add(
      new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          uniforms: { uT, uN2, uMood },
          vertexShader:
            'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
          fragmentShader:
            NOISE +
            `uniform vec2 uMood; void main(){ ${colors} float away = length(vW - cameraPosition), n = n2(vW.xz * .011 + uT * .01) * .6 + n2(vW.xz * .034 - uT * .014) * .4; gl_FragColor = vec4(mix(mix(dark, mid * .88, n), haze, smoothstep(80., 1500., away)), 1.); }`,
        }),
      ),
    );
  }
  const map = tile('cloud');
  if (map) {
    const A = [],
      B = [];
    rows.forEach(([d, count], i) => {
      const n = low ? Math.ceil(count * 0.7) : count;
      for (let k = 0; k < n; k++) {
        const a = ((k + 0.5 + (hash(i * 7.3 + 1, k) - 0.5) * 0.8) / n - 0.5) * 2 * half,
          r = edge + d * (0.9 + 0.22 * hash(k, i * 3.1 + 2)),
          // 近的只用矮的兩種，不要擋住視野；高的雲塔放在兩百公尺外
          tall = d > 200 && hash(k * 1.7, i + 9) < 0.3,
          cell = tall ? (hash(k, i + 4) < 0.5 ? 0 : 2) : hash(k + 3, i) < 0.5 ? 1 : 3,
          w = wide(d) * (0.85 + 0.5 * hash(i, k + 5)) * (low ? 1.2 : 1) * (tall ? 1 : 1.18);
        A.push(a, r, w, hash(k + 11, i) < 0.5 ? -1 : 1);
        // 圖上第幾格（左下角）、亮度、飄多快（公尺／秒）
        B.push(cell % 2, cell < 2 ? 1 : 0, 0.86 + 0.24 * hash(i + 2, k * 3.3), 1.1 + 1.1 * hash(k * 5, i));
      }
    });
    const q = new THREE.PlaneGeometry(1, 0.5).translate(0, 0.25, 0),
      g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', q.attributes.position);
    g.setAttribute('uv', q.attributes.uv);
    g.setIndex(q.index);
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4));
    g.instanceCount = A.length / 4;
    const o = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uT, uN2, uMood, uCloud: { value: map } },
        vertexShader: `uniform float uT; attribute vec4 aA, aB; varying vec2 vUv; varying vec3 vK; varying vec2 vP;
        void main(){ float a = mod(aA.x + uT * aB.w / aA.y + ${f(half)}, ${f(half * 2)}) - ${f(half)}, b = a + ${turn.toFixed(4)}; vec3 c = vec3(${f(x)} + sin(b) * aA.y, ${f(base)}, ${f(z)} + cos(b) * aA.y);
          vec2 to = normalize(cameraPosition.xz - c.xz); vec3 p = c + vec3(to.y, 0., -to.x) * position.x * aA.z + vec3(0., position.y * aA.z, 0.);
          vUv = (vec2(aA.w > 0. ? uv.x : 1. - uv.x, uv.y) * vec2(.98, .97) + vec2(.01, .015) + aB.xy) * .5; vK = vec3(aB.z, smoothstep(${f(half)}, ${f(half - 0.14)}, abs(a)), length(c - cameraPosition)); vP = p.xz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
        fragmentShader:
          NOISE.replace('varying vec3 vW;', '') +
          `uniform sampler2D uCloud; uniform vec2 uMood; varying vec2 vUv; varying vec3 vK; varying vec2 vP; void main(){ vec4 t = texture2D(uCloud, vUv); if (t.a < .01) discard; ${colors} float v = t.r * vK.x;
          vec3 c = mix(dark, mid, smoothstep(.02, .5, v)); c = mix(c, lit, smoothstep(.42, 1.05, v) * .85);
          c += mix(glowA, glowB, n2(vP * .004 - uT * .01)) * smoothstep(.35, .75, n2(vP * .0055 + uT * .013)) * v;
          gl_FragColor = vec4(mix(c, haze, smoothstep(120., 2300., vK.z) * .82), t.a * vK.y); }`,
      }),
    );
    // 最遠的東西，要比花瓣、燈暈、人的影子與光環（-1）這些半透明的先畫
    o.renderOrder = -2;
    o.name = 'cloud-banks';
    root.add(o);
  }
  for (const o of root.children) o.frustumCulled = false;
  return root;
}
