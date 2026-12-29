// 伊爾方決戰的規則：身體碰撞、三種攻擊的範圍與時間、同時看見英雄和 Boss 的鏡頭。
// 只做數學，不匯入 three.js，node 可直接測試。鏡頭防穿牆由共用模組 S21 負責。
import { castShapes, createFollowCamera, clearDistance, fadeFor } from '../../shared/camera/follow-camera.js';

export const BODY = { boss: 1.35, hero: 0.45, ally: 0.4, minion: 0.8 };
export const MINIONS = [{ x: -6.8, z: -13 }, { x: 6.8, z: -13 }];

export const PARRY_WINDOW = 0.45;   // 按下彈反後可接招的秒數
export const PARRY_TIME = 0.5;      // 彈反動作全長
export const FLASH_LEAD = 0.42;     // 命中前多久亮起，比 PARRY_WINDOW 短：看見閃光就按必定來得及
export const AIM_LOCK = 0.35;       // 出招前多久不再轉向，讓側移有效
export const STRIKE = 0.36;         // 出招動作全長
export const HIT_AT = 0.38;         // 重斬與震地在出招動作的這個比例命中
export const BREATHER = 0.35;       // 收招後到下一次前搖的最短間隔
const CHARGE_FRONT = BODY.boss + 0.9;

const PHASE = [
  { reach: 5.5, speed: 12.0, recover: 1.6, windup: { cleave: 1.0, charge: 1.0, slam: 1.2 } },
  { reach: 6.2, speed: 15.5, recover: 1.15, windup: { cleave: 0.85, charge: 0.85, slam: 1.0 } },
];
export const phaseData = phase => PHASE[phase === 2 ? 1 : 0];

// 地面標示與傷害判定共用同一份形狀，畫到哪裡就打到哪裡。
export function attackShape(kind, phase) {
  const { reach, speed } = phaseData(phase);
  if (kind === 'charge') return { type: 'lane', length: speed * STRIKE + CHARGE_FRONT, half: 1.7 };
  if (kind === 'slam') return { type: 'circle', reach, wave: 10.5 };
  return { type: 'arc', reach, half: Math.PI / 3 };
}

export function inShape(shape, origin, yaw, p) {
  const dx = p.x - origin.x, dz = p.z - origin.z, s = Math.sin(yaw), c = Math.cos(yaw);
  const along = dx * s + dz * c, side = dx * c - dz * s;
  if (shape.type === 'lane') return along >= 0 && along <= shape.length && Math.abs(side) <= shape.half;
  if (Math.hypot(dx, dz) > shape.reach) return false;
  return shape.type === 'circle' || Math.abs(Math.atan2(side, along)) <= shape.half;
}

// 衝撞是移動中的攻擊：身體前緣碰到英雄才算命中。
export function chargeTouches(shape, origin, yaw, travelled, p) {
  const along = (p.x - origin.x) * Math.sin(yaw) + (p.z - origin.z) * Math.cos(yaw);
  return inShape(shape, origin, yaw, p) && along <= travelled + CHARGE_FRONT;
}

// 震波推進到 r 時碰到離中心 distance 的人。畫出的外圈以外不受傷。
export const waveHits = (r, maxR, distance) => distance <= maxR && Math.abs(distance - r) < 1.1;

// 北側王座的兩層圓台（中心、半徑、檯面高度）。地面標示要在檯面上再畫一次才看得見。
export const DAIS = [{ x: 0, z: -16.8, r: 5.55, y: 0.445 }, { x: 0, z: -17.3, r: 4.15, y: 0.885 }];

// 前搖結束後多久命中。
export function hitDelay(kind, phase, distance) {
  if (kind !== 'charge') return STRIKE * HIT_AT;
  return Math.min(STRIKE, Math.max(0, (distance - CHARGE_FRONT) / phaseData(phase).speed));
}
export const parryOpen = (kind, phase, distance, windupLeft) => windupLeft + hitDelay(kind, phase, distance) <= FLASH_LEAD;

// 把 ent 推出圓柱。只去掉朝內的分量，所以貼著身體移動會滑過去。
export function pushOut(ent, radius, body, bodyRadius) {
  const dx = ent.x - body.x, dz = ent.z - body.z, d = Math.hypot(dx, dz), min = radius + bodyRadius;
  if (d >= min) return false;
  const nx = d > 1e-4 ? dx / d : 0, nz = d > 1e-4 ? dz / d : 1;
  ent.x = body.x + nx * min;
  ent.z = body.z + nz * min;
  return true;
}

