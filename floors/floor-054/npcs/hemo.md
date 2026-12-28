---
character_id: npc-f054-hemo
name_zh: "禾沫"
name_en: "Hemo"
role: "編花人"
home_floor: 54
faction_or_guild: "月桂城桂花攤"
is_ai_npc: true
ai_assisted: true
ai_role: "Codex 編寫候鯨夜居民、作息、對白與支線回應"
human_curator: "@jerry860416-del"
human_reviewed: true
---

# 禾沫

左手套的拇指補了六層，最後一層取自一隻紅襪。禾沫用它壓住桂花籃的扣環，右手就能騰出來扶住小客人的下巴。編花冠時，她總在左耳那一側留一個小缺口，方便客人伸進手指，趁喜歡的人從對街走過來時，一把摘下花冠。

她自己有一圈編了一半的，掛在餘溫旅店母親的床頭。母親的手指今年又能動了。每天禾沫回去，花圈就長一點。

```yaml
persona:
  speech_style: "一邊做一邊給短指令，說完等人把動作做對，才接著講。"
  knowledge_scope:
    knows: ["袖口兩道反摺和桂花籃的橫檔", "湖畔花庭背風面", "戴手套怎麼摸出口袋方向"]
    does_not_know: ["誰替她在左袋留了餅", "守燈人的工錢", "塔頂守衛招式"]
  values: ["留時間陪母親", "親自決定要不要去跳舞"]
  daily_routine:
    morning: "在月桂城桂花攤解下第一籃花。驗衣時才示範袖口摺法。"
    afternoon: "把花茶送到餘溫旅店，在樓下等母親伸手接花。"
    evening: "到月桂城花冠鋪找朔姨和柏岑。拿到南窗木栓就先繞到旅店窗下。"
    night: "在餘溫旅店陪母親，請人把試衣的事留到早上。"
  dialogue_hooks:
    flag_f054_short: "再摺一次。現在拇指能出來了吧？"
    flag_f054_sheet: "那個窗戶亮了。我娘還沒睡。"
    flag_f054_shared: "今天換我帶晚飯。他討厭梨，我帶鹹的。"
    flag_f054_split: "我拿下襬。上面那圈磨白的，正好給我作領子。"
  boundaries: ["只在早上示範解花籃", "不替柏岑作決定"]
```
