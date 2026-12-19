---
floor: 25
audio_pack_id: "audio-floor-025"
composer_or_curator: "@Complexcattt-1105"
license: "CC-BY-SA-4.0"
ai_assisted: true
---
# 🎵 第 25 層音樂與聲景規格（Floor 25 Audio & Music Spec）

> ⚠ 嚴禁上傳官方商業原聲帶（OST）或無授權音檔。本檔案定義第 25 層「最初的慘劇之層」的原創配樂藍圖、空間聲景規範與全塔共用 BGM 對接方案。所有後續實裝音檔須為原創或 CC0 / CC BY-SA 4.0 授權，格式為 44.1 kHz 立體聲 Ogg Vorbis（單檔 ≤ 2 MB）。

---

## 1. 主城主題曲《黑磐城垛與餘燼》（Blackrock Bastion — Town Theme）

與第 22 層溫馨木屋形成劇烈反差，黑磐鎮的主旋律低沉、克制且帶有暴雨來臨前的軍事紀律感，為第三幕的悲劇轉折鋪陳情緒底色。

- **情緒關鍵詞**：冷峻、黑石要塞、鐵砧餘溫、暴雨前的肅殺與克制
- **BPM / 拍號 / 調性**：84 BPM · 4/4 拍 · C 小調
- **核心配器**：低音大提琴長音鋪底、低沉法國號／圓號齊鳴、遠處節制性的鐵砧金屬打擊（每兩小節一拍）、孤獨的中音單簧管主旋律、背景微弱風雨粉紅噪音
- **結構與循環點（Loop）**：`0:00–1:54` 無縫循環（尾端 4 秒以低音大提琴與風雨聲銜接起頭）
- **晝夜動態變奏**：
  - **白天（陰鬱陰天）**：保留圓號與單簧管對話，營造攻略組整備氣氛。
  - **夜晚（防風火盆亮起）**：自動抽離打擊樂器，僅留大提琴泛音與遠處哨站巡邏鐵鏈聲，強化冷清感。
- **AI / 編曲參考 Prompt**：
  `Original dark medieval fortress town theme, somber cello drone, restrained French horns, distant blacksmith anvil percussion, lonely clarinet melody in C minor, cold overcast rain atmosphere, seamless loop, 84 BPM, 4/4 time, no vocals`

---

## 2. 野外與迷宮氛圍（Field & Labyrinth）

