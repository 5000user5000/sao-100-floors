// 玩家的戰鬥：第一人稱手臂、揮劍、格擋與彈反、閃避、回復、鎖定與血量。聖殿與無垢之庭共用。
// 打擊手感、劍光與血條用全服共用模組（shared/feel、shared/sword-trail、shared/status-hud）。數值是機制原型的試作值。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { createFeel, browserVibrate, hitStop } from '../../../shared/feel/feel.js';
import { createSwordTrail } from '../../../shared/sword-trail/sword-trail.js';
import { createStatusHud } from '../../../shared/status-hud/status-hud.js';
import { Animator, compileClips } from './rig.js';
import { HANDS, handShift } from './foes-clips.js';
import { HUD_TEXT as T, ITEMS } from './maze-text.js';

const { abs, atan2, cos, hypot, max, min, sin, PI } = Math, DEG = PI / 180;
const wrap = (a) => atan2(sin(a), cos(a)), clamp = (x, a, b) => min(b, max(a, x));

const HP = 20896;                                                  // 共用能力值公式在 107 等的上限：round(342 + 106 × 128.356 + 106^1.52 × 5.8)
const POWER = { a: 1480, b: 1776 };
/** mult 倍率、reach 打得到的距離、half 左右各幾度、most 一刀最多打中幾個、next 幾秒後可接下一刀 */
const CUT = {
  slash1: { mult: 1, reach: 2.45, half: 58, most: 2, next: .29 }, slash2: { mult: 1, reach: 2.45, half: 62, most: 2, next: .28 }, slash3: { mult: 1.25, reach: 2.45, half: 40, most: 1, next: .36, last: true },
  skill: { mult: 2.2, reach: 2.8, half: 78, most: 4, next: .6, heavy: true }
};
const PARRY = .26, DODGE = { time: .30, safe: .30, gap: .62, speed: 8.2 }, HEAL = .6, READY = .34;

