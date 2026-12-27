// 守層者「千折之鯨・維爾坎」：從天而降、盤旋、被鉤鎖拖住、墜地、再掙脫升空，以及七種招式。
// 鉤鎖與勝負由 court.js 決定；這個檔只管鯨魚自己在哪裡、做什麼、哪裡打得到。數值是機制原型的試作值。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { covers, createGroundWarn } from '../../../shared/ground-warn/ground-warn.js';
import { clamp, createSwim, smooth } from './boss-clips.js';
import { createBossFx } from './boss-fx.js';
import { TINT, createShow } from './boss-show.js';

const { abs, atan2, cos, exp, hypot, max, min, sin, sign, PI, random } = Math, RAD = PI / 180;
const wrap = (a) => atan2(sin(a), cos(a)), ease = (rate, dt) => -Math.expm1(-rate * dt);

export const COURT = { x: 0, z: -490, r: 52 };                     // 無垢之庭中央與可戰鬥的半徑
export const SEGMENTS = 3, HP = 165000;
const SCALE = 1.2, LIE = 2.95;                                     // 全長約 38 公尺；倒地時身體中軸離地高度，腹部壓進地面一點
/** 鎖住幾條鎖鏈，就盤旋得多低、多靠中央 */
const ORBIT = [{ r: 30, y: 16, v: 10.5 }, { r: 25, y: 12.5, v: 8.6 }, { r: 20, y: 9.6, v: 7 }, { r: 18, y: 9, v: 6.5 }];
/** 預警的底色（共用 ground-warn）與刻紋的光：紅擋不住、琥珀可彈反、藍只是吸力 */
const WARN = { red: ['#4a0a06', TINT.red], amber: ['#523005', TINT.amber], blue: ['#10294f', TINT.ice] };
const DMG = { rain: 2900, ring: 2600, dive: 5200, bite: 5600, fin: 2400, tail: 4200, crash: 4400, burst: 4400 };
/** 倒地時可以打的部位：骨骼、靜止座標（x、y、z 朝前）、判定半徑、傷害倍率 */
const PARTS = [
  ['head', 0, 0, 9.6, 2.3, .55], ['chest', 0, 0, 5.6, 3.9, .55], ['chest', 2.9, 0, 4.5, 1.6, 1.35], ['chest', -2.9, 0, 4.5, 1.6, 1.35], ['chest', 0, 0, 1.9, 3.3, .55],
  ['waist', 0, 0, -1.7, 3.0, .7], ['loin', 0, 0, -5.3, 2.2, .55], ['tail1', 0, 0, -8.4, 1.6, .55], ['tail2', 0, 0, -11.2, 1.1, .55]
];

/**
 * sockets：發光與出招的位置 { 名稱: [骨骼, x, y, z] }，靜止姿勢的模型座標。hit({ value, from, heavy, hard })：招式打中玩家，回傳 combat.hurt 的結果。shake(k)、onCrash()、onRise()、onGone() 由 court.js 提供。
 */
