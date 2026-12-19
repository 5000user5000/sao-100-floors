---
floor: 28
audio_pack_id: "audio-floor-028"
composer_or_curator: "@clktease"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "AI 協助編寫原創編曲規格與生成 Prompt，待人類逐字審校後送交社群審核；不使用官方 OST"
human_curator: "@clktease"
---

# 🎵 第 28 層音樂與聲景規格（Floor 28 Audio Spec）

> 本檔案定義第 28 層配樂藍圖。嚴禁官方商業原聲帶（OST）或無授權音檔；僅提交原創編曲規格與可復現的 AI 作曲 Prompt，歡迎以 CC BY-SA 4.0 提交原創 MIDI / OGG 實現。
>
> 整層聲音設計的底層是**風**：北方山口灌下來的冷風是全層的持續低音，狼嚎是唯一的旋律來源。上風傳來的嚎聲清亮，下風傳來的嚎聲被風壓悶——玩家光聽音色就能分辨狼群在哪一側。音樂不蓋過風與嚎聲，而是讓它們成為情報。

> **Demo 暫代音軌（2026-12-16）**：`docs/demos/floor-028/` 目前暫借第 1 層四首原創音軌（`docs/demos/floor-001/audio/`，CC BY-SA 4.0，第 1 層 Demo 作者群），以全塔共用的 `BgmCrossfader` 播放：城鎮＝起點之鎮主題、狼之原＝翡翠草原、被狼群盯上或戰鬥中＝野外戰鬥曲、Boss＝第 1 層 Boss 戰曲。它們**不是**本檔的「群與獨」動機；本層原創曲目照下面的規格完成後就換掉。

## 全層動機：「群與獨」

- **群的動機**：三個音的上行短句（D–F–A），由人聲合唱或銅管齊奏，代表隊形與狼群。
- **獨的動機**：同一個 D 拉長成一個單音，由獨奏小提琴演奏，尾端微微下滑，代表獨狼與獨行者。
- 四首曲目都以這兩個動機變奏；Boss 戰第三階段的配器變化（群的動機消失、只剩獨的動機）本身就是「立刻散開」的聽覺提示。

## 1. 主城主題曲《風旗下的關口》（Blackrock Gate — Town）

- **情緒關鍵詞**：被城牆擋住的風、冷而安穩、慘劇之後的分化
- **BPM / 拍號 / 調性**：84 BPM · 4/4 拍 · D 多利安調式
- **核心配器**：低音提琴撥奏穩定的步伐、木管（單簧管與巴松管）以群的動機對答、遠處風旗塔的鐘聲以極弱打擊層混入；背景混入城門絞盤聲、市集人聲與牆外隱約的狼嚎
- **動態變奏**：
- **白天**：完整編制，木管對答清楚，公會聯絡所的招募叫賣浮在前景
- **暴風雨前 90 秒**：抽掉木管，只剩低音提琴與三聲鐘——與風旗塔的實際預告同步
- **暴風雨夜**：只剩獨奏小提琴的獨的動機與狼燈亭的爐火聲，窗外雨聲蓋住一切
- **結構與循環點（Loop）**：2:04 無縫循環（seamless loop），鐘聲作段落銜接
- **AI / 編曲參考 Prompt**：`Original mountain fortress town theme, cold wind held back by black stone walls, double bass pizzicato steady footsteps, clarinet and bassoon trading a rising three-note motif, distant tower bell three strikes, gate winch creaks, market voices, faint wolf howls beyond the walls, calm but cold, seamless loop, 84 BPM, 4/4 time, D dorian`

## 2. 野外氛圍《狼之原》（Field — Wolf Plains）

