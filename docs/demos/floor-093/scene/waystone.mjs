// 路石：和轉移門同一種石料，及腰高，立在每個轉移點旁邊（floors/floor-093/README.md「路石」、map.yaml 的 waystones）。
// 城裡六塊一開始就亮；城外三塊走到旁邊才慢慢亮起來；眠櫻庭門前那塊不會亮，被樹根纏住。只是立在那裡，轉移的規則在 core/journey.mjs。
import * as THREE from 'three';
import { STOPS } from './floor-plan.mjs';
import { limb, merge, V } from '../core/build.mjs';
import { sin, cos, PI, hypot, abs, hash, mix, min } from '../core/math.mjs';

const AWAY = 2.2, // 離玩家出現的地方幾公尺
  WIDE = 0.5, // 擋路的半徑
  WAKE = 1.6; // 走到旁邊之後，幾秒完全亮起來
// 沒有亮的那一塊：庭門前，路的東側。它不是轉移點，所以不在 STOPS 裡
const DARK = { zone: 'avenue', x: 7, z: -430 };

// 一塊被摸得圓了的石頭：越往上越窄，前後扁一點
function rock(seed) {
  const rows = [0.31, 0.36, 0.345, 0.325, 0.315, 0.29, 0.24, 0.12],
    tall = 0.96 + hash(seed, 9) * 0.16,
    N = 11,
    P = [],
    I = [];
  rows.forEach((r, j) => {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * PI * 2,
        k = 1 + (hash(i + seed * 13, j) - 0.5) * 0.2 + (hash(i >> 1, seed * 5 + 1) - 0.5) * 0.14;
      P.push(sin(a) * r * k, (j / (rows.length - 1)) * tall + (hash(i, j + seed * 7) - 0.5) * 0.07, cos(a) * r * k * 0.74);
    }
  });
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < N; i++) {
      const a = j * N + i,
        b = j * N + ((i + 1) % N);
      I.push(a, b, a + N, b, b + N, a + N);
    }
  const top = P.length / 3;
  P.push(0, tall + 0.03, 0);
  for (let i = 0; i < N; i++) I.push((rows.length - 1) * N + i, (rows.length - 1) * N + ((i + 1) % N), top);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

