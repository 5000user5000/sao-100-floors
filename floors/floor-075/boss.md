---
floor: 75
boss_id: "boss-floor-075"
name_zh: "骸骨獵殺者"
name_en: "The Skull Reaper"
hp_bars: 5
archetype: "巨獸 / 骸骨蜈蚣型四分之一里程碑 Boss"
recommended_raid_size: 32
weaknesses: ["側腹體節關節（本計畫原創提案）", "鐮刀臂格擋後的僵直窗口（本計畫原創提案）"]
last_attack_bonus: "原作未明（本計畫原創提案：骸骨鐮刃碎片，鍛造素材）"
ai_assisted: true
ai_role: "AI 查證原作 Boss 設定並協助整理機制與戰術，待人類逐字審校"
human_curator: "@roblox01011"
---

# 👹 Boss 檔案：骸骨獵殺者（The Skull Reaper）

> 門在身後消失，結晶全部失效，房間裡一開始什麼都沒有——然後天花板上傳來蛇一樣的骨節摩擦聲。它不是走進來的，它是從上面掉下來的。

## 考據分層

| 分層 | 內容 |
|:--- |:--- |
| **原作正典** | 名稱與外觀（骸骨蜈蚣、細長頭骨、紅色發光眼、骨製鐮刀臂與步足）；四分之一里程碑 Boss（每 25 層）；5 條 HP；移動極快；70 層起不規則索敵（無視舉盾者轉打他人）；單擊可殺高階玩家、需多人合力才能擋下一隻鐮刀臂；自天花板降下開場；尾部橫掃；Boss 房結晶無效化＋自動封閉無法撤退；偵查隊 10 人全滅、正式攻略 32 人、戰死 14 人、2024-11-07 擊破；場地為大型平台＋周邊小平台、艾恩葛朗特篇最大 |
| **原作未明** | LA 獎勵、掉落物清單、弱點屬性、各招式正式名稱與數值、體長等精確尺寸（小說敘述為約十公尺級，僅作氛圍參考，不作規格） |
| **本計畫原創** | 下列招式命名、階段劃分、前搖秒數、弱點與 LA 提案、再演模式的平衡調整。原創機制遵守計畫紅線：秒殺技必有 ≥0.8 秒前搖、必有 Switch 窗口——但**史實再演模式不適用此紅線美化**，見第 4 節 |

