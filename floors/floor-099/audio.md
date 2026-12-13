---
floor: 99
audio_pack_id: "audio-floor-099"
composer_or_curator: "@roblox01011"
license: "CC-BY-SA-4.0"
ai_assisted: true
---

# 🎵 第 99 層音樂與聲景規格（Floor 99 Audio Spec）

> 本檔案定義第 99 層原創配樂的風格藍圖（本計畫原創）。嚴禁上傳官方商業原聲帶（OST）或無授權音檔——包含《虛空斷章》等遊戲的原聲；歡迎音樂創作者提交原創 MIDI / OGG 連結或改進編曲方案。
> 聲音設計核心：**鐘聲即是音樂，風聲即是節奏，靜默即是高潮前的呼吸。**
> 結構考據：Boss 連戰（虛空斷章，99 層無獨立主城）；終焉之鎮為本計畫原創命名；以下曲目設計皆為本計畫原創。

## 1. 終焉之鎮主題曲《進門之前，先吃飽》（Town of Endings — Last Supper）

- **情緒關鍵詞**：溫暖、克制、決戰前夜的日常、笑著說話但眼眶發熱
- **BPM / 拍號 / 調性**：72 BPM · 4/4 拍 · F 大調
- **核心配器**：鋼琴單音主旋律、木吉他指彈、遠處若有似無的銅鐘泛音、極輕的弦樂鋪底
- **結構與循環點（Loop）**：0:00–2:10 無縫循環；每循環一次，鐘聲泛音多加入一枚，象徵時間流逝
- **區域變奏**：送行廣場人多時加入人聲哼唱層；留信室與刻名迴廊只剩鋼琴單音與呼吸般的風聲；靜風庭院加入井水滴落與香草葉沙沙聲的擬音節奏
- **AI / 編曲參考 Prompt**：`Original bittersweet fantasy inn theme, sparse piano melody, fingerstyle acoustic guitar, distant soft bell overtones, warm strings pad, quiet night before the final battle, seamless loop, 72 BPM, F major`

## 2. 外環與台地《九十九枚鐘》（Ninety-Nine Bells）

- **情緒關鍵詞**：高空、敬畏、孤獨、壯闊
- **設計**：幾乎沒有傳統旋律。以風聲為底，九十九枚銅鐘依風勢隨機敲響、音高隨風速變化，構成生成式聲景；玩家越靠近鐘塔，鐘聲越清晰、越有節奏感。
- **動態變奏**：強風脈衝來臨前鐘聲音高上升（與環境預警機制同步）；夜晚鐘聲減少，只剩最低沉的三枚大鐘，間隔拉長。

## 3. 五連戰配樂《五重門》（The Fivefold Gate）

連戰無休息，配樂亦不斷裂：每擊敗一隻 Boss，傳送光中保留一個共同動機音（鐘鳴單音），下一戰在其上疊加新層——玩家用耳朵就能聽出「還剩幾隻」。

- **第一戰 Radiance Rebirth（蟻獅型）**：96 BPM · A 小調，低音弦樂的流沙般滑音與沙粒擬音，節奏刻意不穩，呼應流沙牽引。
- **第二戰 Blazing Rebirth（騎士型）**：124 BPM · D 小調，緊湊弦樂切分與定音鼓，劍擊聲與鼓點同步，如同劍術考試的節拍器。
- **第三戰 Death Rebirth（骷髏型）**：84 BPM，極簡低音鋼琴與骨骼敲擊擬音，大量留白；假死重組瞬間全曲驟停 2 秒，只剩頭骨滾動聲。
- **第四戰 Chaos Rebirth（龍型）**：138 BPM，銅管與風聲擬音交織，俯衝時音高滑降（Doppler 效果），落地碾壓以全管弦重擊標記輸出窗口。
- **最終戰 Rulers of Deities（雙刀聖騎士型）**：開場只有一聲鐘鳴與鋼琴演奏終焉之鎮主題的變奏；雙刀解放後升至 144 BPM 全管弦與無詞合唱；**最後一條血時風聲與鐘聲全部消失**，只剩鋼琴、小提琴與劍聲——把九十八層的旅程，收束成最後一次 Switch。
- **勝利後**：轉移門開啟倒數的 2 小時內，全層只剩九十九枚鐘依序敲響一輪的生成式聲景，送行廣場的人聲逐漸加入，匯成無詞的送行合唱。

## 4. 深化觸發規格（v2.0）【本計畫原創】

機器可讀觸發表見 [`design-spec.yaml`](./design-spec.yaml) 的 `music_triggers` 段：

- **Intensity 系統**：0.0–1.0 垂直分層（Pad→Bass→打擊→銅管/合唱），上升約 1.5 秒、下降約 6 秒，遲滯防抖、最小停留 4–8 小節，Stinger 掩蓋水平切換（接敵／Boss 登場／階段／勝利）。
- **BPM 階梯**：終焉之鎮 72 → 第一戰 96 → 第二戰 124 → 第三戰 84（假死驟停 2 秒）→ 第四戰 138 → 最終戰 144；最後一條血風聲鐘聲全停。
- **既有 ID 引用**：`combat-switch-dash`、`combat-parry-clang`、`sys-teleport-gate`、`ui-hp-warning`（audio/sfx 全服通用 ID，不另造）；腳步聲對接 environment.yaml tactile_surfaces（白石／流沙／金屬鐵環）。
- **Ducking**：對話與招式預警音效觸發時 BGM 降低 3–6 dB，鐘聲預警不被音樂掩蓋。
