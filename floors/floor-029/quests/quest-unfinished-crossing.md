---
quest_id: "quest-f029-unfinished-crossing"
floor: 29
strata_act: 3
recommended_level: 43
title_zh: "未完的渡線"
title_en: "The Unfinished Crossing"
quest_type: "主線戰役"
estimated_duration_min: 25
cross_floor_thread: "接第 30 層「未完路線的信物」"
prerequisites: []
world_flags_set:
  - "flag_f029_log_found"
  - "flag_f029_line_completed"
  - "flag_f029_boss_defeated"
  - "flag_f029_unfinished_route_to_f030"
  - "flag_f029_banner_kept_at_tower"
ai_assisted: true
ai_workflow: "AI 撰寫並製作，本次新增內容已由層主逐字審閱"
human_curator: "@dick12339-arch"
ai_role: "AI 依層主方向撰寫，本次新增內容已由層主逐字審閱"
human_reviewed: true
---

# 📜 主線：未完的渡線

## 1. 劇情核心
三支渡隊想把一條安全的線打到湖心的塔下。前兩隊退回來，第三隊停在第四根樁。測冰的洛棠量得很準，只是少說了一句期限。玩家要做的不是替她平反，是陪她把線走完。

## 2. 觸發與開場
- 地點：碼頭盡頭，跟貝蘭說話。
- 感官：腳下從木板換成冰，棧板的空心聲停了，換成冰面的鳴響。

## 3. 分幕

| 幕 | 內容 | 遊戲階段 | 寫入旗標 |
| :--- | :--- | :---: | :--- |
| 一、日誌 | 在雪線驛取件後穿過霜針林到營地，趕走三隻霜鬃狼，讀渡線日誌 | 0–3 | `flag_f029_log_found` |
| 二、五根樁 | 第三根前與洛棠敲鐘，再把五根導冷樁打完。每打一根，樁邊的灰冰凍回藍冰，也引來東西 | 4–5 | `flag_f029_line_completed` |
| 三、升船塔 | 轉兩座絞盤放下配重，分配蒸汽後搭升降台上滿閘廳，擊敗負舟霜犎 | 6–9 | `flag_f029_boss_defeated` |
| 四、旗 | 決定第三渡隊的旗放在哪裡 | 10–11 | 見下表 |

### 渡誌補頁

- 階段 1 的驛站位於東 −119、北 −126。工具有霜松脂及船銅絲各兩份。藥箱有三瓶藥水及兩份藍晶鹽。
- 第二樁後，在東 43、北 21 敲兩長一短。答對後，東 36、北 24 半徑 17 公尺內的冰永久加厚。可中斷後重試。
- 階段 8 在中央操作分流閥，選三瓶藥水或兩份黑岩鐵與兩份船銅絲。再拉操縱桿上樓。
- 階段編號沿用原版。已越過該階段的存檔不必回頭補做。選擇、冰況與額外結語留在本層，不新增共用旗標。

### 有代價的選擇

| | 帶去第 30 層 | 留在湖心 |
| :--- | :--- | :--- |
| 得到 | 旗成為[劇情信物](../items/item-third-crossing-banner.md)，第 30 層的任務接得上 | 旗插在塔門旁，大家照著旗補樁 |
| 代價 | 塔下沒有記號，融刻照舊 | 第 30 層收不到這條線的消息 |
| 世界變化 | 貝蘭提醒下冰的人自己看顏色 | 融刻時灰冰變寬的幅度少一半 |
| 旗標 | `flag_f029_unfinished_route_to_f030` | `flag_f029_banner_kept_at_tower` |

選了就不能改，兩個旗標不會同時成立。

### 不靠打的解法
樁上的線可以全程走藍冰，追來的怪引到灰冰上用破冰斬敲破冰面，牠會自己掉下去。

## 4. 旗標狀態

- 存放位置：共用存檔 `aincrad-save` 的 `world_flags`，由任務階段推算，重讀不會重複給獎勵。
- 信物：`item-f029-third-crossing-banner`，只在帶去第 30 層時給。
- 擊敗守層 Boss 後解鎖第 30 層。
- 兩個結局旗標互斥。

第 30 層從共用存檔讀 `flag_f029_unfinished_route_to_f030`。別層的旗標本層只讀不寫。