export function createCombat(kit, rig, points) {
  const { body, audio, progress, foes, calm, onNote } = kit, actor = rig.actor(), L = kit.L;
  const clips = compileClips(rig, HANDS), feel = createFeel({ vibrate: browserVibrate(), reducedMotion: calm() });
  const fx = createSwordTrail({ THREE, scene: kit.group, colors: { cut: { color: '#a9cdf2', inner: .45 }, skill: { color: '#6fb6ff', inner: .25 }, bad: { color: '#c9cfd8', inner: .5 } }, level: kit.lite ? 'phone' : 'full' });
  // 手臂最後畫，並先清掉深度，劍才不會插進牆裡
  rig.mesh.material.transparent = true;
  rig.mesh.renderOrder = 999;
  rig.mesh.visible = false;
  rig.mesh.onBeforeRender = (r) => r.clearDepth();
  kit.group.traverse((o) => { if (o.isMesh && o.material?.premultipliedAlpha && o.material.toneMapped === false) o.renderOrder = 997; });

  const anim = new Animator(rig, actor, clips, event), tip = new THREE.Vector3(), base = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(), eye = new THREE.Vector3();
  let hp = HP, act = 'idle', t = 0, held = false, guard = false, guardT = 9, guardGap = 9, want = null, dodgeT = 9, dodgeX = 0, dodgeZ = 0, freeze = 0, calmT = 9, combo = 0, comboT = 0, target = null, lostT = 0, down = false, shift = 0, hurtT = 9, id = 0, title = null, on = false, dark = 0, warned = 0, view = null;
  const numbers = [];
  let yaw = 0, pitch = 0;

  const makeHud = () => createStatusHud({ name: 'floor-087', labels: { hp: 'HP', level: L(T.level), currency: L(kit.COL), quickSlot: '', combo: L(T.hits), effects: L(T.effects) }, colors: { box: 'rgba(11,20,38,.62)', panel: 'rgba(11,20,38,.7)', line: 'rgba(206,218,238,.22)', text: '#dfe5ee', accent: '#d9b070', hp: '#8fd0a0', hpLow: '#e0705a', foe: '#d98a6a', foeWeak: '#f0cf8a' }, foldKey: '', send: (e) => { if (e.id === 'item.use') heal(); } });
  let hud = makeHud(), root = hud.nodes.hp.parentElement;
  root.hidden = true;
  let veil = document.getElementById('hurt');                         // 聖殿和無垢之庭各有一套戰鬥，受傷的紅邊共用一片
  if (!veil) { veil = document.createElement('div'); veil.id = 'hurt'; veil.setAttribute('aria-hidden', 'true'); document.body.append(veil); }

  const busy = () => act === 'heal' || act === 'skill' || down;
  /** 收招：回到待機，計時歸零。離開戰鬥介面時留著半招會一直拖慢腳步 */
  const settle = (fade) => { held = guard = false; want = null; act = 'idle'; t = 0; dodgeT = 9; anim.play('idle', { fade, restart: true }); view?.action?.(null); };
  const start = (name, o) => { act = name; t = 0; anim.play(name, { restart: true, fade: .06, ...o }); view?.action?.(name); };
  const fighting = () => foes.awake.some((f) => hypot(f.pos.x - kit.listener.x, f.pos.z - kit.listener.z) < 16);

  // ---- 出招
  function slash() {
    const c = CUT[act], n = act === 'slash1' && t < .7 ? 'slash2' : act === 'slash2' && t < .7 ? 'slash3' : 'slash1';
    if (busy() || guard || dodgeT < .18) return;
    if (c && act !== 'skill' && t < c.next) { want = 'slash'; return; }
    want = null;
    start(n);
    audio.fx('swing', .38, .95 + Math.random() * .12);
    step(1.9);
  }
  function skill() {
    want = null;
    start('skill', { fade: .04 });
    title = { name: L(T.slant), x: .5, y: .3, age: 0 };
    audio.fx('swingHeavy', .6, 1);
    step(3.4);
  }
  /** 出招時往目標踏一步；已經貼近就不踏，也不會把人帶下平台邊緣 */
  function step(v) {
    const f = pick(4.2, 50), w = kit.walker;
    if (!w.grounded || kit.riding) return;
    const dx = f ? f.pos.x - w.pos.x : -sin(yaw), dz = f ? f.pos.z - w.pos.z : -cos(yaw), l = hypot(dx, dz) || 1;
    if (f && l < 1.7) return;
    if (body.floor(w.pos.x + dx / l * 1.1, w.pos.y + .5, w.pos.z + dz / l * 1.1, 1.4) === -Infinity) return;
    w.vel.x += dx / l * v; w.vel.z += dz / l * v;
  }
  /** 面前最近的守衛 */
  function pick(reach, half) {
    let best = null, score = 1e9;
    for (const f of foes.list) {
      if (f.level !== kit.level || f.state === 'dead') continue;
      const dx = f.pos.x - kit.listener.x, dz = f.pos.z - kit.listener.z, d = hypot(dx, dz), a = abs(wrap(atan2(-dx, -dz) - yaw));
      if (d - f.K.r > reach || a > half * DEG || abs(f.base - kit.listener.y) > 3) continue;
      const s = d + a * 2.5;
      if (s < score) { score = s; best = f; }
    }
    return best;
  }
  function event(e, clip) {
    if (down) return;                                             // 倒下前揮出的那一刀不算
    if (e === 'heal') { if (progress.item('crystal', -1)) { hp = min(HP, Math.round(hp + HP * HEAL)); audio.fx('crystal', .7, 1); } return; }
    if (e === 'draw') { audio.fx('swing', .3, 1.3); return; }
    if (e === 'ready' && held) { audio.fx('charge', .5, 1.2); return; }
    if (e !== 'hit') return;
    const c = CUT[clip], list = [];
    for (const f of foes.list) {
      if (f.level !== kit.level || f.state === 'dead') continue;
      const dx = f.pos.x - kit.listener.x, dz = f.pos.z - kit.listener.z, d = hypot(dx, dz), a = abs(wrap(atan2(-dx, -dz) - yaw)), y = f.pos.y - kit.listener.y;
      if (d - f.K.r > c.reach || (a > c.half * DEG && d > .6) || y > 2 || y < -1.6) continue;
      eye.copy(kit.listener).y += 1.4;
      Q.set(f.pos.x, f.pos.y + min(1.2, f.K.h * .6), f.pos.z).sub(eye);
      const l = Q.length();
      if (l > .4 && body.cast(eye, Q.divideScalar(l), l - .3)) continue;                        // 隔著牆打不到
      list.push([d + a * 1.5, f, d]);
    }
    list.sort((a, b) => a[0] - b[0]);
    const right = P.set(cos(yaw), 0, -sin(yaw)), along = clip === 'slash2' ? Q.copy(right).setY(.12) : clip === 'slash3' ? Q.set(0, -1, 0).addScaledVector(right, .15) : Q.copy(right).multiplyScalar(-1).setY(-.55);
    let best = 0, blocked = false;
    for (const [, f, d] of list.slice(0, c.most)) {
      const r = foes.damage(f, POWER[progress.sword] * c.mult, kit.listener, { heavy: !!c.heavy });
      if (!r) continue;
      const k = max(max(0, d - f.K.r * .9), kit.huge ? min(d, 2.1) : 0) / (d || 1), at = eye.set(kit.listener.x + (f.pos.x - kit.listener.x) * k, 0, kit.listener.z + (f.pos.z - kit.listener.z) * k);
      at.y = clamp(kit.listener.y + 1.35 + Math.tan(pitch) * d * .8, f.pos.y + f.K.h * .35, f.pos.y + f.K.h * .85) + (f.K.fly ? .55 : 0);
      const out = base.set(kit.listener.x - f.pos.x, .4, kit.listener.z - f.pos.z).normalize();
      fx.mark(at, along, !!c.heavy || (r.weak && !kit.huge), r.armoured ? 'bad' : c.heavy ? 'skill' : 'cut', out);
      number(r.armoured ? L(T.armour) : r.value, at, r.weak || c.heavy);
      if (r.armoured) { blocked = true; if (!warned) { warned = 1; onNote('armour'); } } else { combo++; comboT = 2.2; }
      best = max(best, r.armoured ? 1 : r.weak ? 3 : 2);
      audio.fx(r.armoured ? 'clang' : r.weak || c.heavy ? 'hitHeavy' : 'hit', r.armoured ? .55 : .75, .95 + Math.random() * .1);
    }
    if (!best) { audio.fx('whiff', .25, 1); return; }
    feel.landed({ heavy: !!c.heavy, crit: best === 3, last: !!c.last });
    stop(hitStop({ heavy: !!c.heavy, crit: best === 3, last: !!c.last, skill: !!c.heavy }) * (blocked && best === 1 ? .6 : 1));
  }
  const number = (value, at, heavy) => { numbers.push({ id: ++id, value: String(value), heavy: !!heavy, p: at.clone(), age: 0 }); if (numbers.length > 8) numbers.shift(); };
  /** 頓幀：frames 是 1/60 秒的格數 */
  function stop(frames) { if (!calm()) freeze = max(freeze, frames / 60); }

  function heal() {
    if (busy() || !on || !kit.enabled()) return;
    if (hp >= HP) { onNote('fullHp'); return; }
    if (!progress.bag.crystal) { onNote('noCrystal'); return; }
    guard = held = false;
    start('heal', { fade: .1 });
  }
  function dodge(x, z) {
    if (down || !on || dodgeT < DODGE.gap || kit.riding) return;
    const l = hypot(x, z);
    // 沒按方向時往後退
    dodgeX = l > .1 ? x / l : sin(yaw); dodgeZ = l > .1 ? z / l : cos(yaw);
    dodgeT = 0;
    held = guard = false;
    want = null;
    if (act !== 'idle') { act = 'idle'; anim.play('idle', { fade: .12, restart: true }); }
    audio.fx('dodge', .6, 1);
    view?.action?.('dodge');
  }

  /** 守衛的招式打到玩家。回傳結果，彈反時守衛會失衡 */
  function hurt({ value, foe, heavy, hard }) {
    if (down) return 'down';
    if (dodgeT < DODGE.safe) { number(L(T.dodge), P.copy(kit.listener).setY(kit.listener.y + 1.5).addScaledVector(Q.set(-sin(yaw), 0, -cos(yaw)), 1.6), false); return 'dodge'; }
    const a = abs(wrap(atan2(-(foe.pos.x - kit.listener.x), -(foe.pos.z - kit.listener.z)) - yaw)), facing = guard && !hard && a < 85 * DEG;
    calmT = 0;
    if (facing && guardT < PARRY) {
      start('parry', { fade: .03 });
      feel.emit('crit');
      stop(6);
      audio.fx('parry', .9, 1);
      const at = P.set(kit.listener.x - sin(yaw) * .95, kit.listener.y + 1.45, kit.listener.z - cos(yaw) * .95);
      fx.mark(at, Q.set(cos(yaw), .4, -sin(yaw)), true, 'skill', base.set(-sin(yaw), .3, -cos(yaw)));
      number(L(T.parry), at, true);
      return 'parry';
    }
    if (facing) {
      value *= (heavy ? .34 : .24) * (progress.bag.guard ? .5 : 1);
      feel.emit('guard');
      audio.fx('block', .75, heavy ? .85 : 1);
      start('guard', { fade: .02 });
      number(L(T.guard), P.set(kit.listener.x - sin(yaw) * .95, kit.listener.y + 1.4, kit.listener.z - cos(yaw) * .95), false);
    } else {
      feel.emit(heavy ? 'slam' : 'hurt');
      audio.fx('hurt', .7, heavy ? .85 : 1);
      hurtT = 0;
      dark = 1;
      want = null;
      if (act === 'heal' || act === 'charge') start('idle', { fade: .1 });
      if (act !== 'skill') act = guard ? 'guard' : 'idle';
      view?.action?.('hurt');
    }
    const w = kit.walker, l = hypot(kit.listener.x - foe.pos.x, kit.listener.z - foe.pos.z) || 1, push = facing ? (heavy ? 2.4 : 1.2) : heavy ? 5 : 2.6;
    if (w.grounded) { w.vel.x += (kit.listener.x - foe.pos.x) / l * push; w.vel.z += (kit.listener.z - foe.pos.z) / l * push; }
    lose(value);
    return facing ? 'guard' : 'hit';
  }
  function lose(value) {
    hp = max(0, Math.round(hp - value));
    calmT = 0;
    if (hp > 0 || down) return;
    down = true;
    held = guard = false;
    target = null;
    audio.fx('foeKill', .6, .7);
    kit.onDown();
  }

  const api = {
    hurt, stop, lose, heal, feel, fx, actor,
    get hp() { return hp; }, get max() { return HP; }, get down() { return down; }, get act() { return act; }, get target() { return target; }, get fighting() { return on && fighting(); },
    /** 頓幀期間守衛與手臂都停住 */
    time(dt) { if (freeze <= 0) return dt; freeze -= dt; return 0; },
    /** 復活、換場、重新開始 */
    revive() { hp = HP; down = false; act = 'idle'; t = 0; held = guard = false; want = null; target = null; combo = 0; dark = 0; freeze = 0; hurtT = dodgeT = calmT = 9; numbers.length = 0; title = null; feel.clear(); fx.clear(); anim.play('idle', { fade: 0, restart: true }); },
    /** 取消按住的動作：放開按鍵時正在淡出、看文字或開選單，不能當成出招 */
    calm() { if (act === 'guard' || act === 'charge') settle(.16); else { held = guard = false; want = null; } },
    press(k, on2) {
      if (down || !on || !kit.enabled()) return;
      if (k === 'attack') { held = on2; if (on2) slash(); else if (act === 'charge') { if (t >= READY) skill(); else { start('idle', { fade: .15 }); act = 'idle'; } } }
      if (k === 'guard') {
        if (on2 && !guard && !busy()) { guard = true; guardT = guardGap < .35 ? PARRY + .01 : 0; held = false; want = null; start('guard'); audio.fx('swing', .15, 1.4); }      // 連點不能一直算成彈反
        if (!on2 && guard) { guard = false; guardGap = 0; act = 'idle'; anim.play('idle', { fade: .16, restart: true }); view?.action?.(null); }
      }
      if (k === 'heal' && on2) heal();
      if (k === 'lock' && on2) { target = target ? null : pick(14, 70); lostT = 0; }
    },
    dodge,
    /** 移動：出招、格擋與回復時變慢；閃避時由這裡接手速度。回傳移動模式 */
    move(dt, wish, mode, w) {
      if (down) { wish.set(0, 0, 0); return 'walk'; }
      if (dodgeT < DODGE.time) { const k = 1 - .45 * dodgeT / DODGE.time; w.vel.x = dodgeX * DODGE.speed * k; w.vel.z = dodgeZ * DODGE.speed * k; wish.set(dodgeX, 0, dodgeZ); return 'sprint'; }
      if (act === 'skill') wish.multiplyScalar(.15); else if (CUT[act] && t < .36) wish.multiplyScalar(.45);
      if (guard || act === 'heal' || act === 'charge') return 'walk';
      return mode;
    },
    /** 鎖定時鏡頭跟著守衛；回傳新的視角 */
    look(dt, y, p, touch) {
      const f = target ?? (touch && (CUT[act] || guard) ? pick(5, 60) : null);
      if (f && f.state !== 'dead' && !down) {
        const dx = f.pos.x - kit.listener.x, dz = f.pos.z - kit.listener.z, d = hypot(dx, dz), k = -Math.expm1(-dt * (target ? 9 : 5));
        lostT = f.level !== kit.level || d > 16 || !f.sees ? lostT + dt : 0;
        if (lostT > 2.5) target = null;
        if (d > .8) { y += wrap(atan2(-dx, -dz) - y) * k; if (target) p += (clamp(atan2(f.pos.y + f.K.h * .62 + (f.K.fly ? .5 : 0) - kit.listener.y - 1.6, d), -.6, .7) - p) * k * .6; }
      } else if (target?.state === 'dead') target = pick(9, 180);
      return [y, p];
    },
    set avatar(a) { view = a; },
    /** 每幀：dt 已扣掉頓幀，real 是實際經過的時間 */
    update(dt, real, camera, opts) {
      ({ yaw, pitch } = opts);
      const shown = opts.on, first = shown && !opts.third;
      if (shown !== on) { on = shown; root.hidden = !on; if (on) { start('draw', { fade: 0 }); act = 'idle'; } else { fx.clear(); settle(0); rig.mesh.visible = false; veil.style.opacity = 0; } }
      if (!on) return;
      guardT += dt; guardGap += dt; dodgeT += dt; hurtT += dt; t += dt;
      const w = kit.walker, speed = hypot(w.vel.x, w.vel.z), fight = fighting();
      if (fight) calmT = 0; else calmT += dt;
      if (calmT > 5 && hp < HP && !down && on) hp = min(HP, hp + HP * .05 * dt);          // 脫離戰鬥後慢慢回復
      if ((comboT -= dt) < 0) combo = 0;

      // 連段、蓄力與回到待機
      const c = CUT[act];
      if (c && want === 'slash' && t >= c.next && act !== 'skill') slash();
      else if (held && ((c && act !== 'skill' && t > .4) || (act === 'idle' && t > .1))) start('charge', { fade: .12 });
      else if (anim.done && act !== 'idle' && act !== 'charge' && !guard) act = 'idle';
      if (act === 'charge' && anim.done) anim.play('charge', { restart: true, at: .5, fade: .1 });
      if (act === 'idle' && !guard && (anim.done || anim.clip?.loop)) { const n = w.grounded && speed > 2 && first ? 'run' : 'idle'; if (anim.name !== n) anim.play(n, { fade: .22 }); }
      anim.update(dt);

      // 手臂擺在鏡頭前。直立的手機畫面窄，往中間移
      rig.mesh.visible = first;
      const s = handShift(camera.aspect, camera.fov * DEG, anim.name);
      shift += (s - shift) * min(1, real * 9);
      actor.visible = first;
      if (first) {
        actor.pos.copy(camera.position);
        actor.pos.x -= cos(yaw) * shift; actor.pos.z += sin(yaw) * shift;
        actor.yaw = yaw + PI;
        actor.tilt = -pitch;
        const o = rig.id, p = actor.pose, b = progress.sword === 'b' ? 1 : 0;
        p[o.sword_a * 7 + 6] = b ? 0 : 1; p[o.sword_b * 7 + 6] = b ? 1 : 0;
        kit.light(actor, kit.listener.y - .5);                      // 用腳下樓板的光，鏡頭高度那一格沒有資料
        rig.update();
        const live = CUT[act] && t > .03 && t < (act === 'skill' ? .34 : .27);
        const [bone, ...a] = points[b ? 'tipB' : 'tipA'], [, ...h] = points[b ? 'baseB' : 'baseA'];
        actor.point(bone, tip.set(...a), tip); actor.point(bone, base.set(...h), base);
        if (live) fx.sample(base, tip, act === 'skill' ? 'skill' : 'cut'); else fx.end(0);
      } else {
        rig.update();
        const live = CUT[act] && t > .05 && t < .34 && view?.blade?.(base, tip);
        if (live) fx.sample(base, tip, act === 'skill' ? 'skill' : 'cut'); else fx.end(0);
      }
      fx.update(dt, camera);
      dark = max(0, dark - real * 1.6);
      veil.style.opacity = on ? min(1, dark * .8 + max(0, .35 - hp / HP) * 1.2).toFixed(2) : 0;

      for (let i = numbers.length - 1; i >= 0; i--) if ((numbers[i].age += real / .9) >= 1) numbers.splice(i, 1);
      if (title && (title.age += real / 1.1) >= 1) title = null;
      const spots = numbers.map((n) => { P.copy(n.p).y += .15 + n.age * .55; P.project(camera); return { id: n.id, value: n.value, heavy: n.heavy, x: P.x / 2 + .5, y: .5 - P.y / 2, age: n.age, z: P.z }; }).filter((n) => n.z < 1);
      hud.tick(real);
      hud.render({ objective: kit.goal(), hp: { now: Math.round(hp), max: HP }, quick: progress.bag.crystal ? [{ id: 'crystal', name: L(ITEMS.crystal.name), count: progress.bag.crystal, left: 0, slot: kit.coarse ? '' : 'F' }] : [], wallet: progress.col || '', combat: { count: combo, left: clamp(comboT / 2.2, 0, 1), title, numbers: spots, foes: foes.bars(camera, target) } });
    },
    /** 換語言：共用模組的字在建立時就定了，整組重做 */
    relabel() { hud.dispose(); hud = makeHud(); root = hud.nodes.hp.parentElement; root.hidden = !on; },
    dispose() { hud.dispose(); fx.dispose(); veil.remove(); rig.dispose(); }
  };
  api.revive();
  return api;
}
