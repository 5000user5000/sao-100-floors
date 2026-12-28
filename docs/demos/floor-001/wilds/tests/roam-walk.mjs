// 模擬玩家從入口跑到出口，看多久遇到一隻打得到的。真的地形、真的動物總管，身體和畫面是假的。
//   LEG=meadow node tests/roam-walk.mjs [每種走法幾條] [--before 不放四處走動的] [--walk 用走的] [--json]
// 看到：打得到的進到 40 公尺內；遇到：25 公尺內。附近一直有就算同一次；全部離開 8 秒以上再來，才算下一次。
// 空檔只算在該有怪的地方走路的時間：安全的地方、表上沒有的地方、安靜的那一小段路不算。
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const THREE = `const it = () => new Proxy(function () {}, { get: (t, key) => (key === Symbol.toPrimitive ? () => 0 : key === Symbol.iterator ? function* () {} : key === 'then' ? undefined : it()), apply: () => it(), construct: () => it(), set: () => true });
export class Mesh { constructor() { this.visible = true; this.userData = {}; this.position = { x: 0, y: 0, z: 0, set() {} }; this.rotation = { set() {} }; this.scale = { setScalar() {} }; } clone() { return new Mesh(); } }
export class Group extends Mesh { add() {} }`;
const NAMES = 'AnimationClip AnimationMixer Bone Box3 BoxGeometry BufferAttribute BufferGeometry CanvasTexture CapsuleGeometry CatmullRomCurve3 CircleGeometry Color ConeGeometry CylinderGeometry DataTexture DodecahedronGeometry DoubleSide DynamicDrawUsage Euler Float32BufferAttribute FrontSide IcosahedronGeometry InstancedBufferAttribute InstancedBufferGeometry InstancedMesh LatheGeometry LinearFilter LinearMipmapLinearFilter MathUtils Matrix3 Matrix4 MeshBasicMaterial MeshDepthMaterial MeshLambertMaterial MeshPhysicalMaterial MeshStandardMaterial NoColorSpace Object3D PlaneGeometry Plane Quaternion RGBADepthPacking Ray Raycaster RepeatWrapping SRGBColorSpace ShaderChunk ShaderMaterial Skeleton SkinnedMesh Sphere SphereGeometry TextureLoader TorusGeometry TubeGeometry Uint16BufferAttribute Uint8BufferAttribute Vector2 Vector3 Vector4 VectorKeyframeTrack QuaternionKeyframeTrack BackSide AdditiveBlending LoopOnce LoopRepeat NormalBlending ClampToEdgeWrapping PerspectiveCamera Frustum'.split(' ');
const body = name => `export class ${name} { constructor() { this.mesh = { visible: false, position: { set() {} }, rotation: {}, scale: {} }; this.push = 0; this.bones = { head: { getWorldPosition() {} } }; } update() {} }`;
const FAKES = {
  'lib/download.js': `import { readFileSync } from 'node:fs'; export const download = async url => ({ json: async () => JSON.parse(readFileSync(url, 'utf8')) });`,
  'beasts/wolf-body.js': body('WolfBody'),
  'beasts/boar-body.js': body('BoarBody'),
  'beasts/goat-body.js': body('GoatBody'),
  'beasts/walker-body.js': `${body('WalkerBody')} export const createWalkerMaterial = () => ({});`,
  'people/person.js': 'export class Person { constructor() { this.mesh = { visible: false, position: { set() {}, y: 0 }, rotation: {} }; } getReady() {} hold() {} handAt(into) { return into; } update(dt, speed, pose) { this.shown = pose; } }',
  'beasts/pets.js': 'export class Pets { update() {} }',
  'legs/meadow/tracks.js': 'export const createTracks = () => () => {};',
  'legs/meadow/wasps.js': 'export class WaspSwarm { update() {} }',
  'legs/meadow/worms.js': 'export class WormBed { update() {} }',
  'beasts/fur.js': 'export const createFurMaterial = () => ({ material: {}, mud: { value: 0 }, setMud() {} });',
  'beasts/footing.js': 'export const groundUnder = () => null; export const standOnGround = () => {}; export const raiseDust = () => {}; export const throwSoil = () => {};',
};
registerHooks({
  resolve(name, context, next) {
    if (name === 'three') return { url: `data:text/javascript,${encodeURIComponent(`${THREE}\nexport const ${NAMES.map(one => `${one} = it()`).join(', ')};`)}`, shortCircuit: true };
    const found = next(name, context);
    const fake = Object.keys(FAKES).find(file => found.url.endsWith(`/${file}`));
    return fake ? { url: `data:text/javascript,${encodeURIComponent(FAKES[fake])}`, shortCircuit: true } : found;
  },
});
const LEG = process.env.LEG ?? 'meadow';
await import('./load-map.js');
const { isBehindWall, isOutsideWall } = await import('../terrain/city-wall.js');
const { hash, distance, clamp, wrapAngle, TAU } = await import('../lib/math.js');
const { MAP } = await import('../legs/current.js');
const land = await import('../terrain/land.js');
const { trunksNear } = await import('../terrain/planting.js');
const { DESKTOP, PHONE } = await import('../view/quality.js');
await import(`../legs/${LEG}/plan.js`).catch(() => {});
const { isBuiltOn, isOnDeck } = await import('../places/floors.js');
// 本來就有打得到的，只有這三段；其他段只看四處走動的
export const createFauna = ['meadow', 'north-road', 'outer-town'].includes(LEG) ? (await import(`../legs/${LEG}/fauna.js`)).createFauna : async () => ({ groups: {}, isThreatening: false, update() {} });
const { foesIn } = await import('../fight/foes.js');
const roaming = await import('../beasts/roam.js');
const { QUIET, ROAM, STAND_INS } = await import('../beasts/roam-table.js');
const quiet = (QUIET[LEG] ?? []).map(one => (Array.isArray(one) ? one : [land.STOP_AT[one] - 60, land.STOP_AT[one] + 60]));
// 玩家在這裡該不該遇得到
export function rowHere(player, hour) {
  const row = ROAM[LEG] && roaming.rowAt(ROAM[LEG], player.along, hour);
  if (!row || (player.offRoad < 45 && (row.offRoad > 30 || quiet.some(([from, to]) => player.along > from - 25 && player.along < to + 25)))) return null;
  return row;
}
const isDangerous = LEG === 'outer-town' ? (await import('../legs/outer-town/line.js')).isBeyondLine : () => false;
const { ROAD_LENGTH, SPOTS, STOP_AT, pointOnRoad, nearestOnRoad, distanceToRoad, distanceToStream, insideBox, isInLake, cityEdge } = land;

