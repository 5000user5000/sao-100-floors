# 共用系統選單

[互動預覽](https://waterdolphinkiller.github.io/sao-100-floors/shared/aincrad-ui/) · [第一層完整接入](../../demos/floor-001/town-ui.js)

在各樓層的 `docs/demos/floor-XXX/index.html` 引入 `../../shared/aincrad-ui/menu.css` 和 `../../shared/aincrad-ui/menu.js`。建議把共用樣式放在樓層樣式之後。預覽頁 [index.html](index.html) 包含可直接執行的最小範例，無須 Three.js。

## 接入方式

1. 每頁使用一個原生 `<dialog id="window"></dialog>`。`createMenu(dialog, tabs, floor)` 建立外框，`tabs` 以頁面鍵對應中文和英文標題，例如 `{settings:['設定','SYSTEM']}`。`floor` 是顯示用樓層字串。
2. 呼叫 `menu.render({id, html, info})` 更新內容，再用 `dialog.showModal()` 開啟。`nav:false` 可隱藏導覽列，`hasBack:true` 顯示返回鍵。`html` 只接受開發者可信的 HTML，玩家輸入和網路資料請使用 `textContent`。不要在同頁重複使用 `heading` 和 `body-panel` 這兩個 ID。
3. 設定頁由 `settingsPanel(prefs)` 建立。`quality` 可選 `auto`、`detail` 或 `smooth`。`show`、`skip`、`quiet`、`radar` 和 `muted` 使用布林值，`effects` 和 `ambient` 使用 0 到 100 的數值。
4. 在對話框委派 `click` 事件，透過 `closest('[data-action]')` 讀取按鈕動作。收到 `quality-*` 或 `toggle-*` 後更新狀態並呼叫 `syncSettings(dialog,prefs)`，無須重建頁面。收到 `input` 時呼叫 `paintVolume(input)`，在 `change` 時儲存音量。`menu.mode(text)` 更新頁尾文字。
5. 樓層端負責 `close`、`back`、`tools`、`home`、`help` 與導覽動作，並自行處理音效、實際畫質、鍵盤快捷鍵和存檔。預覽頁關閉後不會變更各樓層的偏好。

樣式預設支援系統減少動態效果。遊戲自行切換時，在 body 加上 `still` 並傳入 `animate:false`。第一層會在選單開啟時保留背景畫面，這項 WebGL 行為由該樓層自行管理。
