# floor-007 量測與技法清單（2026-12-18，Draft）

## 火龍量測（先量後調，本票不改數值）
- Boss HP 4000（4 條 × 1000，boss-aghyellr.js MAX_HP）。
- 玩家普攻 95／下、冷卻 450ms → 理論 DPS ≈ 211，全命中需 43 下 ≈ 19 秒站樁；劍技 1.6x、低頭頭部 1.75x。
- 進傷：吐息 85（抗火 tier1.0 → 43）、爪 160、尾 190、狂怒尾 210、俯衝 230；玩家 HP 1000 → 無抗火吃 4–12 下死。
- 判讀：難打主因不是 HP（43 下合理），是進傷高＋命中窗口短；調參建議先量實機命中率與死亡次數，再決定降進傷或拉長空檔，本票只量測不調。

## calls 合批
- 實機基線（uyu/Muse 回報）：大廳約 1,136、主場景 763；文件預算風景 <120、戰鬥 <150。
- 已有白名單靜態合併（分格 BufferGeometry 合併＋同幾何 InstancedMesh）；本票擴大：格 45→90m、MIN_GROUP 4→2、MIN_INST 8→4、大件門檻半徑 14→22、白名單加 facade/beach/arenaSand，排除根加 audience/palms 群組（palm/banner/crystal 材質物件全在排除根內，加白名單為死碼，故不加）。
- 新 calls 已量（見文末深夜補記）：主場景 632–719、大廳 1,125，未達 100–150，室內另設預算。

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
  再做三角形級 intersect；raycaster.far=600（對齊 camera.far，鳥瞰點擊距離可超 220m）。包圍球未穿過者不可能命中，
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
新 calls 已量（見文末深夜補記）；手機 calls/FPS 與實機觀感未驗。

![measurement](measurement-20261218.svg)

## 實機/桌面量測補記（2026-12-18 深夜，Draft 分支）
- 桌面瀏覽器（tier=desktop L0、1920×803、像素比 1.04、陰影 2048、eco=off，
  非手機）：鳥瞰 calls 632–719、看台 363、步行 589、賭場大廳 1,125
  （靠兌換櫃側 1,176–1,186）；FPS 56–60、median 16.7ms、p95 約 17ms。
  大廳 tris 僅約 30 萬但 calls 最高（約看台 3 倍），仍是合批瓶頸；
  室內預算另設，不硬押風景 <120／戰鬥 <150。
- 首次進廳曾量到約 2.9s 長幀（idle 預建已完成仍發生，推測 shader/材質
  冷編譯）；修後（跳過進廳中第二次預熱、逾時 800ms、idle slice 120ms）
  重測進廳即時、離廳戶外恢復。熱啟動不重現。
- 收入實測：教學局領取籌碼 580→680（+100），按鈕變已領停用、防重領。
- 外部審查逐項核（本票）：賭場鈕重疊再核（步行/賠率列/淨景/收起四態分層）、
  compileAsync 室外變體改離廳黑幕下補預熱、材質快取鍵含全部貼圖身分
  （map/emissiveMap/bumpMap…）、招牌材質不再就地改共用材質、
  perfSnap 長幀即時刷新、進廳戶外快照定期掃描補登記新物件、
  BFS 出生點/邊界內縮抽入 HALL_CONFIG 單一來源。
- 地圖改全層示意：底圖城鎮/森林/塔/轉移門，demo 可走區半透明框，
  紅點框內，框外標未探索（不可達）；沃爾普塔位置為拓撲示意 provisional。
- 未驗：手機 calls/FPS/版面、全層地圖實機觀感、離廳預熱耗時。

## 市集人流／生態／人文地理＋佈局審查（2026-12-19）
- 村民 NPC：16 行人（環市集圈 r42.5／南排攤前巷／大道兩側，攤前停步望攤）
  ＋攤主站攤後（每 3 攤 1 人），eco 8 行人＋每 4 攤 1 攤主；
  部件全 InstancedMesh 7 calls，步頻鎖位移，種子固定。
- 生態：蝴蝶 24（花槽/噴泉/市集，玩家近身散開）、蜜蜂 18（繞攤位貨品）、
  燕子 10（環場側傾）、躍魚 12（水溝 r22.1＋南海）、螢火蟲 120（夜晚）；
  eco 減半，合共 6 calls。既有海鷗/貓/寄居蟹/海豚不重複。
- 人文地理五分區：賭場區/鬥技場市集/迎賓大道/南港海濱/外圈住宅，
  入口招牌＋區色旗幟，步行入區提示區名與生活描述。
- 佈局審查逐項核修（tests/layout-audit.test.mjs 回歸）：
  觀眾席雙圈重疊修（382 人 126+128+128，count 對齊）；
  貼花跟搬（棕櫚讀 PALM_LAYOUT、花槽對齊、外圈房屋補貼花）；
  seed 子流隔離（scatter/stalls/density/facade/crates/vegetation/fill 各物種獨立，
  eco 減量不漂移）；植被排除房屋 footprint（棕櫚穿屋）；
  外圈高度（地形壓平 r64→r92 跟廣場，東脊 h18-31 不再穿外圈房屋，
  r118 外山體全高）；藍毯逐級貼踏面（斜面毯被梯鼻埋 .19m）；
  材質鍵（hall M() 穩定排序＋函式/Color 入鍵、風化鍵含 groundY）；
  矩陣凍結（動態根排除村民/生態/分區）；樓梯頂走廊 |x|<2.3→全寬 4.5
  （隱形牆）＋高台頂地面全寬。
- 未驗：村民/生態/分區實機觀感與 FPS 影響、手機版面。