const RUN = 6.2;
const WALK = 2.55;
const MET = 25;
const SEEN = 40;
const APART = 8; // 秒
const EDGE = 165;
const LONGEST = 1500; // 秒。走太久就停
const crossing = MAP.stream?.stop ? pointOnRoad(STOP_AT[MAP.stream.stop]) : null;
const onBridge = at => crossing && distance(at, crossing) < 14 && distanceToRoad(at.x, at.y) < 2;
export function canStandAt(x, y) {
  if (!insideBox(x, y, EDGE)) return false;
  const edge = cityEdge(x, y);
  if (MAP.isInsideCity ? edge > 1.012 || isOutsideWall(x, y) : edge < 0.988 || isBehindWall(x, y, { hasGap: LEG !== 'north-road' })) return false;
  if (onBridge({ x, y }) || isOnDeck(x, y)) return true;
  if (distanceToStream(x, y) < 3.1 || isInLake(x, y) || isBuiltOn(x, y, 0.3)) return false;
  return !trunksNear(x, y).some(trunk => Math.hypot(trunk.x - x, trunk.y - y) < trunk.radius + 0.3);
}
// --open：試算外城過了水渠就不算安全的地方。只拿來估，遊戲裡不是這樣
const isTrial = process.argv.includes('--open');
export const isSafeAt = at => isTrial && LEG === 'outer-town' ? nearestOnRoad(at.x, at.y).along < STOP_AT.canal + 20 : MAP.safeAreas.some(([id, radius]) => distance(SPOTS[id], at) < radius) && !isDangerous(at.x, at.y);

