---
floor: 77
name_zh: "第 77 層：濕地交通驛站"
name_en: "Floor 77: Wetland Transit Station"
status: "draft"
floor_keeper: "@jeffrey14023"
canon_anchor: false # true 代表原著已有核心設定，false 代表社群自由原創
diameter_km: 2.4
recommended_level: "10-14"
biome: "濕地"
ai_assisted: true
ai_role: "AI assisted with workflow and formatting; concept selected by contributor"
---

# 第 77 層：濕地交通驛站 (Floor 77: Wetland Transit Station)
> 第一眼印象：旅人初到時，首先看見濕地中的交通驛站，也感受到空氣裡的濕氣。

## 1. 空間結構與地圖拓撲（Map & Spatial Layout）

- **轉移門主城：泥坊驛（Mirehaven Station）**：名稱沿用歷史舊名；城鎮以高腳木造建築為主，各區由架高木棧道連接，以應對濕地積水與季節性暴雨。驛站販售應對濕滑路面的防滑鞋。
- **周邊村莊 / 據點：棧木村**：位於泥坊驛外圍，透過架高木棧道與主城相連。村中採集工班主要供應防潮木材與濕地韌纖維；金屬連接件則由泥坊驛補給。
- **野外區域**：濕地；主要困難是季節性暴雨。
- **迷宮區（Labyrinth）：沉水回廊**：中央閘室連接三條支路。玩家可轉動手輪閘門，並參照水位刻度調節水流；水流分配有限，放水進一條支路會使其他支路的水位上升。閘門可重新調整，讓玩家探索全部路線。
  - **低處水道**：棲息鐵殼水蟲，可取得金屬腹甲片；水位上升時，通道會暫時封閉。
  - **高架木棧道**：棲息蘆葦蠶蟲，可取得韌性絲束。
  - **木構維護通道**：棲息沼木甲蟲，可取得防潮木質甲片。
  - 玩家可等待水位退去或改走其他支路。完成中央閘室操作後，任選一條支路都能通往 Boss 前的乾燥前室，不必探索全部路線。
- **隱藏區域**：Boss 房地板蓋板下方的維護通道；戰鬥中只操作蓋板排水，擊敗 Boss 後才可進入探索。

```text
交通驛站 → 濕地木棧道 → 通往迷宮的橋（雨中遭雷擊損毀）
```

## 2. 核心劇本與事件（Main Arc & Quests）
- **攻略主線**：雨中雷擊損毀了通往迷宮的橋樑；主要目標是完成修復任務。
- **代表任務**：玩家可透過打怪後到驛站兌換修橋材料，或自行採集材料（例如砍樹）。兩種修橋路線都需要 6 塊防潮木板、3 束濕地韌纖維繩與 8 個金屬連接件；付費委託另付施工費，只有親自修復才可獲得稱號「最會修橋之人」。詳見[修橋任務](./quests/quest-f077-bridge-repair.md)。

## 3. 關鍵人物與 NPC（Characters）
- **代表性 NPC**：[慧傑（Jackson）](./npcs/npc-jackson-material-exchange.md) 負責鑑定與兌換第 77 層怪物掉落物；[歸桂（Guigui）](./npcs/npc-guigui-bridge-repair.md) 負責修橋委託施工。歸桂檔案另載有麻將露西的彩蛋設定；麻將露西是露西群體中的一隻特殊變種，也會在濕地出沒。

## 4. 怪物生態與守層 Boss（Ecosystem & Floor Boss）
- **怪物圖鑑**：見[第 77 層怪物與掉落規格](./monsters.md)。
- **野外區域**：濕地；雨季經常降雨、偶有雷暴；無雨時景色優美。
- **守層 Boss**：黑鐵塔王（由燈塔改造而成的機械造物）。Boss 房機關會傾倒積存的雨水，玩家需打開地板蓋板排水；攻略關鍵是設法令 Boss 短路，使其短暫僵直。

## 5. 全感官環境與音樂（Sensory Environment & Audio）
- 環境物理與五感規格：見 [`environment.yaml`](./environment.yaml)
- 城鎮／野外／迷宮／Boss 音樂規格：見 [`audio.md`](./audio.md)
