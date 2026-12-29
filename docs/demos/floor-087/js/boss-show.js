// 守層戰的演出：每個招式的蓄力、出手、命中與餘韻，由 boss-fx.js 的粒子、碎鋼、裂痕與殼面組成。只負責好看，不影響判定。
// 顏色的意思固定：冷藍是鯨魚的共鳴、琥珀是可以彈反、紅是擋不住。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { DECAL, LOOK, SHELL } from './boss-fx.js';
import { clamp, smooth } from './boss-clips.js';

const { abs, atan2, cos, exp, hypot, max, min, sin, sqrt, PI, random } = Math;
export const TINT = { ice: [.30, 1.0, 3.0], white: [1.9, 2.3, 3.0], amber: [3.0, 1.22, .20], red: [3.0, .16, .05], hot: [4.2, 1.75, .42], dust: [.84, .87, .92], soot: [.36, .39, .45], vapour: [.92, .97, 1.05], steel: [.95, 1.0, 1.1] };
const { smoke: SMOKE, spark: SPARK, ember: EMBER, flake: FLAKE, poly: POLY, star: STAR, vapour: VAPOUR, bolt: BOLT, ring: RING } = LOOK;
/** 沿著脊椎取點：骨骼、靜止座標、身體粗細 */
const SPINE = [['head', 0, 0, 9.4, 1.8], ['chest', 0, 0, 5.8, 2.6], ['chest', 0, 0, 1.9, 3.0], ['waist', 0, 0, -1.7, 2.7], ['loin', 0, 0, -5.3, 2.1], ['tail1', 0, 0, -8.4, 1.4], ['tail2', 0, 0, -11.2, 1.0]];
const rnd = (a, b) => a + (b - a) * random();

