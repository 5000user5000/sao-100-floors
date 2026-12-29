# 🔁 樓層轉換指南：把你的樓層變成 The Seed 世界包（Floor → Seed World Pack）

> **每一層自己轉換自己。** [`convert_floors.py`](./convert_floors.py) 讀 `floors/floor-NNN/` 的 README、environment、`npcs/*.md`、`quests/*.md` 與其他樓層檔案，轉成 The Seed 世界包（`world-pack.yaml` + `zones/floor-NNN/`）。它不是只認 floor-001 的示範了；但也不是通用猜測器——只做機械對應，缺 Seed 需要的內容就拒收並列出。
>
> **目標與裁判只有一個：The Seed 的格式與 `seed audit --strict`。** 轉出來的世界包通過嚴格稽核，才算是格式與宣告合法；strict 通過不等於沒有機讀的行為規則都已被引擎強制（見第 6 節「已知語意缺口」）。

---

## 1. 原則：先驗證，不猜

The Seed 的第一條規則是「先驗證，再執行」：區域裡只要有一處不符合格式，整個區域就拒絕執行，不做部分接受，也不猜測非標準寫法的意思。轉換器照同一條規則做事：

- **機械式對應可以做**：改名、換單位、改形狀（例如機率換成重複次數），以及 Seed 格式本身定義的預設值（例如預設的一日四時段）。
- **編造內容不可以做**：樓層缺少 Seed 需要的東西時，轉換器不代寫，只會拒收並列出缺什麼、該補在哪個檔案。
- **NPC 的知識盲區**：`does_not_know` **只接受作者明確的結構化欄位**：`persona.knowledge_scope.does_not_know`、`persona.does_not_know`（及同義的結構化鍵 `knowledge_boundaries`／`knowledge_boundary`／`unknown_scope`）。這些都沒寫、但有分級知識時，用其中的 `unaware` 清單。讀四個位置：`persona.knowledge_boundary`，以及任一 yaml 區塊（包括 `persona` 那一塊）頂層的 `knowledge_boundary`、`knowledge_tiers`、`deepening.knowledge_boundary`。寫了就要是非空的文字清單，即使已有 `does_not_know` 也檢查。分級知識整份（包括 `unaware`）留在 extras。**不從 `boundaries` 或自然語言推導**：自然語言無法在機器層面證實整句是 NPC 自己的無知陳述（可能是命令、條件、引述、他人狀態或反諷），所以 `boundaries` 只原樣留在 `boundaries`。沒有結構化欄位就拒收，訊息是「NPC 沒有結構化 knowledge_scope.does_not_know；請層主在新格式的 NPC 卡加上這個欄位」，由層主補資料，不由轉換器或模型代寫。新格式示範：

  ```yaml
  persona:
    speech_style: "照樓層作者原文"
    knowledge_scope:
      knows:
        - "這一區公開的街道與傳聞"
      does_not_know:
        - "迷宮深處與其他樓層的內部情報"
    daily_routine:
      morning: "在攤位整理貨物"
      afternoon: "接待冒險者"
      evening: "收攤回家"
  ```

