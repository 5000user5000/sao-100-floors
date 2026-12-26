# 共用資產載入器（assets）

讓模型、貼圖、音檔可以放在主倉以外，樓層程式仍用原本的相對路徑取用。純 ES 模組，不匯入 three.js。設計依據見 [#684](https://github.com/waterdolphinkiller/sao-100-floors/issues/684)。位置與命名見 [NAMING.md](NAMING.md)。

> **目前狀態**：資產倉 [sao-100-floors-assets](https://huggingface.co/datasets/sao-100-floors/sao-100-floors-assets) 已接上，第 15 層外圈是第一個試搬的樓層。**要把檔案移出主倉，請先確認[已經備份](#備份與還原)**。

## 用法

```js
import { createAssets } from '../../shared/assets/assets.js';

// 每個場景各建一個。signal 可省略，主程式（S40）給場景的 AbortSignal 可直接傳入。
const assets = createAssets({ base: import.meta.url, manifest: './asset-manifest.json', signal });

const gltf = await gltfLoader.parseAsync(await assets.bytes('models/boss.glb'), '');

const url = await assets.blobUrl('textures/stone.webp');
const texture = await textureLoader.loadAsync(url);
assets.release(url);   // 解碼完就能先釋放

const sound = await audioContext.decodeAudioData(await assets.bytes('audio/theme.ogg'));

assets.dispose();      // 離場：取消下載中的檔案、釋放這個場景的 Blob URL
```

- 還沒有外置檔案的樓層省略 `manifest`，全部照舊讀本地檔。
- 沒列在清單的路徑讀本地檔，不驗證也不另外快取。
- `onProgress({ path, loaded, total })` 可做載入進度。被限流而要等待時會呼叫 `onWait({ path, seconds })`，請在載入畫面顯示，避免玩家以為當機。離場後不再呼叫；回呼自己出錯只會記警告，檔案照常載入。
- 因限流而放棄時，錯誤帶有 `retryAfterSeconds`。請顯示「下載人數過多，約 N 分鐘後再試」並附「重試」按鈕，按下後重新呼叫同一個 `bytes()` 或 `blobUrl()`。其他失敗沒有這個欄位，請顯示一般的載入失敗訊息。
- **音檔用 `bytes()`，不要用 `blobUrl()`**。樓層放進 The Seed（S42）時，場景頁框不允許 `<audio>` 播放 `blob:` 音檔。
- 引用外部貼圖的 `.gltf` 不適用，請打包成 `.glb`。

## 讀取順序

1. 本機預覽（`localhost`、區網網址）：**磁碟上的檔案一定優先**。與清單不符時仍使用本機檔，並在主控台提醒重跑 `--add`。本機沒有這個檔案才往下找。
2. 瀏覽器快取（以 SHA-256 為鍵，讀出後重新核對內容，損壞就重抓）。剛下載、還在排隊寫入快取的檔案也直接取用，不重新下載。
3. 依 `ASSET_BASE_URL` 的順序嘗試。線上最後才試本地路徑。
4. 連不上、15 秒沒收到資料、大小或 SHA-256 不符，就換下一個來源。頁面暫停過（手機切換 App、主執行緒卡住）時會重新計時一次，不當成斷線。被限流（HTTP 429）且沒有其他來源可用時，依伺服器指定的時間等候再試，單一檔案最多共等 60 秒（`maxWaitMs`，背景載入可以調長）。全部失敗會再試一輪，仍失敗則丟出列有每個來源原因的錯誤，由樓層決定顯示什麼。

## 快取與存檔

快取和存檔（IndexedDB、`localStorage`）共用同一個網站額度，因此：

- 總量上限 300 MiB，並至少留 100 MiB 給存檔。超過時先刪最久沒用的，這次造訪用過的不刪；騰不出空間就不快取。
- 上限由同一網站的所有場景與分頁共用：每次寫入都先排隊（Web Locks），重讀帳本後才查額度、淘汰、寫檔。寫到一半關掉分頁留下的檔案，下次寫入時會補記，之後優先淘汰。不支援 Web Locks 的舊瀏覽器只能在同一分頁內排隊。
- 只讀寫 `aincrad-assets-v1`，不碰存檔和其他樓層的快取。`clearAssetCache()` 可做成設定頁的「清除下載資料」。
- 額度已滿、瀏覽器封鎖快取時，自動改為直接下載。
- 非安全環境（例如用區網 `http://192.168.x.x` 測手機）沒有 SHA-256，只核對檔案大小，不快取。
- 直接雙擊開啟 HTML（`file://`）時，瀏覽器本來就不載入 ES 模組。離線試玩請開本機伺服器，見「離線遊玩」。

上限與逾時見 `assets.js` 的 `DEFAULTS`，可在 `createAssets` 覆寫。

## asset-manifest.json

放在 `docs/demos/floor-NNN/`，或 `docs/shared/` 底下的模組資料夾：

```json
{
  "schema_version": 1,
  "prefix": "floor-015/",
  "files": {
    "models/boss.glb": {
      "revision": "資產倉的 40 位 commit SHA",
      "bytes": 2097152,
      "sha256": "64 位十六進位",
      "license": "CC-BY-4.0",
      "author": "作者"
    }
  }
}
```

用工具產生，不要手填大小與 SHA-256：

```
node scripts/asset_manifest.mjs --add docs/demos/floor-015 --revision <commit SHA> --license CC-BY-4.0 --author "作者" models/boss.glb
node scripts/asset_manifest.mjs --check
```

`--check` 會確認每個 `revision` 都在資產倉的 `main` 上、檔案真的在那個 commit，而且 SHA-256 一致，所以要**先上傳並合併到資產倉的 `main`，再用那個 commit 產生清單**。父子資料夾的清單重複登記同一個路徑也會擋下。

審查時看 CI 摘要的「外置素材清單的變動」，會列出既有檔案的內容、作者、授權與移除。本機執行 `node scripts/asset_manifest.mjs --changes origin/main`。

`prefix` 由工具依資料夾位置產生：主倉的路徑去掉 `docs/demos/` 或 `docs/`，例如 `docs/shared/models/` 對應 `shared/models/`。鏡像網址必須含 `{revision}` 或 `{sha256}`，指向 `main` 會直接報錯。

## 之後怎麼更新

每個檔案各自鎖定 `revision`，更新一個檔案不會牽動其他檔案。別人在資產倉改了、刪了同一層的檔案，已發布的網站仍讀原本的版本。

- **更新檔案**：沿用同一個檔名，合併到資產倉後，對那個檔案重跑 `--add`。快取以內容的 SHA-256 為鍵，不會讀到舊版。
- **成對的檔案**：要一起用的檔案（例如 `.json` 和它的 `.bin`）在同一次 `--add` 一起更新，鎖定同一個 `revision`，避免新舊混用。
- **換作者或授權**：`--add` 會停下，確定要改才加 `--replace`。
- **退回舊版**：還原主倉清單的那次改動即可，不必重新上傳。
- **改名**：盡量不要，路徑是永久編號。非改不可時，先上傳新名字並 `--add`，程式改用新路徑，再從清單刪掉舊的那一筆。資產倉的舊檔最後才刪。
- **重做整層**：新設計放新資料夾，不覆蓋舊檔，完成後再切換。
- **其他樓層也在用的檔案**：先讓引用它的樓層都改用載入器，才能移出主倉。例如許多樓層直接引用第 1 層的模型、貼圖與音檔。
- **只上傳確定要用、已壓縮的版本**。舊版本也佔資產倉的容量，而歷史不能清理。

## 找素材

開[全塔素材索引](https://waterdolphinkiller.github.io/sao-100-floors/shared/assets/)，或在本機執行：

```
node scripts/asset_index.mjs --find 螃蟹
```

- 收錄主倉 `docs/` 與資產倉的全部模型、圖片與音檔，可用中文、英文、路徑或作者搜尋，並列出使用的樓層。網頁上可以直接看圖、試聽與轉動 3D 模型。
- 索引在網站部署時自動產生，不要手改，也不提交 `index.json`。本機預覽網頁先執行 `node scripts/asset_index.mjs --build`。
- 名稱、作者與授權取自資產清單、共用模型表、生物登記與 `assets/models/manifest.yaml`。用 `--add` 登記時加上 `--note "中文說明"`，之後就能用中文找到。
- **移出主倉前先查有誰在用**。「使用」是程式直接寫出這個檔案，「可能使用」是只寫出它的資料夾。執行時才組出來的路徑可能漏列，仍要請相關樓層確認。

## 備份與還原

[`asset-backup.yml`](../../../.github/workflows/asset-backup.yml) 每天執行一次，從資產倉下載**還沒備份過的內容**，逐個核對 SHA-256，打包放到 [GitHub Releases](https://github.com/waterdolphinkiller/sao-100-floors/releases)（標籤 `asset-backup-年-月`）。網頁不讀這裡，只供資產倉出問題時還原。

- **每個內容只存一次**。第一次備份整層，之後改了一張貼圖就只存那一張，沒有變動就略過。哪個版本用哪些檔案，由主倉 Git 裡的清單記錄。
- **每一份都要留著，請勿刪除**。還原一層通常需要好幾份，換掉的舊版本也只在當時那一份裡。
- **每月 2 日自動演練**：先備份新內容，再把目前清單上的全部素材從備份還原一次並核對，失敗時 Actions 會顯示錯誤。
- 維護者可以在 Actions 手動執行備份或演練。

**從主倉移除原檔前**，先確認顯示「已備份」：

```
node scripts/asset_backup.mjs --status docs/demos/floor-015
```

還原會自動找出需要的備份、下載並核對。只補缺少的檔案，已存在的不覆蓋；既有的檔案與清單不符時會列出來，並回報沒有完整還原：

```
node scripts/asset_backup.mjs --restore docs/demos/floor-015
```

- **還原以前的版本**：先用 Git 取出當時的 `asset-manifest.json`，把電腦上較新的檔案移走，再執行同一行。備份每天一次，**兩次備份之間就被換掉的版本可能沒有存到**，這時改從資產倉的歷史找。
- **換新的資產倉**：`node scripts/asset_backup.mjs --restore --to restored` 會把全部樓層還原到 `restored/`（請用空的資料夾），路徑與資產倉相同，整份上傳即可。再用新的 commit 重跑 `--add`，並改 `assets.js` 的 `ASSET_BASE_URL`。

## 離線遊玩

先把外置的檔案抓回本機，再開本機伺服器：

```
node scripts/asset_manifest.mjs --fetch docs/demos/floor-015
cd docs && python -m http.server
```

只會抓缺少的檔案，已存在的一律不覆蓋，中斷後可以重跑。抓回來的檔案只供本機使用，**請不要提交回主倉**。

## 單層預算

`scripts/demo_size_budget.py` 在 CI 摘要列出超過 15 MiB 的樓層，只提醒、不阻擋。判定方式：

|情況|結果|
|---|---|
|原本就超額，這次增加不到 0.1 MiB|豁免，只列在表中|
|原本就超額，這次又增加|提醒|
|這次才超過，或新樓層一開始就超過|提醒|

`docs/` 達到 GitHub Pages 1 GiB 的 80% 時另外提醒。

## 測試

```
node --test "docs/shared/assets/tests/*.test.mjs"
```

實機檢查：開本機伺服器後打開 `docs/shared/assets/tests/browser-check.html`。
