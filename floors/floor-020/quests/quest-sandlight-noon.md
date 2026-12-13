---
quest_id: "quest-f020-sandlight-noon"
floor: 20
strata_act: 2
title_zh: "砂光村的正午"
title_en: "Noon at Sandlight Village"
quest_type: "支線任務"
estimated_duration_min: 45
cross_floor_thread: "雲帆商隊（水晶砂收購價與情報價格，僅建議接力點）"
prerequisites:
  - "抵達砂光村並與村長波菈對話（正午時段觸發最佳，其他時段接取則等待至正午）"
  - "建議等級 Lv.32–35"
world_flags_set:
  - "flag_f020_sandlight_shade_shelter"
  - "flag_f020_sandfield_spider_expansion"
  - "flag_f020_noel_price_up"
  - "flag_f020_sandlight_resolved"
ai_assisted: true
ai_workflow: "多代理編劇室：人類層主定解謎探索取向；編劇代理寫三解法狀態機；考據代理核對 Act II 經濟與生態鏈（巨蜥—伏蛛—石梟）；NPC 壓力測試代理檢查波菈/諾艾爾動機與定價邏輯；五感潤色代理對齊 environment.yaml 正午熱壓參數"
human_curator: "@SYZBZ"
---

# 📜 劇本與任務：砂光村的正午

> 採集隊被堵在砂場中央，遮陽布破了，正午還有半個時段。救人有三種方法，每一種都要付帳，只是帳單寄到不同的地方。

## 1. 劇情核心與情感張力（Synopsis & Stakes）

砂光村的採集隊在正午下砂場篩水晶砂——那時砂粒受熱膨脹、最容易篩出完整晶粒，是全村的生計窗口。日照巨蜥群（Lv.32）爬上沉積帶曬背，撕破了採集隊的遮陽布，把人堵在砂場中央的窄影裡；正午熱浪（31–36°C）下，熱壓累積速度是全層最快，撐不過整個正午時段。村長波菈不求玩家「殺光怪物」，她求的是把人帶回來、且不要把村子的明天一起賠掉：巨蜥的排泄物是水晶砂沉積的來源之一，殺光牠們等於斷了砂源；不殺，領地真空又會招來影線伏蛛。資訊差在於玩家起初以為這是救援戰鬥任務，實際上是生態與經濟的取捨題——三種解法都救得到人，差別在後果由誰承擔、承擔多久。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）

- **觸發**：正午時段進入砂光村，村口補丁旗般的遮陽布在熱風裡拍打，波菈站在村口的窄影裡數人頭——出去七個，回來四個。其他時段接取時，波菈會說明採集隊下一個正午才下砂場，任務進入等待狀態，不鎖玩家行動。
- **感官開場（聯動 `environment.yaml`）**：正午色溫 5600–5900K、短影縮在石基下，砂場表面反射強光到刺眼，腳步陷進水晶砂約一公分、砂粒摩擦聲細碎；乾草與曬熱石灰的氣味混著解暑料理的酸香。玩家一踏出村口陰影，熱壓開始以正午速率累積（無遮蔽強光區每 10 秒 +1 層，上限 5 層；3 層起索敵距離 -20%）——任務用身體先教玩家「正午有多貴」，再讓波菈開口。
- **生態前提（不可違背）**：巨蜥正午曬背是體溫調節行為，不是襲擊；牠們堵路是因為砂場中央的沉積帶正是最佳曬背點。伏蛛是巨蜥幼體的獵食者，夜幕石梟是伏蛛唯一天敵——任何解法的後果都沿這條鏈傳播。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）

### 第一幕：數人頭

波菈說明狀況並給出村子的底線：「人要回來，砂源不能斷，蛛巢不能進村。」三句話對應三種解法的各自風險，她不替玩家選。玩家可先去砂場邊緣偵查（熱壓照常累積，偵查本身有成本），確認採集隊位置、巨蜥數量與遮陽布破損程度。