- **NPC 的出場條件**：只接受結構化的 `appears_when: {requires_flags: [...]}`。有效位置是 NPC frontmatter 頂層、persona 所在 YAML 區塊的頂層、`persona.appears_when`，或另一獨立 YAML 區塊的頂層；其他嵌套位置（例如 `notes.appears_when`）一律拒收。多個有效位置同時出現時內容必須完全相同，衝突就拒收。字串條件或「只在…（flag_x）…」的自然語言留在 `boundaries`，不會被推成引擎門檻；不合法的顯式 `appears_when` 會被拒收，不會被靜默省略。
- **任務的世界旗標（只認結構化宣告）**：`world_flags_set` 接受**字串清單**或 `{flag: true}` mapping；mapping 的值必須是布林 `true`，`false` 或非布林一律拒收，不會把 false 轉成 true；清單逐項驗證旗標名稱。`flag_rules` 的鍵也算已宣告旗標，原樣（含 `excludes_flags` 等）輸出。旗標宣告**只來自** `world_flags_set` 與 `flag_rules` 鍵；這兩者都不存在時，若正文用 Seed `FLAG_SET_RE` 掃到任何 `world_flag.<name> = true`，整檔以該行號拒收並要求作者加 `world_flags_set`，不接受「只在正文宣告旗標」。有結構化欄位（即使是空的 `[]`／`{}`）時，正文掃到的每個旗標都必須在結構化集合內，否則以該行號拒收；正文指派可以是結構化集合的子集或完全相同。結構化集合會全部寫成輸出任務 frontmatter 的 `flag_rules` 鍵（缺少的鍵用空規則 `{}`，既有規則保留並合併，非法規則拒收），正文不改寫。所有任務正文都先做原始文字歧義檢查：出現 `<!--`、任何非第 0 欄或有前綴的 fence 標記、巢狀／未閉合 fence、或正文任何 YAML 區塊解析失敗，即拒收整檔並指出 `檔案:行號`（即使結構化集合與正文掃描集合相同）。任務語意欄位只認 frontmatter；正文每個 YAML 區塊都遞迴走訪所有 mapping／sequence（在既有深度與節點數限制內）。旗標語意鍵——`flag_rules`、`world_flags_set` 與規則子欄位（`requires_flags`、`excludes_flags`、`phases`、`npc_present`、`trigger`）——在任何位置（含頂層與巢狀）出現都以該鍵的行號拒收；其中規則子欄位的訊息要求移到 frontmatter 的 `flag_rules.<flag-name>.<欄位>`，`flag_rules`／`world_flags_set` 要求移到 frontmatter。其他一般任務欄位（`quest_id`、`title`／`title_zh`、`name`／`name_zh`、`type`／`quest_type`、`zone_id`、`recommended_level`、`repeatable`、`prerequisites` 等）只在正文 YAML 頂層 mapping 出現時拒收並要求移到 frontmatter（`quest_id` 和 frontmatter 完全相同時例外），巢狀的一般欄位（例如 `persona.name_zh`、`quest_state_machine.quest_id`）不影響 Seed 任務語意，照舊保留為 extras。frontmatter 內任何不是 `flag_rules.<旗標>.<欄位>` 的位置（含頂層、其他巢狀 mapping／sequence）出現這五個規則子欄位名時，也以該鍵行號拒收並要求改寫到 `flag_rules.<flag-name>.<欄位>`，不會靜默收進 extras 讓條件消失；不含這些鍵的正文 YAML 照舊保留。
- **參考格式以外的內容保留並列出**：樓層裡有 floor-001 沒有的檔案（`map.yaml`、`items/`、`rumors/`、`design-spec.yaml` ……）或欄位（`mist_system`、`sub_zones` ……），轉換器不整層拒收：檔案原樣複製到區域目錄、欄位收進 `zones/<floor>/cardinal-extras.yaml`（**巢狀樹狀結構**，不用 dotted path，頂層鍵含點號也不會碰撞），輸出時逐條列出。
- **Seed 保留路徑不可覆蓋**：原樣複製的檔案若會落在 Seed loader 會解讀的路徑——任何深度的 `world-pack.yaml`、`environment.yaml`，頂層的 `README.md`、`cardinal-extras.yaml`、`personas/`、`zones/` 目錄，以及 `npcs/`、`quests/` 的大小寫別名（皆大小寫不敏感）——該樓層拒收並列明，不改名、不封存。輸出撞名與檔案／目錄相撞檢查也以 `casefold()` 正規鍵比較。
- **frontmatter 與 Seed 同一分界**：讀入文字先做與 Seed loader 相同的換行正規化（`\r\n`、單獨 `\r` → `\n`），再以同一 `FRONT_RE` 語意切 frontmatter（只認正規化後的 `\n`，`---` 行可帶空白）。U+2028／U+0085 等字元不會被當成切點；`split_yaml_blocks()` 也只切 `\n`。因此註解不會被移到正文變成旗標宣告，`flag_rules` 等前置條件也不會遺失。
- **人格分成好幾段**：一張卡有兩個以上的 `persona` 區塊時，後面的補上前面沒有的欄位；同一欄寫了不同的值就拒收，並說是哪一欄。
- **`npcs/` 裡的說明文件**：要有非空的 frontmatter（沒有或是空的就拒收）。frontmatter 和每個 yaml 區塊的頂層都沒有人物卡的鍵（代號、名字、`role`、`aliases`、`height_m`、`appears_when`、`persona`、`daily_routine`、`does_not_know` 及其同義鍵、`values`、`boundaries`、分級知識等，見 `CARD_TOP_KEYS`），frontmatter 和區塊的深處也都沒有 `persona`、`speech_style`、`knowledge_scope`、`appears_when` 的檔（例如共用時間表），不是人物卡。文件的標題請用 `title`：frontmatter 或區塊的頂層寫 `name` 會被當成人物卡而拒收，訊息會提示改用 `title`。說明文件的正文也照下一條的規則讀：不能有 `<` 緊接文字（`距離<5m` 請寫成 `距離 < 5 m`）、不是 yaml 的圍籬、沒加引號的 `08:00`；讀不出來的照人物卡處理，會說出原因。內容收進 `cardinal-extras.yaml` 並列出，不複製到 `npcs/`（Seed 會把那裡的每個 `.md` 當成卡）。
- **NPC 的 fence 與 YAML 保衛**：轉換器不解析 Markdown 語境，只看原始文字。NPC 正文（含 YAML 圍籬內）若出現任何 `<` 後接非空白字元的原始 HTML／XML 標記（例如 `<pre>`、`<code>`、`<details>`、`<!--`、`<?`、`</x>`），或任何不在行首第 0 欄的 fence 標記（縮排或 `>`／`-`／`*`／數字清單前綴等）、非 yaml 的 fence、巢狀 fence 或未閉合 fence，整檔拒收並指出 `檔案:行號`。只有行首第 0 欄、彼此不巢狀的 yaml 區塊（三個反引號或三個 `~`，開頭與結尾用同一種）（fence 行尾可有空白）才當人格或登場條件的來源。任一 YAML 區塊（frontmatter 或圍籬區塊）解析失敗時也直接拒收整檔（不再降級成 extras 的 `parse_error`）；留在 extras 的其他有效 YAML 區塊原文連同區塊序號保存。YAML 只接受標準 JSON 相容型別與 YAML 1.2 核心純量寫法：**任何顯式標籤**（`!`、`!!str`、`!!bool`、`!!int`、`!foo` 等）一律拒收；未加引號的 plain 純量只有在符合核心寫法時才讀成型別（小寫 `true`／`false`；`null`／`~`／空值；十進位整數可帶正負號；十進位與指數浮點且必須有限），其餘若 PyYAML 預設 Resolver 的任一 YAML 1.1 隱式規則會解析成非字串（`yes`／`on`、`0x`／舊八進位／六十進位、底線數字、`.inf`／`.nan`、timestamp、`<<` 等）就拒收並建議加引號；看似數字（以數字起首——含全形數字與任意 Unicode `Nd` 數字——、帶符號、或含 `,`／Unicode 減號 `−` 的數字樣式，以及只由數字類與 `_`、`.`、`e`／`E`、`+`／`-`、`:`、`x`／`o`／`b` 等符號組成的樣式）但完整字串不符合核心整數／浮點寫法的 plain 純量（例如 `08`、`09`、`007`、`1e`、`+.5`、`1__0`、`1,000`、`１２３`、`1e−3`）也拒收並建議加引號（`2-6` 這類 ASCII 樓層等級範圍維持字串）；加引號後即為字串。其他 plain 純量才是字串。單引號／雙引號與 block scalar 一律是字串。mapping 鍵必須是字串（整數鍵等拒收），所有字串必須可編碼為 UTF-8（孤立 surrogate 拒收）；錯誤以節點位置回報行號。顯式 scalar 標籤只能包純量；拿來包 mapping／sequence 會當解析錯誤拒收。所有允許的 YAML 節點在走訪前先檢查循環／共享 alias、深度與節點數上限。NPC 的 Markdown 正文（標題、背景、人物關係等未轉換敘事）原文保存在 `extra_fields.<npc>.markdown_body` 並列出，不再靜默遺失；獨立 YAML 區塊頂層的 `appears_when` 會依上一條規則轉成登場條件，不是只收進 extras。
- **先驗後寫與受控交易目錄**：每次輸出在 `--out` 父目錄建立一個本次交易專屬、mode `0700` 的私有交易目錄（隨機名），暫存世界包與搬出的舊輸出都放在其中，整個期間持有其描述符。`seed audit --strict` 通過（或 `--no-audit` 完整寫入成功）後，會用描述符核對即將提交的暫存包 dev/inode 與內容快照仍是稽核時那一份；不符即拒絕提交。替換時先驗證 `--out` 身分／內容快照，再用同一父目錄描述符把舊輸出搬進交易目錄的備份位置，**對已搬走的備份物件 fstat 核對身分、marker 與快照**；通過才安裝暫存包。只有確認備份仍屬於本次交易才透過描述符清除；清理前會再核對一次 inode 與快照，備份被換走或新增內容就保留原樣並回報（不遞迴刪除路徑）。任何樓層被拒收、稽核失敗或寫入失敗時只清私有交易目錄內仍確認屬於本次交易的物件，不清陌生物件；舊輸出保持不變或安全復原，rollback 失敗時報告會寫明舊包所在備份位置。復原或中斷回報以 inode 同時核對正式路徑與備份位置，並區分「已確認不存在」（`ENOENT`）與「無法核對」（其他 `OSError`）；查詢失敗時保留備份路徑與原始錯誤，不會誤報兩者都已遺失。首次安裝中斷與備份清理末次查詢同樣只把 `ENOENT` 當成已確認不存在：其他查詢錯誤會回報無法核對並保留路徑與原始錯誤，不會說成輸出未建立或備份已清除。

