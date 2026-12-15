---
floor: 55
audio_pack_id: "audio-floor-055"
composer_or_curator: "@roblox01011"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "AI 協助編寫原創編曲規格與生成 Prompt，待人類審閱；不使用官方 OST"
human_curator: "@roblox01011"
---

# 🎵 第 55 層音樂與聲景規格（Floor 55 Audio Spec）

> 本檔案定義第 55 層原創配樂藍圖。嚴禁官方商業原聲帶（OST）或無授權音檔；僅提交原創編曲規格與可復現的 AI 作曲 Prompt，歡迎以 CC BY-SA 4.0 提交原創 MIDI / OGG 實現。
>
> 整層聲音設計的底層是**三種天氣**：草原主城的秩序、峽谷的乾熱揚塵、西山的雪與水晶。玩家不用看地圖，聽配器與風聲質地就知道自己走進哪一區。
>
> **要塞動機（全層統一，原創）**：三個音——低、中、低，間隔為五度與四度，象徵哨聲、旗幟與回應。主城是它被市集人聲包住的樣子，雪原是它被風雪拉長到幾乎聽不出來的樣子，Boss 戰是它被閥門聲敲成警報的樣子。

## 1. 主城主題曲《鋼門清晨》（Granzam — Town）

- **情緒關鍵詞**：紀律、冷風、出征前的安靜、生活仍在繼續
- **BPM / 拍號 / 調性**：92 BPM · 4/4 拍 · D 大調（帶混合利底亞色彩）
- **核心配器**：低音弦樂穩步行進、法國號吹要塞動機、魯特琴與木笛交錯生活旋律、輕軍鼓只在樂句結尾出現；背景混入旗幟拍打、鍛爐遠聲與公告板前人聲
- **動態變奏**：
  - **清晨出征**：完整編制，軍鼓與法國號最清晰
  - **正午生活**：抽掉軍鼓，木笛與魯特琴接手，食堂與市集聲浮上來
  - **入夜歸城**：只剩低音弦樂與單一法國號長音，路燈與總部塔樓燈火的安靜感
- **結構與循環點（Loop）**：1:30 無縫循環，三段共用和聲，換哨鐘聲作銜接
- **AI / 編曲參考 Prompt**：`Original medieval steel fortress town theme at dawn, disciplined low strings, French horn three-note motif, lute and recorder daily-life melody, soft military drum only at phrase endings, banners flapping in cold wind, distant forge, hopeful but never triumphant, seamless loop, 92 BPM, 4/4 time, D major`

## 2. 野外氛圍《三種天氣》（Field — Grassland / Canyon / Snow）

- **草原**：84 BPM · 3/4 拍 · A 大調。獨奏大提琴長音、草浪風聲、遠處牧鈴；要塞動機以哨聲遠距離出現。
- **峽谷**：72 BPM · 4/4 拍 · E 小調。低音撥弦模仿碎石、揚塵風聲作持續層、岩壁回聲把動機打碎；揚塵時段高頻被抽掉，音樂本身變得「看不清」。
- **雪原／西山**：60 BPM · 3/4 拍 · B 小調。鋼琴高音單音如水晶柱反光、弦樂泛音如冰面、風雪聲為底；白龍接近時加入低頻呼吸般的脈動，但不直接轉戰鬥音樂——牠還在觀察。
- **結構與循環點（Loop）**：每區 2:00 無縫循環，跨區以風聲交叉淡化，不設硬切點
- **AI / 編曲參考 Prompt**：`Sparse three-climate field ambience, grassland cello and wind, arid canyon dust and rock echoes, snowy crystal mountain piano harmonics and blizzard, a distant three-note fortress motif transformed by weather, no percussion, seamless loop, 72 BPM`

## 3. 迷宮氛圍《峽谷鑄造層》（Labyrinth）

- **情緒關鍵詞**：乾熱、機關呼吸、風道開合的壓迫
- **BPM / 拍號 / 調性**：66 BPM · 4/4 拍 · G 小調，一拍接近一秒，與風道循環對齊
- **核心配器**：低音大提琴震音、配重鐵鏈與閥門擬音、冷卻水槽滴水聲；要塞動機被拉長為每小節一個音，第三個音只在風向切換瞬間完整響起——玩家聽到完整動機，就知道風向變了
- **結構與循環點（Loop）**：1:04 無縫循環，風向事件音效為獨立觸發層
- **AI / 編曲參考 Prompt**：`Dark labyrinth ambience inside a canyon forge, slow pulse, deep cello tremolo, counterweight chains, valve mechanisms, cooling water drips, a three-note motif stretched across bars and completed only when wind direction changes, no melody, seamless loop, 66 BPM, G minor`

## 4. 守層 Boss 戰《裂谷鑄鐵君主》（Balkan — Original Boss）

> Boss 為本計畫原創（原作未描寫），音樂同為原創規格。

- **Phase 1（鑄爐點火）**：132 BPM · G 小調。弦樂切分與戰鼓打底，要塞動機改由銅管短促齊奏，每次巨刃影子預覽軌跡時動機完整響一次作聽覺前搖。
- **Phase 2（三氣候開閥）**：升至 142 BPM，加入風道閥門聲作打擊節拍，其中一根音高異常，正是情報差殺機的聽覺伏筆；揚塵段抽掉高頻，冷風段加入弦樂泛音。
- **Phase 3（君主熄火）**：148 BPM 轉 A 小調，動機順序倒置；最終開閥的熱浪環收縮期間全曲抽空，只剩閥門整齊聲與鑄芯低鳴，過載停轉 6 秒以完整動機銅管齊奏宣告總輸出窗口。
- **結尾**：Boss 倒下後不接勝利號角，只回到主城主題的法國號單音與一聲換哨鐘——要塞照常運轉，風照常從西門灌進來。
- **AI / 編曲參考 Prompt**：`Epic boss battle against a colossal iron forge sovereign in a canyon labyrinth, driving string ostinato, war drums locked to valve mechanisms, brass stabbing a three-note motif as warning before wind direction changes, dust-muted highs and icy harmonics alternating, sudden silence before heavy attacks, no choir, no magic sparkle, 132 BPM, G minor`
