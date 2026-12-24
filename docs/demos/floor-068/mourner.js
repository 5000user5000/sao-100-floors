// The Last Mourner: what he asks of whoever comes through the ash, and how he may be answered · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { arena } from './level/nave.js';
import { createShroud, WORN, wick } from './shroud.js';
import { answers } from './progress.js';
import { t } from './words.js';

const { sin, cos, atan2, hypot, abs, min, max, floor, PI } = Math, { smoothstep, clamp, damp, lerp } = T.MathUtils;
const wrap = a => atan2(sin(a), cos(a)), angle = (a, b) => atan2(a.x - b.x, a.z - b.z);
const BARS = 7, HOME = [0, 0, -174.6], ROWS = 4, FILE = 16, APART = 1.62;

// The same terms as every other blow on this floor: `wind` warns, `cut` hurts, `rest` is yours.
const swings = {
  reap: { look: ['drawR', 'sweepL'], lean: [2.2, 2.35], wind: 0.98, cut: 0.3, rest: 0.95, damage: 29, far: 4.9, arc: 1.75, step: 1.3, knock: 1.4, then: 'back' },
  back: { look: ['drawIn', 'sweepL'], lean: [2.1, 2.4], wind: 0.64, cut: 0.28, rest: 1.1, damage: 27, far: 4.9, arc: 1.8, step: 1.5, knock: 1.2 },
  fell: { look: ['raise', 'chop'], lean: [2.7, 2.15], wind: 1.14, cut: 0.2, rest: 1.25, damage: 38, far: 5.6, wide: 1.25, step: 0.9, knock: 2, parry: false, ring: { to: 6, speed: 8.6, damage: 16 } },
  butt: { look: ['drawIn', 'stab'], lean: [0.6, 0.2], wind: 0.66, cut: 0.18, rest: 0.8, damage: 23, far: 4.6, wide: 0.75, step: 1.7, knock: 1, then: 'reap' },
  wheel: { look: ['drawR', 'sweepL'], lean: [2.2, 2.3], wind: 0.78, cut: 0.46, rest: 1.1, damage: 25, far: 4.6, arc: 9, step: 0, knock: 1.6, spin: PI * 2 },
};