// 模型沒有骨架，只能整個身體傾斜，並以拳頭為軸轉動武器。
export const POSES = {
  rest:   { lean: 0,     twist: 0,    lift: 0,    arm: [0, 0, 0],         shield: 0 },
  cleave: { lean: 0.06,  twist: -0.8, lift: 0,    arm: [-0.25, 0, 1.15],  shield: 0 },
  charge: { lean: 0.42,  twist: 0.3,  lift: 0,    arm: [-1.35, 0, 0.1],   shield: 0.9 },
  slam:   { lean: -0.2,  twist: 0,    lift: 0.45, arm: [0.1, 0, -0.1],    shield: 0 },
  cleaveHit: { lean: 0.16, twist: 0.8, lift: 0,   arm: [1.2, 0, 0.7],     shield: 0 },
  chargeHit: { lean: 0.5,  twist: 0.2, lift: 0,   arm: [-1.35, 0, 0.1],   shield: 1.0 },
  slamHit:   { lean: 0.42, twist: 0,   lift: 0,   arm: [1.35, 0, 0],      shield: 0 },
  stagger:   { lean: -0.24, twist: 0.35, lift: 0, arm: [-0.5, 0, 0.7],    shield: 0 },
};

/* ---------- 鏡頭 ---------- */
const BOSS_TOP = 5.05,   // 震地時身體會抬高
   BOSS_SIDE = 1.8, HERO_TOP = 1.85;
export const SAFE = { top: 0.72, bottom: 0.74, side: 0.92 };   // 沒被介面蓋住的範圍（NDC）
const NEAR = 5, FAR = 17, PITCH = 0.24;
const TURNS = [0, -0.1, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75];
const TILTS = [0, -0.07, -0.14, 0.15, 0.3, 0.45, 0.6];   // 最多往下看約 50 度
const WIDEST = 68 * Math.PI / 180;         // 背靠牆退不開時，視角最多放寬到這裡
const MAX_TAN = Math.tan(WIDEST / 2);
const SEARCH_EVERY = 0.1;   // 秒。每格都重找角度對手機太重，轉動本來就有緩和
const TWO_PI = Math.PI * 2;
const wrap = a => {
  a = (a + Math.PI) % TWO_PI;
  if (a < 0) a += TWO_PI;
  return a - Math.PI;
};
const ease = (rate, dt) => -Math.expm1(-rate * dt);
const stepAmt = (gap, rate, most, dt) => {
  const lim = most * dt, v = gap * ease(rate, dt);
  return v < -lim ? -lim : (v > lim ? lim : v);
};
const cmpOpt = (a, b) => a.cost - b.cost;
const EMPTY_KEEP = [];

function fillSubjects(pts, hero, boss, yaw) {
  const rx = Math.cos(yaw) * BOSS_SIDE, rz = -Math.sin(yaw) * BOSS_SIDE;
  const bx1 = boss.x + rx, bz1 = boss.z + rz, bx2 = boss.x - rx, bz2 = boss.z - rz;
  let p = pts[0]; p[0] = hero.x; p[1] = 0; p[2] = hero.z;
  p = pts[1]; p[0] = hero.x; p[1] = HERO_TOP; p[2] = hero.z;
  p = pts[2]; p[0] = bx1; p[1] = 0.2; p[2] = bz1;
  p = pts[3]; p[0] = bx2; p[1] = 0.2; p[2] = bz2;
  p = pts[4]; p[0] = bx1; p[1] = BOSS_TOP; p[2] = bz1;
  p = pts[5]; p[0] = bx2; p[1] = BOSS_TOP; p[2] = bz2;
  return pts;
}

// 裝不下全身時至少要看見的部分：先是 Boss 的胸口，最後（最優先）是英雄的上半身。
function fillVital(buf, hero, boss) {
  const b = buf[0], h = buf[1];
  b[0][0] = boss.x; b[0][2] = boss.z;
  b[1][0] = boss.x; b[1][2] = boss.z;
  h[0][0] = hero.x; h[0][2] = hero.z;
  h[1][0] = hero.x; h[1][2] = hero.z;
  return buf;
}
const toRange = (x, lo, hi) => lo > hi ? (lo + hi) * 0.5 : (x < lo ? lo : (x > hi ? hi : x));

