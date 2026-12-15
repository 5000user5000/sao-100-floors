---
quest_id: "quest-f030-unstruck-thirty-first"
floor: 30
strata_act: 3
title_zh: "未敲的第 31 聲"
title_en: "The Unstruck Thirty-First Toll"
quest_type: "支線任務 / 雨鐘名冊與上層種子"
estimated_duration_min: 45
cross_floor_thread: "flag_f030_bell_ledger_to_f031（不定義 031）"
prerequisites: ["完成三十雨鐘校準或抵達名冊塔", "建議等級 Lv.42-48"]
world_flags_set: ["flag_f030_bell_ledger_to_f031", "flag_f030_blank_toll_preserved"]
ai_assisted: true
ai_workflow: "AI 依層主方向擴寫原創支線；31 層花香只作非正典傳聞或原創伏筆"
human_curator: "@roblox01011"
---

# 📜 劇本與任務：未敲的第 31 聲

> **本計畫原創**。第 31 層正典查無；Integral Factor 的櫻花神聖花、Village of Graceful Blossoms、Naruha 九尾等皆為遊戲非正典。本任務只寫未敲的第 31 聲與花香傳聞，不定義 031 正典。

## 1. 劇情核心
三十雨鐘校準後，名冊塔多出一欄空白，守鐘人說那不是第三十一座鐘，而是留給下一層的未敲聲。雨停時有人聞到淡淡花香，商隊說那是上層傳聞，獨行者說只是梯田野花。玩家要決定名冊空白如何保存。

## 2. 觸發與感官開場
暴風雨後特里鐘短暫放晴，針葉林水滴聲取代雨幕，名冊塔窗邊有一縷不屬於本層的花香傳聞；三十鐘依序輕響，第三十一聲沒有出現。

## 3. 分支
- **分支 A（保存空白）**：名冊保留未敲欄，只註記花香傳聞與來源未明；收穫是 031 接力空間最大。
- **分支 B（寫成傳聞）**：把花香寫成商隊傳聞並標明非正典；情報傳播快，但可能誤導後人。
- **分支 C（敲響第 31 聲）**：玩家強行敲鐘，短期士氣上升；守鐘人警告，未回報者不該被鐘聲假裝結案。

## 4. 旗標與獎勵
- `flag_f030_bell_ledger_to_f031: true`；`flag_f030_blank_toll_preserved: true`（分支 A／B）。
- 獎勵：2,000 Col、雨鐘名冊抄本、回報鈴繩。無戰鬥越階獎勵。

## 5. 深化 v2：flag_rules 狀態機（本計畫原創，引擎可載入）

```yaml
flag_rules:
  quest_id: "quest-f030-unstruck-thirty-first"
  states: [available, active, branch_chosen, completed, failed_soft]
  transitions:
    - {from: available, to: active, on: accept}
    - {from: active, to: branch_chosen, on: choose_branch}
    - {from: branch_chosen, to: completed, on: report_back, set_flags: ["flag_f030_bell_ledger_to_f031", "flag_f030_blank_toll_preserved"]}
    - {from: active, to: failed_soft, on: abandon, note: "可重新接取，不鎖旗標"}
  idempotent: true
  cross_floor: "僅讀寫 flag_f029_*/flag_f030_*，不定義相鄰層"
```
