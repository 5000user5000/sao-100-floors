// 第 34 層生態狀態機 — 2D 告示板與 3D 哨站鎮共用純函數模組
// ai_assisted: true | ai_role: 人類層主定生態狀態機，AI 協助實作，待層主逐字審校 | human_curator: @jacky013579
// 參數對齊 floors/floor-034/environment.yaml 的 ecology 段：
// growth_rate 0.08、harvest_per_kill 0.02、migration_threshold 20、
// migration_rate 0.15、rest_rotation_growth_multiplier 2.0、growth_floor_pop 6.0
// 設計意圖（規格原文，勿「修正」）：growth = growth_rate * max(pop, growth_floor_pop)
// * (1 - pop/100)；growth_floor_pop 為鄰區個體滲入的最低回復，指數歸零不永久滅絕、
// 休獵下以週計回升。改成 pop*growth_rate 會讓歸零區永遠 0（2026-12-25 外部審查
// 曾誤報此項，模擬證實去 floor 後崩落恢復 d28 仍 0.0，現行 d28=64.4）。
export const PARAMS = {
  growthRate: 0.08,
  harvestPerKill: 0.02,
  migrationThreshold: 20,
  migrationRate: 0.15,
  restGrowthMultiplier: 2.0,
  growthFloorPop: 6.0
};
export const ZONE_DEFS = [
  { id: "A", name: "A 區・疏林", compass: "西北", level: "Lv.46–47", init: 62, adjacent: ["B"], defaultKills: 85, noHunting: false, holder: "獸道守望會" },
  { id: "B", name: "B 區・獸道草原", compass: "北", level: "Lv.46–48", init: 68, adjacent: ["A", "C"], defaultKills: 90, noHunting: false, holder: "獸道攻略團" },
  { id: "C", name: "C 區・溪谷", compass: "東北", level: "Lv.47–49", init: 44, adjacent: ["B", "E"], defaultKills: 80, noHunting: false, holder: "獸道攻略團" },
  { id: "D", name: "D 區・岩脊", compass: "西南", level: "Lv.48–50", init: 55, adjacent: ["E"], defaultKills: 80, noHunting: false, holder: "散人配額" },
  { id: "E", name: "E 區・古森邊緣", compass: "南", level: "Lv.49–50", init: 71, adjacent: ["C", "D"], defaultKills: 0, noHunting: true, holder: "禁獵緩衝帶" }
];
export const BANDS = [
  { min: 70, key: "over", label: "繁盛", color: "#e0a458" },
  { min: 40, key: "stable", label: "穩定", color: "#8fbf6f" },
  { min: 20, key: "depleted", label: "枯竭", color: "#e3d264" },
  { min: 0, key: "collapsed", label: "崩落", color: "#eda08d" }
];
export function bandOf(pop) { return BANDS.find(b => pop >= b.min); }
export function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

export function createEcologyState() {
  const state = { day: 0, pop: {}, kills: {}, rest: {} };
  for (const z of ZONE_DEFS) {
    state.pop[z.id] = z.init;
    state.kills[z.id] = z.defaultKills;
    // rest = 輪休休獵決議（同時最多一區、pop<40 才可啟用、獸王路線 rest 判定），
    // 與 E 區 noHunting 禁獵緩衝是不同語意：E 區獵壓鎖 0、違規另行記錄，
    // 不可預設 rest=true，否則獸王路線永遠 rest、其他區無法休獵、E 生長還 ×2。
    state.rest[z.id] = false;
  }
  return state;
}

/* 純函數結算：輸入 {pop, kills, rest} 三個以 zone id 為鍵的物件，
   回傳 {pop: 新指數, flows: [{from,to,amount}], collapsed: [zoneId]} */
