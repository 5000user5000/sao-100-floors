---
floor: 9
audio_pack_id: "audio-floor-009"
composer_or_curator: "@lunuvie"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "協助整理原創配樂與聲景規格，由 AI 個人助理 Lunel 在帳號持有人授權下整理與提交，經多代理審查修訂"
human_curator: "@lunuvie"
---

# 第 9 層音樂與聲景規格（Floor 9 Audio Spec）

> 本檔案定義第 9 層原創配樂的風格藍圖，不使用官方原聲帶或未授權素材。歡迎音樂創作者提交原創 MIDI / OGG 連結或改進編曲方案。

## 1. 螢火村主題《霧裡的回程鈴》

- **情緒關鍵詞**：潮濕晨光、生活秩序、遠行前的安心、淡淡不安
- **BPM / 拍號 / 調性**：84 BPM · 3/4 拍 · F 大調
- **核心配器**：尼龍弦吉他、木笛、柔和弦樂、遠處銅鈴、輕微水聲
- **動態變化**：霧潮來臨時主旋律不消失，只降低高頻並加入低音木管，模擬聲音被霧吸收。
- **AI / 編曲參考 Prompt**：`Original misty marsh village theme, nylon guitar, wooden flute, soft strings, distant bronze bells, gentle water sounds, warm but uncertain dawn, seamless loop, 84 BPM, 3/4 time`

## 2. 靜水蘆原《螢火導航》

- **情緒關鍵詞**：緩慢探索、聽覺警戒、微光希望
- **BPM / 拍號 / 調性**：72 BPM · 4/4 拍 · D 多利安調式
- **核心配器**：豎琴泛音、低音單簧管、稀疏鋼琴、蘆葦摩擦與水滴聲
- **互動規則**：玩家沿正確棧道前進時，豎琴音符逐漸連成旋律；偏離路徑時只剩水聲與低音，作為非 UI 的環境提示。

## 3. 月牙丘夜間《夜巡梟的傳聞》

- **情緒關鍵詞**：安靜、守護、簡短、警醒、夜間守望、星空下的短暫休息
- **BPM / 拍號 / 調性**：66 BPM · 3/4 拍 · A 小調轉 C 大調
- **核心配器**：音樂盒、獨奏小提琴、柔和吉他、單顆銅鈴
- **使用場景**：與 Nocturnal 對話、查看霧潮預報或完成月光莓支線後播放。

## 4. 沉水石塔與 Boss 戰《千燈吞霧獸》

- **迷宮探索**：60 BPM，低音大提琴長音、石塔滴水、遠處銅鈴殘響；不使用恐怖跳嚇音效。
- **Boss Phase 1**：126 BPM · D 小調，低音鼓模仿水面震動，弦樂短弓呈現霧中試探。
- **Boss Phase 2**：加入三種不同音高的銅鈴節奏，與場地鈴柱互動同步；螢光假身出現時旋律短暫錯位。
- **Boss Phase 3**：節奏收束為清晰的回程鈴動機，銅管與弦樂共同推進，象徵攻略組重新掌握節奏。

## 5. 聲音設計原則

- 鈴聲是玩法資訊，不是裝飾：低、中、高音必須能被清楚區分，並與木牌刻痕、螢光排列同步，避免只靠聽力或只靠顏色。
- 霧潮期間不突然靜音；環境聲逐漸變悶、變遠，讓玩家感覺世界被霧包住，而不是被系統切斷資訊。
- Boss 戰不使用跳嚇音效。危險來自可學習的節奏：喉音、波紋、鈴柱與螢光囊熄滅的順序。
- 村落音樂保留生活聲：木板腳步、船槳、遠處人聲與回程鈴，讓螢火村先像有人住的地方，再像攻略據點。

## 6. 循環、轉場與 Prompt

- 村落主題以 8 小節為循環單位，霧潮時加入低通濾波層，不中斷主旋律。
- 蘆原主題採動態分層：正確路徑加入豎琴旋律，偏離路徑只保留水聲與低音單簧管。
- Boss 戰音樂在前搖期間自動降低音量，讓鈴聲、喉音與水面波紋保持可辨識。
- Nocturnal 主題 Prompt：`Original quiet night owl observatory theme, music box, solo violin, soft nylon guitar, single bronze bell, marsh water ambience, restrained and watchful, seamless loop, 66 BPM, 3/4 time`
- Boss 主題 Prompt：`Original marsh beast boss battle theme, low drums like water vibrations, short string bows, three bronze bells at different pitches, misty stone tower ambience, no jump scare, 126 BPM, D minor`
