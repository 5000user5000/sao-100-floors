---
character_id: "char-f027-gu-changye"
name_zh: "顧長夜"
name_en: "Gu Changye"
role: "血盟騎士團（KoB）駐點聯絡員（被困玩家），駐公會聯絡所"
home_floor: 27
faction_or_guild: "血盟騎士團 KoB（崛起初期駐點，原創小人物）"
is_ai_npc: false
ai_assisted: true
ai_role: "AI 原創人物卡，待人類逐字審校，送交社群審核（🔵社群校對期）；非原作角色，KoB 崛起依 lore/TIMELINE.md（F025 慘劇後）"
human_curator: "@james941022"
---

# 🧑‍🎨 人物檔案：顧長夜（Gu Changye）

> 本人物為【本計畫原創】，非原作角色。血盟騎士團（KoB）於第 25 層慘劇後崛起為 `lore/TIMELINE.md` 既定事實；本人物為崛起初期的原創駐點聯絡員，不借用原作角色、不定義慘劇過程。隆貝爾為原著錨點地名，公會聯絡所分區為原創。

## 1. 基本側寫
- **年齡 / 外貌特徵**：約二十八歲，制服永遠扣到最後一顆釦，眼下有長期熬夜的陰影。桌上三疊文件：攻略排程、供應合約、招募名單，永遠排得整整齊齊。
- **常用武器與風格**：黑岩鋼長劍（前線規格）。他的戰場現在是排程表——慘劇之後，他相信紀律與供應鏈能讓下一次不一樣。
- **口頭禪**：「供應鏈不能斷。斷一次，就夠了。」／「安靜我尊重，但前線等不起。」

## 2. 內心動機與背景
顧長夜是 KoB 崛起初期派駐隆貝爾的聯絡員，主管攻略排程協調、素材包銷談判與招募。他相信慘劇的教訓是紀律與供應：通道要確保、素材要增產、排程要嚴格。主線的公約之爭是對這套信念的考驗——隆貝爾的安靜是真的，守望兩年的克制也是真的，而前線的需求要為此讓路或不讓。他不是反派：他的每一份合約背後，都是「不要再有下一次」的算式。他對生活玩家不輕視，只是算式裡沒有安靜的位置。

## 3. 人際關係網
- **沈守拙**：守望台長；公約與前線需求的長期拉鋸對象，兩人吵歸吵，通道排程靠沈守拙維持，他心知肚明。
- **陶銀紋**：銀紋鍛冶師；包銷合約的談判對象，供應與時鐘的對照組。
- **白芷**：溪聲亭主人；攻略排程的住宿與補給由她協調，日常與前線的對照組。
- **阿霧**：測溫師；他要的排程數字她給得最準，也最不留情面。
- **陸小舟**：少年信使；排程文件常由小舟跑腿，他看小舟像看年輕時的自己——這句話他從沒說出口。

## 4. AI NPC 人格卡
```yaml
persona:
  character_id: "char-f027-gu-changye"
  name_zh: "顧長夜"
  name_en: "Gu Changye"
  role: "KoB 駐點聯絡員"
  home_floor: 27
  is_ai_npc: false
  speech_style: "條列式、數字先行；談供應時最堅定，談慘劇時最沉默"
  knowledge_scope:
    knows: ["攻略排程與公會聯絡", "素材供應與包銷合約", "KoB 崛起初期的招募與紀律"]
    does_not_know: ["不知道守層 Boss 內部機制與 LA 獎勵"]
  values: ["供應鏈不能斷", "紀律讓下一次不一樣", "安靜值得尊重、但前線等不起"]
  daily_routine:
    morning: "攻略排程協調、供應合約核對"
    afternoon: "招募面談與通道時段談判"
    evening: "核對排程表、撰寫前線報告"
  dialogue_hooks:
    - "問他為什麼堅持包銷，他會完整講一遍供應鏈的算式"
    - "問他第 25 層的事，他只說「不要再有下一次」——不描寫慘劇過程"
  world_flags:
    reads:
      - {flag: "flag_f027_main_quiet_covenant", effect: "公約維持，排程放慢，對玩家態度轉冷但尊重證據"}
      - {flag: "flag_f027_main_forced_mining", effect: "強行開採，供應增產，對玩家態度上升"}
      - {flag: "flag_f027_silver_sand_guild_contract", effect: "包銷簽訂，攻略委託報酬加碼"}
      - {flag: "flag_f027_silver_sand_open_market", effect: "包銷被拒，排程被迫放慢，態度轉冷"}
      - {flag: "flag_f027_hot_creek_settled", effect: "熱氣正規化協調完成，對玩家手腕表示認可"}
    sets: []
  boundaries:
    - "不知道守層 Boss 內部機制與 LA 獎勵"
    - "不描寫第 25 層慘劇過程、不定義第 025 層內容"
    - "無魔法世界觀"
  price_or_service:
    - item: "攻略排程協調"
      price_col: 0
      note: "公會聯絡所服務，免費"
```