// ---- 路線：先在 12 公尺一格的格子上找走得通的路，再把看得到的地方拉直
const CELL = 12;
const isOpen = new Map();
function open(i, j) {
  const key = `${i},${j}`;
  if (!isOpen.has(key)) isOpen.set(key, canStandAt(i * CELL, j * CELL) || Boolean(crossing && Math.hypot(i * CELL - crossing.x, j * CELL - crossing.y) < CELL * 0.8));
  return isOpen.get(key);
}
const wet = (a, b) => {
  const long = distance(a, b);
  for (let d = 0; d <= long; d += 2) {
    const at = { x: a.x + ((b.x - a.x) * d) / long, y: a.y + ((b.y - a.y) * d) / long };
    if (!insideBox(at.x, at.y, EDGE) || (distanceToStream(at.x, at.y) < 3.6 && !onBridge(at)) || isBuiltOn(at.x, at.y, 0.6) || (MAP.isInsideCity ? cityEdge(at.x, at.y) > 1.012 : cityEdge(at.x, at.y) < 0.988)) return true;
  }
  return false;
};
function pathBetween(a, b) {
  if (!wet(a, b)) return [b];
  if (crossing) {
    // 溪只有橋過得去
    const ends = [pointOnRoad(STOP_AT[MAP.stream.stop] - 13), pointOnRoad(STOP_AT[MAP.stream.stop] + 13)];
    if (distance(ends[0], a) > distance(ends[1], a) && nearestOnRoad(a.x, a.y).along > STOP_AT[MAP.stream.stop]) ends.reverse();
    if (!wet(a, ends[0]) && !wet(ends[1], b)) return [ends[0], ends[1], b];
  }
  const cell = p => [Math.round(p.x / CELL), Math.round(p.y / CELL)];
  const [start, goal] = [cell(b), cell(a)]; // 倒著找，回頭的時候就是正的
  const from = new Map([[`${start}`, null]]);
  const cost = new Map([[`${start}`, 0]]);
  const buckets = [[start]];
  for (let k = 0; k < buckets.length; k++) for (const [i, j] of buckets[k] ?? []) {
    if (cost.get(`${i},${j}`) < k - 1) continue;
    if (i === goal[0] && j === goal[1]) { k = Infinity; break; }
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!(di || dj)) continue;
      const next = [i + di, j + dj];
      if (!open(...next) && `${next}` !== `${goal}`) continue;
      const now = cost.get(`${i},${j}`) + Math.hypot(di, dj);
      if (now >= (cost.get(`${next}`) ?? Infinity)) continue;
      cost.set(`${next}`, now);
      from.set(`${next}`, [i, j]);
      (buckets[Math.floor(now)] ??= []).push(next);
    }
  }
  if (!from.has(`${goal}`)) return [];
  const all = [];
  for (let at = from.get(`${goal}`); at; at = from.get(`${at}`)) all.push({ x: at[0] * CELL, y: at[1] * CELL });
  const straight = [];
  for (let at = a, i = 0; i < all.length; ) {
    let far = i;
    while (far + 1 < all.length && far - i < 40 && !wet(at, all[far + 1])) far++;
    straight.push((at = all[far]));
    i = far + 1;
  }
  return [...straight, b];
}

