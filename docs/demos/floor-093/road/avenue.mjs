// 櫻並木道的場景（本機試做）。座標沿用樓層座標：東 +x、北 -z。北城門在 z = 120，庭門在 z = -444。
import * as THREE from 'three';
import {
  sin,
  cos,
  PI,
  min,
  max,
  abs,
  hypot,
  clamp,
  mix,
  smooth,
  hash as hz,
  slots,
  closest,
  lehmer,
} from '../core/math.mjs';
import {
  V, at, merge, limb, canvas, materials, barkMap, bloomMaterial, bloomCard, treeShapes, shadeBlooms, paving, starDust, gem, halos,
} from '../core/build.mjs';
import { NOISE, uN2 } from '../core/noise.mjs';
import { GL, LAMP, DRIFT } from '../core/look.mjs';
import { stones } from '../core/stone.mjs';
import { tile } from '../core/tile.mjs';
import { quality } from '../core/env.mjs';
export { smooth };
// 平面放在 road-map.mjs，小地圖也讀那一份
import { ROAD, LEAKS, GORGE, CLEARINGS, FORECOURT, open, gap, along, frostAt } from './road-map.mjs';
import { buildGate } from '../scene/court-gate.mjs';
export { ROAD, LEAKS, GORGE, CLEARINGS, open, along } from './road-map.mjs';

const warmth = z => max(...LEAKS.map(l => 1 - smooth(abs(z - l) / 26)));

export const BLOOM = { low: { tree: 0.5, fall: 0.4 }, mid: { tree: 1, fall: 1 }, high: { tree: 1.3, fall: 1.35 } }; // 選單的花瓣密度：樹上的花、飄落的花瓣。「中」是層主試玩過的量

