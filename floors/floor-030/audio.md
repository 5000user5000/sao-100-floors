---
floor: 30
audio_pack_id: "audio-floor-030"
composer_or_curator: "@roblox01011"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "AI 依層主方向整理原創配樂規格；不使用官方 OST"
human_curator: "@roblox01011"
---

# 🎵 第 30 層音樂與聲景規格

> **本計畫原創**：本檔案只定義原創配樂與聲景規格，嚴禁官方 OST、動畫音檔或未授權素材。特里鐘、三十雨鐘與回報鐘制度皆為本計畫原創。

聲音核心是**雨聲裡的回報**：三十座雨鐘不是裝飾，而是風、雨、水位與隊伍平安的物理訊號。主城音樂溫暖但克制，野外讓雨與針葉林接管，迷宮把鐘序變成機關語言，Boss 戰則讓玩家聽懂招式順序。

**回報動機（本計畫原創）**：三個短音，節奏為「一、二、三」，對應出發、抵達、撤退。主城裡它被市集聲包住；野外它被雨聲拉長；Boss 戰 Phase 3，第三個音缺席，留下未敲的鐘。

## 1. 主城主題曲《特里鐘雨簷》

- **情緒關鍵詞**：雨後驛鎮、溫暖日常、克制的牽掛
- **BPM / 拍號 / 調性**：84 BPM · 3/4 拍 · G 大調轉 E 小調
- **核心配器**：木吉他、愛爾蘭哨笛、大提琴、輕框鼓；背景混入雨打木瓦、石渠流水、遠處雨鐘與商街人聲
- **動態變奏**：清晨哨笛完整；雨幕時抽掉高音，只剩吉他與鐘聲；隊伍回報時回報動機完整出現；失聯警戒時第三個音缺席。
- **Loop**：1:48 無縫循環，以雨鐘輕響銜接。
- **AI / 編曲參考 Prompt**：`Original rainy mountain post town theme, acoustic guitar, tin whistle, warm cello, soft frame drum, rain on wooden shingles, stone canal water, distant rain bells reporting safe return, three-note reporting motif, loopable, 84 BPM, 3/4 time, G major to E minor`

## 2. 野外氛圍《針葉林雨幕》

- **情緒關鍵詞**：清冽山風、針葉林、梯田水聲、暴風雨將至
- **BPM / 拍號 / 調性**：72 BPM · 4/4 拍 · A 小調
- **核心配器**：獨奏大提琴、稀疏木吉他、哨笛泛音；自然聲層為雨打針葉、石渠流水、銀沙池水波與黑岩排水聲
- **動態變奏**：晴天旋律較完整；雨幕時只剩低音與水聲；暴風雨前雷聲由遠而近，雨鐘短暫沉默；狼群接近時針葉摩擦聲先於音樂變化。
- **Loop**：2:00 無縫循環，區域切換以雨聲交叉淡化。
- **AI / 編曲參考 Prompt**：`Sparse conifer forest rain ambience, solo cello, sparse acoustic guitar, tin whistle harmonics, rain through pine needles, terraced stone canals, silver sand pool water, distant thunder before sudden storm, rain bells as navigation signals, seamless loop, 72 BPM, A minor`

## 3. 迷宮氛圍《排水鐘樓》

- **情緒關鍵詞**：水位、繩索、鐘錘、黑岩回音
- **BPM / 拍號 / 調性**：60 BPM · 4/4 拍 · D 小調，一拍一秒方便數機關節奏
- **核心配器**：低音大提琴震音、繩索絞盤擬音、水門金屬聲、遠處小鐘依序敲擊
- **動態變奏**：水位低時鐘聲清楚；水位高時低頻變悶；排水閘門開啟時水聲方向改變；安全區加入乾糧、藥水瓶與低聲回報。
- **Loop**：1:04 無縫循環，機關提示為獨立觸發層。
- **AI / 編曲參考 Prompt**：`Drainage bell tower labyrinth ambience, one beat per second, deep cello tremolo, rope winches, metal floodgates, black rock echoes, small bells ringing in sequence to signal water level and safe routes, seamless loop, 60 BPM, D minor`

## 4. Boss 戰《三十鐘守衛》

- **Phase 1**：126 BPM · D 小調。弦樂切分與戰鼓對應鐘舌橫擺，雨鏈聲混入打擊組；每次高傷招前，鐘聲與繩索聲先給前搖。
- **Phase 2**：134 BPM，三十鐘連響成為節奏骨架；情報員報鐘序的聲音設計要能穿過音樂，排水閘門開啟時低頻水聲退去。
- **Phase 3**：142 BPM 轉 E 小調。回報動機第三個音缺席，終局低鳴前全場沉默一拍；Boss 倒下後不接凱旋合唱，先聽見排水退去、雨鐘逐一回報，最後才回到主城吉他單音。
- **AI / 編曲參考 Prompt**：`Original boss battle against a giant bell warden in a drainage bell chamber, driving strings, war drums locked to bell tongue swings, rain chains as percussion, thirty small bells ringing attack sequences, sudden silence before final low toll, three-note reporting motif with third note missing, no choir, no magic sparkle, 126 BPM, D minor`

## 5. 既有 BGM / SFX ID 對接（本計畫原創規格）

- 全塔 BGM 引用既有 ID，不另造：主城傳送門廣場可用 `bgm-teleport-plaza` 作抵達 stinger，Boss 擊敗後用 `bgm-boss-cleared`，名冊／未回報段落可用 `bgm-requiem` 低音量墊底；本層主城、野外、迷宮與 Boss 主題仍為上文原創規格。
- SFX 引用既有 ID：UI 用 `ui-menu-swipe`／`ui-button-click`／`ui-confirm`／`ui-hp-warning`；系統用 `sys-teleport-gate`／`sys-safe-zone-block`／`sys-polygon-shatter`；戰鬥用 `combat-skill-charge`／`combat-parry-clang`／`combat-guard-break`／`combat-switch-dash`；水晶用 `item-crystal-shatter`（本層 Boss 房可用水晶）；鍛造用 `craft-anvil-strike`／`craft-quench-steam`。雨鐘、雨鏈、水門為本層原創 Foley，須原創合成或 CC0／CC BY-SA。
- 腳步聲對接 `environment.yaml` 的 tactile_surfaces：梯田石渠邊、針葉林腐殖土、黑岩排水峽石面、Boss 房積水地面各一組。
