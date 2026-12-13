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
8. **安全圈紫色六邊形防犯罪光牆（Safe Zone Hex Barrier）**
   - 主城與村莊內若有人拔刀攻擊綠名，受擊點瞬間展開半透明紫色六邊形光盾漣漪並彈開兵器，同步觸發 `sys-safe-zone-block` 共振音。
9. **結晶捏碎螺旋光粒（Crystal Shatter Aura）**
   - 捏碎回復結晶（翠綠螺旋光帶）、解毒結晶（清紫淨化環）、轉移結晶（湛藍垂直空間光柱），伴隨 `item-crystal-shatter` 清脆爆裂聲。
10. **異常狀態體表反饋（Status Effect Shaders）**
    - 中毒（紫綠微氣泡霧）、麻痺（間歇淡黃微電弧與僵直抽搐）、灼傷（暗紅餘燼與微煙）——不靠廉價文字浮窗，直接體現在角色體表與視覺邊緣。
11. **Switch 切換殘影與加速風線（Switch Afterimage）**
    - 隊友響應 `Switch!` 切入的 0.25 秒內，在身後留下 2–3 幀半透明青白輪廓殘影與高速氣流線，拉滿團隊接力爽感。
12. **殘血瀕危心跳暗角（Low-HP Heartbeat Vignette）**
    - 當玩家 HP 跌破 20% 進入紅區，螢幕四角浮現極克制的暗紅脈動暗角並壓低環境高頻音（Low-pass），精準還原死亡遊戲的窒息臨場感。

---

## 4. 💡 光影、IBL 環境反射與陰影效能預算（Lighting & Shadow Budget）

| 項目 | 2026–2027 實戰標準 | 避坑說明 |
| :--- | :--- | :--- |
| **動態天空環境反射（PMREM IBL）** | 隨日夜天穹定期烘焙更新 `PMREMGenerator` 環境貼圖 | 讓鋼鐵桁架、鎖子甲與武器金屬面真實反射晨曦金、正午藍、星夜冷銀，徹底告別塑膠死灰 |
| **室內外曝光自適應（Auto-Exposure）** | 進入陰暗迷宮塔或樹洞城時，0.8 秒平滑拉升曝光曲線 | 防止從烈日草原跨進迷宮入口瞬間全黑看不清地面陷阱 |
| **陰影與點光源硬預算** | 太陽主光採雙層 CSM（`2048×2048`）；室內火把**同屏最多 4 盞投射陰影點光源** | 其餘遠處火把與燈籠一律用無陰影柔和點光或自發光 Sprite，死守瀏覽器 60fps |

---

## 5. 🌫️ 環境微交互與布料物理（Dynamic Environment & Cloth）

直接讀取各層 `environment.yaml`，讓世界真正對玩家產生物理反應：
- **全局風場向量（`uGlobalWind` Uniform）**：統一驅動草海擺動、城牆風向旗、飄落樹葉，以及**午夜大衣／黑龍大衣／血盟披風的布料物理擺動**（第 8 層強風下大衣衣擺會劇烈向東南飄揚！）。
- **雨雪濕滑材質聯動（Dynamic Wetness）**：天氣轉雨時，Shader 自動降低石板與木棧道的 `roughness`（出現真實水光倒影）並疊加細微水窪漣漪，同時同步調低 Rapier3D 的地面 `friction` 係數。
- **地面痕跡貼花（Decals）**：在泥地、雪地、沙地留下隨時間淡化的腳印、刀劍刮痕與 Boss 重踏裂紋。

---

## 6. 🎥 鏡頭、鎖敵與類魂動作手感（Camera & Combat Feel）

1. **巨型 Boss 動態拉遠鎖敵鏡頭（Dynamic Lock-On Camera）**：
   - 鎖定人形怪時維持電影感越肩距離；鎖定如第 75 層「骸骨獵殺者」這類 10 公尺以上巨型 Boss 時，鏡頭自動平滑拉遠並微幅仰拍，確保 Boss 武器前搖與地面危區永遠清晰留在視野內。
2. **動作手感兩條生死線**：
   - **輸入緩衝（120 ms Input Buffer）**：在翻滾或收招硬直結束前 120ms 按下的下一次斬擊或格擋會被記住並在結束幀立刻觸發，消除「按了沒反應」的卡頓感。
   - **翻滾無敵幀（i-Frames）與體力節制**：輕甲／大衣翻滾無敵幀長、後搖短；重板甲翻滾笨重但盾牌格擋穩定度極高，讓裝備選擇真正影響操作手感。

---

## 7. 🤖 仇恨值表（Aggro Table）與 AI 隊友 `Switch!` 協同

沒有仇恨系統，`Switch` 只是喊口號！所有 Boss 戰原型必須實裝：
- **動態仇恨值表**：依傷害量、距離、盾擊挑釁與回復結晶使用量即時累計仇恨；
- **AI 攻略夥伴行為樹（單人模式必備）**：當玩家剛放完高階劍技進入 `Post-Motion Delay` 硬直、或血量跌入黃區時，AI 隊友自動衝鋒切入高喊 `Switch!`、拉走 Boss 仇恨並在適當時機幫玩家丟出回復／解毒結晶。

