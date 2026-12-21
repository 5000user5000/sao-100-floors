---
ai_assisted: true
ai_role: "Codex 整理 ACL 製作規格草案與交件方法"
human_reviewed: false
---

# ACL 生物製作指南

**草案，供 [RFC #286](https://github.com/waterdolphinkiller/sao-100-floors/issues/286) 討論。** 現行要求以[專案投稿指南](../../../CONTRIBUTING.md)、[美術指引](../../../ART_DIRECTION_BIBLE.md)、[物種規格](../README.md)與校驗器為準。本組文件中的建議及 L 分級尚未成為全塔強制規則。

從[本機查詢與交件](../SCAN.md)找現有素材、引用位置與交件草稿。

## 從手上的成果開始

先在[生物素材庫](https://waterdolphinkiller.github.io/sao-100-floors/creature-library/)搜尋名稱、別名、模型 ID 與樓層。公開站可能落後開發分支，亦請核對本機[盤點](../../../docs/creature-library/AUDIT.md)、[模型清單](../../../docs/creature-library/catalog/models.json)和未合併的修訂。挑到可重用的作品，先核對作者、來源與可用範圍。

| 手上有什麼 | 第一個動作 | 先交什麼 |
| --- | --- | --- |
| 只有物種構想 | 查[階層設定](../../../lore/STRATA_BIBLE.md)與樓層原稿 | 設計稿和缺件，未知 HP 留白 |
| 現有樓層中的生物 | 走[遷移流程](MIGRATION_GUIDE.md) | 原檔、版本與可辨識的造型入口 |
| 新 GLB 或程式造型 | 依[模型規格](MODEL_STANDARD.md)處理比例與來源 | 主檔與遠距版的關係，或造型函式 |
| 已能活動 | 核對[骨架](RIG_STANDARD.md)與[動畫](ANIMATION_STANDARD.md) | 關節或部件、動作與位移對照 |
| 已能感知或互動 | 按[行為指南](BEHAVIOR_STANDARD.md)列出外部依賴 | 觸發、解除及回復測試 |
| 準備交付 | 使用[投稿指南](SUBMISSION_GUIDE.md) | 可追溯的版本、證據與未測項目 |

## 等級與證據

| 級別 | 能證明的成果 | 不能由此推論 |
| --- | --- | --- |
| L0 設計 | 有可追溯的物種設計 | 已認領或有模型 |
| L1 造型 | 有專屬網格或程式造型 | 已綁骨或能活動 |
| L2 動作 | 有內嵌片段或可定位的程式動作 | 已具備戰鬥或互動 |
| L3 行為 | 有感知、互動或決策邏輯 | 已在指定樓層實機通過 |
| L4 樓層可用 | 指定版本、場景、功能及審閱證據完整 | 其他樓層可直接沿用 |
| L5 跨層可用 | 跨層重現、相容性、授權、署名及人工驗收完整 | 任意版本與任意樓層均適用 |

各能力分開記錄。共用替身可保留 AI 成果並將等級留空。純設計稿留在圖鑑，L0 不自動建立模型紀錄。L4、L5 須另附驗收紀錄，作者與 AI 都不直接改生成結果。完整可用只列已核准版本。

## 給 AI 協作者

1. 讀[系統索引 S10](../../integration/README.md)、[架構](../../../ARCHITECTURE.md)與[AI 協作規範](../../../AI_COLLABORATION.md)。列出查到的同名、同源和低模候選，指出可沿用的 ID。
2. 寫入前說明將修改的來源檔案、影響的樓層及保留的版本。沿用現有引擎。未獲授權不改其他層遊戲、不代替作者公開投稿。
3. 逐項回報檔案證據、實測環境、結果與未驗證欄位。保留 AI 聲明，不代填人工簽核。若僅做索引，就到此為止，勿為補齊等級自製模型或猜測數值。

## 先練習，再投稿

[三個實例與重現步驟](SUBMISSION_GUIDE.md#三種隔離演練)分別用蘆影狼、灰燼獵犬和拾閘族測登記。作者可沿用同一張[交件單](templates/HANDOFF.md)，只填已核對的內容。先看[成本分布](MODEL_STANDARD.md#估算第一版預算)和[最小動作組](ANIMATION_STANDARD.md#依類型選最小動作組)，完成後遇到失敗再查[排錯表](MIGRATION_GUIDE.md#常見錯誤)。
