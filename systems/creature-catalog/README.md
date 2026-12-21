---
ai_assisted: true
ai_role: "Codex 協助撰寫 ACL 引用與版本提案，已由投稿者人工審校"
human_reviewed: true
---

# 生物與模組引用草案

每個樓層都可以採用同一套 ID。既有物種沿用 [0.1 物種規格](../creatures/README.md)，共用模型沿用 [模型清冊](../../assets/models/manifest.yaml)。此提案只加引用關係。樓層的刷新、等級與任務由層主設定，全球生態交給 Cardinal。

## 試填一筆設計

先在專案根目錄以 Python 3.11 虛擬環境執行。此步依賴共用清冊相容 PR。

```sh
python -m pip install -r systems/creatures/requirements.txt
python -B scripts/check_acl_tests.py test_acl_relations.py
```

檢查程式會自動執行 `scripts/test_acl*.py`。關係測試至少保留 8 項。必要檔案改名、缺漏或測試數不足，任一檔沒有測試，或執行時有略過、預期失敗、非預期成功或一般錯誤，都會回報失敗。若重新編排測試，請一併說明如何保留原有覆蓋。

假設第 80 層創作者想在第 80、82、83 層共用一份設計。以下是試填用的假資料，請使用自己的 ID 及署名，正式投稿前須核對真實來源。未釐清權利可以填 null，僅供本機整理。可先在暫存目錄另存為 `reed_marten.json`。

```json
{
  "ref": "creature:reed_marten@1.0.0",
  "name": "蘆葦貂",
  "origin_floor": 80,
  "applicable_floors": ["080", "082-083"],
  "requires": [],
  "credit": {"authors":["@fixture"],"source":"original","license":null}
}
```

單筆或多筆試填均可用以下指令。將最後的參數換成檔案實際位置，所有相依檔一起傳入。應看到參考 ID 及 `[80, 82, 83]`。輸出只表示引用及樓層成立。

```sh
python -B -c 'import sys; from pathlib import Path; sys.path.insert(0,"scripts"); from acl_relations import resolve; from validate_creatures import read; print([(k,sorted(v.floors)) for k,(_,v) in resolve(read(Path(p)) for p in sys.argv[1:]).items()])' /path/to/reed_marten.json
```

## 引用規則

| 欄位 | 寫法 |
|---|---|
| `ref` | `種類:永久ID@三段版本`。種類可選 creature、model、rig、animation、behavior、material、fx、audio。ID 與版本沿用物種 0.1 字元及長度限制。 |
| `name` | 顯示名稱。改名和搬動檔案不改永久 ID。 |
| `origin_floor` | 最初設計的單一樓層，填 1 至 100 的整數。共用或未知時填 null。不用 ID 前綴推斷來源。 |
| `applicable_floors` | 非空陣列。每段用引號，例如 `["001-100"]`。可不連續。須落在所有執行相依項允許的範圍內。 |
| `requires` | 精確版本的模組 ref 陣列。沒有依賴填空陣列。重複、缺少、循環、同一模組同時依賴兩個版本均拒絕。 |
| `credit` | authors、source、license。原文保留，素材授權須另行審查。 |
| `derived_from` | 選填，同類型的上游版本。衍生作品使用新的永久 ID，來源鏈保留署名。實際共用的零件仍需列入 requires。 |
| `lab`、`retired` | 選填布林值。測試使用 lab，停止維護的版本填 retired。 |
| `manifest_id` | 模型選填。未填時沿用模型永久 ID。共用清冊若為同作品的新版檔案另開 ID，填實際的清冊 ID。不得讓不同作品冒用同一個清冊 ID。 |
| `replaced_by` | 僅供 retired 版本選填，指向仍在維護的同類型 ref。不得指向試驗品。僅供接手者參考，不會自動替換或傳遞授權。 |
| `artifact`、`actions`、`rig_exemption` | 後續收錄檢查用。此層只檢查關係，不核准檔案。 |

物種 ID 為 `reed_marten` 時，固定收藏鍵採 `creature:reed_marten`，場景則使用 `creature:reed_marten@1.0.0`。更新時新增版本，保留舊檔。共用模型的每個 ID 在清冊只對應一個路徑，改 GLB 並保留舊檔時須另登記清冊 ID 與新路徑，用 manifest_id 對應，保留同作品的永久 ID。衍生作品沒有原作的星數。投稿中不得填 Star、採用樓層或完成狀態。

## 與現有格式共存

物種 JSON 仍放在 `systems/creatures/records/<版本>/<物種ID>.json`。本目錄是候選的補充資料位置，建議每份 JSON 存一筆，路徑如 `systems/creature-catalog/creature/1.0.0/reed_marten.json`。現有物種完全不需更名或搬移。實際樓層原稿與測試範例不會自動改成正式物種。