### 錯誤訊息的三種來源

輸出的每一條拒收原因都有前綴，標明是誰的限制：

- `[Seed required]`：The Seed 的嚴格格式要求（例如 `atmosphere.temperature_c`、`hearing.layers`、NPC 的 `does_not_know`、任務至少一個世界旗標）。
- `[source contract]`：SAO 樓層來源契約或顯式欄位衝突（例如多個人格區塊同一欄寫了不同的值、floor-001 參考格式要求的 README 存在／開場／地點清單、`zone_id` 與 environment 不一致、欄位型別錯誤）。
- `[converter limit]`：轉換器自身的安全限制或未支援的來源形狀（例如 Seed 保留路徑、符號連結／非常規檔案、作息鍵不屬於本區時段、天氣機率換算必須是加總為 1 的百分位）。

拒收的樓層一個檔案都不會寫出；只要有一個要求的樓層被拒收，整次輸出都不更動（不會留下部分世界包），結束碼是 1。

## 2. 用法

需要 Python 3.11+ 與 PyYAML；稽核需要 The Seed SDK（the-seed 倉庫裡的 `sdk/python/`）。

```bash
# 轉換 floor-001 與 floor-002，寫到一個新的（或空的）目錄，並以 Seed SDK 做嚴格稽核
python systems/cardinal/convert_floors.py --only floor-001 floor-002 --out /path/to/seed-pack --seed-sdk /path/to/the-seed

# 試試看某層的差異（不合格就逐條列出、什麼都不寫）
python systems/cardinal/convert_floors.py --only floor-007 --out /path/to/seed-pack --seed-sdk /path/to/the-seed

# 用 Seed 自己的工具看第一回合會送出的請求（不需要模型）
cd /path/to/seed-pack && seed preview zones/floor-002
```

