---
floor: 80
audio_pack_id: "audio-floor-080"
composer_or_curator: "@jeffery0103"
license: "CC-BY-SA-4.0"
ai_assisted: true
human_curator: "@jeffery0103"
---

# 🎵 第 80 層音樂與聲景規格（Floor 80 Audio Spec）

> 本檔案定義第 80 層原創配樂與聲景的風格藍圖。嚴禁官方 OST 或未授權音檔；歡迎提交原創 MIDI / OGG 連結或改進編曲。本層的聲音靈魂是**「極寒寂靜 × 鋼鐵共振 × 暖爐微光」**：平流層的空曠感要靠留白與冷峻低頻撐起來，只有在走進餘燼亭暖爐旁時，音樂才真正帶回人的溫度。

---

## 1. 主城主題曲《雲上餘燼》（Helios Outpost — Hearth Above the Clouds）
- **情緒關鍵詞**：高空孤寂中的溫暖歇腳處、重逢與喘息、鐵與木炭的氣息
- **BPM / 拍號 / 調性**：84 BPM · 3/4 拍 · D 大調（帶微妙 B 小調轉折）
- **核心配器**：獨奏大提琴溫暖長音、原聲尼龍吉他分解和弦、微弱的手風琴持續音；背景層混入防風門外遙遠的低風聲與室內鑄鐵暖爐的木炭噼啪聲
- **動態變奏**：玩家跨出主城穹頂南端 `24 × 18 m` 鋼製防風門框、踏上「星穹觀測懸橋」時，吉他與手風琴在 2 秒內淡出，只留下獨奏大提琴的單音延留與驟然放大的平流層冷風聲——完整烘托「雲上第一眼」的靜默震撼。
- **結構與循環點（Loop）**：0:00–1:47.1（完整 50 小節無縫循環）
- **AI / 編曲參考 Prompt**：`Intimate high-altitude outpost town theme, warm solo cello melody, soft nylon acoustic guitar arpeggios, subtle accordion pad, faint crackling iron stove fire indoors contrasting with distant stratospheric wind outside, peaceful yet bittersweet, 84 BPM, 3/4 time, D major, seamless loop`

---

## 2. 野外與外殼棧道氛圍《八十層的鋼骨》（Outer Truss Walkway）
- **情緒關鍵詞**：渺小、清冽、暴露在星穹與巨型鋼鐵結構之間的敬畏感
- **BPM / 拍號 / 調性**：76 BPM · 4/4 拍 · F# 小調
- **核心配器**：極簡冷色調鋼琴高音點綴、低音大提琴 52 Hz 模擬鋼樑共振的長弓泛音、金屬風鈴般的鐵片敲擊；無鼓組
- **動態變奏**：陣風升至 24 m/s 以上時，音樂自動套用低通濾波退居幕後，讓外殼鋼索升高半音的金屬嗡鳴清晰浮現作為 1.0 秒前兆；若世界旗標 `flag_f080_brazier_network_lit` 已啟用，經過暖爐台時會柔和淡入一小段木吉他動機。
- **AI / 編曲參考 Prompt**：`Minimalist high-altitude industrial-fantasy exploration ambience, sparse cold high-register piano notes, deep 52Hz bowed contrabass steel girder resonance, howling stratospheric wind, vast clear sky above cloud sea, no drums, loopable, 76 BPM, F# minor`

---

## 3. 迷宮氛圍《齒輪風道節拍》（Gearwork Wind-Tunnel Core）
- **情緒關鍵詞**：精密機械的壓迫感、20 秒一輪的呼吸節律、等待時機的屏息
- **BPM / 拍號 / 調性**：90 BPM · 4/4 拍 · C 小調（每 30 拍 = 20 秒，精準對齊風道換向週期！）
- **核心配器**：低沉金屬棘輪與配重鏈條的規律節奏、低音銅管斷奏、模擬高壓氣體洩放的白噪音掃頻、大提琴十六分音符緊湊低音線
- **結構與循環點（Loop）**：0:00–1:20（完整涵蓋 4 次風道換向週期）
- **AI / 編曲參考 Prompt**：`Mechanical clockwork wind-tunnel dungeon ambience, rhythmic iron gear ticks and counterweight chain clanks locked to a 20-second pressure cycle, tense cello ostinato, brass stabs, pressurized air hisses, metallic cavern reverb, no magic chimes, 90 BPM, C minor, seamless loop`

---