export function createShow({ fx, floor, actor, sockets, audio, calm }) {
  const { put, shard, decal, mark, shell, boom, trail, count, anchors } = fx, S = {}, P = new THREE.Vector3(), Q = new THREE.Vector3(), F = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0), glows = Array.from({ length: 16 }, () => ({ p: new THREE.Vector3(), size: 1, c: TINT.ice, k: 0 }));
  for (const k of Object.keys(sockets)) S[k] = new THREE.Vector3();
  let lit = 0, vol = 1, beat = 0, last = 0;
  const lines = { finL: -1, finR: -1, flukeL: -1, flukeR: -1 };
  /** 這一幀要產生幾顆：rate 每秒幾顆 */
  const some = (rate, dt) => count(rate * dt);
  /** 身體表面隨便一點，寫進 out */
  const skin = (out, i = Math.floor(random() * SPINE.length), k = 1) => { const [b, x, y, z, r] = SPINE[i], a = random() * 6.283, e = rnd(-1, 1), q = sqrt(1 - e * e) * r * k; return actor.point(b, out.set(x + cos(a) * q, y + sin(a) * q * .8, z + e * r), out); };

  const dust = (x, y, z, vx, vy, vz, s0, s1, life, a = .5, c = TINT.dust, delay = 0) => put(SMOKE, x, y, z, vx, vy, vz, life, c, 1, a, s0, s1, 1.7, -.12, 0, delay);
  const spark = (x, y, z, vx, vy, vz, life, c, k = 1.6, r = .030, grav = 13) => put(SPARK, x, y, z, vx, vy, vz, life, c, k, 0, r, r * .5, .8, grav, .045);
  const ember = (x, y, z, vx, vy, vz, life, c, k = 1.4, r = .05) => put(EMBER, x, y, z, vx, vy, vz, life, c, k, 0, r, r * .6, 1.1, -.35);
  const wide = fx.lite ? .4 : 1;                                   // 低畫質會把疊在一起的大片藍光擠成一塊亮青色，先減弱
  const star = (p, r, c, k = 1.6, life = .22) => put(STAR, p.x, p.y, p.z, 0, 0, 0, life, c, k * (calm() ? .35 : 1), 0, r * .5, r);
  const light = (x, z, r, c, k, life = .4) => decal(DECAL.light, x, z, r, r, 0, life, c, k * (calm() ? .4 : .5));
  const glow = (p, size, c, k) => { if (lit < glows.length && k > .01) { const g = glows[lit++]; g.p.copy(p); g.size = size; g.c = c; g.k = k; } };

  /** 四散的火花與碎鋼。up 越大越往上噴 */
  function burst(x, y, z, k, c, { sparks = 26, shards = 6, up = 1, warm = 0, size = 1 } = {}) {
    for (let i = count(sparks); i--;) { const a = random() * 6.283, v = rnd(3, 11) * k; spark(x, y, z, cos(a) * v, rnd(.2, 1) * 9 * k * up, sin(a) * v, rnd(.35, .95), random() < .3 ? TINT.white : c, 1.5, .026 * (.6 + k * .5) * max(1, size)); }
    for (let i = count(shards); i--;) { const a = random() * 6.283, v = rnd(2, 6.5) * k, l = rnd(.07, .30) * size; shard(x + cos(a) * .3, y + .1, z + sin(a) * .3, cos(a) * v, rnd(4, 9.5) * sqrt(k) * up, sin(a) * v, l, l * rnd(.3, .6), l * rnd(.2, .45), rnd(.8, 2.2), warm); }
  }
  /** 往外滾開的一圈塵土 */
  function dustRing(x, z, r, v, n, s, life = 1.6, a = .5) {
    for (let i = count(n); i--;) { const q = random() * 6.283, e = rnd(.75, 1.2), c = cos(q), d = sin(q); dust(x + c * r, floor + .25 * s, z + d * r, c * v * e, rnd(.1, 1.1) * s, d * v * e, s * rnd(.35, .6), s * rnd(1.1, 1.9), life * rnd(.7, 1.3), a * rnd(.7, 1.1)); }
  }
  /** 落地：裂痕、地上的光、衝擊環、塵柱、火花、碎鋼 */
  function impact(x, z, k, c, { warm = 0, crack = 1, heavy = false } = {}) {
    P.set(x, floor + .3, z);
    if (crack) decal(DECAL.crack, x, z, 2.2 * k * crack, 2.2 * k * crack, random() * 6.283, 6.5 + k, c, 1.1, 1.1 + .3 * k, 9 / sqrt(k));
    decal(DECAL.shock, x, z, 3.4 * k, 3.4 * k, 0, .30 + .16 * k, c, .8);
    light(x, z, 4.2 * k, c, .85, .34 + .06 * k);
    star(P, 1.5 * k, c, 1.7, .16);
    dustRing(x, z, .5 * k, 4.2 * sqrt(k), 11 + 5 * k, .62 * sqrt(k), 1.5);
    for (let i = count(7 + 3 * k); i--;) dust(x + rnd(-.3, .3) * k, floor + .1, z + rnd(-.3, .3) * k, rnd(-2.4, 2.4), rnd(2, 6.5) * sqrt(k), rnd(-2.4, 2.4), .18 * k, rnd(.5, 1.1) * sqrt(k), rnd(.6, 1.2), .5);
    burst(x, floor + .1, z, .75 + .25 * k, c, { sparks: heavy ? 60 : 24, shards: heavy ? 22 : 8, warm, size: sqrt(k) });
    for (let i = count(8 * k); i--;) ember(x + rnd(-1, 1) * k, floor + rnd(.1, .8), z + rnd(-1, 1) * k, rnd(-.7, .7), rnd(.3, 1.6), rnd(-.7, .7), rnd(1.4, 3.2), c, 1.2, .035);
  }
  /** 扇形的衝擊：塵浪一路往外掀，sweep 不為 0 時沿著掃過的方向依序掀起 */
  function fan(x, z, facing, half, r, c, warm, sweep = 0) {
    for (let i = count(90); i--;) {
      const e = rnd(-1, 1), a = facing + e * half, q = r * sqrt(rnd(.05, 1)), s = sin(a), o = cos(a), late = sweep ? (e * sweep * .5 + .5) * .24 : q * .020;
      put(SMOKE, x + s * q, floor + .15, z + o * q, s * rnd(2, 5), rnd(1.2, 5.2), o * rnd(2, 5), rnd(.8, 1.7), TINT.dust, 1, rnd(.35, .6), .25, rnd(.8, 1.7), 1.9, .6, 0, late);
    }
    for (let i = count(80); i--;) { const e = rnd(-1, 1), a = facing + e * half, q = r * sqrt(random()), s = sin(a), o = cos(a); put(i % 3 ? SPARK : FLAKE, x + s * q, floor + .1, z + o * q, s * rnd(3, 9), rnd(3, 9), o * rnd(3, 9), rnd(.5, 1.1), i % 3 ? c : TINT.steel, i % 3 ? 1.5 : 1, 0, .03, i % 3 ? .015 : .06, .8, 13, i % 3 ? .045 : 0, sweep ? (e * sweep * .5 + .5) * .24 : q * .020); }
    for (let i = count(20); i--;) { const e = rnd(-1, 1), a = facing + e * half, q = r * rnd(.25, .95), l = rnd(.10, .34); shard(x + sin(a) * q, floor + .1, z + cos(a) * q, sin(a) * rnd(1, 4), rnd(3, 7.5), cos(a) * rnd(1, 4), l, l * .5, l * .35, 1.4, warm); }
  }
  /** 往外飛的殼面 */
  const sphere = (at, from, to, c, k, life) => boom({ kind: SHELL.ball, at: at.clone(), from, to, c, k, life, solid: .1 });
  const halo = (at, axis, from, to, band, c, k, life, delay = 0) => boom({ kind: SHELL.ring, at: at.clone(), axis: axis.clone(), from, to, band, c, k, life, delay, pow: 2 });
  const dome = (x, z, from, to, c, k, life, len = .8) => boom({ kind: SHELL.dome, at: new THREE.Vector3(x, floor, z), from, to, len, c, k, life });

  const api = {
    S, fx, impact, burst, dustRing, fan, star, light, glow, dome, halo, sphere,
    get glows() { return lit; }, glowAt: (i) => glows[i],
    /** 每幀開頭：更新各發光點的位置 */
    begin(dt, yaw, near) {
      for (const k in S) { const [b, x, y, z] = sockets[k]; actor.point(b, P.set(x, y, z), S[k]); }
      { const [, x, y, z] = sockets.mouth; S.mouth.lerp(actor.point('jaw', P.set(x, y, z), P), .5); }      // 張嘴時取上下顎中間
      F.set(sin(yaw), 0, cos(yaw));
      anchors[0].copy(S.mouth); anchors[1].copy(S.core); anchors[3].copy(S.back);
      last = beat; beat += dt; lit = 0; vol = near;
    },
    /** 每隔 s 秒一次 */
    tick: (s) => Math.floor(beat / s) !== Math.floor(last / s),
    clear() { fx.clear(); for (const k in lines) lines[k] = -1; lit = 0; },
    puff(x, z, k, c = TINT.ice) { impact(x, z, k, c, { warm: c === TINT.amber || c === TINT.hot ? 1 : 0, crack: .8 }); },

    /** 引擎噴流。k：0–1 */
    jets(dt, k, vx = 0, vy = 0, vz = 0) {
      if (k < .05) return;
      for (const e of [S.jetL, S.jetR]) {
        glow(e, -(.7 + 1.5 * k), TINT.ice, .35 + .9 * k);
        for (let i = some(70 * k * k, dt); i--;) spark(e.x, e.y, e.z, vx - F.x * rnd(10, 24) * k + rnd(-1.5, 1.5), vy + rnd(-1.5, 1.5), vz - F.z * rnd(10, 24) * k + rnd(-1.5, 1.5), rnd(.2, .5), TINT.ice, 1.5, .05, 1);
        for (let i = some(16 * k, dt); i--;) put(VAPOUR, e.x, e.y, e.z, vx * .7 - F.x * rnd(6, 13) * k, vy + rnd(-.5, .5), vz * .7 - F.z * rnd(6, 13) * k, rnd(.5, .9), TINT.vapour, 1, .34, .35, 1.0, 1.2, 0, .22);
      }
    },
    /** 掠過空中的水氣與拖尾：fast 時從鰭尖與尾鰭拉出線 */
    wake(on, c = TINT.white) {
      for (const k in lines) { if (on && lines[k] < 0) lines[k] = trail.open(c, k[0] === 'f' && k[1] === 'i' ? .22 : .30, .6); if (!on && lines[k] >= 0) { trail.close(lines[k]); lines[k] = -1; } if (lines[k] >= 0) trail.push(lines[k], S[k]); }
    },
    /** 只拉一側的拖尾：拍鰭與掃尾 */
    slash(keys, on, c, wide) { for (const k of keys) { if (on && lines[k] < 0) lines[k] = trail.open(c, wide, .34); if (!on && lines[k] >= 0) { trail.close(lines[k]); lines[k] = -1; } if (lines[k] >= 0) trail.push(lines[k], S[k]); } },

    // ---- 鱗雨
    /** 背刃上膛：一片片亮起來，電弧在刃間跳 */
    arm(dt, blades, k) {
      for (const p of blades) { glow(p, .35 + .5 * k, TINT.ice, .25 + .9 * k); for (let i = some(16 * k, dt); i--;) ember(p.x + rnd(-.8, .8), p.y - rnd(0, 1.6), p.z + rnd(-.8, .8), 0, rnd(1.5, 4), 0, rnd(.25, .5), TINT.ice, 1.6, .06); }
      if (blades.length > 1 && random() < dt * 14 * k) { const i = Math.floor(random() * (blades.length - 1)), a = blades[i], b = blades[i + 1]; put(BOLT, b.x, b.y, b.z, b.x - a.x, b.y - a.y, b.z - a.z, .16, TINT.white, 1.3, 0, .5, .5, 0, 0, 1); }
    },
    launch(p) {
      star(p, 2.2, TINT.white, 1.7, .20); halo(p, UP, .3, 3.0, .5, TINT.ice, 1.0, .34);
      for (let i = count(14); i--;) spark(p.x, p.y, p.z, rnd(-3, 3), rnd(8, 20), rnd(-3, 3), rnd(.2, .45), TINT.ice, 1.7, .04, 4);
      for (let i = count(6); i--;) dust(p.x, p.y, p.z, rnd(-2, 2), rnd(-1.5, 1), rnd(-2, 2), .3, rnd(.9, 1.5), rnd(.5, .9), .34, TINT.vapour);
      audio.fx('bossSwing', .30 * vol, 1.75);
    },
    lanceHit(x, z) { impact(x, z, 1, TINT.ice); audio.fx('bossSlam', .34 * vol, 1.6); audio.ring?.(.22 * vol, 620 + random() * 260, 1.1); audio.boom?.(.30 * vol, 92); },
    lanceBreak(x, z, w) {
      for (let i = count(26); i--;) { const h = rnd(0, 3.8); put(POLY, x + w.x * h, floor + w.y * h, z + w.z * h, rnd(-2.2, 2.2), rnd(-.2, 2.4), rnd(-2.2, 2.2), rnd(.6, 1.3), TINT.ice, 1.3, 0, rnd(.06, .20), .03, 1.6, -.4); }
      light(x, z, 2.4, TINT.ice, .5, .3); audio.fx('foeKill', .12 * vol, 1.7);
    },

    // ---- 回響
    /** 唱歌：聲波一圈圈離開嘴；庭中央同時蓄力 */
    sing(dt, k, cx, cz) {
      P.set(F.x, .05, F.z).normalize();
      if (this.tick(.24)) { halo(S.mouth, P, .8, 9, 1.3, TINT.ice, .9, .95); halo(S.core, P, 3.2, 8, .7, TINT.white, .35, .7); }
      glow(S.mouth, -(1.6 + 1.4 * k), TINT.ice, .5 + k);
      anchors[2].set(cx, floor + 1.2, cz);
      for (let i = some(80, dt); i--;) { const a = random() * 6.283, r = rnd(4, 11); put(i % 3 ? EMBER : FLAKE, cos(a) * r, rnd(-1, 2.5), sin(a) * r, 0, 2.4, 0, rnd(.5, .9), i % 3 ? TINT.ice : TINT.steel, i % 3 ? 1.6 : .9, 0, .07, .03, 0, 0, i % 3 ? 0 : 0, 0, 3); }
      shell(SHELL.ball, cx, floor + 1.2, cz, 0, 1, 0, 1, .4 + 1.5 * k, 0, TINT.ice, .5 + .9 * k, beat * .8, .3);
      glow(anchors[2], -(1.5 + 2 * k), TINT.ice, .4 + .8 * k);
      if (this.tick(.12)) light(cx, cz, 5 + 4 * k, TINT.ice, .22 + .25 * k, .5);
    },
    ringStart(cx, cz) { P.set(cx, floor + 1, cz); star(P, 5, TINT.white, 1.8, .24); impact(cx, cz, 1.9, TINT.ice); dome(cx, cz, .6, 7, TINT.ice, .8, .45, 1); audio.boom?.(.8 * vol, 62); audio.ring?.(.5 * vol, 174, 2.6); audio.fx('bossSlam', .5 * vol, .75); },
    /** 共鳴牆：摺紙一樣的波前；腳下掀起塵土，玩家那一側多一點 */
    wall(dt, cx, cz, r, k, player) {
      const near = clamp(1 - abs(hypot(player.x - cx, player.z - cz) - r) / 14, 0, 1);
      shell(SHELL.wall, cx, floor, cz, 0, 1, 0, 2.7 * smooth(r / 4), r, r, TINT.ice, k * smooth(r / 3.5), beat, 1);
      const to = atan2(player.x - cx, player.z - cz);
      for (let i = some(60 + 160 * near, dt); i--;) {
        const a = i % 3 ? to + rnd(-1, 1) * rnd(0, 1.2) : random() * 6.283, s = sin(a), c = cos(a), t = random(), x = cx + s * (r + .2), z = cz + c * (r + .2);
        if (t < .5) put(SMOKE, x, floor + .1, z, s * rnd(4, 11), rnd(.6, 3), c * rnd(4, 11), rnd(.7, 1.4), TINT.dust, 1, .42 * k, .25, rnd(.7, 1.4), 1.8, .4);
        else if (t < .8) spark(x, floor + .05, z, s * rnd(8, 15), rnd(1, 6), c * rnd(8, 15), rnd(.25, .5), random() < .4 ? TINT.red : TINT.ice, 1.4 * k, .03);
        else put(FLAKE, x, floor + .05, z, s * rnd(8, 14), rnd(2, 6), c * rnd(8, 14), rnd(.5, .9), TINT.steel, 1, 0, .06, .05, 1, 11);
      }
    },

    // ---- 掠海
    ignite() { for (const e of [S.jetL, S.jetR]) { star(e, 4.5, TINT.white, 1.6, .3); halo(e, F, .5, 5.5, 1, TINT.ice, 1.1, .5); } halo(S.back, F, 2.5, 13, 1.6, TINT.white, .7, .55); audio.boom?.(.7 * vol, 70); audio.whoosh?.(1.1, .7 * vol); },
    /** 氣流包住身體。k 濃淡，v 速度 */
    slip(dt, k, vx, vy, vz) {
      const h = hypot(vx, vy, vz) || 1, ax = -vx / h, ay = -vy / h, az = -vz / h;
      shell(SHELL.cone, S.mouth.x - ax * 2.5, S.mouth.y - ay * 2.5, S.mouth.z - az * 2.5, ax, ay, az, 24, 1.0, 6.4, TINT.vapour, .85 * k, -beat * 2.4, .8);
      shell(SHELL.cone, S.mouth.x - ax * 1.2, S.mouth.y - ay * 1.2, S.mouth.z - az * 1.2, ax, ay, az, 9, .3, 4.6, TINT.ice, .9 * k, -beat * 3.4, .1);
      for (let i = some(60 * k, dt); i--;) { skin(P, undefined, 1.25); put(VAPOUR, P.x, P.y, P.z, vx * .55, vy * .55, vz * .55, rnd(.25, .5), TINT.vapour, 1, .5, .12, .3, .5, 0, .16); }
    },
    /** 腹部擦過地面：兩側噴鋼屑、塵浪，後面留下一道發熱的溝 */
    rip(dt, x, z, yaw, run) {
      const s = sin(yaw), c = cos(yaw);
      if (run) { decal(DECAL.furrow, x - s * 2, z - c * 2, 1.4, 2.6, yaw, 9, TINT.hot, .85, 1.1, 0, 1); light(x, z, 5, TINT.hot, .24, .3); }
      for (let i = some(150, dt); i--;) { const e = random() < .5 ? -1 : 1, v = rnd(4, 14), b = rnd(-6, 4); spark(x + c * e * 1.2 + s * b, floor + .1, z - s * e * 1.2 + c * b, c * e * v + s * rnd(4, 16), rnd(2, 9), - s * e * v + c * rnd(4, 16), rnd(.4, 1), random() < .3 ? TINT.white : TINT.hot, 1.6, .036); }
      for (let i = some(75, dt); i--;) { const e = random() < .5 ? -1 : 1, v = rnd(4, 11), b = rnd(-9, 3); dust(x + c * e * 1.6 + s * b, floor + .3, z - s * e * 1.6 + c * b, c * e * v + s * 4, rnd(1.5, 5.5), - s * e * v + c * 4, .5, rnd(1.4, 2.8), rnd(1.1, 2.2), .55); }
      for (let i = some(34, dt); i--;) { const e = random() < .5 ? -1 : 1, l = rnd(.14, .5); shard(x + c * e * 1.4, floor + .2, z - s * e * 1.4, c * e * rnd(2, 8) + s * rnd(2, 8), rnd(3, 8), - s * e * rnd(2, 8) + c * rnd(2, 8), l, l * .5, l * .3, 2, 1, 3.2); }
    },

    // ---- 吞息
    /** 吸力：碎屑與光絲繞著捲進嘴裡，嘴前壓出一顆越來越亮的球 */
    inhale(dt, k, yaw, nx, nz, far, half) {
      for (let i = some(190 * k, dt); i--;) {
        const e = rnd(-1, 1), a = yaw + e * half, r = far * sqrt(rnd(.1, 1)), x = nx + sin(a) * r - S.mouth.x, z = nz + cos(a) * r - S.mouth.z, y = floor + rnd(.1, 1.8) - S.mouth.y, t = random(), w = rnd(1.2, 2.6), life = rnd(.8, 1.5);
        if (t < .55) put(SPARK, x, y, z, F.x * w, 0, F.z * w, life, random() < .3 ? TINT.white : TINT.ice, 1.0, 0, .035, .02, 0, 0, .05, 0, 1);
        else if (t < .75) put(VAPOUR, x, y, z, F.x * w, 0, F.z * w, life, TINT.vapour, 1, .55, .30, .10, 0, 0, .16, 0, 1);
        else put(FLAKE, x, y, z, F.x * w, 0, F.z * w, life, TINT.steel, 1, 0, rnd(.05, .14), .04, 0, 0, 0, 0, 1);
      }
      shell(SHELL.ball, S.mouth.x, S.mouth.y, S.mouth.z, F.x, 0, F.z, 1, .5 + 1.5 * k + .12 * sin(beat * 31), 0, TINT.ice, .5 + 1.2 * k, -beat * 1.8, .5);
      shell(SHELL.cone, S.mouth.x, S.mouth.y, S.mouth.z, F.x * .86, -.5, F.z * .86, 15, .8, 7.5, TINT.vapour, .34 * k, beat * 1.1, .6);
      glow(S.mouth, -(1.6 + 2.4 * k), TINT.ice, .4 + 1.0 * k);
      if (k > .28 && this.tick(.38)) halo(P.copy(S.mouth).addScaledVector(F, 7), F, 6.5, 1.2, .5, TINT.ice, .5, .5);
    },
    implode() { sphere(S.mouth, 6, .4, TINT.white, 1.2, .30); star(S.mouth, 4, TINT.white, 1.7, .3); },
    bite(x, z) {
      impact(x, z, 2.7, TINT.red, { heavy: true, warm: 1 }); P.set(x, floor + 1.4, z);
      halo(P, UP, 1, 15, 2.2, TINT.white, .9, .5); dome(x, z, 1, 9.5, TINT.ice, .4, .32, .55); decal(DECAL.shock, x, z, 13, 13, 0, .7, TINT.white, .6);
      audio.boom?.(1 * vol, 58); audio.ring?.(.5 * vol, 212, 1.8);
    },

    // ---- 拍鰭、掃尾
    windup(dt, p, k, c) { glow(p, -(.8 + 1.5 * k), c, .4 + .9 * k); for (let i = some(46 * k, dt); i--;) { const a = random() * 6.283, r = rnd(1, 2.4); ember(p.x + cos(a) * r, p.y + rnd(-1.4, 1.4), p.z + sin(a) * r, -cos(a) * r * 2.6, rnd(-.6, .6), -sin(a) * r * 2.6, .34, c, 1.7, .06); } },
    slam(x, z, facing, half, r) {
      const s = sin(facing), c = cos(facing), hx = x + s * 7.4, hz = z + c * 7.4;
      impact(hx, hz, 2.6, TINT.amber, { heavy: true, warm: 1 }); fan(x, z, facing, half, r, TINT.amber, 1);
      P.set(hx, floor + .6, hz); halo(P, UP, 1, 11, 1.8, TINT.amber, .8, .42); decal(DECAL.shock, hx, hz, 11, 11, 0, .6, TINT.amber, .3);
      audio.boom?.(.8 * vol, 66); audio.ring?.(.4 * vol, 262, 1.4);
    },
    sweep(x, z, facing, half, r, side) {
      fan(x, z, facing, half, r, TINT.red, 1, side); fan(x, z, facing, half, r * .7, TINT.red, 1, side);
      for (let i = 0; i < 9; i++) { const e = i / 4 - 1, a = facing + e * half * .86, q = r * .72, late = (e * side * .5 + .5) * .24; decal(DECAL.furrow, x + sin(a) * q, z + cos(a) * q, .8, 2.1, a + PI / 2, 7, TINT.hot, .6, .7, 0, 1, late); if (i % 2) decal(DECAL.light, x + sin(a) * q, z + cos(a) * q, 5, 5, 0, .4, TINT.red, .3, 1, 0, 0, late); }
      audio.boom?.(.6 * vol, 80); audio.whoosh?.(.5, .8 * vol);
    },
    parry(at, from) {
      Q.copy(from).sub(at).setY(.25).normalize(); P.copy(at).addScaledVector(Q, 1.7);
      star(P, 1.5, TINT.white, 1.2, .20); star(P, .8, TINT.hot, 1.2, .34); halo(P, Q, .2, 3.6, .22, TINT.amber, .9, .30); halo(P, UP, .3, 8, .7, TINT.white, .35, .42);
      for (let i = count(130); i--;) { const a = random() * 6.283, e = rnd(-.5, 1), v = rnd(4, 18), h = sqrt(1 - e * e * .8); spark(P.x, P.y, P.z, cos(a) * v * h + Q.x * 5, e * v * .8 + 2, sin(a) * v * h + Q.z * 5, rnd(.35, 1.1), random() < .35 ? TINT.white : TINT.hot, 1.9, .032); }
      for (let i = count(14); i--;) { const a = random() * 6.283, l = rnd(.05, .15); shard(P.x, P.y, P.z, cos(a) * rnd(2, 7), rnd(2, 7), sin(a) * rnd(2, 7), l, l * .5, l * .4, 2.4, 1); }
      light(P.x, P.z, 7, TINT.amber, .45, .35); decal(DECAL.shock, P.x, P.z, 9, 9, 0, .5, TINT.amber, .7);
      audio.ring?.(.7 * vol, 523, 2.2); audio.boom?.(.45 * vol, 110);
    },

    // ---- 墜地、掙脫、換段、倒下
    /** 被拖下來：身上冒煙、噴火花 */
    drop(dt, k, vy) {
      for (let i = some(80, dt); i--;) { skin(P); dust(P.x, P.y, P.z, rnd(-1, 1), 1.2 - vy * .06, rnd(-1, 1), .7, rnd(1.8, 3.2), rnd(1, 2), .24, random() < .6 ? TINT.soot : TINT.dust); }
      for (let i = some(80, dt); i--;) { skin(P); spark(P.x, P.y, P.z, rnd(-4, 4), rnd(0, 6), rnd(-4, 4), rnd(.4, .9), random() < .6 ? TINT.hot : TINT.ice, 1.6, .045); }
      if (k > .55 && this.tick(.10)) light(actor.pos.x, actor.pos.z, 13, TINT.red, .22 * k, .35);
    },
    crater(x, z, yaw) {
      const s = sin(yaw), c = cos(yaw);
      decal(DECAL.dust, x, z, 21, 21, 0, 16, [.07, .08, .10], 1, .42);
      decal(DECAL.crack, x, z, 18, 18, random() * 6.283, 17, TINT.hot, 1.0, 1.7, 3.2, 1.2);
      for (const e of [-10, 9]) decal(DECAL.crack, x + s * e, z + c * e, 9, 9, random() * 6.283, 14, TINT.hot, .8, 1.3, 4, .8, .04);
      decal(DECAL.shock, x, z, 30, 30, 0, 1.0, TINT.white, wide * .9); decal(DECAL.shock, x, z, 22, 22, 0, .8, TINT.hot, .6, 1, 0, 0, .10);
      light(x, z, 26, TINT.hot, .75, .6);
      P.set(x, floor + 1, z); halo(P, UP, 5, 34, 4, TINT.vapour, .5, .8);
      for (let i = count(130); i--;) {                             // 沿著身體兩側掀起的塵浪
        const e = rnd(-13, 13), side = random() < .5 ? -1 : 1, w = 3 * (1 - abs(e) / 18), v = rnd(6, 21), dx = c * side * v + s * e * .5, dz = -s * side * v + c * e * .5;
        dust(x + s * e + c * side * w, floor + .4, z + c * e - s * side * w, dx, rnd(1, 9), dz, 1.1, rnd(2.8, 5.6), rnd(1.8, 4.2), .62);
      }
      dustRing(x, z, 6, 24, 60, 2.6, 3, .5);
      for (const e of [-8, 0, 8]) for (const h of [-1, 1]) { P.set(x + s * e + c * h * 4.4, floor + .8, z + c * e - s * h * 4.4); star(P, 7, TINT.hot, 1.3, .30); }
      for (let i = 0; i < 6; i++) { const e = (i % 3 - 1) * 8, h = i < 3 ? 3.8 : -3.8; burst(x + s * e + c * h, floor + .3, z + c * e - s * h, 1.7, TINT.hot, { sparks: 30, shards: 9, up: 1.2, warm: 1, size: 2.3 }); }
      for (let i = count(26); i--;) { const e = rnd(-13, 13), h = random() < .5 ? -1 : 1; dust(x + s * e + c * h * 3.4, floor + .4, z + c * e - s * h * 3.4, c * h * rnd(2, 8), rnd(9, 20), -s * h * rnd(2, 8), .8, rnd(1.6, 3), rnd(1.1, 2), .7, TINT.dust); }      // 一開始往上噴的塵柱
      for (let i = count(60); i--;) ember(x + rnd(-13, 13), floor + rnd(.2, 3), z + rnd(-13, 13), rnd(-1, 1), rnd(.4, 2.2), rnd(-1, 1), rnd(2, 4.5), TINT.hot, 1.2, .045);
      audio.boom?.(1.2 * vol, 48); audio.boom?.(.7 * vol, 34, .09); audio.ring?.(.7 * vol, 131, 3.4); audio.fx('foeKill', .35 * vol, .6);
    },
    /** 從天而降：引擎全開，身後拖出水氣與火星，越近地面越亮 */
    meteor(dt, k, vy) {
      this.jets(dt, 1, 0, vy * .5);
      glow(S.core, -(5 + 7 * (1 - k)), TINT.white, .9 + .8 * (1 - k)); glow(S.mouth, -(2 + 2 * k), TINT.hot, .5 + k);
      for (let i = some(110, dt); i--;) { skin(P); put(VAPOUR, P.x, P.y, P.z, rnd(-3, 3), vy * .35, rnd(-3, 3), rnd(.7, 1.5), TINT.vapour, 1, .42, 1.4, 4.2, 1.1); }
      for (let i = some(150, dt); i--;) { skin(P, i % 2); spark(P.x, P.y, P.z, rnd(-4, 4), vy * .55 + rnd(0, 12), rnd(-4, 4), rnd(.3, .8), i % 3 ? TINT.ice : TINT.hot, 1.6, .07, .6); }
      if (this.tick(.30) && k > .25) { P.set(0, 1, 0); halo(S.belly, P, 3, 15, 2.2, TINT.vapour, .5, .7); }
    },
    /** 登場的著地，比被拖下來更重：第二圈衝擊、往上捲的環、四周折板震落的鋼片 */
    landing(x, z) {
      dome(x, z, 4, 22, TINT.ice, .32, .55, .4);                    // 不能大到把過場的鏡頭包進去
      P.set(x, floor + 1.2, z); halo(P, UP, 8, 58, 6, TINT.ice, .7, 1.1); halo(P, UP, 4, 46, 3, TINT.white, .6, .9, .12);
      decal(DECAL.shock, x, z, 50, 50, 0, 1.5, TINT.ice, wide * .7, 1, 0, 0, .08);
      dustRing(x, z, 12, 30, 70, 3.2, 3.6, .55);
      for (let i = count(90); i--;) { const a = random() * 6.283, r = rnd(20, 54); put(FLAKE, x + cos(a) * r, floor + rnd(14, 34), z + sin(a) * r, rnd(-1.2, 1.2), rnd(-2.6, -1), rnd(-1.2, 1.2), rnd(5, 9), TINT.steel, 1, 0, .10, .08, .1, .25, 0, rnd(0, .8)); }
    },
    /** 怒吼的第一下 */
    bellow() {
      P.set(F.x, .06, F.z).normalize();
      star(S.mouth, 7, TINT.white, 1.5, .2); sphere(S.mouth, 1, 13, TINT.ice, .4, .34);
      for (let i = 0; i < 3; i++) halo(S.mouth, P, 3, 34 - i * 4, 2.2 - i * .4, i ? TINT.ice : TINT.white, .8, .75, i * .09);
      const x = S.mouth.x, z = S.mouth.z;
      decal(DECAL.shock, x, z, 44, 44, 0, 1.2, TINT.ice, wide * .8, 1, 0, 0);
      dustRing(x, z, 5, 30, 46, 1.5, 1.5, .38);
      burst(x, floor + .3, z, 1.6, TINT.ice, { sparks: 40, shards: 14, up: .8, size: 1.8 });
    },
    /** 吼聲持續：一圈圈音波往前推，貼地的塵土跟著捲走 */
    roar(dt, k, yaw) {
      if (k < .02) return;
      P.set(F.x, .06, F.z).normalize();
      const s = sin(yaw), c = cos(yaw);
      if (this.tick(.13)) { halo(S.mouth, P, 5, 30, 1.1, TINT.ice, .34 * k, .7); decal(DECAL.shock, S.mouth.x, S.mouth.z, 34, 34, 0, .9, TINT.ice, wide * .35 * k, 1, 0, 0); }
      glow(S.mouth, -(1.7 + .5 * sin(beat * 50)), TINT.hot, .8 * k);
      for (let i = some(80 * k, dt); i--;) { const v = rnd(26, 44), h = random() < .5 ? -1 : 1, a = h * rnd(.28, .75), u = rnd(-.24, .34);      // 從嘴的兩側噴開，臉才看得清楚
        put(VAPOUR, S.mouth.x, S.mouth.y, S.mouth.z, (s * cos(a) + c * sin(a)) * v, u * v, (c * cos(a) - s * sin(a)) * v, rnd(.4, .8), TINT.vapour, 1, .16, .4, 2.6, 1.1); }
      for (let i = some(150 * k, dt); i--;) { const a = rnd(-.8, .8), d = rnd(2, 26), x = S.mouth.x + (s * cos(a) + c * sin(a)) * d, z = S.mouth.z + (c * cos(a) - s * sin(a)) * d, v = rnd(14, 26); if (i % 3) dust(x, floor + .3, z, s * v, rnd(.2, 2), c * v, .5, rnd(.9, 1.7), rnd(.5, .9), .28); else put(SPARK, x, floor + rnd(.2, 4), z, s * v * 1.5, rnd(0, 2), c * v * 1.5, rnd(.3, .6), TINT.ice, 1.3, 0, .03, .01, .4, 0, .05); }
    },
    /** 倒地時：張開的鰓冒出火星與熱氣 */
    pant(dt, spots, k) {
      for (const p of spots) {
        for (let i = some(15 * k, dt); i--;) ember(p.x + rnd(-.5, .5), p.y + rnd(-.5, .6), p.z + rnd(-.5, .5), rnd(-.8, .8), rnd(.8, 2.6), rnd(-.8, .8), rnd(.8, 1.8), TINT.hot, 1.3, .035);
        for (let i = some(5 * k, dt); i--;) spark(p.x, p.y, p.z, rnd(-4, 4), rnd(1, 5), rnd(-4, 4), rnd(.3, .6), TINT.hot, 1.5, .022);
        for (let i = some(2.2 * k, dt); i--;) dust(p.x, p.y + .6, p.z, rnd(-.3, .3), rnd(1.2, 2.2), rnd(-.3, .3), .3, 1.1, 1.8, .16, TINT.vapour);
      }
    },
    /** 掙脫前的蓄力 */
    charge(dt, k, cx, cz, r) {
      for (let i = some(150, dt); i--;) { const a = random() * 6.283, q = rnd(6, r), t = random(); put(t < .6 ? SPARK : t < .8 ? FLAKE : SMOKE, cos(a) * q, floor + rnd(.1, 5) - S.core.y, sin(a) * q, 0, rnd(.8, 1.8), 0, rnd(.6, 1.1), t < .6 ? (random() < .5 ? TINT.red : TINT.ice) : t < .8 ? TINT.steel : TINT.dust, 1.2, t < .8 ? 0 : .3, t < .8 ? .05 : .7, t < .8 ? .03 : .2, 0, 0, t < .6 ? .06 : 0, 0, 2); }
      if (random() < dt * (8 + 26 * k)) { skin(P, undefined, 1.02); skin(Q, undefined, 1.35); put(BOLT, P.x, P.y, P.z, P.x - Q.x, P.y - Q.y, P.z - Q.z, .2, random() < .5 ? TINT.white : TINT.ice, 1.3, 0, .6, .6, 0, 0, 1); }
      if (random() < dt * 16 * k) { const a = random() * 6.283, q = rnd(5, 11); skin(P, undefined, 1); put(BOLT, cx + cos(a) * q, floor + .1, cz + sin(a) * q, cx + cos(a) * q - P.x, floor - P.y, cz + sin(a) * q - P.z, .22, TINT.ice, 1.5, 0, .9, .9, 0, 0, 1); light(cx + cos(a) * q, cz + sin(a) * q, 2.4, TINT.ice, .8, .2); }
      shell(SHELL.dome, cx, floor, cz, 0, 1, 0, 1 + .5 * k, 5 + 4 * smooth(k), 0, TINT.red, (.10 + .55 * k * k) * (1 + .25 * sin(beat * 34)), beat, .6);
      if (this.tick(.32 - .18 * k)) { P.set(cx, floor + .3, cz); halo(P, UP, r, 3, 1.1, TINT.red, .3 + .4 * k, .5); }
      glow(S.core, -(2 + 2.5 * k), TINT.ice, .3 + .8 * k);
    },
    blast(cx, cz, r) {
      dome(cx, cz, 4, r * 1.12, TINT.white, 1.5, .55, .9); dome(cx, cz, 2, r * .8, TINT.ice, 1.1, .8, 1.3);
      decal(DECAL.shock, cx, cz, r * 1.5, r * 1.5, 0, .9, TINT.white, 1); decal(DECAL.crack, cx, cz, r * .95, r * .95, random() * 6.283, 11, TINT.ice, 1, 2, 6, .9); light(cx, cz, r * 1.4, TINT.ice, .9, .5);
      P.set(cx, floor + 3, cz); star(P, 9, TINT.white, 1.5, .28); halo(P, UP, 4, r * 1.7, 3, TINT.ice, .8, .6);
      dustRing(cx, cz, 7, 19, 80, 2.4, 2.3, .55); burst(cx, floor + 1.5, cz, 2.2, TINT.ice, { sparks: 90, shards: 26, up: 1.1, size: 1.8 });
      audio.boom?.(1.1 * vol, 52); audio.ring?.(.6 * vol, 147, 3); audio.fx('foeKill', .4 * vol, .75);
    },
    /** 斷掉的鎖鏈：黑鐵碎環飛散 */
    chainSnap(a, b, n = 8) {
      for (let i = count(n) + 2; i--;) { const u = random(), l = rnd(.22, .4); P.copy(a).lerp(b, u); shard(P.x, P.y, P.z, rnd(-6, 6), rnd(1, 8), rnd(-6, 6), l, l * .7, l * .9, .5, 1, 4, .30); for (let j = count(3); j--;) spark(P.x, P.y, P.z, rnd(-6, 6), rnd(-1, 6), rnd(-6, 6), rnd(.3, .7), TINT.hot, 1.6, .03); }
      star(b, 1.6, TINT.hot, 1.6, .18);
    },
    /** 卸甲：整片鎧甲被震飛 */
    shed(k) {
      for (let i = count(20) + 8; i--;) {
        skin(P, Math.floor(rnd(0, 5)), 1.05); const dx = P.x - actor.pos.x, dz = P.z - actor.pos.z, h = hypot(dx, dz) || 1, l = rnd(.7, 1.7);
        shard(P.x, P.y, P.z, dx / h * rnd(3, 10), rnd(5, 13), dz / h * rnd(3, 10), l, l * rnd(.45, .7), l * .16, 1.3, 1, 6.5, 1.12);
        star(P, 1.3, TINT.hot, 1.5, .22); for (let j = count(7); j--;) spark(P.x, P.y, P.z, dx / h * rnd(2, 12), rnd(1, 10), dz / h * rnd(2, 12), rnd(.4, 1.1), random() < .3 ? TINT.white : TINT.hot, 1.7, .036);
        dust(P.x, P.y, P.z, dx / h * 3, 2, dz / h * 3, .5, 2, 1.4, .45, TINT.soot);
      }
      audio.fx('clang', .8 * vol, .5); audio.ring?.(.6 * vol, 196 - k * 24, 2.4);
    },
    /** 倒下：先從裂縫透光，核心過載，再整隻化成多邊形往上飄 */
    die(dt, t) {
      const pop = t < 1.5 ? 7 + 9 * t : t < 2 ? 0 : 2.5;
      if (random() < pop * dt) { skin(P, undefined, 1.02); star(P, rnd(3, 6), random() < .5 ? TINT.white : TINT.ice, 1.6, .45); for (let i = count(16); i--;) { const a = random() * 6.283; spark(P.x, P.y, P.z, cos(a) * rnd(2, 9), rnd(1, 8), sin(a) * rnd(2, 9), rnd(.4, .9), TINT.ice, 1.7, .04); } audio.fx('clang', .25 * vol, rnd(.6, 1.1)); }
      if (t < 1.6) { for (let i = some(26, dt); i--;) { skin(P, undefined, .9); Q.set(rnd(-1, 1), rnd(.3, 1.8), rnd(-1, 1)).normalize(); put(SPARK, P.x, P.y, P.z, Q.x * 26, Q.y * 26, Q.z * 26, .6, random() < .5 ? TINT.white : TINT.ice, 1.5, 0, .16, .05, 4, 0, .30); } glow(S.core, -(2 + 5 * smooth(t / 1.5)), TINT.ice, .4 + smooth(t / 1.5)); shell(SHELL.ball, S.core.x, S.core.y, S.core.z, 0, 1, 0, 1, 1 + 1.3 * smooth(t / 1.5), 0, TINT.ice, 1.6 * smooth(t / 1.5), beat * 2, .1); }
      if (t >= 1.5 && t < 4.6) {
        const u = (t - 1.5) / 3;
        for (let i = some(520 * (1 - .4 * u), dt); i--;) { skin(P, undefined, rnd(.75, 1.05)); put(POLY, P.x, P.y, P.z, rnd(-.8, .8), rnd(.6, 3), rnd(-.8, .8), rnd(1.8, 4), random() < .22 ? TINT.white : TINT.ice, rnd(.8, 1.5), 0, rnd(.14, .52), .05, .35, -.9); }
        for (let i = some(50, dt); i--;) { skin(P); ember(P.x, P.y, P.z, rnd(-.6, .6), rnd(1, 3.4), rnd(-.6, .6), rnd(2, 4), TINT.white, 1.4, .05); }
        if (this.tick(.5)) light(actor.pos.x, actor.pos.z, 15, TINT.ice, .5 * (1 - u), .8);
      }
    },
    overload(cx, cz) {
      star(S.core, 14, TINT.white, 1.6, .4); halo(S.core, F, 1, 15, 2.2, TINT.white, 1, .6); star(P.set(cx, floor + 2, cz), 9, TINT.ice, 1.4, .6); dome(cx, cz, 3, 24, TINT.ice, .8, .8, .7); decal(DECAL.shock, cx, cz, 30, 30, 0, 1.2, TINT.white, 1); decal(DECAL.crack, cx, cz, 15, 15, 1, 12, TINT.ice, 1.1, 3, 4, .8);
      P.set(cx, floor + 2, cz); halo(P, UP, 3, 30, 3, TINT.ice, .9, .9); dustRing(cx, cz, 6, 14, 50, 2.2, 2.6, .5); burst(cx, floor + 2.5, cz, 2, TINT.ice, { sparks: 80, shards: 20, size: 2 });
      audio.boom?.(1.2 * vol, 44); audio.ring?.(.8 * vol, 110, 5); audio.fx('foeKill', .8 * vol, .55);
    },

    // ---- 絞盤與鎖鏈
    fire(tip, yaw) { Q.set(sin(yaw), .3, cos(yaw)).normalize(); star(tip, 2.6, TINT.hot, 1.7, .18); halo(tip, Q, .2, 2.4, .4, TINT.amber, 1, .28); for (let i = count(26); i--;) { const v = rnd(5, 17); spark(tip.x, tip.y, tip.z, Q.x * v + rnd(-3, 3), Q.y * v + rnd(-2, 4), Q.z * v + rnd(-3, 3), rnd(.2, .6), TINT.hot, 1.7, .03); } for (let i = count(9); i--;) dust(tip.x, tip.y, tip.z, Q.x * rnd(1, 6) + rnd(-1, 1), rnd(0, 1.6), Q.z * rnd(1, 6) + rnd(-1, 1), .3, rnd(1, 2.2), rnd(.6, 1.3), .20); audio.boom?.(.45 * vol, 88); },
    /** 鎖鏈繃緊：整條鏈上迸出火花，鉤子咬進鋼甲 */
    taut(a, b) { for (let i = count(46); i--;) { P.copy(a).lerp(b, random()); spark(P.x, P.y, P.z, rnd(-3, 3), rnd(-2, 4), rnd(-3, 3), rnd(.3, .8), TINT.hot, 1.6, .035); } star(b, 3.2, TINT.hot, 1.7, .22); star(a, 1.6, TINT.hot, 1.5, .2); Q.copy(b).sub(a).normalize(); halo(b, Q, .3, 4, .7, TINT.amber, .9, .35); for (let i = count(10); i--;) { const l = rnd(.12, .3); shard(b.x, b.y, b.z, rnd(-5, 5), rnd(0, 6), rnd(-5, 5), l, l * .5, l * .3, 2, 1); } audio.ring?.(.6 * vol, 330, 1.8); audio.boom?.(.4 * vol, 96); },
    /** 拉扯中的鎖鏈偶爾掉火花 */
    strain(dt, a, b) { for (let i = some(14, dt); i--;) { P.copy(a).lerp(b, random() < .5 ? rnd(.94, 1) : random()); spark(P.x, P.y, P.z, rnd(-1.6, 1.6), rnd(-1, 2), rnd(-1.6, 1.6), rnd(.3, .7), TINT.hot, 1.4, .026); } },
    latch(p, broke) { star(p, broke ? 2 : 1.1, TINT.hot, 1.7, .18); burst(p.x, p.y, p.z, broke ? 1.1 : .7, TINT.hot, { sparks: broke ? 50 : 24, shards: broke ? 9 : 3, up: .6, warm: 1, size: .6 }); if (broke) audio.ring?.(.4, 440, 1.2); },
    dispose() { fx.dispose(); }
  };
  return api;
}
