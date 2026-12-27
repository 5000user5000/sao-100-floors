// 花海機偶的骨架和動作。外置模型沒有骨架，載入以後依關節位置綁上十一根骨頭，姿勢由這裡計算。
// 尺寸以身高為一。模型面向 +z，左手在 +x 那一側。
import { T } from './kit.js';

const { sin, cos, min, max, abs, exp, floor, PI } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
// 左右對稱的關節和蒙皮用的膠囊。每根膠囊是兩端和半徑，頂點歸最近的那根。
// edge 是這一段手臂的內側界線，界線以內的裙甲和腰不跟著手動。
const both = (name, parent, at, caps, edge = null) => [
  { name: name + 'L', parent: parent.endsWith('*') ? parent.slice(0, -1) + 'L' : parent, at, caps, edge },
  { name: name + 'R', parent: parent.endsWith('*') ? parent.slice(0, -1) + 'R' : parent, at: [-at[0], at[1], at[2]], caps: caps.map(([a, b, r]) => [[-a[0], a[1], a[2]], [-b[0], b[1], b[2]], r]), edge },
];
const plans = {
  puppet: [
    { name: 'hips', parent: null, at: [0, 0.34, -0.05], caps: [] },
    { name: 'torso', parent: 'hips', at: [0, 0.37, -0.055], caps: [[[0, 0.42, -0.055], [0, 0.58, -0.055], 0.128]] },
    { name: 'head', parent: 'torso', at: [0, 0.655, -0.055], caps: [[[0, 0.75, -0.055], [0, 0.95, -0.05], 0.15]] },
    ...both('arm', 'torso', [0.114, 0.592, -0.055], [[[0.118, 0.588, -0.055], [0.172, 0.488, -0.045], 0.03]]),
    ...both('fore', 'arm*', [0.172, 0.485, -0.045], [[[0.176, 0.478, -0.04], [0.236, 0.375, 0.005], 0.03], [[0.24, 0.36, 0.01], [0.456, 0.005, 0.212], 0.03]]),
    ...both('leg', 'hips', [0.078, 0.33, -0.055], [[[0.078, 0.31, -0.055], [0.09, 0.215, -0.05], 0.035]]),
    ...both('shin', 'leg*', [0.092, 0.2, -0.05], [[[0.092, 0.185, -0.05], [0.1, 0.02, 0], 0.045]]),
  ],
  shears: [
    { name: 'hips', parent: null, at: [0, 0.6, -0.02], caps: [[[-0.06, 0.52, -0.04], [0.06, 0.52, -0.04], 0.12], [[0, 0.4, -0.1], [0, 0.56, -0.09], 0.1]] },
    { name: 'torso', parent: 'hips', at: [0, 0.625, -0.01], caps: [[[0, 0.66, -0.01], [0, 0.78, -0.02], 0.075], [[0.11, 0.73, -0.03], [0.18, 0.89, -0.03], 0.05], [[-0.11, 0.73, -0.03], [-0.18, 0.89, -0.03], 0.05]] },
    { name: 'head', parent: 'torso', at: [0, 0.835, -0.01], caps: [[[0, 0.88, -0.01], [0, 0.97, -0.02], 0.085]] },
    ...both('arm', 'torso', [0.1, 0.765, -0.02], [[[0.108, 0.75, -0.02], [0.136, 0.645, -0.018], 0.036]], (y) => 0.062 + (0.765 - y) * 0.27),
    ...both('fore', 'arm*', [0.138, 0.628, -0.018], [[[0.142, 0.615, -0.015], [0.205, 0.522, 0.015], 0.034], [[0.2, 0.5, 0.025], [0.3, 0.42, 0.05], 0.075], [[0.3, 0.42, 0.05], [0.46, 0.18, 0.12], 0.04]], (y) => min(0.15, 0.105 + (0.6 - y) * 0.9)),
    // 兩條腿和裙襬是一整塊，靠紅線滑輪吊著滑行，不分左右。
    { name: 'leg', parent: 'hips', at: [0, 0.46, -0.02], caps: [[[0, 0.38, 0], [0, 0.3, 0], 0.07]] },
    { name: 'shin', parent: 'leg', at: [0, 0.29, -0.01], caps: [[[0.02, 0.28, 0.01], [0.03, 0.02, 0.05], 0.06], [[-0.01, 0.28, -0.02], [0, 0.03, -0.09], 0.06]] },
  ],
};
// 手臂的方向以肩膀到武器尖端為準。
const tips = { puppet: [0.456, 0.005, 0.212], shears: [0.46, 0.18, 0.12] };