export function createMourner(game, { makeShroud = createShroud, random = Math.random } = {}) {
  const { scene, cast, fight, audio, fx, feel, pos, state, hud, player, stage, eye, save, record, mech, walk } = game;
  const body = new T.Group(), aim = new T.Vector3(), tone = new T.Color(1, 0.68, 0.38); body.visible = false; scene.add(body);
  let shroud = null, march = null, time = 0, look = 'recite', rate = 5, lean = 1.57, stage3 = 1, blow = null, struck = false, links = 0, poise = 0, cool = 0, last = '', run = 0, went = 0, stride = 0, dark = 0, bright = 0, dimmed = 1, called = 0;
  let sinceRoll = 99, sinceCall = 99, sinceGone = 99, behindFor = 0, taken = 0, due = null, hour = 0, plateAt = 0, spoke = 0, told = 0, flinch = 0, leaving = null, beat = 0, pale = 0, hurtAt = 0, tolled = 0;
  const candles = []; // the flames of the hall that go out with him

  const foe = {
    id: 'mourner', boss: true, name: t('最後的送葬者', 'The Last Mourner'), level: 75, bars: BARS, max: 980, hp: 980, body, pos: body.position, radius: 0.95, tall: 3.2, size: 1, material: 'bronze', solid: true, back: false, flat: 99,
    awake: false, dormant: false, engaged: false, opened: false, phase: 'vigil', age: 0, broken: 0, hurt: 0,
    get yaw() { return body.rotation.y; }, set yaw(v) { body.rotation.y = v; },
    get waiting() { return foe.phase === 'final'; },
    there: () => body.visible && !(shroud?.away),
    cue: () => foe.broken > 0 && !foe.opened ? t('重創', 'Riposte') : '',
    spheres: () => { const low = foe.broken > 0 || foe.phase === 'final' || foe.phase === 'bow', s = sin(foe.yaw), c = cos(foe.yaw), k = low ? 0.55 : 0; return [{ x: foe.pos.x - s * k, y: low ? 1.2 : 1.6, z: foe.pos.z - c * k, r: 0.78 }, { x: foe.pos.x - s * k * 1.6, y: low ? 1.7 : 2.4, z: foe.pos.z - c * k * 1.6, r: 0.6 }]; },
    parried() {
      poise += 52; shroud.shed(16, spotOn(1.2));
      if (foe.phase === 'dash') collapse(3.8);
      else if (poise >= 100) collapse();
      else enter('sway');
    },
    wake, reset, update, act, wound, hear, near, depart, toll, begin, get stage() { return stage3; }, get march() { return march; }, get shroud() { return shroud; }, glow: () => body.visible && shroud?.ready && !shroud.away && shroud.dim < 0.9 ? { x: shroud.light.x, y: shroud.light.y - 0.1, z: shroud.light.z, power: (state.f068_mourner_defeated ? 0 : 17) * (1 - shroud.dim) * (0.94 + 0.06 * sin(time * 13)), color: tone } : null,
  };
  const enter = phase => {
    if (foe.phase === 'bow' || foe.phase === 'stepout') fx.aim(foe.pos, foe.yaw, 1, 0, 'mourner');
    foe.phase = phase; foe.age = 0;
  };
  const spotOn = (ahead, up = 1.5) => aim.set(foe.pos.x - sin(foe.yaw) * ahead, foe.pos.y + up, foe.pos.z - cos(foe.yaw) * ahead);
  const face = (to, rate_, dt) => { foe.yaw += clamp(wrap(angle(foe.pos, to) - foe.yaw), -rate_ * dt, rate_ * dt); };
  const say = (zh, english, seconds = 3) => hud.say(t(zh, english), seconds), voice = (k = 1, n = 3) => audio.at(foe.pos, 'chant', k, n);
  const pose = (name, speed = 6, angleOf = 1.57) => { look = name; rate = speed; lean = angleOf; };
  // Too broad for the aisles. The columns are yours to stand behind.
  function glide(dx, dz) {
    const x = clamp(foe.pos.x + dx, -11.4, 11.4), z = clamp(foe.pos.z + dz, arena.z - arena.hz + 3, arena.z + arena.hz - 1.6), wall = abs(x - foe.pos.x - dx) + abs(z - foe.pos.z - dz) > 1e-4;
    foe.pos.x = x; foe.pos.z = z; return wall;
  }
  const forward = d => glide(-sin(foe.yaw) * d, -cos(foe.yaw) * d);
  const slam = (k = 1) => feel.emit(k >= 1 ? 'slam' : 'guard');

  // ── Coming into being ──────────────────────────────────────────────────────
  function make() {
    if (shroud) return; shroud = makeShroud(game, body); foe.actor = shroud.actor; march = createMarch();
    game.spots?.forEach((s, i) => { if (abs(s.x) < 22 && s.z < -136.6 && s.z > -187 && s.y < 8) candles.push([i, s.size]); });
    reset();
  }
  function reset() {
    const waiting = !!state.f068_waiting; if (foe.awake) audio.music(null, 1.5);
    Object.assign(foe, { hp: waiting ? 1 : foe.max, awake: false, engaged: false, dormant: waiting, opened: false, broken: 0, hurt: 0 });
    foe.pos.fromArray(waiting ? [0, 0, -166] : HOME); foe.yaw = waiting ? PI : 0; stage3 = 1; poise = links = cool = dark = bright = taken = told = flinch = spoke = 0; sinceRoll = sinceCall = sinceGone = 99; due = leaving = null; hour = 24; last = ''; march?.end(true);
    enter(waiting ? 'final' : 'vigil'); pose(waiting ? 'plead' : 'recite', 99, 1.5); stage.lamps(1); relight(1);
    if (shroud) { shroud.sweep(); shroud.away = false; shroud.dim = 0; shroud.gone = 0; shroud.lit = waiting ? 1 : BARS; shroud.hang(); if (waiting) shroud.shed(floor(WORN * 0.8), null, 1.2); }
  }
  function wake() {
    if (game.calm) return;
    if (foe.awake || foe.waiting || state.f068_mourner_defeated || !shroud) return;
    foe.awake = foe.engaged = true; foe.dormant = false; enter('rise'); if (game.scenes.met && !eye.film) foe.age = 1.5; audio.music('mourner-1', 1);
  }
  // Light goes out of the whole hall at his word, and comes back when he loses hold of it.
  function relight(k) { if (abs(k - dimmed) < 0.02 && k !== 0 && k !== 1 || k === dimmed) return; dimmed = k; for (const [i, size] of candles) game.blaze.size(i, size * k); }

  // ── Being hurt ─────────────────────────────────────────────────────────────
  function wound({ damage, poise: weight, sure, heavy, at }) {
    if (foe.phase === 'final') return strikeKneeling();
    if (!foe.awake || ['rise', 'change', 'snuff', 'leaving'].includes(foe.phase)) return { ignored: true };
    const open = ['stall', 'reach', 'broken', 'roll', 'call', 'listen'].includes(foe.phase), bare = 1 - shroud.worn / WORN;
    // Every name he wears takes a little of the blow for him.
    damage *= (sure ? 1 : open ? 1.12 : 0.9) * (0.82 + 0.4 * bare); foe.hurt = 1; hurtAt = time; if (sure) foe.opened = true; foe.hp = max(1, foe.hp - damage); taken += damage;
    shroud.shed(Math.round(damage / foe.max * WORN * 1.1 + (heavy ? 6 : 1)), at); shroud.lit = max(1, Math.ceil(foe.hp / foe.max * BARS - 1e-6));
    if (foe.broken <= 0) poise += weight * (open ? 1.3 : 1);
    if (foe.hp <= 1) { finale(); return {}; }
    const next = foe.hp <= foe.max * 2 / 7 ? 3 : foe.hp <= foe.max * 4 / 7 ? 2 : 1;
    if (next > stage3) { stage3 = next; foe.broken = 0; march.end(); enter('change'); poise = 0; beat = 0; } else if (poise >= 100) collapse();
    return {};
  }
  function collapse(seconds = 3.4) {
    poise = 0; foe.broken = seconds; foe.opened = false; blow = null; march.end(); enter('broken'); audio.thud(1.2); audio.at(foe.pos, 'toll', 1.2); slam(); shroud.shed(40, null, 3); fx.spark(spotOn(0.4, 0.3), 'stone', 40);
    if (stage3 === 3) { bright = 11; dark = 0; }
  }
  // The great clock does what it was built for. He has not heard the hour struck for a very long time.
  function toll() {
    if (!foe.awake || ['rise', 'change', 'leaving'].includes(foe.phase)) return;
    if (!tolled++) say('他停下來，聽。', 'He stops, and listens.', 3.4);
    if (shroud.away) appear(); collapse(2.6); bright = 14; dark = 0;
  }
  // Somebody rings a small bell, and what is hiding cannot help itself.
  function hear(p) {
    if (!foe.awake) return;
    // The one bell he would know anywhere, just when he is listening for it.
    if (foe.phase === 'listen' && hypot(foe.pos.x - p.x, foe.pos.z - p.z) < 30) { shroud.dim = 0; audio.at(foe.pos, 'reply', 1.6); say('「……伊芙？」', '“…Ive?”', 2.6); face(p, 99, 1); collapse(4.4); return; }
    if (foe.phase !== 'gone' || foe.age < 0.35 || hypot(foe.pos.x - p.x, foe.pos.z - p.z) > 24) return;
    appear(); enter('sway'); foe.age = -0.7; poise = min(94, poise + 26); audio.at(foe.pos, 'reply', 1.6); fx.shatter(spotOn(0), 'ember', 50); shroud.dim = 0.2;
  }

  // ── What he does ───────────────────────────────────────────────────────────
  function begin(id, followUp = false) {
    last = id; struck = false; taken = 0; const s = swings[id];
    if (s) {
      // Even a chained return stroke gets a full warning in the dark.
      blow = { ...s, wind: max(0.64, s.wind * (stage3 === 3 ? 0.92 : 1)) };
      links = !followUp && s.then && random() < [0.28, 0.6, 0.72][stage3 - 1] ? 1 : 0;
      enter('windup'); pose(s.look[0], 4.6 / blow.wind, s.lean[0]);
      audio.at(foe.pos, 'breath', blow.wind); audio.at(foe.pos, 'raise'); return;
    }
    blow = null; enter(id);
    if (id === 'bow') audio.hush(1.6);
    if (id === 'back_') sinceRoll = 0;
    if (id === 'call') { sinceCall = 0; voice(1.4, 2); say('「歸隊。」', '“Fall in.”', 2.4); }
    if (id === 'embrace') { audio.at(foe.pos, 'creak', 0.9); }
    if (id === 'snuff') { audio.hush(1.4); say('「誰點的燈？天還沒亮。」', '“Who lit these lamps? It is not morning.”', 3); }
    if (id === 'gone') vanish();
    if (id === 'listen') { audio.hush(2.4); voice(1.1, 1); say('「四一七。」', '“Four hundred and seventeen.”', 1.4); }
  }
  function pick(far, off) {
    if (stage3 === 3 && !dark && bright <= 0) return 'snuff';
    if (due && far > 2) { const d = due; due = null; return d; }
    const list = []; if (abs(off) > 1.6) { if (far < 4.4) list.push(['wheel', 8]); else return null; }
    else {
      if (far < 5.2) list.push(['reap', 3.4], ['fell', 2.3], ['butt', far > 2.6 ? 2 : 1]);
      if (far < 3 && stage3 > 1) list.push(['embrace', 1.9]);
      list.push(['bow', far > 4.6 ? 3.2 : 0.8]); if (far > 5 && far < 17) list.push(['toll', stage3 > 1 ? 2 : 1.4]);
    }
    if (stage3 > 1 && sinceCall > 15 && shroud.fallen > 150) list.push(['call', 4]);
    if (stage3 > 1 && sinceRoll > 34) list.push(['back_', stage3 === 2 ? 5 : 2.2]);
    if (stage3 === 3 && dark && sinceGone > 6) list.push(['gone', 6]);
    let r = 0; const pool = list.filter(([n]) => n !== last || list.length === 1); for (const [, w] of pool) r += w; r *= random(); for (const [n, w] of pool) if ((r -= w) <= 0) return n; return pool.at(-1)?.[0] ?? null;
  }
  // Are you where the staff is going to be?
  function reaches(b) {
    const dx = pos.x - foe.pos.x, dz = pos.z - foe.pos.z, far = hypot(dx, dz), off = wrap(angle(foe.pos, pos) - foe.yaw); if (far > b.far || abs(pos.y - foe.pos.y) > 1.7) return false;
    return b.wide ? cos(off) > 0 && abs(sin(off)) * far < b.wide + 0.3 : abs(off) < b.arc || far < 0.9;
  }
  function vanish() {
    sinceGone = 0; fx.shatter(spotOn(0, 1.3), 'ash', 120, 1.6); fx.shatter(spotOn(0, 2.4), 'ash', 60, 1.2); audio.at(foe.pos, 'crumble', true); audio.snuff(); shroud.away = true; shroud.dim = 1; if (fight.target === foe) fight.target = null; beat = 0.5;
    // Somewhere you are not looking.
    const a = eye.yaw + PI + (random() - 0.5) * 1.7, d = 8.2 + random() * 2; foe.to = [clamp(pos.x - sin(a) * d, -11, 11), clamp(pos.z - cos(a) * d, arena.z - 17, arena.z + 18.5)]; foe.span = 1.5 + random() * 1.1;
  }
  function appear() { shroud.away = false; shroud.hang(); }

  const phases = {
    // Before anybody came: reading the list to an empty hall, with his back to the door.
    vigil(dt) { pose('recite', 3, 1.57); if ((spoke -= dt) < 0 && foe.flat < 46) { spoke = 7 + random() * 3; voice(0.5); } },
    rise(dt) {
      const quick = foe.age; if (quick < 0.6) pose('recite', 4); else if (quick < 2.2) { pose('recite', 5); foe.yaw += clamp(wrap(angle(foe.pos, pos) - foe.yaw), -2.4 * dt, 2.4 * dt); }
      else if (quick < 3) pose('tollUp', 6, 3.1); else { pose('tollDown', 20, 1.5); if (quick - dt < 3.02) { audio.toll(1.5); slam(); game.foes.wave(foe, { to: 9, speed: 10, damage: 0 }); fx.spark(spotOn(0.9, 0.1), 'stone', 40); shroud.shed(10, null, 1.6); } }
      if (quick > 3.9) { enter('stalk'); cool = 0.5; }
    },
    stalk(dt) {
      const far = foe.flat, off = wrap(angle(foe.pos, pos) - foe.yaw); cool -= dt; pose(far > 6.5 ? 'recite' : 'ready', 5, far > 6.5 ? 1.57 : 2); face(pos, stage3 === 3 ? 2.6 : 2.1, dt);
      if (player.hp <= 0) return; if (far > 3.7) forward(min(far - 3.5, (far > 8 ? 2.9 : stage3 === 3 ? 2.4 : 1.9) * dt)); behindFor = abs(off) > 1.6 && far < 4 ? behindFor + dt : 0;
      if (cool <= 0 && (abs(off) < 0.8 || behindFor > 0.5)) { const id = pick(far, off); if (id) { behindFor = 0; begin(id); } else cool = 0.2; }
    },
    windup(dt) {
      const b = blow, k = foe.age / b.wind; pose(b.look[0], 4.6 / b.wind, b.lean[0]); if (k < 0.7 && !b.spin) face(pos, 2.5, dt);
      if (k > 0.35 && foe.flat > b.far - 1.4) forward(1.6 * dt); if (k >= 1) { enter('swing'); audio.at(foe.pos, 'swing', true, true); }
    },
    swing(dt) {
      const b = blow, k = min(1, foe.age / b.cut); pose(b.look[1], 26, b.lean[1]); if (b.step) forward(b.step * dt / b.cut); if (b.spin) foe.yaw += b.spin * dt / b.cut;
      if (!struck && k > 0.15 && reaches(b)) { const r = fight.strike({ damage: b.damage * (stage3 === 3 ? 1.08 : 1), from: foe.pos, parry: b.parry !== false, knock: b.knock, foe }); if (r !== 'evaded') struck = true; if (r === 'parried') return; }
      if (k < 1) return;
      if (b.ring) { const p = spotOn(3.7, 0.12); game.foes.wave({ ...foe, pos: p.clone(), yaw: foe.yaw, size: 1, radius: 1, flat: foe.flat }, b.ring); audio.toll(1.3); fx.spark(p, 'stone', 60); shroud.shed(8, p, 2); slam(); }
      else fx.spark(spotOn(2.6, 0.2), 'stone', 8); enter('recover');
    },
    recover(dt) {
      const b = blow; pose(foe.age < b.rest * 0.45 ? b.look[1] : 'ready', 5, 2.1); if (links > 0 && b.then && foe.age > 0.16 && foe.flat < 6.4) { begin(b.then, true); return; }
      if (foe.age > b.rest * (stage3 === 3 ? 0.85 : 1)) { enter('stalk'); cool = 0.35 + random() * (stage3 === 1 ? 1 : 0.6); } void dt;
    },
    // He bows to you, as he does to all of them. Then he walks the road, and you are standing on it.
    bow(dt) {
      const wind = 1.55 * (stage3 === 3 ? 0.9 : 1), k = foe.age / wind; pose('bow', 5, 0.95); if (k < 0.72) face(pos, 2.8, dt); fx.aim(foe.pos, foe.yaw, 15, min(1, k), 'mourner', 2.3);
      if (k >= 1) { enter('charge'); run = 0; struck = false; audio.charge(); }
    },
    charge(dt) {
      pose('march', 12, 2.9); const d = 13.5 * dt; run += d; const wall = forward(d), far = hypot(pos.x - foe.pos.x, pos.z - foe.pos.z);
      if (!struck && far < 1.85 && abs(wrap(angle(foe.pos, pos) - foe.yaw)) < 1.8) { const r = fight.strike({ damage: 38, from: foe.pos, parry: false, knock: 2.6, foe }); if (r === 'hit') struck = true; }
      if (random() < 0.5) fx.spark(spotOn(-0.6, 0.15), 'ash', 3);
      if (wall || run > 16) { enter('stall'); foe.span = wall ? 2 : 1.25; if (wall) { audio.thud(1.2); audio.at(foe.pos, 'toll', 1); slam(); shroud.shed(36, spotOn(1), 3.4); fx.spark(spotOn(0.8, 1.6), 'bronze', 40); poise = min(95, poise + 24); } else audio.at(foe.pos, 'plates', 3); }
    },
    stall() { pose(foe.age < 0.5 ? 'march' : 'tollDown', 5, foe.age < 0.5 ? 2.6 : 1.5); if (foe.age > foe.span) { enter('stalk'); cool = 0.2; } },
    // One stroke, and it goes out over the whole floor. Two, once he is no longer only asking.
    toll(dt) {
      const down = 0.95, again = 1.75, ring = at => foe.age - dt < at && foe.age >= at, twice = stage3 > 1;
      const raised = foe.age < down - 0.12 || (twice && foe.age >= down + 0.12 && foe.age < again - 0.12);
      pose(raised ? 'tollUp' : 'tollDown', raised ? 6 : 18, raised ? 3.1 : 1.5);
      if (ring(down) || twice && ring(again)) { audio.toll(1.6); slam(); game.foes.wave(foe, { to: 17, speed: 8.8, damage: 20 }); shroud.shed(6, null, 1.4); } if (foe.age > (twice ? 2.9 : 2.1)) { enter('stalk'); cool = 0.5; }
    },
    // The cloak opens. There is room in it.
    embrace(dt) {
      const wind = 0.86; if (foe.age < wind) { pose('wide', 7, 1.9); face(pos, 2.6, dt); if (foe.flat > 1.5) forward(1.5 * dt); foe.beatAt = 0; return; }
      pose('close', 22, 1.9); if (!foe.beatAt) { foe.beatAt = 1; const inside = foe.flat < 2.5 && abs(wrap(angle(foe.pos, pos) - foe.yaw)) < 1.5; struck = inside && fight.strike({ damage: 24, from: foe.pos, parry: false, knock: 0.1, foe: { cold: true, pos: foe.pos }, hold: true }) === 'hit'; audio.at(foe.pos, 'plates', 4); if (struck) say('「你叫什麼名字？」', '“What is your name?”', 2.2); }
      if (foe.age > wind + (struck ? 1.1 : 1.5)) { enter('stalk'); cool = 0.4; }
    },
    // II · Back to the head of the hall, and then the whole list, on its feet.
    back_(dt) {
      pose('recite', 5); aim.set(HOME[0], 0, HOME[2]); const d = hypot(aim.x - foe.pos.x, aim.z - foe.pos.z); if (d > 0.5 && foe.age < 5) { face(aim, 4.5, dt); const v = min(d, 6.2 * dt); glide((aim.x - foe.pos.x) / d * v, (aim.z - foe.pos.z) / d * v); return; }
      face(pos, 5, dt);
      if (abs(wrap(angle(foe.pos, pos) - foe.yaw)) < 0.4 || foe.age > 6.4) enter('summon');
    },
    // The walk back can be just one step. Give the first toll its own cue.
    summon(dt) {
      pose('tollUp', 6, 3.1); face(pos, 5, dt);
      if (foe.age < 0.85) return;
      enter('roll'); sinceRoll = 0; taken = 0; called = 0; march.begin();
      audio.toll(1.4); slam(); spoke = 0.4; game.foes.wave(foe, { to: 7, speed: 9, damage: 14 });
    },
    roll(dt) {
      pose(foe.age % 1.7 < 0.85 ? 'tollUp' : 'recite', 5, foe.age % 1.7 < 0.85 ? 3.1 : 1.57); face(pos, 1.6, dt); sinceRoll = 0;
      if ((spoke -= dt) < 0) { const n = 405 + called++ * 2; if (n > 416) { begin('listen'); return; } spoke = 2.1; voice(0.9); say(`「${numeral(n)}。在。${numeral(n + 1)}。在。」`, `“${n}. Present. ${n + 1}. Present.”`, 2); }
      if (taken > 96) { march.end(); collapse(); }
    },
    // Every time, he gets as far as this one. Every time, he waits to be answered.
    listen(dt) {
      pose('attend', 3, 1.57); shroud.dim = damp(shroud.dim, foe.age < 2.6 ? 0.45 : 0, 3, dt); if (foe.age - dt < 1.5 && foe.age >= 1.5) say('沒有人應聲。', 'Nobody answers.', 2.2);
      if (foe.age > 3.3) { shroud.dim = 0; enter('stalk'); cool = 0.4; }
    },
    // Everything that has been cut off him is still his.
    call(dt) {
      pose(foe.age < 1.5 ? 'wide' : 'close', foe.age < 1.5 ? 4 : 7, 1.9); face(pos, 1.4, dt); if (foe.age - dt < 0.25 && foe.age >= 0.25) { shroud.call(1.25); audio.plates(4); audio.at(foe.pos, 'chain'); } if (foe.age > 3.5) { enter('reach'); foe.span = 1.3; }
    },
    reach() { pose('tollDown', 5, 1.5); if (foe.age > (foe.span ?? 1.6)) { enter('stalk'); cool = 0.25; } },
    sway() { pose('reel', 14, 1.9); if (foe.age > 0.95) { enter('stalk'); cool = 0.25; } },
    broken(dt) { pose('stun', 12, 0.3); foe.broken = max(0, foe.broken - dt); if (!foe.broken) { enter('stalk'); cool = 0.3; } },
    change(dt) {
      const hit = at => foe.age - dt < at && foe.age >= at; pose(foe.age < 0.8 ? 'reel' : foe.age < 1.7 ? 'tollUp' : 'tollDown', foe.age < 0.8 ? 14 : 7, foe.age < 1.7 ? 3 : 1.5); if (hit(0.02)) { shroud.shed(90, null, 4); audio.crack(); fx.shatter(spotOn(0, 2), 'ember', 70, 1.4); slam(); audio.music('mourner-' + stage3, 1.2); }
      if (hit(1.7)) { audio.toll(1.8); slam(); game.foes.wave(foe, { to: 12, speed: 9, damage: 14 }); say(...(stage3 === 2 ? ['「還有人沒有應聲。全部，起立。」', '“Somebody has not answered. All of you. On your feet.”'] : ['「再等一下。天還沒亮。」', '“A little longer. It is not morning yet.”']), 3.4); }
      if (foe.age > 2.6) { if (stage3 === 2) begin('back_'); else begin('snuff'); }
    },
    // III · He puts the lamps out himself, one hall at a time.
    snuff(dt) { const k = smoothstep(foe.age, 0.5, 1.5); pose('bow', 4, 0.95); shroud.dim = k; if (foe.age - dt < 0.7 && foe.age >= 0.7) { dark = 1; audio.snuff(); setTimeout(() => audio.snuff(), 240); setTimeout(() => audio.snuff(), 460); } if (foe.age > 1.7) begin('gone'); },
    gone(dt) {
      const k = min(1, foe.age / foe.span), [x, z] = foe.to; foe.pos.x = lerp(foe.pos.x, x, min(1, dt * 2.2)); foe.pos.z = lerp(foe.pos.z, z, min(1, dt * 2.2)); if ((beat -= dt) < 0) { beat = 0.62; audio.at(foe.pos, 'handbell', 0.55); audio.at(foe.pos, 'plate'); fx.sift({ x: foe.pos.x, y: 2, z: foe.pos.z }, 4); }
      if (k >= 1) { foe.yaw = angle(foe.pos, pos); appear(); enter('stepout'); struck = false; audio.at(foe.pos, 'toll', 0.9); voice(1, 1); }
    },
    stepout(dt) { const wind = 0.85, k = foe.age / wind; shroud.dim = 1 - smoothstep(k, 0, 0.5); pose('march', 9, 2.9); if (k < 0.7) face(pos, 6, dt); fx.aim(foe.pos, foe.yaw, min(13, foe.flat + 3), min(1, k), 'mourner', 1.9); if (k >= 1) { enter('dash'); run = 0; foe.span = min(13, foe.flat + 3); audio.at(foe.pos, 'swing', true, true); } },
    // A blow out of the dark can be turned aside, and that is worth more than any other.
    dash(dt) {
      pose('stab', 16, 2.4); const d = 15.5 * dt; run += d; const wall = forward(d), far = hypot(pos.x - foe.pos.x, pos.z - foe.pos.z);
      if (!struck && far < 2.3 && abs(wrap(angle(foe.pos, pos) - foe.yaw)) < 1.3) { const r = fight.strike({ damage: 36, from: foe.pos, knock: 2, foe }); if (r !== 'evaded') struck = true; if (r === 'parried') return; }
      if (wall || run > foe.span) { enter('reach'); foe.span = 1.7; if (wall) { slam(0.5); audio.thud(0.8); } }
    },
    final,
    leaving(dt) { const k = foe.age / 2.4; pose(leaving === 'cut' ? 'sag' : 'clasp', 4, 1.5); shroud.gone = smoothstep(k, 0.12, 1); shroud.dim = smoothstep(k, 0.1, 0.4); if (foe.age - dt < 0.1) shroud.shed(WORN, null, leaving === 'cut' ? 3.4 : 1.1); if (random() < dt * 40) fx.spark(aim.set(foe.pos.x + random() - 0.5, 0.6 + random() * 2.2, foe.pos.z + random() - 0.5), leaving === 'cut' ? 'ash' : 'ember', 3); if (k > 1.1) { body.visible = false; foe.gone = true; } },
  };

  // ── The last name on the list ──────────────────────────────────────────────
  function finale() {
    foe.broken = 0; foe.awake = foe.engaged = false; foe.dormant = true; blow = null; march.end(); dark = 0; bright = 99; if (fight.target === foe) fight.target = null; enter('final'); spoke = 2.6; told = 0; flinch = 0; shroud.lit = 1; shroud.shed(floor(WORN * 0.5), null, 2.6); audio.crack(); slam();
    state.f068_waiting = true; walk.gate('fog', true); save(); record(); audio.music('lullaby', 4);
  }
  const asks = [['「四一七。」', '“Four hundred and seventeen.”'], ['「四一七。約四歲。」', '“Four-seventeen. Aged about four.”'], ['「……四一七。」', '“…Four-seventeen.”'], ['「有人嗎。」', '“Is anybody there?”']];
  function final(dt) {
    pose(foe.age < 0.7 ? 'reel' : 'plead', foe.age < 0.7 ? 14 : 3.2, 1.5); foe.pos.y = 0; stage.lamps(0.45); if (flinch > 0) flinch -= dt;
    if (foe.flat < 13) face(pos, 0.7, dt);
    if (foe.flat < 24 && (spoke -= dt) < 0 && !game.talk.open) { spoke = 7.5; const [zh, english] = asks[min(told, asks.length - 1)]; told = (told + 1) % asks.length; voice(0.8, 3); say(zh, english, 3.4); }
  }
  // Nobody should end it by a swing that was already on its way.
  function strikeKneeling() {
    if (foe.age < 1.8 || flinch > 7.9 || game.busy) return { ignored: true }; foe.hurt = 1; shroud.shed(24, null, 2);
    if (flinch <= 0) { flinch = 9; audio.at(foe.pos, 'plates', 3); say('他沒有擋。', 'He does not raise his hands.', 3); return {}; }
    end('cut'); return { dead: true };
  }
  function near() {
    const d = hypot(pos.x - foe.pos.x, pos.z - foe.pos.z); if (foe.phase !== 'final' || d > 3.6) return [];
    return [{ id: 'answer', distance: 0, range: 4, prompt: t('走到他面前', 'Stand before him'), use: listen }];
  }
  function listen() {
    const { own, his } = answers(state), a = foe.yaw;
    // Leave room for the dialogue beside him, or below him in portrait.
    const aspect = game.camera.aspect, portrait = aspect <= 1.12;
    const back = portrait ? max(5, 3.7 / aspect) : max(4.5, 7.6 / aspect);
    const aside = portrait ? 0.35 : back * aspect * 0.22;
    const frame = {
      alone: true, fov: 44,
      at: [foe.pos.x - sin(a) * back - cos(a) * 1.1, 1.5, foe.pos.z - cos(a) * back + sin(a) * 1.1],
      look: [foe.pos.x - cos(a) * aside, portrait ? 1.85 - back * 0.19 : 1.6, foe.pos.z + sin(a) * aside],
    };
    game.talk.say({ title: t('「四一七。」', '“Four hundred and seventeen.”'), frame, text: own || his ? t('他把手伸過來。手心裡是一塊銘牌，正面是空的，背面刻著一行小字：約四歲。\n\n蠟燭只剩一支。他在等一聲「在」。', 'He holds out his hand. In it is a name plate, blank on the front. On the back, in small letters: aged about four.\n\nOne candle is left. He is waiting for one word.')
      : t('他把手伸過來。手心裡是一塊銘牌，正面是空的，背面刻著一行小字：約四歲。\n\n你不知道該說什麼。這個孩子叫什麼名字，城裡一定有地方記得。\n\n他會等。他一直都在等。', 'He holds out his hand. In it is a name plate, blank on the front. On the back, in small letters: aged about four.\n\nYou have nothing to say. But somewhere in this city, somebody must have written down what this child was called.\n\nHe will wait. He always has.'),
      choices: [...his ? [{ label: t('搖響喚名鈴', 'Ring the calling bell'), main: true, run: () => { ringFor(); } }] : [], ...own ? [{ label: t('「伊芙。在。」', '“Ive. Present.”'), sub: t('替她應聲', 'Answer for her'), main: !his, run: () => { end('relieved'); } }] : []], leave: own || his ? t('再等一下', 'Not yet') : t('去找她的名字', 'Go and find her name') });
  }
  async function ringFor() { game.busy = true; game.hero.play('HandoverItem', { duration: 1.1, fadeIn: 0.12 }); audio.handbell(1.4); await new Promise(r => setTimeout(r, 1500)); game.busy = false; end('morning'); }
  async function end(kind) {
    if (state.f068_mourner_defeated) return;
    Object.assign(state, { reached: true, f068_waiting: false, f068_mourner_defeated: true, f068_relieved: kind !== 'cut', f068_morning: kind === 'morning' }); walk.gate('fog', true);
    if (!game.dev) state.pendingClear = true;
    save(); record();
    foe.dormant = false; stage.lamps(1); audio.music(null, 1.5); await game.scenes.handover(kind);
  }
  function depart(kind) { leaving = kind; enter('leaving'); }

  // ── The procession ─────────────────────────────────────────────────────────
  // Everybody he has called, with a candle each. Four rows, and in every row somebody missing.
  function createMarch() {
    const files = Array.from({ length: ROWS * FILE }, (_, i) => ({ row: floor(i / FILE), file: i % FILE, x: 0, y: -60, z: -170, yaw: PI, pose: 'attend', size: 0.95 + random() * 0.12, shade: 0.75 + random() * 0.35, k: 0, gone: true, sway: random() * 6 }));
    const lights = wick(files.length, [6, 2.6, 0.8]), o = new T.Object3D(), foeOf = { cold: true, pos: new T.Vector3() }; lights.visible = false; scene.add(lights); const meshes = [];
    Promise.all([['ranger', 0], ['merchant', 1]].map(([name, odd]) => cast.crowd(name, files.filter((_, i) => i % 2 === odd), { tag: 'none', near: 0, far: true, ash: 1, dust: 0x9aa3b8 }).then(m => { m.visible = false; m.castShadow = false; m.frustumCulled = false; scene.add(m); meshes.push(m); }))).catch(error => console.warn('Floor 068: nobody answered the roll', error));
    const api = { on: false, age: 0, files, meshes,
      begin() {
        api.on = true; api.age = 0; let gap = 4 + floor(random() * 7); const twice = stage3 > 2 ? 1 : 2;
        for (let r = 0; r < ROWS; r++) { for (const q of files) if (q.row === r) { q.gone = q.file >= gap && q.file < gap + twice + (r % 2); q.k = 0; q.x = (q.file - (FILE - 1) / 2) * APART + (random() - 0.5) * 0.2; q.z = HOME[2] + 3.6; q.fall = 0; } gap = clamp(gap + (random() < 0.5 ? -1 : 1) * (2 + floor(random() * 2)), 1, FILE - 4); }
      },
      end(now = false) { if (!api.on) return; if (now) { api.on = false; for (const q of files) q.gone = true; } else for (const q of files) if (!q.gone && q.k > 0 && !q.fall) q.fall = 0.01 + random() * 0.5; else if (!q.k) q.gone = true; },
      update(dt) {
        for (const m of meshes) m.visible = api.on; lights.visible = api.on; if (!api.on || meshes.length < 2) return; const { position: lookout } = game.camera; api.age += dt; let left = 0, n = 0;
        const { move, elapsed } = player, cutting = move?.damage && elapsed >= move.from && elapsed <= move.to, yaw = game.hero.body.rotation.y;
        for (const q of files) {
          if (q.gone) { q.mesh = null; o.position.set(0, -60, 0); o.scale.setScalar(0.001); o.rotation.set(0, 0, 0); o.updateMatrix(); q.batch.setMatrixAt(q.slot, o.matrix); continue; } left++;
          const start = q.row * 1.5; if (api.age < start) { o.position.set(0, -60, 0); o.scale.setScalar(0.001); o.updateMatrix(); q.batch.setMatrixAt(q.slot, o.matrix); continue; }
          if (q.fall) { q.fall += dt; q.k = max(0, 1 - q.fall / 0.6); if (q.fall > 0.6) { q.gone = true; continue; } }
          else { q.k = min(1, q.k + dt * 1.25); if (q.k > 0.7) q.z += 3.4 * dt * smoothstep(q.k, 0.7, 1); if (q.z > arena.z + arena.hz - 1.2 || q.z > pos.z + 0.8 && hypot(q.x - lookout.x, q.z - lookout.z) < 2.6 || abs(q.x) > 12.2 && q.z < -182) q.fall = 0.01; }
          const bobbing = abs(sin(api.age * 3.6 + q.row)) * 0.035, up = smoothstep(q.k, 0, 1);
          o.position.set(q.x, -1.75 * (1 - up) + bobbing, q.z); o.rotation.set(0, q.yaw + PI + sin(api.age * 1.8 + q.sway) * 0.05, 0); o.scale.setScalar(q.size); o.updateMatrix(); q.batch.setMatrixAt(q.slot, o.matrix);
          if (up > 0.5 && !q.fall) { o.position.set(q.x, 1.2 * q.size + bobbing, q.z + 0.4); o.scale.set(1.05, 1.15 + 0.2 * sin(time * 15 + q.sway * 9), 1.05); o.updateMatrix(); lights.setMatrixAt(n++, o.matrix); }
          if (!foe.awake || q.k < 0.85 || q.fall) continue; const dx = pos.x - q.x, dz = pos.z - q.z;
          if (abs(dx) < 0.58 && abs(dz) < 0.48 && time - pale > 0.9) { foeOf.pos.set(q.x, 0, q.z - 0.6); if (fight.strike({ damage: 17, from: foeOf.pos, parry: false, knock: 0.8, foe: foeOf }) === 'hit') { pale = time; q.fall = 0.01; } }
          // They are ash. Whoever has the breath for it can cut a way through.
          else if (cutting && hypot(dx, dz) < 2.1 && abs(wrap(atan2(pos.x - q.x, pos.z - q.z) - yaw)) < 1.15) { q.fall = 0.3; fx.shatter({ x: q.x, y: 1, z: q.z }, 'ash', 26); audio.at({ x: q.x, y: 1, z: q.z }, 'crumble'); }
        }
        lights.count = n; lights.instanceMatrix.needsUpdate = true; if (!left) api.on = false;
      } };
    return api;
  }

  // ── Every frame ────────────────────────────────────────────────────────────
  function update(dt) {
    const close = pos.z < -84 && pos.y > -4 && pos.y < 16 && abs(pos.x) < 34; if (close && !shroud) make(); if (!shroud?.ready) return;
    time += dt; const d = hypot(pos.x - foe.pos.x, pos.z - foe.pos.z); foe.flat = d; body.visible = close && !foe.gone && !state.f068_mourner_defeated; if (!body.visible) { shroud.show(false); if (!close) stage.lamps(1); if (march.on) march.end(true); return; }
    foe.age += dt; sinceRoll += dt; sinceCall += dt; sinceGone += dt; poise = max(0, poise - dt * 2.4); if (bright > 0 && foe.awake) bright -= dt; const x = foe.pos.x, z = foe.pos.z;
    if (foe.awake && state.f068_pin_back && !eye.film && (hour -= dt) < 0) { hour = 40; mech.ring('hour'); }
    phases[foe.phase](dt); went = damp(went, hypot(foe.pos.x - x, foe.pos.z - z) / max(dt, 1e-4), 10, dt); march.update(dt); act(dt, true);
  }
  // Only what can be seen of him. Staged moments need no more than this.
  function act(dt, live = false) {
    if (!shroud?.ready || !dt || foe.gone && !live) return;
    if (!live) { time += dt; if (['rise', 'leaving', 'vigil'].includes(foe.phase)) { foe.age += dt; phases[foe.phase](dt); } body.visible = !foe.gone; }
    const film = !live, speed = foe.phase === 'gone' ? 0 : min(1.05, went * 0.3); stride += went * dt * 1.5; foe.hurt = max(0, foe.hurt - dt * 4);
    const ember = ['windup', 'bow', 'embrace', 'stepout', 'call', 'summon'].includes(foe.phase) ? 0.5 * min(1, foe.age) : foe.phase === 'final' ? 0.12 : 0.04 + 0.1 * (stage3 - 1);
    shroud.actor.wear({ hurt: foe.hurt * 0.7, ember, gone: shroud.gone }); shroud.lean(damp(shroud.actor.held?.rotation.x ?? lean, lean, rate * 1.2, dt));
    shroud.actor.show(look, { dt, rate, speed: film ? 0 : speed, stride, time, turn: foe.awake || foe.phase === 'final' ? clamp(wrap(angle(foe.pos, pos) - foe.yaw), -0.7, 0.7) * 0.6 : 0, sway: 1.2 });
    if (film || foe.phase === 'final') { /* the lamps are somebody else's business */ } else { const k = dark ? 0.075 : 1; stage.lamps(k); relight(damp(dimmed, dark ? 0 : 1, 3, dt)); }
    shroud.show(true); shroud.update(dt, foe.awake && player.hp > 0 && !film ? pos : null, q => { if (time - plateAt < 0.45) return; if (fight.strike({ damage: 11, from: { x: q.p.x + (q.p.x - foe.pos.x), z: q.p.z + (q.p.z - foe.pos.z) }, parry: false, knock: 0.5, foe: { jagged: true, pos: foe.pos } }) === 'hit') plateAt = time; });
  }
  fight.foes.push(foe); void hurtAt;
  return foe;
}
const digits = '〇一二三四五六七八九', numeral = n => [...String(n)].map(d => digits[d]).join('');
