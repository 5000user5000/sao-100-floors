// 野獸什麼時候出招、什麼時候打到、打多少、躲不躲得掉：照劇本演一遍，把每件事發生在第幾格記下來。
// foe-timing.json 是同一份劇本在手感改版以前（1197a0fa）記下的。重記見 foe-timing.mjs
import { registerHooks } from 'node:module';
import './load-map.js';

const THREE = `const it = () => new Proxy(function () {}, { get: (t, key) => (key === Symbol.toPrimitive ? () => 0 : key === 'then' ? undefined : it()), apply: () => it(), construct: () => it(), set: () => true }); export const SphereGeometry = it(), MeshBasicMaterial = it(); export class Mesh { constructor() { this.visible = true; this.userData = {}; this.position = { x: 0, y: 0, z: 0 }; this.scale = { setScalar() {} }; } clone() { return new Mesh(); } }`;
const BODY = name => `export class ${name} { constructor() { this.mesh = { visible: false }; this.push = 0; } update() {} }`;
const FAKES = {
  'beasts/wolf-body.js': BODY('WolfBody'),
  'beasts/boar-body.js': BODY('BoarBody'),
  'people/sword-arm.js': 'export const swingAt = () => null;',
  'beasts/fur.js': 'export const createFurMaterial = () => ({ material: {}, mud: { value: 0 }, setMud() {} });',
  'beasts/footing.js': 'export const groundUnder = () => null; export const standOnGround = () => {}; export const raiseDust = () => {}; export const throwSoil = () => {};',
};
registerHooks({
  resolve(name, context, next) {
    if (name === 'three') return { url: `data:text/javascript,${encodeURIComponent(THREE)}`, shortCircuit: true };
    const found = next(name, context);
    const fake = Object.keys(FAKES).find(file => found.url.endsWith(`/${file}`));
    return fake ? { url: `data:text/javascript,${encodeURIComponent(FAKES[fake])}`, shortCircuit: true } : found;
  },
});
globalThis.matchMedia ??= () => ({ matches: false });

export async function load(root) {
  const from = file => import(new URL(file, root));
  const [{ BoarHerds }, { LoneWolves }, { Fight, MOVES }, { STRAYS }, { straysFrom }] = await Promise.all(['beasts/boars.js', 'beasts/lone-wolves.js', 'fight/fight.js', 'legs/meadow/boar-places.js', 'beasts/strays.js'].map(from));
  return { BoarHerds, LoneWolves, Fight, MOVES, home: straysFrom([STRAYS[0]])[0] };
}

export const KINDS = ['boar', 'old-boar', 'wolf', 'north'];
export const RATES = [30, 60, 144];
// away 一開始離幾公尺；acts：第幾秒做什麼；cuts：第幾秒挨哪一招，不管牠站在哪（手感改了退多遠，砍不砍得到就不同了）；walks：從第幾秒起往哪邊走、走多快（牠衝過來的方向是 -x）
export const SCRIPTS = {
  站著挨: { away: 3 },
  貼身挨: { away: 1.05 },
  遠一點挨: { away: 7.3 },
  迎上去: { away: 6, walks: [0.5, 2, 0] },
  往後退: { away: 3, walks: [0.8, -2, 0] },
  往旁邊讓: { away: 4, walks: [0.7, 0, 2.6] },
  看準了閃: { away: 3, acts: [[1.0, 'dodge', 0, 1]] },
  早一點閃: { away: 3, acts: [[0.62, 'dodge', 0, 0]] },
  晚一點閃: { away: 3, acts: [[1.28, 'dodge', 0, 1]] },
  撞完馬上砍: { away: 3, cuts: [[1.5, 'basic'], [1.95, 'basic'], [2.4, 'basic'], [2.9, 'basic']] },
  撞完用劍技: { away: 3, cuts: [[1.45, 0], [2.6, 1]] },
  撞完劈倒: { away: 3, cuts: [[1.5, 2]] },
  刨地時砍: { away: 3, cuts: [[0.4, 'basic']] },
  衝過來時砍: { away: 7.3, cuts: [[1.1, 'basic'], [1.3, 1]] },
  只剩一點點: { away: 7.55 },
};

