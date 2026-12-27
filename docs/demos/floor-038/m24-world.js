// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M24 城內配置：接進 M8／M10 的世界數學（不依賴 three，Node 可載入）。human_reviewed: false
// 開關見 m24-flag.js（plan=0 關閉）。
// installPlan(D) 回傳一份「門面」M10：欄位與 m10-world 相同，但量體、地面、視點換成新配置；原模組不改。失敗時丟例外，由 m3.js 接住並沿用原 M10。
import { makePlan, M13R } from './m24-plan.js';

export const KEEP = /^(h39|h40|h41|h42|h49|h50|h51|h51y|h52|h59|h60|h61|h62|rock[LR]|pier\d+)$/; // 沿用的量體：工坊街 12 棟＋院落、洞口兩側岩肩、引水道墩

export function installPlan({ W1, W2, M8, M10 }, o = {}) {
  const { fromC, toC, CITY, CAVE, cityFloor, caveHW, bearingTo } = W2, U0 = CAVE.u0, t0 = Date.now();
  let kept = M10.SOL.filter((s) => KEEP.test(s.id)), P = makePlan(W2, kept), plainErr = null;
  if (o.plain) try { const n = o.plain(P, W2); if (n.stat26.plain < 300) throw new Error(`平原只排出 ${n.stat26.plain} 棟`); P = n; kept = kept.filter((s) => s.kind !== 'pier'); } catch (e) { plainErr = String(e && e.message ? e.message : e); console.warn('[M26] 平原重排失敗，沿用 M24 的平原', e); } // M26：只換平原（plain=0 關閉）；洞內沿用同一份
  if (P.stat.lots < 300) throw new Error(`配置只排出 ${P.stat.lots} 棟`);
  const SOL = [...kept, ...P.lots.map((L) => ({ id: L.id, name: L.name || (L.kind === 'shop' ? '店舖' : '住宅'), kind: L.kind, u0: L.u0, u1: L.u1, v0: L.v0, v1: L.v1, g: L.g, h: L.h, y1: L.g + L.h + L.roof, tier: L.zone === 'plain' ? null : 0, tone: ((L.c[0] * 7.13 + L.c[1] * 3.7) % 1 + 1) % 1, roof: L.roof, lot: L }))];
  const TREES = P.trees.map((t, i) => ({ id: `tree${i}`, name: '樹', kind: 'tree', u0: t.u - 0.7, u1: t.u + 0.7, v0: t.v - 0.7, v1: t.v + 0.7, g: t.g, h: t.h, y1: t.g + t.h, tier: null, tone: t.tone, roof: 0, ...(t.cr ? { cr: t.cr, lift: t.lift } : {}) }));
  SOL.push(...TREES);

  const CHECK = [[-11.4, 8.9, 1.15], [-11.4, -8.9, 1.15], [-14.6, 9.1, 0.9], [-13.8, 9.7, 0.9], [-14.3, -9.3, 0.9], [-13.5, -9.9, 0.9], [-13.4, 11.9, 0.9], [-13, 12.9, 0.9], [-9.6, -13.7, 0.9], [-9.6, -12.7, 0.9], [-9, 12.8, 0.7], [-9, 14, 0.7], [-13.6, 6.85, 0.5], [-13.6, -6.85, 0.5], [-9, 7.6, 0.8], [-9, -7.6, 0.8], [-7.9, 6.75, 0.45], [-7.9, -6.75, 0.45]];
  const inside = (u, v) => u > 0 && u < U0 && Math.abs(v) < CITY.wallV - 3.6;
  function blockedUV(u, v) {
    const av = Math.abs(v);
    if (u < -7 || u > 540 || av > 304) return false;
    if (u >= U0 - 1.5) {
      if (av >= 300) return false;
      const uu = Math.max(u, U0 + 0.01);
      if (uu > P.UB || av >= P.half(uu) || P.clearance(uu, v) < P.MINH) return true;
      return !!P.lotAt(u, v) || P.propAt(u, v);
    }
    if (av > CITY.wallV + 3.6) return false;
    if (u > -3.6 && u < 3.6 && av > 5.4) return true; // 城牆與門樓：與 m10-world 相同
    if (u > -6.6 && u < 6.6 && av > 5.4 && av < 17.6) return true;
    if (u >= 0 && av > CITY.wallV - 3.6) return true;
    if (u < 0) return CHECK.some((c) => Math.hypot(u - c[0], v - c[1]) < c[2]); // 檢查點擺設：只擋落在通道 |v|<6.3 之外的實物
    return (!P.plain && M10.inPool(u, v)) || !!P.lotAt(u, v) || P.propAt(u, v);
  }
  const inBox = (x, n) => x < -2300 && x > -3120 && n > -200 && n < 570;
  const ground = (x, n) => { if (!inBox(x, n)) return null; const [u, v] = toC(x, n), av = Math.abs(v); if (u < 0 || u > 534) return null; if (u < U0) return av <= 250 ? cityFloor(u) : null; return av < caveHW(u) + 6 ? P.ground(u, v) : null; };
  const near = (u, v) => { let b = null, d = 6; for (const s of P.streets) for (let i = 1; i < s.P.length; i++) { const a = s.P[i - 1], c = s.P[i], x = c[0] - a[0], y = c[1] - a[1], t = Math.max(0, Math.min(1, ((u - a[0]) * x + (v - a[1]) * y) / (x * x + y * y || 1))), e = Math.hypot(u - a[0] - t * x, v - a[1] - t * y) - s.h; if (e < d) { d = e; b = s; } } return d < 1.5 ? b : null; };
  function where(x, n) {
    if (!inBox(x, n)) return null;
    const [u, v] = toC(x, n); if (u < -7 || u > 530 || Math.abs(v) > 250) return null;
    if (u >= U0) { const c = P.courts.find((q) => ((u - q.c[0]) / q.ru) ** 2 + ((v - q.c[1]) / q.rv) ** 2 < 1), s = P.stairAt(u, v); return `洞內城・${c ? c.n : s ? s[0].n : P.regionAt(u, v).name}（+${P.ground(u, v).toFixed(0)}）`; }
    const q = P.squares.find((k) => (k.r ? u > k.r[0] && u < k.r[1] && v > k.r[2] && v < k.r[3] : Math.hypot(u - k.c[0], v - k.c[1]) < k.rad)), s = q ? null : near(u, v), ar = !q && !s && P.areas ? P.areas.find((k) => u > k.r[0] && u < k.r[1] && v > k.r[2] && v < k.r[3]) : null;
    return `科里基昂外城・${q ? q.n : s ? s.name : ar ? ar.n : u < 0 ? '城門' : u > M13R[0] && u < M13R[1] && v > M13R[2] && v < M13R[3] ? '工坊街' : '街坊'}`;
  }

  // ---------------------------------------------------------------- 導覽
  const uvs = (a) => a.map(([u, v]) => fromC(u, v)), ST = (n) => P.streets.find((s) => s.name === n).P;
  const via = (n, a, b) => { const S = Array.isArray(n) ? n : ST(n), at = (p) => { let k = 0, d = 1e9; S.forEach((q, i) => { const e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; k = i; } }); return k; }, i = at(a), j = at(b), out = S.slice(Math.min(i, j), Math.max(i, j) + 1); return i <= j ? out : out.reverse(); };
  const ln = (a, b) => via(P.lanes.map((s) => [Math.min(...s.P.map((q) => Math.hypot(q[0] - a[0], q[1] - a[1]))) + Math.min(...s.P.map((q) => Math.hypot(q[0] - b[0], q[1] - b[1]))), s.P]).sort((x, y) => x[0] - y[0])[0][1], a, b); // 沿洞內小路的一段
  const main = via('主道', [0, 0], [244, 0]);
  const UP = [[254, 0], [259.5, 0], [270, 0], [300, -6], [330, -6], [345, -4], [349.7, -5.4], [349.7, -41], [355.6, -44], [361.8, -43], [361.8, -7.4], [368, -6.6], [385, -4], [404, -6], [410.8, -8.4], [410.8, -39.8], [416.5, -40], [436, -24], ...ln([437, 10], [456, 8]), [457, 2], [460.8, 1.6], [460.8, 33.8], [468, 33.8], [480, 14]];
  const LF = [[270, 0], [271, -50], [271.4, -90], [280, -96.9], [303.8, -96.9], [303.8, -103], [301.4, -124], [311.6, -127], [310.6, -146.9], [287.2, -146.9], [287.2, -153], ...ln([288, -178], [348, -157]), [350.9, -155.4], [350.9, -182.8], ...ln([356, -186], [380, -190]), ...ln([380, -190], [381, -112]), [368, -122.2], [361.9, -122.2], [361.9, -147.6], [355.4, -146], [355, -120], [355, -86], [355.5, -44], [349.7, -41], [349.7, -5.4], [344, -4], [330, -6], [300, -6], [270, 0]];
  const RT = [[270, 0], [271, 50], [271.4, 90], [285, 96.4], [308.8, 96.4], [308.8, 102], [306.4, 126], [291, 129], [289.4, 146.9], [312.8, 146.9], [312.8, 152], ...ln([311, 184], [348, 158]), [350.9, 156.4], [350.9, 183.8], ...ln([356, 187], [380, 190]), ...ln([380, 190], [382, 112]), [368, 122.2], [361.9, 122.2], [361.9, 147.6], [355.4, 146], [355, 120], [355, 87], [355.5, 44], [349.7, 41], [349.7, 5.4], [344, 4], [330, 6], [300, 6], [270, 0]];
  const PL = P.plain ? [[-20, 0], ...via('主道', [0, 0], [64, 0]), ...via('宅邸南街', [64, -12], [65, -198]), ...via('西一街', [64, -197], [116, -197.5]), ...via('井亭街', [117, -198], [116, -137]), ...via('引水道街', [118, -137.5], [203, -199]), ...via('水岸街', [201, -198], [200, -12]), ...via('水岸街東段', [200, 12], [201, 104]), ...via('水岸街東段', [201, 104], [200, 128]), ...via('工坊西巷', [200, 129], [160, 129.5]), ...via('工匠斜街', [149, 130], [130, 72]), [124, 60], ...via('車馬斜街', [112, 56.5], [62, 36]), ...via('東橫街', [63, 40], [65, 200]), ...via('東四街', [64, 199.5], [116, 199]), ...via('市場街', [117, 200], [115, 12]), ...via('主道', [115, 0], [0, 0]), [-20, 0]] : [[-20, 0], ...via('主道', [0, 0], [61, 0]), ...via('水池北街', [61, -8], [64, -100]), ...via('井亭縱街', [64, -100], [186, -80]), ...via('西北街', [186, -80], [200, -150]), ...via('西縱街', [200, -150], [241, -164]), ...via('洞前橫街左', [241, -164], [236, -8]), ...via('洞前橫街右', [236, 8], [243, 78]), ...via('市場縱街', [243, 78], [190, 62]), ...via('東北街', [190, 62], [196, 121]), ...via('工坊街西巷', [196, 121], [160, 175.5]), ...via('東縱街', [164, 175.5], [117, 166]), ...via('市場街', [117, 166], [112, 6]), ...via('主道', [110, 6], [0, 0]), [-20, 0]];
  const TOURS = [
    { id: 'plan-main', name: 'M24 主路線：城門→主道→洞前廣場→入洞階→中央低台→大階梯→橫台→上台→匠人頂', pts: uvs([[-20, 0], ...main, ...UP]) },
    { id: 'plan-left', name: 'M24 左側平台一圈：中央低台→左二→左三→橫台→左岩棚→大階梯→中央低台', pts: uvs(LF) },
    { id: 'plan-right', name: 'M24 右側平台一圈：中央低台→右二→右三→橫台→右岩棚→大階梯→中央低台', pts: uvs(RT) },
    { id: 'plan-plain', name: P.plain ? 'M26 平原一圈：城門→宅邸區→水渠斜街→蓄水池廣場→樹蔭廣場→工坊前→工匠斜街→市場→車馬斜街→東區公園→市場街→城門' : 'M24 平原一圈：城門→水池→井亭→樹蔭（西）→洞前→樹蔭（東）→工坊街口→市場→城門', pts: uvs(PL) },
  ];

  // ---------------------------------------------------------------- 視點與安全節點：沿用原編號，換成新配置的位置
  const lot = (id) => P.lots.find((L) => L.id === id), fr = (id, d) => { const L = lot(id); return [L.front[0] + L.out[0] * d, L.front[1] + L.out[1] * d]; };
  const VP = P.plain ? { // M26 平原；洞內兩點不變
    'c-gate': [12, 0, 250, 0, 5, '城門內（主道直望洞口）'], 'c-pool': [54, -36, 30, -66, -2, '第二蓄水池旁'], 'c-guild': [104, 4, 84, -24, 7, '重要建築 11 前（主道）'], 'c-main': [128, 3, 250, 0, 9, '主道中段（洞口視線）'], 'c-market': [113.5, 56.5, 130, 63, 2, '市場廣場'], 'c-hall': [157, -98, 140, -122, 8, '重要建築 6 前（中街）'],
    'c-theater': [195.5, 119, 206, 127, 6, '工坊前小廣場'], 'c-chapel': [196.4, -156, 222, -218, 3, '樹蔭小廣場（望主蓄水池）'], 'c-bath': [...fr('n12', 2), ...lot('n12').c, 8, '重要建築 12 前'], 'c-fore': [226, 0, 300, 0, 10, '洞前廣場（仰看洞城）'], 'c-t1': [280, 5, 370, -10, 10, '中央低台大廣場'], 'c-old': [284, -178.6, 340, -186, 0, '左三老街'], 'c-top': [463.8, 0, 0, 0, -21, '匠人頂回望洞口'],
  } : { // id: [u, v, 看向 u, v, 仰角, 名稱]
    'c-gate': [12, 0, 250, 0, 5, '城門內（主道直望洞口）'], 'c-pool': [34, -30, 200, -200, 6, '水池旁'], 'c-guild': [...fr('guild', 11), ...lot('guild').c, 9, '冒險者公會前'], 'c-main': [128, 3, 250, 0, 9, '主道中段（洞口視線）'], 'c-market': [112.5, 50, 128, 64, 2, '市場廣場'], 'c-hall': [...fr('hall', 9), ...lot('hall').c, 12, '市政廳前'],
    'c-theater': [189.5, 117, 200, 125, 6, '樹蔭小廣場（東）'], 'c-chapel': [195, -154, 214, -143, 16, '禮拜堂與鐘塔'], 'c-bath': [...fr('bath', 4), ...lot('bath').c, 8, '浴場前'], 'c-fore': [226, 0, 300, 0, 10, '洞前廣場（仰看洞城）'], 'c-t1': [280, 5, 370, -10, 10, '中央低台大廣場'], 'c-old': [284, -178.6, 340, -186, 0, '左三老街'], 'c-top': [463.8, 0, 0, 0, -21, '匠人頂回望洞口'],
  };
  const NODE = P.plain ? { c10gate: [12, 0], c10plaza: [34, 0], c10guild: fr('n11', 7), c10central: [98, 5], c10market: [122, 58], c10hall: fr('n6', 3), c10theater: [195.5, 122], c10chapel: [196, -150], c10bath: fr('n12', 2), c10depot: [64.9, 104], c10fore: [234, 0], c10t1: [296, 5], c10t2: [300, -125], c10t3: [300, 184], c10t4: [385, 8], c10t5: [380, 100], c10t6: [437, 6], c10t7: [482, 9] } : { c10gate: [12, 0], c10plaza: [34, 0], c10guild: fr('guild', 6), c10central: [98, 5], c10market: [122, 60], c10hall: fr('hall', 5), c10theater: [192, 121], c10chapel: [196, -150], c10bath: fr('bath', 3), c10depot: [51, 110], c10fore: [234, 0], c10t1: [296, 5], c10t2: [300, -125], c10t3: [300, 184], c10t4: [385, 8], c10t5: [380, 100], c10t6: [437, 6], c10t7: [482, 9] };

  if (o.hook !== false) {
    Object.assign(M8.HOOK, { ground, city: (x, n) => { const [u, v] = toC(x, n); return blockedUV(u, v); }, roof: M10.roof, where });
    M8.EXTRA.tours.push(...TOURS);
    for (const [id, src] of [['town-loop', TOURS[3]], ['town-top', TOURS[0]]]) { const t = M8.EXTRA.tours.find((k) => k.id === id); if (t) { t.pts = src.pts; t.name = src.name; } }
    for (const [id, [u, v]] of Object.entries(NODE)) if (M8.NODES[id]) M8.NODES[id].p = fromC(u, v);
    for (const [id, [u, v, a, b, el, name]] of Object.entries(VP)) { const w = M8.EXTRA.views.find((k) => k.id === id); if (w) Object.assign(w, { p: fromC(u, v), az: bearingTo(fromC(u, v), fromC(a, b)), el, name }); }
    if (P.plain) for (const [id, u, v, a, b, el, name] of [['p26-res', 210.4, -235.5, 230, -212, 3, '主蓄水池・親水廣場'], ['p26-canal', 163, -169.2, 190, -191.5, -3, '水渠斜街'], ['p26-rich', 70.4, -149.4, 100, -150.6, 4, '宅邸區庭園'], ['p26-park', 74, 160, 96, 180, 0, '東區公園']]) M8.EXTRA.views.push({ id, grp: 'M26 平原', name, mode: 'walk', p: fromC(u, v), az: bearingTo(fromC(u, v), fromC(a, b)), el }); // 新視點（不動原有的）
  }
  // 山嘴後的下山道一帶（u<-300、v>262，步行眼高）看不到城：m24-verify 以 12×14 m 格對全城屋頂逐點驗過，城內屋群與平台整組不畫
  const unseen = (x, n, y) => { const [u, v] = toC(x, n); return u < -300 && u > -480 && v > 262 && v < 900 && y < M8.groundY(x, n) + 2.6; };
  const byId = new Map(SOL.map((s) => [s.id, s])), groundUV = (u, v) => (u < U0 ? cityFloor(u) : P.ground(u, v));
  return { ...M10, base: M10, PLAN: P, plainErr, ...(P.plain ? { POOL: P.secondPool.r, PIERS: [], inPool: (u, v) => P.inWater(u, v) } : {}), SOL, BLD: SOL.filter((s) => s.kind !== 'tree' && s.kind !== 'pier'), TREES, TN: o.qa ? M10.TN : 0, RAMPS: o.qa ? M10.RAMPS : [], STAIRS: o.qa ? M10.STAIRS : [], caveGroundUV: (u, v) => P.ground(u, v), groundUV, blockedUV, solidUV: (u, v, pad = 0.4) => { const L = P.lotAt(u, v, pad); return L ? byId.get(L.id) || null : null; }, ground, where,
    tierFront: (k) => (k === 6 ? 463 : M10.tierFront(k)), inCity: inside, unseen, planTours: TOURS, stat24: { ...P.stat, worldMs: Date.now() - t0 } };
}
