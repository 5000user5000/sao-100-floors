# 🛠️ 2026–2027 頂級 Web 3D 遊戲引擎、AI 資產管線與 SAO 特效開發手冊

> **給所有開源開發者與 AI 程式代理（Gemini / Claude / Cursor / Codex）的技術聖經。**
> 本手冊定義如何將本倉庫的 100 層結構化設定（`floors/floor-XXX/` + `systems/`），以 **2026–2027 瀏覽器最頂級且最抗 AI 時代迭代的技術棧**，打造成「打贏第 1 層解鎖第 2 層、單殼串流 100 層、電影級打擊感與特效」的網頁 3D 體驗。

---

## 1. 🎮 原著流程還原：第 1 層怎麼玩到第 100 層？

嚴格還原《刀劍神域》原著（無職業介面、純靠裝備與技能槽決定流派）：

```text
[登入起點之鎮 F001] ──> 初始 Lv.1 / 亞麻衣 / 500 Col / 新手鐵劍
        │
        ├── 1. 安全圈主城（NPC 商店買趁手冷兵器 / 情報商買地圖 / 接支線）
        ├── 2. 野外生態區（依 environment.yaml 真實風速/地形刷怪、練熟練度解鎖劍技）
        ├── 3. 前線聚落（強化武器、買回復/解毒結晶、整備 Switch 隊友或 AI 夥伴）
        └── 4. 迷宮塔 → 推開青銅巨門擊破守層 Boss
                     │
                     ▼
        [激活第 N+1 層轉移門（Teleport Gate）]
        ▶ 釋放當前層顯存 → 播放空間傳送特效 → 動態串流載入第 N+1 層！
        （已解鎖的舊樓層隨時可透過轉移門返回逛街、鍛造或刷素材）
```

> **核心架構原則：絕不把 100 層寫死在同一個 HTML！**
> 採用 **「單殼引擎 + 按需樓層串流（Data-Driven Floor Streaming）」**：瀏覽器永遠只常駐 1 個輕量核心引擎 + 當前所在的 1 個樓層（`floors/floor-XXX/`），換層時 `.dispose()` 釋放舊場景幾何與貼圖顯存，讓 100 層都能在瀏覽器絲滑 60fps 運行。

---

## 2. 🏆 2026–2027 最頂級 Web 3D 黃金技術棧（為什麼這樣選？）

你問得非常對：**「該用 Three.js 還是全盤用 Rust (WASM)？」**
2026–2027 業界公認最強、且就算 AI 再進化三年依然穩居核心的方案是 **「TypeScript + Three.js WebGPU（繪圖與邏輯）× Rust/WASM（物理核心）」的混合黃金棧**：

| 技術層 | 2026–2027 頂級推薦選型 | 為什麼這是最佳解（而非純 WebGL 或全 Rust） |
| :--- | :--- | :--- |
| **3D 渲染引擎** | **Three.js `WebGPURenderer` + TSL** *(自動降級 WebGL2)* | 不要停在舊版純 WebGL1/2！Three.js 的 **TSL（Three Shader Language）** 讓你用 JS/TS 寫一份著色器，自動同時編譯為 WGSL（支援 WebGPU GPU Compute 百萬級粒子與體積光）與 GLSL（相容所有舊裝置），且 **AI 生成 Three.js 代碼的準確率全網第一** |
| **物理與碰撞引擎** | **Rapier3D（Rust 編譯至 WASM）** | **把 Rust 用在刀刃上！** 不要用全 Rust（如 Bevy）寫整個遊戲邏輯（AI 寫作與除錯門檻高、WASM 包肥大）；只用 Rust 寫成的 **Rapier3D WASM** 處理刀劍精確碰撞、地面摩擦係數（對接 `environment.yaml` `friction`）、強風外力推力與擊退，接近原生 C++/Rust 效能 |
| **程式語言與打包** | **TypeScript + Vite** | 強型別約束讓所有 AI 代理寫戰鬥狀態機、資料 Schema 不出低級錯誤，熱重載極快 |
| **3D 模型與綁骨管線** | **Tripo3D / Meshy / Rodin → 自動減面（Retopology）→ 自動綁骨（Mixamo 標準骨架）→ `gltf-transform`（Meshopt/Draco + KTX2）→ `.glb`** | 統一對齊 **Mixamo 標準人形骨架**，全塔幾百位 NPC 與玩家即可**共用同一套劍技動作庫（Animation Retargeting）**；經 `meshoptimizer` 壓縮後單一 Boss 模型可壓到 2–5 MB 內秒載 |
| **音訊引擎** | **Web Audio API（空間 3D HRTF 聲學 + 動態濾波）** | 直接讀取 `environment.yaml` 的 `spatial_acoustics`（如第 3 層濃霧衰減 4.5 dB/10m、大教堂殘響、第 8 層強風低通濾波），配 CC0 / 原創 `.ogg` 樂器採樣與動態 Boss 轉階段換曲 |
| **NPC 智慧與對話** | **Structured Persona YAML + LLM / 本地 WebGPU 小模型（可選）** | 直接載入 `npcs/*.md` 的知識邊界與 `world_flags`，讓城鎮居民真正活起來 |

