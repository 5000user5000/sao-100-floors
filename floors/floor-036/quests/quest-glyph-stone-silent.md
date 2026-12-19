---
quest_id: "quest-f036-glyph-stone-silent"
floor: 36
strata_act: 4
title_zh: "刻文石不說話"
title_en: "The Glyph Stone Does Not Speak"
quest_type: "支線任務 / 跨層伏筆"
estimated_duration_min: 35
cross_floor_thread: "指向第38層方向伏筆（不定義其主題、不解讀古代文字）"
prerequisites: ["flag_f036_ford_route_surveyed"]
world_flags_set:
  - "flag_f036_glyph_stone_seen"
ai_assisted: true
ai_workflow: "AI 原創擴寫，待逐字審校"
---

# 📜 劇本與任務：刻文石不說話

> 全原創註明：原作未描寫第 36 層，本任務皆本計畫原創。刻文石僅作遠景伏筆指向 38 層方向；本層不解讀古代文字、不定義 37/38 層內容。

## 1. 劇情核心
河階盡頭遠眺可見刻文巨石與峽谷剪影。有人出高價買「刻文解讀」，小滿拒絕造假，玩家陪她完成三次測量記錄，證明刻痕深度恆定、僅此而已。情感核心：**不知道就寫不知道，這也是測繪。**

## 2. 觸發與開場
測繪台觸發。黃昏霧潮退去，遠峽剪影與刻文石短暫清晰。

## 3. 分幕與分支
- **第一幕**：河階測量點架儀器，記錄方位與距離（不可抵達，不越界）。
- **第二幕**：買家施壓要求「編一個解讀」。
  - 分支 A（拒絕造假）：提交誠實記錄，登記所公告「刻文未明」，小滿信任上升。
  - 分支 B（含糊其辭）：買家散播假解讀，後續公告澄清事件，獎勵減少。
- **第三幕**：記錄封存，留給更高層的人——「等有人真的走得到那裡，再讓它說話。」

## 4. 旗標與獎勵
設定 `flag_f036_glyph_stone_seen`（player，persistent），供 37/38 層接口引用。獎勵：測繪銅、經驗；無古代文字解讀獎勵（刻意）。