// 從 eye 看出去，把所有點置中的視線方向；ok 表示全部落在安全範圍內。
// keep 是裝不下時要留在畫面裡的點，一組一組給，越後面越優先。lost 標出沒留住的組。
function aimAtCore(eye, points, tanV, aspect, safe, keep, out) {
  const ex = eye.x, ey = eye.y, ez = eye.z;
  const tanH = tanV * aspect;
  const top = safe.top, bottom = safe.bottom, edge = safe.side;
  const nPts = points.length;
  let mx = 0, mz = 0;
  for (let i = 0; i < nPts; i++) {
    const p = points[i], x = p[0] - ex, z = p[2] - ez;
    const d = Math.sqrt(x * x + z * z) || 1;
    mx += x / d; mz += z / d;
  }
  const mid = Math.atan2(mx, mz);
  let l = Infinity, r = -Infinity;
  for (let i = 0; i < nPts; i++) {
    const p = points[i];
    let a = Math.atan2(p[0] - ex, p[2] - ez) - mid;
    if (a > Math.PI) a -= TWO_PI;
    else if (a < -Math.PI) a += TWO_PI;
    if (a < l) l = a;
    if (a > r) r = a;
  }
  let turn = (l + r) * 0.5;
  const nKeep = keep.length;
  if (nKeep > 0) {
    const room = Math.atan(edge * tanH);
    for (let g = 0; g < nKeep; g++) {
      const group = keep[g];
      let gmin = Infinity, gmax = -Infinity;
      for (let i = 0; i < group.length; i++) {
        const p = group[i];
        let a = Math.atan2(p[0] - ex, p[2] - ez) - mid;
        if (a > Math.PI) a -= TWO_PI;
        else if (a < -Math.PI) a += TWO_PI;
        if (a < gmin) gmin = a;
        if (a > gmax) gmax = a;
      }
      turn = toRange(turn, gmax - room, gmin + room);
    }
  }
  const yaw = mid + turn, s = Math.sin(yaw), c = Math.cos(yaw);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < nPts; i++) {
    const p = points[i];
    const flat = (p[0] - ex) * s + (p[2] - ez) * c;
    const e = Math.atan2(p[1] - ey, flat > 0.05 ? flat : 0.05);
    if (e < lo) lo = e;
    if (e > hi) hi = e;
  }
  let pitch = (lo + hi) * 0.5 - Math.atan((top - bottom) * 0.5 * tanV);
  if (nKeep > 0) {
    const topAng = Math.atan(top * tanV);
    const botAng = Math.atan(bottom * tanV);
    for (let g = 0; g < nKeep; g++) {
      const group = keep[g];
      let gmin = Infinity, gmax = -Infinity;
      for (let i = 0; i < group.length; i++) {
        const p = group[i];
        const flat = (p[0] - ex) * s + (p[2] - ez) * c;
        const e = Math.atan2(p[1] - ey, flat > 0.05 ? flat : 0.05);
        if (e < gmin) gmin = e;
        if (e > gmax) gmax = e;
      }
      pitch = toRange(pitch, gmax - topAng, gmin + botAng);
    }
  }
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const topLim = top + 1e-6, botLim = -bottom - 1e-6, edgeLim = edge + 1e-6;
  let ok = true;
  for (let i = 0; i < nPts; i++) {
    const p = points[i];
    const x = p[0] - ex, y = p[1] - ey, z = p[2] - ez, flat = x * s + z * c;
    const depth = flat * cp + y * sp;
    if (depth < 0.3) { ok = false; break; }
    const up = (y * cp - flat * sp) / (depth * tanV);
    const side = (x * c - z * s) / (depth * tanH);
    if (up > topLim || up < botLim || side > edgeLim || side < -edgeLim) { ok = false; break; }
  }
  if (!out) return ok;
  out.x = s * cp; out.y = sp; out.z = c * cp; out.ok = ok;
  const lost = out.lost;
  lost.length = nKeep;
  for (let g = 0; g < nKeep; g++) {
    const group = keep[g];
    let allFit = true;
    for (let i = 0; i < group.length; i++) {
      const p = group[i];
      const x = p[0] - ex, y = p[1] - ey, z = p[2] - ez, flat = x * s + z * c;
      const depth = flat * cp + y * sp;
      if (depth < 0.3) { allFit = false; break; }
      const up = (y * cp - flat * sp) / (depth * tanV);
      const side = (x * c - z * s) / (depth * tanH);
      if (up > topLim || up < botLim || side > edgeLim || side < -edgeLim) { allFit = false; break; }
    }
    lost[g] = !allFit;
  }
  return out;
}