- **情緒關鍵詞**：開闊、被看著的感覺、風吹草浪
- **BPM / 拍號 / 調性**：無固定拍（自由節奏）· 底層 D 持續低音
- **核心配器**：弦樂長音鋪出開闊的草原，偶爾被短促的手鼓與木魚打斷——那是狼群接近的暗示；風聲取樣隨風向預報改變聲像（上風時從背後來、下風時從前方來）
- **動態變奏**：
- **嗅跡 0–39**：只有弦樂長音與風聲
- **嗅跡 40–69（被循跡）**：加入短促打擊，弦樂改為顫弓，與畫面邊緣的氣味霧同步
- **嗅跡 70 以上（被圍獵）**：群的動機由低音銅管吹出，打擊加密
- **暴風雨中**：音樂幾乎全部讓給雨聲與雷鳴，只留一條極弱的持續低音
- **晴夜**：北方山丘的遠處篝火出現時（紅甲獵隊背景事件），遠處隱約傳來一段模糊的人聲與刀劍聲，不配旋律、不給任何角色主題
- **結構與循環點（Loop）**：3:20 無縫循環，打擊層依嗅跡門檻即時疊加
- **AI / 編曲參考 Prompt**：`Original open grassland ambience with rolling hills and stone ruins, long sustained strings over a low D drone, cold wind panning with direction, sparse sudden hand drum and woodblock hits hinting at approaching wolves, tremolo strings when being tracked, distant low brass three-note motif when hunted, no melody lead, no magic sparkle, free tempo, seamless loop`

## 3. 迷宮氛圍《黑岩要塞》（Labyrinth — Blackstone Fortress）

- **情緒關鍵詞**：鐵與石、被關住的狼、節奏化的風
- **BPM / 拍號 / 調性**：96 BPM · 7/8 拍 · D 弗里吉亞調式
- **核心配器**：金屬敲擊（鐵鍊、鐵柵）作節拍、風洞的強風取樣作為規律的呼吸聲、低音大提琴頑固低音；獵犬欄段加入遠處狗吠與鐵柵震動
- **動態變奏**：
- **獵犬欄**：鐵鍊敲擊最密，拉桿開欄時全曲抽空 0.5 秒
- **風洞走廊**：風口噴風時音樂退到極弱、風聲前景；風口停時節拍回來——節拍即安全前進的窗口
- **通往大廳的螺旋坡道**：只剩頑固低音與越來越近的狼嚎
- **結構與循環點（Loop）**：2:36 無縫循環
- **AI / 編曲參考 Prompt**：`Original black stone fortress dungeon, metallic chain and iron bar percussion in 7/8, rhythmic strong wind gusts from vents as a breathing pulse, cello ostinato, distant hound barks, music dropping out when wind blows and returning when it stops, tense and mechanical, no choir, no magic, seamless loop, 96 BPM, 7/8 time, D phrygian`

## 4. 守層 Boss 戰《孤狼》（Sakuga — Original Boss）

> Boss 為【本計畫原創】（原作未描寫 SAO 第 28 層守層 Boss），音樂同為原創規格。核心設計：**配器的人數就是隊形**。前兩階段是合唱與鼓群（群），第三階段抽掉大部分聲部，只留獨奏小提琴與急促的心跳鼓（獨）。玩家聽到合唱消失，就知道要散開。

- **Phase 1（頭狼指揮，第 6–5 條）**：120 BPM · 4/4 拍 · D 小調。男聲合唱以群的動機呼喊、太鼓與低音鼓群齊奏；每次召集嚎叫前，合唱在 1.0 秒內收成一個長音作聽覺預告，狼欄開啟前鐵鍊聲進入打擊層。
- **Phase 2（圍獵，第 4–2 條）**：升至 132 BPM，合唱改為追逐式的輪唱，鼓群加入切分音；屋頂灌雨前 3 秒全曲只剩鐵鍊震響，雨落下時合唱重新進場——灌雨就是換位與 Switch 的時刻。
- **Phase 3（孤狼，最後 1 條）**：轉場長嚎 2.0 秒期間全曲靜默；之後合唱與鼓群全部消失，只剩獨奏小提琴的獨的動機與 150 BPM 的心跳鼓。裂陣突進前搖 1.2 秒內小提琴拉成一個持續升高的長音（聽覺）並配合地面爪痕（視覺）雙提示；突進撞牆失衡時小提琴短暫停頓，代表窗口。
- **結尾**：朔牙趴伏長嚎後不接勝利號角，只有一段遠處狼群回應的嚎聲，接著回到主城主題的木管——群與獨兩個動機最後一次同時出現，各自收尾。
- **AI / 編曲參考 Prompt**：`Epic boss battle against an armored giant black wolf in a round stone hall, phase one male choir shouting a rising three-note motif with taiko and bass drum ensemble, chains rattling before cages open, phase two canon-style choir chase with syncopated drums and sudden silence before rain pours from a roof opening, final phase choir and drums drop out completely leaving a lone solo violin and racing heartbeat drum, violin rising long tone before each charge, no magic sparkle, seamless loop per phase, 120 BPM rising to 150 BPM, 4/4 time, D minor`
