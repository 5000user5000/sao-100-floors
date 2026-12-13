---
floor: 35
audio_pack_id: "audio-floor-035"
composer_or_curator: "@roblox01011"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "AI 依原作地貌與事件情緒整理原創配樂規格；不使用官方 OST，待層主逐字審校"
human_curator: "@roblox01011"
---

# 🎵 第 35 層音樂與聲景規格（Audio & Music Spec）

> 本檔案只定義原創配樂與聲景規格。嚴禁上傳官方商業原聲帶（OST）、動畫音檔或未授權素材；歡迎以 CC BY-SA 4.0 提交原創 MIDI／OGG 實現。
>
> 第 35 層的聲音核心是**一分鐘**。密歇的市集聲是溫暖而連續的；森林把聲音切成一分鐘一段，每段結尾樹根摩擦、出口換位；風見雞亭裡碗盤與笑聲不斷，提醒玩家這座城鎮是有人住的。聖誕夜的巨樅下，所有聲音被雪吸掉，只剩斧頭拖過雪地的聲音——和十秒的沉默。

**一分鐘動機（本計畫原創）**：一段 60 秒的旋律循環，結尾兩小節被刻意切斷、換上不同調性的開頭。主城裡它被市集聲包住，聽不出切斷；森林裡切斷處就是換位提示；Boss 戰中它成為報時員的節奏骨架。玩家身體會先學會：一分鐘到了。

## 1. 主城主題曲《密歇的紅瓦》（Mishe）

- **情緒關鍵詞**：中世紀歐式城鎮的生活感；不是前線，是「中級玩家在這裡過日子」
- **BPM / 拍號 / 調性**：96 BPM · 4/4 拍 · G 大調
- **核心配器**：魯特琴、木笛、弦樂四重奏輕撥；背景層混入鵝卵石街道人聲、道具店風鈴、旅店碗盤
- **動態變奏**：
- **清晨**：木笛旋律完整，告示板前報時練習的倒數聲遠遠傳來。
- **傍晚**：弦樂接手，風見雞亭餐廳的人聲升高；起司蛋糕上桌時有一小段溫暖的華爾滋插句。
- **聖誕期間**：加入遠處的鈴聲與合唱哼鳴，但不完整——傳聞裡的希望總是缺一角。
- **結構與循環點（Loop）**：1:00 無縫循環（一分鐘動機的完整版，切斷處以風鈴銜接）。
- **AI / 編曲參考 Prompt**：`Original medieval European town theme, red tile roofs and cobblestone streets, lute and wooden flute, light string pizzicato, market ambience, inn dishes and shop wind chimes, warm daily life of mid-level players, seamless 60-second loop, 96 BPM, G major`

## 2. 野外氛圍《迷路森林的一分鐘》（Forest of Wandering）

- **情緒關鍵詞**：巨樹、苔蘚、方向感被系統洗牌的不安
- **BPM / 拍號 / 調性**：60 BPM · 4/4 拍 · D 小調，一拍一秒，方便玩家數換位倒數
- **核心配器**：低音大提琴長音、稀疏魯特琴單音；自然聲層為枝葉、水滴與換位前樹根摩擦
- **動態變奏**：
- **每分鐘結尾**：旋律被切斷，樹根摩擦聲響起，下一分鐘以不同調性開頭——出口換了，音樂也換了。
- **醉狂猿人接近**：葫蘆壺碰撞的悶響先於音樂變化出現；壺聲越密，距離越近。
- **持地圖時**：切斷處多一聲短促的紙頁翻動，代表連結已確認；沒地圖時只剩寂靜。
- **結構與循環點（Loop）**：1:00 循環與換位同步；調性輪換不設固定順序。
- **AI / 編曲參考 Prompt**：`Sparse wandering forest ambience, giant trees and moss, one beat per second at 60 BPM, deep cello drones, sparse lute notes, melody cut off every 60 seconds and restarting in a different key as exits warp, gourd flask clinking in the distance, D minor`

## 3. 迷宮氛圍《換位的房間》（Labyrinth）

