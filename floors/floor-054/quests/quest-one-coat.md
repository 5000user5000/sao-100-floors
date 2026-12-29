---
quest_id: quest-f054-one-coat
floor: 54
strata_act: 6
title_zh: "兩個人的一件"
title_en: "One Coat, Two Shifts"
quest_type: "支線任務"
recommended_level: 71
estimated_duration_min: 15
repeatable: false
prerequisites: []
ai_assisted: true
ai_role: "Codex 設計獨立領衣委託、試袖與交班選擇"
human_curator: "@jerry860416-del"
human_reviewed: true
world_flags_set:
  - flag_f054_receipt
  - flag_f054_short
  - flag_f054_long
  - flag_f054_shared
  - flag_f054_split
flag_rules:
  flag_f054_receipt:
    npc_present: [npc-f054-shuo]
    trigger: "朔姨把同號的兩張半票並在櫃上，玩家同意代驗。"
  flag_f054_short:
    phases: [morning]
    requires_flags: [flag_f054_receipt]
    npc_present: [npc-f054-hemo]
    trigger: "禾沫示範反摺兩次，對上桂花攤花籃邊的兩道染痕。"
  flag_f054_long:
    phases: [afternoon]
    requires_flags: [flag_f054_receipt]
    npc_present: [npc-f054-baicen]
    trigger: "柏岑把袖子放到底，在掛燈亭重現右肩燈油印。"
  flag_f054_shared:
    phases: [evening]
    requires_flags: [flag_f054_short, flag_f054_long]
    excludes_flags: [flag_f054_split]
    npc_present: [npc-f054-shuo, npc-f054-hemo, npc-f054-baicen]
    trigger: "兩人同意後，交班桌上把兩張半票縫到同一件長衣。"
  flag_f054_split:
    phases: [evening]
    requires_flags: [flag_f054_short, flag_f054_long]
    excludes_flags: [flag_f054_shared]
    npc_present: [npc-f054-shuo, npc-f054-hemo, npc-f054-baicen]
    trigger: "兩人同意後，交班桌上沿腰線下剪，衣身和寬下襬各改一領披肩。"
---

# 兩個人的一件

## 十七號少了一顆鈕扣

花冠鋪的領衣窗前，兩個人搶著賠同一顆鈕扣。一個說袖口太長，自己掛到了燈鉤。另一個說是她上回摺得太緊，早把線磨斷了。

「兩位，」朔姨把銅板推回去，「先告訴我，這件衣服到底算誰的？」

櫃檯上擱了兩張薄木票。兩張都寫十七，缺口正好能拼成一個圓孔。朔姨把兩片併攏，用拇指蓋住那個孔。

「我把一張領衣票鋸成兩半。一半給穿的人，一半留在鋪子裡。去年冬天，我把兩半都給出去了。」

翻開借衣簿，可以看見一行「兩半各付一人」，字是她寫的。去年她把留底那半也交給柏岑，讓兩班都能在她睡著時取衣。往年入春，掛燈亭先還衣，桂花攤再來領花冠。今年第一道鯨影早到了半刻鐘。兩個人一起跑來退衣，才知道對方也有票。

接票後，到兩處試袖。離開時照舊摺收回衣包。驗完在任一處把長衣放進花冠鋪回籃。長衣是場景借物，按試袖進度恢復，不進背包。

## 兩邊都試得上

**桂花攤**　早上在月桂城找禾沫。她伸手搆花籃的栓子，袖口滑過掌心，只好用牙咬住。替她向外反摺兩次，兩道桂花染痕剛好貼上橫檔。摺一次會壓到拇指，再試不扣物品。禾沫伸手解下花籃，袖筒裡滾出半塊乾餅。

**掛燈亭**　午後到北門找柏岑。掛燈亭的提把在長衣右肩磨出一塊黑油印。請他放下兩摺，將長衣翻到背面，油印正好卡在提把下。若把袖口往內捲，他會停手，怕沾油的摺子磨髒裡襯。「她咬這裡。麻煩你，別把油翻到那一面。」

若人不在，可等到下次值班，只推進本次故事時間。兩處試衣順序自選，各記一次。驗完回看票孔，兩面都磨成了橢圓。兩個人靠窗邊的掛鉤輪穿了一冬，直到今天才碰面。

## 交班桌

傍晚，三人回到花冠鋪。朔姨從票簿的夾層裡倒出那顆鈕扣。她昨晚收衣時剪下來的，原想縫在最合身的位置。今天才知道兩個人扣的根本是不同的扣眼。

「妳怎麼知道我有來接班？」

禾沫把手伸進衣袋。「我留半塊餅。下一趟要是還在，我就去敲你的門。」

朔姨在兩張班表中間填進自己的名字。「晚一刻點燈，我替你們看花攤。」若已討伐阿斯特，她改說「明晚你們去跳舞，我在花攤等交班。」兩人聽完都點頭，才把剪刀推到你面前。確認前可以擱下剪刀。錯過傍晚可以等下次交班。

| 做法 | 得到的便利 | 付出的代價 |
| --- | --- | --- |
| 縫回兩張半票，長衣輪穿 | 柏岑繼續守燈。取得通行證，通過花冠門後可從掛燈亭沿守燈小徑直抵塔口 | 一個人請假，另一個就得親手送衣。旅店仍收 2,400 Col |
| 腰線下剪，改兩領短披肩 | 兩人一起照料桂花攤。餘溫旅店收下兩人送的花茶，房價降至 2,100 Col | 披肩護不到腰。兩人把守燈交給別人，往塔口仍走原來的雲崖花徑 |

縫回去，柏岑把一塊完整的餅塞進衣袋。禾沫從另一頭掰走半塊。剪下去，兩人第一次並肩站在花冠鋪外吃餅，朔姨把桌上那只空衣架往中間挪了一格。

**獨立委託**　參加舞會前、攻略途中或通關後，都可以接取並完成。交票時兩位借衣人都要在場。房價和小徑不影響舞伴、同行者、花冠門試劍、守層戰或樓梯。交票首次成功得 850 Col，兩個結果共用一次，失敗保留半票，重載不重發。
