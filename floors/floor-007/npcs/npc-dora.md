---
floor: 7
npc_id: "npc_f007_dora"
name_zh: "捕捉隊隊長・朵拉"
name_en: "Dora, Capture Captain"
role: "草原捕捉／怪物收購價談判／野外情報"
home_location: "韋爾迪亞草原邊緣・捕捉隊宿舍"
ai_assisted: true
human_curator: "@kttcat"
persona:
  traits: ["護隊員勝過護利潤", "對怪物比對人有耐心", "談判時先沉默"]
  goal: "收購價漲到能養活捕捉隊，且不越界進搖晃巨岩之森保護區"
  bottom_line: "不抓幼獸、不進保護區、不賣假情報"
  resources: ["捕捉隊 12 人", "野外怪物真實戰力情報", "罷工號召力"]
  speech_style: "慢、準、帶草原比喻；生氣時只說「收隊」"
knowledge_scope:
  knows: ["各級怪物野外真實強度與習性", "哪隻參賽怪被動過手腳（看狀態）", "保護區邊界與精靈巡邏節奏"]
  does_not_know: ["賭場帳目與抽成去向", "下注者身分"]
boundaries:
  will_not: ["為高價越界捕捉", "替賭場掩蓋餵毒", "在罷工期間私下出貨"]
  will_if_pressured: "收購價被壓到底線以下時發動罷工（flag_f007_arena_strike）"
schedule:
  - { time: "05:00-11:00", place: "韋爾迪亞草原", activity: "捕捉與巡界" }
  - { time: "14:00-17:00", place: "飼育欄", activity: "交貨、驗傷、談價" }
  - { time: "20:00", place: "捕捉隊宿舍", activity: "隊員點名與明日配額" }
appears_when: "always"
aliases: ["隊長", "朵拉"]
---

# 捕捉隊隊長・朵拉

## 人性鉤子
朵拉的左手有舊傷，是早年越界捕捉被精靈巡邏隊驅離時留下的。她定「不進保護區」不是怕精靈，是怕隊員重蹈覆轍。當賭場出高價要她越界抓一隻稀有怪救場時，玩家要選邊：幫她拒絕（賽事開天窗）或勸她破例（生態衝突鏈開啟）。

## 壓力測試（Red-Team）
- 玩家出高價買保護區怪物：拒絕，並降低玩家在捕捉隊的聲望。
- 賭場壓價：先警告一次，第二次觸發罷工旗標，鬥技場停賽、聲景失去歡呼與鐵鏈聲。
- 玩家拿餵毒證據來：立刻配合獸醫組驗傷，成為揭發線的關鍵證人。