- **情緒關鍵詞**：分工計時、報時員的聲音是全隊的命脈
- **BPM / 拍號 / 調性**：60 BPM · 4/4 拍 · A 小調
- **核心配器**：石面摩擦擬音、低音弦樂震音、遠處平台移動的木質低響
- **動態變奏**：換位前 3 秒音樂抽空，只剩樹根摩擦與報時員倒數；換位完成後旋律以新調性接回。報時員倒下時，倒數聲消失，音樂節奏開始漂移——用聲音告訴玩家隊伍正在崩。
- **結構與循環點（Loop）**：1:00 循環，調性輪換。
- **AI / 編曲參考 Prompt**：`Labyrinth ambience with rooms that reconnect every minute, 60 BPM one beat per second, stone scraping, low string tremolo, music empties out three seconds before each warp leaving only root-creaking sounds, A minor`

## 4. 守層 Boss 戰《迷森古猿王・巴魯加》

- **Phase 1**：120 BPM · D 小調。戰鼓與木棒拖地聲打底；每 60 秒換位時音樂切斷重組，平台移動聲成為打擊組的一部分。葫蘆痛飲前搖有壺聲變急的聽覺提示。
- **Phase 2**：126 BPM，換位加速至 45 秒，一分鐘動機被壓縮；報時員倒數混入編曲，成為節奏骨架。
- **Phase 3**：134 BPM 轉 E 小調。壺碎聲是轉折點：玻璃與液體潑灑聲後，弦樂 ostinato 全面進入；Boss 踉蹌硬直時音樂停半拍，給 Switch 輸出組進場點。
- **結尾**：Boss 倒下後回到密歇主題的魯特琴單音，混著風見雞亭的碗盤聲——活著回來的人，才吃得到甜的。
- **AI / 編曲參考 Prompt**：`Original boss battle against an ancient ape king in a treetop arena with warping platforms, war drums locked to a giant club dragging, gourd flask clinking as telegraph, music cuts and restarts in new keys every minute, no choir, no magic sparkle, 120 BPM, D minor`

## 5. 聖誕活動《巨樅下的十秒》（Nicholas The Renegade）

- **情緒關鍵詞**：雪夜、扭曲的聖誕、希望只有十秒
- **BPM / 拍號 / 調性**：72 BPM · 3/4 拍 · C 小調，扭曲的聖誕華爾滋
- **核心配器**：走音的音樂盒、遠處鈴聲、低音銅管；斧刃拖雪聲混入打擊組
- **動態變奏**：Boss 出現前只有音樂盒與雪聲；戰鬥中華爾滋節奏逐漸崩壞；擊敗後音樂盒獨奏十秒，然後停下——那十秒的沉默就是還魂聖晶石的真相。不播放勝利旋律。
- **AI / 編曲參考 Prompt**：`Twisted Christmas waltz in a snowy forest, detuned music box, distant bells, low brass, giant axe dragging through snow, melody collapses during battle, ten seconds of solo music box then silence after victory, 72 BPM, C minor`

## 6. 引擎聲景規格（Engine Audio Spec）【本計畫原創深化】

| 層 | 內容 | 觸發 / 參數 |
| :--- | :--- | :--- |
| ambient_bed | 密歇市集／森林枝葉水滴 | sub_zone 切換交叉淡化 2 s |
| warp_telegraph | 樹根摩擦聲 | 換位前 3000 ms，與 boss.md warp_telegraph_ms 同步 |
| boss_telegraph | 木棒拖地、葫蘆壺聲變急、斧刃拖雪 | 對應各招 pre_motion_ms 起點 |
| hitstop | 頓幀＋火星＋金屬音 | hitstop_ms 30–70，依幀表 |
| hp_warning | 心跳＋低通 | HP <20% 猩紅段（CORE_MECHANICS_SPEC） |
| crystal_voice | 結晶語音指令聲波 | 發聲暴露座標（戰術風險，CORE_MECHANICS_SPEC §6） |

- 實作：WebAudio 分層混音，sub_zone 綁定 environment.yaml soundscape_layers；森林吸音以低通＋混響衰減模擬，聲音距離低估為設計意圖。
- 授權：全部原創規格，CC BY-SA 4.0；禁止官方 OST。
