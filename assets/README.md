# 🎨 全服共用視覺、地圖與 3D 資產規範（Visual & 3D Assets）

> 本目錄用於管理跨樓層共用的**概念圖、UI 圖示、總覽地圖與未來 3D 模型索引**（單層專屬小圖可放在 `floors/floor-XXX/assets/`）。

---

## 📂 子目錄規劃

- `concept/`：艾恩葛朗特外觀、鋼鐵桁架標準構件、結晶與武器概念設定圖
- `maps/`：全塔垂直剖面圖、跨層交通與商路總圖
- `ui/`：NerveGear 風格開源向量圖示（SVG）、血條與選單元件
- `models/`：面向未來 Phase 3 的 **OpenUSD (`.usd`) / glTF (`.glb`) 3D 場景與建築元件索引清單**

---

## ⚠️ 倉庫輕量化硬紅線（極重要！）

為了確保全球玩家 `git clone` 永遠在幾秒內完成、不把倉庫撐爆成幾十 GB：

1. **向量優先**：UI 圖示、地圖拓撲、紋章一律優先提交 **SVG**。
2. **圖片壓縮上限**：直接提交至 Git 的概念圖／地圖草圖請轉為 **WebP 或 JPG**，單檔不超過 **500 KB**。
3. **大型 3D 模型（`.glb` / `.blend` / `.usd`）與高解析貼圖（4K PBR）**：
   - **禁止直接 commit 進 Git 主分支**；
   - 請託管於 **GitHub Releases、HuggingFace Datasets 或 Internet Archive**（標明 CC BY-SA 4.0），並在 `assets/models/manifest.yaml` 中登記下載連結、SHA-256 校驗碼、多邊形面數與對應樓層 ID！
4. **版權乾淨**：嚴禁上傳官方動畫截圖、官方遊戲 3D 解包模型或未授權商用貼圖。
