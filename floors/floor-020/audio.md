---
floor: 20
audio_pack_id: "audio-floor-020"
composer_or_curator: "@SYZBZ"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "人類層主定聲音概念（影子循環即動態配樂、石磬報時、三音影線動機）；AI 協助編寫編曲規格與生成 Prompt，經人工審校整合"
human_curator: "@SYZBZ"
---

# 🎵 第 20 層音樂與聲景規格（Floor 20 Audio Spec）

> 本檔案定義第 20 層原創配樂的風格藍圖。嚴禁官方商業原聲帶（OST）或無授權音檔；僅提交原創編曲規格與可復現的 AI 作曲 Prompt，歡迎以 CC BY-SA 4.0 提交原創 MIDI / OGG 實現。
>
> 整層聲音設計的底層是**時間**：人工天穹光源的 120 分鐘循環（晨影 25 分 → 正午 35 分 → 昏影 25 分 → 夜幕 35 分）同時是配樂的動態分段。玩家不用看時刻表，聽配器增減就知道影子走到哪了。
>
> **影線動機（全層統一）**：三個音——低、中、高，間隔為四度與五度，象徵影線掃過三道刻痕槽。主城、野外、迷宮、Boss 四段配樂共用此動機，變奏方式不同：主城是它被市集人聲包住的樣子，迷宮是它被拉長到幾乎聽不出來的樣子，Boss 戰是它被敲成警報的樣子。

## 1. 主城主題曲《長影帶的早市》（Shadeclock Town）

- **情緒關鍵詞**：曬得發亮的生活感、搬攤的忙碌、涼影裡的鬆一口氣
- **BPM / 拍號 / 調性**：100 BPM · 4/4 拍 · D 大調
- **核心配器**：魯特琴撥弦打底、木笛吹影線動機的主旋律、維奧爾琴長音墊、框鼓輕拍；背景層混入市集人聲、遮陽布被風掀動的拍打聲，以及每逢時段交界由測繪公會敲響的石磬——一聲，代表影子換班了
- **動態變奏（與影子循環連動）**：
  - **晨影**：完整編制，木笛旋律明亮，搬攤鈴聲在樂句之間穿插
  - **正午**：抽掉框鼓與魯特琴的低音，弦樂改用高音泛音與極弱的持續音，混入熱浪中昆蟲的細鳴——音樂本身變得「曬」，玩家走進涼排街道的陰影時，低音配器才逐件加回來，用聽覺標示陰影邊界
  - **昏影**：調性轉向 D 混合利底亞，維奧爾琴接手主旋律，節奏感放緩，石磬在段落結尾敲兩聲
  - **夜幕**：只剩魯特琴單音撥弦與遠處石梟叫聲，石磬三聲後音樂完全讓位給夜間聲景（冷卻中的石陣偶爾發出細微的收縮聲）
- **結構與循環點（Loop）**：每時段一個 1:20 無縫循環，四段共用同一和聲進行，時段交界以石磬聲銜接，不中斷
- **AI / 編曲參考 Prompt**：`Original medieval fantasy market town theme on a sun-drenched plain, lute arpeggios, recorder melody built on a three-note rising motif, viola da gamba pad, soft frame drum, market ambience and canvas awnings flapping, a single stone chime marking the hour, bright but never saccharine, seamless loop, 100 BPM, 4/4 time, D major`

## 2. 野外氛圍《影線以西》（Sun Plain — Field）

- **情緒關鍵詞**：開闊、曝曬、跟著影子走的專注
- **BPM / 拍號 / 調性**：84 BPM · 3/4 拍 · A 大調（正午轉 A 小調色彩）
- **核心配器**：獨奏大提琴拉長音、魯特琴稀疏撥弦、草浪聲與熱風聲作為持續背景層；影線動機以石磬的遠距離回聲出現，間隔隨玩家與最近巨石影子的距離縮短而變密——離影子越遠，動機越稀疏，像訊號衰減
- **動態變奏（與影子循環連動）**：
  - **晨影 / 昏影**：大提琴旋律完整，草浪聲平穩；進入逐影狼的獵道範圍時，低音弦樂加入不規則的撥奏提示，但不直接轉入戰鬥音樂——狼群還在觀察
  - **正午**：旋律被熱浪「曬乾」：大提琴長音逐漸走音式滑降（微分音下墜），高頻蟲鳴與眩光感的弦樂泛音接管，耐力消耗加快的狀態用音樂的乾渴感傳達；踏入巨石陰影的瞬間，蟲鳴與泛音同時切斷，只剩涼風與草聲——陰影的涼意先被耳朵聽見
  - **夜幕**：抽掉全部旋律配器，只剩草浪、石梟叫聲與石陣冷卻的細響；影線動機改由夜風穿過石縫的哨音偶然拼出，不保證完整
- **結構與循環點（Loop）**：2:00 無縫循環，動態層以交叉淡化進出，不設硬切點
- **AI / 編曲參考 Prompt**：`Sparse open-plain adventure ambience under harsh sunlight, solo cello long tones, sparse lute, golden grass rustling in hot wind, distant stone chime echoing a three-note motif, heat-haze string harmonics at noon, cool shade silence, no percussion, seamless loop, 84 BPM, 3/4 time`

## 3. 迷宮氛圍《石門校準》（Calibration Gate & Labyrinth）

