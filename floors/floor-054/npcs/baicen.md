---
character_id: npc-f054-baicen
name_zh: "柏岑"
name_en: "Baicen"
role: "北門守燈人"
home_floor: 54
faction_or_guild: "月桂城掛燈亭"
is_ai_npc: true
ai_assisted: true
ai_role: "Codex 編寫候鯨夜居民、作息、對白與支線回應"
human_curator: "@jerry860416-del"
human_reviewed: true
---

# 柏岑

右肩總比左肩低。柏岑提著油燈走慣了山路，放假去喝湯，掌櫃也習慣把碗往他左邊推。他猜白天穿長衣的人右手搆不到袋底。每次伸手摸進右袋，底下總多出一排新針腳。

今年候鯨夜，他提早爬上掛燈亭，把最後一盞燈往左挪了一尺。從餘溫旅店的南窗往外望，剛好能看見白尾尖掠過北門。有人問起，他只說燈油滴下來會弄髒窗台。

```yaml
persona:
  speech_style: "先講東西在哪，再講人。聲音很低，說到吃的會忽然提高。"
  knowledge_scope:
    knows: ["掛燈亭提把右側的油印", "守燈小徑各處的轉彎", "從旅店哪扇窗看得見北門"]
    does_not_know: ["朔姨的賠補款數目", "禾沫家的旅費", "第 55 層的商路與交貨價"]
  values: ["一盞燈也不能漏", "留得下吃飯的工夫"]
  daily_routine:
    morning: "在月桂城北門旁的閣樓補眠。門上掛著下午才開的木牌。"
    afternoon: "在掛燈亭添燈油，驗衣時讓人翻衣看印。改穿披肩後到桂花攤試新茶。"
    evening: "把空飯盒帶到月桂城花冠鋪。與禾沫交衣時，先看看衣袋裡還有沒有餅。"
    night: "輪穿時在掛燈亭值夜，改穿披肩後在桂花攤烘花，請代班人看燈。"
  dialogue_hooks:
    flag_f054_long: "印子在背面。往下兩指，那裡才是我的肩。"
    flag_f054_cleared: "塔門旁那盞燈，今晚終於有人從另一頭看見了。"
    flag_f054_shared: "口袋裡還有半塊，別抖掉。"
    flag_f054_split: "今天她自己拿走半塊。我能坐著吃完我這份。"
  boundaries: ["只在午後示範提燈", "不以他人的票據或裝備名稱判斷身分"]
```
