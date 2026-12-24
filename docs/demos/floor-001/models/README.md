# 🧊 Floor 001 `.glb` 3D 模型熱替換資料夾

本切片引擎會於啟動時讀取 `manifest.json` 並自動載入列出的 `.glb` 模型；**只要將跑好的 `.glb` 放進此資料夾並把檔名加進 `manifest.json` 的 `"enabled"` 陣列，就會即時替換成你的高精 Tripo3D / Meshy 模型**，沒放檔時則零報錯自動使用內建雕塑級 3D 骨架運行！

## 支援自動熱替換的標準檔名

| 檔名 | 對應對象 | 引擎自動校準身高 | 建議 |
| :--- | :--- | :---: | :--- |
| `player_swordsman.glb` | 主角（黑衣劍士） | `1.72 m` | 空手 A-Pose + Humanoid Auto-Rig |
| `ally_rapier_fencer.glb` | AI 攻略隊友（細劍女劍士） | `1.62 m` | 空手 A-Pose + Humanoid Auto-Rig |
| `boss_illfang.glb` | 守層 Boss 狗頭人領主・伊爾方 | `2.65 m` | 空手 A-Pose + Humanoid Auto-Rig |
| `weapon_straight_sword.glb` | 主角單手直劍 | 自動配適手部 | 靜態直立 `.glb` |
| `weapon_rapier.glb` | 細劍 | 自動配適手部 | 靜態直立 `.glb` |
| `weapon_bone_axe.glb` | 伊爾方 Phase 1 巨型骨斧 | 自動配適手部 | 靜態直立 `.glb` |
| `weapon_nodachi.glb` | 伊爾方 Phase 2 野太刀 | 自動配適手部 | 靜態直立 `.glb` |

Boss 房（`boss.html`）優先載入同名的輕量檔：電腦用 `*_lite.glb`，手機用 `*_phone.glb`，由 `scripts/build_floor_001_boss_light.py` 從上面的完整模型產生。換了完整模型後請重跑一次，或把對應的輕量檔從 `manifest.json` 移除，Boss 房就會直接用完整模型。

> 💡 建議模型先用 `gltf-transform optimize --compress meshopt` 壓縮，確保單檔 ≤ 5 MB，瀏覽器秒載！
