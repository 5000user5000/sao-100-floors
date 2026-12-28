---
quest_id: "quest-f029-two-shores"
floor: 29
strata_act: 3
recommended_level: 43
title_zh: "一壺分兩岸"
title_en: "One flask, two shores"
quest_type: "支線任務"
estimated_duration_min: 12
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f029_two_shores_done"
ai_assisted: true
ai_workflow: "AI 依層主需求補寫並實作，已由層主逐字審閱"
human_curator: "@dick12339-arch"
ai_role: "故事、互動、存檔和遊戲測試"
human_reviewed: true
---

# 一壺分兩岸

一張藥單，兩處領藥人。先查收兩邊的存量，再決定藥該送去哪裡。

## 調查順序

在渡誌追蹤，或直接到第一站互動。下列座標依序為東、北，單位為公尺。

1. **渡口藥箱 [-6, -99]**　領取暖身藥。箱底只有一瓶濃藥。東邊的棚子和西邊的營地都簽了名，得先查查兩邊還剩什麼。
2. **東岸風棚 [127, -112]**　查看風棚的爐灰。茶壺裡還有熱水，杯子排了五個。紙條上寫著「藥分五份就好，別讓西邊斷了」。
3. **守夜人的茶爐 [-254, 28]**　查看營地的杯子。守夜人把茶杯倒扣著，杯底寫滿了名字。一旁的食譜說，松脂能讓爐子燒上一整夜。

## 結果與報酬

完成可得 700 Col 和 霜松脂 ×3。

- **松火煨茶，藥送東岸**　替兩邊煮茶，多得藍晶鹽 ×3。你用餘燼煨好茶，托回程的雪橇捎去整瓶藥。
- **分裝給兩岸**　留下半瓶，獲得 4 瓶藥水。瓶口繫上兩種顏色的線。打結的那頭朝西。

每階段存入本層存檔 `voyage.step.tea`。結局只發一次獎勵，不改共用旗標，也不影響第 30 層。
