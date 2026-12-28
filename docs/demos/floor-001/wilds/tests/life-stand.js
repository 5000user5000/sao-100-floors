// 血、藥水、倒下的測試共用：假的身體，和一格一格走的一個人
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import './load-map.js';

const FAKES = {
  'people/person.js': `export const HELD_IN = {}; export const blanketFor = () => ({ rotation: {}, position: { set() {} } });
    export class Person { constructor() { this.mesh = { position: { set() {} }, rotation: { set() {} } }; this.steps = 0; } update(dt, speed, pose, about) { this.shown = pose; this.about = about; } hold() {} drawSword() {} wearSword() {} }`,
  'beasts/footing.js': 'export const groundUnder = () => null;',
  'places/seats.js': 'export const seatNear = () => null; export const registerSeats = () => {};',
  'legs/marsh/fauna.js': 'export const alongWay = () => ({ x: 0, y: 0, heading: 0 }); export const herdProgress = () => null;',
};
registerHooks({
  resolve(name, context, next) {
    const found = next(name, context);
    const fake = Object.keys(FAKES).find(file => found.url.endsWith(`/${file}`));
    return fake ? { url: `data:text/javascript,${encodeURIComponent(FAKES[fake])}`, shortCircuit: true } : found;
  },
});
const { Player } = await import('../play/player.js');
const { Deeds } = await import('../play/deeds.js');
const { Potion } = await import('../play/potion.js');

export const DT = 1 / 60;
export const STAND = { forward: 0, right: 0 };
export const WALK = { forward: 1, right: 0 };

// 一個人站在草原路上第 along 公尺
export function open({ along = 700, right = 9, ...more } = {}) {
  const heard = [];
  const falls = [];
  const sound = { at: kind => heard.push(kind) };
  const player = new Player({
    scene: { add() {} }, quality: { people: {} }, solids: [], walls: [], people: { solids: [] }, sound, whyBlocked: () => null,
    footingSound: () => 'grass', onBlocked() {}, onHurt() {}, onFall: (...said) => falls.push(said), ...more,
  });
  player.placeOnRoad(along, right);
  const fight = { move: null, slide: null, hurtFor: 0, sheathe() { this.isSheathed = true; } };
  const townsfolk = { people: [], deeds: new Set(), nearest: null };
  const deeds = new Deeds({ townsfolk, say() {}, sound, quality: {} });
  const done = [];
  const potion = new Potion({ player, fight, sound, canAct: () => !player.isDown, onDone: isGone => done.push(isGone) });
  const p = {
    player, fight, deeds, potion, heard, falls, done,
    // seconds 秒，一格一格走，順序和 main.js 一樣
    run(seconds, intent = STAND) {
      for (let i = 0; i < Math.round(seconds / DT); i++) {
        potion.update(DT);
        player.update(DT, intent, player.heading);
        deeds.update(DT, player, { hour: 12, season: {} });
        player.pose = potion.pose ?? deeds.pose;
      }
      return p;
    },
    hit(damage) {
      player.hurt(damage, { x: player.x + 1, y: player.y }, '野豬');
      return p;
    },
    sitAt(at) {
      Object.assign(player, { x: at.x, y: at.y, speed: 0 });
      deeds.sit();
      return p;
    },
  };
  return p.run(DT);
}
export const near = (value, wanted, slack, text) => assert.ok(Math.abs(value - wanted) <= slack, `${text}：${value}，應該是 ${wanted}`);
