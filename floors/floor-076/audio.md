---
floor: 76
audio_pack_id: "audio-floor-076"
composer_or_curator: "@STYATSD"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "AI 協助編寫編曲規格與生成 Prompt，待層主人工審校"
human_curator: "@STYATSD"
---

# 🎵 第 76 層音樂與聲景規格（Floor 76 Audio Spec）

> 本檔案定義第 76 層原創配樂的風格藍圖。嚴禁官方商業原聲帶（OST）或無授權音檔；僅提交原創編曲規格與可復現的 AI 作曲 Prompt，歡迎以 CC BY-SA 4.0 提交原創 MIDI / OGG 實現。
>
> 整層聲音設計的底層是**充能**：90 分鐘弧流週期（靜弧 30 分 → 漲弧 20 分 → 滿弧 15 分 → 退弧 25 分）同時是配樂的動態分段。玩家不用看時刻表，聽高頻泛音與電弧細響的密度，就知道光帶走到哪了。另一層底噪是**播報**：廢棄工廠方向，守冊機・零號的聲音以固定間隔重複「遠征人數八十名，歸還人數零名，任務尚未完成。」——主線記名後播報改變，擊破 Boss 後播報任務完成，整層的聲音敘事由這句話開頭與結尾。
>
> **弧光動機（全層統一）**：四個音——低、次高、最高、沉降，象徵弧鐘塔四片鋼片的時段音高。主城、野外、迷宮、Boss 四段配樂共用此動機：主城是它被人聲與油燈包住的樣子，野外是它被風吹散又拼回來的樣子，Boss 戰是它被敲成警報的樣子。

## 1. 主城主題曲《爐心市的油燈》（Furnaceheart City）

- **情緒關鍵詞**：劫後重整的克制、油燈的暖、風裡的決意
- **BPM / 拍號 / 調性**：82 BPM · 4/4 拍 · A 大調（滿弧段落轉 A 混合利底亞）
- **核心配器**：鋼弦吉他指彈打底、英國管吹弧光動機主旋律、大提琴長音墊、框鼓與輕刷；背景層混入主街人聲、油燈罩的細微金屬聲，以及時段交界弧鐘塔的鋼片震鳴
- **動態變奏（與弧流週期連動）**：
  - **靜弧**：完整編制，旋律溫暖，市集聲最濃——這是全鎮人敢走出主街的時段
  - **漲弧**：加入弦樂高音泛音與細密的電弧滋滋聲採樣，節奏感收緊；玩家走進銅柱接地影區時，電弧聲逐層退去，用聽覺標示安全邊界
  - **滿弧**：抽掉框鼓，英國管旋律被拉長成持續音，背景只剩風哨與電弧——音樂本身變得「帶電」，主街之外無人走動
  - **退弧**：只剩吉他單音與大提琴低音，弧鐘沉降音後讓位給夜間聲景（雲海濤聲與鋼架冷縮聲）
- **結構與循環點（Loop）**：每時段一個 1:30 無縫循環，四段共用同一和聲進行，時段交界以弧鐘鋼片聲銜接
- **AI / 編曲參考 Prompt**：`Original steel factory city theme above a sea of clouds, distant gears and steam pipes, fingerstyle steel-string guitar, English horn melody built on a four-note rising-and-falling motif, cello pad, soft frame drum, market ambience and oil-lamp warmth against high-altitude wind, restrained hope after a hard battle, seamless loop, 82 BPM, 4/4 time, A major`

## 2. 野外氛圍《光帶邊緣》（Cloud-Rim Field）

- **情緒關鍵詞**：高空的遼闊、讀光帶的專注、雲海之上的孤獨
- **BPM / 拍號 / 調性**：72 BPM · 3/4 拍 · E 大調（滿弧轉 E 小調色彩）
- **核心配器**：獨奏中提琴拉長音、吉他稀疏泛音、風哨與草浪聲作為持續背景層；弧光動機以遠距離鋼片回聲出現，間隔隨玩家與光帶邊緣的距離縮短而變密——離光帶越近，動機越急，像輻射計數器
- **動態變奏**：
  - **靜弧 / 退弧**：中提琴旋律完整，雲海濤聲平穩；退弧採集時段加入拾晶棚的輕敲晶體聲作為節奏點綴
  - **漲弧**：低音弦樂加入不規則撥奏提示逐弧狼群的獵道範圍，但不直接轉入戰鬥音樂——狼群還在觀察
  - **滿弧**：旋律被電弧聲「充電」：中提琴長音逐漸加入高頻泛音與細微失真，積電層數越高，泛音越密；踏入銅柱接地影區的瞬間，泛音與電弧聲同時切斷，只剩風與草聲——安全先被耳朵聽見

## 3. 迷宮氛圍《導光塔內》（Lightguide Labyrinth）

- **設計原則**：無完整旋律。低頻脈動（約 50 Hz 的機關運轉聲）＋導光鰭片轉角的棘輪聲＋光束掃過感光鎖時的電子式嗡鳴（以弦樂泛音滑音模擬，不使用合成器音色以維持世界觀質感）。
- **機關音效語言**：接地踏板踩下是沉悶的銅響、洩電完成是電弧聲逐層熄滅、感光鎖充能滿格是弧光動機的最高音單獨敲響——玩家閉著眼睛也能聽懂機關狀態。
- **壓迫感來源**：走廊充能金屬的電弧聲在滿弧時段幾乎連成一片，安全區只剩接地溝槽的寂靜；寂靜本身就是情報。

## 4. 守層 Boss 戰配樂《失控的遠征旗艦》（The Runaway Expedition Flagship）

- **Phase 1（巡航砲擊）**：緊湊弦樂切分＋定音鼓，弧光動機以銅管短句形式出現（132 BPM，F# 小調），底層混入汽笛與砲塔轉向的齒輪聲；每次俯衝後低空懸停的核心窗口，配樂短暫抽掉低音，只剩動機的沉降音——聽覺上的「現在打」。
- **Phase 2（船體破損）**：加入混聲合唱的長音與鋼片敲擊，電弧採樣織入節奏層；半血後弧流落雷加入的瞬間，配樂整段抽空一拍，只剩空氣電離的爆鳴，讓情報差的衝擊先被耳朵接收。
- **Phase 3（失控墜落）**：合唱退場，回到 Phase 1 的弦樂切分但速度漸快，弧光動機四音完整連奏的頻率越來越高；旗艦墜落時，動機只奏前三音，最後沉降音由遠方爐心市的弧鐘接住——勝利的聲音從城鎮方向傳來。
- **AI / 編曲參考 Prompt**：`Original epic boss battle theme against a runaway expedition flagship airship above the clouds, driving string ostinato, timpani, brass four-note motif, choir long tones in the middle phase, steam whistle and turret gear sounds, electric arc crackle woven into percussion, physical and architectural rather than magical, 132 BPM, F# minor`