- **情緒關鍵詞**：等待的壓迫、機關的呼吸、差一寸的焦躁
- **BPM / 拍號 / 調性**：60 BPM · 4/4 拍 · G 小調，一拍一秒，與影線移動的速度感對齊——玩家在門前等待時，音樂就是倒數計時器
- **核心配器**：低音大提琴震音、配重鐵鏈與石門滑軌的擬音打擊、溫差石板被影線覆蓋、表面驟冷收縮時發出的細微石鳴；影線動機被拉長為每小節一個音，第三個音只在三道刻痕槽全被覆蓋、石門開啟的瞬間才完整響起——玩家聽到完整動機，就知道門開了，不必看畫面
- **動態變奏**：
  - **窗口外等待**：只有低音震音與每 8 小節一次的鐵鏈輕響，節奏嚴格不變，製造「時間不等人」的壓迫
  - **窗口接近（影線掃入門面）**：石鳴逐漸加密，低音震音加入心跳式撥奏；校準守衛獸接近刻痕槽時，擬音打擊轉為不規則，提示玩家去驅趕
  - **塔內**：節奏鎖定機關齒輪的轉動，加入遠處鋼柱熱脹冷縮的低鳴；無主旋律，影線動機只以回聲碎片出現
- **結構與循環點（Loop）**：1:04 無縫循環（16 小節），窗口事件音效為獨立觸發層，不打斷循環
- **AI / 編曲參考 Prompt**：`Dark labyrinth ambience before a giant stone gate, slow one-beat-per-second pulse, deep cello tremolo, counterweight chains and stone slab grinding, faint resonant stone chimes as shadow crosses carved grooves, a three-note motif stretched across bars and completed only when the gate opens, no melody, seamless loop, 60 BPM, G minor`

## 4. 守層 Boss 戰《守晷者》（The Gnomon Warden）

- **Phase 1（晨影校準）**：126 BPM · G 小調。弦樂切分與戰鼓打底，影線動機改由銅管以短促齊奏敲出，每次晷針刃的影子開始預覽攻擊軌跡時，動機完整響一次作為聽覺前搖——玩家可以背對守晷者，靠耳朵判斷刃影掃到哪了。機關的齒輪聲與配重落下聲混入打擊組，節奏與其動作週期鎖定。
- **Phase 2（正午收束）**：升至 138 BPM，加入石磬的密集敲擊對應安全陰影收窄成旋轉的窄楔形；高頻弦樂泛音持續鋪底製造眩光與熱壓，站進陰影區時泛音層立即抽掉——與野外正午相同的聽覺語言，玩家不用重新學習。背鏡棘輪聲成為背景節拍，其中一片音高異常，正是情報差殺機的聽覺伏筆。
- **Phase 3（昏影逆轉）**：144 BPM 並轉 A 小調，守晷者旋轉方向反轉，影線動機也跟著鏡像——三個音的順序倒置（高、中、低），玩家用耳朵就能確認方向感已經翻面。最終校準的光環收縮期間全曲抽空，只剩棘輪整齊劃一的聲響與鋼柱受熱的低鳴；機關過載停轉的 5 秒，以完整動機的銅管齊奏宣告總輸出窗口開啟。
- **結尾**：Boss 倒下後不接勝利號角，只回到主城主題的魯特琴單音撥弦與一聲石磬——影子照常移動，時間沒有為任何人停下。
- **AI / 編曲參考 Prompt**：`Epic boss battle against a colossal clockwork stone guardian, driving string ostinato, war drums locked to gear mechanisms, brass stabbing a three-note motif as warning before the safe shadow zone rotates, searing high string harmonics for blinding sunlight that vanish inside shadow, sudden silence before heavy attacks, no choir, no magic sparkle, 126 BPM, G minor`


## 5. 實作檔案（Implementation）

依上述規格完成的原創實作（CC BY-SA 4.0），影線動機定為 D4→G4→D5（四度＋五度）：

| 曲目 | MIDI | OGG 試聽 | 規格 |
| :--- | :--- | :--- | :--- |
| 《長影帶的早市》主城主題 | [`audio/01-shadeclock-town.mid`](./audio/01-shadeclock-town.mid) | [`audio/01-shadeclock-town.ogg`](./audio/01-shadeclock-town.ogg) | 100 BPM · 4/4 · D 大調 · 16 小節循環 |
| 《影線以西》野外氛圍 | [`audio/02-sun-plain-field.mid`](./audio/02-sun-plain-field.mid) | [`audio/02-sun-plain-field.ogg`](./audio/02-sun-plain-field.ogg) | 84 BPM · 3/4 · A 大調 · 16 小節循環 |
| 《石門校準》迷宮氛圍 | [`audio/03-calibration-gate.mid`](./audio/03-calibration-gate.mid) | [`audio/03-calibration-gate.ogg`](./audio/03-calibration-gate.ogg) | 60 BPM · 4/4 · G 小調 · 16 小節，第三音只在石門開啟時響起 |
| 《守晷者》Boss 戰 | [`audio/04-gnomon-warden.mid`](./audio/04-gnomon-warden.mid) | [`audio/04-gnomon-warden.ogg`](./audio/04-gnomon-warden.ogg) | 126→138→144 BPM 三階段，Phase 3 動機倒置，結尾回到魯特琴＋石磬 |

> 說明：本版為單一循環實作，主城/野外的四時段動態分層（晨影/正午/昏影/夜幕）為後續擴充；音色為合成實現，旋律、和聲與動機依規格。
