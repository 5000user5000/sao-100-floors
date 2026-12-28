# 第 43 層模型工具

`build_elders.py` 產生榛婆和阿爾登的模型，輸出到 `docs/demos/floor-043/models/`，由 `docs/demos/floor-043/folk.js` 載入。

需要 Blender（本次以 5.3.0 產生）。在專案根目錄執行：

```bash
blender -b --factory-startup --python-exit-code 1 -P floors/floor-043/tools/build_elders.py              # 兩位
blender -b --factory-startup --python-exit-code 1 -P floors/floor-043/tools/build_elders.py -- hazel     # 指定的人
blender -b --factory-startup --python-exit-code 1 -P floors/floor-043/tools/build_elders.py -- --draft --out /tmp/elders alden   # 粗略預覽
```

- 外觀依據 `floors/floor-043/npcs/` 的人物檔案。要改造型，改腳本再重產，不要直接改 GLB。
- 每個模型有 `Idle`、`Talk`、`Gesture` 三段動作，以及 `Blink`、`Talk` 兩個表情。畫面目前只播放 `Idle` 和 `Talk` 動作。
- 腳本匯入 `scripts/floor_024_folk_*.py`、`scripts/build_floor_024_folk.py` 和 `floors/floor-059/tools/build_danac_npcs.py`，不修改它們。那些工具若改版，重產前先用 `--draft` 看一次。

| 模型 | 三角形 | 大小 |
| --- | --- | --- |
| `npc-hazel-honeycake.glb` | 19,021 | 877 KB |
| `npc-alden-wheelwright.glb` | 24,043 | 1,110 KB |

## 來源與授權

- 身體底模：VRoid Project 的 `Base_Male.vrm`、`Base_Female.vrm`，CC0，來源見 [`scripts/data/README.md`](../../../scripts/data/README.md)。
- 服裝、骨架與部分動作：第 24 層的居民工具（本專案，MIT）。部分零件與頭髮：第 59 層的居民工具（本專案，MIT）。
- 髮簪、銅鍋、鍋鏟、雙片放大鏡、圍裙工具與習慣動作：由 AI（Claude）依人物檔案撰寫程式產生，沒有使用外部圖片或模型。
- 模型依本專案內容授權 CC BY-SA 4.0，程式依 MIT。
- `human_reviewed: false`：造型和程式碼都還沒有經過真人審閱。
