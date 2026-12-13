---
quest_id: "quest-f055-three-weathers-caravan"
floor: 55
strata_act: 6
title_zh: "三種天氣的商隊"
title_en: "Caravan of Three Weathers"
quest_type: "支線任務 / 護送與生活技"
estimated_duration_min: 55
cross_floor_thread: "雲帆商隊（跨層補給與物價，僅建議接力點）"
prerequisites:
  - "完成或接取《總部的倉庫比戰場難管》其一階段，或與鍛造師蕾娜對話"
  - "建議等級 Lv.72–76"
world_flags_set:
  - "flag_f055_caravan_route_open"
  - "flag_f055_forge_coldsteel_supply"
  - "flag_f055_hamlet_warmth"
ai_assisted: true
ai_workflow: "原作錨點僅三氣候地貌與格朗札姆／無名小村地點；商隊、貨物與分支全為原創"
human_curator: "@roblox01011"
---

# 📜 劇本與任務：三種天氣的商隊

> 一車貨要穿過草原的風、峽谷的塵和雪原的冷。壞掉的從來不是車，是以為一種準備能應付三種天氣的人。

## 1. 劇情核心與情感張力

商隊要把鍛爐巷的要塞冷鋼送往北麓小村換防寒物資，再把雪原素材帶回格朗札姆。路線橫跨三氣候：草原怕狼群、峽谷怕揚塵與熱壓、雪原怕寒壓與暴風雪。鍛造師蕾娜（原創）堅持貨物必須完好，商隊領隊堅持準時，村民堅持先送熱湯原料——三種「優先」無法同時滿足。

## 2. 觸發條件與感官開場

- **觸發**：鍛爐巷與蕾娜對話，或北麓小村食堂接取。
- **感官開場**：清晨西門冷風、草原草浪、峽谷揚塵、雪原冰裂聲在同一趟路程中依序出現，聯動 environment.yaml 三區參數。

## 3. 分幕與分支

### 第一幕：裝車

玩家決定貨物配比：冷鋼（重、值錢）、熱湯原料（輕、村民急需）、防寒裝備（佔空間、保命）。配比影響後續事件難度與結算。

### 第二幕：三段路

- **分支 A（武力護送）**：以戰鬥清路，草原狼群與峽谷岩蝠正面交戰。最快，貨物損耗最低，但商隊後續更依賴武力護送，價格上升。
- **分支 B（情報繞路）**：向瑟拉買風向與怪物輪替情報，繞開熱點。花錢買時間，寫入 `flag_f055_caravan_route_open`，路線成為可重複商路。
- **分支 C（生活技改車）**：與蕾娜改裝貨車防塵防寒層，途中以鍛造／裁縫技能修復損耗。最慢，但寫入 `flag_f055_forge_coldsteel_supply` 與 `flag_f055_hamlet_warmth`，鍛爐巷與小村雙邊好感上升。

### 第三幕：卸貨結帳

三方依貨物完好度與準時程度結算。蕾娜結語：「鋼要經過三種天氣才知道自己是什麼鋼，人也是。」

```yaml
quest_state_machine:
  quest_id: "quest-f055-three-weathers-caravan"
  initial_state: "S0_available"
  variables:
    cargo_mix: null       # steel / soup / warmth
  states:
    - {id: "S0_available", note: "鍛爐巷或小村食堂接取"}
    - {id: "S1_loading", note: "決定貨物配比"}
    - {id: "S2A_escort", note: "武力清路護送"}
    - {id: "S2B_detour", note: "情報繞路"}
    - {id: "S2C_refit", note: "生活技改車與途中修復"}
    - {id: "S3_resolved", note: "卸貨結帳，依分支寫入旗標"}
  transitions:
    - {from: "S0_available", to: "S1_loading", when: "與蕾娜或商隊領隊對話"}
    - {from: "S1_loading", to: "S2A_escort", when: "選擇武力護送"}
    - {from: "S1_loading", to: "S2B_detour", when: "選擇情報繞路並支付情報費"}
    - {from: "S1_loading", to: "S2C_refit", when: "選擇生活技改車且技能達標"}
    - {from: "S2A_escort", to: "S3_resolved", when: "貨物送達"}
    - {from: "S2B_detour", to: "S3_resolved", when: "繞路送達", set_flag: "flag_f055_caravan_route_open"}
    - {from: "S2C_refit", to: "S3_resolved", when: "改裝車送達", set_flag: "flag_f055_hamlet_warmth"}
  failure_rules:
    - "貨物損耗影響結算不直接失敗；暴風雪封路可回村等待，時間成本計入準時評價"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：商路開啟後三地物價趨穩；冷鋼供應穩定後鍛爐巷訂製等待縮短；小村溫暖旗標使防寒租借折扣。
- **合規獎勵**：11,000 Col、格朗札姆重鍛鋼錠 ×3、防寒斗篷或暗銀合金小件（Act VI 標準內，擇一）。
- **跨層伏筆**：商路帳本銜接雲帆商隊與第 48–50 層工藝貿易走廊，僅建議接力。
