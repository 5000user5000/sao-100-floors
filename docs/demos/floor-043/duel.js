// 戰鬥規則。時間一格一格往前推，傳回發生了什麼，畫面、聲音和存檔都只聽這些事件。不碰畫面，Node 可以直接測。
import { covers, resolveArea } from '../../shared/ground-warn/ground-warn-core.js';
import { deriveStats, skillTiming, spend, staminaTick } from '../../shared/stats/stats-core.js';
import { createStatus } from '../../shared/status/status.js';
import { ailments, decay, edge, expToNext, kinds, kit, leash, might, respawn, skillOf, skills, slashes } from './duel-plan.js';

const { sin, cos, hypot, atan2, min, max, round, floor, abs, PI } = Math;
export const wrap = (a) => a - 2 * PI * floor((a + PI) / (2 * PI));
const headingTo = (a, b) => atan2(b.x - a.x, b.z - a.z),
  apart = (a, b) => hypot(a.x - b.x, a.z - b.z);
const SWORD = { slot: 'main_hand', weight_kg: 1.8 };
// 精準彈反的時間窗、一般閃避的長度和距離。
export const JUST = 0.2;
const DODGE = { dur: 0.417, far: 3.3 };
const EASY = { still: 'slant', fore: 'rage_spike', side: 'horizontal', back: 'vertical_arc' };

// 揮劍的判定：身體有半徑，扇形邊上擦到也算。
export function reaches(p, facing, foe, body, reach, half) {
  const d = apart(p, foe);
  if (d > reach + body) return false;
  return d < body + 0.35 || abs(wrap(headingTo(p, foe) - facing)) <= half + Math.asin(min(1, body / d));
}

