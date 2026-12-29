// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M23 主城與山洞美術的開關（純函式，不依賴 three）。human_reviewed: false
// 預設開啟條件：全城模式的完整美術入口（view=walk｜fly、m13=city、art=17、mouth=1、land=20、road=21）；網址加 city=0 回到改動前，city=23 與預設相同。
// 其他入口（鳥瞰、較低的 art、不帶 road=21、m13=1／base）一律不啟用，也不會載入 m23-*.js 的其餘檔案。
export function city23(q) {
  const g = (k) => q.get(k);
  return g('city') !== '0' && g('m13') === 'city' && g('art') === '17' && g('mouth') === '1' && g('land') === '20' && g('road') === '21' && (g('view') === 'walk' || g('view') === 'fly') && (!q.has('qa') || g('qa') === '21' || g('qa') === '24' || g('qa') === '22');
}
