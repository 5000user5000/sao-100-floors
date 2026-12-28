// 泥塘那一帶的試跑：地形、野豬、狼、fight.js 的挨打都是真的，人和身體是假的。測試和試算共用。
globalThis.matchMedia ??= () => ({ matches: false });
const { canStandAt, createFauna, isSafeAt } = await import('./roam-walk.mjs');
const { SPOTS, STOP_AT, nearestOnRoad, pointOnRoad, surfaceAt } = await import('../terrain/land.js');
const { withRoamers } = await import('../beasts/roam.js');
const { DESKTOP, PHONE } = await import('../view/quality.js');
const { Fight } = await import('../fight/fight.js');
const { distance, easeFactor, wrapAngle } = await import('../lib/math.js');

export const DT = 1 / 30;
export const POOL = 7.4; // 泥水多大，見 legs/meadow/roadside.js
export const RUN = 6.2;
export const pond = SPOTS.wallow;
const road = pointOnRoad(STOP_AT.wallow);
export const OUT = Math.atan2(pond.y - road.y, pond.x - road.x); // 從路看過去，泥塘再過去的方向
export const beyond = (far, turn = 0) => ({ x: pond.x + Math.cos(OUT + turn) * far, y: pond.y + Math.sin(OUT + turn) * far });

// roams：要不要連四處走動的也放
export async function open({ hour = 11, rain = false, phone = false, at = beyond(12), roams = false } = {}) {
  const player = { ...at, heading: 0, height: 0, speed: 0, life: 100, seat: null, isDown: false, isSafe: false, along: 0, offRoad: 0, truceFor: 0, push: { x: 0, y: 0 }, stance: null, wantsToMove: true, figure: { drawSword() {} }, nudge(x, y) { player.x += x; player.y += y; } };
  const heard = [];
  const hits = []; // [誰, 第幾秒]
  const it = { player, heard, hits, seconds: 0, hour, rain };
  player.hurt = (damage, from) => {
    player.life -= damage;
    hits.push({ kind: from.kind, from, at: it.seconds });
  };
  let fight;
  const shared = {
    scene: { add() {} }, quality: phone ? PHONE : DESKTOP, puffs: { emit() {} }, sound: { at: name => heard.push(name) }, canStandAt, isSafeAt,
    hurtPlayer: (...blow) => fight.takes(...blow),
    isSeen: spot => Math.abs(wrapAngle(Math.atan2(spot.y - player.y, spot.x - player.x) - player.heading)) < 0.95,
  };
  const fauna = withRoamers(await createFauna(shared), shared);
  if (!roams) Object.assign(fauna.roam.crowd, { most: 0 }); // 只看泥塘這一群
  fight = new Fight({ player, fauna, effects: { slash() {}, burst() {}, number() {}, shatter() {} }, sound: { at() {} }, view: {}, canAct: () => true, hasSword: () => true, noSword() {} });
  let isFirst = true;
  // go(dt)：人這一格做什麼
  it.step = (go = () => { player.speed = 0; }) => {
    it.seconds += DT;
    const near = nearestOnRoad(player.x, player.y);
    Object.assign(player, { along: near.along, offRoad: near.distance, isSafe: isSafeAt(player) });
    const beat = fight.timeFor(DT);
    if (beat <= 0) return;
    fight.update(beat, { forward: 0, right: 1 }, player.heading);
    go(beat);
    fauna.update(beat, player, { hour: it.hour, rain, clockScale: 6, snap: isFirst, night: 0 });
    isFirst = false;
  };
  it.for = (seconds, go) => { for (let t = 0; t < seconds; t += DT) it.step(go); };
  it.toward = (spot, pace = RUN) => dt => {
    player.heading = Math.atan2(spot.y - player.y, spot.x - player.x);
    const wanted = distance(player, spot) < 0.4 ? 0 : pace * (1 - 0.32 * surfaceAt(player.x, player.y, 'mud'));
    player.speed += (wanted - player.speed) * easeFactor(dt, 6);
    const to = { x: player.x + Math.cos(player.heading) * player.speed * dt, y: player.y + Math.sin(player.heading) * player.speed * dt };
    if (canStandAt(to.x, to.y)) Object.assign(player, to);
  };
  it.step();
  return Object.assign(it, { fauna, fight, wolves: fauna.pond?.wolves ?? [], pond: fauna.pond, sow: fauna.herds.mother });
}

