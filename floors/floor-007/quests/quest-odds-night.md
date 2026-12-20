---
floor: 7
quest_id: "quest_f007_odds_night"
name_zh: "賠率之夜・封口費"
type: "main_side"
duration_min: 90
recommended_level: 15
recommended_level_range: "15-19"
giver_npc: "npc_f007_stranded_bettor"
world_flags_set: ["flag_f007_cheat_exposed", "flag_f007_hush_money_taken", "flag_f007_feed_tampered", "flag_f007_mai_turned_witness", "flag_f007_mai_exiled"]
prerequisites: ["看過一場夜賽", "與老麥對話"]
ai_assisted: true
human_curator: "@kttcat"
---

# 《賠率之夜・封口費》

## 一句話
輸光旅費的老麥被賭場逼著在飼料動手腳；玩家查到異常後，賭場開出封口費——夠買火龍破勢情報。揭發，停賽一天、情報斷供、老麥可能被逐；收錢，情報到手、夜賽爆冷、老麥繼續沉淪。沒有無代價的選項。

## 三證據鏈（揭發前置，至少集齊兩條）
1. **染色偽裝**：脫色劑道具或毛皮色差鑑定，證明參賽怪實際等級高於標示一級（DPS 超出標示區間 ≥25% 觸發異常，provisional）。
2. **飼料異常**：阿爐驗傷紀錄＋砂土草藥味（environment 嗅覺回寫），指向飼料被摻料。
3. **假祕笈養套殺**：老麥證詞或下注分布紀錄——前 9 場命中、第 10 場冷門大額反押（最後 60 秒注碼暴增 ≥300%，provisional）。

## 分支與代價
| 分支 | 條件 | world_flags_set | 代價與後果 |
|---|---|---|---|
| A 揭發並保老麥 | 證據 ≥2 且替老麥還清旅費（自費或任務報酬轉讓） | cheat_exposed + mai_turned_witness | 停賽 1 天、情報斷供 1 天；滯留者友善、捕捉隊聲望上升 |
| B 只揭發不保人 | 證據 ≥2 未處理旅費 | cheat_exposed + mai_exiled | 賭場切割老麥逐出海濱；情報線斷一條 |
| C 收封口費 | 接受賭場開價 | hush_money_taken + feed_tampered | 取得火龍破勢情報；夜賽爆冷；灰帽追問錢的來歷 |
| D 拖延 | 夜賽開打未抉擇 | feed_tampered | 老麥動手腳成功；玩家情報聲望下降 |

## 感官回寫
- 揭發成立當晚：鬥技場無歡呼、無鐵鏈聲，只有海浪與結算窗口銅鈴（audio 停賽聲景）。
- 收封口費：派彩銅鈴連響，但老麥長椅空著（environment 場景物件移除）。

## 獎勵
- A/B：怪物招式圖鑑殘頁、捕捉隊情報折扣。
- C：火龍破勢情報（前腳部位倍率與空檔秒數，provisional）。
- 全分支：經驗與聲望依分支結算，不重複領取。
