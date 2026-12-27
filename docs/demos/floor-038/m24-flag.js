// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M24 城內配置的開關（純函式）。human_reviewed: false
// 主網址（m13=city、art=17、mouth=1、land=20、road=21、view=walk｜fly、city 未關、count 未給或 189）預設開；plan=0 回到七層階地與 259 棟。
// ?qa=8／10 依同一條件判斷，方便在新舊配置各跑一次；其他入口（鳥瞰、count=36／72、較低的 art、不帶 road=21）都不啟用，也不載入 m24-* 其餘檔案。
export function plan24(q) {
  const g = (k) => q.get(k);
  return g('plan') !== '0' && g('city') !== '0' && g('m13') === 'city' && g('art') === '17' && g('mouth') === '1' && g('land') === '20' && g('road') === '21' && (g('view') === 'walk' || g('view') === 'fly') && (!q.has('count') || g('count') === '189') && g('n15') !== 'rock' && g('n15') !== 'veg';
}