來源：[SAO Wiki「The Skull Reaper」](https://swordartonline.fandom.com/wiki/The_Skull_Reaper)、[SAO Wiki「Boss」](https://swordartonline.fandom.com/wiki/Boss)、[SAO Wiki「Sword Art Online Episode 13」](https://swordartonline.fandom.com/wiki/Sword_Art_Online_Episode_13)

### 與計畫曲線的偏離說明

`systems/progression-curve.yaml` Act VII 基準為 Boss 7–8 條 HP、攻略 42–48 人；原作明載本 Boss 為 **5 條 HP、32 人攻略**。本層為原著錨點，正典優先，不為對齊曲線改寫史實。其難度定位來自傷害與機制（單擊致命、不規則索敵、封閉無撤退），而非血量。

## 1. 外觀與登場演出（Visual & Entrance）

- **外觀**：巨大骸骨蜈蚣，頭部為細長扭曲的頭骨、眼窩中紅光閃爍，下顎布滿尖牙；多節體節兩側伸出骨製步足，頭骨兩側有一對巨大的鐮刀狀骨臂，刃長約一人高。全身骨骼（臂、足、肋骨）皆如鐮刀。
- **登場**：攻略隊全員入房後，入口關閉並消失；房內起初不見 Boss，亞絲娜先聽見上方蛇一般的骨節聲，Boss 隨即自天花板降下，落地第一擊即擊殺玩家。開場的恐怖來自「先聽見、後看見」與「門已經不在了」。
- **本計畫演出規格**：入房後保留數秒全黑與骨節摩擦的空間音效，紅光眼窩是第一個視覺錨點；不加 BGM 前奏，讓玩家先聽見自己的呼吸與裝備摩擦聲。

## 2. 戰鬥場地與環境互動（Arena Mechanics）

- **結晶無效化**：74、75 層 Boss 房皆為結晶無效化區域，轉移與回復結晶不可用。補給只能靠藥水與事前檢整（見支線《五分鐘的門》與 NPC 瑪蓮）。
- **封閉無撤退**：75 層 Boss 房在玩家進入後自動封閉，門消失，無法開門撤退。偵查隊事件（先入 10 人被封、5 分鐘後門重開時人與 Boss 皆消失）是此機制的史實證明。
- **場地尺規**：大型中央平台與周邊多個小平台，規模為艾恩葛朗特篇最大；平台高低差與邊緣落點的精確尺寸原作未明，本計畫不編造數字，僅要求設計上保留「鐮刀橫掃覆蓋中央、尾掃覆蓋側翼、小平台為重整點但非安全區」的拓撲。
- **天花板**：Boss 能攀附天花板並自上方降下，開場與轉階段皆須抬頭警戒——這是本房間與其他 Boss 房最大的空間差異。

## 3. 階段機制與技能表（Phases & Move Set）

以下招式**行為**皆有正典依據（鐮刀橫掃、雙鐮交替、尾掃、高速移動、不規則轉火），**名稱與前搖秒數為本計畫原創規格**，供再演／遊戲化實作使用。

### Phase 1（HP 100% ～ 60%：天降與立威）

| 招式名稱（原創命名） | 行為依據 | 前搖徵兆（原創規格） | 應對解法 |
|:--- |:--- |:--- |:--- |
| 天花板墜擊 | 自天花板降下、落地擊殺 | 骨節摩擦聲由遠而近、灰塵自天花板落下，≥1.2 秒 | 聽聲散開，禁止在落點正下方集結；入房站位即第一道考題 |
| 雙鐮橫掃 | 巨大骨鐮橫掃、一擊致命 | 鐮刀臂高舉、骨節逐節繃緊的連續脆響，≥0.8 秒 | 雙人以上合力格擋一臂，另一臂由第二組接，側翼組趁僵直 Switch 輸出 |
| 不規則轉火 | 無視舉盾者、轉打他人 | 頭骨轉向與紅光視線偏移（視覺提示，原創） | 坦克仇恨不可靠；全員保持可格擋姿態，脆皮站位不貼鐮刀弧線 |

### Phase 2（HP 60% ～ 25%：體節壓制）

| 招式名稱（原創命名） | 行為依據 | 前搖徵兆（原創規格） | 應對解法 |
|:--- |:--- |:--- |:--- |
| 尾部橫掃 | 尾巴橫掃擊殺側翼玩家、傷及艾基爾 | 後段體節先向內收縮、步足刮地聲，≥0.8 秒 | 側翼輸出組聽聲後撤，禁止全員擠同一側；左右兩翼輪替 Switch |
| 高速穿場 | 移動極快、難以迴避 | 步足聲由密轉疏、身體壓低，≥0.8 秒 | 沿平台邊緣橫移而非直線逃跑；穿場路徑上的人以格擋卸力，不硬接 |
| 雙鐮交替壓制 | 一臂壓制舉盾者、另一臂攻擊旁人 | 雙臂一高一低的預備姿態（視覺提示，原創） | 三人組分工 |

### Phase 3（HP 25% ～ 0%：最後一條血）

- 不新增原作沒有的變身或武器切換；壓力來自節奏加快與容錯歸零：封閉、無結晶、單擊致命三者疊加，最後一條血的每一次 Switch 都是拿命換的。
- 本計畫原創規格：此階段骨節脆響的音高逐漸升高作為聽覺進度提示（聯動 `audio.md`），不改變 Boss 行為模式，避免「情報差」變成無預警秒殺。

## 4. 攻略組經典戰術與翻車點

- **史實戰法**：希茲克利夫以盾擋一隻鐮刀臂，桐人與亞絲娜合力擋另一隻，三人牽制正面，其餘玩家攻擊側腹；克萊因、艾基爾等人在側翼輸出。代價是 14 人戰死——這是史實，不是「打法錯誤」。
- **翻車點**：① 入房後集結不散，被天降第一擊打穿；② 以為舉盾拉得住仇恨，被轉火秒殺旁人；③ 以為能開門或用結晶撤退——門會消失，結晶無效；④ 側翼全擠一側，被尾掃一鍋端。
- **雙軌模式**：
- **史實再演模式**：32 人、5 條 HP、封閉＋結晶無效、單擊致命，完整還原 2024-11-07 的條件；不保證可通關，不美化傷亡。
- **共創演練模式**：可依 Act VII 曲線擴編人數、加入明確前搖與 Switch 窗口供練習，但必須在介面與文件標註「原創調整，非史實」。

## 5. 掉落物與 LA 獎勵

- **原作未明**：骸骨獵殺者的掉落物與 Last Attack Bonus 在原作中沒有記載，本文件不編造「原作掉落」。
- **本計畫原創提案**：常規掉落「骸骨重甲片」（Act VII 曲線素材）、「鐮刃骨片」；LA 獎勵提案「骸骨鐮刃碎片」——鍛造素材而非成品武器，成品階梯不超過結晶龍鋼／星塵合金標準（遵守曲線 `max_weapon_tier_leap: 1`）。
- **戰後事件**：Boss 擊破不是本層的結尾。身分揭露、麻痺全場、最終決鬥與遊戲攻略完成皆發生於此房間，詳見 README 考據分層表；本計畫不把決鬥做成可重玩的 Boss 戰，以免把正典結局遊戲化消費。

## 深化 v2：幀數據與引擎規格【本計畫原創規格】

> 正典事實不動：5 條 HP、反結晶區域、房間封鎖、速度極快可一擊致命、索敵不規則。以下招式幀數據為本計畫原創的引擎規格，傷害倍率以 Lv.93 玩家 HP 約 18,733 為校準基準；所有大招前搖 ≥0.8 秒，保留可讀性（正典的「快」表現為位移與索敵，不表現為無預警秒殺）。

- 場地：Boss 房直徑 44 m、挑高 20 m（≥40 m / ≥18 m 基準），zone tag `anti_crystal_zone`；入口封鎖為正典事件，引擎以 `room_sealed: true` 標記。
- Switch 窗口：鐮刀臂格擋成功後 Boss 僵直 1,200 ms，為 Switch 輪替窗口；情報員以手勢/短喊報窗口，AI 夥伴（NPC 五類之 5）依仇恨表自動補位。

```json
{
  "boss_id": "boss-floor-075",
  "hp_bars": 5,
  "hp_bars_note": "canon value; below Act VII generic band 7-8 by design",
  "raid_size": 32,
  "zone_tags": ["labyrinth", "anti_crystal_zone"],
  "arena": { "diameter_m": 44, "ceiling_height_m": 20, "room_sealed": true },
  "moves": [
    {
      "move_id": "skull-reaper-scythe-sweep",
      "pre_motion_ms": 900,
      "post_motion_delay_ms": 1200,
      "switch_window_ms": 1200,
      "hits": [
        { "at_ms": 950, "damage_mult": 2.6, "damage_type": "slash", "root_impulse": [0, 0, 3.2], "hitbox": "arc_horizontal_wide", "hitstop_ms": 70 }
      ]
    },
    {
      "move_id": "skull-reaper-ceiling-drop",
      "pre_motion_ms": 1100,
      "post_motion_delay_ms": 1500,
      "switch_window_ms": 1500,
      "hits": [
        { "at_ms": 1150, "damage_mult": 3.4, "damage_type": "pierce", "root_impulse": [0, -2.0, 0], "hitbox": "circle_r6m", "hitstop_ms": 90 }
      ]
    },
    {
      "move_id": "skull-reaper-tail-lash",
      "pre_motion_ms": 800,
      "post_motion_delay_ms": 900,
      "switch_window_ms": 900,
      "hits": [
        { "at_ms": 830, "damage_mult": 1.9, "damage_type": "slash", "root_impulse": [1.8, 0, 0], "hitbox": "arc_rear_180", "hitstop_ms": 50 }
      ]
    }
  ],
  "sword_skill_reference": {
    "note": "玩家劍技幀表範例（無魔法，系統輔助＋硬直）",
    "skill_id": "sword-vertical-square",
    "weapon_type": "one_handed_sword",
    "required_proficiency": 200,
    "trail_color": "#60C8FF",
    "pre_motion_ms": 220,
    "post_motion_delay_ms": 620,
    "hits": [
      { "at_ms": 260, "damage_mult": 1.15, "damage_type": "slash", "root_impulse": [0, 0, 1.8], "hitbox": "arc_vertical_up", "hitstop_ms": 35 },
      { "at_ms": 430, "damage_mult": 1.15, "damage_type": "slash", "root_impulse": [0, 0, 1.2], "hitbox": "arc_horizontal_r", "hitstop_ms": 35 },
      { "at_ms": 610, "damage_mult": 1.25, "damage_type": "slash", "root_impulse": [0, 0, 1.2], "hitbox": "arc_vertical_dn", "hitstop_ms": 40 },
      { "at_ms": 820, "damage_mult": 1.65, "damage_type": "slash", "root_impulse": [0, 0, 2.4], "hitbox": "arc_horizontal_l", "hitstop_ms": 65 }
    ]
  }
}
```

### 傷害百分比校準【本計畫原創規格】
- 以 Lv.95 / HP 19,199 為基準：鐮刀橫掃（damage_mult 2.6）未格擋約 35–45% HP；穹頂墜落（3.4）落點約 50–60%；尾擊（1.9）約 25–30%。格擋成功大幅減傷並開啟 Switch 窗口；正典「一擊致命」對應未格擋＋低 HP 或連續命中情境，不做無預警秒殺。

## 深化 v3：Boss 傷害 %HP 參數塊（reference-pack-3 §6）【本計畫原創規格】

> 分母＝同層合格裝備最大 HP（Lv.95 約 19,199），減傷前。四分之一層 Boss 依正典錨轉譯：鐮擊非坦 ≥100%、坦未格擋 70–100%、合擋分攤每人 30–50%（正典：一擊殺部分高階玩家、多人合擋一鐮）。telegraph 秒數與 enrage 正典查無，標設計參考。

```yaml
boss_damage_pct_hp:
  denominator: "same-floor geared max HP (Lv.95 ≈ 19199), pre-mitigation"
  auto_attack: {tank: 0.05-0.12, non_tank: 0.15-0.30}
  scythe_sweep: {tank_unmitigated: 0.70-1.00, non_tank: ">=1.0", shared_block_each: 0.30-0.50}
  ceiling_drop: {in_circle: 0.50-0.60, edge: 0.20-0.35}
  tail_lash: {tank: 0.25-0.35, non_tank: 0.40-0.60}
  raidwide: 0.25-0.40
  mechanic_fail: 0.50-1.00
  telegraph_s: {light: 0.3-0.6, heavy: 1.0-1.5, arena: 2.5-4.0, recovery: 0.5-1.0}
  enrage: {type: soft, per_hp_bar: "+10-15% dmg/atk_speed"}  # 正典查無，設計參考
```
