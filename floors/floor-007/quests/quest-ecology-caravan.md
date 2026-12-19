---
floor: 7
quest_id: "quest_f007_ecology_caravan"
name_zh: "巨岩之森邊界與香料商隊"
type: "side_cross_layer"
duration_min: 75
recommended_level: 15
recommended_level_range: "15-19"
giver_npc: "npc_f007_dora"
world_flags_set: ["flag_f007_elf_patrol_alerted", "flag_f007_ledger_delivered_up"]
prerequisites: ["完成《收購價調停》任一分支"]
ai_assisted: true
human_curator: "@kttcat"
---

# 《巨岩之森邊界與香料商隊》

## 生態衝突鏈
賽事每日 10 場消耗怪物，捕捉配額逼近上限。賭場出高價要捕捉隊越界進搖晃巨岩之森抓稀有怪救場，精靈巡邏隊在邊界活動（只寫巡邏與門控，不自創精靈人物與戰役細節，沿用 Floor 003 邊界）。
- 守界：配額內捕捉、賽事降級暖場怪，賠率波動、收入下降但生態穩定；朵拉聲望上升。
- 越界：flag_f007_elf_patrol_alerted，巡邏密度上升 5 天、哈林樹宮門控收緊、audio 精靈動機殘響音量上升；稀有怪上場，賭場收入暴增。
- 折衷：以耐熱料理香料與巡邏隊交換通行窗口（須先完成香料商隊段），配額 +10% 不觸發警戒。

## 跨層物流（只遞物件，不寫上下層劇情）
- 耐熱料理香料由下層商隊經順風之路運入，沃爾普塔料理攤與特里布拉村是終點；香料斷供時耐熱料理漲價、逆風之路補給變貴。
- 賭場抽成一部分經商隊流往上層採購飼料與建材；帳目只以「封蠟帳本」物件存在，玩家護送帳本至轉移門即完成：flag_f007_ledger_delivered_up。帳本內容不展開，留給上層層主自由接續或忽略。
- 香料樣本可留作伏筆物件，標明來源樓層與日期，不綁定任何上層劇情。

## 感官回寫
- 邊界地帶：焚香與皮革味、冷色燈火標記巡邏存在（借 Floor 003 感官標記法）。
- 警戒期間：草原夜裡多一層遠處鈴聲，audio 殘響段啟用。
