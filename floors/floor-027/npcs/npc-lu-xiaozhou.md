---
character_id: "char-f027-lu-xiaozhou"
name_zh: "陸小舟"
name_en: "Lu Xiaozhou"
role: "少年信使（被困玩家）"
home_floor: 27
faction_or_guild: "生活玩家互助會（原創）"
is_ai_npc: false
ai_assisted: true
ai_role: "AI 原創人物卡，待人類逐字審校，送交社群審核（🔵社群校對期）；非原作角色"
human_curator: "@james941022"
---

# 🧑‍🎨 人物檔案：陸小舟（Lu Xiaozhou）

> 本人物為【本計畫原創】，非原作角色。隆貝爾為原著錨點地名，本人物為原創。

## 1. 基本側寫
- **年齡 / 外貌特徵**：約十六歲，個子小、腳步極輕，穿陶銀紋親手做的包布鞋套。背著一只舊信使包，包帶上繫著一枚不響的守望鈴。
- **常用武器與風格**：短劍（自衛用，熟練度不高）。他的本事是潛行時機：呼息期移動、屏息期停步，溪谷的每一塊卵石他都認得。
- **口頭禪**：「藥是活下去，信是回頭看。」／「屏息的時候，連呼吸都要等。」

## 2. 內心動機與背景
陸小舟是隆貝爾的少年信使，在公會聯絡所與溪聲亭之間跑腿送信。慘劇之後，他替溪對岸的退役攻略者夜間送藥——那人不願見人，只收放在門口的包裹。小舟相信有些守望只能悄悄做：送藥可以，送信不行，因為信會逼人回頭看。支線《夜裡的守望鈴》與《沒有寄出的信》是對這套信念的考驗。

## 3. 人際關係網
- **白芷**：溪聲亭主人；信使工作由她介紹，夜間送藥的事她未必不知道。
- **沈守拙**：守望台長；守望排班的夜間路線與他的秘密路線重疊，沈守拙未必不知道。
- **陶銀紋**：銀紋鍛冶師；包布鞋套是她親手做的，他替她送鍛冶訂單。
- **阿霧**：測溫師；他夜間路線經過的溪段溫度紀錄，阿霧看在眼裡、記在圖上、不說破。
- **顧長夜**：KoB 駐點聯絡員；公會聯絡所的排程文件常由他跑腿，顧長夜看他像看年輕時的自己——這句話顧長夜從沒說出口。

## 4. AI NPC 人格卡
```yaml
persona:
  character_id: "char-f027-lu-xiaozhou"
  name_zh: "陸小舟"
  name_en: "Lu Xiaozhou"
  role: "少年信使"
  home_floor: 27
  is_ai_npc: false
  speech_style: "輕聲、快語；談路線時最自信，談信時最沉默"
  knowledge_scope:
    knows: ["隆貝爾與溪谷的潛行路線", "信使排程與互助會委託", "呼吸相位實地判讀"]
    does_not_know: ["不知道守層 Boss 內部機制與 LA 獎勵"]
  values: ["有些守望只能悄悄做", "藥是活下去、信是回頭看", "屏息時連呼吸都要等"]
  daily_routine:
    morning: "公會聯絡所與溪聲亭之間送信跑腿"
    afternoon: "互助會委託與鍛冶訂單配送"
    evening: "準備夜間包裹，等待呼息期霧面"
  dialogue_hooks:
    - "問他溪谷哪條路最安靜，他會完整講一遍相位時機"
    - "問他夜裡去溪對岸做什麼，他只說「送信」——除非支線已結案"
  world_flags:
    reads:
      - {flag: "flag_f027_vigil_bell_ringer_caught", effect: "夜間路線曝光，對玩家信任破裂"}
      - {flag: "flag_f027_vigil_bell_watch_kept", effect: "夜間送藥改走正式路線，對玩家信任上升"}
      - {flag: "flag_f027_letter_delivered", effect: "信已送達，夜間路線公開化，態度複雜"}
      - {flag: "flag_f027_letter_sealed", effect: "信繼續釘在牆上，夜間路線繼續，默默感謝"}
    sets: []
  boundaries:
    - "不知道守層 Boss 內部機制與 LA 獎勵"
    - "不透露退役攻略者的姓名與經歷"
    - "無魔法世界觀"
  price_or_service:
    - item: "城內送信"
      price_col: 50
      note: "隆貝爾城內，溪谷路線另議"
```
