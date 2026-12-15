---
floor: 23
name_zh: "第 23 層：鍛冶橫丁與山茶花原"
name_en: "Floor 23: Forge Alley & Camellia Fields"
status: "review"
floor_keeper: "community-open"
pioneer_draft: "@roblox01011"
canon_anchor: false
diameter_km: 7.8
recommended_level: "37-40"
biome: "和風鍛冶街、山茶花原、黑岩丘陵與炭窯林"
ai_assisted: true
ai_role: "AI 協助整層擴寫（地圖、劇本、NPC、生態、Boss、環境與音樂規格），原創與非正史來源逐處標註"
human_curator: "@roblox01011"
---

# 第 23 層：鍛冶橫丁與山茶花原（Floor 23）

> 踏出轉移門，先聽見錘聲——不是一座工坊，是整條街上百座工坊的錘聲錯落成潮。空氣裡有炭火、淬火水汽與山茶花的淡香；街尾花原盡頭，黑岩丘陵上立著迷宮塔，塔身鉚接鋼柱在夕色裡反光。

## 0. 考據分層
| 分層 | 查證結果與採用方式 |
|:---|:---|
| 原作正典 | 主線小說／動畫／Progressive 未描寫第 23 層地貌、城鎮、NPC 或守層 Boss；本層不宣稱原著錨點，只採用全塔通則（無魔法、劍技 Switch、迷宮塔連接樓層）。 |
| 遊戲非正典（Integral Factor） | 23F 為日式風格城鎮、與莉茲貝特有關聯；野外區名 Ougahara、Kikoujou，迷宮守層 Boss 為 The Bloody Eyes，地城 Boss 為 Tsubaki the Blade Maiden。本層僅借用「和風鍛冶城鎮」主題、兩個英文區名與 Boss 英文名作非正史錨點並就地標註；等級、數值、劇情、Gale 武器不移植。莉茲貝特不製作成常駐 NPC（避免與原作事件衝突），僅以傳聞提及。 |
| 【本計畫原創】 | 中文地名「鍛冶橫丁／山茶花原」、全部 NPC、任務、怪物、機關、Boss 造型機制、物價與旗標。 |

## 0.1 上下層銜接
- **承第 22 層**（珊瑚村 Coral，層主 @skmcarmen，認領 Issue #34）：22 層是針葉木材與稀有淡水魚供應地（跨層長線二節點），其貢獻稿雲帆商隊湖產訂單旗標 `flag_f022_cloudsail_order_fulfilled` 為本層接口——本層鍛冶街的炭材、棧道木料與工坊伙食來自 22 層；22 層「攻略之後的生活」在本層轉成「生活玩家的手藝要供應前線」的壓力，情感上承接 Act III 日常與第 25 層慘劇的對照（不預寫 25 層內容）。
- **啟第 24 層**：24 層主城 Panareze 為大湖中央人造島、浮橋連接群島的湖沼層（原作錨點，本批同步製作中）；本層鍛冶成品（浮橋鐵件、船釘、防水工具）經商隊上送湖沼層，接口旗標 `flag_f023_forge_order_to_f024`，不替 24 層定其餘主題。
- **跨層長線**：長線二雲帆商隊（22 湖產→23 鍛冶→往 48 琳達斯工藝走廊方向）；長線一無名試作劍僅以刀紋傳聞氛圍呼應，不搶 F014／F033 節點。

## 1. 空間結構【本計畫原創；英文區名為 Integral Factor 非正史錨點】
- **主城：鍛冶橫丁（Forge Alley）**：轉移門在街口廣場，整條主街兩側皆工坊，依專長分段：刃物段、防具段、工具段、研磨段。旅店「炭火宿」一晚 480 Col（Act III 350–650 區間）。
- **衛星聚落一：炭窯村**（西北 2.3 km）：燒製針葉木炭（木材來自 22 層），窯煙是本層地標。
- **衛星聚落二：花原驛**（東南 2.6 km）：山茶花原邊的商隊驛站，雲帆商隊在此交接湖產與鍛冶成品。
- **野外：山茶花原（Ougahara）**〔區名非正史錨點；地形原創〕：花原下埋黑岩礦脈，採集點與花季綁定；**黑岩丘陵（Kikoujou）**〔同上〕：迷宮塔所在，黑岩重鐵產地。
- **迷宮區：血眼塔**（東 3.0 km）：塔內以淬火水槽與配重鍛錘機關為主（純機關、無魔法）；塔身外露鉚接鋼柱與外緣鋼鐵護欄，鋼鐵可見度約 25%（Act III）。
- **隱藏區域：廢窯夾層**：炭窯村舊窯下的檢修空間，藏鍛造圖紙與湖底銀沙沉積。

