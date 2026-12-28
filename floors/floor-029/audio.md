---
floor: 29
audio_pack_id: "audio-floor-029"
composer_or_curator: "@dick12339-arch"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "AI 作曲與合成，全部由程式即時產生，層主已審閱"
human_curator: "@dick12339-arch"
human_reviewed: false
---

# 🎵 第 29 層音樂與聲景規格

全部原創，由瀏覽器即時合成，沒有音檔，也沒有使用官方原聲帶。樂譜在 `docs/demos/floor-029/js/audio.js`。

## 1. 曲目

| 曲目 | 何時播放 | BPM | 拍號 | 調性 | 循環 | 聲部 |
| :--- | :--- | ---: | :--- | :--- | ---: | :--- |
| 繫舟鎮 | 離鎮中心 74 公尺內 | 84 | 3/4 | D 大調 | 34 秒 | 撥弦主旋律、分解和弦、柔和長音 |
| 薄冰湖 | 野外、起始畫面 | 66 | 4/4 | A 小調 | 29 秒 | 稀疏撥弦，大量留白 |
| 遭遇 | 野外戰鬥 | 126 | 4/4 | A 小調 | 8 秒 | 弦樂長音、快速分解和弦、鼓 |
| 升船塔 | 配重大廳、Boss 沉睡時 | 60 | 4/4 | 低音 A 半音下行 | 32 秒 | 低頻長音，偶爾一個音 |
| 負舟 | Boss 第一階段 | 138 | 4/4 | D 小調 | 7 秒 | 弦樂、鼓、低音 |
| 卸船 | Boss 第二、三階段 | 152 | 4/4 | D 小調 | 6 秒 | 主旋律高八度，鼓加密 |

- Boss 血越少，鼓越重。
- 換曲時前一首的長音自然收尾，新曲晚 0.35 秒進來。戰鬥結束後，遭遇曲多留 3 秒。
- 計畫的 Ogg 交叉淡化引擎沒有使用，因為本層沒有音檔。

## 2. 聲景

| 聲音 | 觸發 | 做法 |
| :--- | :--- | :--- |
| 風 | 一直都有，室內變小 | 帶通雜訊，音高和音量慢慢起伏 |
| 冰面鳴響 | 打樁、冰裂、貼近繫船柱 | 高音滑到低音，左右各一次 |
| 冰的吱聲 | 站在灰冰、在白冰上跑 | 負擔越重越大聲 |
| 腳步 | 每一步 | 雪、冰、石、木、鐵五種 |
| 打鐵 | 荷妲附近 34 公尺 | 每輪三下，有位置感 |
| 角尖閃光 | 可以彈反的招式出手前 | 三個高音，跟畫面同時 |

## 3. 編曲參考 Prompt

- 主城：`Original warm winter harbor town theme, plucked strings, soft pads, gentle waltz, loopable, 84 BPM, 3/4, D major`
- 野外：`Original sparse frozen lake ambience, lonely plucked notes with long silence, wind over ice, loopable, 66 BPM, A minor`
- Boss：`Original boss battle, driving low strings, heavy hoof-like drums, creaking ship hull, 138 to 152 BPM, D minor, no choir`

## 4. 還沒做

真手機的喇叭和耳機沒有聽過，音量平衡待試聽。
