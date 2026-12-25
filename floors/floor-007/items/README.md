# 第 7 層道具（Items）v0.3 草稿

機器可讀目錄見 [`items.yaml`](./items.yaml)。本檔寫規則與理由，數字以 yaml 為準；標示沿用 economy-spec：`canon_anchor` 正史錨點／`provisional` 推論可調／`unverified` 未查證。

## 設計原則

1. **道具是經濟閉環的實體面**：籌碼、香料、飼料、素材在 README／quests／economy-spec 已被引用，v0.3 把它們登記成有 id、有來源、有回收路徑的道具，不新增平行貨幣。
2. **賭博不是唯一門**：凡賭場兌換的強力或通行道具，都要有任務／生活替代路徑（economy-spec 已定原則），避免攻略進度被賭局綁架。
3. **強度封頂**：裝備與 LA 不超過 Act I 裝備階梯一階（boss.md 既有定案）；鬥技場獎勵以情報、通行、消耗品為主，不掉落碾壓野外階梯的武器。
4. **旗標連動寫明**：道具取得／交付觸發哪個 `flag_f007_*`，在 yaml `flag_links` 登記，與 world-flags.yaml 對齊，不另開旗標。

## 分類索引

### 賭場與通行

- **沃爾普塔籌碼（VoluptaChip）**：單向購入基準價 1 枚 = 100 Col（canon_anchor）；籌碼不可兌回 Col、不定兌回換算率；單日購籌上限 20,000 Col（provisional）。
- **VIP 海灘通行證（pass_vip_beach_day 一日證 400 枚／pass_vip_beach_season 季證 5,000 枚）**：替代路徑：海濱任務聲望、料理攤消費累積。
- **貴賓席入場權（pass_arena_vip_seat）**：《籠門的聲音》盲聽三次全對獎勵（quest-mediation-and-cage 既有）；也可單場購買（provisional 300 Col/夜場），情報商座位區，價值在視角不在數值。
- **日／夜場門票（ticket_arena_day / ticket_arena_night）**：30／80 Col（v0.1 物價錨點）；停賽期間（flag_f007_arena_strike）自動退票，不沒收。

### 鬥技場獎勵與情報

- **怪物招式圖鑑殘頁（lore_monster_moves_fragment）**：《賠率之夜》A/B 分支與舊場開啟後取得（既有獎勵登記）；集齊同種怪物 3 頁解鎖該怪物前搖提示，提示只給方向不給秒數，保留讀招技術。
- **捕捉隊情報折扣券（coupon_capture_intel）**：《賠率之夜》獎勵登記；情報價浮動（停賽漲 30%）時仍可用，折扣率 provisional 20%，一次性。
- **賽事紀念籌碼（souvenir_arena_chip）**：夜賽全勤觀賽（單日 5 場）贈品，不可兌換 Col、不可交易；純收藏與社交訊號，避免變相賭資。
- **脫色劑（tool_decolorant）**：《賠率之夜》染色偽裝鑑定道具（任務既有提及）；消耗品，provisional 120 Col，藥劑店販售，也可由料理攤檸檬鹽替代（生活路徑）。

### 香料、飼料與跨層物流

- **耐熱料理香料（spice_heat_resistant）**：下層商隊經順風之路運入（quest-ecology-caravan 既有）；耐熱料理原料，斷供時料理與逆風之路補給漲價。玩家可護送商隊取得報酬，不可囤積炒作：持有上限 provisional 20 份，超額自動以市價回收。
- **香料樣本（quest_spice_sample）**：伏筆物件，標來源樓層與日期，不綁上層劇情（既有定案）；不可販售。
- **怪物飼料（feed_monster_ration）**：飼育欄日常消耗；飼料被動手腳是《賠率之夜》反轉點（flag_f007_feed_tampered），道具本身分「標準飼料」與「摻料飼料」兩種狀態，鑑定靠獸醫組阿爐或脫色劑同類檢驗，不靠玩家肉眼。
- **封蠟帳本（quest_sealed_ledger）**：舊場取得、護送至轉移門交付（flag_f007_ledger_delivered_up）；內容不展開，不可開啟、不可販售。

### 野外掉落與素材（v0.1 生態表登記）

- 草原甲蟲 → 甲蟲甲殼（material_beetle_shell）；毒針蜂群 → 蜂針（material_stinger）；熱浪鬣犬 → 耐熱皮革（material_heat_leather）；沙灘巨蟹 → 蟹殼碎片（material_crab_shell）；藤蔓猿 → 藤蔓纖維（material_vine_fiber）。
- 素材用途：遮陽裝備、耐熱料理器具、飼育欄修繕；收購價由捕捉隊與賭場調停結果浮動（收購價 +12% 鎖定 7 天為 festival 分支既有值），yaml 只登記基準區間 provisional。
- **椰子飲料（consumable_coconut_drink）**：15 Col（v0.1 錨點），海濱帶販售，常夏熱壓的低價緩解，不取代耐熱料理。

### Boss 與 LA

- 常規掉落：火龍鱗片、耐熱皮革、甲蟲甲殼、初級結晶碎片（boss.md 既有，登記 id 不改內容）。
- **火龍的逆鱗（la_wyrm_reverse_scale）**：Last Attack Bonus，鍛造素材，防具火焰抗性略高，封頂 Act I 階梯一階（boss.md 既有）。
- **賭場限定武器（weapon_casino_tier7_unique）**：兌換 3,500 枚、庫存 1；名稱原創待定，本包不命名、不給數值。
- **頂獎展示品（display_top_prize）**：兌換 100,000 枚，只給外觀／紀錄碑稱號，不給戰力，非主線需求。

## 回收與防破產連動

- 籌碼不可兌回 Col；彩池抽成銷毀與目錄兌換銷毀是經濟回收（economy-spec sink 公式），道具層不另設回收稅。
- 輸光玩家走零工線取得的是 Col 與料理，不發籌碼，避免救濟變賭資（anti_bankruptcy 閘二的道具面落實）。
- 任務道具（帳本、香料樣本）不可交易、不可丟棄至旗標完成，防軟鎖。
