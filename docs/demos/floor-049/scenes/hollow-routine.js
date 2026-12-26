// Owner: hollow builder. Where each of the four NPCs stands in each of the four phases, and how they hold themselves there.
// Pure (no THREE, no DOM) so ?selftest=1 checks every station without a browser; scenes/hollow3d.js only walks them there.
// Every station quotes the line of floors/floor-049/npcs/*.md `daily_routine` that puts the person in that place.
// Nothing here invents a place: each one is a spot the scene already builds (the board, the counter, the hooks, the dome,
// the village gate), or the long table that npc-vela-gorn.md §1 says she works behind.
import {rect} from './hollow-layout.js';

export const PHASES = ['long_dusk_first', 'direct_noon', 'long_dusk_second', 'full_night'];

// Walking is for the short, visible moves. A station change the player cannot see, or one longer than a street,
// is taken while nobody is looking: at 60x the clock a phase lasts ~35 real seconds, far too little to cross the ridge.
export const WALK = {speed: 1.3, maxWalk: 25, maxSee: 60};
export const walks = (dist, playerDist) => dist <= WALK.maxWalk && playerDist <= WALK.maxSee;

/** The fixed points of the ridge street that both the builder and the routine need, from ridgeLots(). One source, so they cannot drift apart. */
export function ridgeSpots(RL){
  const b = RL.reserved.register, t = RL.reserved.tea;
  return {
    register: {...b, cx: (b.x0 + b.x1) / 2},
    board: {x: b.x0 + 3.6, z: RL.Z.front + 1.3},            // "今日退片": the board by the Register door
    table: {x: (b.x0 + b.x1) / 2, z: b.z1 + 1.7, w: 8, d: 1},  // npc-vela-gorn.md §1: 「在一張長桌後面核對帳、發濾片、退濾片」
    dome: RL.dome,
    tea: {...t, cx: (t.x0 + t.x1) / 2},
    counterZ: t.z0 + 13.2,                                   // the teahouse counter; Penny stands north of it
    lampRowZ: t.z0 - 0.6,                                    // the hooks outside the valley-side window
    lampX: Array.from({length: 8}, (_, i) => t.x0 + 2.2 + i * 3),
    grind: {x: RL.dome.x, z: RL.dome.z + 12.4}               // Marrie's shop, under the south side of the dome
  };
}

/** Every solid piece of furniture on the ridge deck, from the same numbers scenes/hollow3d.js builds them from.
 * One source: the scene blocks the player with these, and ?selftest=1 walks the routine's legs against them. */
export function furniture(RL){
  const P = ridgeSpots(RL), t = P.tea;
  const teaTables = Array.from({length: 9}, (_, i) => {
    const v = i < 4, tx = v ? t.x0 + 4.5 + i * 5.2 : t.x0 + 3.5 + (i - 4) * 5.4, tz = v ? t.z0 + 3 : t.z0 + 8.5;
    return rect(tx - 0.8, tx + 0.8, tz - 0.8, tz + 0.8);
  });
  const stalls = RL.stalls.map(st => rect(st.x - 1.3, st.x + 1.3, st.z - 0.8, st.z + 0.8));
  const F = {
    table:   rect(P.table.x - P.table.w / 2, P.table.x + P.table.w / 2, P.table.z - P.table.d / 2, P.table.z + P.table.d / 2),
    board:   rect(P.board.x - 1.3, P.board.x + 1.3, P.board.z - 0.3, P.board.z + 0.3),
    counter: rect(t.cx - 5.6, t.cx + 5.6, P.counterZ - 0.7, P.counterZ + 0.7),
    grind:   rect(P.dome.x - 4.7, P.dome.x + 4.7, P.grind.z - 3.1, P.grind.z - 1.7),
    teaTables, stalls
  };
  F.all = [F.table, F.board, F.counter, F.grind, ...teaTables, ...stalls];
  return F;
}

/** Body half-width kept clear of furniture: the stations themselves stand 0.6 m off a table, so anything over that would flag them. */
export const CLEAR = 0.35;

/** Does the straight line a→b pass through any of these rects? Sampled: a leg is at most WALK.maxWalk long and this
 * runs when a station changes, not every frame, so ~100 points is cheaper than being clever. */
export function blocked(a, b, rects, m = CLEAR){
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25));
  for (let i = 0; i <= n; i++){
    const u = i / n, x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u;
    for (const r of rects) if (x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m) return true;
  }
  return false;
}

/** The legs that walk `from` to station `st`: the station's `via` turns are taken only when the straight line
 * would go through the furniture, so a step down the row of hooks stays a step and does not detour down the aisle.
 * `walking` is what is left of a walk this one interrupts. */
