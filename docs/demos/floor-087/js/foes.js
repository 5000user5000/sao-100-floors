// 聖殿的守衛：沉睡、醒來、追擊、出招、失衡與碎散。只在迷宮裡行動；同一時間只有一隻會出招，其餘在外圍等。
// 動作在 foes-clips.js，出招的命中時刻與露出破綻的時段由動作的事件決定。數值是機制原型的試作值。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { covers, createGroundWarn } from '../../../shared/ground-warn/ground-warn.js';
import { Animator, compileClips } from './rig.js';
import { SENTINEL, KEEPER, CRAWLER, CRANE } from './foes-clips.js';

const { abs, atan2, cos, hypot, max, min, sin, PI, random } = Math, DEG = PI / 180;
const wrap = (a) => atan2(sin(a), cos(a)), clamp = (x, a, b) => min(b, max(a, x)), breathe = () => new Promise((r) => setTimeout(r));

/**
 * see 看得到的距離、wake 驚醒距離、turn 轉身（弧度／秒）、armour 正面折甲、leash 離原位最遠幾公尺。
 * 招式：clip 動作、at 命中時刻、reach 打得到的距離、half 左右各幾度、from 多近才出手、hard 擋不住、w 出招機率。
 */
export const KIND = {
  sentinel: { hp: 11500, level: 108, r: .46, h: 2.3, see: 12, wake: 6.5, speed: 1.55, turn: 2.0, armour: true, leash: 26, rest: [.9, 1.7], col: 320,
    moves: [{ clip: 'slash', at: 1.02, reach: 2.5, half: 62, from: 2.0, dmg: 2300, w: 3 }, { clip: 'heavy', at: 1.28, reach: 2.6, half: 48, from: 2.1, dmg: 4600, heavy: true, w: 2 }] },
  crawler: { hp: 5600, level: 107, r: .42, h: .8, see: 10, wake: 4.2, speed: 1.9, turn: 3.0, leash: 20, rest: [1.1, 2.1], col: 140,
    moves: [{ clip: 'lunge', at: .98, reach: 1.75, half: 42, from: 1.35, dmg: 1450, w: 1 }] },
  crane: { hp: 7600, level: 108, r: .45, h: 1.6, see: 15, wake: 8.5, speed: 3.6, turn: 3.2, fly: true, leash: 30, rest: [1.6, 2.8], col: 180,
    moves: [{ clip: 'dive', at: 1.0, reach: 1.95, half: 50, from: 6.6, near: 3.2, dmg: 1700, w: 1 }] },
  keeper: { hp: 38000, level: 110, r: .72, h: 3.2, see: 14, wake: 7.2, speed: 1.3, turn: 1.7, armour: true, elite: true, leash: 7, rest: [.7, 1.3], col: 2600,
    moves: [{ clip: 'slash', at: 1.06, reach: 2.95, half: 66, from: 2.45, dmg: 2900, w: 3 }, { clip: 'heavy', at: 1.34, reach: 3.15, half: 46, from: 2.6, dmg: 5600, heavy: true, w: 2 },
      { clip: 'sweep', at: 1.24, reach: 3.05, half: 181, from: 2.5, dmg: 3900, hard: true, w: 1 }, { clip: 'slam', at: 1.44, reach: 2.95, half: 60, from: 2.5, dmg: 5200, heavy: true, hard: true, w: 1.4 }] }
};
const HOVER = 1.05;                                                // 鋼鶴飛行時原點離地高度（身體再高 .8 m）
const FRONT = 75 * DEG;

