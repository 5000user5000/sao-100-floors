// Kneelers and the Last Mourner: what they notice, promise and do · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { base, angleTo } from './encounter.js';
import { randomSource } from './materials.js';
import { t } from './routes.js';

const { smoothstep, clamp } = T.MathUtils;

// ── The kneeling ─────────────────────────────────────────────────────────────
const blows = {
  pick: { windup: 0.92, active: 0.2, recover: 1.05, damage: 30, reach: 2.25, arc: 0.55, draw: 'raisePick', land: 'strikePick', step: 1.1 },
  sweep: { windup: 0.74, active: 0.24, recover: 0.8, damage: 22, reach: 2, arc: 1.5, draw: 'drawSweep', land: 'sweep', step: 0.6 },
};
export function kneeler({ figure, id, home, yaw, pose = 'bowed', wake, notice, strike, player, audio, fx, step, tough = 1 }) {
  const foe = base(figure.root, { radius: 0.36, max: 74 * tough, material: 'ash', name: t('伏灰者', 'One Who Knelt') });
  foe.id = id;
  const start = new T.Vector3(...home), random = randomSource(id * 131 + 7), tell = new T.Vector3();
  let blow = blows.pick, landed = false, stride = 0, moved = 0, look = pose;
  foe.reset = () => {
    foe.hp = foe.max;
    foe.awake = foe.engaged = foe.opened = false;
    foe.dormant = true;
    foe.broken = foe.hurt = 0;
    foe.pos.copy(start);
    foe.yaw = yaw;
    look = pose;
    figure.root.visible = true;
    figure.root.scale.setScalar(1);
    if (figure.cloth) figure.cloth.userData.ash.value = 1;
    if (figure.root.userData) figure.root.userData.snap = true;
    foe.enter('still');
  };
  foe.reset();
  foe.spheres = () => [{ x: foe.pos.x, y: foe.pos.y + (foe.phase === 'still' ? 0.6 : 1.1), z: foe.pos.z, r: 0.52 }];
  function rouse() {
    if (foe.awake) return;
    foe.awake = foe.engaged = true;
    foe.dormant = false;
    foe.enter('rise');
    audio.crumble?.();
    fx.spark?.({ x: foe.pos.x, y: foe.pos.y + 0.8, z: foe.pos.z }, 'ash', 40);
  }
  foe.rouse = rouse;
  foe.parried = () => { foe.broken = 2.4; foe.opened = false; foe.enter('broken'); };
  foe.wound = ({ damage, heavy, sure }) => {
    if (!foe.awake) rouse();
    foe.hurt = 0.2;
    foe.hp = Math.max(0, foe.hp - damage);
    if (sure) foe.opened = true;
    if (foe.hp) {
      // A heavy blow staggers out of a windup. A light one does not.
      if (heavy && !foe.broken) foe.enter('reel');
      return {};
    }
    foe.enter('fall');
    foe.engaged = false;
    audio.crumble?.(1);
    return { dead: true };
  };
  foe.update = dt => {
    foe.age += dt;
    foe.hurt = Math.max(0, foe.hurt - dt);
    foe.broken = Math.max(0, foe.broken - dt);
    moved = 0;
    const { off, far } = foe.bearing(player.pos);
    const level = Math.abs(player.pos.y - foe.pos.y) < 1.6;
    if (foe.phase === 'gone') return;
    if (!foe.awake) {
      if (level && wake(far, player)) rouse();
      return;
    }
    if (far > 17 || (!level && far > 7)) { foe.reset(); return; }
    const go = (speed, toward = player.pos) => {
      const a = angleTo(foe.pos, toward);
      const x = foe.pos.x, z = foe.pos.z;
      step(foe, -Math.sin(a) * speed * dt, -Math.cos(a) * speed * dt);
      moved = Math.hypot(foe.pos.x - x, foe.pos.z - z);
    };
    switch (foe.phase) {
      case 'rise':
        look = foe.age < 0.55 ? 'open' : 'stand';
        if (foe.age > 1.25) foe.enter('stalk');
        break;
      case 'stalk':
        look = 'stand';
        foe.face(player.pos, 4.4, dt);
        if (far > 1.75) go(far > 5 ? 2.5 : 1.55);
        if (foe.age > 0.5 && far < 2.5 && Math.abs(off) < 0.5) {
          blow = random() < 0.58 ? blows.pick : blows.sweep;
          landed = false;
          foe.enter('windup');
          audio.breath?.(blow.windup);
        }
        break;
      case 'windup':
        look = blow.draw;
        if (foe.age < blow.windup * 0.62) foe.face(player.pos, 3.2, dt);
        if (foe.age >= blow.windup) { foe.enter('strike'); audio.swing?.(true); }
        break;
      case 'strike':
        look = blow.land;
        foe.ahead(3, tell);
        go(blow.step / blow.active, tell);
        if (!landed && foe.age > 0.05 && far < blow.reach && Math.abs(off) < blow.arc) {
          const result = strike({ damage: blow.damage, from: foe.pos, foe });
          landed = result !== 'evaded';
          if (result === 'parried') break;
        }
        if (foe.age >= blow.active) {
          if (blow === blows.pick) { audio.thud?.(0.5); foe.ahead(1.4, tell); tell.y += 0.05; fx.spark?.(tell, 'stone', 12); }
          foe.enter('recover');
        }
        break;
      case 'recover':
        if (foe.age > blow.recover * 0.55) look = 'stand';
        if (foe.age >= blow.recover) foe.enter('stalk');
        break;
      case 'broken':
        look = 'reel';
        if (!foe.broken) foe.enter('stalk');
        break;
      case 'reel':
        look = 'reel';
        if (foe.age > 0.62) foe.enter('stalk');
        break;
      case 'fall':
        look = 'fallen';
        if (foe.age > 0.75 && !foe.spent) {
          foe.spent = true;
          fx.shatter?.({ x: foe.pos.x, y: foe.pos.y + 0.5, z: foe.pos.z }, 'ash', 70);
        }
        if (foe.age > 1.1) { figure.root.visible = false; foe.awake = foe.spent = false; foe.dormant = false; foe.enter('gone'); }
    }
  };
  foe.animate = (time, dt) => {
    if (!figure.show) return;
    stride += moved * 3.1;
    figure.root.visible = foe.phase !== 'gone' && player.pos.distanceToSquared(foe.pos) < 34 ** 2;
    const rate = { strike: 26, windup: 7, broken: 14, reel: 16, fall: 6, rise: 4.5 }[foe.phase] ?? 6;
    figure.show(look, { time, dt, rate, stride: foe.phase === 'stalk' && moved > 0 ? stride : null, hurt: foe.hurt * 5,
      ember: !foe.awake || foe.hp <= 0 ? 0 : foe.phase === 'windup' ? 0.45 + 1.1 * foe.tell ** 2 : foe.phase === 'strike' ? 1.3 : 0.4,
      ash: foe.awake ? 0.42 : 1, sink: foe.phase === 'fall' ? smoothstep(foe.age, 0.55, 1.1) : 0 });
  };
  // How far along the present windup is, 0–1. The ember under the hood shows the same number.
  Object.defineProperty(foe, 'tell', { get: () => foe.phase === 'windup' ? Math.min(1, foe.age / blow.windup) : 0 });
  void notice;
  return foe;
}

