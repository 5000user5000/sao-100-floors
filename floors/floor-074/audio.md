---
floor: 74
audio_pack_id: "audio-floor-074"
composer_or_curator: "@roblox01011"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "AI 依原作地貌與戰役情緒整理原創配樂規格；不使用官方 OST，待層主逐字審校"
human_curator: "@roblox01011"
---

# 🎵 第 74 層音樂與聲景規格（Audio & Music Spec）

> 本檔案只定義原創配樂與聲景規格。嚴禁上傳官方商業原聲帶（OST）、動畫音檔或未授權素材；歡迎以 CC BY-SA 4.0 提交原創 MIDI／OGG 實現。
>
> 第 74 層的聲音核心是**退路消失的瞬間**。卡姆戴特還有市集、旗繩與熱湯的聲音；老林把聲音悶住；藍花草甸只剩風；迷宮裡回音開始騙人；Boss 房門關上後，結晶的清脆提示聲不再出現，只剩藍火、呼吸與斬馬刀拖地的火花。

**雙劍動機（本計畫原創）**：兩個短音，一低一高，間隔極短，像兩把劍先後出鞘。它不代表玩家能取得二刀流，而是紀念桐人在這一層被迫公開獨有技能。主城裡它被市集聲包住，幾乎聽不出來；迷宮裡它被拉長成測繪暗號；Boss 戰 Phase 3 它才完整出現，提醒玩家：歷史上有人靠獨有技能逆轉，但正式攻略不能把希望押在奇蹟上。

## 1. 主城主題曲《卡姆戴特的退路告示》（Kamdet）

- **情緒關鍵詞**：乾燥、克制、前線小城的生活感；不是繁華，是「大家都知道明天要進迷宮」
- **BPM / 拍號 / 調性**：88 BPM · 4/4 拍 · D 小調轉 F 大調
- **核心配器**：魯特琴撥弦、木笛短句、低音提琴長音、輕框鼓；背景層混入廣場人聲、旗繩敲磚塔、武器維修敲擊與旅店碗盤聲
- **動態變奏**：
  - **清晨**：木笛旋律完整，補給街開店聲逐漸加入；雙劍動機只在樂句結尾出現一次，像有人在告示板前停下腳步。
  - **正午**：抽掉低音，加入乾風與陶瓦受熱的細響；音樂變得乾燥，提醒玩家卡姆戴特少綠蔭、補給要趁早。
  - **傍晚**：魯特琴與大提琴接手，市集聲退到遠處；退路告示板前的人聲變低，談的是藥水、門口組與傷員搬運。
  - **Boss 戰後**：不播放勝利號角。主城主題只剩魯特琴單音與廣場石燈的細響，留出登記倖存者與空白姓名欄的沉默。
- **結構與循環點（Loop）**：1:36 無縫循環；時段交界以旗繩敲擊聲銜接，不硬切。
- **AI / 編曲參考 Prompt**：`Original restrained medieval frontline town theme, dry lute arpeggios, wooden flute short phrases, low cello pad, soft frame drum, market ambience, flag ropes tapping brick towers, weapon repair hammering in the distance, two-note sword motif hidden at phrase endings, loopable, 88 BPM, 4/4 time, D minor to F major`

## 2. 野外氛圍《藍花之前的老林》（Old Forest & Blue Meadow）

- **情緒關鍵詞**：從開闊丘陵走進潮濕老林，再突然看見藍花草甸的短暫鬆一口氣
- **BPM / 拍號 / 調性**：72 BPM · 3/4 拍 · A 小調
- **核心配器**：獨奏大提琴、稀疏魯特琴、木笛泛音；自然聲層依區域切換：丘陵乾風、老林水滴與枝葉、草甸風吹花海
- **動態變奏**：
  - **丘陵平原**：旋律完整但配器薄，乾風聲在前景；重甲隊伍經過時，靴底碎土聲短暫壓過音樂。
  - **老林**：抽掉木笛，只剩大提琴長音與水滴；雙劍動機被拉長成兩個相隔很遠的音，像測繪暗號在林中傳遞。
  - **藍花草甸**：木笛回到高音區，花海風聲變成持續背景；音樂短暫明亮，但不完全放鬆，因為迷宮入口就在前方。
  - **拉格兔出現時**：不播放稀有怪 fanfare，只讓自然聲突然安靜半拍，草葉快速摩擦聲從側面掠過。錯過牠的玩家只會聽見風重新吹起來。
- **結構與循環點（Loop）**：2:00 無縫循環，區域切換以自然聲交叉淡化，不設硬切點。
- **AI / 編曲參考 Prompt**：`Sparse fantasy field ambience moving from dry hills to damp old forest to blue flower meadow, solo cello long tones, sparse lute, wooden flute harmonics, wind through grass and flowers, water drops in mossy forest, sudden half-beat silence for a rare rabbit, no percussion, seamless loop, 72 BPM, 3/4 time, A minor`

