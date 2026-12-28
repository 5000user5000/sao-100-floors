---
floor: 40
quest_id: f040-release
ai_assisted: true
world_flags_set: [key, tower, guard, cleared]
flag_rules:
  tower:
    requires_flags: [key]
  guard:
    requires_flags: [tower]
  cleared:
    requires_flags: [guard]
---
# 斷鎖通行

本層共創主線。安全區四人提供補給、交通、生態和戰鬥練習。按 M 可前往戶外地點，選單內的室內練習不影響下表。

| 操作 | 新旗標 | 持續效果 |
| --- | --- | --- |
| 走入露天囚室，靠近 (-62, 250.5) 按 E 拉桿 | key | 取得銅鑰匙，鐵閘不再落下，遺跡亮青燈 |
| 在塔前 s ≥ 478 按 E | tower | 塔門開啟，按 E 通行 |
| 從塔門登上火炬廊，擊破獄吏長 | guard | 之後從塔門直達整備廳 |
| 在整備廳進入王房並勝出 | cleared | 上層通道開放，居民更換回應 |

戰敗可重試或回到廣場。按 Esc 進入設定，清除主線存檔須再次確認。只清除 aincrad.f040.world.v1，不影響購物及練習紀錄。