const START = pointOnRoad(LEG === 'outer-town' ? 9 : 3);
const END = pointOnRoad(ROAD_LENGTH - 10);
const somewhere = (n, k) => {
  for (let i = 0; i < 400; i++) {
    const at = { x: MAP.box.x + EDGE + hash(n, k, 700 + i) * (MAP.box.width - 2 * EDGE), y: MAP.box.y + EDGE + hash(n, k, 1300 + i) * (MAP.box.height - 2 * EDGE) };
    if (canStandAt(at.x, at.y)) return at;
  }
  return START;
};
// 離路這麼遠、還走得到的最外面
function outermost(along, side, most) {
  for (let off = most; off > 5; off -= 15) {
    const at = pointOnRoad(along, side * off);
    const back = nearestOnRoad(at.x, at.y);
    if (canStandAt(at.x, at.y) && back.distance > off * 0.6) return at;
  }
  return pointOnRoad(along);
}
export const ROUTES = {
  沿路走: n => {
    const wiggle = 2.4 * (hash(n, 1, 50) - 0.5);
    return { from: START, stops: Array.from({ length: Math.ceil(ROAD_LENGTH / 12) - 1 }, (_, i) => pointOnRoad(12 * (i + 1), wiggle)) };
  },
  兩點直線: n => {
    if (n % 2 === 0) return { from: pointOnRoad(12, 24 * (hash(n, 2, 50) - 0.5)), stops: [END] };
    for (let k = 0; ; k++) {
      const [from, to] = [somewhere(n, 2 * k), somewhere(n, 2 * k + 1)];
      if (distance(from, to) > Math.min(1500, ROAD_LENGTH * 0.55) && pathBetween(from, to).length) return { from, stops: [to] }; // 隔著河走不到的不算
    }
  },
  貼左右邊界: n => {
    const side = n % 2 ? 1 : -1;
    const most = [900, 600, 400, 250][Math.floor(n / 2) % 4];
    return { from: START, stops: [...Array.from({ length: Math.floor(ROAD_LENGTH / 180) - 1 }, (_, i) => outermost(180 * (i + 1) + 40 * hash(n, i, 51), side, most)), END] };
  },
  隨機繞: n => ({ from: n % 3 ? somewhere(n, 77) : START, wanders: true }),
};

