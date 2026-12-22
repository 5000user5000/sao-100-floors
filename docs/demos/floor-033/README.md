# 第 33 層試玩版

在倉庫根目錄執行 `python3 -m http.server 8000 -d docs`，開啟 `http://localhost:8000/demos/floor-033/`。加上 `?lang=en` 看英文版。

操作：WASD 移動、Shift 衝刺、左鍵斬擊（按住放劍技）、右鍵彈反、空白鍵閃避、C 跳躍、Tab 鎖定、E 互動、F 回復結晶、G 解毒劑、Esc 選單。手機使用共用觸控介面。

`?dev=1` 不寫入存檔，並開放 `window.__f033` 供測試；再加 `&skip=1` 略過登入。

尚未實作：店家買賣、室內、《沉岩》採礦考驗。難度尚未經真人試玩調整。

AI 協作：場景、角色、程式與合成音效由 AI 協助製作，`human_reviewed: false`。設定見 [`floors/floor-033/`](../../../floors/floor-033/README.md)。