```text
[炭窯村] ──(炭道)──> [鍛冶橫丁・轉移門] ──(花原道)──> [花原驛] ──> [黑岩丘陵/血眼塔] ──> [Boss 房]
(西北 2.3km)              │                                    (東南 2.6km)        (東 3.0km)
                          └──(工坊後巷)──> [山茶花原・黑岩礦脈]
```

## 2. 核心劇本【本計畫原創】
- **主線《錘聲停下來的那天》**：前線訂單暴增、炭材供應卻斷續，鍛冶街第一次整街停錘。推進：查炭道（22 層木材與商隊班次）、穩花原礦脈（採集與怪物生態）、開血眼塔（配重鍛錘機關）。情感核心：生活玩家的手藝第一次被前線當成「戰力」催促，工匠們要在交期與品質之間選邊——為 Act III 後段的慘劇氛圍埋下「裝備來不及」的陰影，但不預寫其事件。
- 支線見 `quests/` 四篇。

## 3. NPC
見 `npcs/` 四篇（鍛冶師、炭窯頭、商隊交接人、研磨學徒），全為【本計畫原創】。

## 4. 生態與 Boss【本計畫原創；Boss 英文名為 Integral Factor 非正史錨點】
- 花原野豬（Lv.37）、黑岩掘鼠（Lv.38）、炭煙蝠（Lv.38–39）、淬火水蛇（Lv.39，菁英）。
- **守層 Boss：The Bloody Eyes（血眼獸）**〔名稱非正史錨點；造型機制原創〕，5 條血，推薦 36 人，見 [`boss.md`](./boss.md)。

## 5. 環境與音樂
見 [`environment.yaml`](./environment.yaml)、[`audio.md`](./audio.md)、[`rumors/canon-and-rumors.md`](./rumors/canon-and-rumors.md)。

## 6. 合規對照（聖經／清單 A–E 自查）【本計畫原創規格】
- **分級**：Act III（F021–030）Signature 特色層——單一記憶點「百錘成潮、停錘成寂」＋反轉 Boss（獨眼開閉窗口）＋完整 environment.yaml；直徑 7.8 km、鋼鐵可見度約 25%。
- **美術尺規**（ART_DIRECTION_BIBLE）：1 unit=1 m、Y-up；角色 7.2–7.5 頭身（男 1.72 m／女 1.62 m、眼高 1.58 m）；工坊門框 2.3×1.3 m；迷宮走廊寬 ≥3.6 m；Boss 房直徑 46 m、挑高 20 m（≥40 m／≥18 m）；日系半寫實電影級 3D、環境 PBR 寫實、Albedo 禁純黑 #000000／純白 #FFFFFF（#14161A–#EBE7DF）、色溫 5700K（正午）→2800K（黃昏）平緩過渡；AI 概念圖 Prompt 須加畫風鎖定詞（no cartoon cel-shading / no low-poly / no neon）。
- **數值對照**（CORE_MECHANICS_SPEC 公式）：`HP_Max(Lv)=round(250+(Lv-1)*140+(Lv-1)^1.52*5.8)`、`EXP_to_Next(Lv)=round(120*Lv^1.85)`。

| Lv | HP_Max | EXP_to_Next |
|---:|---:|---:|
| 37 | 6636 | 95577 |
| 38 | 6833 | 100411 |
| 39 | 7031 | 105354 |
| 40 | 7230 | 110406 |

  野外怪 Lv.37–39 與推薦等級差 ≤3，無經驗衰減疑慮（低 8 級以上才衰減至 10%）；素材針葉硬木／黑岩重鐵／湖底銀沙屬 Act III，不越幕；旅店 480 Col 在 Act III 350–650 區間。
