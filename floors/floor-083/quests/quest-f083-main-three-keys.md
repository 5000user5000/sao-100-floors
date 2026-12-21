---
quest_id: "quest-f083-main-three-keys"
floor: 83
strata_act: 8
title_zh: "三把就夠"
title_en: "Three Keys Are Enough"
quest_type: "主線戰役"
estimated_duration_min: 150
recommended_level: "104-107"
cross_floor_thread: "雲帆商隊（長線二）"
prerequisites: []
world_flags_set:
  - "flag_f083_tally_registered"
  - "flag_f083_oren_debt_paid"
  - "flag_f083_maeve_key_lent"
  - "flag_f083_clutch_keeper"
  - "flag_f083_ivy_relented"
  - "flag_f083_forged_key_found"
  - "flag_f083_forged_key_exposed"
  - "flag_f083_wardens_turned"
  - "flag_f083_tower_lockout"
  - "flag_f083_gate_opened"
ai_assisted: true
ai_role: "AI 協助撰寫劇本與狀態機初稿，經層主審校"
human_curator: "@sanxian-4348"
---

# 📜 主線：三把就夠（Three Keys Are Enough）

## 1. 劇情核心與情感張力
千鎖塔頂的五孔閘門要任意三把守鑰鑰匙同時轉開，才壓得下槓桿、抬起門閂。五坊守鑰人二十年沒有同時站在一個房間裡，攻略組得在同一個換鎖時段（六小時）內湊齊三位。

最容易的那一把是陷阱：梅芙第一次見面就把鑰匙交給你，但那是一個月前被調包的輕合金複製品。真正的反轉不在塔頂，而在你怎麼發現它：在塔頂當眾失敗、在奧倫的天平上、或在傳聲橋的鋼架裡。三條路都能走到真相，代價各不相同。

調包的人不是怪物，是一個欠了債、還沒把原件交出去的玩家。最後的選擇是公開揭發，還是讓他私下還。

## 2. 觸發條件與感官開場
- **觸發**：玩家第一次從轉移門走進千鎖堡。
- **開場**：轉移門外的告示牌上只寫著一個數字。半小時內換鎖鐘響，低沉的單音拖得很長，頭頂第 84 層底盤的鋼板跟著共振。全城的門同時「喀」一聲，告示牌上的數字被人翻成另一個。玩家剛在旅店買到的房門密碼當場失效。
- 旅店掌櫃會指向符契市集：「先去弄一根符契，不然你今晚睡街上。」

## 3. 分幕劇本與分支

### 第一幕：住下來（教學段）
1. 玩家到符契市集，葛瑞塔問「你是哪一坊的」。沒有符契的玩家拿到混坊零錢，被旁邊的人笑。
2. 玩家在**庫坊**（1,500 Col，梅芙）或**銅坊**（1,800 Col，奧倫）登記符契，取得底碼。設定 `flag_f083_tally_registered`。
3. 玩家第一次自己開房門：底碼加上對契窗口告知的偏移。故意錯三次會觸發落柵與警鈴（圈內無傷害），守鑰人親自來開門時順帶講一遍規則。
4. 葛瑞塔在玩家買過一袋栗子後，說出五位守鑰人的條件傳聞（梅芙除外，她只說「庫坊那個老太太最好說話」）。

### 第二幕：湊三把
任意三位守鑰人都可以組成合法組合，但有兩條限制：

| 限制 | 說明 |
|---|---|
| 符坊與聲坊互斥 | `flag_f083_ivy_relented` 為 false 時，伊薇與杜爾不能同時上塔 |
| 鐘坊需要留守 | 赫爾曼上塔前要設定 `flag_f083_clutch_keeper`，那名玩家不能參加 Boss 戰 |

各守鑰人的條件：
- **奧倫（銅坊）**：交付 12 塊雲海高壓星鐵（鏽齒坡精英與齒縫採集點）。完成後設定 `flag_f083_oren_debt_paid`。
- **伊薇（符坊）**：直接答應，前提是聲坊不在場；或在支線二結束、杜爾親自道歉後讓步，設定 `flag_f083_ivy_relented`。
- **杜爾（聲坊）**：完成支線〈傳聲管裡的第三個人〉。
- **梅芙（庫坊）**：第一次見面就把鑰匙交出。設定 `flag_f083_maeve_key_lent`。
- **赫爾曼（鐘坊）**：一名玩家學會離合程序並留守。

### 第三幕：反轉的三種發現方式
只要湊齊的三把裡有梅芙的鑰匙，就會走到反轉。發現的方式決定代價：

