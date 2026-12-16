# 第 28 層道具：狼之原素材與「逆鬃」（v0.1）

> 全部為【本計畫原創】。AI-assisted（Claude），待層主 @clktease 逐字審校。
> 規格依 [`systems/items/README.md`](../../../systems/items/README.md)、[`WEAPONS_AND_GEAR_SPEC.md`](../../../systems/items/WEAPONS_AND_GEAR_SPEC.md)、[`templates/item-template.md`](../../../templates/item-template.md) 與 [`progression-curve.yaml`](../../../systems/progression-curve.yaml) 的 Act III（黑岩鋼／銀紋合金）階梯。

## 設計原則

1. **蒐集本身就是跟狼群的拉鋸**：素材不是撿來的。打狼會累積戰鬥嗅跡；兩種採集點一個在落雷點、一個要站著刮很久，採集時嗅跡漲得比走草地還快。想安全採礦，就得趁暴風雨嗅跡歸零的時候去，但那時黑岩高點會落雷。
2. **種類少、用途明確**：只有 4 種素材，全部只用在一把武器（以及本層既有的黑岩鋼裝備），不做蒐集清單膨脹。
3. **物理特化、不越階**：武器「逆鬃」是黑岩鋼單手直劍，屬 Act III 標準階梯（`max_weapon_tier_leap: 1` 以內）；對狼加成寫成倒齒刃的物理效果，沒有元素、沒有新劍技、沒有全服唯一技能。
4. **不是必刷**：守層 Boss 朔牙沒有這把劍一樣打得過，有了會短一些、窗口寬一些。
5. **鍛造師署名**：逆鬃只由黑岩鍛冶場的托爾格打造，刀根刻「TORG・黑岩」。

## 素材與武器索引

| 檔案 | 名稱 | 類別 | 稀有度 | 來源 |
|:--- |:--- |:--- |:--- |:--- |
| [`item-f028-blood-wolf-hide.md`](./item-f028-blood-wolf-hide.md) | 血狼硬皮 | 素材（皮革） | Common | 血狼 65%、血狼首領必掉 ×2 |
| [`item-f028-wolf-king-fang.md`](./item-f028-wolf-king-fang.md) | 狼王利齒 | 素材（牙骨） | Rare | 血狼首領必掉 ×2（50% 第 3 顆）、血狼 15%；朔牙常規掉落 ×2–3 |
| [`item-f028-blackrock-heavy-iron.md`](./item-f028-blackrock-heavy-iron.md) | 黑岩重鐵 | 素材（礦石） | Uncommon | 四座黑岩高點的落石堆（採集）；朔牙常規掉落 ×4–6 |
| [`item-f028-mist-cedar-resin.md`](./item-f028-mist-cedar-resin.md) | 霧杉樹脂 | 素材（樹脂） | Uncommon | 林緣被雷劈開的老霧杉（採集）；霧杉湖伐木營時價收購 |
| [`item-f028-counter-mane.md`](./item-f028-counter-mane.md) | 逆鬃 | 武器（單手直劍） | Rare | 黑岩鍛冶場・托爾格鍛造 |

狼王利齒、黑岩重鐵是 `progression-curve.yaml` Act III 列名的關鍵素材，本檔只補上取得方式與用途；血狼硬皮與霧杉樹脂是本層新增。

## 機讀資料

```yaml
f028_items:
  version: "0.1"
  drops:                      # 擊倒時擲骰；數量為整數
    blood_wolf:        {hide: {chance: 0.65, qty: 1}, fang: {chance: 0.15, qty: 1}}
    blood_wolf_leader: {hide: {chance: 1.0, qty: 2}, fang: {chance: 1.0, qty: 2, bonus: {chance: 0.5, qty: 1}}}
    sakuga_boss:       {fang: {qty: [2, 3]}, heavy_iron: {qty: [4, 6]}}   # boss.md §5 既有
  gather_points:
    - id: "gp_f028_blackrock_scree"
      item: "heavy_iron"
      locations: "四座黑岩高點（暴風雨落雷點）腳下的落石堆"
      work_s: 3.0             # 站定敲礦；移動或被打就中斷
      yield: [2, 2]
      scent_per_s: 4          # 敲擊聲與汗，比走草地 +1/s 快得多；暴風雨中嗅跡不累積（README §2）
      respawn_s: 300
      hazard: "暴風雨時是落雷點：落點白光 1.0 秒預警、5 m 內震倒 1.5 秒"
    - id: "gp_f028_split_cedar"
      item: "mist_cedar_resin"
      locations: "狼之原林緣三棵被雷劈開的老霧杉"
      work_s: 4.0
      yield: [1, 2]
      scent_per_s: 3          # 刮刀與新鮮樹脂味
      respawn_s: 300
  recipes:
    - id: "rcp_f028_counter_mane"
      smith: "char-f028-torg"
      output: "item-f028-counter-mane"
      inputs: {hide: 6, fang: 3, heavy_iron: 4, mist_cedar_resin: 2}
      fee_col: 2400           # 自備素材的工錢；成品不在店頭販售
  expected_effort:            # 期望值，供平衡檢查
    wolves: "約 7 隻血狼＋ 1 隻血狼首領（首領給硬皮 2、利齒 2–3；血狼補硬皮 4、利齒 0–1）"
    gathers: "黑岩重鐵 2 次、霧杉樹脂 1–2 次"
    note: "首領有一半機率直接給齊 3 顆利齒；否則靠血狼 15% 補 1 顆（期望約 7 隻）"
```
