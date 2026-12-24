# 第 3 層 Demo 試接用模型（減面版）

這兩個檔案是從全塔共用模型減面而來，只供第 3 層 Demo 試接。載入失敗時，遊戲會回退原本的程序模型。

| 本層檔案 | 來源（ACL ID） | 來源路徑 | 原檔 → 本檔 | 授權 |
|---|---|---|---|---|
| `spider_f003.glb` | `monster_armored_cave_spider`（迷宮洞窟鎧甲巨蛛） | `docs/shared/models/monsters/monster_armored_cave_spider.glb`（sha256 `2b5e7ff2…`） | 95,000 面／1,964 KB → 9,000 面／245 KB | CC BY-SA 4.0，作者待查（見 `docs/shared/models/README.md`） |
| `dark_elf_f003.glb` | `monster_dark_elf_swordswoman`（暗黑精靈女劍士） | `docs/shared/models/monsters/monster_dark_elf_swordswoman.glb`（sha256 `7befc976…`） | 95,000 面／1,816 KB → 20,000 面／287 KB | CC BY-SA 4.0，作者待查（見 `docs/shared/models/README.md`） |

## 修改內容

- 用二次誤差邊收縮減面（保留 UV），基底色貼圖縮成 1024，法線和金屬粗糙度貼圖縮成 512。之後轉成 WebP，並做 meshopt 壓縮。
- 幾何、材質和外觀都沒有重新設計。這兩個檔案依 CC BY-SA 4.0 以相同條款再散布。

## 本層怎麼用

- 蜘蛛：在 `art.js` 載入時切出 8 條腿，依方位綁到髖骨，再用交替步態擺動。
- 精靈：用共用的 `docs/shared/models/rig-loader.js`（S03 `buildAutoSkinnedHumanoid`）自動綁 11 骨，並在右手插槽掛上劍。它用在第 2 關的黑暗精靈騎士（對決、敵方騎士和夥伴）。
- 白精靈騎士、Boss 和場景仍是程序模型。

## 待確認

- 原作者署名待查。ACL 註記「未確認跨層可用」，所以這只是試接，沒有改動全塔登記。
- 正式採用前需要真人審校。human_reviewed: false