對應 [environment.yaml](https://www.google.com/search?q=.%2Fenvironment.yaml) 的氣候循環（陰天 45%、突發暴雨 30%、細雨 15%、乾冷晴天 10%）與空間聲學。

### 2.1 野外主題《鐵雨荒原的窄風》（Ironrain Moor & Windbreak Gorge）
- **情緒關鍵詞**：壓抑、濕冷山風、急行軍、未知威脅
- **BPM / 拍號 / 調性**：106 BPM · 4/4 拍 · G 小調
- **核心配器**：低音絃樂八分音符撥奏（Pizzicato）、低頻定音鼓脈動、金屬風鈴不協和泛音、冷冽長笛短樂句
- **結構與循環點（Loop）**：`0:00–2:00` 無縫循環
- **天氣連動變奏**：
  - `overcast` / `clear_cold`：標準配器，遠景保留稀薄山風底噪。
  - `light_rain`：高頻加入細密雨絲落在苔岩與玄武岩上的沙沙聲（低通濾波 6.5 kHz）。
  - `sudden_squall`（突發暴雨）：動態拉高定音鼓與低頻風切音量 `+3 dB`，於斷風峽谷（狹管地形）疊加低頻共振嗡鳴。
- **AI / 編曲參考 Prompt**：
  `Original grim fantasy moorland exploration theme, tense string pizzicato ostinato, muted timpani pulse, distant hollow metal resonance, cold gusty rainstorm ambience, G minor, seamless loop, 106 BPM, 4/4 time`

### 2.2 迷宮塔主題《黑鐵鐘塔的脈動》（The Ironclad Spire — Labyrinth）
- **情緒關鍵詞**：極簡壓迫、鋼骨巨柱共鳴、幽閉回聲
- **BPM / 拍號 / 調性**：68 BPM · 不定拍（無明顯強弱節拍）· 無調性低頻氛圍
- **核心設計**：無主旋律，以低頻鋼鐵結構熱脹冷縮的沉悶嗡鳴（45–80 Hz）、遠處壓力閘門齒輪緩慢咬合聲，以及水滴落入石廊積水池的長混響（Reverb Decay `2.8 s`）構成。

---

## 3. 守層 Boss 戰配樂《鐵壁暴君・阿爾卡斯》（Arcas, the Ironclad Tyrant）

嚴格對齊 [boss.md](https://www.google.com/search?q=.%2Fboss.md) 的三階段轉折與無魔法蒸汽機關巨像設定。

- **Phase 1（HP 100% ～ 60%：重裝陣地壓制）**
  - **BPM / 拍號 / 調性**：132 BPM · 4/4 拍 · D 小調
  - **編曲特色**：厚重的低音銅管與定音鼓模仿巨像沉重踏步，緊湊的大提琴與低音提琴切分音驅動陣地戰節奏。
  - **AI / 編曲參考 Prompt**：`Original heavy armored colossus boss battle theme, weighty brass stabs, pounding war drums and timpani, tight aggressive cello ostinato, industrial steam-age medieval tension, D minor, loopable, 132 BPM, 4/4 time`
- **Phase 2（HP 60% ～ 25%：棄盾狂飆 — 情報差殺機）**
  - **轉階段音效橋接**：驟停 `0.8 s` → 插入沉重鑄鐵塔盾砸碎玄武岩的巨響與高壓鍋爐汽笛長鳴。
  - **BPM / 拍號 / 調性**：加速至 **148 BPM** · **升轉 E 小調**（半音階張力拉升）
  - **編曲特色**：加入高頻小提琴十六分音符急板、密集軍鼓與工業金屬敲擊樂，體現 Boss 卸除盾牌後速度暴增的失控壓迫感。
- **Phase 3（HP 25% ～ 0%：過載與終局）**
  - **編曲特色**：維持 148 BPM，於副歌處疊加低音合唱團（無詞莊嚴嘆詠）與過載蒸汽噴射節奏，形成史詩且悲壯的死鬥終曲；Boss 擊破瞬間切斷 BGM（淡出 `1200 ms`），讓位給多邊形碎片消散音效與全塔共用勝利和弦。

---

## 4. 3D 空間聲景與戰術音效對齊（Spatial Acoustics & Foley）

對接 [environment.yaml](https://www.google.com/search?q=.%2Fenvironment.yaml) 觸感材質與 [boss.md](https://www.google.com/search?q=.%2Fboss.md) 的 `≥ 0.8 s` 聽覺前搖規範：

| 聲源類別 | 對應材質／招式 | 空間聲學與音訊設計 |
| :--- | :--- | :--- |
| **環境底噪** | 烏雲低壓山風／瀑布 | 持續性低頻風噪（隨 `wind.speed_m_s_range: [4.5, 14.0]` 即時調變音量與濾波頻率）；峽谷處啟用低頻帶通共鳴 |
| **腳步聲（Foley）** | 粗鑿黑岩條石路面 | 沉實低悶靴底撞擊聲；暴雨濕滑狀態疊加輕微水花濺射聲 |
| **腳步聲（Foley）** | 鑄鐵鉚接護欄與棧道 | 清脆中頻金屬板踏擊＋微弱低頻鋼架共鳴 |
| **城鎮／前哨事件** | 黑磐鎮鍛冶爐／灰楔哨站 | WebAudio `PannerNode` 點聲源定位：風箱鼓風與雙手鐵鎚聲、絞盤鐵鏈撞擊聲 |
| **Boss 前搖警示** | 塔盾壓頂（1.0 s）／蒸汽衝鋒（1.1 s） | 液壓洩壓「嘶——」與尖銳汽笛長鳴，**嚴格領先攻擊判定 ≥ 0.8 秒**，確保玩家可盲聽閃避 |
| **Boss 前搖警示** | 過載處決劈（1.4 s） | 全場高壓鍋爐極限警報蜂鳴＋巨劍插入齒輪槽充能尖嘯 |

---

## 5. 全塔共用 BGM 與 `BgmCrossfader` 對接表

在尚未錄製完成第 25 層專屬 OGG 音軌前，3D 原型（`beta3d`）階段優先複用儲存庫 `audio/bgm/` 既有全塔原創主題曲（CC BY-SA 4.0）與第 1 層共用音訊套件，並透過 [docs/shared/audio/bgm-player.js](https://www.google.com/search?q=..%2F..%2Fdocs%2Fshared%2Faudio%2Fbgm-player.js)（`BgmCrossfader`）執行平滑交叉淡入／淡出：

| 遊戲場景狀態 | 專屬目標檔名（未來實裝） | 現行共用音軌映射（可直接引用） | 淡入／淡出時序 |
| :--- | :--- | :--- | :--- |
| `teleport`（轉移門抵達） | — | `audio/bgm/bgm-teleport-plaza.ogg` | 淡入 `2200 ms` |
| `town`（黑磐鎮安全區） | `floor-025-blackrock-bastion.ogg` | `docs/demos/floor-001/audio/floor-001-town-beginnings.ogg`（暫代） | 交叉淡入 `1800 ms` / 淡出 `1400 ms` |
| `outpost`（灰楔哨站戰術簡報） | — | `audio/bgm/bgm-guild-hall.ogg` | 交叉淡入 `1600 ms` / 淡出 `1400 ms` |
| `field`（鐵雨荒原／斷風峽谷） | `floor-025-ironrain-moor.ogg` | `docs/demos/floor-001/audio/floor-001-emerald-plains.ogg`（暫代） | 交叉淡入 `1800 ms` / 淡出 `1400 ms` |
| `combat`（野外遭遇戰） | `floor-025-field-combat.ogg` | `docs/demos/floor-001/audio/floor-001-field-combat.ogg` | 淡入 `900 ms` / 前曲淡出 `1100 ms` |
| `boss`（鐵壁暴君・阿爾卡斯） | `floor-025-boss-arcas.ogg` | `docs/demos/floor-001/audio/floor-001-boss-illfang.ogg`（暫代） | 淡入 `1200 ms`；Phase 2 拉升倍率 `0.86 → 1.08` |
| `tragedy`（誤算慘劇過場／悼念） | — | `audio/bgm/bgm-requiem.ogg` | 淡入 `2000 ms` |
| `cleared`（Boss 擊破結算） | — | `audio/bgm/bgm-boss-cleared.ogg` | Boss 曲淡出 `1200 ms` 後觸發 |
