// 換下來不再用的零件：從身上拿掉，形狀、貼圖、材質都還給顯示卡。
// 只設 visible = false 的話，載入時照樣會送進顯示卡：庭院裡五顆看不見的人偶頭佔了 10 MB，因此超過上游的貼圖預算（2026-12-25）
export function retire(mesh) {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.material.map?.dispose();
  mesh.material.dispose();
}
