---
quest_id: "quest-f021-side-orlan"
floor: 21
strata_act: 3
title_zh: "油苗邊的黏腳生意"
title_en: "Sticky Business by the Oil Seep"
quest_type: "支線任務"
estimated_duration_min: 20
cross_floor_thread: ""
prerequisites:
  - "flag_f021_city_tuning_briefed"
world_flags_set:
  - "flag_f021_pitch_corner_supplied"
  - "flag_f021_pitch_to_well"
  - "flag_f021_pitch_to_forge"
ai_assisted: true
ai_workflow: "依 STORY.md #S-3 第 4 節實裝（經總監採用）"
---

# 📜 支線任務：《油苗邊的黏腳生意》

> 委託 NPC：[**歐蘭・刮瀝（Orlan Pitch-Scraper）**](../npcs/orlan-pitch-scraper.md)｜建議等級：Lv.34–37

## 1. 劇情核心與情感張力（Synopsis & Stakes）
採油學徒在赤砂暴遺跡北側油苗遭沙蟲截斷退路，玩家須善用焦油坑「高阻尼消震、沙蟲感覺毛失靈」的物理特性脫險，並決定首批新濾出的岩油與瀝青優先調撥給水井或鍛造鋪。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）
完成主線 Step 2（`flag_f021_city_tuning_briefed: true`）後，前往石窟市集東側最靠主排風豎井的通氣巷「石油角」與歐蘭對話。

## 3. 三步任務流程

### Step 1：斷層救急與安全坑緣
歐蘭的學徒清晨去「赤砂暴遺跡」北側斷層油苗收油時，歸途被兩頭巡游的中階甲殼沙蟲截斷前往岩石高台的去路，受困於油苗岩脊上。玩家順著濃厚的瀝青氣味找到遺跡北緣，利用焦油坑邊緣高阻尼消震的原理，在沙蟲面前刻意踏過焦油坑邊界半凝結的岩油淺層（或以繩索拉住學徒踏過淺焦油邊緣脫離震動鎖定區），擺脫沙蟲追咬並撿回兩罐傾倒的生油與 3 塊 [`高黏瀝青塊`](../items/item-raw-pitch-chunk.md)。

### Step 2：土窯濾油與城內調撥（二選一分歧）
返回聽振岩城東南下風處的沉澱土窯，協助歐蘭添薪控溫、將生油通過粗麻布、碎麥稈與細炭粉三層濾槽製出新一批 [`精煉岩油`](../items/item-refined-rock-oil.md)。隨後受歐蘭之託將一份剛出釜的物資送交城內工坊（二選一）：
- **交給米拉・井火**：提供岩油補充地下石窟油燈與高黏瀝青修補水井閘門接縫（寫入 `flag_f021_pitch_to_well: true`，石窟照明時間延長且免費贈送 1 碗熱羊湯）。
- **交給葛倫・黑砧**：提供精煉岩油補充淬火油槽與瀝青纏柄料（寫入 `flag_f021_pitch_to_forge: true`，解鎖武器免費握柄防滑處理一次）。

### Step 3：石油角補貨與防油綁腿
回到「石油角」向歐蘭回報，歐蘭將新濾好的琥珀色岩油灌入銅嘴燈壺點亮攤位，並將一雙浸泡過少量岩油與細蠟鞣製的皮布綁腿交給玩家。

## 4. 世界狀態變更與獎勵（World Flags & Rewards）
- **寫入 Flag**：`flag_f021_pitch_corner_supplied: true`（石油角常駐供應精煉岩油與高黏瀝青塊，並依 Step 2 選擇記錄 `flag_f021_pitch_to_well` 或 `flag_f021_pitch_to_forge`）
- **獎勵**：3,200 Col、[`item-refined-rock-oil.md`](../items/item-refined-rock-oil.md) ×2、[`item-raw-pitch-chunk.md`](../items/item-raw-pitch-chunk.md) ×2、塗蠟防油綁腿（Act III 輔助腿部護具：在焦油坑區域黏滯減速由 -65% 減輕為 -40%，且減少砂塵磨損）。
