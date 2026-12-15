---
floor: 23
boss_id: "boss-floor-023"
name_zh: "血眼獸"
name_en: "The Bloody Eyes"
hp_bars: 5
archetype: "巨型獨眼獸（名稱為 Integral Factor 非正史錨點） / 鍛錘機關與淬火蒸汽（機制原創）"
recommended_raid_size: 36
weaknesses: ["獨眼（張開時）", "前肢關節", "淬火蒸汽後的背甲裂紋"]
last_attack_bonus: "山茶花刃（Camellia Edge）"
ai_assisted: true
ai_role: "AI 協助設計 Boss 階段機制與數值表，經層主方向整合"
human_curator: "@roblox01011"
---

# 👹 Boss 檔案：The Bloody Eyes（血眼獸）

> 考據：The Bloody Eyes 為 Integral Factor 23F 迷宮守層 Boss 名（非正史）；原作未描寫本層 Boss。以下造型、機制、掉落全為【本計畫原創】，「血眼獸」為本計畫譯名。

## 1. 外觀與登場【本計畫原創】
肩高約 4.2 m 的巨型獨眼獸，獨眼佔頭部大半、眼瞼如鍛鐵甲片；背甲嵌黑岩礦片。登場時 Boss 房四座配重鍛錘依序落下，錘聲即全場節奏語言——與鍛冶街錘聲同一套聽覺母題。

## 2. 場地與數值表（引擎可載入規格）【本計畫原創】
```yaml
arena:
  shape: circle
  diameter_m: 46
  steel_anchor: central_riveted_pillar
  mechanisms:
    - {id: drop_hammers, count: 4, cycle_s: 12, telegraph_s: 1.5, effect: "落點鈍擊；命中 Boss 背甲造成裂紋層數"}
    - {id: quench_troughs, count: 2, effect: "引 Boss 踏入水槽產生蒸汽遮蔽，獨眼被迫閉合 4 秒（Switch 窗口）"}
boss:
  hp_bars: 5
  recommended_level: [37, 40]
  raid_size: [30, 42]
  phases:
    - {id: p1, hp_range: [1.00, 0.60], name: "睜眼", eye_open_ratio: 0.7}
    - {id: p2, hp_range: [0.60, 0.25], name: "血眼", eye_open_ratio: 0.4, note: "眼瞼甲片半閉，獨眼窗口縮短；鍛錘週期加速"}
    - {id: p3, hp_range: [0.25, 0.00], name: "閉眼狂怒", eye_open_ratio: 0.15, note: "靠聽聲衝撞；引導撞柱/入水槽為主要窗口"}
  guardrails:
    no_instant_kill_without_telegraph: true
    telegraph_min_s: 0.8
    mandatory_switch_window: true
```

## 3. 招式表【本計畫原創】
| 招式 | 前搖 | 應對 |
|:---|:---|:---|
| 獨眼凝視衝撞 | 獨眼鎖定一人、眼瞼全開 1.4 秒 | 被鎖定者橫移至鍛錘落點或水槽邊，引導衝撞機關 |
| 甲片橫掃 | 頭部壓低、甲片摩擦聲 1.2 秒 | 跳躍或退至鋼柱後；掃空後前肢關節暴露 3 秒 |
| 蒸汽盲區（P2+） | 踏入水槽後蒸汽噴起 | 全隊收攏聽錘聲節奏，獨眼閉合 4 秒集火背甲裂紋 |
| 聽聲連撞（P3） | 三次短促噴鼻 | 保持靜默走位（不跑跳），第三撞必撞中央鋼柱、暈眩 5 秒（LA 窗口） |

## 4. 分工與翻車點【本計畫原創】
36 人：坦組 6、Switch 輸出 12、機關組 8（鍛錘／水槽）、情報組 4（報獨眼開閉與錘聲週期）、預備 6。翻車點：P2 仍追獨眼窗口忽略背甲裂紋；P3 全隊跑動引來連撞；機關組去打 Boss 無人引導衝撞。

## 5. 掉落【本計畫原創】
常規：黑岩重鐵 ×4–6、湖底銀沙 ×2–4、針葉硬木炭 ×3–5、血眼甲片 ×1–2。
**LA：山茶花刃（Camellia Edge）**——單手直劍，刃紋如花瓣，專屬劍技《落花鍛》為下劈接橫斬二連擊（冷卻 14 秒），命中機關弱點時第二擊硬直減半；無投射劍氣、無元素，強度在 Act III 階梯內。