export function buildAvenue({ env }) {
  const scene = new THREE.Group(),
    L = ROAD.from - ROAD.to,
    midZ = (ROAD.from + ROAD.to) / 2;
  let seed = 93120;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    rr = (a, b) => a + rnd() * (b - a);
  const put = (g, m, name) => {
    const o = new THREE.Mesh(g, m);
    if (name) o.name = name;
    scene.add(o);
    return o;
  };
  // 材質與另外三張地圖共用（core/build.mjs）
  const mats = materials({ env }),
    { std, uT, uDim, uFocus, seeThrough } = mats,
    black = mats.black({ skin: 'plate', size: 4.4 }),
    boulder = mats.soil('rock', { color: '#171b23', size: 4.5, light: 0.42 }),
    // 裂谷那一段的地面挖開
    hole = half =>
      `if (vW.z > ${GORGE.to.toFixed(1)} && vW.z < ${GORGE.from.toFixed(1)} && abs(vW.x) < ${half.toFixed(1)}) discard;`;
  /* ---------- 地面：石板路、路旁積霜的花瓣、更外面的凍土 ---------- */
  // 黑鋼板霧黑、不反光；反光的是板上結的薄冰，所以極光只映在冰上
  const slabs = paving(rnd);
  if (stones().street) slabs.repeat.set((ROAD.half * 2) / 3.7, L / 3.7);
  else slabs.repeat.set(1, L / 14);
  put(new THREE.PlaneGeometry(ROAD.half * 2, L).rotateX(-PI / 2).translate(0, 0.02, midZ), mats.ice(slabs), 'road');
  const drift = canvas(512, 512, (g, w, h) => {
    g.fillStyle = DRIFT.base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const t = rnd();
      g.fillStyle =
        t < 0.55
          ? `rgba(${DRIFT.petal},${rr(0.25, 0.8)})`
          : t < 0.85
            ? `rgba(${DRIFT.frost},${rr(0.2, 0.7)})`
            : `rgba(${DRIFT.dark},${rr(0.2, 0.5)})`;
      g.beginPath();
      g.ellipse(rr(0, w), rr(0, h), rr(2.5, 7), rr(1.6, 4.2), rr(0, 3), 0, 7);
      g.fill();
    }
  });
  drift.repeat.set(1, 1);
  // 有圖就用圖：一張 1.7 公尺見方，一片花瓣約七公分。大塊的深淺由雜訊給，才看不出重複
  const fallen = tile('petals'),
    sheet = fallen ? 1.7 : 5;
  // 積到腳踝
  const bank = (x, z) => {
    const d = abs(x) - ROAD.half;
    return d < 0
      ? 0
      : 0.16 * smooth(d / 1.4) * (1 + 0.5 * sin(z * 0.31 + x) + 0.35 * sin(z * 0.83 - x * 2)) + max(0, d - 7) * 0.05;
  };
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(16, L, 16, 280).rotateX(-PI / 2).translate(s * (ROAD.half + 8), 0, midZ),
      p = g.attributes.position,
      uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      p.setY(i, bank(p.getX(i), p.getZ(i)));
      uv.setXY(i, p.getX(i) / sheet, p.getZ(i) / sheet);
    }
    g.computeVertexNormals();
    const m = mats.emit(
      std(fallen ? '#d9d2e6' : '#c9cadf', { map: fallen ?? drift, roughness: 1 }),
      `${hole(60)} ${fallen ? 'diffuseColor.rgb *= mix(.55, 1.12, smoothstep(.2, .8, n2(vW.xz * .31) * .6 + n2(vW.xz * 1.3) * .4));' : ''} { float a = n2(vec2(vW.x * .16 + sin(vW.z * .05 + uT * .1) * 1.2, vW.z * .05 - uT * .07)), b = n2(vec2(vW.x * .5 + uT * .05, vW.z * .11 + uT * .06)); totalEmissiveRadiance += diffuseColor.rgb * mix(${GL.cool}, ${GL.deep}, smoothstep(.35, .75, n2(vW.xz * .05 + uT * .03))) * smoothstep(.38, .85, a * .7 + b * .3) * 1.1 * uDim; }`,
      'w-drift' + (fallen ? 'P' : ''),
    );
    put(g, m, 'drift');
  }
  // 遠景地面往外緩升，擋住地平線下方：不擋的話會露出天幕外緣以外、跟塔鐘走的真實天空（白天是亮的）
  {
    const g = new THREE.PlaneGeometry(4400, 4800, 44, 48).rotateX(-PI / 2).translate(0, 0, midZ),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const d = max(0, hypot(p.getX(i), max(0, abs(p.getZ(i) - midZ) - L / 2)) - 60);
      p.setY(i, -0.12 + d * 0.035);
    }
    g.computeVertexNormals();
    put(g, mats.soil('frost', { size: 9, first: hole(58), tag: 'cut' }), 'ground');
  }

  /* ---------- 暖管：沿路西側往北，接頭處漏熱 ---------- */
  const px = -(ROAD.half + 0.75),
    pipe = [{ g: new THREE.CylinderGeometry(0.34, 0.34, L, 10).rotateX(PI / 2).translate(px, 0.28, midZ) }];
  for (let z = ROAD.from - 6; z > ROAD.to + 4; z -= 12) {
    pipe.push(
      { g: new THREE.CylinderGeometry(0.45, 0.45, 0.5, 10).rotateX(PI / 2).translate(px, 0.28, z) },
      { g: new THREE.BoxGeometry(1, 0.3, 0.34).translate(px, 0.06, z) },
    );
  }
  put(merge(pipe), black, 'warm-pipe');
  const STEAM = 14,
    steamG = new THREE.InstancedBufferGeometry();
  steamG.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  steamG.setIndex([0, 1, 2, 0, 2, 3]);
  {
    const a = new Float32Array(LEAKS.length * STEAM * 4);
    LEAKS.forEach((z, i) => {
      for (let k = 0; k < STEAM; k++) a.set([px + rr(-0.3, 0.3), z + rr(-1.6, 1.6), k / STEAM, rnd()], (i * STEAM + k) * 4);
    });
    steamG.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4));
    steamG.instanceCount = LEAKS.length * STEAM;
  }
  const steam = put(
    steamG,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT },
      vertexShader: `attribute vec4 aS; uniform float uT; varying vec2 vP; varying float vA;
    void main(){ float k = fract(uT * .11 + aS.z + aS.w * .3), s = mix(.7, 3.4, k); vec4 c = viewMatrix * vec4(aS.x + k * (1.2 + aS.w), .5 + k * 3.4, aS.y + sin(uT * .5 + aS.w * 9.) * k, 1.); vP = position.xy * 2.; vA = smoothstep(0., .12, k) * pow(1. - k, 1.6) * smoothstep(1.5, 5., -c.z) * exp(c.z * .012); c.xy += position.xy * s; gl_Position = projectionMatrix * c; }`,
      fragmentShader:
        'varying vec2 vP; varying float vA; void main(){ gl_FragColor = vec4(vec3(.52, .56, .64), pow(max(0., 1. - length(vP)), 1.6) * vA * .34); }',
    }),
    'steam',
  );
  steam.frustumCulled = false;
  steam.renderOrder = 1;

  /* ---------- 櫻樹：四種樹形，枝條往路中央伸，合成一條花的隧道 ---------- */
  const bark = barkMap(rnd);
  const wood = std('#a39aa6', { map: bark, emissive: '#2b2a33', emissiveIntensity: 0.5 }),
    shapes = treeShapes({ rnd, kinds: 4, reach: 2.3, low: quality.low });
  const bloomMat = bloomMaterial(rnd);
  const card = bloomCard();
  const CHUNK = 47,
    chunks = Array.from({ length: Math.ceil(L / CHUNK) }, () => ({ trees: [[], [], [], []], blooms: [] })),
    q = V(0, 0, 0),
    grove = [],
    blocks = [];
  let trees = 0;
  for (const s of [-1, 1])
    for (let z = ROAD.from - 9 - (s > 0 ? 5 : 0); z > ROAD.to + 9; z -= rr(9.4, 11)) {
      // 庭門前的樹照樣算過一遍，只是不種：亂數的順序不變，路上其他的樹就一棵都不會動
      const bare = z < FORECOURT[0];
      if (!bare && open(z)) continue;
      const n = Math.floor(rnd() * 4),
        k = along(z),
        w = warmth(z),
        size = rr(0.9, 1.12) * mix(0.95, 1.22, k),
        x = s * (ROAD.half + rr(2.2, 3)),
        m = at(x, bank(x, z), z, 0, (s > 0 ? PI : 0) + rr(-0.35, 0.35), 0, size),
        c = bare ? { trees: [[], [], [], []], blooms: [] } : chunks[min(chunks.length - 1, Math.floor((ROAD.from - z) / CHUNK))];
      c.trees[n].push(m);
      if (!bare) {
        trees++;
        grove.push([x, z, size]);
      }
      const per = 2.6 + 3.2 * k + 3.4 * w; // 越往北、越靠近漏熱處，花越多
      for (const t of shapes[n].tips)
        for (let i = 0; i < per; i++) {
          if (per - i < 1 && rnd() > per - i) break;
          q.set(t.x + rr(-1.1, 1.1), t.y + rr(-0.34, 0.5), t.z + rr(-1.1, 1.1)).applyMatrix4(m);
          if (abs(q.x) < 2.6 && q.y < 4) continue;
          c.blooms.push(at(q.x, q.y, q.z, rr(-0.35, 0.35), rr(0, 3), rr(0, 6.3), rr(1.05, 1.85)));
        }
      // 垂枝
      if (rnd() < 0.35 + 0.5 * k) {
        const t = shapes[n].tips[Math.floor(rnd() * shapes[n].tips.length)];
        q.set(t.x, t.y, t.z).applyMatrix4(m);
        const len = rr(1, 2.6),
          X = q.x,
          Y = q.y,
          Z = q.z;
        if (abs(X) > 2.2)
          for (let y = 0; y < len; y += 0.42)
            c.blooms.push(at(X + sin(y * 2) * 0.1, Y - y, Z, 0, rr(0, 3), 0, mix(0.85, 0.45, y / len)));
      }
    }
  // 越往北花上的霜越厚，淡紫粉慢慢變成庭門那種藍白
  const cold = new THREE.Color(),
    chill = (o, list) =>
      list.forEach((m, i) => {
        const k = frostAt(m.elements[14]);
        if (!k) return;
        o.getColorAt(i, cold);
        o.setColorAt(i, cold.setRGB(cold.r * mix(1, 0.68, k), cold.g * mix(1, 1.06, k), cold.b * mix(1, 1.24, k)));
      });
  seeThrough(wood, 3.6);
  seeThrough(bloomMat);
  let cards = 0;
  // 以前樹每 47 公尺、每種樹形各一批，剛出城門一格光樹和花就要畫 45 批（2026-12-25 改成 7 批）。
  // 樹：整條路每種樹形一批，在不在鏡頭裡由 core/cull.mjs 逐棵挑。花不能逐片挑，每兩段合成一批（四段的話，背後和霧裡的也跟著畫）
  const canopy = [],
    GROUP = 2;
  shapes.forEach(({ g, far }, n) => {
    const list = chunks.flatMap(c => c.trees[n]);
    if (!list.length) return;
    const o = new THREE.InstancedMesh(g, wood, list.length);
    list.forEach((m, i) => o.setMatrixAt(i, m));
    o.userData.far = far;
    o.name = 'trees';
    scene.add(o);
  });
  for (let from = 0; from < chunks.length; from += GROUP) {
    // [先後, 矩陣]：先後是在自己那一段排第幾成。照這個排，不管畫幾成，每一段少掉的花都和分開畫的時候一樣
    const all = [];
    let n = 0;
    for (const c of chunks.slice(from, from + GROUP)) {
      const own = c.blooms.length;
      if (!own) continue;
      n += own;
      // 路正上方的花排後面，選「少」時先拿掉，頭頂就露出極光；「多」加的花接在最後
      const list = c.blooms
        .map((m, i) => [hz(i, own) + (abs(m.elements[12]) < 5 ? 0.7 : 0), m])
        .sort((a, b) => a[0] - b[0])
        .map(e => e[1]);
      for (let i = 0; i < Math.floor(own * (BLOOM.high.tree - 1)); i++) {
        const m = list[Math.floor(hz(i, 7) * own)].clone(),
          e = m.elements;
        e[12] += (hz(i, 11) - 0.5) * 1.5;
        e[13] += hz(i, 13) * 0.8;
        e[14] += (hz(i, 17) - 0.5) * 1.5;
        list.push(m);
      }
      list.forEach((m, i) => all.push([i / own, m]));
    }
    if (!n) continue;
    const list = all.sort((a, b) => a[0] - b[0]).map(e => e[1]),
      o = new THREE.InstancedMesh(card, bloomMat, list.length);
    list.forEach((m, i) => o.setMatrixAt(i, m));
    shadeBlooms(o, list, m => (m.elements[13] - 3.1) / 4);
    chill(o, list);
    o.computeBoundingSphere();
    o.count = n;
    o.name = 'blooms';
    scene.add(o);
    cards += n;
    canopy.push([o, n]);
  }

  /* ---------- 路外的黑鋼岩：擋住視線，也說明走不出去 ---------- */
  {
    const N = 230,
      o = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), boulder, N);
    for (let i = 0; i < N; i++) {
      const s = i % 2 ? 1 : -1;
      let z = ROAD.from - 4 - (i / N) * (L - 8);
      if (gap(z)) z = z > (GORGE.from + GORGE.to) / 2 ? GORGE.from + 2 : GORGE.to - 2;
      o.setMatrixAt(
        i,
        at(s * rr(12.5, 17), rr(-0.2, 0.5), z, rr(0, 3), rr(0, 3), rr(0, 3), V(rr(1.2, 2.8), rr(0.9, 2.6), rr(1.6, 3.4))),
      );
    }
    o.name = 'rocks';
    o.frustumCulled = false;
    scene.add(o);
  }

  /* ---------- 黑鋼：燈架、護欄、騎士像、裂谷橋、拱架 ---------- */
  const solid = [],
    lamps = [];
  const box = (l, w, h, d, x, y, z, ry = 0) => l.push({ g: new THREE.BoxGeometry(w, h, d), m: at(x, y, z, 0, ry) });
  for (let z = 104, i = 0; z > -436; z -= 18, i++)
    if (!gap(z)) lamps.push([(i % 2 ? 1 : -1) * (i % 2 ? ROAD.half + 0.55 : ROAD.half + 1.75), z, i]);
  for (const [x, z] of lamps) {
    const s = x > 0 ? 1 : -1;
    box(solid, 0.5, 0.3, 0.5, x, 0.15, z);
    box(solid, 0.16, 3.5, 0.16, x, 1.9, z);
    box(solid, 0.1, 0.1, 1.1, x, 3.6, z);
    box(solid, 1.05, 0.1, 0.1, x - s * 0.45, 3.6, z);
    box(solid, 0.07, 0.55, 0.07, x - s * 0.9, 3.3, z);
    for (const d of [-0.17, 0.17]) box(solid, 0.05, 0.62, 0.05, x - s * 0.9 + d, 2.78, z);
    box(solid, 0.46, 0.07, 0.4, x - s * 0.9, 3.08, z);
    box(solid, 0.4, 0.06, 0.34, x - s * 0.9, 2.46, z);
  }
  const crystal = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.15).scale(1, 1.7, 1),
    gem(LAMP.core, 0.15),
    lamps.length,
  );
  lamps.forEach(([x, z], i) => crystal.setMatrixAt(i, at(x - (x > 0 ? 0.9 : -0.9), 2.76, z)));
  crystal.name = 'road-lamps';
  scene.add(crystal);
  // 晶石的光暈，和它照在路上的那一圈
  scene.add(
    halos({ mats, name: 'road-glow', list: lamps.map(([x, z]) => [x - (x > 0 ? 0.9 : -0.9), 2.76, z, 1.5, LAMP.light, 0.62]) }),
    halos({
      mats,
      flat: true, name: 'road-pools',
      list: lamps.map(([x, z]) => [x - (x > 0 ? 1.7 : -1.7), 0.05, z, 3.4, LAMP.light, 0.26]),
    }),
  );
  const pool = [0, 1].map(() => {
      const l = new THREE.PointLight(LAMP.light, 16, 13, 1.7);
      scene.add(l);
      return l;
    }),
    near = slots(pool.length); // 離人最近的幾盞燈
  // 騎士像：照黑鋼騎士人偶的樣子，高 4.6 m，拄著塔盾
  const statue = (x, z, ry, broken) => {
    const l = [],
      b = (w, h, d, X, Y, Z, r = 0) => l.push({ g: new THREE.BoxGeometry(w, h, d).rotateZ(r).translate(X, Y, Z) });
    b(2, 0.9, 1.7, 0, 0.45, 0);
    b(1.7, 0.25, 1.45, 0, 1, 0);
    for (const s of [-1, 1]) {
      b(0.42, 1.5, 0.5, s * 0.3, 1.85, 0);
      b(0.5, 0.3, 0.7, s * 0.3, 1.2, 0.08);
      b(0.36, 1.15, 0.4, s * 0.78, 3.2, 0.12, s * 0.14);
      b(0.62, 0.42, 0.66, s * 0.74, 3.86, 0, -s * 0.25);
    }
    b(1.15, 0.6, 0.66, 0, 2.7, 0);
    b(1.2, 1, 0.74, 0, 3.4, 0);
    if (!broken) {
      l.push({ g: new THREE.CylinderGeometry(0.26, 0.32, 0.62, 8).translate(0, 4.32, 0.02) });
      b(0.05, 0.5, 0.4, 0, 4.7, 0);
    }
    b(1.5, 2.5, 0.16, 0, 2.3, 0.62);
    b(0.12, 2.4, 0.1, 0, 2.3, 0.74);
    b(1.4, 0.12, 0.1, 0, 2.75, 0.74);
    const m = at(x, bank(x, z) - 0.1, z, 0, ry);
    for (const q of l) solid.push({ g: q.g, m });
    blocks.push([x, z, 1.15]);
  };
  [
    [-28, 0],
    [-46, 0],
    [-64, 1],
    [-82, 0],
  ].forEach(([z, br], i) => {
    statue(6.6, z, -PI / 2, br);
    statue(-7.2, z - 4, PI / 2, i === 1);
  });
  for (const s of [-1, 1]) {
    statue(s * 6.2, GORGE.from + 5, s * -0.5 + PI * 0, false);
    statue(s * 6.2, ROAD.to + 18, 0, false);
  }
  // 裂谷：兩側的岩壁、谷底發光的根線、黑鋼桁架橋
  const mid = (GORGE.from + GORGE.to) / 2,
    wide = GORGE.from - GORGE.to,
    cliff = mats.soil('rock', { color: '#10141b', size: 6, light: 0.34, side: THREE.DoubleSide, tag: 'two' });
  {
    const N = 96,
      o = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), boulder, N);
    for (let i = 0; i < N; i++) {
      const s = i % 2 ? 1 : -1,
        z = s > 0 ? GORGE.from + 0.9 : GORGE.to - 0.9,
        x = (Math.floor(i / 2) / (N / 2 - 1) - 0.5) * 112,
        r = i % 4 < 2;
      o.setMatrixAt(
        i,
        at(
          x + rr(-0.8, 0.8),
          abs(x) < 5 ? -3.6 : r ? -1.6 : -4,
          z + s * rr(0, 0.8),
          rr(0, 3),
          rr(0, 3),
          rr(0, 3),
          V(rr(2, 3), rr(1.6, 2.4), rr(1.5, 2)),
        ),
      );
    }
    o.frustumCulled = false;
    o.name = 'gorge-walls';
    scene.add(o);
    for (const s of [1, -1]) {
      const g = new THREE.PlaneGeometry(120, 12).translate(0, -6.02, 0);
      const m = new THREE.Mesh(g, cliff);
      m.position.z = s > 0 ? GORGE.from : GORGE.to;
      m.name = 'gorge-face';
      scene.add(m);
    }
    // 東西兩端的岩壁，不然會看穿到天空
    {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(wide + 4, 12.4).rotateY(PI / 2).translate(0, -5.9, mid), cliff);
      o.position.x = -59.8;
      const e = o.clone();
      e.position.x = 59.8;
      o.name = e.name = 'gorge-end';
      scene.add(o, e);
    }
    // 谷底：樹的主根一條條交錯著往城裡伸，表面有細細的光順著根流；光從根的下面透上來，上面浮一層薄霧
    // uDim 平常是 1，決鬥時壓到 0.28，打贏團長之後是 0.05：樹枯了，根的光也熄掉；決鬥時不必跟著暗
    const HUE =
        'vec3 hue(vec2 p){ return mix(vec3(.07, .62, .58), vec3(.36, .27, .9), smoothstep(.3, .7, n2(p * .06 + uT * .03))); }',
      sheet = (code, o = {}) =>
        new THREE.ShaderMaterial({
          ...o,
          uniforms: { uT, uN2, uDim },
          vertexShader:
            'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
          fragmentShader:
            NOISE +
            HUE +
            `uniform float uDim; void main(){ vec2 p = vW.xz; float edge = smoothstep(58., 20., abs(p.x)) * smoothstep(.06, .16, uDim); ${code} }`,
        }),
      floor = y => new THREE.PlaneGeometry(120, wide).rotateX(-PI / 2).translate(0, y, mid),
      own = lehmer(93097),
      roll = (a, b) => a + own() * (b - a),
      many = quality.low ? 11 : 17,
      strands = Array.from({ length: many }, (_, i) => {
        const thick = i % 4 === 0 ? roll(0.75, 1.05) : roll(0.28, 0.55),
          lane = ((i * 0.618) % 1) * (wide - 5) - (wide - 5) / 2,
          turn = roll(0, 6.3),
          bend = roll(0.8, 2.6);
        return {
          g: limb(
            Array.from({ length: 9 }, (_, k) => {
              const x = -62 + k * 15.5;
              return V(
                x,
                -9 + thick * 0.35 + (sin(k * 1.9 + turn * 3) * 0.5 + 0.5) * (thick > 0.7 ? 0.35 : 1.15),
                max(
                  GORGE.to + 1.4,
                  min(GORGE.from - 1.4, mid + lane + sin(k * 0.8 + turn) * bend + sin(k * 2.1 + turn * 2) * 0.7),
                ),
              );
            }),
            thick,
            thick * 0.7,
            quality.low ? 26 : 44,
            quality.low ? 6 : 8,
            i * 5 + 3,
          ),
        };
      });
    put(
      floor(-9),
      sheet(
        'float a = n2(p * vec2(.09, .16) + vec2(uT * .05, 0.)), b = n2(p * vec2(.24, .4) - vec2(uT * .09, uT * .02)), c = n2(p * vec2(.7, 1.3) + vec2(uT * .16, 0.)); gl_FragColor = vec4(vec3(.006, .012, .024) + hue(p) * (.025 + 1.5 * pow(a * .5 + b * .32 + c * .18, 3.4)) * edge, 1.);',
      ),
      'gorge-glow',
    );
    put(
      merge(strands),
      mats.emit(
        std('#a39aa6', { map: barkMap(own, 1, 30), roughness: 0.95, emissive: '#2b2a33', emissiveIntensity: 0.35 }),
        // 線：繞著根的角度加上雜訊，沿著根走才會彎；一段一段亮過去
        `{ vec3 wn = inverseTransformDirection(normal, viewMatrix); vec2 p = vW.xz; float turn = atan(wn.y, wn.z) * .95 + n2(vec2(vW.x * .16, vW.z * .3)) * 2.6, l = smoothstep(.055, .0, abs(fract(turn) - .5)), run = pow(n2(vec2(vW.x * .28 + uT * 1.1, floor(turn) * 3.7)), 2.); l *= smoothstep(.12, .45, dot(wn, normalize(cameraPosition - vW)));
        vec3 c = mix(vec3(.07, .62, .58), vec3(.36, .27, .9), smoothstep(.3, .7, n2(p * .06 + uT * .03))); totalEmissiveRadiance += (c * (l * (.16 + run * 2.2) + smoothstep(.35, -.7, wn.y) * .3) + vec3(.4, .7, .7) * l * run * run) * smoothstep(58., 20., abs(p.x)) * smoothstep(.06, .16, uDim); }`,
        'gorge-root',
      ),
      'gorge-roots',
    );
    put(
      floor(-6.4),
      sheet(
        'float m = smoothstep(.4, .85, n2(p * .07 + vec2(uT * .06, 0.)) * .6 + n2(p * .19 - vec2(uT * .09, uT * .03)) * .4); gl_FragColor = vec4(hue(p) * m * .07 * edge, 1.);',
        { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
      ),
      'gorge-mist',
    );
    const glow = new THREE.PointLight('#54e0bd', 120, 26, 1.4);
    glow.position.set(0, -5, mid);
    scene.add(glow);
    for (const s of [-1, 1]) {
      const X = s * (ROAD.half + 0.02);
      box(solid, 0.3, 0.5, wide + 3, X, -0.2, mid);
      box(solid, 0.14, 0.14, wide + 1, X, 1.15, mid);
      box(solid, 0.1, 0.08, wide + 1, X, 0.62, mid);
      for (let z = GORGE.to; z <= GORGE.from + 0.1; z += 3.5) {
        box(solid, 0.2, 1.35, 0.2, X, 0.55, z);
        solid.push({
          g: new THREE.BoxGeometry(0.16, 4.4, 0.16),
          m: at(s * (ROAD.half - 0.9), -2, z + 1.75, s % 2 ? 0.66 : -0.66, 0, s * 0.4),
        });
      }
    }
    for (let z = GORGE.to; z <= GORGE.from + 0.1; z += 3.5) box(solid, ROAD.half * 2, 0.4, 0.24, 0, -0.32, z);
    box(solid, 1.1, 9, 1.6, -2.4, -4.9, mid);
    box(solid, 1.1, 9, 1.6, 2.4, -4.9, mid);
    box(solid, 6.4, 0.7, 1.8, 0, -0.8, mid);
    for (const z of [GORGE.from + 0.6, GORGE.to - 0.6]) {
      for (const s of [-1, 1]) {
        box(solid, 0.7, 6.4, 0.9, s * 3.95, 3.1, z);
        box(solid, 1, 0.4, 1.2, s * 3.95, 6.3, z);
      }
      box(solid, 8.6, 0.5, 0.5, 0, 5.7, z);
      box(solid, 8.6, 0.16, 0.2, 0, 4.9, z);
    }
  }
  // 拱架：北段的第二條暖管走在頭上，早就冷了，細根沿著它垂下來
  const ribs = [];
  for (let z = -268; z > -430; z -= 16) if (!open(z)) ribs.push(z);
  for (const z of ribs) {
    for (const s of [-1, 1]) {
      box(solid, 0.32, 4.6, 0.42, s * 4.75, 2.2, z);
      solid.push({ g: new THREE.BoxGeometry(0.3, 3.1, 0.4), m: at(s * 3.75, 5.35, z, 0, 0, s * 0.74) });
    }
    box(solid, 5.6, 0.34, 0.42, 0, 6.35, z);
  }
  solid.push(
    { g: new THREE.CylinderGeometry(0.3, 0.3, 40, 10).rotateX(PI / 2), m: at(1.6, 6.8, -289) },
    { g: new THREE.CylinderGeometry(0.3, 0.3, 66, 10).rotateX(PI / 2), m: at(1.6, 6.8, -367) }, // 到第 6 具空甲為止，不擋住庭門
  );
  // 路上的關卡：每具空甲守著一道黑鋼門柱
  for (const z of [79, -16, -111, -206, -301, -396])
    for (const s of [-1, 1]) {
      box(solid, 0.55, 3.4, 0.55, s * 4.05, 1.6, z);
      box(solid, 0.8, 0.22, 0.8, s * 4.05, 3.36, z);
      box(solid, 0.34, 0.5, 0.34, s * 4.05, 3.7, z);
    }
  // 第四版加的黑鋼。用 hz 取亂數，不動到上面櫻花的配置
  const bar = (a, b, w, d = w) => {
    const v = b.clone().sub(a),
      len = v.length();
    solid.push({
      g: new THREE.BoxGeometry(w, len, d),
      m: new THREE.Matrix4().compose(
        a.clone().add(b).multiplyScalar(0.5),
        new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), v.normalize()),
        V(1, 1, 1),
      ),
    });
  };
  // 路緣與護欄：護欄就在走得到的邊界上，說明為什麼走不出去
  for (const [a, b] of [
    [ROAD.from, GORGE.from],
    [GORGE.to, ROAD.to],
  ]) {
    const len = a - b,
      m = (a + b) / 2;
    for (const s of [-1, 1]) {
      box(solid, 0.24, 0.2, len, s * (ROAD.half + 0.06), 0.07, m);
      for (const [y, w] of [
        [1.12, 0.16],
        [0.66, 0.09],
      ])
        box(solid, w, w * 0.8, len, s * 9.5, y + bank(9.5, 0), m);
    }
    for (let z = a - 2; z > b + 1; z -= 4)
      for (const s of [-1, 1]) {
        const y = bank(9.5, z);
        box(solid, 0.22, 1.5, 0.22, s * 9.5, y + 0.6, z);
        solid.push({ g: new THREE.ConeGeometry(0.2, 0.4, 4).rotateY(PI / 4), m: at(s * 9.5, y + 1.54, z) });
      }
  }
  // 櫻樹的支架：老櫻的枝條太重，用黑鋼撐著；樹根也箍了一圈
  for (const [x, z, k] of grove) {
    const s = Math.sign(x),
      X = s > 0 ? 4.75 : -5.15,
      y = bank(X, z),
      h = 3.5 * k;
    for (const d of [-1, 1]) bar(V(X, y - 0.1, z + d * 0.95), V(X - s * 0.12, h, z + d * 0.3), 0.13, 0.16);
    bar(V(X - s * 0.12, h, z - 1.1), V(X - s * 0.12, h, z + 1.1), 0.17, 0.2);
    bar(V(X - s * 0.05, y + 1.1, z - 0.75), V(X - s * 0.05, y + 1.1, z + 0.75), 0.09);
    bar(V(X - s * 0.12, h - 0.05, z), V(x, h - 0.5, z), 0.12);
    solid.push({ g: new THREE.CylinderGeometry(0.62, 0.7, 0.26, 8, 1, true), m: at(x, bank(x, z) + 0.5, z, 0, 0, 0, k) });
  }
  // 頭上的大桁架：樓層的鋼骨露出地面，跨過整條路，襯在極光前面
  const arch = z => {
    const R = 14.5,
      H = 13.2,
      n = 14,
      P = (i, k) => {
        const a = (i / n) * PI;
        return V(cos(a) * (R + k), -1 + sin(a) * (H + k), z);
      };
    for (let i = 0; i < n; i++) {
      bar(P(i, 0.8), P(i + 1, 0.8), 0.42, 0.7);
      bar(P(i, -0.8), P(i + 1, -0.8), 0.3, 0.5);
      bar(P(i, i % 2 ? 0.8 : -0.8), P(i + 1, i % 2 ? -0.8 : 0.8), 0.16, 0.2);
      bar(P(i, 0.8), P(i, -0.8), 0.2, 0.24);
    }
    for (const s of [-1, 1]) box(solid, 3.4, 2.2, 2.4, s * R, 0.5, z);
  };
  const arches = [98, 50, 2, -58, -98, -186, -231, -321, -352, -412];
  arches.forEach(arch);
  // 東側的高架桁架：城牆的鋼骨往北延伸，跨過裂谷
  {
    const X = 20.5,
      top = 11.6,
      low = 9.4;
    for (const y of [top, low]) for (const d of [-0.9, 0.9]) box(solid, 0.3, 0.34, L, X + d, y, midZ);
    for (let z = ROAD.from, i = 0; z > ROAD.to + 3; z -= 4, i++) {
      for (const d of [-0.9, 0.9]) bar(V(X + d, i % 2 ? top : low, z), V(X + d, i % 2 ? low : top, z - 4), 0.16);
      bar(V(X - 0.9, top, z), V(X + 0.9, top, z), 0.16);
      if (i % 5 === 0) {
        const f = gap(z) ? -10 : -1;
        for (const d of [-1, 1]) bar(V(X + d * 1.9, f, z), V(X + d * 0.8, low, z), 0.42);
        if (f === -1) bar(V(X - 1.5, 3.4, z), V(X + 1.5, 3.4, z), 0.24);
      }
    }
  }
  // 盾碑：塔盾插在路旁，沒有名字
  const stele = (x, z) => {
    const y = bank(x, z),
      ry = (x > 0 ? -1 : 1) * (PI / 2 - 0.25) + (hz(z) - 0.5) * 0.16,
      m = at(x, y, z, 0, ry, (hz(z, 3) - 0.5) * 0.12),
      b = (w, h, d, X, Y, Z) => solid.push({ g: new THREE.BoxGeometry(w, h, d).translate(X, Y, Z), m });
    const f = new THREE.Shape(
      [
        [-0.62, 2.1],
        [0, 2.4],
        [0.62, 2.1],
        [0.62, 0.5],
        [0.3, -0.3],
        [-0.3, -0.3],
        [-0.62, 0.5],
      ].map(p => new THREE.Vector2(...p)),
    );
    solid.push({
      g: new THREE.ExtrudeGeometry(f, {
        depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 1,
      }),
      m,
    });
    b(0.09, 2.3, 0.08, 0, 1.15, 0.2);
    b(1.1, 0.1, 0.08, 0, 1.62, 0.2);
    blocks.push([x, z, 0.7]);
  };
  for (const [a, b] of [
    [60, 8],
    [-178, -196],
    [-352, -384],
  ])
    for (let z = a; z >= b; z -= 5.2)
      for (const s of [-1, 1])
        if (!lamps.some(l => l[0] * s > 0 && abs(l[1] - z) < 1.2) && !grove.some(t => t[0] * s > 0 && abs(t[1] - z) < 1.7))
          stele(s > 0 ? 4.8 : -5.5, z);
  // 外露的黑鋼礦柱：一叢一叢從凍土裡斜著長出來
  for (let i = 0, z = 112; z > ROAD.to + 8; z -= 13, i++) {
    if (z < GORGE.from + 5 && z > GORGE.to - 5) continue;
    const s = i % 2 ? 1 : -1,
      big = open(z) ? 1.3 : 1;
    for (let k = 0; k < 6; k++) {
      const X = s * (12.6 + hz(i, k) * 4.6),
        Z = z + (hz(i, k + 9) - 0.5) * 7,
        h = (3 + hz(i, k + 20) * 6) * big,
        w = 0.5 + hz(i, k + 30) * 0.6;
      if (hypot(X - 12.6, Z + 238) < 5) continue;
      solid.push(
        {
          g: new THREE.CylinderGeometry(w * 0.72, w, h, 6).translate(0, h * 0.5 - 0.6, 0),
          m: at(X, 0, Z, (hz(i, k + 40) - 0.5) * 0.5, hz(k, i) * 3, -s * hz(i, k + 50) * 0.32),
        },
        {
          g: new THREE.ConeGeometry(w * 0.72, w * 0.9, 6).translate(0, h - 0.6 + w * 0.45, 0),
          m: at(X, 0, Z, (hz(i, k + 40) - 0.5) * 0.5, hz(k, i) * 3, -s * hz(i, k + 50) * 0.32),
        },
      );
    }
  }
  seeThrough(black);
  put(merge(solid), black, 'black-steel');

  /* ---------- 極光：從天幕垂下來的發光根線 ---------- */
  // 近看是一條條的線，遠看連成光幕。居民以為是極光；越往北越密
  const curtain = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uT, uN2, uCalm: { value: 0 } },
    vertexShader: `attribute vec3 aC; varying vec2 vUv; varying vec3 vC, vW; uniform float uT; void main(){ vUv = uv; vC = aC; vec3 p = position; p.x += sin(uT * .22 + position.z * .12 + aC.x * 9.) * (.4 + uv.y * 1.1); p.z += cos(uT * .17 + position.x * .1 + aC.x * 5.) * .7; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader:
      NOISE.replace('varying vec3 vW;', '') +
      `varying vec3 vW; varying vec2 vUv; varying vec3 vC; void main(){ float x = vUv.x * vC.y, w = n2(vec2(x * .5 + uT * .06, vC.x * 31.)), a = 0.; for (int i = 0; i < 2; i++) { float k = float(i), c = floor(x * (3. + k * 4.)), r = h2(vec2(c, vC.x * 77. + k)), fw = fwidth(x) * (3. + k * 4.), d = abs(fract(x * (3. + k * 4.)) - .5 - (r - .5) * .5), bottom = r * .3, wd = .12 + k * .08; a += mix(smoothstep(wd + fw, 0., d) * wd / (wd + fw * .6), wd * .7, smoothstep(.35, .9, fw)) * step(.35, r) * smoothstep(bottom, bottom + .1, vUv.y) * (.55 + .45 * sin(uT * (.4 + r) + r * 40. - vUv.y * 5.)); }
      a = a * (.35 + w) + w * w * .26 * smoothstep(.1, .5, vUv.y); a *= smoothstep(1., .72, vUv.y) * smoothstep(0., .08, vUv.x) * smoothstep(1., .92, vUv.x); float dist = length(vW - cameraPosition); a *= exp(-dist * .0125) * smoothstep(3., 9., dist);
      vec3 c = mix(vec3(.16, .95, .72), vec3(.56, .34, 1.), smoothstep(.25, .95, vUv.y + (w - .5) * .5)); gl_FragColor = vec4(c * a * vC.z, 1.); }`,
  });
  {
    const g = [],
      C = [];
    const add = (x0, z0, x1, z1, y, h, power, n = 14) => {
      const p = new THREE.PlaneGeometry(1, 1, n, 1),
        q = p.attributes.position,
        len = hypot(x1 - x0, z1 - z0),
        id = rnd();
      for (let i = 0; i < q.count; i++) {
        const u = q.getX(i) + 0.5,
          b = sin(u * PI * 2.3 + id * 6) * 1.8,
          nx = -(z1 - z0) / len,
          nz = (x1 - x0) / len;
        q.setXYZ(i, mix(x0, x1, u) + nx * b, y + (q.getY(i) + 0.5) * h, mix(z0, z1, u) + nz * b);
        C.push(id, len, power);
      }
      g.push({ g: p });
    };
    for (let z = 96, i = 0; z > -440; z -= 27, i++) {
      const k = along(z),
        s = i % 2 ? 1 : -1;
      add(s * rr(15, 19), z, s * rr(19, 26), z - rr(20, 30), rr(1, 3), rr(24, 32), mix(0.8, 1.15, k));
      add(-s * rr(17, 21), z - 8, -s * rr(22, 27), z - 30, 2, 28, mix(0.75, 1.05, k));
    }
    for (const [a, b] of CLEARINGS) {
      const m = (a + b) / 2;
      add(-20, m - 5, 18, m - 11, 11, 24, 1.15, 22);
      add(16, m + 12, 24, m - 14, 1.5, 30, 1.1);
      add(-17, m + 9, -25, m - 13, 1.5, 30, 1);
    }
    // 落線處：一整束根線扎進路旁的地裡
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * PI;
      add(12.6 - cos(t) * 1.5, -238 - sin(t) * 1.5, 12.6 + cos(t) * 1.5, -238 + sin(t) * 1.5, 0.2, 34, 1.5, 6);
    }
    for (const z of ribs) add(-2.5, z + 0.3, 2.5, z + 0.3, 4.5, 2, 0.8, 8);
    for (const z of arches) if (open(z)) for (const x of [-7.5, 7.5]) add(x - 3, z, x + 3, z, 5.5, 6.5, 0.9, 8); // 大桁架上垂下來的根線
    const m = merge(g);
    m.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3));
    const o = put(m, curtain, 'root-aurora');
    o.frustumCulled = false;
    o.renderOrder = 1;
    const spot = new THREE.PointLight('#5ce8c4', 70, 22, 1.5);
    spot.position.set(9.5, 2.4, -238);
    scene.add(spot);
    const ring = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI * 2;
      ring.push({
        g: new THREE.BoxGeometry(0.4, 2.6, 0.5),
        m: at(12.6 + cos(a) * 2.6, 0.9, -238 + sin(a) * 2.6, sin(a) * 0.35, 0, -cos(a) * 0.35),
      });
    }
    put(merge(ring), black, 'thread-well');
  }

  /* ---------- 頭頂的大光幕：一道道往北流，全部匯向巨櫻 ---------- */
  const river = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT, uN2, uDim },
    vertexShader: `attribute vec2 aR; uniform float uT; varying vec2 vUv; varying vec2 vR; varying float vD; varying vec3 vW2;
    void main(){ vUv = uv; vR = aR; vec3 p = position; float k = smoothstep(0., .25, uv.x) * smoothstep(1., .7, uv.x); p.x += (sin(p.z * .021 + uT * .10 + aR.x * 17.) * 15. + sin(p.z * .057 - uT * .16 + aR.x * 5.) * 5.) * k; p.y += sin(p.z * .017 + uT * .07 + aR.x * 9.) * 5. * k; vD = length(p - cameraPosition); vW2 = cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader:
      NOISE.replace('varying vec3 vW;', '') +
      `uniform float uDim; varying vec2 vUv, vR; varying float vD; varying vec3 vW2; void main(){ float x = vUv.x * 620., y = vUv.y, fine = smoothstep(260., 60., vD);
      float fold = n2(vec2(x * .035 - uT * .09, vR.x * 40.)), ray = mix(.5, n2(vec2(x * .55 + uT * .12, vR.x * 70.)), .35 + .65 * fine), foot = .05 + .14 * n2(vec2(x * .09 + uT * .1, vR.x * 20.));
      float a = smoothstep(foot - .05, foot + .05, y) * (exp(-(y - foot) * 3.4) + .1) * smoothstep(1., .6, y) * (.22 + fold * fold * 1.7) * (.35 + ray * 1.1);
      a *= smoothstep(0., .05, vUv.x) * smoothstep(1., .93, vUv.x) * smoothstep(14., 45., vD) * mix(1., 1.9, smoothstep(150., 320., -vW2.z)) ;
      vec3 c = mix(${GL.veilA}, ${GL.veilB}, smoothstep(.12, .62, y + (fold - .5) * .3)); gl_FragColor = vec4(c * a * vR.y * mix(.45, 1., uDim), 1.); }`,
  });
  {
    const g = [],
      R = [];
    [
      [-58, 34, 46, 0.75],
      [-27, 40, 42, 1],
      [6, 47, 44, 0.85],
      [34, 38, 44, 1],
      [66, 33, 48, 0.75],
    ].forEach(([x, y, h, power], i) => {
      const q = new THREE.PlaneGeometry(1, 1, 150, 1),
        p = q.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const u = p.getX(j) + 0.5;
        p.setXYZ(j, x * mix(1, 0.22, smooth(u)), y + (p.getY(j) + 0.5) * h, mix(170, -640, u));
        R.push(hz(i, 77), power);
      }
      g.push({ g: q });
    });
    const m = merge(g);
    m.setAttribute('aR', new THREE.Float32BufferAttribute(R, 2));
    scene.add(
      starDust({
        mats,
        rnd,
        wide: 70, power: 1.6,
        count: quality.low ? 3200 : 7000,
        clouds: quality.low ? 4 : 7,
        path: t => [sin(t * 6 + 1) * 44, 172 - 50 * (t - 0.4) ** 2, ROAD.from + 220 - t ** 1.2 * (L + 760)],
      }),
    );
    const o = put(m, river, 'aurora-river');
    o.frustumCulled = false;
  }

  /* ---------- 北城門與城牆 ---------- */
  {
    const l = [],
      z = ROAD.from + 3,
      box = (w, h, d, x, y, Z = z) => l.push({ g: new THREE.BoxGeometry(w, h, d).translate(x, y, Z) });
    for (const s of [-1, 1]) {
      box(76, 15, 4, s * 43.5, 7.5);
      box(78, 1, 5.2, s * 43.5, 15.4);
      box(4.4, 21, 6.4, s * 6.6, 10.5);
      box(5.4, 1.2, 7.4, s * 6.6, 21);
      for (let i = 0; i < 8; i++) box(0.7, 15, 5, s * (14 + i * 9), 7.5);
      for (let i = 0; i < 26; i++) box(1.5, 1.4, 1, s * (10 + i * 2.8), 16.4, z - 1.8);
      box(4.1, 8.6, 0.4, s * 2.15, 4.3, z + 1.6); // 關上的門：試做不進城
      for (let i = 0; i < 4; i++) box(0.2, 8.6, 0.3, s * (0.45 + i * 1.15), 4.3, z + 1.3);
    }
    box(9, 5.5, 4, 0, 11.4);
    box(10, 0.8, 5, 0, 14.6);
    put(merge(l), black, 'north-gate');
    const lamp = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.42).scale(1, 1.6, 1), gem(LAMP.core, 0.42), 12);
    for (let i = 0; i < 12; i++) {
      const s = i % 2 ? 1 : -1,
        n = Math.floor(i / 2);
      lamp.setMatrixAt(i, n ? at(s * (9.5 + n * 9), 6.2, z - 2.6) : at(s * 6.6, 5.6, z - 3.6));
    }
    lamp.name = 'crystal-lamps';
    scene.add(lamp);
    const light = new THREE.PointLight(LAMP.light, 60, 34, 1.6);
    light.position.set(0, 6, z - 6);
    scene.add(light);
  }

  /* ---------- 眠櫻庭的大門：羽翼、雙劍、根壁與樹冠（gate.mjs） ---------- */
  const gate = buildGate({ z0: ROAD.to, env, rnd, uT, uDim, bark, black, card, low: quality.low });
  scene.add(gate.root);

  return {
    scene,
    info: { trees, cards },
    gate,
    props: [
      ...grove.map(([x, z]) => ({ x, z, r: 0.5, kind: 'tree' })),
      ...lamps.map(([x, z]) => ({ x, z, r: 0.15, kind: 'steel' })),
    ],
    update(clock, z = 0, dim = 1, focus = null) {
      if (focus) uFocus.value.copy(focus);
      uT.value = clock;
      uDim.value = dim;
      gate.update(clock, z - ROAD.to);
      closest(near, lamps, l => abs(l[1] - z + 4));
      for (let i = 0; i < pool.length; i++) {
        const { d, q } = near[i];
        pool[i].position.set(q[0] - (q[0] > 0 ? 1.1 : -1.1), 2.7, q[1]);
        pool[i].intensity = 16 * smooth((26 - d) / 10);
      }
    },
    setBloom(k) {
      for (const [o, n] of canopy) o.count = min(o.instanceMatrix.count, Math.floor(n * (BLOOM[k]?.tree ?? 0)));
    },
    // 擋路：回傳修正後的位置。暖管、路邊與門都擋得住人；空甲由 duel.mjs 處理
    limit(p) {
      p.x = clamp(p.x, -ROAD.side, ROAD.side);
      p.z = clamp(p.z, ROAD.to + 1.4, ROAD.from - 1.6);
      if (p.x < px + 0.75 && p.x > px - 0.75) p.x = p.x > px ? px + 0.75 : px - 0.75; // 暖管跨不過去，繞著走
      // 騎士像與盾碑
      for (let i = 0; i < blocks.length; i++) {
        const x = blocks[i][0],
          z = blocks[i][1],
          r = blocks[i][2],
          dx = p.x - x,
          dz = p.z - z,
          d = hypot(dx, dz);
        if (d < r + 0.3) {
          const k = (r + 0.3) / (d || 1);
          p.x = d ? x + dx * k : x - Math.sign(x) * (r + 0.3);
          p.z = z + dz * k;
        }
      }
      const a = GORGE.from + 0.4,
        b = GORGE.to - 0.4;
      // 裂谷只有橋上能走
      if (p.z < a && p.z > b && abs(p.x) > GORGE.half) {
        const side = abs(p.x) - GORGE.half,
          edge = min(a - p.z, p.z - b);
        if (side < edge) p.x = Math.sign(p.x) * GORGE.half;
        else p.z = a - p.z < p.z - b ? a : b;
      }
      return p;
    },
    height: (x, z) => (gap(z) ? 0 : bank(x, z)),
  };
}