export function createWhale({ rig, hooks, sockets, group, floor, audio, calm, lite, hit, shake, onCrash, onRise, onGone }) {
  const actor = rig.actor(), swim = createSwim(rig, actor), pos = actor.pos, P = new THREE.Vector3(), Q = new THREE.Vector3(), player = new THREE.Vector3();
  actor.scale = SCALE;
  actor.light = [.93, .75, 0];
  const fx = createBossFx({ group, floor, lite, calm }), show = createShow({ fx, floor, actor, sockets, audio, calm });
  const warn = () => createGroundWarn({ THREE, scene: group, color: WARN.red[0], calm: calm() }), pool = Array.from({ length: 8 }, warn), track = warn();
  const blades = rig.bones.filter((b) => /^blade\d$/.test(b.name)).map((b) => new THREE.Vector3(b.at[0], b.at[1] + 1.5, b.at[2] - .5));
  const tips = blades.map(() => new THREE.Vector3());
  const parts = PARTS.map(([bone, x, y, z, r, mult]) => ({ bone, at: new THREE.Vector3(x, y, z), mult, weak: mult > 1, level: 0, state: 'dead', base: floor, sees: true, pos: new THREE.Vector3(), actor, K: { r: r * (r < 2 ? 1 : 1.12), h: 4.4, elite: true } }));
  const cones = pool.map(() => null), embers = pool.map(() => null), charged = [], spots = parts.filter((f) => f.weak).map(() => new THREE.Vector3());      // cones：正在倒數的地面攻擊，和 pool 一一對應；embers：剛打完、刻紋還在退燒
  let drop = null, state = 'away', t = 0, yaw = 0, vy = 0, turning = 0, speed = 0, cool = 3, last = '', stage = 0, locks = 0, holder = null, downFor = 0, slap = 0, wave = null, lane = null, dir = 1, gape = 0, pull = 0, stun = 0, swung = -1, vol = 1, lift = 0, fallY = 0, rain = 0, ripped = 0, fight = false, angry = false;

  const say = (name, g = .6, r = 1) => audio.fx(name, g * vol, r * (.96 + random() * .08));
  const go = (s) => { state = s; t = 0; };

  // ---- 地面攻擊：wind 秒後打中範圍內的玩家
  function strike(area, wind, o) {
    const i = cones.indexOf(null);
    if (i < 0) return;
    cones[i] = { area: { y: floor, halfAngle: PI, facing: 0, ...area }, t: 0, wind, tone: 'red', high: 1.1, ...o };
    pool[i].show({ ...cones[i].area, color: WARN[cones[i].tone][0] });
  }
  /** 刻紋：淡入、隨進度點亮，最後一刻全亮；打完再退燒 */
  function etch(c, late) {
    const a = c.area, k = late === undefined ? c.t / c.wind : 1, calmK = calm() ? .4 : 1;
    fx.mark(0, a.x, a.z, a.facing, a.radius, a.halfAngle, WARN[c.tone][1], late === undefined ? smooth(c.t / .22) : (1 - late) ** 2, k, late === undefined ? smooth((k - .82) / .18) * calmK : (1 - late) * calmK, c.t, c.high * (late === undefined ? .35 + .65 * smooth(k) : 1 - late), c.flow ?? 0);
  }
  function strikes(dt) {
    cones.forEach((c, i) => {
      const e = embers[i];
      if (e && (e.late += dt / .5) < 1) etch(e, e.late); else embers[i] = null;
      if (c && (c.t += dt) < c.wind) { pool[i].progress(c.t / c.wind); etch(c); } else if (c) {
        pool[i].land();
        cones[i] = null;
        c.late = 0;
        embers[i] = c;
        c.land?.();
        if (c.value && player.y < floor + 3 && covers(c.area, player.x, player.z)) {
          const r = hit({ value: c.value, from: P.set(c.from?.x ?? c.area.x, floor, c.from?.z ?? c.area.z), heavy: !!c.heavy, hard: !c.block });
          if (r === 'parry') { stun = 3.2; downFor += 3.2; say('foeGroan', .9, .8); show.parry(P.copy(player).setY(floor + 1.45), Q.set(c.from?.x ?? c.area.x, floor + 1.45, c.from?.z ?? c.area.z)); }
        }
      }
      pool[i].update(dt);
    });
  }
  function clear() {
    cones.fill(null);
    pool.forEach((w) => w.hide());
    embers.fill(null);
    track.hide();
    fx.dropLances();
    wave = lane = null;
    gape = pull = slap = stun = rain = 0;
  }

  // ---- 移動：永遠往頭的方向游，靠轉向改變路線，才不會橫著滑
  function steer(dt, x, y, z, want, rate) {
    const e = wrap(atan2(x - pos.x, z - pos.z) - yaw), w = clamp(e * 1.8, -rate, rate);
    turning += (w - turning) * ease(3, dt);
    yaw = wrap(yaw + turning * dt);
    speed += (want - speed) * ease(1.6, dt);
    pos.x += sin(yaw) * speed * dt; pos.z += cos(yaw) * speed * dt;
    const v = clamp((y - pos.y) * 1.1, -5, 5);
    vy += (v - vy) * ease(2.4, dt);
    pos.y += vy * dt;
  }
  /** 沿著半徑 r 的圓盤旋 */
  function circle(dt, { r, y, v }) {
    const a = atan2(pos.x - COURT.x, pos.z - COURT.z) + dir * .62;
    steer(dt, COURT.x + sin(a) * r, floor + y + .7 * sin(t * .7), COURT.z + cos(a) * r, v, .95);
  }

  // ---- 空中招式
  const AIR = {
    /** 鱗雨：背刃射上高空，再落向玩家與四周的紅圈 */
    rain() {
      const n = [3, 4, 6][stage];
      say('bossTell', .7, 1.2); audio.rise?.(.7, .5 * vol);
      rain = 1.45 + n * .2;
      for (let i = 0; i < n; i++) {
        const a = random() * 2 * PI, q = i ? 3.4 + 2.4 * random() + i * .5 : 0, x = player.x + sin(a) * q, z = player.z + cos(a) * q, wind = 1.45 + i * .2;
        if (hypot(x - COURT.x, z - COURT.z) > COURT.r + 4) continue;
        strike({ x, z, radius: 2.5 }, wind, { value: DMG.rain, hard: true, high: .9 });
        const b = (i * 2 + 1) % 7;
        fx.lance({ get: (out) => tipOf(b, out), x, z, launch: .34 + i * .11, hit: wind, tilt: atan2(pos.x - x, pos.z - z) + (random() - .5), onLaunch(p) { swim.gone[b] = 1; show.launch(p); }, onHit(x, z) { show.lanceHit(x, z); shake(.16 * max(0, 1 - hypot(player.x - x, player.z - z) / 14)); }, onBreak: show.lanceBreak });
      }
      return 1.4;
    },
    /** 回響：從庭中央擴散的音波，迎著它閃過去 */
    echo() {
      wave = { t: 0, n: stage === 2 ? 2 : 1, hit: [false, false], out: 0 };
      audio.song(1, .8 * vol); audio.rise?.(1.3, .5 * vol);
      return 4.6;
    },
    /** 掠海：沿一條直線俯衝，鎖鏈會妨礙它，所以只在沒有鎖鏈時用 */
    dive() {
      lane = { x: pos.x, z: pos.z, y: pos.y, ...runway(), s: 0, hit: false };
      go('dive');
      ripped = 0;
      track.show({ x: lane.x, y: floor, z: lane.z, facing: lane.yaw, length: lane.l, width: 7.4, color: WARN.red[0] });
      audio.song(0, .7 * vol); audio.rise?.(1.8, .6 * vol);
      return 3;
    },
    /** 吞息：張嘴把玩家往前吸，再一口咬下 */
    inhale() { go('inhale'); audio.song(2, .8 * vol); return 3; }
  };
  /** 第 i 片背刃的尖端 */
  const tipOf = (i, out) => actor.point(`blade${i}`, out.copy(blades[i]), out);
  /** 往玩家俯衝的直線：要在撞上四周折板之前拉得起來；太短或玩家太靠邊就回傳 null */
  function runway() {
    const dx = player.x - pos.x, dz = player.z - pos.z, d = hypot(dx, dz) || 1, y = atan2(dx, dz), ox = pos.x - COURT.x, oz = pos.z - COURT.z, b = ox * sin(y) + oz * cos(y);
    const l = min(clamp(d * 2, 38, 74), Math.sqrt(max(0, b * b + 32 * 32 - ox * ox - oz * oz)) - b);
    return l >= 26 && d <= l * .8 ? { yaw: y, l } : null;
  }
  function choose(tied) {
    const all = [['rain', 3], ['echo', 2], ...(tied || locks || !runway() ? [] : [['dive', 6]]), ...(tied || stage < 1 ? [] : [['inhale', 1.8]])].filter(([k]) => k !== last);
    let r = random() * all.reduce((a, b) => a + b[1], 0);
    for (const [k, w] of all) if ((r -= w) <= 0) return k;
    return all[0][0];
  }
  function attack(dt, tied) {
    if (!fight || (cool -= dt) > 0) return;
    last = choose(tied);
    cool = AIR[last]() + (tied ? 1.6 : 2.6 - stage * .55) + random() * 1.2;
  }

  /** 掠海的刻紋：起點 L.x、L.z，寬 7.4 */
  function runes(L, k, o, flash) { fx.mark(1, L.x + sin(L.yaw) * L.l / 2, L.z + cos(L.yaw) * L.l / 2, L.yaw, L.l / 2, 3.7, TINT.red, o, k, flash * (calm() ? .4 : 1), t, 1.2); }
  /** 平常就有的光：眼睛、蓄力時的背刃與嘴 */
  function aura(dt) {
    if (state === 'dead' || !api.here) return;
    const wake = state === 'settle' ? 1.1 * smooth((t - .35) / .5) : state === 'roar' ? 1.6 : state === 'down' ? .8 : cool < .9 && fight ? 1.3 : .55, warm = state === 'down' ? TINT.hot : TINT.ice;
    show.glow(show.S.eyeL, .30 + .12 * wake, warm, wake * .8); show.glow(show.S.eyeR, .30 + .12 * wake, warm, wake * .8);
    charged.length = 0;
    if (rain > 0) for (let i = 0; i < 7; i++) if (swim.gone[i] < .05) charged.push(tipOf(i, tips[i]));
    if (rain > 0) show.arm(dt, charged, smooth((1.45 + [3, 4, 6][stage] * .2 - rain) / .5));
    if (state === 'cruise') show.jets(dt, .22 + locks * .1, sin(yaw) * speed, vy, cos(yaw) * speed);
  }

  function waves(dt) {
    if (!wave) return;
    const w = wave;
    w.t += dt;
    let left = 0;
    for (let i = 0; i < w.n; i++) {
      const s = w.t - 1.3 - i * 1.25, r = max(0, s * 15);
      if (r > COURT.r + 8) continue;
      left++;
      if (s < 0) { if (!i || s > -.5) { const k = i ? 1 + s * 2 : w.t / 1.3; show.sing(dt, k, COURT.x, COURT.z); fx.mark(0, COURT.x, COURT.z, w.t * .4, 2.2 + sin(w.t * 9) * .25, PI, TINT.red, min(1, w.t * 2), k, smooth((k - .85) / .15), w.t, 1.2); } continue; }
      if (w.out === i) { w.out++; show.ringStart(COURT.x, COURT.z); shake(.3); }
      const seen = 1 - smooth((r - COURT.r) / 8);
      fx.mark(2, COURT.x, COURT.z, 0, r, .85, TINT.red, seen, 1, 0, w.t);
      show.wall(dt, COURT.x, COURT.z, r, seen, player);
      const d = hypot(player.x - COURT.x, player.z - COURT.z);
      if (!w.hit[i] && abs(d - r) < 1.0 && player.y < floor + .5) {
        const k = max(0, 1 - 1 / (d || 1));                        // 由中央那一側推過來
        const got = hit({ value: DMG.ring, from: P.set(COURT.x + (player.x - COURT.x) * k, floor, COURT.z + (player.z - COURT.z) * k), hard: true });
        w.hit[i] = got !== 'down';
      }
    }
    if (!left) wave = null;
  }

  // ---- 各狀態
  const DO = {
    /** 還沒開戰：庭院是空的 */
    away() {},
    /** 從天而降：頭朝下越落越快，最後一刻才把身體放平，用肚子砸在地上 */
    plunge(dt) {
      const D = drop, k = clamp((t - D.wait) / D.fall, 0, 1), was = pos.y, back = 58 * (1 - k ** 1.7), flat = smooth((k - .90) / .10);
      actor.visible = t >= D.wait - .05;
      pos.set(D.x - sin(D.yaw) * back, floor + LIE + D.high * (1 - k * k), D.z - cos(D.yaw) * back);
      vy = (pos.y - was) / max(dt, .001);
      yaw = D.yaw; actor.tilt = 1.12 * (1 - flat) - .10 * flat;
      swim.aim({ amp: .10, freq: 1.3, sweep: .95 * (1 - flat), fin: .9 * flat, arch: -.4 + 1.2 * flat, roll: .5 * (1 - k) * sin(t * 1.7), heat: .8, thrust: 1, blade: 1 });
      if (actor.visible) { show.meteor(dt, k, vy); show.wake(k < .985); }
      if (k < 1) return;
      show.wake(false);
      say('bossSlam', 1, .55); say('foeGroan', .9, .6);
      show.crater(pos.x, pos.z, yaw); show.landing(pos.x, pos.z);
      shake(1);
      vy = 0;
      go('settle');
      D.onSlam?.();
    },
    /** 伏在塵土裡，眼睛亮起來 */
    settle(dt) {
      pos.y += (floor + LIE - .15 * exp(-3 * t) - pos.y) * ease(8, dt);
      actor.tilt += -actor.tilt * ease(7, dt);
      swim.aim({ amp: .02, freq: .4, fin: -.12, arch: -.35, nod: .16, heat: .4, thrust: .1 });
      if (t > 1.05) { drop.onRise?.(); go('roar'); audio.rise?.(.9, .8 * vol); }
    },
    /** 浮起、仰頭吸氣，再把頭甩向前方怒吼 */
    roar(dt) {
      const open = t > .95, k = open ? smooth((t - .95) / .14) * (1 - smooth((t - 2.9) / .5)) : 0;
      pos.y += (floor + LIE + 4.6 * smooth(t / 1.5) - pos.y) * ease(5, dt);
      if (t >= .95 && t - dt < .95) { audio.roar?.(2.6, max(.35, vol)); show.bellow(); shake(1); drop.onRoar?.(); }
      if (open) { show.roar(dt, k, yaw); if (k > .3 && show.tick(.12)) shake(.34 + .3 * k); }
      swim.aim({ amp: .05, freq: .6, arch: open ? -.25 : 1.25, nod: open ? -.05 + .03 * sin(t * 41) * k : -.62, head: .035 * sin(t * 33) * k, jaw: open ? (1.28 + .10 * sin(t * 47)) * k : .05, fin: open ? .75 : .2, blade: 1, gill: .45 * k, heat: open ? 1 : .6, thrust: .5 });
      show.jets(dt, .45);
      if (t < 3.35) return;
      const done = drop.onDone;
      drop = null;
      go('rise');
      done?.();
    },
    cruise(dt) {
      circle(dt, ORBIT[locks]);
      const armed = cool < .9 ? 1 : 0;
      swim.aim({ amp: .20 + .05 * stage, freq: .46 + .08 * stage + locks * .08, bend: turning * 1.1, roll: -turning * .40, blade: rain > 0 ? 1 : armed, heat: rain > 0 || wave ? .9 : armed * .5, thrust: .3 + locks * .15, jaw: wave ? .7 : 0, nod: wave ? -.22 : 0, fin: locks ? .22 : .05 });
      attack(dt, false);
    },
    /** 被鉤住：在絞盤前掙扎 */
    held(dt) {
      const a = atan2(holder.x - COURT.x, holder.z - COURT.z), r = ORBIT[locks].r - 3, tx = COURT.x + sin(a) * r, tz = COURT.z + cos(a) * r, k = ease(.9, dt);
      pos.x += (tx + sin(t * 1.7) * 2.4 - pos.x) * k; pos.z += (tz + cos(t * 1.3) * 2 - pos.z) * k;
      pos.y += (floor + ORBIT[locks].y - 1.5 + sin(t * 3.1) * .8 - pos.y) * k;
      const e = wrap(a + dir * (PI / 2 + .35 * sin(t * 1.9)) - yaw);
      turning = clamp(e * 1.2, -.7, .7);
      yaw = wrap(yaw + turning * dt);
      speed = 3; vy = 0;
      swim.aim({ amp: .34, freq: 1.0, bend: turning * 1.2 + .4 * sin(t * 2.6), roll: .20 * sin(t * 2.2), fin: .35, sweep: .2, jaw: .25, heat: .5, thrust: .85 });
      show.jets(dt, .55 + .3 * sin(t * 2.6));
      attack(dt, true);
    },
    dive(dt) {
      const L = lane, wind = 1.9;
      if (t < wind) {
        const e = wrap(L.yaw - yaw);
        turning = clamp(e * 2.6, -1.7, 1.7);
        yaw = wrap(yaw + turning * dt);
        speed *= exp(-3 * dt);
        pos.x += (L.x - sin(L.yaw) * 2 * smooth(t / wind) - pos.x) * ease(3, dt); pos.z += (L.z - cos(L.yaw) * 2 * smooth(t / wind) - pos.z) * ease(3, dt);
        pos.y += (L.y + 1.6 - pos.y) * ease(2, dt);
        vy = 0;
        track.progress(t / wind);
        runes(L, t / wind, min(1, t * 4), smooth((t / wind - .84) / .16));
        show.jets(dt, smooth((t - .3) / 1.3));
        if (t >= 1.55 && t - dt < 1.55) show.ignite();
        swim.aim({ amp: .08, freq: .5, arch: 1.1, bend: turning * .7, sweep: .3, fin: .5, blade: 1, heat: .8, thrust: min(1, t / 1.2) });
        return;
      }
      if (!L.s) { L.x = pos.x; L.z = pos.z; L.y = pos.y; say('bossSwing', 1, .7); track.follow({ x: L.x, z: L.z }); }
      yaw += wrap(L.yaw - yaw) * ease(8, dt);
      turning = 0;
      speed = (12 + 26 * smooth((t - wind) / .45)) * (1 - .8 * smooth((L.s / L.l - .6) / .4));
      L.s += speed * dt;
      const u = clamp(L.s / L.l, 0, 1), low = floor + LIE * 1.18, was = pos.y;
      pos.x = L.x + sin(L.yaw) * L.s; pos.z = L.z + cos(L.yaw) * L.s;
      pos.y = low + (L.y - low) * smooth(abs(u - .52) / .46);
      vy = (pos.y - was) / max(dt, .001);
      const gone = smooth((u - .55) / .3), fast = smooth(speed / 26);
      if (gone > .4) track.land();
      runes(L, 1, 1 - gone, .35 * (1 - u));
      show.jets(dt, 1 - .7 * u, sin(L.yaw) * speed, 0, cos(L.yaw) * speed);
      show.slip(dt, fast, sin(L.yaw) * speed, vy, cos(L.yaw) * speed);
      show.wake(u < .97);
      const ahead = (player.x - pos.x) * sin(L.yaw) + (player.z - pos.z) * cos(L.yaw), side = abs((player.x - pos.x) * cos(L.yaw) - (player.z - pos.z) * sin(L.yaw));
      if (!L.hit && pos.y < floor + 7 && ahead < 12 * SCALE && ahead > -2) {      // 頭部經過的那一刻才算，閃避的無敵時間擋得住
        if (side < 3.7 && player.y < floor + 4) L.hit = hit({ value: DMG.dive, from: P.set(pos.x, floor, pos.z), heavy: true, hard: true }) !== 'down';
        else if (ahead < 10) L.hit = true;
      }
      if (pos.y < low + 1.9) {                                     // 腹部擦地
        if (!ripped) { show.puff(pos.x + sin(L.yaw) * 6, pos.z + cos(L.yaw) * 6, 2.2, TINT.hot); say('bossSlam', .9, .8); shake(.5); ripped = L.s; }
        const run = L.s - ripped > 2.6;
        if (run) { ripped += 2.6; shake(.16); }
        show.rip(dt, pos.x, pos.z, L.yaw, run);
      }
      swim.aim({ amp: .10, freq: 1.1, arch: -.5, sweep: 1, fin: -.1, heat: 1, thrust: 1 });
      if (u >= 1) { lane = null; track.hide(); show.wake(false); dir = sign(wrap(yaw - atan2(pos.x - COURT.x, pos.z - COURT.z))) || 1; go('cruise'); }
    },
    inhale(dt) {
      const wind = 1.1, suck = 2.5, bite = wind + suck + .5, far = 25, half = 30 * RAD;
      speed *= exp(-2 * dt);
      pos.x += sin(yaw) * speed * dt; pos.z += cos(yaw) * speed * dt;
      pos.y += (floor + (t < bite - .35 ? 8.2 : t < bite + .3 ? 4.4 : 9) - pos.y) * ease(t < bite - .35 ? 1.6 : 6, dt);
      vy = 0;
      if (t < wind + .25) { turning = clamp(wrap(atan2(player.x - pos.x, player.z - pos.z) - yaw) * 2.6, -1.8, 1.8); yaw = wrap(yaw + turning * dt); } else turning = 0;
      const nx = pos.x + sin(yaw) * 9, nz = pos.z + cos(yaw) * 9;
      if (!gape && t >= wind + .25) {
        gape = 1;
        strike({ x: nx, z: nz, radius: far, facing: yaw, halfAngle: half }, suck + .1, { value: 0, tone: 'blue', flow: 1, high: .5 });
        strike({ x: nx + sin(yaw) * 4, z: nz + cos(yaw) * 4, radius: 6 }, bite - t, { value: DMG.bite, heavy: true, from: { x: pos.x, z: pos.z }, land() { say('bossSlam', 1, .85); show.bite(nx + sin(yaw) * 4, nz + cos(yaw) * 4); shake(.8); } });
        audio.whoosh?.(suck, .7 * vol, 1);
      }
      if (t < wind + suck + .3) show.inhale(dt, t < wind ? .25 * smooth((t - .4) / .7) : .3 + .7 * smooth((t - wind) / suck), yaw, nx, nz, far, half);
      if (t >= bite - .35 && t - dt < bite - .35) show.implode();
      pull = gape && t < wind + suck + .3 && covers({ x: nx, y: floor, z: nz, radius: far, facing: yaw, halfAngle: half }, player.x, player.z) ? 1 : 0;
      const open = t > .4 && t < bite - .1;
      swim.aim({ amp: .10, freq: .5, bend: turning * .8, jaw: open ? 1.15 : 0, gill: open ? .5 : 0, fin: .4, arch: t > bite - .35 && t < bite + .3 ? -1 : .3, nod: t > bite - .35 && t < bite + .3 ? .25 : 0, heat: open ? .7 : 0 });
      if (t > bite + .8) { gape = pull = 0; go('cruise'); }
    },
    /** 鎖鏈夠了：被拖向庭中央，砸在地上 */
    fall(dt) {
      const k = clamp(t / 1.9, 0, 1), q = ease(1.2 + 3 * k, dt);
      pos.x += (COURT.x - pos.x) * q; pos.z += (COURT.z - pos.z) * q;
      pos.y = fallY + (floor + LIE - fallY) * k * k * k;
      vy = 0; speed = 0;
      swim.aim({ amp: .4, freq: 1.3, roll: .35 * sin(t * 5), fin: .9, jaw: .8, arch: .8, heat: .6, thrust: .8 * (1 - k) });
      show.drop(dt, k, -20 * k * k); show.jets(dt, random() < .5 ? .7 * (1 - k) : .1);
      if (k < 1) return;
      say('bossSlam', 1, .7); say('foeGroan', 1, .7);
      shake(1);
      show.crater(pos.x, pos.z, yaw);
      slap = 3.4;
      go('down');
      onCrash();
    },
    down(dt) {
      pos.set(COURT.x, pos.y + (floor + LIE + .10 * sin(t * 2.2) - pos.y) * ease(6, dt), COURT.z);
      turning = 0;
      stun = max(0, stun - dt);
      const windup = cones.find((c) => c?.fin), tail = cones.find((c) => c?.tail), k = windup ? windup.t / windup.wind : 0;
      for (const sd of ['L', 'R']) {                               // 鰭尖與尾鰭：蓄力發亮，揮下時拉出一道弧光
        const on = windup && (sd === 'L') === (windup.fin > 0);
        if (on && k < .82) show.windup(dt, show.S[`fin${sd}`], smooth(k * 1.2), TINT.amber);
        show.slash([`fin${sd}`], !!on && k > .78, TINT.amber, 1.1);
      }
      if (tail && tail.t / tail.wind < .8) for (const f of ['flukeL', 'flukeR']) show.windup(dt, show.S[f], smooth(tail.t / tail.wind * 1.2), TINT.red);
      show.slash(['flukeL', 'flukeR'], !!tail && tail.t / tail.wind > .74, TINT.red, 1.2);
      let n = 0;
      for (const f of parts) if (f.weak) actor.point(f.bone, spots[n].set(f.at.x * 1.5, -.1, f.at.z - .1), spots[n++]);
      show.pant(dt, spots, stun ? 2.4 : 1);
      swim.aim({ amp: stun ? .03 : .07, freq: stun ? 1.4 : .5, gill: 1, heat: 1, thrust: 0, jaw: .3 + .15 * sin(t * 2.6), fin: -.12, slapL: windup?.fin > 0 ? (k < .82 ? 1 : -.25) : 0, slapR: windup?.fin < 0 ? (k < .82 ? 1 : -.25) : 0, tail: tail ? (tail.t / tail.wind < .8 ? -tail.tail : tail.tail * 1.6) : 0, tailUp: tail ? 1.2 : 0, arch: -.15 });
      if (!stun && fight && (slap -= dt) <= 0 && t < downFor - 1.6) slap = ground();
      if (t >= downFor) leave();
    },
    /** 掙斷鎖鏈前先蓄力，紅圈提醒玩家退開 */
    burst(dt) {
      pos.y += (floor + LIE - .25 * smooth(t / 1.7) - pos.y) * ease(5, dt);
      actor.flash = min(actor.flash, -.5 - .5 * sin(t * 26));
      swim.aim({ amp: .05, freq: 2, arch: -1.2, fin: .9, blade: 1, jaw: .6, heat: 1, thrust: min(1, t / 1.4) });
      show.charge(dt, min(1, t / 1.8), COURT.x, COURT.z, 16);
      if (t < 1.8) return;
      fallY = pos.y;
      onRise(angry);
      if (angry) { swim.shed?.(stage); show.shed(stage); }
      angry = false;
      go('rise');
      audio.song(0, vol);
    },
    rise(dt) {
      const o = ORBIT[0];
      lift = smooth(t / 1.2);
      steer(dt, COURT.x + sin(yaw) * o.r, floor + o.y, COURT.z + cos(yaw) * o.r, 3 + 7 * lift, .3);
      pos.y += 6 * lift * (1 - smooth((pos.y - floor) / o.y)) * dt;
      swim.aim({ amp: .42, freq: 1.0, arch: 1.0, fin: -.2, sweep: .3, roll: .12 * sin(t * 4), heat: .6, thrust: 1 });
      show.jets(dt, 1, 0, 3); show.wake(t < 1.6);
      if (hypot(pos.x - COURT.x, pos.z - COURT.z) > o.r - 9 || t > 4) { cool = 1.6; show.wake(false); go('cruise'); }
    },
    dead(dt) {
      pos.y += (floor + LIE - pos.y) * ease(4, dt);
      swim.aim({ amp: 0, freq: .1, gill: .4, jaw: .5, fin: -.15, arch: -.3, heat: max(0, 1 - t / 1.6), thrust: 0 });
      show.die(dt, t);
      if (t >= 1.5 && t - dt < 1.5) { show.overload(pos.x, pos.z); shake(1); }
      actor.glow = max(0, 1 - t / 1.6);
      actor.dissolve = clamp((t - 1.5) / 3, 0, 1);
      if (t > 4.6) { go('gone'); actor.visible = false; onGone(); }
    },
    gone() {}
  };
  /** 倒地時的反擊：玩家在尾端就掃尾，在側邊就拍鰭 */
  function ground() {
    const dx = player.x - pos.x, dz = player.z - pos.z, s = sin(yaw), c = cos(yaw), front = dx * s + dz * c, left = dx * c - dz * s, side = left > 0 ? 1 : -1;
    if (hypot(dx, dz) > 26) return 1;
    if (front < -4) {
      strike({ x: pos.x - s * 3, z: pos.z - c * 3, radius: 16, facing: yaw + PI + side * -.45, halfAngle: 62 * RAD }, 1.25, { tail: side, value: DMG.tail, heavy: true, land() { say('bossSwing', .9, .8); say('bossSlam', .5, .9); shake(.55); show.sweep(pos.x - s * 3, pos.z - c * 3, yaw + PI + side * -.45, 62 * RAD, 16, side); } });
      say('bossTell', .7, .8); audio.rise?.(1.1, .35 * vol);
      return 4.2 - stage * .5;
    }
    const x = pos.x + s * 3.4, z = pos.z + c * 3.4;
    strike({ x, z, radius: 12.5, facing: yaw + side * PI / 2, halfAngle: 78 * RAD }, 1.15, { fin: side, value: DMG.fin, block: true, tone: 'amber', from: { x, z }, land() { say('bossSlam', .8, 1.1); shake(.5); show.slam(x, z, yaw + side * PI / 2, 78 * RAD, 12.5); } });
    say('bossTell', .7, 1.1); audio.rise?.(1, .3 * vol);
    return 3.9 - stage * .5;
  }
  function leave() {
    clear();
    go('burst');
    say('foeGroan', 1, .9);
    strike({ x: COURT.x, z: COURT.z, radius: 16 }, 1.8, { value: DMG.burst, heavy: true, high: 1.8, land() { say('bossSlam', 1, .8); shake(1); show.blast(COURT.x, COURT.z, 16); } });
    audio.rise?.(1.8, .8 * vol);
  }

  const api = {
    actor, parts, hooks, show,
    /** 測試用：立刻使出一招空中招式（rain、echo、dive、inhale），之後很久不再自己出招 */
    force(name) { last = name; cool = 99; AIR[name](); },
    get state() { return state; }, get stage() { return stage; }, get tired() { return state === 'down' ? clamp(1 - t / downFor, 0, 1) : 0; }, get pull() { return pull; }, /** 看得見牠 */
    get here() { return state !== 'away' && state !== 'gone' && actor.visible; }, get airborne() { return ['cruise', 'held', 'dive', 'inhale'].includes(state); }, get bearing() { return atan2(pos.x - COURT.x, pos.z - COURT.z); }, get yaw() { return yaw; },
    /** 鉤得到：在空中，而且沒有在俯衝、吸氣 */
    get free() { return state === 'cruise'; },
    /** 鉤鎖在鯨魚身上的位置 */
    hookAt(i, out) { const [bone, x, y, z] = hooks[i]; return actor.point(bone, out.set(x, y, z), out); },
    /** 登場：{ x, z, yaw } 落點與面向，wait 秒後出現、fall 秒落地、由 high 公尺高落下；onSlam、onRise、onRoar、onDone 依序通知 */
    enter(o) { clear(); drop = { wait: .1, fall: 1.5, high: 150, ...o }; actor.visible = false; pos.set(o.x, floor + 200, o.z); yaw = o.yaw; go('plunge'); audio.whoosh?.(drop.wait + drop.fall, .8 * vol, 1); },
    /** 登場結束，開始出招 */
    begin() { fight = true; cool = 3.2; },
    /** 略過登場：直接回到盤旋 */
    settleIn() { clear(); show.clear(); drop = null; Object.assign(actor, { visible: true, tilt: 0 }); pos.set(COURT.x - sin(yaw) * 26, floor + 16, COURT.z - cos(yaw) * 26); yaw = wrap(yaw + PI / 2); speed = 8; vy = turning = 0; go('cruise'); },
    /** 鉤鎖正在飛：先別開始新的招式 */
    brace() { cool = max(cool, .9); },
    hold(at) { holder = at; wave = null; gape = pull = 0; track.hide(); show.wake(false); go('held'); cool = min(cool, 1.4); say('foeGroan', .8, 1.2); },
    /** 鎖鏈扯斷或鎖住後，回去盤旋 */
    release(n) { locks = n; holder = null; if (state === 'held') go('cruise'); },
    crash(seconds) {
      clear();
      downFor = seconds; fallY = pos.y; holder = null; locks = 0;
      go('fall');
      audio.song(2, vol);
      strike({ x: COURT.x, z: COURT.z, radius: 15 }, 1.9, { value: DMG.crash, heavy: true, high: 1.6 });
    },
    /** 進入下一段：提早掙脫 */
    advance() { stage = min(SEGMENTS - 1, stage + 1); angry = true; leave(); },
    die() { clear(); fight = false; stage = SEGMENTS - 1; go('dead'); say('foeGroan', 1, .6); audio.song(2, vol); },
    /** 同一刀掃到好幾個部位時，只算離玩家最近的那一個 */
    struck(f, now) { if (swung === now || state !== 'down') return false; swung = now; actor.flash = f.weak ? -1.1 : -.6; return true; },
    reset() {
      clear();
      show.clear();
      swim.reset();
      swim.shed?.(0);
      Object.assign(actor, { visible: false, glow: 1, dissolve: 0, flash: 0, tilt: 0 });
      drop = null; state = 'away'; t = 0; stage = locks = 0; holder = null; fight = angry = false; cool = 3; last = ''; speed = 6; vy = turning = 0; dir = 1;
      pos.set(COURT.x + 32, floor + 17.5, COURT.z); yaw = 0;
    },
    update(dt, at, near, camera) {
      player.copy(at);
      vol = near;
      t += dt;
      if (dt) { fx.begin(); show.begin(dt, yaw, near); DO[state](dt); }
      rain = max(0, rain - dt);
      strikes(dt);
      waves(dt);
      if (dt) aura(dt);
      const flat = ['down', 'burst', 'dead', 'fall'].includes(state), own = ['plunge', 'settle', 'roar'].includes(state);      // own：登場時自己決定俯仰
      actor.yaw = yaw;
      if (state !== 'plunge' && state !== 'settle') actor.tilt += ((flat || own ? 0 : clamp(-vy / max(8, speed) * .8, -.6, .6)) - actor.tilt) * ease(4, dt);
      actor.flash = min(0, actor.flash + dt * 7);                    // 負值：見 material.js
      if (state !== 'dead' && state !== 'gone') actor.glow = state === 'down' ? 1.2 + .7 * sin(t * 5) : state === 'roar' ? 2 : state === 'plunge' ? 1.8 : cool < .9 && fight ? 1.8 : 1;
      swim.update(dt);
      rig.update();
      if (dt) fx.end(dt, camera, player);                          // 頓幀時整個畫面停住，沿用上一幀
      const open = state === 'down';
      for (const f of parts) { f.state = open ? 'hunt' : 'dead'; actor.point(f.bone, f.at, f.pos); f.pos.y = floor; }
    },
    /** 倒地時身體會擋路 */
    solids(out) { if (['down', 'burst', 'dead'].includes(state) && t > .1) for (const f of parts) out.push({ pos: f.pos, r: f.weak ? 2 : f.K.r, h: 5 }); },
    dispose() { [...pool, track].forEach((w) => w.dispose()); show.dispose(); rig.dispose(); }
  };
  api.reset();
  return api;
}