export async function createFoes(kit, rigs, list) {
  const { body, audio, progress } = kit, src = { sentinel: SENTINEL, crawler: CRAWLER, crane: CRANE, keeper: KEEPER }, clips = {};
  for (const k of Object.keys(src)) { await breathe(); clips[k] = compileClips(rigs[k], src[k]); }       // 每種幾十到兩百毫秒，分開算，載入動畫才不會停住
  const foes = [], P = new THREE.Vector3(), eye = new THREE.Vector3(), dir = new THREE.Vector3();
  let token = null, tick = 0, red = false;
  // 擋不住的招式用共用的地面預警。同時只有一隻會出招，一個就夠；顯示的範圍就是判定的範圍
  const warn = createGroundWarn({ THREE, scene: kit.group, calm: kit.calm() });
  const area = (f, m) => ({ x: f.pos.x, y: f.K.fly ? f.floor ?? f.base : f.pos.y, z: f.pos.z, radius: m.reach + .3, facing: f.actor.yaw, halfAngle: min(PI, m.half * DEG) });

  /** 往下找可站的地面；飛行與懸空時用該層的樓板高度 */
  const ground = (f) => { const y = body.floor(f.pos.x, f.pos.y + 1.0, f.pos.z, 2.4); return y > -Infinity ? y : f.base; };
  const heard = (name, f, g = .6, r = 1) => audio.fx(name, g * kit.near(f.pos), r * (.96 + random() * .08));

  for (const s of list) {
    const K = KIND[s.kind], rig = rigs[s.kind], actor = rig.actor(), f = { ...s, K, rig, actor, base: s.at[1], pos: actor.pos, home: new THREE.Vector3(...s.at), trail: [], state: 'sleep', hp: K.hp, open: false };
    f.anim = new Animator(rig, actor, clips[s.kind], (e, clip) => event(f, e, clip));
    reset(f);
    foes.push(f);
  }
  /** 回到原位沉睡。dead：守楔者倒下後不再出現 */
  function reset(f, revive = false) {
    if (token === f) token = null;
    if (f.K.elite ? progress.slain.includes(f.id) : f.state === 'dead' && !revive) { f.state = 'dead'; f.actor.visible = false; return; }
    Object.assign(f, { state: 'sleep', hp: f.K.hp, open: false, cool: 1, lost: 0, sees: false, sinceSeen: 9, t: 0, hurtT: 0, shown: 0, move: null, last: null, moving: false, spin: 0, hang: 0, side: random() < .5 ? -1 : 1 });
    f.trail.length = 0;
    f.pos.copy(f.home);
    Object.assign(f.actor, { yaw: f.yaw, tilt: 0, glow: 0, dissolve: 0, flash: 0, visible: true });
    f.anim.play('sleep', { fade: 0, restart: true });
    f.anim.update(0);
  }
  const play = (f, clip, o) => { f.anim.play(clip, { restart: true, ...o }); };
  const go = (f, state, clip, o) => { f.state = state; f.t = 0; f.open = false; if (state !== 'attack' && token === f) token = null; if (clip) play(f, clip, o); };

  function event(f, e, clip) {
    if (e === 'open') { if (clip !== 'death') { f.open = true; heard('plate', f, .5, 1.5); } } else if (e === 'close') f.open = false;
    else if (e === 'eye') { f.actor.glow = 1; heard('foeTell', f, .35, .7); }
    else if (e === 'tell') heard('foeTell', f, f.move?.hard ? .75 : .5, f.move?.hard ? .75 : f.move?.heavy ? .9 : 1.15);
    else if (e === 'thud' || e === 'fan') heard('foeStep', f, .5, .9);
    else if (e === 'flap') heard('foeSwing', f, .4, .8);
    else if (e === 'hit') strike(f);
  }
  /** 招式的命中瞬間：玩家在範圍內才交給戰鬥模組判定 */
  function strike(f) {
    const m = f.move, p = kit.listener;
    if (!m || f.state !== 'attack') return;
    heard(m.clip === 'slam' ? 'foeSlam' : 'foeSwing', f, m.heavy ? .8 : .6, m.heavy ? .85 : 1.05);
    if (m.clip === 'slam') kit.shake(.5 * kit.near(f.pos));
    if (m.hard) { warn.land(); red = false; }
    if (!covers(area(f, m), p.x, p.z) || abs(p.y - f.base) > 2.4 || (m.hard && p.y > f.base + .7 && m.clip === 'sweep') || !sees(f, p)) return;      // 橫掃可以跳過；隔著牆打不到
    if (kit.hurt({ value: m.dmg * (.94 + random() * .12), foe: f, heavy: !!m.heavy, hard: !!m.hard }) === 'parry') stagger(f);
  }
  function stagger(f) { go(f, 'stagger', 'stagger', { fade: .1 }); f.move = null; heard('foeGroan', f, .7, 1.1); }

  /** 玩家的劍打中：回傳實際傷害與打在哪裡 */
  function damage(f, value, from, { heavy = false } = {}) {
    if (f.state === 'dead') return null;
    const side = abs(wrap(atan2(from.x - f.pos.x, from.z - f.pos.z) - f.actor.yaw)), asleep = f.state === 'sleep' || f.state === 'return';
    const armoured = !!f.K.armour && !f.open && !asleep && f.state !== 'wake' && side < FRONT, weak = f.open || f.state === 'stagger' || asleep;
    const dealt = Math.max(1, Math.round(value * (armoured ? .2 : weak ? 1.35 : side > 110 * DEG ? 1.15 : 1) * (.94 + random() * .12)));
    f.hp = max(0, f.hp - dealt);
    f.shown = 6;
    f.actor.flash = armoured ? .06 : .2;
    if (f.hp <= 0) die(f);
    else if (asleep) { wake(f); f.lost = 0; } else if (!armoured && f.state === 'hunt' && f.hurtT <= 0) { f.hurtT = f.K.elite ? 4 : 1.4; go(f, 'hurt', 'hurt', { fade: .05 }); } else if (heavy && weak && f.state === 'hurt') f.t = 0;
    return { value: dealt, armoured, weak, dead: f.hp <= 0, foe: f };
  }
  function die(f) {
    const first = !progress.slain.includes(f.id);
    go(f, 'dead', 'death', { fade: .06 });
    f.move = null;
    f.shattered = false;
    kit.stop(6);
    if (first) progress.mark('slain', f.id);
    kit.onSlain(f, first ? f.K.col : 0);
  }
  function wake(f) {
    go(f, 'wake', 'wake', { fade: .1, speed: f.K.elite ? 1 : 1.25 });
    f.last = kit.listener.clone();
    kit.onWake(f);
  }

  const sees = (f, p) => {
    eye.set(f.pos.x, f.pos.y + min(1.7, f.K.h), f.pos.z);
    dir.set(p.x, p.y + 1.4, p.z).sub(eye);
    const d = dir.length();
    return d < .3 || !body.cast(eye, dir.divideScalar(d), d - .25);
  };
  function face(f, yaw, dt, rate) { const e = wrap(yaw - f.actor.yaw); f.actor.yaw = wrap(f.actor.yaw + clamp(e, -rate * dt, rate * dt)); return e; }
  /** 往一點走：先轉過去，轉得差不多才邁步 */
  function walk(f, x, z, dt, speed = f.K.speed) {
    const dx = x - f.pos.x, dz = z - f.pos.z, d = hypot(dx, dz) || 1, e = abs(face(f, atan2(dx, dz), dt, f.K.turn)), k = clamp(cos(e) * 1.6 - .5, 0, 1) * min(1, d / .3), y = f.actor.yaw;
    f.pos.x += sin(y) * speed * k * dt;
    f.pos.z += cos(y) * speed * k * dt;
    f.moving = k > .05 || e > .25;
    return d;
  }
  function settle(f, dt) {                                         // 牆面、同伴與離地高度
    if (!f.K.fly) { body.walls(f.pos, f.K.h, null, .5); if ((tick + foes.indexOf(f)) % 4 === 0) f.floor = ground(f); f.pos.y += ((f.floor ?? f.base) - f.pos.y) * min(1, dt * 12); }
    if (f.K.elite) { const x = f.pos.x - f.home.x, z = f.pos.z - f.home.z, l = hypot(x, z), r = f.room - 1; if (l > r) { f.pos.x = f.home.x + x * r / l; f.pos.z = f.home.z + z * r / l; } }
    for (const o of foes) if (o !== f && o.level === f.level && o.state !== 'dead' && abs(o.pos.y - f.pos.y) < 2) {
      const dx = f.pos.x - o.pos.x, dz = f.pos.z - o.pos.z, d = hypot(dx, dz), r = f.K.r + o.K.r + .15;
      if (d < r && d > .001) { f.pos.x += dx / d * (r - d) * .5; f.pos.z += dz / d * (r - d) * .5; }
    }
  }
  /** 走過的路：回家時沿原路走回去，不會卡在牆後 */
  function crumb(f) {
    const a = f.trail, l = a.at(-1) ?? f.home;
    if (hypot(l.x - f.pos.x, l.z - f.pos.z) < 1.1) return;
    if (a.length > 1 && hypot(a.at(-2).x - f.pos.x, a.at(-2).z - f.pos.z) < 1) { a.pop(); return; }
    a.push(f.pos.clone());
  }
  const pickMove = (f) => {
    const late = f.K.elite && f.hp < f.K.hp * .5, all = f.K.moves.map((m) => ({ m, w: m.w * (m === f.prev ? .35 : 1) * (late && m.hard ? 2 : 1) }));
    let r = random() * all.reduce((a, b) => a + b.w, 0);
    for (const a of all) if ((r -= a.w) <= 0) return a.m;
    return all[0].m;
  };

  function think(f, dt, p, alive) {
    const K = f.K, dx = p.x - f.pos.x, dz = p.z - f.pos.z, d = hypot(dx, dz), far = abs(p.y - f.base) > 3.5, bearing = atan2(dx, dz);
    f.t += dt;
    f.cool -= dt;
    f.hurtT -= dt;
    f.moving = false;
    if (f.state !== 'dead' && (tick + foes.indexOf(f)) % 8 === 0) f.sees = alive && !far && d < K.see * 1.6 && sees(f, p);
    if (f.sees) { f.lost = 0; (f.last ??= p.clone()).copy(p); } else f.lost += dt;
    const out = hypot(f.pos.x - f.home.x, f.pos.z - f.home.z);
    switch (f.state) {
      case 'sleep': if (f.sees && d < (f.wake ?? K.wake)) wake(f); return;
      case 'wake':
        if (K.fly && f.t > .9) f.pos.y += (f.base + HOVER - f.pos.y) * min(1, dt * 3);
        else if (!K.fly && f.t > .8) face(f, bearing, dt, K.turn * .5);
        if (f.anim.done) { if (K.elite && !f.met) { f.met = true; go(f, 'alert', 'alert'); } else { go(f, 'hunt'); f.cool = min(f.cool, .5); } }
        return;
      case 'alert': face(f, bearing, dt, K.turn); if (f.anim.done) { go(f, 'hunt'); f.cool = .3; } return;
      case 'stagger':
        if (K.fly) f.pos.y += ((f.t < 1.85 ? f.floor : f.base + HOVER) - f.pos.y) * min(1, dt * (f.t < 1.85 ? 9 : 3));
        if (f.anim.done) { go(f, 'hunt'); f.cool = .5; }
        return;
      case 'hurt': if (f.anim.done) go(f, 'hunt'); return;
      case 'attack': attack(f, dt, d, bearing); return;
      case 'return': {
        const to = f.trail.at(-1) ?? f.home, l = walk(f, to.x, to.z, dt, K.speed * (K.fly ? 1 : 1.15));
        if (K.fly) f.pos.y += ((f.trail.length || l > 1.2 ? f.base + HOVER : f.base) - f.pos.y) * min(1, dt * 2.5);
        f.hp = min(K.hp, f.hp + K.hp * .12 * dt);
        if (l < .45) { if (f.trail.length) f.trail.pop(); else if (abs(face(f, f.yaw, dt, K.turn)) < .06) { f.pos.copy(f.home); f.hp = K.hp; f.actor.glow = 0; go(f, 'sleep', 'sleep', { fade: .9 }); } }
        if (f.sees && d < K.see * .7 && out < K.leash * .7) go(f, 'hunt');
        return;
      }
      case 'hunt': break;
      default: return;
    }
    // ---- 追擊
    if (!alive || f.lost > 5 || out > K.leash || (K.elite && hypot(p.x - f.home.x, p.z - f.home.z) > f.room + 3.5)) { go(f, 'return'); return; }
    crumb(f);
    const to = f.last ?? p;
    if (K.fly) {
      // 在外圈盤旋，輪到自己才俯衝
      f.pos.y += (f.base + HOVER + .16 * sin(kit.time * 2.1 + f.home.x) - f.pos.y) * min(1, dt * 2.5);
      const want = 5.2, a = atan2(f.pos.x - to.x, f.pos.z - to.z) + f.side * .5, tx = to.x + sin(a) * want, tz = to.z + cos(a) * want, mx = tx - f.pos.x, mz = tz - f.pos.z, l = hypot(mx, mz) || 1, v = min(K.speed, l * 1.6);
      f.pos.x += mx / l * v * dt; f.pos.z += mz / l * v * dt;
      face(f, bearing, dt, K.turn);
      if (random() < dt * .15) f.side *= -1;
    } else if (!f.sees) { if (walk(f, to.x, to.z, dt) < .6) f.lost += dt * 2; } else {
      const wait = token && token !== f, hold = wait ? 3.6 : (f.next ??= pickMove(f)).from * .9;
      if (d > hold) walk(f, to.x, to.z, dt); else { const e = abs(face(f, bearing, dt, K.turn)); f.moving = e > .3; if (wait && d < 2.4) { f.pos.x -= dx / d * .7 * dt; f.pos.z -= dz / d * .7 * dt; f.moving = true; } }
    }
    const m = f.next ??= pickMove(f);
    if (f.cool <= 0 && !token && f.sees && d < m.from + .1 && d > (m.near ?? 0) && abs(wrap(bearing - f.actor.yaw)) < 28 * DEG) {
      token = f;
      f.prev = f.move = m;
      f.next = null;
      f.start = f.pos.clone();
      f.aim = null;
      go(f, 'attack', m.clip, { fade: .14, speed: K.elite && f.hp < K.hp * .5 ? 1.12 : 1 });
      if (m.hard) kit.onRed();
    }
  }
  function attack(f, dt, d, bearing) {
    const m = f.move, t = f.anim.t;
    if (!m) { go(f, 'hunt'); return; }
    if (t < m.at - .28) face(f, bearing, dt, f.K.turn * (f.K.elite ? .9 : .8));           // 快出手時方向就固定，閃得開
    if (f.K.fly) {
      if (t > .78 && !f.aim) f.aim = kit.listener.clone();
      if (f.aim && t < 1.12) {
        const x = f.aim.x - f.start.x, z = f.aim.z - f.start.z, l = hypot(x, z) || 1, k = clamp((t - .80) / .20, 0, 1), go2 = max(0, l - 1.15);
        f.pos.x = f.start.x + x / l * go2 * k * k; f.pos.z = f.start.z + z / l * go2 * k * k;
        f.pos.y += (f.base + .32 - f.pos.y) * min(1, dt * 14);
      } else if (t > 1.45) f.pos.y += (f.base + HOVER - f.pos.y) * min(1, dt * 3);
    }
    if (f.anim.done) { const [a, b] = f.K.rest; go(f, 'hunt'); f.cool = (a + random() * (b - a)) * (f.K.elite && f.hp < f.K.hp * .5 ? .7 : 1); f.move = null; }
  }

  const view = [];
  return {
    list: foes, damage, stagger,
    /** 換層或重新進場：這一層的守衛回到原位。revive：連倒下的一般守衛也復原 */
    reset(level = null, revive = false) { for (const f of foes) if (level === null || f.level === level) reset(f, revive); token = null; red = false; warn.hide(); },
    /** 還醒著、會攻擊玩家的守衛 */
    get awake() { return foes.filter((f) => f.level === kit.level && !['sleep', 'dead', 'return'].includes(f.state)); },
    /** 擋路的守衛：玩家走不過去 */
    solids(out) { for (const f of foes) if (f.level === kit.level && f.state !== 'dead' && !(f.state === 'sleep' && f.K.h < 1) && f.pos.y - f.base < .7) out.push({ pos: f.pos, r: f.K.r, h: f.K.h }); },
    update(dt, p, alive) {
      tick++;
      for (const f of foes) {
        const here = f.level === kit.level && !kit.riding, a = f.actor;
        if (f.state !== 'dead') a.visible = f.level === kit.level || (kit.riding && f.level === kit.rideTo);
        if (!a.visible && f.state !== 'dead') continue;
        if (here) think(f, dt, p, alive);
        if (f.state === 'dead') {
          if (!a.visible) continue;
          if (f.K.fly) f.pos.y += ((f.floor ?? f.base) - f.pos.y) * min(1, dt * 6);
          a.dissolve = clamp((f.t - .42) / .45, 0, 1);
          if (f.t > .5 && !f.shattered) { f.shattered = true; kit.shatter.burst(f.pos, f.K.h, f.K.r + .1); heard('foeKill', f, .8); }
          if (f.t > .95) a.visible = false;
        } else if (here) {
          if (f.K.fly) f.floor = f.state === 'sleep' ? f.base : ground(f);
          if (f.state === 'hunt' || f.state === 'return') { const loop = f.K.fly ? 'fly' : f.moving ? 'walk' : 'idle'; if (f.anim.name !== loop || f.anim.done) f.anim.play(loop, { fade: .22 }); }
          if (f.state !== 'sleep') settle(f, dt);
        }
        f.anim.update(dt);
        f.shown = max(0, f.shown - dt);
        a.flash = max(0, a.flash - dt * 5);
        const glow = f.state === 'sleep' ? 0 : f.state === 'attack' && f.anim.t < f.move?.at ? 1.9 : 1;
        if (f.state !== 'wake') a.glow += (glow - a.glow) * min(1, dt * 7);
        kit.light(a);
      }
      for (const r of Object.values(rigs)) r.update();
      warn.update(dt);
    },
    /** 影子與擋不住的招式的範圍 */
    decals(out) {
      for (const f of foes) {
        if (!f.actor.visible || f.level !== kit.level) continue;
        const y = f.K.fly ? f.floor ?? f.base : f.pos.y;
        if (f.state !== 'dead' && !(f.K.h < 1 && f.state === 'sleep')) out.shade(f.pos.x, y, f.pos.z, f.K.r * 2.1, f.K.fly ? .32 : .5);
      }
      const f = token, m = f?.state === 'attack' && f.level === kit.level && f.move;
      if (m?.hard && f.anim.t < m.at) { warn.show(area(f, m)); warn.progress(f.anim.t / m.at); red = true; } else if (red) { warn.cancel(); red = false; }
    },
    /** 血條要畫的守衛：最近受傷、或正在追人 */
    bars(camera, target) {
      view.length = 0;
      for (const f of foes) {
        if (f.level !== kit.level || f.state === 'dead' || f.state === 'sleep' || (f.shown <= 0 && !f.sees && f !== target)) continue;
        P.copy(f.pos).y += f.K.h + (f.K.fly ? .55 : .32);
        const d = P.distanceTo(camera.position);
        P.project(camera);
        if (P.z > 1 || abs(P.x) > 1.1 || abs(P.y) > 1.2 || d > 20) continue;
        view.push({ id: f.id, name: kit.L(f.name), level: f.K.level, share: f.hp / f.K.hp, weak: f.open || f.state === 'stagger', named: f.K.elite || f === target || d < 7, x: P.x / 2 + .5, y: clamp(.5 - P.y / 2, .1, .9) });
      }
      return view;
    }
  };
}
