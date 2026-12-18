# floor-007 量測與技法清單（2026-12-18，Draft）

## 火龍量測（先量後調，本票不改數值）
- Boss HP 4000（4 條 × 1000，boss-aghyellr.js MAX_HP）。
- 玩家普攻 95／下、冷卻 450ms → 理論 DPS ≈ 211，全命中需 43 下 ≈ 19 秒站樁；劍技 1.6x、低頭頭部 1.75x。
- 進傷：吐息 85（抗火 tier1.0 → 43）、爪 160、尾 190、狂怒尾 210、俯衝 230；玩家 HP 1000 → 無抗火吃 4–12 下死。
- 判讀：難打主因不是 HP（43 下合理），是進傷高＋命中窗口短；調參建議先量實機命中率與死亡次數，再決定降進傷或拉長空檔，本票只量測不調。

## calls 合批
- 實機基線（uyu/Muse 回報）：大廳約 1,136、主場景 763；文件預算風景 <120、戰鬥 <150。
- 已有白名單靜態合併（分格 BufferGeometry 合併＋同幾何 InstancedMesh）；本票擴大：格 45→90m、MIN_GROUP 4→2、MIN_INST 8→4、大件門檻半徑 14→22、白名單加 facade/beach/arenaSand，排除根加 audience/palms 群組（palm/banner/crystal 材質物件全在排除根內，加白名單為死碼，故不加）。
- 未實機量測新 calls；合併前須實機讀 __F007_PERF__ 對照 763，目標 100–150，未達標再擴 otherMaterial 靜態件。

## 技法清單（只搬技法，不提來源專案名）
- 靜態分格合併：同材質小件按空間格烘世界座標合 BufferGeometry，保 frustum culling。
- 同幾何重複件 InstancedMesh 分格，computeBoundingSphere＋matrixAutoUpdate=false。
- 距離裁切：合併格中心距鏡頭超門檻隱藏，低頻判定。
- 類別診斷：合併前後按材質類別計 meshes/tris，console 輸出對照。
- 靜態陰影 autoUpdate=false，機關/日夜才刷新。
- renderer.info.autoReset=false 手動 reset，量測含後處理 pass。
- FPS 逐級降檔遲滯：後處理→陰影減半→像素比，恢復不用重整。

## 效能技法入 code（2026-12-18 補完）
底檔已有（非本票新增，不重複宣稱）：FPS 逐級降檔遲滯、像素預算動態解析度
（pixelBudgetCap）、合併格距離裁切 340m、靜態陰影 autoUpdate=false、
renderer.info.autoReset=false、類別診斷、ACES。
本票新增入 code：
- raycast 粗篩：點擊拾取先以世界包圍球對射線距離篩除不可能命中者，
  再做三角形級 intersect；raycaster.far=220。包圍球未穿過者不可能命中，
  結果等價、優先序不變。
- 幀預算佇列：裁切判定與 LOD 切換經 frameJobs 分攤，每幀最多 3 job / 2ms，
  裁切判定每 job 16 格，不集中同一幀。
- 距離 LOD（逐物件鏡頭距離，遲滯 180/160m）：水晶燈與火盆火焰遠距隱藏、近距恢復；
  不碰互動/碰撞/地標。
- 陰影相機 texel 對齊：陰影焦點量化 0.25m 網格，邊緣不爬行。
- 指數阻尼：鐵盤/籠門 lerp 改 1-exp(-k·dt)，幀率無關。
- 合併屬性精簡：材質無貼圖不帶 uv、無 vertexColors 不帶 color。
- InstancedMesh computeBoundingSphere()（規格要求）。
不適用（明寫理由）：
- vertex welding：合併件多為程序化低面數幾何，焊接收益小且可能改變
  硬邊法線觀感；待實機 tris 壓力證據再評估。
- octree/BVH：點擊拾取已粗篩至個位數物件，碰撞走既有圓體/AABB，
  實體量未達引入門檻。
- bloom 預設開、霧/Mie：規格為選擇性 bloom，效能預算下不預設開。
- voxel/transvoxel：地形非 voxel 分塊，無 LOD 接縫問題。
未驗：新 calls/FPS/實機觀感未量，須實機讀 __F007_PERF__ 對照基線 763。

![measurement](measurement-20261218.svg)
