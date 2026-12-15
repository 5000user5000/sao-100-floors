---
quest_id: "quest-f021-side-garran"
floor: 21
strata_act: 3
title_zh: "四錘之間的火候"
title_en: "Temper Between Four Hammers"
quest_type: "支線任務"
estimated_duration_min: 25
cross_floor_thread: ""
prerequisites:
  - "flag_f021_city_tuning_briefed"
world_flags_set:
  - "flag_f021_garran_silver_inlay_unlocked"
ai_assisted: true
ai_workflow: "依 STORY.md #S-2 第 2 節實裝（經總監採用）"
---

# 📜 支線任務：《四錘之間的火候》

> 委託 NPC：[**葛倫・黑砧（Garran Black-Anvil）**](../npcs/garran-black-anvil.md)｜建議等級：Lv.34–37

## 1. 劇情核心與情感張力（Synopsis & Stakes）
葛倫示範 Act III 真正的「黑岩鋼＋銀紋刃口」工藝，但這座搭在半埋鋼樑上的鍛造鋪連打鐵都必須算準「敲四錘、停兩息」的錯拍節奏，避免震動傳進城外沙層。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）
完成主線 Step 2（`flag_f021_city_tuning_briefed: true`）後與葛倫對話，聽見他一邊敲四錘停兩息、一邊嫌棄城外鹽鹼風沙雜質太多無法研磨銀紋。

## 3. 三步任務流程

### Step 1：雙料採集
前往東北「礫漠荒原與針葉林緣」溪邊採集純淨石英岩屑 5 份，並於沙丘邊緣蒐集沙蟲鉤狀鎖扣 2 枚。

### Step 2：四錘助鍛
返回鍛造鋪將燒結甲片與玄武岩砂入爐重熔排渣。因副砧與城外鋼骨相連，玩家必須協助拉動風箱與澆砂，並依葛倫口令嚴守「敲四錘、停兩息」的錯拍節奏，避免連續等距重擊順著鋼樑傳進西南沙層招惹巡游沙蟲（若玩家具備生活技「鍛造」，可額外幫手微調淬火角度）。

### Step 3：銀紋試刃
葛倫將砂囊鐵齒混入石英岩屑細磨後鍛接在黑岩鋼刃口，壓出一道緊緻耐磨的銀白色礦物紋路。玩家於城內玄武岩試劍柱揮出標準水平斬驗證不崩口、不捲刃。

## 4. 世界狀態變更與獎勵（World Flags & Rewards）
- **寫入 Flag**：`flag_f021_garran_silver_inlay_unlocked: true`（解鎖甲殼鍛造鋪「銀紋合金」刃口鍛接強化服務）
- **獎勵**：4,500 Col、[`item-garran-silver-inlay-dagger.md`](../items/item-garran-silver-inlay-dagger.md)（Act III 標準階梯單手短劍／匕首，耐久 620，不越階）、精研礦石磨塊 ×3。