### 第二幕：三種解法（擇一執行，可中途放棄改選，但已付成本不退）

- **分支 A（武力清場）**：直接殺進砂場清掉巨蜥群。最快，採集隊立刻脫困。代價寫入生態鏈：巨蜥領地空出來後，影線伏蛛在下一個晨影時段擴張到砂場邊緣，`flag_f020_sandfield_spider_expansion: true`，砂光村採集委託報酬下降 20%，持續到有人（玩家或後續任務）清掉蛛巢；且巨蜥排泄物減少使水晶砂沉積放緩，村長後續對話會提到「今年砂變薄了」。波菈的反應是先道謝、再嘆氣——她不怪玩家，她算的是明天的帳。
- **分支 B（情報撤離）**：向子午營情報商諾艾爾購買巨蜥曬背輪替表（1,500 Col），趁巨蜥換位曬另一側的空檔沿窄影把採集隊帶出來，不戰鬥。代價在人情帳：諾艾爾記住玩家「願意為時間付錢」，`flag_f020_noel_price_up: true`，之後他的路線情報對玩家漲價一成（與《曬不乾的信》的降價旗標互相抵銷，見該任務）。諾艾爾的定價邏輯自洽：他的情報價值等於省下的等待，買過一次的人證明了自己願意付。
- **分支 C（生活技遮陽棚）**：用防具皮革與草原纖維現場縫製臨時遮陽棚（需裁縫或鍛造熟練度達標，材料可向村子購買或自備），讓採集隊在原地撐到昏影。最慢，要守滿半個正午時段，期間玩家要在棚影與砂場之間輪替消熱壓、驅趕被棚影吸引來的伏蛛幼體。收穫最持久：村子把遮陽棚留作永久設施，`flag_f020_sandlight_shade_shelter: true`，砂光村新增遮陽休息點（正午時段村內耐力恢復速度提升），村長後續委託改為擴建遮陽棚。
- **失敗與重試**：採集隊熱壓撐滿不會死亡（熱壓不直接致死），但會昏厥倒地，救援難度上升（需背負移動，熱壓累積加倍）；玩家全滅或離開砂場過久，任務回到第一幕重新抉擇，已付的情報費與材料不退。設計上失敗的代價是時間與錢，不是人命——這一層的殘酷在排程，不在屠殺。

### 第三幕：回村結帳

採集隊回村後，波菈依解法給出不同反應與後續委託方向，獎勵發放。無論哪種解法，砂光村的正午鐘聲（石鐘敲兩聲）照常響起——村子的生活不因玩家的選擇停擺，只是形狀變了。

### 狀態機規格（State Machine）