## 4. 守層 Boss 戰《蒼穹鋼翼・阿爾泰爾》（Altair, the Stratos Truss Warden）
- **Phase 1（破雲外甲板）**：128 BPM · E 小調。厚重定音鼓與鐵砧打擊撐出數十噸鋼鐵巨像的壓迫感，搭配高張力小提琴切分弦樂；當 Boss 張翼截風前 1.4 秒，全曲低頻驟降、只剩高空強風抽氣聲，讓玩家能直覺抓緊錨環。
- **Phase 2（齒輪風道中樞）**：轉 132 BPM · 4/4 拍 · D 小調（每 20 秒 = 完整 11 小節，精準對齊風道換向週期），加入機械棘輪拍點與銅管齊奏；成功拉下雙側配重煞車拉桿卡死飛輪的 6 秒內，打擊組瞬間退場、高音弦樂拉出昂揚英雄主題，明確提示全團 Switch 總攻！
- **Phase 3（破頂星穹桁架）**：加速至 148 BPM 並轉 F# 小調（呼應野外鋼骨主題的升華變奏）。加入緊湊的 4 拍重音呼應「星鋼四連突刺」的 4 坦輪替節奏；終末配重墜落前 1.6 秒全曲收束為單一高頻金屬震音與急促呼吸般的風聲，墜地瞬間重鼓炸響。
- **AI / 編曲參考 Prompt**：`Epic mechanical colossus boss battle above the clouds, heavy anvil percussion and timpani, urgent slicing string ostinato, brass fanfares, rhythmic gearwork clanks, sudden wind-vacuum silence before heavy sweeps, heroic string surge during stagger windows, no sci-fi synths, no magic choir, 128 to 148 BPM, E minor to F# minor`

---

## 5. 程序化鋼鐵聲景（Procedural Steel Soundscape）

> 本節定義 3D 展示頁（`docs/demos/floor-080/index.html`）以純 WebAudio 物理合成（零外部音檔）實作之強風鋼鐵聲景參數。所有層級皆由即時風速模型（陣風脈衝與 20 秒齒輪風道換向週期）與空間距離驅動，並保留既有 `52 Hz` 低鳴、`220 Hz` 風鳴預警管及 20 秒洩氣哨音。

| 聲景層級 | 合成架構與濾波器 | 關鍵參數與觸發條件 | 空間調變 |
|---|---|---|---|
| **1. 破風聲（風的主體）** | 確定性粉紅雜訊低通 + 白噪音帶通 | 低通 `150 Hz`（低頻轟鳴）；帶通 `Q = 5.5`、中心頻率隨風速滑動於 `300–900 Hz`（呼嘯），兩者同步受陣風包絡調變 | 經穹頂總線低通 |
| **2. 鋼索嘯音（風弦）** | 4 條高 Q 帶通雜訊並聯 | 基準頻率 `[240, 360, 540, 780] Hz`（`Q = 18–24`）依風速線性縮放；陣風波峰前 `1.0 s` 整體升高 `+1 半音`（`×1.059463`）作為「鋼索升半音前兆」 | 送入殘響並經穹頂總線低通 |
| **3. 鋼樑擠壓呻吟** | 鋸齒波振盪器 + LFO 音高彎曲 + 共振低通 | 基頻 `62 Hz`（±`14 Hz`、`0.18 Hz` LFO 彎曲），低通 `180 Hz`（`Q = 4.5`）；於陣風波峰或 20 秒風道換向前／後 `1.5 s` 觸發增強 | 依玩家至最近桁架／懸橋／棧道距離縮放（`0.25 + 0.75·e^(-d/60)`） |
| **4. 吱嘎聲（黏滑摩擦）** | 變動脈衝串（鋸齒波 + 三角 LFO）+ 帶通 | 脈衝率 `18–66 Hz`（基準 `42 Hz ± 24 Hz`、`0.31 Hz` LFO），共振帶通 `900–1650 Hz`（`Q = 6.0`） | 依最近桁架／懸橋／棧道距離縮放 |
| **5. 金屬撕裂尖嘯** | FM 合成（載波 `1680 Hz` / 調變 `260 Hz`）+ 高共振雜訊 | 僅在有效風速 `≥ 24 m/s` 時偶發 `0.6–1.4 s`（冷卻 `6–13 s`）；帶通 `1850 Hz`（`Q = 10.0`） | 送入殘響並經穹頂總線低通 |
| **6. 遠方金屬撞擊** | 4 組非倍頻正弦模態（`[1.0, 2.76, 4.13, 5.41]`） | 每 `8–30 s` 隨機觸發一次，基頻 `155–265 Hz`，`2.8–3.6 s` 指數衰減（「哐～～」） | 經 `1.8 s` 衰減雜訊 `ConvolverNode` 殘響 |
| **空間感與穹頂遮蔽** | `ConvolverNode` 殘響 + 總線 `BiquadFilterNode` | 戶外寬頻直通（`18000 Hz`、`1.0×`）；進入「赫利奧斯破雲站」防風穹頂內自動切換為 `400 Hz` 低通與 `0.38×` 音量衰減 | 全域聲景總線 |

---

