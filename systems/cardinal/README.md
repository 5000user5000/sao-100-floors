# 🧠 卡迪納爾底層系統規格（Cardinal System Architecture）

> 卡迪納爾系統（Cardinal System）是茅場晶彥打造艾恩葛朗特時用於**「自我維持 100 層世界生態與全感官真實感」**的自動化核心。本文件定義未來遊戲引擎與 AI 模擬器需要對接的底層世界規則。

---

## 1. 全感官匯流排（FullDive Sensory Bus）

每一層的 `environment.yaml` 不是寫給人看的裝飾，而是對接未來感官引擎的標準輸入介面：

- **視覺與光學（Visual & Lighting）**：人工天穹高度（350m–420m）、隨現實時間演變的色溫（Kelvin）、能見度衰減（霧、雨、雪）、上層底盤鋼鐵陰影。
- **觸覺與物理回饋（Haptics & Physics）**：重力（9.81 m/s²）、高樓層遞減的氣壓與空氣密度、地面摩擦係數（`friction`，從 0.18 黏液到 0.82 粗糙樹皮）、踩踏回彈與微震動傳導。
- **嗅覺與味覺（Olfactory & Gustatory）**：區域分層氣味強度（`0.0–1.0`）、順風／逆風擴散、料理口感與層次（影響飽食度與心境）。
- **空間聲學（Spatial Acoustics）**：開闊草原的隨風衰減、樹洞與大教堂的長殘響、濃霧中雙倍聲壓衰減（dB/10m）。

---

## 2. 動態生態與市場自動平衡

1. **怪物生態遷移**：若某一野外區的低階怪被攻略隊過度刷空，系統會自動調整刷新位置、提高菁英巡邏頻率，甚至引發鄰區天敵入侵。
2. **城鎮物價與工坊經濟**：商隊補給線暢通與否、某種礦石產量與世界狀態旗標（`world_flags`）直接影響旅館房價、藥劑與鍛造委託費。
3. **NPC 自主日常（AI Agent Readiness）**：所有重要 NPC 具備固定作息（`daily_routine`）、有限知識邊界（不知道自己沒見過的高層秘密）與對玩家聲望記憶。

---

## 3. 原著 NerveGear UI 互動規範

- **召喚方式**：右手（或慣用手）食指與中指向下一揮，伴隨清脆電子音展開半透明主選單（**完全無鍵盤、無傳統網遊底部滿屏技能欄**！）。
- **核心選單頁**：
  - 人物裝備與狀態（紙娃娃換裝、總負重、耐久度警示）
  - 道具欄與結晶快速槽（物品可實體化置於地面或交予他人）
  - 技能列表（僅顯示已裝備的技能槽與熟練度數值）
  - 組隊與公會（左上角半透明 HP 條：綠 → 黃 → 紅三段變色警示）
  - 地圖與任務日誌（僅記錄自己走過或向情報商購買的地圖區域！）
  - 訊息與好友名單（含線上／樓層位置狀態）

---

## 4. 轉成 The Seed 世界包（樓層轉換器）

[`convert_floors.py`](./convert_floors.py) 把樓層轉成 The Seed 的世界包（`world-pack.yaml` + `zones/<floor>/`），並以 Seed SDK 的 `seed audit --strict` 稽核。除了 floor-001 的示範欄位，它也讀 `npcs/*.md`（對應 Seed NPC 卡）與 `quests/*.md`（旗標只認 `world_flags_set` 與 `flag_rules` 鍵的宣告；正文只能重述已宣告的 `world_flag.<name> = true`，不能當唯一宣告來源），可用 `--only floor-001 floor-002` 一次轉多層。