const p = new T.Vector3(),
  a = new T.Vector3(),
  b = new T.Vector3();
function away(caps) {
  let best = Infinity;
  for (const [u, v, r] of caps) {
    a.fromArray(u);
    b.fromArray(v).sub(a);
    const t = clamp(p.clone().sub(a).dot(b) / b.lengthSq());
    best = min(best, a.addScaledVector(b, t).distanceTo(p) - r);
  }
  return best;
}
// 甲片、鏈子這類零碎的小塊各自是分開的。整塊跟著同一根骨頭，才不會被兩根骨頭扯成一條絲。
function unite(geo, ids, weights, limit) {
  const pos = geo.attributes.position,
    list = geo.index.array,
    spots = new Map(),
    seat = new Uint32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const k = pos.getX(i).toFixed(4) + ',' + pos.getY(i).toFixed(4) + ',' + pos.getZ(i).toFixed(4);
    if (!spots.has(k)) spots.set(k, spots.size);
    seat[i] = spots.get(k);
  }
  const up = Uint32Array.from({ length: spots.size }, (_, i) => i),
    top = (i) => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    };
  for (let i = 0; i < list.length; i += 3) {
    const r = top(seat[list[i]]);
    up[top(seat[list[i + 1]])] = r;
    up[top(seat[list[i + 2]])] = r;
  }
  const parts = new Map();
  for (let i = 0; i < pos.count; i++) {
    const r = top(seat[i]);
    if (!parts.has(r)) parts.set(r, []);
    parts.get(r).push(i);
  }
  for (const part of parts.values()) {
    if (part.length > limit) continue;
    const votes = new Map();
    for (const i of part) votes.set(ids[i * 4], (votes.get(ids[i * 4]) ?? 0) + 1);
    if (votes.size < 2) continue;
    const [win] = [...votes].sort((x, y) => y[1] - x[1])[0],
      model = part.find((i) => ids[i * 4] === win) * 4;
    for (const i of part) for (let s = 0; s < 4; s++) ((ids[i * 4 + s] = ids[model + s]), (weights[i * 4 + s] = weights[model + s]));
  }
}
// 同一份模型只綁一次，每隻怪物共用幾何，各有自己的骨架。
// custom 給不在這裡的骨架用：plan、soft（關節交融的寬度，可以依兩根骨頭而定）、
// prep（先整理幾何，傳回哪些頂點固定歸哪根骨頭，一片翼膜可以由幾根骨頭分擔）。
export function bind(kind, source, custom = null) {
  const plan = custom?.plan ?? plans[kind],
    index = new Map(plan.map((q, i) => [q.name, i])),
    made = [];
  source.updateMatrixWorld(true);
  source.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld),
      pos = geo.attributes.position,
      n = pos.count,
      ids = new Uint8Array(n * 4),
      weights = new Float32Array(n * 4),
      fixed = custom?.prep?.(geo);
    for (let i = 0; i < n; i++) {
      if (Array.isArray(fixed?.[i])) {
        fixed[i].forEach(([name, w], s) => ((ids[i * 4 + s] = index.get(name)), (weights[i * 4 + s] = w)));
        continue;
      }
      if (fixed?.[i]) {
        ids[i * 4] = index.get(fixed[i]);
        weights[i * 4] = 1;
        continue;
      }
      p.fromBufferAttribute(pos, i);
      // 剪娘的手肘貼著裙甲，界線以外一定屬於手。
      const beyond = kind === 'shears' && p.y < 0.645 && p.y > 0.2 && abs(p.x) > min(0.15, 0.128 + (0.6 - p.y) * 0.6);
      const near = plan.map((q) => (!q.caps.length ? Infinity : away(q.caps) + (q.edge && abs(p.x) < q.edge(p.y) ? 0.2 : 0) + (beyond && /hips|torso/.test(q.name) ? 0.2 : 0)));
      let k = 0;
      for (let j = 1; j < near.length; j++) if (near[j] < near[k]) k = j;
      // 相連的兩根骨頭在關節處交融，其餘部位整塊跟著一根骨頭，像木偶一樣硬。
      const kin = plan.map((q, j) => (j === k ? 1 : q.parent === plan[k].name || plan[k].parent === q.name ? exp((near[k] - near[j]) / ((typeof custom?.soft === 'function' ? custom.soft(plan[k].name, q.name) : custom?.soft) ?? (kind === 'shears' && plan[j].name !== 'head' ? 0.014 : 0.007))) : 0)),
        order = kin.map((w, j) => [w, j]).sort((x, y) => y[0] - x[0]).slice(0, 4),
        sum = order.reduce((s, [w]) => s + w, 0);
      order.forEach(([w, j], s) => {
        ids[i * 4 + s] = j;
        weights[i * 4 + s] = w / sum;
      });
    }
    if (custom?.whole) unite(geo, ids, weights, custom.whole);
    geo.setAttribute('skinIndex', new T.BufferAttribute(ids, 4));
    geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4));
    // 模型的手肘和裙甲黏著幾片面，手一抬就被拉長。跨在手和身體之間的面不要。
    if (geo.index) {
      const hand = plan.map((q) => /^fore/.test(q.name)),
        core = plan.map((q) => /^(hips|torso|leg|shin)$/.test(q.name)),
        list = geo.index.array,
        keep = [];
      for (let i = 0; i < list.length; i += 3) {
        const three = [ids[list[i] * 4], ids[list[i + 1] * 4], ids[list[i + 2] * 4]];
        if (!(three.some((k) => hand[k]) && three.some((k) => core[k]))) keep.push(list[i], list[i + 1], list[i + 2]);
      }
      geo.setIndex(keep);
    }
    made.push({ geo, mat: o.material });
  });
  return {
    kind,
    meshes: made,
    raise(tall, paint = (m) => m.clone()) {
      const root = new T.Group(),
        spin = new T.Group(),
        bones = plan.map((q) => Object.assign(new T.Bone(), { name: q.name }));
      plan.forEach((q, i) => {
        const up = q.parent ? plan[index.get(q.parent)].at : [0, 0, 0];
        bones[i].position.set(q.at[0] - up[0], q.at[1] - up[1], q.at[2] - up[2]);
        (q.parent ? bones[index.get(q.parent)] : spin).add(bones[i]);
      });
      root.scale.setScalar(tall);
      root.add(spin);
      root.updateMatrixWorld(true);
      const skeleton = new T.Skeleton(bones),
        skins = made.map(({ geo, mat }) => {
          const m = new T.SkinnedMesh(geo, paint(mat));
          spin.add(m);
          m.updateMatrixWorld(true);
          m.bind(skeleton);
          m.frustumCulled = false;
          return m;
        });
      const bone = Object.fromEntries(plan.map((q, i) => [q.name, bones[i]])),
        rest = Object.fromEntries(plan.map((q) => [q.name, q.at]));
      return { root, spin, bone, rest, skins, tall, kind, tip: new T.Vector3(...(tips[kind] ?? [0, 0, 0])) };
    },
  };
}