// 回傳 { moods: [[第幾格, 心情]…], blows: [[第幾格, 扣多少或「閃開」]…] }。seconds 秒內的每一件
export function play({ BoarHerds, LoneWolves, Fight, MOVES, home }, kind, rate, { away, acts = [], cuts = [], walks = null }, seconds = 7) {
  const chance = Math.random;
  Math.random = () => 0.5; // 塵土、休息多久都不靠運氣
  try {
    const dt = 1 / rate;
    let frame = 0;
    const moods = [], blows = [];
    const player = {
      x: home.x - away, y: home.y, heading: 0, height: 0, speed: 0, life: 1e6, isSafe: false, isDown: false, seat: null, push: { x: 0, y: 0 }, stance: null,
      figure: { drawSword() {} },
      nudge() {},
      hurt(damage) { this.life -= damage; blows.push([frame, damage]); },
    };
    const sound = { at() {} };
    const forBeasts = { scene: { add() {} }, sound, puffs: {}, canStandAt: () => true, hurtPlayer: (...blow) => fight.takes(...blow), quality: { name: 'desktop', beasts: { simulateWithin: 500, visible: 14 }, shadows: null } };
    const isWolf = kind === 'wolf' || kind === 'north';
    const herd = isWolf ? new LoneWolves(forBeasts, 1, kind === 'north' ? 'north-road' : 'meadow') : new BoarHerds(forBeasts);
    const [foe] = isWolf ? herd.wolves : herd.addRoamers(1, forBeasts.scene, { isOld: kind === 'old-boar' });
    Object.assign(foe, { isOut: true, awake: true, x: home.x, y: home.y, heading: Math.PI, home: { x: home.x, y: home.y, within: 1, seed: 3 }, mayCome: () => true, isBold: true, isStruck: true, anger: 1e6, angryFor: 1e6, life: 1e6, fullLife: 1e6, dice: () => 1 }); // dice：擲出來都撐不住，見 beasts/nerve.js。這裡只比別的有沒有變
    if (isWolf) foe.restFor = 0;
    const effects = { slash() {}, burst() {}, shatter() {}, number: (_, text) => text === '閃開' && blows.push([frame, text]) };
    const fight = new Fight({ player, fauna: isWolf ? { loners: herd } : { herds: herd }, effects, sound, view: {}, canAct: () => true, hasSword: () => true, noSword() {} });
    const intent = { forward: 0, right: 0 };
    const moodOf = () => (isWolf ? (foe.liesFor ? 'down' : foe.hurtFor ? 'hurt' : !foe.bite ? 'free' : foe.bite.seconds < 0.6 ? 'crouch' : foe.bite.seconds < 0.84 ? 'leap' : 'land') : foe.mood);
    const left = [...acts], hits = [...cuts];
    for (; frame < seconds * rate; frame++) {
      const now = frame * dt;
      Object.assign(intent, { forward: 0, right: 0 });
      if (left.length && now >= left[0][0] - 1e-9) {
        const [, what, forward = 0, right = 0] = left.shift();
        Object.assign(intent, { forward, right });
        fight.press(what);
      }
      fight.update(dt, intent, 0);
      if (hits.length && now >= hits[0][0] - 1e-9) foe.strike(20, player, MOVES[hits.shift()[1]]);
      const { slide } = player.stance ?? {};
      if (slide) Object.assign(player, { x: player.x + slide.x * dt, y: player.y + slide.y * dt });
      player.speed = walks && now >= walks[0] && now < walks[0] + 1.4 ? Math.hypot(walks[1], walks[2]) : 0;
      if (player.speed) Object.assign(player, { x: player.x + walks[1] * dt, y: player.y + walks[2] * dt });
      if (isWolf) herd.update(dt, player, now);
      else herd.update(dt, {}, player, now, false);
      if (moodOf() !== moods.at(-1)?.[1]) moods.push([frame, moodOf()]);
    }
    return { moods, blows };
  } finally {
    Math.random = chance;
  }
}