export function legTo(from, st, rects, walking){
  const via = st.via ? (Array.isArray(st.via) ? st.via : [st.via]) : [], rest = walking || [];
  const clear = (a, path) => path.every((q, i) => !blocked(i ? path[i - 1] : a, q, rects));
  const plan = a => {
    if (!via.length || !blocked(a, st, rects)) return [st];
    let i = rest.length ? via.length - 1 : 0;   // interrupted: she may be past the first turns, so join at the latest one in clear reach
    while (i && !clear(a, [...via.slice(i), st])) i--;
    return [...via.slice(i), st];
  };
  let path = plan(from);
  // turned round between two turns, the new line can cross a table: walk on along the old one (known clear) until it does not
  for (let k = 0; k < rest.length && !clear(from, path); k++) path = [...rest.slice(0, k + 1), ...plan(rest[k])];
  return path;
}

/** A new station for a rig {pos, st, leg}: short and in sight is walked (`leg`), anything else is taken between frames. */
export function retarget(rig, st, rects, seen){
  if (st.x === rig.st.x && st.z === rig.st.z && st.pose === rig.st.pose) return;
  const gap = Math.hypot(st.x - rig.pos.x, st.z - rig.pos.z), prev = rig.st;
  rig.st = st;
  if (gap > 0.05 && walks(gap, seen)) rig.leg = legTo(rig.pos, st, rects, rig.leg);
  else { rig.leg = null; rig.pos = {x: st.x, z: st.z}; }
  if (st.row && !prev.row) rig.late = rig.leg ? st.f : 0;   // setting off for the row late (the panel lands mid-phase): the first lamp waits that much longer
}

/** `step` metres along rig.leg, which becomes null on arrival. Returns the heading walked. */
export function walkStep(rig, step){
  const tgt = rig.leg[0], vx = tgt.x - rig.pos.x, vz = tgt.z - rig.pos.z, gap = Math.hypot(vx, vz);
  if (gap <= step || gap < 1e-6){ rig.pos = {x: tgt.x, z: tgt.z}; rig.leg.shift(); if (!rig.leg.length) rig.leg = null; }
  else rig.pos = {x: rig.pos.x + vx / gap * step, z: rig.pos.z + vz / gap * step};
  return Math.atan2(vx, vz);
}

/** yaw that makes a rig at `from` face `to` (rigs face local +z, so yaw = atan2(dx, dz)). */
export const face = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