// ---- 姿勢 ----
// L、R 是上臂和前臂（連同武器）指的方向，以軀幹為準。torso、head、hips 是俯仰、轉身、側傾。
// low 是身體沉下多少，lean 是往前送多少，legs 是左右大腿和左右膝蓋的角度，turn 是整個人自轉。
const REST = {
  puppet: { L: [0.42, -0.88, 0.2, 0.3, -0.85, 0.42], R: [-0.42, -0.88, 0.2, -0.3, -0.85, 0.42] },
  shears: { L: [0.32, -0.94, 0.12, 0.45, -0.8, 0.4], R: [-0.32, -0.94, 0.12, -0.45, -0.8, 0.4] },
};
const still = (kind) => ({ ...REST[kind], torso: [0, 0, 0], head: [0, 0, 0], hips: [0, 0, 0], legs: [0, 0, 0, 0], low: [0], lean: [0], turn: [0] });
const mix = (u, v, k) => u.map((x, i) => x + ((v[i] ?? x) - x) * k);
const swift = (t) => 1 - (1 - clamp(t)) ** 3;
// 每個動作是幾個關鍵姿勢。前半蓄力用零到一的進度，出手以後用秒數。
const clips = {
  puppet: {
    thrust: {
      wind: [
        [0, {}],
        [0.55, { R: [-0.3, -0.25, -0.92, -0.12, 0.1, 0.99], L: [0.35, -0.45, 0.8, 0.12, -0.2, 0.97], torso: [0.08, -0.6, 0], low: [0.05], legs: [-0.35, 0.3, 0.4, 0.3], lean: [-0.06] }],
        [1, { R: [-0.3, -0.2, -0.94, -0.1, 0.1, 0.99], L: [0.35, -0.4, 0.85, 0.1, -0.1, 0.99], torso: [0.02, -0.72, 0.03], low: [0.075], legs: [-0.45, 0.4, 0.5, 0.35], lean: [-0.1] }],
      ],
      go: [
        [0.05, { R: [-0.05, -0.1, 0.99, 0, 0, 1], L: [0.5, -0.4, -0.75, 0.2, -0.1, 0.97], torso: [0.18, 0.5, 0], low: [0.05], legs: [0.5, -0.6, 0.2, 0.6], lean: [0.26] }],
        [0.16, { R: [-0.05, -0.1, 0.99, 0, 0, 1], L: [0.5, -0.4, -0.75, 0.2, -0.1, 0.97], torso: [0.18, 0.5, 0], low: [0.05], legs: [0.5, -0.6, 0.2, 0.6], lean: [0.26] }],
        [0.27, { L: [0.05, -0.05, 0.99, 0, 0.04, 1], R: [-0.5, -0.4, -0.75, -0.2, -0.1, 0.97], torso: [0.2, -0.55, 0], low: [0.05], legs: [-0.6, 0.5, 0.6, 0.2], lean: [0.38] }],
        [0.42, { L: [0.05, -0.05, 0.99, 0, 0.04, 1], R: [-0.5, -0.4, -0.75, -0.2, -0.1, 0.97], torso: [0.2, -0.55, 0], low: [0.05], legs: [-0.6, 0.5, 0.6, 0.2], lean: [0.38] }],
        [0.85, {}],
      ],
    },
    spin: {
      wind: [
        [0, {}],
        [0.6, { L: [0.4, 0.5, -0.7, -0.6, 0.6, 0.3], R: [-0.4, 0.5, -0.7, 0.6, 0.6, 0.3], torso: [0.1, 0.9, 0], low: [0.1], legs: [-0.5, -0.5, 0.95, 0.95], turn: [-0.7] }],
        [1, { L: [0.4, 0.6, -0.65, -0.6, 0.7, 0.2], R: [-0.4, 0.6, -0.65, 0.6, 0.7, 0.2], torso: [0.16, 1.15, 0], low: [0.13], legs: [-0.6, -0.6, 1.15, 1.15], turn: [-1.05] }],
      ],
      go: [
        [0.1, { L: [1, 0.05, 0, 1, -0.05, 0], R: [-1, 0.05, 0, -1, -0.05, 0], torso: [0, -0.4, 0], low: [-0.05], legs: [0.1, 0.1, 0, 0], turn: [3.2] }],
        [0.62, { L: [1, -0.1, 0, 1, -0.15, 0], R: [-1, -0.1, 0, -1, -0.15, 0], torso: [0, -0.2, 0], low: [0], legs: [0, 0, 0, 0], turn: [13.8] }],
        [1.05, { turn: [4 * PI], torso: [0.12, 0, 0.12], head: [0.2, 0, -0.2] }],
        [1.3, { turn: [4 * PI] }],
      ],
    },
    charge: {
      wind: [
        [0, {}],
        [0.5, { L: [0.5, -0.4, -0.76, 0.3, -0.2, -0.93], R: [-0.5, -0.4, -0.76, -0.3, -0.2, -0.93], torso: [0.75, 0, 0], head: [0.75, 0, 0], low: [0.07], legs: [-0.7, 0.5, 0.9, 0.4], lean: [-0.14] }],
        [1, { L: [0.4, -0.2, -0.9, 0.25, 0.1, -0.96], R: [-0.4, -0.2, -0.9, -0.25, 0.1, -0.96], torso: [0.9, 0, 0], head: [0.85, 0, 0], low: [0.1], legs: [-0.85, 0.6, 1.1, 0.5], lean: [-0.2] }],
      ],
      go: [
        [0.05, { L: [0.4, 0.1, -0.92, 0.25, 0.25, -0.94], R: [-0.4, 0.1, -0.92, -0.25, 0.25, -0.94], torso: [1.05, 0, 0], head: [0.6, 0, 0], low: [0.06], legs: [0.9, -0.9, 0.3, 0.3], lean: [0.1] }],
        [0.34, { L: [0.4, 0.1, -0.92, 0.25, 0.25, -0.94], R: [-0.4, 0.1, -0.92, -0.25, 0.25, -0.94], torso: [1.05, 0, 0], head: [0.6, 0, 0], low: [0.06], legs: [-0.9, 0.9, 0.3, 0.3], lean: [0.1] }],
        [0.7, { torso: [0.55, 0, 0.1], head: [0.4, 0.3, 0], low: [0.05], legs: [-0.4, 0.3, 0.5, 0.2] }],
        [1.35, {}],
      ],
    },
  },
  shears: {
    cross: {
      wind: [
        [0, {}],
        [0.6, { L: [0.92, 0.25, -0.3, 0.6, 0.75, -0.25], R: [-0.92, 0.25, -0.3, -0.6, 0.75, -0.25], torso: [-0.14, 0, 0], head: [0.12, 0, 0], low: [0.03], legs: [-0.25, 0.25, 0.3, 0.15], lean: [-0.07] }],
        [1, { L: [0.93, 0.35, -0.36, 0.6, 0.8, -0.4], R: [-0.93, 0.35, -0.36, -0.6, 0.8, -0.4], torso: [-0.2, 0, 0], head: [0.18, 0, 0], low: [0.04], legs: [-0.3, 0.3, 0.35, 0.2], lean: [-0.1] }],
      ],
      go: [
        [0.05, { L: [-0.35, -0.25, 0.9, -0.75, -0.35, 0.55], R: [0.35, -0.25, 0.9, 0.75, -0.35, 0.55], torso: [0.28, 0, 0], low: [0.06], legs: [0.35, -0.5, 0.15, 0.5], lean: [0.16] }],
        [0.17, { L: [-0.35, -0.3, 0.88, -0.78, -0.4, 0.5], R: [0.35, -0.3, 0.88, 0.78, -0.4, 0.5], torso: [0.3, 0, 0], low: [0.06], legs: [0.35, -0.5, 0.15, 0.5], lean: [0.18] }],
        [0.37, { L: [0.9, 0.1, 0.4, 0.95, 0.1, 0.3], R: [-0.9, 0.1, 0.4, -0.95, 0.1, 0.3], torso: [0.1, 0, 0], low: [0.02], legs: [-0.5, 0.35, 0.5, 0.15], lean: [0.26] }],
        [0.55, { L: [0.92, 0.05, 0.3, 0.97, 0, 0.2], R: [-0.92, 0.05, 0.3, -0.97, 0, 0.2], torso: [0.05, 0, 0], low: [0.02], legs: [-0.5, 0.35, 0.5, 0.15], lean: [0.26] }],
        [1.05, {}],
      ],
    },
    volley: {
      wind: [
        [0, {}],
        [0.7, { L: [0.75, -0.55, -0.35, 0.8, -0.5, 0.2], R: [-0.75, -0.55, -0.35, -0.8, -0.5, 0.2], torso: [0.5, 0, 0], head: [0.3, 0, 0], low: [0.05], legs: [-0.35, 0.15, 0.5, 0.2] }],
        [1, { L: [0.8, -0.45, -0.4, 0.85, -0.45, 0.1], R: [-0.8, -0.45, -0.4, -0.85, -0.45, 0.1], torso: [0.6, 0, 0], head: [0.4, 0, 0], low: [0.07], legs: [-0.4, 0.2, 0.6, 0.25] }],
      ],
      go: [
        [0.09, { L: [0.8, 0.1, 0.6, 0.7, 0.25, 0.65], R: [-0.8, 0.1, 0.6, -0.7, 0.25, 0.65], torso: [-0.16, 0, 0], head: [-0.05, 0, 0], lean: [0.08] }],
        [0.4, { L: [0.8, 0.05, 0.6, 0.72, 0.15, 0.66], R: [-0.8, 0.05, 0.6, -0.72, 0.15, 0.66], torso: [-0.1, 0, 0], lean: [0.08] }],
        [0.95, {}],
      ],
    },
    sever: {
      wind: [
        [0, {}],
        [0.35, { L: [0.15, 0.2, 0.97, -0.12, 0.4, 0.9], R: [-0.15, 0.2, 0.97, 0.12, 0.4, 0.9], torso: [0.05, 0, 0] }],
        [0.75, { L: [0.2, 0.96, -0.1, -0.12, 0.9, -0.42], R: [-0.2, 0.96, -0.1, 0.12, 0.9, -0.42], torso: [-0.3, 0, 0], head: [0.25, 0, 0], low: [0.03], legs: [-0.35, 0.35, 0.35, 0.2], lean: [-0.1] }],
        [1, { L: [0.2, 0.96, -0.2, -0.12, 0.84, -0.53], R: [-0.2, 0.96, -0.2, 0.12, 0.84, -0.53], torso: [-0.38, 0, 0], head: [0.3, 0, 0], low: [0.04], legs: [-0.4, 0.4, 0.4, 0.25], lean: [-0.13] }],
      ],
      go: [
        [0.055, { L: [0.14, -0.35, 0.93, -0.1, -0.5, 0.86], R: [-0.14, -0.35, 0.93, 0.1, -0.5, 0.86], torso: [0.62, 0, 0], low: [0.12], legs: [0.5, -0.75, 0.25, 0.85], lean: [0.3] }],
        [0.75, { L: [0.14, -0.4, 0.9, -0.1, -0.55, 0.83], R: [-0.14, -0.4, 0.9, 0.1, -0.55, 0.83], torso: [0.66, 0, 0], low: [0.13], legs: [0.5, -0.75, 0.25, 0.85], lean: [0.3] }],
        [1.45, {}],
      ],
    },
  },
};
function pick(frames, t, base, ease) {
  let i = 0;
  while (i < frames.length - 1 && t > frames[i + 1][0]) i++;
  const [t0, u] = frames[i],
    [t1, v] = frames[min(i + 1, frames.length - 1)],
    k = t1 > t0 ? ease(clamp((t - t0) / (t1 - t0))) : 1,
    out = {};
  for (const key in base) out[key] = mix(u[key] ?? base[key], v[key] ?? base[key], k);
  return out;
}
const q = new T.Quaternion(),
  want = new T.Vector3(),
  from = new T.Vector3(),
  turnBack = new T.Quaternion();
