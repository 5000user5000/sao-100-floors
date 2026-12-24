# 天氣清單的選填欄位 `kind`（草案）

這份說明只定一件事：`environment.yaml` 的天氣清單裡，每一項可以多寫一個選填的 `kind`，以及它可以寫哪些值。

這是草案。它沒有改 `environment-template.yaml`，也沒有加任何檢查；要不要放進範本和檢查，等這份說明討論過再決定。

## 這是什麼

各層在 `environment.yaml` 的 `climate.weather_cycle` 寫自己的天氣清單。每一項有層主取的名字（`state`）和機率（`probability`）。名字是各層自己取的，沒有統一的寫法。

`kind` 是每一項可以**選填**的欄位，用來說這一項「大致算哪一類天氣」，讓不認得各層名字的程式知道大概要怎麼對待它。

- **選填。** 不寫完全合法。
- **不取代 `state`。** 層主取的名字照留。
- **不寫就是「沒有對應」。** 讀的程式不應該把它當成晴天。

## 允許值

| 值 | 意思 |
|---|---|
| `clear` | 晴、少雲，沒有降水 |
| `overcast` | 陰天，不下雨也沒有霧 |
| `rain` | 下雨 |
| `storm` | 雷雨、暴風雨 |
| `snow` | 下雪 |
| `mist` | 霧、霾 |

- 寫了這六個以外的值，讀的程式應該當成沒寫。
- 每一類對到畫面上的什麼效果，這裡不定。
- 之後要增加種類，另外提案。

## 怎麼對照

一項天氣最多寫一類，由層主決定。若同時像兩類，可按主要天氣填寫。例如暴風雪以降雪為主時可填 `snow`，以雷雨或暴風雨為主時可填 `storm`。如果分不出主次，或覺得六類都不合，就省略 `kind`。

- 別人不替層主填。
- 同一層可以有好幾項寫同一類。
- **不影響機率。** `kind` 只是標籤，各項的機率照層主寫的。

## 例子

僅示意，對照由各層自行決定。只替換既有 `climate` 下的 `weather_cycle`。

```yaml
climate:
  weather_cycle:
    - state: "clear_sky"
      probability: 0.72
      kind: "clear"
    - state: "passing_clouds"
      probability: 0.20
      kind: "clear"
    - state: "gentle_shower"
      probability: 0.05
      kind: "rain"
    - state: "drifting_petals"   # 層主覺得不屬於這六類，就省略 kind
      probability: 0.03
```

## 對檢查和轉換器的影響

`validate_floors.py` 沒有針對 `kind` 檢查允許值。

在原本能轉換的天氣項目中只加上述標籤，樓層轉換器仍按 `state` 和 `probability` 產生天氣清單，並把標籤的值和位置記在 `cardinal-extras.yaml`。

在主線 `3c33c91c`，尚未找到依這個欄位分類天氣的程式，也沒有樓層在天氣項目中填寫它。

例如第 24 層會把整份天氣清單寫入資料檔，日後加上 `kind` 時，請依該層原有流程重新生成，才能通過同步檢查。
