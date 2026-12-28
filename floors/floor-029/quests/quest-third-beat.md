---
quest_id: "quest-f029-third-beat"
floor: 29
strata_act: 3
recommended_level: 43
title_zh: "回聲的第三拍"
title_en: "The third beat"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f029_third_beat_done"
ai_assisted: true
ai_workflow: "AI 依層主需求補寫並實作，已由層主逐字審閱"
human_curator: "@dick12339-arch"
ai_role: "故事、互動、存檔和遊戲測試"
human_reviewed: true
---

# 回聲的第三拍

補網人把求救的拍子編進繩結。學會後，在湖上的銅鐘回話。

## 調查順序

在渡誌追蹤，或直接到第一站互動。下列座標依序為東、北，單位為公尺。

1. **織網架 [-43, -146]**　解開網上的活結。繩網裡編了三組結。開頭是一個短結，收尾也一樣。中間那段被刀切走了。
2. **林間風鈴 [-197, -69]**　聽林間的鈴聲。松枝一推，鈴聲停了很久才散。被切掉的那段長結，還繫在鈴上。
3. **聽冰鐘 [43, 21]**　在冰上回鈴。拍子藏在網梭和樹鈴裡。第一拍和末拍相同，只有中間那拍長。

## 結果與報酬

完成可得 850 Col 和 藍晶鹽 ×3、霜松脂 ×2。

依短、長、短回鈴，西淺灘的冰在中心 [−63, −31] 半徑 23 公尺內永久增厚。敲錯可重試，沒有時間或聽力限制。

每階段存入本層存檔 `voyage.step.song`。結局只發一次獎勵，不改共用旗標，也不影響第 30 層。