```yaml
quest_state_machine:
  quest_id: "quest-f020-sandlight-noon"
  initial_state: "S0_available"
  variables:
    rescue_method: null        # force / intel / craft
    team_heat_pressure: 0      # 採集隊熱壓，滿5昏厥不死亡
    noel_price_modifier: 0     # 與 flag_f020_noel_price_down 抵銷，淨值 -0.1/0/+0.1
  states:
    - id: "S0_available"
      note: "波菈在村口數人頭；非正午接取進入等待"
    - id: "S1_briefing"
      note: "波菈說明底線：人回來、砂源不斷、蛛巢不進村；可偵查砂場"
    - id: "S2A_force_clear"
      note: "武力清掉巨蜥群"
    - id: "S2B_intel_evac"
      note: "購買曬背輪替表（1,500 Col），趁換位空檔撤離"
      requires: "支付 1,500 Col 至諾艾爾"
    - id: "S2C_craft_shelter"
      note: "縫製遮陽棚，守滿半個正午時段"
      requires: "裁縫或鍛造熟練度達標 + 防具皮革與草原纖維"
    - id: "S3_team_collapsed"
      note: "採集隊熱壓滿5昏厥：背負救援，熱壓累積加倍"
    - id: "S4_resolved"
      note: "採集隊回村，依解法寫入旗標與後續委託"
  transitions:
    - {from: "S0_available", to: "S1_briefing", when: "正午時段與波菈對話（或等待至正午）"}
    - {from: "S1_briefing", to: "S2A_force_clear", when: "選擇武力"}
    - {from: "S1_briefing", to: "S2B_intel_evac", when: "選擇情報並支付 1,500 Col", set_flag: "flag_f020_noel_price_up"}
    - {from: "S1_briefing", to: "S2C_craft_shelter", when: "選擇生活技且熟練度/材料齊備"}
    - {from: "S2A_force_clear", to: "S4_resolved", when: "巨蜥群清除、採集隊脫困", set_flag: "flag_f020_sandfield_spider_expansion", note: "下一個晨影伏蛛擴張，採集委託報酬 -20% 直到蛛巢清除"}
    - {from: "S2B_intel_evac", to: "S4_resolved", when: "於輪替空檔全員撤出砂場", note: "不戰鬥；諾艾爾情報對玩家 +10% 價格"}
    - {from: "S2C_craft_shelter", to: "S4_resolved", when: "撐至昏影時段開始", set_flag: "flag_f020_sandlight_shade_shelter", note: "遮陽棚成為永久設施，村內正午耐力恢復提升"}
    - {from: "S2A_force_clear", to: "S3_team_collapsed", when: "採集隊熱壓達5層"}
    - {from: "S2B_intel_evac", to: "S3_team_collapsed", when: "錯過輪替空檔且熱壓達5層"}
    - {from: "S2C_craft_shelter", to: "S3_team_collapsed", when: "遮陽棚未及時完成且熱壓達5層"}
    - {from: "S3_team_collapsed", to: "S4_resolved", when: "背負全員回村（熱壓累積加倍下完成）", note: "獎勵不變，波菈額外致謝對話"}
    - {from: "S3_team_collapsed", to: "S1_briefing", when: "玩家全滅或離開砂場過久", note: "已付情報費/材料不退"}
  failure_rules:
    - "熱壓不直接致死；失敗代價為時間、補給與已付成本"
    - "三種解法擇一結算旗標，中途改選以最終完成解法為準，已付成本不退"
```

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）

- **寫入狀態旗標**：
  - `flag_f020_sandlight_resolved: true`（任一解法完成）——波菈後續委託解鎖，砂光村 NPC 對玩家改稱「正午來的人」。
  - `flag_f020_sandfield_spider_expansion: true`（武力）——砂場邊緣晨影時段新增伏蛛巢穴事件，採集委託報酬 -20%，直到蛛巢被清除（可由玩家後續任務或石梟生態事件解除）。
  - `flag_f020_noel_price_up: true`（情報）——諾艾爾路線情報對玩家 +10%；與《曬不乾的信》的 `flag_f020_noel_price_down` 同時存在時淨值為 0，互相抵銷。
  - `flag_f020_sandlight_shade_shelter: true`（生活技）——砂光村新增永久遮陽休息點，正午村內耐力恢復速度提升，村長後續委託改為擴建遮陽棚。
- **合規獎勵**：4,500 Col、高空水晶砂 ×8、遮陽斗篷（耐熱防具，Act II 高碳鋼／峽谷精鋼階梯內的皮革防具，不超過該幕標準）。情報解法玩家實付 1,500 Col 情報費，淨收益較低但零戰鬥風險——帳算在明處。
- **跨層伏筆（建議接力點，不替他層定稿）**：水晶砂是跨層貿易素材，雲帆商隊長線可在此埋節點——砂光村產量變化（武力解法減產／遮陽棚解法增產）影響商隊在第 48–50 層工藝貿易走廊的收購價；情報價格的漲跌也可作為商隊「情報即商品」經濟史的一個小註腳。接力與否由該層層主決定。
