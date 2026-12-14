---
ai_assisted: true
ai_role: "Claude 依 floors/floor-028/README.md §2 與 environment.yaml 撰寫程式、程序化幾何與聲景，並以本機 Chrome 實機驗證"
human_curator: "@clktease"
---

# 🐺 Floor 028 Demo — 狼之原・嗅跡與風向（機制原型）

> **定位：機制原型**，不是 3D 完整樓層世界。只切出狼之原約 260 m 見方的一小片，驗證本層核心環境規則「嗅跡與風向」與暴風雨週期（CONTRIBUTING.md 3D Demo 紅線第 2 條）。

## 怎麼開

ES module 必須透過 HTTP 載入，不能直接雙擊 `index.html`。在 repo 根目錄執行：

```bash
cd docs
python -m http.server 8028
```

然後開 <http://127.0.0.1:8028/demos/floor-028/>。

> **Windows 注意**：若 Console 出現 `Expected a JavaScript-or-Wasm module script but the server responded with a MIME type of "text/plain"`，是因為登錄檔把 `.js` 對應成 `text/plain`，`http.server` 照著送出錯的 MIME。改用下面這行（只覆寫本次伺服器的 `.js` MIME，不動登錄檔）：
>
> ```bash
> cd docs
> python -c "import http.server as h; h.SimpleHTTPRequestHandler.extensions_map['.js']='text/javascript'; h.test(h.SimpleHTTPRequestHandler, port=8028, bind='127.0.0.1')"
> ```

網址參數：`?nologin` 跳過 LINK START 過場；`?speed=1|10|60` 天氣時鐘倍率；`?t=秒` 天氣時鐘起點。

## 玩法循環

從南側**遺跡哨**出發，拓下三根石柱上的**舊路標**（站在柱旁 2 秒），再走到北側**半倒石拱門**。被狼群咬到就回遺跡哨重來（已拓的路標保留）。

| 機制 | 實作 |
| :--- | :--- |
| 三種地面 | 草地（留氣味）、碎石路（不吸氣味）、溪水（洗掉氣味、走不快）；涉水處碎石路算溪水 |
| 嗅跡計量 | 依地面與動作每秒升降，HUD 顯示當下速率與原因 |
| 40／70 閾值 | ≥40 且在狼群上風 100 m 內 → 該群循跡包抄（邊緣琥珀氣味霧＋一聲狼嚎）；≥70 → 範圍 200 m、首領召集合流（暗紅氣味霧＋兩聲狼嚎）；降回 40 以下 20 秒失去追蹤 |
| 循跡 | 玩家只在草地上留嗅跡點；狼群追最新一點，先繞到下風側再收攏；嗅跡斷在碎石路或溪水時，狼在斷點繞圈嗅聞 |
| 風向預報 | 每 15 分鐘（天氣時鐘）更新；HUD 羅盤＋下次預報＋倒數；營地鐵製旗桿的旗面即時指向下風 |
| 暴風雨 | 雨前 90 秒三聲鐘＋黑旗升起；開始時嗅跡歸零、雨中不累積；能見度 20 m、−4°C；黑岩高點落雷前 1.0 秒白光；雨停 60 秒出巢潮（每群 +50%） |
| 狼嚎音色 | 狼群在玩家上風 → 清亮；在下風 → 被風壓悶（低通濾波），並依方位左右聲道 |

小地圖上的扇區是**教學輔助**：嗅跡 ≥40 時站進去就會被該群聞到。

## 數值

**照設計檔**（`floors/floor-028/README.md` §2、`environment.yaml` 的 `scent_system`／`gameplay_modifiers`／`climate`）：走草地 +1/s、奔跑 +2/s、碎石路 −1/s、溪水 −4/s、停止移動 10 秒後 −1/s；閾值 40／70、範圍 100／200 m、20 秒失跡；風向預報 15 分鐘、主風向北、風速 4–9 m/s；暴風雨平均 90 分鐘、持續 6–8 分鐘、雨前 90 秒、能見度 20 m、−4°C、落雷預警 1.0 秒、出巢潮 60 秒與 +50%；正午 5400K、暴風雨 7200K；白天 11°C。