---

## 8. 💾 存檔結構、死亡模式、聯機預留與多語言規範

1. **統一存檔結構**：玩家進度、裝備耐久、已解鎖轉移門與各層 `world_flags`（如第 3 層是否掛上迷霧銅鈴 `flag_f003_mist_bells_hung`）統一遵循 [`systems/save-schema.json`](./systems/save-schema.json)（瀏覽器 `IndexedDB` 自動存檔 ＋ 一鍵匯出／匯入 `.sao.json`）。
2. **雙重死亡模式（兼顧原作緊張感與網頁試玩體驗）**：
   - **探索模式（Explorer Mode，預設）**：HP 歸零播放多邊形碎裂演出後，於當前層主城轉移門廣場復活，扣除 10% 隨身 Col 或 15% 武器耐久度作為懲罰，讓玩家安心鑽研 Boss 機制；
   - **硬核死亡遊戲模式（Aincrad Ironman Mode，可選）**：一命通關！陣亡即永久封存該存檔並於本地黑鐵宮石碑刻名悼念，100% 還原原作心跳壓迫感。
3. **多人聯機擴展預留（Co-op / 48-Player Raid Ready）**：
   - 雖然單層原型優先以「單人＋AI 攻略夥伴」啟動，但所有角色座標、朝向、正在執行的劍技 ID、HP 與仇恨值都應封裝為可序列化的 **Entity Snapshot**，未來接入 WebSocket / WebRTC 即可無縫擴展成 4 人小隊乃至 48 人跨國聯機攻略團！
4. **全球多語言規範（i18n Ready）**：
   - 所有 UI 字串、物品名、技能名與樓層名統一提供雙語鍵值（`name_zh` / `name_en`），方便全球玩家零門檻遊玩。
5. **全塔統一美術風格**：
   - 所有 3D 模型、材質、尺規（`1 Unit = 1 Meter`）與 AI 生成 Prompt 必須嚴守 [**《全塔統一 3D 美術風格與寫實 PBR 聖經》**](./ART_DIRECTION_BIBLE.md)，避免不同樓層畫風割裂。

---

## 9. 🎮 跨端操控、手把震動與三檔畫質降級（Controls & Quality Tiers）

- **操控支援**：鍵鼠（左鍵輕斬／長按蓄力劍技、右鍵彈反、Space 閃避、Q 喊 `Switch!`、Tab 鎖敵、F 捏結晶）＋ **Gamepad API 遊戲手把（彈反與 Boss 跺地觸發真實震動回饋！）** ＋ 行動端極簡自適應觸控鍵。
- **GPU 三檔自動畫質分級**：

| 畫質檔位 | 適用硬體 | 渲染策略 |
| :--- | :--- | :--- |
| **Ultra（電影級）** | 獨顯 / Apple Silicon | WebGPU + 全解析度 FBM 體積雲霧 + 雙層 CSM 陰影 + Selective Bloom + 35mm 顆粒 |
| **High（標準）** | 主流筆電 | 1.5x DPR 上限 + 半解析度霧氣 + 單層陰影 + 標準 Bloom |
| **Performance（流暢優先）** | 輕薄本內顯 / 手機 | 1.0x DPR + 關閉體積雲改用大氣漸層 + 簡化陰影與粒子數，**死守 60fps 戰鬥流暢度** |

---

## 10. 🤖 給 AI 開發者的單層 3D 原型標準提示詞（Demo Blueprint）

任何開發者想為某個 `v1.0` 樓層（例如第 1、3、8 層）建立獨立可玩 3D 原型（放於未來 `demos/floor-XXX/`），可直接把以下手冊規則餵給 AI：

```text
請嚴格依據 TECH_STACK_AND_ENGINE_MANUAL.md 與 floors/floor-XXX/ 的四個規格檔（README.md, boss.md, environment.yaml, audio.md）建立一個瀏覽器可玩 3D 試玩原型：
1. 技術棧：TypeScript + Vite + Three.js (WebGPURenderer + TSL，自動降級 WebGL2) + Rapier3D (WASM 物理)。
2. 流程：玩家出生於主城安全區選取初始冷兵器（無弓箭無魔法）→ 進入戰鬥區挑戰本層 Boss → 擊破後播放多邊形碎裂演出並開啟通往下一層的轉移門。
3. 必須實裝：劍技光軌、收招硬直、彈反火花與 55ms Hitstop、Boss 紅光前搖、以及由 environment.yaml 數值直接驅動的風力／霧氣／光照與空間音效。
4. 效能紅線：單層所有 .glb 資產經 meshopt 壓縮，Draw Calls < 120，穩定 60fps，換層時完整 dispose 顯存。
```