- **找 SDK 的順序**：`--seed-sdk PATH` → 環境變數 `SEED_SDK` → `systems/cardinal/` 底下任何一個含有 `sdk/python/theseed-pack/src` 的子目錄（包含釘版副本 `systems/cardinal/seed/`）。都找不到時結束碼 2；只想看轉出來的檔案可以加 `--no-audit`（但沒有稽核就沒有裁判）。
- **平台與來源開檔**：明訂可信來源根（`--floors`，預設 repo 的 `floors/`）；先拒絕來源路徑上的任何符號連結祖先，再從此根描述符逐層開啟樓層／`npcs/`／`quests/`／extras 與 manifest（`O_NOFOLLOW`、`O_NONBLOCK`、`O_NOCTTY` 並先 fstat 確認一般檔案，FIFO／裝置不會阻塞）。不支援 dir_fd 的平台（例如部分 Windows 環境）會退回路徑檢查＋末端 `O_NOFOLLOW`／非阻塞與一般檔案檢查；若連 `O_NOFOLLOW` 也沒有，fallback 會在開檔前後各做一次 `lstat`，葉端是符號連結或開檔期間被替換就明確拒收（manifest 與所有經 fallback 開啟的來源檔都一樣）。fallback 另對來源路徑每個元件檢查 Windows `st_file_attributes` 的 `FILE_ATTRIBUTE_REPARSE_POINT`，目錄 junction 也明確拒收（只有在平台提供 `st_file_attributes` 時檢查）。上層目錄被同時替換的競態保護仍較弱；這是已知的平台降級限制。
- **結束碼**：`0` 所有要求的樓層都轉成功、且嚴格稽核通過（或在 `--no-audit` 下完整寫入）；`1` 有樓層被拒收，或稽核失敗；`2` 用法錯誤（參數、找不到 SDK、`--out` 不安全、寫入錯誤）。
- **輸出安全**：`--out` 必須不存在或是空目錄；非空目錄只有在加了 `--force`、而且目錄裡有轉換器留下的 `.cardinal-converter` 標記檔時才會被替換。`--out` 不得含 `..` 路徑元件；`--out` 本身或裡面有任何符號連結就拒絕；`--out` 不能和 `floors/` 重疊。建立父目錄後、稽核後與正式替換前都會比對同一個目標身分與內容快照；搬移舊輸出後再驗證備份物件的身分／marker／快照，驗證不符就復原並中止，不會把後來出現的未標記目錄刪掉。替換在稽核通過後才發生；提交失敗時舊輸出保持原樣或依上述規則安全復原／回報備份位置（rollback 失敗時舊包可能只在備份位置，報告會寫明）。轉換器只讀 `floors/` 與 `world-pack.yaml`，從不修改它們。用白話說：`--out` 是「轉換器要建立的新資料夾」；如果那裡已經有別人的檔案，轉換器不會刪它，除非你明確加 `--force` 且那是一個先前由轉換器產生、帶 `.cardinal-converter` 標記的輸出。
- **確定性**：同樣的輸入，輸出逐位元組相同（沒有時間戳記、鍵的順序固定；暫存目錄名不進輸出）。

## 3. 對照表：資料去了哪裡

輸出的世界包長這樣（`zones/` 底下的目錄名稱就是樓層目錄名稱）：

```text
<out>/world-pack.yaml
<out>/zones/floor-NNN/README.md            ← floors/floor-NNN/README.md（Seed frontmatter + 原文內文）
<out>/zones/floor-NNN/environment.yaml     ← floors/floor-NNN/environment.yaml（Seed sensory bus）
<out>/zones/floor-NNN/npcs/*.md            ← floors/floor-NNN/npcs/*.md（Seed NPC 卡）
<out>/zones/floor-NNN/quests/*.md          ← floors/floor-NNN/quests/*.md（Seed 任務）
<out>/zones/floor-NNN/boss.md、audio.md    ← 原樣複製（Seed 目前不讀）
<out>/zones/floor-NNN/<其他檔案>            ← 原樣複製（Seed 不讀；見下方保留路徑）
<out>/zones/floor-NNN-<area>/…             ← floors/floor-NNN/areas/<area>/，同樣的規則，自成一區
<out>/zones/floor-NNN/cardinal-extras.yaml ← 額外欄位與未轉 yaml 區塊的巢狀保存 + 保留檔案清單
<out>/.cardinal-converter                  ← 標記檔，讓 --force 認得這是轉換器的輸出
```

### 3.0 一層有好幾區（`read_floors`）

樓層大到一區寫不下時，在樓層底下加 `areas/<區名>/`，裡面和樓層目錄一樣放 README、environment、`npcs/`、`quests/`。每一個轉成自己的區域 `floor-NNN-<區名>`，`environment.yaml` 的 `zone_id` 要寫成同一個名字。區名以小寫英文字母開頭，後面用小寫英數和單一連字號；加上 `floor-NNN-` 最長 64 字，所以區名最長 54 字。