// level 是玩家等級，rules 是共用數值規則，camp 是營地，safe(p) 判斷是否在安全區。
export function createDuel({ level, rules, camp, safe = () => false, roll = Math.random }) {
  let events = [];
  const tell = (type, detail) => events.push({ type, ...detail });
  let stats, sp;
  const at = { x: 0, z: 0 };
  const hero = {
    level,
    hp: 0,
    max: 0,
    facing: 0,
    act: null,
    armed: false,
    // 按住格擋、從何時按下、無敵還剩多久。
    guard: false,
    held: Infinity,
    ghost: 0,
    heal: null,
    kit: { potion: 0, crystal: 0 },
    lock: null,
    dead: false,
    calm: 99,
  };
  const vitals = {
    get now() {
      return hero.hp;
    },
    get max() {
      return hero.max;
    },
    hurt(n) {
      hero.hp = max(0, hero.hp - n);
      tell('bleed', { amount: n });
    },
  };
  const ill = createStatus({ vitals, kinds: ailments, roll });
  function grow(lv) {
    const share = hero.max ? hero.hp / hero.max : 1;
    hero.level = lv;
    stats = deriveStats({ level: lv, gear: [SWORD] }, rules);
    hero.max = stats.hp_max;
    hero.hp = round(hero.max * share);
    sp = { sp: stats.sp_max, delay: 0, exhausted: false, exhausted_t: 0 };
  }
  grow(level);
  hero.kit = { potion: kit.potion.count, crystal: kit.crystal.count };

  const foes = camp.map((spot) => ({ ...spot, home: { x: spot.x, z: spot.z }, plan: kinds[spot.kind] }));
  function raise(q) {
    q.max = round(might(q.level) * q.plan.toughness);
    Object.assign(q, q.home, { hp: q.max, state: 'idle', t: 0, facing: roll() * 2 * PI, poise: q.plan.poise, move: null, last: null, wait: 1, side: roll() < 0.5 ? -1 : 1, slip: 0, gait: 0, seen: false, down: 0 });
  }
  foes.forEach(raise);
  // 留在地上的東西：紅線網和替身。
  const traps = [];
  // 同一時間只有一隻出手，其他的在外圈等。
  let turnTaken = null,
    breather = 0;

  const alive = (q) => q && q.state !== 'dead';
  const fighting = (q) => alive(q) && !['idle', 'return'].includes(q.state);

  // ---- 玩家 ----
  const free = () => !hero.act && !hero.dead && !ill.stunned;
  function begin(kind, detail) {
    hero.act = { kind, t: 0, done: 0, ...detail };
    return hero.act;
  }
  // 沒有鎖定時，揮劍朝向面前最近的敵人。
  function aim(facing, reach = 4.6) {
    const locked = foes.find((q) => q.id === hero.lock && alive(q));
    if (locked && apart(at, locked) < 9) return locked;
    let best = null,
      least = reach;
    for (const q of foes) {
      if (!alive(q) || q.state === 'pop') continue;
      const d = apart(at, q);
      if (d < least && (d < 1.4 || abs(wrap(headingTo(at, q) - facing)) < 1.5)) [best, least] = [q, d];
    }
    return best;
  }
  function draw() {
    if (hero.armed) return false;
    hero.armed = true;
    hero.calm = 0;
    begin('draw', { dur: 0.42 });
    tell('draw');
    return true;
  }
  function pay(action, ctx) {
    const r = spend(sp, action, stats, rules, ctx);
    if (r.ok) sp = r.state;
    else tell('tired');
    return r.ok;
  }
  function swing(index, facing) {
    if (!pay('attack', { weapon_kg: SWORD.weight_kg })) return false;
    const s = slashes[index],
      k = 1 / stats.attack_speed_mult,
      prey = aim(facing);
    if (prey) hero.facing = headingTo(at, prey);
    begin('slash', { index, plan: s, dur: s.dur * k, hits: [{ at: s.at * k, power: s.power }], open: s.open * k, stride: s.step, prey });
    tell('slash', { index, clip: s.clip, dur: s.dur * k });
    return true;
  }
  // 起手成立以後由系統接手，直到收招硬直結束都不能取消。
  function cast(skill, facing) {
    if (!pay('skill', { hits: skill.hits.length })) return false;
    const { post_motion_delay_ms } = skillTiming({ pre_motion_ms: skill.pre * 1000, post_motion_delay_ms: skill.post * 1000 }, stats, rules),
      prey = aim(facing, 6.5);
    if (prey) hero.facing = headingTo(at, prey);
    begin('skill', { plan: skill, dur: skill.end, hits: skill.hits, stride: skill.step, stiff: post_motion_delay_ms / 1000, prey });
    tell('stance', { skill: skill.id });
    return true;
  }
  const commands = {
    attack(go) {
      if (hero.dead) return false;
      if (draw()) return true;
      const a = hero.act;
      if (a?.kind === 'slash') {
        a.next = true;
        return true;
      }
      if (a?.kind === 'draw' || a?.kind === 'dodge') return (a.then = 'attack'), true;
      return free() && swing(0, go ?? hero.facing);
    },
    skill(go, id) {
      if (hero.dead) return false;
      if (draw()) return (hero.act.then = id), true;
      const a = hero.act;
      // 普通攻擊砍完以後可以接劍技，劍技之間不能互接。
      if (a?.kind === 'slash') return (a.after = id), true;
      if (a?.kind === 'draw' || a?.kind === 'dodge') return (a.then = id), true;
      return free() && cast(skillOf(id), go ?? hero.facing);
    },
    dodge(go) {
      const a = hero.act;
      if (hero.dead || ill.stunned) return false;
      // 起手架勢還沒完成前可以放棄，出招以後不行。
      const early = a?.kind === 'skill' && a.t < a.plan.pre;
      if (a && !(a.kind === 'slash' && a.t >= a.hits[0].at) && a.kind !== 'draw' && a.kind !== 'drink' && !early) return false;
      if (ill.has('bound')) return tell('bound'), false;
      if (!pay(go === null ? 'backstep' : 'dodge')) return false;
      if (early) tell('fizzle');
      const way = go ?? hero.facing + PI;
      begin('dodge', { dur: DODGE.dur, way });
      hero.ghost = stats.iframe_s;
      hero.calm = 0;
      tell('dodge', { way, back: go === null });
      return true;
    },
    guard(on) {
      if (!on) return (hero.guard = false), true;
      if (hero.dead || ill.stunned || (hero.act && !['draw', 'guard'].includes(hero.act.kind))) return false;
      draw();
      hero.act = null;
      hero.guard = true;
      hero.held = 0;
      hero.calm = 0;
      const prey = aim(hero.facing, 6);
      if (prey) hero.facing = headingTo(at, prey);
      tell('raise');
      return true;
    },
    potion() {
      if (!free() || !hero.kit.potion || hero.heal || hero.hp >= hero.max) return false;
      hero.kit.potion--;
      begin('drink', { dur: 0.833 });
      hero.heal = { left: kit.potion.over, rate: (hero.max * kit.potion.heal) / kit.potion.over };
      tell('potion');
      return true;
    },
    // 結晶立即生效，硬直中也能用，但只有這一顆。
    crystal() {
      if (hero.dead || !hero.kit.crystal || hero.hp >= hero.max) return false;
      hero.kit.crystal--;
      hero.hp = min(hero.max, hero.hp + round(hero.max * kit.crystal.heal));
      tell('crystal');
      return true;
    },
    lock() {
      const near = foes.filter((q) => alive(q) && q.state !== 'pop' && apart(at, q) < 16).sort((a, b) => abs(wrap(headingTo(at, a) - hero.facing)) - abs(wrap(headingTo(at, b) - hero.facing)));
      if (!near.length) return (hero.lock = null), false;
      const n = near.findIndex((q) => q.id === hero.lock);
      hero.lock = n < 0 ? near[0].id : near.length > 1 ? near[(n + 1) % near.length].id : null;
      tell('lock', { id: hero.lock });
      return true;
    },
    unlock: () => ((hero.lock = null), true),
  };

  function strike(q, { power, weak = 1, skill = null, last = false }) {
    const m = q.move,
      // 失去平衡或背後挨打算弱點。
      behind = abs(wrap(headingTo(q, at) - q.facing)) > 2.1,
      open = q.state === 'stagger' || behind,
      // 頂針帽衝撞時彈開普通攻擊。
      ping = !skill && m?.plan.armour && m.plan.id === 'thimble';
    let amount = round(might(hero.level) * power * edge(hero.level, q.level) * (open ? weak : 1) * (ping ? 0.2 : 1));
    amount = max(1, amount);
    q.hp = max(0, q.hp - amount);
    q.seen = true;
    if (q.state === 'idle' || q.state === 'return') wake(q);
    tell('hit', { id: q.id, amount, share: q.hp / q.max, skill: skill?.id ?? null, last, open, ping, heavy: !!skill || power > 1.1 });
    if (!q.hp) return fell(q);
    if (ping) {
      begin('recoil', { dur: 0.36 });
      tell('recoil');
      return;
    }
    // 削韌。劍技一下抵三下。蓄力重擊只有劍技能削。
    if (m?.plan.armour && !skill) return;
    q.poise -= skill ? (q.plan.named ? 2 : 3) : 1;
    if (q.poise <= 0 && q.state !== 'stagger') stumble(q, q.plan.named ? 1.5 : 0.95, 'broken');
  }
  function fell(q) {
    q.state = 'dead';
    q.t = q.down = 0;
    drop(q);
    if (hero.lock === q.id) hero.lock = null;
    const gain = decay(hero.level, q.level) * (expToNext(q.level) / q.plan.exp),
      last = !!q.plan.named,
      [lo, hi] = q.plan.col;
    const items = q.plan.drops.filter((d) => roll() < d.odds).map((d) => ({ id: d.id, qty: d.qty ?? 1 }));
    tell('kill', { id: q.id, kind: q.kind, exp: round(gain * (last ? 1.15 : 1)), col: round(lo + (hi - lo) * roll()), items, last });
  }
  // 收回預警和出手權。
  function drop(q) {
    if (q.move) tell('drop', { id: q.id });
    q.move = null;
    if (turnTaken === q.id) turnTaken = null;
  }
  function stumble(q, time, why) {
    // 剪娘被破招時會抽身，留下替身。
    const e = q.plan.escape;
    if (e && why === 'broken' && q.slip <= 0 && q.hp < q.max * 0.75) {
      drop(q);
      q.slip = e.every;
      q.poise = q.plan.poise;
      const trap = { kind: 'decoy', id: q.id + '-decoy', from: q.id, x: q.x, z: q.z, facing: q.facing, t: 0, fuse: e.fuse, dmg: e.dmg, level: q.level, area: resolveArea({ x: q.x, z: q.z, ...e.area }) };
      traps.push(trap);
      const a = headingTo(at, q);
      q.x += sin(a) * e.back;
      q.z += cos(a) * e.back;
      q.state = 'chase';
      q.t = 0;
      q.wait = 1.4;
      tell('escape', { id: q.id, trap });
      return;
    }
    drop(q);
    q.state = 'stagger';
    q.t = 0;
    q.hold = time;
    q.poise = q.plan.poise;
    tell('stagger', { id: q.id, time, why });
  }

  // 玩家挨打。area 是打中的範圍，只有站在裡面才算。
  function suffer(from, { dmg, gives, doom, crush }) {
    if (hero.dead || hero.ghost > 0) return hero.ghost > 0 && !hero.dead ? (tell('evade'), 'evade') : null;
    const q = foes.find((o) => o.id === from.id) ?? from;
    let amount = hero.max * dmg * edge(from.level, hero.level);
    const front = abs(wrap(headingTo(at, from) - hero.facing)) < 1.4;
    if (hero.guard && front) {
      if (hero.held <= JUST) {
        sp = spend(sp, 'just_parry', stats, rules).state ?? sp;
        tell('parry', { id: q.id });
        if (q.plan) stumble(q, q.plan.named ? 1.5 : 1.9, 'parried');
        return 'parry';
      }
      const r = crush ? { ok: false } : spend(sp, 'guard', stats, rules, { raw_damage: round(amount) });
      if (r.ok) sp = r.state;
      if (r.ok && !sp.guard_break) {
        hero.hp = max(1, hero.hp - round(amount * 0.2));
        tell('guard', { id: q.id });
        return 'guard';
      }
      hero.guard = false;
      begin('stun', { dur: 1.1 });
      amount *= 0.6;
      tell('crushed', { id: q.id });
    }
    if (doom && ill.has('bound')) {
      amount *= doom;
      tell('doom', { id: q.id });
    }
    amount = max(1, round(amount));
    hero.hp = max(0, hero.hp - amount);
    hero.calm = 0;
    const low = hero.act;
    if (low?.kind === 'skill' && low.t < low.plan.pre) tell('fizzle');
    // 劍技發動後由系統帶完，挨打也不中斷。
    if (!(low?.kind === 'skill' && low.t >= low.plan.pre) && low?.kind !== 'stun' && low?.kind !== 'stiff') begin('hurt', { dur: 0.42 });
    tell('hurt', { id: q.id, amount, from: { x: from.x, z: from.z }, heavy: dmg > 0.1 });
    if (gives && hero.hp) ill.apply(gives);
    if (!hero.hp) {
      hero.dead = true;
      hero.guard = false;
      hero.act = null;
      hero.lock = null;
      hero.heal = null;
      tell('death');
    }
    return 'hurt';
  }

  function stepHero(dt, input, wish) {
    hero.ghost = max(0, hero.ghost - dt);
    hero.held += dt;
    ill.step(dt);
    if (hero.dead) return;
    if (!hero.hp) {
      // 持續傷害不會致命，這裡只擋意外。
      hero.hp = 1;
    }
    if (hero.heal) {
      const h = min(dt, hero.heal.left);
      hero.hp = min(hero.max, hero.hp + hero.heal.rate * h);
      hero.heal.left -= h;
      if (hero.heal.left <= 0) hero.heal = null;
    }
    const close = foes.some(fighting);
    hero.calm = close ? 0 : hero.calm + dt;
    sp = staminaTick(sp, dt, { sprinting: !!input.sprint && !!input.moving && !hero.act, guarding: hero.guard, in_combat: close }, stats, rules);
    // 走進安全區慢慢補滿。
    if (safe(at) && hero.hp < hero.max) hero.hp = min(hero.max, hero.hp + hero.max * 0.2 * dt);
    if (hero.armed && !hero.act && hero.calm > 6) {
      hero.armed = false;
      hero.guard = false;
      begin('sheathe', { dur: 0.583 });
      tell('sheathe');
    }
    const a = hero.act;
    if (!a) {
      if (hero.guard) wish.pace = 0.35;
      return;
    }
    const before = a.t;
    a.t += dt;
    if (a.kind === 'dodge') {
      const k = (t) => 1 - (1 - min(1, t / a.dur)) ** 2,
        d = DODGE.far * stats.roll_distance_mult * (k(a.t) - k(before));
      wish.push = { x: sin(a.way) * d, z: cos(a.way) * d };
    }
    if (a.hits) {
      // 出手前往目標踏一步，貼到劍長以內就停。
      const lead = a.kind === 'skill' ? a.plan.pre : 0,
        tail = a.hits.at(-1).at;
      if (a.t > lead && before < tail && a.stride) {
        const span = tail - lead,
          part = (min(a.t, tail) - max(before, lead)) / span,
          room = a.prey && alive(a.prey) ? max(0, apart(at, a.prey) - a.prey.plan.body - 1.05) : Infinity,
          d = min(a.stride * part, room);
        wish.push = { x: sin(hero.facing) * d, z: cos(hero.facing) * d };
      }
      if (a.kind === 'skill' && before < a.plan.pre && a.t >= a.plan.pre) tell('launch', { skill: a.plan.id, dur: a.dur - a.plan.pre });
      while (a.done < a.hits.length && a.t >= a.hits[a.done].at) {
        const h = a.hits[a.done++],
          skill = a.kind === 'skill' ? a.plan : null,
          last = a.done === a.hits.length;
        // 多段劍技在兩擊之間可以重新對準。
        if (a.prey && alive(a.prey) && a.done > 1) hero.facing = headingTo(at, a.prey);
        const struck = foes.filter((q) => alive(q) && q.state !== 'pop' && reaches(at, hero.facing, q, q.plan.body, a.plan.reach, a.plan.half));
        tell('cut', { skill: skill?.id ?? null, index: a.index ?? a.done - 1, landed: struck.length, last });
        for (const q of struck) strike(q, { power: h.power, weak: a.plan.weak ?? 1.15, skill, last });
        for (const t of traps) if (t.kind === 'decoy' && !t.gone && reaches(at, hero.facing, t, 0.4, a.plan.reach, a.plan.half)) ((t.gone = true), tell('defuse', { trap: t }));
        // 普通攻擊被彈開。
        if (hero.act !== a) return;
      }
    }
    if (a.kind === 'slash' && a.t >= a.open) {
      if (a.after) return void cast(skillOf(a.after), input.facing ?? hero.facing);
      if (a.next) return void (swing((a.index + 1) % 3, input.facing ?? hero.facing) || (hero.act = null));
    }
    if (a.t < a.dur) return;
    hero.act = null;
    if (a.kind === 'skill') {
      begin('stiff', { dur: a.stiff });
      tell('stiff', { time: a.stiff });
    } else if (a.then) a.then === 'attack' ? swing(0, input.facing ?? hero.facing) : cast(skillOf(a.then), input.facing ?? hero.facing);
  }

  // ---- 怪物 ----
  function wake(q) {
    q.state = 'alert';
    q.t = 0;
    tell('alert', { id: q.id });
    // 附近的同伴跟著過來。
    for (const o of foes) if (o !== q && o.state === 'idle' && !o.plan.named && !q.plan.named && apart(o, q) < 9) ((o.state = 'alert'), (o.t = -0.35), tell('alert', { id: o.id }));
  }
  function choose(q, d) {
    const late = q.hp < q.max * 0.5,
      open = q.plan.moves.filter((m) => d >= m.from && d <= m.to && (!m.late || late) && m !== q.last);
    let n = open.reduce((s, m) => s + m.odds, 0) * roll();
    return open.find((m) => (n -= m.odds) <= 0) ?? open.at(-1) ?? null;
  }
  function walkTo(q, a, speed, dt) {
    q.x += sin(a) * speed * dt;
    q.z += cos(a) * speed * dt;
    q.gait = speed;
  }
  function lookAt(q, a, rate, dt) {
    q.facing = wrap(q.facing + wrap(a - q.facing) * (1 - Math.exp(-rate * dt)));
  }
  function stepFoe(q, dt) {
    q.t += dt;
    q.gait = 0;
    q.slip -= dt;
    if (q.state === 'dead') {
      q.down += dt;
      if (q.down > respawn.after && apart(q.home, at) > respawn.beyond) {
        raise(q);
        q.state = 'pop';
        tell('pop', { id: q.id });
      }
      return;
    }
    if (q.state === 'pop') return void (q.t > 1.2 && ((q.state = 'idle'), (q.t = 0)));
    const d = apart(q, at),
      way = headingTo(q, at),
      far = apart(q, q.home) > leash || hero.dead || safe(at);
    if (q.state === 'idle') {
      if (!hero.dead && !safe(at) && d < q.plan.sight) wake(q);
      return;
    }
    if (q.state === 'return') {
      const back = apart(q, q.home);
      q.hp = min(q.max, q.hp + q.max * 0.25 * dt);
      if (back < 0.3) return void ((q.state = 'idle'), (q.t = 0), (q.poise = q.plan.poise));
      const a = headingTo(q, q.home);
      lookAt(q, a, 8, dt);
      return walkTo(q, a, min(5, back / dt), dt);
    }
    if (far && q.state !== 'attack') {
      drop(q);
      q.state = 'return';
      tell('leave', { id: q.id });
      return;
    }
    if (q.state === 'alert') {
      lookAt(q, way, 8, dt);
      if (q.t > 0.55) ((q.state = 'chase'), (q.t = 0));
      return;
    }
    if (q.state === 'stagger') return void (q.t > q.hold && ((q.state = 'chase'), (q.t = 0), (q.wait = max(q.wait, 0.35))));
    if (q.state === 'attack') return assault(q, dt, way);
    // 追上去，輪到自己才出手。
    q.wait -= dt;
    lookAt(q, way, 9, dt);
    const mine = q.wait <= 0 && breather <= 0 && !turnTaken;
    if (mine) {
      const move = choose(q, d);
      if (move) {
        turnTaken = q.id;
        q.state = 'attack';
        q.t = 0;
        q.move = { plan: move, done: 0, area: resolveArea({ x: q.x, z: q.z, facing: q.facing, ...move.area }), locked: false, landed: false };
        tell('wind', { id: q.id, move: move.id, area: q.move.area, crush: !!move.crush, time: move.wind });
        return;
      }
    }
    const ring = turnTaken && turnTaken !== q.id ? q.plan.near + 2 : q.plan.near;
    if (d > ring + 0.35) walkTo(q, way, d > ring + 5 ? q.plan.pace * 1.35 : q.plan.pace, dt);
    else if (d < ring - 0.7) walkTo(q, way + PI, q.plan.pace * 0.55, dt);
    else walkTo(q, way + (PI / 2) * q.side, q.plan.pace * 0.32, dt);
    if (q.t > 2.6) ((q.t = 0), roll() < 0.45 && (q.side *= -1));
  }
  function assault(q, dt, way) {
    const { move: m } = q,
      { plan } = m,
      after = q.t - plan.wind;
    // 蓄力前段跟著人轉，最後三成鎖定方向，留給玩家閃開的時間。
    if (after < 0) {
      if (q.t < plan.wind * 0.7) {
        lookAt(q, way, plan.named ? 5 : 7, dt);
        Object.assign(m.area, { x: q.x, z: q.z, facing: q.facing });
      }
      return;
    }
    if (plan.dash) {
      const k = (t) => min(1, max(0, t) / plan.over),
        d = plan.dash * (k(after) - k(after - dt));
      q.x += sin(q.facing) * d;
      q.z += cos(q.facing) * d;
      q.gait = 8;
    }
    while (m.done < plan.hits.length && after >= plan.hits[m.done].at) {
      const h = plan.hits[m.done++];
      tell('blow', { id: q.id, move: plan.id, last: m.done === plan.hits.length });
      if (covers(m.area, at.x, at.z)) suffer(q, { ...h, crush: plan.crush });
      // 被彈反。
      if (q.move !== m) return;
      if (plan.nets && m.done === plan.hits.length)
        for (let i = 0; i < plan.nets; i++) {
          const a = q.facing + (i - (plan.nets - 1) / 2) * 0.36,
            r = 4 + 2 * (i % 2),
            net = { kind: 'net', id: q.id + '-net' + i + floor(roll() * 1e6), from: q.id, x: q.x + sin(a) * r, z: q.z + cos(a) * r, t: 0, life: 7, r: 1.25 };
          traps.push(net);
          tell('net', { trap: net });
        }
    }
    if (after < plan.hits.at(-1).at + (plan.over ?? 0.1) + plan.rest) return;
    q.last = plan;
    drop(q);
    q.state = 'chase';
    q.t = 0;
    q.wait = 0.5 + roll() * (q.plan.named ? 0.7 : 1.3);
    breather = 0.35;
  }
  function stepTraps(dt) {
    for (const t of traps) {
      t.t += dt;
      if (t.kind === 'net') {
        if (!hero.dead && apart(t, at) < t.r && !ill.has('bound') && hero.ghost <= 0) ill.apply('bound') && tell('snared');
        t.gone ||= t.t > t.life;
      } else if (!t.gone && t.t >= t.fuse) {
        t.gone = true;
        tell('burst', { trap: t });
        if (covers(t.area, at.x, at.z)) suffer(t, { dmg: t.dmg, crush: true });
      }
    }
    for (let i = traps.length; i--; ) if (traps[i].gone) tell('clear', { trap: traps.splice(i, 1)[0] });
  }
  // 怪物之間、怪物和人之間留出距離。
  function spread() {
    const live = foes.filter((q) => alive(q) && q.state !== 'idle');
    for (const q of live) {
      const others = [...live.filter((o) => o !== q).map((o) => [o, o.plan.body]), [at, 0.34]];
      for (const [o, r] of others) {
        const gap = q.plan.body + r + (o === at ? 0.15 : 0.5),
          d = apart(q, o);
        if (d >= gap || q.move?.plan.dash) continue;
        const a = d > 1e-3 ? headingTo(o, q) : q.home.x;
        q.x += sin(a) * (gap - d) * 0.5;
        q.z += cos(a) * (gap - d) * 0.5;
      }
    }
  }

  return {
    hero,
    foes,
    traps,
    ill,
    get at() {
      return at;
    },
    get stats() {
      return stats;
    },
    get stamina() {
      return { now: sp.sp, max: stats.sp_max, spent: sp.exhausted };
    },
    get engaged() {
      return foes.some(fighting);
    },
    grow,
    do: (name, ...args) => commands[name]?.(...args) ?? false,
    // 腳下的方向鍵決定架勢。go 是要走的方向，沒有按時為 null。
    poseOf(go) {
      if (go === null) return EASY.still;
      const prey = aim(hero.facing, 7),
        front = prey ? headingTo(at, prey) : hero.facing,
        turn = abs(wrap(go - front));
      return turn < 0.8 ? EASY.fore : turn > 2.35 ? EASY.back : EASY.side;
    },
    // 走一格。position 是人站的地方，input 有 moving、sprint、facing。
    // 傳回要不要停下腳步、被帶著移動多少、面向哪裡，還有這一格發生的事。
    step(dt, position, input = {}) {
      at.x = position.x;
      at.z = position.z;
      const wish = { hold: false, pace: 1, push: null, face: null, events: null };
      stepHero(dt, input, wish);
      breather -= dt;
      for (const q of foes) stepFoe(q, dt);
      stepTraps(dt);
      spread();
      if (hero.lock) {
        const q = foes.find((o) => o.id === hero.lock);
        if (!alive(q) || apart(at, q) > 20) hero.lock = null;
      }
      const act = hero.act;
      wish.hold = hero.dead || (!!act && !['draw', 'sheathe', 'drink'].includes(act.kind));
      if (act?.kind === 'drink') wish.pace = 0.4;
      wish.pace *= ill.pace * (stats.move_mult ?? 1);
      if (act?.kind === 'dodge') wish.face = act.way;
      else if (act || hero.guard) wish.face = wish.hold || hero.guard ? hero.facing : null;
      else if (input.facing !== null && input.facing !== undefined) hero.facing = input.facing;
      if (hero.guard && hero.lock) wish.face = hero.facing = headingTo(at, foes.find((o) => o.id === hero.lock));
      wish.events = events;
      events = [];
      return wish;
    },
    // 倒下以後在城門重新開始，怪物回到原位。
    revive() {
      hero.dead = false;
      hero.act = null;
      hero.armed = false;
      hero.hp = hero.max;
      hero.kit = { potion: kit.potion.count, crystal: kit.crystal.count };
      hero.calm = 99;
      ill.clear();
      sp = { sp: stats.sp_max, delay: 0, exhausted: false, exhausted_t: 0 };
      traps.length = 0;
      turnTaken = null;
      for (const q of foes) if (alive(q)) raise(q);
    },
    // 回城補滿補給。
    supply() {
      hero.kit = { potion: kit.potion.count, crystal: kit.crystal.count };
    },
  };
}
export { skills };
