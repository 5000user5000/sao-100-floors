// 無垢之庭的守層戰：四座鉤鎖絞盤、鎖鏈、守層者血條與勝負。巨鯨的行為在 boss.js，玩家的戰鬥沿用 combat.js。
// 走進庭院才登場：第一次是過場（intro.js），之後只演短版。流程：鯨魚游近絞盤時射出鉤鎖 → 砍斷鎖栓讓配重落下 → 鎖鏈夠多就把牠拖到地上 → 打張開的鰓，直到牠掙脫。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { getSmartGltfLoader } from '../../../shared/models/rig-loader.js';
import { createRig } from './rig.js';
import { createCombat } from './combat.js';
import { FILM, createIntro } from './intro.js';
import { COURT, HP, SEGMENTS, createWhale } from './boss.js';
import { clamp, smooth } from './boss-clips.js';
import { TINT } from './boss-show.js';
import { createChains, createDecals, createGlows, createShatter } from './fx.js';
import { COL, COURT_TEXT as T } from './maze-text.js';

const { abs, atan2, cos, hypot, max, min, sin, PI, random } = Math, RAD = PI / 180;
const wrap = (a) => atan2(sin(a), cos(a));

const RING = 46, NEED = [2, 3, 3];                                 // 絞盤離中央多遠；每一段要鎖住幾條鎖鏈
const WINDOW = 44 * RAD, LATCH = 3;                                // 鯨魚和絞盤的方位差在這之內才鉤得到；鎖栓砍幾下會斷
const HOLD = 15, DOWN = [20, 19, 18], RELOAD = 4;                  // 鉤住後幾秒會扯斷；倒地幾秒；絞盤重新上膛幾秒
const NEAR = 50, LEAVE = 60;                                       // 走進這個距離開戰；離開超過這個距離就重來
const ENTRY = { at: [0, 3.5, COURT.z + 71], yaw: 0, pitch: .06 };
const REWARD = 20000;