**本原型自選**（設計檔沒寫，頁面「📋 數值來源」面板逐條列出）：

| 項目 | 自選值 |
| :--- | :--- |
| 奔跑 +2 的詮釋 | 奔跑時的總累積（取代走草地 +1），任何地面皆算；碎石路上奔跑淨 +1/s |
| 衰減疊加 | 多項衰減同時成立時取最大，不疊加 |
| 溪水 | 移動中也算 −4/s；不能奔跑；移速 ×0.45 |
| 玩家速度 | 走 3.4 m/s、跑 6.2 m/s |
| 上風判定 | 狼→玩家方向與風的來向夾角 ≤ 60° |
| 狼群 | 兩群：東南遺跡群 4 隻＋血狼首領、西側窪地群 4 隻（出巢潮各 +2）；休息遊走 1.2、循跡 4.2、獵殺 5.3 m/s；12 m 內目視直撲；1.7 m 內被咬＝被包圍 |
| 嗅跡點 | 草地上每 1 m 一點，保留 90 秒 |
| 出巢潮 | 25 m 內目視即轉為獵殺 |
| 風向權重 | 北 40%、東北／西北各 15%、東／西各 8%、南 6%、東南／西南各 4% |
| 暴風雨時程 | 間隔在 75–105 分鐘間抽樣；第一場在天氣時鐘 22:00 開始 |
| 落雷 | 每 5–11 秒一次、落點 5 m 內被震倒 1.5 秒 |
| 天氣時鐘 | 1× 為正式速度，預設 10× 展示；只加速天氣時鐘，嗅跡、移動、20 秒失跡、1.0 秒落雷預警與 60 秒出巢潮都用真實秒數 |
| 試玩目標 | 三根舊路標＋北側石拱門（不是設計檔任務） |

**未實作**（本片地圖沒有對應地形或系統）：戰鬥中 +3/s、失血每 10% +10、煙燻山羊肉 +15、防水皮革油、森林 ×1.5、城內不累積、黑岩山道彎道風向翻轉。

## 檔案與共用資產

| 檔案 | 內容 |
| :--- | :--- |
| `index.html` | HUD、數值來源面板、說明卡與結算 |
| `main.js` | 渲染、第三人稱操作、天氣時鐘、落雷、WebAudio 聲景、小地圖 |
| `scent-rules.js` | 純邏輯（無 DOM／Three.js），`DESIGN` 與 `CHOSEN` 兩組數值分開 |
| `world.js` | 地形（三種地面）、碎石、溪水著色器、隨風擺動的草、遺跡、營地、旗面、雨 |
| `wolves.js` | 程序化四足血狼／首領模型（車削軀幹＋雙節四肢＋尾巴，非球體／膠囊）與狼群 AI |

共用資產全部以相對路徑引用，未複製進本資料夾：`../floor-001/aincrad-lighting.js`（`pipeline.render(scene, camera)`）、`../floor-001/glb-rig-loader.js`＋`player_swordsman.glb`＋`weapon_straight_sword.glb`、`../floor-001/textures/pbr/castle_stone_*` 與 `aincrad_sky_1k.hdr`、`../../shared/link-start-login.js`。本資料夾沒有任何圖片或模型檔。

## 驗證紀錄

在 Windows 10、Chrome（ANGLE D3D11、WebGL2）實機開啟並跑完整流程（草地／奔跑／溪水、40 循跡與 20 秒失跡、70 合流、雨前預警、暴風雨歸零、落雷、出巢潮、通關）：Console 零錯誤、`gl.getError()` 為 0、無失敗請求，約 170 fps。

唯一的 Console **警告**是 `warning X3595: gradient instruction used in a loop…`：只建立共用的 `aincrad-lighting.js` 管線、渲染一個方塊也會出現，來自 Windows D3D 編譯該共用著色器的迴圈，不是本樓層程式；依紅線不複製、不改共用模組。
