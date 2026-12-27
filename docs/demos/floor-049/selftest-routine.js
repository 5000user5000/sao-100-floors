// ?selftest=1 : the four NPCs' four-phase stations (scenes/hollow-routine.js). Pure: no THREE, no DOM, no browser.
// What this checks is that nobody stands anywhere floors/floor-049/npcs/*.md does not put them, and that every station
// is a place the scene actually builds — not that it looks right, which is checked by walking the four phases in the browser.
import {FALLBACK} from './world-data.js';
import * as T from './render/terrain.js';
import {hollowLots, ridgeLots} from './scenes/hollow-layout.js';
import {PHASES, WALK, walks, ridgeSpots, routine, stationAt, bounds, furniture, blocked, legTo, retarget, walkStep, CLEAR} from './scenes/hollow-routine.js';
import {BLEND_MIN} from './daycycle.js';
import {NPC_IDS} from './features/dialogue.js';

const inRect = (p, r) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1;
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export default function routineTests(ok){
  const S = FALLBACK, pillars = T.pillarSites(S), HL = hollowLots(pillars), RL = ridgeLots(HL.xc);
  const P = ridgeSpots(RL), R = routine(HL, RL), B = bounds(HL, RL), F = furniture(RL);
  const all = [];
  for (const id of NPC_IDS) for (const p of PHASES) all.push({id, p, s: stationAt(R, id, p, 0)});
  const st = (id, p, f = 0) => stationAt(R, id, p, f);

  ok('[作息] 四人 × 四時段都有站位，座標與朝向都是有限數',
    all.length === 16 && all.every(({s}) => [s.x, s.z, s.yaw].every(Number.isFinite) && typeof s.pose === 'string' && s.pose));
  ok('[作息] 時段表就是世界的四相位，順序一致',
    PHASES.length === 4 && PHASES.every((p, i) => S.phases[i].phase === p));

  // --- each person stays on their own ground ---
  ok('[作息] 奧倫整天都在白燈窪，另外三人整天都在脊上甲板（沒有人跑到別人的場地）',
    PHASES.every(p => inRect(st('oren', p), B.hollow)) &&
    ['vela', 'marrie', 'penny'].every(id => PHASES.every(p => inRect(st(id, p), B.ridge))));

  // --- 薇拉：四個時段四個地方（npc-vela-gorn.md daily_routine）---
  ok('[作息] 薇拉四個時段站四個不同的點，不是整天杵在原地',
    new Set(PHASES.map(p => st('vela', p).x.toFixed(2) + ',' + st('vela', p).z.toFixed(2))).size === 4);
  ok('[作息] 薇拉長昏（前）在燈籍所長桌後：在桌與門之間，面向街（長桌後核發與換片）', (() => {
    const s = st('vela', 'long_dusk_first'), b = P.register;
    return s.z > b.z1 && s.z < P.table.z && Math.abs(s.x - P.table.x) < P.table.w / 2 && Math.abs(s.yaw) < 1e-9;
  })());
  ok('[作息] 薇拉正照在穹頂市集裡（到穹頂市集監秤，開秤與收秤之間不離開市集）',
    gap(st('vela', 'direct_noon'), P.dome) < P.dome.R);
  ok('[作息] 薇拉長昏（後）站在門口木板前 2 m 內，而且面朝那塊板（寫完會站在板前看一會兒）', (() => {
    const s = st('vela', 'long_dusk_second');
    return gap(s, P.board) <= 2 && Math.abs(Math.atan2(P.board.x - s.x, P.board.z - s.z) - s.yaw) < 1e-9;
  })());
  ok('[作息] 薇拉全夜回到本署門口並背向街（獨自留在本署整理籍簿）', (() => {
    const s = st('vela', 'full_night');
    return gap(s, {x: P.register.cx, z: P.register.z1}) < 4 && Math.abs(Math.abs(s.yaw) - Math.PI) < 1e-9;
  })());

  // --- 瑪瑞：只有正照離開磨輪（npc-marrie-hone.md daily_routine）---
  ok('[作息] 瑪瑞只有正照離開鋪子，其餘三個時段都在磨輪前（鋪子不關，磨聲不停）', (() => {
    const g = st('marrie', 'long_dusk_first');
    return ['long_dusk_second', 'full_night'].every(p => gap(st('marrie', p), g) < 1e-9) && gap(st('marrie', 'direct_noon'), g) > 3;
  })());
  ok('[作息] 瑪瑞正照從鋪子裡往穹頂中央走出去至少 4 m，站到染色玻璃的光斑底下（把鏡片拿到穹頂下驗色）', (() => {
    const inner = gap(st('marrie', 'direct_noon'), P.dome), outer = gap(st('marrie', 'long_dusk_first'), P.dome);
    return inner < P.dome.R && outer - inner >= 4;
  })());
  ok('[作息] 瑪瑞正照的姿勢是驗片、其餘是推磨（停磨才驗得準）',
    st('marrie', 'direct_noon').pose === 'checking' && ['long_dusk_first', 'long_dusk_second', 'full_night'].every(p => st('marrie', p).pose === 'grind'));

  // --- 裴妮：只有長昏（後）離開櫃檯，而且是沿著那排燈一盞一盞走（npc-penny.md daily_routine）---
  ok('[作息] 裴妮三個時段都在櫃檯後，只有長昏（後）去窗邊（收秤風灌下來時她會走到窗邊）', (() => {
    const c = st('penny', 'long_dusk_first');
    return ['direct_noon', 'full_night'].every(p => gap(st('penny', p), c) < 1e-9) && gap(st('penny', 'long_dusk_second'), c) > 5;
  })());
  ok('[作息] 裴妮長昏（後）走過全部八盞燈，一盞一盞、不跳號，而且每一站都對著掛鉤那一排', (() => {
    const steps = [], n = 40;
    for (let i = 0; i < n; i++){ const s = st('penny', 'long_dusk_second', i / n); if (!steps.length || steps[steps.length - 1] !== s.step) steps.push(s.step); }
    const s0 = st('penny', 'long_dusk_second', 0);
    return steps.length === 8 && steps.every((v, i) => v === i) &&
      PHASES.every(() => true) && Math.abs(Math.abs(s0.yaw) - Math.PI) < 1e-9 &&
      [0, 0.3, 0.9, 1].every(f => { const s = st('penny', 'long_dusk_second', f); return P.lampX.includes(s.x) && Math.abs(s.z - P.lampRowZ) < 2; });
  })());
  ok('[作息] 裴妮進出窗邊都走沒有桌子的那條走道，而且是「先轉進走道、走完再轉出去」，不是斜切過九張桌子', (() => {
    const toHooks = st('penny', 'long_dusk_second').via, toCounter = st('penny', 'full_night').via;
    if (!Array.isArray(toHooks) || toHooks.length !== 2 || !Array.isArray(toCounter) || toCounter.length !== 2) return false;
    if (toHooks[0].x !== toHooks[1].x) return false;                                   // one aisle, walked along its own line
    if (toCounter[0] !== toHooks[1] || toCounter[1] !== toHooks[0]) return false;      // the way back is the same aisle, read the other way
    return F.teaTables.every(t => toHooks[0].x > t.x1 + CLEAR || toHooks[0].x < t.x0 - CLEAR);
  })());

  // --- 奧倫：卡裡的行程跑遍全層，窪裡能演的是村口那一端；台詞（strings/dialogue.js）演的就是這一端 ---
  ok('[作息] 奧倫四個時段都在村口到村內這一段（村口分派／要去交貨／回程最後一個／村口領燈油）', (() => {
    const lane = {x0: HL.xc - 12, x1: HL.xc + 14, z0: HL.hz0 - 16, z1: HL.hz0 + 12};
    return PHASES.every(p => inRect(st('oren', p), lane));
  })());
  ok('[作息] 奧倫擔子的用法分得開：分派挑夫與領燈油時放下，要去交貨與回程挑貨時在肩上', (() => {
    const pose = p => st('oren', p).pose;
    return pose('long_dusk_first') === 'ready' && pose('full_night') === 'ready' &&
      pose('direct_noon') === 'laden' && pose('long_dusk_second') === 'laden';
  })());
  ok('[作息] 奧倫回程那一站面向村內，其餘三站面向村口（走在隊伍最後、停下）', (() => {
    const s = st('oren', 'long_dusk_second');
    return Math.abs(s.yaw) < 1e-9 && ['long_dusk_first', 'direct_noon', 'full_night'].every(p => Math.abs(Math.abs(st('oren', p).yaw) - Math.PI) < 1e-9);
  })());
  ok('[作息] 進窪的落點旁沒有人擋著（玩家一進來不會卡在奧倫身上，也不會立刻彈出對話）', (() => {
    const drop = {x: HL.xc, z: HL.hz0 - 4};
    return PHASES.every(p => gap(st('oren', p), drop) > 7.5);   // LAYOUT.rearm
  })());

  // --- walking rule: short and in sight walks, the rest is taken off screen ---
  ok('[作息] 看得見的短距離才用走的，跨街的長距離在鏡頭外換位（60 倍速時一個時段只有約 35 秒）',
    walks(10, 20) && !walks(WALK.maxWalk + 1, 20) && !walks(10, WALK.maxSee + 1) && WALK.speed > 0.5 && WALK.speed < 2.5);
  ok('[作息] 每個人相鄰時段之間不是整天不動：四人至少各有一次換位', (() => {
    return NPC_IDS.every(id => PHASES.some((p, i) => gap(st(id, p), st(id, PHASES[(i + 1) % 4])) > 1));
  })());
  ok('[作息] 沒有站位落在實心屋身或牆裡（燈籍所、脊上旅店、榨油坊的屋身，茶屋的兩道側牆；茶屋本身是敞的，站進去才對）', (() => {
    const t = RL.reserved.tea, pad = b => ({x0: b.x0 - 0.3, x1: b.x1 + 0.3, z0: b.z0 - 0.3, z1: b.z1 + 0.3});
    const solid = [RL.reserved.register, RL.reserved.inn, RL.reserved.oil].map(pad)
      .concat([t.x0, t.x1].map(x => ({x0: x - 0.4, x1: x + 0.4, z0: t.z0, z1: t.z1})));   // the teahouse has posts and two side walls, no body
    return all.filter(({id}) => id !== 'oren').every(({s}) => !solid.some(b => inRect(s, b)));
  })());
  ok('[作息] 沒有人站進走不進去的地方（巨柱柱腳、塔身：terrain.walkBlocked）',
    all.every(({s}) => !T.walkBlocked(s.x, s.z, S)));
  // --- HentaiP 的試玩回報（PR #861）：換站的路線不可以穿過家具 ---
  ok('[作息] 沒有人站在家具裡：長桌、木板、兩張櫃檯、茶屋九桌、攤位都是實心的（同一份 furniture()，場景拿它擋人）',
    F.all.length === 4 + 9 + RL.stalls.length && all.every(({s}) => !blocked(s, s, F.all)));
  ok('[作息] 每一段「走得到、看得見」的換站路線都不穿過家具：瑪瑞繞過自己的櫃檯、薇拉繞過長桌、裴妮走茶屋走道', (() => {
    for (const id of NPC_IDS) for (let i = 0; i < PHASES.length; i++){
      const a = st(id, PHASES[i], 0.999), b = st(id, PHASES[(i + 1) % PHASES.length], 0), d = gap(a, b);
      if (d < 0.05 || !walks(d, 0)) continue;              // 0: the player is right there, so this is the walked case
      let from = a;
      for (const leg of legTo(a, b, F.all)){ if (blocked(from, leg, F.all)) return false; from = leg; }
    }
    return true;
  })());
  ok('[作息] 瑪瑞與薇拉那兩段真的多了轉折點（不是因為路線短才剛好沒撞到）', (() => {
    const m = legTo(st('marrie', 'long_dusk_first'), st('marrie', 'direct_noon'), F.all);
    const v = legTo(st('vela', 'long_dusk_second'), st('vela', 'full_night'), F.all);
    return m.length === 2 && v.length === 3;
  })());
  ok('[作息] 轉折點只在真的擋路時才用：裴妮沿掛鉤一盞一盞挪位時，不會每挪一盞就折回走道', (() => {
    for (let k = 0; k < 7; k++){
      const s = st('penny', 'long_dusk_second'), a = {...s, x: P.lampX[k]}, b = {...s, x: P.lampX[k + 1]};
      if (legTo(a, b, F.all).length !== 1) return false;
    }
    return true;
  })());

  // every place a person can be settled: four phases, and for Penny each of the eight lamps
  const spots = id => PHASES.flatMap(p => st(id, p).row ? st(id, p).row.map(x => ({...st(id, p), x})) : [st(id, p)]);
  const clear = (from, path) => path.every((q, i) => !blocked(i ? path[i - 1] : from, q, F.all));
  // only what retarget() would walk: a longer move (Vela to the market, ~96 m) is placed, not walked
  const safe = (from, to, ...walking) => !walks(gap(from, to), 0) || clear(from, legTo(from, to, F.all, ...walking));
  ok('[作息] 任意兩個時段之間（不只相鄰；裴妮含每一盞燈）的路線都不穿過家具', NPC_IDS.every(id =>
    spots(id).every(a => spots(id).every(b => safe(a, b)))));
  ok('[作息] 走到一半又跳時段：從路上任何一點改走別的地方，也不穿過家具', NPC_IDS.every(id =>
    spots(id).every(a => spots(id).every(b => {
      if (!walks(gap(a, b), 0)) return true;
      const path = legTo(a, b, F.all);
      let from = a;
      return path.every((to, i) => {
        const n = Math.ceil(gap(from, to) / 0.5), a0 = from;
        from = to;
        for (let k = 0; k < n; k++){
          const pos = {x: a0.x + (to.x - a0.x) * k / n, z: a0.z + (to.z - a0.z) * k / n};
          if (!spots(id).every(c => safe(pos, c, path.slice(i)))) return false;
        }
        return true;
      });
    }))));
  // Penny's second dusk from the counter, held up (not walking, clock running) from `from` to `to`; at 60x a phase minute is a real second
  const lampWalk = (from = 0, to = 0, t0 = 0) => {
    const c = st('penny', 'direct_noon'), rig = {pos: {x: c.x, z: c.z}, st: c, leg: null};
    const dt = 0.05, T1 = S.phases[2].min, stood = [0, 0, 0, 0, 0, 0, 0, 0], order = [];
    let z = c.z, back = false;
    for (let t = t0; t < T1; t += dt){
      retarget(rig, stationAt(R, 'penny', 'long_dusk_second', t / T1, rig.late), F.all, 0);
      if (rig.leg){ if (t < from || t >= to) walkStep(rig, WALK.speed * dt); }
      else { const i = rig.st.step; if (!stood[i]) order.push(i); stood[i] += dt; }
      if (rig.pos.z > z + 1e-9) back = true;
      z = rig.pos.z;
    }
    return {back, order: order.join(), stood, rig};
  };
  ok('[作息] 裴妮從櫃檯出發（60 倍速）依序在八盞燈前都站得到至少 1 秒，走道上不折返', (() => {
    const w = lampWalk(0);
    return !w.back && w.order === '0,1,2,3,4,5,6,7' && w.stood.every(s => s >= 1);
  })());
  ok('[作息] 面板跳進長昏（後）（開場後 BLEND_MIN 分才出發）：裴妮照樣依序站到八盞燈、每盞至少 0.5 秒、不折返', (() => {
    const w = lampWalk(0, 0, BLEND_MIN);
    return !w.back && w.order === '0,1,2,3,4,5,6,7' && w.stood.every(s => s >= 0.5);
  })());
  ok('[作息] 快收場才出發（f = 0.9）：第一盞的等待有上限，她往最後一盞走，不會卡在第一盞', (() => {
    const w = lampWalk(0, 0, 0.9 * S.phases[2].min), {st: end, pos} = w.rig;
    return end.step === 7 && [end.x, end.z, pos.x, pos.z].every(Number.isFinite) &&
      st('penny', 'long_dusk_second', 0.7).step > 0 && stationAt(R, 'penny', 'long_dusk_second', 0.7, 0.5).step > 0;   // uncapped, the hold passes 0.7
  })());
  ok('[作息] 在走道上被耽擱、燈已換了幾盞才走：裴妮只改終點，不從第一個轉折點重走', (() => {
    const w = lampWalk(8, 30);   // 8 s in she is in the aisle; by 30 s the row has moved on
    return !w.back && w.order.endsWith('7');
  })());

  // walk a → b until `until`, turn to c for a second, turn back to b: from then on she never steps back the way she came (+z)
  const backAndForth = (a, b, c, until) => {
    const rig = {pos: {x: a.x, z: a.z}, st: a, leg: null}, step = WALK.speed * 0.05;
    retarget(rig, b, F.all, 0);
    for (let i = 0; rig.leg && !until(rig.pos) && i < 2000; i++) walkStep(rig, step);
    retarget(rig, c, F.all, 0);
    for (let i = 0; rig.leg && i < 20; i++) walkStep(rig, step);
    retarget(rig, b, F.all, 0);
    let z = rig.pos.z, back = 0;
    for (let i = 0; rig.leg && i < 2000; i++){ walkStep(rig, step); back += Math.max(0, rig.pos.z - z); z = rig.pos.z; }
    return back < 1e-9 && !rig.leg && gap(rig.pos, b) < 1e-9;
  };
  ok('[作息] 裴妮走到走道中段時 長昏（後）→全夜→長昏（後）：不走回走道頂端，照樣走到燈前',
    backAndForth(st('penny', 'direct_noon'), st('penny', 'long_dusk_second'), st('penny', 'full_night'), p => p.z <= P.tea.z0 + 6));
  ok('[作息] 薇拉走在兩個轉折點之間時改去全夜又改回長昏（前）：不折回靠木板那一個轉折點', (() => {
    const a = st('vela', 'long_dusk_second'), b = st('vela', 'long_dusk_first'), [v0, v1] = b.via;
    return backAndForth(a, b, st('vela', 'full_night'), p => Math.abs(p.x - v0.x) < 0.1 && p.z < (v0.z + v1.z) / 2);
  })());

  ok('[作息] 查不存在的人或時段會直接報錯，不會靜靜給一個假站位', (() => {
    let a = false, b = false;
    try { stationAt(R, 'nobody', 'direct_noon'); } catch { a = true; }
    try { stationAt(R, 'vela', 'midnight'); } catch { b = true; }
    return a && b;
  })());
}
