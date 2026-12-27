---
floor: 59
audio_pack_id: "audio-floor-059"
composer_or_curator: "@andyy0216"
license: "CC-BY-SA-4.0"
ai_assisted: true
human_curator: "@andyy0216"
---

# 🎵 第 59 層音樂與聲景規格（Audio & Music Spec）

> ⚠️ 嚴禁上傳官方商業原聲帶（OST）或無授權音檔。本文件提供純原創樂理編曲規格、動態環境聲景層次與可復現的 AI 作曲參考 Prompt，依 CC BY-SA 4.0 釋出。

---

## 1. 主城主題曲：丹納克風車街（Danac — Turning Vanes & Warm Bread）

- **情緒關鍵詞**：清冽高原微風、樸實溫暖、節奏安穩卻藏著一絲前線才懂的珍貴鬆弛感
- **BPM / 拍號 / 調性**：98 BPM · 6/8 拍（呼應風車葉片緩慢圓周轉動的律動）· G 大調
- **主奏樂器**：木吉他分解和弦、愛爾蘭長笛（Wooden Flute）與中提琴交替主奏、柔和手風琴長音、輕巧的框鼓（Bodhrán）模擬遠處磨坊節拍
- **結構與循環點（Loop）**：
  - `0:00–0:20`：木吉他 6/8 拍分解和弦搭配極輕風聲，帶出風車轉動的空間感
  - `0:20–1:04`：木長笛吹出清爽開闊的主旋律，中提琴在下方溫柔呼應
  - `1:04–1:34`：轉入 E 小調，手風琴與大提琴拉長音（映照城牆外暗湧的前線壓力與紅名警戒）
  - `1:34–1:56`：平滑回歸 G 大調，無縫循環回 `0:00`
- **AI / 編曲參考 Prompt**：
  `Breezy highland windmill town theme, acoustic guitar 6/8 arpeggios, warm wooden flute and viola melody, soft accordion pad, subtle bodhran pulse, comforting yet slightly bittersweet medieval atmosphere, seamless loop, 98 BPM, 6/8 time, G major`

---

## 2. 野外與風之高原氛圍（The Wind Plateau & Shear Canyon）

- **動態三段變奏**：
  1. **南坡・靜憩古樹坡（晴朗午後）**：極簡原聲鋼琴與單把大提琴極輕長音（68 BPM，D 大調），刻意保留 40% 靜默空間，讓高原微風吹過草海與樹葉的沙沙聲主導聽覺，還原「連緊繃的前線劍士都會不小心睡著」的鬆弛氛圍。
  2. **剪風峽谷（強風警戒）**：移除柔和木管，改由低音大提琴拉出急促的碎弓（Tremolo），疊加高空風切穿過岩縫的低頻哨音，強化壓迫感。
  3. **入夜城鎮（圈內疑雲態）**：餐館外街道幾乎無配樂，僅保留遠處風車軸偶爾發出的金屬「喀」聲與巡邏靴步聲，凸顯 Act VI 安全區內的心理張力。

---

## 3. 迷宮區氛圍：風脊迷宮塔（Windspine Spire）

- **聲景與配樂融合**：
  - 以巨型冷鋼風洞的共鳴低音為底，疊加規律的鐵鍊晃動聲與遠方風閘開合的金屬撞擊。
  - 當玩家位於「靜風掩體帶」時，高頻風噪瞬間退去，只剩清冷的單音鐘琴（Tubular Bell）與自身呼吸聲，形成極強的動靜對比。

---

## 4. 守層 Boss 戰配樂：《斷風之律（Arbiter of the Gale）》

- **Phase 1（順風調律・HP 100%–65%）**：
  - **BPM / 調性**：138 BPM · 4/4 拍 · D 小調
  - **編制**：急促小提琴與中提琴十六分音符切分模擬破風速度，搭配乾脆的定音鼓與金屬打鐵聲對應冷鋼重劍交鋒。
- **Phase 2（亂流鎖閘・HP 65%–25%）**：
  - **轉場設計**：每當場地風向旋轉 90°，音樂加入一記低音銅管重擊與拉高的弦樂半音滑奏，節奏推升至 **146 BPM**，逼出全團順時針轉陣的緊迫感。
- **Phase 3（棄翼斷風・HP 25%–0%）**：
  - **高潮配置**：轉入 **E 小調**，風噪漸退而純鋼鐵劍戟交鳴與高速管弦齊奏全面爆發，加入莊嚴無詞合唱，凸顯毫無花巧、純憑劍技與 Switch 決勝負的鋼鐵之城終局對決。
- **AI / 編曲參考 Prompt**：
  `High-velocity orchestral boss battle music, driving string ostinato like slicing wind, sharp metallic anvil percussion, aggressive brass hits, dramatic choir in final climax, intense sword-duel momentum, 144 BPM, D minor to E minor`

---

## 5. Demo 目前使用的音樂與天氣參數

本層專屬曲，依上面第 1～4 節寫成樂譜，由共用合成器（`docs/shared/audio/synth/`）在瀏覽器即時演奏，沒有音檔。AI 輔助作曲（ai_assisted），旋律為原創、未取樣，以 CC BY-SA 4.0 釋出；已由層主 @andyy0216 於 2026-12-26 審聽（human_reviewed: true）。

| 場景 | 樂譜 | 曲名 | 速度 |
| :--- | :--- | :--- | :--- |
| 丹納克城內 | `danac-town` | 丹納克風車街 | 98，6/8 |
| 城外高原、大榆樹 | `danac-plateau` | 靜憩古樹坡 | 68，4/4 |
| 剪風峽谷 | `danac-canyon` | 剪風峽谷 | 84，4/4 |
| 風脊迷宮塔 | `spire-low` ＋ `spire-bell` | 風洞／靜風，兩層同時播放：有風時低鳴變強、鐘琴隱去，無風處只剩鐘琴與微弱底音 | 60，4/4 |
| 守層 Boss 房 | `gale-boss` | 順風調律 | 138，4/4 |

- 樂譜在 `docs/demos/floor-059/music/`，由 `node floors/floor-059/tools/build_music.mjs` 產生，要改旋律請改這支程式；試聽頁是同目錄的 `index.html`。
- 選曲、音量與殘響在 `docs/demos/floor-059/danac-music.js`。
- 與規格不同處：合成器只有基本波形，木吉他、長笛、提琴是近似音色；Boss 第二、三階段的曲子等戰鬥實作時再寫；城鎮夜間近乎靜音、南坡完全靜默尚未做。
- 天氣使用共用天空與近景天氣（`docs/shared/sky/`、`docs/shared/near-weather/`），參數在 `danac-sky.js`，對應 `environment.yaml` 的四種天氣，另有跟隨塔鐘的現在時刻。
- 迷宮塔另有一道隨風力變化的程式風聲，用來提示強風。