// 刻痕：一個圓（門）和底下一道直線（路），兩面都有，磨得深淺不一。亮著的從刻痕裡滲出冰青的光，斷斷續續的，不是一圈霓虹燈
// uOn：0 是暗的，1 是全亮
const stone = (uT, uOn) => {
  const m = new THREE.MeshStandardMaterial({ color: '#737c9c', roughness: 0.92, metalness: 0.05 });
  m.onBeforeCompile = q => {
    Object.assign(q.uniforms, { uT, uOn });
    q.vertexShader = q.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vO, vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vWn = normalize(mat3(modelMatrix) * normal);');
    q.fragmentShader = q.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      uniform float uT, uOn; varying vec3 vO, vWn; float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + vec2(1., 1.)), f.x), f.y); }
      float carved(vec2 p){ p += (vec2(ns(p * 11.), ns(p * 11. + 7.)) - .5) * .022; float d = abs(length(p - vec2(0., .66)) - .12), l = max(abs(p.x), max(.17 - p.y, p.y - .48)), w = .006 + .011 * ns(p * 6. + 3.); return smoothstep(w + .008, w * .4, min(d, l)); }
      float shine(vec2 p){ return exp(-abs(length(p - vec2(0., .66)) - .12) * 13.) + exp(-max(abs(p.x), max(.17 - p.y, p.y - .48)) * 14.) * .8; }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      { float grain = ns(vO.xy * 9. + vO.z * 7.) * .6 + ns(vO.xy * 27.) * .4, cut = carved(vO.xy), snow = smoothstep(.45, .95, vWn.y) * smoothstep(.35, .65, grain);
        diffuseColor.rgb *= .72 + .5 * grain; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .80, 1.), snow * .75) * (1. - .7 * cut);
        totalEmissiveRadiance += mix(vec3(.012, .016, .035), (vec3(.34, .66, .95) * cut * (.12 + 1.25 * smoothstep(.30, .72, ns(vO.xy * 7. + 2.) * .7 + ns(vO.xy * 19.) * .3)) + vec3(.07, .20, .44) * shine(vO.xy) * (.25 + .5 * grain)) * (.84 + .16 * sin(uT * 1.1)), uOn); }`,
      );
  };
  m.customProgramCacheKey = () => 'waystone';
  return m;
};

// 石頭腳邊的一圈光。用加亮的方式疊上去，所以黑色就是看不見
const GLOW = '#143663';
const halo = () => {
  const pool = new THREE.MeshBasicMaterial({
    color: GLOW, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  pool.onBeforeCompile = q => {
    q.vertexShader = q.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xz;');
    q.fragmentShader = q.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vP;')
      .replace(
        '#include <opaque_fragment>',
        'float r = length(vP); outgoingLight *= exp(-r * r * 2.2) * smoothstep(1.6, .9, r);\n#include <opaque_fragment>',
      );
  };
  pool.customProgramCacheKey = () => 'waystone-pool';
  return pool;
};

// 給一張地圖插上它的路石。stage 是那張地圖的 build() 回傳的東西；擋路與每格更新接在原本的後面。awake：亮著的路石（代號的 Set，core/journey.mjs 填）
export function withStones(stage, zone, awake) {
  const uT = { value: 0 },
    group = new THREE.Group(),
    list = [],
    at0 = (x, z) => stage.stand?.(x, z) ?? 0,
    // 站得住：自己和四周半公尺，地圖都不會把人推開
    free = (x, z) =>
      [
        [0, 0],
        [WIDE, 0],
        [-WIDE, 0],
        [0, WIDE],
        [0, -WIDE],
      ].every(([a, b]) => {
        const p = stage.limit({ x: x + a, z: z + b });
        return abs(p.x - x - a) < 0.02 && abs(p.z - z - b) < 0.02;
      });
  group.name = 'waystones';
  for (const s of STOPS) {
    if (s.zone !== zone || s.sealed || s.id === 'plaza') continue; // 廣場用轉移門
    // yaw 0 朝北：從正前方往右、往左找，太正面會擋路
    const spot = [60, -60, 90, -90, 125, -125, 160, -160]
      .map(d => s.yaw - (d * PI) / 180)
      .map(a => ({ x: s.x - sin(a) * AWAY, z: s.z - cos(a) * AWAY }))
      .find(q => free(q.x, q.z));
    if (spot)
      list.push({
        id: s.id,
        ...spot,
        face: Math.atan2(s.x - spot.x, s.z - spot.z),
        lit: !s.visit || awake.has(s.id),
        visit: !!s.visit,
      });
    else console.warn('[floor-093] 路石找不到地方立：' + s.id);
  }
  if (zone === DARK.zone) list.push({ id: 'court', x: DARK.x, z: DARK.z, face: -PI / 2 + 0.5, lit: false });
  const on = stone(uT, { value: 1 }),
    off = stone(uT, { value: 0 }),
    pool = halo(),
    waking = [], // 走到旁邊才亮的，還沒全亮
    disc = new THREE.CircleGeometry(1.6, 24).rotateX(-PI / 2);
  list.forEach((s, i) => {
    const later = s.visit && !s.lit,
      uOn = { value: s.lit ? 1 : 0 },
      m = new THREE.Mesh(rock(i + zone.length), later ? stone(uT, uOn) : s.lit ? on : off),
      y = at0(s.x, s.z);
    m.name = 'waystone-' + s.id;
    m.userData.uOn = uOn;
    m.position.set(s.x, y - 0.05, s.z);
    m.rotation.set((hash(i, 3) - 0.5) * 0.08, s.face, (hash(i, 5) - 0.5) * 0.1);
    group.add(m);
    if (s.lit || later) {
      const g = new THREE.Mesh(disc, later ? halo() : pool);
      if (later) {
        g.visible = false;
        g.material.color.setScalar(0);
        waking.push({ s, uOn, g });
      }
      g.position.set(s.x, y + 0.045, s.z);
      g.renderOrder = 1;
      group.add(g);
    } else {
      // 樹根從門那邊爬過來，纏住它
      const l = [0, 1, 2].map(k => {
        const a = k * 2.1;
        return {
          g: limb(
            Array.from({ length: 6 }, (_, j) => {
              const t = j / 5,
                r = mix(0.95, 0.27, Math.min(1, t * 1.8)),
                q = a + t * 3.4;
              return V(sin(q) * r, t * (0.45 + 0.2 * k), cos(q) * r * 0.8);
            }),
            0.075,
            0.03,
            14,
            5,
            k,
          ),
        };
      });
      const o = new THREE.Mesh(merge(l), new THREE.MeshStandardMaterial({ color: '#4a4c66', roughness: 1 }));
      o.position.set(s.x, y - 0.04, s.z);
      group.add(o);
    }
  });
  stage.scene.add(group);
  const { limit, update } = stage;
  return Object.assign(stage, {
    stones: list,
    limit(p) {
      const q = limit(p);
      for (const s of list) {
        const dx = q.x - s.x,
          dz = q.z - s.z,
          d = hypot(dx, dz);
        if (d >= WIDE) continue;
        q.x = s.x + (d ? dx / d : 1) * WIDE;
        q.z = s.z + (d ? dz / d : 0) * WIDE;
      }
      return q;
    },
    update(o) {
      uT.value = o.clock;
      for (const w of waking) {
        if (!awake.has(w.s.id) || w.uOn.value === 1) continue;
        w.s.lit = w.g.visible = true;
        w.uOn.value = min(1, w.uOn.value + o.dt / WAKE);
        w.g.material.color.set(GLOW).multiplyScalar(w.uOn.value);
      }
      return update(o);
    },
  });
}
