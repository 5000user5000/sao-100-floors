---
floor: 40
name_zh: "第 40 層：艾恩葛朗特的攻略前線"
name_en: "Floor 40: The Front Line of Aincrad"
status: "draft"
floor_keeper: "@chiaomao666"
canon_anchor: false
diameter_km: 6.1
recommended_level: "55-58"
biome: "高地草原、湖畔林緣、岩壁狹道與石造迷宮"
ai_assisted: true
ai_role: "協助構思、撰寫初稿、製作 3D 試作與測試。新增內容待人工審校"
---

# 第 40 層　艾恩葛朗特的攻略前線

## 3D 試作 v1.0.1 · 建設中

「艾恩葛朗特的攻略前線」沿用 [v0.1 提案](https://github.com/waterdolphinkiller/sao-100-floors/pull/85)的名稱。版本號指可玩試作的版本，樓層正式名稱與建設狀態以[總表](../INDEX.md)為準。

v1.0.1 修復第一層共用模組更新後無法進入廣場的問題。第 040 層自行建立街屋，繼續共用第一層的材質。離線打包器也會一併收錄新版材質所需的建築模組。

[開啟場景](../../docs/demos/floor-040/index.html) · [地圖與模型](map.md) · [環境設定](environment.yaml) · [音樂與聲景](audio.md) · [守層戰練習](boss.md)

在開場按 **LINK START** 或 Enter，約七秒後降臨轉移門廣場。右上角可切換音效，播放時按 **Esc** 或「跳過」直接進場。若系統偏好減少動態效果，按下按鈕便直接到廣場。選「直達守層王房」可略過動畫與石階，直接開始練習。

入場參考[第 001 層](../../docs/demos/floor-001/index.html)的五感校準、登入、光柱穿梭與降臨節奏，沿用共用的進場與轉移音效。[第 040 層動畫](../../docs/demos/floor-040/entry.js)以即時場景呈現。登入欄只播放固定的 Kirito 名稱和圓點，不接收帳密。

從廣場穿過城門，可以沿中央土路直走、往左繞過風車丘和古拱遺跡，或往右沿湖岸前進。廣場到迷宮門的縱向距離為 502 公尺。草原最寬約 212 公尺，西側鐘丘與東側湖岸之間有小徑相通。往北可以從水道下方的五座拱門任選一座穿過，再沿赤岩隘口前進。穿過草原後，左側的岩橋爬上樹冠，右側的土路沿溪而下，最後在迷宮塔前會合。

本層取材自《刀劍神域》本傳艾恩葛朗特篇的浮城、圈內外和劍技切換概念。**本層地形、人物分工、對話、怪物與數值皆為共創提案**。直徑沿用專案總表，試作只呈現縮尺路段。建議等級為試作值。

### 廣場交談

走近角色按 **E**，或點角色和頭上的名字。按 **N** 可從廣場或城門選人，按 **Esc** 結束交談。四人的服務皆可直接使用。

| 角色 | 可用服務 |
| --- | --- |
| Lisbeth（莉茲貝特） · 補給員 | 領取備用結晶，本次開啟期間每場練習由兩枚補到三枚。再次交談可取消，不會疊加。 |
| Klein（克萊因） · 前衛 | 進入守門廳練習，或從迴轉石階出發。 |
| Agil（艾基爾） · 嚮導 | 告知目前天候，可送往岩橋或溪谷。 |
| Silica（西莉卡） · 生態記錄員 | 打開霜鬃岩狼或銅角山豬的模型，關閉後回到原位。 |

### 先看場景和模型

- **M** 開啟樓層地圖，有十六個直達點。選 07 至 10 可直達金葉鐘丘、碧鏡湖、五拱水道與赤岩隘口。右上角的小地圖會跟著玩家移動。草原、岩橋和溪谷間共有十五隻霜鬃岩狼與銅角山豬。野外怪物只會走動，靠近按 **E** 可檢視造型。
- **V** 開啟「人物與怪物」。用左右方向鍵切換六個模型，拖曳旋轉、滾輪或雙指縮放、空白鍵切換站立和行走。選擇 Kirito 可預覽三連擊，Asuna可預覽彈反。按 Esc 回到原位。
- **WASD** 或方向鍵移動，Shift 跑步，拖曳轉向，滾輪縮放，Q 重設戶外鏡頭。觸控裝置可用畫面方向鍵。
- **T** 切換戶外天候。可從右下角開關各區配樂與環境音。

### 迷宮練習

在迷宮塔前按 E 進入迴轉石階，或從地圖直達守門廳、守層王房。戰鬥中按 J 或滑鼠左鍵短擊、E 連擊、空白鍵翻滾、R 彈反、Q 切換隊友、F 回復。按 Esc 或「暫停」可返回廣場。本版到王房出口為止。

[v0.1 攻略構想](https://github.com/waterdolphinkiller/sao-100-floors/pull/85)保留供日後討論。試作停用 v0.4 的偵查、手帳與任務。舊存檔不會被讀寫，王房最佳用時獨立儲存。瀏覽器若禁止本機儲存，紀錄只在本次開啟期間有效。

### 共用模型與動作

**人物模型為暫代版本。** 玩家、戰鬥隊友與廣場四名 NPC 目前沿用共用模型。玩家顯示名稱為 Kirito（桐人），隊友為 Asuna（亞絲娜）。本次只更新顯示名稱，造型留待後續更新。這六人在第 040 層的配置與互動均為共創提案。

沿用第一層的 [GLB 載入器](../../docs/demos/floor-001/glb-rig-loader.js) 和 [模型清單](../../docs/demos/floor-001/models/manifest.json)。玩家與隊友分別使用 `player_swordsman.glb` 和 `ally_rapier_fencer.glb`。模型配色為本層試作，沒有新增跨層人物設定。

[本層人物程式](../../docs/demos/floor-040/humanoid.js) 在載入時縮減面數、保留 UV 接縫並建立 21 根骨頭。主角與隊友各約 2.83 萬個三角面，路人約 9 千個。左右手、背鞘、腰鞘與披風根部沿用[人物規格](../../systems/characters/README.md)的五個掛點名稱。動作由程式控制，尚未驗證外部 Mixamo 動畫重定向。若清單未啟用某個模型，該角色改用簡化造型。

### 本機執行

在倉庫根目錄執行 `python -m http.server 8040 --bind 127.0.0.1 --directory docs/demos`。伺服器只接受本機連線。在瀏覽器輸入 `localhost:8040/floor-040/` 即可試玩，結束後按 Ctrl+C 關閉伺服器。網頁版沿用第一層的 Three.js r170、建築、植被和環境音效。

### 第 040 層專用工具

以下指令均從倉庫根目錄手動執行。一般遊玩不需要執行這些工具。

- 執行 `node --test floors/floor-040/tools/test_floor_040_roam.mjs floors/floor-040/tools/test_floor_040_combat.mjs`，在本機檢查地圖通行、NPC 互動與迷宮戰鬥。測試不需連網。
- 執行 `python floors/floor-040/tools/build_floor_040.py ../Floor040-v1.0.1.html` 可打包獨立離線版。打包器只建立指定的新檔，不覆寫既有檔案。成品內含共用模型、貼圖與授權文字，開啟時不需網路。

預設打包時會透過 HTTPS 從 jsDelivr 取得 Three.js r170、meshoptimizer v0.23 的模組及授權文字。打包器會比對 JavaScript 模組的 SHA-256，若不符便停止。

若要離線打包，以 `--vendor` 指向同一個資料夾，放入下列檔案。

- Three.js r170 的 `three.module.min.js`、`GLTFLoader.js`、`BufferGeometryUtils.js`、`meshopt_decoder.module.js`、`LICENSE`。
- meshoptimizer v0.23 的 `meshopt_simplifier.module.js` 和 `LICENSE.md`。
