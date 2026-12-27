---
quest_id: "quest-f052-one-sack-short"
floor: 52
strata_act: 6
recommended_level: 68
title_zh: "少一袋的冬天"
title_en: "One Sack Short of Winter"
quest_type: "主線戰役"
estimated_duration_min: 30
cross_floor_thread: "從第 51 層的樓梯或轉移門進城，任務相同"
prerequisites: []
world_flags_set:
  - "flag_f052_grain_found"
  - "flag_f052_grain_raised"
  - "flag_f052_last_sack_stove"
  - "flag_f052_last_sack_cable"
  - "flag_f052_boss_defeated"
ai_workflow: "AI 撰寫並製作，待層主審閱"
ai_assisted: true
ai_role: "AI 依層主方向撰寫規格、製作遊戲，數值取自遊戲程式，待層主審閱"
human_curator: "@dick12339-arch"
human_reviewed: false
---

# 📜 主線：少一袋的冬天

## 1. 劇情核心
帳上九批冬糧全部送達，倉裡只收到八批，灶上的湯越來越稀。糧沒有被偷，它一直掛在城底，只是沒有人往下看。玩家要把重的東西扛到對的地方，再決定最後一袋該給誰。

## 2. 觸發與開場
- 地點：大秤廣場，跟秤政官烏絲菈說話。
- 感官：棘爪一格一格響，空氣裡有麥粉，吸氣時喉嚨會乾。

## 3. 分幕

| 幕 | 內容 | 遊戲階段 | 寫入旗標 |
| :--- | :--- | :---: | :--- |
| 一、讀秤 | 把沙袋扛進左斗，讓指針停在綠格 | 0–1 | 無 |
| 二、灰雀 | 跟著灰雀到風篩場，趕走鐵齒倉鼠，遇到雁荻 | 2–4 | 無 |
| 三、城底 | 用糧袋調平斷橋，從瞭望台看見掛著的糧斗，下去配平棘爪 | 5–10 | `flag_f052_grain_found`、`flag_f052_grain_raised` |
| 四、最後一袋 | 決定麥子的去處 | 11 | 見下表 |
| 五、王房 | 進司秤塔，擊敗司秤獸・鐵頷，回城 | 12–15 | `flag_f052_boss_defeated` |

### 有代價的選擇

| | 送進公灶 | 當纜車的配重 |
| :--- | :--- | :--- |
| 得到 | 全城當晚喝到稠粥。玩家也喝一碗，血量上限 +12%，多兩瓶藥水 | 纜車直接越過峽谷到塔門前 |
| 代價 | 塔的正門拴著，要走雙斗糧廊，路上有鏽秤衛 | 城裡當晚還是稀湯 |
| 世界變化 | 公灶點起來，夜裡城中的音樂換一首 | 最後一袋留在配重斗裡，瑪塔說明年再煮 |
| 旗標 | `flag_f052_last_sack_stove` | `flag_f052_last_sack_cable` |

選了就不能改，兩個旗標不會同時成立。兩條路都能到王房。

### 不靠打的解法
穀象和倉鼠追的是麥香。先放下糧袋把牠們引開，再繞回來扛，可以少打幾場。

## 4. 旗標狀態

- 由任務階段推算，重讀不會重複給獎勵。擊敗 Boss 並回到城裡後，寫進共用存檔 `aincrad-save` 的 `world_flags`。
- 擊敗守層 Boss 後解鎖第 53 層，兩種選擇都一樣。
- 別層的旗標本層只讀不寫。
