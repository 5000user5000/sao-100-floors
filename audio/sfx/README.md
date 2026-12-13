# 🔊 全服通用音效設計清單（Global SFX Library）

> 這裡管理跨 100 層反覆觸發的**核心系統音效、戰鬥物理音效與材質交互聲**。所有音效須為原創合成、Foley 錄音或 CC0 / CC BY-SA 4.0 開源素材。

---

## 1. 界面與系統音（NerveGear HUD & System SFX）
- `ui-menu-swipe`：食指中指向下滑出主選單的清脆玻璃／金屬滑動音
- `ui-button-click` / `ui-confirm` / `ui-cancel`：簡潔、極具辨識度的半透明選單點擊音
- `ui-hp-warning`：HP 跌入紅區（< 20%）時的低沉心跳／警示脈動
- `sys-level-up` / `sys-skill-unlock`：升級與劍技解鎖的微光和弦
- `sys-safe-zone-block`：安全圈內防犯罪代碼彈開攻擊的紫色光牆共振音
- `sys-teleport-gate`：轉移門啟動與穿越的高頻空間震鳴
- `sys-polygon-shatter`：怪物／角色 HP 歸零化為多邊形碎片的清脆晶體碎裂聲

## 2. 戰鬥與劍技物理音（Combat & Weapon Foley）
- `combat-skill-charge`：劍技預備姿勢觸發時的系統能量蓄勢高頻光效音
- `combat-slash-steel` / `combat-thrust-rapier` / `combat-impact-blunt`：不同兵器破空與命中聲
- `combat-parry-clang`：刀劍精準彈反（Parry）的清亮鋼鐵撞擊與火花聲
- `combat-guard-break`：盾牌防禦崩解的沉重震裂聲
- `combat-weapon-break`：武器耐久歸零斷裂碎毀聲
- `combat-switch-dash`：高速滑步切換站位（Switch）的衣擺與急煞摩擦聲

## 3. 道具、結晶與生活技音（Items & Life Skills）
- `item-crystal-shatter`：捏碎回復／解毒／轉移結晶的晶脆爆裂聲
- `craft-anvil-strike` / `craft-quench-steam`：鍛造打鐵與淬火白煙嘶鳴
- `craft-cooking-sizzle`：料理煎烤與切菜聲

## 4. 全感官通用材質腳步聲（Footsteps Matrix）
對接各層 `environment.yaml` 的 `tactile_surfaces`：
- 青石板／花崗岩、木棧道（含吊橋吱嘎）、乾燥草地、潮濕腐葉泥地、淺水／運河石階、冰岩／積雪、金屬鋼桁架（空心迴響）。