const HOURS = [6.2, 9, 12, 15.8, 18.2, 22, 2];
const DT = 1 / 15;
const slowest = []; // 每一格算多久，毫秒
const bodiesOf = fauna => [...(fauna.herds?.boars ?? []), ...(fauna.pack?.wolves ?? []), ...(fauna.roam?.beasts ?? []).filter(({ kind }) => !kind.includes('boar'))].filter(({ body: made }) => made?.mesh);
export async function walkOnce({ kind, n, phone, runs = true, before = false, row }) {
  const quality = phone ? PHONE : DESKTOP;
  const player = { seat: null, x: 0, y: 0, speed: 0, heading: 0, life: 100, isDown: false, isSafe: false, along: 0, offRoad: 0, nudge() {} };
  const shared = { scene: { add() {} }, quality, puffs: { emit() {} }, sound: { at() {} }, hurtPlayer() {}, canStandAt, isSafeAt, isSeen: at => Math.abs(wrapAngle(Math.atan2(at.y - player.y, at.x - player.x) - player.heading)) < 0.95 };
  let fauna = await createFauna(shared);
  if (!before) fauna = roaming.withRoamers(fauna, shared, LEG, row);
  const hour0 = HOURS[n % HOURS.length];
  const rain = n % 5 === 3;
  const route = ROUTES[kind](n);
  Object.assign(player, { x: route.from.x, y: route.from.y });
  const plan = [...(route.stops ?? [])];
  let path = [];
  let seconds = 0;
  let heading = null;
  const met = [];
  let since = Infinity;
  let gap = 0;
  let longest = 0;
  let blind = 0;
  let blindest = 0; // 最久幾秒沒看到
  let timed = 0; // 該有怪的地方走了幾秒
  let sighted = 0;
  let sinceSeen = Infinity;
  let turnIn = 0;
  let stuck = 0;
  let wanted = hash(n, 5, 60) * TAU;
  let alive = 0;
  let was = { x: player.x, y: player.y };
  let isStuck = false;
  let lastAt = was;
  const out = new Map();
  const gone = []; // 收回來的時候離多遠、看不看得到
  let pairs = 0;
  let drawn = 0; // 畫面上同時畫了幾隻
  const troops = new Map(); // 每一群幾隻
  const spots = []; // 放過的每一隻站哪
  const seen = new Set();
  const limit = route.wanders ? 480 : LONGEST;
  const top = runs ? RUN : WALK;
  while (seconds < limit) {
    let way;
    if (route.wanders) {
      if ((turnIn -= DT) < 0) {
        turnIn = 6 + 22 * hash(n, Math.floor(seconds * 10), 61);
        wanted += (hash(n, Math.floor(seconds * 10), 62) - 0.5) * 3.6;
      }
      way = wanted;
    } else {
      while (path.length && distance(player, path[0]) < 5) path.shift();
      if (!path.length) {
        if (!plan.length) break;
        path = pathBetween(player, plan.shift());
        continue;
      }
      way = Math.atan2(path[0].y - player.y, path[0].x - player.x);
    }
    // 前面有東西就往旁邊讓
    let step = null;
    for (const turn of [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.7, -1.7, 2.4, -2.4, 3.1]) {
      const to = { x: player.x + Math.cos(way + turn) * top * DT, y: player.y + Math.sin(way + turn) * top * DT };
      if (!canStandAt(to.x, to.y)) continue;
      step = { ...to, way: way + turn };
      if (route.wanders && Math.abs(turn) > 0.5) wanted = way + turn;
      break;
    }
    if (step) Object.assign(player, { x: step.x, y: step.y, heading: step.way, speed: top });
    else if (path.length) Object.assign(player, path.shift());
    if (path.length) {
      const left = distance(player, path[0]);
      stuck = left < (path.best ?? Infinity) - 0.5 ? ((path.best = left), 0) : stuck + DT;
      if (stuck > 12) { Object.assign(player, { x: path[0].x, y: path[0].y }); path.best = Infinity; stuck = 0; }
    }
    // 頂著地圖角落、原地踏步的不算在走（真的玩家被擋住時速度也會歸零，見 play/player.js）
    if (Math.round(seconds / DT) % 15 === 0) {
      isStuck = distance(player, was) < 1.2 && seconds > 0;
      was = { x: player.x, y: player.y };
    }
    if (isStuck) player.speed = 0;
    if (Math.round(seconds / DT) % 4 === 0) {
      const nearest = nearestOnRoad(player.x, player.y);
      Object.assign(player, { along: nearest.along, offRoad: nearest.distance });
    }
    player.isSafe = isSafeAt(player);
    const hasJumped = distance(player, lastAt) > 15; // 模擬的人卡住被搬走
    lastAt = { x: player.x, y: player.y };
    const began = performance.now();
    fauna.update(DT, player, { hour: (hour0 + (seconds / 3600) * 6) % 24, rain, clockScale: 6, snap: seconds === 0, night: hour0 > 19 || hour0 < 5 ? 1 : 0 });
    slowest.push(performance.now() - began);
    seconds += DT;
    const here = rowHere(player, (hour0 + (seconds / 3600) * 6) % 24);
    const counts = here && !player.isSafe && !isStuck;
    if (counts) timed += DT;
    const inSight = !player.isSafe && foesIn(fauna).some(foe => distance(foe, player) < SEEN);
    if (inSight) {
      if (sinceSeen > APART) sighted++;
      sinceSeen = blind = 0;
    } else {
      sinceSeen += DT;
      if (counts) blind += DT;
      else if (!here) blind = 0;
      blindest = Math.max(blindest, blind);
    }
    const near = player.isSafe ? [] : foesIn(fauna).filter(foe => distance(foe, player) < MET);
    for (const foe of fauna.roam?.beasts ?? []) {
      const was = out.get(foe);
      if (was && !hasJumped && (!foe.isOut || foe.home !== was.home)) gone.push({ away: Math.hypot(was.x - player.x, was.y - player.y), seen: shared.isSeen(was) });
      if (foe.isOut) out.set(foe, { home: foe.home, x: foe.x, y: foe.y });
      else out.delete(foe);
      if (!foe.isOut || seen.has(foe.home)) continue;
      seen.add(foe.home);
      const nearest = nearestOnRoad(foe.home.x, foe.home.y);
      spots.push({ isGuarantee: !foe.cell, troopSize: fauna.roam.out.filter(other => other.troop === foe.troop).length, kind: foe.kind, offRoad: nearest.distance, along: nearest.along, hour: (hour0 + (seconds / 3600) * 6) % 24, isFirst: seconds < 0.2 || hasJumped, x: foe.home.x, y: foe.home.y, isBold: foe.isBold, away: distance(foe.home, player), isOpen: canStandAt(foe.home.x, foe.home.y), isSafe: isSafeAt(foe.home) });
    }
    alive = Math.max(alive, (fauna.roam?.beasts ?? []).filter(foe => foe.isOut).length);
    pairs = Math.max(pairs, new Set(foesIn(fauna).filter(foe => foe.roams && foe.isAngry).map(foe => foe.troop)).size);
    drawn = Math.max(drawn, bodiesOf(fauna).filter(({ body: made }) => made.mesh.visible).length);
    for (const foe of fauna.roam?.out ?? []) if (foe.home) troops.set(foe.troop, Math.max(troops.get(foe.troop) ?? 0, fauna.roam.out.filter(other => other.troop === foe.troop).length));
    if (near.length) {
      if (since > APART) met.push({ at: Math.round(seconds), roams: near.some(foe => foe.roams) });
      since = 0;
      gap = 0;
    } else {
      since += DT;
      if (counts) gap += DT;
      else if (!here) gap = 0;
      longest = Math.max(longest, gap);
    }
  }
  return { isWhole: route.from === START || (kind === '兩點直線' && n % 2 === 0), kind, n, phone, hour: hour0, rain, seconds, timed, sighted, blindest, met: met.length, longest, alive, spots, gone, pairs, drawn, troops: [...troops.values()] };
}

