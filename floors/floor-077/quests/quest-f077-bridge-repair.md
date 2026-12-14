---
quest_id: "quest-f077-bridge-repair"
floor: 77
strata_act: 8
title_zh: "修復通往迷宮的橋"
title_en: "Repair the Bridge to the Labyrinth"
quest_type: "主線戰役"
estimated_duration_min: 30
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f077_bridge_repaired"
  - "flag_f077_bridge_repaired_by_player"
ai_assisted: true
ai_workflow: "Copilot-assisted drafting"
---

# 📜 劇本與任務：修復通往迷宮的橋

> 提示：動筆前請參考 [`lore/NARRATIVE_CRAFT_STANDARD.md`](../../../lore/NARRATIVE_CRAFT_STANDARD.md) 六維品質量表，確保無水文、具五感真實感與有代價的分支選擇。

## 1. 劇情核心與情感張力（Synopsis & Stakes）
雷暴擊毀了通往迷宮的橋，驛站公告板因此張貼修橋委託，該路線暫時無法通行。玩家須先備妥修橋材料，可自行收集，或用第 77 層怪物掉落物向材料兌換 NPC 換取；之後可選擇親自施工，或付費委託負責施工的 NPC。親自修橋可獲得「最會修橋之人」稱號；委託施工只省去親自施工，不另給稱號或額外獎勵。橋修復後，通往迷宮的路線重新開放。
## 2. 觸發條件與感官開場（Trigger & Sensory Opening）
- **觸發條件**：玩家在驛站大廳的公告板閱讀修橋委託。
- **開場場景**：雷暴剛停，空氣仍然潮濕。走出驛站可見木棧道濕滑，通往迷宮的橋遭雷擊損壞，該路線暫時無法通行。
## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）
- **第一幕：引子與異常**：玩家在公告板接取委託，前往查看遭雷擊損壞、暫時無法通行的橋。
- **第二幕：調查與選擇**
- **共同材料需求**：無論自行修橋或委託施工，玩家都需準備 6 塊防潮木板、3 束濕地韌纖維繩、8 個金屬連接件；可自行收集，或以第 77 層怪物掉落物向材料兌換 NPC 換取。
- **指定掉落物兌換**：慧傑只收第 77 層怪物掉落物，兌換如下：
  - 沼木甲蟲的防潮木質甲片 ×1 → 防潮木板 ×1
  - 蘆葦蠶蟲的韌性絲束 ×1 → 濕地韌纖維繩 ×1
  - 鐵殼水蟲的金屬腹甲片 ×1 → 金屬連接件 ×1
  - **分支 A（自行修橋）**：玩家自行收集修橋材料，或將怪物掉落物交給材料兌換 NPC 換取材料，再親自修橋。此路線需要投入收集與施工的時間；完成後獲得「最會修橋之人」稱號。
  - **分支 B（委託施工）**：玩家仍須自行收集修橋材料，或用第 77 層怪物掉落物向材料兌換 NPC 換取，並將材料交給負責施工的 NPC，再支付委託費。此路線免去玩家親自施工；完成後不獲得「最會修橋之人」稱號或額外獎勵。
- **第三幕：完成與餘韻**：橋修復後，通往迷宮的路線重新開放；兩種方式都完成主線任務。
## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）
- **寫入狀態旗標（World Flags）**：
  - `flag_f077_bridge_repaired`：橋修復後設為 `true`，開通通往迷宮的路線。
  - `flag_f077_bridge_repaired_by_player`：玩家親自修橋時設為 `true`，並授予「最會修橋之人」稱號。
- **合規獎勵**：兩種方式都開通迷宮路線；只有親自修橋會獲得稱號，不另設裝備或額外物品獎勵。
- **通往更高層的伏筆**：目前不設定跨層伏筆。
