// 畫面上只畫最近的幾隻（view/quality.js 的 beasts.visible）。正在演給人看的（onStage，泥塘對峙的那兩隻）排不進去的話，
// 讓最遠的一隻閒著的讓位；總數不變，正在打人的不讓。
// ranked：由近到遠；回傳畫得到的那幾隻
export function placesFor(ranked, limit) {
  const shown = ranked.slice(0, limit);
  for (const star of ranked.slice(limit)) {
    if (!star.onStage) continue;
    const spare = shown.findLastIndex(one => !one.onStage && !one.isAngry && !one.isComing);
    if (spare >= 0) shown.splice(spare, 1, star);
  }
  return shown;
}
