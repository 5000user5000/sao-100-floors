---
floor: 11
audio_pack_id: "audio-floor-011"
composer_or_curator: "@james941022"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "AI 協助編寫原創編曲規格與生成 Prompt，待人類審閱，送交社群審核（🔵社群校對期）；不使用官方 OST"
human_curator: "@james941022"
---

# 🎵 第 11 層音樂與聲景規格（Floor 11 Audio Spec）

> 本檔案定義第 11 層【本計畫原創】配樂藍圖。嚴禁官方商業原聲帶（OST）或無授權音檔；僅提交原創編曲規格與可復現的 AI 作曲 Prompt，歡迎以 CC BY-SA 4.0 提交原創 MIDI / OGG 實現。
>
> 整層聲音設計的底層是**鋼索低鳴**：風穿過三段吊橋的鋼索，音高隨載重與索的張力微微變化——橋越重，鳴聲越沉。音樂不蓋住它，而是把它當作全層的低音弦：主城是索鳴被市集與錘聲包住的樣子，橋谷是索鳴本身，Boss 戰是索鳴被巨猿一把攥住、音高陡然改變的那一刻。
>
> **承重動機（全層統一，原創）**：兩個音——低沉的長音（負重）與一聲清脆的金屬定音（秤平／通行），間隔為完全四度。主城裡它是低音提琴長音與秤錘定音，橋谷裡它是索鳴與橋欄輕敲，Boss 戰裡它是配重下沉的低鳴與 Switch 窗口開啟的定音。

## 1. 主城主題曲《塔夫特的秤》（Taft — Town）

- **情緒關鍵詞**：台地日常、秩序與斤兩、出發前的清點
- **BPM / 拍號 / 調性**：84 BPM · 4/4 拍 · G 大調（混利底亞色彩）
- **核心配器**：低音提琴撥弦奏承重動機的低音長音、鋼片琴與秤錘擬音回應定音、木吉他與手風琴鋪日常和聲、遠處鉚工坊打鉚聲以極弱打擊層混入；背景混入市集人聲、挑夫號子與若有似無的鋼索低鳴
- **動態變奏**：
  - **清晨**：完整編制，秤錘定音最清晰，過秤排隊的人聲浮在前景
  - **正午**：抽掉手風琴，木吉他與打鉚聲接手，商隊裝卸的節奏感浮上來
  - **入夜**：只剩鋼片琴單音與懸橋亭的杯盤聲，索鳴回到前景
- **結構與循環點（Loop）**：1:36 無縫循環（seamless loop），三段共用和聲，秤錘定音作銜接
- **AI / 編曲參考 Prompt**：`Original bridgehead plateau town theme, double bass pizzicato low tones, celesta and scale-weight chime replies, acoustic guitar and accordion daily-life harmony, distant riveting hammer taps, market voices and porter work chants, faint steel cable hum underneath, warm and orderly, seamless loop, 84 BPM, 4/4 time, G major mixolydian`

## 2. 野外氛圍《鋼鐵橋谷》（Field — Steel Bridge Canyon）

- **情緒關鍵詞**：高空、張力、一步一斤兩
- **BPM / 拍號 / 調性**：72 BPM · 3/4 拍 · D 多利安調式，橋面微顫的律動近似三拍搖晃
- **核心配器**：鋼索低鳴為持續低音層（音高隨橋段載重變化，近橋段沉穩、中索段升高、遠塔段最緊）、中提琴長音與橋欄輕敲擬音呈現承重動機、谷底水聲與索道蝠振翅為事件層；無鼓組，腳步鋼鳴即節奏
- **動態變奏**：
  - **近橋段**：完整氛圍層，索鳴沉穩，岩壁採集聲偶入
  - **中索段**：抽掉中提琴，索鳴音高升高，風聲與蝠翼聲浮上來
  - **遠塔段**：只剩索鳴與橋欄輕敲，音樂本身變得「不敢加重」
  - **檢修棧道**：無音樂。只有木板吱呀、鉚釘呻吟與呼吸——單人通行的安靜即設計
- **結構與循環點（Loop）**：每段 2:00 無縫循環（seamless loop），跨段以索鳴音高滑移交叉淡化，不設硬切點
- **AI / 編曲參考 Prompt**：`Steel suspension bridge canyon ambience, singing steel cables as a continuous low drone shifting pitch with load, viola long tones, railing taps as a two-note motif, canyon river far below, bat wings near the cables, thinning to near silence on the far span, no drums, seamless loop, 72 BPM, 3/4 time, D dorian`

## 3. 迷宮氛圍《配重井》（Labyrinth — Bridge Tower）

- **情緒關鍵詞**：垂直、機油與鐵鏽、機關的呼吸
- **BPM / 拍號 / 調性**：60 BPM · 4/4 拍 · A 小調，一拍一秒，與配重井絞盤的轉動週期對齊
- **核心配器**：低音鋼琴與大提琴震音、絞盤與滑輪擬音、鉚釘柱升降的金屬摩擦聲；承重動機被拉長為每兩小節一輪，定音只在升降梯平衡的瞬間響起——玩家聽到完整動機，就知道站位對了
- **結構與循環點（Loop）**：1:04 無縫循環（seamless loop），絞盤與平衡事件音效為獨立觸發層
- **AI / 編曲參考 Prompt**：`Dark vertical bridge-tower labyrinth ambience, slow one-second pulse, low piano and cello tremolo, winch and pulley creaks, riveted column elevator metal friction, a two-note motif completed only when the counterweight balances, no melody, seamless loop, 60 BPM, 4/4 time, A minor`

## 4. 守層 Boss 戰《鐵索巨猿・磐負》（Banfu — Original Boss）

> Boss 為【本計畫原創】（原作未描寫），音樂同為原創規格。核心設計：**索鳴即血壓**。巨猿攀索時索鳴音高被攥得陡升，砸配重時低鳴下沉；玩家用耳朵讀傾角，定音響起即 Switch 窗口。

- **Phase 1（攀索試探，100–70%）**：112 BPM · 4/4 拍 · D 多利安調式轉小調。低音提琴與定音鼓疏落落點，承重動機由鋼片琴完整呈現；巨猿每次攀索改傾角前，索鳴先升高作聽覺預告。
- **Phase 2（砸配重，70–35%）**：升至 124 BPM，加入配重下沉的低鳴擬音作打擊節拍；平台段落下沉瞬間全曲抽空 0.5 秒，只剩鋼構呻吟——站錯邊的玩家先聽見安靜，才感覺到傾斜。
- **Phase 3（斷索狂怒，35–0%）**：132 BPM，動機順序倒置（定音先行、低音遲到），製造「橋要斷了」的聽覺假象；斷索前搖 1.2 秒內索鳴拉到最高音並全曲停頓，硬直窗口以完整動機齊奏宣告集火時機。任何高傷技前搖 ≥0.8 秒雙提示的規則在此以索鳴（聽覺）＋傾角（視覺）落實。
- **結尾**：巨猿倒下後不接勝利號角，只回到主城主題的秤錘定音與重新沉穩的索鳴——橋還在，秤還在，明天照常有人過橋。
- **AI / 編曲參考 Prompt**：`Epic battle against a giant iron-chain bridge ape on a suspended tower platform, double bass and timpani sparse hits, steel cable hum bending in pitch as the ape climbs and tilts the arena, counterweight drops as deep percussive booms, sudden silence before platform sections sink, a two-note motif announcing switch windows, no choir, no magic sparkle, seamless loop, 112 BPM accelerating through phases to 132 BPM, 4/4 time, D dorian to D minor`