---

## 3. ✨ SAO 招牌「頂級視覺與打擊感特效」開發清單（TSL Shader 標準件）

要讓玩家一揮劍就起雞皮疙瘩（對標《Evensong》等級質感），AI 開發戰鬥原型時必須實裝以下 **7 大 SAO 核心特效**：

1. **劍技光軌（Sword Skill Ribbon Trail）**
   - 依劍尖與劍柄每幀歷史位置生成動態 Catmull-Rom 樣條光帶，搭配 Additive Blending 與 Selective Bloom；依武器類別切換光色（單手直劍＝青藍／銀白、細劍＝淡粉／金白、重兵器＝琥珀／深紅）。
2. **打擊頓幀與鏡頭回饋（Hitstop + Micro Screen-Shake）**
   - 劍技最後一擊或成功彈反（Parry）時，強制觸發 **45–70 ms 局部頓幀（Hitstop）**＋極短鏡頭阻尼震動＋瞬間閃白光點，打擊手感立刻從「砍空氣」躍升為 3A 動作遊戲！
3. **GPU 物理彈反火星（Compute / Instanced Sparks）**
   - 彈反或格擋成功瞬間，爆發 150–300 顆受重力與地面反彈影響的高亮火花，同步觸發 `combat-parry-clang` 金屬鏘鳴。
4. **SAO 標誌「多邊形碎裂消散」（Polygon Shatter Dissolve Shader）**
   - **艾恩葛朗特最具靈魂的視覺簽名！** 當怪物或 Boss 的 HP 歸零時，透過 Vertex/TSL Shader 讓模型三角面片沿法線炸裂分離、化為發光青白多邊形向上漂浮消散，取代血腥演出。
5. **Boss 紅光前搖警告（Telegraph Rim Flash）**
   - 嚴守 `progression-curve.yaml`「秒殺技必有 ≥ 0.8s 前搖」：大招蓄力時於 Boss 武器／眼部觸發高對比深紅 Fresnel 邊緣光＋地面危機範圍投影，清晰引導玩家格擋或 `Switch`。
6. **環境全感官渲染（Sky + Volumetric Fog + Weather）**
   - 每個樓層場景直接讀取 `floors/floor-XXX/environment.yaml`：
     - `lighting.sunlight_kelvin_noon` → 驅動 Rayleigh/Mie 大氣散射天穹與色溫；
     - `wind.speed_m_s_range` → 驅動草葉／旗幟頂點擺動與飄浮風切粒子速度；
     - `mist_system`（如第 3 層濃霧）→ 驅動 FBM 體積霧密度與戰鬥攪散半徑。
7. **電影級後處理管線（ACES Filmic + Selective Bloom + 2% Film Grain）**
   - 全程採用 `THREE.ACESFilmicToneMapping`，僅對超過亮度閾值的劍光、結晶與火把施加柔潤 Bloom，加極輕微 35mm 膠片顆粒消除塑膠感。

---

## 4. 🤖 給 AI 開發者的單層 3D 原型標準提示詞（Demo Blueprint）

任何開發者想為某個 `v1.0` 樓層（例如第 1、3、8 層）建立獨立可玩 3D 原型（放於未來 `demos/floor-XXX/`），可直接把以下手冊規則餵給 AI：

```text
請嚴格依據 TECH_STACK_AND_ENGINE_MANUAL.md 與 floors/floor-XXX/ 的四個規格檔（README.md, boss.md, environment.yaml, audio.md）建立一個瀏覽器可玩 3D 試玩原型：
1. 技術棧：TypeScript + Vite + Three.js (WebGPURenderer + TSL，自動降級 WebGL2) + Rapier3D (WASM 物理)。
2. 流程：玩家出生於主城安全區選取初始冷兵器（無弓箭無魔法）→ 進入戰鬥區挑戰本層 Boss → 擊破後播放多邊形碎裂演出並開啟通往下一層的轉移門。
3. 必須實裝：劍技光軌、收招硬直、彈反火花與 55ms Hitstop、Boss 紅光前搖、以及由 environment.yaml 數值直接驅動的風力／霧氣／光照與空間音效。
4. 效能紅線：單層所有 .glb 資產經 meshopt 壓縮，Draw Calls < 120，穩定 60fps，換層時完整 dispose 顯存。
```