function arm(rig, side, v) {
  const s = side === 'L' ? 1 : -1,
    upper = rig.bone['arm' + side],
    fore = rig.bone['fore' + side],
    A = rig.rest['arm' + side],
    F = rig.rest['fore' + side];
  from.set(F[0] - A[0], F[1] - A[1], F[2] - A[2]).normalize();
  upper.quaternion.setFromUnitVectors(from, want.set(v[0], v[1], v[2]).normalize());
  from.set(rig.tip.x * s - F[0], rig.tip.y - F[1], rig.tip.z - F[2]).normalize();
  q.setFromUnitVectors(from, want.set(v[3], v[4], v[5]).normalize());
  fore.quaternion.copy(turnBack.copy(upper.quaternion).invert()).multiply(q);
}
// 把怪物擺成現在的樣子。state 有 name、t、wind、clip，pace 是走多快，age 用來做呼吸和發條的停頓。
export function pose(rig, { name, t, wind = 1, clip, pace = 0, phase = 0, age = 0, hold = 1 }) {
  const { kind, bone, spin } = rig,
    base = still(kind),
    wooden = kind === 'puppet';
  let now = base;
  if (name === 'attack' && clips[kind][clip]) {
    const c = clips[kind][clip];
    now = t < wind ? pick(c.wind, t / wind, base, smooth) : pick([[0, c.wind.at(-1)[1]], ...c.go], t - wind, base, swift);
  } else {
    // 發條帶動的動作一格一格地走，剪娘則平順得多。
    const beat = wooden ? floor(age * 1.6) + smooth((age * 1.6 % 1) * 4) : age * 1.1,
      go = clamp(pace / 3),
      step = sin(phase),
      ready = name === 'idle' || name === 'pop' ? 0 : 1;
    now = {
      ...base,
      torso: [0.03 * sin(age * 1.9) + 0.18 * go, 0.1 * step * go, wooden ? 0.05 * sin(beat * 2.4) * (1 - go) + 0.09 * step * go : 0.02 * sin(age * 1.1)],
      head: [0.05 * sin(age * 1.3), (wooden ? 0.38 * sin(beat * 1.7) : 0.16 * sin(beat)) * (1 - ready * 0.8), wooden ? 0.22 * sin(beat * 2.9) * (1 - ready * 0.5) : 0.05 * sin(beat * 0.7)],
      legs: wooden ? [-0.75 * step * go, 0.75 * step * go, 0.7 * max(0, -cos(phase)) * go, 0.7 * max(0, cos(phase)) * go] : [0.3 * go, 0.3 * go + 0.12 * step * go, 0.5 * go, 0.3 * go],
      low: [wooden ? -0.035 * abs(step) * go + 0.006 * sin(age * 1.9) : -0.05 * go - 0.012 - 0.01 * sin(age * 1.5)],
      lean: [0],
    };
    if (ready) {
      const guard = wooden ? { L: [0.5, -0.55, 0.66, 0.05, 0.05, 1], R: [-0.6, -0.6, 0.5, -0.2, -0.1, 0.97] } : { L: [0.55, -0.72, 0.42, 0.5, -0.35, 0.8], R: [-0.55, -0.72, 0.42, -0.5, -0.35, 0.8] };
      now.L = guard.L;
      now.R = guard.R;
    }
    if (name === 'stagger') {
      const k = swift(t / 0.12) * (1 - smooth((t - hold + 0.3) / 0.3)),
        sway = sin(t * 9) * exp(-t * 2.2);
      const reel = { L: [0.85, 0.1, -0.5, 0.75, -0.55, -0.35], R: [-0.85, 0.1, -0.5, -0.75, -0.55, -0.35], torso: [-0.42 + 0.12 * sway, 0.22 * sway, 0.16 + 0.1 * sway], head: [-0.3, 0.2, 0.3 * sway], legs: [-0.55, 0.28, 0.75, 0.4], low: [0.055], lean: [-0.1] };
      for (const key in reel) now[key] = mix(now[key], reel[key], k);
    }
  }
  // 換動作時從上一個姿勢接過來，不跳一下。
  const mark = name === 'attack' ? clip : name === 'stagger' ? 'reel' : name === 'idle' || name === 'pop' ? 'idle' : 'ready';
  if (rig.mark !== mark) Object.assign(rig, { mark, from: rig.last ?? null, since: age });
  const k = rig.from ? smooth((age - rig.since) / 0.16) : 1;
  if (k < 1) for (const key in now) now[key] = mix(rig.from[key], now[key], k);
  else rig.from = null;
  rig.last = now;
  const { rest } = rig;
  bone.hips.position.set(rest.hips[0], rest.hips[1] - now.low[0], rest.hips[2] + now.lean[0]);
  bone.hips.rotation.set(...now.hips);
  bone.torso.rotation.set(...now.torso, 'YXZ');
  bone.head.rotation.set(...now.head, 'YXZ');
  arm(rig, 'L', now.L);
  arm(rig, 'R', now.R);
  if (bone.leg) {
    // 被線吊著走，腿稍微拖在後面。
    bone.leg.rotation.x = (now.legs[0] + now.legs[1]) * 0.25 + now.lean[0] * 0.9;
    bone.shin.rotation.x = min(0.55, (now.legs[2] + now.legs[3]) * 0.35);
  } else ['L', 'R'].forEach((s, i) => {
    bone['leg' + s].rotation.x = now.legs[i];
    bone['shin' + s].rotation.x = now.legs[i + 2];
  });
  // 轉完整圈等於沒轉，接下一個動作時不倒轉回來。
  spin.rotation.y = now.turn[0];
  if (now.turn[0] > 6) now.turn = [now.turn[0] % (2 * PI)];
}
export const kindsOfClip = Object.fromEntries(Object.entries(clips).map(([k, v]) => [k, Object.keys(v)]));
// 頭頂的高度，光標和血條用。
export const crown = (rig) => rig.tall * 1.06;