## 6. 商隊拉車歌《鐵匠往上走》（Caravan Hauling Song — The Smith Who Went Up）

- **性質**：場景裡的人唱的歌（不是背景音樂）。聲源是拉車的商隊，跟著車移動；玩家離開約 40 m 就聽不清楚。
- **在哪裡唱**：F6 商隊緩衝裝卸坪的東斜坡 `(760, 0) → (910, 40)`，D-6 拉車上坡的時候。
- **跟第 21 層原版的關係**：開頭那一句是固定動機：**七個音，前四後三，兩小節，每小節的步子是「三短一停」**。**4/4 拍，七個等長的四分音符，首調唱名 `5 6 1̇ 7｜6 5 3`，第二小節第 4 拍休止**。原版是 D 大調 `A4 B4 D5 C♯5｜B4 A4 F♯4`，約 ♩=88；笛子吹的版本一律是 D 大調。拉車版是人唱的，調和速度由第 80 層定，音和節奏不改。歌詞第一句七個字，一字一音：前四個字一小節，後三個字一小節（沒有名字／的鐵匠）。動機以外改成一句一應。
- **速度**：**♩=54**，約原版的六成。一拍就是一步，約 1.1 秒，是一隊人拖重物時的短步；每句結尾要拉一下繩；在 72.4 kPa 下唱快了會喘。
- **拍號與腳步**：4/4。唱動機那兩小節時，拉車的人照「三短一停」踩步、不出力；「嘿——拉！」落在每句結尾後的第一個強拍，用力拉繩就在那一拍。
- **調**：**降 B 大調**，動機是 `F3 G3 B♭3 A3｜G3 F3 D3`。一群沒受過訓練、邊拉邊唱的男聲唱得舒服（大約 C3～C4），高空喘的時候不破音，最低音 D3 還壓得過風聲；只移調，音程不變，認得出開頭那一句。
- **配器**：沒有樂器。約 18 歲的男聲領唱（粗、不花俏），六到八人應和；節奏只靠勞動的聲音：繩子拉緊的吱聲、鐵靴踩鋼板、車輪壓過軌縫的喀噠。底下是 F6 原有的聲景：帆布棚啪啪聲、陣風。
- **動態**：切風鋒面接近時風聲蓋過歌聲，歌不加快。戰鬥音效疊在上面，歌不中斷。車拉到坡道邊的錨環扣好之後，最後的「往上走」拉長收掉，接回一般的風聲。
- **AI / 編曲參考 Prompt**：`Slow a cappella work song of a caravan hauling heavy carts up an icy steel ramp, one rough male lead voice calls each line and a crew of six to eight answers "hey, pull" on the downbeat, rope creaks, boots on steel plate and wheel clacks land on the pull, canvas flapping and cold high-altitude wind underneath, no instruments, no drums, weary but steady, 4/4, 54 BPM, B-flat major, the opening phrase is seven even quarter notes F3 G3 B-flat3 A3 | G3 F3 D3 with a rest on beat 4`（原創；不得引用或模仿任何現成歌曲的旋律）

### 歌詞

- 每段四句，一句七個字；每句唱完，拉車的人一起應「嘿——拉！」，同時拉一下繩子。第四句後面的應聲多一小句（重複或回答第四句）。
- **每段的第一句都唱在固定動機上**（三版相同的那一句）。應聲「嘿——拉！」放在第一句**唱完之後**，不插進動機裡。
- **誰寫的**：第一段第一句「沒有名字的鐵匠」是老車夫填的，其他都是孫子後來補的；第三段是孫子到了要拉坡的路段才加的。

> **第一段**
> （領）沒有名字的鐵匠，（眾）嘿——拉！
> （領）背著鐵鎚往上走，（眾）嘿——拉！
> （領）走到哪裡沒人問，（眾）嘿——拉！
> （領）只說上面還有樓。（眾）嘿——拉！還有樓！
>
> **第二段**
> （領）走過幾層打一把，（眾）嘿——拉！
> （領）打好擱下他就走，（眾）嘿——拉！
> （領）刀上沒名只有印，（眾）嘿——拉！
> （領）印子比名留得久。（眾）嘿——拉！留得久！
>
> **第三段**（孫子後來加的，拉坡時才唱）
> （領）鐵匠背的比咱重，（眾）嘿——拉！
> （領）鐵匠爬的坡更陡，（眾）嘿——拉！
> （領）他都沒喊一聲累，（眾）嘿——拉！
> （領）這道小坡拉不動？（眾）嘿——拉！拉得動！
>
> **第四段**
> （領）有人說他到了頂，（眾）嘿——拉！
> （領）也有人說住上頭，（眾）嘿——拉！
> （領）哪一層樓沒人知，（眾）嘿——拉！
> （領）想找他就往上走。（眾）嘿——拉！往上走！
