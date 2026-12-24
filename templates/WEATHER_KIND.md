# 天氣清單的選填欄位 `kind`（草案）

這份說明只定一件事：`environment.yaml` 的天氣清單裡，每一項可以多寫一個選填的 `kind`，以及它可以寫哪些值。

這是過渡草案，暫時放在 `templates/`。它沒有改 `environment-template.yaml`，也沒有加任何檢查；要不要放進範本和檢查，等這份說明討論過再決定。定案後是併進範本的註解，還是搬到別的位置，由站長決定。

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
| `storm` | 雷雨、暴風雨、乾雷 |
| `snow` | 下雪 |
| `fog` | 霧、薄霧、霾 |

- 只認這六個小寫字串，要一字不差。大小寫不同、前後有空白、不是字串的，讀的程式都應該當成沒寫。
- `clear`、`rain`、`snow`、`fog` 和共用天空、近身天氣的天氣類型同名。`overcast` 和 `storm` 是這份標籤自己的，那兩套沒有。
- 每一類對到畫面上的什麼效果，這裡不定。
- 之後要增加種類，另外提案。

## 怎麼對照

一項天氣最多寫一類，由層主決定。若同時像兩類，可按主要天氣填寫。例如暴風雪以降雪為主時可填 `snow`；雷暴這類夾著強風和大雨的天氣，以雷雨或暴風雨為主時可填 `storm`。如果分不出主次，或覺得六類都不合，就省略 `kind`。

- 名字裡有雲的（例如 `partly_cloudy`、`cloudy`），看層主想表達的天空：以晴為主可填 `clear`，以陰為主可填 `overcast`。
- 風、沙暴、灰塵、花粉、孢子、極光這類現象不在六類裡。一項天氣只有這些的（例如只有沙塵的 `sandstorm`、`rust_storm`），省略 `kind`；同時也算六類之一的，照那一類填。
- 蒸氣形成的霧、熱浪造成的霾，以及灰塵、花粉、孢子這類微粒形成的霾，要不要算 `fog`，由層主決定；拿不準就省略。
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

在原本能轉換的天氣項目中只加上述標籤，樓層轉換器仍按 `state` 和 `probability` 產生天氣清單，並把標籤的值和位置記在 `cardinal-extras.yaml`。這時同一份清單裡沒寫 `kind`、也沒有別的額外欄位的項目，在那個檔裡是一個空項，用來保留位置。

建議用引號包住 `kind` 的值，例如 `kind: "fog"`。沒加引號的 `yes`、`on` 或 `2026-12-25` 會讓轉換器的 `StrictLoader` 在讀檔時拒收整層。`true`、`42`、`null` 和 `[clear, fog]` 能讀取，轉換器會把解析後的值寫進 `cardinal-extras.yaml`。這四例都不是允許的標籤，讀取端應當成沒寫。

在主線 `3c33c91c`，尚未找到依這個欄位分類天氣的程式，也沒有樓層在天氣項目中填寫它。

`overcast` 和 `storm` 不是共用天空和近身天氣認得的天氣類型。讀的程式不要把 `kind` 原樣交給它們，要先自己轉換；轉成什麼這裡不定。在主線 `3c33c91c`，把這兩個值原樣設成它們的天氣類型試過，兩者都當成 `clear`。

例如第 24 層會把整份天氣清單寫入資料檔，日後加上 `kind` 時，請依該層原有流程重新生成，才能通過同步檢查。

## 相關連結

- 提出這份清單的討論：[#630](https://github.com/waterdolphinkiller/sao-100-floors/pull/630)
- 樓層環境設定的範本：[`environment-template.yaml`](environment-template.yaml)
- 共用天空的天氣類型：[`sky-preset.schema.json`](../docs/shared/sky/sky-preset.schema.json)
- 近身天氣的天氣類型：[`near-weather/API.md`](../docs/shared/near-weather/API.md)
- 釣魚小遊戲的範例魚種，出沒天氣也用到 `fog`：[`fishing.js`](../docs/shared/minigames/fishing.js)
