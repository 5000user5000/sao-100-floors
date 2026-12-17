# Shared Multi-Form Kirito Avatar & Animation Pack (`docs/shared/avatar/` · v2.0.0)

全層共用的主角多形態骨架與動作系統：在不改動原 `player-run.glb` 網格與紋理壓縮體積的前提下，以配套動畫庫 `kirito-anims.glb`＋統一掛載／切換執行期（**71 個動作 Clip**），補齊單手劍戰鬥、雙劍二刀流／星爆氣流斬、細劍／戰斧／打刀／重盾全武器流派、結晶回復／異常狀態／爬梯墜落，以及艾恩葛朗特日常互動與生活姿勢，並對 `player_swordsman.glb`（11 骨）維持完整 71 動作程序化降級相容。

- **Interactive Showcase / Lab (`v2.0.0`)**: [index.html](./index.html)
- **Cross-Floor URL Rig Loader (Issue #326)**: [`../models/rig-loader.js`](../models/rig-loader.js)

---

## 檔案清單

| 檔案 | 用途 |
| :--- | :--- |
| `kirito-anims.glb` | 46 骨專用伴生動畫庫（約 2.19 MB，≤ 3 MB 紅線；內含 **69 個新 Clip**，配合 `player-run.glb` 原有 `Idle` / `Run` 共 **71 個動作**） |
| `kirito-rig.js` | 統一載入（零 Floor-1 鎖定）、形態狀態機（`relaxed` / `combat` / `dual`）、動畫交叉淡入、拔收劍手背／左小臂大盾／轉移結晶切換、外套飄動 |
| `acal-compat.js` | **ACAL / RFC-0004 / PR #384 / PR #385 / PR #406 相容層**：`M01..E19` ID 對映、46 骨↔VRM 映射、`visualChoice` 時裝 `Set` 降級回退、Cue 時鐘與 `Hitstop` 頓幀 |
| `weapon-profiles.js` | 共用武器庫 8 款武器（直劍／闡釋者／逐闇者／閃爍之光／精鋼細劍／緋紅打刀／重型雙手戰斧／聖騎士大盾）＋多面體結晶、X/Z 劍鍔自動補償、`HandR` / `HandL` / `ForearmL` / `Back` 插座 |
| `pose-fallback.js` | 11 骨程序化主角（`player_swordsman.glb`）的 **71 動作**對等姿勢評估器 |
| `../models/rig-loader.js` | 全樓層通用 URL 載入器（支援 `MeshoptDecoder`、11 骨自動綁骨、`frustumCulled: true` 靜態包圍球計算，無跨層路徑寫死） |
| `index.html` | 互動式 3D Avatar Lab（71 動作＋8 武器＋左手大盾/結晶＋ACAL ID＋Hitstop 頓幀按鈕＋RFC-0004 `#376` 輸入焦點防撞＋`Forearm.L` 特寫視角） |

---

## 3 行快速接入

```js
import { loadKiritoAvatar } from '../../shared/avatar/kirito-rig.js';

const kirito = await loadKiritoAvatar({ form: 'combat', weaponPreset: 'elucidator' });
scene.add(kirito.group); // 每幀呼叫 kirito.update(dt, { speed, walkPhase, wade, grounded })
```

### 二刀流、流派技能、Shield / Crystal 與 ACAL 派發

```js
kirito.setForm('dual');                               // DualDraw ＋ 雙劍同時從背鞘移入手心
kirito.playAction('StarburstStream');                 // 二刀流十六連斬與終結十字斬
kirito.dispatchAction('S01');                         // 透過 ACAL / RFC-0004 ID 觸發 SkillHorizontal
await kirito.equipWeapon('paladin_shield', 'left');   // 自動掛載至左小臂插座 ForearmL
kirito.playAction('ShieldGuard');                     // 持盾防禦（右手維持主手劍）
kirito.playAction('UseCrystal');                      // 自動顯示轉移／回復多面體結晶
kirito.triggerHitstop(0.12);                          // 命中頓幀（freezeFrames）
```

---

## 71 個動畫 Clip 清單（6 大分類）

| 分類 | 數量 | Clips |
| :--- | :---: | :--- |
| **Locomotion** | 14 | `Idle`, `WalkStart`, `Walk`, `Run`, `Sprint`, `StopBrake`, `WalkBackward`, `StrafeLeft`, `StrafeRight`, `Jump`, `Wade`, `ClimbUp`, `FallLoop`, `LandHard` |
| **Combat & System** | 22 | `DrawSword`, `SheatheSword`, `CombatIdle`, `Slash1`, `Slash2`, `Slash3`, `SkillCharge`, `SkillHorizontal`, `SkillSlant`, `SkillVertical`, `SkillThrust`, `SkillPostStiffness`, `Parry`, `ParryDeflect`, `DodgeStep`, `DodgeForward`, `DodgeBackstep`, `DodgeLeft`, `DodgeRight`, `DodgeRoll`, `HitStagger`, `SwitchCall` |
| **Weapon Styles** | 5 | `RapierFlurry`, `IaidoSlash`, `AxeHeavyCleave`, `ShieldGuard`, `ShieldBash` |
| **Dual Blades** | 6 | `DualDraw`, `DualSheathe`, `DualIdle`, `DualSlash`, `DualParry`, `StarburstStream` |
| **Survival & Status** | 5 | `UseCrystal`, `DrinkPotion`, `StatusParalysis`, `LowHpKneel`, `KnockdownGetup` |
| **Daily / Social / World** | 19 | `SitBench`, `SitGround`, `LeanWall`, `LeanRail`, `ArmsCrossed`, `TalkPoint`, `Wave`, `KneelInspect`, `Victory`, `OpenSystemMenu`, `HandoverItem`, `BlacksmithHammer`, `InspectChestOpen`, `BrowseNoticeBoard`, `GrassNap`, `FishCastReel`, `EatSnack`, `CheerApplaud`, `ShiverCold` |

---

## 共用架構與修復重點

1. **跨樓層完全解耦（#326）**：`docs/shared/models/rig-loader.js` 以絕對／相對 URL 載入任意樓層或共享 `.glb`，統一計算靜態 `boundingBox`/`boundingSphere` 並預設 `frustumCulled: true`；`floor-001/glb-rig-loader.js` 改為向上兼容轉接層。
2. **ACAL / RFC-0004 / PR #384 / #385 / #406 對齊**：`acal-compat.js` 提供 `M01..E19` ID、46 骨↔VRM 對應、`visualChoice()` 時裝減配自動降級，以及 `createClipCueClock()` 處理 `hit/recovery` 事件與 `Hitstop`。
3. **`HandR` / `HandL` / `ForearmL` 全修復（#334）**：修正 `floor-001`、`floor-007` 與 `floor-015/shared-rig-loader.js` 骨骼正則，`HandR`/`HandL`/`ForearmL` 不再誤退回背部。
4. **刀光即時座標**：`kirito.getBladeWorldSegment('right' | 'left')` 支援單手劍、戰斧、細劍與雙刀軌跡。
5. **動作物理安全性與自動暫時收刀／幾何防穿規則**：
   - `DrinkPotion`（治療藥水瓶）、`UseCrystal`（多面體結晶）、`ClimbUp`、`KnockdownGetup` 及所有非 `Victory` 日常互動動作，即使在 `combat`／`dual` 戰鬥形態下觸發，執行期也會**自動將雙手武器暫時收歸背後雙劍鞘**，避免長劍穿透喉部、胸部或地面，動作結束後自動恢復原持劍狀態；`DrinkPotion` 亦會在 `Hand.R` 自動生成 SAO 翡翠藥水瓶。
   - `LowHpKneel`、`SwitchCall`、`AxeHeavyCleave`、`RapierFlurry`、`IaidoSlash`、`Slash3`、`SkillVertical` 等單右手／雙手握持同一兵器動作會自動收起副手劍（`AxeHeavyCleave` 與攀爬/日常姿勢亦會暫隱左小臂大盾）；`GrassNap`、`KnockdownGetup`、`LeanWall` 會自動暫隱背鞘避免刺穿牆面或草地，`SitBench` 則自動前傾背鞘閃避長椅靠座。
   - `paladin_shield` 使用依 `Forearm.L` 靜止基準反解的防穿軸向與腕側偏移避免左肩穿模；`battleaxe` 啟用 `gripOffsetZ` 軸心補償並於 `AxeHeavyCleave` 鎖定雙手握持長柄；循環移動 Clip（`Walk`、`Sprint`、`Jump`、`Wade`、`WalkBackward`、`StrafeLeft/Right`、`ClimbUp`、`FallLoop`）全數採用 C1 連續循環貝茲斜率平滑過渡。