- **劍技 Frame Data**（LA《落花鍛》）：`{skill_id: skill-f023-camellia-forge, weapon_type: one_hand_sword, required_proficiency: 350, trail_color: "青藍銀白", pre_motion_ms: 320, post_motion_delay_ms: 900, hits: [{at_ms: 0, damage_mult: 1.15, damage_type: slash}, {at_ms: 420, damage_mult: 1.30, damage_type: slash}], hitstop_ms: 55}`；硬直 0.9 s 在 0.4–1.8 s 規範內，無冷卻條（平衡靠硬直），不新增 Unique Skill。
- **Zone tags**：鍛冶橫丁／炭窯村／花原驛 = `safe_zone`；山茶花原／黑岩丘陵 = `field`；血眼塔 = `labyrinth`（非 anti_crystal_zone，結晶可用；語音指令、目的地須已去過）。
- **Tech 段**（TECH_STACK_AND_ENGINE_MANUAL）：Three.js WebGPURenderer + TSL（降級 WebGL2）；Rapier3D WASM 物理讀 environment.yaml friction（0.60–0.78）；TypeScript + Vite；Tripo3D/Meshy 建模 → 減面 → Mixamo 綁骨 → gltf-transform → .glb（Boss 2–5 MB、外部託管 manifest 登記，不直接 commit 大模型）；Web Audio HRTF 讀 spatial_acoustics，引用既有 SFX ID `craft-anvil-strike`／`craft-quench-steam`／`combat-switch-dash` 與 BGM ID `bgm-teleport-plaza`／`bgm-boss-cleared`；單層 Draw Calls <120、目標 60 fps、換層 dispose；world_flags 可存檔（save-schema）。
- **六維自評**（NARRATIVE_CRAFT_STANDARD）：十幕契合 17/20、五感物理 16/20、劇情張力 15/20、互動可玩 12/15、跨層伏筆 13/15、零水文 8/10，合計 **81/100**（Signature 層密度；深化目標補主線長劇本與劍技表）。
- **統一經濟規格**【本計畫原創】：Act III 旅店中位價 500 Col（350–650 帶）；本層主線總收入 ≈ 旅館中位價 ×50 ≈ 25,000 Col（任務獎勵＋野外掉落換算），支線單筆 2,000–6,000 Col、修理費約 1–2 單位（500–1,000 Col）、餐食約 0.2–0.3 單位。
- **Boss 傷害規格（玩家 HP %）**【本計畫原創】：以 Lv.38 HP 6,833 為基準——普通爪擊 8–12%（約 550–820）、落錘衝擊波 15–20%（約 1,025–1,367）、血眼凝視（前搖 ≥0.8s）25–30%（約 1,708–2,050，非秒殺）、閉眼狂怒連掃每段 10–14%；必留 Switch 窗口，坦克輪替與回復結晶節奏據此校準。
- **物價口徑**（reference-pack-3 §0）【本計畫原創】：基礎消耗品守正典固定價（黑麵包 1 Cor）；服務價 +1.8%/層、適正裝備 +3.5%/層，幕邊界跳漲 ≤15%；`base_col(23)=30×1.035^22≈64 Col`（單怪基礎收入錨）；faucet/sink 1.05–1.15。等級帶與 22/24 層重疊 ≥40%（本層 37–40）。
- **Boss 傷害參數塊**（reference-pack-3 §6.4，分母＝同層合格裝備最大 HP、減傷前）【本計畫原創】：
```yaml
boss_damage_pct_hp:
  auto_attack: {tank: 0.05-0.12, non_tank: 0.15-0.30}
  raidwide: 0.25-0.40
  tankbuster_unmitigated: {tank: 0.70-0.95, non_tank: ">=1.0"}
  mechanic_fail: 0.50-1.00
  telegraph_s: {light: 0.3-0.6, heavy: 1.0-1.5, arena: 2.5-4.0, recovery: 0.5-1.0}
  enrage: {type: soft, per_hp_bar: "+10-15% dmg/atk_speed"}
```
- **跨層接口正式 id**：23→24 接口旗標正式 id 為 `flag_f023_forge_order_to_f024`（本層產出端定義，24 層消費端引用此 id，勿另造新名）；22→23 消費 `flag_f022_cloudsail_order_fulfilled`。
- **LA 與劍技同源**：LA 山茶花刃（Camellia Edge）與劍技《落花鍛》（skill-f023-camellia-forge，2 連擊、單手直劍）同源——刃身山茶花紋即《落花鍛》第二擊落點軌跡，持刃者施展該技時花紋沿軌跡亮起【本計畫原創】。
- **地名對外接口**：鍛冶橫丁（Forge Alley）為本層主城正式名；下層方向商隊路線經珊瑚村（22 層 Coral）針葉木與湖產上送，上層方向鍛冶成品送往 Panareze（24 層）湖沼群島，相鄰層傳聞引用本層時請用「鍛冶橫丁」。

## 深化 v2 大包（合併後深耕）
- 新增主線戰役《錘聲停下來的那天》（雙解法有代價、狀態機）、LA 道具登記 `items/la-camellia-edge.md`、英文版 `README.en.md`，與既有 design-spec.yaml／frame-data.json／NPC 作息知識三級合併為整層深化大包一次送審。
- 六維自評（深化後）：十幕 19/20、五感 18/20、張力 18/20、互動 14/15、跨層 14/15、零水文 9/10，合計 **92/100**（95+ 待概念圖與配樂 demo 補齊後再評，不灌水）。