- 區名前面可以加編號（`w01-gate`；`01-gate` 不行），讓檔案、稽核報告和世界包裡的順序好找：這些都照目錄路徑的字母排。**這不是遊玩順序**，目前的 Seed 一次只開一區，也沒有寫「下一區」的地方。編號要一樣長，否則 `w10` 會排在 `w2` 前面（轉換器會提醒）。
- 同一區裡兩個地點同名（照 Seed 的讀法，括號裡的別名不算）時，Seed 只查得到第一個，轉換器會列出是哪幾行。這類提醒列在輸出的 `notes` 底下，不寫進任何檔案。
- 分區底下不能再有 `areas/`；一次轉換裡任何兩區（包括樓層自己）不能用同一個 `zone_id`，也不能有兩區都沒寫：存檔靠它分辨是哪一區。都會拒收。
- 區域代號會寫進玩家的存檔，上線之後不要改名。
- 任何一區被拒收，整層都不輸出。

### 3.1 `world-pack.yaml`（`make_world_pack`）

| Seed 欄位 | 來源 | 說明 |
| :--- | :--- | :--- |
| `schema`、`world_id`、`display_name`、`version`、`license_content`、`license_code`、`non_commercial` | 倉庫根目錄 `world-pack.yaml` 同名欄位 | 原樣 |
| `topology.*`、`ruleset.*`、`nexus_compatibility.*` | 同上 | 原樣；`ruleset.magic_system: none` 讓 Seed 每回合檢查魔法描寫 |
| — | `engine_repo` | Seed 的 manifest 沒有這個欄位，不轉（留在 sao 的檔案裡） |

`world-pack.yaml` 若出現其他 Seed 沒有、也不在丟棄清單裡的鍵，轉換器整個拒絕、什麼都不寫。

### 3.2 區域 `README.md`（`make_zone_readme`）

| Seed 欄位 | 來源（`README.md` frontmatter，除非另註） | 說明 |
| :--- | :--- | :--- |
| `zone_id` | `environment.yaml` 的 `zone_id`（若 README 也寫了必須相同） | 衝突時拒收，不改寫 |
| `name` | `name_zh` | 區域名稱 |
| `en_name` | `name_en` | |
| `recommended_level` | `recommended_level`（`"1-10"`） | 改成 `[1, 10]` |
| `status` | `status` | |
| `maintainers` | `floor_keeper` | 改成只有一項的清單 |
| 內文 | frontmatter 之後的全文 | **原樣**，前面加一行「由轉換器產生」的 HTML 註解 |

Seed 從內文讀兩樣東西，floor-001 參考格式（`[source contract]`）要求兩者都要有：

- **開場**：第一個以 `>` 開頭的行，第一回合會放在【開場（區域作者撰寫）】。
- **地點**：標題含「空間／地圖／拓撲／Map／Layout」的 `## ` 段落裡，每個以 `**粗體**` 開頭的項目是一個地點。

沒有轉的 frontmatter：`floor`、`canon_anchor`、`biome`、`ai_assisted`、`ai_role`、`human_curator` 等（Seed 的區域 README 不接受；其他樓層自訂欄位進 `cardinal-extras.yaml`）。

### 3.3 `environment.yaml`（`make_environment`）

| Seed 欄位 | 來源 | 規則 |
| :--- | :--- | :--- |
| `schema` | — | 固定 `the-seed/sensory-bus/v1` |
| `zone_id`、`zone_name` | 同名欄位 | 原樣 |
| `diameter_km` | `README.md` 的 `diameter_km` | 原樣 |
| `gravity_g` | `physics.gravity_m_s2` | 除以標準重力 9.80665，取三位小數 |
| `atmosphere.temperature_c`（Seed 必填） | `climate.base_temp_c.day` | `[Seed required]` |
| `atmosphere.humidity_pct` | `climate.humidity_percent` | 原樣 |
| `atmosphere.barometric_hpa` | `physics.atmospheric_pressure_kpa` | kPa × 10 |
| `atmosphere.wind_speed_ms` | `climate.wind.speed_m_s_range` | 範圍的中點 |
| `atmosphere.wind_direction` | `climate.wind.dominant_direction` | 原樣 |
| `atmosphere.weather_cycle` | `climate.weather_cycle[].state` 與 `probability` | 機率換成重複次數 |
| `hearing.layers`（Seed 必填） | `soundscape_layers.ambient_bed` + `midground_events` | 依序合成清單 |
| `hearing.acoustic_profile` | `soundscape_layers.spatial_acoustics` | 原樣 |
| `touch.ground_materials`（Seed 必填） | `tactile_surfaces[]` | 每項寫成「`material`（摩擦係數 `friction`）：`temperature_feel`；`footstep_feedback`」 |
| `touch.air_feel` | `climate.wind.gust_character` | 原樣 |
| `smell.primary_notes`（Seed 必填） | `olfactory_scents[]` | 每項寫成「`source`：`note`」 |
| `cycles` | `climate.base_temp_c.day`／`night` | 見下方「一天」 |

**天氣**：Seed 每 30 分鐘從 `weather_cycle` 清單抽一個（以世界種子決定），所以機率換成重複次數（0.72／0.20／0.08 → 18／5／2）。因此機率必須是有限、大於 0 且不超過 1、加總為 1 的百分位數（0.01 的倍數），每個 `state` 只出現一次；超出範圍的數值直接拒收，不進入換算。

