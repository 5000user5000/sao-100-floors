---
floor: 10
audio_pack_id: "audio-floor-010"
composer_or_curator: "@james941022"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "AI 協助編寫原創編曲規格與生成 Prompt，待人類審閱，送交社群審核（🔵社群校對期）；不使用官方 OST"
human_curator: "@james941022"
---

# 🎵 第 10 層音樂與聲景規格（Floor 10 Audio Spec）

> 本檔案定義第 10 層【本計畫原創】配樂藍圖。嚴禁官方商業原聲帶（OST）或無授權音檔；僅提交原創編曲規格與可復現的 AI 作曲 Prompt，歡迎以 CC BY-SA 4.0 提交原創 MIDI / OGG 實現。
>
> 整層聲音設計的底層是**竹葉聲浪**：它永遠在，隨風向移動，密度即情報。音樂不與它對抗，而是從它裡面長出來——主城是聲浪被市集人聲包住的樣子，竹海是聲浪本身，Boss 戰是聲浪忽然停頓的那一拍。
>
> **靜鋒動機（全層統一，原創）**：兩個音——長音（靜）與短促的切分音（鋒），間隔為完全五度。主城裡它是尺八長音與三味線撥弦，竹海裡它是風聲與竹節脆響，Boss 戰裡它是鞘鳴前的停頓與拔刀聲。

## 1. 主城主題曲《竹取町的清晨》（Taketori-machi — Town）

- **情緒關鍵詞**：安穩、晨霧、日常秩序、出發前的靜
- **BPM / 拍號 / 調性**：76 BPM · 4/4 拍 · D 宮調式（五聲音階）
- **核心配器**：尺八吹靜鋒動機的長音、三味線以撥弦回應短音、箏的流水音型模仿參道水道、輕木魚只在樂句結尾出現；背景混入溪水、木屐與遠處道場木劍聲
- **動態變奏**：
  - **清晨**：完整編制，尺八最清晰，霧氣感以弦樂泛音鋪底
  - **正午**：抽掉尺八，三味線與箏接手，市集人聲浮上來
  - **入夜**：只剩箏的單音與茶屋風鈴，紙窗燈火的安靜感
- **結構與循環點（Loop）**：1:40 無縫循環，三段共用和聲，風鈴聲作銜接
- **AI / 編曲參考 Prompt**：`Original Japanese castle-town morning theme, shakuhachi long tones, shamisen plucked replies, koto flowing arpeggios like a canal, bamboo leaves rustling in wind, wooden clogs on stone pavement, distant wooden sword practice, calm and disciplined, seamless loop, 76 BPM, 4/4 time, D pentatonic`

## 2. 野外氛圍《竹海三圈》（Field — Bamboo Sea）

- **近郊竹林**：68 BPM · 3/4 拍。獨奏箏與竹葉聲浪，採集點附近加入輕鳥鳴；靜鋒動機以風聲與竹節脆響呈現。
- **竹海迷宮**：56 BPM · 無拍號自由節奏。尺八氣息聲與低頻風聲為主，旋律碎片隨霧氣濃度增減——霧越濃，音越少，音樂本身變得「看不清路」。
- **千本鳥居參道**：無音樂。只有腳步、呼吸與越來越稀疏的竹葉聲。安靜是這一區的配樂設計，Boss 房門前的最後 30 秒連風聲都抽掉。
- **結構與循環點（Loop）**：每區 2:00 無縫循環，跨區以竹葉聲浪交叉淡化，不設硬切點
- **AI / 編曲參考 Prompt**：`Sparse bamboo forest ambience, koto fragments dissolving into fog, shakuhachi breath tones, wind waves through bamboo leaves, distant stream as only directional anchor, thinning to near silence on a vermilion torii approach, no percussion, seamless loop, 68 BPM (outer grove) thinning to 56 BPM free rhythm (labyrinth)`

## 3. 迷宮氛圍《竹節迴廊》（Labyrinth）

- **情緒關鍵詞**：潮濕、機關呼吸、水道聲的壓迫
- **BPM / 拍號 / 調性**：62 BPM · 4/4 拍 · A 羽調式，一拍接近一秒，與水道機關循環對齊
- **核心配器**：低音尺八震音、配重與竹製機關擬音、水道滴水聲；靜鋒動機被拉長為每小節一個音，短音只在風向切換瞬間響起——玩家聽到完整動機，就知道風向變了
- **結構與循環點（Loop）**：1:04 無縫循環，風向事件音效為獨立觸發層
- **AI / 編曲參考 Prompt**：`Dark labyrinth ambience under a bamboo sea, slow pulse, deep shakuhachi tremolo, bamboo mechanism creaks, water channel drips, a two-note motif stretched across bars and completed only when wind direction changes, no melody, seamless loop, 62 BPM, 4/4 time, A yu mode (pentatonic)`

## 4. 守層 Boss 戰《竹海劍聖》（Ichimonji — Original Boss）

> Boss 為【本計畫原創】（原作未描寫），音樂同為原創規格。核心設計：**鞘鳴即節拍**。太鼓不打滿拍，只在 Boss 架勢切換與大招前搖時落點，讓玩家用耳朵讀招。

- **Phase 1（上段・試探）**：108 BPM · D 宮調式轉羽調式。三味線切分與太鼓疏落落點，靜鋒動機由尺八完整吹奏，每次一文字斬前搖時動機長音拉長作聽覺預告。
- **Phase 2（中段・看破）**：升至 120 BPM，加入鞘鳴擬音作打擊節拍；看破居合觸發瞬間全曲抽空 0.5 秒，只剩拔刀聲——被反擊的玩家先聽見安靜，才聽見刀。
- **Phase 3（下段・誘敵）**：126 BPM，動機順序倒置（短音先行、長音遲到），製造「破綻」的聽覺假象；奧義・竹海一閃前全曲停頓 1.5 秒，硬直窗口以完整動機齊奏宣告總輸出時機。
- **結尾**：Boss 行禮後不接勝利號角，只回到主城主題的尺八長音與重新落下的竹葉聲——町照常安靜，風照常從南邊來。
- **AI / 編曲參考 Prompt**：`Epic duel against a humanoid sword saint in a bamboo sea arena, shamisen ostinato, sparse taiko hits locked to stance changes, shakuhachi two-note motif as warning before iaido counters, sudden silence before heavy attacks, bamboo leaves rustling as constant bed, no choir, no magic sparkle, 108 BPM accelerating through phases to 126 BPM, seamless loop, D pentatonic minor`
