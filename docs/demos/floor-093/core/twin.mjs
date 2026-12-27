// 材質的分身。同一個材質同時給「蒙皮、實例、一般」不同種類的網格用，three.js 每畫一個就要重查一次該用哪支著色器，每格都查（2026-12-25：每個居民、每具空甲各兩次）。
// 給其中一種一份分身就不必：貼圖、uniform 都是同一份，外觀一樣，之後改 uniform 也一起變。
// 直接改在材質身上的欄位（color、opacity…）不會跟著變，那種材質不要用
export function twin(material) {
  const copy = material.clone();
  copy.onBeforeCompile = material.onBeforeCompile;
  copy.customProgramCacheKey = material.customProgramCacheKey;
  return copy;
}
