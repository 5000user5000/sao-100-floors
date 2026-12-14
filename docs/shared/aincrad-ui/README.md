# 共用系統選單

[下載 UI 素材包](https://waterdolphinkiller.github.io/sao-100-floors/shared/aincrad-ui/aincrad-ui.zip) · [互動預覽](https://waterdolphinkiller.github.io/sao-100-floors/shared/aincrad-ui/) · [第一層完整接入](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/docs/demos/floor-001/town-ui.js)

## 使用下載包

- **試用**　完整解壓後，直接開啟 `preview.html`。六個導覽按鈕與第一層共用同一個外框。設定頁可互動，其餘五頁展示各分頁的接入方式。按 Esc 或右上角的關閉鍵可回到下載頁。
- **設計**　`icons/` 提供 19 個可編輯的 24 × 24 SVG，線寬 1.65。要改變圖示顏色，修改 SVG 的 `stroke`。選單的主色、按鈕尺寸與間距可在 `menu.css` 的 `dialog.ac-menu` 調整 `--gold`、`--orb` 與 `--gap`。
- **開發**　保留 `menu.css`、`menu.js` 和 `index.html` 的相對位置。在解壓目錄執行 `python -m http.server 8000 --bind 127.0.0.1`，開啟 [本機範例](http://127.0.0.1:8000/) 即可測試原始碼修改。`preview.html` 內嵌打包當時的 JavaScript。
- **授權**　散布本模組或其重要部分時，請保留包內的 `LICENSE-CODE` 與版權聲明。素材包不含遊戲模型、場景或音訊。

## 在百層專案中共用

在各樓層的 `docs/demos/floor-XXX/index.html` 引入 `../../shared/aincrad-ui/menu.css` 和 `../../shared/aincrad-ui/menu.js`。建議把共用樣式放在樓層樣式之後。預覽頁 [index.html](index.html) 包含可直接執行的最小範例，無須 Three.js。

## 接入方式

1. 每頁使用一個原生 `<dialog id="window"></dialog>`。`createMenu(dialog, tabs, floor)` 建立外框，`tabs` 以頁面鍵對應中文和英文標題，例如 `{settings:['設定','SYSTEM']}`。`floor` 是顯示用樓層字串。
2. 呼叫 `menu.render({id, html, info})` 更新內容，再用 `dialog.showModal()` 開啟。`nav:false` 可隱藏導覽列，`hasBack:true` 顯示返回鍵。`html` 只接受開發者可信的 HTML，玩家輸入和網路資料請使用 `textContent`。不要在同頁重複使用 `heading` 和 `body-panel` 這兩個 ID。
3. 設定頁由 `settingsPanel(prefs)` 建立。`quality` 可選 `auto`、`detail` 或 `smooth`。`show`、`skip`、`quiet`、`radar` 和 `muted` 使用布林值，`effects` 和 `ambient` 使用 0 到 100 的數值。
4. 在對話框委派 `click` 事件，透過 `closest('[data-action]')` 讀取按鈕動作。收到 `quality-*` 或 `toggle-*` 後更新狀態並呼叫 `syncSettings(dialog,prefs)`，無須重建頁面。收到 `input` 時呼叫 `paintVolume(input)`，在 `change` 時儲存音量。`menu.mode(text)` 更新頁尾文字。
5. 樓層端負責 `close`、`back`、`tools`、`home`、`help` 與導覽動作，並自行處理音效、實際畫質、鍵盤快捷鍵和存檔。預覽頁關閉後不會變更各樓層的偏好。

樣式預設支援系統減少動態效果。遊戲自行切換時，在 body 加上 `still` 並傳入 `animate:false`。第一層會在選單開啟時保留背景畫面，這項 WebGL 行為由該樓層自行管理。