**一天**：轉換器把 Seed 的預設一日（`morning`／`afternoon`／`evening`／`night`）明確寫成 `cycles`，換上樓層自己的日夜溫；時段 id 不變。

**null 處理**：`physics: null`、`climate.wind: null` 這類選填 mapping 區塊在驗證前正規化為「缺省」，驗證與生成共用同一份正規化資料；必填欄位（例如 `climate` 本身為 null）則拒收，不會寫檔後才崩潰。

### 3.4 其他 extra 檔案與欄位

- **支援轉換的檔案**：`README.md`、`environment.yaml`、`npcs/*.md`、`quests/*.md`；`boss.md`、`audio.md` 原樣複製；`images/` 不複製。`npcs/`、`quests/` 內的 `.md` 檔名必須符合 Seed 的 `Path(name).suffix == ".md"` 規則（有可見 stem、不以 `.` 開頭、不是 `.`／`..`）；`.md`、`..md`、`a.MD` 等會被拒收並列明，不當成 extras 默默複製。
- **其他檔案**：原樣複製進區域目錄，名稱不變，列在 `cardinal-extras.yaml` 的 `preserved_files` 與 CLI 輸出。**Seed 保留路徑例外**（拒收，大小寫不敏感）：任何深度的 `world-pack.yaml`、`environment.yaml`，頂層的 `README.md`、`cardinal-extras.yaml`、`personas/`、`zones/` 目錄，以及 `npcs/`、`quests/` 的大小寫別名（子目錄中的一般 README 類文件不在此限）。
- **其他欄位**：放入 `cardinal-extras.yaml` 的 `extra_fields.<來源檔>`，保留原始巢狀樹狀結構（不是 dotted path）；含點號的頂層鍵與巢狀鍵不會碰撞；含循環 YAML alias 的 extras 以 `id` 偵測循環並拒收，不會遞迴爆掉。YAML mapping 鍵必須是字串（整數等非字串鍵在解析邊界拒收），所有字串必須可編碼為 UTF-8。含 U+0085（NEL）的鍵與字串值輸出時強制使用雙引號跳脫，重新載入仍是原字元，不會被折成空格而與其他鍵碰撞。轉換器衍生的未映射資料另放在 `unmapped` 獨立區段（例如未映射的 `persona.daily_routine` 項目以 `{key, value}` 清單保存，不覆蓋作者鍵）。
- **其他 YAML 區塊**：NPC 的 persona 以外、解析成功的 YAML 區塊原文保存在 `extra_fields.<npc>.yaml_blocks`（含 1 起始的 `block` 序號），並在 CLI 列出。任一 YAML 區塊解析失敗會拒收整檔；fence 行尾可有空白，例如 `` ```yaml  ``。
- 以上 extra 欄位與檔案都不會被 Seed runtime 讀取（保留路徑已被拒收把關），只是保留與供人查閱。

### 3.5 `npcs/*.md`（`convert_npc`）

| Seed 欄位 | 來源 | 規則 |
| :--- | :--- | :--- |
| `npc_id` | `character_id` 或 `npc_id` | 兩者同時存在且不同 → 拒收；缺或非法名稱 → `[Seed required]` |
| `name` | `name_zh` 或 `name` | `[Seed required]` |
| `role`、`is_ai_npc`、`height_m` | 同名欄位 | 型別錯誤為 `[source contract]` |
| `aliases` | 來源 `aliases` + `name_en` | 保留其他稱呼 |
| `appears_when` | 僅結構化 `appears_when.requires_flags`；有效位置為 frontmatter 頂層、persona 區塊頂層、`persona.appears_when` 或獨立 YAML 區塊頂層 | 不合法位置／形狀或衝突 → 拒收（`[source contract]`）；自然語言條件只留在 `boundaries` |
| `persona.speech_style` | `persona.speech_style` | `[Seed required]` |
| `persona.knowledge_scope.knows` | `knowledge_scope`（清單或 mapping 的 `knows`） | `[Seed required]` |
| `persona.knowledge_scope.does_not_know` | 結構化 `knowledge_scope.does_not_know`／`does_not_know`（及同義結構鍵）；都沒寫時用分級知識的 `unaware`（四個位置，見第 1 節） | `boundaries` 不推導；沒有就拒收並列出補資料訊息 |
| `persona.values` | `values` | 只接受文字清單或單一文字；mapping／其他形狀拒收，不攤平丟鍵 |
| `persona.daily_routine` | `daily_routine` | 鍵必須是本區時段（預設四時段）；不符合的鍵收進 extras，至少一項有效 |
| `persona.boundaries` | `boundaries` | 必須是文字清單；mapping／結構形狀無法無損轉換時拒收，不靜默攤平 |

### 3.6 `quests/*.md`（`convert_quest`）

| Seed 欄位 | 來源 | 規則 |
| :--- | :--- | :--- |
| `quest_id`、`title` | `quest_id`、`title_zh`／`title` | 原樣對應 |
| `type` | 明確對照表 | `主線`／`主線任務`／`主線戰役` → `main_story`；`支線`／`支線任務`／`公會衝突`／`日常任務` → `side_story`；`隱藏事件` → `hidden_chain`；其餘原值不猜，不設 `type` 並記入 extras |
| `zone_id` | 來源同名欄位，未填時用 environment 的 `zone_id` | 來源有寫但與 environment 不一致 → 拒收 |
| `prerequisites`、`recommended_level`、`repeatable` | 同名欄位 | 型別驗證；`recommended_level` 接受 1–999 的 ASCII 整數（不加引號的領先零整數如 `0123` 會解析失敗拒收）；`"17-21"` 這種範圍（兩端都是 1–999、沒有領先零、前端不大於後端）留在 extras，不挑一個等級 |
| 世界旗標宣告 | 只來自 `world_flags_set` 字串清單或 `{flag: true}` mapping 與 `flag_rules` 鍵（全部輸出成 `flag_rules` 鍵）；正文 `world_flag.<name> = true` 只能是結構化集合的子集 | 至少一個；mapping 值非 true／非字串項目拒收；沒有結構化欄位卻在正文宣告、或正文宣告超出結構化集合，以正文行號拒收 |
| `flag_rules` | 來源 `flag_rules` | 原樣輸出（含 `excludes_flags`），並驗證基本形狀 |

轉換器不改寫任務正文：結構化宣告（`world_flags_set` 的旗標與既有 `flag_rules` 鍵）會全部寫成輸出 frontmatter 的 `flag_rules` 鍵（空規則 `{}`，既有規則保留並合併）；正文的 `world_flag.<name> = true` 只能是結構化集合的子集，沒有結構化欄位卻在正文宣告旗標會以正文行號拒收。舊樓層若只在正文寫旗標，需由層主補 `world_flags_set`。任務的生成註解使用固定文字，不插入來源檔名（原檔路徑保存在 `cardinal-extras.yaml` 的 `source_paths`），避免檔名被 Seed 的正文旗標掃描當成額外宣告。`height_m`、`repeatable` 等顯式欄位若型別錯誤會明確拒收，不會靜默省略。

## 4. 給層主：讓你的樓層轉得過去

先跑一次：

```bash
python systems/cardinal/convert_floors.py --only floor-0XX --out /tmp/seed-0XX --seed-sdk /path/to/the-seed
```

被拒收時，輸出的每一行就是一條差異（前面有 `[Seed required]`／`[source contract]`／`[converter limit]` 標明來源）。照差異清單補齊來源內容，直到轉換器接受、稽核通過。

**Seed 需要、但轉換器絕不會替你寫的東西**（缺了就是你要補的內容）：

| 你想要的 | Seed 需要你寫的 | 對應的 sao 位置（建議） |
| :--- | :--- | :--- |
| 會說話的 NPC | `npcs/*.md`：`npc_id`、`name`、`persona.speech_style`、`persona.knowledge_scope.knows`／`does_not_know`（都不可為空；does_not_know 只放真的知識盲區）、`persona.daily_routine`（鍵是本區時段 id） | 樓層的 `npcs/` |
| NPC 的出場條件 | 明確結構化 `appears_when.requires_flags`（只能用本區任務宣告過的旗標） | 同上 |
| 任務與世界旗標 | `quests/*.md`：每個任務至少宣告一個旗標；只從 `world_flags_set`／`flag_rules` 鍵宣告並輸出成 `flag_rules` 鍵；正文指派只能是結構化集合的子集，沒有結構化欄位時正文不得宣告旗標 | 樓層的 `quests/` |
| 旗標的成立條件與互斥 | `flag_rules`：`requires_flags`、`excludes_flags`、`phases`、`npc_present`、`trigger`；子欄位只能位於 `flag_rules.<旗標>.<欄位>` | 同上；其他位置（含正文遞迴 mapping／sequence）出現規則子欄位或 `flag_rules`／`world_flags_set` 即依行號拒收；一般任務欄位只在正文頂層拒收 |
| 自己的時段 | `cycles`（目前轉換器輸出 Seed 預設四時段；自訂時段要在 `environment.yaml` 先支援） | `environment.yaml` |

### 任務旗標與狀態機常見的四種拒收

**1. 同一個旗標寫在兩個任務裡**

```text
flag_rules.flag_x: defined in both quest-a.md and quest-b.md
```

一個旗標只能由一個任務宣告。留在其中一個檔的 `world_flags_set`（或 `flag_rules`），從另一個檔的檔頭刪掉；正文敘述可以照舊提到它。

**2. 用了別層（或別區）的旗標**

```text
flag_rules.flag_f026_x.requires_flags: 'flag_f025_y' is not declared in this zone
```

`requires_flags`、`excludes_flags` 和 `appears_when` 只能用本區任務宣告過的旗標，還不能讀別層的；用 `areas/` 分區時，同一層的別區也一樣。

- 先把條件寫進 `trigger`，例如「已經在第 25 層查到報告被改過的玩家」。它是給敘事者的說明，引擎不會強制。
- 不要為了通過檢查，在本層重新宣告別層的旗標：稽核會過，但玩家在本層就能拿到它。

**3. 正文狀態機的 `on` 沒有加引號**

```text
unquoted scalar 'on' would be parsed as tag:yaml.org,2002:bool by YAML 1.1
```

YAML 1.1 會把 `on`、`off`、`yes`、`no` 讀成布林值。當鍵或文字用時要加引號：

```yaml
transitions:
  - {from: available, to: active, "on": accept}
```

**4. 正文區塊用了保留的欄位名**

```text
quest body YAML block defines quest field 'trigger'; move it under flag_rules.<flag-name>.trigger in frontmatter
quest body YAML block defines quest field 'flag_rules'; move it to frontmatter
```

`flag_rules` 和它的子欄位只能寫在檔頭。正文的狀態機若只是給人看的設計說明，換一個名字就好，例如 `flag_rules` 改成 `state_machine`、`trigger` 改成 `enter_when`。若要引擎真的照著判斷，就搬進檔頭的 `flag_rules.<旗標>`。

### 通過了，但引擎不會照正文擋：先後與二選一

正文寫「先做完甲才能做乙」「兩個結果不會同時成立」，稽核都會通過，但引擎讀不到。沒有寫成 `flag_rules`，玩家一開局就能成立結局旗標，兩種結局也能同時成立。

把規則寫在檔頭，接在 `world_flags_set` 後面。例如第 29 層《未完的渡線》的結局二選一，可以這樣寫：

```yaml
flag_rules:
  flag_f029_boss_defeated:
    requires_flags: ["flag_f029_line_completed"]
  flag_f029_unfinished_route_to_f030:
    requires_flags: ["flag_f029_boss_defeated"]
    excludes_flags: ["flag_f029_banner_kept_at_tower"]
  flag_f029_banner_kept_at_tower:
    requires_flags: ["flag_f029_boss_defeated"]
    excludes_flags: ["flag_f029_unfinished_route_to_f030"]
```

- **先後用 `requires_flags`**：列出的旗標要全部成立，沒有「其中一個就好」的寫法。
- **二選一用 `excludes_flags`**，兩邊都寫。
- **不要拿可以跳過的事當前提**：例如「不立誓」也能通關，誓約旗標就不能放進 `requires_flags`，不然會把這些玩家擋住。
- 沒有對應旗標的條件，寫在 `trigger`，由敘事者遵守。

## 5. 信任邊界與限制

- **同 UID 並行寫入者在威脅模型之外**：轉換器假設執行期間沒有其他程序（尤其是同一 UID 的程序）改寫 `--out`、其父目錄或私有交易目錄。同 UID 的並行寫入者本來就能直接刪除或改寫檔案，無法用一般檔案 API 防住；本轉換器不為此增加競態防護。
- **可預期的失敗情境**：正常執行、任何樓層被拒收、strict audit 失敗、錯誤輸入，以及中斷（Ctrl-C／程式錯誤）時，不留下半成品正式輸出，也不把既有輸出覆寫成半成品；未提交的內容留在私有交易目錄，不會被當成正式輸出。若在替換瞬間中斷，會以目錄身分判斷實際完成到哪一步：新包已生效就回報新輸出已生效及備份清理狀態（含可能只刪除一部分的備份位置），未生效才回報既有輸出未變更或已復原。
- **斷電不保證**：本轉換器沒有對寫入檔案與目錄逐一 `fsync`；作業系統／硬體斷電可能使最近的寫入或 rename 尚未持久化，因此本文件只承諾 Ctrl-C／程式錯誤中斷下的上述行為，不承諾斷電後的完整保存。
- **描述符為準**：轉換器自己的所有檔案操作以已開啟的描述符與其核對結果為準；正式輸出替換完成後，不再刪除備份以外的任何東西。備份若在清理前被改動或替換，會保留原樣並回報位置。

## 6. 已知語意缺口（strict 通過不等於行為全部被引擎強制）

`seed audit --strict` 只證明**格式與宣告合法**：欄位型別、交叉引用、旗標有被宣告、NPC 有知識邊界與作息等。它不會把作者寫在自然語言裡、但沒有機讀欄位的行為規則變成引擎規則。轉換器也不會猜：

- **任務分支互斥**：例如 floor-003《翡翠秘鑰》文字寫「選邊後不可更換」，來源 `world_flags_set` 同時宣告兩個陣營旗標，但沒有結構化 `flag_rules.excludes_flags`。轉出的 Seed 區域兩旗標都可被設定；strict 不會阻止——只有作者明確提供 `flag_rules.*.excludes_flags`（轉換器會原樣輸出）時引擎才會強制互斥。
- **NPC 對話與交易限制**：`boundaries` 裡的「不賒帳」「任務完成後才打折」「只在某旗標後給情報」等文字保留在邊界與 extras；只有結構化 `appears_when` 會變成引擎登場門檻。若需要商品條件，應在未來支援的結構化欄位補寫，轉換器不會從文字推論。
- **未機讀的任務狀態機、旗標 `trigger` 條件**：來源沒有提供結構化 `flag_rules` 時，旗標仍被宣告，但何時可成立由 Seed 規劃者依角色內容判斷，不由轉換器代寫條件。

## 7. floor-001 目前的樣子

floor-001 分成好幾區：起點之鎮寫在樓層目錄，其他各區放在 `areas/`（寫法見 3.0），每一區都有人物和任務，也都通過嚴格稽核。想看分區、人物卡和任務實際怎麼寫，可以直接打開 `floors/floor-001/`；各區的分工見 [`AREAS.md`](../../floors/floor-001/AREAS.md)。

`boss.md`、`audio.md` 原樣複製，Seed 目前不讀。要看別區發生過什麼的任務，條件只寫在文字裡，引擎還不會檢查。