export function aimAt(eye, points, tanV, aspect, safe = SAFE, keep = EMPTY_KEEP) {
  return aimAtCore(eye, points, tanV, aspect, safe, keep, { x: 0, y: 0, z: 0, ok: false, lost: [] });
}

export function createDuelCamera({ pillars = [], wall = 20.9 } = {}) {
  const boss = { capsules: [{ a: [0, 0, 0], b: [0, 0, 0], radius: BODY.boss }] };
  // 圓形外牆：從裡面往外的射線與圓的交點。
  const cast = (o, d) => {
    const a = d.x * d.x + d.z * d.z, b = o.x * d.x + o.z * d.z, c = o.x * o.x + o.z * o.z - wall * wall;
    return a < 1e-9 || c > 0 ? Infinity : (-b + Math.sqrt(b * b - a * c)) / a;
  };
  const arm = createFollowCamera({
    distance: 7, height: 1.5, easeOut: 30, follow: 30, cast,
  });
  // Boss 的膠囊體用來挑角度，不直接夾住鏡頭：他是要看的對象，夾住時英雄一繞到他身後，
  // 鏡頭就會在一格內從八公尺縮到三十公分。
  // 柱子、王座與護衛也只影響選哪個角度。真的隔在中間時由 S21 的 see-through 變透，
  // 不讓鏡頭突然拉近好幾公尺。
  const props = {
    bodies: [boss],
    boxes: [{ min: [-1.6, 0, -18.9], max: [1.6, 6.7, -16.8] }],
    capsules: [
      ...pillars.map(p => ({ a: [p.x, 0, p.z], b: [p.x, 15, p.z], radius: 1.5 })),
      ...MINIONS.map(m => ({ a: [m.x, 0.7, m.z], b: [m.x, 2, m.z], radius: BODY.minion })),
    ],
  };
  const still = { bodies: [], boxes: props.boxes, capsules: props.capsules };
  const options = [];
  for (let i = 0; i < TURNS.length; i++) {
    for (let j = 0; j < TILTS.length; j++) {
      const t = TURNS[i], k = TILTS[j];
      options.push({ cost: 0, baseCost: Math.abs(t) * 0.8 + Math.abs(k) + 2 * k * k, t, k });
    }
  }
  const ptsBuf = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const keepBuf = [[[0, 2, 0], [0, 3.4, 0]], [[0, 1.1, 0], [0, HERO_TOP, 0]]];
  const pivot = { x: 0, y: 1.5, z: 0 };
  const dir = { x: 0, y: 0, z: 0 };
  const eye = { x: 0, y: 0, z: 0 };
  const needEye = { x: 0, y: 0, z: 0 };
  const hidDir = { x: 0, y: 0, z: 0 };
  const mid = { x: 0, y: 0, z: 0 };
  const viewOut = { x: 0, y: 0, z: 0, ok: false, lost: [false, false] };
  const aim = { yaw: 0, pitch: 0 };
  const nPillars = pillars.length;

  let yaw = null, pitch = PITCH, dist = 7, lens = 0, was = 0, loose = 0.5, poor = false, turn = 0, tilt = 0, wait = 0, safe = SAFE;

  // 這個方向要退多遠才裝得下兩人。
  function need(points, midPt, y, p, tanV, aspect, tries = 9) {
    const cp = Math.cos(p), sp = Math.sin(p), dx = Math.sin(y) * cp, dz = Math.cos(y) * cp;
    let a = NEAR, b = FAR;
    needEye.x = midPt.x + dx * a; needEye.y = 1.5 + sp * a; needEye.z = midPt.z + dz * a;
    if (aimAtCore(needEye, points, tanV, aspect, safe, EMPTY_KEEP, null)) return a;
    needEye.x = midPt.x + dx * b; needEye.y = 1.5 + sp * b; needEye.z = midPt.z + dz * b;
    if (!aimAtCore(needEye, points, tanV, aspect, safe, EMPTY_KEEP, null)) return Infinity;
    for (let i = 0; i < tries; i++) {
      const m = (a + b) * 0.5;
      needEye.x = midPt.x + dx * m; needEye.y = 1.5 + sp * m; needEye.z = midPt.z + dz * m;
      if (aimAtCore(needEye, points, tanV, aspect, safe, EMPTY_KEEP, null)) b = m; else a = m;
    }
    return b;
  }

  // 裝得下兩人的最小視角。base 是平常的視角，裝得下就不放寬。
  function widen(eyePt, points, base, aspect, keep, tries) {
    if (aimAtCore(eyePt, points, base, aspect, safe, EMPTY_KEEP, null)) return base;
    let a = base, b = base > MAX_TAN ? base : MAX_TAN;
    for (let i = 0; i < tries; i++) {
      const m = (a + b) * 0.5;
      if (aimAtCore(eyePt, points, m, aspect, safe, keep, null)) b = m; else a = m;
    }
    return b;
  }

  // 從 eye 到 p 中間隔著東西。
  function hidden(eyePt, p, shapes) {
    const x = p[0] - eyePt.x, y = p[1] - eyePt.y, z = p[2] - eyePt.z;
    const far = Math.sqrt(x * x + y * y + z * z);
    hidDir.x = x / far; hidDir.y = y / far; hidDir.z = z / far;
    return castShapes(eyePt, hidDir, far, shapes) < far;
  }

  // 先試正後方，擋住時依序改變角度或抬高。上一次的選擇優先，避免來回切換。
  // 背靠牆時沒有一個角度十全十美，選缺點最少的：英雄看得見最重要，再來是 Boss。
  function choose(hero, foe, midPt, base, tanV, aspect) {
    const nOpt = options.length;
    for (let i = 0; i < nOpt; i++) {
      const o = options[i];
      o.cost = o.baseCost + 0.35 * (Math.abs(o.t - turn) + Math.abs(o.k - tilt));
    }
    options.sort(cmpOpt);
    pivot.x = midPt.x; pivot.y = 1.5; pivot.z = midPt.z;
    const keep = fillVital(keepBuf, hero, foe);
    const heroPts = keep[1], bossPt = keep[0][0];
    let bestT = turn, bestK = tilt, least = Infinity;
    for (let i = 0; i < nOpt; i++) {
      const opt = options[i];
      if (opt.cost >= least) break;
      const t = opt.t, k = opt.k;
      const y = base + t, p = PITCH + k, cp = Math.cos(p);
      const points = fillSubjects(ptsBuf, hero, foe, y);
      dir.x = Math.sin(y) * cp; dir.y = Math.sin(p); dir.z = Math.cos(y) * cp;
      const want = need(points, midPt, y, p, tanV, aspect, 6);
      const d = clearDistance(pivot, dir, want < FAR ? want : FAR, arm.options);
      eye.x = pivot.x + dir.x * d; eye.y = pivot.y + dir.y * d; eye.z = pivot.z + dir.z * d;
      const wide = widen(eye, points, tanV, aspect, keep, 4);
      const view = aimAtCore(eye, points, wide, aspect, safe, keep, viewOut);
      let bad = opt.cost + (wide - tanV) * 3;
      if (!view.ok) bad += 0.6 + (view.lost[0] ? 3 : 0) + (view.lost[1] ? 6 : 0);
      if (bad >= least) continue;
      for (let j = 0; j < nPillars; j++) {
        const c = pillars[j], dx = c.x - eye.x, dz = c.z - eye.z;
        if (dx * dx + dz * dz < 3.61) { bad += 2; break; }
      }
      if (bad >= least) continue;
      if (hidden(eye, heroPts[0], props) || hidden(eye, heroPts[1], props)) bad += 1.5;
      if (bad >= least) continue;
      if (hidden(eye, bossPt, still)) bad += 1.5;
      if (bad < least) { least = bad; bestT = t; bestK = k; }
    }
    turn = bestT; tilt = bestK;
    poor = least > 1.2;
  }

  return {
    state: arm.state,
    // 介面蓋住的上下範圍，由畫面量出來。
    setSafe(area) { safe = { ...SAFE, ...area }; wait = 0; },
    reset() { yaw = null; loose = 0.5; poor = false; turn = tilt = wait = 0; arm.reset(); },
    // 回傳 {position, look, fov, opacity, seek}。locked 為 false 時鏡頭不繞著 Boss 轉，只在快看不見時跟上。
    update(hero, foe, { fov, aspect, locked = true, dt }) {
      const tanV = Math.tan(fov * Math.PI / 360);
      const cap = boss.capsules[0];
      cap.a[0] = foe.x; cap.a[1] = BODY.boss; cap.a[2] = foe.z;
      cap.b[0] = foe.x; cap.b[1] = 3.6; cap.b[2] = foe.z;
      const behind = Math.atan2(hero.x - foe.x, hero.z - foe.z) + (aspect < 1 ? 0.1 : 0.18);
      const first = yaw === null;
      let base = behind;
      if (!locked && !first) base = behind + Math.max(-loose, Math.min(loose, wrap(yaw - behind)));

      // 以兩人的中點為軸：英雄繞著 Boss 快跑時，鏡頭不會被 Boss 擋住而突然拉近。
      mid.x = (hero.x + foe.x) * 0.5; mid.y = 0; mid.z = (hero.z + foe.z) * 0.5;
      // 沒鎖定時可以偏離正後方。靠牆找不到好角度時就轉回正後方。
      loose = Math.max(0, Math.min(0.5, loose + (poor ? -dt : dt) * 0.5));
      wait -= dt;
      if (wait <= 0) {
        wait = SEARCH_EVERY;
        choose(hero, foe, mid, base, tanV, aspect);
      }

      if (first) { yaw = base + turn; pitch = PITCH + tilt; }
      // Boss 在遠處時，英雄沿牆跑就會離開窄螢幕，所以先跟著方位一起轉。
      const hfx = hero.x - foe.x, hfz = hero.z - foe.z;
      const away = Math.max(0, Math.min(1, (Math.sqrt(hfx * hfx + hfz * hfz) - 6) / 6)) * 0.8 * dt;
      if (locked && !first) yaw += Math.max(-away, Math.min(away, wrap(base - was)));
      was = base;
      yaw = wrap(yaw + stepAmt(wrap(base + turn - yaw), 4.5, Math.min(2.4, 18 / dist), dt));
      pitch += stepAmt(PITCH + tilt - pitch, 4, 1.2, dt);
      const points = fillSubjects(ptsBuf, hero, foe, yaw);
      const want = Math.min(FAR, need(points, mid, yaw, pitch, tanV, aspect));
      dist = first ? want : dist + stepAmt(want - dist, want > dist ? 14 : 2.2, 20, dt);
      arm.setOptions({ distance: dist });
      if (first) arm.reset();
      const s = arm.update(mid, yaw, pitch, dt);
      const keep = fillVital(keepBuf, hero, foe);
      const wide = widen(s.position, points, tanV, aspect, keep, 8);
      lens = first ? wide : lens + stepAmt(wide - lens, 6, 0.6, dt);
      const f = aimAtCore(s.position, points, lens, aspect, safe, keep, viewOut);
      // 站得很近時目標的方位變得快，視線自己有轉動上限。
      const toYaw = Math.atan2(f.x, f.z), toPitch = Math.asin(f.y);
      if (first) { aim.yaw = toYaw; aim.pitch = toPitch; }
      else {
        aim.yaw = wrap(aim.yaw + stepAmt(wrap(toYaw - aim.yaw), 60, 3, dt));
        aim.pitch += stepAmt(toPitch - aim.pitch, 60, 3, dt);
      }
      const cp = Math.cos(aim.pitch);
      const seeX = Math.sin(aim.yaw) * cp, seeY = Math.sin(aim.pitch), seeZ = Math.cos(aim.yaw) * cp;
      // 英雄沒被擋住、Boss 卻在柱子後面時，see-through 改為讓出看 Boss 的視線。
      const pos = s.position;
      const seek = hidden(pos, keep[0][0], still) && !(hidden(pos, keep[1][0], still) || hidden(pos, keep[1][1], still)) ? 'boss' : 'hero';
      const rdx = foe.x - pos.x, rdz = foe.z - pos.z;
      const reach = Math.sqrt(rdx * rdx + rdz * rdz) || 1;
      const hdx = hero.x - pos.x, hdy = 1.5 - pos.y, hdz = hero.z - pos.z;
      return {
        position: pos, framed: f.ok, seek, fov: Math.atan(lens) * 360 / Math.PI,
        opacity: fadeFor(Math.sqrt(hdx * hdx + hdy * hdy + hdz * hdz)),
        look: { x: pos.x + seeX * reach, y: pos.y + seeY * reach, z: pos.z + seeZ * reach },
      };
    },
  };
}