// ── The Last Mourner ─────────────────────────────────────────────────────────
export const BARS = 7;
export const arena = { x: 20.4, north: -78.2, south: -45.6 };
// It is too broad for the aisles. The columns are yours to stand behind; its staff is not stopped by them.
const REACH = 15.1;
const stages = [5 / 7, 5 / 7, 3 / 7].map((_, i) => [1, 4 / 7, 2 / 7][i]);
export function mourner({ figure, racks, strike, player, audio, fx, feel, onPhase, onLast, seed = 68 }) {
  const foe = base(figure.root, { radius: 1.02, max: 910, material: 'bronze', name: t('最後的送葬者', 'The Last Mourner') });
  const home = new T.Vector3(0, 0, -68), random = randomSource(seed), aim = new T.Vector3(), tile = new T.Vector3();
  const omens = [];
  let look = 'kneel', stage = 1, landed = false, poise = 0, swings = 0, run = 0, ring = null, rack = null, plates = 24, last = '', since = 0, speed = 0, knock = 0, clicks = 0;
  foe.boss = true;
  foe.lit = 1;
  foe.bell = figure.bones?.bell;
  const release = () => { for (const r of racks) { r.lift = 0; r.goal = 0; r.held = 0; } };
  foe.reset = () => {
    foe.hp = foe.max;
    foe.awake = foe.engaged = foe.opened = false;
    foe.broken = foe.hurt = poise = speed = since = 0;
    foe.pos.copy(home);
    foe.yaw = Math.PI;
    stage = 1;
    plates = 24;
    ring = rack = null;
    omens.length = 0;
    last = '';
    look = 'kneel';
    release();
    for (const r of racks) r.place(0);
    fx.omens?.(omens);
    fx.ring?.(null);
    foe.enter('kneel');
  };
  foe.spheres = () => [{ x: foe.pos.x, y: 1.3, z: foe.pos.z, r: 1.12 }, { ...xyz(foe.ahead(0.75, tile)), y: foe.phase === 'kneel' || foe.broken ? 1.5 : 2, r: 0.75 }];
  const xyz = v => ({ x: v.x, y: v.y, z: v.z });
  foe.wake = () => {
    if (foe.awake) return;
    foe.awake = foe.engaged = true;
    foe.enter('rise');
    audio.toll?.(0.5);
  };
  foe.parried = () => {
    poise += 52;
    if (poise >= 100) collapse();
    else { foe.enter('sway'); }
  };
  function collapse(seconds = 3.3) {
    poise = 0;
    foe.broken = seconds;
    foe.opened = false;
    ring = null;
    foe.enter('broken');
    audio.thud?.(1);
    feel?.emit('slam');
  }
  foe.wound = ({ damage, poise: weight, sure }) => {
    if (!foe.awake || ['rise', 'turn', 'final', 'rest', 'dead'].includes(foe.phase)) {
      if (foe.phase === 'final') { foe.hp = 0; finish(false); return { dead: true }; }
      return { ignored: true };
    }
    foe.hurt = 0.2;
    if (sure) foe.opened = true;
    const open = ['stall', 'mend', 'reach', 'broken'].includes(foe.phase);
    // Braced against the bronze it hardly feels you. The time to strike is when it kneels to mend.
    foe.hp = Math.max(1, foe.hp - damage * (sure ? 1 : open ? 1.15 : ['walk', 'press', 'settle'].includes(foe.phase) ? 0.6 : 1));
    if (!foe.broken) poise += weight * (open ? 0.4 : 1);
    if (foe.hp <= 1) { finale(); return {}; }
    const next = foe.hp / foe.max <= stages[2] ? 3 : foe.hp / foe.max <= stages[1] ? 2 : 1;
    if (next > stage) { stage = next; change(); }
    else if (poise >= 100) collapse();
    return {};
  };
  function change() {
    foe.broken = 0;
    ring = null;
    omens.length = 0;
    foe.enter('turn');
    onPhase?.(stage);
  }
  function finale() {
    foe.broken = 0;
    ring = null;
    omens.length = 0;
    release();
    foe.enter('final');
    look = 'reach';
    onLast?.('final');
  }
  function finish(peaceful) {
    foe.engaged = false;
    foe.enter(peaceful ? 'rest' : 'dead');
    look = peaceful ? 'rest' : 'slam';
    onLast?.(peaceful ? 'relieved' : 'slain');
  }
  // Answer the roll. The last name is found, and there is nothing left to stay awake for.
  foe.answer = () => { if (foe.phase === 'final') finish(true); };

  function glide(dx, dz) {
    const x = clamp(foe.pos.x + dx, -REACH, REACH), z = clamp(foe.pos.z + dz, arena.north + 1.2, arena.south - 1);
    const block = racks.find(r => r.shut > 0.5 && x > r.box.min.x - 0.9 && x < r.box.max.x + 0.9 && z > r.box.min.z - 0.9 && z < r.box.max.z + 0.9);
    if (block) return block;
    const stuck = x !== foe.pos.x + dx || z !== foe.pos.z + dz;
    foe.pos.x = x;
    foe.pos.z = z;
    speed = Math.hypot(dx, dz);
    return stuck ? 'wall' : null;
  }
  const forward = d => glide(-Math.sin(foe.yaw) * d, -Math.cos(foe.yaw) * d);
  function choose(far, off) {
    since++;
    const list = [];
    if (far < 5.2) list.push(['draw', 3.2], ['lift', Math.abs(off) < 0.6 ? 2.4 : 0.6]);
    list.push(['bow', far > 4.4 ? 3.4 : 1.5]); // Hugging its skirts does not spare you the road.
    if (far > 5 && far < 14) list.push(['toll', 1.6]);
    if (stage >= 2 && since > 2 && racks.every(r => !r.goal)) list.push(['walk', stage === 2 ? 6 : 1.8]);
    if (stage >= 3 && since > 1) list.push(['call', 5]);
    const pool = list.filter(([n]) => n !== last || list.length === 1);
    let roll = random() * pool.reduce((s, [, w]) => s + w, 0);
    for (const [name, w] of pool) if ((roll -= w) <= 0) return name;
    return pool.at(-1)?.[0] ?? 'draw';
  }

  foe.update = dt => {
    if (!foe.awake) return;
    foe.age += dt;
    foe.hurt = Math.max(0, foe.hurt - dt);
    foe.broken = Math.max(0, foe.broken - dt);
    poise = Math.max(0, poise - dt * 2.5);
    speed = 0;
    const { off, far } = foe.bearing(player.pos);
    const quick = stage === 3 ? 0.86 : 1;
    switch (foe.phase) {
      case 'rise':
        look = foe.age < 1.5 ? 'kneel' : 'stand';
        if (foe.age > 1.4) foe.face(player.pos, 1.2, dt);
        if (foe.age > 3.1) { foe.enter('stalk'); onPhase?.(1); }
        break;
      case 'turn': // Change of the watch: it straightens, and the bell on the staff speaks once.
        look = foe.age < 0.7 ? 'reel' : 'toll';
        if (foe.age - dt < 0.9 && foe.age >= 0.9) audio.toll?.(1);
        if (foe.age > 2.1) foe.enter('stalk');
        break;
      case 'stalk': {
        look = 'stand';
        foe.face(player.pos, 1.9, dt);
        if (far > 3.6) forward((stage === 3 ? 2.3 : 1.7) * dt);
        if (foe.age > (stage === 3 ? 0.45 : 0.75) && Math.abs(off) < 0.9) {
          const next = choose(far, off);
          last = next;
          landed = false;
          swings = next === 'draw' && stage > 1 && random() < 0.6 ? 2 : 1;
          clicks = 0;
          if (next === 'walk') {
            since = 0;
            rack = racks.filter(r => r.side === (player.pos.x < 0 ? -1 : 1) || stage === 3).sort((a, b) => Math.abs(a.z - player.pos.z) - Math.abs(b.z - player.pos.z))[0];
          }
          if (next === 'call') since = 0;
          foe.enter(next);
          if (next === 'bow') audio.hush?.(1.6);
          if (next === 'draw' || next === 'lift') audio.creak?.(0.8);
        }
        break;
      }
      // I · It bows for 1.6 s. The plates on its breast hang still. Then it walks the road.
      case 'bow':
        look = 'bow';
        if (foe.age < 1.12 * quick) foe.face(player.pos, 2.6, dt);
        if (foe.age >= 1.6 * quick) { foe.enter('charge'); run = 0; audio.charge?.(); }
        break;
      case 'charge': {
        look = 'march';
        const d = 13.5 * dt;
        run += d;
        const wall = forward(d);
        if (!landed && far < 2.1 && Math.abs(off) < 1.75) {
          const result = strike({ damage: 38, from: foe.pos, parry: false, knock: 2.6, foe });
          landed = result === 'hit';
        }
        if (wall && wall !== 'wall') {
          // Straight into its own dead. It will not leave them on the floor.
          rack = wall;
          rack.goal = 0;
          rack.held = 0;
          fx.spark?.({ x: foe.pos.x, y: 1.6, z: foe.pos.z }, 'bronze', 60);
          audio.thud?.(1);
          audio.plates?.(9);
          feel?.emit('slam');
          foe.enter('mend');
        } else if (wall || run > 17) { foe.enter('stall'); audio.thud?.(0.7); feel?.emit('guard'); }
        break;
      }
      case 'stall': // The left foot stalls before every turn.
        look = 'stall';
        if (foe.age > 1.55 * quick) foe.enter('stalk');
        break;
      case 'draw':
        look = 'drawR';
        if (foe.age < 0.66) foe.face(player.pos, 2.3, dt);
        if (foe.age >= 0.98 * quick) { foe.enter('sweep'); audio.swing?.(true, true); }
        break;
      case 'sweep':
        look = 'sweepL';
        if (foe.age < 0.22) forward(3.4 * dt);
        if (!landed && foe.age > 0.05 && foe.age < 0.3 && far < 4.7 && Math.abs(off) < 1.85) {
          const result = strike({ damage: 29, from: foe.pos, knock: 1.5, foe });
          landed = result !== 'evaded';
          if (result === 'parried') break;
        }
        if (foe.age > 0.42) {
          if (--swings > 0) { landed = false; foe.enter('draw'); foe.age = 0.24; }
          else foe.enter('recover');
        }
        break;
      case 'lift':
        look = 'lift';
        if (foe.age < 0.74) foe.face(player.pos, 1.9, dt);
        if (foe.age >= 1.12 * quick) { foe.enter('slam'); audio.swing?.(true, true); }
        break;
      case 'slam':
        look = 'slam';
        if (foe.age - dt < 0.17 && foe.age >= 0.17) {
          foe.ahead(3.9, aim);
          audio.toll?.(1.2);
          audio.thud?.(1);
          feel?.emit('slam');
          fx.spark?.({ x: aim.x, y: 0.2, z: aim.z }, 'stone', 46);
          ring = { x: aim.x, z: aim.z, r: 0.6, speed: 8, end: 4.2, damage: 18, hit: false };
          const dx = player.pos.x - foe.pos.x, dz = player.pos.z - foe.pos.z;
          const along = -dx * Math.sin(foe.yaw) - dz * Math.cos(foe.yaw), across = Math.abs(dx * Math.cos(foe.yaw) - dz * Math.sin(foe.yaw));
          if (along > 0 && along < 5.4 && across < 1.25) { strike({ damage: 37, from: foe.pos, parry: false, knock: 2, foe }); ring.hit = true; }
        }
        if (foe.age > 1.15) foe.enter('stalk');
        break;
      case 'toll':
        look = 'toll';
        if (foe.age - dt < 0.95 && foe.age >= 0.95) {
          audio.toll?.(1.4);
          feel?.emit('guard');
          ring = { x: foe.pos.x, z: foe.pos.z, r: 1, speed: 8.6, end: 17, damage: 20, hit: false };
        }
        if (foe.age > 2.05) foe.enter('stalk');
        break;
      // II · A hand on the rail post. The bronze lifts, two knocks, and a whole street of the dead moves.
      case 'walk': {
        look = 'march';
        aim.set(rack.side * 11.4, 0, rack.z + (foe.pos.z > rack.z ? 2.3 : -2.3));
        foe.face(aim, 5, dt);
        forward(6 * dt);
        if (Math.hypot(aim.x - foe.pos.x, aim.z - foe.pos.z) < 0.6 || foe.age > 5) foe.enter('press');
        break;
      }
      case 'press':
        look = 'press';
        aim.set(rack.side * 30, 0, foe.pos.z);
        foe.face(aim, 5, dt);
        rack.lift = smoothstep(foe.age, 0.3, 0.9);
        for (const beat of [1.1, 1.55]) if (foe.age - dt < beat && foe.age >= beat) audio.knock?.();
        if (foe.age >= 2) {
          rack.goal = 1;
          rack.held = 15;
          audio.slide?.();
          foe.enter('settle');
        }
        break;
      case 'settle':
        look = 'stand';
        if (foe.age > 0.85) foe.enter('mend');
        break;
      case 'mend': // Sideways to you, both hands busy.
        look = 'mend';
        aim.set(rack.group.position.x, 0, rack.z);
        foe.face(aim, 3, dt);
        if (foe.age > 2.9) foe.enter('stalk');
        break;
      // III · Plates come off one at a time. It cannot leave a name on the floor.
      case 'call': {
        look = 'toll';
        const beat = 0.42, n = Math.floor(foe.age / beat), before = Math.floor((foe.age - dt) / beat);
        if (n !== before && n <= 5) {
          plates = Math.max(4, plates - 1);
          const spread = n === 5 ? 0 : 1.3;
          tile.set(player.pos.x + (random() - 0.5) * spread, 0, player.pos.z + (random() - 0.5) * spread);
          if (n === 5) {
            // The one it goes back for lies beyond you.
            const a = angleTo(player.pos, foe.pos);
            tile.set(clamp(player.pos.x + Math.sin(a) * 5.5, -17, 17), 0, clamp(player.pos.z + Math.cos(a) * 5.5, arena.north + 2.4, arena.south - 2));
          }
          omens.push({ x: tile.x, z: tile.z, age: 0, r: 0.95, keep: n === 5, down: false });
          audio.plates?.(1);
        }
        if (foe.age > 3.3) {
          foe.enter('click');
          clicks = 0;
        }
        break;
      }
      case 'click': {
        look = 'bow';
        const mark = omens.find(o => o.keep);
        if (!mark) { foe.enter('stalk'); break; }
        foe.face(mark, 6, dt);
        const n = Math.floor(foe.age / 0.36);
        if (n > clicks && clicks < 3) { clicks = n; audio.knee?.(); }
        if (foe.age > 1.35) { landed = false; run = 0; foe.enter('return'); audio.charge?.(); }
        break;
      }
      case 'return': {
        look = 'march';
        const mark = omens.find(o => o.keep);
        const gone = mark ? Math.hypot(mark.x - foe.pos.x, mark.z - foe.pos.z) : 0;
        if (mark) foe.face(mark, 8, dt);
        const wall = forward(14.5 * dt);
        run += dt;
        if (!landed && far < 2 && Math.abs(off) < 1.75) landed = strike({ damage: 40, from: foe.pos, parry: false, knock: 2.6, foe }) === 'hit';
        if (wall && wall !== 'wall') { rack = wall; rack.goal = 0; rack.held = 0; audio.plates?.(9); audio.thud?.(1); omens.length = 0; foe.enter('mend'); }
        else if (gone < 1.7 || run > 2.6 || wall) foe.enter('reach');
        break;
      }
      case 'reach':
        look = 'reach';
        if (foe.age > 0.9) omens.length = 0;
        if (foe.age > 2.8) foe.enter('stalk');
        break;
      case 'recover':
        look = foe.age < 0.35 ? 'sweepL' : 'stand';
        if (foe.age > 0.95 * quick) foe.enter('stalk');
        break;
      case 'sway':
        look = 'stall';
        if (foe.age > 1.15) foe.enter('stalk');
        break;
      case 'broken':
        look = 'stall';
        if (!foe.broken) foe.enter('stalk');
        break;
      case 'final':
        look = 'reach';
        foe.face(player.pos, 0.7, dt);
        break;
      default:
    }
    // Rings and falling plates go on whatever the body is doing.
    if (ring) {
      ring.r += ring.speed * dt;
      const d = Math.hypot(player.pos.x - ring.x, player.pos.z - ring.z);
      if (!ring.hit && Math.abs(d - ring.r) < 0.6) {
        const result = strike({ damage: ring.damage, from: ring, parry: false, knock: 1.2, foe });
        if (result === 'hit') ring.hit = true;
      }
      if (ring.r > ring.end) ring = null;
    }
    for (const o of omens) {
      o.age += dt;
      if (!o.down && o.age >= 0.95) {
        o.down = true;
        audio.plates?.(2);
        fx.spark?.({ x: o.x, y: 0.1, z: o.z }, 'bronze', 10);
        if (Math.hypot(player.pos.x - o.x, player.pos.z - o.z) < o.r) strike({ damage: 17, from: o, parry: false, knock: 0.6, foe });
      }
    }
    for (let i = omens.length - 1; i >= 0; i--) if (!omens[i].keep && omens[i].age > 1.5) omens.splice(i, 1);
    for (const r of racks) {
      if (r.held > 0 && (r.held -= dt) <= 0) r.goal = 0;
      const goal = r.goal ?? 0;
      if (r.shut === goal) { if (!goal && r.lift && r !== rack) r.lift = Math.max(0, r.lift - dt); continue; }
      const was = r.group.position.x;
      r.place(goal > r.shut ? Math.min(1, r.shut + dt * 1.35) : Math.max(0, r.shut - dt * 0.4));
      const dx = r.group.position.x - was, p = player.pos;
      if (p.x > r.box.min.x - 0.3 && p.x < r.box.max.x + 0.3 && p.z > r.box.min.z - 0.3 && p.z < r.box.max.z + 0.3) {
        // Swept aside rather than trapped.
        const side = p.z > r.z ? 1 : -1;
        p.z = r.z + side * 1.25;
        if (goal) strike({ damage: 24, from: { x: p.x - dx * 9, z: r.z }, parry: false, knock: 1.4, foe });
      }
    }
  };
  foe.animate = (time, dt) => {
    knock = foe.phase === 'final' ? 0.05 : ['bow', 'click'].includes(foe.phase) ? 0 : 1;
    const rate = { charge: 9, sweep: 21, slam: 24, return: 10, bow: 5, rise: 1.5, rest: 1.1, final: 2.4, dead: 3 }[foe.phase] ?? 5.5;
    figure.show?.(look === 'reel' ? 'stall' : look, { time, dt, rate, speed: speed / Math.max(dt, 1e-4), hurt: foe.hurt * 5, plates, lively: knock,
      lit: foe.lit = foe.phase === 'bow' || foe.phase === 'draw' || foe.phase === 'lift' || foe.phase === 'click' ? 1.6 : foe.phase === 'rest' ? 0.2 : 1 });
    fx.omens?.(omens);
    fx.ring?.(ring);
  };
  foe.cue = () => foe.phase === 'final' ? t('它在等人應聲', 'It is waiting for an answer') : '';
  Object.defineProperties(foe, { stage: { get: () => stage }, roll: { get: () => foe.phase === 'final' }, bars: { get: () => BARS } });
  foe.reset();
  return foe;
}