/** Every station, keyed by npc id then phase id. Built from the same pure layout the scene is built from. */
export function routine(HL, RL){
  const P = ridgeSpots(RL), xc = HL.xc, z0 = HL.hz0;
  const atTable = {x: P.table.x, z: P.table.z - 1.1};                 // behind the long table, between it and the hall door
  const atBoard = {x: P.board.x, z: P.board.z + 1.5};                 // in front of the board, looking at it
  const atMarket = {x: P.dome.x - 4, z: P.dome.z - 18};               // the open middle of the market, north half
  const atLedger = {x: P.register.cx - 1.6, z: P.table.z - 1.1};      // at the hall door, turned in for the night
  const atGrind = {x: P.grind.x + 1.2, z: P.grind.z - 0.2};           // at her wheel, facing the shop counter
  const underDome = {x: P.dome.x + 2, z: P.dome.z + 6};               // under the dyed glass, where the colour reads true
  // round the east end of her own counter: the wheel is behind it and the dome in front, so the straight line went through it
  const grindVia = {x: P.dome.x + 9, z: P.grind.z - 2.2};
  // out past the board, up the front of the hall, then in at the door: the long table runs between the board and that door
  const tableVia = [{x: P.board.x - 2.2, z: P.board.z + 1.5}, {x: P.board.x - 2.2, z: P.table.z - 1.1}];
  const boardVia = [...tableVia].reverse();
  const atCounter = {x: P.tea.cx + 0.8, z: P.counterZ - 1.9};
  // the one corridor of the teahouse floor with no table in it. Two points, not one: she turns into the aisle on her own
  // line, walks it, and turns off on the far line — cutting the corner diagonally clipped the two rows of tables.
  const aisleTop = {x: P.tea.x0 + 17, z: P.counterZ - 1.9};
  const aisleEnd = {x: P.tea.x0 + 17, z: P.lampRowZ + 1.3};
  const toCounter = [aisleEnd, aisleTop], toHooks = [aisleTop, aisleEnd];   // a `via` list is the way in, read from where she is

  return {
    // 薇拉·戈恩 — npc-vela-gorn.md daily_routine
    vela: {
      // 「在燈籍所本署長桌後核發與換片」
      long_dusk_first:  {...atTable, yaw: 0, pose: 'table', via: tableVia},
      // 「到穹頂市集監秤…開秤鐘與收秤鐘之間她不離開市集」
      direct_noon:      {...atMarket, yaw: 0, pose: 'market'},
      // 「執行退片。當日名單由她親手寫在門口木板上，寫完會站在板前看一會兒才回屋」
      long_dusk_second: {...atBoard, yaw: face(atBoard, P.board), pose: 'board', via: boardVia},
      // 「獨自留在本署整理籍簿」— the hall is solid, so this is her at its door, turned to go in
      full_night:       {...atLedger, yaw: Math.PI, pose: 'ledger', via: tableVia}
    },
    // 瑪瑞·霍恩 — npc-marrie-hone.md daily_routine
    marrie: {
      // 「鋪子自長昏（前）一路開到全夜結束」「繼續推磨」「鋪子不關，磨聲不停」
      long_dusk_first:  {...atGrind, yaw: Math.PI, pose: 'grind', via: grindVia},
      // 「開秤鐘一響先停磨，把當日磨好的鏡片拿到穹頂下驗色——只有這段時間驗得準」
      direct_noon:      {...underDome, yaw: Math.PI, pose: 'checking', via: grindVia},
      long_dusk_second: {...atGrind, yaw: Math.PI, pose: 'grind', via: grindVia},
      full_night:       {...atGrind, yaw: Math.PI, pose: 'grind', via: grindVia}
    },
    // 裴妮 — npc-penny.md daily_routine
    penny: {
      // 「開店前備料、擦杯子」「全日最忙的 35 分鐘」「她坐在櫃台後算帳」
      long_dusk_first:  {...atCounter, yaw: 0, pose: 'counter', via: toCounter},
      direct_noon:      {...atCounter, yaw: 0, pose: 'counter', via: toCounter},
      // 「收秤風灌下來時她會走到窗邊，把那排燈一盞一盞扶正」— one lamp at a time, down the row of hooks
      long_dusk_second: {row: P.lampX, z: P.lampRowZ + 1.3, yaw: Math.PI, pose: 'lamps', via: toHooks},
      full_night:       {...atCounter, yaw: 0, pose: 'counter', via: toCounter}
    },
    // 奧倫·卡恩 — npc-oren-carn.md daily_routine. The card's day runs the whole floor; what the Hollow can show is
    // the village end of it, which is what strings/dialogue.js already has him say: at noon 「我要去交貨」(about to go up),
    // in the second dusk 「他走在隊伍最後，停下」(back with the line). Load down when his hands are free, on the shoulder when not.
    oren: {
      // 「在白燈窪村口替當日入谷的商隊分派挑夫，談工錢」
      long_dusk_first:  {x: xc + 9,  z: z0 - 6,  yaw: Math.PI, pose: 'ready'},
      // 「上燈籍驛或脊上交貨、結帳」— at the village mouth with the load up, on his way out
      direct_noon:      {x: xc + 3,  z: z0 - 12, yaw: Math.PI, pose: 'laden'},
      // 「回程挑貨，走在隊伍最後」
      long_dusk_second: {x: xc + 6,  z: z0 + 5,  yaw: 0,       pose: 'laden'},
      // 「收工後在村口替新來的人領清燈油」
      full_night:       {x: xc + 11, z: z0 - 4,  yaw: Math.PI, pose: 'ready'}
    }
  };
}

// counter to the first lamp is ~21 s on foot, and a lamp's even share of the 55 s phase is 7: the first one waits for her
const FIRST_LAMP = 0.35, FIRST_LAMP_MAX = 0.55;   // capped, so a very late start still moves down the row

/** The station for `id` at `phase`; `f` (0..1 through the phase) walks Penny down the row of hooks, `late` is the f she set off at. */
export function stationAt(R, id, phase, f = 0, late = 0){
  const s = R[id] && R[id][phase];
  if (!s) throw new Error('no station: ' + id + ' / ' + phase);
  if (!s.row) return s;
  const hold = Math.min(FIRST_LAMP + late, FIRST_LAMP_MAX);
  const i = Math.min(s.row.length - 1, Math.max(0, Math.floor((f - hold) / (1 - hold) * s.row.length)));
  return {...s, x: s.row[i], step: i, f};
}

/** Where each person is allowed to be: the Hollow for Oren, the ridge deck for the other three. For the selftest. */
export function bounds(HL, RL){
  return {
    hollow: rect(HL.hx0 - 30, HL.hx1 + 30, HL.hz0 - 30, HL.hz1 + 30),
    ridge: rect(RL.X0, RL.X1, RL.Z.edge, RL.Z.deckEnd)
  };
}
