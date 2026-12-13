---
item_id: "item-f003-muffled-bell"
name_zh: "消音鈴"
name_en: "Muffled Bell"
category: "consumable"
sub_category: "路標道具（可掛設）"
strata_act: 1
rarity: "Uncommon"
origin_floor: 3
weight_kg: 0.35
durability_max: 180
enhance_slots: 0
base_price_col: 120
ai_assisted: true
ai_role: "人類層主定道具定位（以傳播距離換取安全）；AI 協助量化與外觀描述，經層主審校"
human_curator: "@BearTechnician"
---

# 🛡️ 道具／裝備規格：消音鈴（Muffled Bell）

> 本專案原創，《霧裡的鈴聲》分支 B 的產物。

## 1. 外觀、材質與觸感（Sensory & Craft）

拳頭大小的銅鈴，鈴身內壁貼了一層薄鞣皮，用細銅釘固定。鈴舌末端包著一小團羊毛氈。拿在手上的重量比看起來沉，0.35 kg 幾乎都在鈴口那一圈加厚的銅緣上——工匠之樹的鐵匠說，邊緣厚，聲音才不會散。

搖起來的聲音不是「叮」，而是「咚」：短、悶、低，像有人在隔壁房間敲木頭。在樹洞城裡聽幾乎沒有存在感，進了霧反而清楚——因為它的頻率夠低，被霧吞掉得比較慢。

## 2. 屬性與物理特性（Stats & Mechanics）

- **功能**：掛設在指標樹上後成為固定路標，搖動或被風吹動時發出聲響。
- **傳播距離**：約 40 m（一般銅鈴約 120 m），對應 `environment.yaml` 中 `mist_system` 的 `sound_attenuation_db_per_10m: 4.5`。
- **特色**：不吸引對聲音敏感的灌木蜘蛛。這是消音鈴存在的唯一理由。
- **耐久與保養**：皮革內襯在高濕度下會慢慢腐壞，約 30 天（遊戲內）需更換一次，需要一張鞣皮與一次鐵匠維修。
- **無魔法**：所有效果來自材質與頻率的物理差異。

## 3. 獲取方式與背景傳說

- 完成《霧裡的鈴聲》分支 B 後，茲姆福特工匠之樹的鐵匠開放製作：銅錠 ×1、鞣皮 ×1、羊毛氈 ×1，工錢 120 柯爾。
- 歐文說，如果十年前霧裡有這種鈴，他不確定那孩子會不會聽見。但他確定，那孩子不會被蜘蛛追。
