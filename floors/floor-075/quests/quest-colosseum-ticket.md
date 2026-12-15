---
quest_id: "quest-f075-colosseum-ticket"
floor: 75
strata_act: 7
title_zh: "競技場的票根"
title_en: "The Colosseum Ticket Stub"
quest_type: "支線任務"
estimated_duration_min: 40
cross_floor_thread: ""
prerequisites:
  - "抵達哥林尼亞競技場，建議等級 Lv.90–96"
world_flags_set:
  - "flag_f075_ticket_archived"
  - "flag_f075_ticket_returned"
  - "flag_f075_ticket_sold"
ai_assisted: true
ai_workflow: "AI 查證 2024-10-20 決鬥史實後設計任務；人類審校"
human_curator: "@roblox01011"
---

# 📜 劇本與任務：競技場的票根

> 一場決鬥結束了，票根還在。一張紙，現在有人出價，有人想封存，有人說那本來就是他的。問題是：一段歷史，該屬於誰？

## 考據分層

- **原作正典**：2024-10-20，桐人與希茲克利夫的首次決鬥在哥林尼亞舉行；競技場是哥林尼亞最醒目的建築，位於傳送門廣場前。
- **原作未明**：決鬥的票務形式、觀眾人數、票價。本任務不虛構這些數字。
- **本計畫原創**：票根、紀錄員賽芙、買家與全部劇情。任務不代寫桐人與希茲克利夫的台詞，不重演決鬥。

## 1. 劇情核心與情感張力（Synopsis & Stakes）

決鬥之後，競技場紀錄員賽芙在選手通道撿到一張保存完好的票根（本計畫原創道具）。消息傳開後三方找上門：一位收藏商人出高價收購（「這是前線歷史的一部分，應該被好好保存——在我店裡」）；一位自稱當天觀眾的玩家說票根是他掉的，要求歸還；賽芙自己則主張封存進競技場紀錄庫，誰都不給。

三方都有道理，也都有私心。玩家負責查證與裁決，而裁決的代價是：另外兩方會記住你的選擇。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）

- **觸發**：競技場售票口，賽芙正和收藏商人爭執。拱廊回音把爭執聲放大，圍觀者越聚越多——在哥林尼亞，任何爭執都會變成表演。
- **感官開場（聯動 `environment.yaml`）**：石階被靴底磨得光滑、涼意透骨；競技場內傳來演練的劍技嗡鳴。票根在賽芙手裡被捏得發皺——她嘴上說「紀錄不是商品」，手卻抖得像握著商品。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）

### 第一幕：三方說法

玩家分別聽取三方陳述，並可調查：票根上的座位區與賽芙的紀錄是否吻合、收藏商人的出價是否合理（向廣場商人打聽行情）、自稱失主的玩家能否說出當天座位周邊的細節（他說得出座位，說不出鄰座——他當天其實站著看，票是撿來的）。

### 第二幕：裁決（三選一）

- **分支 A（封存紀錄庫）**：票根歸競技場紀錄庫，賽芙的立場獲勝。代價：收藏商人從此對玩家漲價一成（他的情報與稀有素材）；失主玩家失望離開，但日後在《未完名冊》任務中會主動提供一條證詞線索——他記得的是「被認真對待過」。寫入 `flag_f075_ticket_archived`。
- **分支 B（歸還失主）**：票根歸還自稱失主的玩家——即使查證顯示他未必是原持有者，玩家也可選擇「記憶屬於記得的人」。他當場把票根夾進自己的名冊本。代價：賽芙對玩家冷淡，競技場紀錄庫的查閱權限延後開放（需完成《五分鐘的門》第一幕才能取得）。寫入 `flag_f075_ticket_returned`。
- **分支 C（出售收藏商）**：票根以高價成交，玩家分得佣金。代價：賽芙辭去紀錄員職務（NPC 日常改變，紀錄庫改由學徒管理，查閱效率下降）；廣場上開始出現仿製票根，哥林尼亞的「歷史」第一次有了贗品市場。寫入 `flag_f075_ticket_sold`。

### 第三幕：餘韻

無論選哪條，賽芙都會說同一句話（本計畫原創台詞）：「決鬥那天，全場都站著。現在大家坐下來了，開始算這張紙值多少錢。」任務結束，不給價值判斷——三條分支的後果各自延續。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）

- **寫入旗標**：依分支寫入 `flag_f075_ticket_archived`／`returned`／`sold` 三者之一。
- **合規獎勵**：分支 A：競技場紀錄庫查閱權（情報型獎勵）＋6,000 Col；分支 B：失主的人情（後續任務線索）＋4,000 Col；分支 C：佣金 15,000 Col（Act VII 尺度內，但伴隨 NPC 與物價後果）。無武器獎勵。
- **跨層伏筆**：分支 A 的封存票根將在 99 層「送行」場景中作為展品被提及（建議接力，非強制）；分支 C 的贗品市場可供後續樓層商人 NPC 引用。

## 深化 v2：任務狀態機【本計畫原創規格】

```yaml
state_machine:
  states: [available, active, branch_choice, resolved, archived]
  transitions:
    - { from: available, to: active, on: accept }
    - { from: active, to: branch_choice, on: key_decision }
    - { from: branch_choice, to: resolved, on: commit_branch, cost: "分支代價見上文，選定不可逆" }
    - { from: resolved, to: archived, on: report_back }
  world_flags:
    - "flag_f075_ticket_archived"
    - "flag_f075_ticket_returned"
  persistence: "world_flags 寫入 save-schema，跨層可讀（未完名冊長線向 76 層埋線，不替上層定稿）"
```