/** L：取目前語言的文字。onNote(鍵, 毫秒)、onGain(清單)、onDown()：玩家倒下，由 app.js 淡出後呼叫 reset */
export async function createCourt({ world, scene, body, audio, progress, calm, lite, coarse, L, enabled, onNote, onGain, onDown }) {
  const json = (f) => fetch(`./assets/${f}.json`).then((r) => { if (!r.ok) throw new Error(`${f}.json ${r.status}`); return r.json(); }), glb = (f) => getSmartGltfLoader().loadAsync(`./assets/${f}.glb`);
  const [info, rigInfo, gltf, props] = await Promise.all([json('boss'), json('rigs'), glb('boss'), glb('props')]);
  const group = new THREE.Group(), high = world.cfg.every === 1;
  group.name = 'court';
  scene.add(group);
  const found = body.floor(COURT.x, 6, COURT.z, 5), floor = found > -Infinity ? found : 3.6;
  const add = (r) => { group.add(r.mesh); return r; };
  const whaleRig = add(createRig({ gltf, info: info.whale, world, shadow: true, node: 'whale' })), winchRig = add(createRig({ gltf, info: info.winch, world, max: 4, shadow: true, node: 'winch' })), hands = add(createRig({ gltf: props, info: rigInfo.hands, world, node: 'hands' }));
  const chains = createChains(group, { shadow: high }), glows = createGlows(lite, 32), decals = createDecals(12), shatter = createShatter(lite);
  group.add(glows, decals, shatter);

  const P = new THREE.Vector3(), Q = new THREE.Vector3(), blow = { pos: new THREE.Vector3() };
  let walker = null, listener = new THREE.Vector3(), yaw = 0, t = 0, clock = 0, combat = null, fight = false, won = false, hp = HP, gone = 0, punch = 0, act = null, met = false, loud = 0, zoom = 0, face = 0, near = 1, tick = 0, on = false, shook = 0, told = {};

  const kit = {
    body, audio, progress, calm, lite, coarse, group, L, enabled, COL, onNote, level: 0, riding: false,
    get listener() { return listener; }, get walker() { return walker; },
    light(a) { a.light[0] = .93; a.light[1] = .75; a.light[2] = 0; },
    goal, onDown, huge: true                                         // huge：敵人很大，劍光畫在手邊的距離，不貼在鏡頭上
  };
  const whale = createWhale({
    rig: whaleRig, hooks: info.whale.hooks, sockets: info.whale.sockets, group, floor, audio, calm, lite,
    hit({ value, from, heavy, hard }) { if (!fight || !on) return 'miss'; blow.pos.copy(from); return combat.hurt({ value: value * (.94 + random() * .12), foe: blow, heavy, hard }); },
    shake(k) { if (intro.on) intro.shake(k); else if (combat && on) combat.feel.shake.add(k * near); if (k >= .8 && !calm()) zoom = max(zoom, k * near); shook = 1; },
    onCrash() { for (const w of winches) if (w.state === 'locked') w.slack = 1; onNote(told.down ? 'whaleDown' : 'whaleDownFirst', 5200); told.down = true; },
    onRise(next) { winches.forEach(snap); if (fight) onNote(next ? 'whaleRise2' : 'whaleRise', 5200); },
    onGone() { world.shadow(); onNote('whaleWon', 9000); }
  });

  const intro = createIntro({ L, calm, coarse, text: T, floor });

  // ---- 絞盤。azimuth 用 atan2(x, z)，和鯨魚的方位同一種算法
  const winches = [45, 135, 225, 315].map((deg, i) => {
    const a = winchRig.actor(), az = deg * RAD, x = COURT.x + sin(az) * RING, z = COURT.z + cos(az) * RING;
    a.pos.set(x, floor, z);
    a.yaw = az + PI;
    a.light = [.93, .75, 0];
    a.refresh();
    const latch = { level: 0, state: 'dead', base: floor, sees: true, K: { r: .5, h: 2.1, elite: true }, pos: a.point('latch', P.set(-2.35, 1.5, .5), new THREE.Vector3()).clone() };
    latch.pos.y = floor;
    return { i, a, az, latch, state: 'idle', t: 0, cuts: 0, drop: 0, slack: 0, turn: 0, pitch: -.2, kick: 0, tip: new THREE.Vector3(), end: new THREE.Vector3(), fallen: new THREE.Vector3(), solid: { pos: a.pos, r: 1.5, h: 5 }, frame: { pos: a.point('weight', P.set(-2.35, 0, -.25), new THREE.Vector3()).clone().setY(floor), r: .95, h: 5 } };
  });
  const locked = () => winches.filter((w) => w.state === 'locked').length, inReach = (w) => abs(wrap(whale.bearing - w.az)) < WINDOW;
  function snap(w) {
    if (w.state === 'idle') return;
    if (w.state !== 'reload') { whale.hookAt(w.i, w.fallen); w.end.copy(w.fallen); if (w.tip.y) whale.show.chainSnap(w.tip, w.fallen); audio.fx('clang', .5 * near, .7); }
    Object.assign(w, { state: 'reload', t: 0, cuts: 0, slack: 0 });
    w.latch.state = 'dead';
  }
  function fire(w) {
    if (!fight || w.state !== 'idle') return;
    if (winches.some((q) => q.state === 'fly' || q.state === 'taut')) { onNote('hookBusy', 3200); return; }
    if (!whale.free || !inReach(w)) { onNote('hookFar', 3600); audio.fx('lever', .3, 1.5); return; }
    Object.assign(w, { state: 'fly', t: 0, kick: 1 });
    whale.brace();
    w.a.point('hook', P.set(0, 1.92, 1.6), w.tip);
    whale.show.fire(w.tip, atan2(whale.actor.pos.x - w.tip.x, whale.actor.pos.z - w.tip.z));
    audio.fx('bossSwing', .8, 1.5); audio.fx('lever', .6, 1.4);
  }
  function cut(w) {
    w.latch.state = 'dead';
    w.state = 'locked'; w.t = 0;
    shatter.burst(P.copy(w.latch.pos).setY(floor + .9), 1.2, .5);
    audio.fx('foeKill', .7, 1.2); audio.fx('turn', .8, .8);
    const n = locked();
    if (n >= NEED[whale.stage]) { whale.crash(DOWN[whale.stage]); audio.fx('bossSlam', .6, 1.3); return; }
    whale.release(n);
    onNote('hookLocked', 4200);
  }
  function winchTick(w, dt) {
    const a = w.a, p = a.pose, id = winchRig.id;
    w.t += dt;
    w.kick = max(0, w.kick - dt * 2.2);
    if (w.state === 'fly' && w.t > .5) { w.state = 'taut'; w.t = 0; w.latch.state = 'hunt'; whale.hold(a.pos); audio.fx('parry', .9, .7); whale.show.taut(w.tip, whale.hookAt(w.i, P)); shook = 1; combat.feel.shake.add(.3); onNote(told.taut ? 'hookTaut' : 'hookTautFirst', 5200); told.taut = true; }
    if (w.state === 'taut' && w.t > HOLD) { snap(w); whale.release(locked()); onNote('hookTorn', 5200); }
    if (w.state === 'reload' && w.t > RELOAD) { w.state = 'idle'; w.t = 0; }
    if (dt && w.state === 'taut') whale.show.strain(dt, w.tip, w.end);
    // 弩臂轉向鯨魚
    const dx = whale.actor.pos.x - a.pos.x, dz = whale.actor.pos.z - a.pos.z, seen = whale.here, k = -Math.expm1(-dt * (w.state === 'reload' ? 1.5 : 4));
    w.turn += (clamp(seen ? wrap(atan2(dx, dz) - a.yaw) : 0, -1.5, 1.5) - w.turn) * k;
    w.pitch += ((seen ? -clamp(atan2(whale.actor.pos.y - floor - 2, hypot(dx, dz)), -.25, 1.1) : 0) - w.pitch) * k;
    p[id.turn * 7 + 1] = w.turn;
    p[id.pitch * 7] = w.pitch;
    const loaded = w.state === 'idle' ? smooth(w.t / .6) : 0, pullBack = w.state === 'idle' ? .5 * loaded : 0;
    p[id.armL * 7 + 1] = pullBack - w.kick * .3; p[id.armR * 7 + 1] = -pullBack + w.kick * .3;
    p[id.hook * 7 + 6] = max(.001, loaded);
    if (w.state === 'fly' || (w.state === 'locked' && w.t < .7) || w.state === 'reload') p[id.drum * 7] += dt * (w.state === 'reload' ? 3 : -22);
    const down = w.state === 'locked' ? min(1, w.t / .55) ** 2 : 0;
    if (down === 1 && w.drop < 1) { audio.fx('bossSlam', .7, 1.1); whale.show.puff(w.frame.pos.x, w.frame.pos.z, 1.5, TINT.hot); shook = 1; combat.feel.shake.add(.35); }
    w.drop = down || max(0, w.drop - dt * .4);
    p[id.weight * 7 + 4] = -2.45 * w.drop;
    const cutK = w.state === 'locked' ? 0 : w.state === 'reload' ? smooth(w.t / RELOAD) : 1;
    p[id.latch * 7 + 6] = max(.001, cutK * (1 - w.cuts * .08));
    p[id.latch * 7 + 2] = w.cuts * .12 + (w.state === 'taut' ? sin(clock * 34) * .012 : 0);
    a.flash = max(0, a.flash - dt * 4);
    a.glow = w.state === 'taut' ? (lite ? .8 : .45) + .2 * sin(clock * 7) : w.state === 'idle' && fight && whale.free && inReach(w) ? 1.8 : .3;
  }
  function drawChains() {
    chains.begin();
    for (const w of winches) {
      if (w.state === 'idle') continue;
      w.a.point('hook', P.set(0, 1.92, 1.3), w.tip);
      const s = w.state;
      if (s === 'reload') {                                        // 斷掉的鏈落到地上，再被捲回去
        const k = min(1, w.t / .7), back = smooth((w.t - .8) / 1.6);
        if (back >= 1) continue;
        w.end.copy(w.fallen).lerp(w.tip, back).setY(max(floor + .15, w.fallen.y - 14 * k * k));
        chains.add(w.tip, w.end, 1.5 * (1 - back));
        continue;
      }
      whale.hookAt(w.i, w.end);
      if (s === 'fly') w.end.lerp(w.tip, 1 - smooth(w.t / .5));
      const d = w.tip.distanceTo(w.end), rest = s === 'taut' ? .015 : .05;
      chains.add(w.tip, w.end, w.slack ? min(1.6, d * .05) : min(d * rest, 3) + (s === 'taut' ? sin(clock * 21) * .06 : 0));
    }
    chains.end();
  }

  // ---- 給 combat.js 的「守衛」：鎖栓與倒地時的各個部位
  const list = [...whale.parts, ...winches.map((w) => w.latch)], here = [{ pos: listener }];
  kit.foes = {
    list,
    get awake() { here[0].pos = listener; return fight ? here : []; },
    damage(f, value, from) {
      const w = winches.find((q) => q.latch === f);
      if (w) {
        if (w.state !== 'taut' || w.last === clock) return null;
        w.last = clock;
        w.a.flash = .5;
        whale.show.latch(P.copy(w.latch.pos).setY(floor + 1.3), w.cuts + 1 >= LATCH);
        if (++w.cuts >= LATCH) cut(w);
        return { value: `${w.cuts}／${LATCH}`, armoured: false, weak: w.cuts >= LATCH, dead: false, foe: f };
      }
      if (!whale.struck(f, clock)) return null;
      const dealt = max(1, Math.round(value * f.mult * (.94 + random() * .12))), end = HP * (SEGMENTS - 1 - whale.stage) / SEGMENTS;
      hp = max(end, hp - dealt);
      if (!f.weak && !told.gill) { told.gill = true; onNote('whaleHide', 5200); }
      if (hp <= end) { if (end) whale.advance(); else win(); }
      return { value: dealt, armoured: false, weak: f.weak, dead: hp <= 0, foe: f };
    },
    bars: () => []
  };
  combat = createCombat(kit, hands, rigInfo.hands.points);
  combat.feel.setReducedMotion(calm());

  function win() {
    fight = false; won = true;
    whale.die();
    winches.forEach(snap);
    combat.stop(10);
    if (progress.slain.includes('whale')) return;
    progress.mark('slain', 'whale');
    progress.set({ col: progress.col + REWARD });
    progress.item('baleen', 1);
    onGain([[COL, REWARD, true], [T.baleen, 1]]);
  }
  /** 鯨魚回到高空、鎖鏈收回、玩家補滿。倒下或離開時呼叫 */
  function reset() {
    fight = won = false;
    act = null; loud = zoom = 0;
    intro.stop();
    hp = HP; gone = 0;
    whale.reset();
    for (const w of winches) { Object.assign(w, { state: 'idle', t: 1, cuts: 0, drop: 0, slack: 0 }); w.latch.state = 'dead'; }
    combat.revive();
    chains.begin(); chains.end();
  }
  /** 從天而降。落點在庭中央；人已經站在中央附近時改落在另一側，不會砸到人 */
  function arrive() {
    const dx = listener.x - COURT.x, dz = listener.z - COURT.z, d = hypot(dx, dz), ux = d > .5 ? dx / d : 0, uz = d > .5 ? dz / d : 1, off = d < 24 ? d - 27 : 0;
    const x = COURT.x + ux * off, z = COURT.z + uz * off, film = !met, where = { x, z, yaw: atan2(listener.x - x, listener.z - z) };
    act = film ? 'film' : 'drop'; met = true; loud = 0;
    face = atan2(x - listener.x, z - listener.z) + PI;             // 演完時玩家面向鯨魚
    whale.enter({ ...where, ...(film ? { wait: FILM.wait, fall: FILM.fall, high: 230 } : {}), onRoar() { loud = 1.5; }, onDone() { if (act === 'drop') begin(); } });
    if (film) { combat.calm(); intro.start(where, () => { intro.stop(); whale.settleIn(); }); }
  }
  function begin() {
    act = null;
    fight = true;
    combat.revive();
    if ((progress.bag.crystal ?? 0) < 2) progress.item('crystal', 2 - (progress.bag.crystal ?? 0));      // 倒下重來時至少有兩顆回復結晶
    whale.begin();
    onNote(coarse ? 'whaleFightTouch' : 'whaleFight', 9000);
  }
  function goal() {
    if (whale.state === 'down') return L(T.goalHit);
    if (winches.some((w) => w.state === 'taut')) return L(T.goalCut);
    return whale.airborne || whale.state === 'rise' ? `${L(T.goalHook)} ${locked()}／${NEED[whale.stage]}` : '';
  }

  // ---- 守層者血條
  const bar = document.createElement('div');
  bar.id = 'boss';
  bar.hidden = true;
  bar.innerHTML = '<p><b></b><span></span></p><div role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i><u></u><u></u></div><div class="tired"><i></i></div>';
  document.body.append(bar);
  const [name, pips, meter, fill, tired, spent] = ['b', 'span', '[role]', '[role] i', '.tired', '.tired i'].map((q) => bar.querySelector(q));
  let drawn = '';
  function hud(show) {
    const n = locked(), need = NEED[whale.stage], share = (hp / HP * 100).toFixed(1), rest = whale.tired, key = [show, n, need, share, rest.toFixed(2), L(T.whale)].join();
    if (key === drawn) return;
    drawn = key;
    bar.hidden = !show;
    name.textContent = L(T.whale);
    pips.textContent = `${L(T.chains)} ${'◆'.repeat(n)}${'◇'.repeat(max(0, need - n))}`;
    pips.setAttribute('aria-label', `${L(T.chains)} ${n}／${need}`);
    meter.setAttribute('aria-label', L(T.whale));
    meter.setAttribute('aria-valuenow', share);
    fill.style.width = `${share}%`;
    tired.style.visibility = rest ? 'visible' : 'hidden';
    spent.style.width = `${rest * 100}%`;
  }

  const things = winches.map((w) => ({ id: `winch${w.i}`, winch: w, at: w.a.pos.toArray(), range: 3.4, name: T.winch, act: T.fire, use: () => fire(w) }));
  const again = { id: 'rematch', at: [COURT.x, floor, COURT.z], range: 6, name: T.whale, act: T.again, use() { reset(); } };

  const api = {
    group, whale, winches, combat, kit, reset, ENTRY,
    /** 先把平常隱藏的效果都打開，讓著色器一起編好 */
    warm(on2) { group.traverse((o) => { if (!o.isMesh && !o.isPoints) return; if (on2) { o.userData.was = o.visible; o.visible = true; } else o.visible = o.userData.was; }); },
    get actor() { return whale.actor; }, get hp() { return hp; }, set hp(v) { hp = v; }, get fight() { return fight; }, get scene() { return act; }, get intro() { return intro; },
    /** 過場進行中：玩家不能動；換過鏡頭後把視角轉向鯨魚 */
    get film() { return intro.on ? (intro.t > 2.5 ? { yaw: face, pitch: .16 } : {}) : null; }, skip() { if (intro.on && intro.t > .5) { intro.stop(); whale.settleIn(); } },
    /** 庭院要放的曲子：登場時先安靜，怒吼之後戰鬥音樂才響起；null 表示照平常 */
    get music() { return act ? (loud < 0 ? 'whale' : '') : fight ? 'whale' : null; },
    /** 畫面往外拉開的程度（post.js） */
    get zoom() { return max(zoom, intro.zoom); }, get won() { return won; },
    /** 玩家在庭內、鯨魚還在：操作改成戰鬥 */
    get on() { return on; },
    /** 現在可以互動的東西 */
    get things() { return won ? (whale.state === 'gone' ? [again] : []) : fight ? things.filter((o) => o.winch.state === 'idle') : []; },
    solids(out) { whale.solids(out); if (listener.distanceTo(COURT_AT) < 90) for (const w of winches) out.push(w.solid, w.frame); },
    move(dt, wish, mode, w) {
      walker = w;
      listener = w.pos;
      const m = combat.move(dt, wish, mode, w);
      if (whale.pull && w.grounded && combat.act !== 'skill') {
        const dx = whale.actor.pos.x - listener.x, dz = whale.actor.pos.z - listener.z, d = hypot(dx, dz) || 1;
        w.vel.x += dx / d * 13 * dt; w.vel.z += dz / d * 13 * dt;
      }
      return m;
    },
    look(dt, y, p, touch) { return combat.look(dt, y, p, touch); },
    /** live：玩家正在操作。看風景、開選單或在聖殿裡時只讓鯨魚照常游動 */
    update(dt, w, at, camera, { live, third, yaw: y, pitch, away }) {
      walker = w;
      listener = w?.pos ?? at;
      yaw = y;
      const d = hypot(at.x - COURT.x, at.z - COURT.z), real = dt;
      group.visible = !away && d < 420;
      if (!live && (fight || act)) reset();
      on = live && !intro.on && d < LEAVE && (!won || whale.state === 'dead');
      if (away || d > 420) { if (fight || act || combat.down) reset(); combat.update(0, 0, camera, { on: false, yaw: 0, pitch: 0 }); hud(false); return; }      // 進了聖殿，或從地點選單離開
      if (live && !fight && !won && !act && d < NEAR && !combat.down) arrive();
      if (act === 'film' && !intro.on) begin();
      if (loud > 0 && (loud -= dt) <= 0) loud = -1;
      zoom = max(0, zoom - dt * 2.2);
      if (fight) { gone = d > LEAVE ? gone + dt : 0; if (gone > 4) { reset(); if (d < 160) onNote('whaleReset', 5200); } }
      dt = combat.time(dt);
      t += dt;
      clock += dt || 1e-6;                                         // 頓幀時也要往前一點點，才分得出是不是同一刀
      near = 1 / (1 + max(0, d - 40) * .03);
      intro.update(real, camera, whale.actor.pos, whale.show.S.mouth);
      whale.update(dt, listener, near, camera);
      winches.forEach((q) => winchTick(q, dt));
      winchRig.update();
      drawChains();
      shatter.update(real);
      if (live) {
        const v = combat.feel.step(real);
        if (combat.feel.reducedMotion !== calm()) combat.feel.setReducedMotion(calm());
        camera.position.x += v.x * cos(yaw); camera.position.z -= v.x * sin(yaw); camera.position.y += v.y;
        camera.rotation.z += v.roll;
        if (v.fov !== punch) { camera.fov += punch - v.fov; punch = v.fov; camera.updateProjectionMatrix(); }
        camera.updateMatrixWorld();
      }
      combat.update(dt, real, camera, { on, third, yaw, pitch });
      hud(fight && on);
      decals.begin();
      if (whale.here) { const q = whale.actor.pos, k = .34 * clamp(1.4 - (q.y - floor) / 20, .3, 1), s = sin(whale.yaw), c = cos(whale.yaw); if (hypot(q.x - COURT.x, q.z - COURT.z) < 40) for (const o of [8, 0, -8]) decals.shade(q.x + s * o, floor, q.z + c * o, o ? 5 : 6.5, k); }
      decals.end();
      glows.begin();
      const dim = (p, c) => { const k = .12 + .88 * smooth((camera.position.distanceTo(p) - 1.5) / 7); return c.map((v) => v * k); };      // 貼近時變淡，光暈才不會蓋滿整個畫面
      for (const q of winches) {
        if (q.state === 'taut') { P.copy(q.latch.pos).setY(floor + 1.5); glows.add(P, -(1.5 + .3 * sin(clock * 7)), dim(P, [2.4, 1.1, .3])); }
        else if (q.state === 'idle' && fight && whale.free && inReach(q)) glows.add(q.a.point('hook', P.set(0, 1.92, 1.4), Q), .9 + .2 * sin(clock * 9), [.35, .9, 2.4]);
      }
      if (whale.state === 'down') for (const f of whale.parts) if (f.weak) { whale.actor.point(f.bone, P.set(f.at.x * 1.5, -.1, f.at.z - .1), Q); glows.add(Q, -(2.3 + .35 * sin(clock * 5)), dim(Q, [2.6, 1.15, .3])); }      // 張開的鰓
      for (let i = 0; i < whale.show.glows; i++) { const g = whale.show.glowAt(i); glows.add(g.p, g.size, dim(g.p, g.c), g.k); }
      glows.end();
      const live2 = whale.state === 'down' || act || shook;               // 影子：鯨魚移動時才重畫，低畫質隔幾幀
      if (d < 95 && whale.here && ++tick % (world.cfg.every * (live2 ? 1 : 2)) === 0) world.shadow();
      shook = 0;
    },
    relabel() { combat.relabel(); intro.relabel(); drawn = ''; },
    dispose() { combat.dispose(); intro.dispose(); whale.dispose(); winchRig.dispose(); chains.dispose(); bar.remove(); for (const o of [glows, decals, shatter]) { o.geometry.dispose(); o.material.dispose(); } group.removeFromParent(); }
  };
  reset();
  return api;
}
const COURT_AT = new THREE.Vector3(COURT.x, 3.6, COURT.z);