## 3. 迷宮氛圍《黑曜石多色路》（Labyrinth）

- **情緒關鍵詞**：冷石回音、枯白樹、測繪標記與退路確認
- **BPM / 拍號 / 調性**：60 BPM · 4/4 拍 · G 小調，一拍一秒，方便玩家用節奏數 Switch 與撤退暗號
- **核心配器**：低音大提琴震音、石面摩擦擬音、遠處盾牌金屬聲、枯木枝條輕響；旋律只保留雙劍動機的碎片
- **動態變奏**：
  - **安全區**：加入乾糧包裝、藥水瓶輕碰與低聲交談；音樂不完全停止，提醒玩家安全區只是喘息，不是回家。
  - **惡魔僕從接近**：盾牌拖地聲與沉重腳步先於怪物出現，低音震音變密；打擊武器命中骷髏身體時有清脆骨響，作為弱點提示。
  - **蜥蜴人領主觀察中**：音樂不直接轉戰鬥，而是讓雙劍動機重複次數逐漸增加；玩家若重複同一套劍技節奏，動機也會跟著重複，像 AI 正在學你。
  - **退路標記完整時**：多色路徑交會點有短促石磬聲，音高依標記顏色變化；標記缺失時只剩回音，方向感變差。
- **結構與循環點（Loop）**：1:04 無縫循環；怪物接近與標記提示為獨立觸發層，不打斷循環。
- **AI / 編曲參考 Prompt**：`Dark obsidian labyrinth ambience, slow one-beat-per-second pulse, deep cello tremolo, stone scraping, distant shield metal, dry white tree branches, echoing footsteps that mislead direction, two-note motif repeated as an adaptive monster learns the player, seamless loop, 60 BPM, G minor`

## 4. 守層 Boss 戰《閃耀魔眼》（The Gleam Eyes）

- **Phase 1（堵門的惡魔）**：132 BPM · D 小調。弦樂切分與戰鼓打底，斬馬刀拖地火花聲混入打擊組；每次藍眼鎖定，木笛泛音短促亮起，作為聽覺前搖。結晶無效化提示出現時，音樂抽掉一拍，只剩藍火低響，讓玩家身體先理解「保險沒了」。
- **Phase 2（藍眼鎖定）**：140 BPM，加入低音銅管短促齊奏對應門口封鎖與鎖定躍斬；後排被鎖定時，雙劍動機以倒置順序出現，提醒情報員報目標。紫色能量球蓄勢時，藍火聲被壓暗，紫光聚集的細鳴成為全場提示。
- **Phase 3（沒有退路的最後一條血）**：148 BPM 並轉 E 小調。狂怒三連斬的火花聲成為節奏骨架，紫焰連吐前音樂短暫抽空；卡刀與喘息窗口出現時，弦樂 ostinato 停半拍，給 Switch 輸出組明確進場點。雙劍動機在此完整出現一次，但不伴隨勝利旋律，只像歷史回聲。
- **結尾**：Boss 倒下後不接凱旋合唱。先是斬馬刀落地、藍火逐盞熄滅、傷員呼吸與門口開啟聲；數秒後才回到卡姆戴特主題的魯特琴單音。勝利的聲音應該先是「人還活著」，不是「獎勵到手」。
- **AI / 編曲參考 Prompt**：`Epic original boss battle against a blue demonic goat-headed swordsman in a domed anti-crystal chamber, driving string ostinato, war drums locked to a giant zanbato dragging sparks on obsidian, blue flame ambience, sudden one-beat silence when teleport crystals fail, brass stabs for exit-blocking attacks, two-note dual sword motif as historical echo, no choir, no magic sparkle, 132 BPM, D minor`

## 既有 BGM / SFX ID 對接（本計畫原創規格）

- BGM 引用既有 ID：傳送門廣場 `bgm-teleport-plaza`、Boss 擊敗 `bgm-boss-cleared`、名冊段落 `bgm-requiem` 低音量墊底；本層主題曲仍為上文原創規格，不用官方 OST。
- SFX 引用既有 ID：`ui-menu-swipe`／`ui-button-click`／`ui-confirm`／`ui-hp-warning`、`sys-teleport-gate`／`sys-safe-zone-block`／`sys-polygon-shatter`、`combat-skill-charge`／`combat-parry-clang`／`combat-guard-break`／`combat-switch-dash`、`craft-anvil-strike`／`craft-quench-steam`。結晶無效化提示用原創合成音（結晶碎裂聲被抽空），不引用 `item-crystal-shatter` 成功音，避免誤導玩家以為結晶可用。
- 腳步聲對接 environment.yaml tactile_surfaces（乾土廣場、藍花草甸、黑曜石迷宮地面、Boss 房石面）。