export function settleDay(pop, kills, rest) {
  const inter = {};
  for (const z of ZONE_DEFS) {
    const growth = PARAMS.growthRate * Math.max(pop[z.id], PARAMS.growthFloorPop) * (1 - pop[z.id] / 100)
      * (rest[z.id] ? PARAMS.restGrowthMultiplier : 1);
    const harvest = rest[z.id] ? 0 : kills[z.id] * PARAMS.harvestPerKill;
    inter[z.id] = pop[z.id] + growth - harvest;
  }
  const delta = {}; ZONE_DEFS.forEach(z => { delta[z.id] = 0; });
  const flows = [];
  for (const z of ZONE_DEFS) {
    if (inter[z.id] < PARAMS.migrationThreshold && !rest[z.id]) {
      // migration_out = migration_rate * 中間值（規格原文；中間值 <20 故單日 <3 點）。
      // 下行 min 為防禦性上限（rate<1 時恆等於 rate*inter，非全量送出）；
      // inter<=0 時 out=0 不遷徙。
      let out = PARAMS.migrationRate * Math.max(inter[z.id], 0);
      out = Math.min(out, Math.max(inter[z.id], 0));
      if (out <= 0) continue;
      const share = out / z.adjacent.length;
      delta[z.id] -= out;
      for (const n of z.adjacent) {
        delta[n] += share;
        flows.push({ from: z.id, to: n, amount: share });
      }
    }
  }
  const next = {};
  for (const z of ZONE_DEFS) next[z.id] = clamp(inter[z.id] + delta[z.id], 0, 100);
  const collapsed = ZONE_DEFS.filter(z => next[z.id] < PARAMS.migrationThreshold).map(z => z.id);
  return { pop: next, flows, collapsed };
}

/* 獸王路線判定（boss.md 第 3 節，優先序寫死） */
export function bossRoute(pop, rest) {
  if (ZONE_DEFS.some(z => pop[z.id] < PARAMS.migrationThreshold))
    return { key: "assault", label: "獸王路線：強攻（assault）— 有獵區崩落，覆寫一切" };
  if (ZONE_DEFS.some(z => rest[z.id]))
    return { key: "rest", label: "獸王路線：休獵（rest）— 無崩落且休獵決議生效中" };
  return { key: "drive", label: "獸王路線：驅趕（drive）" };
}

const SENSORY = {
  A: ["獸騷味蓋過松脂，菁英開始巡獵。", "疏林先安靜下來，只剩松濤。"],
  B: ["蹄聲成片，菁英開始巡獵獸道。", "草原蹄聲消失，只剩風過草莖。"],
  C: ["水邊獸鳴密集，銀背水鹿可能現身。", "先聽不見水邊獸鳴，只剩水聲。"],
  D: ["岩脊熱風裡獸騷濃重，菁英巡獵全境。", "碎石聲停了，岩脊只剩熱風。"],
  E: ["樹脂甜香與獸騷最濃，守望猿巡邏密度最高。", "古森獸鳴抽掉，只剩樹冠摩擦聲。"]
};
export function describeSettle(result, prevPop, pop) {
  const parts = [];
  if (result.flows.length) {
    const seen = {};
    for (const f of result.flows) {
      const k = f.from + "→" + f.to;
      if (f.amount >= 0.05) seen[k] = (seen[k] || 0) + f.amount;
    }
    if (Object.keys(seen).length)
      parts.push("遷徙：" + Object.keys(seen).map(k => k + " 區 " + seen[k].toFixed(1)).join("、"));
  }
  for (const z of ZONE_DEFS) {
    const p = pop[z.id], prev = prevPop[z.id];
    if (p >= 70 && prev < 70) parts.push(z.id + " 區進入繁盛：" + SENSORY[z.id][0]);
    else if (p < 20 && prev >= 20) parts.push(z.id + " 區跌入崩落：" + SENSORY[z.id][1]);
  }
  if (result.collapsed.length) {
    parts.push("崩落警示：" + result.collapsed.join("、") +
      " 區指數跌破 20，獸群沿獸道遷徙（鄰接哨站鎮的區衝擊鎮外護欄線、觸發守鎮事件）；停權依獵壓分帳歸因判定，未登記獵壓造成者持有者不連帶。");
  }
  return parts;
}