const rng = seed => () => {
  seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) | 0;
  return ((seed ^ (seed >>> 14)) >>> 0) / 4294967296;
};

// 一個人走近那兩隻狼，被追，愣一下，轉身跑進泥塘。
// wide：從狼的任一邊被追，不一定在泥塘和狼中間；edge：一踏進泥水就停；roamer：追人的是四處走動的狼，從任一個方向來
// struck：先砍過牠們；stays：進了泥塘就站住，不然一路跑到路上；off：把對峙關掉來比
export async function flee(seed, { hour = 11, phone = false, struck = false, stays = true, off = false, wide = false, edge = false, roamer = false } = {}) {
  Math.random = rng(seed * 19 + 7);
  const dice = rng(seed * 7919 + 13);
  const around = dice() * Math.PI * 2;
  const nearDen = { x: beyond(35).x + Math.cos(around) * 21, y: beyond(35).y + Math.sin(around) * 21 };
  const at = roamer ? beyond(14 + 12 * dice(), around) : wide && distance(nearDen, pond) > 12 ? nearDen : beyond(14 + 4 * dice(), (dice() - 0.5) * 1.6);
  const it = await open({ hour, phone, at });
  const { player } = it;
  const wolves = roamer ? it.fauna.roam.pools.wolf.slice(0, 2) : it.wolves;
  if (roamer) it.fauna.roam.update = () => {}; // 只放這兩隻，別收走
  if (roamer) wolves.forEach((wolf, i) => {
    const home = { x: at.x + (at.x - pond.x) * 0.9 + 3 * i, y: at.y + (at.y - pond.y) * 0.9, within: 3, seed: i + 5 };
    Object.assign(wolf, { isOut: true, isBold: true, troop: 99, rises: 0, home });
  });
  if (off) it.pond.rested = { get: () => Infinity, set() {}, delete() {} };
  const chased = () => wolves.some(wolf => wolf.isHunting);
  const [first] = wolves;
  while (!chased() && it.seconds < 60) it.step(it.toward(first, 2.55));
  if (!chased()) return null;
  if (struck) for (const wolf of wolves) wolf.strike(40, player, { floors: false });
  const from = { x: player.x, y: player.y };
  it.for(0.3 + 0.7 * dice(), it.toward(player, 0));
  const spot = { x: pond.x + (dice() - 0.5) * 7, y: pond.y + (dice() - 0.5) * 7 }; // 塘裡隨便一處
  const ends = it.seconds + 25;
  while (distance(player, pond) > POOL - (edge ? 0.3 : 0) && it.seconds < ends) it.step(it.toward(spot));
  if (edge) Object.assign(spot, { x: player.x, y: player.y });
  const entered = it.seconds;
  const beforeLife = player.life;
  let quiet = null;
  const goal = stays ? spot : pointOnRoad(STOP_AT.wallow + 12);
  while (it.seconds < entered + 20) {
    it.step(it.toward(goal));
    if (chased()) quiet = null;
    else quiet ??= it.seconds - entered;
  }
  const bites = it.hits.filter(({ kind, at }) => kind === 'wolf' && at > entered + 1.5).length; // 進塘時已經預告的那一下不算
  return { isAway: quiet !== null && quiet < 5 && !bites && player.life > 0, quiet, bites, sowHits: it.hits.filter(({ kind }) => kind === 'boar').length, beforeLife, life: player.life, ran: distance(from, pond) };
}