- **路線 A：塔頂當眾失敗（最痛）**
  三把一起轉，橫樑抬到一半落回，整座塔的轉子門鎖死，直到下一次換鎖。設定 `flag_f083_tower_lockout` 與 `flag_f083_forged_key_found`。
  代價：這個時段的組合作廢，守鑰人得重新湊齊；伊薇與奧倫的好感下降（他們覺得被浪費了一趟）。
- **路線 B：奧倫的天平（需要先幫奧倫）**
  已設定 `flag_f083_oren_debt_paid` 的玩家，把梅芙的鑰匙交給奧倫看。他秤出少了 140 公克。設定 `flag_f083_forged_key_found`。
  代價：只花時間，但必須先完成最耗時的星鐵採集。
- **路線 C：分管裡的人（支線二的「反餵」結局）**
  在支線二選擇反餵假偏移，當場抓到來收聽的寇特。他在對質中承認調包。設定 `flag_f083_forged_key_found`。
  代價：支線二的「反餵」本身有代價（見該支線）。

### 第四幕：寇特
玩家找到寇特，他先否認一次，看到證據後承認，說出灰手套商會與原件藏處（中層工坊地板下）。

- **分支 A（武力）**：若玩家拖延超過兩個換鎖時段，寇特會被逼著去鑰骸谷交貨。玩家可以在鑰骸谷攔截灰手套的取貨人，以決鬥或堵路奪回原件。灰手套之後在符契市集放話，一週內情報價上漲 20%。
- **分支 B（交涉）**：在時限內找到寇特，用證據說服他交出原件，接著做最後的選擇：
  - **公開揭發**（`flag_f083_forged_key_exposed: true`）：庫坊重刻全部庫門，雲帆商隊在本層的寄存費一週內漲 10%；寇特離開千鎖堡。
  - **私下追回**（`flag_f083_forged_key_exposed: false`）：寇特交出原件，用往後的委託分期還債。物價不變，但庫坊不會知道庫門被人開過；梅芙仍然會在傍晚誇他手巧。

### 第五幕：開門
同一換鎖時段內，三位守鑰人帶著真鑰匙站上塔頂。橫樑抬起，門閂落下。設定 `flag_f083_wardens_turned`（記錄實際上塔的三坊）與 `flag_f083_gate_opened`。Boss 房開放。

## 4. 狀態機

```yaml
states:
  - id: arrived
    next: [registered]
    on_enter: "換鎖鐘開場演出"
  - id: registered
    requires: ["flag_f083_tally_registered"]
    next: [gathering]
  - id: gathering
    note: "可同時進行各守鑰人條件；梅芙的鑰匙在此階段取得"
    next: [lockout, forgery_found]
  - id: lockout
    requires: ["flag_f083_maeve_key_lent", "三位守鑰人在同一時段上塔"]
    sets: ["flag_f083_tower_lockout", "flag_f083_forged_key_found"]
    next: [forgery_found]
  - id: forgery_found
    requires: ["flag_f083_forged_key_found"]
    next: [kurt_confronted, kurt_intercepted]
  - id: kurt_confronted
    note: "在兩個換鎖時段內找到寇特"
    sets: ["flag_f083_forged_key_exposed"]
    next: [gate_ready]
  - id: kurt_intercepted
    note: "超過兩個換鎖時段，改在鑰骸谷攔截"
    sets: ["flag_f083_forged_key_exposed"]
    next: [gate_ready]
  - id: gate_ready
    requires: ["三位守鑰人＋真鑰匙", "符坊與聲坊互斥已解除或未同時選"]
    next: [gate_opened]
  - id: gate_opened
    sets: ["flag_f083_wardens_turned", "flag_f083_gate_opened"]
    next: []
```

若玩家的三人組合裡**沒有梅芙**，`gathering` 可以直接走到 `gate_ready`，反轉不會在塔頂發生；但支線二的反餵結局或梅芙之後的寄存庫事件仍會讓玩家碰到寇特。

## 5. 世界狀態變更、獎勵與跨層伏筆
- **持久化變化**：
  - `flag_f083_forged_key_exposed: true`：庫坊所有庫門刻輪換新，夜間聲景多了一週的銼刀聲；商隊寄存費 +10%（7 天）。
  - `flag_f083_forged_key_exposed: false`：寇特之後出現在符契市集接零星修鎖委託，葛瑞塔不再讓他賒帳。
  - `flag_f083_tower_lockout`：塔下多一塊告示牌，寫著「請勿持他人鑰匙上塔」，城裡人會拿這件事開玩笑一個月。
- **獎勵**（對齊第八幕）：通關 Boss 房權限；雲海高壓星鐵 ×3、精密齒輪核心 ×1、28,000 Col。不提供超出第八幕金屬等級的裝備。
- **跨層伏筆**：灰手套商會想要的是雲帆商隊往上層送的補給。他們在第 83 層失手後會往更高層找下一個寄存庫，留給上層層主接力。