export async function measure({ each = 24, before = false, runs = true, row } = {}) {
  const all = [];
  for (const kind of Object.keys(ROUTES)) for (let n = 0; n < each; n++) all.push(await walkOnce({ kind, n, phone: n % 4 > 1, before, runs, row }));
  return all;
}
export function summary(all) {
  const of = list => {
    const sum = key => list.reduce((total, one) => total + one[key], 0);
    const met = sum('met');
    const longest = Math.max(0, ...list.map(one => one.blindest));
    return {
      routes: list.length,
      看到一次的秒數: sum('sighted') ? Math.round(sum('timed') / sum('sighted')) : null,
      最久沒看到: Math.round(longest),
      沒看到超過兩分鐘: list.filter(one => one.blindest > 120).length,
      遇到一次的秒數: met ? Math.round(sum('timed') / met) : null,
      最久沒遇到: Math.round(Math.max(0, ...list.map(one => one.longest))),
      整趟都沒看到: list.filter(one => one.timed > 60 && one.sighted === 0).length,
      whole: list.filter(one => one.isWhole).length, // 從入口走到出口的
      整段最少看到: Math.min(...list.filter(one => one.isWhole).map(one => one.sighted)),
    };
  };
  return { all: of(all), ...Object.fromEntries(Object.keys(ROUTES).map(kind => [kind, of(all.filter(one => one.kind === kind))])), 電腦: of(all.filter(one => !one.phone)), 手機: of(all.filter(one => one.phone)) };
}
// 測試用：每一隻放得對不對
export function placing(all) {
  const spots = all.flatMap(one => one.spots);
  const kinds = {};
  for (const { kind, isBold } of spots) {
    kinds[kind] ??= { 幾隻: 0, 主動: 0 };
    kinds[kind].幾隻++;
    if (isBold) kinds[kind].主動++;
  }
  return {
    placed: spots.length,
    kinds,
    bold: Number((spots.filter(({ isBold }) => isBold).length / Math.max(1, spots.length)).toFixed(3)),
    blocked: spots.filter(({ isOpen }) => !isOpen).length,
    inSafe: spots.filter(({ isSafe }) => isSafe).length,
    outOfTable: spots.filter(({ along, offRoad, hour, kind }) => {
      const row = ROAM[LEG] && roaming.rowAt(ROAM[LEG], along, hour);
      const kinds = Object.keys(row?.foes ?? {}).map(one => STAND_INS[one] ?? one);
      return !row || !kinds.includes(kind === 'old-boar' ? 'old' : kind) || offRoad < row.offRoad - 0.01 || (offRoad < 70 && quiet.some(([from, to]) => along >= from && along <= to));
    }).length,
    nearPlaces: spots.filter(at => Object.entries(SPOTS).some(([, spot]) => distance(spot, at) < 25)).length,
    vanished: Math.round(Math.min(...all.flatMap(one => one.gone).filter(({ seen }) => seen).map(({ away }) => away), 999)), // 看著的時候收走，最近離多遠
    farthest: Math.round(Math.max(0, ...spots.filter(({ isGuarantee }) => isGuarantee).map(({ away }) => away))), // 補的那一群最遠
    drawn: { 電腦: Math.max(...all.filter(one => !one.phone).map(one => one.drawn)), 手機: Math.max(...all.filter(one => one.phone).map(one => one.drawn)) },
    troop: { 電腦: Math.max(0, ...all.filter(one => !one.phone).flatMap(one => one.troops)), 手機: Math.max(0, ...all.filter(one => one.phone).flatMap(one => one.troops)) },
    aloneNearGate: spots.filter(at => at.troopSize > 1 && (LEG === 'meadow' ? at.along < STOP_AT.milestone : SPOTS.gate && ['north-road', 'rim-road'].includes(LEG) && distance(at, SPOTS.gate) < 245)).length,
    pastMilestone: spots.filter(at => LEG === 'meadow' && at.troopSize > 1 && at.along > STOP_AT.milestone).length,
    comingAtOnce: Math.max(...all.map(({ pairs }) => pairs)),
    closest: Math.round(Math.min(...spots.filter(({ isFirst }) => !isFirst).map(({ away }) => away))),
    most: { 電腦: Math.max(...all.filter(one => !one.phone).map(one => one.alive)), 手機: Math.max(...all.filter(one => one.phone).map(one => one.alive)) },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const each = Number(process.argv[2]) || 24;
  const row = process.argv.find(one => one.startsWith('--row='));
  const all = await measure({ each, before: process.argv.includes('--before'), runs: !process.argv.includes('--walk'), row: row && JSON.parse(row.slice(6)) });
  if (process.argv.includes('--json')) console.log(JSON.stringify({ leg: LEG, ...summary(all), placing: placing(all) }));
  else {
    console.log(LEG, process.argv.includes('--walk') ? '快走' : '跑步');
    slowest.sort((a, b) => a - b);
    console.log(`動物每一格：平均 ${(slowest.reduce((sum, ms) => sum + ms, 0) / slowest.length).toFixed(4)} 毫秒，99.9% 在 ${slowest[Math.floor(slowest.length * 0.999)].toFixed(3)} 以內`);
    console.log(placing(all));
    console.table(summary(all));
  }
  if (process.argv.includes('--worst')) console.table([...all].sort((a, b) => b.blindest - a.blindest).slice(0, 8).map(({ spots, gone, troops, ...one }) => one));
}
