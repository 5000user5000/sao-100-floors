---
quest_id: "quest-f058-salt-etched-rubbing"
floor: 58
title_zh: "鹽蝕的銘文拓本與 11:58 的懷錶"
title_en: "The Salt-Etched Rubbing & The 11:58 Pocket Watch"
type: "side_quest_state_machine"
recommended_level: "76-78"
prerequisites:
  - "完成基礎線《霧角鐘聲下的護航委託》"
  - "潮汐時間窗口：T+38m 至 T+52m（漲潮濃霧期）"
  - "地點：西礁柱廊哨站"
world_flags_affected:
  - "flag_f058_kagami_mizu_rubbing"
  - "flag_f058_red_guild_hostile"
  - "flag_f058_auctioneer_trust"
  - "flag_f058_blade_status"
  - "flag_f058_kagami_mizu_loaned"
  - "flag_f058_kyle_pocket_watch_returned"
  - "flag_f058_bell_valve_calibrated"
  - "cross_floor_hint_next"
curator: "@dominickwan1025"
ai_assisted: true
---

# 📜 支線狀態機劇本：鹽蝕的銘文拓本與 11:58 的懷錶

## 1. 觸發條件與感官現場（Trigger & Sensory Anchor）
- **觸發條件**：完成《霧角鐘聲下的護航委託》後，於 90 分鐘潮汐週期的 `T+38m` 至 `T+52m`（漲潮濃霧期）抵達**西礁柱廊哨站**與情報販子「灰隼」凱爾對話。
- **五感現場**：漲潮瞬間，刺鼻的海鹽鐵鏽腥味隨 `2.0 公尺` 高的平流低霧漫過腳踝，濕滑白石地磚產生約 `0.4 公尺` 側滑慣性；遠方中央神殿鐘樓傳來每 15 秒一次的失調減五度低頻共鳴，震得護手金屬微微發麻。

## 2. 三重互斥代價抉擇（Meaningful Choices）

玩家必須在濃霧混戰中從以下三條路線擇一執行（三者互斥，各有不可逆代價）：

### 路線 A｜情報談判（與「灰隼」凱爾交易）
- **行動**：在濃霧中利用舊鐘樓共鳴音叉干擾紅名公會的聽聲辨位，趁亂與拍賣得標者達成「護送撤離換取《鏡水》劍柄拓印」的現場協議。
- **代價**：無法獲得《鏡水》實體，且遭紅名公會標記 72 小時野外追殺。
- **寫入狀態旗標（`world_flags`）**：
  - `flag_f058_kagami_mizu_rubbing: true`
  - `flag_f058_red_guild_hostile: true`
  - `cross_floor_hint_next: "unlocked_steel_beam_coordinates"`

### 路線 B｜生活技介入（鍛造／鑑定專精專屬）
- **行動**：不參與石橋混戰，潛入中央神殿拍賣行後方封存室，消耗 3 份高純度海鹽結晶與蜂蠟，在拍賣官維克多默許的 30 秒交接空檔中「無損拓印」劍柄微雕。
- **代價**：隨身武器耐久工具組全數耗盡，且得標者在石橋混戰中遭紅名公會劫走《鏡水》。
- **寫入狀態旗標（`world_flags`）**：
  - `flag_f058_kagami_mizu_rubbing: true`
  - `flag_f058_auctioneer_trust: 15`
  - `flag_f058_blade_status: "stolen_by_red_guild"`

### 路線 C｜武力突圍（正面迎戰紅名伏擊隊）
- **行動**：配合退潮暗礁卡位硬扛紅名交叉火力，強行殺出重圍保住得標隊伍。
- **代價**：全隊裝備耐久度平均損耗 `35%` 以上，且混戰中劍柄護手遭重擊刮損導致指向高層的銘文部分模糊；但得標者會將《鏡水》的 **72 小時臨時借用權**交給玩家。
- **寫入狀態旗標（`world_flags`）**：
  - `flag_f058_kagami_mizu_rubbing: "damaged"`
  - `flag_f058_kagami_mizu_loaned: true`

## 3. 情感轉折與後設世界連動（11:58 懷錶與鐘樓校準）
- **懷錶事件**：混戰結束後，玩家在被海鹽腐蝕的低窪舊址暗礁邊拾獲一隻**指針停在 `11:58` 的生鏽黃銅懷錶**並交還給凱爾。平日冷酷算計的凱爾在觸碰錶殼刻痕時指尖微顫，低聲道出真相——當年鐘樓排水閥門崩塌、湖水漫過舊屋門檻的那一刻正是 `11:58`，他與擔任聖殿鐘樓學徒的妻子莉亞（Leah）約定在鐘樓下重聚的 12:00 永遠只差兩分鐘。他死守霧邊編織情報網，只為等待她某天穿過濃霧歸來。
  - **寫入旗標**：`flag_f058_kyle_pocket_watch_returned: true`（凱爾永久免除情報手續費，並贈予「安全圈外圍避霧暗礁圖」）。
- **環境與聲景連動（Sensory Hooks）**：
  - 若玩家後續於「沉沒鏡廳」擊破守層 Boss 並以掉落物《裂開的潮汐懷表》校準鐘樓排水閥門（`flag_f058_bell_valve_calibrated: true`），將即時連動 `environment.yaml` 與 `audio.md`：漲潮平流低霧最高高度由 `2.0 公尺` 永久降至 `1.1 公尺`，且中空神殿石柱恢復為穩定的 D 大調純五度海風和聲。
  