floor-001 參考格式以外的檔案與欄位不再整層拒收：額外檔案原樣複製進區域、額外欄位以**巢狀樹狀**寫入 `zones/<floor>/cardinal-extras.yaml`，並在輸出列出；會落在 Seed loader 會讀取路徑的檔案（任何深度 `world-pack.yaml`、`environment.yaml`；頂層 `README.md`、`cardinal-extras.yaml`、`personas/`、`zones/` 與 `npcs/`、`quests/` 的大小寫別名；全部 casefold 比較）則整層拒收。轉換器不猜測缺失的語意：`does_not_know` 只收明確結構化欄位（不從 `boundaries` 自然語言推導）；`appears_when` 只收結構化 `requires_flags`；`world_flags_set` 接受字串清單或 `{flag: true}` mapping（值非 true 拒收）。任務正文一律先做原始文字歧義檢查（`<!--`、非第 0 欄或前綴的 fence 標記、巢狀／未閉合 fence、正文 YAML 解析失敗都拒收）；任務語意欄位只認 frontmatter：正文 YAML 的頂層 mapping 出現一般任務欄位即拒收；`flag_rules`、`world_flags_set` 與規則子欄位在任何巢狀位置（遞迴 mapping／sequence）也以行號拒收，規則子欄位訊息指向 frontmatter 的 `flag_rules.<旗標>.<欄位>`。巢狀的 `persona.name_zh`、`quest_state_machine.quest_id` 等一般欄位不影響任務語意，保留為 extras。旗標只認 `world_flags_set` 與 `flag_rules` 鍵，結構化集合全部輸出成任務 frontmatter 的 `flag_rules` 鍵；`flag_rules` 的規則子欄位只准位於 `flag_rules.<旗標>.<欄位>`，出現在 frontmatter 其他位置或正文 YAML 即依行號拒收；正文 `world_flag.<name> = true` 只能是結構化集合的子集，沒有結構化欄位卻在正文宣告旗標會拒收（舊樓層需補 `world_flags_set`）。NPC 正文（含 YAML 圍籬內）出現任何 `<` 後接非空白字元的原始 HTML／XML 標記（如 `<pre>`、`<code>`、`<!--`、`<?`）一律拒收。YAML 拒絕任何顯式標籤（`!`、`!!str` 等），plain 純量只認 YAML 1.2 核心寫法（小寫 `true`／`false`、十進位整數、十進位／指數浮點且有限、`null`／`~`／空值）；其他會被 PyYAML 預設 YAML 1.1 Resolver 讀成非字串的寫法（`yes`、`0x`、底線數字、timestamp、`<<` 等）拒收並建議加引號；看似數字但不符合核心整數／浮點寫法的 plain 純量（`08`、`09`、`007`、`1e`、`+.5`、`1__0`、`1,000`、全形數字、Unicode `Nd` 數字、`1e−3` 等）也拒收並建議加引號（`2-6` 這類 ASCII 等級範圍維持字串）；mapping 鍵必須是字串，字串必須可編碼 UTF-8。缺 Seed 必要內容時逐條列出（錯誤訊息以 `[Seed required]`／`[source contract]`／`[converter limit]` 標明來源），不代寫內容。

輸出在 `--out` 父目錄的私有 0700 交易目錄內產生，strict audit 通過後再核對暫存包仍是稽核時同一 inode／內容，才用描述符搬移舊輸出、驗證備份身分／marker／快照並安裝新包；清理備份前再核對 inode／快照，期間被換走或新增內容就保留備份並回報。`--out` 不得含 `..`；來源路徑的 symlink 祖先會被拒；建立父目錄後、替換前與搬移後都會重新驗證，驗證或提交失敗不會刪除未驗證資料；首次安裝與備份清理的 inode 查詢只把 `ENOENT` 當成已確認不存在，其他錯誤回報無法核對並保留路徑與原始錯誤。The Seed 的格式與 `seed audit --strict` 是目標，也是裁判；strict 只證明格式與宣告合法，未機讀的任務分支互斥等語意缺口見 [`CONVERSION.md`](./CONVERSION.md) 第 6 節。欄位對照與層主指南見 [`CONVERSION.md`](./CONVERSION.md)。

```bash
python systems/cardinal/convert_floors.py --out /path/to/seed-pack --seed-sdk /path/to/the-seed   # 或設定 SEED_SDK
python systems/cardinal/test_convert_floors.py   # 自動找 systems/cardinal/seed/ 的釘版 SDK；仍找不到時才跳過稽核相關測試
```

## 5. The Seed 引擎副本（`seed/`）

`systems/cardinal/seed/` 是 [The Seed](https://github.com/waterdolphinkiller/the-seed) Python SDK 的**唯讀副本**（不含測試），轉換器與它的測試直接用它跑 `seed audit --strict`，不必另外安裝。

- 來源與版本記在 [`UPSTREAM.json`](./UPSTREAM.json)（repository、commit、每個檔案的 SHA-256）。
- **不要直接改 `seed/` 底下的檔案**：要改請改 The Seed，再用 `python systems/cardinal/sync_seed.py --from <The Seed checkout> --commit <SHA>` 同步。CI 會用 `sync_seed.py --check` 確認副本與 `UPSTREAM.json` 逐檔一致。

