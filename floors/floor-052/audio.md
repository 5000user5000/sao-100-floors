---
floor: 52
audio_pack_id: "audio-floor-052"
composer_or_curator: "@dick12339-arch"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "AI 依層主方向撰寫規格、製作遊戲，數值取自遊戲程式，層主已審閱"
human_curator: "@dick12339-arch"
human_reviewed: false
---

# 🎵 第 52 層音樂與聲景規格

全部原創，由瀏覽器即時合成，沒有音檔，也沒有使用官方原聲帶。樂譜在 `docs/demos/floor-052/js/audio.js`。

## 1. 曲目

| 曲目 | 何時播放 | BPM | 拍號 | 聲部 |
| :--- | :--- | ---: | :--- | :--- |
| 秤亭 | 起始畫面 | 58 | 12/8 | 稀疏撥弦、秤的滴答聲 |
| 懸穀城 | 離城中心 74 公尺內 | 92 | 12/8 | 撥弦主旋律、分解和弦、滴答聲 |
| 稠粥 | 選了公灶，夜裡在城中 | 76 | 12/8 | 溫暖的撥弦，沒有滴答聲 |
| 風篩場 | 野外 | 64 | 4/4 | 長音、大量留白 |
| 遭遇 | 野外戰鬥 | 132 | 4/4 | 弦樂、快速分解和弦、鼓 |
| 糧廊 | 室內、Boss 沉睡時 | 56 | 4/4 | 低頻長音、慢滴答 |
| 看秤 | Boss 第一階段 | 126 | 12/8 | 弦樂、低音、滴答聲 |
| 聽秤 | Boss 第二階段 | 138 | 12/8 | 滴答聲加密 |
| 秤鬆了 | Boss 第三階段 | 156 | 4/4 | 主旋律高八度，滴答聲消失 |

滴答聲就是秤的棘爪。秤平了，它才會停。

## 2. 聲景

| 聲音 | 觸發 | 做法 |
| :--- | :--- | :--- |
| 風 | 一直都有，陣風變大，室內變小 | 帶通雜訊 |
| 棘爪 | 秤要對調前 | 一格一格的金屬聲，由慢到快 |
| 棘爪暗號 | Boss 第二階段，每 3.4 秒 | 一聲是褐磚側輕，兩聲是灰磚側輕 |
| 糧斗落座 | 放糧袋、斗對調 | 木頭悶響加一點鐵 |
| 風鈴 | 支線修好後，陣風預警開始時 | 三個短高音，從最近的風鈴方向傳來 |
| 出招閃光 | 敵人出手前 | 白光和紅光是兩種音，跟畫面同時 |

## 3. 編曲參考 Prompt

- 主城：`Original wistful granary town theme, plucked strings, soft clockwork ticking, compound meter, loopable, 92 BPM`
- 野外：`Original sparse windy plateau ambience, long tones, much silence, loopable, 64 BPM`
- Boss：`Original boss battle, low strings, heavy chain percussion, ratchet ticking that stops in the last phase, 126 to 156 BPM, no choir`

## 4. 還沒做

- 聽秤的暗號目前只有聲音和指針兩種提示，聽不到聲音的玩家要靠指針，還沒有另外的文字提示。
- 真手機的喇叭和耳機沒有聽過，音量平衡待試聽。
