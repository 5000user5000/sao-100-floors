// How everything hostile on this floor waits, moves, strikes and falls · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { city } from './level/index.js';
import { lookAt } from './areas.js';
import { kinds, blows } from './kinds.js';
import { styles, ease } from './ambush.js';
import { fetchModel } from './props.js';
import { armMaterial } from './arms.js';
import { inCity } from './surface.js';
import { t } from './words.js';

const { sin, cos, atan2, hypot, abs, min, max, random, PI } = Math, { clamp, damp } = T.MathUtils;
const wrap = a => atan2(sin(a), cos(a)), angle = (a, b) => atan2(a.x - b.x, a.z - b.z);
const faces = ['ranger', 'smith', 'merchant'];
const CROWD = 2;        // how many of them may be swinging at you at once
const SHEATHED = 4.5;   // a sword held point down, as an angle at the wrist
const FAR = 44;

export function createFoes(game) {
  const { scene, cast, fight, walk, audio, fx, pos, state, hud, eye, player, save, record, mech, feel, camera, built } = game;
  const waves = [], bolts = [], spot = new T.Vector3(); let time = 0, routes = 0, swinging = 0, fanfare = null, peace = !!state.f068_mourner_defeated;

  // ── One of them ────────────────────────────────────────────────────────────
  function make(l, i) {
    const k = { ...kinds[l.kind], ...l.as }, style = styles[l.style ?? 'watch'], body = new T.Group(); body.visible = false; scene.add(body);
    const f = {
      l, k, style, id: l.id ?? `${l.kind}-${i}`, name: k.name, level: k.level, bars: k.great ?? 1, body, pos: body.position, radius: k.radius, tall: k.tall, size: k.size ?? 1, material: k.material, cold: k.cold, jagged: k.jagged,
      max: k.hp, hp: k.hp, actor: null, side: i % 2 ? 1 : -1, stride: i, glow: 0, fade: 0, drawn: 1, went: 0,
      get yaw() { return body.rotation.y; }, set yaw(v) { body.rotation.y = v; },
      get broken() { return f.phase === 'broken' ? max(0, 2.6 - f.age) : 0; },
      get solid() { return !k.low && !f.under && f.phase !== 'gone' && !(f.phase === 'hidden' && f.style.hung); },
      enter(phase) {
        if (f.phase === 'windup' && f.blow?.lane) fx.aim(f.pos, f.yaw, 1, 0, 'lunge-' + f.id);
        f.phase = phase; f.age = 0;
      },
      there: () => f.phase !== 'gone' && !f.under && body.visible,
      spheres() {
        const s = f.size, { x, y, z } = f.pos;
        if (k.low) return [{ x, y: y + 0.35, z, r: 0.62 }, { x: x - sin(f.yaw) * 0.7, y: y + 0.4, z: z - cos(f.yaw) * 0.7, r: 0.5 }];
        if (k.beast) return [{ x, y: y + 0.62, z, r: 0.52 }, { x: x - sin(f.yaw) * 0.6, y: y + 0.72, z: z - cos(f.yaw) * 0.6, r: 0.42 }];
        const lie = f.phase === 'hidden' && !['attend', 'lurk', 'face'].includes(f.style.pose) && f.style.pose ? 0.6 : 1;
        return [{ x, y: y + f.tall * 0.64 * lie, z, r: 0.4 * s * (f.radius / 0.36) ** 0.6 }, { x, y: y + f.tall * 0.3 * lie, z, r: 0.38 * s * (f.radius / 0.36) ** 0.6 }];
      },
      wound: hit => wound(f, hit), parried() { f.enter('broken'); f.opened = false; sound(f, 'knee'); },
      cue: () => f.broken > 0 && !f.opened ? t('重創', 'Riposte') : '',
    };
    f.mass = { foe: true, pos: f.pos, radius: k.radius * 0.94, tall: k.low ? 0.6 : min(k.tall, 1.9), vy: 0, air: false, peak: 0 };
    home(f); fight.foes.push(f); return f;
  }
  // The settlement keeps a fire, and nobody follows you that far.
  const sheltered = () => !!lookAt(game.quarter, pos).haven;
  const spared = l => peace || kinds[l.kind].flag && state[kinds[l.kind].flag] || l.flag && state[l.flag] || [l.needs].flat().some(n => n && !state[n]);
  function home(f) {
    const { l } = f, style = f.style = styles[l.style ?? 'watch'];
    f.enter(spared(l) ? 'gone' : 'hidden');
    Object.assign(f, { hp: f.max, awake: false, engaged: false, opened: false, under: false, wrath: false, loose: false, still: false, done: false, landed: 0, from: null, tick: undefined, aware: 0, answer: 0, hush: 0, gaze: 0, cool: 0, poise: 0, hurt: 0, fade: 0, blow: null, last: null, link: false, way: null, think: 0, lost: 0, bored: 0, strain: 0, rise: 0, step: 0, hop: 0, vy: 0, settled: !!style.settled, drawn: style.sheathed ? 0 : 1, beat: 0, due: 0 });
    f.pos.set(...l.at); f.yaw = l.yaw ?? 0; f.mass.air = false; f.mass.vy = 0; f.mass.peak = f.pos.y; f.body.scale.setScalar(1); f.dormant = true;
    if (f.phase === 'gone') { f.body.visible = false; f.dormant = false; if (f.mound) f.mound.visible = false; if (f.chest) f.chest.visible = false; return; }
    style.place?.(f, w); if (style.hung && !['seat', 'chest', 'fire'].includes(l.style)) f.dormant = false;
    if (f.lid) w.lid(f, false);
  }

  // ── What a style may ask of the world ──────────────────────────────────────
  const sound = (f, name, ...rest) => audio.at(f.pos, name, ...rest);
  const w = {
    game, pos, fight, mech, fx, walk, angle, sound, begin, go, turn,
    get time() { return time; },
    off: f => wrap(angle(f.pos, pos) - f.yaw), sees: f => walk.sees(f.pos, pos, f.k.low ? 0.5 : f.tall * 0.85, 1.3),
    // Out of the picture, or behind something.
    unseen(f) {
      for (const up of [f.tall * 0.85, f.tall * 0.4]) { const p = eye.project(f.pos, up); if (p && p.x > -0.02 && p.x < 1.02 && p.y > -0.05 && p.y < 1.05 && walk.ray(camera.position.x, camera.position.y, camera.position.z, f.pos.x, f.pos.y + up, f.pos.z) >= 1) return false; }
      return true;
    },
    puff(f, kind, n, up = 0.9, ahead = 0) { fx.spark(spot.set(f.pos.x - sin(f.yaw) * ahead, f.pos.y + up, f.pos.z - cos(f.yaw) * ahead), kind, n); },
    shake(f, k) { if (f.flat < 16) feel.emit(k >= 1 ? 'slam' : 'guard'); },
    floor: (x, z, y) => walk.floorAt(x, z, y).y, roof: f => { if (f.l.roof != null) return f.l.roof; const h = walk.ceilingAt(f.l.at[0], f.l.at[2], f.l.at[1] + 1); return h < 1e6 ? h : f.l.at[1] + 5; },
    burst(f, r, damage) { if (hypot(pos.x - f.pos.x, pos.z - f.pos.z) < r + 0.3 && abs(pos.y - f.pos.y) < 1.7) fight.strike({ damage, from: f.pos, parry: false, knock: 1.1, foe: f }); },
    grab(f, at, reach, damage) { if (hypot(pos.x - at.x, pos.z - at.z) < reach && abs(pos.y - at.y) < 1.4) return fight.strike({ damage, from: at, parry: false, knock: 0.1, foe: f, hold: true }) === 'hit'; },
    slide(f, dx, dz) { f.pos.x += dx; f.pos.z += dz; },
    leap(f, id) { begin(f, id); f.enter('strike'); launch(f); },
    pane(name, whole = false) { const g = built.swings[name]; if (g) g.visible = whole; },
    named(f) { hud.banner('', f.name, '', 2.4); },
    lid(f, open) { if (!f.lid) return; f.chest.children.forEach((m, i) => { m.visible = !!i === open; }); },
  };

  // ── Getting about ──────────────────────────────────────────────────────────
  function turn(f, to, rate, dt) { f.yaw += clamp(wrap(to - f.yaw), -rate * dt, rate * dt); }
  function slide(f, dx, dz) { walk.slide(f.mass, dx, dz, 1); }
  // Straight there if one can, otherwise round. False once there turns out to be no way.
  function go(f, to, speed, dt, face = null) {
    if ((f.think -= dt) <= 0) {
      f.think = 0.3 + random() * 0.3;
      if (walk.straight(f.pos, to, f.mass.radius + 0.04)) { f.way = null; f.lost = 0; }
      else if (routes > 0) { routes--; f.way = walk.path(f.pos, to, 420); f.hop = 1; f.lost = f.way ? 0 : f.lost + 1; f.think += 0.45; }
    }
    let goal = to; if (f.way) { while (f.hop < f.way.length - 1 && hypot(f.way[f.hop].x - f.pos.x, f.way[f.hop].z - f.pos.z) < 0.6) f.hop++; goal = f.way[f.hop] ?? to; }
    const a = angle(f.pos, goal); turn(f, face ?? a, f.k.turn, dt); if (f.lost < 1 || f.way) slide(f, -sin(a) * speed * dt, -cos(a) * speed * dt); return f.lost < 4;
  }

  // ── Waking ─────────────────────────────────────────────────────────────────
  function triggered(f, dt) {
    if (game.calm) return false;
    const { l, style } = f; if (player.hp <= 0) return false;
    if (l.with) { const o = all.find(q => q.id === l.with); if (o && (o.awake || o.phase === 'gone' && !spared(o.l) || o.phase === 'fall')) return (f.due += dt) > (l.wait ?? 0); if (!l.box && !l.near) return false; }
    if (l.flagged && !state[l.flagged] || l.unless && state[l.unless]) return false;
    if (style.sense) return style.sense(f, dt, w);
    if (abs(pos.y - (l.level ?? l.at[1])) > (style.storey ?? 2.4)) return false;
    if (l.box) { const [x0, z0, x1, z1] = l.box; if (pos.x < x0 || pos.x > x1 || pos.z < z0 || pos.z > z1) return false; } else if (f.flat > (l.near ?? style.near ?? 5)) return false;
    if ((l.back ?? style.back) && (f.flat < 1.3 || !w.unseen(f))) return false;
    return (f.due += dt) > (l.wait ?? 0);
  }
  function rouse(f, struck = false) {
    if (game.calm) return;
    if (f.awake || f.phase === 'gone') return;
    f.awake = true; f.dormant = false; f.due = 0; f.tick = 0; f.enter('opening');
    if (struck && (f.style.settled || ['kneel', 'lurk', 'soak'].includes(f.l.style))) { f.settled = true; f.drawn = 1; f.enter('reel'); f.span = 0.7; } else f.style.open?.(f, w);
    if (f.k.great) fanfare = f;
  }

  // ── Striking ───────────────────────────────────────────────────────────────
  function choose(f) {
    const { k, flat: far } = f, level = abs(pos.y - f.pos.y) < 1.7, list = [];
    for (const [id, weight] of k.blows) { const b = blows[id]; if (far >= (b.near ?? 0) && far <= b.reach * (b.shot ? 1 : f.size) && (level || b.shot || b.leap) && (!b.shot || w.sees(f))) list.push([id, weight * (id === f.last ? 0.35 : 1)]); }
    if (!list.length) return null; let r = random() * list.reduce((n, q) => n + q[1], 0); for (const [id, weight] of list) if ((r -= weight) <= 0) return id; return list[0][0];
  }
  function begin(f, id) { const b = blows[id]; f.blow = b; f.last = id; f.link = !!b.then && random() < b.then[1] + (f.wrath ? 0.2 : 0); f.struck = false; f.settled = true; f.enter('windup'); if (b.heavy) sound(f, f.k.beast ? 'growl' : 'raise', b.wind); if (b.clip) sound(f, 'growl', b.wind); if (b.shot) sound(f, 'draw'); }
  function launch(f) {
    const b = f.blow; if (b.leap) { f.up = [f.pos.x, f.pos.y, f.pos.z]; const far = min(f.flat, 14), a = angle(f.pos, pos), gap = max(0, far - 0.9); f.down = [f.pos.x - sin(a) * gap, 0, f.pos.z - cos(a) * gap]; f.down[1] = w.floor(f.down[0], f.down[2], max(pos.y, -60) + 1); f.yaw = a; if (f.down[1] < pos.y - 3) f.down = [pos.x, pos.y, pos.z]; }
  }
  // Are you where the blow is going to land?
  function reaches(f, b) {
    const dx = pos.x - f.pos.x, dz = pos.z - f.pos.z, far = hypot(dx, dz); if (abs(pos.y - f.pos.y) > 1.7 || far > b.far * f.size + 0.3) return false;
    if (far > 0.7) { const off = wrap(angle(f.pos, pos) - f.yaw); if (b.wide ? cos(off) < 0 || abs(sin(off)) * far > b.wide + 0.3 : abs(off) > b.arc) return false; }
    return far < 1.4 || w.sees(f);
  }
  function wave(f, { to, speed, damage }) { if (waves.length > 5) return; waves.push({ x: f.pos.x, y: f.pos.y, z: f.pos.z, r: 0.6, end: to * f.size, speed, damage, f, id: 'foe' + waves.length }); w.shake(f, 1.2); w.puff(f, 'stone', 40, 0.1, f.radius); sound(f, 'thud', 1.2); }
  function shoot(f) {
    const a = f.yaw, x = f.pos.x - sin(a) * 0.7, y = f.pos.y + 1.36, z = f.pos.z - cos(a) * 0.7, d = hypot(pos.x - x, pos.y + 1 - y, pos.z - z) || 1, speed = 27;
    if (bolts.length > 11) bolts.shift(); bolts.push({ p: new T.Vector3(x, y, z), v: new T.Vector3((pos.x - x) / d * speed, (pos.y + 1 - y) / d * speed + d * 0.02, (pos.z - z) / d * speed), age: 0, f }); sound(f, 'loose');
  }

  function wound(f, { damage, poise, heavy, sure, at }) {
    const { k } = f; if (f.phase === 'gone' || f.phase === 'fall' || f.under) return { ignored: true };
    if (f.blow?.ward && (f.phase === 'strike' || f.phase === 'windup' && f.age > 0.4) && !sure && abs(w.off(f)) < 1.4) { audio.parry(); fx.spark(at, 'steel', 30); feel.emit('guard'); begin(f, 'answer'); return { ignored: true }; }
    f.hp = max(0, f.hp - damage); f.hurt = 1; if (!f.hp) { fall(f); return { dead: true }; }
    if (!f.awake) { rouse(f, true); return {}; }
    if (f.phase === 'broken') { if (sure) { f.opened = true; f.enter('reel'); f.span = 1.1; } return {}; }
    f.poise += poise * (heavy ? 1.25 : 1); f.strain = 2.2;
    if (['opening', 'fall'].includes(f.phase)) return {};
    if (f.poise >= k.poise) { f.poise = 0; f.enter('reel'); f.span = k.great ? 2.1 : k.steady ? 1.35 : 0.7; if (k.steady) sound(f, 'knee'); }
    else if (!k.steady && !(f.phase === 'strike') && !(f.phase === 'windup' && f.age > f.blow.wind * 0.6)) { f.enter('reel'); f.span = 0.32; }
    if (k.wrath && !f.wrath && f.hp < f.max * k.wrath) { f.wrath = true; f.enter('roar'); sound(f, 'howl'); w.puff(f, 'ember', 60, 1.4); feel.emit('slam'); }
    return {};
  }
  function fall(f) {
    const { k, l } = f; f.enter('fall'); f.awake = false; f.dormant = false; f.engaged = false; sound(f, k.material === 'bone' ? 'crumble' : 'defeat', true); if (fight.target === f) fight.target = null;
    const [lo, hi] = k.plates ?? [1, 1], n = lo + Math.floor(random() * (hi - lo + 1)); state.plates += n; audio.plates(n > 5 ? 3 : 1);
    if (k.gift && random() < k.gift[1]) game.give(k.gift[0], k.gift[2] ?? 1);
    if (k.flag) state[k.flag] = true; if (l.flag) state[l.flag] = true;
    if (l.clears && all.every(q => q.l.clears !== l.clears || q.hp <= 0)) { state[l.clears] = true; game.things.glint(); }
    if (l.find) { const found = city.finds.find(q => q.id === l.find); if (found && !state.taken.includes(found.id)) game.things.take(found); }
    if (k.great) { feel.emit('last'); hud.banner('done', t('討　伐', 'FELLED'), f.name, 4.5); audio.victory(); record(); }
    save();
  }

  // ── What each of them is doing ─────────────────────────────────────────────
  const phases = {
    hidden(f, dt) {
      if (f.answer > 0) { f.answer -= dt; if (f.answer <= 0 && f.l.light && f.flat < 11) { rouse(f); return; } }
      f.style.wait?.(f, dt, w); if (triggered(f, dt)) rouse(f);
    },
    opening(f, dt) {
      const { style } = f; if (style.sheathed && f.age > 0.3) f.drawn = min(1, f.drawn + dt * 2.2);
      if (style.run ? style.run(f, dt, w) : f.age >= (style.time ?? 0.5)) if (f.phase === 'opening') { f.settled = true; f.enter('stalk'); f.cool = 0.1; }
    },
    stalk(f, dt) {
      const { k, flat: far } = f, to = angle(f.pos, pos), [amble, dash] = k.pace, quick = f.wrath ? 1.15 : 1; f.cool -= dt; f.settled = true; f.drawn = min(1, f.drawn + dt * 3);
      if (player.hp <= 0) { f.engaged = false; return; }
      if (sheltered() && !k.great) { f.enter('return'); f.engaged = false; return; }
      const away = hypot(f.pos.x - f.l.at[0], f.pos.z - f.l.at[2]); f.bored = far > 17 || f.lost > 3 || away > (f.l.leash ?? 26) ? f.bored + dt : max(0, f.bored - dt * 2); if (f.bored > 3.4 && !k.great) { f.enter('return'); f.engaged = false; return; }
      if (k.bell && f.cool <= 0 && all.some(q => q.phase === 'hidden' && q.style !== styles.vigil && !q.k.deaf && hypot(q.pos.x - f.pos.x, q.pos.z - f.pos.z) < 26)) { begin(f, 'toll'); return; }
      const mine = f.cool <= 0 && (k.great || k.far || swinging < CROWD) ? choose(f) : null; if (mine) { begin(f, mine); swinging++; return; }
      if (k.far) { // Stand off, and keep the distance.
        turn(f, to, k.turn, dt); if (far < 4.2) slide(f, sin(to) * amble * dt, cos(to) * amble * dt); else if (!w.sees(f) && far < 26 && abs(pos.y - f.pos.y) < 6) go(f, pos, dash, dt); return;
      }
      const keep = k.keep * (f.cool > 0 || swinging >= CROWD ? 1 : 0.6);
      if (far > keep + 0.5 || abs(pos.y - f.pos.y) > 1.5) go(f, pos, (far > 5.5 ? dash : amble * 1.35) * quick, dt, far < 4 ? to : null);
      else {
        turn(f, to, k.turn, dt); if (random() < dt * 0.35) f.side *= -1; const back = far < keep - 0.7 ? 0.8 : 0, s = f.side * amble * 0.8;
        const x0 = f.pos.x, z0 = f.pos.z; slide(f, (cos(to) * s + sin(to) * back * amble) * dt, (-sin(to) * s + cos(to) * back * amble) * dt); if (hypot(f.pos.x - x0, f.pos.z - z0) < amble * dt * 0.3) f.side *= -1;
      }
    },
    windup(f, dt) {
      const b = f.blow, k = f.age / b.wind; if (k < (b.shot ? 0.9 : 0.74)) turn(f, angle(f.pos, pos), f.k.turn * (b.shot ? 2 : 0.85), dt);
      if (b.lane) fx.aim(f.pos, f.yaw, b.step * f.size + 1.6, min(1, k), 'lunge-' + f.id, 1.5);
      if (f.k.low) go(f, pos, 0.4, dt);
      if (k < 1) return;
      f.enter('strike'); launch(f); if (!b.shot && !b.bell && !b.ward) sound(f, 'swing', !!b.heavy, f.size > 1.3); if (b.bell) { sound(f, 'handbell'); f.beat = 0; }
    },
    strike(f, dt) {
      const b = f.blow, k = min(1, f.age / b.cut), was = min(1, max(0, (f.age - dt) / b.cut));
      if (b.leap) { const e = k; f.pos.set(f.up[0] + (f.down[0] - f.up[0]) * e, f.up[1] + (f.down[1] - f.up[1]) * e + sin(e * PI) * b.leap, f.up[2] + (f.down[2] - f.up[2]) * e); }
      else if (b.step) { const d = b.step * f.size * (k - was); slide(f, -sin(f.yaw) * d, -cos(f.yaw) * d); }
      if (b.shot) { if (!f.struck) { f.struck = true; shoot(f); } }
      else if (b.bell) { if (!f.struck) { f.struck = true; for (const q of all) if (q.phase === 'hidden' && !q.k.deaf && q.style !== styles.vigil) { const d = hypot(q.pos.x - f.pos.x, q.pos.z - f.pos.z); if (d < 26 && abs(q.pos.y - f.pos.y) < 9) setTimeout(() => q.phase === 'hidden' && rouse(q), 300 + d * 60); } } }
      else if (b.damage && !f.struck && (!b.leap || k > 0.86) && reaches(f, b)) { const r = fight.strike({ damage: b.damage * (f.wrath ? 1.12 : 1), from: f.pos, parry: b.parry !== false, knock: b.knock ?? (b.heavy ? 1 : 0.6), foe: f, hold: b.hold }); if (r !== 'evaded') f.struck = true; }
      if (f.phase !== 'strike' || k < 1) return;
      if (b.ring) wave(f, b.ring); if (b.under) { f.under = true; f.enter('under'); w.puff(f, 'ash', 70, 0.2); sound(f, 'crumble', true); return; } f.enter('recover');
    },
    recover(f, dt) {
      const b = f.blow; if (f.link && f.age > 0.14 && f.flat < blows[b.then[0]].reach * f.size + 0.8 && player.hp > 0) { begin(f, b.then[0]); return; }
      if (f.age > b.rest * (f.wrath ? 0.78 : 1)) { f.enter('stalk'); f.cool = (0.25 + random() * (f.k.great ? 0.8 : 1.5)) * (f.wrath ? 0.6 : 1); }
      void dt;
    },
    // Under the floor, and then under you.
    under(f, dt) {
      const near = f.age < 1.25; if (near) { const a = angle(f.pos, pos), d = min(f.flat, 7.5 * dt); f.pos.x -= sin(a) * d; f.pos.z -= cos(a) * d; f.pos.y = w.floor(f.pos.x, f.pos.z, pos.y + 1); }
      if ((f.tick = (f.tick ?? 0) - dt) < 0) { f.tick = 0.13; sound(f, 'burrow'); fx.spark(spot.set(f.pos.x, f.pos.y + 0.1, f.pos.z), 'stone', near ? 4 : 12); } if (!near) fx.ring({ x: f.pos.x, y: f.pos.y, z: f.pos.z, r: 2, end: 2.4, power: 0.5 + 0.4 * sin(f.age * 30) }, 'under');
      if (f.age > 1.85) { fx.ring(null, 'under'); f.under = false; f.yaw = angle(f.pos, pos); w.puff(f, 'stone', 60, 0.2); w.burst(f, 2, 34); wave(f, { to: 5, speed: 9, damage: 12 }); f.blow = blows.fell; f.link = false; f.enter('recover'); }
    },
    roar(f, dt) { turn(f, angle(f.pos, pos), 2, dt); if (f.age > 1.1) { f.enter('stalk'); f.cool = 0; } },
    broken(f) { if (f.age > 2.6) { f.enter('stalk'); f.cool = 0.4; } },
    reel(f, dt) { if (f.age < 0.16) slide(f, sin(f.yaw) * dt * 2.2, cos(f.yaw) * dt * 2.2); if (f.age > (f.span ?? 0.5)) { f.enter('stalk'); f.cool = f.k.steady ? 0.3 : 0.15 + random() * 0.4; } },
    fall(f) { f.fade = ease(f.age, 0.45, 1.5); if (!f.burst && f.age > 0.5) { f.burst = true; for (const up of [0.4, 1, 1.5]) fx.shatter(spot.set(f.pos.x, f.pos.y + up * f.tall * 0.5, f.pos.z), f.material === 'stone' || f.material === 'bone' ? f.material : 'ash', f.k.great ? 90 : 26, f.k.great ? 1.6 : 0.8); sound(f, 'shatter'); } if (f.age > 1.55) { f.burst = false; f.enter('gone'); f.body.visible = false; } },
    // Back to where they were, but on their feet this time.
    return(f, dt) {
      const [x, y, z] = f.l.to && f.style.hung ? f.l.to : f.l.at, far = hypot(x - f.pos.x, z - f.pos.z);
      if (!sheltered() && f.flat < 7 && w.sees(f) && f.age > 1 && hypot(pos.x - x, pos.z - z) < (f.l.leash ?? 26)) { f.enter('stalk'); f.bored = 0; return; }
      if (far > 0.7 && f.age < 26) { go(f, { x, y, z }, f.k.pace[0], dt); if (f.lost < 4) return; }
      f.awake = false; f.dormant = true; f.aware = 0; f.hp = f.max; f.poise = 0; f.enter('hidden'); f.style = f.style.hung ? styles.watch : f.style; f.yaw = f.l.yaw ?? f.yaw; f.done = false; f.landed = 0; f.due = 0;
    },
  };

  // ── What it looks like ─────────────────────────────────────────────────────
  function dress(f) {
    const { k, l } = f; f.actor = cast.spawn(k.model ?? l.model ?? faces[Math.round(abs(l.at[0] * 7 + l.at[2] * 13)) % 3], { holds: k.holds, offhand: k.offhand, ash: k.ash ?? 0.9, ember: 0, dust: k.dust, scale: f.size, grip: k.grip, onReady: a => { f.held = a.held; } });
    f.body.add(f.actor.root);
    if (f.style.mound) { f.mound = new T.Mesh(drift(f.stride), heaped); scene.add(f.mound); f.mound.receiveShadow = true; }
    if (f.style.chest) { f.chest = new T.Group(); scene.add(f.chest); Promise.all(['chest', 'chest_open'].map(name => fetchModel(name))).then(list => { for (const { parts } of list) { const g = new T.Group(); for (const p of parts) { const m = new T.Mesh(p.geometry, p.material); m.applyMatrix4(p.matrix); m.castShadow = m.receiveShadow = true; g.add(m); } f.chest.add(g); } f.lid = true; w.lid(f, f.phase !== 'hidden'); }).catch(() => {}); }
  }
  // Something lies under here. It looks like every other drift, a little too long and a little too even.
  const heaped = inCity(new T.MeshStandardMaterial({ roughness: 1 }), { key: ':mound', body(shader) { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = vec3(0.40, 0.42, 0.47) * (0.8 + 0.3 * cityNoise(vCity.xz * 5.1) + 0.14 * (cityNoise(vCity.xz * 43.0) - 0.5));'); } });
  function drift(seed) {
    const rings = 7, around = 22, pos = [], index = [], g = new T.BufferGeometry(), lump = (x, z) => 0.5 * sin(x * 5.1 + seed) * cos(z * 3.7 + seed * 1.7) + 0.32 * sin(x * 9.3 - z * 7.1 + seed * 2.3) + 0.18 * sin(z * 15.1 + x * 4 + seed);
    for (let r = 0; r <= rings; r++) for (let k = 0; k <= around; k++) { const a = k / around * PI * 2, d = r / rings, wide = 1 + 0.16 * sin(a * 2 + seed) + 0.1 * sin(a * 5 + seed * 1.3), x = sin(a) * d * 0.72 * wide, z = cos(a) * d * 1.12 * wide, h = 0.3 * (cos(d * PI) * 0.5 + 0.5) * (1 + 0.5 * lump(x, z)); pos.push(x, h - 0.03 * d ** 3 - 0.012, z); }
    for (let r = 0; r < rings; r++) for (let k = 0; k < around; k++) { const i = r * (around + 1) + k, w = around + 1; index.push(i, i + w, i + w + 1, i, i + w + 1, i + 1); }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
  }
  const beasts = { hidden: 'idle', opening: 'growl', stalk: 'walk', return: 'walk', recover: 'idle', reel: 'hit', broken: 'hit', fall: 'death', roar: 'growl' };
  function pose(f, dt) {
    const { actor: a, k, phase, blow: b, style } = f; if (!a?.ready) return;
    const ember = phase === 'windup' ? ease(f.age, 0, b.wind) : phase === 'strike' ? 1 : f.answer > 0 ? min(1, f.answer) : phase === 'hidden' ? (style.breath ?? 0) * (0.7 + 0.3 * sin(time * 1.6 + f.stride)) : f.wrath ? 0.42 : k.ember ? k.ember * 0.5 : 0.08;
    f.glow = damp(f.glow, ember, 9, dt); a.wear({ ember: f.glow, hurt: f.hurt * 0.8, gone: f.fade }); f.hurt = max(0, f.hurt - dt * 4);
    const speed = f.went, m = speed < 0.2 ? 0 : min(1, 0.32 + speed * 0.19); f.stride += speed * dt * (speed > 2.4 ? 2.7 : 4.1);
    if (f.held) f.held.rotation.x = SHEATHED + ((k.grip ?? 2.18) - SHEATHED) * ease(f.drawn, 0, 1);
    if (k.beast) {
      const clip = phase === 'windup' ? b.clip[0] : phase === 'strike' ? b.clip[1] : phase === 'stalk' || phase === 'return' ? speed > 3 ? 'run' : speed > 0.3 ? 'walk' : 'growl' : beasts[phase] ?? 'idle';
      a.play(clip, { once: ['strike', 'reel', 'fall'].includes(phase) && f.age < dt * 1.5, speed: clip === 'run' ? 1.25 : clip === 'leap' ? 1.5 : 1, fade: phase === 'strike' ? 0.06 : 0.16 }); a.step(dt); return;
    }
    if (k.thing) { // Eight legs and a lid.
      f.crawl = (f.crawl ?? 0) + dt * (0.3 + speed * 0.9); a.crawl(phase === 'hidden' ? 0 : f.crawl); const up = phase === 'hidden' ? 0.05 : max(0.05, f.rise || 1), lean = phase === 'windup' ? -0.42 * ease(f.age, 0, b.wind) : phase === 'strike' ? 0.5 : phase === 'fall' ? 0.6 : 0;
      a.root.scale.setScalar(up); a.root.rotation.x = damp(a.root.rotation.x, -lean, 14, dt); a.root.position.y = phase === 'reel' ? sin(f.age * 40) * 0.03 : 0; if (f.chest) { f.chest.visible = f.body.visible; f.chest.position.set(f.pos.x, f.pos.y + (phase === 'hidden' ? 0 : 0.62 * up * f.size * (1 - f.fade)), f.pos.z); f.chest.rotation.set(-lean * 0.7, f.yaw + PI, 0, 'YXZ'); f.chest.scale.setScalar(max(0.01, 1 - f.fade)); } return;
    }
    let look = null, rate = 8; const [idle, idleRate] = style.look?.(f, w) ?? [style.pose ?? null, 7], ready = k.holds && !['bell', 'crossbow', 'dagger'].includes(k.holds) ? 'ready' : null;
    if (phase === 'hidden' || phase === 'opening') { look = idle; rate = idleRate; }
    else if (phase === 'windup') { look = b.look[0]; rate = 4.4 / b.wind; } else if (phase === 'strike') { look = b.look[1]; rate = b.leap ? 9 : 30; if (b.bell) look = b.look[f.age * 5 & 1]; }
    else if (phase === 'recover') { look = f.age < b.rest * 0.42 ? b.look[1] : ready; rate = 6; } else if (phase === 'broken') { look = 'stun'; rate = 13; } else if (phase === 'reel') { look = f.span > 1 ? 'stun' : 'reel'; rate = 18; } else if (phase === 'fall') { look = 'dead'; rate = 7; } else if (phase === 'roar') { look = 'open'; rate = 7; }
    else look = k.low ? 'crawl' : phase === 'return' ? null : k.far && k.holds === 'crossbow' ? 'aim' : ready;
    if (k.low && !['fall', 'reel'].includes(phase)) look = sin(f.stride * 2.4) > 0 || phase === 'windup' ? 'drag' : 'crawl';
    const head = f.awake ? clamp(w.off(f), -1, 1) * 0.6 : style.turn?.(f, w) ?? 0;
    if (f.phase === 'hidden' && f.still && f.loose) return; // Not so much as a breath.
    a.show(look, { dt, rate, speed: m, stride: f.stride, time: time + f.side, alert: f.awake, turn: head, nod: 0 });
  }

  function step(f, dt) {
    if (f.phase === 'gone') return;
    const { style } = f; f.flat = hypot(pos.x - f.pos.x, pos.z - f.pos.z); const near = f.flat < (f.k.far ? 62 : FAR) && abs(pos.y - f.pos.y) < (f.k.far ? 34 : 17);
    if (!near && !f.awake) { f.body.visible = false; if (f.mound) f.mound.visible = false; if (f.chest) f.chest.visible = false; return; }
    if (!f.actor) dress(f); f.actor.shade(f.flat < 30); f.age += dt; f.body.visible = !!f.actor.ready && !f.under && !(style.mound && f.phase === 'hidden') && !(style.mound && f.phase === 'opening' && f.step < 2);
    const x = f.pos.x, z = f.pos.z; phases[f.phase](f, dt); if (f.phase === 'gone') { if (f.chest) f.chest.visible = false; return; }
    if (f.mound) { const on = f.phase === 'hidden' || f.phase === 'opening' && f.step < 2; f.mound.visible = on; if (on) { const shiver = f.phase === 'opening' && f.step === 1 ? sin(f.age * 60) * 0.03 : 0; f.mound.position.set(f.pos.x + shiver, f.pos.y + 1.2, f.pos.z); f.mound.rotation.y = f.yaw; } }
    if (f.awake) {
      f.strain -= dt; if (f.strain <= 0) f.poise = max(0, f.poise - dt * 24);
      for (const q of all) if (q !== f && q.awake && !q.k.low && q.phase !== 'fall') { const dx = f.pos.x - q.pos.x, dz = f.pos.z - q.pos.z, d = hypot(dx, dz), gap = f.radius + q.radius + 0.12; if (d < gap && d > 1e-3 && abs(f.pos.y - q.pos.y) < 1.5) slide(f, dx / d * (gap - d) * 0.5, dz / d * (gap - d) * 0.5); }
      const flying = f.phase === 'strike' && f.blow.leap || f.phase === 'opening' && style.hung || f.under;
      if (!flying) { const fell = walk.settle(f.mass, dt); if (fell > 7 || f.pos.y < -62) { f.hp = 0; fall(f); } }
      f.engaged = !['return', 'fall', 'gone'].includes(f.phase) && f.flat < 22;
    } else if (style.settled) walk.settle(f.mass, dt);
    f.went = damp(f.went, hypot(f.pos.x - x, f.pos.z - z) / max(dt, 1e-4), 12, dt);
    if (f.k.steady && f.went > 0.6 && Math.floor(f.stride / PI) !== f.foot) { f.foot = Math.floor(f.stride / PI); sound(f, f.material === 'stone' ? 'thud' : 'plate', f.size > 1 ? 0.6 : 0.25); }
    pose(f, dt);
  }

  // ── Bolts and rings ────────────────────────────────────────────────────────
  const shafts = new T.InstancedMesh(new T.CylinderGeometry(0.018, 0.012, 0.6, 5).rotateX(PI / 2), armMaterial(), 12); shafts.geometry.setAttribute('aMetal', new T.BufferAttribute(new Float32Array(shafts.geometry.attributes.position.count).fill(1), 1)); shafts.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(shafts.geometry.attributes.position.count * 3).fill(0.6), 3)); shafts.count = 0; shafts.frustumCulled = false; scene.add(shafts);
  const o = new T.Object3D();
  function fly(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i], { p, v } = b; b.age += dt; v.y -= 2.4 * dt; const nx = p.x + v.x * dt, ny = p.y + v.y * dt, nz = p.z + v.z * dt, k = walk.ray(p.x, p.y, p.z, nx, ny, nz);
      const to = clamp(((pos.x - p.x) * v.x + (pos.z - p.z) * v.z) / (v.x * v.x + v.z * v.z || 1), 0, dt), off = hypot(p.x + v.x * to - pos.x, p.z + v.z * to - pos.z), h = p.y + v.y * to - pos.y; let gone = b.age > 3;
      if (!b.hit && off < 0.42 && h > 0.1 && h < 1.8) { const r = fight.strike({ damage: 24, from: { x: p.x - v.x, y: p.y, z: p.z - v.z }, knock: 0.5, foe: null }); if (r === 'hit' || r === 'over') gone = true; else if (r === 'parried') { v.multiplyScalar(-0.5); v.y = 5; b.hit = true; } }
      if (k < 1) { fx.spark(spot.set(p.x + (nx - p.x) * k, p.y + (ny - p.y) * k, p.z + (nz - p.z) * k), 'steel', 8); audio.at(p, 'plate'); gone = true; }
      p.set(nx, ny, nz); if (random() < 0.6) fx.spark(p, 'ember', 1); if (gone) bolts.splice(i, 1);
    }
    shafts.count = bolts.length; bolts.forEach((b, i) => { o.position.copy(b.p); o.lookAt(b.p.x + b.v.x, b.p.y + b.v.y, b.p.z + b.v.z); o.updateMatrix(); shafts.setMatrixAt(i, o.matrix); }); shafts.instanceMatrix.needsUpdate = true;
  }
  function spread(dt) {
    for (let i = waves.length - 1; i >= 0; i--) {
      const q = waves[i]; q.r += q.speed * dt; const d = hypot(pos.x - q.x, pos.z - q.z);
      // A wave can still be crossing the hall when the last name is called.
      if (q.f.boss && (state.f068_waiting || peace)) q.hit = true;
      if (!q.hit && abs(d - q.r) < 0.42 && abs(pos.y - q.y) < 0.9) { const r = fight.strike({ damage: q.damage, from: q, parry: false, knock: 0.9, foe: q.f }); if (r === 'hit') q.hit = true; }
      fx.ring(q.r >= q.end ? null : q, q.id); if (q.r >= q.end) waves.splice(i, 1);
    }
  }

  const all = city.foes.map(make), wall = mech.doors.get('falseWall');
  const find = id => all.find(f => f.id === id);
  const great = () => game.boss?.awake ? game.boss : all.find(f => f.k.great && f.awake && f.hp > 0 && f.phase !== 'return') ?? null;
  // The heavier bodies come in while you are still at the settlement.
  const ready = Promise.resolve(); setTimeout(() => cast.want(['knight', 'skeleton', 'wolf', 'golem', 'spider', 'axe']), 6000);

  return {
    ready, all, find, rouse, great, phases, wave,
    update(dt) {
      time += dt; routes = 1; if (!peace && state.f068_mourner_defeated) { peace = true; for (const f of all) home(f); }
      swinging = all.reduce((n, f) => n + (!f.k.far && (f.phase === 'windup' || f.phase === 'strike')), 0);
      if (!peace) for (const f of all) step(f, dt); fly(dt); spread(dt); game.boss?.update?.(dt);
      const now = great(); if (now !== fanfare?.now) { if (now && !now.boss) audio.music('duel', 0.8); else if (!now && fanfare?.now && !fanfare.now.boss) audio.music(null, 3); fanfare = { now }; }
    },
    reset() { for (const f of all) home(f); waves.length = bolts.length = 0; game.boss?.reset?.(); fanfare = null; },
    near() {
      const f = all.find(q => q.style === styles.fire && q.phase === 'hidden' && q.flat < 2.4 && abs(q.pos.y - pos.y) < 1.4);
      if (game.boss?.waiting) return game.boss.near();
      return f ? [{ id: 'fire:false', distance: f.flat, range: 2.6, prompt: t('在火旁歇一會', 'Rest by the fire'), use: () => rouse(f) }] : [];
    },
    // Dol is the stroke of a bell. Varren is the answer. They cannot help it.
    call(p) {
      game.boss?.hear?.(p);
      for (const f of all) if (f.phase === 'hidden' && f.flat < 18 && abs(f.pos.y - p.y) < 7) {
        if (f.k.deaf) { f.hush = 7; continue; }
        setTimeout(() => { if (f.phase !== 'hidden') return; f.answer = 2.6; audio.at(f.pos, 'reply'); fx.spark({ x: f.pos.x, y: f.pos.y + (f.style.mound ? 1.4 : 1), z: f.pos.z }, 'ember', 14); fx.sift({ x: f.pos.x, y: f.pos.y + 1.4, z: f.pos.z }, 10); }, 350 + f.flat * 45);
      }
      if (wall && !wall.goal && hypot(p.x - wall.at[0], p.z - wall.at[2]) < 13 && abs(p.y - wall.at[1]) < 3) setTimeout(() => { audio.at({ x: wall.at[0], y: wall.at[1], z: wall.at[2] }, 'hollow', 1.6); hud.say(t('牆後面也響了一聲。', 'Something behind the wall answered.'), 3); }, 700);
    },
    cut() { if (wall && !wall.goal && hypot(pos.x - wall.at[0], pos.z - wall.at[2]) < 2.6 && abs(pos.y - wall.at[1]) < 2) mech.open('falseWall'); },
    toll() { for (const f of all) if (f.awake && f.k.steady && f.flat < 40) { f.enter('reel'); f.span = 1.2; } game.boss?.toll?.(); },
    rung() { for (const f of all) if (f.phase === 'gone' && f.l.needs && !spared(f.l) && f.hp === f.max) home(f); },
    spring(find) { const f = all.find(q => q.l.find === find.id && q.phase === 'hidden'); if (f) rouse(f); return !!f; },
    light: () => game.boss?.glow?.() ?? null,
  };
}
