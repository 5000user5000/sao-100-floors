# 合成音訊格式與工具（synth）

用 JSON 描述原創的樂譜與音效，不需要音檔。瀏覽器端可依同一格式用 WebAudio（oscillator、noise、gain envelope、biquad filter）即時合成；本目錄提供不依賴瀏覽器的校驗與離線渲染，方便在提交前檢查與試聽。

| 檔案 | 內容 |
| --- | --- |
| `synth.mjs` | `check`、`checkTrack`、`checkEffect`、`render`、`renderTrack`、`renderEffect`、`encodeWav`、`kindOf` |
| `loudness.mjs` | `measureLoudness`、`integratedLoudness`、`truePeak`、`judgeLoudness`：BS.1770 積分響度與真峰值 |
| `cli.mjs` | 命令列：校驗、渲染成 WAV |
| `examples/track-example.json` | 樂譜範例（四小節循環） |
| `examples/sfx-example.json` | 音效範例（選單確認音） |
| `tests/synth.test.mjs`、`tests/loudness.test.mjs` | Node 測試 |

## 用法

在專案根目錄：

```bash
node docs/shared/audio/synth/cli.mjs check floors/floor-XXX/music floors/floor-XXX/sfx
node docs/shared/audio/synth/cli.mjs render --out .omc/preview floors/floor-XXX/music/town.json
node --test docs/shared/audio/synth/tests/
```

- 路徑可為檔案或目錄（目錄只讀其中的 `.json`）；含 `voices` 的視為樂譜，含 `layers` 的視為音效。
- `check` 有任何檔案不合格時結束碼為 1，可放進 CI 或樓層自己的測試。
- `render` 輸出單聲道 22050 Hz、16-bit PCM WAV，檔名取 `id`。樂譜渲染一個循環（不循環時渲染整首），峰值壓到 0.9；音效峰值壓到 0.92。同一份 JSON 每次輸出相同。
- `render` 每行另列積分響度（LUFS，ITU-R BS.1770 K 加權、-70／-10 LU 閘控）與真峰值（dBTP）。加 `--target-lufs <LUFS>` 時依積分響度判定：偏離超過 ±3 LU（`--tolerance` 可改）或真峰值高於 -1 dBTP 即不合格。響度不以簡單 RMS 判定：RMS 忽略人耳頻率權重，低頻多的聲音會被高估、高頻多的會被低估。
- `check` 與 `render` 逐檔處理：某檔結構錯誤只會讓該檔失敗並列出檔名與欄位位置（例如 `voices[0].instrument`），其餘檔案照常檢查，最後結束碼為 1。
- `id` 同時是輸出檔名，樂譜與音效共用同一規則：英數開頭，只含英數、`_`、`-`，最長 64 字元（不可含 `/`、`\`、`.`）。寫檔前會確認路徑仍在 `--out` 目錄內；同一批出現重複 `id`（含僅大小寫不同，如 `Demo` 與 `demo`）時後者報錯、不覆蓋。路徑不存在只記該路徑的錯，其餘路徑照常檢查。
- 渲染上限：拍號分子 1–32；取樣率 8000–48000 Hz；單次渲染最多 `RENDER_BUDGET_SAMPLES`（22050 × 600，約 10 分鐘）個取樣。配置記憶體前先以 `estimateSamples` 預估，超過即報錯。
- 程式內使用：`import { check, render, encodeWav } from "../../shared/audio/synth/synth.mjs"`。

## 樂譜格式（track）

```json
{
  "schemaVersion": 1, "id": "town", "title": "曲名", "original": true,
  "bpm": 96, "timeSignature": [4, 4], "bars": 4,
  "loop": { "startBeat": 0, "endBeat": 16 },
  "instruments": {
    "lead": { "waveform": "triangle", "range": [60, 84], "gain": 0.2,
      "envelope": { "attack": 0.01, "decay": 0.1, "sustain": 0.4, "release": 0.25 }, "filterHz": 5000 }
  },
  "patterns": { "A": [[0, 72, 1, 0.7]] },
  "voices": [{ "instrument": "lead", "sequence": ["A", "A", "A", "A"] }]
}
```

- `waveform`：`sine`、`triangle`、`sawtooth`、`square`、`noise`。noise 經 `filterHz` 一階低通。
- `range`：該樂器可用的 MIDI 音域，聲部用到的音符必須落在其中。MIDI 60 為 C4。
- `patterns` 每項是一小節，音符為 `[小節內起始拍, MIDI 音高, 持續拍數, 力度 0–1]`，不可跨出小節。
- 每小節拍數 = 分子 × 4 ÷ 分母，例如 7/8 為 3.5 拍；拍以四分音符計。
- `voices[].sequence` 一格一小節，長度必須等於 `bars`；`null` 表示該小節休止。
- `loop.startBeat`、`loop.endBeat` 須落在小節邊界；不循環寫 `"loop": { "enabled": false }`。
- 範圍：`bpm` 30–240、`bars` 1–128、拍號分子 1–32、`gain` 0–1、`sustain` 0–1。`scene`、`description`、`key` 等欄位自由使用，不受檢查。

## 音效格式（effect）

```json
{
  "schemaVersion": 1, "id": "confirm", "title": "名稱", "original": true,
  "duration": 0.3, "gain": 0.4, "stackable": false,
  "layers": [{
    "source": "oscillator", "waveform": "sine", "start": 0, "duration": 0.12,
    "frequency": { "from": 660, "to": 990, "curve": "exponential" }, "gain": 0.4,
    "envelope": { "attack": 0.004, "decay": 0.05, "sustain": 0.3, "release": 0.08 },
    "filter": { "type": "lowpass", "from": 6000, "to": 3000, "q": 0.7 }
  }]
}
```

- `layers` 1–12 層；`source` 為 `oscillator`（需 `waveform`，不含 noise）或 `noise`（不可有 `waveform`）。
- `frequency` 與 `filter` 的 `from`→`to` 在該層 `duration` 內滑動；頻率 20–12000 Hz，`curve` 為 `linear` 或 `exponential`。濾波一律線性滑動。
- `filter.type`：`lowpass`、`highpass`、`bandpass`、`notch`；`q` 0.1–24。
- 每層 `start + duration + release` 不可超過整體 `duration`；`attack + decay` 不可超過該層 `duration`。
- `duration` 0.02–60 秒；`loop`、`stackable` 若有須為布林值。`category`、`zone`、`purpose` 等欄位自由使用。
- 樓層若有更嚴格的規則（例如短音效長度上限、環境音須循環），在自己的測試裡另外檢查。

## 授權

所有 JSON 必須是原創內容，`original: true` 為必填；不可轉寫既有作品的旋律或取樣。
