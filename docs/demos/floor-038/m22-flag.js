// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M22 城外規劃的開關（純函式）。human_reviewed: false
// 主網址（m13=city、art=17、mouth=1、land=20、road=21、view=walk｜fly）預設開；out=0 回到改動前。
// 沿路模組、草地或植被被手動關掉時（kit=0、grass=0、veg=0）也不啟用，因為農路著色與樹草都接在它們上面。
// 其他入口（鳥瞰、較低的 art、不帶 road=21、qa=8／10）一律不啟用，也不載入 m22-* 其餘檔案。
export function out22(q) {
  const g = (k) => q.get(k);
  return g('out') !== '0' && g('m13') === 'city' && g('art') === '17' && g('mouth') === '1' && g('land') === '20' && g('road') === '21' && g('kit') !== '0' && g('grass') !== '0' && g('veg') !== '0' && (g('view') === 'walk' || g('view') === 'fly') && (!q.has('qa') || ['21', '22', '24'].includes(g('qa')));
}
