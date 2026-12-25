---
quest_id: quest-f068-the-pin
floor: 68
strata_act: 7
title_zh: 停在子時
title_en: Stopped at Midnight
quest_type: 支線任務
repeatable: false
prerequisites: []
world_flags_set: [flag_f068_diary, flag_f068_pin, flag_f068_pin_back]
ai_assisted: true
ai_role: "核對守鐘長日誌、銷軸及機室互動"
human_curator: "@5000user5000"
human_reviewed: false
---

# 停在子時

宿館的長桌上還擺著飯菜。樓上書房那本日誌裡，夾著一件本該在機室裡的東西。

## 守鐘人的書房

翻到最後一頁，記錄 `world_flag.flag_f068_diary = true`。合上日誌就走，銷軸仍留在這裡。選擇收下才記錄 `world_flag.flag_f068_pin = true`。守鐘長親手讓大鐘停在這一刻，旅人可以讓它繼續停著。

## 飛扶壁另一端

擒縱輪不時抖一下。只來看過空孔的人，還可以回宿館找那本日誌。拿著銷軸的人可以把它裝回去，讓輪齒重新咬合，記錄 `world_flag.flag_f068_pin_back = true`。

裝回銷軸後，分針開始走，大鐘恢復報時。安息廳裡的送葬者也聽得見。裝過的銷軸不再出現，也不另發物品。

換更的鐘聲原本用來叫下一班人到場。天閘的鋼索仍握在值更者手上，直到交班鬆索，或送葬者倒下時斷索。旅人可以不修鐘就通關，也能在天閘開啟後回機室補上銷軸。
