# 第 59 層建置工具

`build_danac_npcs.py` 產生五位丹納克居民的專屬模型，輸出到 `docs/demos/floor-059/npcs/`。由 `docs/demos/floor-059/danac-npcs.js` 載入。

需要 Blender 4.5 LTS。在 repo 根目錄執行：

```bash
blender -b --factory-startup --python-exit-code 1 -P floors/floor-059/tools/build_danac_npcs.py              # 全部
blender -b --factory-startup --python-exit-code 1 -P floors/floor-059/tools/build_danac_npcs.py -- klaus     # 指定的人
blender -b --factory-startup --python-exit-code 1 -P floors/floor-059/tools/build_danac_npcs.py -- --draft --out /tmp/danac klaus   # 粗略預覽
```

- 外觀依據 `floors/floor-059/npcs/` 的角色卡。要改造型，改腳本再重產，不要直接改 GLB。
- 每個模型有 `Idle`、`Talk`、`Gesture`（角色的習慣動作）三段動作，以及 `Blink`、`Talk` 兩個表情。
- 腳本引用 `scripts/floor_024_folk_*.py` 的服裝與骨架工具。那些工具若改版，重產前先用 `--draft` 看一次。

## 來源與授權

- 身體底模：VRoid Project 的 `Base_Male.vrm`、`Base_Female.vrm`，CC0，來源見 [`scripts/data/README.md`](../../../scripts/data/README.md)。
- 服裝、骨架與部分動作：第 24 層的居民工具（本專案，MIT）。圍裙胸片改寫自 `scripts/build_anime_npcs.py` 的 `bib()`。
- 造型、盔甲、武器、道具、髮型與習慣動作：由 AI（Claude）依角色卡撰寫程式產生，沒有使用外部圖片或模型。
- 模型依本專案內容授權 CC BY-SA 4.0，程式依 MIT。
- `human_reviewed: true`：五位 NPC 的造型已由層主 @andyy0216 於 2026-12-26 審閱；程式碼未逐行審閱。
